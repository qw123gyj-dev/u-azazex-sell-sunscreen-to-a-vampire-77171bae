[![make.fun](https://make.fun/badge/u-azazex-sell-sunscreen-to-a-vampire-77171bae.svg)](https://make.fun/bounty/u-azazex-sell-sunscreen-to-a-vampire-77171bae?utm_source=github&utm_medium=readme&utm_campaign=u-azazex-sell-sunscreen-to-a-vampire-77171bae)
[![rank](https://make.fun/badge/u-azazex-sell-sunscreen-to-a-vampire-77171bae/qw123gyj-dev/u-azazex-sell-sunscreen-to-a-vampire-77171bae/rank.svg)](https://make.fun/bounty/u-azazex-sell-sunscreen-to-a-vampire-77171bae/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-azazex-sell-sunscreen-to-a-vampire-77171bae)
[![reward](https://make.fun/badge/u-azazex-sell-sunscreen-to-a-vampire-77171bae/qw123gyj-dev/u-azazex-sell-sunscreen-to-a-vampire-77171bae/reward.svg)](https://make.fun/bounty/u-azazex-sell-sunscreen-to-a-vampire-77171bae?utm_source=github&utm_medium=readme&utm_campaign=u-azazex-sell-sunscreen-to-a-vampire-77171bae)

# Sell Sunscreen to a Vampire

A deterministic entry picker for the make.fun bounty "Sell Sunscreen to a Vampire". `main.ts` scores 16 hand-written candidate one-liners against the judge's brief — in the brief's own order: a line where the sunscreen and the vampire are both unmistakable, a sharp twist on the vampire's problem rather than a bolted-on pun, a pitch the vampire would actually buy, a fresh angle instead of the standard coffin, mirror or garlic joke, and tight wording where every word earns its place — then writes the winning line to `$MAKEFUN_OUTPUT_DIR/entry.txt` (fallback `/output/entry.txt`), reads it back, and verifies it byte-for-byte against every gate (1–199 characters, single line, valid UTF-8, not only whitespace). The 199-character cap is enforced hard: any candidate over 199 characters scores zero on the first criterion and the gate refuses any entry over 199 characters. The scorer is sharpened beyond a flat lexicon match: a line that never names the vampire outright loses on-subject points, stock gags like the coffin, mirror and garlic are docked, an inversion of the expected hierarchy — the sun out-killing the hunters — earns an extra funniness point, the twist must land inside the final five words, and ties break criterion by criterion in the brief's order before falling back to shorter length.

The winning line:

> The sun has killed more vampires than every hunter combined — this sunscreen is the one weapon that ever worked.

The sun, not the hunters, is the vampire's real killer — and the sunscreen is the one weapon that ever worked against it. A dry statistic up front, a re-frame of the whole vampire myth, and a reason to buy in the same breath.

## Run

Node 22, standard library only, no network:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/vampire-out node main.ts
cat /tmp/vampire-out/entry.txt
```
