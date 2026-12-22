"use strict";
// Записи: signed ElevenLabs links expire at D.exp; then the page falls back to the public voice samples.
const D = /*DATA*/null;
const $ = s => document.querySelector(s);
const PLAY = s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.2v15.6c0 .8.9 1.3 1.6.8l11.6-7.8c.6-.4.6-1.2 0-1.6L8.6 3.4C7.900 2.900 7 3.400 7 4.200z"/></svg>`;
const PAUSE = s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><rect x="5.500" y="4" width="4.600" height="16" rx="1"/><rect x="13.900" y="4" width="4.600" height="16" rx="1"/></svg>`;
const mmss = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
const expired = () => Date.now() / 1000 > D.exp - 30;

/* ---------- conversation ---------- */
const call = new Audio(); call.preload = "auto";
const btn = $("#play"), seek = $("#seek"), wave = $("#wave"), lines = $("#lines");
let bars = [];
function drawWave() {
  const W = Math.max(200, Math.round(wave.clientWidth)), H = 84, n = W < 430 ? 48 : 96, k = D.call.wave.length / n, step = W / n;
  let s = "";
  for (let i = 0; i < n; i++) {
    const v = Math.max(...D.call.wave.slice(Math.floor(i * k), Math.floor((i + 1) * k)));
    const t = (i + .5) / n * D.call.dur;
    const j = D.call.turns.findIndex(([a, b]) => t >= a - .2 && t <= b + .2);
    const h = Math.max(5, v * H), x = i * step + step / 2, a = step * .37, y = H / 2, b = h / 2;
    const c = j < 0 ? "#3a626d" : D.lines[j][0] === "a" ? "#f4b71e" : "#8fb4bf";
    s += `<path data-t="${t.toFixed(2)}" fill="${c}" d="M${x.toFixed(1)} ${(y - b).toFixed(1)}C${(x + a * 1.35).toFixed(1)} ${(y - b * .55).toFixed(1)} ${(x + a * 1.35).toFixed(1)} ${(y + b * .55).toFixed(1)} ${x.toFixed(1)} ${(y + b).toFixed(1)}C${(x - a * 1.35).toFixed(1)} ${(y + b * .55).toFixed(1)} ${(x - a * 1.35).toFixed(1)} ${(y - b * .55).toFixed(1)} ${x.toFixed(1)} ${(y - b).toFixed(1)}Z"/>`;
  }
  wave.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}</svg>`;
  bars = [...wave.querySelectorAll("path")]; paint();
}
D.lines.forEach(([who, text], i) => {
  const li = document.createElement("li"), b = document.createElement("button"), n = document.createElement("b"), s = document.createElement("span");
  b.type = "button"; b.className = who; n.textContent = who === "a" ? "Агент" : "Продавець"; s.textContent = text;
  b.append(n, s); li.append(b); lines.append(li);
  b.onclick = () => { jump(D.call.turns[i][0] - .1); if (call.paused) start(); };
});
const rows = [...lines.querySelectorAll("button")];
function paint() {
  const t = call.currentTime || 0;
  $("#now").textContent = mmss(t); $("#all").textContent = mmss(D.call.dur);
  if (document.activeElement !== seek || !call.paused) seek.value = t / D.call.dur * 100;
  seek.setAttribute("aria-valuetext", mmss(t));
  bars.forEach(p => p.classList.toggle("on", +p.dataset.t <= t));
  let cur = -1; if (t > 0.05 && !call.ended) D.call.turns.forEach(([a], i) => { if (t >= a - .15) cur = i; });
  rows.forEach((r, i) => r.classList.toggle("cur", i === cur));
}
function face(el, playing, size) { el.innerHTML = playing ? PAUSE(size) : PLAY(size); }
function jump(t) { t = Math.min(Math.max(0, t), D.call.dur - .05); try { call.currentTime = t; } catch (e) {} paint(); }
function callDown() { $("#msg").textContent = "Запис тимчасово недоступний"; btn.classList.remove("wait"); btn.disabled = true; btn.style.opacity = .4; }
function start() {
  stopVoice();
  if (expired()) return callDown();
  btn.classList.add("wait");
  call.play().catch(e => { btn.classList.remove("wait"); if (e.name !== "AbortError") callDown(); });
}
btn.onclick = () => call.paused ? start() : call.pause();
seek.oninput = () => jump(seek.value / 100 * D.call.dur);
call.onplay = () => { face(btn, true, 30); btn.setAttribute("aria-label", "Пауза"); loop(); };
call.onplaying = () => btn.classList.remove("wait");
call.onwaiting = () => btn.classList.add("wait");
call.onpause = () => { face(btn, false, 32); btn.classList.remove("wait"); btn.setAttribute("aria-label", "Слухати розмову"); paint(); };
call.onended = () => { call.currentTime = 0; paint(); };
call.onerror = callDown;
call.onseeked = paint;
let raf = 0;
function loop() { cancelAnimationFrame(raf); paint(); vpaint(); if (!call.paused || !voice.paused) raf = requestAnimationFrame(loop); }

