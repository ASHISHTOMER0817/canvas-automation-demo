import {
  CANVAS_ELEMENT_ID,
  COLOR_ACTIVE,
  COLOR_INACTIVE,
  COLOR_TARGET_BLOCK,
  COLOR_VALIDATION_BANNER,
  computeTargetPosition,
  getStatusRectSamplePoint,
  getTargetSamplePointsOnCanvas,
  getValidationBannerSamplePoint,
} from "../public/canvasLayout.js";
import { createLogger } from "../app/logger.js";
import { sleep } from "./sleep.js";

const logger = createLogger("pixel");

export { CANVAS_ELEMENT_ID };
export const DEFAULT_TIMEOUT_MS = 10_000;
export const DEFAULT_POLL_INTERVAL_MS = 50;
export const COLOR_MATCH_TOLERANCE = 5;
export const RGB_ACTIVE = hexToRgb(COLOR_ACTIVE);
export const RGB_INACTIVE = hexToRgb(COLOR_INACTIVE);
export const RGB_TARGET = hexToRgb(COLOR_TARGET_BLOCK);
export const RGB_VALIDATION_BANNER = hexToRgb(COLOR_VALIDATION_BANNER);

export function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  if (normalized.length !== 6) {
    throw new Error(`Invalid hex color: ${hex}`);
  }

  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

export function colorsMatch(actual, expected, tolerance = COLOR_MATCH_TOLERANCE) {
  const actualRgb = normalizeColor(actual);
  const expectedRgb = normalizeColor(expected);

  return (
    Math.abs(actualRgb.r - expectedRgb.r) <= tolerance &&
    Math.abs(actualRgb.g - expectedRgb.g) <= tolerance &&
    Math.abs(actualRgb.b - expectedRgb.b) <= tolerance
  );
}

function normalizeColor(color) {
  if (typeof color === "string") {
    return hexToRgb(color);
  }

  return color;
}

function formatRgb({ r, g, b }) {
  return `rgb(${r}, ${g}, ${b})`;
}

export async function getRendererElapsedMs(page) {
  return page.evaluate(({ canvasId }) => {
    const canvas = document.getElementById(canvasId);
    const start = Number(canvas?.dataset.animationStartMs);

    if (!Number.isFinite(start)) {
      throw new Error("Canvas animation start not available");
    }

    return performance.now() - start;
  }, { canvasId: CANVAS_ELEMENT_ID });
}

export async function getCanvasDimensions(page) {
  return page.evaluate(({ canvasId }) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas) {
      throw new Error(`Canvas #${canvasId} not found`);
    }

    return { width: canvas.width, height: canvas.height };
  }, { canvasId: CANVAS_ELEMENT_ID });
}

export async function getPixelColor(page, x, y) {
  const { width, height } = await getCanvasDimensions(page);

  if (x < 0 || y < 0 || x >= width || y >= height) {
    throw new Error(
      `Pixel coordinates (${x}, ${y}) out of canvas bounds (${width}x${height})`,
    );
  }

  return page.evaluate(({ canvasId, pixelX, pixelY }) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas) {
      throw new Error(`Canvas #${canvasId} not found`);
    }

    const context = canvas.getContext("2d");
    const { data } = context.getImageData(pixelX, pixelY, 1, 1);

    return { r: data[0], g: data[1], b: data[2] };
  }, { canvasId: CANVAS_ELEMENT_ID, pixelX: x, pixelY: y });
}

export async function getDefaultStatusSamplePoint(page) {
  const { width, height } = await getCanvasDimensions(page);
  return getStatusRectSamplePoint({ canvasWidth: width, canvasHeight: height });
}

export async function getDefaultValidationBannerSamplePoint(page) {
  const { width, height } = await getCanvasDimensions(page);
  return getValidationBannerSamplePoint({ canvasWidth: width, canvasHeight: height });
}

