// anim.js — Rine 시트 재생 규칙(순수 함수): 프레임 인덱스, 단발 종료, 상태 전환. 그림은 render.js, 길이·fps는 manifest(assets.js). (SPEC 8-1)
// ✏️ 수정 포인트: ONE_SHOT(단발 상태 이름). fps·loop는 manifest가 정한다.
// 한계: 무기별 통짜 시트 선택은 rinaSheet(순수) — 9단계부터는 아바타 몸 시트 + 무기 레이어(layers.js heroSheet)가 우선이고 rinaSheet는 폴백. 단발(공격·피격)이 끝나면 "지금 움직이는지"로 걷기/대기를 고른다(진짜 이전 상태를 기억하진 않음). 피격은 공격을 끊고, 공격은 피격·다른 공격을 끊지 못한다.
// 가정: manifest에 시트가 없으면 meta가 없는 것으로 보고 단발 길이는 data.js ATK_ANIM_FALLBACK_SEC를 쓴다.
import { ATK_ANIM_FALLBACK_SEC, RINA_ANIM, RINA_ANIM_DAGGER, GREATSWORD } from './data.js';

const ONE_SHOT = ['hurt', 'bow', 'dagger', 'greatsword', 'cast'];
const EPS = 1e-9;

// 단발(공격·피격) 시트 재생 중인가: 이때 Rine는 이동하지 않는다.
export const animBusy = (a) => ONE_SHOT.includes(a.name);
export const newAnim = () => ({ name: 'idle', t: 0 });
// t초 경과 시점의 프레임 번호. loop면 순환, 단발이면 마지막 프레임에서 멈춤.
export const frameIndex = (t, fps, frames, loop) => { const i = Math.max(0, Math.floor(t * fps + EPS)); return loop ? i % frames : Math.min(i, frames - 1); };   // 음수 시간 → 0프레임
// 단발이 끝났는가(loop면 항상 false)
export const animDone = (t, fps, frames, loop) => !loop && t * fps >= frames - EPS;
// 시트 1회 재생 시간(초). meta 없으면 대체값.
// 대검(name 'greatsword')은 시트가 없어도 느린 휘두르기 길이(몸 시트 4프레임 ÷ GREATSWORD.fps)를 쓴다(테스트·시뮬이 실제 템포와 같게).
export const animSec = (meta, name = '') => (meta ? meta.frames / meta.fps : name === 'greatsword' ? 4 / GREATSWORD.fps : ATK_ANIM_FALLBACK_SEC);
const isOneShot = (name, meta) => (meta ? !meta.loop : ONE_SHOT.includes(name));

// 이벤트 요청: 'hurt' | 'bow' | 'dagger'. 피격은 항상(이미 피격 중이면 재시작 안 함), 공격은 단발 재생 중이 아닐 때만.
export function requestAnim(a, name) {
  if (name === 'cast') { if (a.name !== 'hurt' && a.name !== 'cast') { a.name = 'cast'; a.t = 0; } return; }   // 시전은 공격을 끊고 시작(피격·시전 중이면 무시)
  if (name === 'hurt') { if (a.name !== 'hurt') { a.name = 'hurt'; a.t = 0; } return; }
  if (ONE_SHOT.includes(a.name)) return;
  a.name = name; a.t = 0;
}

// 매 프레임: 시간 진행, 단발 종료 시 걷기/대기 복귀, 루프 상태는 moving에 맞춰 걷기↔대기. getMeta(name) → manifest 항목 또는 undefined.
export function stepAnim(a, dt, moving, getMeta) {
  a.t += dt;
  const meta = getMeta(a.name), base = moving ? 'walk' : 'idle';
  if (isOneShot(a.name, meta)) {
    if (a.t >= animSec(meta, a.name) - EPS) { a.name = base; a.t = 0; }
  } else if (a.name !== base) { a.name = base; a.t = 0; }
}

// 무기·상태 → 시트 id. has(id)가 false면(manifest에 없음) 기존 시트로 폴백하고 fellBack=true(호출자가 경고 1회).
export function rinaSheet(weapon, name, has) {
  const nm = name === 'greatsword' ? 'dagger' : name, want = weapon === 'dagger' || weapon === 'greatsword' ? RINA_ANIM_DAGGER[nm] : RINA_ANIM[name];   // 대검 폴백 = 단검 통짜 시트
  if (has(want)) return { id: want, fellBack: false };
  return { id: RINA_ANIM[nm], fellBack: want !== RINA_ANIM[nm] };
}
