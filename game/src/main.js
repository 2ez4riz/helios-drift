// HELIOS DRIFT — main.js
// Boot + fixed-step loop + screen state machine + the one game object.
// This is the only file that knows every module. Simulation runs at a
// fixed 1/60 step no matter the display refresh rate; rendering is a pure
// read of the state. Staging (?shot=) plays the real game forward with the
// autopilot, then freezes the frame for the verifier.

import {
  BEST_KEY, DOCKED_CAM_X, FUEL, GATE, HUD, LAUNCH_COUNT, LAUNCH_STEP,
  MAX_FRAME, OUTPOST, SCREEN, SHIP, STEP, STAGING_SEED, UPGRADES, VIEW,
  WARP_FLASH, DEFEAT_FUEL_DELAY, DEFEAT_HULL_DELAY,
} from './config.js';
import { createWorld, atlasCount } from './world.js';
import { createShip, modsFor, stepShip } from './physics.js';
import { driveAutopilot } from './ai.js';
import {
  ACTION_CONFIRM, ACTION_DOCK, ACTION_ESCAPE, ACTION_MUTE, ACTION_PAUSE,
  ACTION_REFUEL, ACTION_REPAIR, ACTION_UPGRADE_1, ACTION_UPGRADE_2,
  ACTION_UPGRADE_3, ACTION_UPGRADE_4, anyDriveKey, createInput,
  driveFromKeys, takeActions, takeClicks,
} from './input.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const sound = createSound();

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function loadBest() {
  try {
    const v = window.localStorage.getItem(BEST_KEY);
    return v == null ? null : Number(v);
  } catch {
    return null;
  }
}

function saveBest(t) {
  try {
    window.localStorage.setItem(BEST_KEY, String(t));
  } catch { /* storage may be off; the game plays on */ }
}

export function createGame(seed) {
  const world = createWorld(seed);
  const upgrades = { ion: false, cryo: false, scanner: false, titanium: false };
  return {
    seed,
    world,
    ship: createShip(),
    mods: modsFor(upgrades),
    upgrades,
    upgradeList: UPGRADES,
    screen: SCREEN.TITLE,
    launchT: 0,
    launchCount: LAUNCH_COUNT,
    goFlash: 0,
    runTime: 0,
    animT: 0,
    fuel: FUEL.start,
    hull: 100,
    ore: 15,
    data: 0,
    oreEarned: 15,
    dataEarned: 0,
    docked: false,
    dockHull: 100,
    dead: false,
    defeatKind: null,
    defeatT: 0,
    fuelDead: false,
    fuelDeadT: 0,
    warping: false,
    warpT: 0,
    log: [],
    popup: null,
    floaters: [],
    particles: [],
    camera: { x: OUTPOST.x, y: OUTPOST.y },
    shake: 0,
    shakeT: 0,
    aimMode: false,
    autopilot: false,
    staged: false,
    bestTime: loadBest(),
    alarmT: 0,
    uiButtons: [],
  };
}

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) ? seedParam : Math.floor(Math.random() * 2147483647);
const shotParam = params.get('shot');
const game = createGame(seed);

// --- run reset (retry / play again) -------------------------------------------
function resetRun() {
  const fresh = createGame(game.seed);
  // Keep the same object identity for window.__helios.game.
  for (const key of Object.keys(fresh)) game[key] = fresh[key];
  game.screen = SCREEN.LAUNCH;
  game.launchT = LAUNCH_COUNT * LAUNCH_STEP;
  game.launchCount = LAUNCH_COUNT;
  announce('Launch countdown started.');
}

// --- outpost economy ------------------------------------------------------------
function refuelCost() {
  return Math.ceil((game.mods.fuelMax - game.fuel) / 5);
}
function repairCost() {
  return Math.ceil((game.mods.hullMax - game.hull) / 5);
}

function doRefuel() {
  if (!game.docked) return;
  if (game.ore < 5 && game.fuel < FUEL.emergencyFreeTo) {
    game.fuel = FUEL.emergencyFreeTo;
    game.fuelDead = false;
    sound.buy();
    announce('Emergency fuel granted — tank at 35.');
    return;
  }
  if (game.fuel >= game.mods.fuelMax) { sound.denied(); return; }
  const add = Math.min(25, game.mods.fuelMax - game.fuel);
  const cost = Math.ceil(add / 5);
  if (game.ore < cost) { sound.denied(); return; } // R-04: reject only when
  // the prorated cost itself is unaffordable — the old `ore < 5` guard
  // refused a 2-ORE top-up while holding 2 ORE, though it was affordable.
  game.ore -= cost;
  game.fuel += add;
  game.fuelDead = false;
  sound.buy();
}

