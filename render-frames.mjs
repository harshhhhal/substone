import { build } from 'vite';
import { chromium } from 'playwright-core';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { once } from 'node:events';

const [, , work, manifestPath, executablePath] = process.argv;
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const { width, height, fps, durationInFrames } = manifest.composition;
// Standard output is exclusively the lossless PNG stream consumed by FFmpeg.
console.log = console.error;

// A self-contained script and stylesheet, including the bundled fonts.
// The worker supplies a fresh private output directory for each job.
await build({
  publicDir: false,
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: work, emptyOutDir: false,
    lib: { entry: 'src/render.tsx', formats: ['iife'], name: 'Studio', fileName: () => 'frame.js', cssFileName: 'frame' },
  },
});

const browser = await chromium.launch({ executablePath, headless: true, chromiumSandbox: true });
try {
  const page = await browser.newPage({ viewport: { width, height }, offline: true });
  await page.route('**/*', route => route.abort());
  await page.setContent('<!doctype html><div id="root"></div>');
  await page.addStyleTag({ path: join(work, 'frame.css') });
  await page.addStyleTag({ content: 'html,body,#root{background:transparent;overflow:hidden;position:relative}' });
  await page.addScriptTag({ path: join(work, 'frame.js') });
  await page.evaluate(m => { window.drawFrame = Studio.prepare(m); }, manifest);
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  let blank;
  for (let i = 0; i < durationInFrames; i++) {
    const visible = await page.evaluate(t => window.drawFrame(t), i / fps);
    let frame = blank;
    if (visible || !blank) {
      const { data } = await session.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
      frame = Buffer.from(data, 'base64');
      if (!visible) blank = frame;
    }
    if (!process.stdout.write(frame)) await once(process.stdout, 'drain');
    if (i % Math.max(1, Math.floor(durationInFrames / 100)) === 0) {
      await writeFile(join(work, 'progress'), String(Math.floor(10 + 85 * i / durationInFrames)));
    }
  }
} finally {
  await browser.close();
}
