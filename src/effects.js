// effects.js — 이펙트: manifest 시트(fx_*) 재생 + 시트가 없을 때 쓰는 Canvas 파티클 폴백(타격·스킬·분노·레벨업·아이템). 파라미터는 data.js EFFECTS·FX_*. (docs/BENCHMARK-MOTION.md 3장)
// ✏️ 수정 포인트: 수치는 전부 data.js EFFECTS·MAX_PARTICLES. 여기엔 로직만 있다.
// 한계: 시트 이펙트는 이벤트당 1개 인스턴스(상한 MAX_SHEET_FX, 넘으면 새 이펙트는 버림). 시트가 있으면 같은 이벤트에 파티클은 내지 않는다. 파티클은 이미지 없이 원형 그라데이션 스프라이트(색당 32px 1장, 확대 시 약간 흐림)만 그린다. 입자는 MAX_PARTICLES를 넘으면 새로 만들지 않고 버린다(성능).
// 가정: 시트는 오른쪽을 향하게 그려져 있다(thorn_pierce 회전·shadestep 반전 기준). 표시 크기 = 셀/2(논리 px).
// 글로우(SKILL_FX): 스킬 시트는 ① blur 겹쳐 그리기(가산, 동시 maxBlur개, 품질 low면 없음) ② shadowBlur 네온(동시 maxNeon개)으로 부드럽게 빛난다. 고르는 규칙은 feel.js fxPasses(순수).
// 무기 강화 이펙트(CONTEXT D-14): stepWeaponFx(진행)·drawWeaponFx(그리기). 단계 선택은 feel.js weaponFx(순수), 수치는 data.js WEAPON_ENHANCE_FX. 입자는 world.wfx.parts(일반 입자와 별도 상한 maxParts).
// 가정: 강화 이펙트 입자는 전투 난수(rng)를 쓰지 않는다(Math.random) — 전투 결과·테스트 재현성에 영향 없음.
import { EFFECTS, MAX_PARTICLES, FX_SHEET, FX_GROUND, FX_FALLBACK, MAX_SHEET_FX, FX_FOOT_PAD, FX_SCALE, FX_DOWN, SKILL_FX, WEAPON_ENHANCE_FX, FX_WORLD, SPR, DMG_TEXT, SET_FX, UPGRADE_FX, CAST_TIER, PXFX } from './data.js';
import { stepA } from './pxdraw.js';
import { animMeta, warnOnce, drawCell } from './assets.js';
import { frameIndex, animDone } from './anim.js';
import { fxPasses, weaponFx, startShake, FX_QUALITY } from './feel.js';
import { weaponItem, setCounts } from './items.js';
import { weaponPoint } from './layers.js';

// 떠오르는 글자(피해 숫자·전리품) 넣기: 막 생긴 글자(t < TEXT_STACK.fresh초)와 가로 TEXT_STACK.dx·세로 한 줄 안에서 겹치면 한 줄(DMG_TEXT.size + 2)씩 위로 올린다(최대 TEXT_STACK.max줄, 넘치면 좌우로 비킴).
// 가정: 처치 순간 마지막 피해 숫자(머리 위)와 골드·강화석·젬 줄이 같은 자리에 겹쳐 읽히지 않던 문제. 비교는 지금 떠오른 위치(y - t·rise) 기준. ✏️ 수정 포인트: TEXT_STACK
export const TEXT_STACK = { fresh: 0.35, dx: 26, max: 4 };
export function pushText(texts, x, y, txt, color, life = 0.8) {
  const step = DMG_TEXT.size + 2, near = (yy) => texts.some((o) => o.t < TEXT_STACK.fresh && Math.abs(o.x - x) < TEXT_STACK.dx && Math.abs(o.y - o.t * DMG_TEXT.rise - yy) < step - 2);
  let k = 0; while (k < TEXT_STACK.max && near(y - k * step)) k++;
  if (k >= TEXT_STACK.max) { k = 0; x += (texts.length % 2 ? 1 : -1) * TEXT_STACK.dx; }   // 줄이 다 차면(다단 히트) 원래 줄에서 좌우로 한 칸 비켜 놓는다
  const t = { x, y: y - k * step, txt, color, t: 0, life }; texts.push(t); return t;
}

