// HELIOS DRIFT: Frontier Atlas — every tuning number, colour and piece of
// world data for the game, in one place. Nothing here is read from the
// network; the whole game is static files. Values follow design.md §3/§10/§11.

export const STEP = 1 / 60;
export const MAX_FRAME = 0.25;
export const VIEW = { w: 1280, h: 720 };
export const WORLD = { w: 4000, h: 4000, min: 40, max: 3960 };
export const BEST_KEY = 'helios.bestTime';
export const STAGING_SEED = 7;

// --- palette (design §11.9) -------------------------------------------------
export const PALETTE = {
  bgDeep: '#060913',
  bgNebula: '#0B132B',
  nebulaA: '#162447',
  nebulaB: '#241744',
  starFar: '#E2E8F0',
  starMid: '#94A3B8',
  starNear: '#60A5FA',
  shipHull: '#F8FAFC',
  shipAccent: '#38BDF8',
  thrustA: '#FB923C',
  thrustB: '#FEF08A',
  outpostHull: '#CBD5E1',
  outpostRing: '#10B981',
  dockPad: '#FBBF24',
  gateRing: '#A855F7',
  gateCore: '#22D3EE',
  asteroidFill: '#475569',
  asteroidRim: '#94A3B8',
  radiationFill: 'rgba(168, 85, 247, 0.16)',
  radiationBorder: '#C084FC',
  radiationParticle: '#A3E635',
  panel: 'rgba(11, 17, 32, 0.88)',
  panelBorder: '#1E3A5F',
  text: '#F8FAFC',
  textDim: '#94A3B8',
  textSoft: '#CBD5E1',
  fuel: '#38BDF8',
  hull: '#34D399',
  ore: '#FB923C',
  data: '#22D3EE',
  atlas: '#FBBF24',
  danger: '#EF4444',
  warn: '#F59E0B',
  waypointSite: '#FBBF24',
  waypointHome: '#10B981',
  waypointGate: '#A855F7',
};

// --- ship & physics (design §5) ---------------------------------------------
export const SHIP = {
  radius: 16,
  length: 38,
  width: 28,
  accel: 180,
  accelIon: 250,
  maxSpeed: 150,
  maxSpeedIon: 205,
  reverseMax: 60,
  brakeAccel: 140,
  damping: 0.55,
  rotSpeed: 3.6,
  aimSpeed: 4.8,
  spawn: { x: 2000, y: 2000, angle: -Math.PI / 2 },
};

// --- fuel & hull (design §6) -------------------------------------------------
export const FUEL = {
  start: 100,
  max: 100,
  maxCryo: 150,
  idleDrain: 0.25,
  thrustDrain: 2.4,
  thrustDrainIon: 1.9,
  scanTotal: 4.0,
  scanTotalScanner: 2.0,
  scanDuration: 3.0,
  scanDurationScanner: 1.8,
  emergencyFreeTo: 35,
  lowWarnPct: 28,
  alarmPct: 15,
};
export const HULL = {
  start: 100,
  max: 100,
  maxTitanium: 140,
  hitSmall: 12,
  hitLarge: 20,
  hitSmallTitanium: 8,
  hitLargeTitanium: 13,
  radDps: 6.0,
  radDpsTitanium: 3.0,
  restitution: 0.55,
  knockback: 110,
  invuln: 0.65,
  shakePx: 6,
  shakeTime: 0.25,
};

// --- scan (design §7) ---------------------------------------------------------
export const SCAN = {
  radius: 150,
  radiusScanner: 220,
  maxSpeed: 95,
  decay: 0.5,
  popupTime: 3.2,
  floaterTime: 2.2,
};

// --- outpost & gate (design §2.1, §8) ----------------------------------------
export const OUTPOST = { x: 2000, y: 2000, safeRadius: 340, dockRadius: 140 };
export const GATE = { x: 3420, y: 580, warpRadius: 110, ringDia: 130 };
export const REFUEL = { amount: 25, cost: 5, perOre: 5 };
export const REPAIR = { amount: 25, cost: 5, perOre: 5 };

export const UPGRADES = [
  {
    key: 'ion', slot: 1, name: 'Ion Thrusters', ore: 40, data: 60,
    blurb: 'Max speed 205 · accel 250 · thrust drain 1.90/s',
  },
  {
    key: 'cryo', slot: 2, name: 'Cryo-Fuel Cell', ore: 35, data: 45,
    blurb: 'Tank 100 → 150 FUEL · refills full on install',
  },
  {
    key: 'scanner', slot: 3, name: 'Deep-Field Scanner', ore: 30, data: 75,
    blurb: 'Scan radius 220 · scan 1.8 s · scan cost 2.0 FUEL',
  },
  {
    key: 'titanium', slot: 4, name: 'Titanium Hull + Rad Shield', ore: 55, data: 50,
    blurb: 'Hull 100 → 140 · asteroid −35% · radiation −50%',
  },
];

