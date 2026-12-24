import type { ProfilePage } from "./profileLocation";

const paths = {
  library: "M3 4h4v16H3z M10 4h4v16h-4z M16 6l3-1 4 14-3 1z",
  studies: "M4 6h16M4 12h16M4 18h16 M8 3v6m8 0v6m-7 0v6",
  glyph: "M5 6h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M6 12h5m-2.5-2.5v5m6.5-2h.1m3-2h.1",
  overview: "M3 4h7v7H3z M14 4h7v4h-7z M3 15h7v5H3z M14 12h7v8h-7z",
  design: "M3 18h18M5 18V9m5 9V5m5 13v-7m5 7V7",
  controller: "M4 6h16v12H4z M7 12h4m-2-2v4m6-2h.1m2-2h.1",
  review: "M5 3h10l4 4v14H5z M9 13l2 2 5-5",
  files: "M3 7V5h7l2 3h9v12H3z",
  settings: "M4 7h8m4 0h4M4 17h3m4 0h9 M12 4v6h4V4z M7 14v6h4v-6z",
  disk: "M4 4h13l3 3v13H4z M8 4v6h8V4 M8 20v-6h8v6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  plus: "M12 5v14M5 12h14",
} satisfies Record<ProfilePage | "library" | "studies" | "glyph" | "disk" | "arrow" | "plus", string>;

export function WorkspaceIcon({name}: {name: keyof typeof paths}) {
  return <svg className="workspace-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={paths[name]} />
  </svg>;
}
