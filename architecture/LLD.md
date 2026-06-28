# Low-Level Design (LLD)

> **Living document.** Update when modules, interfaces, or internal contracts change. Cross-reference [HLD.md](./HLD.md) (terminology, layers), the active [phase document](./phases/), and [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md).

## Directory Layout

```
app/           Server: state, WebSocket, logger, entry point
public/        Static frontend: HTML shell, canvas renderer, WS client
helpers/       Playwright utilities (pixel, coordinate, websocket) — phased
tests/         Playwright specs and Node test runners — phased
logs/          Runtime log output (gitignored contents)
architecture/  Source of truth: HLD, LLD, ADR, phase specs, status, diagrams, sequence diagrams
docs/          Assignment-facing documentation
```

## Module Catalog

### `app/server.js`

| Aspect | Detail |
|--------|--------|
| Role | Composition root; wires Express, HTTP, WebSocket, state |
| Exports | None (entry point) |
| Dependencies | `state`, `websocket`, `logger` |
| Config | `PORT` from `process.env.PORT` (default 3000) |

### `app/state.js`

| Aspect | Detail |
|--------|--------|
| Role | Domain state factory (application state) |
| Factory | `createAppState()` |
| Public API | `getSnapshot()`, `start()`, `stop()` |
| Snapshot shape | `{ active: boolean, balance: number, timestamp: number }` |
| Constants | `ACTIVE_TOGGLE_MS`, `BALANCE_TICK_MS`, `BALANCE_INCREMENT` |
| Invariant | Sole mutator of `active` and `balance` |

### `app/websocket.js`

| Aspect | Detail |
|--------|--------|
| Role | WebSocket transport (server-side broadcast) |
| Factory | `attachWebSocketServer(httpServer, appState, logger)` |
| Public API | `{ wss, startBroadcasting, stopBroadcasting }` |
| Constants | `BROADCAST_INTERVAL_MS` |
| Logging | Scope `websocket`: client connect/disconnect (with client count), connect snapshot payload, periodic `broadcast snapshot` payloads, WS errors |
| Invariant | Calls `appState.getSnapshot()` only; never mutates state |

### `app/logger.js`

| Aspect | Detail |
|--------|--------|
| Role | Structured scoped logging to console + `logs/app.log` |
| Factory | `createLogger(scope)` |
| Public API | `info()`, `warn()`, `error()` |
| Exported constants | `LOG_FILE_PATH` — absolute path to `logs/app.log` |
| Log format | `[ISO8601] [LEVEL] [scope] message` |

### `public/client.js`

| Aspect | Detail |
|--------|--------|
| Role | Browser client; WebSocket connect and reconnect |
| Dependencies | Canvas renderer (`canvas.js`), snapshot validation (`snapshotValidation.js`) |
| Public API | None (entry script) |
| Invariant | Parses WS messages, validates via `validateSnapshot()`, then passes valid snapshots or validation errors to renderer; no domain business logic |

### `public/snapshotValidation.js`

| Aspect | Detail |
|--------|--------|
| Role | Presentation-boundary validation for incoming WebSocket snapshot payloads |
| Dependencies | None |
| Exported functions | `validateSnapshot(value)` |
| Exported constants | `MAX_VALID_BALANCE` (999_999), `SNAPSHOT_FIELDS` |
| Return shape | `{ ok: true, snapshot }` or `{ ok: false, reason: string }` |
| Validation rules | Plain object with `active` (boolean), `balance` (finite non-negative integer ≤ `MAX_VALID_BALANCE`), `timestamp` (finite number) |
| Invariant | Pure validation only; no rendering, transport, or domain mutation |

### `public/canvasLayout.js`

| Aspect | Detail |
|--------|--------|
| Role | Presentation layout constants and pure geometry (colors, ratios, target motion, sample grids) |
| Dependencies | None |
| Exported constants | `CANVAS_ELEMENT_ID`, color palette, connection statuses, status/target layout ratios, `TARGET_SAMPLE_GRID_*` |
| Exported functions | `getGridSpacing()`, `getStatusRectSamplePoint()`, `getStatusRectCenter()`, `getValidationBannerSamplePoint()`, `computeTargetPosition()`, `getTargetSamplePointsOnCanvas()` |

### `public/canvasRenderer.js`

