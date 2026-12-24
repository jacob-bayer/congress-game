# 01 — The original puzzle (reference spec)

The full reference spec describes the 2010 New York Times "You Fix the Budget" puzzle: its mechanics, layout, option list, numbers and wording. It quotes the original's text, so it is **not stored in this repository**. A maintainer's local copy lives in `.scratches/nyt-reference/` (untracked).

Other docs cite it by section (e.g. "`01` §5.3"). The decisions that matter for this game are restated in `03-game-design.md`, which wins over `01` wherever they differ.

The repo keeps one derivative: `src/data/budget-2010.json`, a numbers-only fixture (option ids, groups, savings and targets with neutral labels). It lets the engine tests prove that the engine reproduces the original's totals. It is dev-only (`?data=2010`) and never ships.
