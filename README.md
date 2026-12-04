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

[Статус сервисов](http://127.0.0.1:5173/status) показывает сервисы Moleculer и их экземпляры. Сводка также доступна через `GET /api/health`.

## Вход сотрудников

Чтобы создать сотрудника или заменить его роль и пароль, задайте `EMPLOYEE_SUBJECT`, `EMPLOYEE_ROLE` и `EMPLOYEE_PASSWORD` в окружении команды и запустите `pnpm --filter @project/api account:upsert`. В собранном API доступна команда `node dist/provision-account.js`. Пароль длиной от 15 до 256 символов передавайте через защищённое окружение, вне файлов репозитория. Доступны роли `viewer`, `manager`, `operations`, `leader` и `admin`.

Отправьте `subject` и `password` в JSON на `POST /api/session/login`. Ответ содержит `accessToken`, `expiresAt` и `session`. Токен действует 30 минут. Передавайте его как `Authorization: Bearer <accessToken>` для `GET /api/session` и других защищённых запросов. Выпущенный настроенным издателем JWT также принимается при наличии сотрудника с тем же `subject` в MongoDB.

Для нескольких узлов укажите одинаковые `MOLECULER_NATS_URL` и `MOLECULER_NAMESPACE` в их окружении. Если задаёте `MOLECULER_NODE_ID` вручную, используйте отдельное значение для каждого узла. Задайте `TELEGRAM_BOT_TOKEN` на одном узле, чтобы включить Telegram-бота.

`pnpm check` запускает проверки, а `pnpm build` — проверки и сборку. Для запуска обоих контейнеров выполните `docker compose -f deploy/docker-compose.dev.yaml up --build` и откройте [страницу статуса](http://127.0.0.1:8081/status).