| Aspect | Detail |
|--------|--------|
| Role | Canvas 2D streaming dashboard renderer (draw-only rAF loop) |
| Factory | `createCanvasRenderer(canvas, { targetMovementSpeed } = {})` |
| Dependencies | `canvasLayout.js` |
| Public API | `start()`, `stop()`, `setSnapshot(state)`, `setConnectionStatus(status)`, `setValidationError(message \| null)` |
| Invariant | Draw-only; no server or WebSocket code |

### `public/canvas.js`

| Aspect | Detail |
|--------|--------|
| Role | Stable barrel re-export for browser and Playwright helpers |
| Dependencies | `canvasLayout.js`, `canvasRenderer.js` |
| Invariant | Preserves existing import path `./canvas.js` for consumers |

### `public/canvas.js` (renderer API summary)

### `helpers/pixel.js`

| Aspect | Detail |
|--------|--------|
| Role | Playwright pixel capture, RGB inspection, and color transition polling |
| Dependencies | `public/canvasLayout.js` (color palette and layout constants) |
| Exported functions | `getPixelColor(page, x, y)`, `getCanvasDimensions(page)`, `getRendererElapsedMs(page)`, `getDefaultStatusSamplePoint(page)`, `getDefaultValidationBannerSamplePoint(page)`, `waitUntilColorChanges(page, options)`, `waitUntilValidationBanner(page, options?)`, `isTargetReady(page)`, `waitUntilTargetReady(page, options)`, `hexToRgb(hex)`, `colorsMatch(actual, expected, tolerance?)` |
| Exported constants | `CANVAS_ELEMENT_ID` (re-export from `canvasLayout.js`), `DEFAULT_TIMEOUT_MS`, `DEFAULT_POLL_INTERVAL_MS`, `COLOR_MATCH_TOLERANCE`, `RGB_ACTIVE`, `RGB_INACTIVE`, `RGB_TARGET`, `RGB_VALIDATION_BANNER` |
| Error behavior | Throws descriptive errors with coordinates and RGB values on timeout or invalid bounds |
| Logging | Scope `pixel`: color transition success at `(x,y)`; target ready; validation banner appear; `error` on timeout or invalid args (not per-poll) |
| Invariant | Pixel-only state detection; no DOM locators or visibility checks; no coordinate math (delegates sample grids to `coordinate.js`); no WebSocket logic |

### `helpers/coordinate.js`

| Aspect | Detail |
|--------|--------|
| Role | Canvas → grid → target → center → mouse coordinate conversion for Playwright |
| Dependencies | `public/canvasLayout.js` (layout and target position math), `helpers/pixel.js` (`getCanvasDimensions`, `getRendererElapsedMs`) |
| Exported functions | `getCanvasGrid({ canvasWidth, canvasHeight })`, `getTargetCenterPoint({ elapsedMs, canvasWidth, canvasHeight, targetMovementSpeed? })`, `canvasPointToMouse({ canvasX, canvasY, boundingBox, canvasWidth, canvasHeight })`, `getRendererElapsedMs(page)` (re-export from `pixel.js`), `getCanvasBoundingBox(page)`, `canvasToMouse(page, options?)`, `getTargetMousePosition(page, options?)`, `getStatusRectMousePosition(page)` |
| Exported constants | `COORDINATE_TARGET` |
| Error behavior | Throws descriptive errors when animation start is missing, bounding box is unavailable, or target options are invalid |
| Logging | Scope `coordinate`: resolved canvas and mouse coordinates in `canvasToMouse()`; `error` on bounding box failure |
| Invariant | Coordinate conversion only; no pixel color inspection or WebSocket logic |

### `helpers/websocket.js`

| Aspect | Detail |
|--------|--------|
| Role | Playwright-side WebSocket interception for observe, log, delay, modify, and inject operations |
| Factory | `createWebSocketInterceptor(page, options?)` |
| Public API | `attach()`, `detach()`, `getObservedMessages()`, `clearObservedMessages()`, `injectToPage(message)`, `isAttached()` |
| Exported functions | `createWebSocketInterceptor(page, options?)`, `createForwardQueue()`, `normalizeMessage(message)` |
| Exported constants | `MESSAGE_DIRECTION_SERVER_TO_PAGE`, `MESSAGE_DIRECTION_PAGE_TO_SERVER`, `MESSAGE_DIRECTION_INJECTED`, `DEFAULT_WS_URL_PATTERN` |
| Options | `urlPattern`, `onMessage`, `onLog`, `serverToPageTransform`, `pageToServerTransform`, `delayMs`, `resolveDelayMs` |
| Event shape | `{ direction, message, timestampMs, deliveredAtMs }` — `deliveredAtMs` set after server→page forward completes |
| Error behavior | Throws when `injectToPage()` is called without an active attached connection |
| Logging | Scope `ws-helper`: attach/detach, interceptor connection established, every observed packet (direction + payload), dropped transforms (`warn`), injection errors (`error`) |
| Invariant | Opaque string payloads only; no snapshot field names or packet schema inside helper; `attach()` must run before navigation; ordered forward queue preserves message sequence under delay |

