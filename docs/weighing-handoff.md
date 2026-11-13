# Weighting — передача в новую сессию

> Дата среза: **13.11.2026**. Продолжать можно с этого документа.
> План и статус этапов: [`weighing-web-migration-plan.md`](./weighing-web-migration-plan.md).
> Полное описание проекта: [`weighing-full-guide.md`](./weighing-full-guide.md) ([HTML](./weighing-full-guide.html)).
> Регламент пилота: [`weighing-pilot-runbook.md`](./weighing-pilot-runbook.md).
> Результаты обследования легаси: [`weighing-analysis/`](./weighing-analysis/).

## 0. TL;DR для нового агента

1. Прочитай этот файл, [`weighing-glossary.md`](./weighing-glossary.md) и `docs/weighing-web-migration-plan.md`.
2. Проверь состояние: `git status` в трёх репозиториях, `docker compose ps`, `curl http://127.0.0.1:8089/healthz`.
3. Запусти при необходимости: PostgreSQL + сервис (Docker), Station Agent (`dotnet run`), портал (`npm run dev`).
4. Очередь этапа 7/8 без внешних данных **закрыта** в итерации 13.11.2026: профили настроек (табло, звук, СКУД, e-mail, интеграции, 1С, оси, КФХ) с draft → apply и версией; Code128 на талоне; diff аудита документов; `report_jobs` + TTL-кэш; аудит входов; CI, OpenAPI, `e2e/weighing.ps1`. См. раздел 15. Дальше — только внешние вводные (стенд, SQL Server, реальные камеры/СКУД, СП-формы) и пилот в тень-режиме.
5. Не сбрасывай БД и не удаляй `../postgres_data_weighing` — там тестовые рейсы, пропуска и фото.

### 0.1 Быстрый старт новой сессии

```powershell
# 1. Состояние репозиториев (все должны быть чисты и синхронизированы)
cd D:\developmentProjects\AnalyticsPlatformDev\analytics_platform; git status -sb
cd ..\go_weighing_service_document_flow; git status -sb
cd ..\weighing_station_agent; git status -sb

# 2. Сервис и БД
cd D:\developmentProjects\AnalyticsPlatformDev\go_weighing_service_document_flow
docker compose ps
curl.exe -s http://127.0.0.1:8089/healthz

# 3. Агент (если нужен живой вес/фото)
cd ..\weighing_station_agent
dotnet run --project src/WeighingStationAgent
# проверка: curl.exe -s http://127.0.0.1:8095/health

# 4. Портал (обычно уже запущен пользователем на 3001)
cd ..\analytics_platform
npm run dev
curl.exe -s -o NUL -w "%{http_code}" http://localhost:3001/weighing/overview
```

Текущие HEAD (13.11.2026, поверх тега `weighing-mvp-2026-11-13`):

| Репозиторий | Ветка | HEAD | Коммитов после тега |
|---|---|---|---|
| `analytics_platform` | `feature/weighing-web` | актуальный `git log -1` | 31+ |
| `go_weighing_service_document_flow` | `master` | актуальный `git log -1` | 25 |
| `weighing_station_agent` | `master` | `a8c692b` | 0 |

Итерация 13.11.2026 добавила четыре батча (настройки → талон/аудит документов → очередь/входы → CI/e2e/docs).
Новый тег после MVP **не ставился**; перед пилотом — тег `weighing-pilot-2026-11-13` (см. раздел 15).
Рабочие копии чистые, всё запушено.

Проверки перед стартом:

```powershell
cd go_weighing_service_document_flow
go build ./...; go vet ./...; go test ./...; gofmt -l ./cmd ./internal

cd ..\analytics_platform
npx tsc --noEmit
npx eslint "src/features/Weighting"
npm test
npm run build

# e2e весовой (сервис на 8089, dev-авторизация)
powershell -ExecutionPolicy Bypass -File e2e\weighing.ps1

# быстрый e2e отчётов
powershell -ExecutionPolicy Bypass -File e2e\reports.ps1
```

Особенности окружения:

- Windows PowerShell **5.1**: нет `ForEach-Object -Parallel`, `-SkipHttpErrorCheck`; для параллельных проверок — `System.Net.Http.HttpClient`.
- Вывод `Get-Content` в shell может показывать кириллицу как mojibake — это артефакт консоли, файлы в UTF-8; для чтения использовать инструмент `read`, для записи — UTF-8 без BOM.
- Миграции: сплиттер режет по `;` и убирает `--`-комментарии; не ставить `;` внутри комментариев.
- Rate limit 30 rps / burst 60 на IP сбрасывается при рестарте сервиса; при массовых e2e ждать 2–3 секунды.
- Портал: dev на `3001`, сервис на `8089`, Postgres на `5436`; `WEIGHING_TZ=Europe/Helsinki` в локальном `.env`.

## 1. Репозитории и состояние

