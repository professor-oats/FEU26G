/* yo */
/* January 20, 2017 */

/* We will see if we can get accident reports from api.trafa.se
*  Kan testa att få ut matchande på Vägtrafikskador för varje årtal sedan 2017 fram till i år
*  och sedan göra en Frappe Chart på det som visar antal per år i stapel eller en linjegraf med punkttopp
*  upp och ner
 */

// PREFLIGHT

const ANALYS_API_URL = "https://api.trafa.se/api/data"
let severityLevel = "dsl";

// HELPERS

function updateUrl(changes) {
  const url = new URL(window.location);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  history.replaceState(null, "", url);
}

function restoreFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has("min-year") || !params.has("max-year")) return;

  const listYearsForm = document.querySelector("#list-years");

  listYearsForm.elements["min-year"].value = params.get("min-year");
  listYearsForm.elements["max-year"].value = params.get("max-year");
  listYearsForm.elements["severe-only"].checked = params.get("severe-only") === "severe";

  const selected = Number(params.get("selected-year"));
  chartState.selectedYear = Number.isInteger(selected) && selected > 0 ? selected : null;

  runReport();
}

// FUNCTIONS

async function getAccidentsData() {
  const listYears = document.querySelector("#list-years");
  const yearError = document.querySelector("#year-error");
  const minYear = Number(listYears.elements[0].value);
  const maxYear = Number(listYears.elements[1].value);

  if (minYear > maxYear) {
    yearError.textContent = "! Year from: Must be less or equal to Year to:"
    yearError.classList.add("error");
    return;
  }

  yearError.textContent = "";
  yearError.classList.remove("error");

  const years = Array.from(
    { length: maxYear - minYear + 1 },
    (_, k) => minYear + k
  );

  const params = new URLSearchParams({
    query: `t1004|antolyck${severityLevel}|ar:${years.join(",")}`,
    lang: "SV",
  });

  let accidentsAmountList = years.map(() => null);

  try {
    const response = await fetch(`${ANALYS_API_URL}?${params}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Trafa request failed: ${response.status}`);
    }

    const data = await response.json();

    const byYear = Object.fromEntries(
      (data.Rows ?? []).map((row) => [
        Number(row.Cell.find((c) => c.Column === "ar")?.Value),
        Number(row.Cell.find((c) => c.IsMeasure)?.Value),
      ])
    );

    accidentsAmountList = years.map((y) => byYear[y] ?? null);

  } catch (error) {
    console.error("Failed to fetch accident data: ", error);
  }


  return { years, accidentsAmountList };
}

function getAccidentsSinceTrump() {

}

/* Detta görs enkelt med reduce på accidentsAmountList */

function calculateMeanValueAccidents(accidentsList) {
  const numbers = accidentsList.filter((v) => typeof v === "number" && !Number.isNaN(v));
  if (numbers.length === 0) return null;

  const sum = numbers.reduce((total, value) => total + value, 0);
  return sum / numbers.length;
}

// LISTENERS

const severityCheckbox = document.querySelector("#severe-only");

severityCheckbox.addEventListener("change", () => {
  if(severityCheckbox.checked) {
    severityLevel = "ds";
  }
  else {
    severityLevel = "dsl";
  }
});

const listYearsForm = document.querySelector("#list-years");

async function runReport() {
  const result = await getAccidentsData();
  if (!result) return; // validation failed

  updateUrl({
    "min-year": listYearsForm.elements["min-year"].value,
    "max-year": listYearsForm.elements["max-year"].value,
    "severe-only": listYearsForm.elements["severe-only"].checked ? "severe" : "",
  });

  populateChart(result.years, result.accidentsAmountList);
}

listYearsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  chartState.selectedYear = null;    // a new query starts with nothing selected
  updateUrl({ "selected-year": null });
  await runReport();
});

// BAR INFO

const barInfo = document.querySelector("#bar-info");
const barsGroup = document.querySelector(".chart .bars");

function showBarInfo(bar) {
  barsGroup.querySelector(".bar.selected")?.classList.remove("selected");
  bar.classList.add("selected");

  const value = Number(bar.dataset.value).toLocaleString("sv-SE");
  barInfo.textContent = `${bar.dataset.year}: ${value} accidents`;
  barInfo.hidden = false;
}

