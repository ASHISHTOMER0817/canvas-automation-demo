import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  assertBalanceDisplayed,
  assertPacketRejected,
  assertTargetColor,
  resolveStateColor,
} from "../../helpers/assertions.js";
import { getTargetSamplePointsOnCanvas } from "../../public/canvasLayout.js";
import { RGB_ACTIVE, RGB_INACTIVE, RGB_TARGET, RGB_VALIDATION_BANNER } from "../../helpers/pixel.js";
import { createCoordinateMockPage } from "../support/mockCoordinatePage.js";

describe("resolveStateColor", () => {
  it("maps active to active RGB", () => {
    assert.deepEqual(resolveStateColor("active"), RGB_ACTIVE);
  });

  it("maps inactive to inactive RGB", () => {
    assert.deepEqual(resolveStateColor("inactive"), RGB_INACTIVE);
  });

  it("passes through raw RGB objects", () => {
    const rgb = { r: 1, g: 2, b: 3 };
    assert.deepEqual(resolveStateColor(rgb), rgb);
  });

  it("throws for unknown state names", () => {
    assert.throws(() => resolveStateColor("unknown"), /Unknown state "unknown"/);
  });
});

describe("assertBalanceDisplayed", () => {
  function createBalancePage(displayBalance) {
    return {
      evaluate: async () => displayBalance,
    };
  }

  it("passes when balance is displayed", async () => {
    const balance = await assertBalanceDisplayed(createBalancePage("42"));
    assert.equal(balance, "42");
  });

  it("throws when balance is missing", async () => {
    await assert.rejects(
      () => assertBalanceDisplayed(createBalancePage(null)),
      /Expected balance to be displayed on canvas/,
    );
  });

  it("asserts equals when provided", async () => {
    await assertBalanceDisplayed(createBalancePage("120"), { equals: "120" });
  });

  it("throws when equals does not match", async () => {
    await assert.rejects(
      () => assertBalanceDisplayed(createBalancePage("120"), { equals: "999" }),
      /Displayed balance mismatch/,
    );
  });

  it("asserts notEquals when provided", async () => {
    await assertBalanceDisplayed(createBalancePage("120"), { notEquals: "10000000" });
  });

  it("throws when notEquals matches", async () => {
    await assert.rejects(
      () => assertBalanceDisplayed(createBalancePage("10000000"), { notEquals: "10000000" }),
      /Displayed balance should differ/,
    );
  });

  it("asserts atLeast when provided", async () => {
    await assertBalanceDisplayed(createBalancePage("150"), { atLeast: 120 });
  });

  it("throws when atLeast is not met", async () => {
    await assert.rejects(
      () => assertBalanceDisplayed(createBalancePage("50"), { atLeast: 120 }),
      /Expected displayed balance >= 120/,
    );
  });
});

describe("assertTargetColor", () => {
  const canvasWidth = 800;
  const canvasHeight = 600;
  const elapsedMs = 0;
  const matchPoint = getTargetSamplePointsOnCanvas({
    canvasWidth,
    canvasHeight,
    elapsedMs,
  })[0];

  function createTargetColorPage({ matchAt = matchPoint }) {
    return createCoordinateMockPage({
      canvasWidth,
      canvasHeight,
      elapsedMs,
      pixelHandler: (args) => {
        if (args.pixelX === matchAt.x && args.pixelY === matchAt.y) {
          return RGB_TARGET;
        }

        return { r: 0, g: 0, b: 0 };
      },
    });
  }

  it("passes when a target sample point matches target RGB", async () => {
    await assertTargetColor(createTargetColorPage({}));
  });

  it("throws when no sample point matches target RGB", async () => {
    await assert.rejects(
      () => assertTargetColor(createTargetColorPage({ matchAt: { x: -1, y: -1 } })),
      /Moving target block is not rendered in expected color/,
    );
  });
});

describe("assertPacketRejected", () => {
  function createPacketRejectedPage({ displayBalance, bannerVisible = true }) {
    let canvasOnlyCalls = 0;

    return {
      evaluate: async (_fn, args) => {
        if (args?.pixelX !== undefined) {
          return bannerVisible ? RGB_VALIDATION_BANNER : { r: 0, g: 0, b: 0 };
        }

        if (args?.canvasId) {
          canvasOnlyCalls += 1;
          if (displayBalance !== undefined && canvasOnlyCalls > 2) {
            return displayBalance;
          }

          return { width: 800, height: 600 };
        }

        return null;
      },
    };
  }

  it("waits for validation banner and preserves baseline balance", async () => {
    await assertPacketRejected(createPacketRejectedPage({ displayBalance: "120" }), {
      baselineBalance: "120",
    });
  });

  it("asserts banner cleared when expectBannerVisible is false", async () => {
    await assertPacketRejected(createPacketRejectedPage({ bannerVisible: false }), {
      expectBannerVisible: false,
    });
  });

  it("throws when baseline balance changes after rejection", async () => {
    await assert.rejects(
      () =>
        assertPacketRejected(createPacketRejectedPage({ displayBalance: "999" }), {
          baselineBalance: "120",
        }),
      /Displayed balance mismatch/,
    );
  });
});
