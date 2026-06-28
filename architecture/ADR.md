# Architecture Decision Records (ADR)

> **Living document.** Add a new ADR entry before implementing any architectural change. Never delete records; supersede with a new ADR instead.

## Format

Each ADR uses this template:

```markdown
## ADR-NNN: Title

- **Status:** Proposed | Accepted | Superseded by ADR-XXX
- **Date:** YYYY-MM-DD
- **Context:** What problem or constraint led to this decision?
- **Decision:** What was chosen?
- **Consequences:** Positive and negative outcomes.
- **Alternatives considered:** What else was evaluated?
```

---

## ADR-001: Architecture folder as source of truth

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Multiple assignment questions reference the same project; implementation must stay explainable and consistent across phases.
- **Decision:** Treat `architecture/` (README, HLD, LLD, ADR, IMPLEMENTATION_STATUS, SEQUENCE_DIAGRAMS, phase specs) as authoritative. Code changes that diverge require documentation updates first.
- **Consequences:** Slightly more upfront documentation work; much lower drift risk during interview demos.
- **Alternatives considered:** Inline comments only; rejected because they do not capture phase dependencies or reasoning.

---

## ADR-002: Vanilla JavaScript ES modules, no TypeScript or React

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Project is an educational automation sandbox, not a production SPA.
- **Decision:** Node.js ≥ 18 with `"type": "module"`, Express, `ws`, vanilla Canvas 2D, Playwright. Explicitly exclude React, TypeScript, Vite, Redux, and canvas game libraries.
- **Consequences:** Faster onboarding and interview explanation; fewer build tools; no static type checking.
- **Alternatives considered:** TypeScript + Vite; rejected per roadmap constraints in [README](./README.md#things-to-avoid).

---

## ADR-003: Factory modules with closure-based encapsulation

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Need small testable units without class boilerplate or global state.
- **Decision:** Export `createX()` factories (`createAppState`, `createLogger`, `createCanvasRenderer`) returning narrow public APIs.
- **Consequences:** Easy dependency injection in tests; private state via closures; consistent pattern across app and helpers.
- **Alternatives considered:** ES classes; plain object modules with mutable exports; rejected for tighter encapsulation.

---

## ADR-004: Pixel-only Playwright interaction

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Assignment evaluates automation against HTML5 Canvas, not DOM widgets.
- **Decision:** All Playwright interaction and state detection uses pixel inspection and coordinate math. No button locators, CSS selectors, XPath, or text locators.
- **Consequences:** Requires helper investment (phases 3–4); accurately demonstrates canvas automation skills.
- **Alternatives considered:** Hidden DOM overlays; rejected as it defeats the assignment purpose.

---

## ADR-005: State / WebSocket / Canvas separation

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Real-time apps often entangle transport, domain logic, and UI.
- **Decision:** Strict boundaries: `state.js` mutates domain fields; `websocket.js` broadcasts snapshots only; `canvas.js` renders only.
- **Consequences:** Clear ownership; easier to test and diagram; WebSocket interception helpers operate on transport layer without corrupting domain invariants unintentionally.
- **Alternatives considered:** Client-side state mutation; server push with embedded logic in WS handler; rejected.

---

## ADR-006: Separate Playwright WebSocket helper from server WebSocket

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Phase 6 requires intercepting browser WebSocket traffic during tests; server module owns production transport.
- **Decision:** `app/websocket.js` remains server-side broadcast. `helpers/websocket.js` (phase 6) handles Playwright-side observe/delay/modify/inject. Do not merge.
- **Consequences:** Two files named websocket in different folders; naming clarity via path (`app/` vs `helpers/`).
- **Alternatives considered:** Single shared module; rejected because server and test interception have different lifecycles.

---

## ADR-007: requestAnimationFrame presentation loop

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Phase 1 requires smooth rendering and a loading spinner animation independent of the 1s WebSocket broadcast interval. The foundation called `render(state)` directly on each WS message, tying frame rate to transport timing.
- **Decision:** `public/canvas.js` runs a `requestAnimationFrame` loop via `start()`. WebSocket messages call `setSnapshot(state)` to cache data; `client.js` calls `setConnectionStatus(status)` on WS lifecycle events. Each frame reads cached state and redraws all dashboard layers.
- **Consequences:** Smooth spinner and consistent frame rate; WS and presentation decoupled; slightly more renderer state (cached snapshot, connection status, rAF id).
- **Alternatives considered:** Redraw only on WS message (rejected — fails smooth animation criterion); `setInterval` for draw loop (rejected — rAF syncs with display refresh and pauses when tab hidden).

---

## ADR-008: Client-side deterministic target motion

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Phase 2 requires a moving target block so Playwright automation must calculate coordinates dynamically. The domain snapshot must remain `{ active, balance, timestamp }` per existing contracts.
- **Decision:** Target position is computed client-side in `public/canvas.js` as a pure function of `elapsedMs` (time since renderer start) and canvas dimensions. Movement is not included in WebSocket snapshots. Export `computeTargetPosition()` and movement constants for Phase 4 coordinate engine reuse.
- **Consequences:** Clean separation of domain vs presentation; deterministic motion independent of frame rate; Phase 4 `helpers/coordinate.js` must use the same exported formula and constants.
- **Alternatives considered:** Include `targetX`/`targetY` in snapshot (rejected — couples domain to presentation); per-frame velocity integration (rejected — non-deterministic across frame rates).

---

## ADR-009: Helpers import presentation constants from canvas.js

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Phase 3 pixel helpers must assert against the same colors and layout ratios as the canvas renderer. Duplicating hex values or status-rect ratios in `helpers/pixel.js` would drift from production rendering and violate the no-magic-values rule.
- **Decision:** Playwright helpers import color palette, layout ratios, and pure layout functions (`getStatusRectSamplePoint`, `computeTargetPosition`) from `public/canvas.js`. RGB tuples for assertions are derived once in `helpers/pixel.js` via `hexToRgb`.
- **Consequences:** Single source of truth for presentation constants; helpers depend on browser module exports (acceptable for constants and pure functions); Node tests can import the same shared values.
- **Alternatives considered:** Duplicated RGB tuples in helpers (rejected — DRY violation); shared `constants/` module (rejected — YAGNI for phase 3).

---

## ADR-010: Playwright WebSocket intercept pipeline

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Phase 6 requires a reusable test-side helper to observe, log, delay, modify, and inject WebSocket traffic without hardcoding snapshot field names or changing server transport ([ADR-006](ADR.md#adr-006-separate-playwright-websocket-helper-from-server-websocket)).
- **Decision:** Implement `helpers/websocket.js` using Playwright `page.routeWebSocket` + `connectToServer()`. Messages are handled as opaque strings with caller-supplied transforms. Server→page forwards run through a serialized `createForwardQueue()` so delays do not reorder messages. `attach()` must be called before navigation. Observation records `timestampMs` at receive and `deliveredAtMs` after forward.
- **Consequences:** Tests can manipulate live traffic without touching `app/websocket.js`; Phase 7 can plug Fibonacci timing via `resolveDelayMs`; Phase 11 can supply corrupting transforms in specs. Two websocket modules remain separated by folder (`app/` vs `helpers/`).
- **Alternatives considered:** Mock-only WebSocket (no server connect) — rejected because passthrough interception must preserve real server broadcasts; hardcoded snapshot transforms in helper — rejected per phase acceptance criteria.

---

## ADR-011: Fibonacci-backed circuit breaker for transient automation failures

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Phase 8 requires recovering from stale frames, repaint lag, coordinate drift, and temporary rendering failures during Playwright canvas automation without fixed sleeps. Phase 7 already provides a configurable Fibonacci delay sequence for timing experiments.
- **Decision:** Implement `helpers/circuitBreaker.js` as a closure-based factory with typed `TransientAutomationError` failures, a consecutive-failure counter, and inter-attempt delays resolved via `createFibonacciDelayResolver()`. Export `runProtectedMouseAction()` to orchestrate pixel validation, coordinate resolution, mouse action, and post-condition verification inside `run()`, re-entering the full loop on each retry.
- **Consequences:** Tests can retry transient canvas races with bounded Fibonacci backoff; repeated failures open the circuit and throw `CircuitOpenError` with diagnostic context; phase 9 can build pre-action coordinate refresh on this wrapper.
- **Alternatives considered:** Fixed exponential backoff with hardcoded base delay — rejected per phase “never use fixed sleeps”; unbounded retry loops — rejected because failures must fail visibly with attempt counts.

---

## ADR-012: Dynamic offset recalculation via injected recalculator

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Phase 9 requires automation to recalculate canvas-to-mouse coordinates immediately before every interaction. Browser layout shifts and the moving target block change position between validate and act (and between configurable interaction steps in Phase 10). `runProtectedMouseAction()` previously resolved `{ x, y }` once per attempt and passed static values to `act`, violating the “never assume fixed target positions” rule even though `canvasToMouse()` already performs fresh page reads when called.
- **Decision:** Add `helpers/offset.js` as a thin orchestration layer over `canvasToMouse()`. Export `recalculateMousePosition()`, `createPositionRecalculator()`, and `runStepsWithDynamicOffset()`. Change `runProtectedMouseAction()` to inject a `recalculatePosition` callback into `act` so the default click recalculates immediately before `page.mouse.click()`. Multi-step flows receive a fresh recalculator per step via `runStepsWithDynamicOffset()`.
- **Consequences:** Every mouse interaction reads fresh bounding box, canvas dimensions, and renderer elapsed time; Phase 10 configurable interaction sequences can reuse the same step runner; coordinate math remains in `coordinate.js` with no duplicated offset/scale logic.
- **Alternatives considered:** Caching coordinates with manual refresh in tests — rejected because it duplicates responsibility and drifts from production behavior; folding orchestration into `coordinate.js` — rejected to keep conversion math separate from interaction flow; resolving coordinates once after validate — rejected because target motion and layout shifts can occur before act.

---

## ADR-013: Declarative mouse interaction sequences via step descriptors

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Phase 10 requires configurable move, hover, click, and optional drag interactions against canvas targets without fixed drag distance, fixed interaction order, or hardcoded pixel offsets. Phase 9 already provides per-step coordinate recalculation via `runStepsWithDynamicOffset()`. Tests need scenario-defined sequences with configurable timing between steps for future race-condition experiments.
- **Decision:** Add `helpers/mouseInteractions.js` with declarative step descriptors (`INTERACTION_TYPE_*`), factory functions (`createMoveStep`, `createHoverStep`, `createClickStep`, `createDragStep`), and `runInteractionSequence()` that maps each descriptor to a Playwright `page.mouse` action inside `runStepsWithDynamicOffset()`. Drag distance, direction, and sub-step count are required scenario parameters with no module defaults. Export `executeInteractionStep()` for future interaction types.
- **Consequences:** Tests express interaction flows as ordered step arrays; coordinate math stays in `coordinate.js` and refresh orchestration in `offset.js`; circuit breaker and mouse sequences remain composable; drag start position is recalculated once per drag step with interpolated sub-moves from that anchor.
- **Alternatives considered:** Imperative callback chains in each spec — rejected because they duplicate Playwright wiring and drift from documented sequence flow; folding drag/move/click into `circuitBreaker.js` — rejected to preserve single-responsibility boundaries; recalculating coordinates on every drag sub-step — deferred; one recalculation per sequence step matches Phase 9 contract and keeps drag logic simple.

---

## ADR-014: Client-side snapshot validation at presentation boundary

- **Status:** Accepted
- **Date:** 2026-06-27
- **Context:** Phase 11 requires the application to reject corrupted WebSocket payloads (e.g., inflated `balance` values injected via Playwright `serverToPageTransform`) without crashing, silently corrupting the UI, or rendering invalid state. Domain rules remain in `app/state.js`; corruption happens in transit on the test side only.
- **Decision:** Add `public/snapshotValidation.js` with `validateSnapshot()` called from `public/client.js` after `JSON.parse` and before `setSnapshot()`. Rejected payloads log `console.error`, call `renderer.setValidationError(reason)`, and leave `latestSnapshot` unchanged. Valid snapshots clear the error and update `canvas.dataset.displayBalance`. Balance must be a finite non-negative integer ≤ `MAX_VALID_BALANCE` (999_999). The canvas renderer draws a solid-color validation banner with an exported sample point for pixel tests.
- **Consequences:** Tests can corrupt packets via existing `helpers/websocket.js` transforms without server changes; Phase 12 can wrap banner/balance checks in `assertPacketRejected()` / `assertBalanceDisplayed()`; validation is presentation-boundary input checking, not duplicated domain logic.
- **Alternatives considered:** Server-side validation only — rejected because interception modifies messages after broadcast; validation inside `canvas.js` — rejected because parse/validate belongs at the client entry point before render cache updates; unbounded balance — rejected because phase scenarios require rejecting 10_000_000 and `1e+7`.

---

## Index

| ID | Title | Status |
|----|-------|--------|
| 001 | Architecture folder as source of truth | Accepted |
| 002 | Vanilla JavaScript ES modules | Accepted |
| 003 | Factory modules with closures | Accepted |
| 004 | Pixel-only Playwright interaction | Accepted |
| 005 | State / WebSocket / Canvas separation | Accepted |
| 006 | Separate server vs Playwright WebSocket helpers | Accepted |
| 007 | requestAnimationFrame presentation loop | Accepted |
| 008 | Client-side deterministic target motion | Accepted |
| 009 | Helpers import presentation constants from canvas.js | Accepted |
| 010 | Playwright WebSocket intercept pipeline | Accepted |
| 011 | Fibonacci-backed circuit breaker for transient automation failures | Accepted |
| 012 | Dynamic offset recalculation via injected recalculator | Accepted |
| 013 | Declarative mouse interaction sequences via step descriptors | Accepted |
| 014 | Client-side snapshot validation at presentation boundary | Accepted |

## Related Documents

- [README.md](./README.md) — roadmap and architectural rules
- [HLD.md](./HLD.md) — layers, terminology, data flow
- [LLD.md](./LLD.md) — module catalog and contracts
- [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) — phase progress
- [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md) — runtime sequence diagrams
- [phases/](./phases/) — phase specifications
