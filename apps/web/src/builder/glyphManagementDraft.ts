export type GlyphDraftAction =
  | Readonly<{ kind: "rename"; id: number; name: string }>
  | Readonly<{ kind: "delete"; id: number }>
  | Readonly<{ kind: "position"; id: number; position: number }>
  | Readonly<{ kind: "move"; id: number; direction: -1 | 1 }>;

export type GlyphDraftEdit =
  | Exclude<GlyphDraftAction, { kind: "move" | "position" }>
  | Readonly<{ kind: "reorder"; id: number; rank: number }>;

export type GlyphDraftDefault = Readonly<{kind:"default"; backend:number; id:number}>;
export type GlyphDraftOrder = Readonly<{kind:"order"; ids:readonly number[]}>;

export function glyphRenameProblem(name: string) {
  const bytes = new TextEncoder().encode(name);
  if (!bytes.length) return "Enter a profile name.";
  if (name.includes("\0") || new TextDecoder("utf-8", {ignoreBOM:true}).decode(bytes) !== name)
    return "This name contains an invalid character. Remove it or retype the name.";
  if (bytes.length > 17)
    return `Shorten this name. It uses ${bytes.length} bytes and Glyph allows 17. Some characters use more than one byte.`;
  return undefined;
}

// Position edits refer to the order shown at the time of the move, including
// replacements subsequently marked for deletion. Retain their ranks when
// replaying the moves, but never send those replacements to the controller.
export function planProfileWrites<T extends {
  target?: {id:number};
  local: {profile:{projectId:string}};
  settings: {name:string; rank:number};
}>(profiles: readonly T[], removals: ReadonlySet<number>) {
  const latest = new Map(profiles.map(change => [
    change.target ? "installed:" + change.target.id : "new:" + change.local.profile.projectId, change,
  ] as const));
  const all = [...latest.values()];
  const replacements = new Map<number, T["settings"]>();
  for (const change of all) if (change.target) replacements.set(change.target.id, change.settings);
  return {
    writes: all.filter(change => !change.target || !removals.has(change.target.id)),
    replacements,
    retainedProjects: new Set(all.map(change => change.local.profile.projectId)),
  };
}

type SlotCounts = Readonly<{
  configRows: number; configLimit: number; records: number; recordLimit: number;
  rgbSlots: number; rgbLimit: number;
}>;

// CREATE precedes UPDATE and DELETE. Space freed later in this batch cannot
// fund an earlier write. The device still checks byte fit on every write.
export function glyphSlotProblem(
  capacity: SlotCounts,
  writes: readonly {target?: {id:number}; settings: {rgb?: unknown}}[],
  lighting: ReadonlySet<number>,
) {
  const creates = writes.filter(write => !write.target);
  if (capacity.configRows + creates.length > capacity.configLimit ||
      capacity.records + creates.length > capacity.recordLimit)
    return "Not enough profile slots. Undo an install or apply removals separately first.";
  let used = capacity.rgbSlots;
  for (const {target,settings} of [...creates, ...writes.filter(write => write.target)]) {
    used += Number(!!settings.rgb) - Number(!!target && lighting.has(target.id));
    if (used > capacity.rgbLimit)
      return "Not enough lighting slots. Undo an install or free a lighting slot first.";
  }
  return undefined;
}

type SavedRow = Readonly<{
  identity: Readonly<{ id: number }>;
  rank: number;
  name: string;
}>;

const lastRank = 0xffffffff;

export function projectGlyphDraft<Row extends SavedRow>(
  rows: readonly Row[],
  actions: readonly GlyphDraftAction[],
): Row[] {
  const projected = [...rows].sort((a, b) => a.rank - b.rank);
  for (const action of actions) {
    const index = projected.findIndex((row) => row.identity.id === action.id);
    if (index < 0) continue;
    const row = projected[index]!;
    switch (action.kind) {
      case "rename":
        projected[index] = { ...row, name: action.name };
        break;
      case "delete":
        projected.splice(index, 1);
        break;
      case "move": {
        const next = index + action.direction;
        if (next >= 0 && next < projected.length) {
          projected[index] = projected[next]!;
          projected[next] = row;
        }
        break;
      }
      case "position":
        projected.splice(index, 1);
        projected.splice(Math.max(0, Math.min(action.position, projected.length)), 0, row);
        break;
    }
  }
  return projected;
}

type RankAnchor = {
  index: number;
  rank: number;
  length: number;
  stationary: number;
  previous?: RankAnchor;
};

function betterAnchor(candidate: RankAnchor, current: RankAnchor) {
  return candidate.length > current.length ||
    (candidate.length === current.length && candidate.stationary > current.stationary);
}

/** Keep the largest set of old ranks that leaves room for every intervening row.
 * Prefer retaining ranks the user did not move when two assignments cost the same. */
