import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const MEMBERSHIP_FILE = "data/compiled/ssbu-13.0.1-gc-left-stick/semantic_memberships.left_stick.json";

export function canonicalMembershipBytes(outputIds) {
  if (!Array.isArray(outputIds) || outputIds.some((outputId) => typeof outputId !== "string")) {
    throw new Error("output_ids must be an array of strings");
  }
  return Buffer.from(outputIds.join("\n"), "utf8");
}

export function sha256Membership(outputIds) {
  return createHash("sha256").update(canonicalMembershipBytes(outputIds)).digest("hex");
}

export function formatChecksumMismatches(mismatches) {
  return mismatches.map(({ membership_id, expected, actual }) => `${membership_id}: expected ${expected}, actual ${actual}`).join("; ");
}

export function validateMembershipArtifact(artifact) {
  if (!artifact || !Array.isArray(artifact.semantic_memberships)) {
    throw new Error("semantic_memberships must be an array");
  }
  const seenMembershipIds = new Set();
  const mismatches = [];
  for (const membership of artifact.semantic_memberships) {
    if (!membership || typeof membership.membership_id !== "string" || !membership.membership_id) {
      throw new Error("each membership must have a non-empty membership_id");
    }
    if (seenMembershipIds.has(membership.membership_id)) throw new Error(`duplicate membership_id: ${membership.membership_id}`);
    seenMembershipIds.add(membership.membership_id);
    if (!Array.isArray(membership.output_ids) || membership.output_ids.length === 0 || membership.output_ids.some((outputId) => typeof outputId !== "string" || !outputId)) {
      throw new Error(`invalid output_ids for membership ${membership.membership_id}`);
    }
    if (new Set(membership.output_ids).size !== membership.output_ids.length) throw new Error(`duplicate output_id for membership ${membership.membership_id}`);
    if (membership.output_id_count !== membership.output_ids.length) throw new Error(`output_id_count mismatch for membership ${membership.membership_id}`);
    if (!/^[0-9a-f]{64}$/.test(membership.output_ids_sha256)) throw new Error(`invalid output_ids_sha256 for membership ${membership.membership_id}`);
    const actual = sha256Membership(membership.output_ids);
    if (actual !== membership.output_ids_sha256) mismatches.push({ membership_id: membership.membership_id, expected: membership.output_ids_sha256, actual });
  }
  return { membership_count: artifact.semantic_memberships.length, mismatches };
}

export async function checkMembershipFile(filePath = MEMBERSHIP_FILE) {
  let artifact;
  try {
    artifact = JSON.parse(await readFile(filePath, "utf8"));
  } catch {
    throw new Error("could not read or parse membership artifact");
  }
  const result = validateMembershipArtifact(artifact);
  if (result.mismatches.length > 0) {
    throw new Error(`membership checksum mismatch (${formatChecksumMismatches(result.mismatches)})`);
  }
  return result;
}

async function main() {
  const result = await checkMembershipFile(path.resolve(process.cwd(), MEMBERSHIP_FILE));
  console.log(`Membership checksums passed: ${result.membership_count} memberships`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`Membership checksums failed: ${error.message}`);
    process.exitCode = 1;
  });
}
