/* ==========================================================================
   진안고원 수호대 — 5단계 성장형 업적 + 누적 별(★) 마일스톤 패스 + 초월 챌린지 + 명예 칭호
   - 기존 towerIcons.js / commanders.js / data.js 난이도 밸런스와 완전히 독립된 모듈
   - 영구 버프 어뷰징 방지를 위해 마일스톤 최대 상한선(BUFF_CAPS) 강제 클램핑 적용
   ========================================================================== */
(function () {
  const TD = (window.JinanTD = window.JinanTD || {});

  const TIER_META = [
    { tier: 1, name: '★1 브론즈', short: '브론즈', color: '#b4692c', bg: '#fdf2e9' },
    { tier: 2, name: '★2 실버', short: '실버', color: '#64748b', bg: '#f1f5f9' },
    { tier: 3, name: '★3 골드', short: '골드', color: '#d97706', bg: '#fef3c7' },
    { tier: 4, name: '★4 다이아', short: '다이아', color: '#0284c7', bg: '#e0f2fe' },
    { tier: 5, name: '★5 진안 마스터', short: '마스터', color: '#7c3aed', bg: '#f3e8ff' },
  ];

  // 10개 핵심 카테고리 × 5단계 성장형 업적 (총 50★ 획득 가능)
  const TIERED_ACHIEVEMENTS = [
    {
      id: 'kill_total',
      emoji: '⚔️',
      cat: '전투',
      name: '침입자 소탕가',
      unit: '마리',
      descFmt: (t) => `누적 침입자 ${t.toLocaleString()}마리 처치`,
      targets: [100, 500, 1500, 4000, 10000],
      rewards: [80, 150, 280, 480, 850],
      getValue: (ctx) => ctx.totalKills || 0,
    },
    {
      id: 'kill_boss',
      emoji: '👑',
      cat: '보스',
      name: '보스 슬레이어',
      unit: '회',
      descFmt: (t) => `중간·최종 보스 누적 ${t}회 격파`,
      targets: [1, 5, 15, 35, 80],
      rewards: [100, 180, 320, 550, 950],
      getValue: (ctx) => ctx.bossKills || 0,
    },
    {
      id: 'kill_special',
      emoji: '🛡️',
      cat: '상성',
      name: '특수 침입자 격파',
      unit: '마리',
      descFmt: (t) => `은신·납·비행·분열 적 누적 ${t.toLocaleString()}마리 처치`,
      targets: [40, 180, 500, 1200, 3000],
      rewards: [90, 170, 300, 500, 900],
      getValue: (ctx) => ctx.specialKills || 0,
    },
    {
      id: 'best_wave',
      emoji: '🌊',
      cat: '돌파',
      name: '고원 돌파 기록',
      unit: 'W',
      descFmt: (t) => `단일 게임 최고 ${t}웨이브 돌파`,
      targets: [10, 20, 30, 40, 55],
      rewards: [80, 160, 300, 550, 1000],
      getValue: (ctx) => ctx.bestWave || 0,
    },
    {
      id: 'stage_stars',
      emoji: '⭐',
      cat: '정복',
      name: '진안 별빛 수집가',
      unit: '★',
      descFmt: (t) => `스테이지 클리어 별 누적 ${t}개 수집`,
      targets: [3, 10, 22, 40, 65],
      rewards: [90, 180, 320, 560, 1000],
      getValue: (ctx) => ctx.stageStars || 0,
    },
    {
      id: 'map_clears',
      emoji: '🗺️',
      cat: '탐험',
      name: '진안 10경 정복자',
      unit: '곳',
      descFmt: (t) => `진안 관광지 스테이지 ${t}곳 이상 클리어`,
      targets: [1, 3, 5, 8, 10],
      rewards: [80, 160, 280, 450, 800],
      getValue: (ctx) => ctx.clearedMapsCount || 0,
    },
    {
      id: 'tower_collect',
      emoji: '🗼',
      cat: '수집',
      name: '특산물 도감 수집가',
      unit: '종',
      descFmt: (t) => `진안 특산물 타워 ${t}종 영구 해금`,
      targets: [7, 12, 18, 24, 30],
      rewards: [80, 150, 260, 450, 850],
      getValue: (ctx) => ctx.unlockedTowersCount || 0,
    },
    {
      id: 'master_lv6',
      emoji: '⬆️',
      cat: '숙련',
      name: '만렙 육성 장인',
      unit: '회',
      descFmt: (t) => `전투 중 타워 Lv.6 달성 누적 ${t}회`,
      targets: [3, 15, 40, 90, 200],
      rewards: [80, 160, 280, 480, 850],
      getValue: (ctx) => ctx.lv6Count || 0,
    },
    {
      id: 'master_evo',
      emoji: '✨',
      cat: '진화',
      name: '진화 연구가',
      unit: '회',
      descFmt: (t) => `타워 Lv.6 진화 누적 ${t}회 달성`,
      targets: [1, 5, 15, 35, 75],
      rewards: [90, 170, 300, 520, 900],
      getValue: (ctx) => ctx.evolutionsCount || 0,
    },
    {
      id: 'daily_clears',
      emoji: '📅',
      cat: '일일',
      name: '일일 도전 개근왕',
      unit: '회',
      descFmt: (t) => `일일 도전 누적 ${t}회 클리어`,
      targets: [1, 3, 7, 15, 30],
      rewards: [100, 200, 350, 600, 1100],
      getValue: (ctx) => ctx.dailyClears || 0,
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

  // 누적 별(★) 마일스톤 패스 트랙 (어뷰징 방지 상한선과 정확히 일치)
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

  // 초월 업적 (누적 별 ★75 달성 또는 기본 성장 업적 10종 모두 ★3 이상 시 해금)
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

  function computeState(ctx, savedProgress = {}) {
    const claimedTiers = (savedProgress && savedProgress.claimedTiers) || {};
    const claimedMilestones = new Set(Array.isArray(savedProgress && savedProgress.claimedMilestones) ? savedProgress.claimedMilestones : []);
    const claimedTrans = new Set(Array.isArray(savedProgress && savedProgress.claimedTrans) ? savedProgress.claimedTrans : []);

    let tierStars = 0;
    let claimableCount = 0;
    let allAtLeastTier3 = true;

    const trackStates = TIERED_ACHIEVEMENTS.map((tr) => {
      const val = Math.max(0, Number(tr.getValue(ctx)) || 0);
      const claimed = Math.max(0, Math.min(5, Math.floor(Number(claimedTiers[tr.id]) || 0)));
      tierStars += claimed;
      if (claimed < 3) allAtLeastTier3 = false;

      const isMastered = claimed >= 5;
      const nextTierIdx = Math.min(4, claimed); // 0..4
      const nextTarget = tr.targets[nextTierIdx];
      const nextReward = tr.rewards[nextTierIdx];
      const canClaim = !isMastered && val >= nextTarget;
      if (canClaim) claimableCount += 1;

      const pct = isMastered ? 100 : Math.min(100, Math.round((val / Math.max(1, nextTarget)) * 100));
      return {
        def: tr,
        value: val,
        claimedTier: claimed,
        isMastered,
        displayTierMeta: TIER_META[isMastered ? 4 : nextTierIdx],
        nextTarget,
        nextReward,
        canClaim,
        pct,
      };
    });

    let transStars = 0;
    const rawTotalBeforeTrans = (ctx.stageStars || 0) + tierStars;
    // 초월 업적 선계산 (이미 수령한 초월 별도 합산)
    for (const ta of TRANSCENDENT_ACHIEVEMENTS) {
      if (claimedTrans.has(ta.id)) transStars += ta.stars || 3;
    }

    const totalStars = rawTotalBeforeTrans + transStars;
    const transcendentUnlocked = totalStars >= TRANSCENDENT_UNLOCK_STARS || allAtLeastTier3;

    const transStates = TRANSCENDENT_ACHIEVEMENTS.map((ta) => {
      const claimed = claimedTrans.has(ta.id);
      const met = claimed || Boolean(ta.check(ctx));
      const canClaim = transcendentUnlocked && met && !claimed;
      if (canClaim) claimableCount += 1;
      return { def: ta, met, claimed, canClaim };
    });

    // 마일스톤 상태 & 엄격한 어뷰징 방지 버프 상한선 검증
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
      if (canClaim) claimableCount += 1;

      // 실제 달성(reached) + 수령(claimed) 양쪽을 모두 만족할 때만 영구 버프 & 칭호 인정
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

    // 최종 상한선 강제 클램핑 (로컬스토리지 조작 어뷰징 원천 차단)
    for (const [k, maxVal] of Object.entries(BUFF_CAPS)) {
      buffs[k] = Math.max(0, Math.min(maxVal, Math.round(buffs[k] * 10000) / 10000));
    }

    return {
      totalStars,
      stageStars: ctx.stageStars || 0,
      tierStars,
      transStars,
      trackStates,
      milestoneStates,
      transcendentUnlocked,
      transStates,
      unlockedTitles: [...new Set(unlockedTitles)],
      claimableCount,
      milestoneBuffs: buffs,
    };
  }

  TD.AchievementSystem = {
    TIER_META,
    TIERED_ACHIEVEMENTS,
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
