# Architecture

The pnpm workspace has three packages. `packages/api` owns the Moleculer broker, REST gateway, MongoDB models, authentication, and Telegram integration. `packages/web` is a client-rendered Vite app. `packages/shared` publishes Zod contracts and inferred types for both applications.

## Runtime boundaries

Each Moleculer service is registered from `packages/api/src/services/<name>/index.ts`. Put owned actions in `services/<name>/actions/<action>.ts`. Lifecycle-only services need no action modules. The gateway exposes explicit REST aliases under `/api`. Valid requests and their responses use shared contracts. Public errors have the shape `{ error: { code, message, details? } }` with a stable string code. Unknown server failures use a generic message.

Project actions declare input schemas with `params: zodParams(schema)`. The broker validates each call and passes parsed data to the action in `ctx.params`. An invalid input produces a 422 `VALIDATION_ERROR`. Framework actions from Moleculer and moleculer-web use their bundled validation rules.

Employee login verifies a salted scrypt password hash in MongoDB and issues a 30-minute HS256 JWT. The login route limits attempts per IP and the API process bounds concurrent password verifications. The same verifier accepts tokens signed by the configured trusted issuer. Tokens require an issuer, audience, subject, and expiry. The gateway loads the current role from MongoDB on each authenticated HTTP request and checks the permission declared on the matched alias. Protected actions use the same role matrix and verify the permission in broker metadata. Provisioning writes only the password hash to MongoDB.

The `/status` route owns its URL filter, prefetches Query data, and refreshes the snapshot while visible. Ant Design owns presentation. Tailwind supplies layout and Zustand stores theme preference. Russian is the default Paraglide locale.

`GET /api/health` reads the local broker's node registry with advertised services. It groups known instances by versioned service name, reports one status per node, and marks a service partially available when some instances are unavailable. Registry availability reflects discovery and heartbeat state. Instances lost unexpectedly remain visible while Moleculer retains their last advertisement. A graceful scale-down withdraws the stopped instances from the registry. Database instances also report their Mongoose connection state through a bounded, node-targeted readiness action. Only the public status fields leave the gateway. The response retains the original API and database summary in `components`.

A broker runs independently by default. Brokers sharing a NATS URL and namespace discover each other when `MOLECULER_NATS_URL` is set. Place the transporter behind a private, authenticated network boundary. A broker generates a unique node ID on startup unless an ID is supplied.

The grammY service polls only when configured. Its status command calls a broker action. Run one polling replica for each bot token. The optional AI SDK service is reserved for a future dashboard feature with a defined output contract.

## Deployment

Deployment files are in `deploy/`. The backend image runs the compiled Node application as an unprivileged user. The frontend image serves the Vite build from Nginx with SPA fallback, gzip, and immutable caching for fingerprinted assets. Nginx forwards `/api/` to the Compose backend by service name, and Vite proxies it to the local API in development. Keep the API private when setting `TRUST_PROXY=true`. Nginx overwrites the forwarded IP header before the gateway uses it for rate limits.

Compose binds development services to loopback. Its MongoDB service starts a single-node replica set for local transactions and is intended for local development. Set a production replica-set MongoDB URI, a strong JWT secret, and the trusted issuer, audience, and CORS origins when deploying.

## MVP domain contracts

See [the A01 domain contract](domain-contracts.md) for wire DTOs, planned REST aliases,
roles, order transitions, and the decision to use MongoDB replica-set transactions.
The gateway keeps explicit aliases for these actions. An alias returns HTTP 503 when its
action is unavailable. The gateway passes the validated `Idempotency-Key` as
`ctx.meta.idempotencyKey` for order and production mutations. Domain actions own
idempotency storage and replay. The shared employee role matrix defines business permissions.

The inventory service provides stock list and shortage preview actions under
`inventory:read`. Only physical products have stock. A known physical product without a
stock record has zero availability, an unknown ID returns 404, and a service returns 422.
The workspace combines the stock list with active physical catalog items to show zero balances.

Warehouse receipts require `inventory:manage` (administrators and operations staff). A
receipt adds to on-hand stock, preserves reservations, and stores the employee, quantity,
timestamp and resulting balance in `inventoryreceipts` in the same transaction. The unique
employee/key pair replays the original balance for an identical request.

