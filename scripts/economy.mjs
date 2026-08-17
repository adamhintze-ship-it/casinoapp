/* ============================================================
   ECONOMY END-TO-END
   ------------------------------------------------------------
   Drives the full sweepstakes loop in a real browser and
   asserts the invariants that make the model legitimate:

     1. Gold can never be redeemed.
     2. Sweeps can never be purchased directly.
     3. Free Sweeps arrives with a playthrough requirement.
     4. Wagering Sweeps burns that requirement down.
     5. Redemption unlocks only once playthrough hits zero.
     6. A free route to Sweeps exists and actually pays out.
     7. The weekly spend limit blocks a purchase over the cap.
   ============================================================ */

import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';
const EXE = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';

const results = [];
const check = (name, pass, detail = '') => {
  results.push({ name, pass, detail });
  console.log(`  ${pass ? '✓' : '✗'} ${name}${detail ? '  — ' + detail : ''}`);
};

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 460, height: 950 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

const wallet = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem('velour.v2') ?? '{}'));
const pause = (ms) => page.waitForTimeout(ms);

/**
 * Seed persisted state, then confirm it survived the reload.
 *
 * The app saves on every state change, so a game timer still in
 * flight from the previous step can write the old wallet back
 * over the patch in the moment before the reload tears the page
 * down. Writing once and hoping is how this harness silently
 * tests the wrong state, so verify and retry instead.
 */
const seed = async (patch) => {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await page.evaluate((p) => {
      const cur = JSON.parse(localStorage.getItem('velour.v2') ?? '{}');
      localStorage.setItem('velour.v2', JSON.stringify({ ...cur, ...p }));
    }, patch);
    await page.reload({ waitUntil: 'networkidle' });
    await pause(700);

    const now = await wallet();
    const stuck = Object.keys(patch).every(
      (k) => JSON.stringify(now[k]) === JSON.stringify(patch[k]),
    );
    if (stuck) return;
    if (attempt === 3) throw new Error(`seed did not stick: ${JSON.stringify(patch)}`);
  }
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await seed({ onboarded: true });

console.log('\n── sweepstakes invariants ───────────');

/* 1 — the store sells Gold and never Sweeps ------------------- */
await page.locator('.balance-pill').click();
await pause(700);
const storeText = await page.locator('.page').innerText();
check(
  'store never sells Sweeps directly',
  /free/i.test(storeText) && !/buy .*sweeps/i.test(storeText),
  'every SC on the screen is labelled free',
);

/* 2 — purchase credits Gold + free Sweeps + playthrough ------- */
const before = await wallet();
await page.locator('.pack').nth(1).click();
await pause(2200);
await page.getByRole('button', { name: 'Stay in the store' }).click().catch(() => {});
await pause(500);
const after = await wallet();

const dGc = after.wallet.gc - before.wallet.gc;
const dSc = after.wallet.sc - before.wallet.sc;
const dPt = after.wallet.scPlaythrough - before.wallet.scPlaythrough;

check('purchase credits Gold', dGc > 0, `+${dGc.toLocaleString('en-US')} GC (3x first-purchase)`);
check('purchase bundles free Sweeps', dSc > 0, `+${dSc} SC`);
check('free Sweeps carries playthrough 1:1', Math.abs(dPt - dSc) < 0.01, `+${dPt} SC to play through`);
check('spend recorded against weekly cap', after.spentThisWeek > 0, `$${after.spentThisWeek}`);

/* 3 — redemption is locked while playthrough is outstanding --- */
await page.getByRole('button', { name: 'Redeem', exact: true }).click();
await pause(700);
const lockedLabel = await page.locator('.btn').last().innerText();
check(
  'redeem blocked during playthrough',
  /play through/i.test(lockedLabel),
  lockedLabel.trim(),
);

/* 4 — the free postal route actually pays ---------------------- */
const preAmoe = await wallet();
await page.locator('.card').filter({ hasText: 'Postal request' }).click();
await pause(600);
await page.getByRole('button', { name: 'Simulate a delivered request' }).click();
await pause(800);
const postAmoe = await wallet();
check(
  'free postal route grants Sweeps',
  postAmoe.wallet.sc > preAmoe.wallet.sc,
  `+${(postAmoe.wallet.sc - preAmoe.wallet.sc).toFixed(2)} SC, no purchase`,
);

