import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const WorkspaceSidebarHost = createContext<HTMLElement | null>(null);

const desktop = () => window.matchMedia?.("(min-width: 951px)");
function subscribe(listener: () => void) {
  const query = desktop();
  query?.addEventListener("change", listener);
  return () => query?.removeEventListener("change", listener);
}

export function useWorkspaceSidebarHost() {
  const host = useContext(WorkspaceSidebarHost);
  const docked = useSyncExternalStore(subscribe, () => desktop()?.matches ?? false, () => false);
  return docked ? host : null;
}

/** Keep workspace controls inline when the navigation rail collapses. */
export function WorkspaceSidebar({children}: {children: ReactNode}) {
  const host = useWorkspaceSidebarHost();
  return host ? createPortal(children, host) : children;
}
