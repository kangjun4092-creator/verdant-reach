// drops.js — 몬스터 드랍(12/05 사용자 피드백 8): 처치 시 장비·강화석·펫 재료를 필드에 떨어뜨리고, 잠시 떠 있다가 Rine에게 날아와 자동 획득(이펙트·글자).
// 표는 data.js DROPS(확률·등급 가중치·개수). 확률·기대치 문서는 docs/DROPS.md, 시간당 획득 수는 node scripts/sim-balance.mjs 3 --drops.
// 순수 계산(dropKind·gradeWeights·rollGrade·rollDrops·dropPose·expectedPerKill)은 tests.js가 검사. 상태를 바꾸는 것은 spawnDrops·updateDrops·collectDrops·grantDrop.
// 가정: 장비는 ★1, 부위는 DROPS.parts에서 균등. 등급은 스테이지 구간(20스테이지) 표 + 정예·보스는 한 칸 올림 확률(up). 강화석은 예전처럼 처치마다 같은 양(killReward)을 "줍는" 방식으로 바꿨다(양은 그대로).
// 가정: 드랍은 스테이지 이동·보스 진입·사망(clearField)에도 사라지지 않고 계속 날아와 획득된다. 페이지를 닫을 때 남은 드랍은 즉시 획득(main.js collectDrops).
// 한계: 필드에 동시에 떠 있는 드랍은 DROPS.maxField개까지(넘으면 오래된 것부터 즉시 획득).
import { DROPS, GRADES, GRADE_COLOR, SPR, RUNE_DROP, WEAPON_PARTS } from './data.js';
import { itemKey, addItem } from './items.js';
import { isBoss } from './stage.js';
import { bumpMission } from './missions.js';
import { pushText, playFx } from './effects.js';
import { KO, itemNameKo, matName, formatNum } from './i18n.js';

