import assert from "node:assert/strict";

import { createLogger } from "../app/logger.js";
import { getTargetSamplePointsOnCanvas } from "../public/canvasLayout.js";
import { getRendererElapsedMs } from "./pixel.js";
import {
  CANVAS_ELEMENT_ID,
  DEFAULT_POLL_INTERVAL_MS,
  DEFAULT_TIMEOUT_MS,
  RGB_ACTIVE,
  RGB_INACTIVE,
  RGB_TARGET,
  RGB_VALIDATION_BANNER,
  colorsMatch,
  getCanvasDimensions,
  getDefaultValidationBannerSamplePoint,
  getPixelColor,
  waitUntilColorChanges,
  waitUntilTargetReady,
  waitUntilValidationBanner,
} from "./pixel.js";

const logger = createLogger("assert");

async function withAssertionLogging(name, context, fn) {
  try {
    const result = await fn();
    logger.info(`${name} passed${context ? `: ${context}` : ""}`);
    return result;
  } catch (error) {
    if (error?.name === "AssertionError") {
      logger.error(`${name} failed: ${error.message}`);
    } else {
      logger.error(`${name} error: ${error.message}`);
    }

    throw error;
  }
}

const STATE_COLORS = Object.freeze({
  active: RGB_ACTIVE,
  inactive: RGB_INACTIVE,
});

export function resolveStateColor(state) {
  if (typeof state === "string") {
    const color = STATE_COLORS[state];
    if (!color) {
      throw new Error(`Unknown state "${state}"; expected "active" or "inactive"`);
    }

    return color;
  }

  return state;
}

async function readDisplayBalance(page) {
  return page.evaluate(({ canvasId }) => {
    const canvas = document.getElementById(canvasId);
    return canvas?.dataset.displayBalance ?? null;
  }, { canvasId: CANVAS_ELEMENT_ID });
}

import { sleep } from "./sleep.js";
async function waitUntilValidationBannerCleared(page, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const samplePoint = options.x !== undefined && options.y !== undefined
    ? { x: options.x, y: options.y }
    : await getDefaultValidationBannerSamplePoint(page);
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const actual = await getPixelColor(page, samplePoint.x, samplePoint.y);
    if (!colorsMatch(actual, RGB_VALIDATION_BANNER)) {
      return;
    }

    await sleep(pollIntervalMs);
  }

  const actual = await getPixelColor(page, samplePoint.x, samplePoint.y);
  throw new Error(
    `Validation banner did not clear within ${timeoutMs}ms at (${samplePoint.x}, ${samplePoint.y}); ` +
      `still showing banner color rgb(${actual.r}, ${actual.g}, ${actual.b})`,
  );
}

export async function assertCanvasReady(page, options = {}) {
  return withAssertionLogging("assertCanvasReady", null, async () => {
    await waitUntilTargetReady(page, options);
  });
}

export async function assertStateTransition(page, options) {
  const { from, to, ...waitOptions } = options;

  if (from === undefined || to === undefined) {
    const errorMessage = "assertStateTransition requires from and to states";
    logger.error(errorMessage);
    throw new Error(errorMessage);
  }

  return withAssertionLogging("assertStateTransition", `${from} -> ${to}`, async () => {
    await waitUntilColorChanges(page, {
      from: resolveStateColor(from),
      expected: resolveStateColor(to),
      ...waitOptions,
    });
  });
}

export async function assertBalanceDisplayed(page, options = {}) {
  return withAssertionLogging("assertBalanceDisplayed", formatBalanceContext(options), async () => {
    const balance = await readDisplayBalance(page);

    assert.ok(balance !== null, "Expected balance to be displayed on canvas");

    if (options.equals !== undefined) {
      assert.equal(balance, String(options.equals), "Displayed balance mismatch");
    }

    if (options.notEquals !== undefined) {
      assert.notEqual(balance, String(options.notEquals), "Displayed balance should differ");
    }

    if (options.atLeast !== undefined) {
      assert.ok(
        Number(balance) >= options.atLeast,
        `Expected displayed balance >= ${options.atLeast}, got ${balance}`,
      );
    }

    return balance;
  });
}

function formatBalanceContext(options) {
  if (options.equals !== undefined) {
    return `equals=${options.equals}`;
  }

  if (options.notEquals !== undefined) {
    return `notEquals=${options.notEquals}`;
  }

  if (options.atLeast !== undefined) {
    return `atLeast=${options.atLeast}`;
  }

  return null;
}

export async function assertTargetColor(page, options = {}) {
  return withAssertionLogging("assertTargetColor", null, async () => {
    const timeoutMs = options.timeoutMs;
    const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
    const deadline = timeoutMs == null ? Date.now() : Date.now() + timeoutMs;

    do {
      const { width, height } = await getCanvasDimensions(page);
      const elapsedMs = await getRendererElapsedMs(page);
      const samplePoints = getTargetSamplePointsOnCanvas({
        canvasWidth: width,
        canvasHeight: height,
        elapsedMs,
      });

      for (const point of samplePoints) {
        if (point.x < 0 || point.y < 0 || point.x >= width || point.y >= height) {
          continue;
        }

        const color = await getPixelColor(page, point.x, point.y);
        if (colorsMatch(color, RGB_TARGET)) {
          return;
        }
      }

      if (timeoutMs == null) {
        break;
      }

      await sleep(pollIntervalMs);
    } while (Date.now() < deadline);

    throw new Error("Moving target block is not rendered in expected color");
  });
}

export async function assertPacketRejected(page, options = {}) {
  const context = options.expectBannerVisible === false ? "banner cleared" : "banner visible";
  return withAssertionLogging("assertPacketRejected", context, async () => {
    const {
      baselineBalance,
      expectBannerVisible = true,
      timeoutMs,
      pollIntervalMs,
    } = options;
    const waitOptions = { timeoutMs, pollIntervalMs };

    if (expectBannerVisible) {
      await waitUntilValidationBanner(page, waitOptions);
    } else {
      await waitUntilValidationBannerCleared(page, waitOptions);
    }

    if (baselineBalance !== undefined) {
      await assertBalanceDisplayed(page, { equals: baselineBalance });
    }
  });
}
