import {Abi3PlatePicker} from "./Abi3PlatePicker";
import {VisibleChoices} from "./VisibleChoices";
import { useEffect, useState } from "react";
import { ABI3_INPUTS, type Abi3Predicate, type Abi3Source } from "@senscope/glyph-native";
import { Abi3ConditionDetails } from "./Abi3InputRulesPanel";
import { abi3ConditionLabel, type Abi3ConditionExplanation } from "./abi3InputRules";
import {
  abi3ConditionTerms, abi3ConditionUses, abi3LayerName, abi3LayoutPredicates, abi3VisibleConditions, createAbi3Condition, writeAbi3ConditionTerms,
  removeAbi3Condition, renameAbi3Condition,
} from "./abi3VisualModel";
import "./abi3Activation.css";

const clauses = [
  {key: "all", label: "Require all", limit: Infinity},
  {key: "any", label: "Require at least one", limit: 4},
  {key: "none", label: "Block if any", limit: 9},
] as const;
const assignableInputs = ABI3_INPUTS.filter(button => button !== "MB1");
type ClauseKey = typeof clauses[number]["key"];

/** Unassigned layers are disabled with a false signal. A child also
 * references its parent even before the first hold has been chosen. */
export function editableActivation(source:Abi3Source, row:Abi3Predicate) {
  const activation = abi3ConditionTerms(source,row);
  if (!activation.any.length && activation.all.at(-1) === "false" &&
    (activation.all.length === 1 || (activation.all.length === 2 && activation.all[0]?.startsWith("condition:")))) {
    return {...activation,all:activation.all.slice(0,-1)};
  }
  return activation;
}

function updateActivation(source:Abi3Source, activation:Abi3Predicate, key:ClauseKey, values:string[]) {
  const updated = {...activation,[key]:values};
  if (!(updated.all.length || updated.any.length || updated.none.length)) updated.all = ["false"];
  return writeAbi3ConditionTerms(source,updated);
}

function addOrRemove(values:string[], signal:string) {
  return values.includes(signal) ? values.filter(term => term !== signal) : [...values,signal];
}

function signalLabel(source:Abi3Source, signal:string, explain:(value:string)=>Abi3ConditionExplanation) {
  return signal.startsWith("condition:") ? abi3ConditionLabel(source,signal.slice(10)) + " active" : explain(signal).text;
}

function availableConditions(source:Abi3Source, current:Abi3Predicate) {
  const unavailable = new Set(["condition:" + current.name]);
  // ABI3 stores dependencies before their consumers. Avoid offering a circular dependency.
  for (const row of source.predicates) {
    if ([...row.all,...row.any,...row.none].some(term => unavailable.has(term))) unavailable.add("condition:" + row.name);
  }
  return abi3VisibleConditions(source).filter(row => !unavailable.has("condition:" + row.name));
}

export type ActivationPicker = {key:ClauseKey; group?:string};

export function toggleActivationButton(source:Abi3Source, activation:Abi3Predicate, key:ClauseKey, button:string) {
  const signal = "original:" + button;
  const values = addOrRemove(activation[key],signal);
  const max = clauses.find(row => row.key === key)!.limit;
  if (values.length > max) throw new Error("This group already has " + max + " choices. Remove a choice or use a named condition.");
  if (values.includes(signal) && (key === "none"
    ? [...activation.all,...activation.any].includes(signal) : activation.none.includes(signal))) {
    throw new Error(button + " is already in the opposite group. Remove it there first.");
  }
  return updateActivation(source,activation,key,values);
}

