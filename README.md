## С чего начать

### Локальные HeroUI-пакеты после переноса checkout

`@heroui-pro/react`, `@heroui/react` и `@heroui/styles` уже лежат в Git под `heroui_pro/node_modules/`. В Pro есть ручные патчи. Корневые `file:` зависимости должны ссылаться именно на эти каталоги; при копировании рабочей папки ссылки могут потеряться, хотя сами пакеты сохранены.

Если обычные зависимости уже подготовлены в **собственном физическом** `node_modules` этой рабочей копии:

```bash
npm run bootstrap:local
npm run typecheck
npm run build
```

Bootstrap проверяет версии по `package-lock.json`, совпадение tracked содержимого пакетов с Git HEAD и печатает SHA деревьев, включающих патчи. Он создаёт только отсутствующие ссылки; повторный запуск безопасен. Изменённый пакет, чужая/сломанная ссылка, существующая обычная копия вместо ссылки или общий `node_modules` через Junction/symlink приводят к отказу без замены данных. `prebuild` только проверяет готовность; никаких установок и автоматических исправлений во время сборки нет.

Для изолированного worktree можно скопировать обычные зависимости из существующего checkout в новый пустой `node_modules`, сохранив исходник. Три HeroUI-ссылки не копируйте: bootstrap создаёт их на пакеты нового checkout. Не запускайте `npm ci`/update внутри `heroui_pro` и не подменяйте локальный Pro пакетом из registry. Bootstrap не скачивает зависимости и не читает `.env`. Для него нужен Git; публичные шрифты `next/font/google` по-прежнему загружаются стандартной сборкой Next.js. Регрессии bootstrap: `npm run test:bootstrap`.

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
- `/.well-known/mercure` → контейнер `mercure` (document_flow) по `project-net`.

Благодаря этому фронт ходит на API относительными путями (`/spa/...`), CORS не
нужен, а бэкенд и Mercure наружу не публикуются.

```
Браузер ──► nginx (analytics_nginx, :8081)
              ├─ /                      ──► next:3000        (Next.js)
              ├─ /spa/, /uploads/, /media/ ──► nginx_web      (document_flow)
              └─ /.well-known/mercure   ──► mercure          (document_flow)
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
docker-compose down              # остановить и удалить контейнеры
```

