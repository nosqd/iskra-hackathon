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

MongoDB в Compose инициализирует односерверный replica set для транзакций заказов. Для локального API используйте URI с `directConnection=true`, как в `.env.example`.

[Статус сервисов](http://127.0.0.1:5173/status) показывает сервисы Moleculer и их экземпляры. Сводка также доступна через `GET /api/health`.

## Локальные демоданные

После установки зависимостей и настройки `.env` задайте в окружении `DEMO_EMPLOYEE_PASSWORD` длиной 15–256 символов. Этот пароль используется при создании учётных записей `demo.manager`, `demo.operations` и `demo.admin`. Пароль не храните в репозитории.

Выполните команды из корня репозитория. Seed заполняет локальную MongoDB из `MONGODB_URI` в `.env`. Команда `pnpm dev` поднимает API и веб-приложение. Если они уже запущены, достаточно первых двух команд.

```sh
docker compose -f deploy/docker-compose.dev.yaml up -d --wait mongo
pnpm --filter @iskra/api seed:demo
pnpm dev
```

Откройте [локальный каталог](http://127.0.0.1:5173/). Для сценария заказа на 50 единиц выберите «Стул Искра» (SKU `DEMO-CHAIR`). В исходных демоданных на складе 100 единиц, из них 60 зарезервированы и 40 доступны. Для заказа на 50 единиц не хватает 10.

Для обычного повторного запуска снова выполните `pnpm --filter @iskra/api seed:demo` с заданным паролем. Seed добавит отсутствующие записи и сохранит текущие данные, в том числе остатки и пароли существующих демоучёток.

Чтобы вернуть исходные условия сценария, выполните `pnpm --filter @iskra/api seed:demo --reset` с заданным паролем. Режим доступен только в development и перезаписывает поля демозаписей, включая остатки, активный резерв, состояние демозаказа, роли и пароли демосотрудников. Используйте его, когда готовы потерять изменения в этих данных.

## Вход сотрудников

Откройте [Workspace](http://127.0.0.1:5173/workspace) и войдите под учётной записью сотрудника. Доступные разделы определяются ролью сотрудника.

Чтобы создать сотрудника или заменить его роль и пароль, задайте `EMPLOYEE_SUBJECT`, `EMPLOYEE_ROLE` и `EMPLOYEE_PASSWORD` в окружении команды и запустите `pnpm --filter @iskra/api account:upsert`. В собранном API доступна команда `node dist/provision-account.js`. Пароль длиной от 15 до 256 символов передавайте через защищённое окружение, вне файлов репозитория. Доступны роли `viewer`, `manager`, `operations`, `leader` и `admin`.

Отправьте `subject` и `password` в JSON на `POST /api/session/login`. Ответ содержит `accessToken`, `expiresAt` и `session`. Токен действует 30 минут. Передавайте его как `Authorization: Bearer <accessToken>` для `GET /api/session` и других защищённых запросов. Выпущенный настроенным издателем JWT также принимается при наличии сотрудника с тем же `subject` в MongoDB.

Для нескольких узлов укажите одинаковые `MOLECULER_NATS_URL` и `MOLECULER_NAMESPACE` в их окружении. Если задаёте `MOLECULER_NODE_ID` вручную, используйте отдельное значение для каждого узла.

Чтобы включить Telegram-бота, задайте `TELEGRAM_BOT_TOKEN` на одном узле на каждый токен. Укажите в `APP_URL` публичный HTTPS-адрес Iskra. По команде `/start` в личном чате бот предложит открыть каталог. `TELEGRAM_STORE_URL` можно задать отдельно, если для бота нужен другой адрес каталога. Чтобы включить команду `/status`, укажите Telegram ID оператора в `TELEGRAM_STATUS_USER_ID`. Команда доступна этому оператору в личном чате с ботом.

Покупатель открывает каталог кнопкой из `/start`. В «Моих заказах» видны его заказы из Mini App. Когда заказ готов, бот отправляет сообщение со ссылкой на этот экран. Если пользователь запретил сообщения бота, готовый заказ всё равно виден в Mini App. В браузере гостевой заказ отслеживается по ссылке, полученной после оформления.

`pnpm check` запускает проверки, а `pnpm build` — проверки и сборку. Для запуска обоих контейнеров выполните `docker compose --env-file .env -f deploy/docker-compose.dev.yaml up --build` и откройте [страницу статуса](http://127.0.0.1:8081/status).

## Фото товаров

Раздел «Каталог» в Workspace доступен с правом `catalog:manage`. Создайте позицию и откройте «Фото», чтобы загрузить до восьми JPEG, PNG или WebP по 4 МиБ каждое. Тип позиции задаётся при создании. Снятая с витрины позиция остаётся в Workspace, а оформленные заказы сохраняют свои цены.

### MinIO в разработке

В `.env` задайте отдельные пары `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` для инициализации и `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` для API. Для каждого пароля можно использовать отдельный результат `openssl rand -hex 32`. Для API, запущенного на хосте, оставьте `S3_ENDPOINT=http://127.0.0.1:9000` и `S3_BUCKET=product-images`.

```sh
docker compose --env-file .env \
  -f deploy/docker-compose.dev.yaml \
  -f deploy/docker-compose.images.yaml \
  -f deploy/docker-compose.images.dev.yaml \
  up -d --build minio minio-init
```

Дождитесь успешного завершения `minio-init`. Он создаёт приватный бакет и даёт учётной записи API доступ к объектам товаров. Данные хранятся в томе `minio-data`, порт S3 доступен только на loopback. Для запуска также контейнеров API и веб-приложения уберите `minio minio-init` из команды.

### Подключение на сервере

Для развёртывания MinIO во внутренней сети текущего Compose скопируйте `docker-compose.images.yaml`, `docker-compose.images.prod.yaml`, `minio.Dockerfile` и `minio-init.sh` рядом с основным Compose-файлом в `/opt/iskra`. Положите туда же `minio.license` и задайте `MINIO_SERVER_IMAGE` с фиксированным тегом или digest поддерживаемого [MinIO AIStor](https://docs.min.io/aistor/installation/container/install/). Сборка MinIO Community Edition предназначена для локальной разработки на loopback. У этой версии есть [неисправленные уязвимости](https://github.com/minio/minio/security/advisories).

В серверный `.env` добавьте отдельные пары `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` и `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY`. Оверлей передаст API адрес `http://minio:9000` и имя бакета. Используйте те же три Compose-файла и для последующих обновлений.

В HTTPS-блоке внешнего nginx добавьте отдельный лимит для загрузки перед общим `location /`. Внутренний nginx включает тот же лимит в новом frontend-образе.

```nginx
location ~ "^/api/workspace/catalog/[0-9a-f]{24}/images$" {
    client_max_body_size 6m;
    proxy_pass http://127.0.0.1:8290;
}
```

```sh
sudo nginx -t && sudo nginx -s reload
cd /opt/iskra
docker compose -f docker-compose.yaml -f docker-compose.images.yaml \
  -f docker-compose.images.prod.yaml config -q
docker compose -f docker-compose.yaml -f docker-compose.images.yaml \
  -f docker-compose.images.prod.yaml up -d --build minio minio-init
docker compose -f docker-compose.yaml -f docker-compose.images.yaml \
  -f docker-compose.images.prod.yaml pull api web
docker compose -f docker-compose.yaml -f docker-compose.images.yaml \
  -f docker-compose.images.prod.yaml up -d api web
```

Для уже работающей инсталляции MinIO создайте приватный бакет и учётную запись с доступом GetObject, PutObject и DeleteObject к префиксу `products/`, затем передайте API четыре переменные `S3_*` в основном Compose-файле. Фотографии выдаются через существующий HTTPS-домен приложения. Для восстановления каталога сохраняйте и MongoDB, и содержимое бакета.