export function InlineActivation({source, activation, picker, pick, run, explain, close, disabled}: {
  source:Abi3Source; activation:Abi3Predicate; picker:ActivationPicker; pick:(value:ActivationPicker)=>void;
  run:(edit:()=>Abi3Source)=>boolean; explain:(signal:string)=>Abi3ConditionExplanation; close:()=>void; disabled:boolean;
}) {
  const [creating,setCreating] = useState(false);
  const [name,setName] = useState("");
  const current = clauses.find(row => row.key === picker.key)!;
  const selected = activation[picker.key];
  const reusable = availableConditions(source,activation).filter(row =>
    ![...activation.all,...activation.any,...activation.none].includes("condition:" + row.name));
  const change = (key:ClauseKey, values:string[]) => run(() => updateActivation(source,activation,key,values));
  const done = () => {
    if (picker.group) pick({key:"all"});
    else close();
  };
  return <section className="controller-inspector abi3-activation-editor" aria-label="Edit activation">
    <div className="controller-input-heading">
      <h2 tabIndex={-1} id="abi3-inline-activation">{abi3ConditionLabel(source,activation.name)}</h2>
      <button type="button" onClick={done}>{picker.group ? "Back to sublayer" : "Done editing activation"}</button>
    </div>
    <p>Choose a group, then click buttons on the layout to add or remove them.</p>
    <fieldset disabled={disabled}>
      <legend>{picker.group ? "Reusable condition" : "Sublayer activation"}</legend>
      {clauses.map(({key,label}) => <div className="abi3-activation-group" key={key} data-active={key === picker.key || undefined}>
        <button type="button" aria-label={"Choose buttons for " + label} aria-pressed={picker.key === key}
          onClick={() => {pick({...picker,key});setCreating(false);}}>{label}</button>
        <div className="controller-layout-options">
          {activation[key].length ? activation[key].map((signal,index) => {
            const labelText = signalLabel(source,signal,explain);
            return <button type="button" key={index} aria-label={"Remove " + labelText + " from " + label}
              onClick={() => change(key,activation[key].filter((_,i) => i !== index))}>{labelText} ×</button>;
          }) : <span>None</span>}
        </div>
      </div>)}
      <small>{picker.key === "all" ? "Every selection must be active together." : picker.key === "any"
        ? "One or more of these must be active, along with everything required above."
        : "Any active selection here prevents activation."}</small>
      {selected.length >= current.limit ? <p>This group has all {current.limit} choices.</p> : <>
        {reusable.length > 0 && (reusable.length <= 4 ?
          <VisibleChoices label={"Add condition to " + current.label} value={undefined}
            options={reusable.map(row => [row.name,abi3ConditionLabel(source,row.name)] as const)}
            onChange={id => change(picker.key,[...selected,"condition:" + id])} /> :
          <label>Add a saved condition to {current.label.toLowerCase()}
          <select aria-label={"Add condition to " + current.label} value="" onChange={event => {
            if (event.target.value) change(picker.key,[...selected,"condition:" + event.target.value]);
          }}>
            <option value="">Choose a condition</option>
            {reusable.map(row => <option key={row.name} value={row.name}>{abi3ConditionLabel(source,row.name)}</option>)}
          </select>
        </label>)}
        {!picker.group && !creating && <button type="button" onClick={() => {setName("");setCreating(true);}}>New reusable condition</button>}
        {creating && !picker.group && <form onSubmit={event => {
          event.preventDefault();
          let group = "";
          if (run(() => {
            const created = createAbi3Condition(source,name);
            group = created.name;
            return updateActivation(created.source,activation,picker.key,[...selected,"condition:" + group]);
          })) {pick({key:"all",group});setCreating(false);}
        }}>
          <label>Condition name<input autoFocus value={name} onChange={event => setName(event.target.value)} /></label>
          <button type="submit" disabled={!name.trim()}>Create and add to {current.label.toLowerCase()}</button>
          <button type="button" onClick={() => setCreating(false)}>Cancel</button>
        </form>}
      </>}
    </fieldset>
  </section>;
}

