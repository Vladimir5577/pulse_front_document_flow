## С чего начать

Используйте Node.js из `.nvmrc`. Перед первой установкой войдите в [HeroUI Pro](https://heroui.pro/docs/react/getting-started/installation) через `npx heroui-pro login`. Для CI задайте `HEROUI_AUTH_TOKEN` в секретах сборки.

Команда `npm ci` устанавливает также зависимости из `heroui_pro` и применяет настройки боковой панели. Для этого нужны включённые скрипты установки.

```bash
npm ci
npm run dev
```

---

## Запуск в Docker

Проект упакован в Docker, точкой входа служит **nginx**. Браузер обращается
только к нему (один origin), а nginx маршрутизирует запросы:

- `/` и страницы/статика → контейнер Next.js (`next`, порт 3000);
- `/spa/`, `/uploads/`, `/media/` → бэкенд `document_flow` (контейнер `nginx_web`)
  по внутренней docker-сети `project-net`;
- `/.well-known/mercure` → контейнер `mercure` (document_flow) по `project-net`;
- `/excalidraw/` → контейнер `file_editors_excalidraw_onlyoffice_and_other` из [`../file_editors_excalidraw_onlyoffice_and_other`](../file_editors_excalidraw_onlyoffice_and_other).
  Фронт подключает `/excalidraw/api.js` с того же хоста. Сцены редактор сохраняет в API `nginx_web`.
- `/onlyoffice/` → контейнер `onlyoffice` из того же [`../file_editors_excalidraw_onlyoffice_and_other`](../file_editors_excalidraw_onlyoffice_and_other).

Благодаря этому фронт ходит на API относительными путями (`/spa/...`), CORS не
нужен, а бэкенд и Mercure наружу не публикуются.

```
Браузер ──► nginx (analytics_nginx, :8081)
              ├─ /                      ──► next:3000        (Next.js)
              ├─ /spa/, /uploads/, /media/ ──► nginx_web      (document_flow)
              ├─ /.well-known/mercure   ──► mercure          (document_flow)
              ├─ /excalidraw/           ──► file_editors_excalidraw_onlyoffice_and_other:3010
              └─ /onlyoffice/           ──► onlyoffice:80
```

1. Запустить бэкенд (он создаёт сеть и контейнер `nginx_web`):

   ```bash
   cd ../document_flow
   docker-compose up -d
   ```

   Если бэкенд не нужен, сеть можно создать вручную:

   ```bash
   docker network create project-net
   ```

2. Поднять редакторы схем и OnlyOffice (один compose, общий `.env`):

   ```bash
   cd ../file_editors_excalidraw_onlyoffice_and_other
   docker compose up -d --build
   ```

3. Собрать фронтенд на хосте и поднять стек:

   ```bash
   cd analytics_platform
   cp .env.example .env
   npm ci
   npm run build       # сборка .next на хосте
   docker-compose up -d
   ```

4. Открыть приложение: <http://localhost:8081>

### Обновление после изменений в коде (`git pull`)

```bash
git pull
npm ci                        # при изменении package-lock.json или файлов в heroui_pro
npm run build                 # пересобрать .next на хосте
docker-compose restart next   # перезапустить контейнер, чтобы подхватил новый билд
```

`docker-compose build` для фронта не требуется. `nginx` пересобирать тоже не
нужно (его конфиг монтируется volume'ом — достаточно `docker-compose restart nginx`).

### Полезные команды

```bash
docker-compose up -d             # поднять (использует .next, собранный на хосте)
docker-compose restart next      # перечитать свежий .next после npm run build
docker-compose ps                # статус контейнеров
docker-compose logs -f nginx     # логи входного nginx
docker-compose logs -f next      # логи Next.js
docker-compose down              # остановить и удалить контейнеры
```

Логи редакторов — в их каталоге: `cd ../file_editors_excalidraw_onlyoffice_and_other && docker compose logs -f`.

