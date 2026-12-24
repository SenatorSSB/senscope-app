import { loadRightStickGeometryBundle, type RightStickGeometryBundle } from "@senscope/dataset";
import { rightStickGeometryDatasetId, rightStickProjectionGeometrySha256 } from "@senscope/domain";

export const betaRightStickGeometry = {
  datasetId: rightStickGeometryDatasetId,
  artifactUrl: `${import.meta.env.BASE_URL}datasets/${rightStickGeometryDatasetId}/geometry.v1.json`
} as const;

export async function fetchBetaRightStickGeometryBytes(): Promise<ArrayBuffer> {
  const response = await fetch(betaRightStickGeometry.artifactUrl);
  if (!response.ok) {
    throw new Error(`Right-stick geometry request failed with HTTP ${response.status}`);
  }
  return response.arrayBuffer();
}

export async function loadBetaRightStickGeometryAsset(): Promise<{ geometry: RightStickGeometryBundle; bytes: ArrayBuffer }> {
  const bytes = await fetchBetaRightStickGeometryBytes();
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));
  const hex = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
  if (hex !== rightStickProjectionGeometrySha256) {
    throw new Error("Right-stick geometry does not match the approved D-093 asset");
  }
  const geometry = loadRightStickGeometryBundle(JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(bytes)));
  return { geometry, bytes };
}

export async function loadBetaRightStickGeometry(): Promise<RightStickGeometryBundle> {
  return (await loadBetaRightStickGeometryAsset()).geometry;
}
