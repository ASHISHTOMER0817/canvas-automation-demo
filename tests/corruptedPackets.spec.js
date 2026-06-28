import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, it, before, after } from "node:test";

import { chromium } from "playwright";



import {

  assertBalanceDisplayed,

  assertCanvasReady,

  assertPacketRejected,

} from "../helpers/assertions.js";

import { createWebSocketInterceptor } from "../helpers/websocket.js";

import { startTestServer, stopTestServer } from "./support/testServer.js";
import { sleep } from "../helpers/sleep.js";



const PROJECT_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");



const MESSAGE_WAIT_TIMEOUT_MS = 10_000;

const MESSAGE_WAIT_POLL_MS = 50;

const BASELINE_MESSAGE_COUNT = 2;

const CORRUPT_BALANCE = 10_000_000;



async function waitForDeliveredMessages(interceptor, minimumCount, timeoutMs = MESSAGE_WAIT_TIMEOUT_MS) {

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



function createCorruptBalanceTransform({ corruptAfter, balance }) {

  let messageCount = 0;



  return (rawMessage) => {

    if (messageCount < corruptAfter) {

      messageCount += 1;

      return rawMessage;

    }



    messageCount += 1;

    const payload = JSON.parse(rawMessage);

    return JSON.stringify({ ...payload, balance });

  };

}



function createScientificNotationCorruptTransform({ corruptAfter }) {

  let messageCount = 0;



  return (rawMessage) => {

    if (messageCount < corruptAfter) {

      messageCount += 1;

      return rawMessage;

    }



    messageCount += 1;

    const payload = JSON.parse(rawMessage);

    return `{"active":${payload.active},"balance":1e+7,"timestamp":${payload.timestamp}}`;

  };

}



describe("corrupted packet injection", () => {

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



  async function establishBaseline(testPage, interceptor) {

    await testPage.goto(testServer.baseUrl);

    await assertCanvasReady(testPage);

    await waitForDeliveredMessages(interceptor, BASELINE_MESSAGE_COUNT);

    return assertBalanceDisplayed(testPage);

  }



  it("rejects inflated numeric balance and preserves last valid snapshot", async () => {

    await withFreshPage(async (testPage) => {

      await withInterceptor(testPage, {

        serverToPageTransform: createCorruptBalanceTransform({

          corruptAfter: BASELINE_MESSAGE_COUNT,

          balance: CORRUPT_BALANCE,

        }),

      }, async (interceptor) => {

        const baselineBalance = await establishBaseline(testPage, interceptor);



        await waitForDeliveredMessages(interceptor, BASELINE_MESSAGE_COUNT + 1);

        await assertPacketRejected(testPage, { baselineBalance });

        await assertCanvasReady(testPage);

      });

    });

  });



  it("rejects scientific-notation balance (1e+7) and preserves last valid snapshot", async () => {

    await withFreshPage(async (testPage) => {

      await withInterceptor(testPage, {

        serverToPageTransform: createScientificNotationCorruptTransform({

          corruptAfter: BASELINE_MESSAGE_COUNT,

        }),

      }, async (interceptor) => {

        const baselineBalance = await establishBaseline(testPage, interceptor);



        await waitForDeliveredMessages(interceptor, BASELINE_MESSAGE_COUNT + 1);

        await assertPacketRejected(testPage, { baselineBalance });

        await assertCanvasReady(testPage);

      });

    });

  });



  it("recovers after corrupted messages when valid snapshots resume", async () => {

    await withFreshPage(async (testPage) => {

      let corruptNextMessage = false;



      await withInterceptor(testPage, {

        serverToPageTransform: (rawMessage) => {

          if (!corruptNextMessage) {

            return rawMessage;

          }



          corruptNextMessage = false;

          const payload = JSON.parse(rawMessage);

          return JSON.stringify({ ...payload, balance: CORRUPT_BALANCE });

        },

      }, async (interceptor) => {

        const baselineBalance = await establishBaseline(testPage, interceptor);



        corruptNextMessage = true;

        await waitForDeliveredMessages(interceptor, BASELINE_MESSAGE_COUNT + 1);

        await assertPacketRejected(testPage, { baselineBalance });



        await waitForDeliveredMessages(interceptor, BASELINE_MESSAGE_COUNT + 3);



        await assertPacketRejected(testPage, { expectBannerVisible: false });

        await assertBalanceDisplayed(testPage, {

          notEquals: String(CORRUPT_BALANCE),

          atLeast: Number(baselineBalance),

        });

        await assertCanvasReady(testPage);

      });

    });

  });

});

