// items.js — 장비 키·능력치·강화(강화석+골드, 무기 칸 배수, 12/05 단계별 성공 확률)·합성(등급 오르는 합성은 확률)·옵션 주사위·장착(5칸: 무기·갑옷·신발·반지·목걸이)·장착 능력치 합산·무기 종류 파생. (SPEC 4-4, CONTEXT D-10~13)
// 한계: 분해(disassemble)는 이번 범위(장착·강화·합성)에서 제외. 옵션 값은 균등 실수(반올림 없음). 장착 해제 UI는 없다(무기 칸은 교체만).
// 가정: state.weapon(전투 방식)은 장착 무기 아이템의 종류에서 파생한다 — equip·merge·불러오기(save.js) 때 syncWeapon으로 다시 계산. 무기 칸이 비면 맨손 = 활 모드(외형 1단계).
import { GRADES, GRADE_MULT, GRADE_BASE_D, PARTS, STAR_MULT, ENHANCE_STEP, ENHANCE_K, ENHANCE_GOLD_K, MAX_ITEM_LV, MERGE_COUNT, OPT_MAX, OPT_TYPES, OPT_GMUL, OPT_TIERS, OPT_SRC, OPT_REROLL, STAT_CAP, SLOTS, WEAPON_PARTS, ENHANCE_WEAPON_MULT, ENHANCE_RATE, SETS, SET_TIERS } from './data.js';
import { bumpMission } from './missions.js';

export const itemKey = (part, g, star) => `${part}_${GRADES[g]}_${star}`;
export function parseKey(key) { const [part, gr, star] = key.split('_'); return { part, g: GRADES.indexOf(gr), star: +star }; }

// 능력치 = 기준 × 등급 배수 × 부위 계수 × 성급 배수 × 1.06^(레벨-1)
export const itemStat = (part, g, star, level) => GRADE_BASE_D * GRADE_MULT[g] * PARTS[part].coef * STAR_MULT[star] * Math.pow(ENHANCE_STEP, level - 1);
export const maxItemLevel = (g) => MAX_ITEM_LV[g];
// 부위 → 장비 칸(활·단검 → 'weapon')
export const slotOf = (part) => (WEAPON_PARTS.includes(part) ? 'weapon' : part);
// 강화 비용. L = 현재 레벨, part가 무기(활·단검)면 ENHANCE_WEAPON_MULT 배수 후 올림. part 생략 = 방어구 곡선 그대로.
export function enhanceCost(g, L, part) {
  const m = WEAPON_PARTS.includes(part) ? ENHANCE_WEAPON_MULT : { stones: 1, gold: 1 }, base = ENHANCE_K[g] * L;
  return { stones: Math.ceil(base * m.stones), gold: Math.ceil(ENHANCE_GOLD_K * base * m.gold) };
}

// 단계별 성공 확률(순수): 표 [[이 값 미만이면, 확률], ...]에서 v에 맞는 확률. 장비·스킬은 현재 레벨, 합성은 등급 인덱스(표가 배열).
export const rateAt = (table, v) => table.find(([hi]) => v < hi)[1];
export const enhanceRate = (L) => rateAt(ENHANCE_RATE.item, L);
// 실패 시 소모(순수): 비용 × failCost 올림(장비는 그대로)
export const failCostOf = (c) => ({ stones: Math.ceil(c.stones * ENHANCE_RATE.failCost), gold: Math.ceil(c.gold * ENHANCE_RATE.failCost) });

// 강화를 시도할 수 없는 이유('' = 가능)
export function enhanceBlock(state, key) {
  const it = state.items[key]; if (!it) return '없는 장비';
  const { g, part } = parseKey(key);
  if (it.level >= maxItemLevel(g)) return '최대 레벨';
  const c = enhanceCost(g, it.level, part);
  if (state.cur.stones < c.stones) return '강화석 부족';
  if (state.cur.gold < c.gold) return '골드 부족';
  return '';
}
// 강화 1회 시도 → 'up'(성공, 레벨+1·비용 전부) | 'fail'(레벨 그대로·비용 × failCost) | ''(시도 불가, 아무것도 안 바뀜). 미션은 시도마다 센다.
export function enhance(state, key, rng = Math.random) {
  if (enhanceBlock(state, key)) return '';
  const it = state.items[key], { g, part } = parseKey(key), c = enhanceCost(g, it.level, part), ok = rng() < enhanceRate(it.level), pay = ok ? c : failCostOf(c);
  state.cur.stones -= pay.stones; state.cur.gold -= pay.gold; if (ok) it.level++;
  bumpMission(state, 'enhance');
  return ok ? 'up' : 'fail';
}

