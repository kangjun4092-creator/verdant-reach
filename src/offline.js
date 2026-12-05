// offline.js — 오프라인 보상 계산(순수 함수)과 지급. (SPEC 6장)
// 한계: 오프라인 동안 스테이지는 오르지 않고 "현재 스테이지 몬스터를 killRate로 반복 처치"한다고 가정(가장 단순). 시계(Date.now)를 믿는다.
// ✏️ 수정 포인트: 최대 시간·최소 시간은 data.js OFFLINE.
import { OFFLINE } from './data.js';
import { killReward } from './stage.js';
import { addXp } from './hero.js';
import { offlineDrops, applyOfflineDrops } from './drops.js';

// 경과 ms → 보상. 60초 미만·음수·잘못된 값이면 null(팝업 없음). 현재 스테이지 몬스터 기준(보스전·게이트 파밍 중에도 스테이지는 그대로).
// 반복 사냥(E1: 선택한 지난 스테이지) 중이면 그 스테이지 기준 = killReward 골드 곡선(data.js GOLD_ANCHORS) 그대로.
// dropMul = 장비 드랍·골드 배율(items.js lootMul = 세트·옵션 drop 보너스, 12/05). 생략 = 1
export function calcOffline(elapsedMs, stage, killRate, dropMul = 1) {
  const sec = Math.min(OFFLINE.maxSec, Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs / 1000 : 0));
  if (sec < OFFLINE.minSec) return null;
  const r = killReward(Math.max(1, stage));
  const kills = Math.floor(sec * (Number.isFinite(killRate) ? Math.max(0, killRate) : 0));
  const st = Math.max(1, stage), d = offlineDrops(kills, st, dropMul);           // 12/05: 기대 드랍(장비 개수·재료 양). 등급·부위는 받을 때 굴림
  return { sec, kills, gold: Math.floor(kills * r.gold * dropMul), xp: kills * r.xp, stones: kills * r.stones, stage: st, equips: d.equips, mats: d.mats, runes: d.runes };
}

// 보상 지급(XP는 addXp로 레벨업·젬 포함). 오른 레벨 수를 돌려준다. 드랍 장비 등급 목록은 reward.got에 남긴다(토스트용).
export function applyOffline(state, reward, rng = Math.random) {
  state.cur.gold += reward.gold; state.cur.stones += reward.stones;
  if (reward.equips || reward.mats || reward.runes) reward.got = applyOfflineDrops(state, reward.stage || state.stage.current, reward, rng);
  return addXp(state, reward.xp);
}
