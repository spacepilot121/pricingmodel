import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
const require = createRequire(new URL('../client/package.json', import.meta.url));
const { chromium } = require('playwright');
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4178'], {
  cwd: fileURLToPath(new URL('../client/', import.meta.url)), stdio: 'ignore',
});
const url = 'http://127.0.0.1:4178/pricingmodel/docs/#/campaigns';
let browser;
try {
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(url)).ok) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || (process.env.PLAYWRIGHT_BROWSERS_PATH ? undefined : '/usr/bin/google-chrome'), headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    if (localStorage.getItem('pic-campaigns-v2')) return;
    localStorage.setItem('pic-campaigns-v2', JSON.stringify([
      { id: 'old-cpm', name: 'Saved CPM campaign', data: { details: { campaignName: 'Saved CPM campaign', brand: 'Existing brand' }, paidMedia: { mode: 'cpm', budget: 420, rate: 14 }, marginGoal: 35 } },
      { id: 'old-cpv', name: 'Saved CPV campaign', data: { details: { campaignName: 'Saved CPV campaign' }, paidMedia: { mode: 'cpv', budget: 350, rate: 0.05 }, marginGoal: 31 } },
    ]));
  });
  await page.goto(url);
  const frame = page.frameLocator('iframe');
  for (const [mode, budget, rate, views] of [['CPM', '420', '14', '30,000'], ['CPV', '350', '0.05', '7,000']]) {
    await frame.locator('.campaign-card').filter({ hasText: `Saved ${mode} campaign` }).getByRole('button', { name: 'Edit', exact: true }).click();
    assert.equal(await frame.getByRole('spinbutton', { name: `Unallocated ${mode} budget`, exact: true }).inputValue(), budget);
    assert.equal(await frame.getByRole('spinbutton', { name: `Unallocated ${mode} client rate`, exact: true }).inputValue(), rate);
    assert.equal(await frame.locator('#paid-total-views').innerText(), views);
    assert.equal(await frame.getByRole('spinbutton', { name: 'YouTube Shorts CPM budget', exact: true }).inputValue(), '');
    await frame.getByRole('button', { name: 'Back to Campaigns', exact: true }).click();
  }
  await frame.getByRole('button', { name: 'New Campaign' }).click();
  await frame.getByRole('table', { name: 'Paid media plan' }).waitFor();
  const read = async id => (await frame.locator(id).innerText()).replace(/[^\d.]/g, '');
  const baseline = Number((await frame.locator('#cost-summary .summary-item').filter({ hasText: 'Total Campaign Budget' }).locator('span').last().innerText()).replace(/[^\d.]/g, ''));
  await frame.locator('#detail-campaign').fill('Mixed placement regression');
  await frame.locator('#detail-campaign').press('Tab');
  const set = async (label, value) => {
    const input = frame.getByRole('spinbutton', { name: label, exact: true });
    await input.fill(String(value));
    await input.press('Tab');
  };
  for (const [label, value] of [
    ['YouTube Shorts CPM budget', 1200], ['YouTube Shorts CPM client rate', 12], ['YouTube Shorts CPM view rate', 25],
    ['YouTube integrations CPV budget', 700], ['YouTube integrations CPV client rate', 0.07],
    ['TikTok CPM budget', 500], ['TikTok CPM client rate', 5], ['TikTok CPM view rate', 10],
    ['Instagram Reels CPM budget', 600], ['Instagram Reels CPM client rate', 6],
  ]) await set(label, value);
  assert.equal(Number(await read('#paid-total-budget')), 3000);
  assert.equal(await read('#paid-total-impressions'), '300000');
  assert.equal(await read('#paid-total-views'), '145000');
  const total = Number((await frame.locator('#cost-summary .summary-item').filter({ hasText: 'Total Campaign Budget' }).locator('span').last().innerText()).replace(/[^\d.]/g, ''));
  assert.equal(total - baseline, 3000);
  const download = page.waitForEvent('download');
  await frame.getByRole('button', { name: 'Export CSV' }).click();
  const csv = await fs.readFile(await (await download).path(), 'utf8');
  assert.equal(csv.split('\n').filter(line => line.includes('Paid Media – ')).length, 4);
  const instagram = csv.split('\n').find(line => line.includes('Instagram Reels,Paid Media – CPM')).split(',');
  assert.equal(instagram[9], '100000'); // Default short-form play-start forecast.
  assert.equal(instagram[11], '600.00');
  assert.equal(instagram.at(-1), '100000');
  assert.equal(csv.split('\n').at(-1).split(',').at(-1), '300000');
  await page.reload();
  await frame.locator('.campaign-card').filter({ hasText: 'Mixed placement regression' }).getByRole('button', { name: 'Edit', exact: true }).click();
  await frame.getByRole('table', { name: 'Paid media plan' }).waitFor();
  assert.equal(await read('#paid-total-views'), '145000');
  for (const width of [1920, 1440, 1366, 1024, 800, 600, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const bounds = await frame.locator('main').evaluate(main => {
      const form = main.firstElementChild.getBoundingClientRect();
      const aside = main.querySelector('aside').getBoundingClientRect();
      const available = document.documentElement.clientWidth;
      return {
        available, page: document.documentElement.scrollWidth,
        asideRight: aside.right, asideLeft: aside.left, formRight: form.right,
        panels: [...main.querySelectorAll('.layout-panel, .fit-table')].map(el => ({
          name: el.getAttribute('aria-label') || el.className,
          width: el.clientWidth, content: el.scrollWidth,
        })),
      };
    });
    assert.ok(bounds.page <= bounds.available + 1, `iframe overflow at ${width}: ${JSON.stringify(bounds)}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `outer page overflow at ${width}`);
    assert.ok(bounds.asideRight <= bounds.available + 1, `summary out of view at ${width}`);
    if (width >= 1024) assert.ok(bounds.asideLeft > bounds.formRight, `summary not beside the form at ${width}`);
    for (const panel of bounds.panels) {
      assert.ok(panel.content <= panel.width + 1, `${panel.name} overflows at ${width}: ${JSON.stringify(panel)}`);
    }
  }
  assert.equal(await read('#paid-total-views'), '145000');
  assert.deepEqual(errors, []);
  console.log('PASS Live calculator route, simultaneous paid rows, campaign budget, impressions vs views, CSV, reload and no sideways scrolling from 320px to 1920px');
} finally {
  await browser?.close();
  server.kill();
}
