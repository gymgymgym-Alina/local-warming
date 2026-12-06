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
  // the window itself never scrolls, only the slide inside it. The browser can still shift
  // it when something near its edge takes focus (the guess buttons do), so put it back
  deckEl.addEventListener("scroll", () => { deckEl.scrollTop = 0; deckEl.scrollLeft = 0; });
  const display = document.querySelector(".oven-display");
  function alignHandle() {
    // each oven slide: the cabinet runs from the left wall to just short of the window's frame
    document.querySelectorAll(".slide-oven").forEach(sl => {
      const gl = sl.querySelector(".oven-glass");
      if (!gl || !gl.offsetWidth) return;
      const sr = sl.getBoundingClientRect();
      const split = gl.getBoundingClientRect().left - sr.left - 26;
      sl.style.setProperty("--split", `${Math.max(0, split).toFixed(0)}px`);
      // and the notes column slides sideways to sit centred on the cupboard door, however
      // wide the screen (the content is centred in the slide, the cabinet starts at the wall)
      const col = sl.querySelector(".story-cards, .guess-side, .stove");
      const door = sl.querySelector(".cupboard");
      if (!col || !door || innerWidth <= 900) { sl.style.setProperty("--col-shift", "0px"); return; }
      const prev = parseFloat(sl.style.getPropertyValue("--col-shift")) || 0;
      const c = col.getBoundingClientRect(), d = door.getBoundingClientRect();
      const shift = (d.left + d.width / 2) - (c.left - prev + c.width / 2);
      sl.style.setProperty("--col-shift", `${shift.toFixed(1)}px`);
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

  // the recipe books (glossary and notes): on a wide screen the text runs down the left page
  // and on to the right, and whatever does not fit goes on to the next spread. The reader
  // turns the page with the corner of the page, the arrow keys, the wheel or a swipe; only
  // once the last page is read do those move on to the next slide. On a phone the book is a
  // single long page that scrolls
  const books = new Map([...document.querySelectorAll(".book")].map(el => {
    const pages = el.querySelector(".pages");
    const folios = [...el.querySelectorAll(".folio")];
    const first = +folios[0].textContent;
    const flip = document.createElement("i");
    flip.className = "flip"; flip.setAttribute("aria-hidden", "true");
    const mk = (cls, text, aria) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = `page-turn ${cls}`; b.innerHTML = text;
      b.setAttribute("aria-label", aria);
      el.append(b);
      return b;
    };
    el.append(flip);
    const back = mk("back", "<span>&lsaquo; back a page</span>", "Turn back a page");
    const fwd = mk("fwd", "<span>turn the page &rsaquo;</span>", "Turn the page");
    let at = 0, busy = false;

    const paged = () => getComputedStyle(pages).columnCount === "2";
    const geom = () => {
      const cs = getComputedStyle(pages);
      const pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight);
      const step = pages.clientWidth - pl - pr + parseFloat(cs.columnGap);
      return { step, n: Math.max(1, Math.ceil((pages.scrollWidth - pl - 2) / step)) };
    };
    function sync() {
      if (!paged()) { at = 0; pages.scrollLeft = 0; back.hidden = fwd.hidden = true; folios.forEach((f, k) => f.textContent = first + k); return; }
      const { step, n } = geom();
      at = Math.max(0, Math.min(n - 1, at));
      pages.scrollLeft = at * step;
      back.hidden = at === 0;
      fwd.hidden = at === n - 1;
      folios.forEach((f, k) => f.textContent = first + 2 * at + k);
    }
    // a page turned over: it lifts off one side, crosses the spine and lands on the other,
    // and the new spread shows once the page stands on its edge
    function turn(d) {
      if (!paged() || busy) return busy;
      const { n } = geom();
      if (at + d < 0 || at + d > n - 1) return false;
      busy = true;
      if (typeof sfx !== "undefined") sfx.page();
      flip.className = `flip ${d > 0 ? "fwd" : "bwd"}`;
      setTimeout(() => { at += d; sync(); }, 260);
      setTimeout(() => { flip.className = "flip"; busy = false; }, 560);
      return true;
    }
    back.onclick = () => turn(-1);
    fwd.onclick = () => turn(1);
    // tabbing to a word on a later page brings that page round
    pages.addEventListener("scroll", () => {
      if (!paged() || busy) return;
      const { step } = geom(), k = Math.round(pages.scrollLeft / step);
      if (Math.abs(pages.scrollLeft - k * step) > 1 || k !== at) { at = k; sync(); }
    });
    addEventListener("resize", () => requestAnimationFrame(sync));
    document.fonts?.ready.then(sync);
    return [el.closest(".slide"), {
      turn, sync,
      open(end) { at = end ? Infinity : 0; sync(); }
    }];
  }));
  // move on: a book turns its page first, anything else changes slide
  const go = d => books.get(entries[cur]?.el)?.turn(d) || (d > 0 ? next() : prev());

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
      books.get(e.el)?.open(before && slides.indexOf(before.el) > slides.indexOf(e.el));
      document.body.dataset.slide = e.el.id;
      // which room the reader is in: the corner switch and the lamp follow it
      const cl = e.el.classList;
      document.body.dataset.room = cl.contains("slide-cover") || cl.contains("slide-fridge") ? "fridge"
        : cl.contains("slide-oven") ? "oven" : cl.contains("slide-table") ? "table" : "";
      if (typeof syncBulb === "function") syncBulb();
      // the fridge door opens onto the ingredients
      if (e.el.id === "ingredients" && before && typeof sfx !== "undefined") sfx.fridge();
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
    let dir = 0;
    if (e.key === "ArrowRight" || e.key === "PageDown") dir = 1;
    else if (e.key === "ArrowLeft" || e.key === "PageUp") dir = -1;
    else if ((e.key === " " || e.key === "ArrowDown") && !e.shiftKey && atBottom(el)) dir = 1;
    else if ((e.key === "ArrowUp" || (e.key === " " && e.shiftKey)) && atTop(el)) dir = -1;
    else if (e.key === "Home") { show(0); e.preventDefault(); return; }
    else if (e.key === "End") { show(entries.length - 1); e.preventDefault(); return; }
    if (!dir) return;
    e.preventDefault();
    go(dir);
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
    go(sum > 0 ? 1 : -1);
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
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
  }, { passive: true });

  // a link like page.html#6 opens on that slide, which helps when presenting
  const start = Math.max(1, parseInt(location.hash.slice(1), 10) || 1) - 1;
  show(start);
  // and typing a new #number into the address bar jumps there without a reload
  addEventListener("hashchange", () => {
    const n = parseInt(location.hash.slice(1), 10);
    if (n >= 1) show(n - 1);
  });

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
