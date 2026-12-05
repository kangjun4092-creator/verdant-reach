// skills.js — 스킬 카드 레벨업 규칙(필요 장수·최대 레벨), 패시브 합산, 무기별 5칸 장착 슬롯(장착·해제·자동 배치·저장 검증), 합성(sss 카드), 쿨 감소, 효과 종류별 순수 계산(유도·폭발·장판·중독·왕복·소환체·상한). (SPEC 4-5, docs/BENCHMARK-CONTENT.md 4절 ①)
// 한계: 효과를 실제로 적용·그리는 일은 combat.js·render.js. 여기 함수는 state/숫자만 다룬다(테스트 대상).
// ✏️ 수정 포인트: 표·수치는 data.js SKILLS·SYNTH·STAT_CAP·SKILL_LIMITS·SKILL_GRADES.
// 가정: 슬롯 정보(state.skillSlots[무기])가 없으면 자동 배치 = 보유한 그 무기 스킬을 등급 낮은 순(같은 등급은 표 순서)으로 앞에서 5개(10A 이전 버튼 순서 b→a→s→ss와 같다).
//       장착·해제를 한 번이라도 하면 그 무기의 배치를 저장하고, 그 뒤 새로 얻은 스킬은 자동으로 들어가지 않는다(빈 칸이 있으면 스킬 탭에서 [장착]).
import { SKILLS, SKILL_MAX, PASSIVES, SKILL_GRADES, STAT_CAP, SYNTH, WEAPON_PARTS, ENHANCE_RATE, RUNES, RUNE_UNLOCK, RUNE_CRAFT, RUNE_SWAP } from './data.js';
import { rateAt, setBonus, optStats } from './items.js';
import { bumpMission } from './missions.js';

export const SLOT_N = 5;                                                   // 12/05: 무기별 5칸(4 → 5, 새 칸은 해금 조건 없이 빈 칸. 옛 저장 4칸은 sanitizeSlots가 null로 늘림)
export const skillCardsNeed = (L) => Math.min(2 * L, 8);                  // L → L+1 필요 카드
export const skillMaxLevel = (grade) => SKILL_MAX[grade];

export function levelUpBlock(state, id) {
  const own = state.skills[id]; if (!own) return '미보유';
  if (own.level >= skillMaxLevel(SKILLS[id].grade)) return '최대 레벨';
  if (own.cards < skillCardsNeed(own.level)) return '카드 부족';
  return '';
}
// 12/05 단계별 성공 확률(data.js ENHANCE_RATE.skill, 현재 레벨 기준). 실패 = 레벨 그대로, 카드 × failCost(올림)만 소모.
export const skillUpRate = (L) => rateAt(ENHANCE_RATE.skill, L);
// 레벨업 1회 시도 → 'up' | 'fail' | ''(시도 불가). 미션은 성공만 센다(이름이 '레벨업').
export function levelUpSkill(state, id, rng = Math.random) {
  if (levelUpBlock(state, id)) return '';
  const own = state.skills[id], need = skillCardsNeed(own.level);
  if (rng() >= skillUpRate(own.level)) { own.cards -= Math.ceil(need * ENHANCE_RATE.failCost); return 'fail'; }
  own.cards -= need; own.level++;
  bumpMission(state, 'skillup');
  return 'up';
}

