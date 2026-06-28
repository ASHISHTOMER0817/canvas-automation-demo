# Phase 9: Dynamic Offset Recalculation

> [← Overview](../README.md) | Previous: [Phase 8: Circuit Breaker](phase-08-circuit-breaker.md) | Next: [Phase 10: Chained Actions](phase-10-chained-actions.md)

## Objective

Browser rendering may shift targets. Implement automatic coordinate recalculation before each interaction.

The automation should never assume coordinates remain constant.

## Deliverables

- Dynamic offset recalculation integrated into automation flow

## Responsibilities

- Recalculate coordinates automatically before each interaction
- Account for browser rendering shifts

## Acceptance Criteria

- Coordinates are recalculated before every interaction
- Automation does not assume fixed target positions

## Dependencies

- **Requires:** [Phase 8: Circuit Breaker](phase-08-circuit-breaker.md), [Phase 4: Coordinate Engine](phase-04-coordinate-engine.md)
- **Architectural rules:** [Rule 4](../README.md#rule-4) (Playwright must interact with pixels)
