// stage.js — 스테이지 곡선(HP·공격·XP·회피·보상·골드 GOLD_ANCHORS), 10스테이지 구간(블록) 몬스터 구성(BLOCK_COMP)·엘리트(ELITE), 몬스터·보스 생성, 처치·클리어·사망 처리, 스테이지 선택·반복 사냥(지난 스테이지 = 보스 없음, E1). (SPEC 4-1)
// 스폰(F2): 상·하·좌·우 + 네 모서리(SPAWN.dirs), 블록별 방향 가중치(SPAWN.blockDirs)·스테이지 좌우 기울기·직전 방향 감쇠, 다른 몬스터·Rine와 최소 간격(재시도).
// 한계: 스폰 뒤에는 겹침 방지(밀어내기)가 없다(같은 Rine에게 모이면 겹칠 수 있음). 장비 상자 보상은 3단계. 101 이후 수치는 막기용 단순식.
import { SHAKE, SPAWN, SPAWN_DIRS, HUD_RECTS, KILLS_PER_STAGE, HP_ANCHORS, ATK_ANCHORS, XP_ANCHORS, GROWTH, BOSS_MULT, MINI_BOSS_MULT, MINI_BOSS, SIZE, SPR, DMG_TEXT, BOSS, GOLD_ANCHORS, GOLD_G, MON, BOSSES, BOSS_ALT, BOSS_ALT_SEED, EVA_CAP_STAGE, BLOCK_COMP, ELITE, STONE_K, PANEL_ZONE, DEATH } from './data.js';
import { addXp, heroStats } from './hero.js';
import { playFx, pushText } from './effects.js';
import { animMeta, warnOnce } from './assets.js';
import { footOf } from './move.js';
import { startShake } from './feel.js';
import { startIntro, stepOverlay, introFrozen, queueStageBanner } from './overlay.js';
import { bumpMission } from './missions.js';
import { rollDrops, dropKind, spawnDrops, weaponMix } from './drops.js';
import { lootMul } from './items.js';
import { KO, bossName, chapterName, formatNum, monName } from './i18n.js';
import { updateVault, vaultBossKilled, vaultHeroDied, rollTicket } from './vault.js';   // 보물 던전(12/05): 던전 중에는 이 파일의 스테이지 진행·처치·사망 처리를 건너뛴다

// anchors = [[스테이지, 값], ...] 오름차순. mode 'log' = 로그 보간, 'step' = 계단. g = 마지막 앵커 이후 증가율.
export function interpAnchors(anchors, s, mode, g = 1) {
  const last = anchors[anchors.length - 1];
  if (s > last[0]) return Math.max(1, Math.round(last[1] * Math.pow(g, s - last[0])));
  if (s <= anchors[0][0]) return anchors[0][1];
  let i = 0;
  while (i + 1 < anchors.length && anchors[i + 1][0] <= s) i++;
  const [s0, v0] = anchors[i];
  if (mode === 'step' || s === s0) return v0;
  const [s1, v1] = anchors[i + 1];
  return Math.round(Math.exp(Math.log(v0) + (Math.log(v1) - Math.log(v0)) * (s - s0) / (s1 - s0)));
}

