// HELIOS DRIFT — physics.js
// One ship, one job: move it, bounce it off the sector edge and asteroids,
// drain fuel, burn hull in radiation, and run the Pulse Scan. No rendering,
// no input, no game orchestration here — it takes a drive and returns events.

import {
  FUEL, HULL, OUTPOST, SCAN, SHIP, WORLD,
} from './config.js';
import { asteroidsNear, cloudAt, nearestSite } from './world.js';

const TAU = Math.PI * 2;

export function createShip() {
  return {
    x: SHIP.spawn.x,
    y: SHIP.spawn.y,
    angle: SHIP.spawn.angle,
    vx: 0,
    vy: 0,
    invuln: 0,
    thrusting: false,
    braking: false,
    scanning: false,
    scanTarget: null,
    scanProgress: 0,
    slowWarn: false,
    inRad: false,
    hitBounds: false,
  };
}

// Effective ship numbers after upgrades (mods built by main.js).
export function modsFor(upgrades) {
  // Hardening 7 Des 2026 (lesson from R-01: an undefined scanTime made
  // scanProgress NaN forever): fall back to the stock scan duration
  // whenever the computed scanTime is not finite.
  const scanTimeRaw = upgrades.scanner ? FUEL.scanDurationScanner : FUEL.scanDuration;
  const scanTime = Number.isFinite(scanTimeRaw) ? scanTimeRaw : FUEL.scanDuration;
  return {
    maxSpeed: upgrades.ion ? SHIP.maxSpeedIon : SHIP.maxSpeed,
    accel: upgrades.ion ? SHIP.accelIon : SHIP.accel,
    thrustDrain: upgrades.ion ? FUEL.thrustDrainIon : FUEL.thrustDrain,
    fuelMax: upgrades.cryo ? FUEL.maxCryo : FUEL.max,
    hullMax: upgrades.titanium ? HULL.maxTitanium : HULL.max,
    scanRadius: upgrades.scanner ? SCAN.radiusScanner : SCAN.radius,
    scanTime,
    scanRate: upgrades.scanner
      ? FUEL.scanTotalScanner / FUEL.scanDurationScanner
      : FUEL.scanTotal / FUEL.scanDuration,
    hitSmall: upgrades.titanium ? HULL.hitSmallTitanium : HULL.hitSmall,
    hitLarge: upgrades.titanium ? HULL.hitLargeTitanium : HULL.hitLarge,
    radDps: upgrades.titanium ? HULL.radDpsTitanium : HULL.radDps,
  };
}

function clampAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

