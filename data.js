(function () {
  window.JinanTD = window.JinanTD || {};

  const TILE = 60;
  const COLS = 15;
  const ROWS = 10;

  // 전북특별자치도 진안군 대표 관광지 3종 맵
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
      startCoins: 135,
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
      startCoins: 145,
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
        { type: 'flower', col: 3, row: 5, color: '#9be2ff' },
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
      startCoins: 155,
      startLives: 20,
      waypoints: [
        [-0.5, 2],
        [12, 2],
        [12, 5],
        [2, 5],
        [2, 8],
        [14, 8],
      ],
      pondTiles: [],
      streamCol: 7,
      bridgeRows: [2, 5, 8],
      blockedDecorTypes: ['rock', 'pine'],
      decor: [
        { type: 'rock', col: 5, row: 0 },
        { type: 'rock', col: 9, row: 0 },
        { type: 'rock', col: 13, row: 1 },
        { type: 'rock', col: 0, row: 6 },
        { type: 'pine', col: 1, row: 0 },
        { type: 'pine', col: 11, row: 0 },
        { type: 'pine', col: 14, row: 4 },
        { type: 'pine', col: 0, row: 9 },
        { type: 'pine', col: 12, row: 9 },
        { type: 'flower', col: 4, row: 3, color: '#ffd166' },
        { type: 'flower', col: 10, row: 3, color: '#ff8da1' },
        { type: 'flower', col: 5, row: 6, color: '#9be2ff' },
        { type: 'flower', col: 9, row: 6, color: '#ff9b71' },
      ],
    },
  };

  // 진안군 특산물 수호자 6종
  const TOWERS = {
    apple: {
      id: 'apple',
      hotkey: '1',
      name: '진안 고랭지 사과',
      emoji: '🍎',
      bgColor: '#ffe0e2',
      accentColor: '#e04852',
      role: '빠른 연사 원거리',
      shortDesc: '아삭한 진안 사과를 빠르게 발사!',
      cost: 40,
      maxCount: 8,
      special: '큰 일교차에서 자란 달콤한 진안 사과! 빠른 연사로 초반을 든든히 지켜줍니다.',
      levels: [
        { damage: 13, range: 140, fireRate: 1.55, projSpeed: 470, upgradeCost: 45 },
        { damage: 22, range: 154, fireRate: 1.85, projSpeed: 510, upgradeCost: 75 },
        { damage: 36, range: 170, fireRate: 2.25, projSpeed: 550, upgradeCost: 0 },
      ],
    },
    watermelon: {
      id: 'watermelon',
      hotkey: '2',
      name: '진안 고원 수박',
      emoji: '🍉',
      bgColor: '#d9f6e2',
      accentColor: '#3cb371',
      role: '과즙 폭발 둔화',
      shortDesc: '시원한 수박 과즙으로 침입자 둔화!',
      cost: 65,
      maxCount: 6,
      special: '달콤시원한 진안 고원 수박! 착탄 시 과즙이 튀어 주변 침입자를 크게 느리게 합니다.',
      levels: [
        { damage: 12, range: 134, fireRate: 1.05, projSpeed: 380, slowFactor: 0.56, slowDuration: 2.3, splash: 46, upgradeCost: 60 },
        { damage: 19, range: 150, fireRate: 1.2, projSpeed: 410, slowFactor: 0.46, slowDuration: 2.7, splash: 58, upgradeCost: 95 },
        { damage: 30, range: 168, fireRate: 1.35, projSpeed: 440, slowFactor: 0.36, slowDuration: 3.2, splash: 70, upgradeCost: 0 },
      ],
    },
    pig: {
      id: 'pig',
      hotkey: '3',
      name: "흑돼지 '깜도야'",
      emoji: '🐷',
      bgColor: '#f4e6de',
      accentColor: '#6d5149',
      role: '묵직한 광역 강타',
      shortDesc: '진안 흑돼지 깜도야의 쿵쿵 충격파!',
      cost: 80,
      maxCount: 6,
      special: '진안 명품 흑돼지 깜도야! 통통 튀며 묵직한 고원 충격파로 뭉친 적을 한 번에 강타합니다.',
      levels: [
        { damage: 30, range: 125, fireRate: 0.8, projSpeed: 360, splash: 68, upgradeCost: 75 },
        { damage: 50, range: 138, fireRate: 0.92, projSpeed: 390, splash: 82, upgradeCost: 115 },
        { damage: 82, range: 154, fireRate: 1.06, projSpeed: 420, splash: 98, upgradeCost: 0 },
      ],
    },
    chili: {
      id: 'chili',
      hotkey: '4',
      name: '진안 청정 고추',
      emoji: '🌶️',
      bgColor: '#ffe4cf',
      accentColor: '#e65100',
      role: '초장거리 매운 저격',
      shortDesc: '긴 사거리와 화끈한 매운맛 치명타!',
      cost: 90,
      maxCount: 6,
      special: '청정 진안고원 홍고추! 먼 거리에서도 정확히 저격하며 화끈한 치명타를 터뜨립니다.',
      levels: [
        { damage: 36, range: 205, fireRate: 0.72, projSpeed: 660, critChance: 0.28, critMult: 1.85, upgradeCost: 80 },
        { damage: 60, range: 230, fireRate: 0.85, projSpeed: 700, critChance: 0.35, critMult: 1.95, upgradeCost: 120 },
        { damage: 96, range: 258, fireRate: 1.0, projSpeed: 760, critChance: 0.42, critMult: 2.1, upgradeCost: 0 },
      ],
    },
    shiitake: {
      id: 'shiitake',
      hotkey: '5',
      name: '참나무 표고버섯',
      emoji: '🍄',
      bgColor: '#f2e3d0',
      accentColor: '#8d5b34',
      role: '공속 버프 + 코인 생산',
      shortDesc: '주변 공속 UP & 매 웨이브 코인 선물!',
      cost: 110,
      maxCount: 4,
      special: '100% 참나무 원목 재배 진안 표고(백화고)! 주변 수호자 공속을 높이고 웨이브마다 코인을 생산합니다.',
      levels: [
        { damage: 14, range: 124, fireRate: 0.9, projSpeed: 400, auraBoost: 0.20, waveBonus: 20, upgradeCost: 90 },
        { damage: 24, range: 140, fireRate: 1.05, projSpeed: 430, auraBoost: 0.32, waveBonus: 34, upgradeCost: 135 },
        { damage: 38, range: 158, fireRate: 1.25, projSpeed: 460, auraBoost: 0.45, waveBonus: 52, upgradeCost: 0 },
      ],
    },
    redginseng: {
      id: 'redginseng',
      hotkey: '6',
      name: '진안 홍삼 도사',
      emoji: '🫚',
      bgColor: '#ffe8cc',
      accentColor: '#c94a24',
      role: '사포닌 광역 + 공격력 버프',
      shortDesc: '진안 최고 명물! 사포닌 파동 & 공격력 UP',
      cost: 135,
      maxCount: 4,
      special: '진안의 자부심 홍삼! 황금 사포닌 광역 탄환을 쏘며 주변 수호자의 공격력을 강화합니다.',
      levels: [
        { damage: 34, range: 156, fireRate: 0.78, projSpeed: 410, splash: 60, dmgAura: 0.18, upgradeCost: 110 },
        { damage: 58, range: 172, fireRate: 0.9, projSpeed: 440, splash: 74, dmgAura: 0.28, upgradeCost: 165 },
        { damage: 95, range: 192, fireRate: 1.05, projSpeed: 480, splash: 90, dmgAura: 0.40, upgradeCost: 0 },
      ],
    },
  };

  const TOWER_ORDER = ['apple', 'watermelon', 'pig', 'chili', 'shiitake', 'redginseng'];

  // 진안고원 침입자 6종 + 분열 미니 슬라임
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
    },
    boar: {
      id: 'boar',
      name: '욕심쟁이 멧돼지',
      emoji: '🐗',
      hp: 132,
      speed: 44,
      reward: 15,
      damage: 2,
      radius: 17,
      color: '#8c614c',
    },
    magpie: {
      id: 'magpie',
      name: '곶감 도둑 까치',
      emoji: '🐦',
      hp: 86,
      speed: 90,
      reward: 15,
      damage: 2,
      radius: 15,
      color: '#4e678f',
    },
    mistSlime: {
      id: 'mistSlime',
      name: '용담 물안개 슬라임',
      emoji: '🫧',
      hp: 115,
      speed: 52,
      reward: 12,
      damage: 2,
      radius: 18,
      color: '#78d2f5',
      splitInto: 'miniMist',
      splitCount: 2,
    },
    miniMist: {
      id: 'miniMist',
      name: '꼬마 물방울',
      emoji: '💧',
      hp: 36,
      speed: 82,
      reward: 5,
      damage: 1,
      radius: 11,
      color: '#a6e5ff',
    },
    boss: {
      id: 'boss',
      name: '거대 태풍 구름대왕',
      emoji: '🌪️',
      hp: 720,
      speed: 35,
      reward: 90,
      damage: 5,
      radius: 26,
      color: '#6b5b95',
      isBoss: true,
    },
  };

  // 진안군 자원 도감 데이터 (특산물 & 관광지)
  const ENCYCLOPEDIA = {
    specialties: [
      {
        emoji: '🫚',
        name: '진안 홍삼 (인삼)',
        tag: '대한민국 홍삼 메카',
        desc: '해발 300~400m 진안고원의 큰 일교차 속에서 자라 조직이 단단하고 사포닌 함량이 풍부한 진안 대표 특산물입니다.',
        gameRole: '게임 내: 사포닌 광역 공격 + 주변 수호자 공격력 강화',
      },
      {
        emoji: '🐷',
        name: "진안 흑돼지 '깜도야'",
        tag: '진안 대표 축산 브랜드',
        desc: '청정 고원의 맑은 물과 공기로 길러 육질이 쫄깃하고 고소한 진안군의 대표 향토 먹거리 브랜드입니다.',
        gameRole: '게임 내: 묵직한 고원 스탬프 광역 강타',
      },
      {
        emoji: '🍎',
        name: '진안 고랭지 사과',
        tag: '고당도·아삭한 식감',
        desc: '풍부한 일조량과 서늘한 밤 기온 덕분에 과육이 단단하고 당도가 뛰어난 진안 명품 과일입니다.',
        gameRole: '게임 내: 빠른 연사로 초반을 지키는 기본 수호자',
      },
      {
        emoji: '🍄',
        name: '진안 참나무 표고버섯',
        tag: '100% 원목 친환경 재배',
        desc: '참나무 원목에서 자라 육질이 두텁고 향이 깊은 백화고·흑화고 등 최고급 임산물입니다.',
        gameRole: '게임 내: 주변 수호자 공속 버프 + 매 웨이브 코인 생산',
      },
      {
        emoji: '🍉',
        name: '진안 고원 수박',
        tag: '여름 대표 고랭지 과일',
        desc: '일교차가 큰 고원에서 재배되어 아삭하고 당도가 높아 여름철 큰 사랑을 받는 진안 특산 수박입니다.',
        gameRole: '게임 내: 시원한 과즙 폭발로 범위 둔화(슬로우)',
      },
      {
        emoji: '🌶️',
        name: '진안 청정 고추 & 곶감',
        tag: '청정 고원 농특산물',
        desc: '맑은 바람과 햇살에 말린 진안 고추와 쫀득한 진안 곶감·더덕 등은 진안고원몰에서 사랑받는 명품입니다.',
        gameRole: '게임 내: 초장거리 고화력 치명타 저격수',
      },
    ],
    landmarks: [
      {
        mapId: 'maisan',
        emoji: '⛰️',
        name: '마이산 탑사',
        tag: '국가지정 명승 · 말귀 모양 암봉',
        desc: '암마이봉과 수마이봉 사이, 이갑룡 처사가 30여 년간 쌓은 80여 기의 돌탑이 태풍에도 무너지지 않는 신비로운 진안의 상징입니다.',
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
        desc: '깊은 계곡이라 햇빛이 반나절만 비춘다는 전설이 깃든 명소로, 계곡 절경을 한눈에 담는 220m 구름다리가 장관입니다.',
      },
      {
        mapId: 'unilam',
        emoji: '🏔️',
        name: '구봉산 구름다리',
        tag: '아홉 봉우리 명산 · 출렁다리',
        desc: '아홉 개의 뾰족한 기암괴석 봉우리가 능선을 이루며, 아찔한 구름다리에서 진안고원의 파노라마 절경을 감상할 수 있습니다.',
      },
    ],
  };

  // 15개 기본 웨이브
  const WAVES = [
    { groups: [{ type: 'caterpillar', count: 7, interval: 0.95 }] },
    { groups: [{ type: 'caterpillar', count: 10, interval: 0.85 }, { type: 'hopper', count: 4, interval: 0.72, delay: 1.0 }] },
    { groups: [{ type: 'caterpillar', count: 8, interval: 0.75 }, { type: 'boar', count: 4, interval: 1.15, delay: 1.0 }] },
    { groups: [{ type: 'hopper', count: 10, interval: 0.55 }, { type: 'caterpillar', count: 8, interval: 0.65, delay: 0.8 }] },
    {
      groups: [
        { type: 'boar', count: 4, interval: 1.1 },
        { type: 'boss', count: 1, interval: 1.0, delay: 1.2, hpScale: 0.85 },
        { type: 'caterpillar', count: 6, interval: 0.7, delay: 1.2 },
      ],
    },
    { groups: [{ type: 'mistSlime', count: 6, interval: 1.1 }, { type: 'hopper', count: 9, interval: 0.52, delay: 1.1 }] },
    { groups: [{ type: 'magpie', count: 9, interval: 0.68 }, { type: 'boar', count: 6, interval: 1.0, delay: 1.0 }] },
    { groups: [{ type: 'mistSlime', count: 8, interval: 0.95 }, { type: 'magpie', count: 9, interval: 0.65, delay: 0.9 }] },
    { groups: [{ type: 'boar', count: 10, interval: 0.8 }, { type: 'hopper', count: 14, interval: 0.42, delay: 0.8 }] },
    {
      groups: [
        { type: 'mistSlime', count: 6, interval: 0.9 },
        { type: 'boss', count: 1, interval: 1.0, delay: 1.0, hpScale: 1.6 },
        { type: 'magpie', count: 10, interval: 0.58, delay: 1.2 },
      ],
    },
    { groups: [{ type: 'magpie', count: 14, interval: 0.5 }, { type: 'mistSlime', count: 9, interval: 0.78, delay: 0.8 }] },
    { groups: [{ type: 'boar', count: 14, interval: 0.68 }, { type: 'magpie', count: 12, interval: 0.48, delay: 0.8 }] },
    { groups: [{ type: 'mistSlime', count: 12, interval: 0.7 }, { type: 'hopper', count: 18, interval: 0.35, delay: 0.8 }] },
    { groups: [{ type: 'boar', count: 12, interval: 0.65 }, { type: 'magpie', count: 16, interval: 0.44, delay: 0.7 }, { type: 'mistSlime', count: 8, interval: 0.7, delay: 0.7 }] },
    {
      groups: [
        { type: 'boar', count: 8, interval: 0.65 },
        { type: 'boss', count: 2, interval: 3.4, delay: 1.0, hpScale: 2.3 },
        { type: 'mistSlime', count: 10, interval: 0.65, delay: 1.0 },
        { type: 'magpie', count: 14, interval: 0.44, delay: 0.8 },
      ],
    },
  ];

  function getWaveDef(waveNum) {
    if (waveNum <= WAVES.length) return WAVES[waveNum - 1];
    const extra = waveNum - WAVES.length;
    const scale = 1 + extra * 0.25;
    const groups = [
      { type: 'boar', count: 8 + Math.min(16, extra * 2), interval: 0.55, hpScale: scale },
      { type: 'mistSlime', count: 7 + Math.min(14, extra * 2), interval: 0.62, delay: 0.7, hpScale: scale },
      { type: 'magpie', count: 10 + Math.min(20, extra * 2), interval: 0.4, delay: 0.7, hpScale: scale },
    ];
    if (waveNum % 3 === 0) {
      groups.push({
        type: 'boss',
        count: 1 + Math.floor(extra / 4),
        interval: 2.8,
        delay: 1.0,
        hpScale: 2.5 + extra * 0.58,
      });
    }
    return { groups };
  }

  function computeBlockedTiles(mapDef) {
    const blocked = new Set();
    const wps = mapDef.waypoints;
    for (let i = 0; i < wps.length - 1; i++) {
      const [c1, r1] = wps[i];
      const [c2, r2] = wps[i + 1];
      const minC = Math.max(0, Math.floor(Math.min(c1, c2)));
      const maxC = Math.min(COLS - 1, Math.ceil(Math.max(c1, c2)));
      const minR = Math.max(0, Math.floor(Math.min(r1, r2)));
      const maxR = Math.min(ROWS - 1, Math.ceil(Math.max(r1, r2)));
      for (let c = minC; c <= maxC; c++) {
        for (let r = minR; r <= maxR; r++) {
          blocked.add(`${c},${r}`);
        }
      }
    }
    for (const [pc, pr] of mapDef.pondTiles) {
      blocked.add(`${pc},${pr}`);
    }
    if (mapDef.streamCol !== null && mapDef.streamCol !== undefined) {
      for (let r = 0; r < ROWS; r++) {
        blocked.add(`${mapDef.streamCol},${r}`);
      }
    }
    const blockTypes = new Set(mapDef.blockedDecorTypes || []);
    for (const d of mapDef.decor) {
      if (blockTypes.has(d.type)) {
        blocked.add(`${d.col},${d.row}`);
      }
    }
    return blocked;
  }

  function getPathPixelPoints(mapDef) {
    return mapDef.waypoints.map(([c, r]) => ({
      x: c * TILE + TILE / 2,
      y: r * TILE + TILE / 2,
    }));
  }

  function getWaveClearBonus(waveNum) {
    return 25 + waveNum * 8;
  }

  function getSkipBonus(waveNum) {
    return 15 + waveNum * 5;
  }

  window.JinanTD.CONST = {
    TILE,
    COLS,
    ROWS,
    WIDTH: COLS * TILE,
    HEIGHT: ROWS * TILE,
    MAX_BASE_WAVES: WAVES.length,
    MAX_TOTAL_TOWERS: 25,
    DAMAGE_CASH_RATE: 0.22,
    SKIP_UNLOCK_SECONDS: 8,
    INTERMISSION_SECONDS: 6,
    SPA_COOLDOWN: 26,
    PAGODA_COOLDOWN: 34,
  };
  window.JinanTD.MAPS = MAPS;
  window.JinanTD.MAP_ORDER = ['maisan', 'yongdam', 'unilam'];
  window.JinanTD.TOWERS = TOWERS;
  window.JinanTD.TOWER_ORDER = TOWER_ORDER;
  window.JinanTD.ENEMIES = ENEMIES;
  window.JinanTD.ENCYCLOPEDIA = ENCYCLOPEDIA;
  window.JinanTD.getWaveDef = getWaveDef;
  window.JinanTD.getWaveClearBonus = getWaveClearBonus;
  window.JinanTD.getSkipBonus = getSkipBonus;
  window.JinanTD.computeBlockedTiles = computeBlockedTiles;
  window.JinanTD.getPathPixelPoints = getPathPixelPoints;
})();
