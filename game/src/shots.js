// Dusk Drift GP — staged screenshot states. ?shot=title|race|duel|finish
// poses the game at a fixed, readable moment so the screenshots are real
// renders of the game's own code, frozen at a set clock.
import { TRACK } from './config.js';
import { pointAt } from './track.js';
import { stepCar } from './physics.js';
import { aiInput } from './ai.js';

function placeCar(game, car, dist, lat, speed) {
  const idx = Math.round(((dist % game.track.totalLength) + game.track.totalLength) % game.track.totalLength / TRACK.sampleStep);
  const p = pointAt(game.track, idx, lat);
  car.x = p[0];
  car.y = p[1];
  car.heading = game.track.heading[idx];
  car.velAngle = car.heading;
  car.speed = speed;
  car.sample = idx;
  car.totalProgress = (car.lap - 1) * game.track.totalLength + dist;
  car.progress = dist;
}

function settle(game, steps, dt) {
  for (let s = 0; s < steps; s++) {
    const p = game.player;
    stepCar(p, { up: 1, down: 0, left: 0, right: 0, drift: 0 }, dt, game.track, game.rng);
    for (let i = 1; i < game.cars.length; i++) {
      const car = game.cars[i];
      stepCar(car, aiInput(car, game.track, p, game.rng, s / 60), dt, game.track, game.rng);
    }
  }
  game.positions = [...game.cars].sort((a, b) => b.totalProgress - a.totalProgress);
}

function aimCamera(game) {
  const p = game.player;
  game.camera.x = p.x;
  game.camera.y = p.y;
  game.camera.zoom = 0.78;
  game.positions = [...game.cars].sort((a, b) => b.totalProgress - a.totalProgress);
}

export function stageShot(game, shot) {
  const L = game.track.totalLength;
  game.frozenNow = 120000; // fixed clock so title panning and blinks freeze
  if (shot === 'title') {
    game.state = 'title';
    game.carChoice = 0;
    return;
  }
  game.resetRace();
  game.state = 'racing';
  game.countdown = 0;
  if (shot === 'race') {
    // Lap 2, mid-pack battle into the top hairpin: all four cars in frame.
    placeCar(game, game.player, L * 0.62, -18, 430);
    placeCar(game, game.cars[1], L * 0.62 + 55, 22, 415);
    placeCar(game, game.cars[2], L * 0.62 - 40, 20, 440);
    placeCar(game, game.cars[3], L * 0.62 + 110, -8, 405);
    for (const car of game.cars) car.lap = 2;
    game.raceTime = 87432;
    game.player.bestLap = 61234;
    game.player.lapStartTime = 30000;
    settle(game, 12, 1 / 60);
    // Re-pose the player after settling so it sits exactly on the road.
    placeCar(game, game.player, L * 0.62, -18, 430);
    game.player.lap = 2;
    aimCamera(game);
  } else if (shot === 'duel') {
    // Side by side down the start straight at full speed, lap 1.
    placeCar(game, game.player, L * 0.12, -24, 560);
    placeCar(game, game.cars[1], L * 0.12 + 6, 24, 560);
    placeCar(game, game.cars[2], L * 0.12 - 120, -20, 520);
    placeCar(game, game.cars[3], L * 0.12 - 190, 22, 510);
    game.raceTime = 21480;
    game.player.bestLap = null;
    settle(game, 10, 1 / 60);
    placeCar(game, game.player, L * 0.12, -24, 560);
    aimCamera(game);
    game.camera.zoom = 0.85;
  } else if (shot === 'finish') {
    // Final lap, player just past the line to win, rivals closing in.
    placeCar(game, game.cars[1], L - 260, 18, 480);
    placeCar(game, game.cars[2], L - 420, -22, 470);
    placeCar(game, game.cars[3], L - 610, 10, 460);
    for (const car of game.cars) car.lap = 3;
    game.raceTime = 184523;
    game.player.bestLap = 59871;
    settle(game, 14, 1 / 60);
    placeCar(game, game.player, 40, -10, 520);
    game.player.lap = 3;
    aimCamera(game);
  }
}
