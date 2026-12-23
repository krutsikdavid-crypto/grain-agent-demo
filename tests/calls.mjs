// Replays whole calls on a simulated clock: the person's voice, early words, final words, the model's digit.
import { Call } from "../src/brain.js";
const MS = { 1: 970, 2: 1955, 3: 3080, 4: 1320, 5: 1130, 6: 1955, 7: 1530, 8: 3940, 9: 480 };
const TXT = { 1: "Доброго дня!", 2: "Цікавить нас гречка на продаж.", 3: "Добре, тоді наш агроном вам перезвонить. Дякую.", 4: "Добре, вибачте, дякую.", 5: "Гречка на продаж.", 6: "Цікавить нас гречка на продаж.", 7: "Тоді наш агроном вам перезвонить.", 8: "Так, це автоматичний дзвінок, запис. А передзвонить вам людина.", 9: "Дякую." };
/** says: [start, words, {rate}] ; mode: "early" gives partial words, "late" only final ones */
export function play(says, { mode = "early", model = {}, noise = 0, seed = 1, base = 500000, mic = "ok", echo = false, phone = false, tail = "" } = {}) {
  let T = 0; const out = [], ev = []; let rnd = seed; const r = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  const c = new Call({
    choose: (n, x) => (n === 2 && (x.greets < 1 || (x.greets < 2 && !x.greeted)) ? { text: "Доброго дня! " + TXT[2] + tail, ms: 3255 + (tail ? 760 : 0) } : { text: TXT[n] + (n === 2 || n === 5 ? tail : ""), ms: MS[n] + (tail && (n === 2 || n === 5) ? 760 : 0) }),
    play: (n, clip) => { out.push([T, "▶", n]); if (echo) loud(clip); }, hush: () => out.push([T, "×"]), log: () => {}, finish: (x) => out.push([T, "■", x.join(": ")]),
  });
  // the loudspeaker is heard by the microphone: voice activity with a short tail, sometimes even our own words
  let echoTill = -1; const loud = (clip) => { const at = T, w = clip.text.split(" "); echoTill = at + clip.ms + 130; const seq = out.length;
    if (mode === "early") w.forEach((_, i) => ev.push([at + (clip.ms * (i + 1)) / w.length + 260, () => out.length <= seq + 1 && c.partial(w.slice(0, i + 1).join(" "), base + T)]));
    ev.push([at + clip.ms + 640, () => c.final(clip.text, base + T)]); ev.sort((a, b) => a[0] - b[0]); };
  const talk = says.map(([at, text, o = {}]) => { const w = text.split(" "), per = 1000 / (o.rate || 2.6), end = at + w.length * per; return { at, end, w, per, text: (o.after ? o.after + " " : "") + text, pre: o.after ? o.after + " " : "", part: o.part }; });
  for (const s of talk) {
    if (mode === "early") s.w.forEach((_, i) => ev.push([s.at + (i + 1) * s.per + 170 + r() * 120, () => c.partial(s.pre + s.w.slice(0, i + 1).join(" "), base + T)]));
    if (s.part) continue;
    const f = s.end + 480 + r() * 350; ev.push([f, () => c.final(s.text, base + T)]);
    if (model[s.text]) ev.push([f + 480, () => c.code(model[s.text], base + T)]);
  }
  ev.sort((a, b) => a[0] - b[0]);
  phone ? c.pickup(base) : c.greet(base);
  for (T = 0; T < 120000 && c.phase !== "over"; T += 16) {
    while (ev.length && ev[0][0] <= T) ev.shift()[1]();
    c.voice(mic === "deaf" ? false : mic === "stuck" ? true : talk.some((s) => T >= s.at && T < s.end) || (echo && T < echoTill && c.lastClip && T < c.lastEnd - base + 130 + (c.cur ? 1e9 : 0)) || (noise && r() < noise), base + T);
    if (c.cur && base + T >= c.cur.until) c.ended(base + T);
    c.tick(base + T);
  }
  const gaps = talk.map((s) => { const a = out.find((o) => o[1] === "▶" && o[0] >= s.end - 200); return a ? Math.round(a[0] - s.end) : null; });
  return { seq: out.filter((o) => o[1] === "▶").map((o) => o[2]).join(" "), out, res: out.at(-1)?.[2], done: c.phase === "over", gaps, len: Math.round(T / 100) / 10 };
}
const show = (name, says, o) => { for (const mode of ["early", "late"]) { const x = play(says, { ...o, mode }); if (process.env.V) console.log("      ", x.out.map((e) => e.join(" ")).join(" | ")); console.log(`${name.padEnd(34)} ${mode === "early" ? "швидко" : "повільно"} | ${x.seq.padEnd(16)} | ${String(x.res).padEnd(52)} | пауза ${x.gaps.join(", ")} мс | ${x.len} с`); } };
if (process.argv[1].endsWith("calls.mjs")) {
  show("звичайна згода", [[1500, "Доброго дня"], [6000, "Та є трохи"], [10800, "Добре, дякую"]]);
  show("алло, потім згода", [[1300, "Алло"], [7600, "Є"]]);
  show("нема", [[1400, "Доброго дня"], [6200, "Нема вже"]]);
  show("де ви раніше були", [[1400, "Да, слухаю"], [7300, "Ой, де ж ви раніше були"]]);
  show("скільки вам треба", [[1500, "Добрий день"], [6200, "А скільки вам треба?"], [11500, "Ну добре, хай дзвонить"]]);
  show("хто це, потім є", [[1500, "Алло"], [7400, "А хто це?"], [11400, "А, є трохи"]]);
  show("робот, потім є", [[1500, "Алло"], [7400, "А ти часом не робот?"], [13500, "Ну ясно, є трохи"]]);
  show("не розчув", [[1500, "Алло"], [7400, "Шо? Не чую"], [11500, "А, гречка. Нема"]]);
  show("мовчить весь час", []);
  show("мовчить після питання", [[1500, "Алло"]]);
  show("перебиває питання", [[1500, "Алло"], [4300, "Та нема вже, продав"]]);
  show("пізнє алло поверх питання", [[1500, "Доброго дня"], [2900, "Алло"], [6500, "Є"]]);
  show("угу поверх питання", [[1500, "Доброго дня"], [3600, "Угу"], [6500, "Є трохи"]]);
  show("є, пауза, вже продав", [[1500, "Доброго дня"], [6000, "Є"], [7100, "Але вже продав"]]);
  show("є, а почім (з паузою)", [[1500, "Доброго дня"], [6000, "Та є трохи"], [7500, "А почім берете?"]]);
  for (const d of [420, 520, 700, 1000]) show(`продовжує через ${d} мс`, [[1500, "Доброго дня"], [6000, "Та є трохи", { part: 1 }], [7154 + d, "а почім берете?", { after: "Та є трохи" }], [14000, "Добре"]]);
  show("є… але продав, одним реченням", [[1500, "Доброго дня"], [6000, "Та є", { part: 1 }], [7270, "але вже все продав", { after: "Та є" }]]);
  show("питає після прощання", [[1500, "Доброго дня"], [6000, "Є"], [10600, "А коли перезвоните?"]]);
  show("секунду, потім є", [[1500, "Алло"], [7400, "Секунду"], [13000, "Є дві тонни"]]);
  show("незрозуміле, вирішує модель", [[1500, "Алло"], [7400, "Дивлячись для чого вам"]], { model: { "Дивлячись для чого вам": 3 } });
  show("незрозуміле, модель мовчить", [[1500, "Алло"], [7400, "Внучка приїхала"], [13000, "Нема"]]);
  show("не дзвоніть одразу", [[1500, "Не дзвоніть мені більше"]]);
  for (const mic of ["deaf", "stuck"]) for (const w of ["Та є трохи", "Нема вже, продав"]) show(`${mic === "deaf" ? "тихий голос" : "рівний шум"}: ${w}`, [[1500, "Алло"], [7600, w]], { mic });
  show("погода", [[1500, "Алло"], [7400, "А яка у вас погода?"], [12500, "Та нема"]], { model: { "А яка у вас погода?": 5 } });
}
if (process.argv[1].endsWith("calls.mjs")) {
  console.log("\nгучномовець чує сам себе:");
  const L = [["згода", [[1700, "Доброго дня"], [6500, "Та є трохи"]], "1 2 3"], ["алло", [[1700, "Алло"], [7800, "Нема вже"]], "1 2 4"], ["може бути", [[1700, "Доброго дня"], [7600, "Може бути"]], "1 2 3"], ["у нас може бути", [[1700, "Алло"], [7700, "У нас може бути"]], "1 2 3"], ["мовчить після привітання", [], "1 2 5 4"], ["відповідає поверх кінця", [[1700, "Доброго дня"], [5150, "Є трохи"]], "1 2 3"], ["хто це", [[1700, "Алло"], [7700, "А хто це?"], [11000, "Є"]], "1 2 6 3"]];
  const seen = {}; let bad = 0; for (const [n, says, want] of L) for (const mode of ["early", "late"]) for (let seed = 1; seed < 40; seed++) { const x = play(says, { mode, echo: true, seed }); if (x.seq !== want || !x.done) { bad++; seen[n + mode] = (seen[n + mode] || 0) + 1; if (seen[n + mode] === 1) console.log("  !!", n, mode, x.seq, "|", x.out.map((e) => e.join(" ")).join(" | ")); } }
  console.log(`  ${L.length * 78} дзвінків, збоїв ${bad}`);
}
if (process.argv[1].endsWith("calls.mjs")) {
  console.log("\nпо телефону, людина відповідає першою:");
  show("алло, є", [[250, "Алло"], [6200, "Є трохи"]], { phone: true });
  show("слухаю, нема", [[400, "Так, слухаю"], [7000, "Нема вже"]], { phone: true });
  show("доброго дня, хто це", [[300, "Доброго дня"], [6600, "А хто це?"], [10500, "Є"]], { phone: true });
  show("підняли й мовчать", [[4200, "Алло"], [10800, "Є"]], { phone: true });
}
if (process.argv[1].endsWith("calls.mjs")) {
  console.log("\nфраза з «Є у вас?» і луна:");
  const E = " Є у вас?", L = [["мовчить", [], "1 2 5 4"], ["є", [[1700, "Алло"], [6700, "Є"]], "1 2 3"], ["є, одразу за фразою", [[1700, "Алло"], [6330, "Є"]], "1 2 3"], ["є, поверх кінця", [[1700, "Алло"], [6050, "Та є"]], "1 2 3"], ["нема", [[1700, "Алло"], [6700, "Нема"]], "1 2 4"], ["разом із луною", [[1700, "Алло"], [6400, "є", { after: "Доброго дня! Цікавить нас гречка на продаж. Є у вас?" }]], "1 2 3"], ["у нас є", [[1700, "Доброго дня"], [5400, "У нас є"]], "1 2 3"]];
  const seen = {}; let bad = 0; for (const [n, says, want] of L) for (const mode of ["early", "late"]) for (const echo of [true, false]) for (let seed = 1; seed < 25; seed++) { const x = play(says, { mode, echo, seed, tail: E }); if (x.seq !== want || !x.done) { bad++; const k = n + mode + echo; seen[k] = (seen[k] || 0) + 1; if (seen[k] === 1) console.log("  !!", n, mode, echo ? "луна" : "", x.seq, "|", x.out.map((e) => e.join(" ")).join(" | ")); } }
  console.log(`  ${L.length * 96} дзвінків, збоїв ${bad}`);
}