export const lerp = (pair, k) => pair[0] + (pair[1] - pair[0]) * k;
export const particleAlpha = (p) => lerp(p.e.alpha, Math.min(1, p.t / p.life));
export const particleSize = (p) => lerp(p.e.size, Math.min(1, p.t / p.life));

// kind 이펙트를 (x, y)에 터뜨린다. 만든 입자 수를 돌려준다(상한 때문에 count보다 적을 수 있음).
export function spawnFx(list, kind, x, y, rng = Math.random) {
  const e = EFFECTS[kind];
  let n = 0;
  for (; n < e.count && list.length < MAX_PARTICLES; n++) {
    const ang = rng() * Math.PI * 2, sp = e.speed * (0.5 + rng() * 0.5);
    list.push({ e, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: 0, life: e.lifetime });
  }
  return n;
}

// 진행: 이동 + 중력(+는 아래, -는 위로 뜸), 수명 끝난 입자 제거(같은 배열을 제자리에서 정리)
export function updateParticles(list, dt) {
  let j = 0;
  for (const p of list) {
    p.t += dt; p.vy += p.e.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.t < p.life) list[j++] = p;
  }
  list.length = j;
}

// 이펙트 색마다 도트 원 스프라이트(8×8 칸: 가운데 진함 → 바깥 계단 알파 + 가장 바깥 체커 디더)를 오프스크린에 1번만 그려 두고 매 프레임엔 drawImage로 찍는다.
// 12/05 백로그 6: 예전 부드러운 방사형 그라데이션(createRadialGradient) → 도트. 그릴 때 크기·위치는 격자(PXFX.cell) 배수로 맞춘다(이웃 보간 없음).
const SPRITE = 8, sprites = new Map();
function spriteOf(color) {
  const key = color.join();
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = SPRITE;
    const g = c.getContext('2d'), [R, G, B] = color, r = SPRITE / 2;
    for (let y = 0; y < SPRITE; y++) for (let x = 0; x < SPRITE; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d > 1) continue;
      const a = d < 0.45 ? 1 : d < 0.75 ? 0.66 : (x + y) & 1 ? 0 : 0.66;   // 안쪽 단단 → 중간 2/3 → 바깥 체커
      if (a) { g.fillStyle = `rgba(${R},${G},${B},${a})`; g.fillRect(x, y, 1, 1); }
    }
    sprites.set(key, c);
  }
  return c;
}

export function drawParticles(ctx, list) {
  ctx.save();
  for (const p of list) {
    const P = PXFX.cell, s = Math.max(1, Math.round(particleSize(p) / P)) * P, a = stepA(particleAlpha(p)); if (a <= 0) continue;   // 크기·위치 격자 맞춤, 알파 계단
    ctx.globalCompositeOperation = p.e.blend; ctx.globalAlpha = a;
    ctx.drawImage(spriteOf(p.e.color), Math.round((p.x - s / 2) / P) * P, Math.round((p.y - s / 2) / P) * P, s, s);
  }
  ctx.restore();
}

