# makefun-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/lllaaa999/makefun-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/lllaaa999/makefun-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**OVERPRINT** is an original tactile letterpress word game that runs completely offline in desktop Chrome with zero dependencies. Stamp 1 to 3 fresh letters over a living 5-letter word to forge a new word, obey the Fresh Ink rule (never repeat a letter in the same slot), hunt gleaming Foil Letters for double depth, and gild all five press slots to Gold within seven presses.

## How to play

- **Overprint 1–3 slots**: Change 1, 2, or 3 letters of the active word while anchoring at least 2 existing letters in place.
- **Fresh Ink**: Once a letter is printed in a slot, that letter is etched onto the plate and cannot be stamped in that same slot again.
- **Gild all 5 slots**: Each fresh stamp adds `+1` Press Depth (`+2` & `+60 pts` for a reusable ★ Foil Letter). Chain consecutive multi-stamp presses for Press Chain bonuses, and bring all five slots to `3/3 ★ GOLD` within 7 presses (Par 5) for a Pure Master Proof.
- **Controls**: Type `A–Z` directly, click any slot, Foil die, or on-screen keycap, `←/→` to move slot cursor, `Tab` to load current word, `Ctrl+Z` to undo, `Enter` to press, `Backspace` to erase, `?` for Rules.

## Run it

```sh
node serve.ts
# Open http://localhost:8080 in Chrome
# Build the submission dossier locally:
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=aa909deh&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
