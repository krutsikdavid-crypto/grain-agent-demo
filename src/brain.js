// Understands an answer and decides which recorded phrase comes next.
// No browser code here, so the whole conversation can be replayed in tests.

/* ---------- words ---------- */
export const norm = (t) => " " + String(t || "").toLowerCase().replace(/[’'`ʼ"«»]/g, "").replace(/ё/g, "е").replace(/[^a-zа-яіїєґ0-9?]+/gi, " ").replace(/\?/g, " ? ").replace(/ +/g, " ").trim() + " ";
// hesitation sounds and small words that carry no meaning
export const core = (t) => { let s = norm(t), p; do { p = s; s = s.replace(/ (е+|м+|ем+|гм+|хм+|ой|ох|ну|та|от|ото|ось|оце|ж|же|вже ж|тобто|короче|знаєте|понимаете)(?= )/g, ""); } while (s !== p); return s.trim() ? s : " "; };
const words = (t) => (t.trim() ? t.trim().split(" ").filter((w) => w !== "?").length : 0);

const GREETS = /( добр(ий|ого|ый|ое|е|ої) (день|дня|вечір|вечора|вечер|ранок|ранку|утро)| добридень| добривечір| здраст| здравст| вітаю| привіт| привет| здоров| слава україні)/;
const ROBOT = /( робот(ом|а це|изован\S*)? | бот(ом)? | автовідповідач| автоответчик| автомат | автоматичн| автоматическ| нейромереж| нейросет| штучн\S* інтелект| искусственн\S* интеллект| (запис|запись)(?= .*\?)| (жив(а|ий|ой|ая)|справжн\S*|настоящ\S*) (людина|человек|ви|вы|чи|или)| людина чи| человек или)/;
const WHO = /( хто (це|ви|ти|говорить|дзвонить|дзвоне|телефонує|питає|такий|там)| кто (это|вы|ты|говорит|звонит|спрашивает|такой|там)| (це|это|ви|вы|ти|ты) (хто|кто) | з ким я | с кем я | як вас звати| как вас зовут| як до вас зверт| представ(тесь|тес|ся|ьтесь)| від кого| от кого| (що|шо|что|яка|какая) (ви |вы )?(це |это )?(за )?(фірм|фирм|компан|організац|организац|контор)|(звідки|откуда|де ви взяли|де взяли|где взяли|где вы взяли|як взяли).{0,28}(номер|телефон|контакт)|(номер|телефон).{0,25}(звідки|откуда|взяли))/;
const STOP = /( не (дзвон|звон|телефону|набира|турбу|беспоко|тривож)| (більше|больше) (не|сюди|сюда)| (видаліть|удалите|приберіть|уберите|викресліть|заберіть) | відчеп| отстан| задовбал| достали | шахра| мошенн| (йди|іди|иди|пішов|пішли|пошел|пошли|пошёл) (на|в|ти|ты|ви) | нахуй| нахер| заїбал| заебал| відвали| отвали)/;
const WRONG = /( помилил| помилка| ошибл| не туди| не туда| не той номер| нема (тут )?таких| не займа\S*| не занима\S*| не фермер| не продаємо зерн)/;
const NOTNEED = /( не ціка| не интерес| (нічого|ничего) не (треба|надо|нужно)| не (треба|надо|нужно) (нічого|ничего|нам|мені)| не потрібн)/;
const BUSY = /( (за|на) (кермом|рулем|рулем|дорозі|дороге|роботі|работе|нараді|совещании|похорон\S*)| зайнят| занят| не (можу|могу|маю змоги) (зараз |сейчас )?(говор|розмовля|разговарив|балака)| (незручно|не зручно|неудобно|не удобно)| (нема|немає|нет|нету) (зараз |сейчас )?(часу|времени|коли)| ніколи (мені|нам|зараз)| некогда| (передзвон|перезвон|подзвон|позвон|набер|зателефон)\S* .{0,18}(пізніш|потім|потом|позже|завтра|ввечері|вечором|вечером|через|після|после|годин|час)| (пізніше|потім|потом|позже|завтра|ввечері) .{0,14}(передзвон|перезвон|подзвон|позвон|набер|зателефон))/;
const OTHER = /( (чоловік|чоловіка|мужа|муж|син|сина|сын|сына|батьк\S*|папа|папу|брат\S*|директор\S*|головн\S*|хазяїн\S*|хозяин\S*|агроном\S*) .{0,30}(пита|спита|спрос|говор|звон|дзвон|займа|занима|знає|знает|нема|нет )| (треба|надо|нужно) .{0,14}(з |у |до |с )?(чоловік|муж|син|сын|директор|головн|хазяїн|хозяин)| (це|я) не (до мене|ко мне|вирішую|решаю|займаюсь|занимаюсь|знаю)| не до мене)/;
const WAIT = /( (почекайте|зачекайте|зачекай|почекай|подождите|подожди|погодите|хвилин\S*|минут(ку|очку)|секунд(у|очку|очк\S*)|щас|зараз (гукну|дам|покличу|спитаю|подивлюсь|гляну)|сейчас (дам|позову|спрошу|посмотрю|гляну)|не кладіть|не клади\S*) )/;
const DEAL = /( (почім|почому|почем|по чому|по скільки|по сколько|ціна|ціну|ціни|цена|цену|цены|прайс)(?= )| (яка|какая|яку|какую|які|какие|якій|якою|какой) .{0,14}(цін|цен|сорт|волог|влажн|якість|качеств|кількіст|количеств|парті|парти)| який .{0,16}(сорт|вас)| какой .{0,16}(сорт|вас|нужен)| (скільки|сколько) .{0,22}(вам|треба|надо|нужно|потрібн|берете|тонн|дасте|даете|платите|заплатите|хочете|хотите)| (вам|вас) (багато|много|скільки|сколько)| (багато|много) (вам|треба|надо|нужно)| (коли|когда) .{0,18}(забер|заберете|приїд|приед|потрібн|нужн|треба|надо|вивез|вывез)| (як|как) .{0,12}(плат|розрахун|рассчит|забира|вивоз|вывоз)| (самі|сами|ви) .{0,6}(забира|вивоз|вывоз|приїд|приед)| (яка|какая|яку|какую) .{0,12}гречк\S* .{0,12}(треба|надо|нужн|потріб|ціка|интерес)| (яка|какая|яку|какую) (вам|вас) | на (посів|посев|крупу|корм|їжу|насіння|семена) (?=.*(\?|чи|или))| (зерно|крупа|крупу|насіння|товарна|семена) (чи|или) | (оптом|роздріб|розницу)| (готівк|наличн|безготів|безнал|з пдв|с ндс|без пдв|без ндс|форма оплат|самовив|самовыв|доставк|документ))/;
const HAVE = /( (актуально|є|єсть|єсь|есть|маю|маємо|имею|имеем|мається|имеется|лежить|лежит|стоїть|стоит|лишил\S*|залишил\S*|осталось|осталась|остатки|залишки|трохи|трошки|немного|чуть|кілька|несколько|продаю|продаємо|продаем|продам|приїжджайте|приїздіть|приезжайте|забирайте|беріть|берите|купляйте|покупайте) | (тонн|тонна|тонни|тони|тон|центнер|мішк|мешк|кілограм|килограмм|кіло|кг|гривен|гривн|грн|долар|доллар)\S* | ще не прода(в|ла|ли)| еще не прода(л|ла|ли)| не вс[юеі] прода| (треба|надо|нужно) .{0,10}(подив|глян|дивит|посмотр)| (тільки|только|лише) .{0,12}(насін|посів|товарн|посев|семен))/;
const NONE = /( не ?актуальн| (нема|немає|нєма|нємає|нима|нимає|нету|нєту|нєт|нет|нє|неа|не а|ні|не має|не маю|не маємо) | не (лишил|залишил|остал|мінял)\S*| (вже|уже|все|всю) (забрали|розібрали|разобрали|вивезли|вывезли) | (сам|самі|сами) (шука|ищ|купу|покупа)| (вже |уже |все |всю |давно |ще |спро)?(продав|продала|продали|продано|продана|продал|спродав|спродали|розпродали|распродали|здав|здали|сдал|сдали|віддав|віддали|роздали) | (закінчил|закончил|скінчил)\S*| не (сію|сіяв|сіяла|сіяли|сіємо|сеяли|сеял|сеем|сею|вирощу\S*|выращива\S*|тримаєм\S*|держим) | раніше (були|б|треба|надо|було|дзвон|телефон)| раньше (были|было|надо|бы|звон)| (пізно|поздно) | мин(ув|ул)\S* рік| прошл\S* год| давно вже не)/;
const FUTURE = /( (буде|будет|будемо мати|вродить|посіємо|посеем|посіяли|посеяли|виросте|вырастет|новий урожай|новый урожай|ще росте|еще растет) )/;
const LATER = /( не прода(ю|єм|ємо|єте|ем|ём)\S*| не здаєм| не сдаем| (поки|пока) (не|що|что|ще|еще|лежить|тримаєм|держим)| (чека|ждем|жду|жде)\S* .{0,12}(цін|цен)| (ціну|ціни|цены|цену) (чека|ждем|жду)| притрим| придерж)/;
const UNHEARD = /^ ((слухаю|слушаю|кажіть|говоріть|що|шо|что|чого|чего|га|а|як|как|кого|чо|алло|ало|алло|не|чую|чути|слышу|слышно|розчув|розчула|понял|поняла|зрозумів|зрозуміла|повторіть|повторите|повтори|ще|еще|раз|погано|плохо|вас|кажете|кажеш|говорите|говорите|гречк\S*|гречих\S*|насінн\S*|яка|какая|яку|какую|питаєте|питаєш|хочете|хотите|цікавить|интересует|на|продаж|продажу|з|приводу|про|щодо|це|это|і|и|ви|вы|вам|від|от|мене|меня|нас|треба|надо|нужно|саме|именно|сказали|сказал|там|таке|такое) |\? )+$/;
const PLAINYES = /^ (да |так |ага |угу |а |в нас |у нас |у мене |в мене |у меня )*(так|да|ага|угу|звичайно|звісно|канєшно|конєшно|конечно|аякже|авжеж|може бути|може|можливо|может быть|возможно|може й є|наверно|напевно|мабуть|можна|можно|добре|окей|ок|гаразд|хорошо|давай|давайте)( бути| є| так| да)?( а (що|шо|что))?( \?)? $/;
const BYE = /^ ((до|побачення|свидания|бувайте|бувай|дякую|спасибі|спасибо|добре|хорошо|ладно|ага|угу|всього|всего|доброго|хорошего|гарного|дня|вечора|давайте|давай|все|всьо|і|и|вам|вас|також|также|тоже|теж|так|да|окей|ок|чекаю|чекаємо|чекати|чекатиму|жду|ждем|ждать|буду|хай|нехай|пусть|дзвонить|дзвоне|телефонує|перезвонить|передзвонить|перезвонит|звонит|набирає|набере|наберет|зрозуміло|зрозумів|зрозуміла|понятно|понял|поняла|ясно|домовились|договорились|щасливо|на|звязку|связи|агроном|ваш) )+$/;
const NOD = /^ ((угу|ага|мгм|м|так|да|добре) ){1,2}$/;
const HELLO = /^ ((алло|ало|альо|але|да|так|слухаю|слушаю|слухаємо|добрий|доброго|добрый|день|дня|вечір|вечора|вечер|ранок|ранку|добридень|здрастуйте|здравствуйте|вітаю|привіт|привет|кажіть|говоріть|говорите|ага|угу|а|я) )+$/;
const ASK = /( \? | (коли|когда|скільки|сколько|почім|почем|чому|почему|навіщо|зачем|звідки|откуда|де|где|який|яка|яке|какой|какая|куди|куда) )/;

/** What the words mean at this point of the call: {n: phrase number, why} or null when unsure. */
export function understand(text, asked) {
  const full = norm(text), t = core(text), w = words(t);
  if (!full.trim() || full.trim() === "?") return null;
  if (ROBOT.test(full)) return { n: 8, why: "робот" };
  if (STOP.test(t)) return { n: 4, why: "stop" };
  if (WAIT.test(t) && w <= 7 && !NONE.test(t)) return { n: 0, why: "wait" };
  if (!asked) {
    if (WRONG.test(t)) return { n: 4, why: "wrong" };
    if (BUSY.test(t)) return { n: 4, why: "busy" };
    return { n: 2, why: GREETS.test(full) ? "greeted" : HELLO.test(t) ? "hello" : "other" };
  }
  const own = t.replace(/ не (прода(ю|єм|ємо|ем|єте)|здаєм|сдаем|лишил|залишил|остал)\S*/g, " ×").replace(/ не ?актуальн\S*/g, " ×");
  const have = HAVE.test(own) && !/( (нема|немає|нет|нету) (нічого|ничего|вже|уже)? ?$)/.test(t), none = NONE.test(t), later = LATER.test(t), deal = DEAL.test(t);
  if (WHO.test(t) && !have) return { n: 6, why: "хто" };
  if (/( ще не прода| еще не прода| не вс[юеі] прода| (чого|чому|почему) (це |ж |же )?(нема|немає|нет)| (товарн|звичайн|обычн|проста)\S* (є|есть|єсть))/.test(t)) return { n: 3, why: later ? "later" : "є" };
  if (/( (нема|немає|нет|нету) (проблем|питань|вопрос))/.test(t)) return { n: 3, why: "є" };
  if (/( (нема|немає|нет|нету|ніколи) (кому|чим|кем|куди))/.test(t) && have) return { n: 3, why: "later" };
  if (BUSY.test(t) && !have) return { n: 4, why: "busy" };
  // another crop does not count: “гречки нема, є пшениця”
  if (/ гречк\S* .{0,8}(нема|немає|нет|нету) | (нема|немає|нет|нету) .{0,8}гречк/.test(t) && /( пшениц| ячм[іе]н| кукур| со[яії] | соняш| подсолн| семечк| ов[ея]с| жит[оа] | прос[оа] | горох| ріпак| рапс)/.test(t)) return { n: 4, why: "нема" };
  if (none) {
    // “є, але вже продав” is a no; “насіння нема, а товарна є” is a yes
    const lastYes = Math.max(...[" є ", " есть ", " єсть ", " лежить ", " лежит ", " трохи ", " продаю "].map((k) => t.lastIndexOf(k)));
    const lastNo = Math.max(...[" нема ", " немає ", " нету ", " нет ", " продав ", " продали ", " продал ", " продано ", " закінчил", " закончил", " не сіяв", " не сію", " не сіяли", " раніше ", " раньше "].map((k) => t.lastIndexOf(k)));
    if (lastYes > lastNo && lastYes >= 0) return { n: 3, why: later ? "later" : "є" };
    if (later && have) return { n: 3, why: "later" };
    return { n: 4, why: FUTURE.test(t) ? "future" : "нема" };
  }
  if (OTHER.test(t) && !have) return { n: 4, why: "other" };
  if (have) return { n: 3, why: later ? "later" : deal ? "умови" : "є" };
  if (deal) return { n: 3, why: "умови" };
  if (NOTNEED.test(t) || WRONG.test(t)) return { n: 4, why: "нема" };
  if (later) return { n: 4, why: "нема" };
  if (FUTURE.test(t)) return { n: 4, why: "future" };
  if (PLAINYES.test(t)) return { n: 3, why: "є" };
  // “ви купуєте?”: yes, that is why we call
  if (/ (купу|купит|купить|покупа|закупов|берете|шукаєте|ищете)/.test(t) && t.includes("?")) return { n: 6, why: "купуєте" };
  if (UNHEARD.test(t) || HELLO.test(t)) return { n: 5, why: "не розчув" };
  return null;
}
/** After the goodbye the same words mean other things. */
export function understandAfter(text) {
  const full = norm(text), t = core(text);
  if (!full.trim()) return null;
  if (ROBOT.test(full)) return { n: 8, why: "робот" };
  if (STOP.test(t)) return { n: 9, why: "stop" };
  if (BYE.test(t)) return { n: 0, why: "bye" };
  if (WHO.test(t)) return { n: 6, why: "хто" };
  const u = understand(text, true), asks = ASK.test(t) || DEAL.test(t);
  if (u?.n === 4 && NONE.test(t) && !asks) return { n: 4, why: u.why };
  if (u?.n === 3 && HAVE.test(t) && !asks) return { n: 3, why: u.why };
  if (asks) return { n: 7, why: "питає" };
  return null;
}
/** The phone's own loudspeaker picked up by the microphone. */
export function echoOf(text, phrase) {
  const a = norm(text).trim().split(" ").filter((x) => x !== "?"), b = new Set(norm(phrase).trim().split(" "));
  return a.length > 0 && a.filter((x) => b.has(x)).length / a.length >= 0.75;
}

/** Takes our own words off the beginning when the microphone heard both the loudspeaker and the person: “…на продаж є у вас є” → “є”. */
export function withoutEcho(text, phrase) {
  const raw = String(text).trim().split(/\s+/), key = raw.map((w) => norm(w).replace(/\?/g, "").trim()), ours = norm(phrase).replace(/\?/g, " ").trim().split(/ +/);
  let at = 0, k = 0, hits = 0;
  for (let i = 0; i < key.length && at < ours.length; i++) {      // follow the phrase word by word; a few may be misheard or missing
    const j = ours.indexOf(key[i], at); if (j < 0 || (hits && j > at + 3)) continue;
    at = j + 1; hits++; if (hits / (i + 1) >= 0.6) k = i + 1;
  }
  return k >= 3 ? raw.slice(k).join(" ") : text;
}
const SURE = /^ ((та|ну|а|о|так|да|є|есть|єсть|нема|немає|нет|нету|ні|у|в|нас|мене) )+$/;      // too short to be our whole phrase, so it is an answer

/* ---------- the call ---------- */
const RESULT = {
  stop: ["Не дзвонити", "Попросив більше не дзвонити"], busy: ["Набрати пізніше", "Зараз незручно говорити"], wrong: ["Не той номер", "Гречкою не займається"],
  other: ["Набрати пізніше", "Питати іншу людину"], future: ["Поки немає", "Буде пізніше"], mute: ["Не відповів", "На запитання не відповів"], "нема": ["Немає", ""],
  "є": ["Є", "Передзвонить агроном"], later: ["Є", "Є, але поки не продає. Передзвонить агроном"], "умови": ["Є", "Питає про умови. Передзвонить агроном"],
};
// silence that ends the phrase, ms: short after a finished thought, longer where people usually go on (“є… а почім берете?”)
export const HANG = { 2: 240, 3: 440, 4: 320, 5: 380, 6: 260, 7: 260, 8: 230, 9: 230, "умови": 280, later: 320 };
const hangOf = (h) => (h ? HANG[h.why] || HANG[h.n] || 300 : 300);

/**
 * io: play(n, clip) starts a recording, hush() fades it, log(role, text, live), finish(result), choose(n, ctx) picks a recording
 * All times come from the caller, in milliseconds.
 */
export class Call {
  constructor(io) {
    Object.assign(this, { io, phase: "hello", cur: null, lastClip: null, lastEnd: -1e9, voiceAt: -1e9, voiceFrom: 0, speaking: false, greets: 0, greeted: false, repeats: 0, offtopic: 0,
      turn: this.blank(), due: null, waitCode: null, skip: false, result: null, said: [], played: [], waits: [], seen: false, lastSpeechEnd: 0, lastSpeechLen: 0, reactedAt: -1e9, heardAt: -1e9, wordAt: -1e9, t0: 0 });
  }
  blank() { return { text: "", hit: null, done: null, doneText: "", from: 0 }; }
  /* sound from the microphone: only “somebody is speaking now” */
  voice(on, t) {
    if (on) { if (!this.speaking) this.voiceFrom = t; this.speaking = true; this.voiceAt = t; }
    else if (this.speaking && t - this.voiceAt > 90) { this.speaking = false; this.lastSpeechEnd = this.voiceAt; this.lastSpeechLen = this.voiceAt - this.voiceFrom; }
  }
  /* words of a turn that began before the goodbye still answer the question */
  read(text) { return this.turn.done?.asked ? understand(text, true) : this.phase === "bye" ? understandAfter(text) : understand(text, this.phase === "asked"); }
  /* our phrase coming back through the loudspeaker: only speech that began while it sounded, never a person who spoke up later */
  near(t) { return !!this.lastClip && (!!this.cur || (t - this.lastEnd < 1500 && this.voiceFrom < this.lastEnd + 60 && this.voiceAt < this.lastEnd + 300)); }
  isEcho(text, t) {
    if (!this.lastClip || SURE.test(norm(text).replace(/\?/g, "").replace(/ +/g, " ")) || !echoOf(text, this.lastClip.text)) return false;
    return this.near(t) || (t - this.lastEnd < 2500 && words(norm(text)) >= 4);      // four of our own words in a row are ours even if something rustled in between
  }
  clean(text, t) {
    if (this.turn.echo) return withoutEcho(text, this.turn.echo);
    if (!this.lastClip || (!this.near(t) && t - this.lastEnd > 2500)) return text;
    const x = withoutEcho(text, this.lastClip.text); if (!x || x === text || (!this.near(t) && words(norm(text)) - words(norm(x)) < 4)) return text;
    this.turn.echo = this.lastClip.text; return x;
  }

  partial(text, t) {
    if (this.phase === "over") return;
    this.heardAt = t; text = this.clean(text, t);
    const c = core(text); if (!c.trim() || this.isEcho(text, t)) return;
    if (this.turn.text && !norm(text).startsWith(norm(this.turn.text).slice(0, 5)) && this.turn.done && t - this.reactedAt > 1500) this.turn = this.blank();
    if (norm(text) !== norm(this.turn.text)) this.wordAt = t;
    this.turn.text = text; this.turn.hit = this.read(text); this.io.log("user", text, true);
    if (GREETS.test(norm(text)) || / (добр|здрас|здрав|вітаю|приві)/.test(norm(text))) this.greeted = true;
    if (this.cur && this.goesOn(text, t)) { this.cut(t); this.io.unsay?.(); this.phase = "asked"; this.result = null; this.played.pop(); this.turn.done = null; this.reopened = (this.reopened || 0) + 1; return; }
    if (this.cur) {
      if (NOD.test(c) && this.phase !== "hello") return;
      if (this.phase === "asked" && HELLO.test(c) && !PLAINYES.test(c)) { this.turn.hit = null; return; }          // a late “алло” over the question
      if (!this.turn.done && (this.turn.hit?.n || words(c) >= 3) && t - this.cur.at > 350 && this.phase !== "bye") this.cut(t);   // a person who is interrupted stops talking
    }
  }
  goesOn(text, t) {
    const d = this.turn.done; if (!d || this.phase !== "bye" || ![3, 4].includes(this.cur.n) || t - this.cur.at > 1500 || (this.reopened || 0) > 1) return false;
    if (!(this.speaking && this.voiceFrom > this.reactedAt - 40 && t - this.voiceFrom > 200)) return false;                 // new speech, not a late word
    const tail = norm(text).replace(/\?/g, " ").trim().split(/ +/).slice(norm(this.turn.doneText).replace(/\?/g, " ").trim().split(/ +/).length).join(" ");
    return tail.split(" ").length >= 2 && !NOD.test(core(tail)) && !BYE.test(core(tail)) && !echoOf(tail, this.lastClip.text);
  }
  /* the whole sentence is known now: keep it in the journal */
  complete(text, hit) {
    if (!text || !this.result) return; this.quote = text;
    if (hit && ((hit.n === 3 && this.result[0] === "Є") || (hit.n === 4 && this.result[0] !== "Є" && this.result !== RESULT.mute)) && hit.why !== "mute" && RESULT[hit.why] && hit.why !== "є" && hit.why !== "нема") this.result = RESULT[hit.why];
  }
  final(text, t) {
    if (this.phase === "over") return;
    if (!String(text || "").replace(/[.…\s]/g, "")) { this.skip = true; return; }     // the service reports silence this way
    this.heardAt = t; text = this.clean(text, t);
    const c = core(text); this.skip = false; this.waitCode = null;
    if (this.isEcho(text, t)) { this.skip = true; this.turn = this.blank(); return; }
    this.io.log("user", text, false); this.said.push(text);
    if (GREETS.test(norm(text))) this.greeted = true;
    const turn = this.turn, hit = this.read(text); this.turn = this.blank();
    if (this.cur && NOD.test(c) && !turn.done && this.phase !== "hello") { this.skip = true; return; }
    if (this.cur && this.phase === "asked" && HELLO.test(c) && !PLAINYES.test(c) && !turn.done) { this.skip = true; return; }
    if (turn.done) {                                   // already answered while the person was finishing
      if (hit && hit.n && this.differs(turn.done, hit)) { this.skip = true; return this.react(hit, t, text); }
      if (!hit && words(core(text)) - words(core(turn.doneText)) >= 3) { this.waitCode = { t, text }; return; }
      if (this.phase === "bye" && [3, 4].includes(turn.done.n)) this.complete(text, hit);
      this.skip = true; return;
    }
    if (hit) { this.skip = true; return this.react(hit, t, text); }
    this.waitCode = { t, text }; this.due = null;      // the model decides
  }
  code(n, t) {
    if (this.phase === "over" || !n) return;
    if (this.skip) { this.skip = false; return; }
    if (!this.waitCode) return;                        // answers to silence are timed here, not by the model
    const text = this.waitCode.text; this.waitCode = null;
    this.react({ n, why: { 3: "є", 4: "нема" }[n] || "модель" }, t, text);
  }
  differs(a, b) {
    if (a.n === b.n) return false;
    if (a.n === 2) return b.n === 4 || b.n === 8;
    if (a.n === 3 && (b.n === 7 || b.n === 5)) return false;
    if (a.n === 4 && (b.n === 5 || b.n === 7)) return false;
    return true;
  }
  /* early: the person may still be talking, so the turn stays open */
  react(hit, t, text = "", early = false) {
    let { n, why } = hit; const asked = this.phase === "asked", heard = n;      // heard: what the words meant, even if another phrase is played
    if (n === 0) {
      if (early) { this.turn.done = { n, why, asked }; this.turn.doneText = text; } else this.turn = this.blank();
      if (why === "bye") return this.endSoon(t, 350);
      return this.later(t, 13000, (x) => this.react({ n: 5, why: "mute" }, x));      // “секундочку”: wait in silence
    }
    if (this.phase === "hello" && ![2, 4, 8].includes(n)) { n = 2; why = "other"; }
    if (this.phase === "asked" && n === 2) n = 5;
    if (this.phase === "bye") {
      if (this.cur && this.cur.n === 3 && (n === 7 || n === 3 || n === 6)) { if (early) { this.turn.done = { n: 7, why }; this.turn.doneText = text; } return; }
      if ((n === 3 && this.result?.[0] === "Є") || n === 9 || n === 2 || n === 5 || (n === 4 && this.result?.[0] !== "Є")) {
        if (early) { this.turn.done = { n, why, asked }; this.turn.doneText = text; } return this.endSoon(t, 500);
      }
      if (n === 6 || n === 7) { if (++this.offtopic > 2) return this.end(); n = 7; }
    }
    if (n === 5) {
      if (why === "модель") { if (++this.offtopic > 2) { n = 7; } }
      if (n === 5 && ++this.repeats > (why === "mute" ? 1 : 2)) { n = 4; why = "mute"; }
    }
    if ((n === 8 && this.played.filter((x) => x === 8).length > 2) || (this.played.length > 10 && ![3, 4, 9].includes(n))) { n = this.result ? 9 : 4; why = "mute"; }      // never go round in circles
    if (n === 6 && this.played.filter((x) => x === 6).length >= 1) n = 5;             // “who is it?” is answered once, then back to the question
    if (n === 3 || n === 4) { this.result = RESULT[why] || RESULT[n === 3 ? "є" : "нема"]; }
    if (n === 7 && !this.result) this.result = RESULT["є"];
    if (text) this.quote = text;
    const clip = this.io.choose(n, { why, greets: this.greets, greeted: this.greeted, played: this.played, silent: why === "mute" });
    if (/^Доброго/.test(clip.text)) this.greets++;
    if (this.lastSpeechEnd && text) { this.waits.push(Math.max(0, t - this.lastSpeechEnd)); this.lastSpeechEnd = 0; }
    if (early) { this.turn.done = { n: heard, why, asked }; this.turn.doneText = text; } else this.turn = this.blank();
    this.due = null; this.waitCode = null; this.reactedAt = t;
    if (n === 2) this.phase = "asked";
    if (n === 3 || n === 4 || n === 9) this.phase = "bye";
    this.played.push(n); this.lastClip = clip; this.cur = { n, at: t, until: t + clip.ms };
    this.io.log("agent", clip.text); this.io.play(n, clip);
  }
  hold(t, ms) { if (this.due) { this.due.at = Math.max(this.due.at, t + ms); this.due.last = this.due.at + 7000; } }
  tap(text, t) { this.voiceFrom = t; this.lastSpeechEnd = 0; this.turn = this.blank(); this.final(text, t); this.skip = false; }
  /* on the phone the person speaks first: “Алло?” gets the greeting and the question in one breath, silence gets “Доброго дня!” */
  pickup(t) { this.t0 = t; this.lastEnd = t - 1; this.lastClip = { text: "" }; this.later(t, 1300, (x) => this.greet(x)); }
  greet(t) { this.t0 = t; this.lastClip = this.io.choose(1, {}); this.greets++; this.played.push(1); this.cur = { n: 1, at: t, until: t + this.lastClip.ms }; this.io.log("agent", this.lastClip.text); this.io.play(1, this.lastClip); }
  cut(t) { this.cur = null; this.lastEnd = t; this.io.hush(); }
  /* never cuts a recording that is still sounding */
  endSoon(t, ms) { this.later(t, this.cur ? Math.max(ms, this.cur.until - t + 400) : ms, () => this.end()); }
  later(t, ms, fn) { this.due = { at: t + ms, last: t + ms + 7000, fn }; }
  /* the recording has finished by itself */
  ended(t) {
    const n = this.cur?.n; this.cur = null; this.lastEnd = t; if (!n || this.phase === "over") return;
    if (this.turn.hit && !this.turn.done) return;                                     // an answer is already on its way
    if (n === 1) this.later(t, 1450, (x) => this.react({ n: 2, why: "silent" }, x));
    else if (n === 3 || n === 4 || n === 9) this.later(t, 1900, () => this.end());
    else if (n === 7) this.later(t, 2300, (x) => (this.phase === "bye" ? this.end() : this.react({ n: 9, why: "" }, x)));
    else if (n === 8) this.later(t, 2800, (x) => (this.result ? this.react({ n: 9, why: "" }, x) : this.react({ n: 5, why: "short" }, x)));
    else this.later(t, 3900, (x) => this.react({ n: 5, why: "mute" }, x));
  }
  /* called many times a second */
  tick(t) {
    if (this.phase === "over") return;
    const quiet = t - Math.max(this.voiceAt, this.speaking ? t : 0), h = this.turn.hit;
    // the greeting needs no words at all: whoever spoke up gets the question
    if (this.phase === "hello" && !this.cur && !this.speaking && (this.voiceFrom > this.lastEnd - 60 || this.lastSpeechEnd > this.lastEnd + 300) && this.lastSpeechLen > 170 && quiet > (this.turn.text ? HANG[2] : 330) && !(h && h.n !== 2))
      return this.react({ n: 2, why: "other" }, t, this.turn.text || " ", true);
    const hang = hangOf(h), calm = t - this.wordAt, deaf = this.voiceAt < this.wordAt - 900;   // deaf: words are coming, but the detector heard nothing
    const stopped = deaf ? calm >= hang + 140 : (!this.speaking && quiet >= hang) || calm >= 850;
    if (h && !this.turn.done && stopped && !(this.cur && NOD.test(core(this.turn.text)))) return this.react(h, t, this.turn.text, true);
    // more was said after the quick answer, and it changes the meaning
    if (h && this.turn.done && h.n && !this.speaking && quiet >= 380 && this.differs(this.turn.done, h) && t - this.reactedAt > 250) return this.react(h, t, this.turn.text, true);
    if (this.waitCode && t - this.waitCode.t > 1700) { const w = this.waitCode; this.waitCode = null; return this.react({ n: this.phase === "bye" ? 9 : 5, why: "модель" }, t, w.text); }
    // nothing planned and nobody talks: never leave the line hanging
    if (!this.cur && !this.due && !this.waitCode && (t - Math.max(this.lastEnd, this.heardAt, this.voiceAt) > 2600 || t - Math.max(this.lastEnd, this.heardAt) > 6000)) this.later(t, 0, (x) => (this.phase === "bye" ? this.end() : this.react({ n: this.phase === "hello" ? 2 : 5, why: "mute" }, x)));
    if (t - this.t0 > 80000 && !this.cur) return this.end();
    if (this.due && t >= this.due.at) {
      const unheard = this.voiceAt > this.lastEnd + 120 && this.lastSpeechLen > 170 && this.heardAt < this.voiceAt && t - this.voiceAt < 1500;
      const hum = this.speaking && t - this.voiceFrom > 3000 && t - this.heardAt > 3000;   // a steady noise, not a person
      if (t < this.due.last && !hum && (this.speaking || (t - this.voiceAt < 700 && !this.cur) || unheard)) { this.due.at = t + 150; return; }
      const f = this.due.fn; this.due = null; f(t);
    }
  }
  end() { if (this.phase === "over") return; this.phase = "over"; this.io.finish(this.result || RESULT.mute); }
}

/** Which recording fits phrase n right now. */
export function pick(n, x, clips) {
  const v = clips[n];
  if (n === 2) return x.greets < 1 || (x.greets < 2 && !x.greeted) ? v.hello : v.plain;     // “Алло” is greeted first, “Доброго дня” is not
  if (n === 5) return x.played.includes(5) ? v[1] : v[0];
  if (n === 7) return x.played.includes(7) || x.played.includes(3) ? v[1] : v[0];
  return v[0];
}
