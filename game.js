(function () {
  const {
    CONST,
    MAPS,
    MAP_ORDER,
    DIFFICULTIES,
    DIFFICULTY_ORDER,
    DEFAULT_LOADOUT,
    TOWERS,
    TOWER_ORDER,
    ENEMIES,
    ENCYCLOPEDIA,
    getWaveDef,
    getWaveClearBonus,
    getSkipBonus,
    computeBlockedTiles,
    computeCliffTiles,
    getPathPixelPoints,
    SoundManager,
    JinanRenderer,
  } = window.JinanTD;

  const STORAGE_KEY_MAPS = 'jinan_td_cleared_maps_v1';
  const STORAGE_KEY_MEDALS = 'jinan_td_medals_v1';
  const STORAGE_KEY_LOADOUT = 'jinan_td_loadout_v1';

  // TDS 스타일 5단계 공격 우선순위
  const TARGET_MODES = [
    { id: 'first', label: 'First (선두)' },
    { id: 'last', label: 'Last (후미)' },
    { id: 'strongest', label: 'Strongest (체력 높음)' },
    { id: 'weakest', label: 'Weakest (체력 낮음)' },
    { id: 'closest', label: 'Closest (가장 가까움)' },
  ];

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function formatTimer(sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  class Tower {
    constructor(col, row, type, onCliff = false) {
      this.col = col;
      this.row = row;
      this.x = col * CONST.TILE + CONST.TILE / 2;
      this.y = row * CONST.TILE + CONST.TILE / 2;
      this.type = type;
      this.onCliff = Boolean(onCliff);
      this.level = 0; // Lv.0(기본) ~ Lv.5(MAX)
      this.totalSpent = TOWERS[type].cost;
      this.cooldown = 0;
      this.burstRemaining = 0;
      this.burstTimer = 0;
      this.stunTimer = 0;
      this.angle = 0;
      this.recoil = 0;
      this.kills = 0;
      this.totalIncome = 0;
      this.affectedCount = 0;
      this.targetModeIdx = 0;

      // 서포트 버프 (동일 버프 중복 불가 — 최대치 1개만 적용)
      this.fireRateBuff = 0;
      this.discountBuff = 0;
      this.rangeBuff = 0;
      this.sharedHiddenDetect = false;
    }

    getDef() {
      return TOWERS[this.type];
    }

    getStats() {
      return TOWERS[this.type].levels[this.level];
    }

    getNextStats() {
      return TOWERS[this.type].levels[this.level + 1] || null;
    }

    isNonCombat() {
      const def = this.getDef();
      return Boolean(def.isFarm || def.isSupport);
    }

    hasHiddenDetect() {
      return Boolean(this.getStats().hiddenDetect || this.sharedHiddenDetect);
    }

    hasFlyingDetect() {
      return Boolean(this.getStats().flyingDetect || this.onCliff);
    }

    hasLeadPierce() {
      return Boolean(this.getStats().leadPierce);
    }

    hasArmorPierce() {
      return Boolean(this.getStats().armorPierce);
    }

    getRange() {
      const base = this.getStats().range;
      if (this.getDef().isSupport || this.getDef().isFarm) return base;
      const cliffBonus = this.onCliff ? CONST.CLIFF_RANGE_BONUS : 0;
      return Math.round(base * (1 + this.rangeBuff + cliffBonus));
    }

    getEffectiveDamage() {
      return this.getStats().damage;
    }

    getEffectiveFireRate() {
      const base = this.getStats().fireRate;
      if (!base) return 0;
      return base * (1 + this.fireRateBuff);
    }

    getBaseUpgradeCost() {
      return this.getStats().upgradeCost || 0;
    }

    getUpgradeCost() {
      const raw = this.getBaseUpgradeCost();
      if (!raw) return 0;
      return Math.max(1, Math.round(raw * (1 - this.discountBuff)));
    }

    getSellValue() {
      return Math.round(this.totalSpent * 0.7);
    }

    getTargetMode() {
      return TARGET_MODES[this.targetModeIdx];
    }
  }

  class Enemy {
    constructor(type, pathPoints, hpScale = 1, speedScale = 1, startWpIndex = 1, startPos = null, startDist = 0) {
      const def = ENEMIES[type];
      this.type = type;
      this.def = def;
      this.maxHp = Math.round(def.hp * hpScale);
      this.hp = this.maxHp;
      this.baseSpeed = def.speed * speedScale;
      this.reward = def.reward;
      this.damage = def.damage;
      this.radius = def.radius;
      this.isBoss = !!def.isBoss;

      // TDS 4대 특수 속성
      this.hidden = !!def.hidden;
      this.lead = !!def.lead;
      this.defense = def.defense || 0;
      this.flying = !!def.flying;

      this.wpIndex = startWpIndex;
      this.x = startPos ? startPos.x : pathPoints[0].x;
      this.y = startPos ? startPos.y : pathPoints[0].y;
      this.distTraveled = startDist;
      this.facingLeft = false;

      this.slowFactor = 1;
      this.slowTimer = 0;
      this.stunTimer = 0;
      this.hitFlash = 0;
      this.immunePopupCd = 0;

      // 화상 DoT 상태 (방어력 무시)
      this.burnDps = 0;
      this.burnTimer = 0;
      this.burnTickAcc = 0;
      this.burnSource = null;

      // 보스 타워 기절 충격파 기믹
      this.bossStunCd = def.isBoss ? 4.2 : 0;
      this.stunTelegraph = 0;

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
      this.medals = this.loadMedals();
      this.loadout = this.loadLoadout();

      this.selectedMapId = 'maisan';
      this.selectedDifficultyId = 'normal';
      this.activeBookTab = 'specialties';

      // 대기실에서 시작!
      this.inLobby = true;
      this.started = false;
      this.paused = false;
      this.bookOpen = false;
      this.gameOver = false;
      this.endlessMode = false;
      this.speedMult = 1;
      this.autoWave = false;

      this.time = 0;
      this.lastFrameTime = performance.now();

      this.resetState(this.selectedMapId);
      this.cacheDOM();
      this.renderLobby();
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
        const raw = localStorage.getItem(STORAGE_KEY_MAPS);
        if (raw) return new Set(JSON.parse(raw));
      } catch (e) {}
      return new Set();
    }

    saveClearedMap(mapId) {
      this.clearedMaps.add(mapId);
      try {
        localStorage.setItem(STORAGE_KEY_MAPS, JSON.stringify([...this.clearedMaps]));
      } catch (e) {}
      this.renderEncyclopedia();
    }

    loadMedals() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_MEDALS);
        const n = Number(raw);
        if (!Number.isNaN(n) && n >= 0) return n;
      } catch (e) {}
      return 0;
    }

    addMedals(amount) {
      if (amount <= 0) return;
      this.medals += amount;
      try {
        localStorage.setItem(STORAGE_KEY_MEDALS, String(this.medals));
      } catch (e) {}
    }

    loadLoadout() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_LOADOUT);
        if (raw) {
          const parsed = JSON.parse(raw).filter((id) => Boolean(TOWERS[id]));
          if (parsed.length >= 1 && parsed.length <= CONST.MAX_LOADOUT) return parsed;
        }
      } catch (e) {}
      return [...DEFAULT_LOADOUT];
    }

    saveLoadout() {
      try {
        localStorage.setItem(STORAGE_KEY_LOADOUT, JSON.stringify(this.loadout));
      } catch (e) {}
    }

    cacheDOM() {
      this.el = {
        // 대기실(Lobby)
        lobbyScreen: document.getElementById('lobby-screen'),
        gameScreen: document.getElementById('game-screen'),
        lobbyMedals: document.getElementById('lobby-medals'),
        lobbyCleared: document.getElementById('lobby-cleared'),
        btnLobbyBook: document.getElementById('btn-lobby-book'),
        lobbyMapList: document.getElementById('lobby-map-list'),
        lobbyDiffList: document.getElementById('lobby-diff-list'),
        lobbyLoadoutCount: document.getElementById('lobby-loadout-count'),
        lobbyLoadoutGrid: document.getElementById('lobby-loadout-grid'),
        summaryMap: document.getElementById('summary-map'),
        summaryDiff: document.getElementById('summary-diff'),
        summaryDeck: document.getElementById('summary-deck'),
        btnDeploy: document.getElementById('btn-deploy'),

        // 인게임 HUD
        lives: document.getElementById('hud-lives'),
        coins: document.getElementById('hud-coins'),
        wave: document.getElementById('hud-wave'),
        waveMax: document.getElementById('hud-wave-max'),
        timer: document.getElementById('hud-timer'),
        timerPill: document.querySelector('.timer-pill'),
        towerCount: document.getElementById('hud-tower-count'),
        limitPill: document.querySelector('.limit-pill'),
        shopTotalLimit: document.getElementById('shop-total-limit'),
        mapCornerBadge: document.getElementById('map-corner-badge'),

        btnSkillSpa: document.getElementById('btn-skill-spa'),
        skillSpaCd: document.getElementById('skill-spa-cd'),
        btnSkillPagoda: document.getElementById('btn-skill-pagoda'),
        skillPagodaCd: document.getElementById('skill-pagoda-cd'),

        btnWave: document.getElementById('btn-wave'),
        btnSkip: document.getElementById('btn-skip'),
        btnBook: document.getElementById('btn-encyclopedia'),
        btnCloseBook: document.getElementById('btn-close-book'),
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

        pauseOverlay: document.getElementById('pause-overlay'),
        resultOverlay: document.getElementById('result-overlay'),
        bookOverlay: document.getElementById('book-overlay'),
        bookContent: document.getElementById('book-content'),

        btnResume: document.getElementById('btn-resume'),
        btnRestartPause: document.getElementById('btn-restart-pause'),
        btnLobbyPause: document.getElementById('btn-lobby-pause'),
        btnRetry: document.getElementById('btn-retry'),
        btnToLobby: document.getElementById('btn-to-lobby'),
        btnEndless: document.getElementById('btn-endless'),

        resultEmoji: document.getElementById('result-emoji'),
        resultTitle: document.getElementById('result-title'),
        resultDesc: document.getElementById('result-desc'),
        resWave: document.getElementById('res-wave'),
        resKills: document.getElementById('res-kills'),
        resMedals: document.getElementById('res-medals'),

        towerShop: document.getElementById('tower-shop'),
        inspBox: document.getElementById('inspector-box'),
        inspDetail: document.getElementById('inspector-detail'),
        inspEmoji: document.getElementById('insp-emoji'),
        inspName: document.getElementById('insp-name'),
        inspLevel: document.getElementById('insp-level'),
        inspRole: document.getElementById('insp-role'),
        inspBadges: document.getElementById('insp-badges'),
        inspStat1Label: document.getElementById('insp-stat1-label'),
        inspStat2Label: document.getElementById('insp-stat2-label'),
        inspStat3Label: document.getElementById('insp-stat3-label'),
        inspStat4Label: document.getElementById('insp-stat4-label'),
        inspDmg: document.getElementById('insp-dmg'),
        inspRange: document.getElementById('insp-range'),
        inspRate: document.getElementById('insp-rate'),
        inspKills: document.getElementById('insp-kills'),
        inspSpecial: document.getElementById('insp-special'),
        inspNext: document.getElementById('insp-next'),
        targetModeRow: document.getElementById('target-mode-row'),
        btnTargetMode: document.getElementById('btn-target-mode'),
        btnUpgrade: document.getElementById('btn-upgrade'),
        btnSell: document.getElementById('btn-sell'),
        inspSellVal: document.getElementById('insp-sell-val'),
        btnCloseInsp: document.getElementById('btn-close-insp'),
      };
    }

    getDifficulty() {
      return DIFFICULTIES[this.selectedDifficultyId] || DIFFICULTIES.normal;
    }

    resetState(mapId) {
      this.selectedMapId = mapId;
      this.mapDef = MAPS[mapId];
      const diff = this.getDifficulty();
      this.pathPoints = getPathPixelPoints(this.mapDef);
      this.blockedTiles = computeBlockedTiles(this.mapDef);
      this.cliffTiles = computeCliffTiles(this.mapDef);

      this.lives = this.mapDef.startLives;
      this.maxLives = this.mapDef.startLives;
      this.coins = this.mapDef.startCoins + (diff.coinBonus || 0);
      this.damageCashBank = 0;

      this.wave = 0;
      this.totalKills = 0;
      this.waveActive = false;
      this.activeSpawners = [];
      this.paidBonusWaves = new Set();

      this.waveDuration = 0;
      this.waveElapsed = 0;
      this.waveTimer = 0;
      this.skipUnlockDelay = CONST.SKIP_UNLOCK_SECONDS;
      this.intermissionTimer = 0;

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
    }

    // ==================== 대기실(LOBBY) 렌더링 & 전환 ====================
    renderLobby() {
      this.el.lobbyMedals.textContent = this.medals;
      this.el.lobbyCleared.textContent = `${this.clearedMaps.size} / ${MAP_ORDER.length}`;

      // 1. 관광지 맵 카드
      this.el.lobbyMapList.innerHTML = '';
      for (const id of MAP_ORDER) {
        const m = MAPS[id];
        const cleared = this.clearedMaps.has(id);
        const btn = document.createElement('button');
        btn.className = `map-card${id === this.selectedMapId ? ' selected' : ''}`;
        btn.innerHTML = `
          <div>
            <span class="map-badge ${m.badgeClass}">${m.badge}</span>
            ${cleared ? '<span class="map-cleared-tag">🏅 완료</span>' : ''}
          </div>
          <div class="map-icon">${m.icon}</div>
          <div class="map-name">${m.name}</div>
          <div class="map-desc">${m.subtitle}<br/>목표: <strong>${m.goalName}</strong></div>
        `;
        btn.addEventListener('click', () => {
          this.selectedMapId = id;
          this.renderLobby();
        });
        this.el.lobbyMapList.appendChild(btn);
      }

      // 2. 난이도 선택 카드
      this.el.lobbyDiffList.innerHTML = '';
      for (const id of DIFFICULTY_ORDER) {
        const d = DIFFICULTIES[id];
        const btn = document.createElement('button');
        btn.className = `diff-card${id === this.selectedDifficultyId ? ' selected' : ''}`;
        btn.innerHTML = `
          <div class="diff-name">${d.badge}</div>
          <div class="diff-desc">${d.desc}<br/>클리어 보상: <strong>🏅 +${d.rewardMedal}</strong></div>
        `;
        btn.addEventListener('click', () => {
          this.selectedDifficultyId = id;
          this.renderLobby();
        });
        this.el.lobbyDiffList.appendChild(btn);
      }

      // 3. 출격 덱(5슬롯 로드아웃) 편성
      this.el.lobbyLoadoutCount.textContent = `장착 ${this.loadout.length} / ${CONST.MAX_LOADOUT}`;
      this.el.lobbyLoadoutCount.classList.toggle('at-limit', this.loadout.length >= CONST.MAX_LOADOUT);

      this.el.lobbyLoadoutGrid.innerHTML = '';
      for (const id of TOWER_ORDER) {
        const def = TOWERS[id];
        const slotIdx = this.loadout.indexOf(id);
        const equipped = slotIdx !== -1;

        const btn = document.createElement('button');
        btn.className = `loadout-card${equipped ? ' equipped' : ''}`;
        btn.innerHTML = `
          <span class="loadout-slot-badge">${equipped ? `슬롯 ${slotIdx + 1}` : '미장착'}</span>
          <div class="loadout-avatar" style="background:${def.bgColor}">${def.emoji}</div>
          <div class="loadout-info">
            <div class="loadout-name">${def.name}</div>
            <div class="loadout-meta">🪙 ${def.cost} · 최대 ${def.maxCount}기</div>
            <div class="loadout-desc">${def.shortDesc}</div>
          </div>
        `;
        btn.addEventListener('click', () => this.toggleLoadoutTower(id));
        this.el.lobbyLoadoutGrid.appendChild(btn);
      }

      // 4. 하단 출격 요약 바
      const curMap = MAPS[this.selectedMapId];
      const curDiff = this.getDifficulty();
      this.el.summaryMap.textContent = `${curMap.icon} ${curMap.name}`;
      this.el.summaryDiff.textContent = curDiff.badge;
      this.el.summaryDeck.innerHTML = '';
      for (const id of this.loadout) {
        const def = TOWERS[id];
        const chip = document.createElement('span');
        chip.className = 'summary-deck-chip';
        chip.textContent = `${def.emoji} ${def.name}`;
        this.el.summaryDeck.appendChild(chip);
      }
      this.el.btnDeploy.disabled = this.loadout.length === 0;
    }

    toggleLoadoutTower(id) {
      const idx = this.loadout.indexOf(id);
      if (idx !== -1) {
        if (this.loadout.length <= 1) {
          this.sound.error();
          return;
        }
        this.loadout.splice(idx, 1);
      } else {
        if (this.loadout.length >= CONST.MAX_LOADOUT) {
          this.sound.error();
          return;
        }
        this.loadout.push(id);
      }
      this.sound.place();
      this.saveLoadout();
      this.renderLobby();
    }

    deployToBattle() {
      if (this.loadout.length === 0) return;
      this.sound.ensureContext();
      this.sound.waveStart();

      this.inLobby = false;
      this.started = true;
      this.resetState(this.selectedMapId);
      this.buildShopUI();

      this.el.lobbyScreen.classList.add('hidden');
      this.el.gameScreen.classList.remove('hidden');
      this.el.pauseOverlay.classList.add('hidden');
      this.el.resultOverlay.classList.add('hidden');

      this.updateHUD();
      this.updateInspector();
      this.updateWavePreview();
    }

    enterLobby() {
      this.inLobby = true;
      this.started = false;
      this.paused = false;
      this.placingType = null;
      this.selectedTower = null;

      this.el.pauseOverlay.classList.add('hidden');
      this.el.resultOverlay.classList.add('hidden');
      this.el.gameScreen.classList.add('hidden');
      this.el.lobbyScreen.classList.remove('hidden');

      this.renderLobby();
    }

    hasNextWave() {
      return this.endlessMode || this.wave < CONST.MAX_BASE_WAVES;
    }

    canSkipWave() {
      return (
        this.started &&
        !this.gameOver &&
        this.waveActive &&
        this.hasNextWave() &&
        this.waveElapsed >= this.skipUnlockDelay
      );
    }

    getCurrentSkipBonus() {
      if (!this.waveActive || this.wave <= 0) return 0;
      const ratio = this.waveDuration > 0 ? Math.max(0, Math.min(1, this.waveTimer / this.waveDuration)) : 0;
      return Math.max(10, Math.round(getSkipBonus(this.wave) * (0.55 + 0.45 * ratio)));
    }

    getTowerCountByType(type) {
      let cnt = 0;
      for (const t of this.towers) {
        if (t.type === type) cnt += 1;
      }
      return cnt;
    }

    isPointOnPath(px, py) {
      const clearance = CONST.TILE * 0.65;
      for (let i = 0; i < this.pathPoints.length - 1; i++) {
        const p1 = this.pathPoints[i];
        const p2 = this.pathPoints[i + 1];
        if (pointToSegmentDist(px, py, p1.x, p1.y, p2.x, p2.y) < clearance) {
          return true;
        }
      }
      return false;
    }

    buildShopUI() {
      this.el.towerShop.innerHTML = '';
      this.shopButtons = {};
      this.shopCountEls = {};

      this.loadout.forEach((id, idx) => {
        const def = TOWERS[id];
        if (!def) return;
        const btn = document.createElement('button');
        btn.className = 'shop-item';
        btn.dataset.tower = id;
        btn.innerHTML = `
          <div class="shop-avatar" style="background:${def.bgColor}">
            <span class="shop-hotkey">${idx + 1}</span>
            <span>${def.emoji}</span>
          </div>
          <div class="shop-info">
            <div class="shop-top">
              <span class="shop-name">${def.name}</span>
              <span class="shop-badges">
                <span class="shop-count">0/${def.maxCount}</span>
                <span class="shop-cost">🪙 ${def.cost}</span>
              </span>
            </div>
            <div class="shop-desc">${def.shortDesc}</div>
          </div>
        `;
        btn.addEventListener('click', () => this.togglePlaceMode(id));
        this.el.towerShop.appendChild(btn);
        this.shopButtons[id] = btn;
        this.shopCountEls[id] = btn.querySelector('.shop-count');
      });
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
      // 대기실 이벤트
      this.el.btnDeploy.addEventListener('click', () => this.deployToBattle());
      this.el.btnLobbyBook.addEventListener('click', () => this.toggleBook(true));

      // 인게임 상단 / 모달 버튼
      this.el.mapCornerBadge.addEventListener('click', () => this.enterLobby());
      this.el.btnMenu.addEventListener('click', () => this.enterLobby());
      this.el.btnLobbyPause.addEventListener('click', () => this.enterLobby());
      this.el.btnToLobby.addEventListener('click', () => this.enterLobby());

      this.el.btnWave.addEventListener('click', () => this.startNextWave(false));
      this.el.btnSkip.addEventListener('click', () => this.skipWave());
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
        this.showToast(this.autoWave ? '🔄 자동 웨이브 스킵 ON!' : '🔄 자동 웨이브 스킵 OFF');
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

      this.el.btnRetry.addEventListener('click', () => {
        this.resetState(this.selectedMapId);
        this.started = true;
        this.el.resultOverlay.classList.add('hidden');
        this.updateHUD();
        this.updateInspector();
        this.updateWavePreview();
      });

      this.el.btnEndless.addEventListener('click', () => {
        this.endlessMode = true;
        this.gameOver = false;
        this.intermissionTimer = CONST.INTERMISSION_SECONDS;
        this.el.resultOverlay.classList.add('hidden');
        this.updateHUD();
        this.updateWavePreview();
        this.showToast('♾️ 진안고원 무한 모드 시작!');
      });

      this.el.btnUpgrade.addEventListener('click', () => this.upgradeSelectedTower());
      this.el.btnSell.addEventListener('click', () => this.sellSelectedTower());
      this.el.btnTargetMode.addEventListener('click', () => {
        if (!this.selectedTower || this.selectedTower.isNonCombat()) return;
        this.selectedTower.targetModeIdx = (this.selectedTower.targetModeIdx + 1) % TARGET_MODES.length;
        this.updateInspector();
      });
      this.el.btnCloseInsp.addEventListener('click', () => {
        this.selectedTower = null;
        this.updateInspector();
      });

      this.canvas.addEventListener('mousemove', (e) => {
        if (this.inLobby) return;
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
        if (this.inLobby || !this.started || this.paused || this.bookOpen || this.gameOver) return;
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
        if (this.inLobby || !this.started || this.bookOpen || this.gameOver) return;
        if (e.key >= '1' && e.key <= '5') {
          const idx = Number(e.key) - 1;
          if (this.loadout[idx]) this.togglePlaceMode(this.loadout[idx]);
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
        } else if (e.key.toLowerCase() === 'k') {
          this.skipWave();
        } else if (e.key === 'Enter') {
          if (!this.waveActive) this.startNextWave(false);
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

    canPlaceAt(col, row, typeOverride) {
      if (col < 0 || col >= CONST.COLS || row < 0 || row >= CONST.ROWS) return false;
      if (this.blockedTiles.has(`${col},${row}`)) return false;

      const cx = col * CONST.TILE + CONST.TILE / 2;
      const cy = row * CONST.TILE + CONST.TILE / 2;
      if (this.isPointOnPath(cx, cy)) return false;

      if (this.towers.some((t) => t.col === col && t.row === row)) return false;

      const checkType = typeOverride || this.placingType;
      if (checkType) {
        if (this.towers.length >= CONST.MAX_TOTAL_TOWERS) return false;
        const maxPerType = TOWERS[checkType].maxCount;
        if (maxPerType && this.getTowerCountByType(checkType) >= maxPerType) return false;
      }
      return true;
    }

    togglePlaceMode(type) {
      if (this.inLobby || !this.started || this.gameOver || this.bookOpen) return;
      if (this.placingType === type) {
        this.placingType = null;
      } else {
        const def = TOWERS[type];
        if (this.towers.length >= CONST.MAX_TOTAL_TOWERS) {
          this.sound.error();
          this.showToast(`🗼 전체 최대 설치 한도(${CONST.MAX_TOTAL_TOWERS}기)에 도달했어요!`);
          return;
        }
        if (this.getTowerCountByType(type) >= def.maxCount) {
          this.sound.error();
          this.showToast(`${def.emoji} ${def.name}은(는) 최대 ${def.maxCount}기까지만 설치할 수 있어요!`);
          return;
        }
        if (this.coins < def.cost) {
          this.sound.error();
          this.showToast(`🪙 진안고원 코인이 부족해요! (${def.cost} 필요)`);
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

        const def = TOWERS[this.placingType];
        if (this.towers.length >= CONST.MAX_TOTAL_TOWERS) {
          this.sound.error();
          this.placingType = null;
          this.showToast(`🗼 전체 최대 설치 한도(${CONST.MAX_TOTAL_TOWERS}기)에 도달했어요!`);
          this.updateShopHighlight();
          return;
        }
        if (this.getTowerCountByType(this.placingType) >= def.maxCount) {
          this.sound.error();
          this.placingType = null;
          this.showToast(`${def.emoji} ${def.name} 최대 설치 한도(${def.maxCount}기)에 도달했어요!`);
          this.updateShopHighlight();
          return;
        }

        const cx = col * CONST.TILE + CONST.TILE / 2;
        const cy = row * CONST.TILE + CONST.TILE / 2;
        if (this.isPointOnPath(cx, cy)) {
          this.sound.error();
          this.showToast('🚫 적이 이동하는 경로 위에는 설치할 수 없어요!');
          return;
        }
        if (!this.canPlaceAt(col, row, this.placingType)) {
          this.sound.error();
          this.showToast('🌱 빈 잔디·고지대 구역에만 배치할 수 있어요!');
          return;
        }
        if (this.coins < def.cost) {
          this.sound.error();
          this.showToast('🪙 진안고원 코인이 부족해요!');
          return;
        }

        const isCliff = this.cliffTiles.has(`${col},${row}`);
        this.coins -= def.cost;
        const tower = new Tower(col, row, this.placingType, isCliff);
        this.towers.push(tower);
        this.recalculateAuras();
        this.sound.place();
        this.spawnBurst(tower.x, tower.y, isCliff ? '#ffe082' : '#c2f29b', 10);
        this.addFloatingText(
          tower.x,
          tower.y - 20,
          isCliff ? `⛰️ 고지대 배치! (대공)` : `${def.emoji} 배치!`,
          isCliff ? '#ffe985' : '#fff6cc',
          false
        );

        if (
          this.coins < def.cost ||
          this.towers.length >= CONST.MAX_TOTAL_TOWERS ||
          this.getTowerCountByType(this.placingType) >= def.maxCount
        ) {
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
        t.fireRateBuff = 0;
        t.discountBuff = 0;
        t.rangeBuff = 0;
        t.sharedHiddenDetect = false;
        t.affectedCount = 0;
      }

      for (const src of this.towers) {
        if (!src.getDef().isSupport || src.stunTimer > 0) continue;
        const srcStats = src.getStats();
        const srcRange = srcStats.range;
        let count = 0;

        for (const t of this.towers) {
          if (t === src) continue;
          if (Math.hypot(t.x - src.x, t.y - src.y) <= srcRange) {
            count += 1;
            t.fireRateBuff = Math.max(t.fireRateBuff, srcStats.fireRateBuff || 0);
            t.discountBuff = Math.max(t.discountBuff, srcStats.discountBuff || 0);
            t.rangeBuff = Math.max(t.rangeBuff, srcStats.rangeBuff || 0);
            if (srcStats.shareHiddenDetect) {
              t.sharedHiddenDetect = true;
            }
          }
        }
        src.affectedCount = count;
      }
    }

    upgradeSelectedTower() {
      const t = this.selectedTower;
      if (!t || t.level >= CONST.MAX_TOWER_LEVEL) return;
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

      const newStats = t.getStats();
      const lvLabel = t.level >= CONST.MAX_TOWER_LEVEL ? 'MAX!' : `Lv.${t.level}!`;
      this.addFloatingText(t.x, t.y - 26, `⬆️ ${lvLabel}`, '#ffe875', true);
      if (newStats.unlockNote) {
        this.showToast(`🔓 ${t.getDef().name} Lv.${t.level}: ${newStats.unlockNote}`);
      }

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
      if (this.inLobby || !this.started || this.gameOver) return;
      this.paused = typeof forceVal === 'boolean' ? forceVal : !this.paused;
      this.el.pauseOverlay.classList.toggle('hidden', !this.paused);
      this.el.btnPause.classList.toggle('active', this.paused);
    }

    grantWaveBonus(waveNum, { skipped = false, skipBonus = 0 } = {}) {
      if (waveNum <= 0 || this.paidBonusWaves.has(waveNum)) return;
      this.paidBonusWaves.add(waveNum);

      const clearBonus = getWaveClearBonus(waveNum);
      this.coins += clearBonus + skipBonus;

      let farmIncomeTotal = 0;
      for (const t of this.towers) {
        if (t.getDef().isFarm) {
          const inc = t.getStats().income || 0;
          if (inc > 0) {
            farmIncomeTotal += inc;
            t.totalIncome += inc;
            this.coins += inc;
            this.spawnBurst(t.x, t.y - 10, '#ffe066', 12);
            this.addFloatingText(t.x, t.y - 24, `+${inc} 🪙`, '#ffe978', true);
          }
        }
      }

      this.sound.coin();
      const farmPart = farmIncomeTotal > 0 ? ` · 농장 +${farmIncomeTotal}🪙` : '';
      if (skipped) {
        this.showToast(`⏭️ 웨이브 ${waveNum} 스킵! 클리어 +${clearBonus}🪙 + 스킵 +${skipBonus}🪙${farmPart}`);
      } else {
        this.showToast(`✨ 웨이브 ${waveNum} 클리어 보너스 +${clearBonus}🪙${farmPart}`);
      }
      if (this.selectedTower && this.selectedTower.getDef().isFarm) {
        this.updateInspector();
      }
    }

    skipWave() {
      if (!this.canSkipWave()) return;
      const skipBonus = this.getCurrentSkipBonus();
      this.grantWaveBonus(this.wave, { skipped: true, skipBonus });
      this.startNextWave(true);
    }

    startNextWave(isFromSkip = false) {
      if (this.inLobby || !this.started || this.gameOver) return;
      if (!isFromSkip && this.waveActive) return;
      if (!this.hasNextWave()) return;

      this.wave += 1;
      this.waveActive = true;
      this.intermissionTimer = 0;

      const diff = this.getDifficulty();
      const waveDef = getWaveDef(this.wave);
      const queue = [];
      let cursor = 0.2;
      const baseHpScale = (1 + (this.wave - 1) * 0.12) * diff.hpMult;

      for (const g of waveDef.groups) {
        cursor += g.delay || 0;
        const scale = g.hpScale ? g.hpScale * diff.hpMult : baseHpScale;
        for (let i = 0; i < g.count; i++) {
          queue.push({
            time: cursor,
            type: g.type,
            hpScale: scale,
            speedScale: diff.speedMult,
          });
          cursor += g.interval;
        }
      }

      this.activeSpawners.push({
        waveNum: this.wave,
        timer: 0,
        queue,
      });

      this.waveDuration = Math.max(18, Math.ceil(cursor + 10));
      this.waveElapsed = 0;
      this.waveTimer = this.waveDuration;
      this.skipUnlockDelay = Math.min(CONST.SKIP_UNLOCK_SECONDS, Math.max(5, Math.floor(this.waveDuration * 0.35)));

      this.sound.waveStart();

      const hasBoss = waveDef.groups.some((g) => g.type === 'boss');
      const hasLead = waveDef.groups.some((g) => ENEMIES[g.type] && ENEMIES[g.type].lead);
      const hasFlying = waveDef.groups.some((g) => ENEMIES[g.type] && ENEMIES[g.type].flying);
      const hasBreaker = waveDef.groups.some((g) => ENEMIES[g.type] && ENEMIES[g.type].isBreaker);
      const hasHidden = waveDef.groups.some((g) => ENEMIES[g.type] && ENEMIES[g.type].hidden);

      if (hasBoss) {
        this.showToast(`🌪️ 경고! 웨이브 ${this.wave} — 보스 등장 (주기적 타워 기절 주의!)`);
      } else if (hasHidden && this.wave === 6) {
        this.showToast(`👻 웨이브 ${this.wave} — 은신(Hidden) 적 등장!`);
      } else if (hasFlying && this.wave === 7) {
        this.showToast(`🪽 웨이브 ${this.wave} — 비행(Flying) 적 등장!`);
      } else if (hasLead && this.wave === 8) {
        this.showToast(`⚙️ 웨이브 ${this.wave} — 납(Lead) 중장갑 등장!`);
      } else if (hasBreaker && this.wave === 9) {
        this.showToast(`💥 웨이브 ${this.wave} — 분열(Breaker) 바위 등장!`);
      } else if (!isFromSkip) {
        this.showToast(`🌊 웨이브 ${this.wave} 시작!`);
      }

      this.updateHUD();
      this.updateWavePreview();
    }

    triggerBossStunWave(boss) {
      const radius = boss.def.stunRadius || 165;
      const duration = boss.def.stunDuration || 2.6;

      this.particles.push({
        kind: 'ring',
        x: boss.x,
        y: boss.y,
        startR: 16,
        endR: radius,
        life: 0.45,
        maxLife: 0.45,
        color: '#c27dff',
      });
      this.spawnBurst(boss.x, boss.y, '#ffe066', 18);
      this.sound.hurt();

      let stunnedCount = 0;
      let supportAffected = false;
      for (const t of this.towers) {
        if (Math.hypot(t.x - boss.x, t.y - boss.y) <= radius) {
          t.stunTimer = Math.max(t.stunTimer, duration);
          t.burstRemaining = 0;
          stunnedCount += 1;
          if (t.getDef().isSupport) supportAffected = true;
          this.addFloatingText(t.x, t.y - 24, '⚡ 기절!', '#ffe066', false);
        }
      }

      if (supportAffected) this.recalculateAuras();
      if (stunnedCount > 0) {
        this.showToast(`⚡ 보스 태풍 충격파! 주변 타워 ${stunnedCount}기 ${duration}초간 기절!`);
        if (this.selectedTower) this.updateInspector();
      }
    }

    triggerSpaSkill() {
      if (this.inLobby || !this.started || this.paused || this.bookOpen || this.gameOver) return;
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

      const dmg = 45 + this.wave * 11;
      for (const e of [...this.enemies]) {
        e.stunTimer = Math.max(e.stunTimer, 2.2);
        this.damageEnemy(e, dmg, null, { isSpecial: true, leadPierce: true, armorPierce: true });
        this.spawnBurst(e.x, e.y, '#ffb366', 8);
      }
      this.showToast(`♨️ 진안홍삼스파 발동! 전체 ${dmg} 사포닌 관통 피해 + 기절!`);
      this.updateHUD();
    }

    triggerPagodaSkill() {
      if (this.inLobby || !this.started || this.paused || this.bookOpen || this.gameOver) return;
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

    damageEnemy(enemy, amount, killerTower, opts = {}) {
      if (enemy.dead) return;
      const { isSpecial = false, leadPierce = false, armorPierce = false, isDoT = false } = opts;

      if (enemy.lead && !leadPierce && !isDoT) {
        if (enemy.immunePopupCd <= 0) {
          enemy.immunePopupCd = 0.7;
          this.addFloatingText(enemy.x, enemy.y - enemy.radius - 6, '⚙️면역!', '#d0d7e2', false);
        }
        return;
      }

      let effectiveAmount = amount;
      if (enemy.defense > 0 && !armorPierce && !isDoT) {
        effectiveAmount = Math.max(1, Math.round(amount * (1 - enemy.defense)));
      }

      const actualDmg = Math.max(0, Math.min(enemy.hp, effectiveAmount));
      enemy.hp -= actualDmg;
      enemy.hitFlash = isDoT ? 0.05 : 0.1;

      this.damageCashBank += actualDmg * CONST.DAMAGE_CASH_RATE;
      const earned = Math.floor(this.damageCashBank);
      if (earned >= 1) {
        this.damageCashBank -= earned;
        this.coins += earned;
        if (earned >= 3 || enemy.hp <= 0 || enemy.isBoss) {
          this.addFloatingText(enemy.x, enemy.y - 12, `+${earned}🪙`, '#ffea80', enemy.isBoss && enemy.hp <= 0);
        }
        this.updateHUD();
      }

      if (isSpecial) {
        this.addFloatingText(enemy.x, enemy.y - enemy.radius - 8, `${Math.round(actualDmg)}!`, '#ffe252', true);
      }

      if (enemy.hp <= 0) {
        enemy.dead = true;
        this.totalKills += 1;
        if (killerTower) killerTower.kills += 1;
        this.sound.kill();

        this.spawnBurst(enemy.x, enemy.y, enemy.def.color, enemy.isBoss ? 26 : 11);

        if (enemy.def.splitInto) {
          const diff = this.getDifficulty();
          const count = enemy.def.splitCount || 2;
          for (let i = 0; i < count; i++) {
            const offset = (i - (count - 1) / 2) * 11;
            const mini = new Enemy(
              enemy.def.splitInto,
              this.pathPoints,
              (1 + (this.wave - 1) * 0.08) * diff.hpMult,
              diff.speedMult,
              enemy.wpIndex,
              { x: enemy.x + offset, y: enemy.y + offset * 0.35 },
              Math.max(0, enemy.distTraveled - i * 8)
            );
            this.enemies.push(mini);
          }
          if (enemy.def.isBreaker) {
            this.addFloatingText(enemy.x, enemy.y - 22, `💥 ${count}분열!`, '#ffb866', false);
          }
        }

        if (this.selectedTower && killerTower === this.selectedTower) {
          this.updateInspector();
        }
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
      }, 3100);
    }

    updateHUD() {
      const diff = this.getDifficulty();
      this.el.lives.textContent = this.lives;
      this.el.coins.textContent = this.coins;
      this.el.wave.textContent = this.wave;
      this.el.waveMax.textContent = this.endlessMode ? ' / ∞' : ` / ${CONST.MAX_BASE_WAVES}`;
      this.el.mapCornerBadge.textContent = `${this.mapDef.icon} ${this.mapDef.name} · ${diff.name}`;

      const totalTowers = this.towers.length;
      const atGlobalLimit = totalTowers >= CONST.MAX_TOTAL_TOWERS;
      this.el.towerCount.textContent = `${totalTowers} / ${CONST.MAX_TOTAL_TOWERS}`;
      this.el.limitPill.classList.toggle('at-limit', atGlobalLimit);
      this.el.shopTotalLimit.textContent = `배치 ${totalTowers} / ${CONST.MAX_TOTAL_TOWERS}`;
      this.el.shopTotalLimit.classList.toggle('at-limit', atGlobalLimit);

      let urgent = false;
      if (this.wave === 0) {
        this.el.timer.textContent = '대기 중';
      } else if (this.waveActive) {
        if (this.hasNextWave()) {
          this.el.timer.textContent = formatTimer(this.waveTimer);
          urgent = this.waveTimer <= 5;
        } else {
          this.el.timer.textContent = '최종 웨이브';
        }
      } else if (this.hasNextWave() && this.intermissionTimer > 0) {
        this.el.timer.textContent = `다음 ${formatTimer(this.intermissionTimer)}`;
        urgent = this.intermissionTimer <= 3;
      } else {
        this.el.timer.textContent = '완료';
      }
      this.el.timerPill.classList.toggle('urgent', urgent);

      if (this.waveActive) {
        this.el.btnWave.disabled = true;
        this.el.btnWave.textContent = '⚔️ 방어 중';
      } else if (!this.hasNextWave()) {
        this.el.btnWave.disabled = true;
        this.el.btnWave.textContent = '🏁 완료';
      } else {
        this.el.btnWave.disabled = false;
        this.el.btnWave.textContent = this.wave === 0 ? '▶ 웨이브 시작' : `▶ 웨이브 ${this.wave + 1}`;
      }

      if (!this.waveActive || !this.hasNextWave()) {
        this.el.btnSkip.disabled = true;
        this.el.btnSkip.textContent = '⏭️ 스킵';
      } else if (this.canSkipWave()) {
        const bonus = this.getCurrentSkipBonus();
        this.el.btnSkip.disabled = false;
        this.el.btnSkip.textContent = `⏭️ 스킵 (+${bonus}🪙)`;
      } else {
        const waitSec = Math.max(1, Math.ceil(this.skipUnlockDelay - this.waveElapsed));
        this.el.btnSkip.disabled = true;
        this.el.btnSkip.textContent = `⏭️ 스킵 (${waitSec}초)`;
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
      const globalFull = this.towers.length >= CONST.MAX_TOTAL_TOWERS;
      for (const id of this.loadout) {
        const btn = this.shopButtons[id];
        const countEl = this.shopCountEls[id];
        if (!btn) continue;
        const def = TOWERS[id];
        const curCount = this.getTowerCountByType(id);
        const typeFull = curCount >= def.maxCount;
        const limitReached = globalFull || typeFull;

        if (countEl) countEl.textContent = `${curCount}/${def.maxCount}`;
        btn.classList.toggle('selected', this.placingType === id);
        btn.classList.toggle('at-limit', limitReached);
        btn.classList.toggle('cant-afford', !limitReached && this.coins < def.cost);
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
      const next = t.getNextStats();
      const upCost = t.getUpgradeCost();
      const baseCost = t.getBaseUpgradeCost();

      this.el.inspEmoji.textContent = def.emoji;
      this.el.inspName.textContent = def.name;
      this.el.inspLevel.textContent = t.level >= CONST.MAX_TOWER_LEVEL ? 'Lv.5 MAX' : `Lv.${t.level} / 5`;
      this.el.inspRole.textContent = def.role;

      const chips = [];
      if (t.stunTimer > 0) chips.push({ text: `⚡ 기절 (${t.stunTimer.toFixed(1)}s)`, cls: 'unlock' });
      if (t.onCliff && !t.isNonCombat()) chips.push({ text: '⛰️ 고지대(+10%)', cls: 'unlock' });
      if (!t.isNonCombat() && t.hasFlyingDetect()) chips.push({ text: '🪽 대공', cls: '' });
      if (!t.isNonCombat() && t.hasHiddenDetect()) {
        chips.push({ text: t.sharedHiddenDetect && !stats.hiddenDetect ? '👁️ 은신(버프)' : '👁️ 은신감지', cls: 'unlock' });
      }
      if (!t.isNonCombat() && t.hasLeadPierce()) chips.push({ text: '⚙️ 납 관통', cls: 'unlock' });
      if (!t.isNonCombat() && t.hasArmorPierce()) chips.push({ text: '🛡️ 방어관통', cls: '' });
      if (stats.burnDps) chips.push({ text: `🔥 화상 ${stats.burnDps}/s`, cls: 'unlock' });
      if (stats.burstCount && stats.burstCount > 1) chips.push({ text: `⚡ ${stats.burstCount}연사`, cls: 'unlock' });
      if (t.fireRateBuff > 0 && !t.isNonCombat()) chips.push({ text: `🥁 공속 +${Math.round(t.fireRateBuff * 100)}%`, cls: 'buff' });
      if (t.rangeBuff > 0 && !t.isNonCombat()) chips.push({ text: `📡 사거리 +${Math.round(t.rangeBuff * 100)}%`, cls: 'buff' });
      if (t.discountBuff > 0) chips.push({ text: `🏷️ 업글 -${Math.round(t.discountBuff * 100)}%`, cls: 'buff' });

      this.el.inspBadges.innerHTML = '';
      if (chips.length > 0) {
        this.el.inspBadges.classList.remove('hidden');
        for (const c of chips) {
          const span = document.createElement('span');
          span.className = `trait-chip ${c.cls}`;
          span.textContent = c.text;
          this.el.inspBadges.appendChild(span);
        }
      } else {
        this.el.inspBadges.classList.add('hidden');
      }

      if (def.isFarm) {
        this.el.inspStat1Label.textContent = '웨이브 수입';
        this.el.inspDmg.textContent = `+${stats.income}🪙`;
        this.el.inspStat2Label.textContent = '누적 수익';
        this.el.inspRange.textContent = `${t.totalIncome}🪙`;
        this.el.inspStat3Label.textContent = '전투 여부';
        this.el.inspRate.textContent = '비전투';
        this.el.inspStat4Label.textContent = '설치 한도';
        this.el.inspKills.textContent = `${this.getTowerCountByType(t.type)}/${def.maxCount}`;
        this.el.targetModeRow.classList.add('hidden');
        this.el.inspSpecial.textContent = `매 웨이브 종료/스킵 시 고정 수입 +${stats.income}🪙 생산!`;
      } else if (def.isSupport) {
        this.el.inspStat1Label.textContent = '공속 버프';
        this.el.inspDmg.textContent = `+${Math.round((stats.fireRateBuff || 0) * 100)}%`;
        this.el.inspStat2Label.textContent = '업글 할인';
        this.el.inspRange.textContent = `-${Math.round((stats.discountBuff || 0) * 100)}%`;
        this.el.inspStat3Label.textContent = '버프 사거리';
        this.el.inspRate.textContent = `${stats.range}`;
        this.el.inspStat4Label.textContent = '적용 아군';
        this.el.inspKills.textContent = `${t.affectedCount}기`;
        this.el.targetModeRow.classList.add('hidden');
        const rangeTxt = stats.rangeBuff ? ` · 사거리 +${Math.round(stats.rangeBuff * 100)}%` : '';
        const hidTxt = stats.shareHiddenDetect ? ' · 은신 감지 공유' : '';
        this.el.inspSpecial.textContent = `동일 버프 중복 불가(최고치 1개 적용)${rangeTxt}${hidTxt}`;
      } else {
        const rate = t.getEffectiveFireRate();
        const cdSec = rate > 0 ? (1 / rate).toFixed(2) : '-';
        this.el.inspStat1Label.textContent = '공격력';
        this.el.inspDmg.textContent = `${t.getEffectiveDamage()}`;
        this.el.inspStat2Label.textContent = '사거리';
        this.el.inspRange.textContent = `${t.getRange()}`;
        this.el.inspStat3Label.textContent = '공속(쿨타임)';
        this.el.inspRate.textContent = `${rate.toFixed(2)}/s (${cdSec}s)`;
        this.el.inspStat4Label.textContent = '처치 수';
        this.el.inspKills.textContent = `${t.kills}`;
        this.el.targetModeRow.classList.remove('hidden');

        let specialText = def.special;
        if (t.type === 'watermelon') {
          specialText = `과즙 폭발 반경 ${stats.splash} · 이동속도 ${Math.round((1 - stats.slowFactor) * 100)}% 둔화 (${stats.slowDuration}초)`;
        } else if (t.type === 'chili') {
          const burn = stats.burnDps ? ` · 방어무시 화상 ${stats.burnDps}/s` : '';
          specialText = `치명타 ${Math.round(stats.critChance * 100)}% (${stats.critMult}배)${burn}`;
        } else if (t.type === 'pig') {
          const sp = stats.splash ? `폭발 반경 ${stats.splash} (납/방어 관통)` : '단일 강타 (Lv.2 납 관통)';
          const st = stats.stunChance ? ` · 기절 ${Math.round(stats.stunChance * 100)}%` : '';
          specialText = `${sp}${st}`;
        } else if (t.type === 'redginseng') {
          specialText = `사포닌 납/방어 완전 관통 · 폭발 반경 ${stats.splash}${stats.burstCount > 1 ? ' · 2연발' : ''}`;
        }
        this.el.inspSpecial.textContent = specialText;
      }

      if (next) {
        const parts = [];
        if (def.isFarm) {
          parts.push(`수입 ${stats.income}→${next.income}🪙`);
        } else if (def.isSupport) {
          parts.push(`공속 +${Math.round(next.fireRateBuff * 100)}%`);
          parts.push(`할인 -${Math.round(next.discountBuff * 100)}%`);
          parts.push(`사거리 ${next.range}`);
        } else {
          parts.push(`공격 ${stats.damage}→${next.damage}`);
          parts.push(`사거리 ${stats.range}→${next.range}`);
          parts.push(`공속 ${stats.fireRate}→${next.fireRate}`);
        }
        const unlock = next.unlockNote ? ` · 🔓 ${next.unlockNote}` : '';
        this.el.inspNext.textContent = `다음 Lv.${t.level + 1}: ${parts.join(' / ')}${unlock}`;
        this.el.inspNext.classList.remove('hidden');
      } else {
        this.el.inspNext.classList.add('hidden');
      }

      this.el.btnTargetMode.textContent = t.getTargetMode().label;
      this.el.inspSellVal.textContent = t.getSellValue();

      if (upCost > 0) {
        this.el.btnUpgrade.disabled = this.coins < upCost;
        this.el.btnUpgrade.classList.remove('maxed');
        const discountTag = upCost < baseCost ? ` (-${Math.round(t.discountBuff * 100)}%)` : '';
        this.el.btnUpgrade.innerHTML = `⬆️ Lv.${t.level + 1} <span>🪙 ${upCost}${discountTag}</span>`;
      } else {
        this.el.btnUpgrade.disabled = true;
        this.el.btnUpgrade.classList.add('maxed');
        this.el.btnUpgrade.innerHTML = '⭐ Lv.5 MAX 달성';
      }
    }

    updateWavePreview() {
      if (this.waveActive || !this.hasNextWave()) {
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
        const tags = [];
        if (def.hidden) tags.push('은신');
        if (def.lead) tags.push('납');
        if (def.flying) tags.push('비행');
        if (def.defense) tags.push(`방어${Math.round(def.defense * 100)}%`);
        if (def.isBreaker) tags.push('3분열');
        const tagText = tags.length > 0 ? ` [${tags.join('·')}]` : '';

        const chip = document.createElement('span');
        chip.className = 'preview-chip';
        chip.textContent = `${def.emoji} ${def.name} ×${count}${tagText}`;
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
      this.el.bossName.textContent = `🌪️ ${boss.def.name} [🛡️${Math.round(boss.defense * 100)}% · ⚡타워기절]`;
      this.el.bossHpText.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
      this.el.bossBarFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    }

    showResultModal(isVictory) {
      this.gameOver = true;
      this.waveActive = false;

      const diff = this.getDifficulty();
      const earnedMedals = isVictory
        ? diff.rewardMedal
        : Math.max(10, Math.round(this.wave * 8 * diff.hpMult));
      this.addMedals(earnedMedals);

      this.el.resultOverlay.classList.remove('hidden');
      this.el.resWave.textContent = this.wave;
      this.el.resKills.textContent = this.totalKills;
      this.el.resMedals.textContent = `+${earnedMedals} 🏅`;

      if (isVictory) {
        this.saveClearedMap(this.selectedMapId);
        this.sound.victory();
        this.el.resultEmoji.textContent = '🎉⛰️';
        this.el.resultTitle.textContent = `${this.mapDef.name} 수호 완료!`;
        this.el.resultDesc.textContent = `${diff.badge} 난이도 클리어! 진안 메달 +${earnedMedals}과 도감 스탬프를 획득했어요!`;
        this.el.btnEndless.classList.remove('hidden');
      } else {
        this.sound.defeat();
        this.el.resultEmoji.textContent = '🌧️⛰️';
        this.el.resultTitle.textContent = `${this.mapDef.goalName} 방어 실패...`;
        this.el.resultDesc.textContent = `대기실에서 출격 덱을 조정하거나 난이도를 바꿔 다시 도전해 보세요!`;
        this.el.btnEndless.classList.add('hidden');
      }
    }

    pickTarget(tower) {
      if (tower.isNonCombat() || tower.stunTimer > 0) return null;

      const range = tower.getRange();
      const canSeeHidden = tower.hasHiddenDetect();
      const canHitFlying = tower.hasFlyingDetect();
      const inRange = [];

      for (const e of this.enemies) {
        if (e.dead) continue;
        if (e.hidden && !canSeeHidden) continue;
        if (e.flying && !canHitFlying) continue;
        const d = Math.hypot(e.x - tower.x, e.y - tower.y);
        if (d <= range + e.radius * 0.5) {
          inRange.push({ e, d });
        }
      }
      if (inRange.length === 0) return null;

      const mode = tower.getTargetMode().id;
      if (mode === 'first') {
        inRange.sort((a, b) => b.e.distTraveled - a.e.distTraveled);
      } else if (mode === 'last') {
        inRange.sort((a, b) => a.e.distTraveled - b.e.distTraveled);
      } else if (mode === 'strongest') {
        inRange.sort((a, b) => b.e.hp - a.e.hp || b.e.distTraveled - a.e.distTraveled);
      } else if (mode === 'weakest') {
        inRange.sort((a, b) => a.e.hp - b.e.hp || b.e.distTraveled - a.e.distTraveled);
      } else {
        inRange.sort((a, b) => a.d - b.d);
      }
      return inRange[0].e;
    }

    fireTower(tower, target, isBurstFollowup = false) {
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
        stunChance: stats.stunChance || 0,
        stunDuration: stats.stunDuration || 0,
        leadPierce: Boolean(stats.leadPierce),
        armorPierce: Boolean(stats.armorPierce),
        burnDps: stats.burnDps || 0,
        burnDuration: stats.burnDuration || 0,
      });

      if (!isBurstFollowup && stats.burstCount && stats.burstCount > 1) {
        tower.burstRemaining = stats.burstCount - 1;
        tower.burstTimer = 0.085;
      }

      this.sound.shoot(tower.type);
    }

    update(dt) {
      this.time += dt;
      if (this.spaFlash > 0) this.spaFlash = Math.max(0, this.spaFlash - dt * 1.4);
      if (this.pagodaFlash > 0) this.pagodaFlash = Math.max(0, this.pagodaFlash - dt * 1.6);
      if (this.houseShake > 0) this.houseShake = Math.max(0, this.houseShake - dt * 2.5);

      if (this.inLobby || !this.started || this.paused || this.bookOpen || this.gameOver) return;

      const simDt = dt * this.speedMult;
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

      for (let i = this.activeSpawners.length - 1; i >= 0; i--) {
        const sp = this.activeSpawners[i];
        sp.timer += simDt;
        while (sp.queue.length > 0 && sp.queue[0].time <= sp.timer) {
          const item = sp.queue.shift();
          this.enemies.push(new Enemy(item.type, this.pathPoints, item.hpScale, item.speedScale || 1));
        }
        if (sp.queue.length === 0) {
          this.activeSpawners.splice(i, 1);
        }
      }

      if (this.waveActive) {
        const prevTimerSec = Math.ceil(this.waveTimer);
        const prevSkipState = this.canSkipWave();
        const prevWaitSec = Math.ceil(this.skipUnlockDelay - this.waveElapsed);

        this.waveElapsed += simDt;
        if (this.hasNextWave()) {
          this.waveTimer = Math.max(0, this.waveTimer - simDt);
        }

        if (
          Math.ceil(this.waveTimer) !== prevTimerSec ||
          this.canSkipWave() !== prevSkipState ||
          Math.ceil(this.skipUnlockDelay - this.waveElapsed) !== prevWaitSec
        ) {
          hudDirty = true;
        }
      } else if (this.wave > 0 && this.hasNextWave() && this.intermissionTimer > 0) {
        const prevInter = Math.ceil(this.intermissionTimer);
        this.intermissionTimer = Math.max(0, this.intermissionTimer - simDt);
        if (Math.ceil(this.intermissionTimer) !== prevInter) hudDirty = true;
      }

      for (const e of [...this.enemies]) {
        if (e.dead) continue;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - simDt);
        if (e.immunePopupCd > 0) e.immunePopupCd = Math.max(0, e.immunePopupCd - simDt);

        if (e.burnTimer > 0) {
          e.burnTimer -= simDt;
          e.burnTickAcc += simDt;
          if (e.burnTickAcc >= 0.5) {
            e.burnTickAcc -= 0.5;
            this.damageEnemy(e, e.burnDps * 0.5, e.burnSource, { isDoT: true, armorPierce: true, leadPierce: true });
            this.spawnBurst(e.x, e.y, '#ff7b3b', 2);
            if (e.dead) continue;
          }
        }

        if (e.slowTimer > 0) {
          e.slowTimer -= simDt;
          if (e.slowTimer <= 0) e.slowFactor = 1;
        }
        if (e.stunTimer > 0) {
          e.stunTimer -= simDt;
          continue;
        }

        if (e.isBoss) {
          if (e.stunTelegraph > 0) {
            e.stunTelegraph -= simDt;
            if (e.stunTelegraph <= 0) {
              this.triggerBossStunWave(e);
              e.bossStunCd = e.def.stunCooldown || 7.5;
            }
          } else {
            e.bossStunCd -= simDt;
            if (e.bossStunCd <= 0) {
              e.stunTelegraph = 0.85;
            }
          }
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
          hudDirty = true;
          if (this.lives <= 0) {
            this.updateHUD();
            this.showResultModal(false);
            return;
          }
        }
      }

      let supportRecovered = false;
      for (const t of this.towers) {
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - simDt * 6);

        if (t.stunTimer > 0) {
          t.stunTimer = Math.max(0, t.stunTimer - simDt);
          if (t.stunTimer <= 0 && t.getDef().isSupport) {
            supportRecovered = true;
          }
          continue;
        }

        if (t.isNonCombat()) continue;

        if (t.burstRemaining > 0) {
          t.burstTimer -= simDt;
          if (t.burstTimer <= 0) {
            const bt = this.pickTarget(t);
            if (bt) {
              this.fireTower(t, bt, true);
              t.burstRemaining -= 1;
              t.burstTimer = 0.085;
            } else {
              t.burstRemaining = 0;
            }
          }
        }

        if (t.cooldown > 0) t.cooldown -= simDt;

        const target = this.pickTarget(t);
        if (target) {
          t.angle = Math.atan2(target.y - t.y, target.x - t.x);
          if (t.cooldown <= 0) {
            this.fireTower(t, target, false);
            const rate = t.getEffectiveFireRate();
            t.cooldown = rate > 0 ? 1 / rate : 1;
          }
        }
      }
      if (supportRecovered) {
        this.recalculateAuras();
        if (this.selectedTower) this.updateInspector();
      }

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

      if (this.waveActive) {
        if (this.activeSpawners.length === 0 && this.enemies.length === 0) {
          this.onWaveCleared();
          hudDirty = false;
        } else if (this.autoWave && this.canSkipWave()) {
          this.skipWave();
          hudDirty = false;
        } else if (this.hasNextWave() && this.waveTimer <= 0) {
          this.grantWaveBonus(this.wave, { skipped: false });
          this.startNextWave(true);
          hudDirty = false;
        }
      } else if (this.wave > 0 && this.hasNextWave() && this.intermissionTimer <= 0 && !this.gameOver) {
        this.startNextWave(false);
        hudDirty = false;
      }

      if (hudDirty) this.updateHUD();
    }

    applyBurnIfAny(enemy, p) {
      if (!p.burnDps || !p.burnDuration) return;
      enemy.burnDps = Math.max(enemy.burnDps, p.burnDps);
      enemy.burnTimer = Math.max(enemy.burnTimer, p.burnDuration);
      enemy.burnSource = p.tower;
    }

    resolveProjectileHit(p) {
      const hitOpts = {
        leadPierce: p.leadPierce,
        armorPierce: p.armorPierce,
      };

      if (p.splash > 0) {
        const ringColor =
          p.towerType === 'watermelon' ? '#62d0ff' :
          p.towerType === 'redginseng' ? '#ffbf3c' :
          p.towerType === 'chili' ? '#ff6b4a' : '#ff9eb5';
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
        if (p.towerType === 'pig' || p.towerType === 'redginseng' || p.towerType === 'chili') {
          this.sound.splash();
        }

        for (const e of [...this.enemies]) {
          if (e.dead) continue;
          if (Math.hypot(e.x - p.targetX, e.y - p.targetY) <= p.splash + e.radius) {
            if (p.slowFactor) {
              e.slowFactor = Math.min(e.slowFactor, p.slowFactor);
              e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
            }
            if (p.stunChance && Math.random() < p.stunChance) {
              e.stunTimer = Math.max(e.stunTimer, p.stunDuration || 0.4);
            }
            this.applyBurnIfAny(e, p);
            this.damageEnemy(e, p.damage, p.tower, { ...hitOpts, isSpecial: p.isCrit && e === p.target });
          }
        }
      } else if (p.target && !p.target.dead) {
        if (p.isCrit) {
          this.spawnBurst(p.target.x, p.target.y, '#ff6b4a', 9);
        }
        if (p.stunChance && Math.random() < p.stunChance) {
          p.target.stunTimer = Math.max(p.target.stunTimer, p.stunDuration || 0.4);
        }
        this.applyBurnIfAny(p.target, p);
        this.damageEnemy(p.target, p.damage, p.tower, { ...hitOpts, isSpecial: p.isCrit });
      }
    }

    onWaveCleared() {
      this.waveActive = false;
      this.grantWaveBonus(this.wave, { skipped: false });

      if (!this.hasNextWave()) {
        this.updateHUD();
        this.updateInspector();
        this.showResultModal(true);
        return;
      }

      this.intermissionTimer = CONST.INTERMISSION_SECONDS;
      this.updateHUD();
      this.updateInspector();
      this.updateWavePreview();
    }

    loop(now) {
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      this.update(dt);
      if (!this.inLobby) {
        this.renderer.render(this);
      }

      requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.jinanGame = new JinanGame();
  });
})();
