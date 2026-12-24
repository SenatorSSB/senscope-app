import {RecordView} from "../workspaces/InspectionViews";
import type { ReactElement } from "react";
import {
  targetRequirementPresetCategories,
  type TargetRequirementPresetCategoryId,
  type TargetRequirementPresetId
} from "./targetRequirementPresets";
import type { TargetRequirementPresetViewModel } from "./targetRequirementPresetViewModel";
import {
  classifySourceBackedTargetGroupForConstraints,
  sourceBackedTargetGroupMetadata,
  sourceBackedTargetGroupOrder,
  type SourceBackedTargetGroupId
} from "./sourceBackedTargetFamilies";

type TargetPresetDisplayGroup = {
  id: string;
  label: string;
  description: string;
  presets: readonly TargetRequirementPresetViewModel[];
};

export function TargetRequirementPresetPanel({
  activeCategoryId,
  onApplyPreset,
  onSelectCategory,
  onSelectPreset,
  presets,
  selectedPresetId
}: {
  activeCategoryId: TargetRequirementPresetCategoryId;
  selectedPresetId: TargetRequirementPresetId;
  presets: readonly TargetRequirementPresetViewModel[];
  onSelectCategory: (categoryId: TargetRequirementPresetCategoryId) => void;
  onSelectPreset: (presetId: TargetRequirementPresetId) => void;
  onApplyPreset: () => void;
}): ReactElement {
  const selectedPreset = presets.find((preset) => preset.id === selectedPresetId);
  const visiblePresets = presets.filter(
    (preset) => preset.categoryId === activeCategoryId
  );
  const groupedVisiblePresets = buildPresetDisplayGroups(
    activeCategoryId,
    visiblePresets
  );

  return (
    <section
      className="target-preset-panel"
      aria-label="Target requirement presets"
    >
      <div className="pro-section-heading">
        <div>
          <h3>Target requirement presets</h3>
          <p className="explanation-muted">
            Existing safe query sources only; multi-preset composition is deferred.
          </p>
        </div>
        <button className="quiet-button" type="button" onClick={onApplyPreset}>
          Apply selected preset
        </button>
      </div>

      <div
        className="preset-category-tabs"
        role="group"
        aria-label="Target preset categories"
        aria-describedby="target-requirement-category-summary"
      >
        {targetRequirementPresetCategories.map((category) => (
          <button
            className={
              category.id === activeCategoryId
                ? "preset-category-tab preset-category-tab-active"
                : "preset-category-tab"
            }
            key={category.id}
            type="button"
            aria-pressed={category.id === activeCategoryId}
            onClick={() => onSelectCategory(category.id)}
          >
            <span>{category.shortLabel}</span>
          </button>
        ))}
        <p
          className="explanation-muted"
          id="target-requirement-category-summary"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          Showing {targetRequirementPresetCategories.find((category) => category.id === activeCategoryId)?.shortLabel ?? "selected category"}: {visiblePresets.length} target presets.
        </p>
      </div>

      <div className="target-preset-layout">
        <div className="target-preset-groups" aria-label="Available target presets">
          {groupedVisiblePresets.map((group) => (
            <section className="target-preset-group" key={group.id}>
              <div className="source-backed-target-group-heading">
                <h4>{group.label}</h4>
                <p className="explanation-muted">{group.description}</p>
              </div>
              <div className="preset-grid">
                {group.presets.map((preset) => {
                  const isSelected = preset.id === selectedPresetId;

                  return (
                    <button
                      className={
                        isSelected ? "preset-card preset-card-active" : "preset-card"
                      }
                      key={preset.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectPreset(preset.id)}
                    >
                      <span className="preset-title">{preset.label}</span>
                      <span className="preset-direction">
                        {preset.counts.hardRequirementCount} hard /{" "}
                        {preset.counts.softObjectiveCount} soft
                      </span>
                      <span className="preset-intent">{preset.description}</span>
                      <span className="preset-detail">{preset.safeReason}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {selectedPreset === undefined ? null : (
          <TargetRequirementPresetDetails preset={selectedPreset} />
        )}
      </div>
    </section>
  );
}

function buildPresetDisplayGroups(
  activeCategoryId: TargetRequirementPresetCategoryId,
  presets: readonly TargetRequirementPresetViewModel[]
): readonly TargetPresetDisplayGroup[] {
  if (activeCategoryId !== "source-backed-semantic") {
    return [
      {
        id: "numeric-or-other",
        label: "Numeric requirement and ranking presets",
        description:
          "Hard numeric filters and ranking objectives without new gameplay semantics.",
        presets
      }
    ];
  }

  const grouped = new Map<SourceBackedTargetGroupId, TargetRequirementPresetViewModel[]>();

  for (const preset of presets) {
    const resolvedOutcomeMapVariantIds = preset.queryPreview.hard_constraints.flatMap(
      (constraint) =>
        constraint.kind === "resolved_outcome" ? [constraint.map_variant_id] : []
    );
    const groupId = classifySourceBackedTargetGroupForConstraints({
      presetId: preset.id,
      mapVariantIds: resolvedOutcomeMapVariantIds
    });
    const groupPresets = grouped.get(groupId) ?? [];
    groupPresets.push(preset);
    grouped.set(groupId, groupPresets);
  }

  return sourceBackedTargetGroupOrder.flatMap((groupId) => {
    const groupPresets = grouped.get(groupId);
    if (groupPresets === undefined || groupPresets.length === 0) {
      return [];
    }

    const metadata = sourceBackedTargetGroupMetadata[groupId];
    return [
      {
        id: groupId,
        label: metadata.label,
        description: metadata.description,
        presets: groupPresets
      }
    ];
  });
}

function TargetRequirementPresetDetails({
  preset
}: {
  preset: TargetRequirementPresetViewModel;
}): ReactElement {
  return (
    <section
      className="target-preset-details"
      aria-label="Selected target preset details"
    >
      <div>
        <span className="preset-seed-label">{preset.categoryLabel}</span>
        <h4>{preset.label}</h4>
        <strong>{preset.shortLabel}</strong>
        <p>{preset.description}</p>
      </div>

      <dl className="query-summary-list">
        <div>
          <dt>Hard requirements</dt>
          <dd>{formatRequirementList(preset.hardRequirements)}</dd>
        </div>
        <div>
          <dt>Soft objectives</dt>
          <dd>{formatRequirementList(preset.softObjectives)}</dd>
        </div>
        <div>
          <dt>Source-backed</dt>
          <dd>
            {preset.counts.sourceBackedSemanticRequirementCount} semantic
            requirement(s)
          </dd>
        </div>
        <div>
          <dt>Source labels</dt>
          <dd>{preset.sourceLabels.join("; ") || "No promoted semantic source row."}</dd>
        </div>
      </dl>

      <details>
        <summary>Advanced preview</summary>
        <div className="target-preset-preview">
          <RequirementPreview
            title="Hard"
            requirements={preset.hardRequirements}
          />
          <RequirementPreview
            title="Soft"
            requirements={preset.softObjectives}
          />
          <RecordView text={JSON.stringify(stableQueryPreview(preset.queryPreview), null, 2)} />
        </div>
      </details>

      <section className="explanation-section" aria-label="Preset limitations">
        <h4>Limitations</h4>
        <ul className="explanation-notes">
          {preset.boundaryNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </section>
    </section>
  );
}

function RequirementPreview({
  requirements,
  title
}: {
  title: string;
  requirements: readonly {
    id: string;
    label: string;
    summary: string;
    sourceBackedSemantic: boolean;
    sourceDetail?: string;
  }[];
}): ReactElement {
  const sharedSource = requirements.length > 1 && requirements.every(item => item.sourceDetail === requirements[0]?.sourceDetail)
    ? requirements[0]?.sourceDetail : undefined;
  return (
    <section className="explanation-section" aria-label={`${title} preview`}>
      <h4>{title === "Hard" ? "Required for a match" : "Used to rank matches"}</h4>
      {requirements.length === 0 ? (
        <p className="explanation-muted">None</p>
      ) : (
        <div className="inspection-scroll">
          <table>
            <thead><tr><th>Requirement</th><th>How it’s evaluated</th></tr></thead>
            <tbody>{requirements.map(requirement => (
              <tr key={requirement.id}>
                <th scope="row">{requirement.label}</th>
                <td>{requirement.summary}
                  <small className="explanation-row-detail">{requirement.sourceBackedSemantic
                    ? "Source-backed semantic requirement" : "Non-semantic query term"}</small>
                  {!sharedSource && requirement.sourceDetail && <small className="explanation-row-note">{requirement.sourceDetail}</small>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {sharedSource && <p className="explanation-muted"><strong>Shared source</strong> · {sharedSource}</p>}
    </section>
  );
}

function formatRequirementList(
  requirements: readonly { label: string; summary: string }[]
): string {
  return requirements.length === 0
    ? "None"
    : requirements
        .map((requirement) => `${requirement.label}: ${requirement.summary}`)
        .join("; ");
}

function stableQueryPreview(query: TargetRequirementPresetViewModel["queryPreview"]) {
  return {
    query_id: query.query_id,
    dataset_id: query.dataset_id,
    input_source: query.input_source,
    target_direction_key: query.target_direction_key,
    search_space: query.search_space,
    hard_constraints: query.hard_constraints,
    soft_objectives: query.soft_objectives
  };
}
