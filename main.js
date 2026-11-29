const MODELS = ["CanESM5", "GFDL-ESM4", "IPSL-CM6A-LR", "MRI-ESM2-0"];
const SCEN_LABEL = { ssp126: "SSP1-2.6", ssp585: "SSP5-8.5" };
// guesses: the reader's locked-in guess per city, in degrees of warming by 2090 to 2100
const state = { year: 2095, scenario: "ssp585", city: "San Diego", models: new Set(MODELS), guesses: new Map() };

// everything that depends on the chosen city registers here; setCity is the one way to change it
const cityHooks = [];
function setCity(name) {
  if (!D.cities.some(c => c.city === name)) return;
  state.city = name;
  document.querySelectorAll("select.city-pick").forEach(s => { s.value = name; });
  document.querySelectorAll(".js-city").forEach(el => { el.textContent = name; });
  document.getElementById("pick-hint")?.classList.add("is-done");
  fitHeroPick();
  draw();
  cityHooks.forEach(f => f());
}

// a native select is as wide as its longest option; size the hero one to the chosen city
function fitHeroPick() {
  const sel = document.getElementById("hero-pick");
  if (!sel) return;
  const probe = document.createElement("span");
  const cs = getComputedStyle(sel);
  Object.assign(probe.style, {
    position: "absolute", visibility: "hidden", whiteSpace: "pre",
    fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight,
    letterSpacing: cs.letterSpacing, textTransform: cs.textTransform
  });
  probe.textContent = sel.value;
  document.body.appendChild(probe);
  // the select is border-box, so its width has to include its own padding and border
  const extra = ["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"]
    .reduce((s, k) => s + parseFloat(cs[k]), 0);
  sel.style.width = `${Math.ceil(probe.getBoundingClientRect().width + extra + 2)}px`;
  probe.remove();
}
const focusCity = () => D.cities.find(c => c.city === state.city);

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const ramp = () => d3.scaleSequential(
  d3.interpolateRgbBasis([css("--ramp-0"), css("--ramp-1"), css("--ramp-2"), css("--ramp-3"), css("--ramp-4")])
);
const seriesColor = i => css(`--series-${i}`);

const tipEl = d3.select("#tip");
const showTip = (ev, html) => tipEl.html(html).classed("on", true)
  .style("left", Math.min(ev.clientX + 14, innerWidth - 190) + "px")
  .style("top", Math.max(ev.clientY - 14, 8) + "px");
const hideTip = () => tipEl.classed("on", false);

let D = {};

function prepare(rows, world) {
  const mean = new Map();
  for (const [c, byScen] of d3.group(rows, d => d.city))
    for (const [s, byYear] of d3.group(byScen, d => d.scenario))
      for (const [y, v] of d3.group(byYear, d => d.year))
        mean.set(`${c}|${s}|${y}`, d3.mean(v, d => d.warming_c));

  const byModel = new Map(rows.map(d => [`${d.city}|${d.model}|${d.scenario}|${d.year}`, d.warming_c]));

  const cities = Array.from(d3.group(rows, d => d.city), ([city, v]) => ({
    city, country: v[0].country, lat: v[0].lat, lon: v[0].lon
  }));

  const endCentury = c => d3.mean(d3.range(2090, 2101), y => mean.get(`${c}|ssp585|${y}`));
  cities.forEach(c => { c.end = endCentury(c.city); });
  cities.sort((a, b) => d3.descending(a.end, b.end));

  const years = d3.extent(rows, d => d.year);
  const globalMean = new Map();
  for (const s of ["historical", "ssp126", "ssp585"])
    for (let y = years[0]; y <= years[1]; y++) {
      const vals = cities.map(c => mean.get(`${c.city}|${s}|${y}`)).filter(v => v != null);
      if (vals.length) globalMean.set(`${s}|${y}`, d3.mean(vals));
    }

  const avg = (c, scen, y0, y1) => d3.mean(
    rows.filter(r => r.city === c && r.scenario === scen && r.year >= y0 && r.year <= y1),
    r => r.temp_c);

  cities.forEach(c => {
    c.today = avg(c.city, "historical", 1981, 2010);
    c.future = avg(c.city, "ssp585", 2090, 2100);
  });

  const NO_MATCH = 1.0;
  cities.forEach(c => {
    let best = null;
    for (const o of cities) {
      if (o.city === c.city) continue;
      const err = Math.abs(o.today - c.future);
      if (!best || err < best.err) best = { city: o, err };
    }
    c.twin = best.city;
    c.twinErr = best.err;
    c.noMatch = best.err > NO_MATCH;
    c.hotter = c.future > d3.max(cities.filter(o => o.city !== c.city), o => o.today);
  });

  D = { rows, world, mean, byModel, cities, years, globalMean };
}

