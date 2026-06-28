import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, before, after, beforeEach } from "node:test";
import { WebSocket } from "ws";

import { createLogger, LOG_FILE_PATH } from "../../app/logger.js";
import { assertBalanceDisplayed } from "../../helpers/assertions.js";
import { COORDINATE_TARGET, canvasToMouse } from "../../helpers/coordinate.js";
import {
  createCircuitBreaker,
  createTransientError,
  FAILURE_REASON_REPAINT_LAG,
} from "../../helpers/circuitBreaker.js";
import {
  createClickStep,
  executeInteractionStep,
} from "../../helpers/mouseInteractions.js";
import { RGB_ACTIVE, RGB_INACTIVE, waitUntilColorChanges } from "../../helpers/pixel.js";
import {
  createWebSocketInterceptor,
} from "../../helpers/websocket.js";
import { sleep } from "../../helpers/sleep.js";
import { startTestServer, stopTestServer } from "../support/testServer.js";
import { createCoordinateMockPage } from "../support/mockCoordinatePage.js";

const PROJECT_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const LOG_FLUSH_POLL_MS = 25;
const LOG_FLUSH_TIMEOUT_MS = 5_000;

let logReadOffset = 0;

function markLogStart() {
  if (!fs.existsSync(LOG_FILE_PATH)) {
    logReadOffset = 0;
    return;
  }

  logReadOffset = fs.statSync(LOG_FILE_PATH).size;
}

function readLogSinceMark() {
  if (!fs.existsSync(LOG_FILE_PATH)) {
    return "";
  }

  return fs.readFileSync(LOG_FILE_PATH, "utf8").slice(logReadOffset);
}

async function waitForLog(pattern, timeoutMs = LOG_FLUSH_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const content = readLogSinceMark();
    if (pattern.test(content)) {
      return content;
    }

    await sleep(LOG_FLUSH_POLL_MS);
  }

  throw new Error(
    `Log pattern ${pattern} not found within ${timeoutMs}ms.\nRecent log:\n${readLogSinceMark()}`,
  );
}

function createMockRecalculatePosition({ x = 50, y = 75 } = {}) {
  return async () => ({ x, y });
}

function createCoordinateMockPageForLogging() {
  return createCoordinateMockPage();
}

function createColorTransitionPage({ fromColor, toColor, switchAfterReads = 1 }) {
  let reads = 0;

  return {
    evaluate: async (_fn, args) => {
      if (args?.pixelX !== undefined) {
        reads += 1;
        return reads <= switchAfterReads ? fromColor : toColor;
      }

      return { width: 800, height: 600 };
    },
  };
}

