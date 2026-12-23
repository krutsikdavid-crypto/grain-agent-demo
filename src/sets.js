// Real recordings, one timbre, original melody and timing. Phrase numbers are the same in every variant.
// Phrase 8 is still a temporary voice: that line has not been recorded yet.
const T = "https://elevenlabsusercontent.com/database/workspace/b5fd52ee1c2d4797ad4b82b36b0c1416/content_generation/HfwmAYjcFicdhVVJaGmg/pWBj9a3kPRVEYMxM2H3z/content.mp3?Expires=1798135200&KeyName=assets-cdn-key-1&Signature=rAFh1Sa3dyX1nqzEZVOeFUrCFiU=";
const c = (k, text) => ({ text, src: `zapys/${k}.mp3?8` });
const HI = "Доброго дня!", ASK = "Цікавить нас гречка на продаж.", MAY = "У вас може бути?", SEED = "Нас цікавить насіння гречки для посіву.";
const ask = c("2", ASK), later = [c("7", "Тоді наш агроном вам перезвонить."), c("7b", "Тоді я ваш телефончик передам нашому агроному, він вам перезвонить.")];

export const CLIPS = {
  1: [c("1", HI)],
  2: { plain: ask, hello: c("2g", `${HI} ${ASK}`) },
  3: [c("3", "Добре, тоді наш агроном вам перезвонить. Дякую.")],
  4: [c("4", "Добре, вибачте, дякую.")],
  5: [c("5", "Гречка на продаж."), ask],
  6: [ask],
  7: later,
  8: [{ text: "Так, це автоматичний дзвінок, запис. А передзвонить вам людина.", src: T, from: 20.68, to: 24.62, spare: "zapys/8.mp3?8" }],
  9: [c("9", "Дякую.")],
};
// The word “Маєте?” is not in the recordings: it is assembled from the sounds of the same voice, in two takes.
const MA = "Маєте?", maiete = (k) => ({ ...CLIPS, 2: { plain: c(`${k}2`, `${ASK} ${MA}`), hello: c(`${k}2g`, `${HI} ${ASK} ${MA}`) }, 5: [c(`${k}5`, `Гречка на продаж. ${MA}`), ask] });
/** The first one is the main one; the others change only what differs. */
export const VARIANTS = [
  { id: "main", name: "Основний варіант", clips: CLIPS },
  { id: "maiete", name: "«Маєте?» наприкінці", clips: maiete("m") },
  { id: "maiete2", name: "«Маєте?», друга спроба", clips: maiete("k") },
  { id: "pytannia", name: "«У вас може бути?» наприкінці", clips: { ...CLIPS, 2: { plain: c("q2", `${ASK} ${MAY}`), hello: c("q2g", `${HI} ${ASK} ${MAY}`) }, 5: [c("q5", `Гречка на продаж. ${MAY}`), c("q5b", MAY)] } },
  { id: "telefon", name: "«Передам ваш телефончик»", clips: { ...CLIPS, 3: [c("t3", "Добре, тоді я ваш телефончик передам нашому агроному, він вам перезвонить. Дякую.")], 4: [c("t4", "Вибачте, дякую.")] } },
  { id: "posiv", name: "Насіння для посіву", clips: { ...CLIPS, 1: [c("n1", HI)], 2: { plain: c("n2", `${SEED} ${MAY}`), hello: c("n2g", `${HI} ${SEED} ${MAY}`) }, 3: [c("n3", "Добре, тоді наш агроном вам перезвонить. Дуже вам дякую.")], 4: [c("t4", "Вибачте, дякую.")],
    5: [c("n5", `Насіння гречки для посіву. ${MAY}`), c("n5b", MAY)], 6: [c("n6", SEED)], 9: [c("n9", "Дуже вам дякую.")] } },
];
export const allOf = (clips) => [...new Set(Object.values(clips).flatMap((x) => (x.plain ? [x.plain, x.hello] : x)))];
export const ALL = allOf(CLIPS);
