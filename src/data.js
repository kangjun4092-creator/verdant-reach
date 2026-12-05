// data.js — 모든 수치·이름 표(로직 없음). 숫자를 고치고 싶으면 이 파일만 본다. (SPEC 4장)
// ✏️ 수정 포인트: 아래 상수 전부. 밸런스(보상·능력치 계수)는 SPEC 11장대로 미검증.

// ---- 화면 (SPEC 13장 9항, ROADMAP 6단계: 웹 전용 가로 16:9) ----
// 가정: 논리 해상도 960x540(16:9). 캔버스 버퍼는 논리 × 정수 배율(기본 2 = 1920x1080, 창·dpr이 크면 ceil(스케일×dpr), 상한 VIEW.maxBuf). 화면에는 CSS로 비율 유지 스케일 + 남는 곳은 어두운 여백.
// 가정: 스프라이트 논리 표시 크기(Rine 64·몬스터 48·보스 128)는 그대로라, 그림 크기에 묶인 거리(사거리·넉백·카이팅·보스 정지 거리·몬스터 접근 거리)는 그대로 두고 화면에 묶인 영역(필드·활동 반경·스폰·HUD·소품 범위)만 새 좌표로 다시 잡았다.
export const W = 960, H = 540;                       // ✏️ 수정 포인트: 논리 화면 크기(모든 좌표의 기준)
export const VIEW = { minBuf: 2, maxBuf: 4 };        // ✏️ 수정 포인트: 캔버스 버퍼 배율 하한(1920x1080)·상한(성능). render.js fitView
// ---- 월드 줌 아웃(사용자 요청 12/04: "해상도를 올려 화면을 크게, 맵을 넓혀 캐릭터를 작게, 탑다운 유지") ----
// SPR = 그림 배율. 캐릭터·몬스터·보스·펫·소품·바닥 타일·이펙트·HP바·넉백·피해 숫자 위치처럼 "그림에 붙은" 크기에만 곱한다(1 = 예전 크기).
// 가정: 필드·활동 반경·스폰·사거리·이동 속도·스킬 반경(화면·전투에 붙은 값)은 그대로 둔다 → 그림이 0.625배가 되어 같은 화면에 월드가 가로·세로 1.6배 넓게 보이고, 전투 시간(밸런스)은 그대로.
//   논리 좌표(960x540)는 단위일 뿐이라 바꾸지 않는다: 캔버스 버퍼는 이미 창 크기 × dpr에 맞춰 1920x1080~3840x2160(VIEW.maxBuf)으로 그린다.
// 가정: 0.5(요청 55~65%보다 조금 작음)를 고른 이유 = 도트 에셋(design/export/pixel, 32px 셀)이 논리 1px = 원본 1px이 되어 1080p(버퍼 2배)·1440p(3배)·4K(4배)에서 정수배로 선명하다.
// ✏️ 수정 포인트: SPR(그림에 붙은 오프셋·이펙트·HP바 등 전부) + 아래 SIZE(도트 셀 × PIXEL).
export const SPR = 0.5;
export const PIXEL = 1;                              // ✏️ 도트 원본 1px당 논리 px(정수 권장: 1 = 1080p에서 2배, 2 = 4배). SIZE·SIZE_PET이 쓴다
const s = (v) => v * SPR;
// HUD가 덮는 영역 [x0, x1, y0, y1] 논리 px. index.html CSS(#top·#boss·#side·#buffs·#tabs·#skills·#kills·#autoboss·#challenge)와 같은 값.
// 한계: CSS와 값이 두 군데라 HUD를 옮기면 둘 다 고쳐야 한다(?test는 이 값끼리의 겹침만 검사). boss = 보스전에만 보이는 게이지(상단 바 가운데 안), buffs = 버프 아이콘(우측 상단 아래).
// ✏️ 수정 포인트: HUD 배치. 순서(top, boss가 앞)는 mapgen·tests가 기대한다.
export const HUD_RECTS = { top: [0, 960, 0, 48], boss: [330, 630, 4, 44], icons: [8, 64, 56, 104], buffs: [856, 952, 52, 84], tabs: [896, 952, 96, 368], skills: [318, 638, 464, 532], bossctl: [8, 268, 454, 532] };
// 탭 패널(장비·스킬·펫·소환·아바타·미션·스테이지 공용 #sheet): 우측 패널 428x410(폭 45%, 왼쪽 끝 424 = 아래쪽 스폰 ① 몬스터 그림 오른쪽 끝). 스킬 바(y 464)·탭 메뉴(x 896)·버프(x 856)·상단 바(y 48)와 겹치지 않는 최대 크기.
// 가정(12/04): 요청 '약 520x640 논리'는 논리 화면이 960x540이라 들어가지 않는다 → HUD 비겹침 안에서 최대(416x400 → 428x410, 1080p 화면 856x820px)로 키우고, 장비·스킬 격자를 6열로 늘려 한 화면 칸 수를 늘렸다.
// 한계: 더 키우려면 스킬 바·보스 조작 HUD를 패널이 열릴 때 숨기거나 옮겨야 한다. 열리면 필드 오른쪽(x 424~852)을 덮는다(전투는 계속, 활동 반경 왼쪽 40%는 보인다).
export const PANEL = { x0: 424, x1: 852, y0: 52, y1: 462 };   // ✏️ 수정 포인트: ui.js가 #sheet 위치로 적용
// 12/05 QA(패널이 전투를 가림): 패널이 열려 있는 동안 Rine 활동 반경 오른쪽 끝 = x1(패널 왼쪽 424 - 몸 반폭·여유 30), slide = 반경이 줄고 늘어나는 속도(px/s, 순간 이동 대신 밀려남).
//   스폰은 오른쪽(right·tr·br) 방향을 쓰지 않고 x를 spawnX 이하로, 보스는 bossX에서 등장하고 x가 패널 왼쪽(PANEL.x0 - 반폭) 안에 머문다. ✏️ 수정 포인트
export const PANEL_ZONE = { x1: 394, slide: 360, spawnX: 400, bossX: 250 };
// 필드(개체가 놓이는 영역): 상단 바 아래 화면 전체
export const FIELD = { x0: 24, x1: 936, y0: 56, y1: 528 };
// ✏️ 수정 포인트: 필드 활용 배치(논리 px).
// 가정: 활동 반경 x 14~86%(가로로 넓힘), y 230~444(아래 끝 + 발 6px이 하단 HUD(y 454) 위, 위 끝 - 그림 56px이 상단 바 아래). 왼쪽 아이콘 열(x 64)·오른쪽 탭 메뉴(x 896)와 몸통 폭 30px이 겹치지 않는다.
// 가정(F2): 세로 214px은 그대로 둔다. 200까지 넓혀 봤지만 단검 y/x 이동 비율은 0.46 → 0.54로 조금만 늘고 소품 자리(빈터)가 줄어 작은 소품이 15% 줄었다.
//   단검이 가로로만 움직이던 주원인은 영역 높이가 아니라 "적이 위에서만 옴 + 스텝이 베기마다 좌우 반전"이었다(스폰 방향·arcStep으로 해결).
export const HERO_ZONE = { x0: 134, x1: 826, y0: 230, y1: 444 };                          // Rine 활동 반경: 필드 중앙~하단
export const BODY_W = 30;                                                                // Rine 몸통 폭(HUD 겹침 검사용, 셀 64px 중 그림 부분)
// ---- 몬스터 스폰 방향(F2): 상·하·좌·우 + 네 모서리 ----
// dirs[방향] = 발 위치 사각형 목록 [x0, x1, y0, y1](논리 px, 몬스터 그림 48px 기준). 방향을 가중치로 고른 뒤 사각형 하나 → 그 안의 한 점.
// 가정: 모든 사각형의 네 모서리에서 그림(spriteRect)이 HUD_RECTS와 겹치지 않는다(tests.js가 검사). 아래쪽은 탭 패널(PANEL)이 열려도 가려지지 않는 곳만:
//   bottom ① 보스 조작 버튼(x 268) 오른쪽 ~ 탭 패널(x 432) 왼쪽, 스킬 바 위쪽 경계(464) 바로 위 y 462 / ② 스킬 바 오른쪽(x 672+24) ~ 필드 오른쪽, 필드 아래 끝 y 520.
//   right는 탭 패널 오른쪽(848)·탭 메뉴 왼쪽(896) 사이 x 872라 패널이 열려도 보인다. 모서리(tl·tr·bl·br)는 대각선으로 들어온다.
// blockDirs[블록] = 방향 가중치 [top, bottom, left, right, tl, tr, bl, br](합 100). 초반은 위 위주, 중반부터 아래·좌우가 늘고, 날개 몬스터 블록(4·10)은 모서리 위주.
// 가정: 초반 위 비중을 50%로 두면 장비가 좋을 때(적이 위쪽 가장자리에서 바로 죽음) 단검이 활동 반경 위 벽(y 230)에 붙어 가로로만 쫓아다녀서(브라우저 y/x 0.17) 35%로 낮췄다.
// lean = 스테이지마다 좌(left·tl·bl)/우(right·tr·br) 비중을 ±lean만큼 기울인다(블록 안 1번째 스테이지 = 왼쪽, 10번째 = 오른쪽).
// repeatMul = 직전 스폰 방향 가중치 배율(같은 방향에 연달아 몰리지 않게). minGap = 다른 몬스터와 최소 간격, heroGap = Rine와 최소 거리, tries = 간격을 맞추는 재시도 수(다 실패하면 가장 먼 후보).
// spd = 방향별 이동 속도 배율(BLOCK_COMP spd에 곱함). 가정: Rine 중앙까지 거리가 위쪽 ≈300px, 좌우·모서리 ≈380~440px, 아래 ① ≈190px라
//   먼 곳 ×1.1, 가까운 아래·왼아래 ×0.9로 접근 시간을 비슷하게 맞췄다(sim --kill 분당 처치 전후 차이 대부분 ±5% 안). 보스는 bossX·bossY(상단 중앙) 그대로.
// ✏️ 수정 포인트: dirs 사각형, blockDirs 가중치, lean, repeatMul, minGap, heroGap, spd. 바꾸면 node src/tests.js(HUD 비겹침) + node scripts/sim-balance.mjs 3 --kill(처치 속도) 확인.
export const SPAWN_DIRS = ['top', 'bottom', 'left', 'right', 'tl', 'tr', 'bl', 'br'];
export const SPAWN = {
  x0: 100, x1: 828,                                                                      // 위쪽 가장자리 x 범위(왼쪽 아이콘 열 64 + 반폭 24 + 여유 ~ 버프 아이콘 856 - 반폭 - 여유)
  y0: 104,                                                                               // 위쪽 y(그림 48px이 상단 바 아래)
  dirs: {
    top:    [[100, 828, 104, 104]],
    bottom: [[292, 408, 462, 462], [696, 860, 520, 520]],
    left:   [[100, 100, 160, 400]],
    right:  [[872, 872, 160, 400]],
    tl:     [[100, 150, 104, 130]],
    tr:     [[800, 872, 132, 150]],
    bl:     [[100, 150, 430, 454]],
    br:     [[870, 900, 480, 520]],
  },
  blockDirs: [
    [35, 20, 13, 13, 6, 6, 3.5, 3.5],   // 1 솜갓버섯: 입문, 위 위주(가장 큰 비중)
    [30, 22, 14, 14, 6, 6, 4, 4],       // 2
    [26, 24, 15, 15, 5, 5, 5, 5],       // 3
    [10, 10, 5, 5, 20, 20, 15, 15],     // 4 잿날개(날개): 모서리 위주
    [22, 28, 15, 15, 5, 5, 5, 5],       // 5
    [20, 28, 16, 16, 5, 5, 5, 5],       // 6
    [18, 26, 18, 18, 5, 5, 5, 5],       // 7
    [18, 26, 14, 14, 7, 7, 7, 7],       // 8
    [15, 28, 14, 14, 7.25, 7.25, 7.25, 7.25], // 9
    [10, 10, 5, 5, 20, 20, 15, 15],     // 10 땅거미나방(날개): 모서리 위주
  ],
  lean: 0.3, repeatMul: 0.3, minGap: 56, heroGap: 140, tries: 6,
  spd: { top: 1, bottom: 0.9, left: 1.1, right: 1.1, tl: 1.1, tr: 1.1, bl: 0.9, br: 1.1 },
  bossX: 480, bossY: 184,                                                                // 보스 등장 위치(상단 중앙, 그림 128px이 상단 바 아래)
};
// 피해 숫자·팝업 글자(render.js): size px, rise 초당 떠오름 px. 가정: 16 × SPR(8)은 1280x720에서 약 11px라 읽기 어려워 하한 11(720p 약 15px, 1080p 22px).
export const DMG_TEXT = { size: 11, rise: s(30) };   // ✏️ 수정 포인트
export const TEXT_SAFE = { x0: 140, x1: 820, y0: 100, y1: 448 };                         // 피해 숫자·팝업 중심이 놓일 수 있는 영역(HUD 밖)
export const ANIM_FPS = 8;                           // ✏️ 수정 포인트: manifest에 fps가 없는 시트(몬스터·펫 등)의 기본 프레임 속도
// Rine 시트(SPEC 8-1): 상태 → manifest id. 시트는 128px 셀, 발 기준선 y=116(셀 높이 대비 비율로 위치를 맞춘다)
export const RINA_ANIM = { idle: 'rina_idle_anim', walk: 'rina_walk', bow: 'rina_atk_bow', dagger: 'rina_atk_dagger', hurt: 'rina_hurt', cast: 'rina_cast_bow' };   // 활 모드 시트(단검 시트가 없을 때의 폴백도 겸함)
export const RINA_ANIM_DAGGER = { idle: 'rina_dagger_idle', walk: 'rina_dagger_walk', dagger: 'rina_dagger_atk', hurt: 'rina_dagger_hurt', cast: 'rina_cast_dagger' };   // ✏️ 수정 포인트: 단검 모드 시트(활·화살통 없음)
// ---- Rine 이동 (SPEC 5장 2항 확장). 가정: 사용자가 원하는 모습을 정하지 않아 합리적 기본값을 쓴다(미검증, 체감은 사용자 피드백). ----
// ✏️ 수정 포인트: 활 카이팅 거리, 단검 돌진·스텝·후퇴. 한계: 몬스터 속도 MON.speed(60)보다 Rine(80)가 빨라야 물러날 수 있다.
// 12/05 카이팅 개선(사용자 피드백: 활인데 항상 근접전): 반응 거리 90 → 125(사거리 180 안에서 125~155 띠를 유지), 후퇴 속도 = 걷기 × KITE_SPEED, 후퇴 중에도 쏜다(공격 동작 중 이동 허용, combat.js moveHero).
//   시뮬(node scripts/sim-balance.mjs 3 --kite) 전후는 docs 보고 참고. 한계: 세 방향에서 포위되면 벽을 따라 도는 시간이 생긴다.
export const KITE_DIST = 125, KITE_DIST_BOSS = 150, KITE_HYST = 30;   // ✏️ 활: 몬스터가 이 거리 안이면 후퇴, 보스는 더 멀리. 후퇴는 이 거리+KITE_HYST까지 이어간다(떨림 방지)
export const KITE_AVG = 1;                                           // ✏️ 활 카이팅 방향 점수에서 "모든 적까지 평균 거리" 가중치(0이면 가장 가까운 적만 봄). sim(Lv40, 6회, 120초) 60px 안 노출 S17 11.4→8%·S22 12.2→8%, 패널 열림 S17 56→40%·S22 50→34%, 분당 처치는 ±5% 안
export const KITE_SPEED = 1.25;                                      // ✏️ 활 후퇴 속도 배율(걷기 HERO.speed × 이동 버프 × 이것). 몬스터 최고 속도보다 충분히 빨라야 거리를 벌린다
export const DASH_SPEED = 120;                                       // 단검: 사거리 밖 적에게 달려드는 속도(px/s). 기본 걷기는 HERO.speed
// 단검: 공격 사이 스텝 속도(px/s)·길이(초)·flip(베기 몇 번마다 도는 방향을 바꾸나). 타깃 주변 원호(접선)를 따라 돌아 사거리를 벗어나지 않는다(move.js arcStep).
// 가정(F2): 예전엔 베기마다 방향을 바꿔 같은 자리에서 좌우로 ±10px만 흔들렸다(타깃이 위에 있으면 접선 = 가로). 3번 같은 쪽으로 돌고 스텝을 키워 원호가 위/아래로도 크게 돈다.
export const STRAFE = { speed: 70, dur: 0.25, flip: 3 };
export const RETREAT = { hp: 0.35, sec: 0.6, cd: 3, near: 60, dodgePad: 8 };   // 단검: HP 비율이 hp 미만이고 적이 near 안이면 sec초 물러남(cd초에 한 번). dodgePad: 보스 내려찍기 예고 원 바깥 여유
// 단검 대보스 보정(12/05 QA 단검: 보스 발밑에 붙어 피격이 활의 약 2.5배 → S50 이상 승률 0~33%). dmgMul = 단검 모드 받는 피해 배수(-35%), slamPad = 내려찍기·룬 예고 원 회피 여유(활·기본 RETREAT.dodgePad 대신, 더 멀리 빠짐). 근거 sim --bigboss·docs/QA-FIX.md. ✏️ 수정 포인트
export const DAGGER_GUARD = { dmgMul: 0.65, slamPad: 28 };
// 대검(12/05 신규 무기): 느리고 묵직한 근접. speedMul = 걷기·돌진 이동 배율(단검 대비 느림), dmgMul = 받는 피해 배수(단검 0.65보다 덜 깎음 = 방어 보정은 있되 단검과 구별), slamPad = 내려찍기·룬 예고 원 회피 여유,
//   dash = 사거리 밖 적에게 달려드는 속도(단검 DASH_SPEED보다 느림), fps = 공격 시트 재생 속도(몸 시트 atk_dagger 4프레임 재사용 → 8fps = 0.5초, 타격은 시트 절반 = 0.25초 뒤), strafe = 베기 사이 원호 스텝 사용 여부(무거워서 안 함).
//   12/05 QA2 잔여 6: dmgMul 0.55 → 0.45 + 예고 원 회피 때 벽 미끄러짐(combat.js wallSlide, 구석에서 못 빠지던 것). sim --bigboss(30회, 맞춤 2·3·4타 기본) S80 승률 67/42/75% → 100/90/93%.
//   근거 sim --kill/--bigboss(docs/CHANGELOG 12/05 대검). ✏️ 수정 포인트
export const GREATSWORD = { speedMul: 0.85, dmgMul: 0.45, slamPad: 24, dash: 100, fps: 8, strafe: false };
export const WALL_MARGIN = 4;                                        // 활동 반경 가장자리에서 이 거리 안이면 "벽"으로 보고 옆으로 우회
export const WALL_ROOM = 80;                                          // 벽을 따라 미끄러질 때 모서리까지 이만큼은 남아 있어야 그쪽으로 간다(아니면 반대쪽)
export const IDLE_RETURN = 50;                                       // 적이 없을 때 활동 반경 중앙으로 천천히 돌아가는 속도(px/s)
// 도트 에셋(디자인팀 design/export/pixel): assets.js가 manifest를 읽은 뒤 이 대응표로 file·크기·프레임 수를 덮어쓴다(null이면 끔 = 예전 그림).
// fps: 몸·펫 idle/walk는 권장값(대기 6·걷기 8). 몸 공격·시전(keepDur)은 프레임 수가 5→4로 바뀌어도 예전 길이(0.25초)를 지키게 fps를 다시 계산한다(공격 타이밍·밸런스 유지, 권장 12는 쓰지 않음).
//   피격(hurt 2프레임 20fps)·몬스터·보스 공격 fps는 프레임 수가 같아 그대로(타격 프레임 ACTOR_ANIM 타이밍 유지). ✏️ 수정 포인트
export const PIXEL_ASSETS = { map: 'design/export/pixel/MANIFEST-MAP.json', fps: { idle: 6, walk: 8, keepDur: ['atk_bow', 'atk_dagger', 'cast'] } };
export const SHEET = { cell: 32, footY: 31 };        // ✏️ 수정 포인트: 시트 규격이 바뀌면 여기(도트 몸 시트 32셀, 발 = 마지막 불투명 행 30 + 1. 예전 128/116)
export const ATK_ANIM_FALLBACK_SEC = 0.2;            // ✏️ 수정 포인트: 시트가 없을 때 공격 타이밍 기준 길이(초)

