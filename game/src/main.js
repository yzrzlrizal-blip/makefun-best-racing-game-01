// Dusk Drift GP — boot: wire the canvas, input, audio and game together,
// run the frame loop, and pose staged screenshots under ?shot=.
import { VIEW } from './config.js';
import { makeInput, attachCanvasInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeGame } from './game.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = makeInput();
attachCanvasInput(canvas, input);
const audio = makeAudio();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const game = makeGame(canvas, input, audio, {
  seed: shot ? 20261202 : undefined,
  shot,
});
// Debug handle for play-testing (lap, speed, positions, state).
window.__game = game;

if (shot) {
  stageShot(game, shot);
  game.render();
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.handleKeys();
    game.update(dt);
    game.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
