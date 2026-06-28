import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createFibonacciDelayResolver,
  DEFAULT_FIBONACCI_MAX_DELAY_MS,
  DEFAULT_FIBONACCI_SEED_MS,
  generateFibonacciDelaySequence,
  getFibonacciDelayMs,
} from "../../helpers/fibonacci.js";

describe("getFibonacciDelayMs", () => {
  it("generates the default sequence for indices 0 through 5", () => {
    const expected = [1000, 1000, 2000, 3000, 5000, 8000];

    for (let index = 0; index < expected.length; index += 1) {
      assert.equal(getFibonacciDelayMs(index), expected[index]);
    }
  });

  it("holds the maximum delay at 8000 ms for later indices", () => {
    assert.equal(getFibonacciDelayMs(6), DEFAULT_FIBONACCI_MAX_DELAY_MS);
    assert.equal(getFibonacciDelayMs(7), DEFAULT_FIBONACCI_MAX_DELAY_MS);
  });

  it("supports a custom seed value", () => {
    const expected = [500, 500, 1000, 1500, 2500, 4000];

    for (let index = 0; index < expected.length; index += 1) {
      assert.equal(getFibonacciDelayMs(index, { seedMs: 500 }), expected[index]);
    }
  });

  it("caps growth at a custom maximum delay", () => {
    assert.equal(getFibonacciDelayMs(0, { maxDelayMs: 3000 }), 1000);
    assert.equal(getFibonacciDelayMs(1, { maxDelayMs: 3000 }), 1000);
    assert.equal(getFibonacciDelayMs(2, { maxDelayMs: 3000 }), 2000);
    assert.equal(getFibonacciDelayMs(3, { maxDelayMs: 3000 }), 3000);
    assert.equal(getFibonacciDelayMs(4, { maxDelayMs: 3000 }), 3000);
    assert.equal(getFibonacciDelayMs(5, { maxDelayMs: 3000 }), 3000);
  });
});

describe("generateFibonacciDelaySequence", () => {
  it("returns the first six default delays", () => {
    assert.deepEqual(generateFibonacciDelaySequence(6), [
      1000,
      1000,
      2000,
      3000,
      5000,
      8000,
    ]);
  });
});

describe("createFibonacciDelayResolver", () => {
  it("returns delays for resolveDelayMs-style context objects", () => {
    const resolveDelayMs = createFibonacciDelayResolver();

    assert.equal(resolveDelayMs({ index: 0 }), DEFAULT_FIBONACCI_SEED_MS);
    assert.equal(resolveDelayMs({ index: 2 }), 2000);
    assert.equal(resolveDelayMs({ index: 5 }), DEFAULT_FIBONACCI_MAX_DELAY_MS);
  });

  it("forwards custom options to the delay generator", () => {
    const resolveDelayMs = createFibonacciDelayResolver({ seedMs: 100, maxDelayMs: 800 });

    assert.deepEqual(
      [0, 1, 2].map((index) => resolveDelayMs({ index })),
      [100, 100, 200],
    );
  });
});
