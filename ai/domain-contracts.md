# Iskra Flow MVP domain contracts (A01)

Status: proposed implementation contract for review in issue #1. The shared package is the
source of truth for wire DTOs and Zod validation. This change does not add working endpoints,
MongoDB domain collections, authentication issuance, or business services. Existing health and
session contracts remain compatible until A03 implements employee authentication.

## Conventions and ownership

- All entity IDs are lowercase 24-character MongoDB ObjectId strings at the wire boundary.
  Convert ObjectId and Date to strings in the owning service.
- Timestamps use UTC ISO 8601 strings. A nullable timestamp means not agreed or not set.
- Currency is RUB, amounts are integer kopecks, quantities are positive safe integers,
  stock/reserved/shortage are nonnegative safe integers. Reject overflow before persistence.
- A product is PRODUCT (stocked) or SERVICE (not stocked). The MVP checks physical product
  availability only; scheduling staff, equipment, and service capacity is out of scope.
  Do not represent service capacity as verified stock.
- Catalog owns Product and public projections; orders owns Customer, Order and OrderEvent;
  inventory owns InventoryItem and Reservation; production owns ProductionTask;
  telegram owns Notification and customer session. Analytics reads projections/aggregates.
- Orders retain product name, SKU, type and unit price snapshots; never trust submitted
  prices, status, source, role or customer identity. Source is assigned by the authenticated
  server context (WEB guest, TELEGRAM verified customer, CRM authorized employee).
- One shared contract owner reviews breaking changes before parallel PRs are merged.
  Import from @project/shared, not another app's source tree.
- Initialize explicitly declared unique indexes (the current database service disables
  autoIndex). Required: SKU, order number, inventory productId, active reservation identity,
  operation/idempotency scope, production task identity, notification event/customer/channel.

## Order lifecycle

| From                  | Allowed transitions                         |
| --------------------- | ------------------------------------------- |
| NEW                   | CONFIRMED, CANCELLED                        |
| CONFIRMED             | IN_PRODUCTION, READY, CANCELLED             |
| IN_PRODUCTION         | READY, CANCELLED                            |
| READY                 | COMPLETED, CANCELLED (only before handover) |
| COMPLETED / CANCELLED | None                                        |

Use canTransitionOrderStatus and validate additional business preconditions in actions.
Self-transitions are not new mutations; return the persisted result on a recognized retry.
New orders start at version 0. Every mutation compares expected version and increments it.
Desired date and confirmed date are independent. Confirm requires an agreed date for
production. The shortage quantity is an item-level snapshot, not an order status:
a NEW order has a provisional snapshot (or zero until checked); recheck in the confirmation
transaction. Once confirmed it represents the outstanding unmet quantity. READY requires
all physical goods reserved and no shortage; SERVICE-only readiness is manual agreement,
not verification of staffing. For in-stock orders confirm and ready may be recorded in
one transaction with separate audit entries. COMPLETED consumes reserved goods once.
CANCELLED releases active reserves once; cancel unstarted tasks, and do not silently
discard completed production (already manufactured stock remains on hand). Reject
cancellation of a running task in MVP until staff resolves it. Confirmed edits that
affect resources require cancellation/reconfirmation under an explicit workflow, not
unrestricted PATCH. No negative stock or over-reservation.

## REST aliases to implement in subsequent issues

Paths below are proposed aliases, not existing routes. All request/response bodies are
validated using the named shared schemas. Path IDs use idParamsSchema; tracking uses
trackingParamsSchema. For path+body actions combine validated path params with body
after preventing a body from overriding the path ID. GET requests have no JSON body.

| Method and path                   | Request body / query             | Success DTO                                          | Access                                     |
| --------------------------------- | -------------------------------- | ---------------------------------------------------- | ------------------------------------------ |
| GET /api/catalog                  | catalogListRequestSchema (empty) | catalogListResponseSchema                            | public                                     |
| GET /api/catalog/:id              | none                             | catalogReadResponseSchema                            | public                                     |
| POST /api/orders                  | createOrderRequestSchema         | createOrderResponseSchema                            | guest, verified customer, or orders:create |
| GET /api/orders                   | orderListRequestSchema (empty)   | orderListResponseSchema                              | orders:read                                |
| GET /api/orders/:id               | none                             | orderReadResponseSchema                              | orders:read                                |
| GET /api/tracking/:token          | none                             | trackingOrderSchema                                  | bearer-by-possession token                 |
| PATCH /api/orders/:id             | updateOrderRequestSchema         | orderSchema                                          | orders:manage                              |
| POST /api/orders/:id/confirm      | versionRequestSchema             | orderSchema                                          | orders:manage                              |
| POST /api/orders/:id/cancel       | versionRequestSchema             | orderSchema                                          | orders:manage                              |
| POST /api/orders/:id/complete     | versionRequestSchema             | orderSchema                                          | orders:manage                              |
| GET /api/orders/:id/history       | none                             | orderHistoryResponseSchema                           | orders:read                                |
| GET /api/inventory                | none                             | inventoryListResponseSchema                          | inventory:read                             |
| POST /api/inventory/check         | inventoryCheckRequestSchema      | inventoryCheckResponseSchema                         | inventory:read                             |
| GET /api/production               | none                             | productionListResponseSchema                         | production:read                            |
| POST /api/production/:id/complete | versionRequestSchema             | productionTaskSchema                                 | production:manage                          |
| GET /api/analytics/overview       | none                             | analyticsOverviewSchema                              | analytics:read                             |
| POST /api/auth/telegram           | telegramAuthRequestSchema        | telegramAuthResponseSchema                           | public; verified initData                  |
| GET /api/session                  | existing empty params            | sessionSchema today; employeeSessionSchema after A03 | session:read                               |
| GET /api/health                   | existing empty params            | healthSchema                                         | existing                                   |

