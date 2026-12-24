import { VisibleChoices } from "../workspaces/VisibleChoices";
import {
  glyphPlateLabels, glyphProfileBackends, newGlyphUltimateProfileDefaults, requireGlyphPlate,
  type GlyphPlate, type GlyphProfileBackend,
} from '@senscope/glyph-project';
import { useState } from 'react';
import type { Abi3Session } from './Abi3Session';
import { editGlyphName, GlyphNameField, readGlyphName } from './GlyphNameField';
import { PlateIllustration } from "../workspaces/PlateIllustration";
import { ultimateStarter } from './ultimateStarter';

export function NewGlyphProfileForm({ session, busy, onCreated }: { session: Abi3Session; busy: boolean; onCreated?:()=>void; }) {
  const [nameDraft, setName] = useState(() => editGlyphName(''));
  const [plate, setPlate] = useState<GlyphPlate>(newGlyphUltimateProfileDefaults.plate);
  const [backends, setBackends] = useState<readonly GlyphProfileBackend[]>(newGlyphUltimateProfileDefaults.backends);
  const [starter, setStarter] = useState(true);
  const name = readGlyphName(nameDraft);

  return <section className="panel authored-profile builder-new-profile">
      <div className="new-profile-layout">
      <form onSubmit={event => {
        event.preventDefault();
        if (busy || !name || !backends.length) return;
        const source = JSON.stringify(ultimateStarter(plate, starter), null, 2) + '\n';
        void session.inspectNewAbi3Profile({ plate, settings: { name, rank: 0, backends }, source }).then(ok => {
          if (ok) onCreated?.();
        });
      }}>
        <fieldset disabled={busy} aria-label="New Glyph profile">
          <GlyphNameField label="Profile name" draft={nameDraft} disabled={busy} onChange={setName} showExactButton={false} />
          <VisibleChoices label="Layout plate" value={plate} onChange={setPlate}
            options={Object.entries(glyphPlateLabels).map(([id,label]) => [requireGlyphPlate(Number(id)),label])} />
          <fieldset className="new-profile-backends">
            <legend>Where you’ll play</legend>
            {glyphProfileBackends.map(({id, label}) =>
              <label key={id}><input type="checkbox" checked={backends.includes(id)} onChange={event =>
                setBackends(event.target.checked ? [...backends, id] : backends.filter(value => value !== id))
              } />{label}</label>)}
          </fieldset>
          <label><input type="checkbox" checked={starter} onChange={event => setStarter(event.target.checked)} /> Start with button assignments</label>
          <details>
            <summary>Advanced setup</summary>
            {nameDraft.format === "text" && <button type="button"
              onClick={() => setName({format:"json", text:JSON.stringify(nameDraft.text)})}>Edit exact name as JSON</button>}
          </details>
          <button type="submit" className="retry-button" disabled={!name || !backends.length}>Create profile</button>
        </fieldset>
      </form>
      <figure className="new-plate-preview"><PlateIllustration plate={glyphPlateLabels[plate]} highlighted={new Set()} /><figcaption>Glyph · {glyphPlateLabels[plate]} plate</figcaption></figure>
      </div>
    </section>;
}
