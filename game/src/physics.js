// The ball and its collisions: walls, bumpers, targets, slingshots, flippers and
// the scripted rides (ramps and the launch orbit). Pure logic, no drawing.
// step() returns what happened as bit flags, so the world can score and react.

import { BALL, BUMPER, FLIPPER, PLUNGER, SLING } from './config.js';

export const EVENT_BUMPER = 1;
export const EVENT_TARGET = 2;
export const EVENT_LANE = 4;
export const EVENT_SLING = 8;
export const EVENT_RAMP = 16;
export const EVENT_ORBIT = 32;
export const EVENT_DRAIN = 64;
export const EVENT_FLIP = 128;
export const EVENT_LAUNCH = 256;

function clampSpeed(ball) {
  const s2 = ball.vx * ball.vx + ball.vy * ball.vy;
  if (s2 > BALL.maxSpeed * BALL.maxSpeed) {
    const s = BALL.maxSpeed / Math.sqrt(s2);
    ball.vx *= s;
    ball.vy *= s;
  }
}

/** Closest point on segment (x1,y1)-(x2,y2) to (px,py); returns {x, y, t}. */
function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

/** Catmull-Rom interpolation through pts at parameter u in [0, 1]. */
function arcPoint(pts, u) {
  const n = pts.length - 1;
  const f = Math.max(0, Math.min(1, u)) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const t = f - i;
  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p3 = pts[Math.min(n, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return { x, y };
}

export function createPhysics(table) {
  const ball = { x: PLUNGER.x, y: 690, vx: 0, vy: 0 };
  let ride = null; // { kind: 'ramp' | 'orbit', t, duration, arc, exit, ramp }
  const plunger = { charging: false, power: 0, inLane: true };
  let lastLaneKey = -1;
  let flipEvents = 0;

  function resetBallToLane() {
    ball.x = PLUNGER.x;
    ball.y = 690;
    ball.vx = 0;
    ball.vy = 0;
    ride = null;
    plunger.inLane = true;
    plunger.charging = false;
    plunger.power = 0;
  }

  function collideWalls(events) {
    for (const w of table.walls) {
      const c = closestOnSegment(ball.x, ball.y, w.x1, w.y1, w.x2, w.y2);
      const dx = ball.x - c.x;
      const dy = ball.y - c.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= BALL.radius * BALL.radius || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      ball.x = c.x + nx * BALL.radius;
      ball.y = c.y + ny * BALL.radius;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= (1 + w.rest) * vn * nx;
        ball.vy -= (1 + w.rest) * vn * ny;
      }
    }
    return events;
  }

  function collideCircles(list, radius, rest, onHit) {
    let events = 0;
    for (let i = 0; i < list.length; i += 1) {
      const c = list[i];
      const dx = ball.x - c.x;
      const dy = ball.y - c.y;
      const rr = radius + c.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      ball.x = c.x + nx * rr;
      ball.y = c.y + ny * rr;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= (1 + rest) * vn * nx;
        ball.vy -= (1 + rest) * vn * ny;
      }
      events |= onHit(i, nx, ny, vn);
    }
    return events;
  }

  function collideFlippers(dt) {
    let events = 0;
    for (const f of table.flippers) {
      // swing toward target angle
      const speed = f.angle < f.target ? FLIPPER.swingSpeed : FLIPPER.returnSpeed;
      const prev = f.angle;
      if (f.angle < f.target) f.angle = Math.min(f.target, f.angle + speed * dt);
      else if (f.angle > f.target) f.angle = Math.max(f.target, f.angle - speed * dt);
      const omega = (f.angle - prev) / dt;

      const tipX = f.px + Math.cos(f.angle) * FLIPPER.length;
      const tipY = f.py + Math.sin(f.angle) * FLIPPER.length;
      const c = closestOnSegment(ball.x, ball.y, f.px, f.py, tipX, tipY);
      const dx = ball.x - c.x;
      const dy = ball.y - c.y;
      const rr = BALL.radius + FLIPPER.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      ball.x = c.x + nx * rr;
      ball.y = c.y + ny * rr;
      // Contact point velocity from the swing: v = omega * r * (-sin, cos).
      const cvx = omega * c.t * FLIPPER.length * -Math.sin(f.angle);
      const cvy = omega * c.t * FLIPPER.length * Math.cos(f.angle);
      const rvn = (ball.vx - cvx) * nx + (ball.vy - cvy) * ny;
      if (rvn < 0) {
        // Restitution follows the swing: a swinging flipper throws the ball
        // (lively), a still flipper is dead — the ball settles and rolls to
        // the cradle instead of bouncing off into the drain gap.
        const factor = Math.abs(omega) > 4 ? 1.4 : 1.1;
        ball.vx -= factor * rvn * nx;
        ball.vy -= factor * rvn * ny;
      }
      // A swinging flipper throws the ball up, harder near the tip.
      if (Math.abs(omega) > 4) {
        ball.vy -= FLIPPER.tipBoost * c.t * 0.45;
        ball.vx += f.side * 90 * c.t;
        if (flipEvents === 0) events |= EVENT_FLIP;
      }
    }
    return events;
  }

  function collideSlings() {
    let events = 0;
    for (const s of table.slings) {
      const p = s.points;
      for (let e = 0; e < 2; e += 1) {
        const c = closestOnSegment(ball.x, ball.y, p[e][0], p[e][1], p[e + 1][0], p[e + 1][1]);
        const dx = ball.x - c.x;
        const dy = ball.y - c.y;
        const rr = BALL.radius + 2;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        ball.x = c.x + nx * rr;
        ball.y = c.y + ny * rr;
        // Only a real hit counts: the ball must be moving into the face, and
        // the sling must be off cooldown — a ball resting on it must not farm.
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn > -50 || s.cool > 0) return events;
        s.cool = 0.25;
        s.lit = 1;
        ball.vx += -s.side * SLING.kickX * 0.9 + nx * 60;
        ball.vy += SLING.kickY + ny * 60;
        events |= EVENT_SLING;
        return events; // one sling hit per step is enough
      }
    }
    return events;
  }

  function checkLanes(prevX, prevY) {
    let events = 0;
    for (let i = 0; i < table.lanes.length; i += 1) {
      const lane = table.lanes[i];
      const inside =
        ball.x >= lane.x && ball.x <= lane.x + lane.width && ball.y >= lane.y && ball.y <= lane.y + lane.height;
      const wasInside =
        prevX >= lane.x && prevX <= lane.x + lane.width && prevY >= lane.y && prevY <= lane.y + lane.height;
      if (inside && !wasInside && !lane.lit) {
        lane.lit = true;
        lastLaneKey = i;
        events |= EVENT_LANE;
      }
    }
    return events;
  }

  function checkRamps() {
    if (ride) return 0;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 380) return 0;
    for (const ramp of table.ramps) {
      const dx = ball.x - ramp.mouth.x;
      const dy = ball.y - ramp.mouth.y;
      if (dx * dx + dy * dy > ramp.mouth.r * ramp.mouth.r) continue;
      const toward = ramp.name === 'left' ? ball.vy < -120 : ball.vy < -120;
      if (!toward) continue;
      ride = { kind: 'ramp', t: 0, duration: 0.75, arc: ramp.arc, exit: ramp.exit, ramp };
      return EVENT_RAMP;
    }
    return 0;
  }

  function stepRide(dt, hit) {
    ride.t += dt;
    const u = Math.min(1, ride.t / ride.duration);
    const p = arcPoint(ride.arc, u);
    ball.x = p.x;
    ball.y = p.y;
    ball.vx = 0;
    ball.vy = 0;
    let events = 0;
    // The orbit rail runs above the playfield: the ball rides over the lanes
    // without lighting them (it is on the rail, not rolling through the lanes).
    if (u >= 1) {
      const exit = ride.exit;
      ball.vx = exit.vx;
      ball.vy = exit.vy;
      const wasRamp = ride.kind === 'ramp';
      ride = null;
      return events | (wasRamp ? EVENT_RAMP : EVENT_ORBIT);
    }
    return events;
  }

  /**
   * One fixed step. `input` is { left, right, launchHeld, launchReleased, power }.
   * Returns bit flags of what happened; `hit` names the bumper/target/lane/sling hit.
   */
  function step(dt, input, hit) {
    let events = 0;
    flipEvents = 0;

    // Cooldowns decay.
    for (const b of table.bumpers) b.cool = Math.max(0, b.cool - dt);
    for (const t of table.targets) t.cool = Math.max(0, t.cool - dt);
    for (const s of table.slings) s.cool = Math.max(0, s.cool - dt);

    // flippers follow input (target angles set here, swung in collideFlippers)
    table.flippers[0].target = input.left ? FLIPPER.leftUp : FLIPPER.leftRest;
    table.flippers[1].target = input.right ? FLIPPER.rightUp : FLIPPER.rightRest;
    table.flippers[0].pressed = input.left;
    table.flippers[1].pressed = input.right;

    // plunger: hold Space to charge while the ball sits in the lane
    const inLaneZone = ball.x > 1200 && ball.y > 600;
    if (inLaneZone && ride === null) {
      plunger.inLane = true;
      // Only charge when the ball is resting (or falling back), never while it is
      // still rising from a launch — otherwise the ball snaps back down.
      if (input.launchHeld && ball.vy > -100) {
        plunger.charging = true;
        plunger.power = Math.min(1, plunger.power + dt / 1.1);
        ball.x = PLUNGER.x;
        ball.y = 690;
        ball.vx = 0;
        ball.vy = 0;
        return 0;
      }
      if (input.launchReleased && plunger.charging) {
        const power = plunger.power;
        plunger.charging = false;
        plunger.power = 0;
        plunger.inLane = false;
        ball.vy = -(PLUNGER.minPower + power * (PLUNGER.maxPower - PLUNGER.minPower));
        ball.vx = 0;
        hit.power = power;
        return EVENT_LAUNCH;
      }
    } else {
      plunger.inLane = false;
      plunger.charging = false;
      plunger.power = 0;
    }

    if (ride) {
      events |= stepRide(dt, hit);
      return events;
    }

    const prevX = ball.x;
    const prevY = ball.y;

    // Substep the free-ball integration: at 120 Hz a ball at max speed
    // (1400 px/s) moves ~12 px per step — more than its 9 px radius — so it
    // can jump clean through a wall in one step and tunnel to the drain.
    // Two half-steps keep the move under 6 px, inside the radius.
    const sub = 2;
    const sdt = dt / sub;
    for (let k = 0; k < sub; k += 1) {
      ball.vy += BALL.gravity * sdt;
      ball.x += ball.vx * sdt;
      ball.y += ball.vy * sdt;
      clampSpeed(ball);

      // launch orbit: a ball rising in the lane past y 330 rides the top rail
      if (ball.x > 1200 && ball.y <= 330 && ball.vy < 0) {
        ride = { kind: 'orbit', t: 0, duration: 0.9, arc: table.orbit.arc, exit: table.orbit.exit, ramp: null };
        ball.x = 1228;
        ball.y = 330;
        return events;
      }

      events |= collideWalls();
      events |= collideCircles(table.bumpers, BALL.radius, 0.4, (i, nx, ny, vn) => {
        // A resting ball must not farm: only a real approach counts, and each
        // bumper needs 0.12 s between hits.
        if (vn > -50 || table.bumpers[i].cool > 0) return 0;
        table.bumpers[i].cool = 0.12;
        ball.vx += nx * BUMPER.kick * 0.55;
        ball.vy += ny * BUMPER.kick * 0.55;
        table.bumpers[i].lit = 1;
        hit.bumper = i;
        return EVENT_BUMPER;
      });
      events |= collideCircles(table.targets, BALL.radius, 0.5, (i, nx, ny, vn) => {
        if (vn > -50 || table.targets[i].cool > 0) return 0;
        table.targets[i].cool = 0.2;
        table.targets[i].lit = 1;
        hit.target = i;
        return EVENT_TARGET;
      });
      events |= collideSlings();
      events |= collideFlippers(sdt);
      if (ball.y > 706) break;
    }

    if (ball.y > 706) {
      events |= EVENT_DRAIN;
    } else {
      events |= checkLanes(prevX, prevY);
      events |= checkRamps();
    }
    return events;
  }

  return {
    ball,
    plunger,
    get ride() {
      return ride;
    },
    get lastLane() {
      return lastLaneKey;
    },
    resetBallToLane,
    step,
  };
}
