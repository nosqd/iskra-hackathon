# Iskra

Iskra — модульная система для малого производства и торговли. Покупатель оформляет заказ через веб-витрину или Telegram Mini App. Сотрудники ведут заказы в Кабинете, проверяют остатки и запускают производство при дефиците. Компания может начать с ручного приёма заявок и подключить витрину, склад и производство по мере необходимости.

## Демо

Заполните каталог через Кабинет. Затем оформите заказ на витрине и проведите его до выдачи. Если включены склад и производство, заказ с дефицитом покажет, как создаётся производственная задача и как меняется статус заказа для покупателя.

## Развёртывание

### Подготовить VPS

Для новой установки нужны Docker с Compose v2, Nginx, Certbot с плагином Nginx, Bash, OpenSSL и `flock`. Направьте домен приложения и S3-поддомен на VPS и откройте входящие порты 80 и 443 для Nginx. В примерах используются `iskra.example.com` и `s3.iskra.example.com`. Подставьте свои домены во все команды и конфиги.

Скопируйте содержимое [`deploy/prod/`](deploy/prod/) на VPS, например в `/opt/iskra`. Положите действующую лицензию MinIO AIStor рядом с `docker-compose.yaml` под именем `minio.license`. [Документация по лицензии](https://docs.min.io/aistor/operations/licenses/)

### Запустить контейнеры

Выполните эти команды из каталога комплекта.

```bash
./generate-env.sh iskra.example.com s3.iskra.example.com
./minio-deploy.sh
docker compose pull
docker compose up -d --wait
```

Первый скрипт создаёт `.env` с ключами и сохраняет уже заданные значения при повторном запуске. Второй создаёт приватный бакет `product-images` и проверяет запись, чтение и удаление объектов от имени API. MongoDB и MinIO используют постоянные тома. Сохраните резервные копии обоих томов и `.env`.

### Настроить Nginx и HTTPS

Замените `server_name` в `iskra.conf` и `s3.iskra.conf` на свои домены. После этого установите оба конфига и выпустите сертификат. [Документация Certbot](https://eff-certbot.readthedocs.io/en/stable/using.html#nginx)

```bash
sudo install -m 0644 iskra.conf s3.iskra.conf /etc/nginx/conf.d/
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx --redirect -d iskra.example.com -d s3.iskra.example.com
curl -fsS https://iskra.example.com/api/health
```

Приложение доступно через Nginx на основном домене, а браузер отправляет фото товаров на S3-поддомен по подписанной форме. Внутренние порты приложения и MinIO привязаны к loopback. Если меняете `S3_BUCKET` в `.env`, обновите путь в S3-конфиге Nginx.

### Создать администратора

Откройте `https://iskra.example.com/setup`. Введите `ISKRA_SETUP_SECRET` из серверного `.env`, задайте название установки, выберите модули и создайте первого администратора. Если планируете включить Telegram, задайте `TELEGRAM_BOT_TOKEN` в `.env` до запуска контейнеров.

Первого администратора также можно создать из Bash. Этот способ оставляет текущий набор модулей и закрывает браузерный мастер.

```bash
read -rsp 'Пароль администратора (минимум 15 символов): ' iskra_admin_password
printf '\n'
printf '%s\n' "$iskra_admin_password" |
  docker compose exec -T api node dist/provision-account.js --create-admin admin
unset iskra_admin_password
```

Для входа в Кабинет откройте `https://iskra.example.com/workspace/login`.
