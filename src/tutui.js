// tutui.js — 튜토리얼 화면: 대상 UI 펄스 테두리(.thl) + 화살표 말풍선(.tbub: 진행 n/N·제목·설명·[다음]·[건너뛰기]), 단계 시작 보급, 완료·건너뛰기 저장. 규칙은 tutorial.js(순수).
// 상단 바 [설정] 버튼(⚙ 도트 아이콘) → 설정 창: [튜토리얼 다시 보기]. 튜토리얼 중에도 게임 루프·전투는 그대로 돈다.
// 갱신: UI 사건(ui.js onUiEvent) 때 즉시 + 0.2초마다(처치 수·패널 위치 변화). 모달·소환 연출·랜딩 중엔 숨김.
// 한계: 대상 위치는 #app 배율(transform)을 나눠 논리 px로 계산. 대상이 화면에 없으면(패널이 닫혀 있는 등) 말풍선만 위 가운데.
import { tutActive, tutAdvance, tutNext, tutSkip, tutRestart, tutTargets, tutGift, tutLabel, placeBubble, TUT_STEPS, TUT_KILLS } from './tutorial.js';
import { onUiEvent, uiView, toast, refreshUI } from './ui.js';
import { saveGame } from './save.js';
import { spawnDrops } from './drops.js';
import { parseKey } from './items.js';
import { KO, formatNum } from './i18n.js';
import { DEATH } from './data.js';
import { logicalRect } from './render.js';

const $ = (id) => document.getElementById(id);
let S = null, Wd = null, timer = 0;
const rt = { step: -1, kills: 0, lastK: 0, best0: 0, t0: 0, pend: null };   // t0 = 단계 표시 시각(ms, minSec용), pend = 최소 표시 시간 중에 온 사건(나중에 다시 넘김)                     // 저장 안 하는 진행 보조값(단계마다 다시 시작)

export { logicalRect };
const visible = (el) => !!el && el.getClientRects().length > 0 && !el.closest('[hidden]');
// 후보 셀렉터 중 화면에 보이는 첫 요소
export const pickTarget = (sels) => { for (const s of sels) { const el = document.querySelector(s); if (visible(el)) return el; } return null; };

function ensureDom() {
  if ($('tut')) return;
  $('ui').insertAdjacentHTML('beforeend', '<div id="tut" hidden><div class="thl"></div><div class="tbub"><i class="tar"></i><div class="thd"><b class="tn"></b><span class="tt"></span></div><p class="tx"></p>'
    + '<div class="tbt"><button data-t="skip" title="튜토리얼 끝내기(설정에서 다시 볼 수 있음)">건너뛰기</button><button data-t="next" class="tnx">다음 ▶</button></div></div></div>');
  $('tut').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b || !S) return; if (b.dataset.t === 'skip') { S.tutorial = tutSkip(S.tutorial); finish(true); } else { S.tutorial = tutNext(S.tutorial); update(); } saveGame(S); };
}

// 하이라이트·말풍선을 대상 위로(DOM). tests.js가 직접 부를 수 있게 export: el = 대상(없으면 null)
// 패널 안 대상: 말풍선은 패널 전체를 피해(보통 패널 왼쪽) 놓고 화살표만 대상 높이로 → 패널 내용을 가리지 않는다.
export function placeTutorial(el, others = []) {
  const thl = document.querySelector('#tut .thl'), bub = document.querySelector('#tut .tbub');
  const t = el ? logicalRect(el) : null, P = 4, sh = el && el.closest('#sheet');
  thl.hidden = !t;
  if (t) Object.assign(thl.style, { left: t.x - P + 'px', top: t.y - P + 'px', width: t.w + P * 2 + 'px', height: t.h + P * 2 + 'px' });
  const avoid = sh ? logicalRect(sh) : t && { x: t.x - P, y: t.y - P, w: t.w + P * 2, h: t.h + P * 2 };
  const p = placeBubble(avoid, bub.offsetWidth, bub.offsetHeight, 960, 540, 14, 6, others);
  if (sh && (p.side === 'left' || p.side === 'right')) p.arrow = Math.max(14, Math.min(bub.offsetHeight - 14, Math.round(t.y + t.h / 2 - p.y)));
  else if (sh && (p.side === 'above' || p.side === 'below')) p.arrow = Math.max(16, Math.min(bub.offsetWidth - 16, Math.round(t.x + t.w / 2 - p.x)));
  Object.assign(bub.style, { left: p.x + 'px', top: p.y + 'px' }); bub.dataset.side = p.side; bub.style.setProperty('--ar', p.arrow + 'px');
  return p;
}

