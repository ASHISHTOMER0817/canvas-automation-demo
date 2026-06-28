import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getGridSpacing,
  getStatusRectCenter,
  getStatusRectSamplePoint,
  STATUS_RECT_HEIGHT_RATIO,
  STATUS_RECT_WIDTH_RATIO,
  STATUS_RECT_X_RATIO,
  STATUS_RECT_Y_RATIO,
} from "../../public/canvas.js";
import {
  getTargetSamplePointsOnCanvas,
} from "../../public/canvasLayout.js";
import {
  canvasPointToMouse,
  COORDINATE_TARGET,
  getCanvasGrid,
  getTargetCenterPoint,
} from "../../helpers/coordinate.js";

describe("getCanvasGrid", () => {
  it("derives spacing and cell counts from canvas dimensions", () => {
    const canvasWidth = 800;
    const canvasHeight = 600;
    const expectedSpacing = getGridSpacing({ canvasWidth, canvasHeight });

    const grid = getCanvasGrid({ canvasWidth, canvasHeight });

    assert.equal(grid.spacing, expectedSpacing);
    assert.equal(grid.columns, Math.floor(canvasWidth / expectedSpacing));
    assert.equal(grid.rows, Math.floor(canvasHeight / expectedSpacing));
  });
});

describe("getTargetCenterPoint", () => {
  it("returns the center of the moving target for fixed elapsed time", () => {
    const canvasWidth = 1000;
    const canvasHeight = 800;
    const elapsedMs = 2500;

    const center = getTargetCenterPoint({ elapsedMs, canvasWidth, canvasHeight });

    assert.ok(center.x >= 0 && center.x <= canvasWidth);
    assert.ok(center.y >= 0 && center.y <= canvasHeight);
  });

  it("is deterministic for the same elapsed time", () => {
    const params = { elapsedMs: 1234, canvasWidth: 640, canvasHeight: 480 };
    const first = getTargetCenterPoint(params);
    const second = getTargetCenterPoint(params);

    assert.deepEqual(first, second);
  });
});

describe("canvasPointToMouse", () => {
  it("maps canvas pixels to mouse coordinates with 1:1 scale", () => {
    const mouse = canvasPointToMouse({
      canvasX: 100,
      canvasY: 50,
      boundingBox: { x: 10, y: 20, width: 800, height: 600 },
      canvasWidth: 800,
      canvasHeight: 600,
    });

    assert.deepEqual(mouse, { x: 110, y: 70 });
  });

  it("scales canvas coordinates when CSS size differs from bitmap size", () => {
    const mouse = canvasPointToMouse({
      canvasX: 400,
      canvasY: 300,
      boundingBox: { x: 0, y: 0, width: 400, height: 300 },
      canvasWidth: 800,
      canvasHeight: 600,
    });

    assert.deepEqual(mouse, { x: 200, y: 150 });
  });
});

describe("getStatusRectCenter", () => {
  it("lies at the geometric center of the status rectangle", () => {
    const canvasWidth = 1000;
    const canvasHeight = 800;
    const center = getStatusRectCenter({ canvasWidth, canvasHeight });
    const sample = getStatusRectSamplePoint({ canvasWidth, canvasHeight });

    const rectX = canvasWidth * STATUS_RECT_X_RATIO;
    const rectY = canvasHeight * STATUS_RECT_Y_RATIO;
    const rectWidth = canvasWidth * STATUS_RECT_WIDTH_RATIO;
    const rectHeight = canvasHeight * STATUS_RECT_HEIGHT_RATIO;

    assert.equal(center.x, rectX + rectWidth / 2);
    assert.equal(center.y, rectY + rectHeight / 2);
    assert.notEqual(center.x, sample.x);
    assert.notEqual(center.y, sample.y);
    assert.ok(center.x >= rectX && center.x <= rectX + rectWidth);
    assert.ok(center.y >= rectY && center.y <= rectY + rectHeight);
  });
});

describe("getTargetSamplePointsOnCanvas", () => {
  it("returns a grid of sample points around the live target center", () => {
    const canvasWidth = 1000;
    const canvasHeight = 800;
    const elapsedMs = 1500;
    const points = getTargetSamplePointsOnCanvas({ canvasWidth, canvasHeight, elapsedMs });
    const center = getTargetCenterPoint({ elapsedMs, canvasWidth, canvasHeight });

    assert.equal(points.length, 49);
    assert.ok(points.every((point) => Number.isInteger(point.x) && Number.isInteger(point.y)));
    assert.deepEqual(points[24], {
      x: Math.floor(center.x),
      y: Math.floor(center.y),
    });
  });
});

describe("COORDINATE_TARGET", () => {
  it("defines the supported coordinate target references", () => {
    assert.equal(COORDINATE_TARGET.STATUS_RECT_CENTER, "statusRectCenter");
    assert.equal(COORDINATE_TARGET.TARGET_CENTER, "targetCenter");
    assert.equal(COORDINATE_TARGET.CANVAS_POINT, "canvasPoint");
  });
});
