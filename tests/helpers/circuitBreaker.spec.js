import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CIRCUIT_STATE_CLOSED,
  CIRCUIT_STATE_OPEN,
  createCircuitBreaker,
  createTransientError,
  DEFAULT_FAILURE_THRESHOLD,
  FAILURE_REASON_COORDINATE_DRIFT,
  FAILURE_REASON_REPAINT_LAG,
  FAILURE_REASON_RENDERING_FAILURE,
  FAILURE_REASON_STALE_FRAME,
  isCircuitOpenError,
  isTransientAutomationError,
  runProtectedMouseAction,
} from "../../helpers/circuitBreaker.js";

describe("createCircuitBreaker", () => {
  it("succeeds on the first attempt", async () => {
    const breaker = createCircuitBreaker();
    const result = await breaker.run(async () => "ok");

    assert.equal(result, "ok");
    assert.equal(breaker.getState(), CIRCUIT_STATE_CLOSED);
    assert.equal(breaker.getAttemptCount(), 0);
  });

  it("retries transient errors until success", async () => {
    const delays = [];
    let attempts = 0;
    const breaker = createCircuitBreaker({
      failureThreshold: 4,
      resolveDelayMs: ({ index }) => {
        delays.push(index);
        return 0;
      },
    });

    const result = await breaker.run(async () => {
      attempts += 1;
      if (attempts < 3) {
        throw createTransientError(FAILURE_REASON_REPAINT_LAG, "not ready yet");
      }

      return "recovered";
    });

    assert.equal(result, "recovered");
    assert.equal(attempts, 3);
    assert.deepEqual(delays, [0, 1]);
    assert.equal(breaker.getState(), CIRCUIT_STATE_CLOSED);
    assert.equal(breaker.getAttemptCount(), 0);
  });

  it("opens the circuit after reaching the failure threshold", async () => {
    const breaker = createCircuitBreaker({
      failureThreshold: 3,
      resolveDelayMs: () => 0,
    });

    await assert.rejects(
      () =>
        breaker.run(async () => {
          throw createTransientError(FAILURE_REASON_STALE_FRAME, "still stale");
        }),
      (error) => {
        assert.ok(isCircuitOpenError(error));
        assert.equal(error.attemptCount, 3);
        assert.equal(error.lastReason, FAILURE_REASON_STALE_FRAME);
        assert.equal(error.failures.length, 3);
        assert.equal(error.cause.reason, FAILURE_REASON_STALE_FRAME);
        return true;
      },
    );

    assert.equal(breaker.getState(), CIRCUIT_STATE_OPEN);
    assert.equal(breaker.getAttemptCount(), 3);
  });

  it("uses resolveDelayMs indices for Fibonacci backoff scheduling", async () => {
    const delayIndices = [];
    let attempts = 0;

    const breaker = createCircuitBreaker({
      failureThreshold: 4,
      resolveDelayMs: ({ index }) => {
        delayIndices.push(index);
        return 0;
      },
      onRetry: () => {},
    });

    await breaker.run(async () => {
      attempts += 1;
      if (attempts < 3) {
        throw createTransientError(FAILURE_REASON_RENDERING_FAILURE, "render lag");
      }

      return "done";
    });

    assert.deepEqual(delayIndices, [0, 1]);
  });

  it("resets failure count after success", async () => {
    let attempts = 0;
    const breaker = createCircuitBreaker({
      failureThreshold: DEFAULT_FAILURE_THRESHOLD,
      resolveDelayMs: () => 0,
    });

    await breaker.run(async () => {
      attempts += 1;
      if (attempts === 1 || attempts === 2) {
        throw createTransientError(FAILURE_REASON_REPAINT_LAG, "retry once");
      }

      return "first-success";
    });

    assert.equal(breaker.getAttemptCount(), 0);

    const secondResult = await breaker.run(async () => "second-success");
    assert.equal(secondResult, "second-success");
    assert.equal(breaker.getAttemptCount(), 0);
  });

  it("propagates non-transient errors immediately", async () => {
    const breaker = createCircuitBreaker({ resolveDelayMs: () => 0 });

    await assert.rejects(
      () =>
        breaker.run(async () => {
          throw new Error("programmer error");
        }),
      /programmer error/,
    );

    assert.equal(breaker.getAttemptCount(), 0);
    assert.equal(breaker.getFailures().length, 0);
  });

  it("reset clears open state and failure history", async () => {
    const breaker = createCircuitBreaker({
      failureThreshold: 1,
      resolveDelayMs: () => 0,
    });

    await assert.rejects(() =>
      breaker.run(async () => {
        throw createTransientError(FAILURE_REASON_STALE_FRAME, "stale");
      }),
    );

    assert.equal(breaker.getState(), CIRCUIT_STATE_OPEN);
    breaker.reset();
    assert.equal(breaker.getState(), CIRCUIT_STATE_CLOSED);
    assert.equal(breaker.getAttemptCount(), 0);
    assert.deepEqual(breaker.getFailures(), []);
  });
});

