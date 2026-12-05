// pets.js — 펫 장착·레벨업(중복 장수 + 속성 재료)·버프 합산·필드에서 따라다니기. (SPEC 4-6)
// 12/05: 펫 모험(파견) 삭제(사용자 피드백 8). 속성 재료는 몬스터 드랍(drops.js). 펫 획득은 소환 그대로.
// 한계: 펫은 공격하지 않고 버프만 준다.
import { PETS, PET_GRADES, PET_MAX, PET_MAT_PER_LV, ACTOR_ANIM, SPR } from './data.js';

export const petGradeNo = (grade) => PET_GRADES.indexOf(grade) + 1;           // d=1 ... a=4
export const petCardsNeed = (grade, L) => petGradeNo(grade) * L;               // L → L+1 필요한 중복 장수
export const petMatNeed = (L) => PET_MAT_PER_LV * L;                           // L → L+1 필요한 속성 재료
export const petMaxLevel = (grade) => PET_MAX[grade];

export function levelUpBlock(state, id) {
  const own = state.pets[id]; if (!own) return '미보유';
  const def = PETS[id];
  if (own.level >= petMaxLevel(def.grade)) return '최대 레벨';
  if (own.count < petCardsNeed(def.grade, own.level)) return '중복 부족';
  if (state.mats[def.el] < petMatNeed(own.level)) return '재료 부족';
  return '';
}
export function levelUpPet(state, id) {
  if (levelUpBlock(state, id)) return false;
  const own = state.pets[id], def = PETS[id];
  own.count -= petCardsNeed(def.grade, own.level); state.mats[def.el] -= petMatNeed(own.level); own.level++;
  return true;
}

export function equipBlock(state, id) {
  return state.pets[id] ? '' : '미보유';
}
export function equipPet(state, id) {
  if (equipBlock(state, id)) return false;
  state.petEquipped = id; return true;
}

// 장착 펫의 버프 합계 { atkPct, hpPct, crit, critDmg } (레벨 × 레벨당 값). 없으면 전부 0.
export function petBuff(state) {
  const r = { atkPct: 0, hpPct: 0, crit: 0, critDmg: 0 }, id = state.petEquipped, own = id && state.pets[id];
  if (own && PETS[id]) r[PETS[id].stat] += PETS[id].val * own.level;
  return r;
}

// 필드에서 Rine 옆(왼쪽 아래)을 따라다닌다: 목표 지점으로 부드럽게 접근. 장착 펫이 없으면 아무것도 안 함.
// 시트 상태(actors.js): 속도 > ACTOR_ANIM.petMoveEps면 걷기, 아니면 대기. 좌우 반전은 이동 방향(멈추면 마지막 방향 유지). cheerT는 응원 시작 후 경과 초(combat·stage가 0으로 시작).
export function updatePet(state, world, dt) {
  if (!state.petEquipped) return;
  const p = world.pet, h = world.hero, tx = h.x - 34 * SPR, ty = h.y + 8 * SPR, k = Math.min(1, dt * 5), x0 = p.x, y0 = p.y;
  p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
  const vx = dt > 0 ? (p.x - x0) / dt : 0, vy = dt > 0 ? (p.y - y0) / dt : 0;
  p.moving = Math.hypot(vx, vy) > ACTOR_ANIM.petMoveEps;
  if (Math.abs(vx) > ACTOR_ANIM.petMoveEps / 2) p.face = vx < 0 ? -1 : 1;
  if (p.cheerT != null) p.cheerT += dt;
}
