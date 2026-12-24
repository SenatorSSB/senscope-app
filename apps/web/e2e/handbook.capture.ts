// Run only via npm run handbook:capture. Fresh contexts and synthetic data only.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { emulate, transcript, changeSet, openSet } from "./fixtures/whole-glyph";
const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true });
const go = (page: Page, name: string) => page.getByRole("link", { name, exact: true }).click();
const key = (page: Page, id: string) =>
  page
    .getByRole("group", { name: /plate buttons$/ })
    .getByRole("button", { name: new RegExp("^" + id + "(?: ·|$)") });
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });
type Mark = [Locator, "above" | "aboveRight" | "below" | "left" | "right", number?, number?];

// Anchor numbered callouts to live controls. Never bake viewport positions into the guide.
async function shot(page: Page, name: string, frame: Locator[], marks: Mark[] = []) {
  await page.mouse.move(0, 0);
  await page.evaluate(async () => {
    document.body.tabIndex = -1;
    document.body.focus({ preventScroll: true });
    document.body.removeAttribute("tabindex");
    await document.fonts.ready;
    window.scrollTo(0, 0);
  });
  const bounds = async (target: Locator) => {
    await expect(target).toBeVisible();
    return (await target.boundingBox())!;
  };
  const boxes = await Promise.all(frame.map(bounds));
  for (const [i, [control, side, dx = 0, dy = 0]] of marks.entries()) {
    const rect = await bounds(control);
    await page.evaluate(
      ({ rect: r, side, i, dx, dy }) => {
        const mark = document.createElement("div");
        const badge = document.createElement("span");
        const x =
          side === "left"
            ? -21
            : side === "right"
              ? r.width + 21
              : side === "aboveRight"
                ? r.width + 12
                : r.width / 2;
        const y = side.startsWith("above") ? -22 : side === "below" ? r.height + 22 : r.height / 2;
        mark.style.cssText = `pointer-events:none;position:absolute;z-index:2147483647;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;outline:3px solid #ffce68;outline-offset:3px;border-radius:${Math.abs(r.width - r.height) < 2 ? "50%" : "5px"};box-shadow:0 0 0 8px #10131699;`;
        badge.textContent = String(i + 1);
        badge.style.cssText = `position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%);background:#ffce68;color:#11171a;border-radius:50%;font:bold 18px/30px system-ui;text-align:center;width:30px;box-shadow:0 0 0 2px #101316;`;
        mark.dataset.handbookMark = String(i);
        badge.style.translate = dx + "px " + dy + "px";
        mark.append(badge);
        document.body.append(mark);
      },
      { rect, side, i, dx, dy },
    );
    boxes.push(rect, (await page.locator(`[data-handbook-mark="${i}"] span`).boundingBox())!);
  }
  const x = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.x))) - 16);
  const y = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.y))) - 16);
  const width = Math.ceil(Math.max(...boxes.map((b) => b.x + b.width))) + 16 - x;
  const height = Math.ceil(Math.max(...boxes.map((b) => b.y + b.height))) + 16 - y;
  await page.screenshot({
    path: "docs/handbook/images/" + name + ".png",
    clip: { x, y, width, height },
    animations: "disabled",
    fullPage: true,
  });
  await page.evaluate(() =>
    document.querySelectorAll("[data-handbook-mark]").forEach((node) => node.remove()),
  );
}

async function start(page: Page, starter = true, illustrate = false) {
  await page.goto("/");
  const create = button(page, "Create a profile offline");
  await expect(create).toBeVisible();
  if (illustrate)
    await shot(
      page,
      "start",
      [page.locator(".ide-feature:visible")],
      [
        [create, "right"],
        [button(page, "Configure on Glyph"), "left"],
        [button(page, "Open or import a file"), "below"],
      ],
    );
  await create.click();
  const name = field(page, "Profile name");
  await name.fill("Training");
  const check = page.getByLabel("Start with button assignments");
  if (!starter) await check.uncheck();
  if (illustrate)
    await shot(
      page,
      "create",
      [name.locator(".."), button(page, "Create profile")],
      [
        [name, "left"],
        [button(page, "Everything"), "left"],
        [check, "left"],
        [button(page, "Create profile"), "left"],
      ],
    );
  await button(page, "Create profile").click();
  await expect(page.getByRole("link", { name: "Controller", exact: true })).toBeVisible();
}

