# Phase 5: Playwright Automation

> [← Overview](../README.md) | Previous: [Phase 4: Coordinate Engine](phase-04-coordinate-engine.md) | Next: [Phase 6: WebSocket Interception](phase-06-websocket-interception.md)

## Objective

Create the initial Playwright test suite that verifies canvas state transitions using pixel detection and coordinate calculation.

Initial implementation should only verify the gray-to-green transition. No race-condition handling yet.

## Deliverables

- `canvas.spec.js`

## Responsibilities

- Launch browser
- Connect to application
- Wait for Canvas state
- Use pixel detection
- Calculate coordinates
- Perform interactions

State transition to verify:

```
Gray
    ↓
Green
```

## Acceptance Criteria

- Test verifies gray-to-green transition
- Uses pixel detection and coordinate helpers (no DOM locators)
- No race-condition handling in this phase

## Dependencies

- **Requires:** [Phase 4: Coordinate Engine](phase-04-coordinate-engine.md)
- **Architectural rules:** [Rule 4](../README.md#rule-4) (Playwright must interact with pixels)
