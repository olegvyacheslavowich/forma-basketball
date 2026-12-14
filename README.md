# Forma Basketball

[Играть в браузере](https://olegvyacheslavowich.github.io/forma-basketball/)

Баскетбол от первого лица с управлением жестами, мышью и касаниями. В серии 10 бросков и четыре уровня. С четвёртого броска кольцо движется, с седьмого оно становится меньше. Последний бросок самый сложный.

## Управление

- Включите камеру, наведите правую ладонь на мяч и согните пальцы. Толкните руку вперёд и вверх, раскрыв ладонь в движении.
- Без камеры захватите мяч мышью или пальцем и отпустите во время движения вверх.
- Кнопка динамика отключает игровые звуки. Кнопка «3D-фигуры» открывает редактор.

Игра обрабатывает изображение с камеры в браузере. Для игры без камеры разрешения не нужны.

## Разработка

Для сборки запустите `python3 build.py` с Python 3.9 или новее. Сборка создаёт автономный файл `index.html` в корне и обновляет `docs/index.html` для GitHub Pages. Для локальной проверки сайта запустите `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs` и откройте [localhost](http://localhost:8000/).

Исходники интерфейса находятся в `layout.html`, распознавание рук и редактор в `app.js`, физика и отрисовка в `game.js`, звуки и уровни в `effects.js`. GitHub Pages публикует каталог `docs` из ветки `main`. После правок сохраняйте в Git и исходники, и обновлённый сайт.

## Зависимости

- [Three.js r149](https://github.com/mrdoob/three.js/tree/r149) — [MIT](docs/vendor/three-LICENSE).
- [MediaPipe Tasks Vision 0.10.35](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.35) — [Apache 2.0](docs/vendor/Apache-2.0.txt).
- [Модель MediaPipe Hand Landmarker](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task).