// ---- 이펙트 (docs/BENCHMARK-MOTION.md 3장) ----
// count 입자 수, lifetime 수명(초), speed 초기 속도(px/s, 0.5~1배 랜덤), size [시작, 끝] 지름 px, alpha [시작, 끝], gravity px/s²(+아래 -위), blend 합성 모드, color [R,G,B]
export const MAX_PARTICLES = 300;                    // ✏️ 수정 포인트: 동시에 살아 있는 입자 상한(성능)
export const EFFECTS = {                             // ✏️ 수정 포인트: 이펙트 파라미터 전부. 크기·속도·중력은 그림 배율(SPR)을 곱한다
  hit:     { count: 1,  lifetime: 0.3, speed: s(0),   size: [s(14), s(28)], alpha: [1, 0], gravity: s(0),   blend: 'lighter', color: [255, 255, 255] }, // 타격 플래시(크기 2배)
  skill:   { count: 60, lifetime: 0.7, speed: s(130), size: [s(8), s(4)],   alpha: [1, 0], gravity: s(40),  blend: 'lighter', color: [182, 255, 59] },  // 스킬 스파크(끝/시작 0.5)
  rage:    { count: 6,  lifetime: 0.6, speed: s(30),  size: [s(10), s(3)],  alpha: [1, 0], gravity: s(-90), blend: 'lighter', color: [228, 59, 68] },   // 보스 분노(주기적으로 터뜨림)
  levelup: { count: 40, lifetime: 1.0, speed: s(100), size: [s(8), s(2)],   alpha: [1, 0], gravity: s(-50), blend: 'lighter', color: [255, 205, 75] },  // 레벨업
  item:    { count: 10, lifetime: 0.5, speed: s(70),  size: [s(6), s(2)],   alpha: [1, 0], gravity: s(100), blend: 'lighter', color: [141, 224, 122] }, // 아이템(전리품) 획득
};
// 이펙트 시트(manifest fx_*): 이벤트 → 시트 id. 스킬은 'fx_skill_' + 스킬 id. 시트가 없으면 위 EFFECTS 파티클로 폴백.
export const FX_SHEET = { heal: 'fx_heal', hit: 'fx_hit', levelup: 'fx_levelup', rage: 'fx_rage', item: 'fx_pickup', crit: 'fx_crit', die: 'fx_die', slash: 'fx_slash', explode: 'fx_explode' };   // ✏️ 수정 포인트
// 시트가 없을 때 쓸 파티클 종류(EFFECTS 키). 여기에도 없는 이벤트는 'skill' 파티클. fx_heal은 부활·스테이지 클리어에서만(stage.js healHero), 시트가 없으면 파티클 없이 생략.
export const FX_FALLBACK = { crit: 'hit', die: 'hit', slash: 'hit', explode: 'skill' };
export const FX_GROUND = ['fx_heal', 'fx_levelup', 'fx_rage', 'fx_skill_gale_rain', 'fx_skill_wildheart', 'fx_skill_star_fall'];          // 바닥형(발 위치 기준 정렬). 나머지는 중심형
export const FX_DOWN = { fx_heal: s(3) };              // ✏️ 수정 포인트: 바닥형인데 고리가 셀 아래 8~12%에 있어(기준 5%) 발에 맞추려고 내리는 px
// ✏️ 수정 포인트: 표시 크기 배율(기본 1 = 셀/2). gale_rain 반경 70(지름 140)에 맞춰 96px → 약 139px. 10A: 덩굴 그물 반경 60 → 지름 120(96×1.25), 폭풍 소용돌이 반경 70 → 140(×1.45),
// 별똥 낙하 반경 45 → 약 96(×1), 길잡이 화살 꼬리 64 → 40px(×0.62), 회전 낫 64 → 48px(×0.75), 독 표시 64 → 34px(×0.53, 머리 위), 정령 소환 64 → 64(×1)
// FX_WORLD = 스킬 반경(전투 판정)에 맞춘 범위 이펙트: 그림 배율(SPR)을 곱하지 않는다(판정 원과 그림이 같은 크기). 나머지 시트 이펙트는 ×SPR.
export const FX_WORLD = ['fx_skill_gale_rain', 'fx_skill_vine_net', 'fx_skill_storm_eye', 'fx_skill_star_fall', 'fx_skill_bramble_whirl', 'fx_skill_dew_slash'];
export const FX_SCALE = { fx_skill_gale_rain: 1.45, fx_explode: 1.5, fx_skill_vine_net: 1.25, fx_skill_storm_eye: 1.45, fx_skill_homing_arrow: 0.62, fx_skill_boomerang_scythe: 0.75, fx_skill_venom_leaf: 0.53 };
export const MAX_SHEET_FX = 24;                      // ✏️ 수정 포인트: 동시에 재생 중인 시트 이펙트 상한(성능)
export const FX_FOOT_PAD = 0.05;                     // 바닥형: 발이 셀 바닥에서 이 비율만큼 위
export const RAGE_FX_GAP = 0.3;                      // ✏️ 수정 포인트: 분노 이펙트 간격(초)

// 표시 크기(논리 px, SPEC 8-2)
// 도트 셀(design/export/pixel): 아바타 32·몬스터 32·보스 64·펫 32 → 논리 32·32·64·16(펫은 영웅 절반 = 예전 비율 0.56에 가깝게 원본 1:1 버퍼). 예전(128/72/192/54 셀) 64·48·128·36.
// 가정(12/04 야간): 보스 = 64셀 ×2(128), 소형 보스 = 64셀 ×1(64) — 둘 다 정수배라 도트가 고르고, 같은 챕터 보스 그림을 쓰는 두 보스가 크기로 구분된다(예전 대보스 64·소형 48 = ×0.75 비정수).
export const SIZE = { hero: 32 * PIXEL, monster: 32 * PIXEL, boss: 128 * PIXEL };
export const SIZE_PET = 16 * PIXEL;                         // 펫 표시 크기

// ---- 스테이지·몬스터 곡선 (SPEC 4-1) ----
export const KILLS_PER_STAGE = 20;                   // ✏️ 수정 포인트: 스테이지 보스 도전에 필요한 처치 수(매 스테이지 끝에 보스)
// 가정: 초반 HP는 속도 보정으로 SPEC 4-1(1: 500 / 10: 4,500)보다 낮다. 스테이지 1 = 200(Lv1 기본 무기로 4타 → 스테이지 1 클리어 약 55초), 10 = 650. 이 때문에 10→20 구간이 650→180,000으로 가파르다(원래 520에서 약간 완화). 되돌리려면 500/4500 + tests.js 값. 밸런스 확인은 `node scripts/sim-balance.mjs`.
// 한계: 앵커 사이 로그 보간이라 1~10 사이는 약 1.14배/스테이지. 10 이후 곡선 모양(BENCHMARK)은 그대로.
export const HP_ANCHORS = [[1, 200], [10, 650], [20, 22000], [25, 700000], [30, 1.2e6], [40, 8.7e6], [50, 1e8], [75, 3.6e9], [100, 68e9]];
export const ATK_ANCHORS = [[1, 1], [10, 9], [20, 20], [30, 50], [40, 92], [50, 131], [75, 415], [100, 2038]];
export const XP_ANCHORS = [[1, 2], [10, 5], [20, 10], [30, 10], [40, 14], [50, 14], [75, 19], [100, 41]];
export const GROWTH = { hp: 1.09, atk: 1.05, xp: 1.02 }; // 101스테이지 이후(막기용)
// 강화석 처치 보상 = ceil(스테이지 × STONE_K.k)(12/05 QA: S15~20 강화석 부족 → 1/5 = 0.2 → 0.3, 12/05 QA2: S21~23 강화석 0~70인데 골드 3만 잉여 → 0.6(골드:강화석 비 37:1 → 약 18:1). 근거 sim --progress). ✏️ 수정 포인트
export const STONE_K = { k: 0.6 };
// 골드→강화석 교환(exchange.js, 12/05 QA2 잔여 1): 가격 = 처치 1회 골드÷강화석 × priceMul(최소 minPrice), 일일 한도 = 처치 capKills회분 강화석. ✏️ 수정 포인트(sim --progress로 균형 확인)
export const EXCHANGE = { priceMul: 2, minPrice: 4, capKills: 100 };
// ---- 보물 던전(Vault, 12/05): 보스만 연속 5층. 입장권 하루 3장(자정 초기화) + 필드 드랍 소량(하루 bonusMax장, 보유 상한 cap). docs/SPEC.md 14장, 밸런스 scripts/sim-vault.mjs ----
// 층 f(1~5)의 기준 스테이지 e = max(1, 최고 스테이지 - below + f). 보스 HP = monsterHp(e) × hpMult[f], 1~4층 = 소형 보스(크기·무패턴), 5층 = 대보스(크기·변형 패턴).
// 보상(층 클리어 즉시 지급): 골드·강화석 = 필드 처치 1회(killReward(e)) × goldK/stoneK[f], 장비·재료 = rollDrops(e, kinds[f]) × rolls[f](장비 개수 × equipMul, 재료 × matMul),
//   룬 조각 = runeK[f]. 전 층 클리어 시 상자 chest(보스 드랍 2회 + 룬 조각). 근거: 하루 3번 전부 클리어해도 필드 약 25~35분 몫(sim-vault.mjs).
// 3차 QA(12/05): minStage = 최소 입장 최고 스테이지(S2·Lv2에서 입장해 1.5분에 강화석 395 = 필드 100배였음). fit = 보스 체력을 영웅 화력에 맞추는 규칙(층마다 "이 시간 비율 안에 잡히는 체력", 약하면 체력·보상 ↓ 최대 loMul, 강하면 체력 ↑ 최대 hiMul).
//   권장 공격력(UI) = 1층 보스를 sec×fit.frac[0] 안에 잡는 한 번 타격 공격력. ✏️ 수정 포인트
export const VAULT = { name: '보물 던전', floors: 5, daily: 3, cap: 5, bonusMax: 2, below: 4, minStage: 10, fit: { frac: [0.35, 0.4, 0.45, 0.5, 0.55], loMul: 0.2, hiMul: 1.6 }, sec: [60, 65, 70, 80, 90], hpMult: [5, 7, 10, 13, 16], wait: 1.2, between: 2.2, heal: 0.5,
  ticketDrop: { normal: 0.0002, elite: 0.003, mini: 0.02, boss: 0.1 },
  goldK: [25, 35, 50, 70, 100], stoneK: [20, 30, 45, 60, 90], runeK: [0, 0, 1, 1, 2], kinds: ['mini', 'mini', 'boss', 'boss', 'boss'], rolls: [1, 1, 1, 1, 2], equipMul: 0.5, matMul: 0.4,
  chest: { rolls: 2, runes: 2 }, room: { wMin: 36, wMax: 46, hMin: 14, hMax: 18, pillars: [2, 3, 3, 4, 5] } };   // room = 바닥 칸 수(16px), pillars = 층별 기본 기둥 수(+0~2)
// 사망 처리(12/05 QA: 알림 없이 쓰러지고 처치 수가 0이 되어 S15에서 5분 넘게 정체): streak = 같은 최고 스테이지에서 연속 사망 몇 번이면 자동 후퇴(설정 state.autoRetreat, 기본 켬, 자동 진행 켜짐일 때만),
//   back = 몇 스테이지 아래에서 반복 사냥, farmSec = 그곳에서 사냥한 뒤 최고 스테이지로 자동 재도전까지 초, bannerSec = 사망 배너 표시 시간,
//   killHeal = 처치 회복(sim --progress: 단검이 S20 일반 몬스터 소모전으로 사망 4~8회 → 20처치 초기화 반복): 일반·정예 처치마다 최대 HP의 이 비율 회복(보스 제외). ✏️ 수정 포인트
export const DEATH = { streak: 3, back: 1, farmSec: 150, bannerSec: 9, killHeal: 0.03 };
export const BOSS_MULT = [[40, 30], [30, 25], [20, 15], [0, 15]]; // [하한 스테이지, 배율] 위에서부터 첫 일치
// 가정: 10의 배수 스테이지 = 대보스(BOSS_MULT·SIZE.boss·BOSS 보상), 그 외 = 소형 보스(HP 일반 몬스터의 5배, 크기 = 대보스의 절반(64셀 ×1), 보상 낮춤). 공격력·패턴·분노는 동일.
export const MINI_BOSS_MULT = 5;
export const MINI_BOSS = { minAtk: 24, size: 64 * PIXEL, goldMult: 5, stoneMult: 3, xpMult: 3, gemBase: 10 };   // ✏️ 수정 포인트: 소형 보스 크기(도트 64셀 ×1 = 64, 대보스 ×2 = 128의 절반. 정수배 유지)·보상 배율·공격 하한(minAtk). 가정: 스테이지 1~9는 몬스터 공격이 1이라 소형 보스(×3 = 3)가 위협이 없었다 → 소형 보스 공격 = max(몬스터 공격 × 3, 24). 10 이후는 기존 식(9×3=27 이상)이라 영향 없음. 시뮬(Lv1 진행) 소형 보스 첫 도전 평균 HP 손실 약 6~10%.
// ---- 보스 경고·스테이지/챕터 배너 (docs/SPEC 12장 추가분, src/overlay.js가 그림) ----
// ✏️ 수정 포인트: 시간(초)·색·크기 전부. 한계: 캔버스(#over)에 그려서 글꼴은 시스템 글꼴. 가정: freeze = 보스 등장 지연(그 동안 필드엔 적이 없어 Rine가 맞지 않는다).
export const BOSS_INTRO = { dur: 1.4, shortDur: 0.8, freeze: 0.8, slideIn: 0.25, fadeOut: 0.2, blinks: 2, tint: 0.35, tintColor: '228,59,68',
  // 가정(960x540): 띠·글자를 가로 화면에 맞춰 키우고, 띠 두 줄 사이(y 24~66%)에 BOSS 글자와 보스 이름이 겹치지 않게 벌렸다.
  // 12/05 QA 7: 띠·글자가 필드 가운데(보스 그림)를 덮어 위쪽(상단 바 아래)으로 올리고 줄였다.
  bandH: 48, stripe: 24, flow: 40, bandY: [0.12, 0.40], textY: 0.235, orange: '#ffb02e', dark: '#1A1C2C', red: '#E43B44',
  bigSize: 64, smallSize: 36, bigText: '보스', smallText: '소형 보스', nameSize: 22 };
