import { Conversation } from "@elevenlabs/client";
import { SETS } from "./sets.js";

// The agent only picks a number. What the visitor hears is a recorded phrase played by this page.
const AGENT = "agent_5001mahxdkm7edd8awxcqwartx77";
const Q = new URLSearchParams(location.search);
const ORIGIN = __TEST__ ? Q.get("origin") || undefined : undefined;
const $ = (id) => document.getElementById(id);
const ua = navigator.userAgent;
const INSIDE_APP = /; wv\)|FBAN|FBAV|Instagram|Telegram|Viber|Line\/|GSA\//i.test(ua);
const CLOSING = new Set([3, 4, 9]);
let run = 0, set = null, convo = null, raf = 0, clock = 0, ctx = null;
const diag = {};
function note(k, v) { diag[k] = v; $("diag").textContent = Object.entries({ ...diag, браузер: ua }).map(([a, b]) => `${a}: ${b}`).join("\n"); }
function status(t, hint = "") { $("status").textContent = t; $("hint").textContent = hint; }
function buttons(list) {
  $("actions").replaceChildren(...list.map(([label, fn, main]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.className = main ? "main" : "plain"; b.onclick = fn; return b;
  }));
}
function say(role, text) {
  const p = document.createElement("p"), b = document.createElement("b");
  if (role === "user") p.className = "me";
  b.textContent = role === "user" ? "Ви" : "Запис";
  p.append(b, text); $("log").append(p); $("log").scrollTop = $("log").scrollHeight;
}
const BARS = 25, levels = new Array(BARS).fill(0);
for (let i = 0; i < BARS; i++) $("meter").append(document.createElement("u"));
const bars = [...$("meter").children];
function draw(v) { levels.shift(); levels.push(Math.min(1, v)); bars.forEach((b, i) => { b.style.transform = `scaleY(${(0.07 + 0.93 * levels[i]).toFixed(3)})`; }); }
function show(call) { $("home").hidden = call; $("call").hidden = !call; window.scrollTo(0, 0); }
function home() { stop(); show(false); }

/* ---------- recorded phrases ---------- */
const cache = new Map();
let voice = null;   // what is sounding now
let turnOf = {};
async function audio(url) {
  if (cache.has(url)) return cache.get(url);
  let got;
  try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); got = { buf: await ctx.decodeAudioData(await r.arrayBuffer()) }; }
  catch (e) { note("запис через плеєр", String(e.message || e)); const el = new Audio(); el.preload = "auto"; el.src = url; got = { el }; }
  cache.set(url, got); return got;
}
async function ready(s) {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  await Promise.all([...new Set(Object.values(s.clips).flat().map((c) => c.src))].map(audio));
}
const textOf = (s, n, next = 0) => { const a = [].concat(s.clips[n]); return a[((turnOf[n] ?? -1) + next + a.length) % a.length].text; };
function hush() {
  const v = voice; voice = null; if (!v) return;
  clearTimeout(v.timer);
  if (v.src) { v.src.onended = null; v.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.025); try { v.src.stop(ctx.currentTime + 0.12); } catch { /* ended */ } }
  if (v.el) v.el.pause();
}
function sound(s, n, done) {
  hush();
  const all = [].concat(s.clips[n]), c = all[(turnOf[n] = (turnOf[n] ?? -1) + 1) % all.length], a = cache.get(c.src), from = c.from || 0, v = { n };
  const end = () => { if (voice === v) { voice = null; done?.(); } };
  if (a.buf) {
    v.src = ctx.createBufferSource(); v.gain = ctx.createGain(); v.src.buffer = a.buf;
    v.src.connect(v.gain).connect(ctx.destination); v.src.onended = end;
    c.to ? v.src.start(0, from, c.to - from) : v.src.start(0, from);
  } else {
    v.el = a.el; a.el.currentTime = from;
    a.el.play().catch((e) => note("помилка запису", String(e.message || e)));
    v.timer = setTimeout(() => { a.el.pause(); end(); }, ((c.to || 6) - from) * 1000);
  }
  voice = v;
}

