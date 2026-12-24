import { Abi3Capacity, type Abi3CapacityProps } from "./Abi3Capacity";
import { useHandbookTopic } from "../handbook/HandbookLink";
import { WorkspaceSidebar } from "./WorkspaceSidebar";
import {ChoiceIndex} from "./InspectionViews";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ABI3_AXES, ABI3_POLICIES, type Abi3Bundle, type Abi3Effect, type Abi3Point, type Abi3Predicate, type Abi3Source } from "@senscope/glyph-native";
import { glyphPlateLabels, type Abi3GlyphProject, type NativePhysicalButton } from "@senscope/glyph-project";
import { browserRevisionRegistry } from "../modifierAssets/registry";
import { availableReusableDesignRevisions, reusableRevisionKey, subscribeReusableDesignLibrary } from "../modifierAssets/reusableDesigns";
import type { ModifierRevision } from "@senscope/modifier-assets";
import { Abi3AssignmentFace, abi3AssignmentLabel, GlyphPlateInputs, plateInputs } from "../builder/GlyphPlateInputs";
import { GlyphProfileLighting, type ProfileLightingUpdate } from "../builder/ProfileRgbEditor";
import { controllerLayerAccent } from "../builder/controllerObjects";
import { Abi3ActionTiles } from "./Abi3ActionTiles";
import { Abi3ConditionsEditor, Abi3RemovalDependencies, editableActivation, InlineActivation, toggleActivationButton, type ActivationPicker } from "./Abi3ConditionsEditor";
import { exampleWinningLayer } from "./abi3LayerExamples";
import { abi3ConditionTerms } from "./abi3VisualModel";
import { layoutHoldMarkers, previewInputHolds } from "./abi3InputPreview";
import { Abi3InputPreviewTable } from "./Abi3InputPreviewTable";
import { Abi3ConditionDetails, Abi3InputRulesPanel } from "./Abi3InputRulesPanel";
import { Abi3ScenarioInspector, type TryHoldsTimeline } from "./Abi3ScenarioInspector";
import { Abi3HoldRules } from "./Abi3HoldRuleEditor";
import { Abi3NewModifier } from "./Abi3NewModifier";
import { assignmentButtons, assignmentLimit } from "./abi3Assignments";
import { Abi3StickRules } from "./Abi3StickRules";
import { Abi3MixedStick } from "./Abi3MixedStick";
import { orderedEffects, readHoldRule, holdText, holdOutput } from "./abi3HoldRules";
import { Abi3StickEffects } from "./Abi3StickEffects";
import { abi3ModifierBindings } from "./Abi3StickRuleSummary";
import { Abi3OutputSettings } from "./Abi3OutputSettings";
import { Abi3ModifierCombinations } from "./Abi3ModifierCombinations";
import { Abi3StickMapConditions } from "./Abi3StickMapConditions";
import { abi3AssignmentDescription, abi3ConditionLabel, abi3SoloInputOutputs, abi3StickCombinations, exampleAbi3LayerHold, inspectAbi3InputRules, type Abi3InputRule } from "./abi3InputRules";
import { VisibleChoices, stickChoices } from "./VisibleChoices";
import {
  abi3ModifierName, abi3BundleAt, abi3BundleEquals, abi3ConditionUses, abi3LayerHold, abi3LayerName, abi3LayoutPredicates, abi3OrderedOverrides, abi3RoleName,
  abi3AssignedStickMap, abi3CoordinateRoles, abi3StickAxisNames, assignAbi3CoordinateRole, createAbi3Layer, editAbi3LayerHold, emptyAbi3Bundle, inheritAbi3Base, moveAbi3Override, moveAbi3StickEffect,
  abi3DpadHold, abi3UnblockedDpadHold, abi3VisibleConditions, assignAbi3DpadHold, newAbi3AssetSymbol, privateLayerDesign, removeAbi3Layer, renameAbi3Layer, setAbi3VisualBundle,
} from "./abi3VisualModel";
import "../builder/profile-controller.css";

const categories = ["Inputs", "Stick rules", "Rules & conditions", "Priorities", "Opposite directions (SOCD)", "Output settings", "Advanced authoring"] as const;
const stickPolicies = ABI3_POLICIES.filter(policy => policy !== "off");
const stickNames = {leftStick: "Left stick", rightStick: "Right stick"} as const;
const horizontalSources = {lsX: "Left stick X", rsX: "Right stick X", neutralX: "Ignore horizontal"} as const;
const verticalSources = {lsY: "Left stick Y", rsY: "Right stick Y", neutralY: "Ignore vertical"} as const;
type InputMode = "edit" | "holds" | "blockers";

function activationClauses({all,any,none}:Abi3Predicate) {
  return [["All required",all," + "], ["At least one",any," or "], ["Blocked by",none," or "]] as const;
}

function LayoutButtons({inputs, joiner, empty = "None"}: {
  inputs:readonly string[]; joiner?:string; empty?:string;
}) {
  if (!inputs.length) return <span className="abi3-layer-empty">{empty}</span>;
  return <span className="abi3-key-list">
    {inputs.map((input,index) => <span key={input}>
      {index > 0 && joiner && <span className="abi3-key-joiner">{joiner}</span>}
      <kbd>{input}</kbd>
    </span>)}
  </span>;
}

function OverrideOrder({rows, move, disabled, ruleName, describe}: {
  rows: ReturnType<typeof abi3OrderedOverrides>;
  move: (name:string, direction:number) => void;
  disabled: boolean;
  ruleName: (id:string) => string;
  describe: (bundle:Abi3Bundle) => string;
}) {
  return <table className="abi3-rule-table" aria-label="Replacement order"><thead><tr><th aria-label="Order">#</th><th>Sublayer</th><th>Output</th><th>Move</th></tr></thead>
    <tbody>{rows.map((row,index) => <tr key={row.predicate}><td>{index+1}</td><th scope="row">{ruleName(row.predicate)}</th>
      <td>{describe(row.bundle) || "Disabled"}</td><td>
      <button type="button" disabled={disabled || index === 0} aria-label={"Move " + ruleName(row.predicate) + " up"}
        onClick={() => move(row.predicate,-1)}>↑</button>
      <button type="button" disabled={disabled || index === rows.length - 1} aria-label={"Move " + ruleName(row.predicate) + " down"}
        onClick={() => move(row.predicate,1)}>↓</button>
    </td></tr>)}</tbody><tfoot><tr><td colSpan={4}>Use Base when no sublayer matches</td></tr></tfoot></table>;

}

// Keep the plate beside long input reports only when the entire layout card
// fits. Opening capacity, combinations or the layer form can change its height.
function trackLayoutSize(card: HTMLElement | null) {
  if (!card || typeof ResizeObserver === "undefined") return;
  const sync = () => card.toggleAttribute("data-fits-screen", card.offsetHeight + 24 <= window.innerHeight);
  const observer = new ResizeObserver(sync);
  observer.observe(card);
  window.addEventListener("resize", sync);
  sync();
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", sync);
  };
}

