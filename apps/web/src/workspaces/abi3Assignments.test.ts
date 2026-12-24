import { describe, expect, it } from "vitest";
import { blankAbi3Source } from "@senscope/glyph-project";
import { compileNativeAbi3, decodeAbi3Wrapper, evaluateAbi3Scenario } from "@senscope/glyph-native";
import { abi3RoleName, assignAbi3CoordinateRole, emptyAbi3Bundle, setAbi3VisualBundle } from "./abi3VisualModel";
import { contrastingRelease } from "./abi3ContrastingRelease";
import { assignmentButtons, assignmentDependencies, freeableAssignments, freeAssignment } from "./abi3Assignments";

function example() {
  const source = blankAbi3Source();
  source.modifiers = ["Mode","Shape","Other"];
  source.groups = ["RF8","LT5","LT4"].map((physical,i)=>({
    physical,base:{...emptyAbi3Bundle(),modifier:source.modifiers[i]!},overrides:[],
  }));
  source.assets.ModeDefault = [[148,128]];
  source.assets.X1 = [[163,128]];
  source.assets.MX1 = [[178,169]];
  const effect = {target:"leftStick",when:"true",xSource:"neutralX",ySource:"neutralY"} as const;
  source.effects.push(
    {...effect,priority:3,asset:"MX1",modifiers:["Mode","Shape"],excludeModifiers:["Other"]},
    {...effect,priority:9,asset:"X1",modifiers:["Shape"],excludeModifiers:["Other"]},
    {...effect,priority:16,asset:"ModeDefault",modifiers:["Mode"]},
  );
  return source;
}

describe("sharing complete assignments",()=>{
  it("explains why removing the last button is not always enough to free a slot",()=>{
    const source=example();
    source.groups=[];
    expect(assignmentDependencies(source,"Other")).toEqual(["Blocks 2 rules"]);
    expect(assignmentDependencies(source,"Shape")).toEqual(["1 combination"]);
    expect(freeableAssignments(source)).toEqual([]);
    expect(()=>freeAssignment(source,"Other")).toThrow(/still in use/);
    source.effects=source.effects.filter(effect=>!effect.excludeModifiers?.includes("Other"));
    expect(freeableAssignments(source)).toContain("Other");
    source.bundleAssets=[{...emptyAbi3Bundle(),modifier:"Other"}];
    expect(assignmentDependencies(source,"Other")).toEqual(["Stored assignment in imported profile"]);
    expect(freeableAssignments(source)).not.toContain("Other");
  });
  it("uses the same exclusions and combinations for a second button even at capacity",async()=>{
    const source=example();
    source.modifiers.push(...Array.from({length:13},(_,i)=>"Other"+i));
    const reuse=assignAbi3CoordinateRole(source,"X1","leftStick");
    expect(reuse.role).toBe("Shape");
    expect(reuse.source).toBe(source);
    expect(abi3RoleName(source,reuse.role)).toBe("X1");
    expect(abi3RoleName(source,"Mode")).toBe("Mode");
    const shared=setAbi3VisualBundle(source,"MB2","",{...emptyAbi3Bundle(),modifier:reuse.role});
    expect(assignmentButtons(shared,reuse.role)).toEqual(expect.arrayContaining(["MB2","LT5"]));
    const compiled=await compileNativeAbi3(shared);
    const decoded=await decodeAbi3Wrapper(compiled.wrapper,source.preprocessing);
    expect(contrastingRelease(decoded,["LF1","RF8","MB2"],{stick:"leftStick"})).toBe("RF8");
    const holds=[[],["RF8"],["RF8","LT4"]];
    for (const id of ["MB2","LT5"]) {
      expect(evaluateAbi3Scenario(decoded,holds.map(held=>[id,...held])).map(frame=>frame.outputs.ls))
        .toEqual([[163,128],[178,169],[148,128]]);
    }
    expect(()=>assignAbi3CoordinateRole(shared,"X1","leftStick",null,true)).toThrow(/16 modifier assignments/);
  });
  it("separates rules explicitly and releases only the unused assignment, keeping its coordinates",()=>{
    const source=example();
    const {source:split,role}=assignAbi3CoordinateRole(source,"X1","leftStick",null,true);
    expect(abi3RoleName(split,"Shape")).toBe("X1 #1");
    expect(abi3RoleName(split,role)).toBe("X1 #2");
    expect(()=>assignAbi3CoordinateRole(split,"X1","leftStick")).toThrow(/numbered assignment/);
    const bound=setAbi3VisualBundle(split,"MB2","",{...emptyAbi3Bundle(),modifier:role});
    expect(evaluateAbi3Scenario(bound,[["RF8","MB2"]])[0]!.winners.leftStick.asset).toBe("ModeDefault");
    expect(()=>freeAssignment(bound,role)).toThrow(/still in use/);
    expect(freeableAssignments({...split,groups:[]})).toEqual([role]);
    expect(freeableAssignments({...split,bundleAssets:[{...emptyAbi3Bundle(),modifier:role}]})).toEqual([]);
    expect(freeAssignment(split,role)).toEqual(source);
  });
});