export const monsterHp = (s) => interpAnchors(HP_ANCHORS, s, 'log', GROWTH.hp);
export const monsterAtk = (s) => interpAnchors(ATK_ANCHORS, s, 'step', GROWTH.atk);
export const monsterXp = (s) => interpAnchors(XP_ANCHORS, s, 'step', GROWTH.xp);
export const monsterEva = (s) => Math.min(s, EVA_CAP_STAGE);            // 가정: 101 이후 100 고정
export const isBoss = (s) => s % 10 === 0;
export const bossMult = (s) => (isBoss(s) ? BOSS_MULT.find(([lo]) => s >= lo)[1] : MINI_BOSS_MULT);   // isBoss = 10의 배수(대보스)
export const chapterOf = (s) => Math.floor((Math.max(1, Number.isFinite(s) ? s : 1) - 1) / 20) % 5;   // 3차 QA: 0 이하·NaN 방어(챕터 -1/NaN → 배경 입자 오류)
export const chapterChanged = (prev, next) => chapterOf(prev) !== chapterOf(next);   // 스테이지 prev → next 사이에 챕터(배경)가 바뀌는가
// 보스는 챕터 번호대로(1장 이끼등 골렘 … 5장 어둠갓 왕, chapterOf = 타일 tile_ch*와 같은 계산). 챕터 안 두 번째 보스(20·40…)는 이름 뒤에 ' II'. 101 이후는 '태고의 ' 접두사. 이름은 i18n.js(한글).
// 한계: 소형 보스도 같은 챕터 보스 그림·이름을 쓴다(II 표기는 20의 배수만). 가정: 101 이후 챕터는 1장부터 반복.
// 대보스 변형(12/05, data.js BOSS_ALT): 10의 배수만 후보 = [챕터 보스, 그 챕터 변형…] 중 시드 해시로 1종(같은 스테이지 = 늘 같은 보스). 소형 보스는 챕터 보스.
const hash32 = (a, b) => { let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b, 0xc2b2ae35)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; return (h ^ (h >>> 12)) >>> 0; };
export const bossPool = (s) => { const ch = chapterOf(s); return [BOSSES[ch], ...BOSS_ALT.filter((b) => b.chapters.includes(ch))]; };
export const bossDef = (s, seed = BOSS_ALT_SEED) => { const p = bossPool(s); return isBoss(s) && p.length > 1 ? p[hash32(seed, s) % p.length] : p[0]; };
// ' II'는 같은 보스가 챕터 안에서 두 번째로 나올 때만(20의 배수이고 직전 대보스(s-10)도 같은 보스).
export const bossInfo = (s) => {
  const b = bossDef(s);
  return { id: b.id, name: (s > 100 ? KO.ui.ancient : '') + bossName(b.id) + (s % 20 === 0 && bossDef(s - 10).id === b.id ? KO.ui.second : ''), pattern: b.pattern || null };
};

export const killGold = (s) => interpAnchors(GOLD_ANCHORS, s, 'log', GOLD_G);
// elite = 정예 몬스터: 골드만 ×ELITE.gold(강화석·XP는 그대로).
export function killReward(s, elite = false) {
  return { gold: killGold(s) * (elite ? ELITE.gold : 1), stones: Math.ceil(s * STONE_K.k), gems: 0, xp: monsterXp(s) };
}

// ---- 10스테이지 구간(블록) 몬스터 구성 (순수, data.js BLOCK_COMP) ----
export const blockOf = (s) => Math.floor((Math.max(1, Math.floor(s) || 1) - 1) / 10) % BLOCK_COMP.length;   // 0~9 (101 → 0 반복)
export const blockNo = (s) => blockOf(s) + 1;                                                               // 화면 "구간 n"
export const blockComp = (s) => BLOCK_COMP[blockOf(s)];
export const blockChanged = (prev, next) => blockOf(prev) !== blockOf(next);                                // prev → next 사이에 구간이 바뀌는가
export const blockMainName = (s) => monName('mon_' + blockComp(s).main);
// 가중치 표에서 몬스터 id('mon_*')를 하나 뽑는다. rng = 0~1 난수.
export function pickMonster(s, rng = Math.random) {
  const mix = blockComp(s).mix; let r = rng() * mix.reduce((a, [, w]) => a + w, 0);
  for (const [id, w] of mix) { r -= w; if (r < 0) return 'mon_' + id; }
  return 'mon_' + mix[mix.length - 1][0];
}
// 블록 몬스터 1마리 공격력: 동시 수가 늘어난 만큼 나눠(× MON.max / max) 전체 받는 피해를 블록 1 기준과 비슷하게 유지한다(최소 1).
// 가정: 동시 4~5마리를 그대로 두면 시뮬에서 Lv15 S50 클리어가 372s → 976s로 늘어(사망 반복) 개별 공격력을 낮췄다. 몬스터 수가 많아 보이는 변화만 남긴다.
export const blockAtk = (s) => Math.max(1, Math.round(monsterAtk(s) * MON.max / blockComp(s).max));
// 엘리트 판정: 블록 ELITE.fromBlock 이상 + 확률 + 동시 상한(alive = 지금 살아 있는 엘리트 수).
export const eliteAllowed = (s) => blockNo(s) >= ELITE.fromBlock;
export const rollElite = (s, rng = Math.random, alive = 0) => eliteAllowed(s) && alive < ELITE.maxAlive && rng() < ELITE.chance;
export function bossReward(s) {
  const r = killReward(s);
  if (!isBoss(s)) return { gold: r.gold * MINI_BOSS.goldMult, stones: r.stones * MINI_BOSS.stoneMult, gems: MINI_BOSS.gemBase + s, xp: r.xp * MINI_BOSS.xpMult };
  return { gold: r.gold * BOSS.goldMult, stones: r.stones * BOSS.stoneMult, gems: BOSS.gemBase + s, xp: r.xp * BOSS.xpMult };
}

