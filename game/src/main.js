// Curling Master — match flow and input.
// You (yellow) play ends against the AI (red). Each end both teams throw
// the same number of stones, alternating; the hammer team throws last.

import { SHEET, PHYSICS, TEAMS, clamp, speedForDistance } from "./config.js";
import { makeStone, launchStone, stepPhysics, anyMoving, settleStones } from "./physics.js";
import { scoreEnd, currentShot, isProtectedGuard, nextHammer, otherTeam } from "./rules.js";
import { planAiShot, aiLaunch } from "./ai.js";
import { drawSheet, drawTrails, drawStone, drawAim, drawBroom, drawSpeedBadge } from "./render.js";

// ---- Sound: tiny WebAudio synth, no audio files or network. -------------
// Created lazily on the first user gesture (browser autoplay policy).
let audioCtx = null;
let audioUnlocked = false; // set on first pointer/key gesture
function ensureAudio() {
  if (!audioUnlocked) return null; // stay silent (and warning-free) pre-gesture
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { audioCtx = null; }
  }
  if (audioCtx?.state === "suspended") audioCtx.resume();
  return audioCtx;
}
function tone(freq, dur, type = "sine", gain = 0.12, delay = 0) {
  const ac = ensureAudio(); if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t); osc.stop(t + dur);
}
function noiseBurst(dur, gain = 0.08, freq = 900) {
  const ac = ensureAudio(); if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const filter = ac.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = freq;
  const g = ac.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}
const sfx = {
  launch: () => noiseBurst(0.35, 0.05, 500),              // stone leaving the hack
  clack: () => { noiseBurst(0.07, 0.16, 2400); tone(190, 0.09, "triangle", 0.1); },
  score: () => { tone(660, 0.16); tone(880, 0.22, "sine", 0.12, 0.13); },
  blank: () => tone(330, 0.2, "sine", 0.08),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, "sine", 0.12, i * 0.16)),
};

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);

const game = {
  stones: [],            // stones in play this end
  end: 1, totalEnds: 4, stonesPerTeam: 8,
  hammer: "you",         // who throws last this end
  turn: "you",           // whose stone is next
  thrown: { you: 0, ai: 0 },
  score: { you: 0, ai: 0 },
  endScores: [],         // [{you, ai, hammer}]
  phase: "aim",          // aim | charging | sliding | aiWait | endOver | matchOver
  aimAngle: 0, power: 0, spin: 0,
  activeStone: null, sweeping: false, sweepEnergy: 0,
  guardSnapshot: null,   // for free-guard-zone restoration
  message: "",
};

function stonesLeft(team) { return game.stonesPerTeam - game.thrown[team]; }
function totalThrown() { return game.thrown.you + game.thrown.ai; }

// Ice condition: friction the whole sheet plays at (fast ice = stones run).
function applyIce() {
  PHYSICS.friction = Number($("iceSelect").value);
  PHYSICS.sweptFriction = Math.round(PHYSICS.friction * 0.48);
}
$("iceSelect").onchange = applyIce;

// Tournament ladder persisted locally: wins vs each AI level.
const tourney = JSON.parse(localStorage.getItem("curling-master-tourney") || '{"wins":0,"titles":0}');
function showTourney() {
  $("tourney").textContent =
    `🏆 Career wins: ${tourney.wins} · Titles: ${tourney.titles}. ` +
    `Beat the AI to climb Amateur → Pro → World Champion.`;
}
showTourney();

function newMatch() {
  applyIce();
  game.totalEnds = Number($("endsSelect").value);
  game.stonesPerTeam = Number($("stonesSelect").value);
  game.end = 1; game.score = { you: 0, ai: 0 }; game.endScores = [];
  game.hammer = "you";
  startEnd();
  banner("比赛开始！");
}

function startEnd() {
  game.stones = [];
  game.thrown = { you: 0, ai: 0 };
  game.turn = otherTeam(game.hammer); // hammer team throws last
  game.phase = game.turn === "you" ? "aim" : "aiWait";
  game.activeStone = null;
  setStatus(`第 ${game.end} 局开始，${game.hammer === "you" ? "你握有后手 🔨" : "AI 握有后手 🔨"}，${game.turn === "you" ? "你先投壶" : "AI 先投壶"}`);
  refreshPanels();
  if (game.turn === "ai") scheduleAi();
}

