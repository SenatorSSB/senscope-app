import { IdeNotice } from "./IdeNotice";
import { useState } from "react";
import { evaluateAbi3Scenario, type Abi3Source } from "@senscope/glyph-native";
import { recordCheck, writeCheck } from "./abi3ScenarioChecks";

export function Abi3PreviewCheck({projectId,preview,samples}:{
  projectId:string; preview:Abi3Source; samples:string[][];
}) {
  const [checkName,setCheckName] = useState<string>();
  const [notice,setNotice] = useState("");
  const held = samples.at(-1);
  if (!held || (!held.length && samples.length<2)) return null;
  return <div className="abi3-check-inline">
    {checkName === undefined ? <button type="button" onClick={()=>setCheckName(held.join(" + ") || "Release")}>Save preview as a check</button> :
      <>
        <label>Check name<input value={checkName} onChange={event=>setCheckName(event.target.value)} /></label>
        <small>Review will compare game buttons, both sticks and D-pad with this preview. Save the rule separately to apply it.</small>
        <div className="ide-actions"><button type="button" disabled={!checkName.trim()} onClick={()=>{
          try {
            const frames = evaluateAbi3Scenario(preview,samples[0]?.length ? [[],...samples] : samples);
            writeCheck(projectId,recordCheck(checkName,["digital","ls","rs","dpad"],frames));
            setNotice("Saved in Review · "+checkName);
            setCheckName(undefined);
          } catch {setNotice("Unable to save the check. Check browser storage and try again.");}
        }}>Save check</button>
        <button type="button" onClick={()=>setCheckName(undefined)}>Cancel</button></div>
      </>}
    {notice && <IdeNotice onDismiss={() => setNotice("")}>{notice}</IdeNotice>}
  </div>;
}