function doFill() {
  if (!game.docked) return;
  const cost = refuelCost();
  if (cost <= 0 || game.ore < cost) { sound.denied(); return; }
  game.ore -= cost;
  game.fuel = game.mods.fuelMax;
  game.fuelDead = false;
  sound.buy();
}

function doRepair() {
  if (!game.docked) return;
  if (game.hull >= game.mods.hullMax) { sound.denied(); return; }
  const add = Math.min(25, game.mods.hullMax - game.hull);
  const cost = Math.ceil(add / 5);
  if (game.ore < cost) { sound.denied(); return; } // R-04: see doRefuel — same
  // prorated-cost rule; the old `ore < 5` guard refused affordable repairs.
  game.ore -= cost;
  game.hull += add;
  sound.buy();
}

function doRepairFull() {
  if (!game.docked) return;
  const cost = repairCost();
  if (cost <= 0 || game.ore < cost) { sound.denied(); return; }
  game.ore -= cost;
  game.hull = game.mods.hullMax;
  sound.buy();
}

function doBuy(slot) {
  if (!game.docked) return;
  const up = UPGRADES.find((u) => u.slot === slot);
  if (!up || game.upgrades[up.key]) return;
  if (game.ore < up.ore || game.data < up.data) { sound.denied(); return; }
  game.ore -= up.ore;
  game.data -= up.data;
  game.upgrades[up.key] = true;
  game.mods = modsFor(game.upgrades);
  if (up.key === 'cryo') game.fuel = game.mods.fuelMax;
  if (up.key === 'titanium') game.hull = Math.min(game.mods.hullMax, game.hull + 40);
  sound.buy();
  announce(`${up.name} installed.`);
}

function doDock() {
  const ship = game.ship;
  const dOut = Math.hypot(ship.x - OUTPOST.x, ship.y - OUTPOST.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (dOut <= 140 && (speed <= 100 || game.fuel <= 0)) {
    game.docked = true;
    game.dockHull = game.hull; // hull on arrival: the autopilot reads this
    // BEFORE repair, to decide whether Titanium jumps the buy queue.
    game.fuelDead = false;
    ship.x = OUTPOST.x;
    ship.y = OUTPOST.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.scanning = false;
    sound.dock();
    announce('Docked at Helios Anchor.');
  }
}

function doUndock() {
  if (!game.docked) return;
  game.docked = false;
  announce('Undocked. The drift is yours.');
}

function doWarp() {
  // Hardening 7 Des 2026: refuse a warp while docked, dead, or fuel-dead —
  // a warp is only meaningful mid-flight with a live ship and fuel.
  if (game.docked || game.dead || game.fuelDead) return;
  const ship = game.ship;
  const dGate = Math.hypot(ship.x - GATE.x, ship.y - GATE.y);
  if (atlasCount(game.world) >= 8 && dGate <= GATE.warpRadius && !game.warping) {
    game.warping = true;
    game.warpT = WARP_FLASH;
    sound.warp();
    announce('Warp jump engaged.');
  }
}

// --- one-shot actions --------------------------------------------------------------
function applyAction(action) {
  if (action === 'launch' || action === 'again' || action === 'retry') {
    resetRun();
    return;
  }
  if (game.screen === SCREEN.TITLE) return;
  switch (action) {
    case 'dock': {
      if (game.docked) doUndock();
      else {
        const dGate = Math.hypot(game.ship.x - GATE.x, game.ship.y - GATE.y);
        if (atlasCount(game.world) >= 8 && dGate <= GATE.warpRadius) doWarp();
        else doDock();
      }
      break;
    }
    case 'undock': doUndock(); break;
    case 'warp': doWarp(); break;
    case 'refuel': doRefuel(); break;
    case 'fill': doFill(); break;
    case 'repair': doRepair(); break;
    case 'repairFull': doRepairFull(); break;
    case 'buy1': doBuy(1); break;
    case 'buy2': doBuy(2); break;
    case 'buy3': doBuy(3); break;
    case 'buy4': doBuy(4); break;
    default: break;
  }
}

function handleActions(bits) {
  if (bits & ACTION_MUTE) {
    const muted = sound.toggleMute();
    announce(muted ? 'Sound muted.' : 'Sound on.');
  }
  if (bits & ACTION_CONFIRM) {
    if (game.screen === SCREEN.TITLE) { resetRun(); return; }
    if (game.screen === SCREEN.VICTORY || game.screen === SCREEN.DEFEAT) { resetRun(); return; }
  }
  if (bits & ACTION_PAUSE) {
    if (game.screen === SCREEN.EXPLORE) {
      game.screen = SCREEN.PAUSED;
      announce('Paused.');
    } else if (game.screen === SCREEN.PAUSED) {
      game.screen = SCREEN.EXPLORE;
      announce('Resumed.');
    }
  }
  if (bits & ACTION_ESCAPE) {
    if (game.screen === SCREEN.EXPLORE && game.docked) {
      doUndock();
    } else if (game.screen === SCREEN.EXPLORE) {
      game.screen = SCREEN.PAUSED;
      announce('Paused.');
    } else if (game.screen === SCREEN.PAUSED) {
      game.screen = SCREEN.EXPLORE;
      announce('Resumed.');
    }
  }
  if (game.screen !== SCREEN.EXPLORE) return;
  if (bits & ACTION_DOCK) applyAction('dock');
  if (bits & ACTION_REFUEL) doRefuel();
  if (bits & ACTION_REPAIR) doRepair();
  if (bits & ACTION_UPGRADE_1) doBuy(1);
  if (bits & ACTION_UPGRADE_2) doBuy(2);
  if (bits & ACTION_UPGRADE_3) doBuy(3);
  if (bits & ACTION_UPGRADE_4) doBuy(4);
}

function handleClicks() {
  const clicks = takeClicks(input);
  if (clicks.length === 0) return;
  sound.ensure();
  for (const c of clicks) {
    for (const b of game.uiButtons) {
      if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) {
        if (!b.enabled) { sound.denied(); break; }
        sound.click();
        applyAction(b.action);
        break;
      }
    }
  }
}

