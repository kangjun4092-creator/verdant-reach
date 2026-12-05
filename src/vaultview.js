// vaultview.js — 보물 던전 배경·기둥·상자 그리기(render.js가 world.vault일 때 부른다). 바닥·벽은 방 배치(시드)마다 오프스크린에 1번 그려 두고, 횃불만 매 프레임(6fps 4프레임 루프).
// 에셋(design/export/pixel, CONTENT-DUNGEON.md): tile_vault(16x16 x8: 0~3 입구·4~7 깊은 곳), vault_wall(16x16 x4), vault_pillar(16x32 x2, 발 y=30), vault_torch(16x24 x4), vault_chest(24x24 x2, 발 y=21). 1 시트 px = 1 논리 px.
// 한계: 에셋이 없으면(manifest 누락) 어두운 단색 + 사각 벽으로 폴백한다.
import { W, H } from './data.js';
import { seeded } from './mapgen.js';
import { drawRegion, animMeta } from './assets.js';

const T = 16;
let cache = null;                                                        // { key, canvas }
const dark = '#0B0D17';

function paintBg(g, L) {
  const rng = seeded(L.seed * 131 + L.floor * 7 + 3), { fr } = L, tile = !!animMeta('tile_vault'), wall = !!animMeta('vault_wall'), base = L.depth * 4;
  g.fillStyle = dark; g.fillRect(0, 0, W, H);
  const cell = (id, f, w, x, y, fb) => { if (!drawRegion(g, id, f * w, 0, w, T, x, y, w, T)) { g.fillStyle = fb; g.fillRect(x, y, w, T); } };
  for (let y = fr.y0; y < fr.y1; y += T) for (let x = fr.x0; x < fr.x1; x += T) cell('tile_vault', rng() < 0.55 ? base : base + 1 + Math.floor(rng() * 3), T, x, y, tile ? '#202538' : '#252A3E');   // 바닥 모자이크
  const wv = () => { const r = rng(); return r < 0.7 ? 0 : r < 0.8 ? 1 : r < 0.88 ? 2 : 3; };                                                                // 벽 변형: 기본 70%·금 간 10%·룬 판 8%·환기 틈 12%
  const wc = (x, y) => cell('vault_wall', wall ? wv() : 0, T, x, y, '#2B3150');
  for (let y = 32; y < fr.y0; y += T) for (let x = fr.x0 - T; x < fr.x1 + T; x += T) wc(x, y);                                                              // 뒷벽(상단 바 아래부터 바닥 위까지)
  for (let y = fr.y0; y < fr.y1 + T; y += T) { wc(fr.x0 - T, y); wc(fr.x1, y); }                                                                            // 좌우 벽
  for (let x = fr.x0 - T; x < fr.x1 + T; x += T) wc(x, fr.y1);                                                                                              // 아랫벽
  const v = g.createRadialGradient(W / 2, (fr.y0 + fr.y1) / 2, 120, W / 2, (fr.y0 + fr.y1) / 2, 520); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);                                                                                                                  // 가장자리 어둡게
}
export function drawVaultBg(ctx, V, t) {
  const L = V.layout, key = L.seed + ':' + L.floor;
  if (!cache || cache.key !== key) { const c = document.createElement('canvas'); c.width = W; c.height = H; paintBg(c.getContext('2d'), L); cache = { key, canvas: c }; }
  ctx.drawImage(cache.canvas, 0, 0);
  const f = Math.floor(t * 6) % 4;
  for (const tc of L.torches) drawRegion(ctx, 'vault_torch', f * 16, 0, 16, 24, tc.x, tc.y, 16, 24);                                                          // 벽 횃불(불꽃 애니)
}
// y 정렬 목록용 개체: 기둥(발 y 기준) + 상자(보스가 쓰러진 자리, 0.6초 뒤 열림)
export function vaultProps(V) {
  const out = V.layout.pillars.map((p) => ({ k: 'v', o: { x: p.x, y: p.y, pillar: p } }));
  if (V.chest) out.push({ k: 'v', o: { x: V.chest.x, y: V.chest.y, chest: V.chest } });
  return out;
}
export function drawVaultProp(ctx, o) {
  if (o.pillar) {
    ctx.fillStyle = 'rgba(11,13,23,0.45)'; ctx.beginPath(); ctx.ellipse(o.x, o.y - 2, 11, 4, 0, 0, 7); ctx.fill();
    if (!drawRegion(ctx, 'vault_pillar', o.pillar.v * 16, 0, 16, 32, o.x - 8, o.y - 30, 16, 32)) { ctx.fillStyle = '#4B5270'; ctx.fillRect(o.x - 8, o.y - 30, 16, 30); }
  } else {
    const open = o.chest.t > 0.6 ? 1 : 0, k = Math.min(1, o.chest.t / 0.25);                                                                                 // 0.25초 동안 나타남
    ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = 'rgba(11,13,23,0.45)'; ctx.beginPath(); ctx.ellipse(o.x, o.y, 12, 4, 0, 0, 7); ctx.fill();
    if (!drawRegion(ctx, 'vault_chest', open * 24, 0, 24, 24, Math.round(o.x - 12), Math.round(o.y - 21), 24, 24)) { ctx.fillStyle = '#C98A4B'; ctx.fillRect(o.x - 10, o.y - 14, 20, 14); }
    ctx.restore();
  }
}
