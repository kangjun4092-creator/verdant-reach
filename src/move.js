// move.js — Rine 이동 판단용 순수 함수(위협 벡터·후퇴 방향·벽 우회·접근/정지·스텝 궤도(원호 arcStep, F2: 위/아래 포함 2차원)·영역 클램프). 상태를 바꾸지 않는다. 쓰는 곳은 combat.js. 수치는 data.js(KITE_*, DASH_SPEED, STRAFE, RETREAT, WALL_MARGIN).
// ✏️ 수정 포인트: 수치는 전부 data.js. 여기엔 방향 계산만 있다.
// 한계: 위협은 "지금 위치"만 보고 정한다(적의 다음 위치 예측·경로 탐색 없음). 모서리에서 양쪽이 막히면 더 넓은 쪽 벽을 따라 달린다. 좌표는 개체 그림 중심 기준(발은 +6px).
// 가정: 후퇴 방향은 반경 안 적마다 (Rine - 적) 단위벡터 × (1 - 거리/반경) 가중합의 방향(가까운 적일수록 강하게 밀어냄).
import { HERO_ZONE, KITE_AVG, KITE_DIST, KITE_DIST_BOSS, KITE_HYST, WALL_MARGIN, WALL_ROOM, SIZE, SHEET } from './data.js';

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-6 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
export const footOf = (h) => ({ x: h.x, y: h.y + SIZE.hero * (1 - SHEET.footY / SHEET.cell) });   // Rine 발 위치(시트 기준선)
export const kiteDist = (e) => (e.boss ? KITE_DIST_BOSS : KITE_DIST);

// 활동 반경 안으로 자른다(제자리 수정 + 반환).
export const clampTo = (o, z = HERO_ZONE) => { o.x = Math.min(z.x1, Math.max(z.x0, o.x)); o.y = Math.min(z.y1, Math.max(z.y0, o.y)); return o; };

// 위험 거리 안에 적이 있는가. was(이미 후퇴 중)이면 KITE_HYST만큼 더 멀리까지 계속 후퇴(떨림 방지).
export const inDanger = (p, enemies, was = false) => enemies.some((e) => dist(p, e) < kiteDist(e) + (was ? KITE_HYST : 0));

// 위협 벡터의 반대 방향(단위벡터, 위협이 없거나 서로 상쇄되면 0).
export function threatDir(p, enemies, extra = 0) {
  let x = 0, y = 0;
  for (const e of enemies) {
    const R = kiteDist(e) + extra, d = dist(p, e);
    if (d >= R) continue;
    const u = d > 1e-6 ? { x: (p.x - e.x) / d, y: (p.y - e.y) / d } : { x: 0, y: 1 }, k = 1 - d / R;   // 겹쳤으면 아래로
    x += u.x * k; y += u.y * k;
  }
  return unit(x, y);
}

// 벽 우회: 활동 반경 가장자리(margin 안)에서 벽 쪽으로 향하는 성분을 지우고, 벽을 따라 미끄러진다(모서리까지 WALL_ROOM 안이면 더 여유 있는 쪽으로). 모서리면 남은 길이가 긴 벽을 따라 달린다.
export function wallSlide(p, dir, z = HERO_ZONE, margin = WALL_MARGIN, hold = null) {
  if (!dir.x && !dir.y) return dir;
  const bx = (p.x - z.x0 < margin && dir.x < 0) ? -1 : (z.x1 - p.x < margin && dir.x > 0) ? 1 : 0;   // 막힌 가로 벽(-1 왼쪽, 1 오른쪽)
  const by = (p.y - z.y0 < margin && dir.y < 0) ? -1 : (z.y1 - p.y < margin && dir.y > 0) ? 1 : 0;
  if (!bx && !by) return dir;
  const roomOf = (v, lo, hi, s) => (s > 0 ? hi - v : v - lo);                      // v에서 s방향으로 남은 길이
  const best = (v, lo, hi) => (v - lo < hi - v ? 1 : -1);                           // 더 여유 있는 방향
  let x = bx ? 0 : dir.x, y = by ? 0 : dir.y;
  if (bx && by) { if (Math.max(z.x1 - p.x, p.x - z.x0) >= Math.max(z.y1 - p.y, p.y - z.y0)) x = best(p.x, z.x0, z.x1); else y = best(p.y, z.y0, z.y1); }   // 모서리: 남은 길이가 긴 벽을 따라
  else if (bx) { if (hold && hold.y && roomOf(p.y, z.y0, z.y1, hold.y) >= WALL_ROOM / 2) y = Math.sign(hold.y); else if (Math.abs(y) < 0.35 || roomOf(p.y, z.y0, z.y1, y) < WALL_ROOM) y = best(p.y, z.y0, z.y1); }   // 벽을 따라 가던 쪽이 모서리에 가까우면 반대쪽(더 긴 쪽)으로 되돌아 달림(떨림 방지)
  else if (hold && hold.x && roomOf(p.x, z.x0, z.x1, hold.x) >= WALL_ROOM / 2) x = Math.sign(hold.x);
  else if (Math.abs(x) < 0.35 || roomOf(p.x, z.x0, z.x1, x) < WALL_ROOM) x = best(p.x, z.x0, z.x1);
  return unit(x, y);
}

