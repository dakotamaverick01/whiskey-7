// Cache-buster for the owner's phone (GitHub Pages lets Safari keep files for 10 min).
// Usage: node tools/stamp.mjs [stamp]   (default: current time, e.g. 1205-1720)
// Rewrites index.html so every src/ module and the stylesheet load with ?v=<stamp>, using the import map.
// Then give the owner links with &v=<stamp> (that makes Safari fetch a fresh index.html, which pulls the rest fresh).
// Claude runs this before every push the owner will test. Prints the stamp.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const d = new Date();
const pad = (n) => String(n).padStart(2, '0');
const stamp = process.argv[2] || `${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(path.relative(root, p).split(path.sep).join('/'));
  }
})(path.join(root, 'src'));
files.sort();

const imports = {
  three: 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js',
  'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/',
};
for (const f of files) imports[`./${f}`] = `./${f}?v=${stamp}`;

const file = path.join(root, 'index.html');
let html = fs.readFileSync(file, 'utf8');
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/,
  `<script type="importmap">\n${JSON.stringify({ imports }, null, 1)}\n</script>`);
html = html.replace(/src="src\/main\.js[^"]*"/, `src="src/main.js?v=${stamp}"`);
html = html.replace(/href="src\/style\.css[^"]*"/, `href="src/style.css?v=${stamp}"`);
fs.writeFileSync(file, html);
console.log(stamp);
