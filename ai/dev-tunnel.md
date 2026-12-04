# Dev-туннель Iskra

У каждого разработчика должен быть настроен свой Cloudflare Tunnel. Держать коннектор запущенным постоянно не нужно. Запускайте его, когда нужен публичный HTTPS для проверки Store или Telegram Mini App.

| Разработчик      | Публичный адрес                      | Service URL в Cloudflare |
| ---------------- | ------------------------------------ | ------------------------ |
| nosqd            | `https://iskra-dev-nosqd.nosqd.dev`  | `http://127.0.0.1:8081`  |
| Ivanpl761        | `https://iskra-dev-ivanpl.nosqd.dev` | `http://127.0.0.1:8081`  |
| andreichernov201 | `https://iskra-dev-andrei.nosqd.dev` | `http://127.0.0.1:8081`  |

Для нового разработчика используйте адрес `iskra-dev-<devname>.nosqd.dev`. Чтобы определить назначенный адрес, сначала сверьте имя из `git config user.name` с таблицей. Если соответствие неясно, спросите разработчика, какой hostname ему выдали.

## Подключение

1. Владелец зоны `nosqd.dev` создаёт отдельный туннель и маршрут **Published application** для каждого разработчика. Маршрут отправляет запросы в `http://127.0.0.1:8081` и создаёт DNS-запись. Владелец передаёт разработчику его URL и токен его туннеля приватно.
2. Установите [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) на хосте, где работает Docker Compose. Передайте полученный токен в переменной окружения `TUNNEL_TOKEN` текущего терминала и выполните `cloudflared tunnel run`. Храните токен вне репозитория.
3. В корневом `.env` задайте `APP_URL=https://iskra-dev-<devname>.nosqd.dev` со своим hostname. Compose передаёт его в API. Этот origin добавляется к `CORS_ORIGINS`, а бот по умолчанию использует URL в кнопке каталога. Если остался `TELEGRAM_STORE_URL` от старого стенда, очистите его или обновите: он переопределяет ссылку кнопки.
4. Для Mini App задайте `TELEGRAM_BOT_TOKEN` своего тестового бота. Для каждого токена запускайте один процесс бота. Для публичного dev-стенда используйте тестовые данные.
5. Из корня репозитория выполните `docker compose --env-file .env -f deploy/docker-compose.dev.yaml up -d --build`. Nginx слушает на `127.0.0.1:8081`, отдаёт Store и проксирует `/api` внутри Compose. API и NATS не публикуются, MongoDB слушает только на loopback.

## Проверка с телефона

- Откройте `APP_URL` в браузере телефона и убедитесь, что виден Store.
- Проверьте `APP_URL/api/health`. Ответ должен быть JSON от API.
- В Telegram отправьте тестовому боту `/start` и нажмите **Открыть магазин**. Проверьте, что Store открылся в Mini App по тому же HTTPS-адресу.

Если Cloudflare отвечает 502, проверьте `http://127.0.0.1:8081/api/health` на хосте, где запущен коннектор. Если локальный API доступен, сверьте Service URL в маршруте Cloudflare.
