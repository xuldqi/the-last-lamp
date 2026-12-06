// The painter: everything on screen is drawn here, in code, from the world state — the
// storm window, the great lamp, the workbench, the cabinet, Marmalade, Wren herself, the
// inventory strip and the dialogue bar. No image files: the scene is painted fresh every
// frame, so a screenshot is always a real render of the game's own code.

import { FIELD, HOTSPOTS, INVENTORY, ITEMS, PALETTE, FONT, UI_FONT, WREN } from './config.js';
import { catPosition } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';

/** Wrap `text` to lines that fit `maxWidth`, in the canvas's current font. */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(next).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  /** Logical (1280x720) coordinates of a mouse event on the canvas. */
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return {
      x: ((event.clientX - rect.left) * dpr - offsetX) / scale,
      y: ((event.clientY - rect.top) * dpr - offsetY) / scale,
    };
  }

  /** Client coordinates of a logical point (the self-test clicks with this). */
  function toClient(point) {
    resize();
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return {
      x: rect.left + (point.x * scale + offsetX) / dpr,
      y: rect.top + (point.y * scale + offsetY) / dpr,
    };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---- the room ----

  function drawWall() {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.wall);
    grad.addColorStop(1, PALETTE.wallDark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Stone courses, faint, so the wall reads as painted stone.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    for (let y = 46; y < FIELD.groundY; y += 46) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
      ctx.stroke();
    }
    for (let y = 0; y < FIELD.groundY; y += 46) {
      for (let x = (y / 46 % 2 === 0 ? 0 : 70); x < FIELD.width; x += 140) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 46);
        ctx.stroke();
      }
    }
    // A small framed picture of a ship, and a coiled rope, for a lived-in wall.
    ctx.fillStyle = '#241a12';
    ctx.fillRect(420, 90, 86, 64);
    ctx.fillStyle = '#7d9bb0';
    ctx.fillRect(428, 98, 70, 48);
    ctx.fillStyle = '#16324a';
    ctx.fillRect(428, 122, 70, 24);
    ctx.fillStyle = '#2c2118';
    ctx.beginPath();
    ctx.moveTo(440, 140);
    ctx.lineTo(486, 140);
    ctx.lineTo(478, 128);
    ctx.lineTo(448, 128);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(461, 106, 3, 24);
    ctx.beginPath();
    ctx.moveTo(464, 108);
    ctx.lineTo(464, 128);
    ctx.lineTo(482, 128);
    ctx.closePath();
    ctx.fillStyle = '#f3ead8';
    ctx.fill();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 3;
    ctx.strokeRect(420, 90, 86, 64);
    ctx.strokeStyle = '#a8873a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(1180, 500, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1180, 500, 16, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawFloor() {
    const grad = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.floor);
    grad.addColorStop(1, '#2c1e13');
    ctx.fillStyle = grad;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.strokeStyle = PALETTE.floorLine;
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) {
      const x = (i / 8) * FIELD.width;
      ctx.beginPath();
      ctx.moveTo(640 + (x - 640) * 1.6, FIELD.groundY);
      ctx.lineTo(x, FIELD.height);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, 648);
    ctx.lineTo(FIELD.width, 648);
    ctx.stroke();
  }

  function drawWindow(state) {
    const { x, y, w, h } = HOTSPOTS.window;
    // Arched window: a rounded-top opening onto the storm.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + 90);
    ctx.quadraticCurveTo(x + w / 2, y - 40, x + w, y + 90);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.clip();
    // Sky, lightning-lit.
    const sky = ctx.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, state.flash > 0 ? '#5a7090' : PALETTE.sky);
    sky.addColorStop(0.55, PALETTE.sea);
    sky.addColorStop(1, PALETTE.seaDark);
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h);
    // Moon, half-hidden by cloud.
    ctx.fillStyle = state.flash > 0 ? '#f5ecd0' : '#d8cfae';
    ctx.beginPath();
    ctx.arc(x + 235, y + 62, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(28,47,74,0.85)';
    ctx.beginPath();
    ctx.arc(x + 250, y + 54, 22, 0, Math.PI * 2);
    ctx.fill();
    // The sea, heaving.
    ctx.fillStyle = PALETTE.seaDark;
    ctx.fillRect(x, y + 235, w, h - 235);
    ctx.strokeStyle = 'rgba(160,190,215,0.5)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row += 1) {
      ctx.beginPath();
      for (let px = 0; px <= w; px += 12) {
        const wy = y + 255 + row * 32 + Math.sin(px * 0.03 + state.wavePhase + row * 1.7) * 6;
        if (px === 0) ctx.moveTo(x + px, wy);
        else ctx.lineTo(x + px, wy);
      }
      ctx.stroke();
    }
    // The ship, running blind for the rocks, bobbing in the swell.
    const shipY = y + 268 + Math.sin(state.wavePhase * 1.3) * 4;
    ctx.fillStyle = '#0a121e';
    ctx.beginPath();
    ctx.moveTo(x + 60, shipY);
    ctx.lineTo(x + 240, shipY);
    ctx.lineTo(x + 218, shipY + 26);
    ctx.lineTo(x + 82, shipY + 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x + 142, shipY - 62, 6, 62);
    ctx.beginPath();
    ctx.moveTo(x + 148, shipY - 62);
    ctx.lineTo(x + 148, shipY - 6);
    ctx.lineTo(x + 196, shipY - 6);
    ctx.closePath();
    ctx.fill();
    // Rain, falling past the glass.
    ctx.strokeStyle = 'rgba(157,184,204,0.55)';
    ctx.lineWidth = 1.5;
    for (const drop of state.rain) {
      if (drop.x < x || drop.x > x + w || drop.y < y || drop.y > y + h) continue;
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 3, drop.y + drop.length);
      ctx.stroke();
    }
    ctx.restore();
    // Brass frame and mullions.
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + 90);
    ctx.quadraticCurveTo(x + w / 2, y - 40, x + w, y + 90);
    ctx.lineTo(x + w, y + h);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 8);
    ctx.lineTo(x + w / 2, y + h);
    ctx.moveTo(x, y + 210);
    ctx.lineTo(x + w, y + 210);
    ctx.stroke();
    // A thin sill.
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(x - 12, y + h, w + 24, 12);
  }

  function drawLamp(state) {
    const cx = 640;
    // The glow, when lit, washes the whole room gold.
    if (state.lampLit) {
      const glow = ctx.createRadialGradient(cx, 330, 40, cx, 330, 520);
      glow.addColorStop(0, 'rgba(255,191,71,0.5)');
      glow.addColorStop(0.5, 'rgba(255,191,71,0.14)');
      glow.addColorStop(1, 'rgba(255,191,71,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    // Pedestal and brass housing.
    ctx.fillStyle = '#241a12';
    ctx.fillRect(cx - 95, 520, 190, 22);
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(cx - 70, 470, 140, 52);
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(cx - 78, 462, 156, 10);
    ctx.fillRect(cx - 78, 160, 156, 12);
    // The Fresnel lens: tall glass panels, dark until the flame catches.
    const glass = ctx.createLinearGradient(cx - 70, 0, cx + 70, 0);
    if (state.lampLit) {
      glass.addColorStop(0, '#7a5a12');
      glass.addColorStop(0.35, PALETTE.flame);
      glass.addColorStop(0.65, '#fff3c4');
      glass.addColorStop(1, '#7a5a12');
    } else {
      glass.addColorStop(0, '#1c2a33');
      glass.addColorStop(0.5, '#3d5563');
      glass.addColorStop(1, '#16222b');
    }
    ctx.fillStyle = glass;
    ctx.fillRect(cx - 70, 172, 140, 290);
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 5;
    for (let i = 0; i <= 4; i += 1) {
      const px = cx - 70 + i * 35;
      ctx.beginPath();
      ctx.moveTo(px, 172);
      ctx.lineTo(px, 462);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i += 1) {
      const py = 172 + i * 96;
      ctx.beginPath();
      ctx.moveTo(cx - 70, py);
      ctx.lineTo(cx + 70, py);
      ctx.stroke();
    }
    // The flame, when lit, dances inside the glass.
    if (state.lampLit) {
      const flicker = Math.sin(state.time * 9) * 4;
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.moveTo(cx, 250 + flicker);
      ctx.quadraticCurveTo(cx + 26, 300, cx + 8, 350);
      ctx.quadraticCurveTo(cx, 372, cx - 8, 350);
      ctx.quadraticCurveTo(cx - 26, 300, cx, 250 + flicker);
      ctx.fill();
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.ellipse(cx, 330, 34, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // The cap and the little finial on top.
    ctx.fillStyle = PALETTE.brassDark;
    ctx.beginPath();
    ctx.moveTo(cx - 78, 160);
    ctx.lineTo(cx + 78, 160);
    ctx.lineTo(cx + 52, 128);
    ctx.lineTo(cx - 52, 128);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.arc(cx, 118, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBench(state) {
    const { x, y, w, h } = HOTSPOTS.bench;
    ctx.fillStyle = '#5a4028';
    ctx.fillRect(x, y + 90, w, 16);
    ctx.fillStyle = '#3d2a18';
    ctx.fillRect(x + 12, y + 106, 14, h - 106);
    ctx.fillRect(x + w - 26, y + 106, 14, h - 106);
    // Spanners and rags.
    ctx.strokeStyle = '#8b93a3';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 40, y + 84);
    ctx.lineTo(x + 110, y + 84);
    ctx.stroke();
    ctx.fillStyle = '#7a6a55';
    ctx.fillRect(x + 150, y + 70, 46, 20);
    // The oil can, until Wren takes it.
    if (!state.oilTaken) {
      ctx.fillStyle = '#2e2a26';
      roundRect(x + 200, y + 30, 56, 60, 8);
      ctx.fill();
      ctx.strokeStyle = '#c9a227';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 252, y + 42);
      ctx.quadraticCurveTo(x + 282, y + 30, x + 286, y + 58);
      ctx.stroke();
      ctx.fillStyle = '#c9a227';
      ctx.fillRect(x + 214, y + 18, 22, 12);
    }
  }

  function drawCabinet(state) {
    const { x, y, w, h } = HOTSPOTS.cabinet;
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#6d5618';
    ctx.fillRect(x + 8, y + 8, w - 16, h - 16);
    // Two doors, with a seam down the middle.
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 12, y + 12, w - 24, h - 24);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 12);
    ctx.lineTo(x + w / 2, y + h - 12);
    ctx.stroke();
    if (state.cabinetOpen) {
      // Open: dark inside, a wick still waiting if Wren has not taken it.
      ctx.fillStyle = '#120d08';
      ctx.fillRect(x + 14, y + 14, w - 28, h - 28);
      if (!state.wickTaken) {
        ctx.strokeStyle = '#f3ead8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.brass;
      ctx.fillRect(x - 6, y + 20, 10, h - 40);
    } else {
      // Closed: a salt-stiff brass lock.
      ctx.fillStyle = PALETTE.brass;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241a12';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + w / 2 - 2, y + h / 2, 4, 12);
    }
  }

  function drawCushion(state) {
    const { x, y, w } = HOTSPOTS.cushion;
    // The cushion, wine-red, a little flattened where the cat sits.
    ctx.fillStyle = '#7a2e35';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + 34, w / 2, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#93404a';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + 28, w / 2 - 12, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    // The brass key, glinting at the cushion's right end once the cat has moved.
    if (state.keyRevealed && !state.keyTaken) {
      const glint = 0.6 + Math.sin(state.time * 4) * 0.4;
      ctx.fillStyle = `rgba(255,215,90,${glint})`;
      ctx.beginPath();
      ctx.arc(x + w - 28, y + 46, 5 + glint * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.brass;
      ctx.fillRect(x + w - 46, y + 44, 26, 5);
      ctx.fillRect(x + w - 26, y + 44, 4, 10);
      ctx.fillRect(x + w - 20, y + 44, 4, 8);
    }
  }

  function drawCat(state) {
    // Marmalade: curled on the left of the cushion until the fish moves her; then
    // sitting beside it, tail curled, watching; asleep by the lamp once it burns.
    // Her drawn position is the world's catPosition, so the picture and the click map agree.
    const pos = catPosition(state);
    const catX = pos.x;
    const catY = pos.y;
    const bob = state.won ? 0 : Math.sin(state.time * 1.4) * 1.5;
    ctx.fillStyle = PALETTE.catFur;
    if (state.catFed && !state.won) {
      // Sitting up, ears up, tail curled around her paws.
      ctx.beginPath();
      ctx.ellipse(catX, catY + 22, 26, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(catX, catY - 8, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(catX - 14, catY - 20);
      ctx.lineTo(catX - 18, catY - 34);
      ctx.lineTo(catX - 4, catY - 24);
      ctx.closePath();
      ctx.moveTo(catX + 14, catY - 20);
      ctx.lineTo(catX + 18, catY - 34);
      ctx.lineTo(catX + 4, catY - 24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.catFur;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(catX + 22, catY + 34, 16, -0.6, 1.8);
      ctx.stroke();
      ctx.fillStyle = '#241a12';
      ctx.beginPath();
      ctx.arc(catX - 6, catY - 10, 2.5, 0, Math.PI * 2);
      ctx.arc(catX + 6, catY - 10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Curled asleep, a comma of orange fur.
      ctx.beginPath();
      ctx.ellipse(catX, catY + 16 + bob, 34, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(catX + 20, catY + 4 + bob, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(catX + 8, catY - 8 + bob);
      ctx.lineTo(catX + 6, catY - 20 + bob);
      ctx.lineTo(catX + 16, catY - 10 + bob);
      ctx.closePath();
      ctx.moveTo(catX + 26, catY - 8 + bob);
      ctx.lineTo(catX + 28, catY - 20 + bob);
      ctx.lineTo(catX + 34, catY - 10 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b06a1e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(catX - 26, catY + 18 + bob, 12, 0.4, 2.4);
      ctx.stroke();
    }
  }

  function drawWren(state) {
    const x = state.wrenX;
    const feet = WREN.feetY;
    const bob = state.walking ? Math.abs(Math.sin(state.time * 10)) * 4 : Math.sin(state.time * 1.6) * 1.2;
    const facing = state.wrenFacing;
    ctx.save();
    ctx.translate(x, feet - bob);
    ctx.scale(facing, 1);
    // Soft shadow on the floorboards.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, bob, 30, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak: a deep blue bell, readable by silhouette.
    ctx.fillStyle = PALETTE.wrenCloak;
    ctx.beginPath();
    ctx.moveTo(0, -104);
    ctx.quadraticCurveTo(20, -100, 24, -62);
    ctx.quadraticCurveTo(28, -30, 30, 0);
    ctx.lineTo(-30, 0);
    ctx.quadraticCurveTo(-28, -30, -24, -62);
    ctx.quadraticCurveTo(-20, -100, 0, -104);
    ctx.fill();
    // The red scarf, knotted at the throat, flying a little behind her.
    ctx.fillStyle = PALETTE.wrenScarf;
    ctx.fillRect(-14, -102, 28, 10);
    ctx.beginPath();
    ctx.moveTo(-12, -94);
    ctx.lineTo(-30, -72);
    ctx.lineTo(-22, -70);
    ctx.lineTo(-10, -92);
    ctx.closePath();
    ctx.fill();
    // Head, hair in a bun, a pale face in profile.
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath();
    ctx.arc(2, -118, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2a1c';
    ctx.beginPath();
    ctx.arc(-2, -122, 14, Math.PI * 0.6, Math.PI * 1.7);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-8, -132, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.arc(10, -120, 2, 0, Math.PI * 2);
    ctx.fill();
    // A hand, reaching when she is about to use something.
    if (state.pendingAction !== null) {
      ctx.strokeStyle = '#e8c39a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(14, -72);
      ctx.lineTo(30, -66);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- hotspots, cursor, inventory, dialogue ----

  /** A soft pulsing star over each hotspot, so every usable thing looks usable. */
  function drawHotspotHints(state, hoverId, rects) {
    for (const id of Object.keys(rects)) {
      if (id === 'cushion' && state.keyTaken) continue;
      if (id === 'bench' && state.oilTaken) continue;
      const box = rects[id];
      const cx = box.x + box.w / 2;
      const cy = box.y + 14;
      const pulse = 0.6 + Math.sin(state.time * 2.4 + cx) * 0.3;
      const radius = hoverId === id ? 14 : 9;
      // A soft halo first, so the star reads at a glance even shrunk.
      ctx.fillStyle = `rgba(255,217,122,${hoverId === id ? 0.3 : 0.14})`;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hoverId === id ? `rgba(255,217,122,0.95)` : `rgba(255,217,122,${pulse})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius);
      ctx.quadraticCurveTo(cx, cy, cx + radius, cy);
      ctx.quadraticCurveTo(cx, cy, cx, cy + radius);
      ctx.quadraticCurveTo(cx, cy, cx - radius, cy);
      ctx.quadraticCurveTo(cx, cy, cx, cy - radius);
      ctx.fill();
    }
    // A glowing ring around the hotspot under the mouse.
    if (hoverId !== null) {
      const box = rects[hoverId];
      ctx.strokeStyle = 'rgba(255,217,122,0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      roundRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12, 14);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  /** The cursor's answer: a verb tag that follows the mouse and names what will happen. */
  function drawCursorTag(mouse, hoverId, selectedItem) {
    if (mouse === null) return;
    let text = null;
    if (hoverId !== null) {
      const verb = selectedItem !== null ? `Use ${ITEMS[selectedItem].name} on` : HOTSPOTS[hoverId].verb;
      const names = { lamp: 'the great lamp', window: 'the storm window', cat: 'Marmalade', cushion: 'the cushion', bench: 'the oil can', cabinet: 'the brass cabinet' };
      text = `${verb} ${names[hoverId]}`;
    } else if (selectedItem !== null) {
      text = `${ITEMS[selectedItem].name} — click a hotspot to use it`;
    }
    if (text === null) return;
    ctx.font = `600 17px ${UI_FONT}`;
    const width = ctx.measureText(text).width + 24;
    const x = Math.min(Math.max(mouse.x + 18, 8), FIELD.width - width - 8);
    const y = Math.max(mouse.y - 34, 8);
    ctx.fillStyle = 'rgba(20,16,12,0.92)';
    roundRect(x, y, width, 28, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(text, x + 12, y + 19);
  }

  function drawItemIcon(item, x, y, size) {
    const s = size / 64;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (item === 'matchbox') {
      ctx.fillStyle = '#8a2f24';
      ctx.fillRect(10, 20, 44, 28);
      ctx.fillStyle = '#f3ead8';
      ctx.fillRect(14, 24, 36, 8);
      ctx.fillStyle = '#c9a227';
      ctx.fillRect(10, 44, 44, 4);
      ctx.strokeStyle = '#f3ead8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(20, 24);
      ctx.lineTo(20, 14);
      ctx.moveTo(30, 24);
      ctx.lineTo(30, 14);
      ctx.moveTo(40, 24);
      ctx.lineTo(40, 14);
      ctx.stroke();
    } else if (item === 'fish') {
      ctx.fillStyle = '#b8c4c9';
      ctx.beginPath();
      ctx.ellipse(32, 34, 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(50, 34);
      ctx.lineTo(60, 24);
      ctx.lineTo(60, 44);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#241a12';
      ctx.beginPath();
      ctx.arc(18, 31, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (item === 'oilcan') {
      ctx.fillStyle = '#2e2a26';
      roundRect(12, 22, 34, 30, 6);
      ctx.fill();
      ctx.strokeStyle = '#c9a227';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(44, 28);
      ctx.quadraticCurveTo(56, 20, 58, 34);
      ctx.stroke();
      ctx.fillStyle = '#c9a227';
      ctx.fillRect(20, 14, 16, 8);
    } else if (item === 'key') {
      ctx.strokeStyle = PALETTE.brass;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(24, 32, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(34, 32);
      ctx.lineTo(56, 32);
      ctx.moveTo(50, 32);
      ctx.lineTo(50, 42);
      ctx.moveTo(56, 32);
      ctx.lineTo(56, 40);
      ctx.stroke();
    } else if (item === 'wick') {
      ctx.strokeStyle = '#f3ead8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(32, 32, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(32, 32, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(32, 32, 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawInventory(state) {
    const bar = INVENTORY;
    ctx.fillStyle = '#241a12';
    ctx.fillRect(0, bar.barY, FIELD.width, bar.barHeight);
    ctx.fillStyle = '#3d2a18';
    ctx.fillRect(0, bar.barY, FIELD.width, 5);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${UI_FONT}`;
    ctx.fillText('POCKET', bar.firstSlotX, bar.barY + 18);
    state.inventory.forEach((item, index) => {
      const x = bar.firstSlotX + 84 + index * (bar.slotSize + bar.slotGap);
      const y = bar.barY + 10;
      const selected = state.selectedItem === item;
      ctx.fillStyle = selected ? '#4a3416' : '#171208';
      roundRect(x, y, bar.slotSize, bar.slotSize, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.lampGlow : '#6b543a';
      ctx.lineWidth = selected ? 3 : 2;
      ctx.stroke();
      drawItemIcon(item, x, y, bar.slotSize);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 12px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(ITEMS[item].name, x + bar.slotSize / 2, y + bar.slotSize + 14);
      ctx.textAlign = 'left';
      if (selected) {
        ctx.fillStyle = PALETTE.lampGlow;
        ctx.font = `600 12px ${UI_FONT}`;
        ctx.fillText('selected — click a hotspot', x + bar.slotSize + 10, y + bar.slotSize / 2 + 4);
      }
    });
    // The clock: how long the ship has been waiting.
    const seconds = Math.floor(state.time);
    const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
    const ss = String(seconds % 60).padStart(2, '0');
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${UI_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`STORM ${mm}:${ss}`, FIELD.width - 24, bar.barY + 24);
    ctx.font = `13px ${UI_FONT}`;
    ctx.fillText('Tab: hotspots · 1–5: pocket · M: sound', FIELD.width - 24, bar.barY + 46);
    ctx.textAlign = 'left';
  }

  function drawDialogue(dialogue) {
    const current = dialogue.line();
    if (current === null) return;
    // Low and short, over the floorboards only: the lamp glass, the window, Wren and
    // the cat all stand clear of it, and they are painted over it besides.
    const panelY = 500;
    const panelH = 112;
    ctx.fillStyle = 'rgba(20,16,12,0.93)';
    roundRect(180, panelY, FIELD.width - 360, panelH, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    const speakerName = current.speaker === 'cat' ? 'Marmalade' : current.speaker === 'wren' ? 'Wren' : '';
    if (speakerName !== '') {
      ctx.fillStyle = current.speaker === 'cat' ? PALETTE.catFur : PALETTE.lampGlow;
      ctx.font = `700 17px ${UI_FONT}`;
      ctx.fillText(speakerName, 208, panelY + 30);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    const lines = wrapText(ctx, current.text, FIELD.width - 360 - 56);
    lines.forEach((line, index) => {
      ctx.fillText(line, 208, panelY + 62 + index * 28);
    });
    if (current.done) {
      const blink = Math.sin(Date.now() / 300) > 0 ? '▼ click to continue' : '';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `13px ${UI_FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(blink, FIELD.width - 208, panelY + panelH - 14);
      ctx.textAlign = 'left';
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.lampGlow;
    ctx.font = `700 76px ${FONT}`;
    ctx.fillText('THE LAST LAMP', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `italic 26px ${FONT}`;
    ctx.fillText('A point-and-click tale of one storm, one cat, and one lamp.', FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${UI_FONT}`;
    ctx.fillText('Click the room. Talk to the cat. Light the lamp before the ship finds the rocks.', FIELD.width / 2, 348);
    const pulse = 0.6 + Math.sin(state.time * 3) * 0.4;
    ctx.fillStyle = `rgba(243,234,216,${pulse})`;
    ctx.font = `700 24px ${UI_FONT}`;
    ctx.fillText('— Click to begin —', FIELD.width / 2, 420);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${UI_FONT}`;
    ctx.fillText('Mouse to look, take and talk · Number keys pick from your pocket · Tab cycles the hotspots', FIELD.width / 2, 470);
    ctx.textAlign = 'left';
  }

  function drawWin(state, best) {
    // Dawn breaks over the window as the lamp burns.
    const dawn = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    dawn.addColorStop(0, 'rgba(255,170,80,0.10)');
    dawn.addColorStop(1, 'rgba(255,210,130,0.28)');
    ctx.fillStyle = dawn;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const seconds = state.winTime === null ? 0 : Math.floor(state.winTime);
    ctx.fillStyle = 'rgba(20,16,12,0.92)';
    roundRect(300, 210, FIELD.width - 600, 240, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.lampGlow;
    ctx.font = `700 44px ${FONT}`;
    ctx.fillText('The ship turns away.', FIELD.width / 2, 290);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `22px ${FONT}`;
    ctx.fillText(`The lamp burns, the rocks are behind her, and dawn is coming up gold.`, FIELD.width / 2, 340);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${UI_FONT}`;
    const bestLine = best !== null && best > 0 && best < seconds ? `Best lighting: ${best}s.` : 'Your first lighting — the coast remembers it.';
    ctx.fillText(`Lit in ${seconds} seconds · ${state.moves} moves · ${bestLine}`, FIELD.width / 2, 386);
    ctx.fillStyle = `rgba(243,234,216,${0.6 + Math.sin(state.time * 3) * 0.4})`;
    ctx.font = `700 20px ${UI_FONT}`;
    ctx.fillText('— Click to play again —', FIELD.width / 2, 424);
    ctx.textAlign = 'left';
  }

  /** Paint one frame: the room, its people, the strip, the words, and the overlays. */
  function draw(state, screen, dialogue, hover, mouse, best, rects = HOTSPOTS) {
    resize();
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.fillStyle = PALETTE.night;
    ctx.fillRect(-offsetX / scale, -offsetY / scale, FIELD.width + (offsetX * 2) / scale, FIELD.height + (offsetY * 2) / scale);
    drawWall();
    drawWindow(state);
    drawFloor();
    drawBench(state);
    drawCabinet(state);
    drawLamp(state);
    drawCushion(state);
    // The words go down before the living things, so Wren and the cat are never hidden
    // behind their own dialogue.
    if (screen === SCREEN_PLAY) drawDialogue(dialogue);
    drawCat(state);
    drawWren(state);
    drawHotspotHints(state, screen === SCREEN_PLAY ? hover : null, rects);
    drawInventory(state);
    drawCursorTag(mouse, screen === SCREEN_PLAY ? hover : null, state.selectedItem);
    if (screen === SCREEN_TITLE) drawTitle(state);
    if (screen === SCREEN_WIN) drawWin(state, best);
  }

  return { draw, resize, toLogical, toClient, drawItemIcon };
}