const pop = (world, x, y, txt, color) => pushText(world.texts, x, y, txt, color);   // 겹치면 위로 쌓기(effects.js pushText)

// ---- 스폰 방향(순수 함수, F2) — 표는 data.js SPAWN ----
const LEFTISH = ['left', 'tl', 'bl'], RIGHTISH = ['right', 'tr', 'br'];
// 스테이지 s의 방향 가중치(SPAWN_DIRS 순서 배열). 블록 표(blockDirs) × 스테이지 좌우 기울기(lean) × 직전 방향 감쇠(repeatMul).
// 가정: 직전 방향은 0이 아니라 ×repeatMul(날개 블록처럼 모서리 위주인 표도 그대로 살리되 연달아 같은 곳에 몰리지 않게).
// panel = 탭 패널이 열림(12/05): 오른쪽 방향(right·tr·br)은 0.
export function spawnWeights(s = 1, last = null, panel = false) {
  const k = 1 - (2 * ((Math.max(1, Math.floor(s) || 1) - 1) % 10)) / 9;     // 블록 안 1번째 = +1(왼쪽), 10번째 = -1(오른쪽)
  return SPAWN_DIRS.map((d, i) => (panel && RIGHTISH.includes(d) ? 0 : SPAWN.blockDirs[blockOf(s)][i] * (LEFTISH.includes(d) ? 1 + SPAWN.lean * k : RIGHTISH.includes(d) ? 1 - SPAWN.lean * k : 1) * (d === last ? SPAWN.repeatMul : 1)));
}
export function pickDir(weights, rng = Math.random) {
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return SPAWN_DIRS[i]; }
  return SPAWN_DIRS[weights.length - 1];
}
// 방향 dir의 사각형 하나를 골라 그 안의 한 점(발 위치).
// xMax = 패널이 열렸을 때 x 상한(12/05): 그 왼쪽에 걸친 사각형만 쓰고 x를 자른다.
export function pointIn(dir, rng = Math.random, xMax = Infinity) {
  const all = SPAWN.dirs[dir], ok = all.filter((r) => r[0] <= xMax), rs = ok.length ? ok : all, [x0, x1, y0, y1] = rs[Math.min(rs.length - 1, Math.floor(rng() * rs.length))];
  return { x: Math.min(xMax, x0 + rng() * (x1 - x0)), y: y0 + rng() * (y1 - y0) };
}
// 스폰 위치: 방향을 고르고(spawnWeights) 그 방향 안에서 tries번까지 다른 개체(others)와 minGap, Rine(hero)와 heroGap 이상 떨어진 점을 찾는다.
// 다 실패하면 후보 중 가장 여유 있는 점(간격 부족분이 가장 작은 점). 반환 { x, y, dir }. rng는 0~1 난수 함수.
export function spawnPoint(rng = Math.random, s = 1, last = null, others = [], hero = null, panel = false) {
  const dir = pickDir(spawnWeights(s, last, panel), rng);
  let best = null, bestLack = Infinity;
  for (let i = 0; i < SPAWN.tries; i++) {
    const p = pointIn(dir, rng, panel ? PANEL_ZONE.spawnX : Infinity);
    const lack = Math.max(0, ...others.map((o) => SPAWN.minGap - Math.hypot(o.x - p.x, o.y - p.y)), hero ? SPAWN.heroGap - Math.hypot(hero.x - p.x, hero.y - p.y) : 0);
    if (lack < bestLack) { best = p; bestLack = lack; }
    if (lack <= 0) break;
  }
  return { x: best.x, y: best.y, dir };
}
// 개체 그림 사각형(발 기준 x,y, 높이 h, 정사각 가정) → [x0, x1, y0, y1]. HUD 영역(논리 px)과 겹치는지 검사한다.
export const spriteRect = (x, y, h) => [x - h / 2, x + h / 2, y - h, y];
export function hitsHud(rect, bossGauge = false) {
  return Object.entries(HUD_RECTS).some(([k, [a, b, c, d]]) => (k !== 'boss' || bossGauge) && rect[0] < b && rect[1] > a && rect[2] < d && rect[3] > c);
}

