// Starward Survey — the screenshot scenes behind ?shot=start|play|map|end.
// Each stages a real game state (the same rules, the same sector a player
// would meet) and, for the play scene, flies the ship with a small pilot,
// so every frame is the game itself and the same seed gives the same frame.

import { DISCOVERY_KINDS, planetPosition } from './sector.js';
import { logDiscovery } from './state.js';

/** Mark the first `count` discoveries in the sector as catalogued, with log lines. */
function prefillSurvey(state, count) {
  let done = 0;
  for (const system of state.sector.systems) {
    for (const planet of system.planets) {
      if (done >= count) return;
      if (!planet.discovery) continue;
      planet.scanned = true;
      planet.harvested = true;
      const table = DISCOVERY_KINDS[planet.discovery.kind];
      state.discoveries += 1;
      state.credits += planet.discovery.credits;
      if (table.cargo && state.cargo.length < state.cargoMax) state.cargo.push(table.cargo);
      logDiscovery(state, `${table.title} — ${planet.name}`, system.name, table.text);
      done += 1;
    }
  }
}

/** start: the title screen, backdrop planets turning, log still a promise. */
function stageStart(state) {
  state.screen = 'title';
  state.time = 6;
}

/** play: mid-survey in a rich system, a scan half-run on a promising world. */
function stagePlay(state) {
  prefillSurvey(state, 4);
  state.fuel = 68;
  state.credits = 164;
  // A mid-chart system with at least one unscanned discovery to work on.
  const system = state.sector.systems.find((s) => s.role === 'wild'
    && s.planets.some((p) => p.discovery && !p.scanned)) ?? state.sector.systems[3];
  state.currentSystemId = system.id;
  state.selectedSystemId = system.id;
  system.visited = true;
  state.time = 26;
  const target = system.planets.find((p) => p.discovery && !p.scanned);
  const pos = planetPosition(target, state.time);
  state.ship.x = pos.x - 118;
  state.ship.y = pos.y + 64;
  state.ship.vx = 26;
  state.ship.vy = -12;
  state.ship.angle = Math.atan2(pos.y - state.ship.y, pos.x - state.ship.x);
  state.scan = { planetId: target.id, progress: 0.55 };
  state.shotTargetId = target.id;
  state.screen = 'system';
}

/** map: the chart mid-voyage, a route plotted onward from a surveyed system. */
function stageMap(state) {
  prefillSurvey(state, 6);
  state.fuel = 74;
  state.credits = 212;
  state.discoveries = Math.max(state.discoveries, 6);
  const here = state.sector.systems[4];
  state.currentSystemId = here.id;
  here.visited = true;
  state.sector.systems[1].visited = true;
  state.sector.systems[3].visited = true;
  state.selectedSystemId = state.sector.systems[7].id;
  state.jumps = 4;
  state.screen = 'map';
}

/** end: the survey complete, the Core archive open. */
function stageEnd(state) {
  prefillSurvey(state, 13);
  state.discoveries = Math.max(state.discoveries, 13);
  state.credits = 486;
  state.jumps = 11;
  state.cargo = [];
  state.currentSystemId = state.sector.heartId;
  state.time = 40;
  state.screen = 'win';
}

/** Set `state` to the named scene; unknown names stage the title. */
export function stageShot(state, name) {
  if (name === 'play') stagePlay(state);
  else if (name === 'map') stageMap(state);
  else if (name === 'end') stageEnd(state);
  else stageStart(state);
}

/**
 * The play scene's pilot: steer for the scan target and burn gently, so the
 * frame catches the Kestrel under thrust with a scan already answering.
 */
export function shotPilot(state) {
  const system = state.sector.systems[state.currentSystemId];
  const target = system.planets.find((p) => p.id === state.shotTargetId);
  if (!target) return { rotate: 0, thrust: false };
  const pos = planetPosition(target, state.time);
  const wanted = Math.atan2(pos.y - state.ship.y, pos.x - state.ship.x);
  let diff = wanted - state.ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return {
    rotate: diff > 0.06 ? 1 : diff < -0.06 ? -1 : 0,
    thrust: Math.abs(diff) < 0.5,
  };
}
