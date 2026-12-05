// loop.js — requestAnimationFrame 루프. 순서: stage → combat → render, UI 갱신은 초당 4회. 프레임 시간으로 이펙트 품질 단계(feel.js FX_QUALITY)를 매 프레임 갱신. (SPEC 3장)
// ✏️ 수정 포인트: DT_MAX(프레임 최대 간격), UI_HZ(UI 갱신 횟수). 저장 주기는 data.js SAVE.everySec.
// 한계: 프레임 안 예외는 삼키고 첫 1번만 콘솔에 남긴다(데이터가 계속 틀리면 그 부분만 매 프레임 실패할 수 있음).
//        자동 저장은 게임 시간(dt) 기준이라 탭이 숨겨져 루프가 멈추면 저장도 멈춘다(숨김 시점 저장은 save.js 이벤트가 담당).
import { updateStage } from './stage.js';
import { updateCombat } from './combat.js';
import { draw } from './render.js';
import { drawOverlay } from './overlay.js';
import { updatePet } from './pets.js';
import { saveGame } from './save.js';
import { SAVE } from './data.js';
import { FX_QUALITY, stepQuality } from './feel.js';
import { auraStats } from './effects.js';

// 프레임 시간 측정(12/05 백로그 3): 브라우저 rAF 간격(ms)과 한 프레임 작업 시간(update+draw, ms)을 PERF.n개 링 버퍼에 쌓는다.
// URL에 ?perf 또는 ?dev가 있으면 PERF.logSec초마다 콘솔에 [perf] 평균·p95·최대·이펙트 수를 남긴다. window.game.perf()로 언제든 요약을 얻는다(main.js).
// ✏️ 수정 포인트: PERF.n(표본 수), PERF.logSec(로그 간격)
export const PERF = { n: 600, logSec: 5, gap: [], work: [], i: 0 };
const pct = (a, q) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * q))] : 0; };
export function perfSummary(world) {
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), r1 = (v) => Math.round(v * 100) / 100;
  return { frames: PERF.gap.length, gapAvg: r1(avg(PERF.gap)), gapP95: r1(pct(PERF.gap, 0.95)), gapMax: r1(Math.max(0, ...PERF.gap)), fps: r1(1000 / (avg(PERF.gap) || 16.7)),
    workAvg: r1(avg(PERF.work)), workP95: r1(pct(PERF.work, 0.95)), workMax: r1(Math.max(0, ...PERF.work)), quality: FX_QUALITY.level,
    sheets: world?.sheets.length, particles: world?.particles.length, wfxParts: world?.wfx.parts.length, dots: world?.wfx.dots.length, auraRecompose: auraStats.recompose };
}
const perfLog = typeof location !== 'undefined' && /[?&](perf|dev)\b/.test(location.search);

const DT_MAX = 0.1, UI_HZ = 4;
export const modalOpen = () => typeof document !== 'undefined' && document.getElementById('modal')?.hidden === false;

export function startLoop(ctx, state, world, onUi, octx) {
  let last = performance.now(), uiAcc = 1, saveAcc = 0;
  let warned = false, logAcc = 0;
  function frame(now) {
    requestAnimationFrame(frame);                                         // 예약을 맨 앞에: 아래에서 예외가 나도 루프는 계속 돈다
    try {
    const dt = Math.max(0, Math.min(DT_MAX, (now - last) / 1000));      // 첫 프레임은 rAF 시각이 performance.now()보다 이를 수 있어 음수 → 0(애니 시간이 음수가 되면 프레임 번호가 -1)
    stepQuality(FX_QUALITY, now - last);
    const t0 = performance.now(), gap = now - last;                                  // 느려지면 blur·잔상 자동 끔(high → low)
    last = now;
    if (!modalOpen() && !world.vaultResult) {   // 3차 QA N9: 던전 결과가 뜨기 전 한 프레임도 필드를 돌리지 않는다
                                                   // 12/05 QA2 N9: 설정·오프라인 팝업이 떠 있는 동안은 전투 일시정지(그리기·UI 갱신은 계속)
      updateStage(state, world, dt);
      updateCombat(state, world, dt);
      updatePet(state, world, dt);
    }
    draw(ctx, state, world);
    if (octx) drawOverlay(octx, world);
    PERF.gap[PERF.i] = gap; PERF.work[PERF.i] = performance.now() - t0; PERF.i = (PERF.i + 1) % PERF.n;
    if (perfLog && (logAcc += dt) >= PERF.logSec) { logAcc = 0; console.log('[perf]', JSON.stringify(perfSummary(world))); }
    saveAcc += dt; if (saveAcc >= SAVE.everySec) { saveAcc = 0; saveGame(state); }
    uiAcc += dt;
    if (world.vaultResult) uiAcc = 1;                                       // 결과 창을 바로 띄운다(4Hz 대기 중 필드가 다시 시작되는 것처럼 보이던 문제)
    if (uiAcc >= 1 / UI_HZ) { uiAcc = 0; onUi(); }
    } catch (e) { if (!warned) { warned = true; console.error('[loop] 프레임 오류(이후 같은 오류는 생략)', e); } }   // 한 번만 기록
  }
  requestAnimationFrame(frame);
}
