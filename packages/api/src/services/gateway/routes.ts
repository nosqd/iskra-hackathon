import type { IncomingMessage, ServerResponse } from "node:http";
import {
  analyticsOverviewSchema,
  catalogListRequestSchema,
  catalogListResponseSchema,
  catalogReadResponseSchema,
  createOrderRequestSchema,
  createOrderResponseSchema,
  customerOrdersSchema,
  customerAccountSchema,
  customerAuthOptionsSchema,
  customerClaimSchema,
  customerGoogleStartSchema,
  customerGoogleFinishSchema,
  customerGoogleRedirectSchema,
  customerLoginSchema,
  customerLoginResponseSchema,
  customerRecoverySchema,
  customerRegisterSchema,
  employeeLoginRequestSchema,
  employeeLoginResponseSchema,
  employeeSessionSchema,
  createEmployeeSchema,
  employeeAuditsSchema,
  employeeUpdateParamsSchema,
  employeesSchema,
  managedEmployeeSchema,
  emptyParamsSchema,
  healthSchema,
  idempotencyKeySchema,
  idParamsSchema,
  inventoryCheckRequestSchema,
  inventoryCheckResponseSchema,
  inventoryListResponseSchema,
  inventoryReceiptSchema,
  inventoryItemSchema,
  managedCustomerListRequestSchema,
  managedCustomerListSchema,
  managedCustomerDetailSchema,
  installationSchema,
  installationStateSchema,
  setupOptionsSchema,
  setupRequestSchema,
  managedCatalogSchema,
  productImageUploadFormSchema,
  productGallerySchema,
  productImagePathSchema,
  productImageUploadSchema,
  productInputSchema,
  productRevisionSchema,
  productSchema,
  productUpdateSchema,
  orderHistoryResponseSchema,
  orderListRequestSchema,
  orderListResponseSchema,
  orderSearchSchema,
  orderSearchPageSchema,
  orderReadResponseSchema,
  orderSchema,
  productionListResponseSchema,
  productionTaskSchema,
  telegramAuthRequestSchema,
  telegramStatusSchema,
  telegramAuthResponseSchema,
  trackingOrderSchema,
  trackingParamsSchema,
  updateOrderRequestSchema,
  versionRequestSchema,
  type BusinessPermission,
  type InstallationModule,
} from "@iskra/shared";
import { Errors, type Context } from "moleculer";
import type { ApiRouteSchema, IncomingRequest } from "moleculer-web";
import { z, type ZodType } from "zod";
import { authenticateBearer, requireAccess, type RequestMeta } from "../../auth.js";
import { authenticateCustomer, requireCustomer } from "../../customer-auth.js";
import { installationState, requireModule } from "../../modules.js";
import { parseRequest } from "../../validation.js";
import { rateLimitKey } from "./rate-limit.js";

interface Endpoint {
  action: string;
  request?: ZodType<Record<string, unknown>>;
  path?: ZodType<Record<string, unknown>>;
  response: ZodType;
  permission?: BusinessPermission;
  allowGuest?: boolean;
  customer?: "required" | "allowed";
  publicModule?: InstallationModule;
  idempotent?: boolean;
  image?: boolean;
  availableDuringSetup?: boolean;
}

async function authorize(
  ctx: Context<unknown, RequestMeta>,
  req: IncomingRequest,
  endpoint: Endpoint,
) {
  if (endpoint.customer && (req.headers.authorization || endpoint.customer === "required")) {
    const session = await authenticateCustomer(req.headers.authorization);
    if (session || endpoint.customer === "required") {
      ctx.meta.customer = requireCustomer(session);
      return;
    }
  }
  const { permission, allowGuest } = endpoint;
  if (!permission || (allowGuest && req.headers.authorization === undefined)) return;

  const user = await authenticateBearer(req.headers.authorization);
  ctx.meta.user = requireAccess(user, permission);
}

function isJson(req: IncomingMessage): boolean {
  return req.headers["content-type"]?.split(";", 1)[0]?.trim().toLowerCase() === "application/json";
}

function bodyParams(req: IncomingRequest, endpoint: Endpoint, body: unknown) {
  if (!isJson(req)) {
    throw new Errors.MoleculerClientError(
      "Unsupported content type",
      415,
      "UNSUPPORTED_MEDIA_TYPE",
    );
  }
  return parseRequest(endpoint.request ?? emptyParamsSchema, body);
}

