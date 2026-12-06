// The self-test: plays the whole game with real DOM clicks and real key presses, checks
// every puzzle step, the win, the restart, and that nothing reaches the network and no
// console error fires. Writes a JSON report into #selftest-report and sets
// window.__selftestDone. file:// URLs are local files, not network requests.

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runSelfTest(game) {
  const { world, input, canvas, audio } = game;
  const report = document.getElementById('selftest-report');
  const checks = [];
  const trace = [];
  function snap(label) {
    trace.push({
      label,
      screen: game.screen(),
      dialogueActive: world.dialogue.active(),
      line: currentLineText(),
      moves: world.state.moves,
      wrenX: Math.round(world.state.wren.x),
      targetX: world.state.wren.targetX,
      pending: world.pending ? world.pending.kind + ':' + (world.pending.id || world.pending.item) : null,
      selected: world.state.selected,
      inventory: world.state.inventory.join(','),
      lastClick: window.__lastClick || null,
    });
  }
  const consoleErrors = [];
  const externalRequests = [];

  const originalError = console.error;
  console.error = (...args) => {
    consoleErrors.push(args.map(String).join(' '));
    originalError.apply(console, args);
  };
  window.addEventListener('error', (event) => {
    consoleErrors.push(event.message || String(event.error || 'window error'));
  });
  window.addEventListener('unhandledrejection', (event) => {
    consoleErrors.push(`unhandled rejection: ${event.reason}`);
  });
  const noteRequest = (url) => {
    if (typeof url !== 'string') return;
    if (url.startsWith('file://') || url.startsWith('data:') || url.startsWith('blob:')) return;
    externalRequests.push(url);
  };
  if (window.PerformanceObserver) {
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) noteRequest(entry.name);
      });
      observer.observe({ type: 'resource', buffered: true });
    } catch {
      // PerformanceObserver unavailable: the fetch/XHR hooks below still watch.
    }
  }
  const originalFetch = window.fetch;
  if (originalFetch) {
    window.fetch = (...args) => {
      noteRequest(typeof args[0] === 'string' ? args[0] : args[0] && args[0].url);
      return originalFetch.apply(window, args);
    };
  }

  function check(name, pass, detail) {
    checks.push({ name, pass: Boolean(pass), detail: detail || '' });
  }

  async function waitFor(condition, timeoutMs, label) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (condition()) return true;
      await sleep(50);
    }
    return false;
  }

  function clientPoint(logicalX, logicalY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offsetX = (rect.width - 1280 * scale) / 2;
    const offsetY = (rect.height - 720 * scale) / 2;
    return { x: rect.left + offsetX + logicalX * scale, y: rect.top + offsetY + logicalY * scale };
  }

  function clickAt(logicalX, logicalY) {
    const point = clientPoint(logicalX, logicalY);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: point.x, clientY: point.y, bubbles: true, cancelable: true }));
  }

  function press(code) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
  }

  /** Click until the dialogue has finished every line. Clicks land on a dead spot
   * (the inventory strip past the last slot), so a stray click can never act on a
   * hotspot while the dialogue is clearing. */
  async function clearDialogue() {
    for (let i = 0; i < 30 && world.dialogue.active(); i += 1) {
      clickAt(640, 640);
      await sleep(150);
    }
    return !world.dialogue.active();
  }

  /** Wait until Wren has arrived and any pending action has run. The click that starts
   * the walk is processed on the next animation frame, so first give the loop a beat
   * to register it — otherwise the "nothing pending" check passes instantly. */
  async function settle() {
    await sleep(250);
    return waitFor(() => world.pending === null && world.state.wren.targetX === null, 15000, 'settle');
  }

  function currentLineText() {
    const line = world.dialogue.line();
    return line ? line.full : '';
  }

  try {
    // 1. Title screen shows on load.
    check('title-shows', game.screen() === 'title', `screen=${game.screen()}`);

    // 2. A click begins the game.
    clickAt(640, 360);
    await waitFor(() => game.screen() === 'play', 2000);
    check('click-begins-game', game.screen() === 'play', `screen=${game.screen()}`);

    // 3. The intro dialogue plays (three Wren lines) and can be cleared.
    const introShown = world.dialogue.active() && currentLineText().includes('storm');
    await clearDialogue();
    check('intro-dialogue-plays', introShown && !world.dialogue.active(), 'intro cleared');

    // 4. Tab cycles hotspots.
    press('Tab');
    await sleep(120);
    const first = input.highlightId();
    press('Tab');
    await sleep(120);
    const second = input.highlightId();
    check('tab-cycles-hotspots', first === 'lamp' && second === 'window', `first=${first} second=${second}`);

    // 5. Number keys select pocket items.
    press('Digit1');
    await sleep(120);
    const sel1 = world.state.selected;
    press('Digit2');
    await sleep(120);
    const sel2 = world.state.selected;
    press('Escape');
    await sleep(120);
    check('number-keys-select-pocket', sel1 === 'matchbox' && sel2 === 'fish', `sel1=${sel1} sel2=${sel2}`);

    // 6. Walk to the workbench and take the oil can.
    clickAt(1085, 490);
    await settle();
    await clearDialogue();
    check('walk-to-workbench-takes-oilcan', world.state.oilcanTaken && world.state.inventory.includes('oilcan'), `inventory=${world.state.inventory.join(',')}`);

    // 7. Oil the lamp with the oil can.
    press('Digit3');
    await sleep(120);
    clickAt(640, 300);
    await settle();
    await clearDialogue();
    check('oilcan-oils-lamp', world.state.lampOiled && !world.state.inventory.includes('oilcan'), `lampOiled=${world.state.lampOiled}`);

    // 8. A match on the soaked wick is refused with the story line.
    press('Digit1');
    await sleep(120);
    clickAt(640, 300);
    await settle();
    snap('8-after-settle');
    const refusedSoaked = currentLineText().includes('soaked wick');
    await clearDialogue();
    snap('8-after-clear');
    check('match-on-soaked-wick-refused', refusedSoaked && !world.state.lampLit, `line="${currentLineText()}"`);

    // 9. Talking to the cat shows her hungry lines (deselect the matchbox first:
    // a click with a pocket item selected would USE it on her instead).
    press('Escape');
    await sleep(120);
    clickAt(415, 560);
    snap('9-after-click');
    await settle();
    snap('9-after-settle');
    const catHungry = currentLineText().includes('Mrow') || currentLineText().includes('hungry');
    await clearDialogue();
    check('cat-talks-hungry', catHungry, `line="${currentLineText()}"`);

    // 10. Giving the dried fish feeds the cat.
    press('Digit2');
    await sleep(120);
    clickAt(415, 560);
    await settle();
    const fedLine = currentLineText().includes('fish') || currentLineText().includes('Mrrp');
    await clearDialogue();
    check('fish-feeds-cat', world.state.catFed && !world.state.inventory.includes('fish'), `catFed=${world.state.catFed}`);

    // 11. The cat moves off the cushion once fed (her rect follows her).
    const catSpot = world.catPosition();
    check('cat-moves-after-fed', catSpot.x === 595, `catX=${catSpot.x}`);

    // 12. The brass key is taken from the cushion's right end.
    clickAt(512, 570);
    await settle();
    await clearDialogue();
    check('key-taken-from-cushion', world.state.keyTaken && world.state.inventory.includes('key'), `keyTaken=${world.state.keyTaken}`);

    // 13. The key opens the brass cabinet.
    press('Digit2');
    await sleep(120);
    clickAt(1092, 270);
    await settle();
    snap('13-after-settle');
    await clearDialogue();
    snap('13-after-clear');
    check('key-opens-cabinet', world.state.cabinetOpen, `cabinetOpen=${world.state.cabinetOpen}`);

    // 14. The fresh wick is taken from the cabinet (deselect the key first, or the
    // click would try to unlock an already-open cabinet instead of taking the wick).
    press('Escape');
    await sleep(120);
    clickAt(1092, 270);
    snap('14-after-click');
    await settle();
    snap('14-after-settle');
    await clearDialogue();
    check('wick-taken-from-cabinet', world.state.wickTaken && world.state.inventory.includes('wick'), `wickTaken=${world.state.wickTaken}`);

    // 15. A wrong pair is refused: the key does not belong in the lamp.
    press('Digit2');
    await sleep(120);
    clickAt(640, 300);
    await settle();
    const refusedKey = currentLineText().includes('keyhole');
    await clearDialogue();
    check('key-on-lamp-refused', refusedKey && !world.state.wickFitted, `line="${currentLineText()}"`);

    // 16. The fresh wick is fitted on the lamp.
    press('Digit3');
    await sleep(120);
    clickAt(640, 300);
    await settle();
    await clearDialogue();
    check('wick-fitted-on-lamp', world.state.wickFitted && !world.state.inventory.includes('wick'), `wickFitted=${world.state.wickFitted}`);

    // 17. The match lights the lamp: win.
    press('Digit1');
    await sleep(120);
    clickAt(640, 300);
    await settle();
    await waitFor(() => game.screen() === 'win', 3000);
    check('match-lights-lamp-wins', world.state.lampLit && world.state.won && game.screen() === 'win', `won=${world.state.won} screen=${game.screen()}`);

    // 18. The win screen records time and moves.
    check('win-screen-shows-time-moves', world.state.winTime >= 0 && world.state.moves >= 8, `winTime=${world.state.winTime.toFixed(1)} moves=${world.state.moves}`);

    // 19. A click on the win screen restarts the game, fresh.
    await clearDialogue();
    clickAt(640, 360);
    await waitFor(() => game.screen() === 'play', 2000);
    const fresh = !world.state.won && !world.state.lampLit && world.state.inventory.join(',') === 'matchbox,fish';
    check('click-restarts-game', game.screen() === 'play' && fresh, `inventory=${world.state.inventory.join(',')}`);

    // 20. Arrow keys walk Wren.
    await clearDialogue();
    const beforeX = world.state.wren.x;
    press('ArrowLeft');
    await sleep(700);
    const afterX = world.state.wren.x;
    check('arrows-walk-wren', afterX < beforeX, `x ${beforeX.toFixed(0)} -> ${afterX.toFixed(0)}`);

    // 21. Esc cancels a pocket selection.
    press('Digit1');
    await sleep(120);
    press('Escape');
    await sleep(120);
    check('esc-cancels-selection', world.state.selected === null, `selected=${world.state.selected}`);

    // 22. No network requests, no console errors.
    check('no-network-no-console-errors', externalRequests.length === 0 && consoleErrors.length === 0, `external=${externalRequests.length} errors=${consoleErrors.length}`);
  } catch (error) {
    consoleErrors.push(`selftest threw: ${error && error.message ? error.message : String(error)}`);
    check('selftest-completed-without-throwing', false, String(error && error.message ? error.message : error));
  }

  const passed = checks.filter((c) => c.pass).length;
  const result = {
    passed,
    total: checks.length,
    checks,
    trace,
    consoleErrors,
    externalRequests,
  };
  report.textContent = JSON.stringify(result);
  console.error = originalError;
  if (originalFetch) window.fetch = originalFetch;
  window.__selftestDone = true;
  return result;
}