P1 catalog writes and filters are deliberately left to B05/C05/E05; version and audit
contracts must not be bypassed to implement them.

### Errors and idempotency

Keep apiErrorSchema and its extensible string code; domainErrorCodeSchema enumerates
the known MVP codes, not a breaking restriction on legacy errors. Return 400 malformed
requests, 422 invalid schema/business inputs, 401 missing/invalid identity, 403 forbidden,
404 missing resource, 409 VERSION_CONFLICT / INVALID_TRANSITION / INSUFFICIENT_STOCK /
IDEMPOTENCY_CONFLICT / CONFLICT, 429 rate limited, 500 generic INTERNAL_ERROR.
INSUFFICIENT_STOCK applies when no shortage plan is accepted, not to an ordinary preview.
Do not expose sensitive details.

All state-changing order/production HTTP operations require an Idempotency-Key UUID
header (idempotencyKeySchema). Persist operation scope + key + normalized request hash
and result reference under a unique index. Same scope/key/payload returns the original
result; different payload returns 409. Scope includes verified actor where present;
guest checkout keys must be unguessable and not usable to read arbitrary orders.
For tracking use a 256-bit opaque lowercase hex token, not the visible order number.
Generate with a cryptographic RNG; store its digest, never plaintext in general
order records. To return the same token for a legitimate retry, store the response
encrypted in the restricted idempotency record, or use a server-secret HMAC-derived
token and document its key lifecycle. Rate limit tracking, suppress token logging,
set no-store and return the strict public projection (no contacts, customer ID,
assignee, internal stock, or audit). Verify guest replay and token access in B02.

## Access

employeeRolePermissions is the agreed role matrix for A03; it does not change the
current viewer/admin gateway or account schema. A03 must update the account model,
JWT/session mapping, route guards and protected actions together. Permissions are
derived server-side, never accepted from a request. Operations can read relevant
orders but cannot change commercial terms. Leader can read operational and
analytics data. Viewer remains session-only. Admin has all declared permissions.

Telegram initData must be validated on the server for signature and freshness.
Use a distinct customer credential audience/type; it cannot grant employee rights.
The customer token identifies the verified Telegram user and customer record.
A missing/invalid customer credential is not accepted as a verified Telegram identity.

## Atomicity and events

Decision: use a MongoDB replica set and multi-document transactions for MVP.
The existing Compose is standalone; D02 must configure a development single-node
replica set and ensure readiness/primary election before enabling writes.
Deployment must supply a transaction-capable MongoDB URI. Do not silently downgrade
to standalone. The single-node set is for development, not high availability.

- Confirmation transaction: compare order version, check current stock, conditionally
  update inventory, persist reservation(s), create missing production tasks if the
  agreed date allows, update order/version and append audit/event records.
- Completion transaction: compare task version/status, increase onHand and reserve
  the required units for the same order, update shortage and order readiness,
  append audit/event records. Cancellation and handover also update affected
  reservations, inventory and order together.
- Pass the same MongoDB session through persistence operations in a single transaction
  owner; do not assume a broker call transports a usable session to a remote node.
  For MVP keep these writes local to the same API process; coordinate the domain
  actions through a local unit of work. Do not split this transaction across NATS.
- Use conditional updates and indexes, retry transient transaction conflicts, and
  verify operation idempotency on retry. Do not rely on an earlier availability check.
- Publish domain events only after commit. Persist a durable notification intent
  or outbox record in the transaction for order.ready; delivery may fail without
  rolling back the order. Event consumers deduplicate by eventId. Telegram external
  delivery is not guaranteed exactly-once; record attempts and handle ambiguous
  network results explicitly.
- domainEventSchema contains IDs, version and minimal payload, not PII. OrderEvent
  is the persistent audit DTO; keep actor, operation ID and changed field names,
  not secrets or raw request content.

The physical replica-set setup, runtime persistence/actions and integration tests
belong to subsequent issues (B01, B02, D01–D04, F03/F04). Issue A01 provides schemas,
pure status validation and fixture tests only. No AI, telephony or new dependencies.
