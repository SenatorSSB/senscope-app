import { ABI3_INPUTS, ABI3_TRIGGERS, type Abi3Predicate, type Abi3Source, type Abi3Trigger } from "@senscope/glyph-native";

// DInput adds one to this byte, so 255 would wrap its analog report to zero.
const pressed = 254;
type Target = Abi3Trigger["target"];

function hasCustomPressSettings(rule: Abi3Trigger) {
  return rule.priority !== 0 || rule.value !== pressed;
}

// Match the firmware's first eligible whole-bundle replacement. At this ABI,
// trigger rules can read upstream predicates but cannot read final digital bits.
function makeTrigger(source: Abi3Source, target: Target, simplifyHolds = true, rememberStrength = false) {
  const digital = target === "triggerL" ? "triggerLDigital" : "triggerRDigital";
  const names = new Set(source.predicates.map(row => row.name));
  const predicates: Abi3Predicate[] = [];
  let ordinal = 0;
  function predicate(all: string[], any: string[], none: string[]) {
    let name: string;
    do { name = `AutoGc${target === "triggerL" ? "L" : "R"}_${++ordinal}`; } while (names.has(name));
    predicates.push({ name, all, any, none });
    return "condition:" + name;
  }
  function anyOf(signals: string[]): string {
    if (signals.includes("true")) return "true";
    const terms = [...new Set(signals)].filter(signal => signal !== "false");
    if (terms.length < 2) return terms[0] ?? "false";
    if (terms.length <= 4) return predicate([], terms, []);
    const chunks: string[] = [];
    for (let index = 0; index < terms.length; index += 4) chunks.push(anyOf(terms.slice(index, index + 4)));
    return anyOf(chunks);
  }

  const contributors: string[] = [];
  const groups = source.groups.slice().sort((a, b) => ABI3_INPUTS.indexOf(a.physical) - ABI3_INPUTS.indexOf(b.physical));
  for (const group of groups) {
    const physical = "original:" + group.physical;
    let active = group.base.digital.includes(digital) ? "true" : "false";
    const runs: { enabled: boolean; conditions: string[] }[] = [];
    for (const override of group.overrides.slice().sort((a, b) => b.priority - a.priority)) {
      const enabled = override.bundle.digital.includes(digital);
      const last = runs.at(-1);
      if (last?.enabled === enabled) last.conditions.push("condition:" + override.predicate);
      else runs.push({ enabled, conditions: ["condition:" + override.predicate] });
    }
    for (const { enabled, conditions } of runs) {
      if (enabled) active = anyOf([active, ...conditions]);
      else if (active !== "false") active = predicate(active === "true" ? [] : [active], [], conditions);
    }
    if (active === "false") continue;
    // Some profiles already require this physical input in the layer condition.
    // In that case the layer signal alone is exactly the digital press.
    const requiresHold = simplifyHolds && source.predicates.some(row =>
      active === "condition:" + row.name && row.all.includes(physical));
    contributors.push(active === "true" ? physical : requiresHold ? active : predicate([physical, active], [], []));
  }
  if (!contributors.length && !rememberStrength) return undefined;
  // Keep the press strength and priority after their last assignment is removed.
  // Wrap the empty OR so an explicitly disabled custom analog rule (when:
  // false) is distinguishable from a guided setting, including after a READ.
  const when = contributors.length ? anyOf(contributors) : predicate([], ["false"], []);
  return { predicates, rule: { target, priority: 0, when, value: pressed } satisfies Abi3Trigger };
}

/** Prove that the stored analog gate describes the digital side's selected bundles.
 * Match the generated Boolean expression under native predicate renaming. */
function matchingHelpers(source: Abi3Source, rule: Abi3Trigger, simplifyHolds: boolean, generatedOnly = false): Set<string> | undefined {
  if (!rule.value) return undefined;
  const expected = makeTrigger(source, rule.target, simplifyHolds, !generatedOnly && hasCustomPressSettings(rule));
  if (!expected) return undefined;
  const generated = new Map(expected.predicates.map(row => ["condition:" + row.name, row]));
  const observed = new Map(source.predicates.map(row => ["condition:" + row.name, row]));
  const matched = new Map<string, string>();
  function matches(wanted: string, actual: string): boolean {
    const wantedRow = generated.get(wanted);
    if (!wantedRow) return wanted === actual;
    if (matched.has(wanted)) return matched.get(wanted) === actual;
    const actualRow = observed.get(actual);
    if (!actualRow) return false;
    matched.set(wanted, actual);
    return (["all", "any", "none"] as const).every(clause => wantedRow[clause].length === actualRow[clause].length &&
      wantedRow[clause].every((signal, index) => matches(signal, actualRow[clause][index]!)));
  }
  if (!matches(expected.rule.when, rule.when)) return undefined;
  const used = new Set(matched.values());
  const otherReferences = [
    ...source.predicates.filter(row => !used.has("condition:" + row.name)).flatMap(row => [...row.all, ...row.any, ...row.none]),
    ...source.groups.flatMap(group => group.overrides.map(row => "condition:" + row.predicate)),
    ...source.effects.map(row => row.when), ...source.triggers.filter(row => row !== rule).map(row => row.when),
    ...Object.values(source.gates),
  ];
  // A shared helper is still a valid match, but its definition belongs to other rules too.
  if (generatedOnly && [...used].some(signal => !/^condition:(?:AutoGc[LR]_|p)\d+$/.test(signal))) return undefined;
  if (otherReferences.some(signal => used.has(signal))) return generatedOnly ? undefined : new Set();
  return used;
}

