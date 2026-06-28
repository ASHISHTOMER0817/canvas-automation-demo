import path from "node:path";

import { fileURLToPath } from "node:url";

import { describe, it, before, after } from "node:test";

import { chromium } from "playwright";



import { assertCanvasReady } from "../helpers/assertions.js";

import { COORDINATE_TARGET } from "../helpers/coordinate.js";

import {

  createClickStep,

  createDragStep,

  createMoveStep,

  DRAG_DIRECTION,

  runInteractionSequence,

} from "../helpers/mouseInteractions.js";

import { startTestServer, stopTestServer } from "./support/testServer.js";



const PROJECT_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");



describe("chained mouse interactions", () => {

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



  it("runs move then click on moving target", async () => {

    await page.goto(testServer.baseUrl);

    await assertCanvasReady(page);



    const result = await runInteractionSequence(

      page,

      [createMoveStep(), createClickStep()],

      { coordinateOptions: { target: COORDINATE_TARGET.TARGET_CENTER } },

    );



    assertPosition(result);

  });



  it("runs optional drag with scenario-defined distance", async () => {

    await page.goto(testServer.baseUrl);

    await assertCanvasReady(page);



    const result = await runInteractionSequence(

      page,

      [

        createMoveStep(),

        createDragStep({

          distancePx: 25,

          direction: DRAG_DIRECTION.DOWN,

          steps: 5,

        }),

      ],

      { coordinateOptions: { target: COORDINATE_TARGET.STATUS_RECT_CENTER } },

    );



    assertPosition(result);

  });

});



function assertPosition(position) {

  if (typeof position?.x !== "number" || typeof position?.y !== "number") {

    throw new Error("Expected interaction sequence to return numeric coordinates");

  }

}

