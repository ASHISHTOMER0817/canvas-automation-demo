import { createLogger } from "../app/logger.js";
import { sleep } from "./sleep.js";

export const MESSAGE_DIRECTION_SERVER_TO_PAGE = "server-to-page";
export const MESSAGE_DIRECTION_PAGE_TO_SERVER = "page-to-server";
export const MESSAGE_DIRECTION_INJECTED = "injected-to-page";

export const DEFAULT_WS_URL_PATTERN = (url) =>
  url.protocol === "ws:" || url.protocol === "wss:";

export function normalizeMessage(message) {
  if (typeof message === "string") {
    return message;
  }

  if (Buffer.isBuffer(message)) {
    return message.toString("utf8");
  }

  return String(message);
}

const logger = createLogger("ws-helper");
const MAX_LOG_MESSAGE_LENGTH = 500;

function formatLogMessage(message) {
  const normalized = normalizeMessage(message);
  if (normalized.length <= MAX_LOG_MESSAGE_LENGTH) {
    return normalized;
  }

  return `${normalized.slice(0, MAX_LOG_MESSAGE_LENGTH)}...`;
}

export function createForwardQueue() {
  let forwardQueue = Promise.resolve();

  function enqueueForward(task) {
    forwardQueue = forwardQueue.then(task).catch((error) => {
      throw error;
    });
    return forwardQueue;
  }

  function drain() {
    return forwardQueue;
  }

  return { enqueueForward, drain };
}

export function createWebSocketInterceptor(page, options = {}) {
  const {
    urlPattern = DEFAULT_WS_URL_PATTERN,
    onMessage = null,
    onLog = null,
    serverToPageTransform = null,
    pageToServerTransform = null,
    delayMs = 0,
    resolveDelayMs = null,
  } = options;

  const observedMessages = [];
  let attached = false;
  let activePageWs = null;
  let routeHandler = null;
  const { enqueueForward, drain } = createForwardQueue();
  let serverToPageMessageCount = 0;

  function record(direction, message) {
    const event = {
      direction,
      message,
      timestampMs: Date.now(),
      deliveredAtMs: null,
    };

    observedMessages.push(event);
    logger.info(`packet ${direction}: ${formatLogMessage(message)}`);
    onMessage?.(event);
    onLog?.(event);
    return event;
  }

  routeHandler = (pageWs) => {
    activePageWs = pageWs;
    logger.info("WebSocket interceptor connection established");
    const serverWs = pageWs.connectToServer();

    serverWs.onMessage((message) => {
      enqueueForward(async () => {
        const raw = normalizeMessage(message);
        const messageIndex = serverToPageMessageCount;
        serverToPageMessageCount += 1;

        const event = record(MESSAGE_DIRECTION_SERVER_TO_PAGE, raw);

        let outgoing = raw;
        if (serverToPageTransform) {
          outgoing = await serverToPageTransform(raw);
          if (outgoing == null) {
            logger.warn(`dropped server-to-page packet after transform: ${formatLogMessage(raw)}`);
            return;
          }
        }

        const resolvedDelayMs = resolveDelayMs
          ? resolveDelayMs({
              direction: MESSAGE_DIRECTION_SERVER_TO_PAGE,
              message: raw,
              index: messageIndex,
            })
          : delayMs;

        if (resolvedDelayMs > 0) {
          await sleep(resolvedDelayMs);
        }

        pageWs.send(outgoing);
        event.deliveredAtMs = Date.now();
      });
    });

    pageWs.onMessage((message) => {
      enqueueForward(async () => {
        const raw = normalizeMessage(message);
        record(MESSAGE_DIRECTION_PAGE_TO_SERVER, raw);

        let outgoing = raw;
        if (pageToServerTransform) {
          outgoing = await pageToServerTransform(raw);
          if (outgoing == null) {
            logger.warn(`dropped page-to-server packet after transform: ${formatLogMessage(raw)}`);
            return;
          }
        }

        serverWs.send(outgoing);
      });
    });
  };

  async function attach() {
    if (attached) {
      return;
    }

    await page.routeWebSocket(urlPattern, routeHandler);
    attached = true;
    logger.info("WebSocket interceptor attached");
  }

  async function detach() {
    if (!attached) {
      return;
    }

    await page.unroute(urlPattern, routeHandler);
    attached = false;
    activePageWs = null;
    await drain();
    logger.info("WebSocket interceptor detached");
  }

  function getObservedMessages() {
    return observedMessages.map((event) => ({ ...event }));
  }

  function clearObservedMessages() {
    observedMessages.length = 0;
    serverToPageMessageCount = 0;
  }

  function injectToPage(message) {
    if (!attached || !activePageWs) {
      const errorMessage =
        "WebSocket interceptor is not attached or no active connection is available";
      logger.error(errorMessage);
      throw new Error(errorMessage);
    }

    activePageWs.send(message);
    record(MESSAGE_DIRECTION_INJECTED, message);
  }

  function isAttached() {
    return attached;
  }

  return {
    attach,
    detach,
    getObservedMessages,
    clearObservedMessages,
    injectToPage,
    isAttached,
  };
}
