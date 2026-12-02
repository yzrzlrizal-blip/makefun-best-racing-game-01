// Dusk Drift GP — rendering: a prerendered track layer (grass, asphalt,
// kerbs, start line, scenery), cars drawn as distinct silhouettes, skid
// marks, particles, and the HUD (lap, speed, position, timer, minimap).
import { WORLD, TRACK, VIEW } from './config.js';
import { kmh } from './physics.js';

// --- track layer, drawn once -------------------------------------------
export function prerenderTrack(track, rng) {
  const layer = document.createElement('canvas');
  layer.width = WORLD.width;
  layer.height = WORLD.height;
  const c = layer.getContext('2d');

  // Dusk grass: deep green fading to warm dusk at the edges.
  const grass = c.createRadialGradient(2100, 1425, 300, 2100, 1425, 2550);
  grass.addColorStop(0, '#3d6b35');
  grass.addColorStop(0.6, '#33592e');
  grass.addColorStop(1, '#2a4a28');
  c.fillStyle = grass;
  c.fillRect(0, 0, WORLD.width, WORLD.height);
  // Mown stripes across the infield.
  c.save();
  c.globalAlpha = 0.08;
  c.fillStyle = '#ffffff';
  for (let y = 0; y < WORLD.height; y += 240) c.fillRect(0, y, WORLD.width, 120);
  c.restore();
  // Scattered trees outside the track.
  for (let i = 0; i < 130; i++) {
    const x = rng() * WORLD.width;
    const y = rng() * WORLD.height;
    if (Math.abs(distToTrack(track, x, y)) < TRACK.halfWidth + 90) continue;
    const r = 14 + rng() * 22;
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath(); c.arc(x + 6, y + 8, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = rng() > 0.5 ? '#2f6b2a' : '#3a7d33';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4c8a3f';
    c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2); c.fill();
  }
  // Grandstands along the start straight.
  c.fillStyle = '#5b4a68';
  c.fillRect(1050, 2430, 1350, 105);
  c.fillStyle = '#7c6a8c';
  for (let x = 1080; x < 2340; x += 60) c.fillRect(x, 2448, 36, 69);
  c.fillStyle = '#f5f0e6';
  c.font = 'bold 66px sans-serif';
  c.fillText('EMBER COAST', 1140, 2505);

  // Asphalt: wide stroke along the centreline, then edge lines.
  const path = new Path2D();
  const s = track.samples;
  path.moveTo(s[0][0], s[0][1]);
  for (let i = 1; i < track.count; i++) path.lineTo(s[i][0], s[i][1]);
  path.closePath();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = '#3a3a40';
  c.lineWidth = TRACK.halfWidth * 2 + 16;
  c.stroke(path);
  c.strokeStyle = '#4a4a52';
  c.lineWidth = TRACK.halfWidth * 2;
  c.stroke(path);
  // Centre dashes.
  c.setLineDash([46, 54]);
  c.strokeStyle = 'rgba(245,240,230,0.55)';
  c.lineWidth = 5;
  c.stroke(path);
  c.setLineDash([]);
  // White edge lines.
  c.strokeStyle = 'rgba(245,240,230,0.9)';
  c.lineWidth = 4;
  const edge = (side) => {
    const p = new Path2D();
    for (let i = 0; i <= track.count; i++) {
      const idx = i % track.count;
      const h = track.heading[idx];
      const x = s[idx][0] - Math.sin(h) * side * (TRACK.halfWidth - 3);
      const y = s[idx][1] + Math.cos(h) * side * (TRACK.halfWidth - 3);
      if (i === 0) p.moveTo(x, y); else p.lineTo(x, y);
    }
    p.closePath();
    c.stroke(p);
  };
  edge(1); edge(-1);
  // Red/white kerbs on the corners, outside the edge lines.
  for (let i = 0; i < track.count; i += 2) {
    if (track.curvature[i] < 0.0016) continue;
    const h = track.heading[i];
    const side = track.curvature[i] > 0 ? 1 : -1;
    // Kerb on the outside of the corner.
    const kx = s[i][0] - Math.sin(h) * side * (TRACK.halfWidth + 8);
    const ky = s[i][1] + Math.cos(h) * side * (TRACK.halfWidth + 8);
    c.fillStyle = (Math.floor(i / 4) % 2 === 0) ? '#e23b3b' : '#f5f0e6';
    c.save();
    c.translate(kx, ky);
    c.rotate(h);
    c.fillRect(-4, -9, 8, 18);
    c.restore();
  }
  // Start/finish: checkered band across the track at sample 0.
  const h0 = track.heading[0];
  const x0 = s[0][0];
  const y0 = s[0][1];
  c.save();
  c.translate(x0, y0);
  c.rotate(h0);
  for (let r = -3; r < 3; r++) {
    for (let col = 0; col < 8; col++) {
      c.fillStyle = (r + col) % 2 === 0 ? '#111111' : '#f5f0e6';
      c.fillRect(r * 16, (col - 4) * 16, 16, 16);
    }
  }
  c.restore();
  // "START" painted on the asphalt just after the line.
  c.save();
  c.translate(x0 + Math.cos(h0) * 135, y0 + Math.sin(h0) * 135);
  c.rotate(h0);
  c.fillStyle = 'rgba(245,240,230,0.85)';
  c.font = 'bold 51px sans-serif';
  c.textAlign = 'center';
  c.fillText('START', 0, 12);
  c.restore();
  return layer;
}