| Репозиторий | Роль | Ветка | Срез | Remote |
|---|---|---|---|---|
| `analytics_platform` | Next.js UI | `feature/weighing-web` | тег `weighing-mvp-2026-11-13`, HEAD `48a8afb9` | `https://gitflic.ru/project/vladimir5577/analytics_platform.git` |
| `go_weighing_service_document_flow` | Go API + PostgreSQL | `master` | тег `weighing-mvp-2026-11-13`, HEAD `2873df8` | `https://github.com/dorimar-cell/go_weighing_service_document_flow.git` |
| `weighing_station_agent` | Windows-служба железа | `master` | тег `weighing-mvp-2026-11-13`, HEAD `a8c692b` | `https://github.com/dorimar-cell/weighing_station_agent.git` |

Все три запушены, рабочие копии чистые. Текущая итерация — коммиты поверх среза, отправлены в origin; новый тег не ставился. Срез зафиксирован тегом `weighing-mvp-2026-11-13`.

Инструменты Go/.NET установлены на машине:
- Go 1.27.4 (`C:\Program Files\Go\bin`).
- .NET SDK 8.0.428.
- Docker Desktop, образ PostgreSQL 16.4.

## 2. Что запущено сейчас

| Компонент | Адрес | Как проверить |
|---|---|---|
| PostgreSQL | `127.0.0.1:5436` | `docker exec weighing_postgres psql -U weighing -d weighing_db -c 'select 1'` |
| Go-сервис (Docker) | `127.0.0.1:8089` | `curl http://127.0.0.1:8089/healthz` |
| Station Agent | `127.0.0.1:8095` | `curl http://127.0.0.1:8095/health` — **на момент передачи остановлен**, запускать вручную |
| Портал (dev) | `http://localhost:3001` | `curl -I http://localhost:3001/weighing/overview` |

Docker:
- контейнеры `weighing_postgres`, `weighing_service` — оба `healthy`;
- сети `weighing-net`, `project-net` (external);
- данные PostgreSQL: `../postgres_data_weighing`;
- фото сервиса: `go_weighing_service_document_flow/data/photos` (volume в контейнер);
- бэкап БД: `tools/backup_db.ps1` / `tools/backup_db.sh` → каталог `backups/` (в `.gitignore`);
- восстановление: `tools/restore_db.ps1` / `tools/restore_db.sh` (`--clean --if-exists`);
- проверка restore: `tools/verify_backup.ps1` / `tools/verify_backup.sh` (временная БД + drop);
- ретенция фото: `tools/cleanup_photos.ps1` / `tools/cleanup_photos.sh` (`-DryRun` / `DRY_RUN=1`);
- планировщик бэкапов: `tools/register_backup_task.ps1` (ежедневно 02:00, `-WhatIf`);
- очистка аудита: `go run ./cmd/auditcleanup -days 180 [-dry-run]`;
- OpenAPI: `docs/openapi.yaml`;
- e2e отчётов: `analytics_platform/e2e/reports.ps1` + `e2e/reports.md`;
- ADR: `docs/adr/0001-reports-native-html.md`, `docs/adr/0002-settings-cameras-licenses.md`.

Тестовые данные в `weighing_db` (на 13.11.2026):

```
рейсы:        7
измерения:    12
пропуска:     4 (reg_weight)
фото:         2 (файлы в data/photos, часть может отсутствовать)
документы:    ttn 1, torg12 1, invoice 1 (рейс 4)
audit:        3 записи (тест правки/отката)
настройки:    settings_app id=1, всё видно, ничего не обязательно
печать:       реквизиты «ООО «Весовая Тест»» (8 ключей)
справочники:  demo-набор (cargo 5, transport 5 и т.д.)
пользователи: system (id=1)
камеры:       1 (Emulator, порт 0)
лицензии:     0
аудит настроек: 0
```

Логический снимок данных: `go_weighing_service_document_flow/seeds/dev-data.sql` (тестовые рейсы, пропуска, измерения, фото-метаданные). Восстановление после миграций:

```bash
docker cp seeds/dev-data.sql weighing_postgres:/tmp/dev-data.sql
docker exec weighing_postgres psql -U weighing -d weighing_db -1 -f /tmp/dev-data.sql
```

Сами JPEG-файлы лежат в `go_weighing_service_document_flow/data/photos` (2 файла) и в git не входят — при переносе машины скопируйте каталог отдельно.

## 3. Как запустить с нуля

### 3.1 Go-сервис + PostgreSQL

```bash
cd go_weighing_service_document_flow
cp .env.example .env          # если .env нет
docker network create project-net   # если сети ещё нет
docker compose up -d --build
curl http://127.0.0.1:8089/healthz
```

Миграции применяются автоматически при старте (`schema_migrations`, 0001–0016).

### 3.2 Station Agent

```bash
cd weighing_station_agent
dotnet run --project src/WeighingStationAgent
# http://127.0.0.1:8095/health
```

Агент — Windows (`net8.0-windows`), эмулятор весов и камеры по умолчанию (`appsettings.json → Agent:Terminal:Type=Emulator`, `Agent:Camera:Type=Emulator`).

### 3.3 Портал

```bash
cd analytics_platform
npm install
npm run dev
# http://localhost:3001/weighing/overview
```

После изменения `.env` dev-сервер нужно перезапускать.