// ---- 옵션(docs/ENHANCE.md 7장) ----
// 굴림 단계 하나 뽑기(OPT_TIERS 가중치) → 인덱스
export function rollTier(rng = Math.random) {
  let r = rng() * OPT_TIERS.reduce((a, t) => a + t.w, 0), i = 0;
  for (; i < OPT_TIERS.length - 1; i++) { r -= OPT_TIERS[i].w; if (r < 0) break; }
  return i;
}
// 옵션 1개: 종류 균등, 단계 구간 안 균등 위치 → 값(%) = (lo + (hi-lo) × 위치) × OPT_GMUL[g]
export function rollOpt(g, rng = Math.random) {
  const types = Object.keys(OPT_TYPES), type = types[Math.min(types.length - 1, Math.floor(rng() * types.length))], [lo, hi] = OPT_TYPES[type];
  const tier = rollTier(rng), T = OPT_TIERS[tier], pos = T.a + rng() * (T.b - T.a);
  return { type, val: (lo + (hi - lo) * pos) * OPT_GMUL[g], tier };
}
// 옵션 목록 굴림: n을 주면 정확히 n개(재설정), 아니면 OPT_MAX[g]칸마다 OPT_SRC[src] 확률(독립)
export function rollOptions(g, rng = Math.random, src = 'drop', n = null) {
  if (n === null) { n = 0; for (let i = 0; i < OPT_MAX[g]; i++) if (rng() < (OPT_SRC[src] ?? OPT_SRC.drop)) n++; }
  return Array.from({ length: n }, () => rollOpt(g, rng));
}
// 값 → 굴림 단계(옛 저장의 tier 없는 옵션용, 순수): 범위 안 위치로 OPT_TIERS 구간을 찾는다
export function tierOf(type, val, g) {
  const [lo, hi] = OPT_TYPES[type], pos = (val / (OPT_GMUL[g] || 1) - lo) / (hi - lo);
  const i = OPT_TIERS.findIndex((t) => pos < t.b - 1e-9);
  return i < 0 ? OPT_TIERS.length - 1 : i;
}
// 재설정 비용·막힘('' = 가능)·실행(후보 it.pend를 만든다)·선택(take = 후보 적용, 아니면 버림)
export const rerollCost = (g) => ({ stones: OPT_REROLL.stones[g], gold: OPT_REROLL.stones[g] * OPT_REROLL.goldK });
export function rerollBlock(state, key) {
  const it = state.items[key]; if (!it) return '없는 장비';
  if (it.pend) return '선택 대기';
  const c = rerollCost(parseKey(key).g);
  if (state.cur.stones < c.stones) return '강화석 부족';
  if (state.cur.gold < c.gold) return '골드 부족';
  return '';
}
export function rerollOptions(state, key, rng = Math.random) {
  if (rerollBlock(state, key)) return null;
  const it = state.items[key], { g } = parseKey(key), c = rerollCost(g);
  state.cur.stones -= c.stones; state.cur.gold -= c.gold;
  it.pend = rollOptions(g, rng, 'drop', Math.min(OPT_MAX[g], Math.max(1, it.opts.length)));
  return it.pend;
}
export function pickReroll(state, key, take) {
  const it = state.items[key]; if (!it?.pend) return false;
  if (take) it.opts = it.pend;
  delete it.pend; return true;
}

// src = 얻은 경로(OPT_SRC: drop | summon | merge | start) — 새 키일 때만 옵션을 굴린다
export function addItem(state, key, n = 1, rng = Math.random, src = 'drop') {
  const it = state.items[key];
  if (it) it.count += n; else state.items[key] = { count: n, level: 1, opts: rollOptions(parseKey(key).g, rng, src) };
}

// 합성: 같은 키 4개 → 성급+1, ★4면 다음 등급 ★1, SSS★4는 불가. 등급이 오르는 합성만 ENHANCE_RATE.merge 확률(실패 = 4개 중 failCost만큼 소모, 결과 없음).
export const mergeRate = (key) => { const { g, star } = parseKey(key); return star < 4 ? 1 : ENHANCE_RATE.merge[g] ?? 0; };
export function mergeTarget(key) {
  const { part, g, star } = parseKey(key);
  if (star < 4) return itemKey(part, g, star + 1);
  return g < GRADES.length - 1 ? itemKey(part, g + 1, 1) : null;
}
export const canMerge = (state, key) => !!state.items[key] && state.items[key].count >= MERGE_COUNT && mergeTarget(key) !== null;
// → 결과 키(성공) | ''(확률 실패: 재료 일부만 소모) | null(합성 불가)
export function merge(state, key, rng = Math.random) {
  if (!canMerge(state, key)) return null;
  const to = mergeTarget(key), slot = slotOf(parseKey(key).part), it = state.items[key], ok = mergeRate(key) >= 1 || rng() < mergeRate(key);
  it.count -= ok ? MERGE_COUNT : Math.ceil(MERGE_COUNT * ENHANCE_RATE.failCost);   // 실패해도 최소 1개는 남는다(4개 → 2개 소모)
  if (!ok) return '';
  const wasEquipped = state.equipped[slot] === key;
  if (it.count <= 0) { delete state.items[key]; if (wasEquipped) state.equipped[slot] = null; }
  addItem(state, to, 1, rng, 'merge');
  if (wasEquipped && !state.items[key]) state.equipped[slot] = to;         // 장착한 키 개수가 0이 되면 결과 자동 장착(SPEC 4-4). 비어 있던 슬롯은 건드리지 않는다
  syncWeapon(state);
  return to;
}