export const STAGE_BANNER = { dur: 1.2, slide: 0.25, out: 0.25, y: 60, w: 240, h: 44, size: 24 };   // y = 상단 바(48) 아래
export const BANNER_DELAY = 0.9;                     // ✏️ 수정 포인트: 보스 처치 후 배너·흰 플래시를 미루는 시간(전리품 팝업 life 0.8초 + 여유)
export const BANNER_SAFE_X = 72;                    // ✏️ 수정 포인트: 배너 왼쪽 한계(왼쪽 아이콘 열 8~64px 오른쪽)
export const CHAPTER_BANNER = { dur: 2.0, slide: 0.3, out: 0.3, y: 60, w: 420, h: 56, size: 26, flashDur: 0.5 };   // flashDur: 챕터가 바뀔 때 흰 플래시 길이
export const BLOCK_BANNER = { dur: 1.5, slide: 0.25, out: 0.3, y: 60, w: 380, h: 48, size: 22, color: '#7FE3FF' };   // ✏️ 수정 포인트: 구간 전환 배너 "구간 n · <몬스터> 서식지"(우선순위 챕터 > 구간 > 스테이지)
// 가정: 단검(사거리 36)은 stopDist(100)에서 멈춘 보스에 닿을 수 없어(활동 반경 위쪽 한계가 보스보다 아래) 단검 모드일 때만 stopDistMelee까지 다가오게 한다(기존에도 단검으로 보스를 칠 수 없던 문제 수정).
export const BOSS = { atkMult: 3, xpMult: 10, goldMult: 20, stoneMult: 10, gemBase: 50, interval: 2.5, rageHp: 0.3, rageInterval: 0.67, rageDmg: 1.3,
  enterSpeed: 60, stopDist: 100, stopDistMelee: 30, slamR: 60, slamWarn: 0.8, slamMult: 2, bulletSpeed: 200, bulletMult: 1.5 };

// 보상 (SPEC 4-1, 가정·밸런스 미검증)
// 일반 몬스터 처치 골드(E1 골드 곡선). [[스테이지, 골드], ...] 로그 보간(HP 곡선과 같은 interpAnchors), 100 이후는 GOLD_G배/스테이지.
// 가정: 목표 = 스테이지 1 약 4, 10 약 50, 50 수천, 그리고 "일반 스테이지 20마리 처치 ≈ 그 시점 무기 강화 1~3회분"(무기 골드 = ENHANCE_GOLD_K × k × L × ENHANCE_WEAPON_MULT.gold).
//   예) 1: D무기 Lv1~2 강화 25~50 ↔ 20×4=80 / 10: D Lv15 375 ↔ 1,000 / 20: B Lv15 1,500 ↔ 4,000 / 30: A Lv20 4,000 ↔ 14,000 / 50: S Lv25 18.8K ↔ 60K / 75: SS Lv30 90K ↔ 300K / 100: SSS Lv50 625K ↔ 2M (각 약 1.6~3.5회분, tests.js 검사). 장비 성장 시점은 추정(미검증).
// 이전 식 5×1.08^(s-1)은 스테이지 1~10이 5~10골드로 거의 안 늘었다(E1 보고). ✏️ 수정 포인트: 앵커 값.
export const GOLD_ANCHORS = [[1, 4], [10, 50], [20, 200], [30, 700], [50, 3000], [75, 15000], [100, 1e5]], GOLD_G = 1.08;
// 가정: 골드는 강화 비용에도 함께 쓴다. 강화 1회 골드 = ENHANCE_GOLD_K × 강화석 비용. (훈련이 범위 밖이라 골드의 유일한 쓰임새)
export const ENHANCE_GOLD_K = 10;                    // ✏️ 수정 포인트: 강화 골드 계수

// ---- 영웅 (SPEC 4-2) ----
export const HERO = { atk: 10, atkG: 1.1, hp: 200, hpG: 1.08, accBase: 50, accPerLv: 5, crit: 0.05, critDmg: 150, speed: 80, gemPerLevel: 50, reviveSec: 2 };
export const GRADE_BASE_D = 40;                      // ✏️ 수정 포인트: D급 기준 능력치(시작 무기 = D★1 Lv1 공격력). 상위 등급은 아래 GRADE_MULT 배수
export const EVA_CAP_STAGE = 100;

// ---- 장비 (SPEC 4-4) ----
export const GRADES = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
export const GRADE_MULT = [1, 4, 16, 80, 400, 2000, 10000];      // 가정: SPEC gradeBase(10/40/160/800/...)의 D 대비 배수. 기준은 GRADE_BASE_D
export const PARTS = {                                           // stat: 올려주는 능력치, coef: 부위 계수
  bow: { name: 'Sapwood Longbow', stat: 'atk', coef: 1 }, dagger: { name: 'Fang Twinblades', stat: 'atk', coef: 1 }, greatsword: { name: 'Rootsplitter Greatsword', stat: 'atk', coef: 1 },
  armor: { name: 'Barkweave Vest', stat: 'hp', coef: 10 }, boots: { name: 'Dewstep Boots', stat: 'hp', coef: 5 },
  ring: { name: 'Sprout Ring', stat: 'atk', coef: 0.5 }, necklace: { name: 'Glimmer Pendant', stat: 'atk', coef: 0.5 },
};
// 장비 외형 6단계(design/export/items6-README.md): 등급 인덱스(D=0 … SSS=6) → items6_<슬롯> 시트 칸(D C B A S SS; SSS는 SS 칸 + 코드 발광 프레임).
// 등급 프레임 색(D 회색·C 초록·B 하늘·A 청록·S 금·SS 라임 발광·SSS 라임 발광+깜빡임)은 ui.js가 --c로 넣고 index.html .gf가 그린다.
export const ITEM_CELL = [0, 1, 2, 3, 4, 5, 5];          // ✏️ 수정 포인트: 등급 → items6_* 칸
export const WEAPON_GRADE = [1, 2, 3, 4, 5, 6, 6];       // ✏️ 수정 포인트: 등급 → 무기 레이어 weapon_<bow|dagger|greatsword>_g<n>
// 옛 4단계(items_* 4칸 시트·weapon_*_t1~t4): 새 시트·레이어가 없을 때만 쓰는 폴백 매핑. 외형 단계 = ITEM_TIER[등급](+1 = t 번호).
export const ITEM_TIER = [0, 0, 1, 1, 2, 3, 3];
// 장비 칸 5개(CONTEXT D-10): 무기 1칸(활·단검 아이템 중 하나) + 갑옷·신발·반지·목걸이. 아이템 키는 그대로 부위(bow/dagger/...)로 짓는다.
export const SLOTS = ['weapon', 'armor', 'boots', 'ring', 'necklace'];
// 무기 칸 강화 비용 배수(CONTEXT D-13). 곡선(ENHANCE_K × 레벨)·최대 레벨·합성은 그대로, 무기 아이템만 곱한 뒤 올림.
// 가정: 골드도 강화석과 같은 배수(골드 = ENHANCE_GOLD_K × 강화석 비율 유지). ✏️ 수정 포인트
export const ENHANCE_WEAPON_MULT = { stones: 2.5, gold: 2.5 };
// 무기 강화 이펙트(CONTEXT D-14). 무기 아이템 강화 레벨 ≥ lv인 마지막 단계를 쓴다. ✏️ 수정 포인트: 단계 표·수치.
// sparkle = 흰 반짝임 입자(초당), glow = 등급 색 외곽 발광 shadowBlur(px, 0이면 없음), ember = 떠다니는 불꽃/잎 입자(초당), aura = 강한 오라 알파, trail = 공격 시 무기 끝 잔상.
// 20 이상은 5레벨마다 extra +1: 입자율 ×(1 + perExtra.rate×extra), glow + perExtra.glow×extra, 색 = 등급 색을 extra칸 위 등급 색으로 올림(SSS 색에서 멈춤).
// maxParts = 동시 입자 상한(품질 high), low = 품질 low면 입자·잔상 끔(발광은 유지). trailLen = 잔상 점 개수.
export const WEAPON_ENHANCE_FX = {
  // 12/05 백로그 3: 단계마다 pixelfx 층(layers, 누적)이 하나씩 붙는다. rune = 발밑 회전 룬 링(+10), pillar = 몸 둘레 번개(활)/불꽃(단검) 오라 루프(+15),
  //   storm = 잎(활)/불씨(단검) 폭풍(+20, 기존 fx_wfx_aura_*), shock = 바닥 충격파 링 + 무기 번쩍임 shockGap초마다(+25), halo = 머리 위 후광(+30). 시트 id = fx_wfx_<층>_<bow|dagger>.
  steps: [
    { lv: 5,  sparkle: 2, glow: 0,  ember: 1.5, aura: 0,  trail: false, layers: [] },
    { lv: 10, sparkle: 3, glow: 6,  ember: 2, aura: 0,    trail: false, layers: ['rune'] },
    { lv: 15, sparkle: 3, glow: 9,  ember: 4, aura: 0,    trail: false, layers: ['pillar'] },
    { lv: 20, sparkle: 4, glow: 12, ember: 6, aura: 0.35, trail: true,  layers: ['storm'] },
    { lv: 25, sparkle: 4, glow: 12, ember: 6, aura: 0.35, trail: true,  layers: ['shock'] },
    { lv: 30, sparkle: 4, glow: 12, ember: 6, aura: 0.35, trail: true,  layers: ['halo'] },
  ],
  extraFrom: 20,                                   // 이 레벨부터 5레벨마다 extra +1(색·밀도 상승)
  perExtra: { rate: 0.25, glow: 2, aura: 0.05 }, maxExtra: 6,
  shockGap: 2.4, haloDY: 14,                       // 충격파 간격(초), 후광 시트를 발 기준에서 내리는 px(시트는 키 50 배우 기준 → 우리 키 28)
  maxParts: 24, trailLen: 8, flashSec: 0.35,
  sparkleColor: [255, 255, 255], emberColors: { bow: [155, 226, 45], dagger: [255, 150, 60], greatsword: [150, 210, 255] },   // 활 = 잎(연두), 단검 = 불꽃(주황), 대검 = 강철 빛(하늘). 대검의 +10~+30 층 시트는 단검 시트를 색만 바꿔 재사용(effects.js auraLayers, 디자인 전용 시트 없음)
};                  // ✏️ 수정 포인트: 등급 → 외형 단계
// ---- 장비 세트 연출(12/05 백로그 3). 세트 = 등급 계열(SETS 인덱스). ring 부위 이상 = 발밑 룬 링(fx_set_ring_<i>), parts 이상 = 몸 둘레 도트 입자(세트 색),
// aura(5) = 지속 오라(fx_set_aura_<i>, 세트마다 모양 다름) + 처음 완성되는 순간 개방 빛기둥(fx_set_open) + 약한 흰 번쩍임·흔들림. 표시는 부위가 가장 많은 세트 1개(같으면 높은 등급).
// colors = 입자 색(세트 팔레트 밝은 색, scripts/pixelfx-export.mjs SET_PAL과 맞춤). partRate 초당, maxParts 동시 상한. ✏️ 수정 포인트
export const SET_FX = { ring: 2, parts: 4, aura: 5, partRate: 7, maxParts: 16, auraAlpha: [0.9, 0.75, 0.9, 0.85, 1, 0.8, 0.55],
  auraBack: [false, false, false, true, false, true, true], auraDY: [0, 0, 0, 0, 22, 0, -16],   // 오라를 영웅 뒤에 그릴지(불꽃·햇살 = 뒤), 발 기준 세로 보정(후광 +22, 햇살 중심 = 가슴)
  colors: ['#D8E6D0', '#7CDB8F', '#9FE8FF', '#9CF6FF', '#FFF4BC', '#E8FF9A', '#F8FFE0'], openFlash: 0.35, openShake: 2 };
// ---- 강화·레벨업 결과 연출(12/05 백로그 3): 성공 = 대장간 타격 스파크(fx_enh_spark) + 약한 흰 번쩍임(flash 알파·초) + 흔들림(shake px·초) + 도트 불티(dots개)
// 실패 = 작은 연기(fx_enh_smoke). 레벨업 = 스킬 fx_skillup(라임)·아바타 fx_levelup(금) + 스파크 + 도트 입자. ✏️ 수정 포인트
export const UPGRADE_FX = { flash: 0.3, flashSec: 0.12, shake: 2, shakeSec: 0.15, dots: 14, lvDots: 22, maxDots: 72,
  dotColors: { enh: ['#FFFFFF', '#FFF4BC', '#FFCD4B', '#D48E18'], skill: ['#FFFFFF', '#E8FF9A', '#B6FF3B', '#38B764'], avatar: ['#FFFFFF', '#FFF4BC', '#FFCD4B', '#F5B92C'] } };
