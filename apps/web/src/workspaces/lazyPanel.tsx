import { lazy, Suspense, type ComponentType } from "react";

// Keep the shell and unsaved session available if a workspace download fails.
// Browsers can cache a failed module import until the document reloads.
export function lazyPanel<Props extends object>(label: string, load: () => Promise<ComponentType<Props>>) {
  const View = lazy(async () => {
    try {
      return { default: await load() };
    } catch {
      return { default: () => (
        <section className="ide-panel" role="alert">
          <p>Couldn’t load {label}. Your edits are still open. Save locally, check your connection and reload the page.</p>
        </section>
      ) };
    }
  });
  return function Panel(props: Props) {
    return <Suspense fallback={<p role="status">Opening {label}…</p>}><View {...props} /></Suspense>;
  };
}
