// Starward Survey — every tuning number, colour and price in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the size of the screen.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

/** Discoveries to catalogue before the Sector Heart will open its archive. */
export const DISCOVERY_GOAL = 12;

/** The survey ship: how it turns, thrusts, drifts and drinks fuel. */
export const SHIP = {
  turnRate: 3.4,          // radians per second while A or D is held
  thrust: 168,            // px per second^2 along the nose while W is held
  reverseThrust: 62,      // px per second^2 while S is held
  drag: 0.14,             // gentle space drag: velocity kept per second is exp(-drag)
  maxSpeed: 300,          // soft cap; gravity and thrust may briefly exceed it
  radius: 13,             // collision and drawing size
  thrustFuelPerSecond: 1.15,
  startFuel: 82,
  startMaxFuel: 100,
  startCredits: 24,
  startCargoMax: 6,
};

/** Star jumps: fuel is charged by map distance, so a route is a real decision. */
export const JUMP = {
  fuelPerUnit: 30,        // map units are 0..1 across the sector chart
  minCost: 6,
  maxCost: 30,
};

/** Scanning and landing ranges, in pixels from the planet's centre. */
export const SURVEY = {
  scanRange: 148,
  scanSeconds: 1.15,
  landRange: 74,
};

/** The depot at Port Meridian: refuelling and the four ship upgrades. */
export const DEPOT = {
  fuelPerCredit: 2,       // one credit buys this much fuel
  upgrades: {
    tank:    { name: 'Extended Fuel Tank', cost: 60, blurb: '+40 maximum fuel' },
    hold:    { name: 'Cargo Racks',        cost: 50, blurb: '+4 cargo capacity' },
    engine:  { name: 'Ion Lattice Engine', cost: 85, blurb: 'jumps cost 25% less fuel' },
    scanner: { name: 'Long-Range Scanner', cost: 45, blurb: 'scan from 70% farther, twice as fast' },
  },
};

/** Colours of the fiction: deep space, brass instruments, survey teal. */
export const INK = {
  space: '#05070f',
  panel: 'rgba(8, 14, 26, 0.82)',
  panelEdge: 'rgba(122, 184, 216, 0.45)',
  text: '#d7e6f2',
  dim: '#7d94a8',
  accent: '#ffd98a',
  teal: '#5fe3c0',
  danger: '#ff7d6b',
  fuel: '#ffb347',
};
