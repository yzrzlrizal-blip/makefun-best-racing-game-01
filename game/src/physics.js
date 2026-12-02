// Dusk Drift GP — car physics: arcade handling with drift, grass slowdown,
// car-to-car bumps, and lap/progress tracking against the centreline.
import { TRACK, RACE, WORLD } from './config.js';
import { nearestSample, lateralOffset, distanceAt } from './track.js';

// A small deterministic RNG (mulberry32) so staged screenshots reproduce.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCar(spec, x, y, heading) {
  return {
    ...spec,
    x, y, heading,
    speed: 0,
    // Velocity direction lags the heading while drifting.
    velAngle: heading,
    drift: 0,
    sample: -1,
    lap: 1,
    progress: 0, // distance along the track this lap
    totalProgress: 0, // laps completed * length + progress
    finished: false,
    finishTime: null,
    bestLap: null,
    lapStart: 0,
    offTrack: false,
    skidding: false,
    passedMid: false,
    name: spec.name || 'YOU',
  };
}

// Steer/throttle input: { up, down, left, right, drift } as 0/1.
export function stepCar(car, input, dt, track, rng) {
  const onGrass = car.offTrack;
  const maxSpeed = car.topSpeed * (onGrass ? 0.42 : 1);
  const accel = car.accel * (onGrass ? 0.45 : 1);
  const brake = 760;
  const drag = onGrass ? 1.6 : 0.35;

  if (input.up) car.speed += accel * dt;
  if (input.down) {
    car.speed -= (car.speed > 20 ? brake : 260) * dt;
    if (car.speed < -150) car.speed = -150;
  }
  if (!input.up && !input.down) {
    car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 120 * dt);
  }
  // Drag + rolling resistance.
  car.speed -= car.speed * drag * dt * 0.4;
  if (car.speed > maxSpeed) car.speed = Math.max(maxSpeed, car.speed - 900 * dt);
  if (Math.abs(car.speed) < 2 && !input.up && !input.down) car.speed = 0;

  const steerAuthority = Math.min(1, Math.abs(car.speed) / 140);
  const steerRate = 2.35 * car.grip * steerAuthority * (car.speed < 0 ? -1 : 1);
  const drifting = input.drift && Math.abs(car.speed) > 120;
  const yaw = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  car.heading += yaw * steerRate * (drifting ? 1.45 : 1) * dt;
  // Velocity follows the heading, slowly while drifting (the slide).
  const gripRate = drifting ? 2.2 : 9.5 * car.grip;
  let dv = car.heading - car.velAngle;
  while (dv > Math.PI) dv -= 2 * Math.PI;
  while (dv < -Math.PI) dv += 2 * Math.PI;
  car.velAngle += dv * Math.min(1, gripRate * dt);
  car.drift = Math.abs(dv);
  car.skidding = drifting || (Math.abs(dv) > 0.22 && Math.abs(car.speed) > 200);

  car.x += Math.cos(car.velAngle) * car.speed * dt;
  car.y += Math.sin(car.velAngle) * car.speed * dt;

  // The world ends at the edge of the drawn map: bounce the car back
  // inside instead of letting it drive off into unpainted green.
  const M = 30;
  if (car.x < M) { car.x = M; car.speed *= 0.6; }
  if (car.x > WORLD.width - M) { car.x = WORLD.width - M; car.speed *= 0.6; }
  if (car.y < M) { car.y = M; car.speed *= 0.6; }
  if (car.y > WORLD.height - M) { car.y = WORLD.height - M; car.speed *= 0.6; }

  // Track position, surface and lap counting.
  const prev = car.sample;
  car.sample = nearestSample(track, car.x, car.y, prev);
  const lat = lateralOffset(track, car.sample, car.x, car.y);
  car.offTrack = Math.abs(lat) > TRACK.halfWidth - 6;
  const d = distanceAt(track, car.sample);
  const L = track.totalLength;
  // Lap crossing: wrapped from near the end to near the start, having
  // passed the halfway mark, counts a lap. The halfway mark only counts
  // when crossed in the forward direction, so a car gridded just behind
  // the line (d near L) cannot score a lap by rolling over it.
  if (prev >= 0) {
    const prevD = distanceAt(track, prev);
    if (prevD < L * 0.5 && d >= L * 0.5) car.passedMid = true;
    if (prevD > L * 0.75 && d < L * 0.25 && car.passedMid) {
      car.lap += 1;
      car.passedMid = false;
    }
  }
  car.progress = d;
  car.totalProgress = (car.lap - 1) * L + d;
  return car;
}

// Soft circle push-apart between two cars; returns true on contact.
export function bumpCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d >= min || d === 0) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.94;
  b.speed = avg * 0.94;
  return true;
}

export function kmh(car) {
  return Math.round(Math.abs(car.speed) * RACE.kmhPerPx);
}
