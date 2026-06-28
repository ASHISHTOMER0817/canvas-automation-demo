import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { COORDINATE_TARGET } from "../../helpers/coordinate.js";
import {
  createClickStep,
  createDragStep,
  createHoverStep,
  createMoveStep,
  DRAG_DIRECTION,
  executeInteractionStep,
  INTERACTION_TYPE_DRAG,
  runInteractionSequence,
} from "../../helpers/mouseInteractions.js";

import { createCoordinateMockPage } from "../support/mockCoordinatePage.js";

const STATUS_RECT_OPTIONS = { target: COORDINATE_TARGET.STATUS_RECT_CENTER };

function createMockRecalculatePosition({ x = 100, y = 200 } = {}) {
  let calls = 0;

  const recalculatePosition = async () => {
    calls += 1;
    return { x: x + calls - 1, y: y + calls - 1 };
  };

  return { recalculatePosition, getCallCount: () => calls };
}

function createMockPage() {
  const calls = {
    move: [],
    click: [],
    down: 0,
    up: 0,
  };

  return {
    mouse: {
      move: async (x, y) => {
        calls.move.push({ x, y });
      },
      click: async (x, y) => {
        calls.click.push({ x, y });
      },
      down: async () => {
        calls.down += 1;
      },
      up: async () => {
        calls.up += 1;
      },
    },
    calls,
  };
}

function createOffsetMockPage({ boundingBoxes, canvasWidth = 800, canvasHeight = 600 }) {
  const mouseCalls = {
    move: [],
    click: [],
    down: 0,
    up: 0,
  };

  const page = createCoordinateMockPage({ boundingBoxes, canvasWidth, canvasHeight });
  page.mouse = {
    move: async (x, y) => {
      mouseCalls.move.push({ x, y });
    },
    click: async (x, y) => {
      mouseCalls.click.push({ x, y });
    },
    down: async () => {
      mouseCalls.down += 1;
    },
    up: async () => {
      mouseCalls.up += 1;
    },
  };
  page.getBoundingBoxReads = () => page.getBoundingBoxReadCount();
  page.calls = mouseCalls;

  return page;
}

describe("createDragStep", () => {
  it("throws when drag params are missing", () => {
    assert.throws(() => createDragStep(), /Drag step requires/);
    assert.throws(
      () => createDragStep({ distancePx: 10 }),
      /Drag step requires/,
    );
  });

  it("returns a valid drag step descriptor", () => {
    const step = createDragStep({
      distancePx: 30,
      direction: DRAG_DIRECTION.RIGHT,
      steps: 5,
    });

    assert.equal(step.type, INTERACTION_TYPE_DRAG);
    assert.deepEqual(step.drag, {
      distancePx: 30,
      direction: DRAG_DIRECTION.RIGHT,
      steps: 5,
    });
  });
});

