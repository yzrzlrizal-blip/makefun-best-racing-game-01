// Dusk Drift GP — configuration: cars, track shape, race rules.
// All numbers are the game's own tuning, written for this entry.
export const WORLD = { width: 4200, height: 2850 };

export const RACE = {
  laps: 3,
  cars: 4,
  countdownMs: 3000,
  // Display speed: 1 px/s of world speed reads as this many km/h.
  kmhPerPx: 0.36,
};

export const TRACK = {
  halfWidth: 62,
  // Control points of the Ember Coast Circuit centreline, in travel order.
  // A long start straight, a climbing right-hander, a top hairpin,
  // an S-curve section and a sweeping left back onto the straight.
  points: [
    [780, 2250], [1680, 2250], [2580, 2220], [3300, 2070],
    [3690, 1725], [3630, 1230], [3180, 840], [2490, 720],
    [1890, 780], [1515, 1140], [1380, 1590], [1080, 1890],
  ],
  // How far apart (px) the resampled centreline points sit.
  sampleStep: 4,
  kerbEvery: 26,
};

// Three cars to choose from on the title screen. They play differently:
// top speed vs acceleration vs grip, so the choice changes the race.
export const CAR_CHOICES = [
  {
    id: 'comet',
    name: 'Comet GT',
    blurb: 'Balanced all-rounder',
    color: '#ff7a1a',
    dark: '#c24e00',
    topSpeed: 600,
    accel: 400,
    grip: 1.0,
    body: 'coupe',
  },
  {
    id: 'falcon',
    name: 'Falcon S',
    blurb: 'Top speed, loose tail',
    color: '#22d3ee',
    dark: '#0e7490',
    topSpeed: 660,
    accel: 330,
    grip: 0.86,
    body: 'wedge',
  },
  {
    id: 'bolt',
    name: 'Bolt R',
    blurb: 'Quick off the line, glued down',
    color: '#a3e635',
    dark: '#4d7c0f',
    topSpeed: 555,
    accel: 490,
    grip: 1.16,
    body: 'hatch',
  },
];

// The three rivals: fixed cars with their own skill and racing line.
export const RIVALS = [
  { name: 'VEX', color: '#e879f9', dark: '#86198f', topSpeed: 585, accel: 390, grip: 0.98, body: 'coupe', skill: 0.94, line: -22 },
  { name: 'ORO', color: '#facc15', dark: '#854d0e', topSpeed: 575, accel: 410, grip: 1.02, body: 'wedge', skill: 0.90, line: 24 },
  { name: 'NIX', color: '#f87171', dark: '#991b1b', topSpeed: 595, accel: 370, grip: 0.95, body: 'hatch', skill: 0.97, line: 0 },
];

export const VIEW = { width: 1280, height: 720 };
