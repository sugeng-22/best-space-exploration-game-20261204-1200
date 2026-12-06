// Starward Survey — the game's state and its rules: what the ship carries,
// what a jump costs, what a scan finds, what landing yields, and how the
// survey is won. The renderer only reads this; the loop only calls these.

import { DEPOT, DISCOVERY_GOAL, JUMP, SHIP, SURVEY } from './config.js';
import { DISCOVERY_KINDS, generateSector, planetPosition } from './sector.js';

/** A fresh survey: at Port Meridian, tanks nearly full, log empty. */
export function createGame(seed) {
  const sector = generateSector(seed);
  return {
    seed,
    sector,
    screen: 'title', // title | map | system | depot | win | stranded
    time: 0,
    currentSystemId: sector.homeId,
    selectedSystemId: sector.homeId,
    ship: { x: 240, y: 520, vx: 0, vy: 0, angle: -0.7 },
    fuel: SHIP.startFuel,
    maxFuel: SHIP.startMaxFuel,
    credits: SHIP.startCredits,
    cargo: [],
    cargoMax: SHIP.startCargoMax,
    discoveries: 0,
    jumps: 0,
    upgrades: { tank: false, hold: false, engine: false, scanner: false },
    log: [{ title: 'Survey commissioned', system: 'Port Meridian', text: 'Catalogue the Reach, then bring the log to the Aurelian Core.' }],
    scan: null, // { planetId, progress } while a scan is running
    message: '',
    messageTime: 0,
    strandedTime: 0,
    thrusting: false,
    particles: [],
  };
}

export function currentSystem(state) {
  return state.sector.systems[state.currentSystemId];
}

/** Fuel for a jump between two systems, after the engine upgrade's discount. */
export function jumpCost(state, fromId, toId) {
  const a = state.sector.systems[fromId];
  const b = state.sector.systems[toId];
  const distance = Math.hypot(a.x - b.x, a.y - b.y);
  let cost = Math.round(JUMP.minCost + distance * JUMP.fuelPerUnit * 3.1);
  cost = Math.min(JUMP.maxCost, cost);
  if (state.upgrades.engine) cost = Math.ceil(cost * 0.75);
  return cost;
}

/** Say something on the message line for a few seconds. */
export function announce(state, text) {
  state.message = text;
  state.messageTime = 4.2;
}

/** Add a line to the survey log (newest first). */
export function logDiscovery(state, title, systemName, text) {
  state.log.unshift({ title, system: systemName, text });
}

/**
 * Jump the ship to another system. Returns true when the jump happened.
 * Arriving home deposits the cargo hold for a bonus; arriving at the Core
 * with a full catalogue wins the survey.
 */
export function jumpTo(state, targetId) {
  if (targetId === state.currentSystemId) return false;
  const cost = jumpCost(state, state.currentSystemId, targetId);
  if (state.fuel < cost) {
    announce(state, `Not enough fuel — the jump needs ${cost}, the tank holds ${Math.floor(state.fuel)}.`);
    return false;
  }
  state.fuel -= cost;
  state.jumps += 1;
  state.currentSystemId = targetId;
  state.selectedSystemId = targetId;
  const target = state.sector.systems[targetId];
  target.visited = true;
  state.scan = null;
  state.ship.x = 150;
  state.ship.y = 600;
  state.ship.vx = 46;
  state.ship.vy = -30;
  state.ship.angle = -0.6;
  if (target.role === 'home') depositCargo(state);
  if (target.role === 'heart') {
    if (state.discoveries >= DISCOVERY_GOAL) {
      state.screen = 'win';
    } else {
      announce(state, `The Core's archive is sealed — it opens at ${DISCOVERY_GOAL} discoveries. You carry ${state.discoveries}.`);
    }
  }
  return true;
}

/** Sell the hold's contents at Port Meridian: credits per item, hold freed. */
export function depositCargo(state) {
  if (state.cargo.length === 0) return;
  const bonus = state.cargo.length * 6;
  state.credits += bonus;
  announce(state, `Cargo deposited at Port Meridian: ${state.cargo.length} finds logged, +${bonus} credits handling bonus.`);
  state.cargo = [];
}

/** The planet nearest the ship that can be scanned right now, or null. */
export function scannablePlanet(state) {
  const system = currentSystem(state);
  const range = SURVEY.scanRange * (state.upgrades.scanner ? 1.7 : 1);
  let best = null;
  let bestDistance = Infinity;
  for (const planet of system.planets) {
    if (planet.scanned) continue;
    const pos = planetPosition(planet, state.time);
    const d = Math.hypot(pos.x - state.ship.x, pos.y - state.ship.y);
    if (d < range && d < bestDistance) { best = planet; bestDistance = d; }
  }
  return best;
}

