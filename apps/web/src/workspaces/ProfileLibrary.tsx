import { IdeNotice } from "./IdeNotice";
import { useState } from "react";
import type { Abi3SessionState } from "../builder/Abi3Session";
import type { GlyphSetController } from "../builder/GlyphSetController";
import type { Abi3GlyphProject } from "@senscope/glyph-project";
import type { LocalProfileLibraryListResult } from "../appState";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { PlateIllustration } from "./PlateIllustration";
import { IdeDialog } from "./IdeDialog";
import {
  readResume,
  recentProfile,
  workspaceNames,
  type IdeLocation,
} from "./profileLocation";

type Props = {
  state: Abi3SessionState;
  glyph: null | ReturnType<GlyphSetController["getSnapshot"]>;
  studies: LocalProfileLibraryListResult;
  go: (route: IdeLocation) => void;
  onNewStudy: () => void;
  onRefresh: () => void;
  onRemoveProfile: (projectId: string, handle: string) => Promise<void>;
  onArchiveStudy: (localId: string) => void;
  filter: "all" | "studies";
};

type Removal =
  | { kind: "profile"; id: string; label: string; handle: string }
  | { kind: "study"; id: string; label: string };

export function ProfileLibrary({
  state,
  glyph,
  studies,
  go,
  onNewStudy,
  onRefresh,
  onRemoveProfile,
  onArchiveStudy,
  filter,
}: Props) {
  const [removal, setRemoval] = useState<Removal>();
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [removalNotice, setRemovalNotice] = useState("");
  const modern = state.catalog?.current ?? [];
  const last = recentProfile();
  const recentStudy = studies.records.find(
    (record) => "study/" + record.local_id === last,
  );
  const allProfiles = modern.map(row => row.bundle.project);
  const recent =
    allProfiles.find((project) => project.project_id === last) ??
    (!recentStudy && allProfiles.length === 1 ? allProfiles[0] : undefined);
  const open = (project: Pick<Abi3GlyphProject,"project_id">) =>
    go({
      area: "profile",
      id: project.project_id,
      page: readResume(project.project_id)?.page ?? "overview",
    });
  const empty =
    state.catalogAvailable && modern.length === 0;
  const showStudies = filter === "studies" ? studies.records : [];
  const shownEmpty = filter === "studies" ? !showStudies.length : empty;
  const queued = removal?.kind === "profile" && glyph?.draft.retainedProjects.has(removal.id);
  function askRemoval(choice: Removal) {
    setRemoval(choice);
    setRemoveError("");
    setRemovalNotice("");
  }
  function deleteProfileButton(id: string, label: string, handle: string) {
    return <button className="ide-danger-quiet" type="button" disabled={!state.catalogAvailable || state.busy || state.editing}
      onClick={() => askRemoval({kind: "profile", id, label, handle})}>Delete local copy</button>;
  }
  async function confirmRemoval() {
    if (!removal || removing || queued) return;
    setRemoving(true);
    try {
      if (removal.kind === "profile") await onRemoveProfile(removal.id, removal.handle);
      else onArchiveStudy(removal.id);
      setRemovalNotice(removal.label + (removal.kind === "profile" ? " removed from My Profiles." : " archived."));
      setRemoval(undefined);
    } catch (reason) {
      setRemoveError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setRemoving(false);
    }
  }
  function glyphRelation(projectId: string, handle: string) {
    const queued = glyph?.draft.queuedProfiles.get(projectId);
    if (queued) return queued.every(queuedHandle => queuedHandle === handle) ? "Queued for Glyph" : "Edited since queuing";
    const verified = glyph?.verified.get(projectId);
    if (!verified) return "Local only";
    if (verified !== handle) return "Edited since last Glyph save";
    return glyph?.draft.connected ? "Verified on Glyph" : "Last verified on Glyph";
  }
  return (
    <>
      {removalNotice && <IdeNotice onDismiss={() => setRemovalNotice("")}>{removalNotice}</IdeNotice>}
      {removal && <IdeDialog
        title={removal.kind === "profile" ? "Delete local copy?" : "Archive reusable design?"}
        onStay={() => {if (!removing) setRemoval(undefined);}}>
        <p>{removal.kind === "profile"
          ? `Remove ${removal.label} from My Profiles. Stored revisions are retained for recovery.`
          : `Remove ${removal.label} from Reusable modifiers and from the saved designs offered for new assignments.`}</p>
        {queued && <p>On Glyph, undo any removal and then undo the queued update or install before deleting this local copy.</p>}
        {removeError && <p role="alert">{removeError}</p>}
        <div className="ide-actions">
          <button type="button" disabled={removing} onClick={() => setRemoval(undefined)}>Cancel</button>
          <button className="ide-danger" type="button" disabled={removing || queued} onClick={() => void confirmRemoval()}>
            {removal.kind === "profile" ? "Delete local copy" : "Archive design"}
          </button>
        </div>
      </IdeDialog>}
      {recent && filter !== "studies" && (
        <section className="ide-panel ide-resume">
          <div>
            <h2>Continue {recent.package_settings.name}</h2>
            <p>
              {readResume(recent.project_id)?.task ??
                "Open the profile overview"}
            </p>
          </div>
          <button className="ide-primary" onClick={() => open(recent)}>
            Resume{" "}
            {workspaceNames[readResume(recent.project_id)?.page ?? "overview"]}
          </button>
        </section>
      )}
      {recentStudy && (
        <section className="ide-panel ide-resume">
          <div>
            <h2>Continue {recentStudy.profile_id}</h2>
            <p>
              {readResume("study/" + recentStudy.local_id)?.task ??
                "Modifier study"}
            </p>
          </div>
          <button
            className="ide-primary"
            onClick={() => go({ area: "study", id: recentStudy.local_id })}
          >
            Resume Design
          </button>
        </section>
      )}
      {shownEmpty ? (
        <section className={"ide-panel ide-empty" + (filter === "all" ? " ide-feature" : "")}>
          <div className="ide-feature-copy">
          <h2>{filter === "studies" ? "Reusable modifiers" : "Create your first profile"}</h2>
          <p>
            {filter === "studies"
              ? "Save a stick-coordinate design to use it in controller profiles."
              : "Create a controller profile to design modifiers and set up its buttons."}
          </p>
          {filter === "all" && <div className="ide-actions">
            <button className="ide-primary" onClick={() => go({ area: "glyph" })}>Configure on Glyph <WorkspaceIcon name="arrow" /></button>
            <button onClick={() => go({ area: "new" })}>Create a profile offline</button>
            <button onClick={() => go({ area: "files" })}>Open or import a file</button>
          </div>}
          </div>
          {filter === "all" && <PlateIllustration />}
        </section>
      ) : (
        <section
          className="ide-panel ide-library-table"
          aria-label="Local profile library"
        >
          {!state.catalogAvailable && (
            <p role="status">
              {state.catalogError
                ? "Local profiles could not be read. " + state.catalogError
                : "Reading local profiles…"}
            </p>
          )}
          {studies.message && <p role="status">{studies.message}</p>}
          {(state.catalogError || studies.status !== "success") && (
            <button onClick={onRefresh}>Check local storage again</button>
          )}
          <div className="library-table-scroll" tabIndex={0} role="region" aria-label="Profile list"><table>
            <thead>
              <tr>
                <th>Profile</th>
                <th>Kind</th>
                <th>Local state</th>
                <th>Glyph relation</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filter === "all" && modern.map(({ bundle: { project, record } }) => (
                <tr key={project.project_id}>
                  <th>{project.package_settings.name}</th><td>Ultimate</td><td>Saved locally</td>
                  <td>{glyphRelation(project.project_id, record.handle)}</td>
                  <td><div className="ide-actions">
                    <button disabled={!state.catalogAvailable} onClick={() => open(project)}>Open profile</button>
                    {deleteProfileButton(project.project_id, project.package_settings.name, record.handle)}
                  </div></td>
                </tr>
              ))}
              {showStudies.map((record) => (
                <tr key={"study/" + record.local_id}>
                  <th>{record.profile_id}</th>
                  <td>Reusable modifier design</td>
                  <td>
                    Saved locally · {record.assignment_count}{" "}
                    {record.assignment_count === 1
                      ? "assignment"
                      : "assignments"}
                  </td>
                  <td>No device target</td>
                  <td>
                    <div className="ide-actions"><button
                      onClick={() => go({ area: "study", id: record.local_id })}
                    >
                      Open Design
                    </button>
                    <button type="button" onClick={() => askRemoval({kind: "study", id: record.local_id, label: record.profile_id})}>
                      Archive design
                    </button></div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      )}
      <section className="ide-panel ide-footnote">
        <WorkspaceIcon name="disk" />
        <div>
          <h2>Your work stays local</h2>
          <p>
            Save in this browser. Use File / Share to keep a portable backup.
          </p>
        </div>
        {filter === "studies" && <button onClick={onNewStudy}>New reusable modifier design</button>}
      </section>
    </>
  );
}
