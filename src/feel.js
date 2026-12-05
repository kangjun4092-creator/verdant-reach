// feel.js — 타격감·표시 규칙의 순수 함수: 넉백 곡선, 화면 흔들림(스킬별 표·피격), 시전 계획, 버프 표시 선택, 이펙트 품질 단계(FX_QUALITY), 가장자리 플래시·이동 잔상, 무기 강화 이펙트 단계(weaponFx). 그리기·적용은 render.js / combat.js.
// ✏️ 수정 포인트: 수치는 data.js KNOCK·SHAKE·CAST·BUFF_VIEW·SKILL_FX.
// 한계: 넉백은 그리기 오프셋일 뿐(판정 위치 불변). 흔들림은 감쇠 사인파(무작위 아님)라 매번 같은 모양. 진폭은 SHAKE.max, 길이는 SHAKE.maxDur로 자른다.
import { KNOCK, SHAKE, CAST, BUFF_VIEW, SKILL_FX, WEAPON_ENHANCE_FX, GRADE_COLOR, CAST_TIER } from './data.js';

// ---- 넉백: 타격 방향(공격자 → 대상)으로 밀렸다가 돌아온다 = 공격자에서 멀어지는 쪽 ----
export function startKnock(target, from, skill) {
  const dx = target.x - from.x, dy = target.y - from.y, l = Math.hypot(dx, dy) || 1;
  const amp = target.boss ? (skill ? KNOCK.bossSkill : KNOCK.boss) : (skill ? KNOCK.monSkill : KNOCK.mon);
  target.kb = { ux: dx / l, uy: dy / l, amp, t: 0, dur: KNOCK.dur };
}
// 곡선: 0 → amp(중간) → 0 (사인 반원). t≥dur이면 0.
export const knockAmount = (kb) => (!kb || kb.t >= kb.dur ? 0 : kb.amp * Math.sin(Math.PI * kb.t / kb.dur));
export const knockOffset = (kb) => { const a = knockAmount(kb); return kb ? { x: kb.ux * a, y: kb.uy * a } : { x: 0, y: 0 }; };
export function stepKnock(o, dt) { if (o.kb) { o.kb.t += dt; if (o.kb.t >= o.kb.dur) o.kb = null; } }

// ---- 화면 흔들림: world.shake = { amp, dur, t } ----
export function startShake(world, amp, dur = SHAKE.dur) {
  if (!SHAKE.enabled) return false;
  amp = Math.min(amp, SHAKE.max); dur = Math.min(dur, SHAKE.maxDur);
  if (world.shake && world.shake.amp * (1 - world.shake.t / world.shake.dur) > amp) return false;   // 더 센 흔들림이 진행 중이면 유지
  world.shake = { amp, dur, t: 0 }; return true;
}
export const stepShake = (world, dt) => { if (world.shake) { world.shake.t += dt; if (world.shake.t >= world.shake.dur) world.shake = null; } };
export function shakeOffset(sh) {
  if (!SHAKE.enabled || !sh) return { x: 0, y: 0 };
  const k = Math.min(1, sh.t / sh.dur), decay = 1 - k;
  return { x: sh.amp * Math.sin(k * 70) * decay, y: sh.amp * Math.cos(k * 55) * decay };
}

// 스킬 id → { amp, dur } (표에 없으면 null). 상한으로 자른 값.
export const skillShake = (id) => { const s = SHAKE.skills[id]; return s ? { amp: Math.min(s.amp, SHAKE.max), dur: Math.min(s.dur, SHAKE.maxDur) } : null; };
// 피격 짧은 흔들림(SHAKE.hurt.on일 때만)
export const hurtShake = (world) => (SHAKE.hurt.on ? startShake(world, SHAKE.hurt.amp, SHAKE.hurt.dur) : false);

