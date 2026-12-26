import type {Abi3GlyphProject} from '@senscope/glyph-project';
import type {Abi3Session} from './Abi3Session';
import {lightingWarning, requireSupportedButtons, setFormat, setRoutes, validateSet, type Abi3Set} from './abi3Set';
import {compileAbi3WorkingProfile} from './compileGlyphPackage';
import {withCurrentSavedBundle} from './custody';
import {connectGlyph, type GlyphConnection} from './glyphSerial';
import {downloadWholeSet, uploadWholeSet, wholeSetMatches} from './wholeSet';
import {clearPendingSet, readPendingSet, retainSet, type PendingSet} from './pendingGlyphSet';
import {errorDetail} from './lifecycle';
import {glyphRenameProblem} from './glyphManagementDraft';

type Local={id:string;handle:string;snapshot:string;name:string};
type Draft={set:Abi3Set; local:Map<string,Local>};
type Prepared=Awaited<ReturnType<typeof compileAbi3WorkingProfile>>;
type Baseline=Awaited<ReturnType<typeof downloadWholeSet>>;
type Edit={label:string;before:Draft};
const empty=():Abi3Set=>({format:setFormat,version:1,profiles:[],defaults:{}});
function fresh(set:Abi3Set):Draft { return {set,local:new Map()}; }
export function accepts(profile:Abi3GlyphProject,route:string) {
  const values=profile.package_settings.backends;
  return !values.length || values.some(v=>v===setRoutes[route as keyof typeof setRoutes]);
}

/** One mounted device owner. Only upload() calls the shared device writer.
 * Every edit replaces a local draft without talking to the device. */
