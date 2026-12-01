# 🎨 진안고원 수호대 — 하이브리드 에셋 제작 & 적용 가이드 (`ASSET_GUIDE.md`)

이 문서는 **직접 제작(또는 이미지 생성 AI로 출력)한 고해상도 맵 배경 및 투명 PNG/WebP 스프라이트**를 코드 수정 없이 폴더에 넣기만 하면 게임에 즉시 반영할 수 있도록 정리한 공식 규격서입니다.

---

## 1. 폴더 구조 & 자동 폴백(Fallback) 규칙

```text
jinan-defense/
├── assets/
│   ├── maps/        ← 10개 진안 명소 배경 이미지 ({mapId}.webp 또는 .png)
│   ├── towers/      ← 30종 타워 스프라이트 ({towerId}.webp, 만렙용 {towerId}_max.webp 또는 .png)
│   └── enemies/     ← 11종 침입자·보스 스프라이트 ({enemyId}.webp 또는 .png)
└── ASSET_GUIDE.md
```

- **확장자 우선순위**: 동일 이름일 때 **`.webp`를 최우선**으로 로드하고, 없으면 자동으로 **`.png`**를 찾습니다. (용량 절감 및 빠른 로딩을 위해 **WebP 권장**)
- **무중단 폴백(Fallback)**: 아직 이미지가 없는 맵·타워·적은 에러 없이 **기존 고밀도 2.5D Canvas 그래픽으로 자연스럽게 렌더링**됩니다. 하나씩 완성되는 대로 폴더에 넣으면 즉시 교체됩니다!
- **만렙(Lv.5~6 / 진화) 스프라이트**: `assets/towers/{towerId}_max.webp`(또는 `.png`)가 있으면 Lv.5~6 및 진화 상태에서 자동으로 만렙 스프라이트로 교체됩니다. `_max` 파일이 없으면 일반 `{towerId}.webp` 위에 게임 내 황금 영기 오라와 받침대가 그대로 적용됩니다.

---

## 2. 권장 해상도 및 구도 스펙

| 구분 | 권장 해상도 (비율) | 파일 형식 | 핵심 제작 주의사항 |
| :--- | :--- | :--- | :--- |
| **맵 배경 (`maps/`)** | **`1800×1200`** (2× 고해상도 권장) 또는 `900×600` (**정확히 3:2 비율**) | `.webp` / `.png` (불투명) | 게임 격자 **`15열 × 10행`**(1칸 = `60×60px` 기준)에 맞춰 길(Path) 흐름을 유지하세요. 화면에 UI·글자·캐릭터·타워를 그리지 마세요. |
| **타워 스프라이트 (`towers/`)** | **`256×256`** 또는 **`512×512`** (1:1 정사각형) | **투명 배경** `.webp` / `.png` | 발밑은 받침대 위에 얹히도록 하단 10% 여백, **정면 우측(3/4 뷰)** 바라보기, 그림자 제거(게임이 자동 그림자 생성). |
| **적·보스 스프라이트 (`enemies/`)** | 일반 적 `256×256` / 보스 `512×512` (1:1 정사각형) | **투명 배경** `.webp` / `.png` | **오른쪽을 바라보는 측면/3/4 뷰**로 제작(왼쪽 이동 시 게임이 자동 좌우 반전). |

> **공통 화풍 추천 태그 (일관된 톤 유지용)**
> - 맵 공통: `top-down 2.5D tower defense game battle map, 3:2 aspect ratio, painterly stylized realism inspired by Kingdom Rush and Studio Ghibli, rich terrain texture, crisp readable road path, no UI, no text, no characters`
> - 유닛 공통: `chibi 2.5D tower defense unit sprite, Kingdom Rush and Bloons TD 6 art style, crisp clean outline, vibrant painterly shading, facing front-right 3/4 view, isolated on solid transparent background, no pedestal, no shadow, no text`

---

## 3. 10개 진안 관광지 맵 배경 규격 (`assets/maps/{mapId}.webp`)

> **좌표계 안내**: 가로 `col 0`(좌측 끝) ~ `col 14`(우측 끝), 세로 `row 0`(상단 끝) ~ `row 9`(하단 끝).
> 모든 맵은 **3:2 비율(`1800×1200`)**로 맞추면 기존 길·고지대·연못 좌표와 정확히 겹칩니다.