## 4. Архитектура

```
Браузер
  ├─ REST /spa/api/weighing/*  → go_weighing_service → PostgreSQL
  ├─ WS  ws://127.0.0.1:8095/ws/weight → Station Agent (живой вес)
  └─ /api/weighing-agent/* (dev-прокси Next) → Station Agent (команды/снимок)
```

- **Портал** — только UI и dev-прокси; бизнес-логика на сервере.
- **Go-сервис** — справочники, рейсы, измерения, пропуска, фото, права, экспорт.
- **Агент** — весы (Modbus TCP / serial ASCII / эмулятор), стабильность, HMAC-подпись измерения, WebSocket, очередь `data/outbox`, эмулятор камеры.

Подпись измерения (HMAC-SHA256):

```
operationId|stationId|platform|terminal|weight(F3)|stable(1/0)|measuredAtUnixMs|sequence
```

Ключ: `WEIGHING_AGENT_SIGNING_KEY` (сервис) == `Agent:SigningKey` (агент). Dev-значение `dev-signing-key-change-me` — в production заменить.

## 5. Что реализовано

- **Этап 0** — обследование легаси, декомпиляция, карты процессов/железа/отчётов.
- **Этап 1** — каркас портала, Go-сервис, PostgreSQL, прокси, Docker.
- **Этап 2** — 21 справочник (UI+API), полная пустая схема 99 таблиц / 134 FK, пользователи портала + RBAC (W001–W011), матрица прав групп, пользователи (группа, активность, весовая, фильтр и пагинация), экспорт/импорт CSV (создание, обновление по ID, шаблон, dry-run), аудит справочников с diff. ETL из SQL Server **не сделан** (нет доступа к источнику).
- **Этап 3** — Station Agent MVP: эмулятор, Modbus TCP, serial ASCII, 500 мс, стабильность, подпись, outbox, WebSocket; эмулятор камеры.
- **Этап 4** — пульт: первое/второе взвешивание, flow-режим, груз/контрагент/перевозчик/склад/тип операции, пропуска (автозаполнение и авто-закрытие), фото, отмена, чёрные списки ТС/прицепа/водителя, ручной и нулевой вес для первого/поточного взвешивания (W010/W011).
- **Этап 5** — журнал рейсов: фильтры (статус-табы, поиск, период, груз, операция, водитель, контрагент, перевозчик), пресеты и колонки на пользователя (сервер), сортировка, пагинация, карточка, измерения, фото, CSV/XLSX; журнал пропусков; правка рейса (W008) с audit trail; отмена/восстановление и массовые операции; журнал аудита (рейсы и справочники, CSV/XLSX).
- **Этап 6 (MVP)** — отчёты и документы: каталог с поиском, группами и избранным, журнал взвешиваний (HTML/XLSX), пакеты талонов, ТТН, ТОРГ-12, счетов и актов, транспорт на первом взвешивании и журнал по номеру ТС (HTML/XLSX), агрегаты с мультифильтрами, карточка ТС с фото, талон (6 вариантов) с Code128 (`barcode=1`), акт приёма-передачи, свидетельство о разгрузке/погрузке, ТТН 1-Т, ТОРГ-12 и счёт-фактура, комплект из 7 документов, реквизиты организации. Очередь `report_jobs` + TTL-кэш, diff реквизитов документов в аудите. Рендер — нативные HTML-бланки на Go, без FastReport.
- **Этап 7 (MVP)** — настройки полей рейса (`settings_app`), экран станций и терминалов (`settings_terminal`), камеры (`settings_video_surveillance`, W009), аудит настроек (`settings_audit` с версией), реестр лицензий (`weighing_license`), версионируемые профили `scoreboard/speech/skud/email/integration/c1/axle/kfkh` (draft → apply, маскирование секретов, `GET /settings/agent-config`), аудит входов, healthz с проверкой БД, метрики Prometheus (включая HTTP), docker healthchecks, скрипты бэкапа/восстановления и их проверка, ретенция фото, планировщик, очистка аудита, OpenAPI; rate limit и security headers; право W009.

Разделы UI: `/weighing/overview`, `/weighing/operator`, `/weighing/journal`, `/weighing/passes`, `/weighing/dictionaries`, `/weighing/reports`, `/weighing/settings`, `/weighing/stations`, `/weighing/cameras`, `/weighing/licenses`.

## 6. API (основное)

