import type {
  ManualParamsResolverFixture,
  ManualParamsResolverFixtureEntry
} from "./manualParamsResolverFixtures";

export const knownSpecialRegionOutputIds = ["left_stick:09580"] as const;

export const manualSpecialResolverFixtureSeed: ManualParamsResolverFixture = {
  fixtureId: "manual-special-left-stick-v0",
  fixtureVersion: 1,
  label: "Manual SPECIAL / LEFT_STICK params-derived resolver seed",
  description:
    "Experimental manually encoded resolver seed for SPECIAL action selection contexts based on params-derived workbook/manual-test evidence.",
  game: "SSBU",
  gameVersion: "13.0.1",
  inputSource: "LEFT_STICK",
  situations: [
    {
      situationId: "standing",
      label: "Standing",
      tier: "CORE",
      defaultVisible: true,
      applicableActionFamilies: ["SPECIAL"],
      notes: []
    },
    {
      situationId: "crouching",
      label: "Crouching",
      tier: "CORE",
      defaultVisible: true,
      applicableActionFamilies: ["SPECIAL"],
      notes: []
    },
    {
      situationId: "airborne",
      label: "Airborne",
      tier: "CORE",
      defaultVisible: true,
      applicableActionFamilies: ["SPECIAL"],
      notes: []
    }
  ],
  bundles: [
    {
      bundleId: "special_action_common_contexts",
      label: "Common special-action contexts",
      tier: "CORE",
      defaultVisible: true,
      situations: ["standing", "crouching", "airborne"],
      actionFamilies: ["SPECIAL"],
      intendedUse:
        "Check whether a modifier gives the desired special action across ordinary grounded and airborne contexts.",
      notes: []
    }
  ],
  evidence: [
    {
      evidenceId: "manual-test-standing-weak-side-b-sbd-66-neg55",
      evidence: {
        kind: "manual_in_game_test",
        testId: "standing-weak-side-b-sbd-66-neg55",
        observedOutcome: "Standing weak Side-B at SBD (66,-55).",
        outputId: "left_stick:09580",
        context: {
          game: "SSBU",
          inputSource: "LEFT_STICK",
          situation: "standing",
          actionFamily: "SPECIAL"
        },
        notes: [
          "Documented in D-068 as SBD (66,-55), effective (101,-79).",
          "Raw coordinate resolved through committed dataset lookup as (194,73) -> left_stick:09580."
        ]
      }
    },
    {
      evidenceId: "manual-test-crouching-weak-side-b-sbd-66-neg55",
      evidence: {
        kind: "manual_in_game_test",
        testId: "crouching-weak-side-b-sbd-66-neg55",
        observedOutcome: "Crouching weak Side-B at SBD (66,-55).",
        outputId: "left_stick:09580",
        context: {
          game: "SSBU",
          inputSource: "LEFT_STICK",
          situation: "crouching",
          actionFamily: "SPECIAL"
        },
        notes: [
          "Documented in D-068 as SBD (66,-55), effective (101,-79).",
          "Raw coordinate resolved through committed dataset lookup as (194,73) -> left_stick:09580."
        ]
      }
    },
    {
      evidenceId: "manual-test-airborne-down-b-sbd-66-neg55",
      evidence: {
        kind: "manual_in_game_test",
        testId: "airborne-down-b-sbd-66-neg55",
        observedOutcome: "Airborne Down-B at SBD (66,-55).",
        outputId: "left_stick:09580",
        context: {
          game: "SSBU",
          inputSource: "LEFT_STICK",
          situation: "airborne",
          actionFamily: "SPECIAL"
        },
        notes: [
          "Documented in D-068 as SBD (66,-55), effective (101,-79).",
          "Raw coordinate resolved through committed dataset lookup as (194,73) -> left_stick:09580."
        ]
      }
    },
    {
      evidenceId: "workbook-derived-special-overlap-region-note",
      evidence: {
        kind: "workbook_cell_region",
        workbookPath: "manual checks workbook / Ultimate params notes",
        sheetName: "Specials",
        label: "Down/Side-B overlap region",
        notes: [
          "Exact workbook sheet/cell references are not encoded yet.",
          "The seed records the documented single output_id only, not complete region membership."
        ]
      }
    }
  ],
  resolvers: [
    resolverEntry({
      resolverId: "manual-special-standing-left-stick-v0",
      label: "Standing SPECIAL resolver seed",
      situation: "standing",
      evidenceRefs: [
        "manual-test-standing-weak-side-b-sbd-66-neg55",
        "workbook-derived-special-overlap-region-note"
      ],
      direction: "SIDE",
      strength: "WEAK",
      notes: ["Standing resolves the documented overlap output to weak Side-B."]
    }),
    resolverEntry({
      resolverId: "manual-special-crouching-left-stick-v0",
      label: "Crouching SPECIAL resolver seed",
      situation: "crouching",
      evidenceRefs: [
        "manual-test-crouching-weak-side-b-sbd-66-neg55",
        "workbook-derived-special-overlap-region-note"
      ],
      direction: "SIDE",
      strength: "WEAK",
      notes: ["Crouching resolves the documented overlap output to weak Side-B."]
    }),
    resolverEntry({
      resolverId: "manual-special-airborne-left-stick-v0",
      label: "Airborne SPECIAL resolver seed",
      situation: "airborne",
      evidenceRefs: [
        "manual-test-airborne-down-b-sbd-66-neg55",
        "workbook-derived-special-overlap-region-note"
      ],
      direction: "DOWN",
      notes: ["Airborne resolves the documented overlap output to Down-B."]
    })
  ],
  notes: [
    "Experimental app-local source fixture seed, not generated semantic truth.",
    "Encoded output_id membership is limited to left_stick:09580 from the documented SBD (66,-55) manual-test point.",
    "The broader Side-B/Down-B region output_id membership remains unresolved."
  ]
};

type ResolverEntryArgs = {
  resolverId: string;
  label: string;
  situation: string;
  evidenceRefs: readonly string[];
  direction: "SIDE" | "DOWN";
  strength?: "WEAK";
  notes: readonly string[];
};

function resolverEntry(args: ResolverEntryArgs): ManualParamsResolverFixtureEntry {
  return {
    resolverId: args.resolverId,
    label: args.label,
    situation: args.situation,
    actionFamily: "SPECIAL",
    rules: [
      {
        ruleId: `${args.situation}-documented-overlap-output`,
        label: "Documented SBD (66,-55) overlap output",
        priority: 10,
        predicate: {
          kind: "output_id_set",
          outputIds: knownSpecialRegionOutputIds
        },
        outcome: {
          family: "SPECIAL",
          direction: args.direction,
          ...(args.strength === undefined ? {} : { strength: args.strength })
        },
        represents: "final_outcome",
        notes: [
          "Narrow seed for the documented output_id only; not complete region membership."
        ]
      }
    ],
    evidenceRefs: args.evidenceRefs,
    validation: {
      status: "validated_by_manual_test",
      represents: "final_outcome",
      scope: "single_output_id",
      notes: [
        "Manual validation applies to documented SBD (66,-55) / output_id left_stick:09580 only."
      ]
    },
    notes: args.notes
  };
}
