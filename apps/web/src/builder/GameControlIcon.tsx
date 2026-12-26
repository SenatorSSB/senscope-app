const marks: Readonly<Record<string, string>> = {
  A: "M8 16l4-8 4 8m-6.5-3h5",
  B: "M9 16V8h4a2 2 0 0 1 0 4H9m4 0a2 2 0 0 1 0 4H9",
  X: "m9 8 6 8m0-8-6 8",
  Y: "m8.5 8 3.5 4 3.5-4M12 12v4",
  Z: "M9 8h6l-6 8h6",
  L: "M10 8v8h5",
  L3: "M6.5 8.5v7h4m2-7h2.7a1.75 1.75 0 0 1 0 3.5h-1.6m1.6 0a1.75 1.75 0 0 1 0 3.5h-2.7",
  R3: "M6.5 15.5v-7h2.2a1.75 1.75 0 0 1 0 3.5H6.5m2 0 2 3.5m2-7h2.7a1.75 1.75 0 0 1 0 3.5h-1.6m1.6 0a1.75 1.75 0 0 1 0 3.5h-2.7",
  Lₛ: "M8 8v8h4m5-4h-3v2h3v2h-3",
  R: "M9 16V8h4a2 2 0 0 1 0 4H9m3 0 3 4",
  "+": "M8 12h8m-4-4v8",
  "−": "M8 12h8",
  "⌂": "m7.5 11 4.5-4 4.5 4M9 10v6h6v-6",
  "▣": "M8 8h8v8H8z",
  "Lₜ": "M6 8v8h4m2-4h5m-2.5 0v4",
  "Rₜ": "M6 16V8h2a2 2 0 0 1 0 4H6m1 0 2 4m3-4h5m-2.5 0v4",
};

export function GameControlIcon({glyph, outlined = true}: {glyph:string; outlined?:boolean}) {
  if (glyph === "D-pad") return <svg className="game-control-icon" aria-hidden="true" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="4.5" cy="12" r="2.5" />
    <path d="M7.5 12h4m-1.6-1.6 1.6 1.6-1.6 1.6m5.1-7.4h4v4h3.5v4H19v4h-4v-4h-3.5v-4H15z" />
  </svg>;

  const mark = marks[glyph];
  if (!mark) return <>{glyph}</>;
  const shoulder = /^(L|R|Lₛ|Lₜ|Rₜ|Z)$/.test(glyph);
  return <svg className="game-control-icon" aria-hidden="true" viewBox={outlined ? "0 0 24 24" : "4 4 16 16"}
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {outlined && (shoulder ? <rect x="2.5" y="5" width="19" height="14" rx="4" /> : <circle cx="12" cy="12" r="9" />)}
    <path d={mark} />
  </svg>;
}
