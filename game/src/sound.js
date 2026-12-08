// Synthesised sound only: a WebAudio whistle, kick thump, goal cheer and UI blip. No audio
// files, no network. Everything is a no-op until the first user gesture unlocks the context,
// and every call is guarded so a missing AudioContext never breaks the game.
export function createSound() {
  let context = null;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') {
      context.resume().catch(() => {});
    }
    return context;
  }

  function tone(freq, duration, type, gain, when, slideTo) {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const oscillator = ctx.createOscillator();
      const amp = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(freq, ctx.currentTime + when);
      if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + when + duration);
      amp.gain.setValueAtTime(0, ctx.currentTime + when);
      amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + when + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration);
      oscillator.connect(amp);
      amp.connect(ctx.destination);
      oscillator.start(ctx.currentTime + when);
      oscillator.stop(ctx.currentTime + when + duration + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(duration, filterFreq, gain, when) {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(gain, ctx.currentTime + when);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration);
      source.connect(filter);
      filter.connect(amp);
      amp.connect(ctx.destination);
      source.start(ctx.currentTime + when);
      source.stop(ctx.currentTime + when + duration);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Call from a user gesture so the browser lets audio play. */
    unlock() {
      ensure();
    },
    click() {
      tone(660, 0.06, 'sine', 0.08, 0);
    },
    kick() {
      tone(150, 0.09, 'sine', 0.22, 0, 65);
      noise(0.05, 900, 0.1, 0);
    },
    whistle(long) {
      if (long) {
        tone(2100, 0.55, 'square', 0.07, 0);
        tone(2100, 0.4, 'square', 0.07, 0.65);
      } else {
        tone(2100, 0.14, 'square', 0.07, 0);
        tone(2100, 0.14, 'square', 0.07, 0.2);
      }
    },
    goal() {
      noise(1.5, 900, 0.16, 0);
      tone(523, 0.16, 'triangle', 0.12, 0);
      tone(659, 0.16, 'triangle', 0.12, 0.14);
      tone(784, 0.16, 'triangle', 0.12, 0.28);
      tone(1047, 0.4, 'triangle', 0.14, 0.42);
    },
  };
}
