// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between three screens: title, play and win.
//
// ?seed=N fixes the rain, the lightning and the waves. ?shot=start|play|puzzle|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot. ?selftest=1 plays the whole game through
// with real clicks and writes its report into #selftest-report.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createDialogue } from './dialogue.js';
import { createWorld, hotspotRects } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { runSelfTest } from './selftest.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message || event.error || 'unknown error'));
});

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const reportEl = document.getElementById('selftest-report');
const world = createWorld(createRandom(seed));
const dialogue = createDialogue();
const audio = createAudio();
const renderer = createRenderer(canvas);
const input = createInput(canvas, renderer.toLogical, () => hotspotRects(world.state));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, dialogue, audio);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, dialogue, input.hoverId(), input.mouse(), null, hotspotRects(world.state));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    dialogue.clear();
    accumulator = 0;
    screen = SCREEN_PLAY;
    world.begin(dialogue);
    announce('Playing. Light the lamp before the ship finds the rocks.');
  }

  function endGame() {
    screen = SCREEN_WIN;
    const seconds = world.state.winTime === null ? 0 : Math.floor(world.state.winTime);
    if (best === 0 || seconds < best) {
      best = seconds;
      saveBest(best);
    }
    announce(`The lamp is lit. The ship turns away. Lit in ${seconds} seconds.`);
  }

  function handleClick(click) {
    audio.startStorm();
    if (screen === SCREEN_TITLE) {
      audio.click();
      startGame();
      return;
    }
    if (screen === SCREEN_WIN) {
      audio.click();
      startGame();
      return;
    }
    // A line showing is finished (or advanced) by any click first.
    if (dialogue.active()) {
      audio.pageTurn();
      dialogue.advance();
      return;
    }
    if (click.kind === 'slot') {
      const item = world.state.inventory[click.index];
      if (item !== undefined) {
        audio.click();
        world.state.selectedItem = world.state.selectedItem === item ? null : item;
      }
      return;
    }
    if (click.kind === 'hotspot') {
      audio.click();
      world.actOn(click.id, dialogue, audio);
      return;
    }
    // A click on empty floor walks Wren there.
    world.walkTo(click.point.x, null);
  }

  function handleKey(event) {
    if (event.key === 'Tab') {
      event.preventDefault();
      if (screen !== SCREEN_PLAY) return;
      const id = input.cycleTab();
      input.setHoverId(id);
      announce(`Hotspot: ${id}. Press Enter to use it.`);
      return;
    }
    if (event.key === 'm' || event.key === 'M') {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
      return;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_WIN) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        audio.click();
        startGame();
      }
      return;
    }
    if (dialogue.active()) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        dialogue.advance();
      } else if (event.key === 'Escape') {
        dialogue.clear();
      }
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const tabbed = input.tabbedHotspot();
      if (tabbed !== null) world.actOn(tabbed, dialogue, audio);
      return;
    }
    if (event.key === 'Escape') {
      world.state.selectedItem = null;
      return;
    }
    const digit = Number.parseInt(event.key, 10);
    if (digit >= 1 && digit <= 9) {
      const item = world.state.inventory[digit - 1];
      if (item !== undefined) world.state.selectedItem = world.state.selectedItem === item ? null : item;
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      world.walkTo(world.state.wrenX + direction * 120, null);
    }
  }

  input.on('click', handleClick);
  input.on('key', handleKey);
  input.attach();

  function step() {
    world.step(STEP);
    dialogue.step();
    if (screen === SCREEN_PLAY && world.state.won && !dialogue.active()) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_WIN) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, dialogue, input.hoverId(), input.mouse(), best, hotspotRects(world.state));
  }

  // Leaving the tab pauses nothing — the storm keeps its own time — but the loop drops
  // long stalls rather than replaying them, so Wren never teleports.
  announce('The Last Lamp. Press Space or click to begin.');
  requestAnimationFrame(frame);

  // The self-test drives the same loop by hand, one fixed step at a time.
  return { step, screen: () => screen, startGame };
}

if (shot) runShot(shot);
else if (selftest) {
  const api = runGame();
  runSelfTest(world, dialogue, audio, input, renderer, canvas, reportEl, api);
} else runGame();