function throwStone(team, angle, power, spin) {
  const stone = makeStone(team, SHEET.centerX, SHEET.hackY);
  // Snapshot protected guards so an illegal early take-out can be restored.
  game.guardSnapshot = game.stones
    .filter((s) => isProtectedGuard(s, totalThrown(), team))
    .map((s) => ({ stone: s, x: s.x, y: s.y }));
  launchStone(stone, angle, power, spin);
  sfx.launch();
  game.stones.push(stone);
  game.thrown[team]++;
  game.activeStone = stone;
  game.phase = "sliding";
  game.sweepEnergy = 0;
  refreshPanels();
}

function scheduleAi() {
  game.phase = "aiWait";
  setStatus("AI 正在思考战术…");
  setTimeout(() => {
    if (game.phase !== "aiWait") return;
    const plan = planAiShot(game.stones, stonesLeft("ai"), game.hammer === "ai");
    const shot = aiLaunch(plan, Number($("diffSelect").value));
    setStatus(plan.note);
    $("tactic").textContent = plan.note + " 观察它的落点，想想你的下一壶怎么回应。";
    throwStone("ai", shot.angle, shot.power, shot.spin);
  }, 1100);
}

// Called once every stone has come to rest.
function finishShot() {
  // Free-guard-zone rule (simplified): restore any protected guard that
  // was knocked out of the zone before the 6th stone of the end.
  let restored = false;
  for (const snap of game.guardSnapshot || []) {
    const s = snap.stone;
    const knockedOut = s.removed || s.y >= SHEET.hogY || Math.hypot(s.x - SHEET.centerX, s.y - SHEET.teeY) <= SHEET.houseRadius;
    if (knockedOut && (s.x !== snap.x || s.y !== snap.y)) {
      s.x = snap.x; s.y = snap.y; s.vx = s.vy = 0; s.removed = false; restored = true;
    }
  }
  const removed = settleStones(game.stones);
  game.stones = game.stones.filter((s) => !s.removed);
  if (restored) setStatus("自由防守区规则：守卫壶受保护，已恢复原位。");
  else if (removed.some((r) => r.reason === "hog")) setStatus("未过前卫线，这只壶被移出！");
  else if (removed.length) setStatus("壶出界，被移出冰面。");

  // Shot rating: grade the player's delivery by final distance to the tee.
  if (game.activeStone?.team === "you" && !game.activeStone.removed) {
    const d = Math.hypot(game.activeStone.x - SHEET.centerX, game.activeStone.y - SHEET.teeY);
    const grade = d <= SHEET.buttonRadius + 6 ? "🎯 BUTTON! Perfect shot"
      : d <= 52 ? "⭐⭐⭐ In the 4-foot — excellent"
      : d <= 102 ? "⭐⭐ Counting stone in the 8-foot"
      : d <= SHEET.houseRadius ? "⭐ In the house"
      : game.activeStone.y < SHEET.hogY ? "Guard placed — protects the house"
      : "Short of the house";
    $("tactic").textContent = `Shot rating: ${grade} (${Math.round(d)}px from the button).`;
  }
  if (stonesLeft("you") === 0 && stonesLeft("ai") === 0) return finishEnd();
  game.turn = otherTeam(game.turn);
  if (stonesLeft(game.turn) === 0) game.turn = otherTeam(game.turn);
  game.activeStone = null;
  refreshPanels();
  if (game.turn === "ai") scheduleAi();
  else {
    game.phase = "aim";
    const shot = currentShot(game.stones);
    setStatus(shot.team === "you" ? `你暂时领先 ${shot.count} 分，继续投壶` :
      shot.team === "ai" ? `AI 暂时领先 ${shot.count} 分，想办法击打或贴壶` : "轮到你投壶");
  }
}

