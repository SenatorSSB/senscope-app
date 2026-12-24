import { createGlyphReadOnlySession, type GlyphReadOnlySession, type SessionSnapshot, type DeviceProfileSnapshot } from '@senscope/glyph-device';
export type ProfileDetails = Readonly<{profile:DeviceProfileSnapshot;wrapperSha256:string;bodySha256:string|undefined}>;
export type DeviceInspectionState = Readonly<{session:SessionSnapshot;action:string|undefined;selectedId:number|undefined;details:ProfileDetails|undefined;message:string;localError:string|undefined}>;
const digest=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.slice().buffer as ArrayBuffer)),v=>v.toString(16).padStart(2,'0')).join('');
type Action={label:string;generation:number;stopped:boolean};
export class DeviceInspection {
 private state!:DeviceInspectionState;
 private readonly errorHistory:Readonly<{at:string;generation:number;action:string;message:string}>[]=[];
 private listeners=new Set<()=>void>();private generation=0;private action:Action|undefined;
 private disconnectTask:Promise<void>|undefined;private cancelled=false;
 private selectedId:number|undefined;private details:ProfileDetails|undefined;private detailsGeneration:number|undefined;
 private message='Device support has not been checked. Choose Connect Glyph explicitly.';private localError:string|undefined;
 constructor(private readonly device:GlyphReadOnlySession=createGlyphReadOnlySession(),private readonly hash:(bytes:Uint8Array)=>Promise<string>=digest){this.publish();}
 readonly getSnapshot=()=>this.state;
 readonly subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
 attach():()=>void {const a=this.device.subscribe(this.observe);this.observe();return()=>{a();void this.disconnect();};}
 private detailsCurrent():boolean {const s=this.device.getSnapshot();return Boolean(this.details&&this.detailsGeneration===this.generation&&s.profile===this.details.profile&&s.epoch===this.details.profile.epoch&&s.directory&&this.selectedId===this.details.profile.profileId);}
 private invalidate():void {++this.generation;this.details=undefined;this.detailsGeneration=undefined;}
 private publish():void {const session=this.device.getSnapshot();const details=this.detailsCurrent()?this.details:undefined;this.state=Object.freeze({session,action:this.disconnectTask?'Disconnecting':this.action?.label,selectedId:this.selectedId,details,message:this.message,localError:this.localError});for(const listener of this.listeners){try{listener();}catch{/* Presentation cannot acquire device ownership. */}}}
 readonly observe=()=>{const s=this.device.getSnapshot();if(this.selectedId!==undefined&&!s.directory?.entries.some(entry=>entry.profileId===this.selectedId)){this.selectedId=undefined;this.invalidate();}if(this.details&&!this.detailsCurrent()){this.details=undefined;this.detailsGeneration=undefined;}this.publish();};
 private active(ctx:Action):boolean {return this.action===ctx&&!ctx.stopped&&ctx.generation===this.generation;}
 private async invoke(label:string,work:(ctx:Action)=>Promise<void>,invalidate=true,clearSelection=false):Promise<void> {
  if(this.action||this.disconnectTask)return;
  if(clearSelection)this.selectedId=undefined;
  if(invalidate)this.invalidate();const ctx:Action={label,generation:this.generation,stopped:false};this.action=ctx;this.localError=undefined;this.publish();
  try{if(this.active(ctx))await work(ctx);}catch(cause){if(this.active(ctx)){this.errorHistory.push(Object.freeze({at:new Date().toISOString(),generation:this.generation,action:label,message:cause instanceof Error?cause.message:'Device inspection failed.'}));this.localError=this.device.getSnapshot().diagnostic?undefined:cause instanceof Error?cause.message:'Device inspection failed.';this.message=label+' did not complete. Explicit retry is required.';}}
  finally{if(this.action===ctx){this.action=undefined;this.publish();}}
 }
 connect(grantedIndex?:number):Promise<void> {return this.invoke('Connecting and checking identity',async ctx=>{this.cancelled=false;await this.device.connect(grantedIndex===undefined?'choose':{grantedIndex});if(!this.active(ctx))return;const identity=await this.device.getRuntimeIdentity();if(this.active(ctx))this.message=identity.context==='configurator'?'Identity captured. Read ProfileStore status explicitly to continue.':'Recovery identity captured. Read continuation is blocked; disconnect to end this inspection.';},true,true);}
 status():Promise<void> {return this.invoke('Reading ProfileStore status',async ctx=>{const status=await this.device.getProfileStoreStatus();if(this.active(ctx))this.message=status.ready?'Status captured. Refresh the stored profile list explicitly.':'Status captured but read continuation is blocked. Inspect the diagnostic; refresh STATUS explicitly or disconnect.';},true,true);}
 list():Promise<void> {return this.invoke('Listing stored profiles',async ctx=>{const directory=await this.device.listAllProfiles();if(this.active(ctx))this.message=directory.entries.length?'Choose one stored profile, then inspect it.':'The captured directory is empty.';},true,true);}
 select(profileId:number|undefined):void {this.invalidate();this.selectedId=profileId;this.localError=undefined;this.message='Selection changed. Inspect the selected profile explicitly.';this.publish();}
 read():Promise<void> {const selectedId=this.selectedId,directory=this.device.getSnapshot().directory,epoch=this.device.getSnapshot().epoch;return this.invoke('Reading selected profile',async ctx=>{if(selectedId===undefined||!directory)throw Error('Choose a profile from the complete current directory.');const profile=await this.device.readProfile(selectedId);if(!this.active(ctx)||this.device.getSnapshot().profile!==profile||this.device.getSnapshot().directory!==directory||this.device.getSnapshot().epoch!==epoch||this.selectedId!==selectedId)return;
   const wrapper=Uint8Array.from(profile.wrapper),body=profile.body===undefined?undefined:Uint8Array.from(profile.body);
   const [wrapperSha256,bodySha256]=await Promise.all([this.hash(wrapper),body===undefined?Promise.resolve(undefined):this.hash(body)]);
   if(!this.active(ctx)||this.device.getSnapshot().profile!==profile||this.device.getSnapshot().directory!==directory||this.device.getSnapshot().epoch!==epoch||this.selectedId!==selectedId)return;
   this.details=Object.freeze({profile,wrapperSha256,bodySha256});this.detailsGeneration=ctx.generation;this.message='Exact received bytes inspected. This is a captured device snapshot.';
  });}
 cancel():void {if(this.cancelled||this.disconnectTask)return;this.cancelled=true;if(this.action)this.action.stopped=true;this.invalidate();this.device.cancel();this.message='Read-only session cancelled. No automatic retry.';this.publish();}
 disconnect():Promise<void> {if(this.disconnectTask)return this.disconnectTask;if(this.action)this.action.stopped=true;this.invalidate();this.selectedId=undefined;
  const task=Promise.resolve().then(async()=>{try{await this.device.disconnect();this.message='Disconnected. Captured history remains available locally.';}catch(cause){this.localError=cause instanceof Error?cause.message:'Cleanup is unconfirmed.';this.message='Cleanup is unconfirmed. Connection ownership remains held.';}finally{if(this.disconnectTask===task)this.disconnectTask=undefined;this.publish();}});
  this.disconnectTask=task;this.message='Disconnecting; waiting for resource ownership to release.';this.publish();return task;
 }
 captureText():string {const details=this.detailsCurrent()?this.details:undefined;return JSON.stringify({format:'senscope-builder-device-inspection',version:1,capturedAt:new Date().toISOString(),notice:'Local captured evidence only. Export is not hardware acceptance. Pending/failed request outcomes remain explicit.',facade:Object.freeze({action:this.disconnectTask?'Disconnecting':this.action?.label??null,message:this.message,error:this.localError??null,selectionGeneration:this.generation,errorHistory:Object.freeze(this.errorHistory.slice()),inspectionUnavailableReason:details?null:this.localError??this.device.getSnapshot().diagnostic?.message??'No current selected READ with completed hashes.'}),session:this.device.getCapture(),selectedProfileId:this.selectedId??null,inspection:details??null},(_,value)=>typeof value==='bigint'?value.toString():value,2)+'\n';}
}
