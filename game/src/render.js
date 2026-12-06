// Starward Survey — everything the player sees. Canvas only, no images:
// layered starfields and nebulae, planets painted per archetype from their
// own seeds, the survey ship Kestrel, the sector chart, the HUD with its
// fuel gauge, and the survey log panel that rides the right of the screen.

import { DEPOT, DISCOVERY_GOAL, INK, VIEW } from './config.js';
import { makeRng } from './random.js';
import { DISCOVERY_KINDS, PLANET_TYPES, planetPosition } from './sector.js';
import { currentSystem, jumpCost } from './state.js';

export const SCREEN_W = VIEW.width;
export const SCREEN_H = VIEW.height;
/** The system view's flying field; the log panel owns the rest. */
export const FIELD_W = 948;
const STAR_X = 470;
const STAR_Y = 356;

const FONT_BODY = '14px system-ui, "Segoe UI", sans-serif';
const FONT_SMALL = '12px system-ui, "Segoe UI", sans-serif';
const FONT_TITLE = '700 52px Georgia, "Times New Roman", serif';
const FONT_HEAD = '700 17px Georgia, "Times New Roman", serif';

/** Word-wrap `text` to `maxWidth`; returns the lines. */
function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** A rounded panel with the survey's brass-and-teal trim. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = INK.panel;
  ctx.strokeStyle = INK.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

/** The starfield and nebula behind a system, fixed by the system's seed. */
export function drawBackdrop(ctx, state, system) {
  ctx.fillStyle = INK.space;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  const rng = makeRng(state.seed * 131 + system.id * 17 + 3);
  // Nebula washes: big, soft, hue-shifted per system.
  const hues = [222, 268, 196, 318, 168];
  for (let i = 0; i < 5; i += 1) {
    const x = rng() * SCREEN_W;
    const y = rng() * SCREEN_H;
    const r = 190 + rng() * 260;
    const hue = hues[(system.id + i) % hues.length];
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `hsla(${hue}, 70%, 42%, 0.16)`);
    grad.addColorStop(1, 'hsla(240, 60%, 10%, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Three star layers; the brightest twinkle with the survey clock.
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [110, 70, 34][layer];
    for (let i = 0; i < count; i += 1) {
      const x = rng() * SCREEN_W;
      const y = rng() * SCREEN_H;
      const base = 0.35 + rng() * 0.6;
      const twinkle = layer === 2 ? 0.72 + 0.28 * Math.sin(state.time * 1.7 + rng() * 40) : 1;
      ctx.fillStyle = `rgba(230, 240, 255, ${(base * twinkle).toFixed(3)})`;
      const s = layer === 2 ? 2 : 1;
      ctx.fillRect(x, y, s, s);
      if (layer === 2 && rng() < 0.3) {
        ctx.fillRect(x - 2, y, 5, 1);
        ctx.fillRect(x, y - 2, 1, 5);
      }
    }
  }
}

