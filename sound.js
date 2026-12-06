// Kitchen sounds. Most are made on the spot with the Web Audio API: the knob's click, the
// oven light and the table lamp switching, ice clinking out of the dispenser, fire roaring
// as a dish cooks, a magnet snapping onto the fridge or popping when tapped. The diner
// chewing, the fridge door opening and the cookbook's pages turning are recordings, in
// sounds/. A speaker button in the panel mutes it all, and the page remembers.
// Browsers only allow sound after a click or a key press, so nothing plays before that.

const sfx = (() => {
  let on = true;
  try { on = localStorage.getItem("sound") !== "off"; } catch (e) {}
  let ctx = null, master = null, noiseBuf = null;

  function ac() {
    if (!on) return null;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.6;
        master.connect(ctx.destination);
        // two seconds of white noise, the raw stuff of clicks, crackle and crunch
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx.state === "running" ? ctx : null;
    } catch (e) { return null; }
  }

  // a burst of filtered noise with a quick attack and an exponential fade
  function hiss(c, t, { dur, type = "bandpass", freq = 1000, q = 1, gain = 0.3, attack = 0.003, out = master }) {
    const src = c.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }
  // a pitched blip, optionally sliding to another pitch
  function tone(c, t, { freq, to, dur, type = "sine", gain = 0.2, attack = 0.002, out = master }) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // the oven knob: one dry ratchet click per notch
  let lastTick = 0;
  function tick() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    if (t - lastTick < 0.035) return;
    lastTick = t;
    hiss(c, t, { dur: 0.028, freq: 3400, q: 5, gain: 0.55 });
    tone(c, t, { freq: 1650, dur: 0.022, type: "triangle", gain: 0.06 });
  }

  // a light switch: a sharp snap, then a softer return; on, the bulb gives a faint ping
  function toggle(isOn) {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    hiss(c, t, { dur: 0.02, type: "highpass", freq: 2400, gain: 0.5 });
    hiss(c, t + 0.045, { dur: 0.018, freq: 1400, q: 2, gain: 0.25 });
    if (isOn) tone(c, t + 0.06, { freq: 2350, dur: 0.25, gain: 0.025 });
    else tone(c, t + 0.05, { freq: 140, to: 90, dur: 0.12, gain: 0.08 });
  }

  // ice: each cube clinks when it lands and again, softer, when it bounces
  function ice(times) {
    const c = ac(); if (!c) return;
    const t0 = c.currentTime;
    times.forEach(([land, bounce]) => {
      const f = 2600 + Math.random() * 1800;
      [[land, 1], [bounce, 0.45]].forEach(([s, k]) => {
        const t = t0 + s;
        tone(c, t, { freq: f, dur: 0.16, type: "triangle", gain: 0.11 * k });
        tone(c, t, { freq: f * 2.76, dur: 0.07, gain: 0.04 * k });
        hiss(c, t, { dur: 0.03, type: "highpass", freq: 5500, gain: 0.12 * k });
      });
    });
  }

  // fire: a low roar of filtered noise under random crackles, swelling with the heat.
  // Returns a handle whose stop() fades it out early
  function fire(seconds = 3, peak = 1) {
    const c = ac(); if (!c) return { stop() {} };
    const t = c.currentTime;
    // a fire with no end (the kitchen timer) builds up over a few seconds, then holds
    const build = isFinite(seconds) ? seconds : 4;
    const bus = c.createGain();
    bus.gain.setValueAtTime(0.0001, t);
    bus.gain.linearRampToValueAtTime(0.5 * peak, t + Math.min(1.2, build * 0.4));
    bus.connect(master);
    const roar = c.createBufferSource();
    roar.buffer = noiseBuf; roar.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.setValueAtTime(220, t);
    lp.frequency.linearRampToValueAtTime(520 + 300 * peak, t + build);
    const rg = c.createGain(); rg.gain.value = 0.7;
    roar.connect(lp).connect(rg).connect(bus);
    roar.start(t);
    // crackles get busier as the fire takes hold
    let n = 0;
    const crackle = setInterval(() => {
      if (!ctx) return;
      const now = ctx.currentTime, busy = Math.min(1, (now - t) / Math.max(0.5, build * 0.6));
      const pops = Math.random() < 0.35 + busy * 0.5 ? 1 + Math.floor(Math.random() * 2 * busy) : 0;
      for (let i = 0; i < pops; i++) {
        hiss(c, now + Math.random() * 0.07, {
          dur: 0.008 + Math.random() * 0.025, freq: 1200 + Math.random() * 4000, q: 2.5,
          gain: 0.25 + Math.random() * 0.5 * peak, out: bus
        });
      }
      n++;
    }, 70);
    let stopped = false;
    const stop = (fade = 0.6) => {
      if (stopped) return;
      stopped = true;
      clearInterval(crackle);
      const now = c.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), now);
      bus.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      roar.stop(now + fade + 0.05);
    };
    if (isFinite(seconds)) setTimeout(() => stop(0.9), seconds * 1000);
    return { stop };
  }

  // a souvenir magnet tapped to pick its city: a small round pop
  function pop() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    tone(c, t, { freq: 420, to: 1100, dur: 0.075, gain: 0.32, attack: 0.004 });
    tone(c, t + 0.01, { freq: 1300, to: 1700, dur: 0.05, gain: 0.06 });
  }

  // a magnet snapping onto the fridge door
  function clack() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    hiss(c, t, { dur: 0.035, freq: 1800, q: 1.5, gain: 0.45 });
    tone(c, t, { freq: 320, to: 180, dur: 0.06, type: "triangle", gain: 0.12 });
  }

  // recorded sounds, all CC0 from Freesound: the diner chewing ("Munching Food" by Kodack,
  // freesound.org/s/256311), the fridge door coming unstuck ("refrigerator door open" by
  // Yoyodaman234, freesound.org/s/183531) and a cookbook page turning ("Book Turn Page 1"
  // by esperri, freesound.org/s/119126). Each loads after the first click; from and len
  // pick the part that plays, which fades out at the end
  const CLIPS = {
    chew: { url: "sounds/chew.mp3", from: 0.3, len: 2.8, gain: 1 },
    fridge: { url: "sounds/fridge-open.mp3", from: 0.03, len: 1.3, gain: 0.8 },
    page: { url: "sounds/page-turn.mp3", from: 0.12, len: 0.85, gain: 0.55 }
  };
  const bufs = {}, loading = {};
  function load(name) {
    if (bufs[name] || loading[name] || !ctx) return loading[name];
    loading[name] = fetch(CLIPS[name].url)
      .then(r => r.arrayBuffer())
      .then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
      .then(buf => { bufs[name] = buf; })
      .catch(() => { loading[name] = null; });
    return loading[name];
  }
  const loadAll = () => Object.keys(CLIPS).forEach(load);
  // play a clip; one not loaded yet plays as soon as it arrives, if that is soon enough
  function clip(name) {
    const c = ac(); if (!c) return;
    if (!bufs[name]) {
      const asked = Date.now();
      load(name)?.then(() => bufs[name] && Date.now() - asked < 600 && clip(name));
      return;
    }
    const { from, len, gain } = CLIPS[name];
    const t = c.currentTime + 0.02;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = bufs[name];
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.setValueAtTime(gain, t + len - Math.min(0.4, len / 3));
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    src.connect(g).connect(master);
    src.start(t, from, len);
  }
  const chomp = () => clip("chew");
  const fridge = () => clip("fridge");
  const page = () => clip("page");

  // the speaker button in the panel
  const btn = document.getElementById("sound");
  function sync() {
    if (!btn) return;
    btn.setAttribute("aria-pressed", on);
    btn.title = on ? "Sound on" : "Sound off";
  }
  btn?.addEventListener("click", () => {
    on = !on;
    try { localStorage.setItem("sound", on ? "on" : "off"); } catch (e) {}
    if (!on && ctx) ctx.suspend();
    sync();
    if (on) { toggle(true); loadAll(); }
  });
  sync();
  // the first click or key anywhere wakes the audio, so the next sound is ready to play
  const wake = () => { if (ac()) loadAll(); };
  addEventListener("pointerdown", wake, { once: true });
  addEventListener("keydown", wake, { once: true });

  return { tick, toggle, ice, fire, clack, pop, chomp, fridge, page };
})();
