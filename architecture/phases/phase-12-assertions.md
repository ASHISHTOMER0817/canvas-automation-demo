# Phase 12: Assertions

> [← Overview](../README.md) | Previous: [Phase 11: Corrupted Packets](phase-11-corrupted-packet-injection.md) | Next: [Phase 13: Logging](phase-13-logging.md)

## Objective

Build reusable assertions so tests read like business scenarios instead of implementation details.

## Deliverables

- Reusable assertion helpers (`helpers/assertions.js`)

## Responsibilities

Examples:

- `assertCanvasReady()`
- `assertStateTransition()`
- `assertBalanceDisplayed()`
- `assertTargetColor()`
- `assertPacketRejected()`

Tests should read like business scenarios instead of implementation details.

## Acceptance Criteria

- Assertion helpers cover canvas readiness, state transitions, balance, target color, and packet rejection
- Tests express business scenarios, not low-level implementation details

## Dependencies

- **Requires:** [Phase 11: Corrupted Packet Injection](phase-11-corrupted-packet-injection.md)
- **Architectural rules:** [Rule 5](../README.md#rule-5) (Keep modules small)
