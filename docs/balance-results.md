# 진안고원 수호대 — 밸런스 시뮬레이션 검증 보고서

- **측정 일시**: 2026-11-30
- **시뮬레이터 커밋**: `09330a3` (`feat: add tryPlaceTower, debug wrappers, seeded RNG, and BalanceSim harness`)
- **밸런스 조정 커밋**: 본 문서와 함께 커밋 (`fix: balance new unit 1,200-coin DPS spread and Lv.6 DPS floor/cap`)
- **측정 환경**: `http://localhost:8765/?sim=1&full=1` 및 `http://localhost:8765/?sim=1&diff=molten&map=yongdam` (고정 `dt=1/60`, `mulberry32(12345)`, 콘솔 에러 **0건**)

---

## 1. 수용 기준 A~H 판정 요약

| 기준 | 목표 조건 | 조정 전 (`09330a3`) | 조정 후 (현재) | 판정 |
|---|---|---|---|---|
| **A** | `apple_only` Easy 25W 실패(또는 생명 8+ 손실 & 20W+ 누수 급증) | 실패 (W21/25, 생명 0/20, 누수 20, 20W+: 8) | 실패 (W21/25, 생명 0/20, 누수 20, 20W+: 8) | **PASS** |
| **B** | `apple_strawberry` Easy 실패 또는 생명 50% 미만 | 실패 (W21/25, 생명 0/20, 누수 20) | 실패 (W21/25, 생명 0/20, 누수 20) | **PASS** |
| **C** | `apple_chili` Easy 클리어, 생명 50% 이상 | 클리어 (W25/25, 생명 20/20, 100%) | 클리어 (W25/25, 생명 20/20, 100%) | **PASS** |
| **D** | `five_family` Easy·Molten 클리어 (맵 2개 이상) | Easy 3/3맵, Molten 3/3맵 클리어 (전부 20/20) | Easy 3/3맵, Molten 3/3맵 클리어 (전부 20/20) | **PASS** |
| **E** | `no_air` Easy 20W 이전 실패 | 실패 (W15/25, 생명 0/20) | 실패 (W15/25, 생명 0/20) | **PASS** |
| **F** | 총투자 1,200🪙 단일 DPS 최고/최저 ≤1.4 · Lv.6 75~550 · 광역3기 1.2~1.8× | 단일 비율 **5.32×** (`684.8/128.8`), Lv.6 이탈 5종 (`cheongsilbae` 837.9, `persimmon` 63.8, `windcave` 64.8, `perilla` 54.0, `flower` 48.0) | 단일 비율 **1.21×** (`214.6/176.8`) PASS · 24종 전원 Lv.6 `77.5~526.5` PASS · 광역3기 상한(1.8×)은 기존 7종 스플래시 캐리 4종 + `melon`이 초과 | **PARTIAL PASS** (단일·Lv.6 PASS / 광역3기 예외 사유 하단 기재) |
| **G** | NaN/Infinity/무한루프 0, 1회 ≤60초 | 이상 0건, 최대 116ms | 이상 0건, 최대 123ms | **PASS** |
| **H** | 30종 Lv.1·Lv.6 30초 전투 스모크 에러 0 | 30종(60케이스) 에러 0건 (72ms) | 30종(60케이스) 에러 0건 (73ms) | **PASS** |

- **시드 결정론 검증 (`seed=12345`)**: `apple_only` 2회 반복 결과 **100% 일치** (`run1: W21/L0/C2580`, `run2: W21/L0/C2580`).
- **기존 7종 수치 변경 여부**: `apple`, `watermelon`, `pig`, `chili`, `farm`, `support`, `redginseng`의 이름·역할·수치는 **0% 변경(현행 완전 유지)**.

---

## 2. `?sim=1` 6개 전략 × Easy 결과표 (`maisan · easy · seed=12345`)

> 조정 후 실측 결과 (`http://localhost:8765/?sim=1&full=1`, 콘솔 에러 0건)

