// missions.js — 로컬 일일 미션: 날짜 판정·진행 가산·수령·초기화(순수 함수, 서버 없음). 진행은 전투·스테이지·소환·강화·스킬·펫·레벨업 지점이 bumpMission으로 센다. (SPEC 13장 7항)
// 한계: 로컬 저장이라 시계를 앞으로 돌려 하루치를 미리 받는 것·localStorage 직접 수정은 막을 수 없다. 시계를 앞으로 돌렸다 되돌리면 lastSeen이 앞서 있어 실제 다음 날 초기화가 그만큼 늦어진다.
// 가정: "날짜" = 기기 로컬 날짜(YYYY-MM-DD). 판정 시각 = max(지금, lastSeen) → 시계를 과거로 돌려도 날짜가 뒤로 가지 않고, 미션 날짜보다 이전 날짜는 무시해 초기화가 반복되지 않는다.
// ✏️ 수정 포인트: 목록·목표·보상은 data.js MISSIONS, 문구는 i18n.js KO.missions.
import { MISSIONS } from './data.js';

const pad = (n) => String(n).padStart(2, '0');
// ms → 로컬 날짜 'YYYY-MM-DD'
export const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const newMissions = (day = '') => ({ day, prog: {}, claimed: {} });

// 새 날짜면 초기화(true). 판정 날짜가 저장된 날짜보다 같거나 과거면 그대로(false).
export function checkMissionDay(state, now = Date.now()) {
  const day = dayKey(Math.max(now, state.lastSeen || 0));
  if (state.missions && day <= state.missions.day) return false;              // 'YYYY-MM-DD'는 문자열 비교 = 날짜 비교
  state.missions = newMissions(day); return true;
}

// 진행 가산. 미션 상태가 없으면(옛 저장·테스트 state) 조용히 무시.
export function bumpMission(state, id, n = 1) {
  const m = state.missions; if (!m || !(n > 0)) return;
  m.prog[id] = (m.prog[id] || 0) + n;
}

const def = (id) => MISSIONS.find((d) => d.id === id);
export const missionProgress = (state, id) => Math.min(def(id)?.need ?? 0, state.missions?.prog[id] || 0);
export const canClaimMission = (state, id) => !!def(id) && !!state.missions && !state.missions.claimed[id] && (state.missions.prog[id] || 0) >= def(id).need;
export const anyMissionReady = (state) => MISSIONS.some((d) => canClaimMission(state, d.id));

// 수령: 보상 지급 후 보상 { gems, stones, gold }을 돌려준다. 받을 수 없으면 null.
export function claimMission(state, id) {
  if (!canClaimMission(state, id)) return null;
  const r = { gems: 0, stones: 0, gold: 0, ...def(id).reward };
  state.cur.gems += r.gems; state.cur.stones += r.stones; state.cur.gold += r.gold;
  state.missions.claimed[id] = true; return r;
}
// 모두 받기: 받은 보상 합계(받은 게 없으면 count 0)
export function claimAllMissions(state) {
  const sum = { gems: 0, stones: 0, gold: 0, count: 0 };
  for (const d of MISSIONS) { const r = claimMission(state, d.id); if (r) { sum.gems += r.gems; sum.stones += r.stones; sum.gold += r.gold; sum.count++; } }
  return sum;
}

// 저장 검증: 모양이 이상하면 빈 미션(다음 판정 때 오늘 날짜로 시작), 알 수 없는 id·음수·비숫자는 버린다.
export function sanitizeMissions(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.day !== 'string' || !(raw.day === '' || DAY_RE.test(raw.day))) return newMissions();
  const m = newMissions(raw.day), p = raw.prog && typeof raw.prog === 'object' ? raw.prog : {}, c = raw.claimed && typeof raw.claimed === 'object' ? raw.claimed : {};
  for (const d of MISSIONS) {
    const v = p[d.id]; if (typeof v === 'number' && Number.isFinite(v) && v > 0) m.prog[d.id] = Math.min(Math.floor(v), 1e15);
    if (c[d.id] === true) m.claimed[d.id] = true;
  }
  return m;
}
