# Glyph Ultimate starter profiles

Fresh Install already puts these four editable profiles on Glyph. To change one you use, [download it from Glyph](../../docs/handbook/09-connect.md) and choose **Edit**. To get an original starter back without erasing anything, open one of the files below. **New profile** uses a different set of assignments.

## Choose your plate

Match the buttons on your controller to the [plate pictures](https://github.com/SenatorSSB/glyph-ultimate-expanded#match-your-physical-plate).

| Your plate | Project file | C-stick |
| --- | --- | --- |
| Everything | [Starter Full](starter-full.senscope.json) | Right thumb cluster |
| Platform Fighter | [Starter Plat](starter-plat.senscope.json) | Right thumb cluster |
| FGC | [Starter FGC](starter-fgc.senscope.json) | Unassigned |
| Split FGC | [Starter Split](starter-split.senscope.json) | Unassigned |

1. On GitHub, open the project link and choose **Download raw file**. If you have the source folder, use the matching `.senscope.json` file from this directory.
2. In **My Profiles**, choose **Open or import a file** or **Open / Import**. Pick the file, check the name and choose **Open inspected project**.
3. Choose **Controller → Inputs → Try holds**. Hold → and add each modifier separately. **Tilt1** gives [59, 0], **Tilt2** gives [35, 0] and **Flipper** gives [−59, 0].
4. Choose **Save locally** to keep an editable copy. To put it on the controller, [prepare the profile and review the list](../../docs/handbook/10-apply.md).

All four starters support DInput, XInput, GameCube and Switch USB. Both axes of both sticks use [second input priority with reactivation](../../GLOSSARY.md#buttons-and-sticks). Hold ←, add →, then release → to return to ←. Pressing both at once starts neutral.

## Button assignments

In **Controller → Inputs**, turn on **Show button IDs** to match the table to your layout. The LED column gives the starting button colour.

| Function | Full and Plat | FGC | Split | LED |
| --- | --- | --- | --- | --- |
| Left stick ← ↓ ↑ → | LF3 LF5 LF2 LF1 | LF8 LF7 LT6 LF6 | LF3 LF5 LF2 LF1 | `#676363` |
| Right stick ← ↓ ↑ → | RT3 RT2 RT5 RT4 | — | — | `#f9d508` |
| Tilt1 | LT1 | RF13 | LT1 | `#03ccfe` |
| Tilt2 | LT2 | RF14 | RF9 | `#03ccfe` |
| Flipper | RF4 | RF1 | RF4 | `#03ccfe` |
| A | RT1 | RF16 | RT1 | `#0df328` |
| B | RF2 | RF11 | RF2 | `#fa0606` |
| X | RF3 | RF12 | RF3 | `#958383` |
| Y | RF8 | MB6 | RF8 | `#958383` where available |
| GameCube Z / Switch R | RF1 | RF10 | RF1 | `#a00ccd` |
| L / Switch ZL | LF4 | RF15 | RF5 | `#fb04f7` |
| R / Switch ZR | LT5 | RF5 | RF6 | `#fb04f7` |
| Start | MB7 | MB7 | MB7 | No LED |
| System menu | MB1 | MB1 | MB1 | `#0ee081` |

On FGC, Y is the small unlit button beside Start. This leaves all three modifiers on large buttons. When several modifiers are held together, Tilt1 takes priority, followed by Tilt2 and then Flipper.

## For developers

The plate IDs are Everything 1, FGC 2, Split FGC 3 and Platform Fighter 4. Each project includes native source, plate, supported connections, labels and lighting. The plate field describes the project and cannot detect the installed hardware. The native body alone omits settings and the name index. A project does not specify slot order or startup defaults.

From the Senscope root, run the following after installing dependencies. For validation or inspection, substitute the filename for your plate. The simulations show Right alone, Right with each modifier, then release.

```sh
npm run --silent profile -- validate profiles/starters/starter-full.senscope.json
npm run --silent profile -- inspect profiles/starters/starter-full.senscope.json
npm run --silent profile -- simulate profiles/starters/starter-full.senscope.json --steps 'LF1;LF1+LT1;LF1+LT2;LF1+RF4;-'
npm run --silent profile -- simulate profiles/starters/starter-plat.senscope.json --steps 'LF1;LF1+LT1;LF1+LT2;LF1+RF4;-'
npm run --silent profile -- simulate profiles/starters/starter-fgc.senscope.json --steps 'LF6;LF6+RF13;LF6+RF14;LF6+RF1;-'
npm run --silent profile -- simulate profiles/starters/starter-split.senscope.json --steps 'LF1;LF1+LT1;LF1+RF9;LF1+RF4;-'
node --test --test-name-pattern='starter library' tools/profile/cli.test.mjs
```

The regression checks cover all four projects and their decoded controller outputs. For the physical Mk6 button subsets see [the Senscope plate geometry](../../apps/web/src/builder/glyphMk6Geometry.ts) and [the matching firmware layout tables](../../contracts/glyph-package-v1/wire/glyph/config/glyph/glyph_mk6/include/button_positions.hpp).

### Reproduce the Glyph factory inputs

From the matching Senscope source release, run `npm ci`, then use a new directory.

```sh
npm run --silent profile -- factory-export --out ../factory-check
node --test --test-name-pattern='starter library|factory export' tools/profile/cli.test.mjs
```

Compare all six files byte for byte with Glyph's `config/factory/` before updating that snapshot. The four portable projects stay unchanged. The exporter uses the app's compiler and verifies wrapper reconstruction and the stored name index. Each array in `StarterProfiles.inc` holds one complete managed PackageBody v2, including native ABI3 data, the backing row, RGB and authoring metadata. Glyph builds offline from this snapshot.

`manifest.json` identifies the compiler sources and hashes the projects, wrapper, native body, RGB, labels and installed packages. The Glyph source pin selects the portable project's original ABI3 compiler contract. Check compatibility separately for each firmware revision. The set digest matches `set-create` with Full, Plat, FGC, Split in order and `--defaults dinput=1,xinput=1,gamecube=1,switch=1`. Installation assigns zero-based ranks in that order. Full is the initial default for these four connections. Choose the matching profile on the controller. Exporting does not install anything or detect the physical plate.