// ---- 스킬 시전 단계(12/05 백로그 3): 점수 = 스킬 레벨 + gradeW × 등급 인덱스(b 0 … sss 4). 점수 ≥ tiers[0] → 2단계(작은 충격파 fx_cast_wave_s + 도트 dots[1]),
// ≥ tiers[1] → 3단계(큰 충격파 fx_cast_wave_l + 도트 dots[2]). 1단계는 기존 시트만. ✏️ 수정 포인트
export const CAST_TIER = { gradeW: 6, tiers: [12, 30], dots: [0, 10, 22] };
export const GRADE_COLOR = ['#6B7280', '#38B764', '#4FA7D8', '#2CE8F5', '#FFCD4B', '#B6FF3B', '#E8FF9A'];   // ✏️ 수정 포인트: 등급 프레임 색
export const STAR_MULT = [0, 1, 1.5, 2.25, 3.4];                // 인덱스 = 성급(1~4)
export const ENHANCE_STEP = 1.06;                                // 레벨당 능력치 ×1.06
export const ENHANCE_K = [1, 2, 4, 8, 30, 120, 500];             // 강화석 비용 = k × 현재 레벨
export const MAX_ITEM_LV = [20, 40, 60, 80, 100, 120, 150];
export const MERGE_COUNT = 4;
// ---- 강화·합성 성공 확률(12/05 백로그 1, docs/ENHANCE.md) ----
// 단계가 오를수록 성공 확률이 내려간다. 실패하면 레벨·장비는 그대로(파괴·하락 없음)이고 재료만 failCost 비율(올림)만큼 소모. 보호·보정(천장) 장치 없음.
// item = 장비 강화(무기 +단계 포함) [[이 레벨 미만이면, 확률], ...] 현재 레벨 L 기준(L → L+1). skill = 스킬 레벨업(현재 레벨 기준, 카드).
// merge = 합성: 같은 등급 안 성급 합성(★1~3 → +1)은 항상 성공, 등급이 오르는 합성(★4 → 다음 등급 ★1)은 원래 등급 인덱스별 확률(D→C … SS→SSS). 실패 시 4개 중 failCost만큼(2개) 소모.
// 가정: 1~9 레벨·D→C는 100%라 초반 체감은 그대로. 값·근거·시뮬은 node scripts/sim-balance.mjs --enhance. ✏️ 수정 포인트
export const ENHANCE_RATE = {
  item:  [[10, 1], [20, 0.9], [30, 0.8], [40, 0.7], [60, 0.6], [80, 0.5], [100, 0.4], [120, 0.35], [Infinity, 0.3]],
  skill: [[10, 1], [20, 0.9], [30, 0.8], [40, 0.7], [Infinity, 0.6]],
  merge: [1, 0.9, 0.8, 0.7, 0.6, 0.5],
  failCost: 0.5,
};
// ---- 장비 옵션(12/05 백로그 6, docs/ENHANCE.md 7장) ----
// 장비 키(부위_등급_성급)마다 옵션 0~OPT_MAX[g]개. 칸마다 OPT_SRC[얻은 경로] 확률로 붙는다(독립). 종류는 6가지 균등(중복 허용 = 합산).
// 값(%) = (lo + (hi-lo) × 굴림 단계 구간 안 균등) × OPT_GMUL[g]. 굴림 단계 = 하/중/상/최상(OPT_TIERS 가중치·구간).
// 가정: 옵션은 '키'(같은 키 여러 개 = 한 묶음)에 붙는다(기존 구조). 새 키를 처음 얻을 때 굴리고, 같은 키를 더 얻으면 개수만 는다.
// 가정: OPT_GMUL은 옛 식(범위 × 등급 인덱스 g)과 C~SSS가 같도록 [0.5, 1, 2 …] — D만 0.5(예전엔 D 옵션 0칸). 옛 옵션 값은 그대로 보존.
// ✏️ 수정 포인트: 칸 수·확률·범위·단계·재설정 비용. 바꾸면 node src/tests.js.
export const OPT_MAX = [1, 1, 2, 2, 3, 4, 5];                     // 등급별 최대 옵션 칸 수(D C B A S SS SSS)
export const OPT_TYPES = { atkPct: [1, 3], hpPct: [1, 3], crit: [0.5, 1], critDmg: [3, 6], cdr: [0.3, 0.8], drop: [1, 3] }; // 범위(%) × OPT_GMUL[g]. cdr = 스킬 쿨 감소(STAT_CAP.cdr 공동 상한), drop = 장비 드랍·골드 획득(STAT_CAP.drop)
export const OPT_GMUL = [0.5, 1, 2, 3, 4, 5, 6];
export const OPT_TIERS = [                                       // 굴림 단계: w = 가중치, a~b = 범위 안 위치(0 = lo, 1 = hi)
  { id: 'low',  name: '하',   w: 50, a: 0,   b: 0.4 },
  { id: 'mid',  name: '중',   w: 32, a: 0.4, b: 0.7 },
  { id: 'high', name: '상',   w: 14, a: 0.7, b: 0.9 },
  { id: 'top',  name: '최상', w: 4,  a: 0.9, b: 1 },
];
export const OPT_SRC = { drop: 0.45, summon: 0.6, merge: 0.75, start: 0 };   // 칸마다 옵션이 붙을 확률(얻은 경로별). start = 시작 지급
// 옵션 재설정: 강화석 stones[g] + 골드 stones[g] × goldK. 칸 수는 유지(0개였으면 1개), 종류·값·단계를 새로 굴린 후보를 보여 주고 [적용]/[유지] 선택(후보는 저장 = 새로고침해도 유지).
export const OPT_REROLL = { stones: [20, 40, 80, 160, 600, 2400, 10000], goldK: 10 };
// ---- 장비 세트(12/05 백로그 2, docs/ENHANCE.md 5장) ----
// 세트 = 장비의 등급 계열(등급 인덱스 = SETS 인덱스). 장비 이름·아이콘이 이미 등급마다 한 벌(새순·청동·은·금테·황금·세계수)이라 그대로 세트로 묶었다. SSS는 SS 그림 + '깨어난' 세트.
// 장착 5칸(무기·갑옷·신발·반지·목걸이) 중 같은 세트가 2/4/5부위면 그 단계 보너스를 누적 적용(2부위 보너스는 4·5부위에서도 유지). 활·단검은 둘 다 무기 부위.
// 가정: 세트가 등급과 묶여 있어 "한 부위만 상위 등급으로 바꾸면 세트가 깨지는" 선택이 생긴다. 등급과 독립인 세트(같은 등급 안에서 여러 세트)는 아이템 키 확장이 필요해 하지 않았다.
// 보너스 키: atkPct·hpPct·crit(소수 비율), critDmg(% 포인트, 150 기준), cdr(스킬 쿨 감소, STAT_CAP.cdr 공동 상한), drop(필드·오프라인 장비 드랍 개수 기대값 ×(1+drop)).
// ✏️ 수정 포인트: 이름(i18n이 아니라 여기 name — 한 곳)·영문 en·보너스 값. 바꾸면 node src/tests.js.
export const SET_TIERS = [2, 4, 5];
export const SETS = [
  { id: 'sprout',    name: '새순',          en: 'Sprout',       bonus: { 2: { hpPct: 0.03 }, 4: { atkPct: 0.03 }, 5: { drop: 0.02 } } },
  { id: 'bronze',    name: '청동 순찰대',   en: 'Bronze Warden', bonus: { 2: { hpPct: 0.04 }, 4: { crit: 0.01 }, 5: { atkPct: 0.05 } } },
  { id: 'silverleaf', name: '은잎',          en: 'Silverleaf',   bonus: { 2: { atkPct: 0.04 }, 4: { critDmg: 8 }, 5: { cdr: 0.03 } } },
  { id: 'gilttide',  name: '금테 물빛',     en: 'Gilt Tide',    bonus: { 2: { hpPct: 0.05 }, 4: { atkPct: 0.06 }, 5: { drop: 0.04, critDmg: 10 } } },
  { id: 'sunbranch', name: '황금 가지',     en: 'Sunbranch',    bonus: { 2: { atkPct: 0.06 }, 4: { critDmg: 12 }, 5: { cdr: 0.05 } } },
  { id: 'worldtree', name: '세계수',        en: 'World Tree',   bonus: { 2: { hpPct: 0.08 }, 4: { atkPct: 0.08 }, 5: { critDmg: 20, cdr: 0.05 } } },
  { id: 'awakened',  name: '깨어난 세계수', en: 'Awakened Grove', bonus: { 2: { atkPct: 0.1 }, 4: { critDmg: 25 }, 5: { cdr: 0.06, drop: 0.06 } } },
];

// ---- 몬스터 행동 (SPEC 5장) ----
// 가정: 스폰이 멀어져(위쪽에서 Rine까지 약 360px) 접근 시간이 늘어나므로 speed를 40→60으로 올려 처치 주기를 비슷하게 유지한다(미검증).
// 12/05: speed 60 → 48(가장 빠른 날개 블록 × 방향 배율 1.2×1.1 = 63px/s < 활 후퇴 100px/s), stun = 영웅 타격을 맞으면 이동을 멈추는 초(공격은 그대로, 보스 제외 = 피격 경직).
export const MON = { max: 3, spawnGap: 0.8, speed: 54, range: 28, atkGap: 1.5, stun: 0.1 };   // max·spawnGap·speed는 블록 1 기준값(블록별 배율·값은 아래 BLOCK_COMP)

// ---- 10스테이지 구간(블록) 몬스터 구성 (CONTEXT 재개 3번, 사용자 피드백) ----
// 블록 k = floor((스테이지-1)/10) % 10 (0부터; 화면 "구간 n" = k+1). 101 이후는 블록 1부터 반복.
// 표 한 줄 = 한 블록: main 주력 몬스터(키 = 'mon_' 뺀 이름), mix [[몬스터, 가중치], ...] 합 100, max 동시 등장 수, gap 스폰 간격(초), spd 이동 속도 배율(MON.speed ×).
// 가정: 주력 순서는 기존 10종 순서(챕터 테마 대응 유지: 1장 = 솜갓버섯·까끌토끼, 2장 = 불씨동이·잿날개 …). 가중치 = 주력 70 + 직전 블록 주력 20 + 10.
//   마지막 10은 "챕터 첫 블록(홀수)" = 같은 챕터 짝 몬스터(다음 블록 예고), "챕터 둘째 블록(짝수)" = 직전 블록이 이미 같은 챕터 짝이라 두 블록 전 몬스터(이전 챕터 손님).
//   블록 1은 직전이 없어 솜갓버섯 90 + 까끌토끼 10(가장 쉬운 입문 구간), 블록 2는 두 블록 전이 없어 다음 챕터 불씨동이 10(예고).
// 가정: 동시 수는 블록이 오를수록 3 → 4 → 5, 날개 몬스터(잿날개·땅거미나방) 블록은 빠르고(spd 1.2) 대신 동시 수 3(빨리 붙어 사망 반복이 생기지 않게). 느린 몸집(껍질딱정이·잔가지)은 spd < 1.
// 가정: 동시 수가 늘면 개별 공격력은 × 3/max(stage.js blockAtk)라 받는 피해 총량은 블록 1 기준과 비슷하다.
// 12/05 콘텐츠 추가(design/export/pixel/CONTENT-ADD.md 2절): 챕터마다 새 몬스터 1종(꽃봉달팽이·쇳물두더지·솔방울굴리·연잎두꺼비·수정집게)을 그 챕터 두 블록에 10씩(주력 70 → 60, 블록 1은 90 → 80),
//   룬조약돌(유적)은 5챕터 후반 블록 10에만 15(주력 땅거미나방 55, 이전 손님 갈대집게 대신 수정집게 10). 능력치는 몬스터 종류와 무관(스테이지 곡선·블록 배율)이라 처치 속도는 그대로.
// ✏️ 수정 포인트: 표 값. 합 100·주력 = 최대 가중치는 tests.js가 검사. 바꾸면 node scripts/sim-balance.mjs 3 으로 처치 시간 전후 비교.
export const BLOCK_COMP = [
  { main: 'puffcap',    mix: [['puffcap', 80], ['burrbit', 10], ['budsnail', 10]],                        max: 3, gap: 0.8,  spd: 1.0 },
  { main: 'burrbit',    mix: [['burrbit', 60], ['puffcap', 20], ['budsnail', 10], ['cindertot', 10]],     max: 3, gap: 0.75, spd: 1.1 },
  { main: 'cindertot',  mix: [['cindertot', 60], ['burrbit', 20], ['slagmole', 10], ['ashwing', 10]],     max: 3, gap: 0.8,  spd: 1.0 },
  { main: 'ashwing',    mix: [['ashwing', 60], ['cindertot', 20], ['slagmole', 10], ['burrbit', 10]],     max: 3, gap: 0.7,  spd: 1.2 },
  { main: 'twiglet',    mix: [['twiglet', 60], ['ashwing', 20], ['pinecurl', 10], ['barkbeetle', 10]],    max: 4, gap: 0.85, spd: 0.95 },
  { main: 'barkbeetle', mix: [['barkbeetle', 60], ['twiglet', 20], ['pinecurl', 10], ['ashwing', 10]],    max: 4, gap: 0.9,  spd: 0.85 },
  { main: 'glubby',     mix: [['glubby', 60], ['barkbeetle', 20], ['lilytoad', 10], ['reedsnap', 10]],    max: 4, gap: 0.8,  spd: 1.0 },
  { main: 'reedsnap',   mix: [['reedsnap', 60], ['glubby', 20], ['lilytoad', 10], ['barkbeetle', 10]],    max: 4, gap: 0.75, spd: 1.05 },
  { main: 'murkshroom', mix: [['murkshroom', 60], ['reedsnap', 20], ['glintcrab', 10], ['duskmoth', 10]], max: 5, gap: 0.85, spd: 0.95 },
  { main: 'duskmoth',   mix: [['duskmoth', 55], ['murkshroom', 20], ['runepebble', 15], ['glintcrab', 10]], max: 3, gap: 0.7, spd: 1.2 },
];
// 엘리트(정예) 변형: 같은 몬스터 시트에 색조 필터 + 금색 윤곽 발광 + 크기 ×scale. fromBlock(1부터 센 블록 번호) 이상에서 chance 확률(반복 사냥 포함).
// maxAlive = 동시에 살아 있는 엘리트 상한(필터·발광 그리기 비용 상한). 이름 앞 "정예 "는 i18n.js KO.ui.elite. shake = 처치 흔들림 {amp, dur}.
// 가정: 강화석·XP는 일반과 같고 골드만 ×gold(요청 = killReward 배수). 오프라인 보상은 일반 몬스터 기준 그대로(엘리트 미반영).
// ✏️ 수정 포인트
export const ELITE = { fromBlock: 3, chance: 0.1, hp: 2.5, gold: 3, scale: 1.25, maxAlive: 2,
  filter: 'hue-rotate(160deg) saturate(1.6) brightness(1.15) drop-shadow(0 0 2px #FFCD4B)', star: '#FFCD4B', shake: { amp: 1.5, dur: 0.15 } };
// 몬스터 이름표(머리 위 작은 글자): 등장 후 showSec초 보이고 fadeSec초 동안 사라진다(엘리트는 항상). size = 글자 px.
export const MON_LABEL = { showSec: 2.5, fadeSec: 0.6, size: 8 };    // ✏️ 수정 포인트. 가정: 10 × SPR(6.25)은 1280x720에서 8px로 읽기 어려워 하한 8(720p 약 11px)
// ---- 몬스터·보스·펫 상태 시트 움직임(7C, src/actors.js). 그림 오프셋만 바꾸고 판정 위치·밸런스는 그대로. ----
// ✏️ 수정 포인트: hop = 걷는 동안 사인 점프 높이(px, 걷기 시트 1주기에 1번), hover = 상시 위아래 흔들림 진폭(px), lunge = 공격 시트 동안 대상 쪽 돌진 거리(px, 시트 중간에 최대).
// 없는 id는 default(보스는 boss)를 쓴다. 가정: 튀는 몸 = 버섯·토끼·슬라임(puffcap·burrbit·glubby·murkshroom), 날개 = ashwing·duskmoth.
export const MON_MOTION = {
  default: { hop: 0, hover: 0, lunge: s(22) },
  boss: { hop: 0, hover: 0, lunge: s(10) },
  mon_puffcap: { hop: s(8), lunge: s(20) }, mon_burrbit: { hop: s(10), lunge: s(26) }, mon_glubby: { hop: s(6), lunge: s(18) }, mon_murkshroom: { hop: s(7), lunge: s(20) },
  mon_ashwing: { hover: s(3), lunge: s(28) }, mon_duskmoth: { hover: s(3), lunge: s(24) },
  mon_lilytoad: { hop: s(9), lunge: s(24) }, mon_budsnail: { lunge: s(18) }, mon_runepebble: { hop: s(6), lunge: s(18) },   // 12/05 추가: 두꺼비 점프, 달팽이 짧은 돌진(하한), 돌 블록 작은 통통
};
// ✏️ 수정 포인트: monHitFrame/bossHitFrame = 공격 시트에서 피해가 들어가는 프레임(0부터, 몬스터 4프레임 16fps의 2번 = 0.125초, 보스 6프레임 14fps의 3번(4번째) ≈ 0.21초).
// hoverSec = 호버 1주기(초), hopShadow = 점프 꼭대기에서 그림자가 줄어드는 비율, petMoveEps = 펫이 "걷는 중"으로 보는 최소 속도(px/s).
export const ACTOR_ANIM = { monHitFrame: 2, bossHitFrame: 3, hoverSec: 1.2, hopShadow: 0.35, petMoveEps: 10 };

