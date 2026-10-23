# Воспроизводимость frontend build — 23 октября 2026

Проверен только `analytics_platform`, исходный HEAD `b5e659786`. Остальные восемь Git-репозиториев Pulse не проверялись. Worktree: `D:/projects/pulse/worktrees/frontend-build-20261023`, ветка `fix/frontend-build-20261023`.

## Причина и исправление

`package.json` и lockfile уже объявляют три локальных `file:` зависимости. Их исходники, включая ручные патчи, сохранены в Git: Pro **1.0.0-beta.8**, OSS и styles **3.2.4**. Но в основном `node_modules` отсутствуют связи на них. Новый worktree с отдельной копией обычных зависимостей воспроизводит ошибку.

| Проверка | До | После bootstrap |
| --- | --- | --- |
| TypeScript | exit 2, 753 строки diagnostics; Cannot find module @heroui/react, @heroui-pro/react и subpaths | штатный `npm run typecheck`: exit 0 |
| Production build | exit 1, 12 514 строк diagnostics; не найдены JS/CSS/theme HeroUI exports | штатный `npm run build`: exit 0, включая Next TypeScript phase |
| Генерация | Нет принятого production build | Next сообщает 69/69; manifests: 68 prerender routes, 70 static и 14 dynamic routes |

Tracked bootstrap создаёт только отсутствующие ссылки. Перед этим проверяет версии lockfile и неизменность локальных tracked пакетов относительно Git HEAD. SHA Git-деревьев идентифицируют сохранённые патчи и не зависят от CRLF/LF checkout. Чужую цель, обычный каталог вместо ссылки, сломанную ссылку, изменённый пакет или общий node_modules он не заменяет. `prebuild` выполняет только проверку; `build` остался стандартным `next build`.

Исходники UI, TypeScript options, перечни и версии зависимостей, lockfiles и `heroui_pro` не менялись. В package.json добавлены только команды. Никаких registry replacements, UI stubs, skipTS, npm install/ci или публикаций.

## Сохранность и регрессии

SHA-256 всех **1 826 файлов** трёх HeroUI-пакетов (584 Pro + 470 OSS + 772 styles) совпали между исходным checkout и свежим worktree, затем остались прежними после build/tests. Основной `node_modules` не изменялся: три отсутствующие ссылки там по-прежнему отсутствуют. Общий Node tree целиком не хэшировался; в проверке использовалась его отдельная физическая копия.

7 регрессий в `scripts/bootstrap-local-packages.test.mjs`: отсутствие ссылок/идемпотентность, неверная версия, изменённые tracked bytes, существующий обычный пакет, чужая/сломанная ссылка, shared node_modules и shared scope. Тесты используют отдельные минимальные Git fixtures, не подменяют пакеты приложения и очищают созданные каталоги.

Evidence: `D:/projects/pulse/tmp/improvements-2026-10-23/`: baseline logs/JSON, `packages-before.json`, `packages-after.json`, `typecheck.log`, `build.log`, `bootstrap-regressions.log`, `build-evidence.json`.

## Повторение

Подготовка этого worktree: `git worktree add` от указанного HEAD; обычные зависимости скопированы в изначально отсутствующий `node_modules` командой `robocopy` с `/E /COPY:DAT /DCOPY:DA /R:0 /W:0 /XJ /XF .env .env.*` (без MIR/удаления, Junction не копировались). `heroui_pro` получен обычным Git checkout. Код bootstrap не устанавливает недостающие обычные зависимости.

```powershell
Set-Location D:/projects/pulse/worktrees/frontend-build-20261023
npm run bootstrap:local
npm run test:bootstrap
npm run typecheck
npm run build
```

Независимый runner для подготовленного worktree:

```powershell
node D:/projects/pulse/tmp/improvements-2026-10-23/verify-frontend.cjs --bootstrap
node D:/projects/pulse/tmp/improvements-2026-10-23/verify-frontend.cjs --build
```

Runner требует отсутствие рабочих `.env` файлов, отключает Next telemetry и задаёт backend `http://127.0.0.1:9`, пустой Mercure URL. `.env.example` не читается. Секреты, SSH, live API, compose и dev-серверы не использовались. Стандартная загрузка публичного шрифта `next/font/google` сохранена. Собранный в проверке артефакт — локальный, не deployment artifact с рабочими API-настройками.

## Ограничения

Это восстановление воспроизводимости сборки и типов, а не функциональная проверка страниц или E2E с реальными сервисами. В рабочем checkout связи намеренно не исправлены. Для нового окружения по-прежнему нужны Node/npm/Git и подходящие обычные зависимости; bootstrap не заменяет установщик и не восстанавливает отсутствующий private пакет из сети. В нём допускаются только reviewed и сохранённые в Git локальные пакеты.
