// assets.js — assets/manifest.json을 읽어 이미지를 불러오고, 없는 에셋은 임시 도형으로 대신 그린다. (SPEC 8-1)
// manifest에 항목이 생기면(같은 id) 코드 수정 없이 임시 도형 대신 그 이미지가 나온다.
// 한계: 프레임은 가로 한 줄 스프라이트만 지원. ctx.filter(피격 흰색·분노 붉은색)는 구형 Safari에서 무시된다.
import { COLOR, ANIM_FPS, SPR, PIXEL_ASSETS, PXFX, GREATSWORD } from './data.js';
import { tileMosaic, TILE_MOSAIC } from './mapgen.js';

const store = new Map();             // id → { img, meta }
// 테스트 격리(?test): hideAssets(true) 동안은 모든 시트가 "없는" 것처럼 보인다 → 테스트 결과가 시트 유무와 무관. 경고도 내지 않는다.
let hidden = false;
export const hideAssets = (b) => { hidden = !!b; };
const loaded = { get: (id) => (hidden ? undefined : store.get(id)), has: (id) => !hidden && store.has(id), set: (id, v) => store.set(id, v) };
const warned = new Set();
export const warnOnce = (id, why) => { if (!hidden && !warned.has(id)) { warned.add(id); console.warn(`[assets] ${id}: ${why} → 대체 표시 사용`); } };

// 도트 에셋 덮어쓰기(순수): manifest 목록 + 디자인팀 대응표(design/export/pixel/MANIFEST-MAP.json {map:{id:{new}}, _new_ids}) → 새 목록.
// new가 있는 id는 file·frameW·frameH·frames(+ new.fps)를 바꾸고, 몸·펫 시트 fps는 PIXEL_ASSETS.fps 규칙(idle·walk = 권장값, 공격·시전 = 예전 길이(초) 유지)으로 맞춘다. new=null이면 기존 그대로.
// 가정: assets/manifest.json은 디자인팀 소유라 고치지 않고 불러올 때 덮어쓴다(대응표를 못 읽으면 기존 manifest 그대로 = 예전 그림).
export function applyPixelMap(list, mm, F = PIXEL_ASSETS.fps) {
  const map = mm?.map || {}, out = list.map((e) => {
    const v = map[e.id]?.new; if (!v) return e;
    const n = { ...e, file: v.file, frameW: v.frameW, frameH: v.frameH, frames: v.frames }, st = (e.id.match(/_(idle|walk|atk_bow|atk_dagger|cast|hurt)$/) || [])[1];
    if (v.cells) n.cells = v.cells;                                     // 소품 아틀라스(props_ch*): 새 칸 목록(이름·kind·순서 같음)
    if (v.fps) n.fps = v.fps;
    else if (st && F[st] != null && /_body_|^pet_/.test(e.id)) n.fps = F[st];
    else if (st && F.keepDur.includes(st) && e.fps) n.fps = Math.round((v.frames * e.fps) / e.frames);   // 프레임 수가 바뀌어도 시트 길이(공격·시전 타이밍)는 그대로
    return n;
  });
  for (const [id, v] of Object.entries(mm?._new_ids || {})) if (!out.some((e) => e.id === id)) out.push({ id, ...v });
  // 대검(12/05): 공격 시트 = 몸 시트 atk_dagger 4프레임 재사용(같은 파일), 재생만 느리게(GREATSWORD.fps). <아바타>_body_atk_dagger마다 _atk_greatsword 항목을 덧붙인다(디자인 새 시트 없음).
  for (const e of out.filter((o) => /_body_atk_dagger$/.test(o.id))) { const id = e.id.replace(/atk_dagger$/, 'atk_greatsword'); if (!out.some((o) => o.id === id)) out.push({ ...e, id, fps: GREATSWORD.fps, loop: false }); }
  return out;
}

export async function loadAssets(url = 'assets/manifest.json') {
  let list = [];
  try { list = await (await fetch(url, { cache: 'no-store' })).json(); } catch (e) { console.warn('[assets] manifest를 읽지 못함 → 전부 임시 도형', e); }
  if (PIXEL_ASSETS.map) try { list = applyPixelMap(list, await (await fetch(PIXEL_ASSETS.map, { cache: 'no-store' })).json()); } catch (e) { console.warn('[assets] 도트 대응표를 읽지 못함 → 기존 그림', e); }
  await Promise.all(list.map((meta) => new Promise((res) => {
    const img = new Image();
    img.onload = () => { loaded.set(meta.id, { img, meta }); res(); };
    img.onerror = () => { warnOnce(meta.id, '파일 로드 실패'); res(); };
    img.src = meta.file;
  })));
}

