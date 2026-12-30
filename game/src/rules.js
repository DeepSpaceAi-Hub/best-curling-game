// Curling rules: scoring an end, hammer rotation, free-guard-zone
// protection (simplified) and reading the current situation.

import { SHEET, distanceToTee } from "./config.js";

// Stones counting in the house, closest first.
export function houseStones(stones) {
  return stones
    .filter((s) => !s.removed && distanceToTee(s) <= SHEET.houseRadius + SHEET.stoneRadius * 0.4)
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
}

// Score an end: only the team with the closest stone scores, one point for
// each of its stones closer than the opponent's best. Blank end = 0-0.
export function scoreEnd(stones) {
  const inHouse = houseStones(stones);
  if (inHouse.length === 0) return { winner: null, points: 0 };
  const winner = inHouse[0].team;
  const opponentBest = inHouse.find((s) => s.team !== winner);
  const limit = opponentBest ? distanceToTee(opponentBest) : Infinity;
  const points = inHouse.filter((s) => s.team === winner && distanceToTee(s) < limit).length;
  return { winner, points };
}

// Who is lying shot right now, and by how much. Drives the situation panel.
export function currentShot(stones) {
  const inHouse = houseStones(stones);
  if (inHouse.length === 0) return { team: null, count: 0 };
  const team = inHouse[0].team;
  const opponentBest = inHouse.find((s) => s.team !== team);
  const limit = opponentBest ? distanceToTee(opponentBest) : Infinity;
  const count = inHouse.filter((s) => s.team === team && distanceToTee(s) < limit).length;
  return { team, count, closest: inHouse[0] };
}

// Free guard zone: between the hog line and the tee line, outside the house.
// Simplified protection: before the 6th stone of the end, an opponent guard
// there cannot be removed; the game restores it (see main.js).
export function isProtectedGuard(stone, stonesThrownThisEnd, throwingTeam) {
  if (stone.team === throwingTeam || stonesThrownThisEnd >= 5) return false;
  const inZone = stone.y < SHEET.hogY && stone.y > SHEET.teeY;
  return inZone && distanceToTee(stone) > SHEET.houseRadius;
}

// Hammer (last stone) goes to the team that did not score; on a blank end
// the hammer stays where it was. This last-stone advantage is the heart
// of curling strategy.
export function nextHammer(currentHammer, endResult) {
  if (!endResult.winner) return currentHammer;
  return endResult.winner === "you" ? "ai" : "you";
}

export function otherTeam(team) {
  return team === "you" ? "ai" : "you";
}