function selectBar(bar) {
  chartState.selectedYear = Number(bar.dataset.year);
  updateUrl({ "selected-year": bar.dataset.year });
  showBarInfo(bar);
}

barsGroup.addEventListener("click", (event) => {
  const bar = event.target.closest(".bar");
  if (bar) selectBar(bar);
});

barsGroup.addEventListener("keydown", (event) => {
  const bar = event.target.closest(".bar");
  if (bar && event.key === "Enter") selectBar(bar);
});

// CHART RENDER - AI Assisted to get it working, will provide a complementary snippet of
// Adding HTML as template strings separately for sake of assignment

const CHART = {
  left: 50,         // x of the y-axis
  bottom: 370,      // y of the x-axis
  plotHeight: 355,  // 370 − 15 (where the 30000 label sits)
  slot: 19,         // horizontal space per year
  barWidth: 15,
  rightPad: 10,
  maxValue: 30000,
  maxVisible: 40,
  minVisible: 5,
};

const chartState = { years: [], values: [], start: 0, pageSize: CHART.maxVisible };

function getPageSize() {
  const container = document.querySelector(".center-me");
  const available = container.clientWidth - 32; // .center-me has 1rem padding each side
  const fits = Math.floor((available - CHART.left - CHART.rightPad) / CHART.slot);
  return Math.min(CHART.maxVisible, Math.max(CHART.minVisible, fits));
}

function clampStart(start) {
  const maxStart = Math.max(0, chartState.years.length - chartState.pageSize);
  return Math.min(Math.max(start, 0), maxStart);
}

function renderChart() {
  const { years, values, start, pageSize } = chartState;
  const visibleYears = years.slice(start, start + pageSize);
  const visibleValues = values.slice(start, start + pageSize);
  const right = CHART.left + CHART.slot * visibleYears.length;

  const svg = document.querySelector(".chart");
  svg.setAttribute("width", right + CHART.rightPad);
  svg.querySelector("#yGrid line").setAttribute("x2", right);

  const xGridLine = svg.querySelector("#xGrid line");
  xGridLine.setAttribute("x1", CHART.left);
  xGridLine.setAttribute("x2", CHART.left);

  const yGridLine = svg.querySelector("#yGrid line");
  yGridLine.setAttribute("x1", CHART.left);
  yGridLine.setAttribute("x2", right);

  svg.querySelectorAll(".y-labels text:not(.label-title)").forEach((t) => {
    t.setAttribute("x", CHART.left - 10);
  });

  const [titleTop, titleBottom] = svg.querySelectorAll(".y-labels .label-title");
  titleTop.setAttribute("x", CHART.left + 54);    // keeps them where they are now, relative to the axis
  titleBottom.setAttribute("x", CHART.left + 60);

  let labelsHtml = "";
  let barsHtml = "";

  visibleYears.forEach((year, i) => {
    const x = CHART.left + CHART.slot * i + 2;
    const cx = x + CHART.barWidth / 2;
    labelsHtml += `<text transform="translate(${cx},385) rotate(-45)">${year}</text>`;

    const v = visibleValues[i];
    if (v == null) return; // no data: leave the slot empty

    const h = (Math.min(v, CHART.maxValue) / CHART.maxValue) * CHART.plotHeight;
    const y = CHART.bottom - h;
    barsHtml +=
      `<g class="bar" data-year="${year}" data-value="${v}" tabindex="0">` +
      `<rect width="${CHART.barWidth}" height="${h}" x="${x}" y="${y}"></rect>` +
      `<text transform="translate(${cx},${y - 5}) rotate(-90)">${v.toLocaleString("sv-SE")}</text></g>`;
  });

  labelsHtml += `<text x="${(CHART.left + right) / 2}" y="440" class="label-title">Year</text>`;
  svg.querySelector(".x-labels").innerHTML = labelsHtml;
  svg.querySelector(".bars").innerHTML = barsHtml;

  const selectedBar = svg.querySelector(`.bar[data-year="${chartState.selectedYear}"]`);
  if (selectedBar) showBarInfo(selectedBar);
  else barInfo.hidden = true;

  updateChartNav();
}

