import { canvasToMouse } from "./coordinate.js";

export async function recalculateMousePosition(page, options = {}) {
  return canvasToMouse(page, options);
}

export function createPositionRecalculator(page, coordinateOptions = {}) {
  return (overrideOptions = {}) =>
    recalculateMousePosition(page, { ...coordinateOptions, ...overrideOptions });
}

export async function runStepsWithDynamicOffset(page, steps, options = {}) {
  const coordinateOptions = options.coordinateOptions ?? {};

  for (const step of steps) {
    const recalculatePosition = createPositionRecalculator(page, coordinateOptions);
    await step({ recalculatePosition });
  }
}
