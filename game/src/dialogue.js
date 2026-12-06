// Dialogue: a typewriter line with a speaker name. say() queues lines (each shown in
// turn); advance() finishes the current line's typing, or moves to the next line; step()
// types one more character per fixed step. While a line is showing, clicks advance it
// instead of acting on the world.

export const INTRO_LINES = [
  { speaker: 'Wren', text: 'The storm is getting worse. Somewhere out there a ship is looking for our light.' },
  { speaker: 'Wren', text: 'The great lamp is dark, the wick is soaked through, and the oil has run dry.' },
  { speaker: 'Wren', text: 'Light the lamp before the ship finds the rocks. Marmalade, you had better help.' },
];

export const LOOK_LINES = {
  lamp: [
    { speaker: 'Wren', text: 'The great lamp. Its glass is cold and dark, and the wick inside is soaked and black.' },
    { speaker: 'Wren', text: 'The lamp needs oil, a fresh wick, and a match — in that order, if I want it to catch.' },
  ],
  window: [
    { speaker: 'Wren', text: 'Rain hammers the glass. The sea is a black wall, and somewhere in it a ship is lost.' },
    { speaker: 'Wren', text: 'Every minute the lamp stays dark, that ship sails closer to the rocks.' },
  ],
  cat: [
    { speaker: 'Wren', text: 'Marmalade, curled tight on her cushion like a small orange storm of her own.' },
  ],
  cushion: [
    { speaker: 'Wren', text: 'Marmalade\u2019s cushion, worn flat in the middle. Something glints at its right end — under her paw?' },
  ],
  workbench: [
    { speaker: 'Wren', text: 'My workbench: rags, a spare lens cloth, and the oil can, still half full.' },
  ],
  cabinet: [
    { speaker: 'Wren', text: 'The brass cabinet where we keep the spare wicks. Locked, of course. The key is around here somewhere.' },
  ],
};

/** Marmalade's lines, which change as she is fed — and again after the win. */
export function catLines(state) {
  if (state.won) {
    return [
      { speaker: 'Marmalade', text: 'Mrrp. (She is asleep by the warm lamp, dreaming of fish and dry cushions.)' },
      { speaker: 'Wren', text: 'Sleep well, old girl. The light is lit, and the ship is safe.' },
    ];
  }
  if (state.catFed) {
    return [
      { speaker: 'Marmalade', text: 'Mrrp. (She butts her head against your hand, then settles beside the cushion.)' },
      { speaker: 'Wren', text: 'You have had your fish. Now let me see what you were sitting on.' },
    ];
  }
  return [
    { speaker: 'Marmalade', text: 'Mrow! (She glares at you, then at the cushion, then back at you. She is not moving.)' },
    { speaker: 'Wren', text: 'She is hungry, and she guards that cushion like it holds the crown jewels.' },
    { speaker: 'Wren', text: 'Hmm. I still have the dried fish in my pocket…' },
  ];
}

export function createDialogue() {
  let queue = [];
  let current = null;
  let shown = 0;
  let done = false;

  function say(lines) {
    const list = Array.isArray(lines) ? lines : [lines];
    if (current === null) {
      queue = list.slice();
      next();
    } else {
      queue.push(...list);
    }
  }

  function next() {
    current = queue.shift() || null;
    shown = 0;
    done = current === null;
  }

  /** A click or key press while dialogue is showing: finish typing, else next line. */
  function advance() {
    if (current === null) return false;
    if (shown < current.text.length) {
      shown = current.text.length;
      return true;
    }
    next();
    return true;
  }

  /** One fixed step of typewriter typing (about 40 characters a second). */
  function step(dt) {
    if (current === null || shown >= current.text.length) return;
    shown = Math.min(current.text.length, shown + dt * 40);
  }

  function active() {
    return current !== null;
  }

  function line() {
    if (current === null) return null;
    return { speaker: current.speaker, text: current.text.slice(0, Math.floor(shown)), full: current.text, typing: shown < current.text.length };
  }

  function clear() {
    queue = [];
    current = null;
    shown = 0;
    done = false;
  }

  return { say, advance, step, active, line, clear, get done() { return done; } };
}
