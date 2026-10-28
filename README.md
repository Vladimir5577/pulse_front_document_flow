## С чего начать

Запустите сервер для разработки;

```bash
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
- совместная правка схем → контейнер `board_relay` (`ws://localhost:3010`),
  сцены он сохраняет в API `nginx_web`.

Благодаря этому фронт ходит на API относительными путями (`/spa/...`), CORS не
нужен, а бэкенд и Mercure наружу не публикуются.

```
Браузер ──► nginx (analytics_nginx, :8081)
              ├─ /                      ──► next:3000        (Next.js)
              ├─ /spa/, /uploads/, /media/ ──► nginx_web      (document_flow)
              └─ /.well-known/mercure   ──► mercure          (document_flow)
Браузер ──► board_relay (:3010) ──► nginx_web  (сохранение сцены)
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

2. Собрать фронтенд на хосте и поднять стек:

   ```bash
   cd analytics_platform
   cp .env.example .env
   npm ci              # зависимости (только при первом запуске / смене package-lock.json)
   npm run build       # сборка .next на хосте
   docker-compose up -d
   ```

3. Открыть приложение: <http://localhost:8081>

### Обновление после изменений в коде (`git pull`)

```bash
git pull
npm ci                        # только если менялся package-lock.json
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
docker-compose logs -f board-relay # логи совместной правки схем
docker-compose down              # остановить и удалить контейнеры
```

