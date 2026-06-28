import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  MAX_VALID_BALANCE,
  validateSnapshot,
} from "../../public/snapshotValidation.js";

describe("validateSnapshot", () => {
  it("accepts a valid snapshot", () => {
    const snapshot = { active: true, balance: 120, timestamp: 1_719_500_000_000 };

    const result = validateSnapshot(snapshot);

    assert.equal(result.ok, true);
    assert.deepEqual(result.snapshot, snapshot);
  });

  it("accepts balance at MAX_VALID_BALANCE", () => {
    const result = validateSnapshot({
      active: false,
      balance: MAX_VALID_BALANCE,
      timestamp: 0,
    });

    assert.equal(result.ok, true);
    assert.equal(result.snapshot.balance, MAX_VALID_BALANCE);
  });

  it("rejects inflated numeric balance", () => {
    const result = validateSnapshot({
      active: true,
      balance: 10_000_000,
      timestamp: 1,
    });

    assert.equal(result.ok, false);
    assert.match(result.reason, /balance must not exceed/);
  });

  it("rejects balance parsed from scientific notation (1e+7)", () => {
    const result = validateSnapshot({
      active: true,
      balance: 1e7,
      timestamp: 1,
    });

    assert.equal(result.ok, false);
    assert.match(result.reason, /balance must not exceed/);
  });

  it("rejects non-numeric balance", () => {
    const result = validateSnapshot({
      active: true,
      balance: "120",
      timestamp: 1,
    });

    assert.equal(result.ok, false);
    assert.match(result.reason, /balance must be a number/);
  });

  it("rejects missing fields", () => {
    const result = validateSnapshot({ active: true, balance: 1 });

    assert.equal(result.ok, false);
    assert.match(result.reason, /missing required field: timestamp/);
  });

  it("rejects NaN balance", () => {
    const result = validateSnapshot({
      active: true,
      balance: Number.NaN,
      timestamp: 1,
    });

    assert.equal(result.ok, false);
    assert.match(result.reason, /finite/);
  });

  it("rejects Infinity balance", () => {
    const result = validateSnapshot({
      active: true,
      balance: Number.POSITIVE_INFINITY,
      timestamp: 1,
    });

    assert.equal(result.ok, false);
    assert.match(result.reason, /finite/);
  });

  it("rejects non-boolean active", () => {
    const result = validateSnapshot({
      active: 1,
      balance: 0,
      timestamp: 1,
    });

    assert.equal(result.ok, false);
    assert.match(result.reason, /active must be a boolean/);
  });

  it("rejects non-object root value", () => {
    const result = validateSnapshot(null);

    assert.equal(result.ok, false);
    assert.match(result.reason, /plain object/);
  });
});
