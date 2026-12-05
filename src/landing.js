// landing.js — 시작 화면(프롤로그 랜딩). 첫 실행(저장 없음·튜토리얼 미완료) = 프롤로그 3컷(타이핑 글자 + 기존 타일·소품·캐릭터 시트로 그린 도트 장면) → 타이틀 로고 + [게임 시작하기].
// 저장이 있고 튜토리얼을 끝냈으면 프롤로그 없이 타이틀 + [이어하기](다시 보기 없음). Enter·Space = 글자 다 보이기 → 다음 컷 → 시작, [건너뛰기] = 바로 타이틀.
// 로고: design/export/pixel/title_logo.png(sprite-gen logo로 생성). 못 불러오면 코드로 그린 도트 글자(작은 캔버스에 글자 → 정수배 확대 + 외곽선).
// ✏️ 수정 포인트: PROLOGUE(컷 문구·장면), TYPE_MS(글자 속도), LOGO_FILE.
// 한계: 장면은 매 프레임 다시 그린다(랜딩 동안만, 게임 루프는 아직 시작 전). 장면 소품·몬스터 배치는 손으로 정한 좌표.
import { W, H, SIZE } from './data.js';
import { setupCanvas } from './render.js';
import { fillTile, drawSprite, animMeta, hasAsset } from './assets.js';
import { drawDetails, drawVignette, stageProps, drawProp } from './maplayer.js';
import { stageLayout } from './mapgen.js';
import { heroSheetOf, heroFrameCanvas, heroCanvasRect } from './layers.js';
import { frameIndex } from './anim.js';

export const LOGO_FILE = 'design/export/pixel/title_logo.png';
export const TYPE_MS = 38;                                                // ✏️ 한 글자 나오는 간격(ms)
// ✏️ 수정 포인트: 프롤로그 문구(2~3문장)·장면 종류(wither 시드는 숲 / threat 깨어난 짐승 / hunter 리네 출발)
export const PROLOGUE = [
  { scene: 'wither', text: '한때 푸르렀던 숲이 시들어 간다. 잎은 잿빛으로 말라 떨어지고, 맑던 샘도 하나둘 말라 버렸다.' },
  { scene: 'threat', text: '숲의 심장이 희미해지자 그늘 속에서 낯선 짐승들이 깨어났다. 마을로 이어지는 길마저 끊겼다.' },
  { scene: 'hunter', text: '어린 사냥꾼 리네는 활을 메고 길을 나선다. 잃어버린 초록의 땅, 푸른 경계 — 버던트 리치를 되찾기 위해.' },
];
// 랜딩 종류(순수): 저장이 정상이고 튜토리얼을 끝냈으면 'continue'(이어하기), 아니면 'prologue'
export const landingMode = (status, state) => (status === 'ok' && state?.tutorial?.done ? 'continue' : 'prologue');
// 타이핑 글자 수(순수): 경과 ms → 보일 글자 수
export const typedCount = (text, ms, per = TYPE_MS) => Math.min(text.length, Math.max(0, Math.floor(ms / per)));

