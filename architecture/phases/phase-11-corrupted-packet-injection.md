# Phase 11: Corrupted Packet Injection

> [← Overview](../README.md) | Previous: [Phase 10: Chained Actions](phase-10-chained-actions.md) | Next: [Phase 12: Assertions](phase-12-assertions.md)

## Objective

Intercept WebSocket messages and modify values to validate application behavior under corrupted data.

## Deliverables

- Corrupted packet injection tests using WebSocket interception helper

## Responsibilities

- Intercept WebSocket messages
- Modify values

Examples:

```
balance: 120 → 10000000
```

or

```
balance: 120 → 1e+7
```

Validate application behavior.

## Acceptance Criteria

Expected outcomes:

- graceful error
- validation message
- safe rejection

Unexpected outcomes (must not occur):

- application crash
- silent corruption
- invalid rendering

## Dependencies

- **Requires:** [Phase 6: WebSocket Interception](phase-06-websocket-interception.md) (functional); follow [roadmap implementation order](../README.md#phase-index) through Phase 10 before starting
- **Architectural rules:** [Rule 1](../README.md#rule-1) (State owns business logic), [Rule 2](../README.md#rule-2) (WebSocket owns transport)
