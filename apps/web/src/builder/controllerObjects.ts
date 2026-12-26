import type { GlyphProfileBackend } from '@senscope/glyph-project';
import type { Abi3DigitalOutput } from '@senscope/glyph-native';

const layerAccents = ["#b9a2f4", "#70c6cb", "#e692a6", "#92ce9c", "#e7ae76", "#8baef0"];

export function controllerLayerAccent(index: number) {
  return layerAccents[index % layerAccents.length];
}

function digitalLabel(output: Abi3DigitalOutput): string {
  if (output.startsWith("button")) return "Digital " + output.slice(6);
  if (output === "triggerLDigital") return "Digital L trigger";
  if (output === "triggerRDigital") return "Digital R trigger";
  return output[0]!.toUpperCase() + output.slice(1);
}

function digitalGlyph(output: Abi3DigitalOutput): string {
  if (output.startsWith("button")) return output.slice(6);
  switch (output) {
    case "triggerLDigital": return "Lₜ";
    case "triggerRDigital": return "Rₜ";
    case "start": return "+";
    case "select": return "−";
    case "home": return "⌂";
    case "capture": return "▣";
    default: return digitalLabel(output);
  }
}

export function digitalPresentation(output: Abi3DigitalOutput, backends: readonly GlyphProfileBackend[]) {
  if (output === "leftStickClick" || output === "rightStickClick") {
    const left = output === "leftStickClick";
    const glyph = left ? "L3" : "R3";
    const side = left ? "Left" : "Right";
    return { glyph, label: `${glyph} · ${side} stick click (USB only)` };
  }
  if (backends.includes(3)) {
    const switchUsb = backends.includes(7);
    const usb = backends.some(backend => backend !== 3);
    // Glyph's report encoders read the same native outputs for both connections.
    switch (output) {
      case "buttonR": return { glyph: "Z", label: switchUsb ? "GameCube Z / Switch R" : usb ? "GameCube Z / USB right shoulder" : "GameCube Z" };
      case "triggerRDigital": return { glyph: "R", label: switchUsb ? "GameCube R / Switch ZR" : usb ? "GameCube R / USB right trigger" : "GameCube R" };
      case "triggerLDigital": return { glyph: "L", label: switchUsb ? "GameCube L / Switch ZL" : usb ? "GameCube L / USB left trigger" : "GameCube L" };
      case "buttonL": return { glyph: "Lₛ", label: switchUsb ? "Switch L (no GameCube output)" : "USB left shoulder (no GameCube output)" };
      case "select": return { glyph: "−", label: switchUsb ? "Switch − (no GameCube output)" : "Select (no GameCube output)" };
      case "home": return { glyph: "⌂", label: "Home (no GameCube output)" };
      case "capture": return { glyph: "▣", label: "Capture (no GameCube output)" };
    }
  }
  return { glyph: digitalGlyph(output), label: digitalLabel(output) };
}
