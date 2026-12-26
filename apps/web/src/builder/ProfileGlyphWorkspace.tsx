import {lazy,Suspense,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {describeGlyphBackend,describeGlyphPlate,type Abi3GlyphProject} from '@senscope/glyph-project';
import type {Abi3Session} from './Abi3Session';
import type {builderDeviceTools} from './builderDeviceTools';
import {displayGlyphName,editGlyphName,GlyphNameField,readGlyphName} from './GlyphNameField';
import {glyphRenameProblem} from './glyphManagementDraft';
import {accepts,type GlyphSetController} from './GlyphSetController';
import {ProfileSetTools} from './ProfileSetTools';
import {setRoutes,type Abi3Set} from './abi3Set';
import {downloadBuilderBytes} from './lifecycle';

const AdvancedInspection=lazy(()=>import('./GlyphInspection'));
type Props={
  session:Abi3Session;tools:ReturnType<typeof builderDeviceTools>;active:boolean;
  onOpenCandidate():void;onChooseProfile():void;onReviewProfile():void;
  writeProfile?:{projectId:string}|undefined;onBackToEditor?():void;
};
type State=ReturnType<GlyphSetController['getSnapshot']>;
function title(profile:Abi3GlyphProject) {return displayGlyphName(profile.package_settings.name);}
function exportSet(set:Abi3Set) {
  downloadBuilderBytes('glyph-set.json',new TextEncoder().encode(JSON.stringify(set)));
}

function SlotActions({controller,row,index,count,editable,onEdit}:{
  controller:GlyphSetController;row:Abi3GlyphProject;index:number;count:number;editable:boolean;onEdit:()=>void;
}) {
  const name=title(row);
  const [rename,setRename]=useState<ReturnType<typeof editGlyphName>>();
  const next=rename && readGlyphName(rename);
  const problem=next!==undefined && glyphRenameProblem(next);
  return <>
    <div className="ide-glyph-row-actions">
      <button disabled={!editable} aria-label={'Edit '+name} onClick={onEdit}>Edit</button>
      <button disabled={!editable} aria-label={'Rename '+name}
        onClick={()=>setRename(editGlyphName(row.package_settings.name))}>Rename</button>
      {count>4 && <label>Move to position
        <select aria-label={'Move '+name+' to position'} disabled={!editable} value={index}
          onChange={event=>controller.move(index,Number(event.target.value))}>
          {Array.from({length:count},(_,i)=><option key={i} value={i}>{i+1}</option>)}
        </select>
      </label>}
      {([-1,1] as const).map(direction=>{
        const label=direction<0?'Move up':'Move down';
        return <button key={direction} disabled={!editable || index+direction<0 || index+direction>=count}
          aria-label={label+' · '+name} title={label}
          onClick={()=>controller.move(index,index+direction)}>{direction<0?'↑':'↓'}</button>;
      })}
      <button disabled={!editable} className="ide-danger-quiet" aria-label={'Delete '+name}
        onClick={()=>controller.remove(index)}>Delete</button>
    </div>
    {rename && <form onSubmit={event=>{
      event.preventDefault();
      if (!editable || !next || problem) return;
      controller.rename(index,next);
      setRename(undefined);
    }}>
      <GlyphNameField label={'New name for '+name} draft={rename} disabled={!editable} onChange={setRename}/>
      {problem && <small role="alert">{problem}</small>}
      <button disabled={!editable || !next || !!problem || next===row.package_settings.name}>Stage rename</button>
      <button type="button" onClick={()=>setRename(undefined)}>Cancel</button>
    </form>}
  </>;
}

function List({controller,state,editable,onEdit}:{
  controller:GlyphSetController;state:State;editable:boolean;onEdit:(index:number)=>void;
}) {
  const {set,changes}=state.draft;
  const old=state.inventory;
  const compare=!!changes.length;
  const count=Math.max(set.profiles.length,old?.profiles.length??0);
  return <section className="ide-glyph-card glyph-set" data-compare={compare} aria-label="Virtual Glyph">
    <h2>Your virtual Glyph</h2>
    <p>{compare?'Upload replaces all saved slots and startup defaults with your working copy.':'Arrange the list here. Your changes stay local until you upload.'}</p>
    <h3>Profile slots · {set.profiles.length} / 30</h3>
    <div className="glyph-set-scroll">
      <table className="glyph-set-slots" aria-label="Profile slots">
        <thead><tr><th scope="col">Slot</th>{compare && <th className="glyph-set-original" scope="col">Last read from Glyph</th>}
          <th className="glyph-set-working" scope="col">Working copy</th>
          <th scope="col">Profile actions</th></tr></thead>
        <tbody>{Array.from({length:count},(_,index)=>{
          const before=old?.profiles[index],row=set.profiles[index];
          const from=old?.profiles.findIndex(p=>p.project_id===row?.project_id)??-1;
          const previous=old?.profiles[from];
          const removed=before && !set.profiles.some(p=>p.project_id===before.project_id);
          const tags=[];
          if (!previous) tags.push('Added');
          else if (row && compare) {
            if (from!==index) tags.push('Moved');
            if (title(row)!==title(previous)) tags.push('Renamed');
            if (row.native_source_text!==previous.native_source_text || row.layout_plate!==previous.layout_plate)
              tags.push('Design changed');
            const settings=(p:Abi3GlyphProject)=>JSON.stringify([{...p.package_settings,name:undefined},p.stored_labels]);
            if (settings(row)!==settings(previous)) tags.push('Settings changed');
          }
          return <tr key={index}><td>{index+1}</td>
            {compare && <td className="glyph-set-original">{before ? title(before) : '—'}
              {removed && <div><span className="glyph-set-change" data-change="Removed">Removed</span></div>}</td>}
            <th className="glyph-set-working" scope="row">{row ? <>
              {title(row)}
              {compare && <div className="glyph-set-tags">{tags.map(tag=>
                <span key={tag} className="glyph-set-change" data-change={tag}>{tag}</span>)}</div>}
              <small>{row.package_settings.backends.map(describeGlyphBackend).join(', ') || 'All connections'} · {describeGlyphPlate(row.layout_plate)}</small>
            </> : '—'}</th>
            <td>{row && <SlotActions key={row.project_id} row={row} index={index} count={set.profiles.length}
              editable={editable} controller={controller} onEdit={()=>onEdit(index)}/>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <h3>Startup defaults</h3>
    <p>Choose which profile starts for each connection. Without a default, select a profile on Glyph to play.</p>
    <div className="ide-glyph-defaults">
      {Object.entries(setRoutes).map(([route,backend])=>{
        const options=set.profiles.filter(p=>accepts(p,route));
        const id=set.defaults[route],before=old?.profiles.find(p=>p.project_id===old.defaults[route]);
        const invalid=id && !options.some(p=>p.project_id===id);
        return <label key={route}>{describeGlyphBackend(backend)}
          <select aria-label={'Saved default for '+describeGlyphBackend(backend)} disabled={!editable} value={id??''}
            onChange={event=>controller.setDefault(route,event.currentTarget.value)}>
            {invalid && <option value={id} disabled>Choose a new default</option>}
            <option value="">No saved default</option>
            {options.map(p=><option key={p.project_id} value={p.project_id}>{set.profiles.indexOf(p)+1} · {title(p)}</option>)}
          </select>
          {compare && <small>On Glyph · {before?title(before):'No saved default'}</small>}
        </label>;
      })}
    </div>
  </section>;
}

export function ProfileGlyphWorkspace({session,tools,active,onOpenCandidate,onChooseProfile,writeProfile,onBackToEditor}:Props) {
  const controller=tools.installed;
  const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot);
  const local=useSyncExternalStore(session.subscribe,session.getSnapshot);
  const pendingHeading=useRef<HTMLHeadingElement>(null);
  const successHeading=useRef<HTMLHeadingElement>(null);
  const uploadProblem=useRef<HTMLParagraphElement>(null);
  const awaitingResult=useRef(false);
  const [target,setTarget]=useState('');
  const [forget,setForget]=useState(false);
  const [advanced,setAdvanced]=useState(false);
  useEffect(()=>controller.attach(),[controller]);
  const {draft,inventory,pending,action,recovering}=state;
  const {set,connected,changes,applying}=draft;
  // At slot 30 the outcome is several screens above the upload button.
  // Return focus once, without stealing it from another workspace.
  useEffect(()=>{
    if (!active || action || !awaitingResult.current) return;
    const result=state.error ? uploadProblem.current : successHeading.current;
    if (result) {
      awaitingResult.current=false;
      result.focus();
    }
  },[active,action,state.error,draft.applied]);
  const editable=connected && !action && !pending;
  const count=set.profiles.length;
  const removed=inventory?.profiles.filter(p=>!set.profiles.some(r=>r.project_id===p.project_id)).length??0;
  const working=local.abi3Working;
  const projectId=working?.project.project_id;
  const linked=projectId && controller.linked(projectId);
  const canStage=editable && !!working?.expectedCurrent && !working.dirty && local.abi3Draft===undefined && !local.busy && !local.editing;
  const canUpload=connected && !action && (!!recovering || !pending) && count>0 && count<=30 && !draft.invalidDefault;
  async function edit(index:number) {
    const address=window.location.href;
    if (await controller.edit(index) && window.location.href===address) onOpenCandidate();
  }
  if (advanced) return <section className="ide-glyph-workspace" hidden={!active}>
    <h1 id="profile-ide-glyph-heading" tabIndex={-1}>Glyph</h1>
    <Suspense fallback={<p role="status">Opening diagnostics…</p>}>
      <AdvancedInspection onClose={()=>setAdvanced(false)}/>
    </Suspense>
  </section>;
  return <section className="ide-glyph-workspace" hidden={!active} aria-labelledby="profile-ide-glyph-heading">
    <header className="ide-glyph-header">
      <div>
        <h1 id="profile-ide-glyph-heading" tabIndex={-1}>Glyph</h1>
        <p>{connected ? state.recovery?'Glyph connected · Recovery':'Glyph connected · Compatible' :
          action?'Checking Glyph':'Plug in Glyph and select Configurator on its screen.'}</p>
      </div>
      <div>
        {connected && <button disabled={!!action} onClick={()=>void controller.disconnect()}>Disconnect</button>}
        <button className="retry-button" disabled={!!action}
          onClick={()=>void controller.download()}>Download from Glyph</button>
      </div>
    </header>
    {state.error && <p ref={uploadProblem} tabIndex={-1} role="alert">{state.error}</p>}
    {action && <p role="status">{action}</p>}
    {!action && !changes.length && state.lightingWarning && <p role="note">{state.lightingWarning}</p>}
    {!action && state.message && <p role="status">{state.message}</p>}
    {draft.applied>0 && !action && <section className="ide-glyph-card" aria-label="Saved to Glyph">
      <h2 ref={successHeading} tabIndex={-1}>Saved to Glyph</h2><p>Verified {draft.applied===1?'1 profile':'all '+draft.applied+' profiles'} and startup defaults. Restart Glyph to play.</p>
    </section>}
    {!applying && (pending || state.recovery) && <section className="ide-glyph-card ide-glyph-attention" aria-label="Upload recovery">
      <h2>{state.recovery?'Glyph needs a complete upload':'Check the saved set'}</h2>
      {state.recovery && !pending && <p>Restart only with the exact interrupted set. Open Profile sets and choose Replace entire set from file.</p>}
      {pending && <>
        <p>The complete set of {pending.set.profiles.length} profiles is still in this browser.
          {!connected?' Choose Download from Glyph to check whether the upload finished.':
            ' Review it against this Glyph. Uploading again replaces the entire set.'}</p>
        <button disabled={!!action} onClick={()=>exportSet(pending.set)}>Download retained copy</button>
        {connected && !recovering && <button className="retry-button" disabled={!!action}
          onClick={()=>controller.reviewPending()}>Review retained set</button>}
        {forget ? <>
          <p>Only remove this recovery copy if you have another copy or no longer need it.</p>
          <button disabled={!!action} onClick={()=>{setForget(false);void controller.forgetPending();}}>Remove retained copy</button>
          <button disabled={!!action} onClick={()=>setForget(false)}>Cancel</button>
        </> : <button disabled={!!action} onClick={()=>setForget(true)}>Forget upload…</button>}
      </>}
      {state.recovery && <p>If you switched to older firmware, reinstall the version that last saved your profiles
        using its Update UF2. Then choose Download from Glyph.</p>}
      <p>Keep a copy of your profiles. Fresh Install erases all profiles and settings.</p>
    </section>}
    {!pending && !applying && !state.recovery && <section className="ide-glyph-card" aria-label="Write to Glyph">
      {state.authored && working ? <>
        <h2>{draft.profileQueued?'Queued':'Prepare for Glyph'} · {displayGlyphName(state.authored.name)}</h2>
        {state.authored.projectOnlyNames && <p role="alert">Some custom names exceed Glyph’s storage limit.
          Keep your original editable project. The controller will store the program with standard names.</p>}
        {writeProfile && <button onClick={onBackToEditor}>Back to editor</button>}
        {connected && <>
          {draft.profileChanged ? <button className="retry-button" disabled={!canStage} onClick={()=>controller.replaceQueuedProfile()}>Update queued copy</button> :
            !draft.profileQueued && <>
              {linked && set.profiles.some(p=>p.project_id===linked) && <button className="retry-button" disabled={!canStage}
                onClick={()=>controller.stageProfile(linked)}>Replace {title(set.profiles.find(p=>p.project_id===linked)!)}</button>}
              <button disabled={!canStage || count>=30} className="retry-button" onClick={()=>controller.stageProfile()}>
                {linked?'Add as a copy':writeProfile?'Add to list':'Stage install of '+displayGlyphName(state.authored.name)}</button>
              {!!count && <span className="ide-glyph-row-actions">
                <label>Replace a slot<select value={target} onChange={e=>setTarget(e.currentTarget.value)}>
                  <option value="">Choose a slot</option>
                  {set.profiles.map((p,i)=><option key={p.project_id} value={p.project_id}>{i+1} · {title(p)}</option>)}
                </select></label>
                <button disabled={!canStage || !set.profiles.some(p=>p.project_id===target)}
                  onClick={()=>{controller.stageProfile(target);setTarget('');}}>Replace selected slot</button>
              </span>}
            </>}
        </>}
      </> : <p>Open a local profile and choose Prepare for Glyph to add or replace a slot.</p>}
      <button disabled={!!action} onClick={onChooseProfile}>Choose another profile</button>
    </section>}
    {!connected && !action && !changes.length && !pending &&
      <button onClick={()=>setAdvanced(true)}>Advanced device tools</button>}
    {(inventory || count>0) && <List state={state} controller={controller} editable={editable && !state.recovery} onEdit={index=>void edit(index)}/>}
    {connected && !pending && <ProfileSetTools controller={controller} active={active} disabled={!editable} pending={!!changes.length}/>}
    {changes.length>0 && <section className="ide-glyph-card" aria-label="Pending changes">
      <h2 ref={pendingHeading} tabIndex={-1}>{applying?'Saving to Glyph':'Pending changes'}</h2>
      <ol>{changes.map((step,index)=><li key={index}>{step.label}</li>)}</ol>
      {applying && state.progress && <progress aria-label="Profiles sent" max={state.progress.total} value={state.progress.done}/>}
      {state.lightingWarning && !applying && <p>{state.lightingWarning}</p>}
      {draft.invalidDefault && <p role="alert">Choose a compatible {draft.invalidDefault} default or No saved default before uploading.</p>}
      {!count && <p role="alert">Add at least one profile before uploading.</p>}
      {!pending && !applying && <>
        <button disabled={!!action} onClick={()=>controller.undo()}>Undo last change</button>
        <button disabled={!!action} onClick={()=>controller.discardDraft()}>Discard pending changes</button>
        <button disabled={!!action || !count || !!draft.invalidDefault} onClick={()=>exportSet(set)}>Download working copy</button>
      </>}
    </section>}
    {!!changes.length && (!pending || recovering || applying) &&
      <div className="ide-glyph-upload" role="group" aria-label="Glyph upload">
        {!applying && <>
          <button onClick={()=>pendingHeading.current?.focus()}>Review pending changes ({changes.length})</button>
          {!!removed && <strong>Removes {removed} {removed===1?'profile':'profiles'}</strong>}
        </>}
        {applying && <span>{state.progress && state.progress.done<state.progress.total ?
          state.progress.done+' of '+state.progress.total+' profiles sent' : action}</span>}
        <button className="ide-primary" disabled={!canUpload} onClick={()=>{
          awaitingResult.current=true;
          void controller.upload();
        }}>
          {applying?'Uploading…':recovering?'Upload again':'Upload to Glyph'}</button>
      </div>}
  </section>;
}
