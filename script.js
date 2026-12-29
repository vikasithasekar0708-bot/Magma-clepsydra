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
  const hudSiphon = document.getElementById("hudSiphon");
  const hudCycle = document.getElementById("hudCycle");
  const sourceWater = document.getElementById("sourceWater");
  const basinWater = document.getElementById("basinWater");
  const sourcePct = document.getElementById("sourcePct");
  const basinPct = document.getElementById("basinPct");
  const sourceBar = document.getElementById("sourceBar");
  const basinBar = document.getElementById("basinBar");
  const siphonToggleBtn = document.getElementById("siphonToggleBtn");
  const siphonRateInput = document.getElementById("siphonRate");
  const siphonRateVal = document.getElementById("siphonRateVal");
  const invertClepsydraBtn = document.getElementById("invertClepsydraBtn");
  const startScreen = document.getElementById("startScreen");
  const startBtn = document.getElementById("startBtn");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const instructionsModal = document.getElementById("instructionsModal");
  const closeInstructionsBtn = document.getElementById("closeInstructionsBtn");
  const gameOverScreen = document.getElementById("gameOverScreen");
  const finalCycle = document.getElementById("finalCycle");
  const restartBtn = document.getElementById("restartBtn");

  let gameStarted = false;
  let gameOver = false;

  // Interactive basalt-crust clepsydra water-meter state
  const clepsydra = {
    source: 100,
    basin: 0,
    siphonOpen: true,
    rate: 2,
    drops: [],
    dropTimer: 0,
  };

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

  // Multi-tiered basalt stone platforms with gaps and elevated paths
  const platforms = [
    // Lower tier above the lava
    { x: 76, y: 418, w: 148, h: 26 },
    { x: 300, y: 406, w: 138, h: 26 },
    { x: 526, y: 412, w: 138, h: 26 },
    { x: 740, y: 402, w: 144, h: 26 },
    // Middle tier
    { x: 150, y: 326, w: 162, h: 26 },
    { x: 392, y: 308, w: 176, h: 30, isSpawn: true },
    { x: 650, y: 322, w: 162, h: 26 },
    // Elevated upper paths
    { x: 240, y: 230, w: 132, h: 24 },
    { x: 424, y: 210, w: 112, h: 24 },
    { x: 588, y: 232, w: 132, h: 24 },
  ];

  const spawnPlatform = platforms.find((p) => p.isSpawn) || platforms[0];

  // Playable character state (Obsidian Ember Sentinel)
  const player = {
    x: spawnPlatform.x + spawnPlatform.w / 2,
    y: spawnPlatform.y - 46,
    w: 26,
    h: 46,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    coyoteTimer: 0,
    jumpBuffer: 0,
    walkCycle: 0,
    scaleX: 1,
    scaleY: 1,
    state: "idle",
    invulnTimer: 0,
  };

  const keys = {
    left: false,
    right: false,
    jump: false,
  };

  const dustParticles = [];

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

  function spawnDust(x, y, count = 5) {
    for (let i = 0; i < count; i += 1) {
      dustParticles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 65,
        vy: -20 - Math.random() * 55,
        radius: 1.5 + Math.random() * 2.5,
        life: 0.3 + Math.random() * 0.25,
        maxLife: 0.55,
      });
    }
  }

  function respawnPlayer() {
    player.x = spawnPlatform.x + spawnPlatform.w / 2;
    player.y = spawnPlatform.y - player.h;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.scaleX = 1.25;
    player.scaleY = 0.78;
    player.invulnTimer = 0.9;
    spawnDust(player.x, player.y + player.h, 10);
  }

  function triggerGameOver() {
    if (gameOver) return;
    gameOver = true;
    spawnDust(player.x, LAVA_LEVEL, 18);
    if (finalCycle) {
      finalCycle.textContent = formatTime(elapsed);
    }
    if (gameOverScreen) {
      gameOverScreen.classList.remove("overlay-hidden");
      gameOverScreen.setAttribute("aria-hidden", "false");
    }
    if (hudStatus) {
      hudStatus.textContent = "GAME OVER";
    }
  }

  function updatePlayer(dt) {
    if (gameOver) return;

    const accel = player.onGround ? 1950 : 1250;
    const friction = player.onGround ? 15 : 3.2;
    const maxSpeed = 270;
    const gravity = 1280;
    const jumpSpeed = 530;

    if (player.invulnTimer > 0) {
      player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    }

    // Smooth horizontal movement
    if (gameStarted) {
      let inputDir = 0;
      if (keys.left) inputDir -= 1;
      if (keys.right) inputDir += 1;

      if (inputDir !== 0) {
        player.vx += inputDir * accel * dt;
        player.facing = inputDir;
      } else {
        player.vx -= player.vx * Math.min(1, friction * dt);
        if (Math.abs(player.vx) < 4) player.vx = 0;
      }

      if (Math.abs(player.vx) > maxSpeed) {
        player.vx = Math.sign(player.vx) * maxSpeed;
      }
    } else {
      player.vx = 0;
    }

    // Coyote time & jump buffer
    if (player.onGround) {
      player.coyoteTimer = 0.1;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (player.jumpBuffer > 0) {
      player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);
    }

    if (gameStarted && player.jumpBuffer > 0 && player.coyoteTimer > 0) {
      player.vy = -jumpSpeed;
      player.onGround = false;
      player.coyoteTimer = 0;
      player.jumpBuffer = 0;
      player.scaleX = 0.82;
      player.scaleY = 1.22;
      spawnDust(player.x, player.y + player.h, 7);
    }

    // Gravity
    const prevBottom = player.y + player.h;
    player.vy = Math.min(player.vy + gravity * dt, 780);

    // Move horizontally and keep within cavern walls
    player.x += player.vx * dt;
    const minX = 76;
    const maxX = VIEW_WIDTH - 76;
    if (player.x < minX) {
      player.x = minX;
      player.vx = 0;
    } else if (player.x > maxX) {
      player.x = maxX;
      player.vx = 0;
    }

    // Move vertically and check swept one-way platform collisions
    const wasOnGround = player.onGround;
    const halfFoot = player.w * 0.42;
    player.onGround = false;
    player.y += player.vy * dt;

    if (player.vy >= 0) {
      const nextBottom = player.y + player.h;
      let landedPlatform = null;

      for (const p of platforms) {
        const withinX = player.x + halfFoot > p.x && player.x - halfFoot < p.x + p.w;
        const crossingTop = prevBottom <= p.y + 4 && nextBottom >= p.y;
        if (withinX && crossingTop) {
          if (!landedPlatform || p.y < landedPlatform.y) {
            landedPlatform = p;
          }
        }
      }

      if (landedPlatform) {
        player.y = landedPlatform.y - player.h;
        player.vy = 0;
        player.onGround = true;
        if (!wasOnGround) {
          player.scaleX = 1.24;
          player.scaleY = 0.78;
          spawnDust(player.x, landedPlatform.y, 6);
        }
      }
    }

    // Detect player contact with the lava pool
    if (gameStarted && player.y + player.h >= LAVA_LEVEL + 6) {
      triggerGameOver();
      return;
    }

    // Relax squash & stretch smoothly
    player.scaleX += (1 - player.scaleX) * Math.min(1, 12 * dt);
    player.scaleY += (1 - player.scaleY) * Math.min(1, 12 * dt);

    // Animation state & walk cycle
    if (!player.onGround) {
      player.state = player.vy < 0 ? "jump" : "fall";
    } else if (Math.abs(player.vx) > 22) {
      player.state = "walk";
      player.walkCycle += (Math.abs(player.vx) / 28) * dt;
      if (Math.random() < 0.16) {
        spawnDust(player.x - player.facing * 8, player.y + player.h, 1);
      }
    } else {
      player.state = "idle";
    }
  }

  function updateAndDrawDust(dt) {
    for (let i = dustParticles.length - 1; i >= 0; i -= 1) {
      const d = dustParticles[i];
      d.life -= dt;
      if (d.life <= 0) {
        dustParticles.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 120 * dt;

      const alpha = (d.life / d.maxLife) * 0.55;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius * (d.life / d.maxLife), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 170, 95, ${alpha})`;
      ctx.fill();
    }
  }

  function drawPlayer(time) {
    const cx = player.x;
    const bottomY = player.y + player.h;

    if (player.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(player.facing * player.scaleX, player.scaleY);

    // Animation offsets
    const idleBob = player.state === "idle" ? Math.sin(time * 3.4) * 1.8 : 0;
    const walkBob = player.state === "walk" ? Math.abs(Math.sin(player.walkCycle)) * -3.2 : 0;
    const bodyLean =
      player.state === "walk"
        ? 0.12
        : player.state === "jump"
          ? 0.08
          : player.state === "fall"
            ? -0.06
            : 0;

    // Ground contact shadow
    if (player.onGround) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(0, idleBob + walkBob);
    ctx.rotate(bodyLean);

    // Swing angles for legs and arms
    let leftLeg = 0;
    let rightLeg = 0;
    let leftArm = 0;
    let rightArm = 0;

    if (player.state === "walk") {
      leftLeg = Math.sin(player.walkCycle) * 0.65;
      rightLeg = -leftLeg;
      leftArm = -Math.sin(player.walkCycle) * 0.5;
      rightArm = -leftArm;
    } else if (player.state === "jump") {
      leftLeg = -0.45;
      rightLeg = 0.55;
      leftArm = -0.8;
      rightArm = -0.4;
    } else if (player.state === "fall") {
      leftLeg = 0.25;
      rightLeg = -0.2;
      leftArm = -1.1;
      rightArm = -0.9;
    } else {
      leftArm = Math.sin(time * 2.2) * 0.06;
      rightArm = -leftArm;
    }

    // Flowing ember scarf / cape
    const capeWave = Math.sin(time * 7) * 3.5;
    const capeTrail = Math.min(18, Math.abs(player.vx) * 0.06);
    ctx.fillStyle = "#c83e18";
    ctx.beginPath();
    ctx.moveTo(-4, -30);
    ctx.quadraticCurveTo(-15 - capeTrail, -22 + capeWave * 0.4, -20 - capeTrail, -8 + capeWave);
    ctx.lineTo(-9 - capeTrail * 0.5, -14 + capeWave * 0.5);
    ctx.closePath();
    ctx.fill();

    // Back leg
    ctx.save();
    ctx.translate(-3, -15);
    ctx.rotate(rightLeg);
    ctx.fillStyle = "#191311";
    ctx.fillRect(-3.5, 0, 7, 15);
    ctx.restore();

    // Front leg
    ctx.save();
    ctx.translate(3, -15);
    ctx.rotate(leftLeg);
    ctx.fillStyle = "#2b211d";
    ctx.fillRect(-3.5, 0, 7, 15);
    // Boot ember trim
    ctx.fillStyle = "#ff7d2e";
    ctx.fillRect(-3.5, 11, 7, 2);
    ctx.restore();

    // Back arm
    ctx.save();
    ctx.translate(-6, -29);
    ctx.rotate(rightArm);
    ctx.fillStyle = "#1d1614";
    ctx.fillRect(-2.5, 0, 5, 13);
    ctx.restore();

    // Torso (basalt tunic with glowing core seam)
    ctx.fillStyle = "#2b221e";
    ctx.beginPath();
    ctx.moveTo(-9, -32);
    ctx.lineTo(9, -32);
    ctx.lineTo(11, -13);
    ctx.lineTo(-11, -13);
    ctx.closePath();
    ctx.fill();

    // Glowing belt/trim
    ctx.fillStyle = "#ff8c38";
    ctx.fillRect(-10, -17, 20, 2.5);

    // Head / obsidian hood
    ctx.fillStyle = "#241b18";
    ctx.beginPath();
    ctx.arc(0, -39, 10.5, 0, Math.PI * 2);
    ctx.fill();

    // Pointed hood crest
    ctx.beginPath();
    ctx.moveTo(-9, -40);
    ctx.lineTo(-12, -49);
    ctx.lineTo(2, -47);
    ctx.closePath();
    ctx.fill();

    // Glowing visor eye
    const visorPulse = 0.8 + 0.2 * Math.sin(time * 5);
    ctx.shadowColor = "rgba(255, 140, 45, 0.9)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = `rgba(255, 224, 130, ${visorPulse})`;
    ctx.fillRect(1, -42, 7.5, 3.2);
    ctx.shadowBlur = 0;

    // Front arm
    ctx.save();
    ctx.translate(6, -29);
    ctx.rotate(leftArm);
    ctx.fillStyle = "#352924";
    ctx.fillRect(-2.5, 0, 5, 13);
    ctx.fillStyle = "#ff9a3c";
    ctx.fillRect(-2.5, 10, 5, 2);
    ctx.restore();

    ctx.restore();
  }

  let lastTime = performance.now();
  let elapsed = 0;

  function setInstructionsOpen(open) {
    if (!instructionsModal || !startScreen) return;
    instructionsModal.classList.toggle("overlay-hidden", !open);
    instructionsModal.setAttribute("aria-hidden", String(!open));
    startScreen.classList.toggle("overlay-hidden", open || gameStarted);
  }

  function syncClepsydraUI() {
    const src = Math.round(clepsydra.source);
    const bsn = Math.round(clepsydra.basin);

    if (sourceWater) sourceWater.style.height = `${clepsydra.source}%`;
    if (basinWater) basinWater.style.height = `${clepsydra.basin}%`;
    if (sourcePct) sourcePct.textContent = `${src}%`;
    if (basinPct) basinPct.textContent = `${bsn}%`;
    if (sourceBar) sourceBar.setAttribute("aria-valuenow", String(src));
    if (basinBar) basinBar.setAttribute("aria-valuenow", String(bsn));
    if (hudSiphon) hudSiphon.textContent = clepsydra.siphonOpen ? "OPEN" : "SEALED";
    if (siphonRateVal) siphonRateVal.textContent = `${clepsydra.rate}x`;
    if (siphonToggleBtn) {
      siphonToggleBtn.textContent = clepsydra.siphonOpen ? "Seal Siphon (E)" : "Open Siphon (E)";
      siphonToggleBtn.classList.toggle("siphon-sealed", !clepsydra.siphonOpen);
    }
  }

  function updateClepsydra(dt) {
    if (gameStarted && !gameOver && clepsydra.siphonOpen && clepsydra.source > 0) {
      const flow = clepsydra.rate * 2.4 * dt;
      const transferred = Math.min(flow, clepsydra.source, 100 - clepsydra.basin);
      clepsydra.source -= transferred;
      clepsydra.basin += transferred;

      clepsydra.dropTimer += dt * (1.5 + clepsydra.rate * 1.1);
      if (clepsydra.dropTimer >= 0.45 && transferred > 0) {
        clepsydra.dropTimer = 0;
        clepsydra.drops.push({
          x: VIEW_WIDTH / 2 + (Math.random() - 0.5) * 4,
          y: 26,
          vy: 140 + clepsydra.rate * 22,
          r: 2.2 + Math.random() * 1.6,
        });
      }
    }

    for (let i = clepsydra.drops.length - 1; i >= 0; i -= 1) {
      const drop = clepsydra.drops[i];
      drop.vy += 420 * dt;
      drop.y += drop.vy * dt;
      if (drop.y > LAVA_LEVEL) {
        clepsydra.drops.splice(i, 1);
      }
    }

    syncClepsydraUI();
  }

  function drawClepsydraSiphon(time) {
    const cx = VIEW_WIDTH / 2;
    ctx.save();

    // Subtle hanging basalt siphon nozzle at top center
    ctx.fillStyle = "#2b211c";
    ctx.beginPath();
    ctx.moveTo(cx - 18, 0);
    ctx.lineTo(cx + 18, 0);
    ctx.lineTo(cx + 8, 22);
    ctx.lineTo(cx - 8, 22);
    ctx.closePath();
    ctx.fill();

    // Nozzle glowing rim based on siphon state
    ctx.fillStyle = clepsydra.siphonOpen ? "#6eeeff" : "#ff6b35";
    ctx.fillRect(cx - 6, 20, 12, 3);

    // Falling water drops
    clepsydra.drops.forEach((drop) => {
      ctx.beginPath();
      ctx.ellipse(drop.x, drop.y, drop.r * 0.72, drop.r * 1.35, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(136, 241, 255, 0.85)";
      ctx.shadowColor = "rgba(72, 214, 240, 0.7)";
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    // Delicate vertical mist sheen when flowing
    if (gameStarted && !gameOver && clepsydra.siphonOpen && clepsydra.source > 0) {
      const sheen = 0.08 + 0.04 * Math.sin(time * 6);
      const grad = ctx.createLinearGradient(cx, 22, cx, LAVA_LEVEL);
      grad.addColorStop(0, `rgba(136, 241, 255, ${sheen * 1.6})`);
      grad.addColorStop(1, "rgba(136, 241, 255, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(cx - 2, 22, 4, LAVA_LEVEL - 22);
    }

    ctx.restore();
  }

  function startGame() {
    gameStarted = true;
    gameOver = false;
    elapsed = 0;
    dustParticles.length = 0;
    clepsydra.source = 100;
    clepsydra.basin = 0;
    clepsydra.siphonOpen = true;
    clepsydra.drops.length = 0;
    syncClepsydraUI();
    respawnPlayer();
    player.invulnTimer = 0;
    if (startScreen) {
      startScreen.classList.add("overlay-hidden");
    }
    if (instructionsModal) {
      instructionsModal.classList.add("overlay-hidden");
      instructionsModal.setAttribute("aria-hidden", "true");
    }
    if (gameOverScreen) {
      gameOverScreen.classList.add("overlay-hidden");
      gameOverScreen.setAttribute("aria-hidden", "true");
    }
    if (hudStatus) {
      hudStatus.textContent = "PLAYING";
    }
  }

  if (siphonToggleBtn) {
    siphonToggleBtn.addEventListener("click", () => {
      clepsydra.siphonOpen = !clepsydra.siphonOpen;
      syncClepsydraUI();
    });
  }
  if (siphonRateInput) {
    siphonRateInput.addEventListener("input", () => {
      clepsydra.rate = Number(siphonRateInput.value);
      syncClepsydraUI();
    });
  }
  if (invertClepsydraBtn) {
    invertClepsydraBtn.addEventListener("click", () => {
      const prevSource = clepsydra.source;
      clepsydra.source = clepsydra.basin;
      clepsydra.basin = prevSource;
      syncClepsydraUI();
    });
  }
  if (startBtn) {
    startBtn.addEventListener("click", startGame);
  }
  if (restartBtn) {
    restartBtn.addEventListener("click", startGame);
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
      return;
    }

    if (gameOver && (event.code === "Enter" || event.code === "KeyR")) {
      startGame();
      return;
    }

    if (event.code === "KeyE" && !gameOver) {
      clepsydra.siphonOpen = !clepsydra.siphonOpen;
      syncClepsydraUI();
      return;
    }

    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      keys.left = true;
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      keys.right = true;
    } else if (event.code === "ArrowUp" || event.code === "KeyW" || event.code === "Space") {
      if (gameStarted) {
        event.preventDefault();
        if (!keys.jump) {
          player.jumpBuffer = 0.12;
        }
      }
      keys.jump = true;
    }
  });

  window.addEventListener("keyup", (event) => {
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      keys.left = false;
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      keys.right = false;
    } else if (event.code === "ArrowUp" || event.code === "KeyW" || event.code === "Space") {
      keys.jump = false;
    }
  });

  window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
    keys.jump = false;
  });

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (!gameOver) {
      elapsed += dt;
    }

    updatePlayer(dt);
    updateClepsydra(dt);

    drawCavernBackdrop(elapsed);
    drawVolumetricGlow(elapsed);
    drawBasaltColumns();
    drawStalactites();
    drawSmoke(dt);
    drawClepsydraSiphon(elapsed);
    platforms.forEach((p) => drawPlatform(p, elapsed));
    updateAndDrawDust(dt);
    if (!gameOver) {
      drawPlayer(elapsed);
    }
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
