// layers.js — 영웅 = 아바타 몸 시트(<아바타>_body_<상태>) + 장착 무기 레이어 합성, 합성 프레임 캐시, 화살 발사 위치. (SPEC 13장 5·6항, design/export/layers-README.md, items6-README.md)
// 기준 구현: design/source/rina_layers/compose.py frame(). 순서: 화살통(활일 때만) → 활(bow_f=0) → 몸 → 활(bow_f>0) → 단검. 무기 셀의 grip을 앵커에 맞추고 grip 중심 시계방향 +rot도(최근접).
// 좌우 반전: 몸+무기를 합성한 결과를 통째로 셀 가로 중심(x=cell/2) 기준 scale(-1,1) — 앵커 x를 따로 뒤집지 않는다.
// 무기 외형 6단계(E2): 등급 → weapon_<bow|dagger>_g${WEAPON_GRADE[등급]}(D=g1 … SS·SSS=g6). 레이어 표 = weapons6.json(grip·cell·frames·nock_drawn) + 옛 weapons.json(t1~t4).
// 캐시: 키 = 아바타|상태|프레임|실제 무기 레이어 id|반전 — 6단계(g)와 폴백(t) 레이어 id가 달라 서로 충돌하지 않는다. 장비·아바타가 바뀌면 새 키만 합성된다. 상한을 넘으면 오래된 것부터 버린다.
// 무기 강화 이펙트용 "무기만" 합성 프레임(weaponOnly, 키 끝 |w)도 같은 캐시를 쓴다 — 이펙트(발광·입자·잔상)는 이 캐시 위에 render.js/effects.js가 따로 그리므로 매 프레임 캐시가 깨지지 않는다.
// ✏️ 수정 포인트: PAD(무기가 셀 밖으로 나가는 여백), CACHE_MAX(캐시 상한). 앵커·레이어 표 경로는 data.js AVATAR, 등급 → 외형 단계는 data.js WEAPON_GRADE(폴백 ITEM_TIER).
// 한계: 몸 시트·무기 레이어(g도 t도 없음)·앵커 중 하나라도 없으면 기존 통짜 시트(rina_*, anim.js rinaSheet)로 폴백(경고 1회). 화살통 레이어만 없으면 화살통 없이 그린다.
// 가정: 앵커 프레임 수가 몸 시트보다 적으면 마지막 앵커를 쓴다. 레이어 표를 못 읽으면 grip = 레이어 셀 중앙(README 규격), cell·frames = manifest 값.
// 가정: g 레이어 파일이 없으면 같은 외형의 옛 t 레이어(g1·g2→t1, g3·g4→t2, g5→t3, g6→t4 = ITEM_TIER+1)로 폴백하고 경고 1회.
// 가정: 화살 발사 위치 = 지금 활 프레임이 당긴 시위(bow_f>0)면 grip과 nock_drawn의 가운데(화살 그림 중심), 아니면 활 쥠(hand_l).
import { WEAPON_GRADE, ITEM_TIER, AVATAR, SHEET, SIZE, SPR } from './data.js';
import { parseKey } from './items.js';
import { assetImg, animMeta, hasAsset, warnOnce } from './assets.js';
import { rinaSheet, frameIndex } from './anim.js';
import { AVATAR_IDS, BASE_AVATAR } from './avatars.js';

