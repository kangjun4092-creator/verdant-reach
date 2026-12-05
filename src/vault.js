// vault.js — 보물 던전(Vault, 12/05): 보스만 연속 5층. 입장권·층 진행·보상·방 배치(기둥 연결 검사)·사망/시간초과/포기 처리. DOM 없음(화면은 ui.js·vaultview.js).
// 상태 분리: 저장되는 것은 state.vault(입장권·기록)뿐. 진행 중인 판은 world.vault(저장 안 함 → 새로고침하면 그 층은 사라지고 입장권은 이미 쓴 것).
//   던전 중에는 updateStage가 일반 스폰을 하지 않고(stage.js 훅), 처치는 stage.js 대신 여기서 처리 → state.stage(진행·처치 수)·오프라인 보상은 그대로다.
// 층 보상은 클리어 즉시 지급(실패해도 지금까지 층 보상은 남는다). 수치는 data.js VAULT, 근거는 scripts/sim-vault.mjs.
// 한계: 기둥은 영웅·보스 이동만 막는다(투사체는 통과). 영웅 이동 AI는 기둥을 모르고 밀려나며 미끄러진다(활동 반경 안 연결 검사로 갇힘은 없다).
import { VAULT, BOSSES, BOSS_ALT, BOSS, MINI_BOSS, SIZE, SHAKE, W, HERO_ZONE, WEAPONS } from './data.js';
import { heroStats } from './hero.js';
import { seeded } from './mapgen.js';
import { monsterHp, monsterAtk, monsterEva, killReward, clearField, healHero } from './stage.js';
import { rollDrops, weaponMix, collectDrops } from './drops.js';
import { addItem, lootMul, parseKey } from './items.js';
import { exchangeDay } from './exchange.js';
import { bossName } from './i18n.js';
import { playFx, pushText } from './effects.js';
import { startShake } from './feel.js';

const hash32 = (a, b) => { let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b, 0xc2b2ae35)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; return (h ^ (h >>> 12)) >>> 0; };
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const CELL = 16;

// ---- 저장: 입장권 ----
// { day(마지막으로 입장권을 채운 날 'YYYY-MM-DD'), tickets(남은 장), bonus(오늘 필드 드랍으로 받은 장), runs(누적 입장 수 = 시드), best(최고 도달 층) }
export const newVault = () => ({ day: '', tickets: VAULT.daily, bonus: 0, runs: 0, best: 0 });
export function sanitizeVault(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return newVault();
  const o = raw, int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(num(v) ? v : lo)));
  return { day: typeof o.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.day) ? o.day : '', tickets: int(o.tickets, 0, VAULT.cap), bonus: int(o.bonus, 0, VAULT.bonusMax), runs: int(o.runs, 0, 1e9), best: int(o.best, 0, VAULT.floors) };
}
// 오늘 입장권 상태(날이 바뀌었으면 자정 초기화: 남은 장·보너스를 daily·0으로. 시계를 되돌려도 lastSeen 때문에 다시 채워지지 않는다 = exchange.js와 같은 규칙).
export function vaultToday(state, now = Date.now()) {
  const v = state.vault = state.vault && typeof state.vault === 'object' ? state.vault : newVault(), day = exchangeDay(state, now);
  if (v.day !== day) { v.day = day; v.tickets = VAULT.daily; v.bonus = 0; }
  return v;
}
// 필드 처치로 입장권 +1 굴림(kind = 'normal'|'elite'|'mini'|'boss'). 하루 보너스·보유 상한이 차면 굴리지 않는다. 얻으면 true.
export function rollTicket(state, kind, rng = Math.random, now = Date.now()) {
  const v = vaultToday(state, now);
  if (v.bonus >= VAULT.bonusMax || v.tickets >= VAULT.cap || !(rng() < (VAULT.ticketDrop[kind] || 0))) return false;
  v.tickets++; v.bonus++; return true;
}

