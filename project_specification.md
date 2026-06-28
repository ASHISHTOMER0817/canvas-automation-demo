# Project 1 Roadmap

> **Note:** This file is a legacy assignment-facing copy. The authoritative design source is [`architecture/`](architecture/README.md) — especially [IMPLEMENTATION_STATUS.md](architecture/IMPLEMENTATION_STATUS.md) (14/14 phases complete).

## HTML5 Canvas Automation Demo

## Purpose

This project is being built as the primary implementation for the Frugal Testing AI-Native Software Engineer Internship assignment.

The implementation is intentionally designed so that one project can be referenced across multiple assignment questions including:

* Q1
* Q5
* Q7
* Q8
* Q9
* Q10
* Q14
* Q15
* Q20
* Q21 (Topic A or Topic C)
* Q23

This project is **not** a production trading platform or game. It is a controlled testing sandbox whose purpose is to demonstrate advanced browser automation techniques against HTML5 Canvas and WebSocket-driven interfaces.

---

# Current Status

**All 14 implementation phases are complete.** See [architecture/IMPLEMENTATION_STATUS.md](architecture/IMPLEMENTATION_STATUS.md).

The project delivers a full canvas automation sandbox: Express/WebSocket server, canvas dashboard with moving target and validation, Playwright pixel/coordinate helpers, WebSocket interception, circuit breaker, assertions, logging, and architecture documentation.

---

# Architectural Rules

These rules must always remain true.

## Rule 1

State owns business logic.

State decides:

* active
* balance
* timestamp

Nothing else may mutate them.

---

## Rule 2

WebSocket owns transport.

It only broadcasts snapshots.

It must never calculate state.

---

## Rule 3

Canvas owns rendering.

Canvas should never communicate directly with the server.

It simply renders whatever state it receives.

---

## Rule 4

Playwright must interact with pixels.

Never use

* button locators
* CSS selectors
* XPath
* text locators

The assignment specifically evaluates automation against Canvas pixels.

---

## Rule 5

Keep modules small.

Avoid giant files.

Each module should have one responsibility.

---

# Remaining Development Phases

---

# Phase 1

## Improve Canvas

Current canvas only changes colors.

Expand it into a realistic streaming dashboard.

The canvas should eventually display:

* status rectangle
* balance
* moving target block
* loading indicator
* connection indicator
* timestamp
* grid background

Everything must be drawn manually using Canvas APIs.

No HTML widgets.

Acceptance Criteria

* entire UI rendered using Canvas
* responsive resizing
* smooth rendering
* animation loop remains independent of WebSocket updates

---

# Phase 2

## Introduce Moving Target

The assignment requires coordinate calculation.

Instead of a fixed rectangle:

* rectangle slowly moves
* movement stays inside canvas
* coordinates continuously change

Future Playwright automation must calculate its position dynamically.

Acceptance Criteria

* target movement deterministic
* movement speed configurable
* no DOM element represents the target

---

# Phase 3

## Pixel Detection Support

Create Playwright helper utilities.

helpers/

pixel.js

Responsibilities

* capture canvas pixels
* inspect RGB values
* determine state transition

The helper should expose functions similar to

waitUntilColorChanges()

getPixelColor()

isTargetReady()

Never use DOM visibility.

Everything must rely on pixel inspection.

---

# Phase 4

## Coordinate Engine

Create

coordinate.js

Responsibilities

Convert

Canvas Size

↓

Grid

↓

Target

↓

Center Point

↓

Mouse Coordinates

This helper should hide all coordinate calculations from tests.

---

# Phase 5

## Playwright Automation

Create

canvas.spec.js

Responsibilities

Launch browser

Connect to application

Wait for Canvas state

Use pixel detection

Calculate coordinates

Perform interactions

Initial implementation should only verify

Gray

↓

Green

transition.

No race-condition handling yet.

---

# Phase 6

## WebSocket Interception

The assignment requires manipulating live traffic.

Create helper

websocket.js

Capabilities

Observe messages

Log messages

Delay messages

Modify messages

Inject messages

This helper should be reusable.

Do not hardcode any packet formats.

---

# Phase 7

## Fibonacci Delay Injection

Create

fibonacci.js

Responsibilities

Generate

1000ms

1000ms

2000ms

3000ms

5000ms

8000ms

Maximum

8000ms

Delay values should be configurable.

---

# Phase 8

## Circuit Breaker

Create

circuitBreaker.js

Responsibilities

Recover from

stale frames

repaint lag

coordinate drift

temporary rendering failures

The circuit breaker should retry intelligently.

Never use fixed sleeps.

---

# Phase 9

## Dynamic Offset Recalculation

Browser rendering may shift targets.

Implement

automatic coordinate recalculation

before each interaction.

The automation should never assume coordinates remain constant.

---

# Phase 10

## Chained Actions

Implement configurable user interaction simulation against a Canvas target using dynamically calculated coordinates.

Supported interactions include move, hover, click, and optional drag when a scenario requires it.

The project must not assume a fixed drag distance, a fixed interaction order, or hardcoded pixel offsets. Dragging is optional and configured per test scenario.

---

# Phase 11

## Corrupted Packet Injection

Intercept WebSocket messages.

Modify values.

Examples

balance

120

↓

10000000

or

1e+7

Validate application behavior.

Expected outcomes

* graceful error
* validation message
* safe rejection

Unexpected outcomes

* application crash
* silent corruption
* invalid rendering

---

# Phase 12

## Assertions

Build reusable assertions.

Examples

assertCanvasReady()

assertStateTransition()

assertBalanceDisplayed()

assertTargetColor()

assertPacketRejected()

Tests should read like business scenarios instead of implementation details.

---

# Phase 13

## Logging

Expand logging.

Log

connections

packets

coordinates

pixel transitions

mouse actions

assertions

errors

Store logs inside

logs/

---

# Phase 14

## Documentation

Produce

architecture diagram

module diagram

execution flow

WebSocket flow

Playwright flow

These diagrams will later support Q21 and Q23.

---

# Testing Strategy

Every new feature should satisfy:

* one responsibility
* reusable helper
* descriptive logs
* deterministic behavior
* no duplicated logic

---

# Things To Avoid

Do NOT introduce

* React
* TypeScript
* Vite
* Redux
* Canvas libraries
* PixiJS
* Phaser
* Three.js
* unnecessary npm packages

Keep the implementation educational, modular, and easy to explain during an interview.

---

# Final Goal

By the end of this roadmap the project should demonstrate:

* Express backend
* WebSocket streaming
* HTML5 Canvas rendering
* Dynamic moving targets
* Pixel-based automation
* Coordinate calculation
* WebSocket interception
* Fibonacci network delays
* Race-condition handling
* Circuit-breaker recovery
* Corrupted packet injection
* Comprehensive Playwright test suite

The project should remain small enough to understand in a single sitting while still showcasing the engineering concepts required by the assignment.