/* ---------- quick answers that need no thinking ---------- */
const norm = (t) => " " + t.toLowerCase().replace(/[’'`ʼ]/g, "").replace(/[^a-zа-яіїєґё0-9?]+/gi, " ").replace(/\?/g, " ? ").replace(/ +/g, " ").trim() + " ";
const HELLO = /^ ((алло|ало|альо|алё|але|да|так|слухаю|слушаю|добрий|доброго|добрый|день|дня|вечір|вечора|ранок|ранку|здрастуйте|здравствуйте|вітаю|кажіть|говоріть|говорите|ну) )+$/;
const ROBOT = /( робот| бот | автомат|нейромереж|нейросет|штучн\S* інтелект|искусственн| жива людина| живий ви| живой | программа | програма )/;
const WHO = /( хто це | хто ви | хто говорить| хто дзвонить| это кто| кто это| кто вы| кто звонит|(звідки|откуда|де взяли|где взяли).{0,25}(номер|телефон)|(номер|телефон).{0,25}(звідки|откуда|взяли)|що за фірма|шо за фірма|что за фирма)/;
const NO = /( нема | немає | нету | вже продав| вже продали| уже продал| закінчил| закончил| не сію| не сіяв| не сіяли| не сеял| не сеем| раніше були| раньше были)/;
const YES = /^ (ну |та |да |так |ага |а )*(так|да|є|єсть|есть|є трохи|трохи є|есть немного|звичайно|канєшно|конечно є?|є гречка|гречка є)( є| есть)? $/;
const HAS = /( є | єсть | есть | ще | час| врем| можу| могу)/;
const BYE = /^ ((до|побачення|свидания|бувайте|дякую|спасибі|спасибо|добре|хорошо|ладно|ага|угу|всього|всего|доброго|хорошего|гарного|дня|давайте|давай|ну|все|всьо|і|вам|также|так|да|окей|чекаю|чекаємо|жду) )+$/;
const NOD = /^ ((угу|ага|мгм|м|так|да|ну) )+$/;
function quick(text, asked) {
  const t = norm(text), words = t.trim().split(" ").length;
  if (ROBOT.test(t)) return 8;
  if (WHO.test(t)) return 6;
  if (!asked) return HELLO.test(t) ? 2 : 0;
  if (t.includes("?")) return 0;
  if (YES.test(t)) return 3;
  if (NO.test(t) && words <= 7 && !HAS.test(t)) return 4;
  return 0;
}
if (__TEST__) window.__quick = quick;
function echoOf(text, phrase) {   // the phone's own loudspeaker heard by the microphone
  const a = norm(text).trim().split(" "), b = new Set(norm(phrase).trim().split(" "));
  return a.length > 1 && a.filter((w) => b.has(w)).length / a.length >= 0.75;
}

/* ---------- the call ---------- */
async function stop() {
  run++; cancelAnimationFrame(raf); clearInterval(clock); hush();
  const c = convo; convo = null;
  if (c) { try { await c.endSession(); } catch { /* closed */ } }
}
function micProblem(kind) {
  const again = ["Спробувати ще раз", () => start(set), true], back = ["Назад", home];
  const copy = ["Скопіювати адресу", async (e) => { try { await navigator.clipboard.writeText(location.href); e.target.textContent = "Адресу скопійовано"; } catch { e.target.textContent = location.href; } }];
  draw(0);
  if (kind === "denied") status("Немає доступу до мікрофона", INSIDE_APP ? "Сторінку відкрито всередині іншого застосунку. Скопіюйте адресу й відкрийте її в Chrome або Safari." : "Дозвольте мікрофон для цього сайту в налаштуваннях браузера й спробуйте ще раз.");
  else if (kind === "missing") status("Мікрофон не знайдено", "Підключіть мікрофон або відкрийте сторінку на телефоні.");
  else if (kind === "unsupported") status("Цей браузер не дає мікрофон", "Скопіюйте адресу й відкрийте її в Chrome або Safari.");
  else status("Мікрофон увімкнено, але звуку немає", "Завершіть дзвінок, диктофон або голосовий режим в іншій програмі й спробуйте ще раз.");
  buttons(kind === "unsupported" ? [copy, back] : [again, copy, back]);
}
async function start(s) {
  await stop(); set = s; turnOf = {}; const me = ++run;
  show(true); $("name").textContent = s.name; $("time").textContent = ""; $("log").replaceChildren(); $("meter").className = "";
  status("Телефонуємо вам", "Якщо браузер запитає про мікрофон, натисніть «Дозволити».");
  buttons([["Скасувати", home]]);
  note("голос", s.name); note("всередині застосунку", INSIDE_APP ? "так" : "ні");
  if (!navigator.mediaDevices?.getUserMedia) return micProblem("unsupported");
  await ready(s);
  if (me === run) connect(me, "webrtc");
}
async function connect(me, via) {
  note("зв’язок", via);
  let asked = false, repeats = 0, closing = false, result = "Не з’ясовано", lastText = "", skip = false, open = false, mute = false, seen = false, lastReact = 0;
  let lastLoud = 0, spoke = 0, wait = 0, peak = 0, from = 0;
  const waits = [], used = [];
  const alive = () => me === run;
  const later = (ms, fn) => { clearTimeout(wait); wait = setTimeout(() => { if (!alive()) return; if (performance.now() - spoke < 1300) return later(900, fn); fn(); }, ms); };
  const finish = () => { if (alive()) { clearTimeout(wait); note("підсумок", result); note("фрази", used.join(", ")); stop().then(() => over(result)); } };

  function react(n, silent) {
    if (!alive()) return;
    if (closing && (n === 3 || n === 9)) return later(600, finish);   // already said goodbye
    if (n === 2 && asked) n = 5;
    if (n >= 5 && n <= 7 && !asked) n = 2;            // the question also answers “who is it?”
    if (n === 5 && ++repeats > (silent ? 1 : 2)) { n = 4; mute = true; }
    if (n === 2) asked = true;
    if (n === 3) result = "Гречка є. Передати агроному";
    if (n === 7 && asked && !closing) result = "Гречка є, питає про умови. Передати агроному";
    if (n === 9 && seen && result === "Не з’ясовано") result = "Гречка є. Передати агроному";
    if (n === 4) {
      const t = norm(lastText);
      result = /(не дзвон|не набира|не звон|приберіть)/.test(t) ? "Просить більше не дзвонити"
        : /( пізніш| позже| потом| кермом| рулем| зайнят| не можу| не могу| незручно| чоловік| мужа)/.test(t) ? "Набрати пізніше"
        : mute ? "Не відповів на запитання" : "Гречки немає";
    }
    closing = CLOSING.has(n); lastReact = performance.now(); open = false; clearTimeout(wait); used.push(n);
    if (lastLoud) { waits.push(((performance.now() - lastLoud) / 1000).toFixed(1)); lastLoud = 0; note("пауза перед відповіддю, с", waits.join(", ")); }
    say("agent", textOf(set, n, 1)); status("Звучить запис", "Можна перебивати."); $("meter").className = "agent-talks";
    sound(set, n, () => {
      if (!alive()) return;
      $("meter").className = ""; status("Слухаємо вас"); from ||= performance.now();
      if (closing) later(2000, finish);
      else if (!asked) later(2600, () => react(2));
      else later(5200, () => react(5, true));
    });
  }
  function heard(text) {
    skip = false;
    if (!text || /^[.…\s]+$/.test(text)) return;          // the service reports silence this way
    if ((voice || performance.now() - lastReact < 4500) && echoOf(text, textOf(set, used.at(-1)))) { skip = true; note("відлуння", text); return; }
    say("user", text);
    if (voice && NOD.test(norm(text)) && !CLOSING.has(voice.n)) { skip = true; return; }
    if (voice && asked && HELLO.test(norm(text)) && !YES.test(norm(text))) { skip = true; return; }
    if (performance.now() - lastReact < 700 && open === "answered") { open = false; return; }  // the number came before the words
    if (asked && /( є | єсть | есть )/.test(norm(text)) && !NO.test(norm(text))) seen = true;
    lastText = text; open = true; clearTimeout(wait);
    if (closing && BYE.test(norm(text))) { skip = true; open = false; return later(voice ? 1500 : 500, finish); }
    const n = quick(text, asked);
    if (n) { skip = true; react(n); }
  }
  function picked(message) {
    const n = +(/[2-9]/.exec(message || "") || [0])[0];
    if (!n) return;
    if (skip) { skip = false; return; }
    if (!open) return;                                     // answers to silence are timed by this page
    react(n);
  }
  try {
    const c = await Conversation.startSession({
      agentId: AGENT, connectionType: via, connectionDelay: { default: 0, android: 600, ios: 0 }, ...(ORIGIN ? { origin: ORIGIN } : {}),
      onMessage: ({ message, role }) => { if (alive()) role === "user" ? heard((message || "").trim()) : picked(message); },
      onError: (m) => { if (alive()) note("помилка", String(m)); },
      onDisconnect: (d) => { if (alive()) { note("завершення", `${d?.reason || ""} ${d?.message || ""}`.trim()); d?.reason === "error" ? broken() : finish(); } },
    });
    if (!alive()) { c.endSession().catch(() => {}); return; }
    c.setVolume({ volume: 0 });   // the number itself is never heard
    convo = c; note("розмова", c.getId());
    const began = Date.now();
    clock = setInterval(() => { const s = Math.floor((Date.now() - began) / 1000); $("time").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }, 500);
    buttons([["Завершити розмову", finish]]);
    const greet = (more) => {
      used.push(1); lastReact = performance.now(); say("agent", textOf(set, 1, 1)); status("Звучить запис"); $("meter").className = "agent-talks";
      sound(set, 1, () => { if (!alive()) return; $("meter").className = ""; status("Слухаємо вас"); from ||= performance.now(); if (!asked) later(more ? 1700 : 1900, () => (more ? greet(false) : react(2))); });
    };
    greet(true);
    const tick = () => {
      if (!alive()) return;
      const mine = c.getInputVolume() || 0; peak = Math.max(peak, mine);
      if (!voice && mine > 0.06) { lastLoud = spoke = performance.now(); }
      draw((voice ? 0.25 + 0.3 * Math.abs(Math.sin(performance.now() / 130)) : mine * 1.8));
      if (from && peak < 0.01 && performance.now() - from > 6000) {
        note("гучність", peak.toFixed(4));
        if (via === "webrtc") { const x = convo; convo = null; hush(); clearTimeout(wait); clearInterval(clock); x?.endSession().catch(() => {}); $("log").replaceChildren(); return connect(++run, "websocket"); }
        from = performance.now(); status("Слухаємо вас", "Не чуємо звуку. Говоріть ближче до телефону.");
      }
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
function broken() {
  run++; hush(); clearInterval(clock); cancelAnimationFrame(raf); convo = null; $("meter").className = "";
  status("Не вдалося з’єднатися", "Перевірте інтернет і спробуйте ще раз. Якщо не допоможе, відкрийте «Технічні дані» внизу й надішліть знімок екрана.");
  buttons([["Спробувати ще раз", () => start(set), true], ["Назад", home]]);
}
function over(result) {
  levels.fill(0); draw(0); $("meter").className = "";
  status("Дзвінок завершено", `Підсумок: ${result}.`);
  buttons([["Подзвонити ще раз", () => start(set), true], ["Назад", home]]);
}

/* ---------- first screen ---------- */
let demo = 0;
async function listen(s, b) {
  const me = ++demo; hush(); document.querySelectorAll(".listen").forEach((x) => { x.textContent = "Послухати голос"; });
  if (b.dataset.on) { delete b.dataset.on; return; }
  document.querySelectorAll(".listen").forEach((x) => delete x.dataset.on); b.dataset.on = "1"; b.textContent = "Зупинити";
  await ready(s);
  for (const n of [1, 2, 3, 4]) {
    if (me !== demo) return;
    if (n === 1) turnOf[1] = -1;
    await new Promise((r) => sound(s, n, r)); await new Promise((r) => setTimeout(r, 650));
  }
  if (me === demo) { b.textContent = "Послухати голос"; delete b.dataset.on; }
}
for (const s of SETS) {
  const d = document.createElement("section"), h = document.createElement("h2"), p = document.createElement("p"), b = document.createElement("button"), l = document.createElement("button");
  h.textContent = s.name; p.textContent = s.lead; b.className = "main"; b.type = l.type = "button"; b.dataset.set = s.key; b.textContent = "Почати дзвінок"; b.onclick = () => { demo++; start(s); };
  l.className = "plain listen"; l.textContent = "Послухати голос"; l.onclick = () => listen(s, l);
  d.append(h, p, b, l); $("sets").append(d);
}
note("версія", "23.12, справжній запис");
