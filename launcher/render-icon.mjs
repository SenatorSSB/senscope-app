// Run from the Senscope root after npm ci and playwright install chromium.
import {chromium} from 'playwright';
import {readFileSync, mkdtempSync, copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
const artwork=fileURLToPath(new URL('./artwork', import.meta.url));
const dir=mkdtempSync(join(tmpdir(),'senscope-'));
const icons=join(dir, 'Senscope.iconset');
const svg=readFileSync('apps/web/public/senscope-icon.svg','utf8');
const browser=await chromium.launch();
try {
  const page=await browser.newPage({offline:true});
  await page.setContent('<style>body{margin:0}svg{width:100vw;height:100vh}</style>'+svg);
  for (const size of [16,32,64,128,256,512,1024]) {
    await page.setViewportSize({width:size,height:size});
    const path=join(size===64 || size===1024 ? dir : icons,'icon_'+size+'x'+size+'.png');
    await page.screenshot({path,omitBackground:true});
    if (size>16 && size!==128) copyFileSync(path,join(icons,'icon_'+size/2+'x'+size/2+'@2x.png'));
    if (size===256) copyFileSync(path,join(artwork,'icon.png'));
  }
  execFileSync('iconutil',['-c','icns','-o',join(artwork,'Senscope.icns'),icons]);
} finally { await browser.close(); }
