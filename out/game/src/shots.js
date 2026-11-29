// The screenshot scenes behind ?shot=start|play|build|goals. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// small scripted hand (painting, dropping, igniting), so the frame is what a real
// game looks like and the same seed always gives the same frame.
import { CELL, FIRE, LAVA, OIL, SAND, STEP, WATER, WOOD } from './config.js';
import { EVENT_BOOM, EVENT_GOAL } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 7;
const BUILD_SECONDS = 6;
const GOALS_SECONDS = 10;

/** Run the world forward `seconds`, ignoring returned events. */
function runFor(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) world.step();
}

/** A thick painted line of one material, in cell coordinates. */
function paintLine(world, x0, y0, x1, y1, material, radius) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let k = 0; k <= steps; k += 1) {
    const x = Math.round(x0 + ((x1 - x0) * k) / steps);
    const y = Math.round(y0 + ((y1 - y0) * k) / steps);
    world.particles.paint(x, y, radius, material, false);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over the fresh scene, already alive. play: a tower mid-collapse
 * with water pouring and a boulder mid-flight. build: a player-built dam of crates,
 * planks and sand holding back water. goals: the tower burning and the basin
 * filling, goals ticking off.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    world.state.screen = 'play';
    runFor(world, 2);
    // Pour water over the ice ledge and drop a boulder onto the plank bridge.
    paintLine(world, 40, 80, 40, 84, WATER, 3);
    world.dropBall(920, 260);
    world.dropCrate(700, 200);
    runFor(world, 2);
    // Light the tower from its hollow core (column x=133 is empty), so the frame
    // catches it mid-burn: fire climbs the wooden walls from inside.
    paintLine(world, 133, 156, 133, 156, FIRE, 2);
    runFor(world, PLAY_SECONDS - 4);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    world.state.screen = 'play';
    runFor(world, 1);
    // A player-built sand cup, left of the crate stack: walls and a floor of sand,
    // with water poured inside it — a dam the player made, holding.
    paintLine(world, 150, 140, 150, 157, SAND, 4);
    paintLine(world, 190, 140, 190, 157, SAND, 4);
    paintLine(world, 150, 157, 190, 157, SAND, 4);
    world.dropCrate(880, 420);
    world.dropCrate(928, 420);
    world.dropPlank(900, 380);
    world.dropBall(700, 180);
    paintLine(world, 158, 146, 182, 146, WATER, 5);
    paintLine(world, 100, 60, 130, 60, OIL, 3);
    runFor(world, BUILD_SECONDS - 1);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goals') {
    world.state.screen = 'play';
    runFor(world, 5);
    // Light the tower from its hollow core, pour water into the basin, melt the
    // ice with lava — late, so the frame catches the tower mid-burn and a goal
    // ticking off.
    paintLine(world, 133, 156, 133, 156, FIRE, 2);
    paintLine(world, 280, 120, 296, 120, WATER, 6);
    paintLine(world, 40, 84, 76, 84, LAVA, 2);
    runFor(world, GOALS_SECONDS - 5);
    return { screen: SCREEN_PLAY };
  }
  // start (and any unknown name): the title over a scene that has been alive a while.
  runFor(world, START_SECONDS);
  return { screen: SCREEN_TITLE };
}

// Re-exported so main.js can react to the events a staged scene produced.
export { EVENT_BOOM, EVENT_GOAL };
