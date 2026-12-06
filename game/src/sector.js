// Starward Survey — sector generation. From one seed this builds the whole
// chart: nine star systems laid out on the map, each with a star and two to
// four orbiting planets, and each planet either barren or hiding one of the
// discoveries the survey exists to catalogue.

import { DISCOVERY_GOAL } from './config.js';
import { chance, coinedName, intRange, makeRng, pick, range } from './random.js';

const SYSTEM_SYLLABLES = ['ka', 've', 'lor', 'mi', 'an', 'th', 'os', 'ur', 'ze', 'ph', 'ir', 'da', 'sol', 'ren', 'qui', 'ath', 'or', 'bel', 'nu', 'esh'];
const PLANET_SYLLABLES = ['a', 'e', 'i', 'o', 'u', 'ra', 'ke', 'mi', 'to', 'nu', 'sa', 'vel', 'ith', 'or', 'an', 'du', 'pi', 'ze'];
const STAR_KINDS = [
  { kind: 'amber dwarf', colour: '#ffcf7d', glow: 'rgba(255, 190, 90, 0.55)' },
  { kind: 'white giant', colour: '#eef4ff', glow: 'rgba(190, 215, 255, 0.55)' },
  { kind: 'ember red', colour: '#ff9a6b', glow: 'rgba(255, 120, 70, 0.5)' },
  { kind: 'pale blue', colour: '#a8ccff', glow: 'rgba(130, 170, 255, 0.5)' },
  { kind: 'verdant flare', colour: '#b8ffc9', glow: 'rgba(120, 255, 170, 0.45)' },
];

/** Planet archetypes: the palette and relief the renderer paints from. */
export const PLANET_TYPES = {
  terran:  { label: 'Terran',   base: '#3f8f5f', deep: '#1d5c46', light: '#9fe8b0', accent: '#e8f7c8' },
  ocean:   { label: 'Ocean',    base: '#2b6fd6', deep: '#123a7d', light: '#7fc4ff', accent: '#d8f6ff' },
  desert:  { label: 'Desert',   base: '#d9a45b', deep: '#9c6b32', light: '#ffe3a1', accent: '#fff3d0' },
  ice:     { label: 'Ice',      base: '#bfe6f2', deep: '#6fa8c4', light: '#ffffff', accent: '#e6fbff' },
  jungle:  { label: 'Jungle',   base: '#2e7d46', deep: '#14532d', light: '#86e39a', accent: '#f2ffb0' },
  lava:    { label: 'Lava',     base: '#4a2320', deep: '#200d0c', light: '#ff7a3c', accent: '#ffd23c' },
  crystal: { label: 'Crystal',  base: '#7a5fd0', deep: '#3d2a7a', light: '#c4a8ff', accent: '#ffe9fb' },
  giant:   { label: 'Gas giant', base: '#c98d5f', deep: '#8a5a34', light: '#ffd9a8', accent: '#fff0d8' },
  rock:    { label: 'Barren rock', base: '#8d8d99', deep: '#4c4c58', light: '#c9c9d4', accent: '#ececf2' },
};

/**
 * What a planet can hide. `surveyOnly` finds are completed by the scan itself;
 * the rest must be landed on, and yield a cargo item (or fuel, for a cache).
 */
export const DISCOVERY_KINDS = {
  ruins:   { title: 'Ancient Ruins',   glyph: '▲', cargo: 'Carved star-tablet',   minCredits: 40, maxCredits: 70, text: 'Toppled arches spell a star-chart older than every known civilisation.' },
  fauna:   { title: 'Skywhale Pod',    glyph: '●', cargo: 'Skywhale song-core',  minCredits: 30, maxCredits: 55, text: 'Six skywhales circle the upper clouds, singing in slow harmonics.' },
  vein:    { title: 'Iridium Vein',    glyph: '◆', cargo: 'Iridium ore crate',   minCredits: 25, maxCredits: 45, text: 'A bright seam of iridium runs the length of the canyon floor.' },
  signal:  { title: 'Phantom Signal',  glyph: '✦', surveyOnly: true,             minCredits: 55, maxCredits: 90, text: 'A repeating prime-number pulse, sourced to no transmitter we can find.' },
  wreck:   { title: 'Derelict Wreck',  glyph: '✚', cargo: 'Salvaged nav-core',   minCredits: 35, maxCredits: 60, text: 'A colony ship, cold for a century. Its nav-core still remembers its route.' },
  grove:   { title: 'Biolume Grove',   glyph: '❋', cargo: 'Biolume spore vial',  minCredits: 30, maxCredits: 50, text: 'A forest that lights itself, pulsing in time with the tide.' },
  cache:   { title: 'Fuel Cache',      glyph: '⬢', fuel: 30,                     minCredits: 4,  maxCredits: 10, text: 'A prospector\'s buried reserve, seals intact. The fuel is ours by salvage law.' },
};

