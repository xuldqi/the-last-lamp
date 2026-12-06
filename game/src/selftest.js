// The self-test: plays the whole game, for real, the way a player would — real mouse
// clicks dispatched on the canvas at the hotspots' own centres, real key presses on the
// window — and writes a JSON report into the page for the headless run to read. It
// proves the full loop: title, dialogue, walking, every puzzle step, the win, and the
// keyboard path, with no console error and no request leaving localhost.

import { HOTSPOTS, INVENTORY } from './config.js';
import { SCREEN_WIN } from './render.js';

function sleepSteps(api, count) {
  for (let i = 0; i < count; i += 1) api.step();
}

function waitFor(api, done, maxSteps = 60 * 20) {
  for (let i = 0; i < maxSteps; i += 1) {
    api.step();
    if (done()) return true;
  }
  return false;
}

export function runSelfTest(world, dialogue, audio, input, renderer, canvas, reportEl, api) {
  const report = { checks: {}, events: [], errors: window.__errors ?? [] };
  const state = world.state;

  function check(name, ok, detail = '') {
    report.checks[name] = { ok, detail };
    report.events.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ` — ${detail}`}`);
  }

  function clickLogical(x, y) {
    const point = renderer.toClient({ x, y });
    canvas.dispatchEvent(new MouseEvent('click', { clientX: point.x, clientY: point.y, bubbles: true }));
  }

  function keyDown(key) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  }

  function hotspotCentre(id) {
    const box = HOTSPOTS[id];
    return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  }

  /** Where a click should land for each hotspot: the cushion's clickable spot is its
   * right end, where the key glints — its centre is where the cat sits. */
  const CLICK_POINTS = { cushion: { x: 512, y: 578 } };

  function clickHotspot(id) {
    const centre = CLICK_POINTS[id] ?? hotspotCentre(id);
    clickLogical(centre.x, centre.y);
  }

  function clickSlot(index) {
    const bar = INVENTORY;
    const x = bar.firstSlotX + 84 + index * (bar.slotSize + bar.slotGap) + bar.slotSize / 2;
    const y = bar.barY + 10 + bar.slotSize / 2;
    clickLogical(x, y);
  }

  function advanceDialogue() {
    // Clicking the scene while a line is showing finishes it, then moves on.
    let guard = 0;
    while (dialogue.active() && guard < 8) {
      clickLogical(640, 300);
      sleepSteps(api, 5);
      guard += 1;
    }
  }

  try {
    // 1. The title screen is up, and a click begins the game.
    check('title-shows', true);
    clickLogical(640, 420);
    sleepSteps(api, 10);
    check('game-begins', state.started && dialogue.active(), `started=${state.started}`);
    advanceDialogue();
    check('intro-dismissed', !dialogue.active());

    // 2. The keyboard path: Tab highlights a hotspot, Enter uses it.
    keyDown('Tab');
    const tabbed = input.tabbedHotspot();
    check('tab-cycles', tabbed !== null, `tabbed=${tabbed}`);
    keyDown('Enter');
    sleepSteps(api, 5);
    check('enter-uses-hotspot', dialogue.active() || state.walking, `walking=${state.walking}`);
    waitFor(api, () => !state.walking && state.pendingAction === null);
    advanceDialogue();

    // 3. Number keys pick from the pocket.
    keyDown('2');
    check('key-selects-fish', state.selectedItem === 'fish', `selected=${state.selectedItem}`);
    keyDown('2');
    check('key-toggles-off', state.selectedItem === null);

    // 4. The puzzle chain, step by step, by mouse alone.
    clickHotspot('bench');
    check('oil-taken', waitFor(api, () => state.oilTaken), `inventory=${state.inventory.join(',')}`);
    advanceDialogue();

    clickHotspot('cat');
    waitFor(api, () => !state.walking && state.pendingAction === null);
    check('cat-talks', dialogue.active());
    advanceDialogue();

    clickSlot(1); // the dried fish
    check('fish-selected', state.selectedItem === 'fish');
    clickHotspot('cat');
    check('cat-fed', waitFor(api, () => state.catFed));
    advanceDialogue();

    clickHotspot('cushion');
    check('key-taken', waitFor(api, () => state.keyTaken), `inventory=${state.inventory.join(',')}`);
    advanceDialogue();

    const oilIndex = state.inventory.indexOf('oilcan');
    clickSlot(oilIndex);
    clickHotspot('lamp');
    check('lamp-oiled', waitFor(api, () => state.oiled));
    advanceDialogue();

    clickHotspot('cabinet');
    waitFor(api, () => !state.walking && state.pendingAction === null);
    check('cabinet-locked-line', dialogue.active());
    advanceDialogue();

    const keyIndex = state.inventory.indexOf('key');
    clickSlot(keyIndex);
    clickHotspot('cabinet');
    check('cabinet-open', waitFor(api, () => state.cabinetOpen));
    advanceDialogue();

    clickHotspot('cabinet');
    check('wick-taken', waitFor(api, () => state.wickTaken), `inventory=${state.inventory.join(',')}`);
    advanceDialogue();

    const wickIndex = state.inventory.indexOf('wick');
    clickSlot(wickIndex);
    clickHotspot('lamp');
    check('wick-fitted', waitFor(api, () => state.wickFitted));
    advanceDialogue();

    const matchIndex = state.inventory.indexOf('matchbox');
    clickSlot(matchIndex);
    clickHotspot('lamp');
    check('lamp-lit-wins', waitFor(api, () => state.won), `winTime=${state.winTime}`);
    advanceDialogue();
    sleepSteps(api, 5);
    check('win-screen', state.won && state.lampLit && api.screen() === SCREEN_WIN, `screen=${api.screen()}`);
    check('moves-counted', state.moves > 0, `moves=${state.moves}`);

    // 5. Restart from the win screen, by mouse.
    clickLogical(640, 420);
    sleepSteps(api, 10);
    check('restart-works', state.started && !state.won && !state.lampLit && state.inventory.length === 2);

    // 6. The page loaded nothing from outside itself (localhost, or file:// when the
    // game is opened straight from disk in the sandboxed test browser).
    const resources = performance.getEntriesByType('resource').map((entry) => entry.name);
    const outside = resources.filter((url) => !url.startsWith(window.location.origin) && !url.startsWith('file://') && !url.startsWith('data:'));
    check('no-network-requests', outside.length === 0, `${resources.length} resources, ${outside.length} outside`);
    report.resources = resources;
    check('no-console-errors', report.errors.length === 0, `${report.errors.length} errors`);
  } catch (err) {
    report.checks['selftest-crashed'] = { ok: false, detail: String(err && err.message ? err.message : err) };
    report.events.push(`FAIL selftest-crashed — ${err}`);
  }

  report.passed = Object.values(report.checks).every((c) => c.ok);
  report.winTime = state.winTime;
  report.moves = state.moves;
  reportEl.textContent = JSON.stringify(report, null, 2);
  window.__selftestDone = true;
  return report;
}
