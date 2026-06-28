import { runStepsWithDynamicOffset } from "./offset.js";
import { createLogger } from "../app/logger.js";
import { sleep } from "./sleep.js";

const logger = createLogger("playwright");

export const INTERACTION_TYPE_MOVE = "move";
export const INTERACTION_TYPE_HOVER = "hover";
export const INTERACTION_TYPE_CLICK = "click";
export const INTERACTION_TYPE_DRAG = "drag";

export const DRAG_DIRECTION = Object.freeze({
  RIGHT: { dx: 1, dy: 0 },
  LEFT: { dx: -1, dy: 0 },
  UP: { dx: 0, dy: -1 },
  DOWN: { dx: 0, dy: 1 },
});

export const DEFAULT_STEP_DELAY_MS = 0;
export const DEFAULT_HOVER_MS = 100;

function delay(ms) {
  return sleep(ms);
}

function isValidDragDirection(direction) {
  return (
    direction &&
    typeof direction.dx === "number" &&
    typeof direction.dy === "number" &&
    (direction.dx !== 0 || direction.dy !== 0)
  );
}

function validateDragStep(step) {
  const drag = step.drag;
  if (!drag) {
    throw new Error("Drag step requires drag options: { distancePx, direction, steps }");
  }

  if (typeof drag.distancePx !== "number" || drag.distancePx <= 0) {
    throw new Error("Drag step requires a positive numeric distancePx");
  }

  if (!Number.isInteger(drag.steps) || drag.steps < 1) {
    throw new Error("Drag step requires a positive integer steps count");
  }

  if (!isValidDragDirection(drag.direction)) {
    throw new Error("Drag step requires a valid direction with non-zero dx or dy");
  }
}

export function createMoveStep(options = {}) {
  return {
    type: INTERACTION_TYPE_MOVE,
    ...options,
  };
}

export function createHoverStep(options = {}) {
  return {
    type: INTERACTION_TYPE_HOVER,
    hoverMs: options.hoverMs ?? DEFAULT_HOVER_MS,
    ...options,
  };
}

export function createClickStep(options = {}) {
  return {
    type: INTERACTION_TYPE_CLICK,
    ...options,
  };
}

export function createDragStep({ distancePx, direction, steps, ...rest } = {}) {
  const step = {
    type: INTERACTION_TYPE_DRAG,
    drag: { distancePx, direction, steps },
    ...rest,
  };

  validateDragStep(step);
  return step;
}

export async function executeInteractionStep(page, step, recalculatePosition) {
  const { x, y } = await recalculatePosition();

  switch (step.type) {
    case INTERACTION_TYPE_MOVE:
      await page.mouse.move(x, y);
      logger.info(`mouse move to (${x}, ${y})`);
      return { x, y };

    case INTERACTION_TYPE_HOVER: {
      const hoverMs = step.hoverMs ?? DEFAULT_HOVER_MS;
      await page.mouse.move(x, y);
      if (hoverMs > 0) {
        await delay(hoverMs);
      }
      logger.info(`mouse hover at (${x}, ${y}) for ${hoverMs}ms`);
      return { x, y };
    }

    case INTERACTION_TYPE_CLICK:
      await page.mouse.click(x, y);
      logger.info(`mouse click at (${x}, ${y})`);
      return { x, y };

    case INTERACTION_TYPE_DRAG: {
      validateDragStep(step);
      const { distancePx, direction, steps } = step.drag;

      await page.mouse.move(x, y);
      await page.mouse.down();

      for (let stepIndex = 1; stepIndex <= steps; stepIndex += 1) {
        const progress = stepIndex / steps;
        await page.mouse.move(
          x + direction.dx * distancePx * progress,
          y + direction.dy * distancePx * progress,
        );
      }

      await page.mouse.up();
      const endX = x + direction.dx * distancePx;
      const endY = y + direction.dy * distancePx;
      logger.info(
        `mouse drag from (${x}, ${y}) to (${endX}, ${endY}) ` +
          `distance=${distancePx}px steps=${steps}`,
      );
      return { x: endX, y: endY };
    }

    default: {
      const errorMessage = `Unknown interaction step type: ${step.type}`;
      logger.error(errorMessage);
      throw new Error(errorMessage);
    }
  }
}

export async function runInteractionSequence(page, steps, options = {}) {
  const defaultDelayMs = options.defaultDelayMs ?? DEFAULT_STEP_DELAY_MS;
  let lastPosition = null;

  logger.info(`interaction sequence started (${steps.length} steps)`);

  await runStepsWithDynamicOffset(
    page,
    steps.map((step) => async ({ recalculatePosition }) => {
      lastPosition = await executeInteractionStep(page, step, recalculatePosition);

      const delayAfterMs =
        step.delayAfterMs !== undefined ? step.delayAfterMs : defaultDelayMs;

      if (delayAfterMs > 0) {
        await delay(delayAfterMs);
      }
    }),
    options,
  );

  logger.info(`interaction sequence completed at (${lastPosition?.x ?? 0}, ${lastPosition?.y ?? 0})`);

  return lastPosition ?? { x: 0, y: 0 };
}
