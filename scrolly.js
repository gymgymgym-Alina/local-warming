// The story: seven recipe steps around one stage, moved by the deck (deck.js calls goTo).
// It follows whichever city the reader picked (state.city), so the copy and the stage are
// rebuilt whenever that changes.

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
let S = null, curStep = -1, yearTimer = null, heroTimer = null;
// the fire sounds under the guess oven and under step 2 of the story
let heroFire = null, stageFire = null;

const isFocus = c => c.city === state.city;
const ordinal = n => n + ({ 1: "st", 2: "nd", 3: "rd" }[(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || "th");

function buildStage() {
  const box = d3.select("#stage");
  box.selectAll("*").remove();
  const w = box.node().getBoundingClientRect().width || 640;
  // the deck's top bar and nav take about 120px; on a phone the card sits under the stage
  const h = innerWidth <= 900
    ? Math.max(400, Math.round(innerHeight * 0.5))
    : Math.max(400, Math.min(560, Math.round(innerHeight - 205)));   // room for the oven window's frame
  const svg = box.append("svg").attr("viewBox", `0 0 ${w} ${h}`);

  const land = { type: "FeatureCollection", features: D.world.features };
  const proj = d3.geoNaturalEarth1().fitExtent([[10, 46], [w - 10, h - 24]], land);

  // wide stages put each city's dish beside its name, which needs a little more room
  const withDish = w >= 520;
  const pad = { t: 44, r: 92, b: 50, l: withDish ? 124 : 104 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const max = d3.max(D.cities, c => c.end);
  // the axis reaches the hottest single model, so step 6's bars fit without a rescale
  const x = d3.scaleLinear().domain([0, d3.max(D.cities, c => c.mhi)]).nice().range([0, iw]);
  const yb = d3.scaleBand(D.cities.map(c => c.city), [0, ih]).padding(0.3);
  const color = warmColor();

  const gLand = svg.append("g").attr("class", "stage-land");
  gLand.selectAll("path").data(land.features).join("path")
    .attr("class", "land").attr("d", d3.geoPath(proj));

  const gAxis = svg.append("g").attr("class", "stage-axis").attr("opacity", 0)
    .attr("transform", `translate(${pad.l},${pad.t})`);
  // doneness bands behind the ranked dots, named under the axis where there is room
  const binEdges = [0, ...WARM_BINS, Infinity].map(v => Math.min(v, x.domain()[1]));
  const bands = d3.pairs(binEdges).map(([a, b], i) => ({ a, b, i })).filter(d => d.b > d.a);
  gAxis.append("g").selectAll("rect").data(bands).join("rect")
    .attr("class", "done-band")
    .attr("x", d => x(d.a)).attr("width", d => x(d.b) - x(d.a))
    .attr("y", -4).attr("height", ih + 4)
    .attr("fill", d => color(d.a)).attr("opacity", d => d.i % 2 ? 0.1 : 0.05);
  if (x(2) - x(0) >= 70)
    gAxis.append("g").selectAll("text").data(bands).join("text")
      .attr("class", "done-label").attr("text-anchor", "middle")
      .attr("x", d => x((d.a + d.b) / 2)).attr("y", ih + 42)
      .text(d => DONENESS[d.i]);
  gAxis.append("g").attr("class", "axis").attr("transform", `translate(0,${ih})`)
    // a phone's axis is short: every other number, so they do not run together
    .call(d3.axisBottom(x).ticks(iw < 320 ? 3 : 5).tickFormat(v => (v ? `+${v}°` : "0°")))
    .call(a => a.select(".domain").remove());
  // what the numbers mean, under the city names where the axis row has room
  gAxis.append("text").attr("class", "axis-title").attr("text-anchor", "end")
    .attr("x", -12).attr("y", ih + 4).attr("dy", "0.9em")
    .selectAll("tspan").data(["°C warmer than", "1981 to 2010 →"]).join("tspan")
    .attr("x", -12).attr("dy", (d, i) => (i ? "1.15em" : "0.9em")).text(d => d);
  // the axis is a meat thermometer: a tube colored by doneness, its bulb at zero
  const probe = gAxis.append("g").attr("class", "probe").attr("transform", `translate(0,${ih})`);
  probe.append("rect").attr("class", "probe-tube").attr("x", -6).attr("y", -4)
    .attr("width", x.range()[1] + 10).attr("height", 8).attr("rx", 4);
  probe.selectAll("rect.probe-fill").data(bands).join("rect").attr("class", "probe-fill")
    .attr("x", d => x(d.a)).attr("width", d => x(d.b) - x(d.a)).attr("y", -2).attr("height", 4)
    .attr("fill", d => color(d.a));
  probe.append("circle").attr("class", "probe-bulb").attr("cx", -6).attr("r", 7).attr("fill", color(0));

  const gArc = svg.append("g").attr("opacity", 0);
  // the reader's dish rides on their city's dot while it heats (steps 0 to 2)
  const fp = proj([focusCity().lon, focusCity().lat]);
  const dish = svg.append("text").attr("class", "stage-dish").attr("text-anchor", "middle")
    .attr("x", fp[0]).attr("y", fp[1] - 14).attr("opacity", 0)
    .style("font-size", w < 520 ? "22px" : null)
    .text(dishOf(state.city)[0]);
  const ring = gArc.append("circle").attr("class", "pulse-ring").attr("r", 14);
  const arc = gArc.append("path").attr("class", "twin-arc").attr("stroke", css("--ramp-3"));
  const twinDot = gArc.append("circle").attr("class", "twin-dot").attr("r", 7)
    .attr("fill", css("--series-1"));
  const twinText = gArc.append("text").attr("class", "twin-label halo")
    .attr("text-anchor", "middle").attr("fill", css("--series-1"));

  // step 4 notes: the 30-city average, the two extremes, how far apart they are,
  // and the reader's guess on their own city's row
  const byName = n => D.cities.find(c => c.city === n);
  const hot = byName("Tehran"), cold = byName("Cape Town");
  const meanEnd = d3.mean(D.cities, c => c.end);
  const rowY = c => yb(c.city) + yb.bandwidth() / 2;
  const gNote4 = svg.append("g").attr("opacity", 0)
    .attr("transform", `translate(${pad.l},${pad.t})`);
  gNote4.append("line").attr("class", "split-line")
    .attr("x1", x(meanEnd)).attr("x2", x(meanEnd)).attr("y1", -4).attr("y2", ih);
  gNote4.append("text").attr("class", "note halo").attr("text-anchor", "middle")
    .attr("x", x(meanEnd)).attr("y", -9)
    .text(`30-city average +${meanEnd.toFixed(1)}°`);
  for (const c of [hot, cold])
    gNote4.append("text").attr("class", "note note-strong halo")
      .attr("x", x(c.end) + 11).attr("y", rowY(c)).attr("dy", "0.33em")
      .text(`+${c.end.toFixed(1)}°`);
  // on a phone the chart is too narrow for this note to clear the dots
  if (iw > 300) noteText(gNote4, iw, rowY(D.cities.at(-4)), [
    `${(hot.end / cold.end).toFixed(1)}× apart,`,
    "inside one average"
  ], "end");

  const f = focusCity();
  const guess = state.guesses.get(f.city);
  if (guess != null) {
    const gx = x(Math.min(guess, x.domain()[1])), gy = rowY(f), half = yb.bandwidth() / 2 + 3;
    const left = guess < f.end;
    gNote4.append("line").attr("class", "guess-tick")
      .attr("x1", gx).attr("x2", gx).attr("y1", gy - half).attr("y2", gy + half);
    gNote4.append("text").attr("class", "note halo").attr("dy", "0.33em")
      .attr("x", left ? gx - 6 : gx + 6).attr("y", gy).attr("text-anchor", left ? "end" : "start")
      .text(guess > x.domain()[1] ? "your guess →" : "your guess");
  }

  const gLink = svg.append("g").attr("opacity", 0);

  // step 5 notes: what the low pathway saves the two cities named in the text
  const gNote5 = svg.append("g").attr("opacity", 0)
    .attr("transform", `translate(${pad.l},${pad.t})`);
  for (const c of ["Riyadh", "Cape Town"].map(byName)) {
    gNote5.append("line").attr("class", "gap-line")
      .attr("x1", x(c.low)).attr("x2", x(c.end)).attr("y1", rowY(c)).attr("y2", rowY(c));
    gNote5.append("text").attr("class", "note halo")
      .attr("x", x(c.end) + 11).attr("y", rowY(c)).attr("dy", "0.33em")
      .html(`avoids <tspan class="note-strong">${(c.end - c.low).toFixed(1)}°</tspan>`);
  }

  // step 6 notes: what the bars are, and the cities where the models agree least and most
  const gNote6 = svg.append("g").attr("opacity", 0)
    .attr("transform", `translate(${pad.l},${pad.t})`);
  // a second line under the stage title says how to read the marks
  gNote6.append("text").attr("class", "stage-title")
    .attr("x", 10 - pad.l).attr("y", -4).text("Bar: range across the four models. Dot: their average.");
  const bySpread = [...D.cities].sort((a, b) => d3.descending(a.mhi - a.mlo, b.mhi - b.mlo));
  for (const c of [bySpread[0], bySpread.at(-1)])
    gNote6.append("text").attr("class", "note halo")
      .attr("x", x(c.mhi) + 8).attr("y", rowY(c)).attr("dy", "0.33em")
      .html(`<tspan class="note-strong">${(c.mhi - c.mlo).toFixed(1)}°</tspan> apart`);

  const gLow = svg.append("g").attr("opacity", 0);
  const gRange = svg.append("g").attr("opacity", 0);
  const ranges = gRange.selectAll("line.model-range").data(D.cities, c => c.city).join("line")
    .attr("class", "model-range");
  const ticks = gRange.selectAll("line.model-tick")
    .data(D.cities.flatMap(c => c.models.map(v => ({ c, v }))))
    .join("line").attr("class", "model-tick");
  const gDots = svg.append("g");
  const gNames = svg.append("g").attr("opacity", 0);

  const pos = {
    map: c => proj([c.lon, c.lat]),
    rank: c => [pad.l + x(c.end), pad.t + yb(c.city) + yb.bandwidth() / 2]
  };
  const lowX = c => pad.l + x(c.low);

  const cool = css("--series-1");
  svg.append("defs").append("marker").attr("id", "cool-arrow")
    .attr("viewBox", "0 0 8 8").attr("refX", 7).attr("refY", 4)
    .attr("markerWidth", 6).attr("markerHeight", 6).attr("orient", "auto")
    .append("path").attr("d", "M0,0L8,4L0,8Z").attr("fill", cool);
  const links = gLink.selectAll("line").data(D.cities, c => c.city).join("line")
    .attr("stroke", d3.interpolateRgb(css("--grid"), cool)(0.45)).attr("stroke-width", 2).attr("stroke-linecap", "round");
  const lows = gLow.selectAll("circle").data(D.cities, c => c.city).join("circle")
    .attr("r", 5).attr("fill", css("--series-1"))
    .attr("stroke", css("--surface")).attr("stroke-width", 1.5);

  const dots = gDots.selectAll("circle").data(D.cities, c => c.city).join("circle")
    .attr("class", c => "city" + (isFocus(c) ? " is-selected" : ""))
    .attr("cx", c => pos.map(c)[0]).attr("cy", c => pos.map(c)[1])
    .attr("r", 6).attr("fill", c => color(c.end)).attr("opacity", 0)
    .on("mousemove", (ev, c) => showTip(ev,
      `<b>${c.city}</b>, ${c.country}<br>warming <b>${c.end.toFixed(1)}°</b> by 2100, ${donenessOf(c.end)}` +
      `<br>models: ${c.mlo.toFixed(1)}° to ${c.mhi.toFixed(1)}°`))
    .on("mouseleave", hideTip);

  const names = gNames.selectAll("text").data(D.cities, c => c.city).join("text")
    .attr("class", c => "mark-label" + (isFocus(c) ? " is-focus" : ""))
    .attr("text-anchor", "end").attr("dy", "0.33em")
    .attr("x", pad.l - 10).attr("y", c => pad.t + yb(c.city) + yb.bandwidth() / 2)
    .style("font-size", yb.step() < 13 ? "10.5px" : null)
    .text(c => withDish ? `${c.city} ${dishOf(c.city)[0]}` : c.city);

  // high enough that step 4's "30-city average" note fits underneath it
  const title = svg.append("text").attr("class", "stage-title").attr("x", 10).attr("y", 18);
  // on a narrow stage the readout drops under the title instead of sharing its line
  const narrow = w < 520;
  const bigYear = svg.append("text").attr("class", "stage-year")
    .attr("x", w - 10).attr("y", narrow ? 48 : 34).attr("text-anchor", "end").attr("opacity", 0)
    .style("font-size", narrow ? "20px" : null);

  S = { svg, w, h, proj, color, x, yb, pad, pos, lowX, max, dish,
        gLand, gAxis, gArc, ring, arc, twinDot, twinText, gLink, gLow, gRange, gDots, gNames,
        gNote4, gNote5, gNote6, links, lows, ranges, ticks, dots, names, title, bigYear };
}

function dur(ms) { return REDUCED ? 0 : ms; }

// steps 1 and 2 can be reached straight from the ranked chart (a long scroll, or a new
// city), so they put the whole stage back on the map rather than assume step 0 ran first
function mapOnlyFocus() {
  S.gLand.transition().duration(dur(400)).attr("opacity", 1);
  for (const g of [S.gAxis, S.gNames, S.gLink, S.gLow])
    g.transition().duration(dur(300)).attr("opacity", 0);
  S.dots.transition().duration(dur(600))
    .attr("cx", c => S.pos.map(c)[0]).attr("cy", c => S.pos.map(c)[1])
    .attr("r", c => isFocus(c) ? 10 : 6)
    .attr("opacity", c => isFocus(c) ? 1 : 0);
}

const STEPS = [
  {   // 0  one city
    title: () => `${state.city}, average temperature today`,
    enter() {
      S.gLand.transition().duration(dur(400)).attr("opacity", 1);
      S.gAxis.transition().duration(dur(400)).attr("opacity", 0);
      S.gArc.transition().duration(dur(400)).attr("opacity", 0);
      S.gLink.transition().duration(dur(400)).attr("opacity", 0);
      S.gLow.transition().duration(dur(400)).attr("opacity", 0);
      S.gNames.transition().duration(dur(400)).attr("opacity", 0);
      S.bigYear.transition().duration(dur(400)).attr("opacity", 0);
      S.dots.transition().duration(dur(800))
        .attr("cx", c => S.pos.map(c)[0]).attr("cy", c => S.pos.map(c)[1])
        .attr("r", c => isFocus(c) ? 10 : 6)
        .attr("fill", c => isFocus(c) ? S.color(0.4) : S.color(c.end))
        .attr("opacity", c => isFocus(c) ? 1 : 0);
    }
  },
  {   // 1  heat it up
    title: () => "The same city, under high emissions",
    enter() {
      mapOnlyFocus();
      S.gArc.transition().duration(dur(300)).attr("opacity", 0);
      S.bigYear.transition().duration(dur(300)).attr("opacity", 1);
      const f = focusCity();
      const i = d3.interpolateNumber(0, f.end);
      const yr = d3.interpolateNumber(2025, 2100);
      if (yearTimer) yearTimer.stop();
      const t0 = Date.now(), span = REDUCED ? 1 : 2600;
      yearTimer = d3.timer(() => {
        const k = Math.min(1, (Date.now() - t0) / span);
        S.bigYear.text(`${Math.round(yr(k))}   +${i(k).toFixed(1)}°`);
        S.dish.style("--cook", cookOf(i(k)).toFixed(3));
        S.dots.filter(isFocus).attr("fill", S.color(i(k)));
        if (k === 1) { yearTimer.stop(); yearTimer = null; }
      });
    },
    exit() { if (yearTimer) { yearTimer.stop(); yearTimer = null; } }
  },
  {   // 2  the twin, or the lack of one
    title: () => focusCity().noMatch ? "No city has that climate today" : "Which city has that climate today?",
    enter() {
      const f = focusCity(), t = f.twin;
      const a = S.proj([f.lon, f.lat]), b = S.proj([t.lon, t.lat]);
      const lift = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.3;
      S.bigYear.attr("opacity", 1).text(`2100   +${f.end.toFixed(1)}°`);
      S.dots.filter(isFocus).attr("fill", S.color(f.end));
      S.arc.attr("d", `M${a[0]},${a[1]} Q${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2 - lift} ${b[0]},${b[1]}`);
      S.twinDot.attr("cx", b[0]).attr("cy", b[1]);
      S.twinText.attr("x", b[0]).attr("y", b[1] + 22)
        .text(f.noMatch
          ? `closest: ${t.city}, ${f.twinErr.toFixed(1)}° short`
          : `${t.city} today, ${t.today.toFixed(1)}°C`);
      // a city with no present-day twin gets a pulsing ring instead of a clean match
      S.ring.attr("cx", a[0]).attr("cy", a[1]).attr("display", f.noMatch && !REDUCED ? null : "none")
        .attr("stroke", S.color(f.end));
      S.arc.attr("stroke-dasharray", f.noMatch ? "2 5" : null);
      S.gArc.transition().duration(dur(600)).attr("opacity", 1);
      mapOnlyFocus();
    }
  },
  {   // 3  everyone
    title: () => "Every city has its own number",
    enter() {
      S.gArc.transition().duration(dur(400)).attr("opacity", 0);
      S.bigYear.transition().duration(dur(400)).attr("opacity", 0);
      S.gLand.transition().duration(dur(400)).attr("opacity", 1);
      S.gAxis.transition().duration(dur(400)).attr("opacity", 0);
      S.gNames.transition().duration(dur(400)).attr("opacity", 0);
      S.gLow.transition().duration(dur(400)).attr("opacity", 0);
      S.gLink.transition().duration(dur(400)).attr("opacity", 0);
      S.dots.transition().duration(dur(900)).delay((c, i) => dur(i * 14))
        .attr("cx", c => S.pos.map(c)[0]).attr("cy", c => S.pos.map(c)[1])
        .attr("r", c => isFocus(c) ? 9 : 6)
        .attr("fill", c => S.color(c.end)).attr("opacity", 1);
    }
  },
  {   // 4  line them up
    // the chart titles from here on say what the chart shows, in numbers
    title: () => {
      const [lo, hi] = d3.extent(D.cities, c => c.end);
      return `High emissions: cities warm +${lo.toFixed(1)}° to +${hi.toFixed(1)}° by 2090 to 2100`;
    },
    enter() {
      S.gArc.transition().duration(dur(300)).attr("opacity", 0);
      S.bigYear.transition().duration(dur(300)).attr("opacity", 0);
      S.gLow.transition().duration(dur(300)).attr("opacity", 0);
      S.gLink.transition().duration(dur(300)).attr("opacity", 0);
      S.gLand.transition().duration(dur(600)).attr("opacity", 0);
      S.dots.transition().duration(dur(1100)).delay((c, i) => dur(i * 16))
        .attr("cx", c => S.pos.rank(c)[0]).attr("cy", c => S.pos.rank(c)[1])
        .attr("r", c => isFocus(c) ? 8 : 5)
        .attr("fill", c => S.color(c.end)).attr("opacity", 1);
      S.gAxis.transition().delay(dur(700)).duration(dur(500)).attr("opacity", 1);
      S.gNames.transition().delay(dur(700)).duration(dur(500)).attr("opacity", 1);
    }
  },
  {   // 5  what cutting emissions buys
    title: () => {
      const [lo, hi] = d3.extent(D.cities, c => c.end - c.low);
      return `Low emissions spares every city ${lo.toFixed(1)}° to ${hi.toFixed(1)}° by 2090 to 2100`;
    },
    enter() {
      S.gLand.transition().duration(dur(300)).attr("opacity", 0);
      S.gArc.transition().duration(dur(300)).attr("opacity", 0);
      S.bigYear.transition().duration(dur(300)).attr("opacity", 0);
      S.gAxis.attr("opacity", 1);
      S.gNames.attr("opacity", 1);
      S.dots.transition().duration(dur(500))
        .attr("cx", c => S.pos.rank(c)[0]).attr("cy", c => S.pos.rank(c)[1])
        .attr("r", c => isFocus(c) ? 8 : 5).attr("fill", c => S.color(c.end)).attr("opacity", 1);
      S.lows.attr("cx", c => S.lowX(c)).attr("cy", c => S.pos.rank(c)[1]);
      // the arrow runs from the high-emissions dot back to the low one: turning the heat down
      S.links.attr("x1", c => S.pos.rank(c)[0]).attr("x2", c => S.lowX(c) + 6)
        .attr("marker-end", c => S.pos.rank(c)[0] - S.lowX(c) > 14 ? "url(#cool-arrow)" : null)
        .attr("y1", c => S.pos.rank(c)[1]).attr("y2", c => S.pos.rank(c)[1]);
      S.gLink.transition().duration(dur(600)).attr("opacity", 1);
      S.gLow.transition().delay(dur(200)).duration(dur(600)).attr("opacity", 1);
    }
  },
  {   // 6  how sure are we: each average dot stretches into the range of the four models
    title: () => "The four models differ on how much, but every one says warmer",
    enter() {
      for (const g of [S.gLand, S.gArc, S.bigYear, S.gLow, S.gLink])
        g.transition().duration(dur(300)).attr("opacity", 0);
      S.gAxis.transition().duration(dur(300)).attr("opacity", 1);
      S.gNames.transition().duration(dur(300)).attr("opacity", 1);
      S.dots.transition().duration(dur(500))
        .attr("cx", c => S.pos.rank(c)[0]).attr("cy", c => S.pos.rank(c)[1])
        .attr("r", c => isFocus(c) ? 8 : 5).attr("fill", c => S.color(c.end)).attr("opacity", 1);
      // bars and ticks start collapsed on the dot, then open out to where each model lands
      const y = c => S.pos.rank(c)[1], half = S.yb.bandwidth() / 2;
      const mx = v => S.pad.l + S.x(v);
      S.ranges.attr("y1", y).attr("y2", y)
        .attr("x1", c => S.pos.rank(c)[0]).attr("x2", c => S.pos.rank(c)[0])
        .transition().delay(dur(300)).duration(dur(900)).ease(d3.easeCubicOut)
        .attr("x1", c => mx(c.mlo)).attr("x2", c => mx(c.mhi));
      S.ticks.attr("y1", d => y(d.c) - half).attr("y2", d => y(d.c) + half)
        .attr("x1", d => S.pos.rank(d.c)[0]).attr("x2", d => S.pos.rank(d.c)[0])
        .transition().delay(dur(300)).duration(dur(900)).ease(d3.easeCubicOut)
        .attr("x1", d => mx(d.v)).attr("x2", d => mx(d.v));
    }
  }
];

function goTo(i) {
  if (i === curStep || !S) return;
  const prev = STEPS[curStep];
  if (prev && prev.exit) prev.exit();
  curStep = i;
  S.title.style("font-size", null).text(STEPS[i].title());
  // a long title on a narrow stage shrinks to fit its line
  const tw = S.title.node().getComputedTextLength(), room = S.w - 20;
  if (tw > room) S.title.style("font-size", `${(parseFloat(getComputedStyle(S.title.node()).fontSize) * room / tw).toFixed(1)}px`);
  STEPS[i].enter();
  // notes come in after the dots have settled, and leave at once
  S.gNote4.transition().delay(i === 4 ? dur(1300) : 0).duration(dur(400)).attr("opacity", i === 4 ? 1 : 0);
  S.gNote5.transition().delay(i === 5 ? dur(700) : 0).duration(dur(400)).attr("opacity", i === 5 ? 1 : 0);
  S.gNote6.transition().delay(i === 6 ? dur(1200) : 0).duration(dur(400)).attr("opacity", i === 6 ? 1 : 0);
  S.gRange.transition().duration(dur(i === 6 ? 200 : 300)).attr("opacity", i === 6 ? 1 : 0);
  // raw while preheating, cooked once the clock has run, gone once the other cities arrive
  if (i !== 1) S.dish.style("--cook", i === 0 ? 0 : cookOf(focusCity().end).toFixed(3));
  S.dish.transition().duration(dur(400)).attr("opacity", i <= 2 ? 1 : 0);
  document.querySelector(".taster")?.classList.toggle("is-on", i === 2);
  // sounds: the dish roars as the clock runs in step 2, and the diner tucks in at step 3
  if (stageFire) { stageFire.stop(); stageFire = null; }
  // only when the story is on screen: a new city picked elsewhere rebuilds the stage quietly
  const live = document.body.dataset.slide === "story";
  if (live && i === 1) stageFire = sfx.fire(3, 0.4 + 0.6 * cookOf(focusCity().end));
  if (live && i === 2) sfx.chomp();
}

// rebuild the stage and replay the current step, e.g. after a resize or a new city
function rebuildStage() {
  if (yearTimer) { yearTimer.stop(); yearTimer = null; }
  const k = curStep;
  buildStage();
  curStep = -1;
  goTo(k < 0 ? 0 : k);
}

// every sentence in the story that names the reader's city or its numbers
function fillCopy() {
  const c = focusCity(), t = c.twin, f = d3.format(".1f");
  const guess = state.guesses.get(c.city);
  const set = (sel, html) => document.querySelectorAll(sel).forEach(el => { el.innerHTML = html; });

  set(".js-today", `${f(c.today)} degrees`);
  set(".js-future", `${f(c.future)} degrees`);
  set(".js-warm", f(c.end));
  set(".js-save", `${f(c.end - c.low)} degrees`);
  set(".js-mrange", `${f(c.mlo)} to ${f(c.mhi)} degrees`);

  document.getElementById("twin-copy").innerHTML = !c.noMatch
    ? `<p>Degrees are hard to taste. So compare it with a city you might know.</p>
       <p>By 2100, ${c.city} will have roughly the <span class="term" data-term="twin">climate</span> that <b>${t.city}</b> has today.</p>`
    : c.hotter
      ? `<p>Degrees are hard to taste, so we looked for a city that tastes like ${c.city} in 2100. There isn't a <span class="term" data-term="twin">climate twin</span>.</p>
         <p>By 2100 it will be <b>hotter than any city on this map is today</b>. The closest, ${t.city}, is still ${f(c.twinErr)} degrees cooler.</p>`
      : `<p>Degrees are hard to taste, so we looked for a city that tastes like ${c.city} in 2100. There isn't a good <span class="term" data-term="twin">climate twin</span>.</p>
         <p>By 2100 it will have <b>a climate no city on this map has today</b>. The nearest, ${t.city}, is ${f(c.twinErr)} degrees off.</p>`;

  // the diner in the taste test says what the 2100 dish tastes like
  const say = !c.noMatch ? ["Mmm… tastes like", `${t.city}!`]
    : c.hotter ? ["Hot! Hotter than", "anywhere now!"] : ["Hmm… tastes like", "nowhere today"];
  const bubble = document.getElementById("taster-say");
  if (bubble) {
    bubble.querySelector(".taster-mmm").textContent = say[0];
    const twin = bubble.querySelector(".taster-twin");
    twin.textContent = say[1];
    twin.style.fontSize = say[1].length > 11 ? "12.5px" : null;
  }
  const plate = document.getElementById("taster-dish");
  if (plate) {
    plate.textContent = dishOf(c.city)[0];
    plate.style.setProperty("--cook", cookOf(c.end).toFixed(3));
  }

  const rank = D.cities.indexOf(c) + 1;
  document.getElementById("rank-copy").innerHTML =
    `<b>${c.city}</b> is the ringed dot: ${donenessOf(c.end)}, ${rank === 1 ? "the fastest" : `the ${ordinal(rank)} fastest`} warming of the thirty.` +
    (guess != null ? " The short line on its row is your guess." : "");

  document.getElementById("takeaway-you").innerHTML =
    `${dishOf(c.city)[0]} For ${c.city} and its ${dishName(c.city)}: <b>+${f(c.end)}°</b> (${donenessOf(c.end)}) if the heat stays high, <b>+${f(c.low)}°</b> (${donenessOf(c.low)}) if we turn it down.` +
    (guess != null ? ` You guessed +${f(guess)}°.` : "") +
    (c.noMatch && c.hotter
      ? " On the high path it ends the century hotter than anywhere on this map is now."
      : !c.noMatch ? ` On the high path it ends the century with the climate ${t.city} has today.` : "");
}

function refreshStory() {
  fillCopy();
  rebuildStage();
}

// The oven on the guess slide. Until the reader has guessed for this city it only preheats:
// today's temperature, the dish raw, the 2100 reading kept back so it does not give away the
// answer. Once there is a guess it cooks to 2100.
// instant: jump to the finished state (a theme switch, a guess made on another slide)
function playHero(instant = false) {
  const f = focusCity();
  if (!f) return;
  const val = document.getElementById("hero-val");
  const when = document.getElementById("hero-when");
  const root = document.documentElement.style;
  const done = document.getElementById("hero-done");
  // how brown the dish gets, on the page's one browning scale
  const cookTo = cookOf(f.end);
  const food = document.getElementById("dish-food");
  // the dish browns, and the cavity around it fills with smoke once it starts to burn
  const cavity = document.getElementById("cavity");
  const cook = k => {
    const v = (k * cookTo).toFixed(3);
    food?.style.setProperty("--cook", v);
    cavity?.style.setProperty("--cook", v);
  };
  const note = document.getElementById("ticket-note");
  const serve = () => {
    done.innerHTML = `<i style="background:${warmColor()(f.end)}"></i>` +
      `+${f.end.toFixed(1)}° · <b>${donenessOf(f.end)}</b>`;
    done.classList.add("is-on");
    if (note) note.textContent = `“Comes out ${donenessOf(f.end)}.”`;
  };

  if (heroTimer) { heroTimer.stop(); heroTimer = null; }
  if (heroFire) { heroFire.stop(); heroFire = null; }
  const readout = document.querySelector(".oven-view .readout");

  if (!state.guesses.has(f.city)) {
    val.textContent = f.today.toFixed(1);
    when.textContent = "today · preheating";
    readout?.classList.add("is-preheat");
    cook(0);
    done.innerHTML = `<i class="q">?</i>Raw for now`;
    done.classList.add("is-on");
    if (note) note.textContent = "“How done will it come out?”";
    // the element warms up to a low glow, which is all a preheat shows
    const t0 = Date.now(), span = REDUCED || instant ? 0 : 1400;
    heroTimer = d3.timer(() => {
      const k = span ? Math.min(1, (Date.now() - t0) / span) : 1;
      root.setProperty("--heat", (0.28 * d3.easeCubicOut(k)).toFixed(3));
      if (k === 1) { heroTimer.stop(); heroTimer = null; }
    });
    return;
  }
  readout?.classList.remove("is-preheat");

  if (REDUCED || instant) {
    val.textContent = f.future.toFixed(1);
    when.textContent = "2100, high emissions";
    root.setProperty("--heat", 1);
    cook(1);
    serve();
    return;
  }

  val.textContent = f.today.toFixed(1);
  when.textContent = "today";
  root.setProperty("--heat", 0.28);
  cook(0);
  done.classList.remove("is-on");
  if (note) note.textContent = "“How done will it come out?”";

  // the oven roars up as it cooks, harder for a dish headed for burnt
  heroFire = sfx.fire(3.7, 0.4 + 0.6 * cookTo);
  const temp = d3.interpolateNumber(f.today, f.future);
  const yr = d3.interpolateNumber(2025, 2100);
  const HOLD = 900, RUN = 2800;
  const t0 = Date.now();

  heroTimer = d3.timer(() => {
    const e = Date.now() - t0;
    if (e < HOLD) return;
    const k = Math.min(1, (e - HOLD) / RUN);
    const eased = d3.easeCubicInOut(k);
    val.textContent = temp(eased).toFixed(1);
    when.textContent = Math.round(yr(eased));
    root.setProperty("--heat", (0.28 + 0.72 * eased).toFixed(3));
    cook(eased);
    if (k === 1) {
      when.textContent = "2100, high emissions";
      serve();
      heroTimer.stop();
      heroTimer = null;
    }
  });
}

function initScrolly() {
  const yrs = d3.range(2090, 2101);
  D.cities.forEach(c => {
    c.low = d3.mean(yrs, y => D.mean.get(`${c.city}|ssp126|${y}`));
    // each model's own 2090 to 2100 average under SSP5-8.5, for step 6's range bars
    c.models = MODELS.map(m => d3.mean(yrs, y => D.byModel.get(`${c.city}|${m}|ssp585|${y}`)));
    [c.mlo, c.mhi] = d3.extent(c.models);
  });

  fillCopy();
  playHero();
  buildStage();
  cityHooks.push(() => { refreshStory(); playHero(); });

  let t;
  addEventListener("resize", () => {
    clearTimeout(t);
    t = setTimeout(rebuildStage, 200);
  });
}
