# Weighting — передача в новую сессию

> Дата среза: **13.11.2026**. Продолжать можно с этого документа.
> План и статус этапов: [`weighing-web-migration-plan.md`](./weighing-web-migration-plan.md).
> Результаты обследования легаси: [`weighing-analysis/`](./weighing-analysis/).

## 0. TL;DR для нового агента

1. Прочитай этот файл и `docs/weighing-web-migration-plan.md`.
2. Проверь состояние: `git status` в трёх репозиториях, `docker compose ps`, `curl http://127.0.0.1:8089/healthz`.
3. Запусти при необходимости: PostgreSQL + сервис (Docker), Station Agent (`dotnet run`), портал (`npm run dev`).
4. Следующая крупная задача — **продолжение отчётов и документов (этап 6)**: агрегаты, талоны, СП-формы, сверка бланков с эталонными PDF; альтернативы — журналы аудита/КФХ, реальные камеры, СКУД.
5. Не сбрасывай БД и не удаляй `../postgres_data_weighing` — там тестовые рейсы, пропуска и фото.

## 1. Репозитории и состояние

| Репозиторий | Роль | Ветка | Срез | Remote |
|---|---|---|---|---|
| `analytics_platform` | Next.js UI | `feature/weighing-web` | тег `weighing-mvp-2026-11-13` | `https://gitflic.ru/project/vladimir5577/analytics_platform.git` |
| `go_weighing_service_document_flow` | Go API + PostgreSQL | `master` | тег `weighing-mvp-2026-11-13` | `https://github.com/dorimar-cell/go_weighing_service_document_flow.git` |
| `weighing_station_agent` | Windows-служба железа | `master` | тег `weighing-mvp-2026-11-13` | `https://github.com/dorimar-cell/weighing_station_agent.git` |

На момент среза все три запушены, рабочие копии чистые. Текущая итерация (этап 6) — коммиты поверх среза, отправлены в origin; новый тег не ставился. Хеши: `git rev-parse --short HEAD` в каждом репозитории; срез зафиксирован тегом `weighing-mvp-2026-11-13`.

Инструменты Go/.NET установлены на машине:
- Go 1.27.4 (`C:\Program Files\Go\bin`).
- .NET SDK 8.0.428.
- Docker Desktop, образ PostgreSQL 16.4.

## 2. Что запущено сейчас

| Компонент | Адрес | Как проверить |
|---|---|---|
| PostgreSQL | `127.0.0.1:5436` | `docker exec weighing_postgres psql -U weighing -d weighing_db -c 'select 1'` |
| Go-сервис (Docker) | `127.0.0.1:8089` | `curl http://127.0.0.1:8089/healthz` |
| Station Agent | `127.0.0.1:8095` | `curl http://127.0.0.1:8095/health` |
| Портал (dev) | `http://localhost:3001` | текущий dev-сервер пользователя |

Docker:
- контейнеры `weighing_postgres`, `weighing_service`;
- сети `weighing-net`, `project-net` (external);
- данные PostgreSQL: `../postgres_data_weighing`;
- фото сервиса: `go_weighing_service_document_flow/data/photos` (volume в контейнер);
- бэкап БД: `tools/backup_db.ps1` / `tools/backup_db.sh` → каталог `backups/` (в `.gitignore`);
- восстановление: `tools/restore_db.ps1` / `tools/restore_db.sh` (`--clean --if-exists`);
- планировщик бэкапов: `tools/register_backup_task.ps1` (ежедневно 02:00, `-WhatIf`);
- очистка аудита: `go run ./cmd/auditcleanup -days 180 [-dry-run]`;
- OpenAPI: `docs/openapi.yaml`;
- e2e отчётов: `e2e/reports.md`; ADR: `docs/adr/0001-reports-native-html.md`.

Тестовые данные в `weighing_db`:

```
рейсы:        7
измерения:    12
пропуска:     4
фото:         2
документы:    ttn 1, torg12 1, invoice 1 (рейс 4)
audit:        2 записи edited по рейсу 4 (тест правки и отката)
настройки:    settings_app id=1, всё видно, ничего не обязательно
печать:       реквизиты «ООО «Весовая Тест»» (8 ключей)
справочники:  demo-набор (cargo 5, transport 5 и т.д.)
пользователи: system (id=1)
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

Миграции применяются автоматически при старте (`schema_migrations`, 0001–0007).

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
- **Этап 6 (MVP)** — отчёты и документы: каталог с поиском, группами и избранным, журнал взвешиваний (HTML/XLSX), пакеты талонов, ТТН, ТОРГ-12, счетов и актов, транспорт на первом взвешивании и журнал по номеру ТС (HTML/XLSX), агрегаты с мультифильтрами, карточка ТС с фото, талон (6 вариантов), акт приёма-передачи, свидетельство о разгрузке/погрузке, ТТН 1-Т, ТОРГ-12 и счёт-фактура, комплект из 7 документов, реквизиты организации. Рендер — нативные HTML-бланки на Go, без FastReport.
- **Этап 7 (частично)** — настройки полей рейса (`settings_app`), экран станций и терминалов (`settings_terminal`), камеры (`settings_video_surveillance`, W009), аудит настроек (`settings_audit`), реестр лицензий (`weighing_license`), healthz с проверкой БД, метрики Prometheus (включая HTTP), docker healthchecks, скрипты бэкапа/восстановления и их проверка, ретенция фото, планировщик, очистка аудита, OpenAPI; rate limit и security headers; право W009.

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

Итого 99 таблиц. Легаси-схема восстановлена из EF-модели и `DatabaseChecker`; имена приведены к snake_case. ETL-маппинг — по правилам из плана (раздел 3.2).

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
- Настройки полей рейса покрывают только `settings_app`; остальные блоки `Settings_*`,
  экран станций, лицензии и бэкапы — не начаты.
- Чёрные списки проверяются сервером при сохранении рейса; предупреждения в пульте
  до нажатия «Сохранить» нет.
- Ручной вес работает для первого и поточного взвешивания; второе вручную — только через
  правку рейса (W008). Рейс с ручным весом не имеет записи в `weighing_measurement`.
- Журнал аудита `/weighing/audit` показывает действия над рейсами (`weighing_audit`), а не
  легаси-журнал `audit_weighing`. Настройка колонок журнала хранится в браузере, не на пользователя.
- Комплект документов (`session-pack`) не включает акт приёма-передачи и свидетельство
  о разгрузке/погрузке.
- Пакет ТОРГ-12 не включает счета и акты; XLSX журналов по ТС и первого взвешивания — без
  подытогов по группам. CSV справочника отдаёт ключи полей, а не русские заголовки;
  аудит документа фиксирует факт сохранения, но не diff полей.
- ETL из SQL Server не сделан: нет доступа к источнику. Скрипт для станции: `tools/Get-LegacyDbInfo.ps1`.
- Нет unit-тестов; проверки — smoke-скрипты.
- Агент — только Windows (`net8.0-windows`, System.Drawing).

## 11. Следующие шаги (приоритет)

1. **Отчёты и документы (продолжение этапа 6)**:
   - сверить ТТН/ТОРГ-12/счёт-фактуру/талоны с эталонными PDF легаси, дополнить реквизиты и подписи;
   - СП-9/10/11/14/31, 12-страничная ТТН, приёмо-сдаточный акт;
   - расширить мультифильтр агрегатов до всех 14 справочников легаси и добавить общие отчёты;
   - очередь `report_jobs` и кэш — только когда появятся тяжёлые пакетные отчёты.
2. **Audit trail (продолжение)** — история справочников и diff полей документов, сверка с измерениями.
3. **Журналы аудита и КФХ** — легаси `audit_weighing` и КФХ, таблицы есть; UI/API по аналогии
   с журналом рейсов (изменения рейсов уже в `/weighing/audit`).
4. **Реальные камеры** — RTSP/Hikvision-драйвер в агенте, несколько камер, запись/архив.
5. **СКУД/табло/оси** — протоколы из `weighing-analysis/workflow.md`.
6. **ETL легаси-БД** — когда появится read-only доступ; использовать `tools/Get-LegacyDbInfo.ps1` и план 3.1.
7. **Этап 7 (продолжение)** — остальные блоки настроек (СКУД, табло, звук, интеграции, e-mail, 1С, оси, КФХ), удалённое применение конфигурации агентом, версионирование; камеры, аудит настроек и реестр лицензий уже есть.
8. **RBAC UI (продолжение)** — привязка пользователей к весовым и аудит входов (матрица прав групп уже есть).
9. **Печать** — серверный PDF, матричные/этикеточные принтеры (HTML-печать и XLSX журнала уже есть).
10. **Эксплуатация** — расписание `tools/cleanup_photos.*` и `tools/verify_backup.*`, алерты по метрикам и 429.

## 12. Артефакты обследования

- `docs/weighing-analysis/workflow.md` — процесс, железо, протоколы, интеграции.
- `docs/weighing-analysis/reports.md` — журналы, 74 отчёта, документы, экспорт.
- `docs/weighing-analysis/settings.md` — настройки, права, лицензии, интеграции.
- `docs/weighing-glossary.md` — глоссарий домена «Весовая».
- `docs/adr/0001-reports-native-html.md`, `docs/adr/0002-settings-cameras-licenses.md` — решения по отчётам и настройкам.
- Исходные бинарники: `D:\developmentProjects\Debug 26062025` (только бинарники, исходников нет).
- Декомпиляция (временная, может быть очищена): `C:\Users\dorimar\AppData\Local\Temp\opencode\ilspy\out`.
- Модель сущностей (TSV): `C:\Users\dorimar\AppData\Local\Temp\opencode\weighing\model_dump.tsv`.

## 13. Чек-лист передачи

- [x] Все изменения закоммичены.
- [x] Все три репозитория запушены на срез `weighing-mvp-2026-11-13`.
- [x] Текущая итерация (этап 6, отчёты) запушена; новый тег не ставился.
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
- [ ] Этап 6, продолжение: СП-формы, 12-страничная ТТН, приёмо-сдаточный акт, мультифильтры, сверка с эталонными PDF.
