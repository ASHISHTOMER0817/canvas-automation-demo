# High-Level Design (HLD)

> **Living document.** Update this file whenever system-level architecture changes. Record reasoning in [ADR.md](./ADR.md).

## System Purpose

HTML5 Canvas automation demo: a controlled testing sandbox that demonstrates browser automation against Canvas and WebSocket-driven interfaces. Not a production trading platform.

## Terminology

Canonical names used across architecture documents. See [LLD.md](./LLD.md) for module APIs.

| Term | Meaning | Location |
|------|---------|----------|
| **Application state** | Domain logic; owns `active`, `balance`; produces snapshots | `app/state.js` |
| **Snapshot** | JSON DTO `{ active, balance, timestamp }` from `getSnapshot()` | WebSocket payload |
| **WebSocket transport** | Server-side snapshot broadcast; no domain logic | `app/websocket.js` |
| **Browser client** | WebSocket client; parses snapshots, validates, delegates to renderer | `public/client.js` |
| **Snapshot validation** | Presentation-boundary checks on incoming WS payloads; rejects corrupt values | `public/snapshotValidation.js` |
| **Validation banner** | Canvas strip shown when a snapshot is rejected; last valid snapshot preserved | `public/canvas.js` |
| **Canvas renderer** | Draw-only streaming dashboard; rAF loop independent of WS tick rate | `public/canvas.js` |
| **Status rectangle** | Active/inactive color indicator on canvas | `public/canvas.js` |
| **Grid background** | Proportional grid lines behind dashboard elements | `public/canvas.js` |
| **Connection indicator** | Colored dot + label reflecting WS lifecycle (connected / reconnecting) | `public/canvas.js` |
| **Loading indicator** | Animated spinner overlay until first snapshot received | `public/canvas.js` |
| **Moving target block** | Deterministic sinusoidal block for coordinate automation (Phase 2+) | `public/canvas.js` |

## System Diagrams

Structural and flow diagrams (architecture, modules, execution, WebSocket, Playwright) are in [DIAGRAMS.md](./DIAGRAMS.md). Runtime sequence detail is in [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md).

### Context Diagram

High-level external actors and communication paths:

```mermaid
flowchart LR
  Browser["Browser Client\n(HTML5 Canvas)"]
  Server["Node.js Server\n(Express + WebSocket)"]
  Playwright["Playwright Test Suite\n+ Helpers"]
  Logs["logs/"]

  Browser <-->|WebSocket + HTTP| Server
  Playwright -->|HTTP/WS + pixels| Browser
  Playwright -->|reads/writes| Server
  Server --> Logs
  Playwright --> Logs
```

For layered architecture, module dependencies, and process flowcharts, see [DIAGRAMS.md](./DIAGRAMS.md).

## Layer Model

| Layer | Location | Responsibility |
|-------|----------|----------------|
| Presentation | `public/` | Canvas renderer draws from snapshots only |
| Transport | `app/websocket.js` | WebSocket transport: broadcast snapshots; no business logic |
| Domain / Application state | `app/state.js` | Owns `active`, `balance`, `timestamp` in snapshots |
| Infrastructure | `app/server.js`, `app/logger.js` | HTTP server, lifecycle, logging |
| Automation | `tests/`, `helpers/` | Pixel-based Playwright interaction and assertions |

## Core Architectural Invariants

These must never be violated. See [README](./README.md#architectural-rules).

1. **State owns business logic** — only `app/state.js` mutates domain fields.
2. **WebSocket owns transport** — broadcast snapshots only; never calculate state.
3. **Canvas owns rendering** — no direct server communication from canvas code.
4. **Playwright interacts via pixels** — no button/CSS/XPath/text locators.
5. **Modules stay small** — one responsibility per file.

## Phase Roadmap

Development follows 14 phases documented in [phases/](./phases/). Track progress in [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md). Implementation must align with the current phase document and its dependencies before advancing.

| Phase | Focus |
|-------|-------|
| 1–2 | Canvas dashboard + moving target |
| 3–5 | Pixel helpers, coordinates, initial automation |
| 6–8 | WebSocket interception, Fibonacci delay, circuit breaker |
| 9–12 | Dynamic offset, configurable mouse interactions, corrupted packets, assertions |
| 13–14 | Expanded logging, architecture diagrams |

## Technology Constraints

- **Runtime:** Node.js ≥ 18, ES modules (`"type": "module"`)
- **Stack:** Express, `ws`, vanilla Canvas APIs, Playwright
- **Excluded:** React, TypeScript, Vite, Redux, Canvas game libraries, unnecessary npm packages

## Data Flow

Snapshot broadcast from application state → WebSocket transport → browser client → snapshot validation → canvas renderer. Invalid payloads are rejected at the client boundary; the renderer keeps the last valid snapshot and shows a validation banner. Architecture and flow diagrams are in [DIAGRAMS.md](./DIAGRAMS.md). Step-by-step sequence diagrams (startup, WebSocket updates, Playwright, interception, circuit breaker) are in [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md). Phase completion is tracked in [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md).

## Non-Goals

- Production-grade auth, scaling, or persistence
- DOM-based UI controls or interactive HTML widgets
- Real-time trading or game mechanics

## Related Documents

- [README.md](./README.md) — roadmap, architectural rules, phase index
- [LLD.md](./LLD.md) — module-level design
- [ADR.md](./ADR.md) — architectural decision records
- [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) — phase progress and checklists
- [DIAGRAMS.md](./DIAGRAMS.md) — architecture and flow diagrams (Phase 14)
- [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md) — runtime sequence diagrams
- [phases/](./phases/) — phased implementation specifications
