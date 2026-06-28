# Phase 8: Circuit Breaker

> [← Overview](../README.md) | Previous: [Phase 7: Fibonacci Delay](phase-07-fibonacci-delay.md) | Next: [Phase 9: Dynamic Offset](phase-09-dynamic-offset-recalculation.md)

## Objective

Create a circuit breaker that retries intelligently when automation encounters transient failures.

Never use fixed sleeps.

## Deliverables

- `helpers/circuitBreaker.js`

## Responsibilities

Recover from:

- stale frames
- repaint lag
- coordinate drift
- temporary rendering failures

The circuit breaker should retry intelligently.

## Acceptance Criteria

- Handles stale frames, repaint lag, coordinate drift, and temporary rendering failures
- Retries intelligently without fixed sleeps

## Dependencies

- **Requires:** [Phase 7: Fibonacci Delay](phase-07-fibonacci-delay.md)
- **Architectural rules:** [Rule 5](../README.md#rule-5) (Keep modules small)
