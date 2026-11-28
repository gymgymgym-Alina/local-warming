const FOCUS = "San Diego";
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
let S = null, curStep = -1, yearTimer = null;

function buildStage() {
  const box = d3.select("#stage");
  box.selectAll("*").remove();
  const w = box.node().getBoundingClientRect().width || 640;
  const h = Math.max(420, Math.min(560, Math.round(innerHeight * 0.62)));
  const svg = box.append("svg").attr("viewBox", `0 0 ${w} ${h}`);

  const land = { type: "FeatureCollection", features: D.world.features };
  const proj = d3.geoNaturalEarth1().fitExtent([[10, 46], [w - 10, h - 24]], land);

  const pad = { t: 44, r: 92, b: 30, l: 104 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const max = d3.max(D.cities, c => c.end);
  const x = d3.scaleLinear().domain([0, max]).nice().range([0, iw]);
  const yb = d3.scaleBand(D.cities.map(c => c.city), [0, ih]).padding(0.3);
  const color = ramp().domain([0, max]);

  const gLand = svg.append("g").attr("class", "stage-land");
  gLand.selectAll("path").data(land.features).join("path")
    .attr("class", "land").attr("d", d3.geoPath(proj));

  const gAxis = svg.append("g").attr("class", "stage-axis").attr("opacity", 0)
    .attr("transform", `translate(${pad.l},${pad.t})`);
  gAxis.append("g").attr("class", "axis").attr("transform", `translate(0,${ih})`)
    .call(d3.axisBottom(x).ticks(5).tickFormat(v => v + "°"));

  const gArc = svg.append("g").attr("opacity", 0);
  const arc = gArc.append("path").attr("class", "twin-arc").attr("stroke", css("--ramp-3"));
  const twinDot = gArc.append("circle").attr("class", "twin-dot").attr("r", 7)
    .attr("fill", css("--series-1"));
  const twinText = gArc.append("text").attr("class", "twin-label")
    .attr("text-anchor", "middle").attr("fill", css("--series-1"));

  const gLink = svg.append("g").attr("opacity", 0);
  const gLow = svg.append("g").attr("opacity", 0);
  const gDots = svg.append("g");
  const gNames = svg.append("g").attr("opacity", 0);

  const pos = {
    map: c => proj([c.lon, c.lat]),
    rank: c => [pad.l + x(c.end), pad.t + yb(c.city) + yb.bandwidth() / 2]
  };
  const lowX = c => pad.l + x(c.low);

  const links = gLink.selectAll("line").data(D.cities, c => c.city).join("line")
    .attr("stroke", css("--grid")).attr("stroke-width", 2).attr("stroke-linecap", "round");
  const lows = gLow.selectAll("circle").data(D.cities, c => c.city).join("circle")
    .attr("r", 5).attr("fill", css("--series-1"))
    .attr("stroke", css("--surface")).attr("stroke-width", 1.5);

  const dots = gDots.selectAll("circle").data(D.cities, c => c.city).join("circle")
    .attr("class", "city")
    .attr("cx", c => pos.map(c)[0]).attr("cy", c => pos.map(c)[1])
    .attr("r", 6).attr("fill", c => color(c.end)).attr("opacity", 0)
    .on("mousemove", (ev, c) => showTip(ev,
      `<b>${c.city}</b>, ${c.country}<br>warming <b>${c.end.toFixed(1)}°</b> by 2100`))
    .on("mouseleave", hideTip);

  const names = gNames.selectAll("text").data(D.cities, c => c.city).join("text")
    .attr("class", "mark-label").attr("text-anchor", "end").attr("dy", "0.33em")
    .attr("x", pad.l - 10).attr("y", c => pad.t + yb(c.city) + yb.bandwidth() / 2)
    .text(c => c.city);

  const title = svg.append("text").attr("class", "stage-title").attr("x", 10).attr("y", 24);
  const bigYear = svg.append("text").attr("class", "stage-year")
    .attr("x", w - 10).attr("y", 34).attr("text-anchor", "end").attr("opacity", 0);

  S = { svg, w, h, proj, color, x, yb, pad, pos, lowX, max,
        gLand, gAxis, gArc, arc, twinDot, twinText, gLink, gLow, gDots, gNames,
        links, lows, dots, names, title, bigYear };
}

function dur(ms) { return REDUCED ? 0 : ms; }

const STEPS = [
  {   // 0  one city
    title: "San Diego, average temperature today",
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
        .attr("r", c => c.city === FOCUS ? 10 : 6)
        .attr("fill", c => c.city === FOCUS ? S.color(0.4) : S.color(c.end))
        .attr("opacity", c => c.city === FOCUS ? 1 : 0);
    }
  },
  {   // 1  heat it up
    title: "The same city, under high emissions",
    enter() {
      S.gArc.transition().duration(dur(300)).attr("opacity", 0);
      S.bigYear.transition().duration(dur(300)).attr("opacity", 1);
      const f = D.cities.find(c => c.city === FOCUS);
      const i = d3.interpolateNumber(0, f.end);
      const yr = d3.interpolateNumber(2025, 2100);
      if (yearTimer) yearTimer.stop();
      const t0 = Date.now(), span = REDUCED ? 1 : 2600;
      yearTimer = d3.timer(() => {
        const k = Math.min(1, (Date.now() - t0) / span);
        S.bigYear.text(`${Math.round(yr(k))}   +${i(k).toFixed(1)}°`);
        S.dots.filter(c => c.city === FOCUS).attr("fill", S.color(i(k)));
        if (k === 1) { yearTimer.stop(); yearTimer = null; }
      });
    },
    exit() { if (yearTimer) { yearTimer.stop(); yearTimer = null; } }
  },
  {   // 2  the twin
    title: "Which city has that climate today?",
    enter() {
      const f = D.cities.find(c => c.city === FOCUS), t = f.twin;
      const a = S.proj([f.lon, f.lat]), b = S.proj([t.lon, t.lat]);
      const lift = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.3;
      S.bigYear.attr("opacity", 1).text(`2100   +${f.end.toFixed(1)}°`);
      S.dots.filter(c => c.city === FOCUS).attr("fill", S.color(f.end));
      S.arc.attr("d", `M${a[0]},${a[1]} Q${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2 - lift} ${b[0]},${b[1]}`);
      S.twinDot.attr("cx", b[0]).attr("cy", b[1]);
      S.twinText.attr("x", b[0]).attr("y", b[1] + 22)
        .text(`${t.city} today, ${t.today.toFixed(1)}°C`);
      S.gArc.transition().duration(dur(600)).attr("opacity", 1);
      S.gNames.transition().duration(dur(300)).attr("opacity", 0);
      S.gAxis.transition().duration(dur(300)).attr("opacity", 0);
      S.dots.transition().duration(dur(600))
        .attr("cx", c => S.pos.map(c)[0]).attr("cy", c => S.pos.map(c)[1])
        .attr("opacity", c => c.city === FOCUS ? 1 : 0);
    }
  },
  {   // 3  everyone
    title: "Every city has its own number",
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
        .attr("r", c => c.city === FOCUS ? 9 : 6)
        .attr("fill", c => S.color(c.end)).attr("opacity", 1);
    }
  },
  {   // 4  line them up
    title: "Warming by 2090 to 2100, SSP5-8.5",
    enter() {
      S.gArc.transition().duration(dur(300)).attr("opacity", 0);
      S.bigYear.transition().duration(dur(300)).attr("opacity", 0);
      S.gLow.transition().duration(dur(300)).attr("opacity", 0);
      S.gLink.transition().duration(dur(300)).attr("opacity", 0);
      S.gLand.transition().duration(dur(600)).attr("opacity", 0);
      S.dots.transition().duration(dur(1100)).delay((c, i) => dur(i * 16))
        .attr("cx", c => S.pos.rank(c)[0]).attr("cy", c => S.pos.rank(c)[1])
        .attr("r", c => c.city === FOCUS ? 8 : 5)
        .attr("fill", c => S.color(c.end)).attr("opacity", 1);
      S.gAxis.transition().delay(dur(700)).duration(dur(500)).attr("opacity", 1);
      S.gNames.transition().delay(dur(700)).duration(dur(500)).attr("opacity", 1);
    }
  },
  {   // 5  what cutting emissions buys
    title: "Both pathways, by 2090 to 2100",
    enter() {
      S.gLand.transition().duration(dur(300)).attr("opacity", 0);
      S.gAxis.attr("opacity", 1);
      S.gNames.attr("opacity", 1);
      S.dots.transition().duration(dur(500))
        .attr("cx", c => S.pos.rank(c)[0]).attr("cy", c => S.pos.rank(c)[1])
        .attr("r", c => c.city === FOCUS ? 8 : 5).attr("opacity", 1);
      S.lows.attr("cx", c => S.lowX(c)).attr("cy", c => S.pos.rank(c)[1]);
      S.links.attr("x1", c => S.lowX(c)).attr("x2", c => S.pos.rank(c)[0])
        .attr("y1", c => S.pos.rank(c)[1]).attr("y2", c => S.pos.rank(c)[1]);
      S.gLink.transition().duration(dur(600)).attr("opacity", 1);
      S.gLow.transition().delay(dur(200)).duration(dur(600)).attr("opacity", 1);
    }
  }
];

