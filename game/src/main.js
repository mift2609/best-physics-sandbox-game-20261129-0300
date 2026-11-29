// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between two screens: title and play.
//
// ?seed=N fixes the random pattern. ?shot=start|play|build|goals (with &seed=N)
// stages that scene instead of running the loop, paints it once and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOOM, EVENT_GOAL } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const audio = createAudio();

function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * FIELD.width,
    y: ((clientY - rect.top) / rect.height) * FIELD.height,
  };
}

const input = createInput(canvas, world, toLogical);
const renderer = createRenderer(canvas);
renderer.fit();
window.addEventListener('resize', () => renderer.fit());

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best count then lasts this visit only.
  }
}

let best = readBest();

function handleEvents(event) {
  if (event & EVENT_BOOM) audio.boom();
  if (event & EVENT_GOAL) {
    audio.chime();
    if (world.state.goalsDone > best) {
      best = world.state.goalsDone;
      saveBest(best);
    }
  }
  const done = world.state.goalsDone;
  status.textContent = world.state.paused
    ? 'Paused. Press Space to continue.'
    : `Tumbleforge: ${done} of 3 goals done. Best in one sitting: ${best}.`;
}

if (shot) {
  // Screenshot mode: stage the scene, paint it once, and stop. No loop runs, so
  // the frame a screenshot takes is exactly the staged one.
  const staged = stageShot(shot, world);
  handleEvents(0);
  renderer.draw(world, input, staged.screen);
  window.__shotReady = true;
} else {
  world.reset();
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      handleEvents(world.step());
    }
    renderer.draw(world, input, world.state.screen === 'play' ? SCREEN_PLAY : SCREEN_TITLE);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
