// Souvenir magnets for the fridge door, drawn like the ones sold in gift shops: a die-cut
// retro state outline, resin landmarks on a name plate, a gold enamel frame with a charm
// hanging off it, a ceramic badge. main.js makes them draggable and pickable.

(() => {
  // a fixed scatter of glitter, so the Sydney frame sparkles the same way every time
  const glitter = (x0, y0, w, h, n) => {
    let s = 7, out = "";
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < n; i++) {
      out += `<circle cx="${(x0 + rnd() * w).toFixed(1)}" cy="${(y0 + rnd() * h).toFixed(1)}" r="${(0.4 + rnd() * 0.7).toFixed(2)}" fill="#fff" opacity="${(0.4 + rnd() * 0.5).toFixed(2)}"/>`;
    }
    return out;
  };

  // New York: the state cut out of cream board, a blue edge and a red line, "Love from"
  const NY_STATE = "M8 70 L24 54 L44 52 L56 44 L64 32 L80 28 L90 12 L112 6 L118 30 L120 58 L124 80 L126 90 L146 92 L130 102 L112 100 L102 94 L98 82 L84 78 L58 80 L30 82 L12 86 Z";
  const newYork = `
    <svg viewBox="-4 -4 160 118">
      <path d="${NY_STATE}" transform="translate(2 4)" fill="#9c8760" stroke="#9c8760" stroke-width="15" stroke-linejoin="round"/>
      <path d="${NY_STATE}" fill="#efe2c2" stroke="#efe2c2" stroke-width="15" stroke-linejoin="round"/>
      <path d="${NY_STATE}" fill="#f8f0dc" stroke="#2b4f9b" stroke-width="6" stroke-linejoin="round"/>
      <path d="${NY_STATE}" fill="#f8f0dc" stroke="#c8343a" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M94 30v-9l7-6 7 6v9z" fill="#c8343a"/><path d="M98 30v-6h6v6" fill="none" stroke="#f8f0dc" stroke-width="1"/>
      <g fill="#2b4f9b">${[16, 22, 28, 34, 40].map((x, i) => `<path d="M${x} 84 l3.2 -${7 + (i % 2) * 3} l3.2 ${7 + (i % 2) * 3}z"/>`).join("")}</g>
      <g fill="#c8343a">${[[84, 70, 4, 9], [89, 64, 4, 15], [94, 67, 3, 12], [98, 61, 4, 18]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join("")}</g>
      <path d="M74 54C56 42 58 24 74 33C90 24 92 42 74 54Z" fill="#c8343a"/>
      <text class="mg-display" x="52" y="47" font-size="23" fill="#2b4f9b" stroke="#f8f0dc" stroke-width="3" paint-order="stroke" transform="rotate(-8 70 40)">Love</text>
      <text class="mg-hand" x="66" y="61" font-size="13" fill="#c8343a">from</text>
      <text class="mg-display" x="13" y="79" font-size="15" fill="#c8343a" stroke="#f8f0dc" stroke-width="3" paint-order="stroke" transform="rotate(-5 50 72)">NEW YORK</text>
      <g fill="#2b4f9b">
        <path d="M107 90h15v-7h-15z"/><path d="M110 83l1.6-20h4.8l1.6 20z"/>
        <circle cx="114" cy="59.5" r="3"/><path d="M110.5 57.5l-2-3M114 56v-3.5M117.5 57.5l2-3" stroke="#2b4f9b" stroke-width="1.2"/>
        <path d="M116.5 64l3.5-14" stroke="#2b4f9b" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <path d="M120 50c-2.4-2-1.4-5 0-7 1.4 2 2.4 5 0 7z" fill="#e0a526"/>
    </svg>`;

  // Tokyo: a resin pagoda among cherry blossom, on a two-tone name plate
  let tiers = "";
  for (let i = 0; i < 5; i++) {
    const y = 86 - 15 * i, w = 70 - 10 * i, bw = w * 0.5;
    tiers += `<rect x="${55 - bw / 2}" y="${y + 2}" width="${bw}" height="11" fill="#c8302c"/>` +
      `<g fill="#f3e9dc">${[-0.28, 0, 0.28].map(f => `<rect x="${(55 + f * bw - 1.3).toFixed(1)}" y="${y + 5}" width="2.6" height="4"/>`).join("")}</g>`;
  }
  for (let i = 0; i < 5; i++) {
    const y = 86 - 15 * i, w = 70 - 10 * i;
    tiers += `<path d="M${55 - w / 2} ${y + 2}Q${55 - w / 2 + 5} ${y - 1} ${55 - w * 0.27} ${y - 6}H${55 + w * 0.27}Q${55 + w / 2 - 5} ${y - 1} ${55 + w / 2} ${y + 2}Z" fill="#4b4b52" stroke="#8d8d95" stroke-width="0.8"/>`;
  }
  const blossom = (cx, cy) => [[0, 0, 13], [-9, 7, 10], [8, 8, 11], [-4, -10, 9], [9, -7, 8]]
    .map(([dx, dy, r], i) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="${r}" fill="${i % 2 ? "#e8a1b6" : "#f4c6d4"}"/>`).join("") +
    [[-5, -2], [3, 4], [6, -5], [-8, 6], [0, -9]].map(([dx, dy]) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="1.3" fill="#fff"/>`).join("");
  const tokyo = `
    <svg viewBox="0 0 110 132">
      ${blossom(22, 72)}${blossom(88, 70)}
      <rect x="53.5" y="2" width="3" height="24" fill="#d6a73a"/>
      <g stroke="#9c7420" stroke-width="1">${[8, 12, 16, 20].map(y => `<path d="M52.5 ${y}h5"/>`).join("")}</g>
      ${tiers}
      <rect x="14" y="103" width="84" height="25" rx="2" fill="#3e3f44"/>
      <rect x="14" y="100" width="40" height="25" rx="2" fill="#f6f2ea"/>
      <rect x="54" y="100" width="42" height="25" rx="2" fill="#62646b"/>
      <text x="34" y="118" font-size="14" text-anchor="middle" fill="#c8302c" font-family="'Hiragino Mincho ProN','Yu Mincho',serif" font-weight="700">東京</text>
      <text class="mg-serif" x="75" y="111.5" font-size="8.5" text-anchor="middle" fill="#fff">Tokyo</text>
      <text class="mg-serif" x="75" y="121" font-size="8.5" text-anchor="middle" fill="#fff">Japan</text>
    </svg>`;

  // Sydney: a gilt frame of wildflowers round a glittering harbour, a ribbon, a charm below
  const flower = (x, y, c) => `<g>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="${x}" cy="${y - 3}" rx="2" ry="3.2" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join("")}<circle cx="${x}" cy="${y}" r="1.6" fill="#f2c94c"/></g>`;
  const sydney = `
    <svg viewBox="0 0 100 160">
      <defs>
        <linearGradient id="mg-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7dc8a"/><stop offset="0.5" stop-color="#d4a443"/><stop offset="1" stop-color="#a87a26"/></linearGradient>
        <linearGradient id="mg-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5cc3bd"/><stop offset="1" stop-color="#2f9a98"/></linearGradient>
      </defs>
      <path d="M38 8Q50 -4 62 8Z" fill="url(#mg-gold)" stroke="#8c6420" stroke-width="1"/>
      <rect x="4" y="6" width="92" height="104" rx="8" fill="url(#mg-gold)" stroke="#8c6420" stroke-width="1.5"/>
      <rect x="14" y="16" width="72" height="66" rx="3" fill="url(#mg-sea)" stroke="#8c6420" stroke-width="1"/>
      ${glitter(15, 17, 70, 40, 34)}
      <path d="M14 58Q31 36 48 58" fill="none" stroke="#dfe6e8" stroke-width="2"/><path d="M14 58H48" stroke="#dfe6e8" stroke-width="1.2"/>
      <rect x="44" y="68" width="40" height="4" fill="#e6dcc6"/>
      <path d="M46 68Q54 50 64 68Z" fill="#fbfbf8" stroke="#bdb6a8" stroke-width="0.6"/>
      <path d="M56 68Q65 44 76 68Z" fill="#fbfbf8" stroke="#bdb6a8" stroke-width="0.6"/>
      <path d="M67 68Q74 54 83 68Z" fill="#fbfbf8" stroke="#bdb6a8" stroke-width="0.6"/>
      <rect x="14" y="72" width="72" height="10" fill="#1f6f74"/>
      <path d="M24 77h16l-3 4H27z" fill="#2f8a4d"/><rect x="28" y="74" width="8" height="3" fill="#f3ead2"/>
      ${flower(11, 14, "#f29bb8")}${flower(89, 14, "#b98be0")}${flower(10, 46, "#6fa8e8")}${flower(90, 40, "#f29bb8")}
      <ellipse cx="13" cy="74" rx="5" ry="6.5" fill="#d8443a"/>${flower(88, 70, "#f2d04c")}
      <path d="M2 86H98L93 93L98 100H2L7 93Z" fill="#f5ead0" stroke="#8c6420" stroke-width="1"/>
      <text class="mg-serif" x="50" y="97" font-size="11.5" letter-spacing="2.5" text-anchor="middle" fill="#3b2a12" font-weight="700">SYDNEY</text>
      <g class="mg-charm">
        <circle cx="50" cy="113" r="3" fill="none" stroke="#c9952e" stroke-width="1.6"/>
        <circle cx="50" cy="119" r="2.6" fill="none" stroke="#c9952e" stroke-width="1.4"/>
        <text x="50" y="143" font-size="23" text-anchor="middle">🦘</text>
      </g>
    </svg>`;

  // Paris: a bronze resin Eiffel Tower against a pastel sky, a red ribbon at its feet
  const paris = `
    <svg viewBox="0 0 100 128">
      <defs>
        <linearGradient id="mg-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fc3e6"/><stop offset="1" stop-color="#f6d3de"/></linearGradient>
        <linearGradient id="mg-bronze" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3b3027"/><stop offset="0.45" stop-color="#8a6a45"/><stop offset="1" stop-color="#2f261f"/></linearGradient>
      </defs>
      <ellipse cx="50" cy="58" rx="40" ry="50" fill="#8f8270" transform="translate(2 3)"/>
      <ellipse cx="50" cy="58" rx="40" ry="50" fill="url(#mg-sky)" stroke="#f3ead8" stroke-width="5"/>
      <ellipse cx="28" cy="36" rx="10" ry="4" fill="#fff" opacity="0.85"/><ellipse cx="72" cy="28" rx="8" ry="3.4" fill="#fff" opacity="0.85"/>
      <path d="M50 8L52 34H56L58 58H63L75 100H66Q50 80 34 100H25L37 58H42L44 34H48Z" fill="url(#mg-bronze)" stroke="#2a211a" stroke-width="0.8"/>
      <rect x="42" y="33" width="16" height="3" fill="#d6a73a"/><rect x="35" y="57" width="30" height="4" fill="#d6a73a"/>
      <g stroke="#d6a73a" stroke-width="0.6" opacity="0.7"><path d="M45 38L55 54M55 38L45 54M40 63L60 92M60 63L40 92"/></g>
      <path d="M8 98H92L87 106L92 114H8L13 106Z" fill="#c23a3a" stroke="#8e2424" stroke-width="1"/>
      <text class="mg-display" x="50" y="111" font-size="12" letter-spacing="1.5" text-anchor="middle" fill="#fff8ec">PARIS</text>
    </svg>`;

  // Cairo: sandstone pyramids and a palm, a lapis plate edged in gold
  const pyramid = (x, top, half, base) =>
    `<path d="M${x} ${top}L${x - half} ${base}H${x}Z" fill="#ecca8c"/><path d="M${x} ${top}L${x + half} ${base}H${x}Z" fill="#b98d4c"/>` +
    `<g stroke="rgba(0,0,0,0.13)" stroke-width="0.6">${[0.3, 0.5, 0.7, 0.85].map(f => {
      const y = top + (base - top) * f, d = half * f; return `<path d="M${x - d} ${y}H${x + d}"/>`;
    }).join("")}</g>`;
  const cairo = `
    <svg viewBox="0 0 132 100">
      <path d="M6 78Q10 42 40 32L66 6L92 32Q122 42 126 78Q128 94 112 94H20Q4 94 6 78Z" transform="translate(2 3)" fill="#9b7b48"/>
      <path d="M6 78Q10 42 40 32L66 6L92 32Q122 42 126 78Q128 94 112 94H20Q4 94 6 78Z" fill="#e2c48a" stroke="#c9a463" stroke-width="1"/>
      <circle cx="102" cy="24" r="8" fill="#f2a33a"/>
      ${pyramid(66, 12, 30, 74)}${pyramid(32, 42, 17, 74)}${pyramid(102, 46, 15, 74)}
      <path d="M17 74q-1-12 2-22" stroke="#7a5230" stroke-width="2.2" fill="none"/>
      <g fill="#3d8a4a"><path d="M19 52q-9-3-13 3q7-1 13-3z"/><path d="M19 52q9-4 13 2q-7-1-13-2z"/><path d="M19 52q-4-8-11-8q5 4 11 8z"/><path d="M19 52q3-8 10-8q-5 4-10 8z"/></g>
      <text x="117" y="73" font-size="17" text-anchor="middle">🐫</text>
      <rect x="14" y="74" width="104" height="17" rx="3" fill="#1f4f8f" stroke="#d6a73a" stroke-width="1.5"/>
      <text class="mg-serif" x="66" y="86.5" font-size="10" letter-spacing="1.6" text-anchor="middle" fill="#f2cf6b" font-weight="700">CAIRO · EGYPT</text>
    </svg>`;

  // Reykjavik: a round ceramic badge, the northern lights over Hallgrimskirkja
  const reykjavik = `
    <svg viewBox="0 0 110 110">
      <defs>
        <linearGradient id="mg-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#081a33"/><stop offset="1" stop-color="#21406a"/></linearGradient>
        <linearGradient id="mg-aurora" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ef0a6" stop-opacity="0"/><stop offset="0.6" stop-color="#5ef0a6" stop-opacity="0.85"/><stop offset="1" stop-color="#b6ffcf" stop-opacity="0.2"/></linearGradient>
        <clipPath id="mg-inner"><circle cx="55" cy="55" r="35"/></clipPath>
        <path id="mg-top" d="M15 55A40 40 0 0 1 95 55"/>
        <path id="mg-bot" d="M10 55A45 45 0 0 0 100 55"/>
      </defs>
      <circle cx="57" cy="58" r="52" fill="#8a8478"/>
      <circle cx="55" cy="55" r="52" fill="#f4efe6"/>
      <circle cx="55" cy="55" r="49" fill="#22406e"/>
      <g clip-path="url(#mg-inner)">
        <rect x="20" y="20" width="70" height="70" fill="url(#mg-night)"/>
        <path d="M18 52Q34 28 52 44T92 34V60Q72 54 52 64T18 66Z" fill="url(#mg-aurora)"/>
        <path d="M18 40Q40 22 60 34T92 24V36Q70 36 56 44T18 50Z" fill="url(#mg-aurora)" opacity="0.6"/>
        ${[[30, 28], [44, 24], [70, 26], [80, 44], [36, 40], [62, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.8" fill="#fff"/>`).join("")}
        <path d="M20 82Q40 72 55 76T92 74V92H20Z" fill="#0d1726"/>
        <g fill="#ece7dd">
          <path d="M55 30L58.5 46V80H51.5V46Z"/>
          <rect x="45.5" y="56" width="6" height="24"/><rect x="41" y="62" width="4.5" height="18"/><rect x="37" y="68" width="4" height="12"/>
          <rect x="58.5" y="56" width="6" height="24"/><rect x="64.5" y="62" width="4.5" height="18"/><rect x="69" y="68" width="4" height="12"/>
        </g>
      </g>
      <circle cx="55" cy="55" r="35" fill="none" stroke="#f4efe6" stroke-width="1.5"/>
      <text class="mg-serif" font-size="10.5" font-weight="700" letter-spacing="3" fill="#f4efe6"><textPath href="#mg-top" startOffset="50%" text-anchor="middle">REYKJAVIK</textPath></text>
      <text class="mg-serif" font-size="8" font-weight="700" letter-spacing="3" fill="#9fd3f0"><textPath href="#mg-bot" startOffset="50%" text-anchor="middle">ICELAND</textPath></text>
    </svg>`;

  const ART = {
    "New York": [newYork, 150], "Tokyo": [tokyo, 96], "Paris": [paris, 92],
    "Sydney": [sydney, 90], "Cairo": [cairo, 128], "Reykjavik": [reykjavik, 104]
  };
  document.querySelectorAll(".souvenir").forEach(m => {
    const art = ART[m.dataset.city];
    if (!art) return;
    m.innerHTML = art[0];
    m.style.setProperty("--w", `${art[1]}px`);
  });
})();
