// overlay.js — 보스 경고 연출·스테이지/구간/챕터 배너·챕터 전환 흰 플래시·스테이지·구간 전환 어두운 페이드·소환 연출(summonfx.js). 진행 규칙은 순수 함수(테스트 대상), 그리기는 #over 캔버스(pointer-events:none, 에셋 없음).
// ✏️ 수정 포인트: 시간·색·크기는 data.js BOSS_INTRO·STAGE_BANNER·CHAPTER_BANNER·MAP.stageFade·SUMMON_FX.
// 한계: 배너는 만들어진 뒤 BANNER_DELAY초 지나서야 내려오고(보스 전리품 팝업과 안 겹침) 챕터 흰 플래시도 그때 터진다. 배너는 왼쪽 아이콘 열(BANNER_SAFE_X)을 침범하지 않는다. 우선순위는 보스 경고 > 챕터 > 구간(10스테이지 블록) > 스테이지. 보스 경고 중엔 배너 시간이 멈춰(보류) 끝난 뒤 이어서 나온다. 같은 프레임에 챕터와 스테이지가 겹치면 스테이지 배너는 버린다.
// 가정: 보스 경고가 시작될 때 이미 떠 있던 배너는 숨겨진 채 남은 시간만큼 이어서 나온다.
import { W, H, BOSS_INTRO as BI, STAGE_BANNER, CHAPTER_BANNER, BLOCK_BANNER, BANNER_DELAY, BANNER_SAFE_X, MAP, SUMMON_FX, PANEL } from './data.js';
import { KO } from './i18n.js';
import { stepSummonFx, drawSummonFx, summonShake } from './summonfx.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (k) => 1 - Math.pow(1 - clamp01(k), 3);

// ---- 보스 경고 (순수) ----
export const startIntro = (world, big, name, short = false) => { world.intro = { t: 0, dur: short ? BI.shortDur : BI.dur, big, name, short }; };
// 진행 상태: tint 붉은 막 알파(깜빡임 blinks번, 0→tint→0), slide 띠 슬라이드 0~1, fade 전체 알파(끝에서 빠르게 사라짐), pop 글자 크기 배율, done 끝남
export function introState(t, dur) {
  const body = Math.max(1e-6, dur - BI.fadeOut);
  const tint = t >= body ? 0 : BI.tint * Math.abs(Math.sin(Math.PI * BI.blinks * t / body));
  return { done: t >= dur, tint, slide: easeOut(t / BI.slideIn), fade: t < body ? 1 : clamp01((dur - t) / BI.fadeOut), pop: 0.6 + 0.4 * easeOut(t / BI.slideIn) };
}
// 보스 등장 지연이 끝났는가(그 전에는 보스를 만들지 않는다). 짧은 연출은 freeze가 dur를 넘지 않게 자른다.
export const introFrozen = (intro) => !!intro && intro.t < Math.min(BI.freeze, intro.dur);

// ---- 배너 (순수) ----
const BANNER_OF = { chapter: CHAPTER_BANNER, block: BLOCK_BANNER, stage: STAGE_BANNER };
export const makeBanner = (kind, text) => ({ kind, text, t: -BANNER_DELAY, dur: (BANNER_OF[kind] || STAGE_BANNER).dur });
// 대기열에서 다음에 보여줄 항목의 인덱스: 보스 경고 중이면 -1(보류), 아니면 챕터 > 구간 > 스테이지. 없으면 -1.
export function pickBanner(queue, introActive) {
  if (introActive || !queue.length) return -1;
  for (const k of ['chapter', 'block']) { const i = queue.findIndex((b) => b.kind === k); if (i >= 0) return i; }
  return 0;
}
// 배너 가로 위치(순수): 가운데 정렬하되 왼쪽이 BANNER_SAFE_X보다 안쪽으로 오지 않게 오른쪽으로 민다. 오른쪽 끝은 화면 안.
export const bannerLeft = (w) => Math.min(Math.max(W / 2 - w / 2, BANNER_SAFE_X), W - w);
// 배너 하나의 상태: y 0~1(0=화면 밖 위, 1=자리), alpha, done
export function bannerState(t, dur, slide, out) {
  return { y: easeOut(t / slide), alpha: t > dur - out ? clamp01((dur - t) / out) : 1, done: t >= dur };
}
// 스테이지가 바뀐 직후 알림을 대기열에 넣는다. 챕터가 바뀌면 챕터 배너(+ 배너가 나올 때 흰 플래시, stepOverlay)만 넣고 스테이지 배너는 버린다.
// 스테이지가 바뀌면 맵도 바뀐다: 같은 챕터면 짧은 어두운 페이드(MAP.stageFade), 챕터가 바뀌면 기존 흰 플래시(배너와 같이)만.
// 구간이 바뀌면(block = { n, name }, 챕터는 그대로) 더 길고 진한 페이드(MAP.blockFade) + 구간 배너 "구간 n · <주력 몬스터> 서식지"(스테이지 배너 대신).
export const fadeAlpha = (f) => (!f || f.t >= f.dur ? 0 : (f.alpha ?? MAP.stageFade.alpha) * (1 - f.t / f.dur));
export function queueStageBanner(world, stage, chapterNo, chapterName, chapterChanged, block = null) {
  if (chapterChanged) {
    world.banners = world.banners.filter((b) => b.kind !== 'stage' && b.kind !== 'block');
    world.banners.push(makeBanner('chapter', KO.ui.chapter(chapterNo, chapterName)));
  } else if (block) {
    world.mapFade = { t: 0, dur: MAP.blockFade.dur, alpha: MAP.blockFade.alpha };
    world.banners = world.banners.filter((b) => b.kind !== 'stage');
    world.banners.push(makeBanner('block', KO.ui.block(block.n, block.name)));
  } else { world.mapFade = { t: 0, dur: MAP.stageFade.dur }; world.banners.push(makeBanner('stage', KO.ui.stage(stage))); }
}

