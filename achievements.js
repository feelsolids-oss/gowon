/* ==========================================================================
   진안고원 수호대 — 3중 보상 루프 업적 시스템
   1) 무한 반복 수확 미션 4종 (초과 누적분 자동 이월)
   2) 다단계 티어 업적 12종 (★1 ~ ★10, 초반 1~4단계 촘촘하게 설계)
   3) 전술 & 특산물 체험 단판 미션 8종
   + 기존 누적 별(★) 마일스톤 패스 & 초월 챌린지 & 명예 칭호 100% 하위 호환
   ========================================================================== */
(function () {
  const TD = (window.JinanTD = window.JinanTD || {});

  const TIER_META = [
    { tier: 1, name: '★1 입문', short: '입문', color: '#84a94c', bg: '#f2f9e8' },
    { tier: 2, name: '★2 브론즈', short: '브론즈', color: '#b4692c', bg: '#fdf2e9' },
    { tier: 3, name: '★3 실버', short: '실버', color: '#64748b', bg: '#f1f5f9' },
    { tier: 4, name: '★4 골드', short: '골드', color: '#d97706', bg: '#fef3c7' },
    { tier: 5, name: '★5 플래티넘', short: '플래티넘', color: '#0d9488', bg: '#ccfbf1' },
    { tier: 6, name: '★6 다이아', short: '다이아', color: '#0284c7', bg: '#e0f2fe' },
    { tier: 7, name: '★7 에메랄드', short: '에메랄드', color: '#15803d', bg: '#dcfce7' },
    { tier: 8, name: '★8 크림슨', short: '크림슨', color: '#be123c', bg: '#ffe4e6' },
    { tier: 9, name: '★9 마스터', short: '마스터', color: '#7c3aed', bg: '#f3e8ff' },
    { tier: 10, name: '★10 진안 전설', short: '전설', color: '#b45309', bg: '#fef08a' },
  ];

  // 1. 무한 반복 수확 미션 4종 (초과 누적분은 버려지지 않고 다음 회차로 자동 이월)
  const REPEATABLE_HARVESTS = [
    {
      id: 'kills',
      emoji: '⚔️',
      name: '침입자 토벌',
      desc: '누적 처치 150마리마다 수확',
      unit: '마리',
      step: 150,
      reward: 15,
    },
    {
      id: 'waves',
      emoji: '🌊',
      name: '웨이브 돌파',
      desc: '누적 10웨이브 돌파마다 수확',
      unit: 'W',
      step: 10,
      reward: 15,
    },
    {
      id: 'builds',
      emoji: '🔨',
      name: '특산물 강화',
      desc: '타워 배치·업그레이드 합산 25회마다 수확',
      unit: '회',
      step: 25,
      reward: 15,
    },
    {
      id: 'skills',
      emoji: '📣',
      name: '지휘관 활약',
      desc: '궁극기·전술 스킬 합산 5회 사용마다 수확',
      unit: '회',
      step: 5,
      reward: 10,
    },
  ];

  // 2. 다단계 티어 업적 12종 (★1~★10 · 초반 1~4단계 요구량을 낮춰 매 판 성장 체감)
  const TIERED_ACHIEVEMENTS = [
    {
      id: 'runs_played',
      emoji: '🚀',
      cat: '출격',
      name: '고원 출격 기록',
      unit: '판',
      descFmt: (t) => `전투 출격(종료·정산 포함) 누적 ${t}판 달성`,
      targets: [1, 2, 3, 5, 8, 12, 20, 35, 50, 80],
      rewards: [20, 25, 30, 40, 50, 60, 75, 85, 95, 100],
      getValue: (ctx) => ctx.gamesPlayed || 0,
    },
    {
      id: 'kill_total',
      emoji: '⚔️',
      cat: '전투',
      name: '침입자 소탕가',
      unit: '마리',
      descFmt: (t) => `누적 침입자 ${t.toLocaleString()}마리 처치`,
      targets: [30, 80, 150, 300, 600, 1200, 2500, 5000, 8000, 12000],
      rewards: [20, 25, 30, 40, 50, 65, 80, 90, 95, 100],
      getValue: (ctx) => ctx.totalKills || 0,
    },
    {
      id: 'total_waves',
      emoji: '🌀',
      cat: '방어',
      name: '끈질긴 수호대',
      unit: 'W',
      descFmt: (t) => `누적 ${t.toLocaleString()}웨이브 돌파`,
      targets: [5, 15, 30, 60, 120, 220, 380, 600],
      rewards: [20, 25, 35, 45, 60, 75, 90, 100],
      getValue: (ctx) => ctx.totalWavesCleared || 0,
    },
    {
      id: 'kill_boss',
      emoji: '👑',
      cat: '보스',
      name: '보스 슬레이어',
      unit: '회',
      descFmt: (t) => `중간·최종 보스 누적 ${t}회 격파`,
      targets: [1, 2, 4, 8, 15, 25, 45, 80],
      rewards: [25, 35, 45, 55, 70, 80, 90, 100],
      getValue: (ctx) => ctx.bossKills || 0,
    },
    {
      id: 'kill_special',
      emoji: '🛡️',
      cat: '상성',
      name: '특수 침입자 격파',
      unit: '마리',
      descFmt: (t) => `은신·강철·비행·분열 적 누적 ${t.toLocaleString()}마리 처치`,
      targets: [15, 40, 90, 180, 350, 700, 1500, 3000],
      rewards: [20, 30, 40, 50, 65, 80, 90, 100],
      getValue: (ctx) => ctx.specialKills || 0,
    },
    {
      id: 'best_wave',
      emoji: '🌊',
      cat: '돌파',
      name: '고원 돌파 기록',
      unit: 'W',
      descFmt: (t) => `단일 게임 최고 ${t}웨이브 돌파`,
      targets: [5, 10, 15, 20, 30, 40, 55],
      rewards: [20, 30, 40, 55, 75, 90, 100],
      getValue: (ctx) => ctx.bestWave || 0,
    },
    {
      id: 'stage_stars',
      emoji: '⭐',
      cat: '정복',
      name: '진안 별빛 수집가',
      unit: '★',
      descFmt: (t) => `스테이지 클리어 별 누적 ${t}개 수집`,
      targets: [1, 3, 6, 10, 16, 25, 40, 60],
      rewards: [20, 30, 40, 50, 65, 80, 90, 100],
      getValue: (ctx) => ctx.stageStars || 0,
    },
    {
      id: 'map_clears',
      emoji: '🗺️',
      cat: '탐험',
      name: '진안 10경 정복자',
      unit: '곳',
      descFmt: (t) => `진안 관광지 스테이지 ${t}곳 이상 클리어`,
      targets: [1, 2, 3, 5, 7, 9, 10],
      rewards: [25, 35, 45, 60, 75, 90, 100],
      getValue: (ctx) => ctx.clearedMapsCount || 0,
    },
    {
      id: 'tower_collect',
      emoji: '🗼',
      cat: '수집',
      name: '특산물 도감 수집가',
      unit: '종',
      descFmt: (t) => `진안 특산물 타워 ${t}종 영구 해금`,
      targets: [5, 7, 10, 14, 18, 22, 26, 30],
      rewards: [20, 30, 40, 50, 65, 75, 90, 100],
      getValue: (ctx) => ctx.unlockedTowersCount || 0,
    },
    {
      id: 'master_lv6',
      emoji: '⬆️',
      cat: '숙련',
      name: '만렙 육성 장인',
      unit: '회',
      descFmt: (t) => `전투 중 타워 Lv.6 달성 누적 ${t}회`,
      targets: [1, 3, 6, 12, 25, 50, 100, 200],
      rewards: [20, 30, 40, 55, 65, 80, 90, 100],
      getValue: (ctx) => ctx.lv6Count || 0,
    },
    {
      id: 'master_evo',
      emoji: '✨',
      cat: '진화',
      name: '진화 연구가',
      unit: '회',
      descFmt: (t) => `타워 Lv.6 진화 누적 ${t}회 달성`,
      targets: [1, 3, 6, 12, 25, 50, 80],
      rewards: [25, 35, 45, 60, 75, 90, 100],
      getValue: (ctx) => ctx.evolutionsCount || 0,
    },
    {
      id: 'daily_clears',
      emoji: '📅',
      cat: '일일',
      name: '일일 도전 개근왕',
      unit: '회',
      descFmt: (t) => `일일 도전 누적 ${t}회 클리어`,
      targets: [1, 2, 4, 8, 15, 30],
      rewards: [30, 45, 60, 75, 90, 100],
      getValue: (ctx) => ctx.dailyClears || 0,
    },
  ];

  // 3. 전술 & 특산물 체험 업적 (단판 미션 8종)
  const TACTICAL_MISSIONS = [
    {
      id: 'tac_lv6_once',
      emoji: '🌟',
      name: '첫 만렙 수호자',
      desc: '한 판에서 아무 타워나 Lv.6(최대 레벨) 달성',
      reward: 35,
      stars: 1,
      check: (ctx) => Boolean(ctx.tacticalFlags.lv6Once) || (ctx.lv6Count || 0) >= 1,
    },
    {
      id: 'tac_4_families',
      emoji: '🧩',
      name: '다병과 연합 전술',
      desc: '한 판에 서로 다른 병과(A~E) 타워 4종 이상 배치',
      reward: 40,
      stars: 1,
      check: (ctx) => Boolean(ctx.tacticalFlags.fourFamilies),
    },
    {
      id: 'tac_tag_synergy',
      emoji: '🏷️',
      name: '진안 특산물 시너지',
      desc: '농산·과수·축산 등 동일 태그 타워 3종 이상 배치해 클리어',
      reward: 45,
      stars: 1,
      check: (ctx) => Boolean(ctx.tacticalFlags.tagSynergyClear),
    },
    {
      id: 'tac_blitz_clear',
      emoji: '⚡',
      name: '번개 수호 돌파',
      desc: '⚡ 번개 수호(10웨이브) 모드 클리어',
      reward: 40,
      stars: 1,
      check: (ctx) => Boolean(ctx.tacticalFlags.blitzClear) || (ctx.blitzClearCount || 0) >= 1,
    },
    {
      id: 'tac_normal_clear',
      emoji: '🟠',
      name: '노말 첫 돌파',
      desc: '🟠 노말(30웨이브) 난이도 첫 클리어',
      reward: 60,
      stars: 1,
      check: (ctx) => Boolean(ctx.tacticalFlags.normalClear) || Boolean(ctx.hasNormalClear),
    },
    {
      id: 'tac_hell_clear',
      emoji: '🔥',
      name: '헬 첫 돌파',
      desc: '🔥 헬(40웨이브) 난이도 첫 클리어',
      reward: 90,
      stars: 1,
      check: (ctx) => Boolean(ctx.tacticalFlags.hellClear) || Boolean(ctx.hasHellClear),
    },
    {
      id: 'tac_commander_ult',
      emoji: '📣',
      name: '지휘관 총력전',
      desc: '한 판에서 지휘관 궁극기 또는 전술 스킬 2회 이상 사용',
      reward: 30,
      stars: 1,
      check: (ctx) => Boolean(ctx.tacticalFlags.ultTwiceRun),
    },
    {
      id: 'tac_noleak_clear',
      emoji: '💎',
      name: '완벽한 수호탑',
      desc: '피해 0(무누수 ★3)으로 스테이지 클리어',
      reward: 50,
      stars: 1,
      check: (ctx) => Boolean(ctx.tacticalFlags.noLeakClear) || (ctx.noLeakWins || 0) >= 1,
    },
  ];

  // 명예 칭호 마스터 목록 (마일스톤 7종 + 초월 업적 5종)
  const HONOR_TITLES = {
    title_novice: { id: 'title_novice', label: '🌱 수습 수호자', style: 'tier-bronze' },
    title_sentinel: { id: 'title_sentinel', label: '🛡️ 진안 파수꾼', style: 'tier-silver' },
    title_vanguard: { id: 'title_vanguard', label: '⚔️ 마이산 선봉장', style: 'tier-gold' },
    title_crimson: { id: 'title_crimson', label: '🔥 홍삼 결사대장', style: 'tier-crimson' },
    title_hero: { id: 'title_hero', label: '👑 진안고원의 영웅', style: 'tier-royal' },
    title_legend: { id: 'title_legend', label: '🐉 천지탑의 전설', style: 'tier-rainbow' },
    title_supreme: { id: 'title_supreme', label: '✨ 진안고원 절대수호신', style: 'tier-rainbow' },

    title_hell_immortal: { id: 'title_hell_immortal', label: '💎 불멸의 헬 정복자', style: 'tier-trans' },
    title_strategist: { id: 'title_strategist', label: '🧠 고원의 전략가', style: 'tier-trans' },
    title_endless_god: { id: 'title_endless_god', label: '🌌 무한의 수호자', style: 'tier-trans' },
    title_pure_fire: { id: 'title_pure_fire', label: '⚡ 순수 화력의 화신', style: 'tier-trans' },
    title_grand_cmd: { id: 'title_grand_cmd', label: '🚩 진안 총사령관', style: 'tier-royal' },
  };

  // 누적 별(★) 마일스톤 패스 트랙 (어뷰징 방지 상한선 유지)
  const BUFF_CAPS = {
    startCashAdd: 15,
    maxLivesAdd: 3,
    allDamageMult: 0.04,
    skillCooldownReduce: 0.08,
    allFireRateMult: 0.05,
  };

  const STAR_MILESTONES = [
    {
      id: 'ms_5',
      stars: 5,
      coins: 200,
      titleId: 'title_novice',
      buff: null,
      buffText: '💰 브루코인 +200',
      summary: '💰+200 & [🌱 수습 수호자]',
    },
    {
      id: 'ms_15',
      stars: 15,
      coins: 0,
      titleId: 'title_sentinel',
      buff: { startCashAdd: 15 },
      buffText: '🪙 시작 골드 영구 +15',
      summary: '🪙시작골드+15 & [🛡️ 진안 파수꾼]',
    },
    {
      id: 'ms_30',
      stars: 30,
      coins: 500,
      titleId: 'title_vanguard',
      buff: { maxLivesAdd: 3 },
      buffText: '❤️ 기지 최대 체력 영구 +3 · 💰+500',
      summary: '❤️최대체력+3 · 💰+500 & [⚔️ 마이산 선봉장]',
    },
    {
      id: 'ms_50',
      stars: 50,
      coins: 0,
      titleId: 'title_crimson',
      buff: { allDamageMult: 0.04 },
      buffText: '⚡ 모든 타워 공격력 영구 +4%',
      summary: '⚡전타워공격+4% & [🔥 홍삼 결사대장]',
    },
    {
      id: 'ms_75',
      stars: 75,
      coins: 1000,
      titleId: 'title_hero',
      buff: { skillCooldownReduce: 0.08 },
      buffText: '⏱️ 지휘관 스킬 쿨타임 영구 -8% · 💰+1000',
      summary: '⏱️스킬쿨-8% · 💰+1000 & [👑 진안고원의 영웅]',
    },
    {
      id: 'ms_100',
      stars: 100,
      coins: 0,
      titleId: 'title_legend',
      buff: { allFireRateMult: 0.05 },
      buffText: '🌟 모든 타워 공속 영구 +5%',
      summary: '🌟전타워공속+5% & [🐉 천지탑의 전설]',
    },
    {
      id: 'ms_120',
      stars: 120,
      coins: 2000,
      titleId: 'title_supreme',
      buff: null,
      buffText: '💰 브루코인 +2000 (최고 마일스톤)',
      summary: '💰+2000 & [✨ 진안고원 절대수호신]',
    },
  ];

  // 초월 업적 (누적 별 ★75 달성 또는 기본 성장 업적 10종 이상 ★3 달성 시 해금)
  const TRANSCENDENT_UNLOCK_STARS = 75;
  const TRANSCENDENT_ACHIEVEMENTS = [
    {
      id: 'trans_hell_noleak',
      emoji: '💎',
      name: '불멸의 헬 정복자',
      desc: '🔥 헬(40W) 난이도를 피해 0(★3 무누수)으로 완벽 클리어',
      reward: 1500,
      stars: 3,
      titleId: 'title_hell_immortal',
      check: (ctx) => Boolean(ctx.transFlags.hellNoLeak),
    },
    {
      id: 'trans_normal_3towers',
      emoji: '🧠',
      name: '미니멀 전략가',
      desc: '타워 3종류 이하만 배치해 🟠 노말(30W) 이상 클리어',
      reward: 1000,
      stars: 3,
      titleId: 'title_strategist',
      check: (ctx) => Boolean(ctx.transFlags.normal3Towers),
    },
    {
      id: 'trans_endless_60',
      emoji: '🌌',
      name: '무한 고원의 수호신',
      desc: '♾️ 무한 모드에서 단일 게임 60웨이브 돌파',
      reward: 1800,
      stars: 3,
      titleId: 'title_endless_god',
      check: (ctx) => (ctx.bestWave || 0) >= 60,
    },
    {
      id: 'trans_hell_no_support',
      emoji: '⚡',
      name: '순수 화력의 화신',
      desc: '서포트 타워 0기로 🔥 헬(40W) 클리어',
      reward: 1500,
      stars: 3,
      titleId: 'title_pure_fire',
      check: (ctx) => Boolean(ctx.transFlags.hellNoSupport),
    },
    {
      id: 'trans_all_commanders',
      emoji: '🚩',
      name: '진안고원 총사령관',
      desc: '4인의 수호 지휘관(힙망이·빠망이·꿀주먹·번개발) 모두 영구 해금',
      reward: 800,
      stars: 3,
      titleId: 'title_grand_cmd',
      check: (ctx) => (ctx.unlockedCommandersCount || 1) >= 4,
    },
  ];

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getTitleDef(titleId) {
    return (titleId && HONOR_TITLES[titleId]) || null;
  }

  function renderTitleBadgeHtml(titleId, extraClass = '') {
    const t = getTitleDef(titleId);
    if (!t) return '';
    return `<span class="honor-title-badge ${t.style}${extraClass ? ' ' + extraClass : ''}">[${escapeHtml(t.label)}]</span>`;
  }

  function getTierMeta(tierIndex) {
    const idx = Math.max(0, Math.min(TIER_META.length - 1, tierIndex));
    return TIER_META[idx];
  }

  function computeState(ctx, savedProgress = {}) {
    const claimedTiers = (savedProgress && savedProgress.claimedTiers) || {};
    const claimedMilestones = new Set(Array.isArray(savedProgress && savedProgress.claimedMilestones) ? savedProgress.claimedMilestones : []);
    const claimedTrans = new Set(Array.isArray(savedProgress && savedProgress.claimedTrans) ? savedProgress.claimedTrans : []);
    const claimedTactical = new Set(Array.isArray(savedProgress && savedProgress.claimedTactical) ? savedProgress.claimedTactical : []);
    const harvestCounters = (savedProgress && savedProgress.harvestCounters) || {};
    const harvestClaimed = (savedProgress && savedProgress.harvestClaimed) || {};

    let claimableCount = 0;
    let totalClaimableCoins = 0;

    // 1) 무한 반복 수확 미션 4종 (초과분 다음 회차 자동 이월)
    const harvestStates = REPEATABLE_HARVESTS.map((h) => {
      const total = Math.max(0, Math.floor(Number(harvestCounters[h.id]) || 0));
      const totalCycles = Math.floor(total / h.step);
      const claimedCycles = Math.max(0, Math.min(totalCycles, Math.floor(Number(harvestClaimed[h.id]) || 0)));
      const readyCycles = Math.max(0, totalCycles - claimedCycles);
      const remainder = total % h.step;
      const claimableCoins = readyCycles * h.reward;
      const canClaim = readyCycles > 0;
      if (canClaim) {
        claimableCount += readyCycles;
        totalClaimableCoins += claimableCoins;
      }
      const pct = canClaim ? 100 : Math.min(100, Math.round((remainder / h.step) * 100));
      return {
        def: h,
        total,
        claimedCycles,
        readyCycles,
        remainder,
        claimableCoins,
        canClaim,
        pct,
      };
    });

    // 2) 다단계 티어 업적 12종
    let tierStars = 0;
    let maxTierStars = 0;
    let atLeastTier3Count = 0;

    const trackStates = TIERED_ACHIEVEMENTS.map((tr) => {
      const maxTiers = tr.targets.length;
      maxTierStars += maxTiers;
      const val = Math.max(0, Number(tr.getValue(ctx)) || 0);
      const claimed = Math.max(0, Math.min(maxTiers, Math.floor(Number(claimedTiers[tr.id]) || 0)));
      tierStars += claimed;
      if (claimed >= 3) atLeastTier3Count += 1;

      const isMastered = claimed >= maxTiers;
      const nextTierIdx = Math.min(maxTiers - 1, claimed);
      const nextTarget = tr.targets[nextTierIdx];
      const nextReward = tr.rewards[nextTierIdx];

      // 연속 달성해 쌓인 미수령 단계 수 계산
      let claimableSteps = 0;
      let claimableCoins = 0;
      for (let i = claimed; i < maxTiers; i++) {
        if (val >= tr.targets[i]) {
          claimableSteps += 1;
          claimableCoins += tr.rewards[i];
        } else {
          break;
        }
      }
      const canClaim = claimableSteps > 0;
      if (canClaim) {
        claimableCount += claimableSteps;
        totalClaimableCoins += claimableCoins;
      }

      const pct = isMastered ? 100 : Math.min(100, Math.round((val / Math.max(1, nextTarget)) * 100));
      return {
        def: tr,
        maxTiers,
        value: val,
        claimedTier: claimed,
        isMastered,
        displayTierMeta: getTierMeta(isMastered ? maxTiers - 1 : nextTierIdx),
        nextTarget,
        nextReward,
        claimableSteps,
        claimableCoins,
        canClaim,
        pct,
      };
    });

    // 3) 전술 & 특산물 체험 단판 미션 8종
    let tacticalStars = 0;
    const safeCtx = { ...ctx, tacticalFlags: (ctx && ctx.tacticalFlags) || {} };
    const tacticalStates = TACTICAL_MISSIONS.map((tm) => {
      const claimed = claimedTactical.has(tm.id);
      const met = claimed || Boolean(tm.check(safeCtx));
      const canClaim = met && !claimed;
      if (claimed) tacticalStars += tm.stars || 1;
      if (canClaim) {
        claimableCount += 1;
        totalClaimableCoins += tm.reward || 0;
      }
      return { def: tm, met, claimed, canClaim };
    });

    // 4) 초월 업적
    let transStars = 0;
    for (const ta of TRANSCENDENT_ACHIEVEMENTS) {
      if (claimedTrans.has(ta.id)) transStars += ta.stars || 3;
    }

    const totalStars = (ctx.stageStars || 0) + tierStars + tacticalStars + transStars;
    const transcendentUnlocked = totalStars >= TRANSCENDENT_UNLOCK_STARS || atLeastTier3Count >= 10;

    const transStates = TRANSCENDENT_ACHIEVEMENTS.map((ta) => {
      const claimed = claimedTrans.has(ta.id);
      const met = claimed || Boolean(ta.check(ctx));
      const canClaim = transcendentUnlocked && met && !claimed;
      if (canClaim) {
        claimableCount += 1;
        totalClaimableCoins += ta.reward || 0;
      }
      return { def: ta, met, claimed, canClaim };
    });

    // 5) 마일스톤 패스 & 상한선 클램핑
    const unlockedTitles = [];
    const buffs = {
      startCashAdd: 0,
      maxLivesAdd: 0,
      allDamageMult: 0,
      skillCooldownReduce: 0,
      allFireRateMult: 0,
    };

    const milestoneStates = STAR_MILESTONES.map((ms) => {
      const reached = totalStars >= ms.stars;
      const claimed = claimedMilestones.has(ms.id);
      const canClaim = reached && !claimed;
      if (canClaim) {
        claimableCount += 1;
        totalClaimableCoins += ms.coins || 0;
      }
      if (reached && claimed) {
        if (ms.titleId && HONOR_TITLES[ms.titleId]) unlockedTitles.push(ms.titleId);
        if (ms.buff) {
          for (const [k, v] of Object.entries(ms.buff)) {
            if (typeof buffs[k] === 'number') buffs[k] += v;
          }
        }
      }
      return { def: ms, reached, claimed, canClaim };
    });

    for (const ts of transStates) {
      if (ts.claimed && ts.def.titleId && HONOR_TITLES[ts.def.titleId]) {
        unlockedTitles.push(ts.def.titleId);
      }
    }

    for (const [k, maxVal] of Object.entries(BUFF_CAPS)) {
      buffs[k] = Math.max(0, Math.min(maxVal, Math.round(buffs[k] * 10000) / 10000));
    }

    return {
      totalStars,
      stageStars: ctx.stageStars || 0,
      tierStars,
      maxTierStars,
      tacticalStars,
      transStars,
      harvestStates,
      trackStates,
      tacticalStates,
      milestoneStates,
      transcendentUnlocked,
      transStates,
      unlockedTitles: [...new Set(unlockedTitles)],
      claimableCount,
      totalClaimableCoins,
      milestoneBuffs: buffs,
    };
  }

  TD.AchievementSystem = {
    TIER_META,
    REPEATABLE_HARVESTS,
    TIERED_ACHIEVEMENTS,
    TACTICAL_MISSIONS,
    STAR_MILESTONES,
    TRANSCENDENT_ACHIEVEMENTS,
    TRANSCENDENT_UNLOCK_STARS,
    HONOR_TITLES,
    BUFF_CAPS,
    getTitleDef,
    renderTitleBadgeHtml,
    computeState,
  };
})();