const at = (city, scen, year) => D.mean.get(`${city}|${year <= 2014 ? "historical" : scen}|${year}`);

function path(city, scen, model) {
  const out = [];
  for (let y = D.years[0]; y <= D.years[1]; y++) {
    const s = y <= 2014 ? "historical" : scen;
    const v = model
      ? D.byModel.get(`${city}|${model}|${s}|${y}`)
      : (city ? D.mean.get(`${city}|${s}|${y}`) : D.globalMean.get(`${s}|${y}`));
    if (v != null) out.push({ x: y, y: v });
  }
  return out;
}

function frame(sel, height) {
  const el = d3.select(sel);
  el.selectAll("*").remove();
  const w = el.node().getBoundingClientRect().width || 640;
  return { svg: el.append("svg").attr("viewBox", `0 0 ${w} ${height}`), w, h: height };
}

function legend(sel, items, onToggle) {
  const el = d3.select(sel).html("");
  const tag = onToggle ? "button" : "span";
  el.selectAll(tag).data(items).join(tag)
    .attr("class", d => onToggle ? "toggle" + (d.on ? "" : " is-off") : null)
    .attr("type", onToggle ? "button" : null)
    .attr("aria-pressed", d => onToggle ? String(!!d.on) : null)
    .html(d => `<i style="background:${d.on === false ? "transparent" : d.color};box-shadow:inset 0 0 0 2px ${d.color}"></i>${d.name}`)
    .on("click", onToggle ? (ev, d) => onToggle(d.name) : null);
}

// multi-line text note; lines[0] sits at y, the rest stack below
function noteText(g, x, y, lines, anchor = "start") {
  const t = g.append("text").attr("class", "note halo").attr("text-anchor", anchor)
    .attr("x", x).attr("y", y);
  lines.forEach((s, i) => t.append("tspan").attr("x", x).attr("dy", i ? "1.2em" : 0).text(s));
  return t;
}

const endAvg = values => d3.mean(values.filter(d => d.x >= 2090 && d.x <= 2100), d => d.y);

// vertical bracket at 2090 to 2100 between two values, with the label to its left
function gapBracket(c, hi, lo, lines) {
  const bx = c.x(2095), y0 = c.y(hi), y1 = c.y(lo);
  c.g.append("path").attr("class", "note-line")
    .attr("d", `M${bx - 4},${y0}H${bx}V${y1}H${bx - 4}`);
  noteText(c.g, bx - 8, (y0 + y1) / 2 - (lines.length - 1) * 7 + 4, lines, "end");
}