### `helpers/sleep.js`

| Aspect | Detail |
|--------|--------|
| Role | Shared async delay utility for polling and retry backoff |
| Exported functions | `sleep(ms)` |
| Dependencies | None |

### `helpers/fibonacci.js`

| Aspect | Detail |
|--------|--------|
| Role | Configurable Fibonacci delay sequence for WebSocket timing experiments |
| Dependencies | None (pure timing math; no WebSocket or app imports) |
| Exported functions | `getFibonacciDelayMs(index, options?)`, `generateFibonacciDelaySequence(count, options?)`, `createFibonacciDelayResolver(options?)` |
| Exported constants | `DEFAULT_FIBONACCI_SEED_MS` (1000), `DEFAULT_FIBONACCI_MAX_DELAY_MS` (8000) |
| Options | `seedMs` — both initial seeds (default 1000); `maxDelayMs` — per-value cap (default 8000) |
| Sequence | Index 0–1: seed; index 2+: sum of prior two values, each capped at `maxDelayMs`; default first six: 1000, 1000, 2000, 3000, 5000, 8000 ms |
| Integration | `createFibonacciDelayResolver()` returns a callback for `createWebSocketInterceptor({ resolveDelayMs })` |
| Invariant | Timing-only; no packet parsing, no transport logic |

### `helpers/offset.js`

| Aspect | Detail |
|--------|--------|
| Role | Pre-action coordinate refresh orchestration for Playwright mouse interactions |
| Dependencies | `helpers/coordinate.js` (`canvasToMouse`) |
| Exported functions | `recalculateMousePosition(page, options?)`, `createPositionRecalculator(page, coordinateOptions?)`, `runStepsWithDynamicOffset(page, steps, options?)` |
| Options | `coordinateOptions` — passthrough to `canvasToMouse` (target, elapsedMs, targetMovementSpeed, x, y) |
| Contract | Every `recalculateMousePosition` call performs fresh page reads (bounding box, canvas dimensions, renderer elapsed time for moving target); no module-level coordinate cache |
| Integration | `runProtectedMouseAction` injects `createPositionRecalculator()` into `act`; Phase 10 configurable interaction sequences use `runStepsWithDynamicOffset()` |
| Invariant | Orchestration only; no pixel color inspection, WebSocket logic, or duplicated offset/scale math |

### `helpers/circuitBreaker.js`

| Aspect | Detail |
|--------|--------|
| Role | Fibonacci-backed retry state machine for transient canvas automation failures |
| Dependencies | `helpers/fibonacci.js` (inter-attempt delays), `helpers/pixel.js` (validation/verify defaults), `helpers/offset.js` (pre-action coordinate refresh), `helpers/coordinate.js` (coordinate resolution error mapping) |
| Factory | `createCircuitBreaker(options?)` |
| Public API | `run(fn, context?)`, `getState()`, `getAttemptCount()`, `getFailures()`, `reset()` |
| Exported functions | `createCircuitBreaker(options?)`, `createTransientError(reason, message, cause?)`, `createTransientAutomationError()`, `createCircuitOpenError()`, `isTransientAutomationError(error)`, `isCircuitOpenError(error)`, `runProtectedMouseAction(page, circuitBreaker, options?)` |
| Exported constants | `CIRCUIT_STATE_CLOSED`, `CIRCUIT_STATE_OPEN`, `FAILURE_REASON_*`, `DEFAULT_FAILURE_THRESHOLD` (6), `DEFAULT_VALIDATE_TIMEOUT_MS` (2000), `TRANSIENT_AUTOMATION_ERROR_NAME`, `CIRCUIT_OPEN_ERROR_NAME` |
| Exported errors | Factory-created errors with `name` + typed fields (`transient`, `reason`, `attemptCount`, etc.) — no ES classes |
| Options | `failureThreshold` — failures before circuit opens (default 6); `resolveDelayMs` — per-attempt backoff (default `createFibonacciDelayResolver()`); `isTransientError` — classifier (default checks `error.transient === true`); `onRetry` — hook `{ attemptIndex, reason, delayMs }` |
| Orchestrator | `runProtectedMouseAction` runs validate → act (with injected `recalculatePosition`) → verify inside `circuitBreaker.run`; default `act` recalculates immediately before click; each retry re-enters the full loop with fresh pixels and coordinates |
| Error behavior | Non-transient errors propagate immediately; circuit open throws `CircuitOpenError` with attempt count and failure history |
| Logging | Scope `circuit-breaker`: default `onRetry` logs `warn` with attempt/reason/delay; `error` on non-transient failures and circuit open |
| Invariant | No hardcoded inter-attempt sleep durations; retry delays come only from `resolveDelayMs`; pixel/color business rules stay in `pixel.js` |

