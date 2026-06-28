# Phase 7: Fibonacci Delay Injection

> [← Overview](../README.md) | Previous: [Phase 6: WebSocket Interception](phase-06-websocket-interception.md) | Next: [Phase 8: Circuit Breaker](phase-08-circuit-breaker.md)

## Objective

Create a Fibonacci delay generator for WebSocket message timing experiments.

## Deliverables

- `helpers/fibonacci.js`

## Responsibilities

Generate delay sequence:

- 1000ms
- 1000ms
- 2000ms
- 3000ms
- 5000ms
- 8000ms

Maximum: 8000ms

Delay values should be configurable.

## Acceptance Criteria

- Fibonacci delay sequence generated correctly
- Maximum delay capped at 8000ms
- Delay values are configurable

## Dependencies

- **Requires:** [Phase 6: WebSocket Interception](phase-06-websocket-interception.md)
- **Architectural rules:** [Rule 5](../README.md#rule-5) (Keep modules small)
