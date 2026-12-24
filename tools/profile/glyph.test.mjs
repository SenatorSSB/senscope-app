import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

const here=fileURLToPath(new URL('.',import.meta.url));
const root=join(here,'../..');
const python=process.env.SENSCOPE_PYTHON || (process.platform==='win32'?'python':'python3');

// Use a local fixture for the device-facing layer. All file handling, CLI
// decisions and COBS transport stay real. The worker cannot open a port.
async function fixture(t) {
  const dir=await mkdtemp(join(tmpdir(),'senscope-serial-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const folder=join(dir,'tools/profile');
  await mkdir(folder,{recursive:true});
  await writeFile(join(folder,'glyph_serial.py'),String.raw`
import base64, json, sys
from pathlib import Path
mode = sys.argv[1]
def send(**msg): print(json.dumps(msg), flush=True)
if mode == "busy":
    send(error="Port busy")
    sys.exit(1)
send(ready=True)
for line in sys.stdin.buffer:
    packet = base64.b64decode(line)
    assert packet in [b"\x02\x03\x00", b"\x05\x0bGS\x01" + bytes([1])*42 + b"\x00"]
    op = packet[1]
    if op == 11:
        assert list(Path('.').glob('glyph-retry-*.json'))
        with open('writes', 'a') as f: f.write('1')
        if mode == 'cut': sys.exit(1)
    reply = bytes([2, {"recovery":3,"matched":2}.get(mode,1)])
    send(reply=base64.b64encode(reply).decode())
`);
  const profile=JSON.parse(await readFile(join(root,'profiles/starters/starter-full.senscope.json')));
  const file=join(dir,'set.json');
  await writeFile(file,JSON.stringify({format:'senscope-abi3-set',version:1,profiles:[profile],defaults:{xinput:profile.project_id,gamecube:profile.project_id}}));
  const result=await build({
    absWorkingDir:root,entryPoints:['tools/profile/glyph.mjs'],bundle:true,
    write:false,platform:'node',format:'esm',plugins:[{name:'synthetic-glyph',setup(builder){
      builder.onResolve({filter:/wholeSet\.ts$/},()=>({path:'wholeSet',namespace:'sim'}));
      builder.onLoad({filter:/.*/,namespace:'sim'},()=>({contents:`
        const version = 'a'.repeat(64);
        import {readFileSync} from 'node:fs';
        const set = JSON.parse(readFileSync(${JSON.stringify(file)}));
        export async function downloadWholeSet(port){
          const [code] = await port.exchange(Uint8Array.of(3));
          if(code===3) return {version:'recovery',recovery:true,set:null};
          return {version,recovery:false,set:code===2?{...set,matched:true}:set};
        }
        export async function uploadWholeSet(port,set){
          await port.exchange(Uint8Array.of(11,71,83,1,...new Uint8Array(42)));
          return {version:'b'.repeat(64),recovery:false,set};
        }
        export const wholeSetMatches=(a,b)=>b.matched;
      `}));
      builder.onResolve({filter:/^@senscope\//},({path})=>{
        const [,name,entry='index']=path.split('/');
        return {path:join(root,'packages',name,'src',entry+'.ts')};
      });
    }}],
  });
  const {runGlyph}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const run=(command,port,options={},source=file)=>runGlyph(command,source,{port,...options},dir);
  return {run,file,dir};
}

test('direct CLI saves one copy before sending and compares first on reconnect',async t=>{
  const {run,file,dir}=await fixture(t);
  const {digest,version,status}=await run('glyph-status','normal');
  assert.equal(status,'different');
  const flags={confirm:digest,'from-version':version};
  const upload=(port,extra={},source=file)=>run('glyph-upload',port,{...flags,...extra},source);
  await assert.rejects(upload('busy'),/Port busy/);
  await assert.rejects(upload('normal',{'from-version':'b'.repeat(64)}),/Glyph changed/);
  await assert.rejects(upload('recovery'),/Glyph changed/);
  const writes=()=>readFile(join(dir,'writes'),'utf8');
  const retained=join(dir,'glyph-retry-'+digest+'.json');
  await writeFile(retained,'conflict');
  await assert.rejects(upload('normal'),/retry copy/);
  await assert.rejects(writes(),{code:'ENOENT'});
  await rm(retained);
  await assert.rejects(upload('cut'),e=>e.details?.status==='unverified' && e.details.retained===retained);
  assert.equal(await writes(),'1');
  assert.deepEqual(JSON.parse(await readFile(retained)),JSON.parse(await readFile(file)));
  assert.equal((await run('glyph-status','matched')).status,'verified');
  assert.equal((await upload('matched')).written,false);
  assert.equal(await writes(),'1');
  assert.equal((await run('glyph-status','recovery')).version,'recovery');
  const result=await upload('recovery',{'from-version':'recovery'},retained);
  assert.equal(result.status,'verified');
  assert.equal(result.written,true);
  assert.equal(result.version,'b'.repeat(64));
  assert.equal(await writes(),'11');
  const out=join(dir,'download.json');
  const download=port=>run('glyph-download',port,{out},null);
  await assert.rejects(download('recovery'),/recovery/);
  const fresh=await download('normal');
  assert.equal(fresh.status,'downloaded');
  assert.equal(fresh.digest,digest);
  await assert.rejects(download('normal'),{code:'EEXIST'});
  assert.equal(await writes(),'11');
});

test('serial bridge filters USB candidates and accepts one bounded reply with split delivery',()=>{
  const result=spawnSync(python,['-I','-B','-c',String.raw`
import runpy,sys
from types import SimpleNamespace
m = runpy.run_path(sys.argv[1])
choose, exchange = m['choose_port'], m['exchange']
a=SimpleNamespace(device='COM5',vid=0x2e8a,pid=0x1092)
b=SimpleNamespace(device='COM6',vid=a.vid,pid=0x000a)
c=SimpleNamespace(device='COM7',vid=a.vid,pid=0x1111)
assert choose([a,c],None)=='COM5'
assert choose([b],None)=='COM6'
assert choose([a,b],'COM6')=='COM6'
def refused(fn):
    try: fn()
    except (OSError,ValueError): return
    raise AssertionError('Expected refusal')
refused(lambda:choose([a,b],None))
refused(lambda:choose([a,c],'COM7'))
class Fake:
    def __init__(self,data):
        self.data = data
        self.in_waiting = 0
    def write(self,request):
        self.in_waiting=len(self.data)
        return len(request)
    def read(self,n):
        n = min(n,128)
        out,self.data = self.data[:n],self.data[n:]
        self.in_waiting=len(self.data)
        return out
def read(data): return exchange(Fake(data),b'\x02\x01\x00')
assert read(b'\x00'*8+b'b'*32767+b'\x00')==b'b'*32767
refused(lambda:read(b'\x00'*9+b'a\x00'))
refused(lambda:read(b'x'*32768+b'\x00'))
refused(lambda:read(b'b\x00more'))
refused(lambda:exchange(Fake(b''),b'bad'))
fake=Fake(b'')
fake.in_waiting=1
refused(lambda:exchange(fake,b'\x02a\x00'))
`,join(here,'glyph_serial.py')],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
});
