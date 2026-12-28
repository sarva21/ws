(() => {
  "use strict";

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const MAX_DT = 0.05;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  let lastTimestamp = 0;
  let elapsedTime = 0;

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function update(dt) {
    elapsedTime += dt;
  }

  function render() {
    ctx.fillStyle = "#081426";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle atmospheric grid
    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = gridSize; x < LOGICAL_WIDTH; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_HEIGHT);
      ctx.stroke();
    }
    for (let y = gridSize; y < LOGICAL_HEIGHT; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_WIDTH, y);
      ctx.stroke();
    }

    // Core status readout
    ctx.fillStyle = "#e6f0ff";
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Weather Station — Simulation G0281 Core", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 12);

    ctx.fillStyle = "#8aa4c8";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Logical Canvas: ${LOGICAL_WIDTH}x${LOGICAL_HEIGHT} | Uptime: ${elapsedTime.toFixed(1)}s`,
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2 + 18
    );
  }

  function gameLoop(timestamp) {
    if (!lastTimestamp) {
      lastTimestamp = timestamp;
    }

    const rawDt = (timestamp - lastTimestamp) / 1000;
    const dt = Math.min(rawDt, MAX_DT);
    lastTimestamp = timestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  requestAnimationFrame(gameLoop);
})();
