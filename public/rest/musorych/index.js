(() => {
  const W = 960;
  const H = 540;
  const SHIFT = 1_000_000;
  const GAME = 'musorych';
  const PW = 48;
  const PH = 62;

  const THEMES = [
    { sky: ['#5c94fc', '#9ad0ff'], grass: '#3cb043', dirt: '#8b5a2b', name: 'Двор' },
    { sky: ['#0b1024', '#1c2250'], grass: '#3d4db0', dirt: '#202060', name: 'Подвал' },
    { sky: ['#c9a36a', '#8ea35a'], grass: '#6b8f3a', dirt: '#5a4020', name: 'Свалка' },
    { sky: ['#2a1014', '#6a2418'], grass: '#a03a22', dirt: '#4a2010', name: 'Котельная' },
  ];

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const sprites = {};

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const aabb = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const packScore = (score, levels) => levels * SHIFT + Math.min(score, SHIFT - 1);
  const unpackScore = (n) => ({ levels: Math.floor((Number(n) || 0) / SHIFT), score: (Number(n) || 0) % SHIFT });

  const knockEdge = (c) => {
    const x = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    const img = x.getImageData(0, 0, w, h);
    const d = img.data;
    const key = [d[0], d[1], d[2]];
    const dist = (i) => {
      const dr = d[i] - key[0];
      const dg = d[i + 1] - key[1];
      const db = d[i + 2] - key[2];
      return dr * dr + dg * dg + db * db;
    };
    const TH = 3600;
    const seen = new Uint8Array(w * h);
    const q = [];
    const push = (px, py) => {
      if (px < 0 || py < 0 || px >= w || py >= h) return;
      const p = py * w + px;
      if (seen[p] || dist(p * 4) > TH) return;
      seen[p] = 1;
      q.push(p);
    };
    for (let i = 0; i < w; i++) {
      push(i, 0);
      push(i, h - 1);
    }
    for (let i = 0; i < h; i++) {
      push(0, i);
      push(w - 1, i);
    }
    while (q.length) {
      const p = q.pop();
      d[p * 4 + 3] = 0;
      const px = p % w;
      const py = (p / w) | 0;
      push(px + 1, py);
      push(px - 1, py);
      push(px, py + 1);
      push(px, py - 1);
    }
    x.putImageData(img, 0, 0);
    return trimOpaque(c);
  };

  const trimOpaque = (c) => {
    const x = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    const d = x.getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x0 = 0; x0 < w; x0++) {
        if (d[(y * w + x0) * 4 + 3] < 16) continue;
        if (x0 < minX) minX = x0;
        if (y < minY) minY = y;
        if (x0 > maxX) maxX = x0;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX < minX) return c;
    const pad = 2;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);
    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const out = document.createElement('canvas');
    out.width = tw;
    out.height = th;
    out.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
    return out;
  };

  const loadImg = (src, knock) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        c.getContext('2d').drawImage(img, 0, 0);
        resolve(knock ? knockEdge(c) : c);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });

  let audioCtx = null;
  const beep = (freq, dur, type = 'square', vol = 0.07) => {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = vol;
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.stop(audioCtx.currentTime + dur);
    } catch {
      /* autoplay / closed tab */
    }
  };

  const sfx = {
    jump: () => beep(420, 0.08),
    collect: () => {
      beep(660, 0.07);
      setTimeout(() => beep(880, 0.09), 50);
    },
    throw: () => beep(240, 0.06, 'sawtooth', 0.05),
    hit: () => beep(140, 0.12, 'sawtooth', 0.08),
    hurt: () => beep(90, 0.18, 'square', 0.08),
    boom: () => {
      beep(60, 0.4, 'sawtooth', 0.1);
      beep(180, 0.2, 'square', 0.06);
    },
    clear: () => {
      beep(523, 0.1);
      setTimeout(() => beep(659, 0.1), 90);
      setTimeout(() => beep(784, 0.18), 180);
    },
  };

  const keys = Object.create(null);
  const clearKeys = () => {
    Object.keys(keys).forEach((k) => {
      keys[k] = false;
    });
  };
  const held = (code) => !!keys[code];
  const left = () => held('ArrowLeft') || held('KeyA');
  const right = () => held('ArrowRight') || held('KeyD');
  const jumpHeld = () => held('Space') || held('ArrowUp') || held('KeyW');

  const G = {
    phase: 'title',
    pausedFrom: null,
    level: 1,
    score: 0,
    lives: 3,
    bags: 0,
    frozenScale: 1,
    worldW: W,
    solids: [],
    piles: [],
    shots: [],
    pickups: [],
    hazards: [],
    particles: [],
    boss: null,
    player: null,
    cam: 0,
    shake: 0,
    flash: 0,
    banner: '',
    bannerT: 0,
    jumpBuf: 0,
    coyote: 0,
    throwCd: 0,
    pendingJump: false,
    pendingThrow: false,
    clearT: 0,
    gen: 0,
    progressScale: 1,
  };

  const theme = () => THEMES[(G.level - 1) % THEMES.length];

  const playerBox = () => {
    const s = G.player.scale;
    return { x: G.player.x, y: G.player.y, w: PW * s, h: PH * s };
  };

  const growScale = (collected) => Math.min(2.55, (G.progressScale || 1) + collected * 0.08);

  const burst = (x, y, color, n = 12, speed = 4) => {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      G.particles.push({
        x,
        y,
        vx: Math.cos(a) * (speed + Math.random() * 3),
        vy: Math.sin(a) * (speed + Math.random() * 3) - 2,
        life: 28 + ((Math.random() * 16) | 0),
        color,
        r: 2 + Math.random() * 3,
      });
    }
  };

  const makePlayer = (x, y, scale) => ({
    x,
    y,
    vx: 0,
    vy: 0,
    scale,
    facing: 1,
    onGround: false,
    inv: 0,
    hop: 0,
    squash: 1,
    safeX: x,
  });

  const addGround = (x, y, w, h) => G.solids.push({ x, y, w, h, kind: 'ground' });
  const addPlat = (x, y, w) => G.solids.push({ x, y, w, h: 28, kind: 'plat' });

  const placePiles = (count) => {
    const groundSpots = [];
    const platSpots = [];
    for (const s of G.solids) {
      const dest = s.kind === 'ground' ? groundSpots : platSpots;
      for (let x = s.x + 40; x < s.x + s.w - 40; x += 90) {
        if (x < 140) continue;
        dest.push({ x, y: s.y - 36, s });
      }
    }
    groundSpots.sort((a, b) => a.x - b.x);
    const chosen = [];
    const last = groundSpots[groundSpots.length - 1];
    if (last) chosen.push(last);
    const pool = [...groundSpots.slice(0, -1), ...platSpots];
    while (chosen.length < count && pool.length) {
      chosen.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
    }
    G.piles = chosen
      .sort((a, b) => a.x - b.x)
      .map((p, i) => ({
        x: p.x,
        y: p.y,
        w: 40,
        h: 36,
        last: i === chosen.length - 1,
        bob: Math.random() * 6,
      }));
  };

  const buildCollect = (level) => {
    G.phase = 'collect';
    G.worldW = 1760 + level * 240;
    G.solids = [];
    G.shots = [];
    G.pickups = [];
    G.hazards = [];
    G.boss = null;
    G.bags = 0;
    G.cam = 0;
    const gy = 456;
    const gh = H - gy + 80;
    const pits = [];
    if (level >= 2) pits.push({ x: 640 + (level % 3) * 40, w: 74 + level * 6 });
    if (level >= 4) pits.push({ x: 1180, w: 80 + level * 4 });
    pits.sort((a, b) => a.x - b.x);
    let x = 0;
    for (const p of pits) {
      if (p.x > x) addGround(x, gy, p.x - x, gh);
      x = p.x + p.w;
    }
    addGround(x, gy, G.worldW - x + 40, gh);
    addPlat(380 + (level % 2) * 30, 358, 170);
    addPlat(780, 348, 150);
    addPlat(1100 + (level % 3) * 20, 352, 160);
    if (level >= 3) addPlat(1480, 340, 140);
    if (level >= 6) addPlat(920, 286, 120);
    const pilesN = 5 + Math.min(7, level - 1);
    placePiles(pilesN);
    const scale = growScale(0);
    G.frozenScale = scale;
    G.player = makePlayer(64, gy - PH * scale - 2, scale);
    G.banner = theme().name.toUpperCase() + ' · УРОВЕНЬ ' + level;
    G.bannerT = 90;
  };

  const buildBoss = () => {
    G.phase = 'boss';
    G.worldW = W;
    G.solids = [];
    G.piles = [];
    G.shots = [];
    G.pickups = [];
    G.hazards = [];
    G.cam = 0;
    const gy = 456;
    addGround(0, gy, W, H - gy + 80);
    const hp = Math.max(1, G.bags);
    G.boss = {
      x: 680,
      y: gy - 170,
      w: 150,
      h: 170,
      hp,
      max: hp,
      vx: 0,
      vy: 0,
      face: -1,
      t: 0,
      mode: 'idle',
      dead: false,
      flash: 0,
    };
    G.player.scale = G.frozenScale;
    G.player.x = 70;
    G.player.y = gy - PH * G.frozenScale - 2;
    G.player.vx = 0;
    G.player.vy = 0;
    G.banner = 'БОСС';
    G.bannerT = 70;
  };

  const addScore = (n) => {
    G.score += n;
    const el = document.querySelector('#score .num');
    if (el) el.textContent = String(G.score);
  };

  const setLevelHud = () => {
    const el = document.querySelector('#score .levels');
    if (el) el.textContent = `УРОВЕНЬ ${G.level}`;
  };

  const moveActor = (a) => {
    const w = a.w ?? PW * a.scale;
    const h = a.h ?? PH * a.scale;
    a.x += a.vx;
    const box = { x: a.x, y: a.y, w, h };
    for (const s of G.solids) {
      if (s.kind === 'plat') continue;
      if (!aabb(box, s)) continue;
      if (a.vx > 0) a.x = s.x - w;
      else if (a.vx < 0) a.x = s.x + s.w;
      a.vx = 0;
      box.x = a.x;
    }
    const prevBottom = a.y + h;
    a.y += a.vy;
    box.y = a.y;
    a.onGround = false;
    for (const s of G.solids) {
      if (!aabb(box, s)) continue;
      const fromAbove = prevBottom <= s.y + 3;
      if (a.vy >= 0 && (s.kind !== 'plat' || fromAbove)) {
        a.y = s.y - h;
        a.vy = 0;
        a.onGround = true;
      } else if (s.kind !== 'plat' && a.vy < 0) {
        a.y = s.y + s.h;
        a.vy = 0;
      }
      box.y = a.y;
    }
  };

  const hurtPlayer = () => {
    if (G.player.inv > 0 || G.phase === 'clear') return;
    G.player.inv = 90;
    G.lives -= 1;
    G.shake = 10;
    sfx.hurt();
    if (G.lives <= 0) gameOver();
    else {
      G.player.vy = -6;
      G.player.vx = -G.player.facing * 3;
    }
  };

  const spawnPickup = (x, y) => {
    G.pickups.push({ x: clamp(x, 20, G.worldW - 40), y, w: 28, h: 28, vy: -3 });
  };

  const throwBag = () => {
    if (G.phase !== 'boss' || G.bags <= 0 || G.throwCd > 0 || G.boss?.dead) return;
    G.bags -= 1;
    G.throwCd = 16;
    const p = playerBox();
    if (G.boss) G.player.facing = G.boss.x + G.boss.w / 2 >= p.x ? 1 : -1;
    const dir = G.player.facing;
    G.shots.push({
      x: p.x + p.w / 2 - 14,
      y: p.y + 4,
      w: 28,
      h: 28,
      vx: dir * 7.6,
      vy: -8.2,
      bounce: 1,
    });
    sfx.throw();
  };

  const nextLevel = () => {
    addScore(500 + G.level * 100);
    G.progressScale = Math.max(G.progressScale || 1, G.frozenScale);
    submitScore();
    G.level += 1;
    setLevelHud();
    buildCollect(G.level);
  };

  const killBoss = () => {
    if (!G.boss || G.boss.dead) return;
    G.boss.dead = true;
    G.boss.mode = 'die';
    G.boss.t = 0;
    G.flash = 8;
    G.shake = 18;
    sfx.boom();
    burst(G.boss.x + G.boss.w / 2, G.boss.y + G.boss.h / 2, '#ffcc44', 28, 7);
    burst(G.boss.x + G.boss.w / 2, G.boss.y + 40, '#ff6622', 18, 6);
    G.phase = 'clear';
    G.clearT = 78;
    G.banner = 'БОСС ВЗОРВАН';
    G.bannerT = 78;
    sfx.clear();
  };

  const resetRun = () => {
    G.level = 1;
    G.score = 0;
    G.lives = 3;
    G.progressScale = 1;
    G.particles = [];
    G.gen = (G.gen || 0) + 1;
    addScore(0);
    setLevelHud();
    const el = document.querySelector('#score .num');
    if (el) el.textContent = '0';
    buildCollect(1);
  };

  const gameOver = () => {
    G.phase = 'over';
    submitScore(document.getElementById('final'));
    const final = document.getElementById('final');
    final.querySelector('.num').textContent = String(G.score);
    final.querySelector('.lv').textContent = String(Math.max(0, G.level - 1));
    final.classList.add('active');
  };

  const updatePlayer = (dt) => {
    const p = G.player;
    const accel = p.onGround ? 0.55 : 0.32;
    const max = 4.35;
    if (left()) {
      p.vx -= accel * dt;
      p.facing = -1;
    } else if (right()) {
      p.vx += accel * dt;
      p.facing = 1;
    } else if (p.onGround) {
      p.vx *= Math.pow(0.78, dt);
    }
    p.vx = clamp(p.vx, -max, max);

    if (p.onGround) G.coyote = 8;
    else G.coyote -= dt;
    if (G.pendingJump) {
      G.jumpBuf = 8;
      G.pendingJump = false;
    } else G.jumpBuf -= dt;

    if (G.jumpBuf > 0 && G.coyote > 0) {
      p.vy = -13.5;
      p.onGround = false;
      G.coyote = 0;
      G.jumpBuf = 0;
      p.squash = 0.82;
      sfx.jump();
    }
    if (!jumpHeld() && p.vy < 0) p.vy *= Math.pow(0.88, dt);

    p.vy += (p.vy < 0 && jumpHeld() ? 0.38 : 0.58) * dt;
    p.vy = Math.min(p.vy, 14);

    const box = { ...p, w: PW * p.scale, h: PH * p.scale };
    moveActor(box);
    p.x = box.x;
    p.y = box.y;
    p.vx = box.vx;
    p.vy = box.vy;
    p.onGround = box.onGround;
    if (p.onGround && p.squash < 1) p.squash = Math.min(1, p.squash + 0.08 * dt);
    else p.squash += (1 - p.squash) * 0.2 * dt;
    p.hop += Math.abs(p.vx) * 0.18 * dt;
    if (p.inv > 0) p.inv -= dt;
    p.x = clamp(p.x, 0, G.worldW - PW * p.scale);
    if (p.onGround) p.safeX = p.x;
    if (p.y > H + 40) {
      const under = G.solids.find((s) => p.x + 8 < s.x + s.w && p.x + PW * p.scale - 8 > s.x);
      p.vy = 0;
      if (under) {
        p.y = under.y - PH * p.scale - 2;
      } else {
        hurtPlayer();
        p.x = clamp(p.safeX ?? 64, 40, G.worldW - 80);
        const gy = G.solids.find((s) => p.x + 8 < s.x + s.w && p.x + 8 > s.x)?.y ?? 456;
        p.y = gy - PH * p.scale - 2;
      }
    }
  };

  const updateCollect = (dt) => {
    updatePlayer(dt);
    const pb = playerBox();
    for (let i = G.piles.length - 1; i >= 0; i--) {
      const pile = G.piles[i];
      pile.bob += 0.08 * dt;
      if (!aabb(pb, { x: pile.x - 28, y: pile.y - 20, w: 96, h: 70 })) continue;
      const last = G.piles.length === 1;
      G.piles.splice(i, 1);
      G.bags += 1;
      addScore(100 + G.level * 15);
      const oldH = PH * G.player.scale;
      G.player.scale = growScale(G.bags);
      G.player.y += oldH - PH * G.player.scale;
      G.frozenScale = G.player.scale;
      burst(pile.x + 20, pile.y + 10, '#c6ff6a', 14, 4);
      sfx.collect();
      if (last) {
        G.banner = 'НА БОССА!';
        G.bannerT = 40;
        G.flash = 6;
        const gen = G.gen;
        setTimeout(() => {
          if (G.gen === gen && G.phase === 'collect') buildBoss();
        }, 420);
      }
    }
  };

  const updateBoss = (dt) => {
    updatePlayer(dt);
    const b = G.boss;
    if (!b || b.dead) return;
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt);
    const gy = 456;
    if (b.mode === 'idle' && b.t > 72 - Math.min(30, G.level * 3)) {
      b.mode = 'crouch';
      b.t = 0;
    } else if (b.mode === 'crouch' && b.t > 18) {
      b.mode = 'hop';
      b.t = 0;
      b.vy = -9.2 - Math.min(2.4, G.level * 0.15);
      b.vx = (G.player.x < b.x ? -1 : 1) * (1.4 + Math.min(1.5, G.level * 0.1));
    } else if (b.mode === 'hop') {
      b.vy += 0.5 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y >= gy - b.h) {
        b.y = gy - b.h;
        b.vy = 0;
        b.vx = 0;
        b.mode = 'slam';
        b.t = 0;
        G.shake = 8;
        G.hazards.push({ x: b.x - 8, y: gy - 14, w: 22, h: 14, vx: -4.2, life: 26 });
        G.hazards.push({ x: b.x + b.w - 14, y: gy - 14, w: 22, h: 14, vx: 4.2, life: 26 });
        if (G.level >= 3) {
          G.hazards.push({
            x: b.x + 40,
            y: b.y + 30,
            w: 20,
            h: 20,
            vx: -3.2,
            vy: -6,
            life: 90,
            junk: true,
          });
        }
      }
    } else if (b.mode === 'slam' && b.t > 18) {
      b.mode = 'idle';
      b.t = 0;
    }
    b.x = clamp(b.x, 220, W - b.w - 10);
    b.face = G.player.x < b.x ? -1 : 1;

    const pb = playerBox();
    const body = { x: b.x + 28, y: b.y + 24, w: b.w - 50, h: b.h - 36 };
    if (aabb(pb, body) && G.player.inv <= 0) hurtPlayer();

    if (G.pendingThrow) {
      G.pendingThrow = false;
      throwBag();
    }
    G.throwCd = Math.max(0, G.throwCd - dt);

    for (let i = G.shots.length - 1; i >= 0; i--) {
      const s = G.shots[i];
      s.vy += 0.36 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y + s.h > gy) {
        s.y = gy - s.h;
        if (s.bounce > 0) {
          s.vy *= -0.45;
          s.bounce -= 1;
        } else {
          spawnPickup(s.x, gy - 30);
          G.shots.splice(i, 1);
          continue;
        }
      }
      if (s.x < -30 || s.x > W + 30) {
        spawnPickup(clamp(s.x, 40, W - 40), gy - 30);
        G.shots.splice(i, 1);
        continue;
      }
      if (aabb(s, b)) {
        G.shots.splice(i, 1);
        b.hp -= 1;
        b.flash = 8;
        G.shake = 6;
        addScore(200);
        burst(s.x, s.y, '#88ff66', 10, 5);
        sfx.hit();
        if (b.hp <= 0) killBoss();
      }
    }

    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const u = G.pickups[i];
      u.vy += 0.4 * dt;
      u.y += u.vy * dt;
      if (u.y + u.h > gy) {
        u.y = gy - u.h;
        u.vy = 0;
      }
      if (aabb(pb, u)) {
        G.pickups.splice(i, 1);
        G.bags += 1;
        sfx.collect();
      }
    }

    for (let i = G.hazards.length - 1; i >= 0; i--) {
      const h = G.hazards[i];
      h.life -= dt;
      h.x += (h.vx || 0) * dt;
      if (h.junk) {
        h.vy = (h.vy || 0) + 0.35 * dt;
        h.y += h.vy * dt;
        if (h.y + h.h > gy) {
          G.hazards.splice(i, 1);
          continue;
        }
      }
      if (h.life <= 0 || h.x < -40 || h.x > W + 40) {
        G.hazards.splice(i, 1);
        continue;
      }
      if (aabb(pb, h) && G.player.inv <= 0) hurtPlayer();
    }
  };

  const updateParticles = (dt) => {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.vy += 0.18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) G.particles.splice(i, 1);
    }
    if (G.shake > 0) G.shake -= dt;
    if (G.flash > 0) G.flash -= dt;
    if (G.bannerT > 0) G.bannerT -= dt;
  };

  const update = (dt) => {
    if (G.phase === 'title' || G.phase === 'over' || G.phase === 'pause') return;
    if (G.phase === 'collect') updateCollect(dt);
    else if (G.phase === 'boss') updateBoss(dt);
    else if (G.phase === 'clear') {
      updateParticles(dt);
      G.clearT -= dt;
      if (G.boss) {
        G.boss.t += dt;
        G.boss.y -= 0.4 * dt;
      }
      if (G.clearT <= 0) nextLevel();
      return;
    }
    updateParticles(dt);
    const lead = G.player.facing * 70;
    const target = G.player.x - W * 0.38 + lead;
    G.cam += (target - G.cam) * (1 - Math.pow(0.86, dt));
    G.cam = clamp(G.cam, 0, Math.max(0, G.worldW - W));
  };

  const drawSprite = (img, x, y, w, h, flip, squash = 1) => {
    if (!img) return false;
    ctx.save();
    ctx.translate(x + w / 2, y + h);
    if (flip) ctx.scale(-1, 1);
    ctx.scale(1, squash);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
    return true;
  };

  const fallbackHero = (x, y, w, h, flip) => {
    ctx.save();
    ctx.translate(x + w / 2, y + h);
    if (flip) ctx.scale(-1, 1);
    ctx.fillStyle = '#2d6a3a';
    ctx.fillRect(-w * 0.28, -h * 0.22, w * 0.56, h * 0.2);
    ctx.fillStyle = '#f0a030';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.48, w * 0.34, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d9a3a';
    ctx.fillRect(-w * 0.22, -h * 0.92, w * 0.5, h * 0.18);
    ctx.fillStyle = '#111';
    ctx.fillRect(w * 0.06, -h * 0.58, w * 0.08, h * 0.08);
    ctx.restore();
  };

  const drawTiles = (solid) => {
    const img = solid.kind === 'plat' ? sprites.brick : sprites.ground;
    const tw = 48;
    const useImg = img && (G.level - 1) % 4 !== 1;
    if (useImg) {
      for (let x = solid.x; x < solid.x + solid.w; x += tw) {
        const dw = Math.min(tw, solid.x + solid.w - x);
        ctx.drawImage(img, 0, 0, img.width * (dw / tw), img.height, x, solid.y, dw, solid.kind === 'plat' ? 28 : 64);
      }
    } else {
      const t = theme();
      ctx.fillStyle = t.dirt;
      ctx.fillRect(solid.x, solid.y, solid.w, solid.h);
      ctx.fillStyle = t.grass;
      ctx.fillRect(solid.x, solid.y, solid.w, 10);
    }
  };

  const drawSky = () => {
    const t = theme();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, t.sky[0]);
    g.addColorStop(1, t.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const i = (G.level - 1) % 4;
    const boss = G.phase === 'boss' || G.phase === 'clear' || (G.phase === 'over' && G.boss);
    const bg = boss || i === 3 ? sprites.castle : i === 1 ? null : sprites.hills;
    if (bg) {
      ctx.globalAlpha = 0.88;
      ctx.drawImage(bg, -((G.cam * 0.22) % 40), 0, W + 40, H);
      ctx.globalAlpha = 1;
    }
  };

  const fallbackBag = (x, y) => {
    ctx.fillStyle = '#3d8a3a';
    ctx.beginPath();
    ctx.ellipse(x + 12, y + 14, 11, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0c040';
    ctx.fillRect(x + 8, y + 2, 8, 6);
  };

  const draw = () => {
    const ox = G.phase === 'boss' || G.phase === 'clear' ? 0 : G.cam;
    const sx = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
    const sy = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
    ctx.save();
    ctx.translate(sx, sy);
    drawSky();
    ctx.translate(-ox, 0);
    for (const s of G.solids) drawTiles(s);

    for (const pile of G.piles) {
      const by = pile.y + Math.sin(pile.bob) * 3;
      if (pile.last) {
        ctx.fillStyle = 'rgba(255,220,80,0.25)';
        ctx.beginPath();
        ctx.arc(pile.x + 20, by + 16, 28, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!drawSprite(sprites.pile, pile.x - 6, by - 8, 52, 48, false)) {
        ctx.fillStyle = '#5a7a30';
        ctx.beginPath();
        ctx.ellipse(pile.x + 20, by + 24, 20, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const u of G.pickups) {
      drawSprite(sprites.bag, u.x, u.y, 28, 28, false) || fallbackBag(u.x, u.y);
    }
    for (const s of G.shots) {
      drawSprite(sprites.bag, s.x, s.y, 24, 24, false) || fallbackBag(s.x, s.y);
    }
    for (const h of G.hazards) {
      ctx.fillStyle = h.junk ? '#8a6a30' : 'rgba(255,180,40,0.75)';
      ctx.fillRect(h.x, h.y, h.w, h.h);
    }

    if (G.boss && !G.boss.dead || (G.boss && G.phase === 'clear')) {
      const b = G.boss;
      ctx.save();
      if (b.flash > 0) ctx.filter = 'brightness(2.4)';
      const flip = b.face > 0;
      const hopSquash = b.mode === 'crouch' ? 0.86 : b.mode === 'hop' ? 1.06 : 1;
      if (!drawSprite(sprites.boss, b.x, b.y, b.w, b.h, flip, hopSquash)) {
        ctx.fillStyle = '#c45a20';
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }
      ctx.restore();
      ctx.fillStyle = '#001018';
      ctx.fillRect(b.x, b.y - 16, b.w, 8);
      ctx.fillStyle = '#3dcf6a';
      ctx.fillRect(b.x, b.y - 16, b.w * (b.hp / b.max), 8);
    }

    if (G.player && (G.player.inv <= 0 || ((G.player.inv / 3) | 0) % 2 === 0)) {
      const p = G.player;
      const w = PW * p.scale;
      const h = PH * p.scale * p.squash;
      const y = p.y + PH * p.scale - h;
      const walk = p.onGround ? Math.sin(p.hop) * 2 : 0;
      if (!drawSprite(sprites.hero, p.x, y + walk, w, h, p.facing < 0, 1)) {
        fallbackHero(p.x, y + walk, w, h, p.facing < 0);
      }
    }

    for (const p of G.particles) {
      ctx.globalAlpha = clamp(p.life / 20, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (G.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${clamp(G.flash / 10, 0, 0.55)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (G.bannerT > 0 && G.banner) {
      ctx.fillStyle = 'rgba(0,20,30,0.45)';
      ctx.fillRect(W / 2 - 180, 36, 360, 36);
      ctx.fillStyle = '#fff';
      ctx.font = '700 18px "Josefin Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(G.banner, W / 2, 60);
    }

    ctx.textAlign = 'left';
    ctx.font = '700 16px "Josefin Sans", sans-serif';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#002129';
    ctx.lineWidth = 3;
    const hud = `♥ ${Math.max(0, G.lives)}    кучки ${G.bags}`;
    ctx.strokeText(hud, 18, 28);
    ctx.fillText(hud, 18, 28);
  };

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(2.2, (now - last) / 16.67);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  };

  const hidePopups = () => {
    document.getElementById('start').classList.remove('active');
    document.getElementById('stop').classList.remove('active');
    document.getElementById('final').classList.remove('active');
    document.querySelectorAll('.record').forEach((el) => {
      el.hidden = true;
    });
  };

  const startGame = () => {
    clearKeys();
    hidePopups();
    resetRun();
    canvas.focus();
  };

  const pauseGame = () => {
    if (G.phase === 'title' || G.phase === 'over') return;
    G.pausedFrom = G.phase;
    G.phase = 'pause';
    document.getElementById('stop').classList.add('active');
  };

  const resumeGame = () => {
    hidePopups();
    G.phase = G.pausedFrom || 'collect';
    canvas.focus();
  };

  const getAccessToken = () => {
    try {
      return JSON.parse(localStorage.getItem('accessToken') || 'null');
    } catch {
      return null;
    }
  };

  const escapeHtml = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const renderLeaderboard = (items) => {
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    list.innerHTML = (items || [])
      .slice(0, 10)
      .map((row, i) => {
        const u = unpackScore(row.score);
        return `<li>
        <span class="rank">${i + 1}.</span>
        <span class="name">${escapeHtml(row.name || '—')}</span>
        <span class="pts">${u.levels} ур. ${u.score}</span>
      </li>`;
      })
      .join('');
  };

  const fetchLeaderboard = async () => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await fetch(`/spa/api/rest/leaderboard?game=${GAME}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      renderLeaderboard((await res.json()).items);
    } catch {
      /* offline */
    }
  };

  const submitScore = async (popup) => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await fetch('/spa/api/rest/leaderboard', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score: packScore(G.score, G.phase === 'over' ? Math.max(0, G.level - 1) : G.level),
          game: GAME,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      renderLeaderboard(data.items);
      const recordEl = popup?.querySelector('.record');
      if (recordEl) recordEl.hidden = !data.newRecord;
    } catch {
      /* offline */
    }
  };

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') G.pendingJump = true;
    if (e.code === 'KeyX' || e.code === 'KeyJ' || e.code === 'KeyK') G.pendingThrow = true;
    if (e.code === 'Escape') {
      if (G.phase === 'pause') resumeGame();
      else pauseGame();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });
  canvas.addEventListener('mousedown', () => {
    G.pendingThrow = true;
    canvas.focus();
  });
  window.addEventListener('blur', () => {
    clearKeys();
    if (G.phase === 'collect' || G.phase === 'boss') pauseGame();
  });

  document.getElementById('start-btn').addEventListener('click', startGame);
  document.getElementById('resume-btn').addEventListener('click', resumeGame);
  document.getElementById('reset-btn').addEventListener('click', startGame);
  document.getElementById('again-btn').addEventListener('click', startGame);

  Promise.all([
    loadImg('img/hero.png', true),
    loadImg('img/pile.png', true),
    loadImg('img/bag.png', true),
    loadImg('img/boss.png', true),
    loadImg('img/ground.png', false),
    loadImg('img/brick.png', false),
    loadImg('img/hills.jpg', false),
    loadImg('img/castle.jpg', false),
  ]).then(([hero, pile, bag, boss, ground, brick, hills, castle]) => {
    Object.assign(sprites, { hero, pile, bag, boss, ground, brick, hills, castle });
    fetchLeaderboard();
    G.keys = keys;
    window.MUSORYCH = G;
    requestAnimationFrame(loop);
  });
})();
