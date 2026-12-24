# Source and distribution notes

The [community terms](LICENSE.md) cover original Senscope material only. This distribution retains component-specific notices. See also [supplemental credits](SUPPLEMENT.md). The upstream GPL text in the desktop Notices directory applies to the corresponding components.

The original ABI3 profile schema in `packages/glyph-native/src/native-v3.schema.json` describes editable profiles. The Senscope Community License covers the schema on its own and in the application. This is separate from the identical schema in the Glyph source distribution, whose existing GPL rights remain available.

The firmware configuration definition in `contracts/glyph-package-v1/resource/accepted-config.proto`, Mk6 layout references and firmware conformance materials come from Glyph Ultimate Expanded and its upstream Glyph and HayBox projects. Preserve the [GNU GPL version 3](contracts/glyph-package-v1/wire/glyph/LICENSE) with applicable components. Keep the retained source pins and synthetic conformance vectors with the corresponding versions. The [saved configuration reader](packages/glyph-protocol/src/wire-rules.ts) uses numeric field paths and limits observed through synthetic tests of the previous host reader. That earlier reader used an inventory derived from [HayBox-proto](https://github.com/GregTurbo/HayBox-proto/blob/db4e2f68b5c4ddd407e7c11050a920c4b4ec54c8/library.json) and Glyph extensions. The older inventory is omitted. The reference files used in conformance tests keep their original terms.

The compiled data uses GameCube adapter stick research by IKA ([@ikaboomTV](https://x.com/ikaboomTV)) and selected game parameters from Ultimate Params 13.0.1 by Meshima_ ([@Meshima_](https://x.com/Meshima_)). See the [credits](SUPPLEMENT.md) for the individual sources. The stick workbooks and maps are identified in the [input inventory](data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json). The original research files are excluded. [Engineering notes](docs/ENGINEERING.md) distinguish measured values, input identities and derived rules.

The [parameter reference](data/reference/ultimate-13.0.1/README.md) describes the optional comparison and includes a separate [MIT-licensed dictionary](docs/research/ultimate-20261214/parameters/ParamLabels.LICENSE) from Smash Ultimate Research Group. Keep its notice with the dictionary. The original workbook and full research index are omitted. No redistribution rights in third-party content are granted by the Senscope terms.

## Desktop launcher

The Go runtime, standard library and included Go project packages use the [Go license](launcher/notices/Go-LICENSE.txt) and accompanying [patent notice](launcher/notices/Go-PATENTS.txt). The launcher opens an existing Chrome installation. The archives do not include a browser.

## Browser dependencies

The following notices reproduce the installed runtime packages' licenses at their lockfile versions.

### react 19.2.6

```text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### react-dom 19.2.6

```text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### scheduler 0.27.0

```text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### zod 3.25.76

```text
MIT License

Copyright (c) 2025 Colin McDonnell

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
