// The screenshot scenes behind ?shot=start|play|puzzle|end. Each one plays the real rules
// forward from a fresh world, driving the same clicks a player would make — walk to the
// bench, take the oil, feed the cat, take the key, oil the lamp — so every frame is what
// a short game really looks like, and the same seed always gives the same frame. The
// cover (start) shows the whole promise at once: the painted room, Wren, the hotspots,
// a dialogue line, and a pocket holding two objects.

import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Step the world and the typewriter until `done` holds, or `maxSteps` runs out. */
function runUntil(world, dialogue, done, maxSteps = 60 * 30) {
  for (let i = 0; i < maxSteps; i += 1) {
    world.step(STEP);
    dialogue.step();
    if (done()) return true;
  }
  return false;
}

/** Wait for Wren to finish walking and the current dialogue line to be fully typed. */
function settle(world, dialogue) {
  return runUntil(world, dialogue, () => !world.state.walking && world.state.pendingAction === null);
}

function finishLine(dialogue) {
  for (let i = 0; i < 600; i += 1) {
    dialogue.step();
    const line = dialogue.line();
    if (line !== null && line.done) return;
    if (line === null) return;
  }
}

function clickHotspot(world, dialogue, audio, id) {
  world.actOn(id, dialogue, audio);
  settle(world, dialogue);
  finishLine(dialogue);
}

function useOn(world, dialogue, audio, item, id) {
  world.state.selectedItem = item;
  world.actOn(id, dialogue, audio);
  settle(world, dialogue);
  finishLine(dialogue);
}

/**
 * Set `world` to the named scene (start, play, puzzle or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world, dialogue, audio) {
  world.reset();
  dialogue.clear();
  const state = world.state;

  if (name !== 'play' && name !== 'puzzle' && name !== 'end') {
    // The cover: the room at dusk, Wren mid-floor, her opening line on screen, and her
    // pocket holding the matchbox and the dried fish.
    world.begin(dialogue);
    runUntil(world, dialogue, () => {
      const line = dialogue.line();
      return line !== null && line.done;
    });
    return { screen: SCREEN_PLAY };
  }

  // The shared opening moves: take the oil, meet the cat, feed her, take the key.
  clickHotspot(world, dialogue, audio, 'bench');
  clickHotspot(world, dialogue, audio, 'cat');
  useOn(world, dialogue, audio, 'fish', 'cat');
  clickHotspot(world, dialogue, audio, 'cushion');

  if (name === 'play') {
    // Mid-game: the lamp oiled, the cat fed and watching, the key in the pocket.
    useOn(world, dialogue, audio, 'oilcan', 'lamp');
    clickHotspot(world, dialogue, audio, 'lamp');
    return { screen: SCREEN_PLAY };
  }

  useOn(world, dialogue, audio, 'oilcan', 'lamp');
  useOn(world, dialogue, audio, 'key', 'cabinet');
  clickHotspot(world, dialogue, audio, 'cabinet');

  if (name === 'puzzle') {
    // The cabinet stands open and the fresh wick is in Wren's pocket.
    return { screen: SCREEN_PLAY };
  }

  // The end: wick fitted, match struck, the lamp burning and the ship turning away.
  useOn(world, dialogue, audio, 'wick', 'lamp');
  useOn(world, dialogue, audio, 'matchbox', 'lamp');
  runUntil(world, dialogue, () => state.won, 60 * 10);
  finishLine(dialogue);
  return { screen: SCREEN_WIN };
}