function enterStep() {
  const t = S.tutorial, st = TUT_STEPS[t.step]; rt.step = t.step; rt.kills = 0; rt.lastK = S.stage.kills; rt.best0 = S.stage.best;
  const bub = document.querySelector('#tut .tbub');
  bub.querySelector('.tn').textContent = tutLabel(t); bub.querySelector('.tt').textContent = st.title; bub.querySelector('.tx').textContent = st.text;
  bub.querySelector('.tnx').textContent = t.step === TUT_STEPS.length - 1 ? '완료 ✔' : '다음 ▶';
  bub.querySelector('.tnx').hidden = !!st.wait; rt.t0 = performance.now(); rt.pend = null;   // 대기형 단계(처치 3)는 [다음] 숨김 — 조건이 차면 자동으로 넘어감(12/05 QA 8)
  if (st.gift) {
    const g = tutGift(t, S, st.gift), h = Wd.hero, msg = [g.gems && `${KO.ui.gem} +${formatNum(g.gems)}`, g.stones && `${KO.ui.stone} +${formatNum(g.stones)}`, g.gold && `${KO.ui.gold} +${formatNum(g.gold)}`].filter(Boolean);
    if (g.drop) spawnDrops(S, Wd, [{ kind: 'equip', key: g.drop, g: parseKey(g.drop).g }], h.x + 60, h.y - 10);   // 줍기 연출: 리네 옆에 떨어져 날아온다
    if (msg.length) toast('튜토리얼 보급: ' + msg.join(' · '));
    saveGame(S); refreshUI(S, Wd);
  }
}
function finish(skipped) {
  clearInterval(timer); timer = 0; rt.step = -1; $('tut').hidden = true;
  toast(skipped ? '튜토리얼 건너뜀 · 설정에서 다시 보기' : '튜토리얼 완료! 자유롭게 사냥하세요');
}

// 한 번 갱신: 사건(ev)으로 진행 판정 → 단계가 바뀌면 문구·보급 → 위치
export function update(ev = null) {
  if (!S || !$('tut')) return;
  if (!tutActive(S.tutorial)) { if (rt.step >= 0) { saveGame(S); finish(false); } return; }
  const k = S.stage.kills; if (k > rt.lastK) rt.kills += k - rt.lastK; rt.lastK = k;
  if (rt.step === S.tutorial.step) {
    if (ev) rt.pend = ev;
    const r = tutAdvance(S.tutorial, { ev: ev || rt.pend, kills: rt.kills, inBoss: S.stage.inBoss || !!Wd.boss, best: S.stage.best, best0: rt.best0, age: (performance.now() - rt.t0) / 1000 });
    if (r.advanced) { S.tutorial = r.t; saveGame(S); if (!tutActive(S.tutorial)) { finish(false); return; } }
  }
  if (rt.step !== S.tutorial.step) enterStep();
  if (TUT_STEPS[S.tutorial.step]?.wait) { const tx = document.querySelector('#tut .tx'), v = `${TUT_STEPS[S.tutorial.step].text} (${Math.min(rt.kills, TUT_KILLS)}/${TUT_KILLS})`; if (tx.textContent !== v) tx.textContent = v; }
  const box = $('tut'), hide = !$('modal').hidden || !!Wd.summonFx || !!$('landing');
  box.hidden = hide; if (hide) return;
  const v = uiView(), ch = $('challenge');
  const el = pickTarget(tutTargets(S.tutorial, S, { tab: v.tab, sum: v.sum, invKey: v.invKey, challenge: !!ch && !ch.hidden && !ch.disabled }));
  if (el && el !== rt.el) scrollIntoBody(el);                               // 대상이 새로 바뀔 때만(사용자 스크롤과 다투지 않게)
  const h = Wd.hero, b = Wd.boss, bs = b && (b.size || 128), others = [{ x: h.x - 24, y: h.y - 42, w: 48, h: 58 }, ...(b ? [{ x: b.x - bs / 2, y: b.y - bs, w: bs, h: bs + 12 }] : [])];   // 12/05 QA 4: Rine·보스를 가리지 않게
  const sh = $('sheet'); if (sh && !sh.hidden && !(el && sh.contains(el))) others.push(logicalRect(sh));   // 12/05 QA2: 패널 밖 대상(6단계 등)의 말풍선이 열린 패널(소환 카드)을 가리지 않게
  rt.el = el; placeTutorial(el, others);
}
// 패널 본문 안 대상이 고정 머리(.invtop)·고정 바닥 상세(.idetail)에 가려지거나 밖에 있으면 본문을 굴려 가운데로(#app 배율 보정)
function scrollIntoBody(el) {
  const sb = $('sheetbody'), body = sb && (sb.querySelector('.invscroll') || sb); if (!body || !body.contains(el) || el.closest('.invtop, .idetail')) return;
  const b = logicalRect(body), r = logicalRect(el), lh = (q) => { const e = body.querySelector(q); return e ? logicalRect(e).h : 0; };
  const top = b.y + lh('.invtop'), bot = b.y + b.h;                       // 상세(.idetail)는 스크롤 칸 밖이라 빼지 않는다
  if (r.y >= top && r.y + r.h <= bot) return;
  body.scrollTop += r.y - (top + bot - r.h) / 2;
}

