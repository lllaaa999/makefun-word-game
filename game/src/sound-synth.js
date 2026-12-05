// Zero-asset Web Audio API synthesizer for tactile letterpress sound effects.

export function createSoundSynth() {
  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isEnabled() {
      return enabled;
    },
    setEnabled(next) {
      enabled = Boolean(next);
    },
    playKeyClack(isFoil = false) {
      playTone(isFoil ? 587.33 : 240, 0.055, isFoil ? 'sine' : 'triangle', 0.055);
      if (isFoil) playTone(880, 0.08, 'sine', 0.04, 0.025);
    },
    playBackspace() {
      playTone(175, 0.05, 'triangle', 0.045);
    },
    playUndoTick() {
      playTone(260, 0.06, 'triangle', 0.05, 0);
      playTone(196, 0.08, 'sine', 0.045, 0.045);
    },
    playConflictKnock() {
      playTone(130, 0.11, 'sawtooth', 0.05);
      playTone(105, 0.12, 'triangle', 0.05, 0.055);
    },
    playPressStamp(stamps, foilCount, gildedCount, chainCount = 0) {
      // Cast-iron press thud + rising editorial chime scaled by press weight & chain
      playTone(92, 0.14, 'triangle', 0.11, 0);
      const chainLift = Math.min(chainCount, 4) * 18;
      const chord = stamps >= 3 ? [330, 440, 554.37] : stamps === 2 ? [293.66, 392] : [261.63];
      chord.forEach((f, idx) => playTone(f + chainLift, 0.16, 'sine', 0.06, 0.03 + idx * 0.03));
      if (foilCount > 0) {
        playTone(783.99, 0.2, 'sine', 0.06, 0.12);
        playTone(1046.5, 0.24, 'sine', 0.055, 0.17);
        if (foilCount >= 2) {
          playTone(1318.5, 0.26, 'sine', 0.05, 0.22);
        }
      }
      if (gildedCount > 0) {
        playTone(880, 0.26, 'triangle', 0.07, 0.2);
        playTone(1318.5, 0.32, 'sine', 0.06, 0.26);
      }
    },
    playVictoryFanfare() {
      const notes = [392, 493.88, 587.33, 783.99, 987.77, 1174.66];
      notes.forEach((f, i) => playTone(f, 0.34, 'triangle', 0.065, i * 0.07));
    },
  };
}
