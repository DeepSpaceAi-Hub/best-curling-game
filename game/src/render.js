// Rendering: top-down ice sheet with pebble texture, house rings, glossy
// stones, brush trails, aim guide and sweeping broom. All drawn with canvas
// primitives — no images, no network.

import { SHEET, TEAMS } from "./config.js";

// Pre-rendered ice texture so the sheet has character without per-frame cost.
let iceTexture = null;
function buildIceTexture() {
  const c = document.createElement("canvas");
  c.width = SHEET.width; c.height = SHEET.height;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, SHEET.height);
  grad.addColorStop(0, "#eef7fe"); grad.addColorStop(0.5, "#dceefb"); grad.addColorStop(1, "#cfe6f7");
  g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
  // Pebbled ice: thousands of tiny frozen droplets catching the light.
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * c.width, y = Math.random() * c.height;
    g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.5)" : "rgba(150,195,230,0.35)";
    g.beginPath(); g.arc(x, y, Math.random() * 1.7 + 0.4, 0, Math.PI * 2); g.fill();
  }
  // Faint skate/scuff streaks along the sheet.
  g.strokeStyle = "rgba(160,200,235,0.18)"; g.lineWidth = 5;
  for (let i = 0; i < 26; i++) {
    const x = SHEET.iceLeft + Math.random() * (SHEET.iceRight - SHEET.iceLeft);
    g.beginPath(); g.moveTo(x, Math.random() * 300);
    g.lineTo(x + (Math.random() - 0.5) * 40, 500 + Math.random() * 320); g.stroke();
  }
  return c;
}