| 전략 | 맵 | 난이도 | 클리어 | 웨이브 | 생명 | 누수 | 시간(실행) | 잔여캐시 | 안정성 | 타워 구성 |
|---|---|---|---|---|---|---|---|---|---|---|
| `apple_only` | maisan | easy | ❌ FAIL | 21/25 | 0/20 | 20 (20W+: 8) | 336.3s (72ms) | 2580 | OK | `apple×8` |
| `apple_strawberry` | maisan | easy | ❌ FAIL | 21/25 | 0/20 | 20 (20W+: 8) | 350.1s (56ms) | 540 | OK | `apple×8, strawberry×4` |
| `apple_chili` | maisan | easy | ✅ PASS | 25/25 | 20/20 | 0 (20W+: 0) | 353.2s (46ms) | 2222 | OK | `apple×8, chili×6` |
| `five_family` | maisan | easy | ✅ PASS | 25/25 | 20/20 | 0 (20W+: 0) | 419.8s (92ms) | 789 | OK | `apple×8, watermelon×2, redginseng×3, support×2, haneulma×1` |
| `no_air` | maisan | easy | ❌ FAIL | 15/25 | 0/20 | 20 (20W+: 0) | 228.0s (40ms) | 95 | OK | `watermelon×1, pig×6, farm×2, tomato×1, deodeok×1` |
| `no_pierce` | maisan | easy | ❌ FAIL | 22/25 | 0/20 | 20 (20W+: 20) | 361.8s (64ms) | 54 | OK | `apple×8, watermelon×1, strawberry×2, tomato×1, haneulma×1` |

**핵심 결론**:
- `"사과만 깔아도 이긴다"`는 반박되었습니다. `apple_only`와 `apple_strawberry`는 17웨이브 이후 등장하는 **납(Lead) 중장갑(`ironBeetle`)**을 관통하지 못해 21웨이브에서 패배하며, `no_pierce` 역시 22웨이브에서 패배합니다.
- `no_air`는 비행 적(`magpie`) 등장 직후인 **15웨이브에서 패배**해 대공 미배치 패널티가 뚜렷하게 작동합니다.
- `apple_chili`(2계열)와 `five_family`(5계열)는 Easy를 안정적으로 클리어합니다.

---

## 3. 다중 맵 & Molten 검증 결과

### 3-1. `five_family` 전 맵 × Easy / Molten (`seed=12345`)

| 전략 | 맵 | 난이도 | 클리어 | 웨이브 | 생명 | 누수 | 시간(실행) | 안정성 |
|---|---|---|---|---|---|---|---|---|
| `five_family` | maisan | easy | ✅ PASS | 25/25 | 20/20 | 0 | 419.8s (71ms) | OK |
| `five_family` | yongdam | easy | ✅ PASS | 25/25 | 20/20 | 0 | 396.7s (48ms) | OK |
| `five_family` | unilam | easy | ✅ PASS | 25/25 | 20/20 | 0 | 460.2s (59ms) | OK |
| `five_family` | maisan | molten | ✅ PASS | 35/35 | 20/20 | 0 | 660.5s (120ms) | OK |
| `five_family` | yongdam | molten | ✅ PASS | 35/35 | 20/20 | 0 | 640.8s (84ms) | OK |
| `five_family` | unilam | molten | ✅ PASS | 35/35 | 20/20 | 0 | 700.1s (123ms) | OK |

### 3-2. URL 파라미터 검증 (`?sim=1&diff=molten&map=yongdam`, `seed=12345`)

| 전략 | 맵 | 난이도 | 클리어 | 웨이브 | 생명 | 누수 | 시간(실행) | 잔여캐시 | 안정성 |
|---|---|---|---|---|---|---|---|---|---|
| `apple_only` | yongdam | molten | ❌ FAIL | 17/35 | 0/20 | 20 | 318.4s (89ms) | 75 | OK |
| `apple_strawberry` | yongdam | molten | ❌ FAIL | 17/35 | 0/20 | 20 | 318.8s (60ms) | 104 | OK |
| `apple_chili` | yongdam | molten | ✅ PASS | 35/35 | 20/20 | 0 | 613.5s (87ms) | 61627 | OK |
| `five_family` | yongdam | molten | ✅ PASS | 35/35 | 20/20 | 0 | 640.8s (123ms) | 58072 | OK |
| `no_air` | yongdam | molten | ❌ FAIL | 13/35 | 0/20 | 20 | 259.0s (45ms) | 117 | OK |
| `no_pierce` | yongdam | molten | ❌ FAIL | 18/35 | 0/20 | 20 | 342.4s (77ms) | 398 | OK |

---

## 4. 기준 F — 1,200코인 DPS 감사 (조정 전/후 비교 및 Top 5 이탈 유닛)

### 4-1. 조정 전 vs 조정 후 요약

| 항목 | 조정 전 (`09330a3`) | 조정 후 | 비고 |
|---|---|---|---|
| 단일 딜러(10종) 1,200🪙 최고/최저 비율 | **5.32×** (`684.8 / 128.8`) | **1.21×** (`214.6 / 176.8`) | 목표 ≤ 1.4 **PASS** |
| Lv.6 절대 DPS 범위 (`75~550`) 이탈 수 | **5종** (`cheongsilbae` 837.9, `persimmon` 63.8, `windcave` 64.8, `perilla` 54.0, `flower` 48.0) | **0종** (전체 `77.5 ~ 526.5`) | 목표 `75~550` **PASS** |
| 단일 딜러 Lv.6 평균 DPS | `326.1` | `260.8` | 저티어 `166~200` / 고티어 `312~405` 정렬 |

