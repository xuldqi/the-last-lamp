// Every tuning number, colour and piece of layout in one place. The scene is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. The lamp room is one painted scene: an arched storm window on the
// left, the great Fresnel lamp in the middle, a workbench and a brass cabinet on the
// right, and Marmalade the cat asleep on her cushion. The inventory strip sits along
// the bottom; the dialogue bar floats above it when someone is speaking.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Wren, the keeper: how fast she walks, and how close she must stand to use a hotspot. */
export const WREN = {
  startX: 640,
  feetY: 600,
  speed: 300,
  useRange: 130,
};

/** Hotspot rectangles (logical pixels) and their default verbs. */
export const HOTSPOTS = {
  lamp: { x: 545, y: 150, w: 190, h: 380, verb: 'Look' },
  window: { x: 55, y: 70, w: 310, h: 350, verb: 'Look' },
  cat: { x: 385, y: 495, w: 130, h: 100, verb: 'Talk' },
  cushion: { x: 360, y: 540, w: 180, h: 62, verb: 'Look' },
  bench: { x: 940, y: 420, w: 290, h: 145, verb: 'Take' },
  cabinet: { x: 1000, y: 140, w: 185, h: 270, verb: 'Look' },
};

export const INVENTORY = {
  barY: 628,
  barHeight: 84,
  slotSize: 56,
  slotGap: 12,
  firstSlotX: 24,
};

/** Inventory item ids, in the order they are introduced. */
export const ITEMS = {
  matchbox: { name: 'Matchbox', blurb: 'A tin of storm matches. Still dry, somehow.' },
  fish: { name: 'Dried fish', blurb: 'Marmalade’s favourite. It smells like low tide.' },
  oilcan: { name: 'Oil can', blurb: 'Lamp oil, black as tar and twice as patient.' },
  key: { name: 'Brass key', blurb: 'Small, green with salt, warm from the cushion.' },
  wick: { name: 'Fresh wick', blurb: 'Clean cotton wick, braided tight. It will catch.' },
};

export const PALETTE = {
  night: '#0d1526',
  wall: '#3a2f28',
  wallDark: '#2a211c',
  floor: '#4a3626',
  floorLine: '#33241a',
  brass: '#c9a227',
  brassDark: '#8a6d1f',
  glass: '#bfe3ea',
  sea: '#16324a',
  seaDark: '#0e2233',
  sky: '#1c2f4a',
  rain: '#9db8cc',
  lampGlow: '#ffbf47',
  flame: '#ffd97a',
  panel: '#14100c',
  panelEdge: '#6b543a',
  text: '#f3ead8',
  muted: '#b8a888',
  accent: '#e2603f',
  wrenCloak: '#2e4a6b',
  wrenScarf: '#c23b2e',
  catFur: '#d98e32',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const UI_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best (fastest) lighting time is kept between visits (this browser only). */
export const BEST_KEY = 'the-last-lamp.best-seconds';