```
GET    /healthz

GET    /spa/api/weighing/dictionaries/{code}?page&pageSize&search&deleted
GET    /spa/api/weighing/dictionaries/{code}/export.csv?search    выгрузка (W006)
GET    /spa/api/weighing/dictionaries/{code}/template.csv         шаблон импорта
POST   /spa/api/weighing/dictionaries/{code}/import.csv           импорт CSV (W009, ?dryRun=1)
GET    /spa/api/weighing/dictionary-audit?code&action&page        аудит справочников (W009)
POST   /spa/api/weighing/dictionaries/{code}
PATCH  /spa/api/weighing/dictionaries/{code}/{id}
DELETE /spa/api/weighing/dictionaries/{code}/{id}
POST   /spa/api/weighing/dictionaries/{code}/{id}/restore

POST   /spa/api/weighing/sessions
POST   /spa/api/weighing/sessions/flow
POST   /spa/api/weighing/sessions/{id}/second
POST   /spa/api/weighing/sessions/{id}/cancel
GET    /spa/api/weighing/sessions?status=all|open|closed|cancelled&search&dateFrom&dateTo&page&pageSize
                              &operationTypeId&cargoId&sort&dir
GET    /spa/api/weighing/sessions/{id}
PATCH  /spa/api/weighing/sessions/{id}                     правка рейса (W008)
POST   /spa/api/weighing/sessions/bulk                     массовая отмена/восстановление
GET    /spa/api/weighing/sessions/{id}/measurements
GET    /spa/api/weighing/sessions/{id}/audit                история изменений
POST   /spa/api/weighing/sessions/{id}/restore              восстановить отменённый (W008)
GET    /spa/api/weighing/permissions                        isRoot + коды прав
GET    /spa/api/weighing/rbac                               матрица прав групп (W009)
PUT    /spa/api/weighing/rbac/groups/{id}                   сохранить права группы
GET    /spa/api/weighing/users                              пользователи (W009, groupId, page)
GET    /spa/api/weighing/weight-rooms                       весовые (W009)
PUT    /spa/api/weighing/users/{id}/weight-room             привязка к весовой (W009)
PUT    /spa/api/weighing/users/{id}                         группа/активность (W009)
GET    /spa/api/weighing/stations                           станции и терминалы (W009)
PUT    /spa/api/weighing/stations/{id}                      настройки терминала (W009)
GET    /spa/api/weighing/journal/preferences                фильтры/колонки пользователя
PUT    /spa/api/weighing/journal/preferences                сохранить фильтры/колонки
GET    /spa/api/weighing/settings/app                       настройки полей рейса
PUT    /spa/api/weighing/settings/app                       сохранить настройки (W009)
GET    /spa/api/weighing/cameras                            камеры весовой (W009)
PUT    /spa/api/weighing/cameras/{id}                       сохранить камеру (W009)
GET    /spa/api/weighing/licenses                           реестр лицензий (W009)
POST   /spa/api/weighing/licenses                           создать лицензию (W009)
PUT    /spa/api/weighing/licenses/{id}                      изменить лицензию (W009)
DELETE /spa/api/weighing/licenses/{id}                      удалить лицензию (W009)
GET    /spa/api/weighing/settings-audit?page&pageSize       аудит настроек (W009)
GET    /spa/api/weighing/audit                              журнал аудита (page, action, search, период)
GET    /spa/api/weighing/audit/export.csv                   экспорт журнала аудита
GET    /spa/api/weighing/audit/export.xlsx                  экспорт журнала аудита XLSX
GET    /spa/api/weighing/dictionary-audit/export.csv        экспорт аудита справочников
GET    /spa/api/weighing/dictionary-audit/export.xlsx       экспорт аудита справочников XLSX
GET    /spa/api/weighing/sessions/export?...
GET    /spa/api/weighing/sessions/export.xlsx?...
POST   /spa/api/weighing/sessions/{id}/photos
GET    /spa/api/weighing/sessions/{id}/photos
GET    /spa/api/weighing/sessions/{id}/photos/{photoId}/file

GET    /spa/api/weighing/passes?status=active|all&search&page&pageSize
POST   /spa/api/weighing/passes
GET    /spa/api/weighing/passes/{id}
PATCH  /spa/api/weighing/passes/{id}/enabled   { "enabled": true|false }

GET    /spa/api/weighing/reports                         каталог отчётов
GET    /spa/api/weighing/reports/favorites               избранные отчёты
PUT    /spa/api/weighing/reports/{code}/favorite         избранное (favorite: bool)
GET    /spa/api/weighing/reports/settings                реквизиты организации
PUT    /spa/api/weighing/reports/settings                сохранить реквизиты (W006)
GET    /spa/api/weighing/reports/{code}/run?format=html|xlsx&...   файл отчёта
GET    /spa/api/weighing/sessions/{id}/documents/{kind}  реквизиты ttn|torg12|invoice
PUT    /spa/api/weighing/sessions/{id}/documents/{kind}  сохранить реквизиты
```

Коды отчётов: `journal`, `talons`, `ttn-batch`, `torg12-batch`, `invoice-batch`, `first-weight`, `journal-by-transport`, `cargo-summary`, `counterparty-summary`, `carrier-summary`, `driver-summary`, `storage-summary`, `ts-card`, `session-pack`, `talon`, `cargo-act`, `uploading-certificate`, `ttn`, `torg12`, `invoice`.

Права: `W001` первое, `W002` второе, `W003` flow, `W004` отмена, `W005` журнал, `W006` экспорт, `W007` пропуска, `W008` правка рейса, `W009` настройки весовой, `W010` ручной вес, `W011` нулевой вес. Группа 1 — root, группа 2 — операторы (W008–W011 только у администраторов).

## 7. База данных

Миграции: `go_weighing_service_document_flow/internal/database/migrations/`.