// ---- 시트 이펙트 ----
// 폴백 파티클 종류(순수): EFFECTS에 있으면 그대로, 없으면 FX_FALLBACK, 그래도 없으면 'skill'.
export const particleKind = (kind) => (EFFECTS[kind] ? kind : FX_FALLBACK[kind] || 'skill');
// 오른쪽 기준 시트를 방향 (ux, uy)로 돌리는 값(순수). 왼쪽(ux<0)은 좌우 반전 + 180도 보정이라 그림이 뒤집히지 않는다.
export const slashRot = (ux, uy) => { const a = Math.atan2(uy, ux); return ux < 0 ? { ang: a + Math.PI, flip: true } : { ang: a, flip: false }; };
export const sheetIdOf = (kind) => FX_SHEET[kind] || 'fx_skill_' + kind;      // kind: 'hit'|'levelup'|'rage'|'item' 또는 스킬 id
// 보스 분노 시트 id(순수): 'fx_rage_' + (boss id의 'boss_' 제거)가 manifest에 있으면 그것, 없으면 기존 'fx_rage'. has(id) → manifest 항목 유무.
export const rageSheetId = (bossId, has) => { const id = 'fx_rage_' + String(bossId).replace(/^boss_/, ''); return has(id) ? id : FX_SHEET.rage; };
// 인스턴스 만들기(순수). opt: { ang, flip, follow(대상 객체: 위치를 따라가고 alive(follow)가 false면 제거), alive(이 인스턴스 전용 생존 판정), dy(follow 기준 y 오프셋),
//   life(초, 지나면 제거 — 루프 시트의 지속 시간), filter(ctx.filter 색 변형), scale(크기 배율), grow({from, dur}: 처음 dur초 동안 from → 1배), gid(글로우 표 키 = 스킬 id) }. 상한이면 null.
export function spawnSheet(list, id, x, y, opt = {}) {
  if (list.length >= MAX_SHEET_FX) return null;
  const inst = { id, x, y, t: 0, ang: opt.ang || 0, flip: !!opt.flip, follow: opt.follow, alive: opt.alive, dy: opt.dy || 0, life: opt.life, filter: opt.filter, scale: opt.scale || 1, grow: opt.grow, gid: opt.gid, world: opt.world };
  list.push(inst); return inst;
}
// 진행: 시간 +dt, 단발은 마지막 프레임까지 재생 후 제거, life가 지나면 제거, follow가 사라지면 루프도 제거. getMeta(id) → manifest 항목. 메타가 없으면 즉시 제거.
export function stepSheets(list, dt, getMeta, alive = () => true) {
  let j = 0;
  for (const f of list) {
    f.t += dt;
    const m = getMeta(f.id);
    if (f.life != null && f.t >= f.life) continue;
    if (f.follow) { if (!(f.alive || alive)(f.follow)) continue; f.x = f.follow.x; f.y = f.follow.y + f.dy; }
    if (m && !animDone(f.t, m.fps, m.frames, m.loop)) list[j++] = f;
  }
  list.length = j;
}
// 인스턴스 크기 배율(순수): scale × (grow면 처음 dur초 동안 from → 1)
export const sheetScale = (f) => (f.scale || 1) * (f.grow ? Math.min(1, f.grow.from + (1 - f.grow.from) * f.t / f.grow.dur) : 1);
// 그릴 사각형(중심 cx, cy, 한 변 size). 바닥형은 (x, y)=발 위치가 셀 바닥에서 5% 위, 중심형은 (x, y)가 셀 중앙.
// 크기 = 셀/2 × FX_SCALE × 그림 배율 SPR. 단 스킬 반경에 맞춘 범위 이펙트(FX_WORLD 또는 world=true)는 SPR을 곱하지 않는다(판정 원 = 그림).
// pixelfx 시트(meta.px, design/export/pixelfx): 1 시트 px = px 논리 px(도트 캐릭터와 같은 격자, 정수배만), (x, y) = 시트의 기준점 pivot(발·손·그림 중심),
//   위치는 논리 px 정수로 반올림. 범위 이펙트는 굽는 단계에서 판정 반경 = 그림 반경으로 만들었다(scripts/pixelfx-export.mjs world, docs/PIXELFX-MAP.md). FX_SCALE·SPR·FX_GROUND는 안 쓴다.
export function sheetRect(id, meta, x, y, world = FX_WORLD.includes(id)) {
  if (meta.px) { const k = meta.px, [px, py] = meta.pivot || [meta.frameW / 2, meta.frameH / 2]; return { cx: Math.round(x), cy: Math.round(y), w: meta.frameW * k, h: meta.frameH * k, pivot: [px * k, py * k] }; }
  const k = (FX_SCALE[id] || 1) * (world ? 1 : SPR), w = meta.frameW / 2 * k, h = meta.frameH / 2 * k;
  return FX_GROUND.includes(id) || id.startsWith('fx_rage_') ? { cx: x, cy: y - h * (1 - FX_FOOT_PAD) + h / 2 + (FX_DOWN[id] || 0), w, h } : { cx: x, cy: y, w, h };
}

// 이벤트 하나를 재생: 시트가 있으면 시트(이중 파티클 없음), 없으면 경고 1회 + 파티클. 'sheet'|'particle'|'full'(상한으로 버림) 반환.
export function playFx(world, kind, x, y, opt = {}) {
  const id = opt.id || sheetIdOf(kind), meta = animMeta(id);
  if (meta) return spawnSheet(world.sheets, id, x, y, opt) ? 'sheet' : 'full';
  warnOnce(id, '이펙트 시트가 manifest에 없음 → 파티클');
  spawnFx(world.particles, particleKind(kind), x, y, opt.rng);
  return 'particle';
}

