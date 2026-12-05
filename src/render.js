// render.js — 필드 캔버스 그리기: 바닥 타일, y 정렬 개체, 접지 그림자(코드), 투사체, 피해 숫자, 텔레그래프, 무기 강화 이펙트(effects.js drawWeaponFx, 합성 캐시 위 별도 레이어). (SPEC 3장)
// 화면 맞춤(fitView): 논리 W x H를 창에 비율 유지로 맞추고(남는 곳은 여백), 캔버스 버퍼는 논리 × 정수 배율(buf). toLogical/toScreen = 창 좌표 ↔ 논리 좌표.
// 몬스터: 머리 위 작은 한글 이름표(등장 직후만, 엘리트는 항상 + 별), 엘리트 = 색조 필터 + 금색 윤곽 발광 + 크기 ×ELITE.scale.
// 한계: 몬스터·보스·펫은 상태 시트(actors.js actorPose: 걷기·공격·대기·응원, 없으면 기존 2프레임)로 그린다. 영웅은 선택 아바타 몸 시트 + 장착 무기 레이어 합성(layers.js, 캐시)으로 그리고, 몸 시트·무기 레이어·앵커가 없으면 기존 통짜 시트(rina_*), 그것도 없으면 정지 이미지+코드 흔들기로 폴백. 카메라·스크롤 없음(화면 고정 필드). HP 막대는 임시 표시(디자인 확정 전). 영웅 막대는 world.hero.maxHp 기준(hero.js syncHeroHp가 채움).
import { W, H, SIZE, SIZE_PET, COLOR, SHEET, TEXT_SAFE, VIEW, ELITE, MON_LABEL, SPR, DMG_TEXT } from './data.js';
import { drawSprite, fillTile, drawFx, animMeta, warnOnce, drawCell } from './assets.js';
import { frameIndex, animSec } from './anim.js';
import { FX_SCALE, PXFX } from './data.js';
import { actorPose, labelAlpha, monSize } from './actors.js';
import { monLabel } from './i18n.js';
import { drawParticles, drawSheets, drawWeaponFx, drawAura, drawDots } from './effects.js';
import { heroSheetOf, heroFrameCanvas, heroCanvasRect } from './layers.js';
import { chapterOf } from './stage.js';
import { drawDetails, drawVignette, drawAmbient, stageProps, drawProp } from './maplayer.js';
import { drawVaultBg, vaultProps, drawVaultProp } from './vaultview.js';   // 보물 던전(12/05)
import { shakeOffset, knockOffset, buffView, buffShown, edgeAlpha, trailGhosts } from './feel.js';
import { pxRing, pxLine, pxCells, pxAlpha, stepA, pxDisc, pxDot } from './pxdraw.js';
import { footOf } from './move.js';
import { stageLayout } from './mapgen.js';
import { BUFF_VIEW, SKILL_FX, GRADE_COLOR } from './data.js';
import { dropPose } from './drops.js';
import { itemCell } from './i18n.js';
import { setGearCell } from './items.js';

const FLASH = 'brightness(2.5)';
const RAGE = 'sepia(1) saturate(5) hue-rotate(-35deg)';

function shadow(ctx, x, y, rx) {                                          // 발밑 반투명 타원 (#1A1C2C 35%)
  ctx.fillStyle = 'rgba(26,28,44,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.35, 0, 0, 7); ctx.fill();
}

