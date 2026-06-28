export const CANVAS_ELEMENT_ID = "app-canvas";

export const COLOR_ACTIVE = "#22c55e";
export const COLOR_INACTIVE = "#6b7280";
export const COLOR_TEXT = "#f9fafb";
export const COLOR_BACKGROUND = "#111827";
export const COLOR_GRID = "#1f2937";
export const COLOR_HEADER = "#0f172a";
export const COLOR_CONNECTED = "#22c55e";
export const COLOR_RECONNECTING = "#eab308";
export const COLOR_DISCONNECTED = "#ef4444";
export const COLOR_TARGET_BLOCK = "#3b82f6";
export const COLOR_LOADING = "#60a5fa";
export const COLOR_VALIDATION_BANNER = "#dc2626";

export const CONNECTION_CONNECTED = "connected";
export const CONNECTION_RECONNECTING = "reconnecting";
export const CONNECTION_DISCONNECTED = "disconnected";

const GRID_SPACING_RATIO = 0.05;
export const STATUS_RECT_WIDTH_RATIO = 0.35;
export const STATUS_RECT_HEIGHT_RATIO = 0.25;
export const STATUS_RECT_X_RATIO = 0.05;
export const STATUS_RECT_Y_RATIO = 0.14;
const STATUS_RECT_SAMPLE_INSET_RATIO = 0.25;
export const VALIDATION_BANNER_HEIGHT_RATIO = 0.06;
export const VALIDATION_BANNER_Y_RATIO = 0.42;
export const VALIDATION_BANNER_SAMPLE_X_RATIO = 0.5;
export const VALIDATION_BANNER_SAMPLE_Y_RATIO =
  VALIDATION_BANNER_Y_RATIO + VALIDATION_BANNER_HEIGHT_RATIO / 2;
export const VALIDATION_BANNER_PREFIX = "Invalid snapshot:";
export const TARGET_BLOCK_WIDTH_RATIO = 0.12;
export const TARGET_BLOCK_HEIGHT_RATIO = 0.1;
export const TARGET_BLOCK_X_RATIO = 0.82;
export const TARGET_BLOCK_Y_RATIO = 0.75;

export const DEFAULT_TARGET_MOVEMENT_SPEED = 1;
export const TARGET_SPEED_X_RAD_PER_MS = 0.0008;
export const TARGET_SPEED_Y_RAD_PER_MS = 0.0006;
export const TARGET_BOUND_MARGIN_RATIO = 0.01;

export const TARGET_SAMPLE_GRID_RADIUS = 3;
export const TARGET_SAMPLE_GRID_STEP_RATIO = 0.02;

export function getGridSpacing({ canvasWidth, canvasHeight }) {
  return Math.max(canvasWidth, canvasHeight) * GRID_SPACING_RATIO;
}

export function getStatusRectSamplePoint({ canvasWidth, canvasHeight }) {
  const rectX = canvasWidth * STATUS_RECT_X_RATIO;
  const rectY = canvasHeight * STATUS_RECT_Y_RATIO;
  const rectWidth = canvasWidth * STATUS_RECT_WIDTH_RATIO;
  const rectHeight = canvasHeight * STATUS_RECT_HEIGHT_RATIO;

  return {
    x: Math.floor(rectX + rectWidth * STATUS_RECT_SAMPLE_INSET_RATIO),
    y: Math.floor(rectY + rectHeight * STATUS_RECT_SAMPLE_INSET_RATIO),
  };
}

export function getStatusRectCenter({ canvasWidth, canvasHeight }) {
  const rectX = canvasWidth * STATUS_RECT_X_RATIO;
  const rectY = canvasHeight * STATUS_RECT_Y_RATIO;
  const rectWidth = canvasWidth * STATUS_RECT_WIDTH_RATIO;
  const rectHeight = canvasHeight * STATUS_RECT_HEIGHT_RATIO;

  return {
    x: rectX + rectWidth / 2,
    y: rectY + rectHeight / 2,
  };
}

export function getValidationBannerSamplePoint({ canvasWidth, canvasHeight }) {
  return {
    x: Math.floor(canvasWidth * VALIDATION_BANNER_SAMPLE_X_RATIO),
    y: Math.floor(canvasHeight * VALIDATION_BANNER_SAMPLE_Y_RATIO),
  };
}

export function computeTargetPosition({
  elapsedMs,
  canvasWidth,
  canvasHeight,
  targetMovementSpeed = DEFAULT_TARGET_MOVEMENT_SPEED,
}) {
  const width = canvasWidth * TARGET_BLOCK_WIDTH_RATIO;
  const height = canvasHeight * TARGET_BLOCK_HEIGHT_RATIO;
  const margin = Math.max(canvasWidth, canvasHeight) * TARGET_BOUND_MARGIN_RATIO;

  const anchorCenterX = canvasWidth * TARGET_BLOCK_X_RATIO;
  const anchorCenterY = canvasHeight * TARGET_BLOCK_Y_RATIO;

  const maxAmplitudeX =
    Math.min(anchorCenterX - width / 2, canvasWidth - width / 2 - anchorCenterX) -
    margin;
  const maxAmplitudeY =
    Math.min(anchorCenterY - height / 2, canvasHeight - height / 2 - anchorCenterY) -
    margin;

  const amplitudeX = Math.max(0, maxAmplitudeX);
  const amplitudeY = Math.max(0, maxAmplitudeY);

  const speedX = TARGET_SPEED_X_RAD_PER_MS * targetMovementSpeed;
  const speedY = TARGET_SPEED_Y_RAD_PER_MS * targetMovementSpeed;

  const centerX = anchorCenterX + amplitudeX * Math.sin(elapsedMs * speedX);
  const centerY = anchorCenterY + amplitudeY * Math.cos(elapsedMs * speedY);

  return {
    x: centerX - width / 2,
    y: centerY - height / 2,
    width,
    height,
    centerX,
    centerY,
  };
}

export function getTargetSamplePointsOnCanvas({
  canvasWidth,
  canvasHeight,
  elapsedMs = 0,
  targetMovementSpeed = DEFAULT_TARGET_MOVEMENT_SPEED,
}) {
  const { centerX, centerY } = computeTargetPosition({
    elapsedMs,
    canvasWidth,
    canvasHeight,
    targetMovementSpeed,
  });
  const stepX = canvasWidth * TARGET_SAMPLE_GRID_STEP_RATIO;
  const stepY = canvasHeight * TARGET_SAMPLE_GRID_STEP_RATIO;
  const points = [];

  for (let offsetX = -TARGET_SAMPLE_GRID_RADIUS; offsetX <= TARGET_SAMPLE_GRID_RADIUS; offsetX += 1) {
    for (let offsetY = -TARGET_SAMPLE_GRID_RADIUS; offsetY <= TARGET_SAMPLE_GRID_RADIUS; offsetY += 1) {
      points.push({
        x: Math.floor(centerX + offsetX * stepX),
        y: Math.floor(centerY + offsetY * stepY),
      });
    }
  }

  return points;
}
