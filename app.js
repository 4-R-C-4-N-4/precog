// precog 1 · the Minor Arcana, in the browser.
// No build step and no storage. The one outside call is the drand beacon.

import { drandSource, createRun, verifyLog, hasCrypto, oneIn, fmtP } from "./core/index.js";
import { game, CARDS, SUITS, SUIT_TITLE, ELEMENT, SUIT_HUE, RANK_NAMES, RANK_SHORT, artFor, guessFrom } from "./games/minor-arcana.js";
import {
  $, wait, fmtRound, short, pad, C_TAG, C_DIM,
  setupModes, createRecord, showVerify, setupLogCheck, downloadLog,
} from "./ui/shared.js";

const RUN_LENGTH = 25;
const body = document.body;

const source = drandSource();
let run = null;
let pick = { suit: null, rank: null };
let busy = false;

// ---------- pick-button graphics ----------
function pentagram() {
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
    pts.push((50 + 27 * Math.cos(a)).toFixed(1) + "," + (52 + 27 * Math.sin(a)).toFixed(1));
  }
  return pts.join(" ");
}
const SUIT_SHAPES = {
  wands:
    '<path d="M50 90V12"/><path d="M50 36q15-3 19-15q-15 1-19 15z" stroke-linejoin="round"/>' +
    '<path d="M50 58q-15-3-19-15q15 1 19 15z" stroke-linejoin="round"/>',
  cups:
    '<path d="M24 16h52q0 40-26 44q-26-4-26-44z" stroke-linejoin="round"/><path d="M50 60v20"/><path d="M33 86h34"/>',
  swords:
    '<path d="M50 8l6 12v40H44V20z" stroke-linejoin="round"/><path d="M30 60h40"/><path d="M50 60v20"/><circle cx="50" cy="86" r="4"/>',
  pentacles: `<circle cx="50" cy="52" r="36"/><polygon points="${pentagram()}" stroke-linejoin="round"/>`,
};
function suitSVG(suit, stroke = 6) {
  return `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" aria-hidden="true">${SUIT_SHAPES[suit]}</svg>`;
}
const suitColor = (s, l = 64) => `hsl(${SUIT_HUE[s]} 70% ${l}%)`;

// ---------- pick buttons ----------
const suitRow = $("suit-row"), rankRow = $("rank-row");
SUITS.forEach((s) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "pick suit";
  b.dataset.suit = s;
  b.style.setProperty("--suit", suitColor(s));
  b.setAttribute("aria-pressed", "false");
  b.setAttribute("aria-label", `${SUIT_TITLE[s]}, ${ELEMENT[s]}`);
  b.innerHTML = `${suitSVG(s)}<span class="el">${ELEMENT[s]}</span>`;
  b.addEventListener("click", () => choose("suit", s));
  suitRow.appendChild(b);
});
RANK_NAMES.forEach((name, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "pick rank" + (i >= 10 ? " court" : "");
  b.dataset.rank = String(i + 1);
  b.setAttribute("aria-pressed", "false");
  b.setAttribute("aria-label", name);
  b.title = name;
  b.textContent = RANK_SHORT[i];
  b.addEventListener("click", () => choose("rank", i + 1));
  rankRow.appendChild(b);
});

function choose(kind, v) {
  if (busy || body.classList.contains("done")) return;
  pick[kind] = pick[kind] === v ? null : v;
  renderPick();
}

function renderPick() {
  suitRow.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.suit === pick.suit)));
  rankRow.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.rank) === pick.rank)));
  rankRow.querySelectorAll("button").forEach((b) => b.style.setProperty("--suit", pick.suit ? suitColor(pick.suit) : ""));
  const g = guessFrom(pick.suit, pick.rank);
  const prev = $("guess-preview");
  if (!g) {
    $("guess-name").textContent = "Pick a suit, a rank, or both.";
    $("guess-odds").textContent = "both together is an exact card";
    prev.innerHTML = "";
    prev.className = "guess-preview";
  } else {
    const c = Math.round(1 / game.chance(g));
    const kind = { suit: "suit", rank: "rank", card: "exact card" }[g.tier];
    $("guess-name").textContent = game.describe(g);
    $("guess-odds").textContent = `${kind} · 1 in ${c}`;
    if (g.tier === "card") {
      prev.className = "guess-preview thumb";
      prev.innerHTML = `<img src="${artFor(CARDS[game.indexOf(g.value)])}" alt="">`;
    } else if (g.tier === "suit") {
      prev.className = "guess-preview icon";
      prev.style.color = suitColor(g.value);
      prev.innerHTML = suitSVG(g.value, 7);
    } else {
      prev.className = "guess-preview icon rank-glyph";
      prev.style.color = "";
      prev.textContent = RANK_SHORT[Number(g.value) - 1];
    }
  }
  $("btn-lock").disabled = busy || !g;
}

function setBusy(v) {
  busy = v;
  document.querySelectorAll("#picks button").forEach((b) => (b.disabled = v));
  renderPick();
}

// ---------- views ----------
const setMode = setupModes();

document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input, summary")) return;
  if (e.key === "Enter" && !$("btn-lock").disabled && document.activeElement?.tagName !== "BUTTON") { e.preventDefault(); lock(); }
  if (e.key === "Escape") { pick = { suit: null, rank: null }; renderPick(); }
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

