(() => {
  const MARBLE_DIAMETER = 58;
  const PROJECTILE_SPEED_PER_SEC = 1040;
  const PATH_SAMPLE_STEPS = 2048;
  const EXIT_DANGER_PROGRESS = 0.78;
  const EXIT_DEFEAT_PROGRESS = 0.992;

  const COLOR_PALETTE = [
    { hex: '#ef4444', glyph: '●' },
    { hex: '#3b82f6', glyph: '◆' },
    { hex: '#f59e0b', glyph: '▲' },
    { hex: '#10b981', glyph: '✦' },
    { hex: '#a855f7', glyph: '★' },
    { hex: '#06b6d4', glyph: '◈' },
  ];

  const GLYPH_BY_HEX = Object.fromEntries(COLOR_PALETTE.map((entry) => [entry.hex, entry.glyph]));

  const LEVEL_CONFIGS = [
    { totalMarbles: 42, initialChain: 16, forwardSpeedPx: 62, colorCount: 4 },
    { totalMarbles: 56, initialChain: 18, forwardSpeedPx: 72, colorCount: 5 },
    { totalMarbles: 70, initialChain: 20, forwardSpeedPx: 82, colorCount: 5 },
    { totalMarbles: 86, initialChain: 22, forwardSpeedPx: 92, colorCount: 6 },
    { totalMarbles: 102, initialChain: 24, forwardSpeedPx: 104, colorCount: 6 },
  ];

  const TRACK_PATH_D =
    'M235.5-36.5c0,0-129,157.858-143,381.918c-6.6,105.632,47,236.043,159,295.679s338.566,101.881,547,64.404' +
    'c199-35.781,312.016-164.676,313-266c1-103-34-221.816-200-278.044c-142.542-48.282-346.846-37.455-471,31.044' +
    'c-116,64-154.263,213.533-81,304.619c92,114.381,410,116.381,476,2.891c62.975-108.289-40-203.51-158-206.51';

  function computeMatchScore(clearedCount, chainReactionDepth) {
    if (clearedCount < 3) {
      return 0;
    }
    const basePoints = clearedCount * 15 + Math.max(0, clearedCount - 3) * 25;
    return basePoints * Math.max(1, chainReactionDepth);
  }

  function createBlock(classNames, children = []) {
    const element = document.createElement('div');
    element.classList.add(...classNames);
    for (const child of children) {
      element.appendChild(child);
    }
    return element;
  }

  function createSvgElement(tagName, attributes) {
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const element = document.createElementNS(svgNamespace, tagName);
    for (const [attributeName, attributeValue] of Object.entries(attributes)) {
      element.setAttribute(attributeName, String(attributeValue));
    }
    return element;
  }

  class FrogSoundSynthesizer {
    constructor() {
      this.audioContext = null;
      this.isMuted = false;
    }

    unlock() {
      if (this.isMuted || typeof window === 'undefined') {
        return;
      }
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) {
        return;
      }
      if (!this.audioContext) {
        this.audioContext = new AudioContextCtor();
      }
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => undefined);
      }
    }

    playTone(startFreq, endFreq, durationSec, waveform, peakGain) {
      if (this.isMuted) {
        return;
      }
      this.unlock();
      const context = this.audioContext;
      if (!context || context.state !== 'running') {
        return;
      }
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gainNode = context.createGain();
      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(startFreq, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + durationSec);
      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(peakGain, now + 0.012);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      oscillator.connect(gainNode);
      gainNode.connect(context.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        gainNode.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + durationSec + 0.015);
    }

    playShoot() {
      this.playTone(320, 560, 0.09, 'triangle', 0.08);
    }

    playClack() {
      this.playTone(210, 130, 0.06, 'sine', 0.07);
    }

    playSwap() {
      this.playTone(440, 520, 0.06, 'sine', 0.05);
    }

    playClear(chainDepth) {
      const baseNote = 440 * Math.pow(1.14, Math.min(6, chainDepth - 1));
      this.playTone(baseNote, baseNote * 1.45, 0.17, 'triangle', 0.1);
    }

    playLevelClear() {
      this.playTone(523.25, 783.99, 0.28, 'triangle', 0.11);
    }

    playDefeat() {
      this.playTone(280, 96, 0.34, 'sawtooth', 0.08);
    }
  }

  class MarbleNode {
    constructor(colorHex) {
      this.uid = `${Math.floor(Math.random() * 1e9).toString(16)}-${Date.now().toString(36)}`;
      this.colorHex = colorHex;
      this.element = createBlock(['marble']);
      this.element.style.backgroundColor = colorHex;
      this.element.style.width = `${MARBLE_DIAMETER}px`;
      this.element.style.height = `${MARBLE_DIAMETER}px`;
      this.element.dataset.glyph = GLYPH_BY_HEX[colorHex] || '';
      this.parentContainer = null;
      this.x = 0;
      this.y = 0;
    }

    setPosition(nextX, nextY) {
      this.x = nextX;
      this.y = nextY;
      this.element.style.transform = `translate(calc(${nextX.toFixed(1)}px - 50%), calc(${nextY.toFixed(1)}px - 50%))`;
      return this;
    }

    mount(container) {
      if (this.parentContainer !== container) {
        this.parentContainer = container;
        container.appendChild(this.element);
      }
      return this;
    }

    unmount() {
      if (this.parentContainer && this.element.parentNode === this.parentContainer) {
        this.parentContainer.removeChild(this.element);
      }
      this.parentContainer = null;
      return this;
    }

    overlapDistance(otherMarble) {
      return MARBLE_DIAMETER - Math.hypot(this.x - otherMarble.x, this.y - otherMarble.y);
    }
  }

  class FrogShooter {
    constructor(originX, originY) {
      this.activeBallSlot = createBlock(['marble-1']);
      this.previewDots = [
        createBlock(['marble-2']),
        createBlock(['marble-2']),
        createBlock(['marble-2']),
      ];
      this.element = createBlock(['player'], [this.activeBallSlot, ...this.previewDots]);
      this.originX = originX;
      this.originY = originY;
      this.rotationDeg = 0;
      this.parentContainer = null;
      this.applyTransform();
    }

    applyTransform() {
      this.element.style.transform = `translate(calc(${this.originX}px - 50%), calc(${this.originY}px - 50%)) rotate(${this.rotationDeg.toFixed(2)}deg)`;
    }

    mount(container) {
      this.parentContainer = container;
      container.appendChild(this.element);
      return this;
    }

    aimTowardClientPoint(clientX, clientY) {
      if (!this.parentContainer) {
        return this;
      }
      const bounds = this.element.getBoundingClientRect();
      const centerX = bounds.left + bounds.width * 0.5;
      const centerY = bounds.top + bounds.height * 0.5;
      const angleDeg = (Math.atan2(clientY - centerY, clientX - centerX) * 180) / Math.PI + 90;
      return this.setAngle(angleDeg);
    }

    setAngle(angleDeg) {
      this.rotationDeg = angleDeg % 360;
      this.applyTransform();
      return this;
    }

    setLoadedColors(activeHex, nextHex) {
      this.activeBallSlot.style.backgroundColor = activeHex || 'transparent';
      for (const dot of this.previewDots) {
        dot.style.backgroundColor = nextHex || 'transparent';
      }
    }

    getFireVelocity() {
      const radians = ((this.rotationDeg - 90) * Math.PI) / 180;
      return {
        vx: Math.cos(radians) * PROJECTILE_SPEED_PER_SEC,
        vy: Math.sin(radians) * PROJECTILE_SPEED_PER_SEC,
      };
    }
  }

  class FrogZumaEngine {
    constructor(options) {
      this.width = options.width;
      this.height = options.height;
      this.sound = options.sound;
      this.onHudChange = options.onHudChange;
      this.onRoundEnd = options.onRoundEnd;

      this.container = createBlock(
        ['container'],
        [
          createBlock(['leaf', 'leaf-01']),
          createBlock(['leaf', 'leaf-02']),
          createBlock(['leaf', 'leaf-03']),
          createBlock(['leaf', 'leaf-04']),
          createBlock(['leaf', 'leaf-05']),
          createBlock(['leaf', 'leaf-06']),
        ],
      );
      this.container.style.width = `${this.width}px`;
      this.container.style.height = `${this.height}px`;

      const trackSvg = createSvgElement('svg', {
        class: 'track-svg',
        width: `${this.width}`,
        height: `${this.height}`,
        viewBox: `0 0 ${this.width} ${this.height}`,
      });
      const outerPath = createSvgElement('path', { d: options.path, class: 'track-groove-outer' });
      const innerPath = createSvgElement('path', { d: options.path, class: 'track-groove-inner' });
      const centerPath = createSvgElement('path', { d: options.path, class: 'track-groove-center' });
      trackSvg.appendChild(outerPath);
      trackSvg.appendChild(innerPath);
      trackSvg.appendChild(centerPath);
      this.container.appendChild(trackSvg);

      this.pathTotalLength = outerPath.getTotalLength();
      this.sampledPathX = new Float32Array(PATH_SAMPLE_STEPS + 1);
      this.sampledPathY = new Float32Array(PATH_SAMPLE_STEPS + 1);
      for (let step = 0; step <= PATH_SAMPLE_STEPS; step += 1) {
        const point = outerPath.getPointAtLength((step / PATH_SAMPLE_STEPS) * this.pathTotalLength);
        this.sampledPathX[step] = point.x;
        this.sampledPathY[step] = point.y;
      }

      const startPoint = this.samplePath(0);
      const exitPoint = this.samplePath(1);
      this.startHole = createBlock(['start-hole']);
      this.finalHole = createBlock(['final-hole']);
      this.startHole.style.left = `${startPoint.x}px`;
      this.startHole.style.top = `${startPoint.y}px`;
      this.finalHole.style.left = `${exitPoint.x}px`;
      this.finalHole.style.top = `${exitPoint.y}px`;
      this.container.appendChild(this.startHole);
      this.container.appendChild(this.finalHole);

      this.shooter = new FrogShooter(options.playerPos.x, options.playerPos.y).mount(this.container);

      this.levelNumber = 1;
      this.score = 0;
      this.trackChain = [];
      this.flyingProjectiles = [];
      this.gapWatchIds = new Set();
      this.spawnedCount = 0;
      this.totalMarblesForLevel = LEVEL_CONFIGS[0].totalMarbles;
      this.initialChainTarget = LEVEL_CONFIGS[0].initialChain;
      this.forwardSpeedPx = LEVEL_CONFIGS[0].forwardSpeedPx;
      this.levelPalette = [];
      this.loadedColor = null;
      this.nextLoadedColor = null;
      this.isIntroRolling = false;
      this.isRunning = false;
      this.isRoundOver = false;
      this.isDrainingDefeat = false;
      this.lastFrameMs = 0;
      this.spawnAccumulatorPx = 0;
      this.shotCooldownSec = 0;
      this.chainComboDepth = 0;
      this.frameHandle = 0;
      this.inputAbort = null;
      this.activeTouchId = null;

      this.configureLevel(1, true);
    }

    samplePath(progress) {
      const clamped = Math.max(0, Math.min(1, progress));
      const exactIndex = clamped * PATH_SAMPLE_STEPS;
      const lowerIndex = Math.min(PATH_SAMPLE_STEPS, Math.floor(exactIndex));
      const upperIndex = Math.min(PATH_SAMPLE_STEPS, lowerIndex + 1);
      const fraction = exactIndex - lowerIndex;
      return {
        x: this.sampledPathX[lowerIndex] + (this.sampledPathX[upperIndex] - this.sampledPathX[lowerIndex]) * fraction,
        y: this.sampledPathY[lowerIndex] + (this.sampledPathY[upperIndex] - this.sampledPathY[lowerIndex]) * fraction,
      };
    }

    mount(parentElement) {
      parentElement.appendChild(this.container);
      this.bindControls();
      return this;
    }

    configureLevel(levelNumber, resetScore) {
      this.pause();
      for (const entry of this.trackChain) {
        entry.marble.unmount();
      }
      for (const shot of this.flyingProjectiles) {
        shot.marble.unmount();
      }
      this.trackChain = [];
      this.flyingProjectiles = [];
      this.gapWatchIds.clear();

      this.levelNumber = Math.max(1, levelNumber);
      if (resetScore) {
        this.score = 0;
      }
      const preset = LEVEL_CONFIGS[Math.min(LEVEL_CONFIGS.length - 1, this.levelNumber - 1)];
      const extraLevels = Math.max(0, this.levelNumber - LEVEL_CONFIGS.length);
      this.totalMarblesForLevel = preset.totalMarbles + extraLevels * 12;
      this.initialChainTarget = preset.initialChain;
      this.forwardSpeedPx = preset.forwardSpeedPx + extraLevels * 7;
      this.levelPalette = COLOR_PALETTE.slice(0, preset.colorCount).map((entry) => entry.hex);

      this.spawnedCount = 0;
      this.spawnAccumulatorPx = MARBLE_DIAMETER;
      this.shotCooldownSec = 0;
      this.chainComboDepth = 0;
      this.isIntroRolling = true;
      this.isRoundOver = false;
      this.isDrainingDefeat = false;
      this.loadedColor = null;
      this.nextLoadedColor = null;
      this.finalHole.dataset.danger = 'false';
      this.shooter.setAngle(0);
      this.shooter.setLoadedColors('', '');
      this.notifyHud();
    }

    start() {
      if (this.isRunning) {
        return;
      }
      this.isRunning = true;
      this.lastFrameMs = performance.now();
      this.scheduleNextFrame();
    }

    pause() {
      this.isRunning = false;
      cancelAnimationFrame(this.frameHandle);
    }

    scheduleNextFrame() {
      if (!this.isRunning) {
        return;
      }
      this.frameHandle = requestAnimationFrame((nowMs) => {
        const deltaSec = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
        this.lastFrameMs = nowMs;
        this.step(deltaSec);
        if (this.isRunning) {
          this.scheduleNextFrame();
        }
      });
    }

    getPresentTrackColors() {
      const present = new Set();
      for (const entry of this.trackChain) {
        present.add(entry.marble.colorHex);
      }
      return Array.from(present);
    }

    pickTrackSpawnColor() {
      if (this.trackChain.length >= 2 && Math.random() < 0.36) {
        return this.trackChain[0].marble.colorHex;
      }
      return this.levelPalette[Math.floor(Math.random() * this.levelPalette.length)];
    }

    pickShooterColor() {
      const trackColors = this.getPresentTrackColors();
      const pool = trackColors.length > 0 ? trackColors : this.levelPalette;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    syncShooterAmmoWithTrack() {
      if (this.trackChain.length === 0 || this.isDrainingDefeat) {
        return;
      }
      const presentSet = new Set(this.getPresentTrackColors());
      if (!this.loadedColor || !presentSet.has(this.loadedColor)) {
        this.loadedColor = this.pickShooterColor();
      }
      if (!this.nextLoadedColor || !presentSet.has(this.nextLoadedColor)) {
        this.nextLoadedColor = this.pickShooterColor();
      }
      this.shooter.setLoadedColors(this.loadedColor, this.nextLoadedColor);
    }

    spawnTrackMarble() {
      const colorHex = this.pickTrackSpawnColor();
      const marble = new MarbleNode(colorHex).mount(this.container);
      const startPos = this.samplePath(0);
      marble.setPosition(startPos.x, startPos.y);
      this.trackChain.unshift({ marble, progress: 0 });
      this.spawnedCount += 1;
    }

    canPlayerAct() {
      return this.isRunning && !this.isIntroRolling && !this.isRoundOver && !this.isDrainingDefeat;
    }

    swapColors() {
      if (!this.canPlayerAct() || !this.loadedColor || !this.nextLoadedColor) {
        return;
      }
      const previousActive = this.loadedColor;
      this.loadedColor = this.nextLoadedColor;
      this.nextLoadedColor = previousActive;
      this.shooter.setLoadedColors(this.loadedColor, this.nextLoadedColor);
      this.sound.playSwap();
    }

    fireProjectile() {
      if (!this.canPlayerAct() || this.shotCooldownSec > 0 || !this.loadedColor) {
        return;
      }
      const velocity = this.shooter.getFireVelocity();
      const projectileMarble = new MarbleNode(this.loadedColor).mount(this.container);
      projectileMarble.setPosition(this.shooter.originX, this.shooter.originY);
      this.flyingProjectiles.push({
        marble: projectileMarble,
        vx: velocity.vx,
        vy: velocity.vy,
      });
      this.loadedColor = this.nextLoadedColor || this.pickShooterColor();
      this.nextLoadedColor = this.pickShooterColor();
      this.shooter.setLoadedColors(this.loadedColor, this.nextLoadedColor);
      this.shotCooldownSec = 0.14;
      this.sound.playShoot();
    }

    spawnFloatingPoints(x, y, points, comboDepth) {
      const callout = createBlock(['floating-score']);
      callout.textContent = comboDepth > 1 ? `+${points} ×${comboDepth}` : `+${points}`;
      callout.style.left = `${x}px`;
      callout.style.top = `${y}px`;
      this.container.appendChild(callout);
      window.setTimeout(() => {
        if (callout.parentNode === this.container) {
          this.container.removeChild(callout);
        }
      }, 700);
    }

    step(deltaSec) {
      if (this.shotCooldownSec > 0) {
        this.shotCooldownSec = Math.max(0, this.shotCooldownSec - deltaSec);
      }

      if (this.isIntroRolling) {
        const introSpeedPx = 360;
        this.spawnAccumulatorPx += introSpeedPx * deltaSec;
        if (this.spawnAccumulatorPx >= MARBLE_DIAMETER && this.spawnedCount < this.initialChainTarget) {
          this.spawnAccumulatorPx -= MARBLE_DIAMETER;
          this.spawnTrackMarble();
        }
        this.advanceTrackChain(introSpeedPx * deltaSec);
        if (this.spawnedCount >= this.initialChainTarget) {
          this.isIntroRolling = false;
          this.spawnAccumulatorPx = 0;
          this.syncShooterAmmoWithTrack();
        }
        this.notifyHud();
        return;
      }

      if (this.isDrainingDefeat) {
        this.advanceTrackChain(680 * deltaSec);
        if (this.trackChain.length === 0) {
          this.finishRound('defeat');
        }
        return;
      }

      const stepForwardPx = this.forwardSpeedPx * deltaSec;
      if (this.spawnedCount < this.totalMarblesForLevel) {
        const hasSpawnRoom =
          this.trackChain.length === 0 ||
          this.trackChain[0].progress * this.pathTotalLength >= MARBLE_DIAMETER * 0.96;
        if (hasSpawnRoom) {
          this.spawnTrackMarble();
        }
      }

      this.advanceProjectiles(deltaSec);
      this.advanceTrackChain(stepForwardPx);
      this.syncShooterAmmoWithTrack();
      this.notifyHud();

      if (
        !this.isRoundOver &&
        !this.isDrainingDefeat &&
        this.spawnedCount >= this.totalMarblesForLevel &&
        this.trackChain.length === 0
      ) {
        const levelBonus = this.levelNumber * 120;
        this.score += levelBonus;
        this.notifyHud();
        this.sound.playLevelClear();
        this.finishRound('level-won');
      }
    }

    advanceTrackChain(forwardStepPx) {
      if (this.trackChain.length === 0) {
        this.finalHole.dataset.danger = 'false';
        return;
      }

      const spacingProgress = MARBLE_DIAMETER / this.pathTotalLength;
      const forwardProgress = forwardStepPx / this.pathTotalLength;
      const magneticPullProgress = (Math.max(220, this.forwardSpeedPx * 3.6) * (forwardStepPx / Math.max(1, this.forwardSpeedPx))) / this.pathTotalLength;

      this.trackChain[0].progress += forwardProgress;

      const matchedToRemove = new Set();
      let highestProgress = this.trackChain[0].progress;

      for (let index = 1; index < this.trackChain.length; index += 1) {
        const rearEntry = this.trackChain[index - 1];
        const currentEntry = this.trackChain[index];
        const gapProgress = currentEntry.progress - rearEntry.progress;

        if (gapProgress <= spacingProgress * 1.02) {
          currentEntry.progress = rearEntry.progress + spacingProgress;
          if (this.gapWatchIds.has(currentEntry.marble.uid)) {
            this.gapWatchIds.delete(currentEntry.marble.uid);
            if (currentEntry.marble.colorHex === rearEntry.marble.colorHex) {
              const matchedRun = this.collectContiguousSameColor(index);
              if (matchedRun.length >= 3) {
                this.chainComboDepth += 1;
                const earned = computeMatchScore(matchedRun.length, this.chainComboDepth);
                this.score += earned;
                const centerEntry = matchedRun[Math.floor(matchedRun.length / 2)];
                this.spawnFloatingPoints(
                  centerEntry.marble.x,
                  centerEntry.marble.y,
                  earned,
                  this.chainComboDepth,
                );
                this.sound.playClear(this.chainComboDepth);
                for (const matchedEntry of matchedRun) {
                  matchedToRemove.add(matchedEntry);
                }
              } else {
                this.sound.playClack();
              }
            } else {
              this.chainComboDepth = 0;
              this.sound.playClack();
            }
          }
        } else if (gapProgress > spacingProgress * 1.12) {
          this.gapWatchIds.add(currentEntry.marble.uid);
          if (currentEntry.marble.colorHex === rearEntry.marble.colorHex && !this.isDrainingDefeat) {
            const pullAmount = Math.min(gapProgress - spacingProgress, magneticPullProgress);
            for (let pullIndex = index; pullIndex < this.trackChain.length; pullIndex += 1) {
              if (
                pullIndex > index &&
                this.trackChain[pullIndex].progress - this.trackChain[pullIndex - 1].progress >
                  spacingProgress * 1.15
              ) {
                break;
              }
              this.trackChain[pullIndex].progress -= pullAmount;
            }
          }
        }

        if (currentEntry.progress > highestProgress) {
          highestProgress = currentEntry.progress;
        }
      }

      this.finalHole.dataset.danger = highestProgress >= EXIT_DANGER_PROGRESS ? 'true' : 'false';

      if (matchedToRemove.size > 0) {
        this.removeTrackEntries(Array.from(matchedToRemove));
      }

      const drainedEntries = [];
      for (const entry of this.trackChain) {
        if (entry.progress >= EXIT_DEFEAT_PROGRESS) {
          if (!this.isDrainingDefeat) {
            this.isDrainingDefeat = true;
            this.flyingProjectiles.forEach((shot) => shot.marble.unmount());
            this.flyingProjectiles = [];
            this.sound.playDefeat();
          }
          drainedEntries.push(entry);
        } else {
          const point = this.samplePath(entry.progress);
          entry.marble.setPosition(point.x, point.y);
        }
      }

      if (drainedEntries.length > 0) {
        this.removeTrackEntries(drainedEntries);
      }
    }

    advanceProjectiles(deltaSec) {
      if (this.flyingProjectiles.length === 0) {
        return;
      }

      const remainingProjectiles = [];
      for (const shot of this.flyingProjectiles) {
        const nextX = shot.marble.x + shot.vx * deltaSec;
        const nextY = shot.marble.y + shot.vy * deltaSec;
        shot.marble.setPosition(nextX, nextY);

        if (
          nextX < -MARBLE_DIAMETER ||
          nextX > this.width + MARBLE_DIAMETER ||
          nextY < -MARBLE_DIAMETER ||
          nextY > this.height + MARBLE_DIAMETER
        ) {
          shot.marble.unmount();
          continue;
        }

        let hitIndex = -1;
        let bestOverlap = 6;
        for (let index = 0; index < this.trackChain.length; index += 1) {
          const overlap = shot.marble.overlapDistance(this.trackChain[index].marble);
          if (overlap > bestOverlap) {
            bestOverlap = overlap;
            hitIndex = index;
          }
        }

        if (hitIndex === -1) {
          remainingProjectiles.push(shot);
          continue;
        }

        const insertedIndex = this.insertProjectileNearTarget(shot.marble, hitIndex);
        const matchedRun = this.collectContiguousSameColor(insertedIndex);
        if (matchedRun.length >= 3) {
          this.chainComboDepth = 1;
          const earned = computeMatchScore(matchedRun.length, 1);
          this.score += earned;
          const centerEntry = matchedRun[Math.floor(matchedRun.length / 2)];
          this.spawnFloatingPoints(centerEntry.marble.x, centerEntry.marble.y, earned, 1);
          this.sound.playClear(1);
          this.markNeighborAboveForCascade(matchedRun);
          this.removeTrackEntries(matchedRun);
        } else {
          this.chainComboDepth = 0;
          this.sound.playClack();
        }
      }

      this.flyingProjectiles = remainingProjectiles;
    }

    insertProjectileNearTarget(projectileMarble, targetIndex) {
      const targetEntry = this.trackChain[targetIndex];
      const spacingProgress = MARBLE_DIAMETER / this.pathTotalLength;
      const beforePoint = this.samplePath(targetEntry.progress - spacingProgress * 0.65);
      const afterPoint = this.samplePath(targetEntry.progress + spacingProgress * 0.65);
      const beforeDistSq =
        (beforePoint.x - projectileMarble.x) ** 2 + (beforePoint.y - projectileMarble.y) ** 2;
      const afterDistSq =
        (afterPoint.x - projectileMarble.x) ** 2 + (afterPoint.y - projectileMarble.y) ** 2;

      const insertBefore = beforeDistSq < afterDistSq;
      const insertIndex = insertBefore ? targetIndex : targetIndex + 1;
      const insertedProgress = Math.max(
        0,
        Math.min(
          EXIT_DEFEAT_PROGRESS - 0.005,
          insertBefore
            ? targetEntry.progress - spacingProgress * 0.5
            : targetEntry.progress + spacingProgress * 0.5,
        ),
      );

      const placedPoint = this.samplePath(insertedProgress);
      projectileMarble.setPosition(placedPoint.x, placedPoint.y);
      this.trackChain.splice(insertIndex, 0, {
        marble: projectileMarble,
        progress: insertedProgress,
      });

      for (let pushIndex = insertIndex + 1; pushIndex < this.trackChain.length; pushIndex += 1) {
        const prev = this.trackChain[pushIndex - 1];
        const curr = this.trackChain[pushIndex];
        if (curr.progress - prev.progress < spacingProgress) {
          curr.progress = prev.progress + spacingProgress;
          const shiftedPoint = this.samplePath(curr.progress);
          curr.marble.setPosition(shiftedPoint.x, shiftedPoint.y);
        } else {
          break;
        }
      }

      return insertIndex;
    }

    collectContiguousSameColor(anchorIndex) {
      const anchorEntry = this.trackChain[anchorIndex];
      if (!anchorEntry) {
        return [];
      }
      const targetColor = anchorEntry.marble.colorHex;
      const maxNeighborProgressGap = (MARBLE_DIAMETER * 1.18) / this.pathTotalLength;
      const collected = [anchorEntry];

      for (let back = anchorIndex - 1; back >= 0; back -= 1) {
        const candidate = this.trackChain[back];
        const ahead = this.trackChain[back + 1];
        if (
          candidate.marble.colorHex === targetColor &&
          ahead.progress - candidate.progress <= maxNeighborProgressGap
        ) {
          collected.unshift(candidate);
        } else {
          break;
        }
      }

      for (let forward = anchorIndex + 1; forward < this.trackChain.length; forward += 1) {
        const candidate = this.trackChain[forward];
        const behind = this.trackChain[forward - 1];
        if (
          candidate.marble.colorHex === targetColor &&
          candidate.progress - behind.progress <= maxNeighborProgressGap
        ) {
          collected.push(candidate);
        } else {
          break;
        }
      }

      return collected;
    }

    markNeighborAboveForCascade(removedEntries) {
      if (removedEntries.length === 0) {
        return;
      }
      const lastRemoved = removedEntries[removedEntries.length - 1];
      const lastIndex = this.trackChain.indexOf(lastRemoved);
      if (lastIndex !== -1 && lastIndex + 1 < this.trackChain.length) {
        this.gapWatchIds.add(this.trackChain[lastIndex + 1].marble.uid);
      }
    }

    removeTrackEntries(entriesToRemove) {
      const removeSet = new Set(entriesToRemove);
      for (const entry of entriesToRemove) {
        this.gapWatchIds.delete(entry.marble.uid);
        entry.marble.unmount();
      }
      this.trackChain = this.trackChain.filter((entry) => !removeSet.has(entry));
    }

    finishRound(outcome) {
      if (this.isRoundOver) {
        return;
      }
      this.isRoundOver = true;
      this.pause();
      if (this.onRoundEnd) {
        this.onRoundEnd(outcome, this.score, this.levelNumber);
      }
    }

    notifyHud() {
      if (!this.onHudChange) {
        return;
      }
      const unspawnedRemaining = Math.max(0, this.totalMarblesForLevel - this.spawnedCount);
      this.onHudChange({
        score: this.score,
        level: this.levelNumber,
        remaining: unspawnedRemaining + this.trackChain.length,
        comboDepth: this.chainComboDepth,
      });
    }

    bindControls() {
      this.inputAbort?.abort();
      this.inputAbort = new AbortController();
      const listenerOptions = { signal: this.inputAbort.signal };

      this.container.addEventListener(
        'pointerdown',
        (event) => {
          this.sound.unlock();
          if (!this.canPlayerAct()) {
            return;
          }
          if (event.pointerType === 'touch') {
            this.activeTouchId = event.pointerId;
            this.container.setPointerCapture?.(event.pointerId);
            this.shooter.aimTowardClientPoint(event.clientX, event.clientY);
          } else if (event.button === 0) {
            this.container.focus({ preventScroll: true });
            this.shooter.aimTowardClientPoint(event.clientX, event.clientY);
            this.fireProjectile();
          }
        },
        listenerOptions,
      );

      this.container.addEventListener(
        'pointermove',
        (event) => {
          if (!this.canPlayerAct()) {
            return;
          }
          if (event.pointerType === 'touch') {
            if (this.activeTouchId === event.pointerId) {
              this.shooter.aimTowardClientPoint(event.clientX, event.clientY);
            }
          } else {
            this.shooter.aimTowardClientPoint(event.clientX, event.clientY);
          }
        },
        listenerOptions,
      );

      const releaseTouchShot = (event) => {
        if (event.pointerType !== 'touch' || this.activeTouchId !== event.pointerId) {
          return;
        }
        this.activeTouchId = null;
        if (this.canPlayerAct() && event.type === 'pointerup') {
          this.shooter.aimTowardClientPoint(event.clientX, event.clientY);
          this.fireProjectile();
        }
      };

      this.container.addEventListener('pointerup', releaseTouchShot, listenerOptions);
      this.container.addEventListener('pointercancel', releaseTouchShot, listenerOptions);

      this.container.addEventListener(
        'contextmenu',
        (event) => {
          if (!this.canPlayerAct()) {
            return;
          }
          event.preventDefault();
          this.swapColors();
        },
        listenerOptions,
      );

      this.container.addEventListener(
        'keydown',
        (event) => {
          if (!this.canPlayerAct() || event.altKey || event.ctrlKey || event.metaKey) {
            return;
          }
          if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
            event.preventDefault();
            this.shooter.setAngle(
              this.shooter.rotationDeg + (event.code === 'ArrowLeft' ? -6 : 6),
            );
          } else if (event.code === 'Enter' || event.code === 'Space') {
            event.preventDefault();
            if (!event.repeat) {
              if (event.code === 'Enter') {
                this.fireProjectile();
              } else {
                this.swapColors();
              }
            }
          }
        },
        listenerOptions,
      );
    }
  }

  function escapeHtmlText(rawText) {
    return String(rawText).replace(
      /[&<>"']/g,
      (symbol) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          '\'': '&#39;',
        })[symbol],
    );
  }

  window.addEventListener('DOMContentLoaded', () => {
    const scoreValueEl = document.getElementById('score-value');
    const levelValueEl = document.getElementById('level-value');
    const remainingValueEl = document.getElementById('remaining-value');
    const comboPillEl = document.getElementById('combo-pill');

    const startPopup = document.getElementById('start');
    const stopPopup = document.getElementById('stop');
    const finalPopup = document.getElementById('final');
    const finalTitleEl = document.getElementById('final-title');
    const finalSubtitleEl = document.getElementById('final-subtitle');
    const finalScoreNumEl = document.getElementById('final-score-num');
    const finalRecordEl = document.getElementById('final-record');
    const finalPrimaryBtn = document.getElementById('final-primary-btn');
    const finalRestartBtn = document.getElementById('final-restart-btn');

    const controlsBar = document.getElementById('game-controls');
    const swapBtn = document.getElementById('swap-btn');
    const soundBtn = document.getElementById('sound-btn');
    const pauseBtn = document.getElementById('pause-btn');

    const leaderboardDetails = document.getElementById('leaderboard');
    const leaderboardList = document.getElementById('leaderboard-list');
    const leaderboardEmpty = document.getElementById('leaderboard-empty');
    const personalRecordEl = document.getElementById('personal-record');

    const sound = new FrogSoundSynthesizer();
    const isHostedInPortal = window.parent && window.parent !== window;
    let lastOutcome = 'defeat';

    const updateLeaderboardView = (entries, personalScore, isAuthenticated) => {
      const safeEntries = Array.isArray(entries) ? entries.slice(0, 10) : [];
      leaderboardList.innerHTML = safeEntries
        .map(
          (row, idx) => `
        <li>
          <span class="rank">${idx + 1}.</span>
          <span class="name">${escapeHtmlText(row.name || '—')}</span>
          <span class="pts">${(Number(row.score) || 0).toLocaleString('ru-RU')}</span>
        </li>
      `,
        )
        .join('');

      if (typeof personalScore === 'number' && personalScore > 0) {
        personalRecordEl.hidden = false;
        personalRecordEl.textContent = `Ваш рекорд: ${personalScore.toLocaleString('ru-RU')}`;
      } else {
        personalRecordEl.hidden = true;
      }

      if (safeEntries.length > 0) {
        leaderboardEmpty.hidden = true;
      } else {
        leaderboardEmpty.hidden = false;
        leaderboardEmpty.textContent =
          isAuthenticated === false
            ? 'Войдите в аккаунт для сохранения рекордов.'
            : 'Пока нет результатов.';
      }
    };

    const postToPortalHost = (payload) => {
      if (!isHostedInPortal) {
        return false;
      }
      window.parent.postMessage(payload, window.location.origin);
      return true;
    };

    const togglePopup = (popupElement, isVisible) => {
      popupElement.classList.toggle('active', isVisible);
      popupElement.inert = !isVisible;
    };

    const setFieldInteractive = (isActive) => {
      engine.container.inert = !isActive;
      controlsBar.hidden = !isActive;
      if (isActive) {
        leaderboardDetails.open = false;
        engine.container.focus({ preventScroll: true });
      }
    };

    const engine = new FrogZumaEngine({
      width: 1200,
      height: 800,
      path: TRACK_PATH_D,
      playerPos: { x: 550, y: 400 },
      sound,
      onHudChange: ({ score, level, remaining, comboDepth }) => {
        scoreValueEl.textContent = score.toLocaleString('ru-RU');
        levelValueEl.textContent = String(level);
        remainingValueEl.textContent = String(remaining);
        if (comboDepth > 1) {
          comboPillEl.hidden = false;
          comboPillEl.textContent = `Серия ×${comboDepth}`;
        } else {
          comboPillEl.hidden = true;
        }
      },
      onRoundEnd: (outcome, finalScore, completedLevel) => {
        lastOutcome = outcome;
        setFieldInteractive(false);
        finalRecordEl.hidden = true;
        finalScoreNumEl.textContent = finalScore.toLocaleString('ru-RU');

        if (outcome === 'level-won') {
          finalTitleEl.textContent = `Уровень ${completedLevel} пройден!`;
          finalSubtitleEl.textContent = `Бонус за очистку цепочки: +${(completedLevel * 120).toLocaleString('ru-RU')} очков.`;
          finalPrimaryBtn.textContent = `Уровень ${completedLevel + 1}`;
          finalRestartBtn.hidden = false;
          postToPortalHost({
            type: 'frog:submit-score',
            score: finalScore,
            highestLevel: completedLevel + 1,
          });
        } else {
          finalTitleEl.textContent = 'Игра окончена';
          finalSubtitleEl.textContent = `Цепочка достигла водоворота на уровне ${completedLevel}.`;
          finalPrimaryBtn.textContent = 'Играть заново';
          finalRestartBtn.hidden = true;
          postToPortalHost({
            type: 'frog:submit-score',
            score: finalScore,
            highestLevel: completedLevel,
          });
        }

        togglePopup(finalPopup, true);
        finalPrimaryBtn.focus({ preventScroll: true });
      },
    });

    engine.mount(document.body);
    engine.container.tabIndex = 0;
    engine.container.setAttribute('role', 'group');
    engine.container.setAttribute('aria-label', 'Игровое поле Лягуша');
    setFieldInteractive(false);

    const fitBoardToViewport = () => {
      const horizontalAvail = Math.max(220, window.innerWidth - 16);
      const verticalAvail = Math.max(220, window.innerHeight - 108);
      const scale = Math.min(0.88, horizontalAvail / engine.width, verticalAvail / engine.height);
      engine.container.style.transform = `scale(${scale.toFixed(4)})`;
    };

    fitBoardToViewport();
    window.addEventListener('resize', fitBoardToViewport);

    const launchPlay = (activePopup, mode) => {
      sound.unlock();
      togglePopup(activePopup, false);
      if (mode === 'restart') {
        engine.configureLevel(1, true);
      } else if (mode === 'next-level') {
        engine.configureLevel(engine.levelNumber + 1, false);
      }
      engine.start();
      setFieldInteractive(true);
    };

    const pauseGame = (shouldFocusResume) => {
      if (!engine.isRunning || engine.isRoundOver) {
        return;
      }
      engine.pause();
      setFieldInteractive(false);
      togglePopup(stopPopup, true);
      if (shouldFocusResume) {
        document.getElementById('resume-btn').focus({ preventScroll: true });
      }
    };

    document.getElementById('play-start-btn').addEventListener('click', () => {
      launchPlay(startPopup, 'resume');
    });
    document.getElementById('resume-btn').addEventListener('click', () => {
      launchPlay(stopPopup, 'resume');
    });
    document.getElementById('reset-btn').addEventListener('click', () => {
      launchPlay(stopPopup, 'restart');
    });
    finalPrimaryBtn.addEventListener('click', () => {
      launchPlay(finalPopup, lastOutcome === 'level-won' ? 'next-level' : 'restart');
    });
    finalRestartBtn.addEventListener('click', () => {
      launchPlay(finalPopup, 'restart');
    });

    swapBtn.addEventListener('click', () => engine.swapColors());
    pauseBtn.addEventListener('click', () => pauseGame(true));
    soundBtn.addEventListener('click', () => {
      sound.isMuted = !sound.isMuted;
      soundBtn.setAttribute('aria-pressed', String(sound.isMuted));
      soundBtn.textContent = sound.isMuted ? 'Звук: Выкл' : 'Звук: Вкл';
    });

    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape' || event.repeat || event.defaultPrevented) {
        return;
      }
      if (leaderboardDetails.open) {
        leaderboardDetails.open = false;
        leaderboardDetails.querySelector('summary').focus();
      } else if (engine.isRunning && !engine.isRoundOver) {
        pauseGame(true);
      } else if (!stopPopup.inert) {
        launchPlay(stopPopup, 'resume');
      } else {
        return;
      }
      event.preventDefault();
    });

    window.addEventListener('blur', () => pauseGame(false));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        pauseGame(false);
      }
    });

    window.addEventListener('message', (event) => {
      if (event.origin !== window.location.origin || !event.data || typeof event.data !== 'object') {
        return;
      }
      const message = event.data;
      if (message.type === 'frog:portal-sync') {
        updateLeaderboardView(message.items, message.personal, message.isAuthenticated);
      } else if (message.type === 'frog:score-submitted') {
        updateLeaderboardView(message.items, message.personal, message.isAuthenticated);
        if (message.newRecord && !finalPopup.inert) {
          finalRecordEl.hidden = false;
        }
      }
    });

    if (!postToPortalHost({ type: 'frog:ready' })) {
      updateLeaderboardView([], null, false);
    }
  });
})();
