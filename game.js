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

  const SENSOR_CONFIG = Object.freeze({
    WIND: { name: "Anemometer", color: "#22d3ee", unit: "km/h" },
    TEMP: { name: "Thermometer", color: "#fbbf24", unit: "°C" },
    PRESSURE: { name: "Barometer", color: "#a78bfa", unit: "hPa" },
  });

  const WEATHER_PATTERNS = Object.freeze({
    SUNNY: {
      label: "SUNNY",
      WIND: { min: 4, max: 14 },
      TEMP: { min: 24, max: 32 },
      PRESSURE: { min: 1018, max: 1028 },
    },
    WINDY: {
      label: "WINDY",
      WIND: { min: 32, max: 52 },
      TEMP: { min: 14, max: 22 },
      PRESSURE: { min: 1004, max: 1014 },
    },
    RAINY: {
      label: "RAINY",
      WIND: { min: 14, max: 26 },
      TEMP: { min: 11, max: 18 },
      PRESSURE: { min: 998, max: 1008 },
    },
    STORMY: {
      label: "STORMY",
      WIND: { min: 48, max: 78 },
      TEMP: { min: 8, max: 16 },
      PRESSURE: { min: 978, max: 994 },
    },
  });

  class Sensor {
    constructor({ type, homeX, homeY, value = 0, trend = "steady" }) {
      const cfg = SENSOR_CONFIG[type];
      this.type = type;
      this.name = cfg.name;
      this.color = cfg.color;
      this.unit = cfg.unit;
      this.homeX = homeX;
      this.homeY = homeY;
      this.x = homeX;
      this.y = homeY;
      this.radius = 28;
      this.deployed = false;
      this.returning = false;
      this.baseValue = value;
      this.value = value;
      this.phase = Math.random() * Math.PI * 2;
      this.trend = trend;
    }

    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);

      // Sensor body circle
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = this.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Vector icon per sensor type
      ctx.strokeStyle = this.color;
      ctx.fillStyle = this.color;
      ctx.lineWidth = 2;

      if (this.type === "WIND") {
        // Anemometer: 3-arm rotor with cups
        for (let i = 0; i < 3; i++) {
          const angle = (i * Math.PI * 2) / 3 - Math.PI / 2;
          const ax = Math.cos(angle) * 12;
          const ay = Math.sin(angle) * 12;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(ax, ay);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(ax, ay, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.type === "TEMP") {
        // Thermometer: vertical tube + bulb
        ctx.beginPath();
        ctx.roundRect(-3.5, -14, 7, 18, 3.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 8, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-1.5, -8, 3, 14);
      } else if (this.type === "PRESSURE") {
        // Barometer: dial arc + needle
        ctx.beginPath();
        ctx.arc(0, 2, 12, Math.PI * 0.85, Math.PI * 2.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(8, -5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  class MovingBlocker {
    constructor({ x, y, width, height, speed, minX, maxX, color = "#f43f5e" }) {
      this.x = x;
      this.y = y;
      this.width = width;
      this.height = height;
      this.speed = speed;
      this.minX = minX;
      this.maxX = maxX;
      this.color = color;
    }

    update(dt) {
      this.x += this.speed * dt;
      if (this.x <= this.minX) {
        this.x = this.minX;
        this.speed = Math.abs(this.speed);
      } else if (this.x + this.width >= this.maxX) {
        this.x = this.maxX - this.width;
        this.speed = -Math.abs(this.speed);
      }
    }

    draw(ctx) {
      ctx.save();

      // Visible dashed patrol track
      const trackY = this.y + this.height / 2;
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "rgba(244, 63, 94, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.minX, trackY);
      ctx.lineTo(this.maxX, trackY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rounded rectangular blocker body
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(this.x, this.y, this.width, this.height, 10);
      ctx.fill();
      ctx.stroke();

      // Accent stripe / drone indicator
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.roundRect(this.x + 8, this.y + this.height / 2 - 3, this.width - 16, 6, 3);
      ctx.fill();

      ctx.restore();
    }
  }

  const mountingSlots = [
    { id: "WIND", x: 140, y: 140, radius: 38, label: "WIND", color: "#38bdf8", occupiedBy: null },
    { id: "TEMP", x: 480, y: 300, radius: 38, label: "TEMP", color: "#fb923c", occupiedBy: null },
    { id: "PRESSURE", x: 805, y: 360, radius: 38, label: "PRESSURE", color: "#34d399", occupiedBy: null },
  ];

  const sensors = [
    new Sensor({ type: "WIND", homeX: 320, homeY: 490 }),
    new Sensor({ type: "TEMP", homeX: 480, homeY: 490 }),
    new Sensor({ type: "PRESSURE", homeX: 640, homeY: 490 }),
  ];

  let hoveredSensor = null;
  let blockers = [];
  let shakeTimer = 0;
  let particles = [];
  let floatingTexts = [];
  const MAX_PARTICLES = 120;

  function spawnSparkles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 50 + Math.random() * 110;
      const life = 0.4 + Math.random() * 0.35;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2 + Math.random() * 2.5,
        color,
        life,
        maxLife: life,
      });
    }
  }

  function spawnFloatingText(text, x, y, color = "#f8fafc") {
    floatingTexts.push({
      text,
      x,
      y,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hudLevelEl = document.getElementById("hudLevel");
  const hudScoreEl = document.getElementById("hudScore");
  const hudTimerEl = document.getElementById("hudTimer");
  const restartBtn = document.getElementById("restartBtn");

  const menuOverlay = document.getElementById("menuOverlay");
  const winOverlay = document.getElementById("winOverlay");
  const loseOverlay = document.getElementById("loseOverlay");
  const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
  const startBtn = document.getElementById("startBtn");
  const winReplayBtn = document.getElementById("winReplayBtn");
  const loseRestartBtn = document.getElementById("loseRestartBtn");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const winSummary = document.getElementById("winSummary");
  const submitForecastBtn = document.getElementById("submitForecastBtn");
  const weatherBtns = Array.from(document.querySelectorAll(".weather-btn"));

  let lastTimestamp = 0;
  let selectedWeather = null;
  let awaitingNextLevel = false;
  let feedbackMessage = "";
  let feedbackColor = "#38bdf8";
  let feedbackTimer = 0;

  const WEATHER_HINTS = Object.freeze({
    SUNNY: "High pressure + warm temperature + light wind signals Sunny weather.",
    WINDY: "Strong wind with moderate temperature & pressure signals Windy weather.",
    RAINY: "Moderate wind + cool temperature + dipping pressure signals Rainy weather.",
    STORMY: "Low pressure + high wind signals a Storm.",
  });

  function syncUI() {
    hudLevelEl.textContent = String(gameState.currentLevel);
    hudScoreEl.textContent = String(gameState.score);
    hudTimerEl.textContent =
      gameState.currentLevel === 1 ? "∞" : `${Math.max(0, Math.ceil(gameState.timer))}s`;

    if (gameState.currentLevel === 2) {
      if (gameState.timer < 5) {
        hudTimerEl.style.color = "#f87171";
      } else if (gameState.timer < 15) {
        hudTimerEl.style.color = "#fbbf24";
      } else {
        hudTimerEl.style.color = "";
      }
    } else {
      hudTimerEl.style.color = "";
    }

    menuOverlay.classList.toggle("hidden", gameState.state !== GAME_STATES.MENU);
    winOverlay.classList.toggle("hidden", gameState.state !== GAME_STATES.WIN);
    loseOverlay.classList.toggle("hidden", gameState.state !== GAME_STATES.LOSE);
    levelCompleteOverlay.classList.toggle("hidden", !awaitingNextLevel);

    for (const btn of weatherBtns) {
      btn.classList.toggle("active", btn.dataset.weather === selectedWeather);
    }

    const isPlaying =
      (gameState.state === GAME_STATES.LEVEL_1 || gameState.state === GAME_STATES.LEVEL_2) &&
      !awaitingNextLevel;
    const allDeployed = gameState.deployedSensors.length === 3;
    submitForecastBtn.disabled = !(isPlaying && allDeployed && selectedWeather !== null);
    restartBtn.disabled = gameState.state === GAME_STATES.MENU;

    if (gameState.state === GAME_STATES.WIN && winSummary) {
      winSummary.textContent = `Final Score: ${gameState.score} | Remaining Time: ${Math.max(0, Math.ceil(gameState.timer))}s`;
    }
  }

  function resetLevel(levelNumber) {
    gameState.currentLevel = levelNumber;
    gameState.state = levelNumber === 2 ? GAME_STATES.LEVEL_2 : GAME_STATES.LEVEL_1;
    gameState.timer = levelNumber === 2 ? 45 : 0;
    gameState.attemptsLeft = 3;
    const patternKeys = Object.keys(WEATHER_PATTERNS);
    const level2Keys = patternKeys.filter((k) => k !== "STORMY");
    const chosenKey =
      levelNumber === 1
        ? "STORMY"
        : level2Keys[Math.floor(Math.random() * level2Keys.length)];
    gameState.targetWeather = chosenKey;
    const pattern = WEATHER_PATTERNS[chosenKey];

    gameState.deployedSensors = [];
    gameState.draggingSensor = null;
    selectedWeather = null;
    awaitingNextLevel = false;
    feedbackMessage = "";
    feedbackTimer = 0;
    shakeTimer = 0;
    particles = [];
    floatingTexts = [];
    for (const slot of mountingSlots) {
      slot.occupiedBy = null;
    }
    for (const sensor of sensors) {
      const range = pattern[sensor.type];
      const mid = (range.min + range.max) / 2;
      const spread = (range.max - range.min) * 0.25;
      sensor.baseValue = mid + (Math.random() * 2 - 1) * spread;
      sensor.value = sensor.baseValue;
      sensor.phase = Math.random() * Math.PI * 2;
      sensor.x = sensor.homeX;
      sensor.y = sensor.homeY;
      sensor.deployed = false;
      sensor.returning = false;
    }

    blockers = [];
    if (levelNumber === 2) {
      blockers.push(
        new MovingBlocker({
          x: 220,
          y: 220,
          width: 96,
          height: 30,
          speed: 140,
          minX: 190,
          maxX: 770,
          color: "#f43f5e",
        }),
        new MovingBlocker({
          x: 620,
          y: 400,
          width: 96,
          height: 30,
          speed: -175,
          minX: 160,
          maxX: 800,
          color: "#fb7185",
        })
      );
    }

    hoveredSensor = null;
    syncUI();
  }

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function update(dt) {
    if (feedbackTimer > 0) {
      feedbackTimer = Math.max(0, feedbackTimer - dt);
      if (feedbackTimer === 0) {
        feedbackMessage = "";
      }
    }

    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 30 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        floatingTexts.splice(i, 1);
      }
    }

    if (gameState.state === GAME_STATES.LEVEL_1) {
      gameState.timer += dt;
    } else if (gameState.state === GAME_STATES.LEVEL_2) {
      gameState.timer = Math.max(0, gameState.timer - dt);
      if (gameState.timer <= 0) {
        gameState.state = GAME_STATES.LOSE;
      }
      for (const blocker of blockers) {
        blocker.update(dt);
      }
      if (gameState.draggingSensor) {
        const s = gameState.draggingSensor;
        for (const b of blockers) {
          if (circleRectIntersects(s.x, s.y, s.radius, b.x, b.y, b.width, b.height)) {
            s.returning = true;
            gameState.draggingSensor = null;
            shakeTimer = 0.15;
            spawnFloatingText("Blocked!", s.x, s.y - 20, "#f43f5e");
            break;
          }
        }
      }
      syncUI();
    }

    const lerpFactor = Math.min(1, dt * 14);
    for (const sensor of sensors) {
      if (sensor.deployed) {
        const prevValue = sensor.value;
        sensor.phase += dt * 1.8;
        const amp = sensor.type === "WIND" ? 2.2 : sensor.type === "TEMP" ? 0.6 : 1.1;
        const noise = (Math.random() - 0.5) * amp * 0.25;
        sensor.value = sensor.baseValue + Math.sin(sensor.phase) * amp + noise;

        const delta = sensor.value - prevValue;
        if (delta > 0.03) {
          sensor.trend = "↑";
        } else if (delta < -0.03) {
          sensor.trend = "↓";
        } else {
          sensor.trend = "→";
        }
      }

      if (!sensor.returning) continue;
      sensor.x += (sensor.homeX - sensor.x) * lerpFactor;
      sensor.y += (sensor.homeY - sensor.y) * lerpFactor;
      if (Math.hypot(sensor.homeX - sensor.x, sensor.homeY - sensor.y) < 0.5) {
        sensor.x = sensor.homeX;
        sensor.y = sensor.homeY;
        sensor.returning = false;
      }
    }
  }

  function drawBackground(ctx) {
    // 1. Layered sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    skyGrad.addColorStop(0, "#0b2242");
    skyGrad.addColorStop(0.55, "#194a7a");
    skyGrad.addColorStop(1, "#3b7ea1");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle sun / atmospheric glow
    const sunGrad = ctx.createRadialGradient(740, 110, 10, 740, 110, 130);
    sunGrad.addColorStop(0, "rgba(254, 240, 138, 0.55)");
    sunGrad.addColorStop(0.4, "rgba(253, 224, 71, 0.18)");
    sunGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(740, 110, 130, 0, Math.PI * 2);
    ctx.fill();

    // 2. Distant hills
    ctx.fillStyle = "#163853";
    ctx.beginPath();
    ctx.moveTo(0, 390);
    ctx.quadraticCurveTo(140, 310, 300, 365);
    ctx.quadraticCurveTo(470, 415, 650, 340);
    ctx.quadraticCurveTo(800, 290, 960, 360);
    ctx.lineTo(960, LOGICAL_HEIGHT);
    ctx.lineTo(0, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#1e4b63";
    ctx.beginPath();
    ctx.moveTo(0, 425);
    ctx.quadraticCurveTo(190, 370, 380, 415);
    ctx.quadraticCurveTo(560, 450, 740, 395);
    ctx.quadraticCurveTo(860, 365, 960, 405);
    ctx.lineTo(960, LOGICAL_HEIGHT);
    ctx.lineTo(0, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Ground & coastal water base
    ctx.fillStyle = "#1c3b2f";
    ctx.fillRect(0, 440, 680, 100);

    const waterGrad = ctx.createLinearGradient(660, 440, 660, LOGICAL_HEIGHT);
    waterGrad.addColorStop(0, "#1d6fa3");
    waterGrad.addColorStop(1, "#0f3d5e");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(660, 440, 300, 100);

    // Shoreline edge
    ctx.fillStyle = "#2b5240";
    ctx.fillRect(0, 436, 670, 8);

    // 3. Wind tower on the left
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(110, 440);
    ctx.lineTo(132, 200);
    ctx.lineTo(148, 200);
    ctx.lineTo(170, 440);
    ctx.stroke();

    // Cross braces on wind tower
    ctx.lineWidth = 2;
    for (let y = 240; y < 430; y += 45) {
      const t = (y - 200) / 240;
      const leftX = 132 - t * 22;
      const rightX = 148 + t * 22;
      ctx.beginPath();
      ctx.moveTo(leftX, y);
      ctx.lineTo(rightX, y);
      ctx.stroke();
    }

    // Wind tower top platform & mast
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(118, 192, 44, 10);
    ctx.fillStyle = "#64748b";
    ctx.fillRect(137, 160, 6, 32);

    // 4. Ground station platform in the center
    ctx.fillStyle = "#334155";
    ctx.fillRect(350, 424, 260, 18);
    ctx.fillStyle = "#475569";
    ctx.fillRect(364, 416, 232, 8);
    // Station cabin
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(420, 354, 120, 62);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(436, 370, 34, 24);
    ctx.fillRect(490, 370, 34, 24);
    // Cabin roof
    ctx.fillStyle = "#64748b";
    ctx.fillRect(410, 346, 140, 10);

    // 5. Coastal pressure deck on the right
    ctx.fillStyle = "#475569";
    ctx.fillRect(700, 420, 210, 14);
    // Deck pilings into the water
    ctx.fillStyle = "#334155";
    ctx.fillRect(718, 434, 12, 106);
    ctx.fillRect(800, 434, 12, 106);
    ctx.fillRect(882, 434, 12, 106);
    // Deck railing
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.strokeRect(704, 398, 202, 22);
  }

  function drawMountingSlots(ctx) {
    const nextEmptySlot =
      gameState.state === GAME_STATES.LEVEL_1
        ? mountingSlots.find((s) => s.occupiedBy === null)
        : null;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);

    for (const slot of mountingSlots) {
      ctx.save();

      if (slot === nextEmptySlot) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 + pulse * 0.5})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(slot.x, slot.y, slot.radius + 6 + pulse * 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Subtle fill
      ctx.fillStyle = "rgba(8, 20, 38, 0.45)";
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, slot.radius, 0, Math.PI * 2);
      ctx.fill();

      // Vibrant outer color ring
      ctx.strokeStyle = slot.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, slot.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Dashed inner circular outline
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = "#e6f0ff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, slot.radius - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Clear label
      ctx.fillStyle = "#e6f0ff";
      ctx.font = "700 12px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(slot.label, slot.x, slot.y);

      ctx.restore();
    }
  }

  function drawSensorDock(ctx) {
    // Translucent bottom dock strip (y = 450 to y = 530)
    ctx.save();
    ctx.fillStyle = "rgba(8, 20, 38, 0.76)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(180, 450, 600, 80, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Draw all sensors, highlighting the hovered one
    for (const sensor of sensors) {
      const isHovered = sensor === hoveredSensor;
      ctx.save();
      if (isHovered) {
        ctx.shadowColor = "rgba(255, 255, 255, 0.75)";
        ctx.shadowBlur = 16;
        ctx.translate(sensor.x, sensor.y);
        ctx.scale(1.08, 1.08);
        ctx.translate(-sensor.x, -sensor.y);
      }
      sensor.draw(ctx);
      ctx.restore();
    }
  }

  function drawTelemetryBadges(ctx) {
    for (const sensor of sensors) {
      if (!sensor.deployed) continue;

      const text = `${Math.round(sensor.value)} ${sensor.unit} ${sensor.trend}`;
      ctx.save();
      ctx.font = "700 13px system-ui, -apple-system, sans-serif";
      const textWidth = ctx.measureText(text).width;
      const badgeW = textWidth + 18;
      const badgeH = 26;
      const badgeX = clamp(sensor.x - badgeW / 2, 8, LOGICAL_WIDTH - badgeW - 8);
      const badgeY = Math.max(10, sensor.y - sensor.radius - badgeH - 10);

      ctx.fillStyle = "rgba(8, 20, 38, 0.92)";
      ctx.strokeStyle = sensor.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const mag = 5 * (shakeTimer / 0.15);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    drawBackground(ctx);
    drawMountingSlots(ctx);
    for (const blocker of blockers) {
      blocker.draw(ctx);
    }
    drawSensorDock(ctx);
    drawTelemetryBadges(ctx);

    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ft of floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0, ft.life / 0.35));
      ctx.fillStyle = ft.color;
      ctx.font = "700 16px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    if (feedbackMessage) {
      ctx.save();
      ctx.font = "600 14px system-ui, -apple-system, sans-serif";
      const textW = ctx.measureText(feedbackMessage).width;
      const boxW = Math.min(LOGICAL_WIDTH - 32, textW + 28);
      const boxX = (LOGICAL_WIDTH - boxW) / 2;
      const boxY = 14;

      ctx.fillStyle = "rgba(8, 20, 38, 0.9)";
      ctx.strokeStyle = feedbackColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, 32, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(feedbackMessage, LOGICAL_WIDTH / 2, boxY + 16);
      ctx.restore();
    }

    if (gameState.state === GAME_STATES.LEVEL_1) {
      const stepText =
        gameState.deployedSensors.length < 3
          ? "Step 1: Drag sensors to matching slots"
          : "Step 2: Read data & submit forecast";
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 15px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(stepText, LOGICAL_WIDTH / 2, 88);
    }

    // Core status readout
    ctx.fillStyle = "#e6f0ff";
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Weather Station — Simulation G0281 Core", LOGICAL_WIDTH / 2, 44);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `State: ${gameState.state} | Level: ${gameState.currentLevel} | Score: ${gameState.score} | Timer: ${gameState.timer.toFixed(1)}s`,
      LOGICAL_WIDTH / 2,
      68
    );

    ctx.restore();
  }

  let rafId = null;

  function gameLoop(timestamp) {
    if (!lastTimestamp) {
      lastTimestamp = timestamp;
    }

    const rawDt = (timestamp - lastTimestamp) / 1000;
    const dt = Math.min(rawDt, MAX_DT);
    lastTimestamp = timestamp;

    update(dt);
    render();

    rafId = requestAnimationFrame(gameLoop);
  }

  function startLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
    }
    lastTimestamp = 0;
    rafId = requestAnimationFrame(gameLoop);
  }

  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
    };
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function circleRectIntersects(cx, cy, r, rx, ry, rw, rh) {
    const closestX = clamp(cx, rx, rx + rw);
    const closestY = clamp(cy, ry, ry + rh);
    return Math.hypot(cx - closestX, cy - closestY) < r;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (gameState.state !== GAME_STATES.LEVEL_1 && gameState.state !== GAME_STATES.LEVEL_2) {
      return;
    }

    const pos = getCanvasPos(e);
    for (let i = sensors.length - 1; i >= 0; i--) {
      const sensor = sensors[i];
      if (sensor.deployed) continue;
      if (Math.hypot(pos.x - sensor.x, pos.y - sensor.y) <= sensor.radius) {
        sensor.returning = false;
        gameState.draggingSensor = sensor;
        hoveredSensor = sensor;
        canvas.setPointerCapture(e.pointerId);
        break;
      }
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const pos = getCanvasPos(e);

    if (gameState.draggingSensor) {
      const s = gameState.draggingSensor;
      s.x = clamp(pos.x, s.radius, LOGICAL_WIDTH - s.radius);
      s.y = clamp(pos.y, s.radius, LOGICAL_HEIGHT - s.radius);
      return;
    }

    hoveredSensor = null;
    for (const sensor of sensors) {
      if (sensor.deployed) continue;
      if (Math.hypot(pos.x - sensor.x, pos.y - sensor.y) <= sensor.radius) {
        hoveredSensor = sensor;
        break;
      }
    }
  });

  canvas.addEventListener("pointerup", (e) => {
    if (!gameState.draggingSensor) return;

    const s = gameState.draggingSensor;
    let snapped = false;

    for (const slot of mountingSlots) {
      if (slot.occupiedBy !== null || slot.id !== s.type) continue;
      const dist = Math.hypot(s.x - slot.x, s.y - slot.y);
      if (dist < s.radius + slot.radius) {
        s.x = slot.x;
        s.y = slot.y;
        s.deployed = true;
        s.returning = false;
        slot.occupiedBy = s;
        gameState.deployedSensors.push(s);
        snapped = true;
        spawnSparkles(s.x, s.y, s.color, 14);
        spawnFloatingText("Sensor Online!", s.x, s.y - 38, s.color);
        syncUI();
        break;
      }
    }

    if (!snapped) {
      s.returning = true;
    }

    gameState.draggingSensor = null;

    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  });

  canvas.addEventListener("pointerleave", () => {
    if (!gameState.draggingSensor) {
      hoveredSensor = null;
    }
  });

  for (const btn of weatherBtns) {
    btn.addEventListener("click", () => {
      selectedWeather = btn.dataset.weather;
      syncUI();
    });
  }

  submitForecastBtn.addEventListener("click", () => {
    if (gameState.deployedSensors.length !== 3 || !selectedWeather) return;

    if (selectedWeather === gameState.targetWeather) {
      const timeBonus = gameState.currentLevel === 2 ? Math.ceil(gameState.timer) * 2 : 0;
      const points = 100 + timeBonus;
      gameState.score += points;
      feedbackMessage =
        timeBonus > 0
          ? `Forecast accurate! +100 pts (+${timeBonus} time bonus)`
          : "Forecast accurate! +100 pts";
      feedbackColor = "#34d399";
      feedbackTimer = 2.5;
      spawnSparkles(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, "#34d399", 24);
      spawnFloatingText("+100!", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 20, "#34d399");

      if (gameState.currentLevel === 1) {
        awaitingNextLevel = true;
        syncUI();
      } else {
        gameState.state = GAME_STATES.WIN;
        syncUI();
      }
    } else {
      gameState.attemptsLeft -= 1;
      const hint = WEATHER_HINTS[gameState.targetWeather] || "Check all three sensor readings.";
      feedbackMessage = `${hint} (${gameState.attemptsLeft} attempts left)`;
      feedbackColor = "#fbbf24";
      feedbackTimer = 4.0;
      spawnFloatingText("Try Again", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 20, "#fbbf24");

      if (gameState.attemptsLeft <= 0) {
        gameState.state = GAME_STATES.LOSE;
      }
      syncUI();
    }
  });

  nextLevelBtn.addEventListener("click", () => {
    resetLevel(2);
  });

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
  startLoop();
})();
