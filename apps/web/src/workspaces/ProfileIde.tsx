import { AboutSenscope } from "./AboutSenscope";
import { lazyPanel } from "./lazyPanel";
import { AgentHandoff } from "./AgentHandoff";
import { HandbookLink, HandbookTopic } from "../handbook/HandbookLink";
import { IdeNotice } from "./IdeNotice";
import { WorkspaceSidebarHost } from "./WorkspaceSidebar";
import { downloadBuilderBytes } from "../builder/lifecycle";
import { parseNativeAbi3Source } from "@senscope/glyph-native";
import { abi3BaseDesignStick, abi3DesignProfile, saveAbi3Design, separateAbi3DesignUse } from "./abi3Designer";
import { Abi3ProfileWorkspace } from "./Abi3ProfileWorkspace";
import { abi3StickAxisNames } from "./abi3VisualModel";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from "react";
import { subscribeReusableDesignLibrary } from "../modifierAssets/reusableDesigns";
import type { DatasetShellProps } from "../dataset/useDatasetLoad";
import { archiveLocalProfileLibraryRecord, listLocalProfileLibraryRecords } from "../appState";
import { Abi3Session } from "../builder/Abi3Session";
import { useGlyphWorkspace } from "./useGlyphWorkspace";
import { subscribeProjectCustody } from "../builder/custody";
import { removeCurrentLocalProject } from "../builder/projectStorage";
import { BuilderPackagePreview } from "../builder/BuilderPackagePreview";
import { NewGlyphProfileForm } from "../builder/NewGlyphProfileForm";
import { DesignerSession } from "./designerSession";
import { ProfileLibrary } from "./ProfileLibrary";
import { ProfileFiles } from "./ProfileFiles";
import { IdeDialog } from "./IdeDialog";
import {
  readLocation,
  readResume,
  rememberTask,
  routeUrl,
  workspaceNames,
  type IdeLocation,
  type ProfilePage,
} from "./profileLocation";
import { WorkspaceIcon } from "./WorkspaceIcon";
import "./profileIde.css";
const ProfileDesigner = lazyPanel("Design", () => import("./ProfileDesigner").then(m => m.ProfileDesigner));

