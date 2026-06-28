# Phase 13: Logging

> [← Overview](../README.md) | Previous: [Phase 12: Assertions](phase-12-assertions.md) | Next: [Phase 14: Documentation](phase-14-documentation.md)

## Objective

Expand logging across the application and test suite for observability and debugging.

## Deliverables

- Expanded logging output stored in `logs/`

## Responsibilities

Log:

- connections
- packets
- coordinates
- pixel transitions
- mouse actions
- assertions
- errors

Store logs inside `logs/`.

## Acceptance Criteria

- All listed event types are logged
- Log output is written to the `logs/` directory

## Dependencies

- **Requires:** [Phase 12: Assertions](phase-12-assertions.md)
- **Architectural rules:** [Rule 5](../README.md#rule-5) (Keep modules small)