// ---- 무기 (SPEC 4-3) ----
export const WEAPONS = {
  // 12/05 보정(카이팅 개선 뒤 활 처치 속도가 S35+에서 +10~57% 올라 이전 ±10%로 되돌림): bow gap 0.8 → 1.0, mult 1.0 → 0.85, 아래 HIT.graze 0.5 → 0.3.
  //   sim-balance --kill(12회) 분당 처치 S5/15/35/65/95: 조정 전 커밋 41039aa 59.9/27.3/23.4/18.5/15.6 → 직전 59.3/29.5/26.3/26.6/24.8 → 지금 58.8/25.2/22.0/20.4/18.2.
  //   graze만(0까지) 내리면 S65 +19%·S95 +28%, KITE_SPEED는 1.25→0.9에서도 ±3%라 효과가 없었다(원인 = 사망 감소: S65 2.1→0.2회, S95 5.5→1.8회/2분). 한계: S95는 +17%(사망 차이).
  bow:    { name: 'Sapwood Longbow', range: 180, gap: 1.0, mult: 0.85, proj: 400 },
  dagger: { name: 'Fang Twinblades', range: 36,  gap: 0.4, mult: 0.7, proj: 0 },
  // 대검(12/05): 사거리 50(단검 36·활 180 사이), 느린 공격 0.9초, 한 방이 큼(mult 아래). 이동·돌진은 GREATSWORD.speedMul·dash로 느리고, 받는 피해는 GREATSWORD.dmgMul로 덜 깎는다. 수치 근거: sim-balance --kill/--bigboss 대검 열.
  greatsword: { name: 'Rootsplitter Greatsword', range: 50, gap: 0.9, mult: 1.5, skillMult: 0.9, proj: 0 },   // skillMult = 스킬 타격의 무기 배수(평타만 한 방이 크고 스킬은 위력÷쿨 표 그대로 ≈ 단검·활 수준, combat.js wMult)
};
// 명중(12/05 사용자 피드백 '화살이 너무 빗나감'): 깨끗한 명중 확률 = combat.js hitChance(명중/(명중+회피), 0.3~0.95). 실패해도 빗나가지 않고 '스침'(피해 × graze, 치명 없음, 회색 숫자).
//   진짜 빗나감은 miss 확률만(기본 0 = 빗나감 체감 없음). 평타 화살 = 선도 조준(대상 이동 속도로 도착 지점 예측) + 약한 유도(초당 turn rad) + 판정 반경(radius + 대상 몸 반경 = 그림 높이 × body),
//   대상이 죽으면 retarget px 안의 가장 가까운 적으로 다시 향하고, life초 안에 못 맞히면 사라진다. ✏️ 수정 포인트
export const HIT = { graze: 0.3, miss: 0, turn: 8, radius: 6, body: 0.3, retarget: 200, life: 1.5 };
// 무기 아이템 종류(PARTS 중 무기 칸에 들어가는 것). 장착한 무기 아이템의 종류 = 전투 방식(활/단검). 스왑 버튼 없음(CONTEXT D-11).
export const WEAPON_PARTS = ['bow', 'dagger', 'greatsword'];

// ---- 스킬 (SPEC 4-5, 4-9) ----
// 쿨타임(E1 재조정): cd ≈ 위력(combat.js skillPower = 단일 대상 배수 합) ÷ 초당 배수 약 1.1(활 1.07~1.14, 단검 1.0~1.14), 0.5초 단위. 버프는 가동률(지속/쿨) 약 45~50% 유지.
//   전 → 후: 활 3/6/9/11 → 4/3.5/7.5/11, 단검 3/6/8/12 → 3.5/3/5.5/12. 범위 3~13초, 같은 쿨 3개 이상 금지·버튼 4칸 쿨 서로 다름(tests.js가 검사).
// 가정: 범위 이득(관통·비·회전)은 계산에 넣지 않았다. 초당 배수를 0.9로 맞추면(전체 합 유지) 시작 스킬(가시덤불 연사 3→5초)이 크게 약해져 Lv1 1~10 진행이 약 20% 느려져서 1.1로 절충했다.
//   시뮬(3회 평균): Lv1 1~10 합계 전 722s → 후 약 770s, 스킬 4개 보유 Lv15 S5/S10 활 34/66s → 29/53s(약 15~20% 빨라짐), 단검 39/77s → 38/71s(node scripts/sim-balance.mjs --skills, 전 = --oldcd).
// ✏️ 수정 포인트: cd 값. 바꾸면 sim-balance --skills로 전후(--oldcd) 비교.
// 10A 신규 19개(docs/BENCHMARK-CONTENT.md 4절 ①, 영문 id는 표 그대로, 한글 이름은 i18n.js KO.skills). weapon = 그 스킬을 쓰는 무기 종류(장착 무기 아이템 종류와 같을 때만 슬롯 후보).
// skillPower(combat.js) = 단일 대상 배수 합: multi·homing = hits×mult, rain = (ticks|points)×mult, zone = dur×dps×(1+util), dot = mult+dot, boomerang = 2×mult, summon = count×⌊dur/gap⌋×mult, 그 외 mult.
// 가정(쿨·계수 재조정, 표 값 = 시작값): 위력÷쿨이 기존 스킬처럼 약 1.1(무기 평균 ±15%), 쿨 3~12초, 같은 쿨 2개까지가 되게 맞췄다. 표 → 조정:
//   길잡이 화살 쿨 5→4.5 · 덩굴 그물 초당 0.6→1.2배, 쿨 8→5 · 별똥 낙하 쿨 10→11.5 · 숲지기 정령 쿨 13→10.5(사격 간격 0.3초) · 이슬 베기 2.5→5.5배, 쿨 4→5
//   독잎 찌르기 중독 총 3→3.8배, 쿨 5→4.5 · 회전 낫 1회 3.3배(표에 배수 없음) · 달그림자 처형 5→6배, 쿨 9→5.5 · 폭풍 소용돌이 초당 1→3배. 나머지(갈래살·이슬 폭죽·메아리 시위·질풍 걸음·안개 분신)는 표 그대로.
// 가정: util = 감속·견인 장판의 제어 가치(피해의 50%로 셈). 이슬 폭죽은 표의 3배를 지키려 쿨 3초(비율 1.0).
// 가정: pw = 스킬 소환에서 같은 등급 안 뽑힘 가중치(기본 1). 합성으로도 얻는 숲지기 정령·안개 분신은 0.5(소환 확률 낮게).
export const SKILLS = {
  briar_volley:  { grade: 'b', weapon: 'bow', name: 'Briar Volley',      kind: 'multi',  hits: 3, mult: 1.5, gap: 0.12, proj: true, cd: 4 },
  thorn_pierce:  { grade: 'a', weapon: 'bow', name: 'Thornpierce Arrow', kind: 'pierce', mult: 4, width: 24, cd: 3.5 },
  gale_rain:     { grade: 's', weapon: 'bow', name: 'Gale Rain',         kind: 'rain',   ticks: 4, dur: 2, radius: 70, mult: 2, cd: 7.5 },
  hawkeye:       { grade: 'ss', weapon: 'bow', name: 'Falcon Sight',      kind: 'buff',   stat: 'atk', val: 0.5, dur: 5, cd: 11 },
  fern_flurry:   { grade: 'b', weapon: 'dagger', name: 'Fern Flurry',       kind: 'multi',  hits: 5, mult: 0.8, gap: 0.08, cd: 3.5 },
  shadestep:     { grade: 'a', weapon: 'dagger', name: 'Shadestep',         kind: 'blink',  mult: 3, cd: 3 },
  bramble_whirl: { grade: 's', weapon: 'dagger', name: 'Bramble Whirl',     kind: 'spin',   radius: 50, mult: 6, cd: 5.5 },
  wildheart:     { grade: 'sss', weapon: 'dagger', name: 'Feral Rush',        kind: 'buff',   stat: 'aspd', val: 0.6, dur: 6, cd: 12 },
  // ---- 10A 활 7 ----  ✏️ 수정 포인트: 계수·쿨·반경·속도
  fork_shot:     { grade: 'b', weapon: 'bow', kind: 'multi', hits: 5, mult: 0.9, fan: 40, speed: 380, turn: 9, proj: true, cd: 4 },              // 부채꼴(fan 도) 동시 5발, 가까운 적들에게 휘어 감
  homing_arrow:  { grade: 'b', weapon: 'bow', kind: 'homing', hits: 3, mult: 1.6, gap: 0.12, speed: 260, turn: 5, spread: 50, cd: 4.5 },    // 유도탄: turn = 초당 회전(rad), 시간이 갈수록 더 세게 꺾음
  dew_burst:     { grade: 'a', weapon: 'bow', kind: 'impact', mult: 3, radius: 50, speed: 420, cd: 3 },                                     // 착탄 시 반경 50 폭발
  vine_net:      { grade: 'a', weapon: 'bow', kind: 'zone', radius: 60, dur: 3, dps: 1.2, tick: 0.5, slow: 0.5, util: 0.5, grow: 0.2, cd: 5 },   // 감속 장판(처음 grow초 동안 0.3→1배로 커짐)
  star_fall:     { grade: 's', weapon: 'bow', name: 'Shooting Stars', kind: 'rain', points: 6, radius: 45, mult: 2.2, dur: 1.2, hitDelay: 0.2, jitter: 22, cd: 11.5 },  // 6지점 낙하(적 위치 + 무작위 흔들림), 착탄(hitDelay) 때 피해
  echo_draw:     { grade: 'ss', weapon: 'bow', kind: 'buff', stat: 'echo', val: 1, dur: 5, gap: 0.1, cd: 11 },                              // 평타 2연발: 두 번째 타격 = val 배(레벨 배율), gap초 뒤
  grove_wisp:    { grade: 'sss', weapon: 'bow', kind: 'summon', count: 1, dur: 7, gap: 0.3, mult: 0.5, pw: 0.5, cd: 10.5 },               // 정령 1체 7초, 평타 0.5배 자동 사격
  // ---- 10A 단검 7 ----
  dew_slash:     { grade: 'b', weapon: 'dagger', kind: 'spin', arc: 120, radius: 64, mult: 5.5, cd: 5 },                                    // 전방 부채꼴(arc 도) 1회
  venom_leaf:    { grade: 'b', weapon: 'dagger', kind: 'dot', mult: 1.2, dot: 3.8, dur: 5, tick: 0.5, cd: 4.5 },                            // 즉시 1.2배 + 5초간 총 3.8배 중독(다시 걸면 갱신)
  boomerang_scythe: { grade: 'a', weapon: 'dagger', kind: 'boomerang', mult: 3.3, range: 150, dur: 0.9, radius: 26, cd: 6 },                // 나갔다 돌아오며 적마다 최대 2회(가는 길·오는 길)
  moon_cut:      { grade: 's', weapon: 'dagger', kind: 'blink', pick: 'low', mult: 6, exec: { hp: 0.3, mult: 2 }, cd: 5.5 },                // HP 비율 가장 낮은 적 옆으로, HP 30% 이하면 2배
  gale_step:     { grade: 'ss', weapon: 'dagger', kind: 'buff', stat: 'move', stats: { move: 0.5, dodge: 0.4 }, dur: 5, cd: 10 },            // 이동 +50%·회피 +40%(레벨 배율, 회피는 STAT_CAP)
  mist_twin:     { grade: 'sss', weapon: 'dagger', kind: 'summon', twin: true, count: 2, dur: 4, gap: 0.4, mult: 0.5, pw: 0.5, cd: 10 },    // 분신 2체 4초, 각 평타 0.5배(근접)
  storm_eye:     { grade: 'sss', weapon: 'dagger', kind: 'zone', radius: 70, dur: 3, dps: 3, tick: 0.5, pull: 90, pullR: 1.6, util: 0.5, cd: 12 },   // 견인 장판: 반경×pullR 안 적을 초당 pull px 끌어당김
  // ---- 대검 5 + 패시브 2 (12/05 신규 무기, design/export/pixel/CONTENT-GREATSWORD.md). 위력÷쿨 ≈ 1.1, 같은 쿨 2개까지(tests.js 쿨 표). 아이콘·시트 id = skill_<id>·fx_skill_<id> ----
  heavy_cleave:  { grade: 'b', weapon: 'greatsword', kind: 'spin', arc: 110, radius: 70, mult: 6.6, cd: 6 },                                        // 묵직한 베기: 전방 부채꼴(110도) 1회
  earth_rend:    { grade: 'a', weapon: 'greatsword', kind: 'rain', points: 1, radius: 70, mult: 8.2, dur: 0, hitDelay: 0.3, jitter: 0, cd: 7.5 },   // 대지 가르기: 대상 발밑을 내려쳐 반경 70 충격파(hitDelay 뒤 피해)
  whirlwind_blade: { grade: 's', weapon: 'greatsword', kind: 'spin', radius: 56, mult: 8, cd: 7 },                                               // 회오리 칼날: 주변 360도 회전 베기
  iron_stance:   { grade: 'ss', weapon: 'greatsword', kind: 'buff', stat: 'guard', val: 0.35, dur: 5, cd: 10.5 },                                  // 철벽 자세: 받는 피해 -35%(레벨 배율 ×(1+0.1(L-1)), Lv10 즈음 STAT_CAP.guard 70% 상한) 5초
  forest_judgment: { grade: 'sss', weapon: 'greatsword', kind: 'rain', points: 1, radius: 90, mult: 12.6, dur: 0, hitDelay: 0.8, jitter: 0, pw: 0.5, cd: 11.5 },   // 숲의 심판: 라임 낙뢰, 대상 발밑 반경 90 큰 한 방(합성으로도 얻어 소환 확률 낮게)
  // ---- 패시브(보유만으로 항상 적용, 아이콘 없음 = 글자 카드). val = 레벨당 값. pt = % 포인트 표시 ----
  keen_fletching: { grade: 'b', name: 'Keen Fletching', kind: 'passive', stat: 'crit',  val: 0.002, desc: '치명률' },   // 레벨당 +0.2%p
  mossweave:      { grade: 'a', name: 'Mossweave Hide', kind: 'passive', stat: 'hpPct', val: 0.02,  desc: 'HP' },       // 레벨당 +2%
  hawk_breath:    { grade: 'b', kind: 'passive', stat: 'critDmg', val: 0.5, pt: true, desc: '치명 피해' },              // 레벨당 +0.5%p(critDmg는 150 기준 % 포인트)
  moss_step:      { grade: 'a', kind: 'passive', stat: 'dodge', val: 0.003, desc: '회피' },                              // 레벨당 +0.3%
  weak_sight:     { grade: 's', kind: 'passive', stat: 'bossDmg', val: 0.004, desc: '보스 피해' },                       // 레벨당 +0.4%
  thin_out:       { grade: 'a', kind: 'passive', stat: 'monDmg', val: 0.004, desc: '일반 몬스터 피해' },                 // 레벨당 +0.4% (가정: 정예 포함 보스 아닌 몬스터 전부)
  steady_breath:  { grade: 'ss', kind: 'passive', stat: 'cdr', val: 0.002, desc: '스킬 쿨타임 감소' },                   // 레벨당 -0.2%, 상한 STAT_CAP.cdr
  titan_grip:     { grade: 's', kind: 'passive', stat: 'atkPct', val: 0.004, desc: '공격력' },                          // 레벨당 +0.4%(대검 아이콘이지만 어느 무기에서나 적용 = 패시브 탭 공용)
  bark_skin:      { grade: 'b', kind: 'passive', stat: 'guard', val: 0.003, desc: '받는 피해 감소' },                   // 레벨당 -0.3%(상한 STAT_CAP.guard, 철벽 자세 버프와 합산)
};
export const SKILL_MAX = { b: 50, a: 50, s: 50, ss: 50, sss: 45 };           // 등급별 최대 레벨
export const SKILL_GRADES = ['b', 'a', 's', 'ss', 'sss'];                    // 자동 배치·정렬 순서(낮은 등급 → 높은 등급 = 옛 고정 버튼 순서)
export const PASSIVES = Object.keys(SKILLS).filter((id) => SKILLS[id].kind === 'passive');
// 스탯 상한(합계). ✏️ 수정 포인트. 가정: 회피 60%(질풍 걸음 레벨 배율 + 이끼 발걸음 + 아바타가 쌓여도 무적이 되지 않게), 쿨 감소 20%(숨돌림 표).
export const STAT_CAP = { dodge: 0.6, cdr: 0.2, drop: 1, guard: 0.7 };   // guard = 받는 피해 감소 합(대검 패시브 껍질 피부 + 철벽 자세 버프) 상한 70%   // drop = 장비 드랍·골드 획득 보너스 합(세트 + 옵션) 상한 +100%
// 성능 상한: 동시에 살아 있는 장판·소환체(정령+분신)·영웅 투사체. 넘으면 오래된 것부터 제거(skills.js pushCapped). ✏️ 수정 포인트
export const SKILL_LIMITS = { zones: 4, summons: 3, projectiles: 40 };
// 합성(docs "합성 규칙 제안"): 같은 무기군 하위 스킬 3종 카드를 각 3/5/5장 모으면 sss 카드 1장. 재료 아이템 없음.
// 가정: 재료 3종은 문서에 없어 같은 무기의 신규 하위 스킬로 골랐다(활: 갈래살·길잡이 화살·덩굴 그물, 단검: 이슬 베기·독잎 찌르기·회전 낫). 장 = 레벨업용 여분 카드(own.cards), 해금 자체는 유지.
export const SYNTH = {                                                       // ✏️ 수정 포인트
  grove_wisp: [['fork_shot', 3], ['homing_arrow', 5], ['vine_net', 5]],
  mist_twin: [['dew_slash', 3], ['venom_leaf', 5], ['boomerang_scythe', 5]],
  forest_judgment: [['heavy_cleave', 3], ['earth_rend', 5], ['whirlwind_blade', 5]],      // 대검(12/05)
};
// ---- 스킬 룬(12/05 백로그 6, docs/ENHANCE.md 8장) ----
// 액티브·버프 스킬마다 룬 슬롯 1칸. 스킬 레벨이 RUNE_UNLOCK[등급] 이상이면 열린다(높은 등급일수록 빨리). 룬은 종류별 개수로 보유(state.runes.owned), 장착은 스킬 id → 룬 종류(state.runes.eq).
// 획득: 필드 드랍 '룬 조각'(RUNE_DROP 기대 개수) → RUNE_CRAFT개 합성 = 무작위 룬 1개(종류 균등). 같은 룬 RUNE_SWAP개 → 원하는 종류 1개(교환 합성).
// 효과(skills.js runeSkill = 표 수치 변경, combat.js applyResult = 타격 시 효과). fit = 그 스킬에 의미가 있는지(없으면 장착 불가).
// 가정: 수치는 "스킬 1개 +15~25%" 수준(sim --runes로 처치 속도 인플레이션 확인). 룬 강화·등급은 없다. ✏️ 수정 포인트
export const RUNES = {
  power:  { name: '위력',      color: '#FF7A3D', mult: 1.2 },                       // 배수(mult·dps·dot·버프 값) ×1.2
  extra:  { name: '추가 투사체', color: '#FFCD4B' },                                  // 타수·투사체·낙하 지점·틱·소환체 +1
  area:   { name: '범위',      color: '#8DE07A', area: 1.25 },                      // 반경·폭 ×1.25, 사거리 ×1.2, 부채꼴 +30°
  pierce: { name: '관통',      color: '#7FE3FF', chain: 0.6, r: 90 },               // 타격마다 그 적 둘레 r 안의 다른 적 1명에게 피해의 60%
  crit:   { name: '치명',      color: '#F2F5FA', crit: 0.15 },                      // 이 스킬 치명률 +15%p
  haste:  { name: '쿨감',      color: '#B6FF3B', cd: 0.85 },                        // 쿨타임 ×0.85(장비·패시브 cdr과 곱)
  venom:  { name: '도트 피해', color: '#7CFF4F', dot: 0.8, dur: 2, tick: 0.5 },     // 타격 피해의 80%를 2초간 나눠 중독(다시 맞으면 갱신, 독잎 찌르기 중독과 큰 쪽)
  frost:  { name: '감속',      color: '#2CE8F5', slow: 0.4, dur: 2 },               // 맞은 일반 몬스터 이동 -40% 2초(보스 면역)
};
export const RUNE_UNLOCK = { b: 3, a: 3, s: 2, ss: 2, sss: 1 };                    // 룬 슬롯 해금 스킬 레벨(등급별). 12/05 QA2 N5: 10·8·5·3 → 3·3·2·2(S20대 스킬 Lv2~3에서 열리게)
export const RUNE_CRAFT = 10;                                                         // 조각 → 무작위 룬 1개
export const RUNE_SWAP = 3;                                                           // 같은 룬 3개 → 원하는 룬 1개
export const RUNE_DROP = { normal: 0.008, elite: 0.05, mini: 1, boss: 3 };            // 처치 1회 룬 조각 기대 개수(정수부 확정 + 소수부 확률). 오프라인 = normal × 처치 수
// 옛 고정 버튼 배치(10A 이전). 게임은 이제 무기별 장착 슬롯(skills.js slotsOf, 저장 state.skillSlots)을 쓴다. scripts/sim-balance.mjs가 아직 읽어서 남긴다.
export const SKILL_SLOTS = {
  bow: ['briar_volley', 'thorn_pierce', 'gale_rain', 'hawkeye'],
  dagger: ['fern_flurry', 'shadestep', 'bramble_whirl', 'wildheart'],
  greatsword: ['heavy_cleave', 'earth_rend', 'whirlwind_blade', 'iron_stance'],
};

