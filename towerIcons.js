/* ==========================================================================
   진안고원 수호대 — 30종 타워 실물 고증 커스텀 벡터(SVG) 아이콘 모듈
   - 기본 유니코드 이모지(🫐, 🐷, 🐮, 🫚, 🏺, 🍊, 🌾 등) 전면 대체
   - UI(보유 타워·상점·덱·인스펙터·도감) & 인게임 Canvas 공용 고디테일 SVG 제공
   ========================================================================== */
(function () {
  const TD = (window.JinanTD = window.JinanTD || {});

  function wrapSvg(inner) {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">' +
      inner +
      '</svg>'
    );
  }

  // 30종 진안 특산물 · 명소 · 설화 타워 실물 고증 벡터 일러스트
  const RAW_SVGS = {
    /* 1. 진안 고랭지 사과 — 고당도 선홍빛 꿀사과 + 줄기 + 푸른 잎사귀 */
    apple: wrapSvg(`
      <defs>
        <radialGradient id="g_ap" cx="36%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#ff8a7a"/>
          <stop offset="38%" stop-color="#e82c38"/>
          <stop offset="82%" stop-color="#b31222"/>
          <stop offset="100%" stop-color="#7a0a16"/>
        </radialGradient>
        <linearGradient id="g_apl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#7ed957"/>
          <stop offset="100%" stop-color="#2b8a3e"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="16" ry="4" fill="rgba(0,0,0,0.16)"/>
      <path d="M32 19 C22 14, 11 21, 11 34 C11 47, 20 55, 27 54 C30 53.6, 31 52.3, 32 52.3 C33 52.3, 34 53.6, 37 54 C44 55, 53 47, 53 34 C53 21, 42 14, 32 19 Z" fill="url(#g_ap)" stroke="#5c0b14" stroke-width="2" stroke-linejoin="round"/>
      <path d="M27 21 C30 23.5, 34 23.5, 37 21" fill="none" stroke="#6e0e18" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M32 21 C31.5 15, 33 10, 36 8" fill="none" stroke="#6b3e1e" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M34 14 C39 8, 49 8, 52 13 C46 18, 39 18, 34 14 Z" fill="url(#g_apl)" stroke="#1e5c2a" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M36 14 C41 12.5, 45 12, 49 12.5" fill="none" stroke="#bdf09e" stroke-width="1.1" stroke-linecap="round"/>
      <ellipse cx="22" cy="30" rx="4.2" ry="7.5" transform="rotate(-20 22 30)" fill="rgba(255,255,255,0.42)"/>
      <circle cx="25.5" cy="39" r="1.8" fill="rgba(255,255,255,0.34)"/>
    `),

    /* 2. 진안 고원 수박 — 짙은 줄무늬 통수박 + 앞쪽 붉은 수박 조각 */
    watermelon: wrapSvg(`
      <defs>
        <radialGradient id="g_wm" cx="35%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#69c964"/>
          <stop offset="55%" stop-color="#2c8a3b"/>
          <stop offset="100%" stop-color="#175223"/>
        </radialGradient>
        <linearGradient id="g_wmf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ff6b7a"/>
          <stop offset="65%" stop-color="#e62e42"/>
          <stop offset="100%" stop-color="#b81b2e"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="20" ry="4" fill="rgba(0,0,0,0.16)"/>
      <circle cx="28" cy="32" r="20" fill="url(#g_wm)" stroke="#13401c" stroke-width="2"/>
      <path d="M21 13 C17 22, 17 41, 21 51 M28 12 C26 23, 26 41, 28 52 M36 14 C39 23, 39 40, 35 50" fill="none" stroke="#113d19" stroke-width="3.2" stroke-linecap="round" opacity="0.72"/>
      <path d="M28 12 C28 8, 32 6, 35 9" fill="none" stroke="#4c7a2a" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="20" cy="24" rx="3.2" ry="5.5" transform="rotate(-24 20 24)" fill="rgba(255,255,255,0.28)"/>
      <path d="M24 44 L55 34 A19 19 0 0 1 24 44 Z" fill="#1e6b2e" stroke="#13401c" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M26 42.5 L53 33.8 A17 17 0 0 1 26 42.5 Z" fill="#dff5c9"/>
      <path d="M27.5 41.2 L51.5 33.4 A14.5 14.5 0 0 1 27.5 41.2 Z" fill="url(#g_wmf)"/>
      <circle cx="36" cy="40.5" r="1.4" fill="#231815"/>
      <circle cx="42" cy="38.5" r="1.4" fill="#231815"/>
      <circle cx="46" cy="41.5" r="1.3" fill="#231815"/>
    `),

    /* 3. 흑돼지 '깜도야' — 분홍 돼지 금지! 짙은 차콜·검정 털(#22252A) + 쫑긋한 검은 귀 + 흑갈색/분홍빛 코 + 붉은 머리띠 */
    pig: wrapSvg(`
      <defs>
        <radialGradient id="g_pig" cx="38%" cy="28%" r="70%">
          <stop offset="0%" stop-color="#474d59"/>
          <stop offset="48%" stop-color="#282c34"/>
          <stop offset="100%" stop-color="#14161b"/>
        </radialGradient>
        <linearGradient id="g_snout" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d4958e"/>
          <stop offset="100%" stop-color="#9e5d56"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="18" ry="4" fill="rgba(0,0,0,0.18)"/>
      <!-- 쫑긋한 검은 귀 -->
      <path d="M13 26 L10 10 L24 17 Z" fill="#22252A" stroke="#0f1115" stroke-width="2" stroke-linejoin="round"/>
      <path d="M14.5 22 L13 13.5 L21 17.5 Z" fill="#5a4547"/>
      <path d="M51 26 L54 10 L40 17 Z" fill="#22252A" stroke="#0f1115" stroke-width="2" stroke-linejoin="round"/>
      <path d="M49.5 22 L51 13.5 L43 17.5 Z" fill="#5a4547"/>
      <!-- 흑돼지 둥근 얼굴/체격 -->
      <ellipse cx="32" cy="36" rx="20.5" ry="18" fill="url(#g_pig)" stroke="#0d0f13" stroke-width="2.1"/>
      <!-- 붉은 수호자 머리띠 -->
      <path d="M14 27 Q32 22 50 27 L49 31.5 Q32 26.8 15 31.5 Z" fill="#d92b2b" stroke="#7a1111" stroke-width="1.4"/>
      <circle cx="32" cy="27.3" r="2.7" fill="#ffd54f" stroke="#7a4c00" stroke-width="1.1"/>
      <!-- 털 광택 -->
      <path d="M22 21 Q32 18 42 21" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.6" stroke-linecap="round"/>
      <!-- 늠름한 눈매 -->
      <ellipse cx="23" cy="35" rx="2.6" ry="2.9" fill="#ffffff"/>
      <circle cx="23.5" cy="35.3" r="1.5" fill="#111317"/>
      <path d="M19 31.5 L27 33.2" stroke="#101216" stroke-width="2.1" stroke-linecap="round"/>
      <ellipse cx="41" cy="35" rx="2.6" ry="2.9" fill="#ffffff"/>
      <circle cx="40.5" cy="35.3" r="1.5" fill="#111317"/>
      <path d="M45 31.5 L37 33.2" stroke="#101216" stroke-width="2.1" stroke-linecap="round"/>
      <!-- 흑갈/장밋빛 코 -->
      <ellipse cx="32" cy="43" rx="8.8" ry="6.2" fill="url(#g_snout)" stroke="#3e201e" stroke-width="1.8"/>
      <ellipse cx="29" cy="43" rx="1.6" ry="2.4" fill="#2c1414"/>
      <ellipse cx="35" cy="43" rx="1.6" ry="2.4" fill="#2c1414"/>
      <ellipse cx="31.5" cy="39.5" rx="3.2" ry="1.1" fill="rgba(255,255,255,0.36)"/>
    `),

    /* 4. 진안 청정 고추 — 햇볕에 말린 듯 선명한 진홍빛 고추 + 푸른 꼭지 */
    chili: wrapSvg(`
      <defs>
        <linearGradient id="g_ch" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ff623d"/>
          <stop offset="45%" stop-color="#e01e14"/>
          <stop offset="100%" stop-color="#8c0b07"/>
        </linearGradient>
      </defs>
      <ellipse cx="34" cy="56" rx="16" ry="3.8" fill="rgba(0,0,0,0.16)"/>
      <path d="M44 17 C51 22, 51 35, 42 45 C33 54, 18 56, 11 52 C19 49, 27 42, 31 33 C34 26, 35 20, 40 16 Z" fill="url(#g_ch)" stroke="#610806" stroke-width="2" stroke-linejoin="round"/>
      <path d="M43 22 C45 29, 41 38, 33 45" fill="none" stroke="rgba(255,255,255,0.44)" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M38 17 C40 13, 45 12, 47 16 L45 20 L42 18 L39 20 Z" fill="#379e3d" stroke="#1a5c1f" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M43 14 C44 9, 48 7, 52 9" fill="none" stroke="#2c7d31" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="19" cy="36" r="2.2" fill="#ffb703" opacity="0.85"/>
      <circle cx="24" cy="28" r="1.4" fill="#ff7b00" opacity="0.8"/>
    `),

    /* 5. 진안 표고·인삼 농장 — 벼 이삭 금지! 화고 표고버섯(흰 별 갈라짐) + 빨간 진생베리 인삼 */
    farm: wrapSvg(`
      <defs>
        <radialGradient id="g_shii" cx="40%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#a86d42"/>
          <stop offset="60%" stop-color="#6e4223"/>
          <stop offset="100%" stop-color="#452712"/>
        </radialGradient>
        <linearGradient id="g_soil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6b4428"/>
          <stop offset="100%" stop-color="#3d2413"/>
        </linearGradient>
      </defs>
      <!-- 비옥한 진안 고원 흙받침 -->
      <ellipse cx="32" cy="53" rx="24" ry="6.5" fill="url(#g_soil)" stroke="#2b170b" stroke-width="1.8"/>
      <!-- 우측: 인삼 잎 + 빨간 진생베리 열매 -->
      <path d="M43 50 L43 30" stroke="#2f7d32" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M43 36 C36 33, 33 28, 36 25 C40 26, 43 31, 43 36 Z" fill="#46a844" stroke="#1e5920" stroke-width="1.4"/>
      <path d="M43 36 C50 33, 55 29, 53 25 C49 26, 45 31, 43 36 Z" fill="#52bd4f" stroke="#1e5920" stroke-width="1.4"/>
      <path d="M43 32 C41 25, 45 21, 49 23 C49 27, 46 30, 43 32 Z" fill="#3a9639" stroke="#1e5920" stroke-width="1.3"/>
      <!-- 진생베리 (붉은 인삼 열매 송이) -->
      <circle cx="43" cy="20" r="3.4" fill="#e61c2e" stroke="#7d0b14" stroke-width="1.2"/>
      <circle cx="39.5" cy="23" r="2.8" fill="#ff3347" stroke="#7d0b14" stroke-width="1.1"/>
      <circle cx="46.5" cy="23" r="2.8" fill="#d91426" stroke="#7d0b14" stroke-width="1.1"/>
      <circle cx="42.2" cy="18.8" r="1" fill="rgba(255,255,255,0.65)"/>
      <!-- 좌측: 백화고 표고버섯 (흰 별/십자 갈라짐 무늬) -->
      <path d="M18 40 L18 52 C18 54, 28 54, 28 52 L28 40 Z" fill="#f2e6d0" stroke="#5c4028" stroke-width="1.8"/>
      <path d="M8 40 C8 25, 38 25, 38 40 C38 43, 8 43, 8 40 Z" fill="url(#g_shii)" stroke="#3b200e" stroke-width="2"/>
      <!-- 화고(花菇) 흰색 십자·별 갈라짐 무늬 -->
      <path d="M23 29 L23 38 M17 34 L29 34 M19 30.5 L27 37.5 M27 30.5 L19 37.5" stroke="#fff7e6" stroke-width="2" stroke-linecap="round"/>
      <!-- 작은 표고버섯 -->
      <path d="M34 48 L34 54 L39 54 L39 48 Z" fill="#f2e6d0" stroke="#5c4028" stroke-width="1.4"/>
      <path d="M30 48 C30 41, 43 41, 43 48 Z" fill="url(#g_shii)" stroke="#3b200e" stroke-width="1.6"/>
      <path d="M36.5 43.2 L36.5 46.8 M34.5 45 L38.5 45" stroke="#fff7e6" stroke-width="1.3" stroke-linecap="round"/>
    `),

    /* 6. 진안 풍물단 부스 — 전통 삼태극 북 + 북채 + 상모 리본 */
    support: wrapSvg(`
      <defs>
        <radialGradient id="g_drum" cx="45%" cy="40%" r="55%">
          <stop offset="0%" stop-color="#fff8e1"/>
          <stop offset="100%" stop-color="#e8d4a2"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="18" ry="3.8" fill="rgba(0,0,0,0.16)"/>
      <!-- 상모 흰 띠 궤적 -->
      <path d="M10 17 C16 6, 48 6, 54 17" fill="none" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M10 17 C16 6, 48 6, 54 17" fill="none" stroke="#d93829" stroke-width="1.2" stroke-dasharray="4 4"/>
      <!-- 나무 북틀 다리 -->
      <path d="M19 46 L14 55 M45 46 L50 55 M16 51 L48 51" stroke="#6b3e1e" stroke-width="3.2" stroke-linecap="round"/>
      <!-- 붉은 전통 대북 외곽 -->
      <circle cx="32" cy="34" r="17.5" fill="#c92a2a" stroke="#5e1212" stroke-width="2.2"/>
      <circle cx="32" cy="34" r="13.5" fill="url(#g_drum)" stroke="#8c5a2b" stroke-width="1.6"/>
      <!-- 삼태극 문양 -->
      <path d="M32 34 C32 27, 40 25, 42 32 C39 36, 35 35, 32 34 Z" fill="#e03131"/>
      <path d="M32 34 C38 38, 35 45, 28 43 C27 39, 29 36, 32 34 Z" fill="#1971c2"/>
      <path d="M32 34 C26 37, 21 31, 26 26 C30 27, 32 30, 32 34 Z" fill="#f59f00"/>
      <!-- 북채 2개 -->
      <path d="M12 24 L23 32" stroke="#8c5222" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="11.5" cy="23.5" r="2.6" fill="#ffd43b" stroke="#7a4c00" stroke-width="1.2"/>
      <path d="M52 24 L41 32" stroke="#8c5222" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="52.5" cy="23.5" r="2.6" fill="#ffd43b" stroke="#7a4c00" stroke-width="1.2"/>
    `),

    /* 7. 진안 홍삼 도사 — 노란 생강 금지! 적갈색 6년근 홍삼 몸통·잔뿌리 + 도사 관모 + 흰 수염 + 황금 영기 */
    redginseng: wrapSvg(`
      <defs>
        <radialGradient id="g_rg_aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="rgba(255,215,64,0.45)"/>
          <stop offset="100%" stop-color="rgba(255,215,64,0)"/>
        </radialGradient>
        <linearGradient id="g_rg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d96b38"/>
          <stop offset="50%" stop-color="#a8371c"/>
          <stop offset="100%" stop-color="#691c0d"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="34" r="27" fill="url(#g_rg_aura)"/>
      <ellipse cx="32" cy="57" rx="14" ry="3.4" fill="rgba(0,0,0,0.18)"/>
      <!-- 6년근 적갈색 홍삼 몸통 + 두 갈래 뿌리 다리 + 잔뿌리 -->
      <path d="M24 24 C21 30, 21 39, 23 44 L17 53 C19 54, 23 52, 27 46 L31 44 L34 47 C38 52, 43 54, 46 53 L40 43 C43 38, 43 30, 40 24 Z" fill="url(#g_rg)" stroke="#4a1207" stroke-width="2" stroke-linejoin="round"/>
      <!-- 홍삼 곁뿌리(팔) & 잔뿌리 -->
      <path d="M22 33 C15 33, 12 37, 13 41 M42 33 C49 32, 52 36, 51 40 M20 49 L15 55 M43 49 L48 55" fill="none" stroke="#8a2a14" stroke-width="2.2" stroke-linecap="round"/>
      <!-- 홍삼 표면 가로 결 -->
      <path d="M25 31 Q32 32.5 39 31 M25 36 Q32 37.5 39 36" fill="none" stroke="#631b0c" stroke-width="1.2" opacity="0.65"/>
      <!-- 도사 관모 (전통 유건/도사모) -->
      <path d="M21 23 L24 11 L32 8 L40 11 L43 23 Z" fill="#2d3247" stroke="#141724" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M20 23 Q32 20.5 44 23" fill="none" stroke="#ffd54f" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="32" cy="15.5" r="2.6" fill="#ffd54f" stroke="#8a5a00" stroke-width="1"/>
      <!-- 인자한 도사 눈썹 & 흰 수염 -->
      <path d="M25 26.5 Q27.5 25 29.5 26.5 M34.5 26.5 Q36.5 25 39 26.5" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="27.5" cy="28.5" r="1.2" fill="#1e0a05"/>
      <circle cx="36.5" cy="28.5" r="1.2" fill="#1e0a05"/>
      <path d="M25 32 Q32 34 39 32 C39 39, 35 45, 32 46 C29 45, 25 39, 25 32 Z" fill="#f7f4ec" stroke="#b8ae9c" stroke-width="1.2"/>
      <!-- 황금 사포닌 영기 구슬 -->
      <circle cx="52" cy="20" r="4.5" fill="#ffe066" stroke="#b37700" stroke-width="1.3"/>
      <circle cx="50.8" cy="18.6" r="1.4" fill="#ffffff"/>
    `),

    /* 8. 진안 딸기 — 선명한 루비 하트형 딸기 + 황금 씨앗 + 싱싱한 초록 꼭지 */
    strawberry: wrapSvg(`
      <defs>
        <radialGradient id="g_sb" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#ff758c"/>
          <stop offset="48%" stop-color="#e61c3a"/>
          <stop offset="100%" stop-color="#9c0b22"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="14" ry="3.5" fill="rgba(0,0,0,0.16)"/>
      <path d="M32 54 C21 50, 12 37, 14 26 C16 18, 24 16, 32 18 C40 16, 48 18, 50 26 C52 37, 43 50, 32 54 Z" fill="url(#g_sb)" stroke="#690817" stroke-width="2" stroke-linejoin="round"/>
      <!-- 잎 꼭지 -->
      <path d="M18 19 L25 22 L28 15 L32 21 L36 15 L39 22 L46 19 L40 13 L32 14 L24 13 Z" fill="#3da842" stroke="#1c6120" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M32 14 L32 8" stroke="#2c7d31" stroke-width="2.8" stroke-linecap="round"/>
      <!-- 황금 씨앗 -->
      <g fill="#ffe066">
        <ellipse cx="23" cy="28" rx="1.2" ry="1.8"/><ellipse cx="32" cy="27" rx="1.2" ry="1.8"/><ellipse cx="41" cy="28" rx="1.2" ry="1.8"/>
        <ellipse cx="20" cy="36" rx="1.2" ry="1.8"/><ellipse cx="28" cy="35" rx="1.2" ry="1.8"/><ellipse cx="36" cy="35" rx="1.2" ry="1.8"/><ellipse cx="44" cy="36" rx="1.2" ry="1.8"/>
        <ellipse cx="26" cy="43" rx="1.2" ry="1.8"/><ellipse cx="34" cy="43" rx="1.2" ry="1.8"/><ellipse cx="31" cy="49" rx="1.1" ry="1.6"/>
      </g>
      <ellipse cx="22" cy="27" rx="2.6" ry="5.5" transform="rotate(-18 22 27)" fill="rgba(255,255,255,0.34)"/>
    `),

    /* 9. 진안 도라지 — 히아신스 금지! 5장 뾰족 별 모양 보라 도라지꽃 + 하얗고 굵은 도라지 뿌리 */
    balloonflower: wrapSvg(`
      <defs>
        <radialGradient id="g_doraji" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#c9b6ff"/>
          <stop offset="48%" stop-color="#7c4dff"/>
          <stop offset="100%" stop-color="#4824b3"/>
        </radialGradient>
        <linearGradient id="g_droot" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="65%" stop-color="#ede3cf"/>
          <stop offset="100%" stop-color="#cbbba0"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="57" rx="15" ry="3.2" fill="rgba(0,0,0,0.15)"/>
      <!-- 하얗고 굵은 도라지 뿌리 -->
      <path d="M27 36 C25 43, 22 49, 17 55 C22 55, 27 51, 31 46 C34 51, 39 55, 45 55 C41 49, 38 43, 37 36 Z" fill="url(#g_droot)" stroke="#7a6b54" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M27 42 Q32 43.5 37 42 M25 46 Q30 47.5 34 46" fill="none" stroke="#b0a089" stroke-width="1.1"/>
      <!-- 푸른 도라지 잎 -->
      <path d="M27 38 C17 36, 12 31, 14 27 C20 28, 25 32, 28 36 Z" fill="#3da34d" stroke="#1d5c27" stroke-width="1.5"/>
      <path d="M37 38 C47 36, 52 31, 50 27 C44 28, 39 32, 36 36 Z" fill="#4ab85b" stroke="#1d5c27" stroke-width="1.5"/>
      <!-- 5장 뾰족한 별 모양 보라색 도라지꽃 -->
      <path d="M32 6 L37 18 L50 18 L40 26 L44 38 L32 31 L20 38 L24 26 L14 18 L27 18 Z" fill="url(#g_doraji)" stroke="#31157a" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M32 9 L32 23 M47 19 L33 23 M42 35 L33 24 M22 35 L31 24 M17 19 L31 23" stroke="#e4dbff" stroke-width="1.1" opacity="0.65"/>
      <circle cx="32" cy="23.5" r="3.4" fill="#fff3bf" stroke="#b38600" stroke-width="1.1"/>
    `),

    /* 10. 진안 오미자 — 파란 블루베리 절대 금지! 초록 잎 아래 주렁주렁 매달린 맑은 선홍·루비색(Crimson Red) 열매 송이 */
    omija: wrapSvg(`
      <defs>
        <radialGradient id="g_om" cx="32%" cy="28%" r="68%">
          <stop offset="0%" stop-color="#ff8fa3"/>
          <stop offset="38%" stop-color="#e60a2e"/>
          <stop offset="85%" stop-color="#a8001d"/>
          <stop offset="100%" stop-color="#6e0012"/>
        </radialGradient>
        <linearGradient id="g_oml" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#76d457"/>
          <stop offset="100%" stop-color="#277d32"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="57" rx="14" ry="3.2" fill="rgba(0,0,0,0.16)"/>
      <!-- 덩굴 줄기 & 푸른 오미자 잎사귀 -->
      <path d="M16 12 Q32 10 48 13" fill="none" stroke="#5c3d22" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M31 12 C22 6, 11 9, 10 18 C18 22, 27 19, 31 12 Z" fill="url(#g_oml)" stroke="#185220" stroke-width="1.6"/>
      <path d="M33 12 C42 6, 53 9, 54 18 C46 22, 37 19, 33 12 Z" fill="url(#g_oml)" stroke="#185220" stroke-width="1.6"/>
      <path d="M32 13 L32 50" stroke="#4f351d" stroke-width="2"/>
      <!-- 포도송이처럼 주렁주렁 매달린 선홍색 루비 오미자 열매 알갱이 -->
      <g stroke="#660011" stroke-width="1.5">
        <circle cx="23" cy="24" r="6.4" fill="url(#g_om)"/>
        <circle cx="32" cy="23" r="6.6" fill="url(#g_om)"/>
        <circle cx="41" cy="24" r="6.4" fill="url(#g_om)"/>
        <circle cx="21" cy="33" r="6.4" fill="url(#g_om)"/>
        <circle cx="30" cy="33" r="6.8" fill="url(#g_om)"/>
        <circle cx="39" cy="33" r="6.4" fill="url(#g_om)"/>
        <circle cx="25" cy="42" r="6.3" fill="url(#g_om)"/>
        <circle cx="35" cy="42" r="6.3" fill="url(#g_om)"/>
        <circle cx="30" cy="50" r="6" fill="url(#g_om)"/>
      </g>
      <!-- 반짝이는 수분 하이라이트 -->
      <g fill="rgba(255,255,255,0.72)">
        <circle cx="21" cy="21.5" r="1.8"/><circle cx="30" cy="20.5" r="1.9"/><circle cx="39" cy="21.5" r="1.8"/>
        <circle cx="19" cy="30.5" r="1.8"/><circle cx="28" cy="30.5" r="2"/><circle cx="37" cy="30.5" r="1.8"/>
        <circle cx="23" cy="39.5" r="1.8"/><circle cx="33" cy="39.5" r="1.8"/><circle cx="28" cy="47.8" r="1.7"/>
      </g>
    `),

    /* 11. 진안 토마토 — 윤기 나는 붉은 고랭지 완숙 토마토 + 별 모양 초록 꼭지 */
    tomato: wrapSvg(`
      <defs>
        <radialGradient id="g_tm" cx="35%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#ff8566"/>
          <stop offset="45%" stop-color="#eb2f1d"/>
          <stop offset="100%" stop-color="#9e1409"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="18" ry="3.8" fill="rgba(0,0,0,0.16)"/>
      <ellipse cx="32" cy="36" rx="22" ry="18.5" fill="url(#g_tm)" stroke="#690e06" stroke-width="2"/>
      <path d="M32 21 L23 13 L28 21 L18 22 L28 25 L24 31 L32 25 L40 31 L36 25 L46 22 L36 21 L41 13 Z" fill="#379e3b" stroke="#18591b" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M32 19 L32 10" stroke="#267329" stroke-width="2.8" stroke-linecap="round"/>
      <ellipse cx="21" cy="32" rx="4" ry="7" transform="rotate(-22 21 32)" fill="rgba(255,255,255,0.4)"/>
    `),

    /* 12. 도통리 청자 — 갈색 항아리 금지! 고려 초기 비색(옥색/청록 제이드) 유약 광택 매병 + 상감 운학 문양 */
    celadon: wrapSvg(`
      <defs>
        <linearGradient id="g_cel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#b7ebd8"/>
          <stop offset="35%" stop-color="#6bb8a2"/>
          <stop offset="75%" stop-color="#458c79"/>
          <stop offset="100%" stop-color="#275c4e"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="57" rx="13" ry="3.2" fill="rgba(0,0,0,0.17)"/>
      <!-- 고려 청자 매병(梅瓶) 우아한 곡선 실루엣 -->
      <path d="M27 10 L37 10 L36 15 C45 17, 50 23, 48 32 C46 41, 41 48, 40 55 L24 55 C23 48, 18 41, 16 32 C14 23, 19 17, 28 15 Z" fill="url(#g_cel)" stroke="#1b453a" stroke-width="2" stroke-linejoin="round"/>
      <ellipse cx="32" cy="10" rx="5.5" ry="2.2" fill="#9cdbc6" stroke="#1b453a" stroke-width="1.6"/>
      <!-- 백상감 구름 & 학 문양 -->
      <path d="M24 27 Q28 24 32 27 Q36 30 40 27" fill="none" stroke="rgba(255,255,255,0.82)" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M25 36 C28 34, 31 35, 34 38 C31 39, 28 39, 25 36 Z" fill="rgba(255,255,255,0.82)"/>
      <path d="M34 38 L39 34 M27 36 L22 33" stroke="rgba(255,255,255,0.8)" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M25 46 Q32 48 39 46" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="1.3" stroke-linecap="round"/>
      <!-- 비색 유약 광택 -->
      <path d="M21 22 C19 28, 20 35, 23 42" fill="none" stroke="rgba(255,255,255,0.48)" stroke-width="2.8" stroke-linecap="round"/>
    `),

    /* 13. 진안 씨 없는 곶감 — 귤/오렌지 금지! 납작 네모 갈색 감꼭지 + 주름진 주홍 곶감 + 하얀 당분 가루(시상) */
    persimmon: wrapSvg(`
      <defs>
        <radialGradient id="g_per" cx="42%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#f79646"/>
          <stop offset="55%" stop-color="#d95c14"/>
          <stop offset="100%" stop-color="#8c3208"/>
        </radialGradient>
        <radialGradient id="g_frost" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="rgba(255,255,255,0.72)"/>
          <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="55" rx="20" ry="3.8" fill="rgba(0,0,0,0.16)"/>
      <!-- 살짝 납작하고 주름진 곶감 몸체 -->
      <path d="M13 33 C11 23, 21 19, 32 20 C43 19, 53 23, 51 33 C53 45, 44 53, 32 53 C20 53, 11 45, 13 33 Z" fill="url(#g_per)" stroke="#612104" stroke-width="2"/>
      <!-- 곶감 특유의 주름 골 -->
      <path d="M22 25 C19 33, 19 42, 23 49 M32 25 C31 34, 31 43, 32 51 M42 25 C45 33, 45 42, 41 49" fill="none" stroke="#8f3509" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
      <!-- 하얀 당분 가루(시상/백분) 내려앉은 디테일 -->
      <ellipse cx="26" cy="36" rx="11" ry="8" fill="url(#g_frost)"/>
      <ellipse cx="40" cy="40" rx="9" ry="7" fill="url(#g_frost)"/>
      <g fill="rgba(255,255,255,0.75)">
        <circle cx="21" cy="34" r="1.1"/><circle cx="27" cy="41" r="1.2"/><circle cx="35" cy="34" r="1.1"/>
        <circle cx="42" cy="38" r="1.2"/><circle cx="31" cy="46" r="1"/><circle cx="39" cy="44" r="1"/>
      </g>
      <!-- 납작한 네모 모양 갈색 감꼭지 -->
      <path d="M22 21 L25 14 L39 14 L42 21 L36 24 L28 24 Z" fill="#6b4423" stroke="#3b2310" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M32 14 L32 9" stroke="#4a2e16" stroke-width="2.8" stroke-linecap="round"/>
    `),

    /* 14. 진안 멜론 — 촘촘한 그물망(네트) 무늬 + 선명한 T자형 꼭지 머스크멜론 */
    melon: wrapSvg(`
      <defs>
        <radialGradient id="g_mel" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#c9e3a8"/>
          <stop offset="55%" stop-color="#8cb86c"/>
          <stop offset="100%" stop-color="#537d3d"/>
        </radialGradient>
        <clipPath id="c_mel"><circle cx="32" cy="37" r="19"/></clipPath>
      </defs>
      <ellipse cx="32" cy="57" rx="17" ry="3.5" fill="rgba(0,0,0,0.16)"/>
      <!-- 선명한 T자형 머스크멜론 꼭지 -->
      <path d="M32 18 L32 10 M21 10 L43 10" stroke="#6f8c3a" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M21 10 L43 10" stroke="#9ec259" stroke-width="1.4" stroke-linecap="round"/>
      <!-- 멜론 구체 -->
      <circle cx="32" cy="37" r="19" fill="url(#g_mel)" stroke="#395927" stroke-width="2"/>
      <!-- 촘촘한 그물망(네트) 무늬 -->
      <g clip-path="url(#c_mel)" fill="none" stroke="#f2ebd5" stroke-width="1.25" opacity="0.78">
        <path d="M12 28 Q32 22 52 28 M11 36 Q32 30 53 36 M12 44 Q32 38 52 44 M15 51 Q32 46 49 51"/>
        <path d="M16 18 Q24 37 16 56 M24 17 Q32 37 24 57 M32 17 Q40 37 32 57 M40 17 Q48 37 40 57 M48 18 Q54 37 48 56"/>
        <path d="M16 18 L48 56 M24 17 L52 49 M12 27 L40 57 M48 18 L16 56 M40 17 L12 49 M52 27 L24 57" opacity="0.55"/>
      </g>
      <ellipse cx="23" cy="28" rx="4" ry="6" transform="rotate(-25 23 28)" fill="rgba(255,255,255,0.26)"/>
    `),

    /* 15. 운일암반일암 — 기암괴석 절벽 + 구름 + 계곡물 + 햇빛/그늘 대비 */
    unilam: wrapSvg(`
      <defs>
        <linearGradient id="g_uni_sky" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#ffd479"/>
          <stop offset="50%" stop-color="#87c5eb"/>
          <stop offset="100%" stop-color="#354b8c"/>
        </linearGradient>
        <linearGradient id="g_uni_w" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#66e3d4"/>
          <stop offset="100%" stop-color="#198296"/>
        </linearGradient>
        <clipPath id="c_uni"><rect x="6" y="7" width="52" height="50" rx="12"/></clipPath>
      </defs>
      <g clip-path="url(#c_uni)">
        <rect x="6" y="7" width="52" height="50" fill="url(#g_uni_sky)"/>
        <!-- 햇빛(좌) / 초승달(우) -->
        <circle cx="17" cy="17" r="5" fill="#fff3b0"/>
        <path d="M47 13 A4.5 4.5 0 1 0 51 19 A3.5 3.5 0 1 1 47 13 Z" fill="#fef08a"/>
        <!-- 기암괴석 양쪽 절벽 -->
        <path d="M6 25 L16 20 L25 32 L22 57 L6 57 Z" fill="#7d8794" stroke="#3c434d" stroke-width="1.6"/>
        <path d="M58 22 L47 18 L39 32 L43 57 L58 57 Z" fill="#4f5b70" stroke="#293140" stroke-width="1.6"/>
        <!-- 중앙 계곡 에메랄드 물길 -->
        <path d="M25 38 Q32 35 39 38 L44 57 L20 57 Z" fill="url(#g_uni_w)"/>
        <path d="M26 44 Q32 42 38 44 M24 50 Q32 48 40 50" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="1.4" stroke-linecap="round"/>
        <!-- 협곡 구름 띠 -->
        <path d="M18 28 Q24 24 30 28 Q36 24 44 28 Q42 32 32 32 Q21 32 18 28 Z" fill="rgba(255,255,255,0.88)"/>
      </g>
      <rect x="6" y="7" width="52" height="50" rx="12" fill="none" stroke="#2d3b4d" stroke-width="2"/>
    `),

    /* 16. 풍혈냉천 — 바위 틈에서 뿜어져 나오는 차가운 푸른 냉기 안개 + 얼음 결정 */
    windcave: wrapSvg(`
      <defs>
        <radialGradient id="g_frost_core" cx="50%" cy="62%" r="52%">
          <stop offset="0%" stop-color="#c9fbff"/>
          <stop offset="55%" stop-color="#38d9f5"/>
          <stop offset="100%" stop-color="#11678f"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="22" ry="4" fill="rgba(0,0,0,0.16)"/>
      <!-- 기암 바위 동굴 아치 -->
      <path d="M8 54 L12 24 L24 12 L42 13 L53 26 L56 54 Z" fill="#63707d" stroke="#2d3640" stroke-width="2" stroke-linejoin="round"/>
      <path d="M14 25 L25 16 L36 20 L31 28 L18 29 Z" fill="#82919e" opacity="0.65"/>
      <!-- 바위 틈 어두운 동굴 입구 & 푸른 냉기 -->
      <path d="M19 54 C19 33, 24 24, 32 24 C40 24, 45 33, 45 54 Z" fill="url(#g_frost_core)" stroke="#19455c" stroke-width="1.8"/>
      <!-- 뿜어져 나오는 냉기 바람결 -->
      <path d="M27 42 C24 37, 29 33, 36 34 M23 48 C29 44, 38 45, 45 41" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
      <!-- 얼음 결정(크리스탈) -->
      <path d="M32 28 L32 42 M26 35 L38 35 M28 31 L36 39 M36 31 L28 39" stroke="#e6fcff" stroke-width="1.6" stroke-linecap="round"/>
      <polygon points="15,49 18,39 22,49" fill="#99f6ff" stroke="#1b6b85" stroke-width="1.3"/>
      <polygon points="43,50 47,41 51,50" fill="#99f6ff" stroke="#1b6b85" stroke-width="1.3"/>
    `),

    /* 17. 진안 깻잎 — 톱니 테두리 하트형 초록 깻잎 2장 + 선명한 잎맥 */
    perilla: wrapSvg(`
      <defs>
        <linearGradient id="g_prl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#5cd675"/>
          <stop offset="55%" stop-color="#279645"/>
          <stop offset="100%" stop-color="#145c2a"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="15" ry="3.5" fill="rgba(0,0,0,0.15)"/>
      <!-- 뒤쪽 깻잎 -->
      <path d="M38 14 C48 16, 54 27, 50 38 C46 47, 36 49, 32 46 C28 35, 31 20, 38 14 Z" fill="#217d3b" stroke="#114720" stroke-width="1.7"/>
      <!-- 앞쪽 메인 하트형 톱니 깻잎 -->
      <path d="M29 10 L35 16 L41 18 L43 24 L48 29 L46 36 L47 42 L40 47 L32 50 L22 47 L15 42 L16 36 L14 29 L19 24 L21 18 L26 16 Z" fill="url(#g_prl)" stroke="#0f451f" stroke-width="1.9" stroke-linejoin="round"/>
      <!-- 선명한 대칭 잎맥 -->
      <path d="M31 55 L31 15 M31 42 L20 35 M31 42 L42 35 M31 33 L19 27 M31 33 L43 27 M31 24 L24 20 M31 24 L38 20" fill="none" stroke="#b9f5c2" stroke-width="1.4" stroke-linecap="round"/>
    `),

    /* 18. 진안 더덕 — 가로 주름이 선명한 황토빛 더덕 뿌리 + 초록 새싹 덩굴잎 */
    deodeok: wrapSvg(`
      <defs>
        <linearGradient id="g_dd" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#edd5a4"/>
          <stop offset="55%" stop-color="#cca366"/>
          <stop offset="100%" stop-color="#8c6432"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="57" rx="14" ry="3.2" fill="rgba(0,0,0,0.16)"/>
      <!-- 상단 덩굴 새싹 잎 -->
      <path d="M32 20 C24 14, 16 14, 14 20 C20 24, 27 23, 32 20 Z" fill="#52bd4f" stroke="#1e5c21" stroke-width="1.6"/>
      <path d="M32 20 C40 14, 48 14, 50 20 C44 24, 37 23, 32 20 Z" fill="#42a340" stroke="#1e5c21" stroke-width="1.6"/>
      <path d="M32 20 L32 10" stroke="#2d7a2f" stroke-width="2.4" stroke-linecap="round"/>
      <!-- 울퉁불퉁 가로 주름 더덕 뿌리 -->
      <path d="M25 21 C21 26, 20 36, 23 44 C25 50, 29 54, 32 56 C35 54, 39 49, 41 43 C44 35, 43 26, 39 21 Z" fill="url(#g_dd)" stroke="#5c3d18" stroke-width="2" stroke-linejoin="round"/>
      <path d="M23 27 Q32 29.5 41 27 M22 33 Q32 35.5 42 33 M23 39 Q32 41.5 41 39 M26 45 Q32 47 38 45" fill="none" stroke="#785124" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M28 24 C26 32, 27 40, 29 48" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="2.2" stroke-linecap="round"/>
    `),

    /* 19. 진안 홍삼한우 — 젖소 절대 금지! 윤기 나는 황갈색/적갈색(누렁이) 털 + 황백색 뿔 + 늠름한 눈매 + 황금 코뚜레 */
    hanwoo: wrapSvg(`
      <defs>
        <radialGradient id="g_hw" cx="42%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#e8a454"/>
          <stop offset="52%" stop-color="#c47228"/>
          <stop offset="100%" stop-color="#804010"/>
        </radialGradient>
        <linearGradient id="g_horn" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff8dc"/>
          <stop offset="100%" stop-color="#ccb47e"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="57" rx="18" ry="3.6" fill="rgba(0,0,0,0.18)"/>
      <!-- 단단하고 짧은 황백색 한우 뿔 -->
      <path d="M18 22 C11 19, 9 12, 13 8 C15 13, 18 16, 23 17 Z" fill="url(#g_horn)" stroke="#6e562c" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M46 22 C53 19, 55 12, 51 8 C49 13, 46 16, 41 17 Z" fill="url(#g_horn)" stroke="#6e562c" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- 양쪽 귀 -->
      <ellipse cx="14" cy="27" rx="6.5" ry="3.4" transform="rotate(-18 14 27)" fill="#b86620" stroke="#5c2d09" stroke-width="1.8"/>
      <ellipse cx="50" cy="27" rx="6.5" ry="3.4" transform="rotate(18 50 27)" fill="#b86620" stroke="#5c2d09" stroke-width="1.8"/>
      <!-- 다부진 황갈색 한우 얼굴 -->
      <path d="M16 24 C16 15, 48 15, 48 24 L46 43 C46 51, 18 51, 18 43 Z" fill="url(#g_hw)" stroke="#592a08" stroke-width="2" stroke-linejoin="round"/>
      <!-- 이마 털 결 -->
      <path d="M26 21 L29 18 L32 21 L35 18 L38 21" fill="none" stroke="#f5c682" stroke-width="1.6" stroke-linecap="round"/>
      <!-- 늠름한 눈매 -->
      <ellipse cx="23.5" cy="31" rx="2.7" ry="2.8" fill="#ffffff"/>
      <circle cx="24" cy="31.2" r="1.6" fill="#1f1108"/>
      <path d="M19.5 27.6 L27.5 29.2" stroke="#4a2106" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="40.5" cy="31" rx="2.7" ry="2.8" fill="#ffffff"/>
      <circle cx="40" cy="31.2" r="1.6" fill="#1f1108"/>
      <path d="M44.5 27.6 L36.5 29.2" stroke="#4a2106" stroke-width="2" stroke-linecap="round"/>
      <!-- 넓은 누런/살구빛 주둥이 & 황금 코뚜레 -->
      <ellipse cx="32" cy="43.5" rx="11.5" ry="7.2" fill="#e8ba8b" stroke="#6b3b14" stroke-width="1.8"/>
      <ellipse cx="27.5" cy="42.8" rx="2" ry="1.5" fill="#3d1e0a"/>
      <ellipse cx="36.5" cy="42.8" rx="2" ry="1.5" fill="#3d1e0a"/>
      <circle cx="32" cy="49.5" r="4.2" fill="none" stroke="#ffd541" stroke-width="2.4"/>
    `),

    /* 20. 마이산 금척 — 황금 자(금척) + 눈금 + 붉은 보옥 & 신비한 황금 광채 */
    geumcheok: wrapSvg(`
      <defs>
        <linearGradient id="g_gc" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff3a1"/>
          <stop offset="45%" stop-color="#f5b822"/>
          <stop offset="100%" stop-color="#a86900"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="24" fill="rgba(255,213,65,0.22)"/>
      <g transform="rotate(-38 32 32)">
        <rect x="8" y="25" width="48" height="14" rx="3" fill="url(#g_gc)" stroke="#6e4100" stroke-width="2"/>
        <path d="M15 25 L15 31 M21 25 L21 29 M27 25 L27 31 M33 25 L33 29 M39 25 L39 31 M45 25 L45 29 M51 25 L51 31" stroke="#6e4100" stroke-width="1.6"/>
        <circle cx="32" cy="35" r="3" fill="#e61c2e" stroke="#6e0a12" stroke-width="1.2"/>
      </g>
      <path d="M16 14 L18 18 L22 20 L18 22 L16 26 L14 22 L10 20 L14 18 Z" fill="#fff3a1" stroke="#c98a07" stroke-width="1"/>
      <path d="M49 38 L50.5 41 L53.5 42.5 L50.5 44 L49 47 L47.5 44 L44.5 42.5 L47.5 41 Z" fill="#fff3a1" stroke="#c98a07" stroke-width="1"/>
    `),

    /* 21. 구봉산 아홉 봉우리 — 날카로운 암봉 군락 + 상징적인 빨간 구름다리 + 운해 */
    gubong: wrapSvg(`
      <defs>
        <linearGradient id="g_gb" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#9aa8b8"/>
          <stop offset="100%" stop-color="#485566"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="23" ry="3.8" fill="rgba(0,0,0,0.16)"/>
      <!-- 뒤쪽 봉우리들 -->
      <polygon points="8,53 16,24 25,53" fill="#6b7a8c" stroke="#2c3540" stroke-width="1.6" stroke-linejoin="round"/>
      <polygon points="39,53 48,22 57,53" fill="#6b7a8c" stroke="#2c3540" stroke-width="1.6" stroke-linejoin="round"/>
      <!-- 앞쪽 핵심 봉우리 -->
      <polygon points="15,54 27,16 38,54" fill="url(#g_gb)" stroke="#232b36" stroke-width="1.8" stroke-linejoin="round"/>
      <polygon points="29,54 41,14 53,54" fill="url(#g_gb)" stroke="#232b36" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- 상징적인 붉은 구름다리(출렁다리) -->
      <path d="M25 27 Q34 32 43 26" fill="none" stroke="#e03131" stroke-width="3" stroke-linecap="round"/>
      <path d="M27 28 L27 24 M31 30 L31 25 M35 30 L35 25 M39 29 L39 24" stroke="#ff8787" stroke-width="1.2"/>
      <!-- 고원 운해 -->
      <path d="M12 48 Q20 43 28 47 Q36 42 46 47 Q53 46 54 52 L10 52 Z" fill="rgba(255,255,255,0.88)"/>
    `),

    /* 22. 성수산 수호 — 천년 울창 소나무 + 신비한 청록 수호 눈동자 보옥 */
    seongsu: wrapSvg(`
      <defs>
        <linearGradient id="g_ss" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4cc464"/>
          <stop offset="100%" stop-color="#196331"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="57" rx="16" ry="3.4" fill="rgba(0,0,0,0.16)"/>
      <rect x="28" y="38" width="8" height="18" rx="2" fill="#7d4a26" stroke="#42240f" stroke-width="1.8"/>
      <path d="M12 42 L32 22 L52 42 Z" fill="url(#g_ss)" stroke="#114020" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M16 31 L32 13 L48 31 Z" fill="url(#g_ss)" stroke="#114020" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M21 21 L32 8 L43 21 Z" fill="#5cd675" stroke="#114020" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- 은신 감지 수호의 눈 보옥 -->
      <path d="M23 32 Q32 25 41 32 Q32 39 23 32 Z" fill="#e6fcf5" stroke="#0c8599" stroke-width="1.6"/>
      <circle cx="32" cy="32" r="3.4" fill="#15aabf"/>
      <circle cx="32" cy="32" r="1.4" fill="#083344"/>
      <circle cx="31" cy="30.8" r="0.9" fill="#ffffff"/>
    `),

    /* 23. 마이산 벚꽃길 — 화사한 5잎 분홍 벚꽃 송이 + 흩날리는 꽃잎 */
    cherryroad: wrapSvg(`
      <defs>
        <radialGradient id="g_sak" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#fff0f5"/>
          <stop offset="60%" stop-color="#ffa6c1"/>
          <stop offset="100%" stop-color="#e85d8a"/>
        </radialGradient>
      </defs>
      <!-- 벚나무 가지 -->
      <path d="M10 48 Q26 42 52 24" fill="none" stroke="#6b4226" stroke-width="3.6" stroke-linecap="round"/>
      <!-- 메인 5잎 벚꽃 -->
      <g transform="translate(30 30)" stroke="#b83b65" stroke-width="1.5" stroke-linejoin="round">
        <path d="M0 0 C-7 -9, -5 -19, 0 -16 C5 -19, 7 -9, 0 0 Z" fill="url(#g_sak)"/>
        <path d="M0 0 C-7 -9, -5 -19, 0 -16 C5 -19, 7 -9, 0 0 Z" transform="rotate(72)" fill="url(#g_sak)"/>
        <path d="M0 0 C-7 -9, -5 -19, 0 -16 C5 -19, 7 -9, 0 0 Z" transform="rotate(144)" fill="url(#g_sak)"/>
        <path d="M0 0 C-7 -9, -5 -19, 0 -16 C5 -19, 7 -9, 0 0 Z" transform="rotate(216)" fill="url(#g_sak)"/>
        <path d="M0 0 C-7 -9, -5 -19, 0 -16 C5 -19, 7 -9, 0 0 Z" transform="rotate(288)" fill="url(#g_sak)"/>
        <circle cx="0" cy="0" r="3.6" fill="#ffd43b" stroke="#b37400" stroke-width="1"/>
      </g>
      <!-- 흩날리는 벚꽃잎 -->
      <ellipse cx="49" cy="43" rx="4.5" ry="2.6" transform="rotate(-25 49 43)" fill="#ffb3c6" stroke="#c94a72" stroke-width="1.2"/>
      <ellipse cx="14" cy="20" rx="4" ry="2.2" transform="rotate(28 14 20)" fill="#ffc2d4" stroke="#c94a72" stroke-width="1.2"/>
    `),

    /* 24. 진안 화훼 — 장미·금잔화·수국이 어우러진 고랭지 꽃다발 */
    flower: wrapSvg(`
      <ellipse cx="32" cy="57" rx="13" ry="3.2" fill="rgba(0,0,0,0.15)"/>
      <!-- 포장지 & 리본 -->
      <path d="M18 35 L27 55 L37 55 L46 35 Z" fill="#f3d5a5" stroke="#8a5e2b" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M24 44 L40 44" stroke="#e03131" stroke-width="3.2" stroke-linecap="round"/>
      <!-- 초록 잎 -->
      <ellipse cx="16" cy="28" rx="7" ry="4" transform="rotate(-35 16 28)" fill="#379e43" stroke="#185920" stroke-width="1.4"/>
      <ellipse cx="48" cy="28" rx="7" ry="4" transform="rotate(35 48 28)" fill="#379e43" stroke="#185920" stroke-width="1.4"/>
      <!-- 좌: 라벤더 수국 -->
      <circle cx="22" cy="26" r="8" fill="#9775fa" stroke="#50309e" stroke-width="1.6"/>
      <circle cx="22" cy="26" r="2.6" fill="#e5dbff"/>
      <!-- 우: 황금 금잔화 -->
      <circle cx="42" cy="26" r="8" fill="#fcc419" stroke="#a66f00" stroke-width="1.6"/>
      <circle cx="42" cy="26" r="2.8" fill="#e67700"/>
      <!-- 중앙: 진홍 장미 -->
      <circle cx="32" cy="20" r="9.5" fill="#e62e4d" stroke="#7a0e20" stroke-width="1.8"/>
      <path d="M28 20 C28 16, 36 16, 36 20 C36 24, 30 24, 30 21 C30 19, 34 19, 34 21" fill="none" stroke="#ffccd5" stroke-width="1.5" stroke-linecap="round"/>
    `),

    /* 25. 은수사 청실배 — 천연기념물 호리병형 연두·황금빛 청실배 + 사찰 잎사귀 */
    cheongsilbae: wrapSvg(`
      <defs>
        <radialGradient id="g_pear" cx="38%" cy="38%" r="65%">
          <stop offset="0%" stop-color="#e3f27e"/>
          <stop offset="55%" stop-color="#98c93c"/>
          <stop offset="100%" stop-color="#58821d"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="15" ry="3.5" fill="rgba(0,0,0,0.16)"/>
      <path d="M32 16 C37 16, 40 22, 42 28 C46 33, 49 38, 48 45 C47 52, 40 55, 32 55 C24 55, 17 52, 16 45 C15 38, 18 33, 22 28 C24 22, 27 16, 32 16 Z" fill="url(#g_pear)" stroke="#385710" stroke-width="2"/>
      <path d="M32 16 C32 11, 34 8, 37 7" fill="none" stroke="#6b4423" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M34 13 C40 8, 49 9, 51 14 C46 18, 39 17, 34 13 Z" fill="#4eb849" stroke="#1e5c1b" stroke-width="1.6"/>
      <g fill="#5c7d22" opacity="0.55">
        <circle cx="25" cy="40" r="1"/><circle cx="38" cy="42" r="1"/><circle cx="31" cy="48" r="1"/><circle cx="40" cy="35" r="0.9"/>
      </g>
      <ellipse cx="24" cy="39" rx="3" ry="6" transform="rotate(-14 24 39)" fill="rgba(255,255,255,0.38)"/>
    `),

    /* 26. 진안 하늘마 — 구름 위 둥실 떠 있는 하트형 자줏빛·연갈색 하늘마 열매 */
    haneulma: wrapSvg(`
      <defs>
        <radialGradient id="g_hm" cx="38%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#d4b5e6"/>
          <stop offset="55%" stop-color="#966bb3"/>
          <stop offset="100%" stop-color="#5e3a78"/>
        </radialGradient>
      </defs>
      <!-- 하단 뭉게구름 -->
      <path d="M12 49 C12 43, 18 41, 22 43 C25 38, 36 38, 40 42 C46 40, 53 43, 52 49 C52 53, 47 55, 42 55 L20 55 C15 55, 12 52, 12 49 Z" fill="#ffffff" stroke="#8cb6d9" stroke-width="1.8"/>
      <!-- 공중 열매 하늘마 (하트/덩이줄기형) -->
      <path d="M32 14 C23 11, 15 18, 17 28 C19 36, 26 42, 32 45 C38 42, 45 36, 47 28 C49 18, 41 11, 32 14 Z" fill="url(#g_hm)" stroke="#3e2254" stroke-width="2"/>
      <!-- 덩굴 꼭지 -->
      <path d="M32 14 C32 9, 36 7, 40 9" fill="none" stroke="#429640" stroke-width="2.6" stroke-linecap="round"/>
      <g fill="#f0d9ff" opacity="0.5">
        <circle cx="25" cy="24" r="1.4"/><circle cx="38" cy="27" r="1.3"/><circle cx="31" cy="34" r="1.2"/>
      </g>
      <ellipse cx="23" cy="22" rx="2.8" ry="5" transform="rotate(-20 23 22)" fill="rgba(255,255,255,0.34)"/>
    `),

    /* 27. 진안 영지버섯 — 칠기처럼 윤기 나는 적갈색 갓 + 황금빛 생장 테두리 */
    reishi: wrapSvg(`
      <defs>
        <radialGradient id="g_rei" cx="42%" cy="34%" r="65%">
          <stop offset="0%" stop-color="#e84a27"/>
          <stop offset="65%" stop-color="#9e1b14"/>
          <stop offset="100%" stop-color="#5e0c08"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="15" ry="3.5" fill="rgba(0,0,0,0.16)"/>
      <!-- 광택 나는 갈색 대 -->
      <path d="M27 36 C27 44, 24 50, 23 55 L35 55 C35 49, 35 42, 36 36 Z" fill="#782816" stroke="#401208" stroke-width="1.9"/>
      <!-- 부채/신장형 영지버섯 갓 + 황금 테두리 -->
      <path d="M10 31 C8 19, 20 11, 34 11 C48 11, 56 19, 54 31 C52 38, 42 40, 32 38 C21 40, 12 38, 10 31 Z" fill="#ffe082" stroke="#5e1108" stroke-width="2"/>
      <path d="M14 29 C13 20, 22 14, 34 14 C46 14, 51 20, 50 29 C48 34, 40 36, 32 34 C23 36, 16 34, 14 29 Z" fill="url(#g_rei)"/>
      <!-- 동심원 물결 광택 -->
      <path d="M20 24 Q33 19 46 24" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M23 29 Q33 25 43 29" fill="none" stroke="rgba(255,220,150,0.38)" stroke-width="1.4" stroke-linecap="round"/>
    `),

    /* 28. 진안홍삼스파 — 편백나무 온천탕 + 붉은 홍삼탕 물결 + 피어오르는 온천 수증기 */
    spa: wrapSvg(`
      <defs>
        <linearGradient id="g_wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c98e4c"/>
          <stop offset="50%" stop-color="#e3ad68"/>
          <stop offset="100%" stop-color="#9e672e"/>
        </linearGradient>
        <radialGradient id="g_spaw" cx="50%" cy="50%" r="52%">
          <stop offset="0%" stop-color="#ffaa4c"/>
          <stop offset="100%" stop-color="#c93b1a"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="22" ry="4" fill="rgba(0,0,0,0.16)"/>
      <!-- 피어오르는 하얀 수증기 3줄 -->
      <path d="M21 25 C18 20, 23 16, 20 10 M32 23 C29 17, 35 13, 32 7 M43 25 C40 20, 45 16, 42 10" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      <path d="M21 25 C18 20, 23 16, 20 10 M32 23 C29 17, 35 13, 32 7 M43 25 C40 20, 45 16, 42 10" fill="none" stroke="#ff7a45" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>
      <!-- 편백나무 원형 욕조 -->
      <path d="M10 34 L13 51 C15 56, 49 56, 51 51 L54 34 Z" fill="url(#g_wood)" stroke="#5c3614" stroke-width="2"/>
      <path d="M11 43 Q32 48 53 43" fill="none" stroke="#75471c" stroke-width="2.2"/>
      <ellipse cx="32" cy="34" rx="22" ry="8.5" fill="#e8ba78" stroke="#5c3614" stroke-width="2"/>
      <!-- 따뜻한 홍삼 온천수 -->
      <ellipse cx="32" cy="34.5" rx="18" ry="6" fill="url(#g_spaw)"/>
      <path d="M22 35 Q27 33 32 35 Q37 37 42 35" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="1.4" stroke-linecap="round"/>
    `),

    /* 29. 마이산 돌탑 — 자연석 판석을 겹겹이 쌓아 올린 원뿔형 천지탑 + 신비한 결계 링 */
    doltab: wrapSvg(`
      <defs>
        <linearGradient id="g_st" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c2b8a8"/>
          <stop offset="50%" stop-color="#968c7d"/>
          <stop offset="100%" stop-color="#635b50"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="21" ry="4" fill="rgba(0,0,0,0.18)"/>
      <!-- 결계 링 -->
      <ellipse cx="32" cy="34" rx="25" ry="9" transform="rotate(-14 32 34)" fill="none" stroke="#22b8cf" stroke-width="1.8" stroke-dasharray="5 3"/>
      <!-- 아래에서 위로 좁아지는 자연석 돌탑 7단 -->
      <g fill="url(#g_st)" stroke="#3b352d" stroke-width="1.6">
        <rect x="12" y="48" width="40" height="7" rx="3.2"/>
        <rect x="15" y="42" width="34" height="6.5" rx="3"/>
        <rect x="18" y="36" width="28" height="6.2" rx="2.8"/>
        <rect x="21" y="30" width="22" height="6" rx="2.6"/>
        <rect x="24" y="24" width="16" height="5.8" rx="2.4"/>
        <rect x="26.5" y="18.5" width="11" height="5.5" rx="2.2"/>
        <ellipse cx="32" cy="14" rx="4.6" ry="5"/>
      </g>
      <circle cx="32" cy="12.5" r="1.8" fill="#ffd541"/>
    `),

    /* 30. 용담호 용 — 푸른 호수 물결 위 황금 뿔과 여의주를 품은 위엄 있는 청룡 */
    yongdam: wrapSvg(`
      <defs>
        <linearGradient id="g_drg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#4dabf7"/>
          <stop offset="50%" stop-color="#1971c2"/>
          <stop offset="100%" stop-color="#0b3c73"/>
        </linearGradient>
        <radialGradient id="g_orb" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#fff9db"/>
          <stop offset="55%" stop-color="#ffd43b"/>
          <stop offset="100%" stop-color="#e67700"/>
        </radialGradient>
      </defs>
      <!-- 용담호 물결 -->
      <path d="M8 52 Q16 46 24 51 Q32 46 40 51 Q48 46 56 52 L56 58 L8 58 Z" fill="#15aabf" stroke="#0b5c69" stroke-width="1.5"/>
      <!-- 청룡 몸통 S곡선 -->
      <path d="M16 50 C10 42, 13 30, 23 28 C33 26, 40 32, 46 25 C51 20, 48 12, 40 12" fill="none" stroke="#0b3c73" stroke-width="11" stroke-linecap="round"/>
      <path d="M16 50 C10 42, 13 30, 23 28 C33 26, 40 32, 46 25 C51 20, 48 12, 40 12" fill="none" stroke="url(#g_drg)" stroke-width="7.5" stroke-linecap="round"/>
      <!-- 황금 등지느러미 -->
      <path d="M15 36 L11 33 M23 25 L22 20 M36 27 L38 22" stroke="#ffd43b" stroke-width="2.2" stroke-linecap="round"/>
      <!-- 청룡 머리 & 황금 뿔 & 수염 -->
      <path d="M35 12 C38 8, 46 8, 49 13 C48 18, 41 21, 35 18 Z" fill="url(#g_drg)" stroke="#082a52" stroke-width="1.7"/>
      <path d="M40 9 L36 4 M44 9 L47 4" stroke="#ffd43b" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="43.5" cy="13" r="1.6" fill="#fff3bf"/>
      <path d="M36 17 C31 19, 28 22, 26 20" fill="none" stroke="#ffe066" stroke-width="1.5" stroke-linecap="round"/>
      <!-- 빛나는 황금 여의주 -->
      <circle cx="29" cy="40" r="6.2" fill="url(#g_orb)" stroke="#9c4f00" stroke-width="1.5"/>
      <circle cx="27.2" cy="38.2" r="1.8" fill="#ffffff"/>
    `),
  };

  // 도감 특산물 이름 -> towerId 매핑
  const SPECIALTY_NAME_MAP = [
    ['홍삼한우', 'hanwoo'],
    ['홍삼', 'redginseng'],
    ['깜도야', 'pig'],
    ['흑돼지', 'pig'],
    ['사과', 'apple'],
    ['표고', 'farm'],
    ['수박', 'watermelon'],
    ['고추', 'chili'],
    ['풍물', 'support'],
    ['더덕', 'deodeok'],
    ['도라지', 'balloonflower'],
    ['오미자', 'omija'],
    ['영지버섯', 'reishi'],
    ['곶감', 'persimmon'],
    ['깻잎', 'perilla'],
    ['토마토', 'tomato'],
    ['딸기', 'strawberry'],
    ['멜론', 'melon'],
    ['화훼', 'flower'],
    ['하늘마', 'haneulma'],
    ['청실배', 'cheongsilbae'],
    ['청자', 'celadon'],
    ['운일암', 'unilam'],
    ['풍혈', 'windcave'],
    ['금척', 'geumcheok'],
    ['구봉산', 'gubong'],
    ['성수산', 'seongsu'],
    ['벚꽃', 'cherryroad'],
    ['스파', 'spa'],
    ['돌탑', 'doltab'],
    ['용담', 'yongdam'],
  ];

  const dataUriCache = {};
  const imageCache = {};

  function getSvgMarkup(towerId) {
    return RAW_SVGS[towerId] || null;
  }

  function getDataUri(towerId) {
    if (!RAW_SVGS[towerId]) return '';
    if (!dataUriCache[towerId]) {
      dataUriCache[towerId] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(RAW_SVGS[towerId]);
    }
    return dataUriCache[towerId];
  }

  function escapeAttr(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderImg(towerId, className = 'tower-svg-icon', alt = '') {
    const uri = getDataUri(towerId);
    if (!uri) return '';
    return `<img class="${escapeAttr(className)}" src="${uri}" alt="${escapeAttr(alt || towerId)}" draggable="false" />`;
  }

  function getCanvasImage(towerId) {
    if (!RAW_SVGS[towerId]) return null;
    if (!imageCache[towerId]) {
      const img = new Image();
      img.decoding = 'async';
      img.src = getDataUri(towerId);
      imageCache[towerId] = img;
    }
    const img = imageCache[towerId];
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  function preloadAll() {
    for (const id of Object.keys(RAW_SVGS)) {
      getCanvasImage(id);
    }
  }

  function resolveSpecialtyId(name) {
    const text = String(name || '');
    for (const [kw, id] of SPECIALTY_NAME_MAP) {
      if (text.includes(kw)) return id;
    }
    return null;
  }

  TD.TowerIcons = {
    has: (id) => Boolean(RAW_SVGS[id]),
    listIds: () => Object.keys(RAW_SVGS),
    getSvgMarkup,
    getDataUri,
    renderImg,
    getCanvasImage,
    preloadAll,
    resolveSpecialtyId,
  };

  // 페이지 로드 즉시 30종 SVG를 Canvas Image로 비동기 프리로드
  preloadAll();
})();
