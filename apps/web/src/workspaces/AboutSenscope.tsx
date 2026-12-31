import { useState } from "react";
import { createPortal } from "react-dom";
import version from "../../../../VERSION?raw";
import { IdeDialog } from "./IdeDialog";

export function AboutSenscope() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" className="about-trigger" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5m0-9v.25" />
        </svg>
        About
      </button>
      {open && createPortal(
        <IdeDialog title="About Senscope" onStay={close}>
          <div className="about-copy">
            <p>
              Senscope is Senator’s free profile editor for Super Smash Bros. Ultimate.
              Open <strong>Handbook</strong> for step-by-step lessons you can follow offline.
            </p>
            <p>
              <strong>Senscope {version.trim()}</strong> works with Glyph Mk6 running Glyph Ultimate Expanded
              Beta 1 or Beta 1, patch 1. L3, R3 and Reactive or Breathe lighting need the firmware patch.
            </p>
            <p>
              Thanks to IKA (<a href="https://x.com/ikaboomTV" target="_blank" rel="noopener noreferrer">@ikaboomTV</a>)
              for the GameCube adapter stick maps and Meshima_ (<a href="https://x.com/Meshima_" target="_blank" rel="noopener noreferrer">@Meshima_</a>)
              for Ultimate Params.
            </p>
            <div className="about-guide">
              <h3>Support the developer</h3>
              <p>
                Senscope and Glyph Ultimate Expanded are free for everyone. If you like what I’m
                building, you’re welcome to chip in. Your support helps me spend more time
                improving both projects.
              </p>
              <p>
                As a thank-you, you’ll also receive the <strong>Ultimate Box Guide PDF</strong> when it’s ready.
              </p>
              <a href="https://ko-fi.com/s/b9df3185d7" target="_blank" rel="noopener noreferrer">
                Support the developer on Ko-fi
              </a>{" "}
              <small>(opens in a new tab)</small>
            </div>
          </div>
          <div className="ide-actions">
            <button type="button" onClick={close}>Close</button>
          </div>
        </IdeDialog>,
        document.body,
      )}
    </>
  );
}