export function drawSheet(ctx) {
  if (!iceTexture) iceTexture = buildIceTexture();
  ctx.drawImage(iceTexture, 0, 0);
  const { iceLeft, iceRight, iceTop, iceBottom, centerX, teeY } = SHEET;

  // Boards around the sheet.
  ctx.fillStyle = "#14406e";
  ctx.fillRect(0, 0, iceLeft - 14, SHEET.height);
  ctx.fillRect(iceRight + 14, 0, SHEET.width - iceRight - 14, SHEET.height);
  ctx.fillStyle = "#1d5a96";
  ctx.fillRect(iceLeft - 14, 0, 14, SHEET.height);
  ctx.fillRect(iceRight, 0, 14, SHEET.height);
  ctx.save();
  ctx.translate(46, SHEET.height / 2); ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.font = "700 25px sans-serif";
  ctx.textAlign = "center"; ctx.fillText("CURLING MASTER · 冰壶大师", 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(SHEET.width - 46, SHEET.height / 2); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.font = "700 25px sans-serif";
  ctx.textAlign = "center"; ctx.fillText("SWEEP! 扫冰! · HAMMER 后手", 0, 0);
  ctx.restore();

  // House rings: blue 12ft, white 8ft, red 4ft, white button.
  const ringColors = ["#2b6cb0", "#ffffff", "#d92b2b"];
  SHEET.ringRadii.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(centerX, teeY, r, 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i]; ctx.fill();
    ctx.strokeStyle = "rgba(20,50,85,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(centerX, teeY, SHEET.buttonRadius, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.strokeStyle = "rgba(20,50,85,0.4)"; ctx.stroke();

  // Lines: centre, tee, hog (red), back.
  ctx.strokeStyle = "rgba(30,80,140,0.55)"; ctx.lineWidth = 2;
  line(ctx, centerX, iceTop, centerX, iceBottom);
  line(ctx, iceLeft, teeY, iceRight, teeY);
  ctx.strokeStyle = "#d92b2b"; ctx.lineWidth = 5;
  line(ctx, iceLeft, SHEET.hogY, iceRight, SHEET.hogY);
  ctx.strokeStyle = "rgba(30,80,140,0.7)"; ctx.lineWidth = 3;
  line(ctx, iceLeft, SHEET.backY, iceRight, SHEET.backY);
  label(ctx, "前卫线 HOG LINE", iceRight - 8, SHEET.hogY - 10, "right", "#b91c1c");
  label(ctx, "大本营 THE HOUSE", centerX, teeY - SHEET.houseRadius - 12, "center", "#1d4d80");
  label(ctx, "自由防守区", iceLeft + 10, (SHEET.hogY + teeY) / 2 + 60, "left", "rgba(29,77,128,0.65)");

  // Hack (delivery footholds) at the bottom.
  ctx.fillStyle = "#334155";
  roundRect(ctx, centerX - 34, SHEET.hackY + 14, 26, 12, 4); ctx.fill();
  roundRect(ctx, centerX + 8, SHEET.hackY + 14, 26, 12, 4); ctx.fill();
  label(ctx, "起蹬器 HACK", centerX, SHEET.hackY + 48, "center", "#1d4d80");
}

function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function label(ctx, text, x, y, align, color) {
  ctx.fillStyle = color; ctx.font = "700 13px sans-serif"; ctx.textAlign = align; ctx.fillText(text, x, y);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Brush trail: a polished streak left on the ice, brighter where swept.
export function drawTrails(ctx, stones) {
  for (const s of stones) {
    if (s.trail.length < 2) continue;
    for (let i = 1; i < s.trail.length; i++) {
      const p = s.trail[i];
      ctx.strokeStyle = p.swept
        ? `rgba(255,255,255,${0.55 * p.life})`
        : `rgba(170,210,240,${0.30 * p.life})`;
      ctx.lineWidth = p.swept ? 15 : 10;
      ctx.lineCap = "round";
      line(ctx, s.trail[i - 1].x, s.trail[i - 1].y, p.x, p.y);
    }
  }
}

// One granite stone with coloured handle, highlight and shadow.
export function drawStone(ctx, stone, highlighted = false) {
  const r = SHEET.stoneRadius, team = TEAMS[stone.team];
  ctx.beginPath(); ctx.ellipse(stone.x + 3, stone.y + 5, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15,40,70,0.30)"; ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, r);
  body.addColorStop(0, "#f4f7fa"); body.addColorStop(0.55, "#c3cedb"); body.addColorStop(1, "#7d8ea3");
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = highlighted ? "#ffd23f" : "rgba(40,60,85,0.55)";
  ctx.lineWidth = highlighted ? 3.5 : 1.5; ctx.stroke();
  // Running band groove.
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(70,90,115,0.5)"; ctx.lineWidth = 2; ctx.stroke();
  // Handle: coloured bar across the top, rotating with the stone.
  ctx.save(); ctx.translate(stone.x, stone.y); ctx.rotate(stone.angle);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 1.5; ctx.stroke();
  roundRect(ctx, -r * 0.52, -3.4, r * 1.04, 6.8, 3.4);
  ctx.fillStyle = team.light; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(stone.x - 6, stone.y - 8, 4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.fill();
}

// Aim guide: dotted predicted line that bends with the chosen curl,
// plus a ghost stone where the shot would come to rest at current weight.
export function drawAim(ctx, angle, power, spin) {
  const fromX = SHEET.centerX, fromY = SHEET.hackY;
  let x = fromX, y = fromY;
  let vx = Math.sin(angle) * power, vy = -Math.cos(angle) * power;
  ctx.fillStyle = "rgba(29,90,160,0.85)";
  const dt = 0.09;
  for (let i = 0; i < 90; i++) {
    const speed = Math.hypot(vx, vy);
    if (speed < 8) break;
    const px = -vy / speed, py = vx / speed;
    const boost = 1 + 90 / (speed + 60);
    vx += px * spin * 9.5 * boost * dt;
    vy += py * spin * 9.5 * boost * dt;
    const decel = Math.min(speed, 62 * dt);
    vx -= (vx / speed) * decel; vy -= (vy / speed) * decel;
    x += vx * dt; y += vy * dt;
    if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill(); }
    if (y < SHEET.iceTop || x < SHEET.iceLeft || x > SHEET.iceRight) break;
  }
  // Predicted resting spot: dashed ghost stone + crosshair + label, so the
  // player can read exactly where this weight would stop before releasing.
  ctx.beginPath(); ctx.arc(x, y, SHEET.stoneRadius, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(29,90,160,0.9)"; ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = "#d92b2b"; ctx.lineWidth = 2;
  line(ctx, x - 9, y, x + 9, y); line(ctx, x, y - 9, x, y + 9);
  ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#d92b2b"; ctx.fill();
  const inHouse = Math.hypot(x - SHEET.centerX, y - SHEET.teeY) <= SHEET.houseRadius;
  const tag = inHouse ? "预计停点 · 进营" : "预计停点";
  ctx.font = "700 13px sans-serif";
  const tagW = ctx.measureText(tag).width + 16;
  const tagX = Math.max(SHEET.iceLeft + 4, Math.min(x - tagW / 2, SHEET.iceRight - tagW - 4));
  const tagY = Math.max(SHEET.iceTop + 4, y - SHEET.stoneRadius - 30);
  roundRect(ctx, tagX, tagY, tagW, 22, 11);
  ctx.fillStyle = inHouse ? "rgba(217,43,43,0.92)" : "rgba(20,64,110,0.88)"; ctx.fill();
  ctx.fillStyle = "#fff"; ctx.textAlign = "center";
  ctx.fillText(tag, tagX + tagW / 2, tagY + 15);
}

// Live speed badge floating beside the running stone while it slides:
// shows current pace and whether sweeping is stretching the shot.
export function drawSpeedBadge(ctx, stone, sweeping) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 4) return;
  const text = sweeping ? `扫冰中 ${Math.round(speed)}` : `壶速 ${Math.round(speed)}`;
  ctx.font = "700 13px sans-serif";
  const w = ctx.measureText(text).width + 18;
  const bx = Math.max(SHEET.iceLeft + 4, Math.min(stone.x + 26, SHEET.iceRight - w - 4));
  const by = Math.max(SHEET.iceTop + 4, stone.y - 34);
  roundRect(ctx, bx, by, w, 24, 12);
  ctx.fillStyle = sweeping ? "rgba(217,43,43,0.92)" : "rgba(20,64,110,0.88)"; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.textAlign = "center";
  ctx.fillText(text, bx + w / 2, by + 16);
}

// Broom sweeping just ahead of the running stone, with ice spray.
export function drawBroom(ctx, stone, timeMs) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const fx = stone.vx / speed, fy = stone.vy / speed;
  const bx = stone.x + fx * 30, by = stone.y + fy * 30;
  const wiggle = Math.sin(timeMs / 45) * 9;
  const px = -fy, py = fx;
  ctx.save(); ctx.translate(bx + px * wiggle, by + py * wiggle);
  ctx.rotate(Math.atan2(fy, fx) + Math.PI / 2);
  ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 5; ctx.lineCap = "round";
  line(ctx, 0, 0, 26, -64);
  roundRect(ctx, -24, -6, 48, 13, 5);
  ctx.fillStyle = "#e11d48"; ctx.fill();
  ctx.strokeStyle = "#881337"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.arc((Math.random() - 0.5) * 52, 8 + Math.random() * 16, Math.random() * 2.2 + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
