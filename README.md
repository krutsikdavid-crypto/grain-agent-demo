# Демо голосового агента

Сторінка для пробної розмови з голосовим ШІ-агентом із закупівлі зерна (ElevenLabs Agents).

Перед дзвінком сторінка перевіряє мікрофон, під час розмови показує текст обох сторін.

Збірка: `npm i @elevenlabs/client esbuild && npx esbuild src/app.js --bundle --minify --target=es2020 --define:__TEST__=false --outfile=app.js`