// 처치 종류: 'boss'(대보스) | 'mini'(소형 보스) | 'elite' | 'normal'
export const dropKind = (s, m) => (m.boss ? (isBoss(s) ? 'boss' : 'mini') : m.elite ? 'elite' : 'normal');
// 스테이지 s의 장비 등급 가중치(D..SS). 표의 마지막 구간 이후는 마지막 줄.
export const gradeWeights = (s) => (DROPS.grades.find(([hi]) => s <= hi) || DROPS.grades[DROPS.grades.length - 1])[1];
// 등급 인덱스 하나 뽑기(+ kind의 up 확률로 한 칸 올림, DROPS.upMax(A)까지 — S·SS는 표 가중치로만)
export function rollGrade(s, kind = 'normal', rng = Math.random) {
  const w = gradeWeights(s); let r = rng() * w.reduce((a, b) => a + b, 0), g = 0;
  for (; g < w.length - 1; g++) { r -= w[g]; if (r < 0) break; }
  if (rng() < (DROPS.up[kind] || 0)) g = Math.max(g, Math.min(DROPS.upMax, g + 1));   // 올림은 upMax(A)까지, 이미 그 위(표의 S·SS)면 그대로
  return g;
}
// 무기 종류 보정(12/05 QA 단검: 40분 동안 활 6 : 단검 1로 쏠림): 무기 부위(활·단검)가 뽑히면 종류를 보유 수의 반대쪽으로 다시 고른다.
//   P(활) = (단검 보유 수 + 1) / (활 + 단검 + 2) → 적게 가진 종류가 더 잘 나와 길게 보면 반반. state 없으면 0.5(균등). 순수.
export const bowChance = (state) => { if (!state?.items) return 0.5; let b = 0, d = 0; for (const k in state.items) { const c = state.items[k]?.count || 0; if (k.startsWith('bow_')) b += c; else if (k.startsWith('dagger_')) d += c; } return (d + 1) / (b + d + 2); };
// 12/05 대검: 무기 부위(활·단검 자리)가 뽑히면 종류를 3가지 중 다시 고른다. w = 숫자(옛 호출: 활 확률 → 활/단검만) 또는 가중치 [활, 단검, 대검](weaponMix). 순수.
export const fixWeaponPart = (part, w, rng = Math.random) => {
  if (part !== 'bow' && part !== 'dagger') return part;
  if (typeof w === 'number') return rng() < w ? 'bow' : 'dagger';
  let r = rng() * w.reduce((a, b) => a + b, 0); const ws = WEAPON_PARTS;
  for (let i = 0; i < ws.length; i++) { r -= w[i]; if (r < 0) return ws[i]; }
  return ws[ws.length - 1];
};
// 무기 3종 가중치 [활, 단검, 대검]: 각 종류 = (다른 종류 보유 수 합 + 1) → 적게 가진 종류가 더 잘 나와 길게 보면 균등. state 없으면 균등. 순수.
export const weaponMix = (state) => { const n = WEAPON_PARTS.map((p) => { let c = 0; for (const k in state?.items || {}) if (k.startsWith(p + '_')) c += state.items[k]?.count || 0; return c; }), tot = n.reduce((a, b) => a + b, 0); return n.map((c) => tot - c + 1); };
// 처치 1회 드랍 목록(강화석 제외 — 호출자가 처치 보상 양을 넣는다). [{ kind:'equip', key, g } | { kind:'mat', el, n }]
// mul = 장비 개수 배율(장비 세트 drop 보너스 1 + drop, 12/05)
export function rollDrops(s, kind = 'normal', rng = Math.random, mul = 1, pBow = 0.5) {
  const out = [], E = (DROPS.equip[kind] || 0) * mul;
  let n = Math.floor(E); if (rng() < E - n) n++;                         // 1 이상 = 확정 개수(+ 소수부 확률)
  for (let i = 0; i < n; i++) { const g = rollGrade(s, kind, rng), part = fixWeaponPart(DROPS.parts[Math.min(DROPS.parts.length - 1, Math.floor(rng() * DROPS.parts.length))], pBow, rng); out.push({ kind: 'equip', key: itemKey(part, g, 1), g }); }
  const M = DROPS.mat[kind] || 0;
  if (M && rng() < Math.min(1, M)) out.push({ kind: 'mat', el: DROPS.elements[Math.min(2, Math.floor(rng() * 3))], n: matAmount(s, kind) });
  const RN = RUNE_DROP[kind] || 0; let rn = Math.floor(RN); if (rng() < RN - rn) rn++;   // 룬 조각(12/05 백로그 6): 정수부 확정 + 소수부 확률
  if (rn) out.push({ kind: 'rune', n: rn });
  return out;
}
export const matAmount = (s, kind = 'normal') => (1 + Math.floor((s - 1) / 20)) * (DROPS.matMult[kind] || 1);
// 처치 1회 기대 장비 수(시뮬·오프라인·문서)
export const expectedEquip = (kind = 'normal') => DROPS.equip[kind] || 0;

