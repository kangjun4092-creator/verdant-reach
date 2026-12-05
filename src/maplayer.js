// maplayer.js — 필드 배경 레이어 그리기: ② 빈터 바닥 얼룩(스테이지 모양) + 바닥 디테일(+대보스 아레나 룬 데칼, 오프스크린 캐시) ③ 소품 슬롯(y 정렬 목록용) ④ 가장자리 비네트 + 스테이지 색조(캐시) ⑤ 분위기 입자. ① 바닥 타일은 assets.fillTile. 좌표·규칙은 mapgen.js(순수).
// ✏️ 수정 포인트: 수치·색은 data.js MAP(stageTint·arena·clearing 포함).
// 한계: 디테일·비네트는 스테이지마다 오프스크린 캔버스에 1번만 그려 두고 매 프레임 drawImage(스테이지가 바뀌면 이전 스테이지 캔버스는 버린다). 소품 접지 그림자는 코드로 그린 반투명 타원. 소품 시트(props_ch<n>)가 없으면 소품 없이 경고 1회.
import { W, H, MAP, HUD_RECTS, HERO_ZONE } from './data.js';
import { detailSpots, propsForStage, stageLayout } from './mapgen.js';
import { animMeta, drawRegion, warnOnce } from './assets.js';

let cacheStage = -1;
const cache = new Map();
const layer = (stage, key, make) => {
  if (stage !== cacheStage) { cache.clear(); cacheStage = stage; }   // 이전 스테이지 캐시 폐기
  let c = cache.get(key); if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; make(c.getContext('2d')); cache.set(key, c); } return c;
};

// 아레나 룬 데칼(코드): Rine 활동 반경 중앙 바닥에 납작한 이중 원 + 눈금 + 안쪽 별 모양. 아주 옅게.
function drawRune(g, L) {
  const R = MAP.arena.rune, cx = (HERO_ZONE.x0 + HERO_ZONE.x1) / 2, cy = (HERO_ZONE.y0 + HERO_ZONE.y1) / 2 + 20, ry = R.ry;
  g.save(); g.globalAlpha = R.alpha; g.strokeStyle = `rgb(${R.color})`; g.lineWidth = 2;
  for (const r of [R.r, R.r * 0.78, R.r * 0.4]) { g.beginPath(); g.ellipse(cx, cy, r, r * ry, 0, 0, 7); g.stroke(); }
  for (let i = 0; i < R.ticks; i++) { const a = (i / R.ticks) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(cx + c * R.r * 0.8, cy + s * R.r * 0.8 * ry); g.lineTo(cx + c * R.r * 0.97, cy + s * R.r * 0.97 * ry); g.stroke(); }
  g.beginPath(); for (let i = 0; i <= 5; i++) { const a = (i * 2 / 5) * Math.PI * 2 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * R.r * 0.74, cy + Math.sin(a) * R.r * 0.74 * ry); } g.stroke();
  g.restore();
}

// 빈터 바닥 얼룩(코드): 빈터 사각형에 내접하는 타원 — 안쪽은 옅게 밝히고 가장자리는 어두운 테. 스테이지마다 빈터 모양(넓게·길게·좌/우 치우침)이 바닥에서 보인다.
function drawClearing(g, L) {
  const C = MAP.clearing, [x0, x1, y0, y1] = L.clearing, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
  g.save(); g.translate(cx, cy); g.scale(rx, ry);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1), lit = L.depth ? C.glow * 0.6 : C.glow;
  gr.addColorStop(0, `rgba(255,250,220,${lit})`); gr.addColorStop(0.72, `rgba(255,250,220,${lit * 0.7})`); gr.addColorStop(0.9, `rgba(15,20,12,${C.ring})`); gr.addColorStop(1, 'rgba(15,20,12,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
}

export function drawDetails(ctx, stage) {
  const L = stageLayout(stage);
  ctx.drawImage(layer(L.stage, 'd', (g) => {
    drawClearing(g, L);
    for (const s of detailSpots(L.ch, L.seed + 77, L)) { g.globalAlpha = s.alpha; g.fillStyle = s.color; if (s.shape === 'blot') { g.beginPath(); g.ellipse(s.x, s.y, s.w / 2, s.h / 2, 0, 0, 7); g.fill(); } else g.fillRect(s.x, s.y, s.w, s.h); }
    g.globalAlpha = 1; if (L.arena) drawRune(g, L);
  }), 0, 0);
}