describe("phase 13 logging", () => {
  beforeEach(() => {
    fs.mkdirSync(path.dirname(LOG_FILE_PATH), { recursive: true });
    markLogStart();
  });

  describe("createLogger", () => {
    it("writes structured entries to logs/app.log", async () => {
      const logger = createLogger("test");
      const token = `logging-spec-smoke-${Date.now()}`;
      logger.info(token);

      const content = await waitForLog(new RegExp(token));
      assert.match(content, new RegExp(`\\[test\\] ${token}`));
    });
  });

  describe("connections and packets (server websocket)", () => {
    /** @type {{ port: number, baseUrl: string, process: import("node:child_process").ChildProcess } | null} */
    let testServer = null;

    before(async () => {
      testServer = await startTestServer(PROJECT_ROOT);
    });

    after(async () => {
      await stopTestServer(testServer);
    });

    it("logs WebSocket connections and snapshot packets", async () => {
      markLogStart();

      const socket = new WebSocket(`ws://127.0.0.1:${testServer.port}`);
      await new Promise((resolve, reject) => {
        socket.once("open", resolve);
        socket.once("error", reject);
      });

      await waitForLog(/\[websocket\] WebSocket client connected/);
      await waitForLog(/\[websocket\] connect snapshot:/);
      await waitForLog(/"active":/);

      socket.close();
      await waitForLog(/\[websocket\] WebSocket client disconnected/);
    });
  });

  describe("packets and connections (ws-helper)", () => {
    it("logs interceptor lifecycle and observed packets", async () => {
      let routeHandler = null;
      const page = {
        routeWebSocket: async (_pattern, handler) => {
          routeHandler = handler;
        },
        unroute: async () => {},
      };

      const interceptor = createWebSocketInterceptor(page);
      await interceptor.attach();
      await waitForLog(/\[ws-helper\] WebSocket interceptor attached/);

      const pageWs = {
        connectToServer: () => ({
          onMessage: (callback) => {
            callback('{"active":true,"balance":1,"timestamp":0}');
          },
          send: () => {},
        }),
        send: () => {},
        onMessage: () => {},
      };

      routeHandler(pageWs);
      await waitForLog(/\[ws-helper\] WebSocket interceptor connection established/);
      await waitForLog(/\[ws-helper\] packet server-to-page:/);

      await interceptor.detach();
      await waitForLog(/\[ws-helper\] WebSocket interceptor detached/);
    });
  });

  describe("coordinates", () => {
    it("logs resolved canvas and mouse coordinates", async () => {
      const page = createCoordinateMockPageForLogging();

      await canvasToMouse(page, { target: COORDINATE_TARGET.STATUS_RECT_CENTER });

      const content = await waitForLog(/\[coordinate\] target=statusRectCenter/);
      assert.match(content, /canvas=\(\d+,\d+\) mouse=/);
    });
  });

  describe("pixel transitions", () => {
    it("logs successful color transitions", async () => {
      const page = createColorTransitionPage({
        fromColor: RGB_INACTIVE,
        toColor: RGB_ACTIVE,
        switchAfterReads: 1,
      });

      await waitUntilColorChanges(page, {
        from: RGB_INACTIVE,
        expected: RGB_ACTIVE,
        x: 100,
        y: 100,
        timeoutMs: 500,
        pollIntervalMs: 10,
      });

      await waitForLog(/\[pixel\] pixel transition at \(100, 100\):/);
    });
  });

  describe("mouse actions", () => {
    it("logs Playwright mouse interactions", async () => {
      const page = {
        mouse: {
          click: async () => {},
        },
      };

      await executeInteractionStep(
        page,
        createClickStep(),
        createMockRecalculatePosition({ x: 120, y: 220 }),
      );

      await waitForLog(/\[playwright\] mouse click at \(120, 220\)/);
    });
  });

  describe("assertions", () => {
    it("logs passing and failing assertions", async () => {
      await assertBalanceDisplayed({ evaluate: async () => "42" });
      await waitForLog(/\[assert\] assertBalanceDisplayed passed/);

      await assert.rejects(
        () => assertBalanceDisplayed({ evaluate: async () => "42" }, { equals: "99" }),
        /Displayed balance mismatch/,
      );
      await waitForLog(/\[assert\] assertBalanceDisplayed failed:/);
    });
  });

  describe("errors", () => {
    it("logs circuit breaker retries and non-transient errors", async () => {
      const breaker = createCircuitBreaker({
        failureThreshold: 3,
        resolveDelayMs: () => 0,
      });

      await assert.rejects(
        () =>
          breaker.run(async () => {
            throw new Error("permanent failure");
          }),
        /permanent failure/,
      );
      await waitForLog(/\[circuit-breaker\] non-transient error: permanent failure/);

      let attempts = 0;
      await breaker.run(async () => {
        attempts += 1;
        if (attempts < 2) {
          throw createTransientError(FAILURE_REASON_REPAINT_LAG, "transient lag");
        }

        return "ok";
      });

      await waitForLog(/\[circuit-breaker\] retry attempt 1: reason=repaint_lag/);
    });

    it("logs ws-helper errors when injection is unavailable", async () => {
      const page = {
        routeWebSocket: async () => {},
        unroute: async () => {},
      };
      const interceptor = createWebSocketInterceptor(page);

      assert.throws(
        () => interceptor.injectToPage('{"active":true}'),
        /not attached/,
      );
      await waitForLog(/\[ws-helper\] WebSocket interceptor is not attached/);
    });
  });
});
