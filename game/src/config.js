// BLORA PINBALL — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 120 updates a second whatever the display's rate. */
export const STEP = 1 / 120;

export const BALL = { radius: 11, gravity: 1500, maxSpeed: 1400, rest: 0.35 };

export const FLIPPER = {
  length: 100,
  radius: 10,
  /** Rest angle (rad, canvas coords, y down) and swung angle, left flipper.
      Tips point INWARD toward the centre, so the drain gap is the small space
      between the two tips (~64 px), not the whole bottom. Left rest points
      down-right (0.49), up points up-right (-0.49). */
  leftRest: 0.49,
  leftUp: -0.49,
  /** Right flipper is the mirror: rest down-left (2.65), up up-left (3.63). */
  rightRest: 2.65,
  rightUp: 3.63,
  /** How fast a flipper snaps up, rad/s. */
  swingSpeed: 22,
  /** How fast it falls back, rad/s. */
  returnSpeed: 10,
  /** Extra kick the flipper gives the ball at the tip. */
  tipBoost: 340,
};

export const PLUNGER = {
  x: 1228,
  restY: 690,
  minPower: 520,
  maxPower: 1400,
  /** Power window that arms the skill shot (gold zone). */
  skillLow: 0.6,
  skillHigh: 0.9,
};

export const BUMPER = { radius: 34, kick: 430, points: 100 };

export const TARGET = { points: 50, allThreeBonus: 500 };

export const LANE = { letters: ['B', 'L', 'O', 'R', 'A'], points: 25, allBonus: 1000 };

export const RAMP = { points: 250, rideSeconds: 0.75 };

export const SLING = { points: 25, kickX: 190, kickY: -170 };

export const COMBO = { windowSeconds: 3, bonusAt: 3, bonusPoints: 150 };

export const BALLS = 3;

export const PALETTE = {
  backdrop: '#17112e',
  backdropDeep: '#0d0920',
  cabinet: '#2e1c10',
  cabinetEdge: '#5b3a24',
  goldTrim: '#f2b705',
  playfield: '#f0d9a0',
  playfieldShade: '#dec084',
  batikLine: '#c9a35f',
  batikDeep: '#8c5a2b',
  wall: '#3d2b1f',
  rail: '#7a5a34',
  text: '#f7f1de',
  muted: '#b8ab8a',
  dark: '#241a12',
  ball: '#ffb703',
  ballHi: '#fff3c4',
  flipper: '#f2b705',
  bumperRed: '#d9382b',
  bumperOrange: '#f4731f',
  bumperGold: '#f2b705',
  sling: '#0f766e',
  target: '#c0392b',
  laneLit: '#f2b705',
  laneDim: '#8a7a5a',
  ramp: '#0f766e',
  hudBar: '#1a1533',
  hudLine: '#f2b705',
  danger: '#e5484d',
  panel: '#241d33',
};

/** One pixel size and one line thickness for the whole game: walls 3, details 2. */
export const LINE = { wall: 3, detail: 2 };

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'blora-pinball.best';
