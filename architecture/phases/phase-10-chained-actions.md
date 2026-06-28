# Phase 10: Chained Actions



> [← Overview](../README.md) | Previous: [Phase 9: Dynamic Offset](phase-09-dynamic-offset-recalculation.md) | Next: [Phase 11: Corrupted Packets](phase-11-corrupted-packet-injection.md)



## Objective



Implement configurable user interaction simulation against a Canvas target using dynamically calculated coordinates.



The automation should support interactions such as:



- Move the mouse to calculated target coordinates.

- Hover over the target when required.

- Click the target.

- Optionally perform drag operations when a scenario requires them.



The project should **not** assume:



- a fixed drag distance,

- a fixed interaction order,

- or a hardcoded value such as 15 pixels.



Dragging should be treated as an optional interaction that can be configured by future test scenarios.



## Deliverables



- Configurable mouse interaction helper(s) for Playwright automation

- Tests demonstrating scenario-defined interaction sequences against canvas targets



## Responsibilities



- Provide reusable helpers that compose move, hover, click, and optional drag steps

- Recalculate coordinates before each step via [Phase 9](phase-09-dynamic-offset-recalculation.md) dynamic offset integration

- Accept scenario-defined interaction order, drag parameters (distance, direction, steps), and timing between steps

- Keep all interaction logic in helpers and tests; no DOM locators



## Acceptance Criteria



- All interactions use dynamically calculated coordinates

- No DOM locators are used

- Mouse interactions are configurable and reusable

- Interaction timing is configurable for future race-condition testing

- The implementation remains extensible for future interaction types



## Dependencies



- **Requires:** [Phase 9: Dynamic Offset Recalculation](phase-09-dynamic-offset-recalculation.md), [Phase 3: Pixel Detection](phase-03-pixel-detection.md)

- **Architectural rules:** [Rule 4](../README.md#rule-4) (Playwright must interact with pixels)