// ---------- the card ----------
const card = $("card"), cardImg = $("card-img");
async function faceDown() {
  if (card.classList.contains("flipped")) {
    card.classList.remove("flipped");
    await wait(500);
  }
  $("card-front").className = "face front";
  $("verdict").textContent = "";
}

// ---------- a run ----------
function startRun() {
  run = createRun({ game, source, length: RUN_LENGTH });
  pick = { suit: null, rank: null };
  body.classList.remove("done");
  $("results").hidden = true;
  $("run-length").textContent = RUN_LENGTH;
  screen.textContent = "";
  line("head", `⟡ run ${run.id} · ${game.title} · ${RUN_LENGTH} guesses · beacon ${source.info.network}`);
  line("dim", `  chain ${short(source.info.chainHash)} · a round every ${source.info.period}s`);
  card.classList.remove("flipped");
  $("verdict").textContent = "";
  $("status").textContent = "Pick a suit, a rank or one card. The card hasn't been drawn yet.";
  $("seal-line").textContent = "";
  console.log(`%c⟡ precog%c  new run ${run.id}. The card isn't anywhere yet. Not even here.`, C_TAG, C_DIM);
  updateTally();
  setBusy(false);
}

async function lock() {
  const g = guessFrom(pick.suit, pick.rank);
  if (!g || busy || !run) return;
  setBusy(true);
  await faceDown();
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
  console.log(`%c⟡ precog%c  guess ${pad(n)} sealed → round ${fmtRound(round)}\n%c${hash}`, C_TAG, C_DIM, "color:#e9e6df;font-family:monospace");
  const row = line("seal current", `<span class="seq">${pad(n)}</span><span class="what">sealed </span><span class="hash"></span><span class="dim"> → round ${fmtRound(round)}</span>`);
  $("seal-line").textContent = `sealed ${short(hash)} → round ${fmtRound(round)}`;
  typeInto(row.querySelector(".hash"), hash);

  // countdown until the round is published
  let waitingNote = "";
  if (clockAhead) line("dim", `  this device's clock is ahead of the beacon, so the wait is a little longer`);
  const tick = setInterval(() => {
    const s = (publishAt - Date.now()) / 1000;
    $("status").textContent = waitingNote ||
      (s > 0 ? `Sealed. The card comes from round ${fmtRound(round)}, in ${s.toFixed(1)}s.` : `Fetching round ${fmtRound(round)}…`);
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
  reveal(r);
}

function verdictText(r) {
  const marks = r.eval.tiers.map((x) => `${x.tier === "card" ? "card" : x.tier} ${x.hit ? "✓" : "✗"}`).join(" · ");
  return `${marks}${r.eval.bits > 0 ? ` · ${r.eval.bits.toFixed(2)} bits` : ""}`;
}

async function reveal(r) {
  const c = r.outcome;
  const said = game.describe(r.guess);
  line("beacon", `<span class="seq">${pad(r.n)}</span><span class="what">round ${fmtRound(r.round)} </span><span class="dim">${short(r.beacon.randomness)} · signature ✓</span>`);
  const best = r.eval.tiers.filter((x) => x.hit).map((x) => x.tier);
  line("out" + (best.length ? " hit" : ""), `⟶ ${c.name} · you said ${said} · ${verdictText(r)}`);
  console.log(`%c⟡ precog%c  guess ${pad(r.n)} · round ${fmtRound(r.round)} → index ${r.index} → ${c.name} · ${best.length ? best.join("+") + " hit" : "miss"}`, C_TAG, C_DIM);
  updateTally();

  cardImg.src = artFor(c);
  cardImg.alt = c.name;
  try { await cardImg.decode(); } catch (e) { /* show it anyway */ }
  const front = $("card-front");
  front.className = "face front" + (best.includes("card") ? " hit-card" : best.length ? " hit" : "");
  card.classList.add("flipped");
  $("verdict").textContent = verdictText(r);
  $("status").textContent = best.includes("card") ? `The ${c.name}. Exactly.` : `The ${c.name}. You said ${said}.`;
  $("seal-line").textContent = `round ${fmtRound(r.round)} · ${short(r.beacon.randomness)} · signature ✓`;

  if (run.results.length >= RUN_LENGTH) {
    await wait(1600);
    return finish();
  }
  pick = { suit: null, rank: null };
  setBusy(false);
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
  for (const t of s.tiers) {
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
    const hits = r.eval.tiers.filter((x) => x.hit).map((x) => x.tier);
    li.className = hits.includes("card") ? "hit-card" : hits.length ? "hit" : "";
    li.title = `guess ${r.n}: ${r.outcome.name}, you said ${game.describe(r.guess)}`;
    li.innerHTML = `<img src="${artFor(r.outcome)}" alt="${r.outcome.name}" loading="lazy">`;
    strip.appendChild(li);
  }
  line("head", `⟡ run ${run.id} done · ${s.bits.total.toFixed(2)} bits against ${s.bits.expected.toFixed(2)} by chance · z ${s.bits.z.toFixed(2)}`);
  console.log(`%c⟡ precog%c  run ${run.id} done · ${s.bits.total.toFixed(2)} bits · z ${s.bits.z.toFixed(2)} · p ${fmtP(s.bits.p)}`, C_TAG, C_DIM);
  showVerify($("r-verify"), await verifyLog(run.exportData(), { game, source }));
}

const exportLog = () => downloadLog(run, "precog");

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
