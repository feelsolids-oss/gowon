(function () {
  window.JinanTD = window.JinanTD || {};

  const TILE = 60;
  const COLS = 15;
  const ROWS = 10;

  // 회전교차로(로터리) 원형 호 웨이포인트 생성기 (화면 기준 반시계 방향: startDeg > endDeg)
  function buildRotaryArc(cx, cy, radius, startDeg, endDeg, stepDeg = 15) {
    const pts = [];
    const dir = endDeg >= startDeg ? 1 : -1;
    const total = Math.abs(endDeg - startDeg);
    const steps = Math.max(1, Math.round(total / stepDeg));
    for (let i = 0; i <= steps; i++) {
      const deg = startDeg + dir * (total * (i / steps));
      const rad = (deg * Math.PI) / 180;
      pts.push([
        Math.round((cx + Math.cos(rad) * radius) * 1000) / 1000,
        Math.round((cy + Math.sin(rad) * radius) * 1000) / 1000,
      ]);
    }
    return pts;
  }

  // 부드러운 3차 베지어 곡선 웨이포인트 샘플러 (로터리 진입·진출 곡선 동선용)
  function buildCubicBezier(p0, p1, p2, p3, steps = 10) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const x =
        mt * mt * mt * p0[0] +
        3 * mt * mt * t * p1[0] +
        3 * mt * t * t * p2[0] +
        t * t * t * p3[0];
      const y =
        mt * mt * mt * p0[1] +
        3 * mt * mt * t * p1[1] +
        3 * mt * t * t * p2[1] +
        t * t * t * p3[1];
      pts.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
    }
    return pts;
  }

  // 진안읍 중앙 로터리: Y자형 회전 합류 곡선 동선 (좌측 상단 & 우측 상단 → 중앙 로터리 반시계 합류 회전 → 하단 중앙 출구)
  const ROTARY_CX = 7;
  const ROTARY_CY = 4.5;
  const ROTARY_R = 1.9;
  const ROTARY_EXIT_CURVE = buildCubicBezier(
    [7.0, 6.4],
    [7.55, 7.2],
    [6.45, 8.05],
    [7.0, 8.9],
    8
  );

  // Path A (좌측 상단 입구 → 곡선 진입 → 로터리 200°→-270° 반시계 회전 → 하단 중앙 출구, 약 1,560px)
  const ROTARY_PATH_A = [
    ...buildCubicBezier([-0.3, 1.1], [2.5, 0.55], [5.65, 2.05], [5.215, 3.85], 10).slice(0, -1),
    ...buildRotaryArc(ROTARY_CX, ROTARY_CY, ROTARY_R, 200, -270, 12).slice(0, -1),
    ...ROTARY_EXIT_CURVE,
  ];

  // Path B (우측 상단 입구 → 곡선 진입 → 로터리 -75°→-630° 반시계 회전 → 하단 중앙 출구, 약 1,685px)
  const ROTARY_PATH_B = [
    ...buildCubicBezier([14.3, 1.3], [11.8, 1.1], [9.45, 2.75], [7.492, 2.665], 10).slice(0, -1),
    ...buildRotaryArc(ROTARY_CX, ROTARY_CY, ROTARY_R, -75, -630, 12).slice(0, -1),
    ...ROTARY_EXIT_CURVE,
  ];

  // 전북특별자치도 진안군 대표 관광지 3종 맵 (+ 고지대 Cliff 타일)
  const MAPS = {
    maisan: {
      id: 'maisan',
      name: '마이산 탑사 벚꽃길',
      subtitle: '암마이봉·수마이봉과 80여 기 돌탑의 신비',
      badge: '쉬움 · 추천',
      badgeClass: 'easy',
      icon: '⛰️',
      goalName: '마이산 천지탑',
      goalType: 'pagodaHouse',
      theme: {
        grassA: '#c4e79c',
        grassB: '#b9e090',
        pathOuter: '#9ecb76',
        pathBorder: '#e2c496',
        pathInner: '#f7e3be',
        petals: true,
      },
      startCoins: 170,
      startLives: 20,
      waypoints: [
        [-0.5, 2],
        [3, 2],
        [3, 7],
        [7, 7],
        [7, 2],
        [11, 2],
        [11, 7],
        [14, 7],
      ],
      cliffTiles: [
        [5, 3],
        [9, 4],
        [5, 6],
        [9, 6],
      ],
      // 마이산 탑사 지형 특화 명당 타일(총 3곳): 암봉 외곽 고지대 저격 명당 2곳 + 협곡 입구 초입 수호 명당 1곳
      specialSpots: [
        { col: 5, row: 1, type: 'sniper', name: '고지대 저격 명당', icon: '🔭', rangeBonus: 0.25, fireRateBonus: 0, damageBonus: 0, desc: '사거리 +25%', shortLabel: '사거리+25%' },
        { col: 9, row: 1, type: 'sniper', name: '고지대 저격 명당', icon: '🔭', rangeBonus: 0.25, fireRateBonus: 0, damageBonus: 0, desc: '사거리 +25%', shortLabel: '사거리+25%' },
        { col: 2, row: 3, type: 'guardian', name: '수호 명당', icon: '🛡️', rangeBonus: 0, fireRateBonus: 0, damageBonus: 0, splashBonus: 0.15, desc: '범위/스플래시 반경 +15%', shortLabel: '스플+15%' },
      ],
      // 골드 개척 장애물 2곳: 협곡 양쪽 길을 동시에 타격하는 핵심 교차 코너 무너진 바위 더미 (각 450G)
      clearableObstacles: [
        {
          id: 'maisan_boulder_west',
          col: 5,
          row: 5,
          theme: 'boulder',
          icon: '🪨',
          name: '무너진 바위 더미 (서쪽 협곡)',
          clearCost: 450,
          desc: '바위 더미를 철거하면 서쪽 굽이 협곡 양쪽 길을 동시에 타격하는 핵심 교차 배치 구역이 열립니다!',
        },
        {
          id: 'maisan_boulder_east',
          col: 9,
          row: 3,
          theme: 'boulder',
          icon: '🪨',
          name: '무너진 바위 더미 (동쪽 협곡)',
          clearCost: 450,
          desc: '바위 더미를 철거하면 동쪽 굽이 협곡 양쪽 길을 동시에 타격하는 핵심 교차 배치 구역이 열립니다!',
        },
      ],
      pondTiles: [],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['cherry', 'pagoda', 'peak'],
      decor: [
        { type: 'peak', col: 6, row: 0 },
        { type: 'peak', col: 7, row: 0 },
        { type: 'peak', col: 8, row: 0 },
        { type: 'cherry', col: 1, row: 0 },
        { type: 'cherry', col: 4, row: 0 },
        { type: 'cherry', col: 13, row: 1 },
        { type: 'cherry', col: 0, row: 8 },
        { type: 'cherry', col: 10, row: 9 },
        { type: 'pagoda', col: 5, row: 4 },
        { type: 'pagoda', col: 9, row: 5 },
        { type: 'flower', col: 2, row: 4, color: '#ff9eb8' },
        { type: 'flower', col: 5, row: 9, color: '#ffd166' },
        { type: 'flower', col: 13, row: 4, color: '#ff9eb8' },
        { type: 'flower', col: 0, row: 4, color: '#fff3a8' },
        { type: 'flower', col: 13, row: 9, color: '#ffb3c6' },
      ],
    },
    yongdam: {
      id: 'yongdam',
      name: '용담호 & 메타세쿼이아길',
      subtitle: '푸른 용담호반과 사계절 낭만 가로수길',
      badge: '보통 · 전략',
      badgeClass: 'normal',
      icon: '🌊',
      goalName: '진안홍삼스파',
      goalType: 'spaHouse',
      theme: {
        grassA: '#b8e39a',
        grassB: '#aedb8e',
        pathOuter: '#93c375',
        pathBorder: '#d9be95',
        pathInner: '#f3dec0',
        petals: false,
      },
      startCoins: 185,
      startLives: 20,
      waypoints: [
        [-0.5, 1],
        [11, 1],
        [11, 7],
        [4, 7],
        [4, 3],
        [1, 3],
        [1, 8],
        [14, 8],
      ],
      cliffTiles: [
        [6, 2],
        [8, 2],
        [3, 5],
        [10, 4],
      ],
      // 용담호 수변 곡선 특화 명당 타일(총 4곳): 호수 안쪽 돌출 전망대 2곳 + 수변 직선 구간 옆 연사 명당 2곳
      specialSpots: [
        { col: 5, row: 4, type: 'mist', name: '물안개 제어 명당', icon: '🌊', rangeBonus: 0, fireRateBonus: 0.10, damageBonus: 0, debuffDurationBonus: 0.20, desc: '디버프·감속 지속 +20% · 공속 +10%', shortLabel: '지속+20·공+10' },
        { col: 9, row: 5, type: 'mist', name: '물안개 제어 명당', icon: '🌊', rangeBonus: 0, fireRateBonus: 0.10, damageBonus: 0, debuffDurationBonus: 0.20, desc: '디버프·감속 지속 +20% · 공속 +10%', shortLabel: '지속+20·공+10' },
        { col: 2, row: 2, type: 'rapid', name: '연사 명당', icon: '⚡', rangeBonus: 0, fireRateBonus: 0.15, damageBonus: 0, desc: '공격속도 +15%', shortLabel: '공속+15%' },
        { col: 12, row: 3, type: 'rapid', name: '연사 명당', icon: '⚡', rangeBonus: 0, fireRateBonus: 0.15, damageBonus: 0, desc: '공격속도 +15%', shortLabel: '공속+15%' },
      ],
      // 골드 개척 장애물 1곳: 호수 안쪽 커브 반도 수변 갈대밭 & 부표 구역 (700G 개척 시 나무 데크 명당 개방)
      clearableObstacles: [
        {
          id: 'yongdam_reeds_peninsula',
          col: 7,
          row: 6,
          theme: 'reeds',
          icon: '🌾',
          name: '수변 갈대밭 & 부표 구역',
          clearCost: 700,
          rewardSpot: {
            col: 7,
            row: 6,
            type: 'deck',
            woodenDeck: true,
            name: '수변 데크 명당',
            icon: '🪵',
            rangeBonus: 0.15,
            fireRateBonus: 0,
            damageBonus: 0.15,
            desc: '사거리 +15% · 공격력 +15%',
            shortLabel: '사+15·공+15',
          },
        },
      ],
      pondTiles: [
        [6, 4], [7, 4], [8, 4],
        [6, 5], [7, 5], [8, 5],
      ],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['meta'],
      decor: [
        { type: 'meta', col: 1, row: 0 },
        { type: 'meta', col: 4, row: 0 },
        { type: 'meta', col: 8, row: 0 },
        { type: 'meta', col: 13, row: 0 },
        { type: 'meta', col: 14, row: 2 },
        { type: 'meta', col: 0, row: 5 },
        { type: 'meta', col: 13, row: 5 },
        { type: 'bush', col: 2, row: 9 },
        { type: 'bush', col: 9, row: 9 },
        { type: 'flower', col: 5, row: 2, color: '#ffa372' },
        { type: 'flower', col: 9, row: 2, color: '#ffd166' },
        { type: 'flower', col: 13, row: 6, color: '#c4a6ff' },
        { type: 'flower', col: 6, row: 9, color: '#ff9b71' },
      ],
    },
    unilam: {
      id: 'unilam',
      name: '운일암반일암 & 구봉산',
      subtitle: '주자천 계곡과 짜릿한 구름다리 협곡',
      badge: '도전 · 고원',
      badgeClass: 'hard',
      icon: '🌉',
      goalName: '진안고원 장터',
      goalType: 'marketHouse',
      theme: {
        grassA: '#b2dd9c',
        grassB: '#a7d490',
        pathOuter: '#8db87b',
        pathBorder: '#cbb494',
        pathInner: '#ebd8bc',
        petals: false,
      },
      startCoins: 200,
      startLives: 20,
      waypoints: [
        [-0.5, 2],
        [12, 2],
        [12, 5],
        [2, 5],
        [2, 8],
        [14, 8],
      ],
      cliffTiles: [
        [5, 3],
        [9, 3],
        [5, 6],
        [9, 6],
      ],
      // 운일암반일암 계곡 특화 명당 타일(총 3곳): 계곡 절벽 위 저격 명당 2곳 + 중앙 구름다리(운교) 인근 집중 포화 명당 1곳
      specialSpots: [
        { col: 3, row: 1, type: 'sniper', name: '절벽 저격 명당', icon: '🔭', rangeBonus: 0.20, singleDamageBonus: 0.15, fireRateBonus: 0, damageBonus: 0, desc: '사거리 +20% · 단일 공격력 +15%', shortLabel: '사+20·단+15' },
        { col: 11, row: 6, type: 'sniper', name: '절벽 저격 명당', icon: '🔭', rangeBonus: 0.20, singleDamageBonus: 0.15, fireRateBonus: 0, damageBonus: 0, desc: '사거리 +20% · 단일 공격력 +15%', shortLabel: '사+20·단+15' },
        { col: 6, row: 4, type: 'rapid', name: '집중 포화 명당', icon: '⚡', rangeBonus: 0, fireRateBonus: 0.20, damageBonus: 0, desc: '공격속도 +20%', shortLabel: '공속+20%' },
      ],
      // 골드 개척 장애물 3곳(개척 중심 계곡 맵): 초입 바위(400G), 중류 바위(550G), 합류점 거대 바위(750G -> 범위 피해 +15% 암반 명당)
      clearableObstacles: [
        {
          id: 'unilam_rock_entry',
          col: 3,
          row: 3,
          theme: 'boulder',
          icon: '🪨',
          clearedBedrock: true,
          name: '계곡 초입 거대 바위',
          clearCost: 400,
          desc: '거대 바위를 깨뜨리면 초입 계곡과 중류 경로를 내려다보는 평탄한 암반 타일이 열립니다!',
        },
        {
          id: 'unilam_rock_mid',
          col: 10,
          row: 4,
          theme: 'boulder',
          icon: '🪨',
          clearedBedrock: true,
          name: '계곡 중류 거대 바위',
          clearCost: 550,
          desc: '거대 바위를 깨뜨리면 동쪽 꺾임과 중류 협곡을 동시에 겨냥하는 평탄한 암반 타일이 열립니다!',
        },
        {
          id: 'unilam_rock_confluence',
          col: 6,
          row: 7,
          theme: 'boulder',
          icon: '🪨',
          clearedBedrock: true,
          name: '합류점 거대 바위',
          clearCost: 750,
          rewardSpot: {
            col: 6,
            row: 7,
            type: 'blast',
            flatBedrock: true,
            name: '계곡 폭파 암반 명당',
            icon: '💥',
            rangeBonus: 0,
            fireRateBonus: 0,
            damageBonus: 0,
            aoeDamageBonus: 0.15,
            desc: '범위 피해 +15%',
            shortLabel: '범위딜+15%',
          },
        },
      ],
      pondTiles: [],
      streamCol: 7,
      bridgeRows: [2, 5, 8],
      blockedDecorTypes: ['rock', 'pine'],
      decor: [
        { type: 'rock', col: 2, row: 0 },
        { type: 'rock', col: 5, row: 0 },
        { type: 'rock', col: 9, row: 0 },
        { type: 'rock', col: 13, row: 1 },
        { type: 'rock', col: 13, row: 3 },
        { type: 'rock', col: 0, row: 4 },
        { type: 'rock', col: 0, row: 6 },
        { type: 'rock', col: 14, row: 6 },
        { type: 'rock', col: 4, row: 9 },
        { type: 'rock', col: 10, row: 9 },
        { type: 'pine', col: 1, row: 0 },
        { type: 'pine', col: 11, row: 0 },
        { type: 'pine', col: 14, row: 4 },
        { type: 'pine', col: 0, row: 9 },
        { type: 'pine', col: 12, row: 9 },
        { type: 'flower', col: 4, row: 3, color: '#ffd166' },
        { type: 'flower', col: 10, row: 3, color: '#ff8da1' },
      ],
    },
    gubong: {
      id: 'gubong',
      name: '구봉산 능선길',
      subtitle: '아홉 암봉 능선과 구름 위의 고지대 요새',
      badge: '보통 · 고지대',
      badgeClass: 'normal',
      icon: '🏔️',
      goalName: '구봉산 구름다리',
      goalType: 'pagodaHouse',
      theme: {
        grassA: '#b4d9b0',
        grassB: '#a8cfa4',
        pathOuter: '#84a889',
        pathBorder: '#c4b8a4',
        pathInner: '#e6ded0',
        petals: false,
        mist: true,
      },
      startCoins: 185,
      startLives: 20,
      waypoints: [
        [-0.5, 8],
        [2, 8],
        [2, 2],
        [5, 2],
        [5, 6],
        [9, 6],
        [9, 1],
        [12, 1],
        [12, 7],
        [14, 7],
      ],
      cliffTiles: [
        [3, 4], [4, 4],
        [7, 3], [7, 4],
        [10, 4], [11, 4],
      ],
      // 구봉산 능선길 특화 명당 타일(총 3곳): 양쪽 봉우리 정상 2곳 + 출렁다리 합류 직후 다리 수호 명당 1곳
      specialSpots: [
        { col: 3, row: 3, type: 'sniper', name: '봉우리 전망 명당', icon: '🏔️', rangeBonus: 0.25, fireRateBonus: 0, damageBonus: 0, desc: '사거리 +25%', shortLabel: '사거리+25%' },
        { col: 10, row: 2, type: 'sniper', name: '봉우리 전망 명당', icon: '🏔️', rangeBonus: 0.25, fireRateBonus: 0, damageBonus: 0, desc: '사거리 +25%', shortLabel: '사거리+25%' },
        { col: 10, row: 7, type: 'power', name: '다리 수호 명당', icon: '⚔️', rangeBonus: 0, fireRateBonus: 0, damageBonus: 0.20, desc: '공격력 +20%', shortLabel: '공격+20%' },
      ],
      // 골드 개척 장애물 1곳: 출렁다리 바로 옆 양쪽 능선 교차 핵심 자리 안개 낀 암석 지대 (850G -> 초소 발판 + 공+15%·사+15%)
      clearableObstacles: [
        {
          id: 'gubong_misty_rock',
          col: 7,
          row: 5,
          theme: 'misty_rock',
          icon: '🌫️',
          name: '안개 낀 암석 지대',
          clearCost: 850,
          rewardSpot: {
            col: 7,
            row: 5,
            type: 'outpost',
            outpostPad: true,
            name: '교량 초소 명당',
            icon: '🗼',
            rangeBonus: 0.15,
            fireRateBonus: 0,
            damageBonus: 0.15,
            desc: '공격력 +15% · 사거리 +15%',
            shortLabel: '공+15·사+15',
          },
        },
      ],
      pondTiles: [],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['rock', 'pine'],
      decor: [
        { type: 'rock', col: 0, row: 1 },
        { type: 'rock', col: 6, row: 0 },
        { type: 'rock', col: 14, row: 2 },
        { type: 'rock', col: 7, row: 9 },
        { type: 'pine', col: 1, row: 0 },
        { type: 'pine', col: 4, row: 0 },
        { type: 'pine', col: 13, row: 0 },
        { type: 'pine', col: 0, row: 5 },
        { type: 'pine', col: 10, row: 9 },
        { type: 'flower', col: 3, row: 7, color: '#a8d8ff' },
        { type: 'flower', col: 8, row: 8, color: '#fff3a8' },
      ],
    },
    cheonhwangsa: {
      id: 'cheonhwangsa',
      name: '천황사 숲길',
      subtitle: '천년 전나무 숲이 감싸는 고요한 산사 오솔길',
      badge: '쉬움 · 숲길',
      badgeClass: 'easy',
      icon: '🌲',
      goalName: '천황사 대웅전',
      goalType: 'pagodaHouse',
      theme: {
        grassA: '#9ed18d',
        grassB: '#93c782',
        pathOuter: '#73a667',
        pathBorder: '#cbb594',
        pathInner: '#eadbc2',
        petals: false,
      },
      startCoins: 175,
      startLives: 20,
      waypoints: [
        [-0.5, 4],
        [3, 4],
        [3, 1],
        [11, 1],
        [11, 4],
        [6, 4],
        [6, 8],
        [14, 8],
      ],
      cliffTiles: [
        [4, 2], [9, 2],
        [4, 6], [9, 6],
      ],
      pondTiles: [],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['pine', 'pagoda'],
      decor: [
        { type: 'pine', col: 0, row: 0 },
        { type: 'pine', col: 1, row: 1 },
        { type: 'pine', col: 13, row: 0 },
        { type: 'pine', col: 14, row: 2 },
        { type: 'pine', col: 0, row: 7 },
        { type: 'pine', col: 2, row: 9 },
        { type: 'pine', col: 13, row: 5 },
        { type: 'pagoda', col: 7, row: 2 },
        { type: 'bush', col: 1, row: 6 },
        { type: 'bush', col: 10, row: 6 },
        { type: 'flower', col: 5, row: 3, color: '#fff0a6' },
        { type: 'flower', col: 8, row: 5, color: '#c4f0c5' },
      ],
    },
    jucheon: {
      id: 'jucheon',
      name: '주천생태공원',
      subtitle: '연꽃 연못과 습지 데크가 어우러진 청정 생태원',
      badge: '쉬움 · 수변',
      badgeClass: 'easy',
      icon: '🪷',
      goalName: '생태관찰 쉼터',
      goalType: 'marketHouse',
      theme: {
        grassA: '#bce8a7',
        grassB: '#b0df9b',
        pathOuter: '#8ec483',
        pathBorder: '#d2b48c',
        pathInner: '#f2e0c2',
        petals: false,
      },
      startCoins: 175,
      startLives: 20,
      waypoints: [
        [-0.5, 1],
        [4, 1],
        [4, 8],
        [8, 8],
        [8, 2],
        [12, 2],
        [12, 6],
        [14, 6],
      ],
      cliffTiles: [
        [6, 4], [6, 5],
        [10, 4], [10, 5],
      ],
      pondTiles: [
        [1, 4], [2, 4],
        [1, 5], [2, 5],
      ],
      pondLabel: '생태연못',
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['meta'],
      decor: [
        { type: 'meta', col: 0, row: 8 },
        { type: 'meta', col: 6, row: 0 },
        { type: 'meta', col: 10, row: 0 },
        { type: 'meta', col: 14, row: 1 },
        { type: 'meta', col: 13, row: 9 },
        { type: 'bush', col: 0, row: 3 },
        { type: 'bush', col: 6, row: 9 },
        { type: 'bush', col: 10, row: 8 },
        { type: 'flower', col: 3, row: 3, color: '#ff9fc2' },
        { type: 'flower', col: 5, row: 2, color: '#ffd166' },
        { type: 'flower', col: 10, row: 7, color: '#ff9fc2' },
      ],
    },
    scissors: {
      id: 'scissors',
      name: '가위박물관 일대',
      subtitle: '가위 날처럼 날카롭게 꺾이는 용담 공예 광장',
      badge: '보통 · 전략',
      badgeClass: 'normal',
      icon: '✂️',
      goalName: '진안 가위박물관',
      goalType: 'marketHouse',
      theme: {
        grassA: '#d4dfb3',
        grassB: '#c9d6a6',
        pathOuter: '#a9b388',
        pathBorder: '#c9a97e',
        pathInner: '#f0dec2',
        petals: false,
      },
      startCoins: 185,
      startLives: 20,
      waypoints: [
        [-0.5, 2],
        [6, 2],
        [6, 4],
        [2, 4],
        [2, 8],
        [9, 8],
        [9, 5],
        [13, 5],
        [13, 2],
        [14, 2],
      ],
      cliffTiles: [
        [4, 6], [7, 6],
        [11, 3], [11, 7],
      ],
      pondTiles: [],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['rock', 'cherry'],
      decor: [
        { type: 'rock', col: 8, row: 1 },
        { type: 'rock', col: 0, row: 6 },
        { type: 'rock', col: 14, row: 8 },
        { type: 'cherry', col: 3, row: 0 },
        { type: 'cherry', col: 10, row: 0 },
        { type: 'cherry', col: 6, row: 9 },
        { type: 'bush', col: 0, row: 0 },
        { type: 'bush', col: 11, row: 9 },
        { type: 'flower', col: 4, row: 3, color: '#ff9b71' },
        { type: 'flower', col: 11, row: 6, color: '#ffd166' },
      ],
    },
    demisaem: {
      id: 'demisaem',
      name: '데미샘 고원길',
      subtitle: '섬진강 발원지 청정 계곡을 따라 이어지는 고원길',
      badge: '도전 · 원천',
      badgeClass: 'hard',
      icon: '💧',
      goalName: '섬진강 발원지 데미샘',
      goalType: 'spaHouse',
      theme: {
        grassA: '#a7dbb5',
        grassB: '#9cd2aa',
        pathOuter: '#7cb593',
        pathBorder: '#bfae96',
        pathInner: '#e6dbc8',
        petals: false,
        mist: true,
      },
      startCoins: 195,
      startLives: 20,
      waypoints: [
        [-0.5, 7],
        [3, 7],
        [3, 2],
        [8, 2],
        [8, 7],
        [11, 7],
        [11, 3],
        [14, 3],
      ],
      cliffTiles: [
        [1, 4], [6, 4],
        [9, 5], [13, 5],
      ],
      // 데미샘 원시림·발원지 특화 명당 타일(총 4곳): 샘물 발원지 근처 청정 샘물 명당 2곳 + 숲길 합류 지점 숲지기 명당 2곳
      specialSpots: [
        { col: 4, row: 3, type: 'spring', name: '청정 샘물 명당', icon: '💧', rangeBonus: 0, fireRateBonus: 0.15, damageBonus: 0, specialEfficiencyBonus: 0.15, desc: '공격속도 +15% · 특수능력 효율 +15%', shortLabel: '공+15·특+15' },
        { col: 12, row: 2, type: 'spring', name: '청정 샘물 명당', icon: '💧', rangeBonus: 0, fireRateBonus: 0.15, damageBonus: 0, specialEfficiencyBonus: 0.15, desc: '공격속도 +15% · 특수능력 효율 +15%', shortLabel: '공+15·특+15' },
        { col: 2, row: 6, type: 'forest', name: '숲지기 명당', icon: '🌲', rangeBonus: 0, fireRateBonus: 0, damageBonus: 0.15, desc: '공격력 +15%', shortLabel: '공격+15%' },
        { col: 9, row: 8, type: 'forest', name: '숲지기 명당', icon: '🌲', rangeBonus: 0, fireRateBonus: 0, damageBonus: 0.15, desc: '공격력 +15%', shortLabel: '공격+15%' },
      ],
      // 골드 개척 장애물 2곳: 갈래길 중앙 삼각지대 이끼 낀 고목 그루터기 (각 600G, 개척 시 기지 체력 +5% 청정수 회복)
      clearableObstacles: [
        {
          id: 'demisaem_stump_west',
          col: 6,
          row: 6,
          theme: 'mossy_stump',
          icon: '🪵',
          name: '이끼 낀 고목 그루터기 (서쪽 삼각지대)',
          clearCost: 600,
          healBasePct: 0.05,
          desc: '그루터기를 제거하면 세 갈래 길을 동시에 견제하는 자리가 열리고, 청정수가 솟아 기지 체력을 +5% 회복합니다!',
        },
        {
          id: 'demisaem_stump_east',
          col: 10,
          row: 4,
          theme: 'mossy_stump',
          icon: '🪵',
          name: '이끼 낀 고목 그루터기 (동쪽 삼각지대)',
          clearCost: 600,
          healBasePct: 0.05,
          desc: '그루터기를 제거하면 세 갈래 길을 동시에 견제하는 자리가 열리고, 청정수가 솟아 기지 체력을 +5% 회복합니다!',
        },
      ],
      pondTiles: [],
      streamCol: 5,
      bridgeRows: [2],
      blockedDecorTypes: ['pine', 'rock'],
      decor: [
        { type: 'pine', col: 0, row: 0 },
        { type: 'pine', col: 2, row: 0 },
        { type: 'pine', col: 10, row: 0 },
        { type: 'pine', col: 14, row: 0 },
        { type: 'pine', col: 0, row: 9 },
        { type: 'pine', col: 13, row: 9 },
        { type: 'rock', col: 6, row: 0 },
        { type: 'rock', col: 7, row: 9 },
        { type: 'rock', col: 14, row: 7 },
        { type: 'flower', col: 2, row: 5, color: '#8ce0ff' },
        { type: 'flower', col: 9, row: 4, color: '#fff3a8' },
      ],
    },
    moraejae: {
      id: 'moraejae',
      name: '모래재 고갯길',
      subtitle: '붉은 단풍이 흩날리는 굽이굽이 고갯마루',
      badge: '도전 · 단풍',
      badgeClass: 'hard',
      icon: '🍂',
      goalName: '모래재 정상 휴게소',
      goalType: 'marketHouse',
      theme: {
        grassA: '#d4cfa0',
        grassB: '#c8c393',
        pathOuter: '#ad9c72',
        pathBorder: '#c48f65',
        pathInner: '#edd0b0',
        petals: false,
        autumnLeaves: true,
      },
      startCoins: 200,
      startLives: 20,
      waypoints: [
        [-0.5, 1],
        [2, 1],
        [2, 5],
        [7, 5],
        [7, 1],
        [12, 1],
        [12, 8],
        [14, 8],
      ],
      cliffTiles: [
        [4, 3], [9, 3],
        [5, 7], [10, 6],
      ],
      // 부귀 모래재 메타세쿼이아길 명당 타일(총 4곳): 양끝단 관통·장거리 명당 2곳 + 도로 중앙 측면 저지선 명당 2곳
      specialSpots: [
        { col: 1, row: 3, type: 'pierce_long', name: '관통·장거리 명당', icon: '🏹', rangeBonus: 0.20, damageBonus: 0.15, fireRateBonus: 0, desc: '사거리 +20% · 공격력 +15%', shortLabel: '사+20·공+15' },
        { col: 13, row: 5, type: 'pierce_long', name: '관통·장거리 명당', icon: '🏹', rangeBonus: 0.20, damageBonus: 0.15, fireRateBonus: 0, desc: '사거리 +20% · 공격력 +15%', shortLabel: '사+20·공+15' },
        { col: 6, row: 3, type: 'stopline', name: '저지선 명당', icon: '❄️', rangeBonus: 0, damageBonus: 0, fireRateBonus: 0.15, ccEfficiencyBonus: 0.15, desc: '공격속도 +15% · 감속/스턴 효율 +15%', shortLabel: '공+15·CC+15' },
        { col: 11, row: 3, type: 'stopline', name: '저지선 명당', icon: '❄️', rangeBonus: 0, damageBonus: 0, fireRateBonus: 0.15, ccEfficiencyBonus: 0.15, desc: '공격속도 +15% · 감속/스턴 효율 +15%', shortLabel: '공+15·CC+15' },
      ],
      // 골드 개척 장애물 2곳: 왕복 차선 사이 중앙분리 화단 쓰러진 고목 & 낙엽 더미 (각 650G -> 가로수 그늘 공속 +10%)
      clearableObstacles: [
        {
          id: 'moraejae_tree_west',
          col: 4,
          row: 4,
          theme: 'fallen_tree',
          autumnLeaves: true,
          icon: '🪵',
          name: '쓰러진 고목 & 낙엽 더미 (서쪽 화단)',
          clearCost: 650,
          rewardSpot: {
            col: 4,
            row: 4,
            type: 'shade',
            name: '가로수 그늘 명당',
            icon: '🍂',
            rangeBonus: 0,
            damageBonus: 0,
            fireRateBonus: 0.10,
            desc: '공격속도 +10%',
            shortLabel: '그늘+10%',
          },
        },
        {
          id: 'moraejae_tree_east',
          col: 9,
          row: 5,
          theme: 'fallen_tree',
          autumnLeaves: true,
          icon: '🪵',
          name: '쓰러진 고목 & 낙엽 더미 (동쪽 화단)',
          clearCost: 650,
          rewardSpot: {
            col: 9,
            row: 5,
            type: 'shade',
            name: '가로수 그늘 명당',
            icon: '🍂',
            rangeBonus: 0,
            damageBonus: 0,
            fireRateBonus: 0.10,
            desc: '공격속도 +10%',
            shortLabel: '그늘+10%',
          },
        },
      ],
      pondTiles: [],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['meta', 'rock'],
      decor: [
        { type: 'meta', col: 4, row: 0 },
        { type: 'meta', col: 9, row: 0 },
        { type: 'meta', col: 14, row: 0 },
        { type: 'meta', col: 0, row: 4 },
        { type: 'meta', col: 14, row: 4 },
        { type: 'meta', col: 1, row: 9 },
        { type: 'meta', col: 8, row: 9 },
        { type: 'rock', col: 0, row: 7 },
        { type: 'rock', col: 10, row: 9 },
        { type: 'flower', col: 3, row: 7, color: '#ff8a4c' },
        { type: 'flower', col: 9, row: 4, color: '#ffd166' },
      ],
    },
    crossroads: {
      id: 'crossroads',
      name: '진안읍 중앙 로터리',
      subtitle: 'Y자형 회전교차로 합류 동선 · 중앙 교통섬을 중심으로 반시계 회전!',
      badge: '특수 · 로터리',
      badgeClass: 'special',
      icon: '🔄',
      goalName: '진안군청 수호본부',
      goalType: 'marketHouse',
      isCrossroads: true,
      isRotary: true,
      crossroadsCenter: [7, 4.5],
      rotaryRadius: 1.9,
      theme: {
        grassA: '#bddc9a',
        grassB: '#b2d38e',
        pathOuter: '#8fa37c',
        pathBorder: '#b8b2a6',
        pathInner: '#e3ded4',
        petals: false,
      },
      startCoins: 210,
      startLives: 20,
      // Path A(좌측 상단→중앙 로터리 반시계 회전→하단 출구) & Path B(우측 상단→중앙 로터리 반시계 회전→하단 출구)
      paths: [ROTARY_PATH_A, ROTARY_PATH_B],
      waypoints: ROTARY_PATH_A,
      // 중앙 원형 교통섬 내부 360° 화력 집중 명당 고지대 4칸
      cliffTiles: [
        [6, 4], [8, 4],
        [6, 5], [8, 5],
      ],
      // 병과 맞춤형 명당 타일(특수 스팟, 총 3곳): 외곽 고지대 저격 명당 2곳 + 로터리 합류 안쪽 코너 화력 명당 1곳
      specialSpots: [
        { col: 2, row: 5, type: 'sniper', name: '저격 명당', icon: '🔭', rangeBonus: 0.20, singleDamageBonus: 0.15, fireRateBonus: 0, damageBonus: 0, desc: '사거리 +20% · 단일 공격력 +15%', shortLabel: '사+20·단+15' },
        { col: 12, row: 5, type: 'sniper', name: '저격 명당', icon: '🔭', rangeBonus: 0.20, singleDamageBonus: 0.15, fireRateBonus: 0, damageBonus: 0, desc: '사거리 +20% · 단일 공격력 +15%', shortLabel: '사+20·단+15' },
        { col: 5, row: 7, type: 'rapid', name: '화력 명당', icon: '⚡', rangeBonus: 0, fireRateBonus: 0.15, damageBonus: 0, desc: '공격속도 +15%', shortLabel: '공속+15%' },
      ],
      // 골드로 개척하는 중앙 로터리 화단 조형물 장애물 (600G 철거 시 중앙 특설 명당 오픈)
      clearableObstacles: [
        {
          id: 'rotary_center_garden',
          col: 7,
          row: 4,
          theme: 'rotary',
          icon: '🌺',
          name: '중앙 로터리 화단 조형물',
          clearCost: 600,
          rewardSpot: {
            col: 7,
            row: 4,
            type: 'royal',
            name: '중앙 특설 명당',
            icon: '👑',
            rangeBonus: 0.10,
            fireRateBonus: 0,
            damageBonus: 0.10,
            desc: '사거리 +10% · 공격력 +10%',
            shortLabel: '사+10·공+10',
          },
        },
      ],
      pondTiles: [],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['cherry', 'pine', 'rock'],
      decor: [
        { type: 'cherry', col: 0, row: 4 },
        { type: 'cherry', col: 14, row: 4 },
        { type: 'pine', col: 0, row: 9 },
        { type: 'pine', col: 14, row: 9 },
        { type: 'rock', col: 1, row: 6 },
        { type: 'rock', col: 13, row: 6 },
        { type: 'bush', col: 4, row: 8 },
        { type: 'bush', col: 10, row: 8 },
        { type: 'flower', col: 3, row: 7, color: '#ffd166' },
        { type: 'flower', col: 11, row: 7, color: '#ff9eb8' },
      ],
    },
    ginsengfield: {
      id: 'ginsengfield',
      name: '진안 홍삼밭 해가림길',
      subtitle: '검은 해가림막 이랑 사이로 지그재그로 꺾이는 진안 특산 홍삼 농원',
      badge: '보통 · 홍삼밭',
      badgeClass: 'normal',
      icon: '🌿',
      goalName: '진안 홍삼 건조장',
      goalType: 'marketHouse',
      theme: {
        grassA: '#b8d98c',
        grassB: '#accf80',
        pathOuter: '#93b66c',
        pathBorder: '#b88f64',
        pathInner: '#dfc49c',
        petals: false,
      },
      startCoins: 190,
      startLives: 20,
      // 해가림막 이랑 사이를 3줄 지그재그로 꺾어 내려가는 동선 (row 2 -> row 4 -> row 6 -> 출구 row 8)
      waypoints: [
        [-0.5, 2],
        [12, 2],
        [12, 4],
        [2, 4],
        [2, 6],
        [12, 6],
        [12, 8],
        [14, 8],
      ],
      cliffTiles: [
        [3, 1],
        [10, 1],
        [4, 7],
        [9, 7],
      ],
      // 홍삼밭 특화 명당 타일(총 3곳): 밭 중앙 통로 옆 원기충전 명당 2곳 + 출구 앞 방어선 수성 명당 1곳
      specialSpots: [
        { col: 4, row: 3, type: 'vitality', name: '원기충전 명당', icon: '❤️‍🔥', rangeBonus: 0, fireRateBonus: 0, damageBonus: 0.15, skillCooldownBonus: 0.10, desc: '공격력 +15% · 스킬·특수공격 쿨 -10%', shortLabel: '공+15·쿨-10' },
        { col: 9, row: 5, type: 'vitality', name: '원기충전 명당', icon: '❤️‍🔥', rangeBonus: 0, fireRateBonus: 0, damageBonus: 0.15, skillCooldownBonus: 0.10, desc: '공격력 +15% · 스킬·특수공격 쿨 -10%', shortLabel: '공+15·쿨-10' },
        { col: 13, row: 7, type: 'fortress', name: '수성 명당', icon: '🏰', rangeBonus: 0, fireRateBonus: 0, damageBonus: 0, bossDamageBonus: 0.20, desc: '보스 대상 추가 피해 +20%', shortLabel: '보스+20%' },
      ],
      // 골드 개척 장애물 2곳: 지그재그 3줄이 동시에 닿는 정중앙 골목 오래된 해가림막 자재 더미 (500G / 800G)
      clearableObstacles: [
        {
          id: 'ginseng_shade_pile_1',
          col: 6,
          row: 3,
          theme: 'shade_pile',
          icon: '🪵',
          name: '오래된 해가림막 자재 더미 (상단 골목)',
          clearCost: 500,
          desc: '자재 더미를 치우면 지그재그 3줄을 동시에 겨냥하는 중앙 골목 배치 자리가 열립니다!',
        },
        {
          id: 'ginseng_shade_pile_2',
          col: 8,
          row: 5,
          theme: 'shade_pile',
          icon: '🪵',
          name: '오래된 해가림막 자재 더미 (핵심 골목)',
          clearCost: 800,
          rewardSpot: {
            col: 8,
            row: 5,
            type: 'premium_ginseng',
            name: '특등 홍삼 명당',
            icon: '🌟',
            rangeBonus: 0,
            fireRateBonus: 0,
            damageBonus: 0,
            adjacentFireRateBuff: 0.05,
            desc: '주변 1칸 내 아군 타워 공격속도 +5%',
            shortLabel: '주변공속+5%',
          },
        },
      ],
      pondTiles: [],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['pine', 'rock'],
      decor: [
        { type: 'pine', col: 0, row: 0 },
        { type: 'pine', col: 14, row: 0 },
        { type: 'pine', col: 0, row: 9 },
        { type: 'pine', col: 14, row: 5 },
        { type: 'rock', col: 13, row: 1 },
        { type: 'rock', col: 0, row: 5 },
        { type: 'flower', col: 1, row: 1, color: '#ef4444' },
        { type: 'flower', col: 11, row: 9, color: '#ffd166' },
      ],
    },
    ungchi: {
      id: 'ungchi',
      name: '웅치전적지 고갯길',
      subtitle: '임진왜란 호남 수호의 결전지 · 험준한 고갯길에서 몰려오는 대군을 막아내라!',
      badge: '고난도 · 전적지',
      badgeClass: 'hard',
      icon: '🏯',
      goalName: '웅치 수호 성곽',
      goalType: 'pagodaHouse',
      theme: {
        grassA: '#b5b88a',
        grassB: '#a8ab7e',
        pathOuter: '#8d8c68',
        pathBorder: '#9c7f5e',
        pathInner: '#cfb997',
        petals: false,
        autumnLeaves: true,
      },
      startCoins: 210,
      startLives: 20,
      // 험준한 웅치 고갯길 스위치백 등반 동선 -> 정상 성곽
      waypoints: [
        [-0.5, 8],
        [4, 8],
        [4, 5],
        [1, 5],
        [1, 2],
        [8, 2],
        [8, 7],
        [11, 7],
        [11, 3],
        [14, 3],
      ],
      cliffTiles: [
        [6, 4], [6, 5],
        [9, 4], [13, 5],
      ],
      // 웅치전적지 특화 명당 타일(총 4곳): 고개 정상 성곽 결사항전 명당 2곳 + 고갯길 중턱 매복 명당 2곳
      specialSpots: [
        { col: 10, row: 1, type: 'last_stand', name: '결사항전 명당', icon: '⚔️', rangeBonus: 0, fireRateBonus: 0, damageBonus: 0.20, bossEliteDamageBonus: 0.15, desc: '공격력 +20% · 보스/엘리트 추가 피해 +15%', shortLabel: '공+20·보+15' },
        { col: 12, row: 4, type: 'last_stand', name: '결사항전 명당', icon: '⚔️', rangeBonus: 0, fireRateBonus: 0, damageBonus: 0.20, bossEliteDamageBonus: 0.15, desc: '공격력 +20% · 보스/엘리트 추가 피해 +15%', shortLabel: '공+20·보+15' },
        { col: 2, row: 3, type: 'ambush', name: '매복 명당', icon: '🏹', rangeBonus: 0, fireRateBonus: 0.20, damageBonus: 0, desc: '공격속도 +20%', shortLabel: '공속+20%' },
        { col: 7, row: 6, type: 'ambush', name: '매복 명당', icon: '🏹', rangeBonus: 0, fireRateBonus: 0.20, damageBonus: 0, desc: '공격속도 +20%', shortLabel: '공속+20%' },
      ],
      // 골드 개척 장애물 2곳: 무너진 목책과 바리케이드 (전방 진지 700G / 본진 앞 최종 요새 950G -> 지휘 망루 명당)
      clearableObstacles: [
        {
          id: 'ungchi_barricade_front',
          col: 5,
          row: 3,
          theme: 'barricade',
          watchtowerPad: true,
          icon: '🚧',
          name: '무너진 목책과 바리케이드 (전방 진지)',
          clearCost: 700,
          desc: '무너진 목책을 정비하면 상단 고갯길과 굽이 길을 동시에 제어하는 목책 망루 터가 열립니다!',
        },
        {
          id: 'ungchi_barricade_citadel',
          col: 10,
          row: 5,
          theme: 'barricade',
          watchtowerPad: true,
          icon: '🚧',
          name: '무너진 목책과 바리케이드 (최종 요새)',
          clearCost: 950,
          rewardSpot: {
            col: 10,
            row: 5,
            type: 'watchtower',
            watchtowerPad: true,
            name: '지휘 망루 명당',
            icon: '🏯',
            rangeBonus: 0.15,
            fireRateBonus: 0,
            damageBonus: 0.20,
            desc: '공격력 +20% · 사거리 +15%',
            shortLabel: '공+20·사+15',
          },
        },
      ],
      pondTiles: [],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['rock', 'pine'],
      decor: [
        { type: 'rock', col: 0, row: 0 },
        { type: 'rock', col: 5, row: 0 },
        { type: 'rock', col: 13, row: 0 },
        { type: 'rock', col: 0, row: 6 },
        { type: 'rock', col: 14, row: 7 },
        { type: 'pine', col: 2, row: 0 },
        { type: 'pine', col: 7, row: 0 },
        { type: 'pine', col: 14, row: 1 },
        { type: 'pine', col: 1, row: 9 },
        { type: 'pine', col: 6, row: 9 },
        { type: 'pine', col: 12, row: 9 },
        { type: 'flower', col: 3, row: 6, color: '#ef4444' },
        { type: 'flower', col: 9, row: 8, color: '#f59e0b' },
      ],
    },
    sanctuary: {
      id: 'sanctuary',
      name: '진안고원 최종 성역',
      subtitle: '진안고원 전체의 운명을 건 최종 결전 · 동·서 양쪽 관문 동시 침공을 성역 제단에서 격파하라!',
      badge: '최종장 · 다중 스폰',
      badgeClass: 'special',
      icon: '👑',
      goalName: '진안고원 대수호탑',
      goalType: 'pagodaHouse',
      isCrossroads: true,
      singleLaneUntilWave: 2,
      theme: {
        grassA: '#9ed1a8',
        grassB: '#91c69c',
        pathOuter: '#73a684',
        pathBorder: '#b7a98d',
        pathInner: '#e3dbc6',
        petals: true,
        mist: true,
      },
      startCoins: 230,
      startLives: 20,
      // 동·서 대칭 다중 스폰(각 1,530px) -> 정중앙 제단 [7,4]를 에워싸고 하단 대수호탑 [7,9]으로 합류
      waypoints: [
        [-0.5, 1],
        [1, 1],
        [1, 7],
        [3, 7],
        [3, 2],
        [5, 2],
        [5, 7],
        [7, 7],
        [7, 9],
      ],
      paths: [
        [
          [-0.5, 1],
          [1, 1],
          [1, 7],
          [3, 7],
          [3, 2],
          [5, 2],
          [5, 7],
          [7, 7],
          [7, 9],
        ],
        [
          [14.5, 1],
          [13, 1],
          [13, 7],
          [11, 7],
          [11, 2],
          [9, 2],
          [9, 7],
          [7, 7],
          [7, 9],
        ],
      ],
      cliffTiles: [
        [7, 2],
        [6, 5],
        [8, 5],
        [7, 6],
      ],
      // 최종 성역 명당 타일(총 4곳): 동·서 외곽 감시탑 터 초장거리 성역 명당 2곳 + 수호탑 앞 수호대 결집 명당 2곳
      specialSpots: [
        { col: 2, row: 4, type: 'sanctuary_range', name: '초장거리 성역 명당', icon: '🔭', rangeBonus: 0.25, damageBonus: 0.15, fireRateBonus: 0, desc: '사거리 +25% · 공격력 +15%', shortLabel: '사+25·공+15' },
        { col: 12, row: 4, type: 'sanctuary_range', name: '초장거리 성역 명당', icon: '🔭', rangeBonus: 0.25, damageBonus: 0.15, fireRateBonus: 0, desc: '사거리 +25% · 공격력 +15%', shortLabel: '사+25·공+15' },
        { col: 5, row: 8, type: 'rally', name: '수호대 결집 명당', icon: '⚡', rangeBonus: 0, damageBonus: 0, fireRateBonus: 0.20, desc: '공격속도 +20%', shortLabel: '공속+20%' },
        { col: 9, row: 8, type: 'rally', name: '수호대 결집 명당', icon: '⚡', rangeBonus: 0, damageBonus: 0, fireRateBonus: 0.20, desc: '공격속도 +20%', shortLabel: '공속+20%' },
      ],
      // 골드 개척 장애물 3곳: 좌·우 봉인된 고원의 수호석(각 700G -> 공격력 +15%) + 정중앙 봉인된 고원 제단(1,000G -> 전설 명당)
      clearableObstacles: [
        {
          id: 'sanctuary_stone_west',
          col: 4,
          row: 4,
          theme: 'sealed_stone',
          icon: '🗿',
          name: '봉인된 고원의 수호석 (서쪽)',
          clearCost: 700,
          rewardSpot: {
            col: 4,
            row: 4,
            type: 'stone_power',
            name: '수호석 명당',
            icon: '💎',
            rangeBonus: 0,
            fireRateBonus: 0,
            damageBonus: 0.15,
            desc: '공격력 +15%',
            shortLabel: '공격+15%',
          },
        },
        {
          id: 'sanctuary_stone_east',
          col: 10,
          row: 4,
          theme: 'sealed_stone',
          icon: '🗿',
          name: '봉인된 고원의 수호석 (동쪽)',
          clearCost: 700,
          rewardSpot: {
            col: 10,
            row: 4,
            type: 'stone_power',
            name: '수호석 명당',
            icon: '💎',
            rangeBonus: 0,
            fireRateBonus: 0,
            damageBonus: 0.15,
            desc: '공격력 +15%',
            shortLabel: '공격+15%',
          },
        },
        {
          id: 'sanctuary_central_altar',
          col: 7,
          row: 4,
          theme: 'sealed_altar',
          icon: '⛩️',
          name: '봉인된 고원 제단',
          clearCost: 1000,
          rewardSpot: {
            col: 7,
            row: 4,
            type: 'legendary',
            legendary: true,
            name: '전설 명당',
            icon: '👑',
            rangeBonus: 0.15,
            fireRateBonus: 0.15,
            damageBonus: 0.20,
            desc: '공격력 +20% · 공격속도 +15% · 사거리 +15%',
            shortLabel: '공20·속15·사15',
          },
        },
      ],
      pondTiles: [],
      streamCol: null,
      bridgeRows: [],
      blockedDecorTypes: ['rock', 'pine', 'cherry'],
      decor: [
        { type: 'cherry', col: 0, row: 0 },
        { type: 'cherry', col: 14, row: 0 },
        { type: 'pine', col: 6, row: 0 },
        { type: 'pine', col: 8, row: 0 },
        { type: 'pine', col: 0, row: 4 },
        { type: 'pine', col: 14, row: 4 },
        { type: 'rock', col: 0, row: 8 },
        { type: 'rock', col: 14, row: 8 },
        { type: 'rock', col: 2, row: 9 },
        { type: 'rock', col: 12, row: 9 },
        { type: 'flower', col: 6, row: 1, color: '#fde047' },
        { type: 'flower', col: 8, row: 1, color: '#fde047' },
      ],
    },
  };

  // 타워 계열(A~E) 및 태그 메타데이터
  const TOWER_FAMILIES = {
    A: '연사·단일',
    B: '광역·둔화',
    C: '관통·대장갑',
    D: '대공·은신',
    E: '서포트·경제·특수',
  };

  const TAGS = {
    과수: { name: '과수', color: '#e65555' },
    농산: { name: '농산', color: '#4f9c42' },
    축산: { name: '축산', color: '#9c5a3c' },
    설화: { name: '설화', color: '#8a52c4' },
    명소: { name: '명소', color: '#2f7db8' },
    풍물: { name: '풍물', color: '#d4821a' },
  };

  // 신규 23종 업그레이드 비용 곡선 (배치 cost 기준 [1.125, 2.125, 4.0, 7.75, 14.5] 반올림)
  function calcUpgradeCosts(baseCost) {
    const mults = [1.125, 2.125, 4.0, 7.75, 14.5];
    return mults.map((m) => Math.round((baseCost * m) / 5) * 5);
  }

  function applyUpgradeCosts(baseCost, lvList) {
    const costs = calcUpgradeCosts(baseCost);
    return lvList.map((lv, idx) => ({
      ...lv,
      upgradeCost: idx < 5 ? costs[idx] : 0,
    }));
  }

  // TDS 스타일 6단계(내부 0~5, 표시 Lv.1~Lv.6) 타워 30종
  const TOWERS = {
    apple: {
      id: 'apple',
      family: 'A',
      tags: ['과수'],
      category: 'dps',
      name: '진안 고랭지 사과',
      emoji: '🍎',
      bgColor: '#ffe0e2',
      accentColor: '#e04852',
      role: '초반 가성비 연사 · 대공/은신 입문',
      shortDesc: 'Lv.2 대공 · Lv.3 은신 · 중장갑 저항 취약',
      cost: 40,
      unlockCost: 0, // 기본 보유
      maxCount: 8,
      special: 'Lv.2 대공, Lv.3 은신 감지, Lv.4 스플래시, Lv.5 2연사, Lv.6 3연사 해금! (중장갑 고정 방어에 취약 — C 관통 조합 필수)',
      evolutions: [
        {
          id: 'apple_honey',
          name: '꿀사과 속사포',
          desc: '연사력과 사거리를 강화하지만 중장갑 관통은 불가합니다.',
          cost: 460,
          patch: { damageMult: 1.12, fireRateMult: 1.20, rangeAdd: 22, splashAdd: 0, addFlags: ['hiddenDetect'] },
        },
        {
          id: 'apple_cider',
          name: '고랭지 과즙탄',
          desc: '폭발 반경과 한 방 위력을 높여 물량 정리를 돕습니다.',
          cost: 540,
          patch: { damageMult: 1.25, fireRateMult: 1.05, rangeAdd: 12, splashAdd: 24, addFlags: ['flyingDetect'] },
        },
      ],
      levels: [
        { damage: 11, range: 135, fireRate: 1.45, projSpeed: 470, upgradeCost: 45 },
        { damage: 15, range: 144, fireRate: 1.60, projSpeed: 490, flyingDetect: true, unlockNote: '🪽 대공 공격 해금', upgradeCost: 95 },
        { damage: 20, range: 155, fireRate: 1.75, projSpeed: 515, flyingDetect: true, hiddenDetect: true, unlockNote: '👁️ 은신 감지 해금', upgradeCost: 210 },
        { damage: 25, range: 165, fireRate: 1.85, projSpeed: 535, flyingDetect: true, hiddenDetect: true, splash: 38, unlockNote: '💥 과즙 스플래시 해금', upgradeCost: 410 },
        { damage: 30, range: 175, fireRate: 1.92, projSpeed: 555, flyingDetect: true, hiddenDetect: true, splash: 42, burstCount: 2, unlockNote: '⚡ 2연사 모드 전환', upgradeCost: 760 },
        { damage: 36, range: 188, fireRate: 2.02, projSpeed: 585, flyingDetect: true, hiddenDetect: true, splash: 48, burstCount: 3, unlockNote: '⚡ 황금 3연사 모드 해금', upgradeCost: 0 },
      ],
    },
    watermelon: {
      id: 'watermelon',
      family: 'B',
      tags: ['과수'],
      category: 'crowd',
      name: '진안 고원 수박',
      emoji: '🍉',
      bgColor: '#d9f6e2',
      accentColor: '#3cb371',
      role: '광역 둔화 서포터',
      shortDesc: '과즙 범위 둔화 · 분열 적(Breaker) 특효',
      cost: 65,
      unlockCost: 0, // 기본 보유
      maxCount: 6,
      special: '시원한 과즙 폭발로 다수의 적과 분열 적을 묶어둡니다. Lv.6에 은신 감지를 해금합니다.',
      evolutions: [
        {
          id: 'watermelon_glacier',
          name: '냉수박 빙하탄',
          desc: '폭발 반경을 넓히고 광역 제어력을 강화합니다.',
          cost: 420,
          patch: { damageMult: 1.15, fireRateMult: 1.10, rangeAdd: 24, splashAdd: 36, addFlags: ['hiddenDetect'] },
        },
        {
          id: 'watermelon_crush',
          name: '고원 거대 수박',
          desc: '묵직한 화력과 사거리를 크게 끌어올립니다.',
          cost: 480,
          patch: { damageMult: 1.45, fireRateMult: 1.0, rangeAdd: 18, splashAdd: 20, addFlags: ['armorPierce'] },
        },
      ],
      levels: [
        { damage: 10, range: 130, fireRate: 1.0, projSpeed: 380, slowFactor: 0.62, slowDuration: 2.0, splash: 46, upgradeCost: 60 },
        { damage: 15, range: 142, fireRate: 1.1, projSpeed: 400, slowFactor: 0.54, slowDuration: 2.3, splash: 54, upgradeCost: 115 },
        { damage: 22, range: 155, fireRate: 1.2, projSpeed: 420, slowFactor: 0.48, slowDuration: 2.6, splash: 64, upgradeCost: 210 },
        { damage: 32, range: 168, fireRate: 1.32, projSpeed: 440, slowFactor: 0.42, slowDuration: 3.0, splash: 78, unlockNote: '❄️ 극한 과즙 스플래시 확대', upgradeCost: 390 },
        { damage: 46, range: 182, fireRate: 1.45, projSpeed: 460, slowFactor: 0.36, slowDuration: 3.4, splash: 88, upgradeCost: 680 },
        { damage: 64, range: 198, fireRate: 1.6, projSpeed: 490, slowFactor: 0.30, slowDuration: 3.8, splash: 100, hiddenDetect: true, unlockNote: '👁️ 은신 감지 + 초대형 수박 폭풍', upgradeCost: 0 },
      ],
    },
    pig: {
      id: 'pig',
      family: 'C',
      tags: ['축산'],
      category: 'dps',
      name: "흑돼지 '깜도야'",
      emoji: '🐷',
      bgColor: '#f4e6de',
      accentColor: '#6d5149',
      role: '폭발 강철 관통 · 충격 기절',
      shortDesc: 'Lv.3 폭발(강철 타격) · Lv.5 기절 · Lv.6 2연타',
      cost: 80,
      unlockCost: 0, // 기본 보유
      maxCount: 6,
      special: 'Lv.3 고원 충격파 해금 시 강철 적 타격 & 방어력 관통 가능! 분열 적과 중장갑에 강력합니다.',
      evolutions: [
        {
          id: 'pig_quake',
          name: '지진 돌진 깜도야',
          desc: '충격파 범위를 확장하고 강철·방어 관통을 극대화합니다.',
          cost: 520,
          patch: { damageMult: 1.30, fireRateMult: 1.05, rangeAdd: 18, splashAdd: 36, addFlags: ['leadPierce', 'armorPierce'] },
        },
        {
          id: 'pig_ironclad',
          name: '무쇠 돌격대장',
          desc: '공격 속도와 단일 타격력을 집중 강화합니다.',
          cost: 560,
          patch: { damageMult: 1.40, fireRateMult: 1.25, rangeAdd: 10, splashAdd: 10, addFlags: ['hiddenDetect'] },
        },
      ],
      levels: [
        { damage: 24, range: 120, fireRate: 0.85, projSpeed: 370, upgradeCost: 75 },
        { damage: 36, range: 128, fireRate: 0.95, projSpeed: 390, upgradeCost: 145 },
        { damage: 50, range: 138, fireRate: 1.05, projSpeed: 410, splash: 68, leadPierce: true, armorPierce: true, unlockNote: '💥 폭발 충격파 + ⚙️ 강철/방어 관통 해금', upgradeCost: 260 },
        { damage: 68, range: 148, fireRate: 1.15, projSpeed: 430, splash: 82, leadPierce: true, armorPierce: true, upgradeCost: 470 },
        { damage: 92, range: 158, fireRate: 1.25, projSpeed: 450, splash: 94, leadPierce: true, armorPierce: true, stunChance: 0.35, stunDuration: 0.45, unlockNote: '💫 충격 기절(35%) 해금', upgradeCost: 820 },
        { damage: 118, range: 172, fireRate: 1.35, projSpeed: 480, splash: 106, leadPierce: true, armorPierce: true, stunChance: 0.45, stunDuration: 0.55, burstCount: 2, hiddenDetect: true, unlockNote: '⚡ 2연속 강타 + 👁️ 은신 감지', upgradeCost: 0 },
      ],
    },
    chili: {
      id: 'chili',
      family: 'C',
      tags: ['농산'],
      category: 'dps',
      name: '진안 청정 고추',
      emoji: '🌶️',
      bgColor: '#ffe4cf',
      accentColor: '#e65100',
      role: '대공 · 화상 도트 · 강철 관통 저격',
      shortDesc: '기본 대공 · Lv.2 화상 도트 · Lv.4 강철 관통',
      cost: 95,
      unlockCost: 300, // 상점 해금
      maxCount: 6,
      special: '기본 대공 저격! Lv.2 방어 무시 화상(DoT), Lv.3 은신 감지, Lv.4 화염 강철 관통, Lv.5 방어력 관통을 해금합니다.',
      evolutions: [
        {
          id: 'chili_inferno',
          name: '홍고추 화염포',
          desc: '폭발 화염과 피해량을 대폭 끌어올립니다.',
          cost: 580,
          patch: { damageMult: 1.35, fireRateMult: 1.05, rangeAdd: 20, splashAdd: 30, addFlags: ['leadPierce', 'armorPierce'] },
        },
        {
          id: 'chili_sniper',
          name: '청양 초장거리 저격수',
          desc: '사거리와 연사 속도를 극대화합니다.',
          cost: 600,
          patch: { damageMult: 1.25, fireRateMult: 1.25, rangeAdd: 55, splashAdd: 0, addFlags: ['flyingDetect', 'hiddenDetect'] },
        },
      ],
      levels: [
        { damage: 30, range: 195, fireRate: 0.72, projSpeed: 650, flyingDetect: true, critChance: 0.22, critMult: 1.8, upgradeCost: 85 },
        { damage: 44, range: 215, fireRate: 0.80, projSpeed: 680, flyingDetect: true, critChance: 0.28, critMult: 1.9, burnDps: 10, burnDuration: 3.0, unlockNote: '🔥 방어 무시 화상 도트(10/s) 해금', upgradeCost: 165 },
        { damage: 64, range: 235, fireRate: 0.90, projSpeed: 710, flyingDetect: true, hiddenDetect: true, critChance: 0.34, critMult: 2.0, burnDps: 16, burnDuration: 3.2, unlockNote: '👁️ 은신 감지 해금', upgradeCost: 300 },
        { damage: 90, range: 255, fireRate: 1.00, projSpeed: 740, flyingDetect: true, hiddenDetect: true, leadPierce: true, critChance: 0.40, critMult: 2.1, burnDps: 24, burnDuration: 3.5, unlockNote: '⚙️ 화염 강철 관통 해금', upgradeCost: 520 },
        { damage: 126, range: 275, fireRate: 1.12, projSpeed: 780, flyingDetect: true, hiddenDetect: true, leadPierce: true, armorPierce: true, critChance: 0.48, critMult: 2.2, burnDps: 34, burnDuration: 3.8, splash: 58, unlockNote: '💥 화염 폭발 + 방어력 완전 관통', upgradeCost: 900 },
        { damage: 175, range: 300, fireRate: 1.25, projSpeed: 840, flyingDetect: true, hiddenDetect: true, leadPierce: true, armorPierce: true, critChance: 0.58, critMult: 2.4, burnDps: 48, burnDuration: 4.0, splash: 74, unlockNote: '🔥 극화력 치명타 저격(58%)', upgradeCost: 0 },
      ],
    },
    farm: {
      id: 'farm',
      family: 'E',
      tags: ['농산'],
      category: 'farm',
      isFarm: true,
      name: '진안 표고·인삼 농장',
      emoji: '🌾',
      bgColor: '#f3ebd0',
      accentColor: '#8d6e24',
      role: '경제 타워 (Farm · 비전투)',
      shortDesc: '공격 안 함 · 매 웨이브 60→1000 고정 수입!',
      cost: 120,
      unlockCost: 450, // 상점 해금
      maxCount: 6,
      special: '공격하지 않는 순수 경제 농장! 업그레이드할수록 웨이브 종료 시 막대한 고정 수입을 생산합니다.',
      evolutions: [
        {
          id: 'farm_golden',
          name: '6년근 황금 대농장',
          desc: '웨이브 고정 수입 효율을 추가로 증폭합니다.',
          cost: 650,
          patch: { damageMult: 1.0, fireRateMult: 1.0, rangeAdd: 25, splashAdd: 0, addFlags: ['incomeBoost'] },
        },
        {
          id: 'farm_coop',
          name: '진안 고원 협동조합',
          desc: '주변 아군의 업그레이드 비용 부담을 줄여줍니다.',
          cost: 600,
          patch: { damageMult: 1.0, fireRateMult: 1.0, rangeAdd: 70, splashAdd: 0, addFlags: ['localDiscount'] },
        },
      ],
      levels: [
        { damage: 0, range: 65, fireRate: 0, income: 60, upgradeCost: 130 },
        { damage: 0, range: 65, fireRate: 0, income: 100, unlockNote: '🌱 100🪙 고정 수입', upgradeCost: 260 },
        { damage: 0, range: 65, fireRate: 0, income: 250, unlockNote: '🌿 250🪙 표고 원목 확장', upgradeCost: 500 },
        { damage: 0, range: 65, fireRate: 0, income: 500, unlockNote: '🍄 500🪙 백화고·인삼 복합농장', upgradeCost: 850 },
        { damage: 0, range: 65, fireRate: 0, income: 750, unlockNote: '✨ 750🪙 고원 명품 재배지', upgradeCost: 1300 },
        { damage: 0, range: 65, fireRate: 0, income: 1000, unlockNote: '🏆 1000🪙 6년근 황금 대농장', upgradeCost: 0 },
      ],
    },
    support: {
      id: 'support',
      family: 'E',
      tags: ['풍물'],
      category: 'support',
      isSupport: true,
      name: '진안 풍물단 부스',
      emoji: '🥁',
      bgColor: '#f0e2ff',
      accentColor: '#8246c9',
      role: '서포트 버프 (Commander/DJ)',
      shortDesc: '주변 공속 UP + 업글 할인 (중복 불가)',
      cost: 150,
      unlockCost: 650, // 상점 해금
      maxCount: 3,
      special: '사거리 내 아군의 공격 속도를 높이고 업그레이드 비용을 할인합니다. 동일 버프는 최고 수치 1개만 적용됩니다.',
      evolutions: [
        {
          id: 'support_festival',
          name: '홍삼축제 상모지휘대',
          desc: '버프 사거리와 공속 지원 범위를 크게 넓힙니다.',
          cost: 700,
          patch: { damageMult: 1.0, fireRateMult: 1.15, rangeAdd: 45, splashAdd: 0, addFlags: ['shareHiddenDetect'] },
        },
        {
          id: 'support_market',
          name: '진안 고원 장터 악단',
          desc: '할인 오라 범위와 아군 시야를 강화합니다.',
          cost: 650,
          patch: { damageMult: 1.0, fireRateMult: 1.0, rangeAdd: 60, splashAdd: 0, addFlags: ['shareFlyingDetect'] },
        },
      ],
      levels: [
        { damage: 0, range: 140, fireRate: 0, fireRateBuff: 0.15, discountBuff: 0.05, rangeBuff: 0, upgradeCost: 140 },
        { damage: 0, range: 155, fireRate: 0, fireRateBuff: 0.22, discountBuff: 0.08, rangeBuff: 0, upgradeCost: 260 },
        { damage: 0, range: 172, fireRate: 0, fireRateBuff: 0.30, discountBuff: 0.12, rangeBuff: 0, upgradeCost: 440 },
        { damage: 0, range: 190, fireRate: 0, fireRateBuff: 0.38, discountBuff: 0.15, rangeBuff: 0.12, unlockNote: '📡 아군 사거리 +12% 버프 해금', upgradeCost: 700 },
        { damage: 0, range: 210, fireRate: 0, fireRateBuff: 0.46, discountBuff: 0.20, rangeBuff: 0.16, upgradeCost: 1100 },
        { damage: 0, range: 235, fireRate: 0, fireRateBuff: 0.55, discountBuff: 0.25, rangeBuff: 0.20, shareHiddenDetect: true, unlockNote: '👁️ 아군 전원 은신 감지 공유 + 25% 할인', upgradeCost: 0 },
      ],
    },
    redginseng: {
      id: 'redginseng',
      family: 'C',
      tags: ['농산'],
      category: 'dps',
      name: '진안 홍삼 도사',
      emoji: '🫚',
      bgColor: '#ffe8cc',
      accentColor: '#c94a24',
      role: '최상급 사포닌 관통 에이스',
      shortDesc: '기본 강철/방어 관통 · Lv.3 대공 · Lv.6 2연발',
      cost: 140,
      unlockCost: 1000, // 최고급 상점 해금
      maxCount: 4,
      special: 'Lv.1부터 강철과 방어력(Defense)을 100% 관통하는 사포닌 에너지 파동! Lv.3 대공, Lv.4 은신 감지, Lv.6 2연발을 해금합니다.',
      evolutions: [
        {
          id: 'redginseng_sage',
          name: '천년 사포닌 대도사',
          desc: '폭발 범위와 사포닌 파동 위력을 극대화합니다.',
          cost: 800,
          patch: { damageMult: 1.38, fireRateMult: 1.10, rangeAdd: 25, splashAdd: 30, addFlags: ['leadPierce', 'armorPierce'] },
        },
        {
          id: 'redginseng_swift',
          name: '홍삼 비술 연사 도사',
          desc: '공격 속도와 사거리를 대폭 끌어올립니다.',
          cost: 760,
          patch: { damageMult: 1.18, fireRateMult: 1.35, rangeAdd: 35, splashAdd: 10, addFlags: ['flyingDetect', 'hiddenDetect'] },
        },
      ],
      levels: [
        { damage: 34, range: 150, fireRate: 0.78, projSpeed: 420, splash: 56, leadPierce: true, armorPierce: true, upgradeCost: 120 },
        { damage: 52, range: 162, fireRate: 0.88, projSpeed: 440, splash: 64, leadPierce: true, armorPierce: true, upgradeCost: 230 },
        { damage: 76, range: 175, fireRate: 0.98, projSpeed: 460, splash: 74, leadPierce: true, armorPierce: true, flyingDetect: true, unlockNote: '🪽 대공 사포닌 파동 해금', upgradeCost: 420 },
        { damage: 108, range: 190, fireRate: 1.10, projSpeed: 490, splash: 84, leadPierce: true, armorPierce: true, flyingDetect: true, hiddenDetect: true, unlockNote: '👁️ 은신 감지 해금', upgradeCost: 720 },
        { damage: 150, range: 205, fireRate: 1.22, projSpeed: 520, splash: 94, leadPierce: true, armorPierce: true, flyingDetect: true, hiddenDetect: true, upgradeCost: 1200 },
        { damage: 195, range: 225, fireRate: 1.35, projSpeed: 560, splash: 108, leadPierce: true, armorPierce: true, flyingDetect: true, hiddenDetect: true, burstCount: 2, unlockNote: '⚡ 황금 2연발 사포닌 파동', upgradeCost: 0 },
      ],
    },

    // ==================== 신규 A 계열 (연사·단일) 5종 ====================
    strawberry: {
      id: 'strawberry',
      family: 'A',
      tags: ['과수'],
      category: 'dps',
      name: '진안 딸기',
      emoji: '🍓',
      bgColor: '#ffdbe4',
      accentColor: '#e63956',
      role: '초근거리 초고속 연사 · 처치 가속',
      shortDesc: 'Lv.2 2연사 · Lv.3 치명25% · Lv.4 처치 공속 스택',
      cost: 50,
      unlockCost: 250,
      maxCount: 8,
      special: '짧은 사거리 대신 압도적인 초고속 연사! 처치할수록 공속이 중첩되어 초반 러시를 녹입니다.',
      evolutions: [
        {
          id: 'strawberry_jam',
          name: '고원 딸기 기관총',
          desc: '연사 속도를 극한까지 끌어올립니다.',
          cost: 360,
          patch: { damageMult: 1.15, fireRateMult: 1.35, rangeAdd: 18, splashAdd: 0, addFlags: ['hiddenDetect'] },
        },
        {
          id: 'strawberry_cream',
          name: '설향 크림 폭격',
          desc: '단발 공격력과 치명타 화력을 높입니다.',
          cost: 400,
          patch: { damageMult: 1.40, fireRateMult: 1.10, rangeAdd: 24, splashAdd: 22, addFlags: [] },
        },
      ],
      levels: applyUpgradeCosts(50, [
        { damage: 4, range: 90, fireRate: 2.6, projSpeed: 500 },
        { damage: 4, range: 96, fireRate: 2.6, projSpeed: 520, burstCount: 2, unlockNote: '⚡ 2연사 모드 해금' },
        { damage: 5, range: 102, fireRate: 3.0, projSpeed: 540, burstCount: 2, critChance: 0.25, critMult: 1.75, unlockNote: '🎯 치명타 25% 해금' },
        { damage: 8, range: 108, fireRate: 3.4, projSpeed: 560, burstCount: 2, critChance: 0.25, critMult: 1.75, growthPerKillPct: 4, growthMaxPct: 20, unlockNote: '🔥 처치 공속 +4% (최대 5중첩)' },
        { damage: 12, range: 114, fireRate: 3.9, projSpeed: 580, burstCount: 2, critChance: 0.28, critMult: 1.8, growthPerKillPct: 4, growthMaxPct: 32, unlockNote: '🔥 공속 스택 상한 8중첩 확장' },
        { damage: 17, range: 120, fireRate: 4.4, projSpeed: 600, burstCount: 2, critChance: 0.30, critMult: 1.85, growthPerKillPct: 4, growthMaxPct: 32, growthStackPersist: 4, unlockNote: '✨ 처치 공속 중첩 4초 유지' },
      ]),
    },
    balloonflower: {
      id: 'balloonflower',
      family: 'A',
      tags: ['농산'],
      category: 'dps',
      name: '진안 도라지',
      emoji: '🪻',
      bgColor: '#ece3ff',
      accentColor: '#6f4db8',
      role: '초장거리 직선 관통 저격수',
      shortDesc: 'Lv.2 치명30% · Lv.3 첫 타격 둔화 · Lv.4~6 직선 관통',
      cost: 85,
      unlockCost: 400,
      maxCount: 5,
      special: '초장거리에서 강력한 치명타와 직선 관통 저격을 가합니다. 첫 타격 둔화로 빠른 적을 견제합니다.',
      evolutions: [
        {
          id: 'balloonflower_rail',
          name: '백도라지 레일건',
          desc: '사거리와 관통 위력을 대폭 강화합니다.',
          cost: 520,
          patch: { damageMult: 1.35, fireRateMult: 1.05, rangeAdd: 50, splashAdd: 0, addFlags: ['armorPierce'] },
        },
        {
          id: 'balloonflower_rapid',
          name: '고원 도라지 연발저격',
          desc: '저격 쿨타임을 단축하고 은신 감지를 얻습니다.',
          cost: 480,
          patch: { damageMult: 1.15, fireRateMult: 1.30, rangeAdd: 25, splashAdd: 0, addFlags: ['hiddenDetect'] },
        },
      ],
      levels: applyUpgradeCosts(85, [
        { damage: 24, range: 240, fireRate: 0.65, projSpeed: 680 },
        { damage: 38, range: 268, fireRate: 0.72, projSpeed: 710, critChance: 0.30, critMult: 1.8, unlockNote: '🎯 치명타 30% (1.8배) 해금' },
        { damage: 56, range: 298, fireRate: 0.80, projSpeed: 740, critChance: 0.30, critMult: 1.8, slowFactor: 0.5, slowDuration: 1.2, firstHitSlow: true, unlockNote: '❄️ 첫 타격 둔화(50%/1.2초)' },
        { damage: 80, range: 328, fireRate: 0.90, projSpeed: 770, critChance: 0.35, critMult: 1.9, slowFactor: 0.5, slowDuration: 1.2, firstHitSlow: true, pierceCount: 1, pierceFalloff: 0.8, unlockNote: '🏹 직선 관통 1명 해금' },
        { damage: 112, range: 358, fireRate: 1.00, projSpeed: 800, critChance: 0.45, critMult: 2.2, slowFactor: 0.5, slowDuration: 1.2, firstHitSlow: true, pierceCount: 1, pierceFalloff: 0.8, unlockNote: '💥 치명타 45% (2.2배) 강화' },
        { damage: 150, range: 390, fireRate: 1.10, projSpeed: 840, critChance: 0.45, critMult: 2.2, slowFactor: 0.5, slowDuration: 1.2, firstHitSlow: true, pierceCount: 2, pierceFalloff: 0.85, unlockNote: '🏹 직선 관통 2명 완성' },
      ]),
    },
    omija: {
      id: 'omija',
      family: 'A',
      tags: ['과수'],
      category: 'dps',
      name: '진안 오미자',
      emoji: '🫐',
      bgColor: '#ffe0ea',
      accentColor: '#c2255c',
      role: '오미(五味) 다연발 복합 상태이상',
      shortDesc: 'Lv.2 4연발 · Lv.3 둔화 · Lv.4 화상 · Lv.5 방어약화',
      cost: 90,
      unlockCost: 500,
      maxCount: 5,
      special: '다섯 가지 맛처럼 둔화·화상·방어 약화·치명타를 다연발로 쏟아붓는 만능 복합 딜러입니다.',
      evolutions: [
        {
          id: 'omija_five',
          name: '오미자 진액 폭풍',
          desc: '공격 속도와 상태이상 시너지를 강화합니다.',
          cost: 550,
          patch: { damageMult: 1.25, fireRateMult: 1.25, rangeAdd: 20, splashAdd: 20, addFlags: ['hiddenDetect'] },
        },
        {
          id: 'omija_crimson',
          name: '붉은 열매 집중포화',
          desc: '단일 집중 화력과 사거리를 대폭 강화합니다.',
          cost: 580,
          patch: { damageMult: 1.42, fireRateMult: 1.10, rangeAdd: 30, splashAdd: 0, addFlags: ['armorPierce'] },
        },
      ],
      levels: applyUpgradeCosts(90, [
        { damage: 14, range: 155, fireRate: 1.05, projSpeed: 480 },
        { damage: 7, range: 166, fireRate: 1.15, projSpeed: 500, burstCount: 4, unlockNote: '⚡ 4연발 사격 해금' },
        { damage: 12, range: 178, fireRate: 1.28, projSpeed: 520, burstCount: 4, slowFactor: 0.8, slowDuration: 1.5, unlockNote: '❄️ 신맛 둔화(0.8/1.5초) 해금' },
        { damage: 18, range: 190, fireRate: 1.42, projSpeed: 540, burstCount: 4, slowFactor: 0.8, slowDuration: 1.5, burnDps: 8, burnDuration: 3.0, unlockNote: '🔥 매운맛 화상(8/s) 해금' },
        { damage: 28, range: 202, fireRate: 1.58, projSpeed: 560, burstCount: 4, slowFactor: 0.8, slowDuration: 1.5, burnDps: 10, burnDuration: 3.0, markPct: 10, markDuration: 3.0, unlockNote: '🛡️ 쓴맛 방어 -10% 표식' },
        { damage: 36, range: 215, fireRate: 1.75, projSpeed: 580, burstCount: 5, slowFactor: 0.8, slowDuration: 1.5, burnDps: 12, burnDuration: 3.0, markPct: 10, markDuration: 3.5, critChance: 0.30, critMult: 1.8, unlockNote: '✨ 5연발 + 치명타 30% 완성' },
      ]),
    },
    tomato: {
      id: 'tomato',
      family: 'A',
      tags: ['농산'],
      category: 'dps',
      name: '진안 토마토',
      emoji: '🍅',
      bgColor: '#ffe2dc',
      accentColor: '#e04132',
      role: '처치 스택 성장형 올라운더',
      shortDesc: 'Lv.2 스플래시 · Lv.3~4 처치 스택(+50%) · Lv.5 유지',
      cost: 70,
      unlockCost: 350,
      maxCount: 6,
      special: '적을 처치할수록 공격력이 누적 성장합니다. Lv.5부터는 웨이브가 넘어가도 스택이 유지됩니다.',
      levels: applyUpgradeCosts(70, [
        { damage: 13, range: 145, fireRate: 1.0, projSpeed: 440 },
        { damage: 18, range: 156, fireRate: 1.10, projSpeed: 460, splash: 30, unlockNote: '💥 과즙 스플래시(30) 해금' },
        { damage: 24, range: 168, fireRate: 1.20, projSpeed: 480, splash: 34, growthPerKillPct: 1, growthMaxPct: 30, unlockNote: '📈 처치 스택 +1% (최대 30%)' },
        { damage: 32, range: 180, fireRate: 1.32, projSpeed: 500, splash: 38, growthPerKillPct: 1, growthMaxPct: 50, unlockNote: '📈 스택 상한 50% 확장' },
        { damage: 40, range: 192, fireRate: 1.43, projSpeed: 520, splash: 42, growthPerKillPct: 1, growthMaxPct: 50, growthStackPersist: true, unlockNote: '🔒 웨이브 간 스택 영구 유지' },
        { damage: 50, range: 205, fireRate: 1.55, projSpeed: 540, splash: 48, growthPerKillPct: 1, growthMaxPct: 50, growthStackPersist: true, killHasteDuration: 0.5, killHasteMult: 1.5, unlockNote: '⚡ 처치 시 0.5초 공속 폭주' },
      ]),
    },
    celadon: {
      id: 'celadon',
      family: 'A',
      tags: ['명소'],
      category: 'dps',
      name: '도통리 청자',
      emoji: '🏺',
      bgColor: '#d8f3ec',
      accentColor: '#2b8a78',
      role: '청자 파편 연쇄 타격 딜러',
      shortDesc: 'Lv.2 연쇄3 · Lv.3 방어10% 무시 · Lv.6 연쇄5+막타1.5배',
      cost: 110,
      unlockCost: 600,
      maxCount: 4,
      special: '비색 청자 파편이 적들 사이를 연쇄 도약하며 피해를 줍니다. Lv.6 마지막 타격은 1.5배 폭딜을 꽂습니다.',
      evolutions: [
        {
          id: 'celadon_bisaek',
          name: '비색 상감 연쇄포',
          desc: '공격력과 연쇄 사거리를 강화합니다.',
          cost: 620,
          patch: { damageMult: 1.32, fireRateMult: 1.15, rangeAdd: 30, splashAdd: 0, addFlags: ['armorPierce'] },
        },
        {
          id: 'celadon_kiln',
          name: '도통리 가마 폭열',
          desc: '빠른 연사와 폭발 파편을 추가합니다.',
          cost: 580,
          patch: { damageMult: 1.20, fireRateMult: 1.25, rangeAdd: 16, splashAdd: 28, addFlags: ['leadPierce'] },
        },
      ],
      levels: applyUpgradeCosts(110, [
        { damage: 25, range: 165, fireRate: 0.9, projSpeed: 500, chainCount: 2, chainFalloff: 0.65 },
        { damage: 39, range: 178, fireRate: 1.0, projSpeed: 520, chainCount: 3, chainFalloff: 0.65, unlockNote: '⛓️ 파편 연쇄 3회 확장' },
        { damage: 56, range: 192, fireRate: 1.12, projSpeed: 540, chainCount: 3, chainFalloff: 0.65, armorShredPct: 10, unlockNote: '🛡️ 방어력 10% 무시 해금' },
        { damage: 75, range: 206, fireRate: 1.24, projSpeed: 560, chainCount: 4, chainFalloff: 0.65, armorShredPct: 10, unlockNote: '⛓️ 파편 연쇄 4회 확장' },
        { damage: 98, range: 220, fireRate: 1.36, projSpeed: 580, chainCount: 4, chainFalloff: 0.75, armorShredPct: 15, unlockNote: '✨ 연쇄 감쇠율 75%로 완화' },
        { damage: 124, range: 235, fireRate: 1.5, projSpeed: 600, chainCount: 5, chainFalloff: 0.75, chainLastMult: 1.5, armorShredPct: 15, unlockNote: '💥 연쇄 5회 + 마지막 타격 1.5배' },
      ]),
    },

    // ==================== 신규 B 계열 (광역·둔화) 5종 ====================
    persimmon: {
      id: 'persimmon',
      family: 'B',
      tags: ['과수'],
      category: 'crowd',
      name: '진안 씨 없는 곶감',
      emoji: '🍊',
      bgColor: '#ffe9d1',
      accentColor: '#d96b1f',
      role: '끈적 곶감 초대형 광역 둔화',
      shortDesc: 'Lv.2 둔화강화 · Lv.3 분열저항감소 · Lv.6 0.28/4.5초',
      cost: 75,
      unlockCost: 450,
      maxCount: 6,
      special: '쫀득한 곶감 과육으로 적의 발을 오래 묶습니다. 분열 적의 둔화 저항을 깎고 만료 시 재적용합니다.',
      levels: applyUpgradeCosts(75, [
        { damage: 10, range: 150, fireRate: 0.9, projSpeed: 380, slowFactor: 0.72, slowDuration: 2.0, splash: 50 },
        { damage: 16, range: 162, fireRate: 1.0, projSpeed: 395, slowFactor: 0.62, slowDuration: 2.5, splash: 62, unlockNote: '❄️ 둔화 0.62 / 2.5초 강화' },
        { damage: 24, range: 174, fireRate: 1.1, projSpeed: 410, slowFactor: 0.56, slowDuration: 2.8, splash: 74, slowResistPierce: 0.5, unlockNote: '💥 분열 적 둔화저항 -50%' },
        { damage: 34, range: 186, fireRate: 1.22, projSpeed: 425, slowFactor: 0.48, slowDuration: 3.2, splash: 90, slowResistPierce: 0.5, unlockNote: '🌊 스플래시 반경 90 확대' },
        { damage: 44, range: 198, fireRate: 1.33, projSpeed: 440, slowFactor: 0.38, slowDuration: 3.8, splash: 105, slowResistPierce: 0.5, slowReapplyDuration: 1.0, unlockNote: '🔁 둔화 만료 시 1초 재적용' },
        { damage: 55, range: 210, fireRate: 1.45, projSpeed: 460, slowFactor: 0.28, slowDuration: 4.5, splash: 120, slowResistPierce: 0.5, slowReapplyDuration: 1.0, unlockNote: '🍯 극한 둔화 0.28/4.5초 + 반경 120' },
      ]),
    },
    melon: {
      id: 'melon',
      family: 'B',
      tags: ['과수'],
      category: 'crowd',
      name: '진안 멜론',
      emoji: '🍈',
      bgColor: '#e3f7d4',
      accentColor: '#5ca832',
      role: '중심 폭딜 초대형 스플래시',
      shortDesc: 'Lv.2 스플래시90 · Lv.3 중심1.3배 · Lv.4 2연발 · Lv.6 150',
      cost: 100,
      unlockCost: 550,
      maxCount: 5,
      special: '묵직한 멜론 포탄으로 거대한 폭발을 일으킵니다. 폭발 중심부에 적중하면 막대한 추가 피해를 줍니다.',
      levels: applyUpgradeCosts(100, [
        { damage: 20, range: 140, fireRate: 0.65, projSpeed: 360, splash: 65 },
        { damage: 32, range: 152, fireRate: 0.72, projSpeed: 375, splash: 90, unlockNote: '💥 스플래시 반경 90 확대' },
        { damage: 48, range: 164, fireRate: 0.80, projSpeed: 390, splash: 100, centerDamageMult: 1.3, unlockNote: '🎯 폭발 중심부 1.3배 피해' },
        { damage: 68, range: 176, fireRate: 0.88, projSpeed: 405, splash: 112, centerDamageMult: 1.3, burstCount: 2, unlockNote: '⚡ 2연발 멜론 포격 해금' },
        { damage: 92, range: 188, fireRate: 0.96, projSpeed: 420, splash: 130, centerDamageMult: 1.35, burstCount: 2, unlockNote: '💥 스플래시 반경 130 확대' },
        { damage: 118, range: 200, fireRate: 1.05, projSpeed: 440, splash: 150, centerDamageMult: 1.5, burstCount: 2, unlockNote: '🌟 중심 1.5배 + 초대형 반경 150' },
      ]),
    },
    unilam: {
      id: 'unilam',
      family: 'B',
      tags: ['명소', '설화'],
      category: 'crowd',
      name: '운일암반일암',
      emoji: '🌗',
      bgColor: '#e6ecf8',
      accentColor: '#4c6294',
      role: '햇빛·그늘 교대 복합 광역',
      shortDesc: 'Lv.2 햇빛(공속)/그늘(은신) · Lv.3 화상 · Lv.4 둔화',
      cost: 110,
      unlockCost: 650,
      maxCount: 4,
      special: '햇빛(공속 상승)과 그늘(은신 감지) 상태가 주기적으로 교대되며 화상과 둔화를 함께 거는 계곡 수호자입니다.',
      levels: applyUpgradeCosts(110, [
        { damage: 14, range: 160, fireRate: 1.15, projSpeed: 420, splash: 50, dayNight: { period: 6, dayFireRateBonus: 0.10, nightHiddenDetect: true } },
        { damage: 22, range: 172, fireRate: 1.26, projSpeed: 435, splash: 58, dayNight: { period: 6, dayFireRateBonus: 0.15, nightHiddenDetect: true }, unlockNote: '🌗 6초 햇빛(+15%) / 6초 그늘(은신)' },
        { damage: 31, range: 184, fireRate: 1.38, projSpeed: 450, splash: 66, burnDps: 6, burnDuration: 2.5, dayNight: { period: 6, dayFireRateBonus: 0.15, nightHiddenDetect: true }, unlockNote: '🔥 햇빛 화상(6/s) 해금' },
        { damage: 41, range: 196, fireRate: 1.50, projSpeed: 465, splash: 74, burnDps: 8, burnDuration: 2.8, slowFactor: 0.7, slowDuration: 2.2, dayNight: { period: 6, dayFireRateBonus: 0.18, nightHiddenDetect: true }, unlockNote: '❄️ 그늘 계곡 둔화(0.7) 해금' },
        { damage: 53, range: 208, fireRate: 1.62, projSpeed: 480, splash: 82, burnDps: 10, burnDuration: 3.0, slowFactor: 0.65, slowDuration: 2.5, dayNight: { period: 6, dayFireRateBonus: 0.20, nightHiddenDetect: true, bothDuration: 3 }, unlockNote: '✨ 햇빛·그늘 동시 발동 3초' },
        { damage: 66, range: 220, fireRate: 1.75, projSpeed: 500, splash: 92, burnDps: 12, burnDuration: 3.2, slowFactor: 0.60, slowDuration: 2.8, dayNight: { period: 5, dayFireRateBonus: 0.25, nightHiddenDetect: true, bothDuration: 3 }, unlockNote: '🌞 주기 5초 단축 + 공속 +25%' },
      ]),
    },
    windcave: {
      id: 'windcave',
      family: 'B',
      tags: ['명소'],
      category: 'crowd',
      name: '풍혈냉천',
      emoji: '❄️',
      bgColor: '#dbf4ff',
      accentColor: '#228be6',
      role: '냉기 둔화 · 동결 기절 · 냉기 장판',
      shortDesc: 'Lv.2 둔화 · Lv.3 만료 기절 · Lv.4 장판 · Lv.6 0.20/4초',
      cost: 95,
      unlockCost: 600,
      maxCount: 5,
      special: '사계절 찬바람이 부는 풍혈냉천의 냉기로 적을 얼리고, 둔화가 끝날 때 기절시키는 강력한 제어 타워입니다.',
      levels: applyUpgradeCosts(95, [
        { damage: 12, range: 155, fireRate: 0.85, projSpeed: 400, slowFactor: 0.70, slowDuration: 2.0, splash: 56 },
        { damage: 18, range: 167, fireRate: 0.94, projSpeed: 415, slowFactor: 0.60, slowDuration: 2.5, splash: 68, unlockNote: '❄️ 냉기 둔화 0.6 / 2.5초' },
        { damage: 26, range: 179, fireRate: 1.04, projSpeed: 430, slowFactor: 0.52, slowDuration: 2.8, splash: 76, freezeChance: 1.0, freezeDuration: 0.6, unlockNote: '🧊 둔화 만료 시 0.6초 동결 기절' },
        { damage: 36, range: 191, fireRate: 1.14, projSpeed: 445, slowFactor: 0.42, slowDuration: 3.0, splash: 84, freezeChance: 1.0, freezeDuration: 0.7, zoneDuration: 3.0, unlockNote: '🌫️ 3초 냉기 장판 생성' },
        { damage: 46, range: 203, fireRate: 1.24, projSpeed: 460, slowFactor: 0.28, slowDuration: 3.5, splash: 94, freezeChance: 1.0, freezeDuration: 0.8, zoneDuration: 3.0, unlockNote: '❄️ 극냉 둔화 0.28 / 3.5초' },
        { damage: 58, range: 215, fireRate: 1.35, projSpeed: 480, slowFactor: 0.20, slowDuration: 4.0, splash: 105, freezeChance: 1.0, freezeDuration: 1.0, zoneDuration: 3.5, unlockNote: '🧊 둔화 0.20/4초 + 동결 기절 1초' },
      ]),
    },
    perilla: {
      id: 'perilla',
      family: 'B',
      tags: ['농산'],
      category: 'crowd',
      name: '진안 깻잎',
      emoji: '🌿',
      bgColor: '#dff6e0',
      accentColor: '#2f9e44',
      role: '은신 감지 공유 · 향기 광역',
      shortDesc: 'Lv.2 은신감지 · Lv.3 아군 공유 · Lv.5 스플래시110',
      cost: 80,
      unlockCost: 500,
      maxCount: 5,
      special: '향긋한 깻잎 향으로 은신 적을 드러내고 주변 아군에게 은신 감지를 공유하며 넓은 광역 피해를 줍니다.',
      levels: applyUpgradeCosts(80, [
        { damage: 8, range: 175, fireRate: 1.05, projSpeed: 430, splash: 54 },
        { damage: 13, range: 189, fireRate: 1.18, projSpeed: 445, splash: 64, hiddenDetect: true, unlockNote: '👁️ 은신 감지 해금' },
        { damage: 19, range: 203, fireRate: 1.32, projSpeed: 460, splash: 74, hiddenDetect: true, aura: { shareHiddenDetect: true }, unlockNote: '📡 주변 아군 은신 감지 공유' },
        { damage: 26, range: 217, fireRate: 1.48, projSpeed: 475, splash: 86, hiddenDetect: true, slowFactor: 0.75, slowDuration: 2.2, aura: { shareHiddenDetect: true }, unlockNote: '🍃 향기 둔화(0.75) 추가' },
        { damage: 34, range: 231, fireRate: 1.64, projSpeed: 490, splash: 110, hiddenDetect: true, slowFactor: 0.72, slowDuration: 2.5, aura: { shareHiddenDetect: true }, unlockNote: '💥 광역 스플래시 110 확대' },
        { damage: 44, range: 245, fireRate: 1.8, projSpeed: 510, splash: 110, hiddenDetect: true, slowFactor: 0.70, slowDuration: 2.8, hiddenBonusPct: 15, aura: { shareHiddenDetect: true }, unlockNote: '👻 은신 적 추가 피해 +15%' },
      ]),
    },

    // ==================== 신규 C 계열 (관통·대장갑) 3종 ====================
    deodeok: {
      id: 'deodeok',
      family: 'C',
      tags: ['농산'],
      category: 'dps',
      name: '진안 더덕',
      emoji: '🥕',
      bgColor: '#f7ead6',
      accentColor: '#a66324',
      role: '다중 관통 · 강철/방어력 완전 돌파',
      shortDesc: 'Lv.2 관통2 · Lv.3 강철관통 · Lv.5 방어관통 · Lv.6 관통5',
      cost: 95,
      unlockCost: 550,
      maxCount: 4,
      special: '단단한 고원 더덕 뿌리로 일렬의 적을 꿰뚫습니다. 강철과 방어력을 모두 돌파해 중장갑 웨이브를 뚫습니다.',
      evolutions: [
        {
          id: 'deodeok_spear',
          name: '고원 더덕 관통창',
          desc: '관통 위력과 사거리를 대폭 끌어올립니다.',
          cost: 560,
          patch: { damageMult: 1.38, fireRateMult: 1.05, rangeAdd: 36, splashAdd: 0, addFlags: ['leadPierce', 'armorPierce'] },
        },
        {
          id: 'deodeok_volley',
          name: '향기 뿌리 연사포',
          desc: '공격 속도를 높이고 은신 감지를 해금합니다.',
          cost: 540,
          patch: { damageMult: 1.20, fireRateMult: 1.30, rangeAdd: 18, splashAdd: 0, addFlags: ['hiddenDetect'] },
        },
      ],
      levels: applyUpgradeCosts(95, [
        { damage: 26, range: 170, fireRate: 0.75, projSpeed: 560, pierceCount: 1, pierceFalloff: 0.75 },
        { damage: 42, range: 188, fireRate: 0.84, projSpeed: 585, pierceCount: 2, pierceFalloff: 0.78, unlockNote: '🏹 직선 관통 2명 확장' },
        { damage: 60, range: 206, fireRate: 0.94, projSpeed: 610, pierceCount: 2, pierceFalloff: 0.80, leadPierce: true, unlockNote: '⚙️ 강철 관통 해금' },
        { damage: 82, range: 224, fireRate: 1.04, projSpeed: 635, pierceCount: 3, pierceFalloff: 0.80, leadPierce: true, unlockNote: '🏹 직선 관통 3명 확장' },
        { damage: 106, range: 242, fireRate: 1.14, projSpeed: 660, pierceCount: 3, pierceFalloff: 0.82, leadPierce: true, armorPierce: true, unlockNote: '🛡️ 방어력 완전 관통 해금' },
        { damage: 136, range: 260, fireRate: 1.25, projSpeed: 680, pierceCount: 5, pierceFalloff: 0.85, leadPierce: true, armorPierce: true, unlockNote: '💥 관통 5명 + 감쇠 15% 최소화' },
      ]),
    },
    hanwoo: {
      id: 'hanwoo',
      family: 'C',
      tags: ['축산'],
      category: 'dps',
      name: '진안 홍삼한우',
      emoji: '🐄',
      bgColor: '#f5dfd6',
      accentColor: '#a33b28',
      role: '근접 중장갑 분쇄 · 넉백 돌진',
      shortDesc: 'Lv.2 방어무시 · Lv.3 방어비례딜 · Lv.4 넉백 · Lv.5 2연돌진',
      cost: 120,
      unlockCost: 700,
      maxCount: 4,
      special: '홍삼을 먹고 자란 한우의 묵직한 돌진! 방어력이 높은 적일수록 더 큰 추가 피해를 입히고 뒤로 밀어냅니다.',
      levels: applyUpgradeCosts(120, [
        { damage: 38, range: 115, fireRate: 0.6, projSpeed: 440, leadPierce: true },
        { damage: 66, range: 125, fireRate: 0.68, projSpeed: 460, leadPierce: true, armorPierce: true, unlockNote: '🛡️ 방어력 완전 무시 해금' },
        { damage: 90, range: 135, fireRate: 0.76, projSpeed: 480, leadPierce: true, armorPierce: true, armorBonusDmg: true, unlockNote: '⚔️ 적 방어력 비례 추가 피해' },
        { damage: 116, range: 145, fireRate: 0.84, projSpeed: 500, leadPierce: true, armorPierce: true, armorBonusDmg: true, knockback: 0.4, unlockNote: '💨 0.4초 넉백 돌진 해금' },
        { damage: 136, range: 155, fireRate: 0.92, projSpeed: 520, leadPierce: true, armorPierce: true, armorBonusDmg: true, knockback: 0.4, burstCount: 2, unlockNote: '⚡ 2연속 돌진 해금' },
        { damage: 165, range: 165, fireRate: 1.0, projSpeed: 540, leadPierce: true, armorPierce: true, armorBonusDmg: true, knockback: 0.4, burstCount: 2, pierceCount: 3, pierceFalloff: 0.85, unlockNote: '💥 3명 관통 홍삼한우 폭주' },
      ]),
    },
    geumcheok: {
      id: 'geumcheok',
      family: 'C',
      tags: ['설화'],
      category: 'dps',
      name: '마이산 금척',
      emoji: '📏',
      bgColor: '#fff1cc',
      accentColor: '#c7880a',
      role: '방어 약화 표식 · 표식 폭발 디버퍼',
      shortDesc: 'Lv.2 표식 방어-20% · Lv.4 표식 폭발 · Lv.6 -45%+2배',
      cost: 130,
      unlockCost: 800,
      maxCount: 3,
      special: '금척의 빛으로 적에게 방어 약화 표식을 새겨 아군 전체 화력을 끌어올리고, 표식이 터질 때 광역 폭발을 일으킵니다.',
      levels: applyUpgradeCosts(130, [
        { damage: 12, range: 180, fireRate: 1.0, projSpeed: 500, armorPierce: true, markPct: 10, markDuration: 3.5 },
        { damage: 19, range: 194, fireRate: 1.12, projSpeed: 520, armorPierce: true, markPct: 20, markDuration: 4.0, unlockNote: '🎯 표식 방어 -20% 강화' },
        { damage: 27, range: 208, fireRate: 1.24, projSpeed: 540, armorPierce: true, markPct: 25, markDuration: 4.2, markAllyPiercePct: 10, unlockNote: '🛡️ 표식 적 아군 관통 +10%' },
        { damage: 37, range: 222, fireRate: 1.36, projSpeed: 560, armorPierce: true, markPct: 30, markDuration: 4.5, markAllyPiercePct: 10, markExplodeDmg: 50, unlockNote: '💥 표식 폭발(50 피해) 해금' },
        { damage: 48, range: 236, fireRate: 1.48, projSpeed: 580, armorPierce: true, markPct: 35, markDuration: 4.8, markAllyPiercePct: 15, markExplodeDmg: 65, splash: 85, unlockNote: '✨ 광역 금척 표식 해금' },
        { damage: 60, range: 250, fireRate: 1.6, projSpeed: 600, armorPierce: true, markPct: 45, markDuration: 5.0, markAllyPiercePct: 15, markExplodeDmg: 100, splash: 95, unlockNote: '👑 방어 -45% + 표식 폭발 2배' },
      ]),
    },

    // ==================== 신규 D 계열 (대공·은신) 6종 ====================
    gubong: {
      id: 'gubong',
      family: 'D',
      tags: ['명소'],
      category: 'dps',
      name: '구봉산 아홉 봉우리',
      emoji: '⛰️',
      bgColor: '#dfeffa',
      accentColor: '#2b6cb0',
      role: '대공 다연발 탄막 사수',
      shortDesc: 'Lv.2 4연발 · Lv.4 대공전용(지상50%) · Lv.6 9연발',
      cost: 110,
      unlockCost: 650,
      maxCount: 4,
      special: '아홉 봉우리에서 쏟아지는 다연발 탄막으로 하늘을 제압합니다. Lv.6에는 무려 9연발을 퍼붓습니다.',
      levels: applyUpgradeCosts(110, [
        { damage: 6, range: 180, fireRate: 1.0, projSpeed: 560, flyingDetect: true, burstCount: 3 },
        { damage: 9, range: 194, fireRate: 1.1, projSpeed: 580, flyingDetect: true, burstCount: 4, unlockNote: '⚡ 4연발 탄막 확장' },
        { damage: 13, range: 208, fireRate: 1.2, projSpeed: 600, flyingDetect: true, burstCount: 5, unlockNote: '⚡ 5연발 탄막 확장' },
        { damage: 18, range: 222, fireRate: 1.3, projSpeed: 620, flyingDetect: true, burstCount: 5, airMult: 1.4, groundModeDamageMult: 0.5, unlockNote: '🪽 대공 특화 전환 (지상 50%)' },
        { damage: 24, range: 236, fireRate: 1.4, projSpeed: 640, flyingDetect: true, burstCount: 7, airMult: 1.4, groundModeDamageMult: 0.5, unlockNote: '⚡ 7연발 탄막 확장' },
        { damage: 30, range: 250, fireRate: 1.5, projSpeed: 660, flyingDetect: true, burstCount: 9, airMult: 1.5, groundModeDamageMult: 0.5, unlockNote: '⛰️ 아홉 봉우리 9연발 완성' },
      ]),
    },
    seongsu: {
      id: 'seongsu',
      family: 'D',
      tags: ['설화', '명소'],
      category: 'dps',
      name: '성수산 수호',
      emoji: '🌲',
      bgColor: '#d8f3df',
      accentColor: '#2b7a4b',
      role: '은신 영구 해제(Decamo) · 대공 감시',
      shortDesc: 'Lv.2 은신공유 · Lv.3 주변 은신 영구 해제(Decamo)+대공 · Lv.4 사거리+8%',
      cost: 100,
      unlockCost: 600,
      maxCount: 4,
      special: '성수산의 맑은 시야로 Lv.3부터 사거리 내 적의 은신(Hidden) 속성을 영구 제거(Decamo)해 일반 타워도 공격할 수 있게 합니다.',
      levels: applyUpgradeCosts(100, [
        { damage: 19, range: 160, fireRate: 1.1, projSpeed: 480, hiddenDetect: true },
        { damage: 30, range: 174, fireRate: 1.24, projSpeed: 500, hiddenDetect: true, aura: { shareHiddenDetect: true }, unlockNote: '👁️ 인접 아군 은신 감지 공유' },
        { damage: 43, range: 188, fireRate: 1.38, projSpeed: 520, hiddenDetect: true, flyingDetect: true, decamoAura: true, aura: { shareHiddenDetect: true }, unlockNote: '🪽 대공 감지 + 👁️ 주변 은신 영구 해제(Decamo)' },
        { damage: 56, range: 202, fireRate: 1.53, projSpeed: 540, hiddenDetect: true, flyingDetect: true, decamoAura: true, aura: { shareHiddenDetect: true, rangeBuff: 0.08 }, unlockNote: '📡 아군 오라 사거리 +8%' },
        { damage: 72, range: 216, fireRate: 1.69, projSpeed: 560, hiddenDetect: true, flyingDetect: true, decamoAura: true, aura: { shareHiddenDetect: true, rangeBuff: 0.08 }, hiddenKillBonusCoin: 1, unlockNote: '🪙 은신 처치 시 코인 +1' },
        { damage: 90, range: 230, fireRate: 1.85, projSpeed: 580, hiddenDetect: true, flyingDetect: true, decamoAura: true, aura: { shareHiddenDetect: true, rangeBuff: 0.10, airDmgBuff: 0.10 }, hiddenKillBonusCoin: 1, unlockNote: '🌟 오라 사거리 +10% + 대공 피해 +10%' },
      ]),
    },
    cherryroad: {
      id: 'cherryroad',
      family: 'D',
      tags: ['명소'],
      category: 'dps',
      name: '마이산 벚꽃길',
      emoji: '🌸',
      bgColor: '#ffe4ef',
      accentColor: '#d6457b',
      role: '대공 꽃잎 장판 스플래시',
      shortDesc: 'Lv.2 스플래시60 · Lv.3 장판2초 · Lv.4 2연발 · Lv.6 비행+15%',
      cost: 105,
      unlockCost: 620,
      maxCount: 5,
      special: '흩날리는 마이산 벚꽃잎으로 공중과 지상을 동시에 덮는 광역 장판을 펼칩니다.',
      levels: applyUpgradeCosts(105, [
        { damage: 9, range: 155, fireRate: 1.3, projSpeed: 460, flyingDetect: true },
        { damage: 14, range: 169, fireRate: 1.44, projSpeed: 480, flyingDetect: true, splash: 60, unlockNote: '🌸 꽃잎 스플래시(60) 해금' },
        { damage: 20, range: 183, fireRate: 1.58, projSpeed: 500, flyingDetect: true, splash: 68, zoneDuration: 2.0, unlockNote: '🌺 2초 꽃잎 장판 해금' },
        { damage: 28, range: 197, fireRate: 1.73, projSpeed: 520, flyingDetect: true, splash: 75, zoneDuration: 2.0, burstCount: 2, unlockNote: '⚡ 2연발 꽃잎 소나기' },
        { damage: 36, range: 211, fireRate: 1.89, projSpeed: 540, flyingDetect: true, splash: 90, zoneDuration: 2.5, burstCount: 2, unlockNote: '💥 스플래시 반경 90 확대' },
        { damage: 46, range: 225, fireRate: 2.05, projSpeed: 560, flyingDetect: true, splash: 96, zoneDuration: 3.0, burstCount: 2, airMult: 1.15, unlockNote: '🪽 3초 장판 + 비행 피해 +15%' },
      ]),
    },
    flower: {
      id: 'flower',
      family: 'D',
      tags: ['농산'],
      category: 'crowd',
      name: '진안 화훼',
      emoji: '💐',
      bgColor: '#fff0f5',
      accentColor: '#c94f8a',
      role: '비행 둔화 · 방어력 영구 파쇄 꽃가루',
      shortDesc: 'Lv.2 비행둔화 · Lv.3 방어력 영구 -12% 파쇄 · Lv.5 -20% 광역파쇄',
      cost: 85,
      unlockCost: 480,
      maxCount: 5,
      special: '진안 고원 화훼 꽃가루로 비행 적을 늦추고, Lv.3부터 적중 대상의 방어력(Defense)을 영구 감소(-12~20%)시켜 아군 화력을 극대화합니다.',
      levels: applyUpgradeCosts(85, [
        { damage: 9, range: 165, fireRate: 0.9, projSpeed: 440, flyingDetect: true },
        { damage: 15, range: 179, fireRate: 1.02, projSpeed: 455, flyingDetect: true, slowFactor: 0.7, slowDuration: 2.5, airSlowOnly: true, unlockNote: '🪽 비행 적 둔화(0.7/2.5초)' },
        { damage: 22, range: 193, fireRate: 1.14, projSpeed: 470, flyingDetect: true, slowFactor: 0.65, slowDuration: 2.8, markPct: 10, markDuration: 3.0, shredOnHit: 0.12, unlockNote: '💔 적 방어력 영구 -12% 파쇄 해금' },
        { damage: 31, range: 207, fireRate: 1.26, projSpeed: 485, flyingDetect: true, slowFactor: 0.55, slowDuration: 3.0, markPct: 10, markDuration: 3.2, splash: 76, shredOnHit: 0.15, unlockNote: '🌸 광역 꽃가루 둔화 + 방어 영구 -15%' },
        { damage: 41, range: 221, fireRate: 1.38, projSpeed: 500, flyingDetect: true, slowFactor: 0.4, slowDuration: 3.5, markPct: 12, markDuration: 3.5, splash: 86, shredOnHit: 0.20, unlockNote: '💔 방어 영구 -20% 파쇄 + 둔화 0.4' },
        { damage: 52, range: 235, fireRate: 1.5, projSpeed: 520, flyingDetect: true, slowFactor: 0.4, slowDuration: 3.5, markPct: 15, markDuration: 3.8, splash: 96, shredOnHit: 0.20, aura: { airSlowPulseInterval: 5 }, unlockNote: '🌬️ 5초마다 주변 비행 둔화 + 방어 -20%' },
      ]),
    },
    cheongsilbae: {
      id: 'cheongsilbae',
      family: 'D',
      tags: ['명소', '설화'],
      category: 'dps',
      name: '은수사 청실배',
      emoji: '🍐',
      bgColor: '#eaf5d6',
      accentColor: '#658c27',
      role: '대공 치명타 · 낙과 폭격수',
      shortDesc: 'Lv.2 치명30% · Lv.3 대공치명2배 · Lv.4 8초강타 · Lv.6 낙과3개',
      cost: 130,
      unlockCost: 750,
      maxCount: 4,
      special: '은수사 청실배나무의 거대한 열매로 비행 적과 보스에게 치명적인 일격을 가합니다.',
      levels: applyUpgradeCosts(130, [
        { damage: 38, range: 150, fireRate: 0.55, projSpeed: 500, flyingDetect: true },
        { damage: 62, range: 166, fireRate: 0.62, projSpeed: 525, flyingDetect: true, critChance: 0.30, critMult: 1.8, unlockNote: '🎯 치명타 30% (1.8배) 해금' },
        { damage: 92, range: 182, fireRate: 0.70, projSpeed: 550, flyingDetect: true, critChance: 0.30, critMult: 1.8, airCritMult: 2.0, unlockNote: '🪽 대공 치명타 2배 해금' },
        { damage: 126, range: 198, fireRate: 0.78, projSpeed: 575, flyingDetect: true, critChance: 0.35, critMult: 1.9, airCritMult: 2.0, heavyShotInterval: 8, heavyShotMult: 2.0, unlockNote: '💥 8초마다 2배 단일 강타' },
        { damage: 166, range: 214, fireRate: 0.86, projSpeed: 600, flyingDetect: true, critChance: 0.40, critMult: 2.0, airCritMult: 2.0, heavyShotInterval: 8, heavyShotMult: 2.0, unlockNote: '🎯 치명타 40% (2.0배) 강화' },
        { damage: 235, range: 230, fireRate: 0.95, projSpeed: 620, flyingDetect: true, critChance: 0.40, critMult: 2.0, airCritMult: 2.0, heavyShotInterval: 8, heavyShotMult: 2.0, dropCount: 3, unlockNote: '🍐 청실배 낙과 3개 폭격' },
      ]),
    },
    haneulma: {
      id: 'haneulma',
      family: 'D',
      tags: ['농산'],
      category: 'dps',
      name: '진안 하늘마',
      emoji: '🍠',
      bgColor: '#ede4f7',
      accentColor: '#7a4ea3',
      role: '저가형 대공 특화 속사수',
      shortDesc: 'Lv.2 공중1.5배 · Lv.4 지상모드(50%) · Lv.5 비행코인+2',
      cost: 60,
      unlockCost: 300,
      maxCount: 6,
      special: '가성비 뛰어난 대공 특화 수호자! 공중 적에게 추가 배율과 처치 보너스 코인을 얻습니다.',
      levels: applyUpgradeCosts(60, [
        { damage: 8, range: 170, fireRate: 1.3, projSpeed: 540, flyingDetect: true },
        { damage: 15, range: 186, fireRate: 1.50, projSpeed: 560, flyingDetect: true, airMult: 1.5, unlockNote: '🪽 공중 피해 1.5배 해금' },
        { damage: 25, range: 202, fireRate: 1.72, projSpeed: 580, flyingDetect: true, airMult: 1.5, slowFactor: 0.8, slowDuration: 2.0, unlockNote: '❄️ 비행 적 둔화(0.8) 해금' },
        { damage: 39, range: 218, fireRate: 1.98, projSpeed: 600, flyingDetect: true, airMult: 1.5, slowFactor: 0.8, slowDuration: 2.0, groundModeDamageMult: 0.5, unlockNote: '🔄 지상 보조 모드(50%) 해금' },
        { damage: 56, range: 234, fireRate: 2.25, projSpeed: 620, flyingDetect: true, airMult: 1.6, slowFactor: 0.78, slowDuration: 2.2, groundModeDamageMult: 0.5, airKillBonusCoin: 2, unlockNote: '🪙 비행 처치 코인 +2' },
        { damage: 76, range: 250, fireRate: 2.55, projSpeed: 640, flyingDetect: true, airMult: 1.8, slowFactor: 0.75, slowDuration: 2.5, groundModeDamageMult: 0.5, airKillBonusCoin: 2, unlockNote: '🪽 공중 피해 1.8배 완성' },
      ]),
    },

    // ==================== 신규 E 계열 (서포트·경제·특수 비전투) 4종 ====================
    reishi: {
      id: 'reishi',
      family: 'E',
      tags: ['농산'],
      category: 'support',
      isSupport: true,
      name: '진안 영지버섯',
      emoji: '🍄',
      bgColor: '#f7e2d4',
      accentColor: '#9c3d1e',
      role: '생명 회복 · 코인 증폭 · 부활 (비전투)',
      shortDesc: '비전투 · 웨이브 생명 회복 · Lv.2 처치코인+10% · Lv.6 부활',
      cost: 140,
      unlockCost: 900,
      maxCount: 3,
      special: '공격하지 않는 영약 서포터! 매 웨이브 생명력을 회복하고 처치 코인을 늘리며 Lv.6에 판당 1회 부활을 제공합니다.',
      levels: applyUpgradeCosts(140, [
        { damage: 0, range: 130, fireRate: 0, regenLives: 1, regenMax: 3 },
        { damage: 0, range: 145, fireRate: 0, regenLives: 1, regenMax: 3, killCoinPct: 10, unlockNote: '🪙 처치 코인 +10% 해금' },
        { damage: 0, range: 160, fireRate: 0, regenLives: 1, regenMax: 5, killCoinPct: 10, unlockNote: '❤️ 생명 회복 상한 5회 확장' },
        { damage: 0, range: 175, fireRate: 0, regenLives: 1, regenMax: 5, killCoinPct: 12, aura: { enemySlow: 0.85 }, unlockNote: '🍄 포자 둔화(0.85) 오라 해금' },
        { damage: 0, range: 190, fireRate: 0, regenLives: 2, regenMax: 5, killCoinPct: 15, aura: { enemySlow: 0.85 }, unlockNote: '❤️ 웨이브당 생명 +2 회복' },
        { damage: 0, range: 210, fireRate: 0, regenLives: 2, regenMax: 5, killCoinPct: 15, aura: { enemySlow: 0.82 }, reviveOnce: { lives: 5 }, unlockNote: '✨ 판당 1회 부활(생명 5) 해금' },
      ]),
    },
    spa: {
      id: 'spa',
      family: 'E',
      tags: ['명소'],
      category: 'support',
      isSupport: true,
      name: '진안홍삼스파',
      emoji: '♨️',
      bgColor: '#ffe5d4',
      accentColor: '#d95826',
      role: '은신 영구 해제 · 방어 파쇄 · 아군 공속 오라 (비전투)',
      shortDesc: '비전투 · Lv.3 주변 은신 영구 해제 + 방어력 영구 -15~25% 파쇄 · 공속+8~20%',
      cost: 130,
      unlockCost: 850,
      maxCount: 3,
      special: '따뜻한 홍삼 온천 증기로 아군 공속을 높이고, Lv.3부터 범위 내 적의 은신(Hidden)을 영구 해제(Decamo)하며 방어력(Defense)을 영구 감소(-15~25%)시킵니다.',
      levels: applyUpgradeCosts(130, [
        { damage: 0, range: 140, fireRate: 0, fireRateBuff: 0.08, discountBuff: 0, rangeBuff: 0, aura: { enemySlow: 0.75 } },
        { damage: 0, range: 155, fireRate: 0, fireRateBuff: 0.10, discountBuff: 0, rangeBuff: 0, aura: { enemySlow: 0.70 }, unlockNote: '♨️ 둔화 0.70 + 공속 +10%' },
        { damage: 0, range: 170, fireRate: 0, fireRateBuff: 0.12, discountBuff: 0, rangeBuff: 0, decamoAura: true, shredAura: 0.15, aura: { enemySlow: 0.65, slowImmuneHalf: true }, unlockNote: '👁️ 은신 영구 해제(Decamo) + 💔 방어 영구 -15%' },
        { damage: 0, range: 185, fireRate: 0, fireRateBuff: 0.14, discountBuff: 0, rangeBuff: 0, decamoAura: true, shredAura: 0.15, aura: { enemySlow: 0.60, slowImmuneHalf: true }, unlockNote: '⚡ 아군 공속 +14% 강화' },
        { damage: 0, range: 200, fireRate: 0, fireRateBuff: 0.17, discountBuff: 0, rangeBuff: 0, decamoAura: true, shredAura: 0.25, aura: { enemySlow: 0.50, slowImmuneHalf: true }, unlockNote: '💔 방어 영구 -25% 파쇄 + 공속 +17%' },
        { damage: 0, range: 220, fireRate: 0, fireRateBuff: 0.20, discountBuff: 0, rangeBuff: 0.15, decamoAura: true, shredAura: 0.25, aura: { enemySlow: 0.45, slowImmuneHalf: true }, unlockNote: '📡 공속 +20% + 사거리 +15% + 은신해제/방어-25%' },
      ]),
    },
    doltab: {
      id: 'doltab',
      family: 'E',
      tags: ['설화', '명소'],
      category: 'support',
      isSupport: true,
      name: '마이산 돌탑',
      emoji: '🪨',
      bgColor: '#e8e4dc',
      accentColor: '#6b6356',
      role: '주기 시간 정지 · 충격파 결계 (비전투)',
      shortDesc: '비전투 · 6초마다 정지(1.2~1.8초) · Lv.5~6 광역 충격파',
      cost: 150,
      unlockCost: 950,
      maxCount: 2,
      special: '무너지지 않는 마이산 돌탑의 신비로운 기운으로 주기적으로 주변 적을 정지시키고 광역 피해를 가합니다.',
      levels: applyUpgradeCosts(150, [
        { damage: 0, range: 120, fireRate: 0, aura: { freezeInterval: 6, freezeDuration: 1.2 } },
        { damage: 0, range: 140, fireRate: 0, aura: { freezeInterval: 6, freezeDuration: 1.2 }, unlockNote: '📡 결계 반경 140 확대' },
        { damage: 0, range: 150, fireRate: 0, aura: { freezeInterval: 6, freezeDuration: 1.5 }, unlockNote: '⏱️ 정지 지속시간 1.5초 강화' },
        { damage: 0, range: 160, fireRate: 0, aura: { freezeInterval: 6, freezeDuration: 1.5, extraTowerSlot: 1 }, unlockNote: '🪨 돌탑 2기 동시 배치 해금' },
        { damage: 0, range: 175, fireRate: 0, aura: { freezeInterval: 6, freezeDuration: 1.5, pulseInterval: 8, pulseDamage: 40 }, unlockNote: '💥 8초마다 광역 충격파(40)' },
        { damage: 0, range: 190, fireRate: 0, aura: { freezeInterval: 6, freezeDuration: 1.8, pulseInterval: 8, pulseDamage: 60 }, unlockNote: '✨ 정지 1.8초 + 광역 충격파(60)' },
      ]),
    },
    yongdam: {
      id: 'yongdam',
      family: 'E',
      tags: ['설화'],
      category: 'support',
      isSupport: true,
      name: '용담호 용',
      emoji: '🐉',
      bgColor: '#d6eefc',
      accentColor: '#1b6ca8',
      role: '주기 용 소환 · 숨결 관통 (비전투)',
      shortDesc: '비전투 소환 · Lv.1 용 30딜 · Lv.5 쌍룡 · Lv.6 200+숨결관통',
      cost: 180,
      unlockCost: 1200,
      maxCount: 2,
      special: '용담호 깊은 물속에서 주기적으로 용을 소환해 전장을 휩씁니다. Lv.5 쌍룡 소환, Lv.6 숨결 관통을 해금합니다.',
      levels: applyUpgradeCosts(180, [
        { damage: 0, range: 160, fireRate: 0, summon: { interval: 12, damage: 30, duration: 3, count: 1 } },
        { damage: 0, range: 175, fireRate: 0, summon: { interval: 11, damage: 50, duration: 3, count: 1 }, unlockNote: '🐉 11초 주기 / 용 피해 50' },
        { damage: 0, range: 190, fireRate: 0, summon: { interval: 10, damage: 70, duration: 3.2, count: 1, slowOnSummon: 0.65 }, unlockNote: '🌊 소환 시 주변 적 둔화' },
        { damage: 0, range: 205, fireRate: 0, summon: { interval: 9, damage: 90, duration: 3.5, count: 1, slowOnSummon: 0.65 }, unlockNote: '🐉 9초 주기 / 용 피해 90' },
        { damage: 0, range: 220, fireRate: 0, summon: { interval: 8, damage: 135, duration: 3.8, count: 2, slowOnSummon: 0.60 }, unlockNote: '🐉🐉 쌍룡 소환 해금' },
        { damage: 0, range: 240, fireRate: 0, summon: { interval: 6, damage: 200, duration: 4.0, count: 2, slowOnSummon: 0.55, breathPierce: true }, unlockNote: '🔥 6초 주기 / 200 피해 + 숨결 관통' },
      ]),
    },
  };

  const TOWER_ORDER = [
    'apple', 'watermelon', 'pig', 'chili', 'farm', 'support', 'redginseng',
    'strawberry', 'balloonflower', 'omija', 'tomato', 'celadon',
    'persimmon', 'melon', 'unilam', 'windcave', 'perilla',
    'deodeok', 'hanwoo', 'geumcheok',
    'gubong', 'seongsu', 'cherryroad', 'flower', 'cheongsilbae', 'haneulma',
    'reishi', 'spa', 'doltab', 'yongdam',
  ];
  const DEFAULT_UNLOCKED = ['apple', 'watermelon', 'pig', 'strawberry', 'tomato'];
  const DEFAULT_LOADOUT = ['apple', 'watermelon', 'pig', 'strawberry', 'tomato'];

  // 진안고원 침입자 + 난이도별 최종 보스 3종!
  const ENEMIES = {
    caterpillar: {
      id: 'caterpillar',
      name: '사과밭 애벌레',
      emoji: '🐛',
      hp: 46,
      speed: 56,
      reward: 8,
      damage: 1,
      radius: 15,
      color: '#7ed957',
    },
    hopper: {
      id: 'hopper',
      name: '고원 메뚜기',
      emoji: '🦗',
      hp: 36,
      speed: 98,
      reward: 10,
      damage: 1,
      radius: 14,
      color: '#a3d95b',
      spreadRunner: true,
      minSpreadInterval: 0.95,
    },
    boar: {
      id: 'boar',
      name: '강철 멧돼지',
      emoji: '🐗',
      hp: 150,
      speed: 44,
      reward: 15,
      damage: 2,
      radius: 17,
      color: '#8c614c',
      defense: 0.35,
      armored: true,
      isElite: true,
      flatArmor: 12,
      aoeResist: 0.45,
    },
    magpie: {
      id: 'magpie',
      name: '비행 곶감 까치',
      emoji: '🐦',
      hp: 86,
      speed: 90,
      reward: 15,
      damage: 2,
      radius: 15,
      color: '#4e678f',
      flying: true,
    },
    mistSlime: {
      id: 'mistSlime',
      name: '은신 물안개 슬라임',
      emoji: '👻',
      hp: 120,
      speed: 58,
      reward: 14,
      damage: 2,
      radius: 18,
      color: '#78d2f5',
      hidden: true,
      splitInto: 'miniMist',
      splitCount: 2,
    },
    miniMist: {
      id: 'miniMist',
      name: '은신 꼬마 물방울',
      emoji: '💧',
      hp: 38,
      speed: 86,
      reward: 5,
      damage: 1,
      radius: 11,
      color: '#a6e5ff',
      hidden: true,
    },
    ironBeetle: {
      id: 'ironBeetle',
      name: '무쇠 장수풍뎅이',
      emoji: '⚙️',
      hp: 165,
      speed: 42,
      reward: 20,
      damage: 2,
      radius: 18,
      color: '#5c6675',
      lead: true,
      armored: true,
      isElite: true,
      defense: 0.40,
      flatArmor: 16,
      aoeResist: 0.45,
    },
    breaker: {
      id: 'breaker',
      name: '마이산 바위 분열체',
      emoji: '🪨',
      hp: 185,
      speed: 46,
      reward: 18,
      damage: 3,
      radius: 19,
      color: '#8e877a',
      armored: true,
      isElite: true,
      defense: 0.35,
      flatArmor: 10,
      isBreaker: true,
      splitInto: 'miniBreaker',
      splitCount: 3,
    },
    miniBreaker: {
      id: 'miniBreaker',
      name: '꼬마 돌멩이',
      emoji: '🧱',
      hp: 46,
      speed: 86,
      reward: 5,
      damage: 1,
      radius: 12,
      color: '#ada698',
      defense: 0.20,
      flatArmor: 4,
    },
    // 중간 보스
    boss: {
      id: 'boss',
      name: '태풍 구름장군',
      emoji: '🌪️',
      hp: 960,
      speed: 35,
      reward: 95,
      damage: 5,
      radius: 25,
      color: '#6b5b95',
      armored: true,
      defense: 0.35,
      flatArmor: 12,
      isBoss: true,
      bossStyle: 'storm',
      stunCooldown: 8.0,
      stunRadius: 165,
      stunDuration: 2.5,
      roarBuff: 'haste',
      roarHasteMult: 1.45,
      roarHasteDur: 3.2,
    },
    // 이지(Easy) 최종 보스 (Wave 20)
    bossEasy: {
      id: 'bossEasy',
      name: '마이산 먹구름 대장',
      emoji: '⛈️',
      hp: 3400,
      speed: 32,
      reward: 180,
      damage: 8,
      radius: 28,
      color: '#5a6b8c',
      armored: true,
      defense: 0.30,
      flatArmor: 14,
      isBoss: true,
      bossStyle: 'easy',
      stunCooldown: 8.5,
      stunRadius: 160,
      stunDuration: 2.5,
      roarBuff: 'haste',
      roarHasteMult: 1.35,
      roarHasteDur: 3.0,
    },
    // 노말(Normal) 최종 보스 (Wave 30)
    bossMolten: {
      id: 'bossMolten',
      name: '홍삼 화염 용왕',
      emoji: '🔥',
      hp: 9600,
      speed: 32,
      reward: 350,
      damage: 10,
      radius: 30,
      color: '#d9481f',
      armored: true,
      defense: 0.38,
      flatArmor: 18,
      isBoss: true,
      bossStyle: 'molten',
      stunCooldown: 7.0,
      stunRadius: 185,
      stunDuration: 3.2,
      roarBuff: 'shield',
      roarShieldPct: 0.10,
      roarHasteMult: 1.35,
      roarHasteDur: 3.5,
    },
    // 헬(Hell) 최종 보스 (Wave 40)
    bossFallen: {
      id: 'bossFallen',
      name: '타락한 진안고원 대마왕',
      emoji: '👑',
      hp: 21000,
      speed: 31,
      reward: 600,
      damage: 10,
      radius: 32,
      color: '#34244d',
      armored: true,
      defense: 0.45,
      flatArmor: 24,
      isBoss: true,
      bossStyle: 'fallen',
      stunCooldown: 6.2,
      stunRadius: 210,
      stunDuration: 4.0,
      roarBuff: 'shield',
      roarShieldPct: 0.12,
      roarHasteMult: 1.45,
      roarHasteDur: 4.0,
    },
  };

  // 기존 세이브/랭킹 호환용 난이도 ID 정규화 (molten -> normal, fallen -> hell)
  function normalizeDifficultyId(diffId) {
    const raw = String(diffId || '').trim().toLowerCase();
    if (raw === 'normal' || raw === 'molten') return 'normal';
    if (raw === 'hell' || raw === 'fallen') return 'hell';
    return 'easy';
  }

  // 3단계 전략 난이도 체계: 🟢 이지 (20W) · 🟠 노말 (30W) · 🔥 헬 (40W)
  const DIFFICULTIES = {
    easy: {
      id: 'easy',
      name: '이지 (Easy)',
      koName: '이지',
      badge: '🟢 이지 (20W)',
      maxWaves: 20,
      finalBossId: 'bossEasy',
      finalBossName: '마이산 먹구름 대장',
      desc: '20웨이브 · 적 체력 85% · 자금 여유 · 12W 이후 중장갑 등장',
      hpMult: 0.85,
      speedMult: 0.96,
      coinBonus: 70,
      waveBonusMult: 1.0,
      sellRate: 0.70,
      startLivesOverride: null,
      leakMult: 1,
      rewardCoins: 350,
      scoreMult: 1.0,
      unlockAt: { defense: 6, hidden: 9, lead: 12, flying: 14, breaker: 16 },
    },
    normal: {
      id: 'normal',
      name: '노말 (Normal)',
      koName: '노말',
      badge: '🟠 노말 (30W)',
      maxWaves: 30,
      finalBossId: 'bossMolten',
      finalBossName: '홍삼 화염 용왕',
      desc: '30웨이브 · 적 체력 135% · 이속 110% · 보너스 감소 · 랭킹 1.8배',
      hpMult: 1.35,
      speedMult: 1.10,
      coinBonus: 20,
      waveBonusMult: 0.82,
      sellRate: 0.70,
      startLivesOverride: null,
      leakMult: 1,
      rewardCoins: 850,
      scoreMult: 1.8,
      unlockAt: { defense: 4, hidden: 7, flying: 10, lead: 11, breaker: 14 },
    },
    hell: {
      id: 'hell',
      name: '헬 (Hell)',
      koName: '헬',
      badge: '🔥 헬 (40W)',
      maxWaves: 40,
      finalBossId: 'bossFallen',
      finalBossName: '타락한 진안고원 대마왕',
      desc: '40웨이브 · 체력 10 제한 · 적 체력 220% · 이속 122% · 환급 50% · 랭킹 3.2배',
      hpMult: 2.20,
      speedMult: 1.22,
      coinBonus: 30,
      waveBonusMult: 0.75,
      sellRate: 0.50,
      startLivesOverride: 10,
      leakMult: 1,
      rewardCoins: 1800,
      scoreMult: 3.2,
      unlockAt: { defense: 3, hidden: 5, lead: 7, flying: 8, breaker: 11 },
    },
  };

  // 웨이브 모디파이어 6종
  const WAVE_MODS = {
    fog: {
      id: 'fog',
      name: '안개',
      emoji: '🌫️',
      desc: '은신 적 +1 · 은신감지 없는 타워 피해 -30%',
      color: '#5c7299',
    },
    storm: {
      id: 'storm',
      name: '폭풍',
      emoji: '⛈️',
      desc: '아군 공속 -12% · 비행 적 +2',
      color: '#455a8a',
    },
    drought: {
      id: 'drought',
      name: '가뭄',
      emoji: '☀️',
      desc: '농장 수입 -30%',
      color: '#c77718',
    },
    harvest: {
      id: 'harvest',
      name: '풍년',
      emoji: '🌾',
      desc: '웨이브/처치 보상 +25% · 적 체력 +10%',
      color: '#3b8c3b',
    },
    northwind: {
      id: 'northwind',
      name: '북풍',
      emoji: '🌬️',
      desc: '비행 적 이동속도 +15%',
      color: '#2b7db8',
    },
    quake: {
      id: 'quake',
      name: '지진',
      emoji: '🌋',
      desc: '8초마다 무작위 타워 2초 기절',
      color: '#a8422b',
    },
  };

  const WAVE_MOD_ORDER = ['fog', 'storm', 'drought', 'harvest', 'northwind', 'quake'];

  const DEFAULT_MOD_SCHEDULES = {
    easy: {
      6: ['harvest'],
      10: ['fog'],
      14: ['northwind'],
      17: ['storm'],
      19: ['quake'],
    },
    normal: {
      6: ['harvest'],
      10: ['fog'],
      14: ['northwind'],
      18: ['drought'],
      22: ['storm'],
      26: ['quake'],
      28: ['fog', 'northwind'],
    },
    hell: {
      5: ['harvest'],
      8: ['fog'],
      12: ['northwind'],
      16: ['drought'],
      20: ['storm'],
      24: ['quake'],
      29: ['fog', 'storm'],
      33: ['drought', 'quake'],
      37: ['storm', 'northwind'],
    },
  };

  function getWaveMods(waveNum, difficultyId = 'easy', modScheduleOverride = null) {
    const dId = normalizeDifficultyId(difficultyId);
    if (modScheduleOverride && modScheduleOverride[waveNum]) {
      return [...modScheduleOverride[waveNum]];
    }
    const sched = DEFAULT_MOD_SCHEDULES[dId] || DEFAULT_MOD_SCHEDULES.easy;
    if (sched[waveNum]) return [...sched[waveNum]];
    const diff = DIFFICULTIES[dId] || DIFFICULTIES.easy;
    if (waveNum > diff.maxWaves && waveNum % 2 === 0) {
      return [WAVE_MOD_ORDER[(waveNum - diff.maxWaves) % WAVE_MOD_ORDER.length]];
    }
    return [];
  }

  // 난이도별 20(이지) / 30(노말) / 40(헬) 웨이브 생성기 (상성 카운터·군집·은신+비행 복합·보스 기믹)
  function getWaveDef(waveNum, difficultyId = 'easy', modScheduleOverride = null) {
    const dId = normalizeDifficultyId(difficultyId);
    const diff = DIFFICULTIES[dId] || DIFFICULTIES.easy;
    const u = diff.unlockAt;
    const maxW = diff.maxWaves;
    const progress = waveNum / maxW;
    const mods = getWaveMods(waveNum, dId, modScheduleOverride);

    // 1. 최종 보스 웨이브 (이지 20W / 노말 30W / 헬 40W)
    if (waveNum === maxW) {
      return {
        mods,
        groups: [
          { type: 'ironBeetle', count: dId === 'easy' ? 6 : dId === 'normal' ? 10 : 14, interval: 0.62 },
          { type: 'breaker', count: dId === 'easy' ? 5 : dId === 'normal' ? 9 : 14, interval: 0.72, delay: 0.7 },
          { type: diff.finalBossId, count: 1, interval: 1.0, delay: 1.3, hpScale: 1.0 },
          { type: 'magpie', count: dId === 'easy' ? 8 : dId === 'normal' ? 14 : 18, interval: 0.36, delay: 1.4 },
          { type: 'mistSlime', count: dId === 'easy' ? 6 : dId === 'normal' ? 11 : 15, interval: 0.55, delay: 1.1 },
        ],
      };
    }

    // 2. 무한 모드 (최종 웨이브 이후)
    if (waveNum > maxW) {
      const extra = waveNum - maxW;
      const scale = 2.0 + extra * 0.45;
      const groups = [
        { type: 'ironBeetle', count: 9 + Math.min(16, extra * 2), interval: 0.50, hpScale: scale },
        { type: 'breaker', count: 8 + Math.min(14, extra * 2), interval: 0.62, delay: 0.5, hpScale: scale },
        { type: 'mistSlime', count: 8 + Math.min(14, extra * 2), interval: 0.54, delay: 0.5, hpScale: scale },
        { type: 'magpie', count: 10 + Math.min(18, extra * 2), interval: 0.38, delay: 0.5, hpScale: scale },
      ];
      if (waveNum % 3 === 0) {
        groups.push({ type: diff.finalBossId, count: 1 + Math.floor(extra / 5), interval: 3.2, delay: 1.0, hpScale: 1.15 + extra * 0.25 });
      }
      return { mods, isSwarm: true, groups };
    }

    // 3. 초반 고정 입문 웨이브 (1~2)
    if (waveNum === 1) {
      return { mods, groups: [{ type: 'caterpillar', count: 7, interval: 0.90 }] };
    }
    if (waveNum === 2) {
      return { mods, groups: [{ type: 'caterpillar', count: 10, interval: 0.78 }, { type: 'hopper', count: 4, interval: 0.65, delay: 0.8 }] };
    }

    // 4. 중간 보스 (이지 10W / 노말 15·25W / 헬 15·25·35W)
    const isMidBoss =
      (dId === 'easy' && waveNum === 10) ||
      (dId !== 'easy' && ((waveNum === 15) || (waveNum === 25 && maxW > 25) || (waveNum === 35 && maxW > 35)));
    if (isMidBoss) {
      const bossMult = waveNum <= 15 ? 1.0 : waveNum === 25 ? 2.2 : 3.6;
      const groups = [
        { type: 'boar', count: 6 + Math.floor(waveNum / 5), interval: 0.78 },
        { type: 'boss', count: waveNum >= 35 ? 2 : 1, interval: 2.8, delay: 1.0, hpScale: bossMult },
      ];
      if (waveNum >= u.breaker) {
        groups.push({ type: 'breaker', count: 4 + Math.floor(waveNum / 8), interval: 0.85, delay: 0.9 });
      } else {
        groups.push({ type: 'hopper', count: 14, interval: 0.34, delay: 0.9 });
      }
      return { mods, groups };
    }

    // 5. 난이도별 특수 속성 첫 등장 시그니처 웨이브
    if (waveNum === u.defense) {
      return { mods, groups: [{ type: 'caterpillar', count: 10, interval: 0.62 }, { type: 'boar', count: 6, interval: 0.95, delay: 0.8 }] };
    }
    if (waveNum === u.hidden) {
      return { mods, groups: [{ type: 'mistSlime', count: 7, interval: 0.92 }, { type: 'hopper', count: 12, interval: 0.42, delay: 0.8 }] };
    }
    if (waveNum === u.flying) {
      return { mods, groups: [{ type: 'magpie', count: 10, interval: 0.58 }, { type: 'boar', count: 6, interval: 0.85, delay: 0.8 }] };
    }
    if (waveNum === u.lead) {
      return { mods, groups: [{ type: 'ironBeetle', count: dId === 'easy' ? 6 : 8, interval: 0.92 }, { type: 'boar', count: 6, interval: 0.80, delay: 0.8 }] };
    }
    if (waveNum === u.breaker) {
      return { mods, isSwarm: true, groups: [{ type: 'breaker', count: 7, interval: 0.95 }, { type: 'hopper', count: 16, interval: 0.32, delay: 0.8 }] };
    }

    // 6. 전략 조합 강제 웨이브: 촘촘한 군집 물량(B 광역 필수) / 은신+비행 복합(D·E 필수) / 중장갑+분열(C+B 필수)
    const swarmWaves = dId === 'easy' ? [8, 15] : dId === 'normal' ? [8, 17, 23] : [6, 13, 21, 31];
    if (swarmWaves.includes(waveNum)) {
      const swarmCnt = dId === 'easy' ? 22 : dId === 'normal' ? 28 : 34;
      const groups = [
        { type: 'hopper', count: swarmCnt, interval: 0.25 },
        { type: waveNum >= u.breaker ? 'breaker' : 'caterpillar', count: waveNum >= u.breaker ? 7 : 18, interval: waveNum >= u.breaker ? 0.72 : 0.30, delay: 0.7 },
      ];
      return { mods, isSwarm: true, groups };
    }

    const stealthAirWaves = dId === 'normal' ? [13, 20, 27] : dId === 'hell' ? [10, 18, 27, 34] : [18];
    if (stealthAirWaves.includes(waveNum)) {
      const mul = dId === 'hell' ? 1.35 : dId === 'normal' ? 1.1 : 0.85;
      return {
        mods,
        groups: [
          { type: 'mistSlime', count: Math.round(9 * mul), interval: 0.58 },
          { type: 'magpie', count: Math.round(12 * mul), interval: 0.40, delay: 0.6 },
          { type: 'hopper', count: Math.round(14 * mul), interval: 0.30, delay: 0.7 },
        ],
      };
    }

    const heavyArmorWaves = dId === 'easy' ? [13, 17] : dId === 'normal' ? [16, 22, 28] : [12, 19, 28, 36];
    if (heavyArmorWaves.includes(waveNum)) {
      const mul = dId === 'hell' ? 1.4 : dId === 'normal' ? 1.15 : 0.85;
      return {
        mods,
        groups: [
          { type: 'ironBeetle', count: Math.round(8 * mul), interval: 0.72 },
          { type: 'boar', count: Math.round(9 * mul), interval: 0.65, delay: 0.6 },
          { type: waveNum >= u.breaker ? 'breaker' : 'mistSlime', count: Math.round(6 * mul), interval: 0.75, delay: 0.7 },
        ],
      };
    }

    // 7. 일반 진행 웨이브 (4웨이브 이후: 물량 잡몹 + 폭발 저항 중장갑 + 분산 질주 고속 러너 균형 혼합)
    const groups = [];
    const baseCount = Math.round(7 + waveNum * (dId === 'hell' ? 0.62 : dId === 'normal' ? 0.52 : 0.42));

    if (waveNum >= 4) {
      // (1) 물량 잡몹 무리 (광역 타워 역할)
      const swarmType =
        progress > 0.58 && waveNum > u.breaker && waveNum % 2 === 1
          ? 'breaker'
          : progress > 0.48 && waveNum > u.hidden && waveNum % 2 === 0
            ? 'mistSlime'
            : 'caterpillar';
      const swarmCount =
        swarmType === 'breaker'
          ? Math.max(3, Math.round(baseCount * 0.28))
          : swarmType === 'mistSlime'
            ? Math.max(4, Math.round(baseCount * 0.38))
            : Math.max(6, Math.round(baseCount * 0.55));
      const swarmInterval = swarmType === 'caterpillar' ? Math.max(0.32, 0.54 - progress * 0.18) : Math.max(0.48, 0.78 - progress * 0.22);
      groups.push({ type: swarmType, count: swarmCount, interval: swarmInterval });

      // (2) 폭발 저항 중장갑 탱커 (단일 딜러 역할 — 4~7W 초반은 소수·부드러운 체력으로 자연스럽게 도입)
      const useLeadTank = waveNum > u.lead && waveNum % 2 === 0;
      const tankType = useLeadTank ? 'ironBeetle' : 'boar';
      const tankCount = waveNum <= 7
        ? (dId === 'hell' ? 3 : 2)
        : Math.max(3, Math.round(baseCount * (useLeadTank ? 0.24 : 0.30)));
      const tankGroup = {
        type: tankType,
        count: tankCount,
        interval: Math.max(0.62, 1.05 - progress * 0.35),
        delay: 0.75,
      };
      if (waveNum <= 7) {
        tankGroup.hpScale = (1 + (waveNum - 1) * 0.08) * 0.82;
      }
      groups.push(tankGroup);

      // (3) 분산 질주 고속 러너 (슬로우/스턴·단일 연사 역할 — 겹치지 않게 넓은 간격으로 질주)
      const useAirEscort = waveNum > u.flying && waveNum % 3 === 1;
      const runnerType = useAirEscort ? 'magpie' : 'hopper';
      const runnerCount = Math.max(4, Math.round(baseCount * (useAirEscort ? 0.34 : 0.38)));
      groups.push({
        type: runnerType,
        count: runnerCount,
        interval: useAirEscort ? Math.max(0.45, 0.65 - progress * 0.16) : 1.05,
        spread: !useAirEscort,
        delay: 0.7,
      });
    } else {
      // 3웨이브 초반 입문 혼합
      const intervalBase = Math.max(0.48, 0.78 - progress * 0.25);
      groups.push({ type: 'caterpillar', count: Math.max(6, Math.round(baseCount * 0.65)), interval: intervalBase });
      groups.push({ type: 'hopper', count: Math.max(4, Math.round(baseCount * 0.45)), interval: 0.95, spread: true, delay: 0.8 });
    }

    return { mods, groups };
  }

  // 진안군 자원 도감 데이터
  const ENCYCLOPEDIA = {
    specialties: [
      {
        emoji: '🫚',
        name: '진안 홍삼 (인삼)',
        tag: '대한민국 홍삼 메카 · 상점 해금',
        desc: '해발 300~400m 진안고원의 큰 일교차 속에서 자라 조직이 단단하고 사포닌 함량이 풍부한 진안 대표 특산물입니다.',
        gameRole: '게임 내: 기본 강철/방어력 관통 · Lv.3 대공 · Lv.4 은신 · Lv.6 2연발',
      },
      {
        emoji: '🐷',
        name: "진안 흑돼지 '깜도야'",
        tag: '진안 대표 축산 브랜드 · 기본 보유',
        desc: '청정 고원의 맑은 물과 공기로 길러 육질이 쫄깃하고 고소한 진안군의 대표 향토 먹거리 브랜드입니다.',
        gameRole: '게임 내: Lv.3 폭발 충격파(강철/방어 관통) · Lv.5 기절 · Lv.6 2연타',
      },
      {
        emoji: '🍎',
        name: '진안 고랭지 사과',
        tag: '고당도·아삭한 식감 · 기본 보유',
        desc: '풍부한 일조량과 서늘한 밤 기온 덕분에 과육이 단단하고 당도가 뛰어난 진안 명품 과일입니다.',
        gameRole: '게임 내: Lv.2 대공 · Lv.3 은신 감지 · Lv.4 범위 · Lv.5 2연사 · Lv.6 3연사',
      },
      {
        emoji: '🌾',
        name: '진안 표고·인삼 농장',
        tag: '100% 원목 표고 & 6년근 인삼 · 상점 해금',
        desc: '참나무 원목 재배 백화고와 진안고원 인삼밭은 지역 농가를 지탱하는 대표 경제 자원입니다.',
        gameRole: '게임 내: 농장형(Farm) 타워 · 매 웨이브 60→1000 고정 수입',
      },
      {
        emoji: '🍉',
        name: '진안 고원 수박',
        tag: '여름 대표 고랭지 과일 · 기본 보유',
        desc: '일교차가 큰 고원에서 재배되어 아삭하고 당도가 높아 여름철 큰 사랑을 받는 진안 특산 수박입니다.',
        gameRole: '게임 내: 시원한 과즙 폭발 광역 둔화 · Lv.6 은신 감지 · 분열 적(Breaker) 특효',
      },
      {
        emoji: '🌶️',
        name: '진안 청정 고추 & 풍물단',
        tag: '청정 농특산물 · 진안홍삼축제 · 상점 해금',
        desc: '맑은 바람에 말린 진안 고추와 신명나는 진안 풍물놀이·홍삼축제 문화는 진안의 활력을 상징합니다.',
        gameRole: '게임 내: 고추(기본 대공·Lv.2 화상·Lv.4 강철 관통) · 풍물단(공속/할인 버프)',
      },
      {
        emoji: '🥕',
        name: '진안 더덕',
        tag: '고원 산채 특산물 · 상점 해금',
        desc: '일교차가 크고 배수가 좋은 진안고원 산간 토양에서 자라 향이 깊고 식감이 아삭한 뿌리 특산물입니다.',
        gameRole: '게임 내: 다중 직선 관통 · Lv.3 강철 관통 · Lv.5 방어력 관통',
      },
      {
        emoji: '🪻',
        name: '진안 도라지',
        tag: '청정 고원 약용작물 · 상점 해금',
        desc: '진안의 맑은 공기와 서늘한 기후에서 재배되는 대표 약용·식용 뿌리 작물로, 차와 정과 등으로 널리 쓰입니다.',
        gameRole: '게임 내: 초장거리 치명타 저격 · Lv.3 첫 타격 둔화 · Lv.4~6 관통',
      },
      {
        emoji: '🫐',
        name: '진안 오미자',
        tag: '다섯 가지 맛 열매 · 상점 해금',
        desc: '단맛·신맛·쓴맛·짠맛·매운맛 다섯 가지 풍미를 지닌 고랭지 열매로, 진안 청정 산간 지역에서 재배됩니다.',
        gameRole: '게임 내: 4~5연발 · 둔화·화상·방어 약화·치명타 복합 딜러',
      },
      {
        emoji: '🍄',
        name: '진안 영지버섯',
        tag: '고원 청정 약용버섯 · 상점 해금',
        desc: '진안의 맑은 숲 환경에서 자라는 약용 버섯으로, 예로부터 건강을 챙기는 귀한 임산물로 활용되어 왔습니다.',
        gameRole: '게임 내: 비전투 서포트 · 매 웨이브 생명 회복 · 처치 코인 보너스 · Lv.6 부활',
      },
      {
        emoji: '🍊',
        name: '진안 씨 없는 곶감',
        tag: '고원 자연 건조 과실 · 상점 해금',
        desc: '씨 없는 감을 진안고원의 차고 건조한 바람에 말려 쫀득한 식감과 자연스러운 단맛을 살린 특산물입니다.',
        gameRole: '게임 내: 광역 강력 둔화 · Lv.3 분열 저항 감소 · Lv.5 둔화 재적용',
      },
      {
        emoji: '🌿',
        name: '진안 깻잎',
        tag: '청정 고원 쌈채소 · 상점 해금',
        desc: '서늘한 진안고원 기후 속에서 자라 잎이 도톰하고 향이 진한 지역 대표 시설·노지 엽채류입니다.',
        gameRole: '게임 내: Lv.2 은신 감지 · Lv.3 아군 은신 공유 · 광역 향기 둔화',
      },
      {
        emoji: '🍅',
        name: '진안 토마토',
        tag: '고랭지 청정 채소 · 기본 보유',
        desc: '낮과 밤의 온도 차가 큰 진안고원에서 자라 과육이 단단하고 풍미가 풍부한 고랭지 토마토입니다.',
        gameRole: '게임 내: 처치할수록 공격력 누적 성장(최대 +50%) · Lv.5 웨이브 스택 유지',
      },
      {
        emoji: '🍓',
        name: '진안 딸기',
        tag: '고원 당도 높은 과실 · 기본 보유',
        desc: '진안의 맑은 물과 풍부한 햇볕을 받고 자라 과육이 단단하고 달콤한 겨울·봄철 대표 과일입니다.',
        gameRole: '게임 내: 초근거리 초고속 연사 · Lv.2 2연사 · Lv.4 처치 공속 중첩',
      },
      {
        emoji: '🍈',
        name: '진안 멜론',
        tag: '고랭지 프리미엄 과일 · 상점 해금',
        desc: '큰 일교차 덕분에 당도가 잘 오르고 네트 무늬가 고운 진안고원의 여름철 고급 과일입니다.',
        gameRole: '게임 내: 초대형 스플래시 포격 · Lv.3 중심부 1.3~1.5배 피해 · Lv.4 2연발',
      },
      {
        emoji: '💐',
        name: '진안 화훼',
        tag: '고랭지 절화·화훼 재배 · 상점 해금',
        desc: '시원한 여름 기온을 활용해 진안고원 일대에서 재배되는 화훼류로, 색감이 선명하고 싱싱함이 오래갑니다.',
        gameRole: '게임 내: 비행 적 특화 둔화 · Lv.3 약점 표식 · Lv.6 5초 주기 비행 둔화',
      },
      {
        emoji: '🍠',
        name: '진안 하늘마',
        tag: '덩굴성 고원 특화 작물 · 상점 해금',
        desc: '땅속이 아닌 덩굴 줄기에 열매가 달리는 특이한 마로, 진안 지역 농가에서 재배하는 이색 건강 농산물입니다.',
        gameRole: '게임 내: 저가형 대공 속사 · Lv.2 공중 1.5배 · Lv.5 비행 처치 코인 +2',
      },
      {
        emoji: '🐄',
        name: '진안 홍삼한우',
        tag: '진안 특화 축산 브랜드 · 상점 해금',
        desc: '진안의 특산물인 홍삼 부산물 등을 활용한 사료와 청정 사육 환경으로 기르는 진안 대표 한우 브랜드입니다.',
        gameRole: '게임 내: Lv.2 방어 무시 · Lv.3 방어 비례 추가 피해 · Lv.4 넉백 돌진',
      },
    ],
    landmarks: [
      {
        mapId: 'maisan',
        emoji: '⛰️',
        name: '마이산 탑사',
        tag: '국가지정 명승 · 말귀 모양 암봉',
        desc: '암마이봉과 수마이봉 사이, 이갑룡 처사가 쌓은 돌탑들이 태풍에도 무너지지 않는 신비로운 진안의 상징입니다.',
      },
      {
        mapId: 'yongdam',
        emoji: '🌊',
        name: '용담호 & 부귀 메타세쿼이아길',
        tag: '드라이브 · 인생샷 명소',
        desc: '탁 트인 용담호 호반 드라이브 코스와 사계절 다른 매력을 뽐내는 부귀 메타세쿼이아 가로수길이 어우러진 힐링 코스입니다.',
      },
      {
        mapId: 'yongdam',
        emoji: '♨️',
        name: '진안홍삼스파',
        tag: '국내 최초 홍삼·한방 테라피',
        desc: '진안 홍삼과 음양오행 테라피를 결합한 웰니스 스파로, 마이산을 바라보는 옥상 노천탕(웜풀)이 유명합니다.',
      },
      {
        mapId: 'unilam',
        emoji: '🌉',
        name: '운일암반일암 & 구름다리',
        tag: '주자천 청정 계곡 · 220m 구름다리',
        desc: '깊은 계곡이라 햇빛이 반나절만 비춘다는 이야기가 전해지는 명소로, 계곡 절경을 한눈에 담는 220m 구름다리가 장관입니다.',
      },
      {
        mapId: 'unilam',
        emoji: '🏔️',
        name: '구봉산 구름다리',
        tag: '아홉 봉우리 명산 · 출렁다리',
        desc: '아홉 개의 뾰족한 기암괴석 봉우리가 능선을 이루며, 구름다리에서 진안고원의 파노라마 절경을 감상할 수 있습니다.',
      },
      {
        mapId: 'yongdam',
        emoji: '🏺',
        name: '도통리 청자요지',
        tag: '성수면 · 국가사적 제551호',
        desc: '전북 진안군 성수면 도통리 일대에 자리한 초기 청자 가마터 유적으로, 국가사적 제551호로 지정되어 보존되고 있습니다.',
      },
      {
        mapId: 'unilam',
        emoji: '❄️',
        name: '풍혈냉천',
        tag: '성수면 좌포리 · 천연 냉기 명소',
        desc: '진안군 성수면 좌포리에 위치한 자연 명소로, 바위 틈에서 찬 바람이 불어 나오고 차가운 샘물이 솟아 여름철 피서지로 알려져 있습니다.',
      },
      {
        mapId: 'maisan',
        emoji: '🍐',
        name: '은수사 청실배나무',
        tag: '천연기념물 제386호 · 마이산 은수사',
        desc: '마이산 은수사 경내에 자라는 오래된 청실배나무로, 생태적·역사적 가치를 인정받아 천연기념물 제386호로 지정되어 있습니다.',
      },
      {
        mapId: 'yongdam',
        emoji: '🌲',
        name: '성수산',
        tag: '진안군 성수면 · 자연휴양림 명산',
        desc: '진안군 성수면에 솟은 산으로, 울창한 숲과 자연휴양림이 어우러져 사계절 산행과 산림 휴양을 즐길 수 있는 명소입니다.',
      },
      {
        mapId: 'maisan',
        emoji: '🌸',
        name: '마이산 벚꽃길',
        tag: '마이산 남부 진입로 · 봄꽃 명소',
        desc: '마이산 남부 진입로 일대를 따라 벚나무가 길게 이어져, 봄철 만개 시기에 진안을 대표하는 벚꽃 터널 경관을 이룹니다.',
      },
      {
        mapId: 'ginsengfield',
        emoji: '🌿',
        name: '진안 홍삼밭 해가림길',
        tag: '진안군 고원 인삼 농원 · 대한민국 홍삼 특구',
        desc: '일교차가 큰 진안고원 곳곳에 펼쳐진 검은 해가림막 인삼밭으로, 정성껏 키운 수삼이 진안 특산 홍삼으로 탄생하는 고장의 자랑입니다.',
      },
      {
        mapId: 'ungchi',
        emoji: '🏯',
        name: '웅치전적지',
        tag: '진안군 부귀면 웅치 · 임진왜란 호남 수호 전적지',
        desc: '1592년 임진왜란 당시 조선 관군과 의병이 호남으로 진격하던 왜군을 험준한 웅치 고갯길에서 결사항전으로 막아낸 역사적인 수호 전적지입니다.',
      },
      {
        mapId: 'sanctuary',
        emoji: '👑',
        name: '진안고원 최종 성역',
        tag: '진안고원 수호 최종 결전지 · 전설의 제단',
        desc: '마이산과 용담호, 구봉산의 기운이 하나로 모이는 진안고원의 수호 성역으로, 봉인된 고원 제단을 개방해 전설의 힘으로 대군을 막아내는 최종 무대입니다.',
      },
    ],
  };

  // 업적 26종 (수집 / 전투 / 조합 / 숙련)
  const ACHIEVEMENTS = [
    // 수집 (7)
    { id: 'col_10', cat: '수집', emoji: '🎒', name: '수호대 수집가', desc: '타워 10종 영구 해금', reward: 100 },
    { id: 'col_20', cat: '수집', emoji: '🧭', name: '고원의 지휘관', desc: '타워 20종 영구 해금', reward: 250 },
    { id: 'col_30', cat: '수집', emoji: '👑', name: '진안 수호대 완전체', desc: '타워 30종 전원 해금', reward: 600 },
    { id: 'book_landmarks', cat: '수집', emoji: '🗺️', name: '진안 관광지 정복', desc: '10개 진안 관광지 모두 클리어', reward: 250 },
    { id: 'book_complete', cat: '수집', emoji: '📖', name: '진안 자원 도감 마스터', desc: '도감 완성 (30종 해금 + 10개 관광지 클리어)', reward: 500 },
    { id: 'stars_6', cat: '수집', emoji: '⭐', name: '별빛 수호자', desc: '누적 별점 6개 달성', reward: 150 },
    { id: 'stars_15', cat: '수집', emoji: '🌟', name: '고원의 별자리', desc: '누적 별점 15개 달성', reward: 400 },

    // 전투 (8)
    { id: 'kill_hidden_50', cat: '전투', emoji: '👁️', name: '안개 너머의 눈', desc: '은신(Hidden) 적 50마리 처치', reward: 150 },
    { id: 'kill_lead_30', cat: '전투', emoji: '⚙️', name: '강철 분쇄자', desc: '강철 중장갑 30마리 처치', reward: 150 },
    { id: 'kill_flying_50', cat: '전투', emoji: '🪽', name: '고원 대공 에이스', desc: '비행(Flying) 적 50마리 처치', reward: 150 },
    { id: 'kill_breaker_30', cat: '전투', emoji: '💥', name: '바위 격파왕', desc: '분열(Breaker) 적 30마리 처치', reward: 150 },
    { id: 'kill_total_500', cat: '전투', emoji: '⚔️', name: '수호대 베테랑', desc: '누적 침입자 500마리 처치', reward: 200 },
    { id: 'clear_easy_25', cat: '전투', emoji: '🟢', name: '고원의 첫 승리', desc: '이지(Easy) 20웨이브 클리어', reward: 150 },
    { id: 'clear_molten_35', cat: '전투', emoji: '🟠', name: '화염을 이긴 자', desc: '노말(Normal) 30웨이브 클리어', reward: 350 },
    { id: 'boss_noleak', cat: '전투', emoji: '🛡️', name: '보스 무누수 완벽 방어', desc: '누수 0(★3)으로 최종 보스 격파 클리어', reward: 350 },

    // 조합 (6)
    { id: 'comp_no_apple_easy', cat: '조합', emoji: '🚫', name: '사과 없이도 든든해', desc: '사과 배치 없이 이지 이상 클리어', reward: 250 },
    { id: 'comp_no_support_molten', cat: '조합', emoji: '💪', name: '순수 화력의 증명', desc: '서포트 타워 0기로 노말 이상 클리어', reward: 400 },
    { id: 'comp_five_family', cat: '조합', emoji: '🌈', name: '오색 진안 연합', desc: 'A·B·C·D·E 5계열 타워 모두 배치해 클리어', reward: 350 },
    { id: 'comp_no_farm_clear', cat: '조합', emoji: '🌾', name: '농장 없이 버텼다', desc: '농장 0기로 스테이지 클리어', reward: 200 },
    { id: 'comp_all_maps_easy', cat: '조합', emoji: '⛰️', name: '진안 전역 수호', desc: '10개 진안 관광지 스테이지 모두 클리어', reward: 300 },
    { id: 'comp_daily_clear', cat: '조합', emoji: '📅', name: '오늘의 수호자', desc: '일일 도전 1회 클리어', reward: 200 },

    // 숙련 (5)
    { id: 'master_lv6_10', cat: '숙련', emoji: '⬆️', name: '만렙 입문자', desc: '타워 Lv.6 달성 누적 10회', reward: 150 },
    { id: 'master_lv6_100', cat: '숙련', emoji: '🏆', name: '진안 만렙 장인', desc: '타워 Lv.6 달성 누적 100회', reward: 500 },
    { id: 'master_evo_1', cat: '숙련', emoji: '✨', name: '첫 번째 진화', desc: '타워 진화 1회 달성', reward: 120 },
    { id: 'master_evo_10', cat: '숙련', emoji: '🌠', name: '진화의 대가', desc: '타워 진화 누적 10회 달성', reward: 400 },
    { id: 'master_daily_streak_3', cat: '숙련', emoji: '🔥', name: '꾸준한 수호대', desc: '일일 도전 3일 연속 클리어', reward: 350 },
  ];

  // BTD6 스타일 '진안 수호 연구소' 영구 패시브 특성 트리 (3개 분야 × 3단계 = 9노드)
  // 수호 연구소 (3계열 × 3항목 = 9종, 각 최대 Lv.5 = 총 45레벨 + Lv.5 마스터 특성 2슬롯 장착)
  const RESEARCH_MAX_LEVEL = 5;
  const RESEARCH_MASTER_MAX_SLOTS = 2;
  const RESEARCH_COSTS = [40, 80, 140, 220, 350];

  const RESEARCH_BRANCHES = [
    { id: 'offense', name: '화력 계열', emoji: '⚔️', color: '#c93b4b', desc: '공격력·공격속도·보스/장갑 특화' },
    { id: 'economy', name: '운영 계열', emoji: '💰', color: '#c47d0e', desc: '시작 골드·판매 환급·웨이브 보너스' },
    { id: 'defense', name: '수호 계열', emoji: '🛡️', color: '#2b7a4b', desc: '생명력·사거리·지휘관 스킬 순환' },
  ];

  // 기존 9종 연구 ID를 그대로 유지하여 구버전 세이브(배열) -> Lv.2 자동 마이그레이션 100% 호환
  const RESEARCH_NODES = [
    // ① 화력 계열 (offense)
    {
      id: 'off_dot_dmg',
      branch: 'offense',
      tier: 1,
      requires: null,
      emoji: '⚔️',
      name: '고원 화력 연마',
      desc: '전체 타워 공격력 +2%/Lv (최대 +10%)',
      maxLevel: RESEARCH_MAX_LEVEL,
      costs: RESEARCH_COSTS,
      cost: RESEARCH_COSTS[0],
      perLevel: { allDamageMult: 0.02 },
      formatLevelEffect: (lv) => `전체 타워 공격력 +${lv * 2}%`,
      masterPerk: {
        id: 'off_dot_dmg',
        emoji: '💥',
        name: '고원의 일격',
        desc: '매 10번째 공격마다 피해량 +25% 강화 일격 발동',
      },
    },
    {
      id: 'off_fire_rate',
      branch: 'offense',
      tier: 2,
      requires: null,
      emoji: '⚡',
      name: '고원 쾌속 장전',
      desc: '전체 타워 공격속도 +1.5%/Lv (최대 +7.5%)',
      maxLevel: RESEARCH_MAX_LEVEL,
      costs: RESEARCH_COSTS,
      cost: RESEARCH_COSTS[0],
      perLevel: { allFireRateMult: 0.015 },
      formatLevelEffect: (lv) => `전체 타워 공속 +${(lv * 1.5).toFixed(1).replace(/\.0$/, '')}%`,
      masterPerk: {
        id: 'off_fire_rate',
        emoji: '🌪️',
        name: '속사 진형',
        desc: '웨이브 시작 후 첫 5초간 전체 타워 공격속도 +15%',
      },
    },
    {
      id: 'off_pierce_dmg',
      branch: 'offense',
      tier: 3,
      requires: null,
      emoji: '🏹',
      name: '장갑·보스 파쇄술',
      desc: '보스·장갑 적 추가 피해 +3%/Lv (최대 +15%)',
      maxLevel: RESEARCH_MAX_LEVEL,
      costs: RESEARCH_COSTS,
      cost: RESEARCH_COSTS[0],
      perLevel: { bossArmorDamageMult: 0.03 },
      formatLevelEffect: (lv) => `보스·장갑 추가 피해 +${lv * 3}%`,
      masterPerk: {
        id: 'off_pierce_dmg',
        emoji: '👑',
        name: '거인 사냥꾼',
        desc: '보스 몬스터 대상 둔화·제어 지속 +20% 및 보스 피해 +10%',
      },
    },
    // ② 운영 계열 (economy)
    {
      id: 'eco_start_cash',
      branch: 'economy',
      tier: 1,
      requires: null,
      emoji: '🪙',
      name: '출격 군자금 증액',
      desc: '시작 골드 +15G/Lv (최대 +75G)',
      maxLevel: RESEARCH_MAX_LEVEL,
      costs: RESEARCH_COSTS,
      cost: RESEARCH_COSTS[0],
      perLevel: { startCashAdd: 15 },
      formatLevelEffect: (lv) => `시작 골드 +${lv * 15}G`,
      masterPerk: {
        id: 'eco_start_cash',
        emoji: '🎁',
        name: '든든한 보급',
        desc: '1웨이브 시작 시 전술 보급금 +40G 추가 지급',
      },
    },
    {
      id: 'eco_sell_refund',
      branch: 'economy',
      tier: 2,
      requires: null,
      emoji: '📦',
      name: '진안 상단 회수술',
      desc: '타워 판매 환급률 +2%/Lv (최대 +10%)',
      maxLevel: RESEARCH_MAX_LEVEL,
      costs: RESEARCH_COSTS,
      cost: RESEARCH_COSTS[0],
      perLevel: { sellRateAdd: 0.02 },
      formatLevelEffect: (lv) => `판매 환급률 +${lv * 2}%`,
      masterPerk: {
        id: 'eco_sell_refund',
        emoji: '♻️',
        name: '알뜰 재설계',
        desc: '매 판 첫 2회 타워 판매 시 100% 전액 환급',
      },
    },
    {
      id: 'eco_first_discount',
      branch: 'economy',
      tier: 3,
      requires: null,
      emoji: '🌾',
      name: '고원 결산 보너스',
      desc: '웨이브 클리어 보너스 골드 +3G/Lv (최대 +15G)',
      maxLevel: RESEARCH_MAX_LEVEL,
      costs: RESEARCH_COSTS,
      cost: RESEARCH_COSTS[0],
      perLevel: { waveBonusAdd: 3 },
      formatLevelEffect: (lv) => `웨이브 보너스 +${lv * 3}G`,
      masterPerk: {
        id: 'eco_first_discount',
        emoji: '💹',
        name: '풍년 이자',
        desc: '매 5웨이브 돌파마다 추가 보너스 골드 +25G 획득',
      },
    },
    // ③ 수호 계열 (defense)
    {
      id: 'def_max_lives',
      branch: 'defense',
      tier: 1,
      requires: null,
      emoji: '❤️',
      name: '마이산 성벽 보강',
      desc: '수호탑 기본 생명력 +1/Lv (최대 +5)',
      maxLevel: RESEARCH_MAX_LEVEL,
      costs: RESEARCH_COSTS,
      cost: RESEARCH_COSTS[0],
      perLevel: { maxLivesAdd: 1 },
      formatLevelEffect: (lv) => `기본 생명력 +${lv}`,
      masterPerk: {
        id: 'def_max_lives',
        emoji: '🛡️',
        name: '불굴의 탑사',
        desc: '판당 1회, 생명력 0 위기에서 체력 3 회복 + 3초 침입자 둔화',
      },
    },
    {
      id: 'def_support_range',
      branch: 'defense',
      tier: 2,
      requires: null,
      emoji: '🔭',
      name: '고원 정찰 시야',
      desc: '전체 타워 사거리 +1.5%/Lv (최대 +7.5%)',
      maxLevel: RESEARCH_MAX_LEVEL,
      costs: RESEARCH_COSTS,
      cost: RESEARCH_COSTS[0],
      perLevel: { allRangeMult: 0.015 },
      formatLevelEffect: (lv) => `전체 타워 사거리 +${(lv * 1.5).toFixed(1).replace(/\.0$/, '')}%`,
      masterPerk: {
        id: 'def_support_range',
        emoji: '👁️',
        name: '탁 트인 시야',
        desc: '전체 사거리 +5% 추가 및 은신·비행 적 대상 피해 +12%',
      },
    },
    {
      id: 'def_skill_cd',
      branch: 'defense',
      tier: 3,
      requires: null,
      emoji: '⏱️',
      name: '지휘관 기운 순환',
      desc: '지휘관·전술 스킬 쿨타임 -2%/Lv (최대 -10%)',
      maxLevel: RESEARCH_MAX_LEVEL,
      costs: RESEARCH_COSTS,
      cost: RESEARCH_COSTS[0],
      perLevel: { skillCooldownReduce: 0.02 },
      formatLevelEffect: (lv) => `스킬 쿨타임 -${lv * 2}%`,
      masterPerk: {
        id: 'def_skill_cd',
        emoji: '🔥',
        name: '지휘관의 기세',
        desc: '판 시작 시 지휘관 궁극기 기세 50% 충전(첫 궁극기 후 쿨타임 50% 즉시 충전)',
      },
    },
  ];

  function getMapPaths(mapDef) {
    if (mapDef && Array.isArray(mapDef.paths) && mapDef.paths.length > 0) {
      return mapDef.paths;
    }
    return mapDef && Array.isArray(mapDef.waypoints) ? [mapDef.waypoints] : [];
  }

  function computeBlockedTiles(mapDef) {
    const blocked = new Set();
    const allPaths = getMapPaths(mapDef);
    for (const wps of allPaths) {
      for (let i = 0; i < wps.length - 1; i++) {
        const [c1, r1] = wps[i];
        const [c2, r2] = wps[i + 1];
        const isAxisInteger =
          (c1 === c2 && Number.isInteger(c1)) || (r1 === r2 && Number.isInteger(r1));
        if (isAxisInteger) {
          const minC = Math.max(0, Math.floor(Math.min(c1, c2)));
          const maxC = Math.min(COLS - 1, Math.ceil(Math.max(c1, c2)));
          const minR = Math.max(0, Math.floor(Math.min(r1, r2)));
          const maxR = Math.min(ROWS - 1, Math.ceil(Math.max(r1, r2)));
          for (let c = minC; c <= maxC; c++) {
            for (let r = minR; r <= maxR; r++) {
              blocked.add(`${c},${r}`);
            }
          }
        } else {
          // 곡선·사선(로터리 회전차로 등)은 타일 중심과 선분 거리(<= 0.65 타일)로 정밀 차단
          const minC = Math.max(0, Math.floor(Math.min(c1, c2) - 1));
          const maxC = Math.min(COLS - 1, Math.ceil(Math.max(c1, c2) + 1));
          const minR = Math.max(0, Math.floor(Math.min(r1, r2) - 1));
          const maxR = Math.min(ROWS - 1, Math.ceil(Math.max(r1, r2) + 1));
          const dx = c2 - c1;
          const dy = r2 - r1;
          const lenSq = dx * dx + dy * dy || 1;
          for (let c = minC; c <= maxC; c++) {
            for (let r = minR; r <= maxR; r++) {
              const t = Math.max(0, Math.min(1, ((c - c1) * dx + (r - r1) * dy) / lenSq));
              const dist = Math.hypot(c - (c1 + t * dx), r - (r1 + t * dy));
              if (dist <= 0.65) {
                blocked.add(`${c},${r}`);
              }
            }
          }
        }
      }
    }
    for (const [pc, pr] of (mapDef.pondTiles || [])) {
      blocked.add(`${pc},${pr}`);
    }
    if (mapDef.streamCol !== null && mapDef.streamCol !== undefined) {
      for (let r = 0; r < ROWS; r++) {
        blocked.add(`${mapDef.streamCol},${r}`);
      }
    }
    const blockTypes = new Set(mapDef.blockedDecorTypes || []);
    for (const d of (mapDef.decor || [])) {
      if (blockTypes.has(d.type)) {
        blocked.add(`${d.col},${d.row}`);
      }
    }
    return blocked;
  }

  function computeCliffTiles(mapDef) {
    const cliffs = new Set();
    for (const [c, r] of (mapDef.cliffTiles || [])) {
      cliffs.add(`${c},${r}`);
    }
    return cliffs;
  }

  function getAllPathPixelPoints(mapDef) {
    return getMapPaths(mapDef).map((wps) =>
      wps.map(([c, r]) => ({
        x: c * TILE + TILE / 2,
        y: r * TILE + TILE / 2,
      }))
    );
  }

  function getPathPixelPoints(mapDef) {
    const all = getAllPathPixelPoints(mapDef);
    return all[0] || [];
  }

  function getWaveClearBonus(waveNum) {
    return 25 + waveNum * 9;
  }

  function getSkipBonus(waveNum) {
    return 15 + waveNum * 6;
  }

  window.JinanTD.CONST = {
    TILE,
    COLS,
    ROWS,
    WIDTH: COLS * TILE,
    HEIGHT: ROWS * TILE,
    MAX_TOWER_LEVEL: 5,
    MAX_DISPLAY_LEVEL: 6,
    MAX_LOADOUT: 5,
    MAX_TOTAL_TOWERS: 25,
    STARTER_LOBBY_COINS: 150,
    CLIFF_RANGE_BONUS: 0.10,
    AOE_MAX_TARGETS: 6,          // 광역 1회 최대 타격 개체 수
    SPLASH_INNER_RATIO: 0.5,     // 광역 중심 50% 이내 100% 피해
    SPLASH_EDGE_MULT: 0.60,      // 광역 바깥 50~100% 60% 피해
    AOE_FIRE_RATE_MULT: 0.85,    // 광역 타워 기본 공속 -15%
    SINGLE_BOSS_ELITE_BONUS: 0.35, // 단일 타겟 보스·엘리트/중장갑 최종 피해 +35%
    ELITE_BOSS_LATE_WAVE_START: 6, // Normal/Hell 중후반 엘리트·보스 HP 보정 시작 웨이브
    ELITE_BOSS_LATE_HP_BONUS: 0.10, // Normal/Hell 6W+ 엘리트·보스 기본 체력 +10%
    DAMAGE_CASH_RATE: 0.22,
    SKIP_UNLOCK_SECONDS: 8,
    INTERMISSION_SECONDS: 6,
    SPA_COOLDOWN: 26,
    PAGODA_COOLDOWN: 34,
  };
  window.JinanTD.TOWER_FAMILIES = TOWER_FAMILIES;
  window.JinanTD.TAGS = TAGS;
  window.JinanTD.WAVE_MODS = WAVE_MODS;
  window.JinanTD.WAVE_MOD_ORDER = WAVE_MOD_ORDER;
  window.JinanTD.MAPS = MAPS;
  window.JinanTD.MAP_ORDER = [
    'maisan',
    'yongdam',
    'unilam',
    'gubong',
    'cheonhwangsa',
    'jucheon',
    'scissors',
    'demisaem',
    'moraejae',
    'crossroads',
    'ginsengfield',
    'ungchi',
    'sanctuary',
  ];
  window.JinanTD.DIFFICULTIES = DIFFICULTIES;
  window.JinanTD.DIFFICULTY_ORDER = ['easy', 'normal', 'hell'];
  window.JinanTD.normalizeDifficultyId = normalizeDifficultyId;
  window.JinanTD.DEFAULT_UNLOCKED = DEFAULT_UNLOCKED;
  window.JinanTD.DEFAULT_LOADOUT = DEFAULT_LOADOUT;
  window.JinanTD.TOWERS = TOWERS;
  window.JinanTD.TOWER_ORDER = TOWER_ORDER;
  window.JinanTD.ENEMIES = ENEMIES;
  window.JinanTD.ENCYCLOPEDIA = ENCYCLOPEDIA;
  window.JinanTD.ACHIEVEMENTS = ACHIEVEMENTS;
  window.JinanTD.RESEARCH_BRANCHES = RESEARCH_BRANCHES;
  window.JinanTD.RESEARCH_NODES = RESEARCH_NODES;
  window.JinanTD.RESEARCH_MAX_LEVEL = RESEARCH_MAX_LEVEL;
  window.JinanTD.RESEARCH_MASTER_MAX_SLOTS = RESEARCH_MASTER_MAX_SLOTS;
  window.JinanTD.RESEARCH_COSTS = RESEARCH_COSTS;
  // ==================== 진안군 학교 · 읍면 점수대항전 마스터 데이터 & Supabase 공개 설정 ====================
  const SUPABASE_CONFIG = {
    url: 'https://jlxsngavjjsflsmuzryk.supabase.co',
    publishableKey: 'sb_publishable_ngK_Vk-kiXooV5eCx5HPwQ_0Ftj6UcK',
  };

  const JINAN_REGIONS = [
    { id: 'jinan_eup', name: '진안읍', emoji: '⛰️' },
    { id: 'yongdam', name: '용담면', emoji: '🌊' },
    { id: 'ancheon', name: '안천면', emoji: '🏞️' },
    { id: 'donghyang', name: '동향면', emoji: '🍉' },
    { id: 'sangjeon', name: '상전면', emoji: '🌿' },
    { id: 'baegun', name: '백운면', emoji: '💧' },
    { id: 'seongsu', name: '성수면', emoji: '🌲' },
    { id: 'maryeong', name: '마령면', emoji: '🌾' },
    { id: 'bugwi', name: '부귀면', emoji: '🛣️' },
    { id: 'jeongcheon', name: '정천면', emoji: '🍂' },
    { id: 'jucheon', name: '주천면', emoji: '🪨' },
    { id: 'other', name: '타지역 응원단', emoji: '🚩' },
  ];

  const JINAN_SCHOOLS = [
    // 초등 (15개교)
    { id: 'jinan_es', name: '진안초', group: '초등', aliases: ['진안초교', '진안초등학교'] },
    { id: 'jinan_jungang_es', name: '진안중앙초', group: '초등', aliases: ['진안중앙초교', '진안중앙초등학교', '중앙초'] },
    { id: 'maryeong_es', name: '마령초', group: '초등', aliases: ['마령초교', '마령초등학교'] },
    { id: 'baegun_es', name: '백운초', group: '초등', aliases: ['백운초교', '백운초등학교'] },
    { id: 'bugwi_es', name: '부귀초', group: '초등', aliases: ['부귀초교', '부귀초등학교'] },
    { id: 'seongsu_es', name: '성수초', group: '초등', aliases: ['성수초교', '성수초등학교'] },
    { id: 'songpung_es', name: '송풍초', group: '초등', aliases: ['송풍초교', '송풍초등학교'] },
    { id: 'ancheon_es', name: '안천초', group: '초등', aliases: ['안천초교', '안천초등학교'] },
    { id: 'ocheon_es', name: '오천초', group: '초등', aliases: ['오천초교', '오천초등학교'] },
    { id: 'oegung_es', name: '외궁초', group: '초등', aliases: ['외궁초교', '외궁초등학교'] },
    { id: 'yongdam_es', name: '용담초', group: '초등', aliases: ['용담초교', '용담초등학교'] },
    { id: 'jangseung_es', name: '장승초', group: '초등', aliases: ['장승초교', '장승초등학교'] },
    { id: 'jeongcheon_es', name: '정천초', group: '초등', aliases: ['정천초교', '정천초등학교'] },
    { id: 'jorim_es', name: '조림초', group: '초등', aliases: ['조림초교', '조림초등학교'] },
    { id: 'jucheon_es', name: '주천초', group: '초등', aliases: ['주천초교', '주천초등학교'] },
    // 중등 (11개교)
    { id: 'jinan_ms', name: '진안중', group: '중등', aliases: ['진안중학교'] },
    { id: 'jinan_girls_ms', name: '진안여중', group: '중등', aliases: ['진안여자중', '진안여자중학교', '진안여중학교'] },
    { id: 'donghyang_ms', name: '동향중', group: '중등', aliases: ['동향중학교'] },
    { id: 'maryeong_ms', name: '마령중', group: '중등', aliases: ['마령중학교'] },
    { id: 'baegun_ms', name: '백운중', group: '중등', aliases: ['백운중학교'] },
    { id: 'bugwi_ms', name: '부귀중', group: '중등', aliases: ['부귀중학교'] },
    { id: 'seongsu_ms', name: '성수중', group: '중등', aliases: ['성수중학교'] },
    { id: 'ancheon_ms', name: '안천중', group: '중등', aliases: ['안천중학교'] },
    { id: 'yongdam_ms', name: '용담중', group: '중등', aliases: ['용담중학교'] },
    { id: 'jeongcheon_ms', name: '정천중', group: '중등', aliases: ['정천중학교'] },
    { id: 'jucheon_ms', name: '주천중', group: '중등', aliases: ['주천중학교'] },
    // 고등 (5개교)
    { id: 'jinan_jeil_hs', name: '진안제일고', group: '고등', aliases: ['제일고', '진안제일고등학교'] },
    { id: 'jinan_tech_hs', name: '진안공업고', group: '고등', aliases: ['진안공고', '진안공업고등학교'] },
    { id: 'maryeong_hs', name: '마령고', group: '고등', aliases: ['마령고등학교'] },
    { id: 'korea_hanbang_hs', name: '한국한방고', group: '고등', aliases: ['한방고', '한국한방고등학교'] },
    { id: 'ancheon_hs', name: '안천고', group: '고등', aliases: ['안천고등학교'] },
    // 기타 (2종)
    { id: 'none', name: '일반 주민 (학교 미소속)', group: '기타', aliases: ['일반·직장인(학교미소속)', '일반주민', '일반', '미소속'] },
    { id: 'outside', name: '관외 학교', group: '기타', aliases: ['관외학교', '기타학교'] },
  ];

  function normalizeJinanSchool(schoolId, rawName = '') {
    const idClean = String(schoolId || '').trim().toLowerCase();
    const noteClean = String(rawName || '').trim().replace(/\s+/g, ' ').slice(0, 32);
    const compactName = noteClean.replace(/\s+/g, '');

    // 1. 표준 ID 직접 매칭
    if (idClean && idClean !== 'custom' && !idClean.startsWith('custom:')) {
      const byId = JINAN_SCHOOLS.find((s) => s.id === idClean);
      if (byId) {
        if (byId.id === 'outside') {
          // 관외 학교 입력창에 실수로 진안 관내 학교 약칭을 넣은 경우에도 표준 학교로 자동 보정!
          if (compactName) {
            const matchedLocal = JINAN_SCHOOLS.find(
              (s) =>
                s.id !== 'none' &&
                s.id !== 'outside' &&
                (s.name === compactName || (Array.isArray(s.aliases) && s.aliases.includes(compactName)))
            );
            if (matchedLocal) {
              return { schoolId: matchedLocal.id, schoolName: matchedLocal.name, outsideSchoolNote: '' };
            }
          }
          return { schoolId: 'outside', schoolName: '관외 학교', outsideSchoolNote: noteClean };
        }
        return { schoolId: byId.id, schoolName: byId.name, outsideSchoolNote: '' };
      }
    }

    // 2. 자유 입력/약칭/구 명칭(예: 진안초교, 진안초등학교) → 표준 명칭 매핑
    if (compactName) {
      for (const s of JINAN_SCHOOLS) {
        if (s.id === 'none' || s.id === 'outside') continue;
        if (s.name === compactName || (Array.isArray(s.aliases) && s.aliases.includes(compactName))) {
          return { schoolId: s.id, schoolName: s.name, outsideSchoolNote: '' };
        }
      }
      if (compactName.includes('일반') || compactName.includes('미소속')) {
        return { schoolId: 'none', schoolName: '일반 주민 (학교 미소속)', outsideSchoolNote: '' };
      }
      return { schoolId: 'outside', schoolName: '관외 학교', outsideSchoolNote: noteClean };
    }

    if (idClean === 'outside' || idClean === 'custom' || idClean.startsWith('custom:')) {
      return { schoolId: 'outside', schoolName: '관외 학교', outsideSchoolNote: noteClean };
    }

    return { schoolId: 'none', schoolName: '일반 주민 (학교 미소속)', outsideSchoolNote: '' };
  }

  const ANTICHEAT_LIMITS = {
    maxWave: 200,
    minSimSecPerWave: 4.0,
    minWallSecPerWave: 1.8,
    maxKillsPerWave: 150,
    baseKillSlack: 200,
    maxSingleScore: { easy: 30000, normal: 75000, molten: 75000, hell: 160000, fallen: 160000 },
    maxSingleBrewCoins: { easy: 2000, normal: 3500, molten: 3500, hell: 6000, fallen: 6000 },
    maxTotalBrewCoins: 5000000,
  };

  // 번개 수호 모드 상수 (DIFFICULTIES 구조·안티치트 매핑을 건드리지 않고 독립 운영)
  const BLITZ = {
    maxWaves: 10,
    startLives: 10,
    coinRate: 0.5,
    submitScore: false,
  };

  // 시즌 축제 테마 상수 (정확한 행사 명칭·기간은 추후 확정 시 이 상수만 교체)
  const SEASON_REDGINSENG_DEFAULT = {
    id: 'jinan_redginseng_festival',
    name: '진안 홍삼축제 시즌',
    startDate: '2026-10-01', // KST YYYY-MM-DD (포함, 추후 일정 상수로 변경 가능)
    endDate: '2026-10-31',   // KST YYYY-MM-DD (포함)
    themeTag: '농산',         // 기존 TAGS 키
    buffPct: 0.15,           // 농산 태그 타워 피해·공속 +15%
    bannerCopy: '진안 홍삼축제 테마 진행 중! [농산] 태그 수호자 피해·공속 +15% & 일일 도전 풍년 고정!',
    titleId: 'season_redginseng',
    themeModId: 'harvest',   // 일일 도전 웨이브 모디파이어 풀에 1개 고정 포함
  };

  const SEASONS = [SEASON_REDGINSENG_DEFAULT];

  // 스테이지 사전 정찰 위협 배지 & 전술 팁 (맵 선택 화면 정찰 리포트용)
  const MAP_RECON = {
    maisan: [
      { id: 'armor_boss', label: '🛡️ 중장갑 보스 출현', tone: 'armor', tip: 'C 관통·대장갑 타워 비중을 높이거나 꿈동산꿀주먹(공격력 버프)·연구소 [거인 사냥꾼] 조합이 유리합니다.' },
      { id: 'mid_hidden', label: '👻 중반 은신 웨이브', tone: 'hidden', tip: '중반부터 투명한 은신 적이 진입합니다. D 대공·은신 타워나 연구소 [탁 트인 시야]를 미리 준비하세요.' },
      { id: 'cliff_sniper', label: '⛰️ 고지대 저격 유리', tone: 'terrain', tip: '고지대 타일에 원거리·대공 타워를 배치하면 사거리 +10% 보너스로 길목 전체를 커버할 수 있습니다.' },
    ],
    yongdam: [
      { id: 'flying_swarm', label: '🦇 비행 군집 주의', tone: 'flying', tip: '호반 구간을 가로지르는 비행 침입자가 많습니다. D 대공 타워(하늘마·구봉산)를 중앙에 배치하세요.' },
      { id: 'armor_boss', label: '🛡️ 강철·중장갑 행렬', tone: 'armor', tip: '일반 연사 타워는 강철·중장갑에 피해가 크게 줄어듭니다. C 관통 타워(더덕·홍삼·한우)를 섞어주세요.' },
      { id: 'fast_rush', label: '⚡ 고속 침입자', tone: 'fast', tip: '직선 구간이 길어 빠른 적이 순식간에 통과합니다. B 광역·둔화 타워로 이동속도를 묶어두세요.' },
    ],
    unilam: [
      { id: 'cliff_sniper', label: '⛰️ 협곡 고지대 요새', tone: 'terrain', tip: '중앙 협곡 고지대에 장거리 타워와 서포트 오라를 모으면 3중 교차 사격이 가능합니다.' },
      { id: 'armor_boss', label: '🛡️ 중장갑 보스 출현', tone: 'armor', tip: '보스 포효 기절에 대비해 힙망이(기절 감경/해제)나 C 관통 극딜 조합을 구성해 보세요.' },
      { id: 'mid_hidden', label: '👻 중반 은신 웨이브', tone: 'hidden', tip: '성수산·들깨 같은 은신 감지/영구 해제(Decamo) 타워를 굽잇길 앞에 두면 안전합니다.' },
    ],
    gubong: [
      { id: 'flying_swarm', label: '🦇 비행 군집 주의', tone: 'flying', tip: '아홉 봉우리 사이로 비행 적이 대거 진입합니다. 고지대에 D 대공 다연발 타워를 배치하세요.' },
      { id: 'mid_hidden', label: '👻 안개 은신 침투', tone: 'hidden', tip: '안개 모디파이어와 은신 적이 겹치기 쉬운 맵입니다. 은신 감지 타워와 서포트 공유 오라가 핵심입니다.' },
      { id: 'armor_boss', label: '🛡️ 중장갑 보스 출현', tone: 'armor', tip: '구불구불한 능선 코너에 C 관통 타워와 꿈동산번개발(공속 오라)을 배치해 보스를 집중 타격하세요.' },
    ],
    cheonhwangsa: [
      { id: 'mid_hidden', label: '👻 숲길 은신 웨이브', tone: 'hidden', tip: '울창한 숲길에서 은신 적이 자주 출현합니다. D 은신 감지 타워를 1~2기 확보해 두세요.' },
      { id: 'swarm_wave', label: '🌊 군집·분열 물량', tone: 'swarm', tip: '3분열 바위와 물량 적이 몰려옵니다. B 광역·둔화 타워와 힙망이(고원 함성) 조합이 효과적입니다.' },
      { id: 'armor_boss', label: '🛡️ 중장갑 보스 출현', tone: 'armor', tip: '후반 보스 체력이 높아 C 관통 타워 2기 이상 또는 연구소 [보스·장갑 추가 피해] 투자를 권장합니다.' },
    ],
    jucheon: [
      { id: 'fast_rush', label: '⚡ 고속 침입자', tone: 'fast', tip: '개활지 생태공원 구간을 빠르게 치고 들어옵니다. B 둔화 타워와 연구소 [속사 진형]으로 초반을 굳히세요.' },
      { id: 'swarm_wave', label: '🌊 군집·분열 물량', tone: 'swarm', tip: '넓은 광역 폭발(수박·운일암·흑돼지)로 다수 적을 한 번에 정리하면 안정적입니다.' },
      { id: 'flying_swarm', label: '🦇 비행 군집 주의', tone: 'flying', tip: '중후반 비행 웨이브에 대비해 대공 가능 타워를 2기 이상 배치해 두세요.' },
    ],
    scissors: [
      { id: 'armor_boss', label: '🛡️ 강철·중장갑 집중', tone: 'armor', tip: '단단한 강철·장갑 적이 뚫고 들어오기 쉽습니다. C 관통 타워와 방어 파쇄(Shred) 조합이 강력합니다.' },
      { id: 'fast_rush', label: '⚡ 고속 침입자', tone: 'fast', tip: '짧은 직선 구간에서 고속 적을 놓치기 쉽습니다. B 둔화 타워와 마이산 돌탑(B)을 적시에 활용하세요.' },
      { id: 'mid_hidden', label: '👻 중반 은신 웨이브', tone: 'hidden', tip: '초반 화력에만 집중하다 은신 웨이브에 뚫릴 수 있습니다. 8웨이브 전까지 은신 감지를 준비하세요.' },
    ],
    demisaem: [
      { id: 'swarm_wave', label: '🌊 장거리 군집 물량', tone: 'swarm', tip: '계곡을 따라 긴 행렬이 쏟아집니다. B 광역·둔화 타워를 코너에 배치해 화력 효율을 극대화하세요.' },
      { id: 'flying_swarm', label: '🦇 비행 군집 주의', tone: 'flying', tip: '고원 상공 비행 침입자를 막기 위해 고지대 D 대공 타워 배치가 매우 유리합니다.' },
      { id: 'armor_boss', label: '🛡️ 중장갑 보스 출현', tone: 'armor', tip: '최종 보스전에서는 C 관통 타워 + E 풍물단(공속 버프) + 연구소 [거인 사냥꾼] 조합을 시험해 보세요.' },
    ],
    moraejae: [
      { id: 'fast_rush', label: '⚡ 굽잇길 고속 돌파', tone: 'fast', tip: '고갯길 커브를 빠르게 통과하는 적에게 취약합니다. B 둔화·기절 타워와 힙망이(스턴)가 큰 힘을 발휘합니다.' },
      { id: 'armor_boss', label: '🛡️ 중장갑 보스 출현', tone: 'armor', tip: '고개 정상 커브에 C 관통·대장갑 타워를 집중 배치하고 공격형 지휘관(꿀주먹·번개발)으로 폭딜하세요.' },
      { id: 'mid_hidden', label: '👻 중반 은신 웨이브', tone: 'hidden', tip: '은신 적이 커브를 몰래 빠져나가지 못하도록 입구 쪽에 은신 감지 타워를 두세요.' },
    ],
    crossroads: [
      { id: 'multi_lane', label: '🔀 Y자형 로터리 합류', tone: 'multi', tip: '1~3W는 좌측 상단 단일 입구, 4W부터 좌·우 상단 2곳에서 동시에 진입해 중앙 로터리에서 합류합니다!' },
      { id: 'swarm_wave', label: '🌊 동시 다발 군집', tone: 'swarm', tip: '중앙 교통섬(고지대 4칸)과 하단 합류 목에 B 광역·둔화 타워를 두면 양쪽 진입로를 한꺼번에 제어할 수 있습니다.' },
      { id: 'armor_boss', label: '🛡️ 중장갑 보스 출현', tone: 'armor', tip: '로터리를 1바퀴 이상 도는 구간에 C 관통·단일 딜러와 서포트 오라를 집중해 보스를 집중 타격하세요.' },
    ],
    ginsengfield: [
      { id: 'zigzag_alley', label: '🌿 3줄 해가림 지그재그', tone: 'swarm', tip: '중앙 골목 해가림막 자재 더미(500G/800G)를 개척하면 3개 이랑 경로를 동시에 타격하는 황금 교차 자리가 열립니다!' },
      { id: 'vitality_cd', label: '❤️‍🔥 원기충전 · 쿨타임 단축', tone: 'fast', tip: '중앙 통로 원기충전 명당(공격력 +15%, 스킬 쿨 -10%)과 800G 특등 홍삼 명당(주변 1칸 공속 +5%)을 인접 조합해 보세요.' },
      { id: 'fortress_boss', label: '🏰 출구 앞 보스 결전', tone: 'armor', tip: '출구 앞 수성 명당(보스 추가 피해 +20%)에 C 단일 딜러를 배치하면 보스 킬러 패시브(+35%)와 합연산으로 막강한 보스 화력을 냅니다!' },
    ],
    ungchi: [
      { id: 'steep_ambush', label: '🏹 고갯길 매복 화망', tone: 'fast', tip: '중턱 굽이 매복 명당 2곳(공속 +20%)에 고속 연사·둔화 타워를 배치해 초반 러시와 물량 웨이브를 꺾으세요.' },
      { id: 'watchtower_clear', label: '🏯 950G 최종 지휘 망루', tone: 'swarm', tip: '전방 진지(700G)와 본진 앞 최종 요새(950G) 목책을 개척하면 지휘 망루 명당(공격력 +20%, 사거리 +15%)이 열려 후반부를 지배합니다!' },
      { id: 'last_stand_boss', label: '⚔️ 정상 성곽 결사항전', tone: 'armor', tip: '정상 성곽 결사항전 명당 2곳(공격력 +20%, 보스/엘리트 추가 피해 +15%)에 C 단일 딜러를 집중 배치해 중장갑 보스를 격파하세요!' },
    ],
    sanctuary: [
      { id: 'dual_sanctuary', label: '🔀 동·서 양면 동시 침공', tone: 'multi', tip: '1~2W 서쪽 관문 단독 진입 후 3W부터 동·서 양쪽 관문에서 동시에 대군이 몰려옵니다. 양측 감시탑 초장거리 명당(+25% 사거리)을 적극 활용하세요!' },
      { id: 'sealed_stones', label: '🗿 700G 수호석 · 1,000G 전설 제단', tone: 'swarm', tip: '좌·우 수호석(각 700G → 공격력 +15%)과 정중앙 봉인된 고원 제단(1,000G → 공+20%·속+15%·사+15% 전설 명당)을 개방하면 전장을 완전히 장악할 수 있습니다!' },
      { id: 'final_rally', label: '👑 대수호탑 최후 방어선', tone: 'armor', tip: '대수호탑 앞 좌우 수호대 결집 명당(공속 +20%)과 중앙 전설 명당에 핵심 딜러·서포터를 배치해 최종 보스를 막아내세요!' },
    ],
  };

  function getActiveSeason(dateKey, opts = {}) {
    if (opts && opts.ignoreSeason) return null;
    const dk = typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey.trim())
      ? dateKey.trim()
      : null;
    if (!dk) return null;
    for (const s of SEASONS) {
      if (dk >= s.startDate && dk <= s.endDate) {
        const [cy, cm, cd] = dk.split('-').map(Number);
        const [ey, em, ed] = s.endDate.split('-').map(Number);
        const curMs = Date.UTC(cy, cm - 1, cd);
        const endMs = Date.UTC(ey, em - 1, ed);
        const daysLeft = Math.max(0, Math.round((endMs - curMs) / 86400000));
        return { ...s, dateKey: dk, daysLeft };
      }
    }
    return null;
  }

  // 전 맵 공통 명당 타일(특수 버프 스팟) 스타일 레지스트리
  const SPECIAL_SPOT_STYLES = {
    sniper: { rgb: '56, 189, 248', stroke: '#38bdf8', pillBg: 'rgba(12, 74, 110, 0.88)', pillText: '#e0f2fe', icon: '🔭', defaultName: '저격 명당' },
    rapid: { rgb: '251, 146, 60', stroke: '#fb923c', pillBg: 'rgba(124, 45, 18, 0.88)', pillText: '#ffedd5', icon: '⚡', defaultName: '화력 명당' },
    guardian: { rgb: '16, 185, 129', stroke: '#10b981', pillBg: 'rgba(6, 78, 59, 0.90)', pillText: '#d1fae5', icon: '🛡️', defaultName: '수호 명당' },
    mist: { rgb: '45, 212, 191', stroke: '#2dd4bf', pillBg: 'rgba(17, 94, 89, 0.90)', pillText: '#ccfbf1', icon: '🌊', defaultName: '물안개 제어 명당' },
    deck: { rgb: '245, 158, 11', stroke: '#f59e0b', pillBg: 'rgba(120, 53, 15, 0.92)', pillText: '#fef3c7', icon: '🪵', defaultName: '수변 데크 명당' },
    vitality: { rgb: '244, 63, 94', stroke: '#fb7185', pillBg: 'rgba(136, 19, 55, 0.90)', pillText: '#ffe4e6', icon: '❤️‍🔥', defaultName: '원기충전 명당' },
    fortress: { rgb: '129, 140, 248', stroke: '#818cf8', pillBg: 'rgba(49, 46, 129, 0.92)', pillText: '#e0e7ff', icon: '🏰', defaultName: '수성 명당' },
    premium_ginseng: { rgb: '234, 179, 8', stroke: '#facc15', pillBg: 'rgba(124, 45, 18, 0.94)', pillText: '#fef08a', icon: '🌟', defaultName: '특등 홍삼 명당' },
    blast: { rgb: '249, 115, 22', stroke: '#fb923c', pillBg: 'rgba(124, 45, 18, 0.92)', pillText: '#ffedd5', icon: '💥', defaultName: '계곡 폭파 암반 명당' },
    pierce_long: { rgb: '14, 165, 233', stroke: '#38bdf8', pillBg: 'rgba(12, 74, 110, 0.90)', pillText: '#e0f2fe', icon: '🏹', defaultName: '관통·장거리 명당' },
    stopline: { rgb: '6, 182, 212', stroke: '#22d3ee', pillBg: 'rgba(22, 78, 99, 0.90)', pillText: '#cffafe', icon: '❄️', defaultName: '저지선 명당' },
    shade: { rgb: '234, 88, 12', stroke: '#fb923c', pillBg: 'rgba(124, 45, 18, 0.92)', pillText: '#ffedd5', icon: '🍂', defaultName: '가로수 그늘 명당' },
    outpost: { rgb: '250, 204, 21', stroke: '#fde047', pillBg: 'rgba(113, 63, 18, 0.94)', pillText: '#fef9c3', icon: '🗼', defaultName: '교량 초소 명당' },
    spring: { rgb: '56, 189, 248', stroke: '#7dd3fc', pillBg: 'rgba(12, 74, 110, 0.92)', pillText: '#e0f2fe', icon: '💧', defaultName: '청정 샘물 명당' },
    forest: { rgb: '34, 197, 94', stroke: '#4ade80', pillBg: 'rgba(20, 83, 45, 0.92)', pillText: '#dcfce7', icon: '🌲', defaultName: '숲지기 명당' },
    last_stand: { rgb: '239, 68, 68', stroke: '#f87171', pillBg: 'rgba(127, 29, 29, 0.94)', pillText: '#fee2e2', icon: '⚔️', defaultName: '결사항전 명당' },
    ambush: { rgb: '245, 158, 11', stroke: '#fbbf24', pillBg: 'rgba(120, 53, 15, 0.92)', pillText: '#fef3c7', icon: '🏹', defaultName: '매복 명당' },
    watchtower: { rgb: '250, 204, 21', stroke: '#fde047', pillBg: 'rgba(124, 45, 18, 0.95)', pillText: '#fef08a', icon: '🏯', defaultName: '지휘 망루 명당' },
    sanctuary_range: { rgb: '56, 189, 248', stroke: '#7dd3fc', pillBg: 'rgba(12, 74, 110, 0.94)', pillText: '#e0f2fe', icon: '🔭', defaultName: '초장거리 성역 명당' },
    rally: { rgb: '249, 115, 22', stroke: '#fb923c', pillBg: 'rgba(124, 45, 18, 0.92)', pillText: '#ffedd5', icon: '⚡', defaultName: '수호대 결집 명당' },
    stone_power: { rgb: '192, 132, 252', stroke: '#c084fc', pillBg: 'rgba(88, 28, 135, 0.94)', pillText: '#f3e8ff', icon: '💎', defaultName: '수호석 명당' },
    legendary: { rgb: '250, 204, 21', stroke: '#fef08a', pillBg: 'rgba(113, 63, 18, 0.96)', pillText: '#fef9c3', icon: '👑', defaultName: '전설 명당' },
    power: { rgb: '248, 113, 113', stroke: '#f87171', pillBg: 'rgba(127, 29, 29, 0.88)', pillText: '#fee2e2', icon: '🔥', defaultName: '강타 명당' },
    crit: { rgb: '192, 132, 252', stroke: '#c084fc', pillBg: 'rgba(88, 28, 135, 0.88)', pillText: '#f3e8ff', icon: '🎯', defaultName: '급소 명당' },
    economy: { rgb: '52, 211, 153', stroke: '#34d399', pillBg: 'rgba(6, 78, 59, 0.88)', pillText: '#d1fae5', icon: '💰', defaultName: '풍년 명당' },
    royal: { rgb: '250, 204, 21', stroke: '#facc15', pillBg: 'rgba(113, 63, 18, 0.92)', pillText: '#fef9c3', icon: '👑', defaultName: '최상급 명당' },
  };

  // 전 맵 공통 골드 개척형 장애물 테마 레지스트리
  const OBSTACLE_THEMES = {
    rotary: { icon: '🌺', label: '로터리 화단 조형물', burstColor: '#ffe066', ringColor: '#f59e0b' },
    boulder: { icon: '🪨', label: '고원 거대 암석', burstColor: '#cbd5e1', ringColor: '#94a3b8' },
    fallen_tree: { icon: '🪵', label: '쓰러진 고목', burstColor: '#d97706', ringColor: '#b45309' },
    brush: { icon: '🌿', label: '우거진 수풀', burstColor: '#4ade80', ringColor: '#22c55e' },
    reeds: { icon: '🌾', label: '수변 갈대밭 & 부표', burstColor: '#fde047', ringColor: '#38bdf8' },
    shade_pile: { icon: '🪵', label: '오래된 해가림막 자재 더미', burstColor: '#fbbf24', ringColor: '#d97706' },
    misty_rock: { icon: '🌫️', label: '안개 낀 암석 지대', burstColor: '#bae6fd', ringColor: '#facc15' },
    mossy_stump: { icon: '🪵', label: '이끼 낀 고목 그루터기', burstColor: '#67e8f9', ringColor: '#38bdf8' },
    barricade: { icon: '🚧', label: '무너진 목책과 바리케이드', burstColor: '#fbbf24', ringColor: '#ef4444' },
    sealed_stone: { icon: '🗿', label: '봉인된 고원의 수호석', burstColor: '#c084fc', ringColor: '#a855f7' },
    sealed_altar: { icon: '⛩️', label: '봉인된 고원 제단', burstColor: '#fde047', ringColor: '#f59e0b' },
    ruins: { icon: '🧱', label: '오래된 돌담 잔해', burstColor: '#e2d4b7', ringColor: '#a8a29e' },
  };

  window.JinanTD.SPECIAL_SPOT_STYLES = SPECIAL_SPOT_STYLES;
  window.JinanTD.OBSTACLE_THEMES = OBSTACLE_THEMES;
  window.JinanTD.BLITZ = BLITZ;
  window.JinanTD.SEASONS = SEASONS;
  window.JinanTD.MAP_RECON = MAP_RECON;
  window.JinanTD.getActiveSeason = getActiveSeason;
  window.JinanTD.SUPABASE_CONFIG = SUPABASE_CONFIG;
  window.JinanTD.JINAN_REGIONS = JINAN_REGIONS;
  window.JinanTD.JINAN_SCHOOLS = JINAN_SCHOOLS;
  window.JinanTD.normalizeJinanSchool = normalizeJinanSchool;
  window.JinanTD.ANTICHEAT_LIMITS = ANTICHEAT_LIMITS;
  window.JinanTD.getWaveDef = getWaveDef;
  window.JinanTD.getWaveClearBonus = getWaveClearBonus;
  window.JinanTD.getSkipBonus = getSkipBonus;
  window.JinanTD.computeBlockedTiles = computeBlockedTiles;
  window.JinanTD.computeCliffTiles = computeCliffTiles;
  window.JinanTD.getMapPaths = getMapPaths;
  window.JinanTD.getAllPathPixelPoints = getAllPathPixelPoints;
  window.JinanTD.getPathPixelPoints = getPathPixelPoints;
})();
