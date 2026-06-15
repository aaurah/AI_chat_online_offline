import app from "./app";
import { logger } from "./lib/logger";
import { warmupLocalModel } from "./lib/local-llm.js";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  // Pre-load the best local model into RAM so the first chat is instant
  warmupLocalModel().then(() => {
    logger.info("Local AI model pre-warmed and ready");
  }).catch((e: unknown) => {
    logger.info({ err: e }, "No local model to pre-warm (download one from Settings)");
  });
});