interface LinkedPress {
  rule: Abi3Trigger;
  helpers: Set<string>;
}

function linkedPresses(source: Abi3Source, generatedOnly = false) {
  const links: LinkedPress[] = [];
  for (const target of ABI3_TRIGGERS) {
    const rules = source.triggers.filter(rule => rule.target === target);
    if (rules.length !== 1) continue;
    const rule = rules[0]!;
    if (generatedOnly && hasCustomPressSettings(rule)) continue;
    const helpers = matchingHelpers(source, rule, true, generatedOnly) ?? matchingHelpers(source, rule, false, generatedOnly);
    if (helpers) links.push({ rule, helpers });
  }
  return links;
}

function withoutPresses(source: Abi3Source, links: LinkedPress[]): Abi3Source {
  if (!links.length) return source;
  return {...source,
    triggers:source.triggers.filter(rule => !links.some(link => link.rule === rule)),
    predicates:source.predicates.filter(row => !links.some(link => link.helpers.has("condition:" + row.name))),
  };
}

/** Dropping the GameCube backend removes generated full presses. Imported
 * nonstandard strengths and priorities stay in the profile when changing transport membership. */
export function abi3TriggerAuthoringSource(source: Abi3Source): Abi3Source {
  return withoutPresses(source, linkedPresses(source, true));
}

/** Separate ordinary trigger presses from explicitly independent analog rules for
 * guided editing. Reconcile against the original encoding after each user edit. */
export function abi3GuidedTriggerEditor(original: Abi3Source, options: {gameCubeEnabled?: boolean; preserveDigitalOnly?: boolean} = {}) {
  // With GameCube off, keep retained strengths linked but never add an analog press.
  // A controller READ can also intentionally have digital L or R without a paired
  // analog press. Preserve each such side while still linking newly used sides.
  const linkable = options.gameCubeEnabled === false ? [] : ABI3_TRIGGERS.filter(target =>
    !options.preserveDigitalOnly || original.triggers.some(rule => rule.target === target) || !makeTrigger(original, target));
  const links = linkedPresses(original);
  const source = withoutPresses(original, links);
  function apply(next: Abi3Source): Abi3Source {
    if (!links.length) return withAbi3GameCubeTriggers(next, linkable);
    // Retain original predicate ordinals for sides whose digital gate is still
    // equivalent, including unrelated input edits and ordinary condition edits.
    const sameOrder = source.predicates.every((row, index) => row.name === next.predicates[index]?.name);
    const editedRows = new Map(next.predicates.map(row => [row.name, row]));
    const retained = new Set<LinkedPress>();
    let predicates = next.predicates;
    if (sameOrder) {
      // If the user introduced a name that belonged to a hidden helper, the new
      // row owns that name. Rebuild the derived rules with fresh names.
      const collision = links.some(link => [...link.helpers].some(signal => editedRows.has(signal.slice(10))));
      if (!collision) {
        const restored = original.predicates.map(row => editedRows.get(row.name) ?? row).concat(next.predicates.slice(source.predicates.length));
        const candidate = { ...next, predicates: restored };
        for (const link of links) {
          if (matchingHelpers(candidate, link.rule, true) || matchingHelpers(candidate, link.rule, false)) retained.add(link);
        }
        predicates = restored.filter(row => editedRows.has(row.name) || [...retained].some(link => link.helpers.has("condition:" + row.name)));
      }
    }
    const current = { ...next, predicates, triggers: [...next.triggers] };
    const reconciled = new Map<Abi3Trigger, Abi3Trigger>();
    for (const link of links) {
      if (retained.has(link)) {
        reconciled.set(link.rule, link.rule);
        continue;
      }
      const updated = makeTrigger(current, link.rule.target, true, hasCustomPressSettings(link.rule));
      if (updated) {
        current.predicates = [...current.predicates, ...updated.predicates];
        reconciled.set(link.rule, { ...link.rule, when: updated.rule.when });
      }
    }
    // Keep imported ordering, including when one side has independent analog rules.
    const independent = next.triggers.values();
    current.triggers = original.triggers.flatMap(rule => {
      if (links.some(link => link.rule === rule)) return reconciled.get(rule) ?? [];
      return independent.next().value ?? [];
    }).concat([...independent]);
    return withAbi3GameCubeTriggers(current, linkable);
  }
  return { source, apply };
}

export function withAbi3GameCubeTriggers(source: Abi3Source, targets: readonly Target[] = ABI3_TRIGGERS): Abi3Source {
  let current = source;
  for (const target of targets) {
    if (current.triggers.some(rule => rule.target === target)) continue;
    const trigger = makeTrigger(current, target);
    if (trigger) current = { ...current, predicates: [...current.predicates, ...trigger.predicates], triggers: [...current.triggers, trigger.rule] };
  }
  return current;
}