| Файл | Содержание |
|---|---|
| `0001_dictionaries.sql` | 21 справочник + системные, сиды |
| `0002_core.sql` | 71 таблица: рейсы, пропуска, документы, аудит, настройки, КФХ, склад, оси, лаборатория |
| `0003_constraints.sql` | 134 FK и индексы |
| `0004_measurements.sql` | `weighing_measurement`, сервисный пользователь, весовая |
| `0005_pass_types.sql` | типы регистрации пропусков |
| `0006_users_permissions.sql` | `portal_user_id`, права W001–W007, группы |
| `0007_photo_camera.sql` | камера id=1 для фото |
| `0008_reports.sql` | индексы под документы и настройки печати |
| `0009_invoice_document.sql` | индекс под счёт-фактуру |
| `0010_session_edit_audit.sql` | `weighing_audit`, право W008 |
| `0011_app_settings.sql` | флаги обязательности/видимости, строка `settings_app`, право W009 |
| `0012_manual_weight.sql` | права W010 (ручной вес) и W011 (нулевой вес) |
| `0013_dictionary_audit_prefs.sql` | аудит справочников, настройки журнала пользователя |
| `0014_station_terminal.sql` | терминал весовой по умолчанию |
| `0015_presets_favorites.sql` | пресеты фильтров и избранные отчёты |
| `0016_settings_audit_licenses.sql` | аудит настроек и реестр лицензий |
| `0017_settings_profiles.sql` | профили настроек draft/applied/version, `settings_audit.version` |
| `0018_report_jobs_login_audit.sql` | `report_jobs`, `report_cache`, `login_audit` |

Итого 102 таблицы. Легаси-схема восстановлена из EF-модели и `DatabaseChecker`; имена приведены к snake_case. ETL-маппинг — по правилам из плана (раздел 3.2).

## 8. Переменные окружения

### Портал (`analytics_platform/.env`)

```
NEXT_PUBLIC_WEIGHING_DEMO=0
WEIGHING_SERVICE_URL=http://localhost:8089
NEXT_PUBLIC_WEIGHING_AGENT_WS=ws://127.0.0.1:8095/ws/weight
WEIGHING_AGENT_URL=http://127.0.0.1:8095
WEIGHING_AGENT_TOKEN=dev-token
WEIGHING_AGENT_PROXY_ENABLED=1   # dev-only
```

### Сервис (`go_weighing_service_document_flow/.env`)

```
ENV=local
SERVER_PORT=8089
AUTH_MODE=dev                    # production: jwt
JWT_PUBLIC_KEY_PATH=../symfony_documents_flow/config/jwt/public.pem
WEIGHING_AGENT_SIGNING_KEY=dev-signing-key-change-me
WEIGHING_PHOTO_DIR=data/photos
WEIGHING_TZ=Europe/Moscow         # dev-стенд: Europe/Helsinki (+02, как у браузера)
DB_PORT=5436
WEIGHING_DB_URL=postgresql://weighing:weighing@localhost:5436/weighing_db?sslmode=disable
```

### Агент (`weighing_station_agent/src/WeighingStationAgent/appsettings.json`)

`Agent:StationId`, `StationName`, `Platform`, `ListenUrl`, `StationToken`, `SigningKey`, `PollIntervalMs`, `StableWindowMs`, `StableDeltaKg`, `Terminal`, `Camera`.

## 9. Проверка (smoke)

```bash
# health
curl http://127.0.0.1:8089/healthz
curl http://127.0.0.1:8095/health

# список рейсов
curl "http://127.0.0.1:8089/spa/api/weighing/sessions?status=all"

# XLSX
curl -o journal.xlsx "http://127.0.0.1:8089/spa/api/weighing/sessions/export.xlsx?status=all"

# Отчёты и документы
curl "http://127.0.0.1:8089/spa/api/weighing/reports"
curl -o journal.html "http://127.0.0.1:8089/spa/api/weighing/reports/journal/run?format=html&status=all"
curl -o tscard.html "http://127.0.0.1:8089/spa/api/weighing/reports/ts-card/run?sessionId=7"
```

Готовые сценарии: `go_weighing_service_document_flow/tools/e2e/`:

- `test_sessions.ps1` — первое/второе, идемпотентность, отмена, плохая подпись;
- `test_refs.ps1` — груз/контрагент/перевозчик/склад/операция;
- `test_passes.ps1` — пропуск, автозаполнение, авто-закрытие;
- `test_flow.ps1` — flow-режим;
- `test_photos.ps1` — камера, загрузка, выдача JPEG;
- `test_portal_sessions.ps1` — то же через прокси портала;
- `ws_test.mjs` — WebSocket (`node ws_test.mjs`).

Скрипты ожидают сервис на 8089, агент на 8095 и (для portal-сценариев) Next на 3002.

Эксплуатационные скрипты:

- `tools/cleanup_photos.ps1` / `.sh` — удаление фото и строк `weighting_photo` старше N дней
  (`-DryRun` / `DRY_RUN=1`);
