// Rendering: arena ice sheet — crowd boards, floodlit glossy ice, house
// rings, granite stones with handles, brush trails, aim guide, sweepers.
// All canvas primitives, no images, no network.

import { SHEET, TEAMS } from "./config.js";

let iceTexture = null;
function buildIceTexture() {
  const c = document.createElement("canvas");
  c.width = SHEET.width; c.height = SHEET.height;
  const g = c.getContext("2d");
  const { iceLeft, iceRight, iceTop, iceBottom } = SHEET;

  // Arena surround: deep navy boards with crowd rows on both sides.
  const arena = g.createLinearGradient(0, 0, SHEET.width, 0);
  arena.addColorStop(0, "#0a1e3a"); arena.addColorStop(0.5, "#12325c"); arena.addColorStop(1, "#0a1e3a");
  g.fillStyle = arena; g.fillRect(0, 0, c.width, c.height);
  const crowdColors = ["#f2c14e", "#e8eef6", "#7fb2e5", "#e56b6b", "#9fd8c9", "#c9a7eb", "#f5f5f5"];
  for (const sideX of [14, SHEET.width - 104]) {
    for (let row = 0; row < 46; row++) {
      for (let col = 0; col < 5; col++) {
        const x = sideX + col * 19 + (row % 2) * 8, y = 16 + row * 17.5;
        g.fillStyle = crowdColors[(row * 7 + col * 3) % crowdColors.length];
        g.globalAlpha = 0.55 + ((row + col) % 4) * 0.12;
        g.beginPath(); g.arc(x, y, 5.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = "rgba(10,25,45,0.55)";
        g.beginPath(); g.arc(x, y + 6, 5.6, 0, Math.PI); g.fill();
      }
    }
  }
  g.globalAlpha = 1;
  // Ad boards hugging the ice.
  for (const x of [iceLeft - 26, iceRight + 6]) {
    const board = g.createLinearGradient(x, 0, x + 20, 0);
    board.addColorStop(0, "#f5b301"); board.addColorStop(0.5, "#ffd23f"); board.addColorStop(1, "#d99a00");
    g.fillStyle = board; g.fillRect(x, 0, 20, c.height);
    g.fillStyle = "rgba(20,40,70,0.85)";
    for (let y = 60; y < c.height; y += 120) g.fillRect(x + 3, y, 14, 3);
  }

  // Ice: bright floodlit centre fading to frosty blue edges.
  const ice = g.createRadialGradient(SHEET.centerX, 300, 80, SHEET.centerX, 420, 640);
  ice.addColorStop(0, "#ffffff"); ice.addColorStop(0.45, "#e8f4fe");
  ice.addColorStop(0.8, "#c4e2f8"); ice.addColorStop(1, "#a9d2f2");
  g.fillStyle = ice; g.fillRect(iceLeft, iceTop, iceRight - iceLeft, iceBottom - iceTop);
  // Pebbled ice droplets.
  for (let i = 0; i < 6500; i++) {
    const x = iceLeft + Math.random() * (iceRight - iceLeft);
    const y = iceTop + Math.random() * (iceBottom - iceTop);
    g.fillStyle = Math.random() < 0.55 ? "rgba(255,255,255,0.65)" : "rgba(120,180,230,0.4)";
    g.beginPath(); g.arc(x, y, Math.random() * 1.8 + 0.4, 0, Math.PI * 2); g.fill();
  }
  // Long polished reflection streaks (floodlights on ice).
  for (let i = 0; i < 14; i++) {
    const x = iceLeft + 30 + Math.random() * (iceRight - iceLeft - 60);
    const grad = g.createLinearGradient(x, 0, x + 26, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.20)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.save(); g.translate(x, 0); g.transform(1, 0, -0.06, 1, 0, 0);
    g.fillRect(0, iceTop, 26, iceBottom - iceTop); g.restore();
  }
  // Scuff arcs from previous ends.
  g.strokeStyle = "rgba(140,190,235,0.22)"; g.lineWidth = 4;
  for (let i = 0; i < 22; i++) {
    const x = iceLeft + Math.random() * (iceRight - iceLeft);
    g.beginPath(); g.moveTo(x, Math.random() * 320);
    g.quadraticCurveTo(x + (Math.random() - 0.5) * 90, 420, x + (Math.random() - 0.5) * 50, 560 + Math.random() * 240);
    g.stroke();
  }
  // Frost vignette at sheet edges.
  const frost = g.createLinearGradient(iceLeft, 0, iceRight, 0);
  frost.addColorStop(0, "rgba(255,255,255,0.55)"); frost.addColorStop(0.08, "rgba(255,255,255,0)");
  frost.addColorStop(0.92, "rgba(255,255,255,0)"); frost.addColorStop(1, "rgba(255,255,255,0.55)");
  g.fillStyle = frost; g.fillRect(iceLeft, iceTop, iceRight - iceLeft, iceBottom - iceTop);
  return c;
}

export function drawSheet(ctx, timeMs = 0) {
  if (!iceTexture) iceTexture = buildIceTexture();
  ctx.drawImage(iceTexture, 0, 0);
  const { iceLeft, iceRight, iceTop, iceBottom, centerX, teeY } = SHEET;

  // Vertical arena signage over the crowd.
  for (const [x, rot, text] of [[58, -Math.PI / 2, "CURLING MASTER · 冰壶大师"],
                                [SHEET.width - 58, Math.PI / 2, "SWEEP! · HAMMER · 扫冰!"]]) {
    ctx.save(); ctx.translate(x, SHEET.height / 2); ctx.rotate(rot);
    ctx.fillStyle = "rgba(6,18,36,0.72)";
    roundRect(ctx, -235, -24, 470, 48, 24); ctx.fill();
    ctx.strokeStyle = "rgba(255,210,63,0.8)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#ffe98a"; ctx.font = "900 27px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(text, 0, 9); ctx.restore();
  }

  // House rings with glossy radial shading + ring size labels.
  const ringPaint = [
    ["#3d8bfd", "#1d5fb8", "12 FT"], ["#ffffff", "#dbe9f7", "8 FT"], ["#f04438", "#b42318", "4 FT"],
  ];
  SHEET.ringRadii.forEach((r, i) => {
    const grad = ctx.createRadialGradient(centerX - r * 0.35, teeY - r * 0.4, r * 0.15, centerX, teeY, r);
    grad.addColorStop(0, ringPaint[i][0]); grad.addColorStop(1, ringPaint[i][1]);
    ctx.beginPath(); ctx.arc(centerX, teeY, r, 0, Math.PI * 2);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = "rgba(15,45,85,0.5)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = i === 1 ? "rgba(29,77,128,0.75)" : "rgba(255,255,255,0.9)";
    ctx.font = "800 13px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(ringPaint[i][2], centerX, teeY + r - 9);
  });
  // Button with pulsing gold ring so the target reads instantly.
  const pulse = 1 + Math.sin(timeMs / 420) * 0.12;
  ctx.beginPath(); ctx.arc(centerX, teeY, SHEET.buttonRadius * pulse + 5, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,210,63,0.9)"; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(centerX, teeY, SHEET.buttonRadius, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.strokeStyle = "rgba(15,45,85,0.55)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(centerX, teeY, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "#d92b2b"; ctx.fill();

  // Lines.
  ctx.strokeStyle = "rgba(25,75,140,0.6)"; ctx.lineWidth = 2.5;
  line(ctx, centerX, iceTop, centerX, iceBottom);
  line(ctx, iceLeft, teeY, iceRight, teeY);
  ctx.strokeStyle = "#e02424"; ctx.lineWidth = 6;
  line(ctx, iceLeft, SHEET.hogY, iceRight, SHEET.hogY);
  ctx.strokeStyle = "rgba(25,75,140,0.8)"; ctx.lineWidth = 3.5;
  line(ctx, iceLeft, SHEET.backY, iceRight, SHEET.backY);
  // Free-guard zone tint between hog line and house.
  ctx.fillStyle = "rgba(61,139,253,0.10)";
  ctx.fillRect(iceLeft, teeY + SHEET.houseRadius, iceRight - iceLeft,
               SHEET.hogY - teeY - SHEET.houseRadius);
  label(ctx, "HOG LINE 前卫线", iceRight - 10, SHEET.hogY - 12, "right", "#b91c1c");
  label(ctx, "THE HOUSE 大本营", centerX, teeY - SHEET.houseRadius - 14, "center", "#14406e");
  label(ctx, "FREE GUARD ZONE 自由防守区", iceLeft + 12, SHEET.hogY - 12, "left", "rgba(20,64,110,0.8)");

  // Hack.
  ctx.fillStyle = "#1e293b";
  roundRect(ctx, centerX - 36, SHEET.hackY + 14, 28, 13, 4); ctx.fill();
  roundRect(ctx, centerX + 8, SHEET.hackY + 14, 28, 13, 4); ctx.fill();
  label(ctx, "HACK 起蹬器", centerX, SHEET.hackY + 50, "center", "#14406e");

  // Drifting ice sparkles for atmosphere.
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 26; i++) {
    const x = iceLeft + ((i * 173 + timeMs / 28) % (iceRight - iceLeft));
    const y = iceTop + ((i * 211 + timeMs / 55) % (iceBottom - iceTop));
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(timeMs / 600 + i));
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function label(ctx, text, x, y, align, color) {
  ctx.font = "800 14px sans-serif"; ctx.textAlign = align;
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawTrails(ctx, stones) {
  for (const s of stones) {
    if (s.trail.length < 2) continue;
    for (let i = 1; i < s.trail.length; i++) {
      const p = s.trail[i];
      // Swept ice shines: bright core with a soft blue halo.
      if (p.swept) {
        ctx.strokeStyle = `rgba(140,200,255,${0.35 * p.life})`;
        ctx.lineWidth = 24; ctx.lineCap = "round";
        line(ctx, s.trail[i - 1].x, s.trail[i - 1].y, p.x, p.y);
      }
      ctx.strokeStyle = p.swept
        ? `rgba(255,255,255,${0.8 * p.life})`
        : `rgba(160,205,245,${0.38 * p.life})`;
      ctx.lineWidth = p.swept ? 15 : 10;
      ctx.lineCap = "round";
      line(ctx, s.trail[i - 1].x, s.trail[i - 1].y, p.x, p.y);
    }
  }
}

export function drawStone(ctx, stone, highlighted = false) {
  const r = SHEET.stoneRadius * 1.12, team = TEAMS[stone.team];
  // Contact shadow + coloured glow for the counting stone.
  if (highlighted) {
    const glow = ctx.createRadialGradient(stone.x, stone.y, r * 0.4, stone.x, stone.y, r * 2.1);
    glow.addColorStop(0, "rgba(255,210,63,0.55)"); glow.addColorStop(1, "rgba(255,210,63,0)");
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r * 2.1, 0, Math.PI * 2);
    ctx.fillStyle = glow; ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(stone.x + 4, stone.y + 7, r, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(10,35,65,0.38)"; ctx.fill();
  // Granite body with speckles.
  const body = ctx.createRadialGradient(stone.x - 7, stone.y - 8, 3, stone.x, stone.y, r);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.5, "#d3dde9"); body.addColorStop(1, "#71839a");
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = "rgba(70,90,115,0.5)";
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, d = r * (0.25 + (i % 7) * 0.1);
    ctx.beginPath();
    ctx.arc(stone.x + Math.cos(a) * d, stone.y + Math.sin(a) * d, 1.15, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = highlighted ? "#ffd23f" : "rgba(35,55,80,0.65)";
  ctx.lineWidth = highlighted ? 4 : 1.8;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r * 0.8, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(70,90,115,0.55)"; ctx.lineWidth = 2.2; ctx.stroke();
  // Handle: coloured cap + grip bar rotating with the stone.
  ctx.save(); ctx.translate(stone.x, stone.y); ctx.rotate(stone.angle);
  const cap = ctx.createRadialGradient(-3, -4, 2, 0, 0, r * 0.55);
  cap.addColorStop(0, team.light); cap.addColorStop(1, team.color);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = cap; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 1.8; ctx.stroke();
  roundRect(ctx, -r * 0.55, -4, r * 1.1, 8, 4);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(stone.x - 7, stone.y - 9, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fill();
}

export function drawAim(ctx, angle, power, spin) {
  const fromX = SHEET.centerX, fromY = SHEET.hackY;
  let x = fromX, y = fromY;
  let vx = Math.sin(angle) * power, vy = -Math.cos(angle) * power;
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
    if (i % 2 === 0) {
      ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,210,63,0.95)"; ctx.fill();
      ctx.strokeStyle = "rgba(20,64,110,0.9)"; ctx.lineWidth = 1.4; ctx.stroke();
    }
    if (y < SHEET.iceTop || x < SHEET.iceLeft || x > SHEET.iceRight) break;
  }
  ctx.beginPath(); ctx.arc(x, y, SHEET.stoneRadius * 1.12, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(20,64,110,0.95)"; ctx.lineWidth = 3;
  ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = "#d92b2b"; ctx.lineWidth = 2.5;
  line(ctx, x - 10, y, x + 10, y); line(ctx, x, y - 10, x, y + 10);
  ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#d92b2b"; ctx.fill();
  const inHouse = Math.hypot(x - SHEET.centerX, y - SHEET.teeY) <= SHEET.houseRadius;
  const tag = inHouse ? "PREDICTED STOP · IN THE HOUSE 预计停点·进营" : "PREDICTED STOP 预计停点";
  ctx.font = "800 13px sans-serif";
  const tagW = ctx.measureText(tag).width + 20;
  const tagX = Math.max(SHEET.iceLeft + 4, Math.min(x - tagW / 2, SHEET.iceRight - tagW - 4));
  const tagY = Math.max(SHEET.iceTop + 4, y - SHEET.stoneRadius - 34);
  roundRect(ctx, tagX, tagY, tagW, 24, 12);
  ctx.fillStyle = inHouse ? "rgba(217,43,43,0.94)" : "rgba(16,52,96,0.92)"; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.textAlign = "center";
  ctx.fillText(tag, tagX + tagW / 2, tagY + 16);
}

export function drawSpeedBadge(ctx, stone, sweeping) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 4) return;
  const text = sweeping ? `SWEEPING! 扫冰中 ${Math.round(speed)}` : `SPEED 壶速 ${Math.round(speed)}`;
  ctx.font = "800 13px sans-serif";
  const w = ctx.measureText(text).width + 20;
  const bx = Math.max(SHEET.iceLeft + 4, Math.min(stone.x + 52, SHEET.iceRight - w - 4));
  const by = Math.max(SHEET.iceTop + 4, stone.y - 40);
  roundRect(ctx, bx, by, w, 25, 12);
  ctx.fillStyle = sweeping ? "rgba(217,43,43,0.94)" : "rgba(16,52,96,0.92)"; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.textAlign = "center";
  ctx.fillText(text, bx + w / 2, by + 17);
}

// Two stylised sweepers skating alongside the running stone, brooms
// scrubbing the ice ahead of it with spray — the signature curling shot.
export function drawBroom(ctx, stone, timeMs) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const fx = stone.vx / speed, fy = stone.vy / speed;
  const px = -fy, py = fx;
  for (const side of [-1, 1]) {
    const wiggle = Math.sin(timeMs / 42 + (side > 0 ? Math.PI : 0)) * 10;
    const bx = stone.x + fx * 34 + px * (side * 30 + wiggle * 0.4);
    const by = stone.y + fy * 34 + py * (side * 30 + wiggle * 0.4);
    ctx.save(); ctx.translate(bx, by);
    ctx.rotate(Math.atan2(fy, fx) + Math.PI / 2);
    // Broom head scrubbing ahead.
    ctx.strokeStyle = "#7c4a21"; ctx.lineWidth = 5; ctx.lineCap = "round";
    line(ctx, side * 16, 26, wiggle * 0.5, -8);
    roundRect(ctx, -26 + wiggle * 0.5, -14, 52, 14, 6);
    ctx.fillStyle = side < 0 ? "#e11d48" : "#f5b301"; ctx.fill();
    ctx.strokeStyle = "rgba(60,20,20,0.8)"; ctx.lineWidth = 1.6; ctx.stroke();
    // Sweeper: jacket, head, legs in skating stride.
    const lean = Math.sin(timeMs / 90 + side) * 3;
    ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 6;
    line(ctx, side * 16, 44, side * 22 + lean, 66);
    line(ctx, side * 16, 44, side * 8 - lean, 66);
    roundRect(ctx, side * 16 - 11, 22, 22, 26, 8);
    ctx.fillStyle = side < 0 ? "#2563eb" : "#f5b301"; ctx.fill();
    ctx.strokeStyle = "rgba(15,35,60,0.7)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(side * 16, 14, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = "#f2c9a0"; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 16, 11, 8.5, Math.PI, Math.PI * 2);
    ctx.fillStyle = side < 0 ? "#1d4ed8" : "#b45309"; ctx.fill();
    // Ice spray.
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.arc(wiggle * 0.5 + (Math.random() - 0.5) * 58, -2 + Math.random() * 18,
              Math.random() * 2.4 + 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