// 몬스터 1마리: 종류 = 블록 가중치(pickMonster), 엘리트면 HP ×ELITE.hp·크기 ×ELITE.scale. spd = 블록 이동 속도 배율, born = 등장 시각(이름표 표시용).
function spawnMonster(state, world, rng = Math.random) {
  const s = state.stage.current, c = blockComp(s);
  const { x, y, dir } = spawnPoint(rng, s, world.spawnDir, world.monsters, world.hero.dead ? null : world.hero, !!world.panelOpen);
  world.spawnDir = dir;                                                    // 다음 스폰은 이 방향을 덜 고른다(repeatMul)
  const id = pickMonster(s, rng), elite = rollElite(s, rng, world.monsters.filter((m) => m.elite).length);
  const hp = monsterHp(s) * (elite ? ELITE.hp : 1);
  world.monsters.push({ x, y, hp, maxHp: hp, atk: blockAtk(s), eva: monsterEva(s), id, elite, spd: c.spd * SPAWN.spd[dir], dir, born: world.t, atkTimer: MON.atkGap, flash: 0, boss: false, face: x > world.hero.x ? -1 : 1, ph: rng() * 10 });   // ph: 걷기·호버 위상(모두 같은 박자로 튀지 않게), face: 처음부터 Rine 쪽
}

function spawnBoss(state, world) {
  const s = state.stage.current, hp = monsterHp(s) * bossMult(s), info = bossInfo(s);
  world.boss = { x: world.panelOpen ? PANEL_ZONE.bossX : SPAWN.bossX, y: SPAWN.bossY, hp, maxHp: hp, atk: Math.max(monsterAtk(s) * BOSS.atkMult, isBoss(s) ? 0 : MINI_BOSS.minAtk), eva: monsterEva(s), size: isBoss(s) ? SIZE.boss : MINI_BOSS.size, id: info.id, name: info.name, pattern: isBoss(s) ? info.pattern : null, atkTimer: 0, patTimer: BOSS.interval, pat: 0, flash: 0, boss: true };
}

// 스폰 관리: 일반 = 블록별 동시 수(BLOCK_COMP max)·간격(gap)·(처치+생존)<KILLS_PER_STAGE, 보스 = 1마리. rng = 종류·엘리트·위치 난수(테스트·검증에서 주입).
export function updateStage(state, world, dt, rng = Math.random) {
  if (world.vault) { updateVault(state, world, dt); return; }              // 보물 던전: 일반 스폰·스테이지 진행 없음(vault.js)
  stepOverlay(world, dt);                                                  // 보스 경고·배너 진행(Rine 사망 중에도 흘러감)
  if (world.hero.dead) return;
  const st = state.stage;
  if (world.retreat) {                                                     // 자동 후퇴 반복 사냥(12/05): 시간이 다 되면 최고 스테이지로 재도전(자동 진행 켜짐일 때만, 사용자가 옮겼으면 취소)
    if (!isFarm(state) || st.current !== retreatStage(state)) world.retreat = null;
    else if ((world.retreat.t -= dt) <= 0) { world.retreat = null; if (state.autoBoss) goBest(state, world); }
  }
  if (st.inBoss) { if (!world.boss && !introFrozen(world.intro)) spawnBoss(state, world); return; }   // 경고 연출 동안은 보스를 내보내지 않는다(불시에 맞지 않게)
  if (state.autoBoss && canChallengeBoss(state)) { enterBoss(state, world); return; }       // 게이트 대기 중 자동 도전을 켠 경우
  world.spawnTimer -= dt;
  // 게이트(보스 도전 대기)·반복 사냥(지난 스테이지) 중에는 처치 수와 무관하게 계속 파밍한다.
  const c = blockComp(st.current);
  if (world.spawnTimer <= 0 && world.monsters.length < c.max && (isFarm(state) || canChallengeBoss(state) || st.kills + world.monsters.length < KILLS_PER_STAGE)) {
    spawnMonster(state, world, rng);
    world.spawnTimer = c.gap;
  }
}

