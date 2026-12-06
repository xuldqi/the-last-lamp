// The game's rules and state, with no drawing and no browser in it: Wren, Marmalade the
// cat, the lamp puzzle chain, the pocket, and the dialogue. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react (sounds) without
// the world knowing about screens. actOn walks Wren to a hotspot first and runs the
// action on arrival; useItemOn is the only combining point, and every wrong pair gets
// its own story-flavoured refusal.

import { FIELD, HOTSPOTS, STEP, WREN } from './config.js';
import { createDialogue, INTRO_LINES, LOOK_LINES, catLines } from './dialogue.js';

export const EVENT_NONE = 0;
export const EVENT_CLICK = 1;
export const EVENT_PICKUP = 2;
export const EVENT_PURR = 4;
export const EVENT_LAMP = 8;
export const EVENT_PAGE = 16;

const IN_RANGE = 70;

/** Where Marmalade sits: on the cushion's left until fed, beside it after, by the lamp after the win. */
const CAT_SPOTS = {
  cushion: { x: 415, feetY: 600 },
  beside: { x: 595, feetY: 600 },
  lamp: { x: 700, feetY: 600 },
};

const REFUSALS = {
  matchbox: {
    window: 'A match against the storm window? The rain would laugh at me.',
    cat: 'Marmalade eyes the match with deep suspicion. No. She is not a candle.',
    cushion: 'The cushion is not flammable — well, not today. It stays.',
    workbench: 'Nothing here needs a light. The oil can is what I came for.',
    cabinet: 'A match will not pick a brass lock. I need the key.',
  },
  fish: {
    lamp: 'The lamp does not eat fish. Marmalade does.',
    window: 'I am not throwing my last dried fish out of the window.',
    cushion: 'The cushion does not want fish. The cat on it does.',
    workbench: 'Fish on the workbench? The oil would ruin it.',
    cabinet: 'The cabinet will not open for a fish. A key, maybe.',
  },
  oilcan: {
    window: 'Oiling the window will not calm the storm.',
    cat: 'Marmalade does not need oiling. She needs fish.',
    cushion: 'The cushion is dry enough already, thank you.',
    workbench: 'The oil can already lives on the workbench.',
    cabinet: 'Oil will not unlock brass. I need the key.',
  },
  key: {
    lamp: 'The lamp has no keyhole — it has a wick, an oil reservoir, and a temper.',
    window: 'The window is not locked. The storm is just rude.',
    cat: 'Marmalade sniffs the key and loses interest at once.',
    cushion: 'Nothing to unlock on a cushion. Unless the cat counts.',
    workbench: 'The workbench has no lock. The cabinet does.',
  },
  wick: {
    window: 'A wick in the window would only get wet.',
    cat: 'Marmalade bats at the wick. No — that is for the lamp.',
    cushion: 'The cushion does not need a wick.',
    workbench: 'The wick belongs in the lamp, not on the bench.',
    cabinet: 'The cabinet is already open. The wick goes in the lamp.',
  },
};

