// Claude's review tool: serves the repo locally, opens it in headless Chrome at 844x390 (phone held
// sideways), taps "board", and saves three screenshots (start view, looking at the door, looking aft
// from mid-cabin) with the on-screen readout for each. Headless fps is meaningless; draws/tris are real.
// Not part of the site. One-time setup in a scratch folder (outside the repo, no package.json here):
//   mkdir -p /tmp/w7deps && cd /tmp/w7deps && npm init -y && npm i three@0.169.0 playwright-core
// Usage:  node tools/shoot.mjs <repoDir> <outPrefix> ["?look=b"]     (W7_DEPS overrides /tmp/w7deps)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire((process.env.W7_DEPS || '/tmp/w7deps') + '/');
const { chromium } = require('playwright-core');
const [repo, out] = process.argv.slice(2);
const THREE_DIR = (process.env.W7_DEPS || '/tmp/w7deps') + '/node_modules/three';
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  let file = u.startsWith('/three/') ? path.join(THREE_DIR, u.slice(7)) : path.join(repo, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  let body = fs.readFileSync(file);
  if (file.endsWith('index.html')) body = body.toString()
    .replace("https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js", "/three/build/three.module.js").replace("https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/", "/three/examples/jsm/");
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(body);
}).listen(0);
const port = srv.address().port;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && console.log('CONSOLE', m.text()));
await page.goto(`http://localhost:${port}/${process.argv[4] || ''}`);
await page.waitForSelector('#go');
await page.click('#go');
const shot = async (name) => { await page.waitForTimeout(4500); console.log(name, '|', (await page.textContent('#perf')).replace('\n', ' | ')); await page.screenshot({ path: `${out}-${name}.png` }); };
await shot('start');
// Look left towards the door (mouse drag = look).
await page.mouse.move(600, 200); await page.mouse.down(); await page.mouse.move(600 - 230, 210, { steps: 10 }); await page.mouse.up();
await shot('door');
// Walk forward to mid-cabin and look back at the tail.
await page.mouse.move(600, 200); await page.mouse.down(); await page.mouse.move(600 + 230, 200, { steps: 10 }); await page.mouse.up();
await page.keyboard.down('w'); await page.waitForTimeout(2600); await page.keyboard.up('w');
await page.mouse.move(300, 200); await page.mouse.down(); await page.mouse.move(300 + 628, 200, { steps: 20 }); await page.mouse.up();
await shot('aft');
await browser.close(); srv.close();