/** Paint one planet from its archetype palette and its own seed. */
export function drawPlanet(ctx, planet, x, y, state) {
  const pal = PLANET_TYPES[planet.type];
  const r = planet.radius;
  const rng = makeRng(planet.seed);
  ctx.save();
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.5);
  halo.addColorStop(0, 'rgba(140, 200, 255, 0.20)');
  halo.addColorStop(1, 'rgba(140, 200, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
  ctx.fill();
  // The disc, lit from the upper left.
  const disc = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.15, x, y, r * 1.05);
  disc.addColorStop(0, pal.light);
  disc.addColorStop(0.45, pal.base);
  disc.addColorStop(1, pal.deep);
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  // Surface character per archetype.
  ctx.globalAlpha = 0.5;
  if (planet.type === 'giant') {
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 ? pal.deep : pal.light;
      const bandY = y - r + (i / 6) * r * 2 + Math.sin(i * 7.3) * 3;
      ctx.fillRect(x - r, bandY, r * 2, r * 0.22);
    }
  } else if (planet.type === 'lava') {
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i += 1) {
      ctx.beginPath();
      let cx = x - r + rng() * r * 0.7;
      let cy = y - r + rng() * r * 2;
      ctx.moveTo(cx, cy);
      for (let j = 0; j < 3; j += 1) { cx += rng() * r * 0.5; cy += (rng() - 0.5) * r * 0.5; ctx.lineTo(cx, cy); }
      ctx.stroke();
    }
  } else if (planet.type === 'crystal') {
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - r + rng() * r * 2, y - r + rng() * r * 2);
      ctx.lineTo(x - r + rng() * r * 2, y - r + rng() * r * 2);
      ctx.lineTo(x - r + rng() * r * 2, y - r + rng() * r * 2);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (planet.type === 'ice') {
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 8; i += 1) {
      ctx.beginPath();
      const cx = x - r + rng() * r * 2;
      const cy = y - r + rng() * r * 2;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (rng() - 0.5) * r * 0.9, cy + (rng() - 0.5) * r * 0.9);
      ctx.stroke();
    }
  } else {
    // Continents, dunes, groves, craters: soft seeded blobs.
    ctx.fillStyle = planet.type === 'rock' ? pal.deep : pal.accent;
    const blobs = planet.type === 'rock' ? 9 : 7;
    for (let i = 0; i < blobs; i += 1) {
      const bx = x + (rng() - 0.5) * r * 1.5;
      const by = y + (rng() - 0.5) * r * 1.5;
      const br = r * (0.14 + rng() * 0.3);
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Terminator shade on the lower right.
  const shade = ctx.createRadialGradient(x + r * 0.55, y + r * 0.6, r * 0.2, x, y, r * 1.35);
  shade.addColorStop(0, 'rgba(2, 4, 12, 0.42)');
  shade.addColorStop(1, 'rgba(2, 4, 12, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  if (planet.type === 'giant') {
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.18, r * 1.55, r * 0.36, -0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Survey markers and name.
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.dim;
  ctx.fillText(planet.name, x, y + r + 16);
  if (planet.harvested) {
    ctx.fillStyle = INK.teal;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('✓ catalogued', x, y - r - 10);
  } else if (planet.scanned && planet.discovery) {
    ctx.fillStyle = INK.accent;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(DISCOVERY_KINDS[planet.discovery.kind].glyph, x, y - r - 10);
  } else if (planet.scanned) {
    ctx.fillStyle = INK.dim;
    ctx.font = FONT_SMALL;
    ctx.fillText('barren', x, y - r - 10);
  }
  ctx.textAlign = 'left';
}

/** The Kestrel: a brass-nosed survey dart with swept wings and a lit keel. */
export function drawShip(ctx, ship, thrusting, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (thrusting) {
    const flick = 0.75 + Math.sin(time * 42) * 0.25;
    const flame = ctx.createLinearGradient(-14, 0, -14 - 26 * flick, 0);
    flame.addColorStop(0, 'rgba(255, 230, 160, 0.95)');
    flame.addColorStop(0.4, 'rgba(255, 150, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -4.5);
    ctx.lineTo(-14 - 26 * flick, 0);
    ctx.lineTo(-13, 4.5);
    ctx.closePath();
    ctx.fill();
  }
  const hull = ctx.createLinearGradient(0, -10, 0, 10);
  hull.addColorStop(0, '#f4e3bb');
  hull.addColorStop(0.5, '#c8a86a');
  hull.addColorStop(1, '#7d6435');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(18, 0);            // nose
  ctx.lineTo(2, -5);
  ctx.lineTo(-8, -15);          // port wing tip
  ctx.lineTo(-11, -4);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-11, 4);
  ctx.lineTo(-8, 15);           // starboard wing tip
  ctx.lineTo(2, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 28, 8, 0.65)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK.teal;
  ctx.fillRect(-11, -1.2, 6, 2.4);
  ctx.restore();
}

/** Exhaust motes and scan sparks, oldest fading out. */
function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour.replace('A', (a * 0.85).toFixed(3));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The top-left instrument cluster: fuel, credits, cargo, discoveries. */
function drawHud(ctx, state) {
  panel(ctx, 14, 12, 300, 108);
  ctx.fillStyle = INK.dim;
  ctx.font = FONT_SMALL;
  ctx.fillText('FUEL', 28, 36);
  ctx.fillText('CREDITS', 28, 84);
  ctx.fillText('CARGO', 168, 84);
  // Fuel gauge.
  const frac = Math.max(0, state.fuel / state.maxFuel);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(66, 25, 150, 12);
  ctx.fillStyle = frac < 0.22 ? INK.danger : INK.fuel;
  ctx.fillRect(66, 25, 150 * frac, 12);
  ctx.fillStyle = INK.text;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`${Math.floor(state.fuel)} / ${state.maxFuel}`, 224, 36);
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`${state.credits} cr`, 92, 84);
  ctx.fillText(`${state.cargo.length} / ${state.cargoMax}`, 214, 84);
  ctx.fillStyle = INK.dim;
  ctx.font = FONT_SMALL;
  ctx.fillText('DISCOVERIES', 28, 106);
  for (let i = 0; i < DISCOVERY_GOAL; i += 1) {
    ctx.fillStyle = i < state.discoveries ? INK.teal : 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(118 + i * 15, 101, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = INK.text;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`${state.discoveries} / ${DISCOVERY_GOAL}`, 118 + DISCOVERY_GOAL * 15 + 4, 106);
}

/** The right-hand survey log: the record the whole voyage is for. */
function drawLogPanel(ctx, state) {
  panel(ctx, FIELD_W + 8, 12, SCREEN_W - FIELD_W - 22, SCREEN_H - 24);
  const x = FIELD_W + 26;
  ctx.fillStyle = INK.accent;
  ctx.font = FONT_HEAD;
  ctx.fillText('SURVEY LOG', x, 44);
  ctx.fillStyle = INK.dim;
  ctx.font = FONT_SMALL;
  ctx.fillText('SV Kestrel — Veiled Reach survey', x, 64);
  ctx.strokeStyle = INK.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x, 76);
  ctx.lineTo(SCREEN_W - 40, 76);
  ctx.stroke();
  let y = 102;
  for (const entry of state.log.slice(0, 6)) {
    if (y > SCREEN_H - 60) break;
    ctx.fillStyle = INK.text;
    ctx.font = '700 13px system-ui, sans-serif';
    for (const line of wrap(ctx, entry.title, 268).slice(0, 2)) { ctx.fillText(line, x, y); y += 16; }
    ctx.fillStyle = INK.teal;
    ctx.font = FONT_SMALL;
    ctx.fillText(entry.system, x, y);
    y += 15;
    ctx.fillStyle = INK.dim;
    for (const line of wrap(ctx, entry.text, 268).slice(0, 3)) { ctx.fillText(line, x, y); y += 15; }
    y += 12;
  }
}

