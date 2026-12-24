import type {Abi3Bundle, Abi3Effect, Abi3Source} from "@senscope/glyph-native";
import type {NativePhysicalButton} from "@senscope/glyph-project";
import {abi3ModifierName} from "./abi3VisualModel";
import {abi3StickOutputDescription} from "./abi3InputRules";
import {linkedFixedModifier,readHoldRule} from "./abi3HoldRules";
import type {InputPreviewRow} from "./abi3InputPreview";

type Props = {
  source:Abi3Source;
  input:NativePhysicalButton;
  rows:InputPreviewRow[];
  held:readonly string[];
  label:(bundle:Abi3Bundle)=>string;
} & (
  | {mode:"preview"; replay:(samples:string[][])=>void}
  | {mode:"edit"; edit:(button:NativePhysicalButton,layer:string)=>void; editEffect:(effect:Abi3Effect)=>void}
);

export function Abi3InputPreviewTable(props:Props) {
  const {source,input,rows,held,label} = props;
  const context = held.filter(id=>id!==input);
  const testing = props.mode==="preview";
  return <section className="abi3-hold-comparison">
    <h3>{testing ? "Preview only" : "Edit rules for "+input}</h3>
    <p>{testing ? "Test opens the simulator. Your profile and Glyph stay unchanged." :
      "Edit opens the assignment or stick rule responsible for a result."}</p>
    {context.length>0 && <small>Example with {context.join(" + ")} already held.</small>}
    {rows.length>0 && <table className="abi3-rule-table" aria-label={(testing ? "Results while holding " : "Rules to edit for ")+input}>
      <thead><tr><th>Hold</th><th>{testing ? "Result" : "Assignment or output"}</th>{testing && <th>Action</th>}</tr></thead>
      <tbody>{rows.map(({partner,samples,assignments,sticks,buttons,solo})=>{
        const chord = partner ? input+" + "+partner : input;
        const game = label({digital:buttons,directions:[],modifier:null});
        const point = sticks.map(({stick,winner})=>abi3StickOutputDescription(stick,winner.miniscreen)).join(", ");
        const first = sticks[0];
        const linked = first && sticks.length===2 && linkedFixedModifier(source,first.effect);
        const both = linked && linked.partner===sticks[1]?.effect;
        const contents = sticks.map(({stick,effect,winner})=>{
          if (both && stick==="rightStick") return null;
          const name = abi3ModifierName(source,winner.asset);
          const binding = effect.modifiers.length===1 && assignments.find(({after})=>after.bundle.modifier===effect.modifiers[0]);
          const output = (both ? "Both sticks" : stick==="leftStick" ? "Left stick" : "Right stick")+" · "+name;
          const canEdit = binding || (effect.priority!==255 && (effect.modifiers.length || readHoldRule(source,effect,true)));
          const [x,y]=winner.miniscreen;
          return <div key={stick} className="abi3-result-line">
            <div><strong>{output}</strong>
              {winner.kind==="fixed" && <small>{!x && !y ? "Centered" : "Fixed position · X "+x+", Y "+y}</small>}
            </div>
            {props.mode==="edit" && canEdit && <button type="button" aria-label={"Edit "+output+" for "+chord}
              onClick={()=>binding ? props.edit(binding.button,binding.after.predicate ?? "") : props.editEffect(effect)}>Edit</button>}
          </div>;
        });
        return <tr key={partner ?? "solo"}>
          <th scope="row">{chord}</th>
          <td>
            {contents}
            {assignments.map(({button,before,after})=>{
              const from = label(before) || "Unassigned";
              const to = label(after.bundle) || "Unassigned";
              if (after.bundle.modifier && !after.bundle.digital.length && !after.bundle.directions.length &&
                sticks.some(({effect})=>effect.modifiers.length===1 && effect.modifiers[0]===after.bundle.modifier)) return null;
              const change = before.modifier && !before.digital.length && !before.directions.length && !label(after.bundle)
                ? from.replace(/^Modifier /,"")+" off" : from+" → "+to;
              return <div key={button} className="abi3-result-line">
                <span>{button} · {change}</span>
                {props.mode==="edit" && <button type="button" aria-label={"Edit "+button+" in "+(after.predicate ? "the active sublayer" : "Base")+" for "+chord}
                  onClick={()=>props.edit(button,after.predicate ?? "")}>Edit</button>}
              </div>;
            })}
            {game && sticks.length>0 && <small>Game buttons · {game}</small>}
            {solo && !sticks.length && !assignments.length && (label(solo) || "No assignment")}
          </td>
          {props.mode==="preview" && <td><button type="button" aria-label={"Test "+(partner ? input+" then "+partner : input)+(point ? ": "+point : "")}
            onClick={()=>props.replay(samples)}>Test</button></td>}
        </tr>;
      })}</tbody>
    </table>}
    {testing && rows.length>0 && <small>Only pairs that change a button assignment or stick rule are listed.</small>}
  </section>;
}
