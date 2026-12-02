// Dusk Drift GP — sound: everything synthesised with WebAudio, no assets.
// Engine hum follows speed, skids hiss, the countdown beeps.
export function makeAudio() {
  const audio = {
    ctx: null, engineOsc: null, engineOsc2: null, engineGain: null,
    skidGain: null, muted: false,
  };
  function ensure() {
    if (audio.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audio.ctx = new AC();
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc2 = audio.ctx.createOscillator();
      audio.engineOsc2.type = 'square';
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc.connect(filter);
      audio.engineOsc2.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.ctx.destination);
      audio.engineOsc.start();
      audio.engineOsc2.start();
      // Skid: looped noise through a bandpass.
      const len = audio.ctx.sampleRate;
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = audio.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const bp = audio.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      audio.skidGain = audio.ctx.createGain();
      audio.skidGain.gain.value = 0;
      noise.connect(bp);
      bp.connect(audio.skidGain);
      audio.skidGain.connect(audio.ctx.destination);
      noise.start();
    } catch {
      return false;
    }
    return true;
  }
  audio.unlock = () => {
    if (ensure() && audio.ctx.state === 'suspended') audio.ctx.resume();
  };
  audio.engine = (speedRatio, racing) => {
    if (!audio.ctx || audio.muted) {
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      return;
    }
    const f = 55 + speedRatio * 165;
    audio.engineOsc.frequency.value = f;
    audio.engineOsc2.frequency.value = f * 1.5 + 3;
    audio.engineGain.gain.value = racing ? 0.045 + speedRatio * 0.05 : 0;
  };
  audio.skid = (on) => {
    if (!audio.ctx) return;
    audio.skidGain.gain.value = on && !audio.muted ? 0.05 : 0;
  };
  audio.beep = (high) => {
    if (!ensure() || audio.muted) return;
    const o = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    o.type = 'sine';
    o.frequency.value = high ? 880 : 440;
    g.gain.value = 0.12;
    o.connect(g);
    g.connect(audio.ctx.destination);
    o.start();
    o.stop(audio.ctx.currentTime + (high ? 0.5 : 0.18));
  };
  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    if (audio.engineGain) audio.engineGain.gain.value = 0;
    if (audio.skidGain) audio.skidGain.gain.value = 0;
    return audio.muted;
  };
  return audio;
}
