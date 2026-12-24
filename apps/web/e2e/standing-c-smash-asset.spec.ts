import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("the beta serves the exact compiled Standing C-Smash gameplay asset", async ({ request }) => {
  const asset = "ssbu-13.0.1-gc-right-stick/standing-c-smash-general.v1.json";
  const compiled = await readFile(new URL(`../../../data/compiled/${asset}`, import.meta.url));
  const response = await request.get(`/datasets/${asset}`);
  expect(response.ok()).toBe(true);
  expect((await response.body()).equals(compiled)).toBe(true);
});
