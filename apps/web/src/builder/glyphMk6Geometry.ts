import type { NativePhysicalButton } from "@senscope/glyph-project";

// Coordinates are schematic pixel centers from the owner-labeled glyph_physical_ids.png.
// The pinned MK6 input-viewer tables supply the gameplay subsets for each plate.
export const glyphMk6Geometry = {
  width: 2064,
  height: 905,
  authority: {
    sourcePin: "a6e3bc885d46e2a7412ec697aa822bcd8c4ce495",
    artifactSha256: "301fbfa9f2351a6acb27a8b6856a3be0f968851e56f9276e9710fe6cd7353358",
  },
  centers: {
    LF1: [582, 342],
    LF2: [432, 273],
    LF3: [269, 290],
    LF4: [119, 381],
    LF5: [407, 418],
    LF6: [867, 311],
    LF7: [732, 220],
    LF8: [571, 192],
    RF1: [1482, 342],
    RF2: [1632, 273],
    RF3: [1795, 290],
    RF4: [1945, 381],
    RF5: [1482, 184],
    RF6: [1632, 115],
    RF7: [1795, 133],
    RF8: [1945, 225],
    RF9: [1616, 429],
    RF10: [1005, 389],
    RF11: [1153, 321],
    RF12: [1317, 321],
    RF13: [1005, 234],
    RF14: [1153, 166],
    RF15: [1317, 166],
    RF16: [1138, 478],
    LT1: [622, 726],
    LT2: [742, 811],
    LT3: [755, 665],
    LT4: [636, 580],
    LT5: [503, 642],
    LT6: [936, 693],
    RT1: [1443, 726],
    RT2: [1322, 811],
    RT3: [1309, 665],
    RT4: [1428, 580],
    RT5: [1561, 642],
    MB1: [73, 53],
    MB2: [177, 53],
    MB3: [282, 53],
    MB4: [386, 53],
    MB5: [490, 53],
    MB6: [594, 53],
    MB7: [698, 53],
  },
  plates: {
    "Everything": ["LF4", "LF3", "LF2", "LF1", "LF5", "RF1", "RF2", "RF3", "RF4", "RF5", "RF6", "RF7", "RF8", "RF9", "LT1", "LT2", "LT3", "LT4", "LT5", "LT6", "RT1", "RT2", "RT3", "RT4", "RT5", "LF8", "LF7", "LF6", "RF10", "RF11", "RF12", "RF13", "RF14", "RF15", "RF16"],
    "FGC": ["LF8", "LF7", "LF6", "RF10", "RF11", "RF12", "RF1", "RF13", "RF14", "RF15", "RF5", "RF16", "LT6"],
    "Split FGC": ["LF3", "LF2", "LF1", "LF5", "RF1", "RF2", "RF3", "RF4", "RF5", "RF6", "RF7", "RF8", "RF9", "LT1", "RT1"],
    "Platform Fighter": ["LF4", "LF3", "LF2", "LF1", "LF5", "RF1", "RF2", "RF3", "RF4", "RF5", "RF6", "RF7", "RF8", "LT1", "LT2", "LT3", "LT4", "LT5", "RT1", "RT2", "RT3", "RT4", "RT5"],
  },
  menu: ["MB1","MB2","MB3","MB4","MB5","MB6","MB7"],
} as const;

// LT6 uses the larger arcade cap. Scale its diameter around the same center
// in the interactive plate and the profile illustrations.
export function glyphButtonScale(input: keyof typeof glyphMk6Geometry.centers) {
  return input === "LT6" ? 1.25 : 1;
}

// Accepted Config Button enum allocates contiguous banks in this order.
const firstByBank: Readonly<Record<string, number>> = { LF:1, RF:17, LT:33, RT:41, MB:49 };
export function physicalButtonNumber(input: NativePhysicalButton) {
  return firstByBank[input.slice(0, 2)]! + Number(input.slice(2)) - 1;
}
