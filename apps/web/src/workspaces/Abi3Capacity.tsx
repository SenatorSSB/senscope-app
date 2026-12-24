import type { Ref } from "react";
import type { NativePhysicalButton } from "@senscope/glyph-project";
import { abi3ConditionLabel } from "./abi3InputRules";
import { abi3ModifierBindings } from "./Abi3StickRuleSummary";
import type { Abi3CompileReport, Abi3Source } from "@senscope/glyph-native";
import { assignmentLimit, assignmentDependencies, freeableAssignments, freeAssignment } from "./abi3Assignments";
import { abi3RoleName } from "./abi3VisualModel";

export interface Abi3CapacityProps {
  source: Abi3Source;
  report: Abi3CompileReport | undefined;
  release: ((next:Abi3Source)=>void) | undefined;
  panel?: Ref<HTMLDetailsElement>;
  inspect?: (button: NativePhysicalButton, layer: string) => void;
}

export function Abi3Capacity({source, report, release, inspect, panel}: Abi3CapacityProps) {
  const available = freeableAssignments(source);
  const bindings = abi3ModifierBindings(source);
  const counters = [
    ["Modifier assignments", source.modifiers.length, assignmentLimit],
    ["Conditions", source.predicates.length, 96],
    ["Button replacements", source.groups.reduce((n,g)=>n + g.overrides.length, 0), 128],
    ["Stick outputs", source.effects.length, 128],
    ["Direction tables", report && report.ninePointAssetBytes / 18, 128],
    ["Fixed positions", report && report.fixedAssetBytes / 2, 128],
    ["Triggers", source.triggers.length, 32],
    ["Storage (bytes)", report?.bodyBytes, 3336],
  ] as const;
  const full = counters.find(([,count,limit])=>count !== undefined && count >= limit);
  return <details ref={panel} className="abi3-capacity">
    <summary>Profile capacity{full && <strong> · {full[0]} full</strong>}</summary>
    <p>Multiple buttons can share one assignment, including its combinations and exceptions.</p>
    <table className="abi3-rule-table"><thead><tr><th>Resource</th><th>Used</th><th>Free</th></tr></thead>
      <tbody>{counters.map(([label,count,limit]) => <tr key={label}>
        <th scope="row">{label}</th><td>{count === undefined ? "—" : <>
          <meter aria-label={label} min={0} max={limit} value={count} /> {count.toLocaleString()} / {limit.toLocaleString()}</>}</td>
        <td>{count === undefined ? "—" : (limit-count).toLocaleString()}</td>
      </tr>)}</tbody>
    </table>
    {inspect && source.modifiers.length > 0 && <section>
      <h3 className="abi3-slots-heading" tabIndex={-1}>Modifier assignments · {source.modifiers.length} of {assignmentLimit}</h3>
      <p>Each independent assignment uses one slot, even with storage left. Select a button below to change its assignment.</p>
      <p>{available.length
        ? "Freeing an unused slot removes its stick rules and keeps the coordinates in Design."
        : "To free a slot, remove its button assignments, combinations and exceptions first."}</p>
      <table className="abi3-rule-table abi3-slot-list" aria-label="Modifier slots">
        <thead><tr><th>Modifier</th><th>Button and layout</th><th>Other uses</th></tr></thead>
        <tbody>{source.modifiers.map(role => {
          const name = abi3RoleName(source, role);
          const assignments = bindings.get(role) ?? [];
          const blockers = assignmentDependencies(source, role);
          return <tr key={role}>
            <th scope="row">{name}</th>
            <td>{assignments.length ? assignments.map(({button, layer}) =>
              <button type="button" key={JSON.stringify([button,layer])} onClick={() => inspect(button, layer)}>
                {button} · {layer ? abi3ConditionLabel(source,layer) : "Base"}
              </button>) : "Unassigned"}</td>
            <td>{release && available.includes(role)
              ? <button type="button" onClick={() => release(freeAssignment(source,role))}>Free {name}</button>
              : blockers.length ? blockers.map(reason => <div key={reason}>{reason}</div>) : "None"}</td>
          </tr>;
        })}</tbody>
      </table>
    </section>}
  </details>;
}