### `helpers/mouseInteractions.js`

| Aspect | Detail |
|--------|--------|
| Role | Configurable Playwright mouse interaction sequences (move, hover, click, optional drag) with dynamic coordinates and step timing |
| Dependencies | `helpers/offset.js` (`runStepsWithDynamicOffset`) |
| Exported functions | `createMoveStep(options?)`, `createHoverStep(options?)`, `createClickStep(options?)`, `createDragStep({ distancePx, direction, steps, ... })`, `executeInteractionStep(page, step, recalculatePosition)`, `runInteractionSequence(page, steps, options?)` |
| Exported constants | `INTERACTION_TYPE_MOVE`, `INTERACTION_TYPE_HOVER`, `INTERACTION_TYPE_CLICK`, `INTERACTION_TYPE_DRAG`, `DRAG_DIRECTION` (`RIGHT`, `LEFT`, `UP`, `DOWN` unit vectors), `DEFAULT_STEP_DELAY_MS` (0), `DEFAULT_HOVER_MS` (100) |
| Step descriptor | `{ type, delayAfterMs?, hoverMs?, drag?: { distancePx, direction, steps } }` — array order defines scenario order |
| Options | `coordinateOptions` — passthrough to `runStepsWithDynamicOffset`; `defaultDelayMs` — delay after each step unless step sets `delayAfterMs` |
| Return shape | `runInteractionSequence` → `{ x, y }` from the last step that produced coordinates |
| Drag contract | Recalculate start position once per drag step; interpolate `steps` sub-moves along `direction` for `distancePx`; no default drag distance |
| Error behavior | Throws on unknown step type, missing drag params, or invalid direction |
| Logging | Scope `playwright`: each mouse move/hover/click/drag with coordinates; sequence start/end |
| Integration | Composes with `runProtectedMouseAction` via custom `act`; uses `runStepsWithDynamicOffset` for per-step coordinate refresh |
| Invariant | Playwright `page.mouse` only; no DOM locators, pixel inspection, coordinate math, or WebSocket logic |

### `tests/canvas.spec.js`

| Aspect | Detail |
|--------|--------|
| Role | End-to-end Playwright spec for gray→green status transition |
| Runner | `node:test` with `playwright` core (`chromium.launch`) |
| Dependencies | `helpers/pixel.js`, `helpers/circuitBreaker.js`, `helpers/mouseInteractions.js`, `helpers/assertions.js`, `tests/support/testServer.js` |
| Public API | None (test suite) |
| Invariant | Pixel-only state detection via helpers; no DOM locators in spec; target click uses circuit breaker and interaction sequence for transient recovery |

### `tests/corruptedPackets.spec.js`

| Aspect | Detail |
|--------|--------|
| Role | End-to-end Playwright spec for corrupted balance injection via WebSocket interception |
| Runner | `node:test` with `playwright` core (`chromium.launch`) |
| Dependencies | `helpers/assertions.js`, `helpers/websocket.js`, `tests/support/testServer.js` |
| Public API | None (test suite) |
| Invariant | Corruption transforms live in spec (not helper); business-scenario assertions via `helpers/assertions.js`; no DOM locators |

### `tests/chainedActions.spec.js`

| Aspect | Detail |
|--------|--------|
| Role | End-to-end Playwright spec for scenario-defined mouse interaction sequences |
| Runner | `node:test` with `playwright` core (`chromium.launch`) |
| Dependencies | `helpers/assertions.js`, `helpers/coordinate.js`, `helpers/mouseInteractions.js`, `tests/support/testServer.js` |
| Public API | None (test suite) |
| Invariant | Pixel-only waits; configurable move/click and optional drag sequences; no DOM locators |

### `tests/support/testServer.js`

