# The Last Lamp

A point-and-click adventure for the make.fun **best-point-and-click-game-20261206-2000** bounty.

One storm, one cat, one lamp. You are Wren, a young lighthouse keeper. The great
lamp is dark, a ship is running blind for the rocks, and the night will not wait.
Oil the lamp, coax the key out from under Marmalade the cat, fit a fresh wick, and
strike the match — in that order, or not at all.

## How to play

- **Click** the room to look, take, and talk. Wren walks to a hotspot, then does the job.
- **Click a pocket slot** (or press **1–5**) to pick up an object, then click a hotspot to use it there.
- **Tab** cycles the hotspots; **Enter** uses the highlighted one. **Arrow keys** walk. **M** toggles sound.
- The cat remembers what you did for her. The lamp remembers nothing — it only burns.

## Run it

```
node serve.ts   # serves game/ on http://localhost:8080
```

No build step, no network requests: every script, sound and pixel is a file under
`game/` (sounds are synthesised with the Web Audio API). Screenshots are staged by
`game/src/shots.js` (`?shot=start|play|puzzle|end&seed=1`); `?selftest=1` plays the
whole game through with real clicks and reports into the page.

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot and the one loop
- `game/src/world.js` — the room, the puzzle chain, the verbs
- `game/src/render.js` — the painter: every pixel of the scene is drawn in code
- `game/src/dialogue.js` — every line anyone says, and the typewriter
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — synthesised sounds (Web Audio, no files)
- `game/src/shots.js` — the screenshot scenes; `game/src/selftest.js` — the full playthrough test
- `game/src/config.js`, `game/src/random.js` — tuning numbers, palette, seeded random
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
