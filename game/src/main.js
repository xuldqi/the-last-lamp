// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between three screens: title, play and win.
//
// ?seed=N fixes the random pattern. ?shot=start|play|puzzle|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot. ?selftest=1 runs the self-test instead.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_LAMP, EVENT_PAGE, EVENT_PICKUP, EVENT_PURR } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { runSelfTest } from './selftest.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, {
  toLogical: (x, y) => renderer.toLogical(x, y),
  rects: () => world.hotspotRects(),
  inventoryCount: () => world.state.inventory.length,
});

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

/** Play the sounds for the events a world step (or action) returned. */
function playEvents(events) {
  if (events & EVENT_PICKUP) audio.pickup();
  if (events & EVENT_PURR) audio.purr();
  if (events & EVENT_PAGE) audio.pageTurn();
  if (events & EVENT_LAMP) audio.lampLights();
}

function runShot(name) {
  const scene = stageShot(name, world);
  // Shot mode never runs the loop, so the typewriter would sit at zero characters:
  // finish typing the staged line before painting.
  world.dialogue.step(30);
  world.state.hotspotRects = world.hotspotRects();
  const ui = { dialogue: world.dialogue, hoverId: null, mouse: { x: -1, y: -1 }, best: scene.best };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui, 0);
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
  let time = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.begin();
    screen = SCREEN_PLAY;
    audio.startStorm();
    announce('Playing. The storm is rising. Light the great lamp before the ship finds the rocks.');
  }

  function endGame() {
    screen = SCREEN_WIN;
    if (best === 0 || world.state.winTime < best) {
      best = Math.floor(world.state.winTime);
      saveBest(best);
    }
    announce(`The lamp is lit. The ship turns away. Time ${renderer.formatTime(world.state.winTime)}, ${world.state.moves} moves.`);
  }

  // Clicks and keys are buffered and handled one per frame: a double-click must never
  // skip through a dialogue line AND act on the world behind it in the same frame.
  let clickBuffer = [];
  let keyBuffer = [];

  function handleClicks() {
    clickBuffer.push(...input.takeClicks());
    const click = clickBuffer.shift();
    if (!click) return;
    window.__lastClick = { kind: click.kind, id: click.id || null, index: click.index ?? null, point: click.point || null };
    audio.click();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_WIN) {
      startGame();
      return;
    }
    if (world.dialogue.active()) {
      world.dialogue.advance();
      return;
    }
    if (click.kind === 'slot') {
      const item = world.state.inventory[click.index];
      if (item) world.state.selected = world.state.selected === item ? null : item;
      return;
    }
    if (click.id) {
      if (world.state.selected) world.useItemOn(world.state.selected, click.id);
      else world.actOn(click.id);
    } else if (click.point) {
      // An empty click walks Wren to that spot on the floor.
      if (click.point.y >= 560 && click.point.y <= 620) world.walkTo(click.point.x);
    }
  }

  function handleKeys() {
    keyBuffer.push(...input.takeKeys());
    const key = keyBuffer.shift();
    if (!key) return;
    if (key.kind === 'mute') {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    } else if (key.kind === 'escape') {
      world.state.selected = null;
    } else if (key.kind === 'walk') {
      if (screen === SCREEN_PLAY && !world.dialogue.active()) {
        world.walkTo(world.state.wren.x + key.direction * 140);
      }
    } else if (key.kind === 'select') {
      const item = world.state.inventory[key.index];
      if (item && screen === SCREEN_PLAY) {
        world.state.selected = world.state.selected === item ? null : item;
      }
    } else if (key.kind === 'enter') {
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN) {
        startGame();
      } else if (world.dialogue.active()) {
        world.dialogue.advance();
      } else if (key.id) {
        if (world.state.selected) world.useItemOn(world.state.selected, key.id);
        else world.actOn(key.id);
      }
    }
  }

  function step() {
    const events = world.step(STEP);
    playEvents(events);
    if (world.state.won && screen === SCREEN_PLAY) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    accumulator += dt;
    handleClicks();
    handleKeys();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    world.state.hotspotRects = world.hotspotRects();
    renderer.draw(world.state, screen, {
      dialogue: world.dialogue,
      hoverId: input.hoverId(),
      mouse: input.mouse(),
      best,
    }, time);
  }

  announce('The Last Lamp. A point-and-click adventure. Click to begin.');
  requestAnimationFrame(frame);

  return {
    world,
    input,
    canvas,
    audio,
    renderer,
    screen: () => screen,
  };
}

if (shot) {
  runShot(shot);
} else {
  const game = runGame();
  if (selftest) {
    // Let the loop paint once before the self-test starts clicking.
    setTimeout(() => runSelfTest(game), 300);
  }
}
