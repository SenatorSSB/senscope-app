import type {
  DirectionKey,
  ModifierDirectionalMap,
  Profile,
  RawCoord,
} from "@senscope/domain";
import type { ModifierRevision } from "@senscope/modifier-assets";
import {
  loadLocalProfileLibraryRecord,
  saveProfileToLocalLibrary,
  type LocalProfileLibraryRecordV1,
} from "../appState";
import {
  constructPublication,
  preparePublication,
  type PublicationInput,
} from "../modifierAssets/publication";
import {
  browserRevisionRegistry,
  type RevisionRegistry,
} from "../modifierAssets/registry";
import { hasReusableDesign, studyIdentityKey } from "../modifierAssets/reusableDesigns";
import {
  createDefaultProfile,
  createProfileModifier,
  ensureActiveModifierId,
  deleteProfileModifier,
  duplicateProfileModifier,
  getEditableModifier,
  nextModifierLabel,
  renameProfileModifier,
  upsertProfileAssignment,
} from "../profile";
import { canMirrorDirections, directionRow, opposingDirection, rawMirror, stickCenter } from "./designDirections";
import { directionLabels } from "../solver/presets";
import type { Abi3Effect } from "@senscope/glyph-native";
import { isFixedDesign } from "./abi3Designer";

type DesignOptions = {
  documentId: string;
  name: string;
  study?: LocalProfileLibraryRecordV1;
  standalone?: boolean;
  revision?: ModifierRevision;
  datasetId?: string;
  profileAdapter?: {
    initial: Profile;
    recordEdit?: (description: string) => void;
    baseStick?: (id: string) => "leftStick" | "rightStick" | undefined;
    separateUse?: (effect: Abi3Effect, profile: Profile) => {profile: Profile; selected:string};
    stage: (before: Profile, after: Profile, selected: string) => { profile: Profile; selected: string; ids: ReadonlyMap<string,string> };
  };
};
type SaveState =
  | "Unsaved edits"
  | "Saving…"
  | "Saved locally"
  | "Could not save";
type SavedLink = {
  localId: string;
  revisions: Record<string, { lineage_id: string; revision_id: string }>;
};
type ReusableLink = {
  identity: SavedLink["revisions"][string];
  published: string;
};
type Selection = { modifierId: string; direction: DirectionKey };
type CenterAssignments = Readonly<Record<string, readonly DirectionKey[]>>;
type DesignState = Selection & {
  profile: Profile;
  centerAssignments: CenterAssignments;
  centerAssignmentsPending: boolean;
  dirty: boolean;
  taskLabel: string;
  saveState: SaveState;
  message: string;
  lastSavedStudy?: LocalProfileLibraryRecordV1;
};

function isCenter(point: RawCoord) {
  return point.raw_x === stickCenter.raw_x && point.raw_y === stickCenter.raw_y;
}

function keepCenterAssignments(profile: Profile, assignments: CenterAssignments): CenterAssignments {
  return Object.fromEntries(profile.modifiers.flatMap(modifier => {
    const directions = assignments[modifier.modifier_id];
    if (!Array.isArray(directions)) return [];
    const centered = directions.filter((direction: DirectionKey) => {
      if (!Number.isInteger(direction) || direction < 1 || direction > 9) return false;
      const point = modifier.outputs_by_direction[direction];
      return point && isCenter(point);
    }).sort((a, b) => a - b);
    return centered.length ? [[modifier.modifier_id, centered]] : [];
  }));
}

function readPreference<T>(key: string): T | undefined {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}