/* ---------- voices ---------- */
const voice = new Audio(); voice.preload = "none";
let cur = -1; const cards = [], dead = new Set();
D.voices.forEach((v, i) => {
  const li = document.createElement("li"), b = document.createElement("button");
  b.type = "button"; b.className = "v"; b.setAttribute("aria-label", `Слухати голос: ${v.name}, ${v.note}`);
  const g = document.createElement("div"), d = document.createElement("div"), n = document.createElement("b"), s = document.createElement("span"), p = document.createElement("i");
  g.className = "go"; n.textContent = v.name; s.textContent = v.note; d.append(n, s); b.append(g, d, p); li.append(b); $("#" + v.g).append(li);
  face(g, false, 24); cards.push({ b, g, p }); b.onclick = () => toggleVoice(i);
});
function src(i) { return expired() || dead.has(i) ? D.voices[i].alt : D.voices[i].src; }
function toggleVoice(i) {
  if (cur === i && !voice.paused) return voice.pause();
  call.pause();
  if (cur !== i || voice.ended || voice.error) { stopVoice(); cur = i; voice.src = src(i); }
  playVoice(i);
}
function playVoice(i) {
  cards[i].g.classList.add("wait");
  voice.volume = src(i) === D.voices[i].src ? D.voices[i].vol : .8;
  voice.play().catch(e => { if (e.name !== "AbortError") failVoice(i); });
}
function failVoice(i) {
  if (cur !== i) return;
  if (!dead.has(i) && !expired()) { dead.add(i); $("#same").textContent = "Зразки українських голосів із бібліотеки ElevenLabs."; voice.src = src(i); return playVoice(i); }
  cards[i].g.classList.remove("wait"); face(cards[i].g, false, 24);
}
function stopVoice() { if (cur < 0) return; voice.pause(); const c = cards[cur]; c.g.classList.remove("wait"); face(c.g, false, 24); c.p.style.setProperty("--p", 0); cur = -1; }
function vpaint() { if (cur >= 0 && voice.duration) cards[cur].p.style.setProperty("--p", Math.min(1, voice.currentTime / voice.duration)); }
voice.onplay = () => { if (cur >= 0) face(cards[cur].g, true, 24); loop(); };
voice.onplaying = () => { if (cur >= 0) cards[cur].g.classList.remove("wait"); };
voice.onpause = () => { if (cur >= 0) { face(cards[cur].g, false, 24); cards[cur].g.classList.remove("wait"); } };
voice.onended = () => { if (cur >= 0) cards[cur].p.style.setProperty("--p", 0); };
voice.onerror = () => { if (cur >= 0 && voice.getAttribute("src")) failVoice(cur); };

/* ---------- go ---------- */
face(btn, false, 32);
if (expired()) { callDown(); $("#same").textContent = "Зразки українських голосів із бібліотеки ElevenLabs."; }
else call.src = D.call.src;
drawWave(); let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawWave, 120); });
