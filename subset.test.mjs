// The first-paint rules of subset.mjs against the whole core: every demo page and every module example, rendered with
// scripts off in each frame, light and dark, and in print, must compute the same style for every element and its
// ::before and ::after whether it links the whole core or holds only the rules select() chose for it.
// Run with Playwright/Chromium installed: node --test subset.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, readdir } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { index, select, atoms } from './subset.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = fileURLToPath(new URL('.', import.meta.url));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };

const VIEWS = [
  { name: 'portrait', width: 390, height: 844 },
  { name: 'landscape', width: 1280, height: 800 },
  { name: 'wide', width: 2200, height: 1200 },
];

// Every computed property of every element of the body, and of its ::before and ::after.
const SIGNATURE = () => [...document.querySelectorAll('body, body *')].map(e => {
  const one = s => [...s].map(p => p + ':' + s.getPropertyValue(p)).join(';');
  return one(getComputedStyle(e)) + '|' + one(getComputedStyle(e, '::before')) + '|' + one(getComputedStyle(e, '::after'));
});

test('the rules chosen for a page give it the style of the whole core', async t => {
  const server = createServer(async (req, res) => {
    try {
      const path = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
      res.end(await readFile(path));
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const origin = `http://127.0.0.1:${server.address().port}/`;
  const pages = [
    ...(await readdir(join(root, 'demo'))).filter(f => f.endsWith('.html')).map(f => 'demo/' + f),
    ...(await readdir(join(root, 'modules'))).filter(f => f.endsWith('.html')).map(f => 'modules/' + f),
  ];
  const browser = await chromium.launch();
  const indexes = new Map();
  try {
    for (const page of pages) {
      await t.test(page, async () => {
        const context = await browser.newContext({ javaScriptEnabled: false });
        const tab = await context.newPage();
        const failures = [];
        for (const scheme of ['light', 'dark']) {
          for (const view of [...VIEWS, { name: 'print', width: 794, height: 1123, print: true }]) {
            if (view.print && scheme === 'dark') continue;
            await tab.setViewportSize({ width: view.width, height: view.height });
            await tab.emulateMedia({ media: view.print ? 'print' : 'screen', colorScheme: scheme });
            await tab.goto(origin + page, { waitUntil: 'load' });
            const href = await tab.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.getAttribute('href')).find(h => /core[^/]*\.css$/.test(h)));
            assert.ok(href, `${page} links a core`);
            const core = new URL(href, origin + page).pathname.slice(1);
            if (!indexes.has(core)) indexes.set(core, index(await readFile(join(root, core), 'utf8')));
            const held = await tab.evaluate(() => [...document.querySelectorAll('*')].map(e => ({ tagName: e.tagName, id: e.id, classList: [...e.classList], attributes: [...e.attributes].map(a => ({ name: a.name, value: a.value })) })));
            const whole = await tab.evaluate(SIGNATURE);
            await tab.evaluate(([href, css]) => {
              const link = [...document.querySelectorAll('link[rel=stylesheet]')].find(l => l.getAttribute('href') === href);
              const style = document.createElement('style');
              style.textContent = css;
              link.replaceWith(style);
            }, [href, select(indexes.get(core), atoms(held))]);
            const chosen = await tab.evaluate(SIGNATURE);
            assert.equal(chosen.length, whole.length);
            const differ = whole.map((s, i) => s === chosen[i] ? null : i).filter(i => i !== null);
            if (differ.length) {
              const [a, b] = [whole[differ[0]].split(/[;|]/), chosen[differ[0]].split(/[;|]/)];
              failures.push(`${view.name} ${scheme}: ${differ.length} elements differ, first #${differ[0]}: ${a.filter((p, k) => p !== b[k]).slice(0, 4).join(' ; ')}`);
            }
          }
        }
        await context.close();
        assert.deepEqual(failures, []);
      });
    }
  } finally {
    await browser.close();
    server.close();
  }
});
