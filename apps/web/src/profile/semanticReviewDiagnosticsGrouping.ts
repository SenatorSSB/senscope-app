import type { ProfileSemanticReview } from "./profileSemanticReview";

type DiagnosticBucketKey =
  | "unresolved_output_id"
  | "no_smash_unavailable"
  | "movement_unavailable"
  | "other";

const bucketOrder: readonly DiagnosticBucketKey[] = [
  "unresolved_output_id",
  "no_smash_unavailable",
  "movement_unavailable",
  "other"
];

const bucketLabels: Record<DiagnosticBucketKey, string> = {
  unresolved_output_id: "Unresolved output_id",
  no_smash_unavailable: "No-smash unavailable",
  movement_unavailable: "Movement source/membership unavailable",
  other: "Other semantic diagnostics"
};

export type GroupedSemanticDiagnostics = {
  summary: {
    unresolvedOutputIdCount: number;
    noSmashUnavailableCount: number;
    movementUnavailableCount: number;
    otherCount: number;
  };
  groups: readonly {
    key: DiagnosticBucketKey;
    label: string;
    totalCount: number;
    diagnostics: readonly string[];
  }[];
  cap: number;
  totalCount: number;
  shownCount: number;
  hiddenCount: number;
};

export function groupProfileSemanticDiagnostics(args: {
  semanticReview: ProfileSemanticReview;
  cap?: number;
}): GroupedSemanticDiagnostics {
  const cap = Math.max(1, args.cap ?? 8);
  const items = buildDiagnosticItems(args.semanticReview);
  const shownItems = items.slice(0, cap);
  const totalCountByBucket = new Map<DiagnosticBucketKey, number>(
    bucketOrder.map((key) => [key, 0])
  );
  const shownByBucket = new Map<DiagnosticBucketKey, string[]>(
    bucketOrder.map((key) => [key, []])
  );

  for (const item of items) {
    const current = totalCountByBucket.get(item.bucket) ?? 0;
    totalCountByBucket.set(item.bucket, current + 1);
  }

  for (const item of shownItems) {
    const list = shownByBucket.get(item.bucket);
    if (list === undefined) {
      continue;
    }

    list.push(item.text);
  }

  const groups = bucketOrder
    .filter((bucket) => (totalCountByBucket.get(bucket) ?? 0) > 0)
    .map((bucket) => ({
      key: bucket,
      label: bucketLabels[bucket],
      totalCount: totalCountByBucket.get(bucket) ?? 0,
      diagnostics: Object.freeze([...(shownByBucket.get(bucket) ?? [])])
    }));

  return {
    summary: {
      unresolvedOutputIdCount: totalCountByBucket.get("unresolved_output_id") ?? 0,
      noSmashUnavailableCount: totalCountByBucket.get("no_smash_unavailable") ?? 0,
      movementUnavailableCount: totalCountByBucket.get("movement_unavailable") ?? 0,
      otherCount: totalCountByBucket.get("other") ?? 0
    },
    groups: Object.freeze(groups),
    cap,
    totalCount: items.length,
    shownCount: shownItems.length,
    hiddenCount: Math.max(0, items.length - shownItems.length)
  };
}

function buildDiagnosticItems(
  semanticReview: ProfileSemanticReview
): readonly {
  bucket: DiagnosticBucketKey;
  text: string;
}[] {
  const structuredItems = semanticReview.assignments.flatMap((assignment) =>
    assignment.inspection.diagnostics.map((diagnostic) => ({
      bucket: classifyDiagnosticCode(diagnostic.code),
      text: `${assignment.modifierLabel} / ${assignment.directionKey}: ${diagnostic.message}`
    }))
  );

  if (structuredItems.length > 0) {
    return structuredItems;
  }

  return semanticReview.diagnostics
    .filter((diagnostic) => diagnostic !== "none")
    .map((diagnostic) => ({
      bucket: classifyDiagnosticText(diagnostic),
      text: diagnostic
    }));
}

function classifyDiagnosticCode(code: string): DiagnosticBucketKey {
  switch (code) {
    case "assignment_output_id_missing":
      return "unresolved_output_id";
    case "no_smash_membership_unavailable":
      return "no_smash_unavailable";
    case "movement_source_unavailable":
    case "movement_membership_unavailable":
      return "movement_unavailable";
    default:
      return "other";
  }
}

function classifyDiagnosticText(diagnostic: string): DiagnosticBucketKey {
  const normalized = diagnostic.toLowerCase();

  if (normalized.includes("output_id") && normalized.includes("unresolved")) {
    return "unresolved_output_id";
  }

  if (
    normalized.includes("could not be resolved to a dataset output_id") ||
    normalized.includes("output_id missing")
  ) {
    return "unresolved_output_id";
  }

  if (normalized.includes("no-smash") && normalized.includes("unavailable")) {
    return "no_smash_unavailable";
  }

  if (
    normalized.includes("movement source") ||
    normalized.includes("movement membership") ||
    normalized.includes("standing grounded movement source")
  ) {
    return "movement_unavailable";
  }

  return "other";
}
