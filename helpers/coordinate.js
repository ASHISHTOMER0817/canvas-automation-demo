import {
  computeTargetPosition,
  DEFAULT_TARGET_MOVEMENT_SPEED,
  getGridSpacing,
  getStatusRectCenter,
  CANVAS_ELEMENT_ID,
} from "../public/canvasLayout.js";
import { createLogger } from "../app/logger.js";
import { getCanvasDimensions, getRendererElapsedMs } from "./pixel.js";

export { getRendererElapsedMs };

const logger = createLogger("coordinate");

export const COORDINATE_TARGET = Object.freeze({
  STATUS_RECT_CENTER: "statusRectCenter",
  TARGET_CENTER: "targetCenter",
  CANVAS_POINT: "canvasPoint",
});

export function getCanvasGrid({ canvasWidth, canvasHeight }) {
  const spacing = getGridSpacing({ canvasWidth, canvasHeight });

  return {
    spacing,
    columns: Math.floor(canvasWidth / spacing),
    rows: Math.floor(canvasHeight / spacing),
  };
}

export function getTargetCenterPoint({
  elapsedMs,
  canvasWidth,
  canvasHeight,
  targetMovementSpeed = DEFAULT_TARGET_MOVEMENT_SPEED,
}) {
  const { centerX, centerY } = computeTargetPosition({
    elapsedMs,
    canvasWidth,
    canvasHeight,
    targetMovementSpeed,
  });

  return { x: centerX, y: centerY };
}

export function canvasPointToMouse({
  canvasX,
  canvasY,
  boundingBox,
  canvasWidth,
  canvasHeight,
}) {
  const scaleX = boundingBox.width / canvasWidth;
  const scaleY = boundingBox.height / canvasHeight;

  return {
    x: boundingBox.x + canvasX * scaleX,
    y: boundingBox.y + canvasY * scaleY,
  };
}

export async function getCanvasBoundingBox(page) {
  const boundingBox = await page.evaluate(({ canvasId }) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas) {
      return null;
    }

    return canvas.getBoundingClientRect();
  }, { canvasId: CANVAS_ELEMENT_ID });

  if (!boundingBox) {
    const errorMessage = `Canvas #${CANVAS_ELEMENT_ID} bounding box not available`;
    logger.error(errorMessage);
    throw new Error(errorMessage);
  }

  return {
    x: boundingBox.x,
    y: boundingBox.y,
    width: boundingBox.width,
    height: boundingBox.height,
  };
}

async function resolveCanvasPoint(page, options = {}) {
  const { width, height } = await getCanvasDimensions(page);
  const target = options.target ?? COORDINATE_TARGET.TARGET_CENTER;

  if (target === COORDINATE_TARGET.CANVAS_POINT) {
    if (options.x === undefined || options.y === undefined) {
      throw new Error("canvasPoint target requires x and y options");
    }

    return { canvasX: options.x, canvasY: options.y, canvasWidth: width, canvasHeight: height };
  }

  if (target === COORDINATE_TARGET.STATUS_RECT_CENTER) {
    const center = getStatusRectCenter({ canvasWidth: width, canvasHeight: height });
    return { canvasX: center.x, canvasY: center.y, canvasWidth: width, canvasHeight: height };
  }

  if (target === COORDINATE_TARGET.TARGET_CENTER) {
    const elapsedMs = options.elapsedMs ?? await getRendererElapsedMs(page);
    const center = getTargetCenterPoint({
      elapsedMs,
      canvasWidth: width,
      canvasHeight: height,
      targetMovementSpeed: options.targetMovementSpeed,
    });

    return { canvasX: center.x, canvasY: center.y, canvasWidth: width, canvasHeight: height };
  }

  throw new Error(`Unknown coordinate target: ${target}`);
}

export async function canvasToMouse(page, options = {}) {
  const target = options.target ?? COORDINATE_TARGET.TARGET_CENTER;
  const { canvasX, canvasY, canvasWidth, canvasHeight } = await resolveCanvasPoint(page, options);
  const boundingBox = await getCanvasBoundingBox(page);

  const mouse = canvasPointToMouse({
    canvasX,
    canvasY,
    boundingBox,
    canvasWidth,
    canvasHeight,
  });

  logger.info(
    `target=${target} canvas=(${canvasX},${canvasY}) mouse=(${mouse.x.toFixed(1)},${mouse.y.toFixed(1)}) ` +
      `canvasSize=${canvasWidth}x${canvasHeight}`,
  );

  return mouse;
}

export async function getTargetMousePosition(page, options = {}) {
  return canvasToMouse(page, {
    ...options,
    target: COORDINATE_TARGET.TARGET_CENTER,
  });
}

export async function getStatusRectMousePosition(page) {
  return canvasToMouse(page, {
    target: COORDINATE_TARGET.STATUS_RECT_CENTER,
  });
}
