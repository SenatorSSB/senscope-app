# Shield coordinate rule · technical excerpt

## Accepted numerical source

**AUTHORITATIVE owner rule for coordinate selection.** On Senscope’s Ultimate 13.0.1 GameCube-adapter LEFT_STICK effective integer outputs use `H = abs(x) >= 84` and `D = y <= -84`. Allow either threshold, both, either individual complement and their joint complement. Retain four disjoint regions. The negative X mirror and full-domain extension are deliberate model choices. X84 was tested at positive X only. Preserve the distinction between an approved design rule and measured game behavior.

The numerical exclusions are `abs(x) <= 83`, `y >= -83` and their conjunction. They exclude those crossings at the selected coordinate. They say nothing about other coordinates traversed, eligibility on a given frame, prior commands, buffered behavior or subsequent movement. A coordinate can satisfy one exclusion while still crossing the other threshold.