- `tools/verify_backup.ps1` / `.sh` — restore дампа во временную БД, подсчёт таблиц, удаление БД;
- `e2e/reports.ps1` в портале — проверка каталога, журнала и бланков по API (healthz, HTML/XLSX,
  404, избранное).

## 10. Ограничения и технический долг

- `AUTH_MODE=dev` всегда даёт system/root. Production: `jwt` + публичный ключ Symfony.
- Авто-провижининг пользователей: группа 2, весовая 1. Мультистанционная привязка — позже.
- Dev-прокси команд агента (`WEIGHING_AGENT_PROXY_ENABLED=1`) не авторизован; в production заменить.
- HMAC-ключ и станционный токен — dev-значения.
- Фото хранятся в локальном volume, не в MinIO; ретенция — внешний скрипт `tools/cleanup_photos.*`, автоматического расписания в сервисе нет; дубликаты при повторной загрузке возможны.
- Rate limit — in-memory token bucket на инстанс (30 rps, burst 60), без Redis; security headers — в Next, CSP не задан.
- `dir_invoice` создаётся без номера/цены/НДС; одна строка на рейс.
- Flow-режим: тара в `handle_second_weight`, отдельного измерения для тары нет.
- Реальные RTSP/Hikvision-камеры не реализованы (только эмулятор).
- СКУД, табло, светофоры, шлагбаумы, ИК, оси — не реализованы.
- Отчёты/документы (этап 6) — MVP: журнал, пакеты талонов и ТТН, агрегаты, карточка ТС, талон
  (6 вариантов), акт приёма-передачи, свидетельство о разгрузке/погрузке, ТТН, ТОРГ-12, счёт-фактура.
  Бланки упрощены относительно FastReport; нет СП-форм, 12-страничной ТТН, приёмо-сдаточного акта
  и сверки с эталонными PDF. 22 варианта талонов легаси сведены к 6 шаблонам.
  Агрегаты считаются по закрытым рейсам; мультифильтр — 4 справочника (груз, контрагент,
  перевозчик, склад), не все 14, как в легаси, и не более 200 вариантов на справочник.
- Реквизиты организации и документов лежат в `dir_default_settings_for_print`, `ttn_document`,
  `invoice_torg12_documents`. Для демонстрации на рейсе id=4 сохранены тестовые ТТН/ТОРГ-12/счёт,
  а в настройках печати заполнены реквизиты «ООО «Весовая Тест»».
- Правка рейса (W008) меняет `weighing`, но подписанные измерения в `weighing_measurement`
  остаются исходными; audit пишется по рейсу (`weighing_audit`), но не по документам и справочникам.
- Настройки покрывают `settings_app`, станции/терминалы, камеры, аудит настроек и реестр лицензий; остальные блоки `Settings_*` (СКУД, табло, звук, e-mail, интеграции, оси, КФХ, лаборатория, склад) — без UI и применения агентом.
- Чёрные списки проверяются сервером при сохранении рейса; предупреждения в пульте
  до нажатия «Сохранить» нет.
- Ручной вес работает для первого и поточного взвешивания; второе вручную — только через
  правку рейса (W008). Рейс с ручным весом не имеет записи в `weighing_measurement`.
- Журнал аудита `/weighing/audit` показывает действия над рейсами (`weighing_audit`) и
  изменения справочников/настроек, но не легаси-журнал `audit_weighing`. Колонки и фильтры
  журнала хранятся на пользователя на сервере.
- Комплект документов (`session-pack`) не включает акт приёма-передачи и свидетельство
  о разгрузке/погрузке.
- Пакет ТОРГ-12 не включает счета и акты; XLSX журналов по ТС и первого взвешивания — без
  подытогов по группам. CSV справочника отдаёт русские заголовки; аудит документа пишет diff
  полей «было → стало».
- ETL из SQL Server не сделан: нет доступа к источнику. Скрипт для станции: `tools/Get-LegacyDbInfo.ps1`.
- Unit-тесты есть для чистых функций Go (настройки, Code128, diff документов, ключ кэша, UTF-8)
  и frontend (аудит); интеграционные проверки — `e2e/weighing.ps1`, `e2e/reports.ps1`, `tools/e2e`.
- Очередь отчётов in-process: после рестарта сервиса незавершённые задания не перезапускаются.
- TTL-кэш отчётов по умолчанию 60 секунд (`WEIGHING_REPORT_CACHE_TTL_SECONDS`); `nocache=1`
  отключает кэш. Кэш не различает версии данных, поэтому для сверки используется `nocache=1`.
- Агент — только Windows (`net8.0-windows`, System.Drawing).

## 11. Следующие шаги (приоритет)

1. **Пилотная готовность** — программная часть закрыта (раздел 15), чек-лист — раздел 0.2 плана.
2. **Перед началом** — быстрый старт из раздела 0.1 и проверки (`go build`, `go test`, `tsc`,
   `eslint`, `npm test`, `npm run build`, `e2e/weighing.ps1`, `e2e/reports.ps1`).