export function Abi3RemovalDependencies({ uses, showCondition, showAdvanced }: {
  uses: ReturnType<typeof abi3ConditionUses>;
  showCondition: (id: string) => void;
  showAdvanced: () => void;
}) {
  if (!uses.advanced.length && !uses.conditions.length) return null;
  return <>
    <p>Update these references before removal</p>
    <ul>
      {uses.conditions.map(({id, label}) => <li key={id}><button type="button" onClick={() => showCondition(id)}>{label}</button></li>)}
      {uses.advanced.map(label => <li key={label}>{label}</li>)}
    </ul>
    {!!uses.advanced.length && <button type="button" onClick={showAdvanced}>Open Advanced authoring</button>}
  </>;
}

export function Abi3ConditionsEditor({source, current, select, showAdvanced, explain, run, disabled, plate, labels, openInput}: {
  source: Abi3Source;
  plate:string; labels:Record<string,string>; openInput:(button:string)=>void;
  current: Abi3Predicate | undefined;
  select: (name: string) => void;
  showAdvanced: () => void;
  explain: (signal: string) => Abi3ConditionExplanation;
  run: (edit: () => Abi3Source) => void;
  disabled: boolean;
}) {
  const [form, setForm] = useState<"new" | "rename" | "remove">();
  const [clauseKey, setClauseKey] = useState<typeof clauses[number]["key"]>();
  useEffect(() => setClauseKey(undefined), [current?.name]);
  const [name, setName] = useState("");
  const visible = abi3VisibleConditions(source);
  const layers = new Set(abi3LayoutPredicates(source).map(row => row.name));
  const activation = current && editableActivation(source,current);
  const uses = current && abi3ConditionUses(source, current.name);
  const blocked = uses && !!(uses.inputs.length || uses.conditions.length || uses.advanced.length);
  const clause = clauses.find(row => row.key === clauseKey);
  const selectedValues = activation && clause ? activation[clause.key] : [];
  const reusable = current ? availableConditions(source,current).filter(row => !selectedValues.includes("condition:" + row.name)) : [];
  function updateClause(key: "all" | "any" | "none", values: string[]) {
    if (activation) run(() => updateActivation(source,activation,key,values));
  }
  function submit() {
    run(() => {
      if (form === "remove" && current) {
        const next = removeAbi3Condition(source, current.name);
        select("");
        setForm(undefined);
        return next;
      }
      if (form === "rename" && current) {
        const next = renameAbi3Condition(source, current.name, name);
        select(next.layer);
        setForm(undefined);
        return next.source;
      }
      const next = createAbi3Condition(source, name);
      select(next.name);
      setForm(undefined);
      return next.source;
    });
  }
  return <section className="controller-form-section" aria-label="Conditions editor">
    <h3 id="abi3-condition-editor" tabIndex={-1}>Conditions</h3>
    <p>Combine button holds and other conditions. A condition can be reused by sublayers and stick effects.</p>
    <fieldset disabled={disabled}>
      <legend>Choose a condition</legend>
      {visible.length > 0 && <label>Condition to edit
        <select value={current?.name ?? ""} onChange={event => {select(event.target.value); setForm(undefined);}}>
          {visible.map(row => <option key={row.name} value={row.name}>{abi3ConditionLabel(source,row.name)}</option>)}
        </select>
      </label>}
      <div className="controller-layout-options">
        <button type="button" onClick={() => {setForm("new");setName("");}}>New condition</button>
        {current && !layers.has(current.name) && <>
          <button type="button" onClick={() => {setForm("rename");setName(abi3LayerName(current.name));}}>Rename condition</button>
          <button className="ide-danger-quiet" type="button" onClick={() => setForm("remove")}>Remove condition</button>
        </>}
      </div>
      {(form === "new" || form === "rename") && <form onSubmit={event => {event.preventDefault();submit();}}>
        <label>Condition name <input autoFocus value={name} onChange={event => setName(event.target.value)} /></label>
        <button type="submit" disabled={!name.trim()}>{form === "new" ? "Create condition" : "Save condition name"}</button>
        <button type="button" onClick={() => setForm(undefined)}>Cancel</button>
      </form>}
      {form === "remove" && <div>
        <p>Remove {current && abi3LayerName(current.name)}?</p>
        {uses && <Abi3RemovalDependencies uses={uses} showCondition={id => {select(id); setForm(undefined);}}
          showAdvanced={() => {setForm(undefined);showAdvanced();}} />}
        <button type="button" disabled={blocked} onClick={submit}>Confirm condition removal</button>
        <button type="button" onClick={() => setForm(undefined)}>Cancel</button>
      </div>}
    </fieldset>
    {current && activation && <>
      {current.all.length === activation.all.length && <Abi3ConditionDetails condition={explain("condition:" + current.name)} />}
      {uses && !blocked && <p>No assignments use this condition.</p>}
      {uses && blocked && form !== "remove" && <div className="inspection-scroll"><h4>Where this condition is used</h4>
        <table className="abi3-rule-table"><thead><tr><th>Used by</th><th>Assignments or rules</th></tr></thead><tbody>
          {!!uses.inputs.length && <tr><th scope="row">Button layouts</th><td>{uses.inputs.map(id =>
            <button type="button" key={id} onClick={() => openInput(id)}>Edit {id}</button>)}</td></tr>}
          {!!uses.conditions.length && <tr><th scope="row">Conditions</th><td>{uses.conditions.map(row =>
            <button type="button" key={row.id} onClick={() => select(row.id)}>{row.label}</button>)}</td></tr>}
          {!!uses.advanced.length && <tr><th scope="row">Other rules</th><td>{uses.advanced.join(", ")} <button type="button"
            onClick={showAdvanced}>Open Advanced authoring</button></td></tr>}
        </tbody></table>
      </div>}
      <div className="abi3-rule-scroll"><table className="abi3-rule-table" aria-label="Condition requirements">
        <thead><tr><th>Requirement</th><th>Held buttons or conditions</th><th>Edit</th></tr></thead>
        <tbody>{clauses.map(({key,label}) => {
          const values = activation[key];
          return <tr key={key}><th scope="row">{label}</th><td>
            {values.length ? <div className="controller-layout-options">{values.map((signal,index) => <button key={signal + index}
              type="button" disabled={disabled} aria-label={`Remove ${signalLabel(source,signal,explain)} from ${label}`}
              onClick={() => updateClause(key, values.filter((_, n) => n !== index))}>{signalLabel(source,signal,explain)} ×</button>)}</div> : "None"}
          </td><td><button type="button" disabled={disabled} aria-expanded={clauseKey === key}
            aria-label={"Choose buttons for " + label} onClick={() => setClauseKey(clauseKey === key ? undefined : key)}>
            {clauseKey === key ? "Close picker" : "Choose buttons"}</button></td></tr>;
        })}</tbody></table></div>
      {clause && <fieldset className="abi3-clause-picker" disabled={disabled}>
        <legend>{clause.label}</legend>
        <Abi3PlatePicker label={clause.label + " layout"} plate={plate} labels={labels} mode="multiple"
          allowed={assignableInputs.filter(input => selectedValues.length < clause.limit || selectedValues.includes("original:" + input))}
          value={selectedValues.filter(signal => signal.startsWith("original:")).map(signal => signal.slice(9))}
          onChange={input => run(() => toggleActivationButton(source,activation,clause.key,input))}/>
        {!!reusable.length && <label>Add a named condition<select aria-label={"Add condition to " + clause.label} value=""
          disabled={selectedValues.length >= clause.limit} onChange={event => {
            if (event.target.value) updateClause(clause.key,[...selectedValues,"condition:" + event.target.value]);
          }}><option value="">Choose a condition</option>
          {reusable.map(row => <option key={row.name} value={row.name}>{abi3ConditionLabel(source,row.name)}</option>)}
        </select></label>}
        {selectedValues.length >= clause.limit && <p>All {clause.limit} signal slots are in use.</p>}
      </fieldset>}
    </>}
  </section>;
}
