// All sound is synthesised with WebAudio, no audio files: a two-oscillator
// engine whose pitch follows the throttle, wind noise that grows with speed,
// and short blips for the guns, the rings, the warnings and the crashes.
// The context is created lazily on the first user gesture, as browsers ask.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      context = new window.AudioContext();
    } catch {
      return false;
    }
    engineOsc = context.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const engineFilter = context.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = context.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(context.destination);
    engineOsc.start();

    // Wind: looped noise through a bandpass, gain set from airspeed.
    const noiseLength = context.sampleRate;
    const noise = context.createBuffer(1, noiseLength, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < noiseLength; i += 1) data[i] = Math.random() * 2 - 1;
    const windSource = context.createBufferSource();
    windSource.buffer = noise;
    windSource.loop = true;
    const windFilter = context.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 640;
    windGain = context.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter).connect(windGain).connect(context.destination);
    windSource.start();
    return true;
  }

  function blip(frequency, duration, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + duration);
  }

  return {
    unlock() {
      ensure();
      if (context && context.state === 'suspended') context.resume();
    },
    /** Called every frame while flying: engine pitch and wind follow the plane. */
    update(throttle, speedRatio, flying) {
      if (!ensure()) return;
      const engineLevel = muted || !flying ? 0 : 0.05 + throttle * 0.05;
      engineGain.gain.setTargetAtTime(engineLevel, context.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + throttle * 65 + speedRatio * 18, context.currentTime, 0.08);
      windGain.gain.setTargetAtTime(muted || !flying ? 0 : speedRatio * speedRatio * 0.12, context.currentTime, 0.1);
    },
    shoot() { blip(190, 0.09, 'square', 0.06, 60); },
    ring() { blip(880, 0.16, 'sine', 0.12, 1320); },
    targetDown() { blip(140, 0.4, 'sawtooth', 0.14, 40); },
    warn() { blip(440, 0.12, 'square', 0.07, 440); },
    flak() { blip(90, 0.2, 'sawtooth', 0.1, 45); },
    bounce() { blip(120, 0.18, 'triangle', 0.12, 70); },
    crash() { blip(160, 0.7, 'sawtooth', 0.16, 30); },
    landed() { blip(660, 0.3, 'sine', 0.12, 990); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
