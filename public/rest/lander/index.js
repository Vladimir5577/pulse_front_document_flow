(() => {
  // Ландер — в духе Lander (1990, George Moromisato / TMA):
  // боковые сопла без крена, 10/2 кг·с⁻¹, посадка |vx|≤1 и спуск ≤10 м/с.
  const W = 1280;
  const H = 720;
  const SHIFT = 1_000_000;
  const GAME = 'lander';
  const WORLD_W = 2800;
  const DRY = 2333;
  const N = 180;
  const FEET_X = 3.4;
  const FEET_Y = 4.8;
  const BELLY = 2.2;
  const SAFE_VX = 1;
  const SAFE_VY = 10;
  const MAX_SLOPE = 10 * Math.PI / 180;

  const WORLDS = [
    {
      id: 'classic', name: 'Классика', g: 3, drag: 0, wind: 0, alt: 1000,
      sky: ['#070b14', '#243656'], rock: ['#c4c2ae', '#3a3a32'], dust: '#d8d4c0',
      haze: [0, 0, 0, 0], body: { x: 0.78, y: 0.18, r: 52, c: ['#6fa8d8', '#2a5a8a'] },
    },
    {
      id: 'moon', name: 'Луна', g: 1.62, drag: 0, wind: 0, alt: 820,
      sky: ['#020308', '#12182a'], rock: ['#d0d0d6', '#4a4a52'], dust: '#e8e8ee',
      haze: [0, 0, 0, 0], body: { x: 0.82, y: 0.16, r: 64, c: ['#7ec8ff', '#1a4a88'] },
    },
    {
      id: 'mars', name: 'Марс', g: 3.71, drag: 1.4, wind: 0.34, alt: 720,
      sky: ['#140806', '#c45c28'], rock: ['#e07840', '#6a2818'], dust: '#ffb078',
      haze: [196, 80, 32, 0.22], body: { x: 0.18, y: 0.14, r: 36, c: ['#ffe0a0', '#d08020'] },
    },
    {
      id: 'titan', name: 'Титан', g: 1.35, drag: 7.2, wind: 0.1, alt: 580,
      sky: ['#1a1006', '#e09a38'], rock: ['#7a8a60', '#2c3220'], dust: '#e8c878',
      haze: [210, 130, 40, 0.34], body: { x: 0.2, y: 0.2, r: 90, c: ['#f0d0a0', '#b07020'] },
    },
    {
      id: 'ceres', name: 'Церера', g: 0.27, drag: 0, wind: 0, alt: 400,
      sky: ['#000008', '#101018'], rock: ['#9a907e', '#2e2a24'], dust: '#c8c0b0',
      haze: [0, 0, 0, 0], body: { x: 0.7, y: 0.12, r: 18, c: ['#fff2d0', '#c8a060'] },
    },
  ];

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const packScore = (score, levels) => levels * SHIFT + Math.min(score, SHIFT - 1);
  const unpackScore = (n) => ({ levels: Math.floor((Number(n) || 0) / SHIFT), score: (Number(n) || 0) % SHIFT });

  const mulberry = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const G = {
    phase: 'title',
    pausedFrom: 'fly',
    world: WORLDS[0],
    seed: 1,
    site: 1,
    score: 0,
    lastGain: 0,
    landed: 0,
    grade: '',
    t: 0,
    flight: 0,
    shake: 0,
    x: WORLD_W * 0.5,
    y: 1100,
    vx: 0,
    vy: 0,
    fuel: 1000,
    fuel0: 1000,
    thrust: 10000,
    g: 3,
    newton: false,
    main: false,
    left: false,
    right: false,
    boost: false,
    heights: new Float64Array(N + 1),
    pads: [],
    stars: [],
    parts: [],
    cam: { x: WORLD_W * 0.5, y: 400, s: 7 },
    impactVx: 0,
    impactVy: 0,
  };

  const keys = Object.create(null);
  const pad = { left: false, right: false, main: false, boost: false };
  const clearKeys = () => {
    Object.keys(keys).forEach((k) => { keys[k] = false; });
    pad.left = pad.right = pad.main = pad.boost = false;
    syncPadClass();
  };
  const held = (code) => !!keys[code];
  const wantLeft = () => pad.left || held('ArrowLeft') || held('KeyA');
  const wantRight = () => pad.right || held('ArrowRight') || held('KeyD');
  const wantMain = () => pad.main || held('ArrowUp') || held('KeyW') || held('Space');
  const wantBoost = () => pad.boost || held('ShiftLeft') || held('ShiftRight');

  const syncPadClass = () => {
    document.getElementById('pad-left').classList.toggle('held', pad.left);
    document.getElementById('pad-right').classList.toggle('held', pad.right);
    document.getElementById('pad-main').classList.toggle('held', pad.main);
    document.getElementById('pad-boost').classList.toggle('held', pad.boost);
  };

  let audioCtx = null;
  let drone = null;
  const ensureAudio = () => {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  };
  const beep = (freq, dur, type = 'square', vol = 0.07) => {
    try {
      const a = ensureAudio();
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = vol;
      o.connect(g);
      g.connect(a.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
      o.stop(a.currentTime + dur);
    } catch {
      /* autoplay */
    }
  };
  const sfx = {
    start: () => { beep(220, 0.08); setTimeout(() => beep(330, 0.1), 70); },
    warn: () => beep(880, 0.05, 'triangle', 0.04),
    land: () => { beep(523, 0.1); setTimeout(() => beep(659, 0.1), 90); setTimeout(() => beep(784, 0.2), 180); },
    boom: () => { beep(60, 0.45, 'sawtooth', 0.1); beep(140, 0.22, 'square', 0.06); },
  };
  const hum = (on) => {
    try {
      const a = ensureAudio();
      if (on) {
        if (drone) return;
        const o = a.createOscillator();
        const g = a.createGain();
        o.type = 'sawtooth';
        o.frequency.value = 52;
        g.gain.value = 0.028;
        o.connect(g);
        g.connect(a.destination);
        o.start();
        drone = { o, g };
      } else if (drone) {
        drone.g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.06);
        drone.o.stop(a.currentTime + 0.08);
        drone = null;
      }
    } catch {
      drone = null;
    }
  };

  const groundAt = (x) => {
    const t = clamp(x / WORLD_W, 0, 1) * N;
    const i = Math.min(N - 1, Math.floor(t));
    const f = t - i;
    return G.heights[i] * (1 - f) + G.heights[i + 1] * f;
  };

  const buildWorld = () => {
    const rng = mulberry(G.seed);
    const rough = 0.52 + (G.site - 1) * 0.13;
    const h = G.heights;
    h[0] = 70 + rng() * 50;
    h[N] = 70 + rng() * 50;
    let step = N;
    let amp = 220 * rough;
    while (step > 1) {
      const half = step / 2;
      for (let i = half; i < N; i += step) {
        h[i] = (h[i - half] + h[i + half]) / 2 + (rng() - 0.5) * amp;
      }
      step = half;
      amp *= 0.55;
    }
    let min = Infinity;
    for (let i = 0; i <= N; i++) min = Math.min(min, h[i]);
    const lift = 36 - min;
    if (lift > 0) for (let i = 0; i <= N; i++) h[i] += lift;

    const padN = Math.max(1, 4 - Math.floor((G.site - 1) / 2));
    const baseW = Math.max(18, 54 - G.site * 4);
    G.pads = [];
    for (let p = 0; p < padN; p++) {
      const w = baseW * (p === 0 ? 1.15 : 0.55 + rng() * 0.7);
      const x0 = 180 + rng() * (WORLD_W - 360 - w);
      const i0 = clamp(Math.floor((x0 / WORLD_W) * N), 2, N - 4);
      const i1 = clamp(Math.floor(((x0 + w) / WORLD_W) * N), i0 + 2, N - 1);
      let y = 0;
      for (let i = i0; i <= i1; i++) y += h[i];
      y /= i1 - i0 + 1;
      for (let i = i0; i <= i1; i++) h[i] = y;
      G.pads.push({ x0: (i0 / N) * WORLD_W, x1: (i1 / N) * WORLD_W, y, w: ((i1 - i0) / N) * WORLD_W });
    }
    G.pads.sort((a, b) => a.w - b.w);
    const mults = [5, 3, 2, 2];
    G.pads.forEach((p, i) => { p.mult = mults[i] || 2; });

    G.stars = Array.from({ length: 160 }, () => ({
      x: rng() * W,
      y: rng() * H * 0.72,
      s: rng() * 1.5 + 0.25,
      tw: rng() * Math.PI * 2,
    }));
    G.parts.length = 0;
  };

  const resetCraft = () => {
    const rng = mulberry(G.seed ^ 0x9e3779b9);
    G.x = 220 + rng() * (WORLD_W - 440);
    G.y = groundAt(G.x) + G.world.alt;
    G.vx = (rng() - 0.5) * 0.4;
    G.vy = 0;
    G.fuel0 = Math.max(200, G.fuel0);
    G.fuel = G.fuel0;
    G.flight = 0;
    G.shake = 0;
    G.main = G.left = G.right = G.boost = false;
    G.cam.x = G.x;
    G.cam.y = G.y - 40;
    G.cam.s = 6;
    G.parts.length = 0;
  };

  const burst = (n, x, y, c, spread, life) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * spread;
      G.parts.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life, max: life, c, z: Math.random() * 2 + 1,
      });
    }
  };

  const emitJet = (x, y, dx, dy, c) => {
    G.parts.push({
      x: x + (Math.random() - 0.5) * 0.8,
      y: y + (Math.random() - 0.5) * 0.4,
      vx: dx + (Math.random() - 0.5) * 4,
      vy: dy + (Math.random() - 0.5) * 3,
      life: 0.28 + Math.random() * 0.18,
      max: 0.4,
      c,
      z: 1.4 + Math.random(),
    });
  };

  const padAt = (x) => G.pads.find((p) => x >= p.x0 && x <= p.x1) || null;

  const w2s = (x, y) => ({
    x: W / 2 + (x - G.cam.x) * G.cam.s,
    y: H / 2 - (y - G.cam.y) * G.cam.s,
  });

  const scoreLanding = (vx, vy, padMult) => {
    const fuelPts = Math.round(G.fuel * 1.4);
    const softV = Math.max(0, 1 - Math.abs(vy) / SAFE_VY);
    const softH = Math.max(0, 1 - Math.abs(vx) / SAFE_VX);
    const softPts = Math.round(softV * 180 + softH * 240);
    const timePts = Math.max(0, Math.round(100 - G.flight) * 3);
    const perfect = Math.abs(vy) < 2.4 && Math.abs(vx) < 0.35;
    const grade = perfect ? 'Идеально' : (Math.abs(vy) < 5 && Math.abs(vx) < 0.6 ? 'Мягко' : 'Жёстко');
    const gain = Math.round((fuelPts + softPts + timePts + (perfect ? 400 : 0)) * padMult);
    return { gain, grade };
  };

  const explode = () => {
    burst(42, G.x, G.y, G.world.dust, 28, 1.1);
    burst(18, G.x, G.y, '#ffb040', 18, 0.7);
    burst(10, G.x, G.y, '#fff4c8', 10, 0.4);
    G.shake = 14;
    sfx.boom();
    hum(false);
  };

  const fail = () => {
    if (G.phase === 'crash' || G.phase === 'over') return;
    G.phase = 'crash';
    G.impactVx = G.vx;
    G.impactVy = G.vy;
    explode();
    setTimeout(() => {
      G.phase = 'over';
      const final = document.getElementById('final');
      final.querySelector('.lv').textContent = String(Math.max(0, G.site - 1));
      final.querySelector('.num').textContent = String(G.score);
      final.classList.add('active');
      document.getElementById('pads').hidden = true;
      submitScore(final);
    }, 900);
  };

  const succeed = (vx, vy, padMult) => {
    G.phase = 'landed';
    G.vx = 0;
    G.vy = 0;
    G.y = groundAt(G.x) + FEET_Y;
    G.impactVx = vx;
    G.impactVy = vy;
    const { gain, grade } = scoreLanding(vx, vy, padMult);
    G.lastGain = gain;
    G.landed += 1;
    G.grade = `${grade}${padMult > 1 ? `  ×${padMult}` : ''}`;
    G.score += gain;
    burst(16, G.x, groundAt(G.x), G.world.dust, 8, 0.7);
    sfx.land();
    hum(false);
    updateHud();
    setTimeout(() => {
      const win = document.getElementById('win');
      win.querySelector('.grade').textContent = G.grade;
      win.querySelector('.gain').textContent = String(G.lastGain);
      win.querySelector('.num').textContent = String(G.score);
      win.classList.add('active');
      document.getElementById('pads').hidden = true;
    }, 650);
  };

  const contact = () => {
    const xl = G.x - FEET_X;
    const xr = G.x + FEET_X;
    const feet = G.y - FEET_Y;
    const belly = G.y - BELLY;
    const gl = groundAt(xl);
    const gr = groundAt(xr);
    const gc = groundAt(G.x);
    if (belly <= gc + 0.15) return fail();
    if (feet > gl && feet > gr && feet > gc) return;
    const dh = Math.abs(gl - gr);
    const slope = Math.abs(Math.atan2(gr - gl, FEET_X * 2));
    const down = -G.vy;
    const pL = padAt(xl);
    const pR = padAt(xr);
    const onPad = pL && pR && pL === pR;
    const padMult = onPad ? pL.mult : 1;
    if (down > SAFE_VY || Math.abs(G.vx) > SAFE_VX || slope > MAX_SLOPE || dh > 2.4) return fail();
    succeed(G.vx, down, padMult);
  };

  const updateFly = (dt) => {
    const mass = DRY + Math.max(0, G.fuel);
    let main = wantMain() || wantBoost();
    let boost = wantBoost();
    let left = wantLeft();
    let right = wantRight();
    if (G.fuel <= 0) main = boost = left = right = false;
    if (G.newton) { const t = left; left = right; right = t; }
    G.main = main;
    G.left = left;
    G.right = right;
    G.boost = boost;

    const mainF = G.thrust * (boost ? 1.65 : 1);
    const sideF = G.thrust * 0.2;
    let ax = 0;
    let ay = -G.g;
    if (main && G.fuel > 0) {
      ay += mainF / mass;
      G.fuel -= (boost ? 16.5 : 10) * dt;
    }
    if (left && G.fuel > 0) {
      ax -= sideF / mass;
      G.fuel -= 2 * dt;
    }
    if (right && G.fuel > 0) {
      ax += sideF / mass;
      G.fuel -= 2 * dt;
    }
    G.fuel = Math.max(0, G.fuel);
    ax += G.world.wind * Math.sin(G.t * 0.55 + 0.7) * (0.65 + 0.35 * Math.sin(G.t * 1.8));
    const sp = Math.hypot(G.vx, G.vy);
    if (G.world.drag > 0 && sp > 0.05) {
      const f = G.world.drag * sp * sp;
      ax -= (G.vx / sp) * f / mass;
      ay -= (G.vy / sp) * f / mass;
    }
    G.vx += ax * dt;
    G.vy += ay * dt;
    G.x += G.vx * dt;
    G.y += G.vy * dt;
    if (G.x < 24) { G.x = 24; G.vx = Math.max(0, G.vx); }
    if (G.x > WORLD_W - 24) { G.x = WORLD_W - 24; G.vx = Math.min(0, G.vx); }
    if (G.y > 2600) { G.y = 2600; G.vy = Math.min(0, G.vy); }
    G.flight += dt;

    const alt = G.y - groundAt(G.x);
    if (main) {
      emitJet(G.x, G.y - FEET_Y + 0.6, G.vx * 0.2, -18 - (boost ? 10 : 0), boost ? '#7ec8ff' : '#ffb040');
      if (alt < 70) burst(2, G.x, groundAt(G.x), G.world.dust, 6, 0.35);
    }
    if (left) emitJet(G.x + 2.4, G.y - 0.4, 14, 1, '#ff7a4a');
    if (right) emitJet(G.x - 2.4, G.y - 0.4, -14, 1, '#ff7a4a');
    hum(main || left || right);
    if (alt < 90 && (Math.abs(G.vx) > SAFE_VX || -G.vy > SAFE_VY) && (G.t * 8 | 0) !== ((G.t - dt) * 8 | 0)) sfx.warn();
    if (alt <= FEET_Y + 0.05) contact();
  };

  const updateParts = (dt) => {
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i];
      p.vy -= G.g * 0.15 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) G.parts.splice(i, 1);
    }
  };

  const updateCam = (dt) => {
    const ground = groundAt(G.x);
    const alt = Math.max(8, G.y - ground);
    const top = G.y + Math.max(36, alt * 0.12);
    const bot = ground - 28;
    const viewH = Math.max(top - bot, 110);
    const targetS = Math.min(H / viewH, 18);
    const k = 1 - Math.exp(-dt * 3.2);
    G.cam.s += (targetS - G.cam.s) * k;
    const viewW = W / Math.max(G.cam.s, 0.2);
    const tx = clamp(G.x, viewW * 0.5, WORLD_W - viewW * 0.5);
    G.cam.x += (tx - G.cam.x) * k;
    G.cam.y += ((top + bot) * 0.5 - G.cam.y) * k;
    if (G.shake > 0.2) {
      G.cam.x += (Math.random() - 0.5) * G.shake;
      G.cam.y += (Math.random() - 0.5) * G.shake * 0.5;
      G.shake *= Math.exp(-dt * 6);
    } else G.shake = 0;
  };

  const predict = () => {
    let x = G.x;
    let y = G.y;
    let vx = G.vx;
    let vy = G.vy;
    const pts = [];
    for (let i = 0; i < 48; i++) {
      vy -= G.g * 0.12;
      x += vx * 0.12;
      y += vy * 0.12;
      pts.push([x, y]);
      if (y <= groundAt(x) + FEET_Y) break;
    }
    return pts;
  };

  const drawSky = () => {
    const w = G.world;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, w.sky[0]);
    g.addColorStop(1, w.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    if (w.body) {
      const b = w.body;
      const bx = W * b.x;
      const by = H * b.y;
      const rg = ctx.createRadialGradient(bx - b.r * 0.3, by - b.r * 0.3, 4, bx, by, b.r);
      rg.addColorStop(0, b.c[0]);
      rg.addColorStop(1, b.c[1]);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of G.stars) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(G.t * 2 + s.tw));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    if (w.haze[3] > 0) {
      const hz = ctx.createLinearGradient(0, H * 0.35, 0, H);
      hz.addColorStop(0, `rgba(${w.haze[0]},${w.haze[1]},${w.haze[2]},0)`);
      hz.addColorStop(1, `rgba(${w.haze[0]},${w.haze[1]},${w.haze[2]},${w.haze[3]})`);
      ctx.fillStyle = hz;
      ctx.fillRect(0, 0, W, H);
    }
  };

  const drawTerrain = () => {
    const w = G.world;
    ctx.beginPath();
    const a = w2s(0, G.heights[0]);
    ctx.moveTo(a.x, H + 20);
    ctx.lineTo(a.x, a.y);
    for (let i = 1; i <= N; i++) {
      const p = w2s((i / N) * WORLD_W, G.heights[i]);
      ctx.lineTo(p.x, p.y);
    }
    const b = w2s(WORLD_W, 0);
    ctx.lineTo(b.x, H + 20);
    ctx.closePath();
    ctx.fillStyle = w.rock[1];
    ctx.fill();
    ctx.strokeStyle = w.rock[0];
    ctx.lineWidth = 3;
    ctx.stroke();

    for (const p of G.pads) {
      const l = w2s(p.x0, p.y);
      const r = w2s(p.x1, p.y);
      ctx.fillStyle = `rgba(255, 212, 138, ${0.55 + 0.25 * Math.sin(G.t * 4)})`;
      ctx.fillRect(l.x, l.y - 3, r.x - l.x, 5);
      ctx.fillStyle = '#1a1208';
      ctx.font = `700 ${Math.max(11, 13 * (G.cam.s / 10))}px Orbitron, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`×${p.mult}`, (l.x + r.x) / 2, l.y - 10);
      ctx.fillStyle = '#ffd48a';
      ctx.fillText(`×${p.mult}`, (l.x + r.x) / 2, l.y - 11);
    }
  };

  const drawPath = () => {
    if (G.phase !== 'fly') return;
    const drop = w2s(G.x, groundAt(G.x));
    const craft = w2s(G.x, G.y);
    ctx.save();
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = 'rgba(255,212,138,0.28)';
    ctx.beginPath();
    ctx.moveTo(craft.x, craft.y);
    ctx.lineTo(drop.x, drop.y);
    ctx.stroke();
    ctx.restore();
    const pts = predict();
    if (pts.length < 2) return;
    ctx.save();
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = 'rgba(142,197,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    pts.forEach((q, i) => {
      const p = w2s(q[0], q[1]);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
    const last = pts[pts.length - 1];
    const end = w2s(last[0], groundAt(last[0]));
    ctx.fillStyle = 'rgba(255,212,138,0.85)';
    ctx.beginPath();
    ctx.arc(end.x, end.y, 4, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawParts = () => {
    for (const p of G.parts) {
      const s = w2s(p.x, p.y);
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.c;
      ctx.fillRect(s.x, s.y, p.z * G.cam.s * 0.18, p.z * G.cam.s * 0.18);
    }
    ctx.globalAlpha = 1;
  };

  const drawLander = () => {
    const s = w2s(G.x, G.y);
    const alt = G.y - groundAt(G.x);
    const px = Math.max(G.cam.s, alt > 160 ? 4.2 : G.cam.s);
    ctx.save();
    ctx.translate(s.x, s.y);
    if (G.phase === 'crash' || G.phase === 'over') {
      ctx.rotate(0.4);
      ctx.globalAlpha = 0.85;
    }
    const sh = w2s(G.x, groundAt(G.x));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(sh.x, sh.y, 3.2 * px, 0.7 * px, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#c8c2b0';
    ctx.lineWidth = Math.max(1.2, px * 0.18);
    ctx.beginPath();
    ctx.moveTo(-1.1 * px, 0.6 * px);
    ctx.lineTo(-FEET_X * px, FEET_Y * px);
    ctx.moveTo(1.1 * px, 0.6 * px);
    ctx.lineTo(FEET_X * px, FEET_Y * px);
    ctx.moveTo(-FEET_X * px, FEET_Y * px);
    ctx.lineTo((-FEET_X + 1.1) * px, FEET_Y * px);
    ctx.moveTo(FEET_X * px, FEET_Y * px);
    ctx.lineTo((FEET_X - 1.1) * px, FEET_Y * px);
    ctx.stroke();

    ctx.fillStyle = '#d8d2c4';
    ctx.beginPath();
    ctx.moveTo(-2.1 * px, 1.2 * px);
    ctx.lineTo(2.1 * px, 1.2 * px);
    ctx.lineTo(1.6 * px, -1.5 * px);
    ctx.lineTo(-1.6 * px, -1.5 * px);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8fd0ff';
    ctx.fillRect(-1.05 * px, -3.2 * px, 2.1 * px, 1.8 * px);
    ctx.fillStyle = '#f0c060';
    ctx.fillRect(-1.7 * px, -0.2 * px, 3.4 * px, 1.1 * px);
    ctx.fillStyle = '#4a4a52';
    ctx.beginPath();
    ctx.moveTo(-0.7 * px, 1.2 * px);
    ctx.lineTo(0.7 * px, 1.2 * px);
    ctx.lineTo(0.45 * px, 2.2 * px);
    ctx.lineTo(-0.45 * px, 2.2 * px);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e8e8ee';
    ctx.beginPath();
    ctx.moveTo(0, -3.2 * px);
    ctx.lineTo(0, -4.6 * px);
    ctx.stroke();
    ctx.fillStyle = '#ff5a4a';
    ctx.fillRect(0, -4.8 * px, 1.3 * px, 0.7 * px);

    if (G.phase === 'landed') {
      ctx.fillStyle = '#7dffb2';
      ctx.fillRect(1.4 * px, -4.4 * px, 1.6 * px, 1.1 * px);
    }
    if (G.main && G.phase === 'fly') {
      ctx.fillStyle = G.boost ? '#9ee8ff' : '#ffae40';
      ctx.globalAlpha = 0.55 + 0.45 * Math.random();
      ctx.beginPath();
      ctx.moveTo(-0.45 * px, 2.2 * px);
      ctx.lineTo(0.45 * px, 2.2 * px);
      ctx.lineTo(0, (3.6 + Math.random() * 1.4 + (G.boost ? 1.2 : 0)) * px);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  const meter = (x, y, w, v, good, mid, label, value, danger) => {
    ctx.fillStyle = 'rgba(8,12,24,0.55)';
    ctx.fillRect(x, y, w, 28);
    ctx.fillStyle = danger ? '#ff6a5a' : (v > mid ? '#ffd48a' : '#7dffb2');
    ctx.fillRect(x, y, w * clamp(v, 0, 1), 28);
    ctx.strokeStyle = 'rgba(142,197,255,0.35)';
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 27);
    ctx.fillStyle = '#e8eefc';
    ctx.font = '600 12px Manrope, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 8, y + 18);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 8, y + 18);
  };

  const drawHud = () => {
    if (G.phase === 'title') return;
    const alt = Math.max(0, G.y - groundAt(G.x));
    const down = -G.vy;
    const fuelN = G.fuel / Math.max(1, G.fuel0);
    const mass = DRY + G.fuel;
    const twr = (G.thrust / mass) / Math.max(0.05, G.g);
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,24,0.48)';
    ctx.fillRect(14, 14, 268, 208);
    ctx.strokeStyle = 'rgba(142,197,255,0.28)';
    ctx.strokeRect(14.5, 14.5, 267, 207);
    ctx.fillStyle = '#8ec5ff';
    ctx.font = '700 13px Orbitron, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(G.world.name.toUpperCase(), 24, 34);
    ctx.fillStyle = '#c5d4ee';
    ctx.font = '600 12px Manrope, sans-serif';
    ctx.fillText(`g ${G.g.toFixed(2)}   Т/В ${twr.toFixed(2)}`, 24, 52);
    meter(24, 62, 248, clamp(alt / G.world.alt, 0, 1), 0.4, 0.15, 'ВЫСОТА', `${alt.toFixed(0)} м`, false);
    meter(24, 96, 248, Math.abs(G.vx) / 4, 0.25, 0.5, 'ГОРИЗОНТ', `${G.vx >= 0 ? '+' : ''}${G.vx.toFixed(2)} м/с`, Math.abs(G.vx) > SAFE_VX);
    meter(24, 130, 248, clamp(Math.abs(G.vy) / 20, 0, 1), 0.25, 0.5, G.vy >= 0 ? 'ПОДЪЁМ' : 'СПУСК', `${G.vy >= 0 ? '+' : ''}${G.vy.toFixed(1)} м/с`, down > SAFE_VY);
    meter(24, 164, 248, fuelN, 0.4, 0.2, 'ТОПЛИВО', `${Math.max(0, G.fuel).toFixed(0)} кг`, fuelN < 0.18);

    if (G.phase === 'fly' && alt < 140 && (Math.abs(G.vx) > SAFE_VX || down > SAFE_VY)) {
      ctx.fillStyle = `rgba(255,80,70,${0.35 + 0.25 * Math.sin(G.t * 10)})`;
      ctx.font = '700 18px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('СБРОСЬ СКОРОСТЬ', W / 2, 86);
    }
    ctx.restore();
  };

  const drawVignette = () => {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  const updateHud = () => {
    document.querySelector('#score .num').textContent = String(G.score);
    document.querySelector('#score .levels').textContent = `ПЛОЩАДКА ${G.site}`;
  };

  const draw = () => {
    drawSky();
    drawTerrain();
    drawPath();
    drawParts();
    drawLander();
    drawHud();
    drawVignette();
  };

  let last = 0;
  const loop = (ts) => {
    const dt = clamp((ts - last) / 1000 || 0.016, 0, 1 / 28);
    last = ts;
    G.t += dt;
    if (G.phase === 'title') {
      G.cam.x = WORLD_W * 0.5 + Math.sin(G.t * 0.12) * 180;
      const gnd = groundAt(G.cam.x);
      G.cam.s = 4.2;
      G.cam.y = gnd + 70;
      G.x = G.cam.x;
      G.y = gnd + 88 + Math.sin(G.t * 0.7) * 6;
    } else if (G.phase === 'fly') {
      updateFly(dt);
      updateCam(dt);
    } else if (G.phase === 'landed' || G.phase === 'crash') {
      updateCam(dt);
    }
    if (G.phase !== 'pause') updateParts(dt);
    draw();
    requestAnimationFrame(loop);
  };

  const hidePopups = () => {
    ['start', 'stop', 'win', 'final'].forEach((id) => document.getElementById(id).classList.remove('active'));
    document.querySelectorAll('.record').forEach((el) => { el.hidden = true; });
  };

  const readOpts = () => {
    G.fuel0 = Number(document.getElementById('opt-fuel').value) || 1000;
    G.thrust = Number(document.getElementById('opt-thrust').value) || 10000;
    G.g = Number(document.getElementById('opt-g').value) || G.world.g;
    G.newton = document.getElementById('opt-newton').checked;
    try {
      localStorage.setItem('lander-opts', JSON.stringify({
        world: G.world.id,
        fuel: G.fuel0,
        thrust: G.thrust,
        g: G.g,
        newton: G.newton,
      }));
    } catch { /* ignore */ }
  };

  const applyWorld = (world, keepG) => {
    G.world = world;
    if (!keepG) {
      document.getElementById('opt-g').value = String(world.g);
      document.getElementById('g-val').textContent = world.g.toFixed(1);
      const fuel = Number(document.getElementById('opt-fuel').value) || 1000;
      const need = (DRY + fuel) * world.g * 1.2;
      const snapped = clamp(Math.ceil(need / 2500) * 2500, 5000, 22500);
      document.getElementById('opt-thrust').value = String(snapped);
      document.getElementById('thrust-val').textContent = String(snapped);
    }
    document.querySelectorAll('#worlds button').forEach((b) => b.classList.toggle('on', b.dataset.world === world.id));
    G.seed = (Math.random() * 1e9) | 0;
    G.site = 1;
    buildWorld();
  };

  const startGame = () => {
    readOpts();
    clearKeys();
    hidePopups();
    G.score = 0;
    G.landed = 0;
    G.site = 1;
    document.getElementById('final').querySelector('.title').textContent = 'МОДУЛЬ РАЗБИТ';
    G.seed = (Math.random() * 1e9) | 0;
    G.fuel0 = Number(document.getElementById('opt-fuel').value) || 1000;
    buildWorld();
    resetCraft();
    G.phase = 'fly';
    document.getElementById('pads').hidden = false;
    updateHud();
    sfx.start();
    canvas.focus();
  };

  const nextSite = () => {
    hidePopups();
    G.site += 1;
    G.seed = (G.seed * 1664525 + 1013904223) >>> 0;
    G.fuel0 = Math.max(200, Number(document.getElementById('opt-fuel').value) - (G.site - 1) * 90);
    buildWorld();
    resetCraft();
    G.phase = 'fly';
    document.getElementById('pads').hidden = false;
    updateHud();
    canvas.focus();
  };

  const cashOut = () => {
    hidePopups();
    G.phase = 'over';
    const final = document.getElementById('final');
    final.querySelector('.title').textContent = 'МИССИЯ ЗАВЕРШЕНА';
    final.querySelector('.lv').textContent = String(G.site);
    final.querySelector('.num').textContent = String(G.score);
    final.classList.add('active');
    document.getElementById('pads').hidden = true;
    submitScore(final);
  };

  const toMenu = () => {
    hum(false);
    hidePopups();
    G.phase = 'title';
    document.getElementById('final').querySelector('.title').textContent = 'МОДУЛЬ РАЗБИТ';
    document.getElementById('start').classList.add('active');
    document.getElementById('pads').hidden = true;
    applyWorld(G.world, true);
  };

  const pauseGame = () => {
    if (G.phase !== 'fly') return;
    hum(false);
    G.pausedFrom = G.phase;
    G.phase = 'pause';
    document.getElementById('stop').classList.add('active');
  };
  const resumeGame = () => {
    hidePopups();
    G.phase = G.pausedFrom || 'fly';
    document.getElementById('pads').hidden = false;
    canvas.focus();
  };

  const getAccessToken = () => {
    try { return JSON.parse(localStorage.getItem('accessToken') || 'null'); } catch { return null; }
  };
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const renderLeaderboard = (items) => {
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    list.innerHTML = (items || []).slice(0, 10).map((row, i) => {
      const u = unpackScore(row.score);
      return `<li><span class="rank">${i + 1}.</span><span class="name">${escapeHtml(row.name || '—')}</span><span class="pts">${u.levels} пл. ${u.score}</span></li>`;
    }).join('');
  };
  const fetchLeaderboard = async () => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await fetch(`/spa/api/rest/leaderboard?game=${GAME}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      renderLeaderboard((await res.json()).items);
    } catch { /* offline */ }
  };
  const submitScore = async (popup) => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await fetch('/spa/api/rest/leaderboard', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: packScore(G.score, G.landed), game: GAME }),
      });
      if (!res.ok) return;
      const data = await res.json();
      renderLeaderboard(data.items);
      const recordEl = popup?.querySelector('.record');
      if (recordEl) recordEl.hidden = !data.newRecord;
    } catch { /* offline */ }
  };

  const bindPad = (id, key) => {
    const el = document.getElementById(id);
    const down = (e) => { e.preventDefault(); pad[key] = true; syncPadClass(); };
    const up = (e) => { e.preventDefault(); pad[key] = false; syncPadClass(); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  };
  bindPad('pad-left', 'left');
  bindPad('pad-right', 'right');
  bindPad('pad-main', 'main');
  bindPad('pad-boost', 'boost');

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Escape') {
      if (G.phase === 'pause') resumeGame();
      else pauseGame();
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => {
    clearKeys();
    hum(false);
    if (G.phase === 'fly') pauseGame();
  });

  document.getElementById('start-btn').addEventListener('click', startGame);
  document.getElementById('resume-btn').addEventListener('click', resumeGame);
  document.getElementById('reset-btn').addEventListener('click', startGame);
  document.getElementById('again-btn').addEventListener('click', startGame);
  document.getElementById('next-btn').addEventListener('click', nextSite);
  document.getElementById('cash-btn').addEventListener('click', cashOut);
  document.getElementById('menu-btn').addEventListener('click', toMenu);

  const worldsEl = document.getElementById('worlds');
  WORLDS.forEach((w) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.world = w.id;
    b.textContent = w.name;
    b.addEventListener('click', () => applyWorld(w, false));
    worldsEl.appendChild(b);
  });

  const bindRange = (id, label, fmt) => {
    const el = document.getElementById(id);
    const out = document.getElementById(label);
    const sync = () => { out.textContent = fmt(Number(el.value)); };
    el.addEventListener('input', sync);
    sync();
  };
  bindRange('opt-fuel', 'fuel-val', (v) => String(v));
  bindRange('opt-thrust', 'thrust-val', (v) => String(v));
  bindRange('opt-g', 'g-val', (v) => v.toFixed(1));

  try {
    const saved = JSON.parse(localStorage.getItem('lander-opts') || 'null');
    if (saved) {
      const w = WORLDS.find((x) => x.id === saved.world) || WORLDS[0];
      document.getElementById('opt-fuel').value = saved.fuel ?? 1000;
      document.getElementById('opt-thrust').value = saved.thrust ?? 10000;
      document.getElementById('opt-g').value = saved.g ?? w.g;
      document.getElementById('opt-newton').checked = !!saved.newton;
      document.getElementById('fuel-val').textContent = String(document.getElementById('opt-fuel').value);
      document.getElementById('thrust-val').textContent = String(document.getElementById('opt-thrust').value);
      document.getElementById('g-val').textContent = Number(document.getElementById('opt-g').value).toFixed(1);
      applyWorld(w, true);
    } else applyWorld(WORLDS[0], false);
  } catch {
    applyWorld(WORLDS[0], false);
  }

  fetchLeaderboard();
  window.LANDER = G;
  requestAnimationFrame(loop);
})();