export function drawSheets(ctx, list) {
  const passes = fxPasses(list);
  list.forEach((f, i) => {
    const m = animMeta(f.id); if (!m) return;
    const r = sheetRect(f.id, m, f.x, f.y, f.world || FX_WORLD.includes(f.id)), a = f.ang, fr = frameIndex(f.t, m.fps, m.frames, m.loop), p = passes[i], k = sheetScale(f);
    const fade = f.life != null ? Math.max(0, Math.min(1, (f.life - f.t) / SKILL_FX.zoneFade)) : 1;   // 지속 시트(장판 등)는 끝에서 페이드
    if (m.px) {                                                                    // pixelfx: 원래 크기(배율·grow·blur·네온 없음 = 선명한 도트), 색 행(보통) + 빛 행(가산 'lighter'), 회전은 meta.rot일 때만(나머지는 좌우 반전만)
      const o = { ang: m.rot ? a : 0, flip: f.flip, filter: f.filter, alpha: fade < 1 ? fade : undefined, pivot: r.pivot };
      drawCell(ctx, f.id, fr, r.cx, r.cy, r.w, r.h, o);
      if (m.light) drawCell(ctx, f.id, fr, r.cx, r.cy, r.w, r.h, { ...o, row: 1, blend: 'lighter' });
      return;
    }
    if (k !== 1) { r.w *= k; r.h *= k; }
    if (p.blur) drawCell(ctx, f.id, fr, r.cx, r.cy, r.w * 1.08, r.h * 1.08, { ang: a, flip: f.flip, blend: 'lighter', filter: `${f.filter ? f.filter + ' ' : ''}blur(${SKILL_FX.blurPx}px)`, alpha: SKILL_FX.blurAlpha * fade });   // 부드러운 번짐(겹쳐 그리기)
    drawCell(ctx, f.id, fr, r.cx, r.cy, r.w, r.h, { ang: a, flip: f.flip, blend: m.blend, filter: f.filter, alpha: fade < 1 ? fade : undefined, glow: p.neon ? { color: p.color, size: p.size } : null });
  });
}

