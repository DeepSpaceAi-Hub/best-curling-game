// Stone physics: sliding with Coulomb friction, spin-driven curl,
// elastic stone collisions and sweeping. Pure functions over stone objects
// { x, y, vx, vy, spin, team, moving, crossedHog, touched }.

import { SHEET, PHYSICS } from "./config.js";

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0,
    moving: false, crossedHog: false, touched: false, removed: false,
    angle: Math.random() * Math.PI * 2, // handle orientation, purely visual
    trail: [],
  };
}

export function launchStone(stone, angle, power, spin) {
  stone.vx = Math.sin(angle) * power;
  stone.vy = -Math.cos(angle) * power;
  stone.spin = spin; // -1 left curl, 0 straight, +1 right curl
  stone.moving = true;
  stone.touched = false;
  stone.crossedHog = false;
}

// Advance every moving stone by dt seconds. `sweeping` is true while the
// player (or AI) sweeps the running stone: friction drops and curl fades,
// so the stone travels farther and straighter, as on real ice.
export function stepPhysics(stones, dt, sweeping, activeStone) {
  for (const s of stones) {
    if (!s.moving || s.removed) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < PHYSICS.stopSpeed) { s.moving = false; s.vx = s.vy = 0; continue; }

    const isSwept = sweeping && s === activeStone;
    const friction = isSwept ? PHYSICS.sweptFriction : PHYSICS.friction;

    // Curl: a spinning stone drifts sideways, more as it slows down.
    // Lateral acceleration is perpendicular to travel, signed by spin.
    const curlScale = PHYSICS.curlAccel * (isSwept ? PHYSICS.sweptCurlFactor : 1);
    const slowBoost = 1 + 90 / (speed + 60); // curl bites late in the shot
    const px = -s.vy / speed, py = s.vx / speed; // perpendicular unit vector
    s.vx += px * s.spin * curlScale * slowBoost * dt;
    s.vy += py * s.spin * curlScale * slowBoost * dt;

    // Coulomb friction: constant deceleration opposite the velocity.
    const decel = Math.min(speed, friction * dt);
    s.vx -= (s.vx / speed) * decel;
    s.vy -= (s.vy / speed) * decel;

    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    if (s.y < SHEET.hogY) s.crossedHog = true;

    // Record a fading brush/ice trail behind the running stone.
    s.trail.push({ x: s.x, y: s.y, swept: isSwept, life: 1 });
    if (s.trail.length > 220) s.trail.shift();
  }
  resolveCollisions(stones);
  for (const s of stones) {
    for (const p of s.trail) p.life -= dt * 0.35;
    s.trail = s.trail.filter((p) => p.life > 0);
  }
}

// Equal-mass elastic collisions: exchange the velocity component along the
// line of centres, scaled by restitution. A struck stone keeps a little of
// the shooter's spin, which is why take-outs roll sideways after contact.
function resolveCollisions(stones) {
  const r = SHEET.stoneRadius;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= r * 2) continue;
      const nx = dx / dist, ny = dy / dist;
      // Separate overlapping stones so they never stick together.
      const overlap = (r * 2 - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue; // already moving apart
      const impulse = rel * PHYSICS.restitution;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = b.moving = true;
      a.touched = b.touched = true;
      b.spin = a.spin * 0.35;
      a.spin *= 0.55;
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.removed);
}

// After all stones rest: remove stones out of play. A stone that never
// crossed the hog line and touched nothing is a hog-line violation.
export function settleStones(stones) {
  const removed = [];
  for (const s of stones) {
    if (s.removed) continue;
    const outSide = s.x < SHEET.iceLeft + 4 || s.x > SHEET.iceRight - 4;
    const outBack = s.y < SHEET.backY - SHEET.stoneRadius;
    const hogViolation = !s.crossedHog && !s.touched && s.y > SHEET.hogY;
    if (outSide || outBack || hogViolation) {
      s.removed = true;
      removed.push({ stone: s, reason: hogViolation ? "hog" : "out" });
    }
  }
  return removed;
}
