// main.js — 진입점: 에셋 로드 → 저장 불러오기 → UI → 루프 시작 → 오프라인 보상 팝업. URL에 ?test가 있으면 자체 점검도 실행.
// 한계: window.game은 개발·검증용 핸들. ?dev = 치트 지급(새 게임일 때만, best는 1; ?dev&best=N이면 최고 스테이지 N) + game.resetSave() / game.devBackdate(시간) / game.devWeaponLv(레벨). 탭이 숨겨졌다 60초 넘게 지난 뒤 돌아오면 같은 오프라인 팝업을 띄운다.
// 시작 화면: ?dev·?test가 없으면 프롤로그 랜딩(landing.js) → 튜토리얼(tutui.js). ?dev&tut=1 = 개발 모드에서도 랜딩·튜토리얼을 처음부터 강제 표시.
// 가정: 팝업에서 [받기]를 누르기 전에는 저장하지 않는다(그 전에 닫으면 다음 접속 때 같은 보상을 다시 계산).
import { SAVE, H } from './data.js';
import { loadAssets } from './assets.js';
import { loadLayerData } from './layers.js';
import { newWorld, devGrant, devBest } from './state.js';
import { setupCanvas, draw, fitView } from './render.js';
import { drawOverlay } from './overlay.js';
import { initUI, refreshUI, showOffline, toast } from './ui.js';
import { startLoop, perfSummary } from './loop.js';
import { loadGame, saveGame, blockSaves, hookSaveEvents, devResetSave, devBackdate } from './save.js';
import { calcOffline, applyOffline } from './offline.js';
import { collectDrops } from './drops.js';
import { GRADES } from './data.js';
import { maxItemLevel, parseKey, lootMul } from './items.js';
import { showLanding, landingMode } from './landing.js';
import { initTutorialUI, startTutorial } from './tutui.js';
import { newTutorial } from './tutorial.js';

// 창에 맞춤(웹 전용 16:9): #app(논리 960x540)을 비율 유지 스케일 + 가운데(남는 곳은 body 어두운 여백), 두 캔버스 버퍼를 정수 배율로 다시 만든다. 창 크기·dpr이 바뀔 때마다 즉시.
// 가정: 버퍼가 화면보다 크면(축소) 스무딩 허용, 같거나 작으면(확대) pixelated. 1280x720 미만 창은 스크롤 없이 더 줄어들 뿐이다.
function fit() {
  const v = fitView(innerWidth, innerHeight, window.devicePixelRatio || 1), app = document.getElementById('app');
  app.style.transform = (v.rot ? 'rotate(90deg) ' : '') + `scale(${v.k})`; app.style.left = (v.left + (v.rot ? H * v.k : 0)) + 'px'; app.style.top = v.top + 'px';   // 세로 화면: 90도 회전(오른쪽 위가 원점)
  app.style.setProperty('--px', (1 / v.k).toFixed(3)); app.classList.toggle('small', v.k < 0.9);   // 3차 QA: 작은 화면(세로 폰 회전 배치 등)에서 버튼 최소 변을 화면 24px 이상으로(CSS #app.small)
  for (const id of ['field', 'over']) { const cv = document.getElementById(id); setupCanvas(cv, v.buf); cv.style.imageRendering = v.pixelated ? 'pixelated' : 'auto'; }
  if (window.game) { window.game.view = v; window.game.draw?.(); }                // 버퍼를 다시 만들면 지워지므로 바로 한 번 그린다
}

// 줄어들지 않는 마지막 시각(lastSeen) 이후 경과로 오프라인 보상을 계산해 팝업. 받으면 지급 + 저장. (SPEC 6장)
function offlineCheck(state, world) {
  if (!(state.lastSeen || state.savedAt) || document.getElementById('modal').hidden === false) return;
  const r = calcOffline(Date.now() - (state.lastSeen || state.savedAt), state.stage.current, state.killRate, lootMul(state));
  if (!r) return;
  blockSaves(true);                                                       // 받기 전에는 savedAt을 새로 쓰지 않는다
  showOffline(r, () => { applyOffline(state, r); if (r.got?.length) toast(`장비 ${r.got.length}개 획득 (최고 ${GRADES[Math.max(...r.got)]})`); blockSaves(false); saveGame(state); refreshUI(state, world); });
}

async function boot() {
  fit(); addEventListener('resize', fit);                                 // dpr 변경(브라우저 확대/축소)도 resize로 들어온다
  await Promise.all([loadAssets(), loadLayerData()]);                    // 에셋 + 아바타 앵커·무기 grip(layers.js)
  const q = new URLSearchParams(location.search), dev = q.has('dev');
  if (dev && q.has('reset')) { localStorage.removeItem(SAVE.key); localStorage.removeItem(SAVE.corruptKey); }   // ?dev&reset = 저장 지우고 시작
  const { state, status } = loadGame(), world = newWorld();
  if (dev && status === 'new') devGrant(state, devBest(location.search));   // 개발용 치트: ?dev 이면서 새 게임일 때만. 최고 스테이지는 기본 1, ?dev&best=80 처럼 따로 지정
  window.game = { state, world, perf: () => perfSummary(world) };   // perf = 프레임 시간 요약(loop.js PERF)
  if (dev) Object.assign(window.game, { resetSave: () => devResetSave(), devBackdate: (hours) => devBackdate(state, hours * 3600 * 1000),
    devWeaponLv: (lv) => { const it = state.items[state.equipped.weapon]; if (it) it.level = Math.max(1, Math.min(maxItemLevel(parseKey(state.equipped.weapon).g), lv)); return it?.level; } });   // 무기 강화 이펙트 확인용: 장착 무기 강화 레벨 지정(등급 최대 레벨까지)
  const ctx = document.getElementById('field').getContext('2d'), octx = document.getElementById('over').getContext('2d');   // 버퍼·배율은 fit()이 맞춰 둠(같은 ctx라 resize 후에도 그대로 쓴다)
  initUI(state, world);
  initTutorialUI(state, world);                                           // 사건 구독 + 상단 바 [설정](튜토리얼 다시 보기)
  refreshUI(state, world);
  window.game.draw = () => { draw(ctx, state, world); drawOverlay(octx, world, true); };   // 검증용: 수동 한 프레임 그리기(resize 직후에도 씀)
  window.game.view = fitView(innerWidth, innerHeight, window.devicePixelRatio || 1);
  // 프롤로그 랜딩·튜토리얼: ?dev·?test는 건너뜀(기존 테스트 유지), ?dev&tut=1이면 강제로 처음부터 표시. 랜딩이 끝날 때까지 루프·오프라인 보상은 시작하지 않는다.
  const tutForce = dev && q.get('tut') === '1', intro = tutForce || !(dev || q.has('test'));
  if (tutForce) state.tutorial = newTutorial();
  if (intro) await showLanding(tutForce ? 'prologue' : landingMode(status, state), state);
  startLoop(ctx, state, world, () => refreshUI(state, world), octx);
  if (intro) startTutorial();
  const flushDrops = () => collectDrops(state, world);                   // 숨김·닫기 직전: 필드에 남은 드랍을 즉시 획득(저장보다 먼저 등록 → 먼저 실행)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushDrops(); }); addEventListener('pagehide', flushDrops);
  hookSaveEvents(state);
  if (status === 'corrupt') toast('저장 손상, 새로 시작');
  else if (status === 'ok') offlineCheck(state, world);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') offlineCheck(state, world); });
  if (q.has('test')) (await import('./tests.js')).runTests(true);
}
boot();