// ---- 무기 강화 이펙트 · 세트 연출 · 강화/레벨업 연출 (12/05 백로그 3) ----
// 지속 오라(무기 단계 층 + 세트 링·오라)는 pixelfx 루프 시트를 영웅 발 기준 오프스크린 캔버스(AURA_W×AURA_H, 1 px = 1 논리 px) 2장(색·빛)에 합성해 두고,
// 프레임 번호·층 목록이 바뀔 때만(15fps 시트 → 초당 약 15번) 다시 그린다. 화면에는 뒤(back: 영웅 앞에 그림)·앞(front) 패스마다 drawImage 2번(색 + 빛 가산)뿐이라 층이 늘어도 드로우 수가 일정하다.
// 도트 입자(world.wfx.dots: 강화 불티·레벨업·세트 입자·시전 단계)는 1~2 px 사각형, 상한 UPGRADE_FX.maxDots(세트 입자는 SET_FX.maxParts까지).
// 대검(12/05 2차): 무기 강화 +10~+30 층은 대검 전용 시트(fx_wfx_*_greatsword). 필터(wfxTint)는 쓰지 않는다.
export const wfxSheetWeapon = (weapon) => weapon;   // 대검 전용 시트(fx_wfx_*_greatsword, 12/05 2차)가 생겨 단검 틴트 폴백 제거
export const wfxTint = () => undefined;
const ATTACK_ANIMS = ['bow', 'dagger', 'greatsword', 'cast'];
const AURA_W = 200, AURA_H = 240, AURA_FOOT = [100, 196], AURA_FRONT_LIGHT = 0.55;   // 앞 패스 빛(가산)은 줄여서 캐릭터가 묻히지 않게          // 합성 캔버스 크기·발 위치(가장 큰 층 sunburst 100, storm 101x92, 링 72가 들어감)
// 영웅 오라 층 목록(순수에 가까움: 시트 메타만 조회). → [{ id, back(영웅 뒤), dy(발 기준 세로 보정), alpha }]. 시트가 없는 층은 건너뛴다.
export function auraLayers(state, world, has = (id) => !!animMeta(id)?.px) {
  const out = [], wi = weaponItem(state), fx = wi && weaponFx(wi.level, wi.g), w = wfxSheetWeapon(state.weapon), T = WEAPON_ENHANCE_FX, tint = wfxTint(state.weapon);
  const add = (id, back, dy = 0, alpha = 1, filter) => { if (has(id)) out.push({ id, back, dy, alpha, filter }); };
  const s = bestSet(state);
  if (s && s.n >= SET_FX.ring) add('fx_set_ring_' + s.i, true);
  for (const L of fx?.layers || []) {
    if (L === 'rune') add('fx_wfx_rune_' + w, true, 0, 1, tint);
    else if (L === 'pillar') add('fx_wfx_pillar_' + w, true, 0, 1, tint);       // 기둥·폭풍은 영웅 뒤(빛이 캐릭터를 덮어 하얗게 뜨지 않게)
    else if (L === 'storm') add('fx_wfx_aura_' + w, true, 0, Math.min(1, 0.45 + fx.aura), tint);
    else if (L === 'halo') add('fx_wfx_halo_' + w, false, T.haloDY, 1, tint);
  }
  if (s && s.n >= SET_FX.aura) add('fx_set_aura_' + s.i, SET_FX.auraBack[s.i], SET_FX.auraDY[s.i], SET_FX.auraAlpha[s.i]);
  return out;
}
// 세트 표시 대상(순수): 부위가 가장 많은 세트(같으면 높은 등급) { i, n } 또는 null(2부위 미만이면 null)
export function bestSet(state) {
  const n = setCounts(state); let best = null;
  for (const k in n) { const i = +k; if (n[i] >= SET_FX.ring && (!best || n[i] > best.n || (n[i] === best.n && i > best.i))) best = { i, n: n[i] }; }
  return best;
}
const auraCache = { back: null, front: null };
function auraCanvas(pass) {
  let c = auraCache[pass];
  if (!c) {
    const mk = () => { const v = document.createElement('canvas'); v.width = AURA_W; v.height = AURA_H; const g = v.getContext('2d'); g.imageSmoothingEnabled = false; return v; };
    c = auraCache[pass] = { col: mk(), lit: mk(), sig: '', n: 0 };
  }
  return c;
}
export const auraStats = { recompose: 0, draws: 0 };                // 성능 로그용(loop.js perf)
// 오라 한 패스 그리기(영웅 발 (x, y)). pass = 'back' | 'front'
export function drawAura(ctx, state, world, pass) {
  const h = world.hero; if (h.dead) return;
  const list = auraLayers(state, world).filter((L) => L.back === (pass === 'back'));
  if (!list.length) return;
  const fr = list.map((L) => { const m = animMeta(L.id); return frameIndex(world.t, m.fps, m.frames, true); });
  const sig = list.map((L, i) => L.id + ':' + fr[i] + (L.filter ? '~' : '')).join('|'), c = auraCanvas(pass);
  if (sig !== c.sig) {                                                // 바뀐 프레임만 다시 합성
    c.sig = sig; auraStats.recompose++;
    const gc = c.col.getContext('2d'), gl = c.lit.getContext('2d');
    gc.clearRect(0, 0, AURA_W, AURA_H); gl.clearRect(0, 0, AURA_W, AURA_H);
    list.forEach((L, i) => {
      const m = animMeta(L.id), x = AURA_FOOT[0], y = AURA_FOOT[1] + L.dy, o = { pivot: m.pivot, alpha: L.alpha < 1 ? L.alpha : undefined, filter: L.filter };
      drawCell(gc, L.id, fr[i], x, y, m.frameW, m.frameH, o);
      if (m.light) drawCell(gl, L.id, fr[i], x, y, m.frameW, m.frameH, { ...o, row: 1, blend: 'lighter' });
    });
  }
  const X = Math.round(h.x) - AURA_FOOT[0], Y = Math.round(h.y) - AURA_FOOT[1];
  ctx.save(); ctx.globalAlpha = h.dead ? 0.35 : 1;
  ctx.drawImage(c.col, X, Y); ctx.globalCompositeOperation = 'lighter'; if (pass === 'front') ctx.globalAlpha *= AURA_FRONT_LIGHT; ctx.drawImage(c.lit, X, Y);
  ctx.restore(); auraStats.draws += 2;
}

