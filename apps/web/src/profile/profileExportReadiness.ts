import type {
  ProfileDiagnostic,
  ProfileDiagnosticsSummary
} from "./profileDiagnostics";
import type {
  ProfileReviewChecklistItem,
  ProfileReviewViewModel
} from "./profileReview";

export type ProfileExportReadinessCategoryId =
  | "export_format"
  | "profile_review"
  | "semantic_review"
  | "dataset_provenance"
  | "information";

export type ProfileExportReadinessActionTargetId =
  | "review"
  | "assignments"
  | "export"
  | "semantic-review"
  | "dataset-provenance";

export type ProfileExportReadinessActionTarget = {
  id: ProfileExportReadinessActionTargetId;
  label: string;
  href: string;
};

export type ProfileExportReadinessItem = {
  id: string;
  status: "ready" | "review" | "blocked" | "info";
  label: string;
  message: string;
  actionTarget: ProfileExportReadinessActionTarget;
};

export type ProfileExportReadinessCategory = {
  id: ProfileExportReadinessCategoryId;
  label: string;
  description: string;
  items: readonly ProfileExportReadinessItem[];
};

export type ProfileExportReadinessViewModel = {
  status: ProfileReviewViewModel["status"];
  statusLabel: string;
  summary: string;
  neutralExportAvailable: boolean;
  neutralExportLabel: string;
  categories: readonly ProfileExportReadinessCategory[];
  reviewItemCount: number;
  blockedItemCount: number;
  infoItemCount: number;
};

const actionTargets = {
  review: {
    id: "review",
    label: "Review summary",
    href: "#review-section"
  },
  assignments: {
    id: "assignments",
    label: "Saved assignments",
    href: "#assignments-section"
  },
  export: {
    id: "export",
    label: "Export actions",
    href: "#export-section"
  },
  semanticReview: {
    id: "semantic-review",
    label: "Semantic review",
    href: "#semantic-review-section"
  },
  datasetProvenance: {
    id: "dataset-provenance",
    label: "Dataset provenance",
    href: "#dataset-provenance-section"
  }
} satisfies Record<string, ProfileExportReadinessActionTarget>;

const categoryDefinitions: readonly Omit<
  ProfileExportReadinessCategory,
  "items"
>[] = [
  {
    id: "export_format",
    label: "Export format",
    description:
      "Checks that download and copy still serialize the app-owned neutral Profile JSON payload with raw coordinates only."
  },
  {
    id: "profile_review",
    label: "Profile review",
    description:
      "Assignment coverage, Neutral 5 visibility, and duplicate-coordinate items worth scanning before download."
  },
  {
    id: "semantic_review",
    label: "Semantic review",
    description:
      "Source-backed output_id review diagnostics kept separate from profile export; missing matches do not invalidate raw profile data."
  },
  {
    id: "dataset_provenance",
    label: "Dataset provenance",
    description:
      "Dataset identity and provenance warnings that can limit derived review details."
  },
  {
    id: "information",
    label: "Information",
    description:
      "Non-blocking context about neutral Profile JSON, app-local state, and review boundaries."
  }
];

const checklistCategoryById: Record<
  string,
  {
    categoryId: ProfileExportReadinessCategoryId;
    actionTarget: ProfileExportReadinessActionTarget;
    reviewStatus?: ProfileExportReadinessItem["status"];
  }
> = {
  "dataset-match": {
    categoryId: "dataset_provenance",
    actionTarget: actionTargets.datasetProvenance
  },
  "has-assignment": {
    categoryId: "profile_review",
    actionTarget: actionTargets.assignments
  },
  "modifier-coverage": {
    categoryId: "profile_review",
    actionTarget: actionTargets.assignments
  },
  "neutral-status": {
    categoryId: "profile_review",
    actionTarget: actionTargets.assignments
  },
  "duplicate-raw": {
    categoryId: "profile_review",
    actionTarget: actionTargets.assignments
  },
  "duplicate-effective": {
    categoryId: "profile_review",
    actionTarget: actionTargets.assignments
  },
  "semantic-assignment-review": {
    categoryId: "semantic_review",
    actionTarget: actionTargets.semanticReview
  },
  "export-format": {
    categoryId: "export_format",
    actionTarget: actionTargets.export,
    reviewStatus: "blocked"
  },
  "import-report": {
    categoryId: "information",
    actionTarget: actionTargets.review
  }
};

