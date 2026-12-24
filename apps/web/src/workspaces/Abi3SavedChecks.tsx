import { IdeNotice } from "./IdeNotice";
import { useEffect, useMemo, useState } from "react";
import type { Abi3ScenarioFrame, Abi3Source } from "@senscope/glyph-native";
import type { GlyphProfileBackend } from "@senscope/glyph-project";
import { checkChannels, describeReading, inspectCheck, readChecks, recordCheck, writeCheck, type CheckChannel, type ScenarioCheck } from "./abi3ScenarioChecks";

export function Abi3SavedChecks({project, source, frames, index, replay, backends}: {
  project: string; source: Abi3Source; frames: readonly Abi3ScenarioFrame[]; index: number;
  replay: (steps: string[][], index: number) => void; backends: readonly GlyphProfileBackend[];
}) {
  const [stored, setStored] = useState(() => readChecks(project));
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [channels, setChannels] = useState<CheckChannel[]>(["digital","ls","rs"]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const refresh = () => setStored(readChecks(project));
    refresh();
    window.addEventListener("senscope-scenario-checks", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("senscope-scenario-checks", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [project]);
  const results = useMemo(() => stored.checks.map(check => {
    try { return {check, difference:inspectCheck(source, check)}; }
    catch (error) { return {check, error:error instanceof Error ? error.message : String(error)}; }
  }), [source, stored]);
  function persist(check: ScenarioCheck, remove = false) {
    try { writeCheck(project, check, remove); }
    catch { setMessage("The browser could not save this change. Check available browser storage."); return; }
    setMessage((remove ? "Removed " : "Saved ") + check.name + ".");
    setNaming(false);
    setName("");
  }
  return <section className="abi3-saved-checks" aria-label="Saved checks">
    <h3>Saved checks</h3>
    {results.length === 0 && <p>Save a sequence of holds to check it again after editing this profile.</p>}
    {results.length > 0 && <ul>{results.map(({check, difference, error}) => <li key={check.id}>
      <strong>{check.name}</strong> · {error ? "Could not evaluate this check" : difference ? "Changed at step " + difference.index : "Passed"}
      {error && <p role="alert">{error}</p>}
      {difference && <p>{checkChannels[difference.channel]} · expected {describeReading(difference.channel, difference.expected, backends)} · now {describeReading(difference.channel, difference.actual, backends)}</p>}
      <div className="ide-actions">
        <button type="button" disabled={!!error} onClick={() => replay(check.steps.map(step => [...step.held]), difference?.index ?? check.steps.length - 1)}>
          {difference ? "Inspect changed step" : "Replay check"}</button>
        <button type="button" aria-label={"Remove check " + check.name} onClick={() => persist(check, true)}>Remove</button>
      </div>
    </li>)}</ul>}
    {naming ? <form onSubmit={event => {
      event.preventDefault();
      persist(recordCheck(name, channels, frames.slice(0,index + 1)));
    }}>
      <label>Check name <input autoFocus value={name} onChange={event => setName(event.target.value)} /></label>
      <fieldset><legend>Outputs to check at each step</legend>
        {(Object.keys(checkChannels) as CheckChannel[]).map(channel => <label className="controller-check" key={channel}>
          <input type="checkbox" checked={channels.includes(channel)} onChange={event =>
            setChannels(event.target.checked ? [...channels, channel] : channels.filter(c => c !== channel))}/>{checkChannels[channel]}
        </label>)}
      </fieldset>
      <p>Steps 0–{index} will be saved in this browser.</p>
      <div className="ide-actions"><button type="submit" disabled={!name.trim() || !channels.length || index === 0}>Save check</button>
        <button type="button" onClick={() => setNaming(false)}>Cancel</button></div>
    </form> : <button type="button" disabled={index === 0} onClick={() => {setMessage(""); setNaming(true);}}>Save sequence as a check</button>}
    {stored.error && <p role="alert">{stored.error}</p>}{message && <IdeNotice onDismiss={() => setMessage("")}>{message}</IdeNotice>}
  </section>;
}
