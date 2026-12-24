import { addNamedModifier, authoringDiagnostics, chooseTaxonomyOption, neutralAttack, openNewModifierStudy } from "./fixtures/profile-ide-designer";
import { expect, test, type Page } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import { basename as fileName, join, resolve } from "node:path";
import {
  assertDefaultLeftStickDatasetBuildParity,
  defaultLeftStickDatasetArtifactInventory,
  matchDefaultLeftStickDatasetArtifactFilename
} from "../src/dataset/defaultDatasetInventory";
import {
  profileSemanticReviewReportDownloadFilename,
  profileSemanticReviewVisibleReportDownloadFilename
} from "../src/profile/profileSemanticReviewReport";

async function assertLocalDefaultDatasetBuildParity(): Promise<void> {
  const assetRoot = resolve("apps/web/dist/assets");
  const builtAssets = (await readdir(assetRoot, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map(async (entry) => ({
      path: join(assetRoot, entry.name),
      bytes: new Uint8Array(await readFile(join(assetRoot, entry.name)))
    }));
  const sourceRoot = resolve("data/compiled/ssbu-13.0.1-gc-left-stick");
  const sourceAssets = defaultLeftStickDatasetArtifactInventory.map(async ({ filename }) => ({
    filename,
    path: join(sourceRoot, filename),
    bytes: new Uint8Array(await readFile(join(sourceRoot, filename)))
  }));
  const built = await Promise.all(builtAssets);
  assertDefaultLeftStickDatasetBuildParity(built, await Promise.all(sourceAssets));
  const shield = built.filter(asset => /^shield\.left\.v1(?:-[a-zA-Z0-9_-]+)?\.json$/.test(fileName(asset.path)));
  expect(shield, "one Shield dataset in the build").toHaveLength(1);
  const compiled = await readFile("data/compiled/ssbu-13.0.1-gc-shield/shield.left.v1.json");
  expect(compiled.equals(shield[0]!.bytes), "the Shield dataset matches the compiled source").toBe(true);
}

const extraDesignerArtifacts = [
  "aerial_candidate_manifest", "aerial-map_variants", "aerial-resolved_outcome_lookups",
  "aerial-semantic_sources", "aerial-semantic_memberships", "shield.left.v1",
];
const datasetArtifactNames = [
  ...defaultLeftStickDatasetArtifactInventory.map(({ filename }) => filename),
  ...extraDesignerArtifacts,
];

function assertExactDatasetJsonRequests(requests: Set<string>, phase: string): void {
  const matchedNames = new Map<string, string[]>();
  const jsonAssetUrls = [...requests].filter((requestUrl) => {
    const url = new URL(requestUrl);
    return url.pathname.includes("/assets/") && url.pathname.endsWith(".json");
  });
  const unmatched: string[] = [];
  const ambiguous: string[] = [];
  for (const requestUrl of jsonAssetUrls) {
    const basename = new URL(requestUrl).pathname.split("/").pop()!;
    const matches = [
      ...matchDefaultLeftStickDatasetArtifactFilename(basename),
      ...extraDesignerArtifacts.filter(stem => new RegExp(`^${stem.replaceAll(".", "\\.")}(?:-[a-zA-Z0-9_-]+)?\\.json$`).test(basename)),
    ];
    if (matches.length === 0) unmatched.push(requestUrl);
    if (matches.length > 1) ambiguous.push(`${basename}: ${matches.join(", ")}`);
    for (const match of matches) matchedNames.set(match, [...(matchedNames.get(match) ?? []), requestUrl]);
  }
  const missing = datasetArtifactNames.filter((name) => !matchedNames.has(name)).sort();
  const duplicate = [...matchedNames.entries()]
    .filter(([, urls]) => urls.length !== 1)
    .map(([name, urls]) => `${name}: ${urls.length}`)
    .sort();
  expect({ missing, duplicate, unmatched: unmatched.sort(), ambiguous: ambiguous.sort() }, `${phase} dataset request set`).toEqual({
    missing: [],
    duplicate: [],
    unmatched: [],
    ambiguous: []
  });
}

function installDiagnostics(
  page: Page,
  expectedRequestFailures = new Set<string>(),
  isExpectedConsoleError: (message: string) => boolean = () => false
): {
  requests: Set<string>;
  successfulJsonRequests: string[];
  errors: string[];
} {
  const requests = new Set<string>();
  const successfulJsonRequests: string[] = [];
  const errors: string[] = [];
  const loopbackOrigin = new URL((process.env.SENSCOPE_TEST_ORIGIN ?? "http://127.0.0.1:4173")).origin;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== loopbackOrigin) {
      errors.push(`non-loopback request: ${request.url()}`);
    }
  });
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.origin !== loopbackOrigin) {
      errors.push(`non-loopback response: ${response.url()}`);
    }
    if (response.status() >= 400) {
      errors.push(`http ${response.status()}: ${response.url()}`);
    }
    if (
      url.origin === loopbackOrigin &&
      response.ok() &&
      url.pathname.includes("/assets/") &&
      url.pathname.endsWith(".json")
    ) {
      requests.add(response.url());
      successfulJsonRequests.push(response.url());
    }
  });
  page.on("requestfailed", (request) => {
    if (!expectedRequestFailures.delete(request.url())) {
      errors.push(`requestfailed: ${request.url()} ${request.failure()?.errorText ?? ""}`);
    }
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !isExpectedConsoleError(message.text())) {
      errors.push(`console: ${message.text()}`);
    }
  });
  return { requests, successfulJsonRequests, errors };
}

async function assertMobileContainment(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    documentClient: document.documentElement.clientWidth,
    body: document.body.scrollWidth
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.documentClient);
  expect(widths.body).toBeLessThanOrEqual(390);

  const selectors = [
    ".app-shell",
    ".workspace",
    ".content-grid",
    ".viewer-layout",
    ".viewer-grid",
    ".workflow-stack",
    ".panel",
    '[role="region"]',
    '[role="group"]'
  ];
  for (const selector of selectors) {
    const boxes = await page.locator(selector).evaluateAll((elements) =>
      elements
        .filter((element) => {
          const style = window.getComputedStyle(element);
          return style.display !== "none" && style.visibility !== "hidden";
        })
        .map((element) => {
          const { x, width } = element.getBoundingClientRect();
          return { x, width };
        })
    );
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(391);
    }
  }
}

async function focusAndClick(page: Page, locator: ReturnType<Page["getByRole"]>): Promise<void> {
  await locator.scrollIntoViewIfNeeded();
  await expect(locator).toBeVisible();
  await expect(locator).toBeEnabled();
  await locator.focus();
  await expect(locator).toBeFocused();
  await locator.click();
}

test("serves every dataset artifact and completes the supported workflow", async ({ page }) => {
  await assertLocalDefaultDatasetBuildParity();
  const diagnostics = installDiagnostics(page);
  await openNewModifierStudy(page);
  await expect(page.getByRole("region", { name: "Smash modifier Designer" })).toBeVisible();
  await expect(page.getByRole("group",{name:"Color map category", exact:true}).getByRole("button",{name:"Aerial attacks",exact:true})).toBeVisible();
  assertExactDatasetJsonRequests(diagnostics.requests, "initial load");
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);

  await chooseTaxonomyOption(page, "Goal", ["Attacks"], "");
  const context = page.getByRole("group", { name: "Goal context 2", exact: true });
  await expect(context.getByRole("button", { name: "Neutral stick" })).toHaveAttribute("aria-pressed", "true");
  const moves = page.getByRole("group", { name: "Goal", exact: true });
  await expect(moves.getByRole("button")).toHaveCount(13);
  await expect(moves.getByRole("button", { name: "No Attack" })).toHaveCount(0);
  await expect(moves.getByRole("button", { name: "Avoid smash attacks" })).toHaveCount(0);
  await expect(moves.getByRole("button", { pressed: true })).toHaveCount(0);
  await moves.getByRole("button", { name: "U-Tilt", exact: true }).click();
  await page.getByRole("button", { name: "Find coordinates" }).click();
  await expect(page.getByText("1,564 coordinates match this query.")).toBeVisible();
  const apply = page.getByRole("button", { name: "Apply to Modifier 1 · 5", exact: true });
  await expect(apply).toBeEnabled();
  await apply.click();
  await expect(page.getByText(/Applied to Modifier 1 · 5/)).toBeVisible();
  await page.getByText("Coordinate details", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "How the game reads this position" })).toBeVisible();
  await expect(page.getByText("Files and sources", {exact:true})).toHaveCount(0);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download study" }).click();
  const artifact = await download;
  expect(artifact.suggestedFilename()).toMatch(/\.json$/);
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const payload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(payload).toMatchObject({
    profile_format_version: 1,
    profile_id: expect.any(String),
    controller_family: "rectangle",
    dataset_id: expect.any(String)
  });
  expect(payload.modifiers).toEqual(expect.any(Array));
  expect(payload).not.toHaveProperty("semanticReview");
  expect(payload).not.toHaveProperty("profileSemanticReview");
  expect(payload).not.toHaveProperty("output_id");
  expect(payload).not.toHaveProperty("effective");
  for (const modifier of payload.modifiers) {
    expect(modifier).toMatchObject({
      modifier_id: expect.any(String),
      label: expect.any(String),
      symmetry_mode: expect.any(String),
      outputs_by_direction: expect.any(Object)
    });
    for (const coordinate of Object.values(modifier.outputs_by_direction)) {
      expect(coordinate).toEqual({
        raw_x: expect.any(Number),
        raw_y: expect.any(Number)
      });
    }
  }
});

