// precog 2 · the I Ching, in the browser.
// No build step and no storage. The one outside call is the drand beacon.

import { drandSource, createRun, verifyLog, hasCrypto, oneIn, fmtP, tailAtLeast } from "../core/index.js";
import { game, TRIGRAMS, KING_WEN_ORDER, LINE_TIERS, guessFrom, linesOfGuess } from "../games/iching.js";
import {
  $, wait, fmtRound, short, pad, C_TAG, C_DIM,
  setupModes, createRecord, showVerify, setupLogCheck, downloadLog,
} from "../ui/shared.js";

const RUN_LENGTH = 25;
const body = document.body;
const source = drandSource();
let run = null;
let pick = { lower: null, upper: null };
let busy = false;

// ---------- line graphics ----------
// lines: six entries, line 1 (bottom) first: "yang", "yin" or null (open).
// marks: six entries: "hit", "miss" or null. Drawn top line first.
const LINE_H = 10, GAP = 6;
function bar(v, y, cls) {
  if (v === "yang") return `<rect class="${cls}" x="0" y="${y}" width="100" height="${LINE_H}" rx="1.5"/>`;
  if (v === "yin") {
    return `<rect class="${cls}" x="0" y="${y}" width="42" height="${LINE_H}" rx="1.5"/>` +
      `<rect class="${cls}" x="58" y="${y}" width="42" height="${LINE_H}" rx="1.5"/>`;
  }
  return `<rect class="open ${cls}" x="1" y="${y + 1}" width="98" height="${LINE_H - 2}" rx="1.5"/>`;
}
function linesSVG(lines, { marks = [], cls = "" } = {}) {
  const n = lines.length;
  const h = n * LINE_H + (n - 1) * GAP;
  let out = "";
  for (let k = n - 1, row = 0; k >= 0; k--, row++) {
    const y = row * (LINE_H + GAP);
    out += bar(lines[k], y, ["ln", marks[k] || ""].join(" ").trim());
  }
  return `<svg class="${cls}" viewBox="0 0 100 ${h}" aria-hidden="true">${out}</svg>`;
}
const trigramLines = (t) => [0, 1, 2].map((k) => ((t.bits >> k) & 1 ? "yang" : "yin"));

// ---------- pick buttons ----------
const rows = { upper: $("upper-row"), lower: $("lower-row") };
for (const pos of ["upper", "lower"]) {
  for (const t of TRIGRAMS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pick tri";
    b.dataset.tri = t.id;
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", `${t.image}, ${t.pinyin}, ${pos === "upper" ? "above" : "below"}`);
    b.title = `${t.image} · ${t.zh} ${t.pinyin}`;
    b.innerHTML = `${linesSVG(trigramLines(t))}<span class="img">${t.image}</span>`;
    b.addEventListener("click", () => choose(pos, t.id));
    rows[pos].appendChild(b);
  }
}

function choose(pos, id) {
  if (busy || body.classList.contains("done")) return;
  pick[pos] = pick[pos] === id ? null : id;
  renderPick();
}

function renderPick() {
  for (const pos of ["upper", "lower"]) {
    rows[pos].querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tri === pick[pos])));
  }
  const g = guessFrom(pick.lower, pick.upper);
  $("guess-preview").innerHTML = linesSVG(linesOfGuess(g));
  if (!g) {
    $("guess-name").textContent = "Pick a trigram above, below, or both.";
    $("guess-odds").textContent = "both together is one hexagram";
  } else {
    $("guess-name").textContent = game.describe(g);
    $("guess-odds").textContent = `${g.tier === "hexagram" ? "hexagram" : "trigram"} · 1 in ${Math.round(1 / game.chance(g))}`;
  }
  chartGrid.querySelectorAll("button").forEach((b) =>
    b.setAttribute("aria-pressed", String(g && g.tier === "hexagram" && b.dataset.n === g.value)));
  $("btn-lock").disabled = busy || !g;
}

function setBusy(v) {
  busy = v;
  document.querySelectorAll("#picks button").forEach((b) => (b.disabled = v));
  renderPick();
}

