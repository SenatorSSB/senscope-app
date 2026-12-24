import {editGlyphName, GlyphNameField, readGlyphName} from './GlyphNameField';
import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from 'react';
import {describeGlyphPlate, glyphProfileBackends, type GlyphPackageSettings, type Abi3GlyphProject} from '@senscope/glyph-project';
import type { Abi3Session } from "./Abi3Session";
import {errorDetail} from './lifecycle';

type Backend = GlyphPackageSettings['backends'][number];

interface Props {
  applyDraftRef?: RefObject<(()=>Promise<boolean>) | undefined>;
  onDraftChanged?: (edited: boolean) => void;
  session: Abi3Session;
  working: Readonly<{project:Abi3GlyphProject; generation:number}>;
  changed: () => void;
}

export function BuilderPackagePreview({session, working, changed, onDraftChanged,applyDraftRef}: Props) {
  const {project, generation} = working;
  const stored = project.package_settings;
  const [nameDraft, setName] = useState(() => editGlyphName(stored?.name ?? ''));
  const name = readGlyphName(nameDraft);
  const [rank, setRank] = useState(String(stored?.rank ?? 0));
  const [backends, setBackends] = useState<readonly Backend[]>(stored?.backends ?? []);
  const [edited, setEdited] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  const settingsIdentity=JSON.stringify([project.layout_plate,stored]);
  const basis=useRef(settingsIdentity);
  const stale=edited&&basis.current!==settingsIdentity;
  function resetDraft(){
    setName(editGlyphName(stored?.name??''));setRank(String(stored?.rank??0));
    setBackends(stored?.backends??[]);basis.current=settingsIdentity;setEdited(false);onDraftChanged?.(false);setMessage('');
  }
  useEffect(()=>{
    if(!edited&&basis.current!==settingsIdentity)resetDraft();
  },[edited,settingsIdentity]);
  useLayoutEffect(()=>{
    if(!applyDraftRef)return;
    applyDraftRef.current=apply;
    return ()=>{applyDraftRef.current=undefined;};
  });
  function edit() {
    if(!edited)basis.current=settingsIdentity;
    changed();
    setEdited(true);
    onDraftChanged?.(true);
    setMessage('');
  }

  async function apply():Promise<boolean> {
    if (pending || stale || name === undefined) return false;
    setPending(true);
    try {
      await session.applyPackageDetails(generation, {name, rank: rank === '' ? NaN : Number(rank), backends}, project.layout_plate);
      setEdited(false);
      onDraftChanged?.(false);return true;
    } catch (cause) { setMessage(errorDetail(cause));return false; }
    finally { setPending(false); }
  }

  const rankField = <label>Display rank<input type="number" required min="0" max="4294967295" step="1" value={rank}
    onChange={event => setRank(event.currentTarget.value)}
    onInvalid={event => {
      const details = event.currentTarget.closest("details");
      if (details) details.open = true;
    }} /></label>;

  const form = <form onSubmit={event => {event.preventDefault();void apply();}} onChange={edit}>
    <fieldset disabled={pending}>
      <legend>Profile settings</legend>
      <GlyphNameField label="Profile name" draft={nameDraft} disabled={pending} showExactButton={false}
        onChange={next => {edit(); setName(next);}} />
      <fieldset><legend>Where you’ll play</legend>{glyphProfileBackends.map(({id, label}) =>
        <label key={id}><input type="checkbox" checked={backends.includes(id)} onChange={event =>
          setBackends(event.target.checked ? [...backends, id] : backends.filter(value => value !== id))}/>{label}</label>)}</fieldset>
      <details>
        <summary>Advanced settings</summary>
        {rankField}
        <small>To reorder installed profiles, use Glyph.</small>
        {nameDraft.format === "text" && <button type="button" onClick={() => {
          edit();
          setName({format:"json",text:JSON.stringify(nameDraft.text)});
        }}>Edit exact name as JSON</button>}
      </details>
      {stale && <p role="alert">The saved package fields changed while you were editing. Discard this staged edit to inspect their current values.</p>}
      {edited && <button type="button" disabled={pending} onClick={resetDraft}>Discard staged settings</button>}
      <button disabled={stale || pending || name === undefined || !edited}>Apply package settings</button>
    </fieldset>
  </form>;

  return <section className="panel authored-profile" aria-label="Authored Glyph profile">
    {form}
    <p>Layout plate · {describeGlyphPlate(project.layout_plate)}</p>
    {message && <p role="status">{message}</p>}
  </section>;
}
