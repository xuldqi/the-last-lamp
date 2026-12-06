// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Layout: wall 0-600, floor 600-628, inventory strip 628-712. Wren's feet at y=600.

export const FIELD = { width: 1280, height: 720, floorY: 600, floorBottom: 628, stripTop: 628, stripBottom: 712 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Wren, the young lighthouse keeper: blue cloak, red scarf. */
export const WREN = {
  width: 46,
  height: 92,
  speed: 240,
  startX: 300,
  feetY: 600,
};

/** Hotspot rectangles in logical coordinates. The cat's rect is a starting point only:
 * the world reports her dynamic rect (she moves); hotspotAt must use the dynamic rects. */
export const HOTSPOTS = {
  lamp: { id: 'lamp', label: 'the great lamp', verb: 'Look at', x: 560, y: 128, width: 160, height: 340 },
  window: { id: 'window', label: 'the storm window', verb: 'Look at', x: 55, y: 70, width: 310, height: 350 },
  cat: { id: 'cat', label: 'Marmalade', verb: 'Talk to', x: 380, y: 520, width: 76, height: 82 },
  cushion: { id: 'cushion', label: 'the cushion', verb: 'Look at', x: 470, y: 540, width: 70, height: 62 },
  workbench: { id: 'workbench', label: 'the workbench', verb: 'Look at', x: 940, y: 420, width: 290, height: 145 },
  cabinet: { id: 'cabinet', label: 'the brass cabinet', verb: 'Look at', x: 1000, y: 140, width: 185, height: 270 },
};

/** The order Tab cycles through the hotspots. */
export const HOTSPOT_ORDER = ['lamp', 'window', 'cat', 'cushion', 'workbench', 'cabinet'];

/** Inventory strip geometry: slots fit inside 720px (slots y 638-694, names baseline 708). */
export const INVENTORY = { slotSize: 56, slotY: 638, nameBaseline: 708, gap: 12, firstX: 24 };

/** Pocket items: id, display name, and a short verb for the cursor tag. */
export const ITEMS = {
  matchbox: { id: 'matchbox', name: 'Matchbox', verb: 'Use' },
  fish: { id: 'fish', name: 'Dried fish', verb: 'Give' },
  oilcan: { id: 'oilcan', name: 'Oil can', verb: 'Use' },
  key: { id: 'key', name: 'Brass key', verb: 'Use' },
  wick: { id: 'wick', name: 'Fresh wick', verb: 'Use' },
};

export const PALETTE = {
  backdrop: '#0d1117',
  wall: '#3a2f28',
  wallDark: '#2c231d',
  wallLight: '#4a3d33',
  floor: '#5a4632',
  floorDark: '#4a3826',
  strip: '#241c15',
  stripLine: '#6b5638',
  brass: '#c9973f',
  brassDark: '#8a6a2a',
  gold: '#f2c94c',
  lampGlass: '#9fc4d8',
  lampLit: '#ffd97a',
  windowNight: '#16283e',
  sea: '#1d3a52',
  text: '#f3ead8',
  muted: '#b8a88f',
  panel: 'rgba(24, 18, 12, 0.92)',
  panelLine: '#8a6a2a',
  cat: '#e08a3c',
  catDark: '#b96a28',
  cloak: '#2f5d8a',
  cloakDark: '#24486c',
  scarf: '#c0392b',
  bench: '#6e4f30',
  benchDark: '#543c24',
  cabinet: '#7a5a34',
  cabinetDark: '#5d4426',
  cushion: '#7a3b4f',
  cushionDark: '#5f2c3d',
  dialogueName: '#f2c94c',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lighting time is kept between visits (this browser only). */
export const BEST_KEY = 'the-last-lamp.best-seconds';