// ---- 이름 (SPEC 4-9) ----
export const CHAPTERS = [
  { name: 'Sprout Meadow', tier: 'Gentle', mons: ['Puffcap', 'Burrbit'] },
  { name: 'Ember Hollow', tier: 'Warm', mons: ['Cindertot', 'Ashwing'] },
  { name: 'Elder Grove', tier: 'Wild', mons: ['Twiglet', 'Barkbeetle'] },
  { name: 'Tide Marsh', tier: 'Fierce', mons: ['Glubby', 'Reedsnap'] },
  { name: 'Gloom Caverns', tier: 'Dire', mons: ['Murkshroom', 'Duskmoth'] },
];
export const BOSSES = [
  { name: 'Mossback Golem', id: 'boss_mossback' }, { name: 'Ember Wyrm', id: 'boss_ember' },
  { name: 'Hollow Treant', id: 'boss_treant' }, { name: 'Tideglass Serpent', id: 'boss_serpent' },
  { name: 'Gloomcap King', id: 'boss_gloomcap' },
];
// 대보스 변형(12/05 콘텐츠 추가, CONTENT-ADD.md 3절): 새 챕터 없이 기존 대보스(10의 배수) 자리에서 시드로 고른다(stage.js bossInfo).
//   후보 = 그 챕터 보스 + chapters에 그 챕터(0부터)가 있는 변형. 고르기 = 해시(BOSS_ALT_SEED, 스테이지) % 후보 수(같은 스테이지는 늘 같은 보스, 저장 불필요). 소형 보스는 그대로 챕터 보스.
//   pattern: 'runes' = 탄환 패턴을 원거리 룬 각인으로: 거리와 상관없이 Rine 발밑에 룬 원(runeR, runeWarn초 뒤 보스 공격 × runeMult, 내려찍기 예고 원과 같은 규칙 = 단검 회피 로직도 피한다),
//   'charge' = 탄환 패턴을 돌진(chargeSpeed px/s, chargeSec초, 닿으면 1번 보스 공격 × hitMult 후 멈춤) + 멈춘 자리 얼음 장판(ice: 반경·지속·감속, dps = 초당 피해 배수(보스 공격 ×), 0이면 감속만).
//   수치 근거(sim, 12/05): 맞는 "횟수"가 피격 경직(hurt)으로 처치 시간·생존을 크게 바꿔서 부채꼴 3발·얼음 tick 피해는 보스 첫 도전 승률을 80→20%로 떨어뜨렸다 → 맞는 횟수를 기존과 비슷하게(룬 원 1개, 얼음은 감속만).
//   능력치(HP·공격·보상)는 스테이지 대보스와 같다(종류 무관).
// 가정: 룬갈기 수호수 = 4·5챕터(동굴·유적 분위기), 서리엄니 = 3·4챕터(늪·동굴 → 차가운 물). 시드 1203에서 100스테이지 안 대보스 10자리 중 3자리 교체(tests.js가 각 1번 이상·챕터 보스도 챕터마다 1번 이상 검사).
// ✏️ 수정 포인트: 목록·챕터·패턴 값, BOSS_ALT_SEED(바꾸면 교체 자리가 바뀐다)
export const BOSS_ALT_SEED = 1203;
export const BOSS_ALT = [
  { name: 'Runemane Warden', id: 'boss_runemane', chapters: [3, 4], pattern: 'runes', runeR: 32, runeWarn: 1.2, runeMult: 1.5 },
  { name: 'Rimetusk', id: 'boss_rimetusk', chapters: [2, 3], pattern: 'charge', chargeSpeed: 240, chargeSec: 0.35, hitMult: 1, ice: { r: 46, dur: 3, dps: 0, tick: 0.5, slow: 0.4 } },
];

// ---- 색 (design/ART.md 2장) ----
// ✏️ 수정 포인트: grass는 tile_ch1이 없을 때 쓰는 대체색(design/ART.md 9절, Rine 망토 #38B764와 구분되는 청록)
export const COLOR = { outline: '#1A1C2C', grass: ['#1C6B59', '#288868', '#4BB482'], danger: '#E43B44', warn: '#FFCD4B', lime: '#9BE22D',
  panel: '#1F2A44', bg: '#141B2D', border: '#2C3A5C', text: '#F2F5FA', sub: '#A9B4C8' };

// ---- 펫 (SPEC 4-6, 4-9). stat 단위는 heroStats와 같다: atkPct·hpPct·crit = 소수 비율, critDmg = % 포인트(150 기준). val = 레벨당 값 ----
export const PETS = {
  pip:         { name: 'Pip',         animal: '여우',     el: 'fire',  grade: 'd', stat: 'atkPct', val: 0.01,  label: '공격' },
  bolt:        { name: 'Bolt',        animal: '도마뱀',   el: 'water', grade: 'd', stat: 'hpPct',  val: 0.01,  label: 'HP' },
  moss:        { name: 'Mossy',       animal: '거북',     el: 'grass', grade: 'd', stat: 'hpPct',  val: 0.015, label: 'HP' },
  cinderpaw:   { name: 'Sootfoot',    animal: '불쥐',     el: 'fire',  grade: 'c', stat: 'atkPct', val: 0.015, label: '공격' },
  puddlepup:   { name: 'Puddlepup',   animal: '물강아지', el: 'water', grade: 'c', stat: 'crit',   val: 0.001, label: '치명률' },
  thistlehog:  { name: 'Thistlehog',  animal: '고슴도치', el: 'grass', grade: 'b', stat: 'atkPct', val: 0.02,  label: '공격' },
  flarefinch:  { name: 'Flarefinch',  animal: '방울새',   el: 'fire',  grade: 'b', stat: 'critDmg', val: 2,    label: '치명 피해' },
  tidewhisker: { name: 'Tidewhisker', animal: '수달',     el: 'water', grade: 'a', stat: 'atkPct', val: 0.03,  label: '공격' },
  // 12/05 추가(CONTENT-ADD.md 4절, 효과는 같은 등급 기존 펫 범위 안: d 0.01~0.015 · c 0.015 · b critDmg 2 · a 0.03)
  clovelamb:   { name: 'Clovelamb',   animal: '양',       el: 'grass', grade: 'd', stat: 'hpPct',  val: 0.01,  label: 'HP' },
  coalcub:     { name: 'Coalcub',     animal: '곰',       el: 'fire',  grade: 'c', stat: 'atkPct', val: 0.015, label: '공격' },
  bobbleseal:  { name: 'Bobbleseal',  animal: '물범',     el: 'water', grade: 'b', stat: 'critDmg', val: 2,    label: '치명 피해' },
  mossfawn:    { name: 'Mossfawn',    animal: '사슴',     el: 'grass', grade: 'a', stat: 'hpPct',  val: 0.03,  label: 'HP' },
};
export const PET_GRADES = ['d', 'c', 'b', 'a'];                   // gradeNo = 인덱스 + 1
export const PET_MAX = { d: 20, c: 40, b: 60, a: 80 };
export const PET_MAT_PER_LV = 10;                                 // ✏️ 수정 포인트: 펫 레벨업 재료 = 10 × L
export const ELEMENTS = { fire: { name: '불', mat: 'Ember Shard' }, water: { name: '물', mat: 'Tide Pearl' }, grass: { name: '풀', mat: 'Leaf Sigil' } };
// 펫 모험(파견)은 12/05 삭제(사용자 피드백 8). 펫 재료는 몬스터 드랍(DROPS.mat). 옛 저장의 진행 중·완료 모험은 불러올 때 아래 보상으로 정산(save.js, 손실 없음).
export const LEGACY_ADVENTURE_REWARD = [{ mat: 30, gem: 0 }, { mat: 50, gem: 20 }, { mat: 80, gem: 40 }, { mat: 135, gem: 80 }];

// ---- 몬스터 드랍 (12/05, src/drops.js, docs/DROPS.md) ----
// equip[처치 종류] = 장비 개수 기대값(1 미만 = 확률, 1 이상 = 확정 개수 + 소수부 확률). 종류: normal 일반 · elite 정예 · mini 소형 보스 · boss 대보스(10의 배수).
// up[종류] = 등급 한 칸 올림 확률(SS까지). grades = [[이 스테이지까지, [D, C, B, A, S, SS 가중치]], ...] 20스테이지(챕터) 단위, 마지막 줄은 그 이후 전부.
// mat[종류] = 펫 재료(불·물·풀 중 하나) 확률, 양 = (1 + floor((스테이지-1)/20)) × matMult. 강화석은 처치 보상(killReward) 양 그대로 줍는다.
// pickup: pop = 튀어 오르는 시간, popH = 높이, scatter = 흩어지는 거리, delay = 떨어진 뒤 자동 획득까지(초), fly = Rine에게 날아오는 시간. maxField = 동시 필드 드랍 상한, offlineCap = 오프라인 장비 상한.
// 가정(sim --drops, docs/DROPS.md): 반복 사냥 시간당 약 15~25개, 진행(스테이지 돌파) 중엔 소형 보스 50%·대보스 2개 확정이 더해진다. ✏️ 수정 포인트
export const DROPS = {
  equip: { normal: 0.015, elite: 0.08, mini: 0.5, boss: 2 },
  up: { normal: 0, elite: 0.15, mini: 0.35, boss: 0.6 },
  // 12/05 소환 2차 하향과 함께(장비 인플레이션 방지, docs/DROPS.md 8장): 한 칸 올림은 A(인덱스 3)까지만 → S·SS는 아래 표 가중치로만 나온다. SSS는 합성으로만.
  //   전 → 후: 41~60 S 2 → 0, 61~80 S 7·SS 1 → S 0.5·SS 0, 81~ S 16·SS 4 → S 1.8·SS 0.2. 시간당 S 드랍 약 2~6개 → 61~80 약 0.2개·81~ 약 0.6개(sim --drops).
  upMax: 3,
  grades: [
    [20,  [80, 18, 2, 0, 0, 0]],
    [40,  [45, 38, 15, 2, 0, 0]],
    [60,  [15, 40, 35, 10, 0, 0]],
    [80,  [0, 25, 45, 29.5, 0.5, 0]],
    [Infinity, [0, 10, 45, 43, 1.8, 0.2]],
  ],
  parts: ['bow', 'dagger', 'armor', 'boots', 'ring', 'necklace'],
  elements: ['fire', 'water', 'grass'],
  mat: { normal: 0.04, elite: 0.2, mini: 1, boss: 1 }, matMult: { normal: 1, elite: 2, mini: 5, boss: 10 },
  pickup: { pop: 0.35, popH: 14, scatter: 18, delay: 1.0, fly: 0.3 },
  maxField: 40, offlineCap: 1000,
};