test("keeps selected-candidate rank and save feedback current in the built app", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Run selected target" }).click();
  const panel = page.getByRole("region", { name: "Recommended coordinate" });
  await expect(panel).toContainText("Top-ranked feasible candidate for Strong right.");
  await page.getByRole("button", { name: "Save assignment to Modifier 1 / 6 - Right" }).click();
  const confirmation = page.getByRole("region", { name: "Save confirmation" });
  await expect(confirmation).toContainText("Saved raw");
  const firstSaveText = await confirmation.innerText();
  const firstSavedCoordinate = firstSaveText.match(/Saved raw \((-?\d+), (-?\d+)\)/);
  expect(firstSavedCoordinate).not.toBeNull();
  const firstRawCoord = {
    raw_x: Number(firstSavedCoordinate![1]),
    raw_y: Number(firstSavedCoordinate![2])
  };

  const secondCandidate = page.getByRole("button", { name: /Rank \/ raw coordinate #2/ });
  await expect(secondCandidate).toBeVisible();
  const secondCandidateText = await secondCandidate.innerText();
  const secondCandidateCoordinate = secondCandidateText.match(/#2 \((-?\d+), (-?\d+)\)/);
  expect(secondCandidateCoordinate).not.toBeNull();
  const secondRawCoord = {
    raw_x: Number(secondCandidateCoordinate![1]),
    raw_y: Number(secondCandidateCoordinate![2])
  };
  await secondCandidate.focus();
  await secondCandidate.press("Enter");
  await expect(panel).toContainText(/Selected candidate ranked #2 of/);
  await expect(panel.getByRole("heading", { name: `(${secondRawCoord.raw_x}, ${secondRawCoord.raw_y})` })).toBeVisible();
  await expect(panel.getByRole("region", { name: "Save confirmation" })).toHaveCount(0);
  await panel.scrollIntoViewIfNeeded();
  await panel.screenshot({ path: test.info().outputPath("senscope-p16-selected-candidate-desktop.png") });

  const firstProfileDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const firstProfileArtifact = await firstProfileDownload;
  const firstProfilePath = await firstProfileArtifact.path();
  expect(firstProfilePath).not.toBeNull();
  const firstProfile = JSON.parse(await readFile(firstProfilePath!, "utf8"));
  expect(firstProfile.modifiers[0].outputs_by_direction["6"]).toEqual(firstRawCoord);

  await page.getByRole("button", { name: "Replace assignment for Modifier 1 / 6 - Right" }).click();
  await expect(confirmation).toContainText(`Saved raw (${secondRawCoord.raw_x}, ${secondRawCoord.raw_y})`);
  const secondProfileDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const secondProfileArtifact = await secondProfileDownload;
  const secondProfilePath = await secondProfileArtifact.path();
  expect(secondProfilePath).not.toBeNull();
  const secondProfile = JSON.parse(await readFile(secondProfilePath!, "utf8"));
  expect(secondProfile.modifiers[0].outputs_by_direction["6"]).toEqual(secondRawCoord);

  await page.getByRole("button", { name: "Run selected target" }).click();
  await expect(confirmation).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(panel).toBeVisible();
  await secondCandidate.focus();
  await secondCandidate.press("Enter");
  await expect(panel).toContainText(/Selected candidate ranked #2 of/);
  await expect(panel.getByRole("region", { name: "Save confirmation" })).toHaveCount(0);
  await page.getByRole("button", { name: "Replace assignment for Modifier 1 / 6 - Right" }).click();
  await expect(confirmation).toContainText(
    `Saved raw (${secondRawCoord.raw_x}, ${secondRawCoord.raw_y})`
  );
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
  await panel.scrollIntoViewIfNeeded();
  await panel.screenshot({ path: test.info().outputPath("senscope-p16-selected-candidate-mobile.png") });
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("keeps full raw lookup bytes visible in the built inspector", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.setViewportSize({ width: 1265, height: 712 });
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  await page.locator('details[aria-label="Advanced inspection and maps"] > summary').click();
  const lookup = page.getByRole("form", { name: "Raw coordinate lookup" });
  const rawX = lookup.getByLabel("Raw X");
  const rawY = lookup.getByLabel("Raw Y");
  const submit = lookup.getByRole("button", { name: "Inspect coordinate" });

  await expect(rawX).toBeVisible();
  await expect(rawY).toBeVisible();
  await expect(submit).toBeVisible();
  for (const input of [rawX, rawY]) {
    const box = await input.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(80);
  }

  await rawX.fill("195");
  await rawY.fill("92");
  await expect(rawX).toHaveValue("195");
  await expect(rawY).toHaveValue("92");
  await submit.click();
  await expect(lookup.getByRole("status")).toHaveText(
    "Inspecting raw coordinate (195, 92)."
  );
  await expect(rawX).toHaveValue("195");
  await expect(rawY).toHaveValue("92");
  await lookup.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("senscope-p15-desktop.png"), fullPage: false });

  await rawX.fill("255");
  await rawY.fill("255");
  await expect(rawX).toHaveValue("255");
  await expect(rawY).toHaveValue("255");
  await submit.click();
  await expect(lookup.getByRole("status")).toHaveText(
    "Inspecting raw coordinate (255, 255)."
  );
  await expect(rawX).toHaveValue("255");
  await expect(rawY).toHaveValue("255");

  await page.setViewportSize({ width: 390, height: 844 });
  for (const input of [rawX, rawY]) {
    const box = await input.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(80);
  }
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
  await lookup.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("senscope-p15-mobile.png"), fullPage: false });
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("recovers from malformed persisted workspace state in the built app", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      "senscope:v1:ssbu-13.0.1-gc-left-stick:app-state",
      "{not json"
    );
  });

  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();
  await expect(page.getByText("Ignored malformed saved app state.", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Restored app-local workspace state from this browser.", {
      exact: true
    })
  ).toHaveCount(0);

  const summary = page.getByLabel("Profile summary");
  await expect(summary).toContainText(
    "Profile IDsenscope-profile-ssbu-13.0.1-gc-left-stick"
  );
  await expect(summary).toContainText("Dataset IDssbu-13.0.1-gc-left-stick");
  await expect(summary).toContainText("Modifiers1");
  await expect(summary).toContainText("Assignments0");
  await expect(page.getByText("No assignments saved yet.", { exact: true })).toBeVisible();

  const editor = page.getByLabel("Manual profile editor");
  await editor.locator("summary").click();
  await editor
    .getByRole("button", { name: /^6 Right .*raw coordinate slot$/ })
    .click();
  await editor.getByLabel("Manual raw X").fill("128");
  await editor.getByLabel("Manual raw Y").fill("128");
  await editor.getByRole("button", { name: "Apply raw coordinate" }).click();

  await expect(page.getByLabel("Selected direction details")).toContainText(
    "6 - Right"
  );
  await expect(page.getByLabel("Selected direction details")).toContainText(
    "(128, 128)"
  );
  await expect(summary).toContainText("Assignments1");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const payload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(Object.keys(payload).sort()).toEqual([
    "controller_family",
    "dataset_id",
    "modifiers",
    "notes",
    "profile_format_version",
    "profile_id"
  ]);
  expect(payload).toMatchObject({
    profile_format_version: 1,
    profile_id: "senscope-profile-ssbu-13.0.1-gc-left-stick",
    controller_family: "rectangle",
    dataset_id: "ssbu-13.0.1-gc-left-stick",
    notes: ["Neutral Senscope profile."]
  });
  expect(payload.modifiers).toHaveLength(1);
  expect(payload.modifiers[0]).toMatchObject({
    modifier_id: "modifier-1",
    label: "Modifier 1",
    symmetry_mode: "NONE"
  });
  expect(Object.keys(payload.modifiers[0]).sort()).toEqual([
    "label",
    "modifier_id",
    "outputs_by_direction",
    "symmetry_mode"
  ]);
  expect(payload.modifiers[0].outputs_by_direction).toEqual({
    "6": { raw_x: 128, raw_y: 128 }
  });
  expect(JSON.stringify(payload)).not.toMatch(
    /effective|output_id|semantic|workspace|local-library/i
  );
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("persists the source-backed Neutral 5 workflow through reload", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await openNewModifierStudy(page);
  const downTilt = "target-source-backed-grounded-attacks-standing-neutral-left-stick-d-tilt";
  await chooseTaxonomyOption(page, "Goal", neutralAttack, downTilt);
  await page.getByRole("button", { name: "Find coordinates" }).click();
  const apply = page.getByRole("button", { name: "Apply to Modifier 1 · 5", exact: true });
  await expect(apply).toBeEnabled();
  const savedCoordinate = {
    raw_x: Number(await page.getByLabel("X offset", { exact: true }).inputValue()) + 128,
    raw_y: Number(await page.getByLabel("Y offset", { exact: true }).inputValue()) + 128
  };
  const raw = `(${savedCoordinate.raw_x}, ${savedCoordinate.raw_y})`;
  await apply.click();
  await expect(page.getByText(`Applied to Modifier 1 · 5 Neutral.`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Save locally" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Saved locally$/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Modifier 1 · 5 / Neutral", exact: true })).toBeVisible();
  await expect(page.getByText(`Raw ${raw}`, { exact: true })).toBeVisible();
  await chooseTaxonomyOption(page, "Goal", neutralAttack, downTilt);
  await page.getByText("Goal requirements and sources", { exact: true }).click();
  await expect(page.getByText("grounded_attacks.standing.neutral", { exact: true })).toBeVisible();
  await expect(page.getByText("Files and sources", {exact:true})).toHaveCount(0);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download study" }).click();
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const payload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(Object.keys(payload).sort()).toEqual([
    "controller_family",
    "dataset_id",
    "modifiers",
    "notes",
    "profile_format_version",
    "profile_id"
  ]);
  expect(payload).toMatchObject({
    profile_format_version: 1,
    profile_id: expect.any(String),
    controller_family: "rectangle",
    dataset_id: expect.any(String),
    notes: ["Neutral Senscope profile."]
  });
  expect(payload.modifiers).toHaveLength(1);
  expect(Object.keys(payload.modifiers[0]).sort()).toEqual([
    "label",
    "modifier_id",
    "outputs_by_direction",
    "symmetry_mode"
  ]);
  expect(payload.modifiers[0].outputs_by_direction).toEqual({
    "5": savedCoordinate
  });
  expect(JSON.stringify(payload)).not.toMatch(/effective|output_id|semantic|workspace/i);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("completes the source-backed Neutral 5 workflow in Pro mode", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const diagnostics = installDiagnostics(page);
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  await focusAndClick(page, page.getByRole("button", { name: "Pro", exact: true }));
  await expect(page.getByRole("heading", { name: "Pro mode" })).toBeVisible();
  const targetPresets = page.getByLabel("Target requirement presets");
  await expect(targetPresets).toBeVisible();
  const target = targetPresets.getByRole("button", {
    name: /No-smash: Grounded Attack Standing Neutral/
  });
  await expect(target).toHaveCount(1);
  await focusAndClick(page, target);
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const selectedPresetDetails = page.getByLabel("Selected target preset details");
  await expect(selectedPresetDetails).toContainText("No-smash neutral");
  await expect(selectedPresetDetails).toContainText("5 - Neutral");
  await expect(selectedPresetDetails).toContainText("5 semantic requirement(s)");
  await focusAndClick(
    page,
    targetPresets.getByRole("button", { name: "Apply selected preset" })
  );

  const proQuerySummary = page.getByLabel("Pro query summary");
  await expect(proQuerySummary).toBeVisible();
  await expect(proQuerySummary).toContainText("5 - Neutral");
  await expect(proQuerySummary).toContainText("Hard constraints");
  await expect(proQuerySummary).toContainText("Soft objectives");
  await expect(proQuerySummary).toContainText("None");
  await expect(proQuerySummary).toContainText("Ready to run");
  await assertMobileContainment(page);

  await focusAndClick(page, page.getByRole("button", { name: "Run query" }));
  const activeQuerySummary = page.getByLabel("Active solver query summary");
  await expect(activeQuerySummary).toBeVisible();
  await activeQuerySummary.locator("summary").click();
  await expect(activeQuerySummary).toContainText("5 - Neutral");
  const semanticRequirements = activeQuerySummary.locator(
    '[aria-label="Source-backed semantic requirements"]'
  );
  await expect(semanticRequirements.locator(".explanation-row")).toHaveCount(5);

  const resultSummary = page.getByLabel("Solver result summary");
  await expect(
    page.getByText("Pro query ran successfully. Ranked results show feasible candidates only.", {
      exact: true
    })
  ).toBeVisible();
  await expect(resultSummary).toContainText("Feasible matches:");
  const feasibleCount = Number(
    ((await resultSummary.textContent()) ?? "")
      .match(/Feasible matches: ([\d,]+)/)?.[1]
      ?.replaceAll(",", "")
  );
  expect(feasibleCount).toBeGreaterThan(8);
  const resultDisclosure = page.getByText(
    /^Showing [\d,]+ of [\d,]+ feasible matches\.$/
  );
  await expect(resultDisclosure).toHaveCount(1);
  await expect(
    page.getByText(`Showing 8 of ${feasibleCount.toLocaleString("en-US")} feasible matches.`, {
      exact: true
    })
  ).toBeVisible();
  const candidateTable = page.getByLabel("Pro candidate table");
  await expect(candidateTable.locator('button[aria-pressed]')).toHaveCount(8);
  await expect(candidateTable).toBeVisible();
  const activeCandidate = candidateTable.locator('button[aria-pressed="true"]');
  await expect(activeCandidate).toHaveCount(1);
  const candidate = await activeCandidate.evaluate((element) => {
    const fields = [...element.children].map((child) => child.textContent?.trim() ?? "");
    return { raw: fields[1], outputId: fields[2] };
  });
  const rawMatch = candidate.raw.match(/^\((-?\d+), (-?\d+)\)$/);
  expect(rawMatch, candidate.raw).not.toBeNull();
  const savedCoordinate = {
    raw_x: Number(rawMatch![1]),
    raw_y: Number(rawMatch![2])
  };
  expect(candidate.outputId).toMatch(/^left_stick:/);
  await assertMobileContainment(page);

  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(
    page.getByText(`Showing 8 of ${feasibleCount.toLocaleString("en-US")} feasible matches.`, {
      exact: true
    })
  ).toBeVisible();
  const disclosureBox = await resultDisclosure.boundingBox();
  expect(disclosureBox).not.toBeNull();
  expect(disclosureBox!.x).toBeGreaterThanOrEqual(0);
  expect(disclosureBox!.x + disclosureBox!.width).toBeLessThanOrEqual(1280);
  expect(disclosureBox!.width).toBeGreaterThan(0);
  await page.setViewportSize({ width: 390, height: 844 });

  await focusAndClick(
    page,
    resultSummary.getByRole("button", {
      name: "Save assignment to Modifier 1 / 5 - Neutral"
    })
  );
  const profileReview = page.getByRole("region", { name: "Profile review" });
  await expect(profileReview).toBeVisible();
  await expect(page.getByLabel("Selected direction details")).toContainText(
    `(${savedCoordinate.raw_x}, ${savedCoordinate.raw_y})`
  );
  await profileReview.locator("#semantic-review-section summary").click();
  await expect(profileReview.getByLabel("Profile semantic review counts")).toContainText(
    "Known output_id"
  );
  await expect(profileReview.getByLabel("Profile semantic review counts")).toContainText("1/1");
  await expect(page.getByLabel("Selected direction details")).toContainText(candidate.outputId);
  await expect(profileReview.getByLabel("No-smash semantic summary")).toContainText(
    "No-smash not excluded"
  );
  await assertMobileContainment(page);

  const download = page.waitForEvent("download");
  await focusAndClick(page, page.getByRole("button", { name: "Download neutral Profile JSON" }));
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const payload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(Object.keys(payload).sort()).toEqual([
    "controller_family",
    "dataset_id",
    "modifiers",
    "notes",
    "profile_format_version",
    "profile_id"
  ]);
  expect(payload.modifiers).toHaveLength(1);
  expect(payload.modifiers[0].outputs_by_direction).toEqual({
    "5": savedCoordinate
  });
  expect(JSON.stringify(payload)).not.toMatch(/effective|output_id|semantic|workspace/i);
  await assertMobileContainment(page);

  await page.setViewportSize({ width: 1280, height: 720 });
  const desktopWidths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    documentClient: document.documentElement.clientWidth,
    body: document.body.scrollWidth,
    bodyClient: document.body.clientWidth
  }));
  expect(desktopWidths.document).toBeLessThanOrEqual(desktopWidths.documentClient);
  expect(desktopWidths.body).toBeLessThanOrEqual(desktopWidths.bodyClient);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("opens the disclosure-gated target-generator report in the built app", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  await focusAndClick(page, page.getByRole("button", { name: "Pro", exact: true }));
  const developerReports = page.getByLabel("Developer/debug reports");
  expect(await developerReports.getAttribute("open")).toBeNull();
  await developerReports.locator("summary").click();
  await expect(developerReports).toHaveAttribute("open", "");

  const targetReport = page.getByLabel("Target-generator dev/pro report");
  await expect(targetReport).toBeVisible();
  await expect(developerReports.locator("details")).toHaveCount(0);
  const tabs = targetReport.getByRole("group", {name:"Report sections"});
  await tabs.getByRole("button", {name:"Manual SPECIAL resolver"}).click();
  await expect(targetReport.getByLabel("Manual SPECIAL resolver report")).toBeVisible();
  await expect(targetReport.getByLabel("Requirement query summary")).toBeHidden();
  await tabs.getByRole("button", {name:"Selected query"}).click();
  await expect(targetReport.getByLabel("Manual SPECIAL resolver report")).toBeHidden();
  await expect(targetReport.getByLabel("Requirement query summary")).toBeVisible();
  await expect(targetReport).toContainText("Experimental target-generator report");
  await expect(targetReport).toContainText("standing-side-b-weak");
  await expect(targetReport.getByLabel("Target-generator scenario")).toBeVisible();
  const scalarPreset = targetReport.getByLabel("Scalar-derived preset");
  await expect(scalarPreset).toBeVisible();
  await expect(scalarPreset).toHaveValue("horizontal-control-distance-over-60");
  await scalarPreset.selectOption("vertical-control-distance-120");
  await expect(scalarPreset).toHaveValue("vertical-control-distance-120");
  await expect(targetReport).toContainText("Vertical control distance");
  await expect(targetReport).toContainText("vertical_component_magnitude");
  await expect(targetReport).toContainText("query: selected-scalar-preset:vertical-control-distance-120");

  const scenario = targetReport.getByLabel("Target-generator scenario");
  await scenario.selectOption("crouching-side-b-weak");
  await expect(targetReport).toContainText("crouching-side-b-weak");

  await page.setViewportSize({ width: 390, height: 844 });
  await assertMobileContainment(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  const desktop = await targetReport.boundingBox();
  expect(desktop).not.toBeNull();
  expect(desktop!.x + desktop!.width).toBeLessThanOrEqual(1280);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("round-trips the source-backed Neutral 5 profile through guarded paste import", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  const target = page.getByRole("button", {
    name: /No-smash: Grounded Attack Standing Neutral/
  });
  await expect(target).toHaveCount(1);
  await target.click();
  await page.getByRole("button", { name: "Run selected target" }).click();
  await expect(page.getByLabel("Solver result summary")).toBeVisible();
  await page
    .getByRole("button", { name: "Save assignment to Modifier 1 / 5 - Neutral" })
    .click();

  const saveConfirmation = page.getByRole("region", { name: "Save confirmation" });
  await expect(saveConfirmation).toContainText("Saved raw");
  const savedRaw = (await saveConfirmation.innerText()).match(
    /Saved raw \((-?\d+), (-?\d+)\) to Modifier 1 \/ 5 - Neutral\./
  );
  expect(savedRaw, await saveConfirmation.innerText()).not.toBeNull();
  const savedCoordinate = {
    raw_x: Number(savedRaw![1]),
    raw_y: Number(savedRaw![2])
  };

  const originalDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const originalArtifact = await originalDownload;
  const originalPath = await originalArtifact.path();
  expect(originalPath).not.toBeNull();
  const originalPayload = JSON.parse(await readFile(originalPath!, "utf8"));
  expect(originalPayload).toMatchObject({
    profile_format_version: 1,
    controller_family: "rectangle",
    dataset_id: expect.any(String),
    notes: ["Neutral Senscope profile."]
  });
  expect(originalPayload.modifiers).toHaveLength(1);
  expect(originalPayload.modifiers[0]).toMatchObject({
    modifier_id: "modifier-1",
    label: "Modifier 1",
    symmetry_mode: "NONE"
  });
  expect(originalPayload.modifiers[0].outputs_by_direction).toEqual({
    "5": savedCoordinate
  });
  expect(Object.keys(originalPayload).sort()).toEqual([
    "controller_family",
    "dataset_id",
    "modifiers",
    "notes",
    "profile_format_version",
    "profile_id"
  ]);

  const importField = page.getByLabel("Import profile JSON");
  await importField.fill(JSON.stringify(originalPayload));
  await page.getByRole("button", { name: "Clear assignments for Modifier 1" }).click();
  const clearConfirmation = page.getByRole("group", { name: "Confirm clearing Modifier 1" });
  await clearConfirmation.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("No assignments saved yet.", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Import JSON" }).click();
  const importConfirmation = page.getByRole("group", { name: "Confirm profile import" });
  await expect(importConfirmation).toBeVisible();
  await importConfirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByLabel("Import report")).toBeHidden();
  await expect(page.getByText("No assignments saved yet.", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Import JSON" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Import report")).toBeHidden();
  await expect(page.getByRole("button", { name: "Import JSON" })).toBeFocused();

  await page.getByRole("button", { name: "Import JSON" }).click();
  await page
    .getByRole("group", { name: "Confirm profile import" })
    .getByRole("button", { name: "Confirm" })
    .click();

  const importReport = page.getByLabel("Import report");
  await expect(importReport).toContainText(`Profile dataset${originalPayload.dataset_id}`);
  await expect(importReport).toContainText(`Loaded dataset${originalPayload.dataset_id}`);
  await expect(importReport).toContainText("Modifiers1");
  await expect(importReport).toContainText("Assignments1");
  await expect(page.getByLabel("Selected direction details")).toContainText(
    `(${savedCoordinate.raw_x}, ${savedCoordinate.raw_y})`
  );
  await expect(page.getByLabel("Selected direction details")).toContainText("5 - Neutral");
  const profileReview = page.getByRole("region", { name: "Profile review" });
  await profileReview.locator("#semantic-review-section summary").click();
  await expect(profileReview).toContainText(
    "Semantic review uses source-backed output_id memberships to explain dataset-backed matches and gaps."
  );
  await expect(profileReview.getByLabel("Profile semantic review counts")).toContainText("1/1");
  await expect(profileReview.getByLabel("Profile semantic review counts")).toContainText("Known output_id");

  const restoredDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const restoredArtifact = await restoredDownload;
  const restoredPath = await restoredArtifact.path();
  expect(restoredPath).not.toBeNull();
  const restoredPayload = JSON.parse(await readFile(restoredPath!, "utf8"));
  expect(restoredPayload).toEqual(originalPayload);
  expect(JSON.stringify(restoredPayload)).not.toMatch(
    /effective|output_id|semantic|local-library|workspace/i
  );
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("copies the neutral Profile through a synthetic clipboard and preserves download fallback", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.addInitScript(() => {
    let rejectWrites = false;
    let capturedText: string | null = null;
    const control = {
      rejectWrites: () => {
        rejectWrites = true;
      },
      capturedText: () => capturedText
    };
    Object.defineProperty(window, "__senscopeClipboardControl", {
      configurable: true,
      value: control
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          if (rejectWrites) {
            throw new Error("synthetic clipboard rejection");
          }
          capturedText = text;
        }
      }
    });
  });

  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  const editor = page.getByLabel("Manual profile editor");
  await editor.locator("summary").click();
  await editor.getByRole("button", { name: /^6 Right .*raw coordinate slot$/ }).click();
  await editor.getByLabel("Manual raw X").fill("128");
  await editor.getByLabel("Manual raw Y").fill("128");
  await editor.getByRole("button", { name: "Apply raw coordinate" }).click();
  await expect(page.getByLabel("Selected direction details")).toContainText("(128, 128)");

  await page.getByRole("button", { name: "Copy neutral Profile JSON" }).click();
  await expect(page.getByText("Copied app-owned neutral Profile JSON (1 assigned direction).", { exact: true })).toBeVisible();
  const copiedText = await page.evaluate(() => {
    const control = (window as typeof window & {
      __senscopeClipboardControl: { capturedText: () => string | null };
    }).__senscopeClipboardControl;
    return control.capturedText();
  });
  expect(copiedText).toBeTruthy();
  expect(copiedText).toMatch(/[^\n]\n$/);
  const copiedPayload = JSON.parse(copiedText!);
  expect(Object.keys(copiedPayload)).toEqual([
    "profile_id",
    "profile_format_version",
    "controller_family",
    "dataset_id",
    "modifiers",
    "notes"
  ]);
  expect(copiedPayload).toEqual({
    profile_id: "senscope-profile-ssbu-13.0.1-gc-left-stick",
    profile_format_version: 1,
    controller_family: "rectangle",
    dataset_id: "ssbu-13.0.1-gc-left-stick",
    notes: ["Neutral Senscope profile."],
    modifiers: [
      {
        modifier_id: "modifier-1",
        label: "Modifier 1",
        outputs_by_direction: { "6": { raw_x: 128, raw_y: 128 } },
        symmetry_mode: "NONE"
      }
    ]
  });
  expect(copiedText).not.toMatch(/semanticReview|profileSemanticReview|output_id|effective|workspace|local-library/);

  await page.evaluate(() => {
    const control = (window as typeof window & {
      __senscopeClipboardControl: { rejectWrites: () => void };
    }).__senscopeClipboardControl;
    control.rejectWrites();
  });
  await page.getByRole("button", { name: "Copy neutral Profile JSON" }).click();
  await expect(page.getByText("Neutral Profile JSON copy failed. Use Download neutral Profile JSON instead.", { exact: true })).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const downloadedText = await readFile(artifactPath!, "utf8");
  expect(downloadedText).toBe(copiedText);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("proves built-app semantic review artifacts preserve scope and neutral Profile bytes", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.addInitScript(() => {
    let rejectWrites = false;
    let capturedText: string | null = null;
    Object.defineProperty(window, "__senscopeClipboardControl", {
      configurable: true,
      value: {
        rejectWrites: () => {
          rejectWrites = true;
        },
        capturedText: () => capturedText
      }
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          if (rejectWrites) throw new Error("synthetic clipboard rejection");
          capturedText = text;
        }
      }
    });
  });

  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  const editor = page.getByLabel("Manual profile editor");
  await editor.locator("summary").click();
  for (const assignment of [
    { direction: /^6 Right .*raw coordinate slot$/, rawX: "113", rawY: "113" },
    { direction: /^4 Left .*raw coordinate slot$/, rawX: "195", rawY: "113" }
  ]) {
    await editor.getByRole("button", { name: assignment.direction }).click();
    await editor.getByLabel("Manual raw X").fill(assignment.rawX);
    await editor.getByLabel("Manual raw Y").fill(assignment.rawY);
    await editor.getByRole("button", { name: "Apply raw coordinate" }).click();
  }

  const profileDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const profileArtifact = await profileDownload;
  const profilePath = await profileArtifact.path();
  expect(profilePath).not.toBeNull();
  const profileBytesBefore = await readFile(profilePath!);

  const profileReview = page.getByRole("region", { name: "Profile review" });
  await profileReview.locator("#semantic-review-section summary").click();
  const fullActions = page.getByRole("region", { name: "Semantic review report actions" });
  const clipboardControl = () =>
    page.evaluate(() =>
      (window as typeof window & {
        __senscopeClipboardControl: { capturedText: () => string | null };
      }).__senscopeClipboardControl.capturedText()
    );
  await fullActions.getByRole("button", { name: "Copy semantic review report" }).click();
  await expect(fullActions).toContainText("Semantic review report copied.");
  const fullText = await clipboardControl();
  expect(fullText).toContain("Report scope: full_profile");
  expect(fullText).toContain("Assigned directions inspected: 2/2");
  expect(fullText).toContain("raw coordinate: (113, 113)");
  expect(fullText).toContain("raw coordinate: (195, 113)");
  expect(fullText).toContain("left_stick:05120");
  expect(fullText).toContain("left_stick:10192");

  const fullJsonDownload = page.waitForEvent("download");
  await fullActions.getByRole("button", { name: "Download semantic review JSON" }).click();
  const fullJsonArtifact = await fullJsonDownload;
  expect(fullJsonArtifact.suggestedFilename()).toBe(profileSemanticReviewReportDownloadFilename);
  const fullJsonPath = await fullJsonArtifact.path();
  expect(fullJsonPath).not.toBeNull();
  const fullJson = JSON.parse(await readFile(fullJsonPath!, "utf8"));
  expect(fullJson).toMatchObject({
    kind: "senscope.profile_semantic_review_report.v1",
    version: 1,
    reportScope: "full_profile",
    metadata: {
      reportScope: "full_profile",
      assignmentCountInReport: 2,
      totalAssignedDirectionsCount: 2
    }
  });
  expect(fullJson.assignments).toHaveLength(2);
  expect(fullJson.assignments.map((assignment: { outputId: string }) => assignment.outputId).sort()).toEqual([
    "left_stick:05120",
    "left_stick:10192"
  ]);
  const fullAssignmentsByOutputId = new Map(
    fullJson.assignments.map((assignment: { outputId: string }) => [assignment.outputId, assignment])
  );
  expect(fullAssignmentsByOutputId.get("left_stick:05120")).toMatchObject({
    rawCoord: { rawX: 113, rawY: 113 },
    outputId: "left_stick:05120",
    noSmash: expect.any(Object),
    movementContexts: expect.any(Array)
  });
  expect(fullAssignmentsByOutputId.get("left_stick:10192")).toMatchObject({
    rawCoord: { rawX: 195, rawY: 113 },
    outputId: "left_stick:10192",
    noSmash: expect.any(Object),
    movementContexts: expect.any(Array)
  });

  const assignments = page.getByLabel("Saved profile assignments");
  await assignments.getByRole("combobox", { name: "No-smash status" }).selectOption("excluded");
  await expect(assignments).toContainText("Showing 1 of 2 assignments.");
  await assignments.getByRole("button", { name: "Copy visible semantic review report" }).click();
  await expect(assignments).toContainText("Visible semantic review report copied.");
  const filteredText = await clipboardControl();
  expect(filteredText).toContain("Report scope: filtered_view");
  expect(filteredText).toContain("Assigned directions inspected: 1/2");
  expect(filteredText).toContain("raw coordinate: (195, 113)");
  expect(filteredText).not.toContain("raw coordinate: (113, 113)");
  expect(filteredText).toContain("left_stick:10192");
  expect(filteredText).not.toContain("left_stick:05120");

  const filteredJsonDownload = page.waitForEvent("download");
  await assignments.getByRole("button", { name: "Download visible semantic review JSON" }).click();
  const filteredJsonArtifact = await filteredJsonDownload;
  expect(filteredJsonArtifact.suggestedFilename()).toBe(profileSemanticReviewVisibleReportDownloadFilename);
  const filteredJsonPath = await filteredJsonArtifact.path();
  expect(filteredJsonPath).not.toBeNull();
  const filteredJson = JSON.parse(await readFile(filteredJsonPath!, "utf8"));
  expect(filteredJson).toMatchObject({
    kind: "senscope.profile_semantic_review_report.v1",
    version: 1,
    reportScope: "filtered_view",
    metadata: {
      reportScope: "filtered_view",
      assignmentCountInReport: 1,
      totalAssignedDirectionsCount: 2
    }
  });
  expect(filteredJson.assignments).toHaveLength(1);
  expect(filteredJson.assignments[0]).toMatchObject({
    rawCoord: { rawX: 195, rawY: 113 },
    outputId: "left_stick:10192",
    noSmash: expect.any(Object),
    movementContexts: expect.any(Array)
  });
  expect(filteredJson).not.toEqual(fullJson);

  await page.evaluate(() => {
    (window as typeof window & {
      __senscopeClipboardControl: { rejectWrites: () => void };
    }).__senscopeClipboardControl.rejectWrites();
  });
  await assignments.getByRole("button", { name: "Copy visible semantic review report" }).click();
  await expect(assignments).toContainText("Visible semantic review copy failed.");
  const fallbackDownload = page.waitForEvent("download");
  await assignments.getByRole("button", { name: "Download visible semantic review JSON" }).click();
  await fallbackDownload;
  await expect(assignments).toContainText("Visible semantic review JSON downloaded.");

  const finalProfileDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const finalProfileArtifact = await finalProfileDownload;
  const finalProfilePath = await finalProfileArtifact.path();
  expect(finalProfilePath).not.toBeNull();
  expect(await readFile(finalProfilePath!)).toEqual(profileBytesBefore);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("round-trips a foreign-dataset profile through same-session guarded import", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  const originalPayload = {
    profile_format_version: 1,
    profile_id: "foreign-dataset-release-smoke",
    controller_family: "rectangle",
    dataset_id: "foreign-dataset-release-smoke",
    notes: ["Foreign dataset same-session roundtrip smoke."],
    modifiers: [
      {
        modifier_id: "modifier-1",
        label: "Modifier 1",
        symmetry_mode: "NONE",
        outputs_by_direction: {
          "6": { raw_x: 200, raw_y: 128 }
        }
      }
    ]
  };

  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Dataset counts")).toContainText("Raw mappings65,536");
  await expect(page.getByLabel("Profile summary")).toContainText("Assignments0");

  const importField = page.getByLabel("Import profile JSON");
  await importField.fill(JSON.stringify(originalPayload));
  await page.getByRole("button", { name: "Import JSON" }).click();
  const importConfirmation = page.getByRole("group", { name: "Confirm profile import" });
  await expect(importConfirmation).toBeVisible();
  await importConfirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByLabel("Profile summary")).toContainText(
    "Profile IDsenscope-profile-ssbu-13.0.1-gc-left-stick"
  );
  await expect(page.getByLabel("Profile summary")).toContainText("Modifiers1");
  await expect(page.getByLabel("Profile summary")).toContainText("Assignments0");
  await expect(page.getByText("No assignments saved yet.", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Import JSON" }).click();
  await page
    .getByRole("group", { name: "Confirm profile import" })
    .getByRole("button", { name: "Confirm" })
    .click();

  const importReport = page.getByLabel("Import report");
  await expect(importReport).toContainText("Profile datasetforeign-dataset-release-smoke");
  await expect(importReport).toContainText("Loaded datasetssbu-13.0.1-gc-left-stick");
  await expect(importReport).toContainText("Modifiers1");
  await expect(importReport).toContainText("Assignments1");
  await expect(importReport).toContainText("Dataset mismatch");
  await expect(page.getByLabel("Profile summary")).toContainText(
    "Dataset IDforeign-dataset-release-smoke"
  );
  await expect(page.getByLabel("Profile summary")).toContainText("Assignments1");

  const selectedDetails = page.getByLabel("Selected direction details");
  await expect(selectedDetails).toContainText("6 - Right");
  await expect(selectedDetails).toContainText("(200, 128)");
  await expect(selectedDetails).toContainText("Dataset output_idUnavailable");
  await expect(selectedDetails).toContainText("Effective output x/yUnavailable");
  await expect(selectedDetails).toContainText("AngleUnavailable");
  await expect(selectedDetails).toContainText("RadiusUnavailable");

  const profileReview = page.getByRole("region", { name: "Profile review" });
  await profileReview.locator("#semantic-review-section summary").click();
  await expect(profileReview.getByLabel("Profile semantic review counts")).toContainText("0/1");
  await expect(profileReview.getByLabel("Profile semantic review counts")).toContainText(
    "Known output_id0"
  );
  await expect(profileReview).toContainText(
    "Profile dataset foreign-dataset-release-smoke does not match loaded dataset ssbu-13.0.1-gc-left-stick; semantic membership inspection is unavailable until dataset ids match."
  );

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const restoredPayload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(restoredPayload).toEqual(originalPayload);
  expect(Object.keys(restoredPayload).sort()).toEqual([
    "controller_family",
    "dataset_id",
    "modifiers",
    "notes",
    "profile_format_version",
    "profile_id"
  ]);
  expect(JSON.stringify(restoredPayload)).not.toMatch(
    /effective|output_id|semantic|workspace|local-library/i
  );
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("preserves a rich two-modifier profile through guarded import and reload", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  const originalPayload = {
    profile_format_version: 1,
    profile_id: "rich-profile-fidelity-smoke",
    controller_family: "rectangle",
    dataset_id: "ssbu-13.0.1-gc-left-stick",
    notes: ["Rich profile fidelity smoke."],
    modifiers: [
      {
        modifier_id: "modifier-1",
        label: "Shield Tilt",
        symmetry_mode: "NONE",
        outputs_by_direction: {
          "1": { raw_x: 17, raw_y: 29 },
          "5": { raw_x: 143, raw_y: 119 }
        }
      },
      {
        modifier_id: "modifier-2",
        label: "Air Drift",
        symmetry_mode: "NONE",
        outputs_by_direction: {
          "6": { raw_x: 211, raw_y: 137 },
          "9": { raw_x: 239, raw_y: 221 }
        }
      }
    ]
  };

  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  const importField = page.getByLabel("Import profile JSON");
  await importField.fill(JSON.stringify(originalPayload));
  await page.getByRole("button", { name: "Import JSON" }).click();
  const importConfirmation = page.getByRole("group", { name: "Confirm profile import" });
  await expect(importConfirmation).toBeVisible();
  await importConfirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByLabel("Profile summary")).toContainText("Modifiers1");
  await expect(page.getByLabel("Profile summary")).toContainText("Assignments0");

  await page.getByRole("button", { name: "Import JSON" }).click();
  await page
    .getByRole("group", { name: "Confirm profile import" })
    .getByRole("button", { name: "Confirm" })
    .click();

  const importReport = page.getByLabel("Import report");
  await expect(importReport).toContainText("Modifiers2");
  await expect(importReport).toContainText("Assignments4");
  await expect(page.getByLabel("Profile summary")).toContainText("Modifiers2");
  await expect(page.getByLabel("Profile summary")).toContainText("Assignments4");
  await expect(page.getByRole("region", { name: "Profile review" })).toContainText("Shield Tilt");
  await expect(page.getByRole("region", { name: "Profile review" })).toContainText("Air Drift");

  await page.reload();
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Profile summary")).toContainText("Modifiers2");
  await expect(page.getByLabel("Profile summary")).toContainText("Assignments4");
  await expect(page.getByRole("region", { name: "Profile review" })).toContainText("Shield Tilt");
  await expect(page.getByRole("region", { name: "Profile review" })).toContainText("Air Drift");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const restoredPayload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(restoredPayload).toEqual(originalPayload);
  expect(JSON.stringify(restoredPayload)).not.toMatch(
    /effective|output_id|semantic|workspace|local-library/i
  );
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("round-trips an explicit local library snapshot through guarded load", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  const target = page.getByRole("button", {
    name: /No-smash: Grounded Attack Standing Neutral/
  });
  await expect(target).toHaveCount(1);
  await target.click();
  await page.getByRole("button", { name: "Run selected target" }).click();
  await expect(page.getByLabel("Solver result summary")).toBeVisible();

  await page
    .getByRole("button", { name: "Save assignment to Modifier 1 / 5 - Neutral" })
    .click();
  const saveConfirmation = page.getByRole("region", { name: "Save confirmation" });
  const savedRaw = (await saveConfirmation.innerText()).match(
    /Saved raw \((-?\d+), (-?\d+)\) to Modifier 1 \/ 5 - Neutral\./
  );
  expect(savedRaw, await saveConfirmation.innerText()).not.toBeNull();
  const savedCoordinate = {
    raw_x: Number(savedRaw![1]),
    raw_y: Number(savedRaw![2])
  };

  const library = page.getByLabel("Local browser library");
  await library.locator("summary").click();
  await library.getByRole("button", { name: "Save current profile" }).click();
  const libraryRecord = library.locator("li.local-profile-library-record");
  await expect(libraryRecord).toHaveCount(1);
  const profileId = await libraryRecord.locator("h4").innerText();
  const metadata = libraryRecord.locator("dl.local-profile-library-metadata");
  await expect(metadata.locator("dt")).toHaveText(["Dataset", "Format", "Assignments", "Local ID"]);
  await expect(metadata.locator("dd").nth(0)).toHaveText("ssbu-13.0.1-gc-left-stick");
  await expect(metadata.locator("dd").nth(1)).toHaveText("v1");
  await expect(metadata.locator("dd").nth(2)).toHaveText("1");
  await expect(metadata.locator("dd").nth(3)).toHaveText(/\S+/);

  await page.getByRole("button", { name: "Clear assignments for Modifier 1" }).click();
  const clearConfirmation = page.getByRole("group", { name: "Confirm clearing Modifier 1" });
  await expect(clearConfirmation).toBeVisible();
  await clearConfirmation.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("No assignments saved yet.", { exact: true })).toBeVisible();

  await libraryRecord.getByRole("button", {
    name: `Load ${profileId} from Local browser library`
  }).click();
  const loadConfirmation = page.getByRole("group", { name: `Confirm action for ${profileId}` });
  await expect(loadConfirmation).toBeVisible();
  await loadConfirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("No assignments saved yet.", { exact: true })).toBeVisible();

  await libraryRecord.getByRole("button", {
    name: `Load ${profileId} from Local browser library`
  }).click();
  await page.getByRole("group", { name: `Confirm action for ${profileId}` })
    .getByRole("button", { name: "Confirm" })
    .click();
  await expect(page.getByLabel("Selected direction details")).toContainText(
    `(${savedCoordinate.raw_x}, ${savedCoordinate.raw_y})`
  );
  await expect(library.getByRole("status")).toContainText(
    `Local browser library loaded: ${profileId}`
  );

  const download = page.waitForEvent("download");
  await libraryRecord.getByRole("button", {
    name: `Download neutral JSON for ${profileId}`
  }).click();
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const payload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(Object.keys(payload).sort()).toEqual([
    "controller_family",
    "dataset_id",
    "modifiers",
    "notes",
    "profile_format_version",
    "profile_id"
  ]);
  expect(payload.modifiers).toHaveLength(1);
  expect(Object.keys(payload.modifiers[0]).sort()).toEqual([
    "label",
    "modifier_id",
    "outputs_by_direction",
    "symmetry_mode"
  ]);
  expect(payload.modifiers[0].outputs_by_direction).toEqual({
    "5": savedCoordinate
  });
  expect(JSON.stringify(payload)).not.toMatch(/local_id|saved_at|assignment_count|library|workspace|derived|effective|output_id|semantic/i);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("keeps the working Profile usable when the built-app local library write fails", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.addInitScript((libraryStorageKey) => {
    localStorage.removeItem("senscope.localProfileLibrary.v1");
    localStorage.removeItem("senscope:v1:ssbu-13.0.1-gc-left-stick:app-state");

    const storagePrototype = Storage.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(storagePrototype, "setItem");
    if (descriptor?.value === undefined) {
      throw new Error("Storage.prototype.setItem descriptor is unavailable");
    }

    const nativeSetItem = descriptor.value as (this: Storage, key: string, value: string) => void;
    const state = { interceptions: 0, nativeSetItem };
    Object.defineProperty(window, "__sz7a4WriteFailure", {
      configurable: true,
      value: state
    });
    Object.defineProperty(storagePrototype, "setItem", {
      ...descriptor,
      value(this: Storage, key: string, value: string): void {
        if (this === window.localStorage && key === libraryStorageKey && state.interceptions === 0) {
          state.interceptions += 1;
          Object.defineProperty(storagePrototype, "setItem", descriptor);
          throw new Error("synthetic exact-key local-library write failure");
        }
        nativeSetItem.call(this, key, value);
      }
    });
  }, "senscope.localProfileLibrary.v1");

  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  const editor = page.getByLabel("Manual profile editor");
  await editor.locator("summary").click();
  await focusAndClick(page, editor.getByRole("button", { name: /^5 Neutral .*raw coordinate slot$/ }));
  await editor.getByLabel("Manual raw X").fill("100");
  await editor.getByLabel("Manual raw Y").fill("100");
  await focusAndClick(page, editor.getByRole("button", { name: "Apply raw coordinate" }));
  await expect(page.getByLabel("Selected direction details")).toContainText("(100, 100)");

  const downloadWorkingPayload = async (): Promise<string> => {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
    const artifact = await download;
    const artifactPath = await artifact.path();
    expect(artifactPath).not.toBeNull();
    return readFile(artifactPath!, "utf8");
  };

  const beforeFailure = await downloadWorkingPayload();
  const library = page.getByLabel("Local browser library");
  await library.locator("summary").click();
  await focusAndClick(page, library.getByRole("button", { name: "Save current profile" }));
  await expect(library.getByRole("status")).toHaveText(
    "Local browser library save failed. Storage may be unavailable or full. Use export/import to move profiles manually."
  );
  await expect(library.locator("li.local-profile-library-record")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("senscope.localProfileLibrary.v1"))).toBeNull();
  expect(await page.evaluate(() => (window as unknown as { __sz7a4WriteFailure: { interceptions: number } }).__sz7a4WriteFailure.interceptions)).toBe(1);
  expect(
    await page.evaluate(() => {
      const state = (window as unknown as {
        __sz7a4WriteFailure: { nativeSetItem: Storage["setItem"] };
      }).__sz7a4WriteFailure;
      return Object.getOwnPropertyDescriptor(Storage.prototype, "setItem")?.value === state.nativeSetItem;
    })
  ).toBe(true);
  await expect(page.getByLabel("Profile summary")).toContainText("Assignments1");
  await expect(page.getByLabel("Selected direction details")).toContainText("(100, 100)");
  expect(await page.evaluate(() => localStorage.getItem("senscope:v1:ssbu-13.0.1-gc-left-stick:app-state"))).not.toBeNull();
  expect(await downloadWorkingPayload()).toBe(beforeFailure);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("recovers a valid local library record beside one malformed record", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  const validProfile = {
    profile_format_version: 1,
    profile_id: "senscope-profile-ssbu-13.0.1-gc-left-stick",
    controller_family: "rectangle",
    dataset_id: "ssbu-13.0.1-gc-left-stick",
    notes: ["Neutral Senscope profile."],
    modifiers: [
      {
        modifier_id: "modifier-1",
        label: "Modifier 1",
        symmetry_mode: "NONE",
        outputs_by_direction: {
          "5": { raw_x: 0, raw_y: 11 }
        }
      }
    ]
  };
  const seededLibrary = JSON.stringify({
    version: 1,
    records: [
      {
        local_id: "a3-valid-record",
        saved_at: "2026-09-19T16:00:00.000Z",
        profile_id: validProfile.profile_id,
        profile_format_version: 1,
        dataset_id: validProfile.dataset_id,
        assignment_count: 1,
        payload: validProfile
      },
      {
        local_id: "a3-invalid-record",
        saved_at: "2026-09-19T16:01:00.000Z",
        profile_id: "malformed-profile",
        profile_format_version: 1,
        dataset_id: validProfile.dataset_id,
        assignment_count: 1,
        payload: { profile_id: "malformed-profile" }
      }
    ]
  });

  await page.addInitScript((libraryValue) => {
    if (sessionStorage.getItem("sz7-a3-initialized") !== null) return;
    localStorage.removeItem("senscope:v1:ssbu-13.0.1-gc-left-stick:app-state");
    localStorage.setItem("senscope.localProfileLibrary.v1", libraryValue);
    sessionStorage.setItem("sz7-a3-initialized", "1");
  }, seededLibrary);
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  const library = page.getByLabel("Local browser library");
  await library.locator("summary").click();
  await expect(library.getByRole("status")).toContainText("1 invalid local library record ignored.");
  const records = library.locator("li.local-profile-library-record");
  await expect(records).toHaveCount(1);
  await expect(records.nth(0).locator("h4")).toHaveText(validProfile.profile_id);
  await expect(records.nth(0)).not.toContainText("malformed-profile");
  expect(await page.evaluate(() => localStorage.getItem("senscope.localProfileLibrary.v1"))).toBe(
    seededLibrary
  );

  const summary = page.getByLabel("Profile summary");
  await expect(summary).toContainText("Profile IDsenscope-profile-ssbu-13.0.1-gc-left-stick");
  await expect(summary).toContainText("Assignments0");

  async function downloadWorkingPayload(): Promise<unknown> {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
    const artifact = await download;
    const artifactPath = await artifact.path();
    expect(artifactPath).not.toBeNull();
    return JSON.parse(await readFile(artifactPath!, "utf8"));
  }

  const defaultPayload = await downloadWorkingPayload();

  const loadButton = records.nth(0).getByRole("button", {
    name: `Load ${validProfile.profile_id} from Local browser library`
  });
  await loadButton.click();
  const confirmation = page.getByRole("group", { name: `Confirm action for ${validProfile.profile_id}` });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(confirmation).toBeHidden();
  await expect(summary).toContainText("Assignments0");
  expect(await downloadWorkingPayload()).toEqual(defaultPayload);

  await loadButton.click();
  await page
    .getByRole("group", { name: `Confirm action for ${validProfile.profile_id}` })
    .getByRole("button", { name: "Confirm" })
    .click();
  await expect(summary).toContainText("Assignments1");
  const editor = page.getByLabel("Manual profile editor");
  await editor.locator("summary").click();
  await editor.getByRole("button", { name: /^5 Neutral .*raw coordinate slot$/ }).click();
  await expect(page.getByLabel("Selected direction details")).toContainText("(0, 11)");

  const expectedPayload = await downloadWorkingPayload();
  expect(expectedPayload).toEqual(validProfile);

  await page.reload();
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();
  const reloadedLibrary = page.getByLabel("Local browser library");
  await reloadedLibrary.locator("summary").click();
  await expect(reloadedLibrary.getByRole("status")).toContainText(
    "1 invalid local library record ignored."
  );
  const reloadedRecords = reloadedLibrary.locator("li.local-profile-library-record");
  await expect(reloadedRecords).toHaveCount(1);
  await expect(reloadedRecords.nth(0).locator("h4")).toHaveText(validProfile.profile_id);
  await expect(summary).toContainText("Assignments1");
  await editor.locator("summary").click();
  await editor.getByRole("button", { name: /^5 Neutral .*raw coordinate slot$/ }).click();
  await expect(page.getByLabel("Selected direction details")).toContainText("(0, 11)");
  expect(await page.evaluate(() => localStorage.getItem("senscope.localProfileLibrary.v1"))).toBe(
    seededLibrary
  );
  expect(await downloadWorkingPayload()).toEqual(expectedPayload);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("guards built-app local library deletion by exact record identity", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("sz6-a1-initialized") !== null) return;
    localStorage.removeItem("senscope.localProfileLibrary.v1");
    localStorage.removeItem("senscope:v1:ssbu-13.0.1-gc-left-stick:app-state");
    sessionStorage.setItem("sz6-a1-initialized", "1");
  });
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  const editor = page.getByLabel("Manual profile editor");
  await editor.locator("summary").click();
  const neutralSlot = editor.getByRole("button", { name: /^5 Neutral .*raw coordinate slot$/ });
  const rawX = editor.getByLabel("Manual raw X");
  const rawY = editor.getByLabel("Manual raw Y");
  const applyRaw = editor.getByRole("button", { name: "Apply raw coordinate" });

  async function setNeutralCoordinate(x: number, y: number): Promise<void> {
    await focusAndClick(page, neutralSlot);
    await rawX.fill(String(x));
    await rawY.fill(String(y));
    await focusAndClick(page, applyRaw);
    await expect(page.getByLabel("Selected direction details")).toContainText(`(${x}, ${y})`);
  }

  await setNeutralCoordinate(100, 100);
  const library = page.getByLabel("Local browser library");
  await library.locator("summary").click();
  await focusAndClick(page, library.getByRole("button", { name: "Save current profile" }));

  await setNeutralCoordinate(150, 150);
  await focusAndClick(page, library.getByRole("button", { name: "Save current profile" }));
  const records = library.locator("li.local-profile-library-record");
  await expect(records).toHaveCount(2);
  const deletedRecord = records.nth(0);
  const keptRecord = records.nth(1);
  const keptLocalId = await keptRecord.locator("dd").nth(3).innerText();
  const deletedLocalId = await deletedRecord.locator("dd").nth(3).innerText();
  expect(keptLocalId).not.toBe(deletedLocalId);
  const savedPayloads = await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem("senscope.localProfileLibrary.v1") ?? "{}");
    return (stored.records ?? []).map((record: { payload: unknown }) => JSON.stringify(record.payload));
  });
  expect(new Set(savedPayloads).size).toBe(2);

  await setNeutralCoordinate(200, 200);
  async function downloadWorkingPayload(): Promise<unknown> {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
    const artifact = await download;
    const artifactPath = await artifact.path();
    expect(artifactPath).not.toBeNull();
    return JSON.parse(await readFile(artifactPath!, "utf8"));
  }

  const expectedPayload = await downloadWorkingPayload();

  const deleteButton = deletedRecord.getByRole("button", {
    name: /Delete .* from Local browser library/
  });
  await focusAndClick(page, deleteButton);
  const confirmation = page.getByRole("group", { name: /Confirm action for/ });
  await expect(confirmation).toBeVisible();
  await focusAndClick(page, confirmation.getByRole("button", { name: "Cancel" }));
  await expect(deleteButton).toBeFocused();
  await expect(records).toHaveCount(2);
  await expect(page.getByLabel("Selected direction details")).toContainText("(200, 200)");
  await expect(await downloadWorkingPayload()).toEqual(expectedPayload);

  await focusAndClick(page, deleteButton);
  await page.keyboard.press("Escape");
  await expect(confirmation).toBeHidden();
  await expect(deleteButton).toBeFocused();
  await expect(records).toHaveCount(2);
  await expect(page.getByLabel("Selected direction details")).toContainText("(200, 200)");
  await expect(await downloadWorkingPayload()).toEqual(expectedPayload);

  await focusAndClick(page, deleteButton);
  await focusAndClick(page, confirmation.getByRole("button", { name: "Confirm" }));
  await expect(page.locator("#material-action-status")).toBeFocused();
  await expect(page.locator("#material-action-status")).toContainText("Deleted");
  await expect(records).toHaveCount(1);
  await expect(records.nth(0)).toContainText(keptLocalId);
  await expect(records.nth(0)).not.toContainText(deletedLocalId);

  await page.reload();
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();
  const reloadedLibrary = page.getByLabel("Local browser library");
  await reloadedLibrary.locator("summary").click();
  const reloadedRecords = reloadedLibrary.locator("li.local-profile-library-record");
  await expect(reloadedRecords).toHaveCount(1);
  await expect(reloadedRecords.nth(0)).toContainText(keptLocalId);
  await expect(reloadedRecords.nth(0)).not.toContainText(deletedLocalId);

  const finalPayload = await downloadWorkingPayload();
  expect(finalPayload).toEqual(expectedPayload);
  expect(JSON.stringify(finalPayload)).not.toMatch(/local_id|saved_at|assignment_count|library|workspace|derived|effective|output_id|semantic/i);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("shows the existing failure and retry state when one required asset aborts", async ({ page }) => {
  await page.route(
    (url) => url.toString().includes("raw_to_effective.left_stick"),
    (route) => route.abort()
  );
  await openNewModifierStudy(page);
  await expect(page.getByRole("heading", { name: "Design data could not be loaded" })).toBeVisible();
  const retry = page.getByRole("button", { name: "Retry dataset load" });
  await expect(retry).toBeVisible();
  await retry.focus();
  await expect(retry).toBeFocused();
});