// 도트 입자 넣기: (x, y)에서 n개, 색 목록 cols 중 하나, 속도 sp(px/s), 위로 뜨는 힘 up, tag(세트 입자 상한 구분)
export function dotBurst(world, x, y, cols, n, sp = 60, up = 20, tag = '') {
  const D = world.wfx.dots, cap = UPGRADE_FX.maxDots;
  for (let i = 0; i < n && D.length < cap; i++) {
    const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.6);
    D.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - up, t: 0, life: 0.45 + Math.random() * 0.4, c: cols[(Math.random() * cols.length) | 0], g: 60, tag });
  }
}
// 강화 결과 연출: 'up' = 대장간 타격 스파크 + 흰 번쩍임 + 흔들림 + 불티, 'fail' = 작은 연기. (x, y) = 무기 위치(장착 무기) 또는 영웅 가슴
export function upgradeFx(world, r, x, y) {
  const U = UPGRADE_FX;
  if (r === 'up') {
    playFx(world, 'enh', x, y, { id: 'fx_enh_spark' });
    world.flash = { t: 0, dur: U.flashSec, a: U.flash }; startShake(world, U.shake, U.shakeSec);
    dotBurst(world, x, y, U.dotColors.enh, U.dots, 90, 30);
  } else if (r === 'fail') playFx(world, 'enh', x, y + 6, { id: 'fx_enh_smoke' });
}
// 레벨업 연출(스킬 'skill' / 아바타 'avatar'): 발밑 레벨업 시트 + 스파크 + 도트 입자
export function levelFx(world, kind) {
  const h = world.hero, U = UPGRADE_FX;
  playFx(world, 'levelup', h.x, h.y, { id: kind === 'skill' ? 'fx_skillup' : 'fx_levelup' });
  playFx(world, 'enh', h.x, h.y - 16, { id: 'fx_enh_spark' });
  dotBurst(world, h.x, h.y - 12, U.dotColors[kind] || U.dotColors.skill, U.lvDots, 70, 50);
}
// 스킬 시전 단계 연출(tier 2·3): 시전 지점 바닥 충격파 + 도트 입자(스킬 색). tier 1은 없음
export function castTierFx(world, tier, x, y, color) {
  if (tier < 2) return;
  playFx(world, 'enh', x, y, { id: tier >= 3 ? 'fx_cast_wave_l' : 'fx_cast_wave_s' });
  dotBurst(world, x, y - 8, ['#FFFFFF', color || '#B6FF3B'], CAST_TIER.dots[tier - 1], tier >= 3 ? 110 : 70, 30);
}