// ---- 소환 (SPEC 4-7). 가중치 표: 행 = 소환 레벨 1~5, 열 = grades. 화면 %는 normalize로 합 1이 된 값 ----
// 가격 = cost1 × 횟수(1:10:50, 할인 없음). counts = 소환 버튼 횟수. 50회도 1회를 50번 반복(천장 카운터도 1회씩 센다).
// icon = 카테고리 카드 대표 그림 [시트 id, 칸], desc = 카테고리 카드 한 줄 설명(E2 소환 카테고리 선택 화면).
// 12/05 조정(docs/SUMMON-ODDS.md, scripts/sim-summon.mjs): Lv1부터 최상위 등급이 0.1% 이상 나오게, 레벨업 XP 1600 → 760, 천장(pity) 도입.
// 12/05 2차 하향(사용자 '소환 확률이 전체적으로 너무 높다'): S 이상(펫은 a) 확률과 천장을 낮춤. 목표 = 젬을 4종류에 나눠 쓰는 일반 플레이에서 S 장비 약 3~5시간, SS 하루~이틀, SSS 장기(표·근거 docs/SUMMON-ODDS.md 6장).
// pity = { 등급: N } → 그 등급 이상이 N-1회 연속 안 나오면 N번째 뽑기는 그 등급 이상 보장(그 등급 이상 칸의 현재 레벨 비율로). 카운터는 종류별 state.summonPity(summon.js).
export const SUMMON = {
  cost1: 30,                                                      // ✏️ 수정 포인트: 1회 젬 가격(종류별 cost1이 있으면 그것)
  counts: [1, 10, 50],                                            // ✏️ 수정 포인트: 소환 버튼 횟수
  xpNeed: [30, 80, 200, 450],                                     // ✏️ 레벨 1→2, 2→3, 3→4, 4→5 (뽑기 1회 = XP 1, 레벨마다 XP 0부터. 이전 50·150·400·1000)
  types: {
    equip: { name: '장비', icon: ['items6_bow', 4], desc: '무기·방어구·악세 6부위 (D~SS)', grades: ['D', 'C', 'B', 'A', 'S', 'SS'], pity: { S: 150, SS: 500 },
      weights: [[60.225, 28, 9, 2.4, 0.3, 0.075], [48.45, 32, 14, 4.8, 0.6, 0.15], [34.75, 36, 20, 8, 1, 0.25], [20.75, 36, 28, 13, 1.8, 0.45], [9.75, 30, 35, 21.5, 3, 0.75]] },   // S Lv1 0.3 → Lv5 3, SS = S/4
    skill: { name: '스킬 카드', icon: ['skill_wildheart', 0], desc: '스킬 해금·레벨업 카드 (B~SSS)', grades: ['b', 'a', 's', 'ss', 'sss'], pity: { ss: 150, sss: 800 },
      weights: [[65.75, 28.2, 5, 1, 0.05], [58.1, 32.3, 7.5, 2, 0.1], [49.4, 37.4, 10, 3, 0.2], [41.5, 40.6, 13, 4.5, 0.4], [36.5, 39, 17, 6.5, 1]] },
    pet:   { name: '펫', icon: ['pet_tidewhisker_idle', 0], desc: '전투를 돕는 동료 (D~A)', grades: ['d', 'c', 'b', 'a'], pity: { a: 100 },
      weights: [[62.4, 30, 7, 0.6], [50.8, 36, 12, 1.2], [39, 40, 19, 2], [29, 40, 28, 3], [18, 40, 37, 5]] },
    // 아바타(E3, 6종 → 12/05 9종): 등급 확률은 그대로, 같은 등급 안에서 균등(B 볕결·은털, A 하늘매·붉은깃, S 달그늘·단풍관 = 각 등급 확률의 1/2). 천장도 등급 기준이라 그대로.
    // 종류별 cost1이 있으면 공통 가격 대신 쓴다. 리네(D)는 기본 보유라 풀에서 제외(D 칸 없음).
    // 가정: Lv1 C 57.3·B 30·A 11·S 1.5·SS 0.2, Lv5 C 45.2·B 32·A 18·S 4·SS 0.8(12/05 2차 하향 전 S 3.5→8·SS 0.5→2), 그 사이는 대략 선형(각 행 합 100).
    // fxGrade = 연출 강도만 다른 등급 칸으로(SS 금빛별 = 최대 강도 SSS 칸). 카드 글자는 원래 등급 그대로.
    avatar: { name: '아바타', cost1: 40, icon: ['aurel_portrait', 0], desc: '외형 변경 + 보유 효과 (C~SS)', grades: ['C', 'B', 'A', 'S', 'SS'], fxGrade: { SS: 'SSS' }, pity: { S: 150, SS: 450 },
      weights: [[57.3, 30, 11, 1.5, 0.2], [53.7, 31, 13, 2, 0.3], [50.45, 31.5, 15, 2.6, 0.45], [47.6, 32, 16.5, 3.3, 0.6], [45.2, 32, 18, 4, 0.8]] },
  },
};

// ---- 아바타 (SPEC 13장 6항, ROADMAP 9단계, design/export/avatars-README.md·avatars2-README.md) ----
// ✏️ 수정 포인트: 목록·등급·보유 효과(per = 레벨당 값)·레벨 상한·조각 표·효과 상한·앵커 경로. 한글 이름은 i18n.js KO.avatars.
// 보유 효과 = 보유한 "모든" 아바타의 per × 레벨 합(선택과 무관, 선택은 외형·초상화만). critDmg만 % 포인트(150 기준에 더함), 나머지는 비율(0.01 = 1%).
// stat: move 이동 속도, aspd 공격 속도, bossDmg 보스에게 주는 피해, dodge 피격 회피 확률, crit 치명률, critDmg 치명 피해, atkPct 공격력, skillDmg 스킬 피해. (hero.js heroStats → combat.js)
// 가정: 들바람(C)은 두 후보 중 이동 속도(heroStats.speed 한 곳만 바뀜)를 골랐다. 볕결·달그늘 수치는 기존 그대로.
// stat hpPct(12/05 은털) = 최대 HP 비율.
// 가정: 몸 시트 id = <id>_body_<state>, 초상화 = <id>_portrait(manifest), 앵커 = anchors(id). 리네는 초상화가 없어 몸 대기 프레임을 잘라 쓴다(ui.js portraitHtml).
export const AVATAR = {
  list: {                                                           // 등급 순(D→SS). 탭·테스트는 avatars.js AVATAR_IDS(등급 정렬)를 쓴다
    rina:  { grade: 'D', base: true, per: {} },
    fenn:  { grade: 'C', per: { move: 0.01 } },
    sol:   { grade: 'B', per: { aspd: 0.01 } },
    kite:  { grade: 'A', per: { bossDmg: 0.006, dodge: 0.002 } },
    noir:  { grade: 'S', per: { crit: 0.005, critDmg: 1 } },
    aurel: { grade: 'SS', per: { atkPct: 0.015, skillDmg: 0.01 } },
    // 12/05 추가 3종(CONTENT-ADD.md 1절 제안값 그대로: 레벨당 비율 합 B 0.01(=볕결) · A 0.008(=하늘매) · S 0.008 + 치피 1(달그늘 0.005 + 1보다 조금 높고 금빛별 0.025보다 낮음))
    brin:  { grade: 'B', per: { hpPct: 0.01 } },
    ivo:   { grade: 'A', per: { aspd: 0.006, crit: 0.002 } },
    verra: { grade: 'S', per: { atkPct: 0.008, critDmg: 1 } },
  },
  maxLevel: 10,
  // 등급별 레벨 L → L+1 필요 조각(L = 1~9). 가정: B는 기존 표, 위 등급일수록 많이(합계 C 25·B 34·A 41·S 48·SS 59개, 미검증). D(리네)는 조각을 얻지 않아 표 없음.
  shardsNeed: {
    C:  [1, 1, 2, 2, 3, 3, 4, 4, 5],
    B:  [1, 2, 2, 3, 3, 4, 5, 6, 8],
    A:  [2, 2, 3, 3, 4, 5, 6, 7, 9],
    S:  [2, 3, 3, 4, 5, 6, 7, 8, 10],
    SS: [3, 4, 4, 5, 6, 7, 8, 10, 12],
  },
  // 보유 효과 합계 상한(전부 최대 레벨 = 표 값과 같다; 표를 올릴 때 이 상한이 과한 누적을 막는다). 가정: 공격력 15%·회피 2% 정도면 장비·펫 대비 과하지 않다(미검증).
  // 12/05: 9종 전부 최대 레벨 합 = 상한(aspd 0.1+0.06, crit 0.05+0.02, critDmg 10+10, atkPct 0.15+0.08, hpPct 새 키 0.1 — 은털).
  cap: { move: 0.1, aspd: 0.16, bossDmg: 0.06, dodge: 0.02, crit: 0.07, critDmg: 20, atkPct: 0.23, skillDmg: 0.1, hpPct: 0.1 },
  anchors: (id) => `design/export/pixel/${id}_anchors.json`,             // 앵커 JSON(읽기 전용, manifest에 없어 경로 규칙을 고정)
  anchorsGS: (id) => `design/export/pixel/${id}_anchors_greatsword.json`,  // 대검 전용 앵커(hand_r는 같고 rot_r만 대검용 — 12/05 CONTENT-GREATSWORD.md). walk의 ANCHOR_FIX는 대검에 적용하지 않는다
  weaponsGS: 'design/export/pixel/weapons-greatsword.json',              // 대검 레이어 g1~g6 grip(16,25)·cell 32
  weapons: 'design/export/pixel/weapons.json',                           // 무기 레이어 grip·nock_drawn(옛 4단계 t1~t4)
  weapons6: 'design/export/pixel/weapons6.json',                         // 6단계 무기 레이어 g1~g6 grip·cell·frames·nock_drawn(같은 형식)
};

// ---- 일일 미션 (SPEC 13장 7항, 로컬 전용). 문구는 i18n.js KO.missions ----
// 가정(Q6 미정): 10개, 1일 보상 합계 젬 150 + 강화석·골드. 목표 수는 초반(스테이지 1~10) 30분~1시간 플레이 기준 추정(미검증).
// ✏️ 수정 포인트: 목록·목표(need)·보상(gems/stones/gold). id를 바꾸면 그날 진행이 초기화된다(저장의 모르는 id는 버림).
export const MISSIONS = [
  { id: 'kill', need: 100, reward: { gems: 20 } },
  { id: 'stage', need: 3, reward: { gems: 20 } },
  { id: 'boss', need: 3, reward: { stones: 30 } },
  { id: 'summon', need: 10, reward: { gems: 20 } },
  { id: 'enhance', need: 5, reward: { gold: 2000 } },
  { id: 'skillup', need: 2, reward: { stones: 30 } },
  { id: 'loot', need: 10, reward: { gems: 20 } },                 // 12/05: 펫 모험 미션 → 장비 줍기(몬스터 드랍)
  { id: 'levelup', need: 2, reward: { gems: 20 } },
  { id: 'crit', need: 50, reward: { gold: 1000 } },
  { id: 'gold', need: 5000, reward: { gems: 30 } },
];

// ---- 오프라인 보상 (SPEC 6장) / 저장 (SPEC 7장) ----
export const OFFLINE = { maxSec: 8 * 3600, minSec: 60 };          // ✏️ 수정 포인트: 최대 8시간, 60초 미만이면 팝업 없음
export const SAVE = { key: 'verdant-reach-save', corruptKey: 'verdant-reach-save-corrupt', version: 1, everySec: 10 };

// ---- 맵 레이어 (src/mapgen.js 순수 계산 + render.js 그리기) ----
// ✏️ 수정 포인트: 배치 개수·여백·색·분위기 입자 전부 여기. 챕터 인덱스 0~4 = 1~5장.
// 한계: 소품 시트(manifest `props_ch<n>` = {file, cells:[{name,x,y,w,h,kind:'big'|'small'}]})가 없으면 소품 없이 그린다(경고 1회). 소품 크기 = 셀 × propScale(시트 해상도에 맞춰 조정).
// 가정: 큰 소품은 상단 띠(발 y 상한)·왼쪽(아이콘 열 아래)·오른쪽 가장자리, 하단은 HUD라 제외. 소품의 "발 자리(타원)"가 HERO_ZONE·스폰선·몬스터 동선·HUD와 겹치지 않으면 통과(상단 바 HUD 밑으로 그림이 들어가는 것만 허용).
export const MAP = {
  seed: 1203,                                                          // 배치·디테일 시드(바꾸면 모양이 달라진다)
  propScale: PIXEL,                                                    // 셀 px → 논리 px 배율. 도트 props 시트(scale 1) = 1 시트 px = PIXEL 논리 px(캐릭터 32셀과 같은 밀도)
  // 가정(960x540): 필드 넓이가 약 2.3배라 소품·디테일·분위기 입자 개수를 늘려 밀도를 비슷하게 맞췄다(배치 규칙은 그대로).
  // 가정(줌 아웃 12/04): 소품이 0.625배라 같은 띠·필드에 더 들어간다. 개수를 약 2.2~2.5배(넓이 비 1/0.625² ≈ 2.56에서 자리 부족분을 뺌)로 늘려 화면 밀도를 맞췄다.
  // 가정(도트 소품 12/04): 소품이 SPR(0.5) → PIXEL(1)로 약 2배(나무 46~58px, Rine 28px). 개수 약 0.55배·간격 약 1.7배로 같은 띠에 겹치지 않게 맞췄다.
  bigCount: 12, smallCount: 24, smallSpacing: 30, footCap: 34, tries: 120,                            // 큰/작은 소품 목표 개수, 한 개당 위치 시도 횟수(F2: 스폰 8방향·동선이 늘어 60 → 120)
  pad: 12,                                                             // 발 자리와 금지 영역(HERO_ZONE·스폰·동선) 사이 여백
  routeW: s(20),                                                          // 몬스터 동선(스폰점→Rine 중앙 선분) 폭 절반
  topFootY: [70, 84], sideFootY: [120, 520], topHide: 0.35, leftThin: { x: 140, p: 0.3 }, leftBigMax: 3,   // 12/05 백로그 6: 상단 띠 큰 소품은 상단 바(y 48)에 그림 높이의 topHide 넘게 가리면 안 됨(발 y 64~80 → 70~84(스폰선 위 유지), 큰 그림이 안 맞으면 다른 소품으로 다시 뽑음. 이전 평균 42%·최대 75% 가림). leftBigMax = 왼쪽 가장자리 큰 소품 상한, leftThin = 왼쪽 가장자리(x < 140) 작은 소품 p 비율은 안쪽으로 다시 뽑음(왼쪽 아이콘 열·보스 조작 HUD 주변 과밀)                           // 큰 소품 발 y 범위(상단 띠: 스폰선 y 104 위 / 좌우 가장자리)
  smallFootY: [110, 520],                                              // 작은 소품 발 y 범위
  bigSpacing: 50,                                                         // 큰 소품 발 사이 최소 거리
  detail: { count: 300, minSize: 1, maxSize: 3 },                      // 바닥 디테일(얼룩·점) 개수·크기
  detailY: [48, 532],                                                  // 바닥 디테일 y 범위(상단 바 아래)
  detailColors: [['#176553', '#32A07A'], ['#6B3A2C', '#9A5A3A'], ['#2F5A3A', '#6B8F3A'], ['#2B5C74', '#3E8FA8'], ['#3A2F5C', '#5C4C8C']],   // 챕터별 [어두운 점, 밝은 점]
  tint: ['20,60,40', '70,20,10', '30,40,15', '10,40,60', '25,15,50'],  // 비네트 챕터 색조(R,G,B)
  vignette: { top: 64, side: 72, alpha: 0.6 },                         // 상단·좌우 띠 두께(px)·최대 진하기(상단 띠는 상단 바 아래부터)
  ambientRect: [0, 960, 50, 530],                                      // 분위기 입자가 도는 영역 [x0,x1,y0,y1]
  // 챕터별 분위기 입자. kind: seed 떠다니는 풀씨 / butterfly 나비 / ember 올라가는 불씨 / leaf 떨어지는 낙엽 / firefly 반딧불 / drop 물방울 / spore 포자
  ambient: [
    [{ kind: 'seed', n: 16, color: '240,255,200', blend: 'source-over' }, { kind: 'butterfly', n: 6, color: '255,220,120', blend: 'source-over' }],
    [{ kind: 'ember', n: 36, color: '255,140,50', blend: 'lighter' }],
    [{ kind: 'leaf', n: 28, color: '190,130,50', blend: 'source-over' }],
    [{ kind: 'firefly', n: 16, color: '200,255,140', blend: 'lighter' }, { kind: 'drop', n: 16, color: '150,210,255', blend: 'source-over' }],
    [{ kind: 'spore', n: 32, color: '190,150,255', blend: 'lighter' }],
  ],
  maxAmbient: 56,                                                      // 입자 상한(성능)
  // ---- 스테이지별 변형 (SPEC 13장 2항): 같은 챕터 안에서 스테이지마다 배치·빈터·색조가 달라진다. 시드 = 챕터 + 스테이지(100 주기로 반복) ----
  // ✏️ 수정 포인트: stageCycle 반복 주기, clearing 빈터 기본 여백·가로/세로 흔들림(px, 넓어지기만 함 = 금지 규칙 유지), density 작은 소품 밀도 배율 범위, kindJitter 소품 종류 비율 흔들림.
  stageCycle: 100,
  // 빈터(소품 금지 사각형) = HERO_ZONE + pad + 스테이지 시드 모양. 모양 4종(wide 가로로 넓게 / tall 세로로 길게 / left·right 한쪽으로 치우침)을 시드로 고르고
  // jx·jy = 한쪽 최대 확장(px). 좌우는 가장자리 띠(60px)에서, 위는 상단 큰 소품 띠 아래에서 잘린다(넓어지기만 함 = 영웅·스폰·동선·HUD 금지 규칙 유지).
  clearing: { pad: 12, jx: 62, jy: 110, glow: 0.10, ring: 0.11 },   // glow = 빈터 바닥 밝은 얼룩 알파, ring = 빈터 가장자리 어두운 테 알파(디테일 캐시에 그림)
  density: [0.55, 1.25], kindJitter: 0.7,
  // 스테이지 시드별 구도: 큰 소품의 위쪽 띠 비율(topShare)·왼쪽 비율(leftShare) 범위, 작은 소품 무리(clusters 개수 범위, spread 반경 px, share 무리에 붙는 비율).
  compose: { topShare: [0.12, 0.6], leftShare: [0.1, 0.45], clusters: [2, 4], spread: 90, share: 0.7, detailClusters: [3, 6], detailShare: 0.65 },
  // 블록(챕터 안 1~10 = 입구, 11~20 = 깊은 곳) 분위기. 인덱스 0 = 입구, 1 = 깊은 곳. ✏️ 수정 포인트
  // tint: mode light(흰빛 덮기) / dark(챕터 tint 색 덮기), alpha [블록 첫 스테이지, 마지막 스테이지](선형). vig = 비네트 진하기·두께 배율. detail = 바닥 디테일 개수 배율.
  blockTint: [
    { mode: 'light', alpha: [0.12, 0.04], vig: 0.7, detail: 0.85 },
    { mode: 'dark', alpha: [0.18, 0.3], vig: 1.45, detail: 1.35 },
  ],
  // props: small 작은 소품 개수 배율, big 큰 소품 개수 배율, bias 소품 종류 뽑기 기울기(+ = 시트 앞쪽 칸 선호, - = 뒤쪽 칸 선호 → 입구/깊은 곳 종류 비율 반전).
  blockProps: [
    { small: 1, big: 1, bias: 0.8 },
    { small: 1.4, big: 1.3, bias: -0.8 },
  ],
  blockFade: { dur: 0.8, alpha: 0.85 },                                // 구간 전환(11·31·51… 진입) 맵 페이드(챕터 변경은 흰 플래시가 우선)
  // 대보스(10의 배수) 아레나: 빈터 추가 여백, 작은 소품 배율, 비네트 진하기·두께 배율, 바닥 룬 원(코드 데칼) 반지름·색 알파
  arena: { pad: 70, smallMul: 0.4, vignette: 0.85, vigMul: 1.6, rune: { r: 96, ry: 0.42, alpha: 0.28, ticks: 16, color: '230,255,200' } },
  stageFade: { dur: 0.4, alpha: 0.65 },                                // 스테이지 클리어 맵 전환 어두운 페이드(챕터 변경은 기존 흰 플래시)
};