| Aspect | Detail |
|--------|--------|
| Role | Integration test server lifecycle with dynamic port allocation |
| Exported functions | `reserveAvailablePort()`, `waitForServerReady(baseUrl, timeoutMs?)`, `waitForProcessExit(childProcess, timeoutMs?)`, `startTestServer(projectRoot)`, `stopTestServer(testServer)` |
| Exported constants | `SERVER_READY_POLL_MS`, `SERVER_READY_TIMEOUT_MS`, `SERVER_SHUTDOWN_TIMEOUT_MS` |
| Return shape | `startTestServer` → `{ port, baseUrl, process }` |
| Invariant | Each integration suite gets an OS-assigned free port so parallel `node --test` file runs do not collide |

### `helpers/assertions.js`

| Aspect | Detail |
|--------|--------|
| Role | Reusable business-scenario assertion helpers for Playwright tests |
| Dependencies | `helpers/pixel.js`, `helpers/coordinate.js` |
| Exported functions | `assertCanvasReady(page, options?)`, `assertStateTransition(page, { from, to, ...waitOptions })`, `assertBalanceDisplayed(page, options?)`, `assertTargetColor(page, options?)`, `assertPacketRejected(page, options)`, `resolveStateColor(state)` |
| Options | `assertBalanceDisplayed`: `equals`, `notEquals`, `atLeast`; `assertPacketRejected`: `baselineBalance`, `expectBannerVisible` (default `true`), passthrough `timeoutMs` / `pollIntervalMs` |
| State mapping | `'active' \| 'inactive'` → status rect RGB via `resolveStateColor()` |
| Logging | Scope `assert`: pass/fail per assertion with context (`assertStateTransition active→inactive`, balance constraints, etc.) |
| Invariant | Business-scenario orchestration only; no DOM locators, WebSocket interception, or duplicated pixel/color math |

### `tests/helpers/logging.spec.js`

| Aspect | Detail |
|--------|--------|
| Role | Phase 13 acceptance — verifies all seven event categories write to `logs/app.log` |
| Dependencies | `app/logger.js`, helpers under test, `tests/support/testServer.js` |
| Invariant | Clears log file per test; polls for async append completion |

## Planned Modules (by Phase)

| Module | Phase | Purpose |
|--------|-------|---------|
| _(none pending)_ | — | — |

## Interface Contracts

### State Snapshot (WebSocket payload)

```json
{
  "active": false,
  "balance": 0,
  "timestamp": 1719500000000
}
```

- Serialized as JSON string by server; parsed by client.
- Do not add fields without updating this document, [HLD.md](./HLD.md), and the relevant phase spec.

### Logger Entry Format

```
[ISO8601] [LEVEL] [scope] message
```

### Factory Pattern Convention

Modules expose `createX()` factories returning a narrow public object. Closures hold private state. No global singletons except composition root wiring in `server.js`.

## Error Handling Conventions

- Log errors with scope and message via `createLogger`.
- WebSocket `error` handlers log but do not crash the process.
- Graceful shutdown: `SIGINT`/`SIGTERM` → stop timers → close HTTP server.

## Testing Layout

```
tests/
  canvas.spec.js           Gray→green E2E automation
  chainedActions.spec.js   Configurable mouse interaction sequences
  corruptedPackets.spec.js Corrupted WebSocket payload scenarios
  support/                 Shared test infrastructure (dynamic test server)
  helpers/                 Unit tests for helper modules (Node --test)
helpers/
  pixel.js
  coordinate.js
  websocket.js
  fibonacci.js
  circuitBreaker.js
  offset.js
  mouseInteractions.js
  assertions.js
```

Run: `npm test` → `node --test tests/**/*.spec.js`

## Sync Checklist

When changing a module:

1. Update this LLD if API, constants, or responsibilities change.
2. Update [HLD.md](./HLD.md) if layer boundaries or data flow change.
3. Add or update [ADR.md](./ADR.md) entry if the change reflects a deliberate design decision.
4. Update the relevant [phase document](./phases/) if scope or acceptance criteria shift.
5. Update [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) checklists when phase work completes.
6. Update [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md) when runtime interaction flows change.

## Related Documents

- [README.md](./README.md) — roadmap, architectural rules, phase index
- [HLD.md](./HLD.md) — system layers, terminology, data flow
- [ADR.md](./ADR.md) — architectural decision records
- [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) — phase progress and checklists
- [DIAGRAMS.md](./DIAGRAMS.md) — architecture and flow diagrams
- [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md) — runtime sequence diagrams
- [phases/](./phases/) — phased implementation specifications