// ---- 층 구성 ----
export const vaultStage = (best, f) => Math.max(1, Math.floor(best) - VAULT.below + f);          // 층 f의 기준 스테이지(플레이어 최고 스테이지 기준)
const bossIdsOf = (seed) => {                                                                       // 보스 풀(기존 5종 + 대보스 변형 2종) 시드 셔플 → 5층 서로 다른 보스
  const ids = [...BOSSES.map((b) => b.id), ...BOSS_ALT.map((b) => b.id)], rng = seeded(seed + 17);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, VAULT.floors);
};
// 층 f 보스(순수): 스케일은 최고 스테이지 기준(vaultStage), 1~4층 = 소형(크기·무패턴), 5층 = 대보스(크기·변형 패턴). stage.js spawnBoss와 같은 필드.
export function vaultBoss(best, f, id, x, y, fit = null) {
  const e = vaultStage(best, f), big = f >= VAULT.floors, hp = monsterHp(e) * VAULT.hpMult[f - 1] * (fit ? fit.hpMul : 1), alt = BOSS_ALT.find((b) => b.id === id);
  return { x, y, hp, maxHp: hp, atk: Math.max(monsterAtk(e) * BOSS.atkMult, MINI_BOSS.minAtk), eva: monsterEva(e), size: big ? SIZE.boss : MINI_BOSS.size, id, name: bossName(id),
    pattern: big && alt ? alt.pattern : null, atkTimer: 0, patTimer: BOSS.interval, pat: 0, flash: 0, boss: true, rewardMul: fit ? fit.rewardMul : 1 };
}
// 영웅 화력 맞춤(순수, 3차 QA): 평타 초당 피해(공격력 × 무기 배수 ÷ 간격 × 공속)로 "이 층을 제한 시간의 frac 안에 잡는 체력"을 구해 기본 체력과 비교한다.
//   hpMul = clamp(그 체력 ÷ 기본 체력, loMul, hiMul) — 약한 영웅은 보스가 물러지고(보상도 같은 비율로 줄어 rewardMul = min(1, hpMul)), 강한 영웅은 최대 hiMul배까지 단단해진다(1층도 이길 만, 5층도 긴장).
export const heroDps = (state, world) => { const st = heroStats(state, world), w = WEAPONS[state.weapon] || WEAPONS.bow; return st.atk * w.mult / w.gap * (1 + st.aspd); };
export function vaultFit(state, world, f) {
  const F = VAULT.fit, nominal = monsterHp(vaultStage(state.stage.best, f)) * VAULT.hpMult[f - 1], can = heroDps(state, world) * VAULT.sec[f - 1] * F.frac[f - 1];
  const hpMul = Math.min(F.hiMul, Math.max(F.loMul, can / nominal));
  return { hpMul, rewardMul: Math.min(1, hpMul) };
}
// 입장 전 안내용: 1층 보스를 편하게(제한 시간의 frac[0] 안에) 잡는 데 필요한 화력 ÷ 현재 화력 → { need(권장 한 번 타격 공격력), have(지금), ok(충분한가) }
export function vaultAdvice(state, world) {
  const st = heroStats(state, world), w = WEAPONS[state.weapon] || WEAPONS.bow, nominal = monsterHp(vaultStage(state.stage.best, 1)) * VAULT.hpMult[0];
  const needDps = nominal / (VAULT.sec[0] * VAULT.fit.frac[0]), need = Math.ceil(needDps / (w.mult / w.gap * (1 + st.aspd)));
  return { need, have: Math.floor(st.atk), ok: st.atk >= need };
}

