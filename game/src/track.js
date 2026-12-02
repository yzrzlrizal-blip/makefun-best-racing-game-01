// Dusk Drift GP — track geometry: a closed Catmull-Rom spline through the
// control points, resampled into a dense centreline with cumulative distance,
// curvature, and nearest-point lookup used by physics, AI and lap counting.
import { TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK.points;
  const n = pts.length;
  const raw = [];
  const SEGMENTS = 24;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SEGMENTS; s++) {
      raw.push(catmullRom(p0, p1, p2, p3, s / SEGMENTS));
    }
  }
  // Resample to even spacing so distance along the track is uniform:
  // walk the raw polyline once, emitting a sample every sampleStep px.
  const samples = [];
  let carry = 0; // distance already walked past the last emitted sample
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    let len = Math.hypot(dx, dy);
    let sx = a[0];
    let sy = a[1];
    while (carry + len >= TRACK.sampleStep) {
      const need = TRACK.sampleStep - carry;
      const t = need / len;
      sx += dx * t;
      sy += dy * t;
      samples.push([sx, sy]);
      dx = b[0] - sx;
      dy = b[1] - sy;
      len = Math.hypot(dx, dy);
      carry = 0;
    }
    carry += len;
  }
  // Cumulative distance and heading per sample.
  const count = samples.length;
  const dist = new Float64Array(count + 1);
  const heading = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    dist[i + 1] = dist[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  const totalLength = dist[count];
  // Curvature per sample from the heading change over a look-ahead window.
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const ahead = (i + 14) % count;
    const behind = (i - 14 + count) % count;
    let dh = heading[ahead] - heading[behind];
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    curvature[i] = Math.abs(dh) / (28 * TRACK.sampleStep);
  }
  return { samples, count, dist, heading, curvature, totalLength };
}

// Nearest centreline sample to (x, y), searching a window around a hint
// index (the car's last known sample) and falling back to a full scan.
export function nearestSample(track, x, y, hint) {
  const { samples, count } = track;
  let best = hint;
  let bestD = Infinity;
  const WINDOW = 60;
  const scan = (i) => {
    const s = samples[i];
    const d = (s[0] - x) * (s[0] - x) + (s[1] - y) * (s[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  };
  if (hint >= 0 && hint < count) {
    for (let k = -WINDOW; k <= WINDOW; k++) scan((hint + k + count) % count);
    // If the window's best sits on its edge, the car may have jumped; rescan all.
    if (Math.abs(((best - hint + count + count / 2) % count) - count / 2) > WINDOW - 4) {
      bestD = Infinity;
      for (let i = 0; i < count; i++) scan(i);
    }
  } else {
    for (let i = 0; i < count; i++) scan(i);
  }
  return best;
}

// Signed lateral offset of (x, y) from the centreline at sample i:
// positive is to the left of travel.
export function lateralOffset(track, i, x, y) {
  const s = track.samples[i];
  const h = track.heading[i];
  const dx = x - s[0];
  const dy = y - s[1];
  return -dx * Math.sin(h) + dy * Math.cos(h);
}

export function pointAt(track, i, lateral) {
  const s = track.samples[((i % track.count) + track.count) % track.count];
  const h = track.heading[((i % track.count) + track.count) % track.count];
  return [s[0] - Math.sin(h) * lateral, s[1] + Math.cos(h) * lateral];
}

export function distanceAt(track, i) {
  return track.dist[((i % track.count) + track.count) % track.count];
}
