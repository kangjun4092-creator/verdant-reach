// tutorial.js — 첫 플레이 단계형 튜토리얼의 데이터와 순수 규칙(진행·저장 정리·보급·하이라이트 대상 고르기). 화면은 tutui.js, 프롤로그 랜딩은 landing.js.
// 저장: state.tutorial = { step(0~N), done, gift: { 단계 id: 1 } }. gift = 그 단계의 무료 보급을 한 번 받았음(다시 보기 때는 부족분만 채워 줌 → 반복 보급 악용 방지).
// 옛 저장(tutorial 필드 없음)은 완료로 본다(save.js deserialize → sanitizeTutorial(undefined)).
// ✏️ 수정 포인트: TUT_STEPS(문구·완료 조건·대상), TUT_GIFT(보급 양), TUT_KILLS(1단계 처치 수).
// 한계: 완료 조건은 UI 사건(ev: 'cast'·'equip'·'enhance'·'merge'·'summon'·'tab:<이름>')과 state 숫자만 본다. 막힘 방지로 모든 단계에 [다음] 버튼이 있다(tutui.js).
import { SUMMON, WEAPON_PARTS } from './data.js';
import { enhanceCost, parseKey } from './items.js';
import { summonCost } from './summon.js';

export const TUT_KILLS = 3;                                          // ✏️ 1단계: 이만큼 처치하면 다음
export const TUT_GIFT = { gear: 'armor_D_1', summonPulls: 1, forgeTimes: 1 };   // ✏️ 보급: 떨어뜨릴 장비, 소환 무료 횟수(젬), 강화 비용 몇 번분
export const TUT_EQUIP_TAB = 0, TUT_SUMMON_TAB = 3;                  // ui.js TABS 순서(장비 0, 소환 3)