// ---- 이펙트 품질 단계: 프레임 시간(ms) 이동 평균으로 high/low. low면 blur·잔상 끔. 사이 구간(upMs~downMs)은 현재 단계 유지 ----
export const FX_QUALITY = { level: 'high', avg: 16 };
export function stepQuality(q, frameMs) {
  const Q = SKILL_FX.quality, ms = Math.min(100, Math.max(0, frameMs));
  q.avg += (ms - q.avg) * Q.ema;
  if (q.level === 'high' && q.avg > Q.downMs) q.level = 'low'; else if (q.level === 'low' && q.avg < Q.upMs) q.level = 'high';
  return q.level;
}
export const blurOn = (q = FX_QUALITY) => SKILL_FX.blur && q.level === 'high';
export const trailOn = (q = FX_QUALITY) => SKILL_FX.trail && q.level === 'high';
// 시트 이펙트 목록 중 글로우를 받을 것 고르기(순수): 앞에서부터 스킬 시트(glow 표에 있는 것)만, blur는 maxBlur개, 네온(shadowBlur)은 maxNeon개까지. 반환 [{blur, neon}] (목록과 같은 길이)
export function fxPasses(list, q = FX_QUALITY) {
  let nb = 0, nn = 0;
  return list.map((f) => {
    const key = f.gid || (String(f.id).startsWith('fx_skill_') ? String(f.id).slice(9) : null), g = key && SKILL_FX.glow[key];   // gid = 색 변형(다른 스킬 시트 재사용)일 때 원래 스킬 id
    if (!g) return { blur: false, neon: false };
    const blur = blurOn(q) && nb < SKILL_FX.maxBlur, neon = SKILL_FX.neon && nn < SKILL_FX.maxNeon;
    if (blur) nb++; if (neon) nn++;
    return { blur, neon, color: g.color, size: g.blur };
  });
}
// 가장자리 플래시 알파: 0 → 최대(10%) → 0(빠르게 켜지고 천천히 꺼짐)
export const edgeAlpha = (e) => (!e || e.t >= e.dur ? 0 : SKILL_FX.edge.alpha * Math.min(1, e.t / (e.dur * 0.1)) * (1 - e.t / e.dur));
// 이동 잔상 위치(순수): (x0,y0) → (x1,y1) 사이 n개(출발점 포함, 도착점 제외), 뒤로 갈수록 투명. [{x, y, a}]
export function trailGhosts(x0, y0, x1, y1, n = SKILL_FX.trailFx.n) {
  const out = [];
  for (let i = 0; i < n; i++) { const k = i / n; out.push({ x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, a: SKILL_FX.trailFx.alpha * (0.4 + 0.6 * (i + 1) / n) }); }
  return out;
}

// ---- 시전: 무기의 시전 시트 id(manifest에 있을 때만). 없으면 null → 지연 없이 즉시 발동. has(id) → manifest 유무 ----
export const castSheetId = (weapon, has) => { const id = CAST.sheet[weapon]; return id && has(id) ? id : null; };

// ---- 버프 표시: world.buffs [{id,stat,t,dur}] → [{id, stat, color, left, ratio, blink}] (stat 순서 고정). 마지막 BUFF_VIEW.endSec초는 blink ----
const ORDER = Object.keys(BUFF_VIEW.colors);                               // 표시 순서 = 색 표 순서(atk, crit, aspd)
export function buffView(buffs) {
  return buffs.filter((b) => b.t > 0 && BUFF_VIEW.colors[b.stat]).map((b) => ({ id: b.id || b.stat, stat: b.stat, color: BUFF_VIEW.colors[b.stat], left: b.t, ratio: Math.min(1, b.t / (b.dur || b.t)), blink: b.t <= BUFF_VIEW.endSec }))
    .sort((a, b) => ORDER.indexOf(a.stat) - ORDER.indexOf(b.stat));
}
// 깜빡임 표시 여부: blink 구간에서만 0.125초 간격으로 켜짐/꺼짐, 그 외엔 항상 켜짐
export const buffShown = (v, t) => !v.blink || Math.floor(t * 8) % 2 === 0;

// ---- 무기 강화 이펙트 단계(순수, data.js WEAPON_ENHANCE_FX): 강화 레벨 L·등급 g·품질 q → 그릴 것, 효과 없음(+1~4)이면 null ----
// 반환 { stage 1~, extra(20 이후 5레벨마다 +1), color 등급 색(extra만큼 위 등급 색), glow shadowBlur px, aura 알파, sparkle·ember 초당 입자, trail 잔상, maxParts 동시 입자 상한 }.
// 품질 low(FX_QUALITY)면 입자·잔상 0(발광·오라는 유지). 잔상은 SKILL_FX.trail 끄기도 따른다.
export function weaponFx(L, g, q = FX_QUALITY) {
  const T = WEAPON_ENHANCE_FX, steps = T.steps, from = T.extraFrom;
  let i = -1; steps.forEach((s, j) => { if (L >= s.lv) i = j; });
  if (i < 0) return null;
  const st = steps[i], extra = L >= from ? Math.min(T.maxExtra, Math.floor((L - from) / 5)) : 0, k = 1 + T.perExtra.rate * extra, low = q.level !== 'high';
  return { stage: i + 1, extra, color: GRADE_COLOR[Math.min(GRADE_COLOR.length - 1, Math.max(0, g) + extra)],
    glow: st.glow ? st.glow + T.perExtra.glow * extra : 0, aura: st.aura ? st.aura + T.perExtra.aura * extra : 0,
    sparkle: low ? 0 : st.sparkle * k, ember: low ? 0 : st.ember * k, trail: st.trail && trailOn(q), maxParts: low ? 0 : T.maxParts, layers: steps.slice(0, i + 1).flatMap((x) => x.layers || []) };
}
// 스킬 시전 단계(순수, data.js CAST_TIER): 레벨 L, 등급 인덱스 gi(b 0 … sss 4) → 1·2·3
export const castTier = (L, gi) => { const sc = L + CAST_TIER.gradeW * Math.max(0, gi); return sc >= CAST_TIER.tiers[1] ? 3 : sc >= CAST_TIER.tiers[0] ? 2 : 1; };
// 장비 탭·강화 화면 미리보기 단계(0 = 없음). 품질과 무관.
export const weaponFxStage = (L) => weaponFx(L, 0, { level: 'high' })?.stage || 0;