| No | `mapId` (파일명) | 스테이지명 | 기존 길(Path) 좌표 흐름 & 주요 지형 위치 (`15×10` 격자) | 추천 영문 프롬프트 (복붙용) |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `maisan.webp` | 마이산 탑사 벚꽃길 | **S자 지그재그**: 좌측 상단 `(0,2)` 진입 → `(3,2)` → 아래 `(3,7)` → `(7,7)` → 위 `(7,2)` → `(11,2)` → 아래 `(11,7)` → 우측 하단 `(14,7)` 기지. 상단 중앙 `(6~8,0)` 마이산 쌍봉·탑사, 고지대 `(5,3)(9,4)(5,6)(9,6)`. | `top-down 2.5D tower defense map of Maisan Mountain Tapsa Temple in Jinan Korea, iconic twin rocky conglomerate peaks with honeycomb tafoni holes at top center, stone pagodas and blooming pink cherry blossom trees around, grey natural flagstone road winding in vertical S-curves from top-left to bottom-right, fallen pink petals, sunlit painterly 3:2 map, no UI, no text` |
| 2 | `yongdam.webp` | 용담호 & 메타세쿼이아길 | **중앙 호수 외곽 회선**: 좌상 `(0,1)` → 우상 `(11,1)` → 우하 `(11,7)` → `(4,7)` → `(4,3)` → `(1,3)` → `(1,8)` → 우하 `(14,8)`. 정중앙 `(6~8, 4~5)` 깊은 청록 **용담호 & 댐 수문**, 상단·측면 메타세쿼이아 가로수, 고지대 `(6,2)(8,2)(3,5)(10,4)`. | `top-down 2.5D tower defense map of Yongdam Lake and Bugwi Metasequoia Road in Jinan Korea, deep turquoise reservoir lake with concrete dam spillway at center, tall autumn-green metasequoia avenue casting striped shadows across winding grey lakeside asphalt road with guardrails, dark blue-black ginseng shade rows on hillside, 3:2 painterly game map, no UI, no text` |
| 3 | `unilam.webp` | 운일암반일암 & 구봉산 | **계곡 3회 횡단 S자**: 좌상 `(0,2)` → 우상 `(12,2)` → `(12,5)` → 좌중 `(2,5)` → `(2,8)` → 우하 `(14,8)`. 중앙 세로 `col 7` 전체 **주자천 에메랄드 계곡**, `row 2, 5, 8`에 **흰색 현수교(구름다리) 3개**, 고지대 `(5,3)(9,3)(5,6)(9,6)`. | `top-down 2.5D tower defense map of Unilam Banilam Valley in Jinan Korea, vertical emerald-jade mountain river running top-to-bottom down the exact center filled with huge pale grey granite boulders and whitewater foam, three white steel suspension bridges crossing the river horizontally at rows 2, 5 and 8, mountain gravel path in wide horizontal S-curves, forested granite cliffs, 3:2, no UI, no text` |
| 4 | `gubong.webp` | 구봉산 능선길 | **험준한 능선 4회 꺾임**: 좌하 `(0,8)` → `(2,8)` → `(2,2)` → `(5,2)` → `(5,6)` → `(9,6)` → `(9,1)` → `(12,1)` → `(12,7)` → 우하 `(14,7)`. 상단 중앙 `(6,0)` 붉은 구봉산 전망대·출렁다리, 중앙 고지대 `(3~4,4)(7,3~4)(10~11,4)`. | `top-down 2.5D tower defense map of Gubongsan Mountain Ridge in Jinan Korea, dramatic rocky granite nine-peak mountain slopes with drifting white sea of clouds, warm wooden stair-deck mountain trail winding up and down across rocky ridges, iconic red-railing summit observatory and red suspension bridge at top center, alpine pines, 3:2 painterly game map, no UI, no text` |
| 5 | `cheonhwangsa.webp` | 천황사 숲길 | **산사 중앙 회랑**: 좌중 `(0,4)` → `(3,4)` → `(3,1)` → `(11,1)` → `(11,4)` → `(6,4)` → `(6,8)` → 우하 `(14,8)`. 상단 중앙 `(7,2)` **천년 황금 은행나무**, 깊은 전나무 숲, 고지대 `(4,2)(9,2)(4,6)(9,6)`. | `top-down 2.5D tower defense map of Cheonhwangsa Temple Forest in Jinan Korea, ancient dense dark-green fir forest surrounding a warm golden-ochre packed earth temple path bordered by traditional Korean grey-tiled stone walls, one massive radiant golden-yellow ginkgo tree shedding yellow leaves at upper center, traditional tiled temple hall at bottom-right exit, 3:2, no UI, no text` |
| 6 | `jucheon.webp` | 주천생태공원 | **연못 우회 습지 데크**: 좌상 `(0,1)` → `(4,1)` → `(4,8)` → `(8,8)` → `(8,2)` → `(12,2)` → `(12,6)` → 우중 `(14,6)`. 좌측 중앙 `(1~2, 4~5)` **생태연못(연꽃·갈대·단풍 반사)**, 고지대 `(6,4~5)(10,4~5)`. | `top-down 2.5D tower defense map of Jucheon Ecological Park in Jinan Korea, misty mirror-like wetland lotus pond on center-left reflecting crimson autumn metasequoia trees and silvery golden reed beds, raised warm brown cedar wooden boardwalk path winding vertically in clean S-bends, soft morning water mist, serene autumn colors, 3:2 painterly map, no UI, no text` |
| 7 | `scissors.webp` | 가위박물관 일대 | **날카로운 가위 꺾임 경로**: 좌상 `(0,2)` → `(6,2)` → `(6,4)` → `(2,4)` → `(2,8)` → `(9,8)` → `(9,5)` → `(13,5)` → `(13,2)` → 우상 `(14,2)`. 상단 `(8,1)` **거대 가위 조형물(지구본+화강암 기단)**, 고지대 `(4,6)(7,6)(11,3)(11,7)`. | `top-down 2.5D tower defense map of Jinan Scissors Museum Park in Korea, neat interlocking sandstone and granite brick courtyard plaza path with subtle antique gold trim winding sharply in geometric angles, landscaped museum garden with cherry trees, circular granite monument plaza at upper center featuring a giant sleek silver-navy scissors sculpture topped with a blue globe, 3:2, no UI, no text` |
| 8 | `demisaem.webp` | 데미샘 고원길 | **발원지 계곡 1회 횡단**: 좌하 `(0,7)` → `(3,7)` → `(3,2)` → `(8,2)` → `(8,7)` → `(11,7)` → `(11,3)` → 우상 `(14,3)`. 세로 `col 5` 전체 **섬진강 발원지 데미샘 계곡 & 상단 폭포**, `row 2`에 목교 1개, 고지대 `(1,4)(6,4)(9,5)(13,5)`. | `top-down 2.5D tower defense map of Demisaem Spring Highland in Jinan Korea, crystal-clear emerald mountain spring creek running vertically down left-center with a foaming white cascading waterfall near the top, rustic mossy wooden footbridge crossing at upper row 2, damp mossy slate stone forest trail winding through lush green highland pines and mossy boulders, cool mist, 3:2, no UI, no text` |
| 9 | `moraejae.webp` | 모래재 고갯길 | **단풍 굽이 고갯길**: 좌상 `(0,1)` → `(2,1)` → `(2,5)` → `(7,5)` → `(7,1)` → `(12,1)` → `(12,8)` → 우하 `(14,8)`. 좌하 `(0,7)` 전통 팔각정, 고지대 `(4,3)(9,3)(5,7)(10,6)`. | `top-down 2.5D tower defense map of Moraejae Autumn Mountain Pass in Jinan Korea, winding dark asphalt mountain pass road with white guardrails and yellow dashes carpeted with fallen red and amber maple leaves, vibrant crimson autumn maple and metasequoia forest casting diagonal shadows across the road, traditional Korean wooden octagonal pavilion on lower-left overlook, 3:2, no UI, no text` |
| 10 | `crossroads.webp` | 진안읍 중앙 로터리 | **이중경로 원형 회전교차로**: 정중앙 `(7, 4.5)` 반지름 `2.25`칸 **원형 로터리(반시계 회전)** + 중앙 교통섬 안 고지대 4칸 `(6,4)(8,4)(6,5)(8,5)` + 중앙 분수 기념탑 `(7, 4.5)`. **Path A**: 서 `(0,2)→(2,2)→(2,4.5)` 진입 → 반시계 270° → 북 `(7,1)→(11,1)→(11,2)→(14,2)` 기지 A. **Path B**: 남 `(7,9.5)` 진입 → 반시계 450° → 동 `(11,4.5)→(11,7)→(14,7)` 기지 B. | `top-down 2.5D tower defense map of Jinan-eup Central Roundabout in Korea, crisp 2-lane dark asphalt circular rotary traffic roundabout at exact center with white dashed lanes, four crosswalks, red terracotta brick truck apron, lush green circular central park island with fountain monument, west and south entry boulevards, north and east exits leading to modern light blue-grey Korean county hall buildings on the right, 3:2, no UI, no text` |