// drive: { thrust, brake, rotate (rad/s), scan, aimAngle|null }
// game: { fuel, hull, docked, dead } — mutated for fuel/hull/scan.
// Returns an array of events for main.js to turn into rewards/popups/sounds.
export function stepShip(game, drive, dt) {
  const ship = game.ship;
  const mods = game.mods;
  const events = [];
  if (game.docked || game.dead) {
    ship.thrusting = false;
    ship.scanning = false;
    ship.vx = 0;
    ship.vy = 0;
    return events;
  }

  // --- steering ------------------------------------------------------------
  ship.angle = clampAngle(ship.angle + drive.rotate * dt);

  const speed = Math.hypot(ship.vx, ship.vy);
  const fx = Math.cos(ship.angle);
  const fy = Math.sin(ship.angle);

  // --- thrust / retro-brake --------------------------------------------------
  ship.thrusting = false;
  ship.braking = false;
  if (game.fuel > 0) {
    if (drive.thrust && speed < mods.maxSpeed) {
      ship.vx += fx * mods.accel * dt;
      ship.vy += fy * mods.accel * dt;
      ship.thrusting = true;
    }
    if (drive.brake) {
      ship.braking = true;
      if (speed > 1) {
        // Active braking: kill velocity, then creep backwards to reverseMax.
        const nx = ship.vx / speed;
        const ny = ship.vy / speed;
        const along = ship.vx * nx + ship.vy * ny; // == speed
        const cut = Math.min(along + SHIP.reverseMax, SHIP.brakeAccel * dt);
        ship.vx -= nx * cut;
        ship.vy -= ny * cut;
      } else {
        ship.vx -= fx * SHIP.brakeAccel * dt * 0.4;
        ship.vy -= fy * SHIP.brakeAccel * dt * 0.4;
      }
      const rs = Math.hypot(ship.vx, ship.vy);
      const backing = ship.vx * fx + ship.vy * fy;
      if (backing < -SHIP.reverseMax && rs > 0) {
        const k = SHIP.reverseMax / Math.max(Math.abs(backing), 1);
        ship.vx *= k;
        ship.vy *= k;
      }
    }
  }

  // --- damping + integrate ---------------------------------------------------
  const damp = Math.exp(-SHIP.damping * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // --- sector boundary: soft bounce 0.3x + warning flag ----------------------
  ship.hitBounds = false;
  if (ship.x < WORLD.min) { ship.x = WORLD.min; ship.vx = Math.abs(ship.vx) * 0.3; ship.hitBounds = true; }
  if (ship.x > WORLD.max) { ship.x = WORLD.max; ship.vx = -Math.abs(ship.vx) * 0.3; ship.hitBounds = true; }
  if (ship.y < WORLD.min) { ship.y = WORLD.min; ship.vy = Math.abs(ship.vy) * 0.3; ship.hitBounds = true; }
  if (ship.y > WORLD.max) { ship.y = WORLD.max; ship.vy = -Math.abs(ship.vy) * 0.3; ship.hitBounds = true; }

  // --- asteroids drift (world-owned, moved here once per step) ---------------
  for (const a of game.world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < WORLD.min + a.r) { a.x = WORLD.min + a.r; a.vx = Math.abs(a.vx); }
    if (a.x > WORLD.max - a.r) { a.x = WORLD.max - a.r; a.vx = -Math.abs(a.vx); }
    if (a.y < WORLD.min + a.r) { a.y = WORLD.min + a.r; a.vy = Math.abs(a.vy); }
    if (a.y > WORLD.max - a.r) { a.y = WORLD.max - a.r; a.vy = -Math.abs(a.vy); }
    // Keep the outpost safe zone and the site clear zones asteroid-free:
    // drifting rocks that wander in are pushed back out radially (design
    // §2: both zones are free of asteroids for the whole run, not just at
    // spawn). Without this a rock can sit on the dock pad or the scan spot.
    const pushOut = (cx, cy, clearR) => {
      const dx = a.x - cx;
      const dy = a.y - cy;
      const d = Math.hypot(dx, dy);
      const minD = clearR + a.r;
      if (d < minD && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        a.x = cx + nx * minD;
        a.y = cy + ny * minD;
        const vr = a.vx * nx + a.vy * ny;
        if (vr < 0) {
          a.vx -= 2 * vr * nx;
          a.vy -= 2 * vr * ny;
        }
      }
    };
    pushOut(OUTPOST.x, OUTPOST.y, OUTPOST.safeRadius);
    for (const s of game.world.sites) pushOut(s.x, s.y, 190);
  }
  game.world.outpost.spin += dt * 0.12;

  // --- asteroid collision ------------------------------------------------------
  if (ship.invuln > 0) ship.invuln -= dt;
  const hits = asteroidsNear(game.world, ship.x, ship.y, SHIP.radius);
  for (const a of hits) {
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const minD = a.r + SHIP.radius;
    if (d >= minD) continue;
    const nx = dx / d;
    const ny = dy / d;
    // Push out of overlap.
    ship.x = a.x + nx * minD;
    ship.y = a.y + ny * minD;
    // Reflect the incoming component, restitution 0.55, plus knockback.
    const vn = ship.vx * nx + ship.vy * ny;
    if (vn < 0) {
      ship.vx -= (1 + HULL.restitution) * vn * nx;
      ship.vy -= (1 + HULL.restitution) * vn * ny;
    }
    // Knockback impulse 110 px/s (design §6.2) — the full HULL.knockback,
    // not a scaled-down fraction: the restitution above already handles
    // the bounce, this is the extra shove away from the rock.
    ship.vx += nx * HULL.knockback;
    ship.vy += ny * HULL.knockback;
    if (ship.invuln <= 0) {
      const big = a.r >= 30;
      const dmg = big ? mods.hitLarge : mods.hitSmall;
      game.hull = Math.max(0, game.hull - dmg);
      ship.invuln = HULL.invuln;
      game.shake = Math.max(game.shake, HULL.shakePx);
      game.shakeT = HULL.shakeTime;
      events.push({ type: 'collision', big, dmg, x: ship.x, y: ship.y });
      if (game.hull <= 0) events.push({ type: 'hullZero' });
    }
  }

  // --- radiation ---------------------------------------------------------------
  const cloud = cloudAt(game.world, ship.x, ship.y);
  ship.inRad = !!cloud;
  if (cloud) {
    game.hull = Math.max(0, game.hull - mods.radDps * dt);
    if (game.hull <= 0) events.push({ type: 'hullZero' });
  }

  // --- fuel ----------------------------------------------------------------------
  let drain = FUEL.idleDrain;
  if (ship.thrusting || ship.braking) drain += mods.thrustDrain;
  if (game.fuel > 0) {
    game.fuel = Math.max(0, game.fuel - drain * dt);
    if (game.fuel <= 0) events.push({ type: 'fuelEmpty' });
  }

  // --- pulse scan ------------------------------------------------------------------
  const { site, dist } = nearestSite(game.world, ship.x, ship.y);
  const inRange = site && !site.mapped && dist <= mods.scanRadius;
  const curSpeed = Math.hypot(ship.vx, ship.vy);
  ship.slowWarn = false;
  if (inRange && drive.scan && game.fuel > 0) {
    if (curSpeed <= SCAN.maxSpeed) {
      ship.scanning = true;
      ship.scanTarget = site;
      ship.scanProgress += dt / mods.scanTime;
      game.fuel = Math.max(0, game.fuel - mods.scanRate * dt);
      if (game.fuel <= 0) events.push({ type: 'fuelEmpty' });
      if (ship.scanProgress >= 1) {
        ship.scanProgress = 0;
        ship.scanning = false;
        ship.scanTarget = null;
        events.push({ type: 'siteMapped', site });
      }
    } else {
      ship.scanning = false;
      ship.slowWarn = true;
    }
  } else {
    ship.scanning = false;
    ship.scanTarget = null;
    if (site && !site.mapped && ship.scanProgress > 0 && dist > mods.scanRadius) {
      ship.scanProgress = Math.max(0, ship.scanProgress - SCAN.decay * dt);
    } else if (site && !site.mapped && ship.scanProgress > 0 && !drive.scan) {
      ship.scanProgress = Math.max(0, ship.scanProgress - SCAN.decay * dt);
    }
  }

  // Hardening 7 Des 2026 (lesson from R-01): never let a non-finite or
  // out-of-range value poison run state — clamp fuel/hull to their
  // finite ranges and reset a non-finite scanProgress to 0.
  if (!Number.isFinite(game.fuel)) game.fuel = 0;
  else game.fuel = Math.min(Math.max(game.fuel, 0), mods.fuelMax);
  if (!Number.isFinite(game.hull)) game.hull = 0;
  else game.hull = Math.min(Math.max(game.hull, 0), mods.hullMax);
  if (!Number.isFinite(ship.scanProgress)) ship.scanProgress = 0;

  return events;
}
