import {createHash} from "node:crypto";
import {existsSync, readFileSync} from "node:fs";
import {join} from "node:path";

// A projection references the original rule digest. The public evidence
// excerpt has a separate byte identity and preserves the approved rules.
const excerpts: Record<string, readonly [string,string]> = {
  "docs/project/P3_B56_GROUNDED_ATTACK_NEUTRAL_BOUNDARY_MISMATCH_DIAGNOSIS_AND_CORRECTION.md": [
    "84d0313c58294d7d591980d1b671567e951e3637e4682a0fd64c11bb282e9546",
    "060162d1a39ecdaa7d380398eecd8d59309ae993e71af66a28ff3de5832a2cac"],
  "docs/project/P3_B57_NO_SMASH_PROVENANCE_PROMOTION_FROM_EXACT_CLEAN_GROUNDED_ATTACK_VALIDATION.md": [
    "97794a0feacc46e433a386841cc95858c09827884629f51eb37611de6e9cf8b5",
    "0f6b41271183795f28b7db8dfe920a8de1b5bfb2d146ee00d856a35d99cc2399"],
  "docs/dataset/DATASET_RESEARCH_FINDINGS_2026-05-10.md": [
    "ceafaa5863cef8789797cffbb4de11f10607c5fb2b0c2f7b320f199ab26e5e7b",
    "510b72db8d88afb74934ceb1fd243d0addf831bd418b6be2eb37637d0ffdb9ef"],
  "docs/research/AERIAL_ATTACK_SELECTION_FRAME_ONE_APPROVAL_2026-12-05.md": [
    "688647e2db69314e328faee6798f1b068e6134c71429e54c6cf53a8cc91b07b5",
    "a699b286d75792f2d594418c5604ceaa6014569f50b3c389ea3eff155c5c139b"],
  "docs/research/SPECIAL_ACTION_SELECTION_FRAME_ONE_APPROVAL_2026-11-29.md": [
    "1b32faf26b4506e742bdb93aa37cb56c4ac29a67672b5af55488b847780e88e7",
    "54d79f6b6a66b35acbf7f1ba7c8597ddaa24c002a8dbff4420968024aa7a1ba0"]
};
const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");

export function verifyProjectionReference(repo: string, path: string, digest: string) {
  const local = join(repo, path);
  if (path.startsWith("data/source/") && !existsSync(local)) {
    // The workbook identities are provenance. Projection replay consumes
    // the compiled geometry and approved rule implementations.
    const inventory = readFileSync(join(repo,"data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json"));
    if (sha(inventory) !== "71ea6e2e95937a9773a2a59e3f1ea87d55b158c3064ed1dce5bfce6016d6352a")
      throw Error("Input inventory mismatch");
    const entry = JSON.parse(inventory.toString()).files.find((f:{path:string}) => "data/source/"+f.path === path);
    if (!entry || entry.sha256 !== digest) throw Error("Workbook identity mismatch: "+path);
    return "";
  }
  const bytes = readFileSync(local);
  const excerpt = excerpts[path];
  if ((excerpt && excerpt[0] !== digest) || sha(bytes) !== (excerpt?.[1] ?? digest))
    throw Error("Projection source mismatch: "+path);
  return bytes.toString("utf8");
}
