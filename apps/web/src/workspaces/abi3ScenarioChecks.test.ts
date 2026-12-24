import { describe, it, expect } from "vitest";
import { evaluateAbi3Scenario } from "@senscope/glyph-native";
import { ultimateStarter } from "../builder/ultimateStarter";
import { recordCheck, inspectCheck, describeReading } from "./abi3ScenarioChecks";

describe("saved ABI3 layout checks", () => {
  it("replays simultaneous and ordered inputs and reports the first changed selected output", () => {
    const source = ultimateStarter(1,true);
    source.axisPolicies.lsHorizontal = "last";
    const frames = evaluateAbi3Scenario(source, [[], ["LF1"], ["LF3","LF1"], ["LF3"], [], ["LF1","LF3"]]);
    const check = recordCheck("Reverse", ["ls"], frames);
    expect(inspectCheck(source, check)).toBeNull();
    source.groups.find(group => group.physical === "LF1")!.base.digital.push("buttonX");
    expect(inspectCheck(source, check)).toBeNull();
    source.axisPolicies.lsHorizontal = "neutral";
    expect(inspectCheck(source, check)).toEqual({index:2, channel:"ls", expected:[61,128], actual:[128,128]});
    expect(describeReading("ls", [61,128], [3])).toBe("(-67, 0)");
    expect(describeReading("digital", [32], [3])).toBe("GameCube Z");
  });
});