const ROMAN = ['I', 'II', 'III', 'IV'];

/** One planet: an orbit, a painted face, and (usually) a secret. */
function makePlanet(rng, systemIndex, planetIndex) {
  const type = pick(rng, Object.keys(PLANET_TYPES));
  const roll = rng();
  let discovery = null;
  if (roll < 0.72) {
    const kind = pick(rng, Object.keys(DISCOVERY_KINDS));
    const table = DISCOVERY_KINDS[kind];
    discovery = {
      kind,
      title: table.title,
      credits: intRange(rng, table.minCredits, table.maxCredits),
    };
  }
  return {
    id: `${systemIndex}-${planetIndex}`,
    name: `${coinedName(rng, PLANET_SYLLABLES, 2, 3)} ${ROMAN[planetIndex % ROMAN.length]}`,
    type,
    orbitRadius: 118 + planetIndex * 62 + range(rng, -12, 12),
    orbitAngle: range(rng, 0, Math.PI * 2),
    orbitSpeed: range(rng, 0.008, 0.02) * (chance(rng, 0.25) ? -1 : 1),
    radius: type === 'giant' ? range(rng, 30, 38) : range(rng, 15, 25),
    seed: Math.floor(range(rng, 1, 1e9)),
    discovery,
    scanned: false,
    harvested: false,
  };
}

/** One star system: a point on the chart, a star, and its planets. */
function makeSystem(rng, index, x, y, role) {
  const star = role === 'heart'
    ? { kind: 'the Aurelian Core', colour: '#ffe9a8', glow: 'rgba(255, 220, 130, 0.8)' }
    : pick(rng, STAR_KINDS);
  const planetCount = role === 'heart' ? 2 : intRange(rng, 2, 4);
  const planets = [];
  for (let i = 0; i < planetCount; i += 1) planets.push(makePlanet(rng, index, i));
  return {
    id: index,
    name: role === 'home' ? 'Port Meridian' : role === 'heart' ? 'Aurelian Core' : coinedName(rng, SYSTEM_SYLLABLES, 2, 3),
    role,
    x,
    y,
    star,
    planets,
    visited: role === 'home',
  };
}

/**
 * Build the whole sector from a seed. Port Meridian (home, with the depot)
 * anchors the lower-left; the Aurelian Core waits at the far upper-right,
 * and the systems between are scattered with room to plan a route.
 */
export function generateSector(seed) {
  const rng = makeRng(seed * 7919 + 17);
  const spots = [
    { x: 0.13, y: 0.78, role: 'home' },
    { x: 0.30, y: 0.55, role: 'wild' },
    { x: 0.16, y: 0.32, role: 'wild' },
    { x: 0.44, y: 0.72, role: 'wild' },
    { x: 0.47, y: 0.38, role: 'wild' },
    { x: 0.63, y: 0.58, role: 'wild' },
    { x: 0.60, y: 0.20, role: 'wild' },
    { x: 0.79, y: 0.40, role: 'wild' },
    { x: 0.86, y: 0.16, role: 'heart' },
  ];
  const systems = spots.map((spot, index) => makeSystem(
    rng,
    index,
    spot.x + range(rng, -0.02, 0.02),
    spot.y + range(rng, -0.02, 0.02),
    spot.role,
  ));
  // The survey must always be winnable: guarantee enough catalogued finds.
  let finds = 0;
  for (const system of systems) for (const planet of system.planets) if (planet.discovery) finds += 1;
  const rngFix = makeRng(seed * 31 + 5);
  for (const system of systems) {
    if (finds >= DISCOVERY_GOAL + 4) break;
    for (const planet of system.planets) {
      if (finds >= DISCOVERY_GOAL + 4) break;
      if (!planet.discovery) {
        const kind = pick(rngFix, ['ruins', 'fauna', 'vein', 'wreck', 'grove']);
        planet.discovery = { kind, title: DISCOVERY_KINDS[kind].title, credits: intRange(rngFix, DISCOVERY_KINDS[kind].minCredits, DISCOVERY_KINDS[kind].maxCredits) };
        finds += 1;
      }
    }
  }
  return {
    systems,
    homeId: systems.find((s) => s.role === 'home').id,
    heartId: systems.find((s) => s.role === 'heart').id,
  };
}

/** The planet's current centre in system view, from the survey clock. */
export function planetPosition(planet, time) {
  const angle = planet.orbitAngle + time * planet.orbitSpeed;
  return {
    x: 470 + Math.cos(angle) * planet.orbitRadius,
    y: 356 + Math.sin(angle) * planet.orbitRadius * 0.82,
    angle,
  };
}
