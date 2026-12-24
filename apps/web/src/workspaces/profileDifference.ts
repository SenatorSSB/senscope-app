import {
  describeGlyphBackend,
  describeGlyphPlate,
} from "@senscope/glyph-project";
import { displayGlyphName } from "../builder/GlyphNameField";

const fieldLabels: Record<string, string> = {
  "package.name": "Name",
  "package.rgb": "RGB",
  "package.plate": "Plate",
  "package.backends": "Connections",
  "package.rank": "Display order",
  "package.activationBinding": "Activation binding",
  "package.menuButtonIcon": "Menu icon",
  "native.preprocessing.remaps": "Button remaps",
  "native.preprocessing.socd": "Opposing direction settings",
  "native.controllerBytes": "Compiled controller behavior",
  "tables.declaredSlots": "Modifier slots",
  name: "Name",
  modeName: "Mode name",
  plate: "Plate",
  rank: "Display order",
  rgb: "RGB",
  native: "Controller content",
};

export function changeLabel(path: string) {
  if (path.startsWith("controller/") || path.startsWith("/"))
    return sourceLabel(path);
  const table = /^tables\[(\d+)\]\.directions\.(\d+)$/.exec(path);
  const label = /^tables\[(\d+)\]\.display_name$/.exec(path);
  if (label) return "Modifier slot " + label[1] + " name";
  return table
    ? "Modifier slot " +
        table[1] +
        " · " +
        (table[2] === "5" ? "Neutral 5" : table[2])
    : (fieldLabels[path] ?? path);
}
export function showValue(path: string, value: unknown) {
  if (value === undefined) return "Absent";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (
    Array.isArray(value) &&
    path.includes(".directions.") &&
    value.length === 2
  )
    return "Raw (" + value.join(", ") + ")";
  if (path === "package.plate" && typeof value === "number")
    return describeGlyphPlate(value);
  if (path === "package.backends" && Array.isArray(value))
    return value.map(describeGlyphBackend).join(", ");
  if (
    Array.isArray(value) &&
    value.every((v) => typeof v === "string" || typeof v === "number")
  )
    return value.join(", ") || "None";
  if (Array.isArray(value) && path === "native.preprocessing.remaps")
    return (
      value.map((row) => row.physical + " → " + row.activates).join(", ") ||
      "None"
    );
  if (Array.isArray(value) && path === "native.preprocessing.socd")
    return (
      value
        .map((row) => row.first + " + " + row.second + " · " + row.policy)
        .join(", ") || "None"
    );
  return typeof value === "string"
    ? displayGlyphName(value)
    : (JSON.stringify(value) ?? "Unavailable");
}

const sourceLabels: Record<string, string> = {
  conditions: "Condition",
  directionSources: "Direction source",
  gates: "Gate",
  dpad: "D-pad",
  tableRules: "Table rule",
  digitalBindings: "Digital binding",
  analogEffects: "Analog effect",
  digitalPostMask: "Digital output mask",
  routing: "Routing",
  activation: "Activation",
  when: "Trigger",
  outputs: "Outputs",
  all: "All of",
  any: "Any of",
  none: "None of",
  source: "Source",
  table: "Table",
  priority: "Priority",
  target: "Target",
  winnerTable: "Winner table",
  default_table: "Default table",
  left_stick_source: "Left stick source",
  right_stick_source: "Right stick source",
  package_settings: "Profile settings",
  layout_plate: "Plate",
  display_name: "Display name",
  raw_x: "Raw X",
  raw_y: "Raw Y",
  native_sections: "Source sections",
  native_source_text: "Retained source text",
  native_routing: "Native routing",
  publication_relations: "Publication relations",
};
function sourceLabel(path: string) {
  const tokens = path
    .replace(/^controller\//, "")
    .replace(/^\//, "")
    .split("/");
  return tokens
    .map((token, index) => {
      if (/^\d+$/.test(token))
        return tokens[index - 1] === "directions"
          ? "Direction " + token
          : "#" + (Number(token) + 1);
      return (
        sourceLabels[token] ??
        token.replaceAll("_", " ").replace(/([a-z])([A-Z])/g, "$1 $2")
      );
    })
    .join(" · ");
}
