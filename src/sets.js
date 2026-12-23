// Phrases cut from one recording; three different timbres, same melody and timing.
// Phrase 8 is still a temporary voice: that line has not been recorded yet.
const T = "https://elevenlabsusercontent.com/database/workspace/b5fd52ee1c2d4797ad4b82b36b0c1416/content_generation/HfwmAYjcFicdhVVJaGmg/pWBj9a3kPRVEYMxM2H3z/content.mp3?Expires=1798135200&KeyName=assets-cdn-key-1&Signature=rAFh1Sa3dyX1nqzEZVOeFUrCFiU=";
const make = (v) => {
  const c = (k, text) => ({ text, src: `zapys/${v}${k}.mp3?1` });
  return {
    1: [c("1a", "Доброго дня!"), c("1b", "Доброго дня!")],
    2: c("2", "Нас цікавить насіння гречки для посіву. У вас може бути?"),
    3: c("3", "Добре, тоді наш агроном вам перезвонить. Дуже вам дякую."),
    4: c("4", "Вибачте, дякую."),
    5: [c("5a", "Насіння гречки для посіву. У вас може бути?"), c("5b", "У вас може бути?")],
    6: c("6", "Нас цікавить насіння гречки для посіву."),
    7: c("7", "Тоді наш агроном вам перезвонить."),
    8: { text: "Так, це автоматичний дзвінок, запис. А передзвонить вам людина.", src: T, from: 20.68, to: 24.62 },
    9: c("9", "Дуже вам дякую."),
  };
};
export const SETS = [
  { key: "a", name: "Голос 1", lead: "Нижчий. За тембром найдалі від справжнього.", clips: make("a") },
  { key: "b", name: "Голос 2", lead: "Вищий і молодший.", clips: make("b") },
  { key: "c", name: "Голос 3", lead: "Ледь змінений, найближчий до справжнього.", clips: make("c") },
];
