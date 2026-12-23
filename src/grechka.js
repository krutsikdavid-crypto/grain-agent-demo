import { Conversation } from "@elevenlabs/client";
import { Call, pick } from "./brain.js";
import { VARIANTS, allOf } from "./sets.js";

const AGENT = "agent_5001mahxdkm7edd8awxcqwartx77", VERSION = "z11";
const Q = new URLSearchParams(location.search);
const ORIGIN = __TEST__ ? Q.get("origin") || undefined : undefined;
const $ = (id) => document.getElementById(id);
const ua = navigator.userAgent;
const INSIDE_APP = /; wv\)|FBAN|FBAV|Instagram|Telegram|Viber|Line\/|GSA\//i.test(ua);
const PHONE = (/iPhone|iPad/.exec(ua) || /Android/.exec(ua) || ["комп’ютер"])[0] + " " + ((/(?:OS|Android) ([\d_.]+)/.exec(ua) || [])[1] || "") + " " + ((/(CriOS|SamsungBrowser|MiuiBrowser|OPR|YaBrowser|Firefox|FxiOS|Edg|Chrome|Version)\/[\d]+/.exec(ua) || [])[0] || "");
let V = VARIANTS[0];      // the variant being called
let run = 0, convo = null, ctx = null, raf = 0, call = null, demo = 0;
const diag = {};
const now = () => performance.now();
const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
let prev = read("grechka-prev") || "";
function note(k, v) { diag[k] = v; $("diag").textContent = Object.entries({ ...diag, браузер: ua }).map(([a, b]) => `${a}: ${b}`).join("\n"); }
function status(t, hint = "") { $("status").textContent = t; $("hint").textContent = hint; }
function button(label, fn, cls) { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.className = cls || "plain"; b.onclick = fn; return b; }
function buttons(list) { $("actions").replaceChildren(...list.map(([l, f, main]) => button(l, f, main ? "main" : "plain"))); }
function show(id) { for (const s of ["home", "call"]) $(s).hidden = s !== id; window.scrollTo(0, 0); }

/* ---------- conversation on screen ---------- */
let live = null, lastPhrase = null;
function say(role, text, early) {
  if (role === "user" && live) { live.lastChild.textContent = text; if (!early) live = null; return; }   // the line grows while the person speaks
  const p = document.createElement("p"), b = document.createElement("b");
  if (role === "user") p.className = "me";
  b.textContent = role === "user" ? "Ви" : "Дзвінок"; p.append(b, text); $("log").append(p); $("log").scrollTop = $("log").scrollHeight;
  if (role === "user" && early) live = p;
  if (role !== "user") lastPhrase = p;
}
const BARS = 25, levels = new Array(BARS).fill(0);
for (let i = 0; i < BARS; i++) $("meter").append(document.createElement("u"));
const bars = [...$("meter").children];
function draw(v) { levels.shift(); levels.push(Math.min(1, v)); bars.forEach((b, i) => { b.style.transform = `scaleY(${(0.07 + 0.93 * levels[i]).toFixed(3)})`; }); }