// 시작(튜토리얼이 진행 중일 때만 화면을 띄움). main.js가 랜딩 뒤에 부른다.
export function startTutorial() {
  if (!S || !tutActive(S.tutorial)) return;
  ensureDom(); rt.step = -1; update();
  if (!timer) timer = setInterval(() => update(), 200);
}

// 한 번만: 사건 구독 + 상단 바 [설정] 버튼(설정 창 → 튜토리얼 다시 보기)
export function initTutorialUI(state, world) {
  S = state; Wd = world; ensureDom();
  onUiEvent((ev) => { if (timer) update(ev); });
  const gear = '<svg viewBox="0 0 8 8" width="16" height="16" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true"><path d="M3 0h2v1h1v1h1v1h1v2H7v1H6v1H5v1H3V7H2V6H1V5H0V3h1V2h1V1h1zM3 3v2h2V3z"/></svg>';
  $('top').querySelector('.r').insertAdjacentHTML('afterbegin', `<button id="setbtn" title="설정">${gear}</button>`);
  $('setbtn').onclick = () => openSettings();
}
export function openSettings() {
  const m = $('modal'); m.hidden = false;
  m.innerHTML = `<div class="box"><h3>설정</h3>`
    + `<label><input type="checkbox" id="optretreat"${S.autoRetreat !== false ? ' checked' : ''}>연속 ${DEATH.streak}번 쓰러지면 이전 스테이지로 자동 후퇴</label>`
    + `<label><input type="checkbox" id="optdmg"${S.showDmg !== false ? ' checked' : ''}>피해 숫자 표시</label>`
    + `<div class="sub" style="margin-top:10px">보물 던전(왼쪽 [던전] 버튼): 보스만 연속 5층, 입장권은 하루 3장(자정 초기화)이에요.</div>`
    + `<div class="sub" style="margin-top:10px">처음 안내를 다시 보고 싶으면 아래 버튼을 누르세요. 전투는 그대로 계속됩니다.</div>`
    + `<button class="act sec" id="tutagain">튜토리얼 다시 보기</button><button class="act" id="mok">닫기</button></div>`;
  $('optretreat').onchange = (e) => { S.autoRetreat = e.target.checked; saveGame(S); };   // 12/05 QA 16: 설정 항목 추가
  $('optdmg').onchange = (e) => { S.showDmg = e.target.checked; saveGame(S); };
  const close = () => { m.hidden = true; m.innerHTML = ''; };
  $('mok').onclick = close;
  $('tutagain').onclick = () => { close(); S.tutorial = tutRestart(S.tutorial); saveGame(S); startTutorial(); };
}
