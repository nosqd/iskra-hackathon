import { ServiceBroker } from "moleculer";
import { databaseService } from "./services/database.service.js";
import { gatewayService } from "./services/gateway.service.js";
import { healthService } from "./services/health.service.js";
import { sessionService } from "./services/session.service.js";
import { telegram } from "./services/telegram.service.js";

const broker = new ServiceBroker();
broker.createService(databaseService);
broker.createService(healthService);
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