function requireBearerHeader(
  req: IncomingMessage,
  _res: ServerResponse,
  next: (error?: Error) => void,
): void {
  if (req.method !== "OPTIONS" && !req.headers.authorization) {
    return next(new Errors.MoleculerClientError("Bearer token required", 401, "UNAUTHORIZED"));
  }
  next();
}

function route(name: string, endpoints: Record<string, Endpoint>, writes = false): ApiRouteSchema {
  const actions = new Map(Object.values(endpoints).map((endpoint) => [endpoint.action, endpoint]));
  const protectedRoute = [...actions.values()].every(
    ({ permission, allowGuest }) => permission && !allowGuest,
  );

  function getEndpoint(req: IncomingRequest): Endpoint {
    const endpoint = actions.get(req.$alias.action);
    if (!endpoint) throw new Error("Missing gateway route configuration");
    return endpoint;
  }

  return {
    name,
    path: "/api",
    mappingPolicy: "restrict",
    whitelist: [...actions.keys()],
    aliases: Object.fromEntries(
      Object.entries(endpoints).map(([alias, endpoint]) => [alias, endpoint.action]),
    ),
    mergeParams: false,
    bodyParsers: {
      json: writes && {
        limit: "64kb",
        inflate: false,
        type: (req) => req.method !== "OPTIONS" && isJson(req),
      },
      urlencoded: false,
    },
    use: protectedRoute ? [requireBearerHeader] : [],
    async onBeforeCall(ctx: Context<unknown, RequestMeta>, _route, req) {
      const endpoint = getEndpoint(req);
      if (!endpoint.availableDuringSetup && (await installationState()).setupRequired) {
        throw new Errors.MoleculerClientError(
          "Installation setup required",
          503,
          "SERVICE_UNAVAILABLE",
        );
      }
      if (endpoint.publicModule) requireModule(endpoint.publicModule, "public");
      await authorize(ctx, req, endpoint);

      const { params, query, body }: { params: unknown; query: unknown; body: unknown } =
        req.$params;
      const path = parseRequest(endpoint.path ?? emptyParamsSchema, params);
      const queryParams = parseRequest(
        writes ? emptyParamsSchema : (endpoint.request ?? emptyParamsSchema),
        query,
      );
      const input = writes ? bodyParams(req, endpoint, body) : queryParams;
      req.$params = { ...input, ...path };

      if (endpoint.idempotent) {
        ctx.meta.idempotencyKey = parseRequest(
          idempotencyKeySchema,
          req.headers["idempotency-key"],
        );
      }
    },
    onAfterCall(
      ctx: Context<unknown, RequestMeta & { $responseType?: string }>,
      _route,
      req,
      res,
      data: unknown,
    ) {
      const endpoint = getEndpoint(req);
      const response: unknown = endpoint.response.parse(data);
      if (endpoint.image && typeof response === "string") {
        ctx.meta.$responseType = "image/webp";
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "public, max-age=60");
        return Buffer.from(response, "base64");
      }
      res.setHeader("Cache-Control", "no-store");
      return response;
    },
  };
}

