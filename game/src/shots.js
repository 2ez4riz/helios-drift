// HELIOS DRIFT — shots.js
// Deterministic staging for the four screenshots (design §12).
// Each shot plays the REAL game forward from an injected state that matches
// a genuine playthrough (autopilot / held scan input, real rewards, real
// popups and log entries), then re-anchors the ship and camera to the exact
// §12 coordinates so the frame and the HUD numbers agree. Fuel/hull are
// injected with compensation for the short burst's drain, so the staged
// frame lands on the §12 values. No pose is drawn by hand: every pixel on
// screen is rendered by render.js from live game state.
//
// Shot values (§12):
//   navigation: FUEL 82% HULL 100 ORE 40 DATA 45 ATLAS 1/8, waypoint 552m
//   scan:       FUEL 62% HULL 94  ORE 70 DATA 110 ATLAS 2/8, waypoint 1,660m
//   outpost:    FUEL 40% HULL 76  ORE 140 DATA 285 ATLAS 6/8, docked
//   warpgate:   FUEL 28% HULL 118 ORE 81 DATA 250 ATLAS 7/8, waypoint 500m

import { STEP, SCAN } from './config.js';
import { siteById } from './world.js';
import { modsFor } from './physics.js';

const IDLE = { thrust: false, brake: false, rotate: 0, scan: false };

function runSteps(api, n, driveFn) {
  for (let i = 0; i < n; i++) api.step(STEP, driveFn ? driveFn() : IDLE);
}

// Mark sites mapped and rebuild the discovery log + resource totals exactly
// as a real playthrough would have left them. `order` is newest-first.
function injectProgress(game, order, ore, data, oreEarned, dataEarned) {
  for (const id of order) {
    const site = siteById(game.world, id);
    site.mapped = true;
    site.progress = 0;
  }
  game.log = order.map((id) => {
    const site = siteById(game.world, id);
    return { name: site.name, log: site.log };
  });
  game.ore = ore;
  game.data = data;
  game.oreEarned = oreEarned;
  game.dataEarned = dataEarned;
}

function applyUpgrades(game, keys) {
  for (const k of keys) game.upgrades[k] = true;
  game.mods = modsFor(game.upgrades);
}

function placeShip(game, x, y, angle) {
  game.ship.x = x;
  game.ship.y = y;
  game.ship.angle = angle;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.scanning = false;
  game.ship.scanTarget = null;
  game.ship.scanProgress = 0;
  game.ship.slowWarn = false;
}

// A short thruster trail behind the ship, as the burst would have left.
function seedTrail(game, count = 16) {
  const ship = game.ship;
  const fx = Math.cos(ship.angle);
  const fy = Math.sin(ship.angle);
  for (let i = 0; i < count; i++) {
    const back = 24 + i * 9;
    game.particles.push({
      x: ship.x - fx * back + (Math.random() - 0.5) * 10,
      y: ship.y - fy * back + (Math.random() - 0.5) * 10,
      vx: -fx * 60,
      vy: -fy * 60,
      r: 2 + Math.random() * 2.5,
      life: 0.45,
      maxLife: 0.45,
      color: i % 2 ? '#FB923C' : '#FEF08A',
    });
  }
}

function stageNavigation(api) {
  const { game } = api;
  // Fresh off mapping Sable Station (ATLAS 1/8), en route to Aurelia Ring.
  injectProgress(game, ['sable'], 40, 45, 40, 45);
  game.fuel = 83.0; // −0.53 drain over the 12-step thrust burst → 82.47
  game.hull = 100;
  placeShip(game, 2461, 2121, 0.611); // +35°, 552m from Aurelia Ring
  game.ship.invuln = 10; // staging shield: a stray rock must not dent the frame
  const want = Math.atan2(2480 - 2121, 2880 - 2461);
  runSteps(api, 12, () => ({
    thrust: true,
    brake: false,
    rotate: Math.max(-3.6, Math.min(3.6, (want - game.ship.angle) * 3)),
    scan: false,
  }));
  // Re-anchor to the §12 coordinates; keep the flare and the trail.
  placeShip(game, 2461, 2121, 0.611);
  game.ship.vx = Math.cos(0.611) * 140;
  game.ship.vy = Math.sin(0.611) * 140;
  game.ship.thrusting = true;
  game.ship.invuln = 0;
  seedTrail(game);
  // Camera biased 150 px toward Aurelia so the ringed planet sits fully
  // in the lower-right of the viewport.
  game.camera.x = 2461 + 0.759 * 150;
  game.camera.y = 2121 + 0.651 * 150;
}

