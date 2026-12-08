// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Layers, back to
// front: arena backdrop, cabinet, batik playfield, rails and targets, ball and
// particles, HUD, panels, vignette. One line thickness for walls (3), one for
// details (2). The batik pattern is painted once onto an offscreen canvas.

import { BALL, FIELD, FONT, LINE, PALETTE, PLUNGER } from './config.js';
import { FLIPPER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmt(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // ---- batik playfield, painted once ----
  const batik = document.createElement('canvas');
  batik.width = FIELD.width;
  batik.height = FIELD.height;
  (function paintBatik() {
    const c = batik.getContext('2d');
    c.fillStyle = PALETTE.playfield;
    c.fillRect(0, 0, FIELD.width, FIELD.height);
    // soft centre light
    const g = c.createRadialGradient(640, 380, 60, 640, 380, 700);
    g.addColorStop(0, 'rgba(255,250,230,0.55)');
    g.addColorStop(1, 'rgba(232,211,164,0.0)');
    c.fillStyle = g;
    c.fillRect(0, 0, FIELD.width, FIELD.height);
    // parang: diagonal sine waves
    c.strokeStyle = PALETTE.batikLine;
    c.globalAlpha = 0.16;
    c.lineWidth = LINE.detail;
    for (let row = -6; row < 14; row += 1) {
      c.beginPath();
      for (let x = 0; x <= FIELD.width; x += 16) {
        const y = 64 + row * 52 + Math.sin((x + row * 40) / 90) * 14 + x * 0.12;
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    // kawung: four-petal flowers on a grid, faint
    c.globalAlpha = 0.1;
    c.fillStyle = PALETTE.batikDeep;
    for (let gx = 90; gx < FIELD.width; gx += 150) {
      for (let gy = 150; gy < FIELD.height; gy += 150) {
        for (let p = 0; p < 4; p += 1) {
          const a = (p * Math.PI) / 2;
          c.beginPath();
          c.ellipse(gx + Math.cos(a) * 13, gy + Math.sin(a) * 13, 12, 7, a, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    c.globalAlpha = 1;
    // centre medallion, very faint
    c.globalAlpha = 0.07;
    c.strokeStyle = PALETTE.batikDeep;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(640, 400, 120, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(640, 400, 96, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 1;
  })();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function line(x1, y1, x2, y2, color, width) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function drawBackdrop() {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.backdrop);
    g.addColorStop(1, PALETTE.backdropDeep);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // spotlights from the top corners
    context.globalAlpha = 0.1;
    context.fillStyle = '#f2b705';
    context.beginPath();
    context.moveTo(120, 0);
    context.lineTo(420, 0);
    context.lineTo(760, 720);
    context.lineTo(380, 720);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(1160, 0);
    context.lineTo(860, 0);
    context.lineTo(520, 720);
    context.lineTo(900, 720);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
    // cabinet frame
    context.fillStyle = PALETTE.cabinet;
    context.fillRect(0, 0, FIELD.width, 10);
    context.fillRect(0, FIELD.height - 10, FIELD.width, 10);
    context.fillRect(0, 0, 10, FIELD.height);
    context.fillRect(FIELD.width - 10, 0, 10, FIELD.height);
    line(10, 10, FIELD.width - 10, 10, PALETTE.goldTrim, 2);
    line(10, FIELD.height - 10, FIELD.width - 10, FIELD.height - 10, PALETTE.goldTrim, 2);
  }

  function drawRails(world) {
    const { table } = world;
    // playfield
    context.drawImage(batik, 0, 0);
    // orbit rail (top): dashed teal arc the launched ball rides
    context.strokeStyle = PALETTE.ramp;
    context.globalAlpha = 0.55;
    context.lineWidth = 5;
    context.setLineDash([14, 10]);
    context.beginPath();
    const arc = table.orbit.arc;
    context.moveTo(arc[0][0], arc[0][1]);
    for (let i = 1; i < arc.length; i += 1) context.lineTo(arc[i][0], arc[i][1]);
    context.stroke();
    context.setLineDash([]);
    context.globalAlpha = 1;
    // ramps: teal rails with arrowheads
    for (const ramp of table.ramps) {
      context.strokeStyle = PALETTE.ramp;
      context.lineWidth = 6;
      context.globalAlpha = 0.75 + ramp.lit * 0.25;
      context.beginPath();
      const a = ramp.arc;
      context.moveTo(a[0][0], a[0][1]);
      for (let i = 1; i < a.length; i += 1) context.lineTo(a[i][0], a[i][1]);
      context.stroke();
      context.globalAlpha = 1;
      // mouth ring
      context.strokeStyle = PALETTE.ramp;
      context.lineWidth = LINE.detail;
      context.beginPath();
      context.arc(ramp.mouth.x, ramp.mouth.y, ramp.mouth.r, 0, Math.PI * 2);
      context.stroke();
      text('RAMP', ramp.mouth.x, ramp.mouth.y + 52, 15, PALETTE.ramp, 'center', 'bold');
    }
    // walls
    for (const w of table.walls) {
      line(w.x1, w.y1, w.x2, w.y2, PALETTE.wall, LINE.wall);
      line(w.x1, w.y1, w.x2, w.y2, PALETTE.rail, 1);
    }
    // drain pit between the flippers
    context.fillStyle = '#0a0618';
    context.beginPath();
    context.roundRect(380, 692, 520, 20, 6);
    context.fill();
    context.fillStyle = PALETTE.danger;
    context.beginPath();
    context.moveTo(600, 694);
    context.lineTo(614, 708);
    context.lineTo(628, 694);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(652, 694);
    context.lineTo(666, 708);
    context.lineTo(680, 694);
    context.closePath();
    context.fill();
    // plunger lane: darker channel + tick marks
    context.fillStyle = 'rgba(36,26,18,0.25)';
    context.fillRect(1202, 66, 52, 634);
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 1;
    for (let y = 120; y <= 640; y += 52) {
      context.beginPath();
      context.moveTo(1206, y);
      context.lineTo(1218, y);
      context.stroke();
    }
    text('LAUNCH', 1228, 120, 13, PALETTE.muted, 'center', 'bold');
  }

  function drawLanes(world) {
    for (const lane of world.table.lanes) {
      context.beginPath();
      context.arc(lane.cx, lane.cy, 26, 0, Math.PI * 2);
      context.fillStyle = lane.lit ? PALETTE.laneLit : 'rgba(138,122,90,0.25)';
      context.fill();
      context.lineWidth = LINE.detail;
      context.strokeStyle = lane.lit ? '#fff3c4' : PALETTE.laneDim;
      context.stroke();
      text(lane.letter, lane.cx, lane.cy + 9, 26, lane.lit ? '#241a12' : '#e8dcc0', 'center', 'bold');
      if (lane.lit) {
        context.globalAlpha = 0.35;
        context.beginPath();
        context.arc(lane.cx, lane.cy, 34, 0, Math.PI * 2);
        context.fillStyle = PALETTE.laneLit;
        context.fill();
        context.globalAlpha = 1;
      }
    }
    text('SPELL  BLORA  FOR  x2  MULTIPLIER', 510, 168, 14, PALETTE.muted, 'center', 'bold');
  }

  function drawBumpers(world) {
    for (const b of world.table.bumpers) {
      if (b.lit > 0) {
        context.globalAlpha = 0.3 * b.lit;
        context.beginPath();
        context.arc(b.x, b.y, b.r + 14, 0, Math.PI * 2);
        context.fillStyle = b.color;
        context.fill();
        context.globalAlpha = 1;
      }
      const g = context.createRadialGradient(b.x - 10, b.y - 12, 4, b.x, b.y, b.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, b.color);
      g.addColorStop(1, '#7a1d12');
      context.beginPath();
      context.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      context.fillStyle = g;
      context.fill();
      context.lineWidth = LINE.detail;
      context.strokeStyle = '#241a12';
      context.stroke();
      context.beginPath();
      context.arc(b.x, b.y, b.r * 0.42, 0, Math.PI * 2);
      context.fillStyle = 'rgba(255,255,255,0.85)';
      context.fill();
      text('+100', b.x, b.y + b.r + 18, 13, PALETTE.dark, 'center', 'bold');
    }
  }

  function drawTargets(world) {
    for (const t of world.table.targets) {
      context.save();
      context.translate(t.x, t.y);
      context.rotate(Math.PI / 4);
      const s = t.r;
      context.beginPath();
      context.rect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
      context.fillStyle = t.lit ? PALETTE.laneLit : PALETTE.target;
      context.fill();
      context.lineWidth = LINE.detail;
      context.strokeStyle = '#241a12';
      context.stroke();
      context.restore();
      if (t.lit) {
        context.globalAlpha = 0.3;
        context.beginPath();
        context.arc(t.x, t.y, t.r + 10, 0, Math.PI * 2);
        context.fillStyle = PALETTE.laneLit;
        context.fill();
        context.globalAlpha = 1;
      }
    }
    text('BATIK', 52, 480, 13, PALETTE.dark, 'center', 'bold');
  }

  function drawSlings(world) {
    for (const s of world.table.slings) {
      const p = s.points;
      context.beginPath();
      context.moveTo(p[0][0], p[0][1]);
      context.lineTo(p[1][0], p[1][1]);
      context.lineTo(p[2][0], p[2][1]);
      context.closePath();
      context.fillStyle = PALETTE.sling;
      context.fill();
      context.lineWidth = LINE.detail;
      context.strokeStyle = '#0b3d39';
      context.stroke();
      context.fillStyle = '#e8f5f3';
      context.beginPath();
      context.arc(s.face[0], s.face[1], 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFlippers(world) {
    for (const f of world.table.flippers) {
      const tipX = f.px + Math.cos(f.angle) * FLIPPER.length;
      const tipY = f.py + Math.sin(f.angle) * FLIPPER.length;
      context.lineCap = 'round';
      line(f.px, f.py, tipX, tipY, '#241a12', FLIPPER.radius * 2 + 4);
      line(f.px, f.py, tipX, tipY, PALETTE.flipper, FLIPPER.radius * 2);
      context.beginPath();
      context.arc(f.px, f.py, 9, 0, Math.PI * 2);
      context.fillStyle = '#241a12';
      context.fill();
      context.beginPath();
      context.arc(f.px, f.py, 4, 0, Math.PI * 2);
      context.fillStyle = PALETTE.flipper;
      context.fill();
      context.lineCap = 'butt';
    }
  }

  function drawBall(world) {
    const { particles, physics } = world;
    const ball = physics.ball;
    // trail: oldest first, fading
    const tr = particles.trail;
    for (let i = 0; i < tr.length; i += 1) {
      const p = tr[i];
      if (p.x === 0 && p.y === 0) continue;
      const a = (i / tr.length) * 0.35;
      context.globalAlpha = a;
      context.beginPath();
      context.arc(p.x, p.y, BALL.radius * (0.4 + (i / tr.length) * 0.5), 0, Math.PI * 2);
      context.fillStyle = PALETTE.ball;
      context.fill();
    }
    context.globalAlpha = 1;
    const g = context.createRadialGradient(ball.x - 3, ball.y - 4, 1, ball.x, ball.y, BALL.radius + 2);
    g.addColorStop(0, PALETTE.ballHi);
    g.addColorStop(0.5, PALETTE.ball);
    g.addColorStop(1, '#c47f00');
    context.beginPath();
    context.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    context.fillStyle = g;
    context.fill();
    context.lineWidth = LINE.detail;
    context.strokeStyle = '#241a12';
    context.stroke();
  }

  function drawParticles(world) {
    const { particles } = world;
    for (const p of particles.parts) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    for (const r of particles.rings) {
      if (!r.active) continue;
      context.globalAlpha = Math.max(0, r.life / r.max) * 0.8;
      context.strokeStyle = r.color;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      context.stroke();
    }
    for (const p of particles.popups) {
      if (!p.active) continue;
      context.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
      context.font = `bold ${p.size}px ${FONT}`;
      context.textAlign = 'center';
      context.lineWidth = 4;
      context.strokeStyle = 'rgba(20,12,6,0.85)';
      context.strokeText(p.text, p.x, p.y);
      context.fillStyle = p.color;
      context.fillText(p.text, p.x, p.y);
    }
    context.globalAlpha = 1;
  }

  function drawPlungerMeter(world) {
    const { physics } = world;
    if (!physics.plunger.charging && physics.plunger.power <= 0) return;
    const p = physics.plunger.power;
    const x = 1212;
    const y0 = 640;
    const h = 420;
    context.fillStyle = 'rgba(20,12,6,0.6)';
    context.fillRect(x, y0 - h, 32, h);
    // skill zone (gold band)
    context.fillStyle = 'rgba(15,118,110,0.8)';
    context.fillRect(x, y0 - h * PLUNGER.skillHigh, 32, h * (PLUNGER.skillHigh - PLUNGER.skillLow));
    const gh = context.createLinearGradient(0, y0, 0, y0 - h);
    gh.addColorStop(0, '#f2b705');
    gh.addColorStop(1, '#e5484d');
    context.fillStyle = gh;
    context.fillRect(x, y0 - h * p, 32, h * p);
    context.lineWidth = LINE.detail;
    context.strokeStyle = '#f7f1de';
    context.strokeRect(x, y0 - h, 32, h);
    text('POWER', 1228, y0 - h - 12, 14, '#f7f1de', 'center', 'bold');
  }

  function drawHud(world, best) {
    const s = world.state;
    // backbox bar
    context.fillStyle = PALETTE.hudBar;
    context.fillRect(10, 10, FIELD.width - 20, 54);
    line(10, 64, FIELD.width - 10, 64, PALETTE.hudLine, 2);
    text('BLORA PINBALL', 28, 46, 24, PALETTE.goldTrim, 'left', 'bold');
    text('BATIK TABLE', 28, 58, 11, PALETTE.muted, 'left', 'bold');
    // score, big in the middle
    text('SCORE', 640, 30, 14, PALETTE.muted, 'center', 'bold');
    text(fmt(s.score), 640, 58, 34, PALETTE.text, 'center', 'bold');
    // right: balls, best, multiplier
    text('BEST ' + fmt(Math.max(best, s.score)), 1252, 30, 14, PALETTE.muted, 'right', 'bold');
    let balls = '';
    for (let i = 0; i < 3; i += 1) balls += i < s.ballsLeft ? '● ' : '○ ';
    text('BALL ' + balls, 1252, 52, 16, PALETTE.text, 'right', 'bold');
    if (s.multiplier > 1) {
      context.fillStyle = PALETTE.goldTrim;
      context.beginPath();
      context.roundRect(880, 20, 64, 34, 8);
      context.fill();
      text('x' + s.multiplier, 912, 45, 24, '#241a12', 'center', 'bold');
    }
    if (s.combo >= 2) {
      text(`COMBO x${s.combo}`, 400, 46, 20, '#ffb703', 'center', 'bold');
    }
  }

  function drawPanel(title, lines, prompt) {
    context.fillStyle = 'rgba(13,9,32,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 640;
    const height = 150 + lines.length * 36;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.fill();
    context.lineWidth = 3;
    context.strokeStyle = PALETTE.goldTrim;
    context.stroke();
    text(title, FIELD.width / 2, y + 74, 52, PALETTE.text, 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * 36, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 26, 22, PALETTE.goldTrim, 'center', 'bold');
  }

  /** Paint one frame: backdrop, table, ball, particles, HUD, then a panel for the screen. */
  function draw(world, screen, best) {
    const shake = world.particles.shakeOffset();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdropDeep;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shake.x * view.scale, view.y + shake.y * view.scale);
    drawBackdrop();
    drawRails(world);
    drawLanes(world);
    drawBumpers(world);
    drawTargets(world);
    drawSlings(world);
    drawFlippers(world);
    drawBall(world);
    drawParticles(world);
    drawPlungerMeter(world);
    drawHud(world, best);
    if (screen === SCREEN_TITLE) {
      drawPanel('BLORA PINBALL', ['A batik pinball table from Blora, Central Java.', 'Z / ← left flipper · M / → right flipper · hold SPACE to launch', 'Light B-L-O-R-A for x2 multiplier · ramps pay 250 · 3 balls'], 'Press SPACE or click to play');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The ball waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const s = world.state;
      drawPanel('GAME OVER', [`Final score ${fmt(s.score)}`, `Best ${fmt(Math.max(best, s.score))}`, s.score >= Math.max(best, s.score) && s.score > 0 ? 'New best!' : ''], 'Press SPACE to play again');
    }
    // vignette
    context.setTransform(1, 0, 0, 1, 0, 0);
    const vg = context.createRadialGradient(
      canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.42,
      canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) * 0.75,
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    context.fillStyle = vg;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