/** The system view: star, orbits, planets, ship, instruments, log. */
export function drawSystem(ctx, state) {
  const system = currentSystem(state);
  drawBackdrop(ctx, state, system);
  // The star, with a breathing corona.
  const pulse = 1 + Math.sin(state.time * 0.9) * 0.04;
  const corona = ctx.createRadialGradient(STAR_X, STAR_Y, 6, STAR_X, STAR_Y, 74 * pulse);
  corona.addColorStop(0, system.star.glow);
  corona.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(STAR_X, STAR_Y, 74 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = system.star.colour;
  ctx.beginPath();
  ctx.arc(STAR_X, STAR_Y, 21, 0, Math.PI * 2);
  ctx.fill();
  // Orbit paths, then planets.
  ctx.strokeStyle = 'rgba(150, 190, 220, 0.13)';
  ctx.lineWidth = 1;
  for (const planet of system.planets) {
    ctx.beginPath();
    ctx.ellipse(STAR_X, STAR_Y, planet.orbitRadius, planet.orbitRadius * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const planet of system.planets) {
    const pos = planetPosition(planet, state.time);
    drawPlanet(ctx, planet, pos.x, pos.y, state);
    if (state.scan && state.scan.planetId === planet.id) {
      const sweep = (state.time * 1.4) % 1;
      ctx.strokeStyle = 'rgba(95, 227, 192, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, planet.radius + 8 + sweep * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, planet.radius + 14, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      ctx.stroke();
    }
  }
  drawParticles(ctx, state);
  drawShip(ctx, state.ship, state.thrusting, state.time);
  drawHud(ctx, state);
  drawLogPanel(ctx, state);
  // System name and star kind, top centre of the field.
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.text;
  ctx.font = FONT_HEAD;
  ctx.fillText(system.name, STAR_X, 36);
  ctx.fillStyle = INK.dim;
  ctx.font = FONT_SMALL;
  ctx.fillText(`${system.star.kind} · ${system.planets.length} planets${system.role === 'home' ? ' · depot port' : ''}${system.role === 'heart' ? ' · the Sector Heart' : ''}`, STAR_X, 54);
  ctx.textAlign = 'left';
  drawPrompts(ctx, state);
}

/** Message line, context prompt and the control hints, low on the field. */
function drawPrompts(ctx, state) {
  ctx.textAlign = 'center';
  if (state.messageTime > 0 && state.message) {
    ctx.font = '600 14px system-ui, sans-serif';
    const w = ctx.measureText(state.message).width + 28;
    panel(ctx, STAR_X - w / 2, SCREEN_H - 118, w, 30);
    ctx.fillStyle = INK.accent;
    ctx.fillText(state.message, STAR_X, SCREEN_H - 98);
  }
  if (state.prompt) {
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillStyle = INK.teal;
    ctx.fillText(state.prompt, STAR_X, SCREEN_H - 62);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(190, 214, 232, 0.62)';
  ctx.font = FONT_SMALL;
  const home = currentSystem(state).role === 'home';
  ctx.fillText(`W/↑ thrust · A D steer · S brake · E scan / land · M star chart${home ? ' · B depot' : ''}`, 16, SCREEN_H - 14);
}

/** The sector chart: systems, routes, selection and the jump quote. */
export function drawMap(ctx, state) {
  drawBackdrop(ctx, state, currentSystem(state));
  ctx.fillStyle = INK.text;
  ctx.font = FONT_HEAD;
  ctx.textAlign = 'center';
  ctx.fillText('THE VEILED REACH — SECTOR CHART', SCREEN_W / 2, 40);
  ctx.fillStyle = INK.dim;
  ctx.font = FONT_SMALL;
  ctx.fillText('Click a system to select it · ENTER or double-click to jump · fuel is charged by distance', SCREEN_W / 2, 60);
  ctx.textAlign = 'left';
  const toXY = (s) => ({ x: 90 + s.x * 880, y: 92 + s.y * 520 });
  // Neighbour web.
  ctx.strokeStyle = 'rgba(140, 180, 210, 0.14)';
  ctx.lineWidth = 1;
  for (const a of state.sector.systems) {
    const near = [...state.sector.systems]
      .filter((b) => b.id !== a.id)
      .sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))
      .slice(0, 2);
    for (const b of near) {
      const pa = toXY(a);
      const pb = toXY(b);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }
  // The plotted route to the selection.
  const from = toXY(currentSystem(state));
  const selected = state.sector.systems[state.selectedSystemId];
  const to = toXY(selected);
  if (selected.id !== state.currentSystemId) {
    ctx.strokeStyle = 'rgba(255, 217, 138, 0.8)';
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const system of state.sector.systems) {
    const p = toXY(system);
    const isCurrent = system.id === state.currentSystemId;
    const isSelected = system.id === state.selectedSystemId;
    const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
    glow.addColorStop(0, system.star.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = system.star.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, system.role === 'heart' ? 9 : 6.5, 0, Math.PI * 2);
    ctx.fill();
    if (isSelected) {
      ctx.strokeStyle = INK.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = isCurrent || isSelected ? '700 13px system-ui, sans-serif' : FONT_SMALL;
    ctx.fillStyle = isCurrent ? INK.teal : INK.text;
    ctx.fillText(system.name, p.x, p.y - 20);
    ctx.font = FONT_SMALL;
    ctx.fillStyle = INK.dim;
    const surveyed = system.planets.filter((pl) => pl.scanned).length;
    ctx.fillText(system.visited ? `${surveyed}/${system.planets.length} surveyed` : 'uncharted', p.x, p.y + 28);
    if (system.role === 'heart') {
      ctx.fillStyle = INK.accent;
      ctx.fillText('✦ SECTOR HEART', p.x, p.y + 44);
    }
    if (isCurrent) {
      ctx.fillStyle = INK.teal;
      ctx.fillText('▲ KESTREL', p.x, p.y + 44 + (system.role === 'heart' ? 15 : 0));
    }
    ctx.textAlign = 'left';
  }
  drawHud(ctx, state);
  // Selection card.
  const cost = selected.id === state.currentSystemId ? 0 : jumpCost(state, state.currentSystemId, selected.id);
  panel(ctx, 880, 470, 372, 218);
  const x = 904;
  ctx.fillStyle = INK.accent;
  ctx.font = FONT_HEAD;
  ctx.fillText(selected.name, x, 506);
  ctx.fillStyle = INK.dim;
  ctx.font = FONT_BODY;
  ctx.fillText(`${selected.star.kind} · ${selected.planets.length} planets`, x, 530);
  ctx.fillText(selected.role === 'home' ? 'Depot port: refuel, upgrades, cargo deposit.' : selected.role === 'heart' ? `The archive opens at ${DISCOVERY_GOAL} discoveries.` : 'Unsurveyed worlds may hide finds.', x, 554);
  if (selected.id !== state.currentSystemId) {
    ctx.fillStyle = state.fuel >= cost ? INK.text : INK.danger;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`Jump cost: ${cost} fuel  (tank: ${Math.floor(state.fuel)})`, x, 592);
    ctx.fillStyle = INK.teal;
    ctx.fillText(state.fuel >= cost ? 'Press ENTER to jump' : 'Not enough fuel for this jump', x, 620);
  } else {
    ctx.fillStyle = INK.teal;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('You are here — press M or ESC to fly', x, 592);
  }
  ctx.fillStyle = 'rgba(190, 214, 232, 0.62)';
  ctx.font = FONT_SMALL;
  ctx.fillText('Goal: catalogue 12 discoveries, then reach the Aurelian Core.', x, 656);
}

/** The depot overlay, drawn over the home system. */
export function drawDepot(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 10, 0.55)';
  ctx.fillRect(0, 0, FIELD_W, SCREEN_H);
  panel(ctx, 190, 120, 570, 470);
  const x = 224;
  ctx.fillStyle = INK.accent;
  ctx.font = FONT_HEAD;
  ctx.fillText('PORT MERIDIAN DEPOT', x, 164);
  ctx.fillStyle = INK.dim;
  ctx.font = FONT_BODY;
  ctx.fillText(`Credits: ${state.credits} · Fuel: ${Math.floor(state.fuel)} / ${state.maxFuel} · Cargo: ${state.cargo.length} / ${state.cargoMax}`, x, 192);
  ctx.fillStyle = INK.text;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`[R] Refuel — 1 credit per ${DEPOT.fuelPerCredit} fuel`, x, 232);
  let y = 282;
  let n = 1;
  for (const [key, spec] of Object.entries(DEPOT.upgrades)) {
    const owned = state.upgrades[key];
    ctx.fillStyle = owned ? INK.teal : INK.text;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`[${n}] ${spec.name} — ${owned ? 'FITTED' : `${spec.cost} cr`}`, x, y);
    ctx.fillStyle = INK.dim;
    ctx.font = FONT_SMALL;
    ctx.fillText(spec.blurb, x, y + 17);
    y += 52;
    n += 1;
  }
  ctx.fillStyle = INK.dim;
  ctx.font = FONT_BODY;
  ctx.fillText('Cargo is deposited automatically when you dock here.', x, y + 8);
  ctx.fillStyle = INK.teal;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('B or ESC — return to flight', x, y + 40);
}