export function buildProfileExportReadinessViewModel({
  diagnostics,
  review
}: {
  review: ProfileReviewViewModel;
  diagnostics?: ProfileDiagnosticsSummary;
}): ProfileExportReadinessViewModel {
  const itemsByCategory = new Map<
    ProfileExportReadinessCategoryId,
    ProfileExportReadinessItem[]
  >();

  for (const checklistItem of review.checklist) {
    const mapping = checklistCategoryById[checklistItem.id] ?? {
      categoryId: "information" as const,
      actionTarget: actionTargets.review
    };

    if (checklistItem.status === "pass") {
      if (checklistItem.id === "export-format" || checklistItem.id === "import-report") {
        addItem(itemsByCategory, mapping.categoryId, {
          id: `checklist:${checklistItem.id}`,
          status: checklistItem.id === "export-format" ? "ready" : "info",
          label: checklistItem.label,
          message: checklistItem.message,
          actionTarget: mapping.actionTarget
        });
      }
      continue;
    }

    addItem(itemsByCategory, mapping.categoryId, {
      id: `checklist:${checklistItem.id}`,
      status: mapping.reviewStatus ?? "review",
      label: checklistItem.label,
      message: checklistItem.message,
      actionTarget: mapping.actionTarget
    });
  }

  for (const diagnostic of diagnostics?.diagnostics ?? []) {
    if (diagnostic.kind === "dataset_mismatch") {
      addDiagnosticItem(itemsByCategory, diagnostic, {
        categoryId: "dataset_provenance",
        actionTarget: actionTargets.datasetProvenance
      });
    }
  }

  review.semanticReview.diagnostics.forEach((message, index) => {
    addItem(itemsByCategory, "semantic_review", {
      id: `semantic-diagnostic:${index}:${message}`,
      status: "review",
      label: "Semantic diagnostic",
      message,
      actionTarget: actionTargets.semanticReview
    });
  });

  if (review.semanticReview.available) {
    addItem(itemsByCategory, "information", {
      id: "semantic-review-boundary",
      status: "info",
      label: "Semantic review boundary",
      message: review.semanticReview.note,
      actionTarget: actionTargets.semanticReview
    });
  }

  const categories = categoryDefinitions.map((definition) => ({
    ...definition,
    items: Object.freeze(itemsByCategory.get(definition.id) ?? [])
  }));
  const allItems = categories.flatMap((category) => category.items);
  const reviewItemCount = allItems.filter((item) => item.status === "review").length;
  const blockedItemCount = allItems.filter((item) => item.status === "blocked").length;
  const infoItemCount = allItems.filter(
    (item) => item.status === "info" || item.status === "ready"
  ).length;
  const neutralExportAvailable = !review.checklist.some(
    (item) => item.id === "export-format" && item.status === "review"
  );

  return {
    status: review.status,
    statusLabel: review.statusLabel,
    summary:
      review.status === "ready"
        ? "Download and copy are ready for the app-owned neutral Profile JSON artifact."
        : "Review recommended before download. Non-blocking review items do not change the neutral Profile JSON payload.",
    neutralExportAvailable,
    neutralExportLabel: "App-owned neutral Profile JSON",
    categories: Object.freeze(categories),
    reviewItemCount,
    blockedItemCount,
    infoItemCount
  };
}

function addDiagnosticItem(
  itemsByCategory: Map<ProfileExportReadinessCategoryId, ProfileExportReadinessItem[]>,
  diagnostic: ProfileDiagnostic,
  {
    actionTarget,
    categoryId
  }: {
    categoryId: ProfileExportReadinessCategoryId;
    actionTarget: ProfileExportReadinessActionTarget;
  }
): void {
  addItem(itemsByCategory, categoryId, {
    id: `diagnostic:${diagnostic.kind}:${diagnostic.message}`,
    status: diagnostic.severity === "warning" ? "review" : "info",
    label: formatDiagnosticLabel(diagnostic),
    message: diagnostic.message,
    actionTarget
  });
}

function addItem(
  itemsByCategory: Map<ProfileExportReadinessCategoryId, ProfileExportReadinessItem[]>,
  categoryId: ProfileExportReadinessCategoryId,
  item: ProfileExportReadinessItem
): void {
  const items = itemsByCategory.get(categoryId) ?? [];

  if (items.some((existingItem) => existingItem.id === item.id)) {
    return;
  }

  items.push(item);
  itemsByCategory.set(categoryId, items);
}

function formatDiagnosticLabel(diagnostic: ProfileDiagnostic): string {
  switch (diagnostic.kind) {
    case "dataset_mismatch":
      return "Dataset mismatch";
    case "duplicate_effective_output":
      return "Duplicate effective output";
    case "duplicate_raw_coord":
      return "Duplicate raw coordinate";
    case "empty_modifier":
      return "Empty modifier";
    case "unassigned_neutral":
      return "Unassigned neutral";
  }
}
