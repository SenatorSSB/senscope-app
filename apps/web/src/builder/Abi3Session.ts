import type { reconstructObservedAbi3Profile } from './installation/reconstructObservedAbi3Profile';
type Abi3Observation = Awaited<ReturnType<typeof reconstructObservedAbi3Profile>>;
import { ABI3_AXES, parseNativeAbi3Source, type Abi3Axis } from "@senscope/glyph-native";
import { abi3ProjectSource, blankAbi3Source, createAbi3GlyphProject, exportAbi3GlyphProject, inspectPortableGlyphProject, validateAbi3GlyphProject, type GlyphPackageSettings, type GlyphPlate, type Abi3GlyphProject } from "@senscope/glyph-project";
import { loadProjectCatalog } from "./custody";
import { abi3OriginalKey, type Abi3OriginalFile, createBrowserProjectStorage, loadRecoveryInputs } from "./projectStorage";
import { errorDetail } from "./lifecycle";
import { abi3TriggerAuthoringSource, withAbi3GameCubeTriggers } from "./abi3GameCubeTriggers";
import type { ProjectCatalog, RecoveryRecord } from "./custody";

export type Abi3Working = Readonly<{originalDescription?: string; neutralizedAxes: readonly Abi3Axis[]; triggerNotice?: string; project: Abi3GlyphProject; generation: number; expectedCurrent: string | undefined; dirty: boolean}>;
type Abi3EditCheckpoint = { label: string; project: Abi3GlyphProject; draft: string | undefined; restoreDesign?: (() => void) | undefined };
export type Abi3Candidate = Readonly<{originalDescription?: string; project: Abi3GlyphProject; baseGeneration: number; expectedCurrent: string | undefined; dirty: boolean}>;

export type Abi3SessionState = Readonly<{
  abi3Draft?: string | undefined;
  abi3Working?: Abi3Working | undefined;
  abi3Candidate?: Abi3Candidate | undefined;
  catalog: ProjectCatalog | undefined;
  catalogAvailable: boolean;
  catalogError: string | undefined;
  originalsAvailable: boolean;
  originalsError: string | undefined;
  originals: readonly RecoveryRecord[] | undefined;
  busy: boolean;
  message: string;
  diagnostic: Readonly<{stage: string; code: string; detail: string}> | undefined;
  stagedHandle: string | undefined;
  editing: boolean;
}>;
type ProfileStorage = {
  catalog: typeof loadProjectCatalog;
  storage: typeof createBrowserProjectStorage;
  originals: typeof loadRecoveryInputs;
};
const storage: ProfileStorage = {catalog:loadProjectCatalog, storage:createBrowserProjectStorage, originals:loadRecoveryInputs};

/** Player-facing session. The only paths to an editable profile validate an ABI3 project. */
export class Abi3Session {
  protected state: Abi3SessionState = Object.freeze({ catalog: undefined, catalogAvailable: false, catalogError: undefined, originalsAvailable: false, originalsError: undefined, originals: undefined, busy: false, message: "Create a profile or open an ABI3 project backup to begin.", diagnostic: undefined, stagedHandle: undefined, editing: false });
  private savedAbi3Project: Abi3GlyphProject | undefined;
  private pastEdits: Abi3EditCheckpoint[] = [];
  private futureEdits: Abi3EditCheckpoint[] = [];
  private captureDesign: (() => () => void) | undefined;
  protected originalFiles: readonly Abi3OriginalFile[] = [];
  protected candidateFiles: readonly Abi3OriginalFile[] = [];
  protected abi3Original: Uint8Array | undefined;
  protected candidateOriginal: Uint8Array | undefined;
  protected saving = false;
  protected generation = 0;
  protected operation = 0;
  private catalogOperation = 0;
  private listeners = new Set<() => void>();
  constructor(private readonly persistence: ProfileStorage = storage) {}
  readonly getSnapshot = (): Abi3SessionState => this.state;
  get currentGeneration(): number { return this.generation; }
  readonly subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  protected update(patch: Partial<Abi3SessionState>): void { this.state = Object.freeze({ ...this.state, ...patch }); for (const listener of this.listeners) listener(); }
  protected fail(stage: string, code: string, reason: unknown): void { this.update({ diagnostic: { stage, code, detail: errorDetail(reason) } }); }
  /** Apply explicit package details to the same portable generation the user edited. */
  async applyPackageDetails(generation: number, values: Pick<GlyphPackageSettings, "name" | "rank" | "backends">, plate: GlyphPlate): Promise<void> {
    const modern = this.state.abi3Working;
    if (modern) {
      if (plate !== modern.project.layout_plate) throw Error("Package settings belong to a different layout plate.");
      if (!await this.editAbi3Project(generation,{
        ...(this.state.abi3Draft === undefined ? {} : {native_source_text:this.state.abi3Draft}),
        package_settings:{...modern.project.package_settings,...values},
      }))
        throw Error(this.state.diagnostic?.detail ?? "Reopen the current package settings.");
      return;
    }
    throw Error("Open an ABI3 profile before changing its settings.");
  }

