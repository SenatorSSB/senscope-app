import { useLayoutEffect, useRef, type ReactNode } from "react";

export function IdeDialog({
  title,
  children,
  onStay,
}: {
  title: string;
  children: ReactNode;
  onStay: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    element.showModal();
    heading.current?.focus();
    return () => {
      element.close();
      if (
        previous instanceof HTMLElement &&
        previous.isConnected &&
        !previous.closest("[inert],[hidden]")
      )
        previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="ide-dialog-title"
      className="ide-dialog"
      onCancel={(event) => {
        event.preventDefault();
        onStay();
      }}
    >
      <h2 id="ide-dialog-title" tabIndex={-1} ref={heading}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
