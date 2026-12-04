import { randomUUID } from "node:crypto";
import { ServiceBroker } from "moleculer";
import { env } from "./env.js";
import { analyticsService } from "./services/analytics/index.js";
import { catalogService } from "./services/catalog/index.js";
import { databaseService } from "./services/database/index.js";
import { gatewayService } from "./services/gateway/index.js";
import { healthService } from "./services/health/index.js";
import { inventoryService } from "./services/inventory/index.js";
import { ordersService } from "./services/orders/index.js";
import { productionService } from "./services/production/index.js";
import { sessionService } from "./services/session/index.js";
import { telegram } from "./services/telegram/index.js";
import { ZodValidator } from "./validation.js";

const broker = new ServiceBroker({
  nodeID: env.MOLECULER_NODE_ID || randomUUID(),
  namespace: env.MOLECULER_NAMESPACE,
  validator: new ZodValidator({}),
  ...(env.MOLECULER_NATS_URL && {
    transporter: { type: "NATS", options: { url: env.MOLECULER_NATS_URL } },
  }),
});
broker.createService(databaseService);
broker.createService(analyticsService);
broker.createService(catalogService);
broker.createService(healthService);
broker.createService(inventoryService);
broker.createService(ordersService);
broker.createService(productionService);
broker.createService(sessionService);
broker.createService(gatewayService);
if (telegram) broker.createService(telegram);

try {
  await broker.start();
} catch (error) {
  broker.logger.error("API startup failed", error);
  await broker.stop();
  process.exitCode = 1;
}