// ---- 필드 드랍 ----
// d = { kind, key|el, n, g, x0, y0(처치 위치), x, y(떨어질 바닥 지점), t } → 그릴 위치 { x, y, h(바닥 위 높이), phase: 'pop'|'rest'|'fly', a }
export function dropPose(d, hero) {
  const P = DROPS.pickup;
  if (d.t < P.pop) { const k = d.t / P.pop; return { x: d.x0 + (d.x - d.x0) * k, y: d.y0 + (d.y - d.y0) * k, h: Math.sin(Math.PI * k) * P.popH, phase: 'pop', a: 1 }; }   // 튀어 오르며 흩어짐
  if (d.t < P.delay) return { x: d.x, y: d.y, h: 2 + Math.sin((d.t - P.pop) * 6) * 1.5, phase: 'rest', a: 1 };                                            // 바닥에서 살짝 떠 있음
  const k = Math.min(1, (d.t - P.delay) / P.fly), e = k * k, tx = hero.x, ty = hero.y - 10;                                                                  // Rine에게 날아감(가속)
  return { x: d.x + (tx - d.x) * e, y: d.y + (ty - d.y) * e, h: Math.sin(Math.PI * k) * 10, phase: 'fly', a: 1 - 0.3 * k };
}
// 처치 지점에서 드랍들을 흩뿌린다(부채꼴로 겹치지 않게). rng = 흩어질 위치 난수.
export function spawnDrops(state, world, list, x, y, rng = Math.random) {
  world.drops ||= [];
  list.forEach((d, i) => {
    const a = (i / Math.max(1, list.length)) * Math.PI * 2 + rng() * 0.8, r = DROPS.pickup.scatter * (0.5 + rng() * 0.5);
    world.drops.push({ ...d, x0: x, y0: y, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.5, t: 0 });
  });
  while (world.drops.length > DROPS.maxField) grantDrop(state, world, world.drops.shift());   // 상한: 오래된 것부터 즉시 획득
}
// 실제 지급 + 획득 글자·이펙트
export function grantDrop(state, world, d, fx = true) {
  if (d.kind === 'equip') { addItem(state, d.key, 1); bumpMission(state, 'loot'); }
  else if (d.kind === 'stone') state.cur.stones += d.n;
  else if (d.kind === 'mat') state.mats[d.el] = (state.mats[d.el] || 0) + d.n;
  else if (d.kind === 'rune') { state.runes ||= { shards: 0, owned: {}, eq: {} }; state.runes.shards += d.n; }
  if (!fx) return;
  const h = world.hero, txt = d.kind === 'equip' ? `+[${GRADES[d.g]}] ${itemNameKo(d.key.split('_')[0], d.g)}` : d.kind === 'stone' ? `+${formatNum(d.n)} ${KO.ui.stone}` : d.kind === 'rune' ? `+${d.n} ${KO.ui.runeShard}` : `+${d.n} ${matName(d.el)}`;
  pushText(world.texts, h.x, h.y - 52 * SPR, txt, d.kind === 'equip' ? GRADE_COLOR[d.g] : d.kind === 'stone' ? '#94B0C2' : d.kind === 'rune' ? '#2CE8F5' : '#8DE07A');
  playFx(world, 'item', h.x, h.y - 14 * SPR);
}
// 매 프레임: 시간 진행, 날아와 닿은 것(= delay + fly 지남) 획득
export function updateDrops(state, world, dt) {
  if (!world.drops?.length) return;
  const end = DROPS.pickup.delay + DROPS.pickup.fly, keep = [];
  for (const d of world.drops) { d.t += dt; if (d.t >= end) grantDrop(state, world, d); else keep.push(d); }
  world.drops = keep;
}
// 남은 드랍 전부 즉시 획득(페이지 닫기·테스트). 이펙트 없음.
export function collectDrops(state, world) { for (const d of world.drops || []) grantDrop(state, world, d, false); if (world.drops) world.drops.length = 0; }

// ---- 오프라인(기대 드랍): 일반 몬스터 처치 수 × 확률 → 장비 개수·재료 양(소수점 버림). 실제 등급·부위는 받을 때 굴린다(applyOfflineDrops). ----
export function offlineDrops(kills, s, mul = 1) {
  const equips = Math.min(DROPS.offlineCap, Math.floor(kills * expectedEquip('normal') * mul)), mats = Math.floor(kills * DROPS.mat.normal) * matAmount(s);
  return { equips, mats, runes: Math.floor(kills * RUNE_DROP.normal) };
}
export function applyOfflineDrops(state, s, r, rng = Math.random) {
  const got = [];
  for (let i = 0; i < r.equips; i++) { const g = rollGrade(s, 'normal', rng), part = fixWeaponPart(DROPS.parts[Math.min(DROPS.parts.length - 1, Math.floor(rng() * DROPS.parts.length))], weaponMix(state), rng), key = itemKey(part, g, 1); addItem(state, key, 1, rng); got.push(g); }
  for (let i = 0; i < r.mats; i++) { const el = DROPS.elements[Math.min(2, Math.floor(rng() * 3))]; state.mats[el] = (state.mats[el] || 0) + 1; }
  if (r.runes) { state.runes ||= { shards: 0, owned: {}, eq: {} }; state.runes.shards += r.runes; }
  return got;                                                              // 등급 인덱스 목록(요약 표시용)
}