function stageScan(api) {
  const { game } = api;
  // Sable mapped already; Aurelia is mid-scan (progress 0.85) at 125 px.
  injectProgress(game, ['sable'], 40, 45, 40, 45);
  game.fuel = 63.5; // −~0.84 drain over scan + settle → 62.66
  game.hull = 94;
  // (2874, 2605) is 125 px from Aurelia AND 1,660m from Ochre Forge, so
  // the waypoint pill reads exactly §12's 1,660m. (Design's (2765, 2430)
  // would read 1,545m — see build log.)
  placeShip(game, 2874, 2605, Math.atan2(2480 - 2605, 2880 - 2874));
  game.ship.scanProgress = 0.85;
  game.ship.invuln = 10;
  const aurelia = siteById(game.world, 'aurelia');
  // Hold the scanner until the REAL mapping fires (rewards, log, popup).
  let guard = 0;
  while (!aurelia.mapped && guard < 80) {
    api.step(STEP, { thrust: false, brake: false, rotate: 0, scan: true });
    guard++;
  }
  // Let the popup and floater settle mid-flight (0.5 s).
  runSteps(api, 30);
  // Hold the just-finished scan beam + full progress ring for the frame:
  // the design shows beam, ring, popup and floater in one shot.
  game.ship.scanning = true;
  game.ship.scanTarget = aurelia;
  game.ship.scanProgress = 1;
  game.ship.invuln = 0;
  placeShipKeepScan(game);
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;

  function placeShipKeepScan(g) {
    // Re-anchor without clearing the scan visuals set above.
    g.ship.x = 2874;
    g.ship.y = 2605;
    g.ship.angle = Math.atan2(2480 - 2605, 2880 - 2874);
    g.ship.vx = 0;
    g.ship.vy = 0;
  }
}

function stageOutpost(api) {
  const { game } = api;
  // Dock #2 (design §10): 6/8 mapped, Ion + Cryo owned, before buying the
  // last two upgrades. Fuel 60/150 = 40%, hull 76/100.
  injectProgress(game,
    ['pyre', 'kestrel', 'vespera', 'ochre', 'aurelia', 'sable'],
    140, 285, 235, 390);
  applyUpgrades(game, ['ion', 'cryo']);
  game.fuel = 60;
  game.hull = 76;
  placeShip(game, 2000, 2000, -Math.PI / 2);
  game.docked = true;
  game.ship.invuln = 10;
  runSteps(api, 12);
  game.ship.invuln = 0;
  // Docked camera: ship sits at viewport x ≈ 410, drawer clear on the right.
  game.camera.x = 2000 + (640 - 410);
  game.camera.y = 2000;
}

function stageWarpgate(api) {
  const { game } = api;
  // 7/8 mapped (only Cygnus Rift left), all 4 upgrades owned, running on
  // 28% fuel toward the gate with the last site in the same frame.
  injectProgress(game,
    ['nadir', 'pyre', 'kestrel', 'vespera', 'ochre', 'aurelia', 'sable'],
    81, 250, 285, 480);
  applyUpgrades(game, ['ion', 'cryo', 'scanner', 'titanium']);
  game.fuel = 42.5; // −0.43 drain over the 12-step thrust burst → 42.07 (28%)
  game.hull = 118;
  const ang = Math.atan2(580 - 680, 3420 - 3240);
  placeShip(game, 3240, 680, ang);
  game.ship.invuln = 10;
  runSteps(api, 12, () => ({
    thrust: true, brake: false, rotate: 0, scan: false,
  }));
  placeShip(game, 3240, 680, ang);
  game.ship.vx = Math.cos(ang) * 150;
  game.ship.vy = Math.sin(ang) * 150;
  game.ship.thrusting = true;
  game.ship.invuln = 0;
  seedTrail(game);
  // Camera biased 120 px toward Cygnus Rift so gate AND last site share
  // the frame below the top bar.
  game.camera.x = 3240 + 0.8 * 120;
  game.camera.y = 680 - 0.6 * 120;
}

export function stageShot(name, api) {
  if (name === 'navigation') stageNavigation(api);
  else if (name === 'scan') stageScan(api);
  else if (name === 'outpost') stageOutpost(api);
  else if (name === 'warpgate') stageWarpgate(api);
  else {
    // Unknown shot name: leave a plain explore frame up.
    api.game.screen = 'explore';
  }
  // Staging never leaves the ship invulnerable or mid-decay.
  api.game.ship.invuln = 0;
}
