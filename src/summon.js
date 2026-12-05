// summon.js — 소환 확률 표 정규화, 뽑기(장비·스킬 카드·펫·아바타), 소환 레벨. 젬 전용 가상 재화, 실결제 없음. (SPEC 4-7)
// 천장(pity): SUMMON.types[type].pity = { 등급: N }. 카운터는 state.summonPity[type][등급](그 등급 이상이 안 나온 연속 횟수, 0~N-1).
//   state.js·save.js 밖에 두어(수정 범위 제한) 이 파일의 pityOf가 없는 필드(옛 저장)·깨진 값을 0~N-1 정수로 고친다. deserialize는 모르는 최상위 필드를 그대로 두므로 저장·복원된다.
// 한계: 소환 레벨은 한 번 뽑을 때마다 XP +1을 받고, 10·50회 중간에 레벨이 오르면 남은 뽑기부터 새 확률을 쓴다(가정).
// ✏️ 수정 포인트: 가격·횟수·확률·레벨업 XP는 data.js SUMMON(가격 = 종류별 cost1(없으면 공통 cost1) × 횟수, 1:10:50 할인 없음).
import { SUMMON, SKILLS, PARTS, PETS, GRADES } from './data.js';
import { itemKey, addItem } from './items.js';
import { bumpMission } from './missions.js';
import { itemNameKo, skillName, petName, avatarName } from './i18n.js';
import { avatarPool, grantAvatar } from './avatars.js';
import { weaponMix, fixWeaponPart } from './drops.js';
import { canSlot, slotsOf } from './skills.js';

// 가중치 → 합 1 확률. 합이 0 이하이거나 음수 칸이 있으면 오류.
export function normalize(w) {
  const sum = w.reduce((a, b) => a + b, 0);
  if (!(sum > 0) || w.some((x) => x < 0 || !Number.isFinite(x))) throw new Error('소환 확률 표 오류: 합이 0 이하이거나 잘못된 값');
  return w.map((x) => x / sum);
}

// r ∈ [0,1) → 칸 번호. 누적합으로 고르고, 확률 0인 칸은 절대 안 고른다(부동소수 오차로 넘치면 마지막 0 아닌 칸).
export function pickIndex(probs, r) {
  let acc = 0, last = -1;
  for (let i = 0; i < probs.length; i++) {
    if (probs[i] <= 0) continue;
    last = i; acc += probs[i];
    if (r < acc) return i;
  }
  return last;
}

// 화면용: 종류·소환 레벨 → { grades, probs(합 1) }
export function summonTable(type, level) {
  const t = SUMMON.types[type];
  return { grades: t.grades, probs: normalize(t.weights[level - 1]) };
}

// 스킬 카드 등급 풀(10A): [{ id, w }] — w = SKILLS[id].pw(기본 1). 합성으로도 얻는 sss(숲지기 정령·안개 분신)는 0.5라 소환 확률이 낮다.
export const skillPool = (grade) => Object.keys(SKILLS).filter((k) => SKILLS[k].grade === grade).map((id) => ({ id, w: SKILLS[id].pw ?? 1 }));
// 12/05 QA(단검 유저가 젬을 써도 단검 슬롯이 3/5): 등급을 뽑은 뒤 종류(활·단검·패시브) 중 그 등급에 있는 것을 균등하게 고르고, 그 안에서 pw 가중치.
//   종류 안에서는 pw / (그 종류 스킬 수)라 합성용 sss(pw 0.5)는 같은 종류 다른 스킬의 절반. 마지막에 합 1로 맞춘다. 예: b등급 활 3·단검 3·패시브 2 = 종류마다 1/3. 순수.
export const skillCat = (id) => (SKILLS[id].kind === 'passive' ? 'passive' : SKILLS[id].weapon);
//   12/05 QA2: focus(= 지금 쓰는 무기 'bow'|'dagger')가 있으면 그 무기 스킬 종류에 FOCUS_MUL배 가중(무기 우선, 다른 종류도 계속 나옴).
export const FOCUS_MUL = 2;
export function skillPickWeights(pool, focus = '') {
  const n = (c) => pool.filter((p) => skillCat(p.id) === c).length, raw = pool.map((p) => p.w / n(skillCat(p.id)) * (focus && skillCat(p.id) === focus ? FOCUS_MUL : 1)), tot = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => v / tot);
}
// 화면·테스트용: 소환 레벨 → { 스킬 id: 확률 } (등급 확률 × 등급 안 가중치 비율, 합 1)
export function skillPickProbs(level, focus = '') {
  const { grades, probs } = summonTable('skill', level), out = {};
  grades.forEach((g, i) => { const pool = skillPool(g), k = skillPickWeights(pool, focus); pool.forEach((p, j) => { out[p.id] = probs[i] * k[j]; }); });
  return out;
}

// 천장 카운터(정리된 사본을 state에 다시 넣고 돌려준다): { 등급: 연속 미출현 횟수 }. 규칙에 없는 등급·음수·NaN·상한 초과는 고친다.
export function pityOf(state, type) {
  const rules = SUMMON.types[type].pity || {}, all = state.summonPity && typeof state.summonPity === 'object' ? state.summonPity : (state.summonPity = {});
  const cur = all[type] && typeof all[type] === 'object' ? all[type] : {}, out = {};
  for (const g in rules) { const v = cur[g]; out[g] = Number.isFinite(v) ? Math.min(rules[g] - 1, Math.max(0, Math.floor(v))) : 0; }
  return (all[type] = out);
}

