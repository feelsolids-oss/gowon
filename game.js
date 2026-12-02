(function () {
  const {
    CONST,
    SPECIAL_SPOT_STYLES,
    OBSTACLE_THEMES,
    TOWER_FAMILIES,
    TAGS,
    WAVE_MODS,
    WAVE_MOD_ORDER,
    MAPS,
    MAP_ORDER,
    DIFFICULTIES,
    DIFFICULTY_ORDER,
    normalizeDifficultyId,
    DEFAULT_UNLOCKED,
    DEFAULT_LOADOUT,
    TOWERS,
    TOWER_ORDER,
    ENEMIES,
    ENCYCLOPEDIA,
    ACHIEVEMENTS,
    RESEARCH_BRANCHES,
    RESEARCH_NODES,
    RESEARCH_MAX_LEVEL,
    RESEARCH_MASTER_MAX_SLOTS,
    RESEARCH_COSTS,
    JINAN_REGIONS,
    JINAN_SCHOOLS,
    normalizeJinanSchool,
    ANTICHEAT_LIMITS,
    BLITZ,
    SEASONS,
    MAP_RECON,
    getActiveSeason,
    CloudClient,
    getWaveDef,
    getWaveClearBonus,
    getSkipBonus,
    computeBlockedTiles,
    computeCliffTiles,
    getAllPathPixelPoints,
    getPathPixelPoints,
    SoundManager,
    BGMManager,
    JinanRenderer,
    TowerIcons,
    COMMANDERS,
    COMMANDER_ORDER,
    CommanderArt,
    AchievementSystem,
  } = window.JinanTD;

  function renderTowerIcon(towerId, cls = 'tower-svg-icon', fallback = '') {
    if (TowerIcons && TowerIcons.has(towerId)) {
      const def = TOWERS[towerId];
      return TowerIcons.renderImg(towerId, cls, def ? def.name : towerId);
    }
    return fallback || '';
  }

  const STORAGE_KEY_PROFILE = 'jinan_td_profile_v3';
  const LEGACY_PROFILE_V2_KEY = 'jinan_td_profile_v2';
  const LEGACY_MAPS_KEY = 'jinan_td_cleared_maps_v1';
  const TUTORIAL_DONE_KEY = 'gowon_tutorial_done';
  const SHARE_URL = 'https://feelsolids-oss.github.io/gowon/';
  const RANKING_SHARE_URL = 'https://feelsolids-oss.github.io/gowon/ranking.html';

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

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  window.JinanTD.mulberry32 = mulberry32;

  function hashStringSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

  // 항상 한국 표준시(KST, UTC+9) 자정(00:00) 기준으로 YYYY-MM-DD 생성
  function getDateKeyOffset(offsetDays = 0, baseDate = null) {
    if (typeof baseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(baseDate.trim())) {
      const [yy, mm, dd] = baseDate.trim().split('-').map(Number);
      const u = new Date(Date.UTC(yy, mm - 1, dd + offsetDays));
      const y = u.getUTCFullYear();
      const m = String(u.getUTCMonth() + 1).padStart(2, '0');
      const day = String(u.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
    const rawMs = baseDate ? new Date(baseDate).getTime() : Date.now();
    const kst = new Date(rawMs + KST_OFFSET_MS);
    kst.setUTCDate(kst.getUTCDate() + offsetDays);
    const y = kst.getUTCFullYear();
    const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
    const day = String(kst.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  window.JinanTD.getKstDateKey = getDateKeyOffset;

  function getDailyChallenge(dateKey = null) {
    const dk = dateKey || getDateKeyOffset(0);
    const seed = hashStringSeed(`jinan-daily:${dk}`);
    const rng = mulberry32(seed);

    const mapId = MAP_ORDER[Math.floor(rng() * MAP_ORDER.length)];
    const diffId = DIFFICULTY_ORDER[Math.floor(rng() * DIFFICULTY_ORDER.length)];

    const poolAB = TOWER_ORDER.filter((id) => TOWERS[id] && (TOWERS[id].family === 'A' || TOWERS[id].family === 'B'));
    const poolC = TOWER_ORDER.filter((id) => TOWERS[id] && TOWERS[id].family === 'C');
    const poolD = TOWER_ORDER.filter((id) => TOWERS[id] && TOWERS[id].family === 'D');

    const pickOne = (arr) => arr[Math.floor(rng() * arr.length)];
    const loadout = [];
    for (const pool of [poolAB, poolC, poolD]) {
      if (pool.length > 0) {
        const chosen = pickOne(pool);
        if (!loadout.includes(chosen)) loadout.push(chosen);
      }
    }

    const modsPool = Array.isArray(WAVE_MOD_ORDER) ? [...WAVE_MOD_ORDER] : ['fog', 'storm', 'drought', 'harvest', 'northwind', 'quake'];
    for (let i = modsPool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [modsPool[i], modsPool[j]] = [modsPool[j], modsPool[i]];
    }

    // 시즌 기간 중에는 해당 시즌의 테마 모디파이어 1개를 일일 도전 모디파이어 풀 선두에 고정 포함
    const activeSeason = typeof getActiveSeason === 'function' ? getActiveSeason(dk) : null;
    const seasonModId = activeSeason && activeSeason.themeModId && WAVE_MODS && WAVE_MODS[activeSeason.themeModId]
      ? activeSeason.themeModId
      : null;
    if (seasonModId) {
      const idx = modsPool.indexOf(seasonModId);
      if (idx > 0) modsPool.splice(idx, 1);
      if (idx !== 0) modsPool.unshift(seasonModId);
    }

    const modSchedule = {};
    const slots = [5, 9, 13, 17, 21, 24, 28, 32, 36, 39];
    for (let i = 0; i < slots.length; i++) {
      modSchedule[slots[i]] = [modsPool[i % modsPool.length]];
    }

    return {
      date: dk,
      seed,
      mapId,
      diffId,
      loadout,
      modOrder: modsPool,
      modSchedule,
      seasonModId,
    };
  }
  window.JinanTD.getDailyChallenge = getDailyChallenge;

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
      this.level = 0; // 내부 0~5 (표시 Lv.1~Lv.6)
      this.branch = null; // Lv.6 진화 분기 id (판 내에서만 유지)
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
      this.commanderBuff = 0;         // 지휘관 근접 공속 오라
      this.commanderRangeBuff = 0;    // 지휘관 근접 사거리 오라 (힙망이 +12%)
      this.commanderDmgBuff = 0;      // 지휘관 근접 공격력 오라 (빠망이 +8% / 꿀주먹 +15% / 효비 +10%)
      this.commanderHiddenDetect = false; // 지휘관 근접 은신 감지 (번개발)
      this.ultDmgBuff = 0;            // 꿀주먹 궁극기 (+65% 공격력)
      this.ultFireRateBuff = 0;       // 번개발 궁극기 (+70% 공속)
      this.ultArmorPierce = false;    // 꿀주먹 궁극기 (장갑 무시 관통)
      this.spaBuff = 0;               // 액티브 공속 버프
      this.discountBuff = 0;
      this.rangeBuff = 0;
      this.sharedHiddenDetect = false;
      this.sharedFlyingDetect = false;
      this.waveFireRateMult = 1;
      // 진안 수호 연구소 영구 패시브 보정
      this.researchFireRateMult = 1;
      this.researchDamageMult = 1;
      this.researchSupportRangeMult = 1;
      // 진안읍 중앙 로터리 명당 타일(특수 스팟) 버프
      this.spotBuff = null;
    }

    getDef() {
      return TOWERS[this.type];
    }

    getEvolution() {
      if (!this.branch) return null;
      const evos = this.getDef().evolutions;
      if (!Array.isArray(evos)) return null;
      return evos.find((e) => e.id === this.branch) || null;
    }

    getStats() {
      const base = TOWERS[this.type].levels[this.level];
      const evo = this.getEvolution();
      let result = base;

      if (evo && evo.patch) {
        const p = evo.patch;
        const merged = { ...base };
        if (merged.damage > 0 && p.damageMult) {
          merged.damage = Math.max(1, Math.round(merged.damage * p.damageMult));
        }
        if (merged.fireRate > 0 && p.fireRateMult) {
          merged.fireRate = Math.round(merged.fireRate * p.fireRateMult * 100) / 100;
        }
        if (p.rangeAdd) {
          merged.range = (merged.range || 0) + p.rangeAdd;
        }
        if (p.splashAdd) {
          merged.splash = (merged.splash || 0) + p.splashAdd;
        }
        if (Array.isArray(p.addFlags)) {
          for (const f of p.addFlags) {
            if (f === 'incomeBoost') {
              merged.income = Math.round((merged.income || 0) * 1.25);
            } else if (f === 'localDiscount') {
              merged.discountBuff = Math.max(merged.discountBuff || 0, 0.10);
            } else {
              merged[f] = true;
            }
          }
        }
        result = merged;
      }

      // 시즌 축제 테마 버프 (단일 적용 지점 — 시뮬레이션 모드에서는 시즌 무시)
      const g = window.jinanGame;
      const activeSeason = g && !g.simMode && typeof g.getActiveSeason === 'function'
        ? g.getActiveSeason()
        : null;
      if (activeSeason && activeSeason.themeTag && activeSeason.buffPct > 0) {
        const def = TOWERS[this.type];
        if (def && Array.isArray(def.tags) && def.tags.includes(activeSeason.themeTag)) {
          const mult = 1 + activeSeason.buffPct;
          const buffed = result === base ? { ...base } : { ...result };
          if (buffed.damage > 0) {
            buffed.damage = Math.max(1, Math.round(buffed.damage * mult));
          }
          if (buffed.fireRate > 0) {
            buffed.fireRate = Math.round(buffed.fireRate * mult * 100) / 100;
          }
          return buffed;
        }
      }

      return result;
    }

    getNextStats() {
      return TOWERS[this.type].levels[this.level + 1] || null;
    }

    isNonCombat() {
      const def = this.getDef();
      return Boolean(def.isFarm || def.isSupport);
    }

    isAoEAttack() {
      return !this.isNonCombat() && (this.getStats().splash || 0) > 0;
    }

    isSingleTargetAttack() {
      return !this.isNonCombat() && !((this.getStats().splash || 0) > 0);
    }

    hasHiddenDetect() {
      return Boolean(this.getStats().hiddenDetect || this.sharedHiddenDetect || this.commanderHiddenDetect);
    }

    hasFlyingDetect() {
      return Boolean(this.getStats().flyingDetect || this.sharedFlyingDetect || this.onCliff);
    }

    hasLeadPierce() {
      return Boolean(this.getStats().leadPierce || this.ultArmorPierce);
    }

    hasArmorPierce() {
      return Boolean(this.getStats().armorPierce || this.ultArmorPierce);
    }

    getRange() {
      const base = this.getStats().range;
      if (this.getDef().isFarm) return base;
      const spotRange = (this.spotBuff && this.spotBuff.rangeBonus) || 0;
      if (this.getDef().isSupport) {
        const resSupRangeAdd = (this.researchRangeMult || this.researchSupportRangeMult || 1) - 1;
        const spotAuraRadius = (this.spotBuff && this.spotBuff.splashBonus) || 0;
        return Math.round(base * (1 + resSupRangeAdd + spotRange + spotAuraRadius));
      }
      // 밸런스 안전장치: 명당 타일 · 연구소 · 지휘관 · 오라 · 고지대 버프는 모두 합연산(+) 고정
      const cliffBonus = this.onCliff ? CONST.CLIFF_RANGE_BONUS : 0;
      const resRangeAdd = (this.researchRangeMult || 1) - 1;
      const totalRangeMult = 1 + this.rangeBuff + cliffBonus + (this.commanderRangeBuff || 0) + resRangeAdd + spotRange;
      return Math.round(base * totalRangeMult);
    }

    getEffectiveDamage() {
      const base = this.getStats().damage;
      if (!base) return 0;
      // 밸런스 안전장치: 명당 타일 · 연구소 · 지휘관 · 궁극기 공격력 버프 합연산(+) 고정
      const spotDmg = (this.spotBuff && this.spotBuff.damageBonus) || 0;
      const spotSingleDmg =
        this.spotBuff && this.spotBuff.singleDamageBonus && this.isSingleTargetAttack()
          ? this.spotBuff.singleDamageBonus
          : 0;
      const spotAoEDmg =
        this.spotBuff && this.spotBuff.aoeDamageBonus && this.isAoEAttack()
          ? this.spotBuff.aoeDamageBonus
          : 0;
      const resDmgAdd = (this.researchDamageMult || 1) - 1;
      const totalDmgMult = 1 + (this.commanderDmgBuff || 0) + (this.ultDmgBuff || 0) + resDmgAdd + spotDmg + spotSingleDmg + spotAoEDmg;
      return Math.max(1, Math.round(base * totalDmgMult));
    }

    getEffectiveFireRate() {
      const base = this.getStats().fireRate;
      if (!base) return 0;
      const aoeMult = this.isAoEAttack()
        ? (typeof CONST.AOE_FIRE_RATE_MULT === 'number' ? CONST.AOE_FIRE_RATE_MULT : 0.85)
        : 1;
      // 밸런스 안전장치: 명당 타일 · 연구소 · 지휘관 · 궁극기 · 오라 공속 버프 합연산(+) 고정
      const spotRate = (this.spotBuff && this.spotBuff.fireRateBonus) || 0;
      const resRateAdd = (this.researchFireRateMult || 1) - 1;
      const totalRateMult =
        1 +
        this.fireRateBuff +
        (this.commanderBuff || 0) +
        (this.ultFireRateBuff || 0) +
        (this.spaBuff || 0) +
        resRateAdd +
        spotRate;
      return (
        base *
        aoeMult *
        totalRateMult *
        (this.waveFireRateMult || 1) *
        (this.rapidFormationMult || 1)
      );
    }

    getEffectiveSplash() {
      const base = this.getStats().splash || 0;
      if (!base) return 0;
      // 밸런스 안전장치: 범위/스플래시 반경 버프 합연산(+) 고정
      const spotSplash = (this.spotBuff && this.spotBuff.splashBonus) || 0;
      const resSplashAdd = (this.researchSplashMult || 1) - 1;
      return Math.round(base * (1 + resSplashAdd + spotSplash));
    }

    getDebuffDurationMult() {
      // 밸런스 안전장치: 디버프/감속 지속시간 & 감속/스턴 효율 버프 합연산(+) 고정
      const spotDebuff = (this.spotBuff && this.spotBuff.debuffDurationBonus) || 0;
      const spotCc = (this.spotBuff && this.spotBuff.ccEfficiencyBonus) || 0;
      const resDebuffAdd = (this.researchDebuffDurMult || 1) - 1;
      return 1 + resDebuffAdd + spotDebuff + spotCc;
    }

    getCcEfficiencyBonus() {
      return (this.spotBuff && this.spotBuff.ccEfficiencyBonus) || 0;
    }

    getSpecialEfficiencyBonus() {
      return (this.spotBuff && this.spotBuff.specialEfficiencyBonus) || 0;
    }

    getBaseUpgradeCost() {
      return this.getStats().upgradeCost || 0;
    }

    getUpgradeCost() {
      const raw = this.getBaseUpgradeCost();
      if (!raw) return 0;
      const spotDiscount = (this.spotBuff && this.spotBuff.discountBonus) || 0;
      const totalDiscount = Math.min(0.60, (this.discountBuff || 0) + spotDiscount);
      return Math.max(1, Math.round(raw * (1 - totalDiscount)));
    }

    getSellValue(extraRate = 0, baseRate = 0.70) {
      return Math.round(this.totalSpent * ((baseRate || 0.70) + (extraRate || 0)));
    }

    getTargetMode() {
      return TARGET_MODES[this.targetModeIdx];
    }
  }

  class Enemy {
    constructor(type, pathPoints, hpScale = 1, speedScale = 1, startWpIndex = 1, startPos = null, startDist = 0, randFn = null, pathIndex = 0) {
      const def = ENEMIES[type];
      this.type = type;
      this.def = def;
      this.pathIndex = pathIndex;
      this.pathPoints = pathPoints;
      this.maxHp = Math.round(def.hp * hpScale);
      this.hp = this.maxHp;
      this.baseSpeed = def.speed * speedScale;
      this.reward = def.reward;
      this.damage = def.damage;
      this.radius = def.radius;
      this.isBoss = !!def.isBoss;

      // TDS 4대 특수 속성 + 고정 방어(Flat Armor) + 은신해제(Decamo)/방어파쇄(Armor Shred) 상태
      this.hidden = !!def.hidden;
      this.decamoed = false;
      this.lead = !!def.lead;
      this.armored = !!def.armored;
      this.baseFlatArmor = def.flatArmor || 0;
      this.flatArmor = this.baseFlatArmor;
      this.baseDefense = def.defense || 0;
      this.defense = this.baseDefense;
      this.armorShredded = 0;
      this.flying = !!def.flying;
      this.aoeResist = typeof def.aoeResist === 'number' ? def.aoeResist : 0;
      this.spreadRunner = Boolean(def.spreadRunner);

      // 보스 액티브 기믹 (보호막 · 광폭 가속)
      this.shieldHp = 0;
      this.maxShieldHp = 0;
      this.hasteTimer = 0;
      this.hasteMult = 1;
      this.resistPopupCd = 0;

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

      // 화상 DoT 상태
      this.burnDps = 0;
      this.burnTimer = 0;
      this.burnTickAcc = 0;
      this.burnSource = null;

      // 보스 타워 기절 충격파 기믹
      this.bossStunCd = def.isBoss ? 4.2 : 0;
      this.stunTelegraph = 0;

      this.dead = false;
      this.reachedEnd = false;
      this.seed = (randFn ? randFn() : Math.random()) * 10;
      this.balloonPhase = (randFn ? randFn() : Math.random()) * Math.PI * 2;
    }
  }

  class JinanGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.renderer = new JinanRenderer(this.canvas);
      this.sound = new SoundManager();
      this.bgm = BGMManager ? new BGMManager(this.sound) : null;

      this._rng = Math.random;
      this.simMode = false;
      this.isDailyRun = false;
      this.blitzMode = false;
      this._savedNormalLoadout = null;
      this._dailyDateOverride = null;
      // 개발·검증용 날짜 오버라이드 (?date=YYYY-MM-DD) — 배포 환경에 무해
      this._debugDateKey = null;
      try {
        const qp = new URLSearchParams(window.location.search);
        const rawDate = qp.get('date');
        if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
          this._debugDateKey = rawDate.trim();
        }
      } catch (_) {}

      this.loadProfile();

      this.selectedMapId = 'maisan';
      this.selectedDifficultyId = 'easy';
      this.activeLobbyTab = 'inventory';
      this.activeFamily = 'all';
      this.activeBookTab = 'specialties';
      this.activeRankSubtab = 'players';
      this.activeRankSeason = 'alltime';
      this.authMode = 'login';
      this.authOpen = false;
      this._cloudSaveTimer = null;
      this.cloud = CloudClient ? new CloudClient() : null;

      // 로비(대기실)에서 시작!
      this.inLobby = true;
      this.started = false;
      this.paused = false;
      this.pausedByRotate = false;
      this.bookOpen = false;
      this.helpOpen = false;
      this.activeHelpTab = 'controls';
      this._pausedBeforeHelp = false;
      this._pauseOverlayWasOpenBeforeHelp = false;
      this.smartDeckPickerOpen = false;
      this._smartDeckTipText = '';
      this._usedSmartDeckSnapshot = null;
      this._activeReconIdx = 0;
      this.gameOver = false;
      this.endlessMode = false;
      this.speedMult = 1;
      this.autoWave = false;

      this.time = 0;
      this.lastFrameTime = performance.now();
      this.keysHeld = new Set();
      this.dragState = null;
      this._lastDropAt = 0;
      this._lastPanAt = 0;
      this.portraitZoomEnabled = true;
      this._isMapPanningMode = false;
      this._dragEdgePanRaf = null;
      this._mousePanState = null;
      if (this.simMode && document.body) {
        document.body.classList.add('sim-mode');
      }

      this.resetState(this.selectedMapId);
      this.cacheDOM();
      this.populateAffiliationSelects();
      this.renderLobby();
      this.buildShopUI();
      this.renderEncyclopedia();
      this.bindEvents();
      this.updateHUD();
      this.updateInspector();
      this.updateWavePreview();
      this.initTitleScreen();
      this.initCloud();
      if (CommanderArt && typeof CommanderArt.onAnyReady === 'function') {
        CommanderArt.onAnyReady(() => {
          if (this.inLobby && !this.simMode) this.renderLobby();
        });
      }

      requestAnimationFrame((t) => this.loop(t));
    }

    // ==================== localStorage 프로필 v3 자동 저장/마이그레이션 ====================
    loadProfile() {
      let profile = null;
      try {
        const rawV3 = localStorage.getItem(STORAGE_KEY_PROFILE);
        if (rawV3) {
          profile = JSON.parse(rawV3);
        } else {
          // v2 프로필이 있으면 v3로 승격 (v2 키는 삭제하지 않음)
          const rawV2 = localStorage.getItem(LEGACY_PROFILE_V2_KEY);
          if (rawV2) profile = JSON.parse(rawV2);
        }
      } catch (e) {}

      let legacyMaps = [];
      try {
        const rawLegacy = localStorage.getItem(LEGACY_MAPS_KEY);
        if (rawLegacy) legacyMaps = JSON.parse(rawLegacy);
      } catch (e) {}

      this.profileVersion = 3;

      this.lobbyCoins = profile && typeof profile.lobbyCoins === 'number'
        ? Math.max(0, profile.lobbyCoins)
        : CONST.STARTER_LOBBY_COINS;

      if (profile && Array.isArray(profile.unlockedTowers) && profile.unlockedTowers.length > 0) {
        const validUnlocked = profile.unlockedTowers.filter((id) => Boolean(TOWERS[id]));
        this.unlockedTowers = new Set(validUnlocked.length > 0 ? validUnlocked : DEFAULT_UNLOCKED);
      } else {
        this.unlockedTowers = new Set(DEFAULT_UNLOCKED);
      }

      // 5인의 수호 지휘관 해금·장착 상태 복원 (힙망이 기본 해금)
      const savedCmds = profile && Array.isArray(profile.unlockedCommanders)
        ? profile.unlockedCommanders.filter((id) => COMMANDERS && COMMANDERS[id])
        : [];
      this.unlockedCommanders = new Set(['hipmangi', ...savedCmds]);
      const savedSelectedCmd = profile && typeof profile.selectedCommanderId === 'string'
        ? profile.selectedCommanderId
        : 'hipmangi';
      this.selectedCommanderId =
        COMMANDERS && COMMANDERS[savedSelectedCmd] && this.unlockedCommanders.has(savedSelectedCmd)
          ? savedSelectedCmd
          : 'hipmangi';

      if (profile && Array.isArray(profile.loadout) && profile.loadout.length > 0) {
        const savedLoadout = profile.loadout
          .filter((id) => this.unlockedTowers.has(id))
          .slice(0, CONST.MAX_LOADOUT);
        this.loadout = savedLoadout.length > 0 ? savedLoadout : [...this.unlockedTowers].slice(0, CONST.MAX_LOADOUT);
      } else {
        this.loadout = [...DEFAULT_LOADOUT];
      }

      const savedMaps = profile && Array.isArray(profile.clearedMaps) ? profile.clearedMaps : legacyMaps;
      this.clearedMaps = new Set(savedMaps.filter((mId) => Boolean(MAPS[mId])));

      const savedModes = profile && Array.isArray(profile.clearedModes) ? profile.clearedModes : [];
      this.clearedModes = new Set(
        savedModes.map((mk) => {
          const [mId, dId] = String(mk).split(':');
          return dId ? `${mId}:${normalizeDifficultyId(dId)}` : mk;
        })
      );

      const rawRecords = profile && profile.records && typeof profile.records === 'object'
        ? JSON.parse(JSON.stringify(profile.records))
        : {};
      this.records = {};
      for (const [mId, diffMap] of Object.entries(rawRecords)) {
        if (!diffMap || typeof diffMap !== 'object') continue;
        this.records[mId] = {};
        for (const [rawD, rec] of Object.entries(diffMap)) {
          const dId = normalizeDifficultyId(rawD);
          const prev = this.records[mId][dId];
          if (!prev) {
            this.records[mId][dId] = rec;
          } else {
            this.records[mId][dId] = {
              stars: Math.max(prev.stars || 0, rec.stars || 0),
              bestWave: Math.max(prev.bestWave || 0, rec.bestWave || 0),
              bestTime: prev.bestTime && rec.bestTime ? Math.min(prev.bestTime, rec.bestTime) : (prev.bestTime || rec.bestTime || null),
              bestKills: Math.max(prev.bestKills || 0, rec.bestKills || 0),
              noLeak: Boolean(prev.noLeak || rec.noLeak),
            };
          }
        }
      }
      this.achievements = profile && profile.achievements && typeof profile.achievements === 'object'
        ? { ...profile.achievements }
        : {};

      const maxResLv = RESEARCH_MAX_LEVEL || 5;
      const maxMasterSlots = RESEARCH_MASTER_MAX_SLOTS || 2;
      const validResearchIds = new Set((RESEARCH_NODES || []).map((n) => n.id));
      this.researchLevels = {};
      if (profile && profile.researchLevels && typeof profile.researchLevels === 'object' && !Array.isArray(profile.researchLevels)) {
        for (const [id, lv] of Object.entries(profile.researchLevels)) {
          if (!validResearchIds.has(id)) continue;
          const clamped = Math.max(0, Math.min(maxResLv, Math.floor(Number(lv) || 0)));
          if (clamped > 0) this.researchLevels[id] = clamped;
        }
      } else if (profile && Array.isArray(profile.research)) {
        // 기존 단발성 연구 배열 세이브 -> 투자 손실 방지를 위해 Lv.2로 자동 승격 마이그레이션
        for (const id of profile.research) {
          if (validResearchIds.has(id)) this.researchLevels[id] = 2;
        }
      } else if (profile && profile.research && typeof profile.research === 'object') {
        for (const [id, flag] of Object.entries(profile.research)) {
          if (flag && validResearchIds.has(id)) this.researchLevels[id] = 2;
        }
      }
      // 하위 호환용 Set 유지
      this.research = new Set(Object.keys(this.researchLevels).filter((id) => (this.researchLevels[id] || 0) > 0));

      const rawEquippedPerks = profile && Array.isArray(profile.equippedMasterPerks)
        ? profile.equippedMasterPerks
        : [];
      this.equippedMasterPerks = [...new Set(rawEquippedPerks)]
        .filter((id) => validResearchIds.has(id) && (this.researchLevels[id] || 0) >= maxResLv)
        .slice(0, maxMasterSlots);

      const rawStats = profile && profile.stats && typeof profile.stats === 'object' ? profile.stats : {};
      this.stats = {
        towerUses: rawStats.towerUses && typeof rawStats.towerUses === 'object' ? { ...rawStats.towerUses } : {},
        killsByType: rawStats.killsByType && typeof rawStats.killsByType === 'object' ? { ...rawStats.killsByType } : {},
        noLeakWins: typeof rawStats.noLeakWins === 'number' ? rawStats.noLeakWins : 0,
        lv6Count: typeof rawStats.lv6Count === 'number' ? rawStats.lv6Count : 0,
        evolutionsCount: typeof rawStats.evolutionsCount === 'number' ? rawStats.evolutionsCount : 0,
        bestWave: typeof rawStats.bestWave === 'number' ? rawStats.bestWave : 0,
        dailyClears: typeof rawStats.dailyClears === 'number' ? rawStats.dailyClears : 0,
        gamesPlayed: typeof rawStats.gamesPlayed === 'number'
          ? rawStats.gamesPlayed
          : Math.max(this.clearedMaps.size, this.clearedModes.size),
        totalWavesCleared: typeof rawStats.totalWavesCleared === 'number'
          ? rawStats.totalWavesCleared
          : (typeof rawStats.bestWave === 'number' ? rawStats.bestWave : 0),
      };

      // 3중 보상 루프 업적(반복 수확 + 다단계 티어 + 전술 체험 + 마일스톤 + 초월 + 칭호) 복원
      const rawAchProg = profile && profile.achProgress && typeof profile.achProgress === 'object' ? profile.achProgress : {};
      const rawHC = rawAchProg.harvestCounters && typeof rawAchProg.harvestCounters === 'object' ? rawAchProg.harvestCounters : {};
      const rawHCl = rawAchProg.harvestClaimed && typeof rawAchProg.harvestClaimed === 'object' ? rawAchProg.harvestClaimed : {};
      this.achProgress = {
        claimedTiers: rawAchProg.claimedTiers && typeof rawAchProg.claimedTiers === 'object' ? { ...rawAchProg.claimedTiers } : {},
        claimedMilestones: Array.isArray(rawAchProg.claimedMilestones) ? [...new Set(rawAchProg.claimedMilestones)] : [],
        claimedTrans: Array.isArray(rawAchProg.claimedTrans) ? [...new Set(rawAchProg.claimedTrans)] : [],
        claimedTactical: Array.isArray(rawAchProg.claimedTactical) ? [...new Set(rawAchProg.claimedTactical)] : [],
        equippedTitle: typeof rawAchProg.equippedTitle === 'string' ? rawAchProg.equippedTitle : '',
        transFlags: rawAchProg.transFlags && typeof rawAchProg.transFlags === 'object' ? { ...rawAchProg.transFlags } : {},
        tacticalFlags: rawAchProg.tacticalFlags && typeof rawAchProg.tacticalFlags === 'object' ? { ...rawAchProg.tacticalFlags } : {},
        harvestCounters: {
          kills: Math.max(0, Math.floor(Number(rawHC.kills) || 0)),
          waves: Math.max(0, Math.floor(Number(rawHC.waves) || 0)),
          builds: Math.max(0, Math.floor(Number(rawHC.builds) || 0)),
          skills: Math.max(0, Math.floor(Number(rawHC.skills) || 0)),
        },
        harvestClaimed: {
          kills: Math.max(0, Math.floor(Number(rawHCl.kills) || 0)),
          waves: Math.max(0, Math.floor(Number(rawHCl.waves) || 0)),
          builds: Math.max(0, Math.floor(Number(rawHCl.builds) || 0)),
          skills: Math.max(0, Math.floor(Number(rawHCl.skills) || 0)),
        },
      };
      try {
        if (this.achProgress.equippedTitle) {
          localStorage.setItem('gowon_equipped_title_v1', this.achProgress.equippedTitle);
        }
      } catch (_) {}

      // 일일 도전 상태 동기화 (날짜가 바뀌면 오늘 도전 정보 갱신, 연속 streak은 전일 클리어 시 유지)
      const todayKey = this.getActiveDailyDateKey();
      const spec = getDailyChallenge(todayKey);
      const savedDaily = profile && profile.daily && typeof profile.daily === 'object' ? profile.daily : null;
      if (savedDaily && savedDaily.date === todayKey) {
        this.daily = {
          date: spec.date,
          seed: spec.seed,
          mapId: spec.mapId,
          diffId: spec.diffId,
          loadout: [...spec.loadout],
          bestWave: savedDaily.bestWave || 0,
          bestStars: savedDaily.bestStars || 0,
          streak: savedDaily.streak || 0,
          attemptsToday: savedDaily.attemptsToday || 0,
          rewardedClear: Boolean(savedDaily.rewardedClear),
          rewardedThreeStar: Boolean(savedDaily.rewardedThreeStar),
          lastClearDate: savedDaily.lastClearDate || null,
        };
      } else {
        const yesterdayKey = getDateKeyOffset(-1, todayKey);
        const keepStreak = savedDaily && savedDaily.lastClearDate === yesterdayKey ? (savedDaily.streak || 0) : 0;
        this.daily = {
          date: spec.date,
          seed: spec.seed,
          mapId: spec.mapId,
          diffId: spec.diffId,
          loadout: [...spec.loadout],
          bestWave: 0,
          bestStars: 0,
          streak: keepStreak,
          attemptsToday: 0,
          rewardedClear: false,
          rewardedThreeStar: false,
          lastClearDate: savedDaily ? (savedDaily.lastClearDate || null) : null,
        };
      }

      // 기존 v1/v2 클리어 기록을 records ★1로 승격 (이미 기록이 있으면 유지)
      for (const modeKey of this.clearedModes) {
        const [mId, dId] = String(modeKey).split(':');
        if (!MAPS[mId] || !DIFFICULTIES[dId]) continue;
        if (!this.records[mId]) this.records[mId] = {};
        if (!this.records[mId][dId]) {
          this.records[mId][dId] = {
            stars: 1,
            bestWave: DIFFICULTIES[dId].maxWaves,
            bestTime: null,
            bestKills: 0,
            noLeak: false,
          };
        } else if ((this.records[mId][dId].stars || 0) < 1) {
          this.records[mId][dId].stars = 1;
        }
      }
      for (const mId of this.clearedMaps) {
        if (!MAPS[mId]) continue;
        if (!this.records[mId]) this.records[mId] = {};
        const hasAnyStar = Object.values(this.records[mId]).some((rec) => rec && (rec.stars || 0) >= 1);
        if (!hasAnyStar) {
          this.records[mId].easy = {
            stars: 1,
            bestWave: DIFFICULTIES.easy.maxWaves,
            bestTime: null,
            bestKills: 0,
            noLeak: false,
          };
        }
      }

      const rawBlitzStars = profile && profile.blitzStars && typeof profile.blitzStars === 'object'
        ? profile.blitzStars
        : {};
      this.blitzStars = {};
      for (const [mId, st] of Object.entries(rawBlitzStars)) {
        const n = Math.max(0, Math.min(3, Math.floor(Number(st) || 0)));
        if (n > 0) this.blitzStars[mId] = n;
      }

      // 효과음 설정 복원 (기존 v3/v2 프로필에 없으면 기본값 true / 70 적용)
      this.soundOn = profile && typeof profile.soundOn === 'boolean' ? profile.soundOn : true;
      const rawVol = profile && typeof profile.soundVolume === 'number' && Number.isFinite(profile.soundVolume)
        ? profile.soundVolume
        : 70;
      this.soundVolume = Math.min(100, Math.max(0, Math.round(rawVol)));
      if (this.sound) {
        if (typeof this.sound.setVolume === 'function') this.sound.setVolume(this.soundVolume);
        if (typeof this.sound.mute === 'function') this.sound.mute(!this.soundOn);
        else this.sound.enabled = this.soundOn;
      }
      if (this.el && typeof this.syncSfxUI === 'function') {
        this.syncSfxUI();
      }

      this.saveProfile();
    }

    rand() {
      return this._rng();
    }

    setSeed(seed) {
      this._rng = seed === null || seed === undefined ? Math.random : mulberry32(seed >>> 0);
    }

    getActiveDailyDateKey() {
      return this._dailyDateOverride || this._debugDateKey || getDateKeyOffset(0);
    }

    getActiveSeason() {
      if (this.simMode) return null;
      if (typeof getActiveSeason !== 'function') return null;
      return getActiveSeason(this.getActiveDailyDateKey(), { ignoreSeason: Boolean(this.simMode) });
    }

    isBlitzRun() {
      return Boolean(this.blitzMode && !this.isDailyRun && !this.simMode && BLITZ);
    }

    formatStarProgressLine(stars, isBlitz = false) {
      const s = Math.max(0, Math.min(3, Math.floor(Number(stars) || 0)));
      const label = isBlitz ? '번개 별점' : '이 맵 별점';
      if (s <= 0) return `${label} 0/3 · 클리어하면 ★1`;
      if (s === 1) return `${label} 1/3 · 체력 50% 이상 유지하면 ★2`;
      if (s === 2) return `${label} 2/3 · 무누수(체력 100%)로 클리어하면 ★3`;
      return `${label} 3/3 · 최고 별점 달성! ✨`;
    }

    toggleBlitzMode(force) {
      const next = typeof force === 'boolean' ? force : !this.blitzMode;
      this.blitzMode = Boolean(next);
      if (this.inLobby) this.renderLobby();
    }

    syncDailyChallenge(dateKeyOverride = null) {
      if (dateKeyOverride !== null) this._dailyDateOverride = dateKeyOverride;
      const todayKey = this.getActiveDailyDateKey();
      const spec = getDailyChallenge(todayKey);
      if (!this.daily || this.daily.date !== todayKey) {
        const yesterdayKey = getDateKeyOffset(-1, todayKey);
        const keepStreak = this.daily && this.daily.lastClearDate === yesterdayKey ? (this.daily.streak || 0) : 0;
        const prevLastClear = this.daily ? (this.daily.lastClearDate || null) : null;
        this.daily = {
          date: spec.date,
          seed: spec.seed,
          mapId: spec.mapId,
          diffId: spec.diffId,
          loadout: [...spec.loadout],
          bestWave: 0,
          bestStars: 0,
          streak: keepStreak,
          attemptsToday: 0,
          rewardedClear: false,
          rewardedThreeStar: false,
          lastClearDate: prevLastClear,
        };
        this.saveProfile();
      }
      return spec;
    }

    serializeProfile() {
      return {
        version: 3,
        lobbyCoins: this.lobbyCoins,
        unlockedTowers: [...this.unlockedTowers],
        unlockedCommanders: this.unlockedCommanders ? [...this.unlockedCommanders] : ['hipmangi'],
        selectedCommanderId: this.selectedCommanderId || 'hipmangi',
        loadout: this.isDailyRun && this._savedNormalLoadout ? this._savedNormalLoadout : this.loadout,
        clearedMaps: [...this.clearedMaps],
        clearedModes: [...this.clearedModes],
        records: this.records || {},
        blitzStars: this.blitzStars ? { ...this.blitzStars } : {},
        achievements: this.achievements || {},
        achProgress: this.achProgress || {
          claimedTiers: {},
          claimedMilestones: [],
          claimedTrans: [],
          claimedTactical: [],
          equippedTitle: '',
          transFlags: {},
          tacticalFlags: {},
          harvestCounters: { kills: 0, waves: 0, builds: 0, skills: 0 },
          harvestClaimed: { kills: 0, waves: 0, builds: 0, skills: 0 },
        },
        research: this.research ? [...this.research] : [],
        researchLevels: this.researchLevels ? { ...this.researchLevels } : {},
        equippedMasterPerks: Array.isArray(this.equippedMasterPerks) ? [...this.equippedMasterPerks] : [],
        stats: this.stats || { towerUses: {}, killsByType: {}, noLeakWins: 0, lv6Count: 0, evolutionsCount: 0, gamesPlayed: 0, totalWavesCleared: 0 },
        daily: this.daily || null,
        soundOn: typeof this.soundOn === 'boolean' ? this.soundOn : true,
        soundVolume: typeof this.soundVolume === 'number' ? this.soundVolume : 70,
        updatedAt: Date.now(),
      };
    }

    saveProfile(skipCloud = false) {
      if (this.simMode) return;
      const payload = this.serializeProfile();
      try {
        localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(payload));
      } catch (e) {}
      if (!skipCloud) {
        this.scheduleCloudSave();
      }
    }

    scheduleCloudSave() {
      if (this.simMode || !this.cloud || !this.cloud.isLoggedIn()) return;
      clearTimeout(this._cloudSaveTimer);
      this._cloudSaveTimer = setTimeout(() => {
        if (!this.simMode && this.cloud && this.cloud.isLoggedIn()) {
          this.cloud.pushCloudSave(this.serializeProfile());
        }
      }, 1200);
    }

    applyMergedCloudSave(cloudSave) {
      if (!cloudSave || typeof cloudSave !== 'object' || !CloudClient) return;
      const localObj = this.serializeProfile();
      const merged = CloudClient.mergeProfiles(localObj, cloudSave);
      try {
        localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(merged));
      } catch (_) {}
      this.loadProfile();
      this.renderLobby();
    }

    async initCloud() {
      if (this.simMode || !this.cloud || !this.cloud.isConfigured()) return;
      try {
        if (this.cloud.isLoggedIn()) {
          const res = await this.cloud.restoreSession();
          if (res.ok) {
            if (res.cloudSave) {
              this.applyMergedCloudSave(res.cloudSave);
            } else {
              await this.cloud.pushCloudSave(this.serializeProfile());
            }
            this.renderLobby();
            if (this.inTitleScreen) this.renderTitleScreen();
          }
        }
      } catch (_) {}
      if (this.inTitleScreen) this.loadTitleTicker();
    }

    submitCloudBattleScore({
      mapId,
      diffId,
      wave,
      kills,
      stars,
      isVictory,
      isEndless,
      playTimeSec,
      wallTimeSec,
      brewCoinsReward,
    }) {
      if (this.simMode || this.isBlitzRun() || !this.cloud || !this.cloud.isLoggedIn() || !wave || wave < 1) return;
      const totalStars = this.getTotalStars();
      const clearedMaps = this.clearedMaps ? this.clearedMaps.size : 0;
      this.cloud
        .submitBattleScore({
          mapId,
          diffId,
          wave,
          kills,
          stars,
          isVictory,
          isEndless,
          totalStars,
          clearedMaps,
          playTimeSec,
          wallTimeSec,
          brewCoinsReward,
        })
        .then((res) => {
          if (res && res.blocked) {
            this.showLobbyToast('⚠️ 비정상적인 전투 기록이 감지되어 대항전 랭킹 등록이 차단되었습니다.');
            return;
          }
          if (res && res.ok && res.result && typeof res.result.score === 'number') {
            this.cloud.invalidateLeaderboards();
            if (this.inLobby) {
              this.renderLobby();
            }
          }
        })
        .catch(() => {});
    }

    ensureAchProgress() {
      if (!this.achProgress || typeof this.achProgress !== 'object') {
        this.achProgress = {};
      }
      if (!this.achProgress.claimedTiers) this.achProgress.claimedTiers = {};
      if (!Array.isArray(this.achProgress.claimedMilestones)) this.achProgress.claimedMilestones = [];
      if (!Array.isArray(this.achProgress.claimedTrans)) this.achProgress.claimedTrans = [];
      if (!Array.isArray(this.achProgress.claimedTactical)) this.achProgress.claimedTactical = [];
      if (!this.achProgress.transFlags) this.achProgress.transFlags = {};
      if (!this.achProgress.tacticalFlags) this.achProgress.tacticalFlags = {};
      if (!this.achProgress.harvestCounters) this.achProgress.harvestCounters = { kills: 0, waves: 0, builds: 0, skills: 0 };
      if (!this.achProgress.harvestClaimed) this.achProgress.harvestClaimed = { kills: 0, waves: 0, builds: 0, skills: 0 };
      return this.achProgress;
    }

    addHarvestProgress(key, delta = 1) {
      if (this.simMode || !delta || delta <= 0) return;
      const ap = this.ensureAchProgress();
      ap.harvestCounters[key] = Math.max(0, Math.floor(Number(ap.harvestCounters[key]) || 0)) + delta;
      if (key === 'waves' && this.stats) {
        this.stats.totalWavesCleared = (this.stats.totalWavesCleared || 0) + delta;
      }
    }

    markTacticalFlag(flagName) {
      if (this.simMode || !flagName) return;
      const ap = this.ensureAchProgress();
      ap.tacticalFlags[flagName] = true;
    }

    getAchievementContext() {
      const kb = (this.stats && this.stats.killsByType) || {};
      let stageStars = 0;
      let maxRecWave = 0;
      let hasNormalClear = false;
      let hasHellClear = false;
      for (const diffMap of Object.values(this.records || {})) {
        if (!diffMap || typeof diffMap !== 'object') continue;
        for (const [dId, rec] of Object.entries(diffMap)) {
          if (!rec) continue;
          const st = Math.max(0, Math.min(3, Number(rec.stars) || 0));
          stageStars += st;
          if ((rec.bestWave || 0) > maxRecWave) maxRecWave = rec.bestWave;
          if (st >= 1 && (dId === 'normal' || dId === 'molten')) hasNormalClear = true;
          if (st >= 1 && (dId === 'hell' || dId === 'fallen')) hasHellClear = true;
        }
      }
      const cloudWave = this.cloud && this.cloud.profile ? Number(this.cloud.profile.best_wave || 0) : 0;
      const cloudGames = this.cloud && this.cloud.profile ? Number(this.cloud.profile.games_played || 0) : 0;
      const bestWave = Math.max(maxRecWave, (this.stats && this.stats.bestWave) || 0, cloudWave);
      const dailyClears = Math.max(
        (this.stats && this.stats.dailyClears) || 0,
        (this.daily && this.daily.streak) || 0,
        this.achievements && this.achievements.comp_daily_clear ? 1 : 0
      );
      const blitzClearCount = Object.values(this.blitzStars || {}).filter((v) => Number(v) >= 1).length;
      return {
        totalKills: kb.total || 0,
        bossKills: kb.boss || 0,
        specialKills: (kb.hidden || 0) + (kb.lead || 0) + (kb.flying || 0) + (kb.breaker || 0),
        bestWave,
        stageStars,
        clearedMapsCount: this.clearedMaps ? this.clearedMaps.size : 0,
        unlockedTowersCount: this.unlockedTowers ? this.unlockedTowers.size : 0,
        unlockedCommandersCount: this.unlockedCommanders ? this.unlockedCommanders.size : 1,
        lv6Count: (this.stats && this.stats.lv6Count) || 0,
        evolutionsCount: (this.stats && this.stats.evolutionsCount) || 0,
        dailyClears,
        gamesPlayed: Math.max((this.stats && this.stats.gamesPlayed) || 0, cloudGames, this.clearedMaps ? this.clearedMaps.size : 0),
        totalWavesCleared: Math.max((this.stats && this.stats.totalWavesCleared) || 0, bestWave),
        noLeakWins: (this.stats && this.stats.noLeakWins) || 0,
        blitzClearCount,
        hasNormalClear,
        hasHellClear,
        transFlags: (this.achProgress && this.achProgress.transFlags) || {},
        tacticalFlags: (this.achProgress && this.achProgress.tacticalFlags) || {},
      };
    }

    getAchievementState() {
      if (!AchievementSystem) return null;
      return AchievementSystem.computeState(this.getAchievementContext(), this.achProgress || {});
    }

    claimHarvestReward(harvestId) {
      const st = this.getAchievementState();
      if (!st || !Array.isArray(st.harvestStates)) return false;
      const item = st.harvestStates.find((x) => x.def.id === harvestId);
      if (!item || !item.canClaim) return false;
      const ap = this.ensureAchProgress();
      ap.harvestClaimed[harvestId] = (ap.harvestClaimed[harvestId] || 0) + item.readyCycles;
      this.lobbyCoins += item.claimableCoins;
      this.saveProfile();
      this.sound.coin();
      this.showLobbyToast(`🌾 [${item.def.name}] ${item.readyCycles}회 수확 완료! 💰+${item.claimableCoins} (이월 ${item.remainder}/${item.def.step}${item.def.unit})`);
      this.renderLobby();
      return true;
    }

    claimTacticalMission(missionId) {
      const st = this.getAchievementState();
      if (!st || !Array.isArray(st.tacticalStates)) return false;
      const item = st.tacticalStates.find((x) => x.def.id === missionId);
      if (!item || !item.canClaim) return false;
      const ap = this.ensureAchProgress();
      if (!ap.claimedTactical.includes(missionId)) ap.claimedTactical.push(missionId);
      this.lobbyCoins += item.def.reward || 0;
      this.saveProfile();
      this.sound.upgrade();
      this.showLobbyToast(`🎯 전술 업적 [${item.def.name}] 수령! 💰+${item.def.reward} · ★+${item.def.stars || 1}`);
      this.renderLobby();
      return true;
    }

    claimAllAchievements() {
      const ap = this.ensureAchProgress();
      let totalCoins = 0;
      let totalStarsGain = 0;
      let claimedItems = 0;

      // 마일스톤 연쇄 해금까지 포함해 최대 3회 패스
      for (let pass = 0; pass < 3; pass++) {
        const st = this.getAchievementState();
        if (!st || st.claimableCount <= 0) break;
        let passClaimed = 0;

        for (const h of st.harvestStates || []) {
          if (!h.canClaim) continue;
          ap.harvestClaimed[h.def.id] = (ap.harvestClaimed[h.def.id] || 0) + h.readyCycles;
          totalCoins += h.claimableCoins;
          claimedItems += h.readyCycles;
          passClaimed += h.readyCycles;
        }
        for (const t of st.trackStates || []) {
          if (!t.canClaim || t.claimableSteps <= 0) continue;
          ap.claimedTiers[t.def.id] = t.claimedTier + t.claimableSteps;
          totalCoins += t.claimableCoins;
          totalStarsGain += t.claimableSteps;
          claimedItems += t.claimableSteps;
          passClaimed += t.claimableSteps;
        }
        for (const tm of st.tacticalStates || []) {
          if (!tm.canClaim) continue;
          if (!ap.claimedTactical.includes(tm.def.id)) ap.claimedTactical.push(tm.def.id);
          totalCoins += tm.def.reward || 0;
          totalStarsGain += tm.def.stars || 1;
          claimedItems += 1;
          passClaimed += 1;
        }
        for (const ts of st.transStates || []) {
          if (!ts.canClaim) continue;
          if (!ap.claimedTrans.includes(ts.def.id)) ap.claimedTrans.push(ts.def.id);
          totalCoins += ts.def.reward || 0;
          totalStarsGain += ts.def.stars || 3;
          claimedItems += 1;
          passClaimed += 1;
        }
        for (const ms of st.milestoneStates || []) {
          if (!ms.canClaim) continue;
          if (!ap.claimedMilestones.includes(ms.def.id)) ap.claimedMilestones.push(ms.def.id);
          totalCoins += ms.def.coins || 0;
          if (ms.def.titleId && !ap.equippedTitle) {
            ap.equippedTitle = ms.def.titleId;
            try { localStorage.setItem('gowon_equipped_title_v1', ms.def.titleId); } catch (_) {}
            if (this.cloud && this.cloud.isLoggedIn() && typeof this.cloud.syncHonorTitle === 'function') {
              this.cloud.syncHonorTitle(ms.def.titleId);
            }
          }
          claimedItems += 1;
          passClaimed += 1;
        }
        if (passClaimed === 0) break;
      }

      if (claimedItems <= 0) return { ok: false, claimedItems: 0, totalCoins: 0 };
      this.lobbyCoins += totalCoins;
      this.saveProfile();
      this.sound.victory();
      const starPart = totalStarsGain > 0 ? ` · ★+${totalStarsGain}` : '';
      this.showLobbyToast(`🎁 보상 ${claimedItems}건 일괄 수령 완료! 💰+${totalCoins.toLocaleString()}${starPart}`);
      this.renderLobby();
      return { ok: true, claimedItems, totalCoins, totalStarsGain };
    }

    claimTieredAchievement(trackId) {
      const st = this.getAchievementState();
      if (!st) return false;
      const item = st.trackStates.find((x) => x.def.id === trackId);
      if (!item || !item.canClaim) return false;

      const ap = this.ensureAchProgress();
      const newTier = item.claimedTier + 1;
      ap.claimedTiers[trackId] = newTier;
      this.lobbyCoins += item.nextReward;
      this.saveProfile();
      this.sound.upgrade();
      this.showLobbyToast(`🏅 [${item.def.name}] ${item.displayTierMeta.name} 달성! 💰+${item.nextReward} & ★+1`);
      this.renderLobby();
      return true;
    }

    claimStarMilestone(msId) {
      const st = this.getAchievementState();
      if (!st) return false;
      const item = st.milestoneStates.find((x) => x.def.id === msId);
      if (!item || !item.canClaim) return false;

      if (!this.achProgress) this.achProgress = { claimedTiers: {}, claimedMilestones: [], claimedTrans: [], equippedTitle: '', transFlags: {} };
      if (!this.achProgress.claimedMilestones.includes(msId)) {
        this.achProgress.claimedMilestones.push(msId);
      }
      if (item.def.coins > 0) this.lobbyCoins += item.def.coins;
      if (item.def.titleId && !this.achProgress.equippedTitle) {
        this.achProgress.equippedTitle = item.def.titleId;
        try { localStorage.setItem('gowon_equipped_title_v1', item.def.titleId); } catch (_) {}
        if (this.cloud && this.cloud.isLoggedIn() && typeof this.cloud.syncHonorTitle === 'function') {
          this.cloud.syncHonorTitle(item.def.titleId);
        }
      }
      this.saveProfile();
      this.sound.upgrade();
      this.showLobbyToast(`🌟 누적 ★${item.def.stars} 마일스톤 수령! ${item.def.summary}`);
      this.renderLobby();
      return true;
    }

    claimTranscendentAchievement(transId) {
      const st = this.getAchievementState();
      if (!st) return false;
      const item = st.transStates.find((x) => x.def.id === transId);
      if (!item || !item.canClaim) return false;

      if (!this.achProgress) this.achProgress = { claimedTiers: {}, claimedMilestones: [], claimedTrans: [], equippedTitle: '', transFlags: {} };
      if (!this.achProgress.claimedTrans.includes(transId)) {
        this.achProgress.claimedTrans.push(transId);
      }
      this.lobbyCoins += item.def.reward;
      this.saveProfile();
      this.sound.upgrade();
      this.showLobbyToast(`🔥 초월 업적 [${item.def.name}] 달성! 💰+${item.def.reward} & ★+${item.def.stars}`);
      this.renderLobby();
      return true;
    }

    equipHonorTitle(titleId) {
      const st = this.getAchievementState();
      if (!st) return false;
      const cleanId = titleId && st.unlockedTitles.includes(titleId) ? titleId : '';
      if (!this.achProgress) this.achProgress = { claimedTiers: {}, claimedMilestones: [], claimedTrans: [], equippedTitle: '', transFlags: {} };
      this.achProgress.equippedTitle = cleanId;
      try {
        if (cleanId) localStorage.setItem('gowon_equipped_title_v1', cleanId);
        else localStorage.removeItem('gowon_equipped_title_v1');
      } catch (_) {}
      this.saveProfile();
      if (this.cloud && this.cloud.isLoggedIn() && typeof this.cloud.syncHonorTitle === 'function') {
        this.cloud.syncHonorTitle(cleanId);
      }
      const tDef = AchievementSystem && cleanId ? AchievementSystem.getTitleDef(cleanId) : null;
      this.sound.upgrade();
      this.showLobbyToast(tDef ? `🎖️ 명예 칭호 [${tDef.label}] 장착 완료!` : '🎖️ 명예 칭호를 해제했습니다.');
      this.renderLobby();
      if (this.inTitleScreen) this.renderTitleScreen();
      return true;
    }

    getResearchLevel(nodeId) {
      if (!this.researchLevels || typeof this.researchLevels !== 'object') return 0;
      const maxLv = RESEARCH_MAX_LEVEL || 5;
      return Math.max(0, Math.min(maxLv, Math.floor(Number(this.researchLevels[nodeId]) || 0)));
    }

    getTotalResearchLevels() {
      let sum = 0;
      for (const node of RESEARCH_NODES || []) {
        sum += this.getResearchLevel(node.id);
      }
      return sum;
    }

    getMaxResearchLevels() {
      const maxLv = RESEARCH_MAX_LEVEL || 5;
      return (Array.isArray(RESEARCH_NODES) ? RESEARCH_NODES.length : 9) * maxLv;
    }

    hasMasterPerk(nodeId) {
      if (this.simMode) return false;
      const maxLv = RESEARCH_MAX_LEVEL || 5;
      return Boolean(
        Array.isArray(this.equippedMasterPerks) &&
        this.equippedMasterPerks.includes(nodeId) &&
        this.getResearchLevel(nodeId) >= maxLv
      );
    }

    toggleMasterPerk(nodeId) {
      const maxLv = RESEARCH_MAX_LEVEL || 5;
      const maxSlots = RESEARCH_MASTER_MAX_SLOTS || 2;
      const node = (RESEARCH_NODES || []).find((n) => n.id === nodeId);
      if (!node || !node.masterPerk) return { ok: false, reason: 'invalid' };
      if (this.getResearchLevel(nodeId) < maxLv) {
        this.sound.error();
        this.showLobbyToast(`🔒 [${node.name}] Lv.${maxLv} 달성 시 마스터 특성 [${node.masterPerk.name}]이 해금됩니다!`);
        return { ok: false, reason: 'not_max_level' };
      }
      if (!Array.isArray(this.equippedMasterPerks)) this.equippedMasterPerks = [];
      const idx = this.equippedMasterPerks.indexOf(nodeId);
      if (idx !== -1) {
        this.equippedMasterPerks.splice(idx, 1);
        this.sound.sell();
        this.showLobbyToast(`🔬 마스터 특성 [${node.masterPerk.name}] 장착 해제`);
      } else {
        if (this.equippedMasterPerks.length >= maxSlots) {
          this.sound.error();
          this.showLobbyToast(`🔬 마스터 특성은 최대 ${maxSlots}개 슬롯까지 장착할 수 있어요! 기존 특성을 먼저 해제해 주세요.`);
          return { ok: false, reason: 'slots_full' };
        }
        this.equippedMasterPerks.push(nodeId);
        this.sound.upgrade();
        this.showLobbyToast(`✨ 마스터 특성 [${node.masterPerk.name}] 장착 완료! (${this.equippedMasterPerks.length}/${maxSlots})`);
      }
      this.saveProfile();
      this.renderLobby();
      return { ok: true, equipped: [...this.equippedMasterPerks] };
    }

    getResearchBonuses() {
      const zero = {
        startCashAdd: 0,
        sellRateAdd: 0,
        firstPlaceDiscount: 0,
        waveBonusAdd: 0,
        allFireRateMult: 0,
        allDamageMult: 0,
        dotDamageMult: 0,
        pierceDamageMult: 0,
        bossArmorDamageMult: 0,
        maxLivesAdd: 0,
        allRangeMult: 0,
        supportRangeMult: 0,
        skillCooldownReduce: 0,
      };
      if (this.simMode) return zero;
      if (Array.isArray(RESEARCH_NODES)) {
        for (const node of RESEARCH_NODES) {
          const lv = this.getResearchLevel(node.id);
          if (lv <= 0 || !node.perLevel) continue;
          for (const [k, perVal] of Object.entries(node.perLevel)) {
            if (typeof zero[k] === 'number') {
              zero[k] = Math.round((zero[k] + perVal * lv) * 10000) / 10000;
            }
          }
        }
      }
      // 누적 별 마일스톤 영구 버프 합산 (AchievementSystem 내부에서 BUFF_CAPS 상한선 강제 클램핑)
      const achSt = this.getAchievementState();
      if (achSt && achSt.milestoneBuffs) {
        const mb = achSt.milestoneBuffs;
        zero.startCashAdd += mb.startCashAdd || 0;
        zero.maxLivesAdd += mb.maxLivesAdd || 0;
        zero.allDamageMult += mb.allDamageMult || 0;
        zero.skillCooldownReduce += mb.skillCooldownReduce || 0;
        zero.allFireRateMult += mb.allFireRateMult || 0;
      }
      return zero;
    }

    syncResearchToTowers() {
      const rb = this.getResearchBonuses();
      const extraSightRange = this.hasMasterPerk('def_support_range') ? 0.05 : 0;
      const rapidMult = this.rapidFormationTimer > 0 && this.hasMasterPerk('off_fire_rate') ? 1.15 : 1;
      for (const t of this.towers) {
        const def = t.getDef();
        t.researchFireRateMult = 1 + rb.allFireRateMult;
        t.rapidFormationMult = rapidMult;
        const isPierceTag = def.family === 'C' || t.hasLeadPierce() || t.hasArmorPierce();
        t.researchDamageMult = 1 + (rb.allDamageMult || 0) + (isPierceTag ? (rb.pierceDamageMult || 0) : 0);
        t.researchRangeMult = 1 + (rb.allRangeMult || 0) + extraSightRange;
        t.researchSupportRangeMult = def.isSupport ? 1 + (rb.allRangeMult || 0) + (rb.supportRangeMult || 0) + extraSightRange : 1;
      }
    }

    getEffectiveTowerCost(type) {
      const def = TOWERS[type];
      if (!def) return 0;
      const rb = this.getResearchBonuses();
      if (!this.firstTowerPlaced && rb.firstPlaceDiscount > 0) {
        return Math.max(1, Math.round(def.cost * (1 - rb.firstPlaceDiscount)));
      }
      return def.cost;
    }

    unlockResearch(nodeId) {
      if (!Array.isArray(RESEARCH_NODES)) return { ok: false, reason: 'no_nodes' };
      const node = RESEARCH_NODES.find((n) => n.id === nodeId);
      if (!node) return { ok: false, reason: 'invalid_node' };
      const maxLv = node.maxLevel || RESEARCH_MAX_LEVEL || 5;
      const curLv = this.getResearchLevel(node.id);
      if (curLv >= maxLv) return { ok: false, reason: 'max_level' };
      const costs = Array.isArray(node.costs) ? node.costs : (RESEARCH_COSTS || [40, 80, 140, 220, 350]);
      const cost = costs[curLv] || node.cost || 100;
      if (this.lobbyCoins < cost) {
        this.sound.error();
        this.showLobbyToast(`💰 브루코인이 부족해요! (${cost} 필요)`);
        return { ok: false, reason: 'no_coins' };
      }
      this.lobbyCoins -= cost;
      const nextLv = curLv + 1;
      this.researchLevels[node.id] = nextLv;
      this.research.add(node.id);

      let masterNote = '';
      if (nextLv >= maxLv && node.masterPerk) {
        const maxSlots = RESEARCH_MASTER_MAX_SLOTS || 2;
        if (!Array.isArray(this.equippedMasterPerks)) this.equippedMasterPerks = [];
        if (this.equippedMasterPerks.length < maxSlots && !this.equippedMasterPerks.includes(node.id)) {
          this.equippedMasterPerks.push(node.id);
          masterNote = ` · ✨ 마스터 특성 [${node.masterPerk.name}] 자동 장착!`;
        } else {
          masterNote = ` · ✨ 마스터 특성 [${node.masterPerk.name}] 해금!`;
        }
      }

      this.saveProfile();
      this.sound.upgrade();
      const effText = typeof node.formatLevelEffect === 'function' ? node.formatLevelEffect(nextLv) : node.desc;
      this.showLobbyToast(`🔬 [${node.name}] Lv.${nextLv}/${maxLv} 강화! (${effText})${masterNote}`);
      this.renderLobby();
      return { ok: true, node, level: nextLv };
    }

    cacheDOM() {
      this.el = {
        // 대기실(Lobby)
        lobbyScreen: document.getElementById('lobby-screen'),
        gameScreen: document.getElementById('game-screen'),
        titleScreen: document.getElementById('title-screen'),
        titleBgCanvas: document.getElementById('title-bg-canvas'),
        titleTickerText: document.getElementById('title-ticker-text'),
        titleHipmangiImg: document.getElementById('title-hipmangi-img'),
        titleHipmangiFallback: document.getElementById('title-hipmangi-fallback'),
        titleMemberBox: document.getElementById('title-member-box'),
        titleMemberBadges: document.getElementById('title-member-badges'),
        titleMemberGreeting: document.getElementById('title-member-greeting'),
        titleMemberRecord: document.getElementById('title-member-record'),
        btnTitleEnter: document.getElementById('btn-title-enter'),
        btnTitleSwitch: document.getElementById('btn-title-switch'),
        titleGuestBox: document.getElementById('title-guest-box'),
        titleAuthSlot: document.getElementById('title-auth-slot'),
        authModalGuestSlot: document.getElementById('auth-modal-guest-slot'),
        btnTitleGuest: document.getElementById('btn-title-guest'),
        btnLobbyTitle: document.getElementById('btn-lobby-title'),
        lobbyCoins: document.getElementById('lobby-coins'),
        lobbyCleared: document.getElementById('lobby-cleared'),
        seasonBanner: document.getElementById('season-banner'),
        seasonName: document.getElementById('season-name'),
        seasonDaysLeft: document.getElementById('season-days-left'),
        seasonCopy: document.getElementById('season-copy'),
        seasonBuffPill: document.getElementById('season-buff-pill'),
        blitzToggleCard: document.getElementById('blitz-toggle-card'),
        btnBlitzToggle: document.getElementById('btn-blitz-toggle'),
        btnLobbyBook: document.getElementById('btn-lobby-book'),
        btnLobbyHelp: document.getElementById('btn-lobby-help'),
        btnSmartDeckToggle: document.getElementById('btn-smart-deck-toggle'),
        smartDeckPicker: document.getElementById('smart-deck-picker'),
        smartDeckTip: document.getElementById('smart-deck-tip'),
        btnAuthOpen: document.getElementById('btn-auth-open'),
        authOverlay: document.getElementById('auth-overlay'),
        btnCloseAuth: document.getElementById('btn-close-auth'),
        authGuestView: document.getElementById('auth-guest-view'),
        authMemberView: document.getElementById('auth-member-view'),
        authTabLogin: document.getElementById('auth-tab-login'),
        authTabSignup: document.getElementById('auth-tab-signup'),
        authTabReset: document.getElementById('auth-tab-reset'),
        authForm: document.getElementById('auth-form'),
        authEmail: document.getElementById('auth-email'),
        authPassword: document.getElementById('auth-password'),
        authSignupFields: document.getElementById('auth-signup-fields'),
        authNickname: document.getElementById('auth-nickname'),
        authPin: document.getElementById('auth-pin'),
        authRegion: document.getElementById('auth-region'),
        authSchool: document.getElementById('auth-school'),
        authCustomSchoolWrap: document.getElementById('auth-custom-school-wrap'),
        authCustomSchool: document.getElementById('auth-custom-school'),
        authFeedback: document.getElementById('auth-feedback'),
        btnAuthSubmit: document.getElementById('btn-auth-submit'),
        btnGotoReset: document.getElementById('btn-goto-reset'),
        authResetForm: document.getElementById('auth-reset-form'),
        resetUsername: document.getElementById('reset-username'),
        resetPin: document.getElementById('reset-pin'),
        resetNewPassword: document.getElementById('reset-new-password'),
        resetFeedback: document.getElementById('reset-feedback'),
        btnResetSubmit: document.getElementById('btn-reset-submit'),
        authMemberNick: document.getElementById('auth-member-nick'),
        authMemberEmail: document.getElementById('auth-member-email'),
        authMemberTotal: document.getElementById('auth-member-total'),
        authMemberBest: document.getElementById('auth-member-best'),
        authMemberWave: document.getElementById('auth-member-wave'),
        profPinBox: document.getElementById('prof-pin-box'),
        profPinStatus: document.getElementById('prof-pin-status'),
        profPinInput: document.getElementById('prof-pin-input'),
        btnProfPinSave: document.getElementById('btn-prof-pin-save'),
        authProfileForm: document.getElementById('auth-profile-form'),
        profNickname: document.getElementById('prof-nickname'),
        profRegion: document.getElementById('prof-region'),
        profSchool: document.getElementById('prof-school'),
        profCustomSchoolWrap: document.getElementById('prof-custom-school-wrap'),
        profCustomSchool: document.getElementById('prof-custom-school'),
        profFeedback: document.getElementById('prof-feedback'),
        btnProfSave: document.getElementById('btn-prof-save'),
        btnCloudSyncNow: document.getElementById('btn-cloud-sync-now'),
        btnAuthLogout: document.getElementById('btn-auth-logout'),
        dailyDateLabel: document.getElementById('daily-date-label'),
        dailyStreakBadge: document.getElementById('daily-streak-badge'),
        dailySpecLine: document.getElementById('daily-spec-line'),
        dailyChips: document.getElementById('daily-chips'),
        btnDailyStart: document.getElementById('btn-daily-start'),
        lobbyMapList: document.getElementById('lobby-map-list'),
        lobbyMapRecon: document.getElementById('lobby-map-recon'),
        lobbyDiffList: document.getElementById('lobby-diff-list'),
        lobbyRosterPanel: document.querySelector('.lobby-roster-panel'),
        highTierGuideBanner: document.getElementById('high-tier-guide-banner'),
        lobbyLoadoutCount: document.getElementById('lobby-loadout-count'),
        lobbySlotsBar: document.getElementById('lobby-slots-bar'),
        lobbyDeckTags: document.getElementById('lobby-deck-tags'),
        lobbyFamilyFilters: document.getElementById('lobby-family-filters'),
        lobbyAchCount: document.getElementById('lobby-ach-count'),
        lobbyAchAlert: document.getElementById('lobby-ach-alert'),
        lobbyResCount: document.getElementById('lobby-res-count'),
        lobbyToast: document.getElementById('lobby-toast'),
        lobbyLoadoutGrid: document.getElementById('lobby-loadout-grid'),
        summaryMap: document.getElementById('summary-map'),
        summaryDiff: document.getElementById('summary-diff'),
        summaryDeck: document.getElementById('summary-deck'),
        summaryMasterPerks: document.getElementById('summary-master-perks'),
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
        hudWaveMods: document.getElementById('hud-wave-mods'),
        shopTotalLimit: document.getElementById('shop-total-limit'),
        mapCornerBadge: document.getElementById('map-corner-badge'),

        btnSkillSpa: document.getElementById('btn-skill-spa'),
        skillSpaIcon: document.getElementById('skill-spa-icon'),
        skillSpaLabel: document.getElementById('skill-spa-label'),
        skillSpaCd: document.getElementById('skill-spa-cd'),
        lobbyCommanderGrid: document.getElementById('lobby-commander-grid'),
        lobbyCommanderBadge: document.getElementById('lobby-commander-badge'),
        summaryCommander: document.getElementById('summary-commander'),
        btnSkillPagoda: document.getElementById('btn-skill-pagoda'),
        skillPagodaCd: document.getElementById('skill-pagoda-cd'),

        btnWave: document.getElementById('btn-wave'),
        btnSkip: document.getElementById('btn-skip'),
        btnBook: document.getElementById('btn-encyclopedia'),
        btnCloseBook: document.getElementById('btn-close-book'),
        btnAuto: document.getElementById('btn-auto'),
        btnSpeed: document.getElementById('btn-speed'),
        btnPause: document.getElementById('btn-pause'),
        btnHudHelp: document.getElementById('btn-hud-help'),
        btnPauseHelp: document.getElementById('btn-pause-help'),
        helpOverlay: document.getElementById('help-overlay'),
        btnCloseHelp: document.getElementById('btn-close-help'),
        helpContent: document.getElementById('help-content'),
        helpPauseNote: document.getElementById('help-pause-note'),
        btnAudioSettings: document.getElementById('btn-audio-settings'),
        audioSettingsPopover: document.getElementById('audio-settings-popover'),
        btnAudioPopClose: document.getElementById('btn-audio-pop-close'),
        btnSfxToggle: document.getElementById('btn-sfx-toggle'),
        sfxVolumeSlider: document.getElementById('sfx-volume-slider'),
        sfxVolumeValue: document.getElementById('sfx-volume-value'),
        btnSound: document.getElementById('btn-sound'),
        btnBgmLobby: document.getElementById('btn-bgm-lobby'),
        btnBgmHud: document.getElementById('btn-bgm-hud'),
        btnBgmPause: document.getElementById('btn-bgm-pause'),
        btnMenu: document.getElementById('btn-menu'),

        wavePreview: document.getElementById('wave-preview'),
        wavePreviewList: document.getElementById('wave-preview-list'),
        bossBarWrap: document.getElementById('boss-bar-wrap'),
        bossName: document.getElementById('boss-name'),
        bossHpText: document.getElementById('boss-hp-text'),
        bossBarFill: document.getElementById('boss-bar-fill'),
        toast: document.getElementById('toast'),
        placePreviewHud: document.getElementById('place-preview-hud'),
        obstacleClearPopover: document.getElementById('obstacle-clear-popover'),
        obsPopTitle: document.getElementById('obs-pop-title'),
        obsPopDesc: document.getElementById('obs-pop-desc'),
        btnObstacleClear: document.getElementById('btn-obstacle-clear'),
        btnObstacleClose: document.getElementById('btn-obstacle-close'),
        dockDragHint: document.getElementById('dock-drag-hint'),
        btnCancelPlace: document.getElementById('btn-cancel-place'),

        pauseOverlay: document.getElementById('pause-overlay'),
        resultOverlay: document.getElementById('result-overlay'),
        resultBlitzBadge: document.getElementById('result-blitz-badge'),
        resultStarProgress: document.getElementById('result-star-progress'),
        bookOverlay: document.getElementById('book-overlay'),
        bookContent: document.getElementById('book-content'),
        bookCompleteBadge: document.getElementById('book-complete-badge'),
        bookSub: document.getElementById('book-sub'),
        bookTabSpecialties: document.getElementById('book-tab-specialties'),
        bookTabLandmarks: document.getElementById('book-tab-landmarks'),

        btnResume: document.getElementById('btn-resume'),
        btnRestartPause: document.getElementById('btn-restart-pause'),
        btnLobbyPause: document.getElementById('btn-lobby-pause'),
        btnRetry: document.getElementById('btn-retry'),
        btnToLobby: document.getElementById('btn-to-lobby'),
        btnEndless: document.getElementById('btn-endless'),
        resultDiagnosis: document.getElementById('result-diagnosis'),
        resultDiagLines: document.getElementById('result-diag-lines'),
        resultDiagRecs: document.getElementById('result-diag-recs'),
        resultResearchReport: document.getElementById('result-research-report'),
        resultResearchLines: document.getElementById('result-research-lines'),
        btnGotoResearchResult: document.getElementById('btn-goto-research-result'),
        resultEndlessGuide: document.getElementById('result-endless-guide'),
        resultRewardNotice: document.getElementById('result-reward-notice'),
        btnRetryRecommended: document.getElementById('btn-retry-recommended'),
        btnShareResult: document.getElementById('btn-share-result'),
        btnSaveCardResult: document.getElementById('btn-save-card-result'),
        btnShareExit: document.getElementById('btn-share-exit'),
        btnSaveCardExit: document.getElementById('btn-save-card-exit'),
        tutorialGuide: document.getElementById('tutorial-guide'),
        tutorialStepBadge: document.getElementById('tutorial-step-badge'),
        tutorialTitle: document.getElementById('tutorial-title'),
        tutorialDesc: document.getElementById('tutorial-desc'),
        btnTutorialSkip: document.getElementById('btn-tutorial-skip'),
        bottomDock: document.querySelector('.bottom-dock'),
        canvasStage: document.querySelector('.canvas-stage'),
        canvasFitWrap: document.querySelector('.canvas-fit-wrap'),
        btnMapZoom: document.getElementById('btn-map-zoom'),
        mapPanBar: document.getElementById('map-pan-bar'),
        mapPanThumb: document.getElementById('map-pan-thumb'),
        towerDragGhost: document.getElementById('tower-drag-ghost'),

        exitConfirmOverlay: document.getElementById('exit-confirm-overlay'),
        exitConfirmTitle: document.getElementById('exit-confirm-title'),
        exitConfirmDesc: document.getElementById('exit-confirm-desc'),
        exitStatWave: document.getElementById('exit-stat-wave'),
        exitStatCombat: document.getElementById('exit-stat-combat'),
        exitStatReward: document.getElementById('exit-stat-reward'),
        exitBreakdown: document.getElementById('exit-breakdown'),
        exitResearchReport: document.getElementById('exit-research-report'),
        exitResearchLines: document.getElementById('exit-research-lines'),
        btnGotoResearchExit: document.getElementById('btn-goto-research-exit'),
        exitRewardNotice: document.getElementById('exit-reward-notice'),
        btnExitConfirm: document.getElementById('btn-exit-confirm'),
        btnExitCancel: document.getElementById('btn-exit-cancel'),

        resultEmoji: document.getElementById('result-emoji'),
        resultHipmangi: document.getElementById('result-hipmangi'),
        pauseHipmangi: document.getElementById('pause-hipmangi'),
        pauseEmojiFallback: document.getElementById('pause-emoji-fallback'),
        tutorialHipmangi: document.getElementById('tutorial-hipmangi'),
        resultStars: document.getElementById('result-stars'),
        resultStarNote: document.getElementById('result-star-note'),
        resultTitle: document.getElementById('result-title'),
        resultDesc: document.getElementById('result-desc'),
        resWave: document.getElementById('res-wave'),
        resKills: document.getElementById('res-kills'),
        resReward: document.getElementById('res-reward'),

        towerShop: document.getElementById('tower-shop'),
        inspBox: document.getElementById('inspector-box'),
        inspEmpty: document.getElementById('inspector-empty'),
        inspCmdAvatar: document.getElementById('insp-cmd-avatar'),
        inspCmdName: document.getElementById('insp-cmd-name'),
        inspCmdRole: document.getElementById('insp-cmd-role'),
        inspCmdPassive: document.getElementById('insp-cmd-passive'),
        inspCmdUlt: document.getElementById('insp-cmd-ult'),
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
        inspEvoBox: document.getElementById('insp-evo-box'),
        targetModeRow: document.getElementById('target-mode-row'),
        btnTargetMode: document.getElementById('btn-target-mode'),
        btnUpgrade: document.getElementById('btn-upgrade'),
        btnSell: document.getElementById('btn-sell'),
        inspSellVal: document.getElementById('insp-sell-val'),
        btnCloseInsp: document.getElementById('btn-close-insp'),
      };
    }

    getDifficulty() {
      const id = normalizeDifficultyId(this.selectedDifficultyId);
      this.selectedDifficultyId = id;
      return DIFFICULTIES[id] || DIFFICULTIES.easy;
    }

    getBaseSellRate() {
      return this.getDifficulty().sellRate || 0.70;
    }

    getCommander() {
      const id = this.selectedCommanderId || 'hipmangi';
      return (COMMANDERS && COMMANDERS[id]) || (COMMANDERS && COMMANDERS.hipmangi) || {
        id: 'hipmangi',
        name: '힙망이',
        emoji: '📣',
        badge: '🚩 힙망이',
        role: '군중제어형',
        themeColor: '#f59e0b',
        auraRgba: '255, 214, 72',
        useHipmangiSheet: true,
        passive: { rangeBuff: 0.12, dmgBuff: 0, fireRateBuff: 0, speedMult: 1.0, shareHidden: false, healEveryWaves: 0 },
        ultimate: { id: 'highland_roar', name: '고원 함성', icon: '📣', cooldown: 55, duration: 5.0, maxUses: null, vfxTheme: 'earthquake', btnGradient: '' },
      };
    }

    selectCommander(cmdId) {
      if (!COMMANDERS || !COMMANDERS[cmdId]) return false;
      if (!this.unlockedCommanders || !this.unlockedCommanders.has(cmdId)) return false;
      this.selectedCommanderId = cmdId;
      this.saveProfile();
      this.sound.upgrade();
      this.showLobbyToast(`🎖️ 출격 지휘관을 [${COMMANDERS[cmdId].name}]으로 변경했습니다!`);
      this.renderLobby();
      return true;
    }

    unlockCommander(cmdId) {
      const cmd = COMMANDERS && COMMANDERS[cmdId];
      if (!cmd) return false;
      if (this.unlockedCommanders.has(cmdId)) {
        return this.selectCommander(cmdId);
      }
      if (this.lobbyCoins < cmd.unlockCost) {
        this.sound.error();
        this.showLobbyToast(`💰 브루코인이 부족해요! (${cmd.unlockCost - this.lobbyCoins} 더 필요)`);
        return false;
      }
      this.lobbyCoins -= cmd.unlockCost;
      this.unlockedCommanders.add(cmdId);
      this.selectedCommanderId = cmdId;
      this.saveProfile();
      this.sound.upgrade();
      this.showLobbyToast(`🎉 지휘관 [${cmd.name}] 영구 해금 & 출격 장착 완료!`);
      this.renderLobby();
      return true;
    }

    getMaxWaves() {
      if (this.isBlitzRun()) return BLITZ.maxWaves;
      return this.getDifficulty().maxWaves;
    }

    resetState(mapId) {
      if (this.dragState && this.dragState.active) {
        this.cancelTowerDrag(false);
      }
      this.pausedByRotate = false;
      this.selectedMapId = MAPS[mapId] ? mapId : 'maisan';
      this.mapDef = MAPS[this.selectedMapId];
      const diff = this.getDifficulty();
      const cmd = this.getCommander();
      this.paths = getAllPathPixelPoints
        ? getAllPathPixelPoints(this.mapDef)
        : [getPathPixelPoints(this.mapDef)];
      this.pathPoints = this.paths[0];
      this.blockedTiles = computeBlockedTiles(this.mapDef);
      this.cliffTiles = computeCliffTiles(this.mapDef);
      this.clearedObstacles = new Set();
      this.selectedObstacle = null;
      if (this.el && this.el.obstacleClearPopover) {
        this.el.obstacleClearPopover.classList.add('hidden');
      }

      const rb = this.getResearchBonuses();
      if (this.isBlitzRun()) {
        this.maxLives = BLITZ.startLives;
      } else {
        const baseLives = diff.startLivesOverride ? diff.startLivesOverride : this.mapDef.startLives;
        this.maxLives = baseLives + rb.maxLivesAdd;
      }
      this.lives = this.maxLives;
      this.coins = this.mapDef.startCoins + (diff.coinBonus || 0) + rb.startCashAdd;
      this.spaBuffTimer = 0;
      this.ultUsesLeft = cmd.ultimate && cmd.ultimate.maxUses !== null && cmd.ultimate.maxUses !== undefined
        ? cmd.ultimate.maxUses
        : null;
      this.ultActiveTimer = 0;
      this.ultTheme = cmd.ultimate ? cmd.ultimate.vfxTheme : 'earthquake';
      this.ultDmgTimer = 0;
      this.ultFireRateTimer = 0;
      this.ultGoldDoubleTimer = 0;
      this.baseImmuneTimer = 0;
      this.ultFlash = 0;
      this.damageCashBank = 0;
      this.firstTowerPlaced = false;
      this.utilityPulseAcc = 0;
      this.rapidFormationTimer = 0;
      this.freeRefundSalesLeft = this.hasMasterPerk('eco_sell_refund') ? 2 : 0;
      this.indomitableUsed = false;
      this.cmdFirstUltHalfReady = this.hasMasterPerk('def_skill_cd');
      this.runSkillUses = 0;
      this.runFamiliesPlaced = new Set();
      this.runCountedGame = false;

      this.wave = 0;
      this.totalKills = 0;
      this.totalLeaks = 0;
      this.waveLeaks = {};
      this.runStats = {
        leakedByEnemy: {},
        leaksByTag: { flying: 0, armor: 0, swarm: 0, hidden: 0, boss: 0, normal: 0 },
        firstLeakWave: 0,
        leakTimes: [],
      };
      this._lastDefeatDiagnosis = null;
      this.runTimeSec = 0;
      this.waveActive = false;
      this.activeSpawners = [];
      this.paidBonusWaves = new Set();
      this.activeWaveMods = new Set();
      this.waveModScheduleOverride = null;
      this.quakeTimer = 8;
      this.lastWaveBonusLog = null;

      this.waveDuration = 0;
      this.waveElapsed = 0;
      this.waveTimer = 0;
      this.skipUnlockDelay = CONST.SKIP_UNLOCK_SECONDS;
      this.intermissionTimer = 0;

      this.towers = [];
      this.runPlacedTypes = new Set();
      this.enemies = [];
      this.projectiles = [];
      this.particles = [];
      this.fallingEnemies = [];
      this.floatingTexts = [];

      this.placingType = null;
      this.closeObstaclePopover();
      this.renderPlacementPreview();
      this.selectedTower = null;
      this.selectedByProximity = false;
      this.proximityTower = null;
      this.hoverTile = null;
      this.inspectedSpot = null;
      this.inspectedSpotTimer = 0;

      // 자유 활보 중앙 출격 지휘관 (선택된 5인 중 1명)
      this.player = {
        id: cmd.id,
        name: cmd.name,
        badge: cmd.badge,
        auraRgba: cmd.auraRgba || '255, 214, 72',
        useHipmangiSheet: Boolean(cmd.useHipmangiSheet),
        x: Math.round(CONST.WIDTH * 0.5),
        y: Math.round(CONST.HEIGHT * 0.52),
        speed: Math.round(195 * ((cmd.passive && cmd.passive.speedMult) || 1)),
        facingLeft: false,
        moveDx: 0,
        moveDy: 1,
        moving: false,
        walkPhase: 0,
        targetX: null,
        targetY: null,
        skillPose: null,
        skillPoseTimer: 0,
      };
      this._alertedBossRef = null;
      if (this.keysHeld) this.keysHeld.clear();
      if (this.renderer && this.renderer.hipmangi) {
        this.renderer.hipmangi.onReady(() => this.syncHipmangiPortraits());
      }

      this.spaCooldown = 0;
      this.pagodaCooldown = 0;
      this.spaFlash = 0;
      this.pagodaFlash = 0;
      this.houseShake = 0;

      this.gameOver = false;
      this.paused = false;
      this.endlessMode = false;
      this.endlessStartKills = 0;
      this.endlessCombatSec = 0;
      this.runStartedWallMs = 0;
      this.endlessStartedWallMs = 0;
      this.exitModalOpen = false;
      this.exitRewardSettled = false;
      this._pausedBeforeExitModal = false;
      this._pauseOverlayWasOpen = false;
      this.tutorialStep = 0;
      this.warnedUpcomingWaves = new Set();
    }

    showLobbyToast(msg) {
      this.el.lobbyToast.textContent = msg;
      this.el.lobbyToast.classList.remove('hidden');
      clearTimeout(this.lobbyToastTimer);
      this.lobbyToastTimer = setTimeout(() => {
        this.el.lobbyToast.classList.add('hidden');
      }, 2600);
    }

    getMapBestStars(mapId) {
      const mapRec = this.records && this.records[mapId];
      if (!mapRec) return 0;
      let best = 0;
      for (const rec of Object.values(mapRec)) {
        if (rec && typeof rec.stars === 'number' && rec.stars > best) best = rec.stars;
      }
      return best;
    }

    formatStarsHtml(stars) {
      const s = Math.max(0, Math.min(3, stars || 0));
      let html = '';
      for (let i = 1; i <= 3; i++) {
        html += `<span class="star-slot${i <= s ? ' filled' : ''}">${i <= s ? '★' : '☆'}</span>`;
      }
      return html;
    }

    renderSeasonBanner() {
      const dk = this.getActiveDailyDateKey();
      const active = this.getActiveSeason();
      let stateTag = 'none';
      if (active) {
        stateTag = 'active';
      } else if (Array.isArray(SEASONS) && SEASONS.length > 0) {
        const first = SEASONS[0];
        if (dk < first.startDate) stateTag = 'before';
        else if (dk > first.endDate) stateTag = 'after';
      }
      if (this.el.lobbyScreen) {
        this.el.lobbyScreen.dataset.seasonState = stateTag;
        this.el.lobbyScreen.dataset.dateKey = dk;
      }
      if (!this.el.seasonBanner) return;
      if (!active) {
        this.el.seasonBanner.classList.add('hidden');
        return;
      }
      this.el.seasonBanner.classList.remove('hidden');
      if (this.el.seasonName) this.el.seasonName.textContent = active.name;
      if (this.el.seasonDaysLeft) {
        const remText = active.daysLeft === 0 ? '오늘 종료' : `남은 ${active.daysLeft + 1}일 (${active.startDate.slice(5)}~${active.endDate.slice(5)})`;
        this.el.seasonDaysLeft.textContent = remText;
      }
      if (this.el.seasonCopy) this.el.seasonCopy.textContent = active.bannerCopy;
      if (this.el.seasonBuffPill) {
        this.el.seasonBuffPill.textContent = `🌿 ${active.themeTag} 태그 +${Math.round((active.buffPct || 0) * 100)}%`;
      }
    }

    // ==================== 대기실(LOBBY) 렌더링 & 상점 해금 ====================
    renderLobby() {
      if (!MAPS[this.selectedMapId]) {
        this.selectedMapId = MAP_ORDER[0] || 'maisan';
      }
      this.el.lobbyCoins.textContent = this.lobbyCoins;
      this.el.lobbyCleared.textContent = `${this.clearedMaps.size} / ${MAP_ORDER.length}`;

      // 0-0. 시즌 축제 테마 배너
      this.renderSeasonBanner();

      // 0. 일일 도전 카드 렌더링
      const dailySpec = this.syncDailyChallenge();
      if (this.el.dailyDateLabel) this.el.dailyDateLabel.textContent = dailySpec.date;
      if (this.el.dailyStreakBadge) this.el.dailyStreakBadge.textContent = `🔥 연속 ${this.daily.streak || 0}일`;
      if (this.el.dailySpecLine) {
        const dm = MAPS[dailySpec.mapId];
        const dd = DIFFICULTIES[dailySpec.diffId];
        this.el.dailySpecLine.innerHTML = `${dm.icon} <strong>${dm.name}</strong> · ${dd.badge} · 시드 <code>#${dailySpec.seed % 100000}</code>`;
      }
      if (this.el.dailyChips) {
        const towerChips = dailySpec.loadout
          .map((id) => TOWERS[id] ? `<span class="daily-chip">${renderTowerIcon(id, 'tower-svg-inline', TOWERS[id].emoji)} ${TOWERS[id].name}</span>` : '')
          .join('');
        const modChips = dailySpec.modOrder
          .slice(0, 3)
          .map((mId) => WAVE_MODS && WAVE_MODS[mId] ? `<span class="daily-chip mod">${WAVE_MODS[mId].emoji}${WAVE_MODS[mId].name}</span>` : '')
          .join('');
        this.el.dailyChips.innerHTML = `${towerChips}${modChips}`;
      }
      if (this.el.btnDailyStart) {
        const done = (this.daily.attemptsToday || 0) >= 1;
        this.el.btnDailyStart.disabled = done;
        this.el.btnDailyStart.textContent = done
          ? `✅ 오늘 도전 완료 (W${this.daily.bestWave || 0} · ★${this.daily.bestStars || 0})`
          : '⚡ 일일 도전 (1일 1회)';
      }

      // 1. 관광지 맵 카드
      this.el.lobbyMapList.innerHTML = '';
      for (const id of MAP_ORDER) {
        const m = MAPS[id];
        const cleared = this.clearedMaps.has(id);
        const bestStars = this.blitzMode
          ? ((this.blitzStars && this.blitzStars[id]) || 0)
          : this.getMapBestStars(id);
        const starProgText = this.formatStarProgressLine(bestStars, Boolean(this.blitzMode));
        const btn = document.createElement('button');
        btn.className = `map-card${id === this.selectedMapId ? ' selected' : ''}`;
        btn.innerHTML = `
          <div class="map-card-top">
            <span class="map-badge ${m.badgeClass}">${m.badge}</span>
            ${bestStars > 0 ? `<span class="map-stars-tag" title="최고 별점">${this.formatStarsHtml(bestStars)}</span>` : (cleared && !this.blitzMode ? '<span class="map-cleared-tag">🏅 완료</span>' : '')}
          </div>
          <div class="map-icon">${m.icon}</div>
          <div class="map-name">${m.name}</div>
          <div class="map-desc">${m.subtitle}<br/>목표: <strong>${m.goalName}</strong></div>
          <div class="map-star-progress">${starProgText}</div>
        `;
        btn.addEventListener('click', () => {
          this.selectedMapId = id;
          this._activeReconIdx = 0;
          this.renderLobby();
        });
        this.el.lobbyMapList.appendChild(btn);
      }

      // 1-2. 선택된 스테이지 사전 정찰 위협 배지 & 전술 팁
      this.renderMapRecon();

      // 번개 수호 (10웨이브) 토글 UI 동기화
      if (this.el.blitzToggleCard) {
        this.el.blitzToggleCard.classList.toggle('is-on', Boolean(this.blitzMode));
      }
      if (this.el.btnBlitzToggle) {
        this.el.btnBlitzToggle.textContent = this.blitzMode ? '⚡ ON' : 'OFF';
        this.el.btnBlitzToggle.classList.toggle('active', Boolean(this.blitzMode));
        this.el.btnBlitzToggle.setAttribute('aria-checked', String(Boolean(this.blitzMode)));
      }

      // 2. 3단계 난이도 모드 카드 (Easy 25W / Molten 35W / Fallen 40W)
      this.el.lobbyDiffList.innerHTML = '';
      for (const id of DIFFICULTY_ORDER) {
        const d = DIFFICULTIES[id];
        const rec = this.records && this.records[this.selectedMapId] ? this.records[this.selectedMapId][id] : null;
        const stars = rec ? (rec.stars || 0) : 0;
        const bestWaveText = rec && rec.bestWave > 0
          ? (stars > 0
            ? `${this.formatStarsHtml(stars)}${rec.bestTime ? ` · ${rec.bestTime}s` : ''}`
            : `<span class="diff-best-wave">최고 W${rec.bestWave}/${d.maxWaves}</span>`)
          : '';
        const btn = document.createElement('button');
        btn.className = `diff-card${id === this.selectedDifficultyId ? ' selected' : ''}`;
        btn.innerHTML = `
          <div class="diff-name">${d.badge} ${bestWaveText ? `<span class="diff-stars">${bestWaveText}</span>` : ''}</div>
          <div class="diff-desc">
            ${d.desc}<br/>
            최종 보스: <strong>${d.finalBossName}</strong><br/>
            클리어 보상: <strong>💰 +${d.rewardCoins} 브루코인</strong>
          </div>
        `;
        btn.addEventListener('click', () => {
          this.selectedDifficultyId = id;
          this.renderLobby();
        });
        this.el.lobbyDiffList.appendChild(btn);
      }

      // 2-2. 출격 지휘관 5인 선택 카드
      if (this.el.lobbyCommanderGrid && COMMANDERS && Array.isArray(COMMANDER_ORDER)) {
        const curCmd = this.getCommander();
        if (this.el.lobbyCommanderBadge) {
          this.el.lobbyCommanderBadge.textContent = `출격: ${curCmd.badge} · ${curCmd.role}`;
        }
        const sheet = this.renderer && this.renderer.hipmangi;
        const hipPortrait = sheet && sheet.ready ? sheet.getDataURL('portrait_confident') : null;

        this.el.lobbyCommanderGrid.innerHTML = '';
        for (const cmdId of COMMANDER_ORDER) {
          const c = COMMANDERS[cmdId];
          if (!c) continue;
          const unlocked = this.unlockedCommanders && this.unlockedCommanders.has(cmdId);
          const selected = curCmd.id === cmdId;
          const canBuy = !unlocked && this.lobbyCoins >= c.unlockCost;
          const avatarHtml =
            cmdId === 'hipmangi' && hipPortrait
              ? `<img class="cmd-avatar-img" src="${hipPortrait}" alt="${c.name}" draggable="false" />`
              : CommanderArt
                ? CommanderArt.renderImg(cmdId, 'cmd-avatar-img', c.name)
                : `<span>${c.emoji}</span>`;
          const limitHtml = c.ultimate.maxUses
            ? `<span class="cmd-limit-tag">최대 ${c.ultimate.maxUses}회/판</span>`
            : '';

          const card = document.createElement('div');
          card.className = `cmd-card${selected ? ' selected' : ''}${!unlocked ? ' locked' : ''}`;
          card.dataset.commander = cmdId;
          card.innerHTML = `
            <div class="cmd-top">
              <div class="cmd-avatar-box" style="background:${c.bgColor}">${avatarHtml}</div>
              <div class="cmd-head-info">
                <div class="cmd-name">${c.name}</div>
                <span class="cmd-role-tag" style="background:${c.themeColor}">${c.role}</span>
              </div>
            </div>
            <div class="cmd-skill-box">
              <strong>${c.ultimate.icon} [${c.ultimate.name}]${limitHtml}</strong>
              ${c.ultimate.desc}
            </div>
            <div class="cmd-passive-box">✨ ${c.passive.desc}</div>
            ${
              selected
                ? `<button type="button" class="cmd-action-btn is-equipped" disabled>✅ 출격 장착 중</button>`
                : unlocked
                  ? `<button type="button" class="cmd-action-btn is-equip">🎖️ 출격 장착하기</button>`
                  : `<button type="button" class="cmd-action-btn is-buy" ${canBuy ? '' : 'disabled'}>${
                      canBuy ? `🔓 💰${c.unlockCost} 영구 해금` : `💰 ${c.unlockCost - this.lobbyCoins} 코인 부족`
                    }</button>`
            }
          `;
          const actBtn = card.querySelector('.cmd-action-btn');
          if (actBtn && !selected) {
            actBtn.addEventListener('click', () => {
              if (unlocked) this.selectCommander(cmdId);
              else this.unlockCommander(cmdId);
            });
          }
          this.el.lobbyCommanderGrid.appendChild(card);
        }
      }

      // 3. 상단 5슬롯 덱 바 (클릭 시 해제)
      this.el.lobbyLoadoutCount.textContent = `장착 ${this.loadout.length} / ${CONST.MAX_LOADOUT}`;
      this.el.lobbyLoadoutCount.classList.toggle('at-limit', this.loadout.length >= CONST.MAX_LOADOUT);

      this.el.lobbySlotsBar.innerHTML = '';
      for (let i = 0; i < CONST.MAX_LOADOUT; i++) {
        const towerId = this.loadout[i];
        const slotBtn = document.createElement('button');
        slotBtn.className = `deck-slot${towerId ? ' filled' : ''}`;
        if (towerId && TOWERS[towerId]) {
          const def = TOWERS[towerId];
          slotBtn.title = `${def.name} 장착 해제`;
          slotBtn.innerHTML = `
            <span class="deck-slot-num">슬롯 ${i + 1}</span>
            <span class="deck-slot-emoji">${renderTowerIcon(towerId, 'tower-svg-slot', def.emoji)}</span>
            <span class="deck-slot-name">${def.name}</span>
          `;
          slotBtn.addEventListener('click', () => this.toggleLoadoutTower(towerId));
        } else {
          slotBtn.disabled = true;
          slotBtn.innerHTML = `
            <span class="deck-slot-num">슬롯 ${i + 1}</span>
            <span class="deck-slot-name">비어 있음</span>
          `;
        }
        this.el.lobbySlotsBar.appendChild(slotBtn);
      }

      // 3-2. 현재 덱 태그 구성 (6개 태그 칩)
      if (this.el.lobbyDeckTags && TAGS) {
        const tagCounts = {};
        const tagKeys = Object.keys(TAGS);
        for (const tk of tagKeys) tagCounts[tk] = 0;
        for (const id of this.loadout) {
          const def = TOWERS[id];
          if (def && Array.isArray(def.tags)) {
            for (const t of def.tags) {
              if (tagCounts[t] !== undefined) tagCounts[t] += 1;
            }
          }
        }
        this.el.lobbyDeckTags.innerHTML = '';
        for (const tk of tagKeys) {
          const meta = TAGS[tk];
          const cnt = tagCounts[tk];
          const chip = document.createElement('span');
          chip.className = `deck-tag-chip${cnt > 0 ? ' active' : ''}`;
          if (cnt > 0) {
            chip.style.borderColor = meta.color;
            chip.style.color = meta.color;
            chip.style.background = `${meta.color}18`;
          }
          chip.textContent = `${meta.name} ${cnt}`;
          this.el.lobbyDeckTags.appendChild(chip);
        }
      }

      if (this.el.smartDeckTip) {
        if (this._smartDeckTipText) {
          this.el.smartDeckTip.textContent = this._smartDeckTipText;
          this.el.smartDeckTip.classList.remove('hidden');
        } else {
          this.el.smartDeckTip.textContent = '';
          this.el.smartDeckTip.classList.add('hidden');
        }
      }

      // 3-3. 계열 필터 칩 & 업적 알림 배지 갱신
      const achSt = this.getAchievementState();
      if (this.el.lobbyAchCount) {
        this.el.lobbyAchCount.textContent = achSt ? `★${achSt.totalStars}` : '★0';
      }
      if (this.el.lobbyAchAlert) {
        const cnt = achSt ? (achSt.claimableCount || 0) : 0;
        if (cnt > 0) {
          this.el.lobbyAchAlert.textContent = String(cnt);
          this.el.lobbyAchAlert.style.display = 'inline-flex';
          this.el.lobbyAchAlert.classList.remove('hidden');
        } else {
          this.el.lobbyAchAlert.textContent = '';
          this.el.lobbyAchAlert.style.display = 'none';
          this.el.lobbyAchAlert.classList.add('hidden');
        }
      }
      if (this.el.lobbyResCount) {
        this.el.lobbyResCount.textContent = `${this.getTotalResearchLevels()}/${this.getMaxResearchLevels()}`;
      }
      if (this.el.lobbyFamilyFilters) {
        this.el.lobbyFamilyFilters.classList.toggle(
          'hidden',
          this.activeLobbyTab === 'achievements' ||
            this.activeLobbyTab === 'research' ||
            this.activeLobbyTab === 'ranking'
        );
        this.el.lobbyFamilyFilters.querySelectorAll('.family-chip').forEach((chip) => {
          chip.classList.toggle('active', chip.dataset.family === this.activeFamily);
        });
      }
      document.querySelectorAll('.lobby-subtab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.ltab === this.activeLobbyTab);
      });
      this.el.lobbyLoadoutGrid.classList.toggle('research-tree-grid', this.activeLobbyTab === 'research');
      this.el.lobbyLoadoutGrid.classList.toggle('ranking-board-grid', this.activeLobbyTab === 'ranking');
      this.el.lobbyLoadoutGrid.classList.toggle('ach-system-grid', this.activeLobbyTab === 'achievements');
      this.updateAuthButton();

      const filteredOrder = this.activeFamily === 'all'
        ? TOWER_ORDER
        : TOWER_ORDER.filter((id) => TOWERS[id] && TOWERS[id].family === this.activeFamily);

      const renderMetaBadges = (def) => {
        const famLabel = def.family && TOWER_FAMILIES && TOWER_FAMILIES[def.family]
          ? `${def.family} ${TOWER_FAMILIES[def.family]}`
          : (def.family || '');
        const famHtml = famLabel
          ? `<span class="card-family-badge fam-${def.family}">${famLabel}</span>`
          : '';
        const tagsHtml = Array.isArray(def.tags)
          ? def.tags
              .map((tk) => {
                const tm = TAGS && TAGS[tk];
                const col = tm ? tm.color : '#5a7048';
                return `<span class="card-tag-badge" style="color:${col};border-color:${col}55;background:${col}14">${tk}</span>`;
              })
              .join('')
          : '';
        return `<div class="loadout-badges-row">${famHtml}${tagsHtml}</div>`;
      };

      // 4. 보유 타워(덱 편성) vs 타워 상점(영구 해금)
      this.el.lobbyLoadoutGrid.innerHTML = '';
      if (this.activeLobbyTab === 'inventory') {
        for (const id of filteredOrder) {
          const def = TOWERS[id];
          const unlocked = this.unlockedTowers.has(id);
          const slotIdx = this.loadout.indexOf(id);
          const equipped = slotIdx !== -1;

          const btn = document.createElement('button');
          btn.className = `loadout-card${equipped ? ' equipped' : ''}${!unlocked ? ' locked' : ''}`;
          btn.innerHTML = `
            <span class="loadout-slot-badge">${!unlocked ? '🔒 잠김' : equipped ? `슬롯 ${slotIdx + 1}` : '장착 가능'}</span>
            <div class="loadout-avatar" style="background:${def.bgColor}">${renderTowerIcon(id, 'tower-svg-card', def.emoji)}</div>
            <div class="loadout-info">
              <div class="loadout-name">${def.name}</div>
              ${renderMetaBadges(def)}
              <div class="loadout-meta">배치 🪙${def.cost} · 최대 ${def.maxCount}기</div>
              <div class="loadout-desc">${!unlocked ? `🛒 타워 상점에서 💰${def.unlockCost}로 영구 해금` : def.shortDesc}</div>
            </div>
          `;
          btn.addEventListener('click', () => {
            if (!unlocked) {
              this.sound.error();
              this.showLobbyToast(`🔒 '${def.name}'은(는) [🛒 타워 상점] 탭에서 💰${def.unlockCost}로 해금할 수 있어요!`);
              return;
            }
            this.toggleLoadoutTower(id);
          });
          this.el.lobbyLoadoutGrid.appendChild(btn);
        }
      } else if (this.activeLobbyTab === 'shop') {
        // 🛒 타워 상점 탭
        for (const id of filteredOrder) {
          const def = TOWERS[id];
          const unlocked = this.unlockedTowers.has(id);
          const canBuy = !unlocked && this.lobbyCoins >= def.unlockCost;

          const card = document.createElement('div');
          card.className = `loadout-card${unlocked ? ' equipped' : ' locked'}`;
          card.style.cursor = 'default';
          card.innerHTML = `
            <span class="loadout-slot-badge">${unlocked ? '✅ 보유 중' : `💰 ${def.unlockCost}`}</span>
            <div class="loadout-avatar" style="background:${def.bgColor}">${renderTowerIcon(id, 'tower-svg-card', def.emoji)}</div>
            <div class="loadout-info">
              <div class="loadout-name">${def.name}</div>
              ${renderMetaBadges(def)}
              <div class="loadout-meta">${def.role}</div>
              <div class="loadout-desc">${def.shortDesc}</div>
              ${
                unlocked
                  ? ''
                  : `<button class="loadout-buy-btn" ${canBuy ? '' : 'disabled'}>${
                      canBuy ? `🔓 💰${def.unlockCost} 영구 해금` : `💰 ${def.unlockCost - this.lobbyCoins} 브루코인 부족`
                    }</button>`
              }
            </div>
          `;
          const buyBtn = card.querySelector('.loadout-buy-btn');
          if (buyBtn) {
            buyBtn.addEventListener('click', () => this.unlockTower(id));
          }
          this.el.lobbyLoadoutGrid.appendChild(card);
        }
      } else if (this.activeLobbyTab === 'achievements') {
        this.renderAchievementsTab(achSt);
      } else if (this.activeLobbyTab === 'research') {
        // 🔬 진안 수호 연구소 (3계열 × 3항목 × 최대 Lv.5 = 45Lv + 마스터 특성 2슬롯 장착)
        this.renderResearchTab();
      } else if (this.activeLobbyTab === 'ranking') {
        this.renderRankingTab();
      }

      // 5. 하단 출격 요약 바
      const curMap = MAPS[this.selectedMapId];
      const curDiff = this.getDifficulty();
      this.el.summaryMap.textContent = `${curMap.icon} ${curMap.name}`;
      this.el.summaryDiff.textContent = this.blitzMode ? `${curDiff.badge} · ⚡ 번개(10W)` : curDiff.badge;
      if (this.el.summaryCommander) {
        this.el.summaryCommander.textContent = this.getCommander().badge;
      }
      if (this.el.summaryMasterPerks) {
        const eqIds = Array.isArray(this.equippedMasterPerks)
          ? this.equippedMasterPerks.filter((id) => this.getResearchLevel(id) >= (RESEARCH_MAX_LEVEL || 5))
          : [];
        if (eqIds.length > 0) {
          this.el.summaryMasterPerks.classList.remove('hidden');
          this.el.summaryMasterPerks.innerHTML = eqIds
            .map((id) => {
              const nd = (RESEARCH_NODES || []).find((n) => n.id === id);
              if (!nd || !nd.masterPerk) return '';
              return `<span class="summary-master-chip" title="${this.escapeHtml(nd.masterPerk.desc)}">${nd.masterPerk.emoji} ${this.escapeHtml(nd.masterPerk.name)}</span>`;
            })
            .join('');
        } else {
          this.el.summaryMasterPerks.innerHTML = '';
          this.el.summaryMasterPerks.classList.add('hidden');
        }
      }
      this.el.summaryDeck.innerHTML = '';
      for (const id of this.loadout) {
        const def = TOWERS[id];
        const chip = document.createElement('span');
        chip.className = 'summary-deck-chip';
        chip.innerHTML = `${renderTowerIcon(id, 'tower-svg-inline', def.emoji)} <span>${def.name}</span>`;
        this.el.summaryDeck.appendChild(chip);
      }
      this.el.btnDeploy.disabled = this.loadout.length === 0;
      this.renderHighTierGuide();
    }

    getEquippedMasterPerkCount() {
      const maxLv = RESEARCH_MAX_LEVEL || 5;
      if (!Array.isArray(this.equippedMasterPerks)) return 0;
      return this.equippedMasterPerks.filter((id) => this.getResearchLevel(id) >= maxLv).length;
    }

    isUsingSmartDeck() {
      if (this._usedSmartDeckSnapshot && JSON.stringify(this.loadout) === this._usedSmartDeckSnapshot) {
        return true;
      }
      const bal = this.buildSmartDeck('balanced');
      if (bal && Array.isArray(bal.deck) && bal.deck.length === this.loadout.length && bal.deck.length > 0) {
        const a = [...bal.deck].sort().join(',');
        const b = [...this.loadout].sort().join(',');
        if (a === b) return true;
      }
      return false;
    }

    shouldShowHighTierGuide(isEndlessContext = false) {
      const isHighDifficulty = isEndlessContext || (this.selectedDifficultyId === 'hell' && !this.blitzMode);
      if (!isHighDifficulty) return false;
      const maxSlots = RESEARCH_MASTER_MAX_SLOTS || 2;
      return this.isUsingSmartDeck() || this.getEquippedMasterPerkCount() < maxSlots;
    }

    renderHighTierGuide() {
      if (!this.el || !this.el.highTierGuideBanner) return;
      const show = this.shouldShowHighTierGuide(false);
      this.el.highTierGuideBanner.classList.toggle('hidden', !show);
    }

    renderMapRecon() {
      const box = this.el && this.el.lobbyMapRecon;
      if (!box) return;
      const mapDef = MAPS[this.selectedMapId];
      const threats = (MAP_RECON && MAP_RECON[this.selectedMapId]) || [];
      if (!mapDef || threats.length === 0) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
      }

      const activeIdx = Math.max(0, Math.min(threats.length - 1, this._activeReconIdx || 0));
      this._activeReconIdx = activeIdx;
      const activeItem = threats[activeIdx];

      box.classList.remove('hidden');
      box.innerHTML = `
        <div class="map-recon-head">
          <span class="map-recon-title">🔭 사전 정찰 · <strong>${this.escapeHtml(mapDef.name)}</strong></span>
          <span class="map-recon-hint">배지를 누르거나 올려 전술 팁 확인</span>
        </div>
        <div class="map-recon-badges"></div>
        <div id="map-recon-tip" class="map-recon-tip" role="status">💡 ${this.escapeHtml(activeItem.tip)}</div>
      `;
      const badgesWrap = box.querySelector('.map-recon-badges');
      const tipEl = box.querySelector('#map-recon-tip');

      threats.forEach((item, idx) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `recon-badge tone-${item.tone || 'default'}${idx === activeIdx ? ' active' : ''}`;
        chip.title = item.tip;
        chip.textContent = item.label;
        const activate = () => {
          this._activeReconIdx = idx;
          badgesWrap.querySelectorAll('.recon-badge').forEach((b, bi) => b.classList.toggle('active', bi === idx));
          if (tipEl) tipEl.textContent = `💡 ${item.tip}`;
        };
        chip.addEventListener('click', activate);
        chip.addEventListener('mouseenter', activate);
        badgesWrap.appendChild(chip);
      });
    }

    goToLobbyResearch({ fromExit = false, tab = 'research' } = {}) {
      if (fromExit) {
        this.confirmExitToLobby();
      } else {
        this.enterLobby();
      }
      this.activeLobbyTab = tab === 'inventory' ? 'inventory' : 'research';
      this.renderLobby();
      const panel = this.el && this.el.lobbyRosterPanel;
      if (panel) {
        try {
          panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (_) {}
        panel.classList.remove('focus-pulse');
        void panel.offsetWidth;
        panel.classList.add('focus-pulse');
        clearTimeout(this._rosterPulseTimer);
        this._rosterPulseTimer = setTimeout(() => panel.classList.remove('focus-pulse'), 1400);
      }
    }

    getRegionLabel(regionId) {
      const r = (JINAN_REGIONS || []).find((x) => x.id === regionId);
      return r ? `${r.emoji} ${r.name}` : '⛰️ 진안읍';
    }

    escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    renderResearchTab() {
      const container = this.el.lobbyLoadoutGrid;
      if (!container) return;
      const branches = Array.isArray(RESEARCH_BRANCHES) ? RESEARCH_BRANCHES : [];
      const nodes = Array.isArray(RESEARCH_NODES) ? RESEARCH_NODES : [];
      const maxLv = RESEARCH_MAX_LEVEL || 5;
      const maxSlots = RESEARCH_MASTER_MAX_SLOTS || 2;
      const totalLv = this.getTotalResearchLevels();
      const maxTotalLv = this.getMaxResearchLevels();

      const shell = document.createElement('div');
      shell.className = 'research-lab-shell';

      // 1. 상단 [✨ 마스터 특성 장착 슬롯 (최대 2칸)] + 총 연구 레벨 요약
      const eqIds = Array.isArray(this.equippedMasterPerks)
        ? this.equippedMasterPerks.filter((id) => this.getResearchLevel(id) >= maxLv)
        : [];
      const unlockedMasterNodes = nodes.filter((n) => n.masterPerk && this.getResearchLevel(n.id) >= maxLv);

      const masterBar = document.createElement('section');
      masterBar.className = 'master-perk-bar';
      masterBar.innerHTML = `
        <div class="master-perk-head">
          <div>
            <h3 class="master-perk-title">✨ 마스터 특성 장착 슬롯 <span class="master-slot-count">${eqIds.length} / ${maxSlots}</span></h3>
            <p class="master-perk-sub">항목을 <strong>Lv.${maxLv}</strong>까지 강화하면 고유 마스터 특성이 해금되며, 최대 <strong>${maxSlots}개</strong>를 자유롭게 교체 장착할 수 있어요. (총 연구 <strong>${totalLv}/${maxTotalLv}</strong> · 해금 마스터 <strong>${unlockedMasterNodes.length}/9</strong>)</p>
          </div>
        </div>
        <div class="master-slots-row"></div>
      `;
      const slotsRow = masterBar.querySelector('.master-slots-row');
      for (let i = 0; i < maxSlots; i++) {
        const eqId = eqIds[i];
        const nd = eqId ? nodes.find((n) => n.id === eqId) : null;
        const slotEl = document.createElement('div');
        slotEl.className = `master-slot-card${nd ? ' filled' : ' empty'}`;
        if (nd && nd.masterPerk) {
          slotEl.innerHTML = `
            <div class="master-slot-top">
              <span class="master-slot-num">슬롯 ${i + 1}</span>
              <span class="master-slot-name">${nd.masterPerk.emoji} ${this.escapeHtml(nd.masterPerk.name)}</span>
              <button type="button" class="master-unequip-btn" title="장착 해제">해제</button>
            </div>
            <div class="master-slot-desc">${this.escapeHtml(nd.masterPerk.desc)}</div>
          `;
          slotEl.querySelector('.master-unequip-btn').addEventListener('click', () => this.toggleMasterPerk(nd.id));
        } else {
          slotEl.innerHTML = `
            <div class="master-slot-top">
              <span class="master-slot-num">슬롯 ${i + 1}</span>
              <span class="master-slot-empty-label">비어 있음</span>
            </div>
            <div class="master-slot-desc">${unlockedMasterNodes.length > eqIds.length ? '아래 Lv.5 달성 카드에서 [장착] 버튼을 눌러 특성을 선택하세요!' : `원하는 연구 항목을 Lv.${maxLv}까지 강화해 마스터 특성을 해금해 보세요.`}</div>
          `;
        }
        slotsRow.appendChild(slotEl);
      }
      shell.appendChild(masterBar);

      // 2. 3계열 × 3항목 Lv.0~Lv.5 연구 트리 그리드
      const colsWrap = document.createElement('div');
      colsWrap.className = 'research-branches-grid';

      for (const br of branches) {
        const col = document.createElement('div');
        col.className = 'research-branch-col';
        const brNodes = nodes.filter((n) => n.branch === br.id).sort((a, b) => a.tier - b.tier);
        const brLvSum = brNodes.reduce((s, n) => s + this.getResearchLevel(n.id), 0);
        const brLvMax = brNodes.length * maxLv;

        col.innerHTML = `
          <div class="research-branch-head" style="border-color:${br.color}55;background:${br.color}12">
            <div class="research-branch-title" style="color:${br.color}">${br.emoji} ${br.name} <span class="research-branch-prog">${brLvSum}/${brLvMax}</span></div>
            <div class="research-branch-desc">${br.desc}</div>
          </div>
        `;

        for (const node of brNodes) {
          const curLv = this.getResearchLevel(node.id);
          const isMax = curLv >= maxLv;
          const costs = Array.isArray(node.costs) ? node.costs : (RESEARCH_COSTS || [40, 80, 140, 220, 350]);
          const nextCost = isMax ? 0 : (costs[curLv] || 100);
          const canBuy = !isMax && this.lobbyCoins >= nextCost;
          const isMasterEquipped = isMax && eqIds.includes(node.id);

          const curEffText = typeof node.formatLevelEffect === 'function' ? node.formatLevelEffect(curLv) : node.desc;
          const nextEffText = !isMax && typeof node.formatLevelEffect === 'function' ? node.formatLevelEffect(curLv + 1) : '';
          const pipsHtml = Array.from({ length: maxLv }, (_, idx) =>
            `<span class="res-lv-pip${idx < curLv ? ' on' : ''}" style="${idx < curLv ? `background:${br.color}` : ''}"></span>`
          ).join('');

          const card = document.createElement('div');
          card.className = `research-node-card${isMax ? ' mastered unlocked' : curLv > 0 ? ' invested available' : ' available'}${isMasterEquipped ? ' perk-equipped' : ''}`;
          card.dataset.researchId = node.id;

          const masterHtml = node.masterPerk
            ? `
              <div class="res-master-box${isMax ? ' unlocked' : ' locked'}${isMasterEquipped ? ' equipped' : ''}">
                <div class="res-master-head">
                  <span class="res-master-tag">${isMax ? '✨ Lv.5 마스터' : '🔒 Lv.5 해금'}</span>
                  <strong>${node.masterPerk.emoji} ${this.escapeHtml(node.masterPerk.name)}</strong>
                </div>
                <div class="res-master-desc">${this.escapeHtml(node.masterPerk.desc)}</div>
                ${
                  isMax
                    ? `<button type="button" class="res-master-btn${isMasterEquipped ? ' is-equipped' : ''}">${
                        isMasterEquipped ? '✅ 장착 중 (클릭해 해제)' : '✨ 마스터 슬롯 장착'
                      }</button>`
                    : ''
                }
              </div>
            `
            : '';

          const upgradeBtnHtml = isMax
            ? '<div class="research-done-tag">🏆 Lv.5 최대 연구 완료</div>'
            : `<button type="button" class="loadout-buy-btn res-upgrade-btn" ${canBuy ? '' : 'disabled'}>${
                canBuy
                  ? `🔬 Lv.${curLv + 1} 강화 (💰${nextCost})`
                  : `💰 ${nextCost - this.lobbyCoins} 코인 부족 (필요 ${nextCost})`
              }</button>`;

          card.innerHTML = `
            <div class="research-node-top">
              <span class="research-node-emoji">${node.emoji}</span>
              <div class="research-node-titles">
                <div class="research-node-name">${node.name}</div>
                <div class="res-lv-pips" aria-label="레벨 ${curLv}/${maxLv}">${pipsHtml}<span class="res-lv-label">Lv.${curLv}/${maxLv}</span></div>
              </div>
              <span class="research-node-cost">${isMax ? 'MAX' : `💰${nextCost}`}</span>
            </div>
            <div class="research-node-desc">
              <div class="res-cur-effect">${curLv > 0 ? `현재: <strong>${curEffText}</strong>` : `기본: ${node.desc}`}</div>
              ${nextEffText ? `<div class="res-next-effect">다음 Lv.${curLv + 1}: <strong>${nextEffText}</strong></div>` : ''}
            </div>
            ${upgradeBtnHtml}
            ${masterHtml}
          `;

          const upBtn = card.querySelector('.res-upgrade-btn');
          if (upBtn && !upBtn.disabled) {
            upBtn.addEventListener('click', () => this.unlockResearch(node.id));
          }
          const mBtn = card.querySelector('.res-master-btn');
          if (mBtn) {
            mBtn.addEventListener('click', () => this.toggleMasterPerk(node.id));
          }
          col.appendChild(card);
        }

        colsWrap.appendChild(col);
      }

      shell.appendChild(colsWrap);
      container.appendChild(shell);
    }

    renderAchievementsTab(st) {
      const container = this.el.lobbyLoadoutGrid;
      if (!container || !st || !AchievementSystem) return;

      const shell = document.createElement('div');
      shell.className = 'ach-system-shell';

      // 0. 최상단 [🎁 보상 모두 받기] 통합 수확 액션 바
      const claimAllBar = document.createElement('section');
      claimAllBar.className = `ach-claimall-bar${st.claimableCount > 0 ? ' has-rewards' : ''}`;
      const rewardCoinsPreview = st.totalClaimableCoins > 0 ? ` · 💰+${st.totalClaimableCoins.toLocaleString()}` : '';
      claimAllBar.innerHTML = `
        <div class="ach-claimall-copy">
          <strong>${st.claimableCount > 0 ? `🎁 수령 가능한 보상이 ${st.claimableCount}개 있어요!` : '🏅 수호 업적 & 무한 수확 미션'}</strong>
          <span>${
            st.claimableCount > 0
              ? `반복 수확 · 다단계 티어 · 전술 미션 보상을 한 번에 챙기세요${rewardCoinsPreview}`
              : '매 판 전투 처치·웨이브·강화·스킬 사용이 게이지에 자동 누적되어 브루코인을 수확할 수 있어요!'
          }</span>
        </div>
        <button type="button" id="btn-ach-claim-all" class="ach-claimall-btn"${st.claimableCount > 0 ? '' : ' disabled'}>
          ${st.claimableCount > 0 ? `🎁 보상 모두 받기 (${st.claimableCount}건${rewardCoinsPreview})` : '🎁 수령할 보상 없음'}
        </button>
      `;
      const allBtn = claimAllBar.querySelector('#btn-ach-claim-all');
      if (allBtn && !allBtn.disabled) {
        allBtn.addEventListener('click', () => this.claimAllAchievements());
      }
      shell.appendChild(claimAllBar);

      // 1. 상단 고정 영역: 무한 반복 수확 미션 (수호 수확 게이지 4종 · 초과분 자동 이월)
      if (Array.isArray(st.harvestStates) && st.harvestStates.length > 0) {
        const harvestHead = document.createElement('div');
        harvestHead.className = 'ach-section-head harvest';
        harvestHead.innerHTML = `
          <h3>🌾 무한 반복 수확 미션 (초과분 자동 이월)</h3>
          <span>매 판 플레이가 끝없이 브루코인으로 쌓입니다</span>
        `;
        shell.appendChild(harvestHead);

        const harvestGrid = document.createElement('div');
        harvestGrid.className = 'ach-harvest-grid';
        for (const h of st.harvestStates) {
          const card = document.createElement('div');
          card.className = `ach-harvest-card${h.canClaim ? ' claimable' : ''}`;
          card.dataset.harvest = h.def.id;
          const pct = h.canClaim ? 100 : h.pct;
          card.innerHTML = `
            <div class="harvest-top">
              <span class="harvest-emoji">${h.def.emoji}</span>
              <div class="harvest-titles">
                <div class="harvest-name-row">
                  <strong>${h.def.name}</strong>
                  <span class="harvest-reward-pill">💰+${h.def.reward} / ${h.def.step}${h.def.unit}</span>
                </div>
                <div class="harvest-desc">${h.def.desc} · 누적 ${h.total.toLocaleString()}${h.def.unit} (${h.claimedCycles}회 수확)</div>
              </div>
            </div>
            <div class="ach-prog-wrap">
              <div class="ach-prog-bar"><div class="ach-prog-fill harvest-fill" style="width:${pct}%"></div></div>
              <span class="ach-prog-num">${
                h.canClaim
                  ? `${h.readyCycles}회 완료 (+${h.remainder}/${h.def.step} 이월)`
                  : `${h.remainder} / ${h.def.step}${h.def.unit}`
              }</span>
            </div>
            <div class="harvest-foot">
              ${
                h.canClaim
                  ? `<button type="button" class="ach-claim-btn harvest-claim-btn">🎁 ${h.readyCycles}회 수확하기 (💰+${h.claimableCoins})</button>`
                  : `<span class="ach-reward-preview">다음 수확까지 ${(h.def.step - h.remainder).toLocaleString()}${h.def.unit} 남음</span>`
              }
            </div>
          `;
          const cBtn = card.querySelector('.harvest-claim-btn');
          if (cBtn) cBtn.addEventListener('click', () => this.claimHarvestReward(h.def.id));
          harvestGrid.appendChild(card);
        }
        shell.appendChild(harvestGrid);
      }

      // 2. [🌟 수호자 누적 별 마일스톤 패스] 트랙
      const maxStars = 120;
      const pct = Math.min(100, Math.round((st.totalStars / maxStars) * 100));
      const mb = st.milestoneBuffs;
      const activeBuffPills = [];
      if (mb.startCashAdd > 0) activeBuffPills.push(`🪙 시작골드 +${mb.startCashAdd}`);
      if (mb.maxLivesAdd > 0) activeBuffPills.push(`❤️ 최대체력 +${mb.maxLivesAdd}`);
      if (mb.allDamageMult > 0) activeBuffPills.push(`⚡ 전타워공격 +${Math.round(mb.allDamageMult * 100)}%`);
      if (mb.skillCooldownReduce > 0) activeBuffPills.push(`⏱️ 스킬쿨 -${Math.round(mb.skillCooldownReduce * 100)}%`);
      if (mb.allFireRateMult > 0) activeBuffPills.push(`🌟 전타워공속 +${Math.round(mb.allFireRateMult * 100)}%`);

      const msSection = document.createElement('section');
      msSection.className = 'ms-pass-panel';
      msSection.innerHTML = `
        <div class="ms-pass-head">
          <div>
            <h3 class="ms-pass-title">🌟 수호자 누적 별(★) 마일스톤 패스</h3>
            <div class="ms-pass-sub">스테이지 별 ★${st.stageStars} + 성장 업적 ★${st.tierStars}${st.transStars > 0 ? ` + 초월 ★${st.transStars}` : ''} = <strong>총 ★${st.totalStars}</strong></div>
          </div>
          <div class="ms-buff-pills">
            ${activeBuffPills.length > 0 ? activeBuffPills.map((b) => `<span class="ms-buff-pill">${b}</span>`).join('') : '<span class="ms-buff-pill empty">★15부터 영구 전투 버프 해금!</span>'}
          </div>
        </div>
        <div class="ms-track-bar-wrap">
          <div class="ms-track-bar-fill" style="width:${pct}%"></div>
        </div>
        <div class="ms-nodes-row"></div>
      `;
      const nodesRow = msSection.querySelector('.ms-nodes-row');
      for (const m of st.milestoneStates) {
        const node = document.createElement('div');
        node.className = `ms-node${m.claimed ? ' claimed' : m.canClaim ? ' claimable' : ' locked'}`;
        node.dataset.milestone = m.def.id;
        const titleHtml = m.def.titleId ? AchievementSystem.renderTitleBadgeHtml(m.def.titleId, 'mini') : '';
        node.innerHTML = `
          <div class="ms-node-star">★${m.def.stars}</div>
          <div class="ms-node-reward">${m.def.buffText}</div>
          <div class="ms-node-title">${titleHtml}</div>
          ${
            m.claimed
              ? '<span class="ms-node-done">✅ 수령 완료</span>'
              : m.canClaim
                ? '<button type="button" class="ms-claim-btn">🎁 보상 받기</button>'
                : `<span class="ms-node-lock">🔒 ★${m.def.stars - st.totalStars} 필요</span>`
          }
        `;
        const cBtn = node.querySelector('.ms-claim-btn');
        if (cBtn) {
          cBtn.addEventListener('click', () => this.claimStarMilestone(m.def.id));
        }
        nodesRow.appendChild(node);
      }
      shell.appendChild(msSection);

      // 3. 명예 칭호 장착 바
      const equipped = (this.achProgress && this.achProgress.equippedTitle) || '';
      const titleSection = document.createElement('section');
      titleSection.className = 'honor-title-panel';
      titleSection.innerHTML = `
        <div class="honor-title-head">
          <strong>🎖️ 명예 칭호 장착</strong>
          <span class="honor-title-hint">장착한 칭호는 대기실 · 타이틀 화면 · 실시간 랭킹 게시판 닉네임 앞에 표시됩니다!</span>
        </div>
        <div class="honor-title-list"></div>
      `;
      const tList = titleSection.querySelector('.honor-title-list');
      if (st.unlockedTitles.length === 0) {
        tList.innerHTML = '<span class="honor-title-empty">누적 별 ★5 마일스톤을 수령하면 첫 명예 칭호 [🌱 수습 수호자]가 해금됩니다!</span>';
      } else {
        const noneBtn = document.createElement('button');
        noneBtn.type = 'button';
        noneBtn.className = `honor-title-pick${!equipped ? ' active' : ''}`;
        noneBtn.textContent = '칭호 해제';
        noneBtn.addEventListener('click', () => this.equipHonorTitle(''));
        tList.appendChild(noneBtn);

        for (const tId of st.unlockedTitles) {
          const tDef = AchievementSystem.getTitleDef(tId);
          if (!tDef) continue;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `honor-title-pick${equipped === tId ? ' active' : ''}`;
          btn.dataset.titleId = tId;
          btn.innerHTML = `${AchievementSystem.renderTitleBadgeHtml(tId)}${equipped === tId ? ' <small>✓ 장착</small>' : ''}`;
          btn.addEventListener('click', () => this.equipHonorTitle(tId));
          tList.appendChild(btn);
        }
      }
      shell.appendChild(titleSection);

      // 4. 다단계 티어 업적 (5~10단계 ★1 ~ ★10)
      const tierHead = document.createElement('div');
      tierHead.className = 'ach-section-head';
      const highestTier = Math.max(...st.trackStates.map((x) => x.maxTiers || (x.def && x.def.targets ? x.def.targets.length : 5)));
      tierHead.innerHTML = `<h3>🏅 다단계 성장 업적 (★1 ~ ★${highestTier})</h3><span>획득 별 ★${st.tierStars} / ${st.maxTierStars || 90}</span>`;
      shell.appendChild(tierHead);

      const tierGrid = document.createElement('div');
      tierGrid.className = 'ach-tiered-grid';
      for (const item of st.trackStates) {
        const maxTier = item.maxTiers || (item.def && item.def.targets ? item.def.targets.length : 5);
        const card = document.createElement('div');
        card.className = `ach-tier-card${item.canClaim ? ' claimable' : ''}${item.isMastered ? ' mastered' : ''}`;
        card.dataset.track = item.def.id;
        const starsPips = Array.from({ length: maxTier }, (_, idx) =>
          `<span class="ach-star-pip${idx < item.claimedTier ? ' on' : ''}">★</span>`
        ).join('');
        const stepsLabel = item.claimableSteps > 1
          ? `🎁 ${item.claimableSteps}단계 일괄 받기 (💰+${item.claimableCoins} · ★+${item.claimableSteps})`
          : `🎁 보상 받기 (💰+${item.nextReward} · ★+1)`;
        card.innerHTML = `
          <div class="ach-tier-top">
            <div class="ach-tier-icon" style="background:${item.displayTierMeta.bg};border-color:${item.displayTierMeta.color}">${item.def.emoji}</div>
            <div class="ach-tier-meta">
              <div class="ach-tier-name-row">
                <strong>${item.def.name}</strong>
                <span class="ach-tier-badge" style="background:${item.displayTierMeta.color}">${item.isMastered ? `★${maxTier} 마스터 완료` : `${item.displayTierMeta.name} (${item.claimedTier}/${maxTier})`}</span>
              </div>
              <div class="ach-star-row${maxTier > 6 ? ' compact' : ''}">${starsPips}</div>
            </div>
          </div>
          <div class="ach-tier-desc">${item.isMastered ? `모든 ${maxTier}단계 마스터 달성 완료!` : item.def.descFmt(item.nextTarget)}</div>
          <div class="ach-prog-wrap">
            <div class="ach-prog-bar"><div class="ach-prog-fill" style="width:${item.pct}%;background:${item.displayTierMeta.color}"></div></div>
            <span class="ach-prog-num">${item.value.toLocaleString()} / ${item.nextTarget.toLocaleString()}${item.def.unit}</span>
          </div>
          <div class="ach-tier-foot">
            ${
              item.isMastered
                ? '<span class="ach-done-pill">🏆 MAX 마스터</span>'
                : item.canClaim
                  ? `<button type="button" class="ach-claim-btn">${stepsLabel}</button>`
                  : `<span class="ach-reward-preview">다음 보상: 💰+${item.nextReward} · ★+1</span>`
            }
          </div>
        `;
        const cBtn = card.querySelector('.ach-claim-btn');
        if (cBtn) {
          cBtn.addEventListener('click', () => this.claimTieredAchievement(item.def.id));
        }
        tierGrid.appendChild(card);
      }
      shell.appendChild(tierGrid);

      // 5. 전술 & 특산물 체험 단판 미션 (8종)
      if (Array.isArray(st.tacticalStates) && st.tacticalStates.length > 0) {
        const tacDone = st.tacticalStates.filter((t) => t.claimed).length;
        const tacHead = document.createElement('div');
        tacHead.className = 'ach-section-head tactical';
        tacHead.innerHTML = `<h3>🎯 전술 & 특산물 체험 미션 (단판 도전)</h3><span>완료 ${tacDone} / ${st.tacticalStates.length}</span>`;
        shell.appendChild(tacHead);

        const tacGrid = document.createElement('div');
        tacGrid.className = 'ach-tactical-grid';
        for (const ts of st.tacticalStates) {
          const card = document.createElement('div');
          card.className = `ach-tactical-card${ts.claimed ? ' claimed' : ts.canClaim ? ' claimable' : ''}`;
          card.dataset.tactical = ts.def.id;
          card.innerHTML = `
            <div class="tactical-top">
              <span class="tactical-emoji">${ts.def.emoji}</span>
              <div class="tactical-titles">
                <strong>${ts.def.name}</strong>
                <div class="tactical-desc">${ts.def.desc}</div>
              </div>
            </div>
            <div class="tactical-foot">
              ${
                ts.claimed
                  ? '<span class="ach-done-pill">✅ 수령 완료</span>'
                  : ts.canClaim
                    ? `<button type="button" class="ach-claim-btn tactical-claim-btn">🎁 보상 받기 (💰+${ts.def.reward})</button>`
                    : `<span class="ach-reward-preview">보상: 💰+${ts.def.reward}</span>`
              }
            </div>
          `;
          const cBtn = card.querySelector('.tactical-claim-btn');
          if (cBtn) cBtn.addEventListener('click', () => this.claimTacticalMission(ts.def.id));
          tacGrid.appendChild(card);
        }
        shell.appendChild(tacGrid);
      }

      // 6. [🔥 초월 도전자 업적 (2차 히든 챌린지)]
      const transSection = document.createElement('section');
      transSection.className = `trans-ach-panel${st.transcendentUnlocked ? ' unlocked' : ' locked'}`;
      if (!st.transcendentUnlocked) {
        transSection.innerHTML = `
          <div class="trans-locked-box">
            <div class="trans-locked-icon">🔥🔒</div>
            <div>
              <h3>초월 도전자 업적 (2차 히든 챌린지)</h3>
              <p>누적 별 <strong>★${AchievementSystem.TRANSCENDENT_UNLOCK_STARS}</strong> 달성 시 극한의 초월 챌린지가 열립니다! (현재 <strong>★${st.totalStars} / ${AchievementSystem.TRANSCENDENT_UNLOCK_STARS}</strong>)</p>
            </div>
          </div>
        `;
      } else {
        transSection.innerHTML = `
          <div class="ach-section-head trans">
            <h3>🔥 초월 도전자 업적 (2차 히든 챌린지 해금!)</h3>
            <span>극한 도전 · 대량 브루코인 & 전용 칭호</span>
          </div>
          <div class="trans-grid"></div>
        `;
        const tGrid = transSection.querySelector('.trans-grid');
        for (const ts of st.transStates) {
          const card = document.createElement('div');
          card.className = `trans-card${ts.claimed ? ' claimed' : ts.canClaim ? ' claimable' : ''}`;
          card.innerHTML = `
            <div class="trans-card-top">
              <span class="trans-emoji">${ts.def.emoji}</span>
              <div>
                <strong>${ts.def.name}</strong>
                <div>${AchievementSystem.renderTitleBadgeHtml(ts.def.titleId, 'mini')}</div>
              </div>
            </div>
            <p class="trans-desc">${ts.def.desc}</p>
            <div class="trans-foot">
              ${
                ts.claimed
                  ? '<span class="ach-done-pill">✅ 초월 달성 완료</span>'
                  : ts.canClaim
                    ? `<button type="button" class="ach-claim-btn">🎁 초월 보상 받기 (💰+${ts.def.reward} · ★+${ts.def.stars})</button>`
                    : `<span class="ach-reward-preview">보상: 💰+${ts.def.reward} · ★+${ts.def.stars}</span>`
              }
            </div>
          `;
          const btn = card.querySelector('.ach-claim-btn');
          if (btn) btn.addEventListener('click', () => this.claimTranscendentAchievement(ts.def.id));
          tGrid.appendChild(card);
        }
      }
      shell.appendChild(transSection);

      container.appendChild(shell);
    }

    updateAuthButton() {
      if (!this.el || !this.el.btnAuthOpen) return;
      const titleId = this.achProgress && this.achProgress.equippedTitle;
      const titleDef = AchievementSystem && titleId ? AchievementSystem.getTitleDef(titleId) : null;
      const titlePrefix = titleDef ? `[${titleDef.label}] ` : '';
      if (this.cloud && this.cloud.isLoggedIn()) {
        const p = this.cloud.profile;
        const nick = p && p.nickname ? p.nickname : (this.cloud.getDisplayId() || '수호자');
        const aff = p && p.school_id && p.school_id !== 'none'
          ? p.school_name
          : this.getRegionLabel(p ? p.region_id : 'jinan_eup');
        this.el.btnAuthOpen.classList.add('logged-in');
        this.el.btnAuthOpen.textContent = `👤 ${titlePrefix}${nick} · ${aff}`;
      } else {
        this.el.btnAuthOpen.classList.remove('logged-in');
        this.el.btnAuthOpen.textContent = titlePrefix ? `${titlePrefix}로그인` : '☁️ 로그인 · 대항전';
      }
    }

    populateAffiliationSelects() {
      const regions = JINAN_REGIONS || [];
      const schools = JINAN_SCHOOLS || [];
      const fillRegion = (sel) => {
        if (!sel) return;
        sel.innerHTML = '';
        for (const r of regions) {
          const opt = document.createElement('option');
          opt.value = r.id;
          opt.textContent = `${r.emoji} ${r.name}`;
          sel.appendChild(opt);
        }
      };
      const fillSchool = (sel) => {
        if (!sel) return;
        sel.innerHTML = '';
        const groups = ['초등', '중등', '고등', '기타'];
        for (const g of groups) {
          const items = schools.filter((s) => s.group === g);
          if (items.length === 0) continue;
          const og = document.createElement('optgroup');
          og.label = g === '기타' ? '기타' : `${g}학교`;
          for (const s of items) {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = s.name;
            og.appendChild(opt);
          }
          sel.appendChild(og);
        }
        sel.value = 'none';
      };
      fillRegion(this.el.authRegion);
      fillRegion(this.el.profRegion);
      fillSchool(this.el.authSchool);
      fillSchool(this.el.profSchool);
    }

    toggleAuthModal(open, preferredMode = null) {
      this.authOpen = typeof open === 'boolean' ? open : !this.authOpen;
      if (preferredMode) this.authMode = preferredMode;
      if (this.authOpen) {
        this.mountAuthGuestView('modal');
      }
      if (this.el.authOverlay) {
        this.el.authOverlay.classList.toggle('hidden', !this.authOpen);
      }
      if (this.authOpen) {
        this.renderAuthModal();
      }
    }

    setAuthMode(mode) {
      this.authMode = mode === 'signup' ? 'signup' : mode === 'reset' ? 'reset' : 'login';
      if (this.el.authTabLogin) this.el.authTabLogin.classList.toggle('active', this.authMode === 'login');
      if (this.el.authTabSignup) this.el.authTabSignup.classList.toggle('active', this.authMode === 'signup');
      if (this.el.authTabReset) this.el.authTabReset.classList.toggle('active', this.authMode === 'reset');

      const isReset = this.authMode === 'reset';
      if (this.el.authForm) this.el.authForm.classList.toggle('hidden', isReset);
      if (this.el.authResetForm) this.el.authResetForm.classList.toggle('hidden', !isReset);
      if (this.el.btnGotoReset) this.el.btnGotoReset.classList.toggle('hidden', this.authMode !== 'login');

      if (this.el.authSignupFields) {
        this.el.authSignupFields.classList.toggle('hidden', this.authMode !== 'signup');
      }
      if (this.el.authNickname) {
        this.el.authNickname.required = this.authMode === 'signup';
      }
      if (this.el.authPin) {
        this.el.authPin.required = this.authMode === 'signup';
      }
      if (this.el.btnAuthSubmit) {
        this.el.btnAuthSubmit.textContent = this.authMode === 'signup' ? '✨ 아이디 만들고 대항전 참가' : '🔑 로그인하기';
      }
      this.showAuthFeedback(this.el.authFeedback, '');
      this.showAuthFeedback(this.el.resetFeedback, '');
    }

    showAuthFeedback(el, msg, isSuccess = false) {
      const target = el || this.el.authFeedback;
      if (!target) return;
      if (!msg) {
        target.classList.add('hidden');
        target.textContent = '';
        target.classList.remove('error', 'success');
        return;
      }
      target.textContent = msg;
      target.classList.remove('hidden', 'error', 'success');
      target.classList.add(isSuccess ? 'success' : 'error');
    }

    renderAuthModal() {
      const loggedIn = Boolean(this.cloud && this.cloud.isLoggedIn());
      if (this.el.authGuestView) this.el.authGuestView.classList.toggle('hidden', loggedIn);
      if (this.el.authMemberView) this.el.authMemberView.classList.toggle('hidden', !loggedIn);

      if (!loggedIn) {
        this.setAuthMode(this.authMode);
        return;
      }

      const p = this.cloud.profile || {};
      if (this.el.authMemberNick) this.el.authMemberNick.textContent = p.nickname || '진안수호자';
      if (this.el.authMemberEmail) this.el.authMemberEmail.textContent = `ID: ${this.cloud.getDisplayId()}`;
      if (this.el.authMemberTotal) this.el.authMemberTotal.textContent = Number(p.total_score || 0).toLocaleString();
      if (this.el.authMemberBest) this.el.authMemberBest.textContent = Number(p.best_score || 0).toLocaleString();
      if (this.el.authMemberWave) this.el.authMemberWave.textContent = `W${p.best_wave || 0}`;

      // 복구 PIN 등록 여부 안내
      const hasPin = Boolean(p.has_recovery_pin);
      if (this.el.profPinBox) this.el.profPinBox.classList.toggle('registered', hasPin);
      if (this.el.profPinStatus) {
        this.el.profPinStatus.textContent = hasPin
          ? '🔒 4자리 복구 PIN 등록 완료 (원할 때 새 4자리 숫자로 변경 가능)'
          : '⚠️ 복구 PIN 미등록 · 비밀번호 분실 대비 4자리 숫자를 지금 등록해 주세요!';
      }
      if (this.el.btnProfPinSave) {
        this.el.btnProfPinSave.textContent = hasPin ? '🔒 PIN 변경' : '🔒 PIN 등록';
      }

      if (this.el.profNickname) this.el.profNickname.value = p.nickname || '';
      if (this.el.profRegion) this.el.profRegion.value = p.region_id || 'jinan_eup';

      if (this.el.profSchool) {
        const norm = typeof normalizeJinanSchool === 'function'
          ? normalizeJinanSchool(p.school_id, p.outside_school_note || p.school_name)
          : { schoolId: p.school_id || 'none', outsideSchoolNote: p.outside_school_note || '' };
        this.el.profSchool.value = norm.schoolId;
        const isOutside = norm.schoolId === 'outside';
        if (this.el.profCustomSchoolWrap) this.el.profCustomSchoolWrap.classList.toggle('hidden', !isOutside);
        if (this.el.profCustomSchool) this.el.profCustomSchool.value = isOutside ? (p.outside_school_note || norm.outsideSchoolNote || '') : '';
      }
      this.showAuthFeedback(this.el.profFeedback, '');
    }

    async handleAuthSubmit(e) {
      e.preventDefault();
      if (!this.cloud) return;
      const username = this.el.authEmail ? this.el.authEmail.value.trim() : '';
      const password = this.el.authPassword ? this.el.authPassword.value : '';
      if (this.el.btnAuthSubmit) this.el.btnAuthSubmit.disabled = true;
      this.showAuthFeedback(this.el.authFeedback, '⏳ 서버 확인 중...', true);

      try {
        if (this.authMode === 'signup') {
          const nickname = this.el.authNickname ? this.el.authNickname.value.trim() : '';
          const recoveryPin = this.el.authPin ? this.el.authPin.value.trim() : '';
          const regionId = this.el.authRegion ? this.el.authRegion.value : 'jinan_eup';
          const schoolId = this.el.authSchool ? this.el.authSchool.value : 'none';
          const customSchoolName = this.el.authCustomSchool ? this.el.authCustomSchool.value.trim() : '';
          const res = await this.cloud.signUp({
            username,
            password,
            recoveryPin,
            nickname,
            regionId,
            schoolId,
            customSchoolName,
          });
          if (!res.ok) {
            this.showAuthFeedback(this.el.authFeedback, res.error, false);
            return;
          }
          if (res.needsEmailConfirm) {
            this.showAuthFeedback(this.el.authFeedback, res.message, false);
            return;
          }
          await this.cloud.pushCloudSave(this.serializeProfile());
          this.sound.ensureContext();
          this.sound.upgrade();
          const pinNote = res.pinSaved ? ' (복구 PIN 등록 완료 🔒)' : ' (내 정보에서 복구 PIN을 다시 확인해 주세요)';
          this.showLobbyToast(`🎉 환영합니다, ${this.cloud.profile?.nickname || nickname}님!${pinNote}`);
          this.cloud.invalidateLeaderboards();
          this.toggleAuthModal(false);
          this.renderLobby();
          if (this.inTitleScreen) this.enterLobbyFromTitle();
        } else {
          const res = await this.cloud.signIn({ username, password });
          if (!res.ok) {
            this.showAuthFeedback(this.el.authFeedback, res.error, false);
            return;
          }
          if (res.cloudSave) {
            this.applyMergedCloudSave(res.cloudSave);
          } else {
            await this.cloud.pushCloudSave(this.serializeProfile());
          }
          this.sound.ensureContext();
          this.sound.upgrade();
          const needPinHint = this.cloud.profile && !this.cloud.profile.has_recovery_pin
            ? ' · 내 계정에서 4자리 복구 PIN을 등록해 두세요!'
            : '';
          this.showLobbyToast(`☁️ ${this.cloud.profile?.nickname || '수호자'}님 로그인 & 동기화 완료!${needPinHint}`);
          this.cloud.invalidateLeaderboards();
          this.toggleAuthModal(false);
          this.renderLobby();
          if (this.inTitleScreen) this.enterLobbyFromTitle();
        }
      } finally {
        if (this.el.btnAuthSubmit) this.el.btnAuthSubmit.disabled = false;
      }
    }

    async handlePasswordReset(e) {
      e.preventDefault();
      if (!this.cloud) return;
      const username = this.el.resetUsername ? this.el.resetUsername.value.trim() : '';
      const pin = this.el.resetPin ? this.el.resetPin.value.trim() : '';
      const newPassword = this.el.resetNewPassword ? this.el.resetNewPassword.value : '';
      if (this.el.btnResetSubmit) this.el.btnResetSubmit.disabled = true;
      this.showAuthFeedback(this.el.resetFeedback, '⏳ 복구 PIN 확인 중...', true);

      try {
        const res = await this.cloud.resetPasswordWithPin({ username, pin, newPassword });
        if (!res.ok) {
          this.showAuthFeedback(this.el.resetFeedback, res.error, false);
          return;
        }
        this.sound.upgrade();
        if (this.el.resetPin) this.el.resetPin.value = '';
        if (this.el.resetNewPassword) this.el.resetNewPassword.value = '';
        if (this.el.authEmail) this.el.authEmail.value = username;
        if (this.el.authPassword) this.el.authPassword.value = '';
        this.setAuthMode('login');
        this.showAuthFeedback(this.el.authFeedback, `✅ ${res.message}`, true);
      } finally {
        if (this.el.btnResetSubmit) this.el.btnResetSubmit.disabled = false;
      }
    }

    async handleSaveRecoveryPin() {
      if (!this.cloud || !this.cloud.isLoggedIn()) return;
      const pin = this.el.profPinInput ? this.el.profPinInput.value.trim() : '';
      if (!/^\d{4}$/.test(pin)) {
        this.showAuthFeedback(this.el.profFeedback, '복구 PIN은 숫자 4자리(0000~9999)로 입력해 주세요.', false);
        return;
      }
      if (this.el.btnProfPinSave) this.el.btnProfPinSave.disabled = true;
      try {
        const res = await this.cloud.setRecoveryPin(pin);
        if (!res.ok) {
          this.showAuthFeedback(this.el.profFeedback, res.error, false);
          return;
        }
        if (this.el.profPinInput) this.el.profPinInput.value = '';
        this.sound.upgrade();
        this.renderAuthModal();
        this.showAuthFeedback(this.el.profFeedback, '🔒 4자리 복구 PIN이 안전하게 저장되었습니다!', true);
      } finally {
        if (this.el.btnProfPinSave) this.el.btnProfPinSave.disabled = false;
      }
    }

    async handleProfileSave(e) {
      e.preventDefault();
      if (!this.cloud || !this.cloud.isLoggedIn()) return;
      if (this.el.btnProfSave) this.el.btnProfSave.disabled = true;
      try {
        const nickname = this.el.profNickname ? this.el.profNickname.value.trim() : '';
        const regionId = this.el.profRegion ? this.el.profRegion.value : 'jinan_eup';
        const schoolId = this.el.profSchool ? this.el.profSchool.value : 'none';
        const customSchoolName = this.el.profCustomSchool ? this.el.profCustomSchool.value.trim() : '';
        const res = await this.cloud.upsertProfile({ nickname, regionId, schoolId, customSchoolName });
        if (!res.ok) {
          this.showAuthFeedback(this.el.profFeedback, res.error, false);
          return;
        }
        this.cloud.invalidateLeaderboards();
        this.showAuthFeedback(this.el.profFeedback, '✅ 닉네임과 학교·읍면 소속이 저장되었습니다!', true);
        this.renderAuthModal();
        this.renderLobby();
      } finally {
        if (this.el.btnProfSave) this.el.btnProfSave.disabled = false;
      }
    }

    async handleManualCloudSync() {
      if (!this.cloud || !this.cloud.isLoggedIn()) return;
      if (this.el.btnCloudSyncNow) this.el.btnCloudSyncNow.disabled = true;
      try {
        const cloudSave = await this.cloud.fetchCloudSave();
        if (cloudSave) this.applyMergedCloudSave(cloudSave);
        const pushRes = await this.cloud.pushCloudSave(this.serializeProfile());
        await this.cloud.fetchOwnProfile();
        this.showAuthFeedback(
          this.el.profFeedback,
          pushRes.ok ? '☁️ 최신 클라우드 데이터와 동기화 완료!' : '동기화에 실패했습니다. 네트워크를 확인해 주세요.',
          pushRes.ok
        );
        this.renderAuthModal();
      } finally {
        if (this.el.btnCloudSyncNow) this.el.btnCloudSyncNow.disabled = false;
      }
    }

    async handleLogout() {
      if (!this.cloud) return;
      await this.cloud.signOut();
      this.toggleAuthModal(false);
      this.renderLobby();
      this.showTitleScreen();
      this.showAuthFeedback(this.el.authFeedback, '🚪 로그아웃했습니다. 다른 아이디로 로그인하거나 게스트로 체험할 수 있어요.', true);
    }

    // ==================== 타이틀 / 스타팅 화면 컨트롤러 ====================
    initTitleScreen() {
      const params = new URLSearchParams(window.location.search);
      const verifyParam = params.get('verify');
      const skipTitle = params.get('sim') === '1' || (Boolean(verifyParam) && verifyParam !== 'title');
      if (skipTitle) {
        this.inTitleScreen = false;
        if (this.el.titleScreen) this.el.titleScreen.classList.add('hidden');
        this.mountAuthGuestView('modal');
        return;
      }
      this.showTitleScreen();
    }

    mountAuthGuestView(target) {
      const view = this.el.authGuestView;
      if (!view) return;
      const dest = target === 'title' ? this.el.titleAuthSlot : this.el.authModalGuestSlot;
      if (dest && view.parentElement !== dest) {
        dest.appendChild(view);
      }
      if (target === 'title') {
        view.classList.remove('hidden');
      }
    }

    showTitleScreen() {
      if (!this.el.titleScreen) return;
      this.inTitleScreen = true;
      this.el.titleScreen.classList.remove('hidden', 'fading-out');
      this.renderTitleScreen();
      this.loadTitleTicker();
      this.startTitleBgAnim();
    }

    renderTitleScreen() {
      if (!this.el.titleScreen) return;
      const loggedIn = Boolean(this.cloud && this.cloud.isLoggedIn());
      if (this.el.titleMemberBox) this.el.titleMemberBox.classList.toggle('hidden', !loggedIn);
      if (this.el.titleGuestBox) this.el.titleGuestBox.classList.toggle('hidden', loggedIn);

      if (loggedIn) {
        this.mountAuthGuestView('modal');
        const p = this.cloud.profile || {};
        const nick = p.nickname || this.cloud.getDisplayId() || '진안수호자';
        const reg = (window.JinanTD.JINAN_REGIONS || []).find((r) => r.id === (p.region_id || 'jinan_eup'));
        const regionLabel = reg ? `${reg.emoji || '🚩'} ${reg.name}` : '🚩 진안읍';
        const schoolName = p.school_name && p.school_id !== 'none' ? p.school_name : '';

        if (this.el.titleMemberBadges) {
          this.el.titleMemberBadges.innerHTML = '';
          const eqTitle = this.achProgress && this.achProgress.equippedTitle;
          if (eqTitle && AchievementSystem && AchievementSystem.getTitleDef(eqTitle)) {
            const tWrap = document.createElement('span');
            tWrap.innerHTML = AchievementSystem.renderTitleBadgeHtml(eqTitle);
            if (tWrap.firstElementChild) this.el.titleMemberBadges.appendChild(tWrap.firstElementChild);
          }
          const rBadge = document.createElement('span');
          rBadge.className = 'title-affil-badge';
          rBadge.textContent = regionLabel;
          this.el.titleMemberBadges.appendChild(rBadge);
          if (schoolName) {
            const sBadge = document.createElement('span');
            sBadge.className = 'title-affil-badge school';
            sBadge.textContent = `🏫 ${schoolName}`;
            this.el.titleMemberBadges.appendChild(sBadge);
          }
        }
        if (this.el.titleMemberGreeting) {
          this.el.titleMemberGreeting.textContent = `반갑습니다, ${nick} 수호자님!`;
        }
        const bestW = Math.max(Number(p.best_wave || 0), this.bestWaveEver || 0);
        const bestS = Number(p.best_score || 0).toLocaleString();
        if (this.el.titleMemberRecord) {
          this.el.titleMemberRecord.textContent = `🏆 최고 기록: W${bestW} · 최고 단일 점수 ${bestS}점`;
        }
      } else {
        this.mountAuthGuestView('title');
        this.setAuthMode(this.authMode || 'login');
      }
      this.syncHipmangiPortraits();
    }

    enterLobbyFromTitle() {
      this.sound.ensureContext();
      this.sound.waveStart();
      this.stopTitleBgAnim();
      this.mountAuthGuestView('modal');
      this.inTitleScreen = false;
      this.renderLobby();
      if (!this.el.titleScreen) return;
      this.el.titleScreen.classList.add('fading-out');
      clearTimeout(this._titleFadeTimer);
      this._titleFadeTimer = setTimeout(() => {
        if (!this.inTitleScreen && this.el.titleScreen) {
          this.el.titleScreen.classList.add('hidden');
          this.el.titleScreen.classList.remove('fading-out');
        }
      }, 380);
    }

    async loadTitleTicker() {
      if (!this.el.titleTickerText) return;
      const fallbackMsg = '⛰️ 진안군 11개 읍·면 · 31개 학교 대항전 진행 중! 지금 수호대에 합류해 첫 기록을 세워보세요!';
      if (!this.cloud || !this.cloud.isConfigured()) {
        this.el.titleTickerText.textContent = fallbackMsg;
        return;
      }
      try {
        const res = await this.cloud.getBoards({ season: 'alltime', force: false });
        const topRegion = res && Array.isArray(res.regions) && res.regions[0] ? res.regions[0] : null;
        const topSchool = res && Array.isArray(res.schools) && res.schools[0] ? res.schools[0] : null;
        if (topRegion || topSchool) {
          const rScore = Number(topRegion ? (topRegion.rep_score ?? topRegion.total_score ?? 0) : 0);
          const sScore = Number(topSchool ? (topSchool.rep_score ?? topSchool.total_score ?? 0) : 0);
          const rPart = topRegion
            ? `${this.getRegionLabel(topRegion.region_id)} (${rScore.toLocaleString()}점)`
            : '집계 대기';
          const sPart = topSchool
            ? `${topSchool.school_name || topSchool.name} (${sScore.toLocaleString()}점)`
            : '첫 도전자 모집 중';
          this.el.titleTickerText.textContent = `🏆 현재 진안 대항전 1위 읍·면: ${rPart} · 1위 학교: ${sPart}`;
        } else {
          this.el.titleTickerText.textContent = fallbackMsg;
        }
      } catch (_) {
        this.el.titleTickerText.textContent = fallbackMsg;
      }
    }

    startTitleBgAnim() {
      const canvas = this.el.titleBgCanvas;
      if (!canvas || this._titleBgRaf) return;
      const ctx = canvas.getContext('2d');
      const petals = Array.from({ length: 24 }, (_, i) => ({
        x: ((i * 89) % 100) / 100,
        y: ((i * 53) % 100) / 100,
        vx: 0.014 + (i % 5) * 0.004,
        vy: 0.018 + (i % 4) * 0.005,
        size: 4 + (i % 4) * 1.4,
        phase: i * 0.9,
      }));
      const fireflies = Array.from({ length: 22 }, (_, i) => ({
        x: ((i * 67 + 13) % 100) / 100,
        y: 0.25 + ((i * 41) % 70) / 100,
        phase: i * 1.3,
        r: 1.8 + (i % 3) * 0.9,
      }));

      let lastT = performance.now();
      let elapsed = 0;

      const tick = (now) => {
        if (!this.inTitleScreen) {
          this._titleBgRaf = null;
          return;
        }
        const dt = Math.min(0.05, (now - lastT) / 1000);
        lastT = now;
        elapsed += dt;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.save();
        ctx.scale(dpr, dpr);

        // 1. 진안고원 여명 하늘 그라데이션
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#0d1e2e');
        sky.addColorStop(0.42, '#1c4050');
        sky.addColorStop(0.75, '#3b6a5d');
        sky.addColorStop(1, '#264436');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // 마이산 뒤 은은한 황금빛 여명 후광
        const sunG = ctx.createRadialGradient(w * 0.5, h * 0.56, 12, w * 0.5, h * 0.56, Math.max(w, h) * 0.48);
        sunG.addColorStop(0, 'rgba(255, 214, 118, 0.36)');
        sunG.addColorStop(0.5, 'rgba(255, 178, 92, 0.14)');
        sunG.addColorStop(1, 'rgba(255, 178, 92, 0)');
        ctx.fillStyle = sunG;
        ctx.fillRect(0, 0, w, h);

        // 2. 원경 고원 산맥 실루엣
        ctx.fillStyle = 'rgba(18, 42, 46, 0.65)';
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(0, h * 0.66);
        ctx.quadraticCurveTo(w * 0.22, h * 0.52, w * 0.44, h * 0.64);
        ctx.quadraticCurveTo(w * 0.72, h * 0.50, w, h * 0.63);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        // 3. 아이코닉 마이산 암마이봉·수마이봉 실루엣
        const cx = w * 0.5;
        const base = h * 0.74;
        const s = Math.min(w * 0.42, 340);
        ctx.fillStyle = '#183333';
        ctx.beginPath();
        // 암마이봉(좌)
        ctx.moveTo(cx - s * 1.15, base + 40);
        ctx.quadraticCurveTo(cx - s * 0.72, base - s * 0.74, cx - s * 0.32, base - s * 0.52);
        ctx.quadraticCurveTo(cx - s * 0.08, base - s * 0.18, cx + s * 0.05, base + 40);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        // 수마이봉(우)
        ctx.moveTo(cx - s * 0.12, base + 40);
        ctx.quadraticCurveTo(cx + s * 0.28, base - s * 0.68, cx + s * 0.56, base - s * 0.42);
        ctx.quadraticCurveTo(cx + s * 0.88, base - s * 0.08, cx + s * 1.18, base + 40);
        ctx.closePath();
        ctx.fill();

        // 4. 흘러가는 신비로운 고원 운해
        for (let i = 0; i < 6; i++) {
          const mx = ((i * 0.22 + elapsed * (0.012 + (i % 3) * 0.004)) % 1.35 - 0.18) * w;
          const my = h * (0.58 + (i % 3) * 0.11) + Math.sin(elapsed * 0.6 + i) * 10;
          const rx = Math.max(160, w * 0.22);
          const cg = ctx.createRadialGradient(mx, my, 10, mx, my, rx);
          cg.addColorStop(0, 'rgba(235, 250, 246, 0.20)');
          cg.addColorStop(0.6, 'rgba(220, 242, 238, 0.09)');
          cg.addColorStop(1, 'rgba(220, 242, 238, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(mx, my, rx, 46, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 5. 흩날리는 분홍 벚꽃잎
        for (const p of petals) {
          p.x = (p.x + p.vx * dt + Math.sin(elapsed * 1.6 + p.phase) * 0.0008 + 1) % 1;
          p.y = (p.y + p.vy * dt) % 1;
          ctx.save();
          ctx.translate(p.x * w, p.y * h);
          ctx.rotate(elapsed * 1.3 + p.phase);
          ctx.fillStyle = 'rgba(255, 198, 222, 0.78)';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 6. 은은한 황금 반딧불 파티클
        for (const f of fireflies) {
          const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + f.phase));
          const fx = (f.x + Math.sin(elapsed * 0.4 + f.phase) * 0.02) * w;
          const fy = (f.y + Math.cos(elapsed * 0.5 + f.phase) * 0.025) * h;
          const fg = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, f.r * 5);
          fg.addColorStop(0, `rgba(255, 238, 136, ${glow})`);
          fg.addColorStop(1, 'rgba(255, 214, 68, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(fx, fy, f.r * 5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
        this._titleBgRaf = requestAnimationFrame(tick);
      };

      this._titleBgRaf = requestAnimationFrame(tick);
    }

    stopTitleBgAnim() {
      if (this._titleBgRaf) {
        cancelAnimationFrame(this._titleBgRaf);
        this._titleBgRaf = null;
      }
    }

    renderRankingTab() {
      const container = this.el.lobbyLoadoutGrid;
      if (!container) return;

      const shell = document.createElement('div');
      shell.className = 'ranking-shell';

      const loggedIn = Boolean(this.cloud && this.cloud.isLoggedIn());
      const myProf = loggedIn ? this.cloud.profile : null;
      const myUid = loggedIn ? this.cloud.getUserId() : null;
      const season = this.activeRankSeason === 'weekly' ? 'weekly' : 'alltime';
      const lb = this.cloud
        ? this.cloud.getLeaderboardState(season)
        : { schools: [], regions: [], players: [], loadedAt: 0 };

      // 1. 상단 시즌 토글 + 참가/소속/새로고침 바
      const topBar = document.createElement('div');
      topBar.className = 'ranking-season-bar';
      topBar.innerHTML = `
        <div class="season-toggle-group" role="tablist" aria-label="랭킹 시즌 전환">
          <button type="button" class="season-btn${season === 'alltime' ? ' active' : ''}" data-season="alltime">🏆 역대 최고 기록</button>
          <button type="button" class="season-btn${season === 'weekly' ? ' active' : ''}" data-season="weekly">📅 이번 주 시즌 (월 00시 KST)</button>
        </div>
        <div class="ranking-banner-actions">
          ${loggedIn
            ? '<button type="button" class="action-btn secondary-btn" id="btn-rank-edit-prof">✏️ 소속 변경</button>'
            : '<button type="button" class="action-btn primary-btn" id="btn-rank-join">✨ 아이디 만들고 참가</button>'}
          <button type="button" class="action-btn skip-btn" id="btn-rank-share">📤 기록·순위 공유하기</button>
          <button type="button" class="action-btn secondary-btn" id="btn-rank-refresh">🔄 새로고침</button>
        </div>
      `;
      shell.appendChild(topBar);

      // 2. 초보자 패널티 없음 & 정예 대표선수 합산제 안내 문구
      const ruleNote = document.createElement('div');
      ruleNote.className = 'ranking-rule-note';
      ruleNote.innerHTML = `
        💡 <strong>우리 학교·읍면 상위 에이스들의 점수로 겨루며, 초보 수호자가 많이 참여할수록 응원 열기가 올라갑니다!</strong>
        <span>(학교 Top 3 · 읍·면 Top 5 최고 단일 점수 합산 · 1~2명 소규모 학교도 즉시 등재)</span>
      `;
      shell.appendChild(ruleNote);

      // 3. 로그인 유저 전용 내 소속 순위 요약 카드
      if (loggedIn && myProf) {
        const playersArr = lb.players || [];
        const schoolsArr = lb.schools || [];
        const regionsArr = lb.regions || [];

        const myPlayerIdx = playersArr.findIndex((p) => p.user_id === myUid);
        const myPlayerRow = myPlayerIdx >= 0 ? playersArr[myPlayerIdx] : null;
        const myBestScore = myPlayerRow
          ? Number(myPlayerRow.best_score || 0)
          : season === 'alltime'
            ? Number(myProf.best_score || 0)
            : 0;

        const isJinanSchool = Boolean(myProf.school_id && myProf.school_id !== 'none' && myProf.school_id !== 'outside');
        const mySchoolIdx = isJinanSchool ? schoolsArr.findIndex((s) => s.school_id === myProf.school_id) : -1;
        const mySchoolRow = mySchoolIdx >= 0 ? schoolsArr[mySchoolIdx] : null;
        const schoolRepPos = mySchoolRow && Array.isArray(mySchoolRow.rep_user_ids)
          ? mySchoolRow.rep_user_ids.indexOf(myUid)
          : -1;

        const isJinanRegion = Boolean(myProf.region_id && myProf.region_id !== 'other');
        const myRegionIdx = isJinanRegion ? regionsArr.findIndex((r) => r.region_id === myProf.region_id) : -1;
        const myRegionRow = myRegionIdx >= 0 ? regionsArr[myRegionIdx] : null;
        const regionRepPos = myRegionRow && Array.isArray(myRegionRow.rep_user_ids)
          ? myRegionRow.rep_user_ids.indexOf(myUid)
          : -1;

        const summaryEl = document.createElement('div');
        summaryEl.className = 'ranking-my-summary';
        summaryEl.innerHTML = `
          <div class="my-rank-card">
            <div class="my-rank-label">👑 내 개인 순위 (${season === 'weekly' ? '이번 주' : '역대'})</div>
            <div class="my-rank-main">${myPlayerIdx >= 0 ? `${myPlayerIdx + 1}위` : '미기록'}</div>
            <div class="my-rank-sub">최고 단일 <strong>${myBestScore.toLocaleString()}점</strong> · ${this.escapeHtml(myProf.nickname)}</div>
          </div>
          <div class="my-rank-card">
            <div class="my-rank-label">🏫 내 학교 (${this.escapeHtml(myProf.school_name || '미소속')})</div>
            <div class="my-rank-main">
              ${!isJinanSchool ? '제외 대상' : mySchoolIdx >= 0 ? `${mySchoolIdx + 1}위` : '미등재'}
              ${schoolRepPos >= 0
                ? `<span class="rep-badge is-ace">👑 대표선수 #${schoolRepPos + 1}</span>`
                : isJinanSchool && mySchoolRow
                  ? '<span class="rep-badge">🔥 응원 참여</span>'
                  : ''}
            </div>
            <div class="my-rank-sub">
              ${!isJinanSchool
                ? '진안 관내 학교 소속 설정 시 학교 대표전 참가'
                : mySchoolRow
                  ? `대표 합산 <strong>${Number(mySchoolRow.rep_score || 0).toLocaleString()}점</strong> · 참여 ${mySchoolRow.member_count}명`
                  : '첫 판을 기록해 학교 이름을 올려보세요!'}
            </div>
          </div>
          <div class="my-rank-card">
            <div class="my-rank-label">🚩 내 읍·면 (${this.escapeHtml(this.getRegionLabel(myProf.region_id))})</div>
            <div class="my-rank-main">
              ${!isJinanRegion ? '타지역 응원단' : myRegionIdx >= 0 ? `${myRegionIdx + 1}위` : '미등재'}
              ${regionRepPos >= 0
                ? `<span class="rep-badge is-ace">👑 대표선수 #${regionRepPos + 1}</span>`
                : isJinanRegion && myRegionRow
                  ? '<span class="rep-badge">🔥 고장 응원</span>'
                  : ''}
            </div>
            <div class="my-rank-sub">
              ${!isJinanRegion
                ? '진안군 11개 읍·면 선택 시 읍·면 대항전 참가'
                : myRegionRow
                  ? `대표 합산 <strong>${Number(myRegionRow.rep_score || 0).toLocaleString()}점</strong> · 참여 ${myRegionRow.member_count}명`
                  : '첫 판을 기록해 내 고장 점수를 올려보세요!'}
            </div>
          </div>
        `;
        shell.appendChild(summaryEl);
      }

      // 4. 직관적인 3개 랭킹 탭
      const subtabs = document.createElement('div');
      subtabs.className = 'ranking-subtabs';
      const tabs = [
        { id: 'players', label: '👑 개인 랭킹' },
        { id: 'schools', label: '🏫 학교 대표전 (Top 3)' },
        { id: 'regions', label: '🚩 읍·면 대항전 (Top 5)' },
      ];
      for (const tb of tabs) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `ranking-subtab${this.activeRankSubtab === tb.id ? ' active' : ''}`;
        b.dataset.rtab = tb.id;
        b.textContent = tb.label;
        b.addEventListener('click', () => {
          this.activeRankSubtab = tb.id;
          this.renderLobby();
        });
        subtabs.appendChild(b);
      }
      shell.appendChild(subtabs);

      // 5. 랭킹 리스트 테이블
      const tableWrap = document.createElement('div');
      tableWrap.className = 'ranking-table-wrap';

      const medalHtml = (idx) => {
        const rank = idx + 1;
        const icon = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}`;
        const cls = rank <= 3 ? ` rank-${rank}` : '';
        return `<span class="rank-medal${cls}">${icon}</span>`;
      };

      const renderRepChips = (names = [], ids = [], scores = []) => {
        if (!Array.isArray(names) || names.length === 0) return '<span class="rep-empty">-</span>';
        return `<div class="rep-chip-list">${names
          .map((nm, idx) => {
            const isMe = myUid && Array.isArray(ids) && ids[idx] === myUid;
            const sc = Array.isArray(scores) && scores[idx] ? ` ${Number(scores[idx]).toLocaleString()}` : '';
            return `<span class="rep-chip${isMe ? ' is-me' : ''}">👑 ${this.escapeHtml(nm)}${sc ? `<small>${sc}</small>` : ''}</span>`;
          })
          .join('')}</div>`;
      };

      const isBoardFresh = Boolean(lb.loadedAt && !lb.error && Date.now() - lb.loadedAt < 30000);
      if (!isBoardFresh && this.cloud && !this._fetchingLeaderboards) {
        tableWrap.innerHTML = `<div class="ranking-empty" role="status" aria-live="polite">⏳ ${season === 'weekly' ? '이번 주 시즌' : '역대 최고'} 진안 대항전 순위를 불러오는 중...</div>`;
        this._fetchingLeaderboards = true;
        this.cloud.getBoards({ season, force: false }).finally(() => {
          this._fetchingLeaderboards = false;
          if (this.inLobby && this.activeLobbyTab === 'ranking') {
            this.renderLobby();
          }
        });
      } else if (this.activeRankSubtab === 'players') {
        const rows = (lb.players || []).slice(0, 100);
        if (rows.length === 0) {
          tableWrap.innerHTML = `<div class="ranking-empty">👑 ${season === 'weekly' ? '이번 주 시즌 첫 기록을 남겨보세요!' : '아직 등록된 수호자가 없어요! 로그인 후 한 판만 클리어해도 1위에 오릅니다!'}</div>`;
        } else {
          tableWrap.innerHTML = `
            <table class="ranking-table">
              <thead><tr><th>순위</th><th>수호자 · 소속</th><th>최고 단일 점수</th><th>최고 웨이브</th><th>별점</th></tr></thead>
              <tbody>
                ${rows
                  .map((r, i) => {
                    const mine = myUid && r.user_id === myUid;
                    const regBadge = `<span class="aff-badge region">${this.escapeHtml(this.getRegionLabel(r.region_id))}</span>`;
                    const schBadge = r.school_id && r.school_id !== 'none'
                      ? `<span class="aff-badge school">🏫 ${this.escapeHtml(r.school_name)}</span>`
                      : '';
                    return `<tr class="${mine ? 'is-mine' : ''}">
                      <td>${medalHtml(i)}</td>
                      <td class="ranking-player-cell">
                        <strong>${this.escapeHtml(r.nickname)}${mine ? ' ⭐' : ''}</strong>
                        <span class="aff-badges-inline">${regBadge}${schBadge}</span>
                      </td>
                      <td class="ranking-score-cell">${Number(r.best_score || 0).toLocaleString()}</td>
                      <td>W${r.best_wave || 0}</td>
                      <td>★${r.total_stars || 0}</td>
                    </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          `;
        }
      } else if (this.activeRankSubtab === 'schools') {
        const rows = lb.schools || [];
        if (rows.length === 0) {
          tableWrap.innerHTML = `<div class="ranking-empty">🏫 ${season === 'weekly' ? '이번 주 학교 대표전 기록이 아직 없어요!' : '아직 등록된 진안 관내 학교 기록이 없어요!'} 1명만 참여해도 즉시 학교 순위에 등재됩니다!</div>`;
        } else {
          tableWrap.innerHTML = `
            <table class="ranking-table">
              <thead><tr><th>순위</th><th>학교명</th><th>대표 합산 점수 (Top 3)</th><th>👑 대표 수호자</th><th>총 참여 인원</th></tr></thead>
              <tbody>
                ${rows
                  .map((r, i) => {
                    const mine = myProf && myProf.school_id === r.school_id;
                    return `<tr class="${mine ? 'is-mine' : ''}">
                      <td>${medalHtml(i)}</td>
                      <td><strong>🏫 ${this.escapeHtml(r.school_name)}</strong>${mine ? ' ⭐' : ''}</td>
                      <td class="ranking-score-cell">${Number(r.rep_score || 0).toLocaleString()}</td>
                      <td class="ranking-reps-cell">${renderRepChips(r.rep_names, r.rep_user_ids, r.rep_scores)}</td>
                      <td><span class="cheer-count">🔥 ${r.member_count || 0}명</span> <small class="rep-slot-hint">(대표 ${r.rep_count || 0}/3)</small></td>
                    </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          `;
        }
      } else {
        const rows = lb.regions || [];
        if (rows.length === 0) {
          tableWrap.innerHTML = `<div class="ranking-empty">🚩 ${season === 'weekly' ? '이번 주 읍·면 대항전 기록이 아직 없어요!' : '아직 등록된 읍·면 기록이 없어요!'} 내 고장의 첫 대표 수호자가 되어보세요!</div>`;
        } else {
          tableWrap.innerHTML = `
            <table class="ranking-table">
              <thead><tr><th>순위</th><th>진안군 읍·면</th><th>대표 합산 점수 (Top 5)</th><th>👑 대표 수호자</th><th>총 참여 인원</th></tr></thead>
              <tbody>
                ${rows
                  .map((r, i) => {
                    const mine = myProf && myProf.region_id === r.region_id;
                    return `<tr class="${mine ? 'is-mine' : ''}">
                      <td>${medalHtml(i)}</td>
                      <td><strong>${this.escapeHtml(this.getRegionLabel(r.region_id))}</strong>${mine ? ' ⭐' : ''}</td>
                      <td class="ranking-score-cell">${Number(r.rep_score || 0).toLocaleString()}</td>
                      <td class="ranking-reps-cell">${renderRepChips(r.rep_names, r.rep_user_ids, r.rep_scores)}</td>
                      <td><span class="cheer-count">🔥 ${r.member_count || 0}명</span> <small class="rep-slot-hint">(대표 ${r.rep_count || 0}/5)</small></td>
                    </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          `;
        }
      }
      shell.appendChild(tableWrap);
      container.appendChild(shell);

      // 이벤트 바인딩
      shell.querySelectorAll('.season-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextSeason = btn.dataset.season === 'weekly' ? 'weekly' : 'alltime';
          if (this.activeRankSeason !== nextSeason) {
            this.activeRankSeason = nextSeason;
            this.renderLobby();
          }
        });
      });

      const joinBtn = shell.querySelector('#btn-rank-join');
      if (joinBtn) joinBtn.addEventListener('click', () => this.toggleAuthModal(true, 'signup'));
      const editBtn = shell.querySelector('#btn-rank-edit-prof');
      if (editBtn) editBtn.addEventListener('click', () => this.toggleAuthModal(true));
      const shareBtn = shell.querySelector('#btn-rank-share');
      if (shareBtn) shareBtn.addEventListener('click', () => this.shareRecord('ranking'));
      const refBtn = shell.querySelector('#btn-rank-refresh');
      if (refBtn && this.cloud) {
        refBtn.addEventListener('click', async () => {
          refBtn.disabled = true;
          refBtn.textContent = '⏳ 불러오는 중...';
          await this.cloud.getBoards({ season: this.activeRankSeason, force: true });
          if (this.inLobby && this.activeLobbyTab === 'ranking') this.renderLobby();
        });
      }
    }

    unlockTower(id) {
      const def = TOWERS[id];
      if (!def || this.unlockedTowers.has(id)) return;
      if (this.lobbyCoins < def.unlockCost) {
        this.sound.error();
        this.showLobbyToast(`💰 브루코인이 부족해요! (${def.unlockCost} 필요)`);
        return;
      }
      this.lobbyCoins -= def.unlockCost;
      this.unlockedTowers.add(id);
      if (this.loadout.length < CONST.MAX_LOADOUT && !this.loadout.includes(id)) {
        this.loadout.push(id);
      }
      this.saveProfile();
      this.checkAchievements('unlock');
      this.sound.upgrade();
      this.showLobbyToast(`🎉 ${def.emoji} ${def.name} 영구 해금 완료!`);
      this.renderLobby();
    }

    getTotalStars() {
      let total = 0;
      for (const mapRec of Object.values(this.records || {})) {
        if (!mapRec) continue;
        for (const rec of Object.values(mapRec)) {
          if (rec && typeof rec.stars === 'number') total += rec.stars;
        }
      }
      return total;
    }

    checkAchievements(event, ctx = {}) {
      if (this.simMode || !Array.isArray(ACHIEVEMENTS)) return [];
      const newly = [];
      const kills = (this.stats && this.stats.killsByType) || {};
      const unlockedCount = this.unlockedTowers.size;
      const allMapsCleared = MAP_ORDER.every((m) => this.clearedMaps.has(m));
      const totalStars = this.getTotalStars();
      const placed = Array.isArray(ctx.placedTypes) ? ctx.placedTypes : [...(this.runPlacedTypes || [])];

      const isVictory = Boolean(ctx.isVictory);
      const diffId = ctx.diffId || this.selectedDifficultyId;
      const isNoLeak = Boolean(ctx.isNoLeak);
      const isDaily = Boolean(ctx.isDaily);

      const placedFamilies = new Set(
        placed.map((id) => (TOWERS[id] ? TOWERS[id].family : null)).filter(Boolean)
      );
      const usedSupport = placed.some((id) => TOWERS[id] && TOWERS[id].isSupport);
      const usedFarm = placed.some((id) => TOWERS[id] && TOWERS[id].isFarm);
      const usedApple = placed.includes('apple');

      const testMap = {
        col_10: () => unlockedCount >= 10,
        col_20: () => unlockedCount >= 20,
        col_30: () => unlockedCount >= 30,
        book_landmarks: () => allMapsCleared,
        book_complete: () => allMapsCleared && unlockedCount >= 30,
        stars_6: () => totalStars >= 6,
        stars_15: () => totalStars >= 15,

        kill_hidden_50: () => (kills.hidden || 0) >= 50,
        kill_lead_30: () => (kills.lead || 0) >= 30,
        kill_flying_50: () => (kills.flying || 0) >= 50,
        kill_breaker_30: () => (kills.breaker || 0) >= 30,
        kill_total_500: () => (kills.total || 0) >= 500,
        clear_easy_25: () => isVictory && diffId === 'easy' && this.wave >= 20,
        clear_molten_35: () => isVictory && (diffId === 'normal' || diffId === 'molten') && this.wave >= 30,
        boss_noleak: () => isVictory && isNoLeak,

        comp_no_apple_easy: () => isVictory && !usedApple,
        comp_no_support_molten: () => isVictory && (diffId === 'normal' || diffId === 'hell' || diffId === 'molten' || diffId === 'fallen') && !usedSupport,
        comp_five_family: () => isVictory && ['A', 'B', 'C', 'D', 'E'].every((f) => placedFamilies.has(f)),
        comp_no_farm_clear: () => isVictory && !usedFarm,
        comp_all_maps_easy: () => allMapsCleared,
        comp_daily_clear: () => isVictory && isDaily,

        master_lv6_10: () => (this.stats.lv6Count || 0) >= 10,
        master_lv6_100: () => (this.stats.lv6Count || 0) >= 100,
        master_evo_1: () => (this.stats.evolutionsCount || 0) >= 1,
        master_evo_10: () => (this.stats.evolutionsCount || 0) >= 10,
        master_daily_streak_3: () => this.daily && (this.daily.streak || 0) >= 3,
      };

      for (const ach of ACHIEVEMENTS) {
        if (this.achievements[ach.id]) continue;
        const fn = testMap[ach.id];
        if (fn && fn()) {
          this.achievements[ach.id] = { unlockedAt: Date.now(), reward: ach.reward };
          this.lobbyCoins += ach.reward;
          newly.push(ach);
        }
      }

      if (newly.length > 0) {
        this.saveProfile();
        const first = newly[0];
        const more = newly.length > 1 ? ` 외 ${newly.length - 1}건` : '';
        const msg = `🏅 업적 달성: [${first.name}]${more} (+${newly.reduce((s, a) => s + a.reward, 0)} 브루코인)!`;
        if (this.inLobby) {
          this.showLobbyToast(msg);
          this.renderLobby();
        } else {
          this.showToast(msg);
        }
      }

      return newly;
    }

    toggleLoadoutTower(id) {
      if (!this.unlockedTowers.has(id)) return;
      const idx = this.loadout.indexOf(id);
      if (idx !== -1) {
        if (this.loadout.length <= 1) {
          this.sound.error();
          this.showLobbyToast('🎒 최소 1종 이상의 수호자는 덱에 장착되어 있어야 해요!');
          return;
        }
        this.loadout.splice(idx, 1);
      } else {
        if (this.loadout.length >= CONST.MAX_LOADOUT) {
          this.sound.error();
          this.showLobbyToast('🎒 5슬롯이 가득 찼어요! 위 슬롯을 클릭해 하나를 빼고 장착해 주세요.');
          return;
        }
        this.loadout.push(id);
      }
      this.sound.place();
      this._smartDeckTipText = '';
      this._usedSmartDeckSnapshot = null;
      this.saveProfile();
      this.renderLobby();
    }

    toggleSmartDeckPicker(forceVal) {
      const next = typeof forceVal === 'boolean' ? forceVal : !this.smartDeckPickerOpen;
      this.smartDeckPickerOpen = next;
      if (this.el.smartDeckPicker) {
        this.el.smartDeckPicker.classList.toggle('hidden', !next);
      }
      if (this.el.btnSmartDeckToggle) {
        this.el.btnSmartDeckToggle.classList.toggle('active', next);
        this.el.btnSmartDeckToggle.setAttribute('aria-expanded', String(next));
      }
    }

    getTowerMaxDps(id) {
      const def = TOWERS[id];
      if (!def || !Array.isArray(def.levels) || def.levels.length === 0 || def.isFarm || def.isSupport) return 0;
      const top = def.levels[def.levels.length - 1];
      const base = (top.damage || 0) * (top.burstCount || 1) * (top.fireRate || 0);
      const crit = top.critChance ? 1 + top.critChance * ((top.critMult || 1.75) - 1) : 1;
      const burn = (top.burnDps || 0) * 0.6;
      return base * crit + burn;
    }

    towerHasTrait(id, flag) {
      const def = TOWERS[id];
      return Boolean(def && Array.isArray(def.levels) && def.levels.some((lv) => Boolean(lv && lv[flag])));
    }

    buildSmartDeck(preset = 'balanced') {
      const maxSlots = CONST.MAX_LOADOUT || 5;
      const owned = TOWER_ORDER.filter((id) => TOWERS[id] && this.unlockedTowers && this.unlockedTowers.has(id));
      const activeSeason = this.getActiveSeason();
      const diffId = normalizeDifficultyId(this.selectedDifficultyId);
      const mapDef = MAPS[this.selectedMapId] || {};
      const hasCliffs = Array.isArray(mapDef.cliffTiles) && mapDef.cliffTiles.length > 0;

      const PRESET_LABELS = {
        balanced: '⚖️ 밸런스 표준 덱',
        boss: '🔥 난이도·보스 돌파 덱',
        synergy: '🌿 시즌·태그 시너지 덱',
      };
      const FAMILY_TIPS = {
        A: { label: 'A(연사·단일)', reason: '초반 빠른 배치와 안정적 화력 확보' },
        B: { label: 'B(광역·둔화)', reason: '군집·분열 물량 웨이브 정리' },
        C: { label: 'C(관통·대장갑)', reason: '중장갑·강철 및 보스 돌파' },
        D: { label: 'D(대공·은신)', reason: '후반 은신·비행 웨이브 방어' },
        E: { label: 'E(서포트·특수)', reason: '아군 화력 증폭 및 골드 수급' },
      };

      const deck = [];
      const pickedSet = new Set();
      const missingFamilies = [];

      const powerScore = (id) => {
        const def = TOWERS[id];
        if (!def) return 0;
        const dps = this.getTowerMaxDps(id);
        const unlockBonus = Math.min(180, (def.unlockCost || 0) * 0.14);
        const utilBonus =
          (this.towerHasTrait(id, 'flyingDetect') ? 22 : 0) +
          (this.towerHasTrait(id, 'hiddenDetect') ? 22 : 0) +
          (this.towerHasTrait(id, 'leadPierce') ? 24 : 0) +
          (this.towerHasTrait(id, 'armorPierce') ? 22 : 0) +
          (def.isSupport ? 115 : 0) +
          (def.isFarm ? 95 : 0);
        return dps + unlockBonus + utilBonus;
      };

      const synergyBonusWithDeck = (id) => {
        const def = TOWERS[id];
        if (!def || !Array.isArray(def.tags) || deck.length === 0) return 0;
        let overlap = 0;
        for (const existing of deck) {
          const ed = TOWERS[existing];
          if (ed && Array.isArray(ed.tags)) {
            for (const tk of def.tags) {
              if (ed.tags.includes(tk)) overlap += 1;
            }
          }
        }
        const seasonHit = activeSeason && activeSeason.themeTag && def.tags.includes(activeSeason.themeTag) ? 28 : 0;
        return overlap * 18 + seasonHit;
      };

      const pickBest = (candidates, scorer) => {
        const avail = candidates.filter((id) => !pickedSet.has(id));
        if (avail.length === 0) return null;
        avail.sort((a, b) => scorer(b) - scorer(a));
        const best = avail[0];
        deck.push(best);
        pickedSet.add(best);
        return best;
      };

      let targetTag = null;
      let seasonMatched = false;

      if (owned.length <= maxSlots) {
        for (const id of owned) {
          deck.push(id);
          pickedSet.add(id);
        }
        for (const fam of ['A', 'B', 'C', 'D', 'E']) {
          if (!owned.some((id) => TOWERS[id].family === fam)) {
            missingFamilies.push(fam);
          }
        }
      } else if (preset === 'balanced') {
        // 1슬롯 A (초반 저코스트 가성비 우선)
        const famA = owned.filter((id) => TOWERS[id].family === 'A');
        if (!pickBest(famA, (id) => {
          const def = TOWERS[id];
          const lowCostScore = Math.max(0, 140 - (def.cost || 80)) * 2.4;
          return lowCostScore + this.getTowerMaxDps(id) * 0.45 + (this.towerHasTrait(id, 'hiddenDetect') ? 25 : 0) + (this.towerHasTrait(id, 'flyingDetect') ? 20 : 0);
        })) missingFamilies.push('A');

        // 2슬롯 B (광역·둔화)
        const famB = owned.filter((id) => TOWERS[id].family === 'B');
        if (!pickBest(famB, (id) => {
          const def = TOWERS[id];
          const top = def.levels[def.levels.length - 1] || {};
          const slowScore = top.slowFactor && top.slowFactor < 1 ? (1 - top.slowFactor) * 260 : 0;
          const splashScore = (top.splash || 0) * 1.4;
          return slowScore + splashScore + powerScore(id) * 0.55;
        })) missingFamilies.push('B');

        // 3슬롯 C (관통·대장갑)
        const famC = owned.filter((id) => TOWERS[id].family === 'C');
        if (!pickBest(famC, (id) => {
          const pBonus = (this.towerHasTrait(id, 'leadPierce') ? 80 : 0) + (this.towerHasTrait(id, 'armorPierce') ? 70 : 0);
          return pBonus + powerScore(id);
        })) missingFamilies.push('C');

        // 4슬롯 D (대공·은신)
        const famD = owned.filter((id) => TOWERS[id].family === 'D');
        if (!pickBest(famD, (id) => {
          const bothBonus = this.towerHasTrait(id, 'flyingDetect') && this.towerHasTrait(id, 'hiddenDetect') ? 95 : 0;
          const cliffBonus = hasCliffs ? 20 : 0;
          return bothBonus + cliffBonus + powerScore(id);
        })) missingFamilies.push('D');

        // 5슬롯 E (서포트·특수)
        const famE = owned.filter((id) => TOWERS[id].family === 'E');
        if (!pickBest(famE, (id) => {
          const def = TOWERS[id];
          const rolePref = def.id === 'support' ? 140 : def.isSupport ? 115 : def.isFarm ? 105 : 85;
          return rolePref + (def.unlockCost || 0) * 0.08 + synergyBonusWithDeck(id);
        })) missingFamilies.push('E');
      } else if (preset === 'boss') {
        const isHard = diffId === 'hell' || diffId === 'normal';
        // 1) 최강 C 관통·보스 킬러
        const famC = owned.filter((id) => TOWERS[id].family === 'C');
        if (!pickBest(famC, (id) => {
          const bothPierce = this.towerHasTrait(id, 'leadPierce') && this.towerHasTrait(id, 'armorPierce') ? 130 : 0;
          return bothPierce + this.getTowerMaxDps(id) * 1.2 + (TOWERS[id].unlockCost || 0) * 0.15;
        })) missingFamilies.push('C');

        // 2) 대공·은신 카운터 (D 우선, 없으면 은신/대공 보유 유닛)
        const famD = owned.filter((id) => TOWERS[id].family === 'D');
        if (!pickBest(famD, (id) => {
          const detect = (this.towerHasTrait(id, 'hiddenDetect') ? 85 : 0) + (this.towerHasTrait(id, 'flyingDetect') ? 75 : 0);
          return detect + powerScore(id) + (hasCliffs ? 25 : 0);
        })) {
          missingFamilies.push('D');
          pickBest(owned.filter((id) => this.towerHasTrait(id, 'hiddenDetect') || this.towerHasTrait(id, 'flyingDetect')), (id) => powerScore(id));
        }

        // 3) 안정형 단일 딜러 (A 병과 1종 우선 — 극단적 2~3C 몰아주기 고점 조합은 유저 직접 연구 영역으로 보존)
        const famA = owned.filter((id) => TOWERS[id].family === 'A');
        if (!pickBest(famA, (id) => {
          const bossDps = this.getTowerMaxDps(id) * 1.2;
          const lowStartBonus = !isHard && (TOWERS[id].cost || 100) <= 65 ? 50 : 0;
          return bossDps + lowStartBonus + (TOWERS[id].unlockCost || 0) * 0.08;
        })) {
          missingFamilies.push('A');
        }

        // 4) 광역 둔화·기절 제어 (B)
        const famB = owned.filter((id) => TOWERS[id].family === 'B');
        if (!pickBest(famB, (id) => {
          const def = TOWERS[id];
          const top = def.levels[def.levels.length - 1] || {};
          const cc = (top.slowFactor && top.slowFactor < 1 ? (1 - top.slowFactor) * 300 : 0) + (top.stunChance || 0) * 200;
          return cc + powerScore(id) * 0.6;
        })) missingFamilies.push('B');

        // 5) 버프 서포트 또는 농장 (E)
        const famE = owned.filter((id) => TOWERS[id].family === 'E');
        if (!pickBest(famE, (id) => {
          const def = TOWERS[id];
          const suppPref = isHard ? (def.id === 'support' ? 180 : def.isSupport ? 140 : def.isFarm ? 120 : 90) : (def.isFarm ? 145 : def.isSupport ? 135 : 90);
          return suppPref + (this.towerHasTrait(id, 'shredAura') ? 70 : 0) + (this.towerHasTrait(id, 'decamoAura') ? 60 : 0);
        })) missingFamilies.push('E');
      } else if (preset === 'synergy') {
        // 시즌 활성 태그 우선, 없으면 보유 최다 태그 선택
        const tagMap = {};
        for (const id of owned) {
          const def = TOWERS[id];
          if (!def || !Array.isArray(def.tags)) continue;
          for (const tk of def.tags) {
            if (!tagMap[tk]) tagMap[tk] = [];
            tagMap[tk].push(id);
          }
        }
        if (activeSeason && activeSeason.themeTag && tagMap[activeSeason.themeTag] && tagMap[activeSeason.themeTag].length >= 2) {
          targetTag = activeSeason.themeTag;
          seasonMatched = true;
        } else {
          const rankedTags = Object.entries(tagMap).sort((a, b) => {
            if (b[1].length !== a[1].length) return b[1].length - a[1].length;
            const sumB = b[1].reduce((s, id) => s + powerScore(id), 0);
            const sumA = a[1].reduce((s, id) => s + powerScore(id), 0);
            return sumB - sumA;
          });
          targetTag = rankedTags[0] ? rankedTags[0][0] : null;
        }

        const tagCandidates = targetTag && tagMap[targetTag] ? tagMap[targetTag] : [];
        // 타겟 태그 안에서 A/B/C/D/E 병과를 최대한 다양하게 우선 채움
        for (const fam of ['A', 'B', 'C', 'D', 'E']) {
          if (deck.length >= maxSlots) break;
          const famInTag = tagCandidates.filter((id) => TOWERS[id].family === fam);
          if (famInTag.length > 0) {
            pickBest(famInTag, (id) => powerScore(id) + (fam === 'A' ? Math.max(0, 120 - (TOWERS[id].cost || 80)) : 0));
          }
        }
        // 아직 빈 칸이 있고 타겟 태그 후보가 더 있으면 추가
        while (deck.length < maxSlots) {
          const picked = pickBest(tagCandidates, (id) => powerScore(id));
          if (!picked) break;
        }
        for (const fam of ['D', 'C', 'B', 'A', 'E']) {
          if (!owned.some((id) => TOWERS[id].family === fam)) {
            missingFamilies.push(fam);
          }
        }
      }

      // 남은 슬롯을 태그 시너지 + 성능 점수가 가장 높은 보유 타워로 자동 대체
      while (deck.length < maxSlots && deck.length < owned.length) {
        const picked = pickBest(owned, (id) => powerScore(id) + synergyBonusWithDeck(id));
        if (!picked) break;
      }

      // 덱 내 활성 태그 시너지 요약 계산
      const deckTagCounts = {};
      for (const id of deck) {
        const def = TOWERS[id];
        if (def && Array.isArray(def.tags)) {
          for (const tk of def.tags) deckTagCounts[tk] = (deckTagCounts[tk] || 0) + 1;
        }
      }
      const topTagEntry = Object.entries(deckTagCounts).sort((a, b) => b[1] - a[1])[0];
      let synergySummary = '';
      if (seasonMatched && activeSeason && deckTagCounts[activeSeason.themeTag]) {
        synergySummary = `🎉 시즌 [${activeSeason.themeTag}] ${deckTagCounts[activeSeason.themeTag]}기 버프 +${Math.round((activeSeason.buffPct || 0) * 100)}%`;
      } else if (topTagEntry && topTagEntry[1] >= 2) {
        synergySummary = `🏷️ ${topTagEntry[0]} 태그 ${topTagEntry[1]}기 시너지`;
      } else {
        const famSet = new Set(deck.map((id) => TOWERS[id] && TOWERS[id].family).filter(Boolean));
        synergySummary = `🛡️ ${famSet.size}개 병과 균형 구성`;
      }

      // 미보유 병과 대체 시 한 줄 영입 팁 (D > C > B > E > A 우선 안내)
      let tipText = '';
      const tipPriority = ['D', 'C', 'B', 'E', 'A'];
      const primaryMissing = tipPriority.find((f) => missingFamilies.includes(f));
      if (primaryMissing && FAMILY_TIPS[primaryMissing]) {
        const ft = FAMILY_TIPS[primaryMissing];
        tipText = `💡 팁: 상점에서 ${ft.label} 병과 타워를 영입하면 ${ft.reason}가 훨씬 쉬워집니다!`;
      }

      return {
        preset,
        presetLabel: PRESET_LABELS[preset] || PRESET_LABELS.balanced,
        deck,
        missingFamilies,
        tipText,
        synergySummary,
        targetTag,
        seasonMatched,
      };
    }

    applySmartDeck(preset = 'balanced') {
      const res = this.buildSmartDeck(preset);
      if (!res || !Array.isArray(res.deck) || res.deck.length === 0) return res;
      this.loadout = [...res.deck];
      this._usedSmartDeckSnapshot = JSON.stringify(this.loadout);
      this._smartDeckTipText = res.tipText || '';
      this.toggleSmartDeckPicker(false);
      this.saveProfile();
      this.sound.upgrade();
      this.renderLobby();
      const toastMsg = res.tipText
        ? `🧩 보유 타워 기준 [${res.presetLabel}] 편성 완료! (${res.synergySummary}) · ${res.tipText}`
        : `🧩 보유 타워 기준 [${res.presetLabel}]이 편성되었습니다! (${res.synergySummary})`;
      this.showLobbyToast(toastMsg);
      return res;
    }

    startDailyChallenge() {
      const spec = this.syncDailyChallenge();
      if ((this.daily.attemptsToday || 0) >= 1) {
        this.sound.error();
        this.showLobbyToast('📅 일일 도전은 하루 1회만 참여할 수 있어요! 내일 다시 도전해 주세요.');
        return { ok: false, reason: 'daily_limit' };
      }

      this._savedNormalLoadout = [...this.loadout];
      this.blitzMode = false; // 일일 도전과 번개 모드는 동시 활성 불가
      this.isDailyRun = true;
      this.daily.attemptsToday = (this.daily.attemptsToday || 0) + 1;
      this.saveProfile();

      this.selectedMapId = spec.mapId;
      this.selectedDifficultyId = spec.diffId;
      this.loadout = [...spec.loadout];

      this.deployToBattle();
      this.setSeed(spec.seed);
      this.waveModScheduleOverride = spec.modSchedule;
      this.updateWavePreview();
      this.showToast(`📅 ${spec.date} 일일 도전 시작! (시드 고정)`);
      return { ok: true, spec };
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
      this.startTutorialIfEligible();
      this.fitCanvasToStage({ recenter: true });
      requestAnimationFrame(() => this.fitCanvasToStage({ recenter: true }));
      this.syncBgmTrack();
      this.checkRotateGate();

      // 선택: 지원 환경에서 세로 화면 잠금 조용히 시도 (거부/미지원 시 게이트가 보완)
      if (!this.simMode && screen.orientation && typeof screen.orientation.lock === 'function') {
        try {
          screen.orientation.lock('portrait').catch(() => {});
        } catch (_) {}
      }
    }

    enterLobby() {
      if (this.isDailyRun) {
        if (this._savedNormalLoadout) {
          this.loadout = [...this._savedNormalLoadout];
          this._savedNormalLoadout = null;
        }
        this.isDailyRun = false;
        this.waveModScheduleOverride = null;
        this.setSeed(null);
      }

      this.inLobby = true;
      this.started = false;
      this.paused = false;
      this.pausedByRotate = false;
      this.exitModalOpen = false;
      this.tutorialStep = 0;
      this.clearTutorialHighlights();
      if (this.el.tutorialGuide) this.el.tutorialGuide.classList.add('hidden');
      this.placingType = null;
      this.closeObstaclePopover();
      this.renderPlacementPreview();
      this.selectedTower = null;
      this.selectedByProximity = false;
      this.proximityTower = null;
      if (this.keysHeld) this.keysHeld.clear();

      this.el.pauseOverlay.classList.add('hidden');
      this.el.resultOverlay.classList.add('hidden');
      if (this.el.exitConfirmOverlay) this.el.exitConfirmOverlay.classList.add('hidden');
      this.el.gameScreen.classList.add('hidden');
      this.el.lobbyScreen.classList.remove('hidden');

      this.renderLobby();
      this.syncBgmTrack();
    }

    // ==================== 배경음악(BGM) 동기화 & ON/OFF 토글 ====================
    syncBgmUI() {
      const on = Boolean(this.bgm && this.bgm.enabled);
      if (this.el.btnBgmLobby) {
        this.el.btnBgmLobby.textContent = on ? '🎵 BGM ON' : '🔇 BGM OFF';
        this.el.btnBgmLobby.classList.toggle('active', on);
      }
      if (this.el.btnBgmHud) {
        this.el.btnBgmHud.textContent = on ? '🎵' : '🔇';
        this.el.btnBgmHud.classList.toggle('active', on);
        this.el.btnBgmHud.title = on ? '배경음악 끄기 (M)' : '배경음악 켜기 (M)';
      }
      if (this.el.btnBgmPause) {
        this.el.btnBgmPause.textContent = on ? '🎵 배경음악 ON' : '🔇 배경음악 OFF';
        this.el.btnBgmPause.classList.toggle('active', on);
      }
    }

    syncSfxUI() {
      const on = Boolean(this.soundOn);
      const vol = Math.min(100, Math.max(0, Math.round(Number(this.soundVolume ?? 70))));
      const audible = on && vol > 0;
      if (this.el.btnSound) {
        this.el.btnSound.textContent = on ? '🔊 효과음 ON' : '🔇 효과음 OFF';
        this.el.btnSound.classList.toggle('active', on);
      }
      if (this.el.btnSfxToggle) {
        this.el.btnSfxToggle.textContent = on ? '🔊 켜짐' : '🔇 꺼짐';
        this.el.btnSfxToggle.classList.toggle('active', on);
        this.el.btnSfxToggle.setAttribute('aria-pressed', String(on));
      }
      if (this.el.sfxVolumeSlider) {
        this.el.sfxVolumeSlider.value = String(vol);
      }
      if (this.el.sfxVolumeValue) {
        this.el.sfxVolumeValue.textContent = `${vol}%`;
      }
      if (this.el.btnAudioSettings) {
        this.el.btnAudioSettings.classList.toggle('active', audible);
        this.el.btnAudioSettings.title = `효과음 설정 (${on ? `${vol}%` : '음소거'})`;
      }
    }

    toggleAudioSettingsPopover(force) {
      if (!this.el.audioSettingsPopover) return;
      const shouldOpen = typeof force === 'boolean'
        ? force
        : this.el.audioSettingsPopover.classList.contains('hidden');
      this.el.audioSettingsPopover.classList.toggle('hidden', !shouldOpen);
      if (this.el.btnAudioSettings) {
        this.el.btnAudioSettings.setAttribute('aria-expanded', String(shouldOpen));
      }
      if (shouldOpen) this.syncSfxUI();
    }

    setSfxEnabled(on) {
      this.soundOn = Boolean(on);
      if (this.sound) {
        if (typeof this.sound.mute === 'function') this.sound.mute(!this.soundOn);
        else this.sound.enabled = this.soundOn;
      }
      this.syncSfxUI();
      this.saveProfile();
      if (this.soundOn && this.soundVolume > 0 && this.sound) {
        this.sound.coin();
      }
    }

    setSfxVolume(vol) {
      const clamped = Math.min(100, Math.max(0, Math.round(Number(vol) || 0)));
      this.soundVolume = clamped;
      if (this.sound && typeof this.sound.setVolume === 'function') {
        this.sound.setVolume(clamped);
      }
      this.syncSfxUI();
      this.saveProfile();
    }

    toggleBgm() {
      if (!this.bgm || this.simMode) return;
      const on = this.bgm.toggle();
      this.syncBgmUI();
      if (on) {
        this.syncBgmTrack();
        if (!this.inLobby && this.started) {
          this.showToast('🎵 배경음악 ON');
        }
      } else if (!this.inLobby && this.started) {
        this.showToast('🔇 배경음악 OFF');
      }
    }

    syncBgmTrack() {
      if (!this.bgm || this.simMode) return;
      if (this.gameOver) {
        this.bgm.stop();
        return;
      }
      if (this.inLobby || !this.started) {
        this.bgm.play('lobby');
        return;
      }
      const hasBoss = this.enemies && this.enemies.some((e) => e.isBoss && !e.dead);
      this.bgm.play(hasBoss ? 'boss' : 'battle');
    }

    // ==================== 첫 판 30초 온보딩 가이드 ====================
    shouldStartTutorial() {
      if (this.simMode) return false;
      let done = false;
      try {
        done = Boolean(localStorage.getItem(TUTORIAL_DONE_KEY));
      } catch (_) {}
      return !done && (!this.clearedMaps || this.clearedMaps.size === 0);
    }

    clearTutorialHighlights() {
      if (this.el.bottomDock) this.el.bottomDock.classList.remove('tut-highlight');
      if (this.el.canvasStage) this.el.canvasStage.classList.remove('tut-highlight');
      if (this.el.btnWave) this.el.btnWave.classList.remove('tut-highlight');
    }

    renderTutorialGuide() {
      this.clearTutorialHighlights();
      if (!this.el.tutorialGuide) return;
      if (this.tutorialStep < 1 || this.tutorialStep > 3 || this.inLobby) {
        this.el.tutorialGuide.classList.add('hidden');
        return;
      }

      const steps = {
        1: {
          badge: 'STEP 1 / 3',
          title: '타워 카드 끌기',
          desc: '아래 출격 덱에서 원하는 타워 카드(예: 🍎 진안 고랭지 사과)를 누른 채 맵 위로 끌어보세요!',
          target: this.el.bottomDock,
        },
        2: {
          badge: 'STEP 2 / 3',
          title: '배치 가능한 위치에 내려놓기',
          desc: '길이 아닌 초록 잔디(또는 고지대) 위에서 손을 떼면 타워가 배치돼요!',
          target: this.el.canvasStage,
        },
        3: {
          badge: 'STEP 3 / 3',
          title: '웨이브 시작해 방어하기',
          desc: '이제 상단의 [▶ 웨이브 시작] 버튼을 눌러 첫 진안 방어를 시작해 보세요!',
          target: this.el.btnWave,
        },
      };
      const cur = steps[this.tutorialStep];
      if (!cur) return;

      if (this.el.tutorialStepBadge) this.el.tutorialStepBadge.textContent = cur.badge;
      if (this.el.tutorialTitle) this.el.tutorialTitle.textContent = cur.title;
      if (this.el.tutorialDesc) this.el.tutorialDesc.textContent = cur.desc;
      this.el.tutorialGuide.classList.remove('hidden');
      if (cur.target) cur.target.classList.add('tut-highlight');
    }

    startTutorialIfEligible() {
      if (this.shouldStartTutorial()) {
        this.tutorialStep = 1;
        this.renderTutorialGuide();
      } else {
        this.tutorialStep = 0;
        this.renderTutorialGuide();
      }
    }

    advanceTutorialIf(expectedStep) {
      if (this.tutorialStep !== expectedStep) return;
      if (expectedStep < 3) {
        this.tutorialStep = expectedStep + 1;
        this.renderTutorialGuide();
      } else {
        this.completeTutorial(false);
      }
    }

    completeTutorial(skipped = false) {
      this.tutorialStep = 0;
      try {
        localStorage.setItem(TUTORIAL_DONE_KEY, '1');
      } catch (_) {}
      this.renderTutorialGuide();
      if (!skipped && !this.simMode) {
        this.showToast('🎉 첫 판 가이드 완료! 타워를 누르면 업그레이드와 특수 능력을 열 수 있어요!');
      }
    }

    // ==================== 카카오톡 / SNS 기록·순위 공유 ====================
    buildShareText(context = 'result') {
      const myProf = this.cloud && this.cloud.isLoggedIn() ? this.cloud.profile : null;
      const regName = myProf ? this.getRegionLabel(myProf.region_id).replace(/^\S+\s*/, '') : '진안읍';
      const hasSchool = Boolean(myProf && myProf.school_id && myProf.school_id !== 'none' && myProf.school_id !== 'outside');
      const affStr = hasSchool ? `${regName}/${myProf.school_name}` : regName;

      if (context === 'ranking') {
        const season = this.activeRankSeason === 'weekly' ? '이번 주 시즌' : '역대 최고';
        const lb = this.cloud ? this.cloud.getLeaderboardState(this.activeRankSeason) : null;
        let rankSummary = '';
        if (myProf && lb) {
          const rIdx = (lb.regions || []).findIndex((r) => r.region_id === myProf.region_id);
          const sIdx = hasSchool ? (lb.schools || []).findIndex((s) => s.school_id === myProf.school_id) : -1;
          const parts = [];
          if (sIdx >= 0) parts.push(`${myProf.school_name} ${sIdx + 1}위`);
          if (rIdx >= 0) parts.push(`${regName} ${rIdx + 1}위`);
          if (parts.length > 0) rankSummary = `${parts.join(' · ')}! `;
        }
        return `⛰️ [진안고원 수호대 · ${season}] ${rankSummary}현재 우리 ${affStr} 순위는? 지금 합류해서 대표 수호자에 도전하세요 👉 ${RANKING_SHARE_URL}`;
      }

      const mapName = this.mapDef ? this.mapDef.name : '마이산 탑사';
      const diff = this.getDifficulty();
      const reachedW = Math.max(1, this.wave || 1);
      const isClear = !this.endlessMode && reachedW >= this.getMaxWaves() && this.lives > 0;
      const statusText = isClear ? `${reachedW}웨이브 수호 성공!` : `${reachedW}웨이브(${diff.name}) 방어 기록!`;
      return `⛰️ [진안고원 수호대] ${mapName} ${statusText} 현재 우리 ${affStr} 순위는? 지금 합류하세요 👉 ${SHARE_URL}`;
    }

    async copyTextToClipboard(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch (_) {}
      }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return Boolean(ok);
      } catch (_) {
        return false;
      }
    }

    getShareCardParams(context = 'result') {
      const myProf = this.cloud && this.cloud.isLoggedIn() ? this.cloud.profile : null;
      const nickname = (myProf && myProf.nickname) || '진안수호자';
      const regName = myProf ? this.getRegionLabel(myProf.region_id).replace(/^\S+\s*/, '') : '진안읍';
      const hasSchool = Boolean(myProf && myProf.school_id && myProf.school_id !== 'none' && myProf.school_id !== 'outside');
      const schoolText = hasSchool ? `${regName} · ${myProf.school_name}` : regName;

      const mapId = this.selectedMapId || (this.mapDef && this.mapDef.id) || 'maisan';
      const diffId = this.selectedDifficultyId || 'easy';
      const mapName = this.mapDef ? this.mapDef.name : '마이산 탑사';
      const diff = this.getDifficulty();
      const diffName = diff ? diff.name : '이지';

      const reachedW = Math.max(1, this.wave || 1);
      const maxW = this.getMaxWaves();
      const isClear = !this.endlessMode && reachedW >= maxW && this.lives > 0;
      const meta = this._lastResultMeta && this._lastResultMeta.mapId === mapId && this._lastResultMeta.diffId === diffId
        ? this._lastResultMeta
        : null;

      const stars = meta
        ? meta.stars
        : isClear
          ? (this.totalLeaks === 0 ? 3 : this.lives >= Math.min(10, Math.ceil((this.maxLives || 20) * 0.5)) ? 2 : 1)
          : 0;

      const dId = diffId === 'hell' || diffId === 'fallen' ? 'hell' : diffId === 'normal' || diffId === 'molten' ? 'normal' : 'easy';
      const diffMult = dId === 'hell' ? 3.2 : dId === 'normal' ? 1.8 : 1.0;
      const fallbackScore = Math.max(
        1,
        Math.round(reachedW * 40 * diffMult + (this.totalKills || 0) * 2 + (isClear ? 300 * diffMult : 0) + stars * 150 * diffMult)
      );
      const score = meta && typeof meta.score === 'number' && meta.score > 0 ? meta.score : fallbackScore;

      const rec = this.records && this.records[mapId] && this.records[mapId][diffId] ? this.records[mapId][diffId] : null;
      const bestWave = Math.max(reachedW, (rec && rec.bestWave) || 0);
      const bestStars = Math.max(stars, (rec && rec.stars) || 0);
      const best = `최고 W${bestWave} · ★${bestStars}`;

      let rankText = '';
      if (myProf && this.cloud && typeof this.cloud.getLeaderboardState === 'function') {
        const lb = this.cloud.getLeaderboardState(this.activeRankSeason || 'all') || this.cloud.getLeaderboardState('all');
        if (lb) {
          const parts = [];
          if (hasSchool) {
            const sIdx = (lb.schools || []).findIndex((s) => s.school_id === myProf.school_id);
            if (sIdx >= 0) parts.push(`학교 ${sIdx + 1}위`);
          }
          const rIdx = (lb.regions || []).findIndex((r) => r.region_id === myProf.region_id);
          if (rIdx >= 0) parts.push(`${regName} ${rIdx + 1}위`);
          if (parts.length > 0) rankText = parts.join(' · ');
        }
      }

      return {
        nickname,
        mapName,
        diffName,
        stars,
        score,
        wave: reachedW,
        best,
        schoolText,
        rankText,
      };
    }

    async shareRecord(context = 'result') {
      const shareText = this.buildShareText(context);
      const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');

      // 1200×630 결과 카드 PNG 생성 (실패 시 예외를 던지지 않고 기존 텍스트 공유로 폴백)
      let card = null;
      if (context !== 'ranking' && typeof window.JinanTD.buildShareCard === 'function') {
        try {
          card = await window.JinanTD.buildShareCard(this.getShareCardParams(context));
          this._lastShareCard = card;
          if (card && card.width && card.height) {
            const metaStr = `${card.width}x${card.height}:${card.sizeBytes || 0}`;
            if (this.el.btnShareResult) this.el.btnShareResult.dataset.shareCard = metaStr;
            if (this.el.btnShareExit) this.el.btnShareExit.dataset.shareCard = metaStr;
          }
        } catch (_) {
          card = null;
        }
      }

      // 모바일에서 navigator.canShare({ files }) 지원 시 PNG 파일 + 텍스트 함께 공유
      if (isMobileUa && typeof navigator.share === 'function') {
        let canShareFile = false;
        if (card && card.file && typeof navigator.canShare === 'function') {
          try {
            canShareFile = Boolean(navigator.canShare({ files: [card.file] }));
          } catch (_) {
            canShareFile = false;
          }
        }
        if (canShareFile) {
          try {
            await navigator.share({
              title: '⛰️ 진안고원 수호대 — 진안군 학교·읍면 대항전',
              text: shareText,
              files: [card.file],
            });
            return { ok: true, method: 'web_share_file', text: shareText, card };
          } catch (err) {
            if (err && err.name === 'AbortError') {
              return { ok: false, aborted: true, method: 'web_share_file', text: shareText, card };
            }
          }
        }
        try {
          await navigator.share({
            title: '⛰️ 진안고원 수호대 — 진안군 학교·읍면 대항전',
            text: shareText,
            url: SHARE_URL,
          });
          return { ok: true, method: 'web_share', text: shareText, card };
        } catch (err) {
          if (err && err.name === 'AbortError') {
            return { ok: false, aborted: true, method: 'web_share', text: shareText, card };
          }
        }
      }

      await this.copyTextToClipboard(shareText);
      const toastMsg = card && card.sizeBytes
        ? `공유 링크 복사 완료! (결과 카드 ${card.width}×${card.height} · ${(card.sizeBytes / 1024).toFixed(1)}KB 생성됨 — 아래 버튼으로 저장 가능)`
        : '공유 링크가 복사되었습니다! 카톡방에 붙여넣어 보세요 🎉';
      if (this.inLobby) {
        this.showLobbyToast(toastMsg);
      } else {
        this.showToast(toastMsg);
      }
      return { ok: true, method: 'clipboard', text: shareText, card };
    }

    async saveShareCardImage(context = 'result') {
      if (typeof window.JinanTD.buildShareCard !== 'function') {
        this.showToast('결과 카드 생성을 지원하지 않는 환경입니다.');
        return { ok: false };
      }
      try {
        const card = await window.JinanTD.buildShareCard(this.getShareCardParams(context));
        this._lastShareCard = card;
        if (!card || (!card.blob && !card.dataUrl)) {
          throw new Error('empty_card');
        }
        const metaStr = `${card.width}x${card.height}:${card.sizeBytes || 0}`;
        if (this.el.btnSaveCardResult) this.el.btnSaveCardResult.dataset.shareCard = metaStr;
        if (this.el.btnSaveCardExit) this.el.btnSaveCardExit.dataset.shareCard = metaStr;

        const url = card.blob ? URL.createObjectURL(card.blob) : card.dataUrl;
        const a = document.createElement('a');
        a.href = url;
        a.download = `jinan-defense-${this.selectedMapId || 'result'}-w${Math.max(1, this.wave || 1)}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        if (card.blob) {
          setTimeout(() => {
            try { URL.revokeObjectURL(url); } catch (_) {}
          }, 5000);
        }
        const kb = card.sizeBytes ? `${(card.sizeBytes / 1024).toFixed(1)}KB` : 'PNG';
        this.showToast(`🖼️ 결과 카드(${card.width}×${card.height}, ${kb})를 저장했어요!`);
        return { ok: true, card };
      } catch (_) {
        this.showToast('⚠️ 이미지 저장에 실패했어요. 링크 공유하기를 이용해 주세요.');
        return { ok: false };
      }
    }

    formatKoreanDuration(totalSec) {
      const sec = Math.max(0, Math.floor(totalSec || 0));
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return m > 0 ? `${m}분 ${s}초` : `${s}초`;
    }

    calculateExitReward() {
      const diff = this.getDifficulty();
      const maxW = this.getMaxWaves();
      const completedWaves = this.waveActive ? Math.max(0, this.wave - 1) : this.wave;

      if (this.endlessMode) {
        const endlessCompleted = Math.max(maxW, completedWaves);
        const extraWaves = Math.max(0, endlessCompleted - maxW);
        const extraKills = Math.max(0, this.totalKills - (this.endlessStartKills || 0));
        const combatSec = Math.floor(this.endlessCombatSec || 0);
        const perWave = diff.rewardCoins / maxW;
        const waveCoins = Math.round(extraWaves * perWave * 0.85);
        const killCoins = Math.floor(extraKills / 10) * 2;
        const timeCoins = extraWaves > 0 ? Math.min(extraWaves * 8, Math.floor(combatSec / 20) * 3) : 0;
        const total = waveCoins + killCoins + timeCoins;
        return {
          isEndless: true,
          completedWaves: endlessCompleted,
          maxW,
          extraWaves,
          kills: extraKills,
          combatSec,
          waveCoins,
          killCoins,
          timeCoins,
          total,
        };
      }

      const combatSec = Math.floor(this.runTimeSec || 0);
      if (completedWaves <= 0 && this.totalKills <= 0) {
        return {
          isEndless: false,
          completedWaves: 0,
          maxW,
          extraWaves: 0,
          kills: 0,
          combatSec,
          waveCoins: 0,
          killCoins: 0,
          timeCoins: 0,
          total: 0,
        };
      }

      const waveCoins = completedWaves > 0 ? Math.round((completedWaves / maxW) * diff.rewardCoins * 0.65) : 0;
      const killCoins = Math.floor(this.totalKills / 15);
      const timeCoins = completedWaves > 0 ? Math.min(completedWaves * 4, Math.floor(combatSec / 30) * 2) : 0;
      const raw = waveCoins + killCoins + timeCoins;
      const total = completedWaves > 0 ? Math.max(10, raw) : raw;
      return {
        isEndless: false,
        completedWaves,
        maxW,
        extraWaves: 0,
        kills: this.totalKills,
        combatSec,
        waveCoins,
        killCoins,
        timeCoins,
        total,
      };
    }

    requestExitToLobby() {
      if (this.inLobby || this.simMode || this.gameOver) {
        this.enterLobby();
        return;
      }
      if (!this.endlessMode && this.wave === 0 && this.totalKills === 0) {
        this.enterLobby();
        return;
      }
      if (this.exitModalOpen) return;

      this._pausedBeforeExitModal = this.paused;
      this._pauseOverlayWasOpen = !this.el.pauseOverlay.classList.contains('hidden');
      this.paused = true;
      this.exitModalOpen = true;
      this.el.pauseOverlay.classList.add('hidden');

      const r = this.calculateExitReward();
      if (this.el.exitConfirmTitle) {
        this.el.exitConfirmTitle.textContent = r.isEndless
          ? '♾️ 무한 방어 성적 정산'
          : '🏠 대기실로 나가시겠어요?';
      }
      if (this.el.exitConfirmDesc) {
        this.el.exitConfirmDesc.textContent = r.isEndless
          ? '지금까지 무한 웨이브에서 합산한 성적을 브루코인으로 정산해 드려요!'
          : '지금까지 합산한 방어 성적을 브루코인으로 정산하고 대기실로 돌아갈까요?';
      }
      if (this.el.exitStatWave) {
        this.el.exitStatWave.textContent = r.isEndless
          ? `W${r.completedWaves} (+${r.extraWaves})`
          : `W${r.completedWaves} / ${r.maxW}`;
      }
      if (this.el.exitStatCombat) {
        this.el.exitStatCombat.textContent = `${this.formatKoreanDuration(r.combatSec)} · ${r.kills}처치`;
      }
      if (this.el.exitStatReward) {
        this.el.exitStatReward.textContent = `+${r.total} 💰`;
      }
      if (this.el.exitBreakdown) {
        if (r.total > 0) {
          this.el.exitBreakdown.textContent = r.isEndless
            ? `추가 웨이브 +${r.waveCoins} · 처치 +${r.killCoins} · 전투시간 +${r.timeCoins} (기본 클리어 보상 별도 지급 완료)`
            : `돌파 웨이브 +${r.waveCoins} · 처치 +${r.killCoins} · 전투시간 +${r.timeCoins}`;
        } else {
          this.el.exitBreakdown.textContent = r.isEndless
            ? '아직 완료된 추가 무한 웨이브가 없어 추가 정산 브루코인이 없습니다.'
            : '아직 완료된 웨이브가 없어 정산 브루코인이 없습니다.';
        }
      }
      if (this.el.btnExitConfirm) {
        this.el.btnExitConfirm.textContent = r.total > 0
          ? `✅ 확인 (+${r.total} 💰 받고 나가기)`
          : '✅ 확인 (대기실로 나가기)';
      }

      if (this.el.exitRewardNotice) {
        const achSt = this.getAchievementState();
        const cnt = achSt ? (achSt.claimableCount || 0) : 0;
        if (cnt > 0) {
          this.el.exitRewardNotice.textContent = `🎁 달성한 업적/수확 보상이 ${cnt}개 있습니다! 대기실 [🏅 업적] 탭에서 수령하세요.`;
          this.el.exitRewardNotice.classList.remove('hidden');
        } else {
          this.el.exitRewardNotice.textContent = '';
          this.el.exitRewardNotice.classList.add('hidden');
        }
      }

      if (this.el.exitResearchReport) {
        const showExitReport = !r.isEndless && this.wave >= 1 && this.wave < this.getMaxWaves();
        this.renderResearchReport(this.el.exitResearchReport, this.el.exitResearchLines, {
          show: showExitReport,
          isExit: true,
        });
      }

      if (this.el.exitConfirmOverlay) {
        this.el.exitConfirmOverlay.classList.remove('hidden');
      }
    }

    cancelExitConfirm() {
      if (!this.exitModalOpen) return;
      this.exitModalOpen = false;
      if (this.el.exitConfirmOverlay) {
        this.el.exitConfirmOverlay.classList.add('hidden');
      }
      this.paused = Boolean(this._pausedBeforeExitModal);
      if (this._pauseOverlayWasOpen) {
        this.el.pauseOverlay.classList.remove('hidden');
      }
    }

    confirmExitToLobby() {
      if (this.exitRewardSettled) {
        this.enterLobby();
        return;
      }
      const r = this.calculateExitReward();
      this.exitRewardSettled = true;
      this.exitModalOpen = false;

      const mapId = this.selectedMapId;
      const diffId = this.selectedDifficultyId;
      const submitWave = r.isEndless ? r.extraWaves : r.completedWaves;
      const wallTimeSec = r.isEndless
        ? (this.endlessStartedWallMs ? (Date.now() - this.endlessStartedWallMs) / 1000 : null)
        : (this.runStartedWallMs ? (Date.now() - this.runStartedWallMs) / 1000 : null);

      let acCheck = { ok: true };
      if (submitWave >= 1 && CloudClient) {
        acCheck = CloudClient.validateBattleResult({
          diffId,
          wave: submitWave,
          kills: r.kills,
          stars: 0,
          isVictory: false,
          playTimeSec: r.combatSec,
          wallTimeSec,
          brewCoinsReward: r.total,
        });
      }

      if (!acCheck.ok) {
        this.enterLobby();
        this.showLobbyToast('⚠️ 비정상적인 전투 수치가 감지되어 브루코인 정산 및 랭킹 등록이 무효 처리되었습니다.');
        return;
      }

      if (!this.records[mapId]) this.records[mapId] = {};
      const prevRec = this.records[mapId][diffId] || {
        stars: 0,
        bestWave: 0,
        bestTime: null,
        bestKills: 0,
        noLeak: false,
      };
      if (r.completedWaves > (prevRec.bestWave || 0)) {
        this.records[mapId][diffId] = {
          ...prevRec,
          bestWave: r.completedWaves,
        };
      }

      if (!this.runCountedGame && (this.wave >= 1 || this.totalKills >= 1)) {
        this.runCountedGame = true;
        this.stats.gamesPlayed = (this.stats.gamesPlayed || 0) + 1;
      }
      if (r.total > 0) {
        this.lobbyCoins += r.total;
      }
      this.saveProfile();
      const postExitAch = this.getAchievementState();
      const postExitClaimable = postExitAch ? (postExitAch.claimableCount || 0) : 0;
      if (submitWave >= 1) {
        this.submitCloudBattleScore({
          mapId,
          diffId,
          wave: submitWave,
          kills: r.kills,
          stars: 0,
          isVictory: false,
          isEndless: r.isEndless,
          playTimeSec: r.combatSec,
          wallTimeSec,
          brewCoinsReward: r.total,
        });
      }
      this.enterLobby();

      if (r.total > 0) {
        this.sound.upgrade();
        const rewardHint = postExitClaimable > 0 ? ` · 🎁 업적/수확 보상 ${postExitClaimable}개 대기 중!` : '';
        this.showLobbyToast(`💰 성적 정산 완료! +${r.total} 브루코인 획득!${rewardHint}`);
      } else if (postExitClaimable > 0) {
        this.showLobbyToast(`🎁 달성한 업적/수확 보상이 ${postExitClaimable}개 있습니다! [🏅 업적] 탭에서 수령하세요!`);
      }
    }

    hasNextWave() {
      return this.endlessMode || this.wave < this.getMaxWaves();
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
      const allPaths = this.paths && this.paths.length > 0 ? this.paths : [this.pathPoints];
      for (const pts of allPaths) {
        for (let i = 0; i < pts.length - 1; i++) {
          const p1 = pts[i];
          const p2 = pts[i + 1];
          if (pointToSegmentDist(px, py, p1.x, p1.y, p2.x, p2.y) < clearance) {
            return true;
          }
        }
      }
      return false;
    }

    // 인게임 하단 5슬롯 배치 바: 로비에서 선택한 덱(loadout)만 표시!
    buildShopUI() {
      this.el.towerShop.innerHTML = '';
      this.shopButtons = {};
      this.shopCountEls = {};

      for (let i = 0; i < CONST.MAX_LOADOUT; i++) {
        const id = this.loadout[i];
        if (!id || !TOWERS[id]) {
          const empty = document.createElement('div');
          empty.className = 'bottom-slot-empty';
          empty.textContent = `슬롯 ${i + 1} 비어 있음`;
          this.el.towerShop.appendChild(empty);
          continue;
        }
        const def = TOWERS[id];
        const btn = document.createElement('button');
        btn.className = 'shop-item';
        btn.dataset.tower = id;
        const effCost = this.getEffectiveTowerCost(id);
        const isFirstDisc = effCost < def.cost;
        const shortDockName = def.name.replace(/^진안\s+/, '');
        btn.title = `${def.name} (🪙${effCost})`;
        btn.innerHTML = `
          <div class="shop-avatar" style="background:${def.bgColor}">
            <span class="shop-hotkey">${i + 1}</span>
            ${renderTowerIcon(id, 'tower-svg-dock', `<span>${def.emoji}</span>`)}
          </div>
          <div class="shop-info">
            <div class="shop-top">
              <span class="shop-name">${shortDockName}</span>
              <span class="shop-badges">
                <span class="shop-count">0/${def.maxCount}</span>
                <span class="shop-cost">${isFirstDisc ? `🏷️${effCost}` : `🪙${effCost}`}</span>
              </span>
            </div>
            <div class="shop-desc">${def.shortDesc}</div>
          </div>
        `;
        btn.setAttribute('draggable', 'false');
        btn.addEventListener('dragstart', (e) => e.preventDefault());
        btn.addEventListener('pointerdown', (e) => this.startTowerDrag(id, e));
        btn.addEventListener('click', (e) => {
          // 키보드(Space/Enter) 접근성 활성화 시에만 기존 토글 배치 허용; 마우스/터치는 드래그&드롭 사용
          if (e.detail === 0) {
            this.togglePlaceMode(id);
          } else {
            e.preventDefault();
          }
        });
        this.el.towerShop.appendChild(btn);
        this.shopButtons[id] = btn;
        this.shopCountEls[id] = btn.querySelector('.shop-count');
      }
    }

    renderEncyclopedia() {
      const tab = this.activeBookTab;
      if (this.el.bookTabSpecialties) {
        this.el.bookTabSpecialties.textContent = `🎁 진안 특산물 (${ENCYCLOPEDIA.specialties.length})`;
      }
      if (this.el.bookTabLandmarks) {
        this.el.bookTabLandmarks.textContent = `🗺️ 진안 관광지 (${ENCYCLOPEDIA.landmarks.length})`;
      }
      const isBookComplete =
        MAP_ORDER.every((m) => this.clearedMaps.has(m)) &&
        this.unlockedTowers.size >= TOWER_ORDER.length;
      if (this.el.bookCompleteBadge) {
        this.el.bookCompleteBadge.classList.toggle('hidden', !isBookComplete);
      }
      if (this.el.bookSub) {
        this.el.bookSub.textContent = isBookComplete
          ? `🏆 진안 특산물 ${ENCYCLOPEDIA.specialties.length}종 · 관광지 ${ENCYCLOPEDIA.landmarks.length}곳 도감 완성!`
          : `도감 진행도: 타워 ${this.unlockedTowers.size}/${TOWER_ORDER.length}종 · 관광지 스탬프 ${this.clearedMaps.size}/${MAP_ORDER.length}곳`;
      }
      this.el.bookContent.innerHTML = '';

      if (tab === 'specialties') {
        for (const item of ENCYCLOPEDIA.specialties) {
          const card = document.createElement('div');
          card.className = 'book-item';
          const specTowerId = TowerIcons ? TowerIcons.resolveSpecialtyId(item.name) : null;
          const iconMarkup = specTowerId
            ? renderTowerIcon(specTowerId, 'tower-svg-book', item.emoji)
            : item.emoji;
          card.innerHTML = `
            <div class="book-item-top">
              <div class="book-item-emoji">${iconMarkup}</div>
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

    // ==================== 수호 전술 교범 (언제든 여는 4탭 도움말 모달) ====================
    toggleHelp(open, tabOverride = null) {
      const next = typeof open === 'boolean' ? open : !this.helpOpen;
      if (tabOverride && ['controls', 'matchups', 'commanders', 'modes'].includes(tabOverride)) {
        this.activeHelpTab = tabOverride;
      }
      if (next === this.helpOpen) {
        if (next) this.renderHelpModal();
        return;
      }

      const inLiveBattle = !this.inLobby && this.started && !this.gameOver;
      if (next) {
        this.helpOpen = true;
        if (inLiveBattle) {
          this._pausedBeforeHelp = Boolean(this.paused);
          this._pauseOverlayWasOpenBeforeHelp = Boolean(
            this.el.pauseOverlay && !this.el.pauseOverlay.classList.contains('hidden')
          );
          this.paused = true;
          if (this.dragState && this.dragState.active) {
            this.cancelTowerDrag(false);
          }
        } else {
          this._pausedBeforeHelp = false;
          this._pauseOverlayWasOpenBeforeHelp = false;
        }
        if (this.el.helpPauseNote) {
          this.el.helpPauseNote.classList.toggle('hidden', !inLiveBattle);
        }
        if (this.el.helpOverlay) {
          this.el.helpOverlay.classList.remove('hidden');
        }
        this.renderHelpModal();
      } else {
        this.helpOpen = false;
        if (this.el.helpOverlay) {
          this.el.helpOverlay.classList.add('hidden');
        }
        if (inLiveBattle) {
          this.paused = Boolean(this._pausedBeforeHelp);
          if (this.el.pauseOverlay) {
            this.el.pauseOverlay.classList.toggle('hidden', !this._pauseOverlayWasOpenBeforeHelp);
          }
          if (this.el.btnPause) {
            this.el.btnPause.classList.toggle('active', this.paused);
          }
          if (!this.paused) {
            this.lastFrameTime = performance.now();
          }
        }
      }
    }

    setHelpTab(tabId) {
      if (!['controls', 'matchups', 'commanders', 'modes'].includes(tabId)) return;
      this.activeHelpTab = tabId;
      this.renderHelpModal();
    }

    replayBasicTutorialFromHelp() {
      try {
        localStorage.removeItem(TUTORIAL_DONE_KEY);
      } catch (_) {}

      const inLiveBattle = !this.inLobby && this.started && !this.gameOver;
      if (inLiveBattle) {
        this._pausedBeforeHelp = false;
        this._pauseOverlayWasOpenBeforeHelp = false;
        this.toggleHelp(false);
        this.paused = false;
        if (this.el.pauseOverlay) this.el.pauseOverlay.classList.add('hidden');
        if (this.el.btnPause) this.el.btnPause.classList.remove('active');
        this.lastFrameTime = performance.now();
        this.tutorialStep = 1;
        this.renderTutorialGuide();
        this.showToast('🔄 3단계 기초 튜토리얼을 다시 시작했어요!');
      } else {
        this.toggleHelp(false);
        this.showLobbyToast('🔄 기초 튜토리얼이 초기화되었어요! 다음 출격 시 3단계 가이드가 바로 표시됩니다.');
      }
    }

    renderHelpModal() {
      if (!this.el || !this.el.helpContent) return;
      document.querySelectorAll('.help-tab').forEach((btn) => {
        const isAct = btn.dataset.htab === this.activeHelpTab;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-selected', String(isAct));
      });

      const tab = this.activeHelpTab || 'controls';
      if (tab === 'controls') {
        this.el.helpContent.innerHTML = `
          <div class="help-section-grid">
            <div class="help-card">
              <h3>✋ 타워 배치 & 업그레이드</h3>
              <ul class="help-list">
                <li><strong>드래그 & 드롭 배치:</strong> 하단 출격 덱에서 타워 카드를 누른 채 <strong>초록 잔디·고지대</strong> 위로 끌어 놓으세요. (고지대는 사거리 +10% · 대공 유리!)</li>
                <li><strong>클릭·탭 상세창:</strong> 배치된 타워를 누르면 사거리·취약 상성을 확인하고 <strong>최대 Lv.6 강화</strong>, <strong>Lv.6 분기 진화</strong>, <strong>판매</strong>가 가능합니다.</li>
                <li><strong>타겟팅 변경:</strong> 상세창 상단의 <code>선두 / 후미 / 최강 / 최약 / 근접</code> 버튼으로 보스 집중 사격이나 선두 차단을 전환하세요.</li>
              </ul>
            </div>
            <div class="help-card">
              <h3>📱 모바일 조작 & ⌨️ PC 단축키</h3>
              <div class="help-mobile-tip">📱 <strong>모바일:</strong> 상단 <code>🔍 확대 슬라이드 / 🗺️ 전체 보기</code>로 맵을 좌우로 밀어 정밀 배치할 수 있어요.</div>
              <div class="help-hotkey-grid">
                <div><code>1~5</code> 타워 선택</div>
                <div><code>WASD / ↑↓←→</code> 지휘관 이동</div>
                <div><code>Space</code> 지휘관 궁극기</div>
                <div><code>B</code> 마이산 돌탑</div>
                <div><code>Enter</code> 웨이브 시작</div>
                <div><code>K</code> 웨이브 스킵(+🪙)</div>
                <div><code>U</code> 선택 타워 강화</div>
                <div><code>P</code> 일시정지</div>
                <div><code>M</code> 배경음악 토글</div>
                <div><code>H / F1</code> 전술 도움말</div>
              </div>
              <div class="help-mobile-tip" style="margin-top:6px;">⏩ <strong>2x 배속</strong> · 🔄 <strong>자동 스킵</strong> 버튼으로 쾌적하게 진행하세요!</div>
            </div>
          </div>
          <div class="help-tutorial-bar">
            <div>
              <strong>🐣 첫 판 조작이 헷갈리신가요?</strong>
              <span>타워 끌기 → 잔디 배치 → 웨이브 시작 3단계 안내를 언제든 다시 띄울 수 있어요.</span>
            </div>
            <button type="button" id="btn-help-replay-tutorial" class="action-btn primary-btn">
              🔄 기초 튜토리얼 다시 보기
            </button>
          </div>
        `;
        const replayBtn = this.el.helpContent.querySelector('#btn-help-replay-tutorial');
        if (replayBtn) {
          replayBtn.addEventListener('click', () => this.replayBasicTutorialFromHelp());
        }
        return;
      }

      if (tab === 'matchups') {
        const activeSeason = this.getActiveSeason();
        const seasonBannerHtml = activeSeason
          ? `<div class="help-season-live">🎉 <strong>현재 시즌 진행 중: ${this.escapeHtml(activeSeason.name)}</strong> — <code>${this.escapeHtml(activeSeason.themeTag)}</code> 태그 타워 공격력·공속 <strong>+${Math.round((activeSeason.buffPct || 0) * 100)}%</strong> 적용 중!</div>`
          : `<div class="help-season-live idle">🗓️ 진안 지역 축제 시즌이 열리면 해당 테마 태그(예: 농산) 타워의 공격력·공속이 자동 강화됩니다!</div>`;

        this.el.helpContent.innerHTML = `
          <div class="help-matchup-grid">
            <div class="help-matchup-card fam-A">
              <div class="hm-head"><span class="card-family-badge fam-A">A 연사·단일</span><strong>초반 방어 · 보스 폭딜</strong></div>
              <p>배치 비용이 저렴하고 연사력·단일 화력이 뛰어납니다.</p>
              <div class="hm-tags"><span>✅ 강함: 일반 · 고속 · 보스</span><span>⚠️ 주의: 강철(중장갑) 저항</span></div>
            </div>
            <div class="help-matchup-card fam-B">
              <div class="hm-head"><span class="card-family-badge fam-B">B 광역·둔화</span><strong>물량 정리 · 발묶기</strong></div>
              <p>넓은 폭발 범위와 이동속도 둔화·기절로 적의 행렬을 묶습니다.</p>
              <div class="hm-tags"><span>✅ 강함: 군집 물량 · 3분열 바위</span><span>⚠️ 주의: 단일 보스 화력 보완</span></div>
            </div>
            <div class="help-matchup-card fam-C">
              <div class="hm-head"><span class="card-family-badge fam-C">C 관통·대장갑</span><strong>강철·방어력 완전 돌파</strong></div>
              <p>일반 공격이 튕기는 강철 적과 높은 방어력·보스를 뚫어냅니다.</p>
              <div class="hm-tags"><span>✅ 강함: ⚙️강철 · 🛡️중장갑 · 👑보스</span><span>⚠️ 주의: 초반 비용 관리</span></div>
            </div>
            <div class="help-matchup-card fam-D">
              <div class="hm-head"><span class="card-family-badge fam-D">D 대공·은신</span><strong>공중 요격 · 은신 감지</strong></div>
              <p>지상 타워가 못 치는 풍선 비행 적과 투명한 은신 적을 저격합니다.</p>
              <div class="hm-tags"><span>✅ 강함: 🎈비행 · 👻은신 · 장거리 저격</span><span>💡 팁: 고지대 배치 시 효율 극대화</span></div>
            </div>
            <div class="help-matchup-card fam-E">
              <div class="hm-head"><span class="card-family-badge fam-E">E 서포트·특수</span><strong>공속·할인 오라 · 경제</strong></div>
              <p>주변 타워 공속/사거리 증가, 업글 할인, 은신 해제, 웨이브 골드 생산을 담당합니다.</p>
              <div class="hm-tags"><span>✅ 강함: 중후반 화력 증폭 · 노말/헬 필수</span><span>💡 팁: 동일 오라는 최고 수치 1개 적용</span></div>
            </div>
          </div>
          <div class="help-card help-synergy-card">
            <h3>🏷️ 특산물 태그 시너지 & 시즌 축제 버프</h3>
            <p>모든 타워는 <strong>농산 · 축산 · 임산 · 명소 · 전통 · 자연</strong> 태그를 가지며, 동일 태그 3종 이상 편성으로 전술 업적과 시즌 보너스를 노릴 수 있어요. 대기실 <strong>[🧩 추천 덱 자동 편성]</strong>을 쓰면 보유 타워만으로 최적 상성 덱이 바로 완성됩니다.</p>
            ${seasonBannerHtml}
          </div>
        `;
        return;
      }

      if (tab === 'commanders') {
        const cmdCardsHtml = (COMMANDER_ORDER || [])
          .map((cmdId) => {
            const c = COMMANDERS && COMMANDERS[cmdId];
            if (!c) return '';
            const limitTag = c.ultimate && c.ultimate.maxUses ? ` · 판당 ${c.ultimate.maxUses}회` : '';
            return `
              <div class="help-cmd-card">
                <div class="help-cmd-head">
                  <span class="help-cmd-emoji" style="background:${c.bgColor}">${c.emoji}</span>
                  <div>
                    <strong>${this.escapeHtml(c.name)}</strong>
                    <span class="cmd-role-tag" style="background:${c.themeColor}">${this.escapeHtml(c.role)}</span>
                  </div>
                </div>
                <div class="help-cmd-line">✨ <strong>지휘 오라:</strong> ${this.escapeHtml(c.passive ? c.passive.desc : '')}</div>
                <div class="help-cmd-line ult">${c.ultimate.icon} <strong>[${this.escapeHtml(c.ultimate.name)}]</strong> (쿨 ${c.ultimate.cooldown}초${limitTag}): ${this.escapeHtml(c.ultimate.desc)}</div>
              </div>
            `;
          })
          .join('');

        this.el.helpContent.innerHTML = `
          <div class="help-card" style="margin-bottom:10px;">
            <h3>🏃 지휘관 직접 이동 & 근접 오라 팁</h3>
            <p>전장에서 빈 땅을 클릭(또는 <code>WASD</code>/방향키)하면 지휘관이 직접 이동합니다! 지휘관 반경 안의 아군 타워는 <strong>고유 패시브 오라</strong>를 받고, 보스 포효로 인한 <strong>기절 시간도 50% 단축</strong>돼요.</p>
          </div>
          <div class="help-cmd-grid">${cmdCardsHtml}</div>
          <div class="help-section-grid" style="margin-top:10px;">
            <div class="help-card">
              <h3>📣 지휘관 궁극기 (Space)</h3>
              <p>출격 지휘관마다 고유 궁극기가 발동됩니다. (예: <strong>힙망이 [고원 함성]</strong>은 맵 전체 5초 기절·보스 2.5초 기절 + 아군 스턴 즉시 해제!)</p>
              <div class="help-timing-pill">⏱️ 추천 타이밍: 보스 포효 직후 아군 타워가 기절했거나 물량이 기지 앞까지 밀고 올 때!</div>
            </div>
            <div class="help-card">
              <h3>🪨 마이산 돌탑 수호 (B)</h3>
              <p>기지 생명력 <strong>+2 회복</strong>(체력이 가득이면 <strong>+35🪙 보너스</strong>) + 모든 적의 <strong>광폭 가속 해제 & 4.5초 강력 둔화</strong>를 겁니다.</p>
              <div class="help-timing-pill">⏱️ 추천 타이밍: 보스가 광폭 가속을 켰을 때나 빠른 적이 결승선에 근접했을 때!</div>
            </div>
          </div>
        `;
        return;
      }

      // tab === 'modes'
      this.el.helpContent.innerHTML = `
        <div class="help-section-grid">
          <div class="help-card">
            <h3>⚔️ 게임 모드 안내</h3>
            <ul class="help-list">
              <li><strong>정규 방어 (이지 20W · 노말 30W · 헬 40W):</strong> 맵별 ★3(무누수) 기록과 진안 대항전 랭킹 점수가 반영되는 메인 모드입니다.</li>
              <li><strong>⚡ 번개 수호 (10W):</strong> 체력 10으로 빠르게 한 판 즐기는 단축 모드! 브루코인 보상 50%, 전용 별점 저장(시즌 랭킹 미반영).</li>
              <li><strong>♾️ 무한 모드:</strong> 정규 난이도 클리어 후 이어서 도전! 추가 돌파 웨이브·처치만큼 브루코인과 최고 기록이 쌓입니다.</li>
              <li><strong>📅 일일 도전 (1일 1회):</strong> 매일 바뀌는 고정 맵·덱·변수로 겨루며 첫 클리어 💰+150, ★3 달성 시 💰+300 보너스!</li>
            </ul>
          </div>
          <div class="help-card">
            <h3>💰 브루코인 정산 & 성장 루프</h3>
            <ul class="help-list">
              <li><strong>중도 퇴장도 안전 정산:</strong> 승리·패배뿐 아니라 전투 중 <strong>[🏠 대기실(정산)]</strong>으로 나가도 돌파 웨이브·처치 수·전투 시간만큼 브루코인을 돌려받아요.</li>
              <li><strong>🏅 업적 3중 보상:</strong> 매 판 처치·웨이브·강화·스킬 사용이 <strong>무한 수확 게이지</strong>에 누적되어 초과분 이월로 끊임없이 코인을 수확합니다.</li>
              <li><strong>🔬 수호 연구소 (총 45Lv):</strong> 3계열 9종 연구를 최대 Lv.5까지 강화하고, Lv.5 해금 <strong>마스터 특성 2슬롯</strong>을 자유롭게 교체 장착하세요.</li>
            </ul>
          </div>
        </div>
        <div class="help-card help-ranking-guide">
          <h3>🏆 진안군 11개 읍·면 · 31개 학교 대항전 점수 기준</h3>
          <p><strong>정예 대표선수 합산제</strong>로 운영됩니다! <strong>학교 대표전은 상위 3명(Top 3)</strong>, <strong>읍·면 대항전은 상위 5명(Top 5)</strong>의 최고 단일 점수를 합산하므로 <strong>초보자가 많이 참여해도 평균이 깎이는 패널티가 전혀 없으며</strong>, 1~2명 소규모 학교도 즉시 순위에 등재됩니다. (역대 최고 기록 & 매주 월요일 00시 KST 주간 시즌 운영)</p>
        </div>
      `;
    }

    bindEvents() {
      if (this.el.btnBlitzToggle) {
        this.el.btnBlitzToggle.addEventListener('click', () => this.toggleBlitzMode());
      }
      this.el.btnDeploy.addEventListener('click', () => this.deployToBattle());
      this.el.btnLobbyBook.addEventListener('click', () => this.toggleBook(true));
      if (this.el.btnLobbyHelp) {
        this.el.btnLobbyHelp.addEventListener('click', () => this.toggleHelp(true));
      }
      if (this.el.btnHudHelp) {
        this.el.btnHudHelp.addEventListener('click', () => this.toggleHelp(true));
      }
      if (this.el.btnPauseHelp) {
        this.el.btnPauseHelp.addEventListener('click', () => this.toggleHelp(true));
      }
      if (this.el.btnCloseHelp) {
        this.el.btnCloseHelp.addEventListener('click', () => this.toggleHelp(false));
      }
      if (this.el.helpOverlay) {
        this.el.helpOverlay.addEventListener('click', (e) => {
          if (e.target === this.el.helpOverlay) this.toggleHelp(false);
        });
      }
      document.querySelectorAll('.help-tab').forEach((btn) => {
        btn.addEventListener('click', () => this.setHelpTab(btn.dataset.htab));
      });
      if (this.el.btnSmartDeckToggle) {
        this.el.btnSmartDeckToggle.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleSmartDeckPicker();
        });
      }
      if (this.el.smartDeckPicker) {
        this.el.smartDeckPicker.querySelectorAll('.smart-deck-opt').forEach((btn) => {
          btn.addEventListener('click', () => this.applySmartDeck(btn.dataset.preset || 'balanced'));
        });
      }
      document.addEventListener('pointerdown', (e) => {
        if (!this.smartDeckPickerOpen || !this.el.smartDeckPicker) return;
        const t = e.target;
        if (this.el.smartDeckPicker.contains(t)) return;
        if (this.el.btnSmartDeckToggle && this.el.btnSmartDeckToggle.contains(t)) return;
        this.toggleSmartDeckPicker(false);
      });
      if (this.el.btnAuthOpen) {
        this.el.btnAuthOpen.addEventListener('click', () => this.toggleAuthModal(true));
      }
      if (this.el.btnCloseAuth) {
        this.el.btnCloseAuth.addEventListener('click', () => this.toggleAuthModal(false));
      }
      if (this.el.authTabLogin) {
        this.el.authTabLogin.addEventListener('click', () => this.setAuthMode('login'));
      }
      if (this.el.authTabSignup) {
        this.el.authTabSignup.addEventListener('click', () => this.setAuthMode('signup'));
      }
      if (this.el.authTabReset) {
        this.el.authTabReset.addEventListener('click', () => this.setAuthMode('reset'));
      }
      if (this.el.btnGotoReset) {
        this.el.btnGotoReset.addEventListener('click', () => this.setAuthMode('reset'));
      }
      if (this.el.authSchool && this.el.authCustomSchoolWrap) {
        this.el.authSchool.addEventListener('change', () => {
          this.el.authCustomSchoolWrap.classList.toggle('hidden', this.el.authSchool.value !== 'outside');
        });
      }
      if (this.el.profSchool && this.el.profCustomSchoolWrap) {
        this.el.profSchool.addEventListener('change', () => {
          this.el.profCustomSchoolWrap.classList.toggle('hidden', this.el.profSchool.value !== 'outside');
        });
      }
      if (this.el.authForm) {
        this.el.authForm.addEventListener('submit', (e) => this.handleAuthSubmit(e));
      }
      if (this.el.authResetForm) {
        this.el.authResetForm.addEventListener('submit', (e) => this.handlePasswordReset(e));
      }
      if (this.el.btnProfPinSave) {
        this.el.btnProfPinSave.addEventListener('click', () => this.handleSaveRecoveryPin());
      }
      if (this.el.authProfileForm) {
        this.el.authProfileForm.addEventListener('submit', (e) => this.handleProfileSave(e));
      }
      if (this.el.btnCloudSyncNow) {
        this.el.btnCloudSyncNow.addEventListener('click', () => this.handleManualCloudSync());
      }
      if (this.el.btnAuthLogout) {
        this.el.btnAuthLogout.addEventListener('click', () => this.handleLogout());
      }
      if (this.el.btnTitleEnter) {
        this.el.btnTitleEnter.addEventListener('click', () => this.enterLobbyFromTitle());
      }
      if (this.el.btnTitleGuest) {
        this.el.btnTitleGuest.addEventListener('click', () => {
          this.enterLobbyFromTitle();
          this.showLobbyToast('🎮 게스트로 입장했어요! 언제든 상단 [☁️ 로그인]으로 계정을 연동할 수 있어요.');
        });
      }
      if (this.el.btnTitleSwitch) {
        this.el.btnTitleSwitch.addEventListener('click', async () => {
          this.sound.ensureContext();
          if (this.cloud) await this.cloud.signOut();
          this.renderLobby();
          this.renderTitleScreen();
          this.showAuthFeedback(this.el.authFeedback, '🔑 다른 아이디로 로그인하거나 간편 가입해 주세요.', true);
        });
      }
      if (this.el.btnLobbyTitle) {
        this.el.btnLobbyTitle.addEventListener('click', () => this.showTitleScreen());
      }
      if (this.el.summaryMasterPerks) {
        this.el.summaryMasterPerks.addEventListener('click', () => {
          this.activeLobbyTab = 'research';
          this.renderLobby();
        });
      }
      if (this.el.btnDailyStart) {
        this.el.btnDailyStart.addEventListener('click', () => this.startDailyChallenge());
      }

      document.querySelectorAll('.lobby-subtab').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.lobby-subtab').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.activeLobbyTab = btn.dataset.ltab;
          this.renderLobby();
        });
      });

      if (this.el.lobbyFamilyFilters) {
        this.el.lobbyFamilyFilters.querySelectorAll('.family-chip').forEach((chip) => {
          chip.addEventListener('click', () => {
            this.activeFamily = chip.dataset.family || 'all';
            this.renderLobby();
          });
        });
      }

      if (this.el.mapCornerBadge) {
        this.el.mapCornerBadge.addEventListener('click', () => this.requestExitToLobby());
      }
      if (this.el.btnMenu) {
        this.el.btnMenu.addEventListener('click', () => this.requestExitToLobby());
      }
      if (this.el.btnLobbyPause) {
        this.el.btnLobbyPause.addEventListener('click', () => this.requestExitToLobby());
      }
      this.el.btnToLobby.addEventListener('click', () => this.enterLobby());
      if (this.el.btnExitConfirm) {
        this.el.btnExitConfirm.addEventListener('click', () => this.confirmExitToLobby());
      }
      if (this.el.btnExitCancel) {
        this.el.btnExitCancel.addEventListener('click', () => this.cancelExitConfirm());
      }
      if (this.el.btnTutorialSkip) {
        this.el.btnTutorialSkip.addEventListener('click', () => this.completeTutorial(true));
      }
      if (this.el.btnCancelPlace) {
        this.el.btnCancelPlace.addEventListener('click', () => this.cancelTowerDrag(true));
      }
      if (this.el.btnObstacleClear) {
        this.el.btnObstacleClear.addEventListener('click', () => this.clearObstacle());
      }
      if (this.el.btnObstacleClose) {
        this.el.btnObstacleClose.addEventListener('click', () => this.closeObstaclePopover());
      }
      if (this.el.btnRetryRecommended) {
        this.el.btnRetryRecommended.addEventListener('click', () => this.retryWithRecommendedDeck());
      }
      if (this.el.btnGotoResearchResult) {
        this.el.btnGotoResearchResult.addEventListener('click', () => this.goToLobbyResearch({ fromExit: false, tab: 'research' }));
      }
      if (this.el.btnGotoResearchExit) {
        this.el.btnGotoResearchExit.addEventListener('click', () => this.goToLobbyResearch({ fromExit: true, tab: 'research' }));
      }
      if (this.el.btnShareResult) {
        this.el.btnShareResult.addEventListener('click', () => this.shareRecord('result'));
      }
      if (this.el.btnSaveCardResult) {
        this.el.btnSaveCardResult.addEventListener('click', () => this.saveShareCardImage('result'));
      }
      if (this.el.btnShareExit) {
        this.el.btnShareExit.addEventListener('click', () => this.shareRecord('exit'));
      }
      if (this.el.btnSaveCardExit) {
        this.el.btnSaveCardExit.addEventListener('click', () => this.saveShareCardImage('exit'));
      }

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
        this.syncBgmTrack();
      });

      if (this.el.btnSound) {
        this.el.btnSound.addEventListener('click', () => {
          this.setSfxEnabled(!this.soundOn);
        });
      }

      if (this.el.btnAudioSettings) {
        this.el.btnAudioSettings.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleAudioSettingsPopover();
        });
      }
      if (this.el.btnAudioPopClose) {
        this.el.btnAudioPopClose.addEventListener('click', () => {
          this.toggleAudioSettingsPopover(false);
        });
      }
      if (this.el.btnSfxToggle) {
        this.el.btnSfxToggle.addEventListener('click', () => {
          this.setSfxEnabled(!this.soundOn);
        });
      }
      if (this.el.sfxVolumeSlider) {
        this.el.sfxVolumeSlider.addEventListener('input', () => {
          this.setSfxVolume(Number(this.el.sfxVolumeSlider.value));
        });
        this.el.sfxVolumeSlider.addEventListener('change', () => {
          if (this.soundOn && this.soundVolume > 0 && this.sound) {
            this.sound.coin();
          }
        });
      }
      document.addEventListener('pointerdown', (e) => {
        if (!this.el.audioSettingsPopover || this.el.audioSettingsPopover.classList.contains('hidden')) return;
        const t = e.target;
        if (this.el.audioSettingsPopover.contains(t)) return;
        if (this.el.btnAudioSettings && this.el.btnAudioSettings.contains(t)) return;
        this.toggleAudioSettingsPopover(false);
      });
      this.syncSfxUI();

      [this.el.btnBgmLobby, this.el.btnBgmHud, this.el.btnBgmPause].forEach((btn) => {
        if (btn) btn.addEventListener('click', () => this.toggleBgm());
      });
      this.syncBgmUI();

      this.el.btnRetry.addEventListener('click', () => {
        this.resetState(this.selectedMapId);
        this.started = true;
        this.el.resultOverlay.classList.add('hidden');
        this.updateHUD();
        this.updateInspector();
        this.updateWavePreview();
        this.syncBgmTrack();
      });

      this.el.btnEndless.addEventListener('click', () => {
        if (this.isBlitzRun()) return;
        this.endlessMode = true;
        this.endlessStartKills = this.totalKills;
        this.endlessCombatSec = 0;
        this.endlessStartedWallMs = Date.now();
        this.exitRewardSettled = false;
        this.gameOver = false;
        this.syncBgmTrack();
        this.intermissionTimer = CONST.INTERMISSION_SECONDS;
        this.el.resultOverlay.classList.add('hidden');
        this.updateHUD();
        this.updateWavePreview();
        this.showToast('♾️ 진안고원 무한 모드 시작! 언제든 대기실로 나가 성적을 정산할 수 있어요!');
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
        if (this.dragState && this.dragState.active) return;
        const pt = this.getCanvasCoords(e);
        const col = Math.floor(pt.x / CONST.TILE);
        const row = Math.floor(pt.y / CONST.TILE);
        const prevCol = this.hoverTile ? this.hoverTile.col : -1;
        const prevRow = this.hoverTile ? this.hoverTile.row : -1;
        if (col >= 0 && col < CONST.COLS && row >= 0 && row < CONST.ROWS) {
          this.hoverTile = { col, row };
        } else {
          this.hoverTile = null;
        }
        if (this.placingType && ((this.hoverTile ? this.hoverTile.col : -1) !== prevCol || (this.hoverTile ? this.hoverTile.row : -1) !== prevRow)) {
          this.renderPlacementPreview();
        }
      });

      this.canvas.addEventListener('mouseleave', () => {
        if (this.dragState && this.dragState.active) return;
        this.hoverTile = null;
        if (this.placingType) this.renderPlacementPreview();
      });

      this.canvas.addEventListener('click', (e) => {
        if (this.inLobby || !this.started || this.paused || this.bookOpen || this.gameOver) return;
        if (this.dragState && this.dragState.active) return;
        if (performance.now() - (this._lastDropAt || 0) < 280) return;
        if (performance.now() - (this._lastPanAt || 0) < 220) return;
        const pt = this.getCanvasCoords(e);
        const col = Math.floor(pt.x / CONST.TILE);
        const row = Math.floor(pt.y / CONST.TILE);
        if (col < 0 || col >= CONST.COLS || row < 0 || row >= CONST.ROWS) return;
        this.handleTileClick(col, row);
      });

      this.canvas.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (this.dragState && this.dragState.active) {
          this.cancelTowerDrag(false);
          return;
        }
        this.placingType = null;
        this.selectedTower = null;
        this.closeObstaclePopover();
        this.updateShopHighlight();
        this.updateInspector();
      });

      // 타워 드래그 & 드롭 전역 포인터 리스너 (PC 마우스 + 모바일 터치 통합)
      window.addEventListener('pointermove', (e) => {
        if (!this.dragState || !this.dragState.active) return;
        if (e.pointerId !== this.dragState.pointerId) return;
        if (e.cancelable) e.preventDefault();
        this.updateTowerDrag(e.clientX, e.clientY);
      }, { passive: false });

      window.addEventListener('pointerup', (e) => {
        if (!this.dragState || !this.dragState.active) return;
        if (e.pointerId !== this.dragState.pointerId) return;
        this.finishTowerDrag(e);
      });

      window.addEventListener('pointercancel', (e) => {
        if (!this.dragState || !this.dragState.active) return;
        if (e.pointerId !== this.dragState.pointerId) return;
        this.cancelTowerDrag(false);
      });

      // 모바일 iOS/Android 브라우저에서 드래그 중 페이지 스크롤/새로고침 방지
      window.addEventListener('touchmove', (e) => {
        if (this.dragState && this.dragState.active && e.cancelable) {
          e.preventDefault();
        }
      }, { passive: false });

      window.addEventListener('blur', () => {
        if (this.keysHeld) this.keysHeld.clear();
        if (this.dragState && this.dragState.active) {
          this.cancelTowerDrag(false);
        }
      });

      window.addEventListener('resize', () => {
        this.fitCanvasToStage();
        this.checkRotateGate();
      });
      window.addEventListener('orientationchange', () => {
        setTimeout(() => {
          this.fitCanvasToStage();
          this.checkRotateGate();
        }, 120);
      });
      if (window.matchMedia) {
        const rotateMq = window.matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 540px)');
        if (typeof rotateMq.addEventListener === 'function') {
          rotateMq.addEventListener('change', () => this.checkRotateGate());
        } else if (typeof rotateMq.addListener === 'function') {
          rotateMq.addListener(() => this.checkRotateGate());
        }
      }
      if (typeof ResizeObserver !== 'undefined' && this.el) {
        this._canvasResizeObserver = new ResizeObserver(() => this.fitCanvasToStage());
        if (this.el.canvasFitWrap) this._canvasResizeObserver.observe(this.el.canvasFitWrap);
        if (this.el.canvasStage) this._canvasResizeObserver.observe(this.el.canvasStage);
      }

      if (this.el.btnMapZoom) {
        this.el.btnMapZoom.addEventListener('click', () => {
          this.portraitZoomEnabled = !this.portraitZoomEnabled;
          this.fitCanvasToStage({ recenter: true });
        });
      }

      if (this.el.canvasFitWrap) {
        this.el.canvasFitWrap.addEventListener('scroll', () => this.updateMapPanIndicator(), { passive: true });
        // 마우스 환경(좁은 창 테스트 등)에서도 좌우 드래그 슬라이드 지원 (터치는 브라우저 네이티브 pan-x 처리)
        this.el.canvasFitWrap.addEventListener('pointerdown', (e) => {
          if (!this._isMapPanningMode || e.pointerType !== 'mouse' || e.button !== 0) return;
          if (this.dragState && this.dragState.active) return;
          if (this.placingType) return;
          this._mousePanState = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startScroll: this.el.canvasFitWrap.scrollLeft,
            moved: false,
          };
        });
        window.addEventListener('pointermove', (e) => {
          const mp = this._mousePanState;
          if (!mp || e.pointerId !== mp.pointerId) return;
          const dx = e.clientX - mp.startX;
          if (!mp.moved && Math.abs(dx) >= 8) mp.moved = true;
          if (mp.moved && this.el.canvasFitWrap) {
            this.el.canvasFitWrap.scrollLeft = mp.startScroll - dx;
          }
        });
        const endMousePan = (e) => {
          const mp = this._mousePanState;
          if (!mp || e.pointerId !== mp.pointerId) return;
          if (mp.moved) this._lastPanAt = performance.now();
          this._mousePanState = null;
        };
        window.addEventListener('pointerup', endMousePan);
        window.addEventListener('pointercancel', endMousePan);
      }

      this.fitCanvasToStage({ recenter: true });

      window.addEventListener('keyup', (e) => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (this.keysHeld) this.keysHeld.delete(k);
      });

      window.addEventListener('keydown', (e) => {
        const tagName = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
        const typingInField = tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT';

        if (e.key === 'F1') {
          e.preventDefault();
          if (!this.inTitleScreen && !this.authOpen && !this.exitModalOpen) {
            this.toggleHelp();
          }
          return;
        }
        if (!typingInField && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'h') {
          if (!this.inTitleScreen && !this.authOpen && !this.exitModalOpen) {
            e.preventDefault();
            this.toggleHelp();
            return;
          }
        }
        if (e.key === 'Escape' && this.helpOpen) {
          this.toggleHelp(false);
          return;
        }
        if (e.key === 'Escape' && this.smartDeckPickerOpen) {
          this.toggleSmartDeckPicker(false);
          return;
        }
        if (e.key === 'Escape' && this.authOpen) {
          this.toggleAuthModal(false);
          return;
        }
        if (e.key === 'Escape' && this.exitModalOpen) {
          this.cancelExitConfirm();
          return;
        }
        if (e.key === 'Escape' && this.bookOpen) {
          this.toggleBook(false);
          return;
        }
        if (this.inLobby || !this.started || this.bookOpen || this.helpOpen || this.gameOver || this.exitModalOpen || this.authOpen) return;

        const moveKey = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(moveKey)) {
          if (moveKey.startsWith('Arrow')) e.preventDefault();
          this.keysHeld.add(moveKey);
          if (this.player) {
            this.player.targetX = null;
            this.player.targetY = null;
          }
          return;
        }

        if (e.key >= '1' && e.key <= '5') {
          const idx = Number(e.key) - 1;
          if (this.loadout[idx]) this.togglePlaceMode(this.loadout[idx]);
        } else if (e.key === 'Escape') {
          if (this.dragState && this.dragState.active) {
            this.cancelTowerDrag(false);
            return;
          }
          this.placingType = null;
          this.selectedTower = null;
          this.selectedByProximity = false;
          this.closeObstaclePopover();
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
        } else if (e.key.toLowerCase() === 'm') {
          this.toggleBgm();
        } else if (e.key.toLowerCase() === 'u') {
          this.upgradeSelectedTower();
        }
      });
    }

    checkRotateGate() {
      if (this.simMode) return;
      const inBattle = !this.inLobby && this.started && !this.gameOver;
      const mq = window.matchMedia
        ? window.matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 540px)')
        : null;
      const gateActive = Boolean(inBattle && mq && mq.matches);

      if (gateActive) {
        if (!this.paused) {
          this.pausedByRotate = true;
          this.paused = true;
          if (this.dragState && this.dragState.active) {
            this.cancelTowerDrag(false);
          }
        }
      } else if (this.pausedByRotate) {
        this.pausedByRotate = false;
        this.paused = false;
        this.lastFrameTime = performance.now();
      }
    }

    applyStageGrassBackdrop(tilePx) {
      if (!this.el || !this.el.canvasStage || !this.renderer || typeof this.renderer.getGrassBackdropDataURL !== 'function') {
        return;
      }
      const mapId = this.mapDef ? this.mapDef.id : this.selectedMapId;
      const url = this.renderer.getGrassBackdropDataURL(mapId);
      const patSize = Math.max(40, Math.round((tilePx || 40) * 2));
      this.el.canvasStage.classList.add('has-grass-backdrop');
      this.el.canvasStage.style.backgroundImage = `url("${url}")`;
      this.el.canvasStage.style.backgroundSize = `${patSize}px ${patSize}px`;
    }

    fitCanvasToStage({ recenter = false } = {}) {
      if (!this.canvas || !this.el || !this.el.canvasFitWrap) return;
      const wrap = this.el.canvasFitWrap;
      const availW = wrap.clientWidth;
      const availH = wrap.clientHeight;
      if (availW <= 0 || availH <= 0) return;

      const isMobilePortrait = window.innerWidth < 768 && window.innerHeight > window.innerWidth;
      const cam =
        this.renderer && typeof this.renderer.computeCameraFit === 'function'
          ? this.renderer.computeCameraFit(availW, availH, this.mapDef, {
              isMobilePortrait,
              portraitZoomEnabled: this.portraitZoomEnabled,
            })
          : {
              canZoomPan: false,
              useZoomPan: false,
              scale: Math.min(availW / CONST.WIDTH, availH / CONST.HEIGHT),
              targetW: Math.max(120, Math.floor(CONST.WIDTH * Math.min(availW / CONST.WIDTH, availH / CONST.HEIGHT))),
              targetH: Math.max(80, Math.floor(CONST.HEIGHT * Math.min(availW / CONST.WIDTH, availH / CONST.HEIGHT))),
              initialScrollLeft: 0,
            };

      const wasPanMode = this._isMapPanningMode;
      this._isMapPanningMode = cam.useZoomPan;

      if (this.el.btnMapZoom) {
        this.el.btnMapZoom.classList.toggle('hidden', !cam.canZoomPan);
        if (cam.canZoomPan) {
          this.el.btnMapZoom.textContent = cam.useZoomPan ? '🗺️ 전체 보기' : '🔍 확대 슬라이드';
          this.el.btnMapZoom.classList.toggle('is-overview', !cam.useZoomPan);
        }
      }

      wrap.classList.toggle('pan-enabled', cam.useZoomPan);
      this.canvas.style.width = `${cam.targetW}px`;
      this.canvas.style.height = `${cam.targetH}px`;

      // 캔버스 바깥 여백도 맵과 동일한 잔디 패턴·타일 스케일로 채우기
      this.applyStageGrassBackdrop((cam.targetH / CONST.ROWS) || 40);

      if (cam.useZoomPan) {
        if (recenter || !wasPanMode) {
          wrap.scrollLeft = cam.initialScrollLeft;
        }
        if (this.el.mapPanBar) this.el.mapPanBar.classList.remove('hidden');
        this.updateMapPanIndicator();
      } else {
        wrap.scrollLeft = 0;
        if (this.el.mapPanBar) this.el.mapPanBar.classList.add('hidden');
      }
    }

    updateMapPanIndicator() {
      const wrap = this.el && this.el.canvasFitWrap;
      const thumb = this.el && this.el.mapPanThumb;
      if (!wrap || !thumb || !this._isMapPanningMode) return;
      const totalW = wrap.scrollWidth;
      const viewW = wrap.clientWidth;
      const maxScroll = Math.max(0, totalW - viewW);
      if (maxScroll <= 1 || totalW <= 0) {
        thumb.style.width = '100%';
        thumb.style.left = '0%';
        return;
      }
      const thumbPct = Math.max(22, Math.min(90, (viewW / totalW) * 100));
      const ratio = Math.max(0, Math.min(1, wrap.scrollLeft / maxScroll));
      thumb.style.width = `${thumbPct.toFixed(1)}%`;
      thumb.style.left = `${(ratio * (100 - thumbPct)).toFixed(1)}%`;
    }

    // 통합 입력 좌표 변환 유틸리티: 현재 스케일링·슬라이드된 3:2 캔버스의 getBoundingClientRect() 기준 1:1 논리 좌표 변환
    clientToCanvasPoint(clientX, clientY) {
      if (!this.canvas) return { x: -1, y: -1, inside: false };
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return { x: -1, y: -1, inside: false };
      // 확대 슬라이드 모드에서는 화면에 실제로 보이는 클립 영역(.canvas-fit-wrap) 안쪽만 유효 판정
      const wrap = this.el && this.el.canvasFitWrap;
      const wrapRect = wrap ? wrap.getBoundingClientRect() : rect;
      const insideVisibleWrap =
        clientX >= wrapRect.left &&
        clientX <= wrapRect.right &&
        clientY >= wrapRect.top &&
        clientY <= wrapRect.bottom;
      const insideCanvas =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom;
      return {
        x: ((clientX - rect.left) / rect.width) * CONST.WIDTH,
        y: ((clientY - rect.top) / rect.height) * CONST.HEIGHT,
        inside: insideVisibleWrap && insideCanvas,
      };
    }

    getCanvasCoords(e) {
      const pt = this.clientToCanvasPoint(e.clientX, e.clientY);
      return { x: pt.x, y: pt.y };
    }

    getCanvasTileFromClient(clientX, clientY) {
      const pt = this.clientToCanvasPoint(clientX, clientY);
      if (!pt.inside) return null;
      const col = Math.floor(pt.x / CONST.TILE);
      const row = Math.floor(pt.y / CONST.TILE);
      if (col < 0 || col >= CONST.COLS || row < 0 || row >= CONST.ROWS) return null;
      return { col, row };
    }

    getAllActiveSpecialSpots() {
      const list = [];
      if (this.mapDef && Array.isArray(this.mapDef.specialSpots)) {
        for (const s of this.mapDef.specialSpots) list.push(s);
      }
      if (this.mapDef && Array.isArray(this.mapDef.clearableObstacles) && this.clearedObstacles) {
        for (const obs of this.mapDef.clearableObstacles) {
          if (this.clearedObstacles.has(obs.id) && obs.rewardSpot) {
            list.push(obs.rewardSpot);
          }
        }
      }
      return list;
    }

    getActiveSpecialSpot(col, row) {
      const all = this.getAllActiveSpecialSpots();
      return all.find((s) => s.col === col && s.row === row) || null;
    }

    getUnclearedObstacleAt(col, row) {
      if (!this.mapDef || !Array.isArray(this.mapDef.clearableObstacles)) return null;
      return (
        this.mapDef.clearableObstacles.find(
          (obs) => obs.col === col && obs.row === row && !(this.clearedObstacles && this.clearedObstacles.has(obs.id))
        ) || null
      );
    }

    openObstaclePopover(obs) {
      if (!obs || !this.el || !this.el.obstacleClearPopover) return;
      this.selectedObstacle = obs;
      this.selectedTower = null;
      this.selectedByProximity = false;
      this.inspectedSpot = null;
      this.inspectedSpotTimer = 0;
      this.updateInspector();

      const themeMeta = (OBSTACLE_THEMES && OBSTACLE_THEMES[obs.theme]) || (OBSTACLE_THEMES && OBSTACLE_THEMES.boulder) || { icon: '⛏️' };
      const obsIcon = obs.icon || themeMeta.icon || '⛏️';
      if (this.el.obsPopTitle) {
        this.el.obsPopTitle.textContent = `${obsIcon} ${obs.name || themeMeta.label || '장애물'}`;
      }
      if (this.el.obsPopDesc) {
        if (obs.rewardSpot) {
          const rIcon = obs.rewardSpot.icon || '👑';
          this.el.obsPopDesc.innerHTML = `장애물을 철거하면 숨겨진 <strong>${rIcon} ${this.escapeHtml(obs.rewardSpot.name)}(${this.escapeHtml(obs.rewardSpot.desc)})</strong> 자리가 열립니다!`;
        } else {
          this.el.obsPopDesc.innerHTML = this.escapeHtml(obs.desc || '장애물을 철거하면 이 자리에 타워를 자유롭게 배치할 수 있습니다!');
        }
      }
      if (this.el.btnObstacleClear) {
        const canAfford = this.coins >= obs.clearCost;
        this.el.btnObstacleClear.disabled = !canAfford;
        this.el.btnObstacleClear.textContent = canAfford
          ? `⛏️ ${obs.clearCost} 골드로 지형 개척 (철거)`
          : `🪙 ${obs.clearCost - this.coins} 골드 부족 (필요 ${obs.clearCost})`;
      }
      this.el.obstacleClearPopover.classList.remove('hidden');
    }

    closeObstaclePopover() {
      this.selectedObstacle = null;
      if (this.el && this.el.obstacleClearPopover) {
        this.el.obstacleClearPopover.classList.add('hidden');
      }
    }

    clearObstacle(obsId = null) {
      const target = obsId && this.mapDef && Array.isArray(this.mapDef.clearableObstacles)
        ? this.mapDef.clearableObstacles.find((o) => o.id === obsId)
        : this.selectedObstacle;
      if (!target) return { ok: false, reason: 'no_obstacle' };
      if (this.clearedObstacles && this.clearedObstacles.has(target.id)) {
        this.closeObstaclePopover();
        return { ok: false, reason: 'already_cleared' };
      }
      if (this.coins < target.clearCost) {
        this.sound.error();
        this.showToast(`🪙 지형 개척에 ${target.clearCost} 골드가 필요해요!`);
        return { ok: false, reason: 'no_coins' };
      }

      this.coins -= target.clearCost;
      if (!this.clearedObstacles) this.clearedObstacles = new Set();
      this.clearedObstacles.add(target.id);
      if (this.blockedTiles) {
        this.blockedTiles.delete(`${target.col},${target.row}`);
      }
      this.closeObstaclePopover();

      const themeMeta = (OBSTACLE_THEMES && OBSTACLE_THEMES[target.theme]) || (OBSTACLE_THEMES && OBSTACLE_THEMES.boulder) || { burstColor: '#ffe066', ringColor: '#f59e0b' };
      const burstColor = target.clearColor || (target.rewardSpot ? '#ffe066' : themeMeta.burstColor);
      const ringColor = target.rewardSpot ? '#f59e0b' : themeMeta.ringColor;
      const cx = target.col * CONST.TILE + CONST.TILE / 2;
      const cy = target.row * CONST.TILE + CONST.TILE / 2;
      this.sound.upgrade();
      this.spawnBurst(cx, cy, burstColor, 26);
      this.particles.push({
        kind: 'ring',
        x: cx,
        y: cy,
        startR: 12,
        endR: 62,
        life: 0.48,
        maxLife: 0.48,
        color: ringColor,
      });
      this.addFloatingText(cx, cy - 22, target.rewardSpot ? `${target.rewardSpot.icon || '👑'} ${target.rewardSpot.name} 개척!` : '⛏️ 지형 개척 완료!', target.rewardSpot ? '#ffe875' : '#d9f99d', true);
      if (target.rewardSpot) {
        if (target.rewardSpot.legendary) {
          this.spawnBurst(cx, cy, '#fef08a', 36);
          this.particles.push({
            kind: 'ring',
            x: cx,
            y: cy,
            startR: 16,
            endR: 96,
            life: 0.72,
            maxLife: 0.72,
            color: '#fde047',
          });
        }
        const rIcon = target.rewardSpot.icon || '👑';
        this.showToast(`${rIcon} 지형 개척 완료! [${target.rewardSpot.name}: ${target.rewardSpot.desc}] 자리가 열렸어요!`, { durationMs: 3800 });
      } else if (target.healBasePct > 0) {
        // 데미샘 청정수 보너스: 개척 즉시 수호탑(기지) 체력 +5% 회복 + 청정수 파문 연출
        const rawHeal = Math.max(1, Math.round((this.maxLives || 20) * target.healBasePct));
        const actualHeal = Math.min(rawHeal, Math.max(0, (this.maxLives || 20) - this.lives));
        this.lives += actualHeal;
        this.spawnBurst(cx, cy, '#67e8f9', 22);
        this.particles.push({
          kind: 'ring',
          x: cx,
          y: cy,
          startR: 10,
          endR: 72,
          life: 0.58,
          maxLife: 0.58,
          color: '#38bdf8',
        });
        const endPt = this.pathPoints && this.pathPoints[this.pathPoints.length - 1];
        if (endPt) {
          this.spawnBurst(endPt.x, endPt.y, '#7dd3fc', 16);
          this.particles.push({
            kind: 'ring',
            x: endPt.x,
            y: endPt.y,
            startR: 12,
            endR: 68,
            life: 0.62,
            maxLife: 0.62,
            color: '#22d3ee',
          });
          this.addFloatingText(
            endPt.x - 8,
            endPt.y - 28,
            actualHeal > 0 ? `💧 청정수 회복 +${actualHeal} ❤️` : '💧 청정수 축복! (MAX ❤️)',
            '#7dd3fc',
            true
          );
        }
        this.showToast(
          actualHeal > 0
            ? `💧 청정수 분출! ${target.name} 개척 완료 + 수호탑 체력 +${actualHeal} 회복!`
            : `💧 청정수 분출! ${target.name} 개척 완료 (수호탑 체력 이미 최대)`,
          { durationMs: 3400 }
        );
      } else {
        this.showToast(`⛏️ ${target.name || '장애물'} 철거 완료! 이제 타워를 배치할 수 있어요!`, { durationMs: 3000 });
      }
      this.recalculateAuras();
      this.updateHUD();
      return { ok: true, obstacle: target, spot: target.rewardSpot || null };
    }

    getDragPlacementReason(col, row, towerId) {
      if (this.getUnclearedObstacleAt(col, row)) return 'obstacle';
      if (this.towers.some((t) => t.col === col && t.row === row)) return 'occupied';
      const cx = col * CONST.TILE + CONST.TILE / 2;
      const cy = row * CONST.TILE + CONST.TILE / 2;
      if (this.isPointOnPath(cx, cy)) return 'on_path';
      if (!this.canPlaceAt(col, row, towerId)) return 'blocked_tile';
      return 'ok';
    }

    startTowerDrag(type, e) {
      if (this.inLobby || !this.started || this.paused || this.gameOver || this.bookOpen || this.helpOpen) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.isPrimary === false) return;

      const def = TOWERS[type];
      if (!def) return;

      this.sound.ensureContext();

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

      const wasAlreadyPlacing = this.placingType === type && !(this.dragState && this.dragState.active);
      if (this.dragState && this.dragState.active) {
        this.cancelTowerDrag(false);
      }

      if (e.cancelable) e.preventDefault();

      this.dragState = {
        active: true,
        pointerId: e.pointerId,
        pointerType: e.pointerType || 'mouse',
        towerId: type,
        wasAlreadyPlacing,
        startX: e.clientX,
        startY: e.clientY,
        curX: e.clientX,
        curY: e.clientY,
        moved: false,
        everOverCanvas: false,
        tile: null,
        canPlace: false,
      };
      this.placingType = type;
      this.selectedTower = null;
      this.selectedByProximity = false;
      this.advanceTutorialIf(1);

      document.body.classList.add('is-dragging-tower');
      this.updateShopHighlight();
      this.updateInspector();
      this.updateTowerDrag(e.clientX, e.clientY);
      this.startDragEdgePan();
    }

    startDragEdgePan() {
      this.stopDragEdgePan();
      if (!this._isMapPanningMode || !this.el || !this.el.canvasFitWrap) return;
      const tick = () => {
        const ds = this.dragState;
        const wrap = this.el && this.el.canvasFitWrap;
        if (!ds || !ds.active || !this._isMapPanningMode || !wrap) {
          this._dragEdgePanRaf = null;
          return;
        }
        const rect = wrap.getBoundingClientRect();
        const edgeZone = 44;
        if (ds.curY >= rect.top - 20 && ds.curY <= rect.bottom + 24) {
          let delta = 0;
          if (ds.curX < rect.left + edgeZone) {
            const t = Math.min(1, (rect.left + edgeZone - ds.curX) / edgeZone);
            delta = -Math.max(2, Math.round(7 * t));
          } else if (ds.curX > rect.right - edgeZone) {
            const t = Math.min(1, (ds.curX - (rect.right - edgeZone)) / edgeZone);
            delta = Math.max(2, Math.round(7 * t));
          }
          if (delta !== 0) {
            const prev = wrap.scrollLeft;
            wrap.scrollLeft += delta;
            if (wrap.scrollLeft !== prev) {
              this.updateMapPanIndicator();
              this.updateTowerDrag(ds.curX, ds.curY);
            }
          }
        }
        this._dragEdgePanRaf = requestAnimationFrame(tick);
      };
      this._dragEdgePanRaf = requestAnimationFrame(tick);
    }

    stopDragEdgePan() {
      if (this._dragEdgePanRaf) {
        cancelAnimationFrame(this._dragEdgePanRaf);
        this._dragEdgePanRaf = null;
      }
    }

    updateTowerDrag(clientX, clientY) {
      const ds = this.dragState;
      if (!ds || !ds.active) return;

      ds.curX = clientX;
      ds.curY = clientY;
      if (!ds.moved && Math.hypot(clientX - ds.startX, clientY - ds.startY) >= 6) {
        ds.moved = true;
      }

      // 스마트폰 터치 시 손가락에 가리지 않도록 타겟/프리뷰를 캔버스 높이에 비례해 손가락 위로 띄움
      const canvasRect = this.canvas ? this.canvas.getBoundingClientRect() : null;
      const touchOffsetY = ds.pointerType === 'touch'
        ? Math.round(Math.max(36, Math.min(52, (canvasRect && canvasRect.height > 0 ? canvasRect.height : 280) * 0.16)))
        : 0;
      const sampleX = clientX;
      const sampleY = clientY - touchOffsetY;

      const tile = this.getCanvasTileFromClient(sampleX, sampleY);
      if (tile) {
        ds.tile = tile;
        ds.everOverCanvas = true;
        ds.canPlace = this.canPlaceAt(tile.col, tile.row, ds.towerId);
        this.hoverTile = tile;
      } else {
        ds.tile = null;
        ds.canPlace = false;
        this.hoverTile = null;
      }

      this.renderDragGhost(sampleX, sampleY);
      this.renderPlacementPreview();
    }

    renderDragGhost(x, y) {
      const ghost = this.el && this.el.towerDragGhost;
      const ds = this.dragState;
      if (!ghost || !ds || !ds.active) return;

      const def = TOWERS[ds.towerId];
      if (!def) return;

      ghost.classList.remove('hidden');
      const clampX = Math.max(54, Math.min(window.innerWidth - 54, x));

      if (ds.tile) {
        // 맵 위에서는 캔버스에 정확한 사거리+타워 프리뷰가 그려지므로 깔끔한 상태 배지만 띄움
        const isCliff = this.cliffTiles.has(`${ds.tile.col},${ds.tile.row}`);
        const spot = this.getActiveSpecialSpot(ds.tile.col, ds.tile.row);
        const obsHere = this.getUnclearedObstacleAt(ds.tile.col, ds.tile.row);
        const obsTheme = obsHere && OBSTACLE_THEMES && OBSTACLE_THEMES[obsHere.theme];
        const obsIcon = obsHere ? (obsHere.icon || (obsTheme && obsTheme.icon) || '⛏️') : '⛏️';
        const reason = this.getDragPlacementReason(ds.tile.col, ds.tile.row, ds.towerId);
        const statusText = ds.canPlace
          ? spot
            ? `${spot.icon} ${spot.name}! (${spot.desc})`
            : isCliff
              ? '⛰️ 고지대 배치 (손을 떼세요)'
              : '✅ 배치 가능 (손을 떼세요)'
          : reason === 'obstacle' && obsHere
            ? `${obsIcon} ${obsHere.name} (클릭해 ${obsHere.clearCost}🪙 개척)`
            : reason === 'on_path'
              ? '🚫 경로 위 배치 불가'
              : reason === 'occupied'
                ? '🚫 이미 타워 있음'
                : '🚫 배치 불가 구역';

        const pillY = Math.max(28, y - 42);
        ghost.className = `tower-drag-ghost mode-pill ${ds.canPlace ? 'status-ok' : 'status-bad'}`;
        ghost.style.left = `${clampX}px`;
        ghost.style.top = `${pillY}px`;
        ghost.innerHTML = `<span class="drag-pill-text">${statusText}</span>`;
      } else {
        // 맵 바깥(덱 위 등)에서는 타워 아이콘 카드를 손가락/커서 따라 표시
        const effCost = this.getEffectiveTowerCost(ds.towerId);
        const hint = ds.everOverCanvas ? '↩️ 여기서 놓으면 취소 (골드 소모 없음)' : '🗺️ 맵 위로 끌어놓기';
        const cardY = Math.max(46, Math.min(window.innerHeight - 36, y));
        ghost.className = 'tower-drag-ghost mode-card';
        ghost.style.left = `${clampX}px`;
        ghost.style.top = `${cardY}px`;
        ghost.innerHTML = `
          <div class="drag-card-avatar" style="background:${def.bgColor}">
            ${renderTowerIcon(ds.towerId, 'tower-svg-dock', `<span>${def.emoji}</span>`)}
          </div>
          <div class="drag-card-meta">
            <div class="drag-card-name">${def.name} <span class="drag-card-cost">🪙${effCost}</span></div>
            <div class="drag-card-hint">${hint}</div>
          </div>
        `;
      }
    }

    finishTowerDrag(e) {
      const ds = this.dragState;
      if (!ds || !ds.active) return;

      this.updateTowerDrag(e.clientX, e.clientY);
      const { towerId, tile, moved, wasAlreadyPlacing } = ds;

      this._lastDropAt = performance.now();
      this.stopDragEdgePan();
      this.dragState = null;
      document.body.classList.remove('is-dragging-tower');
      if (this.el && this.el.towerDragGhost) {
        this.el.towerDragGhost.classList.add('hidden');
        this.el.towerDragGhost.innerHTML = '';
      }

      if (tile) {
        const def = TOWERS[towerId];
        const res = this.tryPlaceTower(tile.col, tile.row, towerId, { silent: false });
        this.placingType = null;
        this.hoverTile = null;

        if (!res.ok) {
          this.sound.error();
          if (res.reason === 'total_limit') {
            this.showToast(`🗼 전체 최대 설치 한도(${CONST.MAX_TOTAL_TOWERS}기)에 도달했어요!`);
          } else if (res.reason === 'max_count') {
            this.showToast(`${def.emoji} ${def.name} 최대 설치 한도(${def.maxCount}기)에 도달했어요!`);
          } else if (res.reason === 'on_path') {
            this.showToast('🚫 경로 위에는 배치할 수 없어요!');
          } else if (res.reason === 'occupied') {
            this.showToast('🚫 이미 다른 타워가 있는 칸이에요!');
          } else if (res.reason === 'blocked_tile') {
            this.showToast('🌱 배치할 수 없는 구역이에요!');
          } else if (res.reason === 'no_coins') {
            this.showToast('🪙 전투 캐시가 부족해요!');
          }
          this.updateShopHighlight();
          this.updateInspector();
          return;
        }

        // 드래그 배치 직후에는 연속 배치가 편하도록 하단 출격 덱을 유지 (배치된 구조물 탭 시 즉시 업그레이드 오버레이 표시)
        this.selectedTower = null;
        this.selectedByProximity = false;
        this.updateHUD();
        this.updateShopHighlight();
        this.updateInspector();
        return;
      }

      // 드래그 없이 카드를 가볍게 클릭/터치한 경우 -> 2단계 터치/클릭 배치 대기 모드 토글 (능력 프리뷰 상시 유지!)
      if (!moved) {
        this.placingType = wasAlreadyPlacing ? null : towerId;
        this.hoverTile = null;
        this.updateShopHighlight();
        this.updateInspector();
        return;
      }

      // 드래그 후 맵 밖(덱 영역 등)에서 손을 뗌 -> 골드 소모 없이 배치 취소
      this.placingType = null;
      this.hoverTile = null;
      this.updateShopHighlight();
      this.updateInspector();
    }

    cancelTowerDrag(showMsg = false) {
      this.stopDragEdgePan();
      if (this.dragState) {
        this.dragState = null;
      }
      this.placingType = null;
      this.hoverTile = null;
      document.body.classList.remove('is-dragging-tower');
      if (this.el && this.el.towerDragGhost) {
        this.el.towerDragGhost.classList.add('hidden');
        this.el.towerDragGhost.innerHTML = '';
      }
      if (this.shopButtons) {
        this.updateShopHighlight();
      }
      if (showMsg) {
        this.showToast('↩️ 타워 배치를 취소했어요.');
      }
    }

    canPlaceAt(col, row, typeOverride) {
      if (col < 0 || col >= CONST.COLS || row < 0 || row >= CONST.ROWS) return false;
      if (this.blockedTiles.has(`${col},${row}`)) return false;
      if (this.getUnclearedObstacleAt(col, row)) return false;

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
      if (this.inLobby || !this.started || this.gameOver || this.bookOpen || this.helpOpen) return;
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
        this.placingType = type;
        this.selectedTower = null;
        this.advanceTutorialIf(1);
      }
      this.updateShopHighlight();
      this.updateInspector();
    }

    tryPlaceTower(col, row, type, { silent = false } = {}) {
      const def = TOWERS[type];
      if (!def) return { ok: false, reason: 'invalid_type' };

      const existing = this.towers.find((t) => t.col === col && t.row === row);
      if (existing) return { ok: false, reason: 'occupied', tower: existing };

      if (this.towers.length >= CONST.MAX_TOTAL_TOWERS) {
        return { ok: false, reason: 'total_limit' };
      }
      if (this.getTowerCountByType(type) >= def.maxCount) {
        return { ok: false, reason: 'max_count', maxCount: def.maxCount };
      }

      const cx = col * CONST.TILE + CONST.TILE / 2;
      const cy = row * CONST.TILE + CONST.TILE / 2;
      if (this.isPointOnPath(cx, cy)) {
        return { ok: false, reason: 'on_path' };
      }
      if (!this.canPlaceAt(col, row, type)) {
        return { ok: false, reason: 'blocked_tile' };
      }
      const actualCost = this.getEffectiveTowerCost(type);
      if (this.coins < actualCost) {
        return { ok: false, reason: 'no_coins', cost: actualCost };
      }

      const wasFirstDiscount = !this.firstTowerPlaced && actualCost < def.cost;
      const isCliff = this.cliffTiles.has(`${col},${row}`);
      const spot = this.getActiveSpecialSpot(col, row);
      this.coins -= actualCost;
      this.firstTowerPlaced = true;
      const tower = new Tower(col, row, type, isCliff);
      tower.spotBuff = spot;
      tower.totalSpent = actualCost;
      this.towers.push(tower);
      if (this.runPlacedTypes) this.runPlacedTypes.add(type);
      if (!this.simMode) {
        this.addHarvestProgress('builds', 1);
        if (def.family && this.runFamiliesPlaced) {
          this.runFamiliesPlaced.add(def.family);
          if (this.runFamiliesPlaced.size >= 4) {
            this.markTacticalFlag('fourFamilies');
          }
        }
      }
      this.syncResearchToTowers();
      this.recalculateAuras();
      this.syncCommanderAuraToTowers();
      this.syncWaveModTowerEffects();

      if (!silent) {
        this.sound.place();
        this.spawnBurst(tower.x, tower.y, spot ? '#7dd3fc' : isCliff ? '#ffe082' : '#c2f29b', spot ? 14 : 10);
        this.addFloatingText(
          tower.x,
          tower.y - 20,
          spot
            ? `${spot.icon} ${spot.name}! (${spot.desc})`
            : wasFirstDiscount
              ? `🏷️ 선발대 -25%!`
              : isCliff
                ? `⛰️ 고지대 배치! (대공)`
                : `${def.emoji} 배치!`,
          spot ? '#fde047' : isCliff || wasFirstDiscount ? '#ffe985' : '#fff6cc',
          Boolean(spot)
        );
        this.advanceTutorialIf(2);
      }

      return { ok: true, tower, isCliff, spot, costPaid: actualCost };
    }

    debugPlaceAt(col, row, type) {
      return this.tryPlaceTower(col, row, type, { silent: true });
    }

    debugUpgrade(tower) {
      if (!tower || !this.towers.includes(tower)) return { ok: false, reason: 'invalid_tower' };
      const def = tower.getDef();
      if (tower.level >= def.levels.length - 1) return { ok: false, reason: 'max_level' };
      const cost = tower.getUpgradeCost();
      if (!cost) return { ok: false, reason: 'no_cost' };
      if (this.coins < cost) return { ok: false, reason: 'no_coins', cost };
      this.coins -= cost;
      tower.totalSpent += cost;
      tower.level += 1;
      this.syncResearchToTowers();
      this.recalculateAuras();
      if (!this.simMode) {
        this.addHarvestProgress('builds', 1);
        if (tower.level >= def.levels.length - 1) {
          this.stats.lv6Count = (this.stats.lv6Count || 0) + 1;
          this.markTacticalFlag('lv6Once');
          this.checkAchievements('upgrade');
        }
      }
      return { ok: true, level: tower.level, cost };
    }

    debugSell(tower) {
      if (!tower || !this.towers.includes(tower)) return { ok: false, reason: 'invalid_tower' };
      const isFreeFullRefund = !this.simMode && this.freeRefundSalesLeft > 0 && this.hasMasterPerk('eco_sell_refund');
      const val = isFreeFullRefund
        ? Math.max(0, Math.round(tower.totalSpent || 0))
        : tower.getSellValue(this.getResearchBonuses().sellRateAdd, this.getBaseSellRate());
      if (isFreeFullRefund) this.freeRefundSalesLeft -= 1;
      this.coins += val;
      this.towers = this.towers.filter((item) => item !== tower);
      if (this.selectedTower === tower) this.selectedTower = null;
      this.recalculateAuras();
      return { ok: true, value: val, fullRefund: isFreeFullRefund };
    }

    handleTileClick(col, row) {
      const existing = this.towers.find((t) => t.col === col && t.row === row);
      const obstacle = this.getUnclearedObstacleAt(col, row);

      // 우선순위 1: 타워 배치 프리뷰 상태일 때는 아바타 이동을 차단하고 배치 또는 선택 취소만 수행
      if (this.placingType) {
        if (this.selectedObstacle) this.closeObstaclePopover();
        if (existing) {
          this.placingType = null;
          this.selectedTower = existing;
          this.selectedByProximity = false;
          this.updateShopHighlight();
          this.updateInspector();
          return;
        }
        if (obstacle) {
          this.placingType = null;
          this.updateShopHighlight();
          this.openObstaclePopover(obstacle);
          this.showToast(`🌺 ${obstacle.name} · ${obstacle.clearCost}🪙로 먼저 개척하세요!`);
          return;
        }

        const def = TOWERS[this.placingType];
        const res = this.tryPlaceTower(col, row, this.placingType, { silent: false });
        if (!res.ok) {
          this.sound.error();
          // 모바일에서 배치 불가 구역/빈 땅 터치 시 아바타 이동 없이 배치 프리뷰 취소
          this.placingType = null;
          if (res.reason === 'total_limit') {
            this.showToast(`🗼 전체 최대 설치 한도(${CONST.MAX_TOTAL_TOWERS}기)에 도달했어요!`);
          } else if (res.reason === 'max_count') {
            this.showToast(`${def.emoji} ${def.name} 최대 설치 한도(${def.maxCount}기)에 도달했어요!`);
          } else if (res.reason === 'on_path') {
            this.showToast('🚫 경로 위 배치 불가 · 타워 배치를 취소했어요.');
          } else if (res.reason === 'blocked_tile') {
            this.showToast('🌱 배치 불가 구역 · 타워 배치를 취소했어요.');
          } else if (res.reason === 'no_coins') {
            this.showToast('🪙 캐시 부족 · 타워 배치를 취소했어요.');
          }
          this.updateShopHighlight();
          return;
        }

        if (
          this.coins < def.cost ||
          this.towers.length >= CONST.MAX_TOTAL_TOWERS ||
          this.getTowerCountByType(this.placingType) >= def.maxCount
        ) {
          this.placingType = null;
        }
        // 드래그 배치 직후에는 연속 배치가 편하도록 하단 출격 덱을 유지 (배치된 구조물 탭 시 즉시 업그레이드 오버레이 표시)
        this.selectedTower = null;
        this.selectedByProximity = false;
        this.updateHUD();
        this.updateShopHighlight();
        this.updateInspector();
        return;
      }

      // 우선순위 1.5: 개척 가능한 장애물 클릭 시 개척 팝업 표시
      if (obstacle) {
        this.openObstaclePopover(obstacle);
        return;
      }

      // 우선순위 2: 타워 클릭 시 타워 정보창 열기/전환 (아바타 이동 없음)
      if (existing) {
        if (this.selectedObstacle) this.closeObstaclePopover();
        this.selectedTower = existing;
        this.selectedByProximity = false;
        this.updateInspector();
        return;
      }

      // 우선순위 2.5: 장애물 개척 팝업이 열려 있을 때 빈 땅 클릭 시 팝업만 닫기
      if (this.selectedObstacle) {
        this.closeObstaclePopover();
        return;
      }

      // 우선순위 3: 타워 정보 팝업이 열려 있을 때 빈 땅 클릭/터치 시 아바타 이동 없이 팝업 닫기만 수행
      if (this.selectedTower) {
        this.selectedTower = null;
        this.selectedByProximity = false;
        this.updateInspector();
        return;
      }

      // 우선순위 3.5: 빈 명당 타일 클릭/터치 시 버프 효과 툴팁 표시 (모바일 터치 대응)
      const clickedSpot = this.getActiveSpecialSpot(col, row);
      if (clickedSpot) {
        const alreadyInspecting = this.inspectedSpot && this.inspectedSpot.col === col && this.inspectedSpot.row === row && this.inspectedSpotTimer > 0;
        if (!alreadyInspecting) {
          this.inspectedSpot = clickedSpot;
          this.inspectedSpotTimer = 3.5;
          return;
        }
        this.inspectedSpot = null;
        this.inspectedSpotTimer = 0;
      } else {
        this.inspectedSpot = null;
        this.inspectedSpotTimer = 0;
      }

      // 우선순위 4: 아무 UI도 선택되지 않은 평상시에만 빈 땅 클릭/터치 시 아바타 이동
      if (this.player) {
        this.player.targetX = Math.max(24, Math.min(CONST.WIDTH - 24, col * CONST.TILE + CONST.TILE / 2));
        this.player.targetY = Math.max(28, Math.min(CONST.HEIGHT - 24, row * CONST.TILE + CONST.TILE / 2));
      }
      this.updateInspector();
    }

    recalculateAuras() {
      for (const t of this.towers) {
        t.fireRateBuff = 0;
        t.discountBuff = 0;
        t.rangeBuff = 0;
        t.sharedHiddenDetect = false;
        t.sharedFlyingDetect = false;
        t.affectedCount = 0;
      }

      for (const src of this.towers) {
        if (src.stunTimer > 0) continue;
        const srcStats = src.getStats();
        const isAuraProvider =
          src.getDef().isSupport ||
          (srcStats.discountBuff && srcStats.discountBuff > 0) ||
          srcStats.shareHiddenDetect ||
          srcStats.shareFlyingDetect;
        if (!isAuraProvider) continue;
        const srcRange = src.getRange();
        let count = 0;

        for (const t of this.towers) {
          if (t === src) continue;
          if (Math.hypot(t.x - src.x, t.y - src.y) <= srcRange) {
            count += 1;
            t.fireRateBuff = Math.max(t.fireRateBuff, srcStats.fireRateBuff || 0);
            t.discountBuff = Math.max(t.discountBuff, srcStats.discountBuff || 0);
            t.rangeBuff = Math.max(t.rangeBuff, srcStats.rangeBuff || 0);
            if (srcStats.shareHiddenDetect) t.sharedHiddenDetect = true;
            if (srcStats.shareFlyingDetect) t.sharedFlyingDetect = true;
          }
        }
        src.affectedCount = count;
      }

      // 주변 1칸 아군 버프형 명당(예: 특등 홍삼 명당 주변 1칸 공속 +5%) — 합연산(+) 누적
      const activeSpots = typeof this.getAllActiveSpecialSpots === 'function' ? this.getAllActiveSpecialSpots() : [];
      for (const sp of activeSpots) {
        if (!sp || !(sp.adjacentFireRateBuff > 0)) continue;
        for (const t of this.towers) {
          if (Math.abs(t.col - sp.col) <= 1 && Math.abs(t.row - sp.row) <= 1) {
            t.fireRateBuff += sp.adjacentFireRateBuff;
          }
        }
      }
    }

    // 원기충전·청정 샘물 명당 등 타워 배치 명당의 스킬 쿨타임 감소(합연산, 최대 25% 캡)
    getSpotSkillCooldownBonus() {
      let sum = 0;
      for (const t of this.towers) {
        if (!t.spotBuff) continue;
        if (t.spotBuff.skillCooldownBonus > 0) sum += t.spotBuff.skillCooldownBonus;
        if (t.spotBuff.specialEfficiencyBonus > 0) sum += t.spotBuff.specialEfficiencyBonus;
      }
      return Math.min(0.25, sum);
    }

    evolveTower(evoId, towerOverride = null) {
      const t = towerOverride || this.selectedTower;
      if (!t || !this.towers.includes(t)) return { ok: false, reason: 'invalid_tower' };
      const def = t.getDef();
      if (t.level < def.levels.length - 1) return { ok: false, reason: 'not_max_level' };
      if (t.branch) return { ok: false, reason: 'already_evolved' };
      const evos = Array.isArray(def.evolutions) ? def.evolutions : [];
      const evo = evos.find((e) => e.id === evoId);
      if (!evo) return { ok: false, reason: 'invalid_evo' };
      if (this.coins < evo.cost) {
        this.sound.error();
        this.showToast(`🪙 진화 캐시가 부족해요! (${evo.cost} 필요)`);
        return { ok: false, reason: 'no_coins', cost: evo.cost };
      }

      this.coins -= evo.cost;
      t.totalSpent += evo.cost;
      t.branch = evo.id;
      this.syncResearchToTowers();
      this.recalculateAuras();
      this.syncCommanderAuraToTowers();
      this.syncWaveModTowerEffects();

      if (!this.simMode) {
        this.stats.evolutionsCount = (this.stats.evolutionsCount || 0) + 1;
        this.saveProfile();
        this.checkAchievements('evolve');
      }

      this.sound.upgrade();
      this.spawnBurst(t.x, t.y, '#ffe066', 22);
      this.particles.push({
        kind: 'ring',
        x: t.x,
        y: t.y,
        startR: 12,
        endR: 58,
        life: 0.45,
        maxLife: 0.45,
        color: '#ffb703',
      });
      this.addFloatingText(t.x, t.y - 28, `✨ ${evo.name}!`, '#ffe875', true);
      this.showToast(`✨ ${def.name} → [${evo.name}] 진화 완료!`);

      this.updateHUD();
      this.updateInspector();
      return { ok: true, evo };
    }

    upgradeSelectedTower() {
      const t = this.selectedTower;
      if (!t || t.level >= t.getDef().levels.length - 1) return;
      const cost = t.getUpgradeCost();
      if (!cost) return;
      if (this.coins < cost) {
        this.sound.error();
        this.showToast(`🪙 업그레이드 캐시가 부족해요! (${cost} 필요)`);
        return;
      }
      this.coins -= cost;
      t.totalSpent += cost;
      t.level += 1;
      this.syncResearchToTowers();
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
      const maxIdx = t.getDef().levels.length - 1;
      const displayLv = t.level + 1;
      if (!this.simMode) {
        this.addHarvestProgress('builds', 1);
        if (t.level >= maxIdx) {
          this.stats.lv6Count = (this.stats.lv6Count || 0) + 1;
          this.markTacticalFlag('lv6Once');
          this.saveProfile();
          this.checkAchievements('upgrade');
        }
      }
      const lvLabel = t.level >= maxIdx ? 'MAX!' : `Lv.${displayLv}!`;
      this.addFloatingText(t.x, t.y - 26, `⬆️ ${lvLabel}`, '#ffe875', true);
      if (newStats.unlockNote) {
        this.showToast(`🔓 ${t.getDef().name} Lv.${displayLv}: ${newStats.unlockNote}`);
      }

      this.updateHUD();
      this.updateInspector();
    }

    sellSelectedTower() {
      const t = this.selectedTower;
      if (!t) return;
      const isFreeFullRefund = !this.simMode && this.freeRefundSalesLeft > 0 && this.hasMasterPerk('eco_sell_refund');
      const val = isFreeFullRefund
        ? Math.max(0, Math.round(t.totalSpent || 0))
        : t.getSellValue(this.getResearchBonuses().sellRateAdd, this.getBaseSellRate());
      if (isFreeFullRefund) this.freeRefundSalesLeft -= 1;
      this.coins += val;
      this.towers = this.towers.filter((item) => item !== t);
      this.selectedTower = null;
      this.selectedByProximity = false;
      if (this.proximityTower === t) this.proximityTower = null;
      this.recalculateAuras();
      this.sound.sell();
      this.spawnBurst(t.x, t.y, '#ffe599', 10);
      this.addFloatingText(t.x, t.y - 14, isFreeFullRefund ? `♻️ +${val} 🪙 (100%!)` : `+${val} 🪙`, '#ffe066', isFreeFullRefund);
      if (isFreeFullRefund) {
        this.showToast(`♻️ [알뜰 재설계] 100% 전액 환급 +${val}🪙! (남은 무료 재설계 ${this.freeRefundSalesLeft}회)`);
      }
      this.updateHUD();
      this.updateInspector();
    }

    togglePause(forceVal) {
      if (this.inLobby || !this.started || this.gameOver) return;
      this.pausedByRotate = false;
      this.paused = typeof forceVal === 'boolean' ? forceVal : !this.paused;
      this.el.pauseOverlay.classList.toggle('hidden', !this.paused);
      this.el.btnPause.classList.toggle('active', this.paused);
      if (!this.paused) {
        this.lastFrameTime = performance.now();
      }
    }

    syncWaveModTowerEffects() {
      const stormActive = this.activeWaveMods && this.activeWaveMods.has('storm');
      for (const t of this.towers) {
        t.waveFireRateMult = stormActive ? 0.88 : 1;
      }
    }

    grantWaveBonus(waveNum, { skipped = false, skipBonus = 0 } = {}) {
      if (waveNum <= 0 || this.paidBonusWaves.has(waveNum)) return;
      this.paidBonusWaves.add(waveNum);

      const diff = this.getDifficulty();
      const rb = this.getResearchBonuses();
      const hasHarvest = this.activeWaveMods && this.activeWaveMods.has('harvest');
      const hasDrought = this.activeWaveMods && this.activeWaveMods.has('drought');
      const clearBonusRaw = Math.round(getWaveClearBonus(waveNum) * (diff.waveBonusMult || 1.0)) + (rb.waveBonusAdd || 0);
      const clearBonus = hasHarvest ? Math.round(clearBonusRaw * 1.25) : clearBonusRaw;
      const effSkipBonus = hasHarvest ? Math.round(skipBonus * 1.25) : skipBonus;
      const interestBonus = !this.simMode && this.hasMasterPerk('eco_first_discount') && waveNum % 5 === 0 ? 25 : 0;
      this.coins += clearBonus + effSkipBonus + interestBonus;

      if (!this.simMode) {
        this.stats.totalWavesCleared = (this.stats.totalWavesCleared || 0) + 1;
        this.addHarvestProgress('waves', 1);
      }

      let farmIncomeTotal = 0;
      for (const t of this.towers) {
        if (t.getDef().isFarm) {
          const baseInc = t.getStats().income || 0;
          const spotIncomeBonus = (t.spotBuff && t.spotBuff.incomeBonus) || 0;
          const boostedInc = Math.round(baseInc * (1 + spotIncomeBonus));
          const inc = hasDrought ? Math.round(boostedInc * 0.70) : boostedInc;
          if (inc > 0) {
            farmIncomeTotal += inc;
            t.totalIncome += inc;
            this.coins += inc;
            this.spawnBurst(t.x, t.y - 10, '#ffe066', 12);
            this.addFloatingText(t.x, t.y - 24, `+${inc} 🪙${hasDrought ? ' (가뭄)' : ''}`, '#ffe978', true);
          }
        }
      }

      this.lastWaveBonusLog = {
        waveNum,
        clearBonus,
        skipBonus: effSkipBonus,
        farmIncomeTotal,
        mods: this.activeWaveMods ? [...this.activeWaveMods] : [],
      };

      // 빠망이 패시브: 5웨이브 클리어마다 기지 체력 +1 회복 (최대치 초과 불가)
      const cmd = this.getCommander();
      if (cmd && cmd.passive && cmd.passive.healEveryWaves > 0 && waveNum % cmd.passive.healEveryWaves === 0 && this.lives < this.maxLives) {
        this.lives = Math.min(this.maxLives, this.lives + 1);
        const endPt = this.pathPoints && this.pathPoints[this.pathPoints.length - 1];
        if (endPt) this.addFloatingText(endPt.x - 10, endPt.y - 26, '+1 ❤️ (빠망이)', '#34d399', true);
      }

      this.sound.coin();
      const modTag = hasDrought ? ' [☀️가뭄-30%]' : hasHarvest ? ' [🌾풍년+25%]' : '';
      const farmPart = farmIncomeTotal > 0 ? ` · 농장 +${farmIncomeTotal}🪙` : '';
      const interestPart = interestBonus > 0 ? ` · 🌾풍년이자 +${interestBonus}🪙` : '';
      if (skipped) {
        this.showToast(`⏭️ 웨이브 ${waveNum} 스킵! 클리어 +${clearBonus}🪙 + 스킵 +${effSkipBonus}🪙${farmPart}${interestPart}${modTag}`);
      } else {
        this.showToast(`✨ 웨이브 ${waveNum} 클리어 보너스 +${clearBonus}🪙${farmPart}${interestPart}${modTag}`);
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

    getUpcomingSpawnPathIndices(waveNum) {
      const numPaths = this.paths && this.paths.length > 0 ? this.paths.length : 1;
      if (numPaths <= 1) return [0];
      const singleUntil = (this.mapDef && typeof this.mapDef.singleLaneUntilWave === 'number')
        ? this.mapDef.singleLaneUntilWave
        : (this.mapDef && this.mapDef.id === 'crossroads' ? 3 : 0);
      if (singleUntil > 0 && waveNum <= singleUntil) {
        return [0]; // 초반 골드 부족 억까 방지를 위해 지정 웨이브까지 단일 입구만 활성화
      }
      return Array.from({ length: numPaths }, (_, i) => i);
    }

    startNextWave(isFromSkip = false) {
      if (this.inLobby || !this.started || this.gameOver) return;
      if (!isFromSkip && this.waveActive) return;
      if (!this.hasNextWave()) return;

      this.wave += 1;
      if (this.wave === 1 && !this.runStartedWallMs) {
        this.runStartedWallMs = Date.now();
      }
      if (this.wave === 1 && !this.simMode && this.hasMasterPerk('eco_start_cash')) {
        this.coins += 40;
        this.addFloatingText(CONST.WIDTH * 0.5, 92, '🎁 든든한 보급 +40🪙!', '#ffe066', true);
      }
      if (!this.simMode && this.hasMasterPerk('off_fire_rate')) {
        this.rapidFormationTimer = 5.0;
        this.syncResearchToTowers();
      }
      this.advanceTutorialIf(3);
      this.waveActive = true;
      this.intermissionTimer = 0;

      const diff = this.getDifficulty();
      const waveDef = getWaveDef(this.wave, this.selectedDifficultyId, this.waveModScheduleOverride);
      const mods = Array.isArray(waveDef.mods) ? waveDef.mods : [];
      this.activeWaveMods = new Set(mods);
      this.quakeTimer = 8;
      this.syncWaveModTowerEffects();

      const spawnGroups = [...waveDef.groups];
      if (this.activeWaveMods.has('fog')) {
        spawnGroups.push({ type: 'mistSlime', count: 1, interval: 0.9, delay: 0.5 });
      }
      if (this.activeWaveMods.has('storm')) {
        spawnGroups.push({ type: 'magpie', count: 2, interval: 0.65, delay: 0.5 });
      }

      const harvestHpMult = this.activeWaveMods.has('harvest') ? 1.10 : 1.0;
      const northwindActive = this.activeWaveMods.has('northwind');

      const queue = [];
      let cursor = 0.2;
      const baseHpScale = (1 + (this.wave - 1) * 0.11) * diff.hpMult;
      const activeLanes = this.getUpcomingSpawnPathIndices(this.wave);
      const numActiveLanes = activeLanes.length;
      let laneCursor = (this.wave - 1) % numActiveLanes;

      for (const g of spawnGroups) {
        cursor += g.delay || 0;
        const isFinalBoss = g.type === diff.finalBossId;
        const rawScale = isFinalBoss
          ? (g.hpScale || 1.0)
          : g.hpScale
            ? g.hpScale * diff.hpMult
            : baseHpScale;
        const enemyDef = ENEMIES[g.type];
        // 전 맵 명당 도입 밸런스 미세 보정: 노말(Normal)·헬(Hell) 6웨이브 이후 엘리트·보스 기본 체력 +10%
        const isEliteOrBoss = Boolean(enemyDef && (enemyDef.isBoss || enemyDef.isElite));
        const isNormalOrHell = diff.id === 'normal' || diff.id === 'hell';
        const lateWaveMin = typeof CONST.ELITE_BOSS_LATE_WAVE_START === 'number' ? CONST.ELITE_BOSS_LATE_WAVE_START : 6;
        const lateHpBonus = typeof CONST.ELITE_BOSS_LATE_HP_BONUS === 'number' ? CONST.ELITE_BOSS_LATE_HP_BONUS : 0.10;
        const eliteBossLateMult = (isNormalOrHell && this.wave >= lateWaveMin && isEliteOrBoss) ? (1 + lateHpBonus) : 1.0;
        const scale = rawScale * harvestHpMult * eliteBossLateMult;
        const isFlying = Boolean(enemyDef && enemyDef.flying);
        const speedScale = diff.speedMult * (northwindActive && isFlying ? 1.15 : 1.0);
        const isSpreadRunner = Boolean(g.spread || (!waveDef.isSwarm && enemyDef && enemyDef.spreadRunner));
        const effInterval = isSpreadRunner
          ? Math.max(g.interval || 0.5, (enemyDef && enemyDef.minSpreadInterval) || 0.95)
          : g.interval;
        for (let i = 0; i < g.count; i++) {
          const pathIndex = numActiveLanes > 1 ? activeLanes[laneCursor % numActiveLanes] : activeLanes[0];
          laneCursor += 1;
          queue.push({
            time: cursor,
            type: g.type,
            hpScale: scale,
            speedScale,
            pathIndex,
          });
          // 분산 질주 러너는 넓은 간격을 유지하고, 그 외 이중 경로(교차로 4W+)는 교차 출현 조율
          cursor += !isSpreadRunner && numActiveLanes > 1 && i % 2 === 0 && i + 1 < g.count ? effInterval * 0.35 : effInterval;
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

      const u = diff.unlockAt;
      const hasFinalBoss = waveDef.groups.some((g) => g.type === diff.finalBossId);
      const hasMidBoss = waveDef.groups.some((g) => g.type === 'boss');

      if (hasFinalBoss) {
        this.showToast(`👑 최종 웨이브 ${this.wave}! ${diff.finalBossName} 강림!`);
      } else if (hasMidBoss) {
        this.showToast(`🌪️ 웨이브 ${this.wave} — 중간 보스 등장! (타워 기절 주의)`);
      } else if (this.wave === u.hidden) {
        this.showToast(`👻 웨이브 ${this.wave} — 은신(Hidden) 적 첫 등장!`);
      } else if (this.wave === u.flying) {
        this.showToast(`🪽 웨이브 ${this.wave} — 비행(Flying) 적 첫 등장!`);
      } else if (this.wave === u.lead) {
        this.showToast(`⚙️ 웨이브 ${this.wave} — 강철 중장갑 첫 등장!`);
      } else if (this.wave === u.breaker) {
        this.showToast(`💥 웨이브 ${this.wave} — 분열(Breaker) 바위 첫 등장!`);
      } else if (mods.length > 0) {
        const modNames = mods.map((m) => (WAVE_MODS && WAVE_MODS[m] ? `${WAVE_MODS[m].emoji}${WAVE_MODS[m].name}` : m)).join(' + ');
        this.showToast(`⚡ 웨이브 ${this.wave} [${modNames}] 발동!`);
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
          // 지휘관 힙망이 반경(115px) 내 타워는 기절 시간 50% 감경
          const nearCommander = this.player && Math.hypot(t.x - this.player.x, t.y - this.player.y) <= 115;
          const effDur = nearCommander ? Math.round(duration * 0.5 * 10) / 10 : duration;
          t.stunTimer = Math.max(t.stunTimer, effDur);
          t.burstRemaining = 0;
          stunnedCount += 1;
          if (t.getDef().isSupport) supportAffected = true;
          this.addFloatingText(t.x, t.y - 24, nearCommander ? '⚡기절(지휘감경)' : '⚡ 기절!', '#ffe066', false);
        }
      }

      // 보스 액티브 강화 기믹 (광폭 가속 / 노말·헬 보호막 전개)
      let buffNote = '';
      if (boss.def.roarBuff === 'shield' || boss.def.roarBuff === 'haste') {
        const hMult = boss.def.roarHasteMult || 1.35;
        const hDur = boss.def.roarHasteDur || 3.2;
        boss.hasteMult = Math.max(boss.hasteMult || 1, hMult);
        boss.hasteTimer = Math.max(boss.hasteTimer || 0, hDur);
        buffNote = ' + 💨광폭 가속';
        if (boss.def.roarBuff === 'shield') {
          const sh = Math.round(boss.maxHp * (boss.def.roarShieldPct || 0.10));
          boss.shieldHp = Math.max(boss.shieldHp || 0, sh);
          boss.maxShieldHp = Math.max(boss.maxShieldHp || 0, sh);
          buffNote = ` + 🛡️보호막(${sh}) & 가속`;
          this.particles.push({
            kind: 'ring',
            x: boss.x,
            y: boss.y,
            startR: boss.radius,
            endR: boss.radius + 48,
            life: 0.45,
            maxLife: 0.45,
            color: '#4dabf7',
          });
          this.addFloatingText(boss.x, boss.y - boss.radius - 16, `🛡️보호막 +${sh}!`, '#74c0fc', true);
        } else {
          this.addFloatingText(boss.x, boss.y - boss.radius - 16, '💨광폭 가속!', '#ffa94d', true);
        }
      }

      if (supportAffected) this.recalculateAuras();
      if (stunnedCount > 0 || buffNote) {
        const stunPart = stunnedCount > 0 ? `주변 타워 ${stunnedCount}기 ${duration}초 기절` : '포효 발동';
        this.showToast(`⚡ ${boss.def.name}의 포효! ${stunPart}${buffNote} — [♨️ 홍삼스파]로 기절 해제!`);
        if (this.selectedTower) this.updateInspector();
        this.updateBossBar();
      }
    }

    triggerSpaSkill() {
      if (this.inLobby || !this.started || this.paused || this.bookOpen || this.helpOpen || this.gameOver) return;
      const cmd = this.getCommander();
      const ult = cmd.ultimate;

      if (this.ultUsesLeft !== null && this.ultUsesLeft <= 0) {
        this.sound.error();
        this.showToast(`${ult.icon} [${ult.name}] 사용 횟수(${ult.maxUses}/${ult.maxUses})를 모두 소진했어요!`);
        return;
      }
      if (this.spaCooldown > 0) {
        this.sound.error();
        return;
      }

      const rb = this.getResearchBonuses();
      const totalCdReduce = Math.min(0.60, (rb.skillCooldownReduce || 0) + this.getSpotSkillCooldownBonus());
      this.spaCooldown = Math.round(ult.cooldown * (1 - totalCdReduce) * 10) / 10;
      let momentumRefund = false;
      if (!this.simMode && this.cmdFirstUltHalfReady && this.hasMasterPerk('def_skill_cd')) {
        this.cmdFirstUltHalfReady = false;
        this.spaCooldown = Math.round(this.spaCooldown * 0.5 * 10) / 10;
        momentumRefund = true;
      }
      if (!this.simMode) {
        this.addHarvestProgress('skills', 1);
        this.runSkillUses = (this.runSkillUses || 0) + 1;
        if (this.runSkillUses >= 2) this.markTacticalFlag('ultTwiceRun');
      }
      if (this.ultUsesLeft !== null) {
        this.ultUsesLeft = Math.max(0, this.ultUsesLeft - 1);
      }
      this.spaFlash = 1.0;
      this.ultFlash = 1.0;
      this.ultTheme = ult.vfxTheme || 'earthquake';
      if (this.player) {
        this.player.skillPose = 'spa';
        this.player.skillPoseTimer = 1.5;
      }
      this.sound.skillSpa();

      const endPt = this.pathPoints && this.pathPoints[this.pathPoints.length - 1];

      if (cmd.id === 'hipmangi') {
        // ① 힙망이 [고원 함성]: 맵 전체 5초 기절(보스 2.5초) + 아군 타워 스턴 즉시 해제
        this.ultActiveTimer = 5.0;
        let cleansed = 0;
        for (const t of this.towers) {
          if (t.stunTimer > 0) {
            t.stunTimer = 0;
            cleansed += 1;
            this.addFloatingText(t.x, t.y - 24, '✨기절 해제!', '#7ef282', false);
          }
        }
        if (cleansed > 0) this.recalculateAuras();
        for (const e of [...this.enemies]) {
          const stunDur = e.isBoss ? 2.5 : 5.0;
          e.stunTimer = Math.max(e.stunTimer, stunDur);
          this.spawnBurst(e.x, e.y, '#ffd43b', 8);
        }
        if (this.player) {
          this.particles.push({ kind: 'ring', x: this.player.x, y: this.player.y, startR: 18, endR: 260, life: 0.65, maxLife: 0.65, color: '#f59e0b' });
        }
        const clNote = cleansed > 0 ? ` · 아군 스턴 ${cleansed}기 해제!` : '';
        this.showToast(`📣 [힙망이 · 고원 함성] 전체 침입자 5초 완전 기절(보스 2.5초)${clNote}`, { durationMs: 3600 });
      } else if (cmd.id === 'ppamangi') {
        // ② 빠망이 [수호탑 완전 복구]: 기지 체력 100% 회복 + 3초 피해 면역 결계 (판당 2회 제한)
        const healed = Math.max(0, this.maxLives - this.lives);
        this.lives = this.maxLives;
        this.baseImmuneTimer = 3.0;
        this.ultActiveTimer = 3.0;
        if (endPt) {
          this.addFloatingText(endPt.x - 10, endPt.y - 30, healed > 0 ? `+${healed} ❤️ 완전 복구!` : '🛡️ 3초 무적 결계!', '#34d399', true);
          this.particles.push({ kind: 'ring', x: endPt.x, y: endPt.y, startR: 16, endR: 140, life: 0.75, maxLife: 0.75, color: '#34d399' });
        }
        this.showToast(`💚 [빠망이 · 수호탑 완전 복구] 기지 체력 100% 회복 + 3초 피해 면역 결계! (남은 횟수 ${this.ultUsesLeft}/${ult.maxUses})`, { durationMs: 3800 });
      } else if (cmd.id === 'kkuljumeok') {
        // ③ 꿈동산 꿀주먹 [꿀주먹 풀파워]: 10초간 전체 타워 공격력 +65% & 장갑 무시(관통)
        this.ultDmgTimer = 10.0;
        this.ultActiveTimer = 10.0;
        for (const t of this.towers) {
          t.ultDmgBuff = 0.65;
          t.ultArmorPierce = true;
          this.spawnBurst(t.x, t.y, '#ff4d4f', 7);
          this.addFloatingText(t.x, t.y - 22, '🥊+65% 관통!', '#ff6b6b', false);
        }
        this.showToast('🥊 [꿈동산 꿀주먹 · 꿀주먹 풀파워] 10초간 전 타워 공격력 +65% & 장갑 무시 관통!', { durationMs: 3800 });
      } else if (cmd.id === 'beongaebal') {
        // ④ 꿈동산 번개발 [번개발 오버드라이브]: 10초간 전체 타워 공속 +70% 폭발 상승
        this.ultFireRateTimer = 10.0;
        this.ultActiveTimer = 10.0;
        for (const t of this.towers) {
          t.ultFireRateBuff = 0.70;
          this.spawnBurst(t.x, t.y, '#38bdf8', 7);
          this.addFloatingText(t.x, t.y - 22, '⚡공속 +70%!', '#7dd3fc', false);
        }
        this.showToast('⚡ [꿈동산 번개발 · 오버드라이브] 10초간 전 타워 공격속도 +70% 폭발 상승!', { durationMs: 3800 });
      }

      if (momentumRefund && this.player) {
        this.addFloatingText(this.player.x, this.player.y - 36, '🔥 지휘관의 기세 (쿨 50% 충전!)', '#fde047', true);
      }
      if (this.selectedTower) this.updateInspector();
      this.updateHUD();
    }

    triggerPagodaSkill() {
      if (this.inLobby || !this.started || this.paused || this.bookOpen || this.helpOpen || this.gameOver) return;
      if (this.pagodaCooldown > 0) {
        this.sound.error();
        return;
      }

      const rb = this.getResearchBonuses();
      const totalCdReduce = Math.min(0.60, (rb.skillCooldownReduce || 0) + this.getSpotSkillCooldownBonus());
      this.pagodaCooldown = Math.round(CONST.PAGODA_COOLDOWN * (1 - totalCdReduce) * 10) / 10;
      if (!this.simMode) {
        this.addHarvestProgress('skills', 1);
        this.runSkillUses = (this.runSkillUses || 0) + 1;
        if (this.runSkillUses >= 2) this.markTacticalFlag('ultTwiceRun');
      }
      this.pagodaFlash = 1.0;
      if (this.player) {
        this.player.skillPose = 'pagoda';
        this.player.skillPoseTimer = 1.5;
      }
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
        e.hasteTimer = 0;
        e.hasteMult = 1;
        e.slowFactor = Math.min(e.slowFactor, 0.35);
        e.slowTimer = Math.max(e.slowTimer, 4.5);
        this.spawnBurst(e.x, e.y, '#80d8ff', 6);
      }
      if (this.enemies.length > 0) msg += ' & 전체 강력 둔화(가속 해제)!';
      this.showToast(msg);
      this.updateHUD();
    }

    applyDecamo(enemy, sourceTower = null) {
      if (!enemy || enemy.dead || !enemy.hidden) return false;
      enemy.hidden = false;
      enemy.decamoed = true;
      this.spawnBurst(enemy.x, enemy.y, '#70e1ff', 8);
      this.addFloatingText(enemy.x, enemy.y - enemy.radius - 8, '👁️은신해제!', '#8ce8ff', false);
      return true;
    }

    applyArmorShred(enemy, amount) {
      if (!enemy || enemy.dead || (enemy.baseDefense <= 0 && enemy.baseFlatArmor <= 0) || !amount || amount <= 0) return false;
      if (amount <= enemy.armorShredded) return false;
      enemy.armorShredded = amount;
      enemy.defense = Math.max(0, Math.round((enemy.baseDefense - enemy.armorShredded) * 100) / 100);
      const shredRatio = enemy.baseDefense > 0 ? Math.min(1, enemy.armorShredded / enemy.baseDefense) : Math.min(1, amount * 2);
      enemy.flatArmor = Math.max(0, Math.round((enemy.baseFlatArmor || 0) * (1 - shredRatio)));
      this.spawnBurst(enemy.x, enemy.y, '#ffbe55', 7);
      this.addFloatingText(enemy.x, enemy.y - enemy.radius - 8, `💔방어-${Math.round(amount * 100)}%`, '#ffd166', false);
      return true;
    }

    damageEnemy(enemy, amount, killerTower, opts = {}) {
      if (enemy.dead) return;
      const { isSpecial = false, leadPierce = false, armorPierce = false, isDoT = false, isAoE = false } = opts;

      if (enemy.lead && !leadPierce && !isDoT) {
        if (enemy.immunePopupCd <= 0) {
          enemy.immunePopupCd = 0.7;
          this.addFloatingText(enemy.x, enemy.y - enemy.radius - 6, '⚙️면역! (C관통필수)', '#d0d7e2', false);
        }
        return;
      }

      let effectiveAmount = amount;
      if (!this.simMode) {
        const rb = this.getResearchBonuses();
        if (rb.bossArmorDamageMult > 0 && (enemy.isBoss || enemy.armored || enemy.lead)) {
          effectiveAmount = Math.round(effectiveAmount * (1 + rb.bossArmorDamageMult));
        }
        if (enemy.isBoss && this.hasMasterPerk('off_pierce_dmg')) {
          effectiveAmount = Math.round(effectiveAmount * 1.10);
        }
        if ((enemy.hidden || enemy.flying || enemy.decamoed) && this.hasMasterPerk('def_support_range')) {
          effectiveAmount = Math.round(effectiveAmount * 1.12);
        }
      }
      if (this.activeWaveMods && this.activeWaveMods.has('fog') && killerTower && !killerTower.hasHiddenDetect() && !isDoT) {
        effectiveAmount = Math.max(1, Math.round(effectiveAmount * 0.70));
      }

      // 고정 방어력(Flat Armor) & 일반 물리 연사 저항(-70%) 공식
      const killerIsPiercer = Boolean(
        armorPierce ||
        leadPierce ||
        isDoT ||
        isSpecial ||
        (killerTower && (
          killerTower.getDef().family === 'C' ||
          killerTower.hasArmorPierce() ||
          killerTower.hasLeadPierce()
        ))
      );

      if (enemy.armored && !killerIsPiercer) {
        // 비관통 일반 물리 연사 공격(예: 사과 도배)은 피해량 70% 감소 + 고정 방어력 차감 -> 1~2 피해로 억제
        const afterRes = effectiveAmount * 0.30;
        const afterFlat = afterRes - (enemy.flatArmor || 0);
        effectiveAmount = Math.max(1, Math.round(afterFlat));
        if (effectiveAmount <= 2 && enemy.resistPopupCd <= 0) {
          enemy.resistPopupCd = 1.1;
          this.addFloatingText(enemy.x, enemy.y - enemy.radius - 6, '🛡️중장갑 저항', '#cbd5e1', false);
        }
      } else if (enemy.defense > 0 && !armorPierce && !isDoT) {
        effectiveAmount = Math.max(1, Math.round(effectiveAmount * (1 - enemy.defense)));
      } else {
        effectiveAmount = Math.max(1, Math.round(effectiveAmount));
      }

      // 단일 타겟 타워 전용 '거대 표적 추격(보스 킬러)': 보스·엘리트/중장갑 대상 최종 피해량 +35%
      const isGiantTarget = Boolean(
        enemy.isBoss ||
        enemy.armored ||
        enemy.lead ||
        (enemy.def && (enemy.def.isElite || enemy.def.isBoss || enemy.def.armored || enemy.def.lead))
      );
      const isSingleHit = Boolean(
        !isAoE &&
        !isDoT &&
        killerTower &&
        !killerTower.isNonCombat() &&
        typeof killerTower.isSingleTargetAttack === 'function' &&
        killerTower.isSingleTargetAttack()
      );
      // 단일 타겟 '거대 표적 추격(+35%)' + 수성 명당 '보스(+20%)' + 결사항전 명당 '보스/엘리트(+15%)' 합연산(+) 고정
      let giantBonusAdd = 0;
      if (isSingleHit && isGiantTarget) {
        giantBonusAdd += typeof CONST.SINGLE_BOSS_ELITE_BONUS === 'number' ? CONST.SINGLE_BOSS_ELITE_BONUS : 0.35;
      }
      if (!isDoT && enemy.isBoss && killerTower && killerTower.spotBuff && killerTower.spotBuff.bossDamageBonus > 0) {
        giantBonusAdd += killerTower.spotBuff.bossDamageBonus;
      }
      if (!isDoT && isGiantTarget && killerTower && killerTower.spotBuff && killerTower.spotBuff.bossEliteDamageBonus > 0) {
        giantBonusAdd += killerTower.spotBuff.bossEliteDamageBonus;
      }
      if (giantBonusAdd > 0) {
        effectiveAmount = Math.max(1, Math.round(effectiveAmount * (1 + giantBonusAdd)));
      }

      // [폭발 저항(중장갑)]: 광역/범위 공격 피해 45% 감소 (단일 타겟 공격에는 미적용)
      const aoeRes = enemy.aoeResist > 0 ? enemy.aoeResist : (enemy.def && enemy.def.aoeResist > 0 ? enemy.def.aoeResist : 0);
      if (isAoE && !isDoT && aoeRes > 0) {
        effectiveAmount = Math.max(1, Math.round(effectiveAmount * (1 - aoeRes)));
        if (enemy.resistPopupCd <= 0) {
          enemy.resistPopupCd = 1.25;
          this.addFloatingText(enemy.x, enemy.y - enemy.radius - 10, '🛡️폭발저항', '#ffd8a8', false);
        }
      }

      // 보스 액티브 보호막 선흡수
      if (enemy.shieldHp > 0) {
        const absorbed = Math.min(enemy.shieldHp, effectiveAmount);
        enemy.shieldHp -= absorbed;
        effectiveAmount -= absorbed;
        enemy.hitFlash = isDoT ? 0.05 : 0.1;
        if (enemy.shieldHp <= 0) {
          this.addFloatingText(enemy.x, enemy.y - enemy.radius - 14, '💥보호막 파괴!', '#74c0fc', true);
          this.spawnBurst(enemy.x, enemy.y, '#74c0fc', 12);
        }
        if (effectiveAmount <= 0) {
          if (enemy.isBoss) this.updateBossBar();
          return;
        }
      }

      const actualDmg = Math.max(0, Math.min(enemy.hp, effectiveAmount));
      enemy.hp -= actualDmg;
      enemy.hitFlash = isDoT ? 0.05 : 0.1;

      const harvestCashMult = this.activeWaveMods && this.activeWaveMods.has('harvest') ? 1.25 : 1.0;
      const hyobiGoldMult = this.ultGoldDoubleTimer > 0 ? 2.0 : 1.0;
      this.damageCashBank += actualDmg * CONST.DAMAGE_CASH_RATE * harvestCashMult * hyobiGoldMult;
      const earned = Math.floor(this.damageCashBank);
      if (earned >= 1) {
        this.damageCashBank -= earned;
        this.coins += earned;
        if (earned >= 3 || enemy.hp <= 0 || enemy.isBoss) {
          this.addFloatingText(
            enemy.x,
            enemy.y - 12,
            `+${earned}🪙${hyobiGoldMult > 1 ? ' (2×)' : ''}`,
            '#ffea80',
            enemy.isBoss && enemy.hp <= 0
          );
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
        if (!this.simMode && this.stats && this.stats.killsByType) {
          const kb = this.stats.killsByType;
          kb.total = (kb.total || 0) + 1;
          if (enemy.hidden) kb.hidden = (kb.hidden || 0) + 1;
          if (enemy.lead) kb.lead = (kb.lead || 0) + 1;
          if (enemy.flying) kb.flying = (kb.flying || 0) + 1;
          if (enemy.def && enemy.def.isBreaker) kb.breaker = (kb.breaker || 0) + 1;
          if (enemy.isBoss) kb.boss = (kb.boss || 0) + 1;
          this.addHarvestProgress('kills', 1);
          this.checkAchievements('kill');
        }
        this.sound.kill();
        if (enemy.flying) {
          this.sound.balloonPop();
          this.spawnFlyingPopAndFall(enemy);
        }

        this.spawnBurst(enemy.x, enemy.y, enemy.def.color, enemy.isBoss ? 26 : 11);

        if (enemy.def.splitInto) {
          const diff = this.getDifficulty();
          const count = enemy.def.splitCount || 2;
          for (let i = 0; i < count; i++) {
            const offset = (i - (count - 1) / 2) * 11;
            const mini = new Enemy(
              enemy.def.splitInto,
              enemy.pathPoints || this.pathPoints,
              (1 + (this.wave - 1) * 0.08) * diff.hpMult,
              diff.speedMult,
              enemy.wpIndex,
              { x: enemy.x + offset, y: enemy.y + offset * 0.35 },
              Math.max(0, enemy.distTraveled - i * 8),
              () => this.rand(),
              enemy.pathIndex || 0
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
      if (this.simMode) return;
      for (let i = 0; i < count; i++) {
        const a = this.rand() * Math.PI * 2;
        const sp = 35 + this.rand() * 95;
        this.particles.push({
          kind: 'dot',
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 15,
          size: 3 + this.rand() * 4,
          life: 0.35 + this.rand() * 0.25,
          maxLife: 0.55,
          color,
        });
      }
    }

    // 비행 몬스터 격추 시 풍선 '팡!' 파편·충격파 링 + 본체 빠른 추락·페이드아웃 (시각 전용, 판정/보상 지연 0)
    spawnFlyingPopAndFall(enemy) {
      if (this.simMode || !enemy || !enemy.flying) return;
      const metrics = this.renderer && typeof this.renderer.getFlyingBalloonMetrics === 'function'
        ? this.renderer.getFlyingBalloonMetrics(enemy, this.time)
        : {
            bodyY: enemy.y - 21,
            balloons: [{ x: enemy.x, y: enemy.y - enemy.radius - 44, rx: 8.2, ry: 10.2, color: '#ff3b5c', stroke: '#6e0d20' }],
          };

      for (const b of metrics.balloons) {
        // 1) 짧은 원형 충격파(Pop 링) + 코믹 팝 스파크
        this.particles.push({
          kind: 'popRing',
          x: b.x,
          y: b.y,
          startR: 4,
          endR: b.rx * 2.75,
          life: 0.24,
          maxLife: 0.24,
          color: b.color,
          strokeColor: b.stroke || '#ffffff',
        });

        // 2) 풍선 색상 조각 파티클 7개 방사형 파열
        const shardCount = 7;
        for (let i = 0; i < shardCount; i++) {
          const baseAng = (i / shardCount) * Math.PI * 2 + (this.rand() - 0.5) * 0.45;
          const sp = 62 + this.rand() * 78;
          const life = 0.22 + this.rand() * 0.08;
          this.particles.push({
            kind: 'balloonShard',
            x: b.x + Math.cos(baseAng) * 3,
            y: b.y + Math.sin(baseAng) * 3,
            vx: Math.cos(baseAng) * sp,
            vy: Math.sin(baseAng) * sp - 24,
            size: 3.4 + this.rand() * 2.2,
            rot: this.rand() * Math.PI * 2,
            vrot: (this.rand() - 0.5) * 18,
            life,
            maxLife: life,
            color: i === 0 ? '#ffffff' : b.color,
            strokeColor: b.stroke || '#333333',
          });
        }
      }

      // 3) 본체 빠른 추락 & 페이드아웃 (0.24초 · this.enemies와 완전히 분리)
      if (!this.fallingEnemies) this.fallingEnemies = [];
      if (this.fallingEnemies.length >= 40) {
        this.fallingEnemies.shift();
      }
      this.fallingEnemies.push({
        type: enemy.type,
        def: enemy.def,
        x: enemy.x,
        groundY: enemy.y,
        startY: metrics.bodyY,
        radius: enemy.radius,
        facingLeft: Boolean(enemy.facingLeft),
        seed: enemy.seed || 0,
        isBoss: Boolean(enemy.isBoss),
        armorShredded: enemy.armorShredded || 0,
        life: 0.24,
        maxLife: 0.24,
        spinDir: enemy.facingLeft ? -1 : 1,
      });
    }

    addFloatingText(x, y, text, color, big = false) {
      if (this.simMode) return;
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

    syncHipmangiPortraits() {
      const sheet = this.renderer && this.renderer.hipmangi;
      if (!sheet || !sheet.ready) return;

      // 3단계 튜토리얼 안내창: BATTLE READY (portrait_confident)
      const tutUrl = sheet.getDataURL('portrait_confident');
      if (tutUrl && this.el.tutorialHipmangi) {
        this.el.tutorialHipmangi.src = tutUrl;
        this.el.tutorialHipmangi.classList.remove('hidden');
      }

      // 일시정지 모달: TEA BREAK (portrait_relaxing)
      const teaUrl = sheet.getDataURL('portrait_relaxing');
      if (teaUrl && this.el.pauseHipmangi) {
        this.el.pauseHipmangi.src = teaUrl;
        this.el.pauseHipmangi.classList.remove('hidden');
        if (this.el.pauseEmojiFallback) this.el.pauseEmojiFallback.classList.add('hidden');
      }

      // 타이틀 화면 마스코트: 당당한 지휘관 힙망이 (tactical_command)
      const heroUrl = sheet.getDataURL('tactical_command') || sheet.getDataURL('front_idle');
      if (heroUrl && this.el.titleHipmangiImg) {
        this.el.titleHipmangiImg.src = heroUrl;
        this.el.titleHipmangiImg.classList.remove('hidden');
        if (this.el.titleHipmangiFallback) this.el.titleHipmangiFallback.classList.add('hidden');
      }
    }

    showToast(msg, opts = {}) {
      if (this.simMode) return;
      const { warn = false, durationMs = 3100, portrait = null } = opts;
      const sheet = this.renderer && this.renderer.hipmangi;
      const pKey = portrait || (warn ? 'portrait_shocked' : null);
      const pUrl = pKey && sheet && sheet.ready ? sheet.getDataURL(pKey) : null;

      this.el.toast.textContent = '';
      if (pUrl) {
        const img = document.createElement('img');
        img.className = 'toast-hipmangi';
        img.src = pUrl;
        img.alt = '힙망이 경고';
        this.el.toast.appendChild(img);
        const span = document.createElement('span');
        span.textContent = msg;
        this.el.toast.appendChild(span);
        this.el.toast.classList.add('has-hipmangi');
      } else {
        this.el.toast.textContent = msg;
        this.el.toast.classList.remove('has-hipmangi');
      }

      this.el.toast.classList.toggle('warn-banner', Boolean(warn));
      this.el.toast.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.el.toast.classList.add('hidden');
        this.el.toast.classList.remove('warn-banner', 'has-hipmangi');
      }, durationMs);
    }

    updateHUD() {
      if (this.simMode) return;
      const diff = this.getDifficulty();
      this.el.lives.textContent = this.lives;
      this.el.coins.textContent = this.coins;
      this.el.wave.textContent = this.wave;
      this.el.waveMax.textContent = this.endlessMode ? '/∞' : `/${this.getMaxWaves()}`;
      this.el.mapCornerBadge.textContent = this.isBlitzRun()
        ? `${this.mapDef.icon} ${this.mapDef.name} · ⚡ 번개(${diff.koName || diff.name})`
        : `${this.mapDef.icon} ${this.mapDef.name} · ${diff.name}`;

      const totalTowers = this.towers.length;
      const atGlobalLimit = totalTowers >= CONST.MAX_TOTAL_TOWERS;
      this.el.towerCount.textContent = `${totalTowers}/${CONST.MAX_TOTAL_TOWERS}`;
      this.el.limitPill.classList.toggle('at-limit', atGlobalLimit);
      this.el.shopTotalLimit.textContent = `${totalTowers} / ${CONST.MAX_TOTAL_TOWERS}`;
      this.el.shopTotalLimit.classList.toggle('at-limit', atGlobalLimit);

      if (this.el.hudWaveMods && WAVE_MODS) {
        const modArr = this.activeWaveMods ? [...this.activeWaveMods] : [];
        if (modArr.length > 0 && this.waveActive) {
          this.el.hudWaveMods.classList.remove('hidden');
          this.el.hudWaveMods.innerHTML = modArr
            .map((mId) => {
              const m = WAVE_MODS[mId];
              if (!m) return '';
              return `<span class="wave-mod-badge" style="background:${m.color}" title="${m.desc}">${m.emoji} ${m.name}</span>`;
            })
            .join('');
        } else {
          this.el.hudWaveMods.classList.add('hidden');
          this.el.hudWaveMods.innerHTML = '';
        }
      }

      let urgent = false;
      if (this.wave === 0) {
        this.el.timer.textContent = '대기';
      } else if (this.waveActive) {
        if (this.hasNextWave()) {
          this.el.timer.textContent = formatTimer(this.waveTimer);
          urgent = this.waveTimer <= 5;
        } else {
          this.el.timer.textContent = '최종';
        }
      } else if (this.hasNextWave() && this.intermissionTimer > 0) {
        this.el.timer.textContent = formatTimer(this.intermissionTimer);
        urgent = this.intermissionTimer <= 3;
      } else {
        this.el.timer.textContent = '완료';
      }
      this.el.timerPill.classList.toggle('urgent', urgent);

      const showSkipInSlot = this.waveActive && this.hasNextWave();
      this.el.btnWave.classList.toggle('hidden', showSkipInSlot);
      this.el.btnSkip.classList.toggle('hidden', !showSkipInSlot);

      if (this.waveActive) {
        this.el.btnWave.disabled = true;
        this.el.btnWave.textContent = '⚔️ 방어중';
      } else if (!this.hasNextWave()) {
        this.el.btnWave.disabled = true;
        this.el.btnWave.textContent = '🏁 완료';
      } else {
        this.el.btnWave.disabled = false;
        this.el.btnWave.textContent = this.wave === 0 ? '▶ 시작' : `▶ W${this.wave + 1}`;
      }

      if (!this.waveActive || !this.hasNextWave()) {
        this.el.btnSkip.disabled = true;
        this.el.btnSkip.textContent = '⏭️ 스킵';
      } else if (this.canSkipWave()) {
        const bonus = this.getCurrentSkipBonus();
        this.el.btnSkip.disabled = false;
        this.el.btnSkip.textContent = `⏭️ +${bonus}🪙`;
      } else {
        const waitSec = Math.max(1, Math.ceil(this.skipUnlockDelay - this.waveElapsed));
        this.el.btnSkip.disabled = true;
        this.el.btnSkip.textContent = `⏭️ ${waitSec}초`;
      }

      // 첫 번째 메인 스킬 슬롯: 선택된 지휘관 고유 궁극기 동적 표시
      const curCmd = this.getCommander();
      const curUlt = curCmd.ultimate;
      if (this.el.skillSpaIcon) this.el.skillSpaIcon.textContent = curUlt.icon;
      if (this.el.skillSpaLabel) {
        const usesTag = curUlt.maxUses ? `(${this.ultUsesLeft ?? curUlt.maxUses})` : '';
        this.el.skillSpaLabel.textContent = `${curUlt.name.replace(/\s+/g, '')}${usesTag}`;
      }
      if (this.el.btnSkillSpa) {
        if (curUlt.btnGradient) this.el.btnSkillSpa.style.background = curUlt.btnGradient;
        this.el.btnSkillSpa.title = `[${curCmd.name}] ${curUlt.name}: ${curUlt.desc} (Space)`;
      }

      const ultExhausted = this.ultUsesLeft !== null && this.ultUsesLeft <= 0;
      const ultRunning = (this.ultActiveTimer || 0) > 0;
      this.el.btnSkillSpa.classList.toggle('ult-exhausted', ultExhausted);
      this.el.btnSkillSpa.classList.toggle('ult-active', ultRunning);
      if (ultExhausted) {
        this.el.btnSkillSpa.classList.add('cooldown');
        this.el.skillSpaCd.textContent = '0회';
      } else if (ultRunning) {
        this.el.btnSkillSpa.classList.add('cooldown');
        this.el.skillSpaCd.textContent = `${Math.ceil(this.ultActiveTimer)}s`;
      } else if (this.spaCooldown > 0) {
        this.el.btnSkillSpa.classList.add('cooldown');
        this.el.skillSpaCd.textContent = `${Math.ceil(this.spaCooldown)}s`;
      } else {
        this.el.btnSkillSpa.classList.remove('cooldown');
        this.el.skillSpaCd.textContent = '준비';
      }

      if (this.pagodaCooldown > 0) {
        this.el.btnSkillPagoda.classList.add('cooldown');
        this.el.skillPagodaCd.textContent = `${Math.ceil(this.pagodaCooldown)}s`;
      } else {
        this.el.btnSkillPagoda.classList.remove('cooldown');
        this.el.skillPagodaCd.textContent = '준비';
      }

      this.updateShopHighlight();
      if (this.selectedTower) {
        const upCost = this.selectedTower.getUpgradeCost();
        if (upCost > 0) {
          this.el.btnUpgrade.disabled = this.coins < upCost;
        } else if (this.el.inspEvoBox && !this.el.inspEvoBox.classList.contains('hidden')) {
          const evos = this.selectedTower.getDef().evolutions || [];
          const btns = this.el.inspEvoBox.querySelectorAll('.evo-choice-btn');
          btns.forEach((b, idx) => {
            if (evos[idx]) b.disabled = this.coins < evos[idx].cost;
          });
        }
      }
      if (this.selectedObstacle && this.el.btnObstacleClear) {
        const obs = this.selectedObstacle;
        const canAfford = this.coins >= obs.clearCost;
        this.el.btnObstacleClear.disabled = !canAfford;
        this.el.btnObstacleClear.textContent = canAfford
          ? `⛏️ ${obs.clearCost} 골드로 지형 개척 (철거)`
          : `🪙 ${obs.clearCost - this.coins} 골드 부족 (필요 ${obs.clearCost})`;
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
        const effCost = this.getEffectiveTowerCost(id);

        if (countEl) countEl.textContent = `${curCount}/${def.maxCount}`;
        const costEl = btn.querySelector('.shop-cost');
        if (costEl) {
          costEl.textContent = effCost < def.cost ? `🏷️${effCost}` : `🪙${effCost}`;
        }
        const isDraggingThis = Boolean(this.dragState && this.dragState.active && this.dragState.towerId === id);
        btn.classList.toggle('selected', this.placingType === id);
        btn.classList.toggle('dragging', isDraggingThis);
        btn.classList.toggle('at-limit', limitReached);
        btn.classList.toggle('cant-afford', !limitReached && this.coins < effCost);
      }
      this.renderPlacementPreview();
    }

    renderPlacementPreview() {
      const box = this.el && this.el.placePreviewHud;
      const cancelBtn = this.el && this.el.btnCancelPlace;
      const dragHint = this.el && this.el.dockDragHint;
      const activeType = (this.dragState && this.dragState.active) ? this.dragState.towerId : this.placingType;
      const show = Boolean(activeType && TOWERS[activeType] && !this.inLobby && !this.gameOver);

      if (cancelBtn) cancelBtn.classList.toggle('hidden', !show);
      if (dragHint) dragHint.classList.toggle('hidden', show);

      if (!box) return;
      if (!show) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
      }

      const def = TOWERS[activeType];
      const lv1 = (Array.isArray(def.levels) && def.levels[0]) || {};
      const allLvs = Array.isArray(def.levels) ? def.levels : [lv1];
      const effCost = this.getEffectiveTowerCost(activeType);
      const cantAfford = this.coins < effCost;

      const famName = def.family && TOWER_FAMILIES && TOWER_FAMILIES[def.family]
        ? `${def.family} ${TOWER_FAMILIES[def.family]}`
        : (def.family || '');
      const famHtml = famName ? `<span class="pp-fam-badge fam-${def.family}">${this.escapeHtml(famName)}</span>` : '';
      const tagsHtml = Array.isArray(def.tags)
        ? def.tags.slice(0, 2).map((tk) => `<span class="pp-tag-chip">${this.escapeHtml(tk)}</span>`).join('')
        : '';

      // 핵심 능력/상성 하이라이트 배지 (최대 3개, 0.5초 스캔용)
      const traits = [];
      const findLv = (pred) => {
        for (let i = 0; i < allLvs.length; i++) {
          if (pred(allLvs[i])) return i + 1;
        }
        return 0;
      };
      if (def.isFarm) {
        traits.push('💰 매 웨이브 고정 수입');
      } else if (def.isSupport) {
        if (lv1.fireRateBuff) traits.push(`🥁 주변 공속 +${Math.round(lv1.fireRateBuff * 100)}%`);
        if (lv1.discountBuff) traits.push(`🏷️ 업글 -${Math.round(lv1.discountBuff * 100)}%`);
        if (lv1.aura && lv1.aura.enemySlow) traits.push(`❄️ 오라 둔화 ${Math.round((1 - lv1.aura.enemySlow) * 100)}%`);
        if (findLv((l) => l.decamoAura)) traits.push('👁️ 은신 해제 오라');
        if (findLv((l) => l.shredAura)) traits.push('💔 방어 파쇄 오라');
        if (lv1.summon) traits.push('🐉 소환·관통');
        if (traits.length === 0) traits.push(`✨ ${def.role || '특수 서포트'}`);
      } else {
        const isLv1AoE = (lv1.splash || 0) > 0;
        const aoeCap = typeof CONST.AOE_MAX_TARGETS === 'number' ? CONST.AOE_MAX_TARGETS : 6;
        const bossBonusPct = Math.round((typeof CONST.SINGLE_BOSS_ELITE_BONUS === 'number' ? CONST.SINGLE_BOSS_ELITE_BONUS : 0.35) * 100);
        if (isLv1AoE) {
          traits.push({ text: `💥 최대 ${aoeCap}기 타격`, cls: 'aoe-cap' });
        } else {
          traits.push({ text: `🎯 보스 추가 피해 +${bossBonusPct}%`, cls: 'boss-killer' });
        }

        const lpLv = findLv((l) => l.leadPierce || l.armorPierce);
        const flyLv = findLv((l) => l.flyingDetect);
        const hidLv = findLv((l) => l.hiddenDetect);
        const slowLv = findLv((l) => l.slowFactor && l.slowFactor < 1);
        const splashLv = findLv((l) => (l.splash || 0) > 0);
        const burnLv = findLv((l) => (l.burnDps || 0) > 0);
        const stunLv = findLv((l) => (l.stunChance || 0) > 0);

        if (lpLv === 1) traits.push('🛡️ 강철·중장갑 관통');
        else if (lpLv > 1 && def.family === 'C') traits.push(`🛡️ 강철 관통(Lv.${lpLv})`);
        if (slowLv === 1) traits.push('❄️ 범위 둔화');
        else if (splashLv === 1) traits.push('💥 광역 폭발');
        if (flyLv === 1 && hidLv === 1) traits.push('👁️ 은신 감지 · 🦇 대공 가능');
        else {
          if (flyLv === 1) traits.push('🦇 대공 가능');
          if (hidLv === 1) traits.push('👁️ 은신 감지');
        }
        if (traits.length < 3 && burnLv > 0) traits.push(burnLv === 1 ? '🔥 화상 도트' : `🔥 화상(Lv.${burnLv})`);
        if (traits.length < 3 && stunLv > 0) traits.push(stunLv === 1 ? '💫 충격 기절' : `💫 기절(Lv.${stunLv})`);
        if (traits.length < 3 && (lv1.fireRate || 0) >= 1.4 && !isLv1AoE) traits.push('⚡ 고속 연사');
        if (traits.length < 3 && flyLv > 1) traits.push(`🦇 대공(Lv.${flyLv})`);
        if (traits.length < 3 && hidLv > 1) traits.push(`👁️ 은신(Lv.${hidLv})`);
      }

      let statsText = '';
      if (def.isFarm) {
        statsText = `💰 수입 +${lv1.income || 0}🪙/W · 🗼 최대 ${def.maxCount}기`;
      } else if (def.isSupport) {
        const parts = [];
        if (lv1.fireRateBuff) parts.push(`🥁 공속 +${Math.round(lv1.fireRateBuff * 100)}%`);
        if (lv1.discountBuff) parts.push(`🏷️ 할인 -${Math.round(lv1.discountBuff * 100)}%`);
        if (lv1.aura && lv1.aura.enemySlow) parts.push(`❄️ 둔화 ${Math.round((1 - lv1.aura.enemySlow) * 100)}%`);
        if (lv1.range) parts.push(`🎯 반경 ${lv1.range}`);
        statsText = parts.join(' · ') || `🎯 반경 ${lv1.range || 0}`;
      } else {
        const isLv1AoE = (lv1.splash || 0) > 0;
        const aoeRateMult = isLv1AoE ? (typeof CONST.AOE_FIRE_RATE_MULT === 'number' ? CONST.AOE_FIRE_RATE_MULT : 0.85) : 1;
        const dispRate = (lv1.fireRate || 0) * aoeRateMult;
        statsText = `⚔️ 공격력 ${lv1.damage || 0} · 🎯 사거리 ${lv1.range || 0} · ⏱️ 공속 ${dispRate.toFixed(2)}/s`;
      }

      const costText = cantAfford ? `🪙 ${effCost} (부족)` : `🪙 ${effCost}`;
      const traitsHtml = traits
        .slice(0, 3)
        .map((t) => {
          const text = typeof t === 'string' ? t : t.text;
          const extraCls = typeof t === 'object' && t.cls ? ` ${t.cls}` : '';
          return `<span class="pp-trait-pill${extraCls}">${this.escapeHtml(text)}</span>`;
        })
        .join('');

      const hoverTile = (this.dragState && this.dragState.active && this.dragState.tile)
        ? this.dragState.tile
        : this.hoverTile;
      const hoverSpot = hoverTile ? this.getActiveSpecialSpot(hoverTile.col, hoverTile.row) : null;
      const hoverObs = hoverTile ? this.getUnclearedObstacleAt(hoverTile.col, hoverTile.row) : null;
      const hoverObsIcon = hoverObs
        ? (hoverObs.icon || (OBSTACLE_THEMES && OBSTACLE_THEMES[hoverObs.theme] && OBSTACLE_THEMES[hoverObs.theme].icon) || '⛏️')
        : '⛏️';
      const spotBannerHtml = hoverSpot
        ? `<div class="pp-spot-banner${hoverSpot.type === 'royal' || hoverSpot.legendary ? ' royal' : ''}">✨ ${hoverSpot.icon} <strong>${this.escapeHtml(hoverSpot.name)}</strong> 버프 적용: ${this.escapeHtml(hoverSpot.desc)}</div>`
        : hoverObs
          ? `<div class="pp-spot-banner">${hoverObsIcon} <strong>${this.escapeHtml(hoverObs.name)}</strong> · 클릭 후 🪙${hoverObs.clearCost}로 개척 시 ${hoverObs.rewardSpot ? `${hoverObs.rewardSpot.icon} ${this.escapeHtml(hoverObs.rewardSpot.desc)}` : '타워 배치 구역 개방'}</div>`
          : '';

      box.innerHTML = `
        <div class="pp-row pp-row-top">
          <div class="pp-identity">
            <span class="pp-icon" style="background:${def.bgColor}">${renderTowerIcon(activeType, 'tower-svg-inline', def.emoji)}</span>
            <strong class="pp-name">${this.escapeHtml(def.name)}</strong>
            ${famHtml}
            ${tagsHtml}
          </div>
          <span class="pp-cost${cantAfford ? ' cant-afford' : ''}">${costText}</span>
        </div>
        <div class="pp-row pp-row-bottom">
          <div class="pp-traits">${traitsHtml}</div>
          <span class="pp-stats">${statsText}</span>
          <span class="pp-cancel-hint">ESC·우클릭 취소</span>
        </div>
        ${spotBannerHtml}
      `;
      box.classList.remove('hidden');
    }

    renderInspectorCommanderInfo() {
      if (!this.el || !this.el.inspEmpty) return;
      const cmd = this.getCommander();
      if (!cmd) return;
      if (this.el.inspCmdName) this.el.inspCmdName.textContent = cmd.name;
      if (this.el.inspCmdRole) this.el.inspCmdRole.textContent = cmd.role || '';
      if (this.el.inspCmdAvatar) {
        let portraitUrl = null;
        if (cmd.id === 'hipmangi') {
          const sheet = this.renderer && this.renderer.hipmangi;
          if (sheet && sheet.ready) portraitUrl = sheet.getDataURL('portrait_confident') || sheet.getDataURL('front_idle');
        } else if (CommanderArt && typeof CommanderArt.getPortraitUrl === 'function') {
          portraitUrl = CommanderArt.getPortraitUrl(cmd.id);
        }
        this.el.inspCmdAvatar.innerHTML = portraitUrl
          ? `<img src="${portraitUrl}" alt="${cmd.name}" />`
          : `<span>${cmd.emoji || '📣'}</span>`;
      }
      if (this.el.inspCmdPassive) {
        this.el.inspCmdPassive.innerHTML = `<strong>✨ 지휘 오라</strong><br/>${cmd.passiveDesc || ''}`;
      }
      if (this.el.inspCmdUlt && cmd.ultimate) {
        const u = cmd.ultimate;
        const limitTxt = u.maxUses ? ` · 판당 ${u.maxUses}회` : '';
        this.el.inspCmdUlt.innerHTML = `<strong>${u.icon} [${u.name}]</strong> (쿨 ${u.cooldown}초${limitTxt})<br/>${u.desc || ''}`;
      }
    }

    updateInspector() {
      const t = this.selectedTower;
      if (!t) {
        this.el.inspBox.classList.add('is-empty', 'hidden');
        this.renderInspectorCommanderInfo();
        return;
      }

      this.el.inspBox.classList.remove('is-empty', 'hidden');

      const def = t.getDef();
      const stats = t.getStats();
      const next = t.getNextStats();
      const upCost = t.getUpgradeCost();
      const baseCost = t.getBaseUpgradeCost();

      const maxIdx = def.levels.length - 1;
      const maxDisp = def.levels.length;
      const displayLv = t.level + 1;
      const evo = t.getEvolution();

      this.el.inspEmoji.innerHTML = renderTowerIcon(t.type, 'tower-svg-insp', def.emoji);
      this.el.inspName.textContent = evo ? evo.name : def.name;
      this.el.inspLevel.textContent = evo
        ? `✨ 진화 MAX`
        : t.level >= maxIdx
          ? `Lv.${maxDisp} MAX`
          : `Lv.${displayLv} / ${maxDisp}`;
      this.el.inspRole.textContent = evo ? `${def.name} 진화 · ${def.role}` : def.role;

      const chips = [];
      if (evo) chips.push({ text: `✨ ${evo.name}`, cls: 'unlock' });
      if (t.stunTimer > 0) chips.push({ text: `⚡ 기절 (${t.stunTimer.toFixed(1)}s)`, cls: 'unlock' });
      if (!t.isNonCombat()) {
        if (t.isAoEAttack()) {
          const cap = typeof CONST.AOE_MAX_TARGETS === 'number' ? CONST.AOE_MAX_TARGETS : 6;
          chips.push({
            text: `💥 최대 ${cap}기 타격`,
            cls: 'aoe-cap',
            title: `폭발 중심 반경 50% 이내 100% 피해 · 바깥쪽 60% 피해 (최대 ${cap}마리)`,
          });
        } else {
          const pct = Math.round((typeof CONST.SINGLE_BOSS_ELITE_BONUS === 'number' ? CONST.SINGLE_BOSS_ELITE_BONUS : 0.35) * 100);
          chips.push({
            text: `🎯 보스 추가 피해 +${pct}%`,
            cls: 'boss-killer',
            title: `거대 표적 추격: 보스·중장갑/강철 대상 최종 피해량 +${pct}%`,
          });
        }
      }
      if (t.spotBuff && !t.isNonCombat()) {
        chips.push({
          text: `${t.spotBuff.icon} ${t.spotBuff.name} (${t.spotBuff.desc})`,
          cls: t.spotBuff.type === 'royal' || t.spotBuff.legendary ? 'spot-buff royal' : 'spot-buff',
        });
      }
      if (t.commanderAuraActive && !t.isNonCombat()) {
        const activeCmd = this.getCommander();
        const cmdParts = [];
        if (t.commanderDmgBuff > 0) cmdParts.push(`공격력 +${Math.round(t.commanderDmgBuff * 100)}%`);
        if (t.commanderBuff > 0) cmdParts.push(`공속 +${Math.round(t.commanderBuff * 100)}%`);
        if (t.commanderRangeBuff > 0) cmdParts.push(`사거리 +${Math.round(t.commanderRangeBuff * 100)}%`);
        if (t.commanderHiddenDetect) cmdParts.push('은신감지');
        if (cmdParts.length === 0) cmdParts.push('기절회복 2배');
        chips.push({
          text: `${(activeCmd && activeCmd.emoji) || '✨'} ${(activeCmd && activeCmd.name) || '지휘관'} 오라 지속 (${cmdParts.join(' · ')})`,
          cls: 'commander-buff',
          title: '지휘관 패시브 오라(반경 115px) 지속 버프 적용 중',
        });
      }
      if ((t.ultDmgBuff > 0 || t.ultFireRateBuff > 0 || t.ultArmorPierce) && !t.isNonCombat()) {
        const ultParts = [];
        if (t.ultDmgBuff > 0) ultParts.push(`공격력 +${Math.round(t.ultDmgBuff * 100)}%`);
        if (t.ultFireRateBuff > 0) ultParts.push(`공속 +${Math.round(t.ultFireRateBuff * 100)}%`);
        if (t.ultArmorPierce) ultParts.push('장갑무시');
        chips.push({
          text: `🔥 지휘관 궁극기 (${ultParts.join(' · ')})`,
          cls: 'commander-buff',
        });
      }
      if (t.onCliff && !t.isNonCombat()) chips.push({ text: '⛰️ 고지대(+10%)', cls: 'unlock' });
      if (!t.isNonCombat() && t.hasFlyingDetect()) chips.push({ text: '🪽 대공', cls: '' });
      if (!t.isNonCombat() && t.hasHiddenDetect()) {
        chips.push({
          text: t.commanderHiddenDetect && !stats.hiddenDetect
            ? '👁️ 은신(지휘관 오라)'
            : t.sharedHiddenDetect && !stats.hiddenDetect
              ? '👁️ 은신(버프)'
              : '👁️ 은신감지',
          cls: 'unlock',
        });
      }
      if (!t.isNonCombat() && t.hasLeadPierce()) chips.push({ text: '⚙️ 강철 관통', cls: 'unlock' });
      if (!t.isNonCombat() && t.hasArmorPierce()) chips.push({ text: '🛡️ 방어관통', cls: '' });
      if (stats.decamoAura) chips.push({ text: '👁️ 은신 영구해제(Decamo)', cls: 'unlock' });
      if (stats.shredAura) chips.push({ text: `💔 방어파쇄 -${Math.round(stats.shredAura * 100)}%`, cls: 'unlock' });
      if (stats.shredOnHit) chips.push({ text: `💔 적중 방어-${Math.round(stats.shredOnHit * 100)}%`, cls: 'unlock' });
      if (stats.burnDps) chips.push({ text: `🔥 화상 ${stats.burnDps}/s`, cls: 'unlock' });
      if (stats.burstCount && stats.burstCount > 1) chips.push({ text: `⚡ ${stats.burstCount}연사`, cls: 'unlock' });
      if (t.fireRateBuff > 0 && !t.isNonCombat()) chips.push({ text: `🥁 공속 +${Math.round(t.fireRateBuff * 100)}%`, cls: 'buff' });
      if (t.rangeBuff > 0 && !t.isNonCombat()) chips.push({ text: `📡 사거리 +${Math.round(t.rangeBuff * 100)}%`, cls: 'buff' });
      if (t.discountBuff > 0) chips.push({ text: `🏷️ 업글 -${Math.round(t.discountBuff * 100)}%`, cls: 'buff' });

      // 전투 타워 취약/상성(카운터) 안내 칩: 현재 약한 속성 + 미래 해금 레벨 표시
      if (!t.isNonCombat()) {
        const findUnlockLv = (pred) => {
          for (let i = t.level + 1; i < def.levels.length; i++) {
            if (pred(def.levels[i])) return i + 1;
          }
          return 0;
        };
        if (!t.hasLeadPierce() && !t.hasArmorPierce()) {
          const lv = findUnlockLv((lvDef) => lvDef.leadPierce || lvDef.armorPierce);
          chips.push({
            text: lv ? `⚠️ 장갑·강철 취약 (Lv.${lv} 해금)` : '⚠️ 장갑·강철 취약',
            cls: 'weak',
          });
        }
        if (!t.hasHiddenDetect()) {
          const lv = findUnlockLv((lvDef) => lvDef.hiddenDetect);
          chips.push({
            text: lv ? `⚠️ 은신 불가 (Lv.${lv} 해금)` : '⚠️ 은신 감지 불가',
            cls: 'weak',
          });
        }
        if (!t.hasFlyingDetect()) {
          const lv = findUnlockLv((lvDef) => lvDef.flyingDetect);
          chips.push({
            text: lv ? `⚠️ 비행 불가 (Lv.${lv} 해금)` : '⚠️ 비행 공격 불가',
            cls: 'weak',
          });
        }
      }

      const activeSeason = this.getActiveSeason();
      if (activeSeason && activeSeason.themeTag && Array.isArray(def.tags) && def.tags.includes(activeSeason.themeTag)) {
        chips.push({
          text: `🎉 ${activeSeason.themeTag} 시즌 +${Math.round((activeSeason.buffPct || 0) * 100)}%`,
          cls: 'season-buff',
        });
      }

      this.el.inspBadges.innerHTML = '';
      if (chips.length > 0) {
        this.el.inspBadges.classList.remove('hidden');
        for (const c of chips) {
          const span = document.createElement('span');
          span.className = `trait-chip ${c.cls}`;
          span.textContent = c.text;
          if (c.title) span.title = c.title;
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
        if (t.type === 'support' || t.type === 'spa') {
          this.el.inspStat1Label.textContent = '공속 버프';
          this.el.inspDmg.textContent = `+${Math.round((stats.fireRateBuff || 0) * 100)}%`;
          this.el.inspStat2Label.textContent = t.type === 'spa' ? '적 둔화' : '업글 할인';
          this.el.inspRange.textContent = t.type === 'spa'
            ? `${Math.round((1 - (stats.aura && stats.aura.enemySlow ? stats.aura.enemySlow : 1)) * 100)}%`
            : `-${Math.round((stats.discountBuff || 0) * 100)}%`;
          this.el.inspStat3Label.textContent = '오라 반경';
          this.el.inspRate.textContent = `${t.getRange()}`;
          this.el.inspStat4Label.textContent = '적용 아군';
          this.el.inspKills.textContent = `${t.affectedCount}기`;
          this.el.targetModeRow.classList.add('hidden');
          if (t.type === 'support') {
            const rangeTxt = stats.rangeBuff ? ` · 사거리 +${Math.round(stats.rangeBuff * 100)}%` : '';
            const hidTxt = stats.shareHiddenDetect ? ' · 은신 감지 공유' : '';
            this.el.inspSpecial.textContent = `동일 버프 중복 불가(최고치 1개 적용)${rangeTxt}${hidTxt}`;
          } else {
            this.el.inspSpecial.textContent = def.special;
          }
        } else {
          this.el.inspStat1Label.textContent = '유형';
          this.el.inspDmg.textContent = stats.summon ? '소환' : '특수 오라';
          this.el.inspStat2Label.textContent = '효과 반경';
          this.el.inspRange.textContent = `${stats.range}`;
          this.el.inspStat3Label.textContent = '전투 여부';
          this.el.inspRate.textContent = '비전투';
          this.el.inspStat4Label.textContent = '설치 한도';
          this.el.inspKills.textContent = `${this.getTowerCountByType(t.type)}/${def.maxCount}`;
          this.el.targetModeRow.classList.add('hidden');
          this.el.inspSpecial.textContent = def.special;
        }
      } else {
        const rate = t.getEffectiveFireRate();
        this.el.inspStat1Label.textContent = '공격력';
        this.el.inspDmg.textContent = `${t.getEffectiveDamage()}`;
        this.el.inspStat2Label.textContent = '사거리';
        this.el.inspRange.textContent = `${t.getRange()}`;
        this.el.inspStat3Label.textContent = '공격속도';
        this.el.inspRate.textContent = `${rate.toFixed(2)}/s`;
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
          const sp = stats.splash ? `폭발 반경 ${stats.splash} (강철/방어 관통)` : '단일 강타 (Lv.3 강철 관통)';
          const st = stats.stunChance ? ` · 기절 ${Math.round(stats.stunChance * 100)}%` : '';
          specialText = `${sp}${st}`;
        } else if (t.type === 'redginseng') {
          specialText = `사포닌 강철/방어 완전 관통 · 폭발 반경 ${stats.splash}${stats.burstCount > 1 ? ' · 2연발' : ''}`;
        }
        this.el.inspSpecial.textContent = specialText;
      }

      if (next) {
        const parts = [];
        if (def.isFarm) {
          parts.push(`수입 ${stats.income}→${next.income}🪙`);
        } else if (def.isSupport) {
          if (typeof next.fireRateBuff === 'number') parts.push(`공속 +${Math.round(next.fireRateBuff * 100)}%`);
          if (typeof next.discountBuff === 'number' && next.discountBuff > 0) parts.push(`할인 -${Math.round(next.discountBuff * 100)}%`);
          parts.push(`반경 ${next.range}`);
        } else {
          parts.push(`공격 ${stats.damage}→${next.damage}`);
          parts.push(`사거리 ${stats.range}→${next.range}`);
          parts.push(`공속 ${stats.fireRate}→${next.fireRate}`);
        }
        const statLine = `<div class="insp-next-stats"><strong>다음 Lv.${displayLv + 1}</strong> · ${parts.join(' / ')}</div>`;
        const unlockLine = next.unlockNote
          ? `<div class="insp-next-unlock">🔓 해금: ${next.unlockNote}</div>`
          : '';
        this.el.inspNext.innerHTML = `${statLine}${unlockLine}`;
        this.el.inspNext.classList.remove('hidden');
      } else {
        this.el.inspNext.classList.add('hidden');
      }

      if (evo) {
        this.el.inspSpecial.textContent = `✨ 진화 효과: ${evo.desc}`;
      }

      if (this.el.inspEvoBox) {
        const evos = Array.isArray(def.evolutions) ? def.evolutions : [];
        if (t.level >= maxIdx && evos.length > 0 && !t.branch) {
          this.el.inspEvoBox.classList.remove('hidden');
          this.el.inspEvoBox.innerHTML = `<div class="insp-evo-title">✨ Lv.6 진화 분기 선택 (판 내 유지)</div>`;
          for (const opt of evos) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'action-btn evo-choice-btn';
            btn.disabled = this.coins < opt.cost;
            btn.innerHTML = `
              <div class="evo-btn-top"><span>✨ ${opt.name}</span><span>🪙 ${opt.cost}</span></div>
              <div class="evo-btn-desc">${opt.desc}</div>
            `;
            btn.addEventListener('click', () => this.evolveTower(opt.id));
            this.el.inspEvoBox.appendChild(btn);
          }
        } else {
          this.el.inspEvoBox.classList.add('hidden');
          this.el.inspEvoBox.innerHTML = '';
        }
      }

      this.el.btnTargetMode.textContent = t.getTargetMode().label;
      const isFreeFullRefund = !this.simMode && this.freeRefundSalesLeft > 0 && this.hasMasterPerk('eco_sell_refund');
      const dispSellVal = isFreeFullRefund
        ? Math.max(0, Math.round(t.totalSpent || 0))
        : t.getSellValue(this.getResearchBonuses().sellRateAdd, this.getBaseSellRate());
      this.el.inspSellVal.textContent = isFreeFullRefund ? `${dispSellVal} ♻️100%` : String(dispSellVal);

      if (upCost > 0) {
        this.el.btnUpgrade.disabled = this.coins < upCost;
        this.el.btnUpgrade.classList.remove('maxed');
        const discountTag = upCost < baseCost ? ` (-${Math.round(t.discountBuff * 100)}%)` : '';
        this.el.btnUpgrade.innerHTML = `⬆️ Lv.${displayLv + 1} <span>🪙 ${upCost}${discountTag}</span>`;
      } else {
        this.el.btnUpgrade.disabled = true;
        this.el.btnUpgrade.classList.add('maxed');
        this.el.btnUpgrade.innerHTML = `⭐ Lv.${maxDisp} MAX 달성`;
      }
    }

    updateWavePreview() {
      if (this.waveActive || !this.hasNextWave()) {
        this.el.wavePreview.classList.add('hidden');
        return;
      }

      const nextWaveDef = getWaveDef(this.wave + 1, this.selectedDifficultyId, this.waveModScheduleOverride);
      const counts = {};
      for (const g of nextWaveDef.groups) {
        counts[g.type] = (counts[g.type] || 0) + g.count;
      }

      this.el.wavePreviewList.innerHTML = '';

      // 핵심 상성 위협 힌트 배지 (불합리함 방지 · 사전 카운터 안내)
      let totalWaveCount = 0;
      let hasArmorThreat = false;
      let hasHiddenThreat = false;
      let hasFlyingThreat = false;
      let hasBreakerThreat = false;
      let hasBossThreat = false;
      for (const [type, count] of Object.entries(counts)) {
        const def = ENEMIES[type];
        if (!def) continue;
        totalWaveCount += count;
        if (def.armored || def.lead) hasArmorThreat = true;
        if (def.hidden) hasHiddenThreat = true;
        if (def.flying) hasFlyingThreat = true;
        if (def.isBreaker) hasBreakerThreat = true;
        if (def.isBoss) hasBossThreat = true;
      }
      const hasSwarmThreat = Boolean(nextWaveDef.isSwarm || hasBreakerThreat || totalWaveCount >= 22);
      const hintBadges = [];
      if (hasBossThreat) hintBadges.push({ cls: 'hint-boss', text: '👑 보스 포효 (스파 해제 대비)' });
      if (hasArmorThreat) hintBadges.push({ cls: 'hint-armor', text: '🛡️ 중장갑 (C관통 필수)' });
      if (hasHiddenThreat) hintBadges.push({ cls: 'hint-hidden', text: '👻 은신 (D감지 필수)' });
      if (hasSwarmThreat) hintBadges.push({ cls: 'hint-swarm', text: '🐝 군집물량 (B광역 필수)' });
      if (hasFlyingThreat) hintBadges.push({ cls: 'hint-flying', text: '🎈 비행 (풍선 부유 · D대공 필수)' });

      for (const hb of hintBadges) {
        const hChip = document.createElement('span');
        hChip.className = `preview-chip preview-hint-chip ${hb.cls}`;
        hChip.textContent = hb.text;
        this.el.wavePreviewList.appendChild(hChip);
      }

      if (Array.isArray(nextWaveDef.mods) && nextWaveDef.mods.length > 0 && WAVE_MODS) {
        for (const mId of nextWaveDef.mods) {
          const m = WAVE_MODS[mId];
          if (!m) continue;
          const mChip = document.createElement('span');
          mChip.className = 'preview-chip wave-mod-chip';
          mChip.style.background = m.color;
          mChip.style.color = '#fff';
          mChip.title = m.desc;
          mChip.textContent = `${m.emoji} ${m.name}`;
          this.el.wavePreviewList.appendChild(mChip);
        }
      }
      for (const [type, count] of Object.entries(counts)) {
        const def = ENEMIES[type];
        const tags = [];
        if (def.hidden) tags.push('은신');
        if (def.lead) tags.push('강철');
        if (def.flying) tags.push('🎈비행');
        if (def.defense) tags.push(`방어${Math.round(def.defense * 100)}%`);
        if (def.aoeResist > 0) tags.push('🛡️폭발저항');
        if (def.spreadRunner) tags.push('💨분산질주');
        if (def.isBreaker) tags.push('3분열');
        const tagText = tags.length > 0 ? ` [${tags.join('·')}]` : '';

        const chip = document.createElement('span');
        chip.className = 'preview-chip';
        chip.textContent = `${def.emoji} ${def.name} ×${count}${tagText}`;
        this.el.wavePreviewList.appendChild(chip);
      }
      this.el.wavePreview.classList.remove('hidden');

      // 은신·장갑(방어/납) 적 첫 등장 웨이브 직전 3초 사전 경고 토스트 배너
      const nextWave = this.wave + 1;
      const u = this.getDifficulty().unlockAt;
      if (!this.simMode && u && this.warnedUpcomingWaves && !this.warnedUpcomingWaves.has(nextWave)) {
        if (nextWave === u.hidden) {
          this.warnedUpcomingWaves.add(nextWave);
          this.showToast('⚠️ 은신 침입자 출현 예고! 대공·은신 감지 타워나 업그레이드를 준비하세요!', { warn: true, durationMs: 3200 });
        } else if (nextWave === u.defense) {
          this.warnedUpcomingWaves.add(nextWave);
          this.showToast('⚠️ 장갑 침입자 출현 예고! 방어 관통·파쇄 타워나 업그레이드를 준비하세요!', { warn: true, durationMs: 3200 });
        } else if (nextWave === u.lead) {
          this.warnedUpcomingWaves.add(nextWave);
          this.showToast('⚠️ 강철 중장갑 출현 예고! 강철 관통 타워나 업그레이드를 준비하세요!', { warn: true, durationMs: 3200 });
        } else if (nextWave === u.flying) {
          this.warnedUpcomingWaves.add(nextWave);
          this.showToast('🎈 풍선 비행 침입자 출현 예고! 공중을 나는 적은 D 대공 타워로 풍선을 격추하세요!', { warn: true, durationMs: 3200 });
        }
      }
    }

    updateBossBar() {
      if (this.simMode) return;
      const boss = this.enemies.find((e) => e.isBoss && !e.dead);
      if (!boss) {
        this.el.bossBarWrap.classList.add('hidden');
        if (this.bgm && this.bgm.currentTrackId === 'boss' && !this.inLobby && !this.gameOver) {
          this.syncBgmTrack();
        }
        return;
      }
      if (this.bgm && this.bgm.currentTrackId !== 'boss' && !this.inLobby && !this.gameOver) {
        this.syncBgmTrack();
      }
      this.el.bossBarWrap.classList.remove('hidden');
      const shieldTag = boss.shieldHp > 0 ? ` · 🛡️보호막 ${Math.ceil(boss.shieldHp)}` : '';
      const hasteTag = boss.hasteTimer > 0 ? ' · 💨가속' : '';
      this.el.bossName.textContent = `${boss.def.emoji} ${boss.def.name} [🛡️${Math.round(boss.defense * 100)}% · ⚡포효기절${hasteTag}]`;
      this.el.bossHpText.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}${shieldTag}`;
      this.el.bossBarFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;

      if (this._alertedBossRef !== boss) {
        this._alertedBossRef = boss;
        this.showToast(`⚠️ 보스 출현! ${boss.def.name}이(가) 등장했습니다! 힙망이와 함께 총력 방어하세요!`, {
          warn: true,
          durationMs: 3600,
          portrait: 'portrait_shocked',
        });
      }
    }

    showResultModal(isVictory) {
      this.gameOver = true;
      this.waveActive = false;
      if (this.dragState && this.dragState.active) this.cancelTowerDrag(false);
      this.placingType = null;
      this.closeObstaclePopover();
      this.renderPlacementPreview();
      if (this.simMode) return;
      if (this.bgm) this.bgm.stop();

      const diff = this.getDifficulty();
      const isBlitz = this.isBlitzRun();
      const maxW = this.getMaxWaves();
      const mapId = this.selectedMapId;
      const diffId = this.selectedDifficultyId;

      // 별점 계산: ★1 클리어, ★2 체력 50% 이상 유지, ★3 누수 0 / 패배 ★0
      const isNoLeak = Boolean(isVictory && this.totalLeaks === 0);
      const twoStarLives = Math.min(10, Math.ceil((this.maxLives || 20) * 0.5));
      const earnedStars = !isVictory ? 0 : isNoLeak ? 3 : this.lives >= twoStarLives ? 2 : 1;
      const elapsedSec = Math.round((this.runTimeSec || 0) * 10) / 10;

      if (!this.records[mapId]) this.records[mapId] = {};
      const prevRec = this.records[mapId][diffId] || {
        stars: 0,
        bestWave: 0,
        bestTime: null,
        bestKills: 0,
        noLeak: false,
      };

      if (isBlitz) {
        // 번개 수호 모드: 일반 모드 records를 오염시키지 않고 profile.blitzStars[mapId]에만 별도 저장
        if (!this.blitzStars || typeof this.blitzStars !== 'object') this.blitzStars = {};
        if (isVictory) {
          this.blitzStars[mapId] = Math.max(this.blitzStars[mapId] || 0, earnedStars);
        }
      } else if (isVictory) {
        this.records[mapId][diffId] = {
          stars: Math.max(prevRec.stars || 0, earnedStars),
          bestWave: Math.max(prevRec.bestWave || 0, this.wave),
          bestTime: prevRec.bestTime ? Math.min(prevRec.bestTime, elapsedSec) : elapsedSec,
          bestKills: Math.max(prevRec.bestKills || 0, this.totalKills),
          noLeak: Boolean(prevRec.noLeak || isNoLeak),
        };
        if (isNoLeak) {
          this.stats.noLeakWins = (this.stats.noLeakWins || 0) + 1;
        }
      } else {
        // 패배 시 ★0, bestWave만 갱신
        this.records[mapId][diffId] = {
          ...prevRec,
          bestWave: Math.max(prevRec.bestWave || 0, this.wave),
        };
      }

      const rawRewardCoins = isVictory
        ? diff.rewardCoins
        : this.endlessMode
          ? this.calculateExitReward().total
          : Math.max(15, Math.round((this.wave / maxW) * diff.rewardCoins * 0.65));
      let rewardCoins = isBlitz ? Math.max(1, Math.round(rawRewardCoins * (BLITZ.coinRate || 0.5))) : rawRewardCoins;
      this.exitRewardSettled = true;

      const isEndlessDefeat = Boolean(this.endlessMode && !isVictory);
      const submitWave = isEndlessDefeat ? Math.max(0, this.wave - maxW) : this.wave;
      const submitKills = isEndlessDefeat ? Math.max(0, this.totalKills - (this.endlessStartKills || 0)) : this.totalKills;
      const playTimeSec = Math.floor(isEndlessDefeat ? (this.endlessCombatSec || 0) : (this.runTimeSec || 0));
      const wallTimeSec = isEndlessDefeat
        ? (this.endlessStartedWallMs ? (Date.now() - this.endlessStartedWallMs) / 1000 : null)
        : (this.runStartedWallMs ? (Date.now() - this.runStartedWallMs) / 1000 : null);

      let acCheck = { ok: true };
      if (!isBlitz && submitWave >= 1 && CloudClient) {
        acCheck = CloudClient.validateBattleResult({
          diffId,
          wave: submitWave,
          kills: submitKills,
          stars: earnedStars,
          isVictory,
          playTimeSec,
          wallTimeSec,
          brewCoinsReward: rewardCoins,
        });
      }

      const dMult = diffId === 'hell' || diffId === 'fallen' ? 3.2 : diffId === 'normal' || diffId === 'molten' ? 1.8 : 1.0;
      const resultScore = typeof acCheck.score === 'number'
        ? acCheck.score
        : Math.max(1, Math.round(Math.max(1, submitWave) * 40 * dMult + submitKills * 2 + (isVictory ? 300 * dMult : 0) + earnedStars * 150 * dMult));
      this._lastResultMeta = {
        mapId,
        diffId,
        isVictory,
        isBlitz,
        stars: earnedStars,
        score: resultScore,
        wave: this.wave,
        kills: this.totalKills,
      };

      let dailyBonus = 0;
      if (!isBlitz && acCheck.ok && this.isDailyRun && this.daily) {
        const todayKey = this.getActiveDailyDateKey();
        this.daily.bestWave = Math.max(this.daily.bestWave || 0, this.wave);
        this.daily.bestStars = Math.max(this.daily.bestStars || 0, earnedStars);
        if (isVictory && !this.daily.rewardedClear) {
          dailyBonus += 150;
          this.daily.rewardedClear = true;
          const yesterdayKey = getDateKeyOffset(-1, todayKey);
          if (this.daily.lastClearDate === yesterdayKey) {
            this.daily.streak = (this.daily.streak || 0) + 1;
          } else if (this.daily.lastClearDate !== todayKey) {
            this.daily.streak = 1;
          }
          this.daily.lastClearDate = todayKey;
        }
        if (isVictory && earnedStars >= 3 && !this.daily.rewardedThreeStar) {
          dailyBonus += 300;
          this.daily.rewardedThreeStar = true;
        }
      }

      if (!acCheck.ok) {
        rewardCoins = 0;
        dailyBonus = 0;
      }

      const totalRewardCoins = rewardCoins + dailyBonus;
      this.lobbyCoins += totalRewardCoins;
      if (!this.runCountedGame) {
        this.runCountedGame = true;
        this.stats.gamesPlayed = (this.stats.gamesPlayed || 0) + 1;
      }
      if (isVictory && acCheck.ok) {
        if (isBlitz) {
          this.markTacticalFlag('blitzClear');
        } else {
          if (diffId === 'normal') this.markTacticalFlag('normalClear');
          if (diffId === 'hell') this.markTacticalFlag('hellClear');
        }
        if (isNoLeak) this.markTacticalFlag('noLeakClear');
        if (this.runPlacedTypes && this.runPlacedTypes.size >= 3) {
          const tagCounts = {};
          for (const tid of this.runPlacedTypes) {
            const def = TOWERS[tid];
            if (def && Array.isArray(def.tags)) {
              for (const tk of def.tags) {
                tagCounts[tk] = (tagCounts[tk] || 0) + 1;
                if (tagCounts[tk] >= 3) {
                  this.markTacticalFlag('tagSynergyClear');
                  break;
                }
              }
            }
          }
        }
      }
      if (!isBlitz && acCheck.ok) {
        this.stats.bestWave = Math.max(this.stats.bestWave || 0, this.wave);
        if (isVictory) {
          this.clearedMaps.add(mapId);
          this.clearedModes.add(`${mapId}:${diffId}`);
          if (this.isDailyRun) this.stats.dailyClears = (this.stats.dailyClears || 0) + 1;
          const ap = this.ensureAchProgress();
          if (diffId === 'hell' && isNoLeak) ap.transFlags.hellNoLeak = true;
          if ((diffId === 'normal' || diffId === 'hell') && this.runPlacedTypes && this.runPlacedTypes.size <= 3 && this.runPlacedTypes.size > 0) {
            ap.transFlags.normal3Towers = true;
          }
          const usedSupp = [...(this.runPlacedTypes || [])].some((tid) => TOWERS[tid] && TOWERS[tid].isSupport);
          if (diffId === 'hell' && !usedSupp) ap.transFlags.hellNoSupport = true;
        }
      }
      const newAchs = !isBlitz && acCheck.ok
        ? this.checkAchievements('result', {
            isVictory,
            mapId,
            diffId,
            isNoLeak,
            placedTypes: [...(this.runPlacedTypes || [])],
            isDaily: this.isDailyRun,
          })
        : [];
      const achRewardCoins = newAchs.reduce((s, a) => s + a.reward, 0);
      if (isVictory && !isBlitz) {
        this.renderEncyclopedia();
      }
      this.saveProfile();
      // 번개 수호 모드(BLITZ.submitScore === false)는 시즌 랭킹에 점수를 제출하지 않음
      if (!isBlitz && acCheck.ok && submitWave >= 1) {
        this.submitCloudBattleScore({
          mapId,
          diffId,
          wave: submitWave,
          kills: submitKills,
          stars: earnedStars,
          isVictory,
          isEndless: isEndlessDefeat,
          playTimeSec,
          wallTimeSec,
          brewCoinsReward: totalRewardCoins,
        });
      }

      this.el.resultOverlay.classList.remove('hidden');
      if (this.el.resultBlitzBadge) {
        this.el.resultBlitzBadge.classList.toggle('hidden', !isBlitz);
      }
      if (this.el.btnRetry) {
        this.el.btnRetry.classList.toggle('hidden', Boolean(this.isDailyRun));
      }
      if (this.el.resultStars) {
        this.el.resultStars.innerHTML = this.formatStarsHtml(earnedStars);
      }
      const currentMapBestStars = isBlitz
        ? ((this.blitzStars && this.blitzStars[mapId]) || 0)
        : this.getMapBestStars(mapId);
      if (this.el.resultStarProgress) {
        this.el.resultStarProgress.textContent = this.formatStarProgressLine(currentMapBestStars, isBlitz);
      }
      if (this.el.resultStarNote) {
        const starLabels = [
          '별점 미획득 (클리어 시 ★1)',
          `★1 클리어 (체력 50% 이상 유지 시 ★2)`,
          '★★ 체력 50%+ 클리어 (무누수 시 ★3)',
          '★★★ 무누수 완벽 클리어!',
        ];
        if (isBlitz) {
          this.el.resultStarNote.textContent = `${starLabels[earnedStars]} · ⚡ 번개 최고 ★${currentMapBestStars}/3 (보상 50%)`;
        } else {
          const bestStars = (this.records[mapId][diffId] && this.records[mapId][diffId].stars) || 0;
          const bestWave = (this.records[mapId][diffId] && this.records[mapId][diffId].bestWave) || 0;
          const dailyTag = this.isDailyRun ? ` · 📅 일일 +${dailyBonus}💰` : '';
          const achTag = newAchs.length > 0 ? ` · 🏅 업적 ${newAchs.length}건 (+${achRewardCoins}💰)` : '';
          this.el.resultStarNote.textContent = `${starLabels[earnedStars]} · 최고 ★${bestStars} / W${bestWave}${dailyTag}${achTag}`;
        }
      }
      this.el.resWave.textContent = `${this.wave} / ${maxW}`;
      this.el.resKills.textContent = this.totalKills;
      this.el.resReward.textContent = `+${totalRewardCoins + achRewardCoins} 💰`;

      if (this.el.resultRewardNotice) {
        const postAch = this.getAchievementState();
        const cnt = postAch ? (postAch.claimableCount || 0) : 0;
        if (cnt > 0) {
          this.el.resultRewardNotice.textContent = `🎁 달성한 업적/수확 보상이 ${cnt}개 있습니다! 대기실 [🏅 업적] 탭에서 수령하세요.`;
          this.el.resultRewardNotice.classList.remove('hidden');
        } else {
          this.el.resultRewardNotice.textContent = '';
          this.el.resultRewardNotice.classList.add('hidden');
        }
      }

      const sheet = this.renderer && this.renderer.hipmangi;
      const setResultArt = (frameName, fallbackEmoji) => {
        const url = sheet && sheet.ready ? sheet.getDataURL(frameName) : null;
        if (url && this.el.resultHipmangi) {
          this.el.resultHipmangi.src = url;
          this.el.resultHipmangi.classList.remove('hidden');
          this.el.resultEmoji.classList.add('hidden');
        } else {
          if (this.el.resultHipmangi) this.el.resultHipmangi.classList.add('hidden');
          this.el.resultEmoji.classList.remove('hidden');
          this.el.resultEmoji.textContent = fallbackEmoji;
        }
      };

      if (isVictory) {
        this.sound.victory();
        setResultArt('victory', '🎉⛰️');
        this.el.resultTitle.textContent = isBlitz ? `⚡ 번개 수호 (${diff.koName || diff.name}) 클리어!` : `${diff.badge} 클리어!`;
        this.el.resultDesc.textContent = acCheck.ok
          ? isBlitz
            ? `${this.mapDef.name} 10웨이브 번개 방어 성공! (브루코인 50% · 랭킹 미반영)`
            : `${this.mapDef.name} 수호 성공! 힙망이와 함께 대승을 거뒀어요!`
          : '⚠️ 비정상적인 전투 수치가 감지되어 브루코인 및 대항전 점수 정산이 무효 처리되었습니다.';
        // 번개 모드와 무한 모드는 동시 활성 불가
        this.el.btnEndless.classList.toggle('hidden', isBlitz);
        if (this.el.resultEndlessGuide) {
          const showEndlessGuide = !isBlitz && this.shouldShowHighTierGuide(true);
          this.el.resultEndlessGuide.classList.toggle('hidden', !showEndlessGuide);
        }
        this.renderDefeatDiagnosis(true);
        this.renderResearchReport(this.el.resultResearchReport, this.el.resultResearchLines, { show: false });
      } else {
        this.sound.defeat();
        setResultArt('defeat', '🌧️⛰️');
        this.el.resultTitle.textContent = `${this.mapDef.goalName} 방어 실패...`;
        this.el.resultDesc.textContent = acCheck.ok
          ? `도달 웨이브 보상으로 💰+${rewardCoins} 브루코인을 획득했어요!`
          : '⚠️ 비정상적인 전투 수치가 감지되어 브루코인 및 대항전 점수 정산이 무효 처리되었습니다.';
        this.el.btnEndless.classList.add('hidden');
        if (this.el.resultEndlessGuide) this.el.resultEndlessGuide.classList.add('hidden');
        this.renderDefeatDiagnosis(false);
        this.renderResearchReport(this.el.resultResearchReport, this.el.resultResearchLines, { show: true, isExit: false });
      }
    }

    recordEnemyLeak(enemy) {
      if (!this.runStats) {
        this.runStats = {
          leakedByEnemy: {},
          leaksByTag: { flying: 0, armor: 0, swarm: 0, hidden: 0, boss: 0, normal: 0 },
          firstLeakWave: 0,
          leakTimes: [],
        };
      }
      if (this.runStats.leaksByTag && typeof this.runStats.leaksByTag.normal !== 'number') {
        this.runStats.leaksByTag.normal = 0;
      }
      const typeId = (enemy && (enemy.type || (enemy.def && enemy.def.id))) || 'unknown';
      const def = (enemy && enemy.def) || ENEMIES[typeId] || {};
      const weight = Math.max(1, Number((enemy && enemy.damage) || def.damage || 1));

      this.runStats.leakedByEnemy[typeId] = (this.runStats.leakedByEnemy[typeId] || 0) + 1;
      if (!this.runStats.firstLeakWave) {
        this.runStats.firstLeakWave = Math.max(1, this.wave || 1);
      }
      this.runStats.leakTimes.push(Math.round((this.runTimeSec || 0) * 10) / 10);

      let matchedSpecial = false;
      if (def.flying) { this.runStats.leaksByTag.flying += weight; matchedSpecial = true; }
      if (def.isBoss) { this.runStats.leaksByTag.boss += weight; matchedSpecial = true; }
      if (def.hidden) { this.runStats.leaksByTag.hidden += weight; matchedSpecial = true; }
      if (!def.isBoss && (def.lead || def.armored || (def.defense || 0) > 0)) {
        this.runStats.leaksByTag.armor += weight;
        matchedSpecial = true;
      }
      if (def.swarm || def.isBreaker || (def.splitCount || 0) >= 2) {
        this.runStats.leaksByTag.swarm += weight;
        matchedSpecial = true;
      }
      if (!matchedSpecial) {
        this.runStats.leaksByTag.normal = (this.runStats.leaksByTag.normal || 0) + weight;
      }
    }

    buildDefeatDiagnosis() {
      const RULES = {
        flying: {
          msg: '비행 적이 방어선을 넘었어요. 대공 계열(D) 타워가 필요합니다.',
          rec: ['haneulma', 'gubong'],
        },
        armor: {
          msg: '장갑·강철 적이 뚫었어요. 관통 계열(C)이 없으면 피해가 반만 들어갑니다.',
          rec: ['deodeok', 'hanwoo'],
        },
        swarm: {
          msg: '다수 적이 몰려와 처리량이 부족했어요. 광역·둔화(B)를 섞어보세요.',
          rec: ['watermelon', 'unilam'],
        },
        hidden: {
          msg: '은신 적을 볼 수 없었어요. 은신 감지 타워가 필요합니다.',
          rec: ['perilla', 'seongsu'],
        },
        boss: {
          msg: '보스를 잡을 단일 화력이 부족했어요. 고화력 단일(A)을 키우세요.',
          rec: ['balloonflower', 'cheongsilbae'],
        },
      };

      const stats = this.runStats || {
        leakedByEnemy: {},
        leaksByTag: { flying: 0, armor: 0, swarm: 0, hidden: 0, boss: 0 },
        firstLeakWave: 0,
        leakTimes: [],
      };
      const tagOrder = ['boss', 'flying', 'hidden', 'armor', 'swarm'];
      const rankedTags = tagOrder
        .filter((tag) => (stats.leaksByTag && stats.leaksByTag[tag] > 0))
        .sort((a, b) => (stats.leaksByTag[b] || 0) - (stats.leaksByTag[a] || 0));

      const topTags = rankedTags.slice(0, 2);
      if (topTags.length === 0) {
        const leakCount = Object.values(stats.leakedByEnemy || {}).reduce((s, n) => s + n, 0) || this.totalLeaks || 0;
        return {
          topTags: [],
          lines: [`누수 ${leakCount}회 · 도달 ${this.wave || 0}웨이브`],
          recommendedIds: [],
          recommendations: [],
        };
      }

      const lines = topTags.map((tag) => RULES[tag].msg);
      const seen = new Set();
      const recommendedIds = [];
      const recommendations = [];
      for (const tag of topTags) {
        for (const id of RULES[tag].rec) {
          if (seen.has(id) || !TOWERS[id]) continue;
          seen.add(id);
          recommendedIds.push(id);
          const def = TOWERS[id];
          recommendations.push({
            id,
            name: def.name,
            emoji: def.emoji || '🗼',
            unlocked: Boolean(this.unlockedTowers && this.unlockedTowers.has(id)),
          });
        }
      }
      return { topTags, lines, recommendedIds, recommendations };
    }

    renderDefeatDiagnosis(isVictory) {
      if (!this.el.resultDiagnosis) return;
      if (isVictory) {
        this._lastDefeatDiagnosis = null;
        this.el.resultDiagnosis.classList.add('hidden');
        return;
      }

      const diag = this.buildDefeatDiagnosis();
      this._lastDefeatDiagnosis = diag;
      this.el.resultDiagnosis.classList.remove('hidden');

      if (this.el.resultDiagLines) {
        this.el.resultDiagLines.innerHTML = diag.lines
          .map((line) => `<div class="result-diag-line">💡 ${this.escapeHtml(line)}</div>`)
          .join('');
      }
      if (this.el.resultDiagRecs) {
        if (diag.recommendations.length > 0) {
          this.el.resultDiagRecs.classList.remove('hidden');
          this.el.resultDiagRecs.innerHTML = diag.recommendations
            .map((r) => {
              const lockNote = r.unlocked ? '' : ' <span class="diag-rec-lock-note">(상점에서 해금 가능)</span>';
              return `<span class="diag-rec-chip${r.unlocked ? '' : ' locked'}">${r.unlocked ? r.emoji : '🔒'} ${this.escapeHtml(r.name)}${lockNote}</span>`;
            })
            .join('');
        } else {
          this.el.resultDiagRecs.innerHTML = '';
          this.el.resultDiagRecs.classList.add('hidden');
        }
      }
      if (this.el.btnRetryRecommended) {
        this.el.btnRetryRecommended.classList.toggle('hidden', Boolean(this.isDailyRun));
      }
    }

    buildResearchReport({ isExit = false } = {}) {
      const lt = (this.runStats && this.runStats.leaksByTag) || {};
      const stealthAirScore = (lt.hidden || 0) + (lt.flying || 0);
      const armorBossScore = (lt.boss || 0) + (lt.armor || 0);
      const swarmNormalScore = (lt.swarm || 0) + (lt.normal || 0);

      const maxW = Math.max(1, this.getMaxWaves());
      const curW = Math.max(0, this.wave || 0);
      const isCrossroads = this.selectedMapId === 'crossroads';
      const totalLeakCount = Object.values((this.runStats && this.runStats.leakedByEnemy) || {}).reduce((s, n) => s + n, 0) || this.totalLeaks || 0;
      const isCloseCall =
        (!isExit && curW >= Math.ceil(maxW * 0.75)) ||
        (isExit && this.lives <= Math.max(3, Math.floor((this.maxLives || 20) * 0.2))) ||
        (!isExit && totalLeakCount > 0 && totalLeakCount <= 2 && curW >= Math.ceil(maxW * 0.5));

      const buckets = [
        {
          key: 'stealth_air',
          label: '👻 은신·비행 돌파',
          score: stealthAirScore,
          line: '👻 은신·비행 침입자가 방어선을 통과했습니다! 덱에 [D 대공·은신] 타워를 보강하거나 수호 연구소의 [탁 트인 시야] 특성을 연구해 보세요.',
        },
        {
          key: 'armor_boss',
          label: '🛡️ 중장갑·보스 돌파',
          score: armorBossScore,
          line: '🛡️ 두꺼운 장갑 보스의 체력을 다 깎지 못했습니다! [C 관통·대장갑] 타워를 2기 이상 편성하거나 연구소 [보스·장갑 추가 피해 / 거인 사냥꾼] 및 공격형 지휘관(꿈동산꿀주먹·꿈동산번개발) 조합을 시험해 보세요.',
        },
        {
          key: 'swarm_normal',
          label: isCrossroads ? '🔀 교차로·물량 분산' : '🌊 초반·군집 물량',
          score: swarmNormalScore,
          line: '🌊 몰려오는 군집 침입자에 화력이 분산되었습니다! [B 광역·둔화] 타워와 군중제어 지휘관(힙망이), 또는 연구소 [든든한 보급 / 속사 진형] 특성으로 초반 라인을 굳혀보세요.',
        },
      ];

      const sorted = buckets.filter((b) => b.score > 0).sort((a, b) => b.score - a.score);
      const lines = [];
      let causeTag = '';

      if (sorted.length > 0) {
        causeTag = `${sorted[0].label} · W${curW}/${maxW}`;
        lines.push(sorted[0].line);
        if (isCloseCall && !this.hasMasterPerk('def_max_lives')) {
          lines.push('❤️ 한 끗 차이로 방어선이 무너졌습니다! 회복형 지휘관(빠망이)을 기용하거나 수호 연구소의 [수호 계열 · 불굴의 탑사] 특성을 장착해 보세요.');
        } else if (sorted[1] && sorted[1].score >= Math.ceil(sorted[0].score * 0.5)) {
          lines.push(sorted[1].line);
        }
      } else if (isCloseCall) {
        causeTag = `❤️ 아슬아슬한 접전 · W${curW}/${maxW}`;
        lines.push('❤️ 한 끗 차이로 방어선이 무너졌습니다! 회복형 지휘관(빠망이)을 기용하거나 수호 연구소의 [수호 계열 · 불굴의 탑사] 특성을 장착해 보세요.');
      } else {
        causeTag = isCrossroads ? `🔀 교차로 초반 점검 · W${curW}/${maxW}` : `🔬 전략 재정비 · W${curW}/${maxW}`;
        lines.push(
          isCrossroads
            ? '🌊 몰려오는 군집 침입자에 화력이 분산되었습니다! [B 광역·둔화] 타워와 군중제어 지휘관(힙망이), 또는 연구소 [든든한 보급 / 속사 진형] 특성으로 초반 라인을 굳혀보세요.'
            : '🔬 다음 도전에 앞서 덱 상성과 수호 연구소(Lv.5 마스터 특성 2슬롯)를 보강하면 훨씬 안정적으로 돌파할 수 있습니다!'
        );
      }

      return {
        primaryKey: sorted[0] ? sorted[0].key : (isCloseCall ? 'close_call' : 'general'),
        causeTag,
        lines: lines.slice(0, 2),
      };
    }

    renderResearchReport(boxEl, linesEl, { show = false, isExit = false } = {}) {
      if (!boxEl) return;
      if (!show) {
        boxEl.classList.add('hidden');
        if (linesEl) linesEl.innerHTML = '';
        return;
      }
      const rep = this.buildResearchReport({ isExit });
      this._lastResearchReport = rep;
      boxEl.classList.remove('hidden');
      const badgeEl = boxEl.querySelector('.research-report-cause');
      if (badgeEl) badgeEl.textContent = rep.causeTag;
      if (linesEl) {
        linesEl.innerHTML = rep.lines
          .map((l) => `<div class="research-report-line">${this.escapeHtml(l)}</div>`)
          .join('');
      }
    }

    retryWithRecommendedDeck() {
      const diag = this._lastDefeatDiagnosis || this.buildDefeatDiagnosis();
      const maxSlots = CONST.MAX_LOADOUT || 5;
      const unlockedList = TOWER_ORDER.filter((id) => TOWERS[id] && this.unlockedTowers && this.unlockedTowers.has(id));
      const prevLoadout = Array.isArray(this.loadout) ? [...this.loadout] : [];

      const nextDeck = [];
      const addIfUnlocked = (id) => {
        if (!id || !TOWERS[id] || nextDeck.length >= maxSlots) return;
        if (!this.unlockedTowers || !this.unlockedTowers.has(id)) return;
        if (nextDeck.includes(id)) return;
        nextDeck.push(id);
      };

      // 1) 진단 추천 유닛 중 해금된 유닛 우선 편성
      for (const id of diag.recommendedIds || []) {
        addIfUnlocked(id);
      }

      // 2) 추천 유닛이 미해금일 때 보유 유닛 중 동일 대응 역할(대공/관통/은신/광역/단일) 보조 편성
      const hasFlag = (id, flag) => {
        const def = TOWERS[id];
        return Boolean(def && Array.isArray(def.levels) && def.levels.some((lv) => Boolean(lv[flag])));
      };
      for (const tag of diag.topTags || []) {
        if (nextDeck.length >= maxSlots) break;
        if (tag === 'flying') {
          unlockedList.filter((id) => hasFlag(id, 'flyingDetect')).forEach(addIfUnlocked);
        } else if (tag === 'armor') {
          unlockedList.filter((id) => hasFlag(id, 'leadPierce') || hasFlag(id, 'armorPierce')).forEach(addIfUnlocked);
        } else if (tag === 'hidden') {
          unlockedList.filter((id) => hasFlag(id, 'hiddenDetect')).forEach(addIfUnlocked);
        } else if (tag === 'swarm') {
          unlockedList.filter((id) => {
            const def = TOWERS[id];
            return def && Array.isArray(def.levels) && def.levels.some((lv) => (lv.splash || 0) >= 40 || (lv.slowFactor || 1) < 1);
          }).forEach(addIfUnlocked);
        } else if (tag === 'boss') {
          unlockedList
            .filter((id) => TOWERS[id] && !TOWERS[id].isFarm && !TOWERS[id].isSupport)
            .forEach(addIfUnlocked);
        }
      }

      // 3) 기존 덱 유지 + 남은 보유 유닛으로 최대 5칸 채우기
      for (const id of prevLoadout) addIfUnlocked(id);
      for (const id of unlockedList) addIfUnlocked(id);

      const finalDeck = nextDeck.length > 0 ? nextDeck : prevLoadout;
      const changed =
        finalDeck.length !== prevLoadout.length ||
        finalDeck.some((id, idx) => id !== prevLoadout[idx]);
      const lockedRecs = (diag.recommendations || []).filter((r) => !r.unlocked);
      const shortDeck = finalDeck.length < maxSlots;

      this.loadout = finalDeck;
      this.saveProfile();
      this.deployToBattle();

      if (shortDeck || lockedRecs.length > 0) {
        const msg = changed
          ? '🧩 보유 유닛만으로 덱을 조정해 재시작했어요! (미해금 추천 유닛은 상점에서 해금 가능)'
          : '🧩 현재 보유 유닛으로 같은 맵에 재도전해요! (추천 유닛은 상점에서 해금 가능)';
        this.showToast(msg, { durationMs: 3200 });
      } else {
        this.showToast('🧩 추천 덱으로 편성해 같은 맵·난이도로 다시 도전해요!', { durationMs: 2800 });
      }
      return { ok: true, loadout: [...this.loadout], changed, lockedCount: lockedRecs.length };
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
      tower._shotCount = (tower._shotCount || 0) + 1;
      if (!this.simMode && this.hasMasterPerk('off_dot_dmg') && tower._shotCount % 10 === 0) {
        dmg = Math.round(dmg * 1.25);
        isCrit = true;
      }
      const specialEff = typeof tower.getSpecialEfficiencyBonus === 'function' ? tower.getSpecialEfficiencyBonus() : 0;
      const baseCrit = stats.critChance ? stats.critChance * (1 + specialEff) : 0;
      const effCritChance = Math.min(0.95, baseCrit + ((tower.spotBuff && tower.spotBuff.critBonus) || 0));
      if (effCritChance > 0 && this.rand() < effCritChance) {
        dmg = Math.round(dmg * (stats.critMult || 1.85));
        isCrit = true;
      }

      const dx = target.x - tower.x;
      const dy = target.y - tower.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const projSpeed = stats.projSpeed || 460;

      const debuffDurMult = typeof tower.getDebuffDurationMult === 'function' ? tower.getDebuffDurationMult() : 1;
      const ccEffBonus = typeof tower.getCcEfficiencyBonus === 'function' ? tower.getCcEfficiencyBonus() : 0;
      const effSlowFactor = stats.slowFactor && stats.slowFactor < 1
        ? Math.max(0.18, 1 - (1 - stats.slowFactor) * (1 + ccEffBonus))
        : (stats.slowFactor || 0);
      const effStunChance = stats.stunChance
        ? Math.min(0.95, stats.stunChance * (1 + ccEffBonus + specialEff))
        : 0;

      this.projectiles.push({
        x: tower.x + (dx / dist) * 14,
        y: tower.y + (dy / dist) * 14,
        vx: (dx / dist) * projSpeed,
        vy: (dy / dist) * projSpeed,
        speed: projSpeed,
        target,
        targetX: target.x,
        targetY: target.y,
        damage: dmg,
        isCrit,
        tower,
        towerType: tower.type,
        splash: tower.getEffectiveSplash(),
        slowFactor: effSlowFactor,
        slowDuration: (stats.slowDuration || 0) * debuffDurMult,
        stunChance: effStunChance,
        stunDuration: (stats.stunDuration || 0) * debuffDurMult,
        leadPierce: Boolean(stats.leadPierce),
        armorPierce: Boolean(stats.armorPierce),
        shredOnHit: stats.shredOnHit || 0,
        burnDps: stats.burnDps || 0,
        burnDuration: (stats.burnDuration || 0) * debuffDurMult,
      });

      if (!isBurstFollowup && stats.burstCount && stats.burstCount > 1) {
        tower.burstRemaining = stats.burstCount - 1;
        const spotCdReduce = ((tower.spotBuff && tower.spotBuff.skillCooldownBonus) || 0) + specialEff;
        tower.burstTimer = Math.max(0.04, 0.085 * (1 - Math.min(0.45, spotCdReduce)));
      }

      this.sound.shoot(tower.type);
    }

    updatePlayer(dt) {
      if (this.simMode || !this.player || this.inLobby || !this.started || this.bookOpen || this.helpOpen || this.gameOver) return;
      const p = this.player;
      let vx = 0;
      let vy = 0;

      if (this.keysHeld.has('a') || this.keysHeld.has('ArrowLeft')) vx -= 1;
      if (this.keysHeld.has('d') || this.keysHeld.has('ArrowRight')) vx += 1;
      if (this.keysHeld.has('w') || this.keysHeld.has('ArrowUp')) vy -= 1;
      if (this.keysHeld.has('s') || this.keysHeld.has('ArrowDown')) vy += 1;

      if (p.skillPoseTimer > 0) {
        p.skillPoseTimer = Math.max(0, p.skillPoseTimer - dt);
        if (p.skillPoseTimer <= 0) p.skillPose = null;
      }

      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        p.x += (vx / len) * p.speed * dt;
        p.y += (vy / len) * p.speed * dt;
        p.moveDx = vx / len;
        p.moveDy = vy / len;
        if (vx !== 0) p.facingLeft = vx < 0;
        p.moving = true;
        p.walkPhase += dt * 11;
      } else if (p.targetX !== null && p.targetY !== null) {
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        const dist = Math.hypot(dx, dy);
        const step = p.speed * dt;
        if (dist <= step + 2) {
          p.x = p.targetX;
          p.y = p.targetY;
          p.targetX = null;
          p.targetY = null;
          p.moving = false;
        } else {
          p.x += (dx / dist) * step;
          p.y += (dy / dist) * step;
          p.moveDx = dx / dist;
          p.moveDy = dy / dist;
          if (Math.abs(dx) > 1) p.facingLeft = dx < 0;
          p.moving = true;
          p.walkPhase += dt * 11;
        }
      } else {
        p.moving = false;
      }

      // 맵 영역 내부로 클램프
      p.x = Math.max(22, Math.min(CONST.WIDTH - 22, p.x));
      p.y = Math.max(26, Math.min(CONST.HEIGHT - 22, p.y));

      // 근접 시 자동 타워 정보 팝업/인스펙터 전환 비활성화 (클릭 시에만 타워 정보 확인)
      this.proximityTower = null;
      this.selectedByProximity = false;
      this.syncCommanderAuraToTowers();
    }

    syncCommanderAuraToTowers() {
      const activeCmd = this.getCommander();
      const cmdP = (activeCmd && activeCmd.passive) || {};
      let selectedChanged = false;
      for (const t of this.towers) {
        const prevActive = Boolean(t.commanderAuraActive);
        const nearCommander = Boolean(this.player && Math.hypot(t.x - this.player.x, t.y - this.player.y) <= 115);
        t.commanderAuraActive = nearCommander;
        t.commanderRangeBuff = nearCommander ? (cmdP.rangeBuff || 0) : 0;
        t.commanderDmgBuff = nearCommander ? (cmdP.dmgBuff || 0) : 0;
        t.commanderBuff = nearCommander ? (cmdP.fireRateBuff || 0) : 0;
        t.commanderHiddenDetect = Boolean(nearCommander && cmdP.shareHidden);
        if (this.selectedTower === t && prevActive !== nearCommander) {
          selectedChanged = true;
        }
      }
      if (selectedChanged && !this.simMode) {
        this.updateInspector();
      }
    }

    update(dt) {
      this.time += dt;
      if (this.spaFlash > 0) this.spaFlash = Math.max(0, this.spaFlash - dt * 1.4);
      if (this.pagodaFlash > 0) this.pagodaFlash = Math.max(0, this.pagodaFlash - dt * 1.6);
      if (this.houseShake > 0) this.houseShake = Math.max(0, this.houseShake - dt * 2.5);
      if (this.inspectedSpotTimer > 0) {
        this.inspectedSpotTimer = Math.max(0, this.inspectedSpotTimer - dt);
        if (this.inspectedSpotTimer <= 0) this.inspectedSpot = null;
      }

      if (this.inLobby || !this.started || this.bookOpen || this.helpOpen || this.gameOver) return;
      this.updatePlayer(dt);
      if (this.paused) return;

      const simDt = dt * this.speedMult;
      if (this.wave > 0) this.runTimeSec += simDt;
      if (this.endlessMode && this.waveActive) this.endlessCombatSec += simDt;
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
      if (this.ultActiveTimer > 0) {
        const prevUlt = Math.ceil(this.ultActiveTimer);
        this.ultActiveTimer = Math.max(0, this.ultActiveTimer - simDt);
        if (Math.ceil(this.ultActiveTimer) !== prevUlt) hudDirty = true;
      }
      if (this.ultDmgTimer > 0) this.ultDmgTimer = Math.max(0, this.ultDmgTimer - simDt);
      if (this.ultFireRateTimer > 0) this.ultFireRateTimer = Math.max(0, this.ultFireRateTimer - simDt);
      if (this.ultGoldDoubleTimer > 0) this.ultGoldDoubleTimer = Math.max(0, this.ultGoldDoubleTimer - simDt);
      if (this.baseImmuneTimer > 0) this.baseImmuneTimer = Math.max(0, this.baseImmuneTimer - simDt);
      if (this.rapidFormationTimer > 0) {
        this.rapidFormationTimer = Math.max(0, this.rapidFormationTimer - simDt);
        if (this.rapidFormationTimer <= 0) {
          this.syncResearchToTowers();
        }
      }
      if (this.ultFlash > 0) this.ultFlash = Math.max(0, this.ultFlash - dt * 1.15);

      for (let i = this.activeSpawners.length - 1; i >= 0; i--) {
        const sp = this.activeSpawners[i];
        sp.timer += simDt;
        while (sp.queue.length > 0 && sp.queue[0].time <= sp.timer) {
          const item = sp.queue.shift();
          const pIdx = item.pathIndex || 0;
          const pts = (this.paths && this.paths[pIdx]) ? this.paths[pIdx] : this.pathPoints;
          this.enemies.push(new Enemy(item.type, pts, item.hpScale, item.speedScale || 1, 1, null, 0, () => this.rand(), pIdx));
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

      const rbDot = this.getResearchBonuses().dotDamageMult;
      for (const e of [...this.enemies]) {
        if (e.dead) continue;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - simDt);
        if (e.immunePopupCd > 0) e.immunePopupCd = Math.max(0, e.immunePopupCd - simDt);

        if (e.burnTimer > 0) {
          e.burnTimer -= simDt;
          e.burnTickAcc += simDt;
          if (e.burnTickAcc >= 0.5) {
            e.burnTickAcc -= 0.5;
            const dotTickDmg = e.burnDps * 0.5 * (1 + rbDot);
            this.damageEnemy(e, dotTickDmg, e.burnSource, { isDoT: true, armorPierce: true, leadPierce: true });
            this.spawnBurst(e.x, e.y, '#ff7b3b', 2);
            if (e.dead) continue;
          }
        }

        if (e.resistPopupCd > 0) e.resistPopupCd -= simDt;
        if (e.hasteTimer > 0) {
          e.hasteTimer -= simDt;
          if (e.hasteTimer <= 0) e.hasteMult = 1;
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

        const ePath = e.pathPoints || this.pathPoints;
        const speedBuff = e.hasteTimer > 0 ? (e.hasteMult || 1) : 1;
        let moveDist = e.baseSpeed * e.slowFactor * speedBuff * simDt;
        while (moveDist > 0 && e.wpIndex < ePath.length) {
          const wp = ePath[e.wpIndex];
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

        if (e.wpIndex >= ePath.length) {
          e.reachedEnd = true;
          e.dead = true;
          const house = ePath[ePath.length - 1];
          if (this.baseImmuneTimer > 0) {
            this.addFloatingText(house.x - 10, house.y - 30, '🛡️결계 면역!', '#34d399', true);
            this.spawnBurst(house.x, house.y, '#34d399', 8);
          } else {
            this.lives = Math.max(0, this.lives - e.damage);
            this.totalLeaks += e.damage;
            this.waveLeaks[this.wave] = (this.waveLeaks[this.wave] || 0) + e.damage;
            this.recordEnemyLeak(e);
            this.houseShake = 1.0;
            this.sound.hurt();
            this.addFloatingText(house.x - 10, house.y - 30, `-${e.damage} ❤️`, '#ff5c6c', true);
            hudDirty = true;
            if (this.lives <= 0) {
              if (!this.simMode && this.hasMasterPerk('def_max_lives') && !this.indomitableUsed) {
                this.indomitableUsed = true;
                this.lives = Math.min(this.maxLives, 3);
                for (const other of this.enemies) {
                  if (other.dead) continue;
                  other.slowFactor = Math.min(other.slowFactor || 1, 0.35);
                  other.slowTimer = Math.max(other.slowTimer || 0, 3.0);
                }
                this.spawnBurst(house.x, house.y, '#34d399', 20);
                this.addFloatingText(house.x - 10, house.y - 42, '🛡️ 불굴의 탑사! +3❤️', '#34d399', true);
                this.showToast('🛡️ [불굴의 탑사] 발동! 기지 체력 3 회복 + 모든 침입자 3초 둔화!', { durationMs: 3600 });
                this.updateHUD();
              } else {
                this.updateHUD();
                this.showResultModal(false);
                return;
              }
            }
          }
        }
      }

      if (this.waveActive && this.activeWaveMods && this.activeWaveMods.has('quake') && this.towers.length > 0) {
        this.quakeTimer -= simDt;
        if (this.quakeTimer <= 0) {
          this.quakeTimer = 8;
          const idx = Math.floor(this.rand() * this.towers.length);
          const victim = this.towers[idx];
          if (victim) {
            victim.stunTimer = Math.max(victim.stunTimer, 2.0);
            victim.burstRemaining = 0;
            if (victim.getDef().isSupport) this.recalculateAuras();
            this.spawnBurst(victim.x, victim.y, '#ff9a52', 12);
            this.addFloatingText(victim.x, victim.y - 24, '🌋 지진 기절!', '#ffd166', false);
            this.showToast(`🌋 지진 발생! ${victim.getDef().name} 2초간 기절!`);
            if (this.selectedTower === victim) this.updateInspector();
          }
        }
      }

      // 서포트/특수 타워의 주기적 은신 영구 해제(Decamo) & 방어 파쇄(Armor Shred) 오라 펄스
      this.utilityPulseAcc = (this.utilityPulseAcc || 0) + simDt;
      if (this.utilityPulseAcc >= 0.35) {
        this.utilityPulseAcc = 0;
        for (const t of this.towers) {
          if (t.stunTimer > 0) continue;
          const st = t.getStats();
          if (!st.decamoAura && !st.shredAura) continue;
          const auraR = t.getRange();
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (Math.hypot(e.x - t.x, e.y - t.y) <= auraR + e.radius * 0.5) {
              if (st.decamoAura && e.hidden) this.applyDecamo(e, t);
              if (st.shredAura && e.baseDefense > 0) this.applyArmorShred(e, st.shredAura);
            }
          }
        }
      }

      // 지휘관 고유 패시브 오라 + 궁극기 전역 버프 적용
      if (this.spaBuffTimer > 0) {
        this.spaBuffTimer = Math.max(0, this.spaBuffTimer - simDt);
      }
      const spaActiveBuff = this.spaBuffTimer > 0 ? 0.30 : 0;
      const activeCmd = this.getCommander();
      const cmdP = (activeCmd && activeCmd.passive) || {};
      const ultDmgActive = this.ultDmgTimer > 0 ? 0.65 : 0;
      const ultFrActive = this.ultFireRateTimer > 0 ? 0.70 : 0;
      const ultPierceActive = this.ultDmgTimer > 0;

      let supportRecovered = false;
      for (const t of this.towers) {
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - simDt * 6);
        const nearCommander = this.player && Math.hypot(t.x - this.player.x, t.y - this.player.y) <= 115;
        t.commanderRangeBuff = nearCommander ? (cmdP.rangeBuff || 0) : 0;
        t.commanderDmgBuff = nearCommander ? (cmdP.dmgBuff || 0) : 0;
        t.commanderBuff = nearCommander ? (cmdP.fireRateBuff || 0) : 0;
        t.commanderHiddenDetect = Boolean(nearCommander && cmdP.shareHidden);
        t.ultDmgBuff = ultDmgActive;
        t.ultFireRateBuff = ultFrActive;
        t.ultArmorPierce = ultPierceActive;
        t.spaBuff = spaActiveBuff;

        if (t.stunTimer > 0) {
          t.stunTimer = Math.max(0, t.stunTimer - simDt * (nearCommander ? 2.0 : 1.0));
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
        if (pt.kind === 'balloonShard') {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          const drag = Math.max(0.75, 1 - 3.2 * dt);
          pt.vx *= drag;
          pt.vy = pt.vy * drag + 165 * dt;
          pt.rot = (pt.rot || 0) + (pt.vrot || 0) * dt;
        } else if (pt.kind !== 'ring' && pt.kind !== 'popRing') {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 120 * dt;
        }
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      if (this.fallingEnemies && this.fallingEnemies.length > 0) {
        for (let i = this.fallingEnemies.length - 1; i >= 0; i--) {
          const f = this.fallingEnemies[i];
          f.life -= dt;
          if (f.life <= 0) this.fallingEnemies.splice(i, 1);
        }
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

        const maxTargets = typeof CONST.AOE_MAX_TARGETS === 'number' ? CONST.AOE_MAX_TARGETS : 6;
        const innerRatio = typeof CONST.SPLASH_INNER_RATIO === 'number' ? CONST.SPLASH_INNER_RATIO : 0.5;
        const splashEdgeMult = typeof CONST.SPLASH_EDGE_MULT === 'number' ? CONST.SPLASH_EDGE_MULT : 0.60;

        // 중심부에서 가장 가까운 적 최대 6마리까지만 타격 (AoE Cap)
        const hits = [];
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dist = Math.hypot(e.x - p.targetX, e.y - p.targetY);
          if (dist <= p.splash + e.radius) {
            hits.push({ e, dist, sortDist: e === p.target ? -1 : dist });
          }
        }
        hits.sort((a, b) => a.sortDist - b.sortDist);
        const cappedHits = hits.slice(0, maxTargets);

        for (const { e, dist } of cappedHits) {
          if (e.dead) continue;
          if (p.slowFactor) {
            const slowDur = !this.simMode && e.isBoss && this.hasMasterPerk('off_pierce_dmg')
              ? p.slowDuration * 1.20
              : p.slowDuration;
            e.slowFactor = Math.min(e.slowFactor, p.slowFactor);
            e.slowTimer = Math.max(e.slowTimer, slowDur);
          }
          if (p.stunChance && this.rand() < p.stunChance) {
            e.stunTimer = Math.max(e.stunTimer, p.stunDuration || 0.4);
          }
          if (p.shredOnHit > 0) this.applyArmorShred(e, p.shredOnHit);
          this.applyBurnIfAny(e, p);
          // 중심 반경 50% 이내 100% 피해, 바깥 50~100% 가장자리 60% 피해
          const isCenterTarget = e === p.target || dist <= 1e-6;
          const distRatio = p.splash > 0 ? dist / p.splash : 0;
          const falloffMult = (isCenterTarget || distRatio <= innerRatio) ? 1.0 : splashEdgeMult;
          this.damageEnemy(e, p.damage * falloffMult, p.tower, { ...hitOpts, isAoE: true, isSpecial: p.isCrit && e === p.target });
        }
      } else if (p.target && !p.target.dead) {
        if (p.isCrit) {
          this.spawnBurst(p.target.x, p.target.y, '#ff6b4a', 9);
        }
        if (p.stunChance && this.rand() < p.stunChance) {
          p.target.stunTimer = Math.max(p.target.stunTimer, p.stunDuration || 0.4);
        }
        if (p.shredOnHit > 0) this.applyArmorShred(p.target, p.shredOnHit);
        this.applyBurnIfAny(p.target, p);
        this.damageEnemy(p.target, p.damage, p.tower, { ...hitOpts, isAoE: false, isSpecial: p.isCrit });
      }
    }

    onWaveCleared() {
      this.waveActive = false;
      this.grantWaveBonus(this.wave, { skipped: false });
      this.activeWaveMods.clear();
      this.syncWaveModTowerEffects();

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

      if (!this.simMode) {
        this.update(dt);
        if (!this.inLobby) {
          this.renderer.render(this);
        }
      }

      requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.jinanGame = new JinanGame();
  });
})();
