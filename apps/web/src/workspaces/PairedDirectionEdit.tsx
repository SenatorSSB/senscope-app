import { useState, useSyncExternalStore } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Profile } from "@senscope/domain";
import {
  buildDirectionPairViewModel,
  copyProfileAssignmentToPairedDirection,
  getModifierRawCoord,
  mirrorProfileAssignmentToPairedDirection,
  swapPairedProfileAssignments,
} from "../profile";
import type { DesignerSession } from "./designerSession";
import { offsetText } from "./designDirections";
import { directionLabels } from "../solver/presets";

export function PairedDirectionEdit({
  session,
  dataset,
}: {
  session: DesignerSession;
  dataset: IndexedDataset;
}) {
  const { profile, modifierId, direction } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  const pair = buildDirectionPairViewModel({
    dataset,
    profile,
    modifierId,
    directionKey: direction,
  });
  const [preview, setPreview] = useState<{
    before: Profile;
    after: Profile;
    label: string;
  }>();
  function stage(action: "Copy" | "Mirror" | "Swap") {
    const edit =
      action === "Copy"
        ? copyProfileAssignmentToPairedDirection(profile, direction, modifierId)
        : action === "Mirror"
          ? mirrorProfileAssignmentToPairedDirection(
              profile,
              dataset,
              direction,
              modifierId,
            )
          : swapPairedProfileAssignments(profile, direction, modifierId);
    if (edit.status === "success")
      setPreview({ before: profile, after: edit.profile, label: action });
  }
  const pairedDirection = pair.pairedDirectionKey;
  if (!pairedDirection) return null;
  const coords = (p: Profile, key: typeof direction) => {
    const value = getModifierRawCoord(p, modifierId, key);
    return value ? offsetText(value) : "Unassigned";
  };
  return (
    <section>
      <h4>{directionLabels[direction]} and {directionLabels[pairedDirection]}</h4>
      <p className="design-caption">Copy sends the same offset for both directions. Mirror reverses the horizontal game output for {directionLabels[pairedDirection]}. Swap exchanges the two offsets.</p>
      <button disabled={!pair.copyAvailable} onClick={() => stage("Copy")}>
        Preview copy
      </button>
      <button disabled={!pair.mirrorAvailable} onClick={() => stage("Mirror")}>
        Preview mirror
      </button>
      <button disabled={!pair.swapAvailable} onClick={() => stage("Swap")}>
        Preview swap
      </button>
      {preview && preview.before === profile && (
        <section aria-label="Paired change preview">
          {[direction, pairedDirection].map((key) => (
            <p key={key}>
              {directionLabels[key]} · {coords(profile, key)} → {coords(preview.after, key)}
            </p>
          ))}
          <button
            onClick={() => {
              session.applyPaired(preview.after, direction, pairedDirection, preview.label === "Swap");
              setPreview(undefined);
            }}
          >
            Apply {preview.label.toLowerCase()}
          </button>
          <button onClick={() => setPreview(undefined)}>Cancel</button>
        </section>
      )}
    </section>
  );
}
