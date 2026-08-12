/* Drives the built app in Chromium and captures each screen.
   Usage: node scripts/shots.mjs [baseUrl] [outDir] */

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';
const OUT = process.argv[3] ?? 'shots';
mkdirSync(OUT, { recursive: true });

const errors = [];

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});

const page = await browser.newPage({
  viewport: { width: 460, height: 950 },
  deviceScaleFactor: 2,
  colorScheme: 'dark',
});

page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text());
});
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('  ✓', name);
};
const pause = (ms) => page.waitForTimeout(ms);

// Fresh state every run.
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await pause(900);

console.log('\ncapturing…');
await shot('01-onboarding');

// Walk onboarding
await page.getByRole('button', { name: 'Continue' }).click();
await pause(500);
await shot('02-onboarding-verify');
await page.getByRole('button', { name: 'Start verification' }).click();
await pause(500);
await shot('03-onboarding-limits');
await page.getByRole('button', { name: 'Enter the room' }).click();
await pause(1000);
await shot('04-lobby-cold');

// Slot: build heat with a run of spins
await page.locator('button').filter({ hasText: 'Midnight Velvet' }).first().click();
await pause(900);
await shot('05-slot-idle');

for (let i = 0; i < 14; i++) {
  await page.locator('.spin-dial').click({ timeout: 2000 }).catch(() => {});
  await pause(1500);
}
await shot('06-slot-hot');

await page.getByRole('button', { name: 'Paytable' }).last().click();
await pause(700);
await shot('07-paytable');
await page.getByRole('button', { name: 'Close' }).click();
await pause(400);

// Back to a now-hot lobby
await page.getByRole('button', { name: 'Back to floor' }).click();
await pause(900);
await shot('08-lobby-hot');

// The Ascent
await page.getByRole('button', { name: /The Ascent/ }).first().click();
await pause(1200);
await shot('09-ascent-betting');
await page.getByRole('button', { name: /Climb with/ }).click().catch(() => {});
await pause(5200);
await shot('10-ascent-climbing');
await pause(4000);
await shot('11-ascent-after');

await page.getByRole('button', { name: 'Fairness' }).click();
await pause(800);
await shot('12-fairness');
await page.getByRole('button', { name: 'Close' }).click();
await pause(400);

// Live roulette
await page.getByRole('button', { name: 'Back to floor' }).click();
await pause(700);
await page.locator('.tabbar button', { hasText: 'Browse' }).click();
await pause(700);
await shot('13-browse');
await page.getByRole('button', { name: /Lightning Roulette/ }).first().click();
await pause(1000);
await page.getByRole('button', { name: 'Red' }).click().catch(() => {});
await page.getByRole('button', { name: 'Even' }).click().catch(() => {});
await pause(600);
await shot('14-roulette-betting');
await pause(16000);
await shot('15-roulette-result');

// Remaining tabs
await page.getByRole('button', { name: 'Back to floor' }).click();
await pause(700);
await page.locator('.tabbar button', { hasText: 'Offers' }).click();
await pause(800);
await shot('16-offers');
await page.locator('.tabbar button', { hasText: 'Club' }).click();
await pause(800);
await shot('17-club');
await page.locator('.tabbar button', { hasText: 'Account' }).click();
await pause(800);
await shot('18-account');

// Store + redemption
await page.locator('.tabbar button', { hasText: 'Floor' }).click();
await pause(600);
await page.locator('.balance-pill').click();
await pause(800);
await shot('19-store');
await page.locator('.pack').nth(1).click();
await pause(2400);
await shot('20-purchase-receipt');
await page.getByRole('button', { name: 'Stay in the store' }).click().catch(() => {});
await pause(500);
await page.getByRole('button', { name: 'Redeem', exact: true }).click();
await pause(800);
await shot('21-redeem');

console.log('\nerrors:', errors.length);
for (const e of errors.slice(0, 20)) console.log('  !', e);

await browser.close();