export function createWorld(random) {
  const dialogue = createDialogue();
  const state = {
    wren: { x: WREN.startX, targetX: null, facing: 1, walking: false },
    inventory: ['matchbox', 'fish'],
    selected: null,
    lampOiled: false,
    wickFitted: false,
    lampLit: false,
    oilcanTaken: false,
    keyTaken: false,
    wickTaken: false,
    cabinetOpen: false,
    catFed: false,
    won: false,
    started: false,
    elapsed: 0,
    moves: 0,
    winTime: 0,
  };
  let pending = null;

  function reset() {
    state.wren.x = WREN.startX;
    state.wren.targetX = null;
    state.wren.facing = 1;
    state.wren.walking = false;
    state.inventory = ['matchbox', 'fish'];
    state.selected = null;
    state.lampOiled = false;
    state.wickFitted = false;
    state.lampLit = false;
    state.oilcanTaken = false;
    state.keyTaken = false;
    state.wickTaken = false;
    state.cabinetOpen = false;
    state.catFed = false;
    state.won = false;
    state.started = false;
    state.elapsed = 0;
    state.moves = 0;
    state.winTime = 0;
    pending = null;
    dialogue.clear();
  }

  function begin() {
    reset();
    state.started = true;
    dialogue.say(INTRO_LINES);
  }

  /** Marmalade's current spot: cushion, beside it, or asleep by the lamp after the win. */
  function catPosition() {
    if (state.won) return CAT_SPOTS.lamp;
    if (state.catFed) return CAT_SPOTS.beside;
    return CAT_SPOTS.cushion;
  }

  /** The cat's click rectangle follows her: it moves with her position. */
  function catRect() {
    const spot = catPosition();
    return { x: spot.x - 38, y: spot.feetY - 82, width: 76, height: 82 };
  }

  /** All hotspot rectangles, with the cat's dynamic rect and the cushion's right end. */
  function hotspotRects() {
    const rects = {};
    for (const id of Object.keys(HOTSPOTS)) {
      const hot = HOTSPOTS[id];
      rects[id] = { id, label: hot.label, verb: hot.verb, x: hot.x, y: hot.y, width: hot.width, height: hot.height };
    }
    rects.cat = { ...rects.cat, ...catRect() };
    // The cushion's clickable spot is its right end, where the key glints — not its centre,
    // which is where the cat sits.
    rects.cushion = { ...rects.cushion, x: 470, y: 540, width: 70, height: 62 };
    return rects;
  }

  function targetXFor(id) {
    const rect = hotspotRects()[id];
    if (!rect) return state.wren.x;
    return Math.min(FIELD.width - 40, Math.max(40, rect.x + rect.width / 2));
  }

  function walkTo(x) {
    state.wren.targetX = Math.min(FIELD.width - 30, Math.max(30, x));
  }

  function addItem(id) {
    if (!state.inventory.includes(id)) state.inventory.push(id);
  }

  function removeItem(id) {
    const at = state.inventory.indexOf(id);
    if (at !== -1) state.inventory.splice(at, 1);
    if (state.selected === id) state.selected = null;
  }

  function doAct(id) {
    state.moves += 1;
    let events = EVENT_NONE;
    if (id === 'lamp') {
      if (state.lampLit) {
        dialogue.say({ speaker: 'Wren', text: 'The lamp blazes. The ship has seen it — she is turning away.' });
      } else if (!state.lampOiled) {
        dialogue.say(LOOK_LINES.lamp);
        events |= EVENT_PAGE;
      } else if (!state.wickFitted) {
        dialogue.say({ speaker: 'Wren', text: 'The lamp is oiled and waiting. It needs a fresh wick before a match will do any good.' });
      } else {
        dialogue.say({ speaker: 'Wren', text: 'The wick is fitted and the oil is in. One match and the lamp will blaze.' });
      }
    } else if (id === 'window') {
      dialogue.say(LOOK_LINES.window);
      events |= EVENT_PAGE;
    } else if (id === 'cat') {
      dialogue.say(catLines(state));
      events |= EVENT_PURR;
    } else if (id === 'cushion') {
      if (!state.catFed) {
        dialogue.say(LOOK_LINES.cushion);
        events |= EVENT_PAGE;
      } else if (!state.keyTaken) {
        state.keyTaken = true;
        addItem('key');
        dialogue.say([
          { speaker: 'Wren', text: 'There — the brass key, glinting at the cushion\u2019s right end. Marmalade was sitting on it all along.' },
          { speaker: 'Wren', text: 'A brass key. The cabinet, then.' },
        ]);
        events |= EVENT_PICKUP;
      } else {
        dialogue.say({ speaker: 'Wren', text: 'The cushion, flat and empty now. Marmalade has claimed the warm spot by the lamp instead — eventually.' });
      }
    } else if (id === 'workbench') {
      if (!state.oilcanTaken) {
        state.oilcanTaken = true;
        addItem('oilcan');
        dialogue.say([
          { speaker: 'Wren', text: 'The oil can, still half full. Heavy. Good.' },
          { speaker: 'Wren', text: 'Now the lamp.' },
        ]);
        events |= EVENT_PICKUP;
      } else {
        dialogue.say(LOOK_LINES.workbench);
        events |= EVENT_PAGE;
      }
    } else if (id === 'cabinet') {
      if (!state.cabinetOpen) {
        dialogue.say([
          { speaker: 'Wren', text: 'Locked. The brass lock is stiff with salt air.' },
          { speaker: 'Wren', text: 'The key must be somewhere in this room. Marmalade knows. She always knows.' },
        ]);
      } else if (!state.wickTaken) {
        state.wickTaken = true;
        addItem('wick');
        dialogue.say([
          { speaker: 'Wren', text: 'Inside, wrapped in oilcloth: a fresh wick, clean and dry.' },
          { speaker: 'Wren', text: 'The lamp takes a wick, then a match.' },
        ]);
        events |= EVENT_PICKUP;
      } else {
        dialogue.say({ speaker: 'Wren', text: 'The cabinet stands open and empty now, smelling of lamp oil and dust.' });
      }
    }
    return events;
  }

  /**
   * Act on a hotspot: walk to it first, then act on arrival. If Wren is already in
   * range, act at once. Returns sound events only when the action ran immediately.
   */
  function actOn(id) {
    if (dialogue.active()) return EVENT_NONE;
    const target = targetXFor(id);
    if (Math.abs(state.wren.x - target) <= IN_RANGE) {
      return doAct(id);
    }
    pending = { kind: 'act', id, target };
    walkTo(target);
    return EVENT_NONE;
  }

  function doUse(item, id) {
    state.moves += 1;
    let events = EVENT_NONE;
    const refuse = (text) => dialogue.say({ speaker: 'Wren', text });
    if (item === 'oilcan' && id === 'lamp') {
      if (state.lampOiled) refuse('The lamp is already oiled. More would only spill.');
      else {
        state.lampOiled = true;
        removeItem('oilcan');
        dialogue.say({ speaker: 'Wren', text: 'Oil glugs into the reservoir, dark and slow. The lamp is oiled.' });
        events |= EVENT_PICKUP;
      }
      return events;
    }
    if (item === 'fish' && id === 'cat') {
      if (state.catFed) refuse('She has already eaten. Now she only wants the warm spot.');
      else {
        state.catFed = true;
        removeItem('fish');
        dialogue.say([
          { speaker: 'Marmalade', text: 'Mrrp! (She snatches the fish, crunches it in three bites, and hops off the cushion.)' },
          { speaker: 'Wren', text: 'And there it is — something glinting at the cushion\u2019s right end.' },
        ]);
        events |= EVENT_PURR;
      }
      return events;
    }
    if (item === 'key' && id === 'cabinet') {
      if (state.cabinetOpen) refuse('The cabinet is already open.');
      else {
        state.cabinetOpen = true;
        dialogue.say({ speaker: 'Wren', text: 'The key turns with a brass click. The cabinet swings open — and there is the fresh wick.' });
        events |= EVENT_PICKUP;
      }
      return events;
    }
    if (item === 'wick' && id === 'lamp') {
      if (state.wickFitted) refuse('The wick is already fitted. It only needs a match now.');
      else if (!state.lampOiled) refuse('The lamp is dry as dust. A wick in a dry lamp will not burn — oil first.');
      else {
        state.wickFitted = true;
        removeItem('wick');
        dialogue.say({ speaker: 'Wren', text: 'The fresh wick slides into place, clean and dry. Now a match.' });
        events |= EVENT_PICKUP;
      }
      return events;
    }
    if (item === 'matchbox' && id === 'lamp') {
      if (state.lampLit) refuse('The lamp is already lit. It blazes.');
      else if (!state.lampOiled) refuse('A match will not help a dry lamp. It needs oil first.');
      else if (!state.wickFitted) refuse('The match flares — and dies on the soaked wick. I need a fresh wick first.');
      else {
        state.lampLit = true;
        state.won = true;
        state.winTime = state.elapsed;
        removeItem('matchbox');
        dialogue.say([
          { speaker: 'Wren', text: 'The match catches. The wick takes. The great lamp blazes — and out on the black sea, the ship turns away.' },
          { speaker: 'Wren', text: 'We did it, Marmalade. We did it.' },
        ]);
        events |= EVENT_LAMP;
      }
      return events;
    }
    const line = (REFUSALS[item] && REFUSALS[item][id]) || 'That does not work here.';
    refuse(line);
    return events;
  }

  /** Use a pocket item on a hotspot: walk there first, combine on arrival. */
  function useItemOn(item, id) {
    if (dialogue.active()) return EVENT_NONE;
    if (!state.inventory.includes(item)) return EVENT_NONE;
    const target = targetXFor(id);
    if (Math.abs(state.wren.x - target) <= IN_RANGE) {
      return doUse(item, id);
    }
    pending = { kind: 'use', item, id, target };
    walkTo(target);
    return EVENT_NONE;
  }

  /** One fixed step: type the dialogue, walk Wren, run a pending action on arrival. */
  function step(dt) {
    let events = EVENT_NONE;
    dialogue.step(dt);
    if (state.started && !state.won) state.elapsed += dt;
    const wren = state.wren;
    if (wren.targetX !== null) {
      const delta = wren.targetX - wren.x;
      const distance = Math.abs(delta);
      const move = WREN.speed * dt;
      if (distance <= move) {
        wren.x = wren.targetX;
        wren.targetX = null;
        wren.walking = false;
        if (pending !== null) {
          const job = pending;
          pending = null;
          events |= job.kind === 'use' ? doUse(job.item, job.id) : doAct(job.id);
        }
      } else {
        wren.x += Math.sign(delta) * move;
        wren.facing = Math.sign(delta);
        wren.walking = true;
      }
    } else {
      wren.walking = false;
    }
    return events;
  }

  reset();
  return {
    state,
    dialogue,
    reset,
    begin,
    step,
    actOn,
    useItemOn,
    walkTo,
    catPosition,
    catRect,
    hotspotRects,
    get pending() {
      return pending;
    },
  };
}
