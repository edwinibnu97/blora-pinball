// Keyboard and pointer input. Held keys flip the flippers; Space held charges the
// plunger and released launches; one-shot presses (start, pause, nudge) are queued
// as flags and taken once by the loop, so a press between two frames is never lost
// and never counted twice. Pointer: left half = left flipper, right half = right
// flipper; a tap on a panel screen confirms.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const LEFT = new Set(['KeyZ', 'ArrowLeft']);
const RIGHT = new Set(['KeyM', 'Slash', 'ArrowRight']);
const LAUNCH = new Set(['Space']);
const NUDGE_LEFT = new Set(['KeyA']);
const NUDGE_RIGHT = new Set(['KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let left = false;
  let right = false;
  let launchHeld = false;
  let actions = 0;
  let nudgeLeft = false;
  let nudgeRight = false;
  let launchReleased = false;
  let pointerLeft = false;
  let pointerRight = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (LAUNCH.has(event.code)) {
      if (!event.repeat) {
        launchHeld = true;
        actions |= ACTION_CONFIRM;
      }
    } else if (NUDGE_LEFT.has(event.code)) {
      if (!event.repeat) nudgeLeft = true;
    } else if (NUDGE_RIGHT.has(event.code)) {
      if (!event.repeat) nudgeRight = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (LAUNCH.has(event.code)) {
      launchHeld = false;
      launchReleased = true;
    }
  });
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    launchHeld = false;
    pointerLeft = false;
    pointerRight = false;
  });

  // Pointer: pressing the left or right half of the table flips that flipper.
  // A short tap (down+up fast) on a panel screen also confirms.
  let downAt = 0;
  let downX = 0;
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    downX = event.clientX - rect.left;
    downAt = performance.now();
    if (downX < rect.width / 2) pointerLeft = true;
    else pointerRight = true;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointerup', () => {
    pointerLeft = false;
    pointerRight = false;
  });
  target.addEventListener('pointercancel', () => {
    pointerLeft = false;
    pointerRight = false;
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    left() {
      return left || pointerLeft;
    },
    right() {
      return right || pointerRight;
    },
    launchHeld() {
      return launchHeld;
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeNudges() {
      const taken = { left: nudgeLeft, right: nudgeRight };
      nudgeLeft = false;
      nudgeRight = false;
      return taken;
    },
    takeLaunchReleased() {
      const taken = launchReleased;
      launchReleased = false;
      return taken;
    },
    get tapX() {
      return downX;
    },
    get tapMs() {
      return downAt;
    },
  };
}