// --- the eight frontier sites (design §3) -------------------------------------
export const SITES = [
  {
    id: 'sable', name: 'SABLE STATION', type: 'station', x: 2620, y: 1520,
    visualRadius: 55, ore: 25, data: 45,
    log: 'Solar arrays frozen mid-rotation; emergency log ends mid-transmission.',
    colors: { main: '#94A3B8', accent: '#F59E0B' },
  },
  {
    id: 'aurelia', name: 'AURELIA RING', type: 'ringed', x: 2880, y: 2480,
    visualRadius: 85, ore: 30, data: 65,
    log: 'Silicate rings glitter with cryo-methane; resonance pings echo deep inside.',
    colors: { main: '#F59E0B', accent: '#FDE68A' },
  },
  {
    id: 'ochre', name: 'OCHRE FORGE', type: 'ruins', x: 1220, y: 2460,
    visualRadius: 60, ore: 45, data: 40,
    log: 'Automated smelters still glow ember-red beneath cracked basalt plates.',
    colors: { main: '#57534E', accent: '#F97316' },
  },
  {
    id: 'vespera', name: 'VESPERA VAULT', type: 'monolith', x: 960, y: 1180,
    visualRadius: 60, ore: 35, data: 80,
    log: 'Obsidian monoliths hum at 432 Hz, carving star charts into solid vacuum.',
    colors: { main: '#312E81', accent: '#818CF8' },
  },
  {
    id: 'kestrel', name: 'KESTREL SPIRE', type: 'relay', x: 1960, y: 680,
    visualRadius: 55, ore: 30, data: 85,
    log: 'Broken dish still loops a century-old distress beacon toward the core.',
    colors: { main: '#94A3B8', accent: '#38BDF8' },
  },
  {
    id: 'pyre', name: 'PYRE CALDERA', type: 'volcanic', x: 640, y: 3260,
    visualRadius: 80, ore: 55, data: 75,
    log: 'Magma oceans fracture a thin iron crust; magnetosphere spikes violently.',
    colors: { main: '#EF4444', accent: '#F97316' },
  },
  {
    id: 'nadir', name: 'NADIR DRIFT', type: 'comet', x: 3320, y: 3360,
    visualRadius: 55, ore: 50, data: 90,
    log: 'A hyper-dense quartz tail vents ionized xenon across three sectors.',
    colors: { main: '#67E8F9', accent: '#ECFEFF' },
  },
  {
    id: 'cygnus', name: 'CYGNUS RIFT', type: 'singularity', x: 3640, y: 380,
    visualRadius: 70, ore: 40, data: 120,
    log: 'Event horizon bends starlight into twin halos; space-time ripples outward.',
    colors: { main: '#020617', accent: '#EC4899' },
  },
];

// --- radiation clouds (design §2): near sites 4, 5, 6, 8 + 2 mid-corridor ----
export const CLOUDS = [
  { x: 1050, y: 1250, r: 210 }, // Vespera pocket
  { x: 1960, y: 680, r: 240 }, // Kestrel
  { x: 640, y: 3260, r: 250 }, // Pyre corona
  { x: 3640, y: 380, r: 280 }, // Cygnus
  { x: 2750, y: 1050, r: 240 }, // mid corridor
  { x: 2900, y: 2950, r: 260 }, // mid corridor
];

// --- asteroids (design §2): 85 total — 45 small (r20), 40 large (r34) --------
export const ASTEROIDS = { total: 85, small: 45, large: 40, rSmall: 20, rLarge: 34 };

// --- HUD layout (design §11, 1280x720) ----------------------------------------
export const HUD = {
  topBar: { x: 16, y: 12, w: 1248, h: 52, r: 10 },
  waypoint: { x: 470, y: 72, w: 340, h: 32, r: 16 },
  reward: { x: 430, y: 114, w: 420, h: 74, r: 10 },
  log: { x: 16, y: 504, w: 430, h: 164, r: 10 },
  hint: { x: 16, y: 676, w: 610, h: 28, r: 6 },
  minimap: { x: 1076, y: 516, w: 188, h: 188, r: 12 },
  drawer: { x: 836, y: 78, w: 428, h: 424, r: 12 },
};

// Recommended route order (design §10 simulation): Sable → Aurelia →
// Ochre → Vespera → Kestrel → Pyre → Nadir → Cygnus. The waypoint pill and
// the autopilot follow this order, not the geometrically nearest site — the
// nearest site from Aurelia is Nadir Drift, but the route (and the §12
// screenshot values) send the player to Ochre Forge next.
export const ROUTE_ORDER = ['sable', 'aurelia', 'ochre', 'vespera', 'kestrel', 'pyre', 'nadir', 'cygnus'];

// Screens (state machine names, design §1).
export const SCREEN = {
  TITLE: 'title',
  LAUNCH: 'launch',
  EXPLORE: 'explore',
  PAUSED: 'paused',
  VICTORY: 'victory',
  DEFEAT: 'defeat',
};

export const LAUNCH_COUNT = 3;
export const LAUNCH_STEP = 0.75; // seconds per count
export const WARP_FLASH = 1.2;
export const DEFEAT_HULL_DELAY = 0.8;
export const DEFEAT_FUEL_DELAY = 2.5;
export const DOCK_SPEED_MAX = 100;
export const CAM_LOOKAHEAD = 0.22;
export const CAM_LERP = 4;
export const DOCKED_CAM_X = 410; // viewport x the ship sits at while docked