const noopSubscribe = () => () => {};
const emptySnapshot = () => null;
type Pending = {
  title: string;
  proceed: (discard: boolean) => Promise<boolean> | boolean;
};
const library: IdeLocation = { area: "library" };
export function ProfileIde({ workspaceRef, ...dataset }: Omit<DatasetShellProps, "active"> & { workspaceRef?: Ref<HTMLElement> }) {
  const [session] = useState(() => new Abi3Session());
  const [route, setRoute] = useState<IdeLocation>(library);
  const { runtime, failed, loadForCompile } = useGlyphWorkspace(session, route.area === "glyph");
  const tools = runtime?.tools;
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const managed = useSyncExternalStore(
    tools?.installed.subscribe ?? noopSubscribe,
    tools?.installed.getSnapshot ?? emptySnapshot,
  );
  const blocked = !managed?.draft.applying && (managed?.recovery || !!managed?.pending);
  const operationActive = managed?.draft.applying;
  const connected = managed?.draft.connected;
  const checking = !!managed?.action && !connected;
  const modern = state.abi3Working;
  const profileId = modern?.project.project_id;
  const [sidebarHost, setSidebarHost] = useState<HTMLDivElement | null>(null);
  const [design, setDesign] = useState<DesignerSession>();
  const designState = useSyncExternalStore(
    design?.subscribe ?? noopSubscribe,
    design?.getSnapshot ?? emptySnapshot,
  );
  const [studies, setStudies] = useState(listLocalProfileLibraryRecords);
  const [filter, setFilter] = useState<"all" | "studies">("all");
  const [pending, setPending] = useState<Pending>();
  const switchLock = useRef(false);
  const [switching, setSwitching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preparingWrite, setPreparingWrite] = useState(false);
  const writeLock = useRef(false);
  const [writeRequest, setWriteRequest] = useState<{projectId: string; returnPage: ProfilePage}>();
  const [modifierAssignment, setModifierAssignment] = useState<{id:string; stick:"leftStick"|"rightStick"}>();
  const [saveFailed, setSaveFailed] = useState(false);
  const [message, setMessage] = useState("");
  const settingsDraft = useRef(false);
  const applySettings = useRef<(() => Promise<boolean>) | undefined>(undefined);
  const [settingsEdited, setSettingsEdited] = useState(false);
  const [settingsReset, setSettingsReset] = useState(0);
  const [visited, setVisited] = useState({
    design: false,
    controller: false,
    review: false,
    settings: false,
  });
  const lastRoute = useRef<IdeLocation | null>(route);
  const initialRoutePending = useRef(true);
  const saveLock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const guardAction = useRef<
    (next: IdeLocation, fromHistory?: boolean) => void
  >(() => {});
  useEffect(() => {
    void session.refreshLocal();
    const cancel = subscribeProjectCustody(() => {
      void session.refreshLocal();
    });
    const stopLibrary = subscribeReusableDesignLibrary(() => setStudies(listLocalProfileLibraryRecords()));
    return () => {
      cancel();
      stopLibrary();
    };
  }, [session]);
  const inProfile = route.area === "profile",
    inStudy = route.area === "study";
  const page = inProfile ? route.page : inStudy ? "design" : undefined;
  const [controllerTopic, setControllerTopic] = useState("");
  function handbookStart() {
    if (route.area === "glyph") return managed?.draft.changes.length || managed?.draft.applied ? "10-apply" : "09-connect";
    if (route.area === "files" || page === "files" || page === "settings") return "02-profiles";
    if (page === "controller") return controllerTopic || "03-inputs";
    if (page === "design") return "04-design";
    if (page === "review") return "08-testing";
    return "01-start";
  }
  const profileDesigner = inProfile && design?.options.profileAdapter && design.options.documentId === profileId;
  const abi3DesignSource = modern && (state.abi3Draft ?? modern.project.native_source_text);
  const abi3Name = modern?.project.package_settings.name;
  const abi3DesignNative = useMemo(() => {
    try { return abi3DesignSource ? parseNativeAbi3Source(abi3DesignSource) : undefined; }
    catch { return undefined; }
  }, [abi3DesignSource]);
  useEffect(() => {
    if (!design?.options.profileAdapter || !abi3DesignNative || !abi3Name) return;
    try { design.refreshProfile(abi3DesignProfile(abi3DesignNative,abi3Name,dataset.datasetDescriptor?.datasetId)); }
    catch { /* The advanced source editor can hold incomplete routing while it is being repaired. */ }
  }, [design, abi3DesignNative, abi3Name, dataset.datasetDescriptor?.datasetId]);
  const dirty = !!(
    modern?.dirty || state.abi3Draft !== undefined ||
    designState?.dirty || designState?.centerAssignmentsPending ||
    settingsEdited
  );
  const activeName = inStudy
    ? (design?.getSnapshot().profile.profile_id ?? "Reusable modifier design")
    : modern?.project.package_settings.name ?? "";
  const label = saving
    ? "Saving…"
    : saveFailed
      ? "Could not save"
      : dirty
        ? "Unsaved edits"
        : inStudy
          ? (designState?.saveState ?? "Unsaved edits")
          : modern?.originalDescription && !modern.expectedCurrent ? "Loaded from Glyph" : "Saved locally";
  const emptyLibrary = route.area === "library" && filter === "all" && state.catalogAvailable &&
    !state.catalog?.current.length;
  const reviseQueued = managed?.draft.profileChanged || (managed?.draft.profileQueued && dirty);
  useLayoutEffect(() => {
    if (route.area === "glyph" && !runtime) {
      // The next view needs focus even if we return to the same library link.
      lastRoute.current = null;
      return;
    }
    if (lastRoute.current === route) return;
    lastRoute.current = route;
    const target =
      route.area === "glyph"
        ? document.getElementById("profile-ide-glyph-heading")
        : heading.current;
    target?.focus();
    document.querySelector(".ide-body")?.scrollTo(0, 0);
  }, [route, runtime]);
  useEffect(() => {
    if (route.area === "profile")
      rememberTask(
        route.id,
        route.page,
        route.page === "design" && designState
          ? designState.taskLabel
          : workspaceNames[route.page],
      );
    if (
      route.area === "study" &&
      designState?.lastSavedStudy?.local_id === route.id
    )
      rememberTask("study/" + route.id, "design", designState.taskLabel);
  }, [route, designState?.taskLabel]);
  function refreshLibrary() {
    setStudies(listLocalProfileLibraryRecords());
    void session.refreshLocal();
  }
  async function removeLocalProfile(id: string, handle: string) {
    if (tools?.installed.getSnapshot().draft.retainedProjects.has(id))
      throw new Error("On Glyph, undo any removal and then undo the queued update or install before deleting this local copy.");
    const live = session.getSnapshot();
    const active = live.abi3Working;
    if (live.busy || live.editing || (active?.project.project_id === id && (active.dirty || live.abi3Draft !== undefined)))
      throw new Error("Finish the current edit before deleting this local copy.");
    await removeCurrentLocalProject(id, handle);
    const remaining = session.getSnapshot();
    if (remaining.abi3Working?.project.project_id === id) session.closeSavedProject();
    await session.refreshLocal();
  }
  function archiveStudy(id: string) {
    const result = archiveLocalProfileLibraryRecord(id);
    if (result.status !== "success") throw new Error(result.message);
    setStudies(listLocalProfileLibraryRecords());
  }
  function location(next: IdeLocation, mode: "push" | "replace" = "push") {
    initialRoutePending.current = false;
    if (next.area !== "glyph") setWriteRequest(undefined);
    if (next.area !== "profile" || next.page !== "controller") setModifierAssignment(undefined);
    if (window.location.hash !== routeUrl(next)) {
      if (mode === "push") history.pushState(null, "", routeUrl(next));
      else history.replaceState(null, "", routeUrl(next));
    }
    setRoute(next);
    setMessage("");
    const nextPage =
      next.area === "study"
        ? "design"
        : next.area === "profile"
          ? next.page
          : undefined;
    if (
      nextPage === "controller" ||
      nextPage === "design" ||
      nextPage === "settings" ||
      nextPage === "review"
    )
      setVisited((v) => ({ ...v, [nextPage]: true }));
    if (next.area === "library") refreshLibrary();
  }
  function guard(next: Pending, needed = dirty && (inProfile || inStudy)) {
    if (
      saveLock.current ||
      session.getSnapshot().busy ||
      session.getSnapshot().editing
    ) {
      setMessage("Finish the current local operation before switching.");
      return;
    }
    if (needed) setPending(next);
    else void next.proceed(false);
  }
  async function save(applyStaged = false): Promise<boolean> {
    if (saveLock.current) return false;
    if (settingsDraft.current && !applyStaged) {
      setMessage("Apply or discard your staged edit before saving locally.");
      return false;
    }
    saveLock.current = true;
    setSaving(true);
    setSaveFailed(false);
    setMessage("");
    try {
      if (inProfile && modern) {
        if (design && !design.applyProfileEdits()) throw Error(design.getSnapshot().message);
        if (settingsDraft.current && (!applyStaged || !await applySettings.current?.())) throw Error("Apply your package settings before saving.");
        const live = session.getSnapshot();
        const proposed = live.abi3Draft;
        if (proposed !== undefined && !await session.editAbi3Project(live.abi3Working!.generation, {native_source_text: proposed})) {
          throw Error(session.getSnapshot().diagnostic?.detail ?? "Review the source before saving.");
        }
        const current = session.getSnapshot().abi3Working;
        if ((current?.dirty || !current?.expectedCurrent) && !await session.saveAbi3Working())
          throw Error(session.getSnapshot().diagnostic?.detail ?? "ABI3 save failed.");
        design?.confirmProfileSaved();
        return true;
      }
      if (
        design &&
        (design.getSnapshot().dirty ||
          (inStudy && design.getSnapshot().saveState !== "Saved locally"))
      ) {
        if (!(await design.save()))
          throw Error(
            design.getSnapshot().message ||
              "The modifier study could not be saved.",
          );
        setStudies(listLocalProfileLibraryRecords());
        const studyId = design.getSnapshot().lastSavedStudy?.local_id;
        if (inStudy && studyId && studyId !== route.id)
          location({ area: "study", id: studyId }, "replace");
      }
      return true;
    } catch (cause) {
      setSaveFailed(true);
      setMessage(cause instanceof Error ? cause.message : String(cause));
      return false;
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }
  const historyAvailable = inProfile && !!modern && !saving && !preparingWrite && !switching && !pending &&
    !state.busy && !state.editing && !operationActive && !settingsEdited;
  const appliedAgentEdit = useCallback(() => {
    setSaveFailed(false);
    setModifierAssignment(undefined);
    setSettingsReset(v => v + 1);
    tools?.installed.authoredChanged();
  }, [tools]);
  function stepHistory(direction: "undo" | "redo") {
    if (!historyAvailable) return;
    const label = session.stepAbi3History(direction);
    if (!label) return;
    setSaveFailed(false);
    if (page !== "design" && design && !design.applyProfileEdits()) {
      setMessage(design.getSnapshot().message);
      location({area:"profile", id:modern!.project.project_id, page:"design"});
      return;
    }
    setMessage((direction === "undo" ? "Undone · " : "Redone · ") + label);
  }
  async function compileForGlyph() {
    const before = session.getSnapshot().abi3Working;
    const controller = tools?.installed ?? (await loadForCompile())?.tools.installed;
    if (!controller) {
      setMessage("Couldn’t load the Glyph tools. Check your connection. Save any local edits before reloading.");
      return;
    }
    if (session.getSnapshot().abi3Working !== before) {
      setMessage("The profile changed while Glyph tools were loading. Try again with the current profile.");
      return;
    }
    await controller.compile();
    return controller;
  }
  async function writeToGlyph() {
    if (!modern || !page || writeLock.current || operationActive) return;
    writeLock.current = true;
    setPreparingWrite(true);
    setMessage("");
    try {
      if ((dirty || !modern.expectedCurrent) && !await save(true)) return;
      const controller = await compileForGlyph();
      if (!controller) return;
      const prepared = controller.getSnapshot();
      const current = session.getSnapshot();
      if (current.busy || current.editing || current.abi3Draft !== undefined || current.abi3Working?.dirty || settingsDraft.current ||
          design?.getSnapshot().dirty || design?.getSnapshot().centerAssignmentsPending) {
        setMessage("The profile changed while it was being prepared. Choose Prepare for Glyph again to include your latest edits.");
        return;
      }
      if (!prepared.authored || current.abi3Working?.project.project_id !== modern.project.project_id) {
        setMessage(prepared.compileError || "The profile could not be prepared for Glyph. Review your edits and try again.");
        return;
      }
      if (prepared.draft.profileChanged && prepared.draft.connected) controller.replaceQueuedProfile();
      setWriteRequest({projectId: modern.project.project_id, returnPage: page});
      location({area: "glyph"});
    } finally {
      writeLock.current = false;
      setPreparingWrite(false);
    }
  }
  function activateCandidate(nextPage?: ProfilePage): boolean {
    const modernCandidate = session.getSnapshot().abi3Candidate;
    if (modernCandidate) {
      if (!session.applyAbi3Candidate()) return false;
      const { project } = session.getSnapshot().abi3Working!;
      tools?.installed.authoredChanged();
      const datasetId = dataset.datasetDescriptor?.datasetId;
      const profileDesign = new DesignerSession({
        documentId:project.project_id, name:project.package_settings.name,
        ...(datasetId && {datasetId}),
        profileAdapter:{
          initial:abi3DesignProfile(parseNativeAbi3Source(project.native_source_text),project.package_settings.name,datasetId),
          baseStick:abi3BaseDesignStick,
          separateUse:(effect, profile) => separateAbi3DesignUse(session,project.project_id,effect,profile),
          recordEdit:label => session.recordAbi3Edit(label),
          stage:(before,after,selected) => saveAbi3Design(session,project.project_id,before,after,selected),
        },
      });
      session.attachDesignHistory(() => profileDesign.captureProfileHistory());
      setDesign(profileDesign);
      setSaveFailed(false); setVisited({design:false, controller:false, review:false, settings:false});
      settingsDraft.current = false; setSettingsEdited(false);
      location({ area:"profile", id:project.project_id, page:nextPage ?? "overview" });
      return true;
    }
    return false;
  }
  async function move(next: IdeLocation, discard: boolean, fromHistory: boolean): Promise<boolean> {
    // Never open a review or export of the old source after a failed Design edit.
    if (!discard && inProfile && page === "design" && next.area === "profile" &&
        next.id === profileId && next.page !== "design" && design && !design.applyProfileEdits()) {
      setMessage(design.getSnapshot().message);
      return false;
    }
    if (
      next.area === "profile" &&
      (next.id !== profileId || route.area === "library" || !design?.options.profileAdapter)
    ) {
      session.cancelOpenCandidate();
      await session.inspectLocal(next.id, "current-project");
      if (session.getSnapshot().abi3Candidate?.project.project_id !== next.id) {
        setMessage(
          session.getSnapshot().diagnostic?.detail ??
            "The local profile could not be opened.",
        );
        return false;
      }
      if (!activateCandidate(next.page)) return false;
      return true;
    }
    let nextStudy: DesignerSession | undefined;
    if (next.area === "study" && !(inStudy && route.id === next.id)) {
      const record = listLocalProfileLibraryRecords().records.find(
        (r) => r.local_id === next.id,
      );
      if (!record && !next.id.startsWith("new-")) {
        setMessage("This saved modifier study is unavailable.");
        return false;
      }
      nextStudy = new DesignerSession({
        documentId: next.id,
        name: "New study",
        standalone: true,
        ...(record ? { study: record } : {}),
      });
    }
    if (discard) {
      if (inProfile && modern) session.discardWorkingProject();
      setDesign(undefined);
      settingsDraft.current = false;
      setSettingsEdited(false);
      setSettingsReset((v) => v + 1);
      setSaveFailed(false);
    }
    if (nextStudy) setDesign(nextStudy);
    // Back can reach the original hashless library. Pushing its canonical
    // URL here would discard the browser's Forward entry.
    const normalizeRoot = fromHistory && next.area === "library" && !window.location.hash;
    location(next, normalizeRoot ? "replace" : "push");
    return true;
  }
  async function finishSwitch(discard: boolean) {
    if (!pending || switchLock.current) return;
    switchLock.current = true;
    setSwitching(true);
    try {
      if ((discard || (await save(true))) && (await pending.proceed(discard)))
        setPending(undefined);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : String(reason));
    } finally {
      switchLock.current = false;
      setSwitching(false);
    }
  }
  function navigate(next: IdeLocation, fromHistory = false) {
    if (tools?.installed.getSnapshot().draft.applying) {
      if (fromHistory) history.replaceState(null, "", routeUrl(route));
      return;
    }
    if (writeLock.current) {
      if (fromHistory) history.replaceState(null, "", routeUrl(route));
      return;
    }
    if (switchLock.current) {
      if (fromHistory) history.replaceState(null, "", routeUrl(route));
      return;
    }
    if (
      fromHistory &&
      (saveLock.current ||
        session.getSnapshot().busy ||
        session.getSnapshot().editing)
    ) {
      history.replaceState(null, "", routeUrl(route));
      setMessage("Finish the current local operation before switching.");
      return;
    }
    const same = (route.area === "profile" && next.area === "profile" && route.id === next.id) ||
      (route.area === "study" && next.area === "study" && route.id === next.id);
    if (fromHistory && dirty && !same && (inProfile || inStudy))
      history.pushState(null, "", routeUrl(route));
    guard(
      {
        title: "Leave this profile?",
        proceed: async (discard) => {
          const moved = await move(next, discard, fromHistory);
          if (!moved && fromHistory)
            history.replaceState(null, "", routeUrl(route));
          return moved;
        },
      },
      dirty && !same && (inProfile || inStudy),
    );
  }
  guardAction.current = navigate;
  // A hash change can land between the first render and React committing
  // the lazy workspace. Subscribe first and read the live URL once ready.
  useLayoutEffect(() => {
    const change = () => {
      initialRoutePending.current = false;
      guardAction.current(readLocation(window.location.hash), true);
    };
    window.addEventListener("popstate", change);
    return () => window.removeEventListener("popstate", change);
  }, []);
  useEffect(() => {
    if (!initialRoutePending.current || !state.catalogAvailable) return;
    initialRoutePending.current = false;
    const target = readLocation(window.location.hash);
    if (target.area !== "library") guardAction.current(target);
  }, [state.catalogAvailable]);
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (dirty || operationActive || managed?.draft.changes.length) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const shortcut = (e: globalThis.KeyboardEvent) => {
      if (document.querySelector(".book-dialog[open]")) return;
      const target = e.target;
      const textField = target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, select"));
      if (!textField && !e.defaultPrevented && historyAvailable && (e.ctrlKey || e.metaKey) && !e.altKey &&
          (e.key.toLowerCase() === "z" || (e.ctrlKey && e.key.toLowerCase() === "y"))) {
        const direction = e.shiftKey || e.key.toLowerCase() === "y" ? "redo" : "undo";
        if (direction === "redo" ? session.redoLabel : session.undoLabel) {
          e.preventDefault();
          stepHistory(direction);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!pending && (inProfile || inStudy)) void save();
      }
    };
    window.addEventListener("beforeunload", before);
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("beforeunload", before);
      window.removeEventListener("keydown", shortcut);
    };
  });
  function link(next: IdeLocation, text: string, selected = false) {
    const click = (event: MouseEvent<HTMLAnchorElement>) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      event.preventDefault();
      navigate(next);
    };
    return (
      <a
        href={routeUrl(next)}
        key={text}
        aria-current={selected ? "page" : undefined}
        onClick={click}
      >
        <WorkspaceIcon name={next.area === "profile" ? next.page : next.area === "glyph" ? "glyph" : next.area === "files" ? "files" : next.area === "study" ? "design" : "library"} />
        {text}
      </a>
    );
  }
  const toPage = (next: ProfilePage) => {
    if (profileId) navigate({ area: "profile", id: profileId, page: next });
  };
  function openCandidate() {
    const before = session.getSnapshot();
    const candidate = before.abi3Candidate;
    const pendingSource = before.abi3Draft !== undefined || !!designState?.dirty || settingsDraft.current;
    if (!candidate) return;
    guard({
      title: "Open another profile?",
      proceed: (discard) => {
        const after = session.getSnapshot();
        if (after.abi3Candidate !== candidate) return false;
        if (!discard && before.abi3Working && pendingSource && session.getSnapshot().abi3Working?.generation !== before.abi3Working.generation &&
            !session.recheckAfterAbi3Save(before.abi3Working, candidate)) {
          setMessage("The inspected profile or the working revision changed. Inspect the file again.");
          return false;
        }
        return activateCandidate();
      },
    }, dirty);
  }
  const content = (show: boolean, child: ReactNode) => (
    <div hidden={!show} inert={!show}>
      {child}
    </div>
  );
  return (
    <>
      <header className="ide-top">
        <strong className="ide-brand"><img src={import.meta.env.BASE_URL + "senscope-icon.svg"} width="31" height="31" alt="" />Senscope</strong>
        <nav aria-label="Main navigation">
          {link(library, "My Profiles", route.area !== "glyph")}
          {link({ area: "glyph" }, "Glyph", route.area === "glyph")}
          <HandbookLink key={page ?? route.area} start={handbookStart()}/>
          <AboutSenscope />
        </nav>
        <span className="ide-chip ide-connection" data-state={blocked ? "warning" : operationActive || checking ? "busy" : connected ? "connected" : "offline"}>
          {blocked
            ? "Glyph · Recovery required"
            : operationActive
              ? "Glyph · Operation in progress"
              : checking
                ? "Checking Glyph"
                : connected ? "Glyph connected" : "Glyph not connected"}
        </span>
      </header>
      <div className="ide-frame">
        <aside aria-label="Workspace navigation">
          <p className="ide-kicker">
            {inProfile || inStudy
              ? "Profile"
              : route.area === "glyph"
                ? "Device"
                : "Library"}
          </p>
          {(inProfile || inStudy) && (
            <strong className="ide-side-name">{activeName}</strong>
          )}
          <nav aria-label="Workspaces">
            {inProfile && profileId ? (
              Object.entries(workspaceNames).map(([key, text]) =>
                link(
                  {
                    area: "profile",
                    id: profileId,
                    page: key as ProfilePage,
                  },
                  text,
                  page === key,
                ),
              )
            ) : inStudy ? (
              link(route, "Design", true)
            ) : route.area === "glyph" ? (
              link({ area: "glyph" }, "Installed profiles", true)
            ) : (
              <>
                {(["all", "studies"] as const).map((which, i) => (
                  <button
                    key={which}
                    aria-pressed={route.area === "library" && filter === which}
                    onClick={() => {
                      setFilter(which);
                      navigate(library);
                    }}
                  >
                    <WorkspaceIcon name={which === "all" ? "library" : "studies"} />
                    {["All profiles", "Reusable modifiers"][i]}
                  </button>
                ))}
                {link({ area: "files" }, "Local files", route.area === "files")}
              </>
            )}
          </nav>
          <div className="ide-workspace-tools" ref={setSidebarHost} />
          <small>Offline authoring</small>
        </aside>
        <WorkspaceSidebarHost.Provider value={sidebarHost}>
        <main ref={workspaceRef} className="ide-body" id="workspace-content" tabIndex={-1}>
          {route.area !== "glyph" && (
            <header className="ide-page-head">
              <div>
                {(inProfile || inStudy) && (
                  <p className="ide-crumb">My Profiles / {activeName}</p>
                )}
                <h1 tabIndex={-1} ref={heading}>
                  {(inProfile || inStudy) && page
                    ? activeName + " — " + workspaceNames[page]
                    : route.area === "new"
                      ? "New profile"
                      : route.area === "files"
                        ? "Open or import a file"
                        : "My Profiles"}
                </h1>
                {(inProfile || inStudy) && (
                  <p className="ide-profile-metadata">
                    <span className="ide-chip" data-state={saveFailed ? "danger" : dirty ? "warning" : undefined} role="status">
                      {label}
                    </span>{" "}
                    {inStudy
                      ? "Reusable modifier design"
                      : "Glyph Ultimate ABI3"}
                    {inProfile && modern && (managed?.draft.profileQueued || managed?.draft.profileChanged) && <span className="ide-chip">
                      {reviseQueued ? "Edited since queuing" : "Queued for Glyph"}
                    </span>}
                  </p>
                )}
              </div>
              <div className="ide-actions">
                {route.area === "library" ? (!emptyLibrary && (
                  <>
                    <button onClick={() => navigate({ area: "files" })}>
                      Open / Import
                    </button>
                    <button
                      className={
                        state.catalog?.current.length || studies.records.length
                          ? ""
                          : "ide-primary"
                      }
                      onClick={() => navigate({ area: "new" })}
                    >
                      New profile
                    </button>
                  </>
                )) : (
                  (inProfile || inStudy) && (
                    <>
                      {inProfile && modern && (["undo", "redo"] as const).map(direction => {
                        const action = direction === "undo" ? "Undo" : "Redo";
                        const edit = direction === "undo" ? session.undoLabel : session.redoLabel;
                        return <button key={direction} disabled={!historyAvailable || !edit}
                          title={edit ? action + " " + edit : "Local edits in this profile session"}
                          aria-keyshortcuts={direction === "undo" ? "Control+z Meta+z" : "Control+Shift+z Meta+Shift+z Control+y"}
                          aria-label={edit ? action + " " + edit : action}
                          onClick={() => stepHistory(direction)}>{action}</button>;
                      })}
                      <button
                        disabled={saving || preparingWrite || state.busy}
                        onClick={() => void save()}
                      >
                        Save locally
                      </button>
                      {inProfile && page !== "review" && (
                        <button
                          className={modern ? undefined : "ide-primary"}
                          onClick={() => toPage("review")}
                        >
                          Review profile
                        </button>
                      )}
                      {inProfile && modern && <button className="ide-primary"
                        disabled={saving || preparingWrite || state.busy || state.editing || operationActive || blocked}
                        onClick={() => void writeToGlyph()}>{preparingWrite ? "Preparing profile…" : reviseQueued ? "Update queued copy" : "Prepare for Glyph"}</button>}
                    </>
                  )
                )}
              </div>
            </header>
          )}
          {message && <IdeNotice floating={/^(Undone|Redone) · /.test(message)} onDismiss={() => setMessage("")}>{message}</IdeNotice>}
          {inProfile && modern && modern.neutralizedAxes.length > 0 && (
            <IdeNotice key={"socd-" + modern.project.project_id}>
              {"Changed “No cleaning” to “Neutral” for " + modern.neutralizedAxes.map(axis => abi3StickAxisNames[axis]).join(", ") + "."}
            </IdeNotice>
          )}
          {inProfile && modern?.triggerNotice && <IdeNotice key={"triggers-" + modern.project.project_id}>{modern.triggerNotice}</IdeNotice>}
          {route.area === "library" && (
            <ProfileLibrary
              state={state}
              studies={studies}
              glyph={managed}
              go={navigate}
              onRefresh={refreshLibrary}
              onRemoveProfile={removeLocalProfile}
              onArchiveStudy={archiveStudy}
              filter={filter}
              onNewStudy={() =>
                navigate({ area: "study", id: "new-" + crypto.randomUUID() })
              }
            />
          )}
          {route.area === "new" && (
            <div className="ide-panel">
              <NewGlyphProfileForm
                session={session}
                busy={state.busy || state.editing}
                onCreated={() => activateCandidate("overview")}
              />
              {state.diagnostic && (
                <p role="alert">{state.diagnostic.detail}</p>
              )}
            </div>
          )}
          {inProfile && modern && page && <AgentHandoff key={modern.project.project_id}
            session={session} page={page} onApplied={appliedAgentEdit}
            available={historyAvailable && !state.abi3Candidate && !designState?.dirty && !modifierAssignment} />}
          {(route.area === "files" || page === "files") && (
            <ProfileFiles
              session={session}
              state={state}
              settingsEdited={settingsEdited}
              onOpen={openCandidate}
            />
          )}
          {modern && inProfile && page && page !== "files" && page !== "settings" && page !== "design" && (
            <HandbookTopic.Provider value={setControllerTopic}>
              <Abi3ProfileWorkspace key={modern.project.project_id} project={modern.project} state={state} session={session} page={page} edit={() => toPage("controller")} onDesign={() => toPage("design")} modifierToAssign={modifierAssignment?.id} modifierAssignmentStick={modifierAssignment?.stick} finishModifierAssignment={() => setModifierAssignment(undefined)} />
            </HandbookTopic.Provider>
          )}
          {modern && inProfile && page === "files" && <details className="ide-panel">
            <summary>Download a compiled profile file</summary>
            <button disabled={state.busy || state.editing || settingsEdited || state.abi3Draft !== undefined} onClick={() => void compileForGlyph()}>Compile complete profile</button>
            {managed?.authored && <><p>{managed.authored.name} · {managed.authored.bytes} compiled bytes</p>
              <button disabled={state.busy || state.editing || settingsEdited || state.abi3Draft !== undefined} onClick={()=>{const bytes=tools?.installed.copyCompiledDownload(); if(bytes) downloadBuilderBytes("glyph-package.pb",bytes,"application/octet-stream");}}>Download compiled package</button></>}
            {managed?.compileError && <p role="alert">{managed.compileError}</p>}
          </details>}
          {design &&
            visited.design &&
            content(
              page === "design",
              <ProfileDesigner
                key={JSON.stringify([
                  design.options.documentId,
                  design.options.revision?.revision_id,
                ])}
                session={design}
                active={page === "design"}
                nativeSource={profileDesigner ? abi3DesignNative : undefined}
                onAssignModifier={profileDesigner ? (_, stick) => {
                  if (!design.applyProfileEdits()) {setMessage(design.getSnapshot().message);return;}
                  setModifierAssignment({id:design.getSnapshot().modifierId, stick});
                  toPage("controller");
                } : undefined}
                {...dataset}
              />,
            )}
          {modern &&
            visited.settings &&
            content(
              page === "settings",
              <>
                <BuilderPackagePreview
                  key={profileId + ":" + settingsReset}
                  applyDraftRef={applySettings}
                  onDraftChanged={(edited) => {
                    settingsDraft.current = edited;
                    setSettingsEdited(edited);
                  }}
                  session={session}
                  working={modern}
                  changed={() => tools?.installed.authoredChanged()}
                />
                <section className="ide-panel">
                  <h2>Advanced authoring tools</h2>
                  <p>
                    Open the technical authoring workbench in a separate tab to
                    inspect source data, import modifier studies or run detailed
                    reports.
                  </p>
                  <a
                    href="?glyphDiagnostics=authoring"
                    target="_blank"
                    rel="noopener"
                  >
                    Open authoring workbench in a new tab
                  </a>
                </section>
              </>,
            )}
          {runtime ? content(
            route.area === "glyph",
            <runtime.Workspace
              session={session}
              tools={runtime.tools}
              active={route.area === "glyph"}
              onOpenCandidate={openCandidate}
              onReviewProfile={() => toPage("review")}
              onChooseProfile={() => navigate(library)}
              writeProfile={writeRequest?.projectId === profileId ? writeRequest : undefined}
              onBackToEditor={() => toPage(writeRequest?.returnPage ?? "overview")}
            />,
          ) : route.area === "glyph" && (failed ? (
            <section role="alert" className="ide-panel">
              <p>Couldn’t load the Glyph tools. Check your connection. Save any local edits before reloading.</p>
            </section>
          ) : <p role="status">Opening Glyph…</p>)}
        </main>
        </WorkspaceSidebarHost.Provider>
      </div>
      {pending && (
        <IdeDialog
          title={pending.title}
          onStay={() => {
            if (!switchLock.current && !saving) setPending(undefined);
          }}
        >
          <p>
            {settingsEdited
              ? "Your profile settings have a staged edit."
              : "Your profile has unsaved edits."}
          </p>
          {message && <p role="alert">{message}</p>}
          <div className="ide-actions">
            <button
              disabled={saving || switching}
              onClick={() => {
                if (!switchLock.current) setPending(undefined);
              }}
            >
              Stay
            </button>
            <button
              disabled={saving || switching}
              onClick={() => void finishSwitch(true)}
            >
              Discard and switch
            </button>
            <button
              disabled={saving || switching}
              className="ide-primary"
              onClick={() => void finishSwitch(false)}
            >
              {settingsEdited
                ? "Apply, save and switch"
                : "Save and switch"}
            </button>
          </div>
        </IdeDialog>
      )}
    </>
  );
}
