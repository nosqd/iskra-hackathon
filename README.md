# iskra

Нужны Node.js 24, pnpm 11.25.0 и Docker Compose.

```sh
pnpm install --frozen-lockfile
pnpm hooks:install
cp .env.example .env
openssl rand -hex 32
```

Запишите сгенерированный ключ в `JWT_SECRET` в файле `.env`. Запустите MongoDB и серверы разработки.

```sh
docker compose -f deploy/docker-compose.dev.yaml up -d mongo
pnpm dev
```

[Статус сервисов](http://127.0.0.1:5173/status) показывает сервисы Moleculer и их экземпляры. Сводка также доступна через `GET /api/health`. Для `GET /api/session` нужен JWT настроенного издателя и запись с тем же `subject` и ролью `viewer` или `admin` в MongoDB.

Для нескольких узлов укажите одинаковые `MOLECULER_NATS_URL` и `MOLECULER_NAMESPACE` в их окружении. Если задаёте `MOLECULER_NODE_ID` вручную, используйте отдельное значение для каждого узла.

Чтобы включить Telegram-бота, задайте `TELEGRAM_BOT_TOKEN` на одном узле на каждый токен. Укажите в `TELEGRAM_STORE_URL` публичный HTTPS-адрес каталога (`/`), который бот предложит открыть по команде `/start` в личном чате. Чтобы включить команду `/status`, укажите Telegram ID оператора в `TELEGRAM_STATUS_USER_ID`. Команда доступна этому оператору в личном чате с ботом.

`pnpm check` запускает проверки, а `pnpm build` — проверки и сборку. Для запуска обоих контейнеров выполните `docker compose -f deploy/docker-compose.dev.yaml up --build` и откройте [страницу статуса](http://127.0.0.1:8081/status).
