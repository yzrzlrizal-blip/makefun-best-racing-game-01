// Dusk Drift GP — rival drivers: follow the racing line with a look-ahead,
// brake for corners by curvature, and rubber-band gently to keep the
// field close for a whole race.
import { TRACK } from './config.js';
import { pointAt, distanceAt } from './track.js';

// A safe cornering speed for a given curvature (lateral accel budget).
function cornerSpeed(curvature, grip) {
  if (curvature < 0.0004) return 1e9;
  return Math.sqrt(620 * grip / curvature);
}

export function aiInput(car, track, player, rng, time) {
  const L = track.totalLength;
  const look = 26; // samples ahead to steer at (~100 px)
  const target = pointAt(track, car.sample + look, car.line || 0);
  const dx = target[0] - car.x;
  const dy = target[1] - car.y;
  const want = Math.atan2(dy, dx);
  let dh = want - car.heading;
  while (dh > Math.PI) dh -= 2 * Math.PI;
  while (dh < -Math.PI) dh += 2 * Math.PI;

  // Slowest corner in the next stretch decides the target speed.
  let targetSpeed = car.topSpeed;
  for (let k = 4; k < 90; k += 6) {
    const idx = (car.sample + k) % track.count;
    targetSpeed = Math.min(targetSpeed, cornerSpeed(track.curvature[idx], car.grip));
  }
  targetSpeed *= car.skill;
  // Rubber band: a rival far behind the player gains a little pace,
  // one far ahead eases off, so the field stays close.
  const gap = player.totalProgress - car.totalProgress;
  if (gap > 500) targetSpeed *= 1.06;
  else if (gap < -500) targetSpeed *= 0.95;
  // A touch of human wobble so rivals do not drive like trains.
  targetSpeed *= 1 + 0.02 * Math.sin(time * 0.7 + car.line);

  const input = { up: 0, down: 0, left: 0, right: 0, drift: 0 };
  if (car.speed < targetSpeed) input.up = 1;
  else input.down = 1;
  if (dh > 0.06) input.right = 1;
  else if (dh < -0.06) input.left = 1;
  // Drift the tightest hairpins instead of crawling through them.
  const hairpin = track.curvature[(car.sample + 20) % track.count] > 0.0045;
  if (hairpin && car.speed > 260 && Math.abs(dh) > 0.25) input.drift = 1;
  return input;
}
