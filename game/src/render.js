// HELIOS DRIFT — render.js
// Everything visible: the sector (starfield, nebulae, clouds, asteroids,
// sites, outpost, gate, ship, particles), the HUD exactly as design §11
// lays it out on 1280x720, and the title/launch/pause/victory/defeat
// screens. Pure drawing from game state; it never mutates the game except
// recording clickable button rects into game.uiButtons.

import { HUD, OUTPOST, GATE, PALETTE, SCREEN, UPGRADES, VIEW } from './config.js';
import { atlasCount, nextRouteSite } from './world.js';

const TAU = Math.PI * 2;
const MONO = "'JetBrains Mono', 'Consolas', monospace";
const SANS = "'Inter', 'Segoe UI', sans-serif";

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, r, fill, border, lw = 1.5) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function text(ctx, str, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, maxW) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

function fmtNum(n) {
  return n.toLocaleString('en-US');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // Static background gradient, created once and reused every frame
  // (hardening 7 Des 2026 — was recreated per frame). Same stops and
  // geometry, so the painted pixels are identical. Nebula gradients
  // still move with the camera and stay per-frame.
  const bgGradient = ctx.createRadialGradient(640, 360, 80, 640, 360, 900);
  bgGradient.addColorStop(0, PALETTE.bgNebula);
  bgGradient.addColorStop(1, PALETTE.bgDeep);

  function draw(state) {
    const game = state;
    const ship = game.ship;
    const t = game.animT;
    game.uiButtons = [];
    ctx.clearRect(0, 0, VIEW.w, VIEW.h);

    // Camera with screen shake.
    let shakeX = 0;
    let shakeY = 0;
    if (game.shakeT > 0) {
      const s = game.shake * (game.shakeT / 0.25);
      shakeX = (Math.random() * 2 - 1) * s;
      shakeY = (Math.random() * 2 - 1) * s;
    }
    const camX = game.camera.x + shakeX;
    const camY = game.camera.y + shakeY;
    const toScreenX = (wx) => VIEW.w / 2 + (wx - camX);
    const toScreenY = (wy) => VIEW.h / 2 + (wy - camY);
    const inView = (wx, wy, m) => {
      const sx = toScreenX(wx);
      const sy = toScreenY(wy);
      return sx > -m && sx < VIEW.w + m && sy > -m && sy < VIEW.h + m;
    };

    // --- background ----------------------------------------------------------
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);

    // Nebulae (world space, soft radial blobs).
    for (const n of game.world.nebulae) {
      if (!inView(n.x, n.y, n.r)) continue;
      const g = ctx.createRadialGradient(toScreenX(n.x), toScreenY(n.y), 0, toScreenX(n.x), toScreenY(n.y), n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(6,9,19,0)');
      ctx.globalAlpha = n.alpha;
      ctx.fillStyle = g;
      ctx.fillRect(toScreenX(n.x) - n.r, toScreenY(n.y) - n.r, n.r * 2, n.r * 2);
      ctx.globalAlpha = 1;
    }

    // Starfield: 3 parallax layers, wrapped across the screen.
    for (const s of game.world.stars) {
      const sx = (((s.x - camX * s.par) % 1400) + 1400) % 1400 - 60;
      const sy = (((s.y - camY * s.par) % 860) + 860) % 860 - 70;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.5 + s.tw);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // --- radiation clouds ------------------------------------------------------
    for (const c of game.world.clouds) {
      if (!inView(c.x, c.y, c.r + 40)) continue;
      const sx = toScreenX(c.x);
      const sy = toScreenY(c.y);
      ctx.fillStyle = PALETTE.radiationFill;
      ctx.beginPath();
      ctx.arc(sx, sy, c.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = PALETTE.radiationBorder;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(sx, sy, c.r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      // Drifting green motes.
      for (let i = 0; i < 7; i++) {
        const a = c.seed + i * 0.9 + t * 0.12;
        const d = c.r * (0.3 + 0.55 * ((i * 0.37) % 1));
        ctx.fillStyle = PALETTE.radiationParticle;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d, 2, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // --- asteroids ---------------------------------------------------------------
    for (const a of game.world.asteroids) {
      if (!inView(a.x, a.y, a.r + 30)) continue;
      const sx = toScreenX(a.x);
      const sy = toScreenY(a.y);
      ctx.beginPath();
      for (let i = 0; i < a.verts; i++) {
        const ang = a.rot + (i / a.verts) * TAU;
        const rad = a.r * a.wobble[i];
        const px = sx + Math.cos(ang) * rad;
        const py = sy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = PALETTE.asteroidFill;
      ctx.fill();
      ctx.strokeStyle = PALETTE.asteroidRim;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      for (const c of a.craters) {
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a.rot + c.a) * c.d, sy + Math.sin(a.rot + c.a) * c.d, c.r, 0, TAU);
        ctx.fill();
      }
    }

    // --- sites ---------------------------------------------------------------------
    for (const site of game.world.sites) {
      if (!inView(site.x, site.y, site.visualRadius + 160)) continue;
      drawSite(site, toScreenX(site.x), toScreenY(site.y), t, game);
    }

    // --- outpost ---------------------------------------------------------------------
    drawOutpost(game, toScreenX(OUTPOST.x), toScreenY(OUTPOST.y), t);

    // --- aether gate -------------------------------------------------------------------
    drawGate(game, toScreenX(GATE.x), toScreenY(GATE.y), t);

    // --- scan beam + ring ---------------------------------------------------------------
    if (ship.scanning && ship.scanTarget) {
      const sx = toScreenX(ship.x);
      const sy = toScreenY(ship.y);
      const txp = toScreenX(ship.scanTarget.x);
      const typ = toScreenY(ship.scanTarget.y);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(txp, typ);
      ctx.stroke();
      const ringR = 26 + ((t * 60) % 40);
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.9 - (ringR - 26) / 40})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, ringR, 0, TAU);
      ctx.stroke();
      // Progress ring around the site.
      const pr = ship.scanTarget.visualRadius + 16;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(txp, typ, pr, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(txp, typ, pr, -Math.PI / 2, -Math.PI / 2 + ship.scanProgress * TAU);
      ctx.stroke();
    }

    // --- particles ------------------------------------------------------------------------
    for (const p of game.particles) {
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y);
      if (sx < -20 || sx > VIEW.w + 20 || sy < -20 || sy > VIEW.h + 20) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.r * (0.5 + 0.5 * (p.life / p.maxLife)), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // --- floating texts ----------------------------------------------------------------------
    for (const f of game.floaters) {
      const sx = toScreenX(f.x);
      const sy = toScreenY(f.y) - (1 - f.life / f.maxLife) * 45;
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 2);
      text(ctx, f.str, sx, sy, `bold 18px ${MONO}`, f.color, 'center');
    }
    ctx.globalAlpha = 1;

    // --- ship ----------------------------------------------------------------------------------
    if (game.screen !== SCREEN.TITLE) drawShip(game, toScreenX(ship.x), toScreenY(ship.y), t);

    // --- world-space prompts & badges -------------------------------------------------------------
    drawWorldPrompts(game, toScreenX, toScreenY, t);

    // --- radiation vignette --------------------------------------------------------------------------
    if (ship.inRad && game.screen === SCREEN.EXPLORE) {
      const pulse = 0.22 + 0.1 * Math.sin(t * 6);
      const vg = ctx.createRadialGradient(640, 360, 240, 640, 360, 720);
      vg.addColorStop(0, 'rgba(168, 85, 247, 0)');
      vg.addColorStop(1, `rgba(239, 68, 68, ${pulse})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    }

    // --- HUD (screen space) ----------------------------------------------------------------------------
    if (game.screen !== SCREEN.TITLE) {
      drawTopBar(game);
      drawWaypointPill(game, t);
      drawEdgeChevron(game, toScreenX, toScreenY);
      drawRewardBanner(game);
      drawDiscoveryLog(game);
      drawHintBar(game);
      drawMinimap(game, t);
      if (game.docked) drawDrawer(game);
      if (ship.hitBounds && game.screen === SCREEN.EXPLORE) {
        text(ctx, 'SECTOR BOUNDARY', 640, 110, `bold 15px ${MONO}`, PALETTE.warn, 'center');
      }
    }

    // --- screens ------------------------------------------------------------------------------------------
    if (game.screen === SCREEN.TITLE) drawTitle(game, t);
    if (game.screen === SCREEN.LAUNCH) drawLaunch(game);
    if (game.screen === SCREEN.PAUSED) drawPaused(game);
    if (game.screen === SCREEN.VICTORY) drawVictory(game);
    if (game.screen === SCREEN.DEFEAT) drawDefeat(game);
    if (game.goFlash > 0 && game.screen === SCREEN.EXPLORE) {
      ctx.globalAlpha = Math.min(1, game.goFlash * 2);
      text(ctx, 'GO!', 640, 380, `bold 120px ${MONO}`, '#22D3EE', 'center');
      ctx.globalAlpha = 1;
    }

    // --- warp flash ------------------------------------------------------------------------------------------
    if (game.warpT > 0) {
      const k = game.warpT / 1.2;
      ctx.fillStyle = `rgba(168, 85, 247, ${0.55 * k})`;
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.fillStyle = `rgba(248, 250, 252, ${0.35 * k})`;
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    }
  }

  // --- site visuals -------------------------------------------------------------------
  function drawSite(site, sx, sy, t, game) {
    const c = site.colors;
    const r = site.visualRadius;
    const pulse = site.mapped ? 0 : 0.5 + 0.5 * Math.sin(t * 2 + site.pulse);
    ctx.save();
    ctx.translate(sx, sy);

    if (site.type === 'ringed') {
      // Aurelia: gold planet + tilted ring.
      ctx.fillStyle = c.main;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(253, 230, 138, 0.35)';
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.2, r * 0.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.25, r * 0.34, -0.35, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.26, -0.35, 0, TAU);
      ctx.stroke();
    } else if (site.type === 'volcanic') {
      ctx.fillStyle = c.main;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.25 + t * 0.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.15, Math.sin(a) * r * 0.15);
        ctx.quadraticCurveTo(Math.cos(a + 0.4) * r * 0.5, Math.sin(a + 0.4) * r * 0.5,
          Math.cos(a + 0.9) * r * 0.8, Math.sin(a + 0.9) * r * 0.8);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(249, 115, 22, 0.8)';
      ctx.beginPath();
      ctx.arc(r * 0.3, -r * 0.25, r * 0.12, 0, TAU);
      ctx.arc(-r * 0.35, r * 0.3, r * 0.09, 0, TAU);
      ctx.fill();
    } else if (site.type === 'monolith') {
      ctx.fillStyle = c.main;
      for (let i = -1; i <= 1; i++) {
        const h = r * (1.1 - Math.abs(i) * 0.25);
        ctx.fillRect(i * r * 0.42 - r * 0.16, -h / 2, r * 0.32, h);
      }
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        const h = r * (1.1 - Math.abs(i) * 0.25);
        ctx.beginPath();
        ctx.moveTo(i * r * 0.42 - r * 0.08, -h / 2 + r * 0.15);
        ctx.lineTo(i * r * 0.42 + r * 0.08, -h / 2 + r * 0.3);
        ctx.lineTo(i * r * 0.42 - r * 0.08, -h / 2 + r * 0.45);
        ctx.stroke();
      }
    } else if (site.type === 'comet') {
      // Crystal head + ion tail.
      const tail = ctx.createLinearGradient(-r * 2.2, 0, 0, 0);
      tail.addColorStop(0, 'rgba(236, 254, 255, 0)');
      tail.addColorStop(1, 'rgba(236, 254, 255, 0.55)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.3);
      ctx.lineTo(-r * 2.2, -r * 0.1);
      ctx.lineTo(-r * 2.2, r * 0.1);
      ctx.lineTo(0, r * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c.main;
      ctx.beginPath();
      ctx.moveTo(r * 0.5, 0);
      ctx.lineTo(0, -r * 0.5);
      ctx.lineTo(-r * 0.5, 0);
      ctx.lineTo(0, r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ECFEFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, TAU);
      ctx.fill();
    } else if (site.type === 'singularity') {
      const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.5);
      halo.addColorStop(0, 'rgba(236, 72, 153, 0.55)');
      halo.addColorStop(0.5, 'rgba(168, 85, 247, 0.18)');
      halo.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = c.main;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.95, r * 0.3, t * 0.25, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(236, 72, 153, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.2, r * 0.42, -t * 0.18, 0, TAU);
      ctx.stroke();
    } else if (site.type === 'station') {
      ctx.fillStyle = c.main;
      ctx.fillRect(-r * 0.5, -r * 0.28, r, r * 0.56);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(-r * 0.2, -r * 0.5, r * 0.4, r);
      ctx.fillStyle = c.accent;
      ctx.fillRect(-r * 1.05, -r * 0.12, r * 0.5, r * 0.24);
      ctx.fillRect(r * 0.55, -r * 0.12, r * 0.5, r * 0.24);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-r * 1.05, -r * 0.12, r * 0.5, r * 0.24);
      ctx.strokeRect(r * 0.55, -r * 0.12, r * 0.5, r * 0.24);
    } else if (site.type === 'ruins') {
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, r * 0.5);
      ctx.lineTo(-r * 0.5, -r * 0.6);
      ctx.lineTo(0, -r * 0.2);
      ctx.lineTo(r * 0.4, -r * 0.7);
      ctx.lineTo(r * 0.85, r * 0.4);
      ctx.lineTo(r * 0.2, r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c.accent;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.35, 3.5 + 1.5 * Math.sin(t * 3 + i), 0, TAU);
        ctx.fill();
      }
    } else if (site.type === 'relay') {
      ctx.strokeStyle = c.main;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, r * 0.6);
      ctx.lineTo(r * 0.1, -r * 0.55);
      ctx.stroke();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(r * 0.1, -r * 0.55);
      ctx.lineTo(r * 0.55, -r * 0.2);
      ctx.stroke();
      // Tilted dish.
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.ellipse(r * 0.62, -r * 0.28, r * 0.34, r * 0.2, 0.7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(r * 0.62, -r * 0.28, 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Mapped ring / unmapped pulse + name label.
    if (site.mapped) {
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 10, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(sx + r + 10, sy - r - 10, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#0B132B';
      ctx.font = `bold 10px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', sx + r + 10, sy - r - 10);
    } else {
      ctx.globalAlpha = 0.35 + 0.4 * pulse;
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 10 + pulse * 6, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
      text(ctx, site.name, sx, sy + r + 24, `bold 12px ${MONO}`, 'rgba(248, 250, 252, 0.85)', 'center');
    }
  }

  function drawOutpost(game, sx, sy, t) {
    const r = 95;
    // Safe-zone halo (very faint).
    ctx.fillStyle = 'rgba(16, 185, 129, 0.04)';
    ctx.beginPath();
    ctx.arc(sx, sy, 340, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(game.world.outpost.spin);
    ctx.strokeStyle = PALETTE.outpostHull;
    ctx.lineWidth = 10;
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * TAU;
      const a1 = ((i + 1) / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
      ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
      ctx.stroke();
    }
    ctx.rotate(-game.world.outpost.spin);
    ctx.strokeStyle = PALETTE.outpostRing;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = PALETTE.dockPad;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.outpostHull;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.fill();
    ctx.restore();
    text(ctx, 'HELIOS ANCHOR', sx, sy + r + 22, `bold 12px ${MONO}`, 'rgba(248, 250, 252, 0.85)', 'center');
    if (game.docked) {
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(sx, sy, r + 14, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawGate(game, sx, sy, t) {
    const atlas = atlasCount(game.world);
    const open = atlas >= 8;
    const pulse = 0.6 + 0.4 * Math.sin(t * 2.4);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = open ? 1 : 0.45;
    ctx.strokeStyle = PALETTE.gateRing;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 65, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 48, t * 0.6, t * 0.6 + Math.PI * 1.4);
    ctx.stroke();
    const core = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
    core.addColorStop(0, open ? `rgba(34, 211, 238, ${0.85 * pulse})` : 'rgba(34, 211, 238, 0.25)');
    core.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, TAU);
    ctx.fill();
    ctx.restore();
    const label = open
      ? 'AETHER GATE'
      : `AETHER GATE • LOCKED (${atlas}/8 ATLAS)`;
    text(ctx, label, sx, sy + 88, `bold 12px ${MONO}`, open ? '#22D3EE' : 'rgba(248, 250, 252, 0.7)', 'center');
  }

  function drawShip(game, sx, sy, t) {
    const ship = game.ship;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    // Thruster flare.
    if (ship.thrusting) {
      const flick = 26 + Math.random() * 12;
      const grad = ctx.createLinearGradient(-16, 0, -16 - flick - 14, 0);
      grad.addColorStop(0, PALETTE.thrustB);
      grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(-16 - flick - 10, 0);
      ctx.lineTo(-14, 6);
      ctx.closePath();
      ctx.fill();
    }
    // Invulnerability blink.
    if (ship.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
    // Hull: slim dart, 38 long, 28 wide.
    ctx.fillStyle = PALETTE.shipHull;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -14);
    ctx.lineTo(-7, -5);
    ctx.lineTo(-7, 5);
    ctx.lineTo(-12, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Cockpit + wings.
    ctx.fillStyle = PALETTE.shipAccent;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(2, -5);
    ctx.lineTo(2, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-10, -14, 6, 4);
    ctx.fillRect(-10, 10, 6, 4);
    ctx.restore();

    // Radiation badge above the ship.
    if (ship.inRad && game.screen === SCREEN.EXPLORE) {
      panel(ctx, sx - 78, sy - 52, 156, 22, 6, 'rgba(88, 28, 135, 0.85)', '#C084FC', 1);
      text(ctx, 'RADIATION HAZARD', sx, sy - 37, `bold 11px ${MONO}`, '#F0ABFC', 'center');
    }
    // Slow-down warning while scanning too fast.
    if (ship.slowWarn && game.screen === SCREEN.EXPLORE) {
      text(ctx, 'SLOW DOWN TO SCAN', sx, sy + 44, `bold 13px ${MONO}`, PALETTE.warn, 'center');
    }
  }

  function drawWorldPrompts(game, toScreenX, toScreenY, t) {
    if (game.screen !== SCREEN.EXPLORE || game.docked) return;
    const ship = game.ship;
    const sx = toScreenX(ship.x);
    const sy = toScreenY(ship.y);
    const dOut = Math.hypot(ship.x - OUTPOST.x, ship.y - OUTPOST.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    const atlas = atlasCount(game.world);
    const dGate = Math.hypot(ship.x - GATE.x, ship.y - GATE.y);
    const blink = 0.75 + 0.25 * Math.sin(t * 5);

    if (game.fuel <= 0 && dOut <= OUTPOST.dockRadius) {
      ctx.globalAlpha = blink;
      text(ctx, '[E] EMERGENCY TOW & DOCK', sx, sy + 66, `bold 14px ${MONO}`, '#10B981', 'center');
      ctx.globalAlpha = 1;
      return;
    }
    if (dOut <= OUTPOST.dockRadius && speed <= 100) {
      ctx.globalAlpha = blink;
      text(ctx, 'PRESS [E] TO DOCK — HELIOS ANCHOR', sx, sy + 66, `bold 14px ${MONO}`, '#FBBF24', 'center');
      ctx.globalAlpha = 1;
      return;
    }
    if (atlas >= 8 && dGate <= GATE.warpRadius) {
      ctx.globalAlpha = blink;
      text(ctx, 'PRESS [E] TO ENGAGE WARP JUMP', sx, sy + 66, `bold 14px ${MONO}`, '#22D3EE', 'center');
      ctx.globalAlpha = 1;
    }
  }

  // --- HUD ----------------------------------------------------------------------

  function drawTopBar(game) {
    const b = HUD.topBar;
    panel(ctx, b.x, b.y, b.w, b.h, b.r, PALETTE.panel, PALETTE.border);
    const fuelPct = Math.floor((game.fuel / game.mods.fuelMax) * 100);
    const fuelColor = fuelPct < 15 ? PALETTE.danger : fuelPct < 35 ? PALETTE.warn : PALETTE.fuel;
    const hullColor = game.hull < 25 ? PALETTE.danger : game.hull < 50 ? PALETTE.warn : PALETTE.hull;

    // FUEL module.
    text(ctx, 'FUEL', 32, 26, `600 11px ${SANS}`, PALETTE.textDim);
    bar(32, 32, 130, 12, game.fuel / game.mods.fuelMax, fuelColor);
    text(ctx, `FUEL ${fuelPct}%`, 172, 44, `bold 20px ${MONO}`, fuelColor);
    // HULL module.
    text(ctx, 'HULL', 282, 26, `600 11px ${SANS}`, PALETTE.textDim);
    bar(282, 32, 120, 12, game.hull / game.mods.hullMax, hullColor);
    text(ctx, `HULL ${Math.ceil(game.hull)}`, 412, 44, `bold 20px ${MONO}`, hullColor);
    // ORE module.
    text(ctx, 'ORE', 528, 26, `600 11px ${SANS}`, PALETTE.textDim);
    drawCrystal(528, 40, PALETTE.ore);
    text(ctx, `ORE ${fmtNum(game.ore)}`, 548, 44, `bold 20px ${MONO}`, PALETTE.ore);
    // DATA module.
    text(ctx, 'DATA', 736, 26, `600 11px ${SANS}`, PALETTE.textDim);
    drawWave(736, 40, PALETTE.data);
    text(ctx, `DATA ${fmtNum(game.data)}`, 756, 44, `bold 20px ${MONO}`, PALETTE.data);
    // ATLAS badge (right).
    const atlas = atlasCount(game.world);
    const label = `ATLAS ${atlas}/8`;
    ctx.font = `bold 22px ${MONO}`;
    const lw = ctx.measureText(label).width;
    const px = 1244 - lw - 28;
    rr(ctx, px, 20, lw + 28, 36, 10);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.warn;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, label, px + 14, 45, `bold 22px ${MONO}`, PALETTE.atlas);
  }

  function bar(x, y, w, h, frac, color) {
    rr(ctx, x, y, w, h, 4);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fill();
    if (frac > 0.005) {
      rr(ctx, x, y, Math.max(6, w * Math.min(1, frac)), h, 4);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  function drawCrystal(x, y, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + 5, y - 7);
    ctx.lineTo(x + 10, y);
    ctx.lineTo(x + 5, y + 7);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawWave(x, y, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 3, y - 7, x + 6, y);
    ctx.quadraticCurveTo(x + 9, y + 7, x + 12, y);
    ctx.stroke();
  }

  function waypointTarget(game) {
    const atlas = atlasCount(game.world);
    if (game.docked) return { label: 'DOCKED — HELIOS ANCHOR', color: PALETTE.waypointHome, x: OUTPOST.x, y: OUTPOST.y, kind: 'home' };
    if (atlas >= 8) return { label: 'TARGET: AETHER GATE', color: PALETTE.waypointGate, x: GATE.x, y: GATE.y, kind: 'gate' };
    const fuelPct = game.fuel / game.mods.fuelMax;
    if (fuelPct <= 0.28) {
      return { label: 'TARGET: HELIOS ANCHOR', color: PALETTE.warn, x: OUTPOST.x, y: OUTPOST.y, kind: 'home', lowFuel: true };
    }
    let best = null;
    let bestD = Infinity;
    const next = nextRouteSite(game.world);
    if (next) {
      best = next;
      bestD = Math.hypot(game.ship.x - next.x, game.ship.y - next.y);
    }
    if (!best) return { label: 'TARGET: AETHER GATE', color: PALETTE.waypointGate, x: GATE.x, y: GATE.y, kind: 'gate' };
    return { label: `TARGET: ${best.name}`, color: PALETTE.waypointSite, x: best.x, y: best.y, kind: 'site', dist: bestD };
  }

  function drawWaypointPill(game, t) {
    const w = waypointTarget(game);
    const p = HUD.waypoint;
    let label = w.label;
    if (!game.docked) {
      const d = w.dist !== undefined ? w.dist : Math.hypot(game.ship.x - w.x, game.ship.y - w.y);
      label += `  •  ${fmtNum(Math.round(d))}m`;
    }
    const blink = w.lowFuel ? 0.65 + 0.35 * Math.sin(t * 6) : 1;
    ctx.globalAlpha = blink;
    panel(ctx, p.x, p.y, p.w, p.h, p.r, 'rgba(11, 17, 32, 0.85)', '#334155', 1);
    text(ctx, label, p.x + p.w / 2, p.y + 21, `bold 14px ${SANS}`, PALETTE.text, 'center');
    ctx.globalAlpha = 1;
  }

  function drawEdgeChevron(game, toScreenX, toScreenY) {
    if (game.screen !== SCREEN.EXPLORE || game.docked) return;
    const w = waypointTarget(game);
    const sx = toScreenX(w.x);
    const sy = toScreenY(w.y);
    if (sx > 60 && sx < VIEW.w - 60 && sy > 100 && sy < VIEW.h - 60) return;
    const cx = 640;
    const cy = 380;
    const dx = sx - cx;
    const dy = sy - cy;
    const ang = Math.atan2(dy, dx);
    // Clamp to a rect inset 44 px, keeping clear of the top bar and minimap.
    const rect = { l: 44, t: 116, r: VIEW.w - 44, b: VIEW.h - 44 };
    let px = cx;
    let py = cy;
    let k = Infinity;
    if (dx > 0) k = Math.min(k, (rect.r - cx) / dx);
    if (dx < 0) k = Math.min(k, (rect.l - cx) / dx);
    if (dy > 0) k = Math.min(k, (rect.b - cy) / dy);
    if (dy < 0) k = Math.min(k, (rect.t - cy) / dy);
    px = cx + dx * k;
    py = cy + dy * k;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = w.color;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-9, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const d = Math.round(Math.hypot(game.ship.x - w.x, game.ship.y - w.y));
    text(ctx, `${fmtNum(d)}m`, px, py + 30, `bold 14px ${MONO}`, PALETTE.text, 'center');
  }

  function drawRewardBanner(game) {
    const p = game.popup;
    if (!p) return;
    const age = p.age;
    const alpha = age < 0.3 ? age / 0.3 : age > p.max - 0.5 ? Math.max(0, (p.max - age) / 0.5) : 1;
    const slide = age < 0.3 ? (0.3 - age) * 40 : 0;
    const b = HUD.reward;
    ctx.globalAlpha = alpha;
    panel(ctx, b.x, b.y - slide, b.w, b.h, b.r, 'rgba(15, 23, 42, 0.94)', '#22D3EE', 2);
    text(ctx, `SITE MAPPED — ${p.siteName}`, b.x + 20, b.y + 26 - slide, `bold 13px ${MONO}`, PALETTE.atlas);
    text(ctx, `+${p.data} DATA`, b.x + 20, b.y + 58 - slide, `bold 22px ${MONO}`, PALETTE.data);
    const w1 = ctx.measureText(`+${p.data} DATA`).width;
    text(ctx, `+${p.ore} ORE`, b.x + 34 + w1, b.y + 58 - slide, `bold 22px ${MONO}`, PALETTE.ore);
    ctx.globalAlpha = 1;
  }

  function drawDiscoveryLog(game) {
    const b = HUD.log;
    panel(ctx, b.x, b.y, b.w, b.h, b.r, PALETTE.panel, PALETTE.border);
    text(ctx, 'DISCOVERY LOG', b.x + 16, b.y + 24, `bold 12px ${MONO}`, PALETTE.fuel);
    const atlas = atlasCount(game.world);
    text(ctx, `${atlas}/8 ENTRIES`, b.x + b.w - 16, b.y + 24, `bold 12px ${MONO}`, PALETTE.textDim, 'right');
    ctx.strokeStyle = 'rgba(30, 58, 95, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.x + 12, b.y + 34);
    ctx.lineTo(b.x + b.w - 12, b.y + 34);
    ctx.stroke();

    if (game.log.length === 0) {
      text(ctx, 'Awaiting orbital scan of frontier sites...', b.x + 16, b.y + 62, `13px ${SANS}`, PALETTE.textDim);
      return;
    }
    let y = b.y + 52;
    const entries = game.log.slice(0, 3);
    entries.forEach((e, i) => {
      const dim = i > 0;
      ctx.globalAlpha = dim ? 0.78 : 1;
      // Gold accent bar on the newest entry.
      if (i === 0) {
        ctx.fillStyle = PALETTE.atlas;
        ctx.fillRect(b.x + 12, y - 11, 3, 34);
      }
      text(ctx, `[${e.name}]`, b.x + 22, y, `bold 13px ${SANS}`, dim ? PALETTE.textDim : PALETTE.text);
      y += 17;
      ctx.font = `12.5px ${SANS}`;
      const lines = wrapText(ctx, e.log, b.w - 44).slice(0, 2);
      for (const line of lines) {
        text(ctx, line, b.x + 22, y, `12.5px ${SANS}`, dim ? PALETTE.textDim : PALETTE.text);
        y += 15;
      }
      y += 8;
      ctx.globalAlpha = 1;
    });
  }

  function drawHintBar(game) {
    const b = HUD.hint;
    panel(ctx, b.x, b.y, b.w, b.h, b.r, 'rgba(11, 17, 32, 0.78)', null);
    text(ctx, '[W/S] Thrust   [A/D / Mouse] Steer   [SPACE / Click] Scan   [E] Dock / Warp   [P] Pause',
      b.x + 12, b.y + 19, `12px ${SANS}`, PALETTE.textSoft);
  }

  function drawMinimap(game, t) {
    const b = HUD.minimap;
    panel(ctx, b.x, b.y, b.w, b.h, b.r, 'rgba(6, 10, 22, 0.92)', PALETTE.fuel, 2);
    text(ctx, 'SECTOR RADAR', b.x + 10, b.y + 16, `bold 10px ${MONO}`, PALETTE.textDim);
    const scale = b.w / 4000;
    const mx = (wx) => b.x + wx * scale;
    const my = (wy) => b.y + wy * scale;
    // Concentric grid rings.
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (const r of [47, 94, 141]) {
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, b.y + b.h / 2, r, 0, TAU);
      ctx.stroke();
    }
    // Radiation clouds.
    for (const c of game.world.clouds) {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
      ctx.beginPath();
      ctx.arc(mx(c.x), my(c.y), Math.max(3, c.r * scale), 0, TAU);
      ctx.fill();
    }
    // Dotted line ship -> waypoint.
    const w = waypointTarget(game);
    if (!game.docked) {
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(mx(game.ship.x), my(game.ship.y));
      ctx.lineTo(mx(w.x), my(w.y));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Sites: mapped cyan + ring, unmapped pulsing yellow.
    for (const s of game.world.sites) {
      if (s.mapped) {
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.arc(mx(s.x), my(s.y), 4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#22D3EE';
        ctx.beginPath();
        ctx.arc(mx(s.x), my(s.y), 7, 0, TAU);
        ctx.stroke();
      } else {
        const pulse = 3 + 1.5 * Math.sin(t * 4 + s.pulse);
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.arc(mx(s.x), my(s.y), pulse, 0, TAU);
        ctx.fill();
      }
    }
    // Outpost: emerald diamond. Gate: violet ring.
    ctx.fillStyle = '#10B981';
    ctx.save();
    ctx.translate(mx(OUTPOST.x), my(OUTPOST.y));
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx(GATE.x), my(GATE.y), 6, 0, TAU);
    ctx.stroke();
    // Ship arrow.
    ctx.save();
    ctx.translate(mx(game.ship.x), my(game.ship.y));
    ctx.rotate(game.ship.angle);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.fuel;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // --- outpost side drawer -------------------------------------------------------
  function drawerButton(game, x, y, w, h, label, enabled, action, key) {
    rr(ctx, x, y, w, h, 8);
    ctx.fillStyle = enabled ? 'rgba(56, 189, 248, 0.16)' : 'rgba(100, 116, 139, 0.12)';
    ctx.fill();
    ctx.strokeStyle = enabled ? 'rgba(56, 189, 248, 0.6)' : 'rgba(100, 116, 139, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 5, `bold 13px ${SANS}`,
      enabled ? PALETTE.text : PALETTE.textDim, 'center');
    if (key) text(ctx, key, x + w - 10, y + h / 2 + 5, `bold 11px ${MONO}`, PALETTE.textDim, 'right');
    game.uiButtons.push({ x, y, w, h, action, enabled });
  }

  function drawDrawer(game) {
    const d = HUD.drawer;
    panel(ctx, d.x, d.y, d.w, d.h, d.r, 'rgba(11, 17, 32, 0.96)', PALETTE.border);
    text(ctx, 'HELIOS ANCHOR — OUTPOST', d.x + 18, d.y + 26, `bold 15px ${MONO}`, PALETTE.text);
    text(ctx, `FUEL ${Math.floor(game.fuel)}/${game.mods.fuelMax}  •  HULL ${Math.ceil(game.hull)}/${game.mods.hullMax}  •  ORE ${game.ore}  •  DATA ${game.data}`,
      d.x + 18, d.y + 46, `13px ${SANS}`, PALETTE.textSoft);

    const emergency = game.ore < 5 && game.fuel < 35;
    const refuelLabel = emergency
      ? 'EMERGENCY FUEL (FREE → 35)'
      : 'REFUEL +25 FUEL  (5 ORE)';
    const canRefuel = emergency || (game.ore >= 5 && game.fuel < game.mods.fuelMax);
    const fillCost = Math.ceil((game.mods.fuelMax - game.fuel) / 5);
    const canFill = game.ore >= fillCost && fillCost > 0;
    const repairCost = Math.ceil((game.mods.hullMax - game.hull) / 5);
    const canRepair = game.ore >= 5 && game.hull < game.mods.hullMax;
    const canRepairFull = game.ore >= repairCost && repairCost > 0;

    let y = d.y + 56;
    drawerButton(game, d.x + 18, y, d.w - 36, 30, refuelLabel, canRefuel, 'refuel', emergency ? '' : '[R]');
    y += 36;
    drawerButton(game, d.x + 18, y, d.w - 36, 30,
      `FILL TANK  (1 ORE = +5 FUEL)${fillCost > 0 ? `  — ${fillCost} ORE` : '  — FULL'}`,
      canFill, 'fill', '');
    y += 36;
    drawerButton(game, d.x + 18, y, d.w - 36, 30, 'REPAIR +25 HULL  (5 ORE)', canRepair, 'repair', '[F]');
    y += 36;
    drawerButton(game, d.x + 18, y, d.w - 36, 30,
      `REPAIR FULL${repairCost > 0 ? `  — ${repairCost} ORE` : '  — FULL'}`,
      canRepairFull, 'repairFull', '');
    y += 40;

    text(ctx, 'SHIP UPGRADES', d.x + 18, y, `bold 12px ${MONO}`, PALETTE.fuel);
    y += 8;
    for (const up of UPGRADES) {
      const owned = game.upgrades[up.key];
      const afford = game.ore >= up.ore && game.data >= up.data;
      const h = 34;
      rr(ctx, d.x + 18, y, d.w - 36, h, 8);
      ctx.fillStyle = owned ? 'rgba(52, 211, 153, 0.12)' : 'rgba(148, 163, 184, 0.07)';
      ctx.fill();
      ctx.strokeStyle = owned ? 'rgba(52, 211, 153, 0.5)' : 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, up.name, d.x + 30, y + 14, `bold 13px ${SANS}`, owned ? '#34D399' : PALETTE.text);
      text(ctx, up.blurb, d.x + 30, y + 29, `11px ${SANS}`, PALETTE.textDim);
      const right = owned ? '[OWNED]' : `[${up.slot}]  ${up.ore} ORE / ${up.data} DATA`;
      text(ctx, right, d.x + d.w - 30, y + 14, `bold 12px ${MONO}`,
        owned ? '#34D399' : afford ? PALETTE.atlas : PALETTE.danger, 'right');
      game.uiButtons.push({
        x: d.x + 18, y, w: d.w - 36, h, action: `buy${up.slot}`, enabled: !owned && afford,
      });
      y += h + 4;
    }

    const uy = d.y + d.h - 42;
    drawerButton(game, d.x + 18, uy, d.w - 36, 32, 'UNDOCK — RETURN TO THE DRIFT', true, 'undock', '[E]');
  }

  // --- screens ----------------------------------------------------------------------
  function drawTitle(game, t) {
    ctx.fillStyle = 'rgba(6, 9, 19, 0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, 'HELIOS DRIFT', 640, 218, `bold 84px ${MONO}`, PALETTE.text, 'center');
    text(ctx, 'F R O N T I E R   A T L A S', 640, 262, `bold 24px ${MONO}`, PALETTE.atlas, 'center');
    text(ctx, 'Map all 8 frontier sites. Mind your fuel. Reach the Aether Gate.',
      640, 306, `16px ${SANS}`, PALETTE.textSoft, 'center');
    const bx = 490;
    const by = 350;
    const bw = 300;
    const bh = 58;
    rr(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = '#0E7490';
    ctx.fill();
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '[ LAUNCH EXPEDITION ]', 640, by + 37, `bold 19px ${MONO}`, '#FFFFFF', 'center');
    game.uiButtons.push({ x: bx, y: by, w: bw, h: bh, action: 'launch', enabled: true });
    text(ctx, '[W/S] Thrust    [A/D / Mouse] Steer    [SPACE / Click] Scan    [E] Dock / Warp    [P] Pause    [M] Mute',
      640, 452, `13px ${SANS}`, PALETTE.textSoft, 'center');
    text(ctx, '8 sites  •  310 ORE  •  600 DATA  •  4 ship upgrades  •  one warp home',
      640, 480, `13px ${SANS}`, PALETTE.textDim, 'center');
    if (game.bestTime != null) {
      text(ctx, `Best atlas run: ${formatTime(game.bestTime)}`, 640, 516, `bold 14px ${MONO}`, PALETTE.atlas, 'center');
    }
  }

  function drawLaunch(game) {
    const n = game.launchCount;
    ctx.fillStyle = 'rgba(6, 9, 19, 0.35)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    const label = n > 0 ? String(n) : 'GO!';
    text(ctx, label, 640, 380, `bold 120px ${MONO}`, n > 0 ? PALETTE.text : '#22D3EE', 'center');
    text(ctx, 'HELIOS ANCHOR — DEPARTURE', 640, 452, `bold 16px ${MONO}`, PALETTE.textDim, 'center');
  }

  function drawPaused(game) {
    ctx.fillStyle = 'rgba(6, 9, 19, 0.72)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, 'PAUSED', 640, 300, `bold 56px ${MONO}`, PALETTE.text, 'center');
    text(ctx, 'Press P or Esc to resume — the drift waits for no one, except now.',
      640, 348, `15px ${SANS}`, PALETTE.textSoft, 'center');
    text(ctx, '[W/S] Thrust    [A/D / Mouse] Steer    [SPACE / Click] Scan    [E] Dock / Warp',
      640, 392, `13px ${SANS}`, PALETTE.textDim, 'center');
  }

  function drawVictory(game) {
    ctx.fillStyle = 'rgba(6, 9, 19, 0.78)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, 'FRONTIER ATLAS COMPLETE', 640, 210, `bold 44px ${MONO}`, PALETTE.atlas, 'center');
    text(ctx, 'All 8 sites mapped. The warp jump carried you home.', 640, 252, `16px ${SANS}`, PALETTE.textSoft, 'center');
    const ups = UPGRADES.filter((u) => game.upgrades[u.key]).map((u) => u.name).join('  •  ') || 'No upgrades fitted';
    const lines = [
      `TIME  ${formatTime(game.runTime)}${game.bestTime != null ? `   (best ${formatTime(game.bestTime)})` : ''}`,
      `ORE ${fmtNum(game.oreEarned)}   •   DATA ${fmtNum(game.dataEarned)}`,
      `UPGRADES  ${ups}`,
      `FUEL ${Math.floor(game.fuel)}/${game.mods.fuelMax}   •   HULL ${Math.ceil(game.hull)}/${game.mods.hullMax}`,
    ];
    lines.forEach((line, i) => {
      text(ctx, line, 640, 310 + i * 36, i === 0 ? `bold 20px ${MONO}` : `16px ${MONO}`, PALETTE.text, 'center');
    });
    const bx = 510;
    const by = 480;
    rr(ctx, bx, by, 260, 54, 12);
    ctx.fillStyle = '#0E7490';
    ctx.fill();
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '[ PLAY AGAIN ]', 640, by + 35, `bold 18px ${MONO}`, '#FFFFFF', 'center');
    game.uiButtons.push({ x: bx, y: by, w: 260, h: 54, action: 'again', enabled: true });
  }

  function drawDefeat(game) {
    ctx.fillStyle = 'rgba(6, 9, 19, 0.8)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    const title = game.defeatKind === 'hull' ? 'HULL BREACHED — SHIP LOST' : 'FUEL DEPLETED — ADRIFT IN DEEP SPACE';
    text(ctx, title, 640, 260, `bold 40px ${MONO}`, PALETTE.danger, 'center');
    text(ctx, `Atlas progress: ${atlasCount(game.world)}/8 sites mapped`, 640, 312, `18px ${SANS}`, PALETTE.textSoft, 'center');
    text(ctx, 'The frontier keeps its secrets — for now. Run it back.',
      640, 346, `15px ${SANS}`, PALETTE.textDim, 'center');
    const bx = 510;
    const by = 400;
    rr(ctx, bx, by, 260, 54, 12);
    ctx.fillStyle = '#7F1D1D';
    ctx.fill();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '[ RETRY SECTOR ]', 640, by + 35, `bold 18px ${MONO}`, '#FFFFFF', 'center');
    game.uiButtons.push({ x: bx, y: by, w: 260, h: 54, action: 'retry', enabled: true });
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  return { draw, waypointTarget };
}
