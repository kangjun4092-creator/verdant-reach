// summonfx.js — 소환 연출(오버레이 캔버스 #over): 대기(빛이 모임) → 개봉(등급 색 폭발) → 결과 카드 공개 → 카드 유지(닫을 때까지). 진행 규칙은 순수 함수(테스트 대상), 그리기는 drawSummonFx.
// 흐름: ui.js가 summon()으로 결과를 정한 뒤 startSummonFx(world, results, onDone) → overlay.js stepOverlay가 매 프레임 stepSummonFx → 공개가 끝나도 카드는 남는다.
//   입력(클릭·Esc·스페이스): 공개 중이면 skipSummonFx(바로 전부 공개), 공개가 끝났으면 endSummonFx(닫기 → onDone 1번). 결과 목록 팝업은 없다(E2).
// ✏️ 수정 포인트: 시간·색·강도·카드 크기는 전부 data.js SUMMON_FX(등급 → 강도 표). 카드 그림 = cardPics(장비 items6_* 등급 칸, 스킬 skill_*, 펫 대기 시트 0프레임, 아바타 초상화).
// 한계: 연출은 게임 시간(dt)으로 흐르므로 탭이 숨겨지면 멈춘다. 캔버스 글꼴은 시스템 글꼴. 그림이 없는 카드(아이콘 없는 패시브 스킬 등)는 등급 글자를 크게 그린다.
// 가정: 10회는 등급 낮은 카드부터 perCard 간격으로 뒤집고, 가장 높은 등급(같으면 뒤쪽 칸) 카드를 마지막에 그 등급 연출로 강조한다. 카드 자리는 결과 순서 그대로(5x2).
// 가정(50회): 카드를 10열×5행 작은 격자로 한 화면에, 등급 낮은 순으로 perCardMany(0.04초) 간격 빠르게 공개하고 최고 등급 카드를 마지막에 강조. 다 공개되면 격자 위 가운데 띠에 "등급별 개수 요약"(예: SS 1 · S 3 · A 8)을 띄운다(가운데에 띄우면 카드를 가려 격자 위로).
// 가정(1회): 카드는 화면 가운데 위쪽(card1.top). Rine 몸 사각형과 겹치면 Rine 반대쪽 옆으로 비켜 선다(Rine를 가리지 않게).
import { W, H, SUMMON_FX as SF, ITEM_CELL, ITEM_TIER, SIZE, SHEET } from './data.js';
import { startShake } from './feel.js';
import { drawCell, animMeta } from './assets.js';
import { frameIndex, animDone } from './anim.js';
import { parseKey, setGearCell } from './items.js';
import { pxRing, pxLine, pxGlow, pxDot, pxCells, pxAlpha, stepA } from './pxdraw.js';
import { PXFX } from './data.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (k) => 1 - Math.pow(1 - clamp01(k), 3);

// 등급 글자(장비 'S', 스킬 'ss', 펫 'a' …) → 강도 표 칸. 모르는 등급은 D.
export const summonFxOf = (grade) => SF.grades[String(grade).toUpperCase()] || SF.grades.D;

// 공개 계획(순수): grades = 결과 등급 배열(결과 순서). 반환 { order 공개 순서(칸 번호), top 강조 칸, flipAt[칸] 뒤집기 시각, burstAt 개봉 폭발 시각, total 전체 길이, tier 강조 칸 강도 }
// 1회: burstAt = gather, total = tier.dur(D 1.2초 … SSS 2.2초). 10회: gather + perCard × 9 뒤에 강조 카드 폭발, total = burstAt + (tier.dur - gather).
// 10장 이하는 perCard(0.25초), 그보다 많으면(50회) perCardMany 간격.
export const perCardOf = (n) => (n > 10 ? SF.perCardMany : SF.perCard);
export function revealPlan(grades) {
  const n = grades.length, ranks = grades.map((g) => summonFxOf(g).rank), per = perCardOf(n);
  const order = ranks.map((_, i) => i).sort((a, b) => ranks[a] - ranks[b] || a - b);
  const top = order[n - 1], tier = summonFxOf(grades[top]), burstAt = SF.gather + (n - 1) * per, flipAt = Array(n);
  order.forEach((idx, k) => { flipAt[idx] = k < n - 1 ? SF.gather + k * per : burstAt + SF.burst; });
  return { order, top, flipAt, burstAt, total: burstAt + tier.dur - SF.gather, tier };
}

