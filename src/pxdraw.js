// pxdraw.js — 도트 격자 그리기(12/05 백로그 6: 남은 벡터 이펙트 도트화). 블러·shadowBlur·부드러운 그라데이션 대신
//   정수 격자(PXFX.cell 논리 px) 위 사각 칸만 찍는다. 반투명은 계단식 알파(stepA: PXFX.steps 단계) + 낮은 알파는 체커 디더(칸 절반만, 알파 ×2).
// 쓰는 곳: render.js(스킬 네온 링·선·정령 탄·가장자리 번쩍임), summonfx.js(소환 광선·네온 링·빛 모임·폭발 폴백), effects.js(입자 도트 스프라이트).
// ✏️ 수정 포인트: data.js PXFX(칸 크기·알파 단계·디더 기준).
import { PXFX } from './data.js';

// 계단식 알파(순수): 0~1 → 1/n 단위로 올림(0은 0)
export const stepA = (a, n = PXFX.steps) => (a <= 0 ? 0 : Math.ceil(Math.min(1, a) * n - 1e-9) / n);
// 알파 → { a(그릴 알파), dith(체커 디더 여부) } (순수). 디더 기준 미만이면 칸 절반만 찍고 알파 ×2(평균 밝기 유지)
export const pxAlpha = (a) => (a < PXFX.dither ? { a: stepA(a * 2), dith: true } : { a: stepA(a), dith: false });
const key = (ix, iy) => ix * 100003 + iy;

// 격자 칸 목록 찍기: cells = [[ix, iy], ...](중복 허용, 한 번만 찍음). fillStyle은 호출자가 정한다.
export function pxCells(ctx, cells, P, alpha = 1) {
  const { a, dith } = pxAlpha(alpha); if (a <= 0) return;
  const seen = new Set(), ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  for (const [ix, iy] of cells) { const k = key(ix, iy); if (seen.has(k) || (dith && (ix + iy) & 1)) continue; seen.add(k); ctx.fillRect(ix * P, iy * P, P, P); }
  ctx.globalAlpha = ga;
}
// 타원 테두리 칸(순수): 중심·반지름(논리 px), 두께 thick칸(안쪽으로)
export function ringCells(cx, cy, rx, ry, P, thick = 1) {
  const out = [];
  for (let t = 0; t < thick; t++) {
    const ax = Math.max(0, rx - t * P), ay = Math.max(0, ry - t * P), n = Math.max(8, Math.ceil((2 * Math.PI * Math.max(ax, ay)) / P * 1.5));
    for (let i = 0; i < n; i++) { const q = (i / n) * Math.PI * 2; out.push([Math.round((cx + Math.cos(q) * ax) / P), Math.round((cy + Math.sin(q) * ay) / P)]); }
  }
  return out;
}
// 선 칸(순수, 격자 DDA): 두께 thick칸(선에 수직 방향으로 늘림)
export function lineCells(x1, y1, x2, y2, P, thick = 1) {
  const a = [Math.round(x1 / P), Math.round(y1 / P)], b = [Math.round(x2 / P), Math.round(y2 / P)], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1), out = [];
  const steep = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
  for (let i = 0; i <= n; i++) { const x = Math.round(a[0] + ((b[0] - a[0]) * i) / n), y = Math.round(a[1] + ((b[1] - a[1]) * i) / n);
    for (let t = 0; t < thick; t++) { const o = t - Math.floor((thick - 1) / 2); out.push(steep ? [x + o, y] : [x, y + o]); } }
  return out;
}
// 채운 원·타원 칸(순수)
export function discCells(cx, cy, rx, ry = rx, P) {
  const out = [], x0 = Math.floor((cx - rx) / P), x1 = Math.ceil((cx + rx) / P), y0 = Math.floor((cy - ry) / P), y1 = Math.ceil((cy + ry) / P);
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) { const dx = (ix * P + P / 2 - cx) / (rx || 1), dy = (iy * P + P / 2 - cy) / (ry || 1); if (dx * dx + dy * dy <= 1) out.push([ix, iy]); }
  return out;
}

export const pxRing = (ctx, cx, cy, rx, ry, alpha = 1, thick = 1, P = PXFX.cell) => pxCells(ctx, ringCells(cx, cy, rx, ry, P, thick), P, alpha);
export const pxLine = (ctx, x1, y1, x2, y2, alpha = 1, thick = 1, P = PXFX.cell) => pxCells(ctx, lineCells(x1, y1, x2, y2, P, thick), P, alpha);
export const pxDisc = (ctx, cx, cy, rx, ry = rx, alpha = 1, P = PXFX.cell) => pxCells(ctx, discCells(cx, cy, rx, ry, P), P, alpha);
// 방사형 그라데이션 대용: 바깥 → 안쪽으로 겹친 원 n단(알파 계단). 중심이 가장 밝다(가산 합성이면 겹쳐 더 밝아진다).
export function pxGlow(ctx, cx, cy, r, alpha = 1, n = 3, ry = r, P = PXFX.cell) {
  for (let i = 0; i < n; i++) { const k = 1 - i / n; pxDisc(ctx, cx, cy, r * k, ry * k, alpha / n, P); }
}
// 정사각 도트 하나(격자 맞춤). size = 논리 px(칸 배수로 반올림, 최소 1칸)
export function pxDot(ctx, x, y, size, P = PXFX.cell) {
  const n = Math.max(1, Math.round(size / P)), s = n * P;
  ctx.fillRect(Math.round((x - s / 2) / P) * P, Math.round((y - s / 2) / P) * P, s, s);
}
