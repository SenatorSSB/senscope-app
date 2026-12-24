import { describe, expect, it } from "vitest";
import { validateManualParamsResolverFixture } from "./manualParamsResolverFixtures";
import {
  knownSpecialRegionOutputIds,
  manualSpecialResolverFixtureSeed
} from "./manualSpecialResolverFixtureSeed";
import {
  getManualSpecialResolverExpansionOutputIds,
  manualSpecialResolverExpansionCanPromote,
  manualSpecialResolverExpansionStatus
} from "./manualSpecialResolverExpansionStatus";

describe("manualSpecialResolverExpansionStatus", () => {
  it("records that broader membership remains unresolved", () => {
    expect(manualSpecialResolverExpansionStatus).toMatchObject({
      status: "blocked",
      reason:
        "No reliable broader SPECIAL overlap-region membership source is available yet."
    });
    expect(manualSpecialResolverExpansionStatus.notes.join(" ")).toContain(
      "No output IDs are added without source evidence."
    );
  });

  it("keeps the A20 seed as single_output_id only", () => {
    expect(manualSpecialResolverExpansionStatus.fixtureId).toBe(
      manualSpecialResolverFixtureSeed.fixtureId
    );
    expect(manualSpecialResolverExpansionStatus.validationScope).toBe(
      "single_output_id"
    );
    expect(validateManualParamsResolverFixture(manualSpecialResolverFixtureSeed).valid).toBe(
      true
    );
  });

  it("does not add extra output IDs without source evidence", () => {
    expect(getManualSpecialResolverExpansionOutputIds()).toEqual([
      ...knownSpecialRegionOutputIds
    ]);
    expect(manualSpecialResolverExpansionStatus.resolvedOutputIds).toHaveLength(1);
    expect(manualSpecialResolverExpansionCanPromote()).toBe(false);
  });
});