/** The title screen: the Kestrel at rest under a giant, and the orders. */
export function drawTitle(ctx, state) {
  const system = currentSystem(state);
  drawBackdrop(ctx, state, system);
  const giant = system.planets.find((p) => p.type === 'giant') ?? system.planets[0];
  // The backdrop world, painted large and clear of the log panel.
  ctx.save();
  ctx.translate(862, 158);
  ctx.scale(1.8, 1.8);
  drawPlanet(ctx, giant, 0, 0, state);
  ctx.restore();
  const terran = system.planets.find((p) => p !== giant && (p.type === 'terran' || p.type === 'ocean'))
    ?? system.planets.find((p) => p !== giant)
    ?? giant;
  drawPlanet(ctx, terran, 180, 560, state);
  drawShip(ctx, { x: 168, y: 168, angle: -0.5 }, false, state.time);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.accent;
  ctx.font = FONT_TITLE;
  ctx.fillText('STARWARD SURVEY', 560, 268);
  ctx.fillStyle = INK.text;
  ctx.font = 'italic 19px Georgia, "Times New Roman", serif';
  ctx.fillText('Chart the Veiled Reach. Catalogue its wonders. Reach its heart.', 560, 306);
  ctx.fillStyle = INK.teal;
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO LAUNCH', 560, 372);
  ctx.fillStyle = INK.dim;
  ctx.font = FONT_BODY;
  const lines = [
    'Fly with W A S D — thrust, steer, brake. Your ship drifts: fly the drift.',
    'E scans a planet in range, E again lands on what the scan finds.',
    'Jumps burn fuel by distance — plan the route, watch the gauge.',
    'Discoveries pay credits and fill the hold; Port Meridian buys, refuels, upgrades.',
    `Catalogue ${DISCOVERY_GOAL} discoveries, then jump to the Aurelian Core.`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 560, 424 + i * 24));
  ctx.textAlign = 'left';
  drawLogPanel(ctx, state);
}