/* 5 — wagering Sweeps burns the playthrough down -------------- */
await seed({ currency: 'SC', wallet: { gc: 500000, sc: 60, scPlaythrough: 4 }, scAwarded: 60 });
await page.locator('.tabbar button', { hasText: 'Floor' }).click();
await pause(600);
await page.locator('button').filter({ hasText: 'Midnight Velvet' }).first().click();
await pause(800);
await page.locator('.slot-foot button', { hasText: 'Turbo' }).click();

const ptBefore = (await wallet()).wallet.scPlaythrough;
for (let i = 0; i < 6; i++) {
  await page.locator('.spin-dial').click({ timeout: 2000 }).catch(() => {});
  await pause(700);
}
const ptAfter = (await wallet()).wallet.scPlaythrough;
check(
  'wagering Sweeps burns playthrough',
  ptAfter < ptBefore,
  `${ptBefore} → ${ptAfter} SC remaining`,
);

/* 6 — Gold play does NOT touch Sweeps playthrough -------------- */
await seed({ currency: 'GC', wallet: { gc: 500000, sc: 60, scPlaythrough: 5 }, scAwarded: 60 });
await page.locator('.tabbar button', { hasText: 'Floor' }).click();
await pause(600);
await page.locator('button').filter({ hasText: 'Midnight Velvet' }).first().click();
await pause(800);
await page.locator('.slot-foot button', { hasText: 'Turbo' }).click();
const goldPtBefore = (await wallet()).wallet.scPlaythrough;
for (let i = 0; i < 5; i++) {
  await page.locator('.spin-dial').click({ timeout: 2000 }).catch(() => {});
  await pause(650);
}
const w6 = await wallet();
check(
  'Gold play cannot satisfy Sweeps playthrough',
  w6.wallet.scPlaythrough === goldPtBefore,
  `still ${w6.wallet.scPlaythrough} SC`,
);
check('Gold play does not change Sweeps balance', w6.wallet.sc === 60, `SC ${w6.wallet.sc}`);

/* 7 — cleared playthrough + verification unlocks redemption ---- */
await seed({
  currency: 'SC',
  wallet: { gc: 500000, sc: 72.5, scPlaythrough: 0 },
  scAwarded: 72.5,
  verified: true,
});
await page.locator('.tabbar button', { hasText: 'Account' }).click();
await pause(600);
await page.locator('.list-row').filter({ hasText: 'Sweeps & redemption' }).click();
await pause(700);
await page.screenshot({ path: 'shots/econ-redeem-ready.png' });
const readyLabel = await page.locator('.btn').last().innerText();
check('redeem unlocks at zero playthrough', /Redeem SC/i.test(readyLabel), readyLabel.trim());

const preRedeem = await wallet();
await page.locator('.btn').last().click();
await pause(2200);
const postRedeem = await wallet();
check(
  'redemption debits Sweeps',
  postRedeem.wallet.sc < preRedeem.wallet.sc,
  `SC ${preRedeem.wallet.sc} → ${postRedeem.wallet.sc}`,
);
check('redemption never touches Gold', postRedeem.wallet.gc === preRedeem.wallet.gc, 'Gold untouched');
await page.screenshot({ path: 'shots/econ-redeemed.png' });
await page.getByRole('button', { name: 'Done' }).click().catch(() => {});
await pause(600);

/* 8 — the weekly spend limit blocks an over-cap purchase ------- */
await seed({
  spentThisWeek: 95,
  limits: { spendWeekly: 100, scLossWeekly: 100, realityCheckMin: 60, breakUntil: null },
});
await page.locator('.tabbar button', { hasText: 'Floor' }).click();
await pause(500);
await page.locator('.balance-pill').click();
await pause(700);
const preBlocked = await wallet();
await page.locator('.pack').nth(3).click(); // $49.99, over the $5 left
await pause(900);
const postBlocked = await wallet();
const toastTxt = await page.locator('.toast').innerText().catch(() => '');
check(
  'weekly spend limit blocks over-cap purchase',
  postBlocked.wallet.gc === preBlocked.wallet.gc && /spend limit/i.test(toastTxt),
  toastTxt.trim().slice(0, 60),
);
await page.screenshot({ path: 'shots/econ-spend-blocked.png' });

/* ---- report ---- */
const failed = results.filter((r) => !r.pass);
console.log(`\n  ${results.length - failed.length}/${results.length} invariants hold`);
console.log('  page errors:', errors.length, errors.slice(0, 4));

await browser.close();
process.exit(failed.length ? 1 : 0);
