# AGENTS.md — frontend_analytics_platform

Корпоративный портал (аналитика, организации, пользователи, проекты/Kanban).  
UI на русском языке.

## Технологический стек

| Слой | Технология | Версия / примечание |
|------|------------|---------------------|
| Framework | **Next.js** (App Router) | 16.x |
| Runtime | **React** | 19.x |
| Язык | **TypeScript** | 5.x, strict |
| Состояние | **Redux Toolkit** + **react-redux** | slice + thunk |
| UI (базовый) | **@heroui/react** + **@heroui/styles** | v3, Tailwind CSS v4 |
| UI (Pro) | **@heroui-pro/react** | локальный пакет: `heroui_pro/node_modules/@heroui-pro/react` |
| Стили | **Tailwind CSS** v4 | `@tailwindcss/postcss`, `globals.css` |
| Иконки | **@gravity-ui/icons** | |
| Графики | **recharts** | аналитические дашборды |
| Анимации | **motion** | |
| Уведомления | **sonner** | toast в `layout.tsx` |
| Тема | **next-themes** | светлая/тёмная |
| DnD / списки | **react-aria-components** + **react-stately** | пины в `package.json` overrides |
| Шрифт | **Noto Sans** (next/font) | `--font-sans` |

### HeroUI v3 — важно для агента

- Требуется **Tailwind v4**, не v3.
- Provider не нужен — компоненты работают напрямую.
- Интерактив: **`onPress`**, не `onClick` (кнопки HeroUI).
- Compound API: `Popover.Content`, `Kanban.Column`, и т.д.
- Документация: skill `.cursor/skills/heroui-react/` и MCP `heroui-pro`.
- **Pro** (`@heroui-pro/react`): Kanban, charts, navigation — отдельный пакет от OSS.

### Backend API

- Symfony backend: [`symfony_documents_flow`](../symfony_documents_flow) (отдельный репозиторий, PHP — переделывается).
- REST под префиксом **`/spa/api/*`**.
- В dev Next.js **проксирует** запросы на `http://localhost:8080` (`next.config.ts` → `rewrites`).
- HTTP-клиент: `src/lib/api.ts` → `apiFetch()` (JWT, refresh token, toast на ошибках).
- Опционально: `NEXT_PUBLIC_BACKEND_URL` в `.env`.

## Реализация фич

Порядок работы при добавлении или доработке функциональности (бэкенд → фронтенд):

### 1. Изучить legacy-бэкенд

Репозиторий [`symfony_documents_flow`](../symfony_documents_flow). Сначала смотрим **существующую** реализацию вне Spa API:

- контроллеры: `src/Controller/` (например `Kanban/Api/`, `Notification/`, `Document/`, `Analytics/`);
- сущности, репозитории, сервисы — чтобы понять доменную модель, форматы ответов и бизнес-логику.

Цель — не дублировать логику с нуля, а опереться на уже работающий код.

### 2. Проверить Spa API

Смотрим готовые эндпоинты в [`src/Controller/SpaApi/`](../symfony_documents_flow/src/Controller/SpaApi/) — префикс маршрутов `/spa/api/*`.

Если нужный API уже есть и покрывает задачу — переходим к фронтенду (шаги 4–5).

### 3. Доработать Spa API (только при необходимости)

Если эндпоинта нет или он **недостаточен** — дорабатываем **только** в `src/Controller/SpaApi/` (если нужно внести правики в  `src/Service/SpaApi/`, спросить пользователя).

- **Не** менять legacy-контроллеры ради SPA — Spa API адаптирует legacy под фронт.
- Переиспользовать репозитории, сервисы и сущности из legacy-слоя.
- Следовать существующим паттернам (`SpaApiError`, формат JSON, атрибуты `#[Route]`, `#[CurrentUser]`).
- После добавления эндпоинта — убедиться, что маршрут доступен через прокси Next.js (`/spa/api/...`).

### 4. Redux на фронтенде

По умолчанию — **Redux Toolkit** (slice + thunk), если данные:

- запрашиваются с API и кэшируются / переиспользуются в нескольких компонентах;
- оптимистичные обновления, пагинация, общий счётчик - желательны;

Структура (по аналогии с `redux/notifications/`):

```
src/redux/{feature}/{feature}Slice.ts
src/redux/{feature}/{feature}Thunk.ts   # apiFetch → /spa/api/...
src/types/features/{feature}.ts
```

Не забыть зарегистрировать reducer в `src/redux/store.ts`.

**Если Redux не нужен** (одноразовая форма, локальный UI-state, данные живут только в одном компоненте) **или с Redux будет хуже** — **спросить пользователя**, как хранить состояние (локальный `useState` / React context / без глобального стора).

### 5. UI на фронтенде

- Фича: `src/features/{Feature}/` (+ страница в `src/app/(dashboard)/` при необходимости).
- UI: **HeroUI** (`onPress`, compound API), тексты на **русском**.
- HTTP только через `apiFetch()` из `src/lib/api.ts`.
- Переиспользовать существующие `components/`, паттерны навигации (`AppSidebar`, navbar фич).

## Команды

```bash
npm run dev      # Next.js dev (порт 3000)
npm run build    # production build
npm run start    # production server
npm run lint     # ESLint
npm run lintfix  # ESLint --fix
```

## Структура `src/` (кратко)

```
src/
  app/              # Next.js App Router, (dashboard) layout
  features/         # фичи UI
  components/       # переиспользуемые UI (charts, pagination)
  redux/            # store, slices, thunks, middleware
  types/features/   # доменные TypeScript-типы
  types/global.ts   # общие типы (auth, nav)
  lib/              # api, utils, localization
  providers/        # Redux, theme, auth
```

Path alias: `@/*` → `src/*` (см. `tsconfig.json`).

## Что не использовать

- Не подключать **shadcn/ui**; проект на **HeroUI**.
- Не использовать Tailwind v3-синтаксис / `@heroui/react` v2 patterns.
- Не создавать README/доки без явного запроса пользователя.
- Не создавать тесты без явного запроса пользователя.

## Связанные репозитории

| Репо | Роль |
|------|------|
| `frontend_analytics_platform` (этот) | Next.js SPA |
| [`symfony_documents_flow`](../symfony_documents_flow) | Backend API (PHP), Kanban entities, `/spa/api/cards` и др. |
