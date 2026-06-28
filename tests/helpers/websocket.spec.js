import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, before, after } from "node:test";
import { chromium } from "playwright";

import {
  colorsMatch,
  getDefaultStatusSamplePoint,
  getPixelColor,
  RGB_ACTIVE,
  waitUntilColorChanges,
  waitUntilTargetReady,
} from "../../helpers/pixel.js";
import { createFibonacciDelayResolver } from "../../helpers/fibonacci.js";
import {
  createForwardQueue,
  createWebSocketInterceptor,
  MESSAGE_DIRECTION_INJECTED,
  MESSAGE_DIRECTION_SERVER_TO_PAGE,
  normalizeMessage,
} from "../../helpers/websocket.js";
import { sleep } from "../../helpers/sleep.js";
import { startTestServer, stopTestServer } from "../support/testServer.js";

const PROJECT_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

const MESSAGE_WAIT_TIMEOUT_MS = 10_000;
const MESSAGE_WAIT_POLL_MS = 50;
const DELAY_TEST_MS = 500;
const DELAY_TOLERANCE_MS = 150;

async function waitForDeliveredMessages(
  interceptor,
  minimumCount,
  timeoutMs = MESSAGE_WAIT_TIMEOUT_MS,
) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const messages = interceptor
      .getObservedMessages()
      .filter((event) => event.deliveredAtMs != null);
    if (messages.length >= minimumCount) {
      return messages;
    }

    await sleep(MESSAGE_WAIT_POLL_MS);
  }

  throw new Error(
    `Expected at least ${minimumCount} delivered messages within ${timeoutMs}ms`,
  );
}

async function waitForObservedMessages(interceptor, minimumCount, timeoutMs = MESSAGE_WAIT_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const messages = interceptor.getObservedMessages();
    if (messages.length >= minimumCount) {
      return messages;
    }

    await sleep(MESSAGE_WAIT_POLL_MS);
  }

  throw new Error(
    `Expected at least ${minimumCount} observed messages within ${timeoutMs}ms`,
  );
}

describe("normalizeMessage", () => {
  it("returns string messages unchanged", () => {
    assert.equal(normalizeMessage('{"value":1}'), '{"value":1}');
  });

  it("converts Buffer messages to utf8 strings", () => {
    assert.equal(normalizeMessage(Buffer.from("hello")), "hello");
  });
});

