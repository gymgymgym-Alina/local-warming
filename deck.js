// The recipe deck, built like an oven. One slide at a time, moved by the oven knob (click
// it, or drag it round like a dial), the arrow buttons beside it, the arrow keys, a sideways
// swipe, or the mouse wheel once a slide has nothing left to scroll. A heating element along
// the bottom of the oven window glows further along as the reader gets through it.
// The story slide holds seven steps that share one stage, so moving between them changes
// the card and replays the stage instead of changing slide.

const deck = (() => {
  const slides = [...document.querySelectorAll(".slide")];
  const entries = slides.flatMap(el => {
    const n = +el.dataset.steps || 0;
    return n ? d3.range(n).map(step => ({ el, step })) : [{ el, step: null }];
  });
  const steps = [...document.querySelectorAll("#story .step")];
  const prevBtn = document.getElementById("deck-prev");
  const nextBtn = document.getElementById("deck-next");
  const label = document.getElementById("deck-label");
  const count = document.getElementById("deck-count");
  const fill = document.getElementById("deck-fill");
  const dial = document.getElementById("dial");
  const N = entries.length;

  // the knob sweeps 270 degrees, one notch per slide, like an oven's temperature dial
  const SWEEP = 135;
  const angleOf = i => -SWEEP + (2 * SWEEP * i) / (N - 1);
  d3.select(dial).select(".dial-ticks").selectAll("line").data(d3.range(N)).join("line")
    .attr("class", "dial-tick")
    .attr("transform", i => `rotate(${angleOf(i)})`)
    .attr("x1", 0).attr("x2", 0)
    .attr("y1", i => (i === 0 || i === N - 1 ? -49 : -47)).attr("y2", -42);
  const ticks = dial.querySelectorAll(".dial-tick");

  let cur = -1;
  let ready = false;   // the story stage exists only once the data has loaded

  const labelOf = e => (e.step != null ? steps[e.step].dataset.label : e.el.dataset.label);

  // the door handle sits centred over the slide's oven window, as wide as most of the door.
  // The slide may still be gliding in, so measure the window against its own slide and
  // place that where the slide comes to rest, in the deck
  const handle = document.querySelector(".oven-handle");
  const deckEl = document.getElementById("deck");
  const display = document.querySelector(".oven-display");
  function alignHandle() {
    // each oven slide: the cabinet runs from the left wall to just short of the window's frame
    document.querySelectorAll(".slide-oven").forEach(sl => {
      const gl = sl.querySelector(".oven-glass");
      if (!gl || !gl.offsetWidth) return;
      const split = gl.getBoundingClientRect().left - sl.getBoundingClientRect().left - 26;
      sl.style.setProperty("--split", `${Math.max(0, split).toFixed(0)}px`);
    });
    const slide = entries[cur]?.el;
    const glass = slide?.querySelector(".oven-glass");
    let cx = innerWidth / 2, w = Math.min(innerWidth * 0.56, 640);
    if (glass && glass.offsetWidth) {
      const g = glass.getBoundingClientRect(), s = slide.getBoundingClientRect(), d = deckEl.getBoundingClientRect();
      cx = g.left - s.left + d.left + g.width / 2;
      w = Math.max(140, g.width * 0.86);
    }
    handle.style.setProperty("--hx", `${cx.toFixed(1)}px`);
    handle.style.setProperty("--hw", `${w.toFixed(1)}px`);

    // on a desktop the clock display sits over the oven, between the knob and the city picker
    if (innerWidth > 900) {
      const lo = document.querySelector(".dial-wrap").getBoundingClientRect().right + 18;
      const hi = document.querySelector(".bar-pick").getBoundingClientRect().left - 18;
      const c = Math.max(lo + 100, Math.min(hi - 100, cx));
      display.style.setProperty("--dx", `${c.toFixed(1)}px`);
      display.style.setProperty("--dw", `${Math.min(480, 2 * Math.min(c - lo, hi - c)).toFixed(1)}px`);
    }
  }
  addEventListener("resize", () => requestAnimationFrame(alignHandle));

  function show(i) {
    i = Math.max(0, Math.min(entries.length - 1, i));
    if (i === cur) return;
    const e = entries[i], before = entries[cur];

    if (!before || before.el !== e.el) {
      const at = slides.indexOf(e.el);
      slides.forEach((s, k) => {
        const on = s === e.el;
        s.classList.toggle("is-current", on);
        s.classList.toggle("is-before", k < at);
        s.inert = !on;
      });
      e.el.scrollTop = 0;
      document.body.dataset.slide = e.el.id;
      // which room the reader is in: the corner switch and the lamp follow it
      const cl = e.el.classList;
      document.body.dataset.room = cl.contains("slide-cover") || cl.contains("slide-fridge") ? "fridge"
        : cl.contains("slide-oven") ? "oven" : cl.contains("slide-table") ? "table" : "";
      if (typeof syncBulb === "function") syncBulb();
      hideTip();
      // the timer keeps running only while its kitchen is on screen
      if (e.el.id !== "kitchen" && typeof stopPlay === "function") stopPlay();
    }

    if (e.step != null) {
      steps.forEach((s, k) => s.classList.toggle("is-active", k === e.step));
      if (ready) goTo(e.step);
    }

    // every move of the deck is a notch of the knob
    if (cur !== -1 && typeof sfx !== "undefined") sfx.tick();
    cur = i;
    const pad = n => String(n).padStart(2, "0");
    label.textContent = labelOf(e);
    count.textContent = `${pad(i + 1)}/${pad(N)}`;
    const k = i / (N - 1);
    fill.style.width = `${k * 100}%`;
    document.documentElement.style.setProperty("--progress", k.toFixed(3));
    dial.style.setProperty("--angle", `${angleOf(i)}deg`);
    dial.setAttribute("aria-valuenow", i + 1);
    dial.setAttribute("aria-valuetext", `${i + 1} of ${N}: ${labelOf(e)}`);
    ticks.forEach((t, j) => t.classList.toggle("is-on", j <= i));
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === N - 1;
    history.replaceState(null, "", i ? `#${i + 1}` : location.pathname + location.search);
    alignHandle();
  }

  const next = () => show(cur + 1);
  const prev = () => show(cur - 1);

  // the knob: a click turns it one notch, a drag turns it to wherever the pointer points,
  // and the arrow keys work on it as on any slider
  let turn = null;
  dial.addEventListener("pointerdown", e => {
    dial.setPointerCapture(e.pointerId);
    turn = { x: e.clientX, y: e.clientY, moved: false };
  });
  dial.addEventListener("pointermove", e => {
    if (!turn) return;
    if (!turn.moved && Math.hypot(e.clientX - turn.x, e.clientY - turn.y) < 6) return;
    turn.moved = true;
    dial.classList.add("is-turning");
    const r = dial.getBoundingClientRect();
    const a = Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI;
    if (Math.abs(a) > SWEEP + 15) return;   // the dead zone at the bottom of the dial
    show(Math.round(((Math.max(-SWEEP, Math.min(SWEEP, a)) + SWEEP) / (2 * SWEEP)) * (N - 1)));
  });
  const release = e => {
    if (turn && !turn.moved && e.type === "pointerup") e.shiftKey ? prev() : next();
    turn = null;
    dial.classList.remove("is-turning");
  };
  dial.addEventListener("pointerup", release);
  dial.addEventListener("pointercancel", release);
  dial.addEventListener("keydown", e => {
    // down is forward, as everywhere else in the deck: the slides move up and down
    const go = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, " ": 1, Enter: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (e.key === "Home") show(0);
    else if (e.key === "End") show(N - 1);
    else if (go) go > 0 ? next() : prev();
    else return;
    e.preventDefault();
  });

  prevBtn.onclick = prev;
  nextBtn.onclick = next;
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-go]");
    if (!b) return;
    b.dataset.go === "next" ? next() : show(+b.dataset.go);
  });

  // keys that belong to a control (the year slider, the guess, a menu) stay with it
  const ownsKeys = t => t.closest?.("input, select, textarea, [role=slider]");
  const scroller = () => entries[cur].el;
  const atBottom = el => el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
  const atTop = el => el.scrollTop <= 1;

  addEventListener("keydown", e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || ownsKeys(e.target)) return;
    const el = scroller();
    let go = 0;
    if (e.key === "ArrowRight" || e.key === "PageDown") go = 1;
    else if (e.key === "ArrowLeft" || e.key === "PageUp") go = -1;
    else if ((e.key === " " || e.key === "ArrowDown") && !e.shiftKey && atBottom(el)) go = 1;
    else if ((e.key === "ArrowUp" || (e.key === " " && e.shiftKey)) && atTop(el)) go = -1;
    else if (e.key === "Home") { show(0); e.preventDefault(); return; }
    else if (e.key === "End") { show(entries.length - 1); e.preventDefault(); return; }
    if (!go) return;
    e.preventDefault();
    go > 0 ? next() : prev();
  });

  // a wheel turns the page only once the slide itself cannot scroll further, and a
  // trackpad's long glide counts as one turn: the lock lasts until the wheel goes quiet
  let lockUntil = 0, sum = 0;
  addEventListener("wheel", e => {
    if (e.target.closest?.("#chart-map")) return;   // the map zooms with the wheel
    const el = scroller(), now = Date.now();
    const onDial = !!e.target.closest?.(".dial-wrap");
    if (now < lockUntil) { lockUntil = now + 220; return; }
    if (!onDial && ((e.deltaY > 0 && !atBottom(el)) || (e.deltaY < 0 && !atTop(el)))) { sum = 0; return; }
    sum += e.deltaY;
    if (Math.abs(sum) < 40) return;
    sum > 0 ? next() : prev();
    sum = 0;
    lockUntil = now + 700;
  }, { passive: true });

  // a clear sideways swipe on a phone; drags on the guess and the slider are left alone
  let sx = null, sy = 0;
  addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || ownsKeys(e.target) || e.target.closest(".guess-input, #chart-map, .dial, .souvenir")) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  addEventListener("touchend", e => {
    if (sx == null) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(dy)) dx < 0 ? next() : prev();
  }, { passive: true });

  // a link like page.html#6 opens on that slide, which helps when presenting
  const start = Math.max(1, parseInt(location.hash.slice(1), 10) || 1) - 1;
  show(start);

  return {
    // called once the data and the story stage exist
    ready() {
      ready = true;
      const e = entries[cur];
      if (e.step != null) goTo(e.step);
      requestAnimationFrame(alignHandle);
      document.fonts?.ready.then(alignHandle);
    },
    show, next, prev
  };
})();
