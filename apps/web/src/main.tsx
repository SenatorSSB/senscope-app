import { lazy, StrictMode, Suspense, useCallback, useRef } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Handbook } from "./handbook/HandbookLink";
import { AppErrorBoundary } from "./AppErrorBoundary";
// Keep the cascade independent of which workspace is opened first.
import "./styles.css";
import "./workspaces/visibleChoices.css";
import "./workspaces/abi3OutputTrace.css";
import "./workspaces/abi3Interactions.css";
import "./builder/profile-controller.css";
import "./workspaces/abi3Scenario.css";
import "./workspaces/abi3Activation.css";
import "./workspaces/abi3AssignmentControls.css";
import "./workspaces/abi3GameplayRules.css";
import "./workspaces/abi3ModifierRules.css";
import "./builder/profileGlyph.css";
import "./workspaces/profileDesigner.css";
import "./workspaces/profileIde.css";
import "./workspaces/inspectionViews.css";

const AppShell = lazy(() => import("./workspaces/AppShell").then(m => ({ default: m.AppShell })));
const ProfileIde = lazy(() => import("./workspaces/ProfileIde").then(m => ({ default: m.ProfileIde })));

// The first Tab and Enter must work even before the library has downloaded.
function ProfileEntry() {
  const workspace = useRef<HTMLElement | null>(null);
  const skipRequested = useRef(false);
  const attachWorkspace = useCallback((element: HTMLElement | null) => {
    workspace.current = element;
    if (element && skipRequested.current) element.focus();
  }, []);
  return (
    <div className="ide">
      <a className="skip-workspace" href="#workspace-content"
        onClick={event => {
          event.preventDefault();
          skipRequested.current = !workspace.current;
          workspace.current?.focus();
        }}
        onBlur={() => { skipRequested.current = false; }}
      >Skip to workspace</a>
      <Suspense fallback={<p role="status">Opening Senscope…</p>}>
        <ProfileIde workspaceRef={attachWorkspace} />
      </Suspense>
    </div>
  );
}

const rootElement = document.getElementById("root");

if (rootElement === null) {
  throw new Error("Missing root element");
}

const params = new URLSearchParams(location.search);
  const root = createRoot(rootElement);
  flushSync(() => root.render(
    <StrictMode>
      <AppErrorBoundary>
        {params.has("handbook") || params.has("glyphDiagnostics") ? (
          <Suspense fallback={<p role="status">Opening {params.has("handbook") ? "handbook" : "Senscope"}…</p>}>
            {params.has("handbook") ? <Handbook start={params.get("handbook")! + location.hash} /> : <AppShell />}
          </Suspense>
        ) : <ProfileEntry />}
      </AppErrorBoundary>
    </StrictMode>
  ));
