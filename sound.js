// Kitchen sounds. Most are made on the spot with the Web Audio API: the knob's click, the
// oven light and the table lamp switching, ice clinking out of the dispenser, fire roaring
// as a dish cooks, a magnet snapping onto the fridge, a cookbook's page turning. The diner's
// chewing is a recording (sounds/chew.mp3). A speaker button in the panel mutes it all, and the page remembers.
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
    const bus = c.createGain();
    bus.gain.setValueAtTime(0.0001, t);
    bus.gain.linearRampToValueAtTime(0.5 * peak, t + Math.min(1.2, seconds * 0.4));
    bus.connect(master);
    const roar = c.createBufferSource();
    roar.buffer = noiseBuf; roar.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.setValueAtTime(220, t);
    lp.frequency.linearRampToValueAtTime(520 + 300 * peak, t + seconds);
    const rg = c.createGain(); rg.gain.value = 0.7;
    roar.connect(lp).connect(rg).connect(bus);
    roar.start(t);
    // crackles get busier as the fire takes hold
    let n = 0;
    const crackle = setInterval(() => {
      if (!ctx) return;
      const now = ctx.currentTime, busy = Math.min(1, (now - t) / Math.max(0.5, seconds * 0.6));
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

  // a magnet snapping onto the fridge door
  function clack() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    hiss(c, t, { dur: 0.035, freq: 1800, q: 1.5, gain: 0.45 });
    tone(c, t, { freq: 320, to: 180, dur: 0.06, type: "triangle", gain: 0.12 });
  }

  // a cookbook page turning: a papery swish that rises as the page lifts, and a soft flap as
  // it lands on the other side
  function page() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter();
    f.type = "bandpass"; f.Q.value = 0.8;
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(3800, t + 0.22);
    f.frequency.exponentialRampToValueAtTime(1600, t + 0.42);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.12);
    g.gain.linearRampToValueAtTime(0.1, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 1.2);
    src.stop(t + 0.52);
    hiss(c, t + 0.46, { dur: 0.06, type: "lowpass", freq: 700, gain: 0.22 });
  }

  // the diner chewing: a real recording, "Munching Food" by Kodack on Freesound
  // (freesound.org/s/256311, CC0). It loads after the first click and plays its busiest
  // three seconds, fading out at the end
  const CHEW = { url: "sounds/chew.mp3", from: 0.3, len: 2.8 };
  let chewBuf = null, chewLoading = null;
  function loadChew() {
    if (chewBuf || chewLoading || !ctx) return chewLoading;
    chewLoading = fetch(CHEW.url)
      .then(r => r.arrayBuffer())
      .then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
      .then(buf => { chewBuf = buf; })
      .catch(() => { chewLoading = null; });
    return chewLoading;
  }
  function chomp() {
    const c = ac(); if (!c) return;
    if (!chewBuf) { loadChew()?.then(() => chewBuf && chomp()); return; }
    const t = c.currentTime + 0.05;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = chewBuf;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(1, t + 0.03);
    g.gain.setValueAtTime(1, t + CHEW.len - 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + CHEW.len);
    src.connect(g).connect(master);
    src.start(t, CHEW.from, CHEW.len);
  }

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
    if (on) { toggle(true); loadChew(); }
  });
  sync();
  // the first click or key anywhere wakes the audio, so the next sound is ready to play
  const wake = () => { if (ac()) loadChew(); };
  addEventListener("pointerdown", wake, { once: true });
  addEventListener("keydown", wake, { once: true });

  return { tick, toggle, ice, fire, clack, chomp, page };
})();
