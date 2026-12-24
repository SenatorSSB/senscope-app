import { authoringDiagnostics } from "./fixtures/profile-ide-designer";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

for (const foreign of [false, true]) {
  test(`manual guide preserves raw Neutral and reports ${foreign ? "foreign" : "matching"} dataset`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    const datasetId = "ssbu-13.0.1-gc-left-stick";
    const profile = {
      profile_format_version: 1,
      profile_id: "manual-guide-compatibility",
      controller_family: "rectangle",
      dataset_id: foreign ? "foreign-manual-guide" : datasetId,
      modifiers: [{
        modifier_id: "manual-guide",
        label: "Manual guide",
        symmetry_mode: "NONE",
        outputs_by_direction: {
          "4": { raw_x: 31, raw_y: 140 },
          "5": { raw_x: 90, raw_y: 150 },
          "6": { raw_x: 219, raw_y: 126 }
        }
      }]
    };
    await page.goto(authoringDiagnostics);
    await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();
    await page.getByLabel("Import profile JSON").fill(JSON.stringify(profile));
    await page.getByRole("button", { name: "Import JSON", exact: true }).click();
    await page.getByRole("group", { name: "Confirm profile import" })
      .getByRole("button", { name: "Confirm", exact: true }).click();

    const report = page.getByRole("article", { name: "Smash Box manual-entry guide adapter report", exact: true });
    await report.getByText("Diagnostics", { exact: true }).click();
    await report.getByText("Capability details", { exact: true }).click();
    await report.getByText("Preview artifacts", { exact: true }).click();
    const preview = report.getByRole("article", { name: "Smash Box manual-entry guide preview artifact" });
    await expect(preview).toContainText("This guide does not generate a Smash Box Designer import file.");
    await expect(report).toContainText("Modifier manual-guide · Direction 5 · Raw (90, 150)");
    const unsupported = report.getByRole("region", { name: "Unsupported adapter capabilities" });
    if (foreign) {
      await expect(preview).toContainText("Profile dataset: foreign-manual-guide");
      await expect(preview).toContainText(`Loaded dataset: ${datasetId}`);
      await expect(preview).toContainText("Effective/game output: Unavailable (dataset mismatch).");
      await expect(report.getByText("dataset_mismatch", { exact: true })).toBeVisible();
      await expect(unsupported).toContainText("Dataset effective preview");
    } else {
      await expect(preview).toContainText(`Dataset: ${datasetId}`);
      await expect(report.getByText("dataset_mismatch", { exact: true })).toHaveCount(0);
      await expect(unsupported).toContainText("No unsupported capabilities reported.");
    }
    await report.screenshot({ path: testInfo.outputPath("manual-guide-report.png") });

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
    const artifact = await download;
    expect(JSON.parse(await readFile((await artifact.path())!, "utf8"))).toEqual(profile);
    expect(errors).toEqual([]);
  });
}
