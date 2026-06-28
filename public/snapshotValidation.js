export const MAX_VALID_BALANCE = 999_999;

export const SNAPSHOT_FIELDS = Object.freeze({
  ACTIVE: "active",
  BALANCE: "balance",
  TIMESTAMP: "timestamp",
});

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateActive(value) {
  if (typeof value !== "boolean") {
    return "active must be a boolean";
  }

  return null;
}

function validateBalance(value) {
  if (typeof value !== "number") {
    return "balance must be a number";
  }

  if (!Number.isFinite(value)) {
    return "balance must be a finite number";
  }

  if (!Number.isInteger(value)) {
    return "balance must be an integer";
  }

  if (value < 0) {
    return "balance must be non-negative";
  }

  if (value > MAX_VALID_BALANCE) {
    return `balance must not exceed ${MAX_VALID_BALANCE}`;
  }

  return null;
}

function validateTimestamp(value) {
  if (typeof value !== "number") {
    return "timestamp must be a number";
  }

  if (!Number.isFinite(value)) {
    return "timestamp must be a finite number";
  }

  return null;
}

export function validateSnapshot(value) {
  if (!isPlainObject(value)) {
    return { ok: false, reason: "snapshot must be a plain object" };
  }

  const requiredFields = Object.values(SNAPSHOT_FIELDS);
  for (const field of requiredFields) {
    if (!(field in value)) {
      return { ok: false, reason: `missing required field: ${field}` };
    }
  }

  const activeError = validateActive(value[SNAPSHOT_FIELDS.ACTIVE]);
  if (activeError) {
    return { ok: false, reason: activeError };
  }

  const balanceError = validateBalance(value[SNAPSHOT_FIELDS.BALANCE]);
  if (balanceError) {
    return { ok: false, reason: balanceError };
  }

  const timestampError = validateTimestamp(value[SNAPSHOT_FIELDS.TIMESTAMP]);
  if (timestampError) {
    return { ok: false, reason: timestampError };
  }

  return {
    ok: true,
    snapshot: {
      active: value[SNAPSHOT_FIELDS.ACTIVE],
      balance: value[SNAPSHOT_FIELDS.BALANCE],
      timestamp: value[SNAPSHOT_FIELDS.TIMESTAMP],
    },
  };
}
