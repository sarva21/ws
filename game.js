(() => {
  "use strict";

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const MAX_DT = 0.05;

  const GAME_STATES = Object.freeze({
    MENU: "MENU",
    LEVEL_1: "LEVEL_1",
    LEVEL_2: "LEVEL_2",
    WIN: "WIN",
    LOSE: "LOSE",
  });

  const gameState = {
    state: GAME_STATES.MENU,
    score: 0,
    timer: 0,
    currentLevel: 1,
    attemptsLeft: 3,
    targetWeather: null,
    deployedSensors: [],
    draggingSensor: null,
  };

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hudLevelEl = document.getElementById("hudLevel");
  const hudScoreEl = document.getElementById("hudScore");
  const hudTimerEl = document.getElementById("hudTimer");
  const restartBtn = document.getElementById("restartBtn");

  const menuOverlay = document.getElementById("menuOverlay");
  const winOverlay = document.getElementById("winOverlay");
  const loseOverlay = document.getElementById("loseOverlay");
  const startBtn = document.getElementById("startBtn");
  const winReplayBtn = document.getElementById("winReplayBtn");
  const loseRestartBtn = document.getElementById("loseRestartBtn");

  let lastTimestamp = 0;

  function syncUI() {
    hudLevelEl.textContent = String(gameState.currentLevel);
    hudScoreEl.textContent = String(gameState.score);
    hudTimerEl.textContent =
      gameState.currentLevel === 1 ? "Training" : `${Math.max(0, Math.ceil(gameState.timer))}s`;

    menuOverlay.classList.toggle("hidden", gameState.state !== GAME_STATES.MENU);
    winOverlay.classList.toggle("hidden", gameState.state !== GAME_STATES.WIN);
    loseOverlay.classList.toggle("hidden", gameState.state !== GAME_STATES.LOSE);
  }

  function resetLevel(levelNumber) {
    gameState.currentLevel = levelNumber;
    gameState.state = levelNumber === 2 ? GAME_STATES.LEVEL_2 : GAME_STATES.LEVEL_1;
    gameState.timer = levelNumber === 2 ? 60 : 0;
    gameState.attemptsLeft = 3;
    gameState.targetWeather = null;
    gameState.deployedSensors = [];
    gameState.draggingSensor = null;
    syncUI();
  }

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function update(dt) {
    if (gameState.state === GAME_STATES.LEVEL_1) {
      gameState.timer += dt;
    } else if (gameState.state === GAME_STATES.LEVEL_2) {
      gameState.timer = Math.max(0, gameState.timer - dt);
      if (gameState.timer <= 0) {
        gameState.state = GAME_STATES.LOSE;
      }
      syncUI();
    }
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
      `State: ${gameState.state} | Level: ${gameState.currentLevel} | Score: ${gameState.score} | Timer: ${gameState.timer.toFixed(1)}s`,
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

  startBtn.addEventListener("click", () => {
    gameState.score = 0;
    resetLevel(1);
  });

  restartBtn.addEventListener("click", () => {
    if (gameState.state !== GAME_STATES.MENU) {
      resetLevel(gameState.currentLevel);
    }
  });

  winReplayBtn.addEventListener("click", () => {
    gameState.score = 0;
    resetLevel(1);
  });

  loseRestartBtn.addEventListener("click", () => {
    gameState.score = 0;
    resetLevel(1);
  });

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  syncUI();
  requestAnimationFrame(gameLoop);
})();