// HUD·시트용 <img> 문자열(CSS px 정사각 px). 에셋이 없으면 경고 1회 + '' (호출자가 글자·CSS 도형으로 대신 표시)
export const iconHtml = (id, px = 16) => {
  const a = loaded.get(id);
  if (!a) { warnOnce(id, 'manifest에 없음/로드 실패'); return ''; }
  return `<img class="ico" src="${a.meta.file}" width="${px}" height="${px}" alt="" draggable="false">`;
};
// 시트의 한 프레임을 px 정사각 아이콘으로(<span> 배경 이미지, 최근접 확대). 시트가 없으면 '' (호출자가 글자로 대신 표시). 장비 items_*·펫 pet_* 아이콘용.
export const sheetIconHtml = (id, frame, px) => {
  const a = loaded.get(id); if (!a) return '';
  const m = a.meta, f = Math.max(0, Math.min(m.frames - 1, frame | 0)), w = (m.frameW * px) / m.frameH;
  return `<span class="sic" style="width:${w}px;height:${px}px;background:url('${m.file}') ${-f * w}px 0/${w * m.frames}px ${px}px no-repeat"></span>`;
};
export const hasAsset = (id) => loaded.has(id);
export const assetImg = (id) => loaded.get(id)?.img;                  // 레이어 합성(layers.js)용 원본 이미지 또는 undefined
export const animMeta = (id) => loaded.get(id)?.meta;                 // manifest 항목(frames·fps·loop) 또는 undefined
export const animFps = (id) => animMeta(id)?.fps ?? ANIM_FPS;          // fps 필드가 없으면 data.js 기본값

// 발 중심 (x, y), 높이 h. opt: { filter, alpha, flip(좌우 반전) }
export function drawSprite(ctx, id, frame, x, y, h, opt = {}) {
  const a = loaded.get(id);
  ctx.save();
  if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
  if (opt.filter) ctx.filter = opt.filter;
  if (opt.flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
  if (!a) { if (!loaded.has(id)) warnOnce(id, 'manifest에 없음'); fallback(ctx, id, x, y, h); ctx.restore(); return false; }
  const { img, meta } = a, w = (meta.frameW * h) / meta.frameH;
  ctx.drawImage(img, (frame % meta.frames) * meta.frameW, 0, meta.frameW, meta.frameH, x - w / 2, y - h, w, h);
  ctx.restore();
  return true;
}

function fallback(ctx, id, x, y, h) {
  ctx.fillStyle = COLOR.outline; ctx.strokeStyle = COLOR.outline; ctx.lineWidth = 2;
  if (id.startsWith('boss_')) { ctx.fillStyle = '#6B7280'; ctx.fillRect(x - h / 2, y - h, h, h); ctx.strokeRect(x - h / 2, y - h, h, h); }
  else if (id.startsWith('mon_')) { ctx.fillStyle = '#E43B44'; ctx.beginPath(); ctx.arc(x, y - h / 2, h / 2.2, 0, 7); ctx.fill(); ctx.stroke(); }
  else if (id.startsWith('icon_')) { ctx.fillStyle = '#6B7280'; ctx.fillRect(x - h / 2, y - h, h, h); }
  else { ctx.fillStyle = '#38B764'; ctx.beginPath(); ctx.arc(x, y - h / 2, h / 2.2, 0, 7); ctx.fill(); ctx.stroke(); } // 캐릭터
}

// 화살 등 작은 효과용: 이미지가 있으면 그리고, 없으면 false (호출자가 선으로 대신 그림)
export const drawFx = (ctx, id, x, y, h, ang) => {
  const a = loaded.get(id);
  if (!a) return false;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  if (a.meta.px) h = a.meta.frameH * a.meta.px;                      // pixelfx 시트: 원래 크기(1 시트 px = px 논리 px, 도트 격자 유지)
  const w = (a.meta.frameW * h) / a.meta.frameH;
  ctx.drawImage(a.img, 0, 0, a.meta.frameW, a.meta.frameH, -w / 2, -h / 2, w, h);
  if (a.meta.light) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(a.img, 0, a.meta.frameH, a.meta.frameW, a.meta.frameH, -w / 2, -h / 2, w, h); }   // 빛 행(가산)
  ctx.restore();
  return true;
};