describe("createWebSocketInterceptor integration", () => {
  /** @type {{ port: number, baseUrl: string, process: import("node:child_process").ChildProcess } | null} */
  let testServer = null;
  /** @type {import("playwright").Browser | null} */
  let browser = null;

  before(async () => {
    testServer = await startTestServer(PROJECT_ROOT);
    browser = await chromium.launch({ headless: true });
  });

  after(async () => {
    await browser?.close();
    browser = null;
    await stopTestServer(testServer);
    testServer = null;
  });

  async function withFreshPage(runTest) {
    const testPage = await browser.newPage();
    try {
      await runTest(testPage);
    } finally {
      await testPage.close();
    }
  }

  async function withInterceptor(testPage, options, runTest) {
    const interceptor = createWebSocketInterceptor(testPage, options);
    await interceptor.attach();
    try {
      await runTest(interceptor);
    } finally {
      await interceptor.detach();
    }
  }

  it("observes server-to-page messages after attach-before-goto passthrough", async () => {
    await withFreshPage(async (testPage) => {
      await withInterceptor(testPage, {}, async (interceptor) => {
        await testPage.goto(testServer.baseUrl);
        await waitUntilTargetReady(testPage);

        const messages = await waitForObservedMessages(interceptor, 1);
        assert.ok(
          messages.some((event) => event.direction === MESSAGE_DIRECTION_SERVER_TO_PAGE),
        );
      });
    });
  });

  it("logs messages through onLog callback", async () => {
    await withFreshPage(async (testPage) => {
      const loggedEvents = [];
      await withInterceptor(testPage, {
        onLog: (event) => {
          loggedEvents.push(event);
        },
      }, async (interceptor) => {
        await testPage.goto(testServer.baseUrl);
        await waitUntilTargetReady(testPage);
        await waitForObservedMessages(interceptor, 1);

        assert.ok(
          loggedEvents.some((event) => event.direction === MESSAGE_DIRECTION_SERVER_TO_PAGE),
        );
      });
    });
  });

  it("delays server-to-page messages in order", async () => {
    await withFreshPage(async (testPage) => {
      await withInterceptor(testPage, { delayMs: DELAY_TEST_MS }, async (interceptor) => {
        const navigationStartedAtMs = Date.now();
        await testPage.goto(testServer.baseUrl);
        await waitUntilTargetReady(testPage);

        const messages = await waitForDeliveredMessages(interceptor, 1);
        const firstMessage = messages.find(
          (event) => event.direction === MESSAGE_DIRECTION_SERVER_TO_PAGE,
        );

        assert.ok(firstMessage);
        assert.ok(firstMessage.deliveredAtMs);
        assert.ok(
          firstMessage.deliveredAtMs - navigationStartedAtMs >= DELAY_TEST_MS - DELAY_TOLERANCE_MS,
          `Expected first delivered message after ~${DELAY_TEST_MS}ms delay`,
        );
      });
    });
  });

  it("applies Fibonacci delays through resolveDelayMs", async () => {
    const expectedDelaysMs = [100, 100, 200];

    await withFreshPage(async (testPage) => {
      await withInterceptor(testPage, {
        resolveDelayMs: createFibonacciDelayResolver({
          seedMs: 100,
          maxDelayMs: 800,
        }),
      }, async (interceptor) => {
        await testPage.goto(testServer.baseUrl);
        await waitUntilTargetReady(testPage);

        const deliveredMessages = await waitForDeliveredMessages(interceptor, 3);
        const serverToPageMessages = deliveredMessages.filter(
          (event) => event.direction === MESSAGE_DIRECTION_SERVER_TO_PAGE,
        );

        assert.equal(serverToPageMessages.length, 3);

        for (let index = 1; index < serverToPageMessages.length; index += 1) {
          const previousMessage = serverToPageMessages[index - 1];
          const currentMessage = serverToPageMessages[index];
          const gapMs = currentMessage.deliveredAtMs - previousMessage.deliveredAtMs;
          const expectedGapMs = expectedDelaysMs[index];

          assert.ok(
            gapMs >= expectedGapMs - DELAY_TOLERANCE_MS,
            `Expected gap after message ${index} to be at least ~${expectedGapMs}ms, got ${gapMs}ms`,
          );
        }
      });
    });
  });

  it("modifies server-to-page messages via transform callback", async () => {
    let firstRawFromServer = null;

    await withFreshPage(async (testPage) => {
      await withInterceptor(testPage, {
        serverToPageTransform: (rawMessage) => {
          if (firstRawFromServer === null) {
            firstRawFromServer = rawMessage;
          }

          const payload = JSON.parse(rawMessage);
          return JSON.stringify({ ...payload, active: true });
        },
      }, async (interceptor) => {
        await testPage.goto(testServer.baseUrl);
        await waitForDeliveredMessages(interceptor, 1);
        await waitUntilTargetReady(testPage);

        const samplePoint = await getDefaultStatusSamplePoint(testPage);
        const actualColor = await getPixelColor(testPage, samplePoint.x, samplePoint.y);
        assert.ok(colorsMatch(actualColor, RGB_ACTIVE));

        const firstMessage = interceptor.getObservedMessages().find(
          (event) => event.direction === MESSAGE_DIRECTION_SERVER_TO_PAGE,
        );
        assert.ok(firstMessage);
        assert.equal(firstMessage.message, firstRawFromServer);
      });
    });
  });

  it("injects messages to the page and updates canvas state", async () => {
    await withFreshPage(async (testPage) => {
      await withInterceptor(testPage, {}, async (interceptor) => {
        await testPage.goto(testServer.baseUrl);
        await waitUntilTargetReady(testPage);
        await waitForObservedMessages(interceptor, 1);

        const lastObserved = interceptor.getObservedMessages().at(-1);
        assert.ok(lastObserved);

        const baseline = JSON.parse(lastObserved.message);
        interceptor.injectToPage(
          JSON.stringify({
            ...baseline,
            active: true,
          }),
        );

        await waitUntilColorChanges(testPage, { expected: RGB_ACTIVE });

        const injectedMessages = interceptor
          .getObservedMessages()
          .filter((event) => event.direction === MESSAGE_DIRECTION_INJECTED);
        assert.equal(injectedMessages.length, 1);
      });
    });
  });
});

describe("createForwardQueue", () => {
  it("preserves task order when earlier tasks include delays", async () => {
    const { enqueueForward, drain } = createForwardQueue();
    const order = [];

    enqueueForward(async () => {
      await sleep(50);
      order.push("first");
    });
    enqueueForward(async () => {
      order.push("second");
    });

    await drain();
    assert.deepEqual(order, ["first", "second"]);
  });
});