// ---------- the chart of 64 ----------
const chartWrap = $("chart-wrap"), chartGrid = $("chart-grid");
for (const h of KING_WEN_ORDER) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "hex-pick";
  b.dataset.n = String(h.number);
  b.setAttribute("aria-pressed", "false");
  b.setAttribute("aria-label", h.name);
  b.title = h.name;
  b.innerHTML = `${linesSVG(h.lines)}<span class="no">${h.number}</span><span class="nm">${h.english}</span>`;
  b.addEventListener("click", () => {
    if (busy || body.classList.contains("done")) return;
    pick = { lower: h.lower, upper: h.upper };
    renderPick();
    closeChart();
  });
  chartGrid.appendChild(b);
}
function openChart() {
  if (busy || body.classList.contains("done")) return;
  chartWrap.hidden = false;
  $("btn-chart").setAttribute("aria-expanded", "true");
  const cur = chartGrid.querySelector('[aria-pressed="true"]') || chartGrid.querySelector("button");
  cur.focus();
}
function closeChart() {
  chartWrap.hidden = true;
  $("btn-chart").setAttribute("aria-expanded", "false");
}
$("btn-chart").addEventListener("click", openChart);
$("btn-chart-close").addEventListener("click", closeChart);
chartWrap.addEventListener("click", (e) => { if (e.target === chartWrap) closeChart(); });

// ---------- views ----------
const setMode = setupModes();

document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input, summary")) return;
  if (e.key === "Escape") {
    if (!chartWrap.hidden) { closeChart(); return; }
    pick = { lower: null, upper: null };
    renderPick();
  }
  if (e.key === "Enter" && chartWrap.hidden && !$("btn-lock").disabled && document.activeElement?.tagName !== "BUTTON") {
    e.preventDefault();
    lock();
  }
});

// ---------- the record ----------
const screen = $("screen");
const { line, typeInto } = createRecord(screen);

// ---------- tally ----------
function updateTally() {
  const s = run.summary();
  $("guess-no").textContent = Math.min(run.results.length + 1, RUN_LENGTH);
  $("bits").textContent = s.bits.total.toFixed(1);
  $("expected").textContent = s.bits.expected.toFixed(1);
}

// ---------- the cast ----------
const cast = $("cast");
const BLANK = [null, null, null, null, null, null];
function showUncast() {
  cast.className = "cast";
  cast.innerHTML = linesSVG(BLANK, { cls: "uncast" });
  $("hex-name").textContent = "";
  $("verdict").textContent = "";
}

// Per line: "hit", "miss", or null where the guess said nothing.
function lineMarks(guess, h) {
  return linesOfGuess(guess).map((v, k) => (v === null ? null : v === h.lines[k] ? "hit" : "miss"));
}

async function castLines(h, marks) {
  // Built from the bottom line up, one line at a time.
  for (let k = 1; k <= 6; k++) {
    const lines = h.lines.map((v, i) => (i < k ? v : null));
    const m = marks.map((x, i) => (i < k ? "drawn" : "pending"));
    cast.innerHTML = linesSVG(lines, { marks: m, cls: "casting" });
    await wait(180);
  }
  cast.innerHTML = linesSVG(h.lines, { marks: marks.map((x) => x || "drawn") });
}

// ---------- a run ----------
function startRun() {
  run = createRun({ game, source, length: RUN_LENGTH });
  pick = { lower: null, upper: null };
  body.classList.remove("done");
  $("results").hidden = true;
  $("run-length").textContent = RUN_LENGTH;
  screen.textContent = "";
  line("head", `☰ run ${run.id} · ${game.title} · ${RUN_LENGTH} guesses · beacon ${source.info.network}`);
  line("dim", `  chain ${short(source.info.chainHash)} · a round every ${source.info.period}s`);
  showUncast();
  $("status").textContent = "Pick a trigram or a hexagram. It hasn't been cast yet.";
  $("seal-line").textContent = "";
  console.log(`%c☰ precog 2%c  new run ${run.id}. The hexagram isn't anywhere yet. Not even here.`, C_TAG, C_DIM);
  updateTally();
  setBusy(false);
}

