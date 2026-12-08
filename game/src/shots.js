// The screenshot scenes behind ?shot=cover|ramp|combo|over. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (launch in the skill zone, flip when the ball drops toward a
// flipper), so the frame is what a short game really looks like and the same seed
// always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;

/** Autopilot: charge the plunger to the skill zone, then flip falling balls. */
export function createAutopilot() {
  let phase = 'charge';
  let chargeT = 0;
  return function inputFor(world) {
    const input = { left: false, right: false, launchHeld: false, launchReleased: false, nudgeLeft: false, nudgeRight: false };
    const ball = world.physics.ball;
    const inLane = ball.x > 1200 && ball.y > 600 && !world.physics.ride;
    if (phase === 'charge') {
      if (inLane) {
        input.launchHeld = true;
        chargeT += SAMPLE;
        if (chargeT >= 0.85) {
          input.launchHeld = false;
          input.launchReleased = true;
          phase = 'play';
          chargeT = 0;
        }
      }
      return input;
    }
    if (inLane) {
      // Only re-charge when the ball has fallen back (not while it is still
      // rising out of a launch, or the launch is cancelled at once).
      if (ball.vy >= -100) phase = 'charge';
      return input;
    }
    // Flip when the ball is falling onto a flipper, or resting in the cradle —
    // but only while that flipper is DOWN. A flipper already up has omega = 0
    // and cannot throw; holding it up traps the ball on its tip (and the
    // raised tip + sling edge form a pocket the ball rests in, farming hits).
    // Releasing lets the flipper drop so the ball settles, then we flip again.
    // Left rest is 0.49 (down = angle near 0.49); right rest is 2.65.
    const leftDown = world.table.flippers[0].angle > 0.39;
    const rightDown = world.table.flippers[1].angle < 2.75;
    // Flip early (y > 580) so the flipper is still swinging when the ball
    // arrives — a flipper already up and still cannot throw.
    if (ball.y > 580 && ball.y < 700) {
      const speed = Math.abs(ball.vx) + Math.abs(ball.vy);
      const falling = ball.vy > 0;
      const cradled = ball.y > 620 && speed < 200;
      if (falling || cradled) {
        if (ball.x < 640 && leftDown) input.left = true;
        else if (ball.x >= 640 && rightDown) input.right = true;
      }
    }
    return input;
  };
}

/** Run the world forward with the autopilot until `stop` says so (or the cap). */
function playForward(world, seed, stop, capSeconds) {
  const pilot = createAutopilot();
  const cap = Math.floor(capSeconds / STEP);
  for (let i = 0; i < cap; i += 1) {
    const events = world.step(STEP, pilot(world));
    if (stop(world, events)) return true;
    if (world.state.over) return false;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Any unknown name stages the cover.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'over') {
    // Launch each ball (autopilot charge) but never flip: all three drain.
    const pilot = createAutopilot();
    const cap = Math.floor(300 / STEP);
    for (let i = 0; i < cap; i += 1) {
      const p = pilot(world);
      // keep the launch, drop the flips
      const input = { ...p, left: false, right: false };
      world.step(STEP, input);
      if (world.state.over) break;
    }
    return { screen: SCREEN_OVER, best: Math.max(world.state.best, world.state.score) };
  }

  if (name === 'ramp') {
    // Play until a ramp ride starts, then stop mid-ride so the ball is on the arc.
    const ok = playForward(
      world,
      7,
      (w) => {
        const ride = w.physics.ride;
        return ride !== null && ride.kind === 'ramp' && ride.t >= 0.35;
      },
      70,
    );
    if (!ok) {
      if (world.state.over) world.reset();
      playForward(world, 7, () => false, 20);
    }
    return { screen: SCREEN_PLAY, best: Math.max(world.state.best, world.state.score) };
  }

  if (name === 'combo') {
    // Play until a combo is running (2+ quick bumper hits) or the multiplier
    // is up. If the game ends first, restart fresh so the frame is live play.
    const ok = playForward(
      world,
      11,
      (w) => w.state.multiplier >= 2 || w.state.combo >= 2,
      70,
    );
    if (!ok) {
      if (world.state.over) {
        world.reset();
        playForward(world, 11, (w) => w.state.score > 300 && w.physics.ball.y < 340, 30);
      } else {
        playForward(world, 11, (w) => w.state.score > 300 && w.physics.ball.y < 340, 20);
      }
    }
    return { screen: SCREEN_PLAY, best: Math.max(world.state.best, world.state.score) };
  }

  // cover: the most dramatic frame — ball high near the bumpers, score already moving
  const ok = playForward(
    world,
    7,
    (w) => w.state.time > 14 && w.state.score > 600 && w.physics.ball.y < 340,
    45,
  );
  if (!ok) {
    if (world.state.over) world.reset();
    playForward(world, 7, () => false, 22);
  }
  return { screen: SCREEN_PLAY, best: Math.max(world.state.best, world.state.score) };
}