// ---- 스킬 시전 연출 (Rine 시전 시트 rina_cast_bow / rina_cast_dagger, 20fps 단발 5프레임) ----
// ✏️ 수정 포인트: hit = 시전 시작 후 피해·이펙트가 나오는 시간(초). 시전 시트 길이(5/20 = 0.25초)가 이동·기본 공격 정지 시간.
// 한계: 시전 시트가 manifest에 없으면 지연 없이 즉시 발동(기존 동작). 시전 중 피격(hurt)이 오면 시전 그림은 끊기지만 효과는 예정대로 나간다.
export const CAST = { hit: 0.12, sheet: { bow: 'rina_cast_bow', dagger: 'rina_cast_dagger', greatsword: 'rina_cast_dagger' } };   // 대검 = 단검 시전 시트(레이어 모드는 몸 cast 시트 공용)

// ---- 피격 넉백·화면 흔들림 ----
// ✏️ 수정 포인트: amp = 밀려나는 거리(px), dur = 밀렸다 돌아오는 시간(초). 흔들림 끄기: SHAKE.enabled = false.
// 한계: 넉백은 그리기 위치만 옮기는 연출(판정 위치는 그대로). 흔들림은 필드 캔버스만(HUD·배너는 안 흔들림).
export const KNOCK = { mon: s(6), boss: s(2.5), monSkill: s(11), bossSkill: s(3), dur: 0.12 };
// 스킬별 흔들림 표 { amp 진폭 px, dur 초 }: 큰 스킬일수록 세고 길다. hurt = Rine 피격 짧은 흔들림(끄기: hurt.on=false). max = 진폭 상한(접근성·멀미 방지, feel.js가 자름).
// 가정(Q5 미정): 상한 5px·0.35초. 끄기 옵션 SHAKE.enabled = false(전체).
export const SHAKE = { enabled: true, dur: 0.15, bigBoss: 2, max: 5, maxDur: 0.35,
  skills: { briar_volley: { amp: 0.8, dur: 0.1 }, fern_flurry: { amp: 1, dur: 0.1 }, thorn_pierce: { amp: 2, dur: 0.16 }, shadestep: { amp: 1.5, dur: 0.12 },
    hawkeye: { amp: 1, dur: 0.12 }, gale_rain: { amp: 2.5, dur: 0.22 }, bramble_whirl: { amp: 3, dur: 0.22 }, wildheart: { amp: 2, dur: 0.18 },
    // 10A: 큰 스킬(별똥 낙하·폭풍 소용돌이)은 세게, 덩굴 그물은 약하게, 투사체·버프는 작게
    fork_shot: { amp: 0.8, dur: 0.1 }, homing_arrow: { amp: 0.8, dur: 0.1 }, dew_burst: { amp: 2, dur: 0.16 }, vine_net: { amp: 1, dur: 0.12 }, star_fall: { amp: 3, dur: 0.26 },
    echo_draw: { amp: 1, dur: 0.12 }, grove_wisp: { amp: 2, dur: 0.18 }, dew_slash: { amp: 1.5, dur: 0.12 }, venom_leaf: { amp: 1, dur: 0.1 }, boomerang_scythe: { amp: 1.5, dur: 0.12 },
    moon_cut: { amp: 2.5, dur: 0.18 }, gale_step: { amp: 1, dur: 0.12 }, mist_twin: { amp: 2, dur: 0.18 }, storm_eye: { amp: 3, dur: 0.26 },
    heavy_cleave: { amp: 2, dur: 0.16 }, earth_rend: { amp: 3.5, dur: 0.26 }, whirlwind_blade: { amp: 2.5, dur: 0.2 }, iron_stance: { amp: 1, dur: 0.12 }, forest_judgment: { amp: 4, dur: 0.3 } },   // 대검(12/05): 큰 스킬일수록 세게
  hurt: { on: true, amp: 1, dur: 0.08 } };

// ---- 스킬 이펙트 강화: 글로우(블러)·네온 링/잔상·시전 가장자리 플래시·이동기 잔상·품질 단계 (effects.js·render.js·feel.js) ----
// ✏️ 수정 포인트: 끄기 = blur / neon / trail / flash 를 false. glow[id] = 시트 이펙트 글로우 색·shadowBlur(px). neonIds = 네온 링/잔상이 붙는 큰 스킬.
// 한계: ctx.filter(blur)는 비싸서 동시에 maxBlur개 이펙트까지만, 네온 shadowBlur는 maxNeon개까지만 쓴다. 품질 low에서는 blur·잔상을 끈다(네온·흔들림은 유지).
// 가정: 프레임 시간 이동 평균이 quality.downMs를 넘으면 low, upMs 아래로 내려오면 high(사이 구간은 유지 = 떨림 방지).
// 도트 격자 이펙트(12/05 백로그 6, src/pxdraw.js): cell = 격자 칸(논리 px, 1080p에서 4×4 버퍼 px), steps = 반투명 알파 단계 수(계단식), dither = 이 알파 미만은 체커 디더.
// halo = 시트 글로우(옛 shadowBlur 네온) 대신 칸 크기만큼 4방향으로 겹쳐 찍는 가산 테두리 알파. ✏️ 수정 포인트
export const PXFX = { cell: 2, steps: 3, dither: 0.34, halo: 0.35 };
// 가정(12/05): 블러 겹쳐 그리기(blur)는 도트 화풍과 맞지 않아 기본 끔(테스트·설정 호환용 플래그는 유지). 네온(neon)은 shadowBlur 대신 도트 테두리·격자 링으로 그린다.
export const SKILL_FX = { blur: false, neon: true, trail: true, flash: true, maxBlur: 3, maxNeon: 8, blurPx: 4, blurAlpha: 0.55,
  glow: { briar_volley: { color: '#B6FF3B', blur: 8 }, thorn_pierce: { color: '#B6FF3B', blur: 12 }, gale_rain: { color: '#7FE3FF', blur: 14 }, hawkeye: { color: '#FFB02E', blur: 10 },
    fern_flurry: { color: '#8DE07A', blur: 8 }, shadestep: { color: '#B48CFF', blur: 10 }, bramble_whirl: { color: '#9BE22D', blur: 14 }, wildheart: { color: '#2CE8F5', blur: 12 },
    fork_shot: { color: '#B6FF3B', blur: 8 }, homing_arrow: { color: '#7FE3FF', blur: 10 }, dew_burst: { color: '#9FE8FF', blur: 12 }, vine_net: { color: '#6FD25A', blur: 10 }, star_fall: { color: '#FFE27A', blur: 14 },
    echo_draw: { color: '#C9A8FF', blur: 10 }, grove_wisp: { color: '#8CFFB4', blur: 12 }, dew_slash: { color: '#9FE8FF', blur: 10 }, venom_leaf: { color: '#7CFF4F', blur: 8 }, boomerang_scythe: { color: '#D8E6F0', blur: 10 },
    moon_cut: { color: '#9AB8FF', blur: 12 }, gale_step: { color: '#8CFFD0', blur: 10 }, mist_twin: { color: '#C8D2E0', blur: 10 }, storm_eye: { color: '#7FD8FF', blur: 14 },
    heavy_cleave: { color: '#B6FF3B', blur: 10 }, earth_rend: { color: '#C9A06A', blur: 12 }, whirlwind_blade: { color: '#2CE8F5', blur: 12 }, iron_stance: { color: '#B8C8E0', blur: 10 }, forest_judgment: { color: '#B6FF3B', blur: 16 } },
  neonIds: ['gale_rain', 'bramble_whirl', 'thorn_pierce', 'star_fall', 'storm_eye'], neonFx: { life: 0.45, width: 3, grow: 1.6 },
  // 색 변형(기존 시트 재사용, 10A): 스킬 id → { id 시트, filter 캔버스 필터(색 바꾸기), scale 크기 배율 }. null = 시전 지점 시트 없음(투사체·장판·소환체가 자기 이펙트를 냄).
  // ✏️ 수정 포인트: 색(hue-rotate 각도 등). 한계: ctx.filter라 아주 오래된 브라우저(사파리 구버전)는 원래 색으로 보인다.
  variant: { fork_shot: { id: 'fx_skill_briar_volley' }, moon_cut: { id: 'fx_skill_shadestep', filter: 'hue-rotate(-75deg) saturate(1.5) brightness(1.15)' },
    echo_draw: { id: 'fx_skill_hawkeye', filter: 'hue-rotate(215deg) saturate(1.3)' }, gale_step: { id: 'fx_skill_wildheart', filter: 'hue-rotate(-45deg) saturate(1.2) brightness(1.1)' },
    mist_twin: { id: 'fx_skill_shadestep', filter: 'grayscale(1) brightness(1.7)' }, dew_burst: null, homing_arrow: null, vine_net: null, star_fall: null, grove_wisp: null,
    venom_leaf: null, boomerang_scythe: null, storm_eye: null,
    earth_rend: null, forest_judgment: null, iron_stance: null },   // 대검: 땅·낙뢰는 지점 시트를 자기가(rain+points) 내고, 철벽 자세는 영웅을 따라다니는 루프 시트를 따로 낸다(combat.js)
  zoneFade: 0.25, wispSize: 24 * PIXEL, wispHover: s(26), twinAlpha: 0.5,           // 장판 끝 페이드(초)·정령 표시 크기·떠 있는 높이(px)·분신 알파
  edge: { dur: 0.3, alpha: 0.22, width: 90 },                         // 시전 순간 화면 가장자리 색 플래시(스킬 글로우 색)
  trailFx: { n: 4, life: 0.32, alpha: 0.45 },                           // 그늘 걸음 잔상: 이전 위치 → 도착 사이 반투명 복제 n개
  quality: { downMs: 26, upMs: 19, ema: 0.08 } };

// ---- 소환 연출 (overlay 캔버스, src/summonfx.js). 등급 → 강도 표. 장비 D~SS, 스킬 카드 b~sss, 펫 d~a, 9단계 아바타 카드도 같은 등급 글자를 쓰면 이 표를 그대로 탄다 ----
// ✏️ 수정 포인트: enabled=false면 연출 없이 바로 끝(결과는 토스트 요약). gather = 빛이 모이는 시간, burst = 개봉 폭발 시간, perCard = 10회 카드당 뒤집기 간격, dur = 1회(또는 10회 마지막 강조 카드) 전체 길이.
// 표 칸: color 빛 색, glow 카드 테두리 발광(shadowBlur), parts 입자 수, rays 방사형 광선 수, pillar 빛기둥, flash 흰 플래시 최대 알파, shake 진동 px, ring 네온 링 수, vignette 배경 어둡게 알파, blink 테두리 깜빡임, text 결과 문구.
// 가정(Q4 미정): S 이상 = "화려" 기준. 한계: 연출은 결과가 정해진 뒤 보여 주기만 한다(확률·재화 무관).
// 50회(E2): perCardMany = 10장 초과일 때 카드당 간격(등급 낮은 순, 49장 × 0.04 ≈ 2초), card50 = 10열×5행 작은 격자, summary = 등급별 개수 요약 띠 y(격자 위).
// card1.top = 1회 카드 위 y(Rine 위로 올림), avoidPad = Rine와 겹치면 옆으로 비켜 설 때 간격. hold = 공개가 끝나도 카드를 남겨 두고 클릭·Esc·스페이스로 닫기.
export const SUMMON_FX = { enabled: true, gather: 0.4, burst: 0.3, perCard: 0.25, perCardMany: 0.04, flip: 0.15, maxParts: 160,
  // sheets = pixelfx 시트(design/export/pixelfx, docs/PIXELFX-MAP.md): 등급 rank → 개봉 폭발·빛기둥 시트 id(null = 예전 그라데이션), scale = 정수 확대(논리 px/시트 px).
  sheets: { scale: 2, burst: [null, null, 'fx_summon_burst_b', 'fx_summon_burst_b', 'fx_summon_burst_s', 'fx_summon_burst_ss', 'fx_summon_burst_ss'], beam: [null, null, null, null, 'fx_summon_beam_s', 'fx_summon_beam_ss', 'fx_summon_beam_ss'] },
  card1: { w: 140, h: 188, top: 74 }, avoidPad: 16, card10: { w: 104, h: 138, gap: 14, cols: 5 }, card50: { w: 84, h: 78, gap: 5, cols: 10, top: 114 }, summary: { y: 96, size: 17 },
  grades: {
    D:   { rank: 0, color: '#FFFFFF', dur: 1.2, glow: 0,  parts: 10,  rays: 0,  pillar: 0, flash: 0,    shake: 0, ring: 0, vignette: 0,    blink: false, text: '' },
    C:   { rank: 1, color: '#7CF29A', dur: 1.2, glow: 4,  parts: 14,  rays: 0,  pillar: 0, flash: 0,    shake: 0, ring: 0, vignette: 0,    blink: false, text: '' },
    B:   { rank: 2, color: '#4FA7D8', dur: 1.3, glow: 12, parts: 26,  rays: 6,  pillar: 0, flash: 0,    shake: 0, ring: 0, vignette: 0,    blink: false, text: '' },
    A:   { rank: 3, color: '#2CE8F5', dur: 1.4, glow: 16, parts: 34,  rays: 8,  pillar: 0, flash: 0.2,  shake: 0, ring: 0, vignette: 0,    blink: false, text: 'A급 획득!' },
    S:   { rank: 4, color: '#FFCD4B', dur: 1.7, glow: 22, parts: 70,  rays: 12, pillar: 1, flash: 0.6,  shake: 2, ring: 0, vignette: 0.3,  blink: true,  text: 'S급 획득!' },
    SS:  { rank: 5, color: '#B6FF3B', dur: 2.0, glow: 26, parts: 100, rays: 16, pillar: 1, flash: 0.75, shake: 3, ring: 1, vignette: 0.55, blink: true,  text: 'SS급 획득!' },
    SSS: { rank: 6, color: '#E8FF9A', dur: 2.2, glow: 32, parts: 140, rays: 24, pillar: 1, flash: 0.9,  shake: 4, ring: 2, vignette: 0.7,  blink: true,  text: 'SSS급 획득!' },
  } };

// ---- 버프 표시: stat → 링 색(R,G,B)·HUD 아이콘 ----
// ✏️ 수정 포인트: 링 색·크기. 한계: 아이콘은 같은 stat의 스킬 아이콘 `skill_<id>`를 쓴다(버프 스킬이 늘면 BUFF_VIEW.stat만 추가).
export const BUFF_VIEW = { colors: { atk: '255,150,40', crit: '255,240,170', aspd: '60,220,210', echo: '200,170,255', move: '140,255,200', guard: '184,200,224' }, endSec: 1, ring: { rx: s(24), ry: s(9), step: s(4) } };
