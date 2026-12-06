// The world: one lamp room, one keeper, one cat, and the chain of small jobs that lights
// the lamp. State is plain data; every player action goes through `actOn`, which walks
// Wren to the hotspot first and only then does the job — walking and using answer at
// once, the way a point and click game should feel. Puzzles solve from the story, never
// from combining everything with everything: oil feeds the lamp, the fish moves the cat,
// the key opens the cabinet, the wick fits the lamp, the match lights it.

import { FIELD, HOTSPOTS, ITEMS, STEP, WREN } from './config.js';
import { catLines, INTRO_LINES, LOOK_LINES } from './dialogue.js';

export const EVENT_WIN = 1;

/** A hotspot the player can click, with its label and the verb a plain click performs. */
export const HOTSPOT_ORDER = ['lamp', 'window', 'cat', 'cushion', 'bench', 'cabinet'];

export function hotspotLabel(id) {
  switch (id) {
    case 'lamp': return 'The great lamp';
    case 'window': return 'Storm window';
    case 'cat': return 'Marmalade the cat';
    case 'cushion': return 'The cushion';
    case 'bench': return 'Workbench';
    case 'cabinet': return 'Brass cabinet';
    default: return id;
  }
}

/** Marmalade's place in the room, by what you have done for her: curled on the left of
 * her cushion, sitting up beside it once she has had her fish, asleep by the lamp once
 * it burns. The renderer and the click map both read this, so they never disagree. */
export function catPosition(state) {
  const cushion = HOTSPOTS.cushion;
  if (state.won) return { x: 700, y: 560 };
  if (state.catFed) return { x: cushion.x + cushion.w + 55, y: cushion.y + 6 };
  return { x: cushion.x + 55, y: cushion.y + 6 };
}

/** The clickable rectangle around the cat, following her as she moves. */
export function catRect(state) {
  const pos = catPosition(state);
  if (state.catFed && !state.won) return { x: pos.x - 32, y: pos.y - 38, w: 68, h: 88 };
  return { x: pos.x - 42, y: pos.y - 16, w: 88, h: 56 };
}