// 등급별 개수 요약(순수): 높은 등급부터 'SS 1 · S 3 · A 8' (소문자 등급도 대문자로 합산)
export function gradeSummary(grades) {
  const c = {}; for (const g of grades) { const k = String(g).toUpperCase(); c[k] = (c[k] || 0) + 1; }
  return Object.keys(c).sort((a, b) => summonFxOf(b).rank - summonFxOf(a).rank).map((k) => `${k} ${c[k]}`).join(' · ');
}

// 필드 영웅 (x, y) → 그림 사각형(논리 px, 발 기준선 규칙은 render.js와 같음). 1회 카드가 Rine를 가리지 않게 쓰는 회피 영역.
export const heroBox = (x, y) => { const bottom = y + SIZE.hero * (1 - SHEET.footY / SHEET.cell); return { x: x - SIZE.hero / 2, y: bottom - SIZE.hero, w: SIZE.hero, h: SIZE.hero }; };
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// 카드 사각형(순수): n장 → [{x, y, w, h}] (좌상단). 1장은 가운데 위쪽 큰 카드(avoid와 겹치면 옆으로), 2~10장은 card10 격자(5열), 그 이상은 card50 격자(10열).
export function cardRects(n, avoid = null) {
  if (n === 1) {
    const c = SF.card1, r = { x: W / 2 - c.w / 2, y: c.top, w: c.w, h: c.h };
    if (avoid && overlaps(r, avoid)) r.x = avoid.x + avoid.w / 2 < W / 2 ? avoid.x + avoid.w + SF.avoidPad : avoid.x - SF.avoidPad - c.w;   // Rine 반대쪽(가운데 쪽) 옆으로
    r.x = Math.max(8, Math.min(W - 8 - c.w, r.x));
    return [r];
  }
  const c = n > 10 ? SF.card50 : SF.card10, cols = Math.min(c.cols, n), rows = Math.ceil(n / cols), tw = cols * c.w + (cols - 1) * c.gap, th = rows * c.h + (rows - 1) * c.gap;
  const top = c.top ?? H / 2 - th / 2 + 18;
  return Array.from({ length: n }, (_, i) => ({ x: W / 2 - tw / 2 + (i % cols) * (c.w + c.gap), y: top + Math.floor(i / cols) * (c.h + c.gap), w: c.w, h: c.h }));
}

// 카드 그림 후보(순수): [[시트 id, 칸], …] 앞에서부터 있는 것을 쓴다. 장비 = setgear_<부위>(세트 칸, 단검 제외) → items6_<부위>(등급 칸) → 옛 items_<부위>(4단계 칸), 스킬 = skill_<id>, 펫 = 대기 시트 0프레임 → 아이콘 시트, 아바타 = 초상화.
export function cardPics(res) {
  if (res.type === 'equip') { const { part, g } = parseKey(res.id), sg = setGearCell(part, g); return [...(sg ? [sg] : []), ['items6_' + part, ITEM_CELL[g] ?? 0], ['items_' + part, ITEM_TIER[g] ?? 0]]; }   // 세트 아이콘 → items6 → 옛 시트
  if (res.type === 'skill') return [['skill_' + res.id, 0]];
  if (res.type === 'pet') return [['pet_' + res.id + '_idle', 0], ['pet_' + res.id, 0]];
  return res.portrait ? [[res.portrait, 0]] : [];
}