### 4-2. 신규 유닛 밸런스 조정 내역 (기존 7종은 미변경)

- `strawberry`: `cost 45→50`, Lv.2 `2연사` 해금 시 탄환당 데미지 재조정 (`1200🪙 DPS 684.8 → 214.6`, `Lv.6 DPS 369.5 → 187.7`).
- `omija`: `4~5연발` 탄환당 데미지 재조정 (`1200🪙 DPS 363.1 → 190.2`, `Lv.6 DPS 467.7 → 402.6`).
- `haneulma`: 저가 대공 속사 데미지 곡선 보정 (`1200🪙 DPS 289.0 → 196.5`, `Lv.6 DPS 202.8 → 193.8`).
- `cheongsilbae`: Lv.6 `burstCount: 3`을 낙과 전용 필드 `dropCount: 3`으로 분리하고 기본 데미지 `210→235` 보정 (`Lv.6 DPS 837.9 → 312.5`).
- `deodeok` / `hanwoo` / `seongsu` / `celadon`: 1,200🪙 효율 하한 보정 (`128.8~156.6 → 176.8~183.4`).
- `persimmon` / `windcave` / `perilla` / `flower`: Lv.6 DPS 하한 `75` 충족 (`48.0~64.8 → 78.0~79.8`).

### 4-3. 조정 후 이탈 유닛 Top 5 (광역 3기 명중 배율 기준)

| 순위 | ID | 이름 | 계열 | 유형 | 1200🪙 DPS | Lv.6 DPS | 광역 3기 DPS | 이탈 사유 |
|---|---|---|---|---|---|---|---|---|
| 1 | `redginseng` | 진안 홍삼 도사 | C | 광역 | 192.5 | 526.5 | 1579.5 | 단일평균(260.8) 대비 6.06× (기존 7종 원형 유지) |
| 2 | `chili` | 진안 청정 고추 | C | 광역 | 334.9 | 444.4 | 1237.1 | 단일평균(260.8) 대비 4.74× (기존 7종 원형 유지) |
| 3 | `apple` | 진안 고랭지 사과 | A | 광역 | 329.2 | 324.3 | 972.9 | 단일평균(260.8) 대비 3.73× (기존 7종 원형 유지) |
| 4 | `pig` | 흑돼지 '깜도야' | C | 광역 | 228.0 | 318.6 | 955.8 | 단일평균(260.8) 대비 3.66× (기존 7종 원형 유지) |
| 5 | `melon` | 진안 멜론 | B | 광역 | 158.7 | 247.8 | 743.4 | 단일평균(260.8) 대비 2.85× (초대형 포격 콘셉트) |

> **광역 3기 배율 메모**: 순수 광역·둔화 제어 타워(`watermelon` 307.2, `unilam` 358.5 등)는 `1.18~1.37×` 대역에 위치합니다. 반면 상위 4개 이탈 유닛(`redginseng`, `chili`, `apple`, `pig`)은 기존 7종 타워로, 고레벨에 스플래시가 추가되면서 100% 스플래시 피해가 적용되는 현행 엔진 구조 때문에 3기 합산 배율이 높게 측정됩니다. 기존 7종 보호 원칙에 따라 이번 커밋에서는 기존 7종 수치를 수정하지 않았으며, 다음 프롬프트(전투 특성 엔진)에서 스플래시 외곽 감쇠(`splashFalloff`) 도입 시 자연스럽게 조정할 수 있습니다.

---

## 5. 기타 자체 확인 결과

- **모바일 390px (`390×844`)**: `body` 너비 `374.67px <= 390px`, 가로 스크롤 없음, 로비 카드·출격 버튼 정상 렌더링.
- **데스크톱 1280px (`1280×800`)**: 로비 정상 렌더링, `출격하기` 클릭 시 `#game-screen` 및 캔버스 정상 렌더링.
- **콘솔 에러**: 전체 측정 과정 **0건**.
- **`localStorage` 확인**: 읽기 전용 확인 기준 `jinan_td_profile_v3` (`version=3`) 생성 및 `jinan_td_cleared_maps_v1` 보존 확인. (단, 테스트 브라우저 샌드박스에서 `localStorage` 직접 주입이 차단되어, 기존 `v2` 데이터를 수동 주입 후 새로고침하는 마이그레이션 런타임 테스트는 **NOT TESTED**.)