function storePreference(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function task(
  profile: Profile,
  modifierId: string,
  direction: DirectionKey,
  nativeMap: boolean,
): string {
  const modifier = profile.modifiers.find(row => row.modifier_id === modifierId);
  if (nativeMap && modifier && isFixedDesign(modifier)) return modifier.label + " · Fixed output";
  return modifier ? `${modifier.label} · ${direction} ${directionLabels[direction]}` : "Design";
}

/** Keeps reusable design intent separate from the working controller's native tables. */
export class DesignerSession {
  private readonly listeners = new Set<() => void>();
  private readonly key: string;
  private state: DesignState;
  private saved: Profile;
  private savedCenterAssignments: CenterAssignments;
  private persistedCenterAssignments: CenterAssignments;
  private readonly revisions = new Map<
    string,
    { lineage_id: string; revision_id: string }
  >();
  private readonly usedModifierIds = new Set<string>();
  private editorKeys = new Map<string, string>();
  private nextEditorKey = 0;
  private readonly published = new Map<string, string>();
  private saving: Promise<boolean> | undefined;
  private reusableCaptureId: string | undefined;
  private readonly startingSticks = new Map<string, "leftStick" | "rightStick">();
  private readonly pending = new Map<
    string,
    { content: string; input: PublicationInput }
  >();

  constructor(
    readonly options: DesignOptions,
    private readonly registry: RevisionRegistry = browserRevisionRegistry,
  ) {
    const {
      documentId,
      name,
      study,
      revision,
      datasetId = "ssbu-13.0.1-gc-left-stick",
    } = options;
    this.key =
      "senscope.design-workspace.v1." +
      JSON.stringify([documentId, revision?.lineage_id, revision?.revision_id]);
    const link = readPreference<SavedLink>(
      study ? studyIdentityKey(study.local_id) : this.key,
    );
    const restored =
      !options.profileAdapter && !study && !revision && typeof link?.localId === "string"
        ? loadLocalProfileLibraryRecord(link.localId)
        : undefined;
    const record =
      study ?? (restored?.status === "success" ? restored.record : undefined);
    let profile = options.profileAdapter?.initial ?? record?.payload ?? {
      ...createDefaultProfile(datasetId),
      profile_id: name + " · Modifier study",
      modifiers: [],
    };
    if (options.profileAdapter) {
      const known = readPreference<Record<string,ReusableLink>>(this.key + ".reusable");
      for (const modifier of profile.modifiers) {
        const id = modifier.modifier_id;
        const row = known?.[id];
        if (!row?.identity?.lineage_id || !row.identity.revision_id) continue;
        this.revisions.set(id,row.identity);
        this.published.set(id,row.published);
      }
    }
    for (const id of Object.keys(link?.revisions ?? {})) this.usedModifierIds.add(id);
    if (revision) {
      const content = revision.content;
      const modifier: ModifierDirectionalMap = {
        modifier_id: revision.lineage_id,
        label: content.label,
        symmetry_mode: content.symmetry_mode,
        outputs_by_direction: structuredClone(content.outputs_by_direction),
        ...(content.notes === undefined ? {} : { notes: [...content.notes] }),
      };
      profile = { ...profile, modifiers: [modifier] };
      this.revisions.set(modifier.modifier_id, {
        lineage_id: revision.lineage_id,
        revision_id: revision.revision_id,
      });
      this.published.set(modifier.modifier_id, JSON.stringify(modifier));
    } else if (link?.localId === record?.local_id && link?.revisions) {
      for (const modifier of profile.modifiers) {
        const identity = link.revisions[modifier.modifier_id];
        if (
          typeof identity?.lineage_id === "string" &&
          typeof identity.revision_id === "string"
        ) {
          this.revisions.set(modifier.modifier_id, identity);
          this.published.set(modifier.modifier_id, JSON.stringify(modifier));
        }
      }
    }
    this.trackModifiers(profile);
    const selection = (study && readPreference<Selection>(studyIdentityKey(study.local_id)+".selection")) ?? readPreference<Selection>(this.key + ".selection");
    const modifierId = ensureActiveModifierId(
      profile,
      selection?.modifierId ?? "",
    );
    const direction =
      !(options.profileAdapter && profile.modifiers.some(row => row.modifier_id === modifierId && isFixedDesign(row))) && Number.isInteger(selection?.direction) &&
      selection!.direction >= 1 &&
      selection!.direction <= 9
        ? selection!.direction
        : 5;
    this.saved = profile;
    this.savedCenterAssignments = options.profileAdapter
      ? keepCenterAssignments(profile, readPreference<CenterAssignments>(this.key + ".center-assignments") ?? {})
      : {};
    this.persistedCenterAssignments = this.savedCenterAssignments;
    this.state = {
      profile,
      centerAssignments: this.savedCenterAssignments,
      centerAssignmentsPending: false,
      modifierId,
      direction,
      taskLabel: task(profile, modifierId, direction, !!options.profileAdapter),
      dirty: false,
      saveState: record || options.profileAdapter ? "Saved locally" : "Unsaved edits",
      message:
        restored && restored.status !== "success" ? restored.message : "",
      ...(record ? { lastSavedStudy: record } : {}),
    };
  }

  /** A pending Design change may have a temporary modifier ID until the next section opens. */
  captureProfileHistory(): () => void {
    const {profile, centerAssignments, modifierId, direction} = this.state;
    const editorKeys = this.editorKeys;
    const saved = this.saved, savedCenters = this.savedCenterAssignments;
    const startingSticks = new Map(this.startingSticks);
    const revisions = new Map(this.revisions), published = new Map(this.published);
    return () => {
      this.saved = saved;
      this.savedCenterAssignments = savedCenters;
      this.startingSticks.clear();
      for (const [id, stick] of startingSticks) this.startingSticks.set(id, stick);
      for (const [id, revision] of revisions) this.revisions.set(id, revision);
      for (const [id, content] of published) this.published.set(id, content);
      this.editorKeys = editorKeys;
      this.replace(profile, modifierId, centerAssignments, false);
      this.select(modifierId, direction);
    };
  }
  readonly getSnapshot = (): DesignState => this.state;
  // An ABI3 save or rename can replace a native symbol. Keep the editor's
  // choices with the same design, even if a different one reuses its name.
  private trackModifiers(profile: Profile) {
    this.editorKeys = new Map(profile.modifiers.map(({modifier_id: id}) => {
      this.usedModifierIds.add(id);
      return [id, this.editorKeys.get(id) ?? String(this.nextEditorKey++)];
    }));
  }
  editorKey(id: string) {
    return this.editorKeys.get(id) ?? id;
  }
  baseStick(modifierId: string) {
    return this.options.profileAdapter?.baseStick?.(modifierId);
  }
  startingStick(modifierId: string) {
    return this.startingSticks.get(modifierId);
  }
  isDirectionAssigned(modifier: ModifierDirectionalMap, direction: DirectionKey) {
    const raw = modifier.outputs_by_direction[direction];
    // Every nine-way Glyph table has an intentional neutral output. Other
    // centered cells can still be untouched placeholders in a new modifier.
    return !!raw && (direction === 5 || !this.options.profileAdapter || isFixedDesign(modifier) || !isCenter(raw) ||
      !!this.state.centerAssignments[modifier.modifier_id]?.includes(direction));
  }
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private update(patch: Partial<DesignState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  select(modifierId: string, direction: DirectionKey) {
    const id = ensureActiveModifierId(this.state.profile, modifierId);
    if (this.options.profileAdapter && this.state.profile.modifiers.some(row => row.modifier_id === id && isFixedDesign(row))) direction = 5;
    this.update({
      modifierId: id,
      direction,
      taskLabel: task(this.state.profile, id, direction, !!this.options.profileAdapter),
    });
    storePreference(this.key + ".selection", { modifierId: id, direction });
    const savedId=this.state.lastSavedStudy?.local_id;
    if(savedId)storePreference(studyIdentityKey(savedId)+".selection",{modifierId:id,direction});
  }

  replace(profile: Profile, requestedModifier = this.state.modifierId, assignments = this.state.centerAssignments, record = true) {
    const id = ensureActiveModifierId(profile, requestedModifier);
    const direction = this.options.profileAdapter && profile.modifiers.some(row => row.modifier_id === id && isFixedDesign(row)) ? 5 : this.state.direction;
    const centerAssignments = keepCenterAssignments(profile, assignments);
    if (record && this.options.profileAdapter?.recordEdit) {
      const prior = this.state.profile.modifiers, next = profile.modifiers;
      const removed = prior.find(row => !next.some(entry => entry.modifier_id === row.modifier_id));
      const added = next.find(row => !prior.some(entry => entry.modifier_id === row.modifier_id));
      const changed = next.find(row => JSON.stringify(prior.find(entry => entry.modifier_id === row.modifier_id)) !== JSON.stringify(row));
      if (removed || added || changed || JSON.stringify(centerAssignments) !== JSON.stringify(this.state.centerAssignments)) {
        const name = changed?.label ?? next.find(row => row.modifier_id === id)?.label ?? "stick";
        const label = removed ? "remove " + removed.label : added ? "add " + added.label : "edit " + name;
        this.options.profileAdapter.recordEdit(label);
      }
    }
    this.trackModifiers(profile);
    const dirty = JSON.stringify(profile) !== JSON.stringify(this.saved) ||
      JSON.stringify(centerAssignments) !== JSON.stringify(this.savedCenterAssignments);
    if (id !== this.state.modifierId)
      storePreference(this.key + ".selection", {
        modifierId: id,
        direction,
      });
    this.update({
      profile,
      centerAssignments,
      centerAssignmentsPending: JSON.stringify(centerAssignments) !== JSON.stringify(this.persistedCenterAssignments),
      modifierId: id,
      direction,
      dirty,
      taskLabel: task(profile, id, direction, !!this.options.profileAdapter),
      saveState:
        dirty || (!this.state.lastSavedStudy && !this.options.profileAdapter) ? "Unsaved edits" : "Saved locally",
      message: "",
    });
  }

  apply(modifierId: string, direction: DirectionKey, raw: RawCoord, mirrored = false, explicit = true) {
    if (
      !this.state.profile.modifiers.some(
        (modifier) => modifier.modifier_id === modifierId,
      )
    )
      return;
    const profile = this.state.profile;
    if (this.options.profileAdapter && isFixedDesign(getEditableModifier(profile, modifierId))) {
      direction = 5;
      mirrored = false;
    }
    const pair = mirrored ? opposingDirection[direction] : undefined;
    const counterpart = pair ? rawMirror(raw) : undefined;
    if (pair && !counterpart) return;
    const next = upsertProfileAssignment(profile, { modifierId, directionKey: direction, rawCoord: raw });
    const applied = pair && counterpart
      ? upsertProfileAssignment(next, { modifierId, directionKey: pair, rawCoord: counterpart })
      : next;
    const symmetry = mirrored && canMirrorDirections(getEditableModifier(applied, modifierId)) ? "MIRROR_HORIZONTAL" : "NONE";
    const assignments = this.state.centerAssignments;
    const centers = new Set(assignments[modifierId]);
    for (const key of pair ? [direction, pair] : [direction]) {
      if (this.options.profileAdapter && explicit && isCenter(raw)) centers.add(key);
      else centers.delete(key);
    }
    this.replace({...applied, modifiers: applied.modifiers.map(modifier =>
      modifier.modifier_id === modifierId ? {...modifier, symmetry_mode: symmetry} : modifier)}, this.state.modifierId, {...assignments, [modifierId]: [...centers]});
    this.update({
      message: (explicit ? "Applied to " : "Reset ") + task(this.state.profile, modifierId, direction, !!this.options.profileAdapter) +
        (pair ? ` and mirrored to ${pair}.` : "."),
    });
  }

  fillStickMap(modifierId: string, fill: { point: RawCoord } | { row: DirectionKey }) {
    const modifier = this.state.profile.modifiers.find(row => row.modifier_id === modifierId);
    if (!modifier) return;
    const keys: DirectionKey[] = [1,2,3,4,5,6,7,8,9];
    const points = keys.map((_, index) => "point" in fill ? fill.point
      : modifier.outputs_by_direction[directionRow(fill.row)[index % 3]!]);
    if (points.some(point => !point)) return;
    const outputs_by_direction = { ...modifier.outputs_by_direction };
    const centers: DirectionKey[] = [];
    for (const [index, key] of keys.entries()) {
      const point = points[index]!;
      outputs_by_direction[key] = {...point};
      if (isCenter(point)) centers.push(key);
    }
    this.replace({ ...this.state.profile, modifiers: this.state.profile.modifiers.map(row => row === modifier
      ? { ...modifier, outputs_by_direction, symmetry_mode: "NONE" } : row) }, modifierId,
      { ...this.state.centerAssignments, [modifierId]: centers });
    this.update({message: "point" in fill
      ? "Every direction, including neutral, now sends the same offset."
      : "Copied the three offsets. Adding Up or Down now keeps the same output."});
  }

  applyPaired(profile: Profile, source: DirectionKey, target: DirectionKey, swap: boolean) {
    if (!this.options.profileAdapter) {
      this.replace(profile);
      return;
    }
    const modifierId = this.state.modifierId;
    const modifier = getEditableModifier(this.state.profile, modifierId);
    const centers = new Set(this.state.centerAssignments[modifierId]);
    if (this.isDirectionAssigned(modifier, source)) centers.add(target);
    else centers.delete(target);
    if (swap) {
      if (this.isDirectionAssigned(modifier, target)) centers.add(source);
      else centers.delete(source);
    }
    this.replace(profile, modifierId, {
      ...this.state.centerAssignments, [modifierId]: [...centers],
    });
  }

  add(label: string, start?: { stick: "leftStick" | "rightStick"; fromBase: boolean }) {
    const result = createProfileModifier(this.state.profile, { label, reservedIds: this.usedModifierIds });
    if (result.status === "success") {
      const profile = this.state.profile;
      const draft = this.options.standalone && profile.modifiers.length === 0
        && profile.profile_id === this.options.name + " · Modifier study"
        ? { ...result.profile, profile_id: label } : result.profile;
      const base = start?.fromBase && profile.modifiers.find(row => this.baseStick(row.modifier_id) === start.stick);
      const directions: DirectionKey[] = this.options.profileAdapter ? [1,2,3,4,5,6,7,8,9] : [5];
      const added = directions.reduce((profile, directionKey) => upsertProfileAssignment(profile, {
        modifierId: result.activeModifierId, directionKey,
        rawCoord: (base && base.outputs_by_direction[directionKey]) || stickCenter,
      }), draft);
      if (this.options.profileAdapter && start) this.startingSticks.set(result.activeModifierId, start.stick);
      this.replace({...added, modifiers:added.modifiers.map(row =>
        row.modifier_id === result.activeModifierId && canMirrorDirections(row)
          ? {...row, symmetry_mode:"MIRROR_HORIZONTAL"} : row)}, result.activeModifierId);
    }
  }

  rename(label: string, modifierId = this.state.modifierId) {
    if (this.baseStick(modifierId)) return;
    const result = renameProfileModifier(
      this.state.profile,
      modifierId,
      label,
    );
    if (result.status === "success") this.replace(result.profile);
    else this.update({ message: result.message });
  }

  duplicate(modifierId: string) {
    if (this.baseStick(modifierId)) return;
    const profile = this.state.profile;
    const result = duplicateProfileModifier(profile, modifierId, {
      label: nextModifierLabel(profile.modifiers.map(row => row.label)),
      reservedIds: this.usedModifierIds,
    });
    if (result.status === "success") this.replace(result.profile, result.activeModifierId, {
      ...this.state.centerAssignments,
      [result.activeModifierId]: this.state.centerAssignments[modifierId] ?? [],
    });
  }

  remove(modifierId: string) {
    if (this.baseStick(modifierId)) return;
    const result = deleteProfileModifier(this.state.profile, modifierId, true);
    if (result.status !== "success") return;
    this.replace(result.profile, modifierId === this.state.modifierId ? result.activeModifierId : this.state.modifierId);
  }

  discard() {
    if (!this.saving) this.replace(this.saved, this.state.modifierId, this.savedCenterAssignments, false);
  }

  refreshProfile(profile: Profile) {
    if (this.state.dirty || JSON.stringify(profile) === JSON.stringify(this.saved)) return;
    this.saved = profile;
    this.savedCenterAssignments = keepCenterAssignments(profile, this.savedCenterAssignments);
    this.replace(profile, this.state.modifierId, this.savedCenterAssignments, false);
  }

  separateUse(effect: Abi3Effect) {
    const separate = this.options.profileAdapter?.separateUse;
    if (!separate || !this.applyProfileEdits()) return;
    try {
      const {selected, profile} = separate(effect, this.saved);
      this.refreshProfile(profile);
      this.select(selected, this.state.direction);
      this.update({message:"This rule now uses its own copy. Edits to the copy leave the original modifier unchanged."});
    } catch (error) {
      this.update({message:error instanceof Error ? error.message : String(error)});
    }
  }

  applyProfileEdits(): boolean {
    const adapter = this.options.profileAdapter;
    if (!adapter || !this.state.dirty) return true;
    try {
      const result = adapter.stage(this.saved,this.state.profile,this.state.modifierId);
      for (const [from,to] of result.ids) {
        if (this.reusableCaptureId === from) this.reusableCaptureId = to;
        this.transferKey(this.revisions,from,to);
        this.transferKey(this.published,from,to);
        this.transferKey(this.startingSticks,from,to);
      }
      this.saved = result.profile;
      const assignments = Object.fromEntries(Object.entries(this.state.centerAssignments)
        .map(([id, directions]) => [result.ids.get(id) ?? id, directions]));
      this.editorKeys = new Map([...this.editorKeys].map(([id, key]) => [result.ids.get(id) ?? id, key]));
      this.savedCenterAssignments = keepCenterAssignments(result.profile, assignments);
      this.replace(result.profile, result.selected, this.savedCenterAssignments, false);
      this.rememberReusableLinks();
      return true;
    } catch (error) {
      this.update({saveState:"Could not save", message:error instanceof Error ? error.message : String(error)});
      return false;
    }
  }

  confirmProfileSaved() {
    if (!this.options.profileAdapter) return;
    this.persistedCenterAssignments = this.savedCenterAssignments;
    storePreference(this.key + ".center-assignments", this.persistedCenterAssignments);
    this.update({
      centerAssignmentsPending: JSON.stringify(this.state.centerAssignments) !== JSON.stringify(this.persistedCenterAssignments),
    });
  }

  private transferKey<T>(map: Map<string,T>, from: string, to: string) {
    if (!map.has(from)) return;
    map.set(to,map.get(from)!);
    map.delete(from);
  }

  private rememberReusableLinks() {
    const links = readPreference<Record<string,ReusableLink>>(this.key + ".reusable") ?? {};
    for (const {modifier_id:id} of this.saved.modifiers) {
      const identity = this.revisions.get(id);
      const published = this.published.get(id);
      if (!identity || !published) continue;
      links[id] = {identity,published};
    }
    storePreference(this.key + ".reusable",links);
  }

  async saveReusable(modifierId: string): Promise<void> {
    if (this.baseStick(modifierId)) return;
    const modifier = this.state.profile.modifiers.find(row => row.modifier_id === modifierId);
    if (!modifier || this.reusableCaptureId) return;
    this.reusableCaptureId = modifierId;
    let activeId = modifierId;
    try {
      const {label,symmetry_mode,outputs_by_direction,notes} = modifier;
      const content = JSON.stringify({label,symmetry_mode,outputs_by_direction,notes});
      if (this.published.get(modifierId) !== content) {
        const prior = this.revisions.get(modifierId);
        const input = preparePublication(modifier, prior && {
          lineage_id:prior.lineage_id, predecessor_revision_id:prior.revision_id,
        });
        const record = await constructPublication(input);
        await this.registry.admit(record);
        activeId = this.reusableCaptureId;
        this.published.set(activeId,content);
        this.revisions.set(activeId,record.revision);
      }
      const identity = this.revisions.get(activeId)!;
      if (!hasReusableDesign(identity)) {
        const result = saveProfileToLocalLibrary({
          ...this.state.profile, profile_id:modifier.label, modifiers:[modifier],
        });
        if (result.status !== "success") throw new Error(result.message);
        const id = result.record.local_id;
        if (!storePreference(studyIdentityKey(id),{localId:id,revisions:{[modifierId]:identity}})) {
          throw Error("The browser could not link the saved design to its reusable version.");
        }
        storePreference(studyIdentityKey(id)+".selection",{modifierId,direction:this.state.direction});
      }
      this.rememberReusableLinks();
      this.update({message:modifier.label + " is available under Saved reusable modifier in Controller."});
    } catch (error) {
      this.update({message:error instanceof Error ? error.message : String(error)});
    } finally {
      this.reusableCaptureId = undefined;
    }
  }

  save(): Promise<boolean> {
    if (!this.saving)
      this.saving = this.persist().finally(() => {
        this.saving = undefined;
      });
    return this.saving;
  }

  private async persist(): Promise<boolean> {
    if (this.options.profileAdapter) return this.applyProfileEdits();
    const profile = this.state.profile;
    if (this.state.lastSavedStudy && !this.state.dirty) return true;
    this.update({ saveState: "Saving…", message: "" });
    try {
      for (const modifier of profile.modifiers) {
        const content = JSON.stringify(modifier);
        if (this.published.get(modifier.modifier_id) === content) continue;
        // Saving an edit in an imported study must not publish unrelated existing modifiers.
        const prior = this.saved.modifiers.find(
          (m) => m.modifier_id === modifier.modifier_id,
        );
        if (
          this.state.lastSavedStudy &&
          prior &&
          content === JSON.stringify(prior)
        )
          continue;
        const previous = this.revisions.get(modifier.modifier_id);
        const retry = this.pending.get(modifier.modifier_id);
        const input =
          retry?.content === content
            ? retry.input
            : preparePublication(
                modifier,
                previous
                  ? {
                      lineage_id: previous.lineage_id,
                      predecessor_revision_id: previous.revision_id,
                    }
                  : undefined,
              );
        this.pending.set(modifier.modifier_id, { content, input });
        const record = await constructPublication(input);
        await this.registry.admit(record);
        this.pending.delete(modifier.modifier_id);
        this.revisions.set(modifier.modifier_id, {
          lineage_id: record.revision.lineage_id,
          revision_id: record.revision.revision_id,
        });
        this.published.set(modifier.modifier_id, content);
      }
      const result = saveProfileToLocalLibrary(profile);
      if (result.status !== "success") throw new Error(result.message);
      const link: SavedLink = {
        localId: result.record.local_id,
        revisions: Object.fromEntries(this.revisions),
      };
      // Each library row is an immutable snapshot. Reopening an older row must
      // retain its own lineage and predecessor even after successors are saved.
      const identified = storePreference(
        studyIdentityKey(result.record.local_id),
        link,
      );
      storePreference(studyIdentityKey(result.record.local_id)+".selection",{modifierId:this.state.modifierId,direction:this.state.direction});
      const remembered = storePreference(this.key, link) && identified;
      this.saved = profile;
      const dirty =
        JSON.stringify(this.state.profile) !== JSON.stringify(profile);
      this.update({
        dirty,
        saveState: dirty ? "Unsaved edits" : "Saved locally",
        lastSavedStudy: result.record,
        message: remembered
          ? "Modifier study saved locally. Controller adoption is a separate edit."
          : "Study saved in My Profiles. This browser could not retain its workspace shortcut.",
      });
      return !dirty;
    } catch (error) {
      this.update({
        saveState: "Could not save",
        message: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }
}