function goTo(i) {
  if (i === curStep || !S) return;
  const prev = STEPS[curStep];
  if (prev && prev.exit) prev.exit();
  curStep = i;
  S.title.text(STEPS[i].title);
  STEPS[i].enter();
}

function initHero() {
  const f = D.cities.find(c => c.city === FOCUS);
  if (!f) return;
  const val = document.getElementById("hero-val");
  const when = document.getElementById("hero-when");
  const wash = d3.select("#hero-wash");
  const plane = css("--plane");
  const warm = d3.interpolateRgb(plane, css("--ramp-1"))(0.42);
  const heat = d3.interpolateRgb(plane, warm);

  const paint = col => {
    const fade = d3.interpolateRgb(col, plane);
    wash.style("background", `linear-gradient(180deg, ${col} 0%, ${col} 26%, ` +
      `${fade(0.2)} 45%, ${fade(0.45)} 61%, ${fade(0.7)} 76%, ${fade(0.88)} 88%, ${plane} 100%)`);
  };

  if (REDUCED) {
    val.textContent = f.future.toFixed(1);
    when.textContent = "2100, high emissions";
    paint(warm);
    return;
  }

  const temp = d3.interpolateNumber(f.today, f.future);
  const yr = d3.interpolateNumber(2025, 2100);
  const HOLD = 900, RUN = 2800;
  const t0 = Date.now();

  const timer = d3.timer(() => {
    const e = Date.now() - t0;
    if (e < HOLD) return;
    const k = Math.min(1, (e - HOLD) / RUN);
    const eased = d3.easeCubicInOut(k);
    val.textContent = temp(eased).toFixed(1);
    when.textContent = Math.round(yr(eased));
    paint(heat(eased));
    if (k === 1) {
      when.textContent = "2100, high emissions";
      timer.stop();
    }
  });
}

function initScrolly() {
  D.cities.forEach(c => {
    c.low = d3.mean(d3.range(2090, 2101), y => D.mean.get(`${c.city}|ssp126|${y}`));
  });

  initHero();
  buildStage();

  const steps = [...document.querySelectorAll(".step")];
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      steps.forEach(el => el.classList.toggle("is-active", el === e.target));
      goTo(+e.target.dataset.step);
    });
  }, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });

  steps.forEach(el => obs.observe(el));
  if (steps[0]) steps[0].classList.add("is-active");
  goTo(0);

  let t;
  addEventListener("resize", () => {
    clearTimeout(t);
    t = setTimeout(() => { const k = curStep; buildStage(); curStep = -1; goTo(k < 0 ? 0 : k); }, 200);
  });
}
