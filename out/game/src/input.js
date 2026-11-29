// Mouse, touch and keyboard: painting with the brush, clicking toolbar tools,
// spawning bodies and bombs, and the keyboard shortcuts. Pointer events cover
// mouse and touch with one set of handlers.
import { BRUSH_SIZES, CELL, FIELD, PALETTE_ORDER, SAND, STEP, WATER } from './config.js';
import { toolbarHit } from './render.js';

export const ACTION_CONFIRM = 'confirm';

export function createInput(canvas, world, toLogical) {
  const input = {
    brushMaterial: SAND,
    brushSize: 2,
    activeTool: null,
    mouseX: FIELD.width / 2,
    mouseY: FIELD.height / 2,
    painting: false,
    erasing: false,
  };
  let lastPaint = null;
  let strokePushed = false;

  function paintAt(px, py) {
    const gx = Math.floor(px / CELL);
    const gy = Math.floor(py / CELL);
    if (lastPaint) {
      // Interpolate between the last point and this one so fast strokes stay solid.
      const dx = gx - lastPaint.x;
      const dy = gy - lastPaint.y;
      const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
      for (let k = 0; k <= steps; k += 1) {
        const x = Math.round(lastPaint.x + (dx * k) / steps);
        const y = Math.round(lastPaint.y + (dy * k) / steps);
        world.particles.paint(x, y, input.brushSize, input.brushMaterial, input.erasing);
      }
    } else {
      world.particles.paint(gx, gy, input.brushSize, input.brushMaterial, input.erasing);
    }
    lastPaint = { x: gx, y: gy };
  }

  function beginStroke(px, py, erase) {
    if (!strokePushed) {
      world.pushUndo();
      strokePushed = true;
    }
    input.painting = true;
    input.erasing = erase;
    lastPaint = null;
    paintAt(px, py);
  }

  function endStroke() {
    input.painting = false;
    input.erasing = false;
    lastPaint = null;
    strokePushed = false;
  }

  function useTool(id, px, py) {
    if (id === 'ball') world.dropBall(px, py);
    else if (id === 'crate') world.dropCrate(px, py);
    else if (id === 'plank') world.dropPlank(px, py);
    else if (id === 'bomb') world.bombAt(px, py);
    else if (id === 'windL') world.state.wind = world.state.wind > -1 ? -1 : 0;
    else if (id === 'windR') world.state.wind = world.state.wind < 1 ? 1 : 0;
    else if (id === 'flip') world.state.gravityDown = !world.state.gravityDown;
    else if (id === 'erase') { input.activeTool = 'erase'; }
    else if (id === 'undo') world.undo();
    else if (id === 'pause') world.state.paused = !world.state.paused;
    else if (id === 'clear') world.clearAll();
    if (id !== 'erase') input.activeTool = null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const { x, y } = toLogical(event.clientX, event.clientY);
    input.mouseX = x;
    input.mouseY = y;
    if (world.state.screen === 'title') {
      world.state.screen = 'play';
      return;
    }
    const hit = toolbarHit(x, y);
    if (hit) {
      if (hit.kind === 'material') {
        input.brushMaterial = hit.material;
        input.activeTool = null;
      } else {
        useTool(hit.id, x, y);
      }
      return;
    }
    if (input.activeTool === 'erase') {
      beginStroke(x, y, true);
      return;
    }
    beginStroke(x, y, event.button === 2);
  });

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toLogical(event.clientX, event.clientY);
    input.mouseX = x;
    input.mouseY = y;
    if (input.painting) paintAt(x, y);
  });

  canvas.addEventListener('pointerup', () => endStroke());
  canvas.addEventListener('pointercancel', () => endStroke());
  canvas.addEventListener('pointerleave', () => endStroke());
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key >= '1' && key <= '9') {
      const index = Number.parseInt(key, 10) - 1;
      if (index < PALETTE_ORDER.length) {
        input.brushMaterial = PALETTE_ORDER[index];
        input.activeTool = null;
      }
    } else if (key === '0') {
      input.brushMaterial = PALETTE_ORDER[PALETTE_ORDER.length - 1];
      input.activeTool = null;
    } else if (key === '[') {
      const i = BRUSH_SIZES.indexOf(input.brushSize);
      input.brushSize = BRUSH_SIZES[Math.max(0, i - 1)];
    } else if (key === ']') {
      const i = BRUSH_SIZES.indexOf(input.brushSize);
      input.brushSize = BRUSH_SIZES[Math.min(BRUSH_SIZES.length - 1, i + 1)];
    } else if (key === ' ') {
      world.state.paused = !world.state.paused;
      event.preventDefault();
    } else if (key === 'g' || key === 'G') {
      world.state.gravityDown = !world.state.gravityDown;
    } else if (key === 'u' || key === 'U') {
      world.undo();
    } else if (key === 'c' || key === 'C') {
      world.clearAll();
    } else if (key === 'w' || key === 'W') {
      world.state.wind = world.state.wind === 0 ? 1 : 0;
    }
  });

  return input;
}