// 작은 다섯 꼭지 별(엘리트 표시)
function star(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = COLOR.outline; ctx.stroke();
}
// 몬스터 이름표: 머리 위(그림 위끝 - 4px) 가운데, 10px 글자 + 먹색 외곽. 엘리트는 이름 왼쪽에 별.
function nameTag(ctx, m, x, top, now) {
  const a = labelAlpha(now - (m.born ?? now), m.elite); if (a <= 0) return;
  const txt = monLabel(m.id, m.elite);
  ctx.save(); ctx.globalAlpha = a * 0.92; ctx.font = `700 ${MON_LABEL.size}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineJoin = 'round';
  ctx.lineWidth = 2.5; ctx.strokeStyle = COLOR.outline; ctx.strokeText(txt, x, top); ctx.fillStyle = m.elite ? ELITE.star : '#F2F5FA'; ctx.fillText(txt, x, top);
  if (m.elite) star(ctx, x - ctx.measureText(txt).width / 2 - 6, top - MON_LABEL.size / 2, 4, ELITE.star);
  ctx.restore();
}

// HP 막대: 폭은 호출자가 ×SPR, 두께 2(예전 3, 1280x720에서도 보이는 하한)
function bar(ctx, x, y, w, ratio, color) {
  ctx.fillStyle = COLOR.outline; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 4);
  ctx.fillStyle = color; ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, ratio)), 2);
}

// 버프 링: Rine 발치 가산 블렌드 타원(종류별 색, 겹치면 바깥으로), 마지막 1초는 깜빡임
function drawBuffRings(ctx, world) {
  const f = footOf(world.hero), R = BUFF_VIEW.ring;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  buffView(world.buffs).forEach((v, i) => {
    if (!buffShown(v, world.t)) return;
    const pulse = 1 + 0.06 * Math.sin(world.t * 6 + i), rx = (R.rx + i * R.step) * pulse, ry = (R.ry + i * R.step * 0.4) * pulse;
    ctx.fillStyle = `rgba(${v.color},0.18)`; ctx.strokeStyle = `rgba(${v.color},0.85)`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, rx, ry, 0, 0, 7); ctx.fill(); ctx.stroke();
  });
  ctx.restore();
}

// 창 크기(CSS px)·dpr → { k: 논리 1px당 CSS px, left/top: 여백(정수 CSS px), buf: 캔버스 버퍼 배율(정수), pixelated: 버퍼 1px이 화면 1px 이상(확대·같음)인가 } (순수)
// 가정: buf = clamp(ceil(k × dpr), VIEW.minBuf, VIEW.maxBuf). 1920x1080(dpr 1)은 buf 2 = 화면과 1:1. 1280x720은 버퍼(1920)를 0.67배로 줄여 보이므로 pixelated=false(스무딩 축소, 뭉개짐 방지).
// 한계: 1600x900·2560x1440처럼 정수배가 아닌 창은 버퍼를 조금 줄여 보여 픽셀 경계가 약간 부드럽다. 상한(maxBuf)을 넘는 큰 창은 확대(pixelated).
export function fitView(winW, winH, dpr = 1) {
  const rot = winH > winW * 1.15;                                          // 12/05 QA2 N1: 세로 화면(예 390x844)은 #app을 90도 눕혀 긴 변(844)에 960을 맞춘다(배율 0.41 → 0.72)
  const k = rot ? Math.min(winW / H, winH / W) : Math.min(winW / W, winH / H), d = k * dpr;
  const buf = Math.min(VIEW.maxBuf, Math.max(VIEW.minBuf, Math.ceil(d - 1e-9)));
  const bw = rot ? H : W, bh = rot ? W : H;                                // 화면에서 #app이 차지하는 가로·세로(논리 단위)
  return { k, rot, left: Math.floor((winW - bw * k) / 2), top: Math.floor((winH - bh * k) / 2), buf, pixelated: d >= buf - 1e-9 };
}
export const toLogical = (v, sx, sy) => v.rot ? { x: (sy - v.top) / v.k, y: H - (sx - v.left) / v.k } : { x: (sx - v.left) / v.k, y: (sy - v.top) / v.k };   // 창(CSS px) → 논리
export const toScreen = (v, x, y) => v.rot ? { x: v.left + (H - y) * v.k, y: v.top + x * v.k } : { x: v.left + x * v.k, y: v.top + y * v.k };            // 논리 → 창(CSS px)
// #app 안 요소의 논리 px 사각형(배율·세로 회전 보정). 튜토리얼·패널 스크롤이 쓴다.
export function logicalRect(el) {
  const a = document.getElementById('app').getBoundingClientRect(), r = el.getBoundingClientRect(), rot = a.height > a.width, k = (rot ? a.height : a.width) / W || 1;
  return rot ? { x: (r.top - a.top) / k, y: (a.right - r.right) / k, w: r.height / k, h: r.width / k } : { x: (r.left - a.left) / k, y: (r.top - a.top) / k, w: r.width / k, h: r.height / k };
}

export function setupCanvas(cv, buf = VIEW.minBuf) {                       // 버퍼 = 논리 × buf(정수), 그리기는 논리 좌표 그대로
  cv.width = W * buf; cv.height = H * buf;
  const ctx = cv.getContext('2d');
  ctx.setTransform(buf, 0, 0, buf, 0, 0); ctx.imageSmoothingEnabled = false;
  return ctx;
}

// 정령 탄(12/05 도트화): 진행 반대쪽으로 꼬리 3칸(계단 알파) + 십자 구슬(초록) + 가운데 2×2 흰 칸. 모두 격자 칸, 가산
function drawWispShot(ctx, p) {
  const P = PXFX.cell, ux = Math.cos(p.ang || 0), uy = Math.sin(p.ang || 0);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#8CFFB4';
  for (let i = 1; i <= 3; i++) pxCells(ctx, [[Math.round((p.x - ux * i * P * 1.5) / P), Math.round((p.y - uy * i * P * 1.5) / P)]], P, 0.8 - i * 0.22);
  const cx = Math.round(p.x / P), cy = Math.round(p.y / P);
  pxCells(ctx, [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1], [cx - 1, cy - 1], [cx + 1, cy + 1], [cx - 1, cy + 1], [cx + 1, cy - 1]], P, 0.66);
  ctx.fillStyle = '#E8FFE8'; pxCells(ctx, [[cx, cy], [cx, cy - 1], [cx - 1, cy], [cx - 1, cy - 1]], P, 1);
  ctx.restore();
}
// 시전 가장자리 색 플래시(SKILL_FX.edge): 화면 네 변 안쪽으로 옅어지는 띠
function drawEdge(ctx, e) {
  const a = edgeAlpha(e); if (a <= 0) return;
  // 12/05 QA2 N3: 3단 계단 띠가 사각 프레임처럼 선명 → 네 변 모두 선형 그라데이션(가장자리 진함 → 안쪽 0, 알파 ×0.7)으로 부드럽게
  const w = SKILL_FX.edge.width, h = w * 0.6, c = e.color; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.7;
  const side = (x0, y0, x1, y1, rx, ry, rw, rh) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh); };
  side(0, 0, w, 0, 0, 0, w, H); side(W, 0, W - w, 0, W - w, 0, w, H); side(0, 0, 0, h, 0, 0, W, h); side(0, H, 0, H - h, 0, H - h, W, h);
  ctx.restore();
}
// 피격·저체력 붉은 비네트(12/05 QA 2): 단색 빨강 띠 3단(디더 없음). 세기 = 피격 직후(hero.hurtT, 0.45초) + 체력 35% 미만이면 느린 맥동.
// 순수: hurtA(hurtT, hpRatio, t) → 바깥 띠 알파(0~0.45). ✏️ 수정 포인트: 0.4(피격)·0.08+0.25(저체력)·0.35(기준)
export const hurtA = (hurtT, r, t = 0) => Math.min(0.45, Math.max(0, (hurtT || 0) / 0.45) * 0.4 + (r < 0.35 ? (0.08 + ((0.35 - r) / 0.35) * 0.25) * (0.75 + 0.25 * Math.sin(t * 5)) : 0));
function drawHurt(ctx, world) {
  const h = world.hero; if (!h || h.dead || !h.maxHp) return;
  const a = hurtA(h.hurtT, h.hp / h.maxHp, world.t); if (a <= 0.01) return;
  ctx.save(); ctx.fillStyle = '#E43B44';
  [[0, 14], [14, 30], [30, 50]].forEach(([i0, i1], i) => { ctx.globalAlpha = a * [1, 0.55, 0.25][i]; const d = i1 - i0;
    ctx.fillRect(i0, i0, d, H - 2 * i0); ctx.fillRect(W - i1, i0, d, H - 2 * i0); ctx.fillRect(i1, i0, W - 2 * i1, d * 0.7); ctx.fillRect(i1, H - i0 - d * 0.7, W - 2 * i1, d * 0.7); });
  ctx.restore();
}

// 소환체 그리기(10A). 알파: 처음 0.2초 나타남·마지막 0.3초 사라짐.
// 분신 = 지금 아바타의 단검 몸+무기 레이어 합성(layers.js heroFrameCanvas, Rine와 같은 캐시)을 SKILL_FX.twinAlpha 반투명으로. 레이어가 아니면 통짜 시트 반투명.
// 정령 = grove_wisp_idle(공격 직후 atkA 동안 grove_wisp_atk), 바닥에서 wispHover 위에 떠서 위아래로 흔들림 + 작은 그림자.
function drawSummon(ctx, state, world, s) {
  const fade = Math.max(0, Math.min(1, s.t / 0.2, (s.life - s.t) / 0.3));
  if (s.twin) {
    const hs = heroSheetOf(state, s.anim.name), meta = animMeta(hs.id); if (!meta) return;
    const f = frameIndex(s.anim.t, meta.fps, meta.frames, meta.loop), a = SKILL_FX.twinAlpha * fade;
    shadow(ctx, s.x, s.y, 16 * SPR);
    const cv = hs.layered && heroFrameCanvas(hs, f, state.weapon, s.face < 0);
    if (cv) { const r = heroCanvasRect(s.x, s.y); ctx.save(); ctx.globalAlpha = a; ctx.drawImage(cv, r.x, r.y, r.w, r.h); ctx.restore(); }
    else drawSprite(ctx, hs.id, f, s.x, s.y + SIZE.hero * (1 - SHEET.footY / SHEET.cell), SIZE.hero, { alpha: a, flip: s.face < 0 });
    return;
  }
  const atk = s.atkA > 0 && animMeta('grove_wisp_atk'), id = atk ? 'grove_wisp_atk' : 'grove_wisp_idle', m = animMeta(id), hov = SKILL_FX.wispHover + Math.sin(world.t * 3 + s.side) * 3 * SPR;
  ctx.save(); ctx.globalAlpha = fade; shadow(ctx, s.x, s.y, 9 * SPR);
  if (m) drawSprite(ctx, id, atk ? frameIndex(animSec(m) - s.atkA, m.fps, m.frames, false) : frameIndex(s.t, m.fps, m.frames, true), s.x, s.y - hov + SKILL_FX.wispSize / 2, SKILL_FX.wispSize, { flip: s.face < 0 });
  else { ctx.fillStyle = '#8CFFB4'; ctx.beginPath(); ctx.arc(s.x, s.y - hov, 8 * SPR, 0, 7); ctx.fill(); }   // 시트 없음: 초록 구슬
  ctx.restore();
}

// 필드 드랍(drops.js): 바닥 그림자 + 등급색 빛 + 아이콘(장비 = items6_<부위> 등급 칸, 강화석 = icon_stone, 재료 = 속성색 마름모). 시트가 없으면 등급색 사각형.
const MAT_COLOR = { fire: '#FF7A3B', water: '#4BB8FF', grass: '#7AE04B' };
// 필드 드랍(18px = 9 논리 px 아이콘). 12/05 시인성: ① 검은 1px 외곽선(그림을 4방향으로 검게 찍은 뒤 원본) ② 등급·종류 색 4점 별 반짝임(드랍마다 위상 다름, 1.2초마다)
//   ③ B 이상 장비는 바닥 도트 광륜(계단 알파) ④ 접지 그림자도 격자 칸. 룬 조각 = 청록 마름모.
function drawDrops(ctx, world) {
  const P = PXFX.cell / 2;                                                 // 외곽선·반짝임 칸 = 1 논리 px(아이콘 18 버퍼 px에 맞춘 2 버퍼 px)
  for (const d of world.drops || []) {
    const p = dropPose(d, world.hero), S = 18 * SPR, y = p.y - p.h - S / 2, col = d.kind === 'equip' ? GRADE_COLOR[d.g] : d.kind === 'stone' ? '#94B0C2' : d.kind === 'rune' ? '#2CE8F5' : MAT_COLOR[d.el];
    ctx.save(); ctx.globalAlpha = p.a;
    if (p.phase !== 'fly') { ctx.fillStyle = '#000'; pxDisc(ctx, p.x, p.y, 7 * SPR, 2.5 * SPR, 0.3, P); }
    if (d.kind === 'equip' && d.g >= 2) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = col; pxDisc(ctx, p.x, y, S * 0.7, S * 0.7, 0.25 + 0.1 * Math.sin(world.t * 6), PXFX.cell); ctx.globalCompositeOperation = 'source-over'; }
    const sg = d.kind === 'equip' ? setGearCell(d.key.split('_')[0], d.g) : null;   // 세트 아이콘 우선(단검·시트 없음 → items6)
    const icon = (o) => (d.kind === 'equip' ? (sg && drawCell(ctx, sg[0], sg[1], p.x + (o.dx || 0), y + (o.dy || 0), S, S, o)) || drawCell(ctx, 'items6_' + d.key.split('_')[0], itemCell(d.g), p.x + (o.dx || 0), y + (o.dy || 0), S, S, o)
      : d.kind === 'stone' ? drawCell(ctx, 'icon_stone', 0, p.x + (o.dx || 0), y + (o.dy || 0), S * 0.8, S * 0.8, o) : false);
    let ok = false;
    if (icon({ filter: 'brightness(0)', dx: -P }) ) { for (const [dx, dy] of [[P, 0], [0, -P], [0, P]]) icon({ filter: 'brightness(0)', dx, dy }); ok = icon({}); }
    if (!ok) {                                                             // 재료·룬 조각(시트 없음) = 격자 마름모: 검은 외곽 1칸 + 색 + 흰 하이라이트 칸. 장비 시트 없음 = 사각
      const cx = Math.round(p.x / P), cy = Math.round(y / P), dia = d.kind === 'mat' || d.kind === 'rune', r = Math.round(3 / P), cells = (rr) => { const o = []; for (let j = -rr; j <= rr; j++) for (let i = -rr; i <= rr; i++) if (dia ? Math.abs(i) + Math.abs(j) <= rr : Math.max(Math.abs(i), Math.abs(j)) <= rr) o.push([cx + i, cy + j]); return o; };
      ctx.fillStyle = COLOR.outline; pxCells(ctx, cells(r + 1), P, 1); ctx.fillStyle = col; pxCells(ctx, cells(r), P, 1); ctx.fillStyle = '#FFFFFF'; pxCells(ctx, [[cx - 1, cy - 1]], P, 1); }
    const ph = ((world.t + (d.x0 * 7.3 + d.y0 * 3.1) % 1.2) % 1.2) / 1.2;   // 반짝임: 주기의 앞 30%만, 크기 1→2→1칸
    if (ph < 0.3) { const k = ph < 0.15 ? 1 : 2, cx = Math.round((p.x + S * 0.35) / P), cy = Math.round((y - S * 0.35) / P), c = [[cx, cy]];
      for (let i = 1; i <= k; i++) c.push([cx + i, cy], [cx - i, cy], [cx, cy + i], [cx, cy - i]);
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#FFFFFF'; pxCells(ctx, [[cx, cy]], P, 1); ctx.fillStyle = col; pxCells(ctx, c.slice(1), P, 0.9); }
    ctx.restore();
  }
}

export function draw(ctx, state, world) {
  ctx.imageSmoothingEnabled = false;
  const stage = state.stage.current, ch = chapterOf(stage);
  const V = world.vault;                                                   // 보물 던전이면 던전 방(바닥·벽·횃불·기둥), 아니면 스테이지 필드
  if (V) drawVaultBg(ctx, V, world.t);
  else {
    fillTile(ctx, 'tile_ch' + (ch + 1), W, H, stageLayout(stage));          // ① 바닥 타일(스테이지 시드·구간 모자이크)
    drawDetails(ctx, stage);                                                 // ② 바닥 디테일(스테이지 시드 고정, 아레나 룬)
  }
  const sk = shakeOffset(world.shake);                                     // 화면 흔들림: 바닥 위 개체만(바닥·HUD는 고정)
  ctx.save(); ctx.translate(sk.x, sk.y);

  // 텔레그래프(보스 내려찍기 예고)
  for (const t of world.telegraphs) {
    if (t.ice) { ctx.save(); ctx.globalAlpha = Math.min(1, t.t / 0.4); ctx.fillStyle = 'rgba(160,230,255,0.35)'; ctx.strokeStyle = '#D8F6FF'; ctx.lineWidth = 2;   // 얼음 장판(서리엄니): 하늘색 타원 + 성에 점, 끝 0.4초 페이드
      ctx.beginPath(); ctx.ellipse(t.x, t.y, t.r, t.r * 0.55, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 7; i++) { const a = i * 2.39, q = t.r * (0.25 + 0.1 * (i % 5)); ctx.fillRect(Math.round(t.x + Math.cos(a) * q), Math.round(t.y + Math.sin(a) * q * 0.55), 2, 2); }
      ctx.restore(); continue; }
    if (t.rune) { const k = 1 - t.t / t.dur; ctx.save(); ctx.fillStyle = 'rgba(44,232,245,0.22)'; ctx.strokeStyle = '#2CE8F5'; ctx.lineWidth = 2;   // 룬 각인(룬갈기): 청록 원 + 안쪽에서 차오르는 원 + 십자 룬
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(t.x, t.y, t.r * k, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(t.x - t.r * 0.5, t.y); ctx.lineTo(t.x + t.r * 0.5, t.y); ctx.moveTo(t.x, t.y - t.r * 0.5); ctx.lineTo(t.x, t.y + t.r * 0.5); ctx.stroke(); ctx.restore(); continue; }
    ctx.fillStyle = 'rgba(228,59,68,0.25)'; ctx.strokeStyle = '#E43B44'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 7); ctx.fill(); ctx.stroke();
  }
  for (const f of world.fx) {                                              // 링·선(12/05 도트화): 격자 칸 링·선 + 계단식 알파. neon이면 가산 + 두께 2칸 + 안쪽 흰 1칸(블러 없음), grow면 반지름이 퍼진다
    const k = f.t / f.life, neon = f.neon && SKILL_FX.neon, a = 1 - k;
    ctx.save(); ctx.fillStyle = f.color; if (neon) ctx.globalCompositeOperation = 'lighter';
    if (f.type === 'ring') { const r = f.grow ? f.r + (f.grow - f.r) * Math.sqrt(k) : f.r, ry = f.grow ? r * 0.5 : r; pxRing(ctx, f.x, f.y, r, ry, a, neon ? 2 : 1); if (neon) { ctx.fillStyle = '#FFFFFF'; pxRing(ctx, f.x, f.y, r - PXFX.cell, ry - PXFX.cell, a * 0.6, 1); } }
    else { pxLine(ctx, f.x1, f.y1, f.x2, f.y2, a, neon ? 2 : 1); if (neon) { ctx.fillStyle = '#FFFFFF'; pxLine(ctx, f.x1, f.y1, f.x2, f.y2, a * 0.6, 1); } }
    ctx.restore();
  }

  // y 정렬: 영웅 + 몬스터 + 보스
  const footY = (e) => e.k === 'r' ? e.o.y : e.o.y + (e.k === 'h' ? SIZE.hero * (1 - SHEET.footY / SHEET.cell) : 0);   // 정렬 기준 = 실제 발 위치(Rine 시트는 o.y보다 6px 아래)
  for (const z of world.zones) if (!animMeta('fx_skill_' + z.id)) {        // 장판 시트가 없을 때만: 바닥 타원 폴백
    ctx.save(); ctx.globalAlpha = 0.5 * Math.min(1, (z.life - z.t) / SKILL_FX.zoneFade); ctx.strokeStyle = SKILL_FX.glow[z.id]?.color || '#8DE07A'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.5, 0, 0, 7); ctx.stroke(); ctx.restore();
  }
  const list = [...(V ? vaultProps(V) : stageProps(stage).map((o) => ({ o, k: 'r' }))), ...world.monsters.map((m) => ({ o: m, k: 'm' })), { o: world.hero, k: 'h' }, ...world.summons.map((s) => ({ o: s, k: 's' }))];
  if (world.boss) list.push({ o: world.boss, k: 'b' });
  if (state.petEquipped) list.push({ o: world.pet, k: 'p' });            // 장착 펫(Rine 옆)
  const hf = world.hero.y + SIZE.hero * (1 - SHEET.footY / SHEET.cell), key = (e) => (e.k === 'b' ? Math.min(footY(e), hf - 1) : footY(e));   // 12/05 QA(단검 #4): 보스는 늘 Rine 뒤(보스 발이 더 아래여도 Rine가 가려지지 않게)
  list.sort((a, b) => key(a) - key(b));
  let heroGhost = null;                                                    // 몬스터·보스가 Rine 위에 겹치면 마지막에 반투명으로 한 번 더(실루엣 보이기)
  const tags = [];
  for (const { o, k } of list) {
    if (k === 'v') drawVaultProp(ctx, o);                                   // 던전 기둥·상자
    else if (k === 'r') drawProp(ctx, 'props_ch' + (ch + 1), o);                  // ③ 소품(큰/작은), 발 y로 몬스터·Rine와 정렬
    else if (k === 's') drawSummon(ctx, state, world, o);                   // 10A 소환체(정령)·분신
    else if (k === 'h') {
      if (o.dead) ctx.globalAlpha = 0.35;
      shadow(ctx, o.x, o.y, 20 * SPR);
      drawAura(ctx, state, world, 'back');                           // 지속 오라 뒤 패스(발밑 룬 링·세트 링·뒤쪽 불꽃): 오프스크린 합성 캐시 drawImage 2번
      drawBuffRings(ctx, world);
      const hs = heroSheetOf(state, o.anim.name), meta = animMeta(hs.id), sid = meta?.id, filter = o.flash > 0 ? FLASH : undefined;
      const f = meta ? frameIndex(o.anim.t, meta.fps, meta.frames, meta.loop) : 0;
      const layer = hs.layered && meta && ((flip) => heroFrameCanvas(hs, f, state.weapon, flip));   // 몸 + 무기 레이어 합성(캐시)
      if (layer && layer(o.face < 0)) {                                     // 레이어: 합성 결과 통째 반전, 발 기준선 = o.y + 6
        const tr = world.trail, put = (cv, x, y, opt) => { const r = heroCanvasRect(x, y); ctx.save(); if (opt.alpha != null) ctx.globalAlpha = opt.alpha; if (opt.filter) ctx.filter = opt.filter; ctx.drawImage(cv, r.x, r.y, r.w, r.h); ctx.restore(); };
        if (tr) for (const g of trailGhosts(tr.x0, tr.y0, tr.x1, tr.y1)) put(layer(tr.face < 0), g.x, g.y, { alpha: stepA(g.a * (1 - tr.t / tr.life) * (o.dead ? 0.35 : 1)), filter: 'sepia(1) hue-rotate(220deg) saturate(3) brightness(1.3)' });
        put(layer(o.face < 0), o.x, o.y, { filter });
        if (!o.dead) heroGhost = () => put(layer(o.face < 0), o.x, o.y, { alpha: 0.5 });
      } else if (meta) {                                                         // 시트: 발 기준선(셀 y=116)을 o.y에 맞추고, 왼쪽은 반전
        const tr = world.trail;                                          // 이동기 잔상: 이전 위치 반투명 복제(보라 틴트), 수명 동안 옅어짐
        if (tr) for (const g of trailGhosts(tr.x0, tr.y0, tr.x1, tr.y1)) drawSprite(ctx, sid, f, g.x, g.y + SIZE.hero * (1 - SHEET.footY / SHEET.cell), SIZE.hero, { alpha: stepA(g.a * (1 - tr.t / tr.life) * (o.dead ? 0.35 : 1)), flip: tr.face < 0, filter: 'sepia(1) hue-rotate(220deg) saturate(3) brightness(1.3)' });
        drawSprite(ctx, sid, f, o.x, o.y + SIZE.hero * (1 - SHEET.footY / SHEET.cell), SIZE.hero, { filter, flip: o.face < 0 });
        if (!o.dead) heroGhost = () => drawSprite(ctx, sid, f, o.x, o.y + SIZE.hero * (1 - SHEET.footY / SHEET.cell), SIZE.hero, { alpha: 0.5, flip: o.face < 0 });
      } else {                                                              // 폴백: 정지 이미지 + 대기 흔들기, 공격 시 4px 내밀기
        warnOnce('rina_' + o.anim.name, '시트가 manifest에 없음 → 정지 이미지');
        const bob = Math.sin(world.t * 4) * SPR, lunge = o.lunge > 0 ? 4 * SPR : 0;
        drawSprite(ctx, 'rina_idle', 0, o.x + o.dx * lunge, o.y + o.dy * lunge + bob, SIZE.hero, { filter });
      }
      ctx.globalAlpha = 1;
      if (!o.dead) drawWeaponFx(ctx, state, world, layer ? () => heroFrameCanvas(hs, f, state.weapon, o.face < 0, true) : null, heroCanvasRect(o.x, o.y));   // 무기 강화 이펙트: 합성 캐시 위에 따로(무기만 캔버스 + 발광·입자·잔상)
      bar(ctx, o.x, o.y + 6 * SPR, 36 * SPR, o.hp / (o.maxHp || 1), '#38B764');
    } else if (k === 'p') {                                                 // 펫: 걷기·대기·응원 시트(actors.js), 없으면 pet_<이름> 2프레임
      const P = actorPose('pet', 'pet_' + state.petEquipped, o, world.t, animMeta);
      if (P.fellBack) warnOnce(P.want, '펫 상태 시트 없음 → 기존 2프레임');
      shadow(ctx, o.x, o.y, SIZE_PET * 0.4);
      drawSprite(ctx, P.id, P.frame, o.x, o.y + P.y, SIZE_PET, { flip: P.flip });
    } else {                                                                // 몬스터·보스: 걷기·공격 시트 + 점프·호버·돌진(actors.js). 보스 시트 셀(192)은 기존 그림과 같아 같은 높이·발 기준선
      const h = k === 'b' ? (o.size || SIZE.boss) : monSize(o), kb = knockOffset(o.kb);   // 피격 넉백(그리기 오프셋). 엘리트는 ×ELITE.scale
      const P = actorPose(k === 'b' ? 'boss' : 'mon', o.id, o, world.t, animMeta);
      if (P.fellBack) warnOnce(P.want, '상태 시트 없음 → 기존 2프레임');
      const x = o.x + kb.x + P.lx, y = o.y + kb.y + P.ly;
      shadow(ctx, o.x + kb.x * 0.5 + P.lx, o.y + P.ly, h * 0.4 * P.shadow);   // 접지 그림자: 점프·호버(P.y)와 무관하게 바닥
      drawSprite(ctx, P.id, P.frame, x, y + P.y, h, { flip: P.flip, filter: o.flash > 0 ? FLASH : (o.rage ? RAGE : (o.elite ? ELITE.filter : undefined)) });
      if (k === 'm') { bar(ctx, o.x + kb.x, o.y + 6 * SPR + kb.y, (o.elite ? 38 : 30) * SPR, o.hp / o.maxHp, o.elite ? ELITE.star : COLOR.danger); tags.push([o, x + sk.x, y + P.y - h - 2 + sk.y]); }   // 이름표는 비네트 위에 그린다(가장자리에서도 또렷하게)
    }
  }

  ctx.restore();
  if (!V) { drawVignette(ctx, stage);                                       // ④ 가장자리 비네트 + 스테이지 색조(아레나는 더 진하게)
    drawAmbient(ctx, world.amb); }                                         // ⑤ 분위기 입자

  // 투사체
  for (const p of world.projectiles) {
    if (p.team === 'hero') {
      if (p.look === 'fx') {                                                // 길잡이 화살·회전 낫: 시트 루프를 투사체 위치에 진행 방향(낫은 회전)으로, 글로우 색 그림자
        const m0 = animMeta(p.fx);
        if (m0?.px) {                                                       // pixelfx 시트: 원래 크기, 색 행 + 빛 행(가산), 그림자 글로우 없음
          const fr = frameIndex(p.t || 0, m0.fps, m0.frames, true), w = m0.frameW * m0.px, hh = m0.frameH * m0.px, o = { ang: p.ang || 0, pivot: m0.pivot.map((v) => v * m0.px) };
          drawCell(ctx, p.fx, fr, p.x, p.y, w, hh, o); if (m0.light) drawCell(ctx, p.fx, fr, p.x, p.y, w, hh, { ...o, row: 1, blend: 'lighter' }); continue;
        }
        const m = m0, k = (FX_SCALE[p.fx] || 1) / 2 * SPR, g = SKILL_FX.neon && SKILL_FX.glow[p.kind === 'boom' ? 'boomerang_scythe' : 'homing_arrow'];
        if (m && drawCell(ctx, p.fx, frameIndex(p.t || 0, m.fps, m.frames, true), p.x, p.y, m.frameW * k, m.frameH * k, { ang: p.ang || 0, blend: m.blend, glow: g ? { color: g.color, size: g.blur } : null })) continue;
        ctx.strokeStyle = '#D8E6F0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 8 * SPR, p.ang || 0, (p.ang || 0) + 4); ctx.stroke(); continue;   // 시트 없음: 호
      }
      if (p.look === 'wisp') { drawWispShot(ctx, p); continue; }            // 정령 사격(12/05 도트화): 격자 구슬 + 꼬리 칸
      if (state.weapon !== 'bow' && !p.turn) continue;                     // 단검 모드: 평타 화살 그림 없음
      if (!drawFx(ctx, 'fx_arrow', p.x, p.y, 16 * SPR, p.ang || 0)) {
        ctx.strokeStyle = '#C98A4B'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - Math.cos(p.ang || 0) * 10 * SPR, p.y - Math.sin(p.ang || 0) * 10 * SPR); ctx.stroke();
      }
    } else { ctx.fillStyle = '#B6FF3B'; ctx.strokeStyle = COLOR.outline; ctx.beginPath(); ctx.arc(p.x, p.y, 6 * SPR, 0, 7); ctx.fill(); ctx.stroke(); }
  }
  drawDrops(ctx, world);

  drawParticles(ctx, world.particles);
  drawSheets(ctx, world.sheets);
  drawDots(ctx, world);                                                    // 도트 입자(강화 불티·레벨업·세트·시전 단계)
  if (heroGhost) { ctx.save(); ctx.translate(sk.x, sk.y); heroGhost(); ctx.restore(); }   // 12/05 QA 5·6: 몬스터·이펙트가 Rine를 덮어도 반투명 실루엣이 보이게(불투명 픽셀은 같은 색이라 평소엔 변화 없음)
  drawEdge(ctx, world.edge);                                               // 시전 가장자리 플래시
  drawHurt(ctx, world);                                                    // 피격·저체력 붉은 비네트

  // 피해 숫자·팝업: 0.8초 동안 위로 떠오르며 사라짐
  ctx.font = `bold ${DMG_TEXT.size}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = COLOR.outline;   // 크기는 data.js DMG_TEXT(줌 아웃 하한)
  const hx = world.hero.x, hy = world.hero.y, hideDmg = state.showDmg === false;
  for (const t of world.texts) {
    if (hideDmg && /^\d+$/.test(t.txt)) continue;                         // 설정: 피해 숫자 끔(획득·빗나감 글자는 유지)
    ctx.globalAlpha = (1 - t.t / t.life) * (/^\d+$/.test(t.txt) ? 0.85 : 1);   // 12/05 QA2 N5: 숫자는 살짝 투명(보스·이름표가 비치게)
    let x = Math.min(TEXT_SAFE.x1, Math.max(TEXT_SAFE.x0, t.x)), y = Math.min(TEXT_SAFE.y1, Math.max(TEXT_SAFE.y0, t.y - t.t * DMG_TEXT.rise));   // HUD(상단 바·보스 게이지·아이콘 열) 밖으로 고정
    if (Math.abs(x - hx) < 20 && y > hy - 30 && y < hy + 12) y = Math.max(TEXT_SAFE.y0, hy - 30);   // 12/05 QA 6: Rine 몸 위에 겹치는 글자는 머리 위로
    ctx.strokeText(t.txt, x, y); ctx.fillStyle = t.color; ctx.fillText(t.txt, x, y);
  }
  ctx.globalAlpha = 1;
  for (const [o, x, y] of tags) nameTag(ctx, o, x, y, world.t);           // 몬스터 이름표(등장 직후·엘리트): 피해 숫자보다 위에 그려 가려지지 않게(12/05 QA2)
}
