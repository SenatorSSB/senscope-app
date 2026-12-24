import {
  loadRightStickStandingCSmashGameplayBundle,
  type RightStickStandingCSmashGameplayBundle
} from "@senscope/dataset";
import { betaRightStickGeometry, fetchBetaRightStickGeometryBytes } from "./rightStickGeometry";

export const betaRightStickStandingCSmash = {
  datasetId: betaRightStickGeometry.datasetId,
  artifactUrl: `${import.meta.env.BASE_URL}datasets/${betaRightStickGeometry.datasetId}/standing-c-smash-general.v1.json`
} as const;

export async function loadBetaRightStickStandingCSmash(geometryBytes?: ArrayBuffer): Promise<RightStickStandingCSmashGameplayBundle> {
  const [gameplay, geometry] = await Promise.all([
    fetch(betaRightStickStandingCSmash.artifactUrl),
    geometryBytes ?? fetchBetaRightStickGeometryBytes()
  ]);
  if (!gameplay.ok) {
    throw new Error(`Standing C-Smash gameplay request failed with HTTP ${gameplay.status}`);
  }
  return loadRightStickStandingCSmashGameplayBundle(await gameplay.json(), geometry);
}
