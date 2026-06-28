import {
  COLOR_ACTIVE,
  COLOR_BACKGROUND,
  COLOR_CONNECTED,
  COLOR_DISCONNECTED,
  COLOR_GRID,
  COLOR_HEADER,
  COLOR_INACTIVE,
  COLOR_LOADING,
  COLOR_RECONNECTING,
  COLOR_TARGET_BLOCK,
  COLOR_TEXT,
  COLOR_VALIDATION_BANNER,
  computeTargetPosition,
  CONNECTION_CONNECTED,
  CONNECTION_DISCONNECTED,
  CONNECTION_RECONNECTING,
  DEFAULT_TARGET_MOVEMENT_SPEED,
  getGridSpacing,
  VALIDATION_BANNER_HEIGHT_RATIO,
  VALIDATION_BANNER_PREFIX,
  VALIDATION_BANNER_Y_RATIO,
  STATUS_RECT_HEIGHT_RATIO,
  STATUS_RECT_WIDTH_RATIO,
  STATUS_RECT_X_RATIO,
  STATUS_RECT_Y_RATIO,
} from "./canvasLayout.js";

const HEADER_HEIGHT_RATIO = 0.08;
const BALANCE_X_RATIO = 0.5;
const BALANCE_Y_RATIO = 0.28;
const LOADING_SPINNER_DEGREES_PER_MS = 0.36;
const LOADING_SPINNER_RADIUS_RATIO = 0.04;
const CONNECTION_DOT_RADIUS_RATIO = 0.008;
const CONNECTION_DOT_X_RATIO = 0.03;
const CONNECTION_LABEL_X_OFFSET_RATIO = 3;
const TIMESTAMP_X_RATIO = 0.97;

const CONNECTION_LABELS = {
  [CONNECTION_CONNECTED]: "CONNECTED",
  [CONNECTION_RECONNECTING]: "RECONNECTING",
  [CONNECTION_DISCONNECTED]: "DISCONNECTED",
};

const CONNECTION_COLORS = {
  [CONNECTION_CONNECTED]: COLOR_CONNECTED,
  [CONNECTION_RECONNECTING]: COLOR_RECONNECTING,
  [CONNECTION_DISCONNECTED]: COLOR_DISCONNECTED,
};

