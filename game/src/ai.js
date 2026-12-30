// AI opponent: reads the house and picks a shot the way a skip would —
// draw behind a guard, take out the shot stone, freeze to it, or guard
// its own counter. Aim error shrinks with the difficulty setting.

import { SHEET, PHYSICS, speedForDistance, clamp } from "./config.js";
import { currentShot, houseStones } from "./rules.js";

// Choose a target point and shot type for the AI's next stone.
export function planAiShot(stones, stonesLeft, hasHammer) {
  const shot = currentShot(stones);
  const inHouse = houseStones(stones);
  const aiBest = inHouse.find((s) => s.team === "ai");
  const youBest = inHouse.find((s) => s.team === "you");
  const guards = stones.filter(
    (s) => !s.removed && s.y < SHEET.hogY && s.y > SHEET.teeY + 40 && Math.abs(s.x - SHEET.centerX) < 120
  );

  // Losing the end with stones running out: take out the shot stone.
  if (shot.team === "you" && youBest && (stonesLeft <= 3 || shot.count >= 2)) {
    return { type: "takeout", target: { x: youBest.x, y: youBest.y }, note: "AI 选择击打你的得分壶！" };
  }
  // Winning with a guard in front: draw another one in behind it.
  if (shot.team === "ai" && guards.some((g) => g.team === "ai")) {
    return { type: "draw", target: { x: SHEET.centerX + rand(-36, 36), y: SHEET.teeY + rand(-8, 42) }, note: "AI 试图在大本营再藏一只壶。" };
  }
  // Winning without cover: put up a guard.
  if (shot.team === "ai" && aiBest && stonesLeft > 2) {
    return { type: "guard", target: { x: aiBest.x + rand(-14, 14), y: SHEET.teeY + 205 }, note: "AI 放了一只守卫壶保护得分。" };
  }
  // Behind but a take-out is risky: freeze onto the shot stone.
  if (shot.team === "you" && youBest && Math.random() < 0.45) {
    return { type: "freeze", target: { x: youBest.x, y: youBest.y + SHEET.stoneRadius * 2 + 3 }, note: "AI 贴壶，紧贴你的得分壶。" };
  }
  // Default: draw to the button, using the hammer to score two if possible.
  const spread = hasHammer && stonesLeft === 1 ? 10 : 34;
  return {
    type: "draw",
    target: { x: SHEET.centerX + rand(-spread, spread), y: SHEET.teeY + rand(-16, 30) },
    note: hasHammer && stonesLeft === 1 ? "AI 后手最后一壶，瞄准圆心！" : "AI 投壶进营。",
  };
}

// Turn a plan into launch parameters, compensating for curl drift and
// adding human-like error. Take-outs get extra weight so the struck stone
// leaves the house; draws are pure stopping-distance weight.
export function aiLaunch(plan, difficulty) {
  const from = { x: SHEET.centerX, y: SHEET.hackY };
  const spin = plan.type === "takeout" ? 0 : (Math.random() < 0.5 ? -1 : 1);
  // Aim off-line by the expected curl so the stone bends back to target.
  const curlOffset = spin * 34;
  const aimX = plan.target.x - curlOffset;
  const angle = Math.atan2(aimX - from.x, from.y - plan.target.y);
  const dist = Math.hypot(plan.target.x - from.x, plan.target.y - from.y);
  let power = speedForDistance(dist);
  if (plan.type === "takeout") power *= 1.32;       // hit weight
  if (plan.type === "guard") power *= 0.995;
  if (plan.type === "freeze") power *= 1.01;
  const error = 1 / difficulty;
  return {
    angle: angle + gauss() * 0.011 * error,
    power: clamp(power * (1 + gauss() * 0.028 * error), PHYSICS.minPower, PHYSICS.maxPower),
    spin,
  };
}

function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
// Roughly normal noise from three uniforms.
function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }
