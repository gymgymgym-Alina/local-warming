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
  renderDish();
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

// each city's dish for the cover's oven: something the city is known for
const DISHES = {
  "Anchorage": ["🐟", "Grilled salmon"], "Beijing": ["🦆", "Peking duck"],
  "Buenos Aires": ["🥩", "Asado"], "Cairo": ["🍝", "Koshari"],
  "Cape Town": ["🥘", "Bobotie"], "Delhi": ["🍛", "Butter chicken"],
  "Dhaka": ["🍚", "Biryani"], "Jakarta": ["🍳", "Nasi goreng"],
  "Lagos": ["🍲", "Jollof rice"], "Lima": ["🍋", "Ceviche"],
  "London": ["🍟", "Fish and chips"], "Madrid": ["🍫", "Churros con chocolate"],
  "Mexico City": ["🌮", "Tacos al pastor"], "Miami": ["🥪", "Cuban sandwich"],
  "Moscow": ["🥞", "Blini"], "Mumbai": ["🍔", "Vada pav"],
  "Nairobi": ["🍖", "Nyama choma"], "New York": ["🥯", "Bagel"],
  "Paris": ["🥐", "Croissant"], "Phoenix": ["🌭", "Sonoran hot dog"],
  "Reykjavik": ["🥣", "Skyr"], "Riyadh": ["🍗", "Kabsa"],
  "San Diego": ["🌯", "California burrito"], "Sao Paulo": ["🧀", "Pão de queijo"],
  "Shanghai": ["🥟", "Soup dumplings"], "Singapore": ["🦀", "Chili crab"],
  "Sydney": ["🥧", "Meat pie"], "Tehran": ["🍢", "Kebab"],
  "Tokyo": ["🍣", "Sushi"], "Toronto": ["🥓", "Peameal bacon sandwich"]
};
const dishOf = city => DISHES[city] || ["🍲", "Stew"];
// how browned a dish looks for a given warming: raw at 0, charred from about 6.5 degrees up.
// every dish on the page (oven, map, guess, taster, plates) uses this one scale
const cookOf = v => Math.min(1, Math.max(0, v) / 6.5);
// a dish's name mid-sentence: lower case, except the ones named after a place
const dishName = city => {
  const n = dishOf(city)[1];
  return /^(California|Peking|Cuban|Sonoran)\b/.test(n) ? n : n[0].toLowerCase() + n.slice(1);
};
function renderDish() {
  const [icon, name] = dishOf(state.city);
  const text = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  text("dish-food", icon);     // in the oven
  text("door-dish", icon);     // the photo on the fridge door
  text("dish-name", name);     // the order ticket
  text("door-caption", `${state.city}’s ${dishName(state.city)}`);
}

// the corner switch does one job per room. In the oven it is the oven light; at the table
// it is the lamp hanging over the plates; in the fridge it drops a handful of ice
const ROOM_SWITCH = {
  oven: { cls: "lamp-on", key: "oven-lamp", label: "Oven light", on: "Oven light on", off: "Oven light: turn it on to see inside" },
  table: { cls: "table-lamp-on", key: "table-lamp", label: "Lamp over the table", on: "Lamp over the table on", off: "Lamp over the table: switch it on" }
};
function syncBulb() {
  const b = document.getElementById("bulb");
  const sw = ROOM_SWITCH[document.body.dataset.room];
  if (sw) {
    const on = document.documentElement.classList.contains(sw.cls);
    b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", sw.label);
    b.title = on ? sw.on : sw.off;
  } else {
    b.removeAttribute("aria-pressed");
    b.setAttribute("aria-label", "Drop some ice");
    b.title = "Ice, please";
  }
}
document.getElementById("bulb").addEventListener("click", () => {
  const sw = ROOM_SWITCH[document.body.dataset.room];
  if (!sw) return dropIce();
  const on = document.documentElement.classList.toggle(sw.cls);
  try { localStorage.setItem(sw.key, on ? "on" : "off"); } catch (e) {}
  syncBulb();
  sfx.toggle(on);
});
syncBulb();

// the fridge's ice dispenser: cubes tumble down the door, bounce once and melt away
function dropIce() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.querySelector(".ice-fall") ||
    document.body.appendChild(Object.assign(document.createElement("div"), { className: "ice-fall" }));
  const floor = innerHeight - 70;
  const clinks = [];
  for (let k = 0; k < 9; k++) {
    const cube = document.createElement("span");
    cube.className = "ice";
    cube.innerHTML = "<i>🧊</i>";
    cube.style.left = `${8 + Math.random() * 84}%`;
    cube.style.setProperty("--land", `${Math.round(floor - Math.random() * 40)}px`);
    cube.style.setProperty("--spin", `${Math.round(Math.random() * 540 - 270)}deg`);
    const delay = k * 0.09 + Math.random() * 0.12;
    cube.style.setProperty("--delay", `${delay.toFixed(2)}s`);
    // the fall lands at 70% of its 1.15 s and settles after the bounce at 100%
    clinks.push([delay + 0.8, delay + 1.15]);
    cube.style.fontSize = `${(1.6 + Math.random() * 1.2).toFixed(2)}rem`;
    layer.appendChild(cube);
    setTimeout(() => cube.remove(), 5200);
  }
  sfx.ice(clinks);
}

// souvenir magnets on the fridge door: drag one anywhere on the door, or tap it to cook
// that city. A press that moves less than a few pixels still counts as a tap
document.querySelectorAll(".souvenir").forEach(m => {
  let drag = null, dragged = false;
  m.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const r = m.getBoundingClientRect();
    drag = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
    m.setPointerCapture(e.pointerId);
  });
  m.addEventListener("pointermove", e => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    drag.moved = true;
    m.classList.add("is-dragging");
    const door = m.parentElement, d = door.getBoundingClientRect();
    const left = Math.max(0, Math.min(d.width - m.offsetWidth, e.clientX - d.left - drag.dx));
    const top = Math.max(0, Math.min(door.scrollHeight - m.offsetHeight, e.clientY - d.top - drag.dy + door.scrollTop));
    Object.assign(m.style, { left: `${(left / d.width) * 100}%`, top: `${top}px`, right: "auto", bottom: "auto" });
  });
  const end = () => {
    if (!drag) return;
    dragged = drag.moved;
    if (dragged) sfx.clack();   // it snaps back onto the door
    drag = null;
    m.classList.remove("is-dragging");
  };
  m.addEventListener("pointerup", end);
  m.addEventListener("pointercancel", end);
  m.addEventListener("click", () => {
    if (dragged) { dragged = false; return; }
    setCity(m.dataset.city);
    sfx.pop();
    m.classList.remove("is-picked");
    void m.offsetWidth;   // restart the wiggle
    m.classList.add("is-picked");
  });
});

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
// warming is colored in five binned steps, not a smooth ramp, so each shade reads as a range
// (under 2 degrees, 2 to 4, 4 to 6, 6 to 8, 8 and up) and position carries the exact value
const WARM_BINS = [2, 4, 6, 8];
const warmColor = () => d3.scaleThreshold(WARM_BINS,
  ["--ramp-0", "--ramp-1", "--ramp-2", "--ramp-3", "--ramp-4"].map(css));
const seriesColor = i => css(`--series-${i}`);
// the four models: Okabe-Ito colours, told apart under every common kind of colour blindness,
// and each line is also named at its end
const modelColor = i => css(`--model-${i + 1}`);

// the kitchen names for the five color bins
const DONENESS = ["rare", "medium", "medium well", "well done", "burnt"];
const donenessOf = v => DONENESS[d3.bisectRight(WARM_BINS, v)];
// every doneness key on the page: a swatch per bin, its name and its range
function renderDoneness() {
  const color = warmColor();
  const range = i => i === 0 ? `under ${WARM_BINS[0]}°`
    : i === DONENESS.length - 1 ? `${WARM_BINS.at(-1)}°+` : `${WARM_BINS[i - 1]} to ${WARM_BINS[i]}°`;
  d3.selectAll(".doneness").html("").selectAll("span").data(DONENESS).join("span")
    .html((d, i) => `<i style="background:${color(i === 0 ? 0 : WARM_BINS[i - 1])}"></i><b>${d}</b> ${range(i)}`);
}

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

// a tiny oven in a model's color; its window glows while the model is shown
const ovenIcon = (color, on) => `<svg class="oven-ico" viewBox="0 0 20 18" aria-hidden="true">` +
  `<rect x="1" y="1" width="18" height="16" rx="2.5" fill="none" stroke="${color}" stroke-width="1.6"/>` +
  `<line x1="1" y1="5.5" x2="19" y2="5.5" stroke="${color}" stroke-width="1.2"/>` +
  `<circle cx="5" cy="3.3" r="1" fill="${color}"/><circle cx="9" cy="3.3" r="1" fill="${color}"/>` +
  `<rect x="4" y="8" width="12" height="6.5" rx="1.2" fill="${color}" fill-opacity="${on ? 0.9 : 0}" stroke="${color}" stroke-width="1"/></svg>`;

function legend(sel, items, onToggle, icon) {
  const el = d3.select(sel).html("");
  const tag = onToggle ? "button" : "span";
  el.selectAll(tag).data(items).join(tag)
    .attr("class", d => onToggle ? "toggle" + (d.on ? "" : " is-off") : null)
    .attr("type", onToggle ? "button" : null)
    .attr("aria-pressed", d => onToggle ? String(!!d.on) : null)
    .html(d => (icon ? icon(d.color, d.on !== false)
      : `<i style="background:${d.on === false ? "transparent" : d.color};box-shadow:inset 0 0 0 2px ${d.color}"></i>`) + d.name)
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

function lineChart(sel, height, series, { yLabel, xDomain, yDomain, split = 2014, annotate, doneness = false, pad = { t: 24, r: 92, b: 32, l: 48 } }) {
  const { svg, w } = frame(sel, height);
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b;
  const g = svg.append("g").attr("transform", `translate(${pad.l},${pad.t})`);
  const all = series.flatMap(s => s.values);
  if (!all.length) return;

  const x = d3.scaleLinear().domain(xDomain || d3.extent(all, d => d.x)).range([0, iw]);
  const y = d3.scaleLinear().domain(yDomain || d3.extent(all, d => d.y)).nice().range([ih, 0]);

  // the doneness zones, like the marks on a meat thermometer, named at the left of each
  if (doneness) {
    const color = warmColor(), [y0, y1] = y.domain();
    const zones = d3.pairs([-Infinity, ...WARM_BINS, Infinity]).map(([a, b], i) => ({ a: Math.max(a, y0), b: Math.min(b, y1), i }))
      .filter(d => d.b > d.a);
    const gz = g.append("g").attr("class", "zones");
    gz.selectAll("rect").data(zones).join("rect")
      .attr("x", 0).attr("width", iw).attr("y", d => y(d.b)).attr("height", d => y(d.a) - y(d.b))
      .attr("fill", d => color(d.i === 0 ? 0 : WARM_BINS[d.i - 1])).attr("opacity", d => d.i % 2 ? 0.13 : 0.07);
    gz.selectAll("text").data(zones.filter(d => y(d.a) - y(d.b) >= 18)).join("text")
      .attr("class", "zone-label").attr("x", 6).attr("y", d => y(d.b) + 15)
      .text(d => DONENESS[d.i]);
  }
  g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(5).tickSize(-iw).tickFormat(""));
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${ih})`)
    .call(d3.axisBottom(x).ticks(6).tickFormat(d3.format("d")));
  const yAxis = g.append("g").attr("class", "axis")
    .call(d3.axisLeft(y).ticks(5).tickFormat(d => d + "°").tickSizeOuter(0).tickPadding(doneness ? 11 : 3));
  // a warming axis is a thermometer: a glass tube colored by doneness, its bulb at the bottom,
  // the ticks its graduations
  if (doneness) {
    yAxis.select(".domain").remove();
    const color = warmColor(), [y0, y1] = y.domain();
    const zones = d3.pairs([-Infinity, ...WARM_BINS, Infinity]).map(([a, b], i) => ({ a: Math.max(a, y0), b: Math.min(b, y1), i }))
      .filter(d => d.b > d.a);
    const t = g.append("g").attr("class", "probe");
    t.append("rect").attr("class", "probe-tube").attr("x", -4).attr("width", 8).attr("y", -4).attr("height", ih + 8).attr("rx", 4);
    t.selectAll("rect.probe-fill").data(zones).join("rect").attr("class", "probe-fill")
      .attr("x", -2).attr("width", 4).attr("y", d => y(d.b)).attr("height", d => y(d.a) - y(d.b))
      .attr("fill", d => color(d.i === 0 ? 0 : WARM_BINS[d.i - 1]));
    t.append("circle").attr("class", "probe-bulb").attr("cy", ih + 8).attr("r", 8).attr("fill", color(0));
  }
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
// one decimal with a sign, and no "-0.0" for values that round to zero
const signed = v => { const r = Math.round(v * 10) / 10; return (r > 0 ? "+" : "") + (r === 0 ? 0 : r).toFixed(1); };
const cityTip = (ev, d) => showTip(ev,
  `<b>${d.city}</b>, ${d.country}<br>${state.year}: <b>${signed(d.v)}°</b> against its 1981 to 2010 average` +
  `<br>doneness: ${donenessOf(d.v)}`);

// the map and strip are built once per draw (a new city, size or theme). The year and the
// pathway only move the existing dots, so each circle stays the same city while the
// slider or Play runs and the reader can watch it darken instead of seeing it redrawn
let M = null;
// the map's zoom survives a redraw (a new city, a theme change) as long as its width does
let mapZoom = { t: d3.zoomIdentity, w: 0 };

function cityDots(sel) {
  return sel.append("circle")
    .attr("class", "city")
    .on("mouseenter", (ev, d) => hotCity(d.city))
    .on("mousemove", cityTip)
    .on("mouseleave", () => { hideTip(); hotCity(null); })
    .on("click", (ev, d) => setCity(d.city));
}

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
  const [lo, hi] = getWarmRange();
  const color = warmColor();
  // size repeats the color, so warming reads even where two oranges look alike
  const r = d3.scaleSqrt([0, hi], [4, 10]).clamp(true);

  const gLand = svg.append("g");
  gLand.selectAll("path").data(land.features).join("path")
    .attr("class", "land").attr("d", d3.geoPath(proj));

  M = {
    proj, color, r, svg, gLand,
    zt: mapZoom.w === w ? mapZoom.t : d3.zoomIdentity,
    gDots: svg.append("g"),
    gLabels: svg.append("g").attr("pointer-events", "none"),
    strip: buildStrip(lo, hi, color)
  };

  // zooming moves the land as a picture but re-places the dots and labels, so the dots keep
  // their size and the labels stay readable at every zoom level
  const zoom = d3.zoom().scaleExtent([1, 8])
    .translateExtent([[0, 0], [w, height]]).extent([[0, 0], [w, height]])
    // on a touch screen one finger scrolls the page until the map is zoomed in; two pinch
    .filter(ev => !ev.button && (!ev.touches || ev.touches.length > 1 || M.zt.k > 1))
    .on("zoom", ev => {
      M.zt = ev.transform;
      mapZoom = { t: ev.transform, w };
      applyZoom();
      updateMap(0);
    });
  svg.call(zoom).on("dblclick.zoom", null);
  M.zoom = zoom;
  applyZoom();
  d3.select("#zoom-in").on("click", () => svg.transition().duration(350).call(zoom.scaleBy, 1.8));
  d3.select("#zoom-out").on("click", () => svg.transition().duration(350).call(zoom.scaleBy, 1 / 1.8));
  d3.select("#zoom-reset").on("click", () => svg.transition().duration(450).call(zoom.transform, d3.zoomIdentity));
  svg.call(zoom.transform, M.zt);
  updateMap(0);
}

function applyZoom() {
  const t = M.zt;
  M.gLand.attr("transform", t);
  const zoomed = t.k > 1.01;
  d3.select("#chart-map").classed("is-zoomed", zoomed)
    .select("svg").style("touch-action", zoomed ? "none" : "pan-y");
  d3.select("#zoom-out").property("disabled", !zoomed);
  d3.select("#zoom-reset").property("disabled", !zoomed);
}

// move the map and strip to state.year and state.scenario over ms milliseconds
function updateMap(ms = 0, ease = d3.easeCubicOut) {
  if (!M) return;
  const { proj, color, r } = M;
  const t = d3.transition().duration(ms).ease(ease);
  const pts = D.cities.map(c => ({ ...c, v: at(c.city, state.scenario, state.year), p: proj([c.lon, c.lat]) }))
    .filter(c => c.p && c.v != null)
    .map(c => ({ ...c, p: M.zt.apply(c.p) }));

  M.gDots.selectAll("circle").data(pts, d => d.city)
    .join(enter => cityDots(enter)
      .attr("cx", d => d.p[0]).attr("cy", d => d.p[1])
      .attr("r", d => r(d.v)).attr("fill", d => color(d.v)))
    .classed("is-selected", d => d.city === state.city)
    .attr("cx", d => d.p[0]).attr("cy", d => d.p[1])
    .sort((a, b) => d3.descending(a.v, b.v))   // big dots first, so small ones stay clickable on top
    .transition(t)
    .attr("r", d => r(d.v)).attr("fill", d => color(d.v));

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
  // zoomed in, there is room to name every city in view, which is the point of zooming
  if (M.zt.k >= 1.8) {
    const [mw, mh] = [+M.svg.attr("viewBox").split(" ")[2], +M.svg.attr("viewBox").split(" ")[3]];
    pts.filter(d => d.p[0] > 0 && d.p[0] < mw && d.p[1] > 0 && d.p[1] < mh)
      .forEach(d => named.set(d.city, d));
  }

  M.gLabels.selectAll("*").remove();
  const isPin = d => d.city === state.city;
  const labels = M.gLabels.selectAll("g")
    .data([...named.values()].sort((a, b) => isPin(b) - isPin(a)))
    .join("g");
  labels.append("text")
    .attr("class", d => "note" + (isPin(d) ? " note-strong" : " halo"))
    .attr("dy", "0.33em")
    .text(d => (isPin(d) || M.zt.k >= 1.8 ? `${dishOf(d.city)[0]} ` : "") + `${d.city} ${signed(d.v)}°`);
  // neighbours like London and Paris, or Riyadh and Tehran, would print on top of each other
  // or across each other's dots. each label tries right of its dot, then left, above and
  // below, and keeps the spot that runs into the fewest labels (counted heavily) and dots.
  // the pinned city goes first, so its label never moves to make room
  const taken = [];
  const discs = pts.map(d => ({ city: d.city, x: d.p[0] - r(d.v), y: d.p[1] - r(d.v), w: 2 * r(d.v), h: 2 * r(d.v) }));
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  labels.each(function (d) {
    const g = d3.select(this), t = g.select("text"), k = r(d.v) + 5;
    const spots = [[k, 0, "start"], [-k, 0, "end"], [0, -k - 7, "middle"], [0, k + 9, "middle"]];
    let best = null;
    for (const [dx, dy, anchor] of spots) {
      t.attr("text-anchor", anchor);
      const b = t.node().getBBox();
      const text = { x: d.p[0] + dx + b.x, y: d.p[1] + dy + b.y, w: b.width, h: b.height };
      const box = { x: text.x - 6, y: text.y - 3, w: text.w + 12, h: text.h + 6 };
      const cost = 10 * taken.filter(o => hit(o, box)).length
        + discs.filter(o => o.city !== d.city && hit(o, text)).length;
      if (!best || cost < best.cost) best = { cost, dx, dy, anchor, box };
      if (cost === 0) break;
    }
    t.attr("text-anchor", best.anchor);
    g.attr("transform", `translate(${d.p[0] + best.dx},${d.p[1] + best.dy})`);
    taken.push(best.box);
  });
  // the pinned city's label sits in an outlined pill, so it reads as a selection, not a note
  labels.filter(d => d.city === state.city).each(function () {
    const b = this.querySelector("text").getBBox();
    d3.select(this).insert("rect", "text").attr("class", "pin-pill")
      .attr("x", b.x - 6).attr("y", b.y - 3).attr("width", b.width + 12).attr("height", b.height + 6)
      .attr("rx", (b.height + 6) / 2);
  });

  updateStrip(pts, t);
}

// every city as a dot on one warming axis for the selected year: the map's legend and a
// ranked view in one, so "which warms more" is read from position instead of shade
// 15 rows is what the most crowded year needs at this dot size, so no two dots ever overlap:
// in 1950 the thirty cities stand in a tall pile, and by 2100 they have spread along the axis
const STRIP = { R: 4.5, base: 62, MAX_ROWS: 15 };

function buildStrip(lo, hi, color) {
  const { R, base, MAX_ROWS } = STRIP, barY = base + R + 6;
  const w0 = d3.select("#strip-map").node().getBoundingClientRect().width || 640;
  const x = d3.scaleLinear([lo, hi], [12, w0 - 12]).clamp(true);
  // the height is fixed at MAX_ROWS so the page does not jump while the slider moves
  const top = base - (MAX_ROWS - 1) * (2 * R + 1) - R - 4;
  const shift = 4 - top;
  const { svg } = frame("#strip-map", barY + 28 + shift);
  const g = svg.append("g").attr("transform", `translate(0,${shift})`);

  // the color key: one solid block per bin, lined up with the axis below it
  const edges = [lo, ...WARM_BINS.filter(t => t > lo && t < hi), hi];
  const probe = g.append("g").attr("class", "probe");
  probe.append("rect").attr("class", "probe-tube").attr("x", x(lo) - 2).attr("width", x(hi) - x(lo) + 6)
    .attr("y", barY - 2).attr("height", 10).attr("rx", 5);
  probe.selectAll("rect.probe-fill").data(d3.pairs(edges)).join("rect").attr("class", "probe-fill")
    .attr("x", ([a]) => x(a)).attr("width", ([a, b]) => x(b) - x(a))
    .attr("y", barY + 1).attr("height", 4).attr("fill", ([a]) => color(a));
  probe.append("circle").attr("class", "probe-bulb").attr("cx", x(lo) - 2).attr("cy", barY + 3).attr("r", 7).attr("fill", color(lo));
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${barY + 8})`)
    .call(d3.axisBottom(x).ticks(Math.min(hi - lo, 10)).tickFormat(d => (d > 0 ? "+" : "") + d + "°")
      .tickSizeOuter(0))
    .call(a => a.select(".domain").remove());
  g.append("line").attr("class", "split-line")
    .attr("x1", x(0)).attr("x2", x(0)).attr("y1", top).attr("y2", barY);

  return { x, lo, hi, color, barY, gNote: g.append("g"), gDots: g.append("g") };
}

function updateStrip(pts, t) {
  const S = M.strip, { R, base, MAX_ROWS } = STRIP;

  // stack dots that would overlap into rows, lowest value first
  const rows = [];
  const placed = [...pts].sort((a, b) => a.v - b.v).map(d => {
    const px = S.x(d.v);
    let k = rows.findIndex(last => px - last >= 2 * R + 1);
    if (k < 0 && rows.length < MAX_ROWS) { k = rows.length; rows.push(px); }
    else if (k < 0) k = d3.minIndex(rows);
    rows[k] = px;
    return { ...d, sx: px, sy: base - k * (2 * R + 1) };
  });

  // the strip's own label goes at whichever end the dots have left empty:
  // the right end while the cities still sit near zero, the left end once they have warmed
  const early = d3.median(pts, d => d.v) < (S.lo + S.hi) / 2;
  S.gNote.selectAll("*").remove();
  noteText(S.gNote, early ? S.x(S.hi) : S.x(S.lo), S.barY - 22,
    [`all 30 cities in ${state.year}`, "warming →"], early ? "end" : "start");

  S.gDots.selectAll("circle").data(placed, d => d.city)
    .join(enter => cityDots(enter)
      .attr("cx", d => d.sx).attr("cy", d => d.sy).attr("r", R).attr("fill", d => S.color(d.v)))
    .classed("is-selected", d => d.city === state.city)
    .transition(t)
    .attr("cx", d => d.sx).attr("cy", d => d.sy).attr("fill", d => S.color(d.v));
}

// Play runs the year from 1950 (or wherever the slider is) to 2100, one year per tick
const PLAY_MS = 60;
let playTimer = null;

function setYear(y, ms, ease) {
  state.year = y;
  document.getElementById("year").value = y;
  document.getElementById("year-out").textContent = y;
  updateMap(ms, ease);
}

function playButton(on) {
  const b = document.getElementById("play");
  b.innerHTML = on ? "&#10074;&#10074; Pause" : "&#9654; Start timer";
  b.setAttribute("aria-label", on ? "Pause" : "Play years 1950 to 2100");
  b.classList.toggle("is-on", on);
}

// the stove roars while the timer runs, louder on high heat
let playFire = null;
function stopPlay() {
  if (playTimer) { playTimer.stop(); playTimer = null; }
  if (playFire) { playFire.stop(); playFire = null; }
  playButton(false);
}

function startPlay() {
  // from the default 2095, or anywhere near the end, Play means "run the whole century"
  if (state.year >= 2090) setYear(1950, 0);
  playButton(true);
  playFire = sfx.fire(Infinity, state.scenario === "ssp585" ? 0.9 : 0.45);
  playTimer = d3.interval(() => {
    if (state.year >= 2100) return stopPlay();
    setYear(state.year + 1, PLAY_MS, d3.easeLinear);
  }, PLAY_MS);
}

// Out of the oven: the dish served on plates, each browned to the warming it stands for.
// Two plates on the savings slide (high heat, low heat), one per model on the four ovens
// slide, and the finished dish with cutlery on the chef's note.
const FORK = `<svg class="cutlery" viewBox="0 0 14 70" aria-hidden="true"><path d="M3 3v16M7 3v16M11 3v16M3 19q4 7 8 0M7 22v45"/></svg>`;
const KNIFE = `<svg class="cutlery" viewBox="0 0 14 70" aria-hidden="true"><path class="blade" d="M5 36V4q9 6 4 32z"/><path d="M7 36v31"/></svg>`;
const SMOKE = '<div class="smoke" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>';
function plate({ v, title, cls = "", color, cutlery = false, steam = false }) {
  const cook = cookOf(v).toFixed(3);
  // smoke rises off any plate that came out well done or worse, thicker the more burnt
  const dish = `<div class="plate" style="--cook:${cook}">` +
    (steam ? '<div class="steam"><i></i><i></i><i></i></div>' : "") + SMOKE +
    `<span class="plate-food" style="--cook:${cook}">${dishOf(state.city)[0]}</span></div>`;
  return `<div class="plate-set ${cls}">` +
    (cutlery ? `<div class="setting">${FORK}${dish}${KNIFE}</div>` : dish) +
    `<p class="tent"${color ? ` style="--tent:${color}"` : ""}><b>${title}</b>` +
    `<span>+${v.toFixed(1)}° · ${donenessOf(v)}</span></p></div>`;
}
function renderPlates() {
  const c = focusCity();
  if (!c) return;
  const hi = endAvg(path(c.city, "ssp585")), lo = endAvg(path(c.city, "ssp126"));
  const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  set("plates-saves",
    plate({ v: hi, title: "High heat", color: seriesColor(2), cutlery: true, steam: true }) +
    `<p class="saved hand">saves<br><b>${(hi - lo).toFixed(1)}°</b></p>` +
    plate({ v: lo, title: "Turned down", color: seriesColor(1), cutlery: true }));
  set("plates-ovens", MODELS
    .map((m, i) => ({ m, i, v: endAvg(path(c.city, "ssp585", m)) }))
    .map(d => plate({ v: d.v, title: d.m, color: modelColor(d.i), cls: "small" })).join(""));
  set("plates-final", plate({ v: hi, title: `${c.city}, 2100`, cls: "big", cutlery: true, steam: true }) +
    `<p class="bon hand">Bon appétit?</p>`);
}

function draw() {
  renderDoneness();
  renderPlates();
  drawGuess();
  mapChart();

  const meanHi = path(null, "ssp585");

  const cityHi = path(state.city, "ssp585"), cityLo = path(state.city, "ssp126");
  lineChart("#chart-city", 300, [
    { name: state.city, color: seriesColor(2), values: cityHi },
    { name: state.city, color: seriesColor(1), values: cityLo, label: false },
    { name: "30-city mean", color: css("--muted"), dash: "4 3", values: meanHi }
  ], {
    yLabel: `${state.city}: °C warmer than 1981 to 2010, low and high emissions`,
    doneness: true,
    annotate: c => {
      const hi = endAvg(cityHi), lo = endAvg(cityLo);
      gapBracket(c, hi, lo, ["low emissions", `saves ${(hi - lo).toFixed(1)}°`]);
    }
  });

  const allModels = MODELS.map((m, i) => ({
    name: m, color: modelColor(i), values: path(state.city, "ssp585", m)
  }));
  const span = d3.extent(allModels.flatMap(s => s.values), d => d.y);
  const shown = allModels.filter(s => state.models.has(s.name));

  lineChart("#chart-models", 320, shown, {
    yLabel: `${state.city}: °C warmer than 1981 to 2010, high emissions, by model`, yDomain: span, doneness: true,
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
      // (below the "history | projections" labels, which share the top row)
      const ny = 22, nx = c.x(2072);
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
  }, ovenIcon);
}