/* ---------- recordings ---------- */
const store = new Map();
let sounding = null;
async function fetchClip(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status}`); const b = await r.arrayBuffer(); return new Promise((ok, no) => { const p = ctx.decodeAudioData(b, ok, no); p?.then?.(ok, no); }); }
async function load(c) {
  if (store.has(c)) return;
  try { store.set(c, { buf: await fetchClip(c.src), from: c.from || 0, to: c.to }); }
  catch (e) { if (!c.spare) throw e; note("запасний запис", e?.message || "немає"); store.set(c, { buf: await fetchClip(c.spare), from: 0 }); }
  const s = store.get(c); c.ms = Math.round(((s.to || s.buf.duration) - s.from) * 1000);
}
function audio() { ctx ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }); if (ctx.state !== "running") ctx.resume().catch(() => {}); return ctx; }
async function ready() { audio(); await Promise.all(allOf(V.clips).map(load)); }
function hush(ms = 60) { const s = sounding; sounding = null; if (!s) return; s.node.onended = null; s.gain.gain.setTargetAtTime(0, ctx.currentTime, ms / 3000); try { s.node.stop(ctx.currentTime + ms / 1000 + 0.05); } catch { /* finished */ } }
function sound(c, done) {
  hush(); audio(); const a = store.get(c), node = ctx.createBufferSource(), gain = ctx.createGain(), s = { node, gain };
  node.buffer = a.buf; node.connect(gain).connect(ctx.destination);
  node.onended = () => setTimeout(() => { if (sounding === s) { sounding = null; done?.(); } }, Math.min(300, 1000 * (ctx.outputLatency || 0.03)));   // the loudspeaker lags behind the audio clock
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
/* the service's own voice must never be heard; iPhones ignore volume, so its players are muted outright */
const still = () => { for (const a of document.querySelectorAll("audio")) if (!a.muted) { a.muted = true; a.volume = 0; } };
new MutationObserver(still).observe(document.body, { childList: true });

/* ---------- microphone ---------- */
const MD = navigator.mediaDevices; window.__md = MD;                       // held on purpose: Safari forgets the wrapper below otherwise
const openNative = MD?.getUserMedia?.bind(MD);
let mine = null;                                                            // the only real capture on the page
const alive = (s) => s?.getAudioTracks()[0]?.readyState === "live";
if (openNative) MD.getUserMedia = async (c) => (c?.audio && alive(mine) ? new MediaStream(mine.getAudioTracks().map((t) => t.clone())) : openNative(c));
async function openMic() { if (!alive(mine)) mine = await openNative({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); return mine; }
function closeMic() { mine?.getTracks().forEach((t) => t.stop()); mine = null; }
class Ear {   // is somebody speaking right now
  constructor(stream) {
    Object.assign(this, { floor: 0.004, level: 0, run: 0, peak: 0, on: false, low: 1, count: 0, lows: [] }); if (!stream) return;
    this.track = stream.getAudioTracks()[0];
    this.src = ctx.createMediaStreamSource(stream); this.an = ctx.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = 0; this.src.connect(this.an); this.buf = new Float32Array(1024);
  }
  calm() { if (this.an) this.floor = Math.max(0.0006, this.floor * 0.85 + this.level * 0.15); }     // the service is sure nobody speaks
  hear(loud) {   // loud: a recording is sounding, so its echo must not count
    if (!this.an) return false;
    this.an.getFloatTimeDomainData(this.buf); let e = 0; for (const x of this.buf) e += x * x; const v = (this.level = Math.sqrt(e / this.buf.length));
    this.peak = Math.max(this.peak, v);
    this.floor = v < this.floor ? this.floor * 0.7 + v * 0.3 : Math.min(this.floor * 1.0006 + 0.0000005, 0.05);
    if (!loud) {   // background noise is measured from the quietest moments of the last two seconds
      this.low = Math.min(this.low, v);
      if (++this.count >= 6) { this.lows.push(this.low); if (this.lows.length > 22) this.lows.shift(); this.low = 1; this.count = 0; }
      const base = this.lows.length > 12 ? Math.min(...this.lows) : 0; if (base > this.floor) this.floor += (base - this.floor) * 0.12;
    }
    this.floor = Math.max(this.floor, 0.0006);
    const start = Math.max(loud ? 0.022 : 0.009, this.floor * (loud ? 6 : 3.6)), stay = Math.max(loud ? 0.016 : 0.0065, this.floor * (loud ? 4 : 2.3));
    this.run = v > start ? this.run + 1 : v > stay && this.on ? this.run : 0;
    this.on = this.on ? v > stay : this.run >= 2; return this.on;
  }
  dead() { return !this.an || this.peak < 0.0008; }                          // not even a rustle: the phone gives no sound at all
  close() { this.src?.disconnect(); }
}

/* ---------- the call ---------- */
async function stop() {
  run++; cancelAnimationFrame(raf); hush(); ringing(false); call = null; quick(null);
  const c = convo; convo = null; if (c) { try { await c.endSession(); } catch { /* closed */ } }
  if (!convo) closeMic();
}
const home = () => { stop(); show("home"); journal(); };
const copyLink = ["Скопіювати адресу", async (e) => { try { await navigator.clipboard.writeText(location.href); e.target.textContent = "Адресу скопійовано"; } catch { e.target.textContent = location.href; } }];
function micProblem(kind) {
  ringing(false); draw(0);
  if (kind === "missing") status("Мікрофон не знайдено", "Можна відповідати кнопками або відкрити сторінку на іншому телефоні.");
  else if (kind === "unsupported") status("Цей браузер не дає мікрофон", "Скопіюйте адресу й відкрийте її в Chrome або Safari. Або відповідайте кнопками.");
  else status("Немає доступу до мікрофона", INSIDE_APP ? "Сторінку відкрито всередині іншого застосунку. Скопіюйте адресу й відкрийте її в Chrome або Safari. Або відповідайте кнопками." : "Дозвольте мікрофон для цього сайту в налаштуваннях браузера. Або відповідайте кнопками.");
  buttons([["Відповідати кнопками", () => start("tap"), true], ["Спробувати з мікрофоном", () => start()], copyLink, ["Назад", home]]);
}
function broken(text = "Не вдалося з’єднатися") {
  stop(); $("meter").className = "";
  status(text, "Перевірте інтернет і спробуйте ще раз. Якщо не допоможе, відкрийте «Технічні дані» внизу й надішліть знімок екрана.");
  buttons([["Спробувати ще раз", () => start(), true], ["Назад", home]]);
}
/* answers for those who cannot or do not want to speak */
const REPLIES = { hello: ["Алло, слухаю"], asked: ["Є трохи", "Вже немає", "А почім берете?", "А хто це?"] };
let shown = "";
function quick(c) {
  const key = c ? c.phase : ""; if (key === shown) return; shown = key; const list = REPLIES[key] || [];
  $("quick").hidden = !list.length; $("chips").replaceChildren(...list.map((t) => button(t, () => { if (call === c) { taps++; c.tap(t, now()); quick(c); } }, "chip")));
}
let taps = 0;
async function start(mode, variant) {
  if (variant) V = variant;
  demo++; await stop(); const me = ++run; taps = 0;
  show("call"); $("time").textContent = ""; $("log").replaceChildren(); $("result").hidden = true; $("meter").className = ""; $("call").className = ""; live = null;
  status("З’єднуємо", mode === "tap" ? "" : "Якщо браузер запитає про мікрофон, натисніть «Дозволити».");
  buttons([["Скасувати", home]]);
  $("name").textContent = V === VARIANTS[0] ? "Гречка на продаж" : V.name; note("версія", `${VERSION}, ${V.id}`); note("пристрій", PHONE.trim()); note("всередині застосунку", INSIDE_APP ? "так" : "ні");
  let stream = null;
  try {
    audio(); ringing(true); const clips = ready(); clips.catch(() => {});
    if (mode !== "tap") {
      if (!openNative) { await clips; return me === run && micProblem("unsupported"); }
      try { stream = await openMic(); } catch (e) { note("мікрофон", `${e.name || ""} ${e.message || ""}`); if (me === run) micProblem(e.name === "NotFoundError" ? "missing" : "denied"); return; }
      if (me !== run) return;
    }
    await clips;
  } catch (e) { note("записи", e?.message || String(e)); if (me === run) broken("Не вдалося завантажити записи"); return; }
  if (me !== run) return;
  if (!stream) { ringing(false); return talk(me, new Ear(null), { via: "кнопки", early: 0, words: 0 }); }
  const t = stream.getAudioTracks()[0]; note("мікрофон", `${t.label || "без назви"}; вимкнено системою: ${t.muted ? "так" : "ні"}`);
  connect(me, new Ear(stream), "webrtc");
}
async function connect(me, ear, via) {
  note("зв’язок", via); const s = { via, early: 0, words: 0, quiet: 0 }, on = () => me === run && call;
  try {
    const x = await Conversation.startSession({
      agentId: AGENT, connectionType: via, connectionDelay: { default: 0, android: 0, ios: 0 }, ...(ORIGIN ? { origin: ORIGIN } : {}),
      dynamicVariables: { storinka: `${VERSION} ${V.id}`, poperednii: prev || "-", prystrii: `${PHONE.trim()}; ${diag["мікрофон"] || "-"}; ${INSIDE_APP ? "у застосунку" : "браузер"}`.slice(0, 180) },
      onIncomingEvent: (e) => {
        if (!on()) return;
        if (e.type === "tentative_user_transcript") { s.early++; call.partial((e.tentative_user_transcription_event?.user_transcript || "").trim(), now()); }
        else if (e.type === "vad_score") { s.quiet = (e.vad_score_event?.vad_score ?? 1) < 0.15 ? s.quiet + 1 : 0; if (s.quiet >= 3 && !sounding) ear.calm(); }
      },
      onMessage: ({ message, role }) => { if (!on()) return; const text = (message || "").trim(); if (role === "user") { if (/[a-zа-яіїєґ]/i.test(text)) s.words++; call.final(text, now()); } else call.code(+(/^\s*([2-9])\b/.exec(text) || [0, 0])[1], now()); },
      onError: (m) => { if (me === run) note("помилка", String(m)); },
      onDisconnect: (d) => { if (me !== run) return; note("завершення", `${d?.reason || ""} ${d?.message || ""}`.trim()); if (d?.reason === "error") broken("Зв’язок обірвався"); else call?.end(); },
    });
    if (me !== run) { x.endSession().catch(() => {}); return; }
    x.setVolume({ volume: 0 }); still(); convo = x; note("розмова", x.getId()); ringing(false); talk(me, ear, s);
  } catch (e) {
    if (me !== run) return;
    note(`помилка ${via}`, `${e.name || ""} ${e.message || e}`);
    if (via === "webrtc") return connect(me, ear, "websocket");
    broken();
  }
}
function talk(me, ear, s) {
  const began = Date.now(); let warned = false;
  const turn = () => { $("meter").className = ""; status(c.phase === "asked" ? "Ваша черга: чи є гречка?" : "Слухаємо вас", ear.an ? "Відповідайте вголос." : "Відповідайте кнопкою."); };
  const c = (call = new Call({
    choose: (n, x) => pick(n, x, V.clips),
    play(n, clip) { status("Говорить запис", ear.an ? "Можна перебивати." : ""); $("meter").className = "agent-talks"; sound(clip, () => { if (me !== run) return; turn(); c.ended(now()); if (!ear.an && c.phase !== "bye") c.hold(now(), 25000); }); },
    hush() { hush(); turn(); },
    log: say, unsay() { lastPhrase?.remove(); },      // a phrase cut at its first word is not worth a line
    finish(result) { if (me === run) finish(c, ear, result, s, Date.now() - began); },
  }));
  buttons([["Завершити розмову", () => c.end()]]);
  c.greet(now());
  const tick = () => {
    if (me !== run) return; const t = now();
    c.voice(ear.hear(!!sounding), t); c.tick(t); if (me !== run) return;
    quick(c);
    if (!warned && ear.an && c.phase === "asked" && !sounding && t - c.lastEnd > 2200 && ear.dead() && !s.words && !taps) {   // the microphone is on, yet not a single sound came
      warned = true; status("Вас не чути", "Телефон не передає звук із мікрофона. Відповідайте кнопкою. Або закрийте інший дзвінок чи диктофон і спробуйте ще раз."); c.hold(t, 25000);
    }
    draw(sounding ? 0.25 + 0.3 * Math.abs(Math.sin(t / 130)) : Math.min(1, ear.level * 7));
    const sec = Math.floor((Date.now() - began) / 1000); $("time").textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
    raf = requestAnimationFrame(tick);
  };
  tick();
}

/* ---------- result and journal ---------- */
const KEY = "grechka-journal";
let memory = [];
const rows = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return memory; } };
const write = (a) => { memory = a; save(KEY, JSON.stringify(a)); };
function finish(c, ear, [label, next], s, ms) {
  const waits = c.waits.map((x) => Math.round(x)), avg = waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0;
  const deaf = label === "Не відповів" && ear.an && ear.dead() && !taps && !s.words;
  prev = `${c.played.join(",")}; паузи ${waits.join(",") || "-"} мс; ранніх слів ${s.early}; фраз ${s.words}; кнопок ${taps}; гучність ${ear.peak.toFixed(4)}/${ear.floor.toFixed(4)}; ${s.via}; ${deaf ? "без звуку" : label}; ${PHONE.trim()}`;
  save("grechka-prev", prev); note("підсумок", prev); ear.close();
  stop(); $("meter").className = ""; levels.fill(0); draw(0); $("call").className = "done"; window.scrollTo(0, 0);
  if (deaf) {
    status("Вас не було чути", "Телефон не передав жодного звуку. Закрийте інший дзвінок чи диктофон, перевірте дозвіл на мікрофон і спробуйте ще раз. Або відповідайте кнопками.");
    buttons([["Відповідати кнопками", () => start("tap"), true], ["Спробувати з мікрофоном", () => start()], ["Назад", home]]); return;
  }
  const row = { v: V === VARIANTS[0] ? "" : V.name, at: Date.now(), label, next, quote: (c.quote || "").trim(), sec: Math.round(ms / 1000) };
  write([row, ...rows()].slice(0, 200));
  status("Дзвінок завершено"); $("result").hidden = false; $("result").replaceChildren(card(row));
  if (avg) $("hint").textContent = `Середня пауза перед відповіддю: ${(avg / 1000).toFixed(1).replace(".", ",")} с`;
  buttons([["Подзвонити ще раз", () => start(s.via === "кнопки" ? "tap" : undefined), true], ["До журналу", home]]);
}
function card(r) {
  const d = document.createElement("div"), b = document.createElement("b"), p = document.createElement("p"), q = document.createElement("p"); d.className = "card";
  b.textContent = { Є: "Гречка є", Немає: "Гречки немає" }[r.label] || r.label; b.dataset.kind = r.label === "Є" ? "yes" : "no"; p.textContent = r.next; q.className = "quote"; q.textContent = r.quote ? `«${r.quote.replace(/[.…]+$/, "")}»` : "";
  const m = document.createElement("small"), t = new Date(r.at), two = (x) => String(x).padStart(2, "0"); m.textContent = `${two(t.getDate())}.${two(t.getMonth() + 1)}, ${two(t.getHours())}:${two(t.getMinutes())} · ${r.sec} с${r.v ? ` · ${r.v}` : ""}`;
  d.append(b); if (r.next) d.append(p); if (r.quote) d.append(q); d.append(m); return d;
}
function journal() { const a = rows(); $("journal").replaceChildren(...a.map(card)); $("empty").hidden = !!a.length; $("tools").hidden = !a.length; }
$("copy").onclick = async (e) => {
  const t = [["Дата", "Час", "Результат", "Що далі", "Відповідь", "Тривалість, с"], ...rows().map((r) => { const d = new Date(r.at); return [d.toLocaleDateString("uk-UA"), d.toLocaleTimeString("uk-UA"), r.label, r.next, r.quote, r.sec]; })].map((x) => x.join("\t")).join("\n");
  try { await navigator.clipboard.writeText(t); e.target.textContent = "Скопійовано"; } catch { e.target.textContent = "Браузер не дав скопіювати"; } setTimeout(() => { e.target.textContent = "Скопіювати таблицею"; }, 1800);
};
let sure = 0;
$("clear").onclick = (e) => { if (!sure) { sure = 1; e.target.textContent = "Точно очистити?"; setTimeout(() => { sure = 0; e.target.textContent = "Очистити"; }, 2500); return; } sure = 0; write([]); e.target.textContent = "Очистити"; journal(); };
$("start").onclick = () => start(undefined, VARIANTS[0]);

/* ---------- the phrases of every variant, one by one ---------- */
let playing = null;
function rest() { if (playing) { delete playing.dataset.on; playing = null; } }
const three = (v) => [["Початок розмови", v.clips[2].hello], ["Якщо гречка є", v.clips[3][0]], ["Якщо гречки немає", v.clips[4][0]]];
function phrase([when, c]) {
  const b = document.createElement("button"), i = document.createElement("i"), s = document.createElement("span"), h = document.createElement("b");
  b.type = "button"; b.className = "phrase"; h.textContent = when; s.append(h, c.text); b.append(i, s);
  b.onclick = async () => {
    const me = ++demo, same = playing === b; hush(); rest(); if (same) return;
    playing = b; b.dataset.on = "1"; try { audio(); await load(c); } catch { rest(); s.lastChild.textContent = "Запис не завантажився. Перевірте інтернет."; return; }
    if (me === demo) sound(c, () => { if (playing === b) rest(); });
  };
  return b;
}
const MAIN = three(VARIANTS[0]);
$("phrases").replaceChildren(...MAIN.map(phrase));
$("variants").replaceChildren(...VARIANTS.slice(1).map((v) => {
  const box = document.createElement("section"), h = document.createElement("h3"), own = three(v).filter(([, c], i) => c !== MAIN[i][1]);   // only what differs from the main one
  box.className = "variant"; h.textContent = v.name; box.append(h, ...own.map(phrase), button("Подзвонити", () => start(undefined, v))); return box;
}));
addEventListener("pagehide", () => stop());
let away = 0;
document.addEventListener("visibilitychange", () => { clearTimeout(away); if (document.hidden) away = setTimeout(() => call?.end(), 4000); });   // a hidden page must not keep the call running
if (__TEST__) window.__call = () => call;
note("версія", VERSION); journal();
