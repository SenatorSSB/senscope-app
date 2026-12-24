import { createContext, lazy, Suspense, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AppErrorBoundary } from "../AppErrorBoundary";

export const Handbook = lazy(() => import("./Handbook"));

// Subviews can suggest a relevant chapter without importing the book during editing.
export const HandbookTopic = createContext<((topic: string) => void) | null>(null);

export function useHandbookTopic(topic: string) {
  const suggest = useContext(HandbookTopic);
  useEffect(() => {
    suggest?.(topic);
    return () => suggest?.("");
  }, [topic, suggest]);
}

export function HandbookLink({ start = "01-start" }: { start?: string }) {
  const [bookmark, setBookmark] = useState<{ start: string; id: string }>();
  const chapter = bookmark?.start === start ? bookmark.id : start;
  const [open, setOpen] = useState(false);
  return (
    <>
      <a
        className="book-trigger"
        href={"?handbook=" + chapter}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2Zm0 0v15" />
        </svg>
        Handbook
      </a>
      {open &&
        createPortal(
          <AppErrorBoundary
            fallback={
              <div className="book-load" role="alert">
                The handbook couldn’t load. Your work is still open.
                <a target="_blank" rel="noopener" href={"?handbook=" + chapter}>
                  Try in a new tab ↗
                </a>
                <button type="button" onClick={() => setOpen(false)}>
                  Dismiss
                </button>
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="book-load" role="status">
                  Opening handbook…
                  <button type="button" onClick={() => setOpen(false)}>
                    Cancel
                  </button>
                </div>
              }
            >
              <Handbook
                start={chapter}
                close={(id) => {
                  setBookmark({ start, id });
                  setOpen(false);
                }}
              />
            </Suspense>
          </AppErrorBoundary>,
          document.body,
        )}
    </>
  );
}
