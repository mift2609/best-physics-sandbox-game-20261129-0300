// Everything the eye sees: sky, hills, particles, bodies, the build toolbar, the
// goals panel and the title screen. The canvas is a fixed 1280x720 logical area
// scaled to the window; all drawing uses logical coordinates.
import {
  CELL, EMPTY, FIELD, FONT, GRID_H, GRID_W, MATERIAL_COLORS, MATERIALS,
  PALETTE, PALETTE_ORDER, STONE,
} from './config.js';
import { BASIN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';

const TOOLBAR_H = 64;
const TOPBAR_H = 46;

function materialButton(material, x, y, size) {
  return { kind: 'material', material, x, y, w: size, h: size };
}

function toolButton(id, label, x, y, w) {
  return { kind: 'tool', id, label, x, y, w, h: 44 };
}

/** The toolbar's clickable items in logical coordinates, shared with input.js. */
export function toolbarLayout() {
  const items = [];
  let x = 12;
  const size = 40;
  const y = FIELD.height - TOOLBAR_H + 12;
  for (const material of PALETTE_ORDER) {
    items.push(materialButton(material, x, y, size));
    x += size + 6;
  }
  x += 14;
  const tools = [
    ['ball', 'Ball'],
    ['crate', 'Crate'],
    ['plank', 'Plank'],
    ['bomb', 'Bomb'],
    ['windL', 'Wind ◀'],
    ['windR', 'Wind ▶'],
    ['flip', 'Flip ↕'],
    ['erase', 'Erase'],
    ['undo', 'Undo'],
    ['pause', 'Pause'],
    ['clear', 'Clear'],
  ];
  for (const [id, label] of tools) {
    const w = label.length * 9 + 18;
    items.push(toolButton(id, label, x, y, w));
    x += w + 6;
  }
  return items;
}

export function toolbarHit(px, py) {
  for (const item of toolbarLayout()) {
    if (px >= item.x && px < item.x + item.w && py >= item.y && py < item.y + item.h) return item;
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(FIELD.width * scale * dpr);
    canvas.height = Math.round(FIELD.height * scale * dpr);
    canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // A low sun: halo first, then the solid disc on top.
    ctx.fillStyle = 'rgba(255, 220, 150, 0.35)';
    ctx.beginPath();
    ctx.arc(1060, 180, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 190, 90, 0.9)';
    ctx.beginPath();
    ctx.arc(1060, 180, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(220, 470, 460, 545);
    ctx.quadraticCurveTo(720, 610, 980, 520);
    ctx.quadraticCurveTo(1160, 480, 1280, 540);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.quadraticCurveTo(300, 560, 620, 615);
    ctx.quadraticCurveTo(900, 655, 1280, 600);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();
  }

  function drawParticles(particles) {
    const grid = particles.grid;
    const shade = particles.shade;
    let lastKey = '';
    for (let y = 0; y < GRID_H; y += 1) {
      for (let x = 0; x < GRID_W; x += 1) {
        const m = grid[y * GRID_W + x];
        if (m === EMPTY || m === STONE) continue;
        const key = `${m}:${shade[y * GRID_W + x]}`;
        if (key !== lastKey) {
          ctx.fillStyle = MATERIAL_COLORS[m][shade[y * GRID_W + x]];
          lastKey = key;
        }
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }
    // Stone is drawn flat so the terrain reads as solid ground, not noise.
    ctx.fillStyle = MATERIAL_COLORS[STONE][0];
    for (let y = 0; y < GRID_H; y += 1) {
      for (let x = 0; x < GRID_W; x += 1) {
        if (grid[y * GRID_W + x] === STONE) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }
  }

  function drawBodies(bodies) {
    for (const body of bodies.list) {
      if (body.kind === 'ball') {
        ctx.fillStyle = body.color;
        ctx.beginPath();
        ctx.arc(body.x, body.y, body.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.arc(body.x - body.r * 0.35, body.y - body.r * 0.4, body.r * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(body.x, body.y, body.r - 1, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = body.color;
        ctx.fillRect(body.x, body.y, body.w, body.h);
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 2;
        ctx.strokeRect(body.x + 1, body.y + 1, body.w - 2, body.h - 2);
        ctx.beginPath();
        ctx.moveTo(body.x, body.y);
        ctx.lineTo(body.x + body.w, body.y + body.h);
        ctx.moveTo(body.x + body.w, body.y);
        ctx.lineTo(body.x, body.y + body.h);
        ctx.stroke();
      }
    }
  }

  function drawLabels() {
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = 'rgba(242,244,248,0.75)';
    ctx.textAlign = 'left';
    ctx.fillText('tower — burn it', 470, 396);
    ctx.fillText('ice — melt it', 150, 330);
    ctx.fillText('lava pool', 1090, 600);
    ctx.fillText('basin — flood it', 1050, 500);
    ctx.strokeStyle = 'rgba(242,244,248,0.4)';
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(BASIN.x0, BASIN.y0, BASIN.x1 - BASIN.x0, BASIN.y1 - BASIN.y0);
    ctx.setLineDash([]);
  }

  function drawTopbar(world, input) {
    ctx.fillStyle = 'rgba(20,24,36,0.85)';
    ctx.fillRect(0, 0, FIELD.width, TOPBAR_H);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('TUMBLEFORGE', 14, 30);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 13px ${FONT}`;
    ctx.fillText('pour · build · burn · flood', 190, 29);
    // Goals checklist, kept short so the right-hand status still fits.
    let x = 500;
    ctx.font = `600 14px ${FONT}`;
    for (const key of Object.keys(world.state.goals)) {
      const goal = world.state.goals[key];
      const short = goal.label.replace('the wooden tower', 'the tower').replace('the stone basin', 'the basin').replace('all the ice', 'the ice');
      ctx.fillStyle = goal.done ? PALETTE.goalDone : PALETTE.text;
      ctx.fillText(`${goal.done ? '✓' : '○'} ${short}`, x, 29);
      x += ctx.measureText(`✓ ${short}`).width + 22;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'right';
    ctx.fillText(`brush ${input.brushSize} · wind ${world.state.wind === 0 ? '—' : world.state.wind < 0 ? '◀' : '▶'} · grav ${world.state.gravityDown ? '↓' : '↑'}`, FIELD.width - 14, 29);
    ctx.textAlign = 'left';
  }

  function drawToolbar(world, input) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, FIELD.height - TOOLBAR_H, FIELD.width, TOOLBAR_H);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, FIELD.height - TOOLBAR_H, FIELD.width, 2);
    for (const item of toolbarLayout()) {
      if (item.kind === 'material') {
        const active = input.brushMaterial === item.material;
        ctx.fillStyle = MATERIAL_COLORS[item.material][1];
        ctx.fillRect(item.x, item.y, item.w, item.h);
        ctx.strokeStyle = active ? PALETTE.accent : 'rgba(0,0,0,0.45)';
        ctx.lineWidth = active ? 3 : 1;
        ctx.strokeRect(item.x + 1, item.y + 1, item.w - 2, item.h - 2);
        // The name sits inside the swatch, on a dark strip, so it never clips.
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(item.x, item.y + item.h - 13, item.w, 13);
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 9px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(MATERIALS[item.material].name, item.x + item.w / 2, item.y + item.h - 4);
        ctx.textAlign = 'left';
      } else {
        const active = input.activeTool === item.id;
        ctx.fillStyle = active ? '#33405e' : '#262e42';
        ctx.fillRect(item.x, item.y, item.w, item.h);
        ctx.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
        ctx.lineWidth = active ? 2 : 1;
        ctx.strokeRect(item.x + 0.5, item.y + 0.5, item.w - 1, item.h - 1);
        ctx.fillStyle = PALETTE.text;
        ctx.font = `600 13px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(item.label, item.x + item.w / 2, item.y + 27);
        ctx.textAlign = 'left';
      }
    }
  }

  function drawBanner(world) {
    if (world.state.bannerTime <= 0 || !world.state.banner) return;
    ctx.font = `800 30px ${FONT}`;
    const w = ctx.measureText(world.state.banner).width;
    const x = (FIELD.width - w) / 2 - 18;
    ctx.fillStyle = 'rgba(20,24,36,0.85)';
    ctx.fillRect(x, 64, w + 36, 48);
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'left';
    ctx.fillText(world.state.banner, x + 18, 97);
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(10,13,22,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('TUMBLEFORGE', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 24px ${FONT}`;
    ctx.fillText('A physics sandbox: pour, build, burn and flood.', FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 17px ${FONT}`;
    ctx.fillText('Pick a material and paint. Drop balls, crates and planks. Bomb the tower.', FIELD.width / 2, 340);
    ctx.fillText('Three goals wait for you — burn the tower, flood the basin, melt the ice.', FIELD.width / 2, 368);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('Click anywhere to play', FIELD.width / 2, 430);
    ctx.textAlign = 'left';
  }

  function draw(world, input, screen) {
    ctx.save();
    if (world.state.shake > 0) {
      const s = world.state.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    drawSky();
    drawParticles(world.particles);
    drawBodies(world.bodies);
    drawLabels();
    drawTopbar(world, input);
    drawToolbar(world, input);
    drawBanner(world);
    if (screen === SCREEN_TITLE) drawTitle(world);
    ctx.restore();
  }

  return { fit, draw };
}
