// Input: the mouse and the keyboard, speaking the world's language. A click on a
// hotspot tells the world to act there; a click on a pocket slot selects that object;
// Tab cycles the hotspots so the whole game plays from the keyboard, Enter uses the
// highlighted one, and the number keys pick from the pocket. The hovered hotspot and
// the mouse position are kept for the renderer, so the cursor always says what will
// answer back.

import { FIELD, HOTSPOTS, INVENTORY } from './config.js';
import { HOTSPOT_ORDER } from './world.js';

export function createInput(canvas, toLogical, rectProvider = () => HOTSPOTS) {
  let mouse = null;
  let hoverId = null;
  let tabIndex = -1;
  const listeners = { click: [], key: [], move: [] };

  function on(event, fn) {
    listeners[event].push(fn);
  }

  function emit(event, value) {
    for (const fn of listeners[event]) fn(value);
  }

  function hotspotAt(point) {
    const rects = rectProvider();
    for (const id of HOTSPOT_ORDER) {
      const box = rects[id];
      if (point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h) return id;
    }
    return null;
  }

  function slotAt(point) {
    const bar = INVENTORY;
    if (point.y < bar.barY + 10 || point.y > bar.barY + 10 + bar.slotSize) return -1;
    const x = point.x - (bar.firstSlotX + 84);
    if (x < 0) return -1;
    const index = Math.floor(x / (bar.slotSize + bar.slotGap));
    if (x - index * (bar.slotSize + bar.slotGap) > bar.slotSize) return -1;
    return index;
  }

  function updateHover(point) {
    mouse = point;
    hoverId = hotspotAt(point);
    emit('move', { mouse, hoverId });
  }

  function attach() {
    canvas.addEventListener('mousemove', (event) => {
      updateHover(toLogical(event));
    });
    canvas.addEventListener('mouseleave', () => {
      mouse = null;
      hoverId = null;
      emit('move', { mouse, hoverId });
    });
    canvas.addEventListener('click', (event) => {
      const point = toLogical(event);
      const slot = slotAt(point);
      if (slot >= 0) {
        emit('click', { kind: 'slot', index: slot, point });
        return;
      }
      const id = hotspotAt(point);
      if (id !== null) emit('click', { kind: 'hotspot', id, point });
      else emit('click', { kind: 'scene', point });
    });
    window.addEventListener('keydown', (event) => {
      emit('key', event);
    });
  }

  /** The hotspot Tab has highlighted, for the keyboard player. */
  function tabbedHotspot() {
    return tabIndex >= 0 ? HOTSPOT_ORDER[tabIndex % HOTSPOT_ORDER.length] : null;
  }

  function cycleTab() {
    tabIndex = (tabIndex + 1) % HOTSPOT_ORDER.length;
    return HOTSPOT_ORDER[tabIndex];
  }

  /** Highlight a hotspot from the keyboard (Tab), so the player can see it. */
  function setHoverId(id) {
    hoverId = id;
    emit('move', { mouse, hoverId });
  }

  return {
    attach, on, hotspotAt, slotAt, updateHover,
    mouse: () => mouse,
    hoverId: () => hoverId,
    tabbedHotspot, cycleTab, setHoverId,
    inField: (point) => point.x >= 0 && point.x <= FIELD.width && point.y >= 0 && point.y <= FIELD.height,
  };
}
