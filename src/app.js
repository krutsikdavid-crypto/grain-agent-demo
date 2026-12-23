import { Conversation } from "@elevenlabs/client";

// The voice, model and script live in the agents themselves, so the page never has to change with them.
const SEED = "agent_1201mahhk0befbj9gces7qvzdssy";
const CALLS = {
  seed1: { name: "Варіант 1", id: SEED, vars: { pytannia: "Чи можна у вас купити насіння гречки для посіву?", koly_ye: "Добре, тоді вам передзвонить наш агроном. Дякую!" } },
  seed2: { name: "Варіант 2", id: SEED, vars: { pytannia: "Чи є у вас насіння гречки для посіву?", koly_ye: "Добре, тоді вам передзвонить наш агроном. Дуже дякую!" } },
  soniashnyk: { name: "Соняшник", id: "agent_4901madgqr4kf7wsw5qyp6tqnndf" },
};
const ORIGIN = __TEST__ ? new URLSearchParams(location.search).get("origin") || undefined : undefined;
const $ = (id) => document.getElementById(id);
const BARS = 25;
const ua = navigator.userAgent;
// Browsers that live inside another app often get no microphone.
const INSIDE_APP = /; wv\)|FBAN|FBAV|Instagram|Telegram|Viber|Line\/|GSA\//i.test(ua);

let run = 0;          // every start or stop makes older async work stale
let agent = null;
let convo = null;
let raf = 0;
let clock = 0;
const diag = {};

function note(k, v) { diag[k] = v; $("diag").textContent = Object.entries({ ...diag, браузер: ua }).map(([a, b]) => `${a}: ${b}`).join("\n"); }
function status(t, hint = "") { $("status").textContent = t; $("hint").textContent = hint; }
function buttons(list) {
  $("actions").replaceChildren(...list.map(([label, fn, main]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.className = main ? "main" : "plain"; b.onclick = fn;
    return b;
  }));
}
function say(role, text) {
  text = (text || "").replace(/\[[a-z ]+\]\s*/gi, "").trim();   // tone marks are for the voice, not for reading
  if (!text) return;
  const p = document.createElement("p"), b = document.createElement("b");
  if (role === "user") p.className = "me";
  b.textContent = role === "user" ? "Ви" : "Софія";
  p.append(b, text);
  $("log").append(p);
  $("log").scrollTop = $("log").scrollHeight;
}
for (let i = 0; i < BARS; i++) $("meter").append(document.createElement("u"));
const bars = [...$("meter").children];
const levels = new Array(BARS).fill(0);
function draw(v) {
  levels.shift(); levels.push(Math.min(1, v));
  bars.forEach((b, i) => { b.style.transform = `scaleY(${(0.07 + 0.93 * levels[i]).toFixed(3)})`; });
}
function show(call) { $("home").hidden = call; $("call").hidden = !call; window.scrollTo(0, 0); }
function home() { stop(); show(false); }

async function stop() {
  run++;
  cancelAnimationFrame(raf); clearInterval(clock);
  const c = convo; convo = null;
  if (c) { try { await c.endSession(); } catch { /* already closed */ } }
}

function micProblem(kind) {
  const again = ["Спробувати ще раз", () => start(agent), true];
  const back = ["Назад", home];
  const copy = ["Скопіювати адресу", async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.target.textContent = "Адресу скопійовано"; }
    catch { e.target.textContent = location.href; }
  }];
  draw(0);
  if (kind === "denied") {
    status("Немає доступу до мікрофона", INSIDE_APP
      ? "Сторінку відкрито всередині іншого застосунку. Скопіюйте адресу й відкрийте її в Chrome або Safari."
      : "Дозвольте мікрофон для цього сайту в налаштуваннях браузера й спробуйте ще раз.");
    buttons([again, copy, back]);
  } else if (kind === "missing") {
    status("Мікрофон не знайдено", "Підключіть мікрофон або відкрийте сторінку на телефоні.");
    buttons([again, copy, back]);
  } else if (kind === "unsupported") {
    status("Цей браузер не дає мікрофон", "Скопіюйте адресу й відкрийте її в Chrome або Safari.");
    buttons([copy, back]);
  } else if (kind === "dead") {
    status("Мікрофон увімкнено, але звуку немає", "Найчастіше його зайняв інший застосунок. Завершіть дзвінок, диктофон або голосовий режим в іншій програмі й спробуйте ще раз.");
    buttons([again, copy, back]);
  }
}