export function drawVignette(ctx, stage) {
  const L = stageLayout(stage), A = MAP.arena, t = MAP.tint[L.ch % MAP.tint.length], mul = L.arena ? A.vigMul : L.vig, alpha = L.arena ? A.vignette : Math.min(0.92, MAP.vignette.alpha * L.vig);   // 블록(입구/깊은 곳)별 비네트 진하기·두께
  ctx.drawImage(layer(L.stage, 'v', (g) => {
    const y0 = HUD_RECTS.top[3];                                         // 상단 바 아래 끝
    if (L.tint.alpha > 0) { g.fillStyle = L.tint.mode === 'light' ? `rgba(255,255,240,${L.tint.alpha})` : `rgba(${t},${L.tint.alpha})`; g.fillRect(0, y0, W, H - y0); }   // 블록 색조(입구 = 흰빛, 깊은 곳 = 챕터 색 어둠)
    const v = { top: MAP.vignette.top * mul, side: MAP.vignette.side * mul };
    const tv = t.split(',').map((n) => Math.round(n * 0.3)).join(',');   // 12/05 QA2 N3: 챕터 색(분홍·연두) 띠가 액자처럼 보여 비네트는 거의 검정(색조 30%)
    const band = (x0, y0_, x1, y1, w0, h0, w1, h1) => { const gr = g.createLinearGradient(x0, y0_, x1, y1); gr.addColorStop(0, `rgba(${tv},${alpha})`); gr.addColorStop(1, `rgba(${tv},0)`); g.fillStyle = gr; g.fillRect(w0, h0, w1, h1); };
    band(0, y0, 0, y0 + v.top, 0, y0, W, v.top);                         // 상단(상단 바 아래부터)
    band(0, 0, v.side, 0, 0, y0, v.side, H - y0);                        // 왼쪽
    band(W, 0, W - v.side, 0, W - v.side, y0, v.side, H - y0);           // 오른쪽
    if (L.arena) band(0, H, 0, H - v.top, 0, H - v.top, W, v.top);       // 아레나: 아래쪽도 어둡게
  }), 0, 0);
}

// 이 스테이지의 소품 목록(발 y 오름차순, 시트가 없으면 [] + 경고 1회). render.js가 몬스터·Rine와 같은 목록에 섞어 정렬한다.
export function stageProps(stage) {
  const ch = stageLayout(stage).ch, m = animMeta('props_ch' + (ch + 1));
  if (!m || !m.cells) { warnOnce('props_ch' + (ch + 1), '소품 시트 없음 → 소품 없이 표시'); return []; }
  return propsForStage(stage, m.cells);
}
export function drawProp(ctx, id, p) {
  ctx.fillStyle = 'rgba(26,28,44,0.35)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.w * 0.38, p.w * 0.38 * 0.35, 0, 0, 7); ctx.fill();   // 접지 그림자(코드)
  drawRegion(ctx, id, p.cell.x, p.cell.y, p.cell.w, p.cell.h, p.x - p.w / 2, p.y - p.h, p.w, p.h);
}

// ⑤ 분위기 입자. 일반/가산 블렌드, 입자당 작은 도형(최대 MAP.maxAmbient개).
export function drawAmbient(ctx, amb) {
  ctx.save();
  for (const p of amb.list) {
    const a = p.t + p.ph, k = p.kind, tw = 0.5 + 0.5 * Math.sin(a * 3);
    ctx.globalCompositeOperation = p.blend; ctx.fillStyle = `rgb(${p.color})`;
    if (k === 'ember') { ctx.globalAlpha = 0.5 + 0.4 * tw; ctx.fillRect(p.x, p.y, 2, 2); }
    else if (k === 'firefly' || k === 'spore') { ctx.globalAlpha = 0.25 + 0.65 * tw; ctx.beginPath(); ctx.arc(p.x, p.y, k === 'firefly' ? 2 : 1.5, 0, 7); ctx.fill(); }
    else if (k === 'leaf') { ctx.globalAlpha = 0.85; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(a * 1.5) * 1.2); ctx.fillRect(-2.5, -1.5, 5, 3); ctx.restore(); }
    else if (k === 'drop') { ctx.globalAlpha = 0.6; ctx.fillRect(p.x, p.y, 1.5, 4); }
    else if (k === 'butterfly') { const f = Math.abs(Math.sin(a * 10)); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.ellipse(p.x - 2, p.y, 2.5 * f + 0.5, 3, 0, 0, 7); ctx.ellipse(p.x + 2, p.y, 2.5 * f + 0.5, 3, 0, 0, 7); ctx.fill(); }
    else { ctx.globalAlpha = 0.7; ctx.fillRect(p.x, p.y, 2, 2); }          // seed
  }
  ctx.restore();
}
