import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createLogger } from "./logger.js";
import { createAppState } from "./state.js";
import { attachWebSocketServer } from "./websocket.js";

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

const logger = createLogger("server");
const appState = createAppState();

const app = express();
app.use(express.static(PUBLIC_DIR));

const httpServer = http.createServer(app);
const { startBroadcasting, stopBroadcasting } = attachWebSocketServer(
  httpServer,
  appState,
  createLogger("websocket"),
);

function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down`);
  stopBroadcasting();
  appState.stop();

  httpServer.close(() => {
    logger.info("Server stopped");
    process.exit(0);
  });
}

httpServer.listen(PORT, () => {
  appState.start();
  startBroadcasting();
  logger.info(`Server listening on http://localhost:${PORT}`);
});

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