test("first profile and files", async ({ page }) => {
  await start(page, true, true);
  await go(page, "Controller");
  await key(page, "LT6").click();
  const input = page.getByRole("region", { name: "Selected physical input" });
  const a = button(input, "Digital A");
  await a.click();
  await expect(a).toHaveAttribute("aria-pressed", "true");
  await shot(
    page,
    "assign",
    [
      page.getByRole("group", { name: /plate buttons$/ }),
      input.locator("h2").first(),
      input.getByRole("group", { name: "Game button assignments" }),
    ],
    [
      [key(page, "LT6"), "right"],
      [a, "left"],
      [button(page, "Try holds"), "above"],
    ],
  );
  await button(page, "Try holds").click();
  await key(page, "LT6").click();
  const output = page.getByRole("region", { name: "Controller output" });
  const game = output.getByRole("row", { name: /^Game buttons/ });
  await expect(game).toContainText("Digital A");
  await shot(
    page,
    "test",
    [page.getByRole("group", { name: /plate buttons$/ }), output.locator("table").first()],
    [
      [key(page, "LT6"), "right"],
      [game, "left"],
    ],
  );
  await button(page, "Back to editing").click();
  await button(page, "Save locally").click();
  await expect(page.getByText("Saved locally", { exact: true }).first()).toBeVisible();
  await shot(
    page,
    "save",
    [page.locator(".ide-page-head:visible")],
    [
      [button(page, "Save locally"), "above"],
      [button(page, "Prepare for Glyph"), "above"],
    ],
  );
  await button(page, "Opposite directions (SOCD)").click();
  await shot(
    page,
    "socd",
    ["Left stick X", "Left stick Y", "Right stick X", "Right stick Y"].map((name) =>
      page.getByRole("group", { name, exact: true }),
    ),
  );
  await go(page, "File / Share");
  await shot(
    page,
    "backup",
    [page.locator(".ide-file-grid").getByRole("heading").first(), button(page, "Export project backup")],
    [
      [field(page, "Choose file"), "below"],
      [button(page, "Export project backup"), "right"],
    ],
  );
});

test("share a working draft with an agent", async ({page}) => {
  await start(page);
  await go(page, "File / Share");
  const panel = page.getByRole("region", {name:"Work with a coding agent"});
  await shot(page, "agent-draft", [panel], [[button(panel, "Choose working folder"), "left"]]);
});

test("lighting on one button", async ({ page }) => {
  await start(page);
  await go(page, "Controller");
  await key(page, "LT6").click();
  const lights = page.getByRole("region", { name: "Button lighting" });
  const mode = button(lights, "Static");
  await mode.click();
  await field(page, "Button color").fill("#1be6cd");
  await shot(
    page,
    "lighting",
    [lights],
    [
      [mode, "aboveRight"],
      [field(page, "Lighting button"), "left"],
      [button(lights, "No light"), "left"],
    ],
  );
});

test("inspect shield and choose an avoidance goal", async ({page}) => {
  await start(page);
  await go(page, "Design");
  await field(page, "Modifier name").fill("Shield control");
  await button(page, "Add").click();
  await button(page, "5 - Neutral").click();
  const group = (name: string) => page.getByRole("group", {name, exact: true});
  await button(group("Goal category"), "Shield").click();
  await expect(group("Goal").getByRole("button")).toHaveCount(6);
  const avoid = button(group("Goal"), "Avoid both");
  await avoid.click();
  const find = button(page, "Find coordinates");
  await find.click();
  const matches = page.getByText("22,563 coordinates match this query.", {exact:true});
  await expect(matches).toBeVisible();
  await shot(page, "shield-goals", [page.getByRole("heading", {name:"Design from a Smash goal"}), matches],
    [[avoid, "right", 7], [find, "left", -7]]);
  const map = button(group("Color map category"), "Shield");
  await map.click();
  await field(page,"X offset").fill("54");
  await field(page,"Y offset").fill("-60");
  await page.mouse.move(2, 2);
  const preview = group("Preview");
  await expect(preview).toContainText("Spot dodge and roll");
  await expect(page.locator(".design-legend-colors .design-zone-swatch")).toHaveCount(4);
  await shot(page, "shield-map", [
    page.locator(".design-inspect h2").first(), page.locator(".design-map-stage"), page.locator(".design-maps .design-source-scope"),
  ], [[map, "right", 6]]);
});

