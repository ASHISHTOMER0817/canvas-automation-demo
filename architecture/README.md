# Project 1 Roadmap

## HTML5 Canvas Automation Demo

## Purpose

This project is being built as the primary implementation for the Frugal Testing AI-Native Software Engineer Internship assignment.

The implementation is intentionally designed so that one project can be referenced across multiple assignment questions including:

- Q1
- Q5
- Q7
- Q8
- Q9
- Q10
- Q14
- Q15
- Q20
- Q21 (Topic A or Topic C)
- Q23

This project is **not** a production trading platform or game. It is a controlled testing sandbox whose purpose is to demonstrate advanced browser automation techniques against HTML5 Canvas and WebSocket-driven interfaces.

---

## Living Architecture Documents

| Document | Purpose |
|----------|---------|
| [HLD.md](HLD.md) | High-level design: layers, data flow, constraints |
| [LLD.md](LLD.md) | Low-level design: module APIs, contracts, directory layout |
| [ADR.md](ADR.md) | Architecture decision records and reasoning |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Phase-by-phase implementation progress (single source of truth) |
| [DIAGRAMS.md](DIAGRAMS.md) | Architecture and flow diagrams (Phase 14) |
| [SEQUENCE_DIAGRAMS.md](SEQUENCE_DIAGRAMS.md) | Mermaid sequence diagrams for runtime behavior |
| [phases/](phases/) | Phase-by-phase implementation specifications (14 phases) |

Update these documents **before or alongside** any implementation that changes design. See `.cursor/rules/documentation-requirements.mdc`.

For current build progress, see [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). For architecture and flow diagrams, see [DIAGRAMS.md](DIAGRAMS.md). For runtime sequence detail, see [SEQUENCE_DIAGRAMS.md](SEQUENCE_DIAGRAMS.md).

---

## Current Status

**All 14 implementation phases are complete.** See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) for the phase-by-phase checklist.

The project includes:

- Express server, WebSocket transport, domain state, and structured logging (`app/`)
- Canvas-only frontend with snapshot validation (`public/`)
- Playwright helpers for pixels, coordinates, WebSocket interception, circuit breaker, and assertions (`helpers/`)
- E2E and unit test suites (`tests/`)
- Architecture diagrams and sequence documentation ([DIAGRAMS.md](DIAGRAMS.md), [SEQUENCE_DIAGRAMS.md](SEQUENCE_DIAGRAMS.md))

Foundation files (`app/server.js`, `app/state.js`, `app/websocket.js`, `public/canvas.js`, `public/client.js`) are stable; extend via helpers and tests rather than inflating core modules unless a phase requires it.

---

## Architectural Rules

These rules must always remain true.

### Rule 1

State owns business logic.

State decides:

- active
- balance
- timestamp

Nothing else may mutate them.

---

### Rule 2

WebSocket owns transport.

It only broadcasts snapshots.

It must never calculate state.

---

### Rule 3

Canvas owns rendering.

Canvas should never communicate directly with the server.

It simply renders whatever snapshot it receives.

---

### Rule 4

Playwright must interact with pixels.

Never use

- button locators
- CSS selectors
- XPath
- text locators

The assignment specifically evaluates automation against Canvas pixels.

---

### Rule 5

Keep modules small.

Avoid giant files.

Each module should have one responsibility.

---

## Phase Index

| Phase | Document | Summary |
|-------|----------|---------|
| 1 | [Improve Canvas](phases/phase-01-improve-canvas.md) | Expand canvas into a streaming dashboard |
| 2 | [Moving Target](phases/phase-02-moving-target.md) | Add deterministic moving target block |
| 3 | [Pixel Detection](phases/phase-03-pixel-detection.md) | Playwright pixel inspection helpers |
| 4 | [Coordinate Engine](phases/phase-04-coordinate-engine.md) | Canvas-to-mouse coordinate conversion |
| 5 | [Playwright Automation](phases/phase-05-playwright-automation.md) | Initial gray-to-green transition test |
| 6 | [WebSocket Interception](phases/phase-06-websocket-interception.md) | Observe, delay, modify, inject WS messages |
| 7 | [Fibonacci Delay](phases/phase-07-fibonacci-delay.md) | Configurable Fibonacci delay sequence |
| 8 | [Circuit Breaker](phases/phase-08-circuit-breaker.md) | Intelligent retry without fixed sleeps |
| 9 | [Dynamic Offset](phases/phase-09-dynamic-offset-recalculation.md) | Recalculate coordinates before each action |
| 10 | [Chained Actions](phases/phase-10-chained-actions.md) | Configurable mouse interactions (move, hover, click, optional drag) |
| 11 | [Corrupted Packets](phases/phase-11-corrupted-packet-injection.md) | Inject invalid balance values via WS |
| 12 | [Assertions](phases/phase-12-assertions.md) | Reusable business-scenario assertions |
| 13 | [Logging](phases/phase-13-logging.md) | Expanded structured logging to `logs/` |
| 14 | [Documentation](phases/phase-14-documentation.md) | Architecture and flow diagrams |

### Phase dependency flow

```mermaid
flowchart LR
  subgraph canvas [Canvas Layer]
    P1[Phase1_ImproveCanvas]
    P2[Phase2_MovingTarget]
  end
  subgraph helpers [Playwright Helpers]
    P3[Phase3_PixelDetection]
    P4[Phase4_CoordinateEngine]
    P6[Phase6_WebSocketInterception]
    P7[Phase7_FibonacciDelay]
    P8[Phase8_CircuitBreaker]
  end
  subgraph automation [Automation and Tests]
    P5[Phase5_PlaywrightAutomation]
    P9[Phase9_DynamicOffset]
    P10[Phase10_ChainedActions]
    P11[Phase11_CorruptedPackets]
    P12[Phase12_Assertions]
  end
  subgraph ops [Ops and Docs]
    P13[Phase13_Logging]
    P14[Phase14_Documentation]
  end
  P1 --> P2
  P2 --> P3
  P3 --> P4
  P4 --> P5
  P5 --> P6
  P6 --> P7
  P7 --> P8
  P8 --> P9
  P9 --> P10
  P10 --> P11
  P11 --> P12
  P12 --> P13
  P13 --> P14
```

---

## Testing Strategy

Every new feature should satisfy:

- one responsibility
- reusable helper
- descriptive logs
- deterministic behavior
- no duplicated logic

---

## Things To Avoid

Do NOT introduce

- React
- TypeScript
- Vite
- Redux
- Canvas libraries
- PixiJS
- Phaser
- Three.js
- unnecessary npm packages

Keep the implementation educational, modular, and easy to explain during an interview.

---

## Final Goal

By the end of this roadmap the project should demonstrate:

- Express backend
- WebSocket streaming
- HTML5 Canvas rendering
- Dynamic moving targets
- Pixel-based automation
- Coordinate calculation
- WebSocket interception
- Fibonacci network delays
- Race-condition handling
- Circuit-breaker recovery
- Corrupted packet injection
- Comprehensive Playwright test suite

The project should remain small enough to understand in a single sitting while still showcasing the engineering concepts required by the assignment.
