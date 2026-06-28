/**
 * Playwright page mock for coordinate/pixel helpers that use page.evaluate.
 * Dispatches by inspecting the evaluate callback source (test-only).
 */
export function createCoordinateMockPage({
  boundingBoxes = [{ x: 0, y: 0, width: 800, height: 600 }],
  canvasWidth = 800,
  canvasHeight = 600,
  elapsedMs = 1000,
  pixelHandler = null,
} = {}) {
  let boundingBoxReads = 0;

  return {
    evaluate: async (fn, args) => {
      if (args?.pixelX !== undefined) {
        if (pixelHandler) {
          return pixelHandler(args);
        }

        return { r: 0, g: 0, b: 0 };
      }

      if (args?.canvasId) {
        const fnSource = fn.toString();

        if (fnSource.includes("getBoundingClientRect")) {
          const box = boundingBoxes[boundingBoxReads] ?? boundingBoxes.at(-1);
          boundingBoxReads += 1;
          return {
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            top: box.y,
            left: box.x,
            right: box.x + box.width,
            bottom: box.y + box.height,
          };
        }

        if (fnSource.includes("animationStartMs")) {
          return elapsedMs;
        }

        return { width: canvasWidth, height: canvasHeight };
      }

      throw new Error("Unsupported evaluate mock call");
    },
    getBoundingBoxReadCount: () => boundingBoxReads,
  };
}