The preview does not reserve stock or write to MongoDB. Order/production mutations must
recheck stock and update inventory and reservations conditionally in the same local,
replica-set transaction; a previous preview is not a guarantee of allocation.

Order creation persists the customer, order, audit entry, and idempotency record in one
MongoDB replica-set transaction, then emits `order.created` after commit. Its tracking
token is random and only its SHA-256 digest is stored with the order. The response is
encrypted in the idempotency record using a key derived from `JWT_SECRET`, so a retry
can return the original token. Keep this secret stable while replay records remain;
rotation makes old replay responses unreadable, although issued tracking tokens remain
valid. Public tracking has a separate IP rate limit and returns no contact details.

New guest checkout keys must be random UUIDv4 values. Creation hashes the parsed request
with canonical item ordering and UTC milliseconds; exact retries of prior records also
accept their original hash. Audit operation IDs are generated independently of checkout
keys, and the domain event is emitted without inherited request metadata. The restricted
idempotency model does not select its key by default. The nginx API and SPA tracking routes
do not log tracking URLs and apply no-referrer. The Store app applies no-referrer across
client-side navigation; external proxies must also redact tracking URLs.

Order mutations run through a local transaction. CRM edits apply to new orders and
reprice changed line items from the catalog. Confirmation allocates physical stock
and records both confirmation and the resulting status in the audit. Shortages create
tasks linked to the order. Completing a task adds the produced units to on-hand stock
and to that order's reserve. Cancellation releases the reserve, cancels pending tasks
and preserves manufactured stock. Handover consumes the reserve. Order and task
versions are compared inside the transaction, and replays return the original
encrypted response. Readiness writes a notification record keyed by event ID in the same transaction.
The Telegram worker wakes on `order.ready` and scans MongoDB on startup and at
intervals. It claims each pending record atomically and sends only to the Telegram
identity linked to an eligible order. The record stores the delivery status,
recipient, attempt count, and a failure code when available. Telegram rate limits explicitly reject delivery. Those responses schedule a retry with
exponential backoff and respect Telegram's retry delay. A delivery gets up to five
attempts. Interrupted sends, connection failures and server errors are recorded as
unknown without automatic redelivery. An event identifies one delivery, and the worker
pins the recipient on the first attempt. A node with no bot token leaves records pending
for a configured worker.

Telegram Mini App login accepts signed init data for up to one hour, with 30 seconds
of future clock tolerance. It upserts a profile by the verified Telegram user ID.
The eight-hour customer session has a separate signing key, audience, and token
type. Guest checkout remains available and retains opaque tracking links.
Telegram checkout attaches orders to the authenticated customer. The customer
orders endpoint returns the latest 50 Telegram orders for that customer.

## Installation modules

`GET /api/installation` returns the enabled modules without deployment secrets. Workspace,
accounts, orders, audit, and the internal catalog are required. The API validates the module list
and dependencies before serving requests. A blank `ISKRA_MODULES` uses the last successful profile
from MongoDB. For a database without a profile, it starts with the store, stock, production, sales,
and oversight enabled. Telegram defaults to enabled when a bot token is set. A NATS installation
shares its profile across nodes. To enable Telegram there, set the modules explicitly on all
replicas and configure the bot token on one node.

Set `ISKRA_MODULES` to an explicit comma-separated list to change profiles. Stop all API replicas
that use the database, apply the same value to each replica, then start them. MongoDB remains
running. The API rejects invalid dependencies and refuses to disable inventory with active
reservations, production with active tasks or orders, and Telegram notifications with active
deliveries. Complete or cancel affected work on the original profile before switching.
Use the same procedure to enable modules again.

- Full profile without Telegram: `workspace,accounts,orders,audit,catalog,sales,storefront,inventory,production,control`.
- Full profile with Telegram: add `telegramMiniApp,telegramNotifications` and configure the bot.
- Sales profile: `workspace,accounts,orders,audit,catalog,sales`. The Store routes return
  not found, and the home page opens Workspace or employee sign-in. Previously issued tracking
  links keep working. Managers can create orders using the authenticated catalog. Confirmation
  stops at `CONFIRMED` with unchecked stock. When stock is enabled again, a manager can check
  availability and continue the order through the usual workflow.

## Employee and customer accounts

