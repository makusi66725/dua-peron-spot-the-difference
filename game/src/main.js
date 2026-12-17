// Dua Peron — game shell: levels, HUD, input, zoom, hints, persistence.
// The pictures themselves are painted by scene.js; sound by audio.js.
import { DIFFERENCES, LEVELS, SCENE_W, SCENE_H, drawScene } from "./scene.js";
import { SoundKit } from "./audio.js";

const $ = (id) => document.getElementById(id);
const canvases = [$("left"), $("right")];
const sound = new SoundKit();
const STORE_KEY = "dua-peron-progress-v1";

const state = {
  screen: "menu",          // menu | play | pause | win | lose
  level: 0,
  found: new Set(),
  hearts: 5,
  hints: 3,
  score: 0,
  startedAt: 0,
  elapsed: 0,
  zoom: false,
  pan: { x: SCENE_W / 2, y: SCENE_H / 2 },
  cross: { x: SCENE_W / 2, y: SCENE_H / 2, on: false },
  hintKey: null,
  hintUntil: 0,
  shakeUntil: 0,
  missAt: null,
  shot: new URLSearchParams(location.search).get("shot"),
};

function loadProgress() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; }
  catch { return {}; }
}
function saveProgress(p) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch { /* private mode */ }
}
let progress = loadProgress(); // { dawn: {stars, best}, ... }

const level = () => LEVELS[state.level];
const activeDiffs = () => DIFFERENCES.slice(0, level().diffs);
const activeKeys = () => new Set(activeDiffs().map((d) => d.key));
const remaining = () => activeDiffs().filter((d) => !state.found.has(d.key));

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
function say(text) { $("status").textContent = text; }

function updateHud() {
  const total = state.screen === "menu" ? 0 : level().diffs;
  $("levelName").textContent = state.screen === "menu"
    ? "Menu" : `${level().name} · ${level().sub}`;
  $("counter").textContent =
    `Found ${state.found.size}/${total} · ${Math.max(0, total - state.found.size)} left`;
  $("timer").textContent = `⏱ ${fmtTime(state.elapsed)}`;
  $("hearts").textContent = "❤️".repeat(Math.max(0, state.hearts)) +
    "🖤".repeat(Math.max(0, 5 - state.hearts));
  $("score").textContent = `Score ${state.score}`;
  $("hintBtn").textContent = `💡 Hint (${state.hints})`;
  $("hintBtn").disabled = state.screen !== "play" || state.hints <= 0;
  $("zoomBtn").textContent = state.zoom ? "🔍 Zoom on" : "🔍 Zoom";
  $("pauseBtn").textContent = state.screen === "pause" ? "▶ Resume" : "⏸ Pause";
  $("checklist").innerHTML = state.screen === "menu" ? "" : activeDiffs().map((d) =>
    `<span class="chip${state.found.has(d.key) ? " done" : ""}">${state.found.has(d.key) ? "✓ " + d.label : "? still hiding"}</span>`).join("");
}

