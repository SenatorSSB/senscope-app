import {
  loadRightStickParameterProjectionsBundle,
  type RightStickParameterProjectionsBundle
} from "@senscope/dataset";
import { betaRightStickGeometry, fetchBetaRightStickGeometryBytes } from "./rightStickGeometry";

export const betaRightStickParameterProjections = {
  datasetId: betaRightStickGeometry.datasetId,
  artifactUrl: `${import.meta.env.BASE_URL}datasets/${betaRightStickGeometry.datasetId}/parameter-projections.v1.json`
} as const;

export async function loadBetaRightStickParameterProjections(geometryBytes?: ArrayBuffer): Promise<RightStickParameterProjectionsBundle> {
  const [projection, geometry] = await Promise.all([
    fetch(betaRightStickParameterProjections.artifactUrl),
    geometryBytes ?? fetchBetaRightStickGeometryBytes()
  ]);
  if (!projection.ok) {
    throw new Error(`Right-stick parameter projections request failed with HTTP ${projection.status}`);
  }
  return loadRightStickParameterProjectionsBundle(await projection.arrayBuffer(), geometry);
}
