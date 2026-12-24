import { ABI3_AXES, type Abi3Source } from "@senscope/glyph-native";
import { glyphPlateLabels, type Abi3GlyphProject, type GlyphPlate } from "@senscope/glyph-project";
import { withAbi3GameCubeTriggers } from "./abi3GameCubeTriggers";
import { glyphMk6Geometry } from "./glyphMk6Geometry";

export function plateButtons(plate: GlyphPlate): string[] {
  return [...glyphMk6Geometry.plates[glyphPlateLabels[plate]], ...glyphMk6Geometry.menu.filter(id => id !== "MB1")];
}

// Run the same checks at both ends. The player can also open a returned file
// independently as a backup, so that must produce the same controller behavior.
export function checkAgentProject(project: Abi3GlyphProject, source: Abi3Source) {
  const inputs = plateButtons(project.layout_plate);
  const mapped = new Set(inputs.map(key => source.preprocessing.remaps.find(r => r.physical === key)?.activates ?? key));
  for (const row of source.preprocessing.remaps)
    if (!inputs.includes(row.physical)) throw Error("Unavailable remap input " + row.physical);
  for (const row of source.groups)
    if (!inputs.includes(row.physical)) throw Error("Unavailable assignment on this plate — " + row.physical);
  const signals = [
    ...source.predicates.flatMap(row => [...row.all, ...row.any, ...row.none]),
    ...source.effects.map(row => row.when), ...source.triggers.map(row => row.when), ...Object.values(source.gates),
  ];
  for (const signal of signals) {
    const [kind, key = ""] = signal.split(":");
    if (kind === "original" && !inputs.includes(key)) throw Error("Unavailable physical hold " + key);
    if (kind === "preSocd" && !mapped.has(key)) throw Error("Unreachable remapped hold " + key);
  }
  for (const axis of ABI3_AXES) if (source.axisPolicies[axis] === "off")
    throw Error("Opening the profile changes " + axis + " to neutral. Re-export it from Senscope before testing.");
  if (project.authoring_origin === "authored" && project.package_settings.backends.includes(3) &&
      withAbi3GameCubeTriggers(source) !== source)
    throw Error("Opening the profile adds GameCube trigger presses. Re-export it from Senscope before testing.");
  return inputs;
}

export function requireSameAgentProfile(before: Abi3GlyphProject, after: Abi3GlyphProject) {
  if (before.project_id !== after.project_id || before.authoring_origin !== after.authoring_origin ||
      before.layout_plate !== after.layout_plate)
    throw Error("The result belongs to a different profile or layout plate.");
  const a = before.package_settings, b = after.package_settings;
  if (a.name !== b.name || a.rank !== b.rank || JSON.stringify(a.backends) !== JSON.stringify(b.backends))
    throw Error("Keep the profile name, rank and connections unchanged during a handoff.");
}

export function agentResultName(input: string) {
  if (!input.endsWith(".json")) throw Error("Choose the starting .json file from Senscope.");
  return input.slice(0, -5) + ".ready.json";
}
