# Canvas Automation Demo

A Node.js sandbox that demonstrates HTML5 Canvas automation with WebSocket-driven state, pixel-based Playwright helpers, and a 14-phase modular architecture.

## Features

- Express + WebSocket server broadcasting `{ active, balance, timestamp }`
- Canvas-only streaming dashboard (status, balance, grid, moving target, validation banner)
- Playwright automation via pixels and coordinates (no DOM locators)
- WebSocket interception, Fibonacci delays, circuit breaker, corrupted-packet handling
- Structured logging to `logs/app.log`

## Requirements

- Node.js 18 or newer

## Setup

```bash
npm install
npx playwright install chromium
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

The status rectangle is **green** when `active` is `true` and **gray** when `active` is `false`.

## Project layout

```
app/            Server entry point, state, WebSocket, logging
public/         Static frontend (HTML, canvas renderer, WS client, validation)
helpers/        Playwright utilities (pixel, coordinate, sleep, websocket, assertions, …)
tests/          E2E specs, helper unit tests, test server support
logs/           Runtime log output (gitignored contents)
architecture/   Source of truth: HLD, LLD, ADR, phase specs, diagrams, status
```

## Scripts

| Command       | Description |
|---------------|-------------|
| `npm start`   | Start the HTTP/WebSocket server |
| `npm test`    | Run all helper unit tests and E2E specs (`node --test tests/**/*.spec.js`) |

## Architecture

Design documents live in [`architecture/`](architecture/README.md). Phase completion is tracked in [`architecture/IMPLEMENTATION_STATUS.md`](architecture/IMPLEMENTATION_STATUS.md).
