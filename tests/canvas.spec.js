import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, it, before, after } from "node:test";

import { chromium } from "playwright";



import {

  assertCanvasReady,

  assertStateTransition,

} from "../helpers/assertions.js";

import {

  createCircuitBreaker,

  runProtectedMouseAction,

} from "../helpers/circuitBreaker.js";

import { COORDINATE_TARGET } from "../helpers/coordinate.js";

import { createClickStep, runInteractionSequence } from "../helpers/mouseInteractions.js";

import { startTestServer, stopTestServer } from "./support/testServer.js";



const PROJECT_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");



describe("canvas automation", () => {

  /** @type {{ port: number, baseUrl: string, process: import("node:child_process").ChildProcess } | null} */

  let testServer = null;

  /** @type {import("playwright").Browser | null} */

  let browser = null;

  /** @type {import("playwright").Page | null} */

  let page = null;



  before(async () => {

    testServer = await startTestServer(PROJECT_ROOT);

    browser = await chromium.launch({ headless: true });

    page = await browser.newPage();

  });



  after(async () => {

    await browser?.close();

    browser = null;

    page = null;

    await stopTestServer(testServer);

    testServer = null;

  });



  it("transitions status rectangle from gray to green when active becomes true", async () => {

    await page.goto(testServer.baseUrl);

    await assertCanvasReady(page);

    await assertStateTransition(page, { from: "inactive", to: "active" });



    const circuitBreaker = createCircuitBreaker();

    await runProtectedMouseAction(page, circuitBreaker, {

      validate: async () => {},

      act: async () =>

        runInteractionSequence(page, [createClickStep()], {

          coordinateOptions: { target: COORDINATE_TARGET.TARGET_CENTER },

        }),

    });

  });

});

