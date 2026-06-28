# Phase 2: Introduce Moving Target

> [← Overview](../README.md) | Previous: [Phase 1: Improve Canvas](phase-01-improve-canvas.md) | Next: [Phase 3: Pixel Detection](phase-03-pixel-detection.md)

## Objective

The assignment requires coordinate calculation.

Instead of a fixed target position:

- moving target block slowly moves
- movement stays inside canvas
- coordinates continuously change

Future Playwright automation must calculate its position dynamically.

## Deliverables

- Moving target block rendered on canvas (no DOM representation)

## Responsibilities

- Animate target movement within canvas bounds
- Keep movement deterministic
- Expose configurable movement speed

## Acceptance Criteria

- target movement deterministic
- movement speed configurable
- no DOM element represents the target

## Dependencies

- **Requires:** [Phase 1: Improve Canvas](phase-01-improve-canvas.md)
- **Architectural rules:** [Rule 3](../README.md#rule-3) (Canvas owns rendering)
