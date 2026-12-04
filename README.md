# iskra

Requires Node.js 24, pnpm 11.25.0, and Docker Compose.

```sh
pnpm install --frozen-lockfile
pnpm hooks:install
cp .env.example .env
openssl rand -hex 32
```

Set `JWT_SECRET` in `.env` to the generated value. Run MongoDB and the development servers.

```sh
docker compose -f deploy/docker-compose.dev.yaml up -d mongo
pnpm dev
```

Open [the dashboard](http://127.0.0.1:5173). `GET /api/health` is public. `GET /api/session` requires a bearer token from the configured issuer and an account in MongoDB with a matching `subject` and a `viewer` or `admin` role. Set `TELEGRAM_BOT_TOKEN` to enable the bot.

Run `pnpm check` to verify the workspace or `pnpm build` to verify and build it. To run both images locally, use `docker compose -f deploy/docker-compose.dev.yaml up --build` and open [the container dashboard](http://127.0.0.1:8081).