/** Every hotspot's rectangle, with the cat's following her as she moves. */
export function hotspotRects(state) {
  return { ...HOTSPOTS, cat: catRect(state) };
}

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      time: 0,
      wrenX: WREN.startX,
      wrenTarget: null,
      wrenFacing: -1,
      walking: false,
      pendingAction: null,
      inventory: ['matchbox', 'fish'],
      selectedItem: null,
      oiled: false,
      wickFitted: false,
      catFed: false,
      keyTaken: false,
      keyRevealed: false,
      cabinetOpen: false,
      wickTaken: false,
      oilTaken: false,
      lampLit: false,
      won: false,
      winTime: null,
      started: false,
      moves: 0,
      // Rain and lightning are driven by the seeded random, so a seed repaints the scene.
      rain: Array.from({ length: 90 }, () => ({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        speed: 500 + random() * 300,
        length: 10 + random() * 14,
      })),
      flash: 0,
      nextFlash: 4 + random() * 5,
      wavePhase: random() * Math.PI * 2,
    };
  }

  function reset() {
    Object.assign(state, freshState());
  }

  /** Wren walks toward `x`; when she arrives, `action` runs. */
  function walkTo(x, action) {
    state.wrenTarget = Math.max(60, Math.min(FIELD.width - 60, x));
    state.pendingAction = action;
    state.walking = true;
  }

  function step(dt) {
    state.time += dt;
    // Rain falls; the sea heaves; lightning comes and goes on its own clock.
    for (const drop of state.rain) {
      drop.y += drop.speed * dt;
      drop.x -= drop.speed * 0.12 * dt;
      if (drop.y > FIELD.groundY) {
        drop.y = -20;
        drop.x = 60 + random() * (FIELD.width - 120);
      }
    }
    state.wavePhase += dt * 0.9;
    state.nextFlash -= dt;
    if (state.nextFlash <= 0) {
      state.flash = 0.22;
      state.nextFlash = 5 + random() * 7;
    }
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    // Walking: ease toward the target, then do the waiting job.
    if (state.walking && state.wrenTarget !== null) {
      const dx = state.wrenTarget - state.wrenX;
      const stepSize = WREN.speed * dt;
      if (Math.abs(dx) <= stepSize) {
        state.wrenX = state.wrenTarget;
        state.walking = false;
        state.wrenTarget = null;
        const action = state.pendingAction;
        state.pendingAction = null;
        if (action !== null) action();
      } else {
        state.wrenX += Math.sign(dx) * stepSize;
        state.wrenFacing = Math.sign(dx);
      }
    }
  }

  /** The centre of a hotspot, where Wren stands to use it. */
  function hotspotCentre(id) {
    const box = HOTSPOTS[id];
    return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  }

  function hasItem(id) {
    return state.inventory.includes(id);
  }

  function giveItem(id) {
    if (!hasItem(id)) state.inventory.push(id);
    return id;
  }

  function takeItem(id) {
    state.inventory = state.inventory.filter((item) => item !== id);
    if (state.selectedItem === id) state.selectedItem = null;
  }

  /** Use `item` on hotspot `id`: the one place the game's combining happens. */
  function useItemOn(item, id, dialogue, audio) {
    const wrong = (text) => dialogue.say([{ speaker: 'wren', text }]);
    if (id === 'lamp' && item === 'oilcan') {
      if (state.oiled) return wrong('The lamp is oiled already. It gleams — but the wick is still soaked.');
      state.oiled = true;
      takeItem('oilcan');
      audio.pickup();
      return dialogue.say([{ speaker: 'wren', text: 'Oil in. The lamp gleams like a brass sun — but the wick is still soaked through. It will never catch.' }]);
    }
    if (id === 'lamp' && item === 'wick') {
      if (state.wickFitted) return wrong('The fresh wick is already in. One match, and we are done.');
      state.wickFitted = true;
      takeItem('wick');
      audio.pickup();
      return dialogue.say([{ speaker: 'wren', text: 'Fresh wick, fitted tight. Oil, wick — now only the flame.' }]);
    }
    if (id === 'lamp' && item === 'matchbox') {
      if (!state.oiled) return wrong('The match hisses out in the damp dark. The lamp has no oil to burn.');
      if (!state.wickFitted) return wrong('The match flares — and dies on the soaked wick. I need a fresh wick first.');
      state.lampLit = true;
      state.won = true;
      state.winTime = state.time;
      audio.lampLights();
      return dialogue.say(
        [
          { speaker: 'wren', text: 'It catches! Light climbs the glass, gold over the whole coast — and out there, the ship turns away from the rocks.' },
          { speaker: 'cat', text: 'Purrrr.' },
        ],
        null,
      );
    }
    if (id === 'cat' && item === 'fish') {
      if (state.catFed) return wrong('She has had her fish. She will not be bribed twice.');
      state.catFed = true;
      state.keyRevealed = true;
      takeItem('fish');
      audio.purr();
      return dialogue.say([
        { speaker: 'cat', text: 'Mrrrp! Crunch, crunch. Purrrr.' },
        { speaker: 'wren', text: 'She remembers the fish — and hops off the cushion. Something brass glints where she was sitting.' },
      ]);
    }
    if (id === 'cabinet' && item === 'key') {
      if (state.cabinetOpen) return wrong('The cabinet stands open. The wick is inside, waiting.');
      state.cabinetOpen = true;
      audio.pickup();
      return dialogue.say([{ speaker: 'wren', text: 'The lock turns with a salt-stiff click. Inside: spare wicks, braided tight, still smelling of cotton.' }]);
    }
    if (item === 'matchbox') return wrong('I will not waste a match on that.');
    if (item === 'fish') return wrong('The fish is for Marmalade, and Marmalade knows it.');
    if (item === 'key') return wrong('The key fits only one lock in this room.');
    if (item === 'oilcan') return wrong('Oil belongs in the lamp, nowhere else.');
    return wrong('That does nothing. The storm does not wait — think, Wren.');
  }

  /** A plain click (no item selected) on hotspot `id`. */
  function actOn(id, dialogue, audio) {
    state.moves += 1;
    const centre = hotspotCentre(id);
    const doIt = () => {
      if (state.selectedItem !== null) {
        const item = state.selectedItem;
        state.selectedItem = null;
        useItemOn(item, id, dialogue, audio);
        return;
      }
      switch (id) {
        case 'lamp':
          if (state.lampLit) dialogue.say([{ speaker: 'wren', text: 'Burning bright. The whole coast can see us now.' }]);
          else if (state.wickFitted) dialogue.say(LOOK_LINES.lampReady);
          else if (state.oiled) dialogue.say(LOOK_LINES.lampOiled);
          else dialogue.say(LOOK_LINES.lamp);
          break;
        case 'window':
          audio.pageTurn();
          dialogue.say(LOOK_LINES.window);
          break;
        case 'cat':
          if (state.catFed) audio.purr();
          dialogue.say(catLines(state));
          break;
        case 'cushion':
          if (state.keyRevealed && !state.keyTaken) {
            state.keyTaken = true;
            giveItem('key');
            audio.pickup();
            dialogue.say(LOOK_LINES.cushionKey);
          } else if (state.keyTaken) {
            dialogue.say([{ speaker: 'wren', text: 'An empty cushion, still warm. Marmalade has better places to be.' }]);
          } else {
            dialogue.say(LOOK_LINES.cushion);
          }
          break;
        case 'bench':
          if (!state.oilTaken) {
            state.oilTaken = true;
            giveItem('oilcan');
            audio.pickup();
            dialogue.say([{ speaker: 'wren', text: 'The oil can — heavy, and full. The lamp will drink well tonight.' }]);
          } else {
            dialogue.say(LOOK_LINES.bench);
          }
          break;
        case 'cabinet':
          if (!state.cabinetOpen) {
            dialogue.say(LOOK_LINES.cabinetLocked);
          } else if (!state.wickTaken) {
            state.wickTaken = true;
            giveItem('wick');
            audio.pickup();
            dialogue.say([{ speaker: 'wren', text: 'A fresh wick, braided tight. This one will catch.' }]);
          } else {
            dialogue.say([{ speaker: 'wren', text: 'Empty now, but for the smell of cotton and old brass.' }]);
          }
          break;
        default:
          break;
      }
    };
    // Stand close enough to reach, then do the job.
    const standX = Math.max(70, Math.min(FIELD.width - 70, centre.x));
    if (Math.abs(state.wrenX - standX) <= WREN.useRange && !state.walking) doIt();
    else walkTo(standX, doIt);
  }

  /** Start the game: Wren speaks her opening lines over the dark room. */
  function begin(dialogue) {
    state.started = true;
    dialogue.say(INTRO_LINES);
  }

  return { state, reset, step, actOn, useItemOn, begin, hotspotCentre, hasItem, giveItem, takeItem, walkTo };
}
