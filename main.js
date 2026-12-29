(() => {
  const canvas = document.getElementById('worldCanvas');
  const ctx = canvas.getContext('2d');

  // HUD Elements
  const depthValueEl = document.getElementById('depthValue');
  const pressureValueEl = document.getElementById('pressureValue');
  const zoomValueEl = document.getElementById('zoomValue');
  const inspectorTitleEl = document.getElementById('inspectorTitle');
  const inspectorDescEl = document.getElementById('inspectorDesc');
  const inspectorMetaEl = document.getElementById('inspectorMeta');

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

  // Camera state
  const camera = {
    x: 0,
    y: 0,
    zoom: 1,
    targetZoom: 1,
    isDragging: false,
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

  // 1. Bioluminescent Plankton & Abyssal Particles
  const particles = Array.from({ length: 130 }, () => ({
    x: (Math.random() - 0.5) * 2600,
    y: (Math.random() - 0.5) * 1800,
    r: Math.random() * 2.2 + 0.6,
    speedY: -(Math.random() * 12 + 4),
    drift: Math.random() * Math.PI * 2,
    alpha: Math.random() * 0.6 + 0.2,
    hue: Math.random() > 0.7 ? '#4deeea' : '#8fd3f4',
  }));

  // 2. Mysterious Background Silhouettes (Sunken Ruins & Leviathan Ribs)
  const silhouettes = [
    { type: 'arch', x: -580, y: 220, scale: 1.3 },
    { type: 'ribs', x: 520, y: 310, scale: 1.1 },
    { type: 'spire', x: -120, y: 420, scale: 1.0 },
    { type: 'spire', x: 260, y: -340, scale: 0.8 },
  ];

  // 3. Sea Charts (Floating Cartographic Parchment / Holographic Plates)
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

  // 4. Connected Pressure Tanks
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

  // 5. Mechanical Platforms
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
      desc: 'Gyro-stabilized brass landing stage with dual-gear winch and depth-lamp.',
      meta: ['Load: 4.2t', 'Gyro: Locked', 'Power: Tank Alpha'],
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
      desc: 'Central cartographer platform housing the rotating brass astrolabe and chart table.',
      meta: ['Load: 6.8t', 'Astrolabe: Active', 'Crew: 3'],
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
      desc: 'Pneumatic cargo platform driven by high-pressure steam-air from Tank Gamma.',
      meta: ['Load: 5.0t', 'Piston: Nominal', 'Power: Tank Gamma'],
    },
  ];

  // 6. Navigation Paths & Waypoints
  const waypoints = [
    { id: 'wp-1', name: 'WP-01: RIFT ENTRY', x: -520, y: -40, desc: 'Northern descent beacon.', meta: ['Bearing: 114°', 'Depth: 1,180m'] },
    { id: 'wp-2', name: 'WP-02: CHART NEXUS', x: -240, y: -110, desc: 'Primary cartographic triangulation node.', meta: ['Bearing: 082°', 'Depth: 1,290m'] },
    { id: 'wp-3', name: 'WP-03: OBSERVATORY', x: 10, y: -95, desc: 'Central hub above Astrolabe Observatory.', meta: ['Bearing: 090°', 'Depth: 1,350m'] },
    { id: 'wp-4', name: 'WP-04: BASALT GATE', x: 250, y: -120, desc: 'Eastern current-riding waypoint.', meta: ['Bearing: 068°', 'Depth: 1,310m'] },
    { id: 'wp-5', name: 'WP-05: ABYSSAL DROP', x: 480, y: -20, desc: 'Deep trench expedition departure point.', meta: ['Bearing: 135°', 'Depth: 1,540m'] },
  ];

  const navRoutes = [
    ['wp-1', 'wp-2', 'wp-3', 'wp-4', 'wp-5'],
    ['wp-2', 'wp-3'],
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
    camera.x = 0;
    camera.y = 0;
    camera.targetZoom = 1;
  });

  document.getElementById('btnPulsePressure').addEventListener('click', () => {
    pressureBoost = 1.0;
  });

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
    } else {
      inspectorTitleEl.textContent = 'SELECT A STRUCTURE';
      inspectorDescEl.textContent =
        'Drag to pan, scroll to zoom. Click any pressure tank, mechanical platform, sea chart, or navigation waypoint to inspect its telemetry.';
      inspectorMetaEl.innerHTML = '';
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

    // Volumetric light rays from surface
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
    const step = 120;
    for (let x = -1200; x <= 1200; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, -900);
      ctx.lineTo(x, 900);
      ctx.stroke();
    }
    for (let y = -900; y <= 900; y += step) {
      ctx.beginPath();
      ctx.moveTo(-1200, y);
      ctx.lineTo(1200, y);
      ctx.stroke();
    }

    // Subtle bathymetric contour rings
    ctx.strokeStyle = 'rgba(77, 238, 234, 0.06)';
    ctx.setLineDash([6, 8]);
    for (let r = 180; r <= 720; r += 180) {
      ctx.beginPath();
      ctx.ellipse(0, 40, r * 1.35, r * 0.75, 0.08, 0, Math.PI * 2);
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

      // Inner chart grid
      ctx.strokeStyle = 'rgba(212, 168, 83, 0.16)';
      ctx.lineWidth = 0.8;
      for (let gx = -c.w / 2 + 25; gx < c.w / 2; gx += 25) {
        ctx.beginPath();
        ctx.moveTo(gx, -c.h / 2 + 18);
        ctx.lineTo(gx, c.h / 2 - 8);
        ctx.stroke();
      }
      for (let gy = -c.h / 2 + 25; gy < c.h / 2; gy += 25) {
        ctx.beginPath();
        ctx.moveTo(-c.w / 2 + 8, gy);
        ctx.lineTo(c.w / 2 - 8, gy);
        ctx.stroke();
      }

      // Contour squiggle
      ctx.strokeStyle = 'rgba(77, 238, 234, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-c.w / 2 + 20, 10);
      ctx.bezierCurveTo(-40, -35, 30, 45, c.w / 2 - 20, -10);
      ctx.stroke();

      // Mini compass rose
      ctx.save();
      ctx.translate(c.w / 2 - 30, c.h / 2 - 28);
      ctx.strokeStyle = '#d4a853';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.moveTo(-15, 0);
      ctx.lineTo(15, 0);
      ctx.moveTo(0, -15);
      ctx.lineTo(0, 15);
      ctx.stroke();
      ctx.restore();

      // Title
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

      // Outer copper pipe
      ctx.save();
      ctx.strokeStyle = '#7c4527';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 15);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y + 15);
      ctx.stroke();

      // Inner highlight
      ctx.strokeStyle = '#d97b48';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Animated pressure pulse along pipe
      const pulseCount = 3;
      const speed = 0.35 + pressureBoost * 0.9;
      for (let i = 0; i < pulseCount; i++) {
        const t = (time * speed + i / pulseCount) % 1;
        const px = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * midX + t * t * b.x;
        const py = (1 - t) * (1 - t) * (a.y + 15) + 2 * (1 - t) * t * midY + t * t * (b.y + 15);
        ctx.fillStyle = '#4deeea';
        ctx.shadowColor = '#4deeea';
        ctx.shadowBlur = 8;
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

      // Tank body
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

      // Glass sight-tube
      ctx.fillStyle = 'rgba(4, 15, 28, 0.85)';
      ctx.fillRect(-10, -t.h / 2 + 16, 20, t.h - 32);

      const level = 0.55 + 0.12 * Math.sin(time * 1.8 + t.x);
      const fluidH = (t.h - 36) * level;
      ctx.fillStyle = t.fluidColor;
      ctx.globalAlpha = 0.82;
      ctx.fillRect(-8, t.h / 2 - 18 - fluidH, 16, fluidH);
      ctx.globalAlpha = 1;

      // Pressure gauge dial at top
      ctx.fillStyle = '#122236';
      ctx.strokeStyle = '#d4a853';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -t.h / 2 - 10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const needleAngle = -Math.PI * 0.75 + (t.pressure / 20) * Math.PI * 1.5 + Math.sin(time * 4) * 0.05;
      ctx.strokeStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.moveTo(0, -t.h / 2 - 10);
      ctx.lineTo(Math.cos(needleAngle) * 8, -t.h / 2 - 10 + Math.sin(needleAngle) * 8);
      ctx.stroke();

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

    ctx.fillStyle = '#081426';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlatforms() {
    for (const p of platforms) {
      const bobY = p.y + Math.sin(time * 1.4 + p.bobPhase) * 6;
      const isSel = selectedEntity === p;

      ctx.save();
      ctx.translate(p.x, bobY);

      // Rotating gears underneath
      drawGear(-p.w / 2 + 24, p.h / 2 + 6, 15, 8, time * p.gearSpeed);
      drawGear(p.w / 2 - 24, p.h / 2 + 6, 15, 8, -time * p.gearSpeed);

      // Platform deck
      ctx.fillStyle = '#1b2d42';
      ctx.strokeStyle = isSel ? '#4deeea' : '#d4a853';
      ctx.lineWidth = isSel ? 2.5 : 1.8;
      ctx.beginPath();
      ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 5);
      ctx.fill();
      ctx.stroke();

      // Glowing indicator lamps
      for (let lx = -p.w / 2 + 16; lx <= p.w / 2 - 16; lx += 28) {
        ctx.fillStyle = '#4deeea';
        ctx.beginPath();
        ctx.arc(lx, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Label
      ctx.fillStyle = '#e8e2d0';
      ctx.font = 'bold 10px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.name, 0, -p.h / 2 - 8);

      ctx.restore();
    }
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

    // Draw Waypoints
    for (const w of waypoints) {
      const isSel = selectedEntity === w;
      ctx.save();
      ctx.translate(w.x, w.y);

      ctx.strokeStyle = isSel ? '#ffffff' : '#d4a853';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + Math.sin(time * 2.5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#4deeea';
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

  // --- MAIN LOOP ---
  let lastTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    time += dt;

    if (pressureBoost > 0) {
      pressureBoost = Math.max(0, pressureBoost - dt * 0.45);
    }

    camera.zoom += (camera.targetZoom - camera.zoom) * 0.14;

    // Update HUD telemetry
    const depth = Math.round(1420 + camera.y * 0.8);
    const pressure = (depth / 100 + pressureBoost * 2.4).toFixed(1);
    depthValueEl.textContent = `${depth.toLocaleString()} m`;
    pressureValueEl.textContent = `${pressure} MPa`;
    zoomValueEl.textContent = `${Math.round(camera.zoom * 100)}%`;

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

    ctx.restore();

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
