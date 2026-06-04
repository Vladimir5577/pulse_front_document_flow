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
- Документооборот SPA: **`/spa/api/documents-flow`** — спецификация в `symfony_documents_flow/dev_docks/spa_api/Readme_documents_flow.txt`; сервисы бэкенда в `App\Service\SpaApi\Documents\`.
- В dev Next.js **проксирует** запросы на `http://localhost:8080` (`next.config.ts` → `rewrites`).
- HTTP-клиент: `src/lib/api.ts` → `apiFetch()` (JWT, refresh token, toast на ошибках); documents-flow: `src/lib/documentsFlowApi.ts`.
- Опционально: `NEXT_PUBLIC_BACKEND_URL` в `.env`.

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
  features/         # фичи UI (DocumentsFlow — /documents-flow, /document-in, /document-out)
  components/       # переиспользуемые UI (charts, pagination)
  redux/            # store, slices, thunks, middleware (documentsFlow)
  types/features/   # доменные TypeScript-типы (documentsFlow.ts)
  types/global.ts   # общие типы (auth, nav)
  lib/              # api, utils, localization (documentsFlowApi.ts)
  providers/        # Redux, theme, auth
```

Path alias: `@/*` → `src/*` (см. `tsconfig.json`).

## Что не использовать

- Не подключать **shadcn/ui**; проект на **HeroUI**.
- Не использовать Tailwind v3-синтаксис / `@heroui/react` v2 patterns.
- Не создавать README/доки без явного запроса пользователя.

## Связанные репозитории

| Репо | Роль |
|------|------|
| `frontend_analytics_platform` (этот) | Next.js SPA |
| [`symfony_documents_flow`](../symfony_documents_flow) | Backend API (PHP), Kanban entities, `/spa/api/cards` и др. |
