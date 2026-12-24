import { readFile } from "node:fs/promises";
import { test } from "node:test";
import assert from "node:assert/strict";
import { MEMBERSHIP_FILE, canonicalMembershipBytes, formatChecksumMismatches, sha256Membership, validateMembershipArtifact } from "./check_membership_checksums.mjs";

const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
const clone = (value) => structuredClone(value);
const lexical = (left, right) => left < right ? -1 : left > right ? 1 : 0;

async function firstEligible() {
  const artifact = await readJson(MEMBERSHIP_FILE);
  const effective = await readJson("data/compiled/ssbu-13.0.1-gc-left-stick/effective_outputs.left_stick.json");
  const known = new Set(effective.effective_outputs.map(({ output_id }) => output_id));
  const selected = [...artifact.semantic_memberships].sort((left, right) => lexical(left.membership_id, right.membership_id)).find((membership) => membership.output_ids.length >= 2 && new Set(membership.output_ids).size >= 2 && [...known].some((id) => !membership.output_ids.includes(id)));
  assert.ok(selected);
  return { artifact, known: [...known], selected };
}

test("canonical bytes are newline-joined UTF-8 with no trailing newline", () => {
  assert.deepEqual([...canonicalMembershipBytes(["a", "ä", "c"])].slice(-3), [164, 10, 99]);
  assert.equal(sha256Membership(["a", "b"]), "7e18f737311b2dc3b2f269dd78396b0351f14fb66efa879f768cb23181883c78");
});

test("the committed membership artifact passes", async () => {
  const artifact = await readJson(MEMBERSHIP_FILE);
  assert.deepEqual(validateMembershipArtifact(artifact).mismatches, []);
  assert.equal(artifact.semantic_memberships.length, 227);
});

test("lexical first eligible reorder control preserves shape and fails only checksum", async () => {
  const { artifact, known, selected } = await firstEligible();
  assert.ok(selected.output_ids.every((id) => known.includes(id)));
  const mutated = clone(artifact);
  const target = mutated.semantic_memberships.find(({ membership_id }) => membership_id === selected.membership_id);
  [target.output_ids[0], target.output_ids[1]] = [target.output_ids[1], target.output_ids[0]];
  assert.equal(target.output_id_count, selected.output_id_count);
  assert.equal(new Set(target.output_ids).size, target.output_ids.length);
  const result = validateMembershipArtifact(mutated);
  assert.deepEqual(result.mismatches.map(({ membership_id }) => membership_id), [selected.membership_id]);
  assert.equal(formatChecksumMismatches(result.mismatches), `${selected.membership_id}: expected ${selected.output_ids_sha256}, actual ${sha256Membership(target.output_ids)}`);
});

test("lexical first eligible known-output replacement preserves shape and fails only checksum", async () => {
  const { artifact, known, selected } = await firstEligible();
  assert.ok(selected.output_ids.every((id) => known.includes(id)));
  const replacement = known.filter((id) => !selected.output_ids.includes(id)).sort(lexical)[0];
  const mutated = clone(artifact);
  const target = mutated.semantic_memberships.find(({ membership_id }) => membership_id === selected.membership_id);
  target.output_ids[0] = replacement;
  assert.equal(target.output_id_count, selected.output_id_count);
  assert.equal(new Set(target.output_ids).size, target.output_ids.length);
  const result = validateMembershipArtifact(mutated);
  assert.deepEqual(result.mismatches.map(({ membership_id }) => membership_id), [selected.membership_id]);
  assert.equal(formatChecksumMismatches(result.mismatches), `${selected.membership_id}: expected ${selected.output_ids_sha256}, actual ${sha256Membership(target.output_ids)}`);
});
