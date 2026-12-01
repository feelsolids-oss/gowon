/* ==========================================================================
   진안고원 수호대 — 5인의 수호 지휘관 (Commander) 데이터 & 커스텀 SVG 그래픽 모듈
   - 힙망이(기본) · 빠망이(800) · 꿈동산 꿀주먹(1200) · 꿈동산 번개발(1200) · 효비(1500)
   - 기존 towerIcons.js 및 난이도 밸런스 데이터와 완전히 독립된 모듈
   ========================================================================== */
(function () {
  const TD = (window.JinanTD = window.JinanTD || {});

  const COMMANDER_ORDER = ['hipmangi', 'ppamangi', 'kkuljumeok', 'beongaebal', 'hyobi'];

  const COMMANDERS = {
    hipmangi: {
      id: 'hipmangi',
      name: '힙망이',
      emoji: '📣',
      badge: '🚩 힙망이',
      role: '군중제어형',
      unlockCost: 0,
      themeColor: '#f59e0b',
      bgColor: '#fff6db',
      auraRgba: '255, 214, 72',
      useHipmangiSheet: true,
      passive: {
        name: '고원 원거리 지휘',
        desc: '주변 반경 내 아군 타워 사거리 +12% (보스 기절 50% 감경)',
        rangeBuff: 0.12,
        dmgBuff: 0,
        fireRateBuff: 0,
        speedMult: 1.0,
        shareHidden: false,
        healEveryWaves: 0,
      },
      ultimate: {
        id: 'highland_roar',
        name: '고원 함성',
        icon: '📣',
        cooldown: 55,
        duration: 5.0,
        maxUses: null,
        desc: '맵 전체 침입자 5초 완전 기절(보스 2.5초) + 아군 타워 스턴 즉시 해제 (쿨 55초)',
        btnGradient: 'linear-gradient(135deg, #f59e0b 0%, #d9531e 100%)',
        vfxTheme: 'earthquake',
      },
    },

    ppamangi: {
      id: 'ppamangi',
      name: '빠망이',
      emoji: '💚',
      badge: '💚 빠망이',
      role: '수호회복형',
      unlockCost: 800,
      themeColor: '#10b981',
      bgColor: '#e4fbf0',
      auraRgba: '52, 211, 153',
      useHipmangiSheet: false,
      passive: {
        name: '수호자의 가호',
        desc: '주변 타워 공격력 +8% · 5웨이브 클리어마다 기지 체력 +1 회복',
        rangeBuff: 0,
        dmgBuff: 0.08,
        fireRateBuff: 0,
        speedMult: 1.0,
        shareHidden: false,
        healEveryWaves: 5,
      },
      ultimate: {
        id: 'tower_restore',
        name: '수호탑 복구',
        icon: '💚',
        cooldown: 90,
        duration: 3.0,
        maxUses: 2,
        desc: '기지 체력 100% 완전 회복 + 3초 기지 피해 면역 결계 (쿨 90초 · 스테이지당 최대 2회)',
        btnGradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        vfxTheme: 'holy_heal',
      },
    },

    kkuljumeok: {
      id: 'kkuljumeok',
      name: '꿈동산 꿀주먹',
      emoji: '🥊',
      badge: '🥊 꿀주먹',
      role: '극딜파괴형',
      unlockCost: 1200,
      themeColor: '#ef4444',
      bgColor: '#ffe4e6',
      auraRgba: '255, 77, 79',
      useHipmangiSheet: false,
      passive: {
        name: '붉은 투기 지휘',
        desc: '주변 반경 내 아군 타워 공격력 +15% (붉은 투기 오라)',
        rangeBuff: 0,
        dmgBuff: 0.15,
        fireRateBuff: 0,
        speedMult: 1.0,
        shareHidden: false,
        healEveryWaves: 0,
      },
      ultimate: {
        id: 'honey_fullpower',
        name: '꿀주먹 풀파워',
        icon: '🥊',
        cooldown: 60,
        duration: 10.0,
        maxUses: null,
        desc: '10초간 전체 타워 공격력 +65% & 일반 공격에 장갑 무시(관통) 부여 (쿨 60초)',
        btnGradient: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)',
        vfxTheme: 'crimson_fist',
      },
    },

    beongaebal: {
      id: 'beongaebal',
      name: '꿈동산 번개발',
      emoji: '⚡',
      badge: '⚡ 번개발',
      role: '초고속연사형',
      unlockCost: 1200,
      themeColor: '#0ea5e9',
      bgColor: '#e0f4ff',
      auraRgba: '56, 189, 248',
      useHipmangiSheet: false,
      passive: {
        name: '전격 정찰 지휘',
        desc: '이동속도 1.5배 · 주변 타워에 은신 감지 실시간 부여 (푸른 번개 오라)',
        rangeBuff: 0,
        dmgBuff: 0,
        fireRateBuff: 0,
        speedMult: 1.5,
        shareHidden: true,
        healEveryWaves: 0,
      },
      ultimate: {
        id: 'lightning_overdrive',
        name: '오버드라이브',
        icon: '⚡',
        cooldown: 55,
        duration: 10.0,
        maxUses: null,
        desc: '10초간 맵 전체 모든 아군 타워 공격속도 +70% 폭발적 상승 (쿨 55초)',
        btnGradient: 'linear-gradient(135deg, #0ea5e9 0%, #1d4ed8 100%)',
        vfxTheme: 'blue_lightning',
      },
    },

    hyobi: {
      id: 'hyobi',
      name: '효비',
      emoji: '🐯',
      badge: '🐯 효비',
      role: '황금경제&약화형',
      unlockCost: 1500,
      themeColor: '#eab308',
      bgColor: '#fef3c7',
      auraRgba: '245, 179, 26',
      useHipmangiSheet: false,
      passive: {
        name: '범바위 호령',
        desc: '주변 타워 공격력 +10% & 공격속도 +10% (황금 호랑이 오라)',
        rangeBuff: 0,
        dmgBuff: 0.10,
        fireRateBuff: 0.10,
        speedMult: 1.0,
        shareHidden: false,
        healEveryWaves: 0,
      },
      ultimate: {
        id: 'golden_tiger_roar',
        name: '범바위 황금포효',
        icon: '🐯',
        cooldown: 65,
        duration: 12.0,
        maxUses: null,
        desc: '12초간 전체 적 이동속도 35% 둔화 + 처치/타격 획득 골드 2배 증폭 (쿨 65초)',
        btnGradient: 'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
        vfxTheme: 'golden_tiger',
      },
    },
  };

  function wrapSvg(inner) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80">' + inner + '</svg>';
  }

  // 5인의 지휘관 고퀄리티 커스텀 SVG 일러스트 (카드 & 인게임 Canvas 공용)
  const COMMANDER_SVGS = {
    /* ① 힙망이 (시트 로딩 전/대기실 폴백용 당당한 흑당나귀 지휘관) */
    hipmangi: wrapSvg(`
      <defs>
        <radialGradient id="cm_hip_f" cx="40%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#525866"/><stop offset="65%" stop-color="#2e333d"/><stop offset="100%" stop-color="#191c22"/>
        </radialGradient>
        <linearGradient id="cm_hip_j" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#4e73a8"/><stop offset="100%" stop-color="#2b456b"/>
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="72" rx="20" ry="4.5" fill="rgba(0,0,0,0.18)"/>
      <!-- 쫑긋한 당나귀 귀 -->
      <path d="M26 24 L17 6 L33 17 Z" fill="#2e333d" stroke="#111318" stroke-width="2" stroke-linejoin="round"/>
      <path d="M26 20 L21 10 L30 17 Z" fill="#6b5d62"/>
      <path d="M54 24 L63 6 L47 17 Z" fill="#2e333d" stroke="#111318" stroke-width="2" stroke-linejoin="round"/>
      <path d="M54 20 L59 10 L50 17 Z" fill="#6b5d62"/>
      <!-- 청자켓 몸체 -->
      <path d="M23 48 C23 42, 57 42, 57 48 L55 68 L25 68 Z" fill="url(#cm_hip_j)" stroke="#192a42" stroke-width="2" stroke-linejoin="round"/>
      <rect x="35" y="48" width="10" height="20" fill="#f7f5f0"/>
      <!-- 얼굴 & 이마 흰 줄 -->
      <ellipse cx="40" cy="34" rx="18" ry="16" fill="url(#cm_hip_f)" stroke="#111318" stroke-width="2"/>
      <path d="M38 19 L42 19 L41 29 L39 29 Z" fill="#f3f4f6"/>
      <!-- 붉은 야구모자 -->
      <path d="M23 24 C25 14, 55 14, 57 24 Z" fill="#c92a2a" stroke="#6e1111" stroke-width="2"/>
      <path d="M20 24 Q40 20 62 24" fill="none" stroke="#a61e1e" stroke-width="3.6" stroke-linecap="round"/>
      <!-- 눈 & 주둥이 -->
      <circle cx="33" cy="31" r="3" fill="#fff"/><circle cx="33.6" cy="31" r="1.6" fill="#111"/>
      <circle cx="47" cy="31" r="3" fill="#fff"/><circle cx="46.4" cy="31" r="1.6" fill="#111"/>
      <ellipse cx="40" cy="41" rx="11" ry="7.5" fill="#e5e7eb" stroke="#2e333d" stroke-width="1.8"/>
      <circle cx="36" cy="39.5" r="1.3" fill="#2e333d"/><circle cx="44" cy="39.5" r="1.3" fill="#2e333d"/>
      <path d="M35 44 Q40 47.5 45 44" fill="none" stroke="#2e333d" stroke-width="1.8" stroke-linecap="round"/>
    `),

    /* ② 빠망이 — 따뜻한 갈색/백색 당나귀 수호자 + 초록 치유 망토 + 하트 치유 지팡이 */
    ppamangi: wrapSvg(`
      <defs>
        <radialGradient id="cm_ppa_f" cx="40%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#e3b17c"/><stop offset="55%" stop-color="#b87842"/><stop offset="100%" stop-color="#7a481e"/>
        </radialGradient>
        <linearGradient id="cm_ppa_c" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/>
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="72" rx="22" ry="4.8" fill="rgba(16,185,129,0.22)"/>
      <!-- 치유 지팡이 -->
      <path d="M62 22 L66 68" stroke="#8a5a2b" stroke-width="3.6" stroke-linecap="round"/>
      <circle cx="62" cy="19" r="7.5" fill="#a7f3d0" stroke="#059669" stroke-width="2"/>
      <path d="M62 15 L62 23 M58 19 L66 19" stroke="#047857" stroke-width="2.4" stroke-linecap="round"/>
      <!-- 갈색·백색 당나귀 귀 -->
      <path d="M24 26 L14 6 L32 18 Z" fill="#b87842" stroke="#5c3312" stroke-width="2" stroke-linejoin="round"/>
      <path d="M24 22 L19 11 L29 18 Z" fill="#fff5e6"/>
      <path d="M52 26 L62 6 L44 18 Z" fill="#b87842" stroke="#5c3312" stroke-width="2" stroke-linejoin="round"/>
      <path d="M52 22 L57 11 L47 18 Z" fill="#fff5e6"/>
      <!-- 성스러운 초록 치유 망토 -->
      <path d="M18 50 C18 43, 58 43, 58 50 L60 69 L16 69 Z" fill="url(#cm_ppa_c)" stroke="#065f46" stroke-width="2" stroke-linejoin="round"/>
      <!-- 가슴 하트 배지 -->
      <path d="M38 55 C38 52, 33 52, 33 55.5 C33 59, 38 62.5, 38 62.5 C38 62.5, 43 59, 43 55.5 C43 52, 38 52, 38 55 Z" fill="#ffffff" stroke="#059669" stroke-width="1.3"/>
      <!-- 얼굴 (갈색 털 + 하얀 이마 반점) -->
      <ellipse cx="38" cy="35" rx="18" ry="16" fill="url(#cm_ppa_f)" stroke="#5c3312" stroke-width="2"/>
      <path d="M35 20 Q38 18 41 20 L40 30 L36 30 Z" fill="#fffaf0"/>
      <!-- 수호자 초록 베레모 -->
      <path d="M22 25 C24 15, 52 15, 54 25 Z" fill="#10b981" stroke="#065f46" stroke-width="1.9"/>
      <circle cx="38" cy="20" r="2.6" fill="#fef08a"/>
      <!-- 온화한 눈 & 하얀 주둥이 -->
      <circle cx="31" cy="32" r="3" fill="#fff"/><circle cx="31.5" cy="32" r="1.6" fill="#2b1708"/>
      <circle cx="45" cy="32" r="3" fill="#fff"/><circle cx="44.5" cy="32" r="1.6" fill="#2b1708"/>
      <ellipse cx="38" cy="42" rx="11.5" ry="7.8" fill="#fff8eb" stroke="#7a481e" stroke-width="1.8"/>
      <circle cx="34" cy="40.5" r="1.3" fill="#6b3e1e"/><circle cx="42" cy="40.5" r="1.3" fill="#6b3e1e"/>
      <path d="M33 44.5 Q38 48.5 43 44.5" fill="none" stroke="#6b3e1e" stroke-width="1.8" stroke-linecap="round"/>
    `),

    /* ③ 꿈동산 꿀주먹 — 붉은 열혈 머리띠 + 거대한 황금 권투글러브 + 투기 불꽃 */
    kkuljumeok: wrapSvg(`
      <defs>
        <radialGradient id="cm_kj_glv" cx="35%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#fff3a1"/><stop offset="48%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/>
        </radialGradient>
        <linearGradient id="cm_kj_body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ef4444"/><stop offset="100%" stop-color="#991b1b"/>
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="72" rx="23" ry="4.8" fill="rgba(239,68,68,0.22)"/>
      <!-- 붉은 투기 불꽃 배경 -->
      <path d="M16 44 C10 30, 18 16, 26 22 C28 10, 42 8, 46 18 C56 12, 68 24, 62 42" fill="none" stroke="#ff6b6b" stroke-width="3" stroke-linecap="round" opacity="0.72"/>
      <!-- 열혈 도복 몸체 -->
      <path d="M24 47 L56 47 L54 68 L26 68 Z" fill="url(#cm_kj_body)" stroke="#5c0b0b" stroke-width="2" stroke-linejoin="round"/>
      <path d="M25 58 L55 58" stroke="#ffd43b" stroke-width="3.6"/>
      <!-- 얼굴 & 붉은 뾰족 머리 -->
      <path d="M22 25 L26 12 L34 18 L41 9 L48 18 L56 13 L58 26 Z" fill="#2b1e16" stroke="#120c08" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="40" cy="33" r="15.5" fill="#ffd8b5" stroke="#6b3e1e" stroke-width="2"/>
      <!-- 붉은 열혈 머리띠 -->
      <path d="M24 27 Q40 23 56 27 L55 31.5 Q40 28 25 31.5 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.4"/>
      <path d="M55 28 L66 23 M55 30 L64 32" stroke="#dc2626" stroke-width="2.6" stroke-linecap="round"/>
      <!-- 불타는 결의 눈매 -->
      <path d="M30 31 L36 33 M50 31 L44 33" stroke="#2b1e16" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="33.5" cy="35" r="2.2" fill="#1f140e"/><circle cx="46.5" cy="35" r="2.2" fill="#1f140e"/>
      <path d="M34 42 Q40 46 46 42" fill="#fff" stroke="#6b2e14" stroke-width="1.7"/>
      <!-- 양손의 거대한 황금 권투글러브 -->
      <g stroke="#78350f" stroke-width="2">
        <ellipse cx="16" cy="52" rx="11" ry="9.5" fill="url(#cm_kj_glv)"/>
        <rect x="20" y="57" width="8" height="6" rx="2" fill="#dc2626"/>
        <ellipse cx="64" cy="50" rx="12" ry="10.5" fill="url(#cm_kj_glv)"/>
        <rect x="52" y="56" width="8" height="6" rx="2" fill="#dc2626"/>
      </g>
      <ellipse cx="60" cy="45" rx="3.2" ry="2" fill="rgba(255,255,255,0.65)"/>
      <ellipse cx="13" cy="48" rx="2.8" ry="1.8" fill="rgba(255,255,255,0.6)"/>
    `),

    /* ④ 꿈동산 번개발 — 푸른 스피드 고글 + 번개 날개 운동화 + 스파크 */
    beongaebal: wrapSvg(`
      <defs>
        <linearGradient id="cm_bg_suit" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#1d4ed8"/>
        </linearGradient>
        <linearGradient id="cm_bg_shoe" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fde047"/><stop offset="100%" stop-color="#0ea5e9"/>
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="73" rx="23" ry="4.5" fill="rgba(14,165,233,0.22)"/>
      <!-- 배경 전격 번개 -->
      <polygon points="15,16 22,16 17,28 24,28 12,44 16,32 10,32" fill="#fde047" stroke="#0284c7" stroke-width="1.3"/>
      <polygon points="64,14 70,14 65,26 72,26 60,42 64,30 58,30" fill="#fde047" stroke="#0284c7" stroke-width="1.3"/>
      <!-- 푸른 스프린터 슈트 -->
      <path d="M27 45 L53 45 L51 60 L29 60 Z" fill="url(#cm_bg_suit)" stroke="#1e3a8a" stroke-width="2" stroke-linejoin="round"/>
      <polygon points="40,47 36,53 40,53 38,59 45,52 41,52" fill="#fde047"/>
      <!-- 큼직한 번개 운동화 양발 -->
      <path d="M18 65 C18 60, 29 59, 36 63 L36 71 L18 71 Z" fill="url(#cm_bg_shoe)" stroke="#1e3a8a" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M44 63 C51 59, 62 60, 62 65 L62 71 L44 71 Z" fill="url(#cm_bg_shoe)" stroke="#1e3a8a" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M14 62 L21 63 L16 67" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
      <path d="M66 62 L59 63 L64 67" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
      <!-- 뾰족한 푸른 스피드 헤어 & 얼굴 -->
      <path d="M22 25 L20 13 L31 17 L39 8 L47 16 L60 12 L58 26 Z" fill="#0284c7" stroke="#0c4a6e" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="40" cy="32" r="14.5" fill="#ffe0c2" stroke="#6b3e1e" stroke-width="2"/>
      <!-- 번개 바이저 고글 -->
      <rect x="26" y="25" width="28" height="9.5" rx="4.5" fill="#0ea5e9" stroke="#0c4a6e" stroke-width="1.8"/>
      <path d="M30 28 L38 28 M43 28 L49 28" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round"/>
      <path d="M35 39 Q40 43.5 46 39" fill="none" stroke="#6b3e1e" stroke-width="2" stroke-linecap="round"/>
    `),

    /* ⑤ 효비 — 진안 범바위의 귀엽고 늠름한 황금 호랑이 + 붉은 목도리 + 황금 코인 */
    hyobi: wrapSvg(`
      <defs>
        <radialGradient id="cm_hyo_f" cx="42%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#ffe066"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#c2410c"/>
        </radialGradient>
      </defs>
      <ellipse cx="40" cy="72" rx="22" ry="4.8" fill="rgba(245,158,11,0.24)"/>
      <!-- 둥근 호랑이 귀 -->
      <circle cx="22" cy="19" r="8" fill="#f59e0b" stroke="#78350f" stroke-width="2"/>
      <circle cx="22" cy="19" r="4" fill="#fffbeb"/>
      <circle cx="58" cy="19" r="8" fill="#f59e0b" stroke="#78350f" stroke-width="2"/>
      <circle cx="58" cy="19" r="4" fill="#fffbeb"/>
      <!-- 꼬리 -->
      <path d="M55 62 C66 60, 70 48, 63 42" fill="none" stroke="#f59e0b" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M55 62 C66 60, 70 48, 63 42" fill="none" stroke="#78350f" stroke-width="1.6" stroke-dasharray="4 4"/>
      <!-- 몸통 & 붉은 스카프 -->
      <ellipse cx="40" cy="58" rx="16" ry="13" fill="url(#cm_hyo_f)" stroke="#78350f" stroke-width="2"/>
      <ellipse cx="40" cy="60" rx="9" ry="8" fill="#fffbeb"/>
      <path d="M24 47 Q40 53 56 47 L53 54 Q40 58 27 54 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.6"/>
      <circle cx="40" cy="53.5" r="3.4" fill="#fde047" stroke="#92400e" stroke-width="1.2"/>
      <!-- 호랑이 얼굴 -->
      <ellipse cx="40" cy="33" rx="20" ry="17" fill="url(#cm_hyo_f)" stroke="#78350f" stroke-width="2"/>
      <!-- 이마 왕(王) 호랑이 줄무늬 -->
      <path d="M35 20 L45 20 M36 23.5 L44 23.5 M40 18.5 L40 25.5" stroke="#291507" stroke-width="2" stroke-linecap="round"/>
      <path d="M21 31 L27 32 M21 36 L27 36 M59 31 L53 32 M59 36 L53 36" stroke="#291507" stroke-width="2" stroke-linecap="round"/>
      <!-- 초롱초롱한 눈 & 하얀 볼주둥이 -->
      <circle cx="32.5" cy="32.5" r="3.2" fill="#1f1108"/><circle cx="31.5" cy="31.4" r="1.2" fill="#fff"/>
      <circle cx="47.5" cy="32.5" r="3.2" fill="#1f1108"/><circle cx="46.5" cy="31.4" r="1.2" fill="#fff"/>
      <ellipse cx="35.5" cy="40.5" rx="6" ry="4.8" fill="#fffbeb"/>
      <ellipse cx="44.5" cy="40.5" rx="6" ry="4.8" fill="#fffbeb"/>
      <polygon points="37.5,37 42.5,37 40,40.2" fill="#7c2d12"/>
      <path d="M36 42 Q40 45 44 42" fill="none" stroke="#7c2d12" stroke-width="1.6" stroke-linecap="round"/>
      <!-- 황금 코인 반짝임 -->
      <circle cx="14" cy="42" r="5" fill="#fde047" stroke="#b45309" stroke-width="1.5"/>
      <circle cx="66" cy="34" r="4.2" fill="#fde047" stroke="#b45309" stroke-width="1.4"/>
    `),
  };

  const uriCache = {};
  const imgCache = {};

  function getDataUri(cmdId) {
    const svg = COMMANDER_SVGS[cmdId];
    if (!svg) return '';
    if (!uriCache[cmdId]) {
      uriCache[cmdId] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    return uriCache[cmdId];
  }

  function renderImg(cmdId, className = 'cmd-avatar-img', alt = '') {
    const uri = getDataUri(cmdId);
    if (!uri) return '';
    return `<img class="${className}" src="${uri}" alt="${alt || cmdId}" draggable="false" />`;
  }

  function getCanvasImage(cmdId) {
    if (!COMMANDER_SVGS[cmdId]) return null;
    if (!imgCache[cmdId]) {
      const img = new Image();
      img.decoding = 'async';
      img.src = getDataUri(cmdId);
      imgCache[cmdId] = img;
    }
    const img = imgCache[cmdId];
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  function preloadAll() {
    for (const id of COMMANDER_ORDER) {
      getCanvasImage(id);
    }
  }

  TD.COMMANDERS = COMMANDERS;
  TD.COMMANDER_ORDER = COMMANDER_ORDER;
  TD.CommanderArt = {
    getDataUri,
    renderImg,
    getCanvasImage,
    preloadAll,
  };

  preloadAll();
})();