function finishEnd() {
  const result = scoreEnd(game.stones);
  const row = { you: 0, ai: 0, hammer: game.hammer };
  if (result.winner) { row[result.winner] = result.points; game.score[result.winner] += result.points; }
  game.endScores.push(row);
  game.hammer = nextHammer(game.hammer, result);
  game.phase = "endOver";
  const text = result.winner
    ? `第 ${game.end} 局：${TEAMS[result.winner].name} 得 ${result.points} 分`
    : `第 ${game.end} 局：空局，后手不变`;
  banner(text);
  if (result.winner === "you") sfx.score(); else if (!result.winner) sfx.blank();
  setStatus(text + (game.end >= game.totalEnds ? "" : "，点击冰面进入下一局"));
  refreshPanels();
  if (game.end >= game.totalEnds) {
    game.phase = "matchOver";
    const winner = game.score.you === game.score.ai ? null : (game.score.you > game.score.ai ? "you" : "ai");
    setTimeout(() => {
      if (winner === "you") {
        sfx.win(); tourney.wins++;
        if (Number($("diffSelect").value) >= 1.5) tourney.titles++;
        localStorage.setItem("curling-master-tourney", JSON.stringify(tourney));
        showTourney();
      }
      banner(winner ? (winner === "you" ? "🏆 你赢了！" : "AI 获胜") : "🤝 平局");
      setStatus(`比赛结束：你 ${game.score.you} : ${game.score.ai} AI。点击「重新开始比赛」再来一局。`);
    }, 1400);
  }
}

// ---- Input: mouse aim + drag-back weight, keyboard alternatives, sweeping.
let mouse = { x: SHEET.centerX, y: SHEET.teeY, down: false, downY: 0 };
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}
// Pointer events unify mouse and touch; preventDefault stops the page
// scrolling/pull-refreshing while aiming or sweeping on a phone.
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") e.preventDefault();
  mouse = { ...mouse, ...canvasPos(e) };
  if (game.phase === "aim") {
    game.aimAngle = clamp(Math.atan2(mouse.x - SHEET.centerX, SHEET.hackY - mouse.y), -0.42, 0.42);
  }
  if (game.phase === "charging") {
    const pull = clamp((mouse.y - mouse.downY) / 260, 0, 1);
    game.power = PHYSICS.minPower + pull * (PHYSICS.maxPower - PHYSICS.minPower);
  }
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch") e.preventDefault();
  audioUnlocked = true; ensureAudio(); // first gesture unlocks WebAudio
  canvas.setPointerCapture?.(e.pointerId);
  mouse = { ...mouse, ...canvasPos(e), down: true, downY: canvasPos(e).y };
  if (game.phase === "aim") { game.phase = "charging"; game.power = PHYSICS.minPower; }
  else if (game.phase === "sliding") game.sweeping = true;
  else if (game.phase === "endOver") { game.end++; startEnd(); }
});
function releasePointer() {
  mouse.down = false;
  if (game.phase === "charging") {
    throwStone("you", game.aimAngle, game.power, game.spin);
    setStatus("壶已投出！按住鼠标/手指或 S 键扫冰可以让它走得更远。");
  }
  game.sweeping = false;
}
window.addEventListener("pointerup", releasePointer);
window.addEventListener("pointercancel", releasePointer); // touch interrupted
const keys = {};
window.addEventListener("keydown", (e) => {
  audioUnlocked = true;
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === "q") setSpin(-1);
  if (e.key.toLowerCase() === "e") setSpin(1);
  if (e.key === "ArrowLeft") game.aimAngle = clamp(game.aimAngle - 0.008, -0.42, 0.42);
  if (e.key === "ArrowRight") game.aimAngle = clamp(game.aimAngle + 0.008, -0.42, 0.42);
  if (e.key === " " && game.phase === "aim") { game.phase = "charging"; game.power = PHYSICS.minPower; e.preventDefault(); }
  if (e.key.toLowerCase() === "s" && game.phase === "sliding") game.sweeping = true;
});
window.addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
  if (e.key === " " && game.phase === "charging") throwStone("you", game.aimAngle, game.power, game.spin);
  if (e.key.toLowerCase() === "s") game.sweeping = false;
});
function setSpin(spin) {
  game.spin = spin;
  $("spinLeft").classList.toggle("active", spin === -1);
  $("spinNone").classList.toggle("active", spin === 0);
  $("spinRight").classList.toggle("active", spin === 1);
}
$("spinLeft").onclick = () => setSpin(-1);
$("spinNone").onclick = () => setSpin(0);
$("spinRight").onclick = () => setSpin(1);
$("newMatchBtn").onclick = newMatch;

