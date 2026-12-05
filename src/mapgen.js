// mapgen.js — 맵 레이어의 순수 계산: 시드 고정 난수, 소품 배치 규칙, 바닥 디테일 좌표, 분위기 입자 진행. 그림은 maplayer.js.
// ✏️ 수정 포인트: 개수·여백·범위는 전부 data.js MAP. 여기엔 규칙만 있다.
// 한계: 배치는 "발 자리 타원(사각형 근사)"만 금지 영역과 비교한다. 소품 그림이 Rine·몬스터 위로 겹쳐 보일 수는 있다(y 정렬로 앞/뒤만 맞춤). 상단 바 HUD 밑으로 그림이 들어가는 것은 허용(가려질 뿐). 보스 게이지는 상단 띠 소품에만 무시(보스전에만 뜨고 소품보다 앞이라).
// 가정: 몬스터 동선 = 스폰 기준점(SPAWN.dirs 사각형마다 양 끝·가운데 3점 + 보스 등장점) → Rine 활동 반경 중앙 선분 ± MAP.routeW.
// 스테이지별 맵(SPEC 13장 2항 + CONTEXT 재개 3번): stageLayout(스테이지) = 시드(챕터+스테이지, MAP.stageCycle 주기 반복)·빈터 사각형(모양 4종·좌우 치우침)·소품 구도(큰 소품 위/좌 비율, 작은 소품 무리)·밀도·색조·대보스 아레나 여부.
//   챕터 안 블록(1~10 입구 / 11~20 깊은 곳, depth 0/1)마다 색조·비네트·소품 밀도·큰 소품 수·소품 종류 비율(bias 반전)이 MAP.blockTint·MAP.blockProps로 확 바뀐다.
//   빈터는 HERO_ZONE+여백보다 넓어지기만 해서 기존 금지 규칙(영웅·스폰·동선·HUD)은 그대로 지켜진다.
// 한계: 빈터는 사각형(발 자리만 비교). 소품 배치 캐시는 현재 스테이지 1개만 둔다(스테이지가 바뀌면 이전 것은 버림).
import { W, MAP, HERO_ZONE, SPAWN, HUD_RECTS, CHAPTERS } from './data.js';

// 시드 고정 난수(mulberry32): 같은 시드면 항상 같은 수열
export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const seedOf = (ch, salt = 0) => MAP.seed * 31 + ch * 1009 + salt;

const overlap = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];   // [x0,x1,y0,y1] 사각형 겹침
const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return Math.hypot(px - ax - k * dx, py - ay - k * dy); };

