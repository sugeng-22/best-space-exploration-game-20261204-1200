// Starward Survey — boot and the fixed-step loop. This wires the sector,
// state, input, sound and renderer together: flight physics with thrust and
// drift in system view, scanning and landing, the chart, the depot, and the
// win and stranded screens. ?seed= picks the sector; ?shot= stages a scene.

import { SHIP, STEP, SURVEY, VIEW } from './config.js';
import { planetPosition } from './sector.js';
import {
  announce, buyUpgrade, completeScan, createGame, currentSystem, distressRescue,
  jumpTo, landablePlanet, landOnPlanet, refuel, scannablePlanet,
} from './state.js';
import { createInput } from './input.js';
import { discoveryChime, jumpSound, scanPing, uiBlip, warningBuzz } from './audio.js';
import { FIELD_W, drawGame } from './render.js';
import { shotPilot, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
const shotName = params.get('shot');

let state = createGame(seed);
if (shotName) stageShot(state, shotName);

// Letterboxed scaling: the logical 1280x720 field is centred in the window.
let viewScale = 1;
let viewX = 0;
let viewY = 0;
function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  viewScale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  viewX = (canvas.width - VIEW.width * viewScale) / 2;
  viewY = (canvas.height - VIEW.height * viewScale) / 2;
}
window.addEventListener('resize', resize);
resize();

const input = createInput(canvas, (event) => {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left - viewX) / viewScale,
    y: (event.clientY - rect.top - viewY) / viewScale,
  };
});

/** Where a system sits on the chart, matching render.js's chart layout. */
function chartXY(system) {
  return { x: 90 + system.x * 880, y: 92 + system.y * 520 };
}

let lastClick = { systemId: -1, at: 0 };

/** Handle the mouse on the chart: a click selects, a second click jumps. */
function handleChartClick() {
  const mouse = input.mouse();
  if (!mouse.clicked) return;
  input.clearClick();
  let nearest = null;
  let nearestDistance = 46;
  for (const system of state.sector.systems) {
    const p = chartXY(system);
    const d = Math.hypot(p.x - mouse.x, p.y - mouse.y);
    if (d < nearestDistance) { nearest = system; nearestDistance = d; }
  }
  if (!nearest) return;
  const now = performance.now();
  if (lastClick.systemId === nearest.id && now - lastClick.at < 450 && nearest.id !== state.currentSystemId) {
    tryJump(nearest.id);
  } else {
    state.selectedSystemId = nearest.id;
    uiBlip();
  }
  lastClick = { systemId: nearest.id, at: now };
}

/** Jump if the tank allows, with the drive's sound; complain if it cannot. */
function tryJump(targetId) {
  if (jumpTo(state, targetId)) {
    jumpSound();
    state.screen = 'system';
  } else {
    warningBuzz();
  }
}

/** Spawn one exhaust mote behind the ship. */
function spawnExhaust() {
  const ship = state.ship;
  const back = ship.angle + Math.PI;
  state.particles.push({
    x: ship.x + Math.cos(back) * 14,
    y: ship.y + Math.sin(back) * 14,
    vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 14,
    vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 14,
    life: 0.55,
    maxLife: 0.55,
    size: 3.2,
    colour: 'rgba(255, 176, 92, A)',
  });
}

/** Flight: rotation, thrust, gravity, drift, bounds and planet bumps. */
function stepFlight(dt, intent) {
  const ship = state.ship;
  ship.angle += intent.rotate * SHIP.turnRate * dt;
  state.thrusting = false;
  if (intent.thrust && state.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.thrustFuelPerSecond * dt);
    state.thrusting = true;
    spawnExhaust();
    if (Math.random() < 0.5) spawnExhaust();
  }
  if (intent.brake) {
    const slow = Math.exp(-2.4 * dt);
    ship.vx *= slow;
    ship.vy *= slow;
  }
  // The star's gentle pull — enough to bend a course, never to trap it.
  const dx = 470 - ship.x;
  const dy = 356 - ship.y;
  const dist = Math.max(70, Math.hypot(dx, dy));
  const pull = 2400 / dist;
  ship.vx += (dx / dist) * pull * dt;
  ship.vy += (dy / dist) * pull * dt;
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Field bounds: a soft bounce off the chart's edge and the log panel.
  if (ship.x < 22) { ship.x = 22; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > FIELD_W - 22) { ship.x = FIELD_W - 22; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 66) { ship.y = 66; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > VIEW.height - 22) { ship.y = VIEW.height - 22; ship.vy = -Math.abs(ship.vy) * 0.5; }
  // Planets are solid: bump off them without damage.
  for (const planet of currentSystem(state).planets) {
    const pos = planetPosition(planet, state.time);
    const d = Math.hypot(ship.x - pos.x, ship.y - pos.y);
    const min = planet.radius + SHIP.radius;
    if (d > 0.01 && d < min) {
      const nx = (ship.x - pos.x) / d;
      const ny = (ship.y - pos.y) / d;
      ship.x = pos.x + nx * min;
      ship.y = pos.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) { ship.vx -= into * nx * 1.4; ship.vy -= into * ny * 1.4; }
    }
  }
}