// ---- Panels and status -------------------------------------------------
function setStatus(text) { $("statusBar").textContent = text; }
let bannerTimer = null;
function banner(text) {
  const el = $("banner");
  el.textContent = text; el.classList.add("show");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove("show"), 2200);
}
function refreshPanels() {
  $("endLabel").textContent = `${Math.min(game.end, game.totalEnds)} / ${game.totalEnds}`;
  $("hammerLabel").textContent = game.hammer === "you" ? "你 🔨" : "AI 🔨";
  $("scoreYou").textContent = game.score.you;
  $("scoreAi").textContent = game.score.ai;
  const head = ["队伍", ...Array.from({ length: game.totalEnds }, (_, i) => i + 1), "总分"];
  const rowFor = (team) => {
    const cells = game.endScores.map((r) =>
      `<td class="${r.hammer === team ? "hammerCell" : ""}">${r[team]}</td>`).join("");
    const blanks = "<td>·</td>".repeat(Math.max(0, game.totalEnds - game.endScores.length));
    return `<tr class="row${team === "you" ? "You" : "Ai"}"><td>${TEAMS[team].label}</td>${cells}${blanks}<td><strong>${game.score[team]}</strong></td></tr>`;
  };
  $("scoreTable").innerHTML =
    `<tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rowFor("you")}${rowFor("ai")}`;
  for (const team of ["you", "ai"]) {
    $(team === "you" ? "stonesYou" : "stonesAi").innerHTML =
      Array.from({ length: game.stonesPerTeam }, (_, i) =>
        `<i class="${team}${i < game.thrown[team] ? " used" : ""}"></i>`).join("");
  }
  const shot = currentShot(game.stones);
  $("situation").textContent = shot.team
    ? `${TEAMS[shot.team].name} 的壶离圆心最近，暂时领先 ${shot.count} 分。`
    : "大本营里还没有壶，谁先占住圆心谁占先。";
}

// ---- Main loop ----------------------------------------------------------
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  if (game.phase === "charging" && keys[" "]) {
    game.power = clamp(game.power + dt * 260, PHYSICS.minPower, PHYSICS.maxPower);
  }
  if (game.phase === "sliding") {
    // Sweeping only helps your own running stone.
    const canSweep = game.activeStone && game.activeStone.team === "you";
    const sweeping = canSweep && game.sweeping;
    if (sweeping) game.sweepEnergy = clamp(game.sweepEnergy + dt * 1.4, 0, 1);
    else game.sweepEnergy = clamp(game.sweepEnergy - dt * 0.8, 0, 1);
    // Granite clack: a sharp total-speed drop means stones just collided.
    const speedBefore = game.stones.reduce((sum, s) => sum + Math.hypot(s.vx, s.vy), 0);
    stepPhysics(game.stones, dt, sweeping, game.activeStone);
    const speedAfter = game.stones.reduce((sum, s) => sum + Math.hypot(s.vx, s.vy), 0);
    if (speedBefore - speedAfter > 26 && now - (game.lastClackAt || 0) > 160) {
      game.lastClackAt = now; sfx.clack();
    }
    if (!anyMoving(game.stones)) finishShot();
  }
  draw(now);
  requestAnimationFrame(frame);
}