// 줄바꿈(순수, 말줄임 없음): 띄어쓰기 단위로 maxW 안에 담고, 한 단어가 너무 길면 글자 단위로 나눈다. measure(s) = 폭(px).
export function wrapText(text, maxW, measure) {
  const lines = []; let cur = '';
  for (const word of String(text).split(' ').filter(Boolean)) {
    const next = cur ? cur + ' ' + word : word;
    if (measure(next) <= maxW) { cur = next; continue; }
    if (cur) lines.push(cur);
    cur = '';
    for (const ch of word) { if (cur && measure(cur + ch) > maxW) { lines.push(cur); cur = ch; } else cur += ch; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// 연출 상태 만들기(순수). results = summon() 반환 배열 [{type, id, grade, name, isNew, tag?, portrait?}], avoid = 1회 카드가 피할 사각형(heroBox) 또는 null
export function newSummonFx(results, rng = Math.random, avoid = null) {
  const plan = revealPlan(results.map((r) => r.fx || r.grade));   // r.fx = 연출만 다른 강도 칸(아바타 SS → SSS)
  return { results, plan, rects: cardRects(results.length, avoid), t: 0, parts: [], flipped: results.map(() => false), burst: false, rng, summary: results.length > 10 ? gradeSummary(results.map((r) => r.grade)) : '' };
}
// 공개가 끝났는가(카드는 남아 있음). 없으면 true.
export const summonFxDone = (fx) => !fx || fx.t >= fx.plan.total;
// 입력(클릭·Esc·스페이스·Enter) 해석(순수): 공개 중 = 'skip'(바로 전부 공개), 공개 끝 = 'close'(닫기)
export const summonFxInput = (fx) => (summonFxDone(fx) ? 'close' : 'skip');
// 건너뛰기(순수): 시간을 끝으로 보내고 입자를 비운다 → 카드 전부 공개 상태로 남는다(닫기는 다음 입력).
export function skipSummonFx(fx) { if (fx) { fx.t = Math.max(fx.t, fx.plan.total); fx.parts.length = 0; fx.skipped = true; fx.burst = true; fx.flipped.fill(true); } return fx; }

// 입자 터뜨리기: (x, y)에서 방사형 n개(상한 SF.maxParts)
function burstParts(fx, x, y, tier, n, big) {
  const r = fx.rng;
  for (let i = 0; i < n && fx.parts.length < SF.maxParts; i++) {
    const a = r() * Math.PI * 2, sp = (big ? 140 : 60) + r() * (big ? 260 : 90);
    fx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (big ? 40 : 10), t: 0, life: (big ? 0.7 : 0.45) + r() * 0.4, size: (big ? 3 : 2) + r() * (big ? 4 + tier.rank * 0.6 : 2), color: tier.color });
  }
}

// 진행(dt초). world가 있으면 개봉 순간 필드 흔들림도 건다. 끝났으면 true.
export function stepSummonFx(fx, dt, world) {
  const p = fx.plan; fx.t += dt;
  fx.results.forEach((res, i) => {
    if (fx.flipped[i] || fx.t < p.flipAt[i]) return;
    fx.flipped[i] = true;
    if (i !== p.top) { const R = fx.rects[i], tier = summonFxOf(res.fx || res.grade); burstParts(fx, R.x + R.w / 2, R.y + R.h / 2, tier, Math.ceil(tier.parts * 0.3), false); }
  });
  if (!fx.burst && fx.t >= p.burstAt) {
    fx.burst = true; const R = fx.rects[p.top];
    burstParts(fx, R.x + R.w / 2, R.y + R.h / 2, p.tier, p.tier.parts, true);
    if (world && p.tier.shake) startShake(world, p.tier.shake, 0.35);
  }
  let j = 0;
  for (const q of fx.parts) { q.t += dt; q.vy += 160 * dt; q.vx *= 1 - 1.5 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.t < q.life) fx.parts[j++] = q; }
  fx.parts.length = j;
  return summonFxDone(fx);
}

// 연출 진행 중 흔들림 오프셋(순수): 개봉 직후 0.35초 감쇠
export function summonShake(fx) {
  const k = (fx.t - fx.plan.burstAt) / 0.35, a = fx.plan.tier.shake;
  if (!a || k < 0 || k >= 1) return { x: 0, y: 0 };
  return { x: a * Math.sin(k * 60) * (1 - k), y: a * Math.cos(k * 47) * (1 - k) };
}