export function clearField(world) { world.monsters = []; world.boss = null; world.projectiles = []; world.telegraphs = []; world.timers = []; world.zones = []; world.summons = []; }   // 장판·소환체(10A)도 정리

// HP 가득 회복. fx = true면 Rine 발 위치에 바닥형 fx_heal(부활 직후·스테이지 클리어만, 보스 진입은 제외). 한계: 시트가 없으면 파티클 없이 생략하고 경고 1회.
export function healHero(state, world, fx = false) {
  world.hero.maxHp = world.hero.hp = heroStats(state, world).maxHp;
  if (!fx) return;
  if (animMeta('fx_heal')) { const f = footOf(world.hero); playFx(world, 'heal', f.x, f.y); } else warnOnce('fx_heal', '회복 이펙트 시트(fx_heal) 없음 → 생략');
}

// 몬스터·보스 처치: 보상 지급 + 팝업 + 처치 수/스테이지 진행.
export function killEnemy(state, world, m) {
  if (world.vault) { if (m.boss) vaultBossKilled(state, world, m); return; }   // 보물 던전: 층 보상·진행은 vault.js(스테이지·처치 수·미션 변화 없음)
  const st = state.stage, s = st.current, r0 = m.boss ? bossReward(s) : killReward(s, m.elite), lm = lootMul(state), r = { ...r0, gold: Math.floor(r0.gold * lm) };   // 골드 = 처치 보상 × lootMul(세트·옵션 drop, 12/05 백로그 6)
  state.cur.gold += r.gold; state.cur.gems += r.gems;                     // 강화석·장비·속성 재료는 필드 드랍으로 떨어져 잠시 뒤 자동 획득(drops.js, 12/05)
  spawnDrops(state, world, [...(r.stones ? [{ kind: 'stone', n: r.stones }] : []), ...rollDrops(s, dropKind(s, m), Math.random, lm, weaponMix(state))], m.x, m.y);
  if (rollTicket(state, dropKind(s, m))) pop(world, world.hero.x, world.hero.y - 100 * SPR, '보물 던전 입장권 +1', '#FFCD4B');   // 12/05 보물 던전 입장권(하루 보너스 상한)
  const up = addXp(state, r.xp);
  bumpMission(state, m.boss ? 'boss' : 'kill'); bumpMission(state, 'gold', r.gold);   // 일일 미션: 소형·대보스 모두 '보스'
  // 큰 수는 약어(formatNum: 1.50K·2.30M). 가정: 강화석 줄을 골드 줄 바로 위(글자 DMG_TEXT.size + 2px)로 올려 겹치지 않게 했다(이전엔 x+14·y-14로 반쯤 겹쳐 "+1 강화석"이 골드 숫자를 가렸다).
  pop(world, m.x, m.y - 40 * SPR, `+${formatNum(r.gold)} ${KO.ui.gold}`, '#FFCD4B');
  if (r.gems) pop(world, m.x, m.y - 40 * SPR - DMG_TEXT.size - 2, `+${formatNum(r.gems)} ${KO.ui.gem}`, '#B6FF3B');
  if (up) pop(world, world.hero.x, world.hero.y - 80 * SPR, `${KO.ui.levelUp} +${up * 50} ${KO.ui.gem}`, '#B6FF3B');
  playFx(world, 'item', m.x, m.y - 24 * SPR);                         // 전리품 획득
  if (m.boss && m.size >= SIZE.boss) startShake(world, SHAKE.bigBoss);   // 대보스 사망: 약한 흔들림
  if (m.elite) { startShake(world, ELITE.shake.amp, ELITE.shake.dur); playFx(world, 'levelup', m.x, m.y); }   // 정예 처치: 약한 흔들림 + 금빛 고리(fx_levelup 재사용, 바닥형 = 발 위치)
  if (m.boss) playFx(world, 'explode', m.x, m.y - (m.size || SIZE.boss) / 2);   // 보스 사망: 몸 중심에 폭발(fx_explode 192셀)
  else playFx(world, 'die', m.x, m.y - 24 * SPR);                      // 일반 몬스터 사망(fx_die)
  if (up) playFx(world, 'levelup', world.hero.x, world.hero.y + 6 * SPR);   // 바닥형: 발 위치
  if (up || m.boss) world.pet.cheerT = 0;                                // 레벨업·보스 처치: 펫 응원 시트
  if (m.boss) { world.boss = null; world.telegraphs = []; world.projectiles = world.projectiles.filter((p) => p.team !== 'enemy'); }   // 12/05: 보스가 죽으면 남은 예고 원·탄환도 사라진다(죽은 뒤 내려찍기에 맞아 첫 도전이 패배로 기록되던 문제)
  else { world.monsters = world.monsters.filter((x) => x !== m); const h = world.hero; if (!h.dead && h.maxHp) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * DEATH.killHeal); }   // 처치 회복(12/05, 일반·정예만)
  // killRate: 최근 60초 처치 수 / 60 (0.05~1.0). 가정: 접속 직후엔 표본이 부족하므로 첫 처치 이후 60초가 지나 창이 찬 뒤에만 저장값을 덮어쓴다.
  if (world.killStart == null) world.killStart = world.t;
  if (m.boss) { advance(state, world); return; }                         // 가정: killRate는 일반 몬스터만 센다(오프라인 보상이 몬스터 보상으로 계산되므로)
  world.killTimes.push(world.t);
  world.killTimes = world.killTimes.filter((t) => world.t - t <= 60);
  if (world.t - world.killStart >= 60) state.killRate = Math.min(1, Math.max(0.05, world.killTimes.length / 60));
  if (isFarm(state)) return;                                             // 반복 사냥(지난 스테이지): 처치 수를 세지 않고 보스도 없다
  st.kills = Math.min(st.kills + 1, KILLS_PER_STAGE);                    // 게이트 파밍 중에도 가득 차면 멈춤
  if (killOutcome(state) === 'boss') enterBoss(state, world);
}

