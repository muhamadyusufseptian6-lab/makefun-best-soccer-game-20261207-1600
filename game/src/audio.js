// SENJA DERBY — sound. One job: every noise the game makes, synthesized
// live with WebAudio. No audio files, no network, nothing to download.
// The sim never calls this; the renderer and the input layer do.

export function makeAudio() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdSrc = null;
  let unlocked = false;

  function ensure() {
    // Browsers refuse an AudioContext before a user gesture; creating one
    // early only logs a warning. Nothing here may create audio until unlock.
    if (!unlocked) return null;
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A looping wash of filtered noise is the crowd bed; goals swell it.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = buf;
      crowdSrc.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.0;
      crowdSrc.connect(filter).connect(crowdGain).connect(ctx.destination);
      crowdSrc.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, freq = 900) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t0);
  }

  return {
    unlock() {
      unlocked = true;
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    setMuted(m) {
      muted = m;
      if (crowdGain) crowdGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    kick(power = 1) {
      noiseBurst(0.09, 0.35 * power, 320);
      tone(150, 0.09, 'sine', 0.3 * power, 0, 60);
    },
    pass() {
      noiseBurst(0.06, 0.2, 700);
    },
    whistle(long = false) {
      tone(2350, long ? 0.7 : 0.22, 'square', 0.12);
      tone(2480, long ? 0.7 : 0.22, 'square', 0.08, 0.02);
      if (long) {
        tone(2350, 0.5, 'square', 0.12, 0.75);
        tone(2480, 0.5, 'square', 0.08, 0.77);
      }
    },
    goalCheer() {
      if (!ensure() || muted) return;
      if (crowdGain) {
        crowdGain.gain.cancelScheduledValues(ctx.currentTime);
        crowdGain.gain.setValueAtTime(0.16, ctx.currentTime);
        crowdGain.gain.exponentialRampToValueAtTime(0.02, ctx.currentTime + 3.2);
      }
      // A little goal jingle: up the scale, then home.
      const notes = [523, 659, 784, 1046];
      notes.forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.09));
    },
    crowdBed(level) {
      if (!ensure() || muted || !crowdGain) return;
      crowdGain.gain.setTargetAtTime(0.008 + level * 0.02, ctx.currentTime, 0.4);
    },
    tackle() {
      noiseBurst(0.12, 0.3, 220);
    },
    post() {
      tone(1180, 0.35, 'sine', 0.2, 0, 300);
      noiseBurst(0.2, 0.25, 500);
    },
  };
}
