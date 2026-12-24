import {useId, useRef, useState} from "react";
import {GlyphPlateInputs, plateInputs} from "../builder/GlyphPlateInputs";

export function Abi3PlatePicker({label, plate, value, onChange, allowed, labels, mode = "single"}: {
  label:string; plate:string; value:readonly string[]; onChange:(input:string)=>void;
  allowed:readonly string[]; labels?:Record<string,string> | undefined; mode?:"single"|"multiple";
}) {
  const visible = new Set<string>(plateInputs(plate));
  const other = [...new Set([...allowed, ...value])].filter(input => !visible.has(input));
  return <div className="profile-controller abi3-plate-picker" role="group" aria-label={label}>
    {visible.size > 0 && <GlyphPlateInputs plate={plate} showIds nameById {...(labels && {labels})}
      included={input => allowed.includes(input)} pressed={input => value.includes(input)} onSelect={onChange}/>}
    {other.length > 0 && <div className="inspection-section"><strong>{visible.size ? "Inputs outside this plate" : "Choose an input"}</strong>
      <div className="controller-layout-options">{other.map(input => <button key={input} type="button" disabled={!allowed.includes(input)}
        aria-pressed={value.includes(input)} onClick={() => onChange(input)}>{input}</button>)}</div>
    </div>}
    {mode === "multiple" && value.length > 0 && <small>Selected · {value.join(", ")}</small>}
  </div>;
}

export function Abi3SignalPicker({label, plate, labels, inputs, conditions, value, multiple = false, change}: {
  label:string; plate:string; labels:Record<string,string>; inputs:readonly string[]; conditions:readonly string[];
  value:readonly string[]; multiple?:boolean; change:(value:string[])=>void;
}) {
  const [open,setOpen] = useState(false);
  const [kind,setKind] = useState<"original"|"preSocd">("original");
  const valueId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const prefix = kind + ":";
  function pick(signal:string) {
    change(multiple ? (value.includes(signal) ? value.filter(other => other !== signal) : [...value,signal]) : [signal]);
    if (!multiple) {
      setOpen(false);
      opener.current?.focus();
    }
  }
  function display(signal:string) {
    if (signal === "true") return "Always";
    if (signal === "false") return "Never";
    if (signal.startsWith("original:")) return signal.slice(9) + " held";
    if (signal.startsWith("preSocd:")) return "Remapped " + signal.slice(8);
    return signal.replace(/^condition:/,"");
  }
  return <div className="abi3-signal-field">
    <button ref={opener} className="abi3-signal-select" type="button" aria-expanded={open} aria-label={label} aria-describedby={valueId}
      onClick={() => {
        if (!open) setKind(value.find(signal => /^(original|preSocd):/.test(signal))?.startsWith("preSocd:") ? "preSocd" : "original");
        setOpen(!open);
      }}><span>{label}</span><strong id={valueId}>{value.map(display).join(", ") || "Choose signals"}</strong></button>
    {open && <div className="abi3-signal-options" role="group" aria-label={label + " choices"}>
      <div className="controller-layout-options">{(["original","preSocd"] as const).map(type => <button type="button" key={type}
        aria-pressed={kind === type} onClick={() => setKind(type)}>{type === "original" ? "Physical button" : "Remapped input"}</button>)}</div>
      {kind === "preSocd" && <p>Select the logical input after remapping. The layout shows where its ID is located.</p>}
      <Abi3PlatePicker label={label + " layout"} plate={plate} labels={kind === "original" ? labels : undefined} allowed={inputs}
        mode={multiple ? "multiple" : "single"} value={value.filter(signal => signal.startsWith(prefix)).map(signal => signal.slice(prefix.length))}
        onChange={input => pick(prefix + input)}/>
      <div className="controller-layout-options">{["true","false"].map(signal => <button type="button" key={signal}
        aria-pressed={value.includes(signal)} onClick={() => pick(signal)}>{display(signal)}</button>)}</div>
      {conditions.length > 0 && <label>Named condition<select aria-label={label + " named condition"} value="" onChange={event => {
        if (event.target.value) pick("condition:" + event.target.value);
      }}><option value="">Choose a condition</option>
        {conditions.map(name => <option key={name}>{name}</option>)}</select></label>}
      {multiple && value.length > 0 && <div className="controller-layout-options">{value.map((signal,i) => <button type="button" key={i}
        aria-label={"Remove " + display(signal)} onClick={() => change(value.filter((_,index) => index !== i))}>{display(signal)} ×</button>)}</div>}
    </div>}
  </div>;
}