// ---- 보스 도전 게이트(순수 함수, SPEC 4-1) ----
// 매 스테이지: 최고 스테이지(반복 사냥 아님)에서 처치 수를 채웠고 보스전이 아닐 때 도전 가능.
export const canChallengeBoss = (state) => !state.stage.inBoss && !isFarm(state) && state.stage.kills >= KILLS_PER_STAGE;
// [보스 도전] 버튼 표시: 20처치를 채웠고 자동 도전이 꺼져 있을 때만(처치 진행 바가 있으니 비활성 상태는 숨김). 자동 ON이면 곧바로 진입하므로 버튼이 필요 없다.
export const challengeVisible = (state) => !state.autoBoss && canChallengeBoss(state);
// 처치 수 갱신 직후의 다음 동작: 'none'(계속 사냥) | 'gate'(자동 도전 OFF → 파밍하며 버튼 대기) | 'boss'(보스 진입).
export function killOutcome(state) {
  if (isFarm(state) || state.stage.kills < KILLS_PER_STAGE) return 'none';
  return state.autoBoss ? 'boss' : 'gate';
}
// 같은 스테이지의 보스전 시작.
// short = 사망 후 자동 재도전(경고 연출을 짧게). 자동 진입·버튼·재도전이 모두 여기로 오므로 연출도 여기서 시작한다.
function enterBoss(state, world, short = false) {
  const st = state.stage; st.inBoss = true; st.bossRetry = false; st.kills = 0;
  clearField(world); world.spawnTimer = 0.4; healHero(state, world);
  startIntro(world, isBoss(st.current), bossInfo(st.current).name, short);
}
// [보스 도전] 버튼: 조건을 만족하면 즉시 보스 진입(true).
export function challengeBoss(state, world) {
  if (!canChallengeBoss(state)) return false;
  enterBoss(state, world); return true;
}

