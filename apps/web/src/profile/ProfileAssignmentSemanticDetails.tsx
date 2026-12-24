import {ChoiceIndex} from "../workspaces/InspectionViews";
import {useState, type ReactElement } from "react";
import type { ProfileAssignmentViewModel } from ".";
import type { AssignmentSemanticInspection } from "../realization/semanticAssignmentInspection";
import {
  buildMovementOutcomeContextPresentations,
  buildNoSmashAssignmentExplanation,
  classifyCompoundPresetFit,
  getCompoundPresetFitStatusLabel,
  getMovementOutcomeContextStatusLabel,
  getNoSmashAssignmentStatus,
  getNoSmashAssignmentStatusLabel
} from "./semanticReviewPresentation";

type MovementMetadataItem = {
  label: string;
  value: string;
};

type ProfileAssignmentSemanticDetailsProps = {
  assignment: ProfileAssignmentViewModel;
  inspection: AssignmentSemanticInspection | undefined;
  semanticReviewAvailable: boolean;
};

export function ProfileAssignmentSemanticDetails({
  assignment,
  inspection,
  semanticReviewAvailable
}: ProfileAssignmentSemanticDetailsProps): ReactElement {
  const [pickedContext,pickContext] = useState("");
  const [pickedPreset,pickPreset] = useState("");
  if (inspection === undefined) {
    return (
      <p className="assignment-semantic-empty">
        {semanticReviewAvailable
          ? "Semantic review data is unavailable for this assignment."
          : "Semantic review is unavailable until the profile dataset matches the loaded dataset."}
      </p>
    );
  }

  const noSmashStatus = !inspection.noSmash.available
    ? "No-smash membership unavailable"
    : inspection.noSmash.excludedByNoSmash
      ? "Excluded by no-smash membership"
      : "No-smash source did not exclude this output_id";
  const noSmashAssignmentStatus = getNoSmashAssignmentStatus(inspection);
  const movementContexts = buildMovementOutcomeContextPresentations(inspection);
  const orderedMovementContexts = [...movementContexts].sort((left, right) => {
    const statusOrder =
      getMovementContextStatusSortOrder(left.status) -
      getMovementContextStatusSortOrder(right.status);
    return statusOrder !== 0
      ? statusOrder
      : left.mapVariantLabel.localeCompare(right.mapVariantLabel);
  });
  const selectedContext = orderedMovementContexts.find(row=>row.registryId===pickedContext) ?? orderedMovementContexts[0];
  const matchedMovementContexts = orderedMovementContexts.filter(
    (context) => context.status === "matched"
  );
  const movementMatchedCount = movementContexts.filter(
    (context) => context.status === "matched"
  ).length;
  const matchedMovementMembershipCount = matchedMovementContexts.reduce(
    (count, context) => count + context.matchedMembershipIds.length,
    0
  );
  const movementUnavailableCount = movementContexts.filter(
    (context) =>
      context.status === "source_unavailable" || context.status === "no_semantic_data"
  ).length;
  const movementUnresolvedCount = movementContexts.filter(
    (context) => context.status === "unresolved_output_id"
  ).length;
  const compoundStatuses = inspection.compoundMovementPresetFits.map((fit) => ({
    fit,
    status: classifyCompoundPresetFit(fit)
  }));
  const selectedFit = compoundStatuses.find(row=>row.fit.presetId===pickedPreset) ?? compoundStatuses[0];
  const fullyMatchedPresetCount = compoundStatuses.filter(
    (fit) => fit.status === "fully_matched"
  ).length;
  const partiallyMatchedPresetCount = compoundStatuses.filter(
    (fit) => fit.status === "partially_matched"
  ).length;
  const notEvaluablePresetCount = compoundStatuses.filter(
    (fit) => fit.status === "not_evaluable"
  ).length;

  return (
    <div className="assignment-semantic-content">
      <div className="assignment-semantic-badges" aria-label="Semantic status badges">
        <span
          className={`assignment-semantic-badge ${getNoSmashStatusBadgeClass(
            noSmashAssignmentStatus
          )}`}
        >
          No-smash: {getNoSmashAssignmentStatusLabel(noSmashAssignmentStatus)}
        </span>
        <span className="assignment-semantic-badge assignment-semantic-badge-info">
          Movement contexts: {movementMatchedCount}/{movementContexts.length} matched
        </span>
        <span className="assignment-semantic-badge assignment-semantic-badge-info">
          Compound presets: {fullyMatchedPresetCount} full / {partiallyMatchedPresetCount} partial
        </span>
        {movementUnavailableCount === 0 ? null : (
          <span className="assignment-semantic-badge assignment-semantic-badge-warning">
            Movement unavailable: {movementUnavailableCount}
          </span>
        )}
        {movementUnresolvedCount === 0 ? null : (
          <span className="assignment-semantic-badge assignment-semantic-badge-warning">
            Unresolved output_id contexts: {movementUnresolvedCount}
          </span>
        )}
        {notEvaluablePresetCount === 0 ? null : (
          <span className="assignment-semantic-badge assignment-semantic-badge-warning">
            Presets not evaluable: {notEvaluablePresetCount}
          </span>
        )}
      </div>
      <div className="assignment-semantic-grid">
        <span>Profile assignment</span>
        <strong>
          {assignment.modifierLabel} / {assignment.directionKey}
        </strong>
        <span>Saved raw coordinate</span>
        <strong>{formatRawCoord(assignment.rawCoord)}</strong>
        <span>Dataset effective X/Y</span>
        <strong>{assignment.effectiveXY}</strong>
        <span>Resolved output_id</span>
        <strong>{inspection.outputId ?? assignment.outputId}</strong>
        <span>No-smash status</span>
        <strong>{noSmashStatus}</strong>
      </div>
      <p className="assignment-semantic-line assignment-semantic-boundary">
        Profile storage truth: this slot stores the raw coordinate above. Effective
        output, output_id, and source-backed memberships below are read-only dataset
        review facts for that saved raw coordinate.
      </p>
      <p className="assignment-semantic-line assignment-semantic-boundary">
        Review boundary: source-backed matches and gaps are derived from output_id.
        Missing or not-matched entries do not reject raw coordinates or change the
        neutral Profile JSON export.
      </p>
      <div className="assignment-semantic-section">
        <strong>Source-backed overlap summary</strong>
        <div className="assignment-semantic-summary-grid">
          <div>
            <span>No-smash overlap</span>
            <strong>{getNoSmashAssignmentStatusLabel(noSmashAssignmentStatus)}</strong>
          </div>
          <div>
            <span>Matched promoted source contexts</span>
            <strong>
              {movementMatchedCount}/{movementContexts.length}
            </strong>
          </div>
          <div>
            <span>Matched membership_id values</span>
            <strong>{matchedMovementMembershipCount}</strong>
          </div>
        </div>
        <p className="assignment-semantic-line assignment-semantic-boundary">
          This review is output_id-backed. Equivalent raw coordinates that resolve
          to {inspection.outputId ?? "the same output_id"} share the promoted
          memberships below, while the saved profile assignment still stores the
          specific raw coordinate above.
        </p>
        <p className="assignment-semantic-line assignment-semantic-boundary">
          No-smash overlap stays scoped to Grounded Attacks / Standing / 5 -
          Neutral / LEFT_STICK only. It is not no-strong-input.
        </p>
        {matchedMovementContexts.length === 0 ? (
          <p className="assignment-semantic-line">
            No promoted movement source contexts matched this assignment output_id.
          </p>
        ) : (
          <div className="assignment-semantic-chip-list inspection-scroll">
            {matchedMovementContexts.map((context) => (
              <span
                className="assignment-semantic-chip"
                key={`${context.registryId}:${context.matchedMembershipIds.join(",")}`}
              >
                {formatMovementContextHeading({
                  sourceState: context.sourceState,
                  mapVariantLabel: context.mapVariantLabel
                })}
                : {context.matchedOutcomeLabels.join(", ")}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="assignment-semantic-section">
        <strong>No-smash explanation</strong>
        <p>{buildNoSmashAssignmentExplanation(inspection)}</p>
      </div>
      <div className="assignment-semantic-section">
        <strong>Source-backed memberships by promoted source context</strong>
        {selectedContext && orderedMovementContexts.length > 1 && <ChoiceIndex label="Movement contexts" value={selectedContext.registryId}
          select={pickContext} items={orderedMovementContexts.map(context=>({
            id:context.registryId, name:formatMovementContextHeading({sourceState:context.sourceState,mapVariantLabel:context.mapVariantLabel}), hint:getMovementOutcomeContextStatusLabel(context.status)
          }))}/>}
        <ul>
          {orderedMovementContexts.filter(row=>row===selectedContext).map((context) => (
            <li key={context.registryId}>
              <span
                className={`assignment-semantic-badge ${getMovementContextStatusBadgeClass(
                  context.status
                )}`}
              >
                {getMovementOutcomeContextStatusLabel(context.status)}
              </span>{" "}
              <strong>
                {formatMovementContextHeading({
                  sourceState: context.sourceState,
                  mapVariantLabel: context.mapVariantLabel
                })}
              </strong>{" "}
              ({context.registryId})
              {context.matchedOutcomeLabels.length === 0 ? null : (
                <>
                  : {context.matchedOutcomeLabels.join(", ")}
                </>
              )}
              {context.matchedMembershipIds.length === 0 ? null : (
                <div className="assignment-semantic-line">
                  Matched membership_id(s): {context.matchedMembershipIds.join(", ")}
                </div>
              )}
              <div className="assignment-semantic-line">
                Scope: {formatMovementScope(context.mapVariantId)}
              </div>
              {buildMovementMetadataItems(context).length === 0 ? null : (
                <div className="assignment-semantic-metadata">
                  {buildMovementMetadataItems(context).map((item) => (
                    <span key={`${item.label}:${item.value}`}>
                      {item.label}: {item.value}
                    </span>
                  ))}
                </div>
              )}
              <div className="assignment-semantic-line">
                Trace: {context.reviewTrace}
              </div>
              <div className="assignment-semantic-line assignment-semantic-boundary">
                Boundary: {context.sourceBoundaryNote}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="assignment-semantic-section">
        <strong>Compound movement preset fit</strong>
        {selectedFit && compoundStatuses.length > 1 && <ChoiceIndex label="Compound presets" value={selectedFit.fit.presetId}
          select={pickPreset} items={compoundStatuses.map(({fit,status})=>({
            id:fit.presetId, name:fit.label, hint:getCompoundPresetFitStatusLabel(status)
          }))}/>}
        <ul>
          {compoundStatuses.filter(row=>row===selectedFit).map(({ fit, status }) => (
            <li key={fit.presetId}>
              <span
                className={`assignment-semantic-badge ${getCompoundStatusBadgeClass(
                  status
                )}`}
              >
                {getCompoundPresetFitStatusLabel(status)}
              </span>{" "}
              <strong>{fit.label}</strong> ({fit.satisfiedRequirementCount}/
              {fit.evaluatedRequirementCount} requirements)
              <div className="assignment-semantic-line">
                {buildCompoundPresetExplanation({
                  status,
                  label: fit.label,
                  outputId: inspection.outputId,
                  diagnostics: fit.diagnostics.map((diagnostic) => diagnostic.message)
                })}
              </div>
            </li>
          ))}
        </ul>
      </div>
      {inspection.diagnostics.length === 0 ? null : (
        <div className="assignment-semantic-section">
          <strong>Diagnostics</strong>
          <ul>
            {inspection.diagnostics.map((diagnostic) => (
              <li key={`${diagnostic.code}:${diagnostic.message}`}>
                {diagnostic.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function getNoSmashStatusBadgeClass(status: ReturnType<typeof getNoSmashAssignmentStatus>): string {
  switch (status) {
    case "excluded":
      return "assignment-semantic-badge-pass";
    case "not_excluded":
      return "assignment-semantic-badge-info";
    case "unavailable":
    case "unresolved_output_id":
      return "assignment-semantic-badge-warning";
  }
}

function getMovementContextStatusBadgeClass(
  status: ReturnType<typeof buildMovementOutcomeContextPresentations>[number]["status"]
): string {
  switch (status) {
    case "matched":
      return "assignment-semantic-badge-pass";
    case "not_matched":
      return "assignment-semantic-badge-fail";
    case "source_unavailable":
    case "no_semantic_data":
    case "unresolved_output_id":
      return "assignment-semantic-badge-warning";
  }
}

function getMovementContextStatusSortOrder(
  status: ReturnType<typeof buildMovementOutcomeContextPresentations>[number]["status"]
): number {
  switch (status) {
    case "matched":
      return 0;
    case "not_matched":
      return 1;
    case "source_unavailable":
    case "no_semantic_data":
      return 2;
    case "unresolved_output_id":
      return 3;
  }
}

function getCompoundStatusBadgeClass(
  status: ReturnType<typeof classifyCompoundPresetFit>
): string {
  switch (status) {
    case "fully_matched":
      return "assignment-semantic-badge-pass";
    case "partially_matched":
      return "assignment-semantic-badge-info";
    case "not_matched":
      return "assignment-semantic-badge-fail";
    case "not_evaluable":
      return "assignment-semantic-badge-warning";
  }
}

function buildCompoundPresetExplanation(args: {
  status: ReturnType<typeof classifyCompoundPresetFit>;
  label: string;
  outputId: string | undefined;
  diagnostics: readonly string[];
}): string {
  if (args.outputId === undefined) {
    return `${args.label} is not evaluable because this assignment does not resolve to an output_id.`;
  }

  if (args.status === "fully_matched") {
    return `${args.label} is fully matched for output_id ${args.outputId}.`;
  }

  if (args.status === "partially_matched") {
    return `${args.label} is partially matched for output_id ${args.outputId}; at least one child requirement failed.`;
  }

  if (args.status === "not_matched") {
    return `${args.label} is not matched for output_id ${args.outputId}.`;
  }

  if (args.diagnostics.length === 0) {
    return `${args.label} is not evaluable for output_id ${args.outputId}.`;
  }

  return `${args.label} is not evaluable for output_id ${args.outputId}: ${args.diagnostics[0]}`;
}

function formatRawCoord(rawCoord: ProfileAssignmentViewModel["rawCoord"]): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}

function formatMovementContextHeading(args: {
  sourceState:
    | "Standing"
    | "Walking"
    | "Crouching"
    | "Running"
    | "Dashing"
    | "Airborne"
    | undefined;
  mapVariantLabel: string;
}): string {
  if (args.sourceState === undefined) {
    return args.mapVariantLabel;
  }

  const statePrefix = `${args.sourceState} / `;
  return args.mapVariantLabel.startsWith(statePrefix)
    ? args.mapVariantLabel
    : `${statePrefix}${args.mapVariantLabel}`;
}

function buildMovementMetadataItems(
  context: ReturnType<typeof buildMovementOutcomeContextPresentations>[number]
): readonly MovementMetadataItem[] {
  const items: MovementMetadataItem[] = [];

  if (context.edgeContext !== undefined) {
    items.push({ label: "edge_context", value: context.edgeContext });
  }

  if (context.dashContext !== undefined) {
    items.push({ label: "dash_context", value: context.dashContext });
  }

  if (context.airContext !== undefined) {
    items.push({ label: "air_context", value: context.airContext });
  }

  if (context.frameWindow !== undefined) {
    items.push({ label: "frame_window", value: context.frameWindow });
  }

  if (context.tapJump !== undefined) {
    items.push({ label: "tap_jump", value: context.tapJump });
  }

  return Object.freeze(items);
}

function formatMovementScope(mapVariantId: string): string {
  if (mapVariantId.startsWith("grounded_movements.standing.")) {
    return "Grounded Movements / Standing / LEFT_STICK";
  }

  if (mapVariantId.startsWith("grounded_movements.crouching.")) {
    return "Grounded Movements / Crouching / General / LEFT_STICK";
  }

  if (mapVariantId.startsWith("grounded_movements.running.")) {
    return "Grounded Movements / Running / General / LEFT_STICK";
  }

  if (mapVariantId === "grounded_movements.dashing.dash.f15.tap_jump_off") {
    return "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK";
  }

  if (mapVariantId === "grounded_movements.dashing.dash.f16_onward.tap_jump_off") {
    return "Grounded Movements / Dashing / Dash / F16 Onward (No Tap Jump) / LEFT_STICK";
  }

  if (mapVariantId === "grounded_movements.dashing.dash.f15.tap_jump_on") {
    return "Grounded Movements / Dashing / Dash / F15 / LEFT_STICK";
  }

  if (mapVariantId === "grounded_movements.dashing.dash.f16_onward.tap_jump_on") {
    return "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK";
  }

  if (
    mapVariantId ===
    "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off"
  ) {
    return "Grounded Movements / Dashing / Dash to Run / F2 to F6 (No Tap Jump) / LEFT_STICK";
  }

  if (
    mapVariantId ===
    "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off"
  ) {
    return "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (No Tap Jump) / LEFT_STICK";
  }

  if (
    mapVariantId ===
    "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off"
  ) {
    return "Grounded Movements / Dashing / Dash to Run / Run Transition (No Tap Jump) / LEFT_STICK";
  }

  if (mapVariantId === "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on") {
    return "Grounded Movements / Dashing / Dash to Run / F2 to F6 / LEFT_STICK";
  }

  if (
    mapVariantId ===
    "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on"
  ) {
    return "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK";
  }

  if (
    mapVariantId ===
    "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on"
  ) {
    return "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 / LEFT_STICK";
  }

  if (
    mapVariantId ===
    "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.at_edge.tap_jump_on"
  ) {
    return "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (At The Edge) / LEFT_STICK";
  }

  if (
    mapVariantId ===
    "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on"
  ) {
    return "Grounded Movements / Dashing / Dash to Run / Run Transition / LEFT_STICK";
  }

  if (
    mapVariantId ===
    "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on"
  ) {
    return "Grounded Movements / Dashing / Dash to Run / Run Transition (At The Edge) / LEFT_STICK";
  }

  if (mapVariantId.startsWith("aerial_movements.")) {
    if (mapVariantId === "aerial_movements.airborne.run_off_first_4f") {
      return "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK";
    }

    return "Aerial Movements / General / LEFT_STICK";
  }

  return `${mapVariantId} / LEFT_STICK`;
}
