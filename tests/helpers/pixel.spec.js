import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  COLOR_ACTIVE,
  COLOR_INACTIVE,
  COLOR_TARGET_BLOCK,
} from "../../public/canvas.js";
import {
  colorsMatch,
  hexToRgb,
  RGB_ACTIVE,
  RGB_INACTIVE,
  RGB_TARGET,
} from "../../helpers/pixel.js";

describe("hexToRgb", () => {
  it("converts active green hex to RGB", () => {
    assert.deepEqual(hexToRgb(COLOR_ACTIVE), { r: 34, g: 197, b: 94 });
  });

  it("converts inactive gray hex to RGB", () => {
    assert.deepEqual(hexToRgb(COLOR_INACTIVE), { r: 107, g: 114, b: 128 });
  });

  it("converts target block blue hex to RGB", () => {
    assert.deepEqual(hexToRgb(COLOR_TARGET_BLOCK), { r: 59, g: 130, b: 246 });
  });

  it("throws for invalid hex values", () => {
    assert.throws(() => hexToRgb("bad"), /Invalid hex color/);
  });
});

describe("colorsMatch", () => {
  it("matches identical RGB objects", () => {
    assert.equal(colorsMatch(RGB_ACTIVE, RGB_ACTIVE), true);
  });

  it("matches hex strings to RGB objects", () => {
    assert.equal(colorsMatch(RGB_ACTIVE, COLOR_ACTIVE), true);
    assert.equal(colorsMatch(RGB_INACTIVE, COLOR_INACTIVE), true);
    assert.equal(colorsMatch(RGB_TARGET, COLOR_TARGET_BLOCK), true);
  });

  it("matches within tolerance", () => {
    assert.equal(
      colorsMatch({ r: 34, g: 197, b: 94 }, { r: 36, g: 199, b: 96 }, 5),
      true,
    );
  });

  it("rejects mismatched colors outside tolerance", () => {
    assert.equal(colorsMatch(RGB_ACTIVE, RGB_INACTIVE), false);
    assert.equal(
      colorsMatch({ r: 34, g: 197, b: 94 }, { r: 40, g: 197, b: 94 }, 2),
      false,
    );
  });
});