// The beta editor no longer renders the developer dataset report.
// Check the actual responses used by the retry instead.
async function retryWithDataset(page: Page) {
  const [raw, effective] = await Promise.all([
    page.waitForResponse(response => response.ok() && response.url().includes("raw_to_effective.left_stick")),
    page.waitForResponse(response => response.ok() && response.url().includes("effective_outputs.left_stick")),
    page.getByRole("button", { name: "Retry dataset load" }).click(),
  ]);
  expect((await raw.json()).raw_to_effective).toHaveLength(65536);
  expect((await effective.json()).effective_outputs).toHaveLength(10241);
}

test("recovers through Retry after one transient required asset abort", async ({ page }) => {
  const expectedRequestFailures = new Set<string>();
  let expectedConsoleErrorCount = 0;
  const diagnostics = installDiagnostics(
    page,
    expectedRequestFailures,
    (message) => {
      if (expectedConsoleErrorCount === 0 && message === "Failed to load resource: net::ERR_FAILED") {
        expectedConsoleErrorCount += 1;
        return true;
      }
      return false;
    }
  );
  let matchingRequests = 0;
  let expectedAbortCount = 0;

  await page.route(
    (url) => url.toString().includes("raw_to_effective.left_stick"),
    async (route) => {
      matchingRequests += 1;
      if (matchingRequests === 1) {
        expectedAbortCount += 1;
        expectedRequestFailures.add(route.request().url());
        await route.abort();
        return;
      }
      await route.continue();
    }
  );

  await openNewModifierStudy(page);
  await expect(page.getByRole("heading", { name: "Design data could not be loaded" })).toBeVisible();
  const retry = page.getByRole("button", { name: "Retry dataset load" });
  await expect(retry).toBeVisible();
  await retry.focus();
  await expect(retry).toBeFocused();

  const successfulRequestsBeforeRetry = diagnostics.successfulJsonRequests.length;
  await retryWithDataset(page);
  await addNamedModifier(page, "Modifier 1");
  await expect(page.getByRole("group", { name: "Goal category", exact: true })).toBeVisible();
  await expect(page.getByText("Dataset provenance", {exact:true})).toHaveCount(0);

  expect(expectedAbortCount).toBe(1);
  expect(expectedConsoleErrorCount).toBe(1);
  expect(matchingRequests).toBe(2);
  expect(
    diagnostics.successfulJsonRequests.slice(successfulRequestsBeforeRetry).some((url) =>
      url.includes("raw_to_effective.left_stick")
    )
  ).toBeTruthy();
  await expect(page.getByRole("group",{name:"Color map category", exact:true}).getByRole("button",{name:"Aerial attacks",exact:true})).toBeVisible();
  assertExactDatasetJsonRequests(diagnostics.requests, "Retry recovery");
  expect(expectedRequestFailures).toEqual(new Set());
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("recovers through Retry after one JSON-valid dataset identity mismatch", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  let matchingRequests = 0;
  let mutatedResponses = 0;

  await page.route(
    (url) => url.toString().includes("effective_outputs.left_stick"),
    async (route) => {
      matchingRequests += 1;
      if (matchingRequests === 1) {
        mutatedResponses += 1;
        const response = await route.fetch();
        const body = await response.json();
        await route.fulfill({
          response,
          json: { ...body, dataset_id: "mismatched-dataset" }
        });
        return;
      }
      await route.continue();
    }
  );

  await openNewModifierStudy(page);
  await expect(page.getByRole("heading", { name: "Design data could not be loaded" })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText(
    "effectiveOutputs.dataset_id must match manifest.dataset_id"
  );
  const retry = page.getByRole("button", { name: "Retry dataset load" });
  await expect(retry).toBeVisible();
  await retry.focus();
  await expect(retry).toBeFocused();

  await retryWithDataset(page);
  await addNamedModifier(page, "Modifier 1");
  await expect(page.getByRole("group", { name: "Goal category", exact: true })).toBeVisible();
  await expect(page.getByText("Dataset provenance", {exact:true})).toHaveCount(0);

  await expect(page.getByText("Files and sources", {exact:true})).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download study" }).click();
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const payload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(Object.keys(payload).sort()).toEqual([
    "controller_family",
    "dataset_id",
    "modifiers",
    "notes",
    "profile_format_version",
    "profile_id"
  ]);
  expect(payload).toMatchObject({
    profile_format_version: 1,
    profile_id: expect.any(String),
    controller_family: "rectangle",
    dataset_id: "ssbu-13.0.1-gc-left-stick",
    modifiers: expect.any(Array)
  });
  expect(payload.modifiers).toHaveLength(1);
  expect(payload.modifiers[0]).toMatchObject({
    modifier_id: expect.any(String),
    label: expect.any(String),
    symmetry_mode: expect.any(String),
    outputs_by_direction: expect.any(Object)
  });
  for (const coordinate of Object.values(payload.modifiers[0].outputs_by_direction)) {
    expect(coordinate).toEqual({
      raw_x: expect.any(Number),
      raw_y: expect.any(Number)
    });
  }
  expect(payload).not.toHaveProperty("semanticReview");
  expect(payload).not.toHaveProperty("profileSemanticReview");
  expect(payload).not.toHaveProperty("output_id");
  expect(payload).not.toHaveProperty("effective");

  expect(mutatedResponses).toBe(1);
  expect(matchingRequests).toBe(2);
  await expect(page.getByRole("group",{name:"Color map category", exact:true}).getByRole("button",{name:"Aerial attacks",exact:true})).toBeVisible();
  assertExactDatasetJsonRequests(diagnostics.requests, "Retry recovery");
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("contains the source-backed workflow and Retry route at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const diagnostics = installDiagnostics(page);
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();
  await assertMobileContainment(page);

  const target = page.getByRole("button", {
    name: /No-smash: Grounded Attack Standing Neutral/
  });
  await expect(target).toHaveCount(1);
  await focusAndClick(page, target);
  await assertMobileContainment(page);

  await focusAndClick(page, page.getByRole("button", { name: "Run selected target" }));
  await expect(page.getByLabel("Solver result summary")).toBeVisible();
  await assertMobileContainment(page);

  await focusAndClick(
    page,
    page.getByRole("button", { name: "Save assignment to Modifier 1 / 5 - Neutral" })
  );
  await expect(page.getByRole("region", { name: "Save confirmation" })).toContainText("Saved raw");
  await expect(page.getByRole("region", { name: "Profile review" })).toContainText("Review");
  await assertMobileContainment(page);

  await focusAndClick(page, page.getByRole("button", { name: "Clear assignments for Modifier 1" }));
  const clearConfirmation = page.getByRole("group", { name: "Confirm clearing Modifier 1" });
  await expect(clearConfirmation).toBeVisible();
  await assertMobileContainment(page);
  const confirm = clearConfirmation.getByRole("button", { name: "Confirm" });
  await confirm.scrollIntoViewIfNeeded();
  await expect(confirm).toBeVisible();
  await expect(confirm).toBeEnabled();
  await confirm.focus();
  await expect(confirm).toBeFocused();
  await focusAndClick(page, clearConfirmation.getByRole("button", { name: "Cancel" }));
  await assertMobileContainment(page);

  const download = page.waitForEvent("download");
  await focusAndClick(page, page.getByRole("button", { name: "Download neutral Profile JSON" }));
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const payload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(Object.keys(payload).sort()).toEqual([
    "controller_family",
    "dataset_id",
    "modifiers",
    "notes",
    "profile_format_version",
    "profile_id"
  ]);
  expect(payload).toMatchObject({
    profile_format_version: 1,
    profile_id: expect.any(String),
    controller_family: "rectangle",
    dataset_id: expect.any(String),
    notes: ["Neutral Senscope profile."]
  });
  expect(payload.modifiers).toHaveLength(1);
  expect(Object.keys(payload.modifiers[0]).sort()).toEqual([
    "label",
    "modifier_id",
    "outputs_by_direction",
    "symmetry_mode"
  ]);
  expect(Object.keys(payload.modifiers[0].outputs_by_direction)).toEqual(["5"]);
  expect(payload.modifiers[0].outputs_by_direction).toEqual({
    "5": { raw_x: expect.any(Number), raw_y: expect.any(Number) }
  });
  expect(JSON.stringify(payload)).not.toMatch(/effective|output_id|semantic/i);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);

  const failurePage = await page.context().newPage();
  await failurePage.setViewportSize({ width: 390, height: 844 });
  const expectedRequestFailures = new Set<string>();
  let matchingRequests = 0;
  let expectedAbortCount = 0;
  let expectedConsoleErrorCount = 0;
  const failureDiagnostics = installDiagnostics(
    failurePage,
    expectedRequestFailures,
    (message) => {
      if (expectedConsoleErrorCount === 0 && message === "Failed to load resource: net::ERR_FAILED") {
        expectedConsoleErrorCount += 1;
        return true;
      }
      return false;
    }
  );
  await failurePage.route(
    (url) => url.toString().includes("raw_to_effective.left_stick"),
    async (route) => {
      matchingRequests += 1;
      if (matchingRequests === 1) {
        expectedAbortCount += 1;
        expectedRequestFailures.add(route.request().url());
        await route.abort();
        return;
      }
      await route.continue();
    }
  );
  await failurePage.goto(authoringDiagnostics);
  await expect(failurePage.getByText("Load failed", { exact: true })).toBeVisible();
  await assertMobileContainment(failurePage);
  const retry = failurePage.getByRole("button", { name: "Retry" });
  await focusAndClick(failurePage, retry);
  await expect(failurePage.locator("header").getByText("Ready", { exact: true })).toBeVisible();
  await expect(failurePage.getByLabel("Dataset counts")).toContainText("65,536");
  await expect(failurePage.getByLabel("Dataset counts")).toContainText("10,241");
  await assertMobileContainment(failurePage);
  expect(expectedAbortCount).toBe(1);
  expect(expectedConsoleErrorCount).toBe(1);
  expect(matchingRequests).toBe(2);
  expect(expectedRequestFailures).toEqual(new Set());
  expect(failureDiagnostics.errors, failureDiagnostics.errors.join("\n")).toEqual([]);
  await failurePage.close();
});

test("contains the Pro movement source details at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const diagnostics = installDiagnostics(page);
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  await focusAndClick(page, page.getByRole("button", { name: "Pro", exact: true }));
  await expect(page.getByRole("heading", { name: "Pro mode" })).toBeVisible();
  const details = page.getByLabel("Movement overlay source details");
  await expect(details).toHaveCount(1);
  await expect(details).toBeVisible();
  await expect(details.locator("details")).toHaveCount(0);

  const content = details.locator(".movement-overlay-source-details-content");
  await expect(content).toContainText("Registry ID");
  await expect(content).toContainText("Source ID");
  await expect(content).toContainText("Map variant ID");
  await expect(content).toContainText("Membership ID");
  await expect(content).toContainText("Mapping basis");

  const mobileGeometry = await content.evaluate((element) => {
    const detailsElement = element.closest(".movement-overlay-source-details");
    if (!(detailsElement instanceof HTMLElement)) {
      throw new Error("source details section is missing");
    }
    const contentBox = element.getBoundingClientRect();
    const detailsBox = detailsElement.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const rows = [...element.children].map((row) => {
      const box = row.getBoundingClientRect();
      return {
        right: box.right,
        left: box.left,
        scrollWidth: row.scrollWidth,
        clientWidth: row.clientWidth
      };
    });
    return {
      contentRight: contentBox.right,
      detailsRight: detailsBox.right,
      viewportWidth,
      contentScrollWidth: element.scrollWidth,
      contentClientWidth: element.clientWidth,
      rows
    };
  });
  expect(mobileGeometry.contentScrollWidth).toBeLessThanOrEqual(
    mobileGeometry.contentClientWidth
  );
  expect(mobileGeometry.contentRight).toBeLessThanOrEqual(mobileGeometry.detailsRight + 0.5);
  expect(mobileGeometry.detailsRight).toBeLessThanOrEqual(mobileGeometry.viewportWidth + 0.5);
  for (const row of mobileGeometry.rows) {
    expect(row.left).toBeGreaterThanOrEqual(-0.5);
    expect(row.right).toBeLessThanOrEqual(mobileGeometry.contentRight + 0.5);
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
  }
  await assertMobileContainment(page);

  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(details).toBeVisible();
  const desktopWidths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    documentClient: document.documentElement.clientWidth,
    body: document.body.scrollWidth,
    bodyClient: document.body.clientWidth
  }));
  expect(desktopWidths.document).toBeLessThanOrEqual(desktopWidths.documentClient);
  expect(desktopWidths.body).toBeLessThanOrEqual(desktopWidths.bodyClient);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});

