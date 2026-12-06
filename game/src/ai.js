// HELIOS DRIFT — ai.js
// One autopilot, three jobs: it flies the ship for the verify harness, for
// the staging screenshots, and (as a reference) for any hands-off demo.
// It picks the next site in route order, flies there, slows down, holds the
// scanner, and when the tank runs low it docks, refuels, repairs, buys what
// it can afford, and undocks. When ATLAS hits 8/8 it flies to the Aether
// Gate and warps.
//
// Fix history (see build-log.md §4/§5 and verify-log.md §5/§7):
// - Runs 1–18 tried single-rock look-ahead dodge, TTC dodge, speed gates,
//   potential fields and thrust-while-dodging. The plain distance dodge
//   reached 7/8 twice (runs 6, 10) but the final config still died
//   deterministically in the Aurelia→Ochre corridor (seed 7, hull 68→0 in
//   ~15 s, ATLAS 2/8) and stalled spinning in place for ~60 s (seed 42).
// - This revision replaces the single-rock dodge with gap steering (pick
//   the clearest heading among candidates, not a fixed 60° turn off one
//   rock), routes the Aurelia→Ochre leg via the outpost safe zone instead
//   of straight through both belts, and adds a stall detector with a
//   thrust-out escape manoeuvre. Iteration 1 of this fix won seed 7
//   (194.8 s) but seed 42 still died at Pyre (5/8, t=166 s).
// - Iteration 2 (debug run, seed 42) found the real Pyre killer was not
//   asteroids: the Deep-Field Scanner broke scanning outright
//   (physics.js modsFor read SCAN.scanDurationScanner, which config.js
//   never defined — mods.scanTime was undefined, scanProgress went NaN and
//   no scan could ever complete), the ship fled home mid-scan when hull
//   crossed 45% and returned unrepaired to die on the same scan, and it
//   flew at the full Ion 205 px/s into rocks. Iteration 2 adds: never buy
//   the scanner (workaround for the physics bug, documented at the buy
//   loop), commit to a scan once within 150 px of the next site, a
//   proximity speed limit (nearest rock <600 px → 120, <350 px → 90),
//   and Titanium jumping the buy queue at arrival hull < 85% instead of
//   70%. Result: soak 3/3 VICTORY (seeds 7, 42, 123). Physics, world,
//   config and balance are untouched — only autopilot logic.
// - 7 Des 2026 (review R-01): physics.js fixed (SCAN. → FUEL. for
//   scanDurationScanner), so the scanner skip below is DELETED — the
//   autopilot buys the scanner again and the soak re-tests that path.
//   The workaround text is kept here as history; the live code no
//   longer skips any upgrade.

import { GATE, OUTPOST, SCAN, SHIP } from './config.js';
import { atlasCount, nextRouteSite } from './world.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// --- per-run autopilot state -------------------------------------------------
// driveAutopilot is called once per fixed step (1/60 s). The game object is
// re-used across retries (main.js resetRun copies fresh fields into the same
// object), so state is keyed to the object AND to runTime going backwards.
let stateGame = null;
let lastRunTime = 0;
let stepCount = 0;
let via = null; // detour waypoint {x, y} for the current leg, or null
let viaFor = null; // site id the detour belongs to
let escapeUntil = 0; // stepCount until which the stall escape runs
let escapeHeading = 0;
let escapeSide = 1; // alternates +1/-1 so a failed escape isn't repeated
let stallMark = null; // {x, y, step} — last 3 s position sample

function resetState(game) {
  stateGame = game;
  lastRunTime = game.runTime;
  stepCount = 0;
  via = null;
  viaFor = null;
  escapeUntil = 0;
  escapeHeading = 0;
  escapeSide = 1;
  stallMark = null;
}

