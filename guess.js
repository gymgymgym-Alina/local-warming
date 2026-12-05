// The guess. Before the story starts, the reader commits to a number for their city,
// then sees the models' answer next to it, with the other 29 cities for context.

const GUESS_MAX = 10;
const GUESS_REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
let draft = null;   // { city, v } while the reader is still choosing

const fmt1 = d3.format(".1f");
const draftFor = c => (draft && draft.city === c.city ? draft.v : null);
const clampGuess = v => Math.round(Math.max(0, Math.min(GUESS_MAX, v)) * 10) / 10;

function initGuess() {
  document.getElementById("guess-go").onclick = () => {
    const c = focusCity();
    if (draftFor(c) != null) lockGuess(draftFor(c));
  };
  document.getElementById("guess-skip").onclick = () => lockGuess(null);
}

function lockGuess(v) {
  const c = focusCity();
  state.guesses.set(c.city, v);
  drawGuess(true);
  if (typeof refreshStory === "function") refreshStory();
  // the oven above was holding back the answer; now the dish cooks to 2100
  if (typeof playHero === "function") playHero();
}

function guessSentence(c, v) {
  const a = c.end;
  const hottest = D.cities[0];
  let s;
  if (v == null) {
    s = `The models say <b>+${fmt1(a)}°</b> for ${c.city}. Hold onto that number.`;
  } else if (Math.abs(a - v) < 0.5) {
    s = `Close. You guessed +${fmt1(v)}°, and the models say <b>+${fmt1(a)}°</b>.`;
  } else if (a > v) {
    const ratio = v > 0 ? a / v : Infinity;
    s = `You guessed +${fmt1(v)}°. The models say <b>+${fmt1(a)}°</b>, ` +
      (ratio >= 3 ? "more than three times your guess."
        : ratio >= 2 ? "more than double your guess."
          : `${fmt1(a - v)} degrees more than you expected.`);
  } else {
    s = `You guessed +${fmt1(v)}°. The models say <b>+${fmt1(a)}°</b>, ${fmt1(v - a)} degrees less. ` +
      (v <= hottest.end
        ? "Some cities will see your number, though. They are the grey ticks to the right."
        : `That is more than any city here, even ${hottest.city} at +${fmt1(hottest.end)}°.`);
  }
  return s + ` That is <b>${donenessOf(a)}</b>. Watch it cook.`;
}