// ---- 장면 그리기(논리 960x540) ----
const sceneStage = { wither: 1, threat: 61, hunter: 1, title: 1 };
function pixelRain(ctx, t, n, color, seed, fall) {                       // 떨어지는 잎·포자: 정해진 난수열(깜빡임 없이 매 프레임 같은 자리 규칙)
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const r = Math.sin((i + 1) * 12.9898 + seed) * 43758.5453, u = r - Math.floor(r), v = (u * 7.31) % 1;
    const x = (u * W + Math.sin(t * 0.8 + i) * 18) % W, y = ((v * H + t * fall * (0.6 + u)) % (H + 20)) - 10, s = 2 + (i % 3);
    ctx.fillRect(Math.round(x), Math.round(y), s * 2, s);
  }
}
function heroAt(ctx, state, name, t, x, y, k, flip = false) {           // 리네(선택 아바타 + 무기 레이어 합성) k배 크게
  const hs = heroSheetOf(state, name), m = animMeta(hs.id); if (!m) return;
  const f = frameIndex(t, m.fps, m.frames, true);
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y);
  const cv = hs.layered && heroFrameCanvas(hs, f, state.weapon, flip);
  if (cv) { const r = heroCanvasRect(x, y); ctx.drawImage(cv, r.x, r.y, r.w, r.h); } else drawSprite(ctx, hs.id, f, x, y, SIZE.hero, { flip });
  ctx.restore();
}
function mon(ctx, id, t, x, y, h, flip, filter) {
  const wid = hasAsset(id + '_walk') ? id + '_walk' : id, m = animMeta(wid);
  drawSprite(ctx, wid, m ? frameIndex(t, m.fps || 8, m.frames, true) : 0, x, y, h, { flip, filter });
}
export function drawScene(ctx, scene, t, state) {
  const st = sceneStage[scene] || 1, ch = stageLayout(st).ch;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.filter = scene === 'wither' ? 'saturate(0.25) sepia(0.45) brightness(0.72)' : scene === 'threat' ? 'saturate(0.6) brightness(0.5) hue-rotate(-15deg)' : 'none';
  fillTile(ctx, 'tile_ch' + (ch + 1), W, H, stageLayout(st)); drawDetails(ctx, st);
  for (const p of stageProps(st)) drawProp(ctx, 'props_ch' + (ch + 1), p);
  ctx.filter = 'none';
  if (scene === 'wither') {
    ctx.fillStyle = 'rgba(40,28,20,0.35)'; ctx.fillRect(0, 0, W, H);
    pixelRain(ctx, t, 36, '#A0703A', 1, 40); pixelRain(ctx, t, 18, '#6B5A3A', 7, 28);
  } else if (scene === 'threat') {
    const boss = hasAsset('boss_gloomcap') ? 'boss_gloomcap' : 'boss_mossback';
    drawSprite(ctx, boss, Math.floor(t * 4), 720, 300, 256, { filter: 'brightness(0.25)', alpha: 0.85 });   // 뒤쪽 거대한 그림자
    const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 560); g.addColorStop(0, 'rgba(120,20,30,0)'); g.addColorStop(1, 'rgba(70,10,20,0.55)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const walk = (i) => 880 - ((t * 38 + i * 90) % 420);
    [['mon_murkshroom', 390], ['mon_duskmoth', 330], ['mon_reedsnap', 440], ['mon_glubby', 360]].forEach(([id, y], i) => mon(ctx, id, t + i * 0.2, walk(i) - i * 40, y, 72, true));
    pixelRain(ctx, t, 24, 'rgba(190,120,255,0.7)', 3, -18);               // 위로 떠오르는 보랏빛 포자
  } else {
    const sun = ctx.createRadialGradient(820, 40, 10, 820, 40, 520); sun.addColorStop(0, `rgba(255,250,200,${scene === 'title' ? 0.3 : 0.5})`); sun.addColorStop(1, 'rgba(255,250,200,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    const title = scene === 'title', x = title ? 170 : 260 + Math.min(1, t / 3) * 140, y = title ? 470 : 360;   // 컷 3 = 오른쪽으로 걸어 나간다(3초) → 멈춤, 타이틀 = 왼쪽 아래에 서 있음(로고·버튼을 가리지 않게)
    if (hasAsset('pet_pip_walk')) mon(ctx, 'pet_pip', t, x - 80, y + 12, 48, false);
    heroAt(ctx, state, !title && t < 3 ? 'walk' : 'idle', t, x, y, title ? 3 : 2.5);
    pixelRain(ctx, t, 20, 'rgba(182,255,59,0.8)', 5, -12);                // 초록 반딧불
  }
  drawVignette(ctx, st);
  ctx.restore();
}

// ---- DOM ----
// 랜딩 요소를 만든다(테스트도 씀). mode = 'prologue' | 'continue'. 반환 = 루트 요소(아직 문서에 안 붙임)
export function buildLanding(mode) {
  const el = document.createElement('div'); el.id = 'landing'; el.dataset.mode = mode;
  el.innerHTML = `<canvas id="landcv"></canvas><div class="lshade"></div>`
    + `<div class="llogo"><img alt="버던트 리치 Verdant Reach" src="${LOGO_FILE}" draggable="false"></div>`
    + `<div class="lcut" hidden><p class="ltxt"></p><span class="lnext">▼ <kbd>Enter</kbd></span><span class="ldots"></span></div>`
    + `<div class="ltitle" hidden><button id="lstart" class="lbig">${mode === 'continue' ? '이어하기' : '게임 시작하기'}</button><small><kbd>Enter</kbd> / <kbd>Space</kbd></small></div>`
    + `<button id="lskip" class="lskip"${mode === 'continue' ? ' hidden' : ''}>건너뛰기 ▶▶</button>`;
  el.querySelector('.llogo img').onerror = (e) => { e.target.replaceWith(codeLogo()); };   // 로고 파일 없음 → 코드 도트 글자
  return el;
}
// 코드 도트 로고(폴백): 작은 캔버스에 글자를 그리고 알파를 0/255로 자른 뒤 외곽선 → CSS로 정수배 확대(pixelated)
export function codeLogo() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 160; c.height = 44; c.className = 'lcode';
  g.font = '900 22px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#B6FF3B'; g.fillText('Verdant Reach', 80, 2);
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#E8FFB0'; g.fillText('버던트 리치', 80, 28);
  const d = g.getImageData(0, 0, 160, 44), a = d.data, o = new Uint8ClampedArray(a);
  for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 110 ? 255 : 0;
  for (let y = 0; y < 44; y++) for (let x = 0; x < 160; x++) {           // 1px 먹색 외곽선
    const i = (y * 160 + x) * 4; if (a[i + 3]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < 160 && Y < 44 && o[(Y * 160 + X) * 4 + 3] > 110; })) { a[i] = 26; a[i + 1] = 28; a[i + 2] = 44; a[i + 3] = 255; }
  }
  g.putImageData(d, 0, 0); return c;
}