async function isTargetBlockVisible(page, canvasWidth, canvasHeight) {
  const elapsedMs = await getRendererElapsedMs(page);
  const targetLayout = computeTargetPosition({
    elapsedMs,
    canvasWidth,
    canvasHeight,
  });
  const interiorSamples = [
    { x: Math.floor(targetLayout.centerX), y: Math.floor(targetLayout.centerY) },
    { x: Math.floor(targetLayout.x + targetLayout.width * 0.25), y: Math.floor(targetLayout.y + targetLayout.height * 0.5) },
    { x: Math.floor(targetLayout.x + targetLayout.width * 0.75), y: Math.floor(targetLayout.y + targetLayout.height * 0.5) },
  ];
  const samplePoints = [
    ...interiorSamples,
    ...getTargetSamplePointsOnCanvas({ canvasWidth, canvasHeight, elapsedMs }),
  ];
  const seen = new Set();

  for (const point of samplePoints) {
    const key = `${point.x},${point.y}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);

    if (point.x < 0 || point.y < 0 || point.x >= canvasWidth || point.y >= canvasHeight) {
      continue;
    }

    const color = await getPixelColor(page, point.x, point.y);
    if (colorsMatch(color, RGB_TARGET)) {
      return true;
    }
  }

  return false;
}

function isStatusReady(color) {
  return colorsMatch(color, RGB_ACTIVE) || colorsMatch(color, RGB_INACTIVE);
}

export async function isTargetReady(page) {
  const { width, height } = await getCanvasDimensions(page);
  const statusPoint = getStatusRectSamplePoint({ canvasWidth: width, canvasHeight: height });
  const statusColor = await getPixelColor(page, statusPoint.x, statusPoint.y);

  if (!isStatusReady(statusColor)) {
    return false;
  }

  return isTargetBlockVisible(page, width, height);
}

export async function waitUntilTargetReady(page, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (await isTargetReady(page)) {
      logger.info("canvas target ready");
      return;
    }

    await sleep(pollIntervalMs);
  }

  const { width, height } = await getCanvasDimensions(page);
  const statusPoint = getStatusRectSamplePoint({ canvasWidth: width, canvasHeight: height });
  const statusColor = await getPixelColor(page, statusPoint.x, statusPoint.y);

  const errorMessage =
    `Canvas target not ready within ${timeoutMs}ms at status sample (${statusPoint.x}, ${statusPoint.y}); ` +
    `status color ${formatRgb(statusColor)}`;
  logger.error(errorMessage);
  throw new Error(errorMessage);
}

export async function waitUntilColorChanges(page, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const expected = options.expected;

  if (!expected) {
    const errorMessage = "waitUntilColorChanges requires an expected color";
    logger.error(errorMessage);
    throw new Error(errorMessage);
  }

  let x = options.x;
  let y = options.y;

  if (x === undefined || y === undefined) {
    const samplePoint = await getDefaultStatusSamplePoint(page);
    x = samplePoint.x;
    y = samplePoint.y;
  }

  const deadline = Date.now() + timeoutMs;
  let sawFromColor = options.from === undefined;

  while (Date.now() < deadline) {
    const actual = await getPixelColor(page, x, y);

    if (options.from !== undefined && !sawFromColor) {
      if (colorsMatch(actual, options.from)) {
        sawFromColor = true;
      }
    } else if (colorsMatch(actual, expected)) {
      if (options.from === undefined || sawFromColor) {
        const fromLabel =
          options.from !== undefined ? formatRgb(normalizeColor(options.from)) : "any";
        logger.info(
          `pixel transition at (${x}, ${y}): ${fromLabel} -> ${formatRgb(expected)}`,
        );
        return;
      }
    }

    await sleep(pollIntervalMs);
  }

  const actual = await getPixelColor(page, x, y);
  const fromMessage =
    options.from !== undefined && !sawFromColor
      ? `; never observed from color ${normalizeColor(options.from)}`
      : "";

  const errorMessage =
    `Pixel did not transition to ${formatRgb(normalizeColor(expected))} within ${timeoutMs}ms at (${x}, ${y}); ` +
    `actual ${formatRgb(actual)}${fromMessage}`;
  logger.error(errorMessage);
  throw new Error(errorMessage);
}

export async function waitUntilValidationBanner(page, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const expected = options.expected ?? RGB_VALIDATION_BANNER;

  let x = options.x;
  let y = options.y;

  if (x === undefined || y === undefined) {
    const samplePoint = await getDefaultValidationBannerSamplePoint(page);
    x = samplePoint.x;
    y = samplePoint.y;
  }

  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const actual = await getPixelColor(page, x, y);
    if (colorsMatch(actual, expected)) {
      logger.info(
        `validation banner appeared at (${x}, ${y}): ${formatRgb(expected)}`,
      );
      return;
    }

    await sleep(pollIntervalMs);
  }

  const actual = await getPixelColor(page, x, y);

  const errorMessage =
    `Validation banner did not appear within ${timeoutMs}ms at (${x}, ${y}); ` +
    `expected ${formatRgb(expected)}, actual ${formatRgb(actual)}`;
  logger.error(errorMessage);
  throw new Error(errorMessage);
}
