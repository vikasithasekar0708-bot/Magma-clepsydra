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

  const VIEW_WIDTH = 960;
  const VIEW_HEIGHT = 540;

  const embers = Array.from({ length: 28 }, () => createEmber(true));

  function createEmber(randomY = false) {
    return {
      x: Math.random() * VIEW_WIDTH,
      y: randomY ? Math.random() * VIEW_HEIGHT : VIEW_HEIGHT + Math.random() * 40,
      radius: 1 + Math.random() * 2.4,
      speedY: 18 + Math.random() * 42,
      driftX: (Math.random() - 0.5) * 18,
      alpha: 0.35 + Math.random() * 0.55,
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

  function drawBackground() {
    // Base volcanic cavern gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    bgGrad.addColorStop(0, "#14100e");
    bgGrad.addColorStop(0.65, "#1b1411");
    bgGrad.addColorStop(1, "#2c170e");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    // Subtle magma horizon glow
    const glowGrad = ctx.createRadialGradient(
      VIEW_WIDTH / 2,
      VIEW_HEIGHT + 40,
      20,
      VIEW_WIDTH / 2,
      VIEW_HEIGHT + 40,
      420
    );
    glowGrad.addColorStop(0, "rgba(255, 110, 35, 0.38)");
    glowGrad.addColorStop(0.5, "rgba(180, 50, 15, 0.14)");
    glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }

  function drawEmbers(dt) {
    for (let i = 0; i < embers.length; i += 1) {
      const ember = embers[i];
      ember.y -= ember.speedY * dt;
      ember.x += ember.driftX * dt;

      if (ember.y < -10 || ember.x < -10 || ember.x > VIEW_WIDTH + 10) {
        embers[i] = createEmber(false);
        continue;
      }

      ctx.beginPath();
      ctx.arc(ember.x, ember.y, ember.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 154, 60, ${ember.alpha})`;
      ctx.fill();
    }
  }

  function drawCenterPlaceholder() {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(232, 221, 212, 0.85)";
    ctx.font = '600 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText("BASALT CLEPSYDRA", VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 12);

    ctx.fillStyle = "rgba(158, 140, 128, 0.9)";
    ctx.font = '400 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText("Canvas Initialized — Ready for Game Loop", VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 16);
    ctx.restore();
  }

  let lastTime = performance.now();
  let elapsed = 0;

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    drawBackground();
    drawEmbers(dt);
    drawCenterPlaceholder();

    if (hudCycle) {
      hudCycle.textContent = formatTime(elapsed);
    }

    requestAnimationFrame(loop);
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  if (hudStatus) {
    hudStatus.textContent = "ACTIVE";
  }

  requestAnimationFrame(loop);
})();