// ---- 방 배치(시드): 바닥 칸 수·위치·기둥. 같은 (seed, 층)은 늘 같은 방. ----
// 좌표는 논리 px. fr = 바닥 사각형(16px 격자), zone = 영웅·보스 활동 반경, pillars = [{ cx, cy(칸), x, y(발 위치), px, py(충돌 원 중심) }].
export function vaultLayout(seed, floor) {
  const R = VAULT.room, rng = seeded(hash32(seed, floor * 31 + 7)), cols = R.wMin + Math.floor(rng() * (R.wMax - R.wMin + 1)), rows = R.hMin + Math.floor(rng() * (R.hMax - R.hMin + 1));
  const fx0 = CELL * Math.round((W / 2 - cols * CELL / 2 + (rng() - 0.5) * 48) / CELL), fy1 = 448 - CELL * Math.floor(rng() * 2), fy0 = fy1 - rows * CELL, fx1 = fx0 + cols * CELL;
  const zone = { x0: fx0 + 14, x1: fx1 - 14, y0: fy0 + 24, y1: fy1 - 6 }, mid = (zone.y0 + zone.y1) / 2;
  const heroStart = { x: zone.x0 + 30, y: mid }, bossStart = { x: zone.x1 - 34, y: mid - 10 };
  const cellOf = (p) => ({ cx: Math.floor((p.x - fx0) / CELL), cy: Math.floor((p.y - fy0) / CELL) }), hc = cellOf(heroStart), bc = cellOf(bossStart);
  const L = { seed, floor, cols, rows, fr: { x0: fx0, x1: fx1, y0: fy0, y1: fy1 }, zone, heroStart, bossStart, heroCell: hc, pillars: [], torches: [], depth: floor >= 3 ? 1 : 0 };
  const want = R.pillars[floor - 1] + Math.floor(rng() * 3), near = (a, b, d) => Math.max(Math.abs(a.cx - b.cx), Math.abs(a.cy - b.cy)) <= d;
  for (let tries = 0; L.pillars.length < want && tries < 240; tries++) {
    const c = { cx: 2 + Math.floor(rng() * (cols - 4)), cy: 3 + Math.floor(rng() * (rows - 4)) };
    if (near(c, hc, 2) || near(c, bc, 2) || L.pillars.some((p) => near(c, p, 2))) continue;            // 시작 지점 주변·다른 기둥과 2칸 이상 떨어짐(통로 폭 확보)
    L.pillars.push(pillarAt(L, c.cx, c.cy, rng() < 0.3 ? 1 : 0));
    if (!layoutConnected(L)) L.pillars.pop();                                                         // 갇힌 칸이 생기면 취소
  }
  for (let k = 2; k < cols - 1; k += 4 + Math.floor(rng() * 3)) L.torches.push({ x: fx0 + k * CELL, y: fy0 - 24 });   // 벽 횃불(칸 간격 4~6)
  return L;
}
const pillarAt = (L, cx, cy, v) => { const x = L.fr.x0 + cx * CELL + CELL / 2, y = L.fr.y0 + (cy + 1) * CELL - 2; return { cx, cy, x, y, px: x, py: y - 6, v }; };
// 연결 검사(순수): 기둥 칸을 뺀 모든 바닥 칸이 영웅 시작 칸에서 상하좌우로 이어지는가(갇힌 구석·좁은 대각선 틈 없음).
export function layoutConnected(L) {
  const { cols, rows } = L, blocked = new Set(L.pillars.map((p) => p.cy * cols + p.cx)), free = cols * rows - blocked.size, start = L.heroCell.cy * cols + L.heroCell.cx;
  if (blocked.has(start)) return false;
  const seen = new Set([start]), q = [start];
  while (q.length) {
    const c = q.pop(), x = c % cols, y = (c - x) / cols;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, n = ny * cols + nx; if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !blocked.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } }
  }
  return seen.size === free;
}
// 기둥·활동 반경 밀어내기(제자리 수정): 기둥 충돌 원(반지름 PILLAR_R + o 반경)에서 밖으로, 그다음 활동 반경 안으로.
const PILLAR_R = 9;
export function pushOut(o, L, r = 8) {
  for (const p of L.pillars) { const dx = o.x - p.px, dy = o.y - p.py, d = Math.hypot(dx, dy), m = PILLAR_R + r; if (d < m) { const u = d > 1e-6 ? { x: dx / d, y: dy / d } : { x: 0, y: 1 }; o.x = p.px + u.x * m; o.y = p.py + u.y * m; } }
  const z = L.zone; o.x = Math.min(z.x1, Math.max(z.x0, o.x)); o.y = Math.min(z.y1, Math.max(z.y0, o.y));
  return o;
}
export function vaultPush(world) { const V = world.vault; if (!V) return; pushOut(world.hero, V.layout); if (world.boss) pushOut(world.boss, V.layout, world.boss.size >= SIZE.boss ? 18 : 10); }

