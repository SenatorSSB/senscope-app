import { useEffect, useMemo, useState, type ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Profile, RawCoord } from "@senscope/domain";
import {
  buildModifierComparisonViewModel,
  type ModifierComparisonDirectionStatus
} from "./profileComparison";

type ProfileComparisonPanelProps = {
  dataset: IndexedDataset;
  profile: Profile;
  activeModifierId: string;
};

export function ProfileComparisonPanel({
  activeModifierId,
  dataset,
  profile
}: ProfileComparisonPanelProps): ReactElement {
  const modifierOptions = profile.modifiers;
  const defaultLeftId =
    modifierOptions.find((modifier) => modifier.modifier_id === activeModifierId)
      ?.modifier_id ??
    modifierOptions[0]?.modifier_id ??
    "";
  const defaultRightId =
    modifierOptions.find((modifier) => modifier.modifier_id !== defaultLeftId)
      ?.modifier_id ??
    defaultLeftId;
  const [leftModifierId, setLeftModifierId] = useState(defaultLeftId);
  const [rightModifierId, setRightModifierId] = useState(defaultRightId);

  useEffect(() => {
    const modifierIds = new Set(
      modifierOptions.map((modifier) => modifier.modifier_id)
    );
    if (!modifierIds.has(leftModifierId)) {
      setLeftModifierId(defaultLeftId);
    }
    if (!modifierIds.has(rightModifierId)) {
      setRightModifierId(defaultRightId);
    }
    if (modifierOptions.length > 1 && leftModifierId === rightModifierId) {
      setRightModifierId(
        modifierOptions.find((modifier) => modifier.modifier_id !== leftModifierId)
          ?.modifier_id ?? defaultRightId
      );
    }
  }, [
    defaultLeftId,
    defaultRightId,
    leftModifierId,
    modifierOptions,
    rightModifierId
  ]);

  const comparison = useMemo(
    () =>
      buildModifierComparisonViewModel({
        dataset,
        leftModifierId,
        profile,
        rightModifierId
      }),
    [dataset, leftModifierId, profile, rightModifierId]
  );

  return (
    <section className="profile-comparison" aria-label="Modifier comparison">
      <div className="assignment-group-heading">
        <div>
          <p className="section-label">Compare</p>
          <h3>Modifier comparison</h3>
        </div>
      </div>

      {modifierOptions.length < 2 ? (
        <div className="state-block profile-empty">
          Create or duplicate another modifier to compare assignments.
        </div>
      ) : (
        <>
          <div className="comparison-controls">
            <label>
              <span>Compare</span>
              <select
                aria-label="Compare left modifier"
                value={leftModifierId}
                onChange={(event) => setLeftModifierId(event.target.value)}
              >
                {modifierOptions.map((modifier) => (
                  <option
                    key={modifier.modifier_id}
                    value={modifier.modifier_id}
                  >
                    {modifier.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>With</span>
              <select
                aria-label="Compare right modifier"
                value={rightModifierId}
                onChange={(event) => setRightModifierId(event.target.value)}
              >
                {modifierOptions.map((modifier) => (
                  <option
                    key={modifier.modifier_id}
                    value={modifier.modifier_id}
                  >
                    {modifier.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="comparison-summary" aria-label="Modifier comparison summary">
            <ComparisonCount label="Both unassigned" value={comparison.summary.bothUnassigned} />
            <ComparisonCount label="Left only" value={comparison.summary.leftOnly} />
            <ComparisonCount label="Right only" value={comparison.summary.rightOnly} />
            <ComparisonCount label="Same raw" value={comparison.summary.sameRaw} />
            <ComparisonCount
              label="Same effective"
              value={comparison.summary.sameEffective}
            />
            <ComparisonCount
              label="Different effective"
              value={comparison.summary.differentEffective}
            />
            <ComparisonCount
              label="Dataset unavailable"
              value={comparison.summary.datasetUnavailable}
            />
          </div>

          <div className="comparison-table" aria-label="Modifier comparison table">
            <div className="comparison-row comparison-row-heading">
              <span>Direction</span>
              <span>{comparison.leftModifierLabel} raw</span>
              <span>{comparison.rightModifierLabel} raw</span>
              <span>Status</span>
              <span>Message</span>
            </div>
            {comparison.rows.map((row) => (
              <div className="comparison-row" key={row.directionKey}>
                <span>
                  {row.directionKey} - {row.directionLabel}
                </span>
                <span>{formatOptionalRawCoord(row.leftRawCoord)}</span>
                <span>{formatOptionalRawCoord(row.rightRawCoord)}</span>
                <span>{formatComparisonStatus(row.status)}</span>
                <span>{row.message}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function ComparisonCount({
  label,
  value
}: {
  label: string;
  value: number;
}): ReactElement {
  return (
    <div className="review-count">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function formatOptionalRawCoord(rawCoord: RawCoord | undefined): string {
  return rawCoord === undefined
    ? "unassigned"
    : `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}

function formatComparisonStatus(
  status: ModifierComparisonDirectionStatus
): string {
  return comparisonStatusLabels[status];
}

const comparisonStatusLabels = {
  both_unassigned: "Both unassigned",
  left_only: "Left only",
  right_only: "Right only",
  same_raw: "Same raw coordinate",
  same_effective: "Same effective output",
  different_effective: "Different effective output",
  dataset_unavailable: "Dataset unavailable"
} satisfies Record<ModifierComparisonDirectionStatus, string>;