export function Abi3VisualController({project, source, stage, stageOutputs, realize, originalSource, scenarioSource, advanced, disabled, updateLighting, onDesign, capacity, scope, onScope, pane, onPane, modifierToAssign, modifierAssignmentStick, finishModifierAssignment}: {
  project: Abi3GlyphProject;
  source: Abi3Source;
  stage: (source: Abi3Source) => void;
  scenarioSource: string;
  originalSource:Abi3Source;
  realize:(draft:Abi3Source)=>Abi3Source;
  stageOutputs: (next:Abi3Source)=>void;
  advanced: ReactNode;
  disabled: boolean;
  updateLighting: (change: ProfileLightingUpdate) => void;
  onDesign: () => void;
  capacity: Abi3CapacityProps;
  scope: string;
  onScope: (scope:string) => void;
  pane: typeof categories[number];
  onPane: (pane: typeof categories[number]) => void;
  modifierToAssign: string | undefined;
  modifierAssignmentStick?: "leftStick" | "rightStick" | undefined;
  finishModifierAssignment: () => void;
}) {
  const capacityPanel = useRef<HTMLDetailsElement>(null);
  const plate = glyphPlateLabels[project.layout_plate];
  const buttons = useMemo(() => plateInputs(plate),[plate]);
  const [tool,setTool] = useState<"hold"|"exception"|"mixed"|"combination">("hold");
  const [priorityView,setPriorityView] = useState<"sticks"|"layers">("sticks");
  const [ruleView,setRuleView] = useState<"layers"|"conditions"|"test">("layers");
  const [priorityButton,setPriorityButton] = useState("");
  const [trying, setTrying] = useState<"preview"|"explore"|null>(null);
  const [tryRule, setTryRule] = useState<string>();
  const [tryNote,setTryNote] = useState("");
  const timeline = useRef<TryHoldsTimeline | undefined>(undefined);
  const [picked, setPicked] = useState<NativePhysicalButton>();
  const input = picked ?? buttons.find(button => button !== "MB1");
  const [form, setForm] = useState<"new"|"rename"|"remove">();
  const [newLayerMode,setNewLayerMode] = useState<"inherit"|"copy">("inherit");
  const [inputView,setInputView] = useState<"assignment"|"results"|"rules"|"details">("assignment");
  const [relatedOnly,setRelatedOnly] = useState(false);
  const [activationPicker,pickActivation] = useState<ActivationPicker>();
  const [name, setName] = useState("");
  const [mode, setMode] = useState<InputMode>("edit");
  const [conditionName, setConditionName] = useState("");
  const [showIds, setShowIds] = useState(true);
  const inspector = useRef<HTMLElement>(null);
  const [lighting, setLighting] = useState(true);
  const [rainbowOnPlate, setRainbowOnPlate] = useState(false);
  const [error, setError] = useState("");
  const [browseStick, setBrowseStick] = useState<Abi3Effect["target"]>();
  const [newAssignmentStick, setNewAssignmentStick] = useState<Abi3Effect["target"]>("leftStick");
  const [combinationStick,setCombinationStick] = useState<Abi3Effect["target"]>("leftStick");
  const [ruleToEdit, setRuleToEdit] = useState<Abi3Effect>();
  const [combinationRole,setCombinationRole] = useState<string>();
  const combinationPanel = useRef<HTMLDetailsElement>(null);
  const [revisions, setRevisions] = useState<readonly ModifierRevision[]>([]);
  useEffect(() => {
    let current = true;
    function refresh() {
      void browserRevisionRegistry.load().then(records => {
        if (current) setRevisions(availableReusableDesignRevisions(records).map(record => record.revision));
      }).catch(() => {if (current) setRevisions([]);});
    }
    refresh();
    const unsubscribe = subscribeReusableDesignLibrary(refresh);
    return () => {current = false; unsubscribe();};
  }, [pane]);

  const layers = abi3LayoutPredicates(source);
  const selectedLayer = layers.find(item => item.name === scope);
  const topics = {
    Inputs: trying || inputView === "results" ? "08-testing" : selectedLayer ? "06-layers" : "03-inputs",
    "Stick rules": "07-stick-rules",
    "Rules & conditions": "06-layers",
    Priorities: priorityView === "layers" ? "06-layers#decide-which-assignment-wins" : "07-stick-rules#set-conditions-and-priority",
    "Opposite directions (SOCD)": "03-inputs#choose-how-opposites-work",
    "Output settings": "03-inputs#output-settings-and-capacity",
    "Advanced authoring": "08-testing#advanced-authoring",
  };
  useHandbookTopic(topics[pane]);
  const selectedClauses = selectedLayer ? activationClauses(abi3ConditionTerms(source,selectedLayer)).filter(([,signals]) => signals.length) : [];
  const activationRow = activationPicker?.group ? source.predicates.find(row => row.name === activationPicker.group) : selectedLayer;
  const activation = activationPicker && activationRow && selectedLayer ? editableActivation(source,activationRow) : undefined;
  const layer = selectedLayer?.name ?? "";
  const hold = abi3LayerHold(source, layer);
  const visibleConditions = abi3VisibleConditions(source);
  const selectedCondition = visibleConditions.find(row => row.name === conditionName) ?? visibleConditions[0];
  const ruleName = (id:string) => abi3ConditionLabel(source,id);
  const label = layer ? ruleName(layer) : "Base";
  const layerUses = layer ? abi3ConditionUses(source, layer) : undefined;
  useEffect(()=>{
    if (inspector.current) inspector.current.scrollTop = 0;
  },[input,inputView]);
  const [cleanModifier,setCleanModifier] = useState(false);
  const unusedDesign = form==="remove" ? privateLayerDesign(source,layer) : undefined;
  const removalUses = form === "remove" ? layerUses : undefined;
  const accent = (id: string) => controllerLayerAccent(layers.findIndex(row => row.name === id));
  const backends = project.package_settings.backends;
  const solo = useMemo(() => {
    if (pane !== "Inputs" || disabled) return undefined;
    return abi3SoloInputOutputs(scenarioSource,plateInputs(plate),backends);
  }, [pane,disabled,scenarioSource,plate,backends]);
  const hasDirectionalMap = (stick: "leftStick"|"rightStick") => source.effects.some(effect =>
    effect.target === stick && effect.priority === 255 &&
    (effect.xSource !== "neutralX" || effect.ySource !== "neutralY"));
  const bundle = input ? abi3BundleAt(source, input, layer) : emptyAbi3Bundle();
  const soloStickOutputs = input && !layer && bundle.modifier ? solo?.get(input)?.stickOutputs ?? [] : [];
  const overrides = input ? abi3OrderedOverrides(source, input) : [];
  const override = overrides.find(row => row.predicate === layer);
  const disabledInLayer = !!override && abi3BundleEquals(bundle,emptyAbi3Bundle());
  const sharedButtons = source.groups.filter(group => group.overrides.length > 1);
  const priorityGroup = sharedButtons.find(group=>group.physical===priorityButton) ?? sharedButtons[0];
  const members = (id: string) => source.groups.filter(group => group.overrides.some(row => row.predicate === id)).map(group => group.physical);
  const roleNames = Object.fromEntries(source.modifiers.map(role => [role,abi3RoleName(source,role)]));
  const describeAssignment = (assignment:Abi3Bundle) => abi3AssignmentDescription(assignment,backends,roleNames);
  const inherited = input && layer && (describeAssignment(abi3BundleAt(source,input,layer,{inherit:true})) || "Unassigned");
  const assignmentStatus = !layer ? "Base assignment" : !override ? "Inherited" : disabledInLayer ? "Disabled" : "Override";
  const dpadHold = abi3DpadHold(source);
  const [holdEdit,setHoldEdit] = useState<Abi3Effect|"new">();
  function openHold(effect?:Abi3Effect) {
    setHoldEdit(effect ?? "new");
    setTool("hold");
    onPane("Stick rules");
  }
  // Browsing another output must neither rebind the button nor offer a second,
  // differently labelled copy of its current modifier under the wrong stick.
  const selectedMap = abi3AssignedStickMap(source, bundle.modifier);
  const designs = useMemo(() => Object.keys(source.assets).filter(asset =>
    (!source.effects.some(effect => effect.asset === asset && effect.priority === 255) && dpadHold?.effect.asset !== asset) ||
    source.effects.some(effect => effect.asset === asset && effect.priority !== 255 && effect !== dpadHold?.effect))
    .map(asset => ({asset, leftStick:abi3CoordinateRoles(source, asset, "leftStick"),
      rightStick:abi3CoordinateRoles(source, asset, "rightStick")})), [source, dpadHold?.effect]);
  function roleStick(role: string) {
    const solo = stickChoices.find(([stick]) => designs.some(design => design[stick].includes(role)));
    if (solo) return solo[0];
    const outputs = new Set(source.effects.filter(effect => effect.modifiers.includes(role)).map(effect => effect.target));
    return outputs.size === 1 ? [...outputs][0] : undefined;
  }
  const assignedStick = bundle.modifier ? roleStick(bundle.modifier) : undefined;
  const target = browseStick ?? (modifierToAssign ? modifierAssignmentStick : undefined) ?? assignedStick ?? newAssignmentStick;
  // A Design assignment follows the user as they choose a destination button.
  useEffect(() => {
    setBrowseStick(undefined);
    if (modifierToAssign) setInputView("assignment");
  }, [modifierToAssign, modifierAssignmentStick]);
  useEffect(() => {
    if (!modifierToAssign) setBrowseStick(undefined);
  }, [input, layer, bundle.modifier, assignedStick, modifierToAssign]);
  const designOptions = designs.map(design => ({asset:design.asset, roles:design[target]}));
  const assignedDesign = designOptions.find(option => bundle.modifier && option.roles.includes(bundle.modifier));
  const activeDesign = assignedDesign?.roles.length === 1 ? assignedDesign : undefined;
  const otherRoles = source.modifiers.filter(role => {
    if (designOptions.some(option => option.roles.length === 1 && option.roles[0] === role)) return false;
    const stick = roleStick(role);
    return !stick || stick === target;
  });
  const changingStick = !!assignedStick && assignedStick !== target;
  const sharedWith = bundle.modifier ? (abi3ModifierBindings(source).get(bundle.modifier) ?? [])
    .filter(binding => binding.button !== input || binding.layer !== layer)
    .map(binding => binding.button + (binding.layer ? " in " + ruleName(binding.layer) : layer ? " in Base" : "")) : [];
  const full = source.modifiers.length >= assignmentLimit;
  const canChooseStickMap = source.modifiers.length > 0 || designs.length > 0;
  const { byInput, explainCondition, dpadInputs, holdInputs } = inspectAbi3InputRules(source);
  const conditionTerm = (signal:string) => signal.startsWith("condition:")
    ? ruleName(signal.slice(10)) + " active"
    : explainCondition(signal).text;
  const customDpad = !dpadHold && source.gates.dpad !== "false";
  const unblockedDpad = customDpad ? abi3UnblockedDpadHold(source) : undefined;
  const dpadAssigned = !!input && dpadInputs.has(input);
  const visibleRule = (rule: Abi3InputRule) => rule.kind !== "stick" || rule.effect !== dpadHold?.effect;
  const hasConditionalBehavior = (button: NativePhysicalButton) => (customDpad && dpadInputs.has(button)) ||
    byInput.get(button)?.some(rule => visibleRule(rule) &&
      (rule.kind !== "assignments" || !rule.assignments.some(assignment => assignment.input === button))) === true;
  const inputRules = input ? (byInput.get(input) ?? []).filter(visibleRule) : [];
  const combinationHolds = useMemo(() => pane === "Inputs" && layer && !disabled
    ? exampleAbi3LayerHold(source,layer) : undefined, [source,pane,layer,disabled]);
  const combinations = useMemo(() => pane === "Inputs" && !disabled && (!layer || combinationHolds)
    ? abi3StickCombinations(source,buttons,combinationHolds ? {layer,held:combinationHolds} : undefined)
    : undefined, [source,buttons,pane,layer,disabled,combinationHolds]);
  const previews = useMemo(() => input && input !== "MB1" && pane === "Inputs" && !disabled && (!layer || combinationHolds)
    ? previewInputHolds(source,input,buttons,layer,combinationHolds) : [], [input,pane,disabled,layer,combinationHolds,source,buttons]);
  const singlePreview = previews.find(row=>!row.partner);
  const linkedModifier = input ? solo?.get(input)?.linkedModifier : undefined;
  const soloRule = !layer && !bundle.modifier && singlePreview?.sticks.map(({winner})=>abi3ModifierName(source,winner.asset));
  const soloHint = !linkedModifier && soloRule && [...new Set(soloRule)].join(" + ");
  const heldBy = new Map<string, Set<string>>();
  for (const group of source.groups) {
    for (const assignment of [group.base, ...group.overrides.map(row => row.bundle)]) {
      if (!assignment.modifier) continue;
      const buttons = heldBy.get(assignment.modifier) ?? new Set<string>();
      buttons.add(group.physical);
      heldBy.set(assignment.modifier, buttons);
    }
  }
  const canCompete = (a: Abi3Effect, b: Abi3Effect) => a !== b && a.when !== "false" && b.when !== "false" &&
    !a.modifiers.some(role => b.excludeModifiers?.includes(role)) && !b.modifiers.some(role => a.excludeModifiers?.includes(role)) &&
    !a.requireAxes?.some(axis => b.neutralAxes?.includes(axis)) && !b.requireAxes?.some(axis => a.neutralAxes?.includes(axis)) &&
    [...new Set([...a.modifiers, ...b.modifiers])].every(role => heldBy.has(role)) &&
    !a.modifiers.some(role => b.modifiers.some(other => role !== other && heldBy.get(role)?.size === 1 &&
      heldBy.get(other)?.size === 1 && [...heldBy.get(role)!].some(button => heldBy.get(other)?.has(button))));
  const stickOrder = Object.keys(stickNames).map(key => {
    const target = key as Abi3Effect["target"];
    const order = orderedEffects(source,target);
    const related = inputRules.flatMap(rule => rule.kind === "stick" && rule.effect.target === target ? [rule.effect] : []);
    if (target === "leftStick" && input === dpadHold?.button && dpadHold) related.push(dpadHold.effect);
    return {target, order, related};
  }).filter(({order,related}) => related.some(effect => order.some(other => canCompete(effect, other))));
  const customTriggers = backends.includes(3) ? (["L", "R"] as const).filter(side =>
    source.triggers.some(rule => rule.target === `trigger${side}`) &&
    (bundle.digital.includes(`trigger${side}Digital`) || inputRules.some(rule => rule.kind === "trigger" && rule.trigger.target === `trigger${side}`))) : [];
  function roleOptionLabel(role: string) {
    const sticks = new Set(source.effects.filter(effect => effect.modifiers.includes(role)).map(effect => effect.target));
    const output = sticks.size === 2 ? "both sticks" : sticks.has("rightStick") ? "right stick" : sticks.has("leftStick") ? "left stick" : "custom";
    const buttons = assignmentButtons(source,role);
    return [roleNames[role], output, buttons.length ? buttons.join(", ") : "unassigned"].join(" · ");
  }
  const labels: Record<string,string> = {};
  const descriptions: Record<string,string> = {};
  const faces: Record<string,ReactNode> = {};
  for (const button of buttons) {
    const assignment = abi3BundleAt(source, button, layer);
    const dpad = dpadInputs.has(button);
    const label = [abi3AssignmentLabel(assignment,backends,roleNames), dpad && "D-pad"].filter(Boolean).join(" · ");
    const output = !layer && solo?.get(button);
    const combo = combinations?.has(button);
    // The modifier on the button is the assignment. Its simulated stick
    // position belongs in the output readout, separate from direction inputs.
    const extra = output && !assignment.modifier ? Object.entries(output.stickFaces)
      .filter(([stick]) => !assignment.directions.some(direction => direction.startsWith(stick))).map(([,glyph]) => glyph) : [];
    labels[button] = label ? [label, ...extra].join(" · ") : output ? output.face : combo ? "Stick combination" : "";
    faces[button] = <Abi3AssignmentFace bundle={label || !output ? assignment : {...assignment, digital:output.digital ?? []}}
      backends={backends} roles={roleNames} dpad={dpad} extra={label || extra.length || (output && output.digital?.length)
        ? extra : output ? [output.face] : []} combination={combo} />;
    descriptions[button] = [
      output && (output.face !== label || extra.length || output.analogChanged) && "Pressed alone · " + output.description,
      combo && "Stick output changes with another button",
    ].filter(Boolean).join(" · ");
  }
  const activationMarkers = new Map<NativePhysicalButton, {name:string;color:string}>();
  const relatedLayers = new Set(overrides.map(row => row.predicate));
  for (const row of layers) for (const button of holdInputs("condition:" + row.name)) {
    if (button === input) relatedLayers.add(row.name);
  }
  for (const [button,id] of layoutHoldMarkers(source,buttons,layer)) {
    const color = accent(id);
    if (color) activationMarkers.set(button,{name:ruleName(id),color});
  }

  function editStickRule(effect:Abi3Effect) {
    if (!effect.modifiers.length) return openHold(effect);
    setCombinationStick(effect.target);
    setRuleToEdit(effect);
    setTool("combination");
    onPane("Stick rules");
  }

  function previewHolds(samples:string[][]) {
    timeline.current = {samples,index:samples.length-1};
    setTryNote("");
    setTryRule(layer || undefined);
    setTrying("preview");
  }

  function run(edit: () => Abi3Source) {
    if (disabled) return false;
    try {
      stage(edit());
      setError("");
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      return false;
    }
  }

  function chooseLayer(id: string) {
    onScope(id);
    pickActivation(undefined);
    setRainbowOnPlate(false);
    setForm(undefined);
    setMode("edit");
    setError("");
  }

  function editAssignment(button: NativePhysicalButton, scope: string) {
    setInputView("assignment");
    setTrying(null);
    setRainbowOnPlate(false);
    chooseLayer(scope);
    setPicked(button);
    requestAnimationFrame(() => document.getElementById("abi3-selected-input")?.focus());
  }

  function trySelectedRule() {
    const {held,button,winning} = exampleWinningLayer(source,layer,buttons,input);
    const samples = held.length ? [[],held] : [[]];
    setTryNote(button ? (winning ? "Starting example · " + label + " wins on " + button :
      "No winning example found for " + button + ". Check which sublayer takes priority below.") : "");
    timeline.current = {samples,index:samples.length-1};
    setTryRule(layer);
    setTrying("explore");
  }

  function showCondition(id: string) {
    setConditionName(id);
    pickActivation(undefined);
    setError("");
    setMode("edit");
    setRuleView("conditions");
    onPane("Rules & conditions");
    requestAnimationFrame(() => {
      document.getElementById("abi3-condition-editor")?.focus();
    });
  }

  function submitLayer() {
    run(() => {
      if (form === "remove") {
        const updated = removeAbi3Layer(source, layer, cleanModifier);
        chooseLayer("");
        return updated;
      }
      const result = form === "rename" ? renameAbi3Layer(source, layer, name) : createAbi3Layer(source, name, layer,newLayerMode);
      chooseLayer(result.layer);
      if (form === "new") {setInputView("assignment");setMode("holds");}
      return result.source;
    });
  }

  function chooseButton(button: NativePhysicalButton) {
    if (activationPicker && activation) {
      if (button !== "MB1") run(() => toggleActivationButton(source,activation,activationPicker.key,button));
    } else if (mode !== "edit" && hold && button !== "MB1") {
      const key = mode === "holds" ? "buttons" : "blockedBy";
      const buttons = hold[key] ?? [];
      const current = buttons.includes(button) ? buttons.filter(item => item !== button) : [...buttons, button];
      run(() => editAbi3LayerHold(source, layer, {...hold, [key]:current}));
    } else {
      setPicked(button);
      setError("");
    }
  }

  function assignAsset(asset: string, revision?: ModifierRevision, done?: () => void) {
    if (!input) return;
    run(() => {
      let next = source;
      let symbol = asset;
      if (revision) {
        if (!availableReusableDesignRevisions([{revision}]).length) throw new Error("This reusable design was archived.");
        next = structuredClone(source);
        const points: Abi3Point[] = Array.from({length:9}, (_,index) => {
          const raw = revision.content.outputs_by_direction[String(index + 1) as keyof typeof revision.content.outputs_by_direction];
          if (!raw) throw new Error("Complete all nine directions in the saved design first.");
          return [raw.raw_x, raw.raw_y];
        });
        symbol = Object.keys(source.assets).find(name => abi3ModifierName(source, name) === revision.content.label &&
          JSON.stringify(source.assets[name]) === JSON.stringify(points)) ??
          newAbi3AssetSymbol(revision.content.label, Object.keys(next.assets));
        next.assets[symbol] = points;
      }
      const result = assignAbi3CoordinateRole(next, symbol, target, bundle.modifier);
      const updated = setAbi3VisualBundle(result.source, input, layer, {...bundle, modifier:result.role});
      done?.();
      return updated;
    });
  }

  const ruleProps = {source,plate,backends,disabled,realize,original:originalSource,update:run,projectId:project.project_id,
    labels:Object.fromEntries(source.groups.map(group=>[group.physical,abi3AssignmentLabel(group.base,backends,roleNames)]))};
  const replacementOrder = input && overrides.length > 1 && <details>
    <summary>Which sublayer wins on {input}?</summary>
    <p>The first active sublayer in this list wins on {input}.</p>
    <OverrideOrder rows={overrides} disabled={disabled} ruleName={ruleName} describe={describeAssignment}
      move={(name,direction) => run(() => moveAbi3Override(source,input,name,direction))} />
  </details>;

  return <section className="profile-controller abi3-visual-controller" aria-label="Controller authoring" data-input-view={pane === "Inputs" || undefined}>
    <WorkspaceSidebar><nav className="controller-categories" aria-label="Profile structure">
      <h2>Profile structure</h2>
      {categories.map(category => <button key={category} type="button" aria-pressed={pane === category} onClick={() => {
        pickActivation(undefined);
        setHoldEdit(undefined); onPane(category); setTrying(null); setRainbowOnPlate(false); setError(""); setMode("edit");
      }}>{category}</button>)}
    </nav></WorkspaceSidebar>
    {pane === "Inputs" && trying ? <section className="controller-object-list abi3-controller-secondary ide-test-layout" aria-label="Try holds on the button layout">
      <button type="button" onClick={() => setTrying(null)}>{inputView==="results" ? "Back to preview" : "Back to editing"}</button>
      <Abi3ScenarioInspector source={scenarioSource} plate={plate} backends={backends} timeline={timeline}
        startingNote={tryRule ? tryNote : undefined}
        condition={tryRule} {...(trying==="explore" && {
          projectId:project.project_id, editAssignment,
          showStickEffects:() => {setTrying(null); setPriorityView("sticks"); onPane("Priorities");}
        })} />
    </section> : pane === "Inputs" ? <GlyphProfileLighting settings={project.package_settings} plate={plate}
      updateSettings={updateLighting} selected={input ?? "LF1"} onSelect={chooseButton} onSelectLight={setPicked}
      expanded={lighting} onExpanded={value => {setLighting(value); if (!value) setRainbowOnPlate(false);}}
      rainbowOnPlate={rainbowOnPlate && mode === "edit" && !modifierToAssign && !activation}
      onRainbowOnPlateChange={value => {if (value) {setInputView("assignment");setMode("edit");pickActivation(undefined);} setRainbowOnPlate(value);}}
      disabled={disabled} renderLayout={(preview, lightingControls) => <>
      <section ref={trackLayoutSize} className="controller-object-list" aria-label="Inputs and their authored functions">
        <div className="controller-input-heading abi3-plate-toolbar"><h2>Button layout</h2>
          <div className="controller-layout-options">
            <label className="controller-check controller-plate-preference">
              <input type="checkbox" checked={showIds} onChange={event => setShowIds(event.target.checked)} />Show button IDs
            </label>
            <button type="button" onClick={()=>openHold()}>New stick rule</button>
            <button type="button" onClick={() => {setTryRule(undefined);setTrying("explore");}}>Try holds</button>
          </div></div>
        {modifierToAssign && <div className="controller-form-section" role="status">
          <strong>Assign {abi3ModifierName(source, modifierToAssign)}</strong>
          <p>Choose the button that will activate this modifier while held.</p>
          <p>Output · {stickNames[target]}</p>
          <button type="button" onClick={finishModifierAssignment}>Cancel assignment</button>
        </div>}
        <GlyphPlateInputs {...preview} plate={plate} showIds={showIds}
            selected={mode === "edit" && !activation ? input : undefined} labels={labels} faces={faces} descriptions={descriptions} activations={activationMarkers}
            conditional={hasConditionalBehavior}
            {...(activation && activationPicker ? {pressed:(button:NativePhysicalButton) =>
              activation[activationPicker.key].includes("original:" + button)} : mode !== "edit" && {pressed:(button: NativePhysicalButton) =>
              !!(mode === "holds" ? hold?.buttons : hold?.blockedBy)?.includes(button)})} />
        <div className="abi3-plate-key">
          {(layers.length > 0 || activationMarkers.size > 0) && <small>{activationMarkers.size > 0
            ? layer ? "Stripes show holds for this sublayer." : "Stripes mark holds that change other buttons or directions."
            : layer ? "This sublayer has no hold buttons yet." : "Choose a sublayer to see its hold buttons."}</small>}
          {picked && input && !activation && layers.length > 3 && <label className="controller-check">
            <input type="checkbox" disabled={disabled} checked={relatedOnly} onChange={event => {
              setRelatedOnly(event.target.checked);
              if (event.target.checked && layer && !relatedLayers.has(layer)) chooseLayer("");
            }}/>Related to {input} · {relatedLayers.size} of {layers.length}
          </label>}
        </div>
        <div className="controller-layout-picker">
          <fieldset className="abi3-layout-controls" disabled={disabled}>
            <legend>Layouts</legend>
            <div className="controller-layout-options abi3-layout-choices" role="group" aria-label="Button layouts">
              <button type="button" aria-pressed={!layer} onClick={() => chooseLayer("")}>Base</button>
              {layers.filter(row => !relatedOnly || activation || layers.length <= 3 || row.name === layer || relatedLayers.has(row.name)).map(row => <button key={row.name} type="button" aria-pressed={layer === row.name}
                style={{"--layer-accent":accent(row.name)} as CSSProperties}
                title={explainCondition("condition:" + row.name,true).text}
                onClick={() => chooseLayer(row.name)}>{ruleName(row.name)}</button>)}
            </div>
            <div className="controller-layout-options abi3-layout-management" role="group" aria-label="Manage layouts">
              <button type="button" aria-label={"New sublayer from " + label}
                onClick={() => {pickActivation(undefined);setNewLayerMode("inherit");setForm("new");setName("");}}>New sublayer</button>
              {layer && <>
                <button type="button" onClick={() => {setForm("rename");setName(abi3LayerName(layer));}}>Rename sublayer</button>
                <button className="ide-danger-quiet" type="button" onClick={() => {setForm("remove");setCleanModifier(false);}}>Remove sublayer</button>
              </>}
            </div>
            {removalUses && <div>
              <p>Remove {label}?</p>
              {!!removalUses.inputs.length && <p>Remove this layer’s assignments on {removalUses.inputs.join(", ")}.</p>}
              {unusedDesign && <label className="controller-check">
                <input type="checkbox" checked={cleanModifier} onChange={event=>setCleanModifier(event.target.checked)}/>
                Also remove {abi3ModifierName(source,unusedDesign)} from Design. Only this sublayer uses it.
              </label>}
              <Abi3RemovalDependencies uses={removalUses}
                showCondition={id => {setForm(undefined);showCondition(id);}}
                showAdvanced={() => {setForm(undefined);onPane("Advanced authoring");}} />
              <button type="button" disabled={!!(removalUses.conditions.length || removalUses.advanced.length)}
                onClick={submitLayer}>Confirm removal</button>
              <button type="button" onClick={() => setForm(undefined)}>Cancel</button>
            </div>}
            {(form === "new" || form === "rename") && <form onSubmit={event => {event.preventDefault();submitLayer();}}>
              <label>Layer name <input autoFocus value={name} onChange={event => setName(event.target.value)} /></label>
              {form === "new" && layer && <>
                <VisibleChoices label={"Start from " + label} value={newLayerMode} onChange={setNewLayerMode}
                  options={[["inherit","Require parent"],["copy","Independent copy"]]}/>
                <small>{newLayerMode === "inherit" ?
                  "Only active while " + label + " is active. Unchanged buttons follow the parent, including future edits." :
                  "Copy the current replacements once. Choose a separate hold without requiring " + label + "."}</small>
              </>}
              <button type="submit" disabled={!name.trim()}>{form === "new" ? "Create sublayer" : "Save layer name"}</button>
              <button type="button" onClick={() => setForm(undefined)}>Cancel</button>
            </form>}
          </fieldset>
        </div>
        <Abi3Capacity {...capacity} panel={capacityPanel} inspect={(button, layout) => {
          setRelatedOnly(false);
          editAssignment(button, layout);
        }}/>
        <details ref={combinationPanel} className="abi3-rule-details">
          <summary>Modifier combinations</summary>
          <p>Set an output for one or more modifiers, or choose when a modifier should step aside.</p>
          <VisibleChoices label="Combination output stick" value={combinationStick} options={stickChoices} onChange={setCombinationStick} />
          <Abi3ModifierCombinations previewProps={ruleProps} key={JSON.stringify([combinationStick,combinationRole])} source={source}
            stick={combinationStick} plate={plate} disabled={disabled} update={run} explain={explainCondition}
            initialRole={combinationRole} />
        </details>
      </section>
      <div className="abi3-input-sidebar">
      {activation && activationPicker ? <>
        <InlineActivation key={activation.name} source={source} activation={activation} picker={activationPicker} pick={pickActivation}
          run={run} explain={explainCondition} close={() => {pickActivation(undefined);setError("");}} disabled={disabled}/>
        {error && <p role="alert">{error}</p>}
      </> : <section ref={inspector} className="controller-inspector abi3-assignment-panel" aria-label="Selected physical input">
        <div className="abi3-assignment-title">
          <h2 id="abi3-selected-input" tabIndex={-1}>Input{input ? " · " + input : ""}</h2>
          <strong title={label}>{label}</strong>
        </div>
        {input === "MB1" ? <p>Menu button</p> : input && <>
          <div className="abi3-input-view">
            <VisibleChoices label="Input view" showLabel={false} value={inputView==="details" ? "rules" : inputView}
              onChange={view=>{setRainbowOnPlate(false);setMode("edit");setInputView(view);}}
              options={[["assignment","Assignment"],["rules","Edit rules"],["results","Preview holds"]]}/>
          </div>
          {inputView==="results" ? <>
            <Abi3InputPreviewTable mode="preview" input={input} source={source} rows={previews}
              held={combinationHolds ?? []} label={describeAssignment} replay={previewHolds}/>
            {!previews.length && <p>{disabled ? "Finish the current edit to preview holds." :
              "No example hold found for this sublayer. Use Try holds to test it manually."}</p>}
          </> : inputView==="rules" ? <>
            <Abi3InputPreviewTable mode="edit" input={input} source={source}
              rows={previews.filter(row=>row.sticks.length || row.assignments.length)}
              held={combinationHolds ?? []} label={describeAssignment} edit={editAssignment} editEffect={editStickRule}/>
            {!inputRules.length && !previews.some(row=>row.sticks.length || row.assignments.length) &&
              <p>No rules found for this button. Use Assignment to change what it sends.</p>}
            {inputRules.length>0 && <button type="button" onClick={()=>setInputView("details")}>Browse all rules for {input}</button>}
          </> : inputView==="details" ? <div className="abi3-held-behavior" key={JSON.stringify([input,layer])}>
            <button type="button" onClick={()=>setInputView("rules")}>Back to rule shortcuts</button>
            {inputRules.length===0 ? <p>No related rules for {input}.</p> :
              <Abi3InputRulesPanel source={source} input={input} rules={inputRules} explainCondition={explainCondition}
                labelAssignment={describeAssignment} edit={editAssignment} showCondition={showCondition}
                stickSettings={effect => effect !== selectedMap && effect.when === "original:" + input &&
                  <Abi3StickMapConditions source={source} effect={effect} update={run} disabled={disabled} />}
                editHold={openHold} openStickEffects={() => {setPriorityView("sticks");onPane("Priorities");}} openAdvanced={() => onPane("Advanced authoring")} />}
          </div> : <>
          <div className="abi3-assignment-status">
            <span title={disabledInLayer ? "This button sends nothing when this sublayer wins." : assignmentStatus}>
              {assignmentStatus}{soloHint && " · Alone → "+soloHint}
            </span>
            {!layer && !soloHint && <small>Changes apply locally</small>}
            {override && <button type="button" disabled={disabled} aria-label="Remove override and inherit"
              title={"Remove override and inherit · " + inherited}
              onClick={() => run(() => inheritAbi3Base(source, input, layer))}>Inherit</button>}
            {layer && !disabledInLayer && <button type="button" disabled={disabled} aria-label="Disable in this sublayer"
              title="Disable in this sublayer"
              onClick={() => run(() => setAbi3VisualBundle(source, input, layer, emptyAbi3Bundle()))}>Disable</button>}
          </div>
          <Abi3ActionTiles bundle={bundle} backends={backends} disabled={disabled} dpad={{
            assigned:dpadAssigned, disabled:customDpad, toggle:() => run(() => assignAbi3DpadHold(source,input)),
          }}
            set={value => run(() => setAbi3VisualBundle(source, input, layer, value))} />
          <fieldset disabled={disabled} className="controller-form-section abi3-held-modifier">
            <legend>While held</legend>
            {linkedModifier && <div className="abi3-linked-modifier">
              <div><strong>{linkedModifier.name} · Both sticks</strong>
                <small>{linkedModifier.effect.priority===0 && linkedModifier.partner.priority===0 ? "Highest priority hold rule" : "Hold rule"} · Uses no modifier slot</small>
                <small>Change the position in Design. Edit the hold to change which button activates it.</small>
              </div>
              <button type="button" onClick={()=>openHold(linkedModifier.effect)}>Edit hold</button>
            </div>}
            <VisibleChoices label={linkedModifier ? "Additional modifier for" : "Choose a modifier for"} value={target} options={stickChoices} onChange={stick => {
              setBrowseStick(stick);
              if (!bundle.modifier) setNewAssignmentStick(stick);
            }} />
            {canChooseStickMap && <label>Use modifier
              <select aria-label="Use modifier" value={changingStick ? "pending:stick" : activeDesign ? `design:${activeDesign.asset}` : bundle.modifier ?? ""} onChange={event => {
                const value = event.target.value;
                if (value.startsWith("design:")) assignAsset(value.slice(7));
                else run(() => setAbi3VisualBundle(source, input, layer, {...bundle, modifier:value || null}));
              }}>
                {changingStick && <option value="pending:stick" disabled>Choose a {stickNames[target].toLowerCase()} modifier</option>}
                <option value="">{changingStick ? "Remove current modifier" : linkedModifier ? "No additional modifier" : soloHint ? "No direct assignment" : "No modifier"}</option>
                {designOptions.filter(option => option.roles.length <= 1).map(({asset,roles}) => <option key={asset} disabled={full && !roles.length} value={`design:${asset}`}>{roles.length ? roleNames[roles[0]!] : abi3ModifierName(source, asset)}</option>)}
                {!!otherRoles.length && <optgroup label="Existing rules">
                  {otherRoles.map(role => <option key={role} value={role}>{roleOptionLabel(role)}</option>)}
                </optgroup>}
              </select>
            </label>}
            {full && <div className="abi3-assignment-warning">
              <small>All {assignmentLimit} slots used. You can still reuse a modifier.</small>
              <button type="button" onClick={() => {
                const panel = capacityPanel.current;
                if (!panel) return;
                panel.open = true;
                panel.querySelector<HTMLElement>(".abi3-slots-heading")?.focus();
              }}>Manage assignments</button>
            </div>}
            {!full && <Abi3NewModifier key={JSON.stringify([input,layer,target])} source={source} target={target}
              submit={"Create and assign to "+input} create={(next,asset)=>run(()=>{
                const result = assignAbi3CoordinateRole(next,asset,target);
                return setAbi3VisualBundle(result.source,input,layer,{...bundle,modifier:result.role});
              })} />}
            {changingStick && bundle.modifier && <small role="status">
              {input} still uses <strong>{roleNames[bundle.modifier]}</strong> on the {stickNames[assignedStick].toLowerCase()} until you choose a replacement.
            </small>}
            {modifierToAssign && <button type="button" disabled={!picked || !source.assets[modifierToAssign]}
              onClick={() => assignAsset(modifierToAssign, undefined, finishModifierAssignment)}>Assign {abi3ModifierName(source, modifierToAssign)} to {input}</button>}
          </fieldset>
          {bundle.modifier && <div className="ide-actions abi3-assignment-tools">
            <button type="button" disabled={disabled} onClick={() => {
              setCombinationRole(bundle.modifier ?? undefined);
              setCombinationStick(assignedStick ?? target);
              if (combinationPanel.current) {
                combinationPanel.current.open = true;
                combinationPanel.current.querySelector("summary")?.focus();
              }
            }} aria-label={"Edit combinations for " + roleNames[bundle.modifier]}>Edit combinations</button>
            {!changingStick && assignedDesign && !full && (!!sharedWith.length || !selectedMap || selectedMap.when !== "true") && <button type="button" disabled={disabled} onClick={()=>run(()=>{
              const design = assignedDesign.asset;
              const result = assignAbi3CoordinateRole(source,design,target,null,true);
              return setAbi3VisualBundle(result.source,input,layer,{...bundle,modifier:result.role});
            })} title="Keep the coordinates but start with separate rules and combinations. Uses one assignment slot." aria-label="Use coordinates only · separate rules">Separate rules</button>}
          </div>}
          {!changingStick && !!sharedWith.length && <small className="abi3-inherited-summary">Shares rules and combinations with {sharedWith.join(", ")}.</small>}
          {customTriggers.length > 0 && <p>Custom rules in Advanced authoring control the GameCube analog press for {customTriggers.join(" and ")}.</p>}
          {override && <small className="abi3-inherited-summary">Inherited assignment · {inherited}</small>}
          {disabledInLayer && <small className="abi3-inherited-summary">This button sends nothing when this sublayer wins.</small>}
          {soloStickOutputs.length > 0 && <section className="controller-form-section" aria-label="Stick output when held alone">
            <h3>Stick output when held alone</h3>
            {bundle.directions.length === 0 && <p>No stick directions assigned. The profile’s rules produce this output.</p>}
            <dl className="inspection-facts">
              {soloStickOutputs.map(({ stick, winner }) => (
                <div key={stick}>
                  <dt>{stickNames[stick]}</dt>
                  <dd>
                    <strong>Raw offset X {winner.miniscreen[0]}, Y {winner.miniscreen[1]}</strong>
                    <div>{abi3ModifierName(source, winner.asset)}{winner.slot === 5 ? " · Neutral slot (5)" : winner.slot === null ? " · Fixed position" : " · Slot " + winner.slot}</div>
                  </dd>
                </div>
              ))}
            </dl>
          </section>}
          {selectedMap && source.assets[selectedMap.asset]?.length === 9 && <details>
            <summary>Use another stick’s X or Y</summary>
            <fieldset disabled={disabled} className="controller-form-section">
              <p>These directions select a coordinate after SOCD for every button using this {stickNames[selectedMap.target].toLowerCase()} assignment.</p>
              <VisibleChoices label="Horizontal input" value={selectedMap.xSource}
                options={Object.entries(horizontalSources) as [Abi3Effect["xSource"],string][]} onChange={xSource => {
                run(() => ({...source, effects:source.effects.map(effect => effect === selectedMap ? {...effect, xSource} : effect)}));
              }} />
              <VisibleChoices label="Vertical input" value={selectedMap.ySource}
                options={Object.entries(verticalSources) as [Abi3Effect["ySource"],string][]} onChange={ySource => {
                run(() => ({...source, effects:source.effects.map(effect => effect === selectedMap ? {...effect, ySource} : effect)}));
              }} />
            </fieldset>
          </details>}
          {selectedMap && <Abi3StickMapConditions source={source} effect={selectedMap} update={run} disabled={disabled} chooseCondition />}
          {stickOrder.length > 0 && <details>
            <summary>Which stick effect wins?</summary>
            <p>Each stick uses the first active effect in the list.</p>
            {stickOrder.map(({target,order,related}) => <section key={target} className="controller-form-section" aria-label={`${stickNames[target]} effect order`}>
              <h3>{stickNames[target]}</h3>
              <div className="inspection-scroll"><table className="abi3-effect-priorities"><thead><tr><th>#</th><th>Output and condition</th><th>Move</th></tr></thead><tbody>{order.map((effect,index) => {
                const rule = readHoldRule(source,effect);
                const name = rule ? holdOutput(source,rule) : effect === dpadHold?.effect ? "Center left stick for D-pad" : abi3ModifierName(source, effect.asset);
                const condition = rule ? holdText(rule) : effect.when === "true" ? effect.modifiers.map(role => roleNames[role]).join(" + ") : explainCondition(effect.when).text;
                return <tr key={`${effect.asset}:${effect.priority}`} data-related={related.includes(effect)}>
                  <td>{index+1}</td><td>
                  {related.includes(effect) ? <strong>{name}</strong> : name}
                  {condition && condition !== name && <small>{condition}</small>}</td><td>
                  <button type="button" disabled={disabled || index === 0} aria-label={`Move ${name} rule ${index + 1} earlier`}
                    onClick={() => run(() => moveAbi3StickEffect(source,target,effect.priority,order[index - 1]!.priority))}>↑</button>
                  <button type="button" disabled={disabled || index + 1 === order.length} aria-label={`Move ${name} rule ${index + 1} later`}
                    onClick={() => run(() => moveAbi3StickEffect(source,target,effect.priority,order[index + 1]!.priority))}>↓</button>
                </td></tr>;
              })}</tbody></table></div>
            </section>)}
          </details>}
          {(["leftStick","rightStick"] as const).some(stick =>
            !hasDirectionalMap(stick) && bundle.directions.some(direction => direction.startsWith(stick))) &&
            <p>These directions enter SOCD. Set a directional default under <button type="button" onClick={() => {setPriorityView("sticks");onPane("Priorities");}}>Priorities</button> to produce stick movement.</p>}
          {revisions.length > 0 && <details>
            <summary>Use a saved modifier design</summary>
            <fieldset disabled={disabled}>
              <label>Saved reusable modifier
                <select aria-label="Saved reusable modifier" value="" onChange={event => {
                  const key = event.target.value;
                  const revision = revisions.find(row => reusableRevisionKey(row) === key);
                  if (revision) assignAsset("", revision);
                }}>
                  <option value="">Choose a saved design</option>
                  {revisions.map(revision => <option key={reusableRevisionKey(revision)} value={reusableRevisionKey(revision)}>{revision.content.label}</option>)}
                </select>
              </label>
              <button type="button" onClick={onDesign}>Open Design</button>
            </fieldset>
          </details>}
          {unblockedDpad && input === unblockedDpad.button && <div className="abi3-dpad-exception">
            <p>{explainCondition(source.gates.dpad).text}</p>
            <button type="button" disabled={disabled} onClick={() => run(() => unblockedDpad.source)}>
              Use {input} alone for D-pad
            </button>
          </div>}
          {customDpad && (dpadAssigned || !dpadInputs.size) && <details className="abi3-rule-details">
            <summary>D-pad routing condition</summary>
            <Abi3ConditionDetails condition={explainCondition(source.gates.dpad)} />
            {visibleConditions.some(row => "condition:" + row.name === source.gates.dpad) && <button type="button" onClick={() => showCondition(source.gates.dpad.slice(10))}>
              Edit D-pad condition
            </button>}
            <button type="button" onClick={() => {
              onPane("Advanced authoring");
              requestAnimationFrame(() => {
                const panel = document.getElementById("abi3-dpad-rules");
                if (panel instanceof HTMLDetailsElement) {
                  panel.open = true;
                  panel.querySelector("summary")?.focus();
                }
              });
            }}>Open D-pad rules</button>
          </details>}
          {replacementOrder}
          </>}
        </>}
        {error && <p role="alert">{error}</p>}
      </section>}
      <div className="controller-inspector abi3-lighting-panel">{lightingControls}</div>
      </div>
        <WorkspaceSidebar>
          {selectedLayer && <fieldset disabled={disabled} className="abi3-layer-summary" role="region" aria-label="Selected sublayer activation"
              style={{"--layer-accent":accent(layer)} as CSSProperties}>
              <h3>{label}</h3>
              <div className="controller-layout-options abi3-layer-summary-actions">
                <button type="button" aria-pressed={!!activation} onClick={() => {
                  setMode("edit");setForm(undefined);setRainbowOnPlate(false);
                  pickActivation(activation ? undefined : {key:"all"});
                  if (!activation) requestAnimationFrame(() => document.getElementById("abi3-inline-activation")?.focus());
                }}>Edit activation here</button>
              </div>
              <dl className="abi3-layer-facts">
                {hold ? <>
                  {hold.parent && <div><dt>Requires sublayer</dt><dd>{ruleName(hold.parent)}</dd></div>}
                  <div className="abi3-hold-row" data-editing={mode === "holds" || undefined}>
                    <dt>Hold together</dt><dd>
                      <LayoutButtons inputs={hold.buttons} joiner="+" empty="No hold assigned" />
                      <button type="button" aria-pressed={mode === "holds"} onClick={() => {
                        setInputView("assignment");pickActivation(undefined);setRainbowOnPlate(false); setMode(mode === "holds" ? "edit" : "holds");
                      }}>{mode === "holds" ? "Done choosing hold buttons" : "Edit holds"}</button>
                    </dd>
                  </div>
                  <div data-editing={mode === "blockers" || undefined}>
                    <dt>Blocked by</dt><dd>
                      <LayoutButtons inputs={hold.blockedBy ?? []} joiner="or" />
                      <button type="button" aria-pressed={mode === "blockers"} onClick={() => {
                        setInputView("assignment");pickActivation(undefined);setRainbowOnPlate(false); setMode(mode === "blockers" ? "edit" : "blockers");
                      }}>{mode === "blockers" ? "Done choosing blocker buttons" : "Edit blockers"}</button>
                    </dd>
                  </div>
                </> : selectedClauses.length ?
                  selectedClauses.map(([heading,signals,joiner]) =>
                    <div key={heading}><dt>{heading}</dt><dd>{signals.map(conditionTerm).join(joiner)}</dd></div>) :
                  <div><dt>Activation</dt><dd>Always active</dd></div>}
                <div><dt>Replaces</dt><dd><LayoutButtons inputs={members(layer)} empty="No button replacements" /></dd></div>
              </dl>
              {layerUses && mode !== "edit" && !!(layerUses.conditions.length || layerUses.advanced.length) &&
                <p className="abi3-layer-dependencies">These holds also control {[
                  ...layerUses.conditions.map(row => ruleName(row.id)), ...layerUses.advanced,
                ].join(", ")}.</p>}
              {mode !== "edit" && <p className="abi3-layout-edit-status" role="status">{mode === "holds"
                ? "Select the buttons to hold together. You can also add alternatives and conditions here."
                : "Select buttons on the layout that should block this sublayer."}</p>}
              <div className="controller-layout-options abi3-layer-summary-actions">
                <button type="button" onClick={trySelectedRule}>Try this rule with other holds</button>
                {visibleConditions.some(row => row.name === layer) &&
                  <button type="button" onClick={() => showCondition(layer)}>Edit in Conditions</button>}
              </div>
            </fieldset>}
        </WorkspaceSidebar>
    </>} /> : <section className="controller-object-list abi3-controller-secondary" aria-label={pane}>
      <h2>{pane}</h2>
      {disabled && pane==="Stick rules" && <p role="status">Finish the current edit or fix the source in Advanced authoring before editing rules.</p>}
      {pane === "Stick rules" && !disabled && <>
        <div className="gameplay-switch">
          <VisibleChoices label="What do you want to do?" showLabel={false} value={tool}
            options={[["hold","Set stick output while held"],["exception","Change a button while holding others"],["mixed","Combine both sticks"],["combination","Combine modifiers"]]}
            onChange={value=>{setRuleToEdit(undefined);setHoldEdit(undefined);setTool(value);}}/>
        </div>
        {tool==="hold" && <Abi3HoldRules props={ruleProps} initial={holdEdit}/>}
        {tool==="exception" && <Abi3StickRules props={ruleProps} initial="rightStick"
          openLayer={(id,key)=>{onPane("Inputs");editAssignment(key as NativePhysicalButton,id);}}/>}
        {tool==="mixed" && <Abi3MixedStick props={ruleProps}/>}
        {tool==="combination" && <>
          <VisibleChoices label="Combination output stick" value={combinationStick} options={stickChoices} onChange={setCombinationStick}/>
          <Abi3ModifierCombinations previewProps={ruleProps} key={combinationStick + ruleToEdit?.priority} initialEffect={ruleToEdit?.target === combinationStick ? ruleToEdit : undefined} source={source} stick={combinationStick} plate={plate}
            disabled={disabled} update={run} explain={explainCondition} initialRole={undefined}/>
        </>}
      </>}
      {pane === "Opposite directions (SOCD)" && <div className="controller-axis-settings">
        {ABI3_AXES.map((axis, index) => {
          const labels = { neutral: "Neutral", preferNegative: index % 2 ? "Down wins" : "Left wins",
            preferPositive: index % 2 ? "Up wins" : "Right wins", last: "Second input priority (2IP)",
            lastNoReactivation: "Second input priority without reactivation" };
          const current = source.axisPolicies[axis];
          return <div key={axis}>
            <VisibleChoices label={abi3StickAxisNames[axis]} disabled={disabled} value={current}
              options={stickPolicies.map(policy => [policy,labels[policy]])}
              onChange={policy => run(() => ({...source, axisPolicies: {...source.axisPolicies, [axis]: policy}}))} />
            {current === "off" && <small>Current policy is Off.</small>}
          </div>;
        })}
        <p>With 2IP, the second direction wins. Releasing it restores the first direction if it is still held. Pressing both at the same time gives neutral.</p>
      </div>}
      {pane === "Rules & conditions" && <>
        <div className="gameplay-switch">
          <VisibleChoices label="Manage rules" showLabel={false} value={ruleView} onChange={setRuleView}
            options={[["layers","Sublayers"],["conditions","Reusable conditions"],["test","Test these rules"]]}/>
        </div>
        {ruleView==="layers" && <>
        <div className="controller-layout-options">
          <button type="button" onClick={() => {chooseLayer(""); onPane("Inputs"); setForm("new"); setName("");}}>Create a sublayer in Inputs</button>
          {priorityGroup && <button type="button" onClick={()=>{setPriorityView("layers");onPane("Priorities");}}>Set sublayer priorities</button>}
        </div>
        {layers.length ? <div className="abi3-rule-scroll"><table className="abi3-rule-table abi3-sublayer-rules" aria-label="Sublayer rules">
          <thead><tr><th scope="col">Sublayer</th><th scope="col">What activates it</th><th scope="col">Buttons it replaces</th><th scope="col">Edit</th></tr></thead>
          <tbody>{layers.map(row => {
            const rule = abi3LayerHold(source,row.name);
            const holdText = rule?.buttons.length ? "Hold " + rule.buttons.join(" + ") : "No hold assigned";
            const clauses = activationClauses(abi3ConditionTerms(source,row));
            return <tr key={row.name}><th scope="row">{ruleName(row.name)}</th>
              <td>{rule ? holdText : clauses.every(([,signals]) => !signals.length) ? "Always active" :
                <dl className="abi3-activation-clauses">{clauses.map(([heading,signals,joiner]) => signals.length > 0 &&
                  <div key={heading}><dt>{heading}</dt><dd>{signals.map(conditionTerm).join(joiner)}</dd></div>)}</dl>}
                {rule?.parent && <small className="abi3-rule-note">While {ruleName(rule.parent)} is active</small>}
                {!!rule?.blockedBy?.length && <small className="abi3-rule-note">Blocked while holding {rule.blockedBy.join(" or ")}</small>}
              </td>
              <td>{members(row.name).join(", ") || "None yet"}</td><td><div className="controller-layout-options">
                <button type="button" disabled={disabled} onClick={() => {
                  if (!rule) {showCondition(row.name); return;}
                  chooseLayer(row.name);
                  setRainbowOnPlate(false);
                  setMode("holds");
                  onPane("Inputs");
                }} aria-label={(rule ? "Edit holds for " : "Edit activation for ") + ruleName(row.name)}>{rule ? "Edit holds" : "Edit activation"}</button>
                <button type="button" onClick={() => {chooseLayer(row.name); onPane("Inputs");}}
                  aria-label={"Edit layout for " + ruleName(row.name)}>Edit layout</button>
              </div></td></tr>;
          })}</tbody></table></div> : <p>A sublayer changes button assignments during a hold. For a stick output alone, open <button type="button" onClick={()=>openHold()}>Create a stick rule</button>.</p>}
        </>}
        {ruleView==="conditions" &&
          <Abi3ConditionsEditor source={source} current={selectedCondition} select={setConditionName} plate={plate}
            labels={Object.fromEntries(source.groups.map(group => [group.physical,abi3AssignmentLabel(group.base,backends,roleNames)]))}
            openInput={id => {onPane("Inputs"); editAssignment(id as NativePhysicalButton, layers.some(row => row.name === selectedCondition?.name) ? selectedCondition!.name : "");}}
            showAdvanced={() => onPane("Advanced authoring")}
            explain={explainCondition} run={run} disabled={disabled} />}
        {ruleView==="test" && <Abi3ScenarioInspector source={scenarioSource} plate={plate} backends={backends} condition={selectedCondition?.name} />}
      </>}
      {pane === "Priorities" && <>
        <div className="gameplay-switch"><VisibleChoices label="Priority type" showLabel={false} options={[["sticks","Stick outputs"],["layers","Sublayers"]]}
          value={priorityView} onChange={setPriorityView}/></div>
        {priorityView==="layers" ? <>
        {priorityGroup ? <section className="controller-form-section" aria-label="Priority on shared buttons">
          <h3>Which sublayer wins?</h3>
          <p>When two sublayers are active, the first one listed for that button wins.</p>
          <ChoiceIndex label="Buttons with competing sublayers" value={priorityGroup.physical}
            select={setPriorityButton} items={sharedButtons.map(group=>({id:group.physical,name:group.physical+" · "+group.overrides.length+" sublayers"}))}/>
          <OverrideOrder rows={abi3OrderedOverrides(source,priorityGroup.physical)} disabled={disabled} ruleName={ruleName} describe={describeAssignment}
            move={(name,direction) => run(() => moveAbi3Override(source,priorityGroup.physical,name,direction))} />
        </section> : <p>No button has competing sublayers.</p>}
        </> : <Abi3StickEffects editRule={openHold} editModifier={editStickRule} source={source} disabled={disabled} update={run}
        explainCondition={explainCondition} editInput={(button,scope) => {onPane("Inputs"); editAssignment(button,scope);}}
        onInputs={() => onPane("Inputs")} onDesign={onDesign} onAdvanced={() => {
          onPane("Advanced authoring");
          requestAnimationFrame(() => {
            const panel = document.getElementById("abi3-native-stick-effects");
            if (panel instanceof HTMLDetailsElement) {
              panel.open = true;
              panel.querySelector("summary")?.focus();
            }
          });
        }} />}
      </>}
      {pane === "Output settings" && <Abi3OutputSettings source={originalSource} gameCube={backends.includes(3)}
        disabled={disabled} update={stageOutputs} />}
      {pane === "Advanced authoring" && <>{advanced}</>}
      {error && <p role="alert">{error}</p>}
    </section>}
  </section>;
}
