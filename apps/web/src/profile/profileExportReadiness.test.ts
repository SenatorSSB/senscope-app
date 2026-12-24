import { describe, expect, it } from "vitest";
import { createDefaultProfile } from ".";
import { buildProfileDiagnostics } from "./profileDiagnostics";
import { buildProfileExportReadinessViewModel } from "./profileExportReadiness";
import type { ProfileReviewViewModel } from "./profileReview";
import {
  createDefaultProfileWithKnownAssignment,
  createProfileReviewFixturePair,
  createProfileReviewViewModelFixture,
  loadDefaultProfileTestDatasetFixture
} from "./testProfileReviewFixtures";

describe("profile export readiness view model", () => {
  it("groups a ready profile as exportable with informational items", () => {
    const dataset = loadDefaultProfileTestDatasetFixture();
    const profile = createDefaultProfileWithKnownAssignment({
      dataset
    });
    const review = createProfileReviewViewModelFixture({
      dataset,
      profile
    });
    const readiness = buildProfileExportReadinessViewModel({
      review: makeReadyReview(review),
      diagnostics: buildProfileDiagnostics(profile, dataset)
    });

    expect(readiness.status).toBe("ready");
    expect(readiness.neutralExportAvailable).toBe(true);
    expect(readiness.reviewItemCount).toBe(0);
    expect(readiness.neutralExportLabel).toBe("App-owned neutral Profile JSON");
    expect(readiness.summary).toBe(
      "Download and copy are ready for the app-owned neutral Profile JSON artifact."
    );
    expect(findCategory(readiness, "export_format").items).toMatchObject([
      {
        status: "ready",
        label: "Export format",
        actionTarget: {
          href: "#export-section"
        }
      }
    ]);
    expect(findCategory(readiness, "information").items.length).toBeGreaterThan(0);
  });

  it("groups missing assignments as profile review items with assignment actions", () => {
    const fixture = createProfileReviewFixturePair({
      includeKnownAssignment: false,
      includeUnresolvedAssignment: false
    });
    const readiness = buildProfileExportReadinessViewModel({
      review: fixture.review,
      diagnostics: buildProfileDiagnostics(fixture.profile, fixture.dataset)
    });
    const profileItems = findCategory(readiness, "profile_review").items;

    expect(readiness.status).toBe("review_recommended");
    expect(readiness.neutralExportAvailable).toBe(true);
    expect(profileItems.map((item) => item.label)).toEqual([
      "At least one assignment",
      "Modifier coverage",
      "Neutral visibility/status"
    ]);
    expect(profileItems.every((item) => item.actionTarget.href === "#assignments-section")).toBe(
      true
    );
  });

  it("groups dataset mismatches under dataset provenance", () => {
    const dataset = loadDefaultProfileTestDatasetFixture();
    const profile = createDefaultProfile("other-dataset");
    const diagnostics = buildProfileDiagnostics(profile, dataset);
    const review = createProfileReviewViewModelFixture({
      dataset,
      profile
    });
    const readiness = buildProfileExportReadinessViewModel({
      review,
      diagnostics
    });
    const datasetItems = findCategory(readiness, "dataset_provenance").items;

    expect(datasetItems.map((item) => item.label)).toEqual([
      "Dataset match",
      "Dataset mismatch"
    ]);
    expect(
      datasetItems.every(
        (item) => item.actionTarget.href === "#dataset-provenance-section"
      )
    ).toBe(true);
  });

  it("groups semantic diagnostics separately from export format readiness", () => {
    const fixture = createProfileReviewFixturePair();
    const review = makeExportableReview(fixture.review);
    const readiness = buildProfileExportReadinessViewModel({
      review,
      diagnostics: buildProfileDiagnostics(fixture.profile, fixture.dataset)
    });
    const semanticItems = findCategory(readiness, "semantic_review").items;

    expect(semanticItems.some((item) => item.label === "Semantic diagnostic")).toBe(
      true
    );
    expect(findCategory(readiness, "semantic_review").description).toContain(
      "missing matches do not invalidate raw profile data"
    );
    expect(
      semanticItems.every((item) => item.actionTarget.href === "#semantic-review-section")
    ).toBe(true);
    expect(findCategory(readiness, "export_format").items[0]?.status).toBe("ready");
  });

  it("keeps category ordering deterministic", () => {
    const fixture = createProfileReviewFixturePair();
    const readiness = buildProfileExportReadinessViewModel({
      review: fixture.review
    });

    expect(readiness.categories.map((category) => category.id)).toEqual([
      "export_format",
      "profile_review",
      "semantic_review",
      "dataset_provenance",
      "information"
    ]);
  });
});

function findCategory(
  readiness: ReturnType<typeof buildProfileExportReadinessViewModel>,
  id: ReturnType<typeof buildProfileExportReadinessViewModel>["categories"][number]["id"]
) {
  const category = readiness.categories.find((candidate) => candidate.id === id);
  if (category === undefined) {
    throw new Error(`missing category ${id}`);
  }

  return category;
}

function makeReadyReview(review: ProfileReviewViewModel): ProfileReviewViewModel {
  return {
    ...makeExportableReview(review),
    status: "ready",
    statusLabel: "Ready",
    statusMessage: "Ready to export app-owned neutral Profile JSON.",
    semanticReview: {
      ...review.semanticReview,
      diagnostics: []
    },
    checklist: review.checklist.map((item) => ({
      ...item,
      status: "pass" as const
    }))
  };
}

function makeExportableReview(
  review: ProfileReviewViewModel
): ProfileReviewViewModel {
  return {
    ...review,
    checklist: review.checklist.map((item) =>
      item.id === "export-format"
        ? {
            ...item,
            status: "pass" as const,
            message: "Download and copy use the app-owned neutral Profile JSON payload."
          }
        : item
    )
  };
}