/** The scanned planet nearest the ship that can be landed on, or null. */
export function landablePlanet(state) {
  const system = currentSystem(state);
  let best = null;
  let bestDistance = Infinity;
  for (const planet of system.planets) {
    if (!planet.scanned || planet.harvested || !planet.discovery) continue;
    if (DISCOVERY_KINDS[planet.discovery.kind].surveyOnly) continue;
    const pos = planetPosition(planet, state.time);
    const d = Math.hypot(pos.x - state.ship.x, pos.y - state.ship.y);
    if (d < SURVEY.landRange + planet.radius && d < bestDistance) { best = planet; bestDistance = d; }
  }
  return best;
}

/** Finish a scan of a planet: reveal what it hides (or that it hides nothing). */
export function completeScan(state, planet) {
  planet.scanned = true;
  const system = currentSystem(state);
  if (!planet.discovery) {
    logDiscovery(state, `${planet.name} surveyed`, system.name, 'Barren. Nothing here but weather and stone.');
    announce(state, `${planet.name}: barren — nothing to catalogue.`);
    return 'barren';
  }
  const table = DISCOVERY_KINDS[planet.discovery.kind];
  if (table.surveyOnly) {
    planet.harvested = true;
    state.discoveries += 1;
    state.credits += planet.discovery.credits;
    logDiscovery(state, `${table.title} — ${planet.name}`, system.name, `${table.text} (+${planet.discovery.credits} credits)`);
    announce(state, `Catalogued: ${table.title}. +${planet.discovery.credits} credits.`);
    return 'catalogued';
  }
  announce(state, `${planet.name} hides a ${table.title.toLowerCase()} — close in and press E to land.`);
  return 'found';
}

/** Land on a scanned planet and take what it offers. */
export function landOnPlanet(state, planet) {
  const table = DISCOVERY_KINDS[planet.discovery.kind];
  const system = currentSystem(state);
  if (table.fuel) {
    planet.harvested = true;
    state.discoveries += 1;
    state.fuel = Math.min(state.maxFuel, state.fuel + table.fuel);
    state.credits += planet.discovery.credits;
    logDiscovery(state, `${table.title} — ${planet.name}`, system.name, `${table.text} (+${table.fuel} fuel)`);
    announce(state, `Fuel cache recovered: +${table.fuel} fuel.`);
    return true;
  }
  if (state.cargo.length >= state.cargoMax) {
    announce(state, 'Cargo hold full — deposit at Port Meridian before landing for more.');
    return false;
  }
  planet.harvested = true;
  state.discoveries += 1;
  state.cargo.push(table.cargo);
  state.credits += planet.discovery.credits;
  logDiscovery(state, `${table.title} — ${planet.name}`, system.name, `${table.text} (+${planet.discovery.credits} credits, cargo: ${table.cargo})`);
  announce(state, `Catalogued: ${table.title}. +${planet.discovery.credits} credits.`);
  return true;
}

/** Buy fuel at the depot: as much as the tank and the purse allow. */
export function refuel(state) {
  const missing = state.maxFuel - state.fuel;
  const affordable = state.credits * DEPOT.fuelPerCredit;
  const amount = Math.min(missing, affordable);
  if (amount <= 0) {
    announce(state, amount === 0 && missing <= 0 ? 'Tanks already full.' : 'No credits for fuel.');
    return;
  }
  state.fuel += amount;
  state.credits -= Math.ceil(amount / DEPOT.fuelPerCredit);
  announce(state, `Refuelled ${Math.round(amount)} units.`);
}

/** Buy one upgrade at the depot. Returns true on purchase. */
export function buyUpgrade(state, key) {
  const spec = DEPOT.upgrades[key];
  if (!spec || state.upgrades[key]) return false;
  if (state.credits < spec.cost) {
    announce(state, `${spec.name} costs ${spec.cost} credits — you hold ${state.credits}.`);
    return false;
  }
  state.credits -= spec.cost;
  state.upgrades[key] = true;
  if (key === 'tank') state.maxFuel += 40;
  if (key === 'hold') state.cargoMax += 4;
  announce(state, `${spec.name} fitted.`);
  return true;
}

/** Distress rescue: tow home at the price of half the purse. */
export function distressRescue(state) {
  state.credits = Math.floor(state.credits / 2);
  state.currentSystemId = state.sector.homeId;
  state.selectedSystemId = state.sector.homeId;
  state.fuel = Math.round(state.maxFuel * 0.3);
  state.ship.x = 240;
  state.ship.y = 520;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.strandedTime = 0;
  state.screen = 'system';
  announce(state, 'The Meridian tow-service leaves you half your credits and a third of a tank.');
}