// 랜딩을 띄우고 [게임 시작하기]/[이어하기]를 누를 때 끝나는 Promise.
export function showLanding(mode, state) {
  return new Promise((resolve) => {
    const app = document.getElementById('app'), el = buildLanding(mode); app.appendChild(el);
    const ctx = setupCanvas(el.querySelector('#landcv'), 2), q = (s) => el.querySelector(s);
    let cut = mode === 'continue' ? PROLOGUE.length : 0, t0 = performance.now(), sceneT0 = t0, done = false, raf = 0;
    const show = () => {
      const title = cut >= PROLOGUE.length;
      q('.lcut').hidden = title; q('.ltitle').hidden = !title; q('.llogo').classList.toggle('on', title); q('#lskip').hidden = title;
      if (!title) q('.ldots').innerHTML = PROLOGUE.map((_, i) => `<i class="${i === cut ? 'on' : ''}"></i>`).join('');
      else q('#lstart').focus({ preventScroll: true });
      t0 = performance.now();
    };
    const typing = () => cut < PROLOGUE.length && typedCount(PROLOGUE[cut].text, performance.now() - t0) < PROLOGUE[cut].text.length;
    const advance = () => {
      if (done) return;
      if (cut >= PROLOGUE.length) return finish();
      if (typing()) { t0 = -1e9; return; }                                  // 타이핑 중 = 글자 다 보이기
      cut++; if (cut < PROLOGUE.length) sceneT0 = performance.now(); show();
    };
    const skip = () => { if (cut < PROLOGUE.length) { cut = PROLOGUE.length; show(); } };
    const finish = () => {
      done = true; cancelAnimationFrame(raf); removeEventListener('keydown', key, true);
      el.classList.add('out'); setTimeout(() => el.remove(), 350); resolve();
    };
    const key = (e) => {                                                     // 랜딩 동안 게임 단축키를 막는다(캡처 단계에서 가로챔)
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') { e.preventDefault(); advance(); }
      else if (e.code === 'Escape') skip();
    };
    addEventListener('keydown', key, true);
    el.onclick = (e) => { if (e.target.closest('#lskip')) skip(); else if (e.target.closest('#lstart')) finish(); else if (cut < PROLOGUE.length) advance(); };
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const sc = cut < PROLOGUE.length ? PROLOGUE[cut].scene : 'title';
      try { drawScene(ctx, sc, (now - (cut < PROLOGUE.length ? sceneT0 : t0)) / 1000, state); } catch (err) { console.warn('[landing] 장면 그리기 실패', err); cancelAnimationFrame(raf); }
      if (cut < PROLOGUE.length) {
        const txt = PROLOGUE[cut].text, n = typedCount(txt, now - t0), p = q('.ltxt');
        if (p.dataset.n !== String(n)) { p.dataset.n = n; p.textContent = txt.slice(0, n); }
        q('.lnext').classList.toggle('on', n >= txt.length);
      }
    };
    show(); raf = requestAnimationFrame(frame);
  });
}