// ---- 보상 ----
export function floorReward(state, f, rng = Math.random, mul = 1) {
  const e = vaultStage(state.stage.best, f), r = killReward(e), i = f - 1, lm = lootMul(state), rw = { gold: Math.floor(r.gold * VAULT.goldK[i] * lm * mul), stones: Math.ceil(r.stones * VAULT.stoneK[i] * mul), runes: VAULT.runeK[i], mats: {}, equips: [] };
  for (let k = 0; k < VAULT.rolls[i]; k++) addDrops(rw, rollDrops(e, VAULT.kinds[i], rng, VAULT.equipMul * lm, weaponMix(state)));
  return rw;
}
export function chestReward(state, rng = Math.random) {
  const e = vaultStage(state.stage.best, VAULT.floors), rw = { gold: 0, stones: 0, runes: VAULT.chest.runes, mats: {}, equips: [] };
  for (let k = 0; k < VAULT.chest.rolls; k++) addDrops(rw, rollDrops(e, 'boss', rng, VAULT.equipMul * lootMul(state), weaponMix(state)));
  return rw;
}
function addDrops(rw, list) {                                                                          // rollDrops 결과 → 장비 키·재료(룬 조각은 runeK로 따로)
  for (const d of list) { if (d.kind === 'equip') rw.equips.push(d.key); else if (d.kind === 'mat') rw.mats[d.el] = (rw.mats[d.el] || 0) + Math.max(1, Math.round(d.n * VAULT.matMul)); }
}
export const newRewards = () => ({ gold: 0, stones: 0, runes: 0, mats: {}, equips: [] });
export function mergeRewards(a, b) {
  a.gold += b.gold; a.stones += b.stones; a.runes += b.runes; a.equips.push(...b.equips);
  for (const el in b.mats) a.mats[el] = (a.mats[el] || 0) + b.mats[el];
  return a;
}
export function grantRewards(state, rw) {
  state.cur.gold += rw.gold; state.cur.stones += rw.stones;
  if (rw.runes) { state.runes ||= { shards: 0, owned: {}, eq: {} }; state.runes.shards += rw.runes; }
  for (const el in rw.mats) state.mats[el] = (state.mats[el] || 0) + rw.mats[el];
  for (const k of rw.equips) addItem(state, k, 1);
}

// ---- 진행 ----
export const inVault = (world) => !!world.vault;
// 입장 조건: 이미 던전 중·사망·보스전(스테이지 보스 도전 중)·입장권 0이면 이유 문자열, 가능하면 null.
export function enterBlock(state, world, now = Date.now()) {
  if (world.vault) return '이미 던전 중입니다';
  if (state.stage.best < VAULT.minStage) return `최고 스테이지 ${VAULT.minStage} 이상부터 입장할 수 있어요 (지금 ${state.stage.best})`;   // 3차 QA: 초반 경제 폭주 방지
  if (world.hero.dead) return '쓰러진 상태에서는 입장할 수 없어요';
  if (world.vaultResult || (typeof document !== 'undefined' && document.getElementById('modal')?.hidden === false)) return '결과 창을 닫은 뒤 입장하세요';   // 3차 QA V2: 클리어 직후 입장 이중 입력 방지
  if (state.stage.inBoss || world.boss) return '보스전 중에는 입장할 수 없어요';
  if (world.summonFx) return '소환 연출이 끝난 뒤 입장하세요';
  if (vaultToday(state, now).tickets < 1) return '입장권이 없어요 (자정에 3장으로 초기화)';
  return null;
}
export function enterVault(state, world, now = Date.now()) {
  if (enterBlock(state, world, now)) return false;
  const v = vaultToday(state, now), seed = hash32(v.runs + 1, Math.floor(now / 86400000));
  v.tickets--; v.runs++;
  collectDrops(state, world); clearField(world); world.drops = []; world.sheets = []; world.texts = [];
  const L = vaultLayout(seed, 1);
  world.vault = { seed, floor: 1, phase: 'intro', wait: VAULT.wait, t: VAULT.sec[0], limit: VAULT.sec[0], layout: L, bossIds: bossIdsOf(seed), got: newRewards(), cleared: 0, chest: null, quit: 0 };
  placeHero(world, L); healHero(state, world); return true;
}
function placeHero(world, L) { Object.assign(world.hero, { x: L.heroStart.x, y: L.heroStart.y, moving: false, kiting: false }); world.pet.x = L.heroStart.x - 24; world.pet.y = L.heroStart.y + 10; }

