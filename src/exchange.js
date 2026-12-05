// exchange.js — 골드 → 강화석 교환(12/05 QA2 잔여 1: S21~23에서 골드 3만 잉여·강화석 0~70). 순수 함수, 장비 탭 UI(ui.js)가 쓴다.
// 가정: 가격 = 최고 스테이지의 "처치 1회 골드 ÷ 처치 1회 강화석" × EXCHANGE.priceMul(드랍으로 얻는 비율보다 비싸 사냥이 항상 이득). 일일 한도 = 처치 EXCHANGE.capKills회분 강화석(최고 스테이지 기준) → 골드 인플레이션·무한 교환 방지.
// 한계: 로컬 저장(시계 조작 가능, missions.js와 같음). 날짜 판정은 missions.js dayKey·lastSeen 규칙을 그대로 쓴다.
import { EXCHANGE } from './data.js';
import { killReward } from './stage.js';
import { dayKey } from './missions.js';

export const newExchange = () => ({ day: '', n: 0 });
export const exchangeDay = (state, now = Date.now()) => dayKey(Math.max(now, state.lastSeen || 0));
// 강화석 1개 가격(골드, 정수 올림). 최고 스테이지 best 기준.
export function exchangePrice(best) {
  const r = killReward(Math.max(1, best | 0)), per = Math.max(1, r.stones);
  return Math.max(EXCHANGE.minPrice, Math.ceil((r.gold / per) * EXCHANGE.priceMul));
}
export const exchangeCap = (best) => EXCHANGE.capKills * Math.max(1, killReward(Math.max(1, best | 0)).stones);
// 오늘 상태 { price, cap, used, left, afford(골드로 살 수 있는 최대, 한도 반영) }. 날짜가 바뀌었으면 used 0으로 본다(상태는 안 바꿈).
export function exchangeInfo(state, now = Date.now()) {
  const best = state.stage.best, price = exchangePrice(best), cap = exchangeCap(best), ex = state.exchange, used = ex && ex.day === exchangeDay(state, now) ? ex.n : 0, left = Math.max(0, cap - used);
  return { price, cap, used, left, afford: Math.min(left, Math.floor(state.cur.gold / price)) };
}
// n개 교환(n이 afford보다 크면 afford로 줄임, 'max'면 afford 전부). 성공이면 { stones, gold }, 못 하면 null.
export function exchangeStones(state, n, now = Date.now()) {
  const i = exchangeInfo(state, now), k = n === 'max' ? i.afford : Math.min(Math.floor(n), i.afford);
  if (!(k >= 1)) return null;
  const gold = k * i.price, day = exchangeDay(state, now);
  if (!state.exchange || state.exchange.day !== day) state.exchange = { day, n: 0 };
  state.exchange.n += k; state.cur.gold -= gold; state.cur.stones += k;
  return { stones: k, gold };
}
// 저장 검증: 모양이 이상하면 빈 값(오늘 한도 새로 시작).
export function sanitizeExchange(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.day) || typeof raw.n !== 'number' || !Number.isFinite(raw.n) || raw.n < 0) return newExchange();
  return { day: raw.day, n: Math.min(Math.floor(raw.n), 1e12) };
}