test("neutral attack goals", async ({ page }) => {
  await start(page);
  await go(page, "Design");
  await field(page, "Modifier name").fill("Up tilt");
  await button(page, "Add").click();
  await button(page, "8 - Up").click();
  const attacks = button(page.getByRole("group", { name: "Goal category", exact: true }), "Attacks");
  await attacks.click();
  const context = page.getByRole("group", { name: "Goal context 2", exact: true });
  await expect(button(context, "Neutral stick")).toHaveAttribute("aria-pressed", "true");
  const tilt = button(page.getByRole("group", { name: "Goal", exact: true }), "U-Tilt");
  await tilt.click();
  const solve = button(page, "Find coordinates");
  await solve.click();
  const matches = page.getByText("1,564 coordinates match this query.", { exact: true });
  await expect(matches).toBeVisible({ timeout: 15000 });
  await shot(page, "neutral-goals",
    [page.getByRole("heading", { name: "Design from a Smash goal" }), matches, solve],
    [[attacks, "left", 8], [solve, "left", 8]]);
  await button(page, "Apply to Up tilt · 8").click();
  await expect(page.getByText(/Applied to Up tilt · 8/)).toBeVisible();
});

test("design and solve", async ({ page }) => {
  await start(page);
  await go(page, "Design");
  await field(page, "Modifier name").fill("Short reach");
  await page.getByLabel("Start from base stick").check();
  await button(page, "Add").click();
  const right = button(page, "6 - Right");
  await right.click();
  const x = field(page, "X offset");
  await x.fill("40");
  const apply = button(page, "Apply to Short reach · 6");
  await expect(apply).toBeEnabled();
  await shot(
    page,
    "design",
    [
      page.locator(".design-direction-controls").locator("..").locator("h2").first(),
      apply,
      field(page, "Y offset"),
    ],
    [
      [right, "aboveRight"],
      [x, "left"],
      [apply, "left"],
    ],
  );
  await apply.click();
  await button(page, "Assign to a button").click();
  await key(page, "LT5").click();
  const assign = button(page, "Assign Short reach to LT5");
  await shot(
    page,
    "assign-modifier",
    [
      page.getByRole("group", { name: /plate buttons$/ }),
      page.getByRole("region", { name: "Selected physical input" }).locator("h2").first(),
      page.getByRole("group", { name: "Game button assignments" }),
      assign,
    ],
    [
      [key(page, "LT5"), "left"],
      [assign, "left"],
    ],
  );
  await assign.click();
  await button(page, "Try holds").click();
  const output = page.getByRole("region", { name: "Controller output" });
  const stick = output.getByRole("row", { name: /^Left stick/ });
  await key(page, "LF1").click();
  await expect(stick).toContainText("Right 67");
  await key(page, "LT5").click();
  await expect(stick).toContainText("Right 40");
  await button(page, "Back to editing").click();
  await go(page, "Design");
  await button(page, "Add modifier").click();
  await field(page, "Modifier name").fill("Crouching special");
  await button(page, "Add").click();
  await button(page, "5 - Neutral").click();
  for (const [name, value] of [
    ["Goal category", "Special attacks"],
    ["Goal context", "Crouching"],
    ["Goal", "Weak Side-B"],
  ]) {
    await button(page.getByRole("group", { name, exact: true }), value).click();
  }
  const solve = button(page, "Find coordinates");
  await solve.click();
  const matches = page.getByText("2,348 coordinates match this query.", { exact: true });
  await expect(matches).toBeVisible({ timeout: 15000 });
  await shot(
    page,
    "goals",
    [page.getByRole("heading", { name: "Design from a Smash goal" }), matches, solve],
    [[solve, "left"]],
  );
  await shot(page, "map", [
    page.locator(".design-direction-controls").locator("..").locator("h2").first(),
    page.locator(".design-direction-controls").locator("..").locator("canvas").first(),
  ]);
});

