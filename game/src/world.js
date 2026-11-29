// The world: particles plus bodies plus the three goals, stepped together.
// It also builds the opening scene and knows how to put it back.
import {
  CELL, EMPTY, FIELD, FIRE, GRID_H, GRID_W, ICE, LAVA, METAL, OIL, POWDER, SAND,
  STEP, STONE, UNDO_DEPTH, WATER, WOOD,
} from './config.js';
import { createParticles } from './particles.js';
import { createBodies } from './bodies.js';

/** The stone basin, in pixels: flooding it with water completes a goal. */
export const BASIN = { x0: 1052, y0: 520, x1: 1248, y1: 656 };
const BASIN_WATER_NEEDED = 110;

export const EVENT_GOAL = 2;
export const EVENT_BOOM = 4;

export function createWorld(random) {
  const particles = createParticles(random);
  const bodies = createBodies(random);
  const state = {
    screen: 'title',
    time: 0,
    gravityDown: true,
    wind: 0,
    paused: false,
    goalsDone: 0,
    goals: {
      burnTower: { label: 'Burn the wooden tower', done: false },
      floodBasin: { label: 'Flood the stone basin', done: false },
      meltIce: { label: 'Melt all the ice', done: false },
    },
    shake: 0,
    banner: '',
    bannerTime: 0,
    initialWood: 0,
    initialIce: 0,
  };
  const undoStack = [];

  function fillRect(x0, y0, x1, y1, material) {
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) particles.set(x, y, material);
    }
  }

  function fillCircle(cx, cy, r, material) {
    for (let y = -r; y <= r; y += 1) {
      for (let x = -r; x <= r; x += 1) {
        if (x * x + y * y <= r * r) particles.set(cx + x, cy + y, material);
      }
    }
  }

  /** The opening scene: a wooden tower to burn, a basin to flood, ice to melt. */
  function buildDefaultScene() {
    particles.clear();
    bodies.clear();
    // Ground and side walls.
    fillRect(0, GRID_H - 6, GRID_W - 1, GRID_H - 1, STONE);
    fillRect(0, 0, 1, GRID_H - 1, STONE);
    fillRect(GRID_W - 2, 0, GRID_W - 1, GRID_H - 1, STONE);
    // A stone cup for the lava pool, bottom right.
    fillRect(258, 152, 262, 158, STONE);
    fillRect(300, 152, 304, 158, STONE);
    fillRect(258, 158, 304, 158, STONE);
    fillCircle(281, 150, 9, LAVA);
    // The basin to flood: stone walls, open at the top.
    fillRect(263, 130, 267, 158, STONE);
    fillRect(311, 130, 315, 158, STONE);
    fillRect(263, 158, 315, 158, STONE);
    // A ledge holding the ice blocks, upper left.
    fillRect(30, 96, 92, 99, STONE);
    fillRect(34, 86, 46, 95, ICE);
    fillRect(50, 86, 62, 95, ICE);
    fillRect(66, 86, 78, 95, ICE);
    // The wooden tower, centre-left, with a metal flag pole.
    fillRect(120, 120, 132, 157, WOOD);
    fillRect(134, 120, 146, 157, WOOD);
    fillRect(118, 116, 148, 119, WOOD);
    fillRect(122, 108, 144, 115, WOOD);
    fillRect(128, 100, 138, 107, WOOD);
    fillRect(133, 88, 133, 99, METAL);
    // A torch already burning beside the tower.
    fillRect(108, 152, 109, 157, WOOD);
    particles.set(108, 150, FIRE);
    particles.set(109, 150, FIRE);
    // Sand dunes and a water pool on the left.
    fillCircle(48, 156, 12, SAND);
    fillCircle(70, 157, 9, SAND);
    fillRect(14, 148, 40, 157, WATER);
    fillRect(160, 154, 210, 157, SAND);
    // A small powder keg on the ground by the crates, for the curious.
    fillCircle(240, 156, 3, POWDER);
    // Crates and a plank bridge for the rigid bodies to play with.
    bodies.add('crate', 880, 560, { w: 46, h: 46 });
    bodies.add('crate', 928, 560, { w: 46, h: 46 });
    bodies.add('crate', 904, 512, { w: 46, h: 46 });
    bodies.add('plank', 850, 500, { w: 150, h: 12, color: '#b07a3e' });
    bodies.add('ball', 640, 420, { r: 22, color: '#7d8aa5' });
    bodies.add('ball', 760, 300, { r: 14, color: '#c9a24e' });
    state.initialWood = particles.count(WOOD);
    state.initialIce = particles.count(ICE);
  }

  function reset() {
    state.screen = 'title';
    state.time = 0;
    state.gravityDown = true;
    state.wind = 0;
    state.paused = false;
    state.goalsDone = 0;
    state.banner = '';
    state.bannerTime = 0;
    for (const key of Object.keys(state.goals)) state.goals[key].done = false;
    undoStack.length = 0;
    buildDefaultScene();
  }

  function pushUndo() {
    undoStack.push({ particles: particles.snapshot(), bodies: bodies.snapshot() });
    if (undoStack.length > UNDO_DEPTH) undoStack.shift();
  }

  function undo() {
    const snap = undoStack.pop();
    if (!snap) return;
    particles.restore(snap.particles);
    bodies.restore(snap.bodies);
  }

  function clearAll() {
    pushUndo();
    buildDefaultScene();
  }

  function bombAt(px, py) {
    const cx = Math.floor(px / CELL);
    const cy = Math.floor(py / CELL);
    pushUndo();
    particles.explode(cx, cy, 12);
    bodies.applyBlast(px, py, 260, 900);
    state.shake = 14;
    return EVENT_BOOM;
  }

  function dropBall(px, py) {
    pushUndo();
    bodies.add('ball', px - 20, py - 20, { r: 18 + random.int(0, 14) });
  }

  function dropCrate(px, py) {
    pushUndo();
    bodies.add('crate', px - 23, py - 23, {});
  }

  function dropPlank(px, py) {
    pushUndo();
    bodies.add('plank', px - 75, py - 6, { w: 150, h: 12, color: '#b07a3e' });
  }

  function checkGoals() {
    let event = 0;
    if (!state.goals.burnTower.done && state.initialWood > 0 && particles.count(WOOD) === 0) {
      state.goals.burnTower.done = true;
      state.goalsDone += 1;
      state.banner = 'Tower burned down!';
      state.bannerTime = 3;
      event |= EVENT_GOAL;
    }
    if (!state.goals.floodBasin.done) {
      const water = particles.countIn(WATER, Math.floor(BASIN.x0 / CELL), Math.floor(BASIN.y0 / CELL), Math.floor(BASIN.x1 / CELL), Math.floor(BASIN.y1 / CELL));
      if (water >= BASIN_WATER_NEEDED) {
        state.goals.floodBasin.done = true;
        state.goalsDone += 1;
        state.banner = 'Basin flooded!';
        state.bannerTime = 3;
        event |= EVENT_GOAL;
      }
    }
    if (!state.goals.meltIce.done && state.initialIce > 0 && particles.count(ICE) === 0) {
      state.goals.meltIce.done = true;
      state.goalsDone += 1;
      state.banner = 'All ice melted!';
      state.bannerTime = 3;
      event |= EVENT_GOAL;
    }
    if (state.goalsDone === 3 && state.banner !== 'MASTER BUILDER — all three goals done!') {
      state.banner = 'MASTER BUILDER — all three goals done!';
      state.bannerTime = 5;
      event |= EVENT_GOAL;
    }
    return event;
  }

  /** One fixed step. Returns events (goal done, explosion) for sound and shake. */
  function step() {
    if (state.paused) return 0;
    state.time += STEP;
    if (state.bannerTime > 0) state.bannerTime -= STEP;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - STEP * 30);
    let event = 0;
    const blasts = particles.step(state.gravityDown, state.wind);
    for (const blast of blasts) {
      bodies.applyBlast(blast.cx * CELL, blast.cy * CELL, blast.radiusCells * CELL * 1.6, 700);
      state.shake = Math.max(state.shake, 10);
      event |= EVENT_BOOM;
    }
    bodies.step(STEP, particles, state.gravityDown, state.wind);
    event |= checkGoals();
    return event;
  }

  return {
    state, particles, bodies,
    reset, step, pushUndo, undo, clearAll,
    bombAt, dropBall, dropCrate, dropPlank,
  };
}