describe("executeInteractionStep", () => {
  it("moves the mouse for a move step", async () => {
    const page = createMockPage();
    const { recalculatePosition } = createMockRecalculatePosition();

    const result = await executeInteractionStep(
      page,
      createMoveStep(),
      recalculatePosition,
    );

    assert.deepEqual(result, { x: 100, y: 200 });
    assert.deepEqual(page.calls.move, [{ x: 100, y: 200 }]);
  });

  it("moves and dwells for a hover step", async () => {
    const page = createMockPage();
    const { recalculatePosition } = createMockRecalculatePosition();
    const startedAt = Date.now();

    await executeInteractionStep(
      page,
      createHoverStep({ hoverMs: 50 }),
      recalculatePosition,
    );

    assert.ok(Date.now() - startedAt >= 45);
    assert.deepEqual(page.calls.move, [{ x: 100, y: 200 }]);
  });

  it("clicks at recalculated coordinates", async () => {
    const page = createMockPage();
    const { recalculatePosition } = createMockRecalculatePosition();

    await executeInteractionStep(page, createClickStep(), recalculatePosition);

    assert.deepEqual(page.calls.click, [{ x: 100, y: 200 }]);
  });

  it("performs stepped drag along the configured direction", async () => {
    const page = createMockPage();
    const { recalculatePosition } = createMockRecalculatePosition({ x: 50, y: 60 });

    const result = await executeInteractionStep(
      page,
      createDragStep({
        distancePx: 30,
        direction: DRAG_DIRECTION.RIGHT,
        steps: 3,
      }),
      recalculatePosition,
    );

    assert.equal(page.calls.down, 1);
    assert.equal(page.calls.up, 1);
    assert.equal(page.calls.move.length, 4);
    assert.deepEqual(page.calls.move[0], { x: 50, y: 60 });
    assert.deepEqual(page.calls.move.at(-1), { x: 80, y: 60 });
    assert.deepEqual(result, { x: 80, y: 60 });
  });

  it("throws for unknown step types", async () => {
    const page = createMockPage();
    const { recalculatePosition } = createMockRecalculatePosition();

    await assert.rejects(
      () => executeInteractionStep(page, { type: "unknown" }, recalculatePosition),
      /Unknown interaction step type/,
    );
  });
});

describe("runInteractionSequence", () => {
  it("recalculates coordinates once per step", async () => {
    const page = createOffsetMockPage({
      boundingBoxes: [{ x: 0, y: 0, width: 800, height: 600 }],
    });

    await runInteractionSequence(
      page,
      [createMoveStep(), createHoverStep({ hoverMs: 0 }), createClickStep()],
      { coordinateOptions: STATUS_RECT_OPTIONS },
    );

    assert.equal(page.getBoundingBoxReads(), 3);
  });

  it("runs move, hover, and click in scenario order", async () => {
    const page = createOffsetMockPage({
      boundingBoxes: [{ x: 0, y: 0, width: 800, height: 600 }],
    });

    await runInteractionSequence(
      page,
      [
        createMoveStep(),
        createHoverStep({ hoverMs: 0 }),
        createClickStep(),
      ],
      { coordinateOptions: STATUS_RECT_OPTIONS },
    );

    assert.equal(page.calls.move.length, 2);
    assert.equal(page.calls.click.length, 1);
    assert.ok(page.calls.move.length > 0);
    assert.ok(page.calls.click.length > 0);
  });

  it("applies per-step delayAfterMs", async () => {
    const page = createOffsetMockPage({
      boundingBoxes: [{ x: 0, y: 0, width: 800, height: 600 }],
    });
    const startedAt = Date.now();

    await runInteractionSequence(
      page,
      [createMoveStep({ delayAfterMs: 40 }), createClickStep()],
      { coordinateOptions: STATUS_RECT_OPTIONS },
    );

    assert.ok(Date.now() - startedAt >= 35);
  });

  it("returns the last step position", async () => {
    const page = createOffsetMockPage({
      boundingBoxes: [{ x: 0, y: 0, width: 800, height: 600 }],
    });

    const result = await runInteractionSequence(
      page,
      [createMoveStep(), createClickStep()],
      { coordinateOptions: STATUS_RECT_OPTIONS },
    );

    assert.equal(typeof result.x, "number");
    assert.equal(typeof result.y, "number");
  });

  it("runs drag with scenario-defined distance via full sequence", async () => {
    const page = createOffsetMockPage({
      boundingBoxes: [{ x: 0, y: 0, width: 800, height: 600 }],
    });

    const result = await runInteractionSequence(
      page,
      [
        createDragStep({
          distancePx: 30,
          direction: DRAG_DIRECTION.RIGHT,
          steps: 3,
        }),
      ],
      { coordinateOptions: STATUS_RECT_OPTIONS },
    );

    assert.equal(page.calls.down, 1);
    assert.equal(page.calls.up, 1);
    assert.equal(page.calls.move.length, 4);
    assert.ok(result.x > 0);
  });
});