// random calls: nothing may hang, repeat itself endlessly or crash
if (process.argv[1].endsWith("calls.mjs")) {
  const P = ["Алло", "Доброго дня", "Є", "Нема", "Та є трохи, а почім берете?", "Угу", "Шо?", "А хто це?", "Ти робот?", "Секунду", "Е-е", "Вже продав", "Дивлячись для чого", "Добре, дякую", "До побачення", "А коли?", "...", "Не дзвоніть", "Є, але не продаємо", "Ну", "Я за кермом", "Внучка приїхала з міста і каже всяке"];
  let long = 0, worst = 0, many = 0, noRes = 0; const N = +process.env.N || 6000; let q = 7; const r = () => (q = (q * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) {
    let at = 1000 + r() * 1500; const says = [];
    for (let k = 0; k < 1 + r() * 7; k++) { const p = P[Math.floor(r() * P.length)]; says.push([at, p, { rate: 1.8 + r() * 2 }]); at += p.split(" ").length * 450 + 200 + r() * 6000; }
    const model = {}; for (const s of says) if (r() < 0.7) model[s[1]] = 2 + Math.floor(r() * 8);
    const x = play(says, { mode: r() < 0.5 ? "early" : "late", model, noise: r() < 0.25 ? 0.03 : 0, seed: 1 + i, mic: i % 10 === 0 ? "deaf" : i % 10 === 1 ? "stuck" : "ok", echo: i % 7 === 0 });
    if (!x.done) { noRes++; if (noRes < 4) console.log("не закінчився:", says.map((s) => Math.round(s[0]) + " " + s[1]).join(" / "), "|", x.seq); }
    const n = x.seq.split(" ").length; if (n > 9) many++; worst = Math.max(worst, n); long = Math.max(long, x.len);
  }
  console.log(`випадкових дзвінків ${N}: без кінця ${noRes}, найдовший ${long} с, найбільше фраз ${worst}, понад дев’ять фраз ${many}`);
}
