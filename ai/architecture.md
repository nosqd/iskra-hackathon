# Architecture

The pnpm workspace has three packages. `apps/api` owns the Moleculer broker, REST gateway, MongoDB models, authentication, and Telegram integration. `apps/web` is a client-rendered Vite app. `packages/shared` publishes Zod contracts and inferred types for both applications.

## Runtime boundaries

The gateway exposes explicit REST aliases under `/api`. Valid requests and their responses use shared contracts. Public errors have the shape `{ error: { code, message, details? } }` with a stable string code. Unknown server failures use a generic message.

JWTs use HS256 with an explicit issuer, audience, subject, and expiry. A trusted issuer supplies tokens. The gateway loads the principal and role from MongoDB using the verified subject. Protected actions enforce roles and permissions from broker metadata. The scaffold includes a protected session endpoint to exercise that boundary.

The initial UI renders service health. The route owns its URL filter and prefetches Query data. Ant Design owns presentation. Tailwind supplies layout and Zustand stores theme preference. English is the initial Paraglide locale.

The grammY service polls only when configured. Its status command calls a broker action. Run one polling replica for each bot token. The optional AI SDK service is reserved for a future dashboard feature with a defined output contract.

## Deployment

Deployment files are in `deploy/`. The backend image runs the compiled Node application as an unprivileged user. The frontend image serves the Vite build from Nginx with SPA fallback, gzip, and immutable caching for fingerprinted assets. Nginx forwards `/api/` to the Compose backend by service name, and Vite proxies it to the local API in development. Keep the API private when setting `TRUST_PROXY=true`. Nginx overwrites the forwarded IP header before the gateway uses it for rate limits.

Compose binds development services to loopback. Its MongoDB service is intended for local development. Set a production MongoDB URI, a strong JWT secret, and the trusted issuer, audience, and CORS origins when deploying.
