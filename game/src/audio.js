// All sound is synthesised with the Web Audio API: no audio files, no network requests.
// A looped storm rumble (filtered noise) runs under play; short blips mark clicks, pickups,
// page turns, the cat's purr and the lamp lighting. M toggles mute.

export function createAudio() {
  let context = null;
  let master = null;
  let storm = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function resume() {
    if (context && context.state === 'suspended') context.resume().catch(() => {});
  }

  /** A short oscillator blip: frequency slides from `from` to `to` over `seconds`. */
  function blip(from, to, seconds, type, volume) {
    if (!ensure()) return;
    resume();
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  /** A short burst of filtered noise (rain patter, a match strike). */
  function noiseBurst(seconds, filterFreq, volume) {
    if (!ensure()) return;
    resume();
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  function click() {
    blip(660, 520, 0.07, 'triangle', 0.18);
  }

  function pickup() {
    blip(520, 880, 0.12, 'sine', 0.22);
    blip(880, 1170, 0.1, 'sine', 0.14);
  }

  function pageTurn() {
    noiseBurst(0.16, 1800, 0.12);
  }

  /** The cat's purr: a low pulsing hum for about a second. */
  function purr() {
    if (!ensure()) return;
    resume();
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    const lfo = context.createOscillator();
    lfo.frequency.value = 24;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.setValueAtTime(0.09, now + 0.9);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 1.15);
    lfo.stop(now + 1.15);
  }

  /** The lamp lighting: a rising swell with a bright chime on top. */
  function lampLights() {
    blip(180, 720, 0.9, 'sine', 0.25);
    blip(540, 1080, 0.7, 'triangle', 0.12);
    noiseBurst(0.25, 3200, 0.1);
  }

  /** Start the looped storm rumble: brown-ish noise through a low-pass filter, slowly breathing. */
  function startStorm() {
    if (!ensure() || storm !== null) return;
    resume();
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = context.createGain();
    gain.gain.value = 0.12;
    const lfo = context.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
    lfo.start();
    storm = { source, lfo };
  }

  function stopStorm() {
    if (storm === null) return;
    try {
      storm.source.stop();
      storm.lfo.stop();
    } catch {
      // Already stopped.
    }
    storm = null;
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  return { click, pickup, pageTurn, purr, lampLights, startStorm, stopStorm, toggleMute, isMuted: () => muted };
}
