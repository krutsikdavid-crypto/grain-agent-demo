import { Conversation } from "@elevenlabs/client";
import { Call } from "./brain.js";
import { CLIPS, ALL } from "./sets.js";

const AGENT = "agent_5001mahxdkm7edd8awxcqwartx77", VERSION = "z5";
const Q = new URLSearchParams(location.search);
const ORIGIN = __TEST__ ? Q.get("origin") || undefined : undefined;
const $ = (id) => document.getElementById(id);
const ua = navigator.userAgent;
const INSIDE_APP = /; wv\)|FBAN|FBAV|Instagram|Telegram|Viber|Line\/|GSA\//i.test(ua);
let run = 0, convo = null, ctx = null, raf = 0, call = null, prev = "", demo = 0;
const diag = {};
const now = () => performance.now();
function note(k, v) { diag[k] = v; $("diag").textContent = Object.entries({ ...diag, браузер: ua }).map(([a, b]) => `${a}: ${b}`).join("\n"); }
function status(t, hint = "") { $("status").textContent = t; $("hint").textContent = hint; }
function button(label, fn, main) { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.className = main ? "main" : "plain"; b.onclick = fn; return b; }
function buttons(list) { $("actions").replaceChildren(...list.map((x) => button(...x))); }
function show(id) { for (const s of ["home", "call"]) $(s).hidden = s !== id; window.scrollTo(0, 0); }

/* ---------- conversation on screen ---------- */
let live = null;
function say(role, text, early) {
  if (role === "user" && live) { live.lastChild.textContent = text; if (!early) live = null; return; }   // the line grows while the person speaks
  const p = document.createElement("p"), b = document.createElement("b");
  if (role === "user") p.className = "me";
  b.textContent = role === "user" ? "Ви" : "Дзвінок"; p.append(b, text); $("log").append(p); $("log").scrollTop = $("log").scrollHeight;
  if (role === "user" && early) live = p;
}
const BARS = 25, levels = new Array(BARS).fill(0);
for (let i = 0; i < BARS; i++) $("meter").append(document.createElement("u"));
const bars = [...$("meter").children];
function draw(v) { levels.shift(); levels.push(Math.min(1, v)); bars.forEach((b, i) => { b.style.transform = `scaleY(${(0.07 + 0.93 * levels[i]).toFixed(3)})`; }); }