export class GlyphSetController {
  constructor(private readonly session:Abi3Session) {
    this.view=this.display();
  }
  private port?:GlyphConnection|undefined;
  private baseline?:Baseline|undefined;
  private working=fresh(empty());
  private edits:Edit[]=[];
  private pending?:PendingSet|undefined;
  private recovering=false;
  private message='';
  private error='';
  private action='';
  private applying=false;
  private progress?:{done:number;total:number}|undefined;
  private applied=0;
  private failed=false;
  private prepared?:Prepared|undefined;
  private compileError='';
  private generation?:number|undefined;
  private readonly subscribers=new Set<()=>void>();
  private readonly links=new Map<string,string>();
  private verified=new Map<string,string>();
  private view:ReturnType<GlyphSetController['display']>;
  readonly subscribe=(cb:()=>void)=>{this.subscribers.add(cb);return ()=>{this.subscribers.delete(cb);};};
  readonly getSnapshot=()=>this.view;
  private publish() {this.view=this.display();for (const cb of this.subscribers) cb();}
  private display() {
    const current=this.session.getSnapshot().abi3Working;
    const queuedProfiles=new Map<string,string[]>();
    for (const {id,handle} of this.working.local.values())
      queuedProfiles.set(id,[...(queuedProfiles.get(id) ?? []),handle]);
    const queue=current && queuedProfiles.get(current.project.project_id);
    const set=this.working.set;
    const invalidDefault=Object.entries(set.defaults).find(([route,id])=>
      !set.profiles.some(row=>row.project_id===id && accepts(row,route)))?.[0];
    const authored=this.prepared && this.generation===current?.generation ? {
      name:this.prepared.profile.name,bytes:this.prepared.compilation.handoff.byteLength,
      projectOnlyNames:this.prepared.nameStorage==='project-only',
    }:undefined;
    return {
      action:this.action,message:this.message,error:this.error,
      connectionOwned:!!this.port,recovery:!!this.baseline?.recovery,
      pending:this.pending,recovering:this.recovering,failed:this.failed,progress:this.progress,
      inventory:this.baseline?.set,authored,compileError:this.compileError,
      lightingWarning:this.baseline && this.port && lightingWarning(set,this.baseline.animatedKeys),
      verified:this.verified,
      draft:{
        set,changes:this.edits,applying:this.applying,applied:this.applied,
        connected:!!this.port && !!this.baseline,invalidDefault,
        retainedProjects:new Set(queuedProfiles.keys()),queuedProfiles,
        profileQueued:!!queue,profileChanged:!!queue?.some(h=>h!==current?.expectedCurrent),
      },
    };
  }
  attach() {
    const unsubscribe=this.session.subscribe(()=>{
      const current=this.session.getSnapshot().abi3Working;
      if (current?.generation!==this.generation) this.authoredChanged();
      else this.publish();
    });
    let mounted=true;
    void readPendingSet().then(saved=>{
      if (mounted && !this.action && !this.port && saved) {this.pending=saved;this.publish();}
    }).catch(()=>{ /* Download and upload independently require readable storage. */ });
    return ()=>{mounted=false;unsubscribe();};
  }
  authoredChanged() {
    this.prepared=undefined;
    this.compileError='';
    this.generation=this.session.getSnapshot().abi3Working?.generation;
    this.publish();
  }
  async compile() {
    this.authoredChanged();
    const working=this.session.getSnapshot().abi3Working;
    if (!working) return;
    try {
      const prepared=await compileAbi3WorkingProfile(working.project);
      if (working===this.session.getSnapshot().abi3Working) this.prepared=prepared;
    } catch (reason) { this.compileError=errorDetail(reason); }
    this.publish();
  }
  copyCompiledDownload() {return this.prepared?.compilation.handoff.copyBytes();}
  private async run(label:string,task:()=>Promise<void>) {
    if (this.action) return;
    this.action=label;this.error='';this.message='';
    this.publish();
    try {await task();}
    catch(reason) {this.error=errorDetail(reason);}
    finally {this.action='';this.applying=false;this.progress=undefined;this.publish();}
  }
  private async release() {
    const port=this.port;
    this.port=undefined;
    await port?.close();
  }
  disconnect() {return this.run('Disconnecting…',()=>this.release());}
  private accept(result:Baseline) {
    this.baseline=result;
    this.working=fresh(result.set ?? empty());
    this.edits=[];
    this.links.clear();
    this.verified=new Map();
    this.recovering=false;
    this.failed=false;
    this.applied=0;
  }
  download() {
    return this.run('Reading the complete set from Glyph…',async()=>{
      await this.release();
      const prior=this.baseline;
      const port=await connectGlyph(()=>{
        if (this.port!==port) return;
        this.port=undefined;
        this.error='Glyph disconnected. Reconnect to check what was saved.';
        this.publish();
      });
      this.port=port;
      try {
        const observed=await downloadWholeSet(port);
        const saved=await readPendingSet();
        const matches=!!saved && !!observed.set && await wholeSetMatches(saved.set,observed.set);
        if (this.port!==port) throw Error('Glyph disconnected while downloading.');
        if (this.edits.length && !saved && prior?.version!==observed.version)
          throw Error('Glyph changed since your last download. Save a copy or discard your draft before downloading again.');
        this.pending=saved;
        if (saved || !this.edits.length) this.accept(observed);
        else this.baseline=observed; // Same set, possibly a different firmware capability.
        if (saved && matches) {
          this.applied=saved.set.profiles.length;
          this.message='The saved set matches your previous upload. No changes were sent.';
          await clearPendingSet(saved);this.pending=undefined;
        } else if (saved) {
          this.message='Review your retained set before uploading again.';
        } else if (!observed.recovery) this.message='Download complete. Changes stay local until you upload.';
      } catch(reason) {await this.release();throw reason;}
    });
  }
  canReturnSet(start:Abi3Set) {
    return !!this.port && !this.edits.length && !this.pending && this.baseline?.set===start;
  }
  async readProfileSet(send:(set:Abi3Set)=>Promise<void>) {
    const set=this.baseline?.set;
    if (!set || !this.canReturnSet(set)) throw Error('Download from Glyph before sharing a set.');
    await send(set);
    return {set};
  }
  private canEdit() {
    return !!this.port && !!this.baseline && !this.pending && !this.action;
  }
  private change(label:string,set:Abi3Set,local=this.working.local) {
    if (!this.canEdit()) return;
    this.error='';this.message='';this.applied=0;
    this.edits=[...this.edits,{label,before:this.working}];
    this.working={set,local};
    this.publish();
  }
  async stageSet(input:Abi3Set,replace=false) {
    if (this.baseline?.recovery && !replace) throw Error('Open the original complete set to restart the upload.');
    if (!this.canEdit() || this.edits.length) throw Error('Download a fresh set before opening another file.');
    const baseline=this.baseline;
    const old=this.working.set;
    const ids=new Set(input.profiles.map(p=>p.project_id));
    const remaining=replace ? [] : old.profiles.filter(p=>!ids.has(p.project_id));
    const defaults=replace ? input.defaults : {...old.defaults,...input.defaults};
    const set=await validateSet({...input,profiles:[...input.profiles,...remaining],defaults});
    if (baseline!==this.baseline || this.working.set!==old || !this.canEdit())
      throw Error('This Glyph view changed. Reopen the file.');
    const installs=input.profiles.filter(p=>!old.profiles.some(q=>q.project_id===p.project_id)).length;
    this.change(replace?'Replace the whole set from file':'Open profile set',set,new Map());
    return {installs,updates:input.profiles.length-installs,valid:()=>this.working.set===set};
  }
  undo() {
    if (this.action || this.pending) return;
    const last=this.edits.at(-1);
    if (!last) return;
    this.working=last.before;this.edits=this.edits.slice(0,-1);this.publish();
  }
  discardDraft() {
    if (this.action || this.pending) return;
    this.working=fresh(this.baseline?.set ?? empty());this.edits=[];this.error='';this.publish();
  }
  reviewPending() {
    if (!this.pending || !this.port || this.action) return;
    this.working=fresh(this.pending.set);
    this.edits=[{label:'Restore the retained complete set',before:fresh(this.baseline?.set ?? empty())}];
    this.recovering=true;this.publish();
  }
  forgetPending() {
    return this.run('Clearing the retained upload…',async()=>{
      if (!this.pending) return;
      await clearPendingSet(this.pending);this.pending=undefined;
      if (this.baseline) this.accept(this.baseline);
      else this.discardDraft();
      this.message='Retained upload removed from this browser.';
    });
  }
  move(index:number,to:number) {
    const set=this.working.set,profiles=set.profiles.slice();
    if (!profiles[index] || !profiles[to] || index===to) return;
    const profile=profiles[index]!;
    profiles.splice(index,1);profiles.splice(to,0,profile);
    this.change('Move '+profile.package_settings.name+' to slot '+(to+1),{...set,profiles});
  }
  rename(index:number,name:string) {
    const set=this.working.set,profiles=set.profiles.slice(),p=profiles[index];
    if (!p || p.package_settings.name===name || glyphRenameProblem(name)) return;
    profiles[index]={...p,package_settings:{...p.package_settings,name}};
    this.change('Rename '+p.package_settings.name+' to '+name,{...set,profiles});
  }
  remove(index:number) {
    const set=this.working.set,p=set.profiles[index];
    if (!p) return;
    const local=new Map(this.working.local);
    local.delete(p.project_id);
    // Retain a dangling default visibly until the player chooses its replacement.
    this.change('Remove '+p.package_settings.name,{...set,profiles:set.profiles.filter(v=>v!==p)},local);
  }
  setDefault(route:string,id:string) {
    const set=this.working.set,defaults={...set.defaults};
    if (!Object.hasOwn(setRoutes,route)) return;
    if (id) defaults[route]=id;
    else delete defaults[route];
    this.change('Change '+route+' startup default',{...set,defaults});
  }
  async edit(index:number) {
    if (!this.canEdit()) return false;
    const row=this.working.set.profiles[index];
    if (!row) return false;
    // Editing a slot must never overwrite a local project with a matching ID.
    const project_id=crypto.randomUUID();
    const opened=await this.session.inspectAbi3Project(async()=>({...row,project_id}));
    if (opened) this.links.set(project_id,row.project_id);
    return opened;
  }
  linked(id:string) {return this.links.get(id);}
  stageProfile(target?:string) {
    if (!this.canEdit()) return;
    const {abi3Working:current,abi3Draft,busy,editing}=this.session.getSnapshot();
    if (!current?.expectedCurrent || current.dirty || busy || editing || abi3Draft!==undefined ||
        !this.prepared || current.generation!==this.generation) return;
    const local=new Map(this.working.local);
    const set=this.working.set,profiles=set.profiles.slice();
    const index=target===undefined ? profiles.length : profiles.findIndex(p=>p.project_id===target);
    if (index<0 || index>=30) return;
    const old=profiles[index];
    const id=old?.project_id ?? crypto.randomUUID();
    const project=current.project;
    profiles[index]={...project,project_id:id};
    local.set(id,{id:project.project_id,handle:current.expectedCurrent,snapshot:this.prepared.profile.snapshot,name:this.prepared.profile.name});
    this.links.set(project.project_id,id);
    this.change((old?'Replace '+old.package_settings.name+' with ':'Add ')+project.package_settings.name,{...set,profiles},local);
  }
  replaceQueuedProfile() {
    const id=this.session.getSnapshot().abi3Working?.project.project_id;
    const target=[...this.working.local].find(([,v])=>v.id===id);
    if (target) this.stageProfile(target[0]);
  }
  upload() {
    if (this.action || !this.port || !this.baseline || !this.edits.length ||
      (this.pending && !this.recovering)) return;
    this.applying=true;
    return this.run('Preparing the complete set…',async()=>{
      const port=this.port!,version=this.baseline!.version;
      const {set,local}=this.working;
      const approved=await validateSet(set);
      requireSupportedButtons(approved,this.baseline!.stickClicks);
      for (const entry of local.values())
        await withCurrentSavedBundle(entry.id,entry.handle,entry.snapshot,async()=>{});
      if (this.port!==port) throw Error('Reconnect Glyph before uploading.');
      if (this.recovering) {
        const current=await readPendingSet();
        if (!current || current.digest!==this.pending?.digest || current.version!==this.pending?.version ||
            !await wholeSetMatches(current.set,approved)) throw Error('Your retained set changed. Reconnect to check Glyph.');
      } else {
        this.pending=await retainSet(approved,version);
      }
      this.action='Uploading profiles…';this.publish();
      try {
        const result=await uploadWholeSet(port,approved,version,(done,total)=>{
          this.progress={done,total};this.action=done===total?'Verifying the saved set…':'Uploading profiles…';this.publish();
        });
        this.accept(result);
        this.applied=result.set.profiles.length;
        for (const [slot,entry] of local) {
          const index=set.profiles.findIndex(p=>p.project_id===slot);
          const saved=result.set.profiles[index];
          if (saved) this.links.set(entry.id,saved.project_id);
          if (set.profiles[index]?.package_settings.name===entry.name)
            this.verified.set(entry.id,entry.handle);
        }
        this.message='Glyph changes were saved and verified.';
        await clearPendingSet(this.pending);
        this.pending=undefined;
      } catch (error) {
        this.failed=true;this.recovering=false;
        await this.release();
        throw error;
      }
    });
  }
}
