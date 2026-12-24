import type { MapVariant, SemanticFixtureResult } from "@senscope/domain";

export type SemanticPngRole =
  | "semantic_source"
  | "regression_fixture"
  | "visual_artifact_shadowed"
  | "unknown_png_role";

const SHADOWED_STANDALONE_PNG_PATH_MARKER = "/Maps/With Restrictor Gate/";
const SEMANTIC_STANDALONE_PNG_PATH_MARKER = "/Maps/Without Restrictor Gate/";

const VALID_ROLES = new Set<SemanticPngRole>([
  "semantic_source",
  "regression_fixture",
  "visual_artifact_shadowed",
  "unknown_png_role"
]);

export function classifySemanticPngRole(args: {
  mapVariant?: MapVariant;
  semanticFixtureResult?: SemanticFixtureResult;
  fallbackPaths?: readonly string[];
}): SemanticPngRole {
  const declaredRole =
    args.semanticFixtureResult?.png_role ?? args.mapVariant?.png_role;
  if (declaredRole !== undefined && VALID_ROLES.has(declaredRole)) {
    return declaredRole;
  }

  const paths = [
    ...(args.mapVariant?.png_paths ?? []),
    ...(args.semanticFixtureResult?.png_path === undefined
      ? []
      : [args.semanticFixtureResult.png_path]),
    ...(args.fallbackPaths ?? [])
  ];

  if (paths.some((path) => isShadowedStandalonePngPath(path))) {
    return "visual_artifact_shadowed";
  }
  if (paths.some((path) => isSemanticStandalonePngPath(path))) {
    return "semantic_source";
  }

  return "unknown_png_role";
}

export function isShadowedStandalonePngRole(role: SemanticPngRole): boolean {
  return role === "visual_artifact_shadowed";
}

function isShadowedStandalonePngPath(path: string): boolean {
  const normalizedPath = normalizePath(path);
  return normalizedPath.includes(normalizePath(SHADOWED_STANDALONE_PNG_PATH_MARKER));
}

function isSemanticStandalonePngPath(path: string): boolean {
  const normalizedPath = normalizePath(path);
  return normalizedPath.includes(normalizePath(SEMANTIC_STANDALONE_PNG_PATH_MARKER));
}

function normalizePath(path: string): string {
  return path.replaceAll("\\", "/").replace(/\s*\/\s*/g, "/").trim();
}