  async refreshLocal(): Promise<void> {
    const operation = ++this.catalogOperation;
    this.update({ catalogAvailable: false, catalogError: undefined });
    try {
      const catalog = await this.persistence.catalog();
      if (operation !== this.catalogOperation) return;
      this.update({ catalog, catalogAvailable: true, catalogError: undefined });
    } catch (error) { if (operation === this.catalogOperation) this.update({ catalogError: errorDetail(error) }); }
    try { const originals = await this.persistence.originals(); if (operation === this.catalogOperation) this.update({ originals, originalsAvailable: true, originalsError: undefined }); }
    catch (error) { if (operation === this.catalogOperation) this.update({ originalsAvailable: false, originalsError: errorDetail(error) }); }
  }
  /** Stage a versioned project for explicit opening. Opening never selects a device operation. */
  async inspectAbi3Project(load: () => Promise<Abi3GlyphProject>, observation?: Abi3Observation): Promise<boolean> {
    if (this.state.busy || this.state.editing || this.saving) return false;
    const operation = ++this.operation, baseGeneration = this.generation;

    this.candidateFiles = [];
    this.candidateOriginal = undefined;
    this.update({ abi3Candidate: undefined, busy: true, diagnostic: undefined });
    try {
      const project = await validateAbi3GlyphProject(await load());
      if (operation !== this.operation || baseGeneration !== this.generation) return false;
      const association = observation?.association;
      const description = association && ("Original READ · ID " + association.id + " · revision " + association.revision +
        " · store generation " + association.generation + " · incarnation " + association.incarnation);
      if (observation && description) {
        const backup = observation.copyBackup();
        this.candidateFiles = [
          {kind:"rich-read",name:"original-read.pb",detail:description,bytes:backup.readPayload},
          {kind:"config",name:"original-config.pb",detail:description,bytes:backup.config},
          {kind:"package",name:"original-package.pb",detail:description,bytes:backup.packageBody},
        ];
      }
      this.candidateOriginal = observation?.exportOriginal();
      // The verified device record is a clean baseline even before a local save.
      this.update({ abi3Candidate: Object.freeze({ project, ...(description && {originalDescription:description}), baseGeneration, dirty: !observation, expectedCurrent: undefined }) });
      return true;
    } catch (reason) {
      if (operation === this.operation) this.fail("project-open", "INVALID_ABI3_PROJECT", reason);
      return false;
    } finally {
      if (operation === this.operation) this.update({ busy: false });
    }
  }
  async inspectNewAbi3Profile(input: Parameters<typeof createAbi3GlyphProject>[0]): Promise<boolean> {
    return this.inspectAbi3Project(() => {
      const source = input.source === undefined ? blankAbi3Source() : parseNativeAbi3Source(input.source);
      if (input.source === undefined) for (const axis of ABI3_AXES) source.axisPolicies[axis] = "neutral";
      const realized = input.settings.backends.includes(3) ? withAbi3GameCubeTriggers(source) : source;
      const text = realized === source && input.source !== undefined ? input.source : JSON.stringify(realized, null, 2) + "\n";
      return createAbi3GlyphProject({ ...input, source: text });
    });
  }
  applyAbi3Candidate(): boolean {
    const candidate = this.state.abi3Candidate;
    if (!candidate || candidate.baseGeneration !== this.generation || this.saving) return false;
    // A local save can advance the stored handle without editing the project.
    // Only use our own freshly saved handle when opening a revision of that same ID.
    const active = this.state.abi3Working;
    const expectedCurrent = active && !active.dirty && active.project.project_id === candidate.project.project_id &&
      this.savedAbi3Project === active.project ? active.expectedCurrent : candidate.expectedCurrent;
    const source = abi3ProjectSource(candidate.project);
    const neutralizedAxes = Object.freeze(ABI3_AXES.filter(axis => source.axisPolicies[axis] === "off"));
    for (const axis of neutralizedAxes) source.axisPolicies[axis] = "neutral";
    let updated = source;
    let triggerNotice: string | undefined;
    if (candidate.project.authoring_origin === "authored" && candidate.project.package_settings.backends.includes(3)) {
      const realized = withAbi3GameCubeTriggers(source);
      if (realized !== source) {
        try {
          parseNativeAbi3Source(JSON.stringify(realized));
          updated = realized;
          triggerNotice = "Added full GameCube presses to ordinary L/R trigger assignments.";
        } catch (reason) {
          triggerNotice = "The GameCube trigger update could not fit this profile. " + errorDetail(reason);
        }
      }
    }
    const converted = neutralizedAxes.length > 0 || updated !== source;
    const project = converted
      ? Object.freeze({ ...candidate.project, native_source_text: JSON.stringify(updated, null, 2) + "\n" }) : candidate.project;

    this.abi3Original = this.candidateOriginal;
    this.originalFiles = this.candidateFiles;
    if (converted && this.candidateOriginal && !this.originalFiles.length) {
      this.originalFiles = [{ kind: "portable", name: "original-project.json",
        detail: "Original saved project before automatic updates", bytes: this.candidateOriginal }];
    }
    this.candidateFiles = [];
    this.candidateOriginal = undefined;
    this.clearAbi3History();
    this.savedAbi3Project = candidate.dirty ? undefined : candidate.project;
    this.update({ abi3Draft: undefined, abi3Working: Object.freeze({ project, neutralizedAxes, ...(triggerNotice && {triggerNotice}), ...(candidate.originalDescription && {originalDescription:candidate.originalDescription}), generation: ++this.generation,
      expectedCurrent, dirty: candidate.dirty || converted || expectedCurrent !== candidate.expectedCurrent }), abi3Candidate: undefined,

      diagnostic: undefined, stagedHandle: undefined, message: "Opened Ultimate ABI3 project." });
    return true;
  }
  /** A guard may apply one staged source edit and save it before opening the already inspected input. */
  recheckAfterAbi3Save(before: Abi3Working, candidate: Abi3Candidate): boolean {
    const current = this.state.abi3Working;
    if (!current || current.project.project_id !== before.project.project_id || current.dirty ||
        !current.expectedCurrent || this.state.abi3Draft !== undefined || this.saving ||
        candidate.baseGeneration !== before.generation || current.generation !== before.generation + 1) return false;
    const expectedCurrent = candidate.project.project_id === before.project.project_id && candidate.expectedCurrent === before.expectedCurrent
      ? current.expectedCurrent : candidate.expectedCurrent;
    if (this.state.abi3Candidate === candidate) {
      this.update({abi3Candidate:Object.freeze({...this.state.abi3Candidate,baseGeneration:current.generation,expectedCurrent})});
      return true;
    }
    return false;
  }
  /** Local profile history never stores device operations or browser custody handles to restore. */
  get undoLabel() { return this.pastEdits.at(-1)?.label; }
  get redoLabel() { return this.futureEdits.at(-1)?.label; }
  attachDesignHistory(capture: () => () => void) { this.captureDesign = capture; }
  protected clearAbi3History() {
    this.captureDesign = undefined;
    this.savedAbi3Project = undefined;
    this.pastEdits = [];
    this.futureEdits = [];
  }
  private profileCheckpoint(label: string): Abi3EditCheckpoint | undefined {
    const working = this.state.abi3Working;
    return working && {label, project:working.project, draft: this.state.abi3Draft, restoreDesign: this.captureDesign?.()};
  }
  recordAbi3Edit(label: string) {
    const point = this.profileCheckpoint(label);
    if (!point) return;
    this.pastEdits.push(point);
    if (this.pastEdits.length > 50) this.pastEdits.shift();
    this.futureEdits = [];
  }
  stepAbi3History(direction: "undo" | "redo"): string | undefined {
    if (this.saving || this.state.busy || this.state.editing) return;
    const past = direction === "undo" ? this.pastEdits : this.futureEdits;
    const future = direction === "undo" ? this.futureEdits : this.pastEdits;
    const point = past.at(-1);
    const working = this.state.abi3Working;
    if (!point || !working || point.project.project_id !== working.project.project_id) return;
    future.push(this.profileCheckpoint(point.label)!);
    past.pop();
    const saved = this.savedAbi3Project;
    const matchesSettings = !!saved && saved.layout_plate === point.project.layout_plate &&
      JSON.stringify(saved.package_settings) === JSON.stringify(point.project.package_settings) &&
      JSON.stringify(saved.stored_labels) === JSON.stringify(point.project.stored_labels);
    const matchesSave = matchesSettings && saved.native_source_text === (point.draft ?? point.project.native_source_text);
    const project = matchesSave ? saved : point.project;
    const dirty = !matchesSettings || project.native_source_text !== saved.native_source_text;
    point.restoreDesign?.();
    this.update({abi3Working: Object.freeze({...working, project, dirty, generation:++this.generation}),
      abi3Draft: matchesSave ? undefined : point.draft, stagedHandle:undefined, diagnostic:undefined});
    return point.label;
  }
  setAbi3SourceDraft(text: string, label: string | null = "native source edit"): void {
    const current = this.state.abi3Working;
    if (current && !this.state.busy && !this.state.editing && text !== (this.state.abi3Draft ?? current.project.native_source_text)) {
      if (label) this.recordAbi3Edit(label);
      this.update({ abi3Draft: text === current.project.native_source_text ? undefined : text });
    }
  }
  copyAbi3OriginalFile(kind:string): Uint8Array | undefined {
    return this.originalFiles.find(file=>file.kind===kind)?.bytes.slice();
  }
  originalAbi3Bytes(): Uint8Array | undefined { return this.abi3Original?.slice(); }
  async editAbi3Project(generation: number, patch: Partial<Pick<Abi3GlyphProject, "native_source_text" | "package_settings" | "stored_labels" | "layout_plate">>, label = "profile settings"): Promise<boolean> {
    const before = this.state.abi3Working;
    if (!before || generation !== before.generation || this.state.busy || this.state.editing) return false;
    this.update({ editing: true, diagnostic: undefined });
    try {
      if (Object.keys(patch).some(key => !["native_source_text", "package_settings", "stored_labels", "layout_plate"].includes(key))) {
        throw Error("Only source, package settings, stored labels and layout plate can be edited.");
      }
      const updated = { ...before.project, ...patch };
      const hasGameCube = updated.package_settings.backends.includes(3);
      if (before.project.package_settings.backends.includes(3) !== hasGameCube) {
        const source = abi3ProjectSource(updated);
        const realized = hasGameCube ? withAbi3GameCubeTriggers(source) : abi3TriggerAuthoringSource(source);
        if (realized !== source) updated.native_source_text = JSON.stringify(realized, null, 2) + "\n";
      }
      const project = await validateAbi3GlyphProject(updated);
      if (this.state.abi3Working !== before) return false;
      const effectiveBefore = {...before.project, native_source_text: this.state.abi3Draft ?? before.project.native_source_text};
      if ((Object.keys(patch) as (keyof typeof patch)[]).some(key =>
          JSON.stringify(effectiveBefore[key]) !== JSON.stringify(project[key]))) this.recordAbi3Edit(label);
      this.update({ abi3Draft: undefined, abi3Working: Object.freeze({ ...before, project, generation: ++this.generation, dirty: true }) });
      return true;
    } catch (reason) {
      this.fail("project-edit", "INVALID_ABI3_EDIT", reason);
      return false;
    } finally { this.update({ editing: false }); }
  }
  async saveAbi3Working(): Promise<boolean> {
    const working = this.state.abi3Working;
    if (!working || this.state.abi3Draft !== undefined || this.saving || this.state.busy || this.state.editing) return false;
    this.saving = true;
    this.update({ busy: true, diagnostic: undefined });
    let storage: ReturnType<ProfileStorage["storage"]> | undefined;
    try {
      storage = this.persistence.storage(working.project.project_id, working.expectedCurrent, this.originalFiles);
      const handle = await storage.commit(await exportAbi3GlyphProject(working.project));
      await storage.publishCurrent(handle);
      if (this.state.abi3Working !== working) return false;
      this.savedAbi3Project = working.project;
      this.update({ abi3Working: Object.freeze({ ...working, expectedCurrent: handle, dirty: false }), stagedHandle: undefined });
      return true;
    } catch (reason) {
      this.update({ stagedHandle: storage?.committedHandle });
      this.fail("local-save", "LOCAL_SAVE_FAILED", reason);
      return false;
    } finally { this.saving = false; this.update({ busy: false }); await this.refreshLocal(); }
  }

