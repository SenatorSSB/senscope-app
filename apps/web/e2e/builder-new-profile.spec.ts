import { expect, test } from "@playwright/test";
import { compileNativeAbi3 } from "@senscope/glyph-native";
import {
  decodeAuthoringManifest,
  inspectCompletePackageBytes,
} from "@senscope/glyph-protocol/complete-package";
import {
  fileDownload,
  openWorkspace,
  productButton,
  projectBackup,
  saveCurrent,
} from "./fixtures/profile-product-helpers";

for (const width of [390, 1280, 1440]) {
  test(`offline ABI3 profile keeps its settings and compiled bytes across browsers at ${width}px`, async ({
    page,
    browser,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await productButton(page, "Create a profile offline").click();
    const form = page.getByRole("group", {
      name: "New Glyph profile",
      exact: true,
    });
    await expect(
      form.getByRole("group", { name: "Ultimate format" }),
    ).toHaveCount(0);
    await form
      .getByLabel("Profile name", { exact: true })
      .fill("Fresh Ultimate");
    await form.getByRole("button", { name: "FGC", exact: true }).click();
    await form.getByLabel("DInput", { exact: true }).uncheck();
    await form.getByLabel("Nintendo Switch USB", { exact: true }).uncheck();
    await form.getByLabel("Start with button assignments").uncheck();
    await productButton(page, "Create profile").click();
    await expect(
      page.getByRole("heading", {
        name: "Fresh Ultimate — Overview",
        exact: true,
      }),
    ).toBeVisible();
    const initial = JSON.parse(await projectBackup(page));
    expect(initial).toMatchObject({
      native_format_version: 3,
      layout_plate: 2,
      package_settings: { name: "Fresh Ultimate", backends: [2, 3], rank: 0 },
    });
    const disclosure = page.getByText("Download a compiled profile file", {
      exact: true,
    });
    await disclosure.click();
    await productButton(page, "Compile complete profile").click();
    const original = await fileDownload(page, "Download compiled package");

    await openWorkspace(page, "Controller");
    await page
      .getByRole("group", { name: "FGC plate buttons" })
      .getByRole("button", { name: "RF1", exact: true })
      .click();
    await productButton(page, "Digital A").click();
    await openWorkspace(page, "File / Share");
    await disclosure.click();
    await expect(
      productButton(page, "Compile complete profile"),
    ).toBeDisabled();
    await saveCurrent(page);
    await expect(productButton(page, "Download compiled package")).toHaveCount(
      0,
    );
    await productButton(page, "Compile complete profile").click();
    const compiled = await fileDownload(page, "Download compiled package");
    expect(compiled.bytes).not.toEqual(original.bytes);
    const backup = await fileDownload(page, "Export project backup");
    const edited = JSON.parse(backup.bytes.toString());
    expect(edited.project_id).toEqual(initial.project_id);
    const body = inspectCompletePackageBytes(compiled.bytes);
    if (body.version !== 2) throw Error("Expected complete package version 2");
    expect(body.nativeBody).toEqual(
      Array.from((await compileNativeAbi3(edited.native_source_text)).body),
    );
    expect(
      decodeAuthoringManifest(Uint8Array.from(body.authoringMetadata)),
    ).toEqual(edited.stored_labels);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.reload();
    expect(await projectBackup(page)).toEqual(backup.bytes.toString());

    const fresh = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      await fresh.goto("/");
      await productButton(fresh, "Open or import a file").click();
      await fresh.getByLabel("Choose file", { exact: true }).setInputFiles({
        name: backup.name,
        mimeType: "application/json",
        buffer: backup.bytes,
      });
      await productButton(fresh, "Open inspected project").click();
      await openWorkspace(fresh, "Controller");
      await expect(
        fresh
          .getByRole("group", { name: "FGC plate buttons" })
          .getByRole("button", { name: "RF1 · A", exact: true }),
      ).toBeVisible();
      await saveCurrent(fresh);
      expect(await projectBackup(fresh)).toEqual(backup.bytes.toString());
      await fresh
        .getByText("Download a compiled profile file", { exact: true })
        .click();
      await productButton(fresh, "Compile complete profile").click();
      expect(
        (await fileDownload(fresh, "Download compiled package")).bytes,
      ).toEqual(compiled.bytes);
    } finally {
      await fresh.close();
    }
  });
}
