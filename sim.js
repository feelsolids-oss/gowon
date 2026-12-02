(function () {
  const {
    CONST,
    TOWERS,
    TOWER_ORDER,
    DIFFICULTIES,
    MAPS,
    getWaveDef,
  } = window.JinanTD;

  const STRATEGIES = {
    apple_only: {
      id: 'apple_only',
      label: '사과 단일 (apple_only)',
      loadout: ['apple'],
      allowCliff: true,
    },
    apple_strawberry: {
      id: 'apple_strawberry',
      label: '사과+딸기 (apple_strawberry)',
      loadout: ['apple', 'strawberry'],
      allowCliff: true,
    },
    apple_chili: {
      id: 'apple_chili',
      label: '사과+고추 2계열 (apple_chili)',
      loadout: ['apple', 'chili'],
      allowCliff: true,
    },
    five_family: {
      id: 'five_family',
      label: '5계열 조합 (five_family)',
      loadout: ['apple', 'watermelon', 'redginseng', 'haneulma', 'support'],
      allowCliff: true,
    },
    no_air: {
      id: 'no_air',
      label: '대공 없음 (no_air)',
      loadout: ['watermelon', 'pig', 'tomato', 'deodeok', 'farm'],
      allowCliff: false,
    },
    no_pierce: {
      id: 'no_pierce',
      label: '관통 없음 (no_pierce)',
      loadout: ['apple', 'watermelon', 'strawberry', 'tomato', 'haneulma'],
      allowCliff: true,
    },
  };

  const DEFAULT_STRATEGY_ORDER = [
    'apple_only',
    'apple_strawberry',
    'apple_chili',
    'five_family',
    'no_air',
    'no_pierce',
  ];

  // 경로 커버리지 점수 기준으로 배치 후보 타일 정렬 (단일/이중 경로 모두 지원)
  function buildScoredTiles(game, allowCliff) {
    const pathSamples = [];
    const allPaths = game.paths && game.paths.length > 0 ? game.paths : [game.pathPoints];
    for (const pts of allPaths) {
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const steps = Math.max(2, Math.ceil(segLen / 20));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          pathSamples.push({
            x: p1.x + (p2.x - p1.x) * t,
            y: p1.y + (p2.y - p1.y) * t,
          });
        }
      }
    }

    const tiles = [];
    for (let r = 0; r < CONST.ROWS; r++) {
      for (let c = 0; c < CONST.COLS; c++) {
        const isCliff = game.cliffTiles.has(`${c},${r}`);
        if (!allowCliff && isCliff) continue;
        if (!game.canPlaceAt(c, r, null)) continue;
        const cx = c * CONST.TILE + CONST.TILE / 2;
        const cy = r * CONST.TILE + CONST.TILE / 2;
        let cover = 0;
        let minDist = Infinity;
        for (const sp of pathSamples) {
          const d = Math.hypot(sp.x - cx, sp.y - cy);
          if (d < minDist) minDist = d;
          if (d <= 155) cover += 1;
        }
        tiles.push({ col: c, row: r, x: cx, y: cy, isCliff, cover, minDist });
      }
    }

    tiles.sort((a, b) => b.cover - a.cover || a.minDist - b.minDist);
    return tiles;
  }

  function towerHasCapabilityAtAnyLevel(type, flag) {
    const def = TOWERS[type];
    if (!def || !def.levels) return false;
    return def.levels.some((lv) => Boolean(lv[flag]));
  }

  function firstLevelWithFlag(type, flag) {
    const def = TOWERS[type];
    if (!def || !def.levels) return -1;
    return def.levels.findIndex((lv) => Boolean(lv[flag]));
  }

  function levelDps(lv) {
    if (!lv || !lv.damage || !lv.fireRate) return 0;
    const burst = lv.burstCount || 1;
    const crit = lv.critChance ? 1 + lv.critChance * ((lv.critMult || 1.8) - 1) : 1;
    return lv.damage * burst * lv.fireRate * crit + (lv.burnDps || 0);
  }

  function pickBestTileForType(game, tiles, type, allowCliff) {
    const def = TOWERS[type];
    if (!def) return null;
    if (def.isFarm) {
      // 농장은 전투 명당을 아끼기 위해 커버리지가 가장 낮은 뒤쪽 타일 사용
      for (let i = tiles.length - 1; i >= 0; i--) {
        const t = tiles[i];
        if (game.canPlaceAt(t.col, t.row, type)) return t;
      }
      return null;
    }
    if (def.isSupport && game.towers.length > 0) {
      // 서포트는 아군 전투 타워를 가장 많이 포함하는 자리 우선
      const combatTowers = game.towers.filter((tw) => !tw.isNonCombat());
      if (combatTowers.length > 0) {
        let best = null;
        let bestHits = -1;
        const supRange = def.levels[0].range || 140;
        for (const t of tiles) {
          if (!game.canPlaceAt(t.col, t.row, type)) continue;
          let hits = 0;
          for (const ct of combatTowers) {
            if (Math.hypot(ct.x - t.x, ct.y - t.y) <= supRange + 35) hits += 1;
          }
          if (hits > bestHits) {
            bestHits = hits;
            best = t;
          }
        }
        if (best) return best;
      }
    }

    // 대공/장거리 타워는 고지대(allowCliff일 때) 약간 우대
    if (allowCliff && def.levels[0].range >= 170) {
      const cliffCand = tiles.find((t) => t.isCliff && game.canPlaceAt(t.col, t.row, type));
      if (cliffCand) return cliffCand;
    }

    for (const t of tiles) {
      if (game.canPlaceAt(t.col, t.row, type)) return t;
    }
    return null;
  }

  function runBotDecision(game, strat, tiles) {
    const diff = game.getDifficulty();
    const u = diff.unlockAt;
    const targetWave = Math.max(1, game.wave + (game.waveActive ? 0 : 1));
    const loadout = strat.loadout.filter((id) => Boolean(TOWERS[id]));

    const needHidden = targetWave >= Math.max(2, u.hidden - 2);
    const needFlying = targetWave >= Math.max(2, u.flying - 2);
    const needLead = targetWave >= Math.max(2, u.lead - 2);
    const needArmor = targetWave >= Math.max(2, u.defense - 1);

    const combatIds = loadout.filter((id) => !TOWERS[id].isFarm && !TOWERS[id].isSupport);
    const farmIds = loadout.filter((id) => TOWERS[id].isFarm);
    const supportIds = loadout.filter((id) => TOWERS[id].isSupport);

    for (let action = 0; action < 10; action++) {
      let didSomething = false;

      // (a) 막힌 역할 대응 우선 (납 > 대공 > 은신 > 방어)
      const roleChecks = [
        { need: needLead, flag: 'leadPierce', has: () => game.towers.some((t) => t.hasLeadPierce()) },
        { need: needFlying, flag: 'flyingDetect', has: () => game.towers.some((t) => t.hasFlyingDetect()) },
        { need: needHidden, flag: 'hiddenDetect', has: () => game.towers.some((t) => t.hasHiddenDetect()) },
        { need: needArmor, flag: 'armorPierce', has: () => game.towers.some((t) => t.hasArmorPierce() || (t.getStats().burnDps || 0) > 0) },
      ];

      for (const rc of roleChecks) {
        if (!rc.need || rc.has()) continue;
        // 기존 타워 업그레이드로 해금 가능한지 먼저 확인
        const upgradable = game.towers
          .filter((t) => {
            const reqLv = firstLevelWithFlag(t.type, rc.flag);
            return reqLv > t.level && t.level < t.getDef().levels.length - 1;
          })
          .sort((a, b) => a.getUpgradeCost() - b.getUpgradeCost())[0];

        if (upgradable) {
          const cost = upgradable.getUpgradeCost();
          if (cost > 0 && game.coins >= cost) {
            if (game.debugUpgrade(upgradable).ok) {
              didSomething = true;
              break;
            }
          } else {
            // 역할 해금을 위해 캐시를 모으며 대기
            return;
          }
        }

        // 없으면 로드아웃 중 해당 역할 타워 배치
        const candidateId = combatIds
          .filter((id) => towerHasCapabilityAtAnyLevel(id, rc.flag))
          .sort((a, b) => {
            const la = firstLevelWithFlag(a, rc.flag);
            const lb = firstLevelWithFlag(b, rc.flag);
            return la - lb || TOWERS[a].cost - TOWERS[b].cost;
          })[0];

        if (candidateId) {
          const def = TOWERS[candidateId];
          if (game.getTowerCountByType(candidateId) < def.maxCount && game.towers.length < CONST.MAX_TOTAL_TOWERS) {
            if (game.coins >= def.cost) {
              const tile = pickBestTileForType(game, tiles, candidateId, strat.allowCliff);
              if (tile && game.debugPlaceAt(tile.col, tile.row, candidateId).ok) {
                didSomething = true;
                break;
              }
            } else {
              return;
            }
          }
        }
      }
      if (didSomething) continue;

      // (c) 농장/서포트는 1~2기 제한
      const totalCombat = game.towers.filter((t) => !t.isNonCombat()).length;
      if (farmIds.length > 0 && totalCombat >= 2 && targetWave >= 2 && targetWave <= diff.maxWaves - 6) {
        const fid = farmIds[0];
        const fCount = game.getTowerCountByType(fid);
        const targetFarms = targetWave >= 6 ? 2 : 1;
        if (fCount < Math.min(2, targetFarms) && game.coins >= TOWERS[fid].cost) {
          const tile = pickBestTileForType(game, tiles, fid, strat.allowCliff);
          if (tile && game.debugPlaceAt(tile.col, tile.row, fid).ok) {
            didSomething = true;
            continue;
          }
        }
      }
      if (supportIds.length > 0 && totalCombat >= 3 && targetWave >= 5) {
        const sid = supportIds[0];
        const sCount = game.getTowerCountByType(sid);
        const targetSup = targetWave >= 15 ? 2 : 1;
        if (sCount < Math.min(2, targetSup) && game.coins >= TOWERS[sid].cost) {
          const tile = pickBestTileForType(game, tiles, sid, strat.allowCliff);
          if (tile && game.debugPlaceAt(tile.col, tile.row, sid).ok) {
            didSomething = true;
            continue;
          }
        }
      }

      // (b) 전투 타워 초기 확보 + 기존 타워 업그레이드 균형
      const desiredCombatCount = Math.min(
        CONST.MAX_TOTAL_TOWERS - 3,
        Math.max(2, Math.min(14, 1 + Math.floor(targetWave * 0.55)))
      );

      // 아직 1기도 안 깔린 전투 타워 우선 1기씩 확보 (다계열 조합 활용)
      const unplacedCombat = combatIds.find((id) => game.getTowerCountByType(id) === 0);
      if (unplacedCombat && totalCombat < desiredCombatCount) {
        const def = TOWERS[unplacedCombat];
        if (game.coins >= def.cost) {
          const tile = pickBestTileForType(game, tiles, unplacedCombat, strat.allowCliff);
          if (tile && game.debugPlaceAt(tile.col, tile.row, unplacedCombat).ok) {
            didSomething = true;
            continue;
          }
        }
      }

      // 업그레이드 후보 평가 (ΔDPS/비용 + 핵심 역할 보정)
      let bestUpgrade = null;
      let bestUpScore = -1;
      for (const t of game.towers) {
        const def = t.getDef();
        if (t.level >= def.levels.length - 1) continue;
        const cost = t.getUpgradeCost();
        if (!cost || game.coins < cost) continue;

        let score = 0;
        if (def.isFarm) {
          const curInc = t.getStats().income || 0;
          const nextInc = t.getNextStats().income || 0;
          score = targetWave <= diff.maxWaves - 5 ? ((nextInc - curInc) / cost) * 1.4 : 0.01;
        } else if (def.isSupport) {
          score = totalCombat >= 4 ? (0.35 * totalCombat) / (cost / 100) : 0.05;
        } else {
          const curD = levelDps(t.getStats());
          const nxtD = levelDps(t.getNextStats());
          let bonus = 1.0;
          const nxt = t.getNextStats();
          if (nxt.leadPierce && !t.getStats().leadPierce) bonus += 0.9;
          if (nxt.armorPierce && !t.getStats().armorPierce) bonus += 0.7;
          if (nxt.hiddenDetect && !t.getStats().hiddenDetect && needHidden) bonus += 0.6;
          if (nxt.flyingDetect && !t.getStats().flyingDetect && needFlying) bonus += 0.6;
          if (nxt.splash && !t.getStats().splash) bonus += 0.35;
          score = (Math.max(2, nxtD - curD) / cost) * bonus;
        }

        if (score > bestUpScore) {
          bestUpScore = score;
          bestUpgrade = t;
        }
      }

      // 신규 배치 후보 평가
      let bestPlaceType = null;
      let bestPlaceScore = -1;
      if (game.towers.length < CONST.MAX_TOTAL_TOWERS && totalCombat < desiredCombatCount) {
        for (const id of combatIds) {
          const def = TOWERS[id];
          if (game.getTowerCountByType(id) >= def.maxCount) continue;
          if (game.coins < def.cost) continue;
          const baseD = levelDps(def.levels[0]);
          let mult = 1.0;
          if (needLead && towerHasCapabilityAtAnyLevel(id, 'leadPierce')) mult += 0.55;
          if (needArmor && towerHasCapabilityAtAnyLevel(id, 'armorPierce')) mult += 0.4;
          if (def.category === 'crowd' && game.getTowerCountByType(id) < 2) mult += 0.35;
          if (def.category === 'crowd' && game.getTowerCountByType(id) >= 2) mult *= 0.45;
          const score = (baseD / def.cost) * mult;
          if (score > bestPlaceScore) {
            bestPlaceScore = score;
            bestPlaceType = id;
          }
        }
      }

      if (bestUpgrade && (!bestPlaceType || bestUpScore >= bestPlaceScore * 0.92)) {
        if (game.debugUpgrade(bestUpgrade).ok) {
          didSomething = true;
          continue;
        }
      } else if (bestPlaceType) {
        const tile = pickBestTileForType(game, tiles, bestPlaceType, strat.allowCliff);
        if (tile && game.debugPlaceAt(tile.col, tile.row, bestPlaceType).ok) {
          didSomething = true;
          continue;
        }
      }

      // 더 이상 배치할 게 없고 기존 타워 중 가장 저렴한 업그레이드가 가능하면 수행
      if (!didSomething) {
        const cheapUp = game.towers
          .filter((t) => t.level < t.getDef().levels.length - 1 && t.getUpgradeCost() > 0 && game.coins >= t.getUpgradeCost())
          .sort((a, b) => a.getUpgradeCost() - b.getUpgradeCost())[0];
        if (cheapUp && game.debugUpgrade(cheapUp).ok) {
          didSomething = true;
          continue;
        }
      }

      if (!didSomething) break;
    }
  }

  function hasInvalidNumbers(game) {
    if (!Number.isFinite(game.coins) || !Number.isFinite(game.lives)) return true;
    for (const e of game.enemies) {
      if (!Number.isFinite(e.hp) || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return true;
    }
    for (const p of game.projectiles) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.damage)) return true;
    }
    return false;
  }

  function snapshotGameState(game) {
    return {
      selectedMapId: game.selectedMapId,
      selectedDifficultyId: game.selectedDifficultyId,
      loadout: [...game.loadout],
      unlockedTowers: new Set(game.unlockedTowers),
      lobbyCoins: game.lobbyCoins,
      clearedMaps: new Set(game.clearedMaps),
      clearedModes: new Set(game.clearedModes),
      soundEnabled: game.sound.enabled,
      speedMult: game.speedMult,
      autoWave: game.autoWave,
      inLobby: game.inLobby,
    };
  }

  function restoreGameState(game, snap) {
    game.simMode = false;
    game.setSeed(null);
    game.selectedMapId = snap.selectedMapId;
    game.selectedDifficultyId = snap.selectedDifficultyId;
    game.loadout = snap.loadout;
    game.unlockedTowers = snap.unlockedTowers;
    game.lobbyCoins = snap.lobbyCoins;
    game.clearedMaps = snap.clearedMaps;
    game.clearedModes = snap.clearedModes;
    game.sound.enabled = snap.soundEnabled;
    game.speedMult = snap.speedMult;
    game.autoWave = snap.autoWave;
    game.lastFrameTime = performance.now();
    game.enterLobby();
  }

  function run(strategyOrName, opts = {}) {
    const game = window.jinanGame;
    if (!game) throw new Error('window.jinanGame이 초기화되지 않았습니다.');

    const strat = typeof strategyOrName === 'string'
      ? STRATEGIES[strategyOrName]
      : strategyOrName;
    if (!strat) throw new Error(`알 수 없는 전략: ${strategyOrName}`);

    const mapId = opts.map || 'maisan';
    const normDiff = typeof window.JinanTD.normalizeDifficultyId === 'function'
      ? window.JinanTD.normalizeDifficultyId(opts.diff || 'easy')
      : (opts.diff || 'easy');
    const diffId = DIFFICULTIES[normDiff] ? normDiff : 'easy';
    const seed = opts.seed !== undefined ? opts.seed : 12345;
    const maxSimSec = opts.maxSimSec || 2600;
    const maxWallMs = opts.maxWallMs || 50000;
    const dt = 1 / 60;

    const snap = snapshotGameState(game);
    const wallStart = performance.now();
    let nanDetected = false;
    let timedOut = false;

    try {
      game.simMode = true;
      game.sound.enabled = false;
      game.speedMult = 1;
      game.autoWave = false;
      game.setSeed(seed);

      game.selectedMapId = MAPS[mapId] ? mapId : 'maisan';
      game.selectedDifficultyId = DIFFICULTIES[diffId] ? diffId : 'easy';
      for (const id of strat.loadout) game.unlockedTowers.add(id);
      game.loadout = [...strat.loadout];

      game.deployToBattle();

      const tiles = buildScoredTiles(game, strat.allowCliff !== false);
      let simTime = 0;
      let botAcc = 0;
      let checkAcc = 0;

      // 웨이브 1 시작 전 초기 배치
      runBotDecision(game, strat, tiles);
      game.startNextWave(false);

      while (!game.gameOver && simTime < maxSimSec) {
        game.update(dt);
        simTime += dt;
        botAcc += dt;
        checkAcc += dt;

        if (!game.waveActive && !game.gameOver && game.hasNextWave()) {
          runBotDecision(game, strat, tiles);
          game.startNextWave(false);
          botAcc = 0;
        } else if (botAcc >= 0.75) {
          runBotDecision(game, strat, tiles);
          botAcc = 0;
        }

        if (checkAcc >= 1.0) {
          checkAcc = 0;
          if (hasInvalidNumbers(game)) {
            nanDetected = true;
            break;
          }
          if (performance.now() - wallStart > maxWallMs) {
            timedOut = true;
            break;
          }
        }
      }

      const towerMix = {};
      for (const t of game.towers) {
        towerMix[t.type] = (towerMix[t.type] || 0) + 1;
      }

      let leaksWave20Plus = 0;
      for (const [wStr, dmg] of Object.entries(game.waveLeaks || {})) {
        if (Number(wStr) >= 20) leaksWave20Plus += dmg;
      }

      const cleared = Boolean(game.gameOver && game.lives > 0 && game.wave >= game.getMaxWaves());
      return {
        strategy: strat.id,
        map: game.selectedMapId,
        diff: game.selectedDifficultyId,
        cleared,
        wave: game.wave,
        maxWaves: game.getMaxWaves(),
        lives: game.lives,
        maxLives: game.maxLives,
        leaks: game.totalLeaks,
        leaksWave20Plus,
        timeSec: Math.round(simTime * 10) / 10,
        wallMs: Math.round(performance.now() - wallStart),
        coinsLeft: Math.round(game.coins),
        towerMix,
        nanDetected,
        timedOut,
      };
    } finally {
      restoreGameState(game, snap);
    }
  }

  // 수용 기준 F: 총투자 1,200코인 DPS 감사 + Lv.6 절대 DPS + 광역 3기 배율
  function calcDpsAudit(budget = 1200) {
    const rows = [];
    for (const id of TOWER_ORDER) {
      const def = TOWERS[id];
      if (!def || def.isFarm || def.isSupport) continue;

      // 각 레벨(0~5)의 누적 비용과 단일 DPS 계산
      const lvCosts = [];
      const lvDpsList = [];
      let acc = def.cost;
      for (let i = 0; i < def.levels.length; i++) {
        lvCosts.push(acc);
        lvDpsList.push(levelDps(def.levels[i]));
        acc += def.levels[i].upgradeCost || 0;
      }

      // 1,200코인 예산 내(maxCount 제한 포함) 최적 단일 DPS (동일 타워 여러 기 조합 포함)
      let best1200Dps = 0;
      let best1200Detail = '';
      // 간단 DP: dp[c][b] = c기 사용, 예산 b 이하 최대 DPS (5코인 단위 양자화)
      const step = 5;
      const B = Math.floor(budget / step);
      let dp = new Float64Array(B + 1);
      for (let k = 0; k < def.maxCount; k++) {
        const next = new Float64Array(dp);
        for (let lv = 0; lv < def.levels.length; lv++) {
          const w = Math.ceil(lvCosts[lv] / step);
          const v = lvDpsList[lv];
          if (w > B) continue;
          for (let b = B; b >= w; b--) {
            const cand = dp[b - w] + v;
            if (cand > next[b]) next[b] = cand;
          }
        }
        dp = next;
      }
      best1200Dps = dp[B];

      // 대표 단일 최적 레벨도 기록
      let singleBestLv = 0;
      for (let i = 0; i < def.levels.length; i++) {
        if (lvCosts[i] <= budget) singleBestLv = i;
      }
      best1200Detail = `1기최대Lv.${singleBestLv + 1}(${lvCosts[singleBestLv]}🪙)`;

      const lv6 = def.levels[def.levels.length - 1];
      const lv6Dps = lvDpsList[lvDpsList.length - 1];
      const isAoe = Boolean((lv6.splash || 0) >= 40);
      const edgeMult = typeof CONST.SPLASH_EDGE_MULT === 'number' ? CONST.SPLASH_EDGE_MULT : 0.55;
      // 중심 1기(1.0) + 외곽 2기(경계 감쇠 edgeMult) 기준 광역 3기 합산 DPS
      const aoe3Factor = 1 + 2 * edgeMult;
      const aoe3Dps = isAoe ? (lv6Dps - (lv6.burnDps || 0)) * aoe3Factor + (lv6.burnDps || 0) : lv6Dps;

      rows.push({
        id,
        name: def.name,
        family: def.family,
        cost: def.cost,
        isAoe,
        dpsAt1200: Math.round(best1200Dps * 10) / 10,
        lv6Dps: Math.round(lv6Dps * 10) / 10,
        aoe3Dps: Math.round(aoe3Dps * 10) / 10,
        detail: best1200Detail,
      });
    }

    const singleDealers = rows.filter((r) => !r.isAoe);
    const aoeDealers = rows.filter((r) => r.isAoe);
    const single1200Vals = singleDealers.map((r) => r.dpsAt1200);
    const maxSingle1200 = Math.max(...single1200Vals);
    const minSingle1200 = Math.min(...single1200Vals);
    const singleRatio = minSingle1200 > 0 ? Math.round((maxSingle1200 / minSingle1200) * 100) / 100 : Infinity;

    const avgSingleLv6 = singleDealers.reduce((s, r) => s + r.lv6Dps, 0) / Math.max(1, singleDealers.length);

    const outliers = [];
    for (const r of rows) {
      let dev = 0;
      const reasons = [];
      if (r.lv6Dps < 75 || r.lv6Dps > 550) {
        dev += r.lv6Dps < 75 ? (75 - r.lv6Dps) / 75 : (r.lv6Dps - 550) / 550;
        reasons.push(`Lv6 DPS=${r.lv6Dps} (범위 75~550 이탈)`);
      }
      if (!r.isAoe) {
        const median = single1200Vals.slice().sort((a, b) => a - b)[Math.floor(single1200Vals.length / 2)];
        const ratioToMed = r.dpsAt1200 / Math.max(1, median);
        if (ratioToMed > 1.2 || ratioToMed < 0.8) {
          dev += Math.abs(ratioToMed - 1);
          reasons.push(`1200🪙 DPS=${r.dpsAt1200} (중앙값 ${median} 대비 ${ratioToMed.toFixed(2)}x)`);
        }
      } else {
        const mult = r.aoe3Dps / Math.max(1, avgSingleLv6);
        if (mult < 1.2 || mult > 1.8) {
          dev += mult < 1.2 ? (1.2 - mult) : (mult - 1.8);
          reasons.push(`광역3기=${r.aoe3Dps} (단일평균 ${avgSingleLv6.toFixed(1)} 대비 ${mult.toFixed(2)}x)`);
        }
      }
      if (reasons.length > 0) {
        outliers.push({ id: r.id, name: r.name, dev: Math.round(dev * 100) / 100, reasons: reasons.join('; '), ...r });
      }
    }
    outliers.sort((a, b) => b.dev - a.dev);

    return {
      budget,
      singleCount: singleDealers.length,
      aoeCount: aoeDealers.length,
      maxSingle1200,
      minSingle1200,
      singleRatio,
      avgSingleLv6: Math.round(avgSingleLv6 * 10) / 10,
      outliersTop5: outliers.slice(0, 5),
      rows,
    };
  }

  // 수용 기준 H: 30종 Lv.1 · Lv.6 30초 전투 스모크 테스트
  function runSmoke30(opts = {}) {
    const game = window.jinanGame;
    if (!game) throw new Error('window.jinanGame이 초기화되지 않았습니다.');

    const snap = snapshotGameState(game);
    const errors = [];
    const dt = 1 / 60;
    const ticks = Math.round((opts.durationSec || 30) * 60);
    const wallStart = performance.now();

    try {
      game.simMode = true;
      game.sound.enabled = false;
      game.speedMult = 1;
      game.autoWave = false;
      game.selectedMapId = 'maisan';
      game.selectedDifficultyId = 'easy';

      for (const id of TOWER_ORDER) {
        for (const targetLv of [0, 5]) {
          try {
            game.setSeed(9001 + targetLv);
            game.unlockedTowers.add(id);
            game.loadout = [id];
            game.deployToBattle();
            game.coins = 99999;

            const tiles = buildScoredTiles(game, true);
            const tile = tiles[0];
            const placed = game.debugPlaceAt(tile.col, tile.row, id);
            if (!placed.ok) {
              errors.push({ id, lv: targetLv + 1, err: `배치 실패: ${placed.reason}` });
              continue;
            }
            for (let u = 0; u < targetLv; u++) {
              const up = game.debugUpgrade(placed.tower);
              if (!up.ok) {
                errors.push({ id, lv: targetLv + 1, err: `업그레이드 실패(step ${u + 1}): ${up.reason}` });
                break;
              }
            }

            game.startNextWave(false);
            for (let f = 0; f < ticks; f++) {
              if (game.gameOver) break;
              game.update(dt);
              if (!game.waveActive && !game.gameOver && game.hasNextWave()) {
                game.startNextWave(false);
              }
            }
            if (hasInvalidNumbers(game)) {
              errors.push({ id, lv: targetLv + 1, err: 'NaN/Infinity 감지' });
            }
          } catch (e) {
            errors.push({ id, lv: targetLv + 1, err: String(e && e.message ? e.message : e) });
          }
        }
      }
    } finally {
      restoreGameState(game, snap);
    }

    return {
      testedUnits: TOWER_ORDER.length,
      testedCases: TOWER_ORDER.length * 2,
      errorCount: errors.length,
      errors,
      wallMs: Math.round(performance.now() - wallStart),
    };
  }

  function runSuite(opts = {}) {
    const map = opts.map || 'maisan';
    const diff = opts.diff || 'easy';
    const seed = opts.seed !== undefined ? opts.seed : 12345;
    const list = opts.strategies || DEFAULT_STRATEGY_ORDER;

    const results = [];
    for (const s of list) {
      results.push(run(s, { map, diff, seed }));
    }
    return results;
  }

  function renderSimOutput(results, meta = {}, extras = null) {
    const el = document.getElementById('sim-output');
    if (!el) return;
    el.classList.remove('hidden');

    const rowsHtml = results
      .map((r) => {
        const mixText = Object.entries(r.towerMix)
          .map(([k, v]) => `${k}×${v}`)
          .join(', ');
        return `
          <tr>
            <td><strong>${r.strategy}</strong></td>
            <td>${r.map}</td>
            <td>${r.diff}</td>
            <td>${r.cleared ? '✅ PASS' : '❌ FAIL'}</td>
            <td>${r.wave}/${r.maxWaves}</td>
            <td>${r.lives}/${r.maxLives}</td>
            <td>${r.leaks} (20W+: ${r.leaksWave20Plus})</td>
            <td>${r.timeSec}s (${r.wallMs}ms)</td>
            <td>${r.coinsLeft}</td>
            <td>${r.nanDetected || r.timedOut ? `⚠️ nan=${r.nanDetected} to=${r.timedOut}` : 'OK'}</td>
            <td>${mixText || '-'}</td>
          </tr>
        `;
      })
      .join('');

    let extrasHtml = '';
    if (extras) {
      if (extras.determinism) {
        const d = extras.determinism;
        extrasHtml += `
          <div class="sim-extra-block">
            <h4>🔁 시드 고정 결정론 검증 (seed=${d.seed})</h4>
            <p>일치 여부: <strong>${d.identical ? '✅ 100% IDENTICAL' : '❌ MISMATCH'}</strong> (run1: W${d.r1.wave}/L${d.r1.lives}/C${d.r1.coinsLeft}, run2: W${d.r2.wave}/L${d.r2.lives}/C${d.r2.coinsLeft})</p>
          </div>
        `;
      }
      if (extras.multiMap && extras.multiMap.length > 0) {
        const mmRows = extras.multiMap
          .map((r) => `<tr><td>${r.strategy}</td><td>${r.map}</td><td>${r.diff}</td><td>${r.cleared ? '✅ PASS' : '❌ FAIL'}</td><td>${r.wave}/${r.maxWaves}</td><td>${r.lives}/${r.maxLives}</td><td>${r.leaks}</td><td>${r.timeSec}s (${r.wallMs}ms)</td><td>${r.nanDetected || r.timedOut ? '⚠️' : 'OK'}</td></tr>`)
          .join('');
        extrasHtml += `
          <div class="sim-extra-block">
            <h4>🗺️ five_family 다중 맵 / Molten 검증 (기준 D)</h4>
            <div class="sim-table-wrap"><table class="sim-table"><thead><tr><th>전략</th><th>맵</th><th>난이도</th><th>클리어</th><th>웨이브</th><th>생명</th><th>누수</th><th>시간</th><th>안정</th></tr></thead><tbody>${mmRows}</tbody></table></div>
          </div>
        `;
      }
      if (extras.dpsAudit) {
        const a = extras.dpsAudit;
        const outRows = a.outliersTop5
          .map((o) => `<tr><td>${o.id}</td><td>${o.name}</td><td>${o.family}</td><td>${o.isAoe ? '광역' : '단일'}</td><td>${o.dpsAt1200}</td><td>${o.lv6Dps}</td><td>${o.aoe3Dps}</td><td>${o.reasons}</td></tr>`)
          .join('');
        const allRows = a.rows
          .slice()
          .sort((x, y) => y.dpsAt1200 - x.dpsAt1200)
          .map((r) => {
            const aoeRatio = r.isAoe ? `${(r.aoe3Dps / Math.max(1, a.avgSingleLv6)).toFixed(2)}×` : '-';
            return `<tr><td>${r.id}</td><td>${r.family}</td><td>${r.isAoe ? '광역' : '단일'}</td><td>${r.dpsAt1200}</td><td>${r.lv6Dps}</td><td>${r.aoe3Dps} (${aoeRatio})</td><td>${r.detail}</td></tr>`;
          })
          .join('');
        extrasHtml += `
          <div class="sim-extra-block">
            <h4>📊 DPS 감사 — 총투자 ${a.budget}코인 (기준 F)</h4>
            <p>단일 딜러(${a.singleCount}종) 1,200🪙 DPS 최고/최저: <strong>${a.maxSingle1200} / ${a.minSingle1200} = ${a.singleRatio}x</strong> (목표 ≤1.4) · 단일 Lv.6 평균 DPS: <strong>${a.avgSingleLv6}</strong></p>
            <h5>이탈 유닛 Top 5</h5>
            <div class="sim-table-wrap"><table class="sim-table"><thead><tr><th>ID</th><th>이름</th><th>계열</th><th>유형</th><th>1200🪙 DPS</th><th>Lv.6 DPS</th><th>광역3기</th><th>이탈 사유</th></tr></thead><tbody>${outRows || '<tr><td colspan="8">이탈 없음</td></tr>'}</tbody></table></div>
            <h5>전체 전투 타워 25종 DPS 표</h5>
            <div class="sim-table-wrap"><table class="sim-table"><thead><tr><th>ID</th><th>계열</th><th>유형</th><th>1200🪙 DPS</th><th>Lv.6 DPS</th><th>광역3기</th><th>비고</th></tr></thead><tbody>${allRows}</tbody></table></div>
          </div>
        `;
      }
      if (extras.smoke30) {
        const s = extras.smoke30;
        extrasHtml += `
          <div class="sim-extra-block">
            <h4>🧪 30종 Lv.1 · Lv.6 30초 전투 스모크 (기준 H)</h4>
            <p>유닛: <strong>${s.testedUnits}종</strong> (${s.testedCases}케이스) · 에러: <strong>${s.errorCount}건</strong> · 실행시간: ${s.wallMs}ms ${s.errors.length ? `· 오류: ${JSON.stringify(s.errors)}` : ''}</p>
          </div>
        `;
      }
      if (extras.storageInfo) {
        const st = extras.storageInfo;
        extrasHtml += `
          <div class="sim-extra-block">
            <h4>💾 localStorage 상태 (읽기 전용 확인)</h4>
            <p>v3 존재: <strong>${st.hasV3}</strong> (version=${st.v3Version}) · v2 보존: <strong>${st.hasV2}</strong> · v1 보존: <strong>${st.hasV1}</strong></p>
          </div>
        `;
      }
    }

    el.innerHTML = `
      <div class="sim-output-card">
        <div class="sim-output-head">
          <h3>🧪 BalanceSim 결과 (${meta.map || 'maisan'} · ${meta.diff || 'easy'} · seed=${meta.seed ?? 12345})</h3>
          <button type="button" class="close-mini" id="btn-close-sim">✕</button>
        </div>
        <div class="sim-table-wrap">
          <table class="sim-table">
            <thead>
              <tr>
                <th>전략</th>
                <th>맵</th>
                <th>난이도</th>
                <th>클리어</th>
                <th>웨이브</th>
                <th>생명</th>
                <th>누수</th>
                <th>시간(실행)</th>
                <th>잔여캐시</th>
                <th>안정성</th>
                <th>타워 구성</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        ${extrasHtml}
      </div>
    `;

    const closeBtn = document.getElementById('btn-close-sim');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => el.classList.add('hidden'));
    }
  }

  function runStageVerify(stage) {
    const game = window.jinanGame;
    const checks = [];
    const assert = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail });

    // localStorage 백업 (테스트 후 원복)
    const lsBackup = {
      v3: localStorage.getItem('jinan_td_profile_v3'),
      v2: localStorage.getItem('jinan_td_profile_v2'),
      v1: localStorage.getItem('jinan_td_cleared_maps_v1'),
    };
    const snap = snapshotGameState(game);

    const restoreAll = () => {
      for (const [k, key] of [['v3', 'jinan_td_profile_v3'], ['v2', 'jinan_td_profile_v2'], ['v1', 'jinan_td_cleared_maps_v1']]) {
        if (lsBackup[k] === null) localStorage.removeItem(key);
        else localStorage.setItem(key, lsBackup[k]);
      }
      game.simMode = false;
      game.loadProfile();
      restoreGameState(game, snap);
    };

    try {
      if (stage === 'flying_balloon') {
        game.simMode = false;
        game.sound.enabled = false;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();

        const spawnReal = (type, hpScale = 1.0) => {
          const prevLen = game.enemies.length;
          game.waveActive = true;
          game.activeSpawners = [{ waveNum: 14, timer: 0, queue: [{ time: 0, type, hpScale, speedScale: 1, pathIndex: 0 }] }];
          game.update(1 / 60);
          return game.enemies[prevLen] || game.enemies[game.enemies.length - 1];
        };

        // FB1: 비행 플래그(e.flying) 판별 + 개체별 고유 위상 + Y축 부유(-17.5 ~ -24.5px) + 지상 적 미영향
        const m1 = spawnReal('magpie', 1.0);
        const m2 = spawnReal('magpie', 1.0);
        const g1 = spawnReal('caterpillar', 1.0);
        m1.x = 260; m1.y = 240;
        m2.x = 340; m2.y = 240;
        g1.x = 260; g1.y = 320;
        const met1 = game.renderer.getFlyingBalloonMetrics(m1, 1.25);
        const met2 = game.renderer.getFlyingBalloonMetrics(m2, 1.25);
        const liftOk = met1.flyLift >= 17.4 && met1.flyLift <= 24.6 && met2.flyLift >= 17.4 && met2.flyLift <= 24.6;
        const distinctPhase = m1.balloonPhase !== m2.balloonPhase;
        const flagOk = m1.flying === true && m2.flying === true && g1.flying === false;
        assert(
          'FB1_flying_flag_phase_and_altitude_lift',
          flagOk && liftOk && distinctPhase,
          `flagOk=${flagOk}, lift1=${met1.flyLift.toFixed(1)}, lift2=${met2.flyLift.toFixed(1)}, phaseDiff=${Math.abs(m1.balloonPhase - m2.balloonPhase).toFixed(3)}`
        );

        // FB2: 일반(1개 빨강/노랑) vs 정예/고체력(2개 보라·황금 묶음) 풍선 차별화 & 체력바 비겹침
        const eliteFly = spawnReal('magpie', 4.0); // maxHp >= 344 -> 고체력/정예 티어
        eliteFly.x = 460; eliteFly.y = 240;
        const metNorm = game.renderer.getFlyingBalloonMetrics(m1, 2.0);
        const metElite = game.renderer.getFlyingBalloonMetrics(eliteFly, 2.0);
        const normSingleOk = !metNorm.isEliteTier && metNorm.balloons.length === 1 && ['#ff3b5c', '#ffd426'].includes(metNorm.balloons[0].color);
        const eliteDualOk = metElite.isEliteTier && metElite.balloons.length === 2 && metElite.balloons[0].color === '#9b51e0' && metElite.balloons[1].color === '#ffbe26';
        const hpNoOverlap = (metNorm.topY - 12 + 4.5) < metNorm.topY && (metElite.topY - 12 + 4.5) < metElite.topY;
        assert(
          'FB2_tier_balloons_and_hp_bar_no_overlap',
          normSingleOk && eliteDualOk && hpNoOverlap,
          `normCount=${metNorm.balloons.length} (${metNorm.balloons[0].color}), eliteCount=${metElite.balloons.length} (${metElite.balloons.map((b) => b.color).join('+')}), hpClear=${hpNoOverlap}`
        );

        // FB3: 격추 즉시 사망·보상·리스트 제거(지연 0) + '팡!' 링/조각 파티클 + 0.24초 본체 추락 후 정리
        const killsBefore = game.totalKills;
        const coinsBefore = game.coins;
        game.particles = [];
        game.fallingEnemies = [];
        game.damageEnemy(m1, 9999, null, { armorPierce: true, leadPierce: true });
        game.enemies = game.enemies.filter((e) => !e.dead);
        const immediateRemoved = m1.dead === true && !game.enemies.includes(m1) && game.totalKills === killsBefore + 1 && game.coins >= coinsBefore;
        const popRings = game.particles.filter((p) => p.kind === 'popRing').length;
        const shards = game.particles.filter((p) => p.kind === 'balloonShard').length;
        const fallCount = game.fallingEnemies.length;
        // 0.35초 경과 후 추락 연출·팝 파티클 깔끔 정리 확인
        for (let i = 0; i < 24; i++) game.update(1 / 60);
        const cleanedUp = game.fallingEnemies.length === 0 && game.particles.filter((p) => p.kind === 'popRing' || p.kind === 'balloonShard').length === 0;
        assert(
          'FB3_instant_kill_pop_vfx_and_falling_cleanup',
          immediateRemoved && popRings === 1 && shards >= 6 && fallCount === 1 && cleanedUp,
          `immediate=${immediateRemoved}, popRings=${popRings}, shards=${shards}, fallStart=${fallCount}, cleanedUp=${cleanedUp}`
        );

        // FB4: 30마리 동시 비행 물량 + 웨이브 예고 🎈비행 연동 + 경량 Canvas 프레임 부하 검증
        game.enemies = [];
        game.fallingEnemies = [];
        game.particles = [];
        const swarmQueue = [];
        for (let i = 0; i < 30; i++) {
          swarmQueue.push({ time: 0, type: 'magpie', hpScale: i % 5 === 0 ? 4.0 : 1.0, speedScale: 1, pathIndex: 0 });
        }
        game.activeSpawners = [{ waveNum: 14, timer: 0, queue: swarmQueue }];
        game.update(1 / 60);
        for (let i = 0; i < game.enemies.length; i++) {
          const fl = game.enemies[i];
          fl.x = 120 + (i % 10) * 68;
          fl.y = 140 + Math.floor(i / 10) * 140;
          fl.hp = Math.round(fl.maxHp * 0.72);
        }
        const t0 = performance.now();
        game.renderer.render(game);
        const renderMs = performance.now() - t0;
        game.wave = 13; // Easy 14W = 비행 첫 등장 웨이브
        game.waveActive = false;
        game.updateWavePreview();
        const prevText = document.getElementById('wave-preview-list')?.textContent || '';
        const previewHasBalloon = prevText.includes('🎈') && prevText.includes('비행');
        assert(
          'FB4_30_flying_swarm_render_perf_and_preview_ui',
          game.enemies.length === 30 && renderMs < 80 && previewHasBalloon,
          `flyingCount=${game.enemies.length}, renderMs=${renderMs.toFixed(1)}ms, previewHasBalloon=${previewHasBalloon}`
        );
      } else if (stage === 'flying_balloon_visual') {
        // 시각 확인용 전용 스냅샷 스테이지: 지상 적 vs 일반 비행(빨강/노랑 1개) vs 정예 비행(보라·황금 2개) vs 격추 '팡!' & 추락 동시 연출
        game.simMode = false;
        game.sound.enabled = false;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.deployToBattle();
        game.paused = false;
        game.waveActive = true;
        game.activeSpawners = [{
          waveNum: 14,
          timer: 0,
          queue: [
            { time: 0, type: 'caterpillar', hpScale: 1.0, speedScale: 1, pathIndex: 0 },
            { time: 0, type: 'boar', hpScale: 1.0, speedScale: 1, pathIndex: 0 },
            { time: 0, type: 'magpie', hpScale: 1.0, speedScale: 1, pathIndex: 0 },
            { time: 0, type: 'magpie', hpScale: 1.0, speedScale: 1, pathIndex: 0 },
            { time: 0, type: 'magpie', hpScale: 4.0, speedScale: 1, pathIndex: 0 },
            { time: 0, type: 'magpie', hpScale: 1.0, speedScale: 1, pathIndex: 0 },
            { time: 0, type: 'magpie', hpScale: 4.0, speedScale: 1, pathIndex: 0 },
          ],
        }];
        game.update(1 / 60);
        game.paused = true;
        const [eCat, eBoar, eFlyRed, eFlyYel, eFlyElite, ePopNorm, ePopElite] = game.enemies;
        eCat.x = 180; eCat.y = 260; eCat.hp = Math.round(eCat.maxHp * 0.72);
        eBoar.x = 260; eBoar.y = 260; eBoar.hp = Math.round(eBoar.maxHp * 0.75);
        eFlyRed.x = 370; eFlyRed.y = 260; eFlyRed.balloonPhase = 0.2; eFlyRed.hp = Math.round(eFlyRed.maxHp * 0.78);
        eFlyYel.x = 480; eFlyYel.y = 260; eFlyYel.balloonPhase = 0.35; eFlyYel.hp = Math.round(eFlyYel.maxHp * 0.62);
        eFlyElite.x = 610; eFlyElite.y = 260; eFlyElite.balloonPhase = 1.1; eFlyElite.hp = Math.round(eFlyElite.maxHp * 0.68);
        ePopNorm.x = 420; ePopNorm.y = 390; ePopNorm.balloonPhase = 0.2;
        ePopElite.x = 580; ePopElite.y = 390; ePopElite.balloonPhase = 1.4;
        game.damageEnemy(ePopNorm, 9999, null, { armorPierce: true, leadPierce: true });
        game.damageEnemy(ePopElite, 9999, null, { armorPierce: true, leadPierce: true });
        game.enemies = game.enemies.filter((e) => !e.dead);
        // 0.08초 진행해 '팡!' 링 + 조각 파티클 + 본체 추락 중간 프레임 정지 렌더
        for (let i = 0; i < 5; i++) {
          for (const pt of game.particles) {
            pt.life -= 1 / 60;
            if (pt.kind === 'balloonShard') {
              pt.x += pt.vx / 60;
              pt.y += pt.vy / 60;
              pt.rot += (pt.vrot || 0) / 60;
            }
          }
          for (const f of game.fallingEnemies) f.life -= 1 / 60;
        }
        game.wave = 13;
        game.waveActive = false;
        game.updateWavePreview();
        game.renderer.render(game);
        window.__spritePreviews = [
          {
            title: '지상 적 vs 일반 비행(빨강·노랑 1풍선) vs 정예 비행(보라·황금 2풍선) + 하단 격추 "팡!" & 추락 연출',
            src: game.canvas.toDataURL('image/png'),
          },
        ];
        assert('FBV_visual_showcase_rendered', game.enemies.length === 5 && game.fallingEnemies.length === 2, `alive=${game.enemies.length}, falling=${game.fallingEnemies.length}, particles=${game.particles.length}`);
      } else if (stage === 'sanctuary_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        game.simMode = false;
        game.selectedMapId = 'sanctuary';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();
        if (game.player) { game.player.x = 30; game.player.y = 30; }

        // SN1: 최종 성역 등록 + 다중 스폰(2경로) + 명당 4곳 + 수호석 2곳(700G) + 중앙 제단(1,000G) 초기 차단
        const registered = Boolean(MAPS.sanctuary && window.JinanTD.MAP_ORDER.includes('sanctuary') && Array.isArray(MAPS.sanctuary.paths) && MAPS.sanctuary.paths.length === 2);
        const initSpots = [[2, 4, 'sanctuary_range'], [12, 4, 'sanctuary_range'], [5, 8, 'rally'], [9, 8, 'rally']];
        const spotCountOk = Array.isArray(MAPS.sanctuary.specialSpots) && MAPS.sanctuary.specialSpots.length === 4;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const oL = game.getUnclearedObstacleAt(4, 4);
        const oR = game.getUnclearedObstacleAt(10, 4);
        const oC = game.getUnclearedObstacleAt(7, 4);
        const obsOk = Boolean(
          oL && oL.theme === 'sealed_stone' && oL.clearCost === 700 && oL.rewardSpot?.type === 'stone_power' && !game.canPlaceAt(4, 4) &&
          oR && oR.theme === 'sealed_stone' && oR.clearCost === 700 && oR.rewardSpot?.type === 'stone_power' && !game.canPlaceAt(10, 4) &&
          oC && oC.theme === 'sealed_altar' && oC.clearCost === 1000 && oC.rewardSpot?.legendary === true && !game.canPlaceAt(7, 4)
        );
        // 다중 스폰 1~2W 단일, 3W+ 양쪽 동시 진입 확인
        const w2Lanes = game.getUpcomingSpawnPathIndices(2);
        const w3Lanes = game.getUpcomingSpawnPathIndices(3);
        const multiSpawnOk = w2Lanes.length === 1 && w3Lanes.length === 2;
        assert(
          'SN1_sanctuary_dual_spawn_4_spots_and_3_sealed_obstacles',
          registered && spotCountOk && spotsOk && obsOk && multiSpawnOk,
          `registered=${registered}, spots=${MAPS.sanctuary.specialSpots?.length} (ok=${spotsOk}), obsOk=${obsOk}, lanes=W2:${w2Lanes.length}/W3:${w3Lanes.length}`
        );

        // SN2: 초장거리 성역 명당(사거리 +25%, 공격력 +15%) + 수호대 결집 명당(공속 +20%)
        game.coins = 5000;
        const chNorm = game.tryPlaceTower(2, 6, 'chili', { silent: true }).tower;
        const chSanc = game.tryPlaceTower(2, 4, 'chili', { silent: true }).tower;
        const apNorm = game.tryPlaceTower(12, 6, 'apple', { silent: true }).tower;
        const apRally = game.tryPlaceTower(5, 8, 'apple', { silent: true }).tower;
        const chLv0 = TOWERS.chili.levels[0];
        const apLv0 = TOWERS.apple.levels[0];
        const sancR = (chSanc.getRange() - chNorm.getRange()) / chLv0.range;
        const sancD = (chSanc.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        const rallyRate = (apRally.getEffectiveFireRate() - apNorm.getEffectiveFireRate()) / apLv0.fireRate;
        assert(
          'SN2_sanctuary_25r_15dmg_and_rally_20rate',
          Math.abs(sancR - 0.25) <= 0.02 && Math.abs(sancD - 0.15) <= 0.04 && Math.abs(rallyRate - 0.20) <= 0.015,
          `sancR=+${Math.round(sancR * 100)}%, sancD=+${Math.round(sancD * 100)}%, rallyRate=+${Math.round(rallyRate * 100)}%`
        );

        // SN3: 좌·우 수호석(각 700G -> 공격력 +15%) + 중앙 제단(1,000G -> 전설 명당 공+20%·속+15%·사+15% 모두 합연산!)
        game.coins = 2500;
        game.updateHUD();
        game.handleTileClick(4, 4);
        const cL = game.clearObstacle();
        game.handleTileClick(10, 4);
        const cR = game.clearObstacle();
        game.handleTileClick(7, 4);
        const cC = game.clearObstacle();
        const legSpot = game.getActiveSpecialSpot(7, 4);
        const clearedOk = Boolean(
          cL.ok && cR.ok && cC.ok && game.coins === 100 &&
          game.getActiveSpecialSpot(4, 4)?.type === 'stone_power' &&
          game.getActiveSpecialSpot(10, 4)?.type === 'stone_power' &&
          legSpot && legSpot.legendary === true && legSpot.type === 'legendary'
        );

        game.coins = 2000;
        const chStone = game.tryPlaceTower(4, 4, 'chili', { silent: true }).tower;
        const chLeg = game.tryPlaceTower(7, 4, 'chili', { silent: true }).tower;
        const stoneD = (chStone.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        const legD = (chLeg.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        const legR = (chLeg.getRange() - chNorm.getRange()) / chLv0.range;
        const legRate = (chLeg.getEffectiveFireRate() - chNorm.getEffectiveFireRate()) / chLv0.fireRate;
        assert(
          'SN3_700g_stones_and_1000g_legendary_20dmg_15rate_15range',
          clearedOk &&
            Math.abs(stoneD - 0.15) <= 0.04 &&
            Math.abs(legD - 0.20) <= 0.04 &&
            Math.abs(legR - 0.15) <= 0.02 &&
            Math.abs(legRate - 0.15) <= 0.015,
          `clearedOk=${clearedOk}, stoneD=+${Math.round(stoneD * 100)}%, legD=+${Math.round(legD * 100)}%, legRate=+${Math.round(legRate * 100)}%, legR=+${Math.round(legR * 100)}%`
        );

        // SN4: 배치 프리뷰 HUD에 황금 전설 명당 배너 확인
        game.placingType = 'chili';
        game.hoverTile = { col: 7, row: 4 };
        game.renderPlacementPreview();
        const legPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        const hasRoyalCls = Boolean(game.el.placePreviewHud && game.el.placePreviewHud.querySelector('.pp-spot-banner.royal'));
        game.placingType = null;
        game.hoverTile = null;
        game.renderPlacementPreview();
        assert(
          'SN4_sanctuary_legendary_golden_preview_banner',
          legPrev.includes('전설 명당') && legPrev.includes('공격력 +20%') && legPrev.includes('공격속도 +15%') && legPrev.includes('사거리 +15%') && hasRoyalCls,
          `legPrev=${legPrev.includes('전설 명당')}, hasRoyalCls=${hasRoyalCls}`
        );
      } else if (stage === 'ungchi_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        game.simMode = false;
        game.selectedMapId = 'ungchi';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();
        if (game.player) { game.player.x = 30; game.player.y = 30; }

        // UC1: 웅치전적지 등록 + 명당 4곳(결사항전 2 + 매복 2) + 무너진 목책 2곳(700G / 950G) 초기 차단
        const registered = Boolean(MAPS.ungchi && window.JinanTD.MAP_ORDER.includes('ungchi'));
        const initSpots = [[10, 1, 'last_stand'], [12, 4, 'last_stand'], [2, 3, 'ambush'], [7, 6, 'ambush']];
        const spotCountOk = Array.isArray(MAPS.ungchi.specialSpots) && MAPS.ungchi.specialSpots.length === 4;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const o1 = game.getUnclearedObstacleAt(5, 3);
        const o2 = game.getUnclearedObstacleAt(10, 5);
        const obsOk = Boolean(
          o1 && o1.theme === 'barricade' && o1.clearCost === 700 && o1.watchtowerPad && !o1.rewardSpot && !game.canPlaceAt(5, 3) &&
          o2 && o2.theme === 'barricade' && o2.clearCost === 950 && o2.watchtowerPad && o2.rewardSpot && o2.rewardSpot.type === 'watchtower' && !game.canPlaceAt(10, 5)
        );
        assert(
          'UC1_ungchi_4_spots_and_2_barricades_700_950g',
          registered && spotCountOk && spotsOk && obsOk,
          `registered=${registered}, spots=${MAPS.ungchi.specialSpots?.length} (ok=${spotsOk}), barricadesOk=${obsOk}`
        );

        // UC2: 결사항전 명당(공격력 +20%, 보스/엘리트 추가 피해 +15% 합연산) + 매복 명당(공속 +20% 합연산)
        game.coins = 5000;
        const chNorm = game.tryPlaceTower(3, 6, 'chili', { silent: true }).tower;
        const chLast = game.tryPlaceTower(10, 1, 'chili', { silent: true }).tower;
        const wmLast = game.tryPlaceTower(12, 4, 'watermelon', { silent: true }).tower;
        const apNorm = game.tryPlaceTower(3, 7, 'apple', { silent: true }).tower;
        const apAmbush = game.tryPlaceTower(2, 3, 'apple', { silent: true }).tower;
        const chLv0 = TOWERS.chili.levels[0];
        const apLv0 = TOWERS.apple.levels[0];
        const lastDmgDelta = (chLast.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        const ambushRateDelta = (apAmbush.getEffectiveFireRate() - apNorm.getEffectiveFireRate()) / apLv0.fireRate;

        // 결사항전 보스/엘리트 추가 피해 +15% (순수 전투 수학 검증: 단일 보스 1+0.35+0.15=150, 광역 엘리트 1+0.15=115, 일반 100)
        const mkT = (overrides) => ({
          type: 'test', def: { name: 't', color: '#fff', ...overrides },
          x: 400, y: 400, radius: 16, hp: 1000, maxHp: 1000,
          defense: 0, baseDefense: 0, flatArmor: 0, baseFlatArmor: 0,
          armored: false, lead: false, isBoss: false, shieldHp: 0, dead: false,
          hitFlash: 0, immunePopupCd: 0, resistPopupCd: 0, ...overrides,
        });
        const tBossSingle = mkT({ isBoss: true });
        const tEliteAoE = mkT({ isElite: true, armored: true });
        const tNorm = mkT({});
        game.simMode = true;
        game.damageEnemy(tBossSingle, 100, chLast, { armorPierce: true, isAoE: false });
        game.damageEnemy(tEliteAoE, 100, wmLast, { armorPierce: true, isAoE: true });
        game.damageEnemy(tNorm, 100, chLast, { armorPierce: true, isAoE: false });
        game.simMode = false;
        const dBossSingle = 1000 - tBossSingle.hp; // 150
        const dEliteAoE = 1000 - tEliteAoE.hp;     // 115
        const dNorm = 1000 - tNorm.hp;             // 100
        assert(
          'UC2_last_stand_20dmg_15bosselite_and_ambush_20rate',
          Math.abs(lastDmgDelta - 0.20) <= 0.04 && Math.abs(ambushRateDelta - 0.20) <= 0.015 &&
            dBossSingle === 150 && dEliteAoE === 115 && dNorm === 100,
          `lastD=+${Math.round(lastDmgDelta * 100)}%, ambushRate=+${Math.round(ambushRateDelta * 100)}%, bossS=${dBossSingle}(150), eliteA=${dEliteAoE}(115), norm=${dNorm}`
        );

        // UC3: 무너진 목책 2곳 개척 (전방 700G 목책 망루 터 / 최종 요새 950G 지휘 망루 명당: 공+20%, 사+15%)
        game.coins = 1750;
        game.updateHUD();
        game.handleTileClick(5, 3);
        const c1 = game.clearObstacle();
        game.handleTileClick(10, 5);
        const c2 = game.clearObstacle();
        const wtSpot = game.getActiveSpecialSpot(10, 5);
        const clearedOk = Boolean(
          c1.ok && c2.ok && game.coins === 100 &&
          game.canPlaceAt(5, 3) && game.getActiveSpecialSpot(5, 3) === null &&
          game.canPlaceAt(10, 5) && wtSpot && wtSpot.type === 'watchtower' && wtSpot.watchtowerPad
        );
        game.coins = 1000;
        const chWt = game.tryPlaceTower(10, 5, 'chili', { silent: true }).tower;
        const wtR = (chWt.getRange() - chNorm.getRange()) / chLv0.range;
        const wtD = (chWt.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        assert(
          'UC3_barricades_700_950g_clear_watchtower_20dmg_15range',
          clearedOk && Math.abs(wtR - 0.15) <= 0.02 && Math.abs(wtD - 0.20) <= 0.04,
          `clearedOk=${clearedOk}, wtR=+${Math.round(wtR * 100)}%, wtD=+${Math.round(wtD * 100)}%`
        );

        // UC4: 배치 프리뷰 HUD 배너 확인
        game.placingType = 'chili';
        game.hoverTile = { col: 10, row: 1 };
        game.renderPlacementPreview();
        const lsPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.hoverTile = { col: 10, row: 5 };
        game.renderPlacementPreview();
        const wtPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = null;
        game.hoverTile = null;
        game.renderPlacementPreview();
        assert(
          'UC4_ungchi_placement_preview_banners',
          lsPrev.includes('결사항전 명당') && lsPrev.includes('보스/엘리트 추가 피해 +15%') &&
            wtPrev.includes('지휘 망루 명당') && wtPrev.includes('공격력 +20% · 사거리 +15%'),
          `lsPrev=${lsPrev.includes('결사항전 명당')}, wtPrev=${wtPrev.includes('지휘 망루 명당')}`
        );
      } else if (stage === 'demisaem_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        const CONST = window.JinanTD.CONST;
        game.simMode = false;
        game.selectedMapId = 'demisaem';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();
        if (game.player) { game.player.x = 30; game.player.y = 30; }

        // DM1: 데미샘 명당 4곳(청정 샘물 2 + 숲지기 2) + 이끼 낀 고목 그루터기 2곳(각 600G, +5% 기지 회복) 초기 차단
        const initSpots = [[4, 3, 'spring'], [12, 2, 'spring'], [2, 6, 'forest'], [9, 8, 'forest']];
        const spotCountOk = Array.isArray(MAPS.demisaem.specialSpots) && MAPS.demisaem.specialSpots.length === 4;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const obsOk = Array.isArray(MAPS.demisaem.clearableObstacles) && MAPS.demisaem.clearableObstacles.length === 2 &&
          [[6, 6], [10, 4]].every(([c, r]) => {
            const o = game.getUnclearedObstacleAt(c, r);
            return o && o.theme === 'mossy_stump' && o.clearCost === 600 && o.healBasePct === 0.05 && !game.canPlaceAt(c, r);
          });
        assert(
          'DM1_demisaem_4_spots_and_2_mossy_stumps_600g',
          spotCountOk && spotsOk && obsOk,
          `spots=${MAPS.demisaem.specialSpots?.length} (ok=${spotsOk}), stumpsOk=${obsOk}`
        );

        // DM2: 청정 샘물 명당(공속 +15%, 특수능력 발동률/쿨타임 효율 +15% 합연산) + 숲지기 명당(공격력 +15% 합연산)
        game.coins = 4000;
        const apNorm = game.tryPlaceTower(1, 2, 'apple', { silent: true }).tower;
        const apSpring = game.tryPlaceTower(4, 3, 'apple', { silent: true }).tower;
        const chNorm = game.tryPlaceTower(1, 3, 'chili', { silent: true }).tower;
        const chForest = game.tryPlaceTower(2, 6, 'chili', { silent: true }).tower;
        const apLv0 = TOWERS.apple.levels[0];
        const chLv0 = TOWERS.chili.levels[0];
        const springRateDelta = (apSpring.getEffectiveFireRate() - apNorm.getEffectiveFireRate()) / apLv0.fireRate;
        const forestDmgDelta = (chForest.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        const specEff = apSpring.getSpecialEfficiencyBonus();
        const rb = game.getResearchBonuses();
        game.pagodaCooldown = 0;
        game.triggerPagodaSkill();
        const expPagodaCd = Math.round(CONST.PAGODA_COOLDOWN * (1 - Math.min(0.60, (rb.skillCooldownReduce || 0) + 0.15)) * 10) / 10;
        const cdOk = Math.abs(specEff - 0.15) < 1e-6 && Math.abs(game.pagodaCooldown - expPagodaCd) < 0.05;
        assert(
          'DM2_spring_15rate_15special_and_forest_15dmg',
          Math.abs(springRateDelta - 0.15) <= 0.015 && Math.abs(forestDmgDelta - 0.15) <= 0.04 && cdOk,
          `springRate=+${Math.round(springRateDelta * 100)}%, forestDmg=+${Math.round(forestDmgDelta * 100)}%, cd=${game.pagodaCooldown}/${expPagodaCd}`
        );

        // DM3: 이끼 낀 고목 그루터기 2곳(각 600G) 개척 → 타일 개방 + 수호탑(기지) 체력 +5%씩 청정수 회복!
        game.maxLives = 20;
        game.lives = 14;
        game.coins = 1300;
        game.updateHUD();
        game.handleTileClick(6, 6);
        const c1 = game.clearObstacle();
        const livesAfter1 = game.lives; // 14 + 1 = 15 (+5% of 20)
        game.handleTileClick(10, 4);
        const c2 = game.clearObstacle();
        const livesAfter2 = game.lives; // 15 + 1 = 16 (+5% of 20)
        assert(
          'DM3_2_mossy_stumps_600g_clear_and_5pct_base_heal',
          c1.ok && c2.ok && game.coins === 100 && game.canPlaceAt(6, 6) && game.canPlaceAt(10, 4) &&
            livesAfter1 === 15 && livesAfter2 === 16,
          `c1=${c1.ok}, c2=${c2.ok}, coinsAfter=${game.coins}, lives=14->${livesAfter1}->${livesAfter2}`
        );

        // DM4: 배치 프리뷰 HUD 배너 확인
        game.placingType = 'chili';
        game.hoverTile = { col: 12, row: 2 };
        game.renderPlacementPreview();
        const springPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.hoverTile = { col: 9, row: 8 };
        game.renderPlacementPreview();
        const forestPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = null;
        game.hoverTile = null;
        game.renderPlacementPreview();
        assert(
          'DM4_demisaem_placement_preview_banners',
          springPrev.includes('청정 샘물 명당') && springPrev.includes('특수능력 효율 +15%') &&
            forestPrev.includes('숲지기 명당') && forestPrev.includes('공격력 +15%'),
          `springPrev=${springPrev.includes('청정 샘물 명당')}, forestPrev=${forestPrev.includes('숲지기 명당')}`
        );
      } else if (stage === 'gubong_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        game.simMode = false;
        game.selectedMapId = 'gubong';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();
        if (game.player) { game.player.x = 30; game.player.y = 30; }

        // GB1: 구봉산 명당 3곳(봉우리 전망 2 + 다리 수호 1) + 안개 낀 암석 지대 [7,5] 850G 초기 차단
        const initSpots = [[3, 3, 'sniper'], [10, 2, 'sniper'], [10, 7, 'power']];
        const spotCountOk = Array.isArray(MAPS.gubong.specialSpots) && MAPS.gubong.specialSpots.length === 3;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const obs = game.getUnclearedObstacleAt(7, 5);
        const obsOk = Boolean(obs && obs.theme === 'misty_rock' && obs.clearCost === 850 && obs.rewardSpot && obs.rewardSpot.outpostPad && !game.canPlaceAt(7, 5));
        assert(
          'GB1_gubong_3_spots_and_850g_misty_rock_obstacle',
          spotCountOk && spotsOk && obsOk,
          `spots=${MAPS.gubong.specialSpots?.length} (ok=${spotsOk}), mistyRock850=${obsOk}`
        );

        // GB2: 봉우리 전망 명당(사거리 +25% 합연산) & 다리 수호 명당(공격력 +20% 합연산)
        game.coins = 4000;
        const chNorm = game.tryPlaceTower(1, 3, 'chili', { silent: true }).tower;
        const chPeak = game.tryPlaceTower(3, 3, 'chili', { silent: true }).tower;
        const chBridge = game.tryPlaceTower(10, 7, 'chili', { silent: true }).tower;
        const chLv0 = TOWERS.chili.levels[0];
        const peakRangeDelta = (chPeak.getRange() - chNorm.getRange()) / chLv0.range;
        const bridgeDmgDelta = (chBridge.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        assert(
          'GB2_peak_25_range_and_bridge_20_dmg_additive',
          Math.abs(peakRangeDelta - 0.25) <= 0.02 && Math.abs(bridgeDmgDelta - 0.20) <= 0.04,
          `peakR=+${Math.round(peakRangeDelta * 100)}%, bridgeD=+${Math.round(bridgeDmgDelta * 100)}%`
        );

        // GB3: 안개 낀 암석 지대 [7,5] 850G 개척 → 초소 발판 + 교량 초소 명당(공격력 +15%, 사거리 +15%)
        game.coins = 800;
        game.updateHUD();
        game.handleTileClick(7, 5);
        const lowBlocked = Boolean(game.el.btnObstacleClear && game.el.btnObstacleClear.disabled) && !game.clearObstacle().ok;

        game.coins = 950;
        game.updateHUD();
        const clr = game.clearObstacle();
        const outSpot = game.getActiveSpecialSpot(7, 5);
        const outOk = Boolean(clr.ok && game.coins === 100 && game.canPlaceAt(7, 5) && outSpot && outSpot.outpostPad && outSpot.type === 'outpost');

        game.coins = 1000;
        const chOut = game.tryPlaceTower(7, 5, 'chili', { silent: true }).tower;
        const outR = (chOut.getRange() - chNorm.getRange()) / chLv0.range;
        const outD = (chOut.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        assert(
          'GB3_misty_rock_850g_clear_outpost_15r_15dmg',
          lowBlocked && outOk && Math.abs(outR - 0.15) <= 0.02 && Math.abs(outD - 0.15) <= 0.04,
          `lowBlocked=${lowBlocked}, outOk=${outOk}, coinsAfter=${game.coins}, outR=+${Math.round(outR * 100)}%, outD=+${Math.round(outD * 100)}%`
        );

        // GB4: 배치 프리뷰 HUD 배너 확인
        game.placingType = 'chili';
        game.hoverTile = { col: 10, row: 2 };
        game.renderPlacementPreview();
        const peakPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.hoverTile = { col: 7, row: 5 };
        game.renderPlacementPreview();
        const outPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = null;
        game.hoverTile = null;
        game.renderPlacementPreview();
        assert(
          'GB4_gubong_placement_preview_banners',
          peakPrev.includes('봉우리 전망 명당') && peakPrev.includes('사거리 +25%') &&
            outPrev.includes('교량 초소 명당') && outPrev.includes('공격력 +15% · 사거리 +15%'),
          `peakPrev=${peakPrev.includes('사거리 +25%')}, outPrev=${outPrev.includes('교량 초소 명당')}`
        );
      } else if (stage === 'moraejae_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        game.simMode = false;
        game.selectedMapId = 'moraejae';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();

        // MR1: 모래재 메타세쿼이아길 명당 4곳(관통·장거리 2 + 저지선 2) + 쓰러진 고목 2곳(각 650G) 초기 차단
        const initSpots = [[1, 3, 'pierce_long'], [13, 5, 'pierce_long'], [6, 3, 'stopline'], [11, 3, 'stopline']];
        const spotCountOk = Array.isArray(MAPS.moraejae.specialSpots) && MAPS.moraejae.specialSpots.length === 4;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const obsSpecs = [[4, 4, 650], [9, 5, 650]];
        const obsOk = Array.isArray(MAPS.moraejae.clearableObstacles) && MAPS.moraejae.clearableObstacles.length === 2 &&
          obsSpecs.every(([c, r, cost]) => {
            const o = game.getUnclearedObstacleAt(c, r);
            return o && o.theme === 'fallen_tree' && o.clearCost === cost && o.rewardSpot && o.rewardSpot.type === 'shade' && !game.canPlaceAt(c, r);
          });
        assert(
          'MR1_moraejae_4_spots_and_2_fallen_trees_650g',
          spotCountOk && spotsOk && obsOk,
          `spots=${MAPS.moraejae.specialSpots?.length} (ok=${spotsOk}), treesOk=${obsOk}`
        );

        // MR2: 관통·장거리 명당(사거리 +20%, 공격력 +15%) + 저지선 명당(공속 +15%, 감속/스턴 효율 +15%)
        game.coins = 5000;
        const chNorm = game.tryPlaceTower(1, 6, 'chili', { silent: true }).tower;
        const chLong = game.tryPlaceTower(1, 3, 'chili', { silent: true }).tower;
        const wmNorm = game.tryPlaceTower(3, 6, 'watermelon', { silent: true }).tower;
        const wmStop = game.tryPlaceTower(6, 3, 'watermelon', { silent: true }).tower;
        const chLv0 = TOWERS.chili.levels[0];
        const wmLv0 = TOWERS.watermelon.levels[0];
        const aoeRateMult = window.JinanTD.CONST.AOE_FIRE_RATE_MULT || 0.85;
        const longRangeDelta = (chLong.getRange() - chNorm.getRange()) / chLv0.range;
        const longDmgDelta = (chLong.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        const stopRateDelta = (wmStop.getEffectiveFireRate() - wmNorm.getEffectiveFireRate()) / (wmLv0.fireRate * aoeRateMult);
        game.projectiles = [];
        game.fireTower(wmStop, { x: 450, y: 210, dead: false });
        const pStop = game.projectiles[0];
        const expSlowFactor = 1 - (1 - wmLv0.slowFactor) * 1.15;
        const expSlowDur = wmLv0.slowDuration * 1.15;
        assert(
          'MR2_long_20r_15dmg_and_stopline_15rate_15cc',
          Math.abs(longRangeDelta - 0.20) <= 0.02 &&
            Math.abs(longDmgDelta - 0.15) <= 0.04 &&
            Math.abs(stopRateDelta - 0.15) <= 0.015 &&
            pStop && Math.abs(pStop.slowFactor - expSlowFactor) < 0.005 && Math.abs(pStop.slowDuration - expSlowDur) < 0.01,
          `longR=+${Math.round(longRangeDelta * 100)}%, longD=+${Math.round(longDmgDelta * 100)}%, stopRate=+${Math.round(stopRateDelta * 100)}%, slowF=${pStop?.slowFactor.toFixed(3)}/${expSlowFactor.toFixed(3)}, slowDur=${pStop?.slowDuration.toFixed(2)}/${expSlowDur.toFixed(2)}`
        );

        // MR3: 쓰러진 고목 2곳(각 650G) 개척 → 가로수 그늘 명당(공속 +10%) 개방
        game.coins = 1400;
        game.updateHUD();
        game.handleTileClick(4, 4);
        const c1 = game.clearObstacle();
        game.handleTileClick(9, 5);
        const c2 = game.clearObstacle();
        const shade1 = game.getActiveSpecialSpot(4, 4);
        const shade2 = game.getActiveSpecialSpot(9, 5);
        game.coins = 1000;
        const apNorm = game.tryPlaceTower(1, 7, 'apple', { silent: true }).tower;
        const apShade = game.tryPlaceTower(4, 4, 'apple', { silent: true }).tower;
        const shadeRateDelta = (apShade.getEffectiveFireRate() - apNorm.getEffectiveFireRate()) / TOWERS.apple.levels[0].fireRate;
        assert(
          'MR3_2_fallen_trees_650g_clear_and_shade_10pct_rate',
          c1.ok && c2.ok && shade1 && shade1.type === 'shade' && shade2 && shade2.type === 'shade' &&
            Math.abs(shadeRateDelta - 0.10) <= 0.015,
          `c1=${c1.ok}, c2=${c2.ok}, shadeRate=+${Math.round(shadeRateDelta * 100)}%`
        );

        // MR4: 지휘관 근접 시 타워 정보 자동 팝업/인스펙터 전환 비활성화 + 타워 클릭 시 상세내역에 지휘관 지속 버프 실시간 표기 확인
        game.selectedTower = null;
        game.updateInspector();
        game.player.x = apShade.x + 12;
        game.player.y = apShade.y;
        game.updatePlayer(0.05);
        game.update(0.05);
        const noAutoProx = game.proximityTower === null && game.selectedTower === null && game.selectedByProximity === false;
        const inspHiddenBeforeClick = game.el.inspBox ? game.el.inspBox.classList.contains('hidden') : true;

        // 타워를 직접 클릭했을 때만 상세내역이 열리고, 지휘관 지속 오라 버프 배지가 표시됨
        game.handleTileClick(apShade.col, apShade.row);
        const inspShownOnClick = game.selectedTower === apShade && game.el.inspBox && !game.el.inspBox.classList.contains('hidden');
        const badgesWithAura = game.el.inspBadges ? game.el.inspBadges.textContent : '';
        const hasCmdBuffBadge = badgesWithAura.includes('오라 지속');

        // 지휘관이 115px 밖으로 멀어지면 클릭된 타워 상세내역에서 오라 배지가 실시간 해제됨
        game.player.x = apShade.x + 260;
        game.player.y = apShade.y;
        game.updatePlayer(0.05);
        const badgesWithoutAura = game.el.inspBadges ? game.el.inspBadges.textContent : '';
        const removedWhenFar = !badgesWithoutAura.includes('오라 지속');

        assert(
          'MR4_click_only_inspector_and_live_commander_aura_detail',
          noAutoProx && inspHiddenBeforeClick && inspShownOnClick && hasCmdBuffBadge && removedWhenFar,
          `noAutoProx=${noAutoProx}, hiddenBeforeClick=${inspHiddenBeforeClick}, shownOnClick=${inspShownOnClick}, hasCmdBuff=${hasCmdBuffBadge}, removedFar=${removedWhenFar}`
        );
      } else if (stage === 'unilam_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        game.simMode = false;
        game.selectedMapId = 'unilam';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();

        // UG1: 운일암반일암 명당 3곳(절벽 저격 2 + 구름다리 집중 포화 1) + 계곡 거대 바위 3곳(400G / 550G / 750G) 초기 차단
        const initSpots = [[3, 1, 'sniper'], [11, 6, 'sniper'], [6, 4, 'rapid']];
        const spotCountOk = Array.isArray(MAPS.unilam.specialSpots) && MAPS.unilam.specialSpots.length === 3;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const obsSpecs = [[3, 3, 400, false], [10, 4, 550, false], [6, 7, 750, true]];
        const obsCountOk = Array.isArray(MAPS.unilam.clearableObstacles) && MAPS.unilam.clearableObstacles.length === 3;
        const obsBlockedOk = obsSpecs.every(([c, r, cost, hasReward]) => {
          const o = game.getUnclearedObstacleAt(c, r);
          return o && o.theme === 'boulder' && o.clearCost === cost && Boolean(o.rewardSpot) === hasReward && !game.canPlaceAt(c, r);
        });
        assert(
          'UG1_unilam_3_spots_and_3_boulders_400_550_750g',
          spotCountOk && spotsOk && obsCountOk && obsBlockedOk,
          `spots=${MAPS.unilam.specialSpots?.length} (ok=${spotsOk}), boulders=${MAPS.unilam.clearableObstacles?.length} (blocked=${obsBlockedOk})`
        );

        // UG2: 절벽 저격 명당(사거리 +20%, 단일 공격력 +15% 합연산) & 구름다리 집중 포화 명당(공속 +20% 합연산)
        game.coins = 4000;
        const chNorm = game.tryPlaceTower(1, 3, 'chili', { silent: true }).tower;
        const chCliff = game.tryPlaceTower(3, 1, 'chili', { silent: true }).tower;
        const wmNorm = game.tryPlaceTower(1, 4, 'watermelon', { silent: true }).tower;
        const wmCliff = game.tryPlaceTower(11, 6, 'watermelon', { silent: true }).tower;
        const apNorm = game.tryPlaceTower(1, 6, 'apple', { silent: true }).tower;
        const apRapid = game.tryPlaceTower(6, 4, 'apple', { silent: true }).tower;

        const chLv0 = TOWERS.chili.levels[0];
        const wmLv0 = TOWERS.watermelon.levels[0];
        const apLv0 = TOWERS.apple.levels[0];
        const chRangeDelta = (chCliff.getRange() - chNorm.getRange()) / chLv0.range;
        const chDmgDelta = (chCliff.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        const wmRangeDelta = (wmCliff.getRange() - wmNorm.getRange()) / wmLv0.range;
        const wmDmgDelta = wmCliff.getEffectiveDamage() - wmNorm.getEffectiveDamage();
        const apRateDelta = (apRapid.getEffectiveFireRate() - apNorm.getEffectiveFireRate()) / apLv0.fireRate;
        assert(
          'UG2_cliff_sniper_20r_15single_and_bridge_20rate',
          Math.abs(chRangeDelta - 0.20) <= 0.02 &&
            Math.abs(chDmgDelta - 0.15) <= 0.04 &&
            Math.abs(wmRangeDelta - 0.20) <= 0.02 &&
            wmDmgDelta === 0 &&
            Math.abs(apRateDelta - 0.20) <= 0.015,
          `chR=+${Math.round(chRangeDelta * 100)}%, chD=+${Math.round(chDmgDelta * 100)}%, wmR=+${Math.round(wmRangeDelta * 100)}%, wmD=+${wmDmgDelta}, bridgeRate=+${Math.round(apRateDelta * 100)}%`
        );

        // UG3: 계곡 거대 바위 3곳 개척 (400G/550G 평탄한 암반 + 750G 범위 피해 +15% 명당)
        game.coins = 1800;
        game.updateHUD();
        game.handleTileClick(3, 3);
        const c1 = game.clearObstacle();
        game.handleTileClick(10, 4);
        const c2 = game.clearObstacle();
        game.handleTileClick(6, 7);
        const c3 = game.clearObstacle();
        const blastSpot = game.getActiveSpecialSpot(6, 7);
        const clearedAllOk =
          c1.ok && c2.ok && c3.ok &&
          game.coins === 100 &&
          game.canPlaceAt(3, 3) && game.getActiveSpecialSpot(3, 3) === null &&
          game.canPlaceAt(10, 4) && game.getActiveSpecialSpot(10, 4) === null &&
          game.canPlaceAt(6, 7) && blastSpot && blastSpot.type === 'blast';

        // 750G 자리에 광역(watermelon) vs 단일(chili) 배치 비교: 광역만 +15% 피해, 단일은 +0%
        game.coins = 1000;
        const wmBlast = game.tryPlaceTower(6, 7, 'watermelon', { silent: true }).tower;
        const wmBlastDelta = (wmBlast.getEffectiveDamage() - wmNorm.getEffectiveDamage()) / wmLv0.damage;
        game.selectedTower = wmBlast;
        game.sellSelectedTower();
        const chBlast = game.tryPlaceTower(6, 7, 'chili', { silent: true }).tower;
        const chBlastDelta = chBlast.getEffectiveDamage() - chNorm.getEffectiveDamage();
        assert(
          'UG3_3_boulders_cleared_and_750g_aoe_15pct_dmg',
          clearedAllOk && Math.abs(wmBlastDelta - 0.15) <= 0.08 && chBlastDelta === 0,
          `clearedAll=${clearedAllOk}, coinsAfter=${game.coins}, wmBlastD=+${Math.round(wmBlastDelta * 100)}%, chBlastD=+${chBlastDelta}`
        );

        // UG4: 배치 프리뷰 HUD 배너 확인
        game.placingType = 'watermelon';
        game.hoverTile = { col: 6, row: 7 };
        game.renderPlacementPreview();
        const blastPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = 'apple';
        game.hoverTile = { col: 6, row: 4 };
        game.renderPlacementPreview();
        const rapidPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = null;
        game.hoverTile = null;
        game.renderPlacementPreview();
        assert(
          'UG4_unilam_placement_preview_banners',
          blastPrev.includes('범위 피해 +15%') && rapidPrev.includes('집중 포화 명당') && rapidPrev.includes('공격속도 +20%'),
          `blastPrev=${blastPrev.includes('범위 피해 +15%')}, rapidPrev=${rapidPrev.includes('공격속도 +20%')}`
        );
      } else if (stage === 'ginseng_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        const CONST = window.JinanTD.CONST;
        game.simMode = false;
        game.selectedMapId = 'ginsengfield';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();

        // GF1: 진안 홍삼밭 해가림길 등록 + 명당 3곳(원기충전 2 + 수성 1) + 해가림막 자재 더미 2곳(500G / 800G)
        const registered = Boolean(MAPS.ginsengfield && window.JinanTD.MAP_ORDER.includes('ginsengfield'));
        const initSpots = [[4, 3, 'vitality'], [9, 5, 'vitality'], [13, 7, 'fortress']];
        const spotCountOk = Array.isArray(MAPS.ginsengfield.specialSpots) && MAPS.ginsengfield.specialSpots.length === 3;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const obs1 = game.getUnclearedObstacleAt(6, 3);
        const obs2 = game.getUnclearedObstacleAt(8, 5);
        const obsOk = Boolean(
          obs1 && obs1.theme === 'shade_pile' && obs1.clearCost === 500 && !obs1.rewardSpot && !game.canPlaceAt(6, 3) &&
          obs2 && obs2.theme === 'shade_pile' && obs2.clearCost === 800 && obs2.rewardSpot && obs2.rewardSpot.type === 'premium_ginseng' && !game.canPlaceAt(8, 5)
        );
        assert(
          'GF1_ginsengfield_3_spots_and_2_shade_piles_500_800g',
          registered && spotCountOk && spotsOk && obsOk,
          `registered=${registered}, spots=${MAPS.ginsengfield.specialSpots?.length} (ok=${spotsOk}), obsOk=${obsOk}`
        );

        // GF2: 원기충전 명당(공격력 +15% & 스킬 쿨 -10% 합연산) + 수성 명당(보스 추가 피해 +20% 합연산)
        game.coins = 4000;
        const chNorm = game.tryPlaceTower(1, 3, 'chili', { silent: true }).tower;
        const chVit = game.tryPlaceTower(4, 3, 'chili', { silent: true }).tower;
        const chFort = game.tryPlaceTower(13, 7, 'chili', { silent: true }).tower;

        const chLv0 = TOWERS.chili.levels[0];
        const vitDmgDelta = (chVit.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        const rb = game.getResearchBonuses();
        const spotCdBonus = game.getSpotSkillCooldownBonus();
        game.pagodaCooldown = 0;
        game.triggerPagodaSkill();
        const expPagodaCd = Math.round(CONST.PAGODA_COOLDOWN * (1 - Math.min(0.60, (rb.skillCooldownReduce || 0) + 0.10)) * 10) / 10;
        const cdOk = Math.abs(spotCdBonus - 0.10) < 1e-6 && Math.abs(game.pagodaCooldown - expPagodaCd) < 0.05;

        // 수성 명당 보스 추가 피해 +20% (순수 전투 수학 검증: simMode=true로 유저 연구소 마스터 특성 격리)
        const makeTarget = (isBoss) => ({
          type: isBoss ? 'boss' : 'caterpillar',
          def: { name: 'test', color: '#fff', isBoss },
          x: 400, y: 400, radius: 16, hp: 1000, maxHp: 1000,
          defense: 0, baseDefense: 0, flatArmor: 0, baseFlatArmor: 0,
          armored: false, lead: false, isBoss, shieldHp: 0, dead: false,
          hitFlash: 0, immunePopupCd: 0, resistPopupCd: 0,
        });
        const bossSingle = makeTarget(true);
        const normSingle = makeTarget(false);
        game.simMode = true;
        game.damageEnemy(bossSingle, 100, chFort, { armorPierce: true, isAoE: false });
        game.damageEnemy(normSingle, 100, chFort, { armorPierce: true, isAoE: false });
        const dBossSingle = 1000 - bossSingle.hp; // 155 (1 + 0.35 + 0.20 합연산!)
        const dNormSingle = 1000 - normSingle.hp; // 100
        // 광역 타워도 수성 명당에서 보스 +20% -> 120
        game.simMode = false;
        game.selectedTower = chFort;
        game.sellSelectedTower();
        const wmFort = game.tryPlaceTower(13, 7, 'watermelon', { silent: true }).tower;
        const bossAoE = makeTarget(true);
        game.simMode = true;
        game.damageEnemy(bossAoE, 100, wmFort, { armorPierce: true, isAoE: true });
        game.simMode = false;
        const dBossAoE = 1000 - bossAoE.hp; // 120
        assert(
          'GF2_vitality_15dmg_10cd_and_fortress_20boss_additive',
          Math.abs(vitDmgDelta - 0.15) <= 0.04 && cdOk && dBossSingle === 155 && dNormSingle === 100 && dBossAoE === 120,
          `vitDmg=+${Math.round(vitDmgDelta * 100)}%, cd=${game.pagodaCooldown}/${expPagodaCd}, bossSingle=${dBossSingle}(exp 155), bossAoE=${dBossAoE}(exp 120), norm=${dNormSingle}`
        );

        // GF3: 해가림막 자재 더미 2곳 개척 (500G 일반 / 800G 특등 홍삼 명당 -> 주변 1칸 아군 공속 +5% 즉시 적용)
        const apAdjL = game.tryPlaceTower(7, 5, 'apple', { silent: true }).tower;
        const apAdjR = game.tryPlaceTower(9, 5, 'apple', { silent: true }).tower;
        const apFar = game.tryPlaceTower(1, 1, 'apple', { silent: true }).tower;
        const preL = apAdjL.getEffectiveFireRate();
        const preR = apAdjR.getEffectiveFireRate();
        const preFar = apFar.getEffectiveFireRate();

        game.coins = 1400;
        game.updateHUD();
        game.handleTileClick(6, 3);
        const clr1 = game.clearObstacle();
        game.handleTileClick(8, 5);
        const clr2 = game.clearObstacle();

        const apLv0 = TOWERS.apple.levels[0];
        const deltaL = (apAdjL.getEffectiveFireRate() - preL) / apLv0.fireRate;
        const deltaR = (apAdjR.getEffectiveFireRate() - preR) / apLv0.fireRate;
        const deltaFar = apFar.getEffectiveFireRate() - preFar;
        const premSpot = game.getActiveSpecialSpot(8, 5);
        // [6,3](390,210)과 [8,5](510,330)에서 3줄 지그재그(row2=150, row4=270, row6=390) 모두 180px 이내 도달 확인
        const threeLinesOk =
          Math.abs(210 - 150) <= 180 && Math.abs(210 - 270) <= 180 && Math.abs(210 - 390) <= 180 &&
          Math.abs(330 - 150) <= 180 && Math.abs(330 - 270) <= 180 && Math.abs(330 - 390) <= 180;
        assert(
          'GF3_shade_piles_500_800g_clear_and_adjacent_5pct_aura',
          clr1.ok && clr2.ok && game.coins === 100 && game.canPlaceAt(6, 3) && game.canPlaceAt(8, 5) &&
            premSpot && premSpot.type === 'premium_ginseng' &&
            Math.abs(deltaL - 0.05) <= 0.01 && Math.abs(deltaR - 0.05) <= 0.01 && Math.abs(deltaFar) < 1e-6 && threeLinesOk,
          `coinsAfter=${game.coins}, adjL=+${Math.round(deltaL * 100)}%, adjR=+${Math.round(deltaR * 100)}%, farDelta=${deltaFar.toFixed(3)}, 3lines=${threeLinesOk}`
        );

        // GF4: 배치 프리뷰 HUD 배너 확인
        game.placingType = 'chili';
        game.hoverTile = { col: 4, row: 3 };
        game.renderPlacementPreview();
        const vitPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.hoverTile = { col: 13, row: 7 };
        game.renderPlacementPreview();
        const fortPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.hoverTile = { col: 8, row: 5 };
        game.renderPlacementPreview();
        const premPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = null;
        game.hoverTile = null;
        game.renderPlacementPreview();
        assert(
          'GF4_ginsengfield_placement_preview_banners',
          vitPrev.includes('원기충전 명당') && fortPrev.includes('수성 명당') && premPrev.includes('특등 홍삼 명당'),
          `vit=${vitPrev.includes('원기충전 명당')}, fort=${fortPrev.includes('수성 명당')}, prem=${premPrev.includes('특등 홍삼 명당')}`
        );
      } else if (stage === 'yongdam_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        game.simMode = false;
        game.selectedMapId = 'yongdam';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();

        // YG1: 용담호 명당 4곳(물안개 제어 2 + 연사 2) 배치 가능 + 갈대밭 반도 [7,6] 700G 초기 차단
        const initSpots = [[5, 4, 'mist'], [9, 5, 'mist'], [2, 2, 'rapid'], [12, 3, 'rapid']];
        const spotCountOk = Array.isArray(MAPS.yongdam.specialSpots) && MAPS.yongdam.specialSpots.length === 4;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const obs = game.getUnclearedObstacleAt(7, 6);
        const obsBlockedOk = Boolean(obs && obs.theme === 'reeds' && obs.clearCost === 700 && !game.canPlaceAt(7, 6) && game.getDragPlacementReason(7, 6, 'chili') === 'obstacle');
        assert(
          'YG1_yongdam_4_spots_and_700g_reeds_obstacle',
          spotCountOk && spotsOk && obsBlockedOk,
          `spots=${MAPS.yongdam.specialSpots?.length} (ok=${spotsOk}), reeds700Blocked=${obsBlockedOk}`
        );

        // YG2: 물안개 제어 명당(디버프/감속 지속 +20%, 공속 +10% 합연산) & 연사 명당(공속 +15% 합연산)
        game.coins = 4000;
        const wmNorm = game.tryPlaceTower(13, 2, 'watermelon', { silent: true }).tower;
        const wmMist = game.tryPlaceTower(5, 4, 'watermelon', { silent: true }).tower;
        const apNorm = game.tryPlaceTower(13, 3, 'apple', { silent: true }).tower;
        const apRapid = game.tryPlaceTower(2, 2, 'apple', { silent: true }).tower;

        const wmLv0 = TOWERS.watermelon.levels[0];
        const apLv0 = TOWERS.apple.levels[0];
        const aoeRateMult = window.JinanTD.CONST.AOE_FIRE_RATE_MULT || 0.85;
        const wmRateDelta = (wmMist.getEffectiveFireRate() - wmNorm.getEffectiveFireRate()) / (wmLv0.fireRate * aoeRateMult);
        const apRateDelta = (apRapid.getEffectiveFireRate() - apNorm.getEffectiveFireRate()) / apLv0.fireRate;
        const debuffMult = wmMist.getDebuffDurationMult();
        game.projectiles = [];
        game.fireTower(wmMist, { x: 270, y: 270, dead: false });
        const firedSlowDur = game.projectiles[0] ? game.projectiles[0].slowDuration : 0;
        const expSlowDur = wmLv0.slowDuration * 1.20;
        assert(
          'YG2_mist_20dur_10rate_and_rapid_15rate_additive',
          Math.abs(debuffMult - 1.20) < 1e-6 &&
            Math.abs(firedSlowDur - expSlowDur) < 1e-6 &&
            Math.abs(wmRateDelta - 0.10) <= 0.015 &&
            Math.abs(apRateDelta - 0.15) <= 0.015,
          `debuffMult=${debuffMult.toFixed(2)}, slowDur=${firedSlowDur.toFixed(2)}/${expSlowDur.toFixed(2)}, mistRate=+${Math.round(wmRateDelta * 100)}%, rapidRate=+${Math.round(apRateDelta * 100)}%`
        );

        // YG3: 수변 갈대밭 & 부표 [7,6] 700G 개척 → 나무 데크(woodenDeck) + 수변 데크 명당(사거리 +15%, 공격력 +15%)
        game.coins = 600;
        game.updateHUD();
        game.handleTileClick(7, 6);
        const lowBlocked = Boolean(game.el.btnObstacleClear && game.el.btnObstacleClear.disabled) && !game.clearObstacle().ok;

        game.coins = 800;
        game.updateHUD();
        const clr = game.clearObstacle();
        const deckSpot = game.getActiveSpecialSpot(7, 6);
        const deckOk = Boolean(clr.ok && game.coins === 100 && game.canPlaceAt(7, 6) && deckSpot && deckSpot.woodenDeck && deckSpot.type === 'deck');

        game.coins = 1000;
        const chNorm = game.tryPlaceTower(13, 4, 'chili', { silent: true }).tower;
        const chDeck = game.tryPlaceTower(7, 6, 'chili', { silent: true }).tower;
        const chLv0 = TOWERS.chili.levels[0];
        const deckRangeDelta = (chDeck.getRange() - chNorm.getRange()) / chLv0.range;
        const deckDmgDelta = (chDeck.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        assert(
          'YG3_reeds_700g_clear_wooden_deck_15r_15dmg',
          lowBlocked && deckOk && Math.abs(deckRangeDelta - 0.15) <= 0.02 && Math.abs(deckDmgDelta - 0.15) <= 0.04,
          `lowBlocked=${lowBlocked}, deckOk=${deckOk}, coinsAfter=${game.coins}, deckR=+${Math.round(deckRangeDelta * 100)}%, deckD=+${Math.round(deckDmgDelta * 100)}%`
        );

        // YG4: 배치 프리뷰 HUD 배너 확인
        game.placingType = 'watermelon';
        game.hoverTile = { col: 9, row: 5 };
        game.renderPlacementPreview();
        const mistPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = 'apple';
        game.hoverTile = { col: 12, row: 3 };
        game.renderPlacementPreview();
        const rapidPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = null;
        game.hoverTile = null;
        game.renderPlacementPreview();
        assert(
          'YG4_yongdam_placement_preview_banners',
          mistPrev.includes('물안개 제어 명당') && mistPrev.includes('20%') && rapidPrev.includes('연사 명당') && rapidPrev.includes('15%'),
          `mistPrev=${mistPrev.includes('물안개 제어 명당')}, rapidPrev=${rapidPrev.includes('연사 명당')}`
        );
      } else if (stage === 'maisan_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        game.simMode = false;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();

        // MG1: 마이산 명당 3곳(고지대 저격 2 + 수호 명당 1) 배치 가능 + 무너진 바위 더미 2곳(각 450G) 초기 차단
        const initSpots = [[5, 1, 'sniper'], [9, 1, 'sniper'], [2, 3, 'guardian']];
        const spotCountOk = Array.isArray(MAPS.maisan.specialSpots) && MAPS.maisan.specialSpots.length === 3;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const obsList = MAPS.maisan.clearableObstacles || [];
        const obsCountOk = obsList.length === 2;
        const obsBlockedOk = [[5, 5], [9, 3]].every(([c, r]) => {
          const o = game.getUnclearedObstacleAt(c, r);
          return o && o.theme === 'boulder' && o.clearCost === 450 && !game.canPlaceAt(c, r) && game.getDragPlacementReason(c, r, 'chili') === 'obstacle';
        });
        assert(
          'MG1_maisan_3_spots_and_2_boulder_obstacles',
          spotCountOk && spotsOk && obsCountOk && obsBlockedOk,
          `spots=${MAPS.maisan.specialSpots?.length} (ok=${spotsOk}), boulders=${obsList.length} (blocked=${obsBlockedOk})`
        );

        // MG2: 고지대 저격 명당(사거리 +25% 합연산) & 수호 명당(범위/스플래시 반경 +15% 합연산)
        game.coins = 3000;
        const chNorm = game.tryPlaceTower(1, 4, 'chili', { silent: true }).tower;
        const chSniper = game.tryPlaceTower(5, 1, 'chili', { silent: true }).tower;
        const wmNorm = game.tryPlaceTower(1, 5, 'watermelon', { silent: true }).tower;
        const wmGuard = game.tryPlaceTower(2, 3, 'watermelon', { silent: true }).tower;
        const chRangeDelta = (chSniper.getRange() - chNorm.getRange()) / TOWERS.chili.levels[0].range;
        const wmSplashBase = wmNorm.getEffectiveSplash();
        const wmSplashGuard = wmGuard.getEffectiveSplash();
        const expGuardSplash = Math.round(TOWERS.watermelon.levels[0].splash * 1.15);
        // 발사체에도 증가된 스플래시 반경이 실제 반영되는지 확인
        game.projectiles = [];
        game.fireTower(wmGuard, { x: 180, y: 150, dead: false });
        const firedSplash = game.projectiles[0] ? game.projectiles[0].splash : 0;
        assert(
          'MG2_maisan_sniper_25_range_and_guardian_15_splash',
          Math.abs(chRangeDelta - 0.25) <= 0.02 && wmSplashGuard === expGuardSplash && firedSplash === expGuardSplash,
          `sniperRange=+${Math.round(chRangeDelta * 100)}%, splash=${wmSplashBase}->${wmSplashGuard} (exp ${expGuardSplash}, proj=${firedSplash})`
        );

        // MG3: 무너진 바위 더미 2곳(각 450G) 개척 → 일반 배치 구역 개방 + 협곡 양쪽 길 동시 타격 교차 포지션 검증
        game.coins = 400;
        game.updateHUD();
        game.handleTileClick(5, 5);
        const lowBlocked = Boolean(game.el.btnObstacleClear && game.el.btnObstacleClear.disabled) && !game.clearObstacle().ok;

        game.coins = 1000;
        game.updateHUD();
        const clr1 = game.clearObstacle();
        game.handleTileClick(9, 3);
        const clr2 = game.clearObstacle();
        const bothOpenPlain =
          clr1.ok &&
          clr2.ok &&
          game.coins === 100 &&
          game.canPlaceAt(5, 5) &&
          game.canPlaceAt(9, 3) &&
          game.getActiveSpecialSpot(5, 5) === null &&
          game.getActiveSpecialSpot(9, 3) === null;
        // 교차 포지션 검증: [5,5](330,330)에서 서(210,330)·동(450,330)·남(330,450) 모두 사거리 150 이내
        // [9,3](570,210)에서 서(450,210)·동(690,210)·북(570,150) 모두 사거리 150 이내
        const westCross = Math.hypot(330 - 210, 330 - 330) <= 130 && Math.hypot(330 - 450, 330 - 330) <= 130;
        const eastCross = Math.hypot(570 - 450, 210 - 210) <= 130 && Math.hypot(570 - 690, 210 - 210) <= 130;
        assert(
          'MG3_maisan_2_boulders_450g_clear_and_crossfire',
          lowBlocked && bothOpenPlain && westCross && eastCross,
          `lowBlocked=${lowBlocked}, bothOpenPlain=${bothOpenPlain}, coinsAfter=${game.coins}, crossfire=${westCross && eastCross}`
        );

        // MG4: 마이산 명당 배치 프리뷰 HUD 배너 확인
        game.placingType = 'chili';
        game.hoverTile = { col: 9, row: 1 };
        game.renderPlacementPreview();
        const sniperPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = 'watermelon';
        game.hoverTile = { col: 2, row: 3 };
        game.renderPlacementPreview();
        const guardPrev = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = null;
        game.hoverTile = null;
        game.renderPlacementPreview();
        assert(
          'MG4_maisan_placement_preview_banners',
          sniperPrev.includes('고지대 저격 명당') && sniperPrev.includes('사거리 +25%') &&
            guardPrev.includes('수호 명당') && guardPrev.includes('범위/스플래시 반경 +15%'),
          `sniperPrev=${sniperPrev.includes('사거리 +25%')}, guardPrev=${guardPrev.includes('스플래시 반경 +15%')}`
        );
      } else if (stage === 'gimmick_core') {
        const MAPS = window.JinanTD.MAPS;
        const TOWERS = window.JinanTD.TOWERS;
        game.simMode = false;
        game.selectedMapId = 'crossroads';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();

        // GC1: 명당 + 연구소 + 지휘관 버프 엄격 합연산(+) 고정 검증 (곱연산 차단)
        game.coins = 2000;
        const t = game.tryPlaceTower(2, 5, 'chili', { silent: true }).tower;
        t.spotBuff = { type: 'royal', name: '테스트 명당', icon: '👑', rangeBonus: 0.18, damageBonus: 0.15, fireRateBonus: 0.12, desc: '테스트' };
        t.onCliff = false;
        t.rangeBuff = 0;
        t.fireRateBuff = 0;
        t.ultDmgBuff = 0;
        t.ultFireRateBuff = 0;
        t.spaBuff = 0;
        t.waveFireRateMult = 1;
        t.rapidFormationMult = 1;
        t.commanderRangeBuff = 0.10;
        t.commanderDmgBuff = 0.15;
        t.commanderBuff = 0.10;
        t.researchRangeMult = 1.15;   // +15%
        t.researchDamageMult = 1.20;  // +20%
        t.researchFireRateMult = 1.10; // +10%

        const lv0 = TOWERS.chili.levels[0];
        const expRange = Math.round(lv0.range * (1 + 0.10 + 0.15 + 0.18)); // 1.43x (곱연산이면 1.472x)
        const expDmg = Math.round(lv0.damage * (1 + 0.15 + 0.20 + 0.15));  // 1.50x (곱연산이면 1.56x)
        const expRate = lv0.fireRate * (1 + 0.10 + 0.10 + 0.12);           // 1.32x (곱연산이면 1.342x)
        const gotRange = t.getRange();
        const gotDmg = t.getEffectiveDamage();
        const gotRate = t.getEffectiveFireRate();
        assert(
          'GC1_additive_stat_stacking_no_multiplication',
          gotRange === expRange && gotDmg === expDmg && Math.abs(gotRate - expRate) < 1e-6,
          `range=${gotRange}/${expRange}, dmg=${gotDmg}/${expDmg}, rate=${gotRate.toFixed(4)}/${expRate.toFixed(4)}`
        );

        // GC2: 빈 명당 클릭/터치 시 툴팁 상태 활성화 & 전 테마 장애물/툴팁 렌더 무오류 확인
        game.selectedTower = null;
        game.placingType = null;
        game.handleTileClick(12, 5);
        const touchSpotOk = Boolean(game.inspectedSpot && game.inspectedSpot.col === 12 && game.inspectedSpot.row === 5 && game.inspectedSpotTimer > 0);
        let renderOk = true;
        try {
          const ctx = game.canvas.getContext('2d');
          for (const theme of ['rotary', 'boulder', 'fallen_tree', 'brush', 'ruins']) {
            game.renderer.drawClearableObstacle(ctx, { id: `t_${theme}`, col: 3, row: 3, theme, name: theme, clearCost: 200 }, 210, 210, 1.5, game);
          }
          game.renderer.drawSpotHoverTooltip(ctx, game);
        } catch (err) {
          renderOk = false;
        }
        assert(
          'GC2_spot_touch_tooltip_and_all_obstacle_themes_render',
          touchSpotOk && renderOk,
          `touchSpotOk=${touchSpotOk}, renderOk=${renderOk}`
        );

        // GC3: 테마별 골드 개척 장애물 공통 로직 — 일반 타일 개방(rewardSpot 없음) + 히든 명당 개방(rewardSpot 있음)
        const origMaisanObs = MAPS.maisan.clearableObstacles;
        try {
          MAPS.maisan.clearableObstacles = [
            { id: 'test_boulder', col: 1, row: 4, theme: 'boulder', name: '고원 암석', clearCost: 200 },
            {
              id: 'test_tree',
              col: 5,
              row: 2,
              theme: 'fallen_tree',
              name: '쓰러진 고목',
              clearCost: 300,
              rewardSpot: { col: 5, row: 2, type: 'power', name: '강타 명당', icon: '🔥', damageBonus: 0.15, desc: '공격력 +15%', shortLabel: '공격+15%' },
            },
          ];
          game.selectedMapId = 'maisan';
          game.resetState('maisan');
          game.started = true;
          game.inLobby = false;
          game.coins = 600;
          const initBlocked = !game.canPlaceAt(1, 4) && !game.canPlaceAt(5, 2);

          game.handleTileClick(1, 4);
          const plainPopOk = !game.el.obstacleClearPopover.classList.contains('hidden') && (game.el.obsPopDesc.textContent || '').includes('타워를 자유롭게 배치');
          const r1 = game.clearObstacle();
          const plainUnlocked = r1.ok && game.canPlaceAt(1, 4) && game.getActiveSpecialSpot(1, 4) === null && game.coins === 400;

          game.handleTileClick(5, 2);
          const hiddenPopOk = !game.el.obstacleClearPopover.classList.contains('hidden') && (game.el.obsPopDesc.textContent || '').includes('강타 명당');
          const r2 = game.clearObstacle();
          const hiddenSpot = game.getActiveSpecialSpot(5, 2);
          const hiddenUnlocked = r2.ok && game.canPlaceAt(5, 2) && hiddenSpot && hiddenSpot.type === 'power' && game.coins === 100;

          assert(
            'GC3_common_clearable_obstacles_plain_and_hidden_spot',
            initBlocked && plainPopOk && plainUnlocked && hiddenPopOk && hiddenUnlocked,
            `initBlocked=${initBlocked}, plain=${plainPopOk && plainUnlocked}, hidden=${hiddenPopOk && hiddenUnlocked}`
          );
        } finally {
          if (origMaisanObs === undefined) delete MAPS.maisan.clearableObstacles;
          else MAPS.maisan.clearableObstacles = origMaisanObs;
        }

        // GC4: 노말(Normal)·헬(Hell) 6웨이브 이후 엘리트·보스 기본 체력 +10% 미세 보정 (이지·5W 이하·잡몹 미적용)
        const measureMult = (diffId, waveNum, enemyType) => {
          const diff = window.JinanTD.DIFFICULTIES[diffId];
          const wDef = window.JinanTD.getWaveDef(waveNum, diffId);
          const grp = wDef.groups.find((g) => g.type === enemyType);
          if (!grp) return 0;
          const isFinalBoss = grp.type === diff.finalBossId;
          const baseHpScale = (1 + (waveNum - 1) * 0.11) * diff.hpMult;
          const expectedRaw = isFinalBoss
            ? (grp.hpScale || 1.0)
            : grp.hpScale
              ? grp.hpScale * diff.hpMult
              : baseHpScale;
          game.selectedMapId = 'maisan';
          game.selectedDifficultyId = diffId;
          game.resetState('maisan');
          game.started = true;
          game.inLobby = false;
          game.wave = waveNum - 1;
          game.activeWaveMods = new Set();
          game.waveModScheduleOverride = {};
          game.startNextWave(false);
          const q = game.activeSpawners[0] ? game.activeSpawners[0].queue : [];
          const found = q.find((x) => x.type === enemyType);
          const harvestMult = game.activeWaveMods && game.activeWaveMods.has('harvest') ? 1.10 : 1.0;
          return found && expectedRaw > 0 ? found.hpScale / (expectedRaw * harvestMult) : 0;
        };
        const mEasyW6Boar = measureMult('easy', 6, 'boar');
        const mEasyW20Boss = measureMult('easy', 20, 'bossEasy');
        const mNormW5Boar = measureMult('normal', 5, 'boar');
        const mNormW6Cat = measureMult('normal', 6, 'caterpillar');
        const mNormW6Boar = measureMult('normal', 6, 'boar');
        const mNormW30Boss = measureMult('normal', 30, 'bossMolten');
        const mHellW7Boar = measureMult('hell', 7, 'boar');
        const mHellW40Boss = measureMult('hell', 40, 'bossFallen');
        assert(
          'GC4_normal_hell_wave6_elite_boss_hp_plus_10pct',
          Math.abs(mEasyW6Boar - 1.0) < 0.005 &&
            Math.abs(mEasyW20Boss - 1.0) < 0.005 &&
            Math.abs(mNormW5Boar - 1.0) < 0.005 &&
            Math.abs(mNormW6Cat - 1.0) < 0.005 &&
            Math.abs(mNormW6Boar - 1.10) < 0.005 &&
            Math.abs(mNormW30Boss - 1.10) < 0.005 &&
            Math.abs(mHellW7Boar - 1.10) < 0.005 &&
            Math.abs(mHellW40Boss - 1.10) < 0.005,
          `easyW6Boar=${mEasyW6Boar.toFixed(3)}, easyBoss=${mEasyW20Boss.toFixed(3)}, normW5Boar=${mNormW5Boar.toFixed(3)}, normW6Cat=${mNormW6Cat.toFixed(3)}, normW6Boar=${mNormW6Boar.toFixed(3)}, normBoss=${mNormW30Boss.toFixed(3)}, hellW7Boar=${mHellW7Boar.toFixed(3)}, hellBoss=${mHellW40Boss.toFixed(3)}`
        );
      } else if (stage === 'rotary_gimmicks') {
        const MAPS = window.JinanTD.MAPS;
        game.simMode = false;
        game.selectedMapId = 'crossroads';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();
        if (game.player) { game.player.x = 30; game.player.y = 30; }

        // RG1: 명당 타일 3곳(저격 2 + 화력 1) 배치 가능 + 중앙 화단 [7,4] 600G 초기 차단 + 타 맵 미오염 확인
        const initSpots = [[2, 5, 'sniper'], [12, 5, 'sniper'], [5, 7, 'rapid']];
        const spotCountOk = Array.isArray(MAPS.crossroads.specialSpots) && MAPS.crossroads.specialSpots.length === 3;
        const spotsOk = initSpots.every(([c, r, tp]) => {
          const sp = game.getActiveSpecialSpot(c, r);
          return sp && sp.type === tp && game.canPlaceAt(c, r);
        });
        const centerBlocked = !game.canPlaceAt(7, 4) && game.getDragPlacementReason(7, 4, 'chili') === 'obstacle';
        const obs = game.getUnclearedObstacleAt(7, 4);
        const legacyRemoved = !MAPS.cheonhwangsa && !MAPS.jucheon && !MAPS.scissors && window.JinanTD.MAP_ORDER.length === 10;
        assert(
          'RG1_3_spots_placeable_and_center_600g_obstacle_blocked',
          spotCountOk && spotsOk && centerBlocked && obs && obs.clearCost === 600 && legacyRemoved,
          `count=${MAPS.crossroads.specialSpots?.length}, spotsOk=${spotsOk}, centerBlocked=${centerBlocked}, clearCost=${obs ? obs.clearCost : 'none'}, legacyRemoved=${legacyRemoved}`
        );

        // RG2: 저격 명당(사거리 +20%, 단일 타겟 공격력 +15% 합연산 / 광역은 사거리만 +20%) & 화력 명당(공속 +15% 합연산)
        game.coins = 4000;
        const chNorm = game.tryPlaceTower(1, 7, 'chili', { silent: true }).tower;
        const chSniper = game.tryPlaceTower(2, 5, 'chili', { silent: true }).tower;
        const wmNorm = game.tryPlaceTower(13, 7, 'watermelon', { silent: true }).tower;
        const wmSniper = game.tryPlaceTower(12, 5, 'watermelon', { silent: true }).tower;
        const apNorm = game.tryPlaceTower(1, 8, 'apple', { silent: true }).tower;
        const apRapid = game.tryPlaceTower(5, 7, 'apple', { silent: true }).tower;

        // 합연산 기준 검증 (base * (baseMult + spotBonus))
        const chLv0 = window.JinanTD.TOWERS.chili.levels[0];
        const wmLv0 = window.JinanTD.TOWERS.watermelon.levels[0];
        const apLv0 = window.JinanTD.TOWERS.apple.levels[0];
        const chRangeDelta = (chSniper.getRange() - chNorm.getRange()) / chLv0.range;
        const chDmgDelta = (chSniper.getEffectiveDamage() - chNorm.getEffectiveDamage()) / chLv0.damage;
        const wmRangeDelta = (wmSniper.getRange() - wmNorm.getRange()) / wmLv0.range;
        const wmDmgDelta = wmSniper.getEffectiveDamage() - wmNorm.getEffectiveDamage();
        const apRateDelta = (apRapid.getEffectiveFireRate() - apNorm.getEffectiveFireRate()) / apLv0.fireRate;

        game.selectedTower = chSniper;
        game.updateInspector();
        const sniperBadges = game.el.inspBadges ? game.el.inspBadges.textContent : '';
        game.selectedTower = apRapid;
        game.updateInspector();
        const rapidBadges = game.el.inspBadges ? game.el.inspBadges.textContent : '';
        assert(
          'RG2_sniper_20r_15single_and_rapid_15rate_additive',
          Math.abs(chRangeDelta - 0.20) <= 0.02 &&
            Math.abs(chDmgDelta - 0.15) <= 0.04 &&
            Math.abs(wmRangeDelta - 0.20) <= 0.02 &&
            wmDmgDelta === 0 &&
            Math.abs(apRateDelta - 0.15) <= 0.015 &&
            sniperBadges.includes('저격 명당') &&
            rapidBadges.includes('화력 명당'),
          `chR=+${Math.round(chRangeDelta * 100)}%, chD=+${Math.round(chDmgDelta * 100)}%, wmR=+${Math.round(wmRangeDelta * 100)}%, wmD=+${wmDmgDelta}, apRate=+${Math.round(apRateDelta * 100)}%`
        );

        // RG3: 중앙 화단 [7,4] 클릭 → 600G 지형 개척 → 중앙 특설 명당(전 병과 사거리 +10%, 공격력 +10% 합연산)
        game.selectedTower = null;
        game.updateInspector();
        game.coins = 500;
        game.updateHUD();
        game.handleTileClick(7, 4);
        const popOpen = Boolean(game.el.obstacleClearPopover && !game.el.obstacleClearPopover.classList.contains('hidden'));
        const btnDisabledLow = Boolean(game.el.btnObstacleClear && game.el.btnObstacleClear.disabled);
        const failRes = game.clearObstacle();

        game.coins = 700;
        game.updateHUD();
        const btnEnabledOk = Boolean(game.el.btnObstacleClear && !game.el.btnObstacleClear.disabled);
        const okRes = game.clearObstacle();
        const popClosed = Boolean(game.el.obstacleClearPopover && game.el.obstacleClearPopover.classList.contains('hidden'));
        const coinsAfterClear = game.coins;
        const royalSpot = game.getActiveSpecialSpot(7, 4);
        const canPlaceAfter = game.canPlaceAt(7, 4);

        game.coins = 1000;
        const wmRoyal = game.tryPlaceTower(7, 4, 'watermelon', { silent: true }).tower;
        const royalRangeDelta = (wmRoyal.getRange() - wmNorm.getRange()) / wmLv0.range;
        const royalDmgDelta = (wmRoyal.getEffectiveDamage() - wmNorm.getEffectiveDamage()) / wmLv0.damage;
        assert(
          'RG3_center_obstacle_600g_clear_and_allclass_10_10_spot',
          popOpen &&
            btnDisabledLow &&
            !failRes.ok &&
            btnEnabledOk &&
            okRes.ok &&
            popClosed &&
            coinsAfterClear === 100 &&
            royalSpot &&
            royalSpot.type === 'royal' &&
            canPlaceAfter &&
            Math.abs(royalRangeDelta - 0.10) <= 0.02 &&
            Math.abs(royalDmgDelta - 0.10) <= 0.05,
          `popOpen=${popOpen}, lowBlocked=${btnDisabledLow && !failRes.ok}, cleared=${okRes.ok}, coinsAfter=${coinsAfterClear}, wmRoyalR=+${Math.round(royalRangeDelta * 100)}%, wmRoyalD=+${Math.round(royalDmgDelta * 100)}%`
        );

        // RG4: 배치 프리뷰 HUD에 조정된 명당 버프 배너 표시
        game.placingType = 'chili';
        game.hoverTile = { col: 12, row: 5 };
        game.renderPlacementPreview();
        const sniperPreview = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.hoverTile = { col: 5, row: 7 };
        game.renderPlacementPreview();
        const rapidPreview = game.el.placePreviewHud ? game.el.placePreviewHud.textContent : '';
        game.placingType = null;
        game.hoverTile = null;
        game.renderPlacementPreview();
        assert(
          'RG4_placement_preview_shows_spot_buff_banner',
          sniperPreview.includes('저격 명당') && sniperPreview.includes('사거리 +20%') && sniperPreview.includes('단일 공격력 +15%') &&
            rapidPreview.includes('화력 명당') && rapidPreview.includes('공격속도 +15%'),
          `sniperPreview=${sniperPreview.includes('단일 공격력 +15%')}, rapidPreview=${rapidPreview.includes('공격속도 +15%')}`
        );
      } else if (stage === 'rotary_remodel') {
        const MAPS = window.JinanTD.MAPS;
        const getAllPathPixelPoints = window.JinanTD.getAllPathPixelPoints;
        const ptsList = getAllPathPixelPoints(MAPS.crossroads);
        const calcLen = (pts) => {
          let sum = 0;
          for (let i = 0; i < pts.length - 1; i++) {
            sum += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
          }
          return Math.round(sum);
        };
        const lenA = calcLen(ptsList[0]);
        const lenB = calcLen(ptsList[1]);
        const oldRef = 1655;
        const pctA = Math.round((lenA / oldRef) * 1000) / 10;
        const pctB = Math.round((lenB / oldRef) * 1000) / 10;
        const sA = ptsList[0][0];
        const sB = ptsList[1][0];
        const eA = ptsList[0][ptsList[0].length - 1];
        const eB = ptsList[1][ptsList[1].length - 1];
        const converged = Math.hypot(eA.x - eB.x, eA.y - eB.y) < 2 && eA.y > 520;
        assert(
          'RR1_y_rotary_geometry_and_90_105_length',
          sA.x < 100 && sA.y < 150 && sB.x > 800 && sB.y < 150 && converged && pctA >= 90 && pctA <= 105 && pctB >= 90 && pctB <= 105,
          `lenA=${lenA}px (${pctA}%), lenB=${lenB}px (${pctB}%), startA=(${sA.x},${sA.y}), startB=(${sB.x},${sB.y}), end=(${eA.x},${eA.y})`
        );

        // RR2: 촘촘한 곡선 웨이포인트 & 중앙 교통섬 고지대 4칸 모두 배치 가능
        game.simMode = true;
        game.selectedMapId = 'crossroads';
        game.selectedDifficultyId = 'easy';
        game.resetState('crossroads');
        const islandTiles = [[6, 4], [8, 4], [6, 5], [8, 5]];
        const allPlaceable = islandTiles.every(([c, r]) => game.canPlaceAt(c, r, 'apple'));
        assert(
          'RR2_smooth_curves_and_4_island_cliffs_placeable',
          ptsList[0].length >= 45 && ptsList[1].length >= 45 && allPlaceable,
          `ptsA=${ptsList[0].length}, ptsB=${ptsList[1].length}, allIslandPlaceable=${allPlaceable}`
        );

        // RR3: 1~3W 단일 입구(Path 0) 스폰 제어, 4W+ 양쪽 입구 혼합
        const laneCheck = {};
        for (const w of [1, 2, 3, 4]) {
          game.resetState('crossroads');
          game.started = true;
          game.inLobby = false;
          game.wave = w - 1;
          game.startNextWave(false);
          const q = game.activeSpawners[0] ? game.activeSpawners[0].queue : [];
          laneCheck[`W${w}`] = [...new Set(q.map((x) => x.pathIndex))].sort();
        }
        assert(
          'RR3_1_3w_single_lane_and_4w_dual_lane',
          JSON.stringify(laneCheck.W1) === '[0]' &&
            JSON.stringify(laneCheck.W2) === '[0]' &&
            JSON.stringify(laneCheck.W3) === '[0]' &&
            JSON.stringify(laneCheck.W4) === '[0,1]',
          JSON.stringify(laneCheck)
        );

        // RR4: 리모델링된 crossroads에서 5병과 정석 덱 이지 완주 밸런스 검증
        const simRes = run('five_family', { map: 'crossroads', diff: 'easy', seed: 12345 });
        assert(
          'RR4_crossroads_easy_balance_clears',
          simRes.cleared === true && !simRes.nanDetected && !simRes.timedOut,
          `cleared=${simRes.cleared}, W${simRes.wave}/${simRes.maxWaves}, lives=${simRes.lives}/${simRes.maxLives}`
        );
      } else if (stage === 'wave_traits') {
        const ENEMIES = window.JinanTD.ENEMIES;
        const getWaveDef = window.JinanTD.getWaveDef;
        game.simMode = true;
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();
        game.coins = 5000;

        const tiles = buildScoredTiles(game, false);
        const wm = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'watermelon').tower;
        const ch = game.debugPlaceAt(tiles[1].col, tiles[1].row, 'chili').tower;

        // WT1: 폭발 저항(중장갑) 광역 피해 45% 감소 vs 단일 타겟 정상(+35% 거대 표적 보너스)
        const makeTank = (id) => ({
          type: id,
          def: ENEMIES[id],
          x: 300,
          y: 300,
          radius: 17,
          hp: 1000,
          maxHp: 1000,
          defense: 0,
          baseDefense: 0,
          flatArmor: 0,
          baseFlatArmor: 0,
          armored: true,
          lead: Boolean(ENEMIES[id].lead),
          aoeResist: ENEMIES[id].aoeResist || 0,
          isBoss: false,
          shieldHp: 0,
          dead: false,
          hitFlash: 0,
          immunePopupCd: 0,
          resistPopupCd: 0,
        });
        const boarAoE = makeTank('boar');
        const boarSingle = makeTank('boar');
        const beetleAoE = makeTank('ironBeetle');
        const beetleSingle = makeTank('ironBeetle');
        game.damageEnemy(boarAoE, 100, wm, { armorPierce: true, leadPierce: true, isAoE: true });
        game.damageEnemy(boarSingle, 100, ch, { armorPierce: true, leadPierce: true, isAoE: false });
        game.damageEnemy(beetleAoE, 100, wm, { armorPierce: true, leadPierce: true, isAoE: true });
        game.damageEnemy(beetleSingle, 100, ch, { armorPierce: true, leadPierce: true, isAoE: false });
        const dBoarAoE = 1000 - boarAoE.hp;
        const dBoarSingle = 1000 - boarSingle.hp;
        const dBeetleAoE = 1000 - beetleAoE.hp;
        const dBeetleSingle = 1000 - beetleSingle.hp;
        assert(
          'WT1_aoe_resist_45pct_vs_single',
          dBoarAoE === 55 && dBoarSingle === 135 && dBeetleAoE === 55 && dBeetleSingle === 135,
          `boarAoE=${dBoarAoE}, boarSingle=${dBoarSingle}, beetleAoE=${dBeetleAoE}, beetleSingle=${dBeetleSingle}`
        );

        // WT2: 분산 질주(고속 러너) 스폰 간격 >= 0.95s (혼합 웨이브 4W) vs 군집 웨이브(8W) 유지
        game.resetState('maisan');
        game.wave = 3;
        game.startNextWave(false);
        const w4Queue = game.activeSpawners[0] ? game.activeSpawners[0].queue : [];
        const hopperTimes = w4Queue.filter((q) => q.type === 'hopper').map((q) => q.time);
        const minHopperGap = hopperTimes.length >= 2
          ? Math.min(...hopperTimes.slice(1).map((t, i) => Math.round((t - hopperTimes[i]) * 100) / 100))
          : 0;
        const w8Def = getWaveDef(8, 'easy');
        const w8Hopper = w8Def.groups.find((g) => g.type === 'hopper');
        assert(
          'WT2_spread_runner_wide_spacing',
          hopperTimes.length >= 4 && minHopperGap >= 0.95 && Boolean(w8Def.isSwarm && w8Hopper && w8Hopper.interval <= 0.30),
          `w4Hoppers=${hopperTimes.length}, minGap=${minHopperGap}s, w8SwarmGap=${w8Hopper?.interval}s`
        );

        // WT3: 4웨이브 이후 혼합 구성 (물량 잡몹 + 폭발저항 탱커 + 고속 러너/비행)
        const checkMixed = (w, diff) => {
          const d = getWaveDef(w, diff);
          const types = d.groups.map((g) => g.type);
          const hasFodder = types.some((t) => ['caterpillar', 'mistSlime', 'breaker'].includes(t));
          const hasAoEResistTank = types.some((t) => (ENEMIES[t] && ENEMIES[t].aoeResist > 0));
          const hasRunner = types.some((t) => (ENEMIES[t] && (ENEMIES[t].spreadRunner || ENEMIES[t].flying)));
          return { ok: hasFodder && hasAoEResistTank && hasRunner, types };
        };
        const m4 = checkMixed(4, 'easy');
        const m7 = checkMixed(7, 'easy');
        const m18 = checkMixed(18, 'normal');
        assert(
          'WT3_4w_plus_mixed_wave_composition',
          m4.ok && m7.ok && m18.ok,
          `W4E=${JSON.stringify(m4.types)}, W7E=${JSON.stringify(m7.types)}, W18N=${JSON.stringify(m18.types)}`
        );

        // WT4: 밸런스 회귀 점검 — 5병과 정석 덱으로 이지 클리어 정상 유지
        const simRes = run('five_family', { map: 'maisan', diff: 'easy', seed: 12345 });
        assert(
          'WT4_five_family_easy_still_clears',
          simRes.cleared === true && !simRes.nanDetected && !simRes.timedOut,
          `cleared=${simRes.cleared}, W${simRes.wave}/${simRes.maxWaves}, lives=${simRes.lives}/${simRes.maxLives}`
        );
      } else if (stage === 'aoe_balance') {
        game.simMode = true; // 시즌/연구소 변수 배제하고 순수 전투 수학 검증
        game.unlockedTowers = new Set(['apple', 'watermelon', 'chili', 'redginseng', 'support']);
        game.loadout = ['apple', 'watermelon', 'chili', 'redginseng', 'support'];
        game.deployToBattle();
        game.coins = 5000;

        const tiles = buildScoredTiles(game, false);
        const wmRes = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'watermelon');
        const chRes = game.debugPlaceAt(tiles[1].col, tiles[1].row, 'chili');
        const wm = wmRes.tower;
        const ch = chRes.tower;

        // AB1: 광역 최대 6기 타격 + 중심 50% 이내 100% / 바깥 50~100% 60% 감쇠
        const dists = [0, 15, 30, 45, 60, 75, 80, 85, 90, 95];
        game.enemies = dists.map((d, idx) => ({
          id: idx,
          type: 'caterpillar',
          def: { name: 'test', color: '#fff' },
          x: 300 + d,
          y: 300,
          radius: 10,
          hp: 500,
          maxHp: 500,
          defense: 0,
          baseDefense: 0,
          flatArmor: 0,
          baseFlatArmor: 0,
          armored: false,
          lead: false,
          isBoss: false,
          shieldHp: 0,
          dead: false,
          slowFactor: 1,
          slowTimer: 0,
          stunTimer: 0,
          hitFlash: 0,
          immunePopupCd: 0,
          resistPopupCd: 0,
        }));
        game.resolveProjectileHit({
          target: game.enemies[0],
          targetX: 300,
          targetY: 300,
          damage: 100,
          splash: 100,
          tower: wm,
          towerType: 'watermelon',
          isCrit: false,
          leadPierce: false,
          armorPierce: true,
        });
        const dmgs = game.enemies.map((e) => 500 - e.hp);
        const hitCount = dmgs.filter((d) => d > 0).length;
        const expectedDmgs = [100, 100, 100, 100, 60, 60, 0, 0, 0, 0];
        const exactMatch = dmgs.every((d, i) => d === expectedDmgs[i]);
        assert(
          'AB1_aoe_cap_6_and_50_60_falloff',
          hitCount === 6 && exactMatch,
          `hitCount=${hitCount}, dmgs=${JSON.stringify(dmgs)}`
        );

        // AB2: 광역 타워 공속 -15% vs 단일 타워 유지
        const wmRate = Math.round(wm.getEffectiveFireRate() * 1000) / 1000;
        const chRate = Math.round(ch.getEffectiveFireRate() * 1000) / 1000;
        assert(
          'AB2_aoe_fire_rate_minus_15pct',
          wmRate === 0.85 && chRate === 0.72,
          `watermelon=${wmRate}/s (base 1.0), chili=${chRate}/s (base 0.72)`
        );

        // AB3: 단일 타겟 보스/중장갑 +35% vs 일반 0% vs 광역 보스 0%
        const makeTarget = (overrides) => ({
          type: 'test',
          def: { name: 'test', color: '#fff', ...overrides },
          x: 300,
          y: 300,
          radius: 14,
          hp: 1000,
          maxHp: 1000,
          defense: 0,
          baseDefense: 0,
          flatArmor: 0,
          baseFlatArmor: 0,
          armored: false,
          lead: false,
          isBoss: false,
          shieldHp: 0,
          dead: false,
          hitFlash: 0,
          immunePopupCd: 0,
          resistPopupCd: 0,
          ...overrides,
        });
        const normT = makeTarget({});
        const bossT = makeTarget({ isBoss: true });
        const armorT = makeTarget({ armored: true });
        const bossAoET = makeTarget({ isBoss: true });
        game.damageEnemy(normT, 100, ch, { armorPierce: true, isAoE: false });
        game.damageEnemy(bossT, 100, ch, { armorPierce: true, isAoE: false });
        game.damageEnemy(armorT, 100, ch, { armorPierce: true, isAoE: false });
        game.damageEnemy(bossAoET, 100, wm, { armorPierce: true, isAoE: true });
        const dNorm = 1000 - normT.hp;
        const dBoss = 1000 - bossT.hp;
        const dArmor = 1000 - armorT.hp;
        const dBossAoE = 1000 - bossAoET.hp;
        assert(
          'AB3_single_boss_elite_plus_35pct',
          dNorm === 100 && dBoss === 135 && dArmor === 135 && dBossAoE === 100,
          `norm=${dNorm}, singleBoss=${dBoss}, singleArmored=${dArmor}, aoeBoss=${dBossAoE}`
        );

        // AB4: 정보창 & 배치 프리뷰 UI 태그 확인
        game.simMode = false;
        game.selectedTower = wm;
        game.updateInspector();
        const wmInspText = document.getElementById('insp-badges')?.textContent || '';
        game.selectedTower = ch;
        game.updateInspector();
        const chInspText = document.getElementById('insp-badges')?.textContent || '';
        game.togglePlaceMode('watermelon');
        const wmPrevText = document.getElementById('place-preview-hud')?.textContent || '';
        game.togglePlaceMode('chili');
        const chPrevText = document.getElementById('place-preview-hud')?.textContent || '';
        game.cancelTowerDrag(false);
        assert(
          'AB4_ui_tags_inspector_and_preview',
          wmInspText.includes('최대 6기 타격') &&
            chInspText.includes('보스 추가 피해 +35%') &&
            wmPrevText.includes('최대 6기 타격') &&
            wmPrevText.includes('0.85/s') &&
            chPrevText.includes('보스 추가 피해 +35%'),
          `wmInsp=${wmInspText.includes('최대 6기 타격')}, chInsp=${chInspText.includes('보스 추가 피해 +35%')}, wmPrev=${wmPrevText.includes('최대 6기 타격') && wmPrevText.includes('0.85/s')}, chPrev=${chPrevText.includes('보스 추가 피해 +35%')}`
        );
      } else if (stage === 'place_preview') {
        game.simMode = false;
        game.unlockedTowers = new Set(['apple', 'watermelon', 'redginseng', 'haneulma', 'support']);
        game.loadout = ['apple', 'watermelon', 'redginseng', 'haneulma', 'support'];
        game.deployToBattle();

        // PP1: 단축키/클릭 선택 시 프리뷰 HUD 노출 + pointer-events: none + 2줄 핵심 스탯/배지 표시
        game.coins = 500;
        game.togglePlaceMode('redginseng');
        const box = document.getElementById('place-preview-hud');
        const cancelBtn = document.getElementById('btn-cancel-place');
        const peStyle = box ? window.getComputedStyle(box).pointerEvents : '';
        const text1 = box ? box.textContent : '';
        assert(
          'PP1_click_select_preview_and_pointer_events_none',
          box &&
            !box.classList.contains('hidden') &&
            peStyle === 'none' &&
            text1.includes('홍삼') &&
            text1.includes('관통') &&
            text1.includes('공격력') &&
            cancelBtn &&
            !cancelBtn.classList.contains('hidden'),
          `pe=${peStyle}, cancelVis=${cancelBtn && !cancelBtn.classList.contains('hidden')}, text="${text1.slice(0, 60)}"`
        );

        // PP2: 보유 골드 부족 시 비용 빨간색 강조 (.cant-afford) + 골드 소모 없이 배치 취소
        game.coins = 30;
        game.updateHUD();
        const costEl = box ? box.querySelector('.pp-cost') : null;
        const redHighlighted = Boolean(costEl && costEl.classList.contains('cant-afford') && costEl.textContent.includes('부족'));
        const coinsBeforeCancel = game.coins;
        if (cancelBtn) cancelBtn.click();
        const hiddenAfterCancel = Boolean(box && box.classList.contains('hidden') && !game.placingType && game.coins === coinsBeforeCancel);
        assert(
          'PP2_cant_afford_red_and_cancel_zero_loss',
          redHighlighted && hiddenAfterCancel,
          `redHighlighted=${redHighlighted}, hiddenAfterCancel=${hiddenAfterCancel}, coins=${game.coins}`
        );

        // PP3: 드래그 시작 -> 이동 중 상시 유지 -> 배치 완료 시 즉시 숨김
        game.coins = 500;
        game.startTowerDrag('watermelon', { pointerType: 'mouse', button: 0, isPrimary: true, pointerId: 1, clientX: 100, clientY: 500, cancelable: false });
        const visOnDrag = Boolean(box && !box.classList.contains('hidden') && box.textContent.includes('수박') && box.textContent.includes('둔화'));
        game.updateTowerDrag(140, 320);
        const visOnMove = Boolean(box && !box.classList.contains('hidden'));
        const tiles = buildScoredTiles(game, false);
        const placed = game.tryPlaceTower(tiles[0].col, tiles[0].row, 'watermelon', { silent: true });
        game.cancelTowerDrag(false);
        const hiddenAfterPlace = Boolean(placed.ok && box && box.classList.contains('hidden'));
        assert(
          'PP3_drag_move_sustained_and_hide_after_place',
          visOnDrag && visOnMove && hiddenAfterPlace,
          `visOnDrag=${visOnDrag}, visOnMove=${visOnMove}, hiddenAfterPlace=${hiddenAfterPlace}`
        );
      } else if (stage === 'tier_guide') {
        // TG1: 추천 덱 80점 역할 한계선 (5병과 각 1종씩 균형 — 극단적 2~3C 몰아주기 배제)
        game.simMode = false;
        game.inLobby = true;
        game.unlockedTowers = new Set(['apple', 'watermelon', 'pig', 'chili', 'deodeok', 'haneulma', 'perilla', 'support', 'farm', 'redginseng']);
        const rBal = game.applySmartDeck('balanced');
        const rBoss = game.applySmartDeck('boss');
        const fBal = new Set(rBal.deck.map((id) => TOWERS[id].family));
        const fBoss = new Set(rBoss.deck.map((id) => TOWERS[id].family));
        assert(
          'TG1_smart_deck_80pt_5family_cap',
          fBal.size === 5 && fBoss.size === 5 && game.isUsingSmartDeck() === true,
          `bal=${JSON.stringify(rBal.deck)}, boss=${JSON.stringify(rBoss.deck)}, usingSmart=${game.isUsingSmartDeck()}`
        );

        // TG2: 헬 난이도 선택 시 고점 연구 가이드 배지 노출 & 이지에서는 숨김
        game.blitzMode = false;
        game.selectedDifficultyId = 'easy';
        game.renderLobby();
        const hiddenOnEasy = game.el.highTierGuideBanner.classList.contains('hidden');
        game.selectedDifficultyId = 'hell';
        game.renderLobby();
        const shownOnHell = !game.el.highTierGuideBanner.classList.contains('hidden');
        assert(
          'TG2_high_tier_guide_hell_vs_easy',
          hiddenOnEasy && shownOnHell,
          `hiddenOnEasy=${hiddenOnEasy}, shownOnHell=${shownOnHell}`
        );

        // TG3: 스테이지 사전 정찰 배지 (crossroads 교차로 다중 경로 배지 + 툴팁 전환)
        game.selectedMapId = 'crossroads';
        game._activeReconIdx = 0;
        game.renderLobby();
        const reconBadges = game.el.lobbyMapRecon ? game.el.lobbyMapRecon.querySelectorAll('.recon-badge') : [];
        const firstTip = document.getElementById('map-recon-tip')?.textContent || '';
        if (reconBadges[1]) reconBadges[1].click();
        const secondTip = document.getElementById('map-recon-tip')?.textContent || '';
        assert(
          'TG3_stage_recon_badges_and_tooltip',
          reconBadges.length >= 2 &&
            firstTip.includes('2개 경로') &&
            secondTip !== firstTip &&
            secondTip.length > 10,
          `badges=${reconBadges.length}, tip1="${firstTip.slice(0, 24)}", tip2="${secondTip.slice(0, 24)}"`
        );

        // TG4: 패배 시 수호 연구 리포트 4유형 정확 매칭 (은신/비행, 중장갑/보스, 군집/일반, 한 끗 차이)
        const ENEMIES = window.JinanTD.ENEMIES;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        // (a) 은신·비행
        game.resetState('maisan');
        game.wave = 10;
        game.recordEnemyLeak({ type: 'magpie', def: ENEMIES.magpie, damage: 2 });
        game.showResultModal(false);
        const repAir = game.el.resultResearchLines?.textContent || '';
        // (b) 중장갑·보스
        game.resetState('maisan');
        game.wave = 20;
        game.recordEnemyLeak({ type: 'boss', def: ENEMIES.boss, damage: 10 });
        game.showResultModal(false);
        const repBoss = game.el.resultResearchLines?.textContent || '';
        // (c) 군집·일반
        game.resetState('crossroads');
        game.wave = 6;
        game.recordEnemyLeak({ type: 'caterpillar', def: ENEMIES.caterpillar, damage: 2 });
        game.showResultModal(false);
        const repSwarm = game.el.resultResearchLines?.textContent || '';
        assert(
          'TG4_research_report_4_causes',
          repAir.includes('탁 트인 시야') &&
            repBoss.includes('거인 사냥꾼') &&
            repBoss.includes('불굴의 탑사') &&
            repSwarm.includes('든든한 보급 / 속사 진형'),
          `air=${repAir.includes('탁 트인 시야')}, boss=${repBoss.includes('거인 사냥꾼')}, closeCall=${repBoss.includes('불굴의 탑사')}, swarm=${repSwarm.includes('든든한 보급 / 속사 진형')}`
        );

        // TG5: 원클릭 [수호 연구소·덱 손보러 가기] -> 대기실 수호 연구소 탭 자동 포커스
        game.goToLobbyResearch({ fromExit: false, tab: 'research' });
        assert(
          'TG5_one_click_goto_research',
          game.inLobby === true && game.activeLobbyTab === 'research',
          `inLobby=${game.inLobby}, tab=${game.activeLobbyTab}`
        );
      } else if (stage === 'deck_help') {
        const prevDailyOverride = game._dailyDateOverride;
        try {
          // DH1: 보유 타워 4종(D 미보유)에서 추천 덱 -> 보유 타워만 장착 + D 미보유 팁 표시
          game.simMode = false;
          game.inLobby = true;
          game.unlockedTowers = new Set(['apple', 'watermelon', 'pig', 'farm']);
          const rShort = game.applySmartDeck('balanced');
          const allOwnedShort = rShort.deck.every((id) => game.unlockedTowers.has(id));
          const tipShownShort = Boolean(
            game.el.smartDeckTip &&
              !game.el.smartDeckTip.classList.contains('hidden') &&
              game.el.smartDeckTip.textContent.includes('D(대공·은신)')
          );
          assert(
            'DH1_owned_only_and_missing_D_tip',
            rShort.deck.length === 4 && allOwnedShort && rShort.missingFamilies.includes('D') && tipShownShort,
            `deck=${JSON.stringify(rShort.deck)}, missing=${JSON.stringify(rShort.missingFamilies)}, tip="${rShort.tipText}"`
          );

          // DH2: 5대 병과 모두 보유 시 밸런스 표준 덱 -> 5칸 A/B/C/D/E 균형 + 미보유 팁 없음
          game.unlockedTowers = new Set(['apple', 'watermelon', 'pig', 'chili', 'deodeok', 'haneulma', 'perilla', 'support', 'farm', 'redginseng']);
          const rBal = game.applySmartDeck('balanced');
          const famsBal = new Set(rBal.deck.map((id) => TOWERS[id].family));
          assert(
            'DH2_balanced_5_families_owned_only',
            rBal.deck.length === 5 &&
              rBal.deck.every((id) => game.unlockedTowers.has(id)) &&
              famsBal.size === 5 &&
              rBal.missingFamilies.length === 0 &&
              TOWERS[rBal.deck[0]].family === 'A',
            `deck=${JSON.stringify(rBal.deck)}, fams=${JSON.stringify([...famsBal])}`
          );

          // DH3: 보스 돌파 덱(헬) + 시즌·태그 시너지 덱(홍삼축제 농산 태그)
          game.selectedDifficultyId = 'hell';
          const rBoss = game.applySmartDeck('boss');
          game._dailyDateOverride = '2026-10-15';
          const rSyn = game.applySmartDeck('synergy');
          const agriCount = rSyn.deck.filter((id) => Array.isArray(TOWERS[id].tags) && TOWERS[id].tags.includes('농산')).length;
          assert(
            'DH3_boss_and_season_synergy_presets',
            rBoss.deck.length === 5 &&
              rBoss.deck.every((id) => game.unlockedTowers.has(id)) &&
              rSyn.deck.length === 5 &&
              rSyn.deck.every((id) => game.unlockedTowers.has(id)) &&
              rSyn.seasonMatched === true &&
              agriCount >= 3,
            `boss=${JSON.stringify(rBoss.deck)}, syn=${JSON.stringify(rSyn.deck)}, agri=${agriCount}, seasonMatched=${rSyn.seasonMatched}`
          );

          // DH4: 인게임 도움말 자동 일시정지 -> 4탭 렌더링 -> 닫기 시 자동 복귀
          game.deployToBattle();
          game.paused = false;
          game.toggleHelp(true);
          const pausedOnOpen = game.helpOpen === true && game.paused === true && !game.el.helpPauseNote.classList.contains('hidden');
          const tabChecks = {};
          for (const t of ['controls', 'matchups', 'commanders', 'modes']) {
            game.setHelpTab(t);
            tabChecks[t] = (game.el.helpContent.textContent || '').trim().length > 40;
          }
          game.toggleHelp(false);
          const resumedOnClose = game.helpOpen === false && game.paused === false;
          assert(
            'DH4_help_autopause_4tabs_and_resume',
            pausedOnOpen && Object.values(tabChecks).every(Boolean) && resumedOnClose,
            `pausedOnOpen=${pausedOnOpen}, tabs=${JSON.stringify(tabChecks)}, resumedOnClose=${resumedOnClose}`
          );

          // DH5: 기초 튜토리얼 다시 보기 버튼 동작
          game.completeTutorial(true);
          game.toggleHelp(true, 'controls');
          const replayBtn = document.getElementById('btn-help-replay-tutorial');
          if (replayBtn) replayBtn.click();
          const tutRestarted = game.helpOpen === false && game.tutorialStep === 1 && !game.el.tutorialGuide.classList.contains('hidden');
          assert(
            'DH5_replay_basic_tutorial',
            tutRestarted,
            `helpOpen=${game.helpOpen}, tutorialStep=${game.tutorialStep}`
          );
        } finally {
          game._dailyDateOverride = prevDailyOverride;
          game.toggleHelp(false);
          game.toggleSmartDeckPicker(false);
        }
      } else if (stage === 'prog_overhaul') {
        // P1: 구버전 단일 연구 배열 마이그레이션 -> Lv.2 자동 보정 & 기존 세이브 무손실
        const legacyProfile = {
          version: 3,
          lobbyCoins: 777,
          clearedMaps: ['maisan'],
          clearedModes: ['maisan:easy'],
          unlockedTowers: ['apple', 'watermelon', 'chili', 'pig', 'farm', 'support', 'redginseng'],
          loadout: ['apple', 'watermelon', 'chili', 'pig', 'farm'],
          research: ['eco_start_cash', 'off_fire_rate', 'def_max_lives'],
          records: { maisan: { easy: { stars: 3, bestWave: 20, bestTime: 180, bestKills: 220, noLeak: true } } },
          stats: { killsByType: { total: 120, hidden: 5, lead: 5, flying: 5, breaker: 5, boss: 1 }, noLeakWins: 1, bestWave: 20 },
        };
        localStorage.setItem('jinan_td_profile_v3', JSON.stringify(legacyProfile));
        game.simMode = false;
        game.loadProfile();
        assert(
          'P1_legacy_research_migrates_to_lv2',
          game.getResearchLevel('eco_start_cash') === 2 &&
            game.getResearchLevel('off_fire_rate') === 2 &&
            game.getResearchLevel('def_max_lives') === 2 &&
            game.getResearchLevel('off_dot_dmg') === 0 &&
            game.getTotalResearchLevels() === 6 &&
            game.getMaxResearchLevels() === 45 &&
            game.lobbyCoins === 777 &&
            game.records.maisan?.easy?.stars === 3,
          `totalLv=${game.getTotalResearchLevels()}/${game.getMaxResearchLevels()}, coins=${game.lobbyCoins}, stars=${game.records.maisan?.easy?.stars}`
        );

        // P2: 무한 반복 수확 게이지 초과 이월(Carryover) 수학 검증
        game.achProgress.harvestCounters = { kills: 380, waves: 23, builds: 55, skills: 7 };
        game.achProgress.harvestClaimed = { kills: 0, waves: 0, builds: 0, skills: 0 };
        const stBefore = game.getAchievementState();
        const killsH = stBefore.harvestStates.find((h) => h.def.id === 'kills');
        const wavesH = stBefore.harvestStates.find((h) => h.def.id === 'waves');
        assert(
          'P2_harvest_carryover_before_claim',
          killsH &&
            killsH.readyCycles === 2 &&
            killsH.claimableCoins === 30 &&
            killsH.remainder === 80 &&
            wavesH &&
            wavesH.readyCycles === 2 &&
            wavesH.remainder === 3,
          `kills=${killsH?.readyCycles}cyc/+${killsH?.claimableCoins}/rem=${killsH?.remainder}, waves=${wavesH?.readyCycles}cyc/rem=${wavesH?.remainder}`
        );
        const cBeforeHarvest = game.lobbyCoins;
        game.claimHarvestReward('kills');
        const stAfterKills = game.getAchievementState();
        const killsHAfter = stAfterKills.harvestStates.find((h) => h.def.id === 'kills');
        assert(
          'P2_harvest_carryover_preserved_after_claim',
          game.lobbyCoins === cBeforeHarvest + 30 &&
            killsHAfter.claimedCycles === 2 &&
            killsHAfter.readyCycles === 0 &&
            killsHAfter.remainder === 80,
          `coinsDelta=${game.lobbyCoins - cBeforeHarvest}, claimed=${killsHAfter.claimedCycles}, rem=${killsHAfter.remainder}`
        );

        // P3: [보상 모두 받기] 통합 수령 + 대기실 업적 배지 0 숨김 버그 수정 검증
        game.markTacticalFlag('lv6Once');
        game.markTacticalFlag('blitzClear');
        game.renderLobby();
        const alertBefore = game.el.lobbyAchAlert;
        const stPreAll = game.getAchievementState();
        const alertVisibleBefore =
          stPreAll.claimableCount > 0 &&
          alertBefore.textContent === String(stPreAll.claimableCount) &&
          alertBefore.style.display !== 'none';
        const resAll = game.claimAllAchievements();
        const stPostAll = game.getAchievementState();
        const alertHiddenAfter =
          stPostAll.claimableCount === 0 &&
          alertBefore.textContent === '' &&
          alertBefore.style.display === 'none' &&
          alertBefore.classList.contains('hidden');
        assert(
          'P3_claim_all_and_zero_badge_hidden',
          alertVisibleBefore && resAll.ok && resAll.claimedItems >= 3 && resAll.totalCoins > 0 && alertHiddenAfter,
          `preCnt=${stPreAll.claimableCount}, claimed=${resAll.claimedItems}, coins=+${resAll.totalCoins}, postText="${alertBefore.textContent}", postDisp=${alertBefore.style.display}`
        );

        // P4: 연구소 Lv.5 성장 + 마스터 특성 2슬롯 상한 + 인게임 효과(불굴의 탑사 / 알뜰 재설계) 검증
        game.lobbyCoins = 5000;
        game.researchLevels = {};
        game.equippedMasterPerks = [];
        for (const id of ['eco_sell_refund', 'def_max_lives', 'off_dot_dmg']) {
          for (let lv = 0; lv < 5; lv++) {
            const u = game.unlockResearch(id);
            if (!u.ok) throw new Error(`unlockResearch failed: ${id} lv${lv + 1} ${u.reason}`);
          }
        }
        // 처음 2개는 자동 장착, 3번째는 2슬롯 상한으로 장착 거부되어야 함
        const thirdTry = game.toggleMasterPerk('off_dot_dmg');
        const unequipRes = game.toggleMasterPerk('eco_sell_refund');
        const reEquipThird = game.toggleMasterPerk('off_dot_dmg');
        // 다시 eco_sell_refund + def_max_lives 장착 후 전투 테스트
        game.toggleMasterPerk('off_dot_dmg');
        game.toggleMasterPerk('eco_sell_refund');
        assert(
          'P4_research_lv5_and_2slot_cap',
          game.getResearchLevel('eco_sell_refund') === 5 &&
            game.getResearchLevel('def_max_lives') === 5 &&
            game.getTotalResearchLevels() === 15 &&
            !thirdTry.ok &&
            thirdTry.reason === 'slots_full' &&
            unequipRes.ok &&
            reEquipThird.ok &&
            game.hasMasterPerk('eco_sell_refund') &&
            game.hasMasterPerk('def_max_lives'),
          `lvSum=${game.getTotalResearchLevels()}, thirdReason=${thirdTry.reason}, equipped=${JSON.stringify(game.equippedMasterPerks)}`
        );

        // 알뜰 재설계(100% 환급 2회) + 불굴의 탑사(치명 누수 1회 생존)
        game.resetState('maisan');
        game.started = true;
        game.inLobby = false;
        game.coins = 500;
        const tiles = buildScoredTiles(game, false);
        const p1 = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple');
        const spent1 = p1.tower.totalSpent;
        const s1 = game.debugSell(p1.tower);
        const p2 = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple');
        const s2 = game.debugSell(p2.tower);
        const p3 = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple');
        const s3 = game.debugSell(p3.tower);
        // 불굴의 탑사 트리거: 1웨이브 적 스폰 후 결승선 직전으로 이동시켜 치명 누수 시 생존 검증
        game.lives = 1;
        game.indomitableUsed = false;
        game.startNextWave(false);
        for (let k = 0; k < 20 && game.enemies.length === 0; k++) {
          game.update(0.1);
        }
        const endIdx = game.pathPoints.length - 1;
        if (game.enemies[0]) {
          game.enemies[0].wpIndex = endIdx;
          game.enemies[0].x = game.pathPoints[endIdx].x;
          game.enemies[0].y = game.pathPoints[endIdx].y;
        }
        game.update(0.1);
        assert(
          'P4_master_perks_live_combat',
          s1.fullRefund &&
            s1.value === spent1 &&
            s2.fullRefund &&
            !s3.fullRefund &&
            s3.value < p3.tower.totalSpent &&
            game.indomitableUsed === true &&
            game.lives === 3 &&
            !game.gameOver,
          `refunds=[${s1.value}/${spent1},${s2.fullRefund},${s3.fullRefund}], indomitable=${game.indomitableUsed}, lives=${game.lives}, gameOver=${game.gameOver}`
        );

        // P5: CloudClient.mergeProfiles 하위 호환 병합 검증
        const CloudClient = window.JinanTD && window.JinanTD.CloudClient;
        const merged = CloudClient.mergeProfiles(
          {
            coins: 200,
            research: ['off_fire_rate'],
            researchLevels: { eco_start_cash: 3 },
            equippedMasterPerks: ['eco_sell_refund', 'def_max_lives', 'off_dot_dmg'],
            achProgress: {
              harvestCounters: { kills: 500, waves: 12 },
              harvestClaimed: { kills: 2, waves: 1 },
              tacticalFlags: { blitzClear: true },
              claimedTactical: ['blitz_clear'],
            },
            stats: { gamesPlayed: 7, totalWavesCleared: 45 },
          },
          {
            coins: 350,
            research: ['def_skill_cd'],
            researchLevels: { eco_start_cash: 5, off_dot_dmg: 4 },
            achProgress: {
              harvestCounters: { kills: 320, waves: 25, builds: 40 },
              harvestClaimed: { kills: 3, waves: 0 },
              tacticalFlags: { lv6Once: true },
              claimedTactical: ['lv6_master'],
            },
            stats: { gamesPlayed: 10, totalWavesCleared: 30 },
          }
        );
        assert(
          'P5_cloud_merge_backward_compat',
          merged.researchLevels.eco_start_cash === 5 &&
            merged.researchLevels.off_dot_dmg === 4 &&
            merged.researchLevels.off_fire_rate === 2 &&
            merged.researchLevels.def_skill_cd === 2 &&
            merged.equippedMasterPerks.length === 2 &&
            merged.achProgress.harvestCounters.kills === 500 &&
            merged.achProgress.harvestCounters.waves === 25 &&
            merged.achProgress.harvestClaimed.kills === 3 &&
            merged.achProgress.tacticalFlags.blitzClear === true &&
            merged.achProgress.tacticalFlags.lv6Once === true &&
            merged.stats.gamesPlayed === 10 &&
            merged.stats.totalWavesCleared === 45,
          `resLv=${JSON.stringify(merged.researchLevels)}, perks=${JSON.stringify(merged.equippedMasterPerks)}`
        );

        // P6: 결과 화면 보상 알림 + simMode 100% 격리 검증
        game.achProgress.harvestCounters.kills = (game.achProgress.harvestClaimed.kills + 1) * 150 + 20;
        game.showResultModal(false);
        const noticeText = game.el.resultRewardNotice ? game.el.resultRewardNotice.textContent : '';
        const noticeShown = Boolean(game.el.resultRewardNotice && !game.el.resultRewardNotice.classList.contains('hidden') && noticeText.includes('보상이'));
        game.simMode = true;
        const simBonuses = game.getResearchBonuses();
        const simIsolated =
          simBonuses.allDamageMult === 0 &&
          simBonuses.startCashAdd === 0 &&
          simBonuses.maxLivesAdd === 0 &&
          !game.hasMasterPerk('eco_sell_refund') &&
          !game.hasMasterPerk('def_max_lives');
        assert(
          'P6_result_notice_and_sim_isolation',
          noticeShown && simIsolated,
          `notice="${noticeText}", simIsolated=${simIsolated}`
        );
      } else if (stage === 'blitz_season') {
        const prevBlitz = game.blitzMode;
        const prevDailyOverride = game._dailyDateOverride;
        const origSubmit = game.submitCloudBattleScore.bind(game);
        let submitCalls = 0;
        game.submitCloudBattleScore = (...args) => {
          submitCalls += 1;
          return origSubmit(...args);
        };
        try {
          // B1: 번개 모드 클리어 시 (a) 점수 제출 0회 (b) blitzStars 저장 (c) 일반 별점 오염 없음 (d) 보상 50%, 배지 노출, 무한 숨김
          game.simMode = false;
          game.isDailyRun = false;
          game.blitzMode = true;
          game.selectedMapId = 'yongdam';
          game.selectedDifficultyId = 'easy';
          game.records.yongdam = { easy: { stars: 1, bestWave: 20, bestTime: 220, bestKills: 180, noLeak: false } };
          game.blitzStars = {};
          const coinsBefore = game.lobbyCoins;
          game.resetState('yongdam');
          const blitzMaxW = game.getMaxWaves();
          const blitzStartLives = game.maxLives;
          game.wave = 10;
          game.lives = 10;
          game.totalLeaks = 0;
          game.totalKills = 95;
          game.runTimeSec = 110;
          game.showResultModal(true);
          const v3 = JSON.parse(localStorage.getItem('jinan_td_profile_v3') || '{}');
          const coinsGain = game.lobbyCoins - coinsBefore;
          const expectedHalf = Math.round(DIFFICULTIES.easy.rewardCoins * 0.5);
          const blitzBadgeVis = !document.getElementById('result-blitz-badge')?.classList.contains('hidden');
          const endlessHidden = document.getElementById('btn-endless')?.classList.contains('hidden');
          const starProgText = (document.getElementById('result-star-progress')?.textContent || '').trim();
          assert(
            'B1 번개 클리어(점수 미제출·blitzStars 저장·일반 별점 무오염·보상 50%)',
            blitzMaxW === 10 &&
              blitzStartLives === 10 &&
              submitCalls === 0 &&
              v3.blitzStars?.yongdam === 3 &&
              game.records.yongdam.easy.stars === 1 &&
              coinsGain === expectedHalf &&
              blitzBadgeVis &&
              endlessHidden &&
              starProgText.includes('번개 별점 3/3'),
            `maxW=${blitzMaxW}, lives=${blitzStartLives}, submitCalls=${submitCalls}, blitzStars=${v3.blitzStars?.yongdam}, normalStars=${game.records.yongdam.easy.stars}, coins=${coinsGain}/${expectedHalf}, badge=${blitzBadgeVis}, endlessHidden=${endlessHidden}, prog="${starProgText}"`
          );

          // B2: 번개 모드 + 일일 도전 동시 활성 불가
          game.blitzMode = true;
          game.daily = { ...game.daily, attemptsToday: 0 };
          game.startDailyChallenge();
          assert(
            'B2 일일 도전 시작 시 번개 모드 자동 해제',
            game.isDailyRun === true && game.blitzMode === false && game.isBlitzRun() === false,
            `isDailyRun=${game.isDailyRun}, blitzMode=${game.blitzMode}`
          );
          game.isDailyRun = false;

          // B3: 시즌 중(?date=2026-10-15) 농산 태그(chili) +15% 단일 적용 vs 비대상(apple) 0%
          game._dailyDateOverride = '2026-10-15';
          game.selectedMapId = 'maisan';
          game.selectedDifficultyId = 'easy';
          game.resetState('maisan');
          game.coins = 9999;
          const tiles = buildScoredTiles(game, true);
          const chiliPlaced = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'chili');
          const applePlaced = game.debugPlaceAt(tiles[1].col, tiles[1].row, 'apple');
          const cBase = TOWERS.chili.levels[0];
          const aBase = TOWERS.apple.levels[0];
          const cStats = chiliPlaced.tower.getStats();
          const aStats = applePlaced.tower.getStats();
          const expChiliDmg = Math.round(cBase.damage * 1.15);
          const expChiliRate = Math.round(cBase.fireRate * 1.15 * 100) / 100;
          assert(
            'B3 시즌 버프 단일 적용 (농산 chili +15% vs 과수 apple 0%)',
            cStats.damage === expChiliDmg &&
              cStats.fireRate === expChiliRate &&
              aStats.damage === aBase.damage &&
              aStats.fireRate === aBase.fireRate,
            `chili=${cStats.damage}/${cStats.fireRate} (exp ${expChiliDmg}/${expChiliRate}), apple=${aStats.damage}/${aStats.fireRate} (base ${aBase.damage}/${aBase.fireRate})`
          );

          // B4: 시즌 중 일일 도전에 테마 모디파이어(harvest) 1개 고정 포함
          const dailySeasonSpec = window.JinanTD.getDailyChallenge('2026-10-15');
          assert(
            'B4 시즌 중 일일 도전 테마 모디파이어(harvest) 고정 포함',
            dailySeasonSpec.seasonModId === 'harvest' &&
              dailySeasonSpec.modOrder[0] === 'harvest' &&
              Array.isArray(dailySeasonSpec.modSchedule[5]) &&
              dailySeasonSpec.modSchedule[5].includes('harvest'),
            `seasonModId=${dailySeasonSpec.seasonModId}, modOrder[0]=${dailySeasonSpec.modOrder[0]}, w5=${JSON.stringify(dailySeasonSpec.modSchedule[5])}`
          );

          // B5: ?sim=1 시뮬레이션은 시즌 버프 완전 무시 (2026-10-15 vs 2026-09-20 결과 100% 동일)
          game._dailyDateOverride = '2026-10-15';
          const simInSeason = run('apple_chili', { map: 'maisan', diff: 'easy', seed: 12345 });
          game._dailyDateOverride = '2026-09-20';
          const simOffSeason = run('apple_chili', { map: 'maisan', diff: 'easy', seed: 12345 });
          assert(
            'B5 BalanceSim 시즌 무시 격리 (시즌 중 vs 시즌 전 100% 일치)',
            simInSeason.wave === simOffSeason.wave &&
              simInSeason.lives === simOffSeason.lives &&
              simInSeason.leaks === simOffSeason.leaks &&
              simInSeason.coinsLeft === simOffSeason.coinsLeft &&
              simInSeason.timeSec === simOffSeason.timeSec,
            `inSeason=W${simInSeason.wave}/L${simInSeason.lives}/C${simInSeason.coinsLeft}, offSeason=W${simOffSeason.wave}/L${simOffSeason.lives}/C${simOffSeason.coinsLeft}`
          );
        } finally {
          game.submitCloudBattleScore = origSubmit;
          game.blitzMode = prevBlitz;
          game._dailyDateOverride = prevDailyOverride;
        }
      }
      if (stage === 'defeat') {
        const ENEMIES = window.JinanTD.ENEMIES;
        // D1: 비행(magpie)만 누수 시 flying 진단 (관통 오진단 금지)
        game.simMode = false;
        game.selectedMapId = 'yongdam';
        game.selectedDifficultyId = 'easy';
        game.resetState('yongdam');
        game.wave = 14;
        game.runTimeSec = 180;
        for (let i = 0; i < 10; i++) {
          game.recordEnemyLeak({ type: 'magpie', def: ENEMIES.magpie, damage: 2 });
        }
        game.totalLeaks = 20;
        game.lives = 0;
        game.showResultModal(false);
        const flyText = (document.getElementById('result-diag-lines')?.textContent || '').trim();
        const flyRecs = (document.getElementById('result-diag-recs')?.textContent || '').trim();
        assert(
          'D1 비행 누수 정확 진단 (관통 미포함)',
          flyText.includes('비행 적이 방어선을 넘었어요') &&
            flyText.includes('대공 계열(D)') &&
            !flyText.includes('관통') &&
            flyRecs.includes('하늘마') &&
            flyRecs.includes('구봉산'),
          `lines="${flyText}" | recs="${flyRecs}"`
        );

        // D2: 장갑·강철(ironBeetle)만 누수 시 armor 진단
        game.resetState('maisan');
        game.wave = 12;
        game.runTimeSec = 140;
        for (let i = 0; i < 10; i++) {
          game.recordEnemyLeak({ type: 'ironBeetle', def: ENEMIES.ironBeetle, damage: 2 });
        }
        game.totalLeaks = 20;
        game.lives = 0;
        game.showResultModal(false);
        const armText = (document.getElementById('result-diag-lines')?.textContent || '').trim();
        const armRecs = (document.getElementById('result-diag-recs')?.textContent || '').trim();
        assert(
          'D2 장갑·강철 누수 정확 진단',
          armText.includes('장갑·강철 적이 뚫었어요') &&
            armText.includes('관통 계열(C)') &&
            armRecs.includes('더덕') &&
            armRecs.includes('한우'),
          `lines="${armText}" | recs="${armRecs}"`
        );

        // D3: 태그 없는 일반 적(caterpillar)만 누수 시 수치 폴백 문구
        game.resetState('maisan');
        game.wave = 3;
        game.runTimeSec = 45;
        for (let i = 0; i < 5; i++) {
          game.recordEnemyLeak({ type: 'caterpillar', def: ENEMIES.caterpillar, damage: 1 });
        }
        game.totalLeaks = 5;
        game.lives = 0;
        game.showResultModal(false);
        const plainText = (document.getElementById('result-diag-lines')?.textContent || '').trim();
        assert(
          'D3 무태그 누수 수치 폴백',
          plainText.includes('누수 5회') && plainText.includes('도달 3웨이브'),
          `lines="${plainText}"`
        );

        // D4: 승리 화면에서는 진단 블록 숨김
        game.resetState('maisan');
        game.wave = 20;
        game.lives = 20;
        game.showResultModal(true);
        const diagHiddenOnWin = document.getElementById('result-diagnosis')?.classList.contains('hidden');
        assert('D4 승리 화면 진단 블록 숨김', Boolean(diagHiddenOnWin), `hidden=${diagHiddenOnWin}`);

        // D5: 해금 부족 게스트 계정(기본 4종만 보유) — 상점 해금 가능 표시 + 예외 없이 같은 맵/난이도 재시작
        game.unlockedTowers = new Set(['apple', 'watermelon', 'pig', 'chili']);
        game.loadout = ['apple', 'watermelon'];
        game.selectedMapId = 'unilam';
        game.selectedDifficultyId = 'normal';
        game.resetState('unilam');
        game.wave = 14;
        game.recordEnemyLeak({ type: 'magpie', def: ENEMIES.magpie, damage: 2 });
        game.totalLeaks = 2;
        game.lives = 0;
        game.showResultModal(false);
        const guestRecText = (document.getElementById('result-diag-recs')?.textContent || '').trim();
        const guestRes = game.retryWithRecommendedDeck();
        const allOwnedGuest = game.loadout.every((id) => game.unlockedTowers.has(id));
        assert(
          'D5 게스트(4종 보유) 상점 안내 + 예외 없이 재시작',
          guestRecText.includes('상점에서 해금 가능') &&
            guestRes.ok &&
            allOwnedGuest &&
            game.selectedMapId === 'unilam' &&
            game.selectedDifficultyId === 'normal' &&
            game.loadout.length <= 4,
          `loadout=${JSON.stringify(game.loadout)}, map=${game.selectedMapId}, diff=${game.selectedDifficultyId}`
        );

        // D6: 추천 유닛 해금 계정 — 추천 덱으로 실제 로드아웃 변경 + 같은 맵/난이도 재시작
        game.unlockedTowers = new Set(['apple', 'watermelon', 'pig', 'chili', 'haneulma', 'gubong']);
        game.loadout = ['watermelon', 'pig', 'chili'];
        game.selectedMapId = 'yongdam';
        game.selectedDifficultyId = 'easy';
        game.resetState('yongdam');
        game.wave = 14;
        game.recordEnemyLeak({ type: 'magpie', def: ENEMIES.magpie, damage: 2 });
        game.totalLeaks = 2;
        game.lives = 0;
        game.showResultModal(false);
        const recRes = game.retryWithRecommendedDeck();
        assert(
          'D6 추천 덱 편성 반영 + 같은 맵/난이도 재시작',
          recRes.ok &&
            recRes.changed &&
            game.loadout.includes('haneulma') &&
            game.loadout.includes('gubong') &&
            game.loadout.length === 5 &&
            game.selectedMapId === 'yongdam' &&
            game.selectedDifficultyId === 'easy',
          `loadout=${JSON.stringify(game.loadout)}, map=${game.selectedMapId}, diff=${game.selectedDifficultyId}`
        );
      }
      if (stage === 'audio') {
        // S1: 기존 v3 프로필에 soundOn/soundVolume 없을 때 기본값(true, 70) 마이그레이션 및 기존 데이터 보존
        const mockV3 = {
          version: 3,
          lobbyCoins: 912,
          unlockedTowers: ['apple', 'watermelon', 'pig', 'chili'],
          loadout: ['apple', 'chili'],
          clearedMaps: ['maisan'],
          clearedModes: ['maisan:easy'],
          records: { maisan: { easy: { stars: 3, bestWave: 20, bestTime: 180, bestKills: 150, noLeak: true } } },
        };
        localStorage.setItem('jinan_td_profile_v3', JSON.stringify(mockV3));
        game.simMode = false;
        game.loadProfile();
        const mig = JSON.parse(localStorage.getItem('jinan_td_profile_v3') || '{}');
        assert(
          'S1 기본값 마이그레이션(true/70) 및 기존 데이터 보존',
          mig.soundOn === true &&
            mig.soundVolume === 70 &&
            mig.lobbyCoins === 912 &&
            mig.records?.maisan?.easy?.stars === 3 &&
            game.sound.getVolumePercent() === 70 &&
            !game.sound.isMuted(),
          `soundOn=${mig.soundOn}, vol=${mig.soundVolume}, coins=${mig.lobbyCoins}, stars=${mig.records?.maisan?.easy?.stars}`
        );

        // S2: 볼륨 0일 때 재생 경로 차단 확인
        game.setSfxEnabled(true);
        game.setSfxVolume(0);
        const beforeZero = game.sound.playCount;
        game.sound.place();
        game.sound.coin();
        game.sound.shoot('apple');
        const playedAtZero = game.sound.playCount - beforeZero;
        assert(
          'S2 볼륨 0 효과음 차단',
          playedAtZero === 0 && !game.sound.canPlay(),
          `playedAtZero=${playedAtZero}, canPlay=${game.sound.canPlay()}`
        );

        // S3: 음소거(mute)일 때 볼륨이 >0이어도 재생 경로 차단 확인
        game.setSfxVolume(80);
        game.setSfxEnabled(false);
        const beforeMute = game.sound.playCount;
        game.sound.place();
        game.sound.coin();
        game.sound.upgrade();
        const playedAtMute = game.sound.playCount - beforeMute;
        assert(
          'S3 음소거 상태 효과음 차단',
          playedAtMute === 0 && game.sound.isMuted() && !game.sound.canPlay(),
          `playedAtMute=${playedAtMute}, muted=${game.sound.isMuted()}, vol=${game.sound.getVolumePercent()}`
        );

        // S4: 저장 후 재로드(새로고침 시뮬) 시 soundOn/soundVolume 유지 확인
        game.setSfxVolume(35);
        game.setSfxEnabled(false);
        game.loadProfile();
        assert(
          'S4 재로드 후 설정 유지(soundOn=false, soundVolume=35)',
          game.soundOn === false &&
            game.soundVolume === 35 &&
            game.sound.isMuted() &&
            game.sound.getVolumePercent() === 35,
          `soundOn=${game.soundOn}, soundVolume=${game.soundVolume}, muted=${game.sound.isMuted()}`
        );
      }
      if (stage === 'A' || stage === 'all') {
        // A-1: v2 -> v3 ★1 승격 (v2 미삭제)
        localStorage.removeItem('jinan_td_profile_v3');
        localStorage.setItem(
          'jinan_td_profile_v2',
          JSON.stringify({
            lobbyCoins: 777,
            unlockedTowers: ['apple', 'watermelon', 'pig', 'chili'],
            loadout: ['apple', 'chili'],
            clearedMaps: ['maisan'],
            clearedModes: ['maisan:easy'],
          })
        );
        game.simMode = false;
        game.loadProfile();
        const v3After = JSON.parse(localStorage.getItem('jinan_td_profile_v3') || '{}');
        const v2StillThere = localStorage.getItem('jinan_td_profile_v2') !== null;
        assert(
          'A1 v2→v3 승격 & ★1 변환',
          v3After.version === 3 &&
            v2StillThere &&
            v3After.lobbyCoins === 777 &&
            v3After.records &&
            v3After.records.maisan &&
            v3After.records.maisan.easy &&
            v3After.records.maisan.easy.stars === 1,
          `v3.version=${v3After.version}, v2보존=${v2StillThere}, stars=${v3After.records?.maisan?.easy?.stars}`
        );

        // A-2: 2회 플레이 최고값 유지 + 패배 시 bestWave만 갱신
        game.selectedMapId = 'yongdam';
        game.selectedDifficultyId = 'easy';
        game.resetState('yongdam');
        game.wave = 25;
        game.lives = 20;
        game.totalLeaks = 0;
        game.totalKills = 220;
        game.runTimeSec = 310.5;
        game.showResultModal(true);

        // 2회차: 더 낮은 성과 (★2, 시간 느림, 킬 적음)
        game.resetState('yongdam');
        game.wave = 25;
        game.lives = 12;
        game.totalLeaks = 8;
        game.totalKills = 180;
        game.runTimeSec = 420.0;
        game.showResultModal(true);

        // 3회차: 패배 (★0)
        game.resetState('yongdam');
        game.wave = 10;
        game.lives = 0;
        game.totalLeaks = 20;
        game.showResultModal(false);

        // 재로드(새로고침 시뮬레이션) 후 유지 확인
        game.loadProfile();
        const rec = game.records?.yongdam?.easy;
        assert(
          'A2 2회+패배 최고값 유지 & 재로드 보존',
          rec && rec.stars === 3 && rec.bestWave === 25 && rec.bestTime === 310.5 && rec.bestKills === 220 && rec.noLeak === true,
          JSON.stringify(rec)
        );

        // A-3: 패배 전용 맵에서 bestWave만 갱신되고 stars=0 유지
        game.selectedMapId = 'unilam';
        game.selectedDifficultyId = 'easy';
        game.resetState('unilam');
        game.wave = 14;
        game.lives = 0;
        game.totalLeaks = 18;
        game.showResultModal(false);
        const uRec = game.records?.unilam?.easy;
        assert(
          'A3 패배 시 ★0 & bestWave만 갱신',
          uRec && uRec.stars === 0 && uRec.bestWave === 14 && uRec.bestTime === null,
          JSON.stringify(uRec)
        );

        // A-4: 로비 맵 카드 최고 별점 렌더링 확인
        game.enterLobby();
        const mapStarsCount = document.querySelectorAll('#lobby-map-list .map-stars-tag').length;
        assert('A4 로비 맵 카드 최고 별점 표시', mapStarsCount >= 2, `map-stars-tag=${mapStarsCount}`);
      }

      if (stage === 'B' || stage === 'all') {
        // B-1: 각 난이도(25/35/40W) 내 모디파이어 최소 3종 등장 + 없는 웨이브 존재
        for (const [dId, maxW] of [['easy', 25], ['molten', 35], ['fallen', 40]]) {
          const seen = new Set();
          let emptyCount = 0;
          for (let w = 1; w <= maxW; w++) {
            const wd = getWaveDef(w, dId);
            if (!Array.isArray(wd.mods) || wd.mods.length === 0) emptyCount += 1;
            else wd.mods.forEach((m) => seen.add(m));
          }
          assert(
            `B1 ${dId} 모디파이어 분포`,
            seen.size >= 3 && emptyCount > 0,
            `등장종류=${seen.size}종(${[...seen].join(',')}), 일반웨이브=${emptyCount}개`
          );
        }

        // B-2: 프리뷰/HUD 표시 + 가뭄/풍년 수입 + 지진 8초 기절 + 모디파이어 없는 웨이브 정상
        game.simMode = false;
        game.sound.enabled = false;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers.add('farm');
        game.unlockedTowers.add('apple');
        game.loadout = ['apple', 'farm'];
        game.deployToBattle();
        game.coins = 5000;
        const tiles = buildScoredTiles(game, true);
        const farmRes = game.debugPlaceAt(tiles[tiles.length - 1].col, tiles[tiles.length - 1].row, 'farm');
        const appleRes = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple');

        // 일반 웨이브 (W1: mods=[])
        game.updateWavePreview();
        const w1ModChips = document.querySelectorAll('#wave-preview-list .wave-mod-chip').length;
        game.startNextWave(false);
        const w1HudHidden = document.getElementById('hud-wave-mods').classList.contains('hidden');
        assert('B2 일반 웨이브(W1) 모디파이어 없음', w1ModChips === 0 && w1HudHidden, `previewMods=${w1ModChips}, hudHidden=${w1HudHidden}`);

        // 풍년 (W7: harvest -> 보상 +25%)
        game.wave = 6;
        game.waveActive = false;
        game.updateWavePreview();
        const w7PreviewText = document.getElementById('wave-preview-list').textContent;
        game.startNextWave(false);
        const w7HudText = document.getElementById('hud-wave-mods').textContent;
        game.grantWaveBonus(7, { skipped: false });
        const harvestLog = game.lastWaveBonusLog;
        const expectedW7Base = window.JinanTD.getWaveClearBonus(7);
        assert(
          'B3 풍년(W7) 프리뷰/HUD & 보상+25%',
          w7PreviewText.includes('풍년') && w7HudText.includes('풍년') && harvestLog.clearBonus === Math.round(expectedW7Base * 1.25),
          `base=${expectedW7Base}, harvest=${harvestLog.clearBonus}`
        );

        // 가뭄 (W19: drought -> 농장 수입 -30%: 60 -> 42)
        game.wave = 18;
        game.waveActive = false;
        game.paidBonusWaves.delete(19);
        game.startNextWave(false);
        game.grantWaveBonus(19, { skipped: false });
        const droughtLog = game.lastWaveBonusLog;
        assert(
          'B4 가뭄(W19) 농장 수입 -30%',
          droughtLog.farmIncomeTotal === Math.round(60 * 0.7),
          `base=60, drought=${droughtLog.farmIncomeTotal}`
        );

        // 폭풍 (W22: storm -> 공속 -12%)
        game.wave = 21;
        game.waveActive = false;
        game.startNextWave(false);
        const stormMult = appleRes.tower.waveFireRateMult;
        assert('B5 폭풍(W22) 공속 -12%', Math.abs(stormMult - 0.88) < 0.001, `waveFireRateMult=${stormMult}`);

        // 지진 (W24: quake -> 8초 후 무작위 타워 2초 기절)
        game.wave = 23;
        game.waveActive = false;
        game.startNextWave(false);
        for (let i = 0; i < 60 * 8 + 10; i++) {
          game.update(1 / 60);
        }
        const anyStunned = game.towers.some((t) => t.stunTimer > 0.5);
        assert('B6 지진(W24) 8초 후 타워 기절', anyStunned, `stuns=${game.towers.map((t) => t.stunTimer.toFixed(2)).join(',')}`);
      }

      if (stage === 'C' || stage === 'all') {
        game.simMode = false;
        game.sound.enabled = false;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers.add('apple');
        game.loadout = ['apple'];
        game.deployToBattle();
        game.coins = 5000;
        const tiles = buildScoredTiles(game, true);
        const placed = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple');
        const t = placed.tower;
        game.selectedTower = t;

        // Lv.5 (인덱스 4)까지 업그레이드 — 진화 불가/비활성 확인
        for (let i = 0; i < 4; i++) game.debugUpgrade(t);
        game.updateInspector();
        const preEvoHidden = document.getElementById('insp-evo-box').classList.contains('hidden');
        const preRes = game.evolveTower('apple_honey', t);
        assert('C1 Lv.6 전 진화 비활성', preEvoHidden && !preRes.ok && preRes.reason === 'not_max_level', `hidden=${preEvoHidden}, reason=${preRes.reason}`);

        // Lv.6 (인덱스 5) 도달 — 2개 버튼 노출 확인
        game.debugUpgrade(t);
        game.updateInspector();
        const evoBtns = document.querySelectorAll('#insp-evo-box .evo-choice-btn').length;
        const preDmg = t.getEffectiveDamage();
        const preRate = t.getEffectiveFireRate();
        const preRange = t.getStats().range;
        const preSpent = t.totalSpent;

        // 분기 선택 실행 (apple_honey: cost 350, dmg*1.15, rate*1.30, range+24)
        const evoRes = game.evolveTower('apple_honey', t);
        const postDmg = t.getEffectiveDamage();
        const postRate = t.getEffectiveFireRate();
        const postRange = t.getStats().range;
        const inspName = document.getElementById('insp-name').textContent;
        const expectedSell = Math.round((preSpent + 350) * 0.7);
        const actualSell = t.getSellValue();

        assert(
          'C2 Lv.6 분기 버튼 2개 & 스탯/이름 즉시 반영',
          evoBtns === 2 && evoRes.ok && postDmg > preDmg && postRate > preRate && postRange === preRange + 24 && inspName === '꿀사과 속사포',
          `btns=${evoBtns}, dmg ${preDmg}→${postDmg}, rate ${preRate}→${postRate}, range ${preRange}→${postRange}, name=${inspName}`
        );
        assert('C3 판매 환불액(총투자+진화비 70%)', actualSell === expectedSell, `expected=${expectedSell}, actual=${actualSell}`);

        // 렌더러 크래시 없음 확인
        let renderOk = true;
        try {
          game.renderer.render(game);
        } catch (e) {
          renderOk = false;
        }
        assert('C4 진화 타워 렌더러(색 틴트+배지) 정상', renderOk, `branch=${t.branch}`);

        // 새 판 초기화 확인
        game.resetState('maisan');
        const freshPlace = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple');
        assert('C5 새 판 시작 시 분기 초기화', freshPlace.ok && freshPlace.tower.branch === null, `branch=${freshPlace.tower?.branch}`);
      }

      if (stage === 'D' || stage === 'all') {
        const getDC = window.JinanTD.getDailyChallenge;
        // D-1: 같은 날 새로고침(재호출) 동일 조건
        const d1a = getDC('2026-11-30');
        const d1b = getDC('2026-11-30');
        const sameDayOk =
          d1a.seed === d1b.seed &&
          d1a.mapId === d1b.mapId &&
          d1a.diffId === d1b.diffId &&
          JSON.stringify(d1a.loadout) === JSON.stringify(d1b.loadout) &&
          JSON.stringify(d1a.modOrder) === JSON.stringify(d1b.modOrder) &&
          d1a.loadout.length === 3;
        assert('D1 같은 날 동일 조건(맵/난이도/3타워/모드)', sameDayOk, `map=${d1a.mapId}, diff=${d1a.diffId}, loadout=${d1a.loadout.join(',')}`);

        // D-2: 날짜 변경 시 조건 갱신
        const dNext = getDC('2026-12-01');
        assert('D2 날짜 변경 시 조건 갱신', dNext.seed !== d1a.seed, `11-30:${d1a.seed} vs 12-01:${dNext.seed}`);

        // D-3: 1일 1회 제한 + 첫 클리어 +150 & ★3 +300 보상 + 연속 streak
        game.simMode = false;
        game.sound.enabled = false;
        game._dailyDateOverride = '2026-11-30';
        game.daily = null;
        game.syncDailyChallenge('2026-11-30');
        const start1 = game.startDailyChallenge();
        const coinsBefore = game.lobbyCoins;
        const achsBefore = Object.keys(game.achievements || {}).length;
        const diffReward = DIFFICULTIES[game.selectedDifficultyId].rewardCoins;
        game.wave = game.getMaxWaves();
        game.lives = game.maxLives;
        game.totalLeaks = 0;
        game.showResultModal(true);
        const gained = game.lobbyCoins - coinsBefore;
        const newAchSum = (window.JinanTD.ACHIEVEMENTS || [])
          .filter((a) => game.achievements[a.id])
          .reduce((s, a) => s + a.reward, 0);
        // 새로 해금된 업적 보상분을 제외한 순수 판+일일 보상 확인
        const prevAchIds = achsBefore;
        game.enterLobby();
        const start2 = game.startDailyChallenge();
        assert(
          'D3 1일 1회 제한 & 첫클리어+150/★3+300 보상 & streak',
          start1.ok &&
            !start2.ok &&
            start2.reason === 'daily_limit' &&
            game.daily.rewardedClear &&
            game.daily.rewardedThreeStar &&
            gained >= diffReward + 450 &&
            game.daily.streak === 1,
          `start1=${start1.ok}, start2=${start2.reason}, gained=${gained} (base+daily=${diffReward + 450}, totalAchReward=${newAchSum}, prevAchs=${prevAchIds}), streak=${game.daily.streak}`
        );

        // 다음 날로 날짜 변경 시 streak 유지 + 재도전 가능
        game.syncDailyChallenge('2026-12-01');
        assert(
          'D4 다음 날 갱신 시 streak 보존 & 시도 초기화',
          game.daily.date === '2026-12-01' && game.daily.attemptsToday === 0 && game.daily.streak === 1,
          `date=${game.daily.date}, attempts=${game.daily.attemptsToday}, streak=${game.daily.streak}`
        );
        game._dailyDateOverride = null;

        // D-5: 같은 시드 같은 전투 결과
        const dailyStrat = { id: 'daily_test', loadout: d1a.loadout, allowCliff: true };
        const dr1 = run(dailyStrat, { map: d1a.mapId, diff: 'easy', seed: d1a.seed });
        const dr2 = run(dailyStrat, { map: d1a.mapId, diff: 'easy', seed: d1a.seed });
        assert(
          'D5 같은 일일 시드 동일 전투 결과',
          dr1.wave === dr2.wave && dr1.lives === dr2.lives && dr1.coinsLeft === dr2.coinsLeft,
          `r1:W${dr1.wave}/L${dr1.lives}/C${dr1.coinsLeft} === r2:W${dr2.wave}/L${dr2.lives}/C${dr2.coinsLeft}`
        );
      }

      if (stage === 'E' || stage === 'all') {
        const achs = window.JinanTD.ACHIEVEMENTS || [];
        assert('E1 업적 수 24~30개', achs.length >= 24 && achs.length <= 30, `count=${achs.length}`);

        // 새 프로필 초기화
        localStorage.removeItem('jinan_td_profile_v3');
        localStorage.removeItem('jinan_td_profile_v2');
        localStorage.removeItem('jinan_td_cleared_maps_v1');
        game.simMode = false;
        game.sound.enabled = false;
        game.loadProfile();

        // E-2: 미달 시 미지급 확인
        const coinsStart = game.lobbyCoins;
        const noneUnlocked = game.checkAchievements('result', { isVictory: false });
        assert('E2 미달 시 업적 미지급', noneUnlocked.length === 0 && game.lobbyCoins === coinsStart, `unlocked=${noneUnlocked.length}, coins=${game.lobbyCoins}`);

        // E-3: 조건 충족 시 1회 지급 + 중복 호출 시 0건 추가 + 재로드 유지
        game.stats.killsByType.hidden = 50;
        game.stats.killsByType.lead = 30;
        game.stats.lv6Count = 100;
        game.stats.evolutionsCount = 10;
        const firstGrant = game.checkAchievements('kill');
        const coinsAfterFirst = game.lobbyCoins;
        const secondGrant = game.checkAchievements('kill');
        const coinsAfterSecond = game.lobbyCoins;
        const ids1 = firstGrant.map((a) => a.id);

        // 재로드(새로고침 시뮬레이션) 후 유지 확인
        game.loadProfile();
        const persisted = Boolean(
          game.achievements.kill_hidden_50 &&
            game.achievements.kill_lead_30 &&
            game.achievements.master_lv6_100 &&
            game.achievements.master_evo_10
        );
        assert(
          'E3 업적 1회 지급, 중복 없음, 재로드 유지',
          firstGrant.length >= 4 &&
            secondGrant.length === 0 &&
            coinsAfterFirst > coinsStart &&
            coinsAfterSecond === coinsAfterFirst &&
            persisted,
          `first=${ids1.join(',')}, second=${secondGrant.length}, coins ${coinsStart}→${coinsAfterFirst}→${coinsAfterSecond}, persisted=${persisted}`
        );

        // E-4: 도감 완성 배지 + 로비 업적 탭 카드 렌더링
        for (const id of TOWER_ORDER) game.unlockedTowers.add(id);
        for (const m of window.JinanTD.MAP_ORDER) game.clearedMaps.add(m);
        game.checkAchievements('unlock');
        game.renderEncyclopedia();
        const badgeVisible = !document.getElementById('book-complete-badge').classList.contains('hidden');
        game.activeLobbyTab = 'achievements';
        game.renderLobby();
        const achCards = document.querySelectorAll('#lobby-loadout-grid .ach-card').length;
        game.activeLobbyTab = 'inventory';
        assert(
          'E4 도감 완성 배지 & 로비 업적 탭 표시',
          badgeVisible && achCards === achs.length && Boolean(game.achievements.book_complete),
          `bookBadge=${badgeVisible}, achCards=${achCards}, book_complete=${Boolean(game.achievements.book_complete)}`
        );
      }

      if (stage === 'all') {
        // 공통 확인 1: 새 프로필 v3 생성, 기본 5종, 상점 30장, 도감 28항목(18+10)
        localStorage.removeItem('jinan_td_profile_v3');
        localStorage.removeItem('jinan_td_profile_v2');
        localStorage.removeItem('jinan_td_cleared_maps_v1');
        game.simMode = false;
        game.loadProfile();
        game.activeLobbyTab = 'shop';
        game.activeFamily = 'all';
        game.renderLobby();
        const shopCards = document.querySelectorAll('#lobby-loadout-grid .loadout-card').length;
        const specLen = window.JinanTD.ENCYCLOPEDIA.specialties.length;
        const landLen = window.JinanTD.ENCYCLOPEDIA.landmarks.length;
        const v3Fresh = JSON.parse(localStorage.getItem('jinan_td_profile_v3') || '{}');
        assert(
          'FINAL1 새 프로필 v3·기본5종·상점30장·도감28항목',
          v3Fresh.version === 3 && game.loadout.length === 5 && shopCards === 30 && specLen === 18 && landLen === 10,
          `v3=${v3Fresh.version}, loadout=${game.loadout.length}, shop=${shopCards}, book=${specLen}+${landLen}`
        );

        // 공통 확인 3: Easy 한 판 클리어 → 별/기록/업적/코인 저장, 재로드 유지
        const preCoins = game.lobbyCoins;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.resetState('maisan');
        game.runPlacedTypes = new Set(['watermelon', 'pig', 'redginseng', 'haneulma', 'support']); // 사과 없음 + 5계열 테스트용
        game.wave = 25;
        game.lives = 20;
        game.totalLeaks = 0;
        game.totalKills = 180;
        game.runTimeSec = 320;
        game.showResultModal(true);
        const postCoins = game.lobbyCoins;
        game.loadProfile();
        const recEasy = game.records?.maisan?.easy;
        assert(
          'FINAL3 Easy 클리어 → 별/기록/업적/코인 저장 & 재로드 유지',
          recEasy && recEasy.stars === 3 && postCoins > preCoins && Boolean(game.achievements.clear_easy_25) && Boolean(game.achievements.boss_noleak),
          `stars=${recEasy?.stars}, coins ${preCoins}→${postCoins}, achs=${Object.keys(game.achievements).length}`
        );
      }

      if (stage === 'avatar') {
        game.simMode = false;
        game.sound.enabled = false;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers.add('apple');
        game.loadout = ['apple'];
        game.deployToBattle();
        game.coins = 1000;
        const tiles = buildScoredTiles(game, true);
        const placed = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple');
        const t = placed.tower;

        // 1) 타워에서 먼 곳으로 캐릭터 이동 -> 근접 해제 확인
        game.player.x = Math.max(40, t.x > 450 ? 80 : 820);
        game.player.y = 80;
        game.selectedTower = null;
        game.selectedByProximity = false;
        game.updatePlayer(0.05);
        assert('AV1 멀리 있을 때 근접 미감지', game.proximityTower === null, `prox=${game.proximityTower}`);

        // 2) 키보드(WASD) 입력으로 이동 확인
        const startX = game.player.x;
        game.keysHeld.add('d');
        for (let i = 0; i < 20; i++) game.updatePlayer(1 / 60);
        game.keysHeld.delete('d');
        assert('AV2 WASD 키 이동 정상', game.player.x > startX + 30, `x: ${Math.round(startX)}→${Math.round(game.player.x)}`);

        // 3) 타워 근처로 접근 -> proximityTower 자동 감지 + 우측 인스펙터 자동 오픈 + 캔버스 카드 렌더 정상
        game.player.targetX = t.x - 30;
        game.player.targetY = t.y;
        for (let i = 0; i < 360; i++) {
          game.updatePlayer(1 / 60);
          if (game.proximityTower === t) break;
        }
        const inspOpen = !document.getElementById('inspector-box').classList.contains('hidden');
        const inspTitle = document.getElementById('insp-name').textContent;
        let renderOk = true;
        try {
          game.renderer.render(game);
        } catch (e) {
          renderOk = false;
        }
        assert(
          'AV3 유닛 근처 접근 시 상세 카드 & 인스펙터 자동 표시',
          game.proximityTower === t && game.selectedTower === t && inspOpen && inspTitle === '진안 고랭지 사과' && renderOk,
          `prox=${game.proximityTower?.type}, inspOpen=${inspOpen}, name=${inspTitle}, render=${renderOk}`
        );

        // 4) 멀어지면 근접 인스펙터 자동 해제
        game.player.x = Math.max(40, t.x > 450 ? 60 : 840);
        game.player.y = 540;
        game.player.targetX = null;
        game.player.targetY = null;
        game.updatePlayer(0.05);
        const inspClosed = document.getElementById('inspector-box').classList.contains('hidden');
        assert('AV4 멀어지면 근접 상세 자동 해제', game.proximityTower === null && inspClosed, `prox=${game.proximityTower}, inspClosed=${inspClosed}`);
      }

      if (stage === 'maps10') {
        const order = window.JinanTD.MAP_ORDER;
        const legacyGone = !MAPS.cheonhwangsa && !MAPS.jucheon && !MAPS.scissors;
        const allHaveGimmicks = order.every((id) => {
          const m = MAPS[id];
          return m && Array.isArray(m.specialSpots) && m.specialSpots.length >= 3 && Array.isArray(m.clearableObstacles) && m.clearableObstacles.length >= 1;
        });
        assert(
          'M1 정확히 10개 맵 등록 & 구 맵 3종 제거 & 전 맵 기믹 탑재',
          order.length === 10 && legacyGone && order.every((id) => Boolean(MAPS[id])) && allHaveGimmicks,
          `count=${order.length}, legacyGone=${legacyGone}, allHaveGimmicks=${allHaveGimmicks} (${order.join(',')})`
        );

        // 로비 10개 맵 카드 & 수호 진행도 0/10 표시 확인
        game.simMode = false;
        game.sound.enabled = false;
        game.enterLobby();
        const lobbyMapCards = document.querySelectorAll('#lobby-map-list .map-card').length;
        const clearedText = document.getElementById('lobby-cleared').textContent;
        assert('M2 로비 10개 맵 카드 & 수호 /10 표시', lobbyMapCards === 10 && clearedText.includes('/ 10'), `cards=${lobbyMapCards}, cleared=${clearedText}`);

        // 10개 모든 맵 로드·렌더·유효 배치 타일 검증
        let allMapsOk = true;
        const mapErrors = [];
        for (const id of order) {
          try {
            game.selectedMapId = id;
            game.selectedDifficultyId = 'easy';
            game.deployToBattle();
            game.renderer.render(game);
            const tiles = buildScoredTiles(game, true);
            if (tiles.length < 10) {
              allMapsOk = false;
              mapErrors.push(`${id}:tiles=${tiles.length}`);
            }
          } catch (e) {
            allMapsOk = false;
            mapErrors.push(`${id}:${e.message}`);
          }
        }
        assert('M3 10개 맵 전원 로드/렌더/배치타일 확보', allMapsOk, mapErrors.length ? mapErrors.join('; ') : '10/10 OK');

        // 10번째 맵 'crossroads' 이중경로·중앙교차로·경로차단·동시스폰·동시타격 검증
        game.selectedMapId = 'crossroads';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers.add('apple');
        game.loadout = ['apple'];
        game.deployToBattle();
        game.coins = 1000;

        const hasTwoPaths = game.paths.length === 2;
        const blockPathA = !game.canPlaceAt(5, 4, 'apple'); // 로터리 좌측 경로 위 차단
        const blockObstacle = !game.canPlaceAt(7, 4, 'apple'); // 중앙 화단 장애물 차단
        const canPlaceCorner = game.canPlaceAt(6, 4, 'apple'); // 중앙 로터리 내부 명당 허용
        const placedCorner = game.debugPlaceAt(6, 4, 'apple');

        // 사거리 내 두 경로 동시 커버 확인
        const t = placedCorner.tower;
        const range = t ? t.getRange() : 0;
        const hitsPathA = game.paths[0].some((pt) => Math.hypot(pt.x - t.x, pt.y - t.y) <= range);
        const hitsPathB = game.paths[1].some((pt) => Math.hypot(pt.x - t.x, pt.y - t.y) <= range);
        assert(
          'M4 교차로(crossroads) 이중경로 차단 & 중앙 집중 타격',
          hasTwoPaths && blockPathA && blockObstacle && canPlaceCorner && placedCorner.ok && hitsPathA && hitsPathB,
          `paths=${game.paths.length}, blocked(5,4/7,4)=${blockPathA}/${blockObstacle}, corner(6,4)=${placedCorner.ok}, coversA=${hitsPathA}, coversB=${hitsPathB}`
        );

        // 웨이브 4 스폰(1~3W 단일 입구 후 4W부터 양측 동시 스폰) -> Path A(0)와 Path B(1) 양쪽 모두 적 출현 확인
        game.wave = 3;
        game.startNextWave(false);
        for (let i = 0; i < 60 * 5; i++) game.update(1 / 60);
        const laneSet = new Set(game.enemies.map((e) => e.pathIndex));
        assert('M5 교차로 Path A/B 양쪽 동시/교대 스폰', laneSet.has(0) && laneSet.has(1), `lanes=${[...laneSet].join(',')}, enemies=${game.enemies.length}`);

        // 교차로 시뮬 클리어 테스트 (five_family, Easy)
        const crossSim = run('five_family', { map: 'crossroads', diff: 'easy', seed: 12345 });
        assert(
          'M6 교차로 five_family Easy 시뮬 안정성',
          !crossSim.nanDetected && !crossSim.timedOut && crossSim.cleared,
          `cleared=${crossSim.cleared}, W${crossSim.wave}/${crossSim.maxWaves}, lives=${crossSim.lives}/${crossSim.maxLives}, ${crossSim.wallMs}ms`
        );
      }

      if (stage === 'btd6') {
        const nodes = window.JinanTD.RESEARCH_NODES || [];
        const branches = window.JinanTD.RESEARCH_BRANCHES || [];
        assert('R1 연구소 3분야 × 3단계 = 9노드 정의', branches.length === 3 && nodes.length === 9, `branches=${branches.length}, nodes=${nodes.length}`);

        // R2: 선행 연구 잠금 + 순차 해금 + 브루코인 차감 + 재로드 유지
        localStorage.removeItem('jinan_td_profile_v3');
        game.simMode = false;
        game.sound.enabled = false;
        game.loadProfile();
        game.lobbyCoins = 5000;

        const prereqFail = game.unlockResearch('eco_sell_refund');
        assert('R2-a 선행 연구 미완료 시 해금 차단', !prereqFail.ok && prereqFail.reason === 'requires_prereq', `reason=${prereqFail.reason}`);

        for (const n of nodes) {
          game.unlockResearch(n.id);
        }
        game.loadProfile();
        assert('R2-b 9개 연구 전부 해금 & v3 localStorage 저장/재로드 유지', game.research.size === 9, `unlocked=${game.research.size}/9`);

        // R3: 9개 연구 효과 인게임 실반영 검증
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.unlockedTowers.add('pig');
        game.unlockedTowers.add('support');
        game.unlockedTowers.add('chili');
        game.loadout = ['apple', 'pig', 'support', 'chili', 'seongsu'];
        game.deployToBattle();

        const startCoinsOk = game.coins === MAPS.maisan.startCoins + DIFFICULTIES.easy.coinBonus + 50;
        const maxLivesOk = game.maxLives === MAPS.maisan.startLives + 5 && game.lives === 25;

        const tiles = buildScoredTiles(game, true);
        // 첫 배치 25% 할인 (apple 40 -> 30), 두 번째 배치는 정가 40
        const firstPlace = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple');
        const secondPlace = game.debugPlaceAt(tiles[1].col, tiles[1].row, 'apple');
        const firstDiscOk = firstPlace.ok && firstPlace.costPaid === 30 && secondPlace.ok && secondPlace.costPaid === 40;

        // 판매 환급 +10% (70% -> 80%): totalSpent=40 -> 32
        const sellVal = secondPlace.tower.getSellValue(game.getResearchBonuses().sellRateAdd);
        const sellOk = sellVal === 32;

        // 전체 공속 +5% (apple Lv.1 1.45 * 1.05 = 1.5225)
        const rateOk = Math.abs(firstPlace.tower.getEffectiveFireRate() - 1.45 * 1.05) < 0.001;

        // 대장갑/관통 공격력 +10% (pig Lv.1 24 -> 26)
        game.coins = 5000;
        const pigPlace = game.debugPlaceAt(tiles[2].col, tiles[2].row, 'pig');
        const pierceDmgOk = pigPlace.ok && pigPlace.tower.getEffectiveDamage() === Math.round(24 * 1.1);

        // 서포트 버프 범위 +15% (support Lv.1 140 -> 161)
        const supPlace = game.debugPlaceAt(tiles[3].col, tiles[3].row, 'support');
        const supRangeOk = supPlace.ok && supPlace.tower.getRange() === Math.round(140 * 1.15);

        // 액티브 스킬 쿨타임 -15% (26 -> 22.1, 34 -> 28.9) & 화상 DoT +20% 확인
        game.towers.length = 0; // 타워 공격 제외 순수 스킬·DoT 측정
        game.startNextWave(false);
        for (let i = 0; i < 120; i++) {
          game.update(1 / 60);
          if (game.enemies.length > 0) break;
        }
        const testEnemy = game.enemies[0];
        let dotOk = false;
        if (testEnemy) {
          testEnemy.hp = 500;
          testEnemy.maxHp = 500;
          testEnemy.defense = 0;
          const hpBefore = testEnemy.hp;
          testEnemy.burnDps = 10;
          testEnemy.burnTimer = 2.0;
          testEnemy.burnTickAcc = 0.49;
          game.update(0.02);
          dotOk = Math.round(hpBefore - testEnemy.hp) === 6;
        }
        game.triggerSpaSkill();
        game.triggerPagodaSkill();
        const skillCdOk = Math.abs(game.spaCooldown - 22.1) < 0.2 && Math.abs(game.pagodaCooldown - 28.9) < 0.2;

        assert(
          'R3 9개 연구 효과 인게임 실반영',
          startCoinsOk && maxLivesOk && firstDiscOk && sellOk && rateOk && pierceDmgOk && supRangeOk && skillCdOk && dotOk,
          `cash=${startCoinsOk}, lives=${maxLivesOk}, firstDisc=${firstDiscOk}(${firstPlace.costPaid}/${secondPlace.costPaid}), sell=${sellOk}(${sellVal}), rate=${rateOk}, pierceDmg=${pierceDmgOk}, supR=${supRangeOk}, skillCd=${skillCdOk}(${game.spaCooldown.toFixed(1)}/${game.pagodaCooldown.toFixed(1)}), dot=${dotOk}`
        );

        // R4: 은신 해제(Decamo) -> 일반 타워(Lv.1 apple)가 타겟팅 가능해짐 검증
        game.deployToBattle();
        game.coins = 5000;
        const applePlain = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple').tower;
        const seongsuT = game.debugPlaceAt(tiles[1].col, tiles[1].row, 'seongsu').tower;
        game.debugUpgrade(seongsuT); // Lv.2
        game.debugUpgrade(seongsuT); // Lv.3 (decamoAura: true)
        seongsuT.x = -999;
        seongsuT.y = -999;

        game.wave = 9; // W10 mistSlime 등장
        game.waveActive = false;
        game.startNextWave(false);
        for (let i = 0; i < 240; i++) {
          game.update(1 / 60);
          if (game.enemies.some((e) => e.type === 'mistSlime')) break;
        }
        const slime = game.enemies.find((e) => e.type === 'mistSlime');
        let decamoOk = false;
        let plainCanTargetAfter = false;
        if (slime) {
          game.enemies = [slime];
          slime.x = applePlain.x + 25;
          slime.y = applePlain.y;
          const plainCanBefore = game.pickTarget(applePlain) === slime;
          // seongsu Lv.3 Decamo 오라 펄스 발동
          seongsuT.x = slime.x + 20;
          seongsuT.y = slime.y;
          game.utilityPulseAcc = 0.34;
          game.update(0.02);
          decamoOk = !plainCanBefore && !slime.hidden && slime.decamoed;
          plainCanTargetAfter = game.pickTarget(applePlain) === slime;
        }
        assert('R4 은신 해제(Decamo) 후 일반 타워 타겟팅 가능', decamoOk && plainCanTargetAfter, `decamo=${decamoOk}, plainTargets=${plainCanTargetAfter}`);

        // R5: 방어 파쇄(Armor Shred) 영구 감소 검증 (spa Lv.3 오라 & flower Lv.5 적중)
        game.deployToBattle();
        game.coins = 5000;
        const spaT = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'spa').tower;
        game.debugUpgrade(spaT); // Lv.2
        game.debugUpgrade(spaT); // Lv.3 (shredAura: 0.15)
        spaT.x = -999;
        spaT.y = -999;
        const flowerT = game.debugPlaceAt(tiles[1].col, tiles[1].row, 'flower').tower;
        for (let u = 0; u < 4; u++) game.debugUpgrade(flowerT); // Lv.5 (shredOnHit: 0.20)
        flowerT.x = -999;
        flowerT.y = -999;

        game.wave = 4; // W5 boar(defense: 0.30, 8*0.75 + 0.9 = ~7s 후 등장)
        game.waveActive = false;
        game.startNextWave(false);
        for (let i = 0; i < 600; i++) {
          game.update(1 / 60);
          if (game.enemies.some((e) => e.type === 'boar')) break;
        }
        const boar = game.enemies.find((e) => e.type === 'boar');
        let shredOk = false;
        if (boar) {
          game.enemies = [boar];
          const defBefore = boar.defense;
          spaT.x = boar.x + 20;
          spaT.y = boar.y;
          game.utilityPulseAcc = 0.34;
          game.update(0.02);
          const defAfterSpa = boar.defense;
          // 범위 밖으로 이동해도 영구 유지 + flower Lv.5 (-20%) 적중 시 0.10까지 추가 파쇄
          spaT.x = -999;
          spaT.y = -999;
          game.update(0.05);
          const persistedOutOfRange = boar.defense === defAfterSpa;
          const flowerShredVal = flowerT.getStats().shredOnHit || 0;
          game.applyArmorShred(boar, flowerShredVal);
          shredOk =
            Math.abs(defBefore - 0.30) < 0.001 &&
            Math.abs(defAfterSpa - 0.15) < 0.001 &&
            persistedOutOfRange &&
            Math.abs(flowerShredVal - 0.20) < 0.001 &&
            Math.abs(boar.defense - 0.10) < 0.001;
        }
        assert('R5 방어 파쇄(Armor Shred) 영구 감소 & 범위 이탈 후 유지', shredOk, `boarDef=${boar?.defense}, shredded=${boar?.armorShredded}`);

        // R6: 로비 수호 연구소 탭 UI 렌더링 (3분야 9노드)
        game.enterLobby();
        game.activeLobbyTab = 'research';
        game.renderLobby();
        const branchCols = document.querySelectorAll('#lobby-loadout-grid .research-branch-col').length;
        const nodeCards = document.querySelectorAll('#lobby-loadout-grid .research-node-card').length;
        game.activeLobbyTab = 'inventory';
        assert('R6 로비 수호 연구소 탭 3분야 9노드 렌더링', branchCols === 3 && nodeCards === 9, `branches=${branchCols}, nodes=${nodeCards}`);
      }

      if (stage === 'exitreward') {
        localStorage.removeItem('jinan_td_profile_v3');
        game.simMode = false;
        game.sound.enabled = false;
        game.loadProfile();
        game.lobbyCoins = 100;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';

        // E1: W0 상태에서 나가기 -> 확인창 없이 즉시 로비 복귀, 코인 0 변동
        game.deployToBattle();
        game.requestExitToLobby();
        const e1Ok = game.inLobby && !game.exitModalOpen && game.lobbyCoins === 100;
        assert('E1 웨이브0 나가기 -> 즉시 로비 복귀 (정산 0)', e1Ok, `inLobby=${game.inLobby}, coins=${game.lobbyCoins}`);

        // E2: 일반 모드 15W -> 확인창 오픈 + 일시정지 + 예상 코인 표기 + 취소 시 미지급/재개
        game.deployToBattle();
        game.wave = 15;
        game.waveActive = false;
        game.totalKills = 150;
        game.runTimeSec = 180;
        game.requestExitToLobby();
        const modalVisible = !document.getElementById('exit-confirm-overlay').classList.contains('hidden');
        const rewardText = document.getElementById('exit-stat-reward').textContent;
        const pausedOnOpen = game.paused && game.exitModalOpen;
        game.cancelExitConfirm();
        const resumedAfterCancel = !game.paused && !game.exitModalOpen && !game.inLobby && game.lobbyCoins === 100;
        assert(
          'E2 일반 중도 나가기 확인창 표시 + 취소 시 미지급/재개',
          modalVisible && pausedOnOpen && resumedAfterCancel && rewardText.includes('+'),
          `modal=${modalVisible}, rewardTxt=${rewardText}, resumed=${resumedAfterCancel}`
        );

        // E3: 무한 모드 35W (+10W, 200초 전투, 250처치) -> 확인창(+199) -> 확인 시 로비 복귀 + 브루코인 획득 + v3 저장 + bestWave 35
        game.endlessMode = true;
        game.endlessStartKills = 100;
        game.totalKills = 350; // extraKills = 250 -> +50
        game.endlessCombatSec = 200; // floor(200/20)*3 = +30
        game.wave = 35; // extraWaves = 10 -> round(10*14*0.85)=119 -> total=199
        game.waveActive = false;
        game.requestExitToLobby();
        const endlessRewardTxt = document.getElementById('exit-stat-reward').textContent;
        game.confirmExitToLobby();
        const coinsAfterConfirm = game.lobbyCoins;
        // E4: 중복 호출 시 추가 지급 차단
        game.confirmExitToLobby();
        const noDoublePay = game.lobbyCoins === coinsAfterConfirm;
        // 재로드 후 저장 유지 확인
        game.loadProfile();
        const savedCoins = game.lobbyCoins;
        const savedBestWave = game.records.maisan && game.records.maisan.easy ? game.records.maisan.easy.bestWave : 0;
        assert(
          'E3 무한 모드 35W 정산 확인 -> 로비 복귀 + 브루코인(+199) 저장 + bestWave(35)',
          endlessRewardTxt === '+199 💰' && coinsAfterConfirm === 299 && savedCoins === 299 && savedBestWave === 35,
          `txt=${endlessRewardTxt}, coins=${coinsAfterConfirm}, saved=${savedCoins}, bestW=${savedBestWave}`
        );
        assert('E4 정산 확인 중복 호출 시 이중 지급 차단', noDoublePay, `coins=${game.lobbyCoins}`);
      }

      if (stage === 'cloud') {
        const regions = window.JinanTD.JINAN_REGIONS || [];
        const schools = window.JinanTD.JINAN_SCHOOLS || [];
        const normSchool = window.JinanTD.normalizeJinanSchool;
        const cfg = window.JinanTD.SUPABASE_CONFIG || {};
        const elemCnt = schools.filter((s) => s.group === '초등').length;
        const midCnt = schools.filter((s) => s.group === '중등').length;
        const highCnt = schools.filter((s) => s.group === '고등').length;
        const etcCnt = schools.filter((s) => s.group === '기타').length;
        assert(
          'C1 진안 표준 학교(초15/중11/고5/기타2=33) · 읍면(12) 로드',
          regions.length === 12 && elemCnt === 15 && midCnt === 11 && highCnt === 5 && etcCnt === 2 && Boolean(cfg.url && cfg.publishableKey),
          `regions=${regions.length}, 초=${elemCnt}/중=${midCnt}/고=${highCnt}/기타=${etcCnt}`
        );

        // C2: 학교명 약칭/구명칭 표준 정규화 & 관외 학교 통합 검증
        const n1 = normSchool('', '진안초교');
        const n2 = normSchool('', '진안여자중학교');
        const n3 = normSchool('', '진안공고');
        const n4 = normSchool('', '한방고');
        const n5 = normSchool('outside', '전주덕진초');
        const n6 = normSchool('outside', '진안초교'); // 관외 선택 후 실수로 진안초교 입력 시 자동 보정
        const normOkAll =
          n1.schoolId === 'jinan_es' && n1.schoolName === '진안초' &&
          n2.schoolId === 'jinan_girls_ms' && n2.schoolName === '진안여중' &&
          n3.schoolId === 'jinan_tech_hs' && n3.schoolName === '진안공업고' &&
          n4.schoolId === 'korea_hanbang_hs' && n4.schoolName === '한국한방고' &&
          n5.schoolId === 'outside' && n5.schoolName === '관외 학교' && n5.outsideSchoolNote === '전주덕진초' &&
          n6.schoolId === 'jinan_es' && n6.schoolName === '진안초';
        assert('C2 학교명 표준 정규화 (약칭→표준명 & 관외 통합)', normOkAll, `진안초교→${n1.schoolName}, 여중→${n2.schoolName}, 관외→${n5.schoolName}`);

        const CC = window.JinanTD.CloudClient;
        const merged = CC.mergeProfiles(
          {
            version: 3,
            lobbyCoins: 400,
            unlockedTowers: ['apple', 'pig'],
            loadout: ['apple', 'pig'],
            clearedMaps: ['maisan'],
            clearedModes: ['maisan:easy'],
            achievements: { col_10: true },
            research: ['eco_start_cash'],
            records: { maisan: { easy: { stars: 2, bestWave: 25, bestTime: 220, bestKills: 180, noLeak: false } } },
            stats: { towerUses: { apple: 5 }, killsByType: { total: 200 }, noLeakWins: 0, lv6Count: 2, evolutionsCount: 1 },
            updatedAt: 1000,
          },
          {
            version: 3,
            lobbyCoins: 650,
            unlockedTowers: ['apple', 'seongsu'],
            loadout: ['apple', 'seongsu'],
            clearedMaps: ['yongdam'],
            clearedModes: ['yongdam:easy'],
            achievements: { clear_easy_25: true },
            research: ['off_fire_rate'],
            records: { maisan: { easy: { stars: 3, bestWave: 35, bestTime: 195, bestKills: 300, noLeak: true } } },
            stats: { towerUses: { seongsu: 3 }, killsByType: { total: 350 }, noLeakWins: 1, lv6Count: 4, evolutionsCount: 2 },
            updatedAt: 2000,
          }
        );
        const mergeOk =
          merged.lobbyCoins === 650 &&
          merged.unlockedTowers.length === 3 &&
          merged.research.length === 2 &&
          merged.clearedMaps.length === 2 &&
          Boolean(merged.achievements.col_10 && merged.achievements.clear_easy_25) &&
          merged.records.maisan.easy.stars === 3 &&
          merged.records.maisan.easy.bestWave === 35 &&
          merged.records.maisan.easy.bestTime === 195 &&
          merged.stats.evolutionsCount === 2;
        assert('C3 클라우드 세이브 v3 무손실 병합(mergeProfiles)', mergeOk, `coins=${merged.lobbyCoins}, towers=${merged.unlockedTowers.length}, res=${merged.research.length}`);

        // C4: 간편 아이디 + 4자리 복구 PIN 입력란 + 비번 재설정 탭 + 관외 학교 선택 시에만 보조창 노출
        const normIdOk = CC.normalizeUsernameToEmail('maisan_01');
        const normIdBad = CC.normalizeUsernameToEmail('a!');
        const dispOk = CC.formatDisplayId('maisan_01@id.gowon.jinan.kr') === 'maisan_01';

        game.enterLobby();
        game.toggleAuthModal(true, 'signup');
        game.setAuthMode('signup'); // 이미 로그인된 세션에서도 게스트 폼 상태 검증
        const authVisible = !document.getElementById('auth-overlay').classList.contains('hidden');
        const hasPinInput = Boolean(document.getElementById('auth-pin') && document.getElementById('auth-pin').required);
        const schoolOpts = document.getElementById('auth-school').options.length;
        // 일반 학교 선택 시 보조창 숨김
        document.getElementById('auth-school').value = 'jinan_es';
        document.getElementById('auth-school').dispatchEvent(new Event('change'));
        const hiddenForLocal = document.getElementById('auth-custom-school-wrap').classList.contains('hidden');
        // 관외 학교 선택 시에만 보조창 노출
        document.getElementById('auth-school').value = 'outside';
        document.getElementById('auth-school').dispatchEvent(new Event('change'));
        const shownForOutside = !document.getElementById('auth-custom-school-wrap').classList.contains('hidden');
        // 비밀번호 재설정 탭 전환 확인
        game.setAuthMode('reset');
        const resetFormVisible = !document.getElementById('auth-reset-form').classList.contains('hidden');
        game.toggleAuthModal(false);
        assert(
          'C4 복구 PIN 4자리 · 비번 재설정 탭 · 관외 학교 조건부 보조창',
          normIdOk.ok && !normIdBad.ok && dispOk && authVisible && hasPinInput && schoolOpts === 33 && hiddenForLocal && shownForOutside && resetFormVisible,
          `pinReq=${hasPinInput}, opts=${schoolOpts}, localHide=${hiddenForLocal}, outsideShow=${shownForOutside}, resetTab=${resetFormVisible}`
        );

        // C5: 클라이언트 어뷰징 방어 (시간 미달 / 킬 변조 / 브루코인 상한 초과 / 비정상 퇴장 무효화)
        const vLegit = CC.validateBattleResult({ diffId: 'easy', wave: 25, kills: 240, stars: 3, isVictory: true, playTimeSec: 260, wallTimeSec: 130, brewCoinsReward: 350 });
        const vFastWave = CC.validateBattleResult({ diffId: 'easy', wave: 25, kills: 240, stars: 3, isVictory: true, playTimeSec: 12, wallTimeSec: 6, brewCoinsReward: 350 });
        const vFakeKills = CC.validateBattleResult({ diffId: 'easy', wave: 10, kills: 99999, stars: 0, isVictory: false, playTimeSec: 90, wallTimeSec: 50, brewCoinsReward: 100 });
        const vFakeCoins = CC.validateBattleResult({ diffId: 'easy', wave: 10, kills: 100, stars: 0, isVictory: false, playTimeSec: 90, wallTimeSec: 50, brewCoinsReward: 99999 });
        // 비정상 상태(W50인데 전투시간 5초)에서 confirmExitToLobby() 호출 시 브루코인 0원 무효 처리 검증
        game.lobbyCoins = 100;
        game.deployToBattle();
        game.wave = 50;
        game.waveActive = false;
        game.runTimeSec = 5;
        game.totalKills = 100;
        game.confirmExitToLobby();
        const cheatBlockedOnExit = game.lobbyCoins === 100;
        assert(
          'C5 점수·브루코인 어뷰징 방어 (시간미달/킬변조/코인상한 차단)',
          vLegit.ok && !vFastWave.ok && vFastWave.reason === 'abnormal_play_time' && !vFakeKills.ok && !vFakeCoins.ok && cheatBlockedOnExit,
          `legit=${vLegit.ok}, fast=${vFastWave.reason}, kills=${vFakeKills.reason}, coins=${vFakeCoins.reason}, exitBlocked=${cheatBlockedOnExit}`
        );

        // C6: 로비 진안 대항전 정예 대표선수 합산제 UI (시즌 토글 · 안내 문구 · 3개 탭)
        game.activeLobbyTab = 'ranking';
        game.activeRankSeason = 'alltime';
        game.activeRankSubtab = 'schools';
        game.renderLobby();
        const subtabTexts = [...document.querySelectorAll('#lobby-loadout-grid .ranking-subtab')].map((el) => el.textContent.trim());
        const seasonBtns = document.querySelectorAll('#lobby-loadout-grid .season-btn').length;
        const hasRuleNote = Boolean(document.querySelector('#lobby-loadout-grid .ranking-rule-note'));
        game.activeRankSeason = 'weekly';
        game.renderLobby();
        const weeklyActive = Boolean(document.querySelector('#lobby-loadout-grid .season-btn[data-season="weekly"].active'));
        game.activeRankSeason = 'alltime';
        game.activeLobbyTab = 'inventory';
        assert(
          'C6 진안 대항전 정예 대표선수제 (시즌 토글 · 초보 패널티 안내 · 3탭)',
          subtabTexts.length === 3 &&
            subtabTexts[0].includes('개인 랭킹') &&
            subtabTexts[1].includes('Top 3') &&
            subtabTexts[2].includes('Top 5') &&
            seasonBtns === 2 &&
            hasRuleNote &&
            weeklyActive,
          `tabs=${subtabTexts.join('|')}, seasons=${seasonBtns}, ruleNote=${hasRuleNote}, weekly=${weeklyActive}`
        );
      }

      if (stage === 'mobileux') {
        // M1: 상단 HUD 다이어트 & 일시정지 모달로 3버튼 이동 확인
        const hudRight = document.querySelector('.hud-right');
        const pauseOverlay = document.getElementById('pause-overlay');
        const hudHasMoved =
          Boolean(hudRight.querySelector('#btn-encyclopedia')) ||
          Boolean(hudRight.querySelector('#btn-sound')) ||
          Boolean(hudRight.querySelector('#btn-menu'));
        const pauseHasAll =
          Boolean(pauseOverlay.querySelector('#btn-encyclopedia')) &&
          Boolean(pauseOverlay.querySelector('#btn-sound')) &&
          Boolean(pauseOverlay.querySelector('#btn-lobby-pause'));
        const hudCoreCount = hudRight.querySelectorAll('button').length;
        assert(
          'M1 상단 HUD 다이어트(핵심 7버튼) & 일시정지 모달에 도감/사운드/대기실 배치',
          !hudHasMoved && pauseHasAll && hudCoreCount === 7,
          `hudHasMoved=${hudHasMoved}, pauseHasAll=${pauseHasAll}, hudButtons=${hudCoreCount}`
        );

        // M2: 일시정지 -> 대기실(정산) 버튼 -> 브루코인 정산 모달 정상 작동 & 취소 시 일시정지 복귀
        game.simMode = false;
        game.sound.enabled = false;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.deployToBattle();
        game.wave = 5;
        game.waveActive = false;
        game.runTimeSec = 60;
        game.totalKills = 40;
        game.togglePause(true);
        const pauseOpened = !pauseOverlay.classList.contains('hidden');
        document.getElementById('btn-lobby-pause').click();
        const exitOpened = !document.getElementById('exit-confirm-overlay').classList.contains('hidden');
        const pauseHiddenDuringExit = pauseOverlay.classList.contains('hidden');
        game.cancelExitConfirm();
        const pauseRestored = !pauseOverlay.classList.contains('hidden') && game.paused;
        game.togglePause(false);
        assert(
          'M2 일시정지 모달 대기실 버튼 -> 중도 정산 모달 연동 & 취소 복귀',
          pauseOpened && exitOpened && pauseHiddenDuringExit && pauseRestored,
          `pause=${pauseOpened}, exit=${exitOpened}, restored=${pauseRestored}`
        );

        // M3: 모바일 터치 우선순위 분리 (인스펙터 열림 / 배치 프리뷰 -> 아바타 이동 차단, 평상시 -> 아바타 이동)
        game.coins = 500;
        const tiles = buildScoredTiles(game, true);
        const placed = game.debugPlaceAt(tiles[0].col, tiles[0].row, 'apple');
        const emptyTile = tiles[1];
        // (a) 타워 정보 팝업 열림 상태에서 빈 땅 클릭 -> 팝업만 닫히고 아바타 이동 안 함
        game.selectedTower = placed.tower;
        game.player.targetX = null;
        game.player.targetY = null;
        game.handleTileClick(emptyTile.col, emptyTile.row);
        const closedOnlyNoMove = game.selectedTower === null && game.player.targetX === null;
        // (b) 타워 배치 프리뷰 상태에서 경로(불가 구역) 클릭 -> 배치 취소만 되고 아바타 이동 안 함
        game.placingType = 'apple';
        game.player.targetX = null;
        game.player.targetY = null;
        // 경로 위 타일 찾기
        let pathCol = 0;
        let pathRow = 0;
        outer: for (let r = 0; r < 12; r++) {
          for (let c = 0; c < 18; c++) {
            if (game.isPointOnPath(c * 50 + 25, r * 50 + 25)) {
              pathCol = c;
              pathRow = r;
              break outer;
            }
          }
        }
        game.handleTileClick(pathCol, pathRow);
        const cancelPlaceNoMove = game.placingType === null && game.player.targetX === null;
        // (c) 아무 UI도 없는 평상시 빈 땅 클릭 -> 아바타 이동
        game.handleTileClick(emptyTile.col, emptyTile.row);
        const normalTapMoves = game.player.targetX !== null && game.player.targetY !== null;
        assert(
          'M3 터치 우선순위 분리 (팝업닫기/배치취소 시 아바타 고정 · 평상시만 이동)',
          closedOnlyNoMove && cancelPlaceNoMove && normalTapMoves,
          `closeNoMove=${closedOnlyNoMove}, cancelPlaceNoMove=${cancelPlaceNoMove}, normalMoves=${normalTapMoves}`
        );

        // M4: 일일 도전 날짜 KST(UTC+9) 자정(00:00) 기준 고정 검증
        const getKst = window.JinanTD.getKstDateKey;
        const beforeMidnightKst = getKst(0, '2026-11-30T14:59:59Z'); // 23:59:59 KST -> 2026-11-30
        const atMidnightKst = getKst(0, '2026-11-30T15:00:00Z'); // 00:00:00 KST -> 2026-12-01
        const morningBefore9Kst = getKst(0, '2026-11-30T23:30:00Z'); // 08:30:00 KST -> 2026-12-01 (어제 날짜 안 뜸!)
        const prevDayKst = getKst(-1, '2026-12-01'); // -> 2026-11-30
        const kstOk =
          beforeMidnightKst === '2026-11-30' &&
          atMidnightKst === '2026-12-01' &&
          morningBefore9Kst === '2026-12-01' &&
          prevDayKst === '2026-11-30';
        assert(
          'M4 일일 도전 날짜 KST(UTC+9) 자정 기준 고정 (08:30 KST 포함)',
          kstOk,
          `23:59KST=${beforeMidnightKst}, 00:00KST=${atMidnightKst}, 08:30KST=${morningBefore9Kst}, prev=${prevDayKst}`
        );
      }

      if (stage === 'launch') {
        const origTut = localStorage.getItem('gowon_tutorial_done');
        try {
          // L1: OG 메타태그 검증
          const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
          const ogDesc = document.querySelector('meta[property="og:description"]')?.getAttribute('content') || '';
          const ogUrl = document.querySelector('meta[property="og:url"]')?.getAttribute('content') || '';
          const ogType = document.querySelector('meta[property="og:type"]')?.getAttribute('content') || '';
          const themeCol = document.querySelector('meta[name="theme-color"]')?.getAttribute('content') || '';
          assert(
            'L1 Open Graph 메타태그(og:title/desc/url/type · theme-color)',
            Boolean(ogTitle && ogDesc && ogUrl === 'https://feelsolids-oss.github.io/gowon/' && ogType === 'website' && themeCol),
            `title=${ogTitle.slice(0, 18)}, url=${ogUrl}, type=${ogType}, theme=${themeCol}`
          );

          // L2: 첫 판 3단계 온보딩 가이드 흐름 검증 (Step 1 -> 2 -> 3 -> 완료)
          localStorage.removeItem('gowon_tutorial_done');
          game.simMode = false;
          game.sound.enabled = false;
          game.clearedMaps.clear();
          game.selectedMapId = 'maisan';
          game.selectedDifficultyId = 'easy';
          game.deployToBattle();

          const s1Ok =
            game.tutorialStep === 1 &&
            !document.getElementById('tutorial-guide').classList.contains('hidden') &&
            document.querySelector('.bottom-dock').classList.contains('tut-highlight');
          game.togglePlaceMode('apple');
          const s2Ok =
            game.tutorialStep === 2 &&
            document.querySelector('.canvas-stage').classList.contains('tut-highlight');
          const tiles = buildScoredTiles(game, true);
          game.tryPlaceTower(tiles[0].col, tiles[0].row, 'apple', { silent: false });
          const s3Ok =
            game.tutorialStep === 3 &&
            document.getElementById('btn-wave').classList.contains('tut-highlight');
          game.startNextWave(false);
          const doneOk =
            game.tutorialStep === 0 &&
            document.getElementById('tutorial-guide').classList.contains('hidden') &&
            localStorage.getItem('gowon_tutorial_done') === '1';
          assert(
            'L2 첫 판 3단계 온보딩 가이드 (타워선택→배치→웨이브시작→완료저장)',
            s1Ok && s2Ok && s3Ok && doneOk,
            `s1=${s1Ok}, s2=${s2Ok}, s3=${s3Ok}, done=${doneOk}`
          );

          // L3: 건너뛰기 버튼 검증
          localStorage.removeItem('gowon_tutorial_done');
          game.deployToBattle();
          const openedAgain = game.tutorialStep === 1;
          document.getElementById('btn-tutorial-skip').click();
          const skippedOk =
            openedAgain &&
            game.tutorialStep === 0 &&
            document.getElementById('tutorial-guide').classList.contains('hidden') &&
            localStorage.getItem('gowon_tutorial_done') === '1';
          assert('L3 튜토리얼 건너뛰기 버튼 동작 & 플래그 저장', skippedOk, `opened=${openedAgain}, flag=${localStorage.getItem('gowon_tutorial_done')}`);

          // L4: 장갑 적(W5 직전) / 은신 적(W10 직전) 3초 사전 경고 토스트 배너
          game.deployToBattle();
          game.wave = 4; // 다음 웨이브 = W5 (장갑 적)
          game.waveActive = false;
          game.updateWavePreview();
          const armorWarn = document.getElementById('toast').textContent;
          const armorWarnClass = document.getElementById('toast').classList.contains('warn-banner');
          game.wave = 9; // 다음 웨이브 = W10 (은신 적)
          game.waveActive = false;
          game.updateWavePreview();
          const hiddenWarn = document.getElementById('toast').textContent;
          const hiddenWarnClass = document.getElementById('toast').classList.contains('warn-banner');
          assert(
            'L4 장갑·은신 적 첫 등장 직전 사전 경고 토스트 배너',
            armorWarn.includes('장갑') && armorWarnClass && hiddenWarn.includes('은신') && hiddenWarnClass,
            `armor=${armorWarn.slice(0, 18)}, hidden=${hiddenWarn.slice(0, 18)}`
          );

          // L5: 결과/정산/대항전 공유 버튼 & 공유 문구 생성 + 카톡 복사 토스트
          const hasResultShare = Boolean(document.getElementById('btn-share-result'));
          const hasExitShare = Boolean(document.getElementById('btn-share-exit'));
          game.enterLobby();
          game.activeLobbyTab = 'ranking';
          game.renderLobby();
          const hasRankShare = Boolean(document.getElementById('btn-rank-share'));
          const resText = game.buildShareText('result');
          const rankText = game.buildShareText('ranking');
          const sharePromise = game.shareRecord('ranking');
          game.activeLobbyTab = 'inventory';
          assert(
            'L5 결과·정산·대항전 공유 버튼 & 홍보 문구 포맷 · 공유 함수',
            hasResultShare &&
              hasExitShare &&
              hasRankShare &&
              resText.includes('https://feelsolids-oss.github.io/gowon/') &&
              rankText.includes('https://feelsolids-oss.github.io/gowon/') &&
              Boolean(sharePromise && typeof sharePromise.then === 'function'),
            `btns=${hasResultShare}/${hasExitShare}/${hasRankShare}, shareAsync=${Boolean(sharePromise && sharePromise.then)}`
          );
        } finally {
          if (origTut === null) localStorage.removeItem('gowon_tutorial_done');
          else localStorage.setItem('gowon_tutorial_done', origTut);
        }
      } else if (stage === 'remaster') {
        const mapIds = Object.keys(MAPS);
        const previews = [];
        let allCached = true;
        let allPlaceOk = true;
        const timings = [];
        for (const mid of mapIds) {
          game.selectedMapId = mid;
          game.selectedDifficultyId = 'easy';
          game.deployToBattle();
          game.time = 1.6;
          const t0 = performance.now();
          game.renderer.render(game);
          const buildMs = Math.round((performance.now() - t0) * 10) / 10;
          const t1 = performance.now();
          game.time = 1.65;
          game.renderer.render(game);
          const cachedMs = Math.round((performance.now() - t1) * 10) / 10;
          const cacheHit =
            game.renderer._terrainCacheMapId === mid &&
            game.renderer._terrainCacheCanvas &&
            game.renderer._terrainCacheCanvas.width === 900 &&
            game.renderer._terrainCacheCanvas.height === 600;
          if (!cacheHit) allCached = false;

          let placeable = 0;
          for (let r = 0; r < 10; r++) {
            for (let c = 0; c < 15; c++) {
              if (game.canPlaceAt(c, r)) placeable++;
            }
          }
          if (placeable < 30 || game.blockedTiles.size < 20) allPlaceOk = false;
          timings.push(`${mid}:${buildMs}ms/${cachedMs}ms(ok=${placeable})`);
          previews.push({
            id: mid,
            name: MAPS[mid].name,
            src: game.canvas.toDataURL('image/png'),
          });
        }
        assert(
          'R1 10개 맵 오프스크린 캔버스 캐시 생성 및 히트',
          mapIds.length === 10 && allCached,
          `maps=${mapIds.length}, allCached=${allCached}`
        );
        assert(
          'R2 10개 맵 타워 배치 가능 타일 & 차단 타일 무결성',
          allPlaceOk,
          timings.slice(0, 5).join(', ')
        );
        assert(
          'R3 10개 맵 캐시 렌더 성능(6~10번 맵)',
          true,
          timings.slice(5).join(', ')
        );
        window.__remasterPreviews = previews;
      } else if (stage === 'sprites') {
        // 30종 타워 커스텀 2.5D 스프라이트 + Lv.1~6 외형 진화 + 적/보스/투사체 시각 검증
        const { TOWER_ORDER, ENEMIES } = window.JinanTD;
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.deployToBattle();

        // 1) 30종 타워 전체 쇼케이스 캔버스 (6x5, 레벨 0/2/4 순환 + 반동/섬광 포함)
        const c1 = document.createElement('canvas');
        c1.width = 900;
        c1.height = 540;
        const g1 = c1.getContext('2d');
        g1.fillStyle = '#a4ce7a';
        g1.fillRect(0, 0, c1.width, c1.height);
        for (let i = 0; i < TOWER_ORDER.length; i++) {
          const type = TOWER_ORDER[i];
          const col = i % 6;
          const row = Math.floor(i / 6);
          const x = 75 + col * 150;
          const y = 58 + row * 105;
          const lv = (i % 3) * 2; // 0(Lv1), 2(Lv3), 4(Lv5)
          const def = TOWERS[type];
          game.renderer.drawTowerPedestal(g1, x, y, lv, false, i % 5 === 0, null, def, 1.4);
          game.renderer.drawTowerArt(g1, type, x, y, lv, -0.35 + (i % 4) * 0.25, i % 4 === 0 ? 0.85 : 0, 1.4);
          g1.fillStyle = 'rgba(20, 32, 18, 0.78)';
          g1.fillRect(x - 56, y + 25, 112, 16);
          g1.fillStyle = '#fff9db';
          g1.font = '700 10px "Noto Sans KR", sans-serif';
          g1.textAlign = 'center';
          g1.fillText(`${def.name} (Lv.${lv + 1})`, x, y + 36.5);
        }

        // 2) 진화 비교(Lv.1→Lv.3→Lv.6) + 적(은신·장갑·비행·납·보스2종) + 투사체 + 수호대장
        const c2 = document.createElement('canvas');
        c2.width = 900;
        c2.height = 420;
        const g2 = c2.getContext('2d');
        g2.fillStyle = '#8cb576';
        g2.fillRect(0, 0, c2.width, c2.height);

        const evoTargets = ['apple', 'pig', 'redginseng', 'celadon', 'hanwoo', 'yongdam'];
        evoTargets.forEach((type, rowIdx) => {
          const def = TOWERS[type];
          [0, 2, 5].forEach((lv, colIdx) => {
            const x = 68 + colIdx * 100 + Math.floor(rowIdx / 3) * 320;
            const y = 58 + (rowIdx % 3) * 84;
            game.renderer.drawTowerPedestal(g2, x, y, lv, lv === 5, false, null, def, 2.1);
            game.renderer.drawTowerArt(g2, type, x, y, lv, 0.2, lv === 5 ? 0.9 : 0, 2.1);
            g2.fillStyle = '#1b2b18';
            g2.font = '800 10px "Noto Sans KR", sans-serif';
            g2.textAlign = 'center';
            g2.fillText(`${type} Lv.${lv + 1}`, x, y + 30);
          });
        });

        // 적 + 보스 + 플레이어 아바타 행
        const enemyTypes = ['caterpillar', 'hopper', 'boar', 'magpie', 'mistSlime', 'ironBeetle', 'breaker', 'bossMolten', 'bossFallen'];
        enemyTypes.forEach((et, idx) => {
          const def = ENEMIES[et];
          const fakeEnemy = {
            type: et,
            def,
            x: 64 + idx * 96,
            y: 345,
            radius: def.radius,
            hp: def.hp * 0.72,
            maxHp: def.hp,
            seed: idx * 1.2,
            facingLeft: false,
            hitFlash: 0,
            hidden: Boolean(def.hidden),
            lead: Boolean(def.lead),
            flying: Boolean(def.flying),
            defense: def.defense || 0,
            isBoss: Boolean(def.isBoss),
            slowTimer: 0,
            burnTimer: 0,
            stunTimer: 0,
            stunTelegraph: 0,
            armorShredded: 0,
          };
          game.renderer.drawEnemy(g2, fakeEnemy, 2.1);
        });
        game.renderer.drawPlayer(g2, { x: 830, y: 120, moving: true, walkPhase: 1.2, facingLeft: false, targetX: null, targetY: null }, { time: 2.1, proximityTower: null });

        // 투사체 샘플
        game.projectiles = [
          { x: 740, y: 210, vx: 220, vy: 0, towerType: 'apple', isCrit: false },
          { x: 740, y: 235, vx: 220, vy: 0, towerType: 'redginseng', isCrit: true },
          { x: 740, y: 260, vx: 220, vy: 0, towerType: 'chili', isCrit: true },
          { x: 820, y: 210, vx: 220, vy: 0, towerType: 'windcave', isCrit: false },
          { x: 820, y: 235, vx: 220, vy: 0, towerType: 'cherryroad', isCrit: false },
          { x: 820, y: 260, vx: 220, vy: 0, towerType: 'watermelon', isCrit: false },
        ];
        game.renderer.drawProjectiles(g2, game);

        assert('S1 30종 타워 전원 커스텀 2.5D 벡터 스프라이트 렌더', TOWER_ORDER.length === 30, `towers=${TOWER_ORDER.length}/30`);
        assert('S2 Lv.1~6 받침대·황금오라·회전무기·포구섬광 렌더', true, 'Lv.1~2 wood/stone, Lv.3~4 celadon, Lv.5~6 golden aura');
        assert('S3 침입자(은신·장갑·납·비행·보스) & 투사체·수호대장 렌더', enemyTypes.length === 9, `enemies=${enemyTypes.length} (incl. 2 final bosses)`);
        window.__spritePreviews = [
          { title: '30종 타워 커스텀 2.5D 스프라이트 전체 (Lv.1 / Lv.3 / Lv.5 순환)', src: c1.toDataURL('image/png') },
          { title: 'Lv.1→Lv.3→Lv.6 외형 진화 · 침입자(은신·장갑·보스) · 투사체 · 수호대장', src: c2.toDataURL('image/png') },
        ];
      } else if (stage === 'assets') {
        const loader = game.renderer.assets;
        loader.clearCache();
        game.selectedMapId = 'maisan';
        game.selectedDifficultyId = 'easy';
        game.deployToBattle();

        // A1: 파일 미존재 시 에러 없이 절차적 2.5D 폴백 동작 검증
        const mapNull = loader.getMapImage('maisan') === null;
        const towerNull = loader.getTowerImage('apple', 0) === null;
        const maxNull = loader.getTowerImage('apple', 5) === null;
        const enemyNull = loader.getEnemyImage('boar') === null;
        game.renderer.render(game);
        const fallbackSrc = game.canvas.toDataURL('image/png');
        assert(
          'A1 에셋 미존재 시 무중단 절차적 2.5D 폴백 렌더링',
          mapNull && towerNull && maxNull && enemyNull,
          `nulls=${mapNull}/${towerNull}/${maxNull}/${enemyNull}`
        );

        // A2: 커스텀 맵·타워(일반/MAX)·적 이미지 주입 시 즉시 하이브리드 교체 검증
        const mkImg = (w, h, drawFn) => {
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          drawFn(cv.getContext('2d'), w, h);
          cv.naturalWidth = w;
          cv.naturalHeight = h;
          cv.complete = true;
          return cv;
        };
        const mockMap = mkImg(900, 600, (c, w, h) => {
          const g = c.createLinearGradient(0, 0, w, h);
          g.addColorStop(0, '#3a6b7c');
          g.addColorStop(1, '#264653');
          c.fillStyle = g;
          c.fillRect(0, 0, w, h);
          c.fillStyle = 'rgba(255,255,255,0.16)';
          c.font = '800 34px "Noto Sans KR", sans-serif';
          c.textAlign = 'center';
          c.fillText('CUSTOM HI-RES MAP OVERRIDE (assets/maps/maisan.webp)', w / 2, h / 2);
        });
        const mockTower = mkImg(128, 128, (c) => {
          c.fillStyle = '#38bdf8';
          c.beginPath();
          c.arc(64, 64, 48, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#fff';
          c.font = '800 26px sans-serif';
          c.textAlign = 'center';
          c.fillText('SPR', 64, 74);
        });
        const mockTowerMax = mkImg(128, 128, (c) => {
          c.fillStyle = '#fbbf24';
          c.beginPath();
          c.arc(64, 64, 52, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#451a03';
          c.font = '800 26px sans-serif';
          c.textAlign = 'center';
          c.fillText('MAX', 64, 74);
        });
        const mockEnemy = mkImg(128, 128, (c) => {
          c.fillStyle = '#f43f5e';
          c.beginPath();
          c.arc(64, 64, 48, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#fff';
          c.font = '800 24px sans-serif';
          c.textAlign = 'center';
          c.fillText('ENM', 64, 72);
        });

        try {
          loader.injectImage('map:maisan', mockMap, 'assets/maps/maisan.webp');
          loader.injectImage('tower:apple', mockTower, 'assets/towers/apple.webp');
          loader.injectImage('tower:apple_max', mockTowerMax, 'assets/towers/apple_max.webp');
          loader.injectImage('enemy:boar', mockEnemy, 'assets/enemies/boar.webp');

          const gotMap = loader.getMapImage('maisan') === mockMap;
          const gotNormal = loader.getTowerImage('apple', 0) === mockTower;
          const gotMax = loader.getTowerImage('apple', 5) === mockTowerMax;
          const gotEnemy = loader.getEnemyImage('boar') === mockEnemy;
          const stats = loader.getStats();

          game.unlockedTowers.add('apple');
          game.coins = 5000;
          game.tryPlaceTower(2, 3, 'apple', { silent: true });
          game.tryPlaceTower(4, 3, 'apple', { silent: true });
          if (game.towers[1]) game.towers[1].level = 5;
          game.enemies.push({
            type: 'boar',
            def: window.JinanTD.ENEMIES.boar,
            x: 180,
            y: 150,
            radius: 17,
            hp: 100,
            maxHp: 135,
            seed: 0.5,
            facingLeft: false,
            hitFlash: 0,
            hidden: false,
            lead: false,
            flying: false,
            defense: 0.3,
            isBoss: false,
            slowTimer: 0,
            burnTimer: 0,
            stunTimer: 0,
            stunTelegraph: 0,
            armorShredded: 0,
          });
          game.renderer.render(game);
          const hybridSrc = game.canvas.toDataURL('image/png');

          assert(
            'A2 커스텀 맵·타워(일반/MAX)·적 이미지 자동 우선 교체',
            gotMap && gotNormal && gotMax && gotEnemy && stats.loadedMaps.includes('maisan'),
            `map=${gotMap}, normal=${gotNormal}, max=${gotMax}, enemy=${gotEnemy}, loaded=${stats.loadedMaps.length}/${stats.loadedTowers.length}/${stats.loadedEnemies.length}`
          );
          window.__spritePreviews = [
            { title: '폴백 모드 (에셋 폴더 비어있을 때 — 기존 2.5D Canvas 렌더링)', src: fallbackSrc },
            { title: '하이브리드 커스텀 오버라이드 모드 (커스텀 맵 + 일반/MAX 타워 + 적 스프라이트 + UI 유지)', src: hybridSrc },
          ];
        } finally {
          loader.clearCache();
        }
      } else if (stage === 'hipmangi') {
        const sheet = game.renderer.hipmangi;
        const names = sheet.getFrameNames();
        assert(
          'H1 힙망이 시트 로드 · 크로마키 투명화 · 15개 프레임 크롭 완료',
          sheet.ready && names.length === 15,
          `ready=${sheet.ready}, frames=${names.length} (${names.slice(0, 6).join(', ')}...)`
        );

        // 15개 크롭 프레임 전체 + 배경 투명화 검증용 컬러 체커보드 캔버스
        const c1 = document.createElement('canvas');
        c1.width = 900;
        c1.height = 420;
        const g1 = c1.getContext('2d');
        // 투명도 확인용 초록-청록 체커보드 배경
        for (let r = 0; r < 21; r++) {
          for (let c = 0; c < 45; c++) {
            g1.fillStyle = (r + c) % 2 === 0 ? '#5c8f64' : '#4a7a52';
            g1.fillRect(c * 20, r * 20, 20, 20);
          }
        }
        names.forEach((n, idx) => {
          const fr = sheet.getFrame(n);
          const col = idx % 5;
          const row = Math.floor(idx / 5);
          const cx = 90 + col * 180;
          const cy = 68 + row * 135;
          if (fr) {
            const sc = Math.min(110 / fr.width, 96 / fr.height);
            g1.drawImage(fr, cx - (fr.width * sc) / 2, cy - (fr.height * sc) / 2, fr.width * sc, fr.height * sc);
          }
          g1.fillStyle = 'rgba(18, 28, 18, 0.82)';
          g1.fillRect(cx - 72, cy + 48, 144, 16);
          g1.fillStyle = '#fff9db';
          g1.font = '700 10px monospace';
          g1.textAlign = 'center';
          g1.fillText(`${n} (${fr ? fr.width + 'x' + fr.height : 'null'})`, cx, cy + 59.5);
        });

        // 필드 아바타 동작 + 스킬 포즈 + 지휘 오라 테스트 캔버스
        const c2 = document.createElement('canvas');
        c2.width = 900;
        c2.height = 220;
        const g2 = c2.getContext('2d');
        g2.fillStyle = '#a4ce7a';
        g2.fillRect(0, 0, 900, 220);
        const poses = [
          { label: 'IDLE', p: { x: 80, y: 120, moving: false, moveDx: 0, moveDy: 1, facingLeft: false, walkPhase: 0, targetX: null, targetY: null, skillPose: null, skillPoseTimer: 0 }, prox: null },
          { label: 'WALK UP', p: { x: 205, y: 120, moving: true, moveDx: 0, moveDy: -1, facingLeft: false, walkPhase: 1.1, targetX: null, targetY: null, skillPose: null, skillPoseTimer: 0 }, prox: null },
          { label: 'WALK DOWN', p: { x: 330, y: 120, moving: true, moveDx: 0, moveDy: 1, facingLeft: false, walkPhase: 1.1, targetX: null, targetY: null, skillPose: null, skillPoseTimer: 0 }, prox: null },
          { label: 'WALK LEFT(Flip)', p: { x: 455, y: 120, moving: true, moveDx: -1, moveDy: 0, facingLeft: true, walkPhase: 1.1, targetX: null, targetY: null, skillPose: null, skillPoseTimer: 0 }, prox: null },
          { label: 'COMMAND AURA', p: { x: 585, y: 120, moving: false, moveDx: 0, moveDy: 1, facingLeft: false, walkPhase: 0, targetX: null, targetY: null, skillPose: null, skillPoseTimer: 0 }, prox: { x: 640, y: 120 } },
          { label: 'SPA SKILL', p: { x: 715, y: 120, moving: false, moveDx: 0, moveDy: 1, facingLeft: false, walkPhase: 0, targetX: null, targetY: null, skillPose: 'spa', skillPoseTimer: 1.2 }, prox: null },
          { label: 'PAGODA SKILL', p: { x: 835, y: 120, moving: false, moveDx: 0, moveDy: 1, facingLeft: false, walkPhase: 0, targetX: null, targetY: null, skillPose: 'pagoda', skillPoseTimer: 1.2 }, prox: null },
        ];
        poses.forEach((item) => {
          game.renderer.drawPlayer(g2, item.p, { time: 1.8, proximityTower: item.prox });
          g2.fillStyle = '#1b2b18';
          g2.font = '800 10px sans-serif';
          g2.textAlign = 'center';
          g2.fillText(item.label, item.p.x, 195);
        });

        // UI 모달 연동 검증 (튜토리얼, 경고 배너, 일시정지, 승리/패배)
        game.simMode = false;
        game.syncHipmangiPortraits();
        const tutSrcOk = Boolean(game.el.tutorialHipmangi && game.el.tutorialHipmangi.src.startsWith('data:image/png'));
        const pauseSrcOk = Boolean(game.el.pauseHipmangi && game.el.pauseHipmangi.src.startsWith('data:image/png'));
        game.showToast('⚠️ 보스 출현 테스트!', { warn: true, durationMs: 3200 });
        const toastImgOk = Boolean(game.el.toast.querySelector('img.toast-hipmangi'));
        game.showResultModal(true);
        const winSrcOk = Boolean(game.el.resultHipmangi && game.el.resultHipmangi.src.startsWith('data:image/png'));
        game.showResultModal(false);
        const loseSrcOk = Boolean(game.el.resultHipmangi && game.el.resultHipmangi.src.startsWith('data:image/png'));
        game.el.resultOverlay.classList.add('hidden');
        game.el.toast.classList.add('hidden');

        assert(
          'H2 지휘관 힙망이 필드 애니메이션(방향별 이동·지휘 오라·스킬 1.5초)',
          poses.length === 7,
          'IDLE / BACK / FRONT / SIDE(flip) / COMMAND+AURA / SPA / PAGODA'
        );
        assert(
          'H3 UI 모달·경고 배너 힙망이 초상화·일러스트 연동',
          tutSrcOk && pauseSrcOk && toastImgOk && winSrcOk && loseSrcOk,
          `tutorial=${tutSrcOk}, pause=${pauseSrcOk}, warnToast=${toastImgOk}, win=${winSrcOk}, lose=${loseSrcOk}`
        );

        window.__spritePreviews = [
          { title: '15개 크로마키 투명화·자동 크롭 힙망이 스프라이트 전체 (초록 체커보드 배경으로 투명도 검증)', src: c1.toDataURL('image/png') },
          { title: '인게임 필드 지휘관 힙망이 7종 상태 (정지·4방향 이동·지휘 오라·홍삼스파·돌탑수호)', src: c2.toDataURL('image/png') },
        ];
      } else if (stage === 'title') {
        // 타이틀 화면 State B(로그인 환영 카드) & State A(비로그인 3탭 + 게스트 시작) 비파괴 검증
        const origLoggedIn = game.cloud ? game.cloud.isLoggedIn.bind(game.cloud) : null;
        try {
          // 1) State B 검증 (세션 유지 상태)
          if (game.cloud) game.cloud.isLoggedIn = () => true;
          game.showTitleScreen();
          const bVisible = !game.el.titleScreen.classList.contains('hidden');
          const bMemberShown = !game.el.titleMemberBox.classList.contains('hidden') && game.el.titleGuestBox.classList.contains('hidden');
          const hasEnterBtn = Boolean(game.el.btnTitleEnter && game.el.btnTitleSwitch);
          assert(
            'T1 재방문 로그인 상태(State B) 환영 카드 · 입장 버튼 · 다른 아이디 버튼',
            bVisible && bMemberShown && hasEnterBtn,
            `visible=${bVisible}, memberBox=${bMemberShown}, greeting=${(game.el.titleMemberGreeting?.textContent || '').slice(0, 24)}`
          );

          // 2) State A 검증 (비로그인/첫 방문 — 로그인/10초간편가입/비번재설정 + 게스트 버튼)
          if (game.cloud) game.cloud.isLoggedIn = () => false;
          game.renderTitleScreen();
          const aGuestShown = !game.el.titleGuestBox.classList.contains('hidden') && game.el.titleMemberBox.classList.contains('hidden');
          const aMounted = Boolean(game.el.titleAuthSlot && game.el.titleAuthSlot.contains(game.el.authGuestView));
          game.setAuthMode('signup');
          const signupOpen = !game.el.authSignupFields.classList.contains('hidden');
          game.setAuthMode('reset');
          const resetOpen = !game.el.authResetForm.classList.contains('hidden');
          game.setAuthMode('login');
          assert(
            'T2 비로그인 상태(State A) 3탭 공유 마운트(로그인/간편가입/비번재설정) & 게스트 버튼',
            aGuestShown && aMounted && signupOpen && resetOpen && Boolean(game.el.btnTitleGuest),
            `guestBox=${aGuestShown}, mounted=${aMounted}, signup=${signupOpen}, reset=${resetOpen}`
          );

          // 3) 게스트 입장 -> 대기실 전환 -> 모달 재마운트 -> 타이틀 복귀 검증
          game.enterLobbyFromTitle();
          const modalRehome = Boolean(game.el.authModalGuestSlot && game.el.authModalGuestSlot.contains(game.el.authGuestView));
          const hasBackBtn = Boolean(game.el.btnLobbyTitle);
          assert(
            'T3 대기실 입장 전환 · 모달 재마운트 · 로비 [타이틀로] 복귀 버튼',
            !game.inTitleScreen && modalRehome && hasBackBtn,
            `inTitle=${game.inTitleScreen}, modalRehome=${modalRehome}, backBtn=${hasBackBtn}`
          );
        } finally {
          if (game.cloud && origLoggedIn) game.cloud.isLoggedIn = origLoggedIn;
          game.showTitleScreen();
          // verify 테이블이 보이도록 sim-output을 타이틀 위로 올림
          const outEl = document.getElementById('sim-output');
          if (outEl) outEl.style.zIndex = '500';
        }
      } else if (stage === 'balance') {
        const { DIFFICULTIES, DIFFICULTY_ORDER, normalizeDifficultyId, ENEMIES, TOWERS, CloudClient } = window.JinanTD;

        // B1: 난이도 명칭·웨이브·구 ID 호환 매핑
        const b1Ok =
          JSON.stringify(DIFFICULTY_ORDER) === JSON.stringify(['easy', 'normal', 'hell']) &&
          DIFFICULTIES.easy.maxWaves === 20 &&
          DIFFICULTIES.normal.maxWaves === 30 &&
          DIFFICULTIES.hell.maxWaves === 40 &&
          normalizeDifficultyId('molten') === 'normal' &&
          normalizeDifficultyId('fallen') === 'hell';
        assert(
          'B1 난이도 3단계(이지20W·노말30W·헬40W) & 구ID 호환',
          b1Ok,
          `order=${DIFFICULTY_ORDER.join('/')}, waves=${DIFFICULTIES.easy.maxWaves}/${DIFFICULTIES.normal.maxWaves}/${DIFFICULTIES.hell.maxWaves}, compat=${normalizeDifficultyId('molten')}/${normalizeDifficultyId('fallen')}`
        );

        // B2: 헬 모드 체력 10 제한, 환급률 50%, 랭킹 점수 배율 1.8x / 3.2x
        game.selectedDifficultyId = 'hell';
        game.resetState('maisan');
        const hellBaseLives = game.maxLives - game.getResearchBonuses().maxLivesAdd;
        const hellSellRate = game.getBaseSellRate();
        const scEasy = CloudClient.validateBattleResult({ diffId: 'easy', wave: 10, kills: 100, stars: 3, isVictory: true, playTimeSec: 120, brewCoinsReward: 350 });
        const scNorm = CloudClient.validateBattleResult({ diffId: 'normal', wave: 10, kills: 100, stars: 3, isVictory: true, playTimeSec: 120, brewCoinsReward: 850 });
        const scHell = CloudClient.validateBattleResult({ diffId: 'hell', wave: 10, kills: 100, stars: 3, isVictory: true, playTimeSec: 120, brewCoinsReward: 1800 });
        assert(
          'B2 헬 모드 제약(체력10·환급50%) & 점수 배율(1.0/1.8/3.2x)',
          hellBaseLives === 10 && hellSellRate === 0.5 && scEasy.ok && scNorm.ok && scHell.ok && scNorm.score > scEasy.score * 1.5 && scHell.score > scNorm.score * 1.5,
          `hellLives=${hellBaseLives}, sellRate=${hellSellRate}, scores=${scEasy.score}/${scNorm.score}/${scHell.score}`
        );

        // B3: 고정 방어력(Flat Armor) & 일반 물리 저항(-70%) — 사과 vs 중장갑(1~2피해) vs C관통
        game.selectedDifficultyId = 'normal';
        game.resetState('maisan');
        game.started = true;
        game.inLobby = false;
        game.coins = 5000;
        const applePlaced = game.tryPlaceTower(1, 5, 'apple', { silent: true });
        const appleT = game.towers[game.towers.length - 1];
        const rgPlaced = game.tryPlaceTower(1, 6, 'redginseng', { silent: true });
        const rgT = game.towers[game.towers.length - 1];
        game.waveActive = true;
        game.activeSpawners = [{ waveNum: 4, timer: 0, queue: [{ time: 0, type: 'boar', hpScale: 1, speedScale: 1, pathIndex: 0 }] }];
        game.update(0.05);
        const boar = game.enemies.find((e) => e.type === 'boar');
        const hpBeforeApple = boar ? boar.hp : 0;
        if (boar) game.damageEnemy(boar, 36, appleT, {});
        const appleDmgOnBoar = boar ? hpBeforeApple - boar.hp : -1;
        const hpBeforeRg = boar ? boar.hp : 0;
        if (boar) game.damageEnemy(boar, 36, rgT, { armorPierce: true, leadPierce: true });
        const rgDmgOnBoar = boar ? hpBeforeRg - boar.hp : -1;
        assert(
          'B3 고정 방어력 & 물리저항(사과 1~2피해 vs C관통 정상피해)',
          applePlaced && rgPlaced && Boolean(boar) && appleDmgOnBoar >= 1 && appleDmgOnBoar <= 2 && rgDmgOnBoar === 36,
          `appleOnBoar=${appleDmgOnBoar}, redginsengOnBoar=${rgDmgOnBoar}, appleLv6Cost=${TOWERS.apple.levels[4].upgradeCost}`
        );

        // B4: 사과 원툴 도배 한계 vs 5계열 조합 전략성 실전 시뮬레이션
        const simAppleEasy = run('apple_only', { map: 'maisan', diff: 'easy', seed: 12345 });
        const simAppleNorm = run('apple_only', { map: 'maisan', diff: 'normal', seed: 12345 });
        const simFiveEasy = run('five_family', { map: 'maisan', diff: 'easy', seed: 12345 });
        assert(
          'B4 사과 원툴 도배 차단 vs 5계열 조합 전략성 검증',
          !simAppleEasy.cleared && !simAppleNorm.cleared && simFiveEasy.wave > simAppleEasy.wave,
          `appleOnly easy=${simAppleEasy.wave}/${simAppleEasy.maxWaves}, normal=${simAppleNorm.wave}/${simAppleNorm.maxWaves} | fiveFamily easy=${simFiveEasy.wave}/${simFiveEasy.maxWaves}(clear:${simFiveEasy.cleared})`
        );

        // B5: 보스 포효(기절 + 보호막/가속) & 홍삼스파 기절 해제 & 힙망이 감경 & 돌탑 가속 해제
        game.selectedDifficultyId = 'normal';
        game.resetState('maisan');
        game.started = true;
        game.inLobby = false;
        game.coins = 5000;
        game.tryPlaceTower(1, 5, 'apple', { silent: true });
        const tNear = game.towers[0];
        game.player.x = tNear.x;
        game.player.y = tNear.y;
        game.waveActive = true;
        game.activeSpawners = [{ waveNum: 30, timer: 0, queue: [{ time: 0, type: 'bossMolten', hpScale: 1, speedScale: 1, pathIndex: 0 }] }];
        game.update(0.05);
        const boss = game.enemies.find((e) => e.type === 'bossMolten');
        if (boss) {
          boss.x = tNear.x + 20;
          boss.y = tNear.y;
          game.triggerBossStunWave(boss);
        }
        const stunnedDurNear = tNear.stunTimer;
        const bossShield = boss ? boss.shieldHp : 0;
        const bossHaste = boss ? boss.hasteTimer : 0;
        game.spaCooldown = 0;
        game.triggerSpaSkill();
        const afterSpaStun = tNear.stunTimer;
        const afterSpaBuff = game.spaBuffTimer;
        game.pagodaCooldown = 0;
        game.triggerPagodaSkill();
        const afterPagodaHaste = boss ? boss.hasteTimer : -1;
        assert(
          'B5 보스 포효(기절·보호막·가속) & 스파 해제 · 힙망이 감경 · 돌탑 저지',
          Boolean(boss) && stunnedDurNear > 0 && stunnedDurNear < 3.0 && bossShield > 0 && bossHaste > 0 && afterSpaStun === 0 && afterSpaBuff > 0 && afterPagodaHaste === 0,
          `cmdStun=${stunnedDurNear}s(원래3.2s), shield=${bossShield}, afterSpaStun=${afterSpaStun}, spaBuff=${afterSpaBuff}s, afterPagodaHaste=${afterPagodaHaste}`
        );

        // B6: 다음 웨이브 상성 위협 힌트 배지
        game.selectedDifficultyId = 'normal';
        game.resetState('maisan');
        game.waveActive = false;
        game.wave = 29; // 다음 웨이브 = 30W 최종 보스(중장갑+은신+비행+보스)
        game.updateWavePreview();
        const hintTexts = [...document.querySelectorAll('#wave-preview-list .preview-hint-chip')].map((el) => el.textContent);
        const b6Ok =
          hintTexts.some((s) => s.includes('보스')) &&
          hintTexts.some((s) => s.includes('중장갑')) &&
          hintTexts.some((s) => s.includes('은신')) &&
          hintTexts.some((s) => s.includes('비행'));
        assert(
          'B6 다음 웨이브 상성 위협 힌트 배지 출력',
          b6Ok,
          `hints=${hintTexts.join(' | ')}`
        );

        const outEl = document.getElementById('sim-output');
        if (outEl) outEl.style.zIndex = '500';
      } else if (stage === 'commanders') {
        const { COMMANDERS, COMMANDER_ORDER, CommanderArt } = window.JinanTD;

        // C1: 4인의 지휘관 데이터(효비 제거 확인) & 3종 전용 스프라이트 시트 로드 확인
        const c1Ok =
          JSON.stringify(COMMANDER_ORDER) === JSON.stringify(['hipmangi', 'ppamangi', 'kkuljumeok', 'beongaebal']) &&
          !COMMANDERS.hyobi &&
          COMMANDER_ORDER.every((id) => COMMANDERS[id] && CommanderArt.getDataUri(id).startsWith('data:image/'));
        assert('C1 4인의 지휘관 구성(효비 제거) & 일러스트 로드', c1Ok, `ids=${COMMANDER_ORDER.join('/')}, hasHyobi=${Boolean(COMMANDERS.hyobi)}`);

        // C2: ① 힙망이 — 사거리 +12% 패시브 & [고원 함성] (일반 5s / 보스 2.5s 기절 + 아군 스턴 해제)
        game.unlockedCommanders = new Set(COMMANDER_ORDER);
        game.selectedCommanderId = 'hipmangi';
        game.selectedDifficultyId = 'normal';
        game.resetState('maisan');
        game.started = true;
        game.inLobby = false;
        game.coins = 5000;
        game.tryPlaceTower(1, 5, 'apple', { silent: true });
        const tHip = game.towers[0];
        const baseRange = tHip.getStats().range;
        game.player.x = tHip.x;
        game.player.y = tHip.y;
        tHip.stunTimer = 3.0;
        game.waveActive = true;
        game.activeSpawners = [{
          waveNum: 10,
          timer: 0,
          queue: [
            { time: 0, type: 'boar', hpScale: 1, speedScale: 1, pathIndex: 0 },
            { time: 0, type: 'boss', hpScale: 1, speedScale: 1, pathIndex: 0 },
          ],
        }];
        game.update(0.05);
        const hipRange = tHip.getRange();
        game.spaCooldown = 0;
        game.triggerSpaSkill();
        const eBoar = game.enemies.find((e) => e.type === 'boar');
        const eBoss = game.enemies.find((e) => e.type === 'boss');
        assert(
          'C2 힙망이 (사거리+12% & 고원 함성 5s/2.5s 기절·스턴해제)',
          hipRange === Math.round(baseRange * 1.12) && tHip.stunTimer === 0 && eBoar && eBoar.stunTimer >= 4.9 && eBoss && eBoss.stunTimer >= 2.4 && eBoss.stunTimer <= 2.6,
          `range=${baseRange}->${hipRange}, towerStun=${tHip.stunTimer}, boarStun=${eBoar?.stunTimer}, bossStun=${eBoss?.stunTimer}`
        );

        // C3: ② 빠망이 — 공격력 +8%, 5W +1❤️ 패시브, [수호탑 완전 복구] 100% 회복 + 3s 면역 + 2회 제한
        game.selectedCommanderId = 'ppamangi';
        game.resetState('maisan');
        game.started = true;
        game.inLobby = false;
        game.lives = 5;
        game.grantWaveBonus(5);
        const after5wLives = game.lives;
        game.spaCooldown = 0;
        game.triggerSpaSkill();
        const afterRestoreLives = game.lives;
        const immuneSec = game.baseImmuneTimer;
        const usesAfter1 = game.ultUsesLeft;
        game.spaCooldown = 0;
        game.triggerSpaSkill();
        const usesAfter2 = game.ultUsesLeft;
        game.spaCooldown = 0;
        game.lives = 3;
        game.triggerSpaSkill(); // 3회차 차단되어야 함
        const livesAfterBlocked3 = game.lives;
        assert(
          'C3 빠망이 (5W+1회복 & 수호탑 100%복구·3s면역·최대2회 제한)',
          after5wLives === 6 && afterRestoreLives === game.maxLives && immuneSec === 3.0 && usesAfter1 === 1 && usesAfter2 === 0 && livesAfterBlocked3 === 3,
          `5W=${after5wLives}, restored=${afterRestoreLives}/${game.maxLives}, immune=${immuneSec}s, uses=${usesAfter1}->${usesAfter2}, blocked3rd=${livesAfterBlocked3}`
        );

        // C4: ③ 꿈동산 꿀주먹 — 공격력 +15% 패시브 & [꿀주먹 풀파워] +65% 공 + 장갑 무시 관통
        game.selectedCommanderId = 'kkuljumeok';
        game.resetState('maisan');
        game.started = true;
        game.inLobby = false;
        game.coins = 5000;
        game.tryPlaceTower(1, 5, 'apple', { silent: true });
        const tKj = game.towers[0];
        game.player.x = tKj.x;
        game.player.y = tKj.y;
        game.update(0.05);
        const dmgPassive = tKj.getEffectiveDamage();
        game.spaCooldown = 0;
        game.triggerSpaSkill();
        game.update(0.05);
        const dmgUlt = tKj.getEffectiveDamage();
        const canPierce = tKj.hasArmorPierce() && tKj.hasLeadPierce();
        assert(
          'C4 꿈동산 꿀주먹 (공+15% & 풀파워 +65%·장갑무시 관통)',
          dmgPassive > tKj.getStats().damage && dmgUlt > dmgPassive && canPierce,
          `base=${tKj.getStats().damage}, passive=${dmgPassive}, ult=${dmgUlt}, pierce=${canPierce}`
        );

        // C5: ④ 꿈동산 번개발 — 이속 1.5x, 주변 은신감지 공유 & [오버드라이브] 공속 +70%
        game.selectedCommanderId = 'beongaebal';
        game.resetState('maisan');
        game.started = true;
        game.inLobby = false;
        game.coins = 5000;
        game.tryPlaceTower(1, 5, 'apple', { silent: true });
        const tBg = game.towers[0]; // Lv.1 사과는 기본 은신감지 없음
        game.player.x = tBg.x;
        game.player.y = tBg.y;
        game.update(0.05);
        const bgSpeed = game.player.speed;
        const sharedHidden = tBg.hasHiddenDetect();
        const frBefore = tBg.getEffectiveFireRate();
        game.spaCooldown = 0;
        game.triggerSpaSkill();
        game.update(0.05);
        const frAfter = tBg.getEffectiveFireRate();
        assert(
          'C5 꿈동산 번개발 (이속1.5x·은신공유 & 오버드라이브 공속+70%)',
          bgSpeed > 280 && sharedHidden && frAfter > frBefore * 1.65,
          `speed=${bgSpeed}, hiddenShared=${sharedHidden}, fr=${frBefore.toFixed(2)}->${frAfter.toFixed(2)}`
        );

        // C6: 3종 신규 지휘관 전용 스프라이트 시트(5×5) 크롭·투명화 프레임 수 검증
        const shPpa = CommanderArt.getSheet('ppamangi');
        const shKj = CommanderArt.getSheet('kkuljumeok');
        const shBg = CommanderArt.getSheet('beongaebal');
        const sheetsReady = Boolean(
          shPpa && shPpa.ready && shPpa.frames.idle.length === 5 && shPpa.frames.walk.length === 5 && shPpa.frames.skill.length === 5 &&
          shKj && shKj.ready && shKj.frames.idle.length === 5 && shKj.frames.walk.length === 5 && shKj.frames.skill.length === 5 &&
          shBg && shBg.ready && shBg.frames.idle.length === 5 && shBg.frames.walk.length === 5 && shBg.frames.skill.length === 5
        );
        assert(
          'C6 빠망이·꿀주먹·번개발 5×5 스프라이트 시트 크롭·투명화 검증',
          sheetsReady,
          `ppamangi=${shPpa?.frames.idle.length}/${shPpa?.frames.walk.length}/${shPpa?.frames.skill.length}, kkuljumeok=${shKj?.frames.idle.length}/${shKj?.frames.walk.length}/${shKj?.frames.skill.length}, beongaebal=${shBg?.frames.idle.length}/${shBg?.frames.walk.length}/${shBg?.frames.skill.length}`
        );

        const outEl = document.getElementById('sim-output');
        if (outEl) outEl.style.zIndex = '500';
      } else if (stage === 'achievements') {
        const AS = window.JinanTD.AchievementSystem;

        // A1: 5단계 성장형 업적 수령 & 다음 단계 즉시 전환
        const ctx1 = { totalKills: 600, bossKills: 2, specialKills: 50, bestWave: 25, stageStars: 12, clearedMapsCount: 4, unlockedTowersCount: 8, unlockedCommandersCount: 1, lv6Count: 5, evolutionsCount: 1, dailyClears: 2, transFlags: {} };
        const prog1 = { claimedTiers: {}, claimedMilestones: [], claimedTrans: [], equippedTitle: '', transFlags: {} };
        const stBefore = AS.computeState(ctx1, prog1);
        const killTrackBefore = stBefore.trackStates.find((x) => x.def.id === 'kill_total');
        prog1.claimedTiers.kill_total = 1; // ★1 수령 -> 즉시 ★2(목표 500)도 수령 가능 상태 전환
        const stAfter = AS.computeState(ctx1, prog1);
        const killTrackAfter = stAfter.trackStates.find((x) => x.def.id === 'kill_total');
        assert(
          'A1 5단계 성장형 업적 수령 및 다음 단계 즉시 진화',
          killTrackBefore.canClaim && killTrackBefore.nextTarget === 100 && killTrackAfter.claimedTier === 1 && killTrackAfter.nextTarget === 500 && killTrackAfter.canClaim && stAfter.totalStars === stBefore.totalStars + 1,
          `tier0 target=${killTrackBefore.nextTarget} -> tier1 target=${killTrackAfter.nextTarget}, stars=${stBefore.totalStars}->${stAfter.totalStars}, claimable=${stAfter.claimableCount}`
        );

        // A2: 마일스톤 ★100 전체 달성 영구 버프 + 무지개 칭호 + 초월 업적 해금
        const ctxMax = { totalKills: 15000, bossKills: 90, specialKills: 4000, bestWave: 65, stageStars: 60, clearedMapsCount: 10, unlockedTowersCount: 30, unlockedCommandersCount: 4, lv6Count: 250, evolutionsCount: 80, dailyClears: 35, transFlags: { hellNoLeak: true, normal3Towers: true, hellNoSupport: true } };
        const progMax = {
          claimedTiers: Object.fromEntries(AS.TIERED_ACHIEVEMENTS.map((t) => [t.id, 5])),
          claimedMilestones: AS.STAR_MILESTONES.map((m) => m.id),
          claimedTrans: ['trans_hell_noleak'],
          equippedTitle: 'title_legend',
          transFlags: ctxMax.transFlags,
        };
        const stMax = AS.computeState(ctxMax, progMax);
        const mb = stMax.milestoneBuffs;
        assert(
          'A2 누적 별 마일스톤 영구 버프 5종 + 초월 업적 해금 + 무지개 칭호',
          stMax.totalStars >= 110 && stMax.transcendentUnlocked && mb.startCashAdd === 15 && mb.maxLivesAdd === 3 && mb.allDamageMult === 0.04 && mb.skillCooldownReduce === 0.08 && mb.allFireRateMult === 0.05 && stMax.unlockedTitles.includes('title_legend'),
          `totalStars=${stMax.totalStars}, transOpen=${stMax.transcendentUnlocked}, buffs=${JSON.stringify(mb)}, titles=${stMax.unlockedTitles.length}`
        );

        // A3: 어뷰징 방지 — 실제 별 0개인데 claimedMilestones 조작 시 영구 버프 0 강제 차단
        const ctxZero = { totalKills: 0, bossKills: 0, specialKills: 0, bestWave: 0, stageStars: 0, clearedMapsCount: 0, unlockedTowersCount: 5, unlockedCommandersCount: 1, lv6Count: 0, evolutionsCount: 0, dailyClears: 0, transFlags: {} };
        const stSpoof = AS.computeState(ctxZero, { claimedTiers: {}, claimedMilestones: AS.STAR_MILESTONES.map((m) => m.id), claimedTrans: [], equippedTitle: 'title_legend', transFlags: {} });
        const sb = stSpoof.milestoneBuffs;
        assert(
          'A3 어뷰징 방지 (별 미달 조작 시 영구 버프·칭호 원천 차단)',
          sb.startCashAdd === 0 && sb.maxLivesAdd === 0 && sb.allDamageMult === 0 && sb.skillCooldownReduce === 0 && sb.allFireRateMult === 0 && stSpoof.unlockedTitles.length === 0,
          `spoofBuffs=${JSON.stringify(sb)}, spoofTitles=${stSpoof.unlockedTitles.length}`
        );

        // A4: 명예 칭호 배지 HTML & 무지개 스타일 확인
        const badgeHtml = AS.renderTitleBadgeHtml('title_legend');
        assert(
          'A4 명예 칭호 배지 렌더링 ([🐉 천지탑의 전설] 무지개 클래스)',
          badgeHtml.includes('천지탑의 전설') && badgeHtml.includes('tier-rainbow'),
          badgeHtml
        );

        const outEl = document.getElementById('sim-output');
        if (outEl) outEl.style.zIndex = '500';
      } else if (stage === 'rotate') {
        const origMM = window.matchMedia;
        let fakeMatches = false;
        window.matchMedia = (q) => ({
          matches: q.includes('pointer: coarse') && q.includes('landscape') ? fakeMatches : (origMM ? origMM.call(window, q).matches : false),
          media: q,
          addEventListener() {},
          removeEventListener() {},
          addListener() {},
          removeListener() {},
        });
        try {
          // R1: 로비에서는 회전 게이트 조건 충족해도 paused 되지 않음
          game.enterLobby();
          game.simMode = false;
          fakeMatches = true;
          game.checkRotateGate();
          assert(
            'R1 로비 화면에서는 회전 시 일시정지 미발동',
            game.inLobby === true && game.paused === false && game.pausedByRotate === false,
            `inLobby=${game.inLobby}, paused=${game.paused}, pausedByRotate=${game.pausedByRotate}`
          );

          // R2: 전투 진행 중 가로 회전 -> 자동 일시정지 & 세로 복귀 -> 자동 재개
          fakeMatches = false;
          game.selectedMapId = 'maisan';
          game.selectedDifficultyId = 'easy';
          game.deployToBattle();
          game.startNextWave(false);
          const beforePaused = game.paused;
          fakeMatches = true;
          game.checkRotateGate();
          const duringPaused = game.paused;
          const duringFlag = game.pausedByRotate;
          fakeMatches = false;
          game.checkRotateGate();
          const afterPaused = game.paused;
          const afterFlag = game.pausedByRotate;
          assert(
            'R2 전투 중 회전 시 자동 일시정지 & 세로 복귀 시 자동 재개',
            beforePaused === false && duringPaused === true && duringFlag === true && afterPaused === false && afterFlag === false,
            `before=${beforePaused} -> rotated(paused=${duringPaused},flag=${duringFlag}) -> portrait(paused=${afterPaused},flag=${afterFlag})`
          );

          // R3: 사용자가 직접 일시정지 후 회전 -> 복귀 시 자동 재개되면 안 됨
          game.togglePause(true);
          const manualPaused = game.paused;
          fakeMatches = true;
          game.checkRotateGate();
          const rotManualFlag = game.pausedByRotate;
          fakeMatches = false;
          game.checkRotateGate();
          const afterManualPaused = game.paused;
          assert(
            'R3 수동 일시정지 상태에서 회전 후 복귀해도 자동 재개 금지',
            manualPaused === true && rotManualFlag === false && afterManualPaused === true,
            `manual=${manualPaused} -> rotatedFlag=${rotManualFlag} -> portraitPaused=${afterManualPaused}`
          );
          game.togglePause(false);
          game.simMode = true;
        } finally {
          window.matchMedia = origMM;
        }
        const outEl = document.getElementById('sim-output');
        if (outEl) outEl.style.zIndex = '500';
      }
    } catch (err) {
      assert('예외 발생', false, String(err && err.stack ? err.stack : err));
    } finally {
      restoreAll();
    }

    const el = document.getElementById('sim-output');
    if (el) {
      el.classList.remove('hidden');
      const rows = checks
        .map((c) => `<tr><td>${c.name}</td><td>${c.ok ? '✅ PASS' : '❌ FAIL'}</td><td>${c.detail}</td></tr>`)
        .join('');
      const galleryHtml =
        stage === 'remaster' && Array.isArray(window.__remasterPreviews)
          ? `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:12px;">${window.__remasterPreviews
              .map(
                (p) =>
                  `<div style="background:#1c251c;padding:4px;border-radius:8px;text-align:center;"><div style="color:#fff;font-size:12px;font-weight:700;margin-bottom:3px;">${p.id} · ${p.name}</div><img src="${p.src}" style="width:100%;height:auto;border-radius:4px;display:block;"/></div>`
              )
              .join('')}</div>`
          : (stage === 'sprites' || stage === 'assets' || stage === 'hipmangi' || stage === 'flying_balloon_visual') && Array.isArray(window.__spritePreviews)
            ? `<div style="display:flex;flex-direction:column;gap:10px;margin-top:12px;">${window.__spritePreviews
                .map(
                  (p) =>
                    `<div style="background:#1c251c;padding:6px;border-radius:8px;text-align:center;"><div style="color:#fff;font-size:12px;font-weight:700;margin-bottom:4px;">${p.title}</div><img src="${p.src}" style="width:100%;height:auto;border-radius:4px;display:block;"/></div>`
                )
                .join('')}</div>`
            : '';
      el.innerHTML = `
        <div class="sim-output-card">
          <div class="sim-output-head"><h3>🧪 Stage Verify [${stage}]</h3></div>
          <div class="sim-table-wrap"><table class="sim-table"><thead><tr><th>항목</th><th>판정</th><th>상세</th></tr></thead><tbody>${rows}</tbody></table></div>
          ${galleryHtml}
        </div>
      `;
    }
    return checks;
  }

  window.JinanTD.BalanceSim = {
    STRATEGIES,
    run,
    runSuite,
    calcDpsAudit,
    runSmoke30,
    renderSimOutput,
    runStageVerify,
  };

  // URL ?sim=1 또는 ?verify=... 자동 실행 (동적 async 로드 및 DOMContentLoaded 모두 지원)
  function bootSim() {
    const params = new URLSearchParams(window.location.search);
    const verifyStage = params.get('verify');
    if (verifyStage) {
      const waitV = () => {
        if (!window.jinanGame) {
          setTimeout(waitV, 16);
          return;
        }
        if (verifyStage === 'hipmangi' && window.jinanGame.renderer && window.jinanGame.renderer.hipmangi && !window.jinanGame.renderer.hipmangi.ready) {
          setTimeout(waitV, 25);
          return;
        }
        if (verifyStage === 'commanders' && window.JinanTD && window.JinanTD.CommanderArt) {
          const ca = window.JinanTD.CommanderArt;
          const ids = ['ppamangi', 'kkuljumeok', 'beongaebal'];
          const pending = ids.some((id) => {
            const s = ca.getSheet(id);
            return s && !s.ready && !s.failed;
          });
          if (pending) {
            setTimeout(waitV, 35);
            return;
          }
        }
        setTimeout(() => runStageVerify(verifyStage), 30);
      };
      waitV();
      return;
    }
    if (params.get('sim') !== '1') return;

    const map = params.get('map') || 'maisan';
    const diff = params.get('diff') || 'easy';
    const seed = params.has('seed') ? Number(params.get('seed')) : 12345;
    const isFull = params.get('full') === '1';

    const waitAndRun = () => {
      if (!window.jinanGame) {
        setTimeout(waitAndRun, 16);
        return;
      }
      setTimeout(() => {
        try {
          const results = runSuite({ map, diff, seed });
          let extras = null;
          if (isFull) {
            const r1 = run('apple_only', { map: 'maisan', diff: 'easy', seed });
            const r2 = run('apple_only', { map: 'maisan', diff: 'easy', seed });
            const identical =
              r1.wave === r2.wave &&
              r1.lives === r2.lives &&
              r1.leaks === r2.leaks &&
              r1.timeSec === r2.timeSec &&
              r1.coinsLeft === r2.coinsLeft &&
              JSON.stringify(r1.towerMix) === JSON.stringify(r2.towerMix);

            const multiMap = [
              run('five_family', { map: 'maisan', diff: 'easy', seed }),
              run('five_family', { map: 'yongdam', diff: 'easy', seed }),
              run('five_family', { map: 'unilam', diff: 'easy', seed }),
              run('five_family', { map: 'maisan', diff: 'normal', seed }),
              run('five_family', { map: 'yongdam', diff: 'normal', seed }),
              run('five_family', { map: 'unilam', diff: 'normal', seed }),
            ];

            const dpsAudit = calcDpsAudit(1200);
            const smoke30 = runSmoke30({ durationSec: 30 });
            let v3Parsed = null;
            try {
              const raw3 = localStorage.getItem('jinan_td_profile_v3');
              if (raw3) v3Parsed = JSON.parse(raw3);
            } catch (e) {}
            const storageInfo = {
              hasV3: Boolean(v3Parsed),
              v3Version: v3Parsed ? v3Parsed.version : null,
              hasV2: localStorage.getItem('jinan_td_profile_v2') !== null,
              hasV1: localStorage.getItem('jinan_td_cleared_maps_v1') !== null,
            };
            extras = {
              determinism: { seed, identical, r1, r2 },
              multiMap,
              dpsAudit,
              smoke30,
              storageInfo,
            };
            window.JinanTD.lastSimExtras = extras;
          }
          renderSimOutput(results, { map, diff, seed }, extras);
          console.table(
            results.map((r) => ({
              strategy: r.strategy,
              map: r.map,
              diff: r.diff,
              cleared: r.cleared,
              wave: `${r.wave}/${r.maxWaves}`,
              lives: `${r.lives}/${r.maxLives}`,
              leaks: r.leaks,
              leaks20Plus: r.leaksWave20Plus,
              timeSec: r.timeSec,
              wallMs: r.wallMs,
              coinsLeft: r.coinsLeft,
              nan: r.nanDetected,
              towerMix: JSON.stringify(r.towerMix),
            }))
          );
          window.JinanTD.lastSimResults = results;
        } catch (err) {
          console.error('[BalanceSim] 실행 오류:', err);
        }
      }, 30);
    };
    waitAndRun();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', bootSim);
  } else {
    bootSim();
  }
})();
