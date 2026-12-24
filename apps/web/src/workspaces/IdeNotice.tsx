import { useId, useState } from "react";

// Only for dismissible feedback. Keep progress, validation and recovery actions
// present while the underlying operation still needs attention.
export function IdeNotice({children, onDismiss, floating}: {
  children: string;
  onDismiss?: () => void;
  floating?: boolean;
}) {
  const id = useId();
  const [dismissed, dismiss] = useState<string>();
  if (dismissed && children !== dismissed) dismiss(undefined);
  if (!children || dismissed === children) return null;
  return <div className="ide-notice" data-floating={floating || undefined}>
    <span role="status" id={id}>{children}</span>
    <button type="button" aria-label="Dismiss notification" aria-describedby={id} title="Dismiss"
      onClick={onDismiss ?? (() => dismiss(children))}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" stroke="currentColor"
        fill="none" strokeWidth="1.7" strokeLinecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>
    </button>
  </div>;
}
