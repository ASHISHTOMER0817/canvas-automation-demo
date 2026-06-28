# System Diagrams

> **Living document.** Phase 14 deliverable hub — architecture and flow diagrams for the Canvas Automation Demo. Update when layers, modules, or runtime flows change. Step-by-step sequence detail lives in [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md).

## Diagram Index

| Deliverable | Section | Style | Detail sequences |
|-------------|---------|-------|------------------|
| Architecture diagram | [System architecture](#1-system-architecture) | Layered flowchart | — |
| Module diagram | [Module dependencies](#2-module-dependencies) | Dependency graph | — |
| Execution flow | [Execution flow](#3-execution-flow) | Process flowchart | [System Startup](./SEQUENCE_DIAGRAMS.md#system-startup-implemented) |
| WebSocket flow | [WebSocket flow](#4-websocket-flow) | Data-path flowchart | [WebSocket Update](./SEQUENCE_DIAGRAMS.md#websocket-update-flow-implemented), [Packet Interception](./SEQUENCE_DIAGRAMS.md#packet-interception-flow-implemented) |
| Playwright flow | [Playwright flow](#5-playwright-flow) | Automation pipeline flowchart | [Playwright Automation](./SEQUENCE_DIAGRAMS.md#playwright-automation-flow-implemented), [Circuit Breaker](./SEQUENCE_DIAGRAMS.md#circuit-breaker-flow-implemented), [Chained Actions](./SEQUENCE_DIAGRAMS.md#configurable-mouse-interactions-flow-implemented--phase-10) |

Related: [HLD.md](./HLD.md) (terminology, layers), [LLD.md](./LLD.md) (module APIs), [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) (phase progress), [ADR.md](./ADR.md) (decision records).

---

## 1. System Architecture

**Purpose:** Show Clean Architecture layers, external actors, and the snapshot DTO boundary between domain and presentation.

```mermaid
flowchart TB
  subgraph actors [External Actors]
    BrowserUser[Browser user]
    PlaywrightRunner[Playwright test runner]
  end

  subgraph infra [Infrastructure Layer]
    Server["app/server.js\n(composition root)"]
    Logger["app/logger.js"]
    LogsDir["logs/app.log"]
  end

  subgraph transport [Transport Layer]
    WSTransport["app/websocket.js\nbroadcast only"]
  end

  subgraph domain [Domain Layer]
    AppState["app/state.js\nactive, balance, timestamp"]
  end

  subgraph presentation [Presentation Layer]
    Client["public/client.js\nWS client + reconnect"]
    Validation["public/snapshotValidation.js"]
    Canvas["public/canvas.js\ndraw-only rAF renderer"]
  end

  subgraph automation [Automation Layer]
    Tests["tests/*.spec.js"]
    Helpers["helpers/*.js"]
    TestServer["tests/support/testServer.js"]
  end

  BrowserUser -->|HTTP GET| Server
  BrowserUser -->|WebSocket| WSTransport
  Server --> AppState
  Server --> WSTransport
  Server --> Logger
  WSTransport -->|getSnapshot| AppState
  WSTransport -->|JSON snapshot| Client
  Client --> Validation
  Validation -->|valid snapshot| Canvas
  Validation -->|rejection reason| Canvas
  Logger --> LogsDir

  PlaywrightRunner --> Tests
  Tests --> TestServer
  TestServer -->|spawn npm start| Server
  Tests --> Helpers
  Helpers -->|pixel reads via page.evaluate| Canvas
  Helpers --> Logger

  SnapshotDTO["Snapshot DTO\n{ active, balance, timestamp }"]
  AppState -.->|getSnapshot| SnapshotDTO
  SnapshotDTO -.->|WebSocket payload| Client
```

### Architectural rules reflected

| Rule | How the diagram shows it |
|------|--------------------------|
| **State owns business logic** | Only `app/state.js` sits in the Domain layer; timers mutate `active` and `balance` there. |
| **WebSocket owns transport** | `app/websocket.js` calls `getSnapshot()` and broadcasts — no domain mutation. |
| **Canvas owns rendering** | `public/canvas.js` receives snapshots via `setSnapshot()`; no upstream server calls from canvas code. |
| **Playwright interacts via pixels** | Automation layer reads canvas pixels through helpers — no DOM locators. |
| **Modules stay small** | Each box maps to one file with a single responsibility (see [Module dependencies](#2-module-dependencies)). |

---

## 2. Module Dependencies

**Purpose:** Map file-level import relationships. Arrows follow dependency direction (importer → importee). No `app/` module imports from `helpers/` or `tests/`.

```mermaid
flowchart TB
  subgraph appDir [app/]
    serverJs[server.js]
    stateJs[state.js]
    websocketJs[websocket.js]
    loggerJs[logger.js]
  end

  subgraph publicDir [public/]
    clientJs[client.js]
    canvasJs[canvas.js]
    canvasLayoutJs[canvasLayout.js]
    canvasRendererJs[canvasRenderer.js]
    snapshotValidationJs[snapshotValidation.js]
  end

  subgraph helpersDir [helpers/]
    pixelJs[pixel.js]
    coordinateJs[coordinate.js]
    offsetJs[offset.js]
    sleepJs[sleep.js]
    websocketHelperJs[websocket.js]
    fibonacciJs[fibonacci.js]
    circuitBreakerJs[circuitBreaker.js]
    mouseInteractionsJs[mouseInteractions.js]
    assertionsJs[assertions.js]
  end

  subgraph testsDir [tests/]
    canvasSpec[canvas.spec.js]
    chainedSpec[chainedActions.spec.js]
    corruptedSpec[corruptedPackets.spec.js]
    testServerJs[support/testServer.js]
  end

  serverJs --> stateJs
  serverJs --> websocketJs
  serverJs --> loggerJs
  websocketJs --> loggerJs

  clientJs --> canvasJs
  clientJs --> snapshotValidationJs

  canvasJs --> canvasLayoutJs
  canvasJs --> canvasRendererJs
  canvasRendererJs --> canvasLayoutJs

  pixelJs --> canvasLayoutJs
  pixelJs --> loggerJs
  coordinateJs --> canvasLayoutJs
  coordinateJs --> pixelJs
  coordinateJs --> loggerJs
  assertionsJs --> canvasLayoutJs
  assertionsJs --> pixelJs
  assertionsJs --> loggerJs
  offsetJs --> coordinateJs
  circuitBreakerJs --> offsetJs
  circuitBreakerJs --> fibonacciJs
  circuitBreakerJs --> pixelJs
  circuitBreakerJs --> sleepJs
  circuitBreakerJs --> loggerJs
  websocketHelperJs --> sleepJs
  websocketHelperJs --> loggerJs
  mouseInteractionsJs --> offsetJs
  mouseInteractionsJs --> sleepJs
  mouseInteractionsJs --> loggerJs

  canvasSpec --> circuitBreakerJs
  canvasSpec --> mouseInteractionsJs
  canvasSpec --> coordinateJs
  canvasSpec --> assertionsJs
  canvasSpec --> testServerJs
  chainedSpec --> assertionsJs
  chainedSpec --> coordinateJs
  chainedSpec --> mouseInteractionsJs
  chainedSpec --> testServerJs
  corruptedSpec --> assertionsJs
  corruptedSpec --> websocketHelperJs
  corruptedSpec --> testServerJs
```

**Notes:**

- `coordinate.js` → `pixel.js` (one-way: canvas dimensions and elapsed time); layout math lives in `canvasLayout.js` ([ADR-009](./ADR.md#adr-009-helpers-import-presentation-constants-from-canvasjs)).
- Helpers import `app/logger.js` for scoped logging only — no domain or transport logic crosses into helpers.
- `fibonacci.js` has no project imports (pure timing math).

---

## 3. Execution Flow

**Purpose:** End-to-end process lifecycle from `npm start` through browser startup to graceful shutdown.

For message-level detail, see [System Startup sequence](./SEQUENCE_DIAGRAMS.md#system-startup-implemented).

```mermaid
flowchart TD
  Start([npm start]) --> Compose[server.js wires Express HTTP state WS logger]
  Compose --> Listen[httpServer.listen PORT]
  Listen --> StartState[appState.start — active and balance timers]
  Listen --> StartBroadcast[startBroadcasting — interval + connect snapshot]

  Start --> BrowserOpen([Browser opens localhost])
  BrowserOpen --> GetAssets[GET index.html client.js canvas.js]
  GetAssets --> CreateRenderer[createCanvasRenderer canvas]
  CreateRenderer --> StartRAF[renderer.start — requestAnimationFrame loop]
  CreateRenderer --> WSConnect[WebSocket connect to host]

  WSConnect --> OnConnect[Server sends initial snapshot on connect]
  OnConnect --> ParseJSON[client.js JSON.parse message]
  ParseJSON --> Validate[validateSnapshot parsed]
  Validate -->|ok| SetSnapshot[renderer.setSnapshot]
  Validate -->|reject| SetError[renderer.setValidationError — keep last valid snapshot]
  SetSnapshot --> DrawLoop[rAF drawFrame each frame]
  SetError --> DrawLoop

  StartBroadcast --> PeriodicBroadcast[Every BROADCAST_INTERVAL_MS getSnapshot and send]
  PeriodicBroadcast --> ParseJSON

  StartState --> PeriodicBroadcast

  Signal([SIGINT or SIGTERM]) --> Shutdown[shutdown handler]
  Shutdown --> StopBroadcast[stopBroadcasting]
  Shutdown --> StopState[appState.stop — clear timers]
  Shutdown --> CloseHTTP[httpServer.close]
  CloseHTTP --> Exit([process.exit 0])
```

---

## 4. WebSocket Flow

**Purpose:** Snapshot data path in production and the Playwright interception path used in tests.

For step-by-step sequences, see [WebSocket Update Flow](./SEQUENCE_DIAGRAMS.md#websocket-update-flow-implemented) and [Packet Interception Flow](./SEQUENCE_DIAGRAMS.md#packet-interception-flow-implemented).

```mermaid
flowchart TD
  subgraph production [Production path — server to browser]
    Timers[state.js timers mutate active and balance]
    GetSnap[getSnapshot — active balance timestamp]
    Stringify[JSON.stringify snapshot]
    Broadcast[websocket.js send to all clients]
    ClientRecv[client.js onmessage]
    Parse[JSON.parse event.data]
    ValidateProd[validateSnapshot]
    ValidPath[setSnapshot — cache for rAF loop]
    InvalidPath[setValidationError — validation banner last valid preserved]
    Render[canvas.js drawFrame independent rAF]

    Timers --> GetSnap
    GetSnap --> Stringify
    Stringify --> Broadcast
    Broadcast --> ClientRecv
    ClientRecv --> Parse
    Parse --> ValidateProd
    ValidateProd -->|valid| ValidPath
    ValidateProd -->|invalid or corrupt| InvalidPath
    ValidPath --> Render
    InvalidPath --> Render
  end

  subgraph interception [Test interception path — Playwright]
    ServerSend[Server broadcasts raw JSON string]
    RouteWS[helpers/websocket.js page.routeWebSocket]
    Observe[Observe and log message]
    DelayOpt{Delay via delayMs or Fibonacci resolveDelayMs?}
    ModifyOpt{Modify or inject via serverToPageTransform?}
    ForwardQueue[Ordered forward queue]
    ForwardToPage[Forward to browser client]
    ValidateTest[Same validateSnapshot boundary]

    ServerSend --> RouteWS
    RouteWS --> Observe
    Observe --> DelayOpt
    DelayOpt -->|yes| ForwardQueue
    DelayOpt -->|no| ModifyOpt
    ForwardQueue --> ModifyOpt
    ModifyOpt -->|transform| ForwardToPage
    ModifyOpt -->|pass through| ForwardToPage
    ForwardToPage --> ValidateTest
    ValidateTest --> ValidPath
    ValidateTest --> InvalidPath
  end

  NoteServerUnaware[Server never aware of interception — domain rules stay in state.js]
  RouteWS -.-> NoteServerUnaware
```

---

## 5. Playwright Flow

**Purpose:** Consolidated end-to-end automation pipeline used by E2E specs.

For per-step sequences, see [Playwright Automation Flow](./SEQUENCE_DIAGRAMS.md#playwright-automation-flow-implemented), [Circuit Breaker Flow](./SEQUENCE_DIAGRAMS.md#circuit-breaker-flow-implemented), and [Configurable Mouse Interactions Flow](./SEQUENCE_DIAGRAMS.md#configurable-mouse-interactions-flow-implemented--phase-10).

```mermaid
flowchart TD
  TestStart([Test suite starts]) --> ReservePort[startTestServer — dynamic port spawn server]
  ReservePort --> Launch[Chromium launch]
  Launch --> AttachOpt{WS interception needed?}
  AttachOpt -->|yes corruptedPackets| AttachWS[createWebSocketInterceptor.attach before navigate]
  AttachOpt -->|no| Navigate
  AttachWS --> Navigate[page.goto baseUrl]
  Navigate --> CanvasReady[assertCanvasReady or waitUntilColorChanges]

  CanvasReady --> PixelWait[pixel.js — sample RGB via page.evaluate]
  PixelWait --> TargetReady{Target interaction needed?}
  TargetReady -->|yes| WaitTarget[isTargetReady / waitUntilTargetReady]
  TargetReady -->|no| CBEntry
  WaitTarget --> CBEntry

  CBEntry[circuitBreaker.runProtectedMouseAction or runInteractionSequence]
  CBEntry --> ValidateStep[Validate pixels — target ready color checks]
  ValidateStep -->|transient failure| Retry[Fibonacci backoff retry — no fixed sleep]
  Retry --> ValidateStep
  ValidateStep -->|valid| Recalc[offset.js recalculateMousePosition fresh reads]
  Recalc --> Coord[coordinate.js canvasToMouse — bbox dimensions elapsedMs]
  Coord --> MouseAct[page.mouse move hover click or drag sequence]
  MouseAct --> VerifyStep[Verify post-condition pixels]
  VerifyStep -->|transient failure| Retry
  VerifyStep -->|success| AssertBiz[assertions.js — business scenario checks]
  VerifyStep -->|circuit open| FailTest[Throw CircuitOpenError with diagnostics]

  AssertBiz --> LogWrite[Scoped logs to logs/app.log]
  LogWrite --> StopServer[stopTestServer — shutdown child process]
  FailTest --> StopServer
  StopServer --> TestEnd([Test complete])
```

### E2E spec mapping

| Spec | Key helpers used |
|------|------------------|
| `tests/canvas.spec.js` | pixel, coordinate, circuitBreaker, mouseInteractions, assertions |
| `tests/chainedActions.spec.js` | assertions, coordinate, mouseInteractions |
| `tests/corruptedPackets.spec.js` | websocket interceptor, assertions |

All specs use `tests/support/testServer.js` for isolated server lifecycle. No DOM locators anywhere in the pipeline.

---

## Maintenance Notes

When changing architecture or runtime behavior:

1. Update the relevant diagram in this file first if layer boundaries or module dependencies change.
2. Update matching sequence diagrams in [SEQUENCE_DIAGRAMS.md](./SEQUENCE_DIAGRAMS.md) for message-level detail.
3. Keep [LLD.md](./LLD.md) module catalog in sync with the module dependency graph.
4. Cross-check against [README § Architectural Rules](./README.md#architectural-rules) before marking Phase 14 complete.
