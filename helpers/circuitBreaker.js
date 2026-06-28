import { createPositionRecalculator } from "./offset.js";

import { createFibonacciDelayResolver } from "./fibonacci.js";

import { isTargetReady, waitUntilTargetReady } from "./pixel.js";

import { sleep } from "./sleep.js";

import { createLogger } from "../app/logger.js";



const logger = createLogger("circuit-breaker");



export const CIRCUIT_STATE_CLOSED = "closed";

export const CIRCUIT_STATE_OPEN = "open";



export const FAILURE_REASON_STALE_FRAME = "stale_frame";

export const FAILURE_REASON_REPAINT_LAG = "repaint_lag";

export const FAILURE_REASON_COORDINATE_DRIFT = "coordinate_drift";

export const FAILURE_REASON_RENDERING_FAILURE = "rendering_failure";



export const DEFAULT_FAILURE_THRESHOLD = 6;

export const DEFAULT_VALIDATE_TIMEOUT_MS = 2000;



export const TRANSIENT_AUTOMATION_ERROR_NAME = "TransientAutomationError";

export const CIRCUIT_OPEN_ERROR_NAME = "CircuitOpenError";



export function createTransientAutomationError(reason, message, cause) {

  const error = new Error(message, cause ? { cause } : undefined);

  error.name = TRANSIENT_AUTOMATION_ERROR_NAME;

  error.reason = reason;

  error.transient = true;

  return error;

}



export function isTransientAutomationError(error) {

  return error?.name === TRANSIENT_AUTOMATION_ERROR_NAME && error?.transient === true;

}



export function createCircuitOpenError(message, { attemptCount, failures, lastReason, cause } = {}) {

  const error = new Error(message, cause ? { cause } : undefined);

  error.name = CIRCUIT_OPEN_ERROR_NAME;

  error.attemptCount = attemptCount;

  error.failures = failures;

  error.lastReason = lastReason;

  return error;

}



export function isCircuitOpenError(error) {

  return error?.name === CIRCUIT_OPEN_ERROR_NAME;

}



export function createTransientError(reason, message, cause) {

  return createTransientAutomationError(reason, message, cause);

}



function defaultIsTransientError(error) {

  return isTransientAutomationError(error);

}



function defaultOnRetry({ attemptIndex, reason, delayMs }) {

  logger.warn(`retry attempt ${attemptIndex + 1}: reason=${reason} delayMs=${delayMs}`);

}



export function createCircuitBreaker(options = {}) {

  const failureThreshold = options.failureThreshold ?? DEFAULT_FAILURE_THRESHOLD;

  const resolveDelayMs = options.resolveDelayMs ?? createFibonacciDelayResolver();

  const isTransientError = options.isTransientError ?? defaultIsTransientError;

  const onRetry = options.onRetry ?? defaultOnRetry;



  let state = CIRCUIT_STATE_CLOSED;

  let consecutiveFailures = 0;

  const failures = [];



  function recordFailure(error) {

    consecutiveFailures += 1;

    failures.push({

      reason: error.reason ?? "unknown",

      message: error.message,

      atMs: Date.now(),

    });

  }



  function reset() {

    state = CIRCUIT_STATE_CLOSED;

    consecutiveFailures = 0;

    failures.length = 0;

  }



  async function run(fn, context = {}) {

    for (let attemptIndex = 0; ; attemptIndex += 1) {

      try {

        const result = await fn({ attemptIndex, ...context });

        consecutiveFailures = 0;

        state = CIRCUIT_STATE_CLOSED;

        return result;

      } catch (error) {

        if (!isTransientError(error)) {

          logger.error(`non-transient error: ${error.message}`);

          throw error;

        }



        recordFailure(error);



        if (consecutiveFailures >= failureThreshold) {

          state = CIRCUIT_STATE_OPEN;

          const circuitMessage =

            `Circuit opened after ${consecutiveFailures} consecutive transient failures; ` +

            `last reason: ${error.reason ?? "unknown"}`;

          logger.error(circuitMessage);

          throw createCircuitOpenError(circuitMessage, {

            attemptCount: consecutiveFailures,

            failures: [...failures],

            lastReason: error.reason ?? "unknown",

            cause: error,

          });

        }



        const delayMs = resolveDelayMs({ index: attemptIndex });

        onRetry({

          attemptIndex,

          reason: error.reason ?? "unknown",

          delayMs,

        });

        await sleep(delayMs);

      }

    }

  }



  return {

    run,

    getState: () => state,

    getAttemptCount: () => consecutiveFailures,

    getFailures: () => [...failures],

    reset,

  };

}



export async function runProtectedMouseAction(page, circuitBreaker, options = {}) {

  const validateTimeoutMs = options.validateTimeoutMs ?? DEFAULT_VALIDATE_TIMEOUT_MS;



  const validate =

    options.validate ??

    (async () => {

      try {

        await waitUntilTargetReady(page, { timeoutMs: validateTimeoutMs });

      } catch (error) {

        throw createTransientError(

          FAILURE_REASON_REPAINT_LAG,

          `Canvas target not ready during protected action validation: ${error.message}`,

          error,

        );

      }

    });



  const recalculatePosition =

    options.recalculatePosition ??

    createPositionRecalculator(page, options.coordinateOptions);



  const resolvePosition = async () => {

    try {

      return await recalculatePosition();

    } catch (error) {

      throw createTransientError(

        FAILURE_REASON_RENDERING_FAILURE,

        `Failed to recalculate target mouse coordinates: ${error.message}`,

        error,

      );

    }

  };



  const act =

    options.act ??

    (async ({ recalculatePosition: recalculate }) => {

      const { x, y } = await recalculate();

      await page.mouse.click(x, y);

      return { x, y };

    });



  const verify =

    options.verify ??

    (async () => {

      const ready = await isTargetReady(page);

      if (!ready) {

        throw createTransientError(

          FAILURE_REASON_STALE_FRAME,

          "Canvas target not ready after protected mouse action",

        );

      }

    });



  return circuitBreaker.run(async () => {

    await validate();



    const { x, y } = await act({ recalculatePosition: resolvePosition });



    try {

      await verify();

    } catch (error) {

      if (isTransientAutomationError(error)) {

        throw error;

      }



      throw createTransientError(

        FAILURE_REASON_COORDINATE_DRIFT,

        `Protected mouse action post-condition failed: ${error.message}`,

        error,

      );

    }



    return { x, y };

  });

}


