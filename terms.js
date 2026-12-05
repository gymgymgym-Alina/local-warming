// Dotted-underlined terms. Hover, focus or tap one and its definition from the glossary
// at the bottom of the page appears next to the word, so the reader never has to leave
// the sentence. Delegated on the document, so terms the story writes in later work too.

(() => {
  const pop = document.createElement("div");
  pop.className = "term-pop";
  pop.setAttribute("role", "tooltip");
  document.body.append(pop);

  let current = null;   // the term the popover belongs to
  let pinned = false;   // opened by a tap or click, stays until dismissed

  const termOf = el => el?.closest?.(".term");

  function place(el) {
    const r = el.getClientRects()[0] || el.getBoundingClientRect();   // first line if it wraps
    const pw = pop.offsetWidth, ph = pop.offsetHeight, gap = 8, edge = 12;
    const left = Math.max(edge, Math.min(r.left, innerWidth - pw - edge));
    const below = r.bottom + gap + ph < innerHeight - edge;
    pop.style.left = `${left}px`;
    pop.style.top = `${below ? r.bottom + gap : r.top - gap - ph}px`;
  }

  function show(el, pin = false) {
    const k = el.dataset.term;
    const dt = document.getElementById(`term-${k}`);
    const dd = document.getElementById(`def-${k}`);
    if (!dd) return;
    if (current && current !== el) current.setAttribute("aria-expanded", "false");
    pop.innerHTML = `<span class="term-pop-name">${dt.textContent}</span>${dd.innerHTML}`;
    current = el;
    pinned = pin;
    el.setAttribute("aria-expanded", "true");
    pop.classList.add("on");
    place(el);
  }

  function hide() {
    if (current) current.setAttribute("aria-expanded", "false");
    current = null;
    pinned = false;
    pop.classList.remove("on");
  }

  // every term is a keyboard stop whose definition is read out from the glossary
  const prep = el => {
    if (el.hasAttribute("tabindex")) return;
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-expanded", "false");
    el.setAttribute("aria-describedby", `def-${el.dataset.term}`);
  };
  const prepAll = () => document.querySelectorAll(".term").forEach(prep);
  prepAll();
  // the story rewrites its step copy when the city changes, bringing new terms with it
  const steps = document.querySelector(".story-cards");
  if (steps) new MutationObserver(prepAll).observe(steps, { childList: true, subtree: true });

  document.addEventListener("pointerover", e => {
    const el = termOf(e.target);
    if (el && e.pointerType === "mouse" && !pinned) show(el);
  });
  document.addEventListener("pointerout", e => {
    const el = termOf(e.target);
    if (el && el === current && !pinned && !el.contains(e.relatedTarget)) hide();
  });
  document.addEventListener("click", e => {
    const el = termOf(e.target);
    if (!el) { if (current) hide(); return; }
    if (el === current && pinned) hide(); else show(el, true);
  });
  document.addEventListener("focusin", e => {
    const el = termOf(e.target);
    if (el && el !== current) show(el);
  });
  document.addEventListener("focusout", e => {
    if (termOf(e.target) === current && !pinned) hide();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && current) { current.focus?.(); hide(); return; }
    const el = termOf(e.target);
    if (el && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (el === current && pinned) hide(); else show(el, true);
    }
  });
  // slides scroll inside themselves, so listen in the capture phase to catch every scroller
  addEventListener("scroll", () => { if (current) place(current); }, { passive: true, capture: true });
  addEventListener("resize", () => { if (current) place(current); });
})();