// 매 프레임(stage.js updateStage가 world.vault일 때만 부른다)
export function updateVault(state, world, dt) {
  const V = world.vault; if (!V || world.hero.dead) return;
  if (V.chest) V.chest.t += dt;
  if (V.quit > 0) V.quit = Math.max(0, V.quit - dt);                                                  // [포기] 확인 대기(2번 눌러야 포기)
  if (V.phase === 'intro') { if ((V.wait -= dt) <= 0) { V.phase = 'fight'; const L = V.layout; world.boss = vaultBoss(state.stage.best, V.floor, V.bossIds[V.floor - 1], L.bossStart.x, L.bossStart.y, vaultFit(state, world, V.floor)); } return; }
  if (V.phase === 'clear') { if ((V.wait -= dt) <= 0) nextFloor(state, world); return; }
  if ((V.t -= dt) <= 0) endVault(state, world, 'time');
}
function nextFloor(state, world) {
  const V = world.vault; V.floor++; V.limit = V.t = VAULT.sec[V.floor - 1]; V.layout = vaultLayout(V.seed, V.floor); V.chest = null; V.phase = 'intro'; V.wait = VAULT.wait;
  placeHero(world, V.layout); const h = world.hero; h.hp = Math.min(h.maxHp, h.hp + h.maxHp * VAULT.heal);
}
// 보스 처치(stage.js killEnemy 훅): 이 층 보상 즉시 지급 → 마지막 층이면 상자 + 결과, 아니면 잠시 뒤 다음 층.
export function vaultBossKilled(state, world, m) {
  const V = world.vault; if (world.boss !== m) return;                                                // 같은 보스가 두 번 처치 판정되어도 1번만
  const f = V.floor, rw = floorReward(state, f, Math.random, m.rewardMul ?? 1);
  world.boss = null; world.telegraphs = []; world.projectiles = world.projectiles.filter((p) => p.team !== 'enemy');
  playFx(world, 'explode', m.x, m.y - (m.size || SIZE.boss) / 2); if (m.size >= SIZE.boss) startShake(world, SHAKE.bigBoss);
  grantRewards(state, rw); mergeRewards(V.got, rw); V.cleared = f; V.chest = { x: m.x, y: m.y, t: 0 };
  const v = vaultToday(state); v.best = Math.max(v.best, f);
  const h = world.hero; pushText(world.texts, h.x, h.y - 70, `${f}층 클리어! +${rw.gold} 골드`, '#FFCD4B');
  if (f >= VAULT.floors) { const c = chestReward(state); grantRewards(state, c); mergeRewards(V.got, c); endVault(state, world, 'clear'); return; }
  V.phase = 'clear'; V.wait = VAULT.between;
}
// Rine 사망(stage.js onHeroDeath 훅): 던전만 끝낸다(스테이지 사망 처리·후퇴 없음). 바로 일어선다.
export function vaultHeroDied(state, world) { endVault(state, world, 'dead'); }
// 끝내기: why = 'clear' | 'dead' | 'time' | 'cancel'. 필드 정리·영웅 복귀 + world.vaultResult(ui.js가 결과 창을 띄우고 지운다).
export function endVault(state, world, why) {
  const V = world.vault; if (!V) return;
  clearField(world); world.vault = null; world.hero.dead = false; world.hero.deadTimer = 0; world.hero.lastHit = null;
  const c = { x: (HERO_ZONE.x0 + HERO_ZONE.x1) / 2, y: (HERO_ZONE.y0 + HERO_ZONE.y1) / 2 }; Object.assign(world.hero, { x: c.x, y: c.y, moving: false, kiting: false }); world.pet.x = c.x - 30; world.pet.y = c.y + 10;
  healHero(state, world); world.spawnTimer = 0.8; world.zoneX1 = null;
  world.vaultResult = { why, cleared: V.cleared, floors: VAULT.floors, got: V.got };
}
// [포기]: 첫 누름 = 확인 대기(2초), 대기 중 다시 누르면 끝. 포기하면 지금까지 층 보상만.
export function quitVault(state, world) { const V = world.vault; if (!V) return false; if (V.quit > 0) { endVault(state, world, 'cancel'); return true; } V.quit = 2; return false; }

// 보상 요약 글자(결과 창·테스트): ['골드 1,200', '강화석 40', …]
export const rewardLines = (rw, fmt = String, nameOf = (k) => k) => [rw.gold && `골드 ${fmt(rw.gold)}`, rw.stones && `강화석 ${fmt(rw.stones)}`, rw.runes && `룬 조각 ${rw.runes}`,
  ...Object.entries(rw.mats).map(([el, n]) => `${nameOf(el)} 재료 ${fmt(n)}`), rw.equips.length && `장비 ${rw.equips.length}개`].filter(Boolean);
export const equipParts = (rw) => rw.equips.map((k) => parseKey(k));