Workspace employee management uses the existing role matrix and the `employees:manage`
permission. Employee writes share a MongoDB transaction lock so concurrent role changes and
blocks cannot remove the last active administrator. Password resets and blocks revoke local
sessions. Role checks read the current database role. Account audit records contain actor,
target and changed fields, with no passwords or tokens.

Store accounts use a separate credential collection linked to a Customer record. Local account
identity is a unique username and password. Registration and recovery issue a one-time recovery
code, stored as a hash. Google can create a Store account or be linked explicitly from a signed-in
Store account. Google-only accounts recover through Google. Iskra identifies Google users by the
verified provider subject. Email addresses do not link accounts or import orders.

Google sign-in is disabled by default. To enable it, set `GOOGLE_LOGIN_ENABLED=true` and provide
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI`. Register the exact `/account/google` callback with Google and omit that path from reverse
proxy access logs. The browser flow uses a single-use state, a separate browser proof, PKCE and
a signed ID token with a matching nonce. Local sign-in and guest checkout work without Google.
Telegram Mini App keeps its existing signed identity and associated orders.

Signed-in browser checkout binds new orders to the Store account. A guest order can be attached
once from My Orders using its tracking link and original email address or phone number.
The ownership change is audited. The tracking link remains valid. Customer sessions have their
own audience, signing key and token type and cannot authorize employee actions.

## Workspace views

The application header exposes sales, inventory, production, access, storefront settings
and integrations according to effective installation modules and the current employee's
permissions. Pages within a module share secondary navigation. The internal catalog is
readable by permitted staff in both profiles. Catalog changes require management permissions.
Storefront and Telegram integration screens reflect the effective deployment settings.

Staff can search registered Store accounts with `customers:read` (administrators and managers).
The customer detail includes the latest 50 owned Store orders for staff who also have
`orders:read`. The workspace API projects out credentials and provider IDs. Customer account
blocking, access resets and self-service name and password changes are follow-up work.

Order search filters by source, status, UTC creation date and literal text in order number
or contact fields. The table stores filters and page in the URL. The overview chart
uses stored order counts by source and by UTC day for the last 14 days, including cancelled orders.

## Single-server production kit

Copy [deploy/prod](../deploy/prod/) to the server. Create DNS records for the app and
S3 domains and substitute both names in the supplied Nginx configs. Install the two
configs in `/etc/nginx/conf.d/`, then run `nginx -t`, reload Nginx and use
`certbot --nginx -d iskra.example.com -d s3.iskra.example.com` with the actual domain
names. Complete browser setup over HTTPS. Only Nginx needs public ports. The public S3
vhost accepts upload requests at the bucket path and preserves the Host used for signing.
If you change `S3_BUCKET`, adjust that path in the S3 config as well.

The kit pins MinIO AIStor Server and the AIStor Client. Obtain an appropriate
[AIStor license](https://docs.min.io/aistor/operations/licenses/) and save it as
`minio.license` next to the Compose file, or set `MINIO_LICENSE_FILE` to an existing file.
From the kit directory run:

```sh
./generate-env.sh iskra.example.com s3.iskra.example.com
./minio-deploy.sh
docker compose up -d --wait
```

The env script preserves existing assignments and creates its file with mode 600.
Back up the `.env` and both named volumes. Keep MongoDB credentials and its replica key
stable when reusing the database volume. The storage script provisions a private bucket
and a dedicated user with object permissions under `products/`. If you change the API's
S3 credentials after running the storage script, recreate the API container to load them.

For browser setup, open the app and enter the value of `ISKRA_SETUP_SECRET` from the
server's `.env` in the wizard. Choose a name and modules and create the administrator.
Use a single API node for first-run setup and configure NATS after setup. An
explicit `ISKRA_MODULES` fixes the module selection. Existing installations with
employee accounts keep the setup endpoint closed. Once complete, the setup secret can
be cleared. Configure Telegram in `.env` before setup if you want to enable its modules
in the wizard.

To create an administrator from the Compose host with Bash, use:

```bash
read -rsp 'Admin password (15 characters minimum): ' iskra_admin_password
printf '\n'
printf '%s\n' "$iskra_admin_password" |
  docker compose exec -T api node dist/provision-account.js --create-admin admin
unset iskra_admin_password
```

Sign in at `/workspace/login`. Reusing the login exits with an error and keeps the saved
role and password. Creating the first employee through the CLI closes browser setup and
uses the current module profile.