// world.summonFx 시작/끝. onDone은 닫힐 때 1번(입력 잠금 해제). SF.enabled=false면 연출 없이 바로 onDone. 1회 카드는 지금 Rine 위치를 피한다.
export function startSummonFx(world, results, onDone, rng) {
  if (!SF.enabled || !results || !results.length) { onDone?.(); return null; }
  const h = world.hero;
  world.summonFx = newSummonFx(results, rng, h ? heroBox(h.x, h.y) : null); world.summonFx.onDone = onDone; return world.summonFx;
}
export function endSummonFx(world) { const f = world.summonFx; if (!f) return; world.summonFx = null; f.onDone?.(); }

// ---- 그리기 ----
function drawCard(ctx, R, res, fx, i, scaleX) {
  const tier = summonFxOf(res.fx || res.grade), front = fx.flipped[i], cx = R.x + R.w / 2, cy = R.y + R.h / 2, isTop = i === fx.plan.top;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(Math.max(0.02, scaleX), 1);
  const x = -R.w / 2, y = -R.h / 2;
  if (!front) {                                                                  // 뒷면: 남색 + 라임 테두리 + 문양
    ctx.fillStyle = '#1F2A44'; ctx.strokeStyle = '#9BE22D'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x, y, R.w, R.h, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9BE22D'; pxRing(ctx, 0, 0, R.w * 0.28, R.h * 0.22, 0.45, 1);   // 12/05: 문양 타원도 격자 칸
    ctx.fillStyle = '#9BE22D'; ctx.font = `900 ${Math.round(R.h * 0.22)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 2);
  } else {
    const since = fx.t - fx.plan.flipAt[i], blinkOn = tier.blink && Math.floor(fx.t * 8) % 2 === 0;
    if (tier.glow) {                                                             // 12/05 도트화: shadowBlur 대신 카드 바깥 계단 테두리 2겹(맥동 = 알파 단계만 바뀜)
      const g = (isTop ? 1 : 0.6) * (0.75 + 0.25 * Math.sin(fx.t * 10)), P = PXFX.cell; ctx.fillStyle = tier.color;
      for (let k = 1; k <= 2; k++) { const { a } = pxAlpha(g * (k === 1 ? 0.7 : 0.35)); ctx.globalAlpha = a; const o = k * P; ctx.fillRect(x - o, y - o, R.w + 2 * o, P); ctx.fillRect(x - o, y + R.h + o - P, R.w + 2 * o, P); ctx.fillRect(x - o, y - o, P, R.h + 2 * o); ctx.fillRect(x + R.w + o - P, y - o, P, R.h + 2 * o); }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#1A2338'; ctx.strokeStyle = blinkOn ? '#FFFFFF' : tier.color; ctx.lineWidth = tier.rank >= 4 ? 4 : 3;   // 세로 그라데이션 → 위 밝은 띠 1단(계단)
    ctx.beginPath(); ctx.roundRect(x, y, R.w, R.h, 10); ctx.fill(); ctx.fillStyle = '#2C3A5C'; ctx.fillRect(x + 4, y + 4, R.w - 8, Math.round(R.h * 0.35)); ctx.stroke();
    if (since < 0.25) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - since / 0.25)})`; ctx.beginPath(); ctx.roundRect(x, y, R.w, R.h, 10); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }   // 뒤집힌 순간 번쩍
    // 앞면 배치(위 → 아래): 등급 글자 · 그림(남는 칸을 정사각으로) · 이름(줄바꿈, 말줄임 없음) · '신규'/'조각 +n'. 작은 카드(50회)는 글자도 작게.
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.imageSmoothingEnabled = false;
    const small = R.h < 100, pad = small ? 4 : 8, gs = Math.round(R.h * (small ? 0.15 : 0.13)), fs = small ? 9 : R.w > 120 ? 14 : 12, lh = fs + 2, tfs = small ? 8 : 11;
    const font = (wt, px) => `${wt} ${px}px system-ui, sans-serif`, gl = String(res.grade).toUpperCase(), tag = res.isNew ? '신규' : res.tag || '';
    ctx.font = font(700, fs); const lines = wrapText(res.name || '', R.w - 8, (s) => ctx.measureText(s).width);
    const bottom = y + R.h - pad, tagY = bottom - tfs / 2, nameTop = (tag ? tagY - tfs / 2 - 2 : bottom) - lines.length * lh;
    const top = y + pad + gs + 2, ps = Math.floor(Math.min(R.w - pad * 2, nameTop - 2 - top)), py = (top + nameTop - 2) / 2;
    const pic = ps > 8 && cardPics(res).some(([id, f]) => drawCell(ctx, id, f, 0, py, ps, ps));
    const grade = (size, gy) => {
      ctx.font = font(900, size); ctx.strokeStyle = '#0B0F1A'; ctx.lineWidth = small ? 3 : 5; ctx.strokeText(gl, 0, gy);
      ctx.fillStyle = tier.color; ctx.fillText(gl, 0, gy);                        // 12/05: 글자 shadowBlur 없음(검은 외곽선만)
    };
    if (pic) grade(gs, y + pad + gs / 2); else grade(Math.round(Math.min(Math.max(ps, gs) * 0.7, R.h * (gl.length > 2 ? 0.24 : 0.3))), py);   // 그림 없음 = 등급 글자를 크게
    ctx.font = font(700, fs); ctx.fillStyle = '#F2F5FA'; lines.forEach((ln, k) => ctx.fillText(ln, 0, nameTop + lh * (k + 0.5)));
    if (tag) { ctx.font = font(800, tfs); ctx.fillStyle = '#FFCD4B'; ctx.fillText(tag, 0, tagY); }   // 아바타 중복 = '조각 +n'
  }
  ctx.restore();
}