// ---- 스테이지 선택·반복 사냥(E1, 순수 규칙 + selectStage) ----
// 지난 스테이지(current < best) = 반복 사냥: 보스 없음, 몬스터가 끝없이 나오고 처치 수를 세지 않는다(스테이지 고정). 보상은 그 스테이지 곡선 그대로(killReward).
// 가정: best = 지금까지 도달한 가장 높은 스테이지(아직 보스를 못 깬 도전 스테이지). best 미만 = 클리어함 → 선택 가능, best = 도전 중(선택 가능), best 초과 = 잠김.
export const isFarm = (state) => state.stage.current < state.stage.best;
// HUD 모드: 'boss' 보스전 | 'farm' 지난 스테이지 반복 사냥(토글 무관) | 'progress' 최고 스테이지 + 자동 진행 켜짐 | 'repeat' 최고 스테이지 + 자동 진행 꺼짐(반복 사냥, 20처치 후 [보스 도전] 버튼)
export const huntMode = (state) => (state.stage.inBoss ? 'boss' : isFarm(state) ? 'farm' : state.autoBoss ? 'progress' : 'repeat');
// 처치 바 표시(순수): { mode, text, fill 0~1, inf = ∞ 아이콘 }
export function killBarView(state) {
  const mode = huntMode(state), N = KILLS_PER_STAGE, k = Math.min(state.stage.kills, N);
  if (mode === 'boss') return { mode, text: KO.ui.boss, fill: 1, inf: false };
  if (mode === 'farm') return { mode, text: KO.ui.repeat, fill: 1, inf: true };
  if (mode === 'repeat') return { mode, text: `${KO.ui.repeat} · ${k >= N ? KO.ui.bossReady : KO.ui.kills(k, N)}`, fill: k / N, inf: true };
  return { mode, text: KO.ui.kills(k, N), fill: k / N, inf: false };
}
export const canSelectStage = (state, n) => stageCell(state, n) !== 'lock';
// 스테이지 선택 패널 칸 상태(순수, F1): 'clear' 클리어함(n < best, 반복 사냥) | 'top' 진행 중인 최고 스테이지(n = best) | 'lock' 그 이후·잘못된 값(선택 불가).
export const stageCell = (state, n) => (!Number.isInteger(n) || n < 1 || n > state.stage.best ? 'lock' : n === state.stage.best ? 'top' : 'clear');
// 챕터 a~a+19 중 클리어한 스테이지 수(패널 제목 표시용).
export const chapterClears = (state, a) => Math.max(0, Math.min(20, state.stage.best - a));

// ---- [보스 도전] 버튼(순수 함수). 12/06: [스테이지 도전](최고 스테이지로 복귀) 버튼은 제거 — 복귀는 스테이지 선택 패널의 최고 칸 ----
// 반환 { show, act: 'boss'(보스 도전) | null(비활성), label, sub, blink }. 자동 진행 OFF + 최고 스테이지에서만 표시(20/20 전엔 회색 "처치 n/20").
export function challengeView(state) {
  const st = state.stage, off = { show: false, act: null, label: '', sub: '', blink: false };
  if (st.inBoss || isFarm(state) || state.autoBoss) return off;
  const ready = canChallengeBoss(state);
  return { show: true, act: ready ? 'boss' : null, label: KO.ui.bossChallenge, sub: ready ? KO.ui.bossReady : KO.ui.kills(Math.min(st.kills, KILLS_PER_STAGE), KILLS_PER_STAGE), blink: ready };
}
// 최고 스테이지로 복귀(자동 후퇴 종료용): 처치 0/20부터. 이미 최고 스테이지(보스전 아님)면 false.
export const goBest = (state, world) => selectStage(state, world, state.stage.best);
// 버튼·B 키: 보스 도전 실행. 반환 'boss' | null(아무 일 없음).
export function stageChallenge(state, world) { return challengeView(state).act === 'boss' && challengeBoss(state, world) ? 'boss' : null; }
// 스테이지 이동(선택 패널). 보스전·게이트 중이어도 취소하고 처치 0부터. 같은 스테이지(보스전 아님)·잠김이면 false.
export function selectStage(state, world, n) {
  const st = state.stage;
  if (!canSelectStage(state, n) || (n === st.current && !st.inBoss)) return false;
  const prev = st.current;
  st.current = n; st.kills = 0; st.inBoss = false; st.bossRetry = false; world.deathRun = null;
  world.intro = null; clearField(world); world.spawnTimer = 0.4;
  if (!world.hero.dead) healHero(state, world);
  stageNotice(world, prev, n);
  return true;
}