// --- particles ---------------------------------------------------------------------
function spawnThruster() {
  const ship = game.ship;
  const bx = ship.x - Math.cos(ship.angle) * 18;
  const by = ship.y - Math.sin(ship.angle) * 18;
  for (let i = 0; i < 2; i++) {
    game.particles.push({
      x: bx + (Math.random() - 0.5) * 6,
      y: by + (Math.random() - 0.5) * 6,
      vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
      r: 2.5 + Math.random() * 2.5,
      life: 0.45,
      maxLife: 0.45,
      color: Math.random() < 0.5 ? '#FB923C' : '#FEF08A',
    });
  }
  if (game.particles.length > 400) game.particles.splice(0, game.particles.length - 400);
}

function explode() {
  const ship = game.ship;
  for (let i = 0; i < 24; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 160;
    game.particles.push({
      x: ship.x, y: ship.y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: 3 + Math.random() * 4,
      life: 0.9, maxLife: 0.9,
      color: ['#FB923C', '#FEF08A', '#EF4444', '#F8FAFC'][i % 4],
    });
  }
}

// --- the fixed step -------------------------------------------------------------------
function stepGame(dt, drive) {
  game.animT += dt;

  if (game.screen === SCREEN.LAUNCH) {
    const prev = game.launchCount;
    game.launchT -= dt;
    game.launchCount = Math.max(0, Math.ceil(game.launchT / LAUNCH_STEP));
    if (game.launchCount !== prev && game.launchCount > 0) sound.count(false);
    if (game.launchT <= 0) {
      game.screen = SCREEN.EXPLORE;
      game.goFlash = 0.6;
      sound.count(true);
      announce('Expedition underway. Map all 8 sites.');
    }
    return;
  }
  if (game.screen !== SCREEN.EXPLORE) return;

  if (game.goFlash > 0) game.goFlash -= dt;
  if (game.shakeT > 0) {
    game.shakeT -= dt;
    if (game.shakeT <= 0) game.shake = 0;
  }
  if (game.popup) {
    game.popup.age += dt;
    if (game.popup.age >= game.popup.max) game.popup = null;
  }
  for (const f of game.floaters) f.life -= dt;
  game.floaters = game.floaters.filter((f) => f.life > 0);
  // R-02: particles were never updated — thruster trails stacked frozen
  // and explosion debris stayed forever. Move, age and cull them here,
  // next to the floaters, so render's life/maxLife fade actually changes.
  for (const p of game.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  game.particles = game.particles.filter((p) => p.life > 0);

  // Warp sequence: flash, then victory.
  if (game.warping) {
    game.warpT -= dt;
    if (game.warpT <= 0) {
      game.warping = false;
      game.screen = SCREEN.VICTORY;
      if (game.bestTime == null || game.runTime < game.bestTime) {
        game.bestTime = game.runTime;
        saveBest(game.runTime);
      }
      announce(`Frontier Atlas complete in ${Math.floor(game.runTime / 60)}:${String(Math.floor(game.runTime % 60)).padStart(2, '0')}.`);
    }
    return;
  }

  // Defeat sequences.
  if (game.dead) {
    game.defeatT += dt;
    if (game.defeatT >= DEFEAT_HULL_DELAY) {
      game.screen = SCREEN.DEFEAT;
      announce(game.defeatKind === 'hull' ? 'Hull breached — ship lost.' : 'Fuel depleted — adrift in deep space.');
    }
    return;
  }
  if (game.fuelDead && !game.docked) {
    game.fuelDeadT += dt;
    if (game.fuelDeadT >= DEFEAT_FUEL_DELAY) {
      game.defeatKind = 'fuel';
      game.screen = SCREEN.DEFEAT;
      announce('Fuel depleted — adrift in deep space.');
      return;
    }
  }

  game.runTime += dt;

  // Low-fuel alarm, about once a second.
  if (game.fuel / game.mods.fuelMax < 0.15 && game.fuel > 0) {
    game.alarmT -= dt;
    if (game.alarmT <= 0) {
      game.alarmT = 1;
      sound.alarm();
    }
  }

  const events = stepShip(game, drive, dt);
  for (const ev of events) {
    if (ev.type === 'collision') {
      sound.collision();
      for (let i = 0; i < 6; i++) {
        game.particles.push({
          x: ev.x, y: ev.y,
          vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120,
          r: 2 + Math.random() * 2, life: 0.4, maxLife: 0.4, color: '#F8FAFC',
        });
      }
    } else if (ev.type === 'siteMapped') {
      const site = ev.site;
      site.mapped = true;
      site.progress = 0;
      game.ore += site.ore;
      game.data += site.data;
      game.oreEarned += site.ore;
      game.dataEarned += site.data;
      game.log.unshift({ name: site.name, log: site.log });
      game.popup = { siteName: site.name, ore: site.ore, data: site.data, age: 0, max: 3.2 };
      // Floating reward text rises from just below the mapped site, so it
      // never hides behind the top-centre reward banner (§11.4).
      game.floaters.push({
        x: site.x, y: site.y + site.visualRadius + 24,
        str: `+${site.data} DATA  +${site.ore} ORE`,
        color: '#F8FAFC', life: 2.2, maxLife: 2.2,
      });
      sound.siteMapped();
      announce(`Site mapped: ${site.name}. Atlas ${atlasCount(game.world)}/8.`);
    } else if (ev.type === 'hullZero') {
      if (!game.dead) {
        game.dead = true;
        game.defeatKind = 'hull';
        game.defeatT = 0;
        game.shake = 12;
        game.shakeT = 0.5;
        explode();
        sound.collision();
      }
    } else if (ev.type === 'fuelEmpty') {
      if (!game.docked) {
        game.fuelDead = true;
        game.fuelDeadT = 0;
      }
    }
  }

  if (game.ship.thrusting) spawnThruster();

  // Camera: follow with velocity lookahead; docked, sit the ship at x≈410.
  let tx;
  let ty;
  if (game.docked) {
    tx = game.ship.x + (VIEW.w / 2 - DOCKED_CAM_X);
    ty = game.ship.y;
  } else {
    tx = game.ship.x + game.ship.vx * 0.22;
    ty = game.ship.y + game.ship.vy * 0.22;
  }
  const k = Math.min(1, dt * 4);
  game.camera.x += (tx - game.camera.x) * k;
  game.camera.y += (ty - game.camera.y) * k;

  // Thruster hum follows speed.
  const speed = Math.hypot(game.ship.vx, game.ship.vy);
  sound.setThrust(game.ship.thrusting, clamp(speed / game.mods.maxSpeed, 0, 1));
}

// --- drive assembly (keyboard + mouse aim + autopilot) --------------------------------
function currentDrive() {
  if (game.autopilot) {
    const d = driveAutopilot(game);
    if (d.action) applyAction(d.action);
    return { thrust: d.thrust, brake: d.brake, rotate: d.rotate, scan: d.scan };
  }
  const raw = driveFromKeys(input);
  let rotate = raw.steer * SHIP.rotSpeed;
  if (raw.steer !== 0) {
    game.aimMode = false;
    input.mouse.movedDist = 0;
    input.mouse.moved = false;
  } else if (input.mouse.moved) {
    // Mouse moved >6 px: switch to cursor aim until A/D is pressed again.
    // While the left button is held (scanning) aim is off — click is scan.
    game.aimMode = true;
    input.mouse.moved = false;
    input.mouse.movedDist = 0;
  }
  if (game.aimMode && !input.mouse.down && !game.docked) {
    const wx = game.camera.x + (input.mouse.x - VIEW.w / 2);
    const wy = game.camera.y + (input.mouse.y - VIEW.h / 2);
    const want = Math.atan2(wy - game.ship.y, wx - game.ship.x);
    const diff = angleDiff(want, game.ship.angle);
    rotate = clamp(diff * 3, -SHIP.aimSpeed, SHIP.aimSpeed);
  }
  return { thrust: raw.thrust, brake: raw.brake, rotate, scan: raw.scan };
}

// --- main loop ---------------------------------------------------------------------------
let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  game.animT += game.screen === SCREEN.EXPLORE || game.screen === SCREEN.LAUNCH ? 0 : frameDt;

  if (anyDriveKey(input) || input.clicks.length > 0) sound.ensure();
  handleClicks();
  handleActions(takeActions(input));

  if (game.staged) {
    renderer.draw(game);
    return;
  }

  if (game.screen === SCREEN.LAUNCH || game.screen === SCREEN.EXPLORE) {
    accumulator += frameDt;
    let guard = 0;
    while (accumulator >= STEP && (game.screen === SCREEN.LAUNCH || game.screen === SCREEN.EXPLORE) && guard < 20) {
      stepGame(STEP, currentDrive());
      accumulator -= STEP;
      guard++;
    }
    if (guard >= 20) accumulator = 0;
  } else {
    accumulator = 0;
    // Title screen: slow orbit around the outpost behind the title.
    if (game.screen === SCREEN.TITLE) {
      const a = game.animT * 0.06;
      game.camera.x = OUTPOST.x + Math.cos(a) * 320;
      game.camera.y = OUTPOST.y + Math.sin(a) * 320;
    }
  }
  renderer.draw(game);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.screen === SCREEN.EXPLORE) {
    game.screen = SCREEN.PAUSED;
    announce('Paused — tab hidden.');
  }
});

