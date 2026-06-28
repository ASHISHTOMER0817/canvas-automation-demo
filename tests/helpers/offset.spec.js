import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { COORDINATE_TARGET } from "../../helpers/coordinate.js";
import {
  createPositionRecalculator,
  recalculateMousePosition,
  runStepsWithDynamicOffset,
} from "../../helpers/offset.js";
import { createCoordinateMockPage } from "../support/mockCoordinatePage.js";

const STATUS_RECT_OPTIONS = { target: COORDINATE_TARGET.STATUS_RECT_CENTER };

describe("recalculateMousePosition", () => {
  it("returns updated mouse coordinates when the canvas bounding box shifts", async () => {
    const page = createCoordinateMockPage({
      boundingBoxes: [
        { x: 0, y: 0, width: 800, height: 600 },
        { x: 50, y: 25, width: 800, height: 600 },
      ],
    });

    const first = await recalculateMousePosition(page, STATUS_RECT_OPTIONS);
    const second = await recalculateMousePosition(page, STATUS_RECT_OPTIONS);

    assert.equal(second.x, first.x + 50);
    assert.equal(second.y, first.y + 25);
  });
});

describe("createPositionRecalculator", () => {
  it("returns a function that recalculates on each invocation", async () => {
    const page = createCoordinateMockPage({
      boundingBoxes: [
        { x: 0, y: 0, width: 800, height: 600 },
        { x: 10, y: 0, width: 800, height: 600 },
      ],
    });

    const recalculate = createPositionRecalculator(page, STATUS_RECT_OPTIONS);
    const first = await recalculate();
    const second = await recalculate();

    assert.equal(second.x, first.x + 10);
  });
});

describe("runStepsWithDynamicOffset", () => {
  it("recalculates coordinates once per step", async () => {
    const page = createCoordinateMockPage();

    await runStepsWithDynamicOffset(
      page,
      [
        async ({ recalculatePosition }) => {
          await recalculatePosition();
        },
        async ({ recalculatePosition }) => {
          await recalculatePosition();
        },
      ],
      { coordinateOptions: STATUS_RECT_OPTIONS },
    );

    assert.equal(page.getBoundingBoxReadCount(), 2);
  });
});