// 스테이지 prev → n 알림: 챕터 배너(흰 플래시) > 구간 배너(긴 페이드) > 스테이지 배너(짧은 페이드). overlay.js queueStageBanner가 우선순위를 적용한다.
function stageNotice(world, prev, n) {
  const c = chapterOf(n), blk = blockChanged(prev, n) ? { n: blockNo(n), name: blockMainName(n) } : null;
  queueStageBanner(world, n, c + 1, chapterName(c), chapterChanged(prev, n), blk);
}

// 보스 처치: 다음 스테이지로(처치 0부터).
function advance(state, world) {
  const st = state.stage;
  const prev = st.current;
  st.current++; st.best = Math.max(st.best, st.current); st.kills = 0; st.inBoss = false; st.bossRetry = false; world.deathRun = null;
  bumpMission(state, 'stage');
  stageNotice(world, prev, st.current);
  clearField(world); world.spawnTimer = 0.4; healHero(state, world, true);   // 스테이지 클리어: 회복 이펙트
}

// Rine 사망: 보스전이면 보스전만 취소(스테이지 번호 유지, bossRetry), 처치 수는 0부터. 2초 뒤 부활(combat가 타이머 처리).
// 12/05 사망 기록: world.death = { t, stage, boss(보스전 중이었나), by(원인: { id 몬스터 | name 보스, kind }), streak(같은 스테이지 연속 사망 수), kills(잃은 처치 수), retreat(자동 후퇴한 스테이지 | 0) } → ui.js 사망 배너.
//   world.deathRun = { stage, n } 연속 사망(같은 스테이지, 반복 사냥 아님). 스테이지를 깨거나 옮기면 초기화.
export function onHeroDeath(state, world) {
  if (world.vault) { vaultHeroDied(state, world); return; }                // 보물 던전 사망 = 던전 종료(스테이지 사망 기록·후퇴 없음)
  const st = state.stage, farm = isFarm(state), run = world.deathRun && world.deathRun.stage === st.current && !farm ? world.deathRun : { stage: st.current, n: 0 };
  run.n++; world.deathRun = run;
  world.death = { t: world.t, stage: st.current, boss: st.inBoss, by: world.hero.lastHit || null, streak: farm ? 0 : run.n, kills: st.kills, retreat: 0 };
  if (st.inBoss) { st.inBoss = false; st.bossRetry = true; }
  st.kills = 0;
  clearField(world);
  world.hero.dead = true; world.hero.deadTimer = 2; world.hero.lastHit = null;
}
// 자동 후퇴 조건(순수): 최고 스테이지에서 같은 스테이지 연속 사망 ≥ DEATH.streak, 자동 진행 켜짐, 설정 켜짐(기본), 2스테이지 이상
export const shouldRetreat = (state, n) => n >= DEATH.streak && state.autoBoss && state.autoRetreat !== false && !isFarm(state) && state.stage.best > 1;
// 후퇴할 스테이지(순수): 최고 - DEATH.back(최소 1)
export const retreatStage = (state) => Math.max(1, state.stage.best - DEATH.back);

// 부활: 자동 도전 ON이면 처치 수 요구 없이 곧바로 같은 스테이지 보스에 재도전(OFF면 같은 스테이지에서 처치 0부터 파밍).
// 12/05: 같은 스테이지 연속 DEATH.streak번이면(shouldRetreat) 한 스테이지 아래 반복 사냥으로 옮기고 world.retreat = { t: farmSec, to: 최고 }(updateStage가 시간이 다 되면 최고 스테이지로 재도전).
export function reviveHero(state, world) {
  world.hero.dead = false; world.spawnTimer = 0.4; healHero(state, world, true);   // 부활 직후: 회복 이펙트
  if (world.deathRun && shouldRetreat(state, world.deathRun.n)) {
    const to = retreatStage(state); state.stage.bossRetry = false;
    if (selectStage(state, world, to)) { world.retreat = { t: DEATH.farmSec, to: state.stage.best }; if (world.death) world.death.retreat = to; world.deathRun = null; return; }
  }
  if (state.autoBoss && state.stage.bossRetry) enterBoss(state, world, true);
}
