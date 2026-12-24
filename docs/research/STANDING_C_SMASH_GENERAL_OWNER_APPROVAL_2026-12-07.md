# Owner approval of Standing C-Smash / General

Technical scope from the approved record.

The approved setup is Mario, facing right, standing and free to act on flat
ground in Super Smash Bros. Ultimate 13.0.1 over a GameCube adapter. Use
standard bindings with C-Smash enabled. Both sticks are centered on the
preceding frame. On the input frame, apply a fresh right-stick input with
the left stick centered and no buttons pressed.

| Condition on the D-093 effective pair | Approved outcome |
|---|---|
| `y ≥ 87` | Up Smash |
| `y ≤ −87` | Down Smash |
| Every remaining nonzero pair | Forward Smash |
| `(0,0)` | No attack |

The white exact raw center pixel is a display marker. The white center and
the 5,748 black raw points resolving to the same effective zero pair share
the approved no-attack outcome. The accepted F-Smash rule is the residual
rule. The generic `abs(x) ≥ 102` workbook translation is unreachable on
the D-093 C-Smash geometry.

This is an explicit owner adoption of a bounded rule and context for
Standing C-Smash / General. It does not assert that the original creator's
capture setup was recovered or that new gameplay observations were made.
The approved context applies only to the independently selected C-Smash
setting. C-Special shares conversion geometry under D-093 and has separate
gameplay evidence requirements.

## Validation evidence and pins

- Grounded Attacks `Values & Maps.xlsx`, sheet `Standing (C-Smash)`, SHA-256
  `0e658673187134150b6bccf0c57da1da6efbbbeaa9ff904c6d64db8e723601d5`.
- `Grounded Attacks/Maps/Without Restrictor Gate/Standing (C-Smash)/General.png`,
  SHA-256 `131778af5fce7aabb1dd072056daf235fb57dc7ad6ceb6fc9d973e1e85abe44c`.
  The archived unshadowed render is comparison evidence.
- Published D-093 compiled `geometry.v1.json`, SHA-256
  `990966a59eeb709a048ae641260415facdb5744d126a8672b818ef72830a9d35`.
- Replay audit SHA-256
  `73dfa7bb9eef3c820c013ef8216440097178b7ad27af44aabcd9bc314acc5b6c`.
  Complete replay matched 65,536 pixels. The white center is resolved as
  display-only during gameplay outcome comparison.

| Outcome | Effective pairs | Raw coordinates | Sorted geometry ID set SHA-256 |
|---|---:|---:|---|
| Up Smash | 118 | 9,854 | `96b25f32d45efdbdf68a195efb030220dce672549344d947c71e3a3beadcc7f8` |
| Down Smash | 118 | 10,019 | `44da96a0ebb9749fcf23576c16a61e955283e554412350475de202237e73bfaa` |
| Forward Smash | 504 | 39,914 | `dc293cd21fb14c70d6034790ce649eb491c720ddae8113a8a8bcc127310749bf` |
| No attack | 1 | 5,749 | `f0428ddf38f1bb766c0a44e250039f4387fd7618dd4f3fea024e81d0bc867a19` |

Checksums use `c_stick_smash_special:<x>:<y>` geometry IDs in lexical
order, UTF-8 encoded and joined by LF with no terminal LF. The setting
qualifier, fighter, facing and input sequence qualify the outcome source
and memberships independently of the geometry ID.