3. **Заблокировано до внешних вводных**:
   - тень-режим на рабочем посту, сверка 50 рейсов и 2 недели без расхождений;
   - ETL из SQL Server (нужен read-only доступ);
   - реальные RTSP/Hikvision-камеры, СКУД, табло, оси (нужен стенд/протоколы);
   - СП-9/10/11/14/31, 12-страничная ТТН, приёмо-сдаточный акт (нужны модели/эталонные PDF);
   - сверка бланков с эталонными PDF легаси;
   - вторая платформа, обучение операторов, миграция истории.
4. **Перед пилотом** — тег `weighing-pilot-2026-11-13` (текущий MVP-срез: `weighing-mvp-2026-11-13`).

## 12. Артефакты обследования

- `docs/weighing-analysis/workflow.md` — процесс, железо, протоколы, интеграции.
- `docs/weighing-analysis/reports.md` — журналы, 74 отчёта, документы, экспорт.
- `docs/weighing-analysis/settings.md` — настройки, права, лицензии, интеграции.
- `docs/weighing-glossary.md` — глоссарий домена «Весовая».
- `docs/weighing-pilot-runbook.md` — регламент пилота: тень-режим, переключение, откат, обучение.
- `docs/adr/0001-reports-native-html.md`, `docs/adr/0002-settings-cameras-licenses.md`, `docs/adr/0003-settings-profiles-report-cache.md` — решения по отчётам, настройкам и кэшу.
- Исходные бинарники: `D:\developmentProjects\Debug 26062025` (только бинарники, исходников нет).
- Декомпиляция (временная, может быть очищена): `C:\Users\dorimar\AppData\Local\Temp\opencode\ilspy\out`.
- Модель сущностей (TSV): `C:\Users\dorimar\AppData\Local\Temp\opencode\weighing\model_dump.tsv`.

## 13. Чек-лист передачи

- [x] Все изменения закоммичены.
- [x] Все три репозитория запушены; итерация 13.11.2026 — четыре батча.
- [x] Текущая итерация (этап 7/8: профили настроек, Code128, diff документов, report_jobs, аудит входов, CI/e2e) запушена.
- [x] HEAD: см. `git log -1` в каждом репозитории; агент `a8c692b`; handoff обновлён под пилот.
- [x] Теги `weighing-mvp-2026-11-13`.
- [x] Документация и handoff в репозитории.
- [x] Smoke-скрипты сохранены в `tools/e2e`.
- [x] Тестовая БД, фото и контейнеры описаны.
- [ ] ETL легаси-БД (заблокирован доступом).
- [x] Этап 6, MVP: каталог, журнал (HTML/XLSX), пакеты талонов и ТТН, журнал по ТС, первое взвешивание, агрегаты, карточка ТС, талон (6 вариантов), акт приёма-передачи, свидетельство о разгрузке/погрузке, ТТН, ТОРГ-12, счёт-фактура.
- [x] Правка закрытого рейса (W008) и audit trail с diff.
- [x] Настройки полей рейса (обязательность/видимость, W009) и применение в пульте.
- [x] Чёрные списки ТС/прицепа/водителя при сохранении рейса.
- [x] Ручной и нулевой вес (W010/W011) для первого и поточного взвешивания.
- [x] Журнал аудита, быстрые периоды и настройка колонок журнала.
- [x] Комплект документов по рейсу (карточка ТС, талон, ТТН, ТОРГ-12, счёт).
- [x] Пакет ТОРГ-12, XLSX журналов по ТС и первого взвешивания, экспорт справочников CSV.
- [x] Аудит сохранения печатных документов.
- [x] Восстановление отменённых рейсов и матрица прав групп.
- [x] Пакет счетов-фактур, русские заголовки CSV, скрипты бэкапа PostgreSQL.
- [x] Импорт справочников, аудит справочников, пользователи и привязка к весовым.
- [x] Серверные фильтры/колонки журнала, сортировка, массовые операции.
- [x] Пакет актов, комплект из 7 документов, healthz с БД и CI.
- [x] Пользователи (группа/активность), импорт-обновление, diff аудита, CSV аудита.
- [x] Метрики Prometheus, docker healthchecks, скрипт восстановления, экран станций, OpenAPI.
- [x] Восстановление справочников, XLSX аудита, HTTP-метрики, очистка аудита.
- [x] Статус-табы и фильтры журнала, планировщик бэкапов, e2e отчётов, ADR.
- [x] Расширенные фильтры и пресеты журнала, пользователи с группой/пагинацией.
- [x] Поиск/группы/избранное отчётов, шаблон и dry-run импорта.
- [x] Камеры и аудит настроек, реестр лицензий, rate limit и security headers.
- [x] Ретенция фото, автоматическая проверка restore, e2e-скрипт отчётов.
- [x] Профили настроек 8 разделов: draft → apply, версия, аудит, маскирование секретов, agent-config.
- [x] Code128 на талоне (`barcode=1`), 6 вариантов.
- [x] Diff реквизитов ТТН/ТОРГ-12/счёта в журнале аудита.
- [x] Очередь `report_jobs` и TTL-кэш отчётов, синхронный fallback.
- [x] Аудит входов с фильтрами и блоком на `/weighing/audit`.
- [x] Go unit-тесты, vitest, `e2e/weighing.ps1`, CI (tests + build + go test + gofmt).
- [x] OpenAPI дополнен новыми эндпоинтами; ADR 0003.
- [ ] Этап 6, продолжение: СП-формы, 12-страничная ТТН, приёмо-сдаточный акт, мультифильтры, сверка с эталонными PDF.

