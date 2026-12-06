// HELIOS DRIFT — sound.js
// Procedural WebAudio only — no audio files, no network. Everything is a
// no-op until the first user gesture calls ensure(), and nothing here ever
// throws: if there is no AudioContext (headless, muted tab) the game plays
// on silently.

export function createSound() {
  const sound = {
    ctx: null,
    master: null,
    muted: false,
    thruster: null,
    thrusterGain: null,
    alarmT: 0,
  };

  function ensure() {
    if (sound.ctx) {
      if (sound.ctx.state === 'suspended') sound.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      sound.ctx = new AC();
      sound.master = sound.ctx.createGain();
      sound.master.gain.value = sound.muted ? 0 : 0.5;
      sound.master.connect(sound.ctx.destination);
    } catch {
      sound.ctx = null;
    }
  }

  function beep(freq, dur, type = 'sine', vol = 0.12, when = 0) {
    if (!sound.ctx || sound.muted) return;
    try {
      const t0 = sound.ctx.currentTime + when;
      const osc = sound.ctx.createOscillator();
      const gain = sound.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(sound.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch { /* sound never breaks the game */ }
  }

  function noiseBurst(dur = 0.25, vol = 0.2) {
    if (!sound.ctx || sound.muted) return;
    try {
      const t0 = sound.ctx.currentTime;
      const len = Math.floor(sound.ctx.sampleRate * dur);
      const buf = sound.ctx.createBuffer(1, len, sound.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = sound.ctx.createBufferSource();
      src.buffer = buf;
      const gain = sound.ctx.createGain();
      gain.gain.value = vol;
      const filter = sound.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(sound.master);
      src.start(t0);
    } catch { /* no-op */ }
  }

  return {
    ensure,
    get muted() { return sound.muted; },
    toggleMute() {
      sound.muted = !sound.muted;
      if (sound.master) sound.master.gain.value = sound.muted ? 0 : 0.5;
      return sound.muted;
    },

    // Thruster hum: one sawtooth whose pitch follows speed. Called every
    // frame; starts/stops the oscillator as needed.
    setThrust(on, norm) {
      if (!sound.ctx || sound.muted) {
        if (sound.thruster) { try { sound.thruster.stop(); } catch { /* noop */ } sound.thruster = null; }
        return;
      }
      try {
        if (on && !sound.thruster) {
          const osc = sound.ctx.createOscillator();
          const gain = sound.ctx.createGain();
          const filter = sound.ctx.createBiquadFilter();
          osc.type = 'sawtooth';
          filter.type = 'lowpass';
          filter.frequency.value = 700;
          gain.gain.value = 0;
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(sound.master);
          osc.start();
          sound.thruster = osc;
          sound.thrusterGain = gain;
        }
        if (!on && sound.thruster) {
          const osc = sound.thruster;
          sound.thruster = null;
          sound.thrusterGain = null;
          osc.stop(sound.ctx.currentTime + 0.08);
          return;
        }
        if (sound.thruster) {
          sound.thruster.frequency.setTargetAtTime(55 + norm * 165, sound.ctx.currentTime, 0.05);
          sound.thrusterGain.gain.setTargetAtTime(0.028 + norm * 0.03, sound.ctx.currentTime, 0.05);
        }
      } catch { /* no-op */ }
    },

    scanPing() { beep(880, 0.12, 'sine', 0.07); },
    siteMapped() {
      beep(523, 0.16, 'sine', 0.14, 0);
      beep(659, 0.16, 'sine', 0.14, 0.15);
      beep(784, 0.3, 'sine', 0.14, 0.3);
    },
    collision() { noiseBurst(0.25, 0.22); },
    dock() { beep(392, 0.12, 'triangle', 0.1); beep(587, 0.2, 'triangle', 0.1, 0.12); },
    buy() { beep(660, 0.1, 'square', 0.06); beep(990, 0.18, 'square', 0.06, 0.1); },
    denied() { beep(180, 0.18, 'square', 0.08); },
    count(final) { beep(final ? 880 : 440, final ? 0.4 : 0.15, 'sine', 0.12); },
    warp() {
      if (!sound.ctx || sound.muted) return;
      try {
        const t0 = sound.ctx.currentTime;
        const osc = sound.ctx.createOscillator();
        const gain = sound.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, t0);
        osc.frequency.exponentialRampToValueAtTime(1760, t0 + 1.0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.15, t0 + 0.15);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);
        osc.connect(gain);
        gain.connect(sound.master);
        osc.start(t0);
        osc.stop(t0 + 1.2);
      } catch { /* no-op */ }
    },
    // Low-fuel alarm beep, rate-limited by the caller to ~1/s.
    alarm() { beep(1046, 0.09, 'square', 0.05); },
    click() { beep(1200, 0.05, 'sine', 0.05); },
  };
}