// 단계 표. done(c) = 완료 조건(c = tutCtx), targets(v) = 하이라이트 후보 셀렉터(앞에서부터 화면에 있는 첫 요소), gift = 단계 시작 때 보급 종류.
export const TUT_STEPS = [
  { id: 'auto', title: '자동 전투', wait: true, text: `리네는 스스로 움직이며 공격합니다. 아무것도 누르지 않아도 사냥은 계속돼요. 몬스터 ${TUT_KILLS}마리를 처치하면 자동으로 넘어갑니다.`,
    done: (c) => c.kills >= TUT_KILLS, targets: () => ['#kills'] },
  { id: 'skill', title: '스킬', text: '아래 5칸이 스킬 슬롯입니다. 지금은 기본 스킬 하나뿐이고, 나머지 칸은 소환으로 얻은 스킬이 차례로 채워져요. 준비되면 자동으로 시전되고, 직접 눌러(또는 1~5 키) 바로 쓸 수도 있어요. 첫 칸을 한 번 눌러 보세요.',
    done: (c) => c.ev === 'cast', targets: () => ['#skills'] },
  { id: 'gear', title: '첫 장비', gift: 'gear', text: '몬스터가 장비를 떨어뜨리면 자동으로 주워요. [장비] 탭을 열고 새 갑옷을 골라 [장착]하세요. (무기는 활·단검·대검 중 하나를 끼며, 종류에 따라 전투 방식이 달라져요)',
    done: (c) => c.ev === 'equip', targets: (v) => (v.tab !== TUT_EQUIP_TAB ? ['#tabs [data-tab="0"]']
      : [...(v.gearKey && v.invKey === v.gearKey ? ['#sheet .idetail [data-act="equip"]'] : []), ...(v.gearKey ? [`#sheet .icell[data-key="${v.gearKey}"]`] : []), '#sheet [data-act="invcat"][data-cat="all"]']) },
  { id: 'forge', title: '강화·합성', gift: 'forge', text: '강화석과 골드로 장비를 강화합니다(같은 장비 4개면 [합성]으로 등급 업). 보급받은 재료로 장비를 한 번 [강화 +1] 하세요.',
    done: (c) => c.ev === 'enhance' || c.ev === 'merge', targets: (v) => (v.tab !== TUT_EQUIP_TAB ? ['#tabs [data-tab="0"]']
      : [...(v.forgeKey && v.invKey === v.forgeKey ? ['#sheet .idetail [data-act="enhance"]'] : []), ...(v.forgeKey ? [`#sheet .icell[data-key="${v.forgeKey}"]`] : []), '#sheet [data-act="invcat"][data-cat="all"]']) },
  { id: 'summon', title: '소환', gift: 'summon', text: '젬으로 장비·스킬·펫·아바타를 소환합니다. 스킬 카드를 뽑으면 새 스킬이 빈 슬롯에 자동으로 장착되고, 펫도 소환으로 늘려 가요. 화면에 등급별 확률과 천장(보장까지 남은 횟수)이 표시됩니다. 방금 지급받은 젬으로 스킬을 1회 소환해 보세요.',
    done: (c) => c.ev === 'summon', targets: (v) => (v.tab !== TUT_SUMMON_TAB ? ['#tabs [data-tab="3"]'] : v.sum ? ['#sheet [data-act="summon"][data-n="1"]'] : ['#sheet [data-act="sumcat"][data-type="skill"]']) },
  { id: 'stage', title: '스테이지', text: '20마리를 처치하면 보스가 나옵니다. [자동 진행]이 켜져 있으면 보스 도전·다음 스테이지까지 자동이고, 끄면 20마리 처치 뒤 [보스 도전] 버튼으로 직접 도전해요. 보스가 나오면 다음으로 넘어갑니다.', minSec: 4,
    done: (c) => c.inBoss || c.best > c.best0, targets: (v) => (v.challenge ? ['#challenge'] : ['#kills', '#autoboss']) },
  { id: 'offline', title: '오프라인 보상·미션', text: '게임을 꺼 둬도 최대 8시간까지 사냥 보상이 쌓여 다음 접속 때 받습니다. 매일 바뀌는 미션도 있어요. [미션]을 열어 보세요.', minSec: 3,
    done: (c) => c.ev === 'tab:mission', targets: () => ['#missionbtn'] },
];
export const TUT_N = TUT_STEPS.length;

export const newTutorial = () => ({ step: 0, done: false, gift: {} });
// 저장값 정리(순수): 없음(옛 저장) = 완료, 깨진 값은 범위 안으로. gift는 아는 단계 id만.
export function sanitizeTutorial(t) {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return { step: TUT_N, done: true, gift: {} };
  const step = Math.min(TUT_N, Math.max(0, Math.floor(Number.isFinite(t.step) ? t.step : 0))), gift = {};
  for (const s of TUT_STEPS) if (t.gift && t.gift[s.id]) gift[s.id] = 1;
  return { step, done: t.done === true || step >= TUT_N, gift };
}
export const tutActive = (t) => !!t && !t.done && t.step < TUT_N;
export const tutLabel = (t) => `튜토리얼 ${Math.min(t.step + 1, TUT_N)}/${TUT_N}`;   // 진행 표시 n/N

// 진행(순수): c = { ev, kills, inBoss, best, best0, age(단계 표시 후 초) }. 지금 단계 조건이 맞으면 다음 단계(마지막이면 done). → { t, advanced }
// 12/05 QA 8: minSec 단계는 조건이 이미 맞아도 그만큼은 보여 준다(6/7이 1초 만에 넘어가 못 읽음). 그 사이의 사건은 tutui.js가 기억해 다시 넘긴다.
export function tutAdvance(t, c) {
  if (!tutActive(t)) return { t, advanced: false };
  const st = TUT_STEPS[t.step];
  if (st.minSec && !((c.age ?? Infinity) >= st.minSec)) return { t, advanced: false };
  if (!st.done(c)) return { t, advanced: false };
  const step = t.step + 1;
  return { t: { ...t, step, done: step >= TUT_N }, advanced: true };
}
export const tutNext = (t) => (tutActive(t) ? { ...t, step: t.step + 1, done: t.step + 1 >= TUT_N } : t);   // [다음] 버튼
export const tutSkip = (t) => ({ ...t, step: TUT_N, done: true });                                         // [건너뛰기]
export const tutRestart = (t) => ({ ...newTutorial(), gift: { ...(t?.gift || {}) } });                    // 설정 [튜토리얼 다시 보기]: 보급 기록은 유지

