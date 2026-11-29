// The falling-sand grid: one byte per cell for material, one for life, one for
// shade, one to mark cells already moved this step. Every material's behaviour
// lives here — falling, flowing, burning, melting, exploding — so the world only
// has to call step() and read the result.
import {
  CELL, EMPTY, FIRE, GRID_H, GRID_W, ICE, LAVA, MATERIALS, METAL, OIL, POWDER,
  SAND, SMOKE, STEAM, STONE, WATER, WOOD,
} from './config.js';

export const EVENT_EXPLODE = 1;

function index(x, y) {
  return y * GRID_W + x;
}

function inBounds(x, y) {
  return x >= 0 && x < GRID_W && y >= 0 && y < GRID_H;
}

export function createParticles(random) {
  const grid = new Uint8Array(GRID_W * GRID_H);
  const life = new Uint8Array(GRID_W * GRID_H);
  const shade = new Uint8Array(GRID_W * GRID_H);
  const moved = new Uint8Array(GRID_W * GRID_H);
  let stepId = 1;
  let pendingExplosions = [];

  function get(x, y) {
    return inBounds(x, y) ? grid[index(x, y)] : STONE;
  }

  function set(x, y, material) {
    if (!inBounds(x, y)) return;
    const i = index(x, y);
    grid[i] = material;
    shade[i] = random.int(0, 2);
    const def = MATERIALS[material];
    life[i] = def.life ?? 0;
  }

  function clear() {
    grid.fill(EMPTY);
    life.fill(0);
    shade.fill(0);
    pendingExplosions = [];
  }

  function count(material) {
    let n = 0;
    for (let i = 0; i < grid.length; i += 1) if (grid[i] === material) n += 1;
    return n;
  }

  function countIn(material, x0, y0, x1, y1) {
    let n = 0;
    for (let y = Math.max(0, y0); y < Math.min(GRID_H, y1); y += 1) {
      for (let x = Math.max(0, x0); x < Math.min(GRID_W, x1); x += 1) {
        if (grid[index(x, y)] === material) n += 1;
      }
    }
    return n;
  }

  /** A pixel-space query for the rigid bodies: is this point inside solid matter? */
  function solidAtPixel(px, py) {
    const x = Math.floor(px / CELL);
    const y = Math.floor(py / CELL);
    if (y >= GRID_H) return true; // below the world is floor
    if (x < 0 || x >= GRID_W || y < 0) return true; // walls at the sides and top
    const m = grid[index(x, y)];
    return MATERIALS[m].solid;
  }

  function liquidAtPixel(px, py) {
    const x = Math.floor(px / CELL);
    const y = Math.floor(py / CELL);
    if (!inBounds(x, y)) return false;
    const m = grid[index(x, y)];
    return MATERIALS[m].liquid;
  }

  /** Carve a disc of empty space (a body pushing through the sand) and report what was there. */
  function displaceDisc(cx, cy, radiusCells) {
    let displaced = 0;
    const r = Math.ceil(radiusCells);
    for (let y = -r; y <= r; y += 1) {
      for (let x = -r; x <= r; x += 1) {
        if (x * x + y * y > radiusCells * radiusCells) continue;
        const gx = cx + x;
        const gy = cy + y;
        if (!inBounds(gx, gy)) continue;
        const i = index(gx, gy);
        const m = grid[i];
        if (m !== EMPTY && !MATERIALS[m].solid) {
          grid[i] = EMPTY;
          life[i] = 0;
          displaced += 1;
        }
      }
    }
    return displaced;
  }

  function swap(i, j) {
    const tmp = grid[i]; grid[i] = grid[j]; grid[j] = tmp;
    const tmpLife = life[i]; life[i] = life[j]; life[j] = tmpLife;
    const tmpShade = shade[i]; shade[i] = shade[j]; shade[j] = tmpShade;
  }

  function tryMove(x, y, nx, ny) {
    if (!inBounds(nx, ny)) return false;
    const i = index(x, y);
    const j = index(nx, ny);
    if (moved[j] === stepId) return false;
    const target = grid[j];
    if (target !== EMPTY && target !== FIRE && target !== SMOKE && target !== STEAM) return false;
    swap(i, j);
    moved[j] = stepId;
    return true;
  }

  function ignite(x, y) {
    const i = index(x, y);
    grid[i] = FIRE;
    life[i] = MATERIALS[FIRE].life + random.int(0, 14);
    shade[i] = random.int(0, 2);
  }

  function explode(cx, cy, radiusCells) {
    pendingExplosions.push({ cx, cy, radiusCells });
  }

  function runExplosions() {
    const done = pendingExplosions;
    pendingExplosions = [];
    for (const blast of done) {
      const { cx, cy, radiusCells } = blast;
      const r = Math.ceil(radiusCells);
      for (let y = -r; y <= r; y += 1) {
        for (let x = -r; x <= r; x += 1) {
          const d2 = x * x + y * y;
          if (d2 > radiusCells * radiusCells) continue;
          const gx = cx + x;
          const gy = cy + y;
          if (!inBounds(gx, gy)) continue;
          const i = index(gx, gy);
          const m = grid[i];
          if (m === STONE || m === METAL) {
            if (random.next() < 0.2) { grid[i] = EMPTY; life[i] = 0; }
          } else if (m !== EMPTY) {
            grid[i] = EMPTY;
            life[i] = 0;
          }
        }
      }
      // A ring of fire and smoke where the blast was.
      for (let k = 0; k < 26; k += 1) {
        const angle = random.next() * Math.PI * 2;
        const dist = random.next() * radiusCells * 0.7;
        const gx = Math.round(cx + Math.cos(angle) * dist);
        const gy = Math.round(cy + Math.sin(angle) * dist);
        if (inBounds(gx, gy) && grid[index(gx, gy)] === EMPTY) {
          set(gx, gy, random.next() < 0.6 ? FIRE : SMOKE);
        }
      }
    }
    return done;
  }

  function neighboursFlammable(x, y) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        if (!inBounds(x + dx, y + dy)) continue;
        const m = grid[index(x + dx, y + dy)];
        if (m === FIRE || m === LAVA) return true;
      }
    }
    return false;
  }

  function neighboursHot(x, y) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        if (!inBounds(x + dx, y + dy)) continue;
        if (grid[index(x + dx, y + dy)] === LAVA) return true;
      }
    }
    return false;
  }

  function stepCell(x, y, gravityDown, wind) {
    const i = index(x, y);
    const m = grid[i];
    if (m === EMPTY || MATERIALS[m].solid) {
      // Solids only react: wood catches fire, ice melts near heat.
      if (m === WOOD && neighboursFlammable(x, y) && random.next() < 0.03) ignite(x, y);
      if (m === ICE && neighboursHot(x, y) && random.next() < 0.2) set(x, y, WATER);
      if (m === ICE && neighboursFlammable(x, y) && random.next() < 0.05) set(x, y, WATER);
      return;
    }
    const down = gravityDown ? 1 : -1;
    if (m === SAND || m === POWDER) {
      if (m === POWDER && neighboursFlammable(x, y)) {
        explode(x, y, 9);
        set(x, y, FIRE);
        return;
      }
      if (tryMove(x, y, x, y + down)) return;
      const dir = random.next() < 0.5 ? 1 : -1;
      if (tryMove(x, y, x + dir, y + down)) return;
      if (tryMove(x, y, x - dir, y + down)) return;
      return;
    }
    if (m === WATER || m === OIL || m === LAVA) {
      const slow = m === LAVA ? 0.35 : 1;
      if (random.next() > slow) return;
      if (tryMove(x, y, x, y + down)) return;
      const dir = random.next() < 0.5 ? 1 : -1;
      if (tryMove(x, y, x + dir, y + down)) return;
      if (tryMove(x, y, x - dir, y + down)) return;
      // Flow sideways; oil is lighter than water, so it swaps upward through water.
      const spread = m === LAVA ? 2 : 4;
      const wx = wind !== 0 ? Math.sign(wind) : dir;
      for (let d = 1; d <= spread; d += 1) {
        if (tryMove(x, y, x + wx * d, y)) return;
        if (tryMove(x, y, x - wx * d, y)) return;
      }
      if (m === OIL) {
        const above = y - down;
        if (inBounds(x, above) && grid[index(x, above)] === WATER) swap(i, index(x, above));
      }
      if (m === LAVA) {
        // Lava meeting water hardens to stone and hisses steam.
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (!inBounds(x + dx, y + dy)) continue;
            if (grid[index(x + dx, y + dy)] === WATER) {
              set(x, y, STONE);
              if (random.next() < 0.5) set(x + dx, y + dy, STEAM);
              return;
            }
          }
        }
        if (random.next() < 0.004) set(x, y, SMOKE);
      }
      return;
    }
    if (m === FIRE) {
      life[i] -= 1;
      if (life[i] <= 0) {
        set(x, y, random.next() < 0.3 ? SMOKE : EMPTY);
        return;
      }
      // Fire climbs, drifts with the wind, and lights what it touches.
      const dir = random.next() < 0.5 ? 1 : -1;
      if (random.next() < 0.7) {
        if (tryMove(x, y, x + dir, y - down)) return;
        if (tryMove(x, y, x, y - down)) return;
      }
      if (wind !== 0 && random.next() < 0.4) tryMove(x, y, x + Math.sign(wind), y);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          if (!inBounds(x + dx, y + dy)) continue;
          const n = grid[index(x + dx, y + dy)];
          if (n === WATER) {
            set(x, y, STEAM);
            set(x + dx, y + dy, STEAM);
            return;
          }
          if (n === WOOD && random.next() < 0.04) ignite(x + dx, y + dy);
          if (n === OIL && random.next() < 0.15) ignite(x + dx, y + dy);
          if (n === POWDER && random.next() < 0.5) explode(x + dx, y + dy, 9);
          if (n === ICE && random.next() < 0.08) set(x + dx, y + dy, WATER);
        }
      }
      return;
    }
    if (m === SMOKE || m === STEAM) {
      life[i] -= 1;
      if (life[i] <= 0) {
        if (m === STEAM && random.next() < 0.4) set(x, y, WATER);
        else set(x, y, EMPTY);
        return;
      }
      const dir = random.next() < 0.5 ? 1 : -1;
      if (tryMove(x, y, x + dir, y - down)) return;
      if (tryMove(x, y, x, y - down)) return;
      if (wind !== 0 && random.next() < 0.3) tryMove(x, y, x + Math.sign(wind), y - down);
    }
  }

  /** Advance the whole grid one fixed step. Returns any explosions that fired. */
  function step(gravityDown, wind) {
    stepId = (stepId + 1) % 250;
    if (stepId === 0) { moved.fill(0); stepId = 1; }
    const yStart = gravityDown ? GRID_H - 1 : 0;
    const yEnd = gravityDown ? -1 : GRID_H;
    const yStep = gravityDown ? -1 : 1;
    for (let y = yStart; y !== yEnd; y += yStep) {
      const leftToRight = random.next() < 0.5;
      for (let k = 0; k < GRID_W; k += 1) {
        const x = leftToRight ? k : GRID_W - 1 - k;
        const i = index(x, y);
        if (moved[i] === stepId) continue;
        if (grid[i] === EMPTY) continue;
        stepCell(x, y, gravityDown, wind);
      }
    }
    return runExplosions();
  }

  function paint(cx, cy, radiusCells, material, erase) {
    const r = Math.ceil(radiusCells);
    for (let y = -r; y <= r; y += 1) {
      for (let x = -r; x <= r; x += 1) {
        if (x * x + y * y > radiusCells * radiusCells) continue;
        const gx = cx + x;
        const gy = cy + y;
        if (!inBounds(gx, gy)) continue;
        const i = index(gx, gy);
        const current = grid[i];
        if (erase) {
          grid[i] = EMPTY;
          life[i] = 0;
          continue;
        }
        if (material === FIRE || material === LAVA) {
          if (current === EMPTY || current === SMOKE || current === STEAM || current === WATER) set(gx, gy, material);
          continue;
        }
        if (current === EMPTY || current === SMOKE || current === STEAM || current === FIRE) set(gx, gy, material);
      }
    }
  }

  function snapshot() {
    return { grid: grid.slice(), life: life.slice(), shade: shade.slice() };
  }

  function restore(snap) {
    grid.set(snap.grid);
    life.set(snap.life);
    shade.set(snap.shade);
  }

  return {
    grid, life, shade,
    get, set, clear, count, countIn, solidAtPixel, liquidAtPixel,
    displaceDisc, step, paint, explode, snapshot, restore,
  };
}