async function lock() {
  const g = guessFrom(pick.lower, pick.upper);
  if (!g || busy || !run) return;
  closeChart();
  setBusy(true);
  showUncast();
  $("status").textContent = "Sealing your guess…";
  let sealed;
  try {
    sealed = await run.lock(g);
  } catch (e) {
    $("status").textContent = "Couldn't seal that guess. Try again.";
    setBusy(false);
    return;
  }
  const { n, hash, round, publishAt, clockAhead } = sealed;
  console.log(`%c☰ precog 2%c  guess ${pad(n)} sealed → round ${fmtRound(round)}\n%c${hash}`, C_TAG, C_DIM, "color:#e9e6df;font-family:monospace");
  const row = line("seal current", `<span class="seq">${pad(n)}</span><span class="what">sealed </span><span class="hash"></span><span class="dim"> → round ${fmtRound(round)}</span>`);
  $("seal-line").textContent = `sealed ${short(hash)} → round ${fmtRound(round)}`;
  typeInto(row.querySelector(".hash"), hash);

  let waitingNote = "";
  if (clockAhead) line("dim", `  this device's clock is ahead of the beacon, so the wait is a little longer`);
  const tick = setInterval(() => {
    const s = (publishAt - Date.now()) / 1000;
    $("status").textContent = waitingNote ||
      (s > 0 ? `Sealed. The hexagram comes from round ${fmtRound(round)}, in ${s.toFixed(1)}s.` : `Fetching round ${fmtRound(round)}…`);
  }, 100);
  let beacon;
  try {
    beacon = await run.fetchRound(n, {
      onWait: ({ tries }) => {
        if (tries >= 2) waitingNote = `The beacon isn't answering yet. Your guess stays locked to round ${fmtRound(round)}; still trying.`;
      },
    });
  } finally {
    clearInterval(tick);
  }
  const r = await run.resolve(n, beacon);
  row.classList.remove("current");
  await reveal(r);
}

function verdictText(r) {
  const marks = lineMarks(r.guess, r.outcome).filter(Boolean);
  const right = marks.filter((m) => m === "hit").length;
  const hit = (id) => r.eval.tiers.find((x) => x.tier === id)?.hit;
  const parts = [`lines ${right}/${marks.length}`];
  if (r.eval.tiers.some((x) => x.tier === "lower")) parts.push(`below ${hit("lower") ? "✓" : "✗"}`);
  if (r.eval.tiers.some((x) => x.tier === "upper")) parts.push(`above ${hit("upper") ? "✓" : "✗"}`);
  if (r.guess.tier === "hexagram") parts.push(`hexagram ${hit("hexagram") ? "✓" : "✗"}`);
  parts.push(`${Number(r.eval.bits.toFixed(2))} bits`);
  return parts.join(" · ");
}

async function reveal(r) {
  const h = r.outcome;
  const said = game.describe(r.guess);
  const marks = lineMarks(r.guess, h);
  const exact = r.eval.tiers.some((x) => x.tier === "hexagram" && x.hit);
  line("beacon", `<span class="seq">${pad(r.n)}</span><span class="what">round ${fmtRound(r.round)} </span><span class="dim">${short(r.beacon.randomness)} · signature ✓</span>`);
  line("out" + (r.eval.bits > 0 ? " hit" : ""), `⟶ ${h.name} · you said ${said} · ${verdictText(r)}`);
  console.log(`%c☰ precog 2%c  guess ${pad(r.n)} · round ${fmtRound(r.round)} → index ${r.index} → ${h.name} · ${r.eval.bits} bits`, C_TAG, C_DIM);
  updateTally();

  $("status").textContent = "Casting…";
  await castLines(h, marks);
  cast.className = "cast" + (exact ? " hit-hex" : "");
  $("hex-name").innerHTML = `<span class="no">${h.number}</span> <span class="zh" lang="zh-Hant">${h.zh}</span> <span class="py">${h.pinyin}</span><span class="en">${h.english}</span>`;
  $("verdict").textContent = verdictText(r);
  $("status").textContent = exact ? "Exactly." : `You said ${said}.`;
  $("seal-line").textContent = `round ${fmtRound(r.round)} · ${short(r.beacon.randomness)} · signature ✓`;

  if (run.results.length >= RUN_LENGTH) {
    await wait(1600);
    return finish();
  }
  pick = { lower: null, upper: null };
  setBusy(false);
}

