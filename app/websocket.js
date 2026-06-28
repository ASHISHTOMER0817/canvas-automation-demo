import { WebSocketServer } from "ws";

const BROADCAST_INTERVAL_MS = 1000;

export function attachWebSocketServer(httpServer, appState, logger) {
  const wss = new WebSocketServer({ server: httpServer });
  let broadcastTimer = null;

  function broadcastState() {
    const payload = JSON.stringify(appState.getSnapshot());
    logger.info(`broadcast snapshot: ${payload}`);

    for (const client of wss.clients) {
      if (client.readyState === client.OPEN) {
        client.send(payload);
      }
    }
  }

  function startBroadcasting() {
    if (broadcastTimer) {
      return;
    }

    broadcastState();
    broadcastTimer = setInterval(broadcastState, BROADCAST_INTERVAL_MS);
    logger.info("WebSocket broadcasting started");
  }

  function stopBroadcasting() {
    if (broadcastTimer) {
      clearInterval(broadcastTimer);
      broadcastTimer = null;
    }
  }

  wss.on("connection", (socket) => {
    const clientCount = wss.clients.size;
    logger.info(`WebSocket client connected (${clientCount} total)`);
    const payload = JSON.stringify(appState.getSnapshot());
    logger.info(`connect snapshot: ${payload}`);
    socket.send(payload);

    socket.on("close", () => {
      logger.info(`WebSocket client disconnected (${wss.clients.size} remaining)`);
    });

    socket.on("error", (error) => {
      logger.error(`WebSocket client error: ${error.message}`);
    });
  });

  wss.on("error", (error) => {
    logger.error(`WebSocket server error: ${error.message}`);
  });

  return {
    wss,
    startBroadcasting,
    stopBroadcasting,
  };
}