const heroCenter = () => ({ x: (HERO_ZONE.x0 + HERO_ZONE.x1) / 2, y: (HERO_ZONE.y0 + HERO_ZONE.y1) / 2 });
// 스폰 사각형 전부(SPAWN.dirs, F2 상·하·좌·우·모서리)
const spawnRects = () => Object.values(SPAWN.dirs).flat();
// 동선 기준점 = 각 스폰 사각형의 가운데 + 위쪽 가장자리 양 끝(가장 긴 선) + 보스 등장점.
// 한계: 다른 긴 사각형(좌·우) 끝에서 오는 동선은 가운데 대표점으로 근사한다(동선을 너무 많이 막으면 작은 소품 자리가 모자람).
export const spawnAnchors = () => [...spawnRects().map(([x0, x1, y0, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2]), [SPAWN.x0, SPAWN.y0], [SPAWN.x1, SPAWN.y0], [SPAWN.bossX, SPAWN.bossY]];
// HUD 사각형(논리 px). 'top'은 항상 제외(그림이 밑으로 들어가 가려져도 됨), skipBoss면 보스 게이지도 제외.
const hudRects = (skipBoss) => Object.entries(HUD_RECTS).filter(([k]) => k !== 'top' && !(skipBoss && k === 'boss')).map(([, r]) => r);

// 발 자리 (x, y, 폭 fw) + 그림 크기 (w, h)가 금지 영역과 겹치는가(순수). band: 'top' | 'side' | 'inner'.
export function blocked(x, y, fw, w, h, band = 'inner', pad = MAP.pad) {
  const foot = [x - fw / 2, x + fw / 2, y - 6, y + 6];
  if (overlap(foot, [HERO_ZONE.x0 - pad, HERO_ZONE.x1 + pad, HERO_ZONE.y0 - pad, HERO_ZONE.y1 + pad])) return 'hero';
  // 가정(F2): 스폰 사각형이 8방향으로 늘어 여백을 pad로 두면 작은 소품 자리가 30% 줄어서, 스폰 사각형은 몬스터 발 높이만큼(가로 2·세로 8px)만 비운다(소품 발 위에 몬스터 발이 바로 놓이지 않게).
  const sp = [...spawnRects().map(([x0, x1, y0, y1]) => [x0 - 2, x1 + 2, y0 - 8, y1 + 8]),[SPAWN.bossX - 40 - pad, SPAWN.bossX + 40 + pad, SPAWN.bossY - 60 - pad, SPAWN.bossY + pad]];
  if (sp.some((r) => overlap(foot, r))) return 'spawn';
  const c = heroCenter();
  if (spawnAnchors().some(([ax, ay]) => segDist(x, y, ax, ay, c.x, c.y) < MAP.routeW + fw / 2)) return 'route';
  const body = [x - w / 2, x + w / 2, y - h, y];
  if (hudRects(band === 'top').some((r) => overlap(body, r))) return 'hud';
  if (band === 'top' && (HUD_RECTS.top[3] - (y - h)) / h > MAP.topHide) return 'hud';   // 12/05: 상단 바에 그림이 topHide 넘게 가려지면 안 됨
  return null;
}

// 소품 배치(순수, 시드 고정). cells = [{name,x,y,w,h,kind}]. 반환: 발 y 오름차순 [{name,kind,x,y,w,h,cell}]
// opt(스테이지 변형, 없으면 챕터 기본 배치): { clearing [x0,x1,y0,y1] 발 자리 금지 빈터, density 작은 소품 개수 배율, bigMul 큰 소품 개수 배율, kindJitter 종류별 뽑기 가중치 흔들림,
//   bias 종류 기울기(+ 시트 앞쪽 칸 / - 뒤쪽 칸 선호), topShare 큰 소품 위쪽 띠 비율, leftShare 좌우 중 왼쪽 비율, clusters [{x,y}] 작은 소품 무리 중심, spread·share 무리 반경·비율 }
export function placeProps(ch, cells, seed = seedOf(ch), opt = {}) {
  const rng = seeded(seed), out = [], sc = MAP.propScale, cl = opt.clearing;
  const wt = opt.kindJitter ? cells.map(() => Math.max(0.05, 1 + (rng() * 2 - 1) * opt.kindJitter)) : null;   // 스테이지마다 소품 종류 비율이 달라진다
  if (wt && opt.bias) for (const kind of ['big', 'small']) {                // 블록(입구/깊은 곳)마다 종류 비율 반전: 같은 종류 칸 안에서 앞 → 뒤로 선형 기울기
    const idx = cells.map((c, i) => (c.kind === kind ? i : -1)).filter((i) => i >= 0), n = idx.length;
    idx.forEach((i, j) => { wt[i] *= Math.max(0.05, 1 + opt.bias * (n > 1 ? 1 - (2 * j) / (n - 1) : 0)); });
  }
  const pick = (kind) => {
    const l = cells.map((c, i) => [c, wt ? wt[i] : 1]).filter(([c]) => c.kind === kind); if (!l.length) return null;
    let r = rng() * l.reduce((a, [, w]) => a + w, 0);
    for (const [c, w] of l) { r -= w; if (r < 0) return c; }
    return l[l.length - 1][0];
  };
  const inClear = (x, y, fw) => cl && overlap([x - fw / 2, x + fw / 2, y - 6, y + 6], cl);
  const far = (x, y, d) => out.every((p) => Math.hypot(p.x - x, p.y - y) >= d);
  const tryPlace = (kind, n, region) => {
    for (let i = 0; i < n; i++) {
      let cell = pick(kind); if (!cell) return;
      let w = cell.w * sc, h = cell.h * sc, fw = Math.min(w * 0.6, MAP.footCap);
      for (let t = 0; t < MAP.tries; t++) {
        if (t && t % 30 === 0) { cell = pick(kind); w = cell.w * sc; h = cell.h * sc; fw = Math.min(w * 0.6, MAP.footCap); }   // 12/05: 30번 못 놓으면 다른 소품(상단 띠에 너무 큰 그림 등)
        const r = region(rng, w), x = r.x, y = r.y;
        if (far(x, y, kind === 'big' ? MAP.bigSpacing : MAP.smallSpacing) && !inClear(x, y, fw) && !blocked(x, y, fw, w, h, r.band)) { out.push({ name: cell.name, kind, band: r.band, x, y, w, h, cell: { x: cell.x, y: cell.y, w: cell.w, h: cell.h } }); break; }
      }
    }
  };
  const [ty0, ty1] = MAP.topFootY, [sy0, sy1] = MAP.sideFootY;
  const top = opt.topShare ?? 0.35, left = opt.leftShare ?? 0.5;
  tryPlace('big', Math.round(MAP.bigCount * (opt.bigMul ?? 1)), (r, w) => {   // 상 / 좌 / 우 가장자리 (하단은 HUD라 제외). 비율은 스테이지 구도(topShare·leftShare)
    const e = r(), band = e < top ? 'top' : 'side';
    if (e < top) return { band, x: r() * W, y: ty0 + r() * (ty1 - ty0) };
    const goLeft = (e - top) / (1 - top) < left && out.filter((p) => p.band === 'side' && p.x < W / 2).length < MAP.leftBigMax;   // 12/05: 왼쪽 가장자리 큰 소품 상한(오른쪽은 탭 HUD에 막혀 적어 왼쪽만 빽빽했다)
    return { band, x: goLeft ? w * 0.1 + r() * 30 : W - w * 0.1 - r() * 30, y: sy0 + r() * (sy1 - sy0) };
  });
  const [fy0, fy1] = MAP.smallFootY, cs = opt.clusters || [], sp = opt.spread ?? 0;
  tryPlace('small', Math.round(MAP.smallCount * (opt.density ?? 1)), (r) => {   // 작은 소품: share 비율은 무리 중심 주변(스테이지마다 다른 덤불·꽃밭 자리), 나머지는 고르게
    if (cs.length && r() < (opt.share ?? 0)) { const c = cs[Math.floor(r() * cs.length)]; return { band: 'inner', x: Math.min(W - 24, Math.max(24, c.x + (r() * 2 - 1) * sp)), y: Math.min(fy1, Math.max(fy0, c.y + (r() * 2 - 1) * sp * 0.6)) }; }
    let x = 24 + r() * (W - 48); if (x < MAP.leftThin.x && r() < MAP.leftThin.p) x = MAP.leftThin.x + r() * (W - 24 - MAP.leftThin.x);   // 12/05: 왼쪽 가장자리 과밀 완화
    return { band: 'inner', x, y: fy0 + r() * (fy1 - fy0) };
  });
  return out.sort((a, b) => a.y - b.y);
}

// ---- 스테이지별 맵 (순수) ----
export const stageKey = (stage) => ((Math.max(1, Math.floor(stage) || 1) - 1) % MAP.stageCycle) + 1;     // 1~stageCycle (101 → 1: 반복 시드)
export const isArenaStage = (stage) => stageKey(stage) % 10 === 0;                                     // 대보스 스테이지(10의 배수) = 보스 아레나
export const stageSeed = (stage) => { const k = stageKey(stage); return MAP.seed * 31 + (Math.floor((k - 1) / 20) % CHAPTERS.length) * 1009 + k * 7919; };
// 챕터 안 블록(depth): local 1~10 = 0(입구), 11~20 = 1(깊은 곳)
export const depthOf = (local) => (local > 10 ? 1 : 0);
// 색조(local 1~20): 블록 표 MAP.blockTint[depth]의 mode·alpha 범위를 블록 안 진행(1~10)으로 선형 보간. 입구 = 흰빛(옅어짐), 깊은 곳 = 챕터 색 어둠(짙어짐) → 11에서 확 바뀐다.
export function stageTint(local) {
  const d = depthOf(local), B = MAP.blockTint[d], k = Math.max(0, Math.min(1, ((local - 1) % 10) / 9));
  return { mode: B.mode, alpha: B.alpha[0] + (B.alpha[1] - B.alpha[0]) * k, depth: d };
}
// 빈터 모양(순수): shape 'wide' | 'tall' | 'left' | 'right', a = 강도 0~1 → 네 방향 확장 [왼, 오, 위, 아래] px. 아레나는 전부 최대.
export const CLEARING_SHAPES = ['wide', 'tall', 'left', 'right'];
export function clearingExt(shape, a, arena = false) {
  const { jx, jy } = MAP.clearing;
  if (arena) return [jx, jx, jy, jy * 0.5];
  if (shape === 'wide') return [jx * a, jx * a, jy * 0.1 * a, jy * 0.05];
  if (shape === 'tall') return [jx * 0.1, jx * 0.1, jy * a, jy * 0.5 * a];
  return shape === 'left' ? [jx * a, 0, jy * 0.35 * a, jy * 0.2 * a] : [0, jx * a, jy * 0.35 * a, jy * 0.2 * a];
}
// 스테이지 → { stage(주기 안 번호), ch, local(챕터 안 1~20), depth(0 입구/1 깊은 곳), arena, seed, shape, clearing [x0,x1,y0,y1], density, bigMul, bias, kindJitter, topShare, leftShare, clusters, spread, share, tint, vig, detail }
// 빈터 = HERO_ZONE + 여백(+아레나 여백) + 모양별 네 방향 확장. 가로는 화면 좌우 60px(큰 소품 가장자리 띠)을 남기고, 세로 위는 상단 큰 소품 띠 아래까지만.
export function stageLayout(stage) {
  const k = stageKey(stage), ch = Math.floor((k - 1) / 20) % CHAPTERS.length, local = ((k - 1) % 20) + 1, arena = k % 10 === 0, seed = stageSeed(k), depth = depthOf(local);
  const rng = seeded(seed + 5), C = MAP.clearing, pad = C.pad + (arena ? MAP.arena.pad : 0), shape = CLEARING_SHAPES[Math.floor(rng() * 4)], [eL, eR, eT, eB] = clearingExt(shape, 0.55 + 0.45 * rng(), arena);
  const edge = 60, top = MAP.topFootY[1] + 16;
  const clearing = [Math.max(edge, HERO_ZONE.x0 - pad - eL), Math.min(W - edge, HERO_ZONE.x1 + pad + eR), Math.max(top, HERO_ZONE.y0 - pad - eT), HERO_ZONE.y1 + pad + eB];
  const P = MAP.blockProps[depth], T = MAP.blockTint[depth], Q = MAP.compose, between = ([a, b]) => a + rng() * (b - a);
  const [d0, d1] = MAP.density, density = (d0 + rng() * (d1 - d0)) * P.small * (arena ? MAP.arena.smallMul : 1);
  const topShare = between(Q.topShare), leftShare = between(Q.leftShare), nc = Math.round(between(Q.clusters)), clusters = [];
  const [fy0, fy1] = MAP.smallFootY, inClear = (x, y) => x > clearing[0] && x < clearing[1] && y > clearing[2] && y < clearing[3];
  for (let i = 0; i < nc; i++) { let c; for (let t = 0; t < 12; t++) { c = { x: 40 + rng() * (W - 80), y: fy0 + rng() * (fy1 - fy0) }; if (!inClear(c.x, c.y)) break; } clusters.push(c); }   // 무리 중심은 되도록 빈터 밖
  return { stage: k, ch, local, depth, arena, seed, shape, clearing, density, bigMul: P.big, bias: P.bias, kindJitter: MAP.kindJitter, topShare, leftShare, clusters, spread: Q.spread, share: Q.share,
    tint: stageTint(local), vig: T.vig, detail: T.detail };
}
// 이 스테이지의 소품(시드 고정, 캐시 1개: 스테이지가 바뀌면 이전 것은 버리고 한 번만 계산)
let stageCache = null;
export function propsForStage(stage, cells) {
  const L = stageLayout(stage), key = L.stage + ':' + cells.length;
  if (!stageCache || stageCache.key !== key) stageCache = { key, props: placeProps(L.ch, cells, L.seed, L) };
  return stageCache.props;
}

// 바닥 디테일(순수, 시드 고정): 챕터 색의 작은 점·얼룩. shape 'dot'(정사각) / 'blot'(납작 타원). 매 호출 같은 결과.
// L(stageLayout, 선택): 개수 × L.detail, 빈터 안은 대부분 비우고(15%만), 스테이지 시드로 고른 무리 중심(compose.detailClusters) 주변에 detailShare 비율이 모인다 → 스테이지마다 바닥 무늬 자리가 다르다. 깊은 곳(depth 1)은 어두운 점이 많다.
export function detailSpots(ch, seed = seedOf(ch, 77), L = null) {
  const rng = seeded(seed), d = MAP.detail, cols = MAP.detailColors[ch % MAP.detailColors.length], out = [], Q = MAP.compose, y0 = MAP.detailY[0], y1 = MAP.detailY[1];
  const n = Math.round(d.count * (L ? L.detail : 1)), cl = L && L.clearing, dark = L && L.depth ? 0.8 : 0.6, centers = [];
  if (L) { const k = Q.detailClusters[0] + Math.floor(rng() * (Q.detailClusters[1] - Q.detailClusters[0] + 1)); for (let i = 0; i < k; i++) centers.push({ x: rng() * W, y: y0 + rng() * (y1 - y0) }); }
  for (let i = 0; i < n; i++) {
    const s = d.minSize + Math.floor(rng() * (d.maxSize - d.minSize + 1)), blot = rng() < 0.4;
    let x = Math.floor(rng() * W), y = Math.floor(y0 + rng() * (y1 - y0));
    if (centers.length && rng() < Q.detailShare) { const c = centers[Math.floor(rng() * centers.length)]; x = Math.floor(Math.min(W - 1, Math.max(0, c.x + (rng() + rng() - 1) * 110))); y = Math.floor(Math.min(y1, Math.max(y0, c.y + (rng() + rng() - 1) * 70))); }
    const color = cols[rng() < dark ? 0 : 1];
    if (cl && x > cl[0] && x < cl[1] && y > cl[2] && y < cl[3] && rng() > 0.15) continue;   // 빈터는 깨끗하게(모양이 보이게)
    out.push({ x, y, w: blot ? s * 3 : s, h: s, shape: blot ? 'blot' : 'dot', color, alpha: blot ? 0.35 : 0.7 });
  }
  return out;
}

// 바닥 타일 모자이크(순수, 시드 고정): TILE_MOSAIC² 칸의 프레임 번호. 프레임 8장 시트 = 구간(depth 0 입구 → 0~3, 1 깊은 곳 → 4~7) 4장 중 하나, 기본 프레임(0/4)이 절반.
// frames < 8(옛 1장 시트)이면 전부 0. ✏️ 수정 포인트: TILE_MOSAIC(칸 수), base(기본 프레임 비율).
export const TILE_MOSAIC = 8;
export function tileMosaic(seed, depth, frames, base = 0.5) {
  const rng = seeded(seed + 31), b = frames >= 8 ? depth * 4 : 0, n = frames >= 8 ? 4 : 1;
  return Array.from({ length: TILE_MOSAIC * TILE_MOSAIC }, () => (n > 1 && rng() >= base ? b + 1 + Math.floor(rng() * (n - 1)) : b));
}

// ---- 분위기 입자 (순수 진행) ----
// amb = { ch, t, list }. 챕터가 바뀌면 그 챕터 것으로 교체. 입자 {kind, x, y, ph, s, t, color, blend}
export const newAmbient = () => ({ ch: -1, t: 0, list: [] });
export function ambientSpecs(ch) {
  const out = []; let left = MAP.maxAmbient;
  const n0 = MAP.ambient.length, ci = Number.isFinite(ch) ? ((Math.floor(ch) % n0) + n0) % n0 : 0;   // 3차 QA: ch가 -1·NaN·undefined여도 터지지 않게 0..n-1로 정규화
  for (const sp of MAP.ambient[ci]) { const n = Math.min(sp.n, left); left -= n; for (let i = 0; i < n; i++) out.push(sp); }
  return out;
}
const R = MAP.ambientRect;
function born(sp, rng, anywhere) {
  const p = { kind: sp.kind, color: sp.color, blend: sp.blend, ph: rng() * 6.283, s: 0.5 + rng(), t: 0, x: R[0] + rng() * (R[1] - R[0]), y: R[2] + rng() * (R[3] - R[2]) };
  if (!anywhere) { if (sp.kind === 'ember') p.y = R[3]; else if (sp.kind === 'leaf' || sp.kind === 'drop') p.y = R[2]; }
  return p;
}
export function stepAmbient(amb, ch, dt, rng = Math.random) {
  if (amb.ch !== ch) { amb.ch = ch; amb.t = 0; amb.list = ambientSpecs(ch).map((sp) => born(sp, rng, true)); }
  amb.t += dt;
  const specs = ambientSpecs(ch);
  amb.list.forEach((p, i) => {
    p.t += dt; const a = p.t + p.ph, k = p.kind;
    if (k === 'seed') { p.x += (8 + Math.sin(a * 0.8) * 10) * dt; p.y += Math.sin(a * 0.5) * 6 * dt; }
    else if (k === 'butterfly') { p.x += Math.cos(a * 0.9) * 28 * dt; p.y += Math.sin(a * 1.7) * 18 * dt; }
    else if (k === 'ember') { p.y -= (25 + p.s * 20) * dt; p.x += Math.sin(a * 2) * 8 * dt; }
    else if (k === 'leaf') { p.y += (22 + p.s * 10) * dt; p.x += Math.sin(a * 1.5) * 20 * dt; }
    else if (k === 'firefly') { p.x += Math.cos(a * 0.7) * 14 * dt; p.y += Math.sin(a * 1.1) * 10 * dt; }
    else if (k === 'drop') p.y += (80 + p.s * 30) * dt;
    else { p.y -= 8 * dt; p.x += Math.sin(a * 0.9) * 6 * dt; }              // spore
    const out = p.y < R[2] || p.y > R[3];
    if ((k === 'ember' || k === 'leaf' || k === 'drop' || k === 'spore') && out) Object.assign(p, born(specs[i], rng, false));   // 한쪽으로 흐르는 입자: 반대편에서 다시 태어남
    else { if (p.x < R[0]) p.x = R[1]; if (p.x > R[1]) p.x = R[0]; if (p.y < R[2]) p.y = R[3]; if (p.y > R[3]) p.y = R[2]; }
  });
  return amb;
}