// --- gap steering ------------------------------------------------------------
// Clearance along a ray from the ship: the smallest surface-to-surface gap
// (rock edge minus ship radius) at any sample point, and how far along the
// ray that tightest point sits. A rock far ahead is not a threat yet; a
// rock 40 px off the nose is.
function rayClearance(game, hx, hy, len) {
  const ship = game.ship;
  let best = Infinity;
  let bestAt = len;
  const steps = Math.max(1, Math.ceil(len / 25));
  for (let i = 1; i <= steps; i++) {
    const d = i * 25;
    const px = ship.x + hx * d;
    const py = ship.y + hy * d;
    for (const a of game.world.asteroids) {
      // Squared-distance test (hardening 7 Des 2026): the clearance is
      // d - a.r - SHIP.radius, so a rock can only beat the current best
      // when d < best + a.r + SHIP.radius. Compare d² against that
      // threshold squared and take the square root only for a genuine
      // new minimum — identical decisions, no per-rock hypot.
      const dx = px - a.x;
      const dy = py - a.y;
      const d2 = dx * dx + dy * dy;
      const limit = best + a.r + SHIP.radius;
      if (limit > 0 && d2 < limit * limit) {
        const c = Math.sqrt(d2) - a.r - SHIP.radius;
        if (c < best) { best = c; bestAt = d; }
      }
    }
  }
  return { clear: best, at: bestAt };
}

// Gap-steering dodge: if the ship's actual path (velocity direction when
// moving, target direction when slow) is blocked by a rock that is actually
// close, sample candidate headings around the target heading and steer
// toward the one with the most clearance. The old single-rock dodge turned
// a fixed 60° off the nearest rock on the look-ahead point — in a dense
// belt that turn routinely pointed straight at the next rock (the
// Aurelia→Ochre pinball deaths), and it used the ship's facing when the
// ship was stopped, so a rock on the facing line made it spin in place.
// Returns a heading, or null when the path ahead is clear.
function dodgeAngle(game, toTarget) {
  const ship = game.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  const dir = speed > 40 ? Math.atan2(ship.vy, ship.vx) : toTarget;
  // Only dodge a threat that is actually imminent: closer than
  // 100 + 0.75×speed px along the path (~1.3 s at cruise). Rocks further
  // out are the cruise-speed problem, not a dodge problem.
  const horizon = 100 + speed * 0.75;
  const probe = rayClearance(game, Math.cos(dir), Math.sin(dir), horizon + 60);
  if (probe.clear >= 55 || probe.at > horizon) return null;
  let bestAngle = null;
  let bestScore = -Infinity;
  for (let deg = -135; deg <= 135; deg += 15) {
    if (deg === 0) continue;
    const a = toTarget + (deg * Math.PI) / 180;
    const c = rayClearance(game, Math.cos(a), Math.sin(a), 260);
    // Prefer clearance, but don't wander: a 15° turn into open space
    // beats a 120° turn into slightly opener space.
    const score = Math.min(c.clear, 260) - Math.abs(deg) * 1.2;
    if (score > bestScore) { bestScore = score; bestAngle = a; }
  }
  return bestAngle;
}