const PAD = 12, CACHE_MAX = 320;                       // PAD = 셀 밖 무기 여백(도트 32셀 기준, 예전 128셀은 48)
// 대검(12/05): 공격 = 몸 시트 atk_dagger 4프레임 재사용. 재생 속도를 8fps로 따로 두려고 assets.js가 <아바타>_body_atk_greatsword(같은 파일, fps만 다름) 항목을 manifest에 덧붙인다. 앵커는 대검 전용 파일의 'atk_dagger' 키(ANCHOR_KEY).
export const BODY_STATE = { idle: 'idle', walk: 'walk', bow: 'atk_bow', dagger: 'atk_dagger', greatsword: 'atk_greatsword', cast: 'cast', hurt: 'hurt' };   // anim.js 이름 → 몸 시트 상태
const ANCHOR_KEY = { atk_greatsword: 'atk_dagger' };                                              // 몸 시트 상태 → 앵커 JSON의 상태 키
export const bodySheetId = (av, name) => `${av}_body_${BODY_STATE[name] || 'idle'}`;
export const weaponLayerId = (weapon, step) => `weapon_${weapon}_g${step}`;                       // 6단계 레이어(step 1~6)
export const legacyLayerId = (weapon, step) => `weapon_${weapon}_t${(ITEM_TIER[step - 1] ?? 0) + 1}`;   // 같은 외형의 옛 4단계 레이어
export const QUIVER = 'weapon_quiver';

// 장착 무기 아이템 → 무기 외형 단계 1~6(= WEAPON_GRADE[등급]). 무기 칸이 비었거나 다른 종류 무기면 1단계(맨손 활 모드도 1단계).
export function weaponTier(state, weapon) {
  const key = state.equipped?.weapon;
  if (!key || !state.items?.[key] || parseKey(key).part !== weapon) return 1;
  return WEAPON_GRADE[parseKey(key).g] ?? 1;
}
// 쓸 무기 레이어 id(순수): g 레이어가 있으면 그것, 없으면 옛 t 레이어, 둘 다 없으면 null
export const pickWeaponLayer = (weapon, step, has) => (has(weaponLayerId(weapon, step)) ? weaponLayerId(weapon, step) : has(legacyLayerId(weapon, step)) ? legacyLayerId(weapon, step) : null);

// 그리는 순서(순수). a = 앵커 프레임 {hand_l, hand_r, back, rot_l, rot_r, bow_f}, grips = {레이어 id: [gx, gy]}.
// → [{ body: true } | { id, frame, at, rot, grip }] (앞에서부터 그린다)
// id = 손에 든 무기 레이어 id(pickWeaponLayer 결과: weapon_<종류>_g<n> 또는 폴백 _t<n>).
export function layerPlan(a, weapon, id, grips = {}) {
  if (weapon !== 'bow') return [{ body: true }, { id, frame: 0, at: a.hand_r, rot: a.rot_r, grip: grips[id] || [8, 8] }];
  const bow = { id, frame: a.bow_f, at: a.hand_l, rot: a.rot_l, grip: grips[id] || [12, 12] };
  const quiver = { id: QUIVER, frame: 0, at: a.back, rot: 0, grip: grips[QUIVER] || [8, 8] };
  return a.bow_f > 0 ? [quiver, { body: true }, bow] : [quiver, bow, { body: true }];   // 당긴 시위(bow_f>0)는 가슴 앞을 지나야 해서 몸 위
}

// 레이어 셀의 점 p가 몸 셀 어디에 오는가(순수): grip을 at에 맞추고 grip 중심 시계방향 rot도 회전(화면 y 아래 = 캔버스 rotate(+)와 같음)
export function layerPoint(at, rot, grip, p) {
  const r = (rot * Math.PI) / 180, dx = p[0] - grip[0], dy = p[1] - grip[1];
  return [at[0] + dx * Math.cos(r) - dy * Math.sin(r), at[1] + dx * Math.sin(r) + dy * Math.cos(r)];
}
// 합성 결과 통째 반전 후 셀 x(순수): 셀 가로 중심 x = cell/2 기준
export const flipCellX = (x, cell = SHEET.cell) => cell - x;
// 캐시 키(순수): 단계 번호 대신 실제 레이어 id(g/t 구분)를 넣어 6단계·폴백 그림이 같은 키를 쓰지 않는다.
export const layerKey = (av, st, frame, layer, flip) => `${av}|${st}|${frame}|${layer}|${flip ? 1 : 0}`;
// 화살 그림 중심(순수, 몸 셀 좌표): 당긴 시위 프레임(bow_f>0)이고 nock_drawn이 있으면 grip~nock 가운데를 활 레이어 배치(hand_l·rot_l)로 옮긴 점, 아니면 활 쥠(hand_l).
export function arrowCell(a, grip, nock) {
  if (!(a.bow_f > 0) || !nock) return a.hand_l;
  return layerPoint(a.hand_l, a.rot_l, grip, [(grip[0] + nock[0]) / 2, (grip[1] + nock[1]) / 2]);
}
// 몸 셀 좌표 → 필드 논리 좌표(순수). (x, y) = 영웅 위치, 발 기준선(셀 y=footY)이 y + SIZE.hero×(1 - footY/cell)에 오게 그리는 render.js 규칙과 같다. face < 0이면 반전.
export function cellToWorld(px, py, x, y, face = 1) {
  const k = SIZE.hero / SHEET.cell, bottom = y + SIZE.hero * (1 - SHEET.footY / SHEET.cell);
  return { x: x + (face < 0 ? -1 : 1) * (px - SHEET.cell / 2) * k, y: bottom - (SHEET.cell - py) * k };
}

