
import { chromium } from '/workspace/olympic-host-advantage/app/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const root = '/workspace/olympic-host-advantage/app/dist';
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.png':'image/png'};
const srv = createServer(async (req,res)=>{ let p = decodeURIComponent(req.url.split('?')[0]); if (p==='/') p='/index.html'; try { const b = await readFile(join(root,p)); res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream'}); res.end(b);} catch { res.writeHead(404); res.end(); } });
await new Promise(r=>srv.listen(4789,r));
const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const out = '/workspace/olympic-host-advantage/v2-audit-shots/';
const shots = [
 ['d-load','',1440,900],
 ['d-podium','?mode=podium',1440,900],
 ['d-luck','?mode=luck',1440,900],
 ['d-wall','?mode=wall',1440,900],
 ['d-judge','?mode=judge',1440,900],
 ['d-2d','?renderer=2d',1440,900],
 ['m-load','',390,844],
 ['m-judge','?mode=judge',390,844],
];
for (const [n,q,w,h] of shots) {
  const pg = await browser.newPage({ viewport:{width:w,height:h} });
  await pg.goto('http://localhost:4789/'+q, {waitUntil:'networkidle'});
  await pg.waitForTimeout(6000);
  await pg.screenshot({path: out+n+'.png'});
  const txt = await pg.evaluate(()=>document.body.innerText);
  console.log('### '+n+'\n'+txt.replace(/\n+/g,' | '));
  await pg.close();
}
await browser.close(); srv.close();
