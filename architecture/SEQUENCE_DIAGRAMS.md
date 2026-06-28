# Sequence Diagrams

> **Living document.** Runtime behavior of the Canvas Automation Demo, expressed as Mermaid sequence diagrams. Update when implementation changes or new phases introduce new flows.

## Diagram Index

| Diagram | Status | Introduced By |
|---------|--------|---------------|
| [System Startup](#system-startup-implemented) | Implemented | Phase 1 |
| [WebSocket Update Flow](#websocket-update-flow-implemented) | Implemented | Phase 1 |
| [Playwright Automation Flow](#playwright-automation-flow-implemented) | Implemented | Phases 3–5, 9 |
| [Packet Interception Flow](#packet-interception-flow-implemented) | Implemented | Phases 6–7, 11 |
| [Circuit Breaker Flow](#circuit-breaker-flow-implemented) | Implemented | Phases 8–9 |
| [Configurable Mouse Interactions Flow](#configurable-mouse-interactions-flow-implemented--phase-10) | Implemented | Phase 10 |

**Status legend:** **Implemented** — reflects current code. **Partial** — core flow implemented; later-phase branches still pending. **Planned** — specified in phase docs; diagram shows intended behavior before implementation.

Related: [DIAGRAMS.md](DIAGRAMS.md) (architecture and flow diagrams), [HLD.md](HLD.md) (layer model, terminology), [LLD.md](LLD.md) (module APIs), [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) (phase progress), [ADR.md](ADR.md) (decision records).

---

## System Startup (Implemented)

**Phase:** Phase 1 — [Improve Canvas](phases/phase-01-improve-canvas.md)

**Explanation:** When `npm start` runs, the Node composition root wires Express, HTTP, domain state, and WebSocket broadcasting. The browser loads static assets, initializes the canvas renderer, starts the animation loop, and opens a WebSocket connection. State timers begin only after the HTTP server is listening.

```mermaid
sequenceDiagram
  autonumber
  participant Browser
  participant Express as Express<br/>(app/server.js)
  participant State as Application State<br/>(app/state.js)
  participant WebSocket as WebSocket Transport<br/>(app/websocket.js)
  participant Canvas as Canvas Renderer<br/>(public/canvas.js)

  Note over Express,State: Server process startup
  Express->>Express: Create HTTP server, static middleware
  Express->>State: createAppState()
  Express->>WebSocket: attachWebSocketServer(httpServer, appState)
  Express->>Express: httpServer.listen(PORT)
  Express->>State: start() — active/balance timers
  Express->>WebSocket: startBroadcasting()

  Note over Browser,Canvas: Browser startup
  Browser->>Express: GET / (index.html, client.js, canvas.js)
  Express-->>Browser: Static assets
  Browser->>Canvas: createCanvasRenderer(canvas)
  Canvas->>Canvas: resize(), register resize listener
  Browser->>Canvas: start() — begin rAF loop
  Browser->>WebSocket: WebSocket connect
  WebSocket-->>Browser: Initial snapshot JSON
  Browser->>Canvas: setSnapshot(state)
  WebSocket->>WebSocket: Begin interval broadcast (1s)
```

---

## WebSocket Update Flow (Implemented)

**Phase:** Phase 1 — [Improve Canvas](phases/phase-01-improve-canvas.md); target motion added in Phase 2 — [Moving Target](phases/phase-02-moving-target.md)

**Explanation:** Domain state owns business logic and exposes an immutable snapshot DTO. The WebSocket layer polls snapshots on an interval and on connect; it never mutates state. The browser client parses JSON, validates via `validateSnapshot()` ([ADR-014](ADR.md#adr-014-client-side-snapshot-validation-at-presentation-boundary)), and caches valid snapshots via `setSnapshot()`; rejected payloads show a validation banner while preserving the last good snapshot. A separate `requestAnimationFrame` loop in the canvas renderer redraws all dashboard layers every frame, independent of the WS broadcast interval. Each frame computes the moving target block position from `elapsedMs` via `computeTargetPosition()` before drawing (see [ADR-008](ADR.md#adr-008-client-side-deterministic-target-motion)).

```mermaid
sequenceDiagram
  autonumber
  participant State as Application State<br/>(app/state.js)
  participant WebSocket as WebSocket Transport<br/>(app/websocket.js)
  participant Browser as Browser Client<br/>(public/client.js)
  participant Renderer as Canvas Renderer<br/>(public/canvas.js)
  participant Canvas as Canvas 2D API

  loop Every BROADCAST_INTERVAL_MS (1000ms)
    State->>State: Timers mutate active / balance
    WebSocket->>State: getSnapshot()
    State-->>WebSocket: { active, balance, timestamp }
    WebSocket->>WebSocket: JSON.stringify(snapshot)
    WebSocket->>Browser: WebSocket message
    Browser->>Browser: JSON.parse(event.data)
    Browser->>Browser: validateSnapshot(parsed)
    alt valid snapshot
      Browser->>Renderer: setSnapshot(state)
    else invalid snapshot
      Browser->>Renderer: setValidationError(reason)
      Note over Renderer: last valid snapshot unchanged
    end
  end

  par Independent animation loop
    loop Every animation frame
      Renderer->>Renderer: computeTargetPosition(elapsedMs, canvas size)
      Renderer->>Renderer: drawFrame() — read cached snapshot + connection status
      Renderer->>Canvas: grid, header, status, balance, moving target, loading
    end
  end

  Note over Renderer,Canvas: Renderer has no upstream calls to server or WebSocket
```

---

## Playwright Automation Flow (Implemented)

**Phases:** [3 — Pixel Detection](phases/phase-03-pixel-detection.md), [4 — Coordinate Engine](phases/phase-04-coordinate-engine.md), [5 — Playwright Automation](phases/phase-05-playwright-automation.md), [9 — Dynamic Offset](phases/phase-09-dynamic-offset-recalculation.md), [10 — Chained Actions](phases/phase-10-chained-actions.md)

**Explanation:** Playwright drives the browser without DOM locators. Pixel helpers read canvas RGB values to detect state (e.g., gray → green). Before each mouse interaction, the dynamic offset layer recalculates canvas-to-mouse coordinates via fresh bounding box, canvas dimension, and renderer elapsed-time reads. Phase 10 adds configurable multi-step mouse interactions (move, hover, click, optional drag) composed from scenario-defined sequences — see [Configurable Mouse Interactions Flow](#configurable-mouse-interactions-flow-implemented--phase-10).

```mermaid
sequenceDiagram
  autonumber
  participant Playwright as Playwright<br/>(tests/)
  participant Pixel as Pixel Detection<br/>(helpers/pixel.js)
  participant Offset as Dynamic Offset<br/>(helpers/offset.js)
  participant Coord as Coordinate Engine<br/>(helpers/coordinate.js)
  participant Mouse as Mouse Actions
  participant Canvas as Canvas Renderer<br/>(public/canvas.js)

  Playwright->>Playwright: Launch browser, navigate to app
  Playwright->>Pixel: waitUntilColorChanges(page, expected)
  Pixel->>Canvas: Read pixel RGB via page.evaluate
  Canvas-->>Pixel: RGB values
  Pixel-->>Playwright: Color transition confirmed

  Playwright->>Pixel: isTargetReady(page)
  Pixel->>Canvas: Sample target region pixels
  Pixel-->>Playwright: Target ready

  Playwright->>Offset: recalculateMousePosition(page, targetRef)
  Offset->>Coord: canvasToMouse — fresh bbox + dimensions + elapsedMs
  Coord-->>Offset: { x, y }
  Offset-->>Playwright: { x, y }

  Playwright->>Mouse: move / click at (x, y)
  Mouse->>Canvas: Browser dispatches pointer events
  Canvas->>Canvas: Re-render from latest WS state
```

---

## Packet Interception Flow (Implemented)

**Phases:** [6 — WebSocket Interception](phases/phase-06-websocket-interception.md) (observe, log, delay, modify, inject), [7 — Fibonacci Delay](phases/phase-07-fibonacci-delay.md) (via `helpers/fibonacci.js` + `resolveDelayMs`), [11 — Corrupted Packet Injection](phases/phase-11-corrupted-packet-injection.md) (corrupted balance scenarios)

**Explanation:** A Playwright-side interception layer (`helpers/websocket.js`) sits between the server WebSocket and the browser client via `page.routeWebSocket` + `connectToServer()`. Tests observe, log, delay, modify, or inject opaque string payloads without changing server broadcast logic. Fibonacci delay scheduling (Phase 7) and corrupted balance scenarios (Phase 11) build on this helper.

```mermaid
sequenceDiagram
  autonumber
  participant Server as WebSocket Transport<br/>(app/websocket.js)
  participant WS as WebSocket Transport
  participant Intercept as Interception Layer<br/>(helpers/websocket.js)
  participant Delay as Delay Injection<br/>(Fibonacci, Phase 7)
  participant Modify as Packet Modification<br/>(Phase 11)
  participant Browser as Browser Client<br/>(public/client.js)
  participant Validate as Snapshot Validation<br/>(public/snapshotValidation.js)
  participant Renderer as Canvas Renderer<br/>(public/canvas.js)

  Server->>WS: broadcast getSnapshot()
  WS->>Intercept: Raw JSON message (Playwright route)
  Intercept->>Intercept: Observe / log message

  alt Delay injection (Phase 6 via delayMs / resolveDelayMs; Fibonacci in Phase 7)
    Intercept->>Intercept: ordered forward queue + sleep(ms)
  end

  alt Modify / inject (Phase 6 implemented; corrupted packets Phase 11)
    Intercept->>Modify: serverToPageTransform(rawString)
    Modify-->>Intercept: altered string payload
  end

  Intercept->>Browser: Forward (possibly delayed/modified) message
  Browser->>Browser: JSON.parse(event.data)
  Browser->>Validate: validateSnapshot(parsed)
  alt valid snapshot
    Validate-->>Browser: ok
    Browser->>Renderer: setSnapshot(state)
  else corrupt / invalid snapshot
    Validate-->>Browser: rejection reason
    Browser->>Renderer: setValidationError(reason)
    Note over Renderer: keep last valid snapshot;<br/>draw validation banner
  end

  Note over Server,Intercept: Server never aware of interception;<br/>domain rules remain in app/state.js
```

---

## Circuit Breaker Flow (Implemented)

**Phases:** [8 — Circuit Breaker](phases/phase-08-circuit-breaker.md), [9 — Dynamic Offset](phases/phase-09-dynamic-offset-recalculation.md)

**Explanation:** Before each mouse action, automation validates pixels and recalculates coordinates immediately before act via `recalculatePosition` (no cached `{ x, y }`). Transient failures (stale frame, repaint lag, coordinate drift) trigger intelligent retries via the circuit breaker — no fixed sleeps. Success closes the retry loop and proceeds; repeated failures open the circuit and fail the test with diagnostic context.

```mermaid
sequenceDiagram
  autonumber
  participant Pixel as Pixel Validation<br/>(helpers/pixel.js)
  participant Offset as Dynamic Offset<br/>(helpers/offset.js)
  participant Coord as Coordinate Engine<br/>(helpers/coordinate.js)
  participant Mouse as Mouse Actions<br/>(Playwright)
  participant CB as Circuit Breaker<br/>(helpers/circuitBreaker.js)
  participant Canvas as Canvas Renderer<br/>(public/canvas.js)

  loop Until success or circuit open
    Pixel->>Canvas: Sample pixel / target color
    alt Pixel mismatch or not ready
      Canvas-->>Pixel: Unexpected RGB
      Pixel->>CB: recordFailure(reason)
      CB->>CB: Retry with backoff (no fixed sleep)
    else Pixel valid
      Pixel-->>Offset: Proceed
      Offset->>Coord: recalculateMousePosition — fresh reads
      Coord-->>Offset: { x, y }
      Offset->>Mouse: click / hover at (x, y)
      Mouse->>Canvas: Dispatch pointer event

      alt Action succeeded (post-condition pixels OK)
        Canvas-->>CB: Expected state
        CB->>CB: recordSuccess — exit loop
      else Stale frame / drift / repaint lag
        Canvas-->>CB: Failure detected
        CB->>CB: recordFailure — retry
      end
    end
  end

  Note over CB: Opens after threshold;<br/>throws with attempt count and context
```

---

## Configurable Mouse Interactions Flow (Implemented — Phase 10)

**Phase:** [10 — Chained Actions](phases/phase-10-chained-actions.md)

**Explanation:** After pixel validation passes, tests run a scenario-defined sequence of mouse interactions. Each step recalculates coordinates via the dynamic offset layer. Supported step types include move, hover, click, and optional drag (distance, direction, and steps configured per scenario — no fixed pixel offset). Timing between steps is configurable for future race-condition testing. All interaction logic stays in helpers; no DOM locators.

```mermaid
sequenceDiagram
  autonumber
  participant Test as Playwright Test
  participant Pixel as Pixel Validation<br/>(helpers/pixel.js)
  participant Mouse as Mouse Interactions<br/>(helpers/mouseInteractions.js)
  participant Offset as Dynamic Offset<br/>(helpers/offset.js)
  participant Coord as Coordinate Engine<br/>(helpers/coordinate.js)
  participant Canvas as Canvas Renderer<br/>(public/canvas.js)

  Test->>Pixel: waitUntilTargetReady / color checks
  Pixel->>Canvas: Sample pixels
  Pixel-->>Test: Validation passed

  Test->>Mouse: runInteractionSequence(page, scenarioSteps)

  loop For each configured step
    Mouse->>Offset: recalculateMousePosition (fresh reads)
    Offset->>Coord: canvasToMouse
    Coord-->>Offset: { x, y }
    Offset-->>Mouse: { x, y }

    alt step type = move or hover
      Mouse->>Canvas: page.mouse.move(x, y)
    else step type = click
      Mouse->>Canvas: page.mouse.click(x, y)
    else step type = drag (optional)
      Note over Mouse: drag params from scenario<br/>(distance, direction, steps)
      Mouse->>Canvas: down → move → up
    end

    opt scenario delayMs between steps
      Mouse->>Mouse: await configured delay
    end
  end
```

---

## Maintenance Notes

When implementing a phase:

1. Move the relevant diagram from **Planned** to **Implemented** in the index table.
2. Align participant names with [LLD.md](LLD.md) module catalog.
3. Update [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) phase links if new flows are added.
4. Keep structural and flowchart views in [DIAGRAMS.md](DIAGRAMS.md) in sync when layers or module dependencies change.

Phase 14 cross-check (2026-06-27): all sequence diagrams verified against implemented code; Packet Interception promoted to **Implemented**; flowchart hub added in [DIAGRAMS.md](DIAGRAMS.md).
