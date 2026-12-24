import {expect, type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';

export type Frame={request_hex:string;response_hex:string};
export async function transcript(kind:'download'|'upload'|'recovery'|'retry'):Promise<Frame[]> {
  return JSON.parse(await readFile('apps/web/e2e/fixtures/whole-'+kind+'.json','utf8'));
}
export async function emulate(page:Page, frames:Frame[], options:{pid?:number;cut?:number;delay?:number}={}) {
  await page.addInitScript(({frames,options})=>{
    const hex=(data:Uint8Array)=>Array.from(data,n=>n.toString(16).padStart(2,'0')).join('');
    const original=crypto.getRandomValues.bind(crypto);
    Object.defineProperty(crypto,'getRandomValues',{value:(a:Uint8Array)=>a instanceof Uint8Array && a.length===8 ? a.fill(1):original(a)});
    const trace={requests:[] as string[],opened:0,closed:0,selected:0,error:''};
    Object.defineProperty(window,'glyphTrace',{value:trace});
    let source:ReadableStreamDefaultController<Uint8Array>;
    const port={
      readable:undefined as ReadableStream<Uint8Array>|undefined,
      writable:undefined as WritableStream<Uint8Array>|undefined,
      getInfo(){return {usbVendorId:0x2e8a,usbProductId:options.pid??0x1092};},
      async open() {
        trace.opened++;
        port.readable=new ReadableStream({start(stream){source=stream;}});
        port.writable=new WritableStream<Uint8Array>({
          async write(data) {
            const index=trace.requests.length, frame=frames[index];
            trace.requests.push(hex(data));
            if (!frame || frame.request_hex!==hex(data)) {
              trace.error='Unexpected request at '+index;
              throw Error(trace.error);
            }
            if (index===options.cut) {source.close();return;}
            if (index===0 && options.delay) await new Promise(resolve=>setTimeout(resolve,options.delay));
            const wire=Uint8Array.from(frame.response_hex.match(/../g)!,x=>parseInt(x,16));
            if (!index) source.enqueue(new Uint8Array([0,0]));
            for (let i=0;i<wire.length;i+=64) source.enqueue(wire.slice(i,i+64));
          },
        });
      },
      async setSignals(){},
      async close(){trace.closed++;},
    };
    const serial=Object.assign(new EventTarget(),{async requestPort(){trace.selected++;return port;}});
    Object.defineProperty(navigator,'serial',{value:serial,configurable:true});
  },{frames,options});
}
export function trace(page:Page) {
  return page.evaluate(()=>Reflect.get(window,'glyphTrace') as {requests:string[];opened:number;closed:number;selected:number;error:string});
}
export const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
export async function openSet(page:Page) {
  await page.goto('/#/glyph');
  await button(page,'Download from Glyph').click();
  await expect(page.getByRole('table',{name:'Profile slots'})).toBeVisible();
}
export async function changeSet(page:Page) {
  await button(page,'Rename Starter Full').click();
  await page.getByLabel('New name for Starter Full',{exact:true}).fill('Omega');
  await button(page,'Stage rename').click();
  await button(page,'Move up · Starter Plat').click();
  await button(page,'Delete Starter FGC').click();
  await page.getByLabel('Saved default for XInput',{exact:true}).selectOption({label:'1 · Starter Plat'});
}