  async inspectBackup(name: string, read: () => Promise<ArrayBuffer>): Promise<void> {
    if (this.state.busy || this.saving || this.state.editing) return;
    const operation = ++this.operation, baseGeneration = this.generation;
    const active = this.state.abi3Working;
    this.candidateFiles = [];
    this.candidateOriginal = undefined;
    this.update({abi3Candidate:undefined, diagnostic:undefined, busy:true, message:"Checking the project backup…"});
    try {
      const bytes = new Uint8Array(await read());
      if (operation !== this.operation) return;
      const checked = await inspectPortableGlyphProject(bytes);
      if (operation !== this.operation) return;
      if (checked.kind !== "abi3") throw Error(checked.detail);
      const project = checked.project;
      const existing = this.state.catalog?.current.find(row => row.index.project_id === project.project_id);
      const expectedCurrent = active?.project.project_id === project.project_id ? active.expectedCurrent : existing?.index.current_handle;
      this.candidateOriginal = checked.bytes;
      this.candidateFiles = [{kind:"portable", name, detail:"Original portable project", bytes:checked.bytes}];
      this.update({abi3Candidate:Object.freeze({project, baseGeneration, expectedCurrent, dirty:true}), message:"Inspected ABI3 project backup."});
    } catch (reason) {
      if (operation === this.operation) this.fail("project-import", "INVALID_ABI3_PROJECT", reason);
    } finally {
      if (operation === this.operation) this.update({busy:false});
    }
  }

