# Ultimate parameters · 13.0.1

The game calculations use selected facts from [Ultimate Params by Meshima_](https://docs.google.com/spreadsheets/d/1UdH2L0xi8dO6jyPCcO5e5-8j7SGzezxkeZuF1uP8uOw/edit). See the [Shield contract](../../../docs/dataset/SHIELD_LEFT_CONTRACT_V1.md) and [special resolver](../../compiled/ssbu-13.0.1-gc-left-stick/semantic_resolvers/special_action_selection.v0.json) for interpretation. A parameter alone cannot establish priority or timing.

The workbook and the full research index are excluded. You can build and use Senscope without either. The [ParamLabels dictionary](ParamLabels.csv) comes from [Smash Ultimate Research Group](https://github.com/ultimate-research/param-labels/tree/709dd5d1bfc81495d5fc2c52d9a1b476ae14dfbe) under its [MIT license](../../../docs/research/ultimate-20261214/parameters/ParamLabels.LICENSE). The MIT terms apply to that dictionary.

## Optional research check

Run `npm run check:ultimate-parameters` from the repository root to verify the resolver, labels and notice offline. If you have your own copy of the workbook, the [reader](../../../tools/research/ultimate/parameters.py) can compare it against the recorded digests without writing any files. It reads worksheet XML without executing formulas.

```sh
python3 -B tools/research/ultimate/check_parameters.py --compare /path/to/params.xlsx
```

This checks the eight sheet signatures and 2,118 indexed records in memory. An Excel export may have different bytes even when the cells agree. The reference export had SHA-256 `de5f6144d7d4b97a235c4d78ed0fd89f2c8878dd81e3bfd6781b1ec359d661fc`. Keep local research and separately obtained source material outside the repository.