test("guards built-app modifier deletion and preserves the remaining profile", async ({ page }) => {
  const diagnostics = installDiagnostics(page);
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  await focusAndClick(page, page.getByRole("button", { name: /No-smash: Grounded Attack Standing Neutral/ }));
  await focusAndClick(page, page.getByRole("button", { name: "Run selected target" }));
  await expect(page.getByLabel("Solver result summary")).toBeVisible();
  await focusAndClick(page, page.getByRole("button", { name: "Save assignment to Modifier 1 / 5 - Neutral" }));

  const editor = page.getByLabel("Manual profile editor");
  await editor.locator("summary").click();
  await focusAndClick(page, editor.getByRole("button", { name: "Add modifier" }));
  const deleteButton = editor.getByRole("button", { name: "Delete active" });
  await focusAndClick(page, deleteButton);
  const deletion = page.getByRole("group", { name: "Confirm modifier deletion" });
  await expect(deletion).toBeVisible();
  await expect(deletion.getByRole("button", { name: "Confirm" })).toBeFocused();
  await expect(page.getByLabel("Profile summary")).toContainText("Modifiers2");

  await focusAndClick(page, deletion.getByRole("button", { name: "Cancel" }));
  await expect(deleteButton).toBeFocused();
  await focusAndClick(page, deleteButton);
  await focusAndClick(page, deletion.getByRole("button", { name: "Confirm" }));
  await expect(page.locator("#material-action-status")).toBeFocused();
  await expect(page.locator("#material-action-status")).toHaveText("Deleted Modifier 2.");
  await expect(page.getByLabel("Profile summary")).toContainText("Modifiers1");
  await expect(page.getByLabel("Profile summary")).toContainText("Assignments1");

  const download = page.waitForEvent("download");
  await focusAndClick(page, page.getByRole("button", { name: "Download neutral Profile JSON" }));
  const artifact = await download;
  const artifactPath = await artifact.path();
  expect(artifactPath).not.toBeNull();
  const payload = JSON.parse(await readFile(artifactPath!, "utf8"));
  expect(payload.modifiers).toHaveLength(1);
  expect(payload.modifiers[0].outputs_by_direction).toEqual({
    "5": { raw_x: expect.any(Number), raw_y: expect.any(Number)
    }
  });
  expect(JSON.stringify(payload)).not.toMatch(/effective|output_id|semantic|workspace|local-library/i);
  expect(diagnostics.errors, diagnostics.errors.join("\n")).toEqual([]);
});
