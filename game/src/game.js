// Dusk Drift GP — the race itself: title, countdown, racing, finish.
// Holds every car, the clock, skid marks, particles and the camera, and
// draws each screen. Staged screenshot states live in shots.js.
import { RACE, CAR_CHOICES, RIVALS, VIEW, WORLD, TRACK } from './config.js';
import { buildTrack, pointAt, distanceAt } from './track.js';
import { makeCar, stepCar, bumpCars, kmh, mulberry32 } from './physics.js';
import { aiInput } from './ai.js';
import { prerenderTrack, drawCar, drawHud, ordinal, fmtTime } from './render.js';

export function makeGame(canvas, input, audio, opts = {}) {
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(opts.seed ?? ((Date.now() % 2147483647) || 1));
  const track = buildTrack();
  const layer = prerenderTrack(track, mulberry32(20261202));
  const skidLayer = document.createElement('canvas');
  skidLayer.width = WORLD.width;
  skidLayer.height = WORLD.height;
  const skidCtx = skidLayer.getContext('2d');

  const game = {
    canvas, ctx, input, audio, track, layer, skidCtx, skidLayer, rng,
    state: 'title', // title | countdown | racing | paused | finished
    cars: [],
    player: null,
    carChoice: 0,
    raceTime: 0,
    countdown: 0,
    lastBeep: 0,
    positions: [],
    particles: [],
    skids: [],
    camera: { x: 2100, y: 1425, zoom: 0.55 },
    muted: false,
    finishOrder: [],
    shot: opts.shot || null,
    frozenNow: null,
    message: '',
    messageUntil: 0,
  };

  game.resetRace = () => {
    game.cars = [];
    game.particles = [];
    game.finishOrder = [];
    skidCtx.clearRect(0, 0, WORLD.width, WORLD.height);
    const L = track.totalLength;
    const grid = [
      { d: -30, lat: -26 },
      { d: -30, lat: 26 },
      { d: -78, lat: -26 },
      { d: -78, lat: 26 },
    ];
    const choice = CAR_CHOICES[game.carChoice];
    const specs = [
      { ...choice, name: 'YOU' },
      ...RIVALS,
    ];
    for (let i = 0; i < specs.length; i++) {
      const g = grid[i];
      const idx = Math.round(((g.d % L) + L) % L / TRACK.sampleStep);
      const p = pointAt(track, idx, g.lat);
      const h = track.heading[idx];
      const car = makeCar(specs[i], p[0], p[1], h);
      car.line = RIVALS[i - 1] ? RIVALS[i - 1].line : 0;
      game.cars.push(car);
    }
    game.player = game.cars[0];
    game.raceTime = 0;
    game.positions = [...game.cars];
    game.state = 'countdown';
    game.countdown = RACE.countdownMs;
    game.lastBeep = 4;
  };

  game.update = (dt) => {
    if (game.state === 'countdown') {
      game.countdown -= dt * 1000;
      const n = Math.ceil(game.countdown / 1000);
      if (n < game.lastBeep && n > 0) {
        game.lastBeep = n;
        audio.beep(false);
      }
      if (game.countdown <= 0) {
        game.state = 'racing';
        audio.beep(true);
        game.message = 'GO!';
        game.messageUntil = game.raceTime + 900;
      }
      return;
    }
    if (game.state !== 'racing') return;
    game.raceTime += dt * 1000;
    const p = game.player;
    stepCar(p, input, dt, track, rng);
    for (let i = 1; i < game.cars.length; i++) {
      const car = game.cars[i];
      stepCar(car, aiInput(car, track, p, rng, game.raceTime / 1000), dt, track, rng);
    }
    for (let i = 0; i < game.cars.length; i++) {
      for (let j = i + 1; j < game.cars.length; j++) bumpCars(game.cars[i], game.cars[j]);
    }
    // Lap timing + finish: a lap that just ended times itself.
    for (const car of game.cars) {
      if (car._lapSeen === undefined) car._lapSeen = 1;
      if (car.lap > car._lapSeen) {
        const lapTime = game.raceTime - (car.lapStartTime || 0);
        if (car.bestLap == null || lapTime < car.bestLap) car.bestLap = lapTime;
        car.lapStartTime = game.raceTime;
        car._lapSeen = car.lap;
      }
      if (car.lap > 3 && !car.finished) {
        car.finished = true;
        car.finishTime = game.raceTime;
        game.finishOrder.push(car);
        if (car === p) {
          game.state = 'finished';
          audio.beep(true);
        }
      }
    }
    game.positions = [...game.cars].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.totalProgress - a.totalProgress;
    });
    // Skid marks + smoke while sliding.
    for (const car of game.cars) {
      if (car.skidding && Math.abs(car.speed) > 100) {
        skidCtx.strokeStyle = 'rgba(20,20,20,0.35)';
        skidCtx.lineWidth = 5;
        skidCtx.beginPath();
        skidCtx.moveTo(car.x - Math.cos(car.heading) * 20, car.y - Math.sin(car.heading) * 20);
        skidCtx.lineTo(car.x, car.y);
        skidCtx.stroke();
        if (game.particles.length < 240) {
          game.particles.push({
            x: car.x, y: car.y, vx: (rng() - 0.5) * 40, vy: (rng() - 0.5) * 40,
            life: 0.7, max: 0.7, r: 6 + rng() * 8,
          });
        }
      }
    }
    for (const pt of game.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    }
    game.particles = game.particles.filter((pt) => pt.life > 0);
    // Camera follows the player, easing out with speed.
    const targetZoom = Math.max(0.62, 0.92 - Math.abs(p.speed) / 2200);
    game.camera.zoom += (targetZoom - game.camera.zoom) * Math.min(1, dt * 3);
    game.camera.x += (p.x - game.camera.x) * Math.min(1, dt * 5);
    game.camera.y += (p.y - game.camera.y) * Math.min(1, dt * 5);
    audio.engine(Math.abs(p.speed) / p.topSpeed, true);
    audio.skid(p.skidding);
  };

  game.handleKeys = () => {
    const pressed = input.pressed;
    if (pressed.KeyM) {
      game.muted = audio.toggleMute();
    }
    if (game.state === 'title') {
      if (pressed.ArrowLeft || pressed.KeyA) game.carChoice = (game.carChoice + 2) % 3;
      if (pressed.ArrowRight || pressed.KeyD) game.carChoice = (game.carChoice + 1) % 3;
      if (pressed.Enter) {
        audio.unlock();
        game.resetRace();
      }
    } else if (game.state === 'racing' || game.state === 'countdown') {
      if (pressed.KeyP || pressed.Escape) {
        game.state = 'paused';
        audio.engine(0, false);
        audio.skid(false);
      }
    } else if (game.state === 'paused') {
      if (pressed.KeyP || pressed.Escape || pressed.Enter) game.state = 'racing';
      if (pressed.KeyR) game.resetRace();
    } else if (game.state === 'finished') {
      if (pressed.KeyR || pressed.Enter) {
        game.state = 'title';
      }
    }
    if (pressed.KeyR && (game.state === 'racing' || game.state === 'countdown')) game.resetRace();
    // Title-screen mouse: car cards and the START button.
    if (input.click) {
      const { x, y } = input.click;
      input.click = null;
      if (game.state === 'title') {
        for (let i = 0; i < 3; i++) {
          const bx = 240 + i * 280;
          if (x >= bx && x <= bx + 240 && y >= 300 && y <= 470) {
            game.carChoice = i;
            audio.unlock();
          }
        }
        if (x >= 490 && x <= 790 && y >= 520 && y <= 580) {
          audio.unlock();
          game.resetRace();
        }
      } else if (game.state === 'finished') {
        if (x >= 490 && x <= 790 && y >= 540 && y <= 600) game.state = 'title';
      }
    }
    input.pressed = {};
  };

  game.render = () => {
    const c = ctx;
    c.clearRect(0, 0, VIEW.width, VIEW.height);
    if (game.state === 'title') {
      renderTitle(c, game);
      return;
    }
    const cam = game.camera;
    c.save();
    c.translate(VIEW.width / 2, VIEW.height / 2);
    c.scale(cam.zoom, cam.zoom);
    c.translate(-cam.x, -cam.y);
    c.drawImage(layer, 0, 0);
    c.drawImage(skidLayer, 0, 0);
    for (const pt of game.particles) {
      c.fillStyle = `rgba(220,220,220,${(pt.life / pt.max) * 0.5})`;
      c.beginPath();
      c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      c.fill();
    }
    for (const car of game.cars) drawCar(c, car, car === game.player);
    c.restore();
    drawHud(c, game);
    if (game.state === 'countdown') {
      const n = Math.ceil(game.countdown / 1000);
      drawLights(c, n);
    }
    if (game.state === 'racing' && game.raceTime < game.messageUntil) {
      c.textAlign = 'center';
      c.fillStyle = '#ffb347';
      c.font = 'bold 64px sans-serif';
      c.fillText(game.message, VIEW.width / 2, 220);
    }
    if (game.state === 'paused') {
      c.fillStyle = 'rgba(10,12,18,0.7)';
      c.fillRect(0, 0, VIEW.width, VIEW.height);
      c.textAlign = 'center';
      c.fillStyle = '#f5f0e6';
      c.font = 'bold 56px sans-serif';
      c.fillText('PAUSED', VIEW.width / 2, 320);
      c.font = '22px sans-serif';
      c.fillText('P to resume · R to restart', VIEW.width / 2, 370);
    }
    if (game.state === 'finished') renderResults(c, game);
  };

  function renderTitle(c, g) {
    // Backdrop: the whole circuit, slowly panning.
    const t = (g.frozenNow ?? performance.now()) / 1000;
    const cx = 2100 + Math.sin(t * 0.05) * 180;
    const cy = 1425 + Math.cos(t * 0.04) * 120;
    c.save();
    c.translate(VIEW.width / 2, VIEW.height / 2);
    c.scale(0.28, 0.28);
    c.translate(-cx, -cy);
    c.drawImage(layer, 0, 0);
    c.restore();
    c.fillStyle = 'rgba(10,12,18,0.55)';
    c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.textAlign = 'center';
    c.fillStyle = '#ffb347';
    c.font = 'bold 76px sans-serif';
    c.fillText('DUSK DRIFT GP', VIEW.width / 2, 130);
    c.fillStyle = '#f5f0e6';
    c.font = '24px sans-serif';
    c.fillText('Ember Coast Circuit · 3 laps · 4 cars · sunset showdown', VIEW.width / 2, 172);
    c.font = '18px sans-serif';
    c.fillStyle = '#ffb347';
    c.fillText('PICK YOUR CAR', VIEW.width / 2, 240);
    for (let i = 0; i < 3; i++) {
      const ch = CAR_CHOICES[i];
      const bx = 240 + i * 280;
      const by = 300;
      c.fillStyle = i === g.carChoice ? 'rgba(255,179,71,0.25)' : 'rgba(10,12,18,0.72)';
      c.beginPath(); c.roundRect(bx, by, 240, 170, 12); c.fill();
      c.strokeStyle = i === g.carChoice ? '#ffb347' : 'rgba(255,255,255,0.25)';
      c.lineWidth = i === g.carChoice ? 3 : 1;
      c.stroke();
      // Car preview.
      c.save();
      c.translate(bx + 120, by + 62);
      drawCar(c, { ...ch, x: 0, y: 0, heading: 0, body: ch.body }, false);
      c.restore();
      c.fillStyle = '#ffffff';
      c.font = 'bold 22px sans-serif';
      c.fillText(ch.name, bx + 120, by + 118);
      c.fillStyle = '#c9c2b8';
      c.font = '15px sans-serif';
      c.fillText(ch.blurb, bx + 120, by + 144);
    }
    c.fillStyle = '#ff7a1a';
    c.beginPath(); c.roundRect(490, 520, 300, 60, 12); c.fill();
    c.fillStyle = '#ffffff';
    c.font = 'bold 28px sans-serif';
    c.fillText('START RACE', VIEW.width / 2, 559);
    c.fillStyle = 'rgba(245,240,230,0.8)';
    c.font = '16px sans-serif';
    c.fillText('Arrows / WASD to drive · SPACE to drift · ENTER to start', VIEW.width / 2, 620);
  }

  function drawLights(c, n) {
    c.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      c.fillStyle = i < n ? '#e23b3b' : '#3a3a40';
      c.beginPath();
      c.arc(VIEW.width / 2 - 70 + i * 70, 150, 26, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.4)';
      c.lineWidth = 2;
      c.stroke();
    }
    if (n > 0) {
      c.fillStyle = '#ffffff';
      c.font = 'bold 72px sans-serif';
      c.fillText(String(n), VIEW.width / 2, 260);
    }
  }

  function renderResults(c, g) {
    const p = g.player;
    const pos = g.finishOrder.indexOf(p) + 1;
    c.fillStyle = 'rgba(10,12,18,0.78)';
    c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.textAlign = 'center';
    c.fillStyle = '#ffb347';
    c.font = 'bold 64px sans-serif';
    c.fillText(pos === 1 ? 'YOU WIN!' : 'FINISH!', VIEW.width / 2, 150);
    c.fillStyle = '#ffffff';
    c.font = 'bold 34px sans-serif';
    c.fillText(`You finished ${ordinal(pos)} of ${g.cars.length}`, VIEW.width / 2, 210);
    c.font = '24px sans-serif';
    c.fillStyle = '#f5f0e6';
    c.fillText(`Total time  ${fmtTime(p.finishTime)}`, VIEW.width / 2, 270);
    c.fillText(`Best lap  ${fmtTime(p.bestLap)}`, VIEW.width / 2, 310);
    c.font = '20px sans-serif';
    c.fillStyle = '#c9c2b8';
    let y = 370;
    for (const car of g.finishOrder) {
      c.fillStyle = car.color;
      c.fillText(`${ordinal(g.finishOrder.indexOf(car) + 1)}  ${car.name}  —  ${fmtTime(car.finishTime)}`, VIEW.width / 2, y);
      y += 34;
    }
    c.fillStyle = '#ff7a1a';
    c.beginPath(); c.roundRect(490, 540, 300, 60, 12); c.fill();
    c.fillStyle = '#ffffff';
    c.font = 'bold 26px sans-serif';
    c.fillText('RACE AGAIN', VIEW.width / 2, 578);
    c.fillStyle = 'rgba(245,240,230,0.8)';
    c.font = '16px sans-serif';
    c.fillText('Press R or ENTER for the title screen', VIEW.width / 2, 640);
  }

  return game;
}
