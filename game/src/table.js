// The table's geometry: every wall, bumper, target, lane, ramp and slingshot, as
// plain data. physics.js collides with it, render.js draws it. Nothing here draws
// or moves; the numbers are the table.

import { BUMPER, LANE } from './config.js';

/** A wall segment the ball bounces off: {x1, y1, x2, y2, rest}. */
function wall(x1, y1, x2, y2, rest) {
  return { x1, y1, x2, y2, rest: rest ?? 0.35 };
}

export function buildTable() {
  // ---- outer walls (playfield x 24..1256, y 64..712) ----
  const walls = [
    wall(24, 64, 24, 580), // left wall
    wall(24, 64, 1200, 64), // top wall (under the HUD strip)
    wall(1200, 64, 1256, 64), // lane roof (safety net; the orbit ride triggers first)
    wall(1200, 64, 1200, 580), // plunger-lane divider
    // bottom guides funnel the ball onto the flippers: each ends at its
    // flipper's pivot, so the ball drops into the cradle instead of rolling
    // off the tip into the drain
    wall(24, 580, 520, 640),
    wall(1200, 580, 760, 640),
    // the plunger lane's outer wall (right edge)
    wall(1256, 64, 1256, 700),
    // the lane floor the ball rests on before launch
    wall(1200, 700, 1256, 700),
  ];

  // ---- rollover lanes B-L-O-R-A: five gaps under the top wall ----
  // Dividers hang from the top wall; the ball drops through a gap and lights a letter.
  const lanes = [];
  const laneCenters = [330, 420, 510, 600, 690];
  const laneHalf = 34;
  for (let i = 0; i < laneCenters.length; i += 1) {
    const cx = laneCenters[i];
    lanes.push({
      letter: LANE.letters[i],
      x: cx - laneHalf,
      y: 64,
      width: laneHalf * 2,
      height: 92,
      cx,
      cy: 110,
      lit: false,
    });
  }
  // Divider posts between lanes (short walls from the top wall).
  for (let i = 0; i <= laneCenters.length; i += 1) {
    const x = i === 0 ? laneCenters[0] - laneHalf - 6 : laneCenters[i - 1] + laneHalf + 6;
    walls.push(wall(x, 64, x, 138, 0.3));
  }

  // ---- bumpers: three lit circles in a triangle, upper middle ----
  const bumpers = [
    { x: 430, y: 262, r: BUMPER.radius, lit: 0, cool: 0, color: '#d9382b' },
    { x: 620, y: 214, r: BUMPER.radius, lit: 0, cool: 0, color: '#f4731f' },
    { x: 810, y: 262, r: BUMPER.radius, lit: 0, cool: 0, color: '#f2b705' },
  ];

  // ---- standup targets: three diamonds on the left wall ----
  const targets = [
    { x: 52, y: 300, r: 17, lit: 0, cool: 0 },
    { x: 52, y: 362, r: 17, lit: 0, cool: 0 },
    { x: 52, y: 424, r: 17, lit: 0, cool: 0 },
  ];

  // ---- slingshots: triangles above the flippers, left and right ----
  // Each is two wall segments (the faces the ball hits) plus a face point for the kick.
  const slings = [
    {
      side: -1,
      points: [
        [300, 548],
        [428, 588],
        [300, 632],
      ],
      face: [364, 590],
      lit: 0,
      cool: 0,
    },
    {
      side: 1,
      points: [
        [980, 548],
        [852, 588],
        [980, 632],
      ],
      face: [916, 590],
      lit: 0,
      cool: 0,
    },
  ];
  // NOTE: the sling faces are NOT walls. collideSlings pushes the ball out and
  // kicks it; if they were walls too, the wall reflection would cancel the kick
  // every step and the ball would rest on the sling face, farming hits.

  // ---- ramps: scripted arc rides. The mouth is a circle the ball must enter
  // moving fast and upward; the arc is the path the ball rides, mouth to exit.
  // Mouths sit on the ball's real upward path (measured: the fast-upward
  // hotspot is x 500-700, y 400-600) so a good flip can feed a ramp.
  const ramps = [
    {
      name: 'left',
      mouth: { x: 560, y: 520, r: 45 },
      // arc control points: mouth, over the top, exit
      arc: [
        [560, 520],
        [480, 330],
        [380, 210],
        [300, 170],
        [280, 175],
      ],
      exit: { x: 280, y: 175, vx: -420, vy: 60 },
      lit: 0,
    },
    {
      name: 'right',
      mouth: { x: 720, y: 520, r: 45 },
      arc: [
        [720, 520],
        [800, 330],
        [900, 210],
        [980, 170],
        [1000, 175],
      ],
      exit: { x: 1000, y: 175, vx: 420, vy: 60 },
      lit: 0,
    },
  ];

  // ---- orbit: the launch path. The ball rides the top rail from the plunger
  // lane across to the left side, then drops into play. The arc starts where the
  // launch trigger fires (y 330 in the lane). ----
  const orbit = {
    arc: [
      [1228, 330],
      [1228, 180],
      [1150, 96],
      [980, 82],
      [760, 82],
      [540, 88],
      [360, 110],
      [280, 150],
    ],
    exit: { x: 280, y: 150, vx: -260, vy: 140 },
    seconds: 0.9,
  };

  // ---- flippers: pivots and rest angles live in config; the table owns the state. ----
  const flippers = [
    { side: -1, px: 520, py: 640, angle: 0.49, target: 0.49, pressed: false },
    { side: 1, px: 760, py: 640, angle: 2.65, target: 2.65, pressed: false },
  ];

  return { walls, lanes, bumpers, targets, slings, ramps, orbit, flippers };
}