// --- verifier hook -------------------------------------------------------------------------
window.__helios = {
  game,
  setAutopilot(value) {
    game.autopilot = !!value;
  },
  snapshot() {
    const ship = game.ship;
    const wp = renderer.waypointTarget(game);
    const wpDist = wp.dist !== undefined ? wp.dist : Math.hypot(ship.x - wp.x, ship.y - wp.y);
    const waypoint = game.docked ? wp.label : `${wp.label}  •  ${Math.round(wpDist).toLocaleString('en-US')}m`;
    return {
      screen: game.screen,
      waypoint,
      atlas: atlasCount(game.world),
      ore: game.ore,
      data: game.data,
      fuel: Math.floor(game.fuel),
      fuelPct: Math.floor((game.fuel / game.mods.fuelMax) * 100),
      hull: Math.ceil(game.hull),
      x: Math.round(ship.x),
      y: Math.round(ship.y),
      angle: Number(ship.angle.toFixed(3)),
      speed: Math.round(Math.hypot(ship.vx, ship.vy)),
      docked: game.docked,
      log: game.log.map((e) => e.name),
      time: Math.round(game.runTime * 10) / 10,
      upgrades: Object.keys(game.upgrades).filter((k) => game.upgrades[k]),
      fuelDead: game.fuelDead,
      dead: game.dead,
      defeatKind: game.defeatKind,
    };
  },
};

// --- staging for screenshots -------------------------------------------------------------------
if (shotParam) {
  game.screen = SCREEN.EXPLORE;
  game.autopilot = false;
  stageShot(shotParam, {
    game,
    step: (dt, drive) => stepGame(dt, drive),
    autopilot: () => driveAutopilot(game),
    applyAction,
  });
  game.staged = true;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.__shotReady = true;
    });
  });
}

announce('Helios Drift loaded. Press Enter or click Launch Expedition.');
requestAnimationFrame(frame);