function updateChartNav() {
  const { years, start, pageSize } = chartState;
  const end = Math.min(start + pageSize, years.length);

  document.querySelector(".chart-nav").hidden = years.length <= pageSize;
  document.querySelector("#chart-prev").disabled = start === 0;
  document.querySelector("#chart-next").disabled = end >= years.length;
  document.querySelector("#chart-range").textContent =
    years.length ? `${years[start]}–${years[end - 1]}` : "";
}

function populateChart(years, values) {
  chartState.years = years;
  chartState.values = values;
  chartState.pageSize = getPageSize();

  const idx = years.indexOf(chartState.selectedYear);
  chartState.start = idx === -1
    ? 0
    : clampStart(Math.floor(idx / chartState.pageSize) * chartState.pageSize);

  renderChart();
}

function moveChart(direction) {
  chartState.start = clampStart(chartState.start + direction * chartState.pageSize);
  renderChart();
}

document.querySelector("#chart-prev").addEventListener("click", () => moveChart(-1));
document.querySelector("#chart-next").addEventListener("click", () => moveChart(1));

// Recalculate when the window size changes (e.g. phone rotated)
let resizeFrame;
window.addEventListener("resize", () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    const newSize = getPageSize();
    if (newSize === chartState.pageSize) return;
    chartState.pageSize = newSize;
    chartState.start = clampStart(chartState.start);
    renderChart();
  });
});

// RUN

restoreFromUrl();

// UNTIL NEXT ACCIDENT TIMER
// Optional if anyone want to take the mean of latest 10 years as average
// and countdown until next estimated traffic accident

// Rate: 20,000 / 365 per day => 86,400s / 54.7945... = 1,576.8 seconds per accident
// !! SET THE RATE TO THE ESTIMATED AVERAGE
// Let user decide if he wants to display the timer

/*
const INTERVAL_MS = (86400 / (20000 / 365)) * 1000; // 1,576,800 ms (~26m 16.8s)

function getCountdownState() {
  const now = new Date();

  // Find midnight start of today
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msSinceMidnight = now.getTime() - startOfDay;

  // Remaining time until the current interval completes
  const msIntoInterval = msSinceMidnight % INTERVAL_MS;
  const msRemaining = Math.max(0, INTERVAL_MS - msIntoInterval);

  // How many estimated incidents have occurred today so far
  const accidentsToday = Math.floor(msSinceMidnight / INTERVAL_MS);

  // Breakdown into hours, minutes, seconds
  const totalSeconds = Math.floor(msRemaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    accidentsToday
  };
}

function updateDisplay() {
  const { hours, minutes, seconds, accidentsToday } = getCountdownState();

  // Update target DOM elements
  const timerElement = document.getElementById('timer');
  const counterElement = document.getElementById('accident-count');

  if (timerElement) {
    timerElement.textContent = `${hours}:${minutes}:${seconds}`;
  }
  if (counterElement) {
    counterElement.textContent = accidentsToday;
  }
}

// Tick every second
setInterval(updateDisplay, 1000);
updateDisplay();

 */

// SKULL MODEL from Luke Stark
// https://starkcrafts.itch.io/psx-skull
// https://www.youtube.com/@StarkCraftsYT

// FOLLOWING CODE IS 'COSMETICS' APPLIED WITH THE HELP OF AI AND NOT PART
// OF THE ASSIGNMENT

// ALL CREDITS GO TO THE RIGHTFUL MODEL CREATOR

/* ==========================================================================
   Skull over the Styx — dependency-free PS1-style renderer on a 2D canvas.
   - Loads the PSX Bone Skull OBJ (118 tris) and its 128px texture
   - Affine texture mapping per triangle (the authentic PS1 warp), nearest filtering
   - Pre-baked lighting levels, 15-bit colour, low internal resolution, vertex snapping
   - Looks at the pointer, but only within the cone *below* the skull
   - Orange smoke flowing through a curl-noise field and around the skull
   ========================================================================== */