// 매 프레임 진행(게임 시간 dt). 배너는 보스 경고 중엔 멈춘다.
export function stepOverlay(world, dt) {
  if (world.summonFx) stepSummonFx(world.summonFx, dt, world);            // 소환 연출: 공개가 끝나도 카드 유지, 닫기는 입력(ui.js → endSummonFx)
  if (world.mapFade) { world.mapFade.t += dt; if (world.mapFade.t >= world.mapFade.dur) world.mapFade = null; }
  if (world.intro) { world.intro.t += dt; if (world.intro.t >= world.intro.dur) world.intro = null; }
  if (world.flash) { world.flash.t += dt; if (world.flash.t >= world.flash.dur) world.flash = null; }
  if (world.intro) return;
  if (!world.banner) { const i = pickBanner(world.banners, false); if (i >= 0) world.banner = world.banners.splice(i, 1)[0]; }
  const b = world.banner;
  if (b) {
    b.t += dt;
    if (b.kind === 'chapter' && !b.flashed && b.t >= 0) { b.flashed = true; world.flash = { t: 0, dur: CHAPTER_BANNER.flashDur }; }   // 지연이 끝나고 배너가 나올 때 같이
    if (b.t >= b.dur) world.banner = null;
  }
}

// ---- 그리기 ----
function band(ctx, y, side, s, t) {                                       // 주황 바탕 + 먹색 사선 줄무늬(가로로 흐름). side: -1 왼쪽에서, +1 오른쪽에서 슬라이드 인
  const h = BI.bandH, x0 = side * W * (1 - s), st = BI.stripe, off = (t * BI.flow) % (st * 2);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y - h / 2, W, h); ctx.clip();
  ctx.fillStyle = BI.orange; ctx.fillRect(x0, y - h / 2, W, h);
  ctx.fillStyle = BI.dark;
  for (let x = x0 - st * 3 + off; x < x0 + W + st; x += st * 2) { ctx.beginPath(); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + st, y + h / 2); ctx.lineTo(x + st + h * 0.6, y - h / 2); ctx.lineTo(x + h * 0.6, y - h / 2); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = BI.dark; ctx.fillRect(x0, y - h / 2 - 2, W, 2); ctx.fillRect(x0, y + h / 2, W, 2);
}

function drawIntro(ctx, intro, panel) {
  const s = introState(intro.t, intro.dur);
  ctx.save(); if (panel) { ctx.beginPath(); ctx.rect(0, 0, PANEL.x0, H); ctx.clip(); ctx.translate(-(W - PANEL.x0) / 2, 0); }   // 12/05 QA2 N6: 패널이 열려 있으면 패널 왼쪽 영역 가운데로(패널·HUD 위를 덮지 않음)
  ctx.fillStyle = `rgba(${BI.tintColor},${s.tint})`; if (!panel) ctx.fillRect(0, 0, W, H);   // 패널이 열려 있으면 붉은 막은 생략(잘린 반쪽 색이 액자처럼 보임)
  ctx.globalAlpha = s.fade;
  band(ctx, H * BI.bandY[0], -1, s.slide, intro.t); band(ctx, H * BI.bandY[1], 1, s.slide, intro.t);
  const size = (intro.big ? BI.bigSize : BI.smallSize) * s.pop, label = intro.big ? BI.bigText : BI.smallText, cy = H * BI.textY;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.strokeStyle = BI.dark; ctx.lineWidth = size * 0.28; ctx.strokeText(label, W / 2, cy);
  if (intro.big) { ctx.strokeStyle = BI.red; ctx.lineWidth = size * 0.14; ctx.strokeText(label, W / 2, cy); }   // 대보스: 붉은 외곽
  ctx.fillStyle = BI.orange; ctx.fillText(label, W / 2, cy);
  ctx.font = `700 ${BI.nameSize}px system-ui, sans-serif`; ctx.strokeStyle = BI.dark; ctx.lineWidth = 4;
  const ny = cy + size * 0.6 + 10; ctx.strokeText(intro.name, W / 2, ny); ctx.fillStyle = '#F2F5FA'; ctx.fillText(intro.name, W / 2, ny);
  ctx.restore();
}