/* ---------- recordings ---------- */
const store = new Map();
let sounding = null;
async function fetchClip(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status}`); return ctx.decodeAudioData(await r.arrayBuffer()); }
async function load(c) {
  if (store.has(c)) return;
  try { store.set(c, { buf: await fetchClip(c.src), from: c.from || 0, to: c.to }); }
  catch (e) { if (!c.spare) throw e; note("запасний запис", e.message); store.set(c, { buf: await fetchClip(c.spare), from: 0 }); }
  const s = store.get(c); c.ms = Math.round(((s.to || s.buf.duration) - s.from) * 1000);
}
function audio() { ctx ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }); if (ctx.state !== "running") ctx.resume().catch(() => {}); return ctx; }
async function ready() { audio(); await Promise.all(ALL.map(load)); }
function hush(ms = 60) { const s = sounding; sounding = null; if (!s) return; s.node.onended = null; s.gain.gain.setTargetAtTime(0, ctx.currentTime, ms / 3000); try { s.node.stop(ctx.currentTime + ms / 1000 + 0.05); } catch { /* finished */ } }
function sound(c, done) {
  hush(); const a = store.get(c), node = ctx.createBufferSource(), gain = ctx.createGain(), s = { node, gain };
  node.buffer = a.buf; node.connect(gain).connect(ctx.destination); node.onended = () => setTimeout(() => { if (sounding === s) { sounding = null; done?.(); } }, Math.min(300, 1000 * (ctx.outputLatency || 0.03)));
  a.to ? node.start(0, a.from, a.to - a.from) : node.start(0, a.from); sounding = s;
}
let ring = null;
function ringing(on) {   // the tone heard while a call is being connected
  if (ring) { clearInterval(ring.timer); try { ring.osc.stop(); } catch { /* stopped */ } ring = null; }
  if (!on) return;
  const osc = ctx.createOscillator(), g = ctx.createGain(); osc.frequency.value = 425; g.gain.value = 0; osc.connect(g).connect(ctx.destination); osc.start();
  const beep = () => { const t = ctx.currentTime; g.gain.setTargetAtTime(0.05, t, 0.01); g.gain.setTargetAtTime(0, t + 1, 0.01); };
  beep(); ring = { osc, timer: setInterval(beep, 4000) };
}

/* ---------- microphone: is somebody speaking right now ---------- */
let stream = null;
if (navigator.mediaDevices?.getUserMedia) {
  const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { const s = await ask(c); if (s.getAudioTracks().length) stream = s; return s; };
}
class Ear {
  constructor() { this.floor = 0.004; this.level = 0; this.run = 0; this.peak = 0; this.on = false; this.low = 1; this.count = 0; this.lows = []; }
  attach() {
    if (this.stream === stream || !stream || stream.getAudioTracks()[0]?.readyState !== "live") return;
    this.src?.disconnect(); this.stream = stream;
    this.src = ctx.createMediaStreamSource(stream); this.an = ctx.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = 0; this.src.connect(this.an); this.buf = new Float32Array(1024);
  }
  calm() { this.floor = this.floor * 0.85 + this.level * 0.15; }            // the service is sure nobody speaks
  hear(loud) {   // loud: a recording is sounding, so its echo must not count
    this.attach(); if (!this.an) return false;
    this.an.getFloatTimeDomainData(this.buf); let e = 0; for (const x of this.buf) e += x * x; const v = (this.level = Math.sqrt(e / this.buf.length));
    this.peak = Math.max(this.peak, v);
    this.floor = v < this.floor ? this.floor * 0.7 + v * 0.3 : Math.min(this.floor * 1.0006 + 0.0000005, 0.05);
    if (!loud) {
      this.low = Math.min(this.low, v);
      if (++this.count >= 6) { this.lows.push(this.low); if (this.lows.length > 22) this.lows.shift(); this.low = 1; this.count = 0; }
      const base = this.lows.length > 12 ? Math.min(...this.lows) : 0; if (base > this.floor) this.floor += (base - this.floor) * 0.12;
    }
    this.floor = Math.max(this.floor, 0.0006);
    const start = Math.max(loud ? 0.022 : 0.009, this.floor * (loud ? 6 : 3.6)), stay = Math.max(loud ? 0.016 : 0.0065, this.floor * (loud ? 4 : 2.3));
    this.run = v > start ? this.run + 1 : v > stay && this.on ? this.run : 0;
    this.on = this.on ? v > stay : this.run >= 2; return this.on;
  }
}

/* ---------- the call ---------- */
async function stop() {
  run++; cancelAnimationFrame(raf); hush(); ringing(false); call = null;
  const c = convo; convo = null; if (c) { try { await c.endSession(); } catch { /* closed */ } }
}
const home = () => { stop(); show("home"); journal(); };
function micProblem(kind) {
  const again = ["Спробувати ще раз", start, true], back = ["Назад", home];
  const copy = ["Скопіювати адресу", async (e) => { try { await navigator.clipboard.writeText(location.href); e.target.textContent = "Адресу скопійовано"; } catch { e.target.textContent = location.href; } }];
  ringing(false); draw(0);
  if (kind === "denied") status("Немає доступу до мікрофона", INSIDE_APP ? "Сторінку відкрито всередині іншого застосунку. Скопіюйте адресу й відкрийте її в Chrome або Safari." : "Дозвольте мікрофон для цього сайту в налаштуваннях браузера й спробуйте ще раз.");
  else if (kind === "missing") status("Мікрофон не знайдено", "Підключіть мікрофон або відкрийте сторінку на телефоні.");
  else if (kind === "unsupported") status("Цей браузер не дає мікрофон", "Скопіюйте адресу й відкрийте її в Chrome або Safari.");
  else status("Мікрофон увімкнено, але звуку немає", "Завершіть дзвінок, диктофон або голосовий режим в іншій програмі й спробуйте ще раз.");
  buttons(kind === "unsupported" ? [copy, back] : [again, copy, back]);
}
function broken(text = "Не вдалося з’єднатися") {
  stop(); $("meter").className = "";
  status(text, "Перевірте інтернет і спробуйте ще раз. Якщо не допоможе, відкрийте «Технічні дані» внизу й надішліть знімок екрана.");
  buttons([["Спробувати ще раз", start, true], ["Назад", home]]);
}
async function start() {
  demo++; await stop(); const me = ++run;
  show("call"); $("time").textContent = ""; $("log").replaceChildren(); $("result").hidden = true; $("meter").className = ""; $("call").className = ""; live = null;
  status("З’єднуємо", "Якщо браузер запитає про мікрофон, натисніть «Дозволити».");
  buttons([["Скасувати", home]]);
  note("версія", VERSION); note("всередині застосунку", INSIDE_APP ? "так" : "ні");
  if (!navigator.mediaDevices?.getUserMedia) return micProblem("unsupported");
  try { audio(); ringing(true); await ready(); } catch (e) { note("записи", e.message); if (me === run) broken("Не вдалося завантажити записи"); return; }
  if (me === run) connect(me, "webrtc");
}
async function connect(me, via) {
  note("зв’язок", via);
  const alive = () => me === run, ear = new Ear(); let early = 0, first = 0, quiet = 0, began = 0;
  const c = new Call({
    choose(n, x) {
      const s = CLIPS[n];
      if (n === 2) return x.greets < 2 && !x.greeted ? s.hello : s.plain;     // “Алло” is greeted first, “Доброго дня” is not
      if (n === 5) return x.why === "short" || x.played.includes(5) ? s[1] : s[0];
      if (n === 7) return x.played.includes(7) || x.played.includes(3) ? s[1] : s[0];
      return s[0];
    },
    play(n, clip) { status("Говорить запис", "Можна перебивати."); $("meter").className = "agent-talks"; sound(clip, () => { if (!alive()) return; heard(); c.ended(now()); }); },
    hush() { hush(); heard(); },
    log: say,
    finish(result) { if (alive()) finish(me, c, ear, result, via, early, Date.now() - began); },
  });
  const heard = () => { $("meter").className = ""; status("Слухаємо вас"); };
  try {
    const s = await Conversation.startSession({
      agentId: AGENT, connectionType: via, connectionDelay: { default: 0, android: 600, ios: 0 }, ...(ORIGIN ? { origin: ORIGIN } : {}),
      dynamicVariables: { storinka: VERSION, poperednii: prev || "-" },
      onIncomingEvent: (e) => {
        if (!alive() || !began) return;
        if (e.type === "tentative_user_transcript") { early++; c.partial((e.tentative_user_transcription_event?.user_transcript || "").trim(), now()); }
        else if (e.type === "vad_score") { quiet = (e.vad_score_event?.vad_score ?? 1) < 0.15 ? quiet + 1 : 0; if (quiet >= 3 && !sounding) ear.calm(); }
      },
      onMessage: ({ message, role }) => { if (!alive() || !began) return; role === "user" ? c.final((message || "").trim(), now()) : c.code(+(/[2-9]/.exec(message || "") || [0])[0], now()); },
      onError: (m) => { if (alive()) note("помилка", String(m)); },
      onDisconnect: (d) => { if (!alive()) return; note("завершення", `${d?.reason || ""} ${d?.message || ""}`.trim()); d?.reason === "error" ? broken("Зв’язок обірвався") : c.end(); },
    });
    if (!alive()) { s.endSession().catch(() => {}); return; }
    s.setVolume({ volume: 0 });      // the digit itself is never heard
    convo = s; call = c; ringing(false); began = Date.now(); note("розмова", s.getId());
    buttons([["Завершити розмову", () => c.end()]]);
    c.greet(now());
    const tick = () => {
      if (!alive()) return; const t = now();
      c.voice(ear.hear(!!sounding), t); c.tick(t); if (!alive()) return;
      draw(sounding ? 0.25 + 0.3 * Math.abs(Math.sin(t / 130)) : Math.min(1, ear.level * 7));
      const sec = Math.floor((Date.now() - began) / 1000); $("time").textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
      if (!first && sec > 7) { first = 1; if (ear.peak < 0.0015) { if (via === "webrtc") { note("перемикання", "немає звуку"); const x = convo; convo = null; hush(); x?.endSession().catch(() => {}); $("log").replaceChildren(); return connect(++run, "websocket"); } $("hint").textContent = "Не чуємо звуку. Говоріть ближче до телефону."; } }
      raf = requestAnimationFrame(tick);
    };
    tick();
  } catch (e) {
    if (!alive()) return;
    note(`помилка ${via}`, `${e.name || ""} ${e.message || e}`);
    const kind = { NotAllowedError: "denied", SecurityError: "denied", NotSupportedError: "denied", NotFoundError: "missing", NotReadableError: "dead" }[e.name];
    if (kind) { run++; return micProblem(kind); }
    if (via === "webrtc") return connect(++run, "websocket");
    broken();
  }
}

/* ---------- result and journal ---------- */
const KEY = "grechka-journal";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return memory; } };
let memory = [];
const write = (a) => { memory = a; try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* private window */ } };
function finish(me, c, ear, [label, next], via, early, ms) {
  const waits = c.waits.map((x) => Math.round(x)), avg = waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0;
  prev = `${c.played.join(",")}; паузи ${waits.join(",") || "-"} мс; ранніх слів ${early}; гучність ${ear.peak.toFixed(3)}/${ear.floor.toFixed(4)}; ${via}; ${label}`;
  note("підсумок", prev);
  stop(); $("meter").className = ""; levels.fill(0); draw(0);
  const row = { at: Date.now(), label, next, quote: (c.quote || "").trim(), sec: Math.round(ms / 1000) };
  write([row, ...read()].slice(0, 200));
  $("call").className = "done"; window.scrollTo(0, 0);
  status("Дзвінок завершено"); $("result").hidden = false; $("result").replaceChildren(card(row));
  if (avg) $("hint").textContent = `Середня пауза перед відповіддю: ${(avg / 1000).toFixed(1).replace(".", ",")} с`;
  buttons([["Подзвонити ще раз", start, true], ["До журналу", home]]);
}
function card(r) {
  const d = document.createElement("div"), b = document.createElement("b"), p = document.createElement("p"), q = document.createElement("p"); d.className = "card";
  b.textContent = { Є: "Гречка є", Немає: "Гречки немає" }[r.label] || r.label; b.dataset.kind = r.label === "Є" ? "yes" : "no"; p.textContent = r.next; q.className = "quote"; q.textContent = r.quote ? `«${r.quote.replace(/[.…]+$/, "")}»` : "";
  const m = document.createElement("small"), t = new Date(r.at), two = (x) => String(x).padStart(2, "0"); m.textContent = `${two(t.getDate())}.${two(t.getMonth() + 1)}, ${two(t.getHours())}:${two(t.getMinutes())} · ${r.sec} с`;
  d.append(b); if (r.next) d.append(p); if (r.quote) d.append(q); d.append(m); return d;
}
function journal() {
  const a = read(); $("journal").replaceChildren(...a.map(card)); $("empty").hidden = !!a.length; $("tools").hidden = !a.length;
}
$("copy").onclick = async (e) => {
  const t = [["Дата", "Час", "Результат", "Що далі", "Відповідь", "Тривалість, с"], ...read().map((r) => { const d = new Date(r.at); return [d.toLocaleDateString("uk-UA"), d.toLocaleTimeString("uk-UA"), r.label, r.next, r.quote, r.sec]; })].map((x) => x.join("\t")).join("\n");
  try { await navigator.clipboard.writeText(t); e.target.textContent = "Скопійовано"; } catch { e.target.textContent = "Браузер не дав скопіювати"; } setTimeout(() => { e.target.textContent = "Скопіювати таблицею"; }, 1800);
};
let sure = 0;
$("clear").onclick = (e) => { if (!sure) { sure = 1; e.target.textContent = "Точно очистити?"; setTimeout(() => { sure = 0; e.target.textContent = "Очистити"; }, 2500); return; } sure = 0; write([]); e.target.textContent = "Очистити"; journal(); };
$("start").onclick = start;
$("listen").onclick = async (e) => {
  const me = ++demo, b = e.target; hush(); if (b.dataset.on) { delete b.dataset.on; b.textContent = "Послухати фрази"; return; }
  b.dataset.on = "1"; b.textContent = "Зупинити"; try { await ready(); } catch { b.textContent = "Записи не завантажились"; return; }
  for (const c of [CLIPS[2].hello, CLIPS[3][0], CLIPS[4][0], CLIPS[5][0], CLIPS[7][1]]) { if (me !== demo) return; await new Promise((r) => sound(c, r)); await new Promise((r) => setTimeout(r, 700)); }
  if (me === demo) { delete b.dataset.on; b.textContent = "Послухати фрази"; }
};
addEventListener("pagehide", () => stop());
let away = 0;
document.addEventListener("visibilitychange", () => { clearTimeout(away); if (document.hidden) away = setTimeout(() => call?.end(), 4000); });
if (__TEST__) window.__call = () => call;
note("версія", VERSION); journal();