/** Scanning: hold range while the sweep completes, or lose the lock. */
function stepScan(dt) {
  if (!state.scan) return;
  const planet = currentSystem(state).planets.find((p) => p.id === state.scan.planetId);
  if (!planet) { state.scan = null; return; }
  const pos = planetPosition(planet, state.time);
  const range = SURVEY.scanRange * (state.upgrades.scanner ? 1.7 : 1);
  if (Math.hypot(pos.x - state.ship.x, pos.y - state.ship.y) > range * 1.25) {
    state.scan = null;
    announce(state, 'Scan lost — the planet drifted out of range.');
    return;
  }
  const seconds = SURVEY.scanSeconds * (state.upgrades.scanner ? 0.5 : 1);
  state.scan.progress += dt / seconds;
  state.scan.pingAt = (state.scan.pingAt ?? 0) + dt;
  if (state.scan.pingAt > 0.18) {
    state.scan.pingAt = 0;
    scanPing(state.scan.progress);
  }
  if (state.scan.progress >= 1) {
    state.scan = null;
    const outcome = completeScan(state, planet);
    if (outcome !== 'barren') discoveryChime();
  }
}

/** The context prompt and the E key: scan what is near, land on what is found. */
function stepSurvey(dt, presses) {
  stepScan(dt);
  const landable = landablePlanet(state);
  const scannable = state.scan ? null : scannablePlanet(state);
  if (state.scan) {
    const planet = currentSystem(state).planets.find((p) => p.id === state.scan.planetId);
    state.prompt = planet ? `Scanning ${planet.name}… ${Math.floor(state.scan.progress * 100)}%` : '';
  } else if (landable) {
    state.prompt = `E — Land on ${landable.name} (${landable.discovery.title})`;
  } else if (scannable) {
    state.prompt = `E — Scan ${scannable.name}`;
  } else {
    state.prompt = '';
  }
  if (!presses.includes('KeyE')) return;
  if (landable) {
    if (landOnPlanet(state, landable)) discoveryChime();
    else warningBuzz();
  } else if (scannable) {
    state.scan = { planetId: scannable.id, progress: 0, pingAt: 0 };
    scanPing(0);
  }
}

/** One fixed step of the whole game. */
function step(dt) {
  state.time += dt;
  if (state.messageTime > 0) state.messageTime -= dt;
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  const presses = input.takePresses();

  if (state.screen === 'title') {
    if (presses.includes('Enter')) { state.screen = 'system'; uiBlip(); }
    return;
  }
  if (state.screen === 'win') {
    if (presses.includes('Enter')) {
      state = createGame(state.seed + 1);
      state.screen = 'system';
    }
    return;
  }
  if (state.screen === 'stranded') {
    if (presses.includes('KeyX')) distressRescue(state);
    return;
  }
  if (state.screen === 'map') {
    handleChartClick();
    if (presses.includes('Enter')) tryJump(state.selectedSystemId);
    if (presses.includes('KeyM') || presses.includes('Escape')) state.screen = 'system';
    return;
  }
  if (state.screen === 'depot') {
    if (presses.includes('KeyR')) { refuel(state); uiBlip(); }
    const keys = ['tank', 'hold', 'engine', 'scanner'];
    keys.forEach((key, i) => {
      if (presses.includes(`Digit${i + 1}`)) {
        if (buyUpgrade(state, key)) uiBlip();
        else warningBuzz();
      }
    });
    if (presses.includes('KeyB') || presses.includes('Escape')) state.screen = 'system';
    return;
  }
  // System view.
  let intent;
  if (shotName === 'play' && state.shotTargetId) {
    intent = { ...shotPilot(state), brake: false };
  } else {
    intent = {
      rotate: (input.down('KeyA', 'ArrowLeft') ? -1 : 0) + (input.down('KeyD', 'ArrowRight') ? 1 : 0),
      thrust: input.down('KeyW', 'ArrowUp'),
      brake: input.down('KeyS', 'ArrowDown'),
    };
  }
  stepFlight(dt, intent);
  stepSurvey(dt, presses);
  if (presses.includes('KeyM')) state.screen = 'map';
  if (presses.includes('KeyB') && currentSystem(state).role === 'home') state.screen = 'depot';
  // Adrift check: dry tanks and no way on means the tow-service.
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (state.fuel <= 0.05 && speed < 9) {
    state.strandedTime += dt;
    if (state.strandedTime > 2.2) state.screen = 'stranded';
  } else {
    state.strandedTime = 0;
  }
}

/** Draw one frame, letterboxed into the window. */
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#02030a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(viewScale, 0, 0, viewScale, viewX, viewY);
  drawGame(ctx, state);
  if (status) status.textContent = `Starward Survey — ${state.screen} screen, ${state.discoveries} of 12 discoveries, fuel ${Math.floor(state.fuel)}.`;
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  accumulator += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (accumulator >= STEP) {
    step(STEP);
    accumulator -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