## 14. Очередь без внешних данных — закрыта (13.11.2026)

| # | Задача | Статус | Где |
|---|---|---|---|
| 1 | Настройки «Табло и звук» | ✅ | профили `scoreboard`, `speech`, экран `/weighing/settings` |
| 2 | Настройки СКУД | ✅ | профиль `skud` (шлагбаум, светофор, ИК, считыватель) |
| 3 | E-mail и интеграции | ✅ | профили `email`, `integration`, `c1`; пароли `***` |
| 4 | Оси и КФХ | ✅ | профили `axle`, `kfkh` |
| 5 | Штрих-код на талоне | ✅ | `reports/talon?barcode=1`, Code128 SVG, 6 вариантов |
| 6 | Аудит документов с diff | ✅ | `weighing_audit` payload `changes`, блок на `/weighing/audit` |
| 7 | `report_jobs` и кэш | ✅ | `report_jobs`, `report_cache`, POST jobs / status / download, TTL |
| 8 | Версионирование и применение | ✅ | draft → apply, `version` в `settings_audit`, `GET /settings/agent-config` |
| 9 | Аудит входов | ✅ | `login_audit`, auth middleware, блок на `/weighing/audit` |
| 10 | CI, OpenAPI и e2e | ✅ | CI + tests/build, OpenAPI, `e2e/weighing.ps1`, tag |

Осталось **только заблокированное внешними вводными**:

1. Тень-режим на рабочем посту, сверка 50 рейсов, 2 недели без расхождений.
2. ETL истории SQL Server (нужен read-only доступ).
3. Реальные RTSP/Hikvision, СКУД, табло, оси, Wiegand (нужен стенд/протоколы).
4. СП-9/10/11/14/31, 12-страничная ТТН, приёмо-сдаточный акт, эталонные PDF.
5. Вызов `GET /settings/agent-config` из агента и применение без переустановки.
6. Вторая платформа/пост, обучение операторов, регламент отката.

## 15. Итог итерации 13.11.2026

Коммиты (по порядку, оба репозитория запушены):

1. `Настройки: профили разделов с черновиком, применением и версией`
2. `Талон: Code128 без внешних сервисов; аудит документов с diff полей`
3. `Отчёты: очередь заданий и кэш; аудит входов в auth middleware`
4. `CI, OpenAPI, e2e и документация пилотной готовности`
5. `Регламент пилота: тень-режим, переключение и откат`

Новое в БД (миграции `0017`, `0018`):

- `weighing_settings_profile` — draft/applied/version по 8 разделам;
- `report_jobs`, `report_cache`;
- `login_audit`;
- `settings_audit.version`.

Новые API:

```
GET    /settings/profiles
GET    /settings/profiles/{scope}
PUT    /settings/profiles/{scope}               черновик
POST   /settings/profiles/{scope}/apply         draft → applied, version+1
GET    /settings/agent-config                   X-Agent-Token или W009
GET    /login-audit?result&search&dateFrom&dateTo&page
POST   /reports/{code}/jobs                     enqueue
GET    /reports/jobs?limit
GET    /reports/jobs/{id}
GET    /reports/jobs/{id}/download
GET    /reports/talon/run?...&barcode=1         Code128 SVG
```

Проверки итерации (фактические):

```text
go build ./...; go vet ./...; go test ./...        OK (service, reports, repository)
npx tsc --noEmit; npx eslint src/features/Weighting OK
npm test                                            9 files / 54 tests passed
npm run build                                       OK (85 страниц)
e2e/weighing.ps1                                    15/15 PASS
curl reports/journal/run x2                         X-Report-Cache: miss → hit
POST reports/journal/jobs                            pending → done → download 200
GET login-audit                                      success (system, dev)
GET reports/talon?barcode=1                          200, SVG + 17 rect
PUT session/4/documents/ttn                          audit payload changes (diff)
```

Тестовые записи после проверок удалены (сессия e2e, задания, кэш, аудит входов, тестовые
профили). Снимок БД до итерации: `backups/weighing_db-20261113-104514.dump`.

## 16. Definition of done для следующего батча

```powershell
cd go_weighing_service_document_flow
gofmt -l ./cmd ./internal; go build ./...; go vet ./...; go test ./...

cd ..\analytics_platform
npx tsc --noEmit; npx eslint "src/features/Weighting"; npm test; npm run build
powershell -ExecutionPolicy Bypass -File e2e\weighing.ps1
powershell -ExecutionPolicy Bypass -File e2e\reports.ps1

# плюс ручные проверки новых эндпоинтов и страниц (200/4xx, аудит, права W009)
```

Коммиты и пуш — в оба репозитория; handoff/план обновить; тестовые записи и аудит после
проверок удалить. Новый тег — только после зелёного батча.