function reorderedRanks(rows: readonly SavedRow[], moved: ReadonlySet<number>): GlyphDraftEdit[] {
  const start: RankAnchor = { index: -1, rank: -1, length: 0, stationary: 0 };
  const candidates = [start];
  let best = start;
  rows.forEach((row, index) => {
    if (row.rank > lastRank - (rows.length - 1 - index)) return;
    let previous = start;
    if (row.rank < index) return;
    for (const candidate of candidates) {
      if (row.rank - candidate.rank >= index - candidate.index && betterAnchor(candidate, previous)) {
        previous = candidate;
      }
    }
    const anchor = {
      index,
      rank: row.rank,
      length: previous.length + 1,
      stationary: previous.stationary + Number(!moved.has(row.identity.id)),
      previous,
    };
    candidates.push(anchor);
    if (betterAnchor(anchor, best)) best = anchor;
  });

  const anchors = [{ index: rows.length, rank: lastRank + 1 }];
  for (let anchor: RankAnchor | undefined = best; anchor; anchor = anchor.previous) {
    anchors.unshift(anchor);
  }

  const edits: GlyphDraftEdit[] = [];
  for (let index = 1; index < anchors.length; index += 1) {
    const left = anchors[index - 1]!;
    const right = anchors[index]!;
    const width = right.index - left.index;
    const step = Math.min(1024, Math.floor((right.rank - left.rank) / width));
    for (let position = left.index + 1; position < right.index; position += 1) {
      const row = rows[position]!;
      const rank = left.index === -1 && right.index !== rows.length
        ? right.rank - (right.index - position)
        : right.index === rows.length && left.index !== -1
          ? left.rank + (position - left.index)
          : left.rank + step * (position - left.index);
      if (rank !== row.rank) edits.push({ kind: "reorder", id: row.identity.id, rank });
    }
  }
  return edits;
}

export function planGlyphDraft(
  rows: readonly SavedRow[],
  actions: readonly GlyphDraftAction[],
  replacements: ReadonlyMap<number, {name:string; rank:number}> = new Map(),
  guardedOrder = false,
): GlyphDraftEdit[] {
  const updatedRanks = rows.map(row => ({...row, rank:replacements.get(row.identity.id)?.rank ?? row.rank}));
  const projected = projectGlyphDraft(updatedRanks, actions);
  const byId = new Map(projected.map((row) => [row.identity.id, row]));
  const original = updatedRanks.sort((a, b) => a.rank - b.rank);
  const survivors = original.filter((row) => byId.has(row.identity.id));
  const renamed = new Set(actions.filter(action => action.kind === "rename").map(action => action.id));
  const edits: GlyphDraftEdit[] = [];
  for (const row of survivors) {
    const next = byId.get(row.identity.id)!;
    if (renamed.has(row.identity.id) && next.name !== (replacements.get(row.identity.id)?.name ?? row.name))
      edits.push({ kind: "rename", id: row.identity.id, name: next.name });
  }
  if (!guardedOrder && projected.some((row, index) => row.identity.id !== survivors[index]!.identity.id)) {
    const moved = new Set(actions.filter((action) => action.kind === "move" || action.kind === "position").map((action) => action.id));
    edits.push(...reorderedRanks(projected, moved));
  }
  for (const row of original) {
    if (!byId.has(row.identity.id)) edits.push({ kind: "delete", id: row.identity.id });
  }
  return edits;
}

export function planGuardedOrder(rows:readonly SavedRow[], actions:readonly GlyphDraftAction[]):GlyphDraftOrder|undefined {
  const ids = projectGlyphDraft(rows, actions).map(row => row.identity.id);
  const retained = new Set(ids);
  const saved = [...rows].sort((a,b) => a.rank-b.rank).filter(row => retained.has(row.identity.id));
  const tiedInstalls = actions.some(a=>a.kind==='position' && a.id<0) &&
    saved.some((row,i)=>i>0 && row.rank===saved[i-1]!.rank);
  return tiedInstalls || ids.some((id,i) => id !== saved[i]?.identity.id) ? {kind:"order", ids} : undefined;
}

/** Reorder the profiles the user moved. Newly installed profiles keep their
 * slots in the fresh managed inventory and participate in the complete save. */
export function mergeGuardedOrder(rows:readonly SavedRow[], ids:readonly number[]):number[] {
  const retained = new Set(ids);
  const saved = [...rows].sort((a,b) => a.rank-b.rank);
  if (saved.filter(row => retained.has(row.identity.id)).length !== ids.length)
    throw Error("The managed profile membership changed before saving order.");
  let index = 0;
  return saved.map(row => retained.has(row.identity.id) ? ids[index++]! : row.identity.id);
}
