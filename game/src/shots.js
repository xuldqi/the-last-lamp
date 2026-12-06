// The screenshot scenes behind ?shot=start|play|puzzle|end. Each one drives the real
// actOn/useItemOn path from a fresh world, so the frame is what a short game really
// looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Step the world until Wren has arrived and any pending action has run (or a cap). */
function settle(world, maxSeconds) {
  const maxSteps = Math.ceil(maxSeconds / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    world.step(STEP);
    if (world.pending === null && world.state.wren.targetX === null) break;
  }
}

/** Clear any dialogue that is showing, instantly, so the next action can run. */
function clearDialogue(world) {
  let guard = 0;
  while (world.dialogue.active() && guard < 40) {
    world.dialogue.advance();
    guard += 1;
  }
}

/** Run an action (walk + act) and then clear the dialogue it opened. */
function doAction(world, fn) {
  fn();
  settle(world, 12);
  clearDialogue(world);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * time to show. start: title over a fresh room. play: mid-game, lamp oiled, cat fed.
 * puzzle: the cabinet open, wick in hand. end: the lamp lit, win screen.
 */
export function stageShot(name, world) {
  world.begin();
  clearDialogue(world);
  if (name === 'start') {
    return { screen: SCREEN_TITLE, best: 0 };
  }

  // Play: take the oil can, oil the lamp, feed the cat, take the key.
  doAction(world, () => world.actOn('workbench'));
  doAction(world, () => world.useItemOn('oilcan', 'lamp'));
  doAction(world, () => world.actOn('cat'));
  doAction(world, () => world.useItemOn('fish', 'cat'));
  doAction(world, () => world.actOn('cushion'));
  if (name === 'play') {
    world.dialogue.say([
      { speaker: 'Wren', text: 'The key is mine!' },
    ]);
    return { screen: SCREEN_PLAY, best: 0 };
  }

  // Puzzle: use the key on the cabinet, then take the wick.
  doAction(world, () => world.useItemOn('key', 'cabinet'));
  doAction(world, () => world.actOn('cabinet'));
  if (name === 'puzzle') {
    world.dialogue.say([
      { speaker: 'Wren', text: 'A fresh wick, clean and dry.' },
    ]);
    return { screen: SCREEN_PLAY, best: 0 };
  }

  // End: fit the wick, strike the match, win.
  doAction(world, () => world.useItemOn('wick', 'lamp'));
  doAction(world, () => world.useItemOn('matchbox', 'lamp'));
  clearDialogue(world);
  return { screen: SCREEN_WIN, best: 0 };
}
