// Temporary voice until the real recording arrives: one file, phrases by time.
const T = "https://elevenlabsusercontent.com/database/workspace/b5fd52ee1c2d4797ad4b82b36b0c1416/content_generation/HfwmAYjcFicdhVVJaGmg/pWBj9a3kPRVEYMxM2H3z/content.mp3?Expires=1798135200&KeyName=assets-cdn-key-1&Signature=rAFh1Sa3dyX1nqzEZVOeFUrCFiU=";
const P = {
  1: ["Доброго дня!", 0, 0.78], 2: ["Хотіли спитати, чи є у вас гречка?", 2.0, 4.3],
  3: ["О, добре. Тоді вам передзвонить наш агроном. Дякую, до побачення!", 4.9, 8.95],
  4: ["Зрозумів. Вибачте, дякую, до побачення.", 9.22, 12.05], 5: ["Гречка, кажу, є у вас?", 12.5, 14.12],
  6: ["Ми гречку купуємо, номер з вашого оголошення.", 14.58, 17.48], 7: ["То вже агроном вам скаже, він передзвонить.", 17.9, 20.4],
  8: ["Так, це автоматичний дзвінок, запис. А передзвонить вам людина.", 20.68, 24.62], 9: ["Дякую, до побачення!", 24.93, 26.24],
};
export const SETS = [{
  key: "temp", name: "Тимчасовий голос", lead: "Поки немає запису, фрази звучать чужим голосом. Перевіряємо, як програма розуміє відповіді.",
  clips: Object.fromEntries(Object.entries(P).map(([n, [text, from, to]]) => [n, { text, src: T, from, to }])),
}];
