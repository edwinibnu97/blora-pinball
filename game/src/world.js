// The game's rules and state: score, multiplier, combo, balls, skill shot, tilt,
// lanes and targets. It owns the table, the physics, the particles and the audio,
// and turns physics events into points, light and sound. step() advances one fixed
// step and returns what the loop should react to.

import { BALLS, COMBO, LANE, PLUNGER, RAMP, SLING, TARGET } from './config.js';
import { buildTable } from './table.js';
import { createPhysics, EVENT_BUMPER, EVENT_DRAIN, EVENT_LANE, EVENT_LAUNCH, EVENT_ORBIT, EVENT_RAMP, EVENT_SLING, EVENT_TARGET } from './physics.js';
import { createParticles } from './particles.js';
import { createAudio } from './audio.js';

export const EVENT_OVER = 1;
export const EVENT_BALL_LOST = 2;

export function createWorld(random) {
  const table = buildTable();
  const physics = createPhysics(table);
  const particles = createParticles(random);
  const audio = createAudio();
  const state = {
    score: 0,
    best: 0,
    multiplier: 1,
    combo: 0,
    comboTimer: 0,
    ballsLeft: BALLS,
    ballNumber: 1,
    over: false,
    time: 0,
    skillArmed: false,
    skillTimer: 0,
    tilt: 0,
    tiltUntil: 0,
    nudges: [],
    flips: 0,
  };
  let prevLeft = false;
  let prevRight = false;
  /** Event counts, for playtest debugging (harmless in normal play). */
  const debug = { bumper: 0, target: 0, lane: 0, sling: 0, ramp: 0, orbit: 0, launch: 0, drain: 0 };

  function addScore(base, x, y, label) {
    const gained = base * state.multiplier;
    state.score += gained;
    if (x !== undefined) particles.popup(x, y, `+${gained}`, '#f2b705', 22);
    return gained;
  }

  function resetTableLights() {
    for (const lane of table.lanes) lane.lit = false;
    for (const t of table.targets) t.lit = 0;
  }

  function reset(full) {
    resetTableLights();
    for (const b of table.bumpers) b.lit = 0;
    for (const s of table.slings) s.lit = 0;
    state.score = 0;
    state.multiplier = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.ballsLeft = BALLS;
    state.ballNumber = 1;
    state.over = false;
    state.time = 0;
    state.skillArmed = false;
    state.skillTimer = 0;
    state.tilt = 0;
    state.tiltUntil = 0;
    state.nudges = [];
    physics.resetBallToLane();
    if (full) state.best = 0;
  }

  function loseBall() {
    debug.drain += 1;
    audio.drain();
    particles.addShake(10);
    particles.burst(physics.ball.x, physics.ball.y, '#e5484d', 26, 260, 4);
    state.ballsLeft -= 1;
    state.multiplier = 1;
    state.combo = 0;
    state.skillArmed = false;
    if (state.ballsLeft <= 0) {
      state.over = true;
      audio.gameOver();
      return EVENT_OVER;
    }
    state.ballNumber += 1;
    physics.resetBallToLane();
    return EVENT_BALL_LOST;
  }

  function nudge(dir) {
    const now = state.time;
    state.nudges = state.nudges.filter((t) => now - t < 4);
    state.nudges.push(now);
    if (state.nudges.length >= 3) {
      state.tiltUntil = now + 3;
      state.nudges = [];
      state.multiplier = 1;
      particles.addShake(14);
      particles.popup(640, 360, 'TILT!', '#e5484d', 44);
      audio.drain();
      return;
    }
    physics.ball.vx += dir * 160;
    physics.ball.vy -= 90;
    particles.addShake(4);
  }

  function step(dt, input) {
    state.time += dt;
    let out = 0;

    // Flipper snap sound on the rising edge of a press.
    if (input.left && !prevLeft) audio.flipper();
    if (input.right && !prevRight) audio.flipper();
    prevLeft = input.left;
    prevRight = input.right;

    // Nudge (one-shot, from the loop).
    if (input.nudgeLeft) {
      nudge(-1);
      input.nudgeLeft = false;
    }
    if (input.nudgeRight) {
      nudge(1);
      input.nudgeRight = false;
    }
    const tilted = state.time < state.tiltUntil;
    const effInput = tilted
      ? { left: false, right: false, launchHeld: input.launchHeld, launchReleased: input.launchReleased }
      : input;

    // Combo window decays.
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.skillTimer > 0) {
      state.skillTimer -= dt;
      if (state.skillTimer <= 0) state.skillArmed = false;
    }

    const hit = {};
    const events = physics.step(dt, effInput, hit);
    if (input.launchReleased) input.launchReleased = false;

    // Ball trail follows the ball while it moves.
    const ball = physics.ball;
    if (Math.abs(ball.vx) + Math.abs(ball.vy) > 60) particles.pushTrail(ball.x, ball.y);

    if (events & EVENT_LAUNCH) {
      debug.launch += 1;
      audio.launch();
      state.flips += 1;
      if (hit.power >= PLUNGER.skillLow && hit.power <= PLUNGER.skillHigh) {
        state.skillArmed = true;
        state.skillTimer = 4;
        particles.popup(640, 300, 'SKILL SHOT ARMED', '#0f766e', 20);
      }
    }
    if (events & EVENT_BUMPER) {
      debug.bumper += 1;
      const b = table.bumpers[hit.bumper];
      state.combo += 1;
      state.comboTimer = COMBO.windowSeconds;
      addScore(100, b.x, b.y - 44);
      particles.burst(b.x, b.y, b.color, 18, 300, 4);
      particles.ring(b.x, b.y, b.color, 80);
      particles.addShake(3);
      audio.bumper();
      if (state.combo === COMBO.bonusAt || state.combo === 5 || state.combo === 8) {
        const bonus = state.combo === 3 ? 150 : state.combo === 5 ? 300 : 500;
        state.score += bonus;
        particles.popup(b.x, b.y - 70, `COMBO x${state.combo} +${bonus}`, '#ffb703', 26);
        particles.burst(b.x, b.y, '#ffb703', 22, 340, 4);
      }
    }
    if (events & EVENT_TARGET) {
      debug.target += 1;
      const t = table.targets[hit.target];
      addScore(TARGET.points, t.x + 40, t.y);
      particles.burst(t.x + 10, t.y, '#c0392b', 10, 220, 3);
      audio.target();
      if (table.targets.every((tg) => tg.lit)) {
        state.score += TARGET.allThreeBonus;
        particles.popup(200, 300, `BATIK BONUS +${TARGET.allThreeBonus}`, '#f2b705', 26);
        particles.burst(120, 360, '#f2b705', 30, 320, 4);
        audio.lanesComplete();
        for (const tg of table.targets) tg.lit = 0;
      }
    }
    if (events & EVENT_LANE) {
      debug.lane += 1;
      const lane = table.lanes[physics.lastLane];
      addScore(LANE.points, lane.cx, lane.cy + 60);
      particles.burst(lane.cx, lane.cy, '#f2b705', 8, 180, 3);
      audio.lane();
      if (state.skillArmed) {
        state.score += 500;
        particles.popup(640, 240, 'SKILL SHOT! +500', '#0f766e', 30);
        audio.lanesComplete();
        state.skillArmed = false;
      } else if (table.lanes.every((l) => l.lit)) {
        state.multiplier = Math.min(5, state.multiplier + 1);
        state.score += LANE.allBonus;
        particles.popup(510, 240, `BLORA! x${state.multiplier} +${LANE.allBonus}`, '#f2b705', 30);
        particles.burst(510, 200, '#f2b705', 34, 360, 4);
        particles.addShake(5);
        audio.lanesComplete();
        for (const l of table.lanes) l.lit = false;
      }
    }
    if (events & EVENT_SLING) {
      debug.sling += 1;
      addScore(SLING.points, 640, 560);
      audio.sling();
    }
    if (events & EVENT_RAMP) {
      debug.ramp += 1;
      if (physics.ride) {
        // ride just started: light the ramp and play the sweep
        if (physics.ride.ramp) physics.ride.ramp.lit = 1;
        audio.ramp();
      } else {
        // ride finished: the ball ran the ramp (one popup only — addScore
        // without coordinates so it does not spawn a second, overlapping one)
        addScore(RAMP.points);
        particles.popup(640, 180, `RAMP +${RAMP.points * state.multiplier}`, '#0f766e', 26);
        particles.burst(640, 200, '#0f766e', 16, 280, 4);
      }
    }
    if (events & EVENT_ORBIT) {
      debug.orbit += 1;
      particles.popup(300, 200, 'ORBIT!', '#f2b705', 22);
    }
    if (events & EVENT_DRAIN) out |= loseBall();

    // Glow decay on bumpers, slings and ramps.
    for (const b of table.bumpers) b.lit = Math.max(0, b.lit - dt * 2.2);
    for (const s of table.slings) s.lit = Math.max(0, s.lit - dt * 2.2);
    for (const r of table.ramps) r.lit = Math.max(0, r.lit - dt * 1.4);

    particles.step(dt);
    audio.ambient(dt, !state.over);
    return out;
  }

  return { state, table, physics, particles, audio, reset, step, debug };
}