---

## 4. 30종 타워 스프라이트 규격 & 생성 프롬프트 (`assets/towers/{towerId}.webp`)

> 일반 외형: `assets/towers/{towerId}.webp` (Lv.1~4) / 만렙·진화 외형: `assets/towers/{towerId}_max.webp` (Lv.5~6, 선택)
> 아래 프롬프트 끝에 공통 스타일(`chibi 2.5D tower defense unit sprite, Kingdom Rush and Bloons TD 6 style, clean outline, transparent background, no shadow, no text`)을 붙여서 생성하세요.

| No | `towerId` | 파일명 (일반 / 만렙) | 타워명 (계열) | 추천 영문 프롬프트 (핵심 디자인 묘사) |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `apple` | `apple.webp` / `apple_max.webp` | 진안 고랭지 사과 (A 연사) | Cute glossy crimson highland apple guardian wearing an orchard leaf cap, holding a sleek brass juice cannon (MAX: gilded golden twin-barrel apple cannon with royal gold crown) |
| 2 | `watermelon` | `watermelon.webp` / `watermelon_max.webp` | 진안 고원 수박 (B 광역) | Plump dark-striped green watermelon artillery guardian wearing a juicy red visor, carrying a heavy flared splash mortar tube (MAX: armored iron-gold frost-melon mortar with glowing water orb) |
| 3 | `pig` | `pig.webp` / `pig_max.webp` | 흑돼지 '깜도야' (C 관통) | Heroic cute Korean black pig knight wearing steel shoulder pauldrons and headband, wielding a gleaming battle spear (MAX: golden war-helmeted black pig paladin with crimson cape and gilded halberd) |
| 4 | `chili` | `chili.webp` / `chili_max.webp` | 진안 청정 고추 (C 저격) | Sleek fiery-red chili pepper sniper archer wearing a green leaf hood and scarf, drawing a wooden recurve bow (MAX: blazing flame-crested chili master archer with golden fire bow) |
| 5 | `farm` | `farm.webp` / `farm_max.webp` | 진안 표고·인삼 농장 (E 경제) | Isometric miniature Korean ginseng and shiitake mushroom farm plot with dark shade-cloth roof and lush red ginseng berries (MAX: golden harvest estate pavilion overflowing with glowing gold coins) |
| 6 | `support` | `support.webp` / `support_max.webp` | 진안 풍물단 부스 (E 버프) | Festive Korean traditional Pungmul drum booth with crimson-and-Taegeuk big drum, swirling white sangmo hat ribbon and colorful flags (MAX: gilded festival stage with twin golden gongs and glowing musical aura) |
| 7 | `redginseng` | `redginseng.webp` / `redginseng_max.webp` | 진안 홍삼 도사 (C 광역관통) | Wise 6-year Korean red ginseng root sage with gnarled amber root body, crimson Taoist hat, holding a glowing golden saponin orb (MAX: ascended golden ginseng grandmaster with orbiting golden spirit beads and radiant halo) |
| 8 | `strawberry` | `strawberry.webp` / `strawberry_max.webp` | 진안 딸기 (A 속사) | Cute ruby-red strawberry gunner with golden seed dimples and leafy collar, firing a rapid twin berry-seed blaster (MAX: royal crowned strawberry gatling turret with pink crystal barrels) |
| 9 | `balloonflower` | `balloonflower.webp` / `balloonflower_max.webp` | 진안 도라지 (A 연사) | Mystical 5-petal violet Korean bellflower (doraji) fairy sprite atop a pale root base, channeling glowing lavender starlight magic (MAX: radiant crowned violet bellflower archmage with floating star crystals) |
| 10 | `omija` | `omija.webp` / `omija_max.webp` | 진안 오미자 (A 연사) | Lush cluster of glossy ruby-red five-flavor omija berries mounted on a curved vine-arch alchemist blaster (MAX: ornate bronze-gold five-element omija orb turret surrounded by 5 colorful floating elixir droplets) |
| 11 | `tomato` | `tomato.webp` / `tomato_max.webp` | 진안 토마토 (A 연사) | Plump shiny scarlet highland tomato trooper wearing a star-shaped green calyx beret and twin tomato-sauce blasters (MAX: gilded steel-armored scarlet artillery tomato with glowing golden crown) |
| 12 | `celadon` | `celadon.webp` / `celadon_max.webp` | 도통리 청자 (A 정밀) | Elegant Goryeo jade-green inlaid celadon vase (maebyeong) guardian spirit with white cloud-crane motifs firing jade energy blades (MAX: imperial gold-rimmed luminous celadon sentinel with floating jade rings) |
| 13 | `persimmon` | `persimmon.webp` / `persimmon_max.webp` | 진안 씨 없는 곶감 (B 광역둔화) | Plump sun-dried amber Korean persimmon (gotgam) dusted with soft white frost powder, launching sticky sweet amber bombs from a wooden frame (MAX: golden lantern-framed royal gotgam mortar) |
| 14 | `melon` | `melon.webp` / `melon_max.webp` | 진안 멜론 (B 광역둔화) | Round sage-green netted muskmelon guardian with crisp crisscrossed cream rind texture and brass sweet-mist cannon (MAX: gilded royal emerald-gold melon siege cannon with glowing mist core) |
| 15 | `unilam` | `unilam.webp` / `unilam_max.webp` | 운일암반일암 (B 광역) | Dual Sun-and-Moon granite canyon monolith shrine — left half sunlit golden stone, right half moonlit indigo stone with crystal water core (MAX: celestial eclipse shrine with orbiting golden sun and silver moon) |
| 16 | `windcave` | `windcave.webp` / `windcave_max.webp` | 풍혈냉천 (B 빙결둔화) | Crystalline blue-ice rocky cave archway exhaling swirling cyan frost wind and glowing snowflake core (MAX: royal glacial citadel spire with rotating frost rune halo and glowing icicle pylons) |
| 17 | `perilla` | `perilla.webp` / `perilla_max.webp` | 진안 깻잎 (B 광역) | Layered serrated emerald Korean perilla leaf wind-dancer spinning aromatic razor leaf blades (MAX: golden-veined emerald storm-lotus guardian surrounded by swirling wind blades) |
| 18 | `deodeok` | `deodeok.webp` / `deodeok_max.webp` | 진안 더덕 (C 방관) | Rugged pale-ochre Korean deodeok root lancer with horizontal root ridges, sprouting green vine leaves, wielding a spiral piercing drill lance (MAX: golden-banded heavy drill-lance root champion) |
| 19 | `hanwoo` | `hanwoo.webp` / `hanwoo_max.webp` | 진안 홍삼한우 (C 중화력) | Noble reddish-brown Korean Hanwoo bull warrior with curved ivory horns, golden nose-ring, and iron battle hammer (MAX: blazing golden-horned red-ginseng armored war-bull champion with crimson banner) |
| 20 | `geumcheok` | `geumcheok.webp` / `geumcheok_max.webp` | 마이산 금척 (C 레이저관통) | Sacred floating golden Korean measuring ruler obelisk (Geumcheok) etched with glowing ruler ticks and red crest jewel (MAX: radiant imperial golden sun-ruler monolith projecting golden laser prisms) |
| 21 | `gubong` | `gubong.webp` / `gubong_max.webp` | 구봉산 아홉 봉우리 (D 대공) | Miniature jagged grey granite mountain peaks citadel topped with a bright red observatory watchtower and cloud wisps (MAX: lightning-crowned golden-red mountain fortress watchtower) |
| 22 | `seongsu` | `seongsu.webp` / `seongsu_max.webp` | 성수산 수호 (D 은신감지) | Ancient emerald Korean pine guardian spirit tree with a luminous cyan all-seeing spirit eye gem in its boughs (MAX: sacred royal pine shrine glowing with golden-cyan true-sight lanterns) |
| 23 | `cherryroad` | `cherryroad.webp` / `cherryroad_max.webp` | 마이산 벚꽃길 (D 대공) | Graceful blooming pink cherry blossom bonsai guardian spirit surrounded by spinning sakura petal shurikens (MAX: luminous royal sakura storm tree with stone lantern and glowing pink petals) |
| 24 | `flower` | `flower.webp` / `flower_max.webp` | 진안 화훼 (D 방어파쇄) | Vibrant highland flower bouquet turret with crimson rose, golden marigold, and lavender hydrangea in a woven basket (MAX: gilded conservatory crystal flower crown bursting with glowing golden pollen) |
| 25 | `cheongsilbae` | `cheongsilbae.webp` / `cheongsilbae_max.webp` | 은수사 청실배 (D 대공) | Historic emerald-chartreuse Korean pear guardian with slender pear silhouette and antique temple ribbon charm (MAX: sacred jade-gold temple pear oracle with floating golden temple bells) |
| 26 | `haneulma` | `haneulma.webp` / `haneulma_max.webp` | 진안 하늘마 (D 대공) | Cute heart-shaped lavender-purple aerial yam (haneulma) spirit floating gracefully atop fluffy white clouds (MAX: starlight-crowned celestial sky-yam guardian with orbiting purple moons) |
| 27 | `reishi` | `reishi.webp` / `reishi_max.webp` | 진안 영지버섯 (E 서포트) | Glossy lacquered mahogany-red reishi mushroom spirit with glowing golden-ivory outer growth rim emitting amber healing spores (MAX: triple-tiered imperial golden reishi shrine radiating immortality elixir aura) |
| 28 | `spa` | `spa.webp` / `spa_max.webp` | 진안홍삼스파 (E 은신해제/방깎) | Steaming Korean cypress-wood outdoor hot spring tub filled with glowing amber red-ginseng water and rising steam curls (MAX: tiled hanok golden thermal spa pavilion with glowing cyan decamo lantern) |
| 29 | `doltab` | `doltab.webp` / `doltab_max.webp` | 마이산 돌탑 (E 정지결계) | Iconic conical Maisan stacked natural-stone pagoda surrounded by orbiting turquoise-gold time-freeze runes (MAX: levitating golden-capped mystic stone pagoda radiating shockwave rings) |
| 30 | `yongdam` | `yongdam.webp` / `yongdam_max.webp` | 용담호 용 (E 용 소환) | Majestic coiled azure Korean water dragon holding a glowing golden dragon pearl amidst swirling cobalt water waves (MAX: twin ascended golden-horned azure lake dragons spiraling around a blazing pearl) |