// 패시브 합산: { crit, hpPct, critDmg(%p), dodge, bossDmg, monDmg, cdr, atkPct, guard } (레벨 × 레벨당 값). cdr은 STAT_CAP.cdr, guard는 STAT_CAP.guard로 자름. atkPct·guard = 대검 패시브(거인의 손아귀·껍질 피부, 12/05).
export function passiveStats(state) {
  const r = { crit: 0, hpPct: 0, critDmg: 0, dodge: 0, bossDmg: 0, monDmg: 0, cdr: 0, atkPct: 0, guard: 0 };
  for (const id of PASSIVES) { const own = state.skills[id]; if (own) r[SKILLS[id].stat] += SKILLS[id].val * own.level; }
  r.cdr = Math.min(STAT_CAP.cdr, r.cdr); r.guard = Math.min(STAT_CAP.guard, r.guard);
  return r;
}
// 실제 쿨타임(초) = 표 쿨 × (1 - 쿨 감소)
// 쿨 감소 합 = 패시브 + 장비 세트(12/05), STAT_CAP.cdr 공동 상한
export const totalCdr = (state) => Math.min(STAT_CAP.cdr, passiveStats(state).cdr + setBonus(state).cdr + optStats(state).cdr);   // + 장비 옵션 cdr(12/05 백로그 6)
export const skillCd = (state, id) => runeSkill(SKILLS[id], runeOf(state, id)).cd * (1 - totalCdr(state));   // 쿨감 룬 포함

// ---- 무기별 장착 슬롯 ----
const gradeRank = (id) => SKILL_GRADES.indexOf(SKILLS[id].grade);
// 그 무기의 액티브·버프 스킬 전부(등급 낮은 순, 같은 등급은 표 순서)
export const weaponSkills = (weapon) => Object.keys(SKILLS).filter((id) => SKILLS[id].weapon === weapon && SKILLS[id].kind !== 'passive').sort((a, b) => gradeRank(a) - gradeRank(b));
export const canSlot = (weapon, id) => !!SKILLS[id] && SKILLS[id].kind !== 'passive' && SKILLS[id].weapon === weapon;
// 자동 배치(슬롯 정보 없음): 보유한 그 무기 스킬을 등급 높은 순(같은 등급은 표 순서)으로 5개(SLOT_N) + 빈 칸 null. 12/05 QA(단검 #5): 낮은 순이라 SSS·SS를 갖고도 B·A가 장착되던 문제
export function autoSlots(state, weapon) {
  const own = weaponSkills(weapon).filter((id) => state.skills[id]).sort((a, b) => gradeRank(b) - gradeRank(a)).slice(0, SLOT_N);
  return [...own, ...Array(SLOT_N - own.length).fill(null)];
}
// 지금 배치(버튼 1~5 순서): 저장된 배치가 있으면 그것(미보유·다른 무기·중복은 빈 칸), 없으면 자동 배치
export function slotsOf(state, weapon) {
  const saved = state.skillSlots?.[weapon];
  if (!Array.isArray(saved)) return autoSlots(state, weapon);
  const seen = new Set();
  return Array.from({ length: SLOT_N }, (_, i) => { const id = saved[i]; if (!canSlot(weapon, id) || !state.skills[id] || seen.has(id)) return null; seen.add(id); return id; });
}
export const slotIndex = (state, weapon, id) => slotsOf(state, weapon).indexOf(id);
// 장착 불가 사유('' = 가능)
export function equipSkillBlock(state, weapon, id) {
  if (!canSlot(weapon, id)) return '무기 불일치';
  if (!state.skills[id]) return '미보유';
  const s = slotsOf(state, weapon);
  if (s.includes(id)) return '장착중';
  if (!s.includes(null)) return '슬롯 가득';
  return '';
}
// 장착: 첫 빈 칸(또는 slot 칸이 비었으면 그 칸)에. 성공하면 true, 배치를 저장한다.
export function equipSkill(state, weapon, id, slot = -1) {
  if (equipSkillBlock(state, weapon, id)) return false;
  const s = slotsOf(state, weapon), i = slot >= 0 && slot < SLOT_N && s[slot] === null ? slot : s.indexOf(null);
  s[i] = id; state.skillSlots = { ...(state.skillSlots || {}), [weapon]: s }; return true;
}
export function unequipSkill(state, weapon, id) {
  const s = slotsOf(state, weapon), i = s.indexOf(id); if (i < 0) return false;
  s[i] = null; state.skillSlots = { ...(state.skillSlots || {}), [weapon]: s }; return true;
}
// 저장 검증: 객체가 아니면 undefined(= 자동 배치). 무기별 배열이면 SLOT_N칸(5)으로 맞추고(옛 4칸 = 5번째 빈 칸) 그 무기 액티브 스킬 id·중복 없음만 남긴다(보유 여부는 slotsOf가 본다).
export function sanitizeSlots(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  for (const w of WEAPON_PARTS) {
    if (!Array.isArray(raw[w])) continue;
    const seen = new Set();
    out[w] = Array.from({ length: SLOT_N }, (_, i) => { const id = raw[w][i]; if (typeof id !== 'string' || !canSlot(w, id) || seen.has(id)) return null; seen.add(id); return id; });
  }
  return Object.keys(out).length ? out : undefined;
}

