// audio.js — every sound is synthesised with WebAudio: no audio files, so
// the game stays a handful of static files. A soft thrust wash while the
// engine burns, a rising hum under a held scan, and a two-note chime when a
// discovery lands in the log. Sound starts on the first key or click, as
// browsers require.

export function makeAudio() {
  let ctx = null;
  let thrustGain = null;
  let scanOsc = null;
  let scanGain = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    // Thrust: filtered noise, silent until the engine burns.
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    noise.connect(filter).connect(thrustGain).connect(ctx.destination);
    noise.start();

    // Scan hum: a quiet sine whose gain the scanner drives.
    scanOsc = ctx.createOscillator();
    scanOsc.type = 'sine';
    scanOsc.frequency.value = 196;
    scanGain = ctx.createGain();
    scanGain.gain.value = 0;
    scanOsc.connect(scanGain).connect(ctx.destination);
    scanOsc.start();
    return true;
  }

  function tone(freq, at, dur, type = 'sine', vol = 0.12) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + at;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    setThrust(on) {
      if (!ctx || !thrustGain) return;
      const target = on ? 0.05 : 0;
      thrustGain.gain.setTargetAtTime(target, ctx.currentTime, 0.09);
    },
    setScan(progress) {
      if (!ctx || !scanGain || !scanOsc) return;
      const on = progress > 0;
      scanGain.gain.setTargetAtTime(on ? 0.035 : 0, ctx.currentTime, 0.08);
      scanOsc.frequency.setTargetAtTime(196 + progress * 160, ctx.currentTime, 0.1);
    },
    discovery() {
      tone(523.25, 0, 0.5);
      tone(783.99, 0.09, 0.7);
    },
    signal() {
      tone(880, 0, 0.3, 'triangle', 0.08);
      tone(1174.66, 0.12, 0.45, 'triangle', 0.08);
    },
    uiMove() { tone(330, 0, 0.12, 'triangle', 0.05); },
    end(sting) {
      if (sting) { tone(392, 0, 0.6); tone(523.25, 0.15, 0.6); tone(659.25, 0.3, 0.9); }
      else { tone(330, 0, 0.6); tone(262, 0.2, 0.9); }
    },
  };
}