// 하이라이트 대상 키(순수): 3단계 = 아직 안 낀 방어구·장신구(튜토리얼 갑옷 우선), 4단계 = 장착 갑옷(없으면 장착 무기).
export function gearKey(state) {
  const eq = new Set(Object.values(state.equipped || {}));
  const ks = Object.keys(state.items || {}).filter((k) => !WEAPON_PARTS.includes(parseKey(k).part) && !eq.has(k));
  return ks.includes(TUT_GIFT.gear) ? TUT_GIFT.gear : ks.sort()[0] || null;
}
export const forgeKey = (state) => (state.items?.[state.equipped?.armor] ? state.equipped.armor : state.equipped?.weapon || null);
// 지금 단계의 후보 셀렉터 목록(순수). view = { tab, sum, invKey, challenge(도전 버튼 활성) } + state에서 고른 키
export const tutTargets = (t, state, view) => (tutActive(t) ? TUT_STEPS[t.step].targets({ ...view, gearKey: gearKey(state), forgeKey: forgeKey(state) }) : []);

// 말풍선 자리(순수, 논리 px): t = 대상 사각형 {x,y,w,h}(없으면 null = 화면 위 가운데), bw·bh = 말풍선 크기.
// 대상과 겹치지 않고 화면(W x H) 안에 들어가는 첫 방향. 오른쪽 탭 메뉴·패널 안 대상은 왼쪽부터, 아래쪽 대상은 위부터 시도. arrow = 화살표 위치(말풍선 변을 따라, 대상 가운데 쪽).
// others = 가리면 안 되는 사각형들(12/05 QA 4: Rine·보스). 다 피하는 자리가 없으면 others 없이 다시.
const hit = (p, bw, bh, r) => p.x < r.x + r.w && p.x + bw > r.x && p.y < r.y + r.h && p.y + bh > r.y;
export function placeBubble(t, bw, bh, W = 960, H = 540, gap = 14, m = 6, others = []) {
  if (others.length) { const r = placeBubble(t, bw, bh, W, H, gap, m); if (!others.some((o) => hit(r, bw, bh, o))) return r;
    const q = placeBubbleAvoid(t, bw, bh, W, H, gap, m, others); if (q) return q; return r; }
  if (!t) return { x: Math.round((W - bw) / 2), y: 60, side: 'none', arrow: 0 };
  const cx = t.x + t.w / 2, cy = t.y + t.h / 2, cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const order = cx > 600 ? ['left', 'below', 'above', 'right'] : cy > H / 2 ? ['above', 'right', 'left', 'below'] : ['below', 'right', 'left', 'above'];
  const pos = {
    above: () => ({ x: cl(cx - bw / 2, m, W - bw - m), y: t.y - gap - bh }), below: () => ({ x: cl(cx - bw / 2, m, W - bw - m), y: t.y + t.h + gap }),
    left: () => ({ x: t.x - gap - bw, y: cl(cy - bh / 2, m, H - bh - m) }), right: () => ({ x: t.x + t.w + gap, y: cl(cy - bh / 2, m, H - bh - m) }),
  };
  const fits = (p) => p.x >= m - 0.5 && p.y >= m - 0.5 && p.x + bw <= W - m + 0.5 && p.y + bh <= H - m + 0.5;
  for (const side of order) {
    const p = pos[side](); if (!fits(p)) continue;
    const arrow = side === 'above' || side === 'below' ? cl(cx - p.x, 16, bw - 16) : cl(cy - p.y, 14, bh - 14);
    return { x: Math.round(p.x), y: Math.round(p.y), side, arrow: Math.round(arrow) };
  }
  return { x: Math.round((W - bw) / 2), y: 60, side: 'none', arrow: 0 };   // 어디에도 안 들어가면 위 가운데
}
// others를 피하는 자리(순수): 대상 네 방향을 대상 변을 따라 밀어 가며(16px 간격) 첫 자리. 대상 없음 = 화면 위쪽 가로로. 없으면 null
function placeBubbleAvoid(t, bw, bh, W, H, gap, m, others) {
  const ok = (p) => p.x >= m && p.y >= m && p.x + bw <= W - m && p.y + bh <= H - m && !others.some((o) => hit(p, bw, bh, o)) && !(t && hit(p, bw, bh, t));
  if (!t) { for (let y = 60; y + bh <= H - m; y += 16) for (const x of [Math.round((W - bw) / 2), m + 60, W - bw - m - 60]) { const p = { x, y }; if (ok(p)) return { ...p, side: 'none', arrow: 0 }; } return null; }
  const cx = t.x + t.w / 2, cy = t.y + t.h / 2, cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const sides = { left: (d) => ({ x: t.x - gap - bw, y: cy - bh / 2 + d }), above: (d) => ({ x: cx - bw / 2 + d, y: t.y - gap - bh }), right: (d) => ({ x: t.x + t.w + gap, y: cy - bh / 2 + d }), below: (d) => ({ x: cx - bw / 2 + d, y: t.y + t.h + gap }) };
  for (let k = 0; k <= 24; k++) for (const side in sides) {
    const d = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 16, p = sides[side](d); p.x = Math.round(p.x); p.y = Math.round(p.y); if (!ok(p)) continue;
    const ab = side === 'above' || side === 'below', arrow = ab ? cl(cx - p.x, 16, bw - 16) : cl(cy - p.y, 14, bh - 14);
    if (ab ? cx < p.x + 8 || cx > p.x + bw - 8 : cy < p.y + 8 || cy > p.y + bh - 8) continue;   // 화살표가 대상에 닿는 자리만
    return { ...p, side, arrow: Math.round(arrow) };
  }
  return null;
}

