// utils/sfx.js — サウンドエンジン

export function createSfxEngine() {
  let ctx = null;
  const ensure = async () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") await ctx.resume();
    return ctx;
  };

  const beep = async (freq, dur = 0.08, type = "sine", vol = 0.08) => {
    const c = await ensure();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g);
    g.connect(c.destination);
    const now = c.currentTime;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.start(now);
    o.stop(now + dur);
  };

  const noiseBurst = async ({ dur = 0.06, vol = 0.05, band = 1400, type = "bandpass" } = {}) => {
    const c = await ensure();
    const size = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, size, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);

    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = band;
    filter.Q.value = 0.9;

    const g = c.createGain();
    const now = c.currentTime;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(now);
    src.stop(now + dur);
  };

  const play = async (name) => {
    if (name === "hit") { await beep(220, 0.05, "square", 0.06); await beep(160, 0.06, "square", 0.05); }
    else if (name === "skill") { await beep(520, 0.07, "sawtooth", 0.06); await beep(680, 0.09, "sawtooth", 0.05); }
    else if (name === "level") { await beep(523, 0.06, "triangle", 0.06); await beep(659, 0.06, "triangle", 0.06); await beep(784, 0.08, "triangle", 0.06); }
    else if (name === "open") { await beep(392, 0.05, "triangle", 0.05); await beep(523, 0.06, "triangle", 0.05); }
    else if (name === "dead") { await beep(196, 0.12, "sine", 0.06); await beep(146, 0.15, "sine", 0.05); }
    else if (name === "coin") { await beep(880, 0.04, "square", 0.04); await beep(1320, 0.05, "square", 0.035); }
    else if (name === "step_grass") await noiseBurst({ dur: 0.055, vol: 0.05, band: 1400, type: "bandpass" });
    else if (name === "step_road") await noiseBurst({ dur: 0.06, vol: 0.05, band: 900, type: "bandpass" });
    else if (name === "step_dungeon") await noiseBurst({ dur: 0.07, vol: 0.055, band: 650, type: "lowpass" });
  };

  return { ensure, play };
}

