// Sheet geometry and physics constants for Curling Master.
// Coordinates are canvas pixels. The house (target rings) sits near the top,
// the delivery hack near the bottom, stones travel upward (-y).

export const SHEET = {
  width: 760,
  height: 820,
  iceLeft: 130,          // playable ice rectangle
  iceRight: 630,
  iceTop: 18,
  iceBottom: 802,
  centerX: 380,
  teeY: 196,             // house centre ("the button")
  houseRadius: 152,      // outer ring (12-foot ring, exaggerated for play)
  ringRadii: [152, 102, 52], // 12ft / 8ft / 4ft rings
  buttonRadius: 17,
  hogY: 468,             // far hog line: a stone must cross it to count
  backY: 30,             // back line behind the house
  hackY: 742,            // delivery point
  stoneRadius: 17,
};

// Friction is modelled as constant deceleration (Coulomb friction), which is
// how real curling ice behaves to a good approximation: stopping distance
// grows with the square of release speed, so weight control matters.
export const PHYSICS = {
  friction: 62,          // px/s^2 on unswept ice
  sweptFriction: 30,     // px/s^2 while sweeping: stone runs farther
  curlAccel: 9.5,        // lateral px/s^2 at full spin, scaled by speed
  sweptCurlFactor: 0.35, // sweeping also straightens the line
  restitution: 0.93,     // stone-to-stone collision elasticity
  stopSpeed: 4,          // below this a stone is considered at rest
  maxPower: 560,         // release speed at full weight (px/s)
  minPower: 150,
};

export const TEAMS = {
  you: { name: "你", label: "YOU", color: "#f5b301", dark: "#9a6f00", light: "#ffe98a" },
  ai: { name: "AI 对手", label: "AI", color: "#d92b2b", dark: "#7d1212", light: "#ffb3b3" },
};

// Speed needed to stop exactly at distance d under constant friction:
// v = sqrt(2 * a * d). Used by the weight meter and the AI.
export function speedForDistance(distance, friction = PHYSICS.friction) {
  return Math.sqrt(2 * friction * Math.max(0, distance));
}

export function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

export function distanceToTee(stone) {
  return Math.hypot(stone.x - SHEET.centerX, stone.y - SHEET.teeY);
}
