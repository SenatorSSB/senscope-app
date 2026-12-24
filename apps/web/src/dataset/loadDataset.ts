import {
  DatasetValidationError,
  indexLoadedDataset,
  loadParsedDatasetBundle,
  type IndexedDataset,
  type ParsedDatasetBundle
} from "@senscope/dataset";
import {
  getStartupPerformanceAttempt,
  markStartupPhase,
  startupPerformanceMarks
} from "../performance/startupPerformance";

export type DatasetArtifactRole = keyof ParsedDatasetBundle;

export type DatasetArtifactUrlDescriptor = {
  datasetId: string;
  label: string;
  artifacts: {
    manifest: string;
    effectiveOutputs: string;
    rawToEffective: string;
    effectiveEquivalence: string;
    derivedMetrics: string;
    fixtureResults: string;
    ruleLegends?: string;
    mapVariants?: string;
    resolvedOutcomeLookups?: string;
    semanticFixtureResults?: string;
    semanticSources?: string;
    semanticMemberships?: string;
    semanticSourceCandidates?: string;
    semanticArtifactAudit?: string;
    semanticValidationResults?: string;
    sourceInventory?: string;
  };
};

export type DatasetLoader = (
  descriptor?: DatasetArtifactUrlDescriptor
) => Promise<IndexedDataset>;

export class DatasetLoadError extends Error {
  readonly artifactRole: DatasetArtifactRole | undefined;
  readonly artifactUrl: string | undefined;
  override readonly cause: unknown;

  constructor(
    message: string,
    options: {
      artifactRole?: DatasetArtifactRole;
      artifactUrl?: string;
      cause: unknown;
    }
  ) {
    super(message);
    this.name = "DatasetLoadError";
    this.artifactRole = options.artifactRole;
    this.artifactUrl = options.artifactUrl;
    this.cause = options.cause;
  }
}

export async function digestBytes(bytes: ArrayBuffer) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
}

export type GeometryHashes = Partial<Record<"effectiveOutputs" | "rawToEffective" | "effectiveEquivalence", string>>;
export async function loadDatasetFromUrls(
  descriptor: DatasetArtifactUrlDescriptor,
  geometryHashes?: GeometryHashes,
): Promise<IndexedDataset> {
  const performanceAttempt = getStartupPerformanceAttempt();
  const artifactTasks = createArtifactTasks(descriptor);
  const settledArtifacts = await Promise.allSettled(
    artifactTasks.map(({ role, url }) => fetchDatasetArtifact(role, url, geometryHashes))
  );

  const firstFailure = settledArtifacts.find(
    (result): result is PromiseRejectedResult => result.status === "rejected"
  );
  if (firstFailure !== undefined) {
    throw firstFailure.reason;
  }

  markStartupPhase(startupPerformanceMarks.artifactsParsed, performanceAttempt);
  const bundle = Object.fromEntries(
    artifactTasks.map(({ role }, index) => [
      role,
      (settledArtifacts[index] as PromiseFulfilledResult<unknown>).value
    ])
  ) as ParsedDatasetBundle;
  try {
    const loadedDataset = loadParsedDatasetBundle(bundle);
    markStartupPhase(startupPerformanceMarks.datasetValidated, performanceAttempt);
    const indexedDataset = indexLoadedDataset(loadedDataset);
    markStartupPhase(startupPerformanceMarks.datasetIndexed, performanceAttempt);
    return indexedDataset;
  } catch (error) {
    const message =
      error instanceof DatasetValidationError
        ? `Dataset validation failed for ${descriptor.datasetId}: ${error.message}`
        : `Dataset indexing failed for ${descriptor.datasetId}`;

    throw new DatasetLoadError(message, {
      cause: error
    });
  }
}

function createArtifactTasks(
  descriptor: DatasetArtifactUrlDescriptor
): Array<{ role: DatasetArtifactRole; url: string }> {
  const requiredRoles: Array<keyof ParsedDatasetBundle> = [
    "manifest",
    "effectiveOutputs",
    "rawToEffective",
    "effectiveEquivalence",
    "derivedMetrics",
    "fixtureResults"
  ];
  const optionalRoles: Array<keyof ParsedDatasetBundle> = [
    "ruleLegends",
    "mapVariants",
    "resolvedOutcomeLookups",
    "semanticFixtureResults",
    "semanticSources",
    "semanticMemberships",
    "semanticSourceCandidates",
    "semanticArtifactAudit",
    "semanticValidationResults",
    "sourceInventory"
  ];

  return [...requiredRoles, ...optionalRoles].flatMap((role) => {
    const url = descriptor.artifacts[role];
    return url === undefined ? [] : [{ role, url }];
  });
}

async function fetchDatasetArtifact(
  artifactRole: DatasetArtifactRole,
  artifactUrl: string,
  geometryHashes?: GeometryHashes,
): Promise<unknown> {
  let response: Response;

  try {
    response = await fetch(artifactUrl);
  } catch (error) {
    throw new DatasetLoadError(
      `Failed to fetch ${artifactRole} artifact from ${artifactUrl}`,
      {
        artifactRole,
        artifactUrl,
        cause: error
      }
    );
  }

  if (!response.ok) {
    throw new DatasetLoadError(
      `Failed to fetch ${artifactRole} artifact from ${artifactUrl}: ${response.status} ${response.statusText}`,
      {
        artifactRole,
        artifactUrl,
        cause: response
      }
    );
  }

  try {
    // Hash geometry during the original read. Optional extensions must never
    // require another copy of the large geometry files or block the base maps.
    if (geometryHashes && crypto.subtle && typeof response.arrayBuffer === "function" &&
        (artifactRole === "effectiveOutputs" || artifactRole === "rawToEffective" || artifactRole === "effectiveEquivalence")) {
      const bytes = await response.arrayBuffer();
      const hash = await digestBytes(bytes).catch(() => undefined);
      if (hash) geometryHashes[artifactRole] = hash;
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    return (await response.json()) as unknown;
  } catch (error) {
    throw new DatasetLoadError(
      `Failed to parse ${artifactRole} artifact from ${artifactUrl} as JSON`,
      {
        artifactRole,
        artifactUrl,
        cause: error
      }
    );
  }
}
