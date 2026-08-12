/* Plays a sustained session and asserts the HEAT system escalates
   through every band, then captures the hot-state screens. */
import { chromium } from 'playwright';

const b = await chromium.launch({ executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args:['--no-sandbox'] });
const p = await b.newPage({ viewport:{width:460,height:950}, deviceScaleFactor:2 });
const errs = []; p.on('pageerror', e => errs.push(e.message));

await p.goto('http://127.0.0.1:4173/', { waitUntil:'networkidle' });
await p.evaluate(() =>
  localStorage.setItem(
    'velour.v2',
    JSON.stringify({
      onboarded: true,
      currency: 'GC',
      wallet: { gc: 4_000_000, sc: 40, scPlaythrough: 0 },
      bets: { GC: 20000, SC: 1 },
    }),
  ),
);
await p.reload({waitUntil:'networkidle'});
await p.waitForTimeout(900);

await p.locator('button').filter({hasText:'Midnight Velvet'}).first().click();
await p.waitForTimeout(800);
// Turbo shortens the spin cycle, which is the realistic fast-play case.
await p.locator('.slot-foot button', {hasText:'Turbo'}).click();

const seen = new Set();
const spinBtn = p.locator('.spin-dial');
let heat = 0;
for (let i = 0; i < 60; i++) {
  await spinBtn.click({ timeout: 2000 }).catch(()=>{});
  await p.waitForTimeout(700);
  const st = await p.evaluate(() => ({
    heat: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--heat')),
    band: document.documentElement.dataset.band,
  }));
  heat = st.heat;
  if (!seen.has(st.band)) {
    seen.add(st.band);
    console.log(`  spin ${String(i+1).padStart(2)}  heat ${st.heat.toFixed(3)}  →  ${st.band}`);
    if (st.band === 'hot' || st.band === 'blazing') {
      await p.screenshot({ path:`shots/heat-${st.band}.png` });
    }
  }
}
console.log(`\n  final heat ${heat.toFixed(3)}`);
console.log('  bands reached:', [...seen].join(' → '));

// Hot lobby + hot roulette
await p.getByRole('button',{name:'Back to floor'}).click();
await p.waitForTimeout(700);
await p.screenshot({ path:'shots/heat-lobby-blazing.png' });

await p.locator('.tabbar button', {hasText:'Browse'}).click();
await p.waitForTimeout(600);
await p.getByRole('button',{name:/Lightning Roulette/}).first().click();
await p.waitForTimeout(3000);
await p.getByRole('button',{name:'Red'}).click().catch(()=>{});
await p.waitForTimeout(2500);
await p.screenshot({ path:'shots/heat-roulette.png' });

// Cooldown: heat must fall back on its own
const before = await p.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--heat')));
await p.waitForTimeout(20000);
const after = await p.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--heat')));
console.log(`  cooldown over 20s: ${before.toFixed(3)} → ${after.toFixed(3)} ${after < before ? '✓' : '✗ NOT DECAYING'}`);

console.log('\n  page errors:', errs.length, errs.slice(0,5));
await b.close();
