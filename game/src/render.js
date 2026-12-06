// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is drawn in code — flat shapes, arcs and canvas text; no image files.
// Draw order: wall, window, floor, bench, cabinet, lamp, cushion, dialogue, cat, Wren,
// hints, inventory, cursor tag — so the dialogue never hides the cat or Wren.
import { FIELD, HOTSPOTS, INVENTORY, ITEMS, PALETTE, FONT, FONT_UI, WREN } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';

const DIALOGUE = { x: 180, y: 500, width: 920, height: 112 };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, font) {
    const key = `${size}|${font || FONT}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${font || FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  /** Logical (1280x720) coordinates to client (canvas pixel) coordinates. */
  function toClient(x, y) {
    return { x: x * view.scale + view.x, y: y * view.scale + view.y };
  }

  /** Client (canvas pixel) coordinates back to logical coordinates. */
  function toLogical(x, y) {
    return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
  }

  function drawWall() {
    rect(0, 0, FIELD.width, FIELD.floorY, PALETTE.wall);
    // Timber beams and plank seams.
    rect(0, 0, FIELD.width, 18, PALETTE.wallDark);
    rect(0, 96, FIELD.width, 8, PALETTE.wallDark);
    rect(0, 300, FIELD.width, 8, PALETTE.wallDark);
    rect(0, 480, FIELD.width, 8, PALETTE.wallDark);
    for (let x = 120; x < FIELD.width; x += 200) rect(x, 18, 6, FIELD.floorY - 18, PALETTE.wallDark);
    // A framed chart of the coast and a coiled rope for the keeper's room.
    rect(1080, 60, 150, 100, PALETTE.wallDark);
    rect(1088, 68, 134, 84, '#d8c9a8');
    context.strokeStyle = '#5a4632';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(1100, 140);
    context.quadraticCurveTo(1150, 90, 1210, 130);
    context.stroke();
    circle(1140, 100, 4, '#c0392b');
    text('ROCKS', 1155, 92, 13, '#5a4632', 'left', FONT_UI);
  }

  function drawWindow(state, time) {
    const x = 55, y = 70, w = 310, h = 350;
    // Arched window: stone surround, night sky, moon, sea, ship, rain.
    context.save();
    context.beginPath();
    context.moveTo(x, y + h);
    context.lineTo(x, y + 90);
    context.quadraticCurveTo(x + w / 2, y - 60, x + w, y + 90);
    context.lineTo(x + w, y + h);
    context.closePath();
    context.clip();
    rect(x, y, w, h, PALETTE.windowNight);
    circle(x + 235, y + 55, 26, '#e8e0c8');
    circle(x + 226, y + 48, 22, '#f5efdc');
    // Stars.
    context.fillStyle = '#cdd8ea';
    const stars = [[30, 40], [90, 24], [150, 60], [200, 30], [260, 80], [60, 110], [120, 130]];
    for (const [sx, sy] of stars) circle(x + sx, y + sy, 2, '#cdd8ea');
    // Sea and a ship silhouette, heeling in the storm.
    rect(x, y + 250, w, h - 250, PALETTE.sea);
    context.fillStyle = '#0e1a28';
    context.beginPath();
    context.moveTo(x + 60, y + 300);
    context.lineTo(x + 250, y + 300);
    context.lineTo(x + 230, y + 322);
    context.lineTo(x + 80, y + 322);
    context.closePath();
    context.fill();
    context.save();
    context.translate(x + 155, y + 300);
    context.rotate(-0.12);
    rect(-4, -95, 8, 95, '#0e1a28');
    context.beginPath();
    context.moveTo(4, -95);
    context.lineTo(70, -40);
    context.lineTo(4, -40);
    context.closePath();
    context.fill();
    context.restore();
    // Rain streaks, sliding with time.
    context.strokeStyle = 'rgba(200, 220, 240, 0.5)';
    context.lineWidth = 1.5;
    for (let i = 0; i < 22; i += 1) {
      const rx = x + ((i * 53 + Math.floor(time * 300)) % w);
      const ry = y + ((i * 97 + Math.floor(time * 520)) % h);
      context.beginPath();
      context.moveTo(rx, ry);
      context.lineTo(rx - 5, ry + 16);
      context.stroke();
    }
    context.restore();
    // Mullions and sill.
    rect(x + w / 2 - 5, y, 10, h, PALETTE.wallDark);
    rect(x, y + 190, w, 8, PALETTE.wallDark);
    rect(x - 12, y + h, w + 24, 16, PALETTE.wallDark);
  }

  function drawFloor() {
    rect(0, FIELD.floorY, FIELD.width, FIELD.floorBottom - FIELD.floorY, PALETTE.floor);
    rect(0, FIELD.floorY, FIELD.width, 4, PALETTE.floorDark);
    for (let x = 0; x < FIELD.width; x += 90) rect(x, FIELD.floorY + 4, 3, 24, PALETTE.floorDark);
    // Inventory strip.
    rect(0, FIELD.stripTop, FIELD.width, FIELD.stripBottom - FIELD.stripTop, PALETTE.strip);
    rect(0, FIELD.stripTop, FIELD.width, 3, PALETTE.stripLine);
  }

  function drawBench(state) {
    const x = 940, y = 420, w = 290, h = 145;
    rect(x, y, w, 22, PALETTE.bench);
    rect(x + 8, y + 22, 14, h - 22, PALETTE.benchDark);
    rect(x + w - 22, y + 22, 14, h - 22, PALETTE.benchDark);
    rect(x, y + 90, w, 12, PALETTE.benchDark);
    // Tools on the bench: a rag, a lens cloth, a spare lens.
    rect(x + 40, y - 8, 60, 8, '#8a7a5a');
    circle(x + 220, y - 6, 16, '#9fc4d8');
    circle(x + 220, y - 6, 9, '#cfe6f2');
    if (!state.oilcanTaken) {
      // The oil can: brass body, spout, handle.
      rect(x + 120, y - 52, 54, 52, PALETTE.brassDark);
      rect(x + 126, y - 58, 42, 8, PALETTE.brass);
      context.beginPath();
      context.moveTo(x + 174, y - 46);
      context.lineTo(x + 205, y - 62);
      context.lineTo(x + 208, y - 50);
      context.lineTo(x + 176, y - 34);
      context.closePath();
      context.fillStyle = PALETTE.brass;
      context.fill();
      rect(x + 112, y - 40, 10, 30, PALETTE.brassDark);
    }
  }

  function drawCabinet(state) {
    const x = 1000, y = 140, w = 185, h = 270;
    rect(x, y, w, h, PALETTE.cabinet);
    rect(x, y, w, 14, PALETTE.cabinetDark);
    rect(x + w / 2 - 4, y, 8, h, PALETTE.cabinetDark);
    rect(x, y + 130, w, 8, PALETTE.cabinetDark);
    if (state.cabinetOpen) {
      // Dark interior with the wick (until taken) on the shelf.
      rect(x + 18, y + 18, w - 36, h - 36, '#171008');
      if (!state.wickTaken) {
        rect(x + 70, y + 200, 45, 60, '#e8ddc0');
        rect(x + 70, y + 200, 45, 8, PALETTE.brass);
      }
      rect(x + 18, y + 260, w - 36, 10, PALETTE.cabinetDark);
    } else {
      // Brass lock.
      circle(x + w / 2, y + 200, 16, PALETTE.brass);
      circle(x + w / 2, y + 200, 7, PALETTE.brassDark);
      rect(x + w / 2 - 3, y + 200, 6, 14, PALETTE.brassDark);
    }
  }

  function drawLamp(state, time) {
    const cx = 640;
    const lit = state.lampLit;
    // Brass base and pedestal.
    rect(cx - 70, 462, 140, 40, PALETTE.brassDark);
    rect(cx - 46, 502, 92, 60, PALETTE.brassDark);
    rect(cx - 70, 556, 140, 10, PALETTE.brass);
    // Glow when lit.
    if (lit) {
      const pulse = 0.75 + Math.sin(time * 3) * 0.1;
      const glow = context.createRadialGradient(cx, 320, 20, cx, 320, 320);
      glow.addColorStop(0, `rgba(255, 217, 122, ${0.55 * pulse})`);
      glow.addColorStop(1, 'rgba(255, 217, 122, 0)');
      context.fillStyle = glow;
      context.fillRect(cx - 320, 0, 640, 620);
    }
    // Fresnel glass: vertical ribs; warm when lit, cold blue when dark.
    const glass = lit ? PALETTE.lampLit : PALETTE.lampGlass;
    context.fillStyle = glass;
    context.beginPath();
    context.moveTo(cx - 78, 462);
    context.lineTo(cx - 62, 172);
    context.quadraticCurveTo(cx, 150, cx + 62, 172);
    context.lineTo(cx + 78, 462);
    context.closePath();
    context.fill();
    context.strokeStyle = lit ? '#ffe9a8' : '#cfe6f2';
    context.lineWidth = 2;
    for (let i = -3; i <= 3; i += 1) {
      context.beginPath();
      context.moveTo(cx + i * 18, 176);
      context.lineTo(cx + i * 22, 458);
      context.stroke();
    }
    // Wick flame when lit.
    if (lit) {
      context.fillStyle = '#fff3c4';
      context.beginPath();
      context.ellipse(cx, 300, 16, 42 + Math.sin(time * 6) * 5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ff9d2e';
      context.beginPath();
      context.ellipse(cx, 312, 9, 24 + Math.sin(time * 6 + 1) * 3, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Brass frame and cap.
    context.strokeStyle = PALETTE.brass;
    context.lineWidth = 10;
    context.beginPath();
    context.moveTo(cx - 78, 462);
    context.lineTo(cx - 62, 172);
    context.quadraticCurveTo(cx, 150, cx + 62, 172);
    context.lineTo(cx + 78, 462);
    context.stroke();
    rect(cx - 78, 458, 156, 12, PALETTE.brass);
    rect(cx - 62, 168, 124, 12, PALETTE.brass);
    rect(cx - 34, 128, 68, 44, PALETTE.brassDark);
    circle(cx, 128, 16, PALETTE.brass);
    // A soot-dark wick stub visible when the lamp is unlit and unfitted.
    if (!lit && !state.wickFitted) {
      rect(cx - 5, 330, 10, 60, '#1c1a18');
    }
  }

  function drawCushion(state, time) {
    const x = 360, y = 540, w = 180, h = 62;
    context.fillStyle = PALETTE.cushion;
    context.beginPath();
    context.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.cushionDark;
    context.beginPath();
    context.ellipse(x + w / 2, y + h / 2, w / 2 - 16, h / 2 - 12, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.brass;
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(x + w / 2, y + h / 2, w / 2 - 8, h / 2 - 6, 0, 0, Math.PI * 2);
    context.stroke();
    // The brass key glints at the cushion's right end once the cat has been fed.
    if (state.catFed && !state.keyTaken) {
      const glint = 0.6 + Math.sin(time * 3) * 0.4;
      context.fillStyle = `rgba(242, 201, 76, ${glint})`;
      circle(512, 552, 7, `rgba(242, 201, 76, ${glint})`);
      rect(506, 549, 22, 6, PALETTE.brass);
      circle(528, 552, 5, PALETTE.brass);
      circle(512, 552, 3, '#fff3c4');
    }
  }

  function drawCat(state, time) {
    const spot = state.catFed ? (state.won ? { x: 700, pose: 'sleep' } : { x: 595, pose: 'sit' }) : { x: 415, pose: 'curl' };
    const x = spot.x;
    const feetY = 600;
    const bob = Math.sin(time * 2 + x) * 1.5;
    context.fillStyle = PALETTE.cat;
    if (spot.pose === 'curl') {
      // Curled tight on the cushion's left.
      context.beginPath();
      context.ellipse(x, feetY - 26 + bob, 42, 26, 0, 0, Math.PI * 2);
      context.fill();
      circle(x + 34, feetY - 40 + bob, 18, PALETTE.cat);
      context.fillStyle = PALETTE.catDark;
      context.beginPath();
      context.moveTo(x + 22, feetY - 52 + bob);
      context.lineTo(x + 28, feetY - 66 + bob);
      context.lineTo(x + 34, feetY - 52 + bob);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(x + 40, feetY - 54 + bob);
      context.lineTo(x + 46, feetY - 68 + bob);
      context.lineTo(x + 52, feetY - 54 + bob);
      context.closePath();
      context.fill();
      // Tail wrapped around.
      context.strokeStyle = PALETTE.catDark;
      context.lineWidth = 8;
      context.beginPath();
      context.arc(x - 8, feetY - 18 + bob, 26, 0.4, 2.6);
      context.stroke();
      // Closed eye.
      context.strokeStyle = '#5a2d12';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x + 36, feetY - 42 + bob, 5, Math.PI * 1.1, Math.PI * 1.9);
      context.stroke();
    } else if (spot.pose === 'sit') {
      // Sitting upright beside the cushion, tail curled at her feet.
      context.beginPath();
      context.ellipse(x, feetY - 34 + bob, 26, 34, 0, 0, Math.PI * 2);
      context.fill();
      circle(x + 2, feetY - 76 + bob, 20, PALETTE.cat);
      context.fillStyle = PALETTE.catDark;
      context.beginPath();
      context.moveTo(x - 12, feetY - 88 + bob);
      context.lineTo(x - 8, feetY - 104 + bob);
      context.lineTo(x - 2, feetY - 88 + bob);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(x + 12, feetY - 88 + bob);
      context.lineTo(x + 16, feetY - 104 + bob);
      context.lineTo(x + 22, feetY - 88 + bob);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.catDark;
      context.lineWidth = 7;
      context.beginPath();
      context.arc(x + 26, feetY - 12 + bob, 18, -0.6, 1.8);
      context.stroke();
      circle(x - 4, feetY - 80 + bob, 2.5, '#2b1a10');
      circle(x + 9, feetY - 80 + bob, 2.5, '#2b1a10');
    } else {
      // Asleep by the warm lamp, stretched out.
      context.beginPath();
      context.ellipse(x, feetY - 16, 52, 16, 0, 0, Math.PI * 2);
      context.fill();
      circle(x + 46, feetY - 24, 16, PALETTE.cat);
      context.fillStyle = PALETTE.catDark;
      context.beginPath();
      context.moveTo(x + 36, feetY - 34);
      context.lineTo(x + 40, feetY - 48);
      context.lineTo(x + 46, feetY - 34);
      context.closePath();
      context.fill();
      context.strokeStyle = '#5a2d12';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x + 48, feetY - 26, 4, Math.PI * 1.1, Math.PI * 1.9);
      context.stroke();
      // A soft "Z" drifting up.
      text('z', x + 66, feetY - 60 - ((time * 12) % 30), 18, 'rgba(243, 234, 216, 0.7)', 'left');
    }
  }

  function drawWren(state, time) {
    const wren = state.wren;
    const x = wren.x;
    const feetY = WREN.feetY;
    const bob = wren.walking ? Math.abs(Math.sin(time * 10)) * 3 : Math.sin(time * 2) * 1;
    const dir = wren.facing >= 0 ? 1 : -1;
    // Cloak.
    context.fillStyle = PALETTE.cloak;
    context.beginPath();
    context.moveTo(x - 20, feetY);
    context.lineTo(x - 14, feetY - 62 + bob);
    context.quadraticCurveTo(x, feetY - 72 + bob, x + 14, feetY - 62 + bob);
    context.lineTo(x + 20, feetY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.cloakDark;
    context.beginPath();
    context.moveTo(x - 20, feetY);
    context.lineTo(x - 14, feetY - 62 + bob);
    context.lineTo(x, feetY);
    context.closePath();
    context.fill();
    // Head and hair.
    circle(x + dir * 2, feetY - 78 + bob, 13, '#e8c39a');
    context.fillStyle = '#4a3220';
    context.beginPath();
    context.arc(x + dir * 2, feetY - 82 + bob, 13, Math.PI, Math.PI * 2);
    context.fill();
    rect(x + dir * 2 - 13, feetY - 84 + bob, 8, 16, '#4a3220');
    // Red scarf, fluttering.
    context.fillStyle = PALETTE.scarf;
    rect(x - 12, feetY - 68 + bob, 24, 7, PALETTE.scarf);
    context.beginPath();
    context.moveTo(x - dir * 10, feetY - 64 + bob);
    context.lineTo(x - dir * 30, feetY - 58 + bob + Math.sin(time * 5) * 3);
    context.lineTo(x - dir * 10, feetY - 56 + bob);
    context.closePath();
    context.fill();
    // Lantern in hand (unlit until the lamp blazes).
    circle(x + dir * 22, feetY - 46 + bob, 6, state.lampLit ? '#ffd97a' : '#8a8a7a');
    rect(x + dir * 18, feetY - 52 + bob, 8, 4, PALETTE.brassDark);
  }

  function drawDialogue(dialogue) {
    const line = dialogue.line();
    if (!line) return;
    const { x, y, width, height } = DIALOGUE;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelLine;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(line.speaker, x + 24, y + 32, 20, PALETTE.dialogueName, 'left', FONT_UI);
    text(line.text, x + 24, y + 66, 22, PALETTE.text, 'left');
    if (line.typing) text('▸', x + width - 30, y + height - 16, 18, PALETTE.muted, 'left', FONT_UI);
    else text('click to continue ▸', x + width - 170, y + height - 16, 14, PALETTE.muted, 'left', FONT_UI);
  }

  function drawHotspotHints(state, hoverId, time) {
    const rects = state.hotspotRects;
    const pulse = 0.55 + Math.sin(time * 4) * 0.35;
    for (const id of Object.keys(rects)) {
      const r = rects[id];
      const cx = r.x + r.width / 2;
      const cy = r.y - 14;
      // Pulsing gold star above each hotspot.
      context.save();
      context.translate(cx, cy);
      context.rotate(Math.sin(time * 2 + cx) * 0.15);
      context.fillStyle = `rgba(242, 201, 76, ${pulse})`;
      context.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        const radius = i % 2 === 0 ? 9 : 4;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.restore();
      if (hoverId === id) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.strokeRect(r.x - 4, r.y - 4, r.width + 8, r.height + 8);
      }
    }
  }

  function drawInventory(state) {
    const { slotSize, slotY, nameBaseline, gap, firstX } = INVENTORY;
    text('Pocket', firstX, slotY - 8, 15, PALETTE.muted, 'left', FONT_UI);
    state.inventory.forEach((itemId, index) => {
      const item = ITEMS[itemId];
      const x = firstX + 70 + index * (slotSize + gap);
      const selected = state.selected === itemId;
      context.fillStyle = selected ? '#3a2f1e' : '#1d1712';
      context.fillRect(x, slotY, slotSize, slotSize);
      context.strokeStyle = selected ? PALETTE.gold : PALETTE.stripLine;
      context.lineWidth = selected ? 3 : 2;
      context.strokeRect(x, slotY, slotSize, slotSize);
      drawItemIcon(itemId, x + slotSize / 2, slotY + slotSize / 2);
      text(item.name, x + slotSize / 2, nameBaseline, 13, selected ? PALETTE.gold : PALETTE.text, 'center', FONT_UI);
      text(String(index + 1), x + 8, slotY + 16, 12, PALETTE.muted, 'left', FONT_UI);
    });
    if (state.inventory.length === 0) {
      text('empty', firstX + 70, slotY + 34, 16, PALETTE.muted, 'left', FONT_UI);
    }
    // Controls hint, right side of the strip.
    text('Tab cycle · Enter use · 1–5 pocket · ← → walk · Esc cancel · M mute', FIELD.width - 24, nameBaseline, 14, PALETTE.muted, 'right', FONT_UI);
  }

  function drawItemIcon(itemId, cx, cy) {
    if (itemId === 'matchbox') {
      rect(cx - 14, cy - 9, 28, 18, '#a03a2a');
      rect(cx - 14, cy - 9, 28, 5, '#c0392b');
      rect(cx - 10, cy + 2, 4, 12, '#f2c94c');
      rect(cx - 2, cy + 2, 4, 12, '#f2c94c');
      rect(cx + 6, cy + 2, 4, 12, '#f2c94c');
    } else if (itemId === 'fish') {
      context.fillStyle = '#c9a86a';
      context.beginPath();
      context.ellipse(cx, cy, 14, 7, 0, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(cx + 13, cy);
      context.lineTo(cx + 22, cy - 7);
      context.lineTo(cx + 22, cy + 7);
      context.closePath();
      context.fill();
      circle(cx - 8, cy - 2, 1.8, '#2b1a10');
    } else if (itemId === 'oilcan') {
      rect(cx - 12, cy - 6, 22, 14, PALETTE.brassDark);
      rect(cx - 14, cy - 10, 18, 5, PALETTE.brass);
      context.beginPath();
      context.moveTo(cx + 10, cy - 2);
      context.lineTo(cx + 20, cy - 10);
      context.lineTo(cx + 22, cy - 5);
      context.lineTo(cx + 12, cy + 2);
      context.closePath();
      context.fillStyle = PALETTE.brass;
      context.fill();
    } else if (itemId === 'key') {
      circle(cx - 8, cy, 7, PALETTE.brass);
      circle(cx - 8, cy, 3, '#1d1712');
      rect(cx - 2, cy - 2, 16, 4, PALETTE.brass);
      rect(cx + 8, cy - 2, 4, 7, PALETTE.brass);
      rect(cx + 13, cy - 2, 4, 7, PALETTE.brass);
    } else if (itemId === 'wick') {
      rect(cx - 4, cy - 14, 8, 28, '#e8ddc0');
      rect(cx - 4, cy - 14, 8, 4, PALETTE.brass);
    }
  }

  function drawCursorTag(state, mouse, hoverId) {
    if (!mouse || mouse.x < 0) return;
    let label = null;
    if (state.selected) {
      const item = ITEMS[state.selected];
      if (hoverId) label = `Use ${item.name} on ${state.hotspotRects[hoverId].label}`;
      else label = item.name;
    } else if (hoverId) {
      const hot = state.hotspotRects[hoverId];
      label = `${hot.verb} ${hot.label}`;
    }
    if (!label) return;
    context.font = `15px ${FONT_UI}`;
    const width = context.measureText(label).width + 20;
    const x = Math.min(FIELD.width - width - 8, Math.max(8, mouse.x + 16));
    const y = Math.min(FIELD.height - 34, mouse.y + 18);
    context.fillStyle = 'rgba(24, 18, 12, 0.92)';
    context.fillRect(x, y, width, 26);
    context.strokeStyle = PALETTE.panelLine;
    context.lineWidth = 1;
    context.strokeRect(x, y, width, 26);
    text(label, x + 10, y + 18, 15, PALETTE.text, 'left', FONT_UI);
  }

  function drawTitle(state, best) {
    context.fillStyle = 'rgba(10, 8, 6, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('THE LAST LAMP', FIELD.width / 2, 250, 64, PALETTE.gold, 'center');
    text('A point-and-click adventure', FIELD.width / 2, 300, 24, PALETTE.text, 'center');
    text('The storm is rising. A ship is lost at sea.', FIELD.width / 2, 340, 20, PALETTE.muted, 'center');
    text('Light the great lamp before she finds the rocks.', FIELD.width / 2, 372, 20, PALETTE.muted, 'center');
    text('Click to begin', FIELD.width / 2, 450, 26, PALETTE.text, 'center');
    text('Click things to look, take and talk · Tab cycles · 1–5 picks a pocket item', FIELD.width / 2, 500, 16, PALETTE.muted, 'center');
    if (best) text(`Best lighting: ${formatTime(best)}`, FIELD.width / 2, 540, 16, PALETTE.muted, 'center');
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
  }

  function drawWin(state, best) {
    // Dawn wash over the room.
    context.fillStyle = 'rgba(255, 214, 140, 0.28)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = 'rgba(10, 8, 6, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('The ship turns away.', FIELD.width / 2, 250, 52, PALETTE.gold, 'center');
    text('The lamp blazes, and the storm loses its prize.', FIELD.width / 2, 300, 22, PALETTE.text, 'center');
    text(`Time ${formatTime(state.winTime)}  ·  Moves ${state.moves}`, FIELD.width / 2, 350, 22, PALETTE.text, 'center');
    if (best) text(`Best: ${formatTime(best)}`, FIELD.width / 2, 388, 20, PALETTE.muted, 'center');
    else text('First lighting — a keeper is made.', FIELD.width / 2, 388, 20, PALETTE.muted, 'center');
    text('Click to play again', FIELD.width / 2, 450, 24, PALETTE.text, 'center');
  }

  /** Paint one frame: the room, then dialogue, cat and Wren, hints, inventory and cursor tag. */
  function draw(state, screen, ui, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWall();
    drawWindow(state, time);
    drawFloor();
    drawBench(state);
    drawCabinet(state);
    drawLamp(state, time);
    drawCushion(state, time);
    drawDialogue(ui.dialogue);
    drawCat(state, time);
    drawWren(state, time);
    if (screen === SCREEN_PLAY) drawHotspotHints(state, ui.hoverId, time);
    drawInventory(state);
    if (screen === SCREEN_PLAY) drawCursorTag(state, ui.mouse, ui.hoverId);
    if (screen === SCREEN_TITLE) drawTitle(state, ui.best);
    else if (screen === SCREEN_WIN) drawWin(state, ui.best);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, toClient, formatTime };
}
