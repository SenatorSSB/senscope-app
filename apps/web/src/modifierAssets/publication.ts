import { captureExistingModifier, createModifierAssetLineage, publishModifierRevision, validateModifierRevisionContent, type ExistingModifierInput, type IdSource } from "@senscope/modifier-assets";
import type { RevisionRecord } from "./registry";

export type ModifierCaptureSource = Readonly<{ modifier_id: string; label: string; outputs_by_direction: unknown; symmetry_mode: "NONE" | "MIRROR_HORIZONTAL"; notes?: readonly string[] | undefined }>;

export type PublicationInput = Readonly<{
  kind: "new" | "publish";
  modifier: ExistingModifierInput;
  lineage_id: string;
  revision_id: string;
  predecessor_revision_id?: string;
}>;
/** Capture explicit selected intent and fresh IDs before any asynchronous digest or storage work. */
export function preparePublication(modifier: ModifierCaptureSource | undefined, target?: Readonly<{ lineage_id: string; predecessor_revision_id: string }>, ids: IdSource = () => crypto.randomUUID()): PublicationInput {
  if (!modifier) throw new TypeError("The explicitly selected modifier is unavailable.");
  if (target && (!target.lineage_id || !target.predecessor_revision_id)) throw new TypeError("Select both an existing lineage and predecessor explicitly.");
  const content = validateModifierRevisionContent({ content_version: 1, label: modifier.label, outputs_by_direction: modifier.outputs_by_direction, symmetry_mode: modifier.symmetry_mode, ...(modifier.notes === undefined ? {} : { notes: modifier.notes }) });
  const snapshot = Object.freeze({ modifier_id: modifier.modifier_id, label: content.label, outputs_by_direction: content.outputs_by_direction, symmetry_mode: content.symmetry_mode, ...(content.notes === undefined ? {} : { notes: content.notes }) });
  return Object.freeze({ kind: target ? "publish" : "new", modifier: snapshot, lineage_id: target?.lineage_id ?? createModifierAssetLineage(ids).lineage_id, revision_id: ids(), ...(target === undefined ? {} : { predecessor_revision_id: target.predecessor_revision_id }) });
}
export async function constructPublication(input: PublicationInput): Promise<RevisionRecord> {
  const revision = input.kind === "new"
    ? (await captureExistingModifier(input.modifier, { lineage_id: input.lineage_id, revision_id: input.revision_id })).revision
    : await publishModifierRevision({ content_version: 1, label: input.modifier.label, outputs_by_direction: input.modifier.outputs_by_direction, symmetry_mode: input.modifier.symmetry_mode, ...(input.modifier.notes === undefined ? {} : { notes: input.modifier.notes }) }, input.lineage_id, () => input.revision_id, input.predecessor_revision_id);
  return Object.freeze({ record_version: 1, revision, origin: Object.freeze({ profile_modifier_id: input.modifier.modifier_id }) });
}