/** The victory screen over the Core. */
export function drawWin(ctx, state) {
  const heart = state.sector.systems[state.sector.heartId];
  drawBackdrop(ctx, state, heart);
  const planet = heart.planets[0];
  // The Core's world, large, with a golden corona — the voyage's destination.
  const corona = ctx.createRadialGradient(640, 218, 20, 640, 218, 190);
  corona.addColorStop(0, 'rgba(255, 220, 130, 0.35)');
  corona.addColorStop(1, 'rgba(255, 220, 130, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(640, 218, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(640, 218);
  ctx.scale(2.3, 2.3);
  drawPlanet(ctx, planet, 0, 0, state);
  ctx.restore();
  drawShip(ctx, { x: 452, y: 300, angle: -0.35 }, false, state.time);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.accent;
  ctx.font = FONT_TITLE;
  ctx.fillText('SURVEY COMPLETE', 640, 428);
  ctx.fillStyle = INK.text;
  ctx.font = 'italic 18px Georgia, "Times New Roman", serif';
  ctx.fillText('The Core archive opens. Your log becomes the chart everyone else will sail by.', 640, 462);
  ctx.font = FONT_BODY;
  ctx.fillStyle = INK.dim;
  ctx.fillText(`Discoveries catalogued: ${state.discoveries} · Jumps made: ${state.jumps} · Credits held: ${state.credits} · Finds logged: ${state.log.length}`, 640, 506);
  ctx.fillStyle = INK.teal;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Press ENTER to survey a new sector', 640, 556);
  ctx.textAlign = 'left';
}

/** The stranded overlay: adrift, but the tow-service is a key away. */
export function drawStranded(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 10, 0.62)';
  ctx.fillRect(0, 0, FIELD_W, SCREEN_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.danger;
  ctx.font = '700 40px Georgia, "Times New Roman", serif';
  ctx.fillText('ADRIFT', FIELD_W / 2, 300);
  ctx.fillStyle = INK.text;
  ctx.font = FONT_BODY;
  ctx.fillText('Tanks dry, way lost. The Meridian tow-service answers one distress call —', FIELD_W / 2, 344);
  ctx.fillText('for half your credits and a third of a tank.', FIELD_W / 2, 366);
  ctx.fillStyle = INK.teal;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Press X to call the tow-service', FIELD_W / 2, 410);
  ctx.textAlign = 'left';
}

/** Draw the frame for the state's current screen. */
export function drawGame(ctx, state) {
  if (state.screen === 'title') { drawTitle(ctx, state); return; }
  if (state.screen === 'map') { drawMap(ctx, state); return; }
  if (state.screen === 'win') { drawWin(ctx, state); return; }
  drawSystem(ctx, state);
  if (state.screen === 'depot') drawDepot(ctx, state);
  if (state.screen === 'stranded') drawStranded(ctx, state);
}
