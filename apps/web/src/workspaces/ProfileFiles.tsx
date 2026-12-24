import { IdeNotice } from "./IdeNotice";
import { exportAbi3GlyphProject } from "@senscope/glyph-project";
import { useState, type ChangeEvent } from "react";
import type { Abi3Session } from "../builder/Abi3Session";
import type {
  Abi3SessionState,
} from "../builder/Abi3Session";
import { downloadBuilderBytes, errorDetail } from "../builder/lifecycle";

type Props = {
  session: Abi3Session;
  state: Abi3SessionState;
  settingsEdited: boolean;
  onOpen: () => void;
};
export function ProfileFiles({ session, state, settingsEdited, onOpen }: Props) {
  const [feedback, setFeedback] = useState("");
  const busy = state.busy || state.editing;
  const previousSaves = state.catalog?.bundles.filter(({record}) =>
    !state.catalog?.current.some(({index}) => index.current_handle === record.handle)) ?? [];
  const download = (name: string, bytes: Uint8Array, type?: string) => {
    setFeedback(
      downloadBuilderBytes(name, bytes, type)
        ? "Download started."
        : "Download unavailable. The working profile is still open.",
    );
  };
  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setFeedback("Reading profile file…");
    session.cancelOpenCandidate();
    try {
      await session.inspectBackup(file.name, () => file.arrayBuffer());
      setFeedback("");
    } catch (reason) {
      setFeedback(errorDetail(reason));
    }
  }
  return (
    <div className="ide-file-grid">
      <section className="ide-panel">
        <h2>Import a profile</h2>
        <p>Choose an Ultimate ABI3 project backup (.json). Check the name before opening it.</p>
        <input type="file" aria-label="Choose file" disabled={busy} onChange={e => void importFile(e)} />
        {state.abi3Candidate && <section className="ide-inset" aria-label="Inspected ABI3 project">
          <h3>{state.abi3Candidate.project.package_settings.name}</h3>
          <p>Ultimate ABI3 · project backup</p>
          <button disabled={busy} onClick={onOpen}>Open inspected project</button>
          <button onClick={() => session.cancelOpenCandidate()}>Cancel</button>
        </section>}
        {state.diagnostic && <p role="alert">{state.diagnostic.detail}</p>}
      </section>
      {state.abi3Working && <section className="ide-panel">
        <h2>Export this profile</h2>
          <p>{state.abi3Working.project.package_settings.name}</p>
          {settingsEdited ? <p>Apply or discard your changes in Profile settings before exporting.</p>
            : state.abi3Draft !== undefined && <p>Choose Save locally to include your latest controller edits before exporting.</p>}
          <button disabled={busy || settingsEdited || state.abi3Draft !== undefined} onClick={async () => {
            try { download("senscope-abi3-project.json", await exportAbi3GlyphProject(state.abi3Working!.project)); }
            catch (reason) { setFeedback(errorDetail(reason)); }
          }}>Export project backup</button>
          {(state.abi3Working.originalDescription || session.originalAbi3Bytes()) && <details>
            <summary>Original imported files</summary>
            {state.abi3Working.originalDescription && <><p>{state.abi3Working.originalDescription}</p>
              <button onClick={()=>download("original-config.pb",session.copyAbi3OriginalFile("config")!,"application/octet-stream")}>Export original Config</button>
              <button onClick={()=>download("original-package.pb",session.copyAbi3OriginalFile("package")!,"application/octet-stream")}>Export original managed package</button>
            </>}
            {session.originalAbi3Bytes() && <button onClick={() => download(state.abi3Working!.originalDescription ? "original-read.pb" : "original-project.json", session.originalAbi3Bytes()!, state.abi3Working!.originalDescription ? "application/octet-stream" : "application/json")}>Download original bytes</button>}
          </details>}
      </section>}
      {previousSaves.length > 0 &&
        <details className="ide-panel"><summary>Previous local saves ({previousSaves.length})</summary>
          <div className="inspection-scroll"><table><thead><tr><th>Profile</th><th>Saved revision</th><th>Action</th></tr></thead>
          <tbody>{previousSaves.map(({project,record})=><tr key={record.handle}>
            <th scope="row">{project.package_settings.name}</th><td><code>{record.handle}</code></td>
            <td><button disabled={busy} aria-label={"Inspect "+project.package_settings.name+" · "+record.handle} onClick={async()=>{
              await session.inspectLocal(record.handle);
              if(session.getSnapshot().abi3Candidate?.project.project_id===project.project_id) onOpen();
            }}>Inspect</button></td></tr>)}</tbody></table></div>
        </details>}
      {busy ? <p role="status">{feedback || "Reading profile…"}</p> :
        <IdeNotice onDismiss={() => setFeedback("")}>{feedback}</IdeNotice>}
    </div>
  );
}
