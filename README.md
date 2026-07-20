# Bender Media Studio — сборка под macOS (Apple Silicon / M-процессоры)

Это ваше Windows-приложение, перенесённое на Mac. Логика инструментов
(GIF, нарезка, зеркало видео, отражение фото, MP4) — без изменений.
Пропатчено:

- путь к ffmpeg теперь зависит от ОС (`ffmpeg` вместо `ffmpeg.exe`, с учётом asar);
- привязка лицензии к железу на Mac через `IOPlatformUUID` (+ fallback);
- добавлен конфиг `electron-builder` для сборки `.dmg` под `arm64`.

---

## Что нужно (на Mac с интернетом)

1. **Node.js 18+** — https://nodejs.org (LTS).
2. Всё остальное скачается автоматически при сборке:
   - Electron (рантайм под mac arm64) и electron-builder — через `npm install`;
   - ffmpeg (статичный arm64 с libx264) — скрипт `scripts/fetch-ffmpeg.sh`.

> В офлайн-песочнице собрать `.dmg` нельзя: установщик Mac собирается только
> на самом macOS (нужны системные утилиты Apple). Поэтому проект отдаётся
> готовым к сборке одной командой.

---

## Сборка одной командой

```bash
cd BenderMediaStudio-mac
chmod +x build.sh scripts/fetch-ffmpeg.sh
./build.sh
```

Готовый установщик появится в `dist/*.dmg`.

Запустить без сборки установщика (для проверки):
```bash
npm install
npm run ffmpeg   # скачать ffmpeg в app/bin/
npm start
```

---

## Про ffmpeg

Приложению нужен **статичный ffmpeg под arm64 с кодеком libx264** (его требует
инструмент MP4 и fallback нарезки). Скрипт кладёт бинарник в `app/bin/ffmpeg`.

Если автоскачивание не сработает:
- `brew install ffmpeg` затем `cp "$(which ffmpeg)" app/bin/ffmpeg`
  (у Homebrew-версии есть внешние зависимости — приложение будет работать
  на вашей машине, но для раздачи другим лучше статичный билд);
- либо вручную скачать статичный arm64-билд и положить в `app/bin/ffmpeg`,
  затем `chmod +x app/bin/ffmpeg`.

---

## Подпись и Gatekeeper (важно для раздачи)

Сейчас сборка идёт **без подписи** (`identity: null`). Такое приложение
запустится, но при первом открытии macOS покажет предупреждение
«не удаётся проверить разработчика».

- Для себя: ПКМ по приложению → **Открыть** → **Открыть** (один раз).
- Если после копирования пишет "is damaged":
  `xattr -cr "/Applications/Bender Media Studio.app"`
- Для нормальной раздачи нужен аккаунт **Apple Developer ($99/год)**:
  подпись (`codesign`) + нотаризация (`notarytool`). Тогда в `mac.identity`
  укажите ваш сертификат Developer ID и добавьте нотаризацию в конфиг.

---

## Структура

```
BenderMediaStudio-mac/
├─ app/                  # исходники приложения (то, что попадёт в .app)
│  ├─ main.js            # пропатчен под mac
│  ├─ preload.js renderer.js index.html logo.png valid-keys.js
│  └─ bin/               # сюда кладётся ffmpeg (arm64)
├─ build/
│  ├─ icon.png           # иконка 512x512 (из вашего logo.png)
│  └─ entitlements.mac.plist
├─ scripts/fetch-ffmpeg.sh
├─ build.sh              # сборка одной командой
└─ package.json          # конфиг electron-builder (mac arm64 dmg)
```