export function createCanvasRenderer(canvas, { targetMovementSpeed = DEFAULT_TARGET_MOVEMENT_SPEED } = {}) {
  const context = canvas.getContext("2d");
  let latestSnapshot = null;
  let connectionStatus = CONNECTION_RECONNECTING;
  let hasReceivedSnapshot = false;
  let validationError = null;
  let animationFrameId = null;
  let animationStartTime = performance.now();

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    canvas.width = clientWidth;
    canvas.height = clientHeight;
  }

  function drawGridBackground() {
    const spacing = getGridSpacing({
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
    });

    context.strokeStyle = COLOR_GRID;
    context.lineWidth = 1;

    for (let x = 0; x <= canvas.width; x += spacing) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, canvas.height);
      context.stroke();
    }

    for (let y = 0; y <= canvas.height; y += spacing) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(canvas.width, y);
      context.stroke();
    }
  }

  function drawHeader(timestamp) {
    const headerHeight = canvas.height * HEADER_HEIGHT_RATIO;

    context.fillStyle = COLOR_HEADER;
    context.fillRect(0, 0, canvas.width, headerHeight);

    drawConnectionIndicator(headerHeight);
    drawTimestamp(headerHeight, timestamp);
  }

  function drawConnectionIndicator(headerHeight) {
    const dotRadius = canvas.width * CONNECTION_DOT_RADIUS_RATIO;
    const dotX = canvas.width * CONNECTION_DOT_X_RATIO + dotRadius;
    const dotY = headerHeight / 2;
    const labelX = dotX + dotRadius * CONNECTION_LABEL_X_OFFSET_RATIO;
    const color = CONNECTION_COLORS[connectionStatus] ?? COLOR_RECONNECTING;
    const label = CONNECTION_LABELS[connectionStatus] ?? "UNKNOWN";

    context.fillStyle = color;
    context.beginPath();
    context.arc(dotX, dotY, dotRadius, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = COLOR_TEXT;
    context.font = `${Math.max(12, canvas.height * 0.018)}px system-ui, sans-serif`;
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(label, labelX, dotY);
  }

  function drawTimestamp(headerHeight, timestamp) {
    const label = timestamp ? new Date(timestamp).toISOString() : "—";

    context.fillStyle = COLOR_TEXT;
    context.font = `${Math.max(12, canvas.height * 0.018)}px system-ui, sans-serif`;
    context.textAlign = "right";
    context.textBaseline = "middle";
    context.fillText(label, canvas.width * TIMESTAMP_X_RATIO, headerHeight / 2);
  }

  function drawStatusRectangle(active) {
    const x = canvas.width * STATUS_RECT_X_RATIO;
    const y = canvas.height * STATUS_RECT_Y_RATIO;
    const width = canvas.width * STATUS_RECT_WIDTH_RATIO;
    const height = canvas.height * STATUS_RECT_HEIGHT_RATIO;
    const statusLabel = active ? "ACTIVE" : "INACTIVE";

    context.fillStyle = active ? COLOR_ACTIVE : COLOR_INACTIVE;
    context.fillRect(x, y, width, height);

    context.fillStyle = COLOR_TEXT;
    context.font = `bold ${Math.max(16, canvas.height * 0.035)}px system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(statusLabel, x + width / 2, y + height / 2);
  }

  function drawBalance(balance) {
    const x = canvas.width * BALANCE_X_RATIO;
    const y = canvas.height * BALANCE_Y_RATIO;

    context.fillStyle = COLOR_TEXT;
    context.font = `${Math.max(18, canvas.height * 0.028)}px system-ui, sans-serif`;
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(`Balance: ${balance}`, x, y);
  }

  function drawValidationBanner(message) {
    const bannerHeight = canvas.height * VALIDATION_BANNER_HEIGHT_RATIO;
    const bannerY = canvas.height * VALIDATION_BANNER_Y_RATIO;

    context.fillStyle = COLOR_VALIDATION_BANNER;
    context.fillRect(0, bannerY, canvas.width, bannerHeight);

    context.fillStyle = COLOR_TEXT;
    context.font = `${Math.max(14, canvas.height * 0.022)}px system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(
      `${VALIDATION_BANNER_PREFIX} ${message}`,
      canvas.width / 2,
      bannerY + bannerHeight / 2,
    );
  }

  function drawMovingTarget(elapsedMs) {
    const { x, y, width, height } = computeTargetPosition({
      elapsedMs,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      targetMovementSpeed,
    });

    context.fillStyle = COLOR_TARGET_BLOCK;
    context.fillRect(x, y, width, height);
  }

  function drawLoadingIndicator(elapsedMs) {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = canvas.width * LOADING_SPINNER_RADIUS_RATIO;
    const rotation = elapsedMs * LOADING_SPINNER_DEGREES_PER_MS * (Math.PI / 180);

    context.fillStyle = "rgba(17, 24, 39, 0.75)";
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.strokeStyle = COLOR_LOADING;
    context.lineWidth = Math.max(3, canvas.width * 0.004);
    context.lineCap = "round";
    context.beginPath();
    context.arc(centerX, centerY, radius, rotation, rotation + Math.PI * 1.2);
    context.stroke();

    context.fillStyle = COLOR_TEXT;
    context.font = `${Math.max(14, canvas.height * 0.022)}px system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("Loading...", centerX, centerY + radius * 2.5);
  }

  function drawFrame() {
    const elapsedMs = performance.now() - animationStartTime;

    context.fillStyle = COLOR_BACKGROUND;
    context.fillRect(0, 0, canvas.width, canvas.height);
    drawGridBackground();

    const timestamp = latestSnapshot?.timestamp ?? null;
    drawHeader(timestamp);

    if (latestSnapshot) {
      drawStatusRectangle(latestSnapshot.active);
      drawBalance(latestSnapshot.balance);
    }

    if (validationError) {
      drawValidationBanner(validationError);
    }

    drawMovingTarget(elapsedMs);

    if (!hasReceivedSnapshot) {
      drawLoadingIndicator(elapsedMs);
    }

    animationFrameId = requestAnimationFrame(drawFrame);
  }

  function start() {
    if (animationFrameId !== null) {
      return;
    }

    animationStartTime = performance.now();
    canvas.dataset.animationStartMs = String(animationStartTime);
    animationFrameId = requestAnimationFrame(drawFrame);
  }

  function stop() {
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
  }

  function setSnapshot(state) {
    latestSnapshot = state;
    hasReceivedSnapshot = true;
    canvas.dataset.displayBalance = String(state.balance);
  }

  function setValidationError(message) {
    validationError = message;
  }

  function setConnectionStatus(status) {
    connectionStatus = status;
  }

  window.addEventListener("resize", resize);
  window.addEventListener("beforeunload", stop);
  resize();

  return {
    start,
    stop,
    setSnapshot,
    setValidationError,
    setConnectionStatus,
  };
}
