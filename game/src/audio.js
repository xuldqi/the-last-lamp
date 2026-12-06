// Every sound the game makes is synthesised with the Web Audio API: no audio files are
// loaded, so the game plays with zero network requests. A soft click, a pickup pluck, a
// page-turn rustle for dialogue, a purr for the cat, and a warm arpeggio when the lamp
// catches. M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;
  let stormNodes = null;

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  /** A short sine blip that slides from `from` to `to` hertz over `seconds`. */
  function blip(from, to, seconds, gainValue, when = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t = ctx.currentTime + when;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(from, t);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + seconds);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(gainValue, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(t);
    oscillator.stop(t + seconds + 0.05);
  }

  function click() {
    blip(660, 520, 0.07, 0.08);
  }

  function pickup() {
    blip(520, 780, 0.09, 0.1);
    blip(780, 1040, 0.12, 0.08, 0.07);
  }

  function pageTurn() {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.12), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) * 0.12;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    source.buffer = buffer;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(t);
  }

  /** Marmalade's purr: two low oscillators beating slowly against each other. */
  function purr() {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t = ctx.currentTime;
    for (const [freq, when] of [[52, 0], [55, 0.05]]) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = freq;
      gain.gain.setValueAtTime(0, t + when);
      gain.gain.linearRampToValueAtTime(0.12, t + when + 0.15);
      gain.gain.linearRampToValueAtTime(0, t + when + 1.1);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(t + when);
      oscillator.stop(t + when + 1.2);
    }
  }

  /** The lamp catching: a rising arpeggio over a warm low chord. */
  function lampLights() {
    [392, 494, 587, 784].forEach((freq, index) => blip(freq, freq, 0.5, 0.09, index * 0.12));
    blip(196, 196, 1.2, 0.07, 0.1);
    blip(262, 262, 1.2, 0.05, 0.1);
  }

  /** A low, looped storm rumble under the scene; started once, on the first click. */
  function startStorm() {
    const ctx = ensure();
    if (ctx === null || stormNodes !== null) return;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      data[i] = last * 2.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    const gain = ctx.createGain();
    gain.gain.value = muted ? 0 : 0.05;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    stormNodes = { gain };
  }

  function toggleMute() {
    muted = !muted;
    if (stormNodes !== null) stormNodes.gain.gain.value = muted ? 0 : 0.05;
    return muted;
  }

  return { click, pickup, pageTurn, purr, lampLights, startStorm, toggleMute, isMuted: () => muted };
}
