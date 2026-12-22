import { Conversation } from "@elevenlabs/client";

const AGENTS = {
  sofia: { name: "Софія", id: "agent_4901madgqr4kf7wsw5qyp6tqnndf" },
  andrii: { name: "Андрій", id: "agent_2601madgy48xefw8zkcttnzqg18v" },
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
  if (!text) return;
  const p = document.createElement("p"), b = document.createElement("b");
  if (role === "user") p.className = "me";
  b.textContent = role === "user" ? "Ви" : agent.name;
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

// Listens for the visitor's own voice before any paid minute is spent.
async function checkMic(me) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (me !== run) return "stale";
    await ctx.resume();
    const track = stream.getAudioTracks()[0];
    note("мікрофон", `${track.label || "без назви"}, ${track.readyState}${track.muted ? ", приглушений системою" : ""}`);
    status("Скажіть «алло»", "Перевіряємо, чи чути вас.");
    const an = ctx.createAnalyser(); an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    let peak = 0, loud = 0;
    const until = performance.now() + 9000;
    while (performance.now() < until) {
      await new Promise((r) => setTimeout(r, 40));
      if (me !== run) return "stale";
      an.getFloatTimeDomainData(buf);
      let sum = 0; for (const x of buf) sum += x * x;
      const rms = Math.sqrt(sum / buf.length);
      peak = Math.max(peak, rms);
      if (rms > 0.012) loud++;
      draw(rms * 9);
      if (loud >= 5) { note("рівень", peak.toFixed(4)); return "ok"; }
    }
    note("рівень", peak.toFixed(4) + (peak < 0.0005 ? ", повна тиша" : ""));
    return peak < 0.0005 ? "dead" : "quiet";
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
  }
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
  } else {
    status("Вас майже не чути", "Піднесіть телефон ближче й скажіть кілька слів. Можна почати й так.");
    buttons([again, ["Почати розмову", () => connect(++run, "webrtc")], back]);
  }
}

async function start(a) {
  await stop();
  agent = a;
  const me = ++run;
  show(true);
  $("name").textContent = a.name; $("time").textContent = ""; $("log").replaceChildren(); $("meter").className = "";
  status("Вмикаємо мікрофон", "Якщо браузер запитає дозвіл, натисніть «Дозволити».");
  buttons([["Скасувати", home]]);
  note("всередині застосунку", INSIDE_APP ? "так" : "ні");
  if (!navigator.mediaDevices?.getUserMedia) return micProblem("unsupported");
  let res;
  try { res = await checkMic(me); }
  catch (e) {
    if (me !== run) return;
    note("помилка мікрофона", `${e.name}: ${e.message}`);
    return micProblem(e.name === "NotFoundError" ? "missing" : e.name === "NotReadableError" ? "dead" : "denied");
  }
  if (res === "stale" || me !== run) return;
  note("перевірка", res);
  if (res !== "ok") return micProblem(res);
  connect(me, "webrtc");
}

async function connect(me, via) {
  status("Чуємо вас, з’єднуємо", "Кілька секунд.");
  buttons([["Скасувати", home]]);
  note("зв’язок", via);
  let heard = false, peak = 0, listenFrom = 0, began = 0;
  const switchOver = () => { note("перемикання", "webrtc не передав голос"); const c = convo; convo = null; c?.endSession().catch(() => {}); clearInterval(clock); cancelAnimationFrame(raf); $("log").replaceChildren(); connect(++run, "websocket"); };
  try {
    const c = await Conversation.startSession({
      agentId: agent.id,
      connectionType: via,
      ...(ORIGIN ? { origin: ORIGIN } : {}),
      onMessage: ({ message, role }) => {
        if (me !== run) return;
        if (role === "user") heard = true;
        say(role, message);
      },
      onModeChange: ({ mode }) => {
        if (me !== run) return;
        const talks = mode === "speaking";
        $("meter").className = talks ? "agent-talks" : "";
        status(talks ? `${agent.name} говорить` : "Слухаємо вас", talks ? "Можна перебивати." : "");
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
      draw((talks ? c.getOutputVolume() : mine) * 1.8);
      if (!heard && listenFrom && performance.now() - listenFrom > 11000) {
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
    if (via === "webrtc") return connect(++run, "websocket");
    status("Не вдалося з’єднатися", "Перевірте інтернет і спробуйте ще раз. Якщо не допоможе, відкрийте «Технічні дані» внизу й надішліть знімок екрана.");
    buttons([["Спробувати ще раз", () => start(agent), true], ["Назад", home]]);
  }
}
function finished() {
  draw(0); levels.fill(0); draw(0); $("meter").className = "";
  status("Розмову завершено", "");
  buttons([["Поговорити ще раз", () => start(agent), true], ["Обрати іншого агента", home]]);
}
function ended(d) {
  run++; convo = null; clearInterval(clock); cancelAnimationFrame(raf);
  note("завершення", `${d?.reason || ""} ${d?.message || ""}`.trim());
  if (d?.reason === "error") {
    status("Зв’язок обірвався", "Спробуйте ще раз. Якщо повториться, відкрийте «Технічні дані» внизу й надішліть знімок екрана.");
    buttons([["Спробувати ще раз", () => start(agent), true], ["Назад", home]]);
  } else finished();
}
document.querySelectorAll(".agent").forEach((b) => { b.onclick = () => start(AGENTS[b.dataset.agent]); });
note("стан", "готово");