  async inspectLocal(identity: string, by: "handle" | "current-project" = "handle"): Promise<void> {
    const operation = ++this.operation, baseGeneration = this.generation;
    this.candidateFiles = [];
    this.candidateOriginal = undefined;

    this.update({ abi3Candidate: undefined, busy: true, diagnostic: undefined, message: "Reading the complete stored bundle; current work is unchanged." });
    try {
      const catalog = await this.persistence.catalog();
      if (operation !== this.operation) return;
      const savedHandle = by === "handle" ? identity : catalog.current.find(row => row.index.project_id === identity)?.index.current_handle;
      const saved = catalog.bundles.find(row => row.record.handle === savedHandle);
      if (saved) {
        const expectedCurrent = catalog.current.find(row => row.index.project_id === saved.project.project_id)?.index.current_handle;

        const originals = await this.persistence.originals();
        if (operation !== this.operation) return;
        this.candidateFiles = originals.filter(file => file.id===abi3OriginalKey(saved.record.handle,file.kind));
        const retained = this.candidateFiles.find(file=>file.kind==="rich-read" || file.kind==="portable");
        this.candidateOriginal = retained?.bytes.slice() ?? saved.record.bytes.slice();
        this.update({ catalog, catalogAvailable: true,
          abi3Candidate: Object.freeze({ project: saved.project, ...(retained?.kind==="rich-read" && {originalDescription:retained.detail}), baseGeneration, expectedCurrent, dirty: savedHandle !== expectedCurrent }),
          message: "Inspected saved ABI3 project." });
        return;
      }
      this.update({catalog, catalogAvailable: true});
      this.fail("local-open", "PROFILE_UNAVAILABLE", "This profile is unavailable. Choose an Ultimate ABI3 profile from My Profiles.");
    } catch (error) { if (operation === this.operation) { this.update({ catalogAvailable: false }); this.fail("local-open", "LOCAL_OPEN_FAILED", error); } }
    finally { if (operation === this.operation) this.update({ busy: false }); }
  }
  cancelOpenCandidate(): void {

    if (!this.saving) ++this.operation;
    this.candidateFiles = [];
    this.candidateOriginal = undefined;
    this.update({ abi3Candidate: undefined, busy: this.saving, message: "Inspected open candidate cancelled; current work is unchanged." });
  }
  closeSavedProject(): void {
    if (this.state.abi3Draft !== undefined || this.state.abi3Working?.dirty) { this.fail("project-close", "UNSAVED_WORK", "Save the working project before closing it. Portable export remains available."); return; }
    ++this.operation; ++this.generation;
    this.originalFiles = [];
    this.abi3Original = undefined;
    this.clearAbi3History();
    this.update({ abi3Draft: undefined, abi3Working: undefined, abi3Candidate: undefined, busy: false, message: "Project closed. Open a saved project explicitly to resume." });
  }
  /** Used only after the user explicitly discards the current unsaved profile. */
  discardWorkingProject(): void {
    if (this.saving || this.state.busy || this.state.editing) return;
    ++this.operation;
    ++this.generation;

    this.originalFiles = [];
    this.abi3Original = undefined;
    this.clearAbi3History();
    this.update({ abi3Draft: undefined, abi3Working: undefined, abi3Candidate: undefined,
      stagedHandle: undefined, diagnostic: undefined,
      message: "Unsaved working profile discarded." });
  }
}