// pixelfx 시트 한 장(t초 시점)을 기준점 (x, y)에 Z배(정수)로: 색 행(보통) + 빛 행(가산). 시트가 없거나 단발이 끝났으면 false(호출자가 폴백). 가산 상태에서 불려도 색 행은 보통 합성으로 그린다.
function pixSheet(ctx, id, t, x, y, Z, alpha) {
  const m = id && animMeta(id); if (!m || !m.px) return false;
  if (animDone(t, m.fps, m.frames, m.loop)) return true;
  const fr = frameIndex(t, m.fps, m.frames, m.loop), w = m.frameW * Z, h = m.frameH * Z, o = { pivot: m.pivot.map((v) => v * Z), alpha }, op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'source-over'; drawCell(ctx, id, fr, Math.round(x), Math.round(y), w, h, o);
  if (m.light) drawCell(ctx, id, fr, Math.round(x), Math.round(y), w, h, { ...o, row: 1, blend: 'lighter' });
  ctx.globalCompositeOperation = op; return true;
}

export function drawSummonFx(ctx, fx) {
  const p = fx.plan, T = p.tier, t = fx.t, R = fx.rects[p.top], cx = R.x + R.w / 2, cy = R.y + R.h / 2, sb = t - p.burstAt, sh = summonShake(fx);
  ctx.save(); ctx.translate(sh.x, sh.y);
  ctx.fillStyle = `rgba(8,10,20,${0.6 * easeOut(t / 0.15)})`; ctx.fillRect(-10, -10, W + 20, H + 20);   // 배경 어둡게(전투는 뒤에서 계속)
  if (T.vignette) {                                                              // SS 이상: 폭발 전 0.4초 동안 비네트로 더 어둡게
    const a = T.vignette * clamp01((t - (p.burstAt - 0.4)) / 0.4);              // 12/05 도트화: 방사형 그라데이션 → 바깥 액자 띠 3단(알파 계단)
    ctx.fillStyle = '#000';
    for (let i = 0; i < 3; i++) { const al = stepA(a * (1 - i / 3)); if (al <= 0) continue; ctx.globalAlpha = al; const o = i * 40; ctx.fillRect(-10, -10 + o, W + 20, 50); ctx.fillRect(-10, H - 40 - o, W + 20, 50); ctx.fillRect(-10 + o, -10, 50, H + 20); ctx.fillRect(W - 40 - o, -10, 50, H + 20); }
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'lighter';
  const gather = (gx, gy, k, color, n) => {                                     // 빛이 모임: 바깥에서 중심으로 들어오는 점 + 커지는 중심광
    if (k <= 0 || k >= 1) return;
    ctx.fillStyle = color;                                                       // 12/05 도트화: 둥근 점 → 정사각 도트(격자), 중심광 그라데이션 → 겹친 원 3단(pxGlow)
    for (let i = 0; i < n; i++) { const a = i * 2.399 + k * 2, d = (1 - easeOut(k)) * 170 + 6; ctx.globalAlpha = stepA(0.4 + 0.6 * k); pxDot(ctx, gx + Math.cos(a) * d, gy + Math.sin(a) * d * 0.8, 4 + k * 4); }
    ctx.globalAlpha = 1; pxGlow(ctx, gx, gy, 30 + 50 * k, 0.25 + 0.6 * k, 3);
  };
  if (sb >= 0) {
    const fade = 1 - clamp01((sb - (p.total - p.burstAt) * 0.6) / ((p.total - p.burstAt) * 0.4));   // 끝 40% 동안 옅어짐
    const beam = SF.sheets.beam[T.rank], burst = SF.sheets.burst[T.rank], Z = SF.sheets.scale;   // pixelfx 시트(정수배 Z, 없으면 예전 그라데이션)
    if (T.pillar && !pixSheet(ctx, beam, sb, cx, cy, Z, fade)) {                    // 빛기둥: 카드 중심에서 위로 솟는 루프 시트(바닥 소품은 카드 뒤에 가려짐) / 폴백 = 세로 광선(폭이 좁아지며 사라짐)
      const w = (60 + T.rank * 10) * (1 - 0.6 * clamp01(sb / 0.9)), P = PXFX.cell * 2; ctx.fillStyle = T.color;   // 12/05 도트화: 가로 그라데이션 → 가운데가 진한 세로 띠 3단(폭 격자 맞춤, 알파 계단)
      for (let i = 0; i < 3; i++) { const bw = Math.max(P, Math.round((w * (1 - i / 3)) / P) * P); ctx.globalAlpha = stepA(0.85 * fade / 3 * (i + 1) / 2 + 0.1); ctx.fillRect(Math.round(cx / P) * P - bw, -10, bw * 2, H + 20); }
      ctx.globalAlpha = 1;
    }
    if (T.rays) {                                                                // 방사형 광선(천천히 회전)
      // 12/05 도트화: 회전 삼각형(벡터) → 격자 선 광선. 중심에서 멀어질수록 두꺼워지는 3구간(1·2·3칸), 알파 계단(바깥일수록 옅음). 회전은 각도만(칸은 늘 격자)
      const L = 260 + T.rank * 30, a0 = 0.35 * fade * easeOut(sb / 0.2); ctx.fillStyle = T.color;
      for (let i = 0; i < T.rays; i++) { const q = t * 0.6 + ((i + 1) * Math.PI * 2) / T.rays, ux = Math.cos(q), uy = Math.sin(q);
        for (let j = 0; j < 3; j++) pxLine(ctx, cx + ux * L * j / 3, cy + uy * L * j / 3, cx + ux * L * (j + 1) / 3, cy + uy * L * (j + 1) / 3, a0 * (1.4 - j * 0.35), 1 + j + (T.rank >= 5 ? 1 : 0), PXFX.cell * 2); }
    }
    for (let i = 0; i < T.ring; i++) {                                           // SS 이상: 네온 링 확장(SSS 2겹)
      const k = clamp01((sb - i * 0.18) / 0.8); if (k <= 0 || k >= 1) continue;
      const r = 30 + 380 * easeOut(k), th = Math.max(1, Math.round(3 * (1 - k)));   // 12/05 도트화: shadowBlur 네온 → 격자 링(두께 3→1칸) + 바깥 옅은 1칸 + 안쪽 흰 1칸
      ctx.fillStyle = T.color; pxRing(ctx, cx, cy, r, r * 0.55, 1 - k, th, PXFX.cell * 2); pxRing(ctx, cx, cy, r + PXFX.cell * 2, r * 0.55 + PXFX.cell * 2, (1 - k) * 0.35, 1, PXFX.cell * 2);
      ctx.fillStyle = '#FFFFFF'; pxRing(ctx, cx, cy, r - th * PXFX.cell * 2, r * 0.55 - th * PXFX.cell * 2, (1 - k) * 0.5, 1, PXFX.cell * 2);
    }
    if (!pixSheet(ctx, burst, sb, cx, cy, Z, 1)) {                                  // 개봉 폭발: pixelfx 마나 폭발(등급 색) / 폴백 = 중심광
      ctx.fillStyle = T.color; pxGlow(ctx, cx, cy, 90 + 30 * T.rank, (0.9 - 0.5 * clamp01(sb / 0.5)) * fade, 4, 90 + 30 * T.rank, PXFX.cell * 2);   // 12/05 도트화: 겹친 원 4단
    }
  }
  for (const q of fx.parts) { ctx.globalAlpha = stepA(1 - q.t / q.life); ctx.fillStyle = q.color; pxDot(ctx, q.x, q.y, 2 * q.size * (1 - 0.5 * q.t / q.life)); }   // 12/05: 정사각 도트
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const appear = easeOut(t / SF.gather);                                         // 카드: 대기 동안 나타나고, flipAt 앞 flip초 동안 가로로 접혔다 펴짐
  ctx.globalAlpha = appear;
  fx.results.forEach((res, i) => { const d = t - p.flipAt[i], s = d >= 0 ? Math.min(1, d / (SF.flip / 2)) : d > -SF.flip / 2 ? -d / (SF.flip / 2) : 1; drawCard(ctx, fx.rects[i], res, fx, i, s); });
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';           // 빛이 모임은 카드 위에(가산)
  gather(W / 2, H / 2 + 10, t / SF.gather, '#FFFFFF', 14);                         // 처음: 화면 가운데
  if (fx.results.length > 1) gather(cx, cy, (t - (p.burstAt - 0.35)) / 0.35, T.color, 10 + T.rank * 3);   // 10회: 강조 카드에 다시 모임
  ctx.globalCompositeOperation = 'source-over';
  if (T.flash && sb >= 0 && sb < 0.35) { ctx.fillStyle = `rgba(255,255,255,${T.flash * (1 - sb / 0.35)})`; ctx.fillRect(-10, -10, W + 20, H + 20); }   // 흰 플래시
  const top = fx.results[p.top], txt = top?.fx && T.text ? `${String(top.grade).toUpperCase()}급 획득!` : T.text;   // 연출 칸만 올린 결과(아바타 SS→SSS 강도)는 문구에 원래 등급
  if (txt && sb >= SF.burst * 0.5) {                                          // 결과 문구(팝)
    const n = fx.results.length, k = easeOut((sb - SF.burst * 0.5) / 0.25), size = Math.round((n > 1 ? 34 : 40) * (0.6 + 0.4 * k)), ty = n > 10 ? SF.summary.y - 32 : n > 1 ? fx.rects[0].y - 34 : R.y - 26;
    ctx.font = `900 ${size}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0B0F1A'; ctx.lineWidth = 7; ctx.strokeText(txt, W / 2, ty);
    ctx.fillStyle = T.color; ctx.fillText(txt, W / 2, ty);                          // 12/05: shadowBlur 없음(외곽선만)
  }
  if (fx.summary && t >= p.flipAt[p.top]) {                                       // 50회: 다 공개되면 등급별 개수 요약 띠(격자 위 가운데)
    const S = SF.summary, a = easeOut((t - p.flipAt[p.top]) / 0.25);
    ctx.globalAlpha = a; ctx.font = `800 ${S.size}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(fx.summary).width + 28;
    ctx.fillStyle = 'rgba(11,15,26,0.85)'; ctx.strokeStyle = T.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, S.y - S.size * 0.8, tw, S.size * 1.6, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#F2F5FA'; ctx.fillText(fx.summary, W / 2, S.y); ctx.globalAlpha = 1;
  }
  ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(242,245,250,0.7)';
  ctx.fillText(summonFxDone(fx) ? '클릭 또는 Esc·스페이스: 닫기' : '클릭 또는 Esc·스페이스: 건너뛰기', W / 2, fx.results.length > 10 ? H - 8 : H - 22);
  ctx.restore();
}
