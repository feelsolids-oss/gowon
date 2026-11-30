(function () {
  const {
    CONST,
    MAPS,
    MAP_ORDER,
    TOWERS,
    TOWER_ORDER,
    ENEMIES,
    ENCYCLOPEDIA,
    getWaveDef,
    computeBlockedTiles,
    getPathPixelPoints,
    SoundManager,
    JinanRenderer,
  } = window.JinanTD;

  const STORAGE_KEY = 'jinan_td_cleared_maps_v1';

  const TARGET_MODES = [
    { id: 'first', label: '선두 우선' },
    { id: 'strong', label: '체력 높음' },
    { id: 'close', label: '가까운 적' },
  ];

  class Tower {
    constructor(col, row, type) {
      this.col = col;
      this.row = row;
      this.x = col * CONST.TILE + CONST.TILE / 2;
      this.y = row * CONST.TILE + CONST.TILE / 2;
      this.type = type;
      this.level = 0;
      this.totalSpent = TOWERS[type].cost;
      this.cooldown = 0;
      this.angle = 0;
      this.recoil = 0;
      this.kills = 0;
      this.targetModeIdx = 0;
      this.buffMultiplier = 1;
      this.dmgBuffMultiplier = 1;
    }

    getDef() {
      return TOWERS[this.type];
    }

    getStats() {
      return TOWERS[this.type].levels[this.level];
    }

    getRange() {
      return this.getStats().range;
    }

    getEffectiveDamage() {
      return Math.round(this.getStats().damage * this.dmgBuffMultiplier);
    }

    getEffectiveFireRate() {
      return this.getStats().fireRate * this.buffMultiplier;
    }

    getUpgradeCost() {
      return this.getStats().upgradeCost || 0;
    }

    getSellValue() {
      return Math.round(this.totalSpent * 0.7);
    }

    getTargetMode() {
      return TARGET_MODES[this.targetModeIdx];
    }
  }

  class Enemy {
    constructor(type, pathPoints, hpScale = 1, startWpIndex = 1, startPos = null, startDist = 0) {
      const def = ENEMIES[type];
      this.type = type;
      this.def = def;
      this.maxHp = Math.round(def.hp * hpScale);
      this.hp = this.maxHp;
      this.baseSpeed = def.speed;
      this.reward = def.reward;
      this.damage = def.damage;
      this.radius = def.radius;
      this.isBoss = !!def.isBoss;

      this.wpIndex = startWpIndex;
      this.x = startPos ? startPos.x : pathPoints[0].x;
      this.y = startPos ? startPos.y : pathPoints[0].y;
      this.distTraveled = startDist;
      this.facingLeft = false;

      this.slowFactor = 1;
      this.slowTimer = 0;
      this.stunTimer = 0;
      this.hitFlash = 0;
      this.dead = false;
      this.reachedEnd = false;
      this.seed = Math.random() * 10;
    }
  }

  class JinanGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.renderer = new JinanRenderer(this.canvas);
      this.sound = new SoundManager();

      this.clearedMaps = this.loadClearedMaps();
      this.selectedMapId = 'maisan';
      this.activeBookTab = 'specialties';

      this.started = true;
      this.paused = false;
      this.bookOpen = false;
      this.gameOver = false;
      this.endlessMode = false;
      this.speedMult = 1;
      this.autoWave = false;
      this.autoWaveTimer = 0;

      this.time = 0;
      this.lastFrameTime = performance.now();

      this.resetState('maisan');
      this.cacheDOM();
      this.buildMapSelectorUI();
      this.buildShopUI();
      this.renderEncyclopedia();
      this.bindEvents();
      this.updateHUD();
      this.updateInspector();
      this.updateWavePreview();

      requestAnimationFrame((t) => this.loop(t));
    }

    loadClearedMaps() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return new Set(JSON.parse(raw));
      } catch (e) {}
      return new Set();
    }

    saveClearedMap(mapId) {
      this.clearedMaps.add(mapId);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.clearedMaps]));
      } catch (e) {}
      this.buildMapSelectorUI();
      this.renderEncyclopedia();
    }

    cacheDOM() {
      this.el = {
        lives: document.getElementById('hud-lives'),
        coins: document.getElementById('hud-coins'),
        wave: document.getElementById('hud-wave'),
        waveMax: document.getElementById('hud-wave-max'),
        mapCornerBadge: document.getElementById('map-corner-badge'),

        btnSkillSpa: document.getElementById('btn-skill-spa'),
        skillSpaCd: document.getElementById('skill-spa-cd'),
        btnSkillPagoda: document.getElementById('btn-skill-pagoda'),
        skillPagodaCd: document.getElementById('skill-pagoda-cd'),

        btnWave: document.getElementById('btn-wave'),
        btnBook: document.getElementById('btn-encyclopedia'),
        btnCloseBook: document.getElementById('btn-close-book'),
        btnCloseMaps: document.getElementById('btn-close-maps'),
        btnAuto: document.getElementById('btn-auto'),
        btnSpeed: document.getElementById('btn-speed'),
        btnPause: document.getElementById('btn-pause'),
        btnSound: document.getElementById('btn-sound'),
        btnMenu: document.getElementById('btn-menu'),

        wavePreview: document.getElementById('wave-preview'),
        wavePreviewList: document.getElementById('wave-preview-list'),
        bossBarWrap: document.getElementById('boss-bar-wrap'),
        bossName: document.getElementById('boss-name'),
        bossHpText: document.getElementById('boss-hp-text'),
        bossBarFill: document.getElementById('boss-bar-fill'),
        toast: document.getElementById('toast'),

        startOverlay: document.getElementById('start-overlay'),
        pauseOverlay: document.getElementById('pause-overlay'),
        resultOverlay: document.getElementById('result-overlay'),
        bookOverlay: document.getElementById('book-overlay'),
        bookContent: document.getElementById('book-content'),
        mapSelector: document.getElementById('map-selector'),

        btnStartGame: document.getElementById('btn-start-game'),
        btnResume: document.getElementById('btn-resume'),
        btnRestartPause: document.getElementById('btn-restart-pause'),
        btnRetry: document.getElementById('btn-retry'),
        btnToMaps: document.getElementById('btn-to-maps'),
        btnEndless: document.getElementById('btn-endless'),

        resultEmoji: document.getElementById('result-emoji'),
        resultTitle: document.getElementById('result-title'),
        resultDesc: document.getElementById('result-desc'),
        resWave: document.getElementById('res-wave'),
        resKills: document.getElementById('res-kills'),
        resLives: document.getElementById('res-lives'),

        towerShop: document.getElementById('tower-shop'),
        inspBox: document.getElementById('inspector-box'),
        inspDetail: document.getElementById('inspector-detail'),
        inspEmoji: document.getElementById('insp-emoji'),
        inspName: document.getElementById('insp-name'),
        inspLevel: document.getElementById('insp-level'),
        inspRole: document.getElementById('insp-role'),
        inspDmg: document.getElementById('insp-dmg'),
        inspRange: document.getElementById('insp-range'),
        inspRate: document.getElementById('insp-rate'),
        inspKills: document.getElementById('insp-kills'),
        inspSpecial: document.getElementById('insp-special'),
        btnTargetMode: document.getElementById('btn-target-mode'),
        btnUpgrade: document.getElementById('btn-upgrade'),
        btnSell: document.getElementById('btn-sell'),
        inspSellVal: document.getElementById('insp-sell-val'),
        btnCloseInsp: document.getElementById('btn-close-insp'),
      };
    }

    resetState(mapId) {
      this.selectedMapId = mapId;
      this.mapDef = MAPS[mapId];
      this.pathPoints = getPathPixelPoints(this.mapDef);
      this.blockedTiles = computeBlockedTiles(this.mapDef);

      this.lives = this.mapDef.startLives;
      this.maxLives = this.mapDef.startLives;
      this.coins = this.mapDef.startCoins;
      this.wave = 0;
      this.totalKills = 0;
      this.waveActive = false;
      this.spawnQueue = [];
      this.spawnTimer = 0;

      this.towers = [];
      this.enemies = [];
      this.projectiles = [];
      this.particles = [];
      this.floatingTexts = [];

      this.placingType = null;
      this.selectedTower = null;
      this.hoverTile = null;

      this.spaCooldown = 0;
      this.pagodaCooldown = 0;
      this.spaFlash = 0;
      this.pagodaFlash = 0;
      this.houseShake = 0;

      this.gameOver = false;
      this.paused = false;
      this.endlessMode = false;
      this.autoWaveTimer = 0;
    }

    buildMapSelectorUI() {
      this.el.mapSelector.innerHTML = '';
      for (const id of MAP_ORDER) {
        const m = MAPS[id];
        const cleared = this.clearedMaps.has(id);
        const btn = document.createElement('button');
        btn.className = `map-card${id === this.selectedMapId ? ' selected' : ''}`;
        btn.dataset.map = id;
        btn.innerHTML = `
          <div>
            <span class="map-badge ${m.badgeClass}">${m.badge}</span>
            ${cleared ? '<span class="map-cleared-tag">🏅 수호 완료</span>' : ''}
          </div>
          <div class="map-icon">${m.icon}</div>
          <div class="map-name">${m.name}</div>
          <div class="map-desc">${m.subtitle}<br/>목표: <strong>${m.goalName}</strong></div>
        `;
        btn.addEventListener('click', () => {
          this.selectedMapId = id;
          this.resetState(id);
          this.buildMapSelectorUI();
          this.updateHUD();
          this.updateWavePreview();
        });
        this.el.mapSelector.appendChild(btn);
      }
    }

    buildShopUI() {
      this.el.towerShop.innerHTML = '';
      this.shopButtons = {};

      for (const id of TOWER_ORDER) {
        const def = TOWERS[id];
        const btn = document.createElement('button');
        btn.className = 'shop-item';
        btn.dataset.tower = id;
        btn.innerHTML = `
          <div class="shop-avatar" style="background:${def.bgColor}">
            <span class="shop-hotkey">${def.hotkey}</span>
            <span>${def.emoji}</span>
          </div>
          <div class="shop-info">
            <div class="shop-top">
              <span class="shop-name">${def.name}</span>
              <span class="shop-cost">🪙 ${def.cost}</span>
            </div>
            <div class="shop-desc">${def.shortDesc}</div>
          </div>
        `;
        btn.addEventListener('click', () => this.togglePlaceMode(id));
        this.el.towerShop.appendChild(btn);
        this.shopButtons[id] = btn;
      }
    }

    renderEncyclopedia() {
      const tab = this.activeBookTab;
      this.el.bookContent.innerHTML = '';

      if (tab === 'specialties') {
        for (const item of ENCYCLOPEDIA.specialties) {
          const card = document.createElement('div');
          card.className = 'book-item';
          card.innerHTML = `
            <div class="book-item-top">
              <div class="book-item-emoji">${item.emoji}</div>
              <div>
                <div class="book-item-name">${item.name}</div>
                <div class="book-item-tag">${item.tag}</div>
              </div>
            </div>
            <div class="book-item-desc">${item.desc}</div>
            <div class="book-item-role">${item.gameRole}</div>
          `;
          this.el.bookContent.appendChild(card);
        }
      } else {
        for (const item of ENCYCLOPEDIA.landmarks) {
          const cleared = this.clearedMaps.has(item.mapId);
          const card = document.createElement('div');
          card.className = 'book-item';
          card.innerHTML = `
            <div class="book-item-top">
              <div class="book-item-emoji">${item.emoji}</div>
              <div>
                <div class="book-item-name">${item.name}</div>
                <div class="book-item-tag">${item.tag}</div>
              </div>
            </div>
            <div class="book-item-desc">${item.desc}</div>
            ${cleared ? '<div class="book-stamp">🏅 수호 스탬프 획득!</div>' : '<div class="book-item-role">해당 관광지 스테이지를 클리어해 스탬프를 모아보세요!</div>'}
          `;
          this.el.bookContent.appendChild(card);
        }
      }
    }

    toggleBook(open) {
      this.bookOpen = typeof open === 'boolean' ? open : !this.bookOpen;
      this.el.bookOverlay.classList.toggle('hidden', !this.bookOpen);
      if (this.bookOpen) this.renderEncyclopedia();
    }

    bindEvents() {
      this.el.btnStartGame.addEventListener('click', () => {
        this.sound.ensureContext();
        this.sound.waveStart();
        this.resetState(this.selectedMapId);
        this.started = true;
        this.el.startOverlay.classList.add('hidden');
        this.updateHUD();
        this.updateInspector();
        this.updateWavePreview();
      });

      this.el.btnCloseMaps.addEventListener('click', () => {
        this.started = true;
        this.el.startOverlay.classList.add('hidden');
      });

      this.el.mapCornerBadge.addEventListener('click', () => {
        this.started = false;
        this.paused = false;
        this.el.pauseOverlay.classList.add('hidden');
        this.el.startOverlay.classList.remove('hidden');
        this.buildMapSelectorUI();
      });

      this.el.btnWave.addEventListener('click', () => this.startNextWave());
      this.el.btnSkillSpa.addEventListener('click', () => this.triggerSpaSkill());
      this.el.btnSkillPagoda.addEventListener('click', () => this.triggerPagodaSkill());

      this.el.btnBook.addEventListener('click', () => this.toggleBook(true));
      this.el.btnCloseBook.addEventListener('click', () => this.toggleBook(false));

      document.querySelectorAll('.book-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.book-tab').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.activeBookTab = btn.dataset.tab;
          this.renderEncyclopedia();
        });
      });

      this.el.btnAuto.addEventListener('click', () => {
        this.autoWave = !this.autoWave;
        this.el.btnAuto.classList.toggle('active', this.autoWave);
        this.showToast(this.autoWave ? '🔄 자동 웨이브가 켜졌어요!' : '🔄 자동 웨이브가 꺼졌어요.');
      });

      this.el.btnSpeed.addEventListener('click', () => {
        this.speedMult = this.speedMult === 1 ? 2 : 1;
        this.el.btnSpeed.textContent = `⏩ ${this.speedMult}x`;
        this.el.btnSpeed.classList.toggle('active', this.speedMult === 2);
      });

      this.el.btnPause.addEventListener('click', () => this.togglePause());
      this.el.btnResume.addEventListener('click', () => this.togglePause(false));
      this.el.btnRestartPause.addEventListener('click', () => {
        this.resetState(this.selectedMapId);
        this.started = true;
        this.el.pauseOverlay.classList.add('hidden');
        this.updateHUD();
        this.updateInspector();
        this.updateWavePreview();
      });

      this.el.btnSound.addEventListener('click', () => {
        this.sound.enabled = !this.sound.enabled;
        this.el.btnSound.textContent = this.sound.enabled ? '🔊' : '🔇';
        this.el.btnSound.classList.toggle('active', this.sound.enabled);
      });

      this.el.btnMenu.addEventListener('click', () => {
        this.started = false;
        this.paused = false;
        this.bookOpen = false;
        this.el.pauseOverlay.classList.add('hidden');
        this.el.resultOverlay.classList.add('hidden');
        this.el.bookOverlay.classList.add('hidden');
        this.el.startOverlay.classList.remove('hidden');
        this.buildMapSelectorUI();
      });

      this.el.btnRetry.addEventListener('click', () => {
        this.resetState(this.selectedMapId);
        this.started = true;
        this.el.resultOverlay.classList.add('hidden');
        this.updateHUD();
        this.updateInspector();
        this.updateWavePreview();
      });

      this.el.btnToMaps.addEventListener('click', () => {
        this.started = false;
        this.el.resultOverlay.classList.add('hidden');
        this.el.startOverlay.classList.remove('hidden');
        this.buildMapSelectorUI();
      });

      this.el.btnEndless.addEventListener('click', () => {
        this.endlessMode = true;
        this.gameOver = false;
        this.el.resultOverlay.classList.add('hidden');
        this.updateHUD();
        this.updateWavePreview();
        this.showToast('♾️ 진안고원 무한 모드 시작!');
      });

      this.el.btnUpgrade.addEventListener('click', () => this.upgradeSelectedTower());
      this.el.btnSell.addEventListener('click', () => this.sellSelectedTower());
      this.el.btnTargetMode.addEventListener('click', () => {
        if (!this.selectedTower) return;
        this.selectedTower.targetModeIdx = (this.selectedTower.targetModeIdx + 1) % TARGET_MODES.length;
        this.updateInspector();
      });
      this.el.btnCloseInsp.addEventListener('click', () => {
        this.selectedTower = null;
        this.updateInspector();
      });

      this.canvas.addEventListener('mousemove', (e) => {
        const pt = this.getCanvasCoords(e);
        const col = Math.floor(pt.x / CONST.TILE);
        const row = Math.floor(pt.y / CONST.TILE);
        if (col >= 0 && col < CONST.COLS && row >= 0 && row < CONST.ROWS) {
          this.hoverTile = { col, row };
        } else {
          this.hoverTile = null;
        }
      });

      this.canvas.addEventListener('mouseleave', () => {
        this.hoverTile = null;
      });

      this.canvas.addEventListener('click', (e) => {
        if (!this.started || this.paused || this.bookOpen || this.gameOver) return;
        const pt = this.getCanvasCoords(e);
        const col = Math.floor(pt.x / CONST.TILE);
        const row = Math.floor(pt.y / CONST.TILE);
        if (col < 0 || col >= CONST.COLS || row < 0 || row >= CONST.ROWS) return;
        this.handleTileClick(col, row);
      });

      this.canvas.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.placingType = null;
        this.selectedTower = null;
        this.updateShopHighlight();
        this.updateInspector();
      });

      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.bookOpen) {
          this.toggleBook(false);
          return;
        }
        if (!this.started || this.bookOpen || this.gameOver) return;
        if (e.key >= '1' && e.key <= '6') {
          const idx = Number(e.key) - 1;
          if (TOWER_ORDER[idx]) this.togglePlaceMode(TOWER_ORDER[idx]);
        } else if (e.key === 'Escape') {
          this.placingType = null;
          this.selectedTower = null;
          this.updateShopHighlight();
          this.updateInspector();
        } else if (e.key === ' ') {
          e.preventDefault();
          this.triggerSpaSkill();
        } else if (e.key.toLowerCase() === 'b') {
          this.triggerPagodaSkill();
        } else if (e.key === 'Enter') {
          if (!this.waveActive) this.startNextWave();
        } else if (e.key.toLowerCase() === 'p') {
          this.togglePause();
        } else if (e.key.toLowerCase() === 'u') {
          this.upgradeSelectedTower();
        }
      });
    }

    getCanvasCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * CONST.WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * CONST.HEIGHT,
      };
    }

    canPlaceAt(col, row) {
      if (col < 0 || col >= CONST.COLS || row < 0 || row >= CONST.ROWS) return false;
      if (this.blockedTiles.has(`${col},${row}`)) return false;
      if (this.towers.some((t) => t.col === col && t.row === row)) return false;
      return true;
    }

    togglePlaceMode(type) {
      if (!this.started || this.gameOver || this.bookOpen) return;
      if (this.placingType === type) {
        this.placingType = null;
      } else {
        const cost = TOWERS[type].cost;
        if (this.coins < cost) {
          this.sound.error();
          this.showToast(`🪙 진안고원 코인이 부족해요! (${cost} 필요)`);
          return;
        }
        this.placingType = type;
        this.selectedTower = null;
      }
      this.updateShopHighlight();
      this.updateInspector();
    }

    handleTileClick(col, row) {
      const existing = this.towers.find((t) => t.col === col && t.row === row);

      if (this.placingType) {
        if (existing) {
          this.placingType = null;
          this.selectedTower = existing;
          this.updateShopHighlight();
          this.updateInspector();
          return;
        }
        if (!this.canPlaceAt(col, row)) {
          this.sound.error();
          this.showToast('🌱 초록 잔디 위에만 배치할 수 있어요!');
          return;
        }
        const def = TOWERS[this.placingType];
        if (this.coins < def.cost) {
          this.sound.error();
          this.showToast('🪙 진안고원 코인이 부족해요!');
          return;
        }
        this.coins -= def.cost;
        const tower = new Tower(col, row, this.placingType);
        this.towers.push(tower);
        this.recalculateAuras();
        this.sound.place();
        this.spawnBurst(tower.x, tower.y, '#c2f29b', 10);
        this.addFloatingText(tower.x, tower.y - 20, `${def.emoji} 배치!`, '#fff6cc', false);

        if (this.coins < def.cost) {
          this.placingType = null;
        }
        this.selectedTower = tower;
        this.updateHUD();
        this.updateShopHighlight();
        this.updateInspector();
        return;
      }

      this.selectedTower = existing || null;
      this.updateInspector();
    }

    recalculateAuras() {
      for (const t of this.towers) {
        t.buffMultiplier = 1;
        t.dmgBuffMultiplier = 1;
      }

      for (const src of this.towers) {
        if (src.type === 'shiitake') {
          const range = src.getRange();
          const boost = src.getStats().auraBoost || 0;
          for (const t of this.towers) {
            if (t === src) continue;
            if (Math.hypot(t.x - src.x, t.y - src.y) <= range) {
              t.buffMultiplier = Math.min(1.75, t.buffMultiplier + boost);
            }
          }
        } else if (src.type === 'redginseng') {
          const range = src.getRange();
          const dmgBoost = src.getStats().dmgAura || 0;
          for (const t of this.towers) {
            if (t === src) continue;
            if (Math.hypot(t.x - src.x, t.y - src.y) <= range) {
              t.dmgBuffMultiplier = Math.min(1.65, t.dmgBuffMultiplier + dmgBoost);
            }
          }
        }
      }
    }

    upgradeSelectedTower() {
      const t = this.selectedTower;
      if (!t) return;
      const cost = t.getUpgradeCost();
      if (!cost) return;
      if (this.coins < cost) {
        this.sound.error();
        this.showToast(`🪙 업그레이드 코인이 부족해요! (${cost} 필요)`);
        return;
      }
      this.coins -= cost;
      t.totalSpent += cost;
      t.level += 1;
      this.recalculateAuras();
      this.sound.upgrade();
      this.spawnBurst(t.x, t.y, '#ffe066', 16);
      this.particles.push({
        kind: 'ring',
        x: t.x,
        y: t.y,
        startR: 12,
        endR: 48,
        life: 0.4,
        maxLife: 0.4,
        color: '#ffcf40',
      });
      this.addFloatingText(t.x, t.y - 26, `⬆️ Lv.${t.level + 1}!`, '#ffe875', true);
      this.updateHUD();
      this.updateInspector();
    }

    sellSelectedTower() {
      const t = this.selectedTower;
      if (!t) return;
      const val = t.getSellValue();
      this.coins += val;
      this.towers = this.towers.filter((item) => item !== t);
      this.selectedTower = null;
      this.recalculateAuras();
      this.sound.sell();
      this.spawnBurst(t.x, t.y, '#ffe599', 10);
      this.addFloatingText(t.x, t.y - 14, `+${val} 🪙`, '#ffe066', false);
      this.updateHUD();
      this.updateInspector();
    }

    togglePause(forceVal) {
      if (!this.started || this.gameOver) return;
      this.paused = typeof forceVal === 'boolean' ? forceVal : !this.paused;
      this.el.pauseOverlay.classList.toggle('hidden', !this.paused);
      this.el.btnPause.classList.toggle('active', this.paused);
    }

    startNextWave() {
      if (!this.started || this.gameOver || this.waveActive) return;
      if (!this.endlessMode && this.wave >= CONST.MAX_BASE_WAVES) return;

      this.wave += 1;
      this.waveActive = true;
      this.autoWaveTimer = 0;

      const waveDef = getWaveDef(this.wave);
      this.spawnQueue = [];
      let cursor = 0.2;
      const baseHpScale = 1 + (this.wave - 1) * 0.1;

      for (const g of waveDef.groups) {
        cursor += g.delay || 0;
        const scale = g.hpScale ? g.hpScale : baseHpScale;
        for (let i = 0; i < g.count; i++) {
          this.spawnQueue.push({
            time: cursor,
            type: g.type,
            hpScale: scale,
          });
          cursor += g.interval;
        }
      }
      this.spawnTimer = 0;
      this.sound.waveStart();

      const hasBoss = waveDef.groups.some((g) => g.type === 'boss');
      if (hasBoss) {
        this.showToast(`🌪️ 경고! 웨이브 ${this.wave} — 거대 태풍 구름대왕 등장!`);
      } else {
        this.showToast(`🌊 웨이브 ${this.wave} 시작!`);
      }

      this.updateHUD();
      this.updateWavePreview();
    }

    // 스킬 1: 진안홍삼스파 기운 (전체 피해 + 기절)
    triggerSpaSkill() {
      if (!this.started || this.paused || this.bookOpen || this.gameOver) return;
      if (this.spaCooldown > 0) {
        this.sound.error();
        return;
      }
      if (this.enemies.length === 0) {
        this.showToast('♨️ 침입자가 몰려올 때 홍삼스파 기운을 써보세요!');
        return;
      }

      this.spaCooldown = CONST.SPA_COOLDOWN;
      this.spaFlash = 1.0;
      this.sound.skillSpa();

      const dmg = 40 + this.wave * 10;
      for (const e of [...this.enemies]) {
        e.stunTimer = Math.max(e.stunTimer, 2.2);
        this.damageEnemy(e, dmg, null, true);
        this.spawnBurst(e.x, e.y, '#ffb366', 8);
      }
      this.showToast(`♨️ 진안홍삼스파 발동! 전체 ${dmg} 사포닌 피해 + 기절!`);
      this.updateHUD();
    }

    // 스킬 2: 마이산 돌탑 수호 (생명력 회복 + 전체 둔화)
    triggerPagodaSkill() {
      if (!this.started || this.paused || this.bookOpen || this.gameOver) return;
      if (this.pagodaCooldown > 0) {
        this.sound.error();
        return;
      }

      this.pagodaCooldown = CONST.PAGODA_COOLDOWN;
      this.pagodaFlash = 1.0;
      this.sound.skillPagoda();

      const endPt = this.pathPoints[this.pathPoints.length - 1];
      let msg = '';
      if (this.lives < this.maxLives) {
        const healed = Math.min(2, this.maxLives - this.lives);
        this.lives += healed;
        this.addFloatingText(endPt.x - 10, endPt.y - 28, `+${healed} ❤️`, '#7ef282', true);
        msg = `🪨 마이산 돌탑 결계! 생명력 +${healed} 회복`;
      } else {
        this.coins += 35;
        this.addFloatingText(endPt.x - 10, endPt.y - 28, '+35 🪙', '#ffe066', true);
        msg = '🪨 마이산 돌탑 축복! 생명력 가득 보너스 +35🪙';
      }

      for (const e of this.enemies) {
        e.slowFactor = Math.min(e.slowFactor, 0.42);
        e.slowTimer = Math.max(e.slowTimer, 3.6);
        this.spawnBurst(e.x, e.y, '#80d8ff', 6);
      }
      if (this.enemies.length > 0) msg += ' & 전체 둔화!';
      this.showToast(msg);
      this.updateHUD();
    }

    damageEnemy(enemy, amount, killerTower, isSpecial = false) {
      if (enemy.dead) return;
      enemy.hp -= amount;
      enemy.hitFlash = 0.1;

      if (isSpecial) {
        this.addFloatingText(enemy.x, enemy.y - enemy.radius - 6, `${Math.round(amount)}!`, '#ffe252', true);
      }

      if (enemy.hp <= 0) {
        enemy.dead = true;
        this.coins += enemy.reward;
        this.totalKills += 1;
        if (killerTower) killerTower.kills += 1;
        this.sound.kill();

        this.spawnBurst(enemy.x, enemy.y, enemy.def.color, enemy.isBoss ? 26 : 11);
        this.addFloatingText(enemy.x, enemy.y - 12, `+${enemy.reward}🪙`, '#ffea80', enemy.isBoss);

        if (enemy.def.splitInto) {
          for (let i = 0; i < enemy.def.splitCount; i++) {
            const offset = (i === 0 ? -1 : 1) * 10;
            const mini = new Enemy(
              enemy.def.splitInto,
              this.pathPoints,
              1 + (this.wave - 1) * 0.08,
              enemy.wpIndex,
              { x: enemy.x + offset, y: enemy.y + offset * 0.4 },
              Math.max(0, enemy.distTraveled - i * 8)
            );
            this.enemies.push(mini);
          }
        }

        if (this.selectedTower && killerTower === this.selectedTower) {
          this.updateInspector();
        }
        this.updateHUD();
      }
    }

    spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 95;
        this.particles.push({
          kind: 'dot',
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 15,
          size: 3 + Math.random() * 4,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.55,
          color,
        });
      }
    }

    addFloatingText(x, y, text, color, big = false) {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        big,
        life: big ? 0.95 : 0.72,
        maxLife: big ? 0.95 : 0.72,
      });
    }

    showToast(msg) {
      this.el.toast.textContent = msg;
      this.el.toast.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.el.toast.classList.add('hidden');
      }, 2800);
    }

    updateHUD() {
      this.el.lives.textContent = this.lives;
      this.el.coins.textContent = this.coins;
      this.el.wave.textContent = this.wave;
      this.el.waveMax.textContent = this.endlessMode ? ' / ∞' : ` / ${CONST.MAX_BASE_WAVES}`;
      this.el.mapCornerBadge.textContent = `${this.mapDef.icon} ${this.mapDef.name} ▾`;

      if (this.waveActive) {
        this.el.btnWave.disabled = true;
        this.el.btnWave.textContent = '⚔️ 방어 중...';
      } else {
        this.el.btnWave.disabled = false;
        this.el.btnWave.textContent = this.wave === 0 ? '▶ 웨이브 시작' : `▶ 웨이브 ${this.wave + 1}`;
      }

      if (this.spaCooldown > 0) {
        this.el.btnSkillSpa.classList.add('cooldown');
        this.el.skillSpaCd.textContent = `${Math.ceil(this.spaCooldown)}초`;
      } else {
        this.el.btnSkillSpa.classList.remove('cooldown');
        this.el.skillSpaCd.textContent = '준비됨';
      }

      if (this.pagodaCooldown > 0) {
        this.el.btnSkillPagoda.classList.add('cooldown');
        this.el.skillPagodaCd.textContent = `${Math.ceil(this.pagodaCooldown)}초`;
      } else {
        this.el.btnSkillPagoda.classList.remove('cooldown');
        this.el.skillPagodaCd.textContent = '준비됨';
      }

      this.updateShopHighlight();
      if (this.selectedTower) {
        const upCost = this.selectedTower.getUpgradeCost();
        if (upCost > 0) {
          this.el.btnUpgrade.disabled = this.coins < upCost;
        }
      }
    }

    updateShopHighlight() {
      for (const id of TOWER_ORDER) {
        const btn = this.shopButtons[id];
        if (!btn) continue;
        btn.classList.toggle('selected', this.placingType === id);
        btn.classList.toggle('cant-afford', this.coins < TOWERS[id].cost);
      }
    }

    updateInspector() {
      const t = this.selectedTower;
      if (!t) {
        this.el.inspBox.classList.add('hidden');
        return;
      }

      this.el.inspBox.classList.remove('hidden');

      const def = t.getDef();
      const stats = t.getStats();
      const upCost = t.getUpgradeCost();
      const dmg = t.getEffectiveDamage();
      const rate = t.getEffectiveFireRate();

      this.el.inspEmoji.textContent = def.emoji;
      this.el.inspName.textContent = def.name;
      this.el.inspLevel.textContent = `Lv.${t.level + 1}`;
      this.el.inspRole.textContent = def.role;

      this.el.inspDmg.textContent = `${dmg}${t.dmgBuffMultiplier > 1.01 ? ' 🔥' : ''}`;
      this.el.inspRange.textContent = stats.range;
      this.el.inspRate.textContent = `${rate.toFixed(2)}/s${t.buffMultiplier > 1.01 ? ' ✨' : ''}`;
      this.el.inspKills.textContent = t.kills;

      let specialText = def.special;
      if (t.type === 'shiitake') {
        specialText = `주변 공속 +${Math.round(stats.auraBoost * 100)}% · 웨이브마다 +${stats.waveBonus}🪙`;
      } else if (t.type === 'redginseng') {
        specialText = `주변 공격력 +${Math.round(stats.dmgAura * 100)}% · 사포닌 폭발 반경 ${stats.splash}`;
      } else if (t.type === 'watermelon') {
        specialText = `적중 시 이동속도 ${Math.round((1 - stats.slowFactor) * 100)}% 둔화 (${stats.slowDuration}초)`;
      } else if (t.type === 'chili') {
        specialText = `치명타 확률 ${Math.round(stats.critChance * 100)}% (${stats.critMult}배 피해)`;
      } else if (t.type === 'pig') {
        specialText = `고원 충격파 반경 ${stats.splash} 광역 강타`;
      }
      this.el.inspSpecial.textContent = specialText;

      this.el.btnTargetMode.textContent = t.getTargetMode().label;
      this.el.inspSellVal.textContent = t.getSellValue();

      if (upCost > 0) {
        this.el.btnUpgrade.disabled = this.coins < upCost;
        this.el.btnUpgrade.classList.remove('maxed');
        this.el.btnUpgrade.innerHTML = `⬆️ 업그레이드 <span>🪙 ${upCost}</span>`;
      } else {
        this.el.btnUpgrade.disabled = true;
        this.el.btnUpgrade.classList.add('maxed');
        this.el.btnUpgrade.innerHTML = '⭐ 최고 레벨 달성';
      }
    }

    updateWavePreview() {
      if (this.waveActive || (!this.endlessMode && this.wave >= CONST.MAX_BASE_WAVES)) {
        this.el.wavePreview.classList.add('hidden');
        return;
      }

      const nextWaveDef = getWaveDef(this.wave + 1);
      const counts = {};
      for (const g of nextWaveDef.groups) {
        counts[g.type] = (counts[g.type] || 0) + g.count;
      }

      this.el.wavePreviewList.innerHTML = '';
      for (const [type, count] of Object.entries(counts)) {
        const def = ENEMIES[type];
        const chip = document.createElement('span');
        chip.className = 'preview-chip';
        chip.textContent = `${def.emoji} ${def.name} ×${count}`;
        this.el.wavePreviewList.appendChild(chip);
      }
      this.el.wavePreview.classList.remove('hidden');
    }

    updateBossBar() {
      const boss = this.enemies.find((e) => e.isBoss && !e.dead);
      if (!boss) {
        this.el.bossBarWrap.classList.add('hidden');
        return;
      }
      this.el.bossBarWrap.classList.remove('hidden');
      this.el.bossName.textContent = `🌪️ ${boss.def.name}`;
      this.el.bossHpText.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
      this.el.bossBarFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    }

    showResultModal(isVictory) {
      this.gameOver = true;
      this.waveActive = false;
      this.el.resultOverlay.classList.remove('hidden');
      this.el.resWave.textContent = this.wave;
      this.el.resKills.textContent = this.totalKills;
      this.el.resLives.textContent = Math.max(0, this.lives);

      if (isVictory) {
        this.saveClearedMap(this.selectedMapId);
        this.sound.victory();
        this.el.resultEmoji.textContent = '🎉⛰️';
        this.el.resultTitle.textContent = `${this.mapDef.name} 수호 완료!`;
        this.el.resultDesc.textContent = `${this.mapDef.goalName}을(를) 무사히 지켜내고 도감 스탬프를 획득했어요!`;
        this.el.btnEndless.classList.remove('hidden');
      } else {
        this.sound.defeat();
        this.el.resultEmoji.textContent = '🌧️⛰️';
        this.el.resultTitle.textContent = `${this.mapDef.goalName} 방어 실패...`;
        this.el.resultDesc.textContent = '표고버섯(공속)과 홍삼 도사(공격력) 시너지를 활용해 다시 도전해 보세요!';
        this.el.btnEndless.classList.add('hidden');
      }
    }

    pickTarget(tower) {
      const range = tower.getRange();
      const inRange = [];
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - tower.x, e.y - tower.y);
        if (d <= range + e.radius * 0.5) {
          inRange.push({ e, d });
        }
      }
      if (inRange.length === 0) return null;

      const mode = tower.getTargetMode().id;
      if (mode === 'first') {
        inRange.sort((a, b) => b.e.distTraveled - a.e.distTraveled);
      } else if (mode === 'strong') {
        inRange.sort((a, b) => b.e.hp - a.e.hp);
      } else {
        inRange.sort((a, b) => a.d - b.d);
      }
      return inRange[0].e;
    }

    fireTower(tower, target) {
      const stats = tower.getStats();
      tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
      tower.recoil = 1;

      let dmg = tower.getEffectiveDamage();
      let isCrit = false;
      if (stats.critChance && Math.random() < stats.critChance) {
        dmg = Math.round(dmg * (stats.critMult || 1.85));
        isCrit = true;
      }

      const dx = target.x - tower.x;
      const dy = target.y - tower.y;
      const dist = Math.max(1, Math.hypot(dx, dy));

      this.projectiles.push({
        x: tower.x + (dx / dist) * 14,
        y: tower.y + (dy / dist) * 14,
        vx: (dx / dist) * stats.projSpeed,
        vy: (dy / dist) * stats.projSpeed,
        speed: stats.projSpeed,
        target,
        targetX: target.x,
        targetY: target.y,
        damage: dmg,
        isCrit,
        tower,
        towerType: tower.type,
        splash: stats.splash || 0,
        slowFactor: stats.slowFactor || 0,
        slowDuration: stats.slowDuration || 0,
      });

      this.sound.shoot(tower.type);
    }

    update(dt) {
      this.time += dt;
      if (this.spaFlash > 0) this.spaFlash = Math.max(0, this.spaFlash - dt * 1.4);
      if (this.pagodaFlash > 0) this.pagodaFlash = Math.max(0, this.pagodaFlash - dt * 1.6);
      if (this.houseShake > 0) this.houseShake = Math.max(0, this.houseShake - dt * 2.5);

      if (!this.started || this.paused || this.bookOpen || this.gameOver) return;

      const simDt = dt * this.speedMult;

      // 스킬 쿨타임
      let hudDirty = false;
      if (this.spaCooldown > 0) {
        const prev = Math.ceil(this.spaCooldown);
        this.spaCooldown = Math.max(0, this.spaCooldown - simDt);
        if (Math.ceil(this.spaCooldown) !== prev) hudDirty = true;
      }
      if (this.pagodaCooldown > 0) {
        const prev = Math.ceil(this.pagodaCooldown);
        this.pagodaCooldown = Math.max(0, this.pagodaCooldown - simDt);
        if (Math.ceil(this.pagodaCooldown) !== prev) hudDirty = true;
      }
      if (hudDirty) this.updateHUD();

      // 웨이브 스폰
      if (this.waveActive && this.spawnQueue.length > 0) {
        this.spawnTimer += simDt;
        while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.spawnTimer) {
          const item = this.spawnQueue.shift();
          this.enemies.push(new Enemy(item.type, this.pathPoints, item.hpScale));
        }
      }

      // 적 이동
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - simDt);
        if (e.slowTimer > 0) {
          e.slowTimer -= simDt;
          if (e.slowTimer <= 0) e.slowFactor = 1;
        }
        if (e.stunTimer > 0) {
          e.stunTimer -= simDt;
          continue;
        }

        let moveDist = e.baseSpeed * e.slowFactor * simDt;
        while (moveDist > 0 && e.wpIndex < this.pathPoints.length) {
          const wp = this.pathPoints[e.wpIndex];
          const dx = wp.x - e.x;
          const dy = wp.y - e.y;
          const dist = Math.hypot(dx, dy);

          if (Math.abs(dx) > 1) e.facingLeft = dx < 0;

          if (dist <= moveDist) {
            e.x = wp.x;
            e.y = wp.y;
            e.distTraveled += dist;
            moveDist -= dist;
            e.wpIndex += 1;
          } else {
            e.x += (dx / dist) * moveDist;
            e.y += (dy / dist) * moveDist;
            e.distTraveled += moveDist;
            moveDist = 0;
          }
        }

        if (e.wpIndex >= this.pathPoints.length) {
          e.reachedEnd = true;
          e.dead = true;
          this.lives = Math.max(0, this.lives - e.damage);
          this.houseShake = 1.0;
          this.sound.hurt();
          const house = this.pathPoints[this.pathPoints.length - 1];
          this.addFloatingText(house.x - 10, house.y - 30, `-${e.damage} ❤️`, '#ff5c6c', true);
          this.updateHUD();
          if (this.lives <= 0) {
            this.showResultModal(false);
            return;
          }
        }
      }

      // 타워 공격
      for (const t of this.towers) {
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - simDt * 6);
        if (t.cooldown > 0) t.cooldown -= simDt;

        const target = this.pickTarget(t);
        if (target) {
          t.angle = Math.atan2(target.y - t.y, target.x - t.x);
          if (t.cooldown <= 0) {
            this.fireTower(t, target);
            t.cooldown = 1 / t.getEffectiveFireRate();
          }
        }
      }

      // 투사체 업데이트
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.target && !p.target.dead) {
          p.targetX = p.target.x;
          p.targetY = p.target.y;
        }
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        const dist = Math.hypot(dx, dy);
        const step = p.speed * simDt;

        if (dist <= step + 8) {
          this.resolveProjectileHit(p);
          this.projectiles.splice(i, 1);
        } else {
          p.vx = (dx / dist) * p.speed;
          p.vy = (dy / dist) * p.speed;
          p.x += p.vx * simDt;
          p.y += p.vy * simDt;
        }
      }

      this.enemies = this.enemies.filter((e) => !e.dead);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.kind !== 'ring') {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 120 * dt;
        }
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y -= 28 * dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      this.updateBossBar();

      if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
        this.onWaveCleared();
      }

      if (!this.waveActive && this.autoWave && this.wave > 0 && !this.gameOver) {
        if (this.endlessMode || this.wave < CONST.MAX_BASE_WAVES) {
          this.autoWaveTimer += dt;
          if (this.autoWaveTimer >= 1.5) {
            this.startNextWave();
          }
        }
      }
    }

    resolveProjectileHit(p) {
      if (p.splash > 0) {
        const ringColor =
          p.towerType === 'watermelon' ? '#62d0ff' :
          p.towerType === 'redginseng' ? '#ffbf3c' : '#ff9eb5';
        this.particles.push({
          kind: 'ring',
          x: p.targetX,
          y: p.targetY,
          startR: 8,
          endR: p.splash,
          life: 0.28,
          maxLife: 0.28,
          color: ringColor,
        });
        this.spawnBurst(p.targetX, p.targetY, ringColor, 10);
        if (p.towerType === 'pig' || p.towerType === 'redginseng') this.sound.splash();

        for (const e of [...this.enemies]) {
          if (e.dead) continue;
          if (Math.hypot(e.x - p.targetX, e.y - p.targetY) <= p.splash + e.radius) {
            if (p.slowFactor) {
              e.slowFactor = Math.min(e.slowFactor, p.slowFactor);
              e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
            }
            this.damageEnemy(e, p.damage, p.tower, false);
          }
        }
      } else if (p.target && !p.target.dead) {
        if (p.isCrit) {
          this.spawnBurst(p.target.x, p.target.y, '#ff6b4a', 9);
        }
        this.damageEnemy(p.target, p.damage, p.tower, p.isCrit);
      }
    }

    onWaveCleared() {
      this.waveActive = false;

      const clearBonus = 20 + this.wave * 3;
      this.coins += clearBonus;
      let mushroomBonus = 0;

      for (const t of this.towers) {
        if (t.type === 'shiitake') {
          const b = t.getStats().waveBonus || 0;
          mushroomBonus += b;
          this.coins += b;
          this.spawnBurst(t.x, t.y - 10, '#f5d6a8', 10);
          this.addFloatingText(t.x, t.y - 24, `+${b} 🪙`, '#ffe978', true);
        }
      }

      this.sound.coin();
      const extraMsg = mushroomBonus > 0 ? ` (표고버섯 +${mushroomBonus}🪙)` : '';
      this.showToast(`✨ 웨이브 ${this.wave} 클리어! +${clearBonus}🪙${extraMsg}`);

      this.updateHUD();
      this.updateInspector();

      if (!this.endlessMode && this.wave >= CONST.MAX_BASE_WAVES) {
        this.showResultModal(true);
      } else {
        this.updateWavePreview();
      }
    }

    loop(now) {
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      this.update(dt);
      this.renderer.render(this);

      requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.jinanGame = new JinanGame();
  });
})();
