import {readSetJson, setDigest, validateSet, type Abi3Set} from './abi3Set';

// A single outstanding whole-set upload. Its conditional removal cannot clear
// a different tab's pending set. The normal profile catalog is independent.
export type PendingSet={version:string; digest:string; set:Abi3Set};
type Record={version:string; digest:string; bytes:Uint8Array};
const store='upload';
const key='intended';

function access<T>(mode:IDBTransactionMode, action:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T> {
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('senscope-glyph-upload',1);
    let blocked=false;
    open.onupgradeneeded=()=>open.result.createObjectStore(store);
    open.onerror=()=>reject(open.error);
    open.onblocked=()=>{blocked=true;reject(Error('Close other Senscope tabs and try again.'));};
    open.onsuccess=()=>{
      const db=open.result;
      try {
        if (blocked) return;
        const tx=db.transaction(store,mode,{durability:'strict'});
        const request=action(tx.objectStore(store));
        tx.oncomplete=()=>resolve(request.result);
        tx.onabort=()=>reject(tx.error ?? Error('Pending upload changed in another tab.'));
      } catch (error) { reject(error); }
      finally {db.close();}
    };
  });
}
export async function readPendingSet():Promise<PendingSet|undefined> {
  const saved:Record|undefined=await access('readonly',s=>s.get(key));
  if (saved===undefined) return;
  if (!saved || typeof saved.version!=='string' || !(saved.bytes instanceof Uint8Array))
    throw Error('Cannot read the interrupted upload.');
  const set=await validateSet(readSetJson(saved.bytes));
  if (await setDigest(set)!==saved.digest) throw Error('Cannot verify the interrupted upload.');
  return {version:saved.version,digest:saved.digest,set};
}

export async function retainSet(set:Abi3Set,version:string):Promise<PendingSet> {
  const digest=await setDigest(set);
  const bytes=new TextEncoder().encode(JSON.stringify(set));
  await access('readwrite',s=>s.add({bytes,version,digest},key));
  const saved=await readPendingSet();
  if (!saved || saved.digest!==digest || saved.version!==version)
    throw Error('Could not retain your complete profile set. No upload started.');
  return saved;
}
export async function clearPendingSet(expected:PendingSet) {
  await access('readwrite',s=>{
    const current=s.get(key);
    current.onsuccess=()=>{
      if (current.result?.digest===expected.digest && current.result.version===expected.version) s.delete(key);
      else s.transaction.abort();
    };
    return current;
  });
}
