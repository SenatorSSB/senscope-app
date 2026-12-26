import {describe,expect,it} from 'vitest';
import {abi3ProjectSource,createAbi3GlyphProject} from '@senscope/glyph-project';
import type {Abi3Bundle} from '@senscope/glyph-native';
import {lightingWarning,setFormat,type Abi3Set} from './abi3Set';
import {downloadWholeSet,uploadWholeSet} from './wholeSet';

// Recovery takes no directory reads. Stop at BEGIN to exercise the exact point
// where an older device would have started replacing its saved set.
function recovery(flags:number, refusal?:number) {
  const events:string[]=[];
  return {events, async exchange(request:Uint8Array) {
    if (request[0]!==10) {
      events.push('command '+request[0]);
      if (refusal!==undefined && request[0]===11) return Uint8Array.of(...request.subarray(0,14),refusal);
      throw Error('reached BEGIN');
    }
    events.push('identity');
    const reply=new Uint8Array(73);
    reply.set(request);
    reply.set([2,72,0],6);
    reply.set([3,8,2,3,5,1,flags&255,flags>>8],17);
    return reply;
  }};
}

async function example(kind:'base'|'override'|'asset'|'none'):Promise<Abi3Set> {
  const base=await createAbi3GlyphProject({projectId:'one',plate:1,settings:{name:'First',rank:0,backends:[2]}});
  const source=abi3ProjectSource(base);
  source.axisPolicies={lsHorizontal:'neutral',lsVertical:'neutral',rsHorizontal:'neutral',rsVertical:'neutral'};
  const first={...base,native_source_text:JSON.stringify(source)};
  const click:Abi3Bundle={directions:[],digital:['rightStickClick'],modifier:null};
  const empty:Abi3Bundle={directions:[],digital:[],modifier:null};
  source.groups.push({physical:'RF1',base:kind==='base'?click:empty,overrides:[]});
  if (kind==='override') {
    source.predicates.push({name:'Hold',all:['original:LT3'],any:[],none:[]});
    source.groups[0]!.overrides.push({predicate:'Hold',priority:1,bundle:click});
  }
  if (kind==='asset') source.bundleAssets=[click];
  const next={...base,project_id:'two',package_settings:{...base.package_settings,name:'Second'},
    native_source_text:JSON.stringify(source)};
  return {format:setFormat,version:1,profiles:[first,next],defaults:{xinput:'one'}};
}

describe('stick-click transfer compatibility',()=>{
  for (const kind of ['base','override','asset','none'] as const) {
    it('checks '+kind+' on the connected firmware before writing',async()=>{
      const set=await example(kind);
      for (const flags of [1,3,7]) {
        const port=recovery(flags);
        const upload=uploadWholeSet(port,set,'recovery');
        if (flags===1 && kind!=='none') {
          await expect(upload).rejects.toThrow(/Slot 2 uses L3 or R3/);
          expect(port.events).toEqual(['identity']);
        } else {
          await expect(upload).rejects.toThrow(/reached BEGIN/);
          expect(port.events).toEqual(['identity','command 11']);
        }
      }
    });
  }
  it('preserves lighting in retries and warns only when the connected firmware cannot display it',async()=>{
    for (const flags of [1,3,7]) {
      const current=await downloadWholeSet(recovery(flags));
      expect(current).toMatchObject({recovery:true,stickClicks:flags!==1,animatedKeys:flags===7});
      for (const animation of [0,1,2,3,4,5]) {
        const set=await example('none');
        const profile=set.profiles[1]!;
        set.profiles[1]={...profile,package_settings:{...profile.package_settings,
          rgb:{animation,speed:0,defaultColor:0,buttonColors:[{button:1,color:0xff0000}]}}};
        const warning=lightingWarning(set,current.animatedKeys);
        if (flags!==7 && [2,3].includes(animation)) expect(warning).toMatch(/Slot 2.*stay dark/);
        else expect(warning).toBeUndefined();
        await expect(uploadWholeSet(recovery(flags),set,'recovery')).rejects.toThrow(/reached BEGIN/);
      }
    }
  });
  it('offers the non-erasing route after a downgrade without sending any items',async()=>{
    const port=recovery(1,4);
    await expect(uploadWholeSet(port,await example('none'),'recovery')).rejects.toThrow(/older firmware.*Update UF2/);
    expect(port.events).toEqual(['identity','command 11']);
  });
  it('refuses missing, unknown or incomplete capability flags',async()=>{
    for (const flags of [0,2,4,5,6,8,15,0x103,0x107]) await expect(downloadWholeSet(recovery(flags))).rejects.toThrow(/identity/i);
  });
});