export const routes = [
  route("public-read", {
    "GET installation/storefront": {
      action: "installation.storefront",
      availableDuringSetup: true,
      response: emptyParamsSchema,
    },
    "GET customer/auth/options": {
      action: "customerAccounts.options",
      response: customerAuthOptionsSchema,
      publicModule: "storefront",
    },
    "GET installation": {
      action: "installation.read",
      response: installationSchema,
      availableDuringSetup: true,
    },
    "GET installation/state": {
      action: "installation.state",
      response: installationStateSchema,
      availableDuringSetup: true,
    },
    "GET installation/setup": {
      action: "installation.setupOptions",
      response: setupOptionsSchema,
      availableDuringSetup: true,
    },
    "GET health": { action: "health.read", response: healthSchema, availableDuringSetup: true },
    "GET catalog": {
      action: "catalog.list",
      request: catalogListRequestSchema,
      response: catalogListResponseSchema,
    },
    "GET catalog/:id/images/:imageId": {
      action: "catalog.readImage",
      path: productImagePathSchema,
      response: z.string(),
      image: true,
    },
    "GET catalog/:id": {
      action: "catalog.read",
      path: idParamsSchema,
      response: catalogReadResponseSchema,
    },
  }),
  {
    ...route(
      "installation-setup",
      {
        "POST installation/setup": {
          action: "installation.setup",
          request: setupRequestSchema,
          response: installationStateSchema,
          availableDuringSetup: true,
        },
      },
      true,
    ),
    rateLimit: { window: 60_000, limit: 10, headers: true, key: rateLimitKey },
  },
  {
    ...route("tracking-read", {
      "GET tracking/:token": {
        action: "orders.track",
        availableDuringSetup: true,
        path: trackingParamsSchema,
        response: trackingOrderSchema,
      },
    }),
    rateLimit: { window: 60_000, limit: 30, headers: true, key: rateLimitKey },
  },
  route("customer-read", {
    "GET customer/account": {
      action: "customerAccounts.account",
      customer: "required",
      publicModule: "storefront",
      response: customerAccountSchema,
    },
    "GET customer/orders": {
      action: "orders.customerList",
      publicModule: "storefront",
      customer: "required",
      response: customerOrdersSchema,
    },
  }),
  route("protected-read", {
    "GET workspace/integrations/telegram": {
      action: "telegram.status",
      permission: "integrations:read",
      response: telegramStatusSchema,
    },
    "GET workspace/customers": {
      action: "customerAccounts.manageList",
      permission: "customers:read",
      request: managedCustomerListRequestSchema,
      response: managedCustomerListSchema,
    },
    "GET workspace/customers/:id": {
      action: "customerAccounts.manageRead",
      permission: "customers:read",
      path: idParamsSchema,
      response: managedCustomerDetailSchema,
    },
    "GET workspace/employees": {
      action: "employees.list",
      permission: "employees:manage",
      response: employeesSchema,
    },
    "GET workspace/employees/audit": {
      action: "employees.audit",
      permission: "employees:manage",
      response: employeeAuditsSchema,
    },
    "GET workspace/catalog/products": {
      action: "catalog.workspaceList",
      permission: "catalog:read",
      request: catalogListRequestSchema,
      response: catalogListResponseSchema,
    },
    "GET workspace/catalog/:id/images/:imageId": {
      action: "catalog.workspaceImage",
      permission: "catalog:manage",
      path: productImagePathSchema,
      response: z.string(),
    },
    "GET workspace/catalog": {
      action: "catalog.manageList",
      permission: "catalog:manage",
      response: managedCatalogSchema,
    },
    "GET session": {
      action: "session.read",
      permission: "session:read",
      response: employeeSessionSchema,
    },
    "GET orders": {
      action: "orders.list",
      permission: "orders:read",
      request: orderListRequestSchema,
      response: orderListResponseSchema,
    },
    "GET orders/search": {
      action: "orders.search",
      permission: "orders:read",
      request: orderSearchSchema,
      response: orderSearchPageSchema,
    },
    "GET orders/:id": {
      action: "orders.read",
      permission: "orders:read",
      path: idParamsSchema,
      response: orderReadResponseSchema,
    },
    "GET orders/:id/production": {
      action: "production.listForOrder",
      permission: "orders:read",
      path: idParamsSchema,
      response: productionListResponseSchema,
    },
    "GET orders/:id/history": {
      action: "orders.history",
      permission: "orders:read",
      path: idParamsSchema,
      response: orderHistoryResponseSchema,
    },
    "GET inventory": {
      action: "inventory.list",
      permission: "inventory:read",
      response: inventoryListResponseSchema,
    },
    "GET production": {
      action: "production.list",
      permission: "production:read",
      response: productionListResponseSchema,
    },
    "GET production/:id": {
      action: "production.read",
      path: idParamsSchema,
      permission: "production:read",
      response: productionTaskSchema,
    },
    "GET analytics/overview": {
      action: "analytics.overview",
      permission: "analytics:read",
      response: analyticsOverviewSchema,
    },
  }),
  {
    ...route(
      "employee-login",
      {
        "POST session/login": {
          action: "session.login",
          request: employeeLoginRequestSchema,
          response: employeeLoginResponseSchema,
        },
      },
      true,
    ),
    rateLimit: { window: 60_000, limit: 10, headers: true, key: rateLimitKey },
  },
  {
    ...route(
      "customer-auth",
      {
        "POST customer/auth/register": {
          action: "customerAccounts.register",
          request: customerRegisterSchema,
          response: customerLoginResponseSchema,
        },
        "POST customer/auth/login": {
          action: "customerAccounts.login",
          request: customerLoginSchema,
          response: customerLoginResponseSchema,
        },
        "POST customer/auth/recover": {
          action: "customerAccounts.recover",
          request: customerRecoverySchema,
          response: customerLoginResponseSchema,
        },
        "POST customer/auth/google/start": {
          action: "customerAccounts.googleStart",
          request: customerGoogleStartSchema,
          response: customerGoogleRedirectSchema,
          customer: "allowed",
        },
        "POST customer/auth/google/finish": {
          action: "customerAccounts.googleFinish",
          request: customerGoogleFinishSchema,
          response: customerLoginResponseSchema,
          customer: "allowed",
        },
        "POST customer/orders/claim": {
          action: "customerAccounts.claim",
          request: customerClaimSchema,
          response: trackingOrderSchema,
          customer: "required",
        },
      },
      true,
    ),
    rateLimit: { window: 60_000, limit: 15, headers: true, key: rateLimitKey },
  },
  route(
    "public-write",
    {
      "POST orders": {
        action: "orders.create",
        permission: "orders:create",
        allowGuest: true,
        customer: "allowed",
        idempotent: true,
        request: createOrderRequestSchema,
        response: createOrderResponseSchema,
      },
      "POST auth/telegram": {
        action: "telegram.auth",
        publicModule: "telegramMiniApp",
        request: telegramAuthRequestSchema,
        response: telegramAuthResponseSchema,
      },
    },
    true,
  ),
  route(
    "protected-write",
    {
      "POST workspace/employees": {
        action: "employees.create",
        permission: "employees:manage",
        request: createEmployeeSchema,
        response: managedEmployeeSchema,
      },
      "PATCH workspace/employees/:id": {
        action: "employees.update",
        permission: "employees:manage",
        path: idParamsSchema,
        request: employeeUpdateParamsSchema.omit({ id: true }),
        response: managedEmployeeSchema,
      },
      "POST workspace/catalog/:id/images/upload-form": {
        action: "catalog.startImageUpload",
        permission: "catalog:manage",
        path: idParamsSchema,
        request: productRevisionSchema,
        response: productImageUploadFormSchema,
      },
      "POST workspace/catalog/:id/images": {
        action: "catalog.uploadImage",
        permission: "catalog:manage",
        path: idParamsSchema,
        request: productImageUploadSchema,
        response: productSchema,
      },
      "POST workspace/catalog": {
        action: "catalog.create",
        permission: "catalog:manage",
        request: productInputSchema,
        response: productSchema,
      },
      "PATCH workspace/catalog/:id": {
        action: "catalog.update",
        permission: "catalog:manage",
        path: idParamsSchema,
        request: productUpdateSchema,
        response: productSchema,
      },
      "POST workspace/catalog/:id/deactivate": {
        action: "catalog.deactivate",
        permission: "catalog:manage",
        path: idParamsSchema,
        request: productRevisionSchema,
        response: productSchema,
      },
      "PATCH workspace/catalog/:id/gallery": {
        action: "catalog.updateGallery",
        permission: "catalog:manage",
        path: idParamsSchema,
        request: productGallerySchema,
        response: productSchema,
      },
      "PATCH orders/:id": {
        action: "orders.update",
        permission: "orders:manage",
        path: idParamsSchema,
        idempotent: true,
        request: updateOrderRequestSchema,
        response: orderSchema,
      },
      "POST orders/:id/confirm": {
        action: "orders.confirm",
        permission: "orders:manage",
        path: idParamsSchema,
        idempotent: true,
        request: versionRequestSchema,
        response: orderSchema,
      },
      "POST orders/:id/cancel": {
        action: "orders.cancel",
        permission: "orders:manage",
        path: idParamsSchema,
        idempotent: true,
        request: versionRequestSchema,
        response: orderSchema,
      },
      "POST orders/:id/complete": {
        action: "orders.complete",
        permission: "orders:manage",
        path: idParamsSchema,
        idempotent: true,
        request: versionRequestSchema,
        response: orderSchema,
      },
      "POST inventory/receipts": {
        action: "inventory.receive",
        permission: "inventory:manage",
        request: inventoryReceiptSchema,
        response: inventoryItemSchema,
        idempotent: true,
      },
      "POST inventory/check": {
        action: "inventory.check",
        permission: "inventory:read",
        request: inventoryCheckRequestSchema,
        response: inventoryCheckResponseSchema,
      },
      "POST production/:id/complete": {
        action: "production.complete",
        permission: "production:manage",
        path: idParamsSchema,
        idempotent: true,
        request: versionRequestSchema,
        response: productionTaskSchema,
      },
    },
    true,
  ),
];
