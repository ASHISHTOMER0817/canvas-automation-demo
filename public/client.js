import {
  CONNECTION_CONNECTED,
  CONNECTION_RECONNECTING,
  createCanvasRenderer,
} from "./canvas.js";
import { validateSnapshot } from "./snapshotValidation.js";

const RECONNECT_DELAY_MS = 1000;

const canvas = document.getElementById("app-canvas");
const renderer = createCanvasRenderer(canvas);

renderer.start();

function connectWebSocket() {
  renderer.setConnectionStatus(CONNECTION_RECONNECTING);

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${window.location.host}`);

  socket.addEventListener("open", () => {
    renderer.setConnectionStatus(CONNECTION_CONNECTED);
  });

  socket.addEventListener("message", (event) => {
    try {
      const parsed = JSON.parse(event.data);
      const result = validateSnapshot(parsed);

      if (!result.ok) {
        console.error("Rejected WebSocket snapshot:", result.reason);
        renderer.setValidationError(result.reason);
        return;
      }

      renderer.setValidationError(null);
      renderer.setSnapshot(result.snapshot);
    } catch (error) {
      const reason = "snapshot must be valid JSON";
      console.error("Failed to parse WebSocket snapshot:", error.message);
      renderer.setValidationError(reason);
    }
  });

  socket.addEventListener("close", () => {
    renderer.setConnectionStatus(CONNECTION_RECONNECTING);
    setTimeout(connectWebSocket, RECONNECT_DELAY_MS);
  });
}

connectWebSocket();
