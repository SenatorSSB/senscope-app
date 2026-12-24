import { ABI3_INPUTS, ABI3_OUTPUTS, evaluateAbi3Scenario, type Abi3ScenarioFrame, type Abi3Source } from "@senscope/glyph-native";
import type { GlyphProfileBackend } from "@senscope/glyph-project";
import { digitalPresentation } from "../builder/controllerObjects";

export const checkChannels = {digital:"Game buttons", ls:"Left stick", rs:"Right stick", dpad:"D-pad", triggers:"Analog triggers"} as const;
export type CheckChannel = keyof typeof checkChannels;
type Reading = number[];
export interface ScenarioCheck {
  version: 1;
  id: string;
  name: string;
  channels: CheckChannel[];
  steps: {held: string[]; expected: Reading[]}[];
}

function reading(frame: Abi3ScenarioFrame, channel: CheckChannel): Reading {
  const value = frame.outputs[channel];
  return typeof value === "number" ? [value] : [...value];
}

export function recordCheck(name: string, channels: CheckChannel[], frames: readonly Abi3ScenarioFrame[]): ScenarioCheck {
  if (!name.trim() || !channels.length || frames.length < 2) throw new Error("Name the check, choose an output, and try a hold first.");
  return {version:1, id:crypto.randomUUID(), name:name.trim(), channels:[...channels],
    steps:frames.map(frame => ({held:[...frame.held], expected:channels.map(channel => reading(frame, channel))}))};
}

export function inspectCheck(source: Abi3Source, check: ScenarioCheck) {
  const frames = evaluateAbi3Scenario(source, check.steps.map(step => step.held));
  for (const [index, frame] of frames.entries()) {
    for (const [column, channel] of check.channels.entries()) {
      const expected = check.steps[index]!.expected[column]!;
      const actual = reading(frame, channel);
      if (actual.some((value, i) => value !== expected[i])) return {index, channel, expected, actual};
    }
  }
  return null;
}

export function describeReading(channel: CheckChannel, values: Reading, backends: readonly GlyphProfileBackend[]) {
  const first = values[0]!;
  if (channel === "digital") return ABI3_OUTPUTS.filter((_, i) => first & (1 << i)).map(id => digitalPresentation(id, backends).label).join(" + ") || "No buttons";
  if (channel === "dpad") return ["Left","Right","Down","Up"].filter((_, i) => first & (1 << i)).join(" + ") || "Centered";
  if (channel === "triggers") return "L " + first + ", R " + values[1];
  return "(" + values.map(value => value - 128).join(", ") + ")";
}

const keyPrefix = (project: string) => "senscope.scenario-check.v1:" + encodeURIComponent(project) + ":";
function isCheck(value: ScenarioCheck): boolean {
  return value?.version === 1 && typeof value.id === "string" && typeof value.name === "string" && !!value.name.trim() &&
    Array.isArray(value.channels) && value.channels.length > 0 && value.channels.every(c => Object.hasOwn(checkChannels, c)) &&
    Array.isArray(value.steps) && value.steps.length >= 2 && value.steps.every(step =>
      Array.isArray(step.held) && new Set(step.held).size === step.held.length && step.held.every(id => ABI3_INPUTS.includes(id)) &&
      Array.isArray(step.expected) && step.expected.length === value.channels.length && step.expected.every((reading, i) =>
        Array.isArray(reading) && reading.length === (["digital","dpad"].includes(value.channels[i]!) ? 1 : 2) && reading.every(Number.isInteger)));
}

export function readChecks(project: string) {
  const checks: ScenarioCheck[] = [];
  let unavailable = 0;
  let error = "";
  try {
    const prefix = keyPrefix(project);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key)!) as ScenarioCheck;
        if (!isCheck(value) || key !== prefix + value.id) throw new Error();
        checks.push(value);
      } catch { unavailable++; }
    }
  } catch { error = "This browser could not read saved checks."; }
  if (unavailable) error = unavailable + " saved check(s) could not be read.";
  return {checks: checks.sort((a,b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)), error};
}

export function writeCheck(project: string, check: ScenarioCheck, remove = false) {
  const key = keyPrefix(project) + check.id;
  if (remove) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify(check));
  window.dispatchEvent(new Event("senscope-scenario-checks"));
}