function distToTrack(track, x, y) {
  let best = Infinity;
  for (let i = 0; i < track.count; i += 8) {
    const s = track.samples[i];
    const d = Math.hypot(s[0] - x, s[1] - y);
    if (d < best) best = d;
  }
  return best - TRACK.halfWidth;
}

// --- cars ----------------------------------------------------------------
export function drawCar(c, car, isPlayer) {
  c.save();
  c.translate(car.x, car.y);
  c.rotate(car.heading);
  // Shadow.
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath();
  c.ellipse(2, 4, 26, 14, 0, 0, Math.PI * 2);
  c.fill();
  // Body by silhouette: coupe (long nose), wedge (pointed), hatch (short).
  c.fillStyle = car.dark;
  if (car.body === 'wedge') {
    c.beginPath();
    c.moveTo(28, 0); c.lineTo(10, -13); c.lineTo(-24, -12);
    c.lineTo(-26, 12); c.lineTo(10, 13); c.closePath(); c.fill();
  } else if (car.body === 'hatch') {
    c.beginPath();
    c.moveTo(22, -12); c.lineTo(24, 12); c.lineTo(-22, 13);
    c.lineTo(-24, -13); c.closePath(); c.fill();
    c.fillRect(-26, -14, 8, 28);
  } else {
    c.beginPath();
    c.moveTo(26, -6); c.lineTo(28, 6); c.lineTo(14, 13);
    c.lineTo(-20, 13); c.lineTo(-26, 8); c.lineTo(-26, -8);
    c.lineTo(-20, -13); c.lineTo(14, -13); c.closePath(); c.fill();
  }
  // Main colour panels, cockpit, spoiler.
  c.fillStyle = car.color;
  if (car.body === 'wedge') {
    c.beginPath();
    c.moveTo(24, 0); c.lineTo(8, -10); c.lineTo(-20, -9);
    c.lineTo(-22, 9); c.lineTo(8, 10); c.closePath(); c.fill();
  } else if (car.body === 'hatch') {
    c.fillRect(-18, -10, 34, 20);
  } else {
    c.beginPath();
    c.moveTo(22, -5); c.lineTo(24, 5); c.lineTo(12, 10);
    c.lineTo(-16, 10); c.lineTo(-21, 6); c.lineTo(-21, -6);
    c.lineTo(-16, -10); c.lineTo(12, -10); c.closePath(); c.fill();
  }
  c.fillStyle = '#101418';
  c.fillRect(-2, -8, 12, 16); // cockpit
  c.fillStyle = car.dark;
  c.fillRect(-27, -13, 5, 26); // rear spoiler
  c.fillStyle = '#ffe9a8';
  c.fillRect(24, -8, 3, 5); c.fillRect(24, 3, 3, 5); // headlights
  // Player marker: a small chevron above the car.
  if (isPlayer) {
    c.rotate(-car.heading);
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(0, -34); c.lineTo(-8, -46); c.lineTo(8, -46); c.closePath(); c.fill();
  }
  c.restore();
}