// --- Rendering -------------------------------------------------------------
// Each canvas is 1120x840 backing pixels for a 560x420 scene (2x, crisp).
function renderPanel(canvas, side, now) {
  const c = canvas.getContext("2d");
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, SCENE_W, SCENE_H);
  if (state.screen === "pause") {
    c.fillStyle = "#1a1038"; c.fillRect(0, 0, SCENE_W, SCENE_H);
    c.fillStyle = "#ffd75e"; c.font = "800 34px sans-serif"; c.textAlign = "center";
    c.fillText("⏸ Paused", SCENE_W / 2, SCENE_H / 2);
    c.font = "600 16px sans-serif"; c.fillStyle = "#fff7e6";
    c.fillText("The train waits. Press P to keep hunting.", SCENE_W / 2, SCENE_H / 2 + 34);
    return;
  }
  c.save();
  if (now < state.shakeUntil) {
    const k = (state.shakeUntil - now) / 320;
    c.translate(Math.sin(now / 18) * 5 * k, 0);
  }
  if (state.zoom) {
    const z = 1.7;
    const px = Math.min(Math.max(state.pan.x, SCENE_W / z / 2), SCENE_W - SCENE_W / z / 2);
    const py = Math.min(Math.max(state.pan.y, SCENE_H / z / 2), SCENE_H - SCENE_H / z / 2);
    c.translate(SCENE_W / 2, SCENE_H / 2);
    c.scale(z, z);
    c.translate(-px, -py);
  }
  drawScene(c, level(), side, activeKeys());
  // Rings on every found difference, in both pictures.
  for (const d of activeDiffs()) {
    if (!state.found.has(d.key)) continue;
    c.beginPath(); c.arc(d.x, d.y, d.r * 0.78, 0, Math.PI * 2);
    c.strokeStyle = "#2ecc71"; c.lineWidth = 4.5; c.stroke();
    c.beginPath(); c.arc(d.x, d.y, d.r * 0.78 + 4, 0, Math.PI * 2);
    c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 2; c.stroke();
    c.fillStyle = "#2ecc71";
    c.beginPath(); c.arc(d.x + d.r * 0.55, d.y - d.r * 0.55, 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#fff"; c.font = "800 13px sans-serif"; c.textAlign = "center";
    c.fillText("✓", d.x + d.r * 0.55, d.y - d.r * 0.55 + 4.5);
  }
  // Hint pulse.
  if (state.hintKey && now < state.hintUntil) {
    const d = DIFFERENCES.find((x) => x.key === state.hintKey);
    const pulse = 1 + Math.sin(now / 130) * 0.16;
    c.beginPath(); c.arc(d.x, d.y, d.r * pulse, 0, Math.PI * 2);
    c.strokeStyle = "#ffd75e"; c.lineWidth = 5; c.setLineDash([9, 7]); c.stroke();
    c.setLineDash([]);
  }
  // Miss marker.
  if (state.missAt && now - state.missAt.at < 650 && state.missAt.side === side) {
    const { x, y } = state.missAt;
    c.strokeStyle = "#e74c3c"; c.lineWidth = 5; c.lineCap = "round";
    c.beginPath();
    c.moveTo(x - 13, y - 13); c.lineTo(x + 13, y + 13);
    c.moveTo(x + 13, y - 13); c.lineTo(x - 13, y + 13);
    c.stroke();
  }
  // Keyboard crosshair, mirrored on both panels.
  if (state.cross.on && state.screen === "play") {
    const { x, y } = state.cross;
    c.strokeStyle = "#ffffff"; c.lineWidth = 2.6;
    c.beginPath(); c.arc(x, y, 17, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(x - 26, y); c.lineTo(x - 8, y); c.moveTo(x + 8, y); c.lineTo(x + 26, y);
    c.moveTo(x, y - 26); c.lineTo(x, y - 8); c.moveTo(x, y + 8); c.lineTo(x, y + 26);
    c.stroke();
  }
  c.restore();
}

let raf = 0;
function frame(now) {
  if (state.screen === "play" && !state.shot) {
    state.elapsed = (now - state.startedAt) / 1000;
    $("timer").textContent = `⏱ ${fmtTime(state.elapsed)}`;
  }
  renderPanel(canvases[0], 0, now);
  renderPanel(canvases[1], 1, now);
  raf = requestAnimationFrame(frame);
}

// --- Flow ------------------------------------------------------------------
function showOverlay(html) {
  const o = $("overlay");
  o.innerHTML = html ? `<div class="card">${html}</div>` : "";
  o.classList.toggle("show", Boolean(html));
}
function starsText(n) { return "★".repeat(n) + "☆".repeat(3 - n); }

function showMenu() {
  state.screen = "menu";
  state.found = new Set(); state.hearts = 5; state.hints = 3; state.score = 0;
  state.elapsed = 0; state.zoom = false; state.hintKey = null;
  const cards = LEVELS.map((lv, i) => {
    const p = progress[lv.id] || { stars: 0, best: 0 };
    const locked = i > 0 && !(progress[LEVELS[i - 1].id]?.stars > 0) && !state.shot;
    return `<button type="button" class="levelBtn" data-level="${i}" ${locked ? "disabled" : ""}>
      ${["🌅", "🌇", "🌙"][i]} <b>${lv.name}</b><br>${lv.sub}<br>
      ${lv.diffs} differences<br><span class="stars">${starsText(p.stars)}</span>
      ${p.best ? `<br>best ${p.best}` : ""}${locked ? "<br>🔒 finish the level before" : ""}
    </button>`;
  }).join("");
  showOverlay(`
    <h1>🚉 Dua Peron</h1>
    <p>Two platforms, one station — but the pictures are not quite twins.
       Click every difference you can spot, in either picture, before your
       five hearts run out. Wrong clicks cost a heart; hints are precious.</p>
    <div class="levels">${cards}</div>
    <p>Keys 1–3 start a level · R clears saved stars</p>`);
  for (const btn of document.querySelectorAll(".levelBtn"))
    btn.addEventListener("click", () => startLevel(Number(btn.dataset.level)));
  say("Pick a level to start.");
  updateHud();
}

function startLevel(i) {
  state.level = i;
  state.screen = "play";
  state.found = new Set(); state.hearts = 5; state.hints = 3; state.score = 0;
  state.elapsed = 0; state.startedAt = performance.now();
  state.zoom = false; state.hintKey = null; state.missAt = null; state.cross.on = false;
  showOverlay("");
  sound.ensure(); sound.click();
  say(`${level().name}: find ${level().diffs} differences between Peron A and Peron B.`);
  updateHud();
}

function finishLevel(won) {
  state.screen = won ? "win" : "lose";
  const lv = level();
  if (won) {
    const timeBonus = Math.max(0, 300 - Math.floor(state.elapsed) * 2);
    state.score += timeBonus + state.hearts * 50 + state.hints * 30;
    const stars = state.hearts >= 4 ? 3 : state.hearts >= 2 ? 2 : 1;
    const prev = progress[lv.id] || { stars: 0, best: 0 };
    progress[lv.id] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, state.score) };
    saveProgress(progress);
    sound.win();
    const next = state.level + 1 < LEVELS.length;
    showOverlay(`
      <h2>🎉 Kereta berangkat!</h2>
      <p>You found all ${lv.diffs} differences at ${lv.name} in ${fmtTime(state.elapsed)}.</p>
      <p class="stars" style="font-size:34px;color:#e08a00">${starsText(stars)}</p>
      <p>Score <b>${state.score}</b> (time bonus ${timeBonus}) · hearts left ${state.hearts} · hints left ${state.hints}</p>
      ${next ? `<button type="button" class="big" id="nextBtn">Next: ${LEVELS[state.level + 1].name} →</button>` : "<p>That was the last train. All three platforms cleared! 🏆</p>"}
      <button type="button" class="big" id="againBtn">↻ Play again</button>
      <button type="button" class="big" id="menuBtn2">☰ Menu</button>`);
    if (next) $("nextBtn").addEventListener("click", () => startLevel(state.level + 1));
    say(`Level complete. Score ${state.score}.`);
  } else {
    sound.lose();
    showOverlay(`
      <h2>💔 Kehabisan hati</h2>
      <p>The train left without you. You found ${state.found.size} of ${lv.diffs}
         differences at ${lv.name}; ${remaining().length} were still hiding.</p>
      <button type="button" class="big" id="againBtn">↻ Try again</button>
      <button type="button" class="big" id="menuBtn2">☰ Menu</button>`);
    say("Out of hearts. Try again.");
  }
  $("againBtn").addEventListener("click", () => startLevel(state.level));
  $("menuBtn2").addEventListener("click", showMenu);
  updateHud();
}