// 후퇴 방향 = 위협의 반대 + 벽 우회
// hold = 직전 프레임 후퇴 방향(벽을 따라 가던 쪽을 유지해 좌우로 떨리지 않게)
export const fleeDir = (p, enemies, z = HERO_ZONE, extra = 0, hold = null) => wallSlide(p, threatDir(p, enemies, extra), z, WALL_MARGIN, hold);

// 활 카이팅 방향(12/05 QA 활: 벽·UI 근처로 몰려 근접전): 16방향 후보마다 look px 앞 지점(활동 반경 안으로 자름)에서
//   점수 = 가장 가까운 적까지 거리 + KITE_AVG × 모든 적까지 평균 거리(최대 220, 12/05 QA2 활 S17·S22: 한쪽만 보고 도망치다 반대편 무리에 몰림) − 가장자리 벌점(가장자리까지 edge px 안이면 모자란 만큼 × 1.5) + 직전 방향 유지 보너스(떨림 방지).
//   가장 높은 방향(단위벡터). 위협이 없으면 fleeDir과 같은 결과(0). 순수 함수.
// 한계: 적의 다음 위치는 예측하지 않는다(지금 위치 기준). ✏️ look·edge·keep
export function kiteDir(p, enemies, z = HERO_ZONE, hold = null, look = 60, edge = 46, keep = 8) {
  if (!inDanger(p, enemies, true)) return { x: 0, y: 0 };
  let best = null, bs = -Infinity;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, u = { x: Math.cos(a), y: Math.sin(a) }, q = clampTo({ x: p.x + u.x * look, y: p.y + u.y * look }, z);
    const near = Math.min(...enemies.map((e) => dist(q, e))), avg = enemies.reduce((a, e) => a + Math.min(dist(q, e), 220), 0) / enemies.length, ed = Math.min(q.x - z.x0, z.x1 - q.x, q.y - z.y0, z.y1 - q.y);
    const sc = near + KITE_AVG * avg - Math.max(0, edge - ed) * 1.5 + (hold ? keep * (u.x * hold.x + u.y * hold.y) : 0) - (Math.hypot(q.x - p.x, q.y - p.y) < look * 0.3 ? 40 : 0);   // 막혀서 거의 못 가는 방향 벌점
    if (sc > bs) { bs = sc; best = u; }
  }
  return best;
}

// 접근 한 걸음의 길이: 사거리 안이면 0(정지), 밖이면 사거리에 닿을 만큼만(넘어가지 않게).
export const approachStep = (d, range, speed, dt) => (d > range ? Math.min(speed * dt, d - range + 0.5) : 0);

// 타깃 주변 원을 따라 side(+1/-1)쪽으로 speed*dt만큼 도는 새 위치. 타깃과의 거리는 그대로라 사거리를 벗어나지 않는다.
export function orbit(p, t, side, speed, dt) {
  const dx = p.x - t.x, dy = p.y - t.y, r = Math.hypot(dx, dy);
  if (r < 1e-6) return { x: p.x, y: p.y };
  const a = side * (speed * dt) / r, c = Math.cos(a), s = Math.sin(a);
  return { x: t.x + dx * c - dy * s, y: t.y + dx * s + dy * c };
}
// 단검 스텝(F2): 원호(접선) 방향으로 한 걸음. 활동 반경 밖으로 나가게 되면 반대쪽으로 돈다(벽에 붙어 가로로만 미끄러지지 않게). 반환 { x, y, side(실제로 돈 쪽) }.
export function arcStep(p, t, side, speed, dt, z = HERO_ZONE) {
  const out = (q) => q.x < z.x0 || q.x > z.x1 || q.y < z.y0 || q.y > z.y1;
  let q = orbit(p, t, side, speed, dt);
  if (out(q)) { const r = orbit(p, t, -side, speed, dt); if (!out(r)) return { ...r, side: -side }; }
  return { ...q, side };
}
