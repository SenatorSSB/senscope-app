import "./visibleChoices.css";

export function VisibleChoices<T extends string | number>({label, value, options, onChange, disabled, showLabel = true}: {
  label:string;
  value:T | undefined;
  options:readonly (readonly [T,string,unavailable?:boolean])[];
  onChange:(value:T)=>void;
  disabled?:boolean;
  showLabel?:boolean;
}) {
  return <div className="visible-choices" role="group" aria-label={label}>
    {showLabel && <span>{label}</span>}
    <div>{options.map(([id,text,unavailable]) => <button key={id} type="button" disabled={disabled || unavailable}
      aria-pressed={id === value} onClick={() => {if (id !== value) onChange(id);}}>{text}</button>)}</div>
  </div>;
}

export const stickChoices = [["leftStick", "Left stick"], ["rightStick", "Right stick"]] as const;
