# Phase 1: Improve Canvas

> [← Overview](../README.md) | Next: [Phase 2: Moving Target](phase-02-moving-target.md)

## Objective

Current canvas only changes colors.

Expand it into a realistic streaming dashboard.

The canvas should eventually display:

- status rectangle
- balance
- moving target block (static placeholder; animated in Phase 2)
- loading indicator
- connection indicator
- timestamp
- grid background

Everything must be drawn manually using Canvas APIs.

No HTML widgets.

## Deliverables

- Enhanced canvas rendering in the frontend (Canvas API only)

## Responsibilities

- Draw all dashboard UI elements on canvas
- Support responsive resizing
- Maintain a smooth, independent animation loop

## Acceptance Criteria

- entire UI rendered using Canvas
- responsive resizing
- smooth rendering
- animation loop remains independent of WebSocket updates

## Dependencies

- **Requires:** Completed project foundation (see [Overview](../README.md#current-status))
- **Architectural rules:** [Rule 3](../README.md#rule-3) (Canvas owns rendering), [Rule 5](../README.md#rule-5) (Keep modules small)
