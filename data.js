(function () {
  window.JinanTD = window.JinanTD || {};

  const TILE = 60;
  const COLS = 15;
  const ROWS = 10;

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
      ],
    },
  };

  // TDS 스타일 0~5레벨 타워 7종 (+ 로비 상점 해금 비용 unlockCost!)
  const TOWERS = {
    apple: {
      id: 'apple',
      category: 'dps',
      name: '진안 고랭지 사과',
      emoji: '🍎',
      bgColor: '#ffe0e2',
      accentColor: '#e04852',
      role: '대공/은신 연사 · 기본 딜러',
      shortDesc: 'Lv.1 대공 · Lv.2 은신 · Lv.5 3연사',
      cost: 40,
      unlockCost: 0, // 기본 보유
      maxCount: 8,
      special: 'Lv.1 대공, Lv.2 은신 감지, Lv.3 스플래시, Lv.5 3연사 해금! (납/중장갑은 관통 불가)',
      levels: [
        { damage: 11, range: 135, fireRate: 1.45, projSpeed: 470, upgradeCost: 45 },
        { damage: 16, range: 145, fireRate: 1.65, projSpeed: 490, flyingDetect: true, unlockNote: '🪽 대공 공격 해금', upgradeCost: 85 },
        { damage: 22, range: 158, fireRate: 1.85, projSpeed: 520, flyingDetect: true, hiddenDetect: true, unlockNote: '👁️ 은신 감지 해금', upgradeCost: 160 },
        { damage: 30, range: 170, fireRate: 2.05, projSpeed: 540, flyingDetect: true, hiddenDetect: true, splash: 42, unlockNote: '💥 과즙 스플래시 해금', upgradeCost: 310 },
        { damage: 36, range: 182, fireRate: 2.15, projSpeed: 560, flyingDetect: true, hiddenDetect: true, splash: 48, burstCount: 2, unlockNote: '⚡ 2연사 모드 전환', upgradeCost: 580 },
        { damage: 46, range: 198, fireRate: 2.35, projSpeed: 600, flyingDetect: true, hiddenDetect: true, splash: 56, burstCount: 3, unlockNote: '⚡ 황금 3연사 모드 해금', upgradeCost: 0 },
      ],
    },
    watermelon: {
      id: 'watermelon',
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
      special: '시원한 과즙 폭발로 다수의 적과 분열 적을 묶어둡니다. Lv.5에 은신 감지를 해금합니다.',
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
      category: 'dps',
      name: "흑돼지 '깜도야'",
      emoji: '🐷',
      bgColor: '#f4e6de',
      accentColor: '#6d5149',
      role: '폭발 납 관통 · 충격 기절',
      shortDesc: 'Lv.2 폭발(납 타격) · Lv.4 기절 · Lv.5 2연타',
      cost: 80,
      unlockCost: 0, // 기본 보유
      maxCount: 6,
      special: 'Lv.2 고원 충격파 해금 시 납(Lead) 적 타격 & 방어력 관통 가능! 분열 적과 중장갑에 강력합니다.',
      levels: [
        { damage: 24, range: 120, fireRate: 0.85, projSpeed: 370, upgradeCost: 75 },
        { damage: 36, range: 128, fireRate: 0.95, projSpeed: 390, upgradeCost: 145 },
        { damage: 50, range: 138, fireRate: 1.05, projSpeed: 410, splash: 68, leadPierce: true, armorPierce: true, unlockNote: '💥 폭발 충격파 + ⚙️ 납/방어 관통 해금', upgradeCost: 260 },
        { damage: 68, range: 148, fireRate: 1.15, projSpeed: 430, splash: 82, leadPierce: true, armorPierce: true, upgradeCost: 470 },
        { damage: 92, range: 158, fireRate: 1.25, projSpeed: 450, splash: 94, leadPierce: true, armorPierce: true, stunChance: 0.35, stunDuration: 0.45, unlockNote: '💫 충격 기절(35%) 해금', upgradeCost: 820 },
        { damage: 118, range: 172, fireRate: 1.35, projSpeed: 480, splash: 106, leadPierce: true, armorPierce: true, stunChance: 0.45, stunDuration: 0.55, burstCount: 2, hiddenDetect: true, unlockNote: '⚡ 2연속 강타 + 👁️ 은신 감지', upgradeCost: 0 },
      ],
    },
    chili: {
      id: 'chili',
      category: 'dps',
      name: '진안 청정 고추',
      emoji: '🌶️',
      bgColor: '#ffe4cf',
      accentColor: '#e65100',
      role: '대공 · 화상 도트 · 납 관통 저격',
      shortDesc: '기본 대공 · Lv.1 화상 도트 · Lv.3 납 관통',
      cost: 95,
      unlockCost: 300, // 상점 해금
      maxCount: 6,
      special: '기본 대공 저격! Lv.1 방어 무시 화상(DoT), Lv.2 은신 감지, Lv.3 화염 납(Lead) 관통을 해금합니다.',
      levels: [
        { damage: 30, range: 195, fireRate: 0.72, projSpeed: 650, flyingDetect: true, critChance: 0.22, critMult: 1.8, upgradeCost: 85 },
        { damage: 44, range: 215, fireRate: 0.80, projSpeed: 680, flyingDetect: true, critChance: 0.28, critMult: 1.9, burnDps: 10, burnDuration: 3.0, unlockNote: '🔥 방어 무시 화상 도트(10/s) 해금', upgradeCost: 165 },
        { damage: 64, range: 235, fireRate: 0.90, projSpeed: 710, flyingDetect: true, hiddenDetect: true, critChance: 0.34, critMult: 2.0, burnDps: 16, burnDuration: 3.2, unlockNote: '👁️ 은신 감지 해금', upgradeCost: 300 },
        { damage: 90, range: 255, fireRate: 1.00, projSpeed: 740, flyingDetect: true, hiddenDetect: true, leadPierce: true, critChance: 0.40, critMult: 2.1, burnDps: 24, burnDuration: 3.5, unlockNote: '⚙️ 화염 납(Lead) 관통 해금', upgradeCost: 520 },
        { damage: 126, range: 275, fireRate: 1.12, projSpeed: 780, flyingDetect: true, hiddenDetect: true, leadPierce: true, armorPierce: true, critChance: 0.48, critMult: 2.2, burnDps: 34, burnDuration: 3.8, splash: 58, unlockNote: '💥 화염 폭발 + 방어력 완전 관통', upgradeCost: 900 },
        { damage: 175, range: 300, fireRate: 1.25, projSpeed: 840, flyingDetect: true, hiddenDetect: true, leadPierce: true, armorPierce: true, critChance: 0.58, critMult: 2.4, burnDps: 48, burnDuration: 4.0, splash: 74, unlockNote: '🔥 극화력 치명타 저격(58%)', upgradeCost: 0 },
      ],
    },
    farm: {
      id: 'farm',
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
      category: 'dps',
      name: '진안 홍삼 도사',
      emoji: '🫚',
      bgColor: '#ffe8cc',
      accentColor: '#c94a24',
      role: '최상급 사포닌 관통 에이스',
      shortDesc: '기본 납/방어 관통 · Lv.2 대공 · Lv.5 2연발',
      cost: 140,
      unlockCost: 1000, // 최고급 상점 해금
      maxCount: 4,
      special: 'Lv.0부터 납(Lead)과 방어력(Defense)을 100% 관통하는 사포닌 에너지 파동! Molten·Fallen 핵심 에이스입니다.',
      levels: [
        { damage: 34, range: 150, fireRate: 0.78, projSpeed: 420, splash: 56, leadPierce: true, armorPierce: true, upgradeCost: 120 },
        { damage: 52, range: 162, fireRate: 0.88, projSpeed: 440, splash: 64, leadPierce: true, armorPierce: true, upgradeCost: 230 },
        { damage: 76, range: 175, fireRate: 0.98, projSpeed: 460, splash: 74, leadPierce: true, armorPierce: true, flyingDetect: true, unlockNote: '🪽 대공 사포닌 파동 해금', upgradeCost: 420 },
        { damage: 108, range: 190, fireRate: 1.10, projSpeed: 490, splash: 84, leadPierce: true, armorPierce: true, flyingDetect: true, hiddenDetect: true, unlockNote: '👁️ 은신 감지 해금', upgradeCost: 720 },
        { damage: 150, range: 205, fireRate: 1.22, projSpeed: 520, splash: 94, leadPierce: true, armorPierce: true, flyingDetect: true, hiddenDetect: true, upgradeCost: 1200 },
        { damage: 195, range: 225, fireRate: 1.35, projSpeed: 560, splash: 108, leadPierce: true, armorPierce: true, flyingDetect: true, hiddenDetect: true, burstCount: 2, unlockNote: '⚡ 황금 2연발 사포닌 파동', upgradeCost: 0 },
      ],
    },
  };

  const TOWER_ORDER = ['apple', 'watermelon', 'pig', 'chili', 'farm', 'support', 'redginseng'];
  const DEFAULT_UNLOCKED = ['apple', 'watermelon', 'pig'];
  const DEFAULT_LOADOUT = ['apple', 'watermelon', 'pig'];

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
    },
    boar: {
      id: 'boar',
      name: '강철 멧돼지',
      emoji: '🐗',
      hp: 135,
      speed: 44,
      reward: 15,
      damage: 2,
      radius: 17,
      color: '#8c614c',
      defense: 0.30,
    },
    magpie: {
      id: 'magpie',
      name: '비행 곶감 까치',
      emoji: '🐦',
      hp: 82,
      speed: 88,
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
      hp: 115,
      speed: 54,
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
      hp: 36,
      speed: 82,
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
      hp: 140,
      speed: 42,
      reward: 20,
      damage: 2,
      radius: 18,
      color: '#5c6675',
      lead: true,
      defense: 0.25,
    },
    breaker: {
      id: 'breaker',
      name: '마이산 바위 분열체',
      emoji: '🪨',
      hp: 170,
      speed: 46,
      reward: 18,
      damage: 3,
      radius: 19,
      color: '#8e877a',
      defense: 0.35,
      isBreaker: true,
      splitInto: 'miniBreaker',
      splitCount: 3,
    },
    miniBreaker: {
      id: 'miniBreaker',
      name: '꼬마 돌멩이',
      emoji: '🧱',
      hp: 42,
      speed: 84,
      reward: 5,
      damage: 1,
      radius: 12,
      color: '#ada698',
      defense: 0.20,
    },
    // 중간 보스
    boss: {
      id: 'boss',
      name: '태풍 구름장군',
      emoji: '🌪️',
      hp: 860,
      speed: 35,
      reward: 95,
      damage: 5,
      radius: 25,
      color: '#6b5b95',
      defense: 0.35,
      isBoss: true,
      bossStyle: 'storm',
      stunCooldown: 8.0,
      stunRadius: 155,
      stunDuration: 2.2,
    },
    // Easy 최종 보스 (Wave 25)
    bossEasy: {
      id: 'bossEasy',
      name: '마이산 먹구름 대장',
      emoji: '⛈️',
      hp: 3400,
      speed: 32,
      reward: 180,
      damage: 10,
      radius: 28,
      color: '#5a6b8c',
      defense: 0.25,
      isBoss: true,
      bossStyle: 'easy',
      stunCooldown: 8.5,
      stunRadius: 150,
      stunDuration: 2.0,
    },
    // Molten 최종 보스 (Wave 35)
    bossMolten: {
      id: 'bossMolten',
      name: '홍삼 화염 용왕',
      emoji: '🔥',
      hp: 9200,
      speed: 31,
      reward: 320,
      damage: 15,
      radius: 30,
      color: '#d9481f',
      defense: 0.35,
      isBoss: true,
      bossStyle: 'molten',
      stunCooldown: 7.2,
      stunRadius: 175,
      stunDuration: 2.6,
    },
    // Fallen 최종 보스 (Wave 40)
    bossFallen: {
      id: 'bossFallen',
      name: '타락한 진안고원 대마왕',
      emoji: '👑',
      hp: 18500,
      speed: 30,
      reward: 500,
      damage: 20,
      radius: 32,
      color: '#34244d',
      defense: 0.45,
      isBoss: true,
      bossStyle: 'fallen',
      stunCooldown: 6.4,
      stunRadius: 195,
      stunDuration: 3.0,
    },
  };

  // TDS 3단계 난이도 모드 (Easy 25 / Molten 35 / Fallen 40)
  const DIFFICULTIES = {
    easy: {
      id: 'easy',
      name: 'Easy',
      koName: '쉬움',
      badge: '🟢 Easy (25W)',
      maxWaves: 25,
      finalBossId: 'bossEasy',
      finalBossName: '마이산 먹구름 대장',
      desc: '25웨이브 · 적 체력 85% · 완만한 특수 속성 도입',
      hpMult: 0.85,
      speedMult: 0.95,
      coinBonus: 50,
      rewardCoins: 350,
      unlockAt: { defense: 5, hidden: 10, flying: 14, lead: 17, breaker: 20 },
    },
    molten: {
      id: 'molten',
      name: 'Molten',
      koName: '몰튼',
      badge: '🔥 Molten (35W)',
      maxWaves: 35,
      finalBossId: 'bossMolten',
      finalBossName: '홍삼 화염 용왕',
      desc: '35웨이브 · 적 체력 110% · 빠른 특수 웨이브 전개',
      hpMult: 1.10,
      speedMult: 1.03,
      coinBonus: 20,
      rewardCoins: 700,
      unlockAt: { defense: 4, hidden: 8, flying: 11, lead: 13, breaker: 16 },
    },
    fallen: {
      id: 'fallen',
      name: 'Fallen',
      koName: '폴른',
      badge: '💀 Fallen (40W)',
      maxWaves: 40,
      finalBossId: 'bossFallen',
      finalBossName: '타락한 진안고원 대마왕',
      desc: '40웨이브 · 적 체력 145% · 초반부터 은신·납·비행 압박',
      hpMult: 1.45,
      speedMult: 1.12,
      coinBonus: 40,
      rewardCoins: 1250,
      unlockAt: { defense: 3, hidden: 6, lead: 8, flying: 10, breaker: 12 },
    },
  };

  // 난이도별 25 / 35 / 40 웨이브 분리 생성기 (등장 타이밍·체력 곡선·최종 보스 완전 분리!)
  function getWaveDef(waveNum, difficultyId = 'easy') {
    const diff = DIFFICULTIES[difficultyId] || DIFFICULTIES.easy;
    const u = diff.unlockAt;
    const maxW = diff.maxWaves;
    const progress = waveNum / maxW;

    // 1. 최종 보스 웨이브 (Easy 25 / Molten 35 / Fallen 40)
    if (waveNum === maxW) {
      return {
        groups: [
          { type: 'ironBeetle', count: difficultyId === 'easy' ? 5 : difficultyId === 'molten' ? 9 : 12, interval: 0.7 },
          { type: 'breaker', count: difficultyId === 'easy' ? 4 : difficultyId === 'molten' ? 8 : 12, interval: 0.8, delay: 0.8 },
          { type: diff.finalBossId, count: 1, interval: 1.0, delay: 1.4, hpScale: 1.0 },
          { type: 'magpie', count: difficultyId === 'easy' ? 6 : 12, interval: 0.45, delay: 1.5 },
          { type: 'mistSlime', count: difficultyId === 'easy' ? 5 : 10, interval: 0.65, delay: 1.2 },
        ],
      };
    }

    // 2. 무한 모드 (최종 웨이브 이후)
    if (waveNum > maxW) {
      const extra = waveNum - maxW;
      const scale = 2.0 + extra * 0.42;
      const groups = [
        { type: 'ironBeetle', count: 8 + Math.min(14, extra * 2), interval: 0.55, hpScale: scale },
        { type: 'breaker', count: 7 + Math.min(12, extra * 2), interval: 0.68, delay: 0.6, hpScale: scale },
        { type: 'mistSlime', count: 7 + Math.min(12, extra * 2), interval: 0.6, delay: 0.6, hpScale: scale },
        { type: 'magpie', count: 9 + Math.min(16, extra * 2), interval: 0.42, delay: 0.6, hpScale: scale },
      ];
      if (waveNum % 3 === 0) {
        groups.push({ type: diff.finalBossId, count: 1 + Math.floor(extra / 5), interval: 3.5, delay: 1.0, hpScale: 1.1 + extra * 0.25 });
      }
      return { groups };
    }

    // 3. 초반 고정 입문 웨이브 (1~2)
    if (waveNum === 1) {
      return { groups: [{ type: 'caterpillar', count: 6, interval: 0.95 }] };
    }
    if (waveNum === 2) {
      return { groups: [{ type: 'caterpillar', count: 9, interval: 0.85 }, { type: 'hopper', count: 3, interval: 0.72, delay: 0.9 }] };
    }

    // 4. 난이도별 특수 속성 첫 등장 시그니처 웨이브
    const groups = [];
    const baseCount = Math.round(6 + waveNum * (difficultyId === 'fallen' ? 0.55 : difficultyId === 'molten' ? 0.45 : 0.36));

    // 중간 보스 (15, 25, 35 중 최종 웨이브가 아닌 경우)
    const isMidBoss = (waveNum === 15) || (waveNum === 25 && maxW > 25) || (waveNum === 35 && maxW > 35);
    if (isMidBoss) {
      const bossMult = waveNum === 15 ? 1.0 : waveNum === 25 ? 2.2 : 3.6;
      groups.push({ type: 'boar', count: 5 + Math.floor(waveNum / 6), interval: 0.9 });
      groups.push({ type: 'boss', count: waveNum >= 35 ? 2 : 1, interval: 3.0, delay: 1.1, hpScale: bossMult });
      if (waveNum >= u.breaker) {
        groups.push({ type: 'breaker', count: 3 + Math.floor(waveNum / 10), interval: 1.0, delay: 1.0 });
      } else {
        groups.push({ type: 'hopper', count: 8, interval: 0.5, delay: 1.0 });
      }
      return { groups };
    }

    if (waveNum === u.defense) {
      return { groups: [{ type: 'caterpillar', count: 8, interval: 0.75 }, { type: 'boar', count: 5, interval: 1.1, delay: 0.9 }] };
    }
    if (waveNum === u.hidden) {
      return { groups: [{ type: 'mistSlime', count: 6, interval: 1.05 }, { type: 'hopper', count: 8, interval: 0.55, delay: 1.0 }] };
    }
    if (waveNum === u.flying) {
      return { groups: [{ type: 'magpie', count: 8, interval: 0.7 }, { type: 'boar', count: 6, interval: 0.95, delay: 0.9 }] };
    }
    if (waveNum === u.lead) {
      return { groups: [{ type: 'ironBeetle', count: 6, interval: 1.05 }, { type: 'caterpillar', count: 10, interval: 0.6, delay: 0.9 }] };
    }
    if (waveNum === u.breaker) {
      return { groups: [{ type: 'breaker', count: 5, interval: 1.15 }, { type: 'hopper', count: 10, interval: 0.48, delay: 0.9 }] };
    }

    // 5. 일반 진행 웨이브 (현재까지 해금된 속성 풀에서 조합)
    const pool = ['caterpillar', 'hopper'];
    if (waveNum > u.defense) pool.push('boar');
    if (waveNum > u.hidden) pool.push('mistSlime');
    if (waveNum > u.flying) pool.push('magpie');
    if (waveNum > u.lead) pool.push('ironBeetle');
    if (waveNum > u.breaker) pool.push('breaker');

    // 후반에는 애벌레 대신 강화 적 비중 상승
    const activePool = progress > 0.45 ? pool.filter((t) => t !== 'caterpillar') : pool;
    const g1Type = activePool[(waveNum * 2) % activePool.length];
    const g2Type = activePool[(waveNum * 2 + 1) % activePool.length];
    const g3Type = activePool[(waveNum * 2 + 2) % activePool.length];

    const intervalBase = Math.max(0.36, 0.85 - progress * 0.42);
    groups.push({ type: g1Type, count: Math.max(4, Math.round(baseCount * 0.6)), interval: intervalBase });
    if (g2Type !== g1Type) {
      groups.push({ type: g2Type, count: Math.max(4, Math.round(baseCount * 0.55)), interval: intervalBase * 1.08, delay: 0.85 });
    }
    if (progress > 0.5 && g3Type !== g1Type && g3Type !== g2Type) {
      groups.push({ type: g3Type, count: Math.max(3, Math.round(baseCount * 0.45)), interval: intervalBase * 1.12, delay: 0.8 });
    }

    return { groups };
  }

  // 진안군 자원 도감 데이터
  const ENCYCLOPEDIA = {
    specialties: [
      {
        emoji: '🫚',
        name: '진안 홍삼 (인삼)',
        tag: '대한민국 홍삼 메카 · 상점 해금',
        desc: '해발 300~400m 진안고원의 큰 일교차 속에서 자라 조직이 단단하고 사포닌 함량이 풍부한 진안 대표 특산물입니다.',
        gameRole: '게임 내: 기본 납/방어력 관통 · Lv.2 대공 · Lv.3 은신 · Lv.5 2연발',
      },
      {
        emoji: '🐷',
        name: "진안 흑돼지 '깜도야'",
        tag: '진안 대표 축산 브랜드 · 기본 보유',
        desc: '청정 고원의 맑은 물과 공기로 길러 육질이 쫄깃하고 고소한 진안군의 대표 향토 먹거리 브랜드입니다.',
        gameRole: '게임 내: Lv.2 폭발 충격파(납/방어 관통) · Lv.4 기절 · Lv.5 2연타',
      },
      {
        emoji: '🍎',
        name: '진안 고랭지 사과',
        tag: '고당도·아삭한 식감 · 기본 보유',
        desc: '풍부한 일조량과 서늘한 밤 기온 덕분에 과육이 단단하고 당도가 뛰어난 진안 명품 과일입니다.',
        gameRole: '게임 내: Lv.1 대공 · Lv.2 은신 감지 · Lv.3 범위 · Lv.5 3연사',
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
        gameRole: '게임 내: 시원한 과즙 폭발 광역 둔화 · 분열 적(Breaker) 특효',
      },
      {
        emoji: '🌶️',
        name: '진안 청정 고추 & 풍물단',
        tag: '청정 농특산물 · 진안홍삼축제 · 상점 해금',
        desc: '맑은 바람에 말린 진안 고추와 신명나는 진안 풍물놀이·홍삼축제 문화는 진안의 활력을 상징합니다.',
        gameRole: '게임 내: 고추(기본 대공·화상 도트·납 관통) · 풍물단(공속/할인 버프)',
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

  function computeCliffTiles(mapDef) {
    const cliffs = new Set();
    for (const [c, r] of (mapDef.cliffTiles || [])) {
      cliffs.add(`${c},${r}`);
    }
    return cliffs;
  }

  function getPathPixelPoints(mapDef) {
    return mapDef.waypoints.map(([c, r]) => ({
      x: c * TILE + TILE / 2,
      y: r * TILE + TILE / 2,
    }));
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
    MAX_LOADOUT: 5,
    MAX_TOTAL_TOWERS: 25,
    STARTER_LOBBY_COINS: 150,
    CLIFF_RANGE_BONUS: 0.10,
    DAMAGE_CASH_RATE: 0.22,
    SKIP_UNLOCK_SECONDS: 8,
    INTERMISSION_SECONDS: 6,
    SPA_COOLDOWN: 26,
    PAGODA_COOLDOWN: 34,
  };
  window.JinanTD.MAPS = MAPS;
  window.JinanTD.MAP_ORDER = ['maisan', 'yongdam', 'unilam'];
  window.JinanTD.DIFFICULTIES = DIFFICULTIES;
  window.JinanTD.DIFFICULTY_ORDER = ['easy', 'molten', 'fallen'];
  window.JinanTD.DEFAULT_UNLOCKED = DEFAULT_UNLOCKED;
  window.JinanTD.DEFAULT_LOADOUT = DEFAULT_LOADOUT;
  window.JinanTD.TOWERS = TOWERS;
  window.JinanTD.TOWER_ORDER = TOWER_ORDER;
  window.JinanTD.ENEMIES = ENEMIES;
  window.JinanTD.ENCYCLOPEDIA = ENCYCLOPEDIA;
  window.JinanTD.getWaveDef = getWaveDef;
  window.JinanTD.getWaveClearBonus = getWaveClearBonus;
  window.JinanTD.getSkipBonus = getSkipBonus;
  window.JinanTD.computeBlockedTiles = computeBlockedTiles;
  window.JinanTD.computeCliffTiles = computeCliffTiles;
  window.JinanTD.getPathPixelPoints = getPathPixelPoints;
})();
