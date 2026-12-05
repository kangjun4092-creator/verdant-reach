// actors.js — 몬스터·보스·펫 상태 시트 선택(순수 함수) + 몬스터 이름표 알파·엘리트 크기: 상태(걷기·공격·정지·대기·응원) → 시트 id·프레임·좌우 반전·y 오프셋(점프·호버)·돌진 오프셋·그림자 배율. 그림은 render.js, 피해 타이밍은 combat.js(hitSec). (7C)
// ✏️ 수정 포인트: 움직임 수치는 data.js MON_MOTION·ACTOR_ANIM. 상태 이름 = manifest 접미사(<id>_walk·_atk / pet_<이름>_walk·_idle·_cheer).
// 한계: 피격 시트는 없다(점멸·넉백은 기존 render/feel). 공격 중에도 이동 로직은 그대로라 다가오면서 공격 시트가 나올 수 있다(공격이 걷기보다 우선). 루프 프레임은 world.t(+개체 위상 ph) 기준이라 걷기로 바뀔 때 0프레임부터 시작하지 않는다.
// 가정: 시트는 오른쪽을 본다(face < 0이면 반전). 몬스터·보스는 idle 시트가 없어 정지 = 기존 <id> 2프레임(설계상이라 경고 없음). walk/atk/idle/cheer 시트가 없으면 기존 <id>로 폴백(fellBack=true → 호출자가 경고 1회).
import { ANIM_FPS, MON_MOTION, ACTOR_ANIM, MON_LABEL, ELITE, SIZE } from './data.js';
import { frameIndex, animSec } from './anim.js';

// 종류별 움직임(없는 키는 default, 보스는 boss 값 위에 개별 값)
export const motionOf = (id, boss = false) => ({ ...MON_MOTION.default, ...(boss ? MON_MOTION.boss : null), ...MON_MOTION[id] });
// 단발 시트 안에서 피해가 들어가는 시점(초) = hitFrame번째 프레임이 시작하는 순간. 시트가 없으면 0(즉시 = 기존 동작).
export const hitSec = (meta, hitFrame) => (meta ? Math.min(hitFrame, meta.frames - 1) / meta.fps : 0);
// 걷기 점프: cycle초(걷기 시트 1주기)에 한 번 튄다. 0 = 바닥(착지), -hop = 꼭대기.
export const hopY = (t, cycle, hop) => -hop * Math.abs(Math.sin((Math.PI * t) / cycle));
// 호버: ±amp px 사인
export const hoverY = (t, amp, period = ACTOR_ANIM.hoverSec) => amp * Math.sin((2 * Math.PI * t) / period);
// 돌진 곡선 0 → 1(시트 중간) → 0
export const lungeK = (t, dur) => (t <= 0 || t >= dur ? 0 : Math.sin((Math.PI * t) / dur));
// 상태 → 시트 id. 'base'는 기존 <id>. 상태 시트가 없으면 <id>로 폴백.
export function sheetFor(base, st, meta) {
  if (st === 'base') return { id: base, fellBack: false };
  const want = base + '_' + st;
  return meta(want) ? { id: want, fellBack: false } : { id: base, fellBack: true, want };
}

// kind: 'mon' | 'boss' | 'pet'. id: 기본 시트 id(mon_*, boss_*, pet_*). o: { moving, face, atkT(공격 시작 후 초), atkDir{x,y}, cheerT(응원 시작 후 초), ph(위상) }.
// now: world.t. meta(id) → manifest 항목 { frames, fps, loop } 또는 undefined(테스트는 모의 함수).
export function actorPose(kind, id, o, now, meta) {
  const pet = kind === 'pet', shot = pet ? 'cheer' : 'atk', T = pet ? o.cheerT : o.atkT, ph = o.ph || 0;
  const shotSec = animSec(meta(id + '_' + shot)), busy = T != null && T >= 0 && T < shotSec;
  const st = busy ? shot : o.moving ? 'walk' : pet ? 'idle' : 'base';
  const s = sheetFor(id, st, meta), m = meta(s.id), tt = busy ? T : now + ph;
  const frames = m?.frames ?? 2, fps = m?.fps ?? ANIM_FPS, loop = m?.loop ?? true;
  const mo = pet ? { hop: 0, hover: 0, lunge: 0 } : motionOf(id, kind === 'boss');
  let y = hoverY(now + ph, mo.hover), lx = 0, ly = 0, shadow = 1;
  if (st === 'walk' && mo.hop) { const hy = hopY(tt, frames / fps, mo.hop); y += hy; shadow = 1 - ACTOR_ANIM.hopShadow * (-hy / mo.hop); }
  if (s.id === id) y += pet ? Math.sin(now * 5 + 1) * 2 : Math.sin(now * 3 + ph) * 1;   // 기존 2프레임 그림: 예전 대기 흔들기 유지
  if (busy && mo.lunge && o.atkDir) { const k = lungeK(T, shotSec) * mo.lunge; lx = o.atkDir.x * k; ly = o.atkDir.y * k; }
  return { id: s.id, frame: frameIndex(tt, fps, frames, loop), flip: o.face < 0, y, lx, ly, shadow, state: st, fellBack: s.fellBack, want: s.want };
}

// 몬스터 이름표 알파(순수): 등장 후 showSec초 = 1, 그 뒤 fadeSec초 동안 0으로. 엘리트는 항상 1. age = world.t - born(없으면 0 = 막 등장).
export function labelAlpha(age, elite = false) {
  if (elite) return 1;
  const a = Math.max(0, age || 0);
  return a <= MON_LABEL.showSec ? 1 : Math.max(0, 1 - (a - MON_LABEL.showSec) / MON_LABEL.fadeSec);
}
// 몬스터 표시 높이(엘리트 = ×ELITE.scale). 판정 거리는 그대로(그림만 크다).
export const monSize = (m) => SIZE.monster * (m && m.elite ? ELITE.scale : 1);
