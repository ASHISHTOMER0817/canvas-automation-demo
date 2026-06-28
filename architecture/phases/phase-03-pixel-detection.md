# Phase 3: Pixel Detection Support

> [← Overview](../README.md) | Previous: [Phase 2: Moving Target](phase-02-moving-target.md) | Next: [Phase 4: Coordinate Engine](phase-04-coordinate-engine.md)

## Objective

Create Playwright helper utilities for pixel-based canvas inspection.

Never use DOM visibility. Everything must rely on pixel inspection.

## Deliverables

- `helpers/pixel.js`

## Responsibilities

- capture canvas pixels
- inspect RGB values
- determine state transition

The helper should expose functions similar to:

- `waitUntilColorChanges()`
- `getPixelColor()`
- `isTargetReady()`

## Acceptance Criteria

- All state detection uses pixel inspection only
- No DOM visibility checks

## Dependencies

- **Requires:** [Phase 2: Moving Target](phase-02-moving-target.md)
- **Architectural rules:** [Rule 4](../README.md#rule-4) (Playwright must interact with pixels), [Rule 5](../README.md#rule-5) (Keep modules small)
