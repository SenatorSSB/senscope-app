import { useCallback, useEffect, useRef, useState } from "react";
import type { Abi3Session } from "../builder/Abi3Session";

async function openGlyph(session: Abi3Session) {
  const [{ builderDeviceTools }, { ProfileGlyphWorkspace }] = await Promise.all([
    import("../builder/builderDeviceTools"),
    import("../builder/ProfileGlyphWorkspace"),
  ]);
  return { tools: builderDeviceTools(session), Workspace: ProfileGlyphWorkspace };
}

type GlyphWorkspace = Awaited<ReturnType<typeof openGlyph>>;

// Navigation and compilation can race. Both need the same session, including
// the working copy and retained upload, even after leaving the Glyph page.
export function useGlyphWorkspace(session: Abi3Session, visible: boolean) {
  const [runtime, setRuntime] = useState<GlyphWorkspace>();
  const [failed, setFailed] = useState(false);
  const pending = useRef<Promise<GlyphWorkspace | undefined>>(undefined);
  const load = useCallback(() => {
    if (!pending.current) {
      pending.current = openGlyph(session).then(value => {
        setRuntime(value);
        return value;
      }, () => {
        setFailed(true);
        return undefined;
      });
    }
    return pending.current;
  }, [session]);
  useEffect(() => {
    if (visible) void load();
  }, [visible, load]);
  // Preparing a profile locks navigation while compiling. Bound only the wait
  // for JavaScript, never compilation, a device command or its verification.
  async function loadForCompile() {
    if (runtime) return runtime;
    let timer: number | undefined;
    try {
      return await Promise.race([
        load(),
        new Promise<undefined>(resolve => {
          timer = window.setTimeout(() => resolve(undefined), 15_000);
        }),
      ]);
    } finally {
      window.clearTimeout(timer);
    }
  }
  return { runtime, failed, loadForCompile };
}