function draw(now) {
  drawSheet(ctx, now);
  drawTrails(ctx, game.stones);
  const shot = currentShot(game.stones);
  for (const s of game.stones) if (!s.removed) drawStone(ctx, s, shot.closest === s);
  if (game.phase === "aim" || game.phase === "charging") {
    const previewPower = game.phase === "charging"
      ? game.power
      : speedForDistance(SHEET.hackY - SHEET.teeY);
    drawAim(ctx, game.aimAngle, previewPower, game.spin);
    drawStone(ctx, { x: SHEET.centerX, y: SHEET.hackY, team: "you", angle: game.spin * 0.6 }, true);
  }
  if (game.phase === "sliding" && game.activeStone?.moving) {
    if (game.sweeping) drawBroom(ctx, game.activeStone, now);
    drawSpeedBadge(ctx, game.activeStone, game.sweeping && game.activeStone.team === "you");
  }
  // Weight + sweep meters.
  const weightPct = game.phase === "charging"
    ? ((game.power - PHYSICS.minPower) / (PHYSICS.maxPower - PHYSICS.minPower)) * 100 : 0;
  $("weightFill").style.width = weightPct + "%";
  $("weightText").textContent = game.phase === "charging"
    ? (weightPct < 40 ? "守卫重量" : weightPct < 68 ? "进营重量" : "击打重量") : "—";
  $("sweepFill").style.width = game.sweepEnergy * 100 + "%";
}

// Demo scenes (?demo=1..3) stage a lively end for screenshots and attract
// mode: guards, counters in the house, a sweeping take-out in flight.
function loadDemo(scene) {
  game.totalEnds = 4; game.stonesPerTeam = 8; game.end = 3;
  game.score = { you: 3, ai: 2 };
  game.endScores = [{ you: 2, ai: 0, hammer: "you" }, { you: 1, ai: 2, hammer: "ai" }];
  game.hammer = "you";
  const put = (team, x, y, angle = 0.4) => {
    const s = makeStone(team, x, y); s.angle = angle; game.stones.push(s); return s;
  };
  put("ai", SHEET.centerX + 18, SHEET.teeY - 22);
  put("you", SHEET.centerX - 30, SHEET.teeY + 16);
  put("ai", SHEET.centerX - 74, SHEET.teeY + 52);
  put("you", SHEET.centerX + 66, SHEET.teeY - 58);
  put("you", SHEET.centerX - 8, SHEET.teeY + 196);   // guard
  put("ai", SHEET.centerX + 44, SHEET.teeY + 238);   // guard
  game.thrown = { you: 3, ai: 3 };
  if (scene === 1) {           // aiming the next draw
    game.phase = "aim"; game.turn = "you"; game.aimAngle = 0.05; game.spin = -1; setSpin(-1);
    setStatus("第 3 局，你握有后手 🔨，瞄准大本营投壶");
  } else if (scene === 2) {    // sweeping a running stone, brush trail behind
    const s = put("you", SHEET.centerX + 26, SHEET.teeY + 300);
    s.vx = -14; s.vy = -150; s.spin = -1; s.moving = true; s.crossedHog = true;
    for (let i = 0; i < 46; i++) {
      s.trail.push({ x: s.x + i * 0.7 + Math.sin(i / 6) * 3, y: s.y + i * 7.5, swept: i < 30, life: 1 - i / 60 });
    }
    game.activeStone = s; game.phase = "sliding"; game.sweeping = true; game.sweepEnergy = 0.85;
    game.thrown.you = 4;
    setStatus("扫冰！减小摩擦，让壶滑进大本营");
  } else {                     // end scored, scoreboard tells the story
    put("you", SHEET.centerX + 4, SHEET.teeY + 2);
    game.thrown = { you: 8, ai: 8 };
    game.endScores.push({ you: 2, ai: 0, hammer: "you" });
    game.score = { you: 5, ai: 2 };
    game.phase = "endOver";
    banner("第 3 局：你 得 2 分");
    setStatus("第 3 局：你 得 2 分，点击冰面进入下一局");
  }
  if (scene === 4) {           // championship final, last end, hammer in hand
    game.end = 4; game.score = { you: 5, ai: 5 };
    game.endScores.push({ you: 2, ai: 0, hammer: "you" });
    game.phase = "aim"; game.turn = "you"; game.aimAngle = -0.04; game.spin = 1; setSpin(1);
    banner("🏆 FINAL END · 决胜局");
    setStatus("Championship final: tied 5–5, you hold the hammer 🔨");
  }
  refreshPanels();
}

const demo = new URLSearchParams(location.search).get("demo");
if (demo) loadDemo(Number(demo));
else newMatch();
requestAnimationFrame(frame);
