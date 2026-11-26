// All sound is synthesised live with WebAudio: a propeller engine whose pitch follows
// throttle and speed, wind noise that rises with speed, and short blips for the gun,
// rings, hits and the crash. Nothing is loaded. Mute is remembered in-memory only.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 800;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
    return true;
  }

  function blip(freq, seconds, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    unlock() { ensure(); },
    update(plane, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 46 + plane.speed * 0.35, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + plane.throttle * 0.03 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.05, plane.speed * 0.00055) : 0, t, 0.1);
    },
    shot() { blip(880, 0.09, 'square', 0.05, 220); },
    ring() { blip(660, 0.16, 'sine', 0.09); setTimeout(() => blip(990, 0.22, 'sine', 0.09), 70); },
    target() { blip(140, 0.4, 'sawtooth', 0.12, 45); },
    bounce() { blip(190, 0.18, 'triangle', 0.1, 90); },
    crash() { blip(120, 0.7, 'sawtooth', 0.16, 32); },
    landed() { blip(523, 0.2, 'sine', 0.09); setTimeout(() => blip(784, 0.34, 'sine', 0.09), 130); },
    toggleMute() {
      muted = !muted;
      if (ctx && muted) {
        engineGain.gain.value = 0;
        windGain.gain.value = 0;
      }
      return muted;
    },
    get muted() { return muted; },
  };
}