// ---- 합성(SYNTH): 재료 카드(여분 own.cards) 3종 × 필요 장수 → sss 카드 1장(미보유면 해금 Lv1, 보유면 카드 +1) ----
export function synthBlock(state, id) {
  const r = SYNTH[id]; if (!r) return '합성 불가';
  return r.every(([m, n]) => (state.skills[m]?.cards || 0) >= n) ? '' : '재료 부족';
}
export function synthSkill(state, id) {
  if (synthBlock(state, id)) return false;
  for (const [m, n] of SYNTH[id]) state.skills[m].cards -= n;
  if (state.skills[id]) state.skills[id].cards++; else state.skills[id] = { level: 1, cards: 0 };
  return true;
}

// ---- 효과 종류별 순수 계산 ----
// 성능 상한: list에 item을 넣고, pred에 맞는 것이 max개를 넘으면 오래된(앞쪽) 것부터 뺀다. 뺀 것들을 돌려준다.
export function pushCapped(list, item, max, pred = () => true) {
  list.push(item);
  const out = [];
  while (list.filter(pred).length > max) { const i = list.findIndex(pred); out.push(list.splice(i, 1)[0]); }
  return out;
}
// 유도: 지금 각 cur에서 원하는 각 want 쪽으로 최대 maxStep(rad)만 돈다(짧은 쪽으로).
export function steerAngle(cur, want, maxStep) {
  let d = want - cur; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  return cur + Math.max(-maxStep, Math.min(maxStep, d));
}
// 유도 회전 속도: 시간이 갈수록 세게(맴돌기 방지). t초 뒤 turn × (1 + 4t)
export const homingTurn = (turn, t) => turn * (1 + 4 * t);
// 폭발·원 범위: (x, y)에서 r 안(발 위치 기준)
export const inBlast = (list, x, y, r) => list.filter((m) => Math.hypot(m.x - x, m.y - y) <= r);
// 전방 부채꼴: o에서 방향 (ux, uy), 반경 r, 전체 각 arc(도) 안
export const inArc = (o, list, ux, uy, r, arc) => list.filter((m) => { const dx = m.x - o.x, dy = m.y - o.y, d = Math.hypot(dx, dy); return d <= r && (d < 1 || (dx * ux + dy * uy) / d >= Math.cos((arc / 2) * Math.PI / 180) - 1e-9); });
// 장판 틱 수(0초부터 tick 간격, 지속 dur 안): 3초/0.5초 = 6회
export const zoneTicks = (dur, tick) => Math.ceil(dur / tick - 1e-9);
// 감속: m이 들어 있는 장판들의 가장 큰 slow(0~1). 보스는 면역(가정: 큰 보스가 끌려오거나 멈추면 패턴 거리 규칙이 깨진다).
export const zoneSlow = (zones, m) => (m.boss ? 0 : zones.reduce((s, z) => (!z.dead && z.slow && Math.hypot(m.x - z.x, m.y - z.y) <= z.r ? Math.max(s, z.slow) : s), 0));
// 견인: pull이 있는 장판의 반경×pullR 안이면 중심 쪽으로 pull px/s(중심을 지나치지 않음). 새 위치 {x, y}(보스는 그대로)
export function zonePull(zones, m, dt) {
  let x = m.x, y = m.y;
  if (m.boss) return { x, y };
  for (const z of zones) {
    if (z.dead || !z.pull) continue;
    const dx = z.x - x, dy = z.y - y, d = Math.hypot(dx, dy);
    if (d > z.r * (z.pullR || 1) || d < 1) continue;
    const k = Math.min(z.pull * dt, d) / d; x += dx * k; y += dy * k;
  }
  return { x, y };
}
// 중독: 1틱 배수 = 총 배수 × tick / dur. dot = { left, tickT, tick } → dt 동안 터진 틱 수(left가 다 되면 끝)
export const dotPerTick = (total, dur, tick) => (total * tick) / dur;
export function stepDot(dot, dt) {
  let n = 0;
  if (!dot || dot.left <= 0) return 0;
  const run = Math.min(dt, dot.left); dot.left -= dt; dot.tickT -= run;
  while (dot.tickT <= 1e-9) { n++; dot.tickT += dot.tick; }
  return n;
}
// 왕복: 진행 k(0~1) → 위치. 원점 (ox, oy)에서 방향 (ux, uy)로 d까지 갔다가(k=0.5) 돌아온다(사인 곡선이라 끝에서 느려짐).
export const boomerangPoint = (k, ox, oy, ux, uy, d) => { const s = Math.sin(Math.PI * Math.max(0, Math.min(1, k))) * d; return { x: ox + ux * s, y: oy + uy * s }; };
export const boomerangPass = (k) => (k < 0.5 ? 0 : 1);                     // 0 = 가는 길, 1 = 오는 길(대상마다 길마다 1회 = 최대 2회)
// 소환체 사격 횟수: 지속 dur 동안 gap 간격(첫 발은 gap초 뒤)
export const summonShots = (dur, gap) => Math.floor(dur / gap + 1e-9);
// 처형: 대상 HP 비율이 exec.hp 이하면 exec.mult 배
export const execMult = (sk, t) => (sk.exec && t.maxHp > 0 && t.hp / t.maxHp <= sk.exec.hp ? sk.exec.mult : 1);

