# Keeping the player handbook current

Revisit the handbook in every change that affects how someone uses Senscope. The numbered Markdown files and the PNGs here supply both the repository book and the in-app reader. Edit them once.

## Review a change

1. Walk through the task starting where a player would start. Check the first visit and an existing profile. Follow changes into the other chapters where the same feature appears. A new menu name, changed default, new restriction, changed recovery path or reordered control can all affect instructions.
2. Update the steps and examples. Say what to do, what a successful result looks like and how to get back if it goes wrong. Distinguish testing, editing, local saves, queued changes and immediate writes. Use the labels in the app.
3. Refresh affected pictures using the capture instructions below. Open the changed section in the app, check the steps with it beside the editor, and check the small-screen view. Include new routes in the [contents](README.md) and check the starting chapter chosen by the app.
4. Run `npm run check:handbook`. It checks chapter order, index links, internal destinations, tables and captioned images. It also reports source areas changed since the last recorded review. It runs in `npm run test:web`.
5. After reviewing the affected journeys, record a short finding. For example, `npm run handbook:review -- "Checked first import and queued updates. Updated chapters 9 and 10 and the import image."` If users see no difference, name the workflow you checked and explain why the steps still apply. Include `review.json` in the same change. Rerun `npm run check:handbook`.
6. Run `npm run build:web` and `npx playwright test apps/web/e2e/handbook.spec.ts` to check the production reader. Report which workflows you verified and any untested steps.

The review record compares the web and package runtime source trees with the reviewed versions. This works without Git history and also flags some internal edits. It cannot tell whether an explanation is correct. Check changes outside those trees too, including data, firmware and hosting changes that affect users. Never refresh the record automatically in a build.

## Recreate an illustration

Run `npm run handbook:capture` with the web dependencies, local compiled datasets and Playwright Chromium available. To update just one walkthrough, use a test title, for example `npm run handbook:capture -- -g "lighting on one button"`. The isolated configuration starts a temporary local site on port 5189. Ordinary reader tests leave screenshots alone.

The walkthroughs in [handbook.capture.ts](../../apps/web/e2e/handbook.capture.ts) use fresh browser contexts, example projects and simulated Glyph responses. Keep personal profiles, hardware identifiers and private captures out of these files. Anchor numbered highlights to the actual controls. Inspect the new images for clipped text, marks covering other controls, legible labels and accurate captions. Keep each picture next to its instructions.

## Writing for both readers

- Use a two-digit chapter number and a short slug, for example `01-start.md`. Start with one level-one title, a one-paragraph introduction and a level-two section. Use level-three headings for subdivisions. Separate blocks with a blank line.
- Use ordinary prose, bold text, inline code, numbered steps, bullets, simple pipe tables and single-paragraph callouts starting with `> `. Keep one list item per line. Use plain text in titles and section headings.
- Link directly to another numbered chapter by filename. Put each image on its own line with a descriptive caption and a relative path under `images/`. Keep the instructions usable without seeing a highlight or distinguishing colors. The app renders a restricted Markdown subset with no embedded HTML.
- Add a chapter group or search term in [book.ts](../../apps/web/src/handbook/book.ts) if needed. Keep tests for searches phrased the way a player would ask.