// 시트 한 프레임을 중심 (cx, cy)에 w×h로 그린다. opt: { ang(회전), flip(좌우 반전), blend(합성 모드), filter(ctx.filter), alpha, glow: {color, size}(shadowBlur 네온),
//   row(세로 칸: pixelfx 시트 1행 = 색, 2행 = 빛), pivot: [px, py](그릴 크기 기준 기준점 — 있으면 (cx, cy)가 중심이 아니라 기준점이고 회전·반전도 기준점 둘레) }. 시트가 없으면 false.
export function drawCell(ctx, id, frame, cx, cy, w, h, opt = {}) {
  const a = loaded.get(id);
  if (!a) return false;
  ctx.save();
  if (opt.blend) ctx.globalCompositeOperation = opt.blend;
  if (opt.filter) ctx.filter = opt.filter;
  if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
  ctx.translate(cx, cy); if (opt.ang) ctx.rotate(opt.ang); if (opt.flip) ctx.scale(-1, 1);
  const [px, py] = opt.pivot || [w / 2, h / 2], sx = (frame % a.meta.frames) * a.meta.frameW, sy = (opt.row || 0) * a.meta.frameH;
  if (opt.glow) {                                                          // 12/05: shadowBlur 네온 대신 도트 테두리 — 칸(PXFX.cell)만큼 4방향 가산 복사(블러 없음)
    const op = ctx.globalCompositeOperation, ga = ctx.globalAlpha, d = PXFX.cell; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * PXFX.halo;
    for (const [ox, oy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) ctx.drawImage(a.img, sx, sy, a.meta.frameW, a.meta.frameH, -px + ox, -py + oy, w, h);
    ctx.globalCompositeOperation = op; ctx.globalAlpha = ga;
  }
  ctx.drawImage(a.img, sx, sy, a.meta.frameW, a.meta.frameH, -px, -py, w, h);
  ctx.restore();
  return true;
}

// 바닥 타일을 (0,0,w,h) 전체에 반복해서 채운다. 타일이 없으면 잔디색 체크무늬.
// v = { seed, depth }(mapgen.stageLayout): 도트 타일 시트(16px × 8프레임: 0~3 입구, 4~7 깊은 곳)는 tileMosaic으로 고른 8×8 모자이크를 오프스크린에 1번 그려 패턴으로 쓴다(테두리 공유라 이음매 없음).
// 타일 한 칸 = 32 × SPR 논리 px(시트 frameW에 맞춰 배율). 프레임이 1장뿐인 옛 시트는 전부 0프레임. 캐시 = 마지막 (id, 시드, 구간) 1개.
let tileCache = null;
export function fillTile(ctx, id, w, h, v = { seed: 0, depth: 0 }) {
  const a = loaded.get(id), key = id + ':' + (a ? v.seed + ':' + v.depth : '-');
  if (!tileCache || tileCache.key !== key) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); let k;
    if (a) {
      const fw = a.meta.frameW, fh = a.meta.frameH, mo = tileMosaic(v.seed, v.depth, a.meta.frames);
      c.width = fw * TILE_MOSAIC; c.height = fh * TILE_MOSAIC; g.imageSmoothingEnabled = false; k = (32 * SPR) / fw;
      mo.forEach((f, i) => g.drawImage(a.img, f * fw, 0, fw, fh, (i % TILE_MOSAIC) * fw, Math.floor(i / TILE_MOSAIC) * fh, fw, fh));
    } else {
      warnOnce(id, 'manifest에 없음/로드 실패'); c.width = c.height = 32; k = SPR;
      const [d, m, l] = COLOR.grass;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? d : m; g.fillRect(i * 16, j * 16, 16, 16); }
      g.fillStyle = l; g.fillRect(3, 4, 2, 2); g.fillRect(22, 10, 2, 2); g.fillRect(10, 23, 2, 2);
    }
    tileCache = { key, p: ctx.createPattern(c, 'repeat'), k };
  }
  const { p, k } = tileCache;
  ctx.save(); ctx.scale(k, k); ctx.fillStyle = p; ctx.fillRect(0, 0, w / k, h / k); ctx.restore();
}

// 시트 안의 사각형(sx,sy,sw,sh)을 (dx,dy,dw,dh)에 그린다(소품 시트용 아틀라스). 시트가 없으면 false.
export function drawRegion(ctx, id, sx, sy, sw, sh, dx, dy, dw, dh) {
  const a = loaded.get(id);
  if (!a) return false;
  ctx.drawImage(a.img, sx, sy, sw, sh, dx, dy, dw, dh);
  return true;
}