// 장착: 아이템 부위의 칸을 교체(활·단검은 같은 무기 칸). 무기면 전투 방식(state.weapon)도 즉시 바뀐다.
export function equip(state, key) { state.equipped[slotOf(parseKey(key).part)] = key; syncWeapon(state); }
// 장착 무기 아이템의 종류(순수). 무기 칸이 비었거나 아이템이 없으면 맨손 = 'bow'.
export function weaponKind(state) {
  const key = state.equipped?.weapon;
  return key && state.items?.[key] ? parseKey(key).part : 'bow';
}
export const syncWeapon = (state) => (state.weapon = weaponKind(state));
// 장착 무기 아이템 { key, g, level } 또는 null(맨손)
export function weaponItem(state) {
  const key = state.equipped?.weapon, it = key && state.items?.[key];
  return it ? { key, g: parseKey(key).g, level: it.level } : null;
}

// ---- 장비 세트(data.js SETS: 세트 = 등급 계열) ----
export const setOf = (key) => parseKey(key).g;                            // 세트 인덱스(= 등급 인덱스)
// 세트 전용 아이콘(12/05, design/export/pixel/CONTENT-ADD.md 5절): setgear_<부위> 시트의 칸 = SETS 인덱스(= 등급, SSS도 7번째 칸 '깨어난 세계수').
// 단검은 세트 그림이 없어(무기 칸 = 활 1종) null → 호출자가 items6_dagger로 폴백. 대검은 setgear_greatsword(12/05 2차). 반환 [시트 id, 칸] 또는 null(순수).
export const setGearCell = (part, g) => (part === 'dagger' || !SETS[g] || !PARTS[part] ? null : ['setgear_' + part, g]);
// 장착 칸 세트 개수(순수): { 세트 인덱스: 부위 수 }
export function setCounts(state) {
  const n = {};
  for (const slot of SLOTS) { const k = state.equipped?.[slot]; if (k && state.items?.[k]) { const i = setOf(k); n[i] = (n[i] || 0) + 1; } }
  return n;
}
// 활성 세트 보너스 합(순수): { atkPct, hpPct, crit, critDmg, cdr, drop } — 단계(2/4/5) 누적
export function setBonus(state) {
  const r = { atkPct: 0, hpPct: 0, crit: 0, critDmg: 0, cdr: 0, drop: 0 }, n = setCounts(state);
  for (const i in n) for (const t of SET_TIERS) if (n[i] >= t) for (const k in SETS[i].bonus[t]) r[k] += SETS[i].bonus[t][k];
  return r;
}

// 장착 5칸 옵션 합(순수, 소수 비율): { atkPct, hpPct, crit, critDmg(소수 → equipStats가 %p로), cdr, drop }
export function optStats(state) {
  const r = { atkPct: 0, hpPct: 0, crit: 0, critDmg: 0, cdr: 0, drop: 0 };
  for (const slot of SLOTS) { const it = state.items?.[state.equipped?.[slot]]; if (it) for (const o of it.opts) if (o.type in r) r[o.type] += o.val / 100; }
  return r;
}
// 장비 드랍·골드 획득 배율 = 1 + (세트 drop + 옵션 drop), 합은 STAT_CAP.drop
export const lootMul = (state) => 1 + Math.min(STAT_CAP.drop, setBonus(state).drop + optStats(state).drop);

// 장착 장비 합산(5칸). 옵션은 장착 중일 때만 적용(%는 소수 비율로). 세트 보너스(atkPct·hpPct·crit·critDmg)도 여기서 더한다(cdr·drop은 skills.js totalCdr·lootMul 쪽).
export function equipStats(state) {
  const r = { atk: 0, hp: 0 };
  for (const slot of SLOTS) {
    const key = state.equipped[slot], it = key && state.items[key];
    if (!it) continue;
    const { part, g, star } = parseKey(key);
    r[PARTS[part].stat] += itemStat(part, g, star, it.level);
  }
  const o = optStats(state), sb = setBonus(state);
  r.atkPct = o.atkPct + sb.atkPct; r.hpPct = o.hpPct + sb.hpPct; r.crit = o.crit + sb.crit;
  r.critDmg = o.critDmg * 100 + sb.critDmg;                               // critDmg는 % 포인트(150 기준). 세트 critDmg는 이미 % 포인트
  return r;
}