function guess(x, y, side) {
  if (state.screen !== "play") return;
  sound.ensure();
  const hit = remaining().find((d) => Math.hypot(d.x - x, d.y - y) <= d.r);
  if (hit) {
    state.found.add(hit.key);
    state.score += 100;
    if (state.hintKey === hit.key) state.hintKey = null;
    sound.found();
    say(`Found: ${hit.label}. ${remaining().length} left.`);
    if (remaining().length === 0) { updateHud(); finishLevel(true); return; }
  } else {
    const already = activeDiffs().some((d) =>
      state.found.has(d.key) && Math.hypot(d.x - x, d.y - y) <= d.r);
    if (already) { say("Already found that one — keep looking."); return; }
    state.hearts -= 1;
    state.score = Math.max(0, state.score - 25);
    state.missAt = { x, y, side, at: performance.now() };
    state.shakeUntil = performance.now() + 320;
    sound.miss();
    say(state.hearts > 0
      ? `Nothing different there. ${state.hearts} hearts left.`
      : "Nothing different there — and that was the last heart.");
    if (state.hearts <= 0) { updateHud(); finishLevel(false); return; }
  }
  updateHud();
}

function useHint() {
  if (state.screen !== "play" || state.hints <= 0 || remaining().length === 0) return;
  state.hints -= 1;
  const pick = remaining()[Math.floor(Math.random() * remaining().length)];
  state.hintKey = pick.key;
  state.hintUntil = performance.now() + 2600;
  state.score = Math.max(0, state.score - 40);
  sound.ensure(); sound.hint();
  say(`Hint: look where the golden ring pulses. ${state.hints} hints left.`);
  updateHud();
}

function togglePause() {
  if (state.screen === "play") {
    state.screen = "pause";
    state.pausedAt = performance.now();
    say("Paused.");
  } else if (state.screen === "pause") {
    state.screen = "play";
    state.startedAt += performance.now() - state.pausedAt;
    say("Back to hunting.");
  }
  updateHud();
}