test("layers and rules", async ({ page }) => {
  await start(page);
  await go(page, "Controller");
  await button(page, "New sublayer from Base").click();
  await field(page, "Layer name").fill("Thumb X");
  await button(page, "Create sublayer").click();
  await key(page, "LT3").click();
  const done = button(page, "Done choosing hold buttons");
  await shot(
    page,
    "layer",
    [
      page.getByRole("group", { name: /plate buttons$/ }),
      done,
      page.getByRole("heading", { name: "Button layout", exact: true }),
    ],
    [
      [key(page, "LT3"), "above", 28, 3],
      [done, "right"],
    ],
  );
  await done.click();
  await key(page, "RF1").click();
  const input = page.getByRole("region", { name: "Selected physical input" });
  await button(input, "Digital A").click();
  await button(input, "Digital X").click();
  await button(page, "Try holds").click();
  const game = page
    .getByRole("region", { name: "Controller output" })
    .getByRole("row", { name: /^Game buttons/ });
  await button(page, "Reset scenario").click();
  await key(page, "RF1").click();
  await expect(game).toContainText("Digital A");
  await key(page, "LT3").click();
  await expect(game).toContainText("Digital X");
  await shot(
    page,
    "test-layer",
    [
      page.getByRole("group", { name: /plate buttons$/ }),
      page.getByRole("region", { name: "Controller output" }).locator("table").first(),
    ],
    [
      [key(page, "RF1"), "below", 12, 12],
      [key(page, "LT3"), "above", 28, 3],
      [game, "left"],
    ],
  );
  await key(page, "LT3").click();
  await expect(game).toContainText("Digital A");
  await button(page, "Back to editing").click();
  await button(page.getByRole("group", { name: "Button layouts" }), "Base").click();
  await key(page, "RF5").click();
  await button(page.getByRole("region", { name: "Selected physical input" }), "Digital A").click();
  await button(page, "Stick rules").click();
  await button(page.getByRole("group", { name: "Stick position" }), "Up").click();
  await key(page, "RF5").click();
  await button(page, "Try these holds").click();
  await key(page, "LF5").click();
  await shot(page, "rule", [
    page.getByRole("table", { name: "Stick results" }),
    page.locator("fieldset.gameplay-editor"),
    page.getByRole("group", { name: /plate buttons$/ }),
  ]);
});

test("angle a right-stick Up during a left-stick hold", async ({ page }) => {
  await start(page);
  await go(page, "Controller");
  await button(page, "New stick rule").click();
  await button(page, "Change a button while holding others").click();
  await button(page, "RT5").click();
  await button(page.getByRole("group", { name: "Left stick shortcut" }), "Down-left").click();
  await button(page.getByRole("group", { name: "Desired output" }), "Up-right").click();
  const table = page.getByRole("table", { name: "Stick results" });
  const right = table.getByRole("row", { name: /^Right stick/ });
  await expect(right).toContainText("8 ↑");
  await shot(
    page,
    "angle",
    [table, page.locator("fieldset.gameplay-editor"), page.getByRole("group", { name: /plate buttons$/ })],
    [
      [button(page, "Change coordinate"), "left"],
      [right, "left"],
    ],
  );
  await button(page, "Press directions").click();
  await expect(right).toContainText("9 ↗");
});

test("virtual Glyph with simulated device", async ({page}) => {
  await emulate(page,[...await transcript('download'),...await transcript('upload')]);
  await page.goto("/#/glyph");
  const connect = button(page, "Download from Glyph");
  await shot(page, "connect", [page.locator(".ide-glyph-header"), page.getByRole("region", {name:"Write to Glyph"})], [[connect,"left"]]);
  await connect.click();
  const image = page.getByRole("region", { name: "Virtual Glyph", exact: true });
  const pending = page.getByRole("region", { name: "Pending changes" });
  await expect(image).toBeVisible();
  await page.setViewportSize({width:1380,height:2600});
  await shot(page,"import",[image.getByRole("heading",{name:"Profile slots"}),image.getByRole("table")],
    [[button(page,"Edit Starter Full"),"left"]]);
  const panel=page.getByRole("region",{name:"Profile sets",exact:true});
  await panel.getByText("Profile sets · backups and agent tools").click();
  await shot(page,"profile-set",[panel],[
    [button(panel,"Export saved set"),"left"],
    [button(panel,"Open profile set"),"above"],
    [button(panel,"Share set with agent"),"right"],
  ]);
  await changeSet(page);
  await shot(page, "compare", [image]);
  const apply = button(page, "Upload to Glyph");
  await shot(page, "pending", [pending, page.getByRole("group", {name: "Glyph upload"})], [[apply, "left"]]);
  await apply.click();
  const verified=page.getByRole("region",{name:"Saved to Glyph"});
  await expect(verified).toBeVisible({timeout:15000});
  await verified.screenshot({path:"docs/handbook/images/verified.png",animations:"disabled"});
});

test("virtual Glyph after an interruption", async ({page})=>{
  const first=await transcript('download');
  await emulate(page,[...first,...await transcript('upload')],{cut:first.length+5});
  await openSet(page);
  await changeSet(page);
  await button(page,"Upload to Glyph").click();
  await expect(button(page,"Download retained copy")).toBeVisible();
  await shot(page,"recovery",[page.getByRole("region",{name:"Upload recovery"})],[[button(page,"Download retained copy"),"left"]]);
});