function lineChart(sel, height, series, { yLabel, xDomain, yDomain, split = 2014, annotate, pad = { t: 24, r: 76, b: 32, l: 46 } }) {
  const { svg, w } = frame(sel, height);
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b;
  const g = svg.append("g").attr("transform", `translate(${pad.l},${pad.t})`);
  const all = series.flatMap(s => s.values);
  if (!all.length) return;

  const x = d3.scaleLinear().domain(xDomain || d3.extent(all, d => d.x)).range([0, iw]);
  const y = d3.scaleLinear().domain(yDomain || d3.extent(all, d => d.y)).nice().range([ih, 0]);

  g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(5).tickSize(-iw).tickFormat(""));
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${ih})`)
    .call(d3.axisBottom(x).ticks(6).tickFormat(d3.format("d")));
  g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5).tickFormat(d => d + "°"));
  g.append("text").attr("class", "mark-label").attr("y", -10).text(yLabel);

  const [xa, xb] = x.domain();
  if (split != null && xa < split && xb > split) {
    const sx = x(split + 0.5);
    g.append("line").attr("class", "split-line").attr("x1", sx).attr("x2", sx).attr("y1", 0).attr("y2", ih);
    g.append("text").attr("class", "split-label").attr("text-anchor", "end")
      .attr("x", sx - 6).attr("y", 11).text("history");
    g.append("text").attr("class", "split-label")
      .attr("x", sx + 6).attr("y", 11).text("projections");
  }

  const ctx = { g, x, y, iw, ih };
  const gUnder = g.append("g");

  const line = d3.line().x(d => x(d.x)).y(d => y(d.y));

  g.selectAll("path.s").data(series).join("path")
    .attr("class", "s").attr("fill", "none")
    .attr("stroke", d => d.color).attr("stroke-width", 2)
    .attr("stroke-dasharray", d => d.dash || null)
    .attr("d", d => line(d.values));

  const labeled = series.filter(s => s.label !== false)
    .map(s => ({ s, ly: y(s.values.at(-1).y), ty: y(s.values.at(-1).y) }))
    .sort((a, b) => a.ty - b.ty);
  const GAP = 13;
  for (let i = 1; i < labeled.length; i++)
    labeled[i].ty = Math.max(labeled[i].ty, labeled[i - 1].ty + GAP);
  const over = labeled.length ? labeled.at(-1).ty - ih : 0;
  if (over > 0) labeled.forEach(d => { d.ty -= over; });

  const ends = g.selectAll("g.end").data(labeled).join("g").attr("class", "end");
  ends.filter(d => Math.abs(d.ty - d.ly) > 2).append("polyline")
    .attr("class", "note-line")
    .attr("stroke", d => d.s.color)
    .attr("stroke-width", 0.8)
    .attr("opacity", 0.55)
    .attr("points", d => `${iw},${d.ly} ${iw + 3},${d.ly} ${iw + 3},${d.ty} ${iw + 5},${d.ty}`);
  ends.append("text")
    .attr("class", "mark-label")
    .attr("x", iw + 7)
    .attr("y", d => d.ty + 4)
    .attr("fill", d => d.s.color)
    .text(d => d.s.name);

  if (annotate) annotate({ ...ctx, under: gUnder });

  const rule =g.append("line").attr("class", "note-line").attr("y1", 0).attr("y2", ih).style("opacity", 0);
  const dots = g.append("g");
  const bisect = d3.bisector(d => d.x).center;

  g.append("rect").attr("width", iw).attr("height", ih).attr("fill", "none").attr("pointer-events", "all")
    .on("mousemove", ev => {
      const xv = Math.round(x.invert(d3.pointer(ev)[0]));
      rule.style("opacity", 1).attr("x1", x(xv)).attr("x2", x(xv));
      const hits = series.map(s => {
        const p = s.values[bisect(s.values, xv)];
        return p && Math.abs(p.x - xv) <= 1 ? { s, p } : null;
      }).filter(Boolean);
      dots.selectAll("circle").data(hits).join("circle")
        .attr("r", 4).attr("cx", d => x(d.p.x)).attr("cy", d => y(d.p.y))
        .attr("fill", d => d.s.color).attr("stroke", css("--surface")).attr("stroke-width", 2);
      showTip(ev, `<b>${xv}</b><br>` + hits.map(d =>
        `${d.s.name} <b>${d.p.y.toFixed(2)}°</b>`).join("<br>"));
    })
    .on("mouseleave", () => { hideTip(); rule.style("opacity", 0); dots.selectAll("circle").remove(); });
}

function twinChart() {
  const c = D.cities.find(d => d.city === state.city);
  const t = c.twin;
  const f = d3.format(".1f");

  const headline = !c.noMatch
    ? `By 2100, <b>${c.city}</b> will feel like <b>${t.city}</b> does today.`
    : c.hotter
      ? `By 2100, <b>${c.city}</b> will be hotter than any city on this map is today.`
      : `By 2100, <b>${c.city}</b> lands between the cities on this map.`;

  const stem = `${c.city} averages ${f(c.today)}\u00B0C today and ${f(c.future)}\u00B0C by the end of the century.`;
  const detail = !c.noMatch
    ? `${stem} ${t.city} averages ${f(t.today)}\u00B0C today.`
    : c.hotter
      ? `${stem} The closest city here is ${t.city}, and it is still ${f(c.twinErr)} degrees cooler than that.`
      : `${stem} No city here is close, the nearest being ${t.city}, ${f(c.twinErr)} degrees away.`;

  d3.select("#twin-line").html(headline);
  d3.select("#twin-detail").html(detail);

  const height = 360;
  const { svg, w } = frame("#chart-twin", height);
  const land = { type: "FeatureCollection", features: D.world.features };
  const proj = d3.geoNaturalEarth1().fitExtent([[8, 12], [w - 8, height - 12]], land);

  svg.append("g").selectAll("path").data(land.features).join("path")
    .attr("class", "land").attr("d", d3.geoPath(proj));

  const warm = css("--ramp-3");
  const cool = css("--series-1");
  const a = proj([c.lon, c.lat]);
  const b = proj([t.lon, t.lat]);

  if (!c.noMatch) {
    const lift = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.3;
    svg.append("path")
      .attr("class", "twin-arc")
      .attr("d", `M${a[0]},${a[1]} Q${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2 - lift} ${b[0]},${b[1]}`)
      .attr("stroke", warm);

    const pin = svg.append("g");
    pin.append("circle").attr("class", "twin-dot")
      .attr("cx", b[0]).attr("cy", b[1]).attr("r", 7).attr("fill", cool);
    pin.append("text").attr("class", "twin-label")
      .attr("x", b[0]).attr("y", b[1] + 22).attr("text-anchor", "middle")
      .attr("fill", cool)
      .text(`${t.city} today, ${f(t.today)}\u00B0`);
  }

  const here = svg.append("g");
  here.append("circle").attr("class", "twin-dot")
    .attr("cx", a[0]).attr("cy", a[1]).attr("r", 8).attr("fill", warm);
  here.append("text").attr("class", "twin-label")
    .attr("x", a[0]).attr("y", a[1] - 15).attr("text-anchor", "middle")
    .attr("fill", warm)
    .text(`${c.city} in 2100, ${f(c.future)}\u00B0`);

  if (c.noMatch) {
    svg.append("text").attr("class", "twin-label")
      .attr("x", a[0]).attr("y", a[1] + 24).attr("text-anchor", "middle")
      .attr("fill", css("--ink-2"))
      .text(c.hotter ? "no city here is that hot today" : "no close match on this map");
  }
}

// warming range across every city, year and pathway, so the map and strip keep one scale
// while the slider moves and a city's color and position mean the same thing in 1960 and 2100
let warmRange = null;
function getWarmRange() {
  if (!warmRange) {
    const vals = [...D.mean.values()];
    warmRange = [Math.min(-1, Math.floor(d3.min(vals))), Math.ceil(d3.max(vals))];
  }
  return warmRange;
}

// hovering a city in either the map or the strip highlights it in both
function hotCity(city) {
  d3.selectAll("#chart-map, #strip-map").classed("has-hot", !!city);
  d3.selectAll("#chart-map circle.city, #strip-map circle.city").classed("is-hot", d => d.city === city);
}
const cityTip = (ev, d) => showTip(ev,
  `<b>${d.city}</b>, ${d.country}<br>${state.year}: <b>${d.v >= 0 ? "+" : ""}${d.v.toFixed(1)}°</b> against its 1981 to 2010 average`);

function mapChart() {
  const land = { type: "FeatureCollection", features: D.world.features };
  // size the map to the land's own shape so there is no empty band above or below it
  const boxW = d3.select("#chart-map").node().getBoundingClientRect().width || 640;
  const fit = d3.geoNaturalEarth1().fitWidth(boxW - 12, land);
  const [[, y0], [, y1]] = d3.geoPath(fit).bounds(land);
  const height = Math.ceil(y1 - y0) + 20;
  const { svg, w } = frame("#chart-map", height);
  // the old dots are gone, so a hover highlight left over from them must go too
  hotCity(null);
  hideTip();
  const proj = d3.geoNaturalEarth1().fitExtent([[6, 10], [w - 6, height - 10]], land);
  const geo = d3.geoPath(proj);
  const [lo, hi] = getWarmRange();
  const color = ramp().domain([0, d3.max(D.cities, d => d.end)]).clamp(true);
  // size repeats the color, so warming reads even where two oranges look alike
  const r = d3.scaleSqrt([0, hi], [4, 10]).clamp(true);

  svg.append("g").selectAll("path").data(land.features).join("path")
    .attr("class", "land").attr("d", geo);

  const pts = D.cities.map(c => ({ ...c, v: at(c.city, state.scenario, state.year), p: proj([c.lon, c.lat]) }))
    .filter(c => c.p && c.v != null)
    .sort((a, b) => d3.descending(a.v, b.v));   // big dots first, so small ones stay clickable on top

  svg.append("g").selectAll("circle").data(pts, d => d.city).join("circle")
    .attr("class", d => "city" + (d.city === state.city ? " is-selected" : ""))
    .attr("cx", d => d.p[0]).attr("cy", d => d.p[1]).attr("r", d => r(d.v))
    .attr("fill", d => color(d.v))
    .on("mouseenter", (ev, d) => hotCity(d.city))
    .on("mousemove", cityTip)
    .on("mouseleave", () => { hideTip(); hotCity(null); })
    .on("click", (ev, d) => setCity(d.city));

  // name the three fastest and three slowest warming cities, plus the pinned one.
  // they are chosen by the 2090 to 2100 average for the selected pathway, not by the
  // selected year, so the same names stay put while the slider moves and only the numbers change
  const endFor = d => d3.mean(d3.range(2090, 2101), y => at(d.city, state.scenario, y));
  const ranked = [...pts].sort((a, b) => d3.descending(endFor(a), endFor(b)));
  const named = new Map();
  ranked.slice(0, 3).forEach(d => named.set(d.city, d));
  ranked.slice(-3).forEach(d => named.set(d.city, d));
  const pinned = pts.find(d => d.city === state.city);
  if (pinned) named.set(pinned.city, pinned);

  const labels = svg.append("g").attr("pointer-events", "none")
    .selectAll("g").data([...named.values()]).join("g")
    .attr("transform", d => `translate(${d.p[0] + r(d.v) + 5},${d.p[1]})`);
  labels.append("text")
    .attr("class", d => "note" + (d.city === state.city ? " note-strong" : " halo"))
    .attr("dy", "0.33em")
    .text(d => `${d.city} ${d.v >= 0 ? "+" : ""}${d.v.toFixed(1)}°`);
  // the pinned city's label sits in an outlined pill, so it reads as a selection, not a note
  labels.filter(d => d.city === state.city).each(function () {
    const b = this.querySelector("text").getBBox();
    d3.select(this).insert("rect", "text").attr("class", "pin-pill")
      .attr("x", b.x - 6).attr("y", b.y - 3).attr("width", b.width + 12).attr("height", b.height + 6)
      .attr("rx", (b.height + 6) / 2);
  });

  mapStrip(pts, color, lo, hi);
}

// every city as a dot on one warming axis for the selected year: the map's legend and a
// ranked view in one, so "which warms more" is read from position instead of shade
function mapStrip(pts, color, lo, hi) {
  const R = 5, base = 62, barY = base + R + 6;
  const box = d3.select("#strip-map");
  const w0 = box.node().getBoundingClientRect().width || 640;
  const x = d3.scaleLinear([lo, hi], [12, w0 - 12]).clamp(true);

  // stack dots that would overlap into rows, lowest value first. The height is fixed at
  // MAX_ROWS so the page does not jump while the slider moves; in the early years, when all
  // thirty sit within a degree of each other, extra dots overlap in the roomiest row instead
  const MAX_ROWS = 6;
  const rows = [];
  const placed = [...pts].sort((a, b) => a.v - b.v).map(d => {
    const px = x(d.v);
    let k = rows.findIndex(last => px - last >= 2 * R + 1);
    if (k < 0 && rows.length < MAX_ROWS) { k = rows.length; rows.push(px); }
    else if (k < 0) k = d3.minIndex(rows);
    rows[k] = px;
    return { ...d, sx: px, sy: base - k * (2 * R + 1) };
  });
  const top = base - (MAX_ROWS - 1) * (2 * R + 1) - R - 4;
  const shift = 4 - top;
  const { svg } = frame("#strip-map", barY + 28 + shift);
  const g = svg.append("g").attr("transform", `translate(0,${shift})`);

  const gid = "strip-grad";
  const grad = svg.append("defs").append("linearGradient").attr("id", gid);
  d3.range(0, 1.0001, 0.1).forEach(t => grad.append("stop")
    .attr("offset", t).attr("stop-color", color(lo + t * (hi - lo))));
  g.append("rect").attr("x", x(lo)).attr("y", barY).attr("width", x(hi) - x(lo)).attr("height", 5)
    .attr("rx", 2.5).attr("fill", `url(#${gid})`);
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${barY + 8})`)
    .call(d3.axisBottom(x).ticks(Math.min(hi - lo, 10)).tickFormat(d => (d > 0 ? "+" : "") + d + "°")
      .tickSizeOuter(0))
    .call(a => a.select(".domain").remove());
  g.append("line").attr("class", "split-line")
    .attr("x1", x(0)).attr("x2", x(0)).attr("y1", top).attr("y2", barY);
  // the strip's own label goes at whichever end the dots have left empty:
  // the right end while the cities still sit near zero, the left end once they have warmed
  const early = d3.median(pts, d => d.v) < (lo + hi) / 2;
  noteText(g, early ? x(hi) : x(lo), barY - 22,
    [`all 30 cities in ${state.year}`, "warming →"], early ? "end" : "start");

  g.append("g").selectAll("circle").data(placed, d => d.city).join("circle")
    .attr("class", d => "city" + (d.city === state.city ? " is-selected" : ""))
    .attr("cx", d => d.sx).attr("cy", d => d.sy).attr("r", R)
    .attr("fill", d => color(d.v))
    .on("mouseenter", (ev, d) => hotCity(d.city))
    .on("mousemove", cityTip)
    .on("mouseleave", () => { hideTip(); hotCity(null); })
    .on("click", (ev, d) => setCity(d.city));
}

function draw() {
  drawGuess();
  twinChart();

  const meanHi = path(null, "ssp585"), meanLo = path(null, "ssp126");
  lineChart("#chart-paths", 320, [
    { name: "SSP5-8.5", color: seriesColor(2), values: meanHi },
    { name: "SSP1-2.6", color: seriesColor(1), values: meanLo }
  ], {
    yLabel: "Mean warming across 30 cities",
    annotate: c => {
      const hi = endAvg(meanHi), lo = endAvg(meanLo);
      gapBracket(c, hi, lo, ["cutting emissions", `avoids ${(hi - lo).toFixed(1)}°`]);
    }
  });
  legend("#legend-paths", [
    { name: "SSP5-8.5 high emissions", color: seriesColor(2) },
    { name: "SSP1-2.6 low emissions", color: seriesColor(1) }
  ]);

  mapChart();

  const cityHi = path(state.city, "ssp585"), cityLo = path(state.city, "ssp126");
  lineChart("#chart-city", 300, [
    { name: state.city, color: seriesColor(2), values: cityHi },
    { name: state.city, color: seriesColor(1), values: cityLo, label: false },
    { name: "30-city mean", color: css("--muted"), dash: "4 3", values: meanHi }
  ], {
    yLabel: `${state.city}, both pathways`,
    annotate: c => {
      const hi = endAvg(cityHi), lo = endAvg(cityLo);
      gapBracket(c, hi, lo, ["low emissions", `saves ${(hi - lo).toFixed(1)}°`]);
    }
  });

  const allModels = MODELS.map((m, i) => ({
    name: m, color: seriesColor(i + 1), values: path(state.city, "ssp585", m)
  }));
  const span = d3.extent(allModels.flatMap(s => s.values), d => d.y);
  const shown = allModels.filter(s => state.models.has(s.name));

  lineChart("#chart-models", 320, shown, {
    yLabel: `${state.city}, SSP5-8.5, by model`, yDomain: span,
    annotate: c => {
      if (shown.length < 2) return;
      const ends = shown.map(s => ({ s, v: endAvg(s.values) })).sort((a, b) => a.v - b.v);
      const lo = ends[0], hi = ends.at(-1);
      const x0 = c.x(2090), x1 = c.x(2100), y0 = c.y(hi.v), y1 = c.y(lo.v);
      // shaded band behind the lines: where the models land by 2090 to 2100
      c.under.append("rect").attr("class", "spread-band")
        .attr("x", x0).attr("width", x1 - x0).attr("y", y0).attr("height", Math.max(1, y1 - y0));
      c.under.append("path").attr("class", "note-line")
        .attr("d", `M${x0 - 4},${y0}H${x0}V${y1}H${x0 - 4}`);
      // the note sits in the empty top band of the plot, with a leader down to the bracket
      const ny = 4, nx = c.x(2072);
      noteText(c.g, nx, ny + 8, [
        `models disagree by ${(hi.v - lo.v).toFixed(1)}°`,
        `${lo.v.toFixed(1)}° to ${hi.v.toFixed(1)}° by 2090 to 2100`
      ], "end");
      if (y0 > ny + 16)
        c.g.append("path").attr("class", "note-line").attr("opacity", 0.6)
          .attr("d", `M${nx + 4},${ny + 4}H${x0 - 2}V${y0 - 3}`);
    }
  });

  legend("#legend-models", allModels.map(s => ({
    name: s.name, color: s.color, on: state.models.has(s.name)
  })), name => {
    if (state.models.has(name)) {
      if (state.models.size === 1) return;
      state.models.delete(name);
    } else {
      state.models.add(name);
    }
    draw();
  });
}

Promise.all([
  d3.csv("data/city_temps.csv", d3.autoType),
  d3.json("data/world_countries.json")
]).then(([rows, world]) => {
  prepare(rows, world);

  const picks = d3.selectAll("select.city-pick");
  picks.selectAll("option")
    .data(D.cities.map(c => c.city).sort(d3.ascending))
    .join("option").attr("value", d => d).text(d => d);
  picks.property("value", state.city);
  picks.on("change", e => setCity(e.target.value));
  fitHeroPick();

  initGuess();

  const slider = document.getElementById("year");
  const out = document.getElementById("year-out");
  slider.oninput = e => { state.year = +e.target.value; out.textContent = state.year; mapChart(); };
  document.querySelectorAll("input[name=scen]").forEach(r => {
    r.onchange = e => { state.scenario = e.target.value; mapChart(); };
  });

  draw();
  initScrolly();

  let t;
  const redraw = () => { clearTimeout(t); t = setTimeout(draw, 150); };
  addEventListener("resize", redraw);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
});
