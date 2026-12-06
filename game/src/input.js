// Mouse and keyboard input for a point-and-click game. Clicks land on hotspots (via a
// rect provider, so the cat's moving rect is honoured) or on pocket slots; Tab cycles
// hotspots, Enter uses the highlighted one, 1-5 select pocket items, arrows walk Wren,
// Esc cancels a selection, M mutes. One-shot presses are queued and taken once by the
// loop, so a press between two frames is never lost and never counted twice.

import { HOTSPOT_ORDER, INVENTORY } from './config.js';

export const ACTION_NONE = 0;

export function createInput(canvas, hooks) {
  let mouse = { x: -1, y: -1 };
  let hoverId = null;
  let highlightId = null;
  let clickQueue = [];
  let keyQueue = [];

  function logicalFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return hooks.toLogical(event.clientX - rect.left, event.clientY - rect.top);
  }

  /** Which hotspot (if any) the logical point falls in, using the dynamic rects. */
  function hotspotAt(point) {
    const rects = hooks.rects();
    for (const id of HOTSPOT_ORDER) {
      const r = rects[id];
      if (!r) continue;
      if (point.x >= r.x && point.x <= r.x + r.width && point.y >= r.y && point.y <= r.y + r.height) return id;
    }
    return null;
  }

  /** Which pocket slot (if any) the logical point falls in; -1 when none. */
  function slotAt(point) {
    const { slotSize, slotY, gap, firstX } = INVENTORY;
    if (point.y < slotY || point.y > slotY + slotSize) return -1;
    for (let index = 0; index < hooks.inventoryCount(); index += 1) {
      const x = firstX + 70 + index * (slotSize + gap);
      if (point.x >= x && point.x <= x + slotSize) return index;
    }
    return -1;
  }

  function setHoverId(id) {
    hoverId = id;
  }

  function updateHover(point) {
    mouse = point;
    hoverId = hotspotAt(point);
    if (slotAt(point) !== -1) hoverId = null;
  }

  canvas.addEventListener('mousemove', (event) => {
    updateHover(logicalFromEvent(event));
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = logicalFromEvent(event);
    mouse = point;
    const slot = slotAt(point);
    if (slot !== -1) {
      clickQueue.push({ kind: 'slot', index: slot });
      return;
    }
    clickQueue.push({ kind: 'hotspot', id: hotspotAt(point), point });
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Tab') {
      event.preventDefault();
      const at = highlightId === null ? -1 : HOTSPOT_ORDER.indexOf(highlightId);
      highlightId = HOTSPOT_ORDER[(at + 1) % HOTSPOT_ORDER.length];
      hoverId = highlightId;
      keyQueue.push({ kind: 'tab', id: highlightId });
    } else if (event.code === 'Enter') {
      event.preventDefault();
      if (!event.repeat) keyQueue.push({ kind: 'enter', id: highlightId });
    } else if (event.code === 'Escape') {
      if (!event.repeat) keyQueue.push({ kind: 'escape' });
    } else if (event.code === 'KeyM') {
      if (!event.repeat) keyQueue.push({ kind: 'mute' });
    } else if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      event.preventDefault();
      if (!event.repeat) keyQueue.push({ kind: 'walk', direction: -1 });
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      event.preventDefault();
      if (!event.repeat) keyQueue.push({ kind: 'walk', direction: 1 });
    } else if (/^Digit[1-5]$/.test(event.code)) {
      if (!event.repeat) keyQueue.push({ kind: 'select', index: Number(event.code.slice(5)) - 1 });
    }
  });

  return {
    mouse: () => mouse,
    hoverId: () => hoverId,
    highlightId: () => highlightId,
    setHoverId,
    hotspotAt,
    slotAt,
    takeClicks() {
      const taken = clickQueue;
      clickQueue = [];
      return taken;
    },
    takeKeys() {
      const taken = keyQueue;
      keyQueue = [];
      return taken;
    },
  };
}
