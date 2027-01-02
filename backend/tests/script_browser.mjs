// Windows integration smoke test. Uses an isolated database and an installed Tiny.
import { chromium } from 'playwright-core';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';

const temp = mkdtempSync(join(tmpdir(), 'substone-script-'));
const api = 'http://127.0.0.1:18621', app = 'http://127.0.0.1:18622';
const env = { ...process.env, SS_PORT: '18621', VITE_API_URL: api, SS_ALLOWED_ORIGINS: app, SS_ALLOW_MODEL_DOWNLOAD: 'false' };
for (const key of ['DATA', 'TEMP', 'EXPORTS', 'LOG']) env['SS_' + key + '_DIR'] = join(temp, key);
const file = join(temp, 'speech.mp4');
execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=12', '-i',
  'backend/tests/fixtures/jfk.flac', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', file]);
const services = [
  spawn(resolve('backend/.venv/Scripts/python.exe'), ['run.py'], { cwd: 'backend', env, windowsHide: true }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', '18622', '--strictPort'], { env, windowsHide: true }),
];
let browser, page;
try {
  for (const s of services) s.stderr.pipe(process.stderr);
  for (const url of [api + '/api/health', app]) {
    for (let i = 0; i < 60; i++) {
      if (services.some(s => s.exitCode !== null)) throw new Error('Test server stopped');
      if (await fetch(url).then(r => r.ok).catch(() => false)) break;
      await sleep(300);
    }
  }
  browser = await chromium.launch({ channel: 'chrome' });
  page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(60000);
  page.on('pageerror', e => console.error(e));
  const click = name => page.getByRole('button', { name, exact: true }).click();
  // Exercise the account UI without changing the tester's real login or fetching weights.
  let phase = 'signed_out';
  await page.route('**/api/system/indic-access/*', async route => {
    const action = route.request().url().split('/').pop();
    if (action === 'login') phase = 'pending';
    if (action === 'status' && phase === 'pending') phase = 'restricted';
    const json = phase === 'pending' ? { state: phase, code: 'TEST-CODE', url: 'https://huggingface.co/device' }
      : { state: action === 'status' ? (phase === 'restricted' ? 'connected' : 'idle') : phase };
    await route.fulfill({ json });
  });
  await page.route('**/api/system/gpu', async route => {
    const response = await route.fetch();
    const info = await response.json();
    for (const m of info.models) if (m.id === 'indic-flex') m.downloaded = false;
    await route.fulfill({ response, json: { ...info, allow_model_download: true } });
  });
  await page.goto(app + '/#/settings', { waitUntil: 'domcontentloaded' });
  await page.getByText('Indic-Transcribe Flex', { exact: false }).locator('..').getByRole('button', { name: 'Download' }).click();
  await click('Sign in with Hugging Face');
  await page.getByText('TEST-CODE').waitFor();
  const terms = page.getByRole('link', { name: 'Review Flex terms' });
  await terms.waitFor();
  assert.equal(await terms.getAttribute('href'), 'https://huggingface.co/bodhan-ai/indic-transcribe-flex');
  phase = 'ready';
  await click('Check again');
  await page.getByRole('button', { name: 'Continue download' }).waitFor();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  console.log('Hugging Face sign-in, terms and access confirmation UI passed');
  await page.unroute('**/api/system/gpu');
  await page.unroute('**/api/system/indic-access/*');
  await page.goto(app, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('media-input').setInputFiles(file);
  const engine = page.getByRole('combobox', { name: 'Engine' });
  await engine.selectOption('core');
  await click('Transcribe');
  await page.getByRole('dialog').getByText(/Downloads are disabled/).waitFor();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await engine.selectOption('whisper');
  await page.getByRole('combobox', { name: 'Model' }).selectOption('tiny');
  await click('Transcribe');
  await page.waitForURL('**/#/editor/*', { timeout: 90000 });
  const row = page.getByTestId('row').first();
  await row.waitFor();
  assert.match((await page.locator('[data-word-btn]').allTextContents()).join(' '), /country/i);
  console.log('Detected and transcribed English');
  const edit = async text => {
    await row.locator('[data-word-btn]').first().dblclick();
    await page.getByLabel('Word', { exact: true }).fill(text);
    await page.getByLabel('Word', { exact: true }).press('Enter');
  };
  await edit('你好');
  await click('Romanized Script');
  await row.getByText('Ni hao', { exact: true }).waitFor();
  await edit('Ni Hao');
  await click('Native Script');
  await row.getByText('你好', { exact: true }).waitFor();
  await click('Romanized Script');
  await row.getByText('Ni Hao', { exact: true }).waitFor();
  await page.getByTestId('save-state').filter({ hasText: /^Saved$/ }).waitFor();
  await page.reload();
  await row.getByText('Ni Hao', { exact: true }).waitFor();
  console.log('Both scripts survived edits and reload');
  await click('Export');
  await click('Subtitles');
  const download = page.waitForEvent('download');
  await click('Download SRT');
  assert.match(readFileSync(await (await download).path(), 'utf8'), /Ni Hao/);
  await click('Video');
  await click('Add to render queue');
  await page.getByRole('link', { name: 'Download video' }).first().waitFor({ timeout: 120000 });
  console.log('Subtitle and video export passed', temp);
} catch (e) {
  console.error((await page?.locator('body').innerText())?.slice(0, 850), temp);
  throw e;
} finally {
  await browser?.close();
  for (const service of services) service.kill();
}
