// TUMBLEFORGE — every tuning number, material and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Particles live on a grid
// of 4 px cells (320 x 180); rigid bodies live in pixel space on top of it.

export const FIELD = { width: 1280, height: 720 };
export const CELL = 4;
export const GRID_W = FIELD.width / CELL; // 320
export const GRID_H = (FIELD.height - 64) / CELL; // 164: the world ends where the toolbar begins

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Gravity in px/s^2 for rigid bodies (particles use cell steps instead). */
export const GRAVITY = 1400;

export const BRUSH_SIZES = [1, 2, 4, 7];
export const MAX_BODIES = 48;
export const UNDO_DEPTH = 12;

/** Materials: id, name, toolbar colour(s), density (heavier sinks), flammable, melt/boil rules. */
export const EMPTY = 0;
export const STONE = 1;
export const WOOD = 2;
export const SAND = 3;
export const WATER = 4;
export const OIL = 5;
export const FIRE = 6;
export const LAVA = 7;
export const SMOKE = 8;
export const STEAM = 9;
export const ICE = 10;
export const POWDER = 11;
export const METAL = 12;

export const MATERIALS = {
  [EMPTY]: { name: 'Empty', solid: false, liquid: false, gas: false, density: 0 },
  [STONE]: { name: 'Stone', solid: true, liquid: false, gas: false, density: 99 },
  [WOOD]: { name: 'Wood', solid: true, liquid: false, gas: false, density: 98, burns: true },
  [SAND]: { name: 'Sand', solid: false, liquid: false, gas: false, density: 60, powder: true },
  [WATER]: { name: 'Water', solid: false, liquid: true, gas: false, density: 30 },
  [OIL]: { name: 'Oil', solid: false, liquid: true, gas: false, density: 22, burns: true },
  [FIRE]: { name: 'Fire', solid: false, liquid: false, gas: true, density: 1, life: 26 },
  [LAVA]: { name: 'Lava', solid: false, liquid: true, gas: false, density: 80, hot: true },
  [SMOKE]: { name: 'Smoke', solid: false, liquid: false, gas: true, density: 2, life: 160 },
  [STEAM]: { name: 'Steam', solid: false, liquid: false, gas: true, density: 3, life: 220 },
  [ICE]: { name: 'Ice', solid: true, liquid: false, gas: false, density: 97, melts: true },
  [POWDER]: { name: 'Powder', solid: false, liquid: false, gas: false, density: 55, powder: true, explodes: true },
  [METAL]: { name: 'Metal', solid: true, liquid: false, gas: false, density: 99 },
};

/** Base colours per material; the renderer jitters each cell's shade from its seed. */
export const MATERIAL_COLORS = {
  [STONE]: ['#8d8fa3', '#7c7e92', '#9a9cb0'],
  [WOOD]: ['#8a5a2b', '#7a4e24', '#9c6834'],
  [SAND]: ['#e0b95c', '#d4ac48', '#eec872'],
  [WATER]: ['#2f7fd0', '#2a72bd', '#3a8de0'],
  [OIL]: ['#5a4632', '#4e3d2b', '#68553d'],
  [FIRE]: ['#ff9d00', '#ff6a00', '#ffd23e'],
  [LAVA]: ['#ff5a1e', '#e84a12', '#ff7a3c'],
  [SMOKE]: ['#6f6f78', '#5d5d66', '#80808a'],
  [STEAM]: ['#cfdde8', '#bccdd9', '#e2edf3'],
  [ICE]: ['#a8d8ea', '#93c9e0', '#bde4f2'],
  [POWDER]: ['#3a3a3a', '#2e2e2e', '#484848'],
  [METAL]: ['#b9c1cc', '#a7afbb', '#c9d1db'],
};

/** Toolbar order for the material brush (ids into MATERIALS). */
export const PALETTE_ORDER = [STONE, WOOD, SAND, WATER, OIL, FIRE, LAVA, ICE, POWDER, METAL];

export const PALETTE = {
  skyTop: '#1d2b4a',
  skyMid: '#2c4a6e',
  skyLow: '#e8915a',
  hillFar: '#233656',
  hillNear: '#1a2a44',
  ground: '#141824',
  panel: '#1c2233',
  panelEdge: '#39415a',
  text: '#f2f4f8',
  muted: '#9aa3b8',
  accent: '#ffb02e',
  goalDone: '#58d68d',
  danger: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best "goals in one sitting" count is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleforge.bestGoals';