// the data can come back from the cache before the later scripts (guess, story, deck)
// have run, so setup also waits for the page to finish parsing
const pageReady = new Promise(r => document.readyState === "loading"
  ? document.addEventListener("DOMContentLoaded", r, { once: true }) : r());

Promise.all([
  d3.csv("data/city_temps.csv", d3.autoType),
  d3.json("data/world_countries.json"),
  pageReady
]).then(([rows, world]) => {
  prepare(rows, world);

  const picks = d3.selectAll("select.city-pick");
  picks.selectAll("option")
    .data(D.cities.map(c => c.city).sort(d3.ascending))
    .join("option").attr("value", d => d).text(d => d);
  picks.property("value", state.city);
  picks.on("change", e => setCity(e.target.value));
  fitHeroPick();
  renderDish();

  initGuess();

  const slider = document.getElementById("year");
  // dragging takes over from Play; a short transition smooths the jumps between years
  slider.oninput = e => { stopPlay(); setYear(+e.target.value, 120); };
  document.getElementById("play").onclick = () => (playTimer ? stopPlay() : startPlay());
  document.querySelectorAll("input[name=scen]").forEach(r => {
    r.onchange = e => { state.scenario = e.target.value; updateMap(500); sfx.tick(); };
  });
  // the stove knob is a big target for the same two radios: a click turns it to the other side
  document.getElementById("knob").onclick = () => {
    const other = document.querySelector(`input[name=scen]:not([value=${state.scenario}])`);
    other.checked = true;
    other.dispatchEvent(new Event("change"));
  };

  draw();
  initScrolly();
  deck.ready();

  let t;
  const redraw = () => { clearTimeout(t); t = setTimeout(draw, 150); };
  addEventListener("resize", redraw);
});