// game: the live game object (see main.js). Returns a drive plus one
// optional action for main.js to apply ('dock' | 'undock' | 'warp' |
// 'refuel' | 'fill' | 'repair' | 'repairFull' | 'buy1'..'buy4').
export function driveAutopilot(game) {
  const ship = game.ship;
  const mods = game.mods;
  const drive = { thrust: false, brake: false, rotate: 0, scan: false, action: null };

  if (game !== stateGame || game.runTime < lastRunTime) resetState(game);
  lastRunTime = game.runTime;
  stepCount++;

  if (game.docked) {
    // Outpost chores, cheapest-first, then leave.
    stallMark = null;
    if (game.ore < 5 && game.fuel < 35) {
      // Emergency fuel is free — take it, then leave.
      drive.action = 'refuel';
      return drive;
    }
    // Fill the tank only when the whole fill is affordable; otherwise top
    // up +25 at a time (5 ORE each). Asking for an unaffordable fill every
    // step wedges the ship docked forever (the run-5 stall).
    const fillCost = Math.ceil((mods.fuelMax - game.fuel) / 5);
    if (fillCost > 0 && game.ore >= fillCost) { drive.action = 'fill'; return drive; }
    if (game.fuel < mods.fuelMax && game.ore >= 5) { drive.action = 'refuel'; return drive; }
    if (game.hull < mods.hullMax && game.ore >= 5) { drive.action = 'repairFull'; return drive; }
    // Buy what it can afford. If the ship ARRIVED battered, Titanium Hull
    // jumps the queue — it halves radiation and cuts asteroid damage by a
    // third. (Judged on arrival hull, not current hull: repair runs first
    // and would otherwise hide how bad the trip in was.)
    // Keep a 10-ORE repair reserve: never spend the last of the ore on an
    // upgrade, or the next dock cannot repair at all (the run-4 stall).
    // Titanium may break the reserve when the ship arrived half-dead.
    //
    // (History: the Deep-Field Scanner used to be skipped here because
    // physics.js read SCAN.scanDurationScanner, which config.js never
    // defined — mods.scanTime was undefined and every scan went NaN.
    // Fixed 7 Des 2026 (review R-01: SCAN. → FUEL.), skip deleted, the
    // scanner is buyable again and the soak re-tests that path.)
    const order = [...game.upgradeList];
    const arrivalHull = game.dockHull ?? game.hull;
    if (!game.upgrades.titanium && arrivalHull < mods.hullMax * 0.85) {
      order.sort((a, b) => (a.key === 'titanium' ? -1 : b.key === 'titanium' ? 1 : a.slot - b.slot));
    }
    for (const up of order) {
      if (game.upgrades[up.key] || game.ore < up.ore || game.data < up.data) continue;
      const breaksReserve = game.ore - up.ore < 10;
      const criticalTitanium = up.key === 'titanium' && arrivalHull < mods.hullMax * 0.5;
      if (breaksReserve && !criticalTitanium) continue;
      drive.action = `buy${up.slot}`;
      return drive;
    }
    drive.action = 'undock';
    return drive;
  }

  const atlas = atlasCount(game.world);
  const fuelPct = game.fuel / mods.fuelMax;

  // Pick a destination. The next route site is resolved first so the
  // divert-home rules can see how close the ship already is to it:
  // once the ship is inside 150 px of the next site it is COMMITTED to
  // that scan — diverting home for low fuel / battered hull mid-scan
  // abandons a nearly finished scan, and (seed 42, Pyre) the ship then
  // flies home, cannot repair (ore < 5), and returns with the same low
  // hull to die finishing the same scan. A 3 s scan is always worth
  // finishing; the dock can wait until the site is mapped.
  const nextSite = nextRouteSite(game.world);
  const distNext = nextSite
    ? Math.hypot(nextSite.x - ship.x, nextSite.y - ship.y)
    : Infinity;
  const committed = !!nextSite && distNext <= 150;

  let tx;
  let ty;
  let kind;
  let targetSite = null;
  if (atlas >= 8) {
    tx = GATE.x; ty = GATE.y; kind = 'gate';
  } else if (!committed && ((fuelPct <= 0.28
    || (game.hull <= game.mods.hullMax * 0.45 && game.ore >= 5)) && atlas > 0)) {
    // Head home on low fuel OR a battered hull — the outpost repairs, and
    // a hull-critical dock is what buys Titanium before the last sites.
    // No docking for hull alone when repair is unaffordable (ore < 5):
    // docking anyway just loops dock/undock forever with a broken ship.
    tx = OUTPOST.x; ty = OUTPOST.y; kind = 'outpost';
  } else {
    const next = nextSite;
    if (!next) { tx = GATE.x; ty = GATE.y; kind = 'gate'; }
    else { tx = next.x; ty = next.y; kind = 'site'; targetSite = next; }
  }

  // --- detour: Aurelia → Ochre must not fly straight through the belt -----
  // The straight line Aurelia (2880,2480) → Ochre (1220,2460) runs along
  // y≈2470 straight through the centre of both belts — Aurelia's 8-rock
  // ice ring and Ochre's 9-rock metal cluster — plus rocks that have
  // drifted into the corridor between them. That is where the verifier's
  // seed-7 runs died deterministically (hull 68→0 in ~15 s at x≈2080).
  // Route via the outpost (2000,2000) instead: the ship leaves Aurelia's
  // ring to the north-west, crosses the outpost safe zone (radius 340 px,
  // kept asteroid-free by physics), then approaches Ochre from the east.
  // Same two ring crossings, but the long middle leg flies through open
  // space instead of the densest line in the sector. The detour is only
  // armed while the ship is still east of the outpost (i.e. coming from
  // Aurelia); after a dock, or once past the waypoint, the leg is direct.
  if (kind === 'site' && targetSite && targetSite.id === 'ochre' && ship.x > 2100) {
    via = { x: OUTPOST.x, y: OUTPOST.y };
    viaFor = 'ochre';
  }
  if (via && (kind !== 'site' || !targetSite || targetSite.id !== viaFor)) {
    via = null;
    viaFor = null;
  }
  if (via) {
    const dVia = Math.hypot(ship.x - via.x, ship.y - via.y);
    if (dVia < 220) { via = null; viaFor = null; }
    else { tx = via.x; ty = via.y; }
  }

  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);

  // --- site approach: slow down inside the scan ring and hold the scanner --
  if (kind === 'site') {
    const target = game.world.sites.find((s) => s.x === tx && s.y === ty);
    if (target && dist <= Math.min(mods.scanRadius - 8, 120)) {
      // Hold the scan and tank any hit: the scan is 1.8–3.0 s and a hit
      // costs 8–20 hull, while breaking off to dodge restarts the scan
      // and strands the ship in the site's radiation cloud (run-10/15/16
      // Cygnus death: ~30 s in the cloud, scan never finishing).
      // The 120 px approach matters more than the tanking: the site
      // clear zone keeps rocks 190+ px from the site centre, so a ship
      // scanning from 120 px sits where rocks cannot reach it — the
      // old 212 px scan spot (scanner radius) is OUTSIDE the clear
      // zone, in the rock band, where every knockback ejects the ship
      // from the ring and the fly-back decays all scan progress.
      // Brake to scan speed, then scan.
      stallMark = null;
      if (speed > SCAN.maxSpeed * 0.8) {
        drive.brake = true;
        const want = Math.atan2(dy, dx);
        drive.rotate = clamp(angleDiff(want, ship.angle) * 2.5, -1, 1) * SHIP.rotSpeed;
        return drive;
      }
      drive.scan = true;
      // Gentle station-keeping: counter drift with a little thrust.
      const want = Math.atan2(-ship.vy, -ship.vx);
      if (speed > 40) drive.rotate = clamp(angleDiff(want, ship.angle) * 2.5, -1, 1) * SHIP.rotSpeed;
      return drive;
    }
  }

  // --- dock / warp when close and slow ---------------------------------------
  if (kind === 'outpost' && dist <= OUTPOST.dockRadius && speed <= 100) {
    drive.action = 'dock';
    return drive;
  }
  if (kind === 'gate' && atlas >= 8 && dist <= GATE.warpRadius) {
    drive.action = 'warp';
    return drive;
  }

  // --- anti-stall: if the ship has barely moved in 3 s, thrust out ---------
  // The seed-42 failure: ~60 s spinning in place at (2781,1768) with
  // speed ~0 — the dodge kept turning the ship toward/away from a rock on
  // its facing line while thrust stayed off, so it never moved. Sample the
  // position every 3 s; if it moved < 30 px while still far from the
  // target, run a 2.5 s escape: ignore the dodge, turn to a heading away
  // from the nearest rock (or 90° off-target, alternating side each time
  // so a failed escape isn't repeated verbatim) and THRUST through the
  // turn. A stopped turn is what stalls; a moving ship can dodge.
  if (!stallMark) stallMark = { x: ship.x, y: ship.y, step: stepCount };
  else if (stepCount - stallMark.step >= 180) {
    const moved = Math.hypot(ship.x - stallMark.x, ship.y - stallMark.y);
    if (moved < 30 && dist > 250 && stepCount >= escapeUntil) {
      let nearest = null;
      let nearestD = Infinity;
      for (const a of game.world.asteroids) {
        const d = Math.hypot(a.x - ship.x, a.y - ship.y) - a.r;
        if (d < nearestD) { nearestD = d; nearest = a; }
      }
      if (nearest && nearestD < 300) {
        escapeHeading = Math.atan2(ship.y - nearest.y, ship.x - nearest.x);
      } else {
        escapeHeading = Math.atan2(dy, dx) + escapeSide * (Math.PI / 2);
        escapeSide = -escapeSide;
      }
      escapeUntil = stepCount + 150;
    }
    stallMark = { x: ship.x, y: ship.y, step: stepCount };
  }
  if (stepCount < escapeUntil) {
    const diff = angleDiff(escapeHeading, ship.angle);
    drive.rotate = clamp(diff * 2.5, -1, 1) * SHIP.rotSpeed;
    if (Math.abs(diff) < 1.0) drive.thrust = true;
    return drive;
  }

  // --- fly to the target -------------------------------------------------------
  // Steer toward the target, dodging only when a rock is actually on the
  // path ahead (gap steering off the velocity). No thrust while the dodge
  // turn is wide: thrusting through a dodge carries the ship into the
  // next rock in a dense belt (runs 7–9, and run 18's stall-escape
  // thrust, which died at t=100 s pinballing through the Ochre belt).
  // A stopped turn is slow but it does not blunder — and the stall
  // detector above now catches the one case where it never ends.
  const toTarget = Math.atan2(dy, dx);
  const dodge = dodgeAngle(game, toTarget);
  const want = dodge !== null ? dodge : toTarget;
  const diff = angleDiff(want, ship.angle);
  drive.rotate = clamp(diff * 2.5, -1, 1) * SHIP.rotSpeed;

  // Cruise speed: full tilt far away, taper inside 260 px so we arrive slow.
  // The floor stays high (90) so the ship spends as little time as possible
  // inside radiation clouds wrapped around the sites — but inside 500 px
  // of a site, cap at 85: the site belts are dense (Ochre's 9-rock ring),
  // and at full speed the dodge has no time to react (run-7 death).
  // In a dense rock field (4+ rocks within ~300 px) cap at 75 instead:
  // the gap-steering dodge needs reaction time, and a slower ship takes
  // fewer hits per crossing. Not applied inside a radiation cloud, where
  // lingering costs hull per second.
  // Proximity speed limit (seed-42 debug: the ship flew the Kestrel→Pyre
  // leg at the full Ion 205 px/s and met a rock 416 px ahead — 2 s later
  // it was at 16 px taking a 20-hull hit, then a second hit, 63→31 in
  // ~2 s. At 205 px/s the dodge horizon is only ~1.2 s of flight. Cap
  // cruise by distance to the nearest rock so the ship is already slow
  // before the dodge has to fire: <600 px → 120, <350 px → 90.)
  let cruise = Math.min(
    mods.maxSpeed,
    (kind === 'site' ? 90 + dist * 0.55 : 70 + dist * 0.5),
  );
  if (kind === 'site' && dist < 500) cruise = Math.min(cruise, 85);
  let nearRocks = 0;
  let nearestRock = Infinity;
  for (const a of game.world.asteroids) {
    const dRock = Math.hypot(a.x - ship.x, a.y - ship.y) - a.r;
    if (dRock < 300) nearRocks++;
    if (dRock < nearestRock) nearestRock = dRock;
  }
  if (nearRocks >= 4 && !ship.inRad) cruise = Math.min(cruise, 75);
  if (nearestRock < 350) cruise = Math.min(cruise, 90);
  else if (nearestRock < 600) cruise = Math.min(cruise, 120);
  if (Math.abs(diff) < 0.7 && speed < cruise) drive.thrust = true;
  if (speed > cruise + 25) drive.brake = true;
  // Never thrust backwards past the target.
  if (dist < 120 && speed > 70) drive.brake = true;
  return drive;
}
