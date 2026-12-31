/**
 * Production preview smoke test. Loads the built `dist/` via `npm run preview`
 * (http://127.0.0.1:4173 by default) and verifies the bundle boots, all assets resolve,
 * there are no console/page errors, and a new game can be started.
 *
 * Usage: npx tsx scripts/smoke-preview.ts [baseUrl]
 */
import { chromium } from '@playwright/test';

const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });

  const errors: string[] = [];
  const failed: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) failed.push(`${res.status()} ${res.url()}`);
  });

  const steps: string[] = [];
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.locator('.menu-screen').waitFor({ state: 'visible' });
  steps.push('menu rendered');

  // Start a new game with instant text and verify the first scene boots.
  await page.getByRole('button', { name: /开始新游戏/ }).click();
  await page.getByTestId('start-story').click();
  await page.locator('.app[data-screen="game"]').waitFor({ state: 'visible' });
  const game = page.getByTestId('game-screen');
  const firstNode = await game.getAttribute('data-node-id');
  if (firstNode !== 'c1_s1_01') throw new Error(`unexpected first node: ${firstNode}`);
  steps.push('new game at c1_s1_01');

  const titleCard = page.getByTestId('chapter-title-card');
  if (await titleCard.isVisible().catch(() => false)) {
    await titleCard.click();
    await titleCard.waitFor({ state: 'hidden' });
  }
  const text = page.getByTestId('dialogue-text');
  await text.waitFor({ state: 'visible' });
  // The typewriter may still be on its first characters when the box becomes
  // visible, so poll briefly instead of reading the text only once.
  let snippet = '';
  for (let i = 0; i < 80; i++) {
    snippet = (await text.textContent()) ?? '';
    if (snippet.includes('临江的雨')) break;
    await page.waitForTimeout(25);
  }
  if (!snippet.includes('临江的雨')) throw new Error(`unexpected opening line: ${JSON.stringify(snippet)}`);
  steps.push('opening line rendered');

  // Click on the dialogue text: first click completes the typewriter instantly, second click advances.
  const doneBefore = await text.getAttribute('data-done');
  if (doneBefore !== 'false') throw new Error('expected typewriter to still be running before the click');
  await text.click();
  let doneAfter = doneBefore;
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(40);
    doneAfter = await text.getAttribute('data-done');
    if (doneAfter === 'true') break;
  }
  if (doneAfter !== 'true') throw new Error('clicking the dialogue text did not complete the typewriter');
  steps.push('click on dialogue text completes typewriter');

  await page.waitForTimeout(60);
  await text.click();
  await page.waitForTimeout(400);
  const secondNode = await game.getAttribute('data-node-id');
  if (secondNode === firstNode) throw new Error('dialogue did not advance after clicking the text box');
  steps.push(`second click on text box advanced to ${secondNode}`);

  // Check WebGL canvas is present (Three.js backdrop).
  const canvas = await page.locator('canvas').count();
  if (canvas === 0) throw new Error('no canvas found for Three.js backdrop');
  steps.push(`three canvas present (${canvas})`);

  await browser.close();

  if (errors.length || failed.length) {
    console.error('SMOKE FAILED');
    for (const e of errors) console.error('  error:', e);
    for (const f of failed) console.error('  bad response:', f);
    process.exit(1);
  }
  console.log(`Preview smoke OK at ${BASE}`);
  for (const s of steps) console.log('  ✓', s);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
