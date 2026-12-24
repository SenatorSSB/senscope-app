# Ultimate ABI3 conformance fixtures

These reference files match the [Glyph Mk6 beta 1 host fixtures](https://github.com/SenatorSSB/glyph-ultimate-expanded/tree/7565af277654771c0ddb3456f94c2aef475303ab/tools/fixtures/ultimate_abi3).

| Input | Check |
| --- | --- |
| `fixed`, `last`, `multi`, `nr`, `sparse` | Compile each native JSON source to the exact `.gnp5` body and `.pb` wrapper. Replay `.trace.json` in order. |
| `minimal.gnp5`, `capacity.gnp5`, `maximum.gnp5` | Decode and recompile 130, 2,079 and 3,336 bytes respectively. Use [the matching remaps](capacity-preprocessing.json) for `capacity`. |
| `limits.json.gz` | [Structural bounds](../../abi3-limits.mjs) check each at-limit case and reject one additional entry. |
| `semantics.json.gz` | [Scenario replay](../../abi3-scenario.mjs) compares 14,368 frames across 50 scenarios. Reset the evaluator between scenarios. |

Run from the repository root after installing dependencies. The [corpus runner](../../abi3-corpus.mjs) imports the compiled modules in `dist`.

```sh
npm run typecheck
node --test packages/glyph-native/test/abi3-corpus.mjs
```
