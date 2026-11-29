// Rigid bodies on top of the sand: boulders, crates and planks. They fall, stack,
// roll and get knocked about, and they push particles aside as they move. Boxes
// stay axis-aligned (no rotation) so stacks stay stable; circles roll by sliding.
import { CELL, FIELD, GRAVITY, MAX_BODIES } from './config.js';

const RESTITUTION = 0.25;

export function createBodies(random) {
  const list = [];

  function add(kind, x, y, options = {}) {
    if (list.length >= MAX_BODIES) list.shift();
    const body = {
      kind,
      x, y,
      vx: options.vx ?? 0,
      vy: options.vy ?? 0,
      r: kind === 'ball' ? (options.r ?? 16) : 0,
      w: kind === 'ball' ? 0 : (options.w ?? 44),
      h: kind === 'ball' ? 0 : (options.h ?? 44),
      color: options.color ?? (kind === 'ball' ? '#9aa3b8' : '#c98f4e'),
      heavy: kind === 'ball' && (options.r ?? 16) >= 26,
    };
    list.push(body);
    return body;
  }

  function clear() {
    list.length = 0;
  }

  function boxOf(body) {
    if (body.kind === 'ball') {
      return { x0: body.x - body.r, y0: body.y - body.r, x1: body.x + body.r, y1: body.y + body.r };
    }
    return { x0: body.x, y0: body.y, x1: body.x + body.w, y1: body.y + body.h };
  }

  function overlapsSolid(particles, box) {
    const x0 = Math.floor(box.x0 / CELL);
    const y0 = Math.floor(box.y0 / CELL);
    const x1 = Math.floor((box.x1 - 1) / CELL);
    const y1 = Math.floor((box.y1 - 1) / CELL);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (particles.solidAtPixel(x * CELL + 1, y * CELL + 1)) return true;
      }
    }
    return false;
  }

  /** Push a body out of solid cells along the smallest penetration axis. */
  function resolveTerrain(body, particles) {
    const box = boxOf(body);
    if (!overlapsSolid(particles, box)) return false;
    // Probe how far it can move in each direction before it is free.
    const probes = [
      { dx: 0, dy: -CELL, axis: 'up' },
      { dx: 0, dy: CELL, axis: 'down' },
      { dx: -CELL, dy: 0, axis: 'left' },
      { dx: CELL, dy: 0, axis: 'right' },
    ];
    for (const probe of probes) {
      const moved = { x0: box.x0 + probe.dx, y0: box.y0 + probe.dy, x1: box.x1 + probe.dx, y1: box.y1 + probe.dy };
      if (!overlapsSolid(particles, moved)) {
        if (body.kind === 'ball') { body.x += probe.dx; body.y += probe.dy; }
        else { body.x += probe.dx; body.y += probe.dy; }
        if (probe.axis === 'up' && body.vy > 0) body.vy = -body.vy * RESTITUTION;
        if (probe.axis === 'down' && body.vy < 0) body.vy = -body.vy * RESTITUTION;
        if (probe.axis === 'left' && body.vx > 0) body.vx = -body.vx * RESTITUTION;
        if (probe.axis === 'right' && body.vx < 0) body.vx = -body.vx * RESTITUTION;
        return true;
      }
    }
    // Buried deep: nudge upward until free, up to a body height.
    for (let k = 1; k <= 12; k += 1) {
      const moved = { x0: box.x0, y0: box.y0 - k * CELL, x1: box.x1, y1: box.y1 - k * CELL };
      if (!overlapsSolid(particles, moved)) {
        body.y -= k * CELL;
        body.vy = Math.min(body.vy, 0);
        return true;
      }
    }
    return true;
  }

  function resolvePairs() {
    for (let a = 0; a < list.length; a += 1) {
      for (let b = a + 1; b < list.length; b += 1) {
        const A = list[a];
        const B = list[b];
        const boxA = boxOf(A);
        const boxB = boxOf(B);
        const overlapX = Math.min(boxA.x1, boxB.x1) - Math.max(boxA.x0, boxB.x0);
        const overlapY = Math.min(boxA.y1, boxB.y1) - Math.max(boxA.y0, boxB.y0);
        if (overlapX <= 0 || overlapY <= 0) continue;
        const centreAx = (boxA.x0 + boxA.x1) / 2;
        const centreAy = (boxA.y0 + boxA.y1) / 2;
        const centreBx = (boxB.x0 + boxB.x1) / 2;
        const centreBy = (boxB.y0 + boxB.y1) / 2;
        if (overlapX < overlapY) {
          const dir = centreAx < centreBx ? -1 : 1;
          const push = overlapX / 2;
          A.x += dir * push; B.x -= dir * push;
          const rel = (A.vx - B.vx) * dir;
          if (rel < 0) {
            const impulse = -rel * (1 + RESTITUTION) / 2;
            A.vx += impulse * dir; B.vx -= impulse * dir;
          }
        } else {
          const dir = centreAy < centreBy ? -1 : 1;
          const push = overlapY / 2;
          A.y += dir * push; B.y -= dir * push;
          const rel = (A.vy - B.vy) * dir;
          if (rel < 0) {
            const impulse = -rel * (1 + RESTITUTION) / 2;
            A.vy += impulse * dir; B.vy -= impulse * dir;
          }
          // Resting contact: bleed off sideways slide so stacks settle.
          A.vx *= 0.92; B.vx *= 0.92;
        }
      }
    }
  }

  function step(dt, particles, gravityDown, wind) {
    const g = gravityDown ? GRAVITY : -GRAVITY;
    for (const body of list) {
      const centreX = body.kind === 'ball' ? body.x : body.x + body.w / 2;
      const centreY = body.kind === 'ball' ? body.y : body.y + body.h / 2;
      const inLiquid = particles.liquidAtPixel(centreX, centreY);
      const gravityScale = inLiquid ? 0.35 : 1;
      body.vy += g * gravityScale * dt;
      body.vx += wind * 22 * dt;
      if (inLiquid) { body.vx *= 0.985; body.vy *= 0.985; }
      // A body ploughing through sand or water shoves the particles aside.
      const radiusCells = Math.max(2, Math.round(((body.kind === 'ball' ? body.r : Math.max(body.w, body.h) / 2)) / CELL));
      particles.displaceDisc(Math.floor(centreX / CELL), Math.floor(centreY / CELL), radiusCells);
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      // Walls and floor.
      const box = boxOf(body);
      const halfW = (box.x1 - box.x0) / 2;
      const halfH = (box.y1 - box.y0) / 2;
      const cx = (box.x0 + box.x1) / 2;
      const cy = (box.y0 + box.y1) / 2;
      if (cx - halfW < 0) { body.x += -(cx - halfW); body.vx = Math.abs(body.vx) * RESTITUTION; }
      if (cx + halfW > FIELD.width) { body.x -= (cx + halfW - FIELD.width); body.vx = -Math.abs(body.vx) * RESTITUTION; }
      if (cy - halfH < 0) { body.y += -(cy - halfH); body.vy = Math.abs(body.vy) * RESTITUTION; }
      if (cy + halfH > FIELD.height) {
        body.y -= (cy + halfH - FIELD.height);
        body.vy = -Math.abs(body.vy) * RESTITUTION;
        if (Math.abs(body.vy) < 24) body.vy = 0;
        body.vx *= 0.94;
      }
      resolveTerrain(body, particles);
    }
    resolvePairs();
    // A second terrain pass keeps bodies from sinking into each other and the ground.
    for (const body of list) resolveTerrain(body, particles);
  }

  function applyBlast(cx, cy, radius, power) {
    for (const body of list) {
      const centreX = body.kind === 'ball' ? body.x : body.x + body.w / 2;
      const centreY = body.kind === 'ball' ? body.y : body.y + body.h / 2;
      const dx = centreX - cx;
      const dy = centreY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist < 1) continue;
      const force = power * (1 - dist / radius);
      body.vx += (dx / dist) * force;
      body.vy += (dy / dist) * force - force * 0.35;
    }
  }

  function snapshot() {
    return list.map((b) => ({ ...b }));
  }

  function restore(snap) {
    list.length = 0;
    for (const b of snap) list.push({ ...b });
  }

  return { list, add, clear, step, applyBlast, snapshot, restore };
}