// 무기 상태 → 시트 선택(순수). has(id) = manifest에 있는가, anchors = {아바타: 앵커 JSON}. layered면 몸 시트 + 레이어, 아니면 기존 통짜 시트.
// tier = 무기 외형 단계 1~6. 반환 layer = 실제 무기 레이어 id(g가 없으면 옛 t), legacy = t로 폴백했는가.
export function heroSheet(av, weapon, name, tier, has, anchors) {
  const id = bodySheetId(av, name), st = BODY_STATE[name] || 'idle', layer = pickWeaponLayer(weapon, tier, has);
  if (anchors?.[av]?.states?.[ANCHOR_KEY[st] || st]?.length && has(id) && layer) return { id, layered: true, av, st, tier, layer, weapon, legacy: layer !== weaponLayerId(weapon, tier), fellBack: false };
  const r = rinaSheet(weapon, name, has);
  return { id: r.id, layered: false, fellBack: r.fellBack, want: id };
}

// ---- 런타임 데이터(앵커·레이어 표). main.js가 loadLayerData()를 1번 부른다 ----
// grips[id] = [gx, gy], layerInfo[id] = { cell: [w, h], frames, nock } (weapons.json·weapons6.json 같은 형식)
const anchors = {}, anchorsGS = {}, grips = {}, layerInfo = {};   // anchorsGS = 대검 전용 앵커(AVATAR.anchorsGS)
export async function loadLayerData(fetchFn = globalThis.fetch) {
  const get = async (url) => { try { const r = await fetchFn(url, { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch { return null; } };
  const [w, w6, wg, ...as] = await Promise.all([get(AVATAR.weapons), get(AVATAR.weapons6), get(AVATAR.weaponsGS), ...AVATAR_IDS.map((id) => get(AVATAR.anchors(id))), ...AVATAR_IDS.map((id) => get(AVATAR.anchorsGS(id)))]);
  for (const t of [w, w6, wg]) if (t) for (const id in t) {
    if (Array.isArray(t[id]?.grip)) grips[id] = t[id].grip; else warnOnce(id, '레이어 표 grip 없음 → 셀 중앙');
    layerInfo[id] = { cell: Array.isArray(t[id]?.cell) ? t[id].cell : null, frames: t[id]?.frames | 0 || null, nock: Array.isArray(t[id]?.nock_drawn) ? t[id].nock_drawn : null };
  }
  if (!w) console.warn('[layers] weapons.json을 읽지 못함 → grip = 셀 중앙');
  if (!w6) console.warn('[layers] weapons6.json을 읽지 못함 → 6단계 레이어 grip = 셀 중앙');
  if (!wg) console.warn('[layers] weapons-greatsword.json을 읽지 못함 → 대검 grip = 셀 중앙');
  AVATAR_IDS.forEach((id, i) => { if (as[i]?.states) anchors[id] = as[i]; else console.warn(`[layers] ${AVATAR.anchors(id)} 없음 → ${id}는 기존 시트로 폴백`); if (as[AVATAR_IDS.length + i]?.states) anchorsGS[id] = as[AVATAR_IDS.length + i]; else console.warn(`[layers] ${AVATAR.anchorsGS(id)} 없음 → ${id}의 대검은 기존 시트로 폴백`); });
}

// 지금 state의 영웅 시트(선택 아바타·현재 무기·외형 단계). 폴백이면 경고 1회.
export function heroSheetOf(state, name) {
  const av = state.avatars?.selected || BASE_AVATAR, s = heroSheet(av, state.weapon, name, weaponTier(state, state.weapon), hasAsset, state.weapon === 'greatsword' ? anchorsGS : anchors);
  if (!s.layered) {
    warnOnce('layer:' + s.want, '몸 시트·무기 레이어·앵커 중 없음 → 기존 통짜 시트');
    if (s.fellBack) warnOnce(s.id, `단검 시트 없음(${name}) → 기존 시트`);
  } else if (s.legacy) warnOnce(weaponLayerId(state.weapon, s.tier), `6단계 무기 레이어 없음 → ${s.layer}`);
  return s;
}
// 앵커 보정 표(코드, design/** 수정 없이): 상태 → { hand_r: [dx, dy], rot_r: +도 } 를 앵커에 더한다. 모든 아바타 공통.
// 가정: 걷기에서 단검(rot_r 160 = 칼날이 앞 아래)이 다리 위에 겹쳐 보여 칼날을 뒤 아래(+45도 → 205)로 돌리고 손을 1px 뒤로. 8배 확대 스크린샷으로 확인.
// ✏️ 수정 포인트: 아바타별로 다르게 하려면 ANCHOR_FIX[상태] 대신 키를 `${아바타}|${상태}`로 늘린다.
export const ANCHOR_FIX = { walk: { hand_r: [-1, 0], rot_r: 45 } };
export function fixAnchor(a, st, fix = ANCHOR_FIX) {
  const f = fix[st]; if (!f || !a) return a;
  return { ...a, hand_r: f.hand_r && a.hand_r ? [a.hand_r[0] + f.hand_r[0], a.hand_r[1] + f.hand_r[1]] : a.hand_r, rot_r: (a.rot_r || 0) + (f.rot_r || 0) };
}
// 대검(s.weapon)은 전용 앵커 + ANCHOR_FIX 없음(앵커 값이 이미 최종값, CONTENT-GREATSWORD.md 1절)
export const finalAnchor = (weapon, a, st) => (weapon === 'greatsword' ? a : fixAnchor(a, st));   // 순수: 대검은 ANCHOR_FIX 없이 앵커 그대로
const anchorAt = (s, frame) => { const fr = (s.weapon === 'greatsword' ? anchorsGS : anchors)[s.av].states[ANCHOR_KEY[s.st] || s.st]; return finalAnchor(s.weapon, fr[Math.min(frame, fr.length - 1)], s.st); };

// 합성 프레임(캐시). s = heroSheetOf 결과(layered), 반환 = 캔버스((cell + 2×PAD)², 셀 원점은 (PAD, PAD)) 또는 null
const cache = new Map();
export const layerCacheSize = () => cache.size;
// weaponOnly = 몸·화살통 없이 손에 든 무기 레이어만(강화 발광용, 같은 좌표계)
export function heroFrameCanvas(s, frame, weapon, flip, weaponOnly = false) {
  const key = layerKey(s.av, s.st, frame, s.layer, flip) + (weaponOnly ? '|w' : '');
  let c = cache.get(key); if (c) return c;
  const body = assetImg(s.id), bm = animMeta(s.id); if (!body || !bm) return null;
  c = document.createElement('canvas'); c.width = c.height = SHEET.cell + PAD * 2;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  if (flip) { g.translate(c.width, 0); g.scale(-1, 1); }                  // 통째 반전: 캔버스 가운데 = 셀 가운데(x=cell/2)
  for (const L of layerPlan(anchorAt(s, frame), weapon, s.layer, grips)) {
    if (weaponOnly && (L.body || L.id === QUIVER)) continue;
    if (L.body) { g.drawImage(body, (frame % bm.frames) * bm.frameW, 0, bm.frameW, bm.frameH, PAD, PAD, SHEET.cell, SHEET.cell); continue; }
    const img = assetImg(L.id), m = animMeta(L.id);
    if (!img || !m) { warnOnce(L.id, '무기 레이어 없음 → 그 레이어 생략'); continue; }
    g.save(); g.translate(PAD + L.at[0], PAD + L.at[1]); g.rotate((L.rot * Math.PI) / 180);
    const inf = layerInfo[L.id], [cw, ch] = inf?.cell || [m.frameW, m.frameH], nf = inf?.frames || m.frames;   // 셀·프레임 수 = 레이어 표(없으면 manifest)
    if (inf?.cell && (cw !== m.frameW || ch !== m.frameH)) warnOnce(L.id + ':cell', `레이어 표 cell ${cw}x${ch} ≠ manifest ${m.frameW}x${m.frameH} → 표 값`);
    const dim = /^weapon_dagger_(g[12]|t1)$/.test(L.id);                    // 12/05 QA2: D·C 단검이 작고 회색이라 안 보임 → 검은 1px 외곽선 + 밝기·채도 올림
    if (dim) { g.filter = 'brightness(0)'; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(img, (L.frame % nf) * cw, 0, cw, ch, -L.grip[0] + dx, -L.grip[1] + dy, cw, ch); g.filter = 'brightness(1.4) saturate(1.3)'; }
    g.drawImage(img, (L.frame % nf) * cw, 0, cw, ch, -L.grip[0], -L.grip[1], cw, ch);
    g.restore();
  }
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);   // ponytail: FIFO 상한, 메모리 문제가 보이면 LRU로
  cache.set(key, c); return c;
}
// 합성 캔버스를 그릴 사각형(논리 px): 발 기준선이 (x, y + SIZE.hero×(1 - footY/cell))에 오게. render.js가 쓴다.
export function heroCanvasRect(x, y) {
  const k = SIZE.hero / SHEET.cell, size = (SHEET.cell + PAD * 2) * k, bottom = y + SIZE.hero * (1 - SHEET.footY / SHEET.cell) + PAD * k;
  return { x: x - size / 2, y: bottom - size, w: size, h: size };
}

// 활 기본 공격 화살 발사 위치: 지금 활 공격 프레임의 화살 그림 중심(arrowCell: 당김 프레임이면 grip~nock_drawn 가운데, 아니면 활 쥠). 레이어가 아니면 null(호출자가 기존 위치).
export function bowMuzzle(state, hero) {
  if (state.weapon !== 'bow') return null;
  const s = heroSheetOf(state, 'bow'); if (!s.layered) return null;
  const m = animMeta(s.id), f = hero.anim?.name === 'bow' && m ? frameIndex(hero.anim.t, m.fps, m.frames, m.loop) : 2;
  const p = arrowCell(anchorAt(s, f), grips[s.layer] || [12, 12], layerInfo[s.layer]?.nock);
  return cellToWorld(p[0], p[1], hero.x, hero.y, hero.face);
}

// 손에 든 무기 위치(필드 논리 좌표): 지금 프레임의 활 쥠(hand_l) 또는 단검 쥠(hand_r). 레이어가 아니면 몸 앞 어림 위치. 강화 이펙트 기준점.
export function weaponPoint(state, hero) {
  const fb = { x: hero.x + (hero.face < 0 ? -10 : 10) * SPR, y: hero.y - 26 * SPR }, name = hero.anim?.name || 'idle', s = heroSheetOf(state, name);
  if (!s.layered) return fb;
  const m = animMeta(s.id), f = m ? frameIndex(hero.anim.t, m.fps, m.frames, m.loop) : 0, a = anchorAt(s, f), p = state.weapon !== 'bow' ? a.hand_r : a.hand_l;
  return p ? cellToWorld(p[0], p[1], hero.x, hero.y, hero.face) : fb;
}
