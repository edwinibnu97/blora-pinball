// Juice: pooled particles, floating score popups, shockwave rings and screen
// shake. One pool, allocated once; nothing here allocates while the game runs.

export function createParticles(random) {
  const parts = [];
  for (let i = 0; i < 240; i += 1) {
    parts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#fff' });
  }
  const popups = [];
  for (let i = 0; i < 24; i += 1) {
    popups.push({ active: false, x: 0, y: 0, life: 0, max: 1, text: '', color: '#fff', size: 22 });
  }
  const rings = [];
  for (let i = 0; i < 12; i += 1) {
    rings.push({ active: false, x: 0, y: 0, r: 0, maxR: 60, life: 0, max: 1, color: '#fff' });
  }
  const trail = [];
  for (let i = 0; i < 14; i += 1) trail.push({ x: 0, y: 0 });
  let trailHead = 0;
  let shake = 0;
  let frame = 0;

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function burst(x, y, color, count, speed, size) {
    for (let n = 0; n < count; n += 1) {
      const p = free(parts);
      if (!p) return;
      const a = random() * Math.PI * 2;
      const s = speed * (0.35 + random() * 0.85);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * s;
      p.vy = Math.sin(a) * s - speed * 0.25;
      p.max = 0.45 + random() * 0.4;
      p.life = p.max;
      p.size = (size || 3) * (0.6 + random() * 0.8);
      p.color = color;
    }
  }

  function popup(x, y, text, color, size) {
    const p = free(popups);
    if (!p) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.max = 1.1;
    p.life = p.max;
    p.text = text;
    p.color = color || '#f2b705';
    p.size = size || 22;
  }

  function ring(x, y, color, maxR) {
    const r = free(rings);
    if (!r) return;
    r.active = true;
    r.x = x;
    r.y = y;
    r.r = 6;
    r.maxR = maxR || 70;
    r.max = 0.4;
    r.life = r.max;
    r.color = color;
  }

  function step(dt) {
    frame += 1;
    for (const p of parts) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += 500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (const p of popups) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.y -= 42 * dt;
    }
    for (const r of rings) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        continue;
      }
      const u = 1 - r.life / r.max;
      r.r = 6 + (r.maxR - 6) * u;
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 26);
  }

  function addShake(amount) {
    shake = Math.min(14, shake + amount);
  }

  function pushTrail(x, y) {
    trail[trailHead].x = x;
    trail[trailHead].y = y;
    trailHead = (trailHead + 1) % trail.length;
  }

  /** Deterministic shake offset (sine of the frame counter, never Math.random). */
  function shakeOffset() {
    if (shake <= 0.1) return { x: 0, y: 0 };
    return {
      x: Math.sin(frame * 1.7) * shake * 0.6,
      y: Math.cos(frame * 2.3) * shake * 0.6,
    };
  }

  return {
    parts,
    popups,
    rings,
    trail,
    get shake() {
      return shake;
    },
    burst,
    popup,
    ring,
    step,
    addShake,
    pushTrail,
    shakeOffset,
  };
}
