// HELIOS DRIFT — world.js
// Builds the 4000x4000 sector once (seeded) and answers spatial queries.
// Fixed objects (outpost, gate, 8 sites) never move; asteroids drift slowly
// on fixed headings; the starfield is three parallax layers.

import { ASTEROIDS, CLOUDS, GATE, OUTPOST, ROUTE_ORDER, SITES, WORLD } from './config.js';
import { mulberry32, range } from './random.js';

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    sites: SITES.map((s) => ({
      ...s, mapped: false, progress: 0, pulse: rng() * TAU,
    })),
    asteroids: [],
    clouds: CLOUDS.map((c) => ({ ...c, seed: rng() * TAU })),
    stars: [],
    nebulae: [],
    outpost: { ...OUTPOST, spin: 0 },
    gate: { ...GATE },
  };

  // --- starfield: 3 parallax layers, denser far away -----------------------
  const layers = [
    { n: 260, color: '#E2E8F0', size: 1.0, par: 0.25 },
    { n: 150, color: '#94A3B8', size: 1.6, par: 0.5 },
    { n: 80, color: '#60A5FA', size: 2.2, par: 0.8 },
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.n; i++) {
      world.stars.push({
        x: rng() * WORLD.w,
        y: rng() * WORLD.h,
        r: layer.size * (0.6 + rng() * 0.8),
        color: layer.color,
        par: layer.par,
        tw: rng() * TAU,
      });
    }
  }

  // --- soft nebula blobs ----------------------------------------------------
  const nebColors = ['#162447', '#241744', '#162447', '#1E2A4A', '#241744'];
  for (let i = 0; i < 9; i++) {
    world.nebulae.push({
      x: range(rng, 300, 3700),
      y: range(rng, 300, 3700),
      r: range(rng, 420, 900),
      color: nebColors[i % nebColors.length],
      alpha: range(rng, 0.35, 0.6),
    });
  }

  // --- asteroids: named clusters first, then corridor fill ------------------
  const placed = [];
  const clearOfFixed = (x, y, r) => {
    if (dist2(x, y, OUTPOST.x, OUTPOST.y) < (OUTPOST.safeRadius + r) ** 2) return false;
    for (const s of world.sites) {
      if (dist2(x, y, s.x, s.y) < (190 + r) ** 2) return false;
    }
    if (dist2(x, y, GATE.x, GATE.y) < (160 + r) ** 2) return false;
    for (const a of placed) {
      if (dist2(x, y, a.x, a.y) < (a.r + r + 26) ** 2) return false;
    }
    return true;
  };
  const addAsteroid = (x, y, r) => {
    const drift = range(rng, 4, 10);
    const heading = rng() * TAU;
    const craters = [];
    const nC = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < nC; i++) {
      craters.push({
        a: rng() * TAU,
        d: r * range(rng, 0.15, 0.55),
        r: r * range(rng, 0.18, 0.3),
      });
    }
    const rock = {
      x, y, r,
      vx: Math.cos(heading) * drift,
      vy: Math.sin(heading) * drift,
      spin: range(rng, -0.25, 0.25),
      rot: rng() * TAU,
      verts: 9,
      wobble: Array.from({ length: 9 }, () => range(rng, 0.82, 1.12)),
      craters,
    };
    placed.push(rock);
    return rock;
  };
  const scatterNear = (cx, cy, count, r, spread) => {
    let tries = 0;
    let made = 0;
    while (made < count && tries < 400) {
      tries++;
      const a = rng() * TAU;
      const d = range(rng, spread * 0.4, spread);
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      if (x < 80 || x > 3920 || y < 80 || y > 3920) continue;
      if (!clearOfFixed(x, y, r)) continue;
      addAsteroid(x, y, r);
      made++;
    }
  };

  // Named clusters from the design brief (§3 hazards).
  scatterNear(2780, 1520, 5, ASTEROIDS.rSmall, 320); // Sable: 5 small, east
  scatterNear(1220, 2460, 9, ASTEROIDS.rLarge, 420); // Ochre: dense metal cluster
  scatterNear(3320, 3360, 8, ASTEROIDS.rSmall, 380); // Nadir: 8 slow ice rocks
  scatterNear(960, 1180, 6, ASTEROIDS.rSmall, 420); // Vespera belt
  scatterNear(2880, 2480, 8, ASTEROIDS.rLarge, 460); // Aurelia ice ring belt

  // Corridor fill to reach 45 small / 40 large.
  const wantSmall = ASTEROIDS.small - placed.filter((a) => a.r === ASTEROIDS.rSmall).length;
  const wantLarge = ASTEROIDS.large - placed.filter((a) => a.r === ASTEROIDS.rLarge).length;
  let tries = 0;
  let madeSmall = 0;
  let madeLarge = 0;
  while ((madeSmall < wantSmall || madeLarge < wantLarge) && tries < 6000) {
    tries++;
    const x = range(rng, 90, 3910);
    const y = range(rng, 90, 3910);
    const small = madeSmall < wantSmall && (madeLarge >= wantLarge || rng() < 0.55);
    const r = small ? ASTEROIDS.rSmall : ASTEROIDS.rLarge;
    if (!clearOfFixed(x, y, r)) continue;
    addAsteroid(x, y, r);
    if (small) madeSmall++; else madeLarge++;
  }
  world.asteroids = placed;
  return world;
}

// --- queries -----------------------------------------------------------------

export function nearestSite(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sites) {
    const d = dist2(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return { site: best, dist: Math.sqrt(bestD) };
}

export function nearestUnmappedSite(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sites) {
    if (s.mapped) continue;
    const d = dist2(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best ? { site: best, dist: Math.sqrt(bestD) } : null;
}

// Next site in the recommended route order (design §10), not the nearest:
// the waypoint pill and the autopilot both follow the route.
export function nextRouteSite(world) {
  for (const id of ROUTE_ORDER) {
    const s = world.sites.find((site) => site.id === id);
    if (s && !s.mapped) return s;
  }
  return null;
}

export function atlasCount(world) {
  return world.sites.filter((s) => s.mapped).length;
}

export function siteById(world, id) {
  return world.sites.find((s) => s.id === id) || null;
}

export function cloudAt(world, x, y) {
  for (const c of world.clouds) {
    if (dist2(x, y, c.x, c.y) < c.r * c.r) return c;
  }
  return null;
}

export function asteroidsNear(world, x, y, r) {
  const out = [];
  for (const a of world.asteroids) {
    const rr = a.r + r;
    if (dist2(x, y, a.x, a.y) < rr * rr) out.push(a);
  }
  return out;
}