// ---- 스킬 룬(data.js RUNES, docs/ENHANCE.md 8장) ----
// state.runes = { shards, owned: { 종류: 개수 }, eq: { 스킬 id: 종류 } }. 장착 중인 룬도 owned에 센다(빈 개수 = owned − 장착 수).
export const newRunes = () => ({ shards: 0, owned: {}, eq: {} });
const R = (state) => state.runes || (state.runes = newRunes());
export const runeUnlockLv = (id) => (SKILLS[id] && SKILLS[id].kind !== 'passive' ? RUNE_UNLOCK[SKILLS[id].grade] : null);
export const runeSlotOpen = (state, id) => { const lv = runeUnlockLv(id), own = state.skills[id]; return lv != null && !!own && own.level >= lv; };
export const runeOf = (state, id) => (runeSlotOpen(state, id) && RUNES[state.runes?.eq?.[id]] ? state.runes.eq[id] : null);
export const runeFree = (state, r) => (R(state).owned[r] || 0) - Object.values(R(state).eq).filter((x) => x === r).length;
// 룬이 그 스킬에 의미가 있는지(순수)
export function runeFits(sk, r) {
  if (!sk || sk.kind === 'passive' || !RUNES[r]) return false;
  if (r === 'haste') return true;
  if (r === 'power') return !!(sk.mult || sk.dps || sk.val || sk.stats);
  if (r === 'extra') return !!(sk.hits || sk.points || sk.ticks || sk.count);
  if (r === 'area') return !!(sk.radius || sk.width || sk.range || sk.arc);
  return sk.kind !== 'buff';                                               // 타격 효과(관통·치명·도트·감속)는 피해 스킬만
}
// 룬을 반영한 스킬 표(순수, 원본은 그대로). 타격 효과 룬(pierce·crit·venom·frost)은 표를 바꾸지 않는다(combat.js가 처리).
export function runeSkill(sk, r) {
  if (!r || !runeFits(sk, r)) return sk;
  const o = { ...sk }, X = RUNES[r];
  if (r === 'power') { for (const k of ['mult', 'dps', 'dot', 'val']) if (o[k]) o[k] *= X.mult; if (o.stats) o.stats = Object.fromEntries(Object.entries(o.stats).map(([k, v]) => [k, v * X.mult])); }
  else if (r === 'extra') { const k = ['hits', 'points', 'ticks', 'count'].find((q) => o[q]); o[k] += 1; }
  else if (r === 'area') { if (o.radius) o.radius *= X.area; if (o.width) o.width *= X.area; if (o.range) o.range *= 1.2; if (o.arc) o.arc = Math.min(360, o.arc + 30); }
  else if (r === 'haste') o.cd *= X.cd;
  return o;
}
export function equipRuneBlock(state, id, r) {
  if (!RUNES[r]) return '없는 룬';
  if (!state.skills[id]) return '미보유';
  if (!runeSlotOpen(state, id)) return `Lv.${runeUnlockLv(id) ?? '-'} 해금`;
  if (!runeFits(SKILLS[id], r)) return '효과 없음';
  if (R(state).eq[id] === r) return '장착중';
  if (runeFree(state, r) <= 0) return '룬 없음';
  return '';
}
export function equipRune(state, id, r) { if (equipRuneBlock(state, id, r)) return false; R(state).eq[id] = r; return true; }   // 다른 룬이 끼워져 있으면 교체(빠진 룬은 보유로)
export function unequipRune(state, id) { if (!R(state).eq[id]) return false; delete state.runes.eq[id]; return true; }
// 조각 RUNE_CRAFT개 → 무작위 룬(종류 균등). 반환 종류 | null
export function craftRune(state, rng = Math.random) {
  const rs = R(state); if (rs.shards < RUNE_CRAFT) return null;
  const ks = Object.keys(RUNES), r = ks[Math.min(ks.length - 1, Math.floor(rng() * ks.length))];
  rs.shards -= RUNE_CRAFT; rs.owned[r] = (rs.owned[r] || 0) + 1; return r;
}
// 교환 합성: 장착하지 않은 같은 룬 RUNE_SWAP개 → 원하는 종류 1개
export const swapRuneBlock = (state, from, to) => (!RUNES[from] || !RUNES[to] || from === to ? '종류 선택' : runeFree(state, from) < RUNE_SWAP ? `${RUNES[from].name} ${Math.max(0, runeFree(state, from))}/${RUNE_SWAP}` : '');
export function swapRune(state, from, to) {
  if (swapRuneBlock(state, from, to)) return false;
  const o = R(state).owned; o[from] -= RUNE_SWAP; if (!o[from]) delete o[from]; o[to] = (o[to] || 0) + 1; return true;
}
// 저장 검증(순수): 숫자·종류·스킬 id를 거르고, 장착 수가 보유보다 많으면 넘치는 장착을 뺀다.
export function sanitizeRunes(raw) {
  const out = newRunes(), ok = (v) => typeof v === 'number' && Number.isFinite(v);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  out.shards = ok(raw.shards) ? Math.min(1e9, Math.max(0, Math.floor(raw.shards))) : 0;
  if (raw.owned && typeof raw.owned === 'object') for (const r of Object.keys(RUNES)) { const n = raw.owned[r]; if (ok(n) && n >= 1) out.owned[r] = Math.min(1e9, Math.floor(n)); }
  if (raw.eq && typeof raw.eq === 'object') for (const id of Object.keys(raw.eq)) { const r = raw.eq[id]; if (SKILLS[id] && SKILLS[id].kind !== 'passive' && RUNES[r] && runeFits(SKILLS[id], r) && (out.owned[r] || 0) > Object.values(out.eq).filter((x) => x === r).length) out.eq[id] = r; }
  return out;
}
