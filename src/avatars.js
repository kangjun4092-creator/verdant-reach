// avatars.js — 아바타 보유·선택·조각 레벨업·보유 효과 합산·소환 풀·저장 검증(전부 순수 함수). 외형(몸 시트 합성)은 layers.js, 화면은 ui.js 아바타 탭. (SPEC 13장 6항, ROADMAP 9단계)
// ✏️ 수정 포인트: 목록·등급·효과·조각 표는 data.js AVATAR, 소환 확률·가격은 data.js SUMMON.types.avatar, 이름은 i18n.js KO.avatars.
// 6종(E3): 리네 D·들바람 C·볕결 B·하늘매 A·달그늘 S·금빛별 SS. 조각 표는 등급별(data.js AVATAR.shardsNeed), 합산은 AVATAR.cap으로 자른다.
// 한계: 레벨업은 조각이 모이면 자동(버튼 없음). 최대 레벨 이후 조각은 쌓이기만 하고 쓰이지 않는다.
// 가정: 리네는 항상 보유(저장이 깨져도 복구). 선택한 아바타가 보유 목록에 없으면 리네로 되돌린다.
import { AVATAR, GRADES } from './data.js';
import { KO } from './i18n.js';

export const AVATAR_IDS = Object.keys(AVATAR.list).sort((a, b) => GRADES.indexOf(AVATAR.list[a].grade) - GRADES.indexOf(AVATAR.list[b].grade));   // 등급 순(탭 목록 순서)
export const BASE_AVATAR = AVATAR_IDS.find((id) => AVATAR.list[id].base);
export const newAvatars = () => ({ owned: { [BASE_AVATAR]: { level: 1, shards: 0 } }, selected: BASE_AVATAR });

// 아바타 id의 레벨 L → L+1 필요 조각(등급별 표). 최대 레벨·표 없는 등급(리네 D)이면 Infinity
export const shardsNeed = (L, id) => (L >= AVATAR.maxLevel ? Infinity : AVATAR.shardsNeed[AVATAR.list[id]?.grade]?.[L - 1] ?? Infinity);

// 소환 풀: 기본 아바타를 뺀 그 등급 아바타 id 목록
export const avatarPool = (grade) => AVATAR_IDS.filter((id) => !AVATAR.list[id].base && AVATAR.list[id].grade === grade);

// 획득 1회: 처음이면 보유(Lv1), 이미 있으면 조각 +1 후 모인 만큼 자동 레벨업. → { isNew, shards(이번 조각), levelUp(오른 레벨 수) }
export function grantAvatar(av, id) {
  const o = av.owned[id];
  if (!o) { av.owned[id] = { level: 1, shards: 0 }; return { isNew: true, shards: 0, levelUp: 0 }; }
  o.shards++;
  let up = 0;
  while (o.level < AVATAR.maxLevel && o.shards >= shardsNeed(o.level, id)) { o.shards -= shardsNeed(o.level, id); o.level++; up++; }
  return { isNew: false, shards: 1, levelUp: up };
}

// 보유 효과 합산(보유한 모든 아바타, 선택 무관): AVATAR.cap의 키 전부(없으면 0), 각각 상한으로 자른다.
export function avatarStats(av) {
  const r = Object.fromEntries(Object.keys(AVATAR.cap).map((k) => [k, 0]));
  const owned = av?.owned || {};
  for (const id in owned) { const d = AVATAR.list[id]; if (!d) continue; for (const k in d.per) r[k] += d.per[k] * owned[id].level; }
  for (const k in r) r[k] = Math.min(r[k], AVATAR.cap[k]);
  return r;
}
// 효과 1개 문구: critDmg는 % 포인트 그대로, 나머지는 ×100
export const statText = (k, v) => `${KO.avatarStat[k] ?? k} +${+(k === 'critDmg' ? v : v * 100).toFixed(1)}%`;

// 효과 문구(레벨 L 기준). 효과 없음이면 '보유 효과 없음'
export function avatarEffectText(id, L) {
  const per = AVATAR.list[id]?.per || {}, ks = Object.keys(per);
  if (!ks.length) return '보유 효과 없음';
  return ks.map((k) => statText(k, per[k] * L)).join(' · ');
}

export function selectAvatar(state, id) {
  if (!state.avatars?.owned[id]) return false;
  state.avatars.selected = id; return true;
}

// 저장 검증: 모양이 이상하면 기본값, 알 수 없는 id는 버림, 레벨 1~최대·조각 0 이상 정수, 리네는 항상 보유, 선택은 보유한 것만.
export function sanitizeAvatars(raw) {
  const out = newAvatars();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const owned = raw.owned && typeof raw.owned === 'object' && !Array.isArray(raw.owned) ? raw.owned : {};
  const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(typeof v === 'number' && Number.isFinite(v) ? v : lo)));
  for (const id of AVATAR_IDS) {
    const o = owned[id]; if (!o || typeof o !== 'object') continue;
    out.owned[id] = { level: int(o.level, 1, AVATAR.maxLevel), shards: int(o.shards, 0, 1e9) };
  }
  if (typeof raw.selected === 'string' && out.owned[raw.selected]) out.selected = raw.selected;
  return out;
}
