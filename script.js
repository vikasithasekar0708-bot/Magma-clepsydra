(() => {
  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    console.error("Could not find #gameCanvas element.");
    return;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("Could not initialize 2D rendering context.");
    return;
  }

  const hudStatus = document.getElementById("hudStatus");
  const hudCycle = document.getElementById("hudCycle");
  const startScreen = document.getElementById("startScreen");
  const startBtn = document.getElementById("startBtn");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const instructionsModal = document.getElementById("instructionsModal");
  const closeInstructionsBtn = document.getElementById("closeInstructionsBtn");

  let gameStarted = false;

  const VIEW_WIDTH = 960;
  const VIEW_HEIGHT = 540;
  const LAVA_LEVEL = 472;

  // Deterministic basalt columns framing the cave
  const backColumns = [
    { x: 0, w: 68, top: 80 },
    { x: 62, w: 46, top: 150 },
    { x: 104, w: 54, top: 210 },
    { x: 168, w: 42, top: 265 },
    { x: 750, w: 44, top: 255 },
    { x: 792, w: 52, top: 195 },
    { x: 840, w: 48, top: 135 },
    { x: 886, w: 74, top: 70 },
  ];

  const ceilingStalactites = [
    { x: 40, w: 44, h: 92 },
    { x: 118, w: 32, h: 68 },
    { x: 195, w: 48, h: 104 },
    { x: 295, w: 28, h: 56 },
    { x: 390, w: 36, h: 74 },
    { x: 480, w: 30, h: 50 },
    { x: 565, w: 42, h: 82 },
    { x: 675, w: 34, h: 62 },
    { x: 760, w: 46, h: 96 },
    { x: 850, w: 38, h: 78 },
    { x: 918, w: 48, h: 110 },
  ];

  // Stone platforms suspended above the lava
  const platforms = [
    { x: 115, y: 356, w: 185, h: 28 },
    { x: 372, y: 296, w: 216, h: 32 },
    { x: 660, y: 366, w: 185, h: 28 },
  ];

  // Rising glowing embers
  const embers = Array.from({ length: 42 }, () => createEmber(true));

  // Soft drifting volcanic smoke wisps
  const smokeWisps = Array.from({ length: 9 }, (_, i) => ({
    x: (i / 9) * VIEW_WIDTH + Math.random() * 80,
    y: 190 + Math.random() * 240,
    radius: 75 + Math.random() * 90,
    speedX: 6 + Math.random() * 10,
    alpha: 0.04 + Math.random() * 0.05,
  }));

  function createEmber(randomY = false) {
    return {
      x: Math.random() * VIEW_WIDTH,
      y: randomY ? Math.random() * VIEW_HEIGHT : LAVA_LEVEL + Math.random() * 35,
      radius: 0.9 + Math.random() * 2.5,
      speedY: 18 + Math.random() * 52,
      driftX: (Math.random() - 0.5) * 20,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.6,
    };
  }

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = VIEW_WIDTH * dpr;
    canvas.height = VIEW_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function formatTime(seconds) {
    const total = Math.floor(seconds);
    const mins = String(Math.floor(total / 60)).padStart(2, "0");
    const secs = String(total % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function drawCavernBackdrop(time) {
    const pulse = 0.9 + 0.1 * Math.sin(time * 1.4);

    // Deep obsidian ceiling to warm magma cavern gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    bgGrad.addColorStop(0, "#0b0807");
    bgGrad.addColorStop(0.42, "#16100e");
    bgGrad.addColorStop(0.76, "#24130c");
    bgGrad.addColorStop(1, "#3b170b");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    // Central atmospheric magma glow
    const centerGlow = ctx.createRadialGradient(
      VIEW_WIDTH / 2,
      LAVA_LEVEL + 24,
      30,
      VIEW_WIDTH / 2,
      LAVA_LEVEL + 24,
      500
    );
    centerGlow.addColorStop(0, `rgba(255, 128, 42, ${0.42 * pulse})`);
    centerGlow.addColorStop(0.45, `rgba(215, 68, 18, ${0.22 * pulse})`);
    centerGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    // Distant volcanic arch silhouette
    ctx.fillStyle = "#120c0a";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(VIEW_WIDTH, 0);
    ctx.lineTo(VIEW_WIDTH, 220);
    ctx.quadraticCurveTo(810, 110, 660, 130);
    ctx.quadraticCurveTo(480, 65, 300, 135);
    ctx.quadraticCurveTo(145, 115, 0, 235);
    ctx.closePath();
    ctx.fill();

    // Soft distant lava haze ridges
    ctx.fillStyle = "rgba(38, 18, 12, 0.72)";
    ctx.beginPath();
    ctx.moveTo(0, LAVA_LEVEL);
    ctx.lineTo(0, 320);
    ctx.lineTo(130, 290);
    ctx.lineTo(255, 340);
    ctx.lineTo(390, 265);
    ctx.lineTo(480, 285);
    ctx.lineTo(615, 250);
    ctx.lineTo(755, 318);
    ctx.lineTo(885, 278);
    ctx.lineTo(VIEW_WIDTH, 310);
    ctx.lineTo(VIEW_WIDTH, LAVA_LEVEL);
    ctx.closePath();
    ctx.fill();
  }

  function drawVolumetricGlow(time) {
    const pulse = 0.85 + 0.15 * Math.sin(time * 1.1);
    const shafts = [
      { x: 220, w: 120, alpha: 0.06 * pulse },
      { x: 480, w: 190, alpha: 0.09 * pulse },
      { x: 740, w: 120, alpha: 0.06 * pulse },
    ];

    shafts.forEach((shaft) => {
      const grad = ctx.createLinearGradient(shaft.x, LAVA_LEVEL, shaft.x, 120);
      grad.addColorStop(0, `rgba(255, 125, 42, ${shaft.alpha})`);
      grad.addColorStop(0.6, `rgba(255, 90, 30, ${shaft.alpha * 0.35})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(shaft.x - shaft.w * 0.7, LAVA_LEVEL);
      ctx.lineTo(shaft.x - shaft.w * 0.25, 90);
      ctx.lineTo(shaft.x + shaft.w * 0.25, 90);
      ctx.lineTo(shaft.x + shaft.w * 0.7, LAVA_LEVEL);
      ctx.closePath();
      ctx.fill();
    });
  }

  function drawBasaltColumns() {
    backColumns.forEach((col) => {
      const grad = ctx.createLinearGradient(col.x, col.top, col.x + col.w, VIEW_HEIGHT);
      grad.addColorStop(0, "#1d1714");
      grad.addColorStop(0.55, "#15100e");
      grad.addColorStop(1, "#261610");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(col.x, VIEW_HEIGHT);
      ctx.lineTo(col.x, col.top + 14);
      ctx.lineTo(col.x + col.w * 0.5, col.top);
      ctx.lineTo(col.x + col.w, col.top + 16);
      ctx.lineTo(col.x + col.w, VIEW_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // Subtle vertical facet shading
      ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
      ctx.fillRect(col.x + col.w * 0.5, col.top + 4, col.w * 0.5, VIEW_HEIGHT - col.top);

      // Warm rim highlight on inner edge facing lava center
      const isLeftSide = col.x < VIEW_WIDTH / 2;
      const edgeX = isLeftSide ? col.x + col.w - 2 : col.x + 1;
      const rimGrad = ctx.createLinearGradient(0, col.top, 0, LAVA_LEVEL);
      rimGrad.addColorStop(0, "rgba(255, 110, 40, 0.05)");
      rimGrad.addColorStop(0.7, "rgba(255, 115, 42, 0.26)");
      rimGrad.addColorStop(1, "rgba(255, 145, 58, 0.5)");

      ctx.fillStyle = rimGrad;
      ctx.fillRect(edgeX, col.top + 14, 2, VIEW_HEIGHT - col.top);
    });
  }

  function drawStalactites() {
    ceilingStalactites.forEach((s) => {
      const grad = ctx.createLinearGradient(s.x, 0, s.x, s.h);
      grad.addColorStop(0, "#0b0807");
      grad.addColorStop(0.8, "#1b1411");
      grad.addColorStop(1, "#331e15");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(s.x - s.w / 2, 0);
      ctx.lineTo(s.x + s.w / 2, 0);
      ctx.lineTo(s.x + s.w * 0.12, s.h * 0.72);
      ctx.lineTo(s.x, s.h);
      ctx.lineTo(s.x - s.w * 0.14, s.h * 0.68);
      ctx.closePath();
      ctx.fill();

      // Faint magma tip reflection
      ctx.fillStyle = "rgba(255, 120, 45, 0.28)";
      ctx.beginPath();
      ctx.arc(s.x, s.h - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawPlatform(p, time) {
    const glowPulse = 0.65 + 0.35 * Math.sin(time * 2.2 + p.x * 0.01);

    ctx.save();

    // Under-platform magma bounce shadow
    const underGlow = ctx.createLinearGradient(p.x, p.y + p.h, p.x, p.y + p.h + 24);
    underGlow.addColorStop(0, `rgba(255, 100, 30, ${0.26 * glowPulse})`);
    underGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = underGlow;
    ctx.fillRect(p.x + 12, p.y + p.h, p.w - 24, 24);

    // Chiseled basalt body
    const bodyGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h + 14);
    bodyGrad.addColorStop(0, "#3a2f2a");
    bodyGrad.addColorStop(0.28, "#261e1a");
    bodyGrad.addColorStop(1, "#140e0c");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 4);
    ctx.lineTo(p.x + 8, p.y);
    ctx.lineTo(p.x + p.w - 8, p.y);
    ctx.lineTo(p.x + p.w, p.y + 4);
    ctx.lineTo(p.x + p.w - 10, p.y + p.h);
    ctx.lineTo(p.x + p.w * 0.68, p.y + p.h + 8);
    ctx.lineTo(p.x + p.w * 0.34, p.y + p.h + 6);
    ctx.lineTo(p.x + 12, p.y + p.h);
    ctx.closePath();
    ctx.fill();

    // Top stone slab highlight
    ctx.fillStyle = "rgba(255, 200, 155, 0.16)";
    ctx.fillRect(p.x + 10, p.y + 1, p.w - 20, 3);

    // Glowing magma seam along underside
    ctx.strokeStyle = `rgba(255, 128, 42, ${0.42 * glowPulse})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x + 16, p.y + p.h - 2);
    ctx.lineTo(p.x + p.w * 0.35, p.y + p.h + 4);
    ctx.lineTo(p.x + p.w * 0.68, p.y + p.h + 6);
    ctx.lineTo(p.x + p.w - 16, p.y + p.h - 2);
    ctx.stroke();

    // Subtle stone cracks
    ctx.strokeStyle = "rgba(10, 7, 6, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x + p.w * 0.3, p.y + 4);
    ctx.lineTo(p.x + p.w * 0.33, p.y + 16);
    ctx.lineTo(p.x + p.w * 0.28, p.y + p.h);
    ctx.moveTo(p.x + p.w * 0.72, p.y + 3);
    ctx.lineTo(p.x + p.w * 0.69, p.y + 14);
    ctx.lineTo(p.x + p.w * 0.74, p.y + p.h);
    ctx.stroke();

    ctx.restore();
  }

  function drawLava(time) {
    // Glowing surface rim
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, VIEW_HEIGHT);
    for (let x = 0; x <= VIEW_WIDTH; x += 24) {
      const wave =
        Math.sin(x * 0.018 + time * 1.8) * 3.5 +
        Math.cos(x * 0.032 - time * 1.2) * 2;
      ctx.lineTo(x, LAVA_LEVEL + wave);
    }
    ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT);
    ctx.closePath();

    const lavaGrad = ctx.createLinearGradient(0, LAVA_LEVEL - 4, 0, VIEW_HEIGHT);
    lavaGrad.addColorStop(0, "#ffe082");
    lavaGrad.addColorStop(0.14, "#ff8f24");
    lavaGrad.addColorStop(0.45, "#e03e10");
    lavaGrad.addColorStop(1, "#6b1506");
    ctx.fillStyle = lavaGrad;
    ctx.fill();

    // Flowing bright magma veins
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i += 1) {
      const offset = ((time * 28 + i * 190) % (VIEW_WIDTH + 180)) - 90;
      const y = LAVA_LEVEL + 16 + (i % 3) * 14;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(255, 224, 120, 0.55)" : "rgba(255, 165, 65, 0.45)";
      ctx.beginPath();
      ctx.moveTo(offset, y);
      ctx.quadraticCurveTo(offset + 45, y - 5, offset + 90, y + 2);
      ctx.stroke();
    }

    // Dark cooling basalt crust patches floating on lava
    ctx.fillStyle = "rgba(38, 16, 10, 0.65)";
    for (let i = 0; i < 5; i += 1) {
      const x = ((i * 210 + Math.sin(time * 0.4 + i) * 18) % (VIEW_WIDTH - 40)) + 20;
      const y = LAVA_LEVEL + 26 + (i % 2) * 16;
      ctx.beginPath();
      ctx.ellipse(x, y, 28 + (i % 3) * 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawSmoke(dt) {
    for (let i = 0; i < smokeWisps.length; i += 1) {
      const wisp = smokeWisps[i];
      wisp.x += wisp.speedX * dt;
      if (wisp.x - wisp.radius > VIEW_WIDTH) {
        wisp.x = -wisp.radius;
      }

      const grad = ctx.createRadialGradient(
        wisp.x,
        wisp.y,
        wisp.radius * 0.15,
        wisp.x,
        wisp.y,
        wisp.radius
      );
      grad.addColorStop(0, `rgba(48, 30, 24, ${wisp.alpha})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(wisp.x, wisp.y, wisp.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawEmbers(dt, time) {
    for (let i = 0; i < embers.length; i += 1) {
      const ember = embers[i];
      ember.y -= ember.speedY * dt;
      ember.x += (ember.driftX + Math.sin(time * 2 + ember.phase) * 10) * dt;

      if (ember.y < -10 || ember.x < -12 || ember.x > VIEW_WIDTH + 12) {
        embers[i] = createEmber(false);
        continue;
      }

      const flicker = 0.75 + 0.25 * Math.sin(time * 8 + ember.phase);
      const a = ember.alpha * flicker;

      ctx.beginPath();
      ctx.arc(ember.x, ember.y, ember.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 178, 82, ${a})`;
      ctx.fill();
    }
  }

  let lastTime = performance.now();
  let elapsed = 0;

  function setInstructionsOpen(open) {
    if (!instructionsModal || !startScreen) return;
    instructionsModal.classList.toggle("overlay-hidden", !open);
    instructionsModal.setAttribute("aria-hidden", String(!open));
    startScreen.classList.toggle("overlay-hidden", open || gameStarted);
  }

  function startGame() {
    gameStarted = true;
    elapsed = 0;
    if (startScreen) {
      startScreen.classList.add("overlay-hidden");
    }
    if (instructionsModal) {
      instructionsModal.classList.add("overlay-hidden");
      instructionsModal.setAttribute("aria-hidden", "true");
    }
    if (hudStatus) {
      hudStatus.textContent = "PLAYING";
    }
  }

  if (startBtn) {
    startBtn.addEventListener("click", startGame);
  }
  if (instructionsBtn) {
    instructionsBtn.addEventListener("click", () => setInstructionsOpen(true));
  }
  if (closeInstructionsBtn) {
    closeInstructionsBtn.addEventListener("click", () => setInstructionsOpen(false));
  }
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && instructionsModal && !instructionsModal.classList.contains("overlay-hidden")) {
      setInstructionsOpen(false);
    }
  });

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    drawCavernBackdrop(elapsed);
    drawVolumetricGlow(elapsed);
    drawBasaltColumns();
    drawStalactites();
    drawSmoke(dt);
    platforms.forEach((p) => drawPlatform(p, elapsed));
    drawLava(elapsed);
    drawEmbers(dt, elapsed);

    if (hudCycle) {
      hudCycle.textContent = gameStarted ? formatTime(elapsed) : "00:00";
    }

    requestAnimationFrame(loop);
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  if (hudStatus) {
    hudStatus.textContent = "READY";
  }

  requestAnimationFrame(loop);
})();
