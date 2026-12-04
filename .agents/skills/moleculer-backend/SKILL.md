---
name: moleculer-backend
description: Implement and review Moleculer actions, the REST gateway, env, JWT authorization, Typegoose persistence, and Telegram bot services.
---

# Moleculer backend

- Author strict TypeScript service definitions with `satisfies ServiceSchema` and typed `Context<Params, Meta>`. Declare action parameters with `params: zodParams(schema)`. The broker validates input and passes the parsed value to the handler through `ctx.params`. Parse outputs with Zod. Put shared request, response, and DTO contracts in `packages/shared`.
- Use explicit types in Typegoose `@prop()` fields and map results into DTOs at the service boundary. Convert dates and identifiers deliberately. Keep raw Mongoose documents and `ObjectId` values inside the service.
- Read runtime environment variables exclusively through the envalid module at `packages/api/src/env.ts`.
- Throw `MoleculerClientError` with explicit status and type for client errors. Keep the gateway's JSON response shape `{ error: { code, message, details? } }` and keep stack traces and sensitive server details out of responses.
- Keep HTTP authentication and authorization in the gateway hooks. Enforce required roles and permissions in each protected action so broker calls receive the same checks.
- Run grammY as its own service. Use `broker.call` for domain operations and tie polling to service startup and shutdown.
