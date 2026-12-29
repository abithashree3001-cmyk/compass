(() => {
  const canvas = document.getElementById('worldCanvas');
  const ctx = canvas.getContext('2d');

  // HUD Elements
  const depthValueEl = document.getElementById('depthValue');
  const hullValueEl = document.getElementById('hullValue');
  const pressureValueEl = document.getElementById('pressureValue');
  const reserveValueEl = document.getElementById('reserveValue');
  const hullPressureBarEl = document.getElementById('hullPressureBar');
  const reserveBarEl = document.getElementById('reserveBar');
  const zoomValueEl = document.getElementById('zoomValue');
  const scoreValueEl = document.getElementById('scoreValue');
  const timerValueEl = document.getElementById('timerValue');
  const waypointValueEl = document.getElementById('waypointValue');
  const comboValueEl = document.getElementById('comboValue');
  const levelValueEl = document.getElementById('levelValue');
  const endgameOverlayEl = document.getElementById('endgameOverlay');
  const endgameCardEl = endgameOverlayEl.querySelector('.endgame-card');
  const endgameTitleEl = document.getElementById('endgameTitle');
  const endgameReasonEl = document.getElementById('endgameReason');
  const endgameScoreEl = document.getElementById('endgameScore');
  const endgameComboEl = document.getElementById('endgameCombo');
  const endgameBonusEl = document.getElementById('endgameBonus');

  function showEndgame(isVictory, title, reason, timeBonus = 0) {
    game.over = true;
    endgameOverlayEl.classList.remove('hidden');
    endgameCardEl.classList.toggle('victory', isVictory);
    endgameCardEl.classList.toggle('failure', !isVictory);
    endgameTitleEl.textContent = title;
    endgameReasonEl.textContent = reason;
    endgameScoreEl.textContent = String(game.score).padStart(4, '0');
    endgameComboEl.textContent = `x${game.combo}`;
    endgameBonusEl.textContent = `+${timeBonus}`;
  }

  document.getElementById('btnRetryLevel').addEventListener('click', () => {
    endgameOverlayEl.classList.add('hidden');
    startLevel(game.level);
  });
  document.getElementById('btnNextLevel').addEventListener('click', () => {
    endgameOverlayEl.classList.add('hidden');
    startLevel(2);
  });
  const inspectorTitleEl = document.getElementById('inspectorTitle');
  const inspectorDescEl = document.getElementById('inspectorDesc');
  const inspectorMetaEl = document.getElementById('inspectorMeta');

  // Manometer Elements
  const manometerCanvas = document.getElementById('manometerCanvas');
  const mCtx = manometerCanvas.getContext('2d');
  const manometerReadoutEl = document.getElementById('manometerReadout');
  const valveLeftEl = document.getElementById('valveLeft');
  const valveRightEl = document.getElementById('valveRight');

  const manometer = {
    leftValve: 15,
    rightValve: -10,
    fluidDiff: 0,
    azimuthAngle: 0,
    manualOffset: 0,
    isDraggingNeedle: false,
    balanced: false,
    balanceTimer: 0,
    cleanHoldTimer: 0,
    cleanPassAwarded: false,
  };

  function updateNeedleFromMouse(e) {
    const rect = manometerCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cx = 156;
    const cy = 60;
    if (Math.hypot(mx - cx, my - cy) <= 46 || manometer.isDraggingNeedle) {
      manometer.manualOffset = Math.atan2(my - cy, mx - cx) + Math.PI / 2;
    }
  }

  manometerCanvas.addEventListener('mousedown', (e) => {
    const rect = manometerCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    if (Math.hypot(mx - 156, my - 60) <= 46) {
      manometer.isDraggingNeedle = true;
      updateNeedleFromMouse(e);
    }
  });
  window.addEventListener('mousemove', (e) => {
    if (manometer.isDraggingNeedle) updateNeedleFromMouse(e);
  });
  window.addEventListener('mouseup', () => {
    manometer.isDraggingNeedle = false;
  });

  valveLeftEl.addEventListener('input', (e) => (manometer.leftValve = Number(e.target.value)));
  valveRightEl.addEventListener('input', (e) => (manometer.rightValve = Number(e.target.value)));
  document.getElementById('btnEqualize').addEventListener('click', () => {
    manometer.leftValve = 0;
    manometer.rightValve = 0;
    valveLeftEl.value = 0;
    valveRightEl.value = 0;
  });

  // Layer Toggles
  const layers = {
    charts: true,
    tanks: true,
    platforms: true,
    paths: true,
  };

  document.getElementById('toggleCharts').addEventListener('change', (e) => (layers.charts = e.target.checked));
  document.getElementById('toggleTanks').addEventListener('change', (e) => (layers.tanks = e.target.checked));
  document.getElementById('togglePlatforms').addEventListener('change', (e) => (layers.platforms = e.target.checked));
  document.getElementById('togglePaths').addEventListener('change', (e) => (layers.paths = e.target.checked));

  // Game State
  const game = {
    level: 1,
    score: 0,
    timeLeft: 120, // 2 minutes
    waypointsCollected: 0,
    totalWaypoints: 5,
    hull: 100,
    reserve: 85,
    combo: 0,
    over: false,
    tutorialStep: 1,
  };

  // Player Bathysphere
  const player = {
    x: -520,
    y: 40,
    vx: 0,
    vy: 0,
    speed: 220,
    facing: 1,
    radius: 18,
  };

  // Input state
  const keys = {};
  const padDirs = { up: false, down: false, left: false, right: false };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;

    if ((k === 'e' || k === ' ') && !game.over) {
      let interacted = false;
      for (const st of manometerStations) {
        if (!st.calibrated && Math.hypot(player.x - st.x, player.y - st.y) < 55) {
          st.calibrated = true;
          interacted = true;
          addScore(200, `CALIBRATED: ${st.name}`);
          sonarRings.push({ x: st.x, y: st.y, r: 14, alpha: 1 });
          break;
        }
      }
      if (!interacted) {
        sonarRings.push({ x: player.x, y: player.y, r: 15, alpha: 1 });
      }
    } else if (k === 'r') {
      manometer.leftValve = 0;
      manometer.rightValve = 0;
      valveLeftEl.value = 0;
      valveRightEl.value = 0;
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  document.querySelectorAll('.nav-btn[data-dir]').forEach((btn) => {
    const dir = btn.dataset.dir;
    const start = () => (padDirs[dir] = true);
    const stop = () => (padDirs[dir] = false);
    btn.addEventListener('mousedown', start);
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); start(); });
    window.addEventListener('mouseup', stop);
    window.addEventListener('touchend', stop);
  });

  // Sonar rings & Floating Score Feedback
  const sonarRings = [];
  const floatingTexts = [];
  document.getElementById('btnSonar').addEventListener('click', () => {
    sonarRings.push({ x: player.x, y: player.y, r: 15, alpha: 1 });
  });

  // Camera state
  const camera = {
    x: player.x,
    y: player.y,
    zoom: 1,
    targetZoom: 1,
    isDragging: false,
    followPlayer: true,
    dragStartX: 0,
    dragStartY: 0,
    camStartX: 0,
    camStartY: 0,
  };

  let width = 0;
  let height = 0;
  let time = 0;
  let selectedEntity = null;
  let pressureBoost = 0;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // --- WORLD DATA ---
  const particles = Array.from({ length: 130 }, () => ({
    x: (Math.random() - 0.5) * 2600,
    y: (Math.random() - 0.5) * 1800,
    r: Math.random() * 2.2 + 0.6,
    speedY: -(Math.random() * 12 + 4),
    drift: Math.random() * Math.PI * 2,
    alpha: Math.random() * 0.6 + 0.2,
    hue: Math.random() > 0.7 ? '#4deeea' : '#8fd3f4',
  }));

  const silhouettes = [
    { type: 'arch', x: -580, y: 220, scale: 1.3 },
    { type: 'ribs', x: 520, y: 310, scale: 1.1 },
    { type: 'spire', x: -120, y: 420, scale: 1.0 },
    { type: 'spire', x: 260, y: -340, scale: 0.8 },
  ];

  const seaCharts = [
    {
      id: 'chart-1',
      name: 'CHART IV: ABYSSAL TRENCH',
      x: -360,
      y: -180,
      w: 250,
      h: 170,
      rot: -0.05,
      desc: 'Bathymetric survey of the Mariana-class rift. Shows thermal vent clusters and safe anchoring shelves.',
      meta: ['Scale 1:25,000', 'Surveyed 1894', 'Status: Verified'],
    },
    {
      id: 'chart-2',
      name: 'CHART VII: SUNKEN ARCHIPELAGO',
      x: 290,
      y: -210,
      w: 240,
      h: 160,
      rot: 0.04,
      desc: 'Tidal current vectors and magnetic anomalies surrounding the drowned basalt pillars.',
      meta: ['Scale 1:15,000', 'Mag Var: +4.2°', 'Status: Active'],
    },
  ];

  const pressureTanks = [
    {
      id: 'tank-alpha',
      name: 'TANK ALPHA-01 (PRIMARY)',
      x: -220,
      y: 60,
      r: 42,
      h: 105,
      pressure: 14.8,
      fluidColor: '#4deeea',
      desc: 'Main ballast & pneumatic reservoir regulating the western mechanical platform.',
      meta: ['14.8 MPa', 'Brass-Riveted', 'Valve: Open'],
    },
    {
      id: 'tank-beta',
      name: 'TANK BETA-02 (RELAY)',
      x: 20,
      y: 130,
      r: 36,
      h: 90,
      pressure: 12.4,
      fluidColor: '#56f0b8',
      desc: 'Mid-depth pressure equalizer balancing flow between Alpha-01 and Gamma-03.',
      meta: ['12.4 MPa', 'Copper Core', 'Valve: Auto'],
    },
    {
      id: 'tank-gamma',
      name: 'TANK GAMMA-03 (RESERVE)',
      x: 260,
      y: 50,
      r: 40,
      h: 100,
      pressure: 16.1,
      fluidColor: '#f5b041',
      desc: 'High-pressure thermal-vent accumulator powering the eastern lift gantry.',
      meta: ['16.1 MPa', 'Reinforced', 'Valve: Open'],
    },
  ];

  const pipeConnections = [
    { from: 'tank-alpha', to: 'tank-beta' },
    { from: 'tank-beta', to: 'tank-gamma' },
    { from: 'tank-alpha', to: 'tank-gamma' },
  ];

  const platforms = [
    {
      id: 'plat-west',
      name: 'CHRONOMETER DOCK',
      x: -410,
      y: 120,
      w: 150,
      h: 28,
      bobPhase: 0,
      gearSpeed: 0.9,
      docked: false,
      desc: 'Gyro-stabilized brass landing stage with dual-gear winch and depth-lamp.',
      meta: ['Load: 4.2t', 'Gyro: Locked', 'Bonus: +150'],
    },
    {
      id: 'plat-center',
      name: 'ASTROLOBE OBSERVATORY',
      x: 10,
      y: -60,
      w: 180,
      h: 32,
      bobPhase: 1.8,
      gearSpeed: -0.7,
      docked: false,
      desc: 'Central cartographer platform housing the rotating brass astrolabe and chart table.',
      meta: ['Load: 6.8t', 'Astrolabe: Active', 'Bonus: +150'],
    },
    {
      id: 'plat-east',
      name: 'GANTRY LIFT MK-III',
      x: 390,
      y: 110,
      w: 145,
      h: 28,
      bobPhase: 3.4,
      gearSpeed: 1.2,
      docked: false,
      desc: 'Pneumatic cargo platform driven by high-pressure steam-air from Tank Gamma.',
      meta: ['Load: 5.0t', 'Piston: Nominal', 'Bonus: +150'],
    },
  ];

  const waypoints = [
    { id: 'wp-1', name: 'WP-01: RIFT ENTRY', x: -520, y: -40, collected: false, desc: 'Northern descent beacon.', meta: ['Bearing: 114°', 'Depth: 1,180m'] },
    { id: 'wp-2', name: 'WP-02: CHART NEXUS', x: -240, y: -110, collected: false, desc: 'Primary cartographic triangulation node.', meta: ['Bearing: 082°', 'Depth: 1,290m'] },
    { id: 'wp-3', name: 'WP-03: OBSERVATORY', x: 10, y: -95, collected: false, desc: 'Central hub above Astrolabe Observatory.', meta: ['Bearing: 090°', 'Depth: 1,350m'] },
    { id: 'wp-4', name: 'WP-04: BASALT GATE', x: 250, y: -120, collected: false, desc: 'Eastern current-riding waypoint.', meta: ['Bearing: 068°', 'Depth: 1,310m'] },
    { id: 'wp-5', name: 'WP-05: ABYSSAL DROP', x: 480, y: -20, collected: false, desc: 'Deep trench expedition departure point.', meta: ['Bearing: 135°', 'Depth: 1,540m'] },
  ];

  const navRoutes = [['wp-1', 'wp-2', 'wp-3', 'wp-4', 'wp-5']];

  // Mechanical Manometer Stations in the Sea World
  const manometerStations = [
    { id: 'st-west', name: 'MANOMETER STATION W-1', x: -330, y: 80, calibrated: false },
    { id: 'st-mid', name: 'MANOMETER STATION C-2', x: 10, y: -15, calibrated: false },
    { id: 'st-east', name: 'MANOMETER STATION E-3', x: 340, y: 70, calibrated: false },
  ];

  // Moving Environmental Obstacles & Blocked Navigation Barriers
  const obstacles = [
    { x: -380, y: -40, baseY: -40, amp: 70, speed: 1.4, r: 18, hitCooldown: 0 },
    { x: -110, y: -80, baseY: -80, amp: 85, speed: 1.8, r: 20, hitCooldown: 0 },
    { x: 140, y: -40, baseY: -40, amp: 75, speed: 1.5, r: 18, hitCooldown: 0 },
    { x: 370, y: -60, baseY: -60, amp: 65, speed: 1.7, r: 19, hitCooldown: 0 },
  ];

  const barriers = [
    { x: -140, y: 30, w: 26, h: 110 },
    { x: 150, y: 20, w: 26, h: 115 },
  ];

  // Shifting Declination Storms
  const storms = [
    { x: -200, y: -90, baseX: -200, baseY: -90, r: 85, phase: 0 },
    { x: 220, y: -60, baseX: 220, baseY: -60, r: 95, phase: 2.4 },
  ];

  // --- INTERACTION ---
  function screenToWorld(sx, sy) {
    return {
      x: (sx - width / 2) / camera.zoom + camera.x,
      y: (sy - height / 2) / camera.zoom + camera.y,
    };
  }

  canvas.addEventListener('mousedown', (e) => {
    camera.isDragging = true;
    camera.followPlayer = false;
    camera.dragStartX = e.clientX;
    camera.dragStartY = e.clientY;
    camera.camStartX = camera.x;
    camera.camStartY = camera.y;
  });

  window.addEventListener('mousemove', (e) => {
    if (!camera.isDragging) return;
    const dx = (e.clientX - camera.dragStartX) / camera.zoom;
    const dy = (e.clientY - camera.dragStartY) / camera.zoom;
    camera.x = camera.camStartX - dx;
    camera.y = camera.camStartY - dy;
  });

  window.addEventListener('mouseup', (e) => {
    const moved = Math.hypot(e.clientX - camera.dragStartX, e.clientY - camera.dragStartY);
    if (camera.isDragging && moved < 5) {
      handleWorldClick(e.clientX, e.clientY);
    }
    camera.isDragging = false;
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      camera.targetZoom = Math.min(2.4, Math.max(0.45, camera.targetZoom * factor));
    },
    { passive: false }
  );

  document.getElementById('btnResetView').addEventListener('click', () => {
    camera.followPlayer = true;
    camera.targetZoom = 1;
  });

  document.getElementById('btnPulsePressure').addEventListener('click', () => {
    if (game.reserve >= 10 && !game.over) {
      pressureBoost = 1.0;
      game.reserve = Math.max(0, game.reserve - 8);
    }
  });

  function startLevel(lvl) {
    game.level = lvl;
    game.score = 0;
    game.timeLeft = lvl === 1 ? 120 : 90;
    game.waypointsCollected = 0;
    game.hull = 100;
    game.reserve = 85;
    game.combo = 0;
    game.over = false;
    game.tutorialStep = 1;
    player.x = -520;
    player.y = 40;
    player.vx = 0;
    player.vy = 0;
    waypoints.forEach((w) => (w.collected = false));
    platforms.forEach((p) => (p.docked = false));
    manometerStations.forEach((s) => (s.calibrated = false));
    pressureTanks.forEach((t) => (t.tapped = false));
    timerValueEl.classList.remove('warning');
    scoreValueEl.textContent = '0000';
    waypointValueEl.textContent = `0 / ${game.totalWaypoints}`;

    endgameOverlayEl.classList.add('hidden');
    manometer.manualOffset = 0;
    manometer.leftValve = 15;
    manometer.rightValve = -10;
    valveLeftEl.value = 15;
    valveRightEl.value = -10;
    manometer.cleanPassAwarded = false;
    manometer.cleanHoldTimer = 0;
    floatingTexts.length = 0;
    sonarRings.length = 0;

    if (lvl === 2) {
      if (!pressureTanks.find((t) => t.id === 'tank-delta')) {
        pressureTanks.push({
          id: 'tank-delta',
          name: 'TANK DELTA-04 (CROSS-LINK)',
          x: 20,
          y: -175,
          r: 34,
          h: 84,
          pressure: 17.2,
          fluidColor: '#ff9f43',
          desc: 'Upper cross-linked accumulator creating dual pressure targets.',
          meta: ['17.2 MPa', 'Cross-Link', 'Level 2'],
        });
        pipeConnections.push({ from: 'tank-alpha', to: 'tank-delta' }, { from: 'tank-delta', to: 'tank-gamma' });
        barriers.push({ x: -20, y: -110, w: 90, h: 20 }, { x: 240, y: -40, w: 22, h: 95 });
      }
      inspectorTitleEl.textContent = 'LEVEL 2 // DUAL PRESSURE';
      inspectorDescEl.textContent = 'Tighter 90s timer, split navigation lanes, and 4 cross-linked tanks. Keep pressure balanced!';
    } else {
      inspectorTitleEl.textContent = 'LEVEL 1 // CALM SEAS';
      inspectorDescEl.textContent = 'Use WASD / Arrow Keys to pilot. Collect waypoints, calibrate stations (E/Space), and equalize the U-Tube.';
    }
  }

  document.getElementById('btnLevel1').addEventListener('click', () => startLevel(1));
  document.getElementById('btnLevel2').addEventListener('click', () => startLevel(2));
  document.getElementById('btnInstantRestart').addEventListener('click', () => startLevel(game.level));

  function handleWorldClick(sx, sy) {
    const pt = screenToWorld(sx, sy);
    let found = null;

    if (layers.tanks) {
      for (const t of pressureTanks) {
        if (Math.abs(pt.x - t.x) <= t.r + 8 && Math.abs(pt.y - t.y) <= t.h / 2 + 10) {
          found = t;
          break;
        }
      }
    }
    if (!found && layers.platforms) {
      for (const p of platforms) {
        const py = p.y + Math.sin(time * 1.4 + p.bobPhase) * 6;
        if (Math.abs(pt.x - p.x) <= p.w / 2 + 8 && Math.abs(pt.y - py) <= p.h / 2 + 24) {
          found = p;
          break;
        }
      }
    }
    if (!found && layers.paths) {
      for (const w of waypoints) {
        if (Math.hypot(pt.x - w.x, pt.y - w.y) <= 18) {
          found = w;
          break;
        }
      }
    }
    if (!found && layers.charts) {
      for (const c of seaCharts) {
        if (Math.abs(pt.x - c.x) <= c.w / 2 && Math.abs(pt.y - c.y) <= c.h / 2) {
          found = c;
          break;
        }
      }
    }

    selectedEntity = found;
    if (found) {
      inspectorTitleEl.textContent = found.name;
      inspectorDescEl.textContent = found.desc;
      inspectorMetaEl.innerHTML = found.meta.map((m) => `<span class="meta-tag">${m}</span>`).join('');
    }
  }

  function addScore(pts, label, wx = player.x, wy = player.y - 24) {
    game.score += pts;
    scoreValueEl.textContent = String(game.score).padStart(4, '0');
    inspectorTitleEl.textContent = `+${pts} PTS // ${label}`;
    floatingTexts.push({ x: wx, y: wy, text: `+${pts} ${label}`, alpha: 1, color: '#d4a853' });
  }

  // --- PLAYER UPDATE ---
  function updatePlayer(dt) {
    if (game.over) return;

    if (keys['q']) manometer.manualOffset -= 2.2 * dt;
    if (keys['c']) manometer.manualOffset += 2.2 * dt;

    let ax = 0;
    let ay = 0;
    if (keys['w'] || keys['arrowup'] || padDirs.up) ay -= 1;
    if (keys['s'] || keys['arrowdown'] || padDirs.down) ay += 1;
    if (keys['a'] || keys['arrowleft'] || padDirs.left) ax -= 1;
    if (keys['d'] || keys['arrowright'] || padDirs.right) ax += 1;

    if (ax !== 0 || ay !== 0) {
      const len = Math.hypot(ax, ay);
      ax /= len;
      ay /= len;
      const boostMult = 1 + pressureBoost * 0.65;
      player.vx += ax * player.speed * boostMult * dt * 4;
      player.vy += ay * player.speed * boostMult * dt * 4;
      if (ax !== 0) player.facing = ax > 0 ? 1 : -1;
      camera.followPlayer = true;
    }

    // Declination Storm Drift & Magnetic Interference
    let inStorm = false;
    for (const st of storms) {
      st.x = st.baseX + Math.cos(time * 0.35 + st.phase) * 140;
      st.y = st.baseY + Math.sin(time * 0.45 + st.phase) * 75;
      if (Math.hypot(player.x - st.x, player.y - st.y) < st.r) {
        inStorm = true;
      }
    }
    if (inStorm) {
      player.vx *= 0.94;
      player.vy *= 0.94;
      manometer.manualOffset += Math.sin(time * 14) * 0.8 * dt;
    }

    player.vx *= 0.92;
    player.vy *= 0.92;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Keep within ocean bounds
    player.x = Math.max(-950, Math.min(950, player.x));
    player.y = Math.max(-650, Math.min(650, player.y));

    // Solid Collision Helper (Player vs Mechanical Objects & Barriers)
    function resolveBoxCollision(bx, by, bw, bh) {
      const halfW = bw / 2 + player.radius;
      const halfH = bh / 2 + player.radius;
      const dx = player.x - bx;
      const dy = player.y - by;
      if (Math.abs(dx) < halfW && Math.abs(dy) < halfH) {
        const overlapX = halfW - Math.abs(dx);
        const overlapY = halfH - Math.abs(dy);
        if (overlapX < overlapY) {
          player.x += dx > 0 ? overlapX : -overlapX;
          player.vx *= -0.35;
        } else {
          player.y += dy > 0 ? overlapY : -overlapY;
          player.vy *= -0.35;
        }
        return true;
      }
      return false;
    }

    // Blocked Navigation Barriers
    for (const b of barriers) {
      resolveBoxCollision(b.x, b.y, b.w, b.h);
    }

    // Solid Pressure Tank Collisions
    for (const t of pressureTanks) {
      resolveBoxCollision(t.x, t.y, t.r * 2, t.h);
    }

    // Moving Obstacles Collision (calmer speed in Level 1)
    const levelSpeedScale = game.level === 1 ? 0.55 : 1.0;
    for (const ob of obstacles) {
      ob.y = ob.baseY + Math.sin(time * ob.speed * levelSpeedScale + ob.x) * ob.amp;
      if (ob.hitCooldown > 0) ob.hitCooldown -= dt;
      const dist = Math.hypot(player.x - ob.x, player.y - ob.y);
      if (dist < ob.r + player.radius && ob.hitCooldown <= 0) {
        ob.hitCooldown = 1.2;
        game.hull = Math.max(0, game.hull - 10);
        const nx = (player.x - ob.x) / (dist || 1);
        const ny = (player.y - ob.y) / (dist || 1);
        player.vx = nx * 240;
        player.vy = ny * 240;
        inspectorTitleEl.textContent = '⚠ HULL IMPACT (-10%)';
        if (game.hull <= 0) {
          game.over = true;
          inspectorTitleEl.textContent = 'HULL BREACHED';
          inspectorDescEl.innerHTML = `Your bathysphere sustained critical damage. Final Score: <strong>${game.score}</strong>. <button onclick="location.reload()" class="brass-btn" style="margin-left:8px;">Retry Dive</button>`;
        }
      }
    }

    if (camera.followPlayer) {
      camera.x += (player.x - camera.x) * 0.08;
      camera.y += (player.y - camera.y) * 0.08;
    }

    // Check Waypoint Collection
    for (const w of waypoints) {
      if (!w.collected && Math.hypot(player.x - w.x, player.y - w.y) < 32) {
        w.collected = true;
        game.waypointsCollected += 1;
        waypointValueEl.textContent = `${game.waypointsCollected} / ${game.totalWaypoints}`;
        addScore(250, w.name);
        sonarRings.push({ x: w.x, y: w.y, r: 10, alpha: 1 });
      }
    }

    // Tank-to-Tank Pressure Equalization & Player Valve Coupling
    pressureTanks[0].pressure += manometer.leftValve * 0.04 * dt;
    pressureTanks[2].pressure += manometer.rightValve * 0.04 * dt;

    for (const conn of pipeConnections) {
      const a = pressureTanks.find((t) => t.id === conn.from);
      const b = pressureTanks.find((t) => t.id === conn.to);
      if (a && b) {
        const diff = (a.pressure - b.pressure) * 0.45 * dt;
        a.pressure -= diff;
        b.pressure += diff;
      }
    }

    for (const t of pressureTanks) {
      t.pressure = Math.max(4, Math.min(20, t.pressure + Math.sin(time * 0.8 + t.x) * 0.15 * dt));
      if (!t.tapped && Math.hypot(player.x - t.x, player.y - t.y) < 62) {
        t.tapped = true;
        game.reserve = Math.min(100, game.reserve + 20);
        t.pressure = Math.max(6, t.pressure - 2.5);
        addScore(100, `TAPPED: ${t.name.split(' ')[1]}`);
        sonarRings.push({ x: t.x, y: t.y, r: 12, alpha: 1 });
      }
    }

    // Check Platform Docking
    for (const p of platforms) {
      const py = p.y + Math.sin(time * 1.4 + p.bobPhase) * 6;
      if (!p.docked && Math.abs(player.x - p.x) < p.w / 2 && Math.abs(player.y - py) < 36) {
        p.docked = true;
        game.reserve = Math.min(100, game.reserve + 15);
        addScore(150, `DOCKED: ${p.name}`);
      }
    }
  }

  // --- DRAWING HELPERS ---
  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#061a30');
    grad.addColorStop(0.45, '#041122');
    grad.addColorStop(1, '#020710');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    for (let i = 0; i < 5; i++) {
      const rayX = width * (0.15 + i * 0.18) + Math.sin(time * 0.25 + i) * 35;
      const rayGrad = ctx.createLinearGradient(rayX, 0, rayX + 90, height * 0.85);
      rayGrad.addColorStop(0, 'rgba(77, 238, 234, 0.065)');
      rayGrad.addColorStop(1, 'rgba(77, 238, 234, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rayX - 40, 0);
      ctx.lineTo(rayX + 60, 0);
      ctx.lineTo(rayX + 220, height * 0.9);
      ctx.lineTo(rayX - 10, height * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSilhouettes() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 14, 28, 0.72)';
    for (const s of silhouettes) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.scale, s.scale);
      if (s.type === 'arch') {
        ctx.beginPath();
        ctx.moveTo(-90, 120);
        ctx.lineTo(-70, -40);
        ctx.quadraticCurveTo(0, -110, 70, -40);
        ctx.lineTo(90, 120);
        ctx.lineTo(45, 120);
        ctx.lineTo(35, -20);
        ctx.quadraticCurveTo(0, -60, -35, -20);
        ctx.lineTo(-45, 120);
        ctx.closePath();
        ctx.fill();
      } else if (s.type === 'ribs') {
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.ellipse(i * 34, 0, 12, 75 - Math.abs(i) * 12, 0.15 * i, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (s.type === 'spire') {
        ctx.beginPath();
        ctx.moveTo(-40, 130);
        ctx.lineTo(-10, -90);
        ctx.lineTo(0, -120);
        ctx.lineTo(14, -85);
        ctx.lineTo(45, 130);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawParticles(dt) {
    ctx.save();
    for (const p of particles) {
      p.y += p.speedY * dt;
      p.x += Math.sin(time * 0.8 + p.drift) * 8 * dt;
      if (p.y < -900) p.y = 900;
      ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(time * 2 + p.drift));
      ctx.fillStyle = p.hue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawChartGrid() {
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.08)';
    ctx.lineWidth = 1;
    for (let x = -1200; x <= 1200; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, -900);
      ctx.lineTo(x, 900);
      ctx.stroke();
    }
    for (let y = -900; y <= 900; y += 120) {
      ctx.beginPath();
      ctx.moveTo(-1200, y);
      ctx.lineTo(1200, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSeaCharts() {
    for (const c of seaCharts) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      const isSel = selectedEntity === c;
      ctx.fillStyle = 'rgba(18, 34, 54, 0.85)';
      ctx.strokeStyle = isSel ? '#4deeea' : 'rgba(212, 168, 83, 0.65)';
      ctx.lineWidth = isSel ? 2.5 : 1.5;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);

      ctx.strokeStyle = 'rgba(77, 238, 234, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-c.w / 2 + 20, 10);
      ctx.bezierCurveTo(-40, -35, 30, 45, c.w / 2 - 20, -10);
      ctx.stroke();

      ctx.fillStyle = '#d4a853';
      ctx.font = 'bold 10px Segoe UI, sans-serif';
      ctx.fillText(c.name, -c.w / 2 + 10, -c.h / 2 + 15);
      ctx.restore();
    }
  }

  function drawPipes() {
    const tankMap = Object.fromEntries(pressureTanks.map((t) => [t.id, t]));
    for (const conn of pipeConnections) {
      const a = tankMap[conn.from];
      const b = tankMap[conn.to];
      if (!a || !b) continue;
      const midX = (a.x + b.x) / 2;
      const midY = Math.max(a.y, b.y) + 55;

      ctx.save();
      ctx.strokeStyle = '#7c4527';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 15);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y + 15);
      ctx.stroke();

      ctx.strokeStyle = '#d97b48';
      ctx.lineWidth = 4;
      ctx.stroke();

      const speed = 0.35 + pressureBoost * 0.9;
      for (let i = 0; i < 3; i++) {
        const t = (time * speed + i / 3) % 1;
        const px = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * midX + t * t * b.x;
        const py = (1 - t) * (1 - t) * (a.y + 15) + 2 * (1 - t) * t * midY + t * t * (b.y + 15);
        ctx.fillStyle = '#4deeea';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawPressureTanks() {
    for (const t of pressureTanks) {
      ctx.save();
      ctx.translate(t.x, t.y);
      const isSel = selectedEntity === t;
      const grad = ctx.createLinearGradient(-t.r, 0, t.r, 0);
      grad.addColorStop(0, '#5a3a22');
      grad.addColorStop(0.5, '#b87642');
      grad.addColorStop(1, '#4a2e1a');

      ctx.fillStyle = grad;
      ctx.strokeStyle = isSel ? '#4deeea' : '#d4a853';
      ctx.lineWidth = isSel ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(-t.r, -t.h / 2, t.r * 2, t.h, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(4, 15, 28, 0.85)';
      ctx.fillRect(-10, -t.h / 2 + 16, 20, t.h - 32);

      const level = Math.max(0.1, Math.min(0.95, t.pressure / 20));
      const fluidH = (t.h - 36) * level;
      ctx.fillStyle = t.pressure > 17 ? '#ff6b6b' : t.fluidColor;
      ctx.globalAlpha = 0.82;
      ctx.fillRect(-8, t.h / 2 - 18 - fluidH, 16, fluidH);
      ctx.globalAlpha = 1;

      // Individual Pressure Indicator Dial & Readout
      ctx.fillStyle = '#122236';
      ctx.strokeStyle = t.tapped ? '#56f0b8' : '#d4a853';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -t.h / 2 - 12, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const needleAngle = -Math.PI * 0.75 + (t.pressure / 20) * Math.PI * 1.5;
      ctx.strokeStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.moveTo(0, -t.h / 2 - 12);
      ctx.lineTo(Math.cos(needleAngle) * 8, -t.h / 2 - 12 + Math.sin(needleAngle) * 8);
      ctx.stroke();

      ctx.fillStyle = '#e8e2d0';
      ctx.font = 'bold 9px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${t.pressure.toFixed(1)} MPa`, 0, t.h / 2 + 14);
      ctx.restore();
    }
  }

  function drawGear(x, y, radius, teeth, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#8c6b32';
    ctx.strokeStyle = '#d4a853';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? radius : radius - 4;
      const a = (i * Math.PI) / teeth;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPlatforms() {
    platforms.forEach((p, idx) => {
      const linkedTank = pressureTanks[idx] || pressureTanks[0];
      const pressureFactor = linkedTank.pressure / 14;
      const bobY = p.y + Math.sin(time * (1.2 * pressureFactor) + p.bobPhase) * (4 + pressureFactor * 3);
      const isSel = selectedEntity === p;
      ctx.save();
      ctx.translate(p.x, bobY);
      drawGear(-p.w / 2 + 24, p.h / 2 + 6, 15, 8, time * p.gearSpeed * pressureFactor);
      drawGear(p.w / 2 - 24, p.h / 2 + 6, 15, 8, -time * p.gearSpeed * pressureFactor);

      ctx.fillStyle = p.docked ? '#1a3b42' : '#1b2d42';
      ctx.strokeStyle = isSel || p.docked ? '#4deeea' : '#d4a853';
      ctx.lineWidth = isSel ? 2.5 : 1.8;
      ctx.beginPath();
      ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e8e2d0';
      ctx.font = 'bold 10px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.name, 0, -p.h / 2 - 8);
      ctx.restore();
    });
  }

  function drawNavigationPaths() {
    const wpMap = Object.fromEntries(waypoints.map((w) => [w.id, w]));
    ctx.save();
    for (const route of navRoutes) {
      ctx.strokeStyle = 'rgba(77, 238, 234, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -time * 24;
      ctx.beginPath();
      route.forEach((id, idx) => {
        const w = wpMap[id];
        if (!w) return;
        if (idx === 0) ctx.moveTo(w.x, w.y);
        else ctx.lineTo(w.x, w.y);
      });
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (const w of waypoints) {
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.strokeStyle = w.collected ? '#56f0b8' : '#d4a853';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + Math.sin(time * 2.5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = w.collected ? '#56f0b8' : '#4deeea';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8fa6be';
      ctx.font = '9px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(w.name.split(':')[0], 0, -16);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawManometerStations() {
    for (const st of manometerStations) {
      const near = Math.hypot(player.x - st.x, player.y - st.y) < 55;
      ctx.save();
      ctx.translate(st.x, st.y);

      ctx.fillStyle = st.calibrated ? '#163d3b' : '#1b263b';
      ctx.strokeStyle = st.calibrated ? '#56f0b8' : near ? '#4deeea' : '#d4a853';
      ctx.lineWidth = near ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mini needle inside station
      ctx.strokeStyle = '#d4a853';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(time * 2) * 8, Math.sin(time * 2) * 8);
      ctx.stroke();

      if (near && !st.calibrated) {
        ctx.fillStyle = '#4deeea';
        ctx.font = 'bold 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('[E / SPACE] CALIBRATE', 0, -22);
      }
      ctx.restore();
    }
  }

  function drawStorms() {
    for (const st of storms) {
      ctx.save();
      ctx.translate(st.x, st.y);
      const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, st.r);
      grad.addColorStop(0, 'rgba(138, 79, 255, 0.28)');
      grad.addColorStop(1, 'rgba(77, 238, 234, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, st.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(162, 120, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 10]);
      ctx.rotate(time * 0.8);
      ctx.beginPath();
      ctx.arc(0, 0, st.r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawObstacles() {
    // Blocked Navigation Barriers (Sunken Basalt Gates)
    for (const b of barriers) {
      ctx.save();
      ctx.fillStyle = '#152233';
      ctx.strokeStyle = '#d97b48';
      ctx.lineWidth = 2;
      ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
      ctx.strokeRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
      ctx.restore();
    }

    // Moving Bioluminescent Mines / Jellyfish
    for (const ob of obstacles) {
      ctx.save();
      ctx.translate(ob.x, ob.y);
      ctx.fillStyle = 'rgba(255, 107, 107, 0.25)';
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, ob.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.scale(player.facing, 1);

    // Headlight cone
    const coneGrad = ctx.createLinearGradient(14, 0, 130, 0);
    coneGrad.addColorStop(0, 'rgba(77, 238, 234, 0.35)');
    coneGrad.addColorStop(1, 'rgba(77, 238, 234, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.lineTo(130, -34);
    ctx.lineTo(130, 34);
    ctx.lineTo(14, 4);
    ctx.closePath();
    ctx.fill();

    // Brass Bathysphere Hull
    ctx.fillStyle = '#c4933f';
    ctx.strokeStyle = '#ffe49e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Viewport glass
    ctx.fillStyle = '#4deeea';
    ctx.beginPath();
    ctx.arc(6, -1, 6, 0, Math.PI * 2);
    ctx.fill();

    // Propeller
    ctx.strokeStyle = '#d97b48';
    ctx.lineWidth = 3;
    const propH = Math.sin(time * 22) * 8;
    ctx.beginPath();
    ctx.moveTo(-20, -propH);
    ctx.lineTo(-20, propH);
    ctx.stroke();

    ctx.restore();
  }

  function drawSonar(dt) {
    for (let i = sonarRings.length - 1; i >= 0; i--) {
      const s = sonarRings[i];
      s.r += 220 * dt;
      s.alpha -= 0.75 * dt;
      if (s.alpha <= 0) {
        sonarRings.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = `rgba(77, 238, 234, ${s.alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawManometer(dt) {
    const w = manometerCanvas.width;
    const h = manometerCanvas.height;
    mCtx.clearRect(0, 0, w, h);

    // Target fluid differential from valves + depth/boost + manual azimuth adjustment
    const targetDiff =
      (manometer.leftValve - manometer.rightValve) * 0.35 +
      pressureBoost * 14 +
      Math.sin(manometer.manualOffset) * 18;
    manometer.fluidDiff += (targetDiff - manometer.fluidDiff) * Math.min(1, dt * 6);

    const osc = Math.sin(time * 3.2) * 1.5;
    const diff = manometer.fluidDiff + osc;

    // 1. Mechanical U-Tube (Left side of manometerCanvas)
    const lx = 34;
    const rx = 82;
    const topY = 18;
    const botY = 92;

    // Glass tube outline
    mCtx.strokeStyle = 'rgba(212, 168, 83, 0.7)';
    mCtx.lineWidth = 12;
    mCtx.lineCap = 'round';
    mCtx.lineJoin = 'round';
    mCtx.beginPath();
    mCtx.moveTo(lx, topY);
    mCtx.lineTo(lx, botY);
    mCtx.arc((lx + rx) / 2, botY, (rx - lx) / 2, Math.PI, 0, true);
    mCtx.lineTo(rx, topY);
    mCtx.stroke();

    // Inner dark glass
    mCtx.strokeStyle = '#061224';
    mCtx.lineWidth = 8;
    mCtx.stroke();

    // Pressurized Fluid inside U-Tube & Clean Pass Detection
    const deltaPNum = diff * 0.85;
    const isBalanced = Math.abs(deltaPNum) < 1.5;
    const isCleanPrecision = Math.abs(deltaPNum) < 0.8;

    if (isBalanced && !game.over) {
      manometer.balanceTimer += dt;
      if (manometer.balanceTimer >= 1.0) {
        manometer.balanceTimer = 0;
        game.reserve = Math.min(100, game.reserve + 3);
        addScore(25, 'U-TUBE BALANCED');
      }
    } else {
      manometer.balanceTimer = 0;
    }

    if (isCleanPrecision && !game.over) {
      manometer.cleanHoldTimer += dt;
      if (manometer.cleanHoldTimer >= 1.5 && !manometer.cleanPassAwarded) {
        manometer.cleanPassAwarded = true;
        game.combo += 1;
        const timeBonusSec = Math.min(30, game.combo * 10);
        game.timeLeft += timeBonusSec;
        const comboPts = 300 * game.combo;
        addScore(comboPts, `★ CLEAN PASS x${game.combo} (+${timeBonusSec}s)`);
        sonarRings.push({ x: player.x, y: player.y, r: 18, alpha: 1 });
      }
    } else {
      manometer.cleanHoldTimer = 0;
      if (Math.abs(deltaPNum) > 2.5) {
        manometer.cleanPassAwarded = false;
      }
    }

    const baseLevel = 58;
    const leftLevel = Math.max(topY + 6, Math.min(botY - 4, baseLevel - diff * 0.5));
    const rightLevel = Math.max(topY + 6, Math.min(botY - 4, baseLevel + diff * 0.5));

    mCtx.strokeStyle = isBalanced ? '#56f0b8' : '#4deeea';
    mCtx.lineWidth = 6;
    mCtx.beginPath();
    mCtx.moveTo(lx, leftLevel);
    mCtx.lineTo(lx, botY);
    mCtx.arc((lx + rx) / 2, botY, (rx - lx) / 2, Math.PI, 0, true);
    mCtx.lineTo(rx, rightLevel);
    mCtx.stroke();

    // Measurement ticks between tubes
    mCtx.strokeStyle = 'rgba(212, 168, 83, 0.5)';
    mCtx.lineWidth = 1;
    for (let ty = topY + 8; ty <= botY - 8; ty += 10) {
      mCtx.beginPath();
      mCtx.moveTo(54, ty);
      mCtx.lineTo(62, ty);
      mCtx.stroke();
    }

    // 2. Rotating Azimuth Needle Dial (Right side of manometerCanvas)
    const cx = 156;
    const cy = 60;
    const dialR = 40;

    mCtx.fillStyle = '#0a192f';
    mCtx.strokeStyle = '#d4a853';
    mCtx.lineWidth = 2;
    mCtx.beginPath();
    mCtx.arc(cx, cy, dialR, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.stroke();

    // Dial degree ticks
    for (let a = 0; a < 12; a++) {
      const ang = (a * Math.PI) / 6;
      mCtx.strokeStyle = a % 3 === 0 ? '#d4a853' : 'rgba(212, 168, 83, 0.35)';
      mCtx.lineWidth = a % 3 === 0 ? 1.5 : 1;
      mCtx.beginPath();
      mCtx.moveTo(cx + Math.cos(ang) * (dialR - 6), cy + Math.sin(ang) * (dialR - 6));
      mCtx.lineTo(cx + Math.cos(ang) * (dialR - 1), cy + Math.sin(ang) * (dialR - 1));
      mCtx.stroke();
    }

    // Rotating Azimuth Needle (Gold)
    const targetAz = manometer.manualOffset + diff * 0.025 + Math.atan2(player.vy, player.vx || 1) * 0.15;
    manometer.azimuthAngle += (targetAz - manometer.azimuthAngle) * Math.min(1, dt * 8);

    mCtx.save();
    mCtx.translate(cx, cy);
    mCtx.rotate(manometer.azimuthAngle - Math.PI / 2);
    mCtx.fillStyle = '#d4a853';
    mCtx.beginPath();
    mCtx.moveTo(0, -dialR + 8);
    mCtx.lineTo(4, 0);
    mCtx.lineTo(0, 10);
    mCtx.lineTo(-4, 0);
    mCtx.closePath();
    mCtx.fill();
    mCtx.restore();

    // Secondary Pressure Indicator Needle (Cyan)
    mCtx.save();
    mCtx.translate(cx, cy);
    mCtx.rotate(diff * 0.03 - Math.PI / 2);
    mCtx.strokeStyle = '#4deeea';
    mCtx.lineWidth = 1.5;
    mCtx.beginPath();
    mCtx.moveTo(0, 0);
    mCtx.lineTo(0, -dialR + 12);
    mCtx.stroke();
    mCtx.restore();

    // Center Brass Pin
    mCtx.fillStyle = '#d97b48';
    mCtx.beginPath();
    mCtx.arc(cx, cy, 4, 0, Math.PI * 2);
    mCtx.fill();

    // Update Readout & Blowout Warning
    const deltaP = deltaPNum.toFixed(1);
    const azDeg = (((Math.round((manometer.azimuthAngle * 180) / Math.PI) % 360) + 360) % 360);
    const anyTankDanger = pressureTanks.some((t) => t.pressure > 17.5);
    const isDanger = Math.abs(deltaPNum) > 12 || anyTankDanger;

    manometerReadoutEl.classList.toggle('danger', isDanger);
    if (isDanger) {
      game.combo = 0;
      manometerReadoutEl.textContent = `⚠ BLOWOUT RISK | ΔP: ${deltaP >= 0 ? '+' : ''}${deltaP} kPa`;
    } else {
      manometerReadoutEl.textContent = `${isBalanced ? '✓ BALANCED | ' : ''}ΔP: ${deltaP >= 0 ? '+' : ''}${deltaP} kPa | AZ: ${String(azDeg).padStart(3, '0')}°`;
    }
  }

  function drawFloatingTexts(dt) {
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 32 * dt;
      ft.alpha -= 0.75 * dt;
      if (ft.alpha <= 0) {
        floatingTexts.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  // --- MAIN LOOP ---
  let lastTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    time += dt;

    if (pressureBoost > 0) pressureBoost = Math.max(0, pressureBoost - dt * 0.45);

    // Countdown Timer & Win/Loss Challenge
    if (!game.over) {
      game.timeLeft = Math.max(0, game.timeLeft - dt);
      const mins = Math.floor(game.timeLeft / 60);
      const secs = Math.floor(game.timeLeft % 60);
      timerValueEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      if (game.timeLeft <= 20) timerValueEl.classList.add('warning');

      const allStationsDone = manometerStations.every((s) => s.calibrated);
      const isBalanced = Math.abs(manometer.fluidDiff * 0.85) < 1.5;

      if (allStationsDone && isBalanced) {
        const timeBonus = Math.round(game.timeLeft * 15);
        game.score += timeBonus;
        scoreValueEl.textContent = String(game.score).padStart(4, '0');
        showEndgame(true, 'EXPEDITION VICTORY', 'All manometer stations calibrated & U-tube equalized!', timeBonus);
      } else if (game.timeLeft <= 0) {
        showEndgame(false, 'EXPEDITION FAILED', 'Time expired before pressure equalization was completed.', 0);
      }
    }

    // Level 1 Guided Progression Hints
    if (game.level === 1 && !game.over) {
      if (game.tutorialStep === 1 && game.waypointsCollected >= 1) {
        game.tutorialStep = 2;
        inspectorTitleEl.textContent = 'LEVEL 1 // STEP 2: CALIBRATE';
        inspectorDescEl.innerHTML = 'Great! Now pilot to <strong>Station W-1</strong> and press <strong>E</strong> or <strong>Space</strong> to calibrate.';
      } else if (game.tutorialStep === 2 && manometerStations.some((s) => s.calibrated)) {
        game.tutorialStep = 3;
        inspectorTitleEl.textContent = 'LEVEL 1 // STEP 3: EQUALIZE';
        inspectorDescEl.innerHTML = 'Now balance the U-Tube using <strong>Q / C</strong> (or drag the dial) until <strong>✓ BALANCED</strong> appears!';
      } else if (game.tutorialStep === 3 && manometer.cleanPassAwarded) {
        game.tutorialStep = 4;
        inspectorTitleEl.textContent = 'LEVEL 1 COMPLETE!';
        inspectorDescEl.innerHTML = 'You mastered the basics! Collect remaining waypoints &amp; stations before time runs out.';
      }
    }

    updatePlayer(dt);
    camera.zoom += (camera.targetZoom - camera.zoom) * 0.14;

    // Update HUD telemetry
    const depth = Math.round(1420 + player.y * 0.8);
    const pressure = (depth / 100 + pressureBoost * 2.4).toFixed(1);
    depthValueEl.textContent = `${depth.toLocaleString()} m`;
    hullValueEl.textContent = `${game.hull}%`;
    pressureValueEl.textContent = `${pressure} MPa`;
    reserveValueEl.textContent = `${Math.round(game.reserve)}%`;
    hullPressureBarEl.style.width = `${Math.min(100, (parseFloat(pressure) / 25) * 100)}%`;
    reserveBarEl.style.width = `${game.reserve}%`;
    zoomValueEl.textContent = `${Math.round(camera.zoom * 100)}%`;
    comboValueEl.textContent = `x${game.combo}`;
    levelValueEl.textContent = String(game.level).padStart(2, '0');

    drawBackground();

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    drawSilhouettes();
    drawParticles(dt);

    if (layers.charts) {
      drawChartGrid();
      drawSeaCharts();
    }
    if (layers.tanks) {
      drawPipes();
      drawPressureTanks();
    }
    if (layers.platforms) {
      drawPlatforms();
    }
    if (layers.paths) {
      drawNavigationPaths();
    }

    drawManometerStations();
    drawStorms();
    drawObstacles();
    drawPlayer();
    drawSonar(dt);
    drawFloatingTexts(dt);

    ctx.restore();
    drawManometer(dt);

    // Red vignette pulse on blowout warning
    const anyDanger = pressureTanks.some((t) => t.pressure > 17.5) || Math.abs(manometer.fluidDiff * 0.85) > 12;
    if (anyDanger) {
      const warnAlpha = 0.12 + 0.1 * Math.sin(time * 8);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 80, 80, ${warnAlpha})`;
      ctx.lineWidth = 24;
      ctx.strokeRect(0, 0, width, height);
      ctx.restore();
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