// 등급 번호 고르기 + 천장 적용·카운터 갱신. 높은 등급 규칙부터 보고, 보장 차례면 "그 등급 이상" 칸만 남겨 다시 뽑는다(그 칸이 현재 레벨에서 모두 0이면 그 등급).
function rollGrade(state, type, grades, probs, rng) {
  const rules = SUMMON.types[type].pity || {}, cnt = pityOf(state, type), rank = (g) => grades.indexOf(g);
  let gi = pickIndex(probs, rng()), forced = false;
  for (const g of Object.keys(rules).sort((a, b) => rank(b) - rank(a))) {
    const r = rank(g); if (gi >= r || cnt[g] < rules[g] - 1) continue;
    const only = probs.map((p, i) => (i >= r ? p : 0));
    gi = only.some((p) => p > 0) ? pickIndex(normalize(only), rng()) : r; forced = true; break;
  }
  for (const g in rules) cnt[g] = gi >= rank(g) ? 0 : cnt[g] + 1;
  return { gi, forced };
}

export const summonCost =(n, type) => (SUMMON.types[type]?.cost1 ?? SUMMON.cost1) * n;
export const MAX_SUMMON_LV = SUMMON.xpNeed.length + 1;

export function summonBlock(state, n, type) {
  return state.cur.gems < summonCost(n, type) ? '젬 부족' : '';
}

// 뽑기 1회의 결과를 state에 반영. { type, grade, id, name, isNew }
function pullOne(state, type, rng) {
  const lv = state.summon[type].level, { grades, probs } = summonTable(type, lv);
  const { gi, forced } = rollGrade(state, type, grades, probs, rng), grade = grades[gi], pity = forced || undefined;   // pity = 천장으로 나온 결과(화면 표시용, 없으면 필드 없음)
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  if (type === 'equip') {                                                     // 부위 6종 균등(활·단검 자리 = 무기, 대검은 그 안에서 3종 보유 수 반대 보정 drops.js fixWeaponPart·weaponMix, 12/05), 성급 1
    const part = fixWeaponPart(pick(Object.keys(PARTS).filter((p) => p !== 'greatsword')), weaponMix(state), rng), key = itemKey(part, GRADES.indexOf(grade), 1);
    const isNew = !state.items[key]; addItem(state, key, 1, rng, 'summon');
    return { type, grade, id: key, name: `${itemNameKo(part, GRADES.indexOf(grade))} ★1`, isNew, pity };   // name = 화면 표시용 한글
  }
  if (type === 'skill') {                                                     // 등급을 뽑은 뒤 그 등급 스킬 중 가중치(pw, 기본 1) 1장. 첫 카드는 해금(레벨 1)
    const pool = skillPool(grade), id = pool[pickIndex(skillPickWeights(pool, state.weapon), rng())].id, isNew = !state.skills[id];
    if (isNew) {                                                              // 12/06: 새 스킬은 그 무기의 첫 빈 슬롯에 자동 배치(기존 칸 순서는 그대로, 빈 칸이 없으면 스킬 탭에서 [장착])
      const w = SKILLS[id].weapon, sl = canSlot(w, id) ? slotsOf(state, w) : null; state.skills[id] = { level: 1, cards: 0 };
      if (sl && sl.includes(null)) { sl[sl.indexOf(null)] = id; state.skillSlots = { ...(state.skillSlots || {}), [w]: sl }; }
    } else state.skills[id].cards++;
    return { type, grade, id, name: skillName(id), isNew, pity };
  }
  if (type === 'avatar') {                                                    // 아바타: 등급 풀에서 균등 1명. 처음이면 보유, 아니면 조각 +1(모이면 자동 레벨업)
    const id = pick(avatarPool(grade)), g = grantAvatar(state.avatars, id);
    return { type, grade, id, name: avatarName(id), isNew: g.isNew, levelUp: g.levelUp || 0, tag: g.isNew ? '' : `조각 +${g.shards}` + (g.levelUp ? ` · Lv.${state.avatars.owned[id].level}` : ''), portrait: id + '_portrait', fx: SUMMON.types.avatar.fxGrade?.[grade], pity };   // fx = 연출 강도 칸(SS → SSS 최대)
  }
  const id = pick(Object.keys(PETS).filter((k) => PETS[k].grade === grade)), isNew = !state.pets[id];   // 펫: 처음이면 획득, 아니면 count+1
  if (isNew) state.pets[id] = { level: 1, count: 0 }; else state.pets[id].count++;
  return { type, grade, id, name: petName(id), isNew, pity };
}

// n회(SUMMON.counts: 1·10·50) 소환. 젬이 모자라면 null(아무것도 바꾸지 않음). 결과 배열을 돌려준다. rng 기본 Math.random. 미션 '소환 N회'에는 n만큼 센다.
export function summon(state, type, n, rng = Math.random) {
  if (!SUMMON.types[type] || !SUMMON.counts.includes(n) || summonBlock(state, n, type)) return null;
  state.cur.gems -= summonCost(n, type);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(pullOne(state, type, rng));
    const s = state.summon[type];
    if (s.level < MAX_SUMMON_LV) { s.xp++; if (s.xp >= SUMMON.xpNeed[s.level - 1]) { s.xp -= SUMMON.xpNeed[s.level - 1]; s.level++; } }
    if (s.level >= MAX_SUMMON_LV) s.xp = 0;
  }
  bumpMission(state, 'summon', n);
  return out;
}
