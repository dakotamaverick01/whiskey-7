import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const require=createRequire('/tmp/w7deps/'); const { chromium }=require('playwright-core');
const repo='/home/claude/whiskey-7', T='/tmp/w7deps/node_modules/three';
const srv=http.createServer((q,s)=>{let u=decodeURIComponent(q.url.split('?')[0]); let f=u.startsWith('/three/')?path.join(T,u.slice(7)):path.join(repo,u==='/'?'index.html':u);
 if(!fs.existsSync(f)){s.writeHead(404);return s.end();} let b=fs.readFileSync(f); if(f.endsWith('index.html')) b=b.toString().replace("https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js","/three/build/three.module.js").replace("https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/","/three/examples/jsm/");
 s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream'}); s.end(b);}).listen(0);
const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for (const q of process.argv.slice(2)) {
  const p=await br.newPage({viewport:{width:844,height:390}});
  await p.goto(`http://localhost:${srv.address().port}/?${q}`); await p.waitForSelector('#go'); await p.click('#go'); await p.waitForTimeout(9000);
  const d=[],t=[],js=[];
  for(let i=0;i<24;i++){ const s=await p.textContent('#perf'); const m=s.match(/draws (\d+)\s+tris ([\d.]+)k/); if(m){d.push(+m[1]);t.push(+m[2]);} const all=await p.evaluate(()=>document.body.innerText); const j=all.match(/js ([\d.]+) ms/); if(j) js.push(+j[1]); await p.waitForTimeout(250); }
  console.log(q.padEnd(60),'draws',Math.min(...d),'-',Math.max(...d),' tris',Math.min(...t),'-',Math.max(...t),'k  men js',js.length?Math.max(...js):'-');
  await p.close();
}
await br.close(); srv.close();