function drawBanner(ctx, b, panel) {
  const c = BANNER_OF[b.kind] || STAGE_BANNER, s = bannerState(b.t, b.dur, c.slide, c.out), color = b.kind === 'chapter' ? '#FFCD4B' : b.kind === 'block' ? BLOCK_BANNER.color : '#9BE22D';
  const y = -c.h + (c.y + c.h) * s.y;                                     // 화면 위에서 내려와 윗변 c.y에 선다
  ctx.save(); ctx.globalAlpha = s.alpha;
  ctx.fillStyle = '#1F2A44'; ctx.strokeStyle = color; ctx.lineWidth = 3;
  const x = panel ? Math.max(BANNER_SAFE_X, (PANEL.x0 - c.w) / 2) : bannerLeft(c.w);   // 패널이 열려 있으면 패널 왼쪽에
  ctx.beginPath(); ctx.roundRect(x, y, c.w, c.h, 8); ctx.fill(); ctx.stroke();
  ctx.font = `800 ${c.size}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(b.text, x + c.w / 2, y + c.h / 2 + 1);
  ctx.restore();
}

// 소환 결과 카드의 작은 '천장' 표시(순수, tests.js): 천장으로 나온 결과(res.pity)이고 카드가 다 뒤집힌 뒤(뒤집기 절반 이후)만, 카드 왼쪽 위 안쪽. 반환 = [{ i, x, y, w, h }]
export function pityBadges(fx) {
  if (!fx) return [];
  const out = [];
  fx.results.forEach((res, i) => {
    if (!res.pity || !fx.flipped[i] || fx.t - fx.plan.flipAt[i] < SUMMON_FX.flip / 2) return;
    const R = fx.rects[i], small = R.h < 100, w = small ? 22 : 30, h = small ? 11 : 15;
    out.push({ i, x: R.x + 3, y: R.y + 3, w, h });
  });
  return out;
}
function drawPityBadges(ctx, fx) {
  const list = pityBadges(fx); if (!list.length) return;
  const sh = summonShake(fx); ctx.save(); ctx.translate(sh.x, sh.y); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const b of list) {
    ctx.fillStyle = '#E8822C'; ctx.strokeStyle = '#1A0F08'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1A0F08'; ctx.font = `900 ${b.h - 4}px system-ui, sans-serif`; ctx.fillText(KO.ui.pity, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
  }
  ctx.restore();
}

let dirty = false;                                                        // 지난 프레임에 그렸으면 지우기(아무것도 없을 땐 매 프레임 지우지 않음)
export function drawOverlay(ctx, world, force = false) {                  // force: 버퍼를 다시 만든 직후 등 무조건 지우고 그리기
  const any = world.intro || world.banner || world.flash || world.mapFade || world.summonFx;
  if (!any && !dirty && !force) return;
  ctx.clearRect(0, 0, W, H); dirty = !!any;
  if (world.mapFade) { ctx.fillStyle = `rgba(11,15,26,${fadeAlpha(world.mapFade)})`; ctx.fillRect(0, 0, W, H); }
  if (world.banner && !world.intro) drawBanner(ctx, world.banner, world.panelOpen);
  if (world.intro) drawIntro(ctx, world.intro, world.panelOpen);
  if (world.flash) { ctx.fillStyle = `rgba(255,255,255,${(world.flash.a ?? 1) * (1 - world.flash.t / world.flash.dur)})`; ctx.fillRect(0, 0, W, H); }
  if (world.summonFx) { drawSummonFx(ctx, world.summonFx); drawPityBadges(ctx, world.summonFx); }   // 소환 연출은 맨 위, 천장 결과엔 작은 '천장' 표시
}
