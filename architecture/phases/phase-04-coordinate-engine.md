# Phase 4: Coordinate Engine

> [← Overview](../README.md) | Previous: [Phase 3: Pixel Detection](phase-03-pixel-detection.md) | Next: [Phase 5: Playwright Automation](phase-05-playwright-automation.md)

## Objective

Create a coordinate conversion helper that hides all coordinate calculations from tests.

## Deliverables

- `helpers/coordinate.js`

## Responsibilities

Convert:

```
Canvas Size
    ↓
Grid
    ↓
Target
    ↓
Center Point
    ↓
Mouse Coordinates
```

This helper should hide all coordinate calculations from tests.

## Acceptance Criteria

- Tests do not perform raw coordinate math directly
- Conversion chain covers canvas size through mouse coordinates

## Dependencies

- **Requires:** [Phase 3: Pixel Detection](phase-03-pixel-detection.md)
- **Architectural rules:** [Rule 4](../README.md#rule-4) (Playwright must interact with pixels), [Rule 5](../README.md#rule-5) (Keep modules small)
