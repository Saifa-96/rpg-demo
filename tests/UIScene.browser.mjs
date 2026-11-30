// Run with playwright-core available to Node and its Chromium installed; no web server required.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import book from '../src/content/text/zh-CN.json' with { type: 'json' };

const { chromium } = createRequire(import.meta.url)('playwright-core');
const dir = await mkdtemp(join(tmpdir(), 'rpg-ui-'));
let browser;
try {
  await build({ logLevel: 'error', build: { outDir: dir }, plugins: [{
    name: 'test-dialogue',
    transform(code, id) {
      if (id.endsWith('/src/content/chapters/tree.ts')) return `${code}\ntreeChapter.steps.unshift({ say: 'example.sign' });`;
    },
  }] });
  browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.goto(pathToFileURL(join(dir, 'index.html')).href);
  const press = async key => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.keyboard.press(key, { delay: 60 });
  };
  const hint = id => page.locator('#hint').getByText(book.labels[id], { exact: true }).waitFor({ timeout: 6000 });
  const confirm = page.locator('#confirm');
  await confirm.click();
  const [first, second] = book.dialogues['example.sign'];
  await page.getByText(first.text, { exact: true }).waitFor();
  await confirm.focus();
  await press('Shift+Enter');
  await page.getByText(second.text, { exact: true }).waitFor({ timeout: 1500 });
  assert.equal(await confirm.evaluate(button => button === document.activeElement), true);
  await press('Enter');
  await hint('find.pocket');
  await press('b'); await press('Escape');
  await hint('approach.bike');
  await page.keyboard.down('ArrowRight'); await hint('find.pannier'); await page.keyboard.up('ArrowRight');
  await press('e'); await press('Escape'); await hint('find.saddle');
  await press('f'); await hint('first.pedal');
  await press('f'); await hint('remount');
  await press('f'); await hint('first.pedal');
  await page.keyboard.down('ArrowRight'); await hint('find.shoulder'); await page.keyboard.up('ArrowRight');
  await press('f'); await hint('remount');
  await press('f'); await hint('find.shoulder');
  console.log('PASS: focused Shift+Enter advances one page; remount restores the pending riding or parking hint.');
} finally {
  await browser?.close();
  await rm(dir, { recursive: true, force: true });
}