describe("runProtectedMouseAction", () => {
  it("maps validate failures to repaint lag", async () => {
    const breaker = createCircuitBreaker({
      failureThreshold: 1,
      resolveDelayMs: () => 0,
    });

    const page = {};

    await assert.rejects(
      () =>
        runProtectedMouseAction(page, breaker, {
          validate: async () => {
            throw createTransientError(FAILURE_REASON_REPAINT_LAG, "canvas not painted");
          },
        }),
      (error) => {
        assert.ok(isCircuitOpenError(error));
        assert.equal(error.lastReason, FAILURE_REASON_REPAINT_LAG);
        return true;
      },
    );
  });

  it("maps coordinate resolution failures to rendering failure", async () => {
    const breaker = createCircuitBreaker({
      failureThreshold: 1,
      resolveDelayMs: () => 0,
    });

    const page = {};

    await assert.rejects(
      () =>
        runProtectedMouseAction(page, breaker, {
          validate: async () => {},
          recalculatePosition: async () => {
            throw createTransientError(
              FAILURE_REASON_RENDERING_FAILURE,
              "bounding box not available",
            );
          },
        }),
      (error) => {
        assert.ok(isCircuitOpenError(error));
        assert.equal(error.lastReason, FAILURE_REASON_RENDERING_FAILURE);
        return true;
      },
    );
  });

  it("wraps default validate timeouts as repaint lag", async () => {
    const breaker = createCircuitBreaker({
      failureThreshold: 1,
      resolveDelayMs: () => 0,
    });

    const page = {};

    await assert.rejects(
      () =>
        runProtectedMouseAction(page, breaker, {
          validateTimeoutMs: 1,
        }),
      (error) => {
        assert.ok(isCircuitOpenError(error));
        assert.equal(error.lastReason, FAILURE_REASON_REPAINT_LAG);
        return true;
      },
    );
  });

  it("maps verify failures to stale frame", async () => {
    const breaker = createCircuitBreaker({
      failureThreshold: 1,
      resolveDelayMs: () => 0,
    });

    const page = { mouse: { click: async () => {} } };

    await assert.rejects(
      () =>
        runProtectedMouseAction(page, breaker, {
          validate: async () => {},
          recalculatePosition: async () => ({ x: 10, y: 20 }),
          verify: async () => {
            throw createTransientError(FAILURE_REASON_STALE_FRAME, "stale after click");
          },
        }),
      (error) => {
        assert.ok(isCircuitOpenError(error));
        assert.equal(error.lastReason, FAILURE_REASON_STALE_FRAME);
        return true;
      },
    );
  });

  it("maps unexpected verify errors to coordinate drift", async () => {
    const breaker = createCircuitBreaker({
      failureThreshold: 1,
      resolveDelayMs: () => 0,
    });

    const page = { mouse: { click: async () => {} } };
    let clicked = false;

    await assert.rejects(
      () =>
        runProtectedMouseAction(page, breaker, {
          validate: async () => {},
          recalculatePosition: async () => ({ x: 5, y: 6 }),
          act: async ({ recalculatePosition }) => {
            const { x, y } = await recalculatePosition();
            clicked = true;
            assert.equal(x, 5);
            assert.equal(y, 6);
            return { x, y };
          },
          verify: async () => {
            throw new Error("unexpected post-check failure");
          },
        }),
      (error) => {
        assert.ok(isCircuitOpenError(error));
        assert.equal(error.lastReason, FAILURE_REASON_COORDINATE_DRIFT);
        return true;
      },
    );

    assert.equal(clicked, true);
  });

  it("recalculates coordinates immediately before the default click", async () => {
    const breaker = createCircuitBreaker({ resolveDelayMs: () => 0 });
    let recalcBeforeClick = false;
    let clicked = false;
    const page = {
      mouse: {
        click: async () => {
          clicked = true;
        },
      },
    };

    await runProtectedMouseAction(page, breaker, {
      validate: async () => {},
      recalculatePosition: async () => {
        recalcBeforeClick = !clicked;
        return { x: 1, y: 2 };
      },
      verify: async () => {},
    });

    assert.equal(recalcBeforeClick, true);
    assert.equal(clicked, true);
  });

  it("returns click coordinates on success", async () => {
    const breaker = createCircuitBreaker({ resolveDelayMs: () => 0 });
    const page = { mouse: { click: async () => {} } };

    const result = await runProtectedMouseAction(page, breaker, {
      validate: async () => {},
      recalculatePosition: async () => ({ x: 42, y: 84 }),
      verify: async () => {},
    });

    assert.deepEqual(result, { x: 42, y: 84 });
  });
});

describe("createTransientError", () => {
  it("creates a transient automation error with reason", () => {
    const error = createTransientError(FAILURE_REASON_REPAINT_LAG, "lagging");

    assert.ok(isTransientAutomationError(error));
    assert.equal(error.reason, FAILURE_REASON_REPAINT_LAG);
    assert.equal(error.transient, true);
  });
});
