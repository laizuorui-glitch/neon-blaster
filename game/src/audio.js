// Neon Blaster's sounds: a few WebAudio oscillators and noise bursts, so the
// game makes noise without a single audio file. The context is built on the
// first gesture (browsers refuse to start one earlier); if sound fails the
// game carries on silently. `muted` flips M and stays off until the player
// asks for sound back.
let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.06, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch {
    // Sound is decoration; never let it break the game.
  }
}

function noise(dur, gain) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    g.gain.value = gain || 0.12;
    src.connect(g);
    g.connect(ac.destination);
    src.start();
  } catch {
    // Sound is decoration; never let it break the game.
  }
}

export const sfx = {
  shoot() { tone(880, 0.07, 'square', 0.03, 220); },
  kill() { noise(0.18, 0.14); tone(180, 0.2, 'sawtooth', 0.06, 60); },
  hit() { noise(0.3, 0.2); tone(120, 0.3, 'sawtooth', 0.1, 40); },
  power() { tone(520, 0.09, 'sine', 0.08); setTimeout(() => tone(780, 0.12, 'sine', 0.08), 80); },
  wave() { tone(440, 0.12, 'sine', 0.07); setTimeout(() => tone(660, 0.14, 'sine', 0.07), 120); },
  over() { tone(320, 0.5, 'sawtooth', 0.1, 60); },
  toggleMute() {
    muted = !muted;
    return muted;
  },
};