// --- HUD -----------------------------------------------------------------
function panel(c, x, y, w, h) {
  c.fillStyle = 'rgba(10,12,18,0.72)';
  c.beginPath();
  c.roundRect(x, y, w, h, 10);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.18)';
  c.lineWidth = 1;
  c.stroke();
}

export function drawHud(c, game) {
  const p = game.player;
  const pos = game.positions.indexOf(p) + 1;
  c.textBaseline = 'alphabetic';
  // Top-left: lap.
  panel(c, 16, 14, 190, 64);
  c.fillStyle = '#f5f0e6';
  c.font = 'bold 26px sans-serif';
  c.textAlign = 'left';
  c.fillText(`LAP ${Math.min(p.lap, 3)}/3`, 32, 42);
  c.fillStyle = '#ffb347';
  c.font = '16px sans-serif';
  c.fillText(`BEST ${fmtTime(p.bestLap)}`, 32, 66);
  // Top-centre: speed.
  panel(c, VIEW.width / 2 - 110, 14, 220, 64);
  c.textAlign = 'center';
  c.fillStyle = '#ffffff';
  c.font = 'bold 38px sans-serif';
  c.fillText(`${kmh(p)}`, VIEW.width / 2, 52);
  c.fillStyle = '#ffb347';
  c.font = '15px sans-serif';
  c.fillText('km/h', VIEW.width / 2, 70);
  // Top-right: position + time.
  panel(c, VIEW.width - 206, 14, 190, 64);
  c.textAlign = 'right';
  c.fillStyle = '#ffffff';
  c.font = 'bold 26px sans-serif';
  c.fillText(`${ordinal(pos)} / ${game.cars.length}`, VIEW.width - 32, 42);
  c.fillStyle = '#ffb347';
  c.font = '16px sans-serif';
  c.fillText(fmtTime(game.raceTime), VIEW.width - 32, 66);
  // Bottom-left: controls reminder.
  c.textAlign = 'left';
  c.fillStyle = 'rgba(245,240,230,0.75)';
  c.font = '14px sans-serif';
  c.fillText('Arrows / WASD drive · SPACE drift · P pause · M mute', 18, VIEW.height - 16);
  drawMinimap(c, game);
}

export function drawMinimap(c, game) {
  const w = 210;
  const h = 142;
  const x0 = VIEW.width - w - 16;
  const y0 = VIEW.height - h - 16;
  panel(c, x0, y0, w, h);
  const sx = (w - 24) / WORLD.width;
  const sy = (h - 24) / WORLD.height;
  const s = Math.min(sx, sy);
  const ox = x0 + 12 + ((w - 24) - WORLD.width * s) / 2;
  const oy = y0 + 12 + ((h - 24) - WORLD.height * s) / 2;
  c.strokeStyle = '#8a8a92';
  c.lineWidth = 5;
  c.beginPath();
  const pts = game.track.samples;
  c.moveTo(ox + pts[0][0] * s, oy + pts[0][1] * s);
  for (let i = 8; i < game.track.count; i += 8) c.lineTo(ox + pts[i][0] * s, oy + pts[i][1] * s);
  c.closePath();
  c.stroke();
  for (const car of game.cars) {
    c.fillStyle = car.color;
    c.beginPath();
    c.arc(ox + car.x * s, oy + car.y * s, car === game.player ? 6 : 4.5, 0, Math.PI * 2);
    c.fill();
    if (car === game.player) {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2;
      c.stroke();
    }
  }
}

export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export function fmtTime(ms) {
  if (ms == null || !isFinite(ms)) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = Math.floor(ms % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
}
