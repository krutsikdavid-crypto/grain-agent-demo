// The final phrases, one voice. Cut from recordings, original melody and timing.
// Phrase 8 is still a temporary voice: that line has not been recorded yet.
const T = "https://elevenlabsusercontent.com/database/workspace/b5fd52ee1c2d4797ad4b82b36b0c1416/content_generation/HfwmAYjcFicdhVVJaGmg/pWBj9a3kPRVEYMxM2H3z/content.mp3?Expires=1798135200&KeyName=assets-cdn-key-1&Signature=rAFh1Sa3dyX1nqzEZVOeFUrCFiU=";
const c = (k, text) => ({ text, src: `zapys/${k}.mp3?4` });
const HI = "Доброго дня!", ASK = "Цікавить нас гречка на продаж.", MAY = "У вас може бути?";
export const CLIPS = {
  1: [c("1", HI)],
  2: { plain: c("2", `${ASK} ${MAY}`), hello: c("2g", `${HI} ${ASK} ${MAY}`) },
  3: [c("3", "Добре, тоді наш агроном вам перезвонить. Дякую.")],
  4: [c("4", "Добре, вибачте, дякую.")],
  5: [c("5", `Гречка на продаж. ${MAY}`), c("5b", MAY)],
  6: [c("6", ASK)],
  7: [c("7", "Тоді наш агроном вам перезвонить."), c("7b", "Тоді я ваш телефончик передам нашому агроному, він вам перезвонить.")],
  8: [{ text: "Так, це автоматичний дзвінок, запис. А передзвонить вам людина.", src: T, from: 20.68, to: 24.62, spare: "zapys/8.mp3?4" }],
  9: [c("9", "Дякую.")],
};
export const ALL = Object.values(CLIPS).flatMap((x) => (x.plain ? [x.plain, x.hello] : x));