function drawGuess(animate = false) {
  const c = focusCity();
  if (!c) return;
  const box = d3.select("#chart-guess");
  box.selectAll("*").remove();

  const done = state.guesses.has(c.city);
  const v = done ? state.guesses.get(c.city) : draftFor(c);

  const w = box.node().getBoundingClientRect().width || 600;
  const h = 132;
  const ty = 72;                         // centre of the track
  const x = d3.scaleLinear([0, GUESS_MAX], [16, w - 16]);
  const color = warmColor();
  const svg = box.append("svg").attr("viewBox", `0 0 ${w} ${h}`);

  // place a label over x without running off either edge
  const anchorAt = px => (px < 70 ? "start" : px > w - 70 ? "end" : "middle");
  const pin = (g, px, y, text, cls) => {
    g.append("line").attr("class", "note-line").attr("x1", px).attr("x2", px).attr("y1", y + 5).attr("y2", ty - 6);
    g.append("text").attr("class", `note halo ${cls || ""}`).attr("x", px).attr("y", y)
      .attr("text-anchor", anchorAt(px)).html(text);
  };

  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${ty + 12})`)
    // every degree when there is room, every other one on a narrow scale
    .call(d3.axisBottom(x).ticks(w < 380 ? GUESS_MAX / 2 : GUESS_MAX).tickFormat(d => `+${d}°`).tickSizeOuter(0));
  // the scale is a thermometer: a glass tube with its bulb at zero, filled when the answer comes in
  svg.append("rect").attr("class", "guess-track")
    .attr("x", x(0)).attr("y", ty - 6).attr("width", x(GUESS_MAX) - x(0)).attr("height", 12).attr("rx", 6);
  const bulb = svg.append("circle").attr("class", "guess-bulb").attr("cx", x(0)).attr("cy", ty).attr("r", 11);

  const actions = document.querySelector(".guess-actions");
  const result = document.getElementById("guess-result");
  actions.hidden = done;
  result.innerHTML = done ? guessSentence(c, v) : "";
  document.getElementById("guess-go").disabled = v == null;

  if (done) {
    const ms = animate && !GUESS_REDUCED ? 1400 : 0;
    const others = svg.append("g").attr("opacity", ms ? 0 : 1);
    others.selectAll("line").data(D.cities.filter(d => d.city !== c.city)).join("line")
      .attr("class", "guess-other")
      .attr("x1", d => x(d.end)).attr("x2", d => x(d.end)).attr("y1", ty - 10).attr("y2", ty + 10);
    others.append("text").attr("class", "split-label").attr("x", x(0)).attr("y", h - 4)
      .text("grey ticks: the other 29 cities");

    const bar = svg.append("rect").attr("x", x(0)).attr("y", ty - 4).attr("height", 8).attr("rx", 4)
      .attr("fill", color(c.end)).attr("width", 0);
    bulb.transition().duration(ms ? 300 : 0).attr("fill", color(c.end)).style("stroke", color(c.end));
    // the city's dish comes out where the mercury stops, browned to its doneness
    const dish = svg.append("text").attr("class", "guess-dish").attr("text-anchor", "middle")
      .attr("x", x(c.end)).attr("y", ty + 1).attr("dy", "0.35em")
      .style("--cook", cookOf(c.end).toFixed(3)).attr("opacity", 0)
      .text(dishOf(c.city)[0]);
    dish.transition().delay(ms * 0.9).duration(ms ? 300 : 0).attr("opacity", 1);
    const label = svg.append("g").attr("opacity", 0);
    pin(label, x(c.end), 42, `${c.city}: <tspan class="note-strong">+${fmt1(c.end)}°</tspan>`);

    bar.transition().duration(ms).ease(d3.easeCubicOut).attr("width", x(c.end) - x(0));
    label.transition().delay(ms * 0.85).duration(ms ? 300 : 0).attr("opacity", 1);
    others.transition().delay(ms).duration(ms ? 500 : 0).attr("opacity", 1);
  }

  // the reader's own marker
  const mark = svg.append("g").attr("class", "guess-mark");
  const drawMark = val => {
    mark.selectAll("*").remove();
    if (val == null) {
      if (!done) mark.append("text").attr("class", "split-label").attr("x", x(GUESS_MAX / 2)).attr("y", 30)
        .attr("text-anchor", "middle").text("click or drag along the scale");
      return;
    }
    pin(mark, x(val), 18, `your guess <tspan class="note-strong">+${fmt1(val)}°</tspan>`);
    mark.append("circle").attr("class", "guess-knob").attr("cx", x(val)).attr("cy", ty).attr("r", 9);
  };
  drawMark(v);

  if (done) return;

  // choosing: pointer drag anywhere on the chart, or arrow keys when it has focus
  const set = val => {
    draft = { city: c.city, v: clampGuess(val) };
    drawMark(draft.v);
    svg.attr("aria-valuenow", draft.v).attr("aria-valuetext", `plus ${fmt1(draft.v)} degrees`);
    document.getElementById("guess-go").disabled = false;
  };
  svg.attr("class", "guess-input").attr("tabindex", 0).attr("role", "slider")
    .attr("aria-label", `Your guess for ${c.city}, degrees of warming by 2100`)
    .attr("aria-valuemin", 0).attr("aria-valuemax", GUESS_MAX).attr("aria-valuenow", v ?? 0)
    .call(d3.drag()
      .container(svg.node())
      .subject(ev => ({ x: ev.x, y: ev.y }))
      .on("start drag", ev => set(x.invert(ev.x))))
    .on("keydown", ev => {
      const cur = draftFor(c) ?? 0;
      const step = ev.shiftKey ? 1 : 0.1;
      if (ev.key === "ArrowRight" || ev.key === "ArrowUp") set(cur + step);
      else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") set(cur - step);
      else if (ev.key === "Enter" && draftFor(c) != null) lockGuess(draftFor(c));
      else return;
      ev.preventDefault();
    });
}