// 진행: 무기 입자 이동·수명, 단계별 생성(상한 fx.maxParts, 품질 low면 0 = 전부 제거), 공격 중 무기 끝 잔상 점 기록, 강화 성공 번쩍임 감소,
// +25 충격파 주기, 세트 입자·5부위 완성 순간 개방 연출, 도트 입자, 소환 연출이 끝난 뒤 미뤄 둔 레벨업 연출.
export function stepWeaponFx(state, world, dt, rng = Math.random) {
  const W = world.wfx, wi = weaponItem(state), fx = wi && weaponFx(wi.level, wi.g), T = WEAPON_ENHANCE_FX, h = world.hero;
  W.flash = Math.max(0, W.flash - dt);
  let j = 0;
  for (const p of W.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t < p.life) W.parts[j++] = p; }
  W.parts.length = j;
  j = 0;
  for (const p of W.dots) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t < p.life) W.dots[j++] = p; }
  W.dots.length = j;
  if (W.pendingLv && !world.summonFx) { levelFx(world, W.pendingLv); W.pendingLv = null; }
  stepSetFx(state, world, dt);
  if (!fx || h.dead) { W.trail.length = 0; W.acc = 0; if (!fx) W.parts.length = 0; return; }
  const at = weaponPoint(state, h), rate = fx.sparkle + fx.ember;
  if (W.parts.length > fx.maxParts) W.parts.length = fx.maxParts;                // 품질이 낮아지면 상한까지 즉시 정리
  W.acc = Math.min(W.acc + rate * dt, 4);
  while (W.acc >= 1) {
    W.acc--; if (W.parts.length >= fx.maxParts) continue;
    const ember = rng() * rate < fx.ember;
    W.parts.push({ x: at.x + (rng() - 0.5) * 16 * SPR, y: at.y + (rng() - 0.5) * 16 * SPR, vx: (rng() - 0.5) * 12 * SPR, vy: (ember ? -16 - rng() * 14 : -3) * SPR, t: 0, life: ember ? 0.9 : 0.45, ember });
  }
  if (fx.trail && ATTACK_ANIMS.includes(h.anim.name)) { W.trail.push({ x: at.x, y: at.y }); if (W.trail.length > T.trailLen) W.trail.shift(); }
  else if (W.trail.length) W.trail.shift();                                       // 공격이 끝나면 꼬리가 줄어든다
  if (fx.layers.includes('shock')) {                                              // +25: 바닥 충격파 링 + 무기 번쩍임(주기)
    W.shockT -= dt;
    if (W.shockT <= 0) { W.shockT = T.shockGap; if (playFx(world, 'enh', h.x, h.y, { id: 'fx_wfx_shock_' + wfxSheetWeapon(state.weapon), filter: wfxTint(state.weapon) }) === 'sheet') W.flash = Math.max(W.flash, T.flashSec * 0.4); }
  }
}
function stepSetFx(state, world, dt) {
  const W = world.wfx, h = world.hero, s = bestSet(state), key = s ? s.i + ':' + s.n : '';
  if (W.setLast != null && key !== W.setLast && s && s.n >= SET_FX.aura && !h.dead) {   // 5부위가 막 완성됨(불러온 직후는 제외): 개방 빛기둥 + 번쩍임 + 흔들림 + 세트 색 입자
    playFx(world, 'enh', h.x, h.y, { id: 'fx_set_open' });
    world.flash = { t: 0, dur: 0.2, a: SET_FX.openFlash }; startShake(world, SET_FX.openShake, 0.2);
    dotBurst(world, h.x, h.y - 14, ['#FFFFFF', SET_FX.colors[s.i]], 24, 90, 60, 'set');
  }
  W.setLast = key;
  if (!s || s.n < SET_FX.parts || h.dead || FX_QUALITY.level !== 'high') return;
  W.sacc = Math.min((W.sacc || 0) + SET_FX.partRate * dt, 3);
  while (W.sacc >= 1) {                                                           // 4부위 이상: 몸 둘레에서 천천히 떠오르는 세트 색 도트
    W.sacc--;
    if (W.dots.length >= UPGRADE_FX.maxDots || W.dots.filter((d) => d.tag === 'set').length >= SET_FX.maxParts) continue;
    const a = Math.random() * Math.PI * 2;
    W.dots.push({ x: h.x + Math.cos(a) * 12, y: h.y - 2 + Math.sin(a) * 4, vx: -Math.sin(a) * 6, vy: -14 - Math.random() * 10, t: 0, life: 1 + Math.random() * 0.6, c: Math.random() < 0.3 ? '#FFFFFF' : SET_FX.colors[s.i], g: 0, tag: 'set' });
  }
}
const OUTLINE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// 캔버스의 불투명 모양을 한 색으로 칠한 사본(외곽선·번쩍임용). 크기별 1장을 재사용한다.
const sils = new Map();
function silhouette(src, color) {
  const key = src.width + 'x' + src.height; let c = sils.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = src.width; c.height = src.height; sils.set(key, c); }
  const g = c.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c;
}
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// 그리기(영웅을 그린 직후). weaponCanvas = () => 무기만 합성 캔버스(layers.js heroFrameCanvas weaponOnly) 또는 null, rect = 그 캔버스를 그릴 사각형.
// 지속 오라 앞 패스(drawAura 'front') → 무기 외곽 발광·번쩍임 → 공격 잔상 → 무기 입자. 뒤 패스는 render.js가 영웅보다 먼저 부른다.
export function drawWeaponFx(ctx, state, world, weaponCanvas, rect) {
  drawAura(ctx, state, world, 'front');
  const W = world.wfx, wi = weaponItem(state), fx = wi && weaponFx(wi.level, wi.g), T = WEAPON_ENHANCE_FX;
  if (!fx && !W.flash && !W.parts.length) return;
  const at = weaponPoint(state, world.hero), pulse = 0.75 + 0.25 * Math.sin(world.t * 4), rgb = fx ? hexRgb(fx.color) : [255, 255, 255];
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (fx?.aura && !animMeta('fx_wfx_aura_' + wfxSheetWeapon(state.weapon))?.px) { const r = (26 + 4 * fx.extra) * SPR; ctx.globalAlpha = Math.min(1, fx.aura * pulse); ctx.drawImage(spriteOf(rgb), at.x - r, at.y - r, r * 2, r * 2); }   // 시트 없음: 원형 빛
  const wc = (fx?.glow || W.flash) && weaponCanvas ? weaponCanvas() : null;
  if (wc) {                                                                         // 무기 외곽 발광 = 1 도트 px 외곽선(등급 색, glow 12 이상은 2겹) + 강화 성공 흰 번쩍임. 블러 없이 도트 격자 유지
    const u = rect.w / wc.width;                                                    // 무기 캔버스 1 px의 논리 크기
    if (fx?.glow) { const sil = silhouette(wc, fx.color); ctx.globalAlpha = 0.6 * pulse; for (let d = 1; d <= (fx.glow >= 12 ? 2 : 1); d++) for (const [ox, oy] of OUTLINE) ctx.drawImage(sil, rect.x + ox * d * u, rect.y + oy * d * u, rect.w, rect.h); }
    if (W.flash) { const sil = silhouette(wc, '#FFFFFF'); ctx.globalAlpha = Math.min(1, W.flash / T.flashSec); ctx.drawImage(sil, rect.x, rect.y, rect.w, rect.h); for (const [ox, oy] of OUTLINE) ctx.drawImage(sil, rect.x + ox * u, rect.y + oy * u, rect.w, rect.h); }
  } else if (W.flash) { const r = 22 * SPR; ctx.globalAlpha = Math.min(1, W.flash / T.flashSec); ctx.drawImage(spriteOf([255, 255, 255]), at.x - r, at.y - r, r * 2, r * 2); }   // 레이어 없음: 무기 위치 흰 빛
  if (W.trail.length > 1) {                                                         // 공격 잔상: 점 사이를 도트(1~2px)로 잇고, 오래된 점일수록 가늘고 옅게(가산)
    ctx.fillStyle = fx ? fx.color : '#FFFFFF';
    for (let i = 1; i < W.trail.length; i++) {
      const k = i / W.trail.length, a = W.trail[i - 1], b = W.trail[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y))), s = k > 0.5 ? 2 : 1;
      ctx.globalAlpha = 0.7 * k;
      for (let j = 0; j <= n; j++) ctx.fillRect(Math.round(a.x + ((b.x - a.x) * j) / n), Math.round(a.y + ((b.y - a.y) * j) / n), s, s);
    }
  }
  for (const p of W.parts) {                                                        // 반짝임(흰 1px → 십자)·불꽃/잎(무기 종류 색 2px → 1px) 도트 입자
    const k = p.t / p.life, x = Math.round(p.x), y = Math.round(p.y), c = p.ember ? T.emberColors[state.weapon] || T.emberColors.bow : T.sparkleColor;
    ctx.globalAlpha = p.ember ? 1 - k : Math.sin(Math.PI * k); ctx.fillStyle = 'rgb(' + c.join(',') + ')';
    if (p.ember) { const s = k < 0.5 ? 2 : 1; ctx.fillRect(x, y, s, s); }
    else { ctx.fillRect(x, y, 1, 1); if (k > 0.25 && k < 0.75) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } }
  }
  ctx.restore();
}
// 도트 입자 그리기(시트 이펙트 위): 처음 절반은 2px, 이후 1px, 알파는 3단 계단(도트 유지)
export function drawDots(ctx, world) {
  const D = world.wfx.dots; if (!D.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of D) {
    const k = p.t / p.life; ctx.globalAlpha = k < 0.5 ? 1 : k < 0.8 ? 0.6 : 0.3; ctx.fillStyle = p.c;
    const s = k < 0.4 ? 2 : 1; ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
  }
  ctx.restore();
}