// --- Input -----------------------------------------------------------------
function toScene(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  let x = ((ev.clientX - rect.left) / rect.width) * SCENE_W;
  let y = ((ev.clientY - rect.top) / rect.height) * SCENE_H;
  if (state.zoom) {
    const z = 1.7;
    const px = Math.min(Math.max(state.pan.x, SCENE_W / z / 2), SCENE_W - SCENE_W / z / 2);
    const py = Math.min(Math.max(state.pan.y, SCENE_H / z / 2), SCENE_H - SCENE_H / z / 2);
    x = px + (x - SCENE_W / 2) / z;
    y = py + (y - SCENE_H / 2) / z;
  }
  return { x, y };
}
canvases.forEach((canvas, side) => {
  canvas.addEventListener("click", (ev) => {
    const p = toScene(canvas, ev);
    guess(p.x, p.y, side);
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!state.zoom) return;
    const rect = canvas.getBoundingClientRect();
    state.pan.x = ((ev.clientX - rect.left) / rect.width) * SCENE_W;
    state.pan.y = ((ev.clientY - rect.top) / rect.height) * SCENE_H;
  });
});
$("hintBtn").addEventListener("click", useHint);
$("zoomBtn").addEventListener("click", () => {
  state.zoom = !state.zoom;
  say(state.zoom ? "Zoom on — move the mouse to pan both pictures together." : "Zoom off.");
  updateHud();
});
$("pauseBtn").addEventListener("click", togglePause);
$("menuBtn").addEventListener("click", showMenu);
$("soundBtn").addEventListener("click", () => {
  sound.ensure();
  const muted = sound.toggle();
  $("soundBtn").textContent = muted ? "🔇 Muted" : "🔊 Sound";
});
document.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  if (state.screen === "menu" && ["1", "2", "3"].includes(k)) {
    const i = Number(k) - 1;
    if (i === 0 || progress[LEVELS[i - 1].id]?.stars > 0 || state.shot) startLevel(i);
    return;
  }
  if (k === "r" && state.screen === "menu") {
    progress = {}; saveProgress(progress); showMenu(); say("Saved stars cleared."); return;
  }
  if (k === "escape") { showMenu(); return; }
  if (k === "h") useHint();
  else if (k === "z") $("zoomBtn").click();
  else if (k === "p") togglePause();
  else if (k.startsWith("arrow") && state.screen === "play") {
    ev.preventDefault();
    state.cross.on = true;
    const step = ev.shiftKey ? 26 : 11;
    if (k === "arrowleft") state.cross.x -= step;
    if (k === "arrowright") state.cross.x += step;
    if (k === "arrowup") state.cross.y -= step;
    if (k === "arrowdown") state.cross.y += step;
    state.cross.x = Math.min(Math.max(state.cross.x, 8), SCENE_W - 8);
    state.cross.y = Math.min(Math.max(state.cross.y, 8), SCENE_H - 8);
  } else if (k === "enter" && state.screen === "play" && state.cross.on) {
    guess(state.cross.x, state.cross.y, 0);
  }
});

// --- Screenshot staging (?shot=cover|menu|night|win) -----------------------
// Deterministic poses for the dossier screenshots: real gameplay state,
// reached through the same code paths a player uses.
function stageShot() {
  if (!state.shot) { showMenu(); return; }
  if (state.shot === "menu") { showMenu(); return; }
  if (state.shot === "night") {
    startLevel(2);
    state.elapsed = 74; state.score = 500; state.hearts = 4; state.hints = 2;
    for (const key of ["clock", "lamp", "cat", "birds", "signal"]) state.found.add(key);
    say("Stasiun Malam: 6 differences still hiding in the dark.");
  } else if (state.shot === "win") {
    startLevel(0);
    state.elapsed = 96; state.hearts = 4; state.hints = 1; state.score = 700;
    for (const d of activeDiffs()) state.found.add(d.key);
    finishLevel(true);
  } else { // cover: dawn, mid-hunt, 4 of 7 found
    startLevel(0);
    state.elapsed = 47; state.score = 400; state.hearts = 5; state.hints = 3;
    for (const key of ["clock", "cat", "birds", "luggage"]) state.found.add(key);
    say("Peron Pagi: 3 differences left — can you spot them?");
  }
  updateHud();
}
stageShot();
cancelAnimationFrame(raf);
raf = requestAnimationFrame(frame);
// Small handle for automated UAT (read-only state + the same guess path).
window.__duaPeron = { state, guess, startLevel, showMenu, remaining, DIFFERENCES, LEVELS };
