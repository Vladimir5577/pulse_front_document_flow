(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== 'symbol' ? key + '' : key, value);
  const OneFrameTime = 17;
  // 3→5, 4+→5^(n-2)
  const burnScore = (n) => n < 3 ? 0 : 5 ** Math.min(3, n - 2) + n;
  const createDiv = (classList, children = []) => {
    const div = document.createElement('div');
    div.classList.add(...classList);
    children.forEach((ele) => {
      div.appendChild(ele);
    });
    return div;
  };
  const createElementNS = (name, attr) => {
    const xmlns = 'http://www.w3.org/2000/svg';
    const elementNS = document.createElementNS(xmlns, name);
    Object.keys(attr).forEach((key) => {
      elementNS.setAttributeNS(null, key, attr[key]);
    });
    return elementNS;
  };
  const _Marble = class _Marble {
    constructor({ color = '#ff2244' }) {
      __publicField(this, 'ID', `${(~~(Math.random() * 1e9)).toString(16).toLocaleUpperCase()}`);
      __publicField(this, 'DOM', createDiv(['marble']));
      __publicField(this, 'Color');
      __publicField(this, 'parent');
      __publicField(this, 'x');
      __publicField(this, 'y');
      this.Color = color;
      this.DOM.style.backgroundColor = this.Color;
      this.DOM.style.width = `${_Marble.Size}px`;
      this.DOM.style.height = `${_Marble.Size}px`;
    }
    setPosition(x, y) {
      this.x = x;
      this.y = y;
      if (this.DOM) {
        this.DOM.style.transform = `translate(calc(${this.x}px - 50%), calc(${this.y}px - 50%))`;
      }
      return this;
    }
    appendTo(parent) {
      this.parent = parent;
      parent.appendChild(this.DOM);
      return this;
    }
    remove() {
      if (!this.parent) {
        return this;
      }
      this.parent.removeChild(this.DOM);
      this.parent = null;
      return this;
    }
    overlap(marble) {
      let r = _Marble.Size - Math.sqrt((this.x - marble.x) ** 2 + (this.y - marble.y) ** 2);
      return r;
    }
  };
  __publicField(_Marble, 'Size', 60);
  let Marble = _Marble;
  class Player {
    constructor({ x = 0, y = 0 }) {
      __publicField(this, 'Marble', createDiv(['marble-1']));
      __publicField(this, 'NextMarbleList', [
        createDiv(['marble-2']),
        createDiv(['marble-2']),
        createDiv(['marble-2'])
      ]);
      __publicField(this, 'DOM', createDiv(
        ['player'],
        [this.Marble, ...this.NextMarbleList]
      ));
      __publicField(this, 'X');
      __publicField(this, 'Y');
      __publicField(this, 'parent');
      __publicField(this, 'rotate', 0);
      this.X = x;
      this.Y = y;
      this.DOM.style.transform = `translate(calc(${this.X}px - 50%), calc(${this.Y}px - 50%)) rotate(0deg)`;
    }
    lookAt(x, y) {
      if (!this.parent) {
        return this;
      }
      const rect = this.DOM.getBoundingClientRect();
      const innerX = rect.left + (rect.right - rect.left) / 2;
      const innerY = rect.top + (rect.bottom - rect.top) / 2;
      return this.aim(Math.atan2(y - innerY, x - innerX) * 180 / Math.PI + 90);
    }
    aim(angle) {
      this.rotate = angle % 360;
      this.DOM.style.transform = `translate(calc(${this.X}px - 50%), calc(${this.Y}px - 50%)) rotate(${this.rotate}deg)`;
      return this;
    }
    appendTo(parent) {
      this.parent = parent;
      this.parent.appendChild(this.DOM);
      return this;
    }
    setMarbleColor(color) {
      this.Marble.style.backgroundColor = color;
      return this;
    }
    setNextMarbleColor(color) {
      this.NextMarbleList.forEach((dom) => {
        dom.style.backgroundColor = color;
      });
      return this;
    }
    getVector() {
      const innerRotate = this.rotate - 90;
      return {
        x: Math.cos(innerRotate * Math.PI / 180) * 30,
        y: Math.sin(innerRotate * Math.PI / 180) * 30
      };
    }
  }
  const _Zuma = class _Zuma {
    constructor(data) {
      __publicField(this, 'updateScore');
      __publicField(this, 'updateFinal');
      __publicField(this, 'width');
      __publicField(this, 'height');
      __publicField(this, 'AllMarbleLength', 100);
      __publicField(this, 'InitMarbleLength', 20);
      __publicField(this, 'Container', createDiv(
        ['container'],
        [
          createDiv(['leaf', 'leaf-01']),
          createDiv(['leaf', 'leaf-02']),
          createDiv(['leaf', 'leaf-03']),
          createDiv(['leaf', 'leaf-04']),
          createDiv(['leaf', 'leaf-05']),
          createDiv(['leaf', 'leaf-06'])
        ]
      ));
      __publicField(this, 'Path', createElementNS('path', {}));
      __publicField(this, 'PathLength');
      __publicField(this, 'parent');
      __publicField(this, 'moveSpeed', 4);
      __publicField(this, 'autoAddMarbleCount', 0);
      __publicField(this, 'marbleDataList', []);
      __publicField(this, 'marbleBoomList', []);
      __publicField(this, 'marbleColorCount', {});
      __publicField(this, 'time');
      __publicField(this, 'moveTimes', 0);
      __publicField(this, 'colorList');
      __publicField(this, 'isStart', false);
      __publicField(this, '_isInit', false);
      __publicField(this, '_isFinal', false);
      __publicField(this, 'frame', 0);
      __publicField(this, 'input', null);
      __publicField(this, 'checkDeleteAfterTouchData', {});
      __publicField(this, 'Player');
      __publicField(this, 'playerMarble', {
        now: null,
        next: null
      });
      __publicField(this, '_score', 0);
      this.width = data.width;
      this.height = data.height;
      const svg = createElementNS('svg', {
        x: '0px',
        y: '0px',
        width: `${data.width}px`,
        height: `${data.height}px`,
        viewBox: `0 0 ${data.width} ${data.height}`
      });
      svg.appendChild(this.Path);
      this.Path.setAttributeNS(null, 'd', data.path);
      this.PathLength = this.Path.getTotalLength();
      const startHolePos = this.Path.getPointAtLength(0);
      const finalHolePos = this.Path.getPointAtLength(this.PathLength);
      const startHole = createDiv(['start-hole']);
      const finalHole = createDiv(['final-hole']);
      startHole.style.left = `${startHolePos.x}px`;
      startHole.style.top = `${startHolePos.y}px`;
      finalHole.style.left = `${finalHolePos.x}px`;
      finalHole.style.top = `${finalHolePos.y}px`;
      this.Container.appendChild(startHole);
      this.Container.appendChild(finalHole);
      this.Container.style.width = `${data.width}px`;
      this.Container.style.height = `${data.height}px`;
      this.Container.style.transform = `scale(${data.scale || 1})`;
      this.Player = new Player(data.playerPos);
      this.Player.appendTo(this.Container);
      this.colorList = [..._Zuma.DefaultColorList];
      this.colorList.forEach((color) => {
        this.marbleColorCount[color] = 0;
      });
      this.updateScore = data.updateScore;
      this.updateFinal = data.updateFinal;
    }
    get isInit() {
      return this._isInit;
    }
    set isFinal(isFinal) {
      if (this._isFinal === isFinal) return;
      this._isFinal = isFinal;
      if (this.updateFinal) this.updateFinal(this._isFinal);
    }
    get isFinal() {
      return this._isFinal;
    }
    set score(score) {
      this._score = score;
      if (this.updateScore) this.updateScore(this._score);
    }
    get score() {
      return this._score;
    }
    start() {
      if (this.isStart) return this;
      this.isStart = true;
      this.time = (/* @__PURE__ */ new Date()).getTime();
      if (!this.input) {
        this.bindEvent();
      }
      this.animation();
      return this;
    }
    stop() {
      this.isStart = false;
      cancelAnimationFrame(this.frame);
      return this;
    }
    reset() {
      this.stop();
      this._isInit = false;
      this.isFinal = false;
      this.autoAddMarbleCount = 0;
      this.score = 0;
      this.moveSpeed = 4;
      this.colorList = [..._Zuma.DefaultColorList];
      this.marbleDataList.forEach((d) => d.marble.remove());
      this.marbleBoomList.forEach((d) => d.marble.remove());
      this.marbleDataList.length = 0;
      this.marbleBoomList.length = 0;
      this.checkDeleteAfterTouchData = {};
      this.playerMarble.now = null;
      this.playerMarble.next = null;
      this.moveTimes = 0;
      this.Player.aim(0);
      this.Player.setMarbleColor('').setNextMarbleColor('');
      Object.keys(this.marbleColorCount).forEach((color) => {
        this.marbleColorCount[color] = 0;
      });
      return this;
    }
    destroy() {
      this.reset();
      if (this.parent) {
        this.parent.removeChild(this.Container);
      }
      this.input?.abort();
      this.input = null;
    }
    appendTo(parent) {
      this.parent = parent;
      this.parent.appendChild(this.Container);
      return this;
    }
    attack() {
      if (!this.Player || !this.playerMarble.now || !this.playerMarble.next) {
        return this;
      }
      const vector = this.Player.getVector();
      this.marbleBoomList.push({
        marble: this.playerMarble.now,
        speed: vector
      });
      this.playerMarble.now.appendTo(this.Container);
      this.playerMarble.now.setPosition(this.Player.X, this.Player.Y);
      this.playerMarble.now = this.playerMarble.next;
      this.playerMarble.next = this.createMarble();
      this.Player.setMarbleColor(this.playerMarble.now.Color).setNextMarbleColor(
        this.playerMarble.next.Color
      );
      return this;
    }
    init() {
      const innerTime = (/* @__PURE__ */ new Date()).getTime();
      if (this.marbleDataList.length >= this.InitMarbleLength && this.isStart) {
        this._isInit = true;
        this.moveSpeed = 20;
        this.moveTimes = this.moveSpeed;
        this.playerMarble.now = this.createMarble();
        this.playerMarble.next = this.createMarble();
        this.Player.setMarbleColor(this.playerMarble.now.Color).setNextMarbleColor(
          this.playerMarble.next.Color
        );
        return this;
      }
      if (innerTime - this.time < OneFrameTime * 4) {
        return this;
      }
      this.time = innerTime;
      this.unshiftMarble();
      return this;
    }
    moveMoveMarbleData() {
      const firstMarble = this.marbleDataList[0];
      if (!firstMarble) {
        return;
      }
      if (firstMarble.percent >= 0.99) {
        this.score -= 1;
        this.removeMarbleFromDataList(firstMarble.marble);
      }
      const moveNum = Marble.Size / this.moveSpeed;
      firstMarble.percent += moveNum / this.PathLength;
      const pos = this.Path.getPointAtLength(firstMarble.percent * this.PathLength);
      firstMarble.marble.setPosition(pos.x, pos.y);
      let prevMarble = firstMarble;
      const deleteList = [];
      for (let i = 1; i < this.marbleDataList.length; i++) {
        const marbleData = this.marbleDataList[i];
        if (marbleData.percent >= 0.99) {
          this.score -= 1;
          this.removeMarbleFromDataList(marbleData.marble, i);
          continue;
        }
        const overlap = prevMarble.marble.overlap(marbleData.marble);
        if (overlap > 0 || prevMarble.percent > marbleData.percent) {
          if (this.checkDeleteAfterTouchData[marbleData.marble.ID]) {
            delete this.checkDeleteAfterTouchData[marbleData.marble.ID];
            if (marbleData.marble.Color === prevMarble.marble.Color) {
              const list = this.getNeerSameMarble(marbleData.marble);
              if (list.length >= 3) {
                this.score += burnScore(list.length);
                deleteList.push(...list);
              }
            }
          }
          if (prevMarble.percent > marbleData.percent) {
            marbleData.percent = prevMarble.percent + Marble.Size / this.PathLength;
          } else {
            marbleData.percent += overlap / this.PathLength;
          }
        } else if (overlap < -5 && marbleData.percent > prevMarble.percent) {
          if (overlap < -Marble.Size) {
            this.checkDeleteAfterTouchData[marbleData.marble.ID] = true;
          }
          const moveNum2 = Marble.Size / this.moveSpeed * 4;
          marbleData.percent -= moveNum2 / this.PathLength;
        }
        const pos2 = this.Path.getPointAtLength(marbleData.percent * this.PathLength);
        marbleData.marble.setPosition(pos2.x, pos2.y);
        prevMarble = marbleData;
      }
      deleteList.forEach((marble) => {
        this.removeMarbleFromDataList(marble);
      });
    }
    moveMoveMarbleBoom() {
      if (!this.marbleBoomList.length) {
        return;
      }
      const marbleDataList = this.marbleDataList;
      const deleteData = [];
      this.marbleBoomList.forEach((data) => {
        data.marble.setPosition(
          data.marble.x + data.speed.x,
          data.marble.y + data.speed.y
        );
        for (let i = 0; i < marbleDataList.length; i++) {
          const marbleData = marbleDataList[i];
          const overlap = data.marble.overlap(marbleData.marble);
          if (overlap > 5) {
            if (data.marble.Color === marbleData.marble.Color) {
              const sameList = this.getNeerSameMarble(marbleData.marble);
              if (sameList.length >= 2) {
                this.score += burnScore(sameList.length + 1);
                sameList.forEach((marble) => {
                  this.removeMarbleFromDataList(marble);
                });
                deleteData.push({ ...data, isMove: false });
                return;
              }
            }
            this.addMarbleToNeer(data.marble, marbleData);
            deleteData.push({ ...data, isMove: true });
            return;
          }
        }
        if (Math.abs(data.marble.x) > this.width || Math.abs(data.marble.y) > this.height) {
          deleteData.push({ ...data, isMove: false });
        }
      });
      deleteData.forEach((date) => {
        const index = this.marbleBoomList.findIndex(
          (d) => d.marble.ID === date.marble.ID
        );
        this.marbleBoomList.splice(index, 1);
        if (!date.isMove) {
          date.marble.remove();
          this.marbleColorCount[date.marble.Color]--;
        }
      });
    }
    removeMarbleFromDataList(marble, index = this.marbleDataList.findIndex((d) => d.marble.ID === marble.ID)) {
      delete this.checkDeleteAfterTouchData[marble.ID];
      this.marbleDataList[index].marble.remove();
      this.marbleDataList.splice(index, 1);
      this.marbleColorCount[marble.Color]--;
      return this;
    }
    addMarbleToNeer(marble, target) {
      const index = this.marbleDataList.findIndex(
        (d) => d.marble.ID === target.marble.ID
      );
      const prevPos = this.Path.getPointAtLength(
        (target.percent - Marble.Size / this.PathLength) * this.PathLength
      );
      const nextPos = this.Path.getPointAtLength(
        (target.percent + Marble.Size / this.PathLength) * this.PathLength
      );
      const prevGap = (prevPos.x - marble.x) ** 2 + (prevPos.y - marble.y) ** 2;
      const nextGap = (nextPos.x - marble.x) ** 2 + (nextPos.y - marble.y) ** 2;
      if (prevGap < nextGap) {
        this.marbleDataList.splice(index - 1, 0, {
          marble,
          percent: target.percent - Marble.Size / this.PathLength / 2
        });
      } else {
        this.marbleDataList.splice(index, 0, {
          marble,
          percent: target.percent + Marble.Size / this.PathLength / 2
        });
      }
      return this;
    }
    createMarble() {
      const marble = new Marble({ color: this.getColor() });
      this.marbleColorCount[marble.Color]++;
      return marble;
    }
    unshiftMarble() {
      const marble = this.createMarble();
      marble.appendTo(this.Container);
      this.marbleDataList.unshift({
        marble,
        percent: 0
      });
      this.autoAddMarbleCount++;
      return this;
    }
    getColor() {
      const index = ~~(Math.random() * this.colorList.length);
      const color = this.colorList[index];
      if (this.marbleColorCount[color] || this.colorList.length === 1 || !this.isInit) {
        return color;
      }
      this.colorList.splice(index, 1);
      return this.getColor();
    }
    getNeerSameMarble(marble) {
      let checkMarble;
      const index = this.marbleDataList.findIndex(
        (ele) => ele.marble.ID === marble.ID
      );
      const neerList = [marble];
      checkMarble = marble;
      for (let i = index + 1; i < this.marbleDataList.length; i++) {
        const nowMarble = this.marbleDataList[i].marble;
        if (nowMarble.Color === checkMarble.Color && nowMarble.overlap(checkMarble) > Marble.Size / -10) {
          checkMarble = nowMarble;
          neerList.push(nowMarble);
        } else {
          break;
        }
      }
      checkMarble = marble;
      for (let i = index - 1; i >= 0; i--) {
        const nowMarble = this.marbleDataList[i].marble;
        if (nowMarble.Color === checkMarble.Color && nowMarble.overlap(checkMarble) > Marble.Size / -10) {
          checkMarble = nowMarble;
          neerList.push(nowMarble);
        } else {
          break;
        }
      }
      return neerList;
    }
    animation() {
      if (!this.isStart) {
        return;
      }
      this.frame = requestAnimationFrame(() => this.animation());
      if (!this.isInit) {
        this.init().moveMoveMarbleData();
        return;
      }
      const innerTime = (/* @__PURE__ */ new Date()).getTime();
      if (innerTime - this.time < OneFrameTime) {
        return;
      }
      this.time = innerTime;
      if (this.moveTimes === this.moveSpeed && this.autoAddMarbleCount < this.AllMarbleLength) {
        this.unshiftMarble();
        this.moveTimes = 0;
      }
      this.moveMoveMarbleBoom();
      this.moveMoveMarbleData();
      this.moveTimes++;
      if (this.marbleDataList.length === 0) {
        this.isFinal = true;
      }
    }
    canPlay() {
      return this.isStart && !this.isFinal && this.isInit;
    }
    swapColor() {
      if (!this.canPlay() || !this.playerMarble.now || !this.playerMarble.next) return;
      [this.playerMarble.now, this.playerMarble.next] = [this.playerMarble.next, this.playerMarble.now];
      this.Player.setMarbleColor(this.playerMarble.now.Color).setNextMarbleColor(this.playerMarble.next.Color);
    }
    bindEvent() {
      this.input = new AbortController();
      const options = { signal: this.input.signal };
      this.Container.addEventListener('pointermove', event => {
        if (this.canPlay() && event.pointerType !== 'touch') this.Player.lookAt(event.clientX, event.clientY);
      }, options);
      this.Container.addEventListener('click', event => {
        if (!this.canPlay() || event.button !== 0 || !event.detail) return;
        this.Container.focus({ preventScroll: true });
        this.Player.lookAt(event.clientX, event.clientY);
        this.attack();
      }, options);
      this.Container.addEventListener('contextmenu', event => {
        if (!this.canPlay() || event.button !== 2) return;
        event.preventDefault();
        this.swapColor();
      }, options);
      this.Container.addEventListener('keydown', event => {
        if (!this.canPlay() || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
          event.preventDefault();
          this.Player.aim(this.Player.rotate + (event.code === 'ArrowLeft' ? -6 : 6));
        } else if (event.code === 'Enter' || event.code === 'Space') {
          event.preventDefault();
          if (!event.repeat) {
            if (event.code === 'Enter') this.attack();
            else this.swapColor();
          }
        }
      }, options);
    }
  };
  __publicField(_Zuma, 'DefaultColorList', [
    '#0C3406',
    '#077187',
    '#74A57F',
    '#ABD8CE',
    '#E4C5AF'
  ]);
  let Zuma = _Zuma;
  const getAccessToken = () => {
    try {
      return JSON.parse(localStorage.getItem('accessToken') || 'null');
    } catch {
      return null;
    }
  };
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    '\'': '&#39;'
  })[c]);
  const renderLeaderboard = (items) => {
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    list.innerHTML = (items || []).slice(0, 10).map((row, i) => `
      <li>
        <span class="rank">${i + 1}.</span>
        <span class="name">${escapeHtml(row.name || '—')}</span>
        <span class="pts">${Number(row.score) || 0}</span>
      </li>
    `).join('');
  };
  const GAME = 'zuma';
  const fetchLeaderboard = async () => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await fetch(`/spa/api/rest/leaderboard?game=${GAME}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = await res.json();
      renderLeaderboard(data.items);
    } catch {
    }
  };
  const submitScore = async (score, popup) => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await fetch('/spa/api/rest/leaderboard', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ score, game: GAME })
      });
      if (!res.ok) return;
      const data = await res.json();
      renderLeaderboard(data.items);
      const recordEl = popup?.querySelector('.record');
      if (recordEl) recordEl.hidden = !data.newRecord;
    } catch {
    }
  };
  window.onload = () => {
    const scoreDOM = document.body.querySelector(
      '#score .num'
    );
    const startPopup = document.body.querySelector(
      '#start'
    );
    const stopPopup = document.body.querySelector(
      '#stop'
    );
    const finalPopup = document.body.querySelector(
      '#final'
    );
    const finalNum = finalPopup.querySelector('.num');
    const controls = document.getElementById('game-controls');
    const leaderboard = document.getElementById('leaderboard');
    const setPopup = (popup, active) => {
      popup.classList.toggle('active', active);
      popup.inert = !active;
    };
    const setPlaying = active => {
      zumaGame.Container.inert = !active;
      controls.hidden = !active;
      if (active) {
        leaderboard.open = false;
        zumaGame.Container.focus({ preventScroll: true });
      }
    };
    fetchLeaderboard();
    const zumaGame = new Zuma({
      width: 1200,
      height: 800,
      scale: 0.7,
      path: `M235.5-36.5c0,0-129,157.858-143,381.918c-6.6,105.632,47,236.043,159,295.679s338.566,101.881,547,64.404
    c199-35.781,312.016-164.676,313-266c1-103-34-221.816-200-278.044c-142.542-48.282-346.846-37.455-471,31.044
    c-116,64-154.263,213.533-81,304.619c92,114.381,410,116.381,476,2.891c62.975-108.289-40-203.51-158-206.51`,
      playerPos: { x: 550, y: 400 },
      updateScore: (score) => {
        scoreDOM.innerHTML = `${score}`;
      },
      updateFinal: (isFinal) => {
        if (isFinal) {
          zumaGame.stop();
          setPlaying(false);
          finalPopup.querySelector('.record').hidden = true;
          setPopup(finalPopup, true);
          finalNum.innerHTML = `${zumaGame.score}`;
          finalPopup.querySelector('button').focus({ preventScroll: true });
          submitScore(zumaGame.score, finalPopup);
        }
      }
    });
    zumaGame.appendTo(document.body);
    const field = zumaGame.Container;
    field.tabIndex = 0;
    field.setAttribute('role', 'group');
    field.setAttribute('aria-label', 'Игровое поле Лягуша');
    setPlaying(false);
    const fitBoard = () => {
      const scale = Math.min(.7, (innerWidth - 16) / zumaGame.width, Math.max(1, innerHeight - 104) / zumaGame.height);
      field.style.transform = `scale(${scale})`;
    };
    fitBoard();
    window.addEventListener('resize', fitBoard);

    const resume = (popup, restart = false) => {
      setPopup(popup, false);
      if (restart) zumaGame.reset();
      zumaGame.start();
      setPlaying(true);
    };
    const pause = (focus) => {
      if (!zumaGame.isStart || zumaGame.isFinal) return;
      zumaGame.stop();
      setPlaying(false);
      setPopup(stopPopup, true);
      if (focus) stopPopup.querySelector('#start-btn').focus({ preventScroll: true });
    };
    startPopup.querySelector('button').addEventListener('click', () => resume(startPopup));
    document.getElementById('start-btn').addEventListener('click', () => resume(stopPopup));
    document.getElementById('reset-btn').addEventListener('click', () => resume(stopPopup, true));
    finalPopup.querySelector('button').addEventListener('click', () => resume(finalPopup, true));
    document.getElementById('swap-btn').addEventListener('click', () => zumaGame.swapColor());
    document.getElementById('pause-btn').addEventListener('click', () => pause(true));
    window.addEventListener('keydown', event => {
      if (event.code !== 'Escape' || event.repeat || event.defaultPrevented) return;
      if (leaderboard.open) {
        leaderboard.open = false;
        leaderboard.querySelector('summary').focus();
      } else if (zumaGame.isStart && !zumaGame.isFinal) {
        pause(true);
      } else if (!stopPopup.inert) {
        resume(stopPopup);
      } else {
        return;
      }
      event.preventDefault();
    });
    window.addEventListener('blur', () => pause(false));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause(false);
    });
  };
})();
