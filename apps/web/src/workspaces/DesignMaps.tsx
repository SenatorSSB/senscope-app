import { shieldContext, type ShieldData } from "../dataset/shieldDesignerDataset";
import { acceptsTapJump, forTapJump } from "./designTapJump";
import { shieldPriority, shieldRegionLabels } from "./gameplayGoalOptions";
import type { GoalAlternative } from "./designGoalOverlap";
import {
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { IndexedDataset } from "@senscope/dataset";
import { createSingleSlotHardConstraintMatcher } from "@senscope/solver";
import type {
  DirectionKey,
  EffectiveOutput,
  Profile,
  RawCoord,
  RightStickSetting,
} from "@senscope/domain";
import {
  buildViewerOverlayData,
  deriveSelectedDetail,
  deriveEffectiveSpaceBounds,
  EffectiveOutputCanvas,
  effectiveCanvasSize,
  effectiveOutputToCanvasPoint,
  prepareEffectivePlotRender,
  prepareRawMapRender,
  RawCoordinateCanvas,
  rawCanvasSize,
  type ViewerSelection,
  type EffectivePlotRender,
  type RawOverlayMarker,
} from "../viewer";

import { designMapChoices, hasGoalEvidence, standingNeutralSource, type DesignerGoal } from "./designerGoals";
import { DesignTaxonomyPicker, type DesignChoice } from "./DesignTaxonomyPicker";
import { offsetText, stickCenter } from "./designDirections";
import { formatNumericValue, rightNumericValue } from "./NumericDesignGoal";
import { rawCoordToCanvasPixel } from "../viewer/transforms";
import { listSourceBackedInclusionPresetSources } from "../solver/targetRequirementPresets";
import { NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID } from "../realization/requirementSemanticSourceRegistry";
import { prepareRawSemanticOverlayRender } from "../viewer/prepare";
import { buildGoalZones, designColorCss, mixedOutputColor, projectDesignColors } from "./designMapColors";
import { aerialDesignScope, type AerialDesignSource } from "../dataset/aerialDesignerDataset";
import { resolveRightStickMap, rightStickMapBackground } from "./rightStickDesignMaps";
import type { RightStickDesignData } from "./rightStickDesignData";
import type { RightStickMatchGoal } from "./rightStickDesignGoals";

// An unfinished category is local to the current set of maps. Reopen
// the active layer when a goal or game setting changes that set.
function ColorMapPicker({ choices, layer, setMapId }: {
  choices: DesignChoice[];
  layer: string;
  setMapId: DesignMapView["setMapId"];
}) {
  const [browsing, setBrowsing] = useState(false);
  return <DesignTaxonomyPicker choices={choices} label="Color map" value={browsing ? "" : layer}
    onChange={choice => {
      setBrowsing(!choice);
      if (choice) setMapId(choice);
    }} />;
}

function mapTitle(choice: DesignChoice | undefined) {
  return choice && [...new Set([...choice.path, choice.label])].join(" · ");
}

export function rawText(raw: RawCoord) {
  return `(${raw.raw_x}, ${raw.raw_y})`;
}

export function effectiveText(dataset: IndexedDataset, raw: RawCoord) {
  const id = dataset.getOutputIdForRawCoord(raw);
  const output = id === undefined ? undefined : dataset.getEffectiveOutput(id);
  return output
    ? `(${output.effective_x}, ${output.effective_y})`
    : "unavailable";
}

type EffectiveReadout = { x: number; y: number; angle: number | null | undefined; magnitude: number | null | undefined };

export function leftEffectiveReadout(dataset: IndexedDataset, outputId: string | undefined): EffectiveReadout | undefined {
  if (outputId === undefined) return undefined;
  const output = dataset.getEffectiveOutput(outputId);
  if (!output) return undefined;
  return {
    x: output.effective_x,
    y: output.effective_y,
    angle: dataset.getScalarMetric(outputId, "angle_from_horizontal_deg")?.value,
    magnitude: dataset.getScalarMetric(outputId, "capped_l2_output_magnitude")?.value,
  };
}

function rightEffectiveReadout(effective: { x: number; y: number } | undefined): EffectiveReadout | undefined {
  if (!effective) return undefined;
  const {x, y} = effective;
  return {
    x, y,
    angle: rightNumericValue({metric: "angle"}, x, y),
    magnitude: rightNumericValue({metric: "magnitude"}, x, y),
  };
}

export function EffectiveAngleMagnitude({effective}: {effective: EffectiveReadout | undefined}) {
  return <>
    <small className="design-scalar-readout">Angle <span>{effective?.angle == null ? "—" : formatNumericValue({metric: "angle"}, effective.angle)}</span></small>
    <small className="design-scalar-readout">Magnitude <span>{effective?.magnitude == null ? "—" : formatNumericValue({metric: "magnitude"}, effective.magnitude)}</span></small>
  </>;
}

const shieldPalette = [
  [159, 170, 183, 255],
  [53, 119, 204, 255],
  [240, 176, 63, 255],
  [129, 78, 177, 255],
] as const;

function ShieldReadout({shield, id}: {shield: ShieldData; id: string | undefined}) {
  return <small className="design-shield-readout">{id ? shieldRegionLabels[shield.regionIndex(id)] : "—"}</small>;
}

function CoordinateReadout({label, raw, effective, emptyOffset = "—", children}: {
  children?: ReactNode;
  label: string;
  raw: RawCoord | undefined;
  effective: EffectiveReadout | undefined;
  emptyOffset?: string;
}) {
  return <div role="group" aria-label={label}>
    <strong>{label}</strong>
    <span>{raw ? offsetText(raw) : emptyOffset}</span>
    <small>Raw {raw ? rawText(raw) : "—"}</small>
    <small className="design-effective-coordinates">Effective {effective ? `(${effective.x}, ${effective.y})` : "—"}</small>
    <EffectiveAngleMagnitude effective={effective} />
    {children}
  </div>;
}

type MapSizeProps = {mapSize: number; onMapSizeChange: (value: number) => void};

function MapSize({mapSize, onMapSizeChange}: MapSizeProps) {
  return <label className="design-map-size">
    <span>Map size</span>
    <input type="range" min={80} max={180} step={5} value={mapSize} aria-label="Map size"
      aria-valuetext={`${mapSize}%`} onChange={event => onMapSizeChange(event.target.valueAsNumber)} />
    <output aria-hidden="true">{mapSize}%</output>
  </label>;
}

function directionKeyDelta(event: KeyboardEvent<HTMLDivElement>) {
  if (event.target !== event.currentTarget ||
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return undefined;
  event.preventDefault();
  return {
    x:Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft"),
    y:Number(event.key === "ArrowUp") - Number(event.key === "ArrowDown"),
  };
}

function moveRaw(origin: RawCoord, x: number, y: number): RawCoord {
  return {
    raw_x: Math.max(0, Math.min(255, origin.raw_x + x)),
    raw_y: Math.max(0, Math.min(255, origin.raw_y + y)),
  };
}

function moveEffective(plot: EffectivePlotRender, outputId: string | undefined, delta: {x: number; y: number}) {
  const current = plot.points.find(point => point.outputId === outputId) ?? plot.points[0];
  if (!current) return undefined;
  let nearest: string | undefined;
  let distance = Infinity;
  for (const point of plot.points) {
    const x = point.effectiveX - current.effectiveX;
    const y = point.effectiveY - current.effectiveY;
    if (x * delta.x + y * delta.y <= 0) continue;
    const square = x * x + y * y;
    if (square < distance) {
      nearest = point.outputId;
      distance = square;
    }
  }
  return nearest;
}

const rawStickMap = (() => {
  const pixels = new Uint8ClampedArray(rawCanvasSize * rawCanvasSize * 4);
  for (let offset = 0; offset < pixels.length; offset += 4) pixels.set(rightStickMapBackground,offset);
  return {width:rawCanvasSize,height:rawCanvasSize,pixels};
})();

const rightStickSettings = [
  ["C_STICK_TILT", "Tilt"], ["C_STICK_SMASH", "Smash"], ["C_STICK_SPECIAL", "Special"],
] as const;
export type DesignMapView = {
  mapId: string | undefined;
  setMapId: (id: string | undefined) => void;
  showEffective: boolean;
  setShowEffective: (show: boolean) => void;
};

export type RightStickDesignSelection = DesignMapView & {
  setting: RightStickSetting;
  setSetting: (setting: RightStickSetting) => void;
};

type AlternativeMapProps = {
  alternative: GoalAlternative | undefined;
  onEndAlternative: () => void;
};

function AlternativeMapNotice({ alternative, onEndAlternative }: AlternativeMapProps) {
  return alternative && <div className="design-map-context" role="status">
    Previewing {alternative.kept.join(" + ")} · {alternative.count.toLocaleString()} matching offsets
    {" "}<button type="button" onClick={onEndAlternative}>Return to previous map</button>
  </div>;
}

export function RightStickDesignMaps({previewStickControls, assigned, defaultCenter, preview, previewOutputId, mapSize, onMapSizeChange, onManual, onOutput, hasRanking,
  setting, setSetting, tapJump, mapId, setMapId, showEffective, setShowEffective, data, goals, pins, alternative, onEndAlternative}: AlternativeMapProps & MapSizeProps & RightStickDesignSelection & {
  tapJump: boolean;
  previewStickControls?: ReactNode;
  assigned: RawCoord | undefined;
  defaultCenter: boolean;
  preview: RawCoord | undefined;
  previewOutputId: string | undefined;
  onManual: (raw: RawCoord) => void;
  onOutput: (id: string) => void;
  data: RightStickDesignData;
  goals: readonly RightStickMatchGoal[];
  hasRanking: boolean;
  pins: readonly RawCoord[];
}) {
  const {conversion, projections, gameplay, geometry, maps, outputs, rawToEffective} = data;
  const [hover, setHover] = useState<ViewerSelection>();
  const allChoices = useMemo(() => [
    ...(goals.length ? [
      {id:"together", path:["Selected goals"], label:"Selected goals together"},
      ...goals.map(({choice,displayLabel}) => ({...choice, path:["Selected goals"], label:displayLabel})),
    ] : []),
    ...maps.map(map => map.choice),
  ], [goals, maps]);
  const choices = allChoices.filter(choice => acceptsTapJump(choice, tapJump));
  const layer = alternative ? "alternative" : forTapJump(allChoices, mapId, tapJump)?.id ?? choices[0]?.id;
  const selectedMap = maps.find(map => map.choice.id === layer);
  const shown = useMemo(() => layer === "together" ? goals : goals.filter(goal => goal.choice.id === layer), [goals, layer]);
  const colors = useMemo(() => selectedMap && outputs ? resolveRightStickMap(selectedMap, outputs.map(output => output.outputId)) : undefined, [selectedMap, outputs]);
  const goalZones = useMemo(() => alternative && rawToEffective
    ? buildGoalZones({rawToEffective}, rawStickMap, [{label: alternative.kept.join(" + "), matches: alternative.matches}])
    : shown.length && rawToEffective ? buildGoalZones({rawToEffective}, rawStickMap, shown.map(goal => ({
    label: goal.displayLabel,
    matches: raw => {
      const {canvas_x, canvas_y} = rawCoordToCanvasPixel(raw);
      return goal.matches(rawToEffective[canvas_y * rawCanvasSize + canvas_x]!.output_id);
    },
  }))) : undefined, [alternative, rawToEffective, shown]);
  const rawMap = useMemo(() => {
    if (goalZones) return goalZones.rawMap;
    if (!colors || !rawToEffective) return rawStickMap;
    const pixels = new Uint8ClampedArray(rawStickMap.pixels.length);
    rawToEffective.forEach(({output_id}, cell) => pixels.set(colors.points.get(output_id)!.color, 4 * cell));
    return {...rawStickMap, pixels};
  }, [colors, goalZones, rawToEffective]);
  const basePlot = useMemo((): EffectivePlotRender | undefined => {
    if (!outputs) return undefined;
    const bounds = deriveEffectiveSpaceBounds(outputs);
    return {width:effectiveCanvasSize, height:effectiveCanvasSize, bounds, points:outputs.map(output => {
      const position = effectiveOutputToCanvasPoint(output, bounds, effectiveCanvasSize, effectiveCanvasSize);
      return {outputId:output.outputId, effectiveX:output.effective_x, effectiveY:output.effective_y,
        rawSourceCount:output.rawSourceCount, canvasX:position.x,canvasY:position.y,color:colors?.points.get(output.outputId)?.color ?? [92,78,162,255]};
    })};
  }, [colors, outputs]);
  const projectedGoals = useMemo(() => showEffective && goalZones && rawToEffective && basePlot
    ? projectDesignColors({rawToEffective}, basePlot, rawMap, undefined, (_raw, cell) => goalZones.keys[cell])
    : undefined, [basePlot, goalZones, rawMap, rawToEffective, showEffective]);
  const plot = projectedGoals?.plot ?? basePlot;
  const overlays = useMemo(() => ({rawMarkers: pins.map((raw): RawOverlayMarker => {
    const {canvas_x,canvas_y} = rawCoordToCanvasPixel(raw);
    return {id:rawText(raw),label:"",description:"Comparison pin",rawCoord:raw,outputId:undefined,
      layer:"feasibleCandidate",tone:"candidate",priority:20,canvasX:canvas_x + 0.5,canvasY:canvas_y + 0.5};
  }), effectiveMarkers:[]}), [pins]);
  const point = preview ?? assigned;
  const active = preview ?? (defaultCenter ? undefined : assigned);
  const hoveredRaw = hover?.kind === "raw" ? hover.rawCoord : undefined;
  const hoveredConversion = hoveredRaw && geometry?.lookup(setting, hoveredRaw);
  const hoveredOutput = hover?.kind === "effective" ? hover.outputId : hoveredConversion?.outputId;
  const hoveredEffective = hover?.kind === "effective"
    ? outputs?.find(output => output.outputId === hover.outputId)?.effective : hoveredConversion?.effective;
  const selectedOutput = hoveredOutput ?? previewOutputId ?? (active && geometry?.lookup(setting, active).outputId);
  const pointOutput = previewOutputId ?? (point && geometry?.lookup(setting, point).outputId);
  const inspectedOutput = hoveredOutput ?? pointOutput;
  const selectedOutcome = pointOutput ? colors?.points.get(pointOutput) : undefined;
  const outcome = hoveredOutput ? colors?.points.get(hoveredOutput) : selectedOutcome;
  function readOutput(raw: RawCoord | undefined) {
    return rightEffectiveReadout(raw && geometry?.lookup(setting, raw).effective);
  }
  const inspectedPreview = previewOutputId && outputs?.find(output => output.outputId === previewOutputId)?.effective;
  return <div className="design-maps">
    <div className="design-map-stage" data-comparison={showEffective && !!plot || undefined}>
      <div className="design-map-figure">
        <AlternativeMapNotice alternative={alternative} onEndAlternative={onEndAlternative} />
        {colors &&
          <section className="design-outcome-legend" key={selectedMap?.choice.id}>
            <strong className="design-map-title">{mapTitle(choices.find(choice => choice.id === layer)) ?? "Zone colors"}</strong>
            <ul className="design-legend-colors" tabIndex={0} aria-label="Map legend">{[...colors.legend].map(([label, color]) => <li key={label}>
              <span className="design-zone-swatch" style={{background: designColorCss(color)}} aria-hidden="true" />{label}
            </li>)}</ul>
          </section>}
        {goalZones && <section className="design-outcome-legend" key={layer}>
          <strong>Goal colors</strong>
          <ul className="design-legend-colors" tabIndex={0} aria-label="Map legend">{goalZones.legend.map(zone => <ZoneColor key={zone.key} color={zone.color}>{zone.label}</ZoneColor>)}
            {projectedGoals?.hasMixed && <ZoneColor color={mixedOutputColor}>Depends on raw offset</ZoneColor>}
          </ul>
          {shown.length > 1 && !goalZones.legend.some(zone => zone.count === shown.length) && <p>No offset matches all displayed goals.</p>}
          {hasRanking && <p>Ranking affects candidate order.</p>}
        </section>}
        <div className={showEffective && plot ? "design-plots design-plots-comparison" : "design-plots"} style={{"--design-map-scale":mapSize / 100} as CSSProperties}>
          <div role="group" aria-label="Raw controller space" className="design-plot raw-plot" tabIndex={0}
            onKeyDown={event => {
              const delta = directionKeyDelta(event);
              if (delta) onManual(moveRaw(point ?? stickCenter,delta.x,delta.y));
            }}>
            <div className="design-map-header"><h3>Raw controller space</h3></div>
            <RawCoordinateCanvas rawMap={rawMap} origin={stickCenter} activeRaw={hoveredRaw ?? preview} assignedRaw={defaultCenter ? undefined : assigned} onPreview={setHover}
              semanticOverlay={undefined} movementOverlay={undefined} overlays={overlays}
              onLock={selection => { if (selection.kind === "raw") onManual(selection.rawCoord); }} />
            <div className="design-axis"><span>−128</span><span>0</span><span>+127</span></div>
          </div>
          {showEffective && plot && <div role="group" aria-label="Reachable right-stick effective output" className="design-plot effective-plot" tabIndex={0}
            onKeyDown={event => {
              const delta = directionKeyDelta(event);
              const next = delta && moveEffective(plot, inspectedOutput, delta);
              if (next) {setHover(undefined); onOutput(next);}
            }}>
            <div className="design-map-header"><h3>Effective output</h3></div>
            <EffectiveOutputCanvas effectivePlot={plot} solidColors preciseSelection overlays={undefined} activeOutputId={selectedOutput} onPreview={setHover}
              onLock={selection => { if (selection.kind === "effective") {setHover(undefined); onOutput(selection.outputId);} }} />
            <div className="design-axis"><span>−{plot.bounds.axis_extent}</span><span>0</span><span>{plot.bounds.axis_extent}</span></div>
          </div>}
        </div>
        <div className="design-readouts">
          <CoordinateReadout label={defaultCenter ? "Default" : "Assigned"} raw={assigned} effective={readOutput(assigned)} emptyOffset="Unassigned" />
          <CoordinateReadout label="Preview" raw={preview} effective={inspectedPreview ? rightEffectiveReadout(inspectedPreview) : readOutput(preview)}
            emptyOffset={previewOutputId ? "Choose raw offsets" : "No selection"} />
          <CoordinateReadout label="Hover" raw={hoveredRaw} effective={rightEffectiveReadout(hoveredEffective)} />
        </div>
      </div>
      <div className="design-map-controls" role="group" aria-label="Color map settings">
        <div className="design-map-options">
          <fieldset className="design-taxonomy-level">
            <legend>In-game right-stick setting</legend>
            <div className="design-taxonomy-options">{rightStickSettings.map(([value, label]) =>
              <button key={value} type="button" aria-pressed={setting === value} onClick={() => {setHover(undefined); setSetting(value);}}>{label}</button>)}</div>
          </fieldset>
          {!alternative && layer && <ColorMapPicker
            key={JSON.stringify([setting, goals.map(goal => [goal.choice.id, goal.displayLabel])])}
            choices={choices} layer={layer} setMapId={setMapId} />}
        </div>
        <div className="design-map-actions">
          {previewStickControls}
          <button type="button" disabled={!plot} aria-expanded={showEffective && !!plot}
            onClick={() => {setHover(undefined); setShowEffective(!showEffective);}}>
            {showEffective && plot ? "Hide effective output" : "Show effective output"}
          </button>
          <MapSize mapSize={mapSize} onMapSizeChange={onMapSizeChange} />
        </div>
      </div>
    </div>
    {shown.length > 0 && <ul className="design-point-results" aria-label="Point matches">
      {shown.map(goal => <li key={goal.choice.id}>
        <span title={goal.displayLabel}>{goal.displayLabel}</span>
        <span>{inspectedOutput ? goal.matches(inspectedOutput) ? "Matches" : "Outside zone" : "—"}</span>
      </li>)}
    </ul>}
    {colors && <>
      <p className="design-source-scope">{colors.gameplay ? "Gameplay map for the stated setup." : "Projection of left-stick rules. Right-stick action activation is unverified."} {colors.scope}</p>
      <p className="design-caption design-point-outcome">{colors.mode} <strong title={outcome?.label}>{outcome?.label ?? "—"}</strong></p>
      <details className="design-caption">
        <summary>Color map source</summary>
        <div className="inspection-tags">{colors.source.map(source => <span key={source}>{source}</span>)}</div>
        {colors.inferred && <p>Richter’s angled aerial band uses inferred boundaries.</p>}
        {colors.predicates.length > 0 && <div className="inspection-scroll"><table><thead><tr><th>Outcome</th><th>Matching raw coordinates</th></tr></thead>
          <tbody>{colors.predicates.map(predicate => <tr key={predicate.predicate_id}>
            <th scope="row">{predicate.label}</th><td>{predicate.raw_coordinate_count.toLocaleString()}</td>
          </tr>)}</tbody>
        </table></div>}
        {selectedOutcome?.detail && <p style={{whiteSpace: "pre-line"}}>{selectedOutcome.detail}</p>}
      </details>
    </>}
    {plot ? <>
      <small>{plot.points.length} reachable outputs{setting === "C_STICK_SPECIAL" ? " · Uses the Smash conversion" : ""}</small>
      <p className="design-caption">GameCube adapter, Smash Ultimate 13.0.1. The capture frame is unspecified. Held and later-frame behavior is unqualified.</p>
    </>
      : conversion.failed ? <p role="status">Right-stick geometry could not be loaded. <button type="button" onClick={conversion.retry}>Retry</button></p>
      : <small role="status">Loading right-stick geometry…</small>}
    {geometry && !projections.data && (projections.failed
      ? <p role="status">Right-stick projections could not be loaded. <button type="button" onClick={projections.retry}>Retry projections</button></p>
      : <small role="status">Loading right-stick projections…</small>)}
    {geometry && setting === "C_STICK_SMASH" && !gameplay.data && (gameplay.failed
      ? <p role="status">Mario C-Smash color map could not be loaded. <button type="button" onClick={gameplay.retry}>Retry gameplay map</button></p>
      : <small role="status">Loading Mario C-Smash color map…</small>)}
  </div>;
}

const standingNeutralMap = "source:" + NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID;
const specialDisplayColors = new Map([["Weak Side-B", "#F1A2DA"]]);

type Props = {
  tapJump: boolean;
  previewStickControls?: ReactNode;
  dataset: IndexedDataset;
  profile: Profile;
  modifierId: string;
  direction: DirectionKey;
  assigned: RawCoord | undefined;
  defaultCenter?: boolean;
  preview: RawCoord | undefined;
  previewOutputId: string | undefined;
  pins: readonly RawCoord[];
  goalQueries: readonly DesignerGoal[];
  aerialSources?: readonly AerialDesignSource[];
  shield?: ShieldData | undefined;
  onManual: (raw: RawCoord) => void;
  onOutput: (id: string) => void;
} & MapSizeProps & AlternativeMapProps & DesignMapView;

export function DesignMaps({
  previewStickControls, tapJump, mapId, setMapId, showEffective, setShowEffective,
  dataset,
  profile,
  modifierId,
  direction,
  assigned,
  defaultCenter,
  preview,
  previewOutputId,
  pins,
  goalQueries,
  alternative,
  onEndAlternative,
  aerialSources,
  shield,
  mapSize,
  onMapSizeChange,
  onManual,
  onOutput,
}: Props) {
  const [hover, setHover] = useState<ViewerSelection>();
  const goalLayers = useMemo(() => goalQueries.filter(goal => goal.query.hard_constraints.length > 0)
    .map(goal => ({...goal, available: hasGoalEvidence(goal.query, dataset), matches:createSingleSlotHardConstraintMatcher(goal.query,dataset)})), [goalQueries,dataset]);
  const sources = useMemo(() => {
    const inclusionSources = listSourceBackedInclusionPresetSources(dataset);
    const neutral = standingNeutralSource(dataset);
    return neutral ? [neutral, ...inclusionSources] : inclusionSources;
  }, [dataset]);
  const allChoices = useMemo<DesignChoice[]>(() => {
    const options: DesignChoice[] = [];
    if (goalLayers.length) {
      options.push({ id: "together", path: ["Selected goals"], label: "Selected goals together" });
      options.push(...goalLayers.map(goal => ({ id: goal.id, path: ["Selected goals"], label: goal.label })));
    }
    return [...options, ...designMapChoices(sources), ...(aerialSources ?? []).map(source => ({
      id: "source:" + source.registry_id, path: ["Aerial attacks", source.context_metadata.fighter],
      label: source.context_metadata.fighter, immediate: true,
    })), ...(shield ? [{id: shieldContext, path: ["Shield"], label: "Shield", immediate: true}] : [])];
  }, [goalLayers, sources, aerialSources, shield]);
  const mapChoices = allChoices.filter(choice => acceptsTapJump(choice, tapJump));
  const active = forTapJump(allChoices, mapId, tapJump);
  const unavailableMap = !active && allChoices.find(choice => choice.id === mapId && choice.tapJump);
  const defaultLayer = goalLayers.length ? "together"
    : mapChoices.find(choice => choice.id === standingNeutralMap)?.id ?? mapChoices[0]?.id ?? "geometry";
  const layer = alternative ? "alternative" : active?.id ?? defaultLayer;
  const shieldMap = layer === shieldContext ? shield : undefined;
  const selectedAerial = aerialSources?.find(source => "source:" + source.registry_id === layer);
  const selectedSource = selectedAerial ?? sources.find(source => "source:" + source.registry_id === layer);
  const sourceOverlay = useMemo(() => prepareRawSemanticOverlayRender(dataset, {
    visible: Boolean(selectedSource), mapVariantId: selectedSource?.map_variant_id,
    includedOutcomeLabels: [], opacity:1,
  }, selectedSource && "rule_provenance" in selectedSource ? specialDisplayColors : undefined), [dataset,selectedSource]);
  const baseMap = useMemo(() => {
    const maxX = dataset.effectiveOutputs.reduce(
      (max, output) => Math.max(max, Math.abs(output.effective_x)), 1,
    );
    const rawColor = (
      output: Pick<EffectiveOutput, "effective_x" | "effective_y"> | undefined,
    ): readonly [number, number, number, number] => {
      if (!output) return [207, 207, 207, 255];
      const x = Math.abs(output.effective_x) / maxX;
      return [Math.round(241 - 161 * x), Math.round(240 - 177 * x), Math.round(249 - 80 * x), 255];
    };
    return prepareRawMapRender(dataset, rawColor);
  }, [dataset]);
  const basePlot = useMemo(() => prepareEffectivePlotRender(dataset), [dataset]);
  const shown = useMemo(() => layer === "together" ? goalLayers
    : goalLayers.filter(goal => goal.id === layer), [layer, goalLayers]);
  const missingEvidence = shown.some(goal => !goal.available);
  const goalZones = useMemo(() => alternative
    ? buildGoalZones(dataset, baseMap, [{label: alternative.kept.join(" + "), matches: alternative.matches}])
    : shown.length && !missingEvidence ? buildGoalZones(dataset, baseMap, shown) : undefined, [alternative, dataset, baseMap, missingEvidence, shown]);
  const legendItems = shieldMap
    ? shieldRegionLabels.map((outcomeLabel, index) => ({outcomeLabel, color: designColorCss(shieldPalette[index]!)}))
    : selectedSource && sourceOverlay?.legendItems;
  const shieldColors = useMemo(() => shieldMap && prepareRawMapRender(dataset, output => {
    if (!output) throw new Error("Missing left stick output.");
    return shieldPalette[shieldMap.regionIndex(output.output_id)]!;
  }), [dataset, shieldMap]);
  const rawMap = goalZones?.rawMap ?? shieldColors ?? baseMap;
  const effectiveColors = useMemo(() => showEffective ? projectDesignColors(dataset, basePlot, rawMap, sourceOverlay,
    (raw, cell) => selectedSource ? dataset.getResolvedOutcome(selectedSource.map_variant_id, raw) : goalZones?.keys[cell],
  ) : undefined, [basePlot, dataset, goalZones, rawMap, selectedSource, showEffective, sourceOverlay]);
  const effectivePlot = effectiveColors?.plot ?? basePlot;
  const detail = useMemo(
    () =>
      deriveSelectedDetail(
        dataset,
        hover ?? (preview ? { kind: "raw", rawCoord: preview }
          : previewOutputId ? { kind: "effective", outputId: previewOutputId } : undefined),
      ),
    [dataset, hover, preview, previewOutputId],
  );
  const hoveredOutput = hover && detail?.outputId;
  const pointRaw = detail ? detail.rawCoord : assigned;
  const sourcesAtPoint = pointRaw ? [pointRaw] : detail?.outputId ? dataset.getRawSourcesForOutput(detail.outputId) : [];
  function describePoint(read: (raw: RawCoord) => string) {
    const first = sourcesAtPoint[0];
    if (!first) return "—";
    const value = read(first);
    return sourcesAtPoint.some(raw => read(raw) !== value) ? "Depends on raw offset" : value;
  }
  const pointOutcome = selectedSource && describePoint(raw => dataset.getResolvedOutcome(selectedSource.map_variant_id, raw) ?? "Unavailable");
  const overlays = useMemo(() => {
    const data = buildViewerOverlayData({
      dataset,
      effectivePlot: basePlot,
      profile,
      activeModifierId: modifierId,
      selectedDirectionKey: direction,
      activeCandidate: undefined,
      feasibleCandidates: [],
      layers: {
        profileAssignments: false,
        selectedDirection: true,
        activeCandidate: false,
        feasibleCandidates: false,
      },
    });
    const rawMarkers: RawOverlayMarker[] = [];
    const seen = new Set(assigned ? [rawText(assigned)] : []);
    const effectiveMarkers = defaultCenter ? [] : data.effectiveMarkers;
    for (const raw of pins) {
      const id = rawText(raw);
      if (seen.has(id)) continue;
      seen.add(id);
      const { canvas_x, canvas_y } = rawCoordToCanvasPixel(raw);
      rawMarkers.push({
        id: "pin " + id, label: "", description: "Comparison pin", rawCoord: raw,
        outputId: dataset.getOutputIdForRawCoord(raw), layer: "feasibleCandidate",
        tone: "candidate", priority: 20, canvasX: canvas_x + 0.5, canvasY: canvas_y + 0.5,
      });
    }
    return { rawMarkers, effectiveMarkers };
  }, [dataset, basePlot, profile, modifierId, direction, pins, assigned, defaultCenter]);
  function lock(selection: ViewerSelection) {
    setHover(undefined);
    if (selection.kind === "raw") onManual(selection.rawCoord);
    else onOutput(selection.outputId);
  }
  function keyMap(
    event: KeyboardEvent<HTMLDivElement>,
    kind: "raw" | "effective",
  ) {
    const delta = directionKeyDelta(event);
    if (!delta) return;
    if (kind === "raw") {
      const origin = preview ?? assigned ?? dataset.rawToEffective[0];
      if (origin)
        lock({ kind:"raw", rawCoord:moveRaw(origin,delta.x,delta.y) });
    } else {
      const origin = detail?.outputId ?? dataset.getOutputIdForRawCoord(assigned ?? stickCenter);
      const nearest = moveEffective(effectivePlot, origin, delta);
      if (nearest) lock({ kind: "effective", outputId: nearest });
    }
  }
  return (
    <div className="design-maps">
      <div className="design-map-stage" data-comparison={showEffective || undefined}>
        <div className="design-map-figure">
          <AlternativeMapNotice alternative={alternative} onEndAlternative={onEndAlternative} />
          {unavailableMap && !alternative && <p role="status" className="design-caption">
            {mapTitle(unavailableMap)} needs Tap Jump {tapJump ? "off" : "on"}. Showing {mapTitle(mapChoices.find(choice => choice.id === layer))}.
          </p>}
          {missingEvidence && <p className="design-caption">Showing stick geometry. A source needed to color the selected goals is unavailable.</p>}
          {legendItems && (
            <section className="design-outcome-legend" key={layer}>
              <strong className="design-map-title">{mapTitle(mapChoices.find(choice => choice.id === layer)) ?? "Zone colors"}</strong>
              <ul className="design-legend-colors" tabIndex={0} aria-label="Map legend">{legendItems.map(item => (
                <li key={item.outcomeLabel}>
                  <span className="design-zone-swatch" style={{ background: item.color }} aria-hidden="true" />
                  {item.outcomeLabel}
                </li>
              ))}
              {effectiveColors?.hasMixed && <ZoneColor color={mixedOutputColor}>Depends on raw offset</ZoneColor>}
              </ul>
              {selectedSource?.map_variant_id.startsWith("aerial_movements.") &&
                <p className="design-caption">Hold down to pass through a platform or avoid the ledge. Fast fall requires a downward flick while falling.</p>}
            </section>
          )}
          {goalZones && (
            <section className="design-outcome-legend" key={layer}>
              <strong>Goal colors</strong>
              <ul className="design-legend-colors" tabIndex={0} aria-label="Map legend">
                {goalZones.legend.map(zone => <ZoneColor key={zone.key} color={zone.color}>{zone.label}</ZoneColor>)}
                {effectiveColors?.hasMixed && <ZoneColor color={mixedOutputColor}>Depends on raw offset</ZoneColor>}
              </ul>
              {shown.length > 1 && !goalZones.legend.some(zone => zone.count === shown.length) &&
                <p>No offset matches all displayed goals.</p>}
              {goalQueries.some(goal => goal.query.soft_objectives.length > 0) &&
                <p>Ranking affects candidate order.</p>}
            </section>
          )}
          <div className={showEffective ? "design-plots design-plots-comparison" : "design-plots"}
            style={{ "--design-map-scale": mapSize / 100 } as CSSProperties}>
            <div role="group" aria-label="Raw controller space" className="design-plot raw-plot"
              tabIndex={0} onKeyDown={event => keyMap(event, "raw")}>
              <div className="design-map-header">
                <h3>Raw controller space</h3>
              </div>
              <RawCoordinateCanvas
                rawMap={rawMap}
                semanticOverlay={sourceOverlay}
                movementOverlay={undefined}
                overlays={overlays}
                origin={stickCenter}
                activeRaw={detail?.rawCoord}
                assignedRaw={defaultCenter ? undefined : assigned}
                onPreview={setHover}
                onLock={lock}
              />
              <div className="design-axis">
                <span>−128</span>
                <span>0</span>
                <span>+127</span>
              </div>
            </div>
            {showEffective && (
              <div role="group" aria-label="Reachable effective output"
                className="design-plot effective-plot" tabIndex={0} onKeyDown={event => keyMap(event, "effective")}>
                <div className="design-map-header"><h3>Effective output</h3></div>
                <EffectiveOutputCanvas
                  effectivePlot={effectivePlot}
                  solidColors
                  preciseSelection
                  overlays={overlays}
                  activeOutputId={detail?.outputId}
                  onPreview={setHover}
                  onLock={lock}
                />
                <div className="design-axis">
                  <span>−{effectivePlot.bounds.axis_extent}</span>
                  <span>0</span>
                  <span>{effectivePlot.bounds.axis_extent}</span>
                </div>
              </div>
            )}
          </div>
          <div className="design-readouts">
            <CoordinateReadout label={defaultCenter ? "Default" : "Assigned"} raw={assigned}
              effective={leftEffectiveReadout(dataset, assigned && dataset.getOutputIdForRawCoord(assigned))} emptyOffset="Unassigned">
              {shieldMap && <ShieldReadout shield={shieldMap} id={assigned && dataset.getOutputIdForRawCoord(assigned)} />}
            </CoordinateReadout>
            <CoordinateReadout label="Preview" raw={preview}
              effective={leftEffectiveReadout(dataset, preview ? dataset.getOutputIdForRawCoord(preview) : previewOutputId)}
              emptyOffset={previewOutputId ? "Choose raw offsets" : "No selection"}>
              {shieldMap && <ShieldReadout shield={shieldMap} id={preview ? dataset.getOutputIdForRawCoord(preview) : previewOutputId} />}
            </CoordinateReadout>
            <CoordinateReadout label="Hover" raw={hover?.kind === "raw" ? hover.rawCoord : undefined}
              effective={leftEffectiveReadout(dataset, hoveredOutput)}>
              {shieldMap && <ShieldReadout shield={shieldMap} id={hoveredOutput} />}
            </CoordinateReadout>
          </div>
          {selectedSource && (
            <p className="design-caption design-point-outcome">Point outcome <strong title={pointOutcome}>{pointOutcome}</strong></p>
          )}
        </div>
        <div className="design-map-controls" role="group" aria-label="Color map settings">
          {!alternative && mapChoices.length > 1 && <div className="design-map-options">
            <ColorMapPicker key={JSON.stringify(goalQueries.map(goal => [goal.id, goal.label]))}
              choices={mapChoices} layer={layer} setMapId={setMapId} />
          </div>}
          <div className="design-map-actions">
            {previewStickControls}
            <button type="button" aria-expanded={showEffective} onClick={() => setShowEffective(!showEffective)}>
              {showEffective ? "Hide effective output" : "Show effective output"}
            </button>
            <MapSize mapSize={mapSize} onMapSizeChange={onMapSizeChange} />
          </div>
        </div>
      </div>
      {shieldMap && <p className="design-source-scope">{shieldPriority}</p>}
      {selectedAerial && <p className="design-caption">{aerialDesignScope}</p>}
      {effectiveColors?.hasMixed && (
        <p className="design-caption">Some effective outputs have several raw offsets with different results.</p>
      )}
      {shown.length > 0 && <ul className="design-point-results" aria-label="Point matches">
        {shown.map(goal => (
          <li key={goal.id}>
            <span title={goal.label}>{goal.label}</span>
            <span>{!goal.available ? "Source unavailable" : describePoint(raw => goal.matches(raw) ? "Matches" : "Outside zone")}</span>
          </li>
        ))}
      </ul>}
    </div>
  );
}

function ZoneColor({ color, children }: { color: Parameters<typeof designColorCss>[0]; children: string }) {
  return (
    <li>
      <span className="design-zone-swatch" style={{ background: designColorCss(color) }} aria-hidden="true" />
      {children}
    </li>
  );
}