async function start(a) {
  await stop();
  agent = a;
  const me = ++run;
  show(true);
  $("name").textContent = a.name; $("time").textContent = ""; $("log").replaceChildren(); $("meter").className = "";
  status("Телефонуємо вам", "Якщо браузер запитає про мікрофон, натисніть «Дозволити».");
  buttons([["Скасувати", home]]);
  note("дзвінок", a.name);
  note("всередині застосунку", INSIDE_APP ? "так" : "ні");
  if (!navigator.mediaDevices?.getUserMedia) return micProblem("unsupported");
  connect(me, "webrtc");
}

async function connect(me, via) {
  buttons([["Скасувати", home]]);
  note("зв’язок", via);
  let heard = false, peak = 0, listenFrom = 0, began = 0, lastLoud = 0;
  const waits = [];
  const switchOver = () => { note("перемикання", "webrtc не передав голос"); const c = convo; convo = null; c?.endSession().catch(() => {}); clearInterval(clock); cancelAnimationFrame(raf); $("log").replaceChildren(); connect(++run, "websocket"); };
  try {
    const c = await Conversation.startSession({
      agentId: agent.id,
      ...(agent.vars ? { dynamicVariables: agent.vars } : {}),
      connectionType: via,
      connectionDelay: { default: 0, android: 600, ios: 0 },
      ...(ORIGIN ? { origin: ORIGIN } : {}),
      onMessage: ({ message, role }) => {
        if (me !== run) return;
        if (role === "user") heard = true;
        say(role, message);
      },
      onModeChange: ({ mode }) => {
        if (me !== run) return;
        const talks = mode === "speaking";
        if (talks && lastLoud) {   // silence between the visitor's last sound and the reply
          waits.push(((performance.now() - lastLoud) / 1000).toFixed(1)); lastLoud = 0;
          note("пауза перед відповіддю, с", waits.join(", "));
        }
        $("meter").className = talks ? "agent-talks" : "";
        status(talks ? "Софія говорить" : "Слухаємо вас", talks ? "Можна перебивати." : "");
        if (!talks && !listenFrom) listenFrom = performance.now();
      },
      onError: (m) => { if (me === run) note("помилка", String(m)); },
      onDisconnect: (d) => { if (me === run) ended(d); },
    });
    if (me !== run) { c.endSession().catch(() => {}); return; }
    convo = c;
    note("розмова", c.getId());
    began = Date.now();
    clock = setInterval(() => { const s = Math.floor((Date.now() - began) / 1000); $("time").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }, 500);
    buttons([["Завершити розмову", async () => { const m = run; await stop(); if (m + 1 === run) finished(); }]]);
    const tick = () => {
      if (me !== run) return;
      const mine = c.getInputVolume() || 0;
      peak = Math.max(peak, mine);
      const talks = $("meter").className === "agent-talks";
      if (!talks && mine > 0.06) lastLoud = performance.now();
      draw((talks ? c.getOutputVolume() : mine) * 1.8);
      if (!heard && listenFrom && performance.now() - listenFrom > 6000) {
        listenFrom = performance.now();
        note("гучність у розмові", peak.toFixed(4));
        if (via === "webrtc" && peak < 0.01) return switchOver();
        status("Слухаємо вас", "Поки не чуємо слів. Говоріть ближче до телефону.");
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
  } catch (e) {
    if (me !== run) return;
    note(`помилка ${via}`, `${e.name || ""} ${e.message || e}`);
    const kind = { NotAllowedError: "denied", SecurityError: "denied", NotSupportedError: "denied", NotFoundError: "missing", NotReadableError: "dead" }[e.name];
    if (kind) { run++; return micProblem(kind); }
    if (via === "webrtc") return connect(++run, "websocket");
    status("Не вдалося з’єднатися", "Перевірте інтернет і спробуйте ще раз. Якщо не допоможе, відкрийте «Технічні дані» внизу й надішліть знімок екрана.");
    buttons([["Спробувати ще раз", () => start(agent), true], ["Назад", home]]);
  }
}
function finished() {
  draw(0); levels.fill(0); draw(0); $("meter").className = "";
  status("Розмову завершено", "");
  buttons([["Поговорити ще раз", () => start(agent), true], ["Інший варіант", home]]);
}
function ended(d) {
  run++; convo = null; clearInterval(clock); cancelAnimationFrame(raf);
  note("завершення", `${d?.reason || ""} ${d?.message || ""}`.trim());
  if (d?.reason === "error") {
    status("Зв’язок обірвався", "Спробуйте ще раз. Якщо повториться, відкрийте «Технічні дані» внизу й надішліть знімок екрана.");
    buttons([["Спробувати ще раз", () => start(agent), true], ["Назад", home]]);
  } else finished();
}
document.querySelectorAll("[data-call]").forEach((b) => { b.onclick = () => start(CALLS[b.dataset.call]); });
note("стан", "готово");
note("версія", "23.12, голос Надія");