(async () => {
  const canvas = document.getElementById('skull');
  const ctx = canvas.getContext('2d');

  // ---- Config ------------------------------------------------------------
  const CFG = {
    objUrl: null,          // e.g. 'models/PSX_BoneSkull.obj'  (null = embedded)
    textureUrl: null,      // e.g. 'models/BoneSkull_128px.png' (null = embedded)
    width: 320, height: 300,
    pixelScale: 0.5,       // internal resolution (0.5 = chunky PS1 pixels, 1 = crisp)
    vertexSnap: true,      // PS1-style vertex wobble
    colorBits: 5,          // bits per channel (5 = PS1 15-bit colour, 8 = off)
    headY: 122,            // skull centre on the canvas (CSS px)
    headHeight: 2.15,      // model size in scene units
    focal: 420, camDist: 5,
    lookDepth: 600,        // virtual distance (px) from screen to the skull's eyes
    maxYaw: 0.7,           // radians left/right
    maxPitchDown: 0.45,    // radians looking down
    minPitch: -0.05,       // never looks up more than this
    idleTarget: { x: 0, y: 120 }, // where it rests its gaze (offset from skull, px)
    rollFactor: 0.2,       // head tilts into the turn
    eyeGlow: true,
    smoke: 90, sparks: 14,
  };
  const TEXTURE_DATA = 'data:image/png;base64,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';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) { CFG.smoke = 30; CFG.sparks = 4; }

  const W = CFG.width, H = CFG.height, PS = CFG.pixelScale;
  canvas.width = Math.round(W * PS);
  canvas.height = Math.round(H * PS);

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // ---- Load assets -------------------------------------------------------
  const objText = CFG.objUrl
    ? await (await fetch(CFG.objUrl)).text()
    : document.getElementById('skull-obj').textContent;
  const texImg = new Image();
  texImg.src = CFG.textureUrl || TEXTURE_DATA;
  await texImg.decode();
  const TW = texImg.width, TH = texImg.height;

  // ---- OBJ parsing -------------------------------------------------------
  const P = [], UV = [], faces = []; // faces: {v:[i,j,k], t:[[u,v]x3]}
  for (const line of objText.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') P.push([+p[1], +p[2], +p[3]]);
    else if (p[0] === 'vt') UV.push([+p[1] * TW, (1 - +p[2]) * TH]);
    else if (p[0] === 'f') {
      const idx = p.slice(1).map(s => s.split('/').map(n => parseInt(n, 10) - 1));
      for (let k = 1; k + 1 < idx.length; k++) { // fan-triangulate any n-gons
        const tri = [idx[0], idx[k], idx[k + 1]];
        faces.push({ v: tri.map(q => q[0]), t: tri.map(q => UV[q[1]]) });
      }
    }
  }

  // Centre and scale the model
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const v of P) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], v[i]); mx[i] = Math.max(mx[i], v[i]); }
  const scale = CFG.headHeight / (mx[1] - mn[1]);
  const ctr = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
  const NV = P.length, NF = faces.length;
  const base = new Float32Array(NV * 3);
  P.forEach((v, i) => { for (let k = 0; k < 3; k++) base[i * 3 + k] = (v[k] - ctr[k]) * scale; });

  // Find the jaw: the separate mesh piece that sits lowest
  const parent = P.map((_, i) => i);
  const find = a => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  for (const f of faces) { parent[find(f.v[1])] = find(f.v[0]); parent[find(f.v[2])] = find(f.v[0]); }
  const groups = new Map();
  for (let i = 0; i < NV; i++) { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  const isJaw = new Uint8Array(NV);
  let hinge = null;
  if (groups.size > 1) {
    const minY = ids => Math.min(...ids.map(i => base[i * 3 + 1]));
    const jaw = [...groups.values()].sort((a, b) => minY(a) - minY(b))[0];
    jaw.forEach(i => (isJaw[i] = 1));
    // Hinge at the top-back of the jaw
    hinge = { y: Math.max(...jaw.map(i => base[i * 3 + 1])), z: Math.min(...jaw.map(i => base[i * 3 + 2])) };
  }

  // Eye glow anchors on the painted sockets (normalised model space: ±1 = half the head height)
  const eyes = [-1, 1].map(s => [s * 0.22, 0.08, 0.74]);

  // ---- Pre-baked lighting -------------------------------------------------
  // Canvas can't tint a textured triangle cheaply, so bake the texture at a few
  // key-light × under-light levels and pick one per face. Very PS1.
  const KEY_LEVELS = 7, UNDER_LEVELS = 5;
  const qShift = 8 - CFG.colorBits;
  const variants = [];
  {
    const src = document.createElement('canvas'); src.width = TW; src.height = TH;
    const sctx = src.getContext('2d'); sctx.drawImage(texImg, 0, 0);
    const px = sctx.getImageData(0, 0, TW, TH).data;
    for (let k = 0; k < KEY_LEVELS; k++) {
      const row = [];
      for (let u = 0; u < UNDER_LEVELS; u++) {
        const key = k / (KEY_LEVELS - 1), under = u / (UNDER_LEVELS - 1);
        const mr = 0.22 + key * 0.95 + under * 1.05;
        const mg = 0.20 + key * 0.90 + under * 0.45;
        const mb = 0.26 + key * 0.80 + under * 0.08;
        const c = document.createElement('canvas'); c.width = TW; c.height = TH;
        const cc = c.getContext('2d'), img = cc.createImageData(TW, TH), d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          d[i]     = Math.min(255, px[i] * mr) >> qShift << qShift;
          d[i + 1] = Math.min(255, px[i + 1] * mg) >> qShift << qShift;
          d[i + 2] = Math.min(255, px[i + 2] * mb) >> qShift << qShift;
          d[i + 3] = px[i + 3] < 128 ? 0 : 255; // hard alpha cut-out, like the PS1
        }
        cc.putImageData(img, 0, 0);
        row.push(c);
      }
      variants.push(row);
    }
  }

  // ---- Sprites -----------------------------------------------------------
  function makeSprite(size, stops) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
    for (const [o, col] of stops) grad.addColorStop(o, col);
    g.fillStyle = grad; g.fillRect(0, 0, size, size);
    return c;
  }
  const smokeHot  = makeSprite(64, [[0, 'rgba(255,190,90,0.9)'], [0.35, 'rgba(255,120,30,0.45)'], [1, 'rgba(255,80,0,0)']]);
  const smokeCool = makeSprite(64, [[0, 'rgba(200,60,10,0.7)'], [0.45, 'rgba(120,25,5,0.3)'], [1, 'rgba(60,10,0,0)']]);
  const sparkSpr  = makeSprite(32, [[0, 'rgba(255,245,200,1)'], [0.3, 'rgba(255,170,60,0.8)'], [1, 'rgba(255,90,0,0)']]);
  const eyeSprite = makeSprite(64, [[0, 'rgba(255,250,220,1)'], [0.12, 'rgba(255,200,90,1)'], [0.4, 'rgba(255,110,20,0.55)'], [1, 'rgba(255,60,0,0)']]);

  // ---- Smoke: particles advected by a curl-noise flow field --------------
  const emitter = { x: W / 2, y: H - 34 };
  const skullCentre = { x: W / 2, y: CFG.headY };
  let time = 0;

  // Stream function; its curl is divergence-free, so the smoke swirls without bunching up.
  const psi = (x, y, t) =>
    Math.sin(x * 0.032 + t * 0.55) * Math.cos(y * 0.028 - t * 0.4) +
    0.6 * Math.sin((x + y) * 0.021 + t * 0.8) +
    0.35 * Math.cos(x * 0.058 - y * 0.043 - t * 1.05);
  function flow(x, y) {
    const e = 1.5, K = 420;
    const dpx = (psi(x + e, y, time) - psi(x - e, y, time)) / (2 * e);
    const dpy = (psi(x, y + e, time) - psi(x, y - e, time)) / (2 * e);
    let vx = dpy * K, vy = -dpx * K - 34; // swirl + steady rise
    // Part around the skull
    const dx = x - skullCentre.x, dy = y - skullCentre.y, d = Math.hypot(dx, dy) || 1, R = 95;
    if (d < R) { const k = (1 - d / R) * 90; vx += dx / d * k; vy += dy / d * k * 0.6; }
    return [vx, vy];
  }
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  function spawnSmoke(p, initial) {
    p.x = emitter.x + gauss() * 80; p.y = emitter.y + Math.random() * 12;
    p.vx = 0; p.vy = -20;
    p.max = 5 + Math.random() * 3;
    p.life = initial ? Math.random() * p.max : p.max;
    p.size = 9 + Math.random() * 8; p.grow = 30 + Math.random() * 22;
    p.front = Math.random() < 0.22;
    return p;
  }
  function spawnSpark(p, initial) {
    p.x = emitter.x + gauss() * 45; p.y = emitter.y;
    p.vx = 0; p.vy = -40;
    p.max = 1.6 + Math.random() * 1.6;
    p.life = initial ? Math.random() * p.max : p.max;
    p.size = 2 + Math.random() * 2.5;
    return p;
  }
  const smoke = Array.from({ length: CFG.smoke }, () => spawnSmoke({}, true));
  const sparks = Array.from({ length: CFG.sparks }, () => spawnSpark({}, true));

  function stepParticles(dt) {
    time += dt;
    for (const p of smoke) {
      p.life -= dt;
      if (p.life <= 0) { spawnSmoke(p, false); continue; }
      const [fx, fy] = flow(p.x, p.y);
      const k = Math.min(dt * 1.8, 1);              // inertia → long, lazy curls
      p.vx += (fx - p.vx) * k; p.vy += (fy - p.vy) * k;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (const p of sparks) {
      p.life -= dt;
      if (p.life <= 0 || p.y < -10) { spawnSpark(p, false); continue; }
      const [fx, fy] = flow(p.x, p.y);
      const k = Math.min(dt * 4, 1);
      p.vx += (fx * 1.3 - p.vx) * k; p.vy += (fy * 1.3 - 25 - p.vy) * k;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  if (!reduceMotion) for (let i = 0; i < 200; i++) stepParticles(1 / 30); // pre-warm

  function drawSmoke(front) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of smoke) {
      if (p.front !== front) continue;
      const k = 1 - p.life / p.max;
      const fade = Math.sin(Math.min(k * 4, 1) * Math.PI * 0.5) * Math.pow(1 - k, 0.8); // quick in, long out
      const s = p.size + p.grow * k;
      // fade out before the canvas edges so the smoke never shows a hard border
      const edge = clamp((p.y - s) / 70, 0, 1) * clamp((p.x - s) / 40, 0, 1) * clamp((W - p.x - s) / 40, 0, 1);
      const a = fade * edge * (front ? 0.3 : 0.5);
      ctx.globalAlpha = a * (1 - k * 0.8);
      ctx.drawImage(smokeHot, p.x - s, p.y - s, s * 2, s * 2);
      ctx.globalAlpha = a * k * 0.9;
      ctx.drawImage(smokeCool, p.x - s * 1.15, p.y - s * 1.15, s * 2.3, s * 2.3);
    }
    if (!front) {
      for (const p of sparks) {
        const k = 1 - p.life / p.max;
        ctx.globalAlpha = Math.sin(k * Math.PI) * (0.6 + 0.4 * Math.sin(time * 20 + p.max * 9)) * clamp(p.y / 60, 0, 1);
        ctx.drawImage(sparkSpr, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      }
    }
    ctx.restore();
  }

  // ---- Look-at state (damped springs) ------------------------------------
  const state = {
    yaw: 0, pitch: 0.2, roll: 0, vYaw: 0, vPitch: 0, vRoll: 0,
    tYaw: 0, tPitch: 0.2, jaw: 0.04, pointer: null,
  };
  function setTargetFrom(dx, dy) {
    const D = CFG.lookDepth;
    state.tYaw = clamp(Math.atan2(dx, D), -CFG.maxYaw, CFG.maxYaw);
    state.tPitch = clamp(Math.atan2(dy, Math.hypot(dx, D)), CFG.minPitch, CFG.maxPitchDown);
  }
  function updateTarget() {
    const r = canvas.getBoundingClientRect();
    const ex = r.left + W / 2, ey = r.top + CFG.headY;
    const p = state.pointer;
    // Only track inside the cone below the skull; otherwise rest the gaze on the chart.
    if (p && p.y > ey - 10) setTargetFrom(p.x - ex, p.y - ey);
    else setTargetFrom(CFG.idleTarget.x, CFG.idleTarget.y);
  }
  window.addEventListener('pointermove', e => { state.pointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.addEventListener('pointerleave', () => { state.pointer = null; });
  window.addEventListener('blur', () => { state.pointer = null; });

  function spring(val, vel, target, dt, k, c) {
    vel += (k * (target - val) - c * vel) * dt;
    return [val + vel * dt, vel];
  }

  // ---- Lighting ----------------------------------------------------------
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const L1 = norm([-0.5, 0.6, 0.62]);      // warm key from upper left
  const L2 = norm([0.05, -0.85, 0.45]);    // orange smoke glow from below
  const snap = CFG.vertexSnap ? v => Math.round(v * PS) / PS : v => v;

  // ---- Render buffers ----------------------------------------------------
  const tv = new Float32Array(NV * 3), sx = new Float32Array(NV), sy = new Float32Array(NV);
  const depth = new Float32Array(NF + 2), order = [];
  canvas.dataset.triangles = NF;

  let last = performance.now(), running = true;

  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;

    updateTarget();
    const k = reduceMotion ? 30 : 46, c = reduceMotion ? 11 : 9;
    [state.yaw, state.vYaw] = spring(state.yaw, state.vYaw, state.tYaw, dt, k, c);
    [state.pitch, state.vPitch] = spring(state.pitch, state.vPitch, state.tPitch, dt, k, c);
    const tRoll = -state.yaw * CFG.rollFactor * (0.5 + state.pitch) + (reduceMotion ? 0 : Math.sin(time * 0.9) * 0.025);
    [state.roll, state.vRoll] = spring(state.roll, state.vRoll, tRoll, dt, 28, 7);
    const speed = Math.abs(state.vYaw) + Math.abs(state.vPitch);
    const tJaw = reduceMotion ? 0.03 : 0.02 + 0.03 * (0.5 + 0.5 * Math.sin(time * 1.7)) + Math.min(speed * 0.08, 0.16);
    state.jaw += (tJaw - state.jaw) * Math.min(dt * 8, 1);

    const pulse = 0.85 + 0.15 * Math.sin(time * 2.1) + 0.05 * Math.sin(time * 7.3);
    const bob = reduceMotion ? 0 : Math.sin(time * 1.3) * 3.5;
    skullCentre.y = CFG.headY + bob;

    stepParticles(dt);

    ctx.setTransform(PS, 0, 0, PS, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false; // nearest-neighbour texels

    // Faint glow where the smoke rises from
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(emitter.x, emitter.y, 0, emitter.x, emitter.y, 130);
    g.addColorStop(0, `rgba(255,110,20,${0.28 * pulse})`); g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();

    drawSmoke(false);
    drawSkull(W / 2, CFG.headY + bob, pulse);
    drawSmoke(true);

    requestAnimationFrame(frame);
  }

  function drawSkull(cx, cy, pulse) {
    const cy_ = Math.cos(state.yaw), sy_ = Math.sin(state.yaw);
    const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    const cr = Math.cos(state.roll), sr = Math.sin(state.roll);
    // R = Ry · Rx · Rz (roll first, in head space)
    const m00 = cy_ * cr + sy_ * sp * sr, m01 = -cy_ * sr + sy_ * sp * cr, m02 = sy_ * cp;
    const m10 = cp * sr,                  m11 = cp * cr,                   m12 = -sp;
    const m20 = -sy_ * cr + cy_ * sp * sr, m21 = sy_ * sr + cy_ * sp * cr, m22 = cy_ * cp;
    const PIVOT_Y = -0.15;
    const cj = Math.cos(state.jaw), sj = Math.sin(state.jaw);
    const f = CFG.focal, D = CFG.camDist;

    const xf = (x, y, z, out, i) => {
      y -= PIVOT_Y;
      out[i]   = m00 * x + m01 * y + m02 * z;
      out[i+1] = m10 * x + m11 * y + m12 * z + PIVOT_Y;
      out[i+2] = m20 * x + m21 * y + m22 * z;
    };

    for (let v = 0; v < NV; v++) {
      let x = base[v*3], y = base[v*3+1], z = base[v*3+2];
      if (hinge && isJaw[v]) {
        const yy = y - hinge.y, zz = z - hinge.z;
        y = hinge.y + yy * cj - zz * sj;
        z = hinge.z + yy * sj + zz * cj;
      }
      xf(x, y, z, tv, v * 3);
      const w = f / (D - tv[v*3+2]);
      sx[v] = snap(cx + tv[v*3] * w);
      sy[v] = snap(cy - tv[v*3+1] * w);
    }

    // Double-sided (the model uses open, alpha-cut parts), painter-sorted
    order.length = 0;
    for (let fi = 0; fi < NF; fi++) {
      const [a, b, c] = faces[fi].v;
      depth[fi] = (tv[a*3+2] + tv[b*3+2] + tv[c*3+2]) / 3;
      order.push(fi);
    }
    order.sort((p, q) => depth[p] - depth[q]);

    for (const fi of order) {
      const face = faces[fi];
      const [a, b, c] = face.v;
      const a3 = a*3, b3 = b*3, c3 = c*3;
      const ux = tv[b3]-tv[a3], uy = tv[b3+1]-tv[a3+1], uz = tv[b3+2]-tv[a3+2];
      const vx = tv[c3]-tv[a3], vy = tv[c3+1]-tv[a3+1], vz = tv[c3+2]-tv[a3+2];
      let nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const mx = (tv[a3]+tv[b3]+tv[c3])/3, my = (tv[a3+1]+tv[b3+1]+tv[c3+1])/3, mz = (tv[a3+2]+tv[b3+2]+tv[c3+2])/3;
      if (nx*mx + ny*my + nz*(mz - D) > 0) { nx = -nx; ny = -ny; nz = -nz; } // back side: light the side we see

      const d1 = Math.max(0, nx*L1[0] + ny*L1[1] + nz*L1[2]);
      const d2 = Math.max(0, nx*L2[0] + ny*L2[1] + nz*L2[2]) * pulse;
      const tex = variants[Math.round(d1 * (KEY_LEVELS - 1))][Math.min(UNDER_LEVELS - 1, Math.round(d2 * (UNDER_LEVELS - 1)))];
      drawTexturedTri(tex, sx[a], sy[a], sx[b], sy[b], sx[c], sy[c], face.t);
    }

    // The sockets are painted, not modelled, so the glow sits on the surface and
    // fades as each eye turns away from us.
    if (CFG.eyeGlow) {
      const front = clamp((Math.cos(state.yaw) * Math.cos(state.pitch) - 0.3) / 0.5, 0, 1);
      eyes.forEach((e, i) => {
        const s = i ? 1 : -1;
        const facing = front * clamp(1 - s * Math.sin(state.yaw) * 1.1, 0, 1);
        if (facing <= 0) return;
        const o = [0, 0, 0], k = CFG.headHeight / 2;
        xf(e[0] * k, e[1] * k, e[2] * k, o, 0);
        drawEye(o, cx, cy, 0.75 * facing, pulse, 0.8);
        drawEye(o, cx, cy, 0.25 * facing, pulse, 2.0);
      });
    }
  }

  // Affine texture mapping: map the UV triangle onto the screen triangle (PS1 style warp)
  function drawTexturedTri(img, x0, y0, x1, y1, x2, y2, t) {
    const [u0, v0] = t[0], [u1, v1] = t[1], [u2, v2] = t[2];
    const den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    if (Math.abs(den) < 1e-9) return;
    const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / den;
    const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / den;
    const c = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / den;
    const d = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / den;
    const e = x0 - a * u0 - c * v0;
    const f = y0 - b * u0 - d * v0;

    // Grow the clip triangle slightly to hide seams between neighbours
    const mx = (x0 + x1 + x2) / 3, my = (y0 + y1 + y2) / 3, grow = 0.9;
    const ex = (x, y) => { const dx = x - mx, dy = y - my, l = Math.hypot(dx, dy) || 1; return [x + dx / l * grow, y + dy / l * grow]; };
    const [p0x, p0y] = ex(x0, y0), [p1x, p1y] = ex(x1, y1), [p2x, p2y] = ex(x2, y2);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p0x, p0y); ctx.lineTo(p1x, p1y); ctx.lineTo(p2x, p2y);
    ctx.closePath();
    ctx.clip();
    ctx.transform(a, b, c, d, e, f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function drawEye(o, cx, cy, alpha, pulse, scale = 1) {
    const w = CFG.focal / (CFG.camDist - o[2]);
    const x = cx + o[0] * w, y = cy - o[1] * w;
    const flicker = 0.85 + 0.15 * Math.sin(time * 11 + o[0] * 40) * Math.sin(time * 5.3);
    const r = 12 * scale * (w / 84) * flicker;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * pulse;
    ctx.drawImage(eyeSprite, x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  // Pause when off-screen or the tab is hidden
  const start = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  const stop = () => { running = false; };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(canvas);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  requestAnimationFrame(frame);
})();