// 단계 시작 보급(상태 변경). 처음(gift 기록 없음) = 정해진 양을 그대로 지급, 다시 보기(기록 있음) = 진행에 모자란 만큼만. → { gems, stones, gold, drop(장비 키 | null) }
// gear: 줍기 연출용 장비 키를 돌려줌(호출자가 필드에 떨어뜨림). 다시 보기에서 이미 낄 장비가 있으면 null.
export function tutGift(t, state, stepId) {
  const first = !t.gift[stepId], out = { gems: 0, stones: 0, gold: 0, drop: null };
  if (stepId === 'gear') out.drop = first || !gearKey(state) ? TUT_GIFT.gear : null;
  else if (stepId === 'forge') {
    const k = forgeKey(state); if (k && state.items[k]) {
      const { g, part } = parseKey(k), c = enhanceCost(g, state.items[k].level, part), n = TUT_GIFT.forgeTimes;
      out.stones = first ? c.stones * n : Math.max(0, c.stones - state.cur.stones); out.gold = first ? c.gold * n : Math.max(0, c.gold - state.cur.gold);
    }
  } else if (stepId === 'summon') {
    const need = Math.max(...Object.keys(SUMMON.types).map((ty) => summonCost(TUT_GIFT.summonPulls, ty)));   // 어느 종류를 골라도 1회는 되게
    out.gems = first ? need : Math.max(0, need - state.cur.gems);
  } else return out;
  state.cur.gems += out.gems; state.cur.stones += out.stones; state.cur.gold += out.gold;
  t.gift[stepId] = 1;
  return out;
}
