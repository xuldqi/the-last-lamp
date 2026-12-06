// Dialogue: every line anyone says, and the typewriter that reveals it one letter at a
// time. A line is { speaker, text }. The queue plays in order; clicking (or Space/Enter)
// finishes the current line, then advances. Lines are story, not filler: each one tells
// the player what the lamp needs next, or what Marmalade remembers.

export const SPEAKERS = {
  wren: 'Wren',
  cat: 'Marmalade',
  narrator: '',
};

/** Lines the game opens with, spoken over the dark lamp room. */
export const INTRO_LINES = [
  { speaker: 'wren', text: 'The lamp is dark, the storm is in, and a ship is making for the rocks. I have to light it — tonight.' },
  { speaker: 'wren', text: 'The wick is soaked through. It needs a fresh wick, oil, and a flame — in that order, or not at all.' },
];

/** What Wren says when she looks at each hotspot. */
export const LOOK_LINES = {
  lamp: [
    { speaker: 'wren', text: 'The great lamp. Its wick hangs soaked and dead, and the oil is long gone.' },
  ],
  lampOiled: [
    { speaker: 'wren', text: 'The lamp is oiled and gleaming — but the wick is still soaked. It will never catch like this.' },
  ],
  lampReady: [
    { speaker: 'wren', text: 'Fresh wick, full of oil. One match, and the whole coast will see us.' },
  ],
  window: [
    { speaker: 'wren', text: 'Rain hammers the glass. Out past the breakers a ship is running blind for the rocks.' },
  ],
  bench: [
    { speaker: 'wren', text: 'My workbench. Spanners, rags, and the oil can — black as tar and twice as patient.' },
  ],
  cabinet: [
    { speaker: 'wren', text: 'The brass cabinet. Father kept the spare wicks in there, under lock and key.' },
  ],
  cabinetLocked: [
    { speaker: 'wren', text: 'Locked. The brass lock is stiff with salt. I need the key.' },
  ],
  cushion: [
    { speaker: 'wren', text: 'Marmalade’s cushion. Something glints beneath it — but the cat is sitting on it.' },
  ],
  cushionKey: [
    { speaker: 'wren', text: 'A brass key, warm from the cushion. The cabinet, at last.' },
  ],
};

/** Marmalade remembers: her lines change with what you have done for her. */
export function catLines(state) {
  if (!state.catFed) {
    return [
      { speaker: 'cat', text: 'Mrrp.' },
      { speaker: 'wren', text: 'She guards that cushion like it holds the crown jewels. And she is eyeing my pocket — she can smell the dried fish.' },
    ];
  }
  if (!state.won) {
    return [
      { speaker: 'cat', text: 'Mrrrp. Purrr.' },
      { speaker: 'wren', text: 'She remembers the fish. She watches me now with new respect — and she has left the cushion.' },
    ];
  }
  return [
    { speaker: 'cat', text: 'Purrrr.' },
    { speaker: 'wren', text: 'Warm at last. She will sleep by the lamp all night, and so, I think, will I.' },
  ];
}

export function createDialogue() {
  let queue = [];
  let current = null;
  let shown = 0;
  let onDone = null;

  /** Queue lines; `done` runs when the last line is dismissed. */
  function say(lines, done = null) {
    queue = [...lines];
    onDone = done;
    next();
  }

  function next() {
    current = queue.shift() ?? null;
    shown = 0;
    if (current === null && onDone !== null) {
      const done = onDone;
      onDone = null;
      done();
    }
  }

  /** Advance: finish the line being typed, or move to the next line. Returns true if a line was showing. */
  function advance() {
    if (current === null) return false;
    if (shown < current.text.length) {
      shown = current.text.length;
      return true;
    }
    next();
    return true;
  }

  function step() {
    if (current !== null && shown < current.text.length) shown += 1;
  }

  function active() {
    return current !== null;
  }

  function line() {
    if (current === null) return null;
    return { speaker: current.speaker, text: current.text.slice(0, shown), full: current.text, done: shown >= current.text.length };
  }

  function clear() {
    queue = [];
    current = null;
    shown = 0;
    onDone = null;
  }

  return { say, advance, step, active, line, clear };
}