// The six line tiers shown as one row: every line any guess covered.
function linesRow(results) {
  const ps = [];
  let hits = 0;
  for (const r of results) {
    for (const x of r.eval.tiers) {
      if (!LINE_TIERS.includes(x.tier)) continue;
      ps.push(x.p);
      if (x.hit) hits++;
    }
  }
  return { name: "lines", trials: ps.length, hits, expected: ps.reduce((a, b) => a + b, 0), p: tailAtLeast(ps, hits) };
}

async function finish() {
  setBusy(true);
  const s = run.end();
  body.classList.add("done");
  $("results").hidden = false;
  $("r-bits").textContent = s.bits.total.toFixed(1);
  $("r-expected").textContent = s.bits.expected.toFixed(1);
  $("r-z").textContent = (s.bits.z >= 0 ? "+" : "") + s.bits.z.toFixed(2);
  $("r-p").textContent = `${s.bits.total.toFixed(1)} bits or more: p ≈ ${fmtP(s.bits.p)}, ${oneIn(s.bits.p)}.`;
  const tb = $("r-tiers");
  tb.textContent = "";
  const shown = [linesRow(run.results), ...s.tiers.filter((t) => !LINE_TIERS.includes(t.tier))];
  for (const t of shown) {
    const tr = document.createElement("tr");
    tr.innerHTML = t.trials
      ? `<td>${t.name}</td><td>${t.trials}</td><td>${t.hits}</td><td>${t.expected.toFixed(1)}</td><td>${fmtP(t.p)}</td>`
      : `<td>${t.name}</td><td>0</td><td>–</td><td>–</td><td>–</td>`;
    tb.appendChild(tr);
  }
  const strip = $("r-strip");
  strip.textContent = "";
  for (const r of run.results) {
    const li = document.createElement("li");
    const exact = r.eval.tiers.some((x) => x.tier === "hexagram" && x.hit);
    li.className = exact ? "hit-hex" : "";
    li.title = `guess ${r.n}: ${r.outcome.name}; you said ${game.describe(r.guess)}`;
    li.innerHTML = linesSVG(r.outcome.lines, { marks: lineMarks(r.guess, r.outcome).map((m) => m || "drawn") }) +
      `<span class="no">${r.outcome.number}</span>`;
    strip.appendChild(li);
  }
  line("head", `☰ run ${run.id} done · ${s.bits.total.toFixed(2)} bits against ${s.bits.expected.toFixed(2)} by chance · z ${s.bits.z.toFixed(2)}`);
  console.log(`%c☰ precog 2%c  run ${run.id} done · ${s.bits.total.toFixed(2)} bits · z ${s.bits.z.toFixed(2)} · p ${fmtP(s.bits.p)}`, C_TAG, C_DIM);
  showVerify($("r-verify"), await verifyLog(run.exportData(), { game, source }));
}

const exportLog = () => downloadLog(run, "precog-2");
$("btn-lock").addEventListener("click", lock);
$("btn-new").addEventListener("click", startRun);
$("btn-export").addEventListener("click", exportLog);
$("btn-export-now").addEventListener("click", exportLog);
setupLogCheck($("log-file"), $("file-verify"), source);

// for the curious, in the console
window.precog = { game, source, verifyLog, get run() { return run; } };

if (!hasCrypto()) {
  $("status").textContent = "This browser can't seal guesses here. Open the page over https or from localhost.";
  setBusy(true);
} else {
  setMode("table");
  startRun();
}