---

## 5. 11종 침입자 & 보스 스프라이트 규격 (`assets/enemies/{enemyId}.webp`)

| No | `enemyId` (파일명) | 이름 | 핵심 속성 | 추천 영문 프롬프트 (오른쪽 방향 3/4 측면, 투명 배경) |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `caterpillar.webp` | 사과밭 애벌레 | 일반 | Cute plump lime-green orchard caterpillar marching right with tiny feet and antennae |
| 2 | `hopper.webp` | 고원 메뚜기 | 고속 | Agile bright-green highland grasshopper leaping right with folded spring legs and translucent wings |
| 3 | `boar.webp` | 강철 멧돼지 | 장갑 30% | Fierce wild boar charging right wearing a riveted steel battle helmet and iron shoulder armor plates |
| 4 | `magpie.webp` | 비행 곶감 까치 | 비행 | Mischievous Korean black-and-white magpie flying right with outstretched flapping wings and yellow beak |
| 5 | `mistSlime.webp` | 은신 물안개 슬라임 | 은신 · 분열 | Translucent ghostly cyan water-mist slime gliding right wrapped in swirling dark indigo shadow wisps |
| 6 | `miniMist.webp` | 꼬마 안개 슬라임 | 은신 (분열체) | Tiny cute translucent glowing sky-blue mist slime droplet bouncing right |
| 7 | `ironBeetle.webp` | 무쇠 장수풍뎅이 | 납 면역 · 장갑 | Heavy armored rhinoceros beetle made of bolted dark forged steel plates with metallic rivets and large steel horn |
| 8 | `breaker.webp` | 마이산 바위 분열체 | 장갑 · 분열 | Craggy walking granite rock golem marching right with glowing orange lava fracture cracks across its stone body |
| 9 | `miniBreaker.webp` | 꼬마 돌멩이 | 분열체 | Small mischievous animated pebble golem running right with glowing yellow eyes |
| 10 | `boss.webp` / `bossEasy.webp` | 태풍 구름장군 / 마이산 먹구름 대장 | 중간/Easy 보스 | Colossal armored storm-cloud warlord titan marching right with curved horns, iron pauldrons, golden crown and lightning aura |
| 11 | `bossMolten.webp` / `bossFallen.webp` | 홍삼 화염 용왕 / 타락한 진안고원 대마왕 | Molten/Fallen 최종보스 | Molten: Giant volcanic magma dragon-king boss with flaming crown and obsidian horns / Fallen: Colossal dark void demon-king boss with glowing cyan crystal crown and obsidian armor |
