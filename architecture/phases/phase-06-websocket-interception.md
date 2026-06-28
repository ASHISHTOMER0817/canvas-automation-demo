# Phase 6: WebSocket Interception

> [← Overview](../README.md) | Previous: [Phase 5: Playwright Automation](phase-05-playwright-automation.md) | Next: [Phase 7: Fibonacci Delay](phase-07-fibonacci-delay.md)

## Objective

The assignment requires manipulating live traffic. Create a reusable WebSocket interception helper.

Do not hardcode any packet formats.

## Deliverables

- `helpers/websocket.js`

## Responsibilities

Capabilities:

- Observe messages
- Log messages
- Delay messages
- Modify messages
- Inject messages

This helper should be reusable.

## Acceptance Criteria

- Helper supports observe, log, delay, modify, and inject operations
- No hardcoded packet formats

## Dependencies

- **Requires:** [Phase 5: Playwright Automation](phase-05-playwright-automation.md)
- **Architectural rules:** [Rule 2](../README.md#rule-2) (WebSocket owns transport), [Rule 5](../README.md#rule-5) (Keep modules small)
