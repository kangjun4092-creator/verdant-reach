// tests.js — ?test 자체 점검(브라우저) 및 `node src/tests.js`(Node). assert(cond, name)만 쓰는 작은 모음. (SPEC 10장, 1~4단계)
// 한계: 분해(disassemble)는 미구현이라 점검 없음. 전투 시뮬레이션은 난수라 느슨한 조건만 검사.
import { interpAnchors, monsterHp, monsterAtk, monsterXp, bossMult, isBoss, killReward, bossReward, chapterOf, bossInfo, bossPool, bossDef } from './stage.js';
import { xpNeed, addXp, heroStats } from './hero.js';
import { hitChance, castSkill, equipItem, enhanceItem, updateCombat } from './combat.js';
import { updateStage, onHeroDeath, killEnemy, spawnPoint, spawnWeights, pickDir, pointIn, spriteRect, hitsHud, canChallengeBoss, killOutcome, challengeBoss, reviveHero } from './stage.js';
import { startLoop } from './loop.js';
import { newState, newWorld } from './state.js';
import { formatNum, esc } from './ui.js';
import { rollTier, tierOf, rerollCost, rerollBlock, rerollOptions, pickReroll, optStats, lootMul } from './items.js';
import { OPT_MAX, OPT_TYPES, OPT_TIERS, OPT_SRC, OPT_GMUL } from './data.js';
import { totalCdr, runeSlotOpen, runeUnlockLv, runeOf, runeFree, runeFits, runeSkill, equipRune, equipRuneBlock, unequipRune, craftRune, swapRune, swapRuneBlock, sanitizeRunes } from './skills.js';
import { RUNES, RUNE_UNLOCK, RUNE_CRAFT, RUNE_SWAP, RUNE_DROP } from './data.js';
import { grantDrop } from './drops.js';
import { stepA, pxAlpha, lineCells, ringCells, discCells } from './pxdraw.js';
import { itemStat, enhanceCost, maxItemLevel, enhance, enhanceBlock, canMerge, merge, rollOptions, addItem, equipStats, equip, slotOf, weaponKind, weaponItem, enhanceRate, failCostOf, mergeRate, setOf, setCounts, setBonus } from './items.js';
import { skillCardsNeed, skillMaxLevel, levelUpSkill, passiveStats } from './skills.js';
import { iconHtml } from './assets.js';
import { COLOR, KILLS_PER_STAGE, MINI_BOSS, BOSS, SETS, SET_TIERS, ENHANCE_RATE } from './data.js';
import { GRADE_BASE_D, ENHANCE_GOLD_K, HERO, SUMMON, OFFLINE, SAVE, PETS, DROPS, LEGACY_ADVENTURE_REWARD } from './data.js';
import { normalize, pickIndex, summon, summonTable, summonCost, MAX_SUMMON_LV, pityOf } from './summon.js';
import { calcOffline, applyOffline } from './offline.js';
import { petCardsNeed, petMatNeed, levelUpPet, equipPet, petBuff } from './pets.js';
import { dropKind, gradeWeights, rollGrade, rollDrops, matAmount, dropPose, spawnDrops, updateDrops, collectDrops, offlineDrops, applyOfflineDrops } from './drops.js';
import { serialize, deserialize, saveGame, loadGame, trustedNow } from './save.js';
import { syncHeroHp } from './hero.js';
import { newAnim, frameIndex, animDone, animSec, requestAnim, stepAnim, rinaSheet } from './anim.js';
import { spawnFx, updateParticles, particleAlpha, particleSize, spawnSheet, stepSheets, sheetRect, sheetIdOf, playFx, rageSheetId, particleKind, slashRot } from './effects.js';
import * as GD from './data.js';
import * as VT from './vault.js';
import * as GL from './layers.js';
import * as GC from './combat.js';
import * as GK from './skills.js';
import * as GR from './drops.js';
import * as GE from './effects.js';
import * as GA from './assets.js';
import * as GI from './i18n.js';
import * as GIt from './items.js';
import { MAX_SHEET_FX, BOSS_INTRO, STAGE_BANNER, CHAPTER_BANNER, SKILL_SLOTS } from './data.js';
import { introState, introFrozen, pickBanner, makeBanner, bannerState, stepOverlay, startIntro, bannerLeft } from './overlay.js';
import { challengeVisible, challengeView, stageChallenge, stageCell, chapterClears, goBest } from './stage.js';
import { devBest, devGrant } from './state.js';
import { BANNER_DELAY, BANNER_SAFE_X } from './data.js';
import { chapterChanged } from './stage.js';
import { EFFECTS, MAX_PARTICLES, W, H, SPAWN, SPAWN_DIRS, HERO_ZONE, FIELD, SIZE, TEXT_SAFE } from './data.js';
import { KITE_SPEED, HIT } from './data.js';
import { leadPoint, hitRadius } from './combat.js';
import { KITE_DIST, KITE_DIST_BOSS, KITE_HYST, DASH_SPEED, BODY_W, WEAPONS, HUD_RECTS, WALL_MARGIN } from './data.js';
import { clampTo, threatDir, inDanger, wallSlide, fleeDir, approachStep, orbit, arcStep, footOf, unit } from './move.js';
import { animBusy } from './anim.js';
import { placeProps, blocked, detailSpots, stepAmbient, newAmbient, ambientSpecs, spawnAnchors, seeded, tileMosaic, TILE_MOSAIC } from './mapgen.js';
import { startKnock, knockAmount, knockOffset, stepKnock, startShake, stepShake, shakeOffset, castSheetId, buffView, buffShown } from './feel.js';
import { MAP, CAST, KNOCK, SHAKE, BUFF_VIEW, PANEL, VIEW, SPR, DMG_TEXT, SHEET } from './data.js';
import { fitView, toLogical, toScreen } from './render.js';
import { CHAPTERS, BOSSES, ELEMENTS, PARTS, GRADES, SKILLS, MISSIONS, ITEM_TIER, ITEM_CELL, WEAPON_GRADE, GRADE_COLOR } from './data.js';
import { KO, itemNameKo, skillName, petName, monName, bossName, chapterName, matName, itemTier, itemCell } from './i18n.js';
import { TABS, TAB_KEYS, MISSION_TAB, gradeFrame, gradeIndex, itemIcon, skillIcon, petIcon, missionText } from './ui.js';
import { dayKey, checkMissionDay, bumpMission, missionProgress, canClaimMission, anyMissionReady, claimMission, claimAllMissions } from './missions.js';
import { hideAssets, hasAsset, applyPixelMap } from './assets.js';
import { blockSaves, savesBlocked } from './save.js';
import { SUMMON_FX, SKILL_FX } from './data.js';
import { summonFxOf, revealPlan, cardRects, newSummonFx, stepSummonFx, skipSummonFx, summonFxDone, startSummonFx, endSummonFx, summonShake, summonFxInput, gradeSummary, cardPics, wrapText, heroBox, perCardOf } from './summonfx.js';
import { SUMMON_TAB, summonPick, escStep } from './ui.js';
import { skillShake, hurtShake, FX_QUALITY, stepQuality, blurOn, trailOn, fxPasses, edgeAlpha, trailGhosts } from './feel.js';
import { stageKey, stageSeed, stageLayout, stageTint, isArenaStage, propsForStage } from './mapgen.js';
import { fadeAlpha, queueStageBanner } from './overlay.js';
import { actorPose, sheetFor, hitSec, hopY, hoverY, lungeK, motionOf } from './actors.js';
import { MON_MOTION, ACTOR_ANIM, MON } from './data.js';
import { updatePet } from './pets.js';
import { fixAnchor, ANCHOR_FIX } from './layers.js';
import { pushText, TEXT_STACK } from './effects.js';
import { migrateSeen } from './save.js';
import { TUT_N, TUT_KILLS, TUT_GIFT, newTutorial, sanitizeTutorial, tutActive, tutLabel, tutAdvance, tutNext, tutSkip, tutRestart, tutGift, tutTargets, gearKey, forgeKey, placeBubble } from './tutorial.js';
import { landingMode, typedCount, TYPE_MS, PROLOGUE, buildLanding } from './landing.js';
import { placeTutorial, logicalRect } from './tutui.js';
import { isSeen, markSeen } from './ui.js';
import { weaponTier, weaponLayerId, legacyLayerId, pickWeaponLayer, arrowCell, layerPlan, layerPoint, flipCellX, layerKey, cellToWorld, heroSheet, bodySheetId, BODY_STATE } from './layers.js';
import { AVATAR_IDS, newAvatars, grantAvatar, avatarStats, avatarPool, shardsNeed, selectAvatar, sanitizeAvatars, avatarEffectText } from './avatars.js';
import { AVATAR } from './data.js';
import { SLOTS, WEAPON_PARTS, ENHANCE_WEAPON_MULT, WEAPON_ENHANCE_FX } from './data.js';
import { weaponFx, weaponFxStage } from './feel.js';
import { stepWeaponFx, auraLayers, bestSet, upgradeFx, levelFx, castTierFx } from './effects.js';
import { castTier } from './feel.js';
import { SET_FX, UPGRADE_FX, CAST_TIER } from './data.js';
import { migrateEquipped } from './save.js';
import { cdView, cdEdge, CD_MAX_ALPHA, pctText, STAGE_TAB } from './ui.js';
import { isFarm, huntMode, killBarView, canSelectStage, selectStage, killGold } from './stage.js';
import { skillPower } from './combat.js';
import { GOLD_ANCHORS, ENHANCE_K } from './data.js';
import { blockOf, blockNo, blockComp, blockChanged, blockMainName, pickMonster, eliteAllowed, rollElite } from './stage.js';
import { BLOCK_COMP, ELITE, MON_LABEL, BLOCK_BANNER, BOSS_ALT, PET_GRADES } from './data.js';
import { setGearCell } from './items.js';
// 12/05 콘텐츠 추가 테스트용: 파일 동기 읽기(Node fs / 브라우저 동기 XHR), 부동소수 비교
const readJson2 = (path) => { try { if (typeof document === 'undefined') return JSON.parse(globalThis.process.getBuiltinModule('fs').readFileSync(new URL('../' + path, import.meta.url), 'utf8')); const x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 ? JSON.parse(x.responseText) : null; } catch { return null; } };
const near2 = (a, b, e = 1e-9) => Math.abs(a - b) < e;
import { labelAlpha, monSize } from './actors.js';
import { monLabel } from './i18n.js';
import { clearingExt, CLEARING_SHAPES, depthOf } from './mapgen.js';
import { slotsOf, autoSlots, equipSkill, unequipSkill, equipSkillBlock, sanitizeSlots, synthBlock, synthSkill, skillCd, pushCapped, steerAngle, homingTurn, inBlast, inArc, zoneTicks, zoneSlow, zonePull, dotPerTick, stepDot, boomerangPoint, boomerangPass, summonShots, execMult, weaponSkills } from './skills.js';
import { SYNTH, STAT_CAP, SKILL_LIMITS, FX_SCALE } from './data.js';
import { skillPickProbs, skillPool, skillPickWeights, skillCat } from './summon.js';
import { modalOpen } from './loop.js';
import { sheetScale } from './effects.js';
import { calcDamage } from './combat.js';
import { skillDesc } from './i18n.js';

import { poolLines } from './ui.js';
import { eqSlotPick, pickAfterMerge, passiveSvg, PASSIVE_SHAPES, probPct, rateRows, setTiers, setBonusText } from './ui.js';
import { invGroups } from './ui.js';
import { INV_CATS, invKeys, unequipSlot, unequipBlock, catOf, placeSkill, swapSkillSlots, skillGridIds, SK_TABS, pityLines, pityShort } from './ui.js';
import { deathView, deathCause, probPcts, awayText, missionOrder, compareEquipped } from './ui.js';   // 12/05 QA 수정
import { bowChance, fixWeaponPart } from './drops.js';
import { kiteDir } from './move.js';
import * as EXI from './exchange.js';
import { shouldRetreat, retreatStage } from './stage.js';
import { zoneOf, stepZone, damageHero } from './combat.js';
import { TUT_STEPS } from './tutorial.js';
import { hurtA } from './render.js';
import { DEATH, PANEL_ZONE, DAGGER_GUARD, HERO_ZONE as HZ_QA, STONE_K } from './data.js';
import { pityBadges } from './overlay.js';
import { PASSIVES } from './data.js';

// ?test 격리: 실행 동안 에셋 시트를 "없는" 것으로 보이게 하고(hideAssets) 저장 차단(오프라인 팝업 대기 등)을 잠시 푼다 → 결과가 시트 로드·게임 상태와 무관. 끝나면 되돌린다.
// 한계: 테스트는 동기 실행이라 그 사이 게임 프레임이 돌지 않는다(그리기가 숨긴 시트를 보는 일 없음).
export function runTests(show = false) {
  const prevBlocked = savesBlocked(); hideAssets(true); blockSaves(false);
  try { return runAll(show); } finally { hideAssets(false); blockSaves(prevBlocked); }
}

function runAll(show) {
  let total = 0; const fails = [];
  const assert = (cond, name) => { total++; if (!cond) fails.push(name); };
  const eq = (a, b, name) => assert(a === b, `${name} (got ${a}, want ${b})`);

  // monsterHp
  eq(monsterHp(1), 200, 'monsterHp(1)'); eq(monsterHp(10), 650, 'monsterHp(10)'); eq(monsterHp(50), 1e8, 'monsterHp(50)'); eq(monsterHp(100), 6.8e10, 'monsterHp(100)');
  let mono = true; for (let s = 2; s <= 100; s++) if (monsterHp(s) <= monsterHp(s - 1)) mono = false;
  assert(mono, 'monsterHp 1~100 단조 증가');
  eq(monsterHp(101), Math.round(6.8e10 * 1.09), 'monsterHp(101)');
  // monsterAtk / monsterXp (step)
  eq(monsterAtk(74), 131, 'monsterAtk(74)'); eq(monsterAtk(75), 415, 'monsterAtk(75)'); eq(monsterAtk(100), 2038, 'monsterAtk(100)');
  eq(monsterXp(1), 2, 'monsterXp(1)'); eq(monsterXp(10), 5, 'monsterXp(10)'); eq(monsterXp(100), 41, 'monsterXp(100)');
  // interpAnchors
  eq(interpAnchors([[1, 100], [3, 400]], 2, 'log'), 200, 'interpAnchors log 중간값'); eq(interpAnchors([[1, 5], [10, 9]], 9, 'step'), 5, 'interpAnchors step');
  // 밸런스 경계(SPEC 12장 밸런스 조정): 곡선 단조·소형<대보스·앵커 보간·초반 속도 값
  { let m2 = true, a2 = true, x2 = true; for (let s = 2; s <= 120; s++) { if (monsterHp(s) <= monsterHp(s - 1)) m2 = false; if (monsterAtk(s) < monsterAtk(s - 1)) a2 = false; if (monsterXp(s) < monsterXp(s - 1)) x2 = false; }
    assert(m2, '밸런스: monsterHp 1~120 단조 증가'); assert(a2, '밸런스: monsterAtk 비감소'); assert(x2, '밸런스: monsterXp 비감소');
    for (let s = 1; s <= 99; s++) if (!isBoss(s)) assert(bossMult(s) * monsterHp(s) < bossMult(Math.ceil(s / 10) * 10) * monsterHp(Math.ceil(s / 10) * 10), `밸런스: 소형 보스 ${s} HP < 다음 대보스 HP`);
    let bm = true; for (let s = 10; s <= 100; s += 10) if (bossMult(s) < (s > 10 ? bossMult(s - 10) : 0)) bm = false; assert(bm, '밸런스: 대보스 배율 비감소'); assert(bossMult(5) < bossMult(10), '밸런스: 소형 배율 < 대보스 배율');
    eq(monsterHp(5), Math.round(Math.exp(Math.log(200) + (Math.log(650) - Math.log(200)) * 4 / 9)), '밸런스: 스테이지 1~10 로그 보간'); assert(monsterHp(1) < monsterHp(10) && monsterHp(10) < monsterHp(11), '밸런스: 앵커 1<10<11');
    const g = (a, b) => Math.pow(monsterHp(b) / monsterHp(a), 1 / (b - a)); assert(g(50, 100) > 1.13 && g(50, 100) < 1.15, '밸런스: 50~100 HP 성장률 약 1.14배/스테이지(BENCHMARK 곡선 유지)');
    { const w0 = newWorld(), s0 = newState(); s0.stage.current = 3; s0.stage.inBoss = true; updateStage(s0, w0, 0.1); eq(w0.boss.atk, MINI_BOSS.minAtk, '밸런스: 초반 소형 보스 공격 하한'); s0.stage.current = 15; w0.boss = null; updateStage(s0, w0, 0.1); eq(w0.boss.atk, monsterAtk(15) * BOSS.atkMult, '밸런스: 10 이후 소형 보스 공격은 기존 식'); } }
  // bossMult / isBoss
  eq(bossMult(10), 15, 'bossMult(10)'); eq(bossMult(20), 15, 'bossMult(20)'); eq(bossMult(30), 25, 'bossMult(30)'); eq(bossMult(40), 30, 'bossMult(40)'); eq(bossMult(100), 30, 'bossMult(100)');
  assert(isBoss(10) && !isBoss(11), 'isBoss'); eq(chapterOf(21), 1, 'chapterOf(21)'); eq(chapterOf(101), 0, 'chapterOf(101) 반복');
  { const ids = ['mossback', 'ember', 'treant', 'serpent', 'gloomcap'];                                  // 보스 = 챕터 보스, 10단위 중 20배수는 ' II'
    // 12/05 대보스 변형(BOSS_ALT): 10의 배수는 [챕터 보스, 그 챕터 변형] 중 시드 1종. 후보·결정성·II(같은 보스 연속)만 검사, 교체 자리는 아래 '보스 풀' 블록.
    for (let s = 10; s <= 100; s += 10) { const b = bossInfo(s), pool = bossPool(s).map((x) => x.id); assert(pool.includes(b.id) && pool[0] === 'boss_' + ids[Math.floor((s - 1) / 20)], `bossInfo(${s}) 풀 안(첫 후보 = 챕터 보스)`); eq(bossInfo(s).id, b.id, `bossInfo(${s}) 같은 스테이지 = 같은 보스`);
      eq(b.name.endsWith(' II'), s % 20 === 0 && bossInfo(s - 10).id === b.id, `bossInfo(${s}) II 표기 = 챕터 안 같은 보스 두 번째`); }
    eq(bossInfo(20).id, 'boss_mossback', '챕터 경계 20 → 1장 보스'); eq(bossInfo(30).id, 'boss_ember', '챕터 경계 21 이후 첫 보스 30 → 2장'); eq(bossInfo(30).name, '잿불 비룡', '30 이름'); eq(bossInfo(40).name, '잿불 비룡 II', '40 이름');
    eq(bossInfo(5).id, 'boss_mossback', '소형 보스도 챕터 보스 id'); eq(bossInfo(5).name, '이끼등 골렘', '소형 보스 이름에 (소형)·II 없음'); eq(bossInfo(21).id, 'boss_ember', '21 → 2장 보스'); eq(bossInfo(21).name, '잿불 비룡', '21 이름');
    eq(bossMult(5), 5, '소형 보스 HP x5'); eq(bossMult(10), 15, '대보스 10스테이지 15x'); eq(bossMult(25), 5, '25는 소형'); eq(bossMult(40), 30, '40 대보스 30x'); assert(bossReward(5).gold < bossReward(10).gold / killReward(10).gold * killReward(5).gold, '소형 보상 < 대보스');
    eq(bossInfo(110).name, '태고의 이끼등 골렘', '101+ 접두사');
    eq(rageSheetId('boss_treant', (id) => id === 'fx_rage_treant'), 'fx_rage_treant', '분노 시트: 보스별 우선'); eq(rageSheetId('boss_treant', () => false), 'fx_rage', '분노 시트: 없으면 fx_rage 폴백'); eq(rageSheetId('boss_ember', (id) => id === 'fx_rage_treant'), 'fx_rage', '다른 보스 시트는 안 씀'); }
  eq(bossReward(10).gold, killReward(10).gold * 20, 'boss 골드 x20'); eq(bossReward(10).gems, 60, 'boss 젬 50+s');
  // xpNeed
  eq(xpNeed(1), 75, 'xpNeed(1)'); eq(xpNeed(7), 90, 'xpNeed(7)'); eq(xpNeed(8), 100, 'xpNeed(8)'); eq(xpNeed(38), 400, 'xpNeed(38)'); eq(xpNeed(49), 950, 'xpNeed(49)');
  eq(xpNeed(50), 1010, 'xpNeed(50)'); eq(xpNeed(99), 1990, 'xpNeed(99)'); eq(xpNeed(100), 2324, 'xpNeed(100)');
  let a = 0, b = 0; for (let L = 1; L <= 99; L++) { b += xpNeed(L); if (L <= 49) a += xpNeed(L); }
  eq(a, 16065, 'xpNeed 1~49 합'); eq(b, 91065, 'xpNeed 1~99 합');
  // addXp
  { const s = newState(), up = addXp(s, 165); eq(s.hero.level, 3, 'addXp 레벨'); eq(s.hero.xp, 0, 'addXp 남은 XP'); eq(s.cur.gems, 400, 'addXp 젬 +100'); eq(up, 2, 'addXp 오른 레벨 수'); }
  // hitChance
  eq(hitChance(55, 1), 0.95, 'hitChance 상한'); eq(hitChance(10, 1000), 0.3, 'hitChance 하한');
  // formatNum
  eq(formatNum(999), '999', 'formatNum(999)'); eq(formatNum(1500), '1.50K', 'formatNum(1500)'); eq(formatNum(6.8e10), '68.0B', 'formatNum(6.8e10)'); eq(formatNum(1e15), '1.00aa', 'formatNum(1e15)');
  eq(formatNum(999999), '1.00M', 'formatNum 반올림 경계'); eq(formatNum(0), '0', 'formatNum(0)');

  // --- 2단계: 전투 시뮬레이션(순수 상태, 렌더 없음). Rine Lv40으로 stage 1~2를 빠르게 ---
  const sim = (setup, sec, dt = 0.05) => { const s = newState(), w = newWorld(); setup(s, w); for (let t = 0; t < sec; t += dt) { updateStage(s, w, dt); updateCombat(s, w, dt); } return { s, w }; };
  { const { s } = sim((s) => { s.hero.level = 40; }, 120);
    assert(s.stage.current >= 2, 'sim: 10마리 처치 후 스테이지 상승'); assert(s.cur.gold > 0 && s.cur.stones > 0, 'sim: 골드·강화석 증가'); assert(s.hero.level >= 40, 'sim: 레벨 유지/상승'); }
  { const { w } = sim((s) => { s.hero.level = 15; s.stage.current = 10; s.stage.inBoss = true; }, 1); assert(w.boss && w.boss.name === '이끼등 골렘', 'sim: 10스테이지는 보스만'); eq(w.monsters.length, 0, 'sim: 보스전 일반 몬스터 0'); eq(w.boss.maxHp, monsterHp(10) * 15, 'sim: 보스 HP = monsterHp(10) x 15'); }
  { const s = newState(), w = newWorld(); s.stage.current = 10; s.stage.inBoss = true; updateStage(s, w, 0.1); onHeroDeath(s, w);
    eq(s.stage.current, 10, '보스 패배 → 스테이지 유지'); assert(s.stage.bossRetry && !s.stage.inBoss, '보스 패배 → bossRetry'); assert(w.hero.dead, '사망 상태'); }
  { const s = newState(), w = newWorld(); s.stage.current = 3; s.stage.inBoss = true; updateStage(s, w, 0.1); eq(w.boss.size, MINI_BOSS.size, '소형 보스 크기 = MINI_BOSS.size'); assert(MINI_BOSS.size < SIZE.boss, '소형 보스 < 대보스'); assert(MINI_BOSS.size % 64 === 0 && SIZE.boss % 64 === 0, '보스·소형 보스 = 64셀 정수배(도트 선명)'); eq(w.boss.maxHp, monsterHp(3) * 5, '소형 보스 HP'); killEnemy(s, w, w.boss); eq(s.stage.current, 4, '보스 처치 → 다음 스테이지'); eq(s.stage.kills, 0, '다음 스테이지 처치 0'); assert(!s.stage.inBoss && !w.boss, '보스전 종료'); }
  { const s = newState(), w = newWorld(); const ok = equipItem(s, w, 'dagger_D_1'); assert(ok && s.weapon === 'dagger' && s.equipped.weapon === 'dagger_D_1', '무기 칸에 단검 장착 → 단검 모드'); assert(equipItem(s, w, 'bow_D_1') && s.weapon === 'bow', '교체 대기 없이 바로 활로 재교체'); assert(!equipItem(s, w, 'bow_D_1'), '같은 종류 재장착은 모드 변화 없음'); }
  { const s = newState(), w = newWorld(); s.stage.current = 1; updateStage(s, w, 1);
    assert(castSkill(s, w, 'briar_volley'), '스킬 발동'); eq(w.cooldowns.briar_volley, SKILLS.briar_volley.cd, '스킬 쿨타임 = SKILLS cd(E1 재조정 5초)'); assert(!castSkill(s, w, 'briar_volley'), '쿨타임 중 재발동 불가');
    assert(!castSkill(s, w, 'thorn_pierce'), '미보유 스킬 발동 불가'); }
  { const s = newState(), w = newWorld(); w.noAutoSkill = true; s.hero.level = 40; updateStage(s, w, 1); for (let i = 0; i < 100; i++) updateCombat(s, w, 0.05);
    eq(w.cooldowns.briar_volley || 0, 0, '오토 OFF면 스킬 자동 발동 없음'); }
  { const s = newState(), w = newWorld(); s.hero.level = 40; updateStage(s, w, 1); let fired = false; for (let i = 0; i < 200; i++) { updateStage(s, w, 0.05); updateCombat(s, w, 0.05); if (w.cooldowns.briar_volley > 0) fired = true; }
    assert(fired, '오토 ON이면 스킬 자동 발동'); }
  { const s = newState(); s.petEquipped = null; eq(heroStats(s, newWorld()).atk, HERO.atk + GRADE_BASE_D, 'Rine Lv1 공격력 = 기본 + 시작 무기(펫 없이)'); eq(heroStats(newState(), newWorld()).atk, (HERO.atk + GRADE_BASE_D) * 1.01, '시작 펫 Pip 공격 +1% 반영'); }

  // --- 3단계: 장비·스킬 순수 함수 ---
  eq(enhanceCost(0, 1).stones, 1, 'enhanceCost(D,1) 강화석'); eq(enhanceCost(3, 1).stones, 8, 'enhanceCost(A,1) 강화석'); eq(enhanceCost(6, 10).stones, 5000, 'enhanceCost(SSS,10) 강화석');
  eq(enhanceCost(3, 1).gold, ENHANCE_GOLD_K * 8, 'enhanceCost 골드 = K x 강화석'); eq(maxItemLevel(0), 20, 'maxItemLevel(D)'); eq(maxItemLevel(6), 150, 'maxItemLevel(SSS)');
  eq(itemStat('bow', 0, 1, 1), GRADE_BASE_D, 'itemStat(bow,D,1,1)'); eq(itemStat('ring', 3, 2, 1), GRADE_BASE_D * 80 * 0.5 * 1.5, 'itemStat(ring,A,2,1)');
  assert(Math.abs(itemStat('bow', 0, 1, 3) - GRADE_BASE_D * 1.06 * 1.06) < 1e-9, 'itemStat 레벨당 x1.06'); eq(itemStat('armor', 0, 1, 1), GRADE_BASE_D * 10, 'itemStat(armor)는 HP 계수 10');
  { const s = newState(); s.items.armor_D_1 = { count: 1, level: 1, opts: [] }; s.cur.stones = 1; s.cur.gold = 10;
    assert(enhance(s, 'armor_D_1') && s.items.armor_D_1.level === 2 && s.cur.stones === 0 && s.cur.gold === 0, '강화: 강화석+골드 차감, 레벨+1');
    s.cur.stones = 100; s.cur.gold = 0; eq(enhanceBlock(s, 'armor_D_1'), '골드 부족', '골드만 부족하면 강화 불가'); assert(!enhance(s, 'armor_D_1') && s.items.armor_D_1.level === 2, '골드 부족 시 레벨 그대로');
    s.cur.stones = 0; s.cur.gold = 1e6; eq(enhanceBlock(s, 'armor_D_1'), '강화석 부족', '강화석 부족 사유');
    s.cur.stones = 1e6; s.items.armor_D_1.level = 20; eq(enhanceBlock(s, 'armor_D_1'), '최대 레벨', '최대 레벨에서 강화 불가'); }
  { const s = newState(); s.items.bow_D_1.count = 3; assert(!canMerge(s, 'bow_D_1'), '3개는 합성 불가'); s.items.bow_D_1.count = 4; assert(canMerge(s, 'bow_D_1'), '4개는 합성 가능');
    eq(merge(s, 'bow_D_1'), 'bow_D_2', 'merge → 성급+1'); assert(!s.items.bow_D_1 && s.items.bow_D_2.count === 1, 'merge: 원본 4개 소모·결과 1개'); eq(s.equipped.weapon, 'bow_D_2', '장착 키가 0개 → 결과 자동 장착');
    s.items.bow_D_2.count = 5; eq(merge(s, 'bow_D_2'), 'bow_D_3', 'merge 5개 → 1개 남김'); eq(s.items.bow_D_2.count, 1, 'merge 후 남은 개수'); eq(s.equipped.weapon, 'bow_D_2', '키가 남으면 장착 유지'); }
  { const s = newState(); s.items.ring_D_4 = { count: 4, level: 1, opts: [] }; eq(merge(s, 'ring_D_4'), 'ring_C_1', '★4 4개 → 다음 등급 ★1');
    s.items.ring_SSS_4 = { count: 4, level: 1, opts: [] }; assert(!canMerge(s, 'ring_SSS_4') && merge(s, 'ring_SSS_4') === null, 'SSS★4 합성 불가'); }
  { const fixed = (v) => () => v, mulberry = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), near = (a, b, nm) => assert(Math.abs(a - b) < 1e-9, `${nm} (${a} ≈ ${b})`);   // 12/05 백로그 6: 옵션 0~OPT_MAX개·6종·굴림 단계 4·재설정
    for (let g = 0; g < 7; g++) { eq(rollOptions(g, fixed(0)).length, OPT_MAX[g], `rollOptions rng 0 → 최대 ${OPT_MAX[g]}칸 g=${g}`); eq(rollOptions(g, fixed(0.99)).length, 0, `rollOptions rng 0.99 → 0칸 g=${g}`); }
    eq(Object.keys(OPT_TYPES).length, 6, '옵션 종류 6가지'); eq(OPT_TIERS.length, 4, '굴림 단계 4(하/중/상/최상)');
    const o = rollOptions(2, fixed(0)); eq(o[0].type, 'atkPct', 'rng 0 → 첫 옵션 종류'); eq(o[0].val, 1 * 2, 'rng 0 → 범위 하한 × OPT_GMUL'); eq(o[0].tier, 0, 'rng 0 → 하');
    const hi = rollOptions(2, fixed(0.999), 'drop', 1); eq(hi[0].type, 'drop', 'rng 0.999 → 마지막 종류(drop)'); eq(hi[0].tier, 3, 'rng 0.999 → 최상'); assert(hi[0].val <= 3 * 2 && hi[0].val > 2.99 * 2, 'rng 0.999 → 범위 상한 근처');
    { let seq = 0; const r = mulberry(7), cnt = [0, 0, 0, 0], N = 20000; for (let i = 0; i < N; i++) cnt[rollTier(r)]++; seq = OPT_TIERS.reduce((a, t) => a + t.w, 0);
      OPT_TIERS.forEach((t, i) => assert(Math.abs(cnt[i] / N - t.w / seq) < 0.015, `굴림 단계 ${t.name} 비율 ${(cnt[i] / N * 100).toFixed(1)}% ≈ ${(t.w / seq * 100).toFixed(1)}%`)); }
    { const r = mulberry(11), N = 20000; for (const src of ['drop', 'summon', 'merge']) { let n = 0; for (let i = 0; i < N; i++) n += rollOptions(4, r, src).length; assert(Math.abs(n / N - OPT_MAX[4] * OPT_SRC[src]) < 0.05, `S 옵션 평균 개수(${src}) ${(n / N).toFixed(2)} ≈ ${OPT_MAX[4] * OPT_SRC[src]}`); } }
    for (const [ty, [lo, hi2]] of Object.entries(OPT_TYPES)) for (let t = 0; t < 4; t++) { const v = (lo + (hi2 - lo) * (OPT_TIERS[t].a + OPT_TIERS[t].b) / 2) * OPT_GMUL[3]; eq(tierOf(ty, v, 3), t, `tierOf ${ty} 단계 ${t}`); }
    const s = newState(); addItem(s, 'bow_B_1', 1, fixed(0)); eq(s.items.bow_B_1.opts.length, OPT_MAX[2], 'addItem 새 키에 옵션 굴림'); addItem(s, 'bow_B_1', 2, fixed(0.5)); eq(s.items.bow_B_1.count, 3, 'addItem 기존 키는 개수만(옵션 그대로)');
    addItem(s, 'ring_S_1', 1, fixed(0.5), 'drop'); eq(s.items.ring_S_1.opts.length, 0, '드랍(45%) rng 0.5 → 옵션 없음'); addItem(s, 'ring_A_1', 1, fixed(0.5), 'summon'); eq(s.items.ring_A_1.opts.length, OPT_MAX[3], '소환(60%) rng 0.5 → 전 칸');
    { const m = newState(); m.items.ring_B_4 = { count: 4, level: 1, opts: [] }; merge(m, 'ring_B_4', fixed(0.1)); eq(m.items.ring_A_1?.opts.length, OPT_MAX[3], '합성 결과 = merge 경로(75%) 옵션'); }
    // 재설정
    const r = newState(); r.items.ring_A_1 = { count: 1, level: 1, opts: [{ type: 'crit', val: 2, tier: 0 }] }; r.equipped.ring = 'ring_A_1'; const c = rerollCost(3);
    eq(rerollBlock(r, 'ring_A_1'), '강화석 부족', '재설정: 강화석 부족'); r.cur.stones = c.stones; eq(rerollBlock(r, 'ring_A_1'), '골드 부족', '재설정: 골드 부족'); r.cur.gold = c.gold;
    const pend = rerollOptions(r, 'ring_A_1', mulberry(3)); assert(pend && pend.length === 1, '재설정 후보 = 칸 수 유지(1)'); eq(r.cur.stones + r.cur.gold, 0, '재설정 비용 지불'); eq(r.items.ring_A_1.opts[0].type, 'crit', '후보만 생기고 현재 옵션 유지');
    eq(rerollBlock(r, 'ring_A_1'), '선택 대기', '후보가 있으면 다시 굴릴 수 없음'); assert(pickReroll(r, 'ring_A_1', false) && !r.items.ring_A_1.pend && r.items.ring_A_1.opts[0].type === 'crit', '[유지] → 현재 옵션 그대로');
    r.cur.stones = c.stones; r.cur.gold = c.gold; const p2 = rerollOptions(r, 'ring_A_1', mulberry(5)); pickReroll(r, 'ring_A_1', true); assert(r.items.ring_A_1.opts === p2 && !r.items.ring_A_1.pend, '[적용] → 후보가 옵션이 됨');
    const z = newState(); z.items.ring_B_1 = { count: 1, level: 1, opts: [] }; z.cur.stones = 1e9; z.cur.gold = 1e9; eq(rerollOptions(z, 'ring_B_1', fixed(0)).length, 1, '옵션 0개 장비 재설정 → 1개');
    // 적용: cdr·drop
    const q = newState(); q.items.necklace_S_1 = { count: 1, level: 1, opts: [{ type: 'cdr', val: 3, tier: 1 }, { type: 'drop', val: 10, tier: 1 }, { type: 'critDmg', val: 12, tier: 1 }] }; q.equipped.necklace = 'necklace_S_1';
    near(optStats(q).cdr, 0.03, '옵션 cdr 합'); near(totalCdr(q), Math.min(STAT_CAP.cdr, 0.03 + passiveStats(q).cdr), 'totalCdr에 옵션 포함'); near(lootMul(q), 1.1, 'lootMul = 1 + 옵션 drop'); near(equipStats(q).critDmg, 12, '옵션 critDmg %p');
    q.items.necklace_S_1.opts.push({ type: 'drop', val: 500, tier: 3 }); near(lootMul(q), 1 + STAT_CAP.drop, 'drop 상한');
    q.items.ring_D_1 = { count: 1, level: 1, opts: [{ type: 'drop', val: 1 }] }; eq(calcOffline(3600e3, 5, 0.5, 2).gold, Math.floor(1800 * killReward(5).gold * 2), '오프라인 골드 × lootMul'); }
  eq(skillCardsNeed(1), 2, 'skillCardsNeed(1)'); eq(skillCardsNeed(3), 6, 'skillCardsNeed(3)'); eq(skillCardsNeed(4), 8, 'skillCardsNeed(4)'); eq(skillCardsNeed(10), 8, 'skillCardsNeed(10)');
  eq(skillMaxLevel('b'), 50, 'skillMaxLevel(b)'); eq(skillMaxLevel('sss'), 45, 'skillMaxLevel(sss)');
  { const s = newState(); s.skills.briar_volley.cards = 1; assert(!levelUpSkill(s, 'briar_volley'), '카드 부족 시 레벨업 불가');
    s.skills.briar_volley.cards = 5; assert(levelUpSkill(s, 'briar_volley') && s.skills.briar_volley.level === 2 && s.skills.briar_volley.cards === 3, '레벨업: 카드 2장 소모');
    assert(!levelUpSkill(s, 'thorn_pierce'), '미보유 스킬 레벨업 불가'); s.skills.briar_volley.level = 50; s.skills.briar_volley.cards = 99; assert(!levelUpSkill(s, 'briar_volley'), '최대 레벨에서 레벨업 불가'); }
  { const s = newState(), w = newWorld(); s.petEquipped = null; const base = heroStats(s, w);   // 능력치 합산(펫 영향 없이)
    s.items.ring_A_2 = { count: 1, level: 1, opts: [{ type: 'atkPct', val: 10 }] }; s.equipped.ring = 'ring_A_2';
    eq(equipStats(s).atk, GRADE_BASE_D + GRADE_BASE_D * 80 * 0.5 * 1.5, 'equipStats = 시작 활 + 반지 공격'); assert(Math.abs(heroStats(s, w).atk - (base.atk + GRADE_BASE_D * 60) * 1.1) < 1e-6, 'heroStats: (기본+장비) x (1+옵션%)');
    s.items.armor_D_1 = { count: 1, level: 1, opts: [] }; s.equipped.armor = 'armor_D_1'; eq(heroStats(s, w).maxHp, (base.maxHp + GRADE_BASE_D * 10) * (1 + SETS[0].bonus[2].hpPct), 'heroStats: 갑옷 HP 합산(무기와 같은 D = 새순 2세트 HP 보너스 포함)');
    s.items.dagger_B_1 = { count: 1, level: 1, opts: [] }; const atkBow = heroStats(s, w).atk; equip(s, 'dagger_B_1');
    assert(heroStats(s, w).atk > atkBow && s.weapon === 'dagger', '무기 칸 교체 → 장착한 무기 능력치만 반영'); eq(equipStats(s).atk, GRADE_BASE_D * 16 + GRADE_BASE_D * 80 * 0.5 * 1.5, '활은 무기 칸에서 빠짐(단검 B + 반지)'); equip(s, 'bow_D_1'); s.skills.keen_fletching = { level: 5, cards: 0 }; s.skills.mossweave = { level: 5, cards: 0 };
    assert(Math.abs(passiveStats(s).crit - 0.01) < 1e-9 && Math.abs(passiveStats(s).hpPct - 0.1) < 1e-9, 'passiveStats'); assert(heroStats(s, w).crit > base.crit, 'heroStats: 패시브 치명률 반영'); }
  { const s = newState(); eq(Object.keys(s.items).length, 2, '치트 없는 시작 아이템은 2개'); eq(s.cur.gold, 0, '치트 없는 시작 골드 0'); eq(Object.keys(s.skills).length, 3, '시작 스킬 3개(활·단검·대검 1개씩)'); }

  // --- 4단계: 소환·펫·오프라인·저장 ---
  { const near = (a, b) => Math.abs(a - b) < 1e-9;
    for (const type in SUMMON.types) SUMMON.types[type].weights.forEach((row, i) => {
      const p = summonTable(type, i + 1).probs; assert(near(p.reduce((a, b) => a + b, 0), 1), `소환 확률 합 1: ${type} Lv${i + 1}`);
      eq(p.length, SUMMON.types[type].grades.length, `소환 표 열 수: ${type} Lv${i + 1}`); assert(near(row.reduce((a, b) => a + b, 0), 100), `소환 가중치 합 100: ${type} Lv${i + 1}`); });
    assert(near(normalize([1, 1, 2])[2], 0.5), 'normalize 비율'); let threw = false; try { normalize([0, 0]); } catch { threw = true; } assert(threw, 'normalize 합 0이면 오류');
    threw = false; try { normalize([1, -1, 2]); } catch { threw = true; } assert(threw, 'normalize 음수 칸이면 오류');
    const pr = [0, 0.5, 0, 0.5, 0]; eq(pickIndex(pr, 0), 1, 'pickIndex r=0 → 첫 0 아닌 칸'); eq(pickIndex(pr, 0.9999), 3, 'pickIndex r=0.9999 → 마지막 0 아닌 칸'); eq(pickIndex(pr, 0.5), 3, 'pickIndex 경계');
    let zero = true; for (let i = 0; i < 1000; i++) { const k = pickIndex(pr, i / 1000); if (k === 0 || k === 2 || k === 4) zero = false; } assert(zero, 'pickIndex 확률 0 칸은 안 뽑힘'); }
  { const s = newState(), fixed = (v) => () => v; s.cur.gems = 330;                  // 고정 rng: 0 → D 등급 첫 부위
    const r = summon(s, 'equip', 1, fixed(0)); eq(s.cur.gems, 300, '소환 1회 30젬 차감'); eq(r.length, 1, '1회 결과 1개'); eq(r[0].id, 'bow_D_1', 'rng 0 → D등급 첫 부위(bow)'); eq(s.items.bow_D_1.count, 2, '소환 장비 개수 +1');
    eq(s.summon.equip.xp, 1, '소환 XP +1'); eq(summonCost(10), 300, '10회 300젬'); assert(summon(s, 'equip', 10, fixed(0)) !== null && s.cur.gems === 0, '10회 소환 300젬 차감'); eq(s.summon.equip.xp, 11, '10회 XP +10');
    eq(summon(s, 'equip', 1, fixed(0)), null, '젬 부족 시 소환 불가(null)'); eq(s.cur.gems, 0, '젬 부족이면 변화 없음'); eq(s.summon.equip.xp, 11, '실패 시 XP 변화 없음'); }
  { const s = newState(); s.cur.gems = 1e6; const r = summon(s, 'skill', 1, () => 0.7); eq(r[0].grade, 'a', '스킬 Lv1 rng 0.7 → a(b 62·a 28.2)'); assert(r[0].isNew && s.skills[r[0].id].level === 1 && s.skills[r[0].id].cards === 0, '첫 스킬 카드 → 해금 레벨 1');
    const id = r[0].id, again = summon(s, 'skill', 1, () => 0.7); eq(again[0].id, id, '같은 rng → 같은 스킬'); eq(s.skills[id].cards, 1, '중복 스킬 카드 → cards +1'); }
  { const s = newState(); s.cur.gems = 1e6; const r = summon(s, 'pet', 1, () => 0.8); eq(r[0].grade, 'c', '펫 Lv1 rng 0.8 → c(d 62·c 30)'); assert(s.pets[r[0].id].level === 1, '새 펫 획득');
    const id = r[0].id; summon(s, 'pet', 1, () => 0.8); eq(s.pets[id].count, 1, '중복 펫 → count +1'); }
  { const s = newState(); s.cur.gems = 1e6; s.summon.pet.xp = SUMMON.xpNeed[0] - 1; summon(s, 'pet', 1, () => 0); eq(s.summon.pet.level, 2, '소환 XP 가득 → 소환 레벨 2'); eq(s.summon.pet.xp, 0, '레벨업 후 XP 이월');
    s.summon.pet = { level: 5, xp: 0 }; summon(s, 'pet', 10, () => 0); eq(s.summon.pet.level, 5, '소환 레벨 5가 최대'); }
  // 12/05 소환 확률 조정·천장(docs/SUMMON-ODDS.md): Lv1부터 최상위 0.1% 이상, 규칙 등급은 표에 있음, 천장 동작·카운터 저장·옛 저장 마이그레이션
  for (const type in SUMMON.types) { const t = SUMMON.types[type], P = summonTable(type, 1).probs;
    assert(P[P.length - 1] > 0 && P[P.length - 1] <= 0.01, `소환 Lv1 최상위 등급 0% 초과·1% 이하(12/05 2차 하향): ${type}`); assert(Object.keys(t.pity || {}).length > 0, `천장 규칙 있음: ${type}`);
    for (const g in t.pity) assert(t.grades.includes(g) && Number.isInteger(t.pity[g]) && t.pity[g] > 1, `천장 규칙 등급·횟수: ${type} ${g}`); }
  { const s = newState(); s.cur.gems = 1e8; const z = () => 0, PT = (t) => SUMMON.types[t].pity;   // rng 0 = 늘 최하 등급 → 천장만으로 상위가 나온다(횟수는 data.js pity 값)
    const pull = (st, t, n) => { const out = []; while (out.length < n) out.push(...summon(st, t, 1, z)); return out; };
    const nS = PT('equip').S, nSS = PT('equip').SS, a = pull(s, 'equip', nS);
    assert(a.slice(0, nS - 1).every((r) => r.grade === 'D' && !r.pity), `천장 전 ${nS - 1}회 D(rng 0)`); assert(a[nS - 1].grade === 'S' && a[nS - 1].pity === true, `장비 ${nS}번째 S 이상 보장(pity 표시)`);
    eq(JSON.stringify(pityOf(s, 'equip')), `{"S":0,"SS":${nS}}`, 'S 나오면 S 카운터만 0, SS 카운터는 계속');
    const last = pull(s, 'equip', nSS - nS);
    assert(last[last.length - 1].grade === 'SS' && last[last.length - 1].pity, `장비 ${nSS}번째 SS 보장(높은 등급 규칙 먼저)`); eq(JSON.stringify(pityOf(s, 'equip')), '{"S":0,"SS":0}', 'SS는 S 카운터도 초기화');
    s.summonPity.equip.S = 50; summon(s, 'equip', 1, () => 0.9999); eq(pityOf(s, 'equip').S, 0, '자연히 나온 상위 등급도 카운터 초기화');
    const nA = PT('pet').a, p = pull(s, 'pet', nA); assert(p.slice(0, nA - 1).every((r) => r.grade === 'd') && p[nA - 1].grade === 'a', `펫 ${nA}번째 A 보장`);
    const sk = newState(); sk.cur.gems = 1e6; sk.summonPity = { skill: { ss: 0, sss: PT('skill').sss - 1 } }; const r = summon(sk, 'skill', 1, z)[0]; assert(r.grade === 'sss' && r.pity, `스킬 ${PT('skill').sss}번째 SSS 보장`);
    const av = newState(); av.cur.gems = 1e6; av.summonPity = { avatar: { S: PT('avatar').S - 1, SS: 0 } }; assert(['S', 'SS'].includes(summon(av, 'avatar', 1, z)[0].grade), `아바타 ${PT('avatar').S}번째 S 이상 보장`);
    const W = SUMMON.types.equip.weights, row = W[0]; W[0] = [100, 0, 0, 0, 0, 0]; const e = newState(); e.cur.gems = 1e6; e.summonPity = { equip: { S: nS - 1 } };
    eq(summon(e, 'equip', 1, z)[0].grade, 'S', '보장 등급 칸이 모두 0%면 그 등급'); W[0] = row; }
  { const s = newState(); s.cur.gems = 1e6; summon(s, 'equip', 10, () => 0); summon(s, 'pet', 10, () => 0);   // 저장 왕복·옛 저장·깨진 값
    const back = deserialize(serialize(s)); eq(JSON.stringify(back.summonPity), JSON.stringify(s.summonPity), '천장 카운터 저장 왕복'); eq(pityOf(back, 'equip').S, 10, '불러온 뒤에도 카운터 이어짐');
    const old = JSON.parse(serialize(newState())); delete old.summonPity; const o = deserialize(JSON.stringify(old));
    assert(o && JSON.stringify(pityOf(o, 'equip')) === '{"S":0,"SS":0}' && JSON.stringify(pityOf(o, 'avatar')) === '{"S":0,"SS":0}', '옛 저장(카운터 없음) → 0부터');
    const bad = deserialize(JSON.stringify({ ...newState(), summonPity: { equip: { S: -5, SS: 1e9, X: 3 }, skill: 'x', pet: { a: 'y' } } }));
    assert(bad && JSON.stringify(pityOf(bad, 'equip')) === `{"S":0,"SS":${SUMMON.types.equip.pity.SS - 1}}` && JSON.stringify(pityOf(bad, 'skill')) === '{"ss":0,"sss":0}' && pityOf(bad, 'pet').a === 0, '깨진 카운터 → 0~N-1로 정리, 모르는 등급 버림');
    const junk = deserialize(JSON.stringify({ ...newState(), summonPity: 7 })); eq(JSON.stringify(pityOf(junk, 'pet')), '{"a":0}', '카운터 필드가 객체가 아니면 새로'); }
  { const s = newState(); s.cur.gems = 1e6; s.summon.equip.level = 5; let sss = false; for (let i = 0; i < 2000; i++) for (const r of summon(s, 'equip', 10)) if (r.grade === 'SSS') sss = true; assert(!sss, '장비 소환에 SSS 없음(2만 회)'); }
  const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
  // 12/05 2차 하향: S 이상 확률이 레벨마다 1차 값보다 낮고(장비 S Lv1 0.3·Lv5 3, SS = S/4, 스킬 sss Lv5 1), 천장 횟수는 늘었다
  { const E = SUMMON.types.equip.weights; eq(E.map((w) => w[4]).join(), '0.3,0.6,1,1.8,3', '장비 S Lv1~5'); assert(E.every((w) => near(w[5], w[4] / 4)), '장비 SS = S/4');
    eq(SUMMON.types.skill.weights[4][4], 1, '스킬 sss Lv5 1%'); const P = (t) => SUMMON.types[t].pity;
    eq(JSON.stringify([P('equip'), P('skill'), P('pet'), P('avatar')]), JSON.stringify([{ S: 150, SS: 500 }, { ss: 150, sss: 800 }, { a: 100 }, { S: 150, SS: 450 }]), '천장 장비 150/500·스킬 150/800·펫 100·아바타 150/450');
    for (const t in SUMMON.types) SUMMON.types[t].weights.forEach((w, i) => assert(near(w.reduce((a, b) => a + b, 0), 100, 1e-9), `${t} Lv${i + 1} 합 100`));
    eq(probPct(0.00075), '0.075', '1% 미만 확률은 소수 셋째 자리까지'); eq(probPct(0.003), '0.3', '0.3%'); eq(probPct(0.3), '30.0', '1% 이상은 첫째 자리'); eq(probPct(0), '0.0', '0%'); }
  // 12/05 드랍: 한 칸 올림은 A까지(S·SS는 표로만), 60스테이지까지 S 없음
  { const r = (() => { let x = 5; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); })(); let hi = 0;
    for (let i = 0; i < 20000; i++) hi = Math.max(hi, rollGrade(55, 'boss', r)); assert(hi <= DROPS.upMax, `S55 대보스 드랍도 A 이하(올림 상한 ${GRADES[DROPS.upMax]})`);
    assert(DROPS.grades.filter(([hi]) => hi <= 60).every(([, w]) => !w[4] && !w[5]), '1~60 스테이지 드랍 표에 S·SS 없음');
    eq(rollDrops(1, 'boss', () => 0.5, 1.5).filter((d) => d.kind === 'equip').length, 3, '드랍 배율(세트 drop) 1.5 → 대보스 2개 × 1.5 = 3개');
    eq(offlineDrops(10000, 1, 1.1).equips, Math.floor(10000 * DROPS.equip.normal * 1.1), '오프라인 드랍에도 배율'); }
  // 12/05 강화 확률(ENHANCE_RATE): 단계가 오를수록 내려감, 실패 = 레벨 그대로·재료 failCost만, 장비 파괴 없음
  { for (const t of [ENHANCE_RATE.item, ENHANCE_RATE.skill]) assert(t.every(([hi, p], i) => p > 0 && p <= 1 && (!i || (hi > t[i - 1][0] && p < t[i - 1][1]))), '확률표: 레벨 오름차순·확률 내림차순');
    assert(ENHANCE_RATE.merge.every((p, i) => !i || p <= ENHANCE_RATE.merge[i - 1]), '합성 확률: 등급이 높을수록 낮거나 같음');
    eq(enhanceRate(1), 1, 'Lv1~9 100%'); eq(enhanceRate(9), 1, 'Lv9 100%'); eq(enhanceRate(10), 0.9, 'Lv10 90%'); eq(enhanceRate(149), ENHANCE_RATE.item[ENHANCE_RATE.item.length - 1][1], '마지막 구간');
    const s = newState(); s.items.armor_A_1 = { count: 1, level: 30, opts: [] }; const c = enhanceCost(3, 30, 'armor'); s.cur.stones = c.stones * 3; s.cur.gold = c.gold * 3;
    eq(enhance(s, 'armor_A_1', () => 0.99), 'fail', 'Lv30(70%) rng 0.99 → 실패'); eq(s.items.armor_A_1.level, 30, '실패: 레벨 유지'); assert(s.items.armor_A_1.count === 1, '실패: 장비 파괴 없음');
    eq(s.cur.stones, c.stones * 3 - failCostOf(c).stones, '실패: 강화석 절반(올림)만 소모'); eq(s.cur.gold, c.gold * 3 - failCostOf(c).gold, '실패: 골드 절반만');
    eq(enhance(s, 'armor_A_1', () => 0.5), 'up', 'rng 0.5 < 70% → 성공'); eq(s.items.armor_A_1.level, 31, '성공: 레벨 +1');
    s.cur.stones = 0; eq(enhance(s, 'armor_A_1', () => 0), '', '재료 부족 → 시도 불가(빈 문자열)'); eq(s.items.armor_A_1.level, 31, '시도 불가: 변화 없음');
    eq(rateRows([[10, 1], [20, 0.9], [Infinity, 0.8]]).map((r) => `${r.from}-${r.to}:${r.pct}`).join(), '1-9:100,10-19:90,20-null:80', '확률표 행(화면)');
    const k = newState(); k.skills.briar_volley = { level: 20, cards: 20 }; eq(levelUpSkill(k, 'briar_volley', () => 0.99), 'fail', '스킬 Lv20(80%) 실패'); eq(k.skills.briar_volley.level, 20, '스킬 실패: 레벨 유지'); eq(k.skills.briar_volley.cards, 16, '스킬 실패: 카드 8장 중 4장만');
    eq(levelUpSkill(k, 'briar_volley', () => 0), 'up', '스킬 성공'); eq(k.skills.briar_volley.cards, 8, '스킬 성공: 카드 8장');
    const m = newState(); m.items.ring_A_4 = { count: 4, level: 1, opts: [] }; eq(mergeRate('ring_A_4'), ENHANCE_RATE.merge[3], 'A★4 → S 합성 확률'); eq(mergeRate('ring_A_2'), 1, '같은 등급 성급 합성 100%');
    eq(merge(m, 'ring_A_4', () => 0.999), '', 'A→S 합성 실패 → 빈 문자열'); eq(m.items.ring_A_4.count, 2, '합성 실패: 4개 중 2개만 소모'); assert(!m.items.ring_S_1, '합성 실패: 결과 없음');
    m.items.ring_A_4.count = 4; eq(merge(m, 'ring_A_4', () => 0), 'ring_S_1', 'A→S 합성 성공'); }
  // 12/05 장비 세트(SETS: 세트 = 등급 계열): 2/4/5부위 누적 보너스, 능력치·쿨·드랍 반영, 저장 왕복
  { eq(SETS.length >= 6 && SETS.length <= 8, true, '세트 6~8종'); eq(SETS.length, GRADES.length, '세트 = 등급 수'); eq(new Set(SETS.map((x) => x.name)).size, SETS.length, '세트 이름 중복 없음');
    assert(SETS.every((x) => SET_TIERS.every((t) => Object.keys(x.bonus[t]).length && Object.keys(x.bonus[t]).every((k) => KO.setStat[k]))), '모든 세트 2/4/5 보너스 + 이름표');
    const s = newState(), w = newWorld(); eq(setOf('bow_D_3'), 0, 'D 장비 = 새순 세트'); eq(setOf('armor_SSS_1'), 6, 'SSS = 깨어난 세계수');
    eq(JSON.stringify(setCounts(s)), '{"0":1}', '시작: 새순 1부위'); eq(JSON.stringify(setBonus(s)), JSON.stringify({ atkPct: 0, hpPct: 0, crit: 0, critDmg: 0, cdr: 0, drop: 0 }), '1부위 = 보너스 없음');
    const atk0 = heroStats(s, w).atk;
    for (const p of ['armor', 'boots', 'ring', 'necklace']) { s.items[p + '_D_1'] = { count: 1, level: 1, opts: [] }; s.equipped[p] = p + '_D_1'; }
    const b = setBonus(s), D = SETS[0].bonus; eq(setCounts(s)[0], 5, '새순 5부위'); assert(near(b.hpPct, D[2].hpPct) && near(b.atkPct, D[4].atkPct) && near(b.drop, D[5].drop), '2·4·5 단계 누적');
    assert(near(heroStats(s, w).atk, atk0 * (1 + D[4].atkPct) + 0, 1e-6) || heroStats(s, w).atk > atk0, '세트 공격 % → 영웅 공격력');
    s.equipped.ring = null; eq(setBonus(s).drop, 0, '4부위 = 5부위 보너스 꺼짐'); assert(near(setBonus(s).atkPct, D[4].atkPct), '4부위 보너스 유지');
    s.equipped.boots = null; s.equipped.necklace = null; eq(setBonus(s).atkPct, 0, '2부위 = 4부위 보너스 꺼짐');
    const x = newState(); for (const p of ['armor', 'boots', 'ring', 'necklace']) { x.items[p + '_B_1'] = { count: 1, level: 1, opts: [] }; x.equipped[p] = p + '_B_1'; } x.items.bow_B_1 = { count: 1, level: 1, opts: [] }; x.equipped.weapon = 'bow_B_1';
    assert(near(skillCd(x, 'briar_volley'), SKILLS.briar_volley.cd * (1 - SETS[2].bonus[5].cdr)), '은잎 5세트 쿨 감소 → skillCd'); eq(heroStats(x, newWorld()).critDmg, HERO.critDmg + SETS[2].bonus[4].critDmg, '은잎 4세트 치명 피해 %p');
    x.skills.steady_breath = { level: 999, cards: 0 }; eq(skillCd(x, 'briar_volley'), SKILLS.briar_volley.cd * (1 - STAT_CAP.cdr), '쿨 감소 상한(패시브 + 세트)');
    const back = deserialize(serialize(x)); eq(JSON.stringify(setBonus(back)), JSON.stringify(setBonus(x)), '세트 보너스 저장 왕복(장착 키에서 다시 계산)');
    eq(setTiers(2, 4).map((t) => t.on).join(), 'true,true,false', '세트 단계 표시 2·4 켜짐'); eq(setBonusText({ critDmg: 8, cdr: 0.03 }), '치명 피해 +8%p · 스킬 쿨 -3%', '세트 보너스 문구'); }
  // 12/05 이름 교체(표시명만, id 유지)
  { eq(KO.avatars.rina, '리네', '주인공 표시명 리네'); eq(PETS.cinderpaw.name, 'Sootfoot', 'Cinderpaw → Sootfoot'); eq(KO.pets.cinderpaw, '잿불발', '한글 잿불발 유지'); eq(SKILLS.hawkeye.name, 'Falcon Sight', 'Hawkeye Focus → Falcon Sight');
    eq(SKILLS.star_fall.name, 'Shooting Stars', 'star_fall 영문 = Shooting Stars'); eq(PETS.moss.name, 'Mossy', 'Moss → Mossy'); eq(SKILLS.wildheart.name, 'Feral Rush', 'Wildheart Frenzy → Feral Rush');
    assert(newState().avatars.selected === 'rina' && SKILLS.hawkeye && PETS.cinderpaw, 'id는 그대로(저장 호환)'); }
  // 오프라인
  { const sec = (n) => n * 1000, r = calcOffline(sec(7200), 12, 0.2);
    eq(r.sec, 7200, '오프라인 2시간 sec'); eq(r.kills, 1440, '오프라인 kills = sec x killRate'); eq(r.gold, 1440 * killReward(12).gold, '오프라인 골드'); eq(r.xp, 1440 * killReward(12).xp, '오프라인 XP'); eq(r.stones, 1440 * killReward(12).stones, '오프라인 강화석');
    eq(calcOffline(sec(30), 5, 0.2), null, '30초 → null'); eq(calcOffline(sec(59.9), 5, 0.2), null, '59.9초 → null'); assert(calcOffline(sec(60), 5, 0.2) !== null, '60초 → 보상');
    eq(calcOffline(sec(10 * 3600), 5, 0.2).sec, OFFLINE.maxSec, '10시간 → 8시간으로 잘림'); eq(calcOffline(sec(10 * 3600), 5, 0.2).kills, 8 * 3600 * 0.2, '8시간 kills');
    eq(calcOffline(-sec(7200), 5, 0.2), null, '음수 시간(시계 되돌림) → null'); eq(calcOffline(NaN, 5, 0.2), null, 'NaN 시간 → null'); eq(calcOffline(sec(3600), 5, 0).kills, 0, 'killRate 0 → kills 0');
    eq(calcOffline(sec(3600), 10, 0.2).gold, 720 * killReward(10).gold, '보스 스테이지도 현재 스테이지 기준(매 스테이지 보스라 s-1 보정 제거)'); eq(calcOffline(sec(3600), 1, 0.2).gold, 720 * killReward(1).gold, '스테이지 1 보스 아님');
    const s = newState(), rr = calcOffline(sec(3600), 20, 0.2), up = applyOffline(s, rr); eq(s.cur.gold, rr.gold, '지급: 골드'); eq(s.cur.stones, rr.stones, '지급: 강화석'); assert(up > 0 && s.hero.level > 1 && s.cur.gems === 300 + 50 * up, '지급: XP → 레벨업·젬'); }
  // 펫
  eq(petCardsNeed('a', 3), 12, 'petCardsNeed(a,3)'); eq(petCardsNeed('d', 5), 5, 'petCardsNeed(d,5)'); eq(petMatNeed(3), 30, 'petMatNeed(3)');
  { const s = newState(); s.pets.tidewhisker = { level: 1, count: 3 }; s.mats.water = 100; assert(!levelUpPet(s, 'tidewhisker'), '중복 3장(필요 4)이면 레벨업 불가');
    s.pets.tidewhisker.count = 4; s.mats.water = 5; assert(!levelUpPet(s, 'tidewhisker'), '재료 부족이면 레벨업 불가'); s.mats.water = 15; assert(levelUpPet(s, 'tidewhisker') && s.pets.tidewhisker.level === 2 && s.pets.tidewhisker.count === 0 && s.mats.water === 5, '펫 레벨업: 중복·재료 소모');
    assert(!levelUpPet(s, 'bolt'), '미보유 펫 레벨업 불가'); s.pets.pip = { level: 20, count: 999 }; s.mats.fire = 1e6; assert(!levelUpPet(s, 'pip'), 'd급 최대 20에서 레벨업 불가'); }
  { const s = newState(), w = newWorld(); eq(petBuff(s).atkPct, 0.01, 'Pip Lv1 공격 +1%'); const base = heroStats(s, w).atk; s.pets.pip.level = 11; assert(Math.abs(heroStats(s, w).atk - base * 1.11 / 1.01) < 1e-6, '펫 버프가 공격력에 반영(Lv11 +11%)');
    s.petEquipped = null; eq(petBuff(s).atkPct, 0, '펫 미장착 버프 0'); s.pets.flarefinch = { level: 3, count: 0 }; s.petEquipped = 'flarefinch'; eq(heroStats(s, w).critDmg, HERO.critDmg + 6, '치명 피해 펫 Lv3 +6'); }
  // 12/05 몬스터 드랍(drops.js): 종류·등급 표·개수·연출 위치·상한·오프라인
  { const lcg = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    eq(dropKind(10, { boss: true }), 'boss', '10의 배수 보스 = 대보스'); eq(dropKind(9, { boss: true }), 'mini', '그 외 보스 = 소형'); eq(dropKind(9, { elite: true }), 'elite', '정예'); eq(dropKind(9, {}), 'normal', '일반');
    eq(gradeWeights(1), DROPS.grades[0][1], '1스테이지 = 첫 구간'); eq(gradeWeights(21), DROPS.grades[1][1], '21스테이지 = 둘째 구간'); eq(gradeWeights(999), DROPS.grades[DROPS.grades.length - 1][1], '먼 스테이지 = 마지막 구간');
    for (const st of [1, 30, 50, 70, 120]) { const r = lcg(st), c = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 20000; i++) c[rollGrade(st, 'normal', r)]++; const w = gradeWeights(st), tot = w.reduce((a, b) => a + b, 0);
      assert(w.every((x, g) => Math.abs(c[g] / 20000 - x / tot) < 0.015), `등급 분포가 표와 일치(스테이지 ${st})`); eq(c[6], 0, `SSS는 드랍 안 됨(스테이지 ${st})`); }
    { const r = lcg(7); let hi = 0, lo = 0; for (let i = 0; i < 4000; i++) { hi += rollGrade(50, 'boss', r); lo += rollGrade(50, 'normal', r); } assert(hi > lo, '보스는 등급이 더 높게(up 확률)'); }
    { const r = lcg(3), n = { normal: 0, elite: 0, mini: 0, boss: 0 }, N = 20000; for (const k in n) for (let i = 0; i < N; i++) n[k] += rollDrops(40, k, r).filter((d) => d.kind === 'equip').length;
      for (const k in n) assert(Math.abs(n[k] / N - DROPS.equip[k]) < 0.01 + DROPS.equip[k] * 0.05, `장비 개수 기대값 ${k} ${(n[k] / N).toFixed(3)} ≈ ${DROPS.equip[k]}`);
      assert(n.boss > n.mini && n.mini > n.elite && n.elite > n.normal, '보스 > 소형 > 정예 > 일반'); }
    { const d = rollDrops(55, 'boss', () => 0.5).find((x) => x.kind === 'equip'); assert(/^(bow|dagger|armor|boots|ring|necklace)_(D|C|B|A|S|SS)_1$/.test(d.key), '장비 키 형식(★1, 6부위)'); }
    eq(matAmount(1), 1, '재료 1~20 = 1'); eq(matAmount(41, 'boss'), 3 * DROPS.matMult.boss, '재료 양 = 구간 × 배수');
    { const hero = { x: 500, y: 300 }, d = { x0: 100, y0: 200, x: 120, y: 210, t: 0 }, P = DROPS.pickup;
      eq(dropPose(d, hero).phase, 'pop', '처음엔 튀어 오름'); d.t = P.pop + 0.01; const r = dropPose(d, hero); assert(r.phase === 'rest' && r.x === 120, '바닥에 떠 있음'); d.t = P.delay + P.fly * 0.999; const f = dropPose(d, hero); assert(f.phase === 'fly' && Math.abs(f.x - 500) < 2, '끝에 Rine 위치로'); }
    { const s = newState(), w = newWorld(), g0 = Object.keys(s.items).length; spawnDrops(s, w, Array.from({ length: DROPS.maxField + 5 }, () => ({ kind: 'equip', key: 'boots_C_1', g: 1 })), 300, 300);
      eq(w.drops.length, DROPS.maxField, '필드 드랍 상한'); eq(s.items.boots_C_1.count, 5, '상한 초과분은 즉시 획득'); updateDrops(s, w, 0.1); eq(w.drops.length, DROPS.maxField, '대기 중엔 그대로'); collectDrops(s, w); eq(s.items.boots_C_1.count, DROPS.maxField + 5, '남은 드랍 즉시 획득(손실 없음)'); assert(g0 >= 2, ''); }
    { const o = offlineDrops(10000, 45); eq(o.equips, Math.floor(10000 * DROPS.equip.normal), '오프라인 장비 = 처치 × 확률'); eq(o.mats, Math.floor(10000 * DROPS.mat.normal) * 3, '오프라인 재료'); eq(offlineDrops(1e9, 1).equips, DROPS.offlineCap, '오프라인 장비 상한');
      const s = newState(), got = applyOfflineDrops(s, 45, o, lcg(1)); eq(got.length, o.equips, '오프라인 장비 지급 수'); eq(s.mats.fire + s.mats.water + s.mats.grass, o.mats, '오프라인 재료 지급'); }
    { const s = newState(), w = newWorld(); s.stage.current = s.stage.best = 10; s.stage.inBoss = true; const r = Math.random; Math.random = lcg(5); killEnemy(s, w, { x: 300, y: 300, boss: true, size: 90 }); Math.random = r;
      assert(w.drops.filter((d) => d.kind === 'equip').length >= DROPS.equip.boss, '대보스 처치 = 장비 확정 드랍'); } }
  // 12/05 펫 모험 삭제: 옛 저장의 진행 중·완료 모험은 불러올 때 보상 정산 + 필드 삭제. 펫 장착·획득은 그대로
  { const o = JSON.parse(serialize(newState())); o.adventures = { fire: { petId: 'pip', diff: 0, endsAt: 1 }, water: null, grass: { petId: 'moss', diff: 3, endsAt: 9e15 } }; o.mats.fire = 5; o.cur.gems = 100; o.missions.prog.adventure = 1;
    const d = deserialize(JSON.stringify(o)); assert(d && !('adventures' in d), '옛 모험 필드 삭제');
    eq(d.mats.fire, 5 + LEGACY_ADVENTURE_REWARD[0].mat, '완료 모험 재료 정산'); eq(d.mats.grass, LEGACY_ADVENTURE_REWARD[3].mat, '진행 중 모험도 재료 정산'); eq(d.cur.gems, 100 + LEGACY_ADVENTURE_REWARD[3].gem, '모험 젬 정산');
    const again = deserialize(serialize(d)); eq(again.mats.fire, d.mats.fire, '정산은 1회뿐(다시 불러와도 그대로)');
    const junk = JSON.parse(serialize(newState())); junk.adventures = { fire: { diff: 'x' }, water: 7 }; const j2 = deserialize(JSON.stringify(junk)); assert(j2 && j2.mats.fire === 0 && !('adventures' in j2), '깨진 모험 데이터는 보상 없이 삭제');
    const s = newState(); assert(equipPet(s, 'pip') && !equipPet(s, 'ghost'), '펫 장착은 그대로'); }
  // 12/05 백로그 6: 스킬 룬(data.js RUNES, skills.js)
  { const mk = () => { const s = newState(); s.skills.thorn_pierce = { level: 1, cards: 0 }; return s; };
    eq(Object.keys(RUNES).length >= 6 && Object.keys(RUNES).length <= 8, true, '룬 종류 6~8');
    const s = mk(); assert(!runeSlotOpen(s, 'thorn_pierce'), '룬 슬롯: Lv1 A등급은 잠김'); s.skills.thorn_pierce.level = RUNE_UNLOCK.a; assert(runeSlotOpen(s, 'thorn_pierce'), `룬 슬롯: A Lv${RUNE_UNLOCK.a} 해금`);
    eq(runeUnlockLv('keen_fletching'), null, '패시브는 룬 슬롯 없음'); eq(runeUnlockLv('wildheart'), RUNE_UNLOCK.sss, 'sss는 Lv1 해금');
    eq(equipRuneBlock(s, 'thorn_pierce', 'power'), '룬 없음', '룬 미보유 → 장착 불가'); s.runes.owned.power = 1; assert(equipRune(s, 'thorn_pierce', 'power'), '룬 장착'); eq(runeOf(s, 'thorn_pierce'), 'power', 'runeOf');
    eq(runeFree(s, 'power'), 0, '장착 중인 룬은 빈 개수에서 빠짐'); s.skills.briar_volley.level = RUNE_UNLOCK.b; eq(equipRuneBlock(s, 'briar_volley', 'power'), '룬 없음', '같은 룬 1개를 두 스킬에 못 낌');
    eq(equipRuneBlock(s, 'briar_volley', 'area'), '효과 없음', '범위 룬: 반경 없는 스킬엔 효과 없음'); eq(equipRuneBlock(s, 'hawkeye', 'pierce'), '미보유', '미보유 스킬');
    assert(!runeFits(SKILLS.hawkeye, 'pierce') && runeFits(SKILLS.hawkeye, 'haste') && runeFits(SKILLS.hawkeye, 'power'), '버프: 쿨감·위력만');
    assert(unequipRune(s, 'thorn_pierce') && runeFree(s, 'power') === 1 && !runeOf(s, 'thorn_pierce'), '룬 해제 → 보유로');
    // runeSkill(순수): 표 변화
    near2(runeSkill(SKILLS.thorn_pierce, 'power').mult, SKILLS.thorn_pierce.mult * RUNES.power.mult) || assert(false, '위력 룬 mult'); eq(runeSkill(SKILLS.briar_volley, 'extra').hits, SKILLS.briar_volley.hits + 1, '추가 투사체 룬: hits +1');
    eq(runeSkill(SKILLS.star_fall, 'extra').points, SKILLS.star_fall.points + 1, '추가 룬: 낙하 지점 +1'); eq(runeSkill(SKILLS.mist_twin, 'extra').count, 3, '추가 룬: 분신 +1'); assert(near2(runeSkill(SKILLS.gale_rain, 'area').radius, SKILLS.gale_rain.radius * 1.25), '범위 룬: 반경 ×1.25');
    assert(near2(runeSkill(SKILLS.dew_slash, 'area').arc, SKILLS.dew_slash.arc + 30), '범위 룬: 부채꼴 +30°'); eq(runeSkill(SKILLS.briar_volley, 'area'), SKILLS.briar_volley, '맞지 않는 룬 = 원본 그대로'); eq(SKILLS.briar_volley.hits, 3, '원본 표는 안 바뀜');
    { const q = mk(); q.skills.thorn_pierce.level = 20; q.runes.owned.haste = 1; const c0 = skillCd(q, 'thorn_pierce'); equipRune(q, 'thorn_pierce', 'haste'); assert(near2(skillCd(q, 'thorn_pierce'), c0 * RUNES.haste.cd), '쿨감 룬: skillCd × 0.85'); }
    // 조각·합성·교환
    { const q = mk(); eq(craftRune(q), null, '조각 부족 → 합성 불가'); q.runes.shards = RUNE_CRAFT + 3; const r = craftRune(q, () => 0); eq(r, Object.keys(RUNES)[0], '조각 합성 → 무작위 룬(rng 0 = 첫 종류)'); eq(q.runes.shards, 3, '조각 소모');
      q.runes.owned.frost = RUNE_SWAP; assert(swapRuneBlock(q, 'frost', 'frost'), '같은 종류 교환 불가'); assert(swapRune(q, 'frost', 'crit') && !q.runes.owned.frost && q.runes.owned.crit === 1, `교환: 같은 룬 ${RUNE_SWAP}개 → 원하는 룬`); }
    { const lcg = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), r = lcg(9), N = 40000; let n = 0, nb = 0; for (let i = 0; i < N; i++) n += rollDrops(10, 'normal', r).filter((d) => d.kind === 'rune').reduce((a, d) => a + d.n, 0);
      for (let i = 0; i < 400; i++) nb += rollDrops(10, 'boss', r).filter((d) => d.kind === 'rune').reduce((a, d) => a + d.n, 0);
      assert(Math.abs(n / N - RUNE_DROP.normal) < 0.002, `룬 조각 드랍 일반 ${(n / N).toFixed(4)} ≈ ${RUNE_DROP.normal}`); eq(nb, 400 * RUNE_DROP.boss, '대보스 룬 조각 확정');
      const q = newState(), w = newWorld(); grantDrop(q, w, { kind: 'rune', n: 2 }, false); eq(q.runes.shards, 2, '룬 조각 줍기'); eq(offlineDrops(10000, 5).runes, Math.floor(10000 * RUNE_DROP.normal), '오프라인 룬 조각'); }
    // 12/05 대보스 128 밸런스(sim --bigboss): 활도 예고 원 회피, 보스 사망 시 예고 원·탄환 정리
  { const s = newState(), w = newWorld(); w.noAutoSkill = true; w.hero.atkTimer = 99; const b = { x: w.hero.x, y: w.hero.y - 120, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, boss: true, size: 128, patTimer: 99, pat: 1, flash: 0, id: 'boss_mossback' }; w.boss = b;
    w.telegraphs.push({ x: w.hero.x, y: w.hero.y, r: 60, t: 0.8, dmg: 0 }); const x0 = w.hero.x, y0 = w.hero.y; updateCombat(s, w, 0.1, () => 0.5); assert(Math.hypot(w.hero.x - x0, w.hero.y - y0) > 1, '활: 내려찍기 예고 원 밖으로 이동');
    const s2 = newState(); s2.stage.current = 10; s2.stage.best = 10; s2.stage.inBoss = true; const w2 = newWorld(); const b2 = { ...b, hp: 1 }; w2.boss = b2; w2.telegraphs.push({ x: 0, y: 0, r: 60, t: 0.5, dmg: 99 }); w2.projectiles.push({ team: 'enemy', x: 0, y: 0, vx: 0, vy: 0, dmg: 9, life: 4 });
    killEnemy(s2, w2, b2); eq(w2.telegraphs.length + w2.projectiles.filter((p) => p.team === 'enemy').length, 0, '보스 처치 → 남은 예고 원·보스 탄환 제거'); }
  // 12/05 도트 격자 이펙트(pxdraw.js): 계단식 알파·디더·격자 칸
  { eq(stepA(0), 0, 'stepA 0'); eq(stepA(1), 1, 'stepA 1'); eq(stepA(0.5), 2 / 3, 'stepA 0.5 → 2/3(3단계)'); eq(stepA(0.2), 1 / 3, 'stepA 0.2 → 1/3');
    const d = pxAlpha(0.2); assert(d.dith && d.a === stepA(0.4), '낮은 알파 → 체커 디더 + 알파 ×2'); assert(!pxAlpha(0.8).dith, '높은 알파 → 디더 없음');
    const L = lineCells(0, 0, 20, 0, 2); eq(L[0].join(), '0,0', '선 시작 칸'); eq(L[L.length - 1].join(), '10,0', '선 끝 칸'); eq(lineCells(0, 0, 0, 20, 2, 3).length, 33, '선 두께 3칸');
    const R = ringCells(0, 0, 20, 20, 2); assert(R.every(([x, y]) => Math.abs(Math.hypot(x * 2, y * 2) - 20) <= 2), '링 칸은 반지름 ±1칸'); assert(R.every(([x, y]) => Number.isInteger(x) && Number.isInteger(y)), '링 칸 = 정수 격자');
    const D = discCells(0, 0, 10, 10, 2); assert(D.length > 60 && D.length < 90, `원 칸 수 ${D.length} ≈ π×5²`); }
  // 12/05 맵 미세조정: 상단 띠 큰 소품 가림 상한·왼쪽 가장자리 큰 소품 상한
  { const cells = [{ name: 'tall', kind: 'big', x: 0, y: 0, w: 60, h: 64 }, { name: 'mid', kind: 'big', x: 0, y: 0, w: 50, h: 40 }, { name: 's', kind: 'small', x: 0, y: 0, w: 16, h: 16 }];
    let worst = 0, leftMax = 0; for (let st = 1; st <= 60; st++) { const L = stageLayout(st), P = placeProps(L.ch, cells, L.seed, L);
      for (const p of P) if (p.band === 'top') worst = Math.max(worst, (HUD_RECTS.top[3] - (p.y - p.h)) / p.h);
      leftMax = Math.max(leftMax, P.filter((p) => p.band === 'side' && p.x < W / 2).length); }
    assert(worst <= MAP.topHide + 1e-9, `상단 띠 소품 가림 최대 ${(worst * 100).toFixed(0)}% ≤ ${MAP.topHide * 100}%`); assert(leftMax <= MAP.leftBigMax, `왼쪽 가장자리 큰 소품 ${leftMax} ≤ ${MAP.leftBigMax}`); }
  // 12/05 분노 시트: 대보스 변형 2종 전용(pixelfx leaf-storm 색 변형) + ui_swap(무기 스왑 버튼 삭제 후 미사용) manifest 정리
  { const man = readJson2('assets/manifest.json'); if (man) { const ids = new Set(man.map((e) => e.id));
      for (const b of ['runemane', 'rimetusk']) { assert(ids.has('fx_rage_' + b), `fx_rage_${b} manifest`); eq(rageSheetId('boss_' + b, (id) => ids.has(id)), 'fx_rage_' + b, `분노 시트: boss_${b} → 전용 시트`); }
      assert(!ids.has('ui_swap'), 'ui_swap 미사용 → manifest에서 정리'); } else assert(true, 'manifest 없음(점검 건너뜀)'); }
  // 저장
    { const q = mk(); q.skills.thorn_pierce.level = 10; q.runes = { shards: 4, owned: { power: 1, venom: 2 }, eq: { thorn_pierce: 'power' } }; const d = deserialize(serialize(q)); eq(JSON.stringify(d.runes), JSON.stringify(q.runes), '룬 저장 왕복');
      const o = JSON.parse(serialize(q)); delete o.runes; eq(JSON.stringify(deserialize(JSON.stringify(o)).runes), JSON.stringify({ shards: 0, owned: {}, eq: {} }), '옛 저장(룬 없음) → 빈 룬');
      eq(JSON.stringify(sanitizeRunes({ shards: -3, owned: { power: 1, nope: 5, crit: NaN }, eq: { thorn_pierce: 'power', briar_volley: 'power', hawkeye: 'pierce', ghost: 'power' } })), JSON.stringify({ shards: 0, owned: { power: 1 }, eq: { thorn_pierce: 'power' } }), 'sanitizeRunes: 모르는 종류·넘치는 장착·효과 없는 룬·없는 스킬 버림'); }
    // 전투: 관통·도트·감속(시트 없음 → 즉시 적용)
    const fight = (rune) => { const q = mk(), w = newWorld(); w.noAutoSkill = true; q.skills.thorn_pierce.level = 10; q.runes.owned[rune] = 1; equipRune(q, 'thorn_pierce', rune); w.hero.atkTimer = 99;
      const m = (x, y) => ({ x, y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false });
      w.monsters.push(m(w.hero.x + 100, w.hero.y), m(w.hero.x + 100, w.hero.y + 60)); castSkill(q, w, 'thorn_pierce', () => 0.5); return w; };
    { const w = fight('pierce'); assert(w.monsters[0].hp < 1e9 && w.monsters[1].hp < 1e9, '관통 룬: 직선 밖 옆 적도 연쇄 피해'); const wn = fight('haste'); eq(wn.monsters[1].hp, 1e9, '룬 없이(쿨감)는 옆 적 피해 없음'); }
    { const w = fight('venom'); assert(w.monsters[0].dot && w.monsters[0].dot.left === RUNES.venom.dur, '도트 룬: 중독'); const w2 = fight('frost'); eq(w2.monsters[0].slowT, RUNES.frost.dur, '감속 룬: slowT');
      const x0 = w2.monsters[0].x; w2.monsters[0].x = w2.hero.x + 200; updateCombat(newState(), w2, 0.1, () => 0.5); assert(w2.monsters[0].slowT < RUNES.frost.dur, '감속 시간 감소'); }
  }
  // 저장
  { const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, m }; };
    const s = newState(); s.stage.current = 33; s.stage.best = 33; s.cur.gold = 12345;   // E1: best ≥ current로 복구하므로 일관된 값으로
    s.items.armor_B_2 = { count: 2, level: 7, opts: [{ type: 'hpPct', val: 2.5, tier: 0 }] }; s.equipped.armor = 'armor_B_2'; s.pets.moss = { level: 4, count: 2 };
    const back = deserialize(serialize(s)); assert(JSON.stringify(back) === JSON.stringify(s), '직렬화 왕복 후 같은 값');
    { const o = JSON.parse(serialize(s)); o.items.armor_B_2.opts = [{ type: 'hpPct', val: 5.5 }, { type: 'crit', val: 1.9 }]; o.items.armor_B_2.pend = [{ type: 'atkPct', val: 3, tier: 9 }, { type: 'zzz', val: 1 }]; const d = deserialize(JSON.stringify(o));   // 12/05 백로그 6 옵션 마이그레이션
      eq(JSON.stringify(d.items.armor_B_2.opts), JSON.stringify([{ type: 'hpPct', val: 5.5, tier: 2 }, { type: 'crit', val: 1.9, tier: 3 }]), '옛 옵션(단계 없음) 값 보존 + 단계 계산');
      eq(JSON.stringify(d.items.armor_B_2.pend), JSON.stringify([{ type: 'atkPct', val: 3, tier: 0 }]), '재설정 후보 저장·검증(이상 단계 재계산·모르는 종류 버림)'); }
    { const n = newState(); assert(isSeen(n, 'bow_D_1') && isSeen(n, 'dagger_D_1'), '신규 표시: 시작 장비는 본 것'); n.items.ring_C_1 = { count: 1, level: 1, opts: [] };
      assert(!isSeen(n, 'ring_C_1'), '신규 표시: 새 장비 = 신규'); let r = deserialize(serialize(n)); assert(!isSeen(r, 'ring_C_1'), '신규 표시 저장 왕복(새로고침 뒤에도 신규)');
      markSeen(r, 'ring_C_1'); r = deserialize(serialize(r)); assert(isSeen(r, 'ring_C_1'), '본 장비는 저장 뒤에도 신규 아님');
      const old = JSON.parse(serialize(n)); delete old.seenItems; const o = deserialize(JSON.stringify(old)); assert(isSeen(o, 'ring_C_1') && o.seenItems.length === Object.keys(o.items).length, '옛 저장(seenItems 없음) = 보유 전부 본 것');
      eq(JSON.stringify(migrateSeen(['bow_D_1', 'bow_D_1', 'x<y', 5, 'ring_S_1'], { bow_D_1: {} })), '["bow_D_1"]', 'migrateSeen: 보유 키만·중복 제거'); }
    eq(deserialize('{깨진 json'), null, '깨진 JSON → null'); eq(deserialize('null'), null, 'null 값 → null'); eq(deserialize('[]'), null, '배열 → null'); eq(deserialize('{"v":"1"}'), null, 'v가 문자열 → null'); eq(deserialize('{"stage":{}}'), null, 'v 없음 → null'); eq(deserialize('{"v":99}'), null, '미래 버전 → null');
    eq(deserialize(JSON.stringify({ ...newState(), hero: { level: 'x', xp: 0 } })), null, '레벨이 문자열 → null'); eq(deserialize(JSON.stringify({ ...newState(), cur: { gold: -5, gems: 0, stones: 0 } })), null, '음수 재화 → null');
    const old = deserialize(JSON.stringify({ v: 0, hero: { level: 7 }, cur: { gold: 50 }, stage: { current: 5 } }));            // 옛 버전: 필드 대부분 없음
    assert(old && old.hero.level === 7 && old.hero.xp === 0 && old.cur.gold === 50 && old.cur.gems === 300 && old.stage.current === 5 && old.stage.best === 5, '옛 버전 → 빠진 필드를 기본값으로 채움(E1: best는 current 이상으로)');
    assert(old.pets.pip && old.summon.pet.level === 1 && old.mats.fire === 0 && !('adventures' in old) && old.petEquipped === 'pip', '옛 버전 → 4단계 필드 기본값');
    const bad = deserialize(JSON.stringify({ ...newState(), equipped: { weapon: 'nope_D_1' }, petEquipped: 'ghost' })); assert(bad && bad.equipped.weapon === 'bow_D_1' && bad.equipped.armor === null && bad.petEquipped === null, '없는 아이템 장착 참조는 기본 활로, 없는 펫 장착 해제');
    const st = mem(); eq(loadGame(st).status, 'new', '저장 없음 → new'); eq(saveGame(s, st, 5000), true, 'saveGame 성공'); eq(s.savedAt, 5000, 'saveGame은 savedAt 갱신'); const ld = loadGame(st); eq(ld.status, 'ok', '저장 후 → ok'); eq(ld.state.cur.gold, 12345, '불러오기 값 일치');
    st.setItem(SAVE.key, '쓰레기'); const c = loadGame(st); eq(c.status, 'corrupt', '깨진 저장 → corrupt'); eq(c.state.stage.current, 1, '깨진 저장 → 새 게임'); eq(st.getItem(SAVE.corruptKey), '쓰레기', '원문을 corrupt 키에 보관'); eq(st.getItem(SAVE.key), null, '손상 키 정리');
    eq(saveGame(s, { setItem() { throw new Error('quota'); } }), false, '저장 실패는 false(예외 없음)'); }
  // 최대 HP 따라가기 (겸사 수정 b) + HP 막대용 maxHp (a)
  { const s = newState(), w = newWorld(); syncHeroHp(s, w); eq(w.hero.maxHp, heroStats(s, w).maxHp, 'syncHeroHp: maxHp 채움'); eq(w.hero.hp, w.hero.maxHp, 'syncHeroHp: 처음엔 가득');
    w.hero.hp = w.hero.maxHp / 2; const before = w.hero.maxHp; s.items.armor_D_1 = { count: 1, level: 1, opts: [] }; s.equipped.armor = 'armor_D_1'; syncHeroHp(s, w);
    assert(w.hero.maxHp > before, '장비 장착 후 maxHp 증가'); assert(Math.abs(w.hero.hp / w.hero.maxHp - 0.5) < 1e-9, '최대 HP 증가 시 현재 HP 비율 유지'); }

  // 시트 재생 (5단계): 프레임 인덱스, 루프/단발 종료, 상태 전환
  eq(frameIndex(0, 12, 6, true), 0, '프레임: t=0 → 0'); eq(frameIndex(0.09, 12, 6, true), 1, '프레임: 12fps 0.09초 → 1'); eq(frameIndex(0.5, 12, 6, true), 0, '프레임: 루프 6프레임 0.5초 → 0(순환)');
  eq(frameIndex(0.2, 20, 4, false), 3, '프레임: 단발 0.2초 → 마지막(3)'); eq(frameIndex(5, 20, 4, false), 3, '프레임: 단발은 마지막에서 멈춤'); eq(frameIndex(0.1, 20, 4, false), 2, '프레임: 단발 0.1초(중간) → 2');
  assert(!animDone(0.19, 20, 4, false), '단발 0.19초 미종료'); assert(animDone(0.2, 20, 4, false), '단발 0.2초 종료'); assert(!animDone(99, 8, 4, true), '루프는 종료 없음'); eq(animSec({ frames: 4, fps: 20 }), 0.2, 'animSec 4프레임 20fps'); eq(animSec(undefined), 0.2, 'animSec meta 없으면 대체값');
  { const M = { idle: { frames: 4, fps: 8, loop: true }, walk: { frames: 6, fps: 12, loop: true }, bow: { frames: 4, fps: 20, loop: false }, dagger: { frames: 4, fps: 20, loop: false }, hurt: { frames: 2, fps: 20, loop: false } }, get = (n) => M[n];
    const a = newAnim(); eq(a.name, 'idle', '시작은 대기'); stepAnim(a, 0.1, true, get); eq(a.name, 'walk', '이동하면 걷기'); stepAnim(a, 0.1, false, get); eq(a.name, 'idle', '멈추면 대기');
    requestAnim(a, 'bow'); eq(a.name, 'bow', '공격 요청 → 활 시트'); stepAnim(a, 0.1, false, get); eq(a.name, 'bow', '단발 도중 유지'); requestAnim(a, 'dagger'); eq(a.name, 'bow', '단발 도중 다른 공격 무시');
    stepAnim(a, 0.11, false, get); eq(a.name, 'idle', '공격 끝 → 대기 복귀'); requestAnim(a, 'dagger'); requestAnim(a, 'hurt'); eq(a.name, 'hurt', '피격은 공격을 끊음'); requestAnim(a, 'bow'); eq(a.name, 'hurt', '피격 중 공격 무시');
    stepAnim(a, 0.06, true, get); eq(a.name, 'hurt', '피격 0.06초(0.1초 미만) 유지'); stepAnim(a, 0.05, true, get); eq(a.name, 'walk', '피격 끝 → 이동 중이면 걷기'); const t0 = a.t; requestAnim(a, 'hurt'); requestAnim(a, 'hurt'); eq(a.name, 'hurt', '피격 재요청 OK');
    const b = newAnim(); requestAnim(b, 'bow'); stepAnim(b, 0.25, false, (n) => undefined); eq(b.name, 'idle', 'meta 없어도 단발 대체 길이 후 종료'); assert(t0 >= 0, 'noop'); }
  // 전투 연동: 활 공격은 시트 길이의 절반(0.1초) 뒤에 판정, 피격은 hurt 시작, 이동은 walk
  { const s = newState(), w = newWorld(); w.noAutoSkill = true; w.monsters.push({ x: w.hero.x + 100, y: w.hero.y, hp: 1e9, maxHp: 1e9, atk: 1, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0 }); updateCombat(s, w, 0.016, () => 0);
    eq(w.hero.anim.name, 'bow', '사거리 안 → 활 공격 애니'); eq(w.projectiles.length, 0, '공격 직후엔 아직 화살 없음(중간 프레임 대기)'); updateCombat(s, w, 0.12, () => 0); eq(w.projectiles.length, 1, '0.1초 지나면 화살 발사');
    const w2 = newWorld(); w2.monsters.push({ x: w2.hero.x + 300, y: w2.hero.y, hp: 1e9, maxHp: 1e9, atk: 1, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0 }); updateCombat(s, w2, 0.016, () => 0); updateCombat(s, w2, 0.016, () => 0); eq(w2.hero.anim.name, 'walk', '사거리 밖 → 걷기'); }

  // 무기별 시트 선택·폴백
  { const all = () => true, none = () => false;
    eq(rinaSheet('dagger', 'idle', all).id, 'rina_dagger_idle', '단검 대기 시트'); eq(rinaSheet('dagger', 'walk', all).id, 'rina_dagger_walk', '단검 걷기 시트'); eq(rinaSheet('dagger', 'dagger', all).id, 'rina_dagger_atk', '단검 공격 시트'); eq(rinaSheet('dagger', 'hurt', all).id, 'rina_dagger_hurt', '단검 피격 시트');
    eq(rinaSheet('bow', 'idle', all).id, 'rina_idle_anim', '활 대기 시트 그대로'); eq(rinaSheet('bow', 'bow', all).id, 'rina_atk_bow', '활 공격 시트 그대로'); eq(rinaSheet('bow', 'hurt', all).id, 'rina_hurt', '활 피격 시트 그대로');
    const f = rinaSheet('dagger', 'idle', none); eq(f.id, 'rina_idle_anim', '단검 시트 없으면 기존 시트로 폴백'); assert(f.fellBack, '폴백 표시'); assert(!rinaSheet('bow', 'idle', none).fellBack, '활은 폴백 아님');
    const s = newState(), w = newWorld(); w.hero.anim.t = 0.3; w.hero.anim.name = 'walk'; equipItem(s, w, 'dagger_D_1'); eq(w.hero.anim.t, 0, '무기 교체 → 프레임 0부터'); eq(w.hero.anim.name, 'idle', '무기 교체 → 대기부터');
    const w3 = newWorld(); w3.monsters.push({ x: w3.hero.x + 20, y: w3.hero.y, hp: 1e9, maxHp: 1e9, atk: 1, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0 });
    for (let i = 0; i < 40; i++) updateCombat(s, w3, 0.05, () => 0); eq(w3.projectiles.filter((p) => p.team === 'hero').length, 0, '단검 모드는 투사체 없음'); assert(w3.monsters[0].hp < 1e9, '단검은 근접 즉시 피해'); }
  // 시트 이펙트: 프레임 진행·종료·상한·정렬
  { const M = { fx_hit: { frames: 5, fps: 20, loop: false, frameW: 128, frameH: 128 }, fx_rage: { frames: 6, fps: 12, loop: true, frameW: 192, frameH: 192 } }, get = (id) => M[id], l = [];
    spawnSheet(l, 'fx_hit', 5, 5); stepSheets(l, 0.2, get); eq(l.length, 1, '단발 0.2초(5f 20fps=0.25초) 재생 중'); stepSheets(l, 0.06, get); eq(l.length, 0, '단발은 마지막 프레임 후 제거');
    const o = { x: 1, y: 2, hp: 5, rage: true }; spawnSheet(l, 'fx_rage', 0, 0, { follow: o }); stepSheets(l, 10, get, (b) => b.hp > 0 && b.rage); eq(l.length, 1, '루프는 계속'); eq(l[0].x, 1, '대상 위치를 따라감'); o.rage = false; stepSheets(l, 0.1, get, (b) => b.hp > 0 && b.rage); eq(l.length, 0, '대상 조건이 끝나면 루프 제거');
    for (let i = 0; i < MAX_SHEET_FX + 5; i++) spawnSheet(l, 'fx_hit', 0, 0); eq(l.length, MAX_SHEET_FX, '동시 인스턴스 상한'); eq(spawnSheet(l, 'fx_hit', 0, 0), null, '상한이면 새 이펙트 버림');
    eq(sheetRect('fx_hit', M.fx_hit, 100, 100).cy, 100, '중심형: 대상이 셀 중앙'); eq(sheetRect('fx_hit', M.fx_hit, 100, 100).w, 64 * SPR, '128셀 → 64px × SPR'); eq(sheetRect('fx_rage', M.fx_rage, 100, 100).w, 96 * SPR, '192셀 → 96px × SPR'); eq(sheetRect('fx_rage', M.fx_rage, 100, 100).cy, 100 - 96 * SPR * 0.95 + 48 * SPR, '바닥형: 발이 셀 바닥 5% 위');
    eq(sheetRect('fx_skill_gale_rain', { frameW: 192, frameH: 192 }, 100, 100).w, 96 * FX_SCALE.fx_skill_gale_rain, '범위 이펙트(FX_WORLD)는 SPR 없이 스킬 반경 크기'); eq(sheetRect('fx_explode', { frameW: 192, frameH: 192 }, 100, 100, true).w, 96 * FX_SCALE.fx_explode, 'world=true면 SPR 없음');
    { const r = sheetRect('fx_x', { px: 1, frameW: 40, frameH: 30, pivot: [10, 25] }, 100.4, 50.6), r2 = sheetRect('fx_x', { px: 2, frameW: 40, frameH: 30, pivot: [10, 25] }, 0, 0);   // pixelfx 시트 규칙
      assert(r.cx === 100 && r.cy === 51 && r.w === 40 && r.h === 30 && r.pivot[0] === 10 && r.pivot[1] === 25, 'pixelfx: 원래 크기·기준점·정수 좌표'); assert(r2.w === 80 && r2.pivot[1] === 50, 'pixelfx: px배(정수) 확대');
      eq(sheetIdOf('dew_burst'), 'fx_skill_dew_burst', '이슬 폭죽 착탄 = 전용 시트');
      const fs = typeof process !== 'undefined' && process.getBuiltinModule?.('fs');   // Node 전용: manifest의 pixelfx 시트 점검(판정 원 = 그림 반경)
      if (fs) { const man = JSON.parse(fs.readFileSync(new URL('../assets/manifest.json', import.meta.url), 'utf8')), fx = man.filter((e) => /^fx_/.test(e.id));
        assert(fx.length >= 39 && fx.every((e) => e.px === 1 && e.pivot && Number.isInteger(e.frameW) && e.frames >= 1), `fx_* ${fx.length}개 전부 pixelfx(px 1·기준점)`);
        assert(fx.filter((e) => e.world).every((e) => SKILLS[e.id.replace('fx_skill_', '')]?.radius === e.world), '범위 이펙트 굽기 반경 = 스킬 판정 반경'); } }
    eq(sheetIdOf('hit'), 'fx_hit', '이벤트 → 시트 id'); eq(sheetIdOf('item'), 'fx_pickup', 'item → fx_pickup'); eq(sheetIdOf('gale_rain'), 'fx_skill_gale_rain', '스킬 id → fx_skill_<id>');
    const w = newWorld(); eq(playFx(w, 'hit', 0, 0), 'particle', '시트 없으면 파티클 폴백'); assert(w.particles.length > 0 && w.sheets.length === 0, '폴백은 파티클만'); }
  // 파티클: 수명·알파·크기 보간, 상한
  { const l = []; eq(spawnFx(l, 'skill', 0, 0, () => 0.5), EFFECTS.skill.count, '스킬 스파크 입자 수 = count(60)'); const p = l[0];
    eq(particleAlpha(p), 1, '알파 t=0 → 1'); p.t = p.life / 2; assert(Math.abs(particleAlpha(p) - 0.5) < 1e-9, '알파 중간 0.5'); p.t = p.life; eq(particleAlpha(p), 0, '알파 수명 끝 0');
    eq(particleSize({ e: EFFECTS.skill, t: 0, life: 1 }), 8 * SPR, '크기 시작(×SPR)'); eq(particleSize({ e: EFFECTS.skill, t: 1, life: 1 }), 4 * SPR, '크기 끝/시작 = 0.5'); eq(EFFECTS.hit.size[1] / EFFECTS.hit.size[0], 2, '타격 플래시 크기 2배');
    l.length = 0; spawnFx(l, 'skill', 0, 0, () => 0.5); updateParticles(l, 0.5); eq(l.length, 60, '0.5초 후 생존(수명 0.7)'); updateParticles(l, 0.3); eq(l.length, 0, '0.8초 후 전부 소멸');
    const big = []; for (let i = 0; i < 20; i++) spawnFx(big, 'skill', 0, 0); eq(big.length, MAX_PARTICLES, '입자 수 상한 유지'); eq(spawnFx(big, 'hit', 0, 0), 0, '상한이면 더 안 만듦'); }


  // 시니어 리뷰 회귀: 시계 되돌리기(#1), 잘못된 저장(#2a·#2b·#11), 루프 유지, killRate 보존(#4), 이스케이프, 소소한 경계값
  { const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
    const T = 1e12, H8 = 8 * 3600 * 1000, s = newState(), st = mem(); s.stage.current = 50; s.killRate = 1; saveGame(s, st, T);
    let total8 = 0;                                                                // 재현 스크립트와 같은 순서 5회: 앞으로 +8h → 받기 → 원위치 → 자동 저장
    for (let i = 0; i < 5; i++) { const r = calcOffline(T + H8 - s.lastSeen, s.stage.current, s.killRate); if (r) total8++; saveGame(s, st, T + H8); saveGame(s, st, T + 1000); }
    eq(total8, 1, '시계 되돌리기를 반복해도 오프라인 보상은 처음 1번뿐'); eq(s.lastSeen, T + H8, 'lastSeen은 시계를 되돌려도 줄지 않음'); eq(calcOffline(T + 1000 - s.lastSeen, 50, 1), null, '현재 < lastSeen → 경과 0(보상 없음)');
    eq(deserialize(serialize(s)).lastSeen, T + H8, 'lastSeen 저장 왕복'); eq(trustedNow(s, T), T + H8, 'trustedNow는 lastSeen 아래로 내려가지 않음');
  }
  { const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
    const bad = newState(); bad.items['bow_X_1'] = { count: 1, level: 1, opts: [] }; bad.items['bow_D_1"><img src=x onerror=alert(1)>'] = { count: 1, level: 1, opts: [] };
    bad.items.ring_B_2 = { count: 'x', level: 9999, opts: [{ type: 'nope', val: 1 }, { type: 'crit', val: 1.5 }, { type: 'crit', val: NaN }] };
    bad.pets.ghost = { level: 1, count: 0 }; bad.pets.moss = { level: 999, count: -3 }; bad.skills.ghost = { level: 1, cards: 0 }; bad.skills.briar_volley = { level: 9999, cards: 'x' };
    bad.summon.equip.level = 9; bad.killRate = 99; bad.petEquipped = 'ghost'; bad.equipped.ring = 'bow_D_1';
    bad.stage.current = 77; const d = deserialize(JSON.stringify(bad));
    assert(d && d.stage.current === 77, '잘못된 항목이 있어도 세이브 전체는 새 게임이 되지 않음');
    assert(!d.items.bow_X_1 && Object.keys(d.items).every((k) => /^[a-z]+_(D|C|B|A|S|SS|SSS)_[1-4]$/.test(k)), '형식 이상 아이템 키(X등급·주입 문자열)는 버림');
    eq(d.items.ring_B_2.count, 0, '아이템 count 비숫자 → 0'); eq(d.items.ring_B_2.level, 60, '아이템 레벨은 등급 최대로 clamp'); eq(d.items.ring_B_2.opts.length, 1, '이상한 옵션(알 수 없는 종류·NaN)은 버림');
    assert(!d.pets.ghost && !d.skills.ghost, '모르는 펫·스킬 id는 버림'); eq(d.pets.moss.level, 20, '펫 레벨 clamp'); eq(d.pets.moss.count, 0, '펫 장수 음수 → 0'); eq(d.skills.briar_volley.level, 50, '스킬 레벨 clamp');
    eq(d.summon.equip.level, 5, '소환 레벨 9 → 5'); eq(d.killRate, 1, 'killRate 상한 1'); eq(d.petEquipped, null, '없는 펫 장착 해제'); eq(d.equipped.ring, null, '부위가 다른 장착 참조 해제');
    const e = deserialize(serialize(d)); assert(e && JSON.stringify(e) === JSON.stringify(d), '정리한 저장은 다시 저장·불러와도 같음');
    const nan = newState(); nan.cur.gold = NaN; const m2 = mem(); eq(saveGame(nan, m2, 1), false, 'NaN 재화는 저장하지 않음(직전 정상 저장 유지)'); eq(m2.getItem(SAVE.key), null, 'NaN 저장 시 아무것도 쓰지 않음');
    eq(esc('a"><img onerror=x>&\''), 'a&quot;&gt;&lt;img onerror=x&gt;&amp;&#39;', 'esc: 따옴표·꺾쇠·& 이스케이프'); }
  { const frames = [], oldRaf = globalThis.requestAnimationFrame, oldErr = console.error; let errs = 0;       // 프레임 예외가 나도 루프 유지·콘솔 1번만
    globalThis.requestAnimationFrame = (f) => { frames.push(f); }; console.error = () => { errs++; };
    try { const s = newState(), w = newWorld(); s.pets.ghost = { level: 1, count: 0 }; startLoop(null, s, w, () => {});    // ctx가 null이라 draw에서 예외
      for (let i = 0; i < 5; i++) { const f = frames.shift(); f(performance.now() + 16 * (i + 1)); }
      assert(frames.length > 0, '프레임 예외 후에도 다음 프레임이 예약됨'); eq(errs, 1, '프레임 예외는 콘솔에 1번만 기록'); }
    finally { globalThis.requestAnimationFrame = oldRaf; console.error = oldErr; } }
  { const s = newState(), w = newWorld(); s.killRate = 0.5; w.t = 5;                                          // 접속 직후 처치 몇 번으로는 저장된 killRate를 덮지 않는다
    for (let i = 0; i < 3; i++) { w.t += 1; killEnemy(s, w, { x: 0, y: 0, boss: false }); s.stage.kills = 0; }
    eq(s.killRate, 0.5, '표본 60초 미만이면 killRate 유지'); w.t += 61; killEnemy(s, w, { x: 0, y: 0, boss: false }); s.stage.kills = 0; assert(s.killRate >= 0.05 && s.killRate < 0.5, '60초 창이 찬 뒤에는 실측값으로 갱신'); }
  { const s = newState(); s.cur.gems = 1000; eq(summon(s, 'equip', -5), null, 'summon(-5) → null'); eq(summon(s, 'equip', 1.5), null, 'summon(1.5) → null'); eq(s.cur.gems, 1000, '잘못된 횟수는 젬을 바꾸지 않음');
    assert(Array.isArray(rollOptions(3, () => 1)), 'rollOptions(rng=1) 예외 없음'); eq(formatNum(Infinity), '∞', 'formatNum(Infinity)');
    const m = newState(); m.items.bow_D_1.count = 4; m.equipped.weapon = 'dagger_D_1'; merge(m, 'bow_D_1'); eq(m.equipped.weapon, 'dagger_D_1', '합성 시 다른 무기가 장착돼 있으면 결과를 자동 장착 안 함');
    const m2 = newState(); m2.items.ring_D_1 = { count: 4, level: 1, opts: [] }; merge(m2, 'ring_D_1'); eq(m2.equipped.ring, null, '합성 시 비어 있던 슬롯은 자동 장착 안 함'); }

  // 필드 배치: 스폰·Rine 활동 반경·피해 숫자 안전 영역
  // 스폰 방향(F2): 상·하·좌·우·모서리 사각형의 HUD 비겹침, 방향 가중치·분산 규칙·간격, 스테이지 1~100 전 구간
  { const inF = (x, y) => x >= FIELD.x0 && x <= FIELD.x1 && y >= FIELD.y0 && y <= FIELD.y1, ovP = (r) => r[0] < PANEL.x1 && r[1] > PANEL.x0 && r[2] < PANEL.y1 && r[3] > PANEL.y0;
    let bad = '';
    for (const d of SPAWN_DIRS) for (const [x0, x1, y0, y1] of SPAWN.dirs[d]) for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) if (!inF(x, y) || hitsHud(spriteRect(x, y, SIZE.monster), true)) bad += ` ${d}(${x},${y})`;
    assert(!bad, '스폰 사각형 네 모서리: 그림이 필드 안·HUD(보스 게이지 포함) 밖' + bad);
    assert(SPAWN.dirs.bottom.every(([x0, x1, y0, y1]) => [[x0, y0], [x1, y1], [x0, y1], [x1, y0]].every(([x, y]) => !ovP(spriteRect(x, y, SIZE.monster)))), '아래쪽 스폰은 탭 패널이 열려도 가려지지 않음');
    assert(['right', 'br', 'tr'].every((d) => SPAWN.dirs[d].every(([x0, x1, y0, y1]) => !ovP(spriteRect(x0, y0, SIZE.monster)) || !ovP(spriteRect(x1, y1, SIZE.monster)))), '오른쪽·모서리 스폰도 패널 밖 자리가 있음');
    { const [x0, x1, y0] = SPAWN.dirs.bottom[0]; assert(HUD_RECTS.skills[2] - y0 >= 0 && HUD_RECTS.skills[2] - y0 <= 4 && x0 < HUD_RECTS.skills[1] && x1 > HUD_RECTS.skills[0], '아래쪽 ①: 스킬 바 위쪽 경계 바로 위(≤4px)에서 스폰'); assert(hitsHud(spriteRect(x1, y0 + 10, SIZE.monster)), 'hitsHud: 10px 더 내려가면 스킬 바에 가려짐(경계 검증)'); }
    assert(SPAWN.blockDirs.length === 10 && SPAWN.blockDirs.every((r) => r.length === SPAWN_DIRS.length && Math.abs(r.reduce((a, b) => a + b, 0) - 100) < 1e-9 && r.every((v) => v > 0)), '방향 가중치: 블록 10줄 × 8방향, 합 100, 모두 0 초과');
    const share = (s, keys) => { const w = spawnWeights(s), t = w.reduce((a, b) => a + b, 0); return keys.reduce((a, k) => a + w[SPAWN_DIRS.indexOf(k)], 0) / t; };
    assert([5, 15, 25].every((s) => SPAWN_DIRS.every((d) => share(s, ['top']) >= share(s, [d]))) && share(5, ['top']) >= 0.3 && share(5, ['top']) > share(65, ['top']), '초반 블록(1~3)은 위가 가장 큰 비중(블록 1 30%↑), 중반보다 위 비중 큼');
    assert(share(65, ['bottom']) > share(5, ['bottom']) * 1.2 && share(65, ['left', 'right']) > share(5, ['left', 'right']), '중반부터 아래·좌우 비중 증가');
    assert(share(35, ['tl', 'tr', 'bl', 'br']) >= 0.6 && share(95, ['tl', 'tr', 'bl', 'br']) >= 0.6, '날개 몬스터 블록(4·10)은 모서리 위주(60%↑)');
    assert(share(61, ['left', 'tl', 'bl']) > share(61, ['right', 'tr', 'br']) && share(70, ['left', 'tl', 'bl']) < share(70, ['right', 'tr', 'br']), '스테이지 기울기: 블록 첫 스테이지 왼쪽, 마지막 스테이지 오른쪽 비중');
    { const a = spawnWeights(15), b = spawnWeights(15, 'top'), i = SPAWN_DIRS.indexOf('top'); assert(Math.abs(b[i] - a[i] * SPAWN.repeatMul) < 1e-9 && b.every((v, k) => k === i || v === a[k]), '분산: 직전 방향만 가중치 × repeatMul'); }
    eq(pickDir([1, 0, 0, 0, 0, 0, 0, 0], () => 0.999), 'top', 'pickDir: 가중치 1개면 그 방향'); eq(pickDir(spawnWeights(1), () => 0), 'top', 'pickDir: rng 0 → 첫 방향');
    { const r = seeded(7); let same = 0, last = null; const cnt = Object.fromEntries(SPAWN_DIRS.map((d) => [d, 0]));
      for (let i = 0; i < 2000; i++) { const d = pickDir(spawnWeights(5, last), r); if (d === last) same++; last = d; cnt[d]++; }
      const base = spawnWeights(5), t = base.reduce((a, b) => a + b, 0), noRule = base.reduce((a, v) => a + (v / t) ** 2, 0);
      assert(same / 2000 < noRule * 0.6, `분산: 같은 방향 연속 비율 ${(same / 2000).toFixed(2)} < 규칙 없을 때 ${noRule.toFixed(2)} × 0.6`); assert(SPAWN_DIRS.every((d) => cnt[d] > 0), '블록 1에서도 8방향 모두 나옴'); }
    { let hud = false, out = false; const used = new Set(), r = seeded(11);
      for (let s = 1; s <= 100; s++) for (let i = 0; i < 30; i++) { const p = spawnPoint(r, s, null, [], null); used.add(p.dir); if (!inF(p.x, p.y)) out = true; if (hitsHud(spriteRect(p.x, p.y, SIZE.monster), true)) hud = true;
        const [x0, x1, y0, y1] = SPAWN.dirs[p.dir].find(([a, b, c, d2]) => p.x >= a - 1e-9 && p.x <= b + 1e-9 && p.y >= c - 1e-9 && p.y <= d2 + 1e-9) || []; if (x0 === undefined) out = true; }
      assert(!out, '스테이지 1~100: 스폰 점은 항상 필드 안 + 고른 방향의 사각형 안'); assert(!hud, '스테이지 1~100: 스폰한 몬스터 그림이 HUD와 겹치지 않음'); eq(used.size, 8, '스테이지 1~100: 8방향 모두 사용'); }
    { const c = { x: 480, y: 337 }; for (const d of ['tl', 'tr', 'bl', 'br']) { const p = pointIn(d, () => 0.5), u = unit(c.x - p.x, c.y - p.y); assert(Math.abs(u.x) > 0.3 && Math.abs(u.y) > 0.15, `모서리 ${d}: Rine 쪽으로 대각선 접근(${u.x.toFixed(2)},${u.y.toFixed(2)})`); } }
    { const p = pointIn('bottom', () => 0.5), q = pointIn('top', () => 0.5); assert(p.y > HERO_ZONE.y1 && q.y < HERO_ZONE.y0, '아래쪽 스폰은 활동 반경 아래(위로 올라옴), 위쪽은 위'); }
    { const r = seeded(3); let gapOk = 0, heroOk = 0; for (let i = 0; i < 200; i++) { const others = [pointIn('top', r), pointIn('top', r)], hero = { x: 480, y: 300 }, p = spawnPoint(r, 1, null, others, hero);
        if (others.every((o) => Math.hypot(o.x - p.x, o.y - p.y) >= SPAWN.minGap - 1e-9)) gapOk++; if (Math.hypot(hero.x - p.x, hero.y - p.y) >= SPAWN.heroGap) heroOk++; }
      assert(gapOk >= 190, `간격: 다른 몬스터와 minGap 이상 ${gapOk}/200`); assert(heroOk >= 195, `간격: Rine와 heroGap 이상 ${heroOk}/200`); }
    { const s = newState(), w = newWorld(); s.stage.current = 25; for (let i = 0; i < 3; i++) { w.spawnTimer = 0; updateStage(s, w, 0.01, seeded(5 + i)); }
      assert(w.monsters.length === 3 && w.monsters.every((m) => SPAWN_DIRS.includes(m.dir) && Math.abs(m.spd - BLOCK_COMP[2].spd * SPAWN.spd[m.dir]) < 1e-9), '스폰한 몬스터: dir 기록 + 이동 속도 = 블록 배율 × 방향 배율'); eq(w.spawnDir, w.monsters[2].dir, 'world.spawnDir = 직전 스폰 방향');
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert(Math.hypot(w.monsters[i].x - w.monsters[j].x, w.monsters[i].y - w.monsters[j].y) >= SPAWN.minGap - 1e-9 || w.monsters[i].dir !== w.monsters[j].dir, '연속 스폰끼리 겹치지 않음'); }
    assert(Object.values(SPAWN.spd).every((v) => v >= 0.8 && v <= 1.2), '방향별 속도 보정은 ±20% 안');
    { const sp = spawnPoint(() => 0); assert(sp.dir === 'top' && sp.y === SPAWN.y0, 'rng=0 → 위쪽 가장자리'); }
    assert(hitsHud(spriteRect(40, 100, 48)) && hitsHud(spriteRect(480, 40, 48)) && hitsHud(spriteRect(480, 520, 48)) && hitsHud(spriteRect(924, 300, 48)) && hitsHud(spriteRect(100, 520, 48)), 'hitsHud: 아이콘 열·상단 바·스킬 바·탭 메뉴·보스 조작 안은 겹침');
    assert(!hitsHud(spriteRect(SPAWN.bossX, SPAWN.bossY, SIZE.boss), true), '보스 등장 위치는 보스 게이지·HUD와 겹치지 않음'); assert(hitsHud(spriteRect(SPAWN.bossX, HUD_RECTS.boss[3] + SIZE.boss - 8, SIZE.boss), true), 'hitsHud: 보스 게이지 겹침 감지');
    const w = newWorld(); assert(w.hero.x >= HERO_ZONE.x0 && w.hero.x <= HERO_ZONE.x1 && w.hero.y >= HERO_ZONE.y0 && w.hero.y <= HERO_ZONE.y1, 'Rine 시작 위치는 활동 반경 안'); assert(w.hero.y > H / 2 && w.hero.y < H * 0.7, 'Rine는 화면 중앙~하단 1/3');
    assert(TEXT_SAFE.y0 > HUD_RECTS.boss[3] && TEXT_SAFE.x0 > HUD_RECTS.icons[1] && TEXT_SAFE.x1 < HUD_RECTS.buffs[0] && TEXT_SAFE.y1 < HUD_RECTS.skills[2], '피해 숫자 안전 영역은 상단 바·보스 게이지·아이콘 열·버프·스킬 바 밖'); }
  { const s = newState(), w = newWorld(); s.stage.current = 10; s.stage.inBoss = true; updateStage(s, w, 0.1); const b = w.boss, y0 = b.y;                // 보스: 상단에서 등장해 Rine 쪽으로 진입
    assert(b && b.y === SPAWN.bossY && Math.hypot(b.x - w.hero.x, b.y - w.hero.y) > 100, '보스는 Rine와 겹치지 않고 상단 중앙에서 등장');
    for (let i = 0; i < 100; i++) updateCombat(s, w, 0.05, () => 0.99);
    assert(w.boss && w.boss.y > y0, '보스가 Rine 쪽(아래)으로 진입'); assert(w.hero.x >= HERO_ZONE.x0 && w.hero.x <= HERO_ZONE.x1 && w.hero.y >= HERO_ZONE.y0 && w.hero.y <= HERO_ZONE.y1, '전투 중 Rine는 활동 반경 밖으로 안 나감'); }

  // Rine 이동(move.js 순수 함수 + combat.js moveHero): 위협 벡터·후퇴·벽 우회·접근/정지·스텝 궤도·영역 클램프
  { const Z = HERO_ZONE, cx = (Z.x0 + Z.x1) / 2, cy = (Z.y0 + Z.y1) / 2, P = (x, y) => ({ x, y }), near = (a, b) => Math.abs(a - b) < 1e-9;
    { const o = clampTo({ x: -50, y: 9999 }); eq(o.x, Z.x0, '클램프: 왼쪽'); eq(o.y, Z.y1, '클램프: 아래'); const m = clampTo({ x: cx, y: cy }); assert(m.x === cx && m.y === cy, '클램프: 안쪽은 그대로'); }
    // 활동 반경은 HUD(아이콘 열·스킬·탭·상단)와 겹치지 않는다(몸통 폭 BODY_W, 높이 56, 발 +6px) — 네 모서리와 중앙
    for (const [x, y] of [[Z.x0, Z.y0], [Z.x1, Z.y0], [Z.x0, Z.y1], [Z.x1, Z.y1], [cx, cy]]) assert(!hitsHud([x - BODY_W / 2, x + BODY_W / 2, y - 56, y + 6]), `활동 반경 HUD 안전 (${Math.round(x)},${Math.round(y)})`);
    assert(Z.x0 < W * 0.2 && Z.x1 > W * 0.8 && Z.x1 - Z.x0 >= W * 0.7 && Z.y1 - Z.y0 >= 200, '활동 반경: 가로 70% 이상(웹 가로 화면), 세로 200px 이상');
    // 위협 벡터·후퇴 방향
    { const d = threatDir(P(200, 500), [P(150, 500)]); assert(near(d.x, 1) && near(d.y, 0), '위협: 왼쪽 적 → 오른쪽으로 후퇴'); }
    { const d = threatDir(P(200, 500), [P(200, 450), P(200, 450)]); assert(near(d.x, 0) && near(d.y, 1), '위협: 위쪽 적 → 아래로'); }
    { const d = threatDir(P(200, 500), [P(150, 500), P(250, 500)]); eq(d.x + d.y, 0, '위협: 좌우 대칭이면 상쇄(0)'); }
    { const d = threatDir(P(200, 500), [P(200 - KITE_DIST - 1, 500)]); eq(d.x + d.y, 0, '위협: 위험 거리 밖이면 0'); }
    { const d = threatDir(P(200, 500), [P(150, 500), P(200, 430)]); assert(d.x > 0.3 && d.y > 0, '위협: 가까운 적(왼쪽)이 더 세게 밀고 먼 적(위)도 반영'); const near2 = threatDir(P(200, 500), [P(190, 500), P(200, 420)]); assert(near2.x > near2.y, '위협: 더 가까운 적 쪽 성분이 큼'); }
    { const bossAt = KITE_DIST + 10; assert(KITE_DIST_BOSS > bossAt && inDanger(P(200, 500), [{ x: 200, y: 500 - bossAt, boss: true }]), '보스는 더 먼 KITE_DIST_BOSS에서 후퇴'); assert(!inDanger(P(200, 500), [{ x: 200, y: 500 - bossAt }]), '일반 몬스터는 KITE_DIST 밖이면 후퇴 안 함'); }
    { const e = [P(200, 500 - KITE_DIST - KITE_HYST / 2)]; assert(!inDanger(P(200, 500), e, false) && inDanger(P(200, 500), e, true), '히스테리시스: 후퇴 중이면 KITE_HYST만큼 더 이어감'); }
    // 벽 우회: 벽 쪽 성분 제거, 벽을 따라 미끄러짐, 모서리 탈출, 반대 방향 유지
    { const d = wallSlide(P(Z.x1, cy), unit(1, 0.1)); eq(d.x, 0, '벽: 오른쪽 벽에서 오른쪽 성분 제거'); assert(Math.abs(d.y) === 1, '벽: 벽을 따라(세로) 미끄러짐'); }
    { const d = wallSlide(P(cx, Z.y1), unit(0, 1)); eq(d.y, 0, '벽: 아래 벽에 정면이면 옆으로'); assert(Math.abs(d.x) === 1, '벽: 정면 충돌 시 가로로 우회'); }
    { const d = wallSlide(P(Z.x1, Z.y1), unit(1, 1)); assert(Math.abs(d.x) + Math.abs(d.y) === 1 && (d.x <= 0 && d.y <= 0), '모서리: 막힌 방향으로 안 가고 벽을 따라 되돌아 나옴'); }
    { const d = wallSlide(P(cx, cy), unit(1, 1)); assert(near(d.x, Math.SQRT1_2) && near(d.y, Math.SQRT1_2), '벽: 한가운데면 방향 그대로'); }
    { const d = wallSlide(P(Z.x1, Z.y0 + 10), unit(1, -0.5), Z, WALL_MARGIN, null); assert(d.y > 0, '벽: 위쪽 모서리 10px 앞이면 아래(긴 쪽)로 우회'); const h2 = wallSlide(P(Z.x1, cy), unit(1, 0.2), Z, WALL_MARGIN, { x: 0, y: -1 }); eq(h2.y, -1, '벽: 직전 방향(hold)을 유지(떨림 방지)'); }
    // 후퇴를 계속 시뮬레이션해도 활동 반경을 벗어나지 않고, 벽에서 같은 자리에 갇히지 않는다(적 1마리가 80% 속도로 추격)
    { let ok = true, stuckMax = 0; for (let k = 0; k < 40 && ok; k++) { const p = P(Z.x0 + (k * 37) % (Z.x1 - Z.x0), Z.y0 + (k * 53) % (Z.y1 - Z.y0)), e = { x: p.x + 40 * Math.cos(k), y: p.y + 40 * Math.sin(k) }; let hold = null, still = 0;
        for (let i = 0; i < 400; i++) { const dir = fleeDir(p, [e], Z, 0, hold); hold = dir; const x0 = p.x, y0 = p.y; if (dir.x || dir.y) { p.x += dir.x * 4; p.y += dir.y * 4; } clampTo(p, Z);
          const d = Math.hypot(e.x - p.x, e.y - p.y); e.x += (p.x - e.x) / d * 3; e.y += (p.y - e.y) / d * 3; if (p.x < Z.x0 || p.x > Z.x1 || p.y < Z.y0 || p.y > Z.y1) ok = false; still = Math.hypot(p.x - x0, p.y - y0) < 0.01 && d < KITE_DIST ? still + 1 : 0; stuckMax = Math.max(stuckMax, still); } }
      assert(ok, '후퇴 시뮬레이션: 활동 반경 안 유지'); assert(stuckMax <= 5, `후퇴 시뮬레이션: 위험 거리 안에서 가만히 갇힌 연속 틱 ${stuckMax} (≤5)`); }
    // 접근·정지 판정, 스텝 궤도
    eq(approachStep(30, 36, 120, 0.05), 0, '접근: 사거리 안이면 정지'); eq(approachStep(36, 36, 120, 0.05), 0, '접근: 사거리 경계에서 정지'); eq(approachStep(200, 36, 120, 0.05), 6, '접근: 사거리 밖이면 속도×dt'); assert(approachStep(37, 36, 120, 0.05) <= 1.5 + 1e-9, '접근: 사거리를 넘겨 파고들지 않음');
    assert(DASH_SPEED > 80, '돌진 속도 > 걷기 속도');
    { const t = P(200, 400); let p = P(225, 400); for (let i = 0; i < 20; i++) p = orbit(p, t, 1, 50, 0.05); assert(Math.abs(Math.hypot(p.x - t.x, p.y - t.y) - 25) < 1e-6, '스텝: 타깃과의 거리 유지(원 궤도)'); assert(Math.hypot(p.x - 225, p.y - 400) > 5, '스텝: 실제로 이동'); const q = orbit(P(225, 400), t, -1, 50, 0.05), r = orbit(P(225, 400), t, 1, 50, 0.05); assert(q.y < 400 && r.y > 400, '스텝: side 부호에 따라 좌우(위/아래) 반대'); }
    { const L = [{ id: 'rina_body_walk', file: 'a.png', frameW: 128, frameH: 128, frames: 6, fps: 12, loop: true }, { id: 'rina_body_atk_bow', file: 'b.png', frameW: 128, frameH: 128, frames: 5, fps: 20, loop: false }, { id: 'mon_x_atk', file: 'c.png', frameW: 72, frameH: 72, frames: 4, fps: 16 }, { id: 'fx_hit', file: 'd.png', frameW: 128, frameH: 128, frames: 4 }];
      const MM = { map: { rina_body_walk: { new: { file: 'p/w.png', frameW: 32, frameH: 32, frames: 4 } }, rina_body_atk_bow: { new: { file: 'p/b.png', frameW: 32, frameH: 32, frames: 4 } }, mon_x_atk: { new: { file: 'p/c.png', frameW: 32, frameH: 32, frames: 4 } }, fx_hit: { new: null } }, _new_ids: { rina_portrait: { file: 'p/r.png', frameW: 24, frameH: 24, frames: 1 } } };
      const o = applyPixelMap(L, MM), by = Object.fromEntries(o.map((e) => [e.id, e]));
      assert(by.rina_body_walk.file === 'p/w.png' && by.rina_body_walk.frames === 4 && by.rina_body_walk.fps === 8 && by.rina_body_walk.loop === true, '도트 대응: 파일·프레임 교체, 걷기 fps 권장값 8, loop 유지');
      eq(by.rina_body_atk_bow.frames / by.rina_body_atk_bow.fps, 0.25, '도트 대응: 활 공격 시트 길이 0.25초 유지(5→4프레임)'); eq(by.mon_x_atk.fps, 16, '몬스터 공격 fps 유지');
      eq(by.fx_hit.file, 'd.png', 'new=null이면 그대로'); assert(by.rina_portrait && by.rina_portrait.frameW === 24, '새 id(rina_portrait) 추가'); eq(L[0].file, 'a.png', '원본 목록은 바꾸지 않음'); }
    { const cells = [{ name: 'tree_big', kind: 'big', x: 0, y: 0, w: 48, h: 51 }], o = applyPixelMap([{ id: 'props_ch1', file: 'o.png', cells: [{ name: 'tree_big', kind: 'big', x: 0, y: 0, w: 51, h: 52 }] }], { map: { props_ch1: { new: { file: 'p/props.png', cells, scale: 1 } } } })[0];
      assert(o.file === 'p/props.png' && o.cells === cells, '도트 대응: 소품 시트는 새 cells 목록도 복사'); eq(MAP.propScale, 1, '소품 배율 = PIXEL(1 시트 px = 1 논리 px)'); assert(SKILL_FX.wispSize % 24 === 0, '정령 표시 = 24px 셀 정수배');
      const m0 = tileMosaic(7, 0, 8), m1 = tileMosaic(7, 1, 8); eq(m0.length, TILE_MOSAIC * TILE_MOSAIC, '타일 모자이크 칸 수');
      assert(m0.every((f) => f >= 0 && f <= 3) && m1.every((f) => f >= 4 && f <= 7), '타일 모자이크: 입구 0~3, 깊은 곳 4~7'); assert(new Set(m0).size > 1 && m0.includes(0), '타일 모자이크: 변형 섞임 + 기본 프레임 포함');
      eq(JSON.stringify(tileMosaic(7, 0, 8)), JSON.stringify(m0), '타일 모자이크 시드 재현'); assert(JSON.stringify(tileMosaic(8, 0, 8)) !== JSON.stringify(m0), '타일 모자이크: 시드가 다르면 다름'); assert(tileMosaic(7, 1, 1).every((f) => f === 0), '옛 1프레임 타일은 0만'); }
    eq(footOf({ x: 10, y: 100 }).y, 100 + SIZE.hero * (1 - SHEET.footY / SHEET.cell), '발 위치 = 중심 + 시트 발 여백'); assert(animBusy({ name: 'bow' }) && animBusy({ name: 'dagger' }) && animBusy({ name: 'hurt' }) && !animBusy({ name: 'walk' }) && !animBusy({ name: 'idle' }), '공격·피격 시트 재생 중에만 busy');
    // 통합: 활 — 몬스터가 위험 거리 안이면 물러나며 쏨, 멀면 제자리에서 쏨, 사거리 밖이면 접근
    const mon = (x, y, hp = 1e9) => ({ x, y, hp, maxHp: hp, atk: 0, eva: 1, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false });
    { const s = newState(), w = newWorld(); s.weapon = 'bow'; w.hero.x = cx; w.hero.y = cy; w.monsters.push(mon(cx, cy - 50)); const d0 = 50; let walked = false, shot = false, maxJump = 0;
      for (let i = 0; i < 20; i++) { const px = w.hero.x, py = w.hero.y; w.monsters[0].x = cx; w.monsters[0].y = cy - 50; updateCombat(s, w, 0.05, () => 0.99); maxJump = Math.max(maxJump, Math.hypot(w.hero.x - px, w.hero.y - py)); if (w.hero.anim.name === 'walk') walked = true; if (w.hero.anim.name === 'bow') shot = true; }
      assert(Math.hypot(w.hero.x - cx, w.hero.y - cy) > 15, '활: 가까운 몬스터에서 물러남'); assert(w.hero.y > cy, '활: 몬스터 반대(아래)로 물러남'); assert(maxJump <= HERO.speed * KITE_SPEED * 0.05 + 1e-9 && maxJump > HERO.speed * 0.05, '활: 후퇴 속도 = HERO.speed × KITE_SPEED(걷기보다 빠름)'); assert(walked && shot, '활: 후퇴 중 걷기 시트 + 사거리 안이라 공격 시트도 재생'); }
    { const s = newState(), w = newWorld(); s.weapon = 'bow'; w.hero.x = cx; w.hero.y = cy; w.monsters.push(mon(cx, cy - KITE_DIST - 35)); for (let i = 0; i < 10; i++) updateCombat(s, w, 0.05, () => 0.99);
      eq(w.hero.x, cx, '활: 위험 거리 밖·사거리 안이면 제자리(x)'); eq(w.hero.y, cy, '활: 위험 거리 밖·사거리 안이면 제자리(y)'); assert(w.hero.anim.name === 'bow' || w.hero.anim.name === 'idle', '활: 정지 중 시트는 대기/공격(걷기 아님)'); }
    { const s = newState(), w = newWorld(); s.weapon = 'bow'; w.hero.x = cx; w.hero.y = cy; w.monsters.push(mon(cx, cy - 300)); const y0 = w.hero.y; for (let i = 0; i < 30; i++) updateCombat(s, w, 0.05, () => 0.99); assert(w.hero.y < y0, '활: 사거리 밖이면 접근'); }
    { const s = newState(), w = newWorld(); s.weapon = 'bow'; w.hero.x = Z.x1; w.hero.y = Z.y1; w.monsters.push(mon(Z.x1 - 40, Z.y1 - 30)); let still = 0, maxStill = 0;   // 모서리에 몰려도 벽을 따라 빠져나감
      for (let i = 0; i < 60; i++) { const px = w.hero.x, py = w.hero.y; updateCombat(s, w, 0.05, () => 0.99); const m = w.monsters[0]; m.x += (w.hero.x - m.x) / 20; m.y += (w.hero.y - m.y) / 20; still = Math.hypot(w.hero.x - px, w.hero.y - py) < 0.01 && w.hero.anim.name !== 'bow' && w.hero.anim.name !== 'hurt' ? still + 1 : 0; maxStill = Math.max(maxStill, still); }
      assert(maxStill <= 4, `활: 모서리에서 갇혀 서 있는 연속 틱 ${maxStill} (≤4)`); assert(w.hero.x >= Z.x0 && w.hero.x <= Z.x1 && w.hero.y >= Z.y0 && w.hero.y <= Z.y1, '활: 모서리 탈출 중에도 반경 안'); }
    // 통합: 단검 — 사거리 밖이면 DASH_SPEED로 달려가 사거리에서 멈추고 베기, 베는 사이 짧은 스텝(타깃과 거리 유지)
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.x = cx; w.hero.y = Z.y1; w.monsters.push(mon(cx, Z.y1 - 150)); let maxStep = 0, walkSheetWhileMoving = true;
      for (let i = 0; i < 60; i++) { const px = w.hero.x, py = w.hero.y; updateCombat(s, w, 0.05, () => 0.99); const mv = Math.hypot(w.hero.x - px, w.hero.y - py); maxStep = Math.max(maxStep, mv); if (mv > 0.01 && w.hero.anim.name === 'bow') walkSheetWhileMoving = false; if (animBusy(w.hero.anim) && mv > 0.01 && w.hero.anim.name !== 'walk') walkSheetWhileMoving = false; }
      assert(maxStep > 80 * 0.05 + 0.5 && maxStep <= DASH_SPEED * 0.05 + 1e-9, '단검: 접근은 걷기보다 빠르고 DASH_SPEED 이하'); const m = w.monsters[0], dd = Math.hypot(w.hero.x - m.x, w.hero.y - m.y); assert(dd <= WEAPONS.dagger.range + 0.5, '단검: 사거리에 닿아 멈춤'); assert(dd > 8, '단검: 타깃 위에 겹쳐 서지 않음'); assert(walkSheetWhileMoving, '단검: 공격 시트 재생 중에는 이동하지 않음'); }
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.x = cx; w.hero.y = cy; const m = mon(cx + 25, cy); w.monsters.push(m); let moved = 0, minD = 1e9, maxD = 0;
      for (let i = 0; i < 60; i++) { const px = w.hero.x, py = w.hero.y; updateCombat(s, w, 0.05, () => 0.99); moved += Math.hypot(w.hero.x - px, w.hero.y - py); const d = Math.hypot(w.hero.x - m.x, w.hero.y - m.y); minD = Math.min(minD, d); maxD = Math.max(maxD, d); }
      assert(moved > 8, '단검: 공격 사이에 스텝으로 움직임'); assert(maxD <= WEAPONS.dagger.range + 0.5 && minD > 15, '단검: 스텝 중에도 타깃 주변 사거리 안'); }
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.x = cx; w.hero.y = cy; w.boss = { ...mon(cx, cy - 20, 1e9), boss: true, size: 90, patTimer: 99, pat: 0 }; w.telegraphs.push({ x: cx, y: cy, r: 60, t: 0.8, dmg: 0 }); const t0 = w.telegraphs[0];   // 보스 내려찍기 예고 → 원 밖으로 회피
      for (let i = 0; i < 12; i++) { w.telegraphs[0] = t0; t0.t = 0.8; updateCombat(s, w, 0.05, () => 0.99); } assert(Math.hypot(w.hero.x - t0.x, w.hero.y - t0.y) > 40, '단검: 보스 내려찍기 예고 원에서 벗어나는 방향으로 이동'); }
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; s.stage.inBoss = true; s.stage.current = 5; w.hero.x = cx; w.hero.y = Z.y0; updateStage(s, w, 0.1); for (let i = 0; i < 20; i++) updateStage(s, w, 0.1); let reached = false; for (let i = 0; i < 400 && !reached; i++) { updateStage(s, w, 0.05); updateCombat(s, w, 0.05, () => 0.99); if (w.boss && Math.hypot(w.hero.x - w.boss.x, w.hero.y - w.boss.y) <= WEAPONS.dagger.range + 0.5) reached = true; }
      assert(reached, '단검: 보스에게 닿을 수 있다(활동 반경 위쪽 한계에서도)'); }
    { const s = newState(), w = newWorld(); s.weapon = 'bow'; w.hero.x = cx; w.hero.y = cy; for (let i = 0; i < 60; i++) updateCombat(s, w, 0.05, () => 0.99); assert(!w.hero.moving && w.hero.anim.name === 'idle', '적이 없고 중앙이면 대기 시트'); w.hero.x = Z.x0; w.hero.y = Z.y1; for (let i = 0; i < 200; i++) updateCombat(s, w, 0.05, () => 0.99); assert(Math.hypot(w.hero.x - cx, w.hero.y - cy) < 14, '적이 없으면 활동 반경 중앙으로 돌아옴'); }
    // 이동 방향에 따라 좌우 반전(시트는 오른쪽 기준, face = -1이면 반전)
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.x = Z.x1; w.hero.y = cy; w.monsters.push(mon(Z.x0 + 20, cy)); updateCombat(s, w, 0.05, () => 0.99); eq(w.hero.face, -1, '왼쪽 타깃으로 달리면 왼쪽 반전'); }
    // F2 단검 2차원 이동: 원호 스텝(arcStep)·위/아래/대각선 돌진·후퇴, 활 아래쪽 적 카이팅·아래 벽 우회
    { const t = P(cx + 30, Z.y1), q = arcStep(P(cx, Z.y1), t, -1, 70, 0.25); eq(q.side, 1, 'arcStep: 아래 벽 밖으로 나가는 쪽이면 반대로 돈다'); assert(q.y < Z.y1 && Math.abs(Math.hypot(q.x - t.x, q.y - t.y) - 30) < 1e-6, 'arcStep: 반대쪽(위)으로 돌고 타깃 거리 유지');
      const r = arcStep(P(cx + 36, cy), P(cx, cy), 1, 70, 0.25); assert(Math.abs(r.y - cy) > Math.abs(r.x - cx - 36), 'arcStep: 타깃이 옆에 있으면 스텝은 위/아래 성분이 큼(접선)'); eq(r.side, 1, 'arcStep: 안쪽이면 방향 유지'); }
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.x = cx; w.hero.y = Z.y0; w.hero.face = -1; w.monsters.push(mon(cx, Z.y1)); const y0 = w.hero.y;
      for (let i = 0; i < 20; i++) updateCombat(s, w, 0.05, () => 0.99); assert(w.hero.y - y0 > 40 && Math.abs(w.hero.x - cx) < 1, '단검: 아래쪽 적에게 아래로 돌진'); eq(w.hero.face, -1, '위/아래로만 움직이면 직전 좌우 반전 유지'); }
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.x = cx; w.hero.y = cy; w.monsters.push(mon(cx + 150, cy - 100)); for (let i = 0; i < 10; i++) updateCombat(s, w, 0.05, () => 0.99);
      const dx = w.hero.x - cx, dy = w.hero.y - cy; assert(dx > 10 && dy < -6 && Math.abs(dy / dx - (-100 / 150)) < 0.05, '단검: 대각선(오른쪽 위) 적에게 그 방향 그대로 돌진'); }
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.x = cx; w.hero.y = cy; const m = mon(cx, cy - 30); w.monsters.push(m); let ax = 0, ay = 0;   // 타깃이 바로 위: 예전엔 베기마다 좌우 반전 → 가로로만 흔들림
      for (let i = 0; i < 160; i++) { const px = w.hero.x, py = w.hero.y; updateCombat(s, w, 0.05, () => 0.99); ax += Math.abs(w.hero.x - px); ay += Math.abs(w.hero.y - py); }
      assert(ax + ay > 30 && ay / (ax || 1) >= 0.4, `단검: 위쪽 타깃 주위 스텝도 위/아래로 돈다(y/x ${(ay / (ax || 1)).toFixed(2)} ≥ 0.4)`); assert(Math.hypot(w.hero.x - m.x, w.hero.y - m.y) <= WEAPONS.dagger.range + 0.5, '단검: 원호 스텝 뒤에도 사거리 안'); }
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.x = cx; w.hero.y = cy; w.monsters.push(mon(cx, cy + 30)); updateCombat(s, w, 0.05, () => 0.99); w.hero.hp = w.hero.maxHp * 0.2; w.hero.retreatCd = 0; const y0 = w.hero.y;
      for (let i = 0; i < 8; i++) { w.monsters[0].y = w.hero.y + 30; w.monsters[0].x = cx; updateCombat(s, w, 0.05, () => 0.99); } assert(w.hero.y < y0 - 5, '단검: 저체력 후퇴는 아래쪽 위협의 반대(위)로'); }
    { const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.x = cx; w.hero.y = cy; w.boss = { ...mon(cx, cy + 20, 1e9), boss: true, size: 90, patTimer: 99, pat: 0 }; const t0 = { x: cx - 10, y: cy - 30, r: 60, t: 0.8, dmg: 0 }; w.telegraphs.push(t0); const y0 = w.hero.y;
      for (let i = 0; i < 6; i++) { w.telegraphs[0] = t0; t0.t = 0.8; updateCombat(s, w, 0.05, () => 0.99); } assert(w.hero.y > y0 + 10, '단검: 예고 원이 위에 있으면 아래로 회피'); }
    { const s = newState(), w = newWorld(); s.weapon = 'bow'; w.hero.x = cx; w.hero.y = cy; w.monsters.push(mon(cx, cy + 50)); for (let i = 0; i < 20; i++) { w.monsters[0].x = cx; w.monsters[0].y = cy + 50; updateCombat(s, w, 0.05, () => 0.99); }
      assert(w.hero.y < cy - 10, '활: 아래에서 올라오는 몬스터는 위로 물러나며 쏨'); }
    { const s = newState(), w = newWorld(); s.weapon = 'bow'; w.hero.x = cx; w.hero.y = Z.y1; w.monsters.push(mon(cx + 10, Z.y1 + 40)); let still = 0, maxStill = 0;   // 아래 벽(스킬 바 위)에 붙었는데 적이 아래에서 올라옴 → 벽을 따라 옆·위로 빠져나감
      for (let i = 0; i < 80; i++) { const px = w.hero.x, py = w.hero.y; updateCombat(s, w, 0.05, () => 0.99); const m = w.monsters[0]; m.x += (w.hero.x - m.x) / 20; m.y += (w.hero.y - m.y) / 20; still = Math.hypot(w.hero.x - px, w.hero.y - py) < 0.01 && w.hero.anim.name !== 'bow' && w.hero.anim.name !== 'hurt' ? still + 1 : 0; maxStill = Math.max(maxStill, still); }
      assert(maxStill <= 4, `활: 아래 벽에서 갇혀 서 있는 연속 틱 ${maxStill} (≤4)`); assert(w.hero.y >= Z.y0 && w.hero.y <= Z.y1 && w.hero.x >= Z.x0 && w.hero.x <= Z.x1, '활: 아래 벽 탈출 중에도 반경 안'); }
    { let bad = ''; for (const [x, y, ex, ey] of [[Z.x0, Z.y1, Z.x0 + 20, Z.y1 + 30], [Z.x1, Z.y1, Z.x1 - 20, Z.y1 + 30], [Z.x0, Z.y0, Z.x0 + 30, Z.y0 - 30], [cx, Z.y1, cx, Z.y1 + 30]]) { const p = P(x, y); let moved = 0; for (let i = 0; i < 30; i++) { const d = fleeDir(p, [P(ex, ey)], Z); const x0 = p.x, y0 = p.y; p.x += d.x * 4; p.y += d.y * 4; clampTo(p, Z); moved += Math.hypot(p.x - x0, p.y - y0); } if (moved < 30 || Math.hypot(p.x - ex, p.y - ey) < KITE_DIST - 1) bad += ` (${x},${y})`; }
      assert(!bad, '벽 우회: 아래쪽·모서리 위협에서도 갇히지 않고 위험 거리 밖으로 빠져나감' + bad); }
    { const s = newState(), w = newWorld(), r = seeded(21); equip(s, 'dagger_D_1'); s.hero.level = 40; s.stage.current = 5; s.stage.best = 6; let ax = 0, ay = 0;   // 120초 반복 사냥 궤적(수동 시뮬레이션). 스테이지 5 = 위 위주 블록(F2 전 y/x 0.06 = 사용자 피드백 상황)
      for (let t = 0; t < 120; t += 0.05) { const px = w.hero.x, py = w.hero.y; updateStage(s, w, 0.05, r); updateCombat(s, w, 0.05, r); if (!w.hero.dead) { ax += Math.abs(w.hero.x - px); ay += Math.abs(w.hero.y - py); } }
      assert(s.weapon === 'dagger' && ay / ax >= 0.4, `단검 120초 궤적: y/x 이동량 ${(ay / ax).toFixed(2)} ≥ 0.4 (x ${Math.round(ax)}, y ${Math.round(ay)})`); }
    // 부활·스테이지 클리어 fx_heal: manifest가 없는 환경(Node)에선 파티클 없이 조용히 생략(예외 없음), 시트 위치는 바닥형 + 아래로 내림
    { const s = newState(), w = newWorld(); s.stage.inBoss = true; onHeroDeath(s, w); const pb = w.particles.length; reviveHero(s, w); eq(w.particles.length, pb, 'fx_heal: 시트가 없으면 파티클을 내지 않고 생략');
      const s2 = newState(), w2 = newWorld(); s2.stage.inBoss = true; updateStage(s2, w2, 0.1); const pb2 = w2.particles.length; killEnemy(s2, w2, { x: 0, y: 0, boss: true, size: 90 }); const added = w2.particles.length - pb2; assert(added > 0 && w2.sheets.length === 0, 'fx_heal: 클리어 때도 시트 없이는 heal 파티클 없음(전리품·폭발 파티클만)'); }
    { const r = sheetRect('fx_heal', { frameW: 128, frameH: 128 }, 100, 100); eq(r.cy, 100 - 64 * SPR * 0.95 + 32 * SPR + 3 * SPR, 'fx_heal: 바닥형 + 3px×SPR 아래'); eq(sheetRect('fx_levelup', { frameW: 128, frameH: 128 }, 100, 100).cy, 100 - 64 * SPR * 0.95 + 32 * SPR, '다른 바닥형은 그대로'); }
    assert(HUD_RECTS.icons[1] < Z.x0 - BODY_W / 2 + 1, 'HUD 아이콘 열 오른쪽 끝 < 활동 반경 왼쪽 끝 - 몸통 반폭'); assert(HUD_RECTS.tabs[0] > Z.x1 + BODY_W / 2, 'HUD 탭 메뉴 왼쪽 끝 > 활동 반경 오른쪽 끝 + 몸통 반폭'); }

  // 보스 도전 게이트(매 스테이지 20처치 → 보스, canChallengeBoss·killOutcome·challengeBoss·사망 후 재도전·저장·오프라인)
  { const N = KILLS_PER_STAGE; eq(N, 20, 'KILLS_PER_STAGE 20');
    const mk = (auto, cur = 9, kills = 0) => { const s = newState(), w = newWorld(); s.autoBoss = auto; s.stage.current = cur; s.stage.kills = kills; return { s, w }; };
    eq(newState().autoBoss, true, 'autoBoss 기본 ON');
    eq(canChallengeBoss(mk(false, 9, N - 1).s), false, '게이트: 19마리는 도전 불가'); eq(canChallengeBoss(mk(false, 9, N).s), true, '게이트: 20마리 → 가능'); eq(canChallengeBoss(mk(false, 4, N).s), true, '게이트: 보스 스테이지 아니어도(매 스테이지) 가능');
    { const x = mk(false, 4, N); x.s.stage.inBoss = true; eq(canChallengeBoss(x.s), false, '게이트: 보스전 중 불가'); }
    eq(killOutcome(mk(true, 4, N).s), 'boss', '20처치 ON → boss'); eq(killOutcome(mk(false, 4, N).s), 'gate', '20처치 OFF → gate'); eq(killOutcome(mk(false, 4, N - 1).s), 'none', '20 미만 → none');
    { const { s, w } = mk(true, 4, N - 1); killEnemy(s, w, { x: 0, y: 0, boss: false }); assert(s.stage.inBoss, 'ON: 20처치 → 보스전'); eq(s.stage.current, 4, 'ON: 보스전 스테이지 번호 유지'); for (let i = 0; i < 10; i++) updateStage(s, w, 0.1); assert(w.boss && w.boss.size === MINI_BOSS.size, 'ON: 소형 보스 등장(연출 지연 후)'); }
    { const { s, w } = mk(false, 4, N - 1); killEnemy(s, w, { x: 0, y: 0, boss: false }); assert(!s.stage.inBoss, 'OFF: 20처치해도 보스전 아님'); eq(s.stage.kills, N, 'OFF: 처치 20');
      for (let i = 0; i < 5; i++) killEnemy(s, w, { x: 0, y: 0, boss: false }); eq(s.stage.kills, N, '파밍 중 처치 수는 20에서 멈춤'); eq(s.stage.current, 4, '파밍 중 스테이지 유지');
      w.spawnTimer = 0; updateStage(s, w, 0.1); eq(w.monsters.length, 1, '게이트 중 계속 스폰'); const g0 = s.cur.gold; killEnemy(s, w, w.monsters[0]); assert(s.cur.gold > g0, '파밍 보상 지급');
      eq(challengeBoss(s, w), true, '버튼: 도전 성공'); assert(s.stage.inBoss && s.stage.current === 4, '버튼 → 같은 스테이지 보스전'); eq(challengeBoss(s, w), false, '보스전 중 버튼 무효'); }
    { const { s, w } = mk(false, 4, 5); eq(challengeBoss(s, w), false, '20 미만 버튼 무효'); assert(!s.stage.inBoss, '20 미만 → 보스전 아님'); }
    { const { s, w } = mk(false, 4, N); s.autoBoss = true; updateStage(s, w, 0.1); assert(s.stage.inBoss, '게이트 대기 중 ON으로 바꾸면 자동 도전'); }
    { const { s, w } = mk(true, 4, 0); s.stage.inBoss = true; updateStage(s, w, 0.1); onHeroDeath(s, w); eq(s.stage.current, 4, '사망해도 스테이지 유지'); reviveHero(s, w); assert(s.stage.inBoss, 'ON: 부활 직후 같은 보스 재도전'); eq(s.stage.kills, 0, 'ON 재도전: 처치 0'); assert(!w.hero.dead, '부활함'); }
    { const { s, w } = mk(false, 4, 0); s.stage.inBoss = true; updateStage(s, w, 0.1); onHeroDeath(s, w); reviveHero(s, w); eq(s.stage.current, 4, 'OFF: 부활 후 같은 스테이지'); assert(!s.stage.inBoss, 'OFF: 보스전 아님'); eq(s.stage.kills, 0, 'OFF: 처치 0부터'); assert(s.stage.bossRetry, 'OFF: bossRetry 유지'); eq(canChallengeBoss(s), false, 'OFF: 처치 전엔 도전 불가');
      s.stage.kills = N; eq(canChallengeBoss(s), true, 'OFF: 20처치 후 다시 도전 가능'); }
    { const { s, w } = mk(true, 4, 0); s.stage.inBoss = true; updateStage(s, w, 0.1); const k0 = w.killTimes.length; killEnemy(s, w, w.boss); eq(w.killTimes.length, k0, '보스 처치는 killRate 표본에 안 넣음'); }
    const rt = deserialize(serialize({ ...newState(), autoBoss: false })); eq(rt.autoBoss, false, '저장 → 복구: autoBoss OFF 유지');
    eq(deserialize(serialize({ ...newState(), autoBoss: 'no' })).autoBoss, true, 'boolean 아닌 autoBoss → 기본 ON'); eq(deserialize(serialize({ ...newState(), autoBoss: 0 })).autoBoss, true, '숫자 autoBoss → 기본 ON');
    { const o = newState(); delete o.autoBoss; eq(deserialize(JSON.stringify(o)).autoBoss, true, '옛 저장(필드 없음) → ON'); }
    const o9 = calcOffline(3600e3, 9, 0.2); assert(o9 && o9.kills > 0 && o9.gold > 0, '오프라인: 게이트 파밍 스테이지에서도 보상 정상'); eq(o9.gold, 720 * killReward(9).gold, '오프라인: 현재 스테이지 몬스터 기준');
    const gs = mk(false, 9, N).s; applyOffline(gs, o9); eq(gs.stage.current, 9, '오프라인 보상 후에도 스테이지 유지'); }

  // 보스 경고·배너·스킬 슬롯 (overlay.js, stage.js, combat.js)
  { const I = BOSS_INTRO, d = I.dur, a0 = introState(0, d), am = introState(d * 0.25 * (d - I.fadeOut) / d, d), e = introState(d, d);
    eq(a0.tint, 0, '경고: 시작 붉은 막 0'); assert(a0.done === false && e.done === true, '경고: 끝나면 done'); eq(e.fade, 0, '경고: 끝에서 완전히 사라짐');
    let peak = 0, bumps = 0, prev = 0, up = false; for (let t = 0; t < d; t += 0.005) { const v = introState(t, d).tint; peak = Math.max(peak, v); if (v > prev) up = true; else if (v < prev && up) { bumps++; up = false; } prev = v; }
    assert(Math.abs(peak - I.tint) < 0.01, '경고: 붉은 막 최대 0.35'); eq(bumps, 2, '경고: 붉은 막 두 번 깜빡임'); eq(introState(I.slideIn, d).slide, 1, '경고: 띠 슬라이드 인 완료'); assert(introState(d - 0.05, d).fade < 1, '경고: 끝에서 빠르게 사라짐');
    const w = newWorld(); startIntro(w, true, 'X'); eq(w.intro.dur, I.dur, '경고: 기본 1.4초'); startIntro(w, false, 'X', true); eq(w.intro.dur, I.shortDur, '경고: 재도전은 짧게');
    assert(introFrozen(w.intro) && !introFrozen(null), '경고: 시작 직후 보스 지연'); w.intro.t = I.shortDur - 0.01; assert(!introFrozen(w.intro) || I.freeze >= I.shortDur, '경고: 짧은 연출은 dur 안에 지연 끝');
    stepOverlay(w, 0.9); eq(w.intro, null, '경고: 시간이 지나면 종료'); }
  { const st = makeBanner('stage', 'STAGE 2'), ch = makeBanner('chapter', 'C');
    eq(pickBanner([st, ch], false), 1, '배너: 챕터 > 스테이지'); eq(pickBanner([st], false), 0, '배너: 스테이지만 있으면 그것'); eq(pickBanner([st, ch], true), -1, '배너: 보스 경고 중엔 보류'); eq(pickBanner([], false), -1, '배너: 빈 큐');
    eq(bannerState(0, 1.2, 0.25, 0.25).y, 0, '배너: 시작은 화면 밖'); eq(bannerState(0.5, 1.2, 0.25, 0.25).y, 1, '배너: 자리에 섬'); eq(bannerState(1.2, 1.2, 0.25, 0.25).done, true, '배너: 끝'); eq(st.dur, STAGE_BANNER.dur, '스테이지 배너 1.2초'); eq(ch.dur, CHAPTER_BANNER.dur, '챕터 배너 2초'); }
  eq(chapterChanged(20, 21), true, '챕터 변경 20→21'); eq(chapterChanged(40, 41), true, '챕터 변경 40→41'); eq(chapterChanged(99, 100), false, '99→100 같은 챕터'); eq(chapterChanged(100, 101), true, '100→101 반복 챕터 변경'); eq(chapterChanged(5, 6), false, '5→6 변경 없음');
  { const mkw = (stage, kills = 0) => { const s = newState(); s.stage.current = stage; s.stage.kills = kills; return { s, w: newWorld() }; };
    // 보스 진입 연출: 자동 진입·버튼·재도전 모두
    { const { s, w } = mkw(4, KILLS_PER_STAGE - 1); killEnemy(s, w, { x: 0, y: 0, boss: false }); assert(w.intro && !w.intro.big && w.intro.dur === BOSS_INTRO.dur, '연출: 자동 진입(소형 보스)'); updateStage(s, w, 0.1); eq(w.boss, null, '연출: 지연 중 보스 없음'); for (let i = 0; i < 9; i++) updateStage(s, w, 0.1); assert(w.boss, '연출 0.8초 후 보스 등장'); }
    { const { s, w } = mkw(10, KILLS_PER_STAGE); s.autoBoss = false; challengeBoss(s, w); assert(w.intro && w.intro.big && w.intro.name === '이끼등 골렘', '연출: 버튼 진입(대보스, 이름)'); }
    { const { s, w } = mkw(4); s.stage.inBoss = true; updateStage(s, w, 0.1); onHeroDeath(s, w); reviveHero(s, w); assert(w.intro && w.intro.short && w.intro.dur === BOSS_INTRO.shortDur, '연출: 재도전은 짧게'); }
    // 스테이지·챕터 배너
    { const { s, w } = mkw(4); s.stage.inBoss = true; updateStage(s, w, 0.1); killEnemy(s, w, w.boss); eq(w.banners.length, 1, '배너: 다음 스테이지 큐'); eq(w.banners[0].text, '스테이지 5', '배너: 스테이지 5'); eq(w.flash, null, '배너: 같은 챕터는 플래시 없음'); }
    { const { s, w } = mkw(20); s.stage.inBoss = true; updateStage(s, w, 0.1); killEnemy(s, w, w.boss); eq(w.banners[0].kind, 'chapter', '배너: 20→21 챕터 배너'); eq(w.banners[0].text, '2장 · 잿불 골짜기', '배너: 챕터 문구'); eq(w.flash, null, '배너: 흰 플래시는 전리품 팝업 뒤로 미룸');
      const lootLife = Math.max(...w.texts.map((t) => t.life)); assert(BANNER_DELAY > lootLife, '배너 지연 > 전리품 팝업 수명');
      stepOverlay(w, BANNER_DELAY - 0.05); assert(!w.flash && w.banner && w.banner.t < 0, '지연 중엔 플래시 없음·배너는 화면 밖'); stepOverlay(w, 0.1); assert(w.flash, '배너가 나올 때 챕터 흰 플래시'); }
    // 보스 도전 버튼 표시 + 이펙트 연결 + 배너 위치
    { const { s, w } = mkw(4, KILLS_PER_STAGE - 1);
      s.autoBoss = false; eq(challengeVisible(s), false, '버튼: 19/20은 숨김'); s.stage.kills = KILLS_PER_STAGE; eq(challengeVisible(s), true, '버튼: 20/20 + 자동 OFF → 표시');
      s.autoBoss = true; eq(challengeVisible(s), false, '버튼: 자동 ON이면 숨김'); s.autoBoss = false; s.stage.inBoss = true; eq(challengeVisible(s), false, '버튼: 보스전 중 숨김'); }
    eq(sheetIdOf('crit'), 'fx_crit', 'crit → fx_crit'); eq(sheetIdOf('die'), 'fx_die', 'die → fx_die'); eq(sheetIdOf('slash'), 'fx_slash', 'slash → fx_slash'); eq(sheetIdOf('explode'), 'fx_explode', 'explode → fx_explode');
    eq(particleKind('crit'), 'hit', '폴백: crit → hit 파티클'); eq(particleKind('explode'), 'skill', '폴백: explode → skill 파티클'); eq(particleKind('levelup'), 'levelup', '폴백: EFFECTS에 있으면 그대로'); eq(particleKind('zzz'), 'skill', '폴백: 모르면 skill');
    { const r = slashRot(1, 0), l = slashRot(-1, 0), d = slashRot(0, 1); eq(r.flip, false, '베기: 오른쪽은 반전 없음'); eq(r.ang, 0, '베기: 오른쪽 0도'); eq(l.flip, true, '베기: 왼쪽은 반전'); assert(Math.abs(Math.cos(l.ang) - 1) < 1e-9, '베기: 왼쪽은 반전+180도 보정 = 그림 안 뒤집힘'); assert(Math.abs(d.ang - Math.PI / 2) < 1e-9 && !d.flip, '베기: 아래 방향 90도'); }
    for (const wd of [CHAPTER_BANNER.w, STAGE_BANNER.w]) { assert(bannerLeft(wd) >= BANNER_SAFE_X, '배너: 왼쪽 아이콘 열 침범 없음 w' + wd); assert(bannerLeft(wd) + wd <= W, '배너: 화면 안 w' + wd); }
    assert(bannerLeft(CHAPTER_BANNER.w) >= HUD_RECTS.icons[1], '챕터 배너는 아이콘 열 오른쪽');
    // 보스·일반 사망은 시트 이펙트 1개씩(manifest가 없는 Node에선 파티클), 같은 이벤트에 이중 없음
    { const { s, w } = mkw(4); w.monsters.push({ x: 100, y: 300, hp: 1, maxHp: 1, atk: 1, eva: 0, id: 'mon_puffcap', atkTimer: 9, flash: 0, boss: false }); const pb = w.particles.length; killEnemy(s, w, w.monsters[0]); assert(w.particles.length > pb, '사망 이펙트 폴백 파티클 생성'); }
    { const { s, w } = mkw(4); w.banners.push(makeBanner('stage', 'STAGE 5')); startIntro(w, false, 'x'); stepOverlay(w, 0.1); eq(w.banner, null, '보스 경고 중 배너 보류'); for (let i = 0; i < 15; i++) stepOverlay(w, 0.1); assert(w.banner && w.banner.text === 'STAGE 5', '경고 끝나면 배너 표시'); }
    // 스킬 슬롯 검사(자동 스킬 포함)
    { const { s, w } = mkw(4); w.monsters.push({ x: 200, y: 400, hp: 1e9, maxHp: 1e9, atk: 1, eva: 1, id: 'mon_puffcap', atkTimer: 9, flash: 0 }); s.skills.fern_flurry = { level: 1, cards: 0 }; s.skills.briar_volley = { level: 1, cards: 0 };
      eq(castSkill(s, w, 'fern_flurry'), false, '슬롯: 활 모드에서 단검 스킬 무시'); eq(w.cooldowns.fern_flurry || 0, 0, '슬롯: 무시된 스킬은 쿨타임 없음'); eq(castSkill(s, w, 'briar_volley'), true, '슬롯: 활 스킬은 발동'); eq(castSkill(s, w, 'keen_fletching'), false, '슬롯: 패시브 발동 불가');
      s.weapon = 'dagger'; w.cooldowns = {}; eq(castSkill(s, w, 'briar_volley'), false, '슬롯: 단검 모드에서 활 스킬 무시'); eq(castSkill(s, w, 'fern_flurry'), true, '슬롯: 단검 스킬은 발동');
      for (const wp of ['bow', 'dagger']) for (const id of SKILL_SLOTS[wp]) eq(SKILL_SLOTS[wp].includes(id), true, '슬롯 표 ' + id); } }

  // 월드 에셋 연결
  assert(iconHtml('nope_x') === '', 'iconHtml: 없는 id는 빈 문자열');
  assert(COLOR.grass.join() === '#1C6B59,#288868,#4BB482', 'COLOR.grass 새 값');
  // ---- 맵 레이어·시전·넉백·버프 (이번 작업) ----
  { const cells = [{ name: 'tree', x: 0, y: 0, w: 51, h: 52, kind: 'big' }, { name: 'rock', x: 51, y: 20, w: 38, h: 31, kind: 'big' }, { name: 'flower', x: 0, y: 60, w: 24, h: 17, kind: 'small' }, { name: 'bush', x: 24, y: 60, w: 30, h: 20, kind: 'small' }];
    const hud = Object.entries(HUD_RECTS).filter(([k]) => k !== 'top').map(([, r]) => [r[0] * W, r[1] * W, r[2] * H, r[3] * H]);
    const ov = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
    for (let ch = 0; ch < 5; ch++) {
      const ps = placeProps(ch, cells); assert(ps.filter((p) => p.kind === 'big').length >= 3, '소품: 챕터' + ch + ' 큰 소품 3개 이상'); assert(ps.some((p) => p.kind === 'small'), '소품: 챕터' + ch + ' 작은 소품 있음');
      let ok = true, why = '';
      for (const p of ps) {
        const fw = Math.min(p.w * 0.6, 44), foot = [p.x - fw / 2, p.x + fw / 2, p.y - 6, p.y + 6];
        if (ov(foot, [HERO_ZONE.x0, HERO_ZONE.x1, HERO_ZONE.y0, HERO_ZONE.y1])) { ok = false; why = 'HERO_ZONE'; }
        if (Math.abs(p.y - SPAWN.y0) < 6 && p.x + fw / 2 > SPAWN.x0 && p.x - fw / 2 < SPAWN.x1) { ok = false; why = '스폰 위쪽선'; }
        if (p.band !== 'top' && hud.some((r) => ov([p.x - p.w / 2, p.x + p.w / 2, p.y - p.h, p.y], r))) { ok = false; why = 'HUD ' + p.name; }
        if (p.band === 'top' && hud.filter((r, i) => i !== 0).some((r) => ov([p.x - p.w / 2, p.x + p.w / 2, p.y - p.h, p.y], r))) { ok = false; why = 'HUD(top) ' + p.name; }
        if (p.kind === 'big' && p.y > MAP.sideFootY[1]) { ok = false; why = '하단 큰 소품'; }
        if (p.kind === 'big' && !(p.x < 70 || p.x > W - 70 || p.y <= MAP.topFootY[1])) { ok = false; why = '큰 소품이 가장자리 아님'; }
        if (blocked(p.x, p.y, fw, p.w, p.h, p.band)) { ok = false; why = 'blocked ' + blocked(p.x, p.y, fw, p.w, p.h, p.band); }
      }
      assert(ok, '소품: 챕터' + ch + ' 금지 영역·HUD·가장자리 규칙 ' + why);
      assert(JSON.stringify(ps) === JSON.stringify(placeProps(ch, cells)), '소품: 챕터' + ch + ' 시드 고정 재현');
      assert(ps.every((p, i) => i === 0 || ps[i - 1].y <= p.y), '소품: 발 y 오름차순');
    }
    assert(JSON.stringify(placeProps(0, cells)) !== JSON.stringify(placeProps(1, cells)), '소품: 챕터가 바뀌면 배치도 바뀜');
    eq(placeProps(0, []).length, 0, '소품: 셀이 없으면 소품 없음');
    eq(blocked(HERO_ZONE.x0 + 50, HERO_ZONE.y0 + 50, 20, 32, 32, 'inner'), 'hero', '소품: HERO_ZONE 안은 금지');
    eq(blocked(SPAWN.x0 + 40, SPAWN.y0, 20, 32, 32, 'inner'), 'spawn', '소품: 스폰선 위는 금지');
    const [ax, ay] = spawnAnchors()[1]; assert(blocked(ax, (ay + HERO_ZONE.y0) / 2, 20, 32, 32, 'inner') !== null, '소품: 몬스터 동선 위는 금지'); }
  { const d0 = detailSpots(0), d1 = detailSpots(1); eq(d0.length, MAP.detail.count, '디테일: 개수'); assert(JSON.stringify(d0) === JSON.stringify(detailSpots(0)), '디테일: 시드 고정(매 프레임 같은 모양)');
    assert(d0.every((s) => s.x >= 0 && s.x < W && s.y >= HUD_RECTS.top[3] && s.y <= MAP.detailY[1]), '디테일: 필드 안(상단 바 아래)'); assert(JSON.stringify(d0) !== JSON.stringify(d1), '디테일: 챕터마다 다름');
    assert(d0.every((s) => MAP.detailColors[0].includes(s.color)) && d1.every((s) => MAP.detailColors[1].includes(s.color)), '디테일: 챕터 색'); }
  { const a = newAmbient(); stepAmbient(a, 0, 0.1); const k0 = new Set(a.list.map((p) => p.kind)); assert(k0.has('seed') && k0.has('butterfly'), '분위기: 1장 풀씨·나비');
    stepAmbient(a, 1, 0.1); assert(a.list.every((p) => p.kind === 'ember') && a.ch === 1, '분위기: 챕터 전환 → 2장 불씨로 교체');
    for (let c = 0; c < 5; c++) { const b = newAmbient(); for (let i = 0; i < 300; i++) stepAmbient(b, c, 0.05); const R = MAP.ambientRect;
      assert(b.list.length === ambientSpecs(c).length && b.list.length <= MAP.maxAmbient && b.list.length > 0, '분위기: 챕터' + c + ' 입자 수 상한'); assert(b.list.every((p) => p.x >= R[0] - 1 && p.x <= R[1] + 1 && p.y >= R[2] - 1 && p.y <= R[3] + 1 && Number.isFinite(p.x + p.y)), '분위기: 챕터' + c + ' 영역 안 유지'); }
    eq(MAP.ambient.map((l) => l[0].kind).join(), 'seed,ember,leaf,firefly,spore', '분위기: 챕터별 종류'); }
  // 시전 지연
  { const mk = () => { const s = newState(), w = newWorld(); w.noAutoSkill = true; s.skills.thorn_pierce = { level: 1, cards: 0 }; s.skills.hawkeye = { level: 1, cards: 0 }; w.hero.atkTimer = 99; w.monsters.push({ x: w.hero.x + 100, y: w.hero.y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false }); return { s, w }; };
    { const { s, w } = mk(), x0 = w.hero.x, y0 = w.hero.y; eq(castSkill(s, w, 'thorn_pierce', () => 0, () => true), true, '시전: 성공'); eq(w.monsters[0].hp, 1e9, '시전: 즉시 피해 없음'); eq(w.hero.anim.name, 'cast', '시전: 시전 동작'); assert(w.cooldowns.thorn_pierce > 0, '시전: 쿨타임 즉시 시작');
      updateCombat(s, w, 0.05, () => 0); eq(w.monsters[0].hp, 1e9, '시전: 0.05초엔 아직 피해 없음'); updateCombat(s, w, 0.08, () => 0); assert(w.monsters[0].hp < 1e9, '시전: ' + CAST.hit + '초 뒤 피해'); assert(w.shake && w.shake.amp === SHAKE.skills.thorn_pierce.amp && w.shake.dur === SHAKE.skills.thorn_pierce.dur, '시전: 큰 스킬 흔들림(스킬별 표)'); eq(w.hero.x + ',' + w.hero.y, x0 + ',' + y0, '시전 중 이동 정지');
      eq(castSkill(s, w, 'hawkeye', () => 0, () => true), false, '시전: 시전 중 다른 스킬 불가'); }
    { const { s, w } = mk(); castSkill(s, w, 'thorn_pierce', () => 0); assert(w.monsters[0].hp < 1e9, '시전 폴백: 시트가 없으면 즉시 피해'); eq(w.hero.anim.name, 'bow', '시전 폴백: 기존 공격 동작'); }
    { const { s, w } = mk(); castSkill(s, w, 'hawkeye', () => 0, () => true); eq(w.buffs.length, 0, '버프: 시전 지연 중 버프 없음'); updateCombat(s, w, 0.13, () => 0); eq(w.buffs.length, 1, '버프: 지연 후 적용'); eq(w.buffs[0].id, 'hawkeye', '버프: id'); eq(w.buffs[0].dur, 5, '버프: dur 기록'); }
    { const { s, w } = mk(); w.monsters = []; castSkill(s, w, 'hawkeye', () => 0); w.cooldowns = {}; castSkill(s, w, 'hawkeye', () => 0); eq(w.buffs.length, 1, '버프: 다시 쓰면 갱신(중첩 없음)'); }
    { const { s, w } = mk(); castSkill(s, w, 'thorn_pierce', () => 0, () => true); w.monsters = []; updateCombat(s, w, 0.13, () => 0); eq(w.cooldowns.thorn_pierce || 0, 0, '시전: 대상이 사라지면 쿨타임 반환'); }
    eq(castSheetId('dagger', (id) => id === 'rina_cast_dagger'), 'rina_cast_dagger', '시전 시트: 단검'); eq(castSheetId('bow', (id) => id === 'rina_cast_dagger'), null, '시전 시트: 무기별(활 시트 없으면 null)'); eq(castSheetId('bow', () => true), 'rina_cast_bow', '시전 시트: 활');
    assert(CAST.hit > 0.05 && CAST.hit < 0.2, 'CAST.hit 약 0.12초'); }
  // 넉백 곡선·흔들림
  { const t = { x: 200, y: 300, boss: false }, from = { x: 100, y: 300 };
    startKnock(t, from, false); eq(knockAmount(t.kb), 0, '넉백: 시작 0'); t.kb.t = t.kb.dur / 2; eq(Math.round(knockAmount(t.kb) * 100) / 100, KNOCK.mon, '넉백: 중간이 최대'); assert(knockOffset(t.kb).x > 0 && Math.abs(knockOffset(t.kb).y) < 1e-9, '넉백: 공격자 반대(오른쪽)로'); stepKnock(t, KNOCK.dur); eq(t.kb, null, '넉백: ' + KNOCK.dur + '초에 복귀');
    assert(KNOCK.mon >= 4 * SPR && KNOCK.mon <= 8 * SPR && KNOCK.monSkill >= 8 * SPR && KNOCK.monSkill <= 14 * SPR && KNOCK.boss >= 2 * SPR && KNOCK.boss <= 3 * SPR && KNOCK.dur <= 0.12, '넉백 상수 범위(일반 4~8, 스킬 8~14, 보스 2~3 ×SPR, 0.12초)');
    const b = { x: 200, y: 300, boss: true }; startKnock(b, from, true); eq(b.kb.amp, KNOCK.bossSkill, '넉백: 보스 스킬은 약하게'); startKnock(t, from, true); assert(t.kb.amp > KNOCK.mon, '넉백: 스킬이 기본보다 큼');
    const w = newWorld(); eq(startShake(w, 2.5), true, '흔들림: 시작'); assert(Math.abs(shakeOffset(w.shake).x) <= 2.5 && Math.abs(shakeOffset(w.shake).y) <= 2.5, '흔들림: 진폭 이내'); stepShake(w, SHAKE.dur + 0.01); eq(w.shake, null, '흔들림: 0.15초 뒤 끝'); eq(shakeOffset(null).x, 0, '흔들림: 없으면 0');
    SHAKE.enabled = false; eq(startShake(w, 2.5), false, '흔들림: SHAKE.enabled=false면 꺼짐'); eq(w.shake, null, '흔들림 꺼짐: 상태 없음'); SHAKE.enabled = true;
    const w2 = newWorld(); startShake(w2, 3); startShake(w2, 1); eq(w2.shake.amp, 3, '흔들림: 약한 흔들림이 센 것을 덮지 않음'); }
  { const s = newState(), w = newWorld(); w.noAutoSkill = true; s.skills.thorn_pierce = { level: 1, cards: 0 }; w.hero.atkTimer = 99; w.monsters.push({ x: w.hero.x + 100, y: w.hero.y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false }); castSkill(s, w, 'thorn_pierce', () => 0);
    eq(w.monsters[0].kb && w.monsters[0].kb.amp, KNOCK.monSkill, '넉백: 스킬 피격 연결'); eq(w.monsters[0].flash, 0.1, '흰 플래시 유지'); }
  // 버프 표시
  { const v = buffView([{ id: 'wildheart', stat: 'aspd', t: 4, dur: 6 }, { id: 'hawkeye', stat: 'atk', t: 0.5, dur: 5 }, { id: 'x', stat: 'none', t: 3, dur: 3 }, { id: 'dead', stat: 'atk', t: 0, dur: 5 }]);
    eq(v.length, 2, '버프 표시: 정의된 stat·활성만'); eq(v[0].stat, 'atk', '버프 표시: stat 순서 고정'); eq(v[0].color, BUFF_VIEW.colors.atk, '버프 표시: 공격 주황'); eq(v[1].color, BUFF_VIEW.colors.aspd, '버프 표시: 속도 청록'); eq(v[0].blink, true, '버프 표시: 마지막 1초 깜빡임'); eq(v[1].blink, false, '버프 표시: 여유 있으면 깜빡임 없음');
    eq(buffShown(v[1], 0.01), true, '버프 표시: 일반은 항상 표시'); assert(buffShown(v[0], 0.01) !== buffShown(v[0], 0.14), '버프 표시: 깜빡임은 켜짐/꺼짐 교대'); assert(Math.abs(v[1].ratio - 4 / 6) < 1e-9, '버프 표시: 남은 비율');
    assert(BUFF_VIEW.colors.atk === '255,150,40' && BUFF_VIEW.colors.crit.startsWith('255,2') && BUFF_VIEW.colors.aspd === '60,220,210', '버프 색: 주황·황백·청록'); }
  // ---- 6단계: 웹 전용 960x540 화면 맞춤·좌표 변환·HUD 안전 영역 ----
  { eq(W * 9, H * 16, '논리 해상도 16:9'); eq(W + 'x' + H, '960x540', '논리 해상도 960x540');
    const a = fitView(1920, 1080, 1); eq(a.k, 2, '1920x1080: 2배'); eq(a.buf, 2, '1920x1080: 버퍼 2배(1920x1080)'); eq(a.pixelated, true, '1920x1080: 1:1이라 pixelated'); eq(a.left + ',' + a.top, '0,0', '1920x1080: 여백 없음');
    const b = fitView(1280, 720, 1); assert(Math.abs(b.k - 4 / 3) < 1e-9, '1280x720: 약 1.33배(버퍼 기준 0.67배)'); eq(b.buf, VIEW.minBuf, '1280x720: 버퍼 하한 2'); eq(b.pixelated, false, '1280x720: 축소라 스무딩 허용');
    const c = fitView(1600, 900, 1); eq(c.buf, 2, '1600x900: 버퍼 2'); eq(c.pixelated, false, '1600x900: 비정수 축소 → 스무딩');
    const d = fitView(2560, 1440, 1); eq(d.buf, 3, '2560x1440: 버퍼 ceil(2.67)=3'); eq(d.pixelated, false, '2560x1440: 버퍼를 조금 줄여 보임');
    const e = fitView(1920, 1080, 2); eq(e.buf, 4, 'dpr 2: 버퍼 4배'); eq(e.pixelated, true, 'dpr 2: 정수 일치');
    const f = fitView(3840, 2160, 2); eq(f.buf, VIEW.maxBuf, '큰 창: 버퍼 상한'); eq(f.pixelated, true, '상한 넘으면 확대(pixelated)');
    const g = fitView(1920, 1200, 1); eq(g.k, 2, '세로가 긴 창: 가로 기준 2배'); eq(g.top, 60, '세로 여백 위아래 60'); eq(g.left, 0, '가로 여백 0');
    const h = fitView(2000, 1080, 1); eq(h.left, 40, '가로가 긴 창: 좌우 여백 40');
    const sm = fitView(800, 450, 1); assert(sm.k < 1 && sm.left >= 0 && sm.top >= 0 && W * sm.k <= 800 + 1e-9 && H * sm.k <= 450 + 1e-9, '최소 미만 창: 비율 유지 축소, 화면 밖으로 안 나감(스크롤 없음)');
    let fitOk = true; for (const [ww, hh] of [[1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440], [1440, 900], [1024, 768]]) { const v = fitView(ww, hh, 1); if (W * v.k > ww + 1e-9 || H * v.k > hh + 1e-9 || v.left < 0 || v.top < 0 || Math.abs(Math.min(ww / W, hh / H) - v.k) > 1e-9 || !Number.isInteger(v.buf)) fitOk = false; } assert(fitOk, '여러 창 크기: 화면 안·비율 유지·정수 버퍼');
    for (const v of [b, c, g]) { const p = toScreen(v, 123, 456), q = toLogical(v, p.x, p.y); assert(Math.abs(q.x - 123) < 1e-9 && Math.abs(q.y - 456) < 1e-9, '좌표 변환 왕복 k=' + v.k.toFixed(2)); }
    eq(toLogical(g, 0, 60).y, 0, '창 → 논리: 여백 아래가 논리 0'); eq(toScreen(a, W, H).x, 1920, '논리 → 창: 오른쪽 끝');
    // HUD 안전 영역: 서로 겹치지 않음(보스 게이지는 상단 바 안), 탭 패널은 상단 바·버프·탭 메뉴·스킬 바·보스 조작과 겹치지 않음, 모두 화면 안
    const ov = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2], R = Object.entries(HUD_RECTS); let hudOk = true, why = '';
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const pair = R[i][0] + '/' + R[j][0]; if (pair !== 'top/boss' && ov(R[i][1], R[j][1])) { hudOk = false; why = pair; } }
    assert(hudOk, 'HUD 영역끼리 겹치지 않음 ' + why); const tb = HUD_RECTS.top, bg = HUD_RECTS.boss; assert(bg[0] >= tb[0] && bg[1] <= tb[1] && bg[2] >= tb[2] && bg[3] <= tb[3], '보스 게이지는 상단 바 안');
    assert(R.every(([, r]) => r[0] >= 0 && r[1] <= W && r[2] >= 0 && r[3] <= H && r[0] < r[1] && r[2] < r[3]), 'HUD 영역은 화면 안');
    const P = [PANEL.x0, PANEL.x1, PANEL.y0, PANEL.y1]; assert(R.every(([k, r]) => !ov(P, r)), '탭 패널은 HUD(상단 바·버프·탭 메뉴·스킬 바·보스 조작)와 겹치지 않음');
    assert((PANEL.x1 - PANEL.x0) / W >= 0.4 && (PANEL.x1 - PANEL.x0) / W <= 0.5, '탭 패널 폭 40~50%'); assert(PANEL.x0 > HERO_ZONE.x0 + (HERO_ZONE.x1 - HERO_ZONE.x0) * 0.4, '탭 패널이 열려도 활동 반경 왼쪽 40% 이상은 보임');
    assert(FIELD.x0 >= 0 && FIELD.x1 <= W && FIELD.y0 >= HUD_RECTS.top[3] && FIELD.y1 <= H, 'FIELD는 상단 바 아래 화면 안');
    assert(HERO_ZONE.x0 >= FIELD.x0 && HERO_ZONE.x1 <= FIELD.x1 && HERO_ZONE.y0 >= FIELD.y0 && HERO_ZONE.y1 <= FIELD.y1, '활동 반경은 FIELD 안');
    assert(!hitsHud(spriteRect(SPAWN.x0, SPAWN.y0, SIZE.monster)) && !hitsHud(spriteRect(SPAWN.x1, SPAWN.sideY1, SIZE.monster)) && !hitsHud(spriteRect(SPAWN.x1, SPAWN.y0, SIZE.monster)), '스폰 모서리 몬스터 그림도 HUD(버프 포함) 밖');
    assert(SPAWN.x1 - SPAWN.x0 > 600, '스폰 영역은 가로로 넓다(600px 초과)');
    assert(MAP.ambientRect[1] === W && MAP.detailY[1] <= H && MAP.sideFootY[1] <= FIELD.y1 && MAP.topFootY[1] + 6 < SPAWN.y0 - MAP.pad, '맵 범위 상수는 새 화면 안(상단 띠 소품은 스폰선 위)');
    const bi = BOSS_INTRO, bandBottom = H * bi.bandY[0] + bi.bandH / 2, textTop = H * bi.textY - bi.bigSize / 2, nameY = H * bi.textY + bi.bigSize * 0.6 + 10;
    assert(textTop > bandBottom && nameY + bi.nameSize / 2 < H * bi.bandY[1] - bi.bandH / 2, '보스 경고: BOSS 글자·이름이 띠와 겹치지 않음');
    for (const c2 of [STAGE_BANNER, CHAPTER_BANNER]) assert(c2.y >= HUD_RECTS.top[3] && c2.y + c2.h <= HERO_ZONE.y0, '배너: 상단 바 아래, 활동 반경 위'); }
  // ---- 7단계: 한글 이름 표 완전성·탭 목록·아이콘 프레임 매핑·일일 미션 규칙 ----
  { const ko = (v) => typeof v === 'string' && /[가-힣]/.test(v) && !/[A-Za-z]{2,}/.test(v.replace(/II$/, ''));   // 한글 포함, 영문 단어 없음(로마 숫자 II 제외)
    for (const p in PARTS) { assert(ko(KO.parts[p]), `한글: 부위 ${p}`); eq(KO.items[p]?.length, 6, `한글: ${p} 외형 6단계 이름 6개`); for (let g = 0; g < GRADES.length; g++) assert(ko(itemNameKo(p, g)), `한글: 장비 ${p} ${GRADES[g]}`); }
    eq(itemNameKo('bow', 4), '황금 가지 활', '한글: S 활 = README 표'); eq(itemNameKo('necklace', 6), '세계수 눈물', '한글: SSS 목걸이 = SS 이름');
    eq(itemNameKo('bow', 1), '청동띠 참나무 활', '한글: C 활(신규)'); eq(itemNameKo('boots', 3), '금지느러미 은정강 장화', '한글: A 신발(신규)'); eq(itemNameKo('dagger', 3), '금잎 은단도', '한글: A 단검(신규)');
    for (const p in PARTS) { eq(new Set([0, 1, 2, 3, 4, 5].map((g) => itemNameKo(p, g))).size, 6, `한글: ${p} D~SS 이름 모두 다름`); eq(itemNameKo(p, 5), itemNameKo(p, 6), `한글: ${p} SS·SSS 같은 이름`); }
    for (const id in SKILLS) assert(ko(skillName(id)), `한글: 스킬 ${id}`);
    for (const id in PETS) assert(ko(petName(id)), `한글: 펫 ${id}`);
    { const mm = readJson2('design/export/pixel/MANIFEST-MAP.json');   // 12/05 펫 4종: 표·시트·소환 풀
      for (const [id, g] of [['clovelamb', 'd'], ['coalcub', 'c'], ['bobbleseal', 'b'], ['mossfawn', 'a']]) { eq(PETS[id]?.grade, g, `새 펫 ${id} 등급 ${g}`); assert(PETS[id] && PET_GRADES.includes(PETS[id].grade) && ['atkPct', 'hpPct', 'crit', 'critDmg'].includes(PETS[id].stat) && PETS[id].val > 0 && ELEMENTS[PETS[id].el], `새 펫 ${id} 효과·속성`);
        for (const suf of ['', '_idle', '_walk', '_cheer']) assert(mm?._new_ids?.['pet_' + id + suf], `새 펫 시트 pet_${id}${suf}`); }
      for (let L = 1; L <= MAX_SUMMON_LV; L++) { const { grades, probs } = summonTable('pet', L); let tot = 0; grades.forEach((g, i) => { const pool = Object.keys(PETS).filter((k) => PETS[k].grade === g); assert(pool.length > 0, `펫 풀 ${g} 비어 있지 않음`); tot += probs[i]; }); assert(near2(tot, 1), `펫 등급 확률 합 1 (Lv${L})`); }
      const cnt = {}, s = newState(); s.cur.gems = 30 * 50 * 40; const rnd = (() => { let a = 7; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })(); for (let k = 0; k < 40; k++) for (const r of summon(s, 'pet', 50, rnd)) cnt[r.id] = (cnt[r.id] || 0) + 1;
      assert(cnt.clovelamb > 0 && cnt.coalcub > 0 && cnt.bobbleseal > 0, '2000회 펫 소환: 새 펫(d·c·b) 나옴');
      const s2 = newState(); s2.pets.bobbleseal = { level: 3, count: 0 }; s2.petEquipped = 'bobbleseal'; eq(petBuff(s2).critDmg, 6, '동글물범 Lv3 치명 피해 +6%p');
      const r2 = deserialize(serialize(s2)); assert(r2.pets.bobbleseal?.level === 3 && r2.petEquipped === 'bobbleseal', '새 펫 장착 저장 왕복'); }
    CHAPTERS.forEach((c, i) => { assert(ko(chapterName(i)), `한글: 챕터 ${i + 1}`); c.mons.forEach((m) => assert(ko(monName('mon_' + m.toLowerCase())), `한글: 몬스터 ${m}`)); });
    [...BOSSES, ...BOSS_ALT].forEach((b) => assert(ko(bossName(b.id)), `한글: 보스 ${b.id}`)); assert(ko(bossInfo(110).name) && ko(bossInfo(20).name), '한글: 보스 표시 이름(태고의·II)');
    for (const el in ELEMENTS) assert(ko(matName(el)) && ko(ELEMENTS[el].name), `한글: 속성·재료 ${el}`);
    for (const t in SUMMON.types) assert(ko(SUMMON.types[t].name), `한글: 소환 종류 ${t}`);
    for (const d of MISSIONS) { assert(ko(KO.missions[d.id]) && KO.missions[d.id].includes('{n}'), `한글: 미션 ${d.id}`); assert(!missionText(d).includes('{n}'), `미션 문구 숫자 채움 ${d.id}`); }
    for (const k of ['stage', 'chapter']) assert(ko(KO.ui[k](3, chapterName(0))), `한글: ${k} 문구`);
    for (const k of ['gold', 'gem', 'stone', 'levelUp', 'miss', 'lock', 'on', 'off', 'boss', 'atk', 'hp', 'isNew']) assert(ko(KO.ui[k]), `한글: UI ${k}`);
    assert(ko(BOSS_INTRO.bigText) && ko(BOSS_INTRO.smallText), '보스 경고 문구 한글(보스·소형 보스)');
    const names = [...Object.keys(SKILLS).map(skillName), ...Object.keys(PETS).map(petName), ...[...BOSSES, ...BOSS_ALT].map((b) => bossName(b.id)), ...KO.chapters, ...Object.values(KO.mons)]; eq(new Set(names).size, names.length, '한글: 스킬·펫·보스·챕터·몬스터 이름 중복 없음');
    // 탭 목록: 온라인 탭 없음, 아바타 탭(V), 미션은 탭 메뉴 밖
    eq(TABS.join(), '장비,스킬,펫,소환,아바타', '탭 목록'); eq(TAB_KEYS.join(), 'EKPUV'.split('').join(), '탭 단축키'); eq(MISSION_TAB, TABS.length, '미션 패널은 탭 메뉴 밖');
    assert(!TABS.some((t) => /길드|이벤트|랭킹|우편/.test(t)), '온라인 탭 없음'); eq(new Set([...TAB_KEYS, 'M', 'Q', 'A', 'B', 'G']).size, TAB_KEYS.length + 5, '단축키 겹침 없음');
    eq(HUD_RECTS.tabs[3] - HUD_RECTS.tabs[2], TABS.length * 48 + (TABS.length - 1) * 8, 'HUD 탭 메뉴 높이 = 탭 5개'); eq(HUD_RECTS.icons[3] - HUD_RECTS.icons[2], 48, 'HUD 왼쪽 열 = 미션 버튼 1개');
    // 아이콘 칸 매핑(items6-README: [0,1,2,3,4,5,5][g], 옛 items_* 폴백은 [0,0,1,1,2,3,3])
    eq(ITEM_CELL.join(), '0,1,2,3,4,5,5', '등급 → items6 칸 표'); for (let g = 0; g < GRADES.length; g++) eq(itemCell(g), [0, 1, 2, 3, 4, 5, 5][g], `아이콘 칸 ${GRADES[g]}`);
    eq(ITEM_TIER.join(), '0,0,1,1,2,3,3', '옛 4단계 폴백 표'); eq(itemTier(3), 1, '폴백: A → 옛 1칸'); eq(itemCell(99), 0, '모르는 등급 → 0칸');
    eq(GRADE_COLOR.length, GRADES.length, '등급 색 = 등급 수'); eq(new Set(GRADE_COLOR).size, GRADES.length, '등급 색은 모두 다름'); eq(GRADE_COLOR[0], '#6B7280', 'D 회색'); eq(GRADE_COLOR[1], '#38B764', 'C 초록'); eq(GRADE_COLOR[2], '#4FA7D8', 'B 하늘');
    assert(!gradeFrame(4, '', 32).includes('glow') && gradeFrame(5, '', 32).includes('glow') && gradeFrame(6, '', 32).includes('blink') && !gradeFrame(5, '', 32).includes('blink'), '발광: SS 이상, 깜빡임: SSS');
    eq(gradeIndex('ss'), 5, '스킬 등급 → 프레임 등급'); eq(gradeIndex('d'), 0, '펫 등급 → 프레임 등급');
    assert(!hasAsset('items_bow') && !hasAsset('items6_bow'), '테스트 중 시트는 숨김(시트 유무와 무관)');
    const ic = itemIcon('ring_S_2', 32); assert(ic.includes(GRADE_COLOR[4]) && ic.includes('<b>반지</b>'), '아이콘 시트 없으면 등급 프레임 + 부위 글자 폴백');
    assert(skillIcon('mossweave').includes(GRADE_COLOR[3]) && petIcon('tidewhisker').includes(GRADE_COLOR[3]), '스킬·펫도 같은 등급 프레임');
    assert(!itemIcon('bow_D_1').includes('<script') && gradeFrame(0, '', 8, '<x>').includes('&lt;x&gt;'), '폴백 글자 이스케이프'); }
  { // 일일 미션: 날짜 판정·진행·수령·초기화·시계 되돌리기·저장 검증·훅
    eq(dayKey(new Date(2026, 11, 4, 23, 59).getTime()), '2026-12-04', '날짜 키(로컬)'); eq(dayKey(new Date(2027, 0, 5, 0, 0).getTime()), '2027-01-05', '날짜 키 0 채움');
    eq(MISSIONS.length, 10, '미션 10개'); eq(new Set(MISSIONS.map((d) => d.id)).size, 10, '미션 id 중복 없음'); assert(MISSIONS.every((d) => d.need > 0 && Object.keys(d.reward).every((k) => ['gems', 'stones', 'gold'].includes(k))), '보상은 젬·강화석·골드');
    const s = newState(), T = new Date(2026, 11, 4, 12).getTime(), D = 864e5;
    assert(checkMissionDay(s, T) && s.missions.day === '2026-12-04', '첫 판정 = 오늘로 시작'); eq(checkMissionDay(s, T + 3600e3), false, '같은 날은 초기화 없음');
    bumpMission(s, 'kill', 99); eq(canClaimMission(s, 'kill'), false, '목표 전 수령 불가'); bumpMission(s, 'kill'); assert(canClaimMission(s, 'kill') && anyMissionReady(s), '목표 달성 → 수령 가능(배지)');
    bumpMission(s, 'kill', 50); eq(missionProgress(s, 'kill'), 100, '진행 표시는 목표에서 멈춤'); bumpMission(s, 'kill', -5); bumpMission(s, 'kill', NaN); eq(s.missions.prog.kill, 150, '음수·NaN 가산 무시');
    const g0 = s.cur.gems, r = claimMission(s, 'kill'); eq(r && r.gems, 20, '수령 보상'); eq(s.cur.gems, g0 + 20, '젬 지급'); eq(claimMission(s, 'kill'), null, '두 번 수령 불가'); eq(claimMission(s, 'nope'), null, '없는 미션 수령 불가');
    bumpMission(s, 'stage', 3); bumpMission(s, 'boss', 5); const st0 = s.cur.stones, all = claimAllMissions(s); eq(all.count, 2, '모두 받기 개수'); eq(s.cur.stones, st0 + 30, '모두 받기 강화석'); eq(all.gems, 20, '모두 받기 젬 합계'); eq(anyMissionReady(s), false, '다 받으면 배지 없음');
    s.lastSeen = T; assert(checkMissionDay(s, T + D), '다음 날 초기화'); eq(s.missions.day, '2026-12-05', '새 날짜'); eq(JSON.stringify(s.missions.prog) + JSON.stringify(s.missions.claimed), '{}{}', '초기화하면 진행·수령 비움');
    s.lastSeen = T + D; bumpMission(s, 'kill', 100); claimMission(s, 'kill');
    eq(checkMissionDay(s, T), false, '시계를 과거로 되돌려도 초기화 없음(lastSeen)'); eq(s.missions.claimed.kill, true, '되돌려도 수령 기록 유지');
    s.lastSeen = 0; eq(checkMissionDay(s, T - D), false, '미션 날짜보다 과거 날짜는 무시(lastSeen 없어도)'); eq(s.missions.day, '2026-12-05', '날짜가 뒤로 가지 않음');
    let resets = 0; for (let i = 0; i < 5; i++) { s.lastSeen = T + 2 * D; if (checkMissionDay(s, T + 2 * D)) resets++; if (checkMissionDay(s, T + D)) resets++; } eq(resets, 1, '앞→뒤 시계 반복해도 초기화 1번뿐');
    eq(JSON.stringify(deserialize(serialize(s)).missions), JSON.stringify(s.missions), '미션 저장 왕복');
    eq(deserialize(JSON.stringify({ ...newState(), missions: { day: 'x', prog: {}, claimed: {} } })).missions.day, '', '잘못된 날짜 → 빈 미션');
    eq(deserialize(JSON.stringify({ ...newState(), missions: [1] })).missions.day, '', '배열 미션 → 빈 미션');
    const b2 = deserialize(JSON.stringify({ ...newState(), missions: { day: '2026-12-04', prog: { kill: 'a', stage: -1, boss: 2.7, hack: 9 }, claimed: { kill: 1, stage: true, hack: true } } })).missions;
    assert(b2.prog.kill === undefined && b2.prog.stage === undefined && b2.prog.boss === 2 && !('hack' in b2.prog) && !b2.claimed.kill && b2.claimed.stage === true && !b2.claimed.hack, '미션 저장 값 검증·복구');
    const old = deserialize(JSON.stringify({ v: 0, hero: { level: 7 }, cur: { gold: 50 }, stage: { current: 5 } })); assert(old && old.missions && old.missions.day === '', '옛 저장(미션 없음) → 빈 미션, 세이브는 유지');
    // 훅: 기존 이벤트 지점에서 카운트
    const h = newState(), w = newWorld(); h.cur.stones = 1e6; h.cur.gold = 1e9; h.cur.gems = 1e6;
    enhance(h, 'bow_D_1'); eq(h.missions.prog.enhance, 1, '훅: 장비 강화'); summon(h, 'equip', 10, () => 0.1); eq(h.missions.prog.summon, 10, '훅: 소환 10회');
    h.skills.briar_volley.cards = 10; levelUpSkill(h, 'briar_volley'); eq(h.missions.prog.skillup, 1, '훅: 스킬 레벨업'); addXp(h, 1000); assert(h.missions.prog.levelup >= 1, '훅: 영웅 레벨업');
    killEnemy(h, w, { x: 0, y: 0, boss: false }); eq(h.missions.prog.kill, 1, '훅: 몬스터 처치'); assert(h.missions.prog.gold > 0, '훅: 골드 획득');
    h.stage.inBoss = true; killEnemy(h, w, { x: 0, y: 0, boss: true, size: 90 }); eq(h.missions.prog.boss, 1, '훅: 보스 처치'); eq(h.missions.prog.stage, 1, '훅: 스테이지 클리어');
    { const st0 = h.cur.stones; collectDrops(h, w); assert(h.cur.stones > st0, '훅: 강화석은 드랍으로 획득'); const l0 = h.missions.prog.loot || 0; spawnDrops(h, w, [{ kind: 'equip', key: 'ring_D_1', g: 0 }], 0, 0); collectDrops(h, w); eq(h.missions.prog.loot, l0 + 1, '훅: 장비 줍기'); }
    const w2 = newWorld(); h.weapon = 'dagger'; w2.noAutoSkill = true; w2.monsters.push({ x: w2.hero.x + 20, y: w2.hero.y, hp: 1e12, maxHp: 1e12, atk: 1, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0 });
    for (let i = 0; i < 20; i++) updateCombat(h, w2, 0.05, () => 0); assert(h.missions.prog.crit > 0, '훅: 치명타'); }

  { // ---- 7B: 소환 연출 ----
    const G = SUMMON_FX.grades, order = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
    eq(Object.keys(G).join(), order.join(), '소환 연출: 등급 표 D~SSS'); assert(order.every((g, i) => G[g].rank === i), '소환 연출: rank 순서');
    for (const k of ['dur', 'parts', 'rays', 'flash', 'shake', 'ring', 'vignette', 'glow']) assert(order.every((g, i) => i === 0 || G[g][k] >= G[order[i - 1]][k]), '소환 연출: 등급이 높을수록 ' + k + ' 같거나 큼');
    eq(G.D.dur, 1.2, '1회 D 약 1.2초'); eq(G.SSS.dur, 2.2, 'SSS 약 2.2초(가장 김)'); assert(['S', 'SS', 'SSS'].every((g) => G[g].pillar && G[g].flash > 0 && G[g].shake > 0 && G[g].blink && G[g].text.startsWith(g + '급')), 'S 이상: 빛기둥·플래시·진동·깜빡임·문구');
    assert(['D', 'C', 'B', 'A', 'S'].every((g) => !G[g].ring) && G.SS.ring >= 1 && G.SSS.ring > G.SS.ring && G.SS.vignette > 0, 'SS 이상만 네온 링·비네트');
    assert(['D', 'C'].every((g) => !G[g].pillar && !G[g].rays && !G[g].flash), 'D·C 약한 반짝임');
    eq(summonFxOf('ss'), G.SS, '스킬 소문자 등급 → 표'); eq(summonFxOf('a'), G.A, '펫 등급 → 표'); eq(summonFxOf('??'), G.D, '모르는 등급 → D');
    const SAT = new Set([...Object.values(SUMMON.types).flatMap((t) => t.grades.map((g) => g.toUpperCase()))]); assert([...SAT].every((g) => G[g]), '모든 소환 등급이 표에 있음');
    const p1 = revealPlan(['D']); assert(Math.abs(p1.total - 1.2) < 1e-9, '1회 D 총 1.2초'); eq(p1.burstAt, SUMMON_FX.gather, '1회 개봉 = 대기 뒤'); assert(p1.flipAt[0] > p1.burstAt && p1.flipAt[0] < p1.total, '1회 공개는 개봉 뒤');
    assert(Math.abs(revealPlan(['sss']).total - 2.2) < 1e-9, '1회 SSS 2.2초');
    const g10 = ['D', 'C', 'S', 'D', 'B', 'D', 'SS', 'C', 'D', 'A'], p10 = revealPlan(g10);
    eq(p10.top, 6, '10회: 가장 높은 등급(SS)이 강조'); eq(p10.order[9], 6, '10회: 강조 카드가 마지막 공개'); eq(p10.order.length, 10, '10회: 10장 모두 공개');
    assert(p10.order.every((i, k) => k === 0 || G[g10[p10.order[k - 1]].toUpperCase()].rank <= G[g10[i].toUpperCase()].rank), '10회: 낮은 등급부터 공개');
    const fl = p10.order.slice(0, 9).map((i) => p10.flipAt[i]); assert(fl.every((t, k) => k === 0 || Math.abs(t - fl[k - 1] - SUMMON_FX.perCard) < 1e-9), '10회: 카드당 0.25초 간격');
    assert(Math.abs(p10.burstAt - (SUMMON_FX.gather + 9 * SUMMON_FX.perCard)) < 1e-9 && Math.abs(p10.total - (p10.burstAt + G.SS.dur - SUMMON_FX.gather)) < 1e-9, '10회: 총 시간 = 대기 + 9장 + 강조 등급 길이');
    eq(revealPlan(['D', 'D', 'D']).top, 2, '같은 등급이면 뒤쪽 칸 강조');
    const r10 = cardRects(10); assert(r10.every((r) => r.x >= 0 && r.x + r.w <= W && r.y >= 48 && r.y + r.h <= H - 30), '카드 10장 화면 안'); assert(r10.every((a, i) => r10.every((b, j) => i === j || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)), '카드 겹침 없음');
    const res = g10.map((g) => ({ grade: g, name: 'x', isNew: false }));
    { const f = newSummonFx(res, () => 0.5); let n = 0; while (!stepSummonFx(f, 1 / 30) && n < 400) n++; assert(f.flipped.every(Boolean), '진행: 끝나면 전부 공개'); assert(Math.abs(n / 30 - p10.total) < 0.1, '진행: 계획 시간대로 끝남'); assert(f.parts.length <= SUMMON_FX.maxParts, '입자 상한'); }
    { const f = newSummonFx(res); stepSummonFx(f, 0.1); eq(summonFxDone(f), false, '건너뛰기 전: 진행 중'); skipSummonFx(f); assert(summonFxDone(f) && f.parts.length === 0, '건너뛰기: 즉시 끝'); }
    { const w = newWorld(); let done = 0; startSummonFx(w, res, () => done++); assert(w.summonFx, '시작: world.summonFx'); stepOverlay(w, 0.1); eq(done, 0, '진행 중엔 닫히지 않음'); eq(summonFxInput(w.summonFx), 'skip', '공개 중 입력 = 건너뛰기');
      skipSummonFx(w.summonFx); stepOverlay(w, 0.016); assert(w.summonFx && w.summonFx.flipped.every(Boolean), '건너뛰기: 카드 전부 공개된 채 유지(목록 팝업 없음)'); eq(done, 0, '건너뛰어도 바로 닫지 않음'); eq(summonFxInput(w.summonFx), 'close', '공개 끝 입력 = 닫기');
      for (let i = 0; i < 100; i++) stepOverlay(w, 0.1); assert(w.summonFx, '공개 끝나도 카드 유지(10초)'); endSummonFx(w); eq(done, 1, '닫으면 onDone 1번'); eq(w.summonFx, null, '닫으면 상태 비움');
      startSummonFx(w, [{ grade: 'SSS', name: 'x' }], () => done++); for (let i = 0; i < 200; i++) stepOverlay(w, 0.02); assert(w.summonFx && summonFxDone(w.summonFx), 'SSS 끝까지 재생 → 카드 유지'); assert(w.shake !== undefined, '흔들림 필드 존재');
      endSummonFx(w); eq(done, 2, '닫기 → onDone'); endSummonFx(w); eq(done, 2, '없을 때 endSummonFx는 무시');
      SUMMON_FX.enabled = false; startSummonFx(w, res, () => done++); eq(done, 3, '연출 끄기: 바로 끝'); eq(w.summonFx, null, '연출 끄기: 상태 없음'); SUMMON_FX.enabled = true; }
    { const f = newSummonFx([{ grade: 'SSS' }]); f.t = f.plan.burstAt + 0.05; assert(Math.hypot(summonShake(f).x, summonShake(f).y) > 0 && Math.abs(summonShake(f).x) <= G.SSS.shake, 'SSS 진동 진폭 이내'); f.t = f.plan.burstAt + 1; eq(summonShake(f).x, 0, '진동 끝');
      const d = newSummonFx([{ grade: 'D' }]); d.t = d.plan.burstAt + 0.05; eq(summonShake(d).x, 0, 'D는 진동 없음'); }
    { const s = newState(); s.cur.gems = 1000; const before = JSON.stringify(s); const a = summon(s, 'equip', 10, () => 0.3); const s2 = JSON.parse(before); const b = summon(s2, 'equip', 10, () => 0.3); eq(JSON.stringify(a), JSON.stringify(b), '소환 결과·차감은 연출과 무관(같은 rng 같은 결과)'); eq(s.cur.gems, 700, '10회 차감 300'); }
  }
  { // ---- 7B: 스킬 진동·글로우·품질 ----
    const ids = Object.keys(SKILLS).filter((id) => SKILLS[id].kind !== 'passive');
    assert(ids.every((id) => skillShake(id) && skillShake(id).amp > 0 && skillShake(id).amp <= SHAKE.max && skillShake(id).dur <= SHAKE.maxDur), '스킬 8종 진동 표·상한');
    assert(skillShake('bramble_whirl').amp > skillShake('briar_volley').amp && skillShake('gale_rain').amp > skillShake('fern_flurry').amp, '큰 스킬일수록 강하게'); eq(skillShake('keen_fletching'), null, '패시브 진동 없음');
    { const w = newWorld(); startShake(w, 99, 9); assert(w.shake.amp === SHAKE.max && w.shake.dur === SHAKE.maxDur, '흔들림 상한으로 자름'); }
    { const w = newWorld(); eq(hurtShake(w), true, '피격 진동'); eq(w.shake.amp, SHAKE.hurt.amp, '피격 진폭'); SHAKE.hurt.on = false; const w2 = newWorld(); eq(hurtShake(w2), false, '피격 진동 끄기'); SHAKE.hurt.on = true; }
    assert(ids.every((id) => SKILL_FX.glow[id] && /^#/.test(SKILL_FX.glow[id].color)), '스킬 8종 글로우 색'); eq(SKILL_FX.neonIds.slice().sort().join(), 'bramble_whirl,gale_rain,star_fall,storm_eye,thorn_pierce', '네온: 큰 스킬 5종(10A 별똥 낙하·폭풍 소용돌이 추가)');
    const q = { level: 'high', avg: 16 }; for (let i = 0; i < 200; i++) stepQuality(q, 16.7); eq(q.level, 'high', '품질: 60fps high 유지');
    for (let i = 0; i < 200; i++) stepQuality(q, 40); eq(q.level, 'low', '품질: 느려지면 low'); for (let i = 0; i < 3; i++) stepQuality(q, 16); eq(q.level, 'low', '품질: 잠깐 빨라져도 유지(떨림 방지)');
    for (let i = 0; i < 200; i++) stepQuality(q, 16); eq(q.level, 'high', '품질: 회복하면 high'); stepQuality(q, 1e6); assert(q.avg < 30, '품질: 큰 프레임 간격은 100ms로 자름');
    eq(blurOn({ level: 'low' }), false, 'low: blur 끔'); eq(trailOn({ level: 'low' }), false, 'low: 잔상 끔'); eq(blurOn({ level: 'high' }), false, 'high: blur도 끔(12/05 도트화 기본값 SKILL_FX.blur=false)'); SKILL_FX.blur = true; eq(blurOn({ level: 'high' }), true, 'blur 플래그 켜면 high에서 켜짐'); SKILL_FX.blur = false;
    SKILL_FX.blur = false; eq(blurOn({ level: 'high' }), false, 'SKILL_FX.blur=false'); SKILL_FX.blur = true; SKILL_FX.trail = false; eq(trailOn({ level: 'high' }), false, 'SKILL_FX.trail=false'); SKILL_FX.trail = true;
    const L = Array.from({ length: 10 }, () => ({ id: 'fx_skill_gale_rain' })).concat([{ id: 'fx_hit' }]), ps = fxPasses(L, { level: 'high' });
    eq(ps.filter((p) => p.blur).length, SKILL_FX.maxBlur, 'blur 동시 상한'); eq(ps.filter((p) => p.neon).length, SKILL_FX.maxNeon, '네온 동시 상한'); assert(!ps[10].blur && !ps[10].neon, '스킬 아닌 시트는 글로우 없음');
    eq(fxPasses(L, { level: 'low' }).filter((p) => p.blur).length, 0, 'low: blur 0'); SKILL_FX.neon = false; eq(fxPasses(L, { level: 'high' }).filter((p) => p.neon).length, 0, 'SKILL_FX.neon=false'); SKILL_FX.neon = true;
    eq(edgeAlpha(null), 0, '가장자리 플래시 없음 0'); const e = { t: 0.05, dur: 0.3 }; assert(edgeAlpha(e) > 0 && edgeAlpha(e) <= SKILL_FX.edge.alpha, '가장자리 플래시 상한'); e.t = 0.3; eq(edgeAlpha(e), 0, '가장자리 플래시 끝');
    const gh = trailGhosts(0, 0, 100, 0); eq(gh.length, SKILL_FX.trailFx.n, '잔상 개수'); assert(gh[0].x === 0 && gh.every((g, i) => i === 0 || (g.x > gh[i - 1].x && g.a > gh[i - 1].a)), '잔상: 출발 → 도착, 앞쪽이 진함');
    { const s = newState(), w = newWorld(); w.noAutoSkill = true; s.weapon = 'dagger'; s.skills.shadestep = { level: 1, cards: 0 }; w.hero.atkTimer = 99; w.monsters.push({ x: w.hero.x + 200, y: w.hero.y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false });
      FX_QUALITY.level = 'high'; castSkill(s, w, 'shadestep', () => 0); assert(w.trail && w.trail.x0 !== w.trail.x1, '그늘 걸음: 이동 잔상'); assert(w.edge && w.edge.color === SKILL_FX.glow.shadestep.color, '시전 가장자리 플래시');
      updateCombat(s, w, SKILL_FX.trailFx.life + 0.01, () => 0); eq(w.trail, null, '잔상 수명 끝'); }
    { const s = newState(), w = newWorld(); w.noAutoSkill = true; s.skills.gale_rain = { level: 1, cards: 0 }; w.hero.atkTimer = 99; w.monsters.push({ x: w.hero.x + 100, y: w.hero.y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false });
      castSkill(s, w, 'gale_rain', () => 0); assert(w.fx.some((f) => f.neon && f.grow), '돌풍의 비: 네온 링'); SKILL_FX.neon = false; w.cooldowns = {}; w.fx = []; castSkill(s, w, 'gale_rain', () => 0); assert(!w.fx.some((f) => f.neon), '네온 끄기'); SKILL_FX.neon = true; }
  }
  { // ---- 7B: 스테이지별 맵 ----
    eq(stageKey(1), 1, '스테이지 키 1'); eq(stageKey(100), 100, '키 100'); eq(stageKey(101), 1, '101 → 1 반복'); eq(stageKey(250), 50, '250 → 50'); eq(stageSeed(101), stageSeed(1), '100 이후 반복 시드'); assert(stageSeed(1) !== stageSeed(2), '스테이지마다 시드 다름');
    for (const s of [10, 20, 30, 100, 110]) eq(isArenaStage(s), isBoss(s), '아레나 = 대보스 ' + s); for (const s of [1, 9, 11, 21]) eq(isArenaStage(s), false, '아레나 아님 ' + s);
    for (const s of [1, 20, 21, 40, 41, 100]) eq(stageLayout(s).ch, chapterOf(s), '맵 챕터 = 스테이지 챕터 ' + s);
    eq(stageLayout(1).local, 1, '챕터 안 번호 1'); eq(stageLayout(20).local, 20, '챕터 안 번호 20'); eq(stageLayout(21).local, 1, '21 = 2장 1');
    eq(stageTint(1).mode, 'light', '챕터 시작은 밝게'); eq(stageTint(20).mode, 'dark', '챕터 끝은 어둡게'); assert(Math.abs(stageTint(1).alpha - MAP.blockTint[0].alpha[0]) < 1e-9 && Math.abs(stageTint(20).alpha - MAP.blockTint[1].alpha[1]) < 1e-9, '색조 양 끝 = 블록 표 설정값');
    { let prev = -1, mono = true; for (let l = 1; l <= 20; l++) { const t = stageTint(l), v = t.mode === 'light' ? -t.alpha : t.alpha; if (v < prev - 1e-9) mono = false; prev = v; } assert(mono, '색조: 진행할수록 어두워짐(단조)'); }
    const cells = [{ name: 'tree', x: 0, y: 0, w: 51, h: 52, kind: 'big' }, { name: 'rock', x: 51, y: 20, w: 38, h: 31, kind: 'big' }, { name: 'flower', x: 0, y: 60, w: 24, h: 17, kind: 'small' }, { name: 'bush', x: 24, y: 60, w: 30, h: 20, kind: 'small' }];
    const ov = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2], hud = Object.entries(HUD_RECTS).filter(([k]) => k !== 'top' && k !== 'boss').map(([, r]) => r);
    const sig = (s) => JSON.stringify(propsForStage(s, cells));
    for (const st of [1, 2, 3, 10, 20, 21, 55, 100]) {
      const L = stageLayout(st), ps = propsForStage(st, cells), Z = HERO_ZONE, c = L.clearing;
      assert(c[0] <= Z.x0 - MAP.clearing.pad && c[1] >= Z.x1 + MAP.clearing.pad && c[2] <= Z.y0 - MAP.clearing.pad && c[3] >= Z.y1 + MAP.clearing.pad, '빈터 ⊇ 영웅 반경+여백 ' + st);
      assert(c[0] >= 60 && c[1] <= W - 60, '빈터가 가장자리 띠를 남김 ' + st);
      let ok = true, why = '';
      for (const p of ps) { const fw = Math.min(p.w * 0.6, 44), foot = [p.x - fw / 2, p.x + fw / 2, p.y - 6, p.y + 6];
        if (ov(foot, c)) { ok = false; why = '빈터'; } if (blocked(p.x, p.y, fw, p.w, p.h, p.band)) { ok = false; why = 'blocked'; }
        if (p.band !== 'top' && hud.some((r) => ov([p.x - p.w / 2, p.x + p.w / 2, p.y - p.h, p.y], r))) { ok = false; why = 'HUD'; } }
      assert(ok, '스테이지 ' + st + ' 비겹침 규칙 ' + why); assert(ps.filter((p) => p.kind === 'big').length >= 3, '스테이지 ' + st + ' 큰 소품 3개 이상');
      eq(sig(st), JSON.stringify(placeProps(L.ch, cells, L.seed, L)), '스테이지 ' + st + ' 재현(캐시 = 재계산)');
    }
    assert(sig(1) !== sig(2) && sig(2) !== sig(3) && sig(1) !== sig(3), '같은 챕터 스테이지 1·2·3 배치가 다름'); eq(sig(101), sig(1), '101 = 1 배치');
    const a = stageLayout(10), n = stageLayout(11); assert(a.arena && (a.clearing[3] - a.clearing[2]) > (n.clearing[3] - n.clearing[2]) + 60, '아레나: 빈터가 더 큼'); assert(a.density < n.density || a.density <= MAP.density[1] * MAP.arena.smallMul, '아레나: 작은 소품 적음');
    const small = (s) => propsForStage(s, cells).filter((p) => p.kind === 'small').length; assert(small(10) <= small(9) + 1 && small(20) <= small(19) + 1, '아레나: 작은 소품 수 적거나 비슷');
    assert(new Set([1, 2, 3, 4, 5, 6].map((s) => Math.round(stageLayout(s).clearing[1] - stageLayout(s).clearing[0]))).size >= 4, '빈터 가로 크기가 스테이지마다 다름');
    const w = newWorld(); queueStageBanner(w, 2, 1, 'x', false); assert(w.mapFade && w.mapFade.dur === MAP.stageFade.dur, '같은 챕터: 맵 페이드 0.4초'); eq(fadeAlpha(w.mapFade), MAP.stageFade.alpha, '페이드 시작 알파');
    stepOverlay(w, 0.2); assert(fadeAlpha(w.mapFade) < MAP.stageFade.alpha && fadeAlpha(w.mapFade) > 0, '페이드 진행'); stepOverlay(w, 0.25); eq(w.mapFade, null, '페이드 끝');
    const w2 = newWorld(); queueStageBanner(w2, 21, 2, 'x', true); eq(w2.mapFade, null, '챕터 변경은 페이드 대신 흰 플래시');
  }
  { // ---- 재개 3번: 10스테이지 구간(블록) 몬스터 구성·엘리트·구간 전환·맵 변화 폭 ----
    const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
    // 블록 번호
    eq(blockOf(1), 0, '블록: 1 → 0'); eq(blockOf(10), 0, '블록: 10 → 0'); eq(blockOf(11), 1, '블록: 11 → 1'); eq(blockOf(100), 9, '블록: 100 → 9'); eq(blockOf(101), 0, '블록: 101 → 0 반복'); eq(blockOf(215), 1, '블록: 215 → 1'); eq(blockNo(31), 4, '구간 번호 31 → 4');
    // BLOCK_COMP 표
    const ORDER = ['puffcap', 'burrbit', 'cindertot', 'ashwing', 'twiglet', 'barkbeetle', 'glubby', 'reedsnap', 'murkshroom', 'duskmoth'];
    const NEW_MONS = ['budsnail', 'slagmole', 'pinecurl', 'lilytoad', 'glintcrab', 'runepebble'];                        // 12/05 콘텐츠 추가(CONTENT-ADD.md 2절)
    eq(BLOCK_COMP.length, 10, 'BLOCK_COMP 10블록'); eq(BLOCK_COMP.map((b) => b.main).join(), ORDER.join(), 'BLOCK_COMP 주력 = 기존 10종 순서');
    BLOCK_COMP.forEach((b, i) => {
      eq(b.mix.reduce((a, [, w]) => a + w, 0), 100, `BLOCK_COMP 가중치 합 100: 블록 ${i + 1}`);
      const top = b.mix.reduce((x, y) => (y[1] > x[1] ? y : x)); eq(top[0], b.main, `블록 ${i + 1} 주력 = 최대 가중치`); assert(top[1] >= 55, `블록 ${i + 1} 주력 55% 이상(12/05 새 몬스터 10~15 몫)`);
      assert(b.mix.every(([id, w]) => (ORDER.includes(id) || NEW_MONS.includes(id)) && w > 0 && KO.mons[id]), `블록 ${i + 1}: 기존 10종 + 새 6종만·한글 이름 있음`); eq(new Set(b.mix.map(([id]) => id)).size, b.mix.length, `블록 ${i + 1}: 중복 없음`);
      assert(b.max >= 3 && b.max <= 5 && b.gap >= 0.6 && b.gap <= 1 && b.spd >= 0.8 && b.spd <= 1.25, `블록 ${i + 1}: 동시 수·간격·속도 범위`);
      if (i) assert(b.mix.some(([id, w]) => id === BLOCK_COMP[i - 1].main && w === 20), `블록 ${i + 1}: 직전 블록 주력 20`);
    });
    for (let i = 1; i < 10; i++) assert(BLOCK_COMP[i].max >= BLOCK_COMP[0].max, `블록 ${i + 1}: 동시 수 ≥ 블록 1`);
    // 새 몬스터 6종: 각자 권장 챕터 블록에 들어 있음(룬조약돌 = 5챕터 후반 블록 10만), 시트 3종(대기·걷기·공격)은 도트 대응표 새 id
    { const inBlocks = (id) => BLOCK_COMP.flatMap((b, i) => (b.mix.some(([m]) => m === id) ? [i] : []));
      [[0, [0, 1]], [1, [2, 3]], [2, [4, 5]], [3, [6, 7]], [4, [8, 9]]].forEach(([k, bs]) => eq(inBlocks(NEW_MONS[k]).join(), bs.join(), `새 몬스터 ${NEW_MONS[k]}: 챕터 ${k + 1} 두 블록`));
      eq(inBlocks('runepebble').join(), '9', '룬조약돌: 5챕터 후반(블록 10)만');
      const mm = readJson2('design/export/pixel/MANIFEST-MAP.json'); for (const id of NEW_MONS) for (const suf of ['', '_walk', '_atk']) assert(mm?._new_ids?.['mon_' + id + suf], `새 몬스터 시트: mon_${id}${suf}`); }
    assert(BLOCK_COMP[3].spd > 1.1 && BLOCK_COMP[9].spd > 1.1, '날개 몬스터 블록(잿날개·땅거미나방)은 빠름'); assert(BLOCK_COMP[8].max > BLOCK_COMP[0].max, '뒤 블록일수록 동시 수 +');
    // 가중치 추첨(격자 rng): 비율 = 표
    for (const s of [5, 15, 45, 95]) { const cnt = {}; for (let i = 0; i < 1000; i++) { const id = pickMonster(s, () => (i + 0.5) / 1000); cnt[id] = (cnt[id] || 0) + 1; }
      for (const [id, w] of blockComp(s).mix) assert(Math.abs((cnt['mon_' + id] || 0) / 10 - w) <= 0.2, `추첨 비율 = 표: 스테이지 ${s} ${id}`); }
    eq(pickMonster(15, () => 0), 'mon_burrbit', '스테이지 15 rng 0 → 주력 까끌토끼'); eq(pickMonster(95, () => 0.99), 'mon_glintcrab', '스테이지 95 rng 끝 → 표 마지막(수정집게)'); eq(blockMainName(11), '까끌토끼', '구간 2 주력 한글 이름');
    // 엘리트 규칙
    eq(eliteAllowed(20), false, '엘리트: 블록 2(20)는 없음'); eq(eliteAllowed(21), true, '엘리트: 블록 3(21)부터'); eq(eliteAllowed(101), false, '엘리트: 101 = 블록 1 반복');
    eq(rollElite(25, () => ELITE.chance - 0.01), true, '엘리트: 확률 안'); eq(rollElite(25, () => ELITE.chance + 0.01), false, '엘리트: 확률 밖'); eq(rollElite(25, () => 0, ELITE.maxAlive), false, '엘리트: 동시 상한');
    eq(ELITE.chance, 0.1, '엘리트 확률 10%'); eq(ELITE.hp, 2.5, '엘리트 HP ×2.5'); eq(ELITE.gold, 3, '엘리트 골드 ×3'); eq(ELITE.scale, 1.25, '엘리트 크기 ×1.25');
    eq(killReward(25, true).gold, killReward(25).gold * 3, 'killReward 엘리트 골드 ×3'); eq(killReward(25, true).stones, killReward(25).stones, '엘리트 강화석 그대로'); eq(killReward(25, true).xp, killReward(25).xp, '엘리트 XP 그대로');
    { let hits = 0; for (let i = 0; i < 1000; i++) if (rollElite(35, () => (i + 0.5) / 1000)) hits++; eq(hits, 100, '엘리트: 1000번 중 100번(10%)'); }
    const mkS = (cur, best = cur) => { const s = newState(), w = newWorld(); s.stage.current = cur; s.stage.best = best; s.autoBoss = true; return { s, w }; };
    { const { s, w } = mkS(25); w.spawnTimer = 0; updateStage(s, w, 0.01, () => 0.01); const m = w.monsters[0];
      assert(m && m.elite, '스폰: 블록 3 rng 주입 → 엘리트'); eq(m.maxHp, monsterHp(25) * ELITE.hp, '엘리트 HP = monsterHp × 2.5'); eq(m.id, 'mon_cindertot', '스폰: 블록 3 주력 불씨동이'); eq(m.spd, BLOCK_COMP[2].spd, '스폰: 블록 속도 배율');
      eq(monSize(m), SIZE.monster * ELITE.scale, '엘리트 표시 크기 ×1.25'); eq(monSize({}), SIZE.monster, '일반 표시 크기');
      const g0 = s.cur.gold; killEnemy(s, w, m); eq(s.cur.gold - g0, killReward(25).gold * ELITE.gold, '엘리트 처치 골드 ×3'); assert(w.shake && w.shake.amp > 0, '엘리트 처치: 화면 진동'); }
    { const { s, w } = mkS(5); w.spawnTimer = 0; updateStage(s, w, 0.01, () => 0.01); assert(w.monsters[0] && !w.monsters[0].elite, '블록 1: rng 0.01이어도 엘리트 없음'); eq(w.monsters[0].maxHp, monsterHp(5), '일반 HP'); }
    { const { s, w } = mkS(25, 40); w.spawnTimer = 0; updateStage(s, w, 0.01, () => 0.01); assert(isFarm(s) && w.monsters[0].elite, '반복 사냥에서도 엘리트'); }
    { const { s, w } = mkS(35); for (let i = 0; i < 20; i++) { w.spawnTimer = 0; updateStage(s, w, 0.01, () => 0.01); } eq(w.monsters.filter((m) => m.elite).length, ELITE.maxAlive, '엘리트 동시 상한 유지'); }
    { const { s, w } = mkS(85); for (let i = 0; i < 20; i++) { w.spawnTimer = 0; updateStage(s, w, 0.01, () => 0.5); } eq(w.monsters.length, BLOCK_COMP[8].max, '블록 9 동시 5마리'); const w2 = newWorld(); updateStage(s, w2, 0.01, () => 0.5); eq(w2.spawnTimer, BLOCK_COMP[8].gap, '블록 9 스폰 간격'); }
    { const { s, w } = mkS(5); for (let i = 0; i < 20; i++) { w.spawnTimer = 0; updateStage(s, w, 0.01, () => 0.5); } eq(w.monsters.length, 3, '블록 1 동시 3마리(기존)'); }
    { const s = newState(), w = newWorld(); w.noAutoSkill = true; w.hero.atkTimer = 99; const y = w.hero.y - 200; w.monsters.push({ x: w.hero.x, y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, id: 'mon_ashwing', spd: 1.2, atkTimer: 99, flash: 0, boss: false }, { x: w.hero.x + 1, y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false });
      updateCombat(s, w, 0.1, () => 0.99); assert(near(y - w.monsters[0].y, 1.2 * (y - w.monsters[1].y), 0.2), '이동 속도 = MON.speed × 블록 배율'); }
    // ---- 12/05 대보스 변형 풀(BOSS_ALT): 100스테이지 안 등장·챕터 보스 유지·결정성·스폰·패턴 ----
    { const big = Array.from({ length: 10 }, (_, i) => (i + 1) * 10), ids = big.map((s) => bossInfo(s).id);
      for (const b of BOSS_ALT) { assert(ids.includes(b.id), `보스 풀: ${b.id} 100스테이지 안 등장 (${ids.join(',')})`); assert(b.chapters.every((c) => c >= 0 && c < BOSSES.length), `보스 풀: ${b.id} 챕터 범위`); }
      for (let c = 0; c < BOSSES.length; c++) assert(ids.slice(c * 2, c * 2 + 2).includes(BOSSES[c].id), `보스 풀: 챕터 ${c + 1} 고유 보스 1번 이상 유지`);
      for (const s of [5, 45, 99]) eq(bossInfo(s).id, BOSSES[chapterOf(s)].id, `보스 풀: 소형 보스(${s})는 챕터 보스`);
      const seeds = new Set(); for (let seed = 1; seed <= 40; seed++) seeds.add(big.map((s) => bossDef(s, seed).id).join()); assert(seeds.size > 1, '보스 풀: 시드가 바뀌면 교체 자리도 바뀜');
      for (const b of BOSS_ALT) { const st = big.find((s) => bossInfo(s).id === b.id), S = newState(), Wd = newWorld(); S.stage.current = st; S.stage.best = st; S.stage.inBoss = true; updateStage(S, Wd, 0.1);
        assert(Wd.boss && Wd.boss.id === b.id && Wd.boss.pattern === b.pattern && Wd.boss.size === SIZE.boss && Wd.boss.maxHp === monsterHp(st) * bossMult(st), `보스 풀: ${b.id} 스폰(스테이지 ${st}, 패턴 ${b.pattern}, HP 규칙 같음)`); } }
    { const mk = (id) => { const S = newState(), Wd = newWorld(); Wd.noAutoSkill = true; Wd.hero.atkTimer = 99; Wd.boss = { x: Wd.hero.x + 150, y: Wd.hero.y, hp: 1e12, maxHp: 1e12, atk: 10, eva: 0, size: SIZE.boss, id, name: id, pattern: BOSS_ALT.find((b) => b.id === id)?.pattern || null, atkTimer: 99, patTimer: 0, pat: 1, flash: 0, boss: true }; return { S, Wd }; };
      { const { S, Wd } = mk('boss_runemane'); updateCombat(S, Wd, 0.01, () => 0.99); const rt = Wd.telegraphs.find((t) => t.rune); assert(rt && !Wd.projectiles.some((p) => p.team === 'enemy') && Math.hypot(rt.x - Wd.hero.x, rt.y - Wd.hero.y) < 1 && Math.hypot(Wd.boss.x - Wd.hero.x, Wd.boss.y - Wd.hero.y) > BOSS.slamR, '룬갈기 수호수: 탄환 대신 멀리서도 발밑 룬 각인(예고 원)'); }
      { const { S, Wd } = mk('boss_mossback'); updateCombat(S, Wd, 0.01, () => 0.99); eq(Wd.projectiles.filter((p) => p.team === 'enemy').length, 1, '기존 보스: 탄환 1발(그대로)'); }
      { const { S, Wd } = mk('boss_rimetusk'), x0 = Wd.boss.x; updateCombat(S, Wd, 0.01, () => 0.99); assert(Wd.boss.charge && !Wd.projectiles.some((p) => p.team === 'enemy'), '서리엄니: 탄환 대신 돌진 시작');
        for (let i = 0; i < 60 && Wd.boss.charge; i++) updateCombat(S, Wd, 0.02, () => 0.99);
        assert(Wd.boss.x < x0 - 50, '서리엄니: Rine 쪽으로 돌진 이동'); const ice = Wd.telegraphs.find((t) => t.ice); assert(ice && ice.r === BOSS_ALT[1].ice.r, '서리엄니: 돌진 끝 → 얼음 장판');
        const S2 = newState(), W2 = newWorld(); W2.noAutoSkill = true; W2.hero.atkTimer = 99; syncHeroHp(S2, W2); W2.telegraphs.push({ ...ice, x: W2.hero.x, y: W2.hero.y, tickT: 0.01 }); const hp0 = W2.hero.hp; updateCombat(S2, W2, 0.02, () => 0.99); eq(W2.hero.hp, hp0, '얼음 장판(dps 0): 피해 없음·감속만');
        for (let i = 0; i < 200; i++) updateCombat(S2, W2, 0.02, () => 0.99); assert(!W2.telegraphs.some((t) => t.ice), '얼음 장판: 지속 시간 뒤 사라짐(폭발 없음)'); } }
    // 이름표
    eq(labelAlpha(0), 1, '이름표: 등장 직후 보임'); eq(labelAlpha(MON_LABEL.showSec + MON_LABEL.fadeSec + 0.01), 0, '이름표: 시간이 지나면 사라짐'); assert(labelAlpha(MON_LABEL.showSec + MON_LABEL.fadeSec / 2) > 0 && labelAlpha(MON_LABEL.showSec + MON_LABEL.fadeSec / 2) < 1, '이름표: 페이드'); eq(labelAlpha(999, true), 1, '이름표: 엘리트는 항상');
    eq(monLabel('mon_puffcap'), '솜갓버섯', '이름표 한글'); eq(monLabel('mon_puffcap', true), '정예 솜갓버섯', '엘리트 이름 "정예 " 접두'); assert(MON_LABEL.size <= 11, '이름표 글자 작게');
    // 구간 전환 판정·배너
    eq(blockChanged(10, 11), true, '구간 전환 10→11'); eq(blockChanged(11, 12), false, '같은 구간 11→12'); eq(blockChanged(20, 21), true, '20→21도 구간 전환(챕터 배너 우선)'); eq(blockChanged(100, 101), true, '100→101 구간 1로');
    { const { s, w } = mkS(10); s.stage.inBoss = true; updateStage(s, w, 0.1); killEnemy(s, w, w.boss); eq(w.banners.length, 1, '10→11 배너 1개'); eq(w.banners[0].kind, 'block', '10→11 구간 배너'); eq(w.banners[0].text, '구간 2 · 까끌토끼 서식지', '구간 배너 문구');
      eq(w.banners[0].dur, BLOCK_BANNER.dur, '구간 배너 1.5초'); assert(w.mapFade && w.mapFade.dur === MAP.blockFade.dur && fadeAlpha(w.mapFade) === MAP.blockFade.alpha, '구간 전환: 긴 맵 페이드'); }
    { const { s, w } = mkS(20); s.stage.inBoss = true; updateStage(s, w, 0.1); killEnemy(s, w, w.boss); eq(w.banners.map((b) => b.kind).join(), 'chapter', '20→21: 챕터 배너만(구간 배너 없음)'); }
    { const { s, w } = mkS(11); s.stage.inBoss = true; updateStage(s, w, 0.1); killEnemy(s, w, w.boss); eq(w.banners[0].kind, 'stage', '11→12 스테이지 배너'); eq(w.mapFade.alpha, undefined, '스테이지 페이드는 기본'); }
    { const { s, w } = mkS(25, 60); selectStage(s, w, 31); eq(w.banners[0].text, '구간 4 · 잿날개 서식지', '스테이지 선택 25→31: 구간 배너'); }
    eq(pickBanner([makeBanner('stage', 'a'), makeBanner('block', 'b'), makeBanner('chapter', 'c')], false), 2, '배너 우선: 챕터'); eq(pickBanner([makeBanner('stage', 'a'), makeBanner('block', 'b')], false), 1, '배너 우선: 구간 > 스테이지');
    assert(bannerLeft(BLOCK_BANNER.w) >= BANNER_SAFE_X && bannerLeft(BLOCK_BANNER.w) + BLOCK_BANNER.w <= W, '구간 배너 화면 안·아이콘 열 밖');
    // 맵: 블록 분위기
    eq(depthOf(10), 0, '챕터 안 1~10 = 입구'); eq(depthOf(11), 1, '11~20 = 깊은 곳'); eq(stageLayout(31).depth, 1, '스테이지 31 = 2장 깊은 곳');
    eq(stageTint(10).mode, 'light', '입구 끝까지 흰빛'); eq(stageTint(11).mode, 'dark', '11부터 어둠(색조 확 바뀜)'); assert(stageTint(11).alpha >= 0.15, '깊은 곳 색조 진함');
    assert(MAP.blockTint[1].vig > MAP.blockTint[0].vig * 1.5, '깊은 곳 비네트 1.5배 이상'); assert(near(MAP.blockProps[1].small / MAP.blockProps[0].small, 1.4), '깊은 곳 작은 소품 +40%'); assert(MAP.blockProps[1].big > MAP.blockProps[0].big, '깊은 곳 큰 소품 +'); assert(MAP.blockProps[0].bias * MAP.blockProps[1].bias < 0, '종류 비율 반전(bias 부호 반대)');
    const cells = [{ name: 'tree', x: 0, y: 0, w: 51, h: 52, kind: 'big' }, { name: 'stump', x: 51, y: 0, w: 30, h: 40, kind: 'big' }, { name: 'rock', x: 81, y: 20, w: 38, h: 31, kind: 'big' },
      { name: 'flower', x: 0, y: 60, w: 24, h: 17, kind: 'small' }, { name: 'grass', x: 24, y: 60, w: 20, h: 14, kind: 'small' }, { name: 'bush', x: 44, y: 60, w: 30, h: 20, kind: 'small' }];
    { let sm0 = 0, sm1 = 0, bg0 = 0, bg1 = 0, f0 = 0, f1 = 0, n0 = 0, n1 = 0;
      for (let ch = 0; ch < 5; ch++) for (let l = 1; l <= 19; l++) { if (l === 10) continue; const st = ch * 20 + l, ps = propsForStage(st, cells), sm = ps.filter((p) => p.kind === 'small'), d = stageLayout(st).depth;
        if (d) { sm1 += sm.length; bg1 += ps.length - sm.length; f1 += sm.filter((p) => p.name === 'flower').length; n1 += sm.length; } else { sm0 += sm.length; bg0 += ps.length - sm.length; f0 += sm.filter((p) => p.name === 'flower').length; n0 += sm.length; } }
      assert(sm1 > sm0 * 1.25, `깊은 곳 작은 소품 더 많음(${sm0}→${sm1})`); assert(bg1 > bg0, `깊은 곳 큰 소품 더 많음(${bg0}→${bg1})`); assert(f0 / n0 > (f1 / n1) * 2, `소품 종류 비율 반전: 첫 칸(꽃) 입구 ${f0}/${n0} vs 깊은 곳 ${f1}/${n1}`); }
    // 맵: 스테이지별 빈터 모양·위치, 비겹침, 재현성, 인접 스테이지 구별성
    { const shapes = new Set(), cx = [], ratio = [];
      for (let st = 1; st <= 100; st++) { const L = stageLayout(st), c = L.clearing; shapes.add(L.shape); cx.push((c[0] + c[1]) / 2); ratio.push((c[1] - c[0]) / (c[3] - c[2])); }
      eq(shapes.size, CLEARING_SHAPES.length, '빈터 모양 4종 모두 나옴'); assert(Math.max(...cx) - Math.min(...cx) >= 50, '빈터 중심이 좌/우로 치우침(50px 이상 차이)'); assert(Math.max(...ratio) / Math.min(...ratio) >= 1.25, '빈터 가로세로 비율 차이 큼');
      eq(clearingExt('left', 1)[1], 0, '왼쪽 치우침 = 오른쪽 확장 0'); eq(clearingExt('right', 1)[0], 0, '오른쪽 치우침 = 왼쪽 확장 0'); }
    { const ov = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2], hud = Object.entries(HUD_RECTS).filter(([k]) => k !== 'top' && k !== 'boss').map(([, r]) => r); let bad = '';
      for (let st = 1; st <= 100; st++) { const L = stageLayout(st), c = L.clearing, Z = HERO_ZONE;
        if (!(c[0] <= Z.x0 - MAP.clearing.pad && c[1] >= Z.x1 + MAP.clearing.pad && c[2] <= Z.y0 - MAP.clearing.pad && c[3] >= Z.y1 + MAP.clearing.pad && c[0] >= 60 && c[1] <= W - 60)) bad += ' 빈터' + st;
        for (const p of propsForStage(st, cells)) { const fw = Math.min(p.w * 0.6, MAP.footCap); if (ov([p.x - fw / 2, p.x + fw / 2, p.y - 6, p.y + 6], c) || blocked(p.x, p.y, fw, p.w, p.h, p.band) || (p.band !== 'top' && hud.some((r) => ov([p.x - p.w / 2, p.x + p.w / 2, p.y - p.h, p.y], r)))) { bad += ' ' + st; break; } } }
      eq(bad, '', '스테이지 1~100 비겹침 규칙(영웅 반경·스폰·동선·HUD·빈터)'); }
    { const sig = (st) => JSON.stringify(propsForStage(st, cells)); assert(sig(37) === (propsForStage(38, cells), sig(37)) && sig(37) === JSON.stringify(placeProps(stageLayout(37).ch, cells, stageLayout(37).seed, stageLayout(37))), '스테이지 시드 재현(다른 스테이지를 거쳐도 같음)');
      const diff = (a, b) => { const A = propsForStage(a, cells), B = propsForStage(b, cells); return A.filter((p) => !B.some((q) => q.name === p.name && Math.hypot(p.x - q.x, p.y - q.y) < 24 * SPR)).length / (A.length || 1); };
      let worst = 1; for (let st = 1; st < 100; st++) worst = Math.min(worst, diff(st, st + 1)); assert(worst >= 0.6, `인접 스테이지 소품 배치 60% 이상 다름(최소 ${(worst * 100).toFixed(0)}%)`); }
    { const L1 = stageLayout(14), d = detailSpots(L1.ch, L1.seed + 77, L1), c = L1.clearing, inC = d.filter((p) => p.x > c[0] && p.x < c[1] && p.y > c[2] && p.y < c[3]).length;
      assert(inC / d.length < 0.2, '바닥 디테일: 빈터는 거의 비움'); assert(JSON.stringify(d) === JSON.stringify(detailSpots(L1.ch, L1.seed + 77, L1)), '바닥 디테일 재현');
      const L2 = stageLayout(15), e = detailSpots(L2.ch, L2.seed + 77, L2), same = d.filter((p) => e.some((q) => Math.abs(p.x - q.x) < 6 && Math.abs(p.y - q.y) < 6)).length; assert(same / d.length < 0.4, '바닥 디테일: 인접 스테이지 자리 다름');
      assert(detailSpots(0, 1, stageLayout(15)).length > detailSpots(0, 1, stageLayout(5)).length, '깊은 곳 바닥 디테일 더 많음'); }
  }
  { // ---- 7C: 몬스터·보스·펫 상태 시트(actors.js, 모의 meta — 실제 시트 로드와 무관) ----
    const M = { mon_puffcap: { frames: 2 }, mon_puffcap_walk: { frames: 4, fps: 10, loop: true }, mon_puffcap_atk: { frames: 4, fps: 16, loop: false },
      mon_ashwing: { frames: 2 }, boss_ember: { frames: 2 }, boss_ember_walk: { frames: 4, fps: 8, loop: true }, boss_ember_atk: { frames: 6, fps: 14, loop: false },
      pet_pip: { frames: 2 }, pet_pip_walk: { frames: 4, fps: 10, loop: true }, pet_pip_idle: { frames: 4, fps: 6, loop: true }, pet_pip_cheer: { frames: 4, fps: 12, loop: false } };
    const meta = (id) => M[id], none = () => undefined, near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
    // 상태 전이·프레임
    let p = actorPose('mon', 'mon_puffcap', { moving: true, face: 1 }, 0.25, meta);
    eq(p.id, 'mon_puffcap_walk', '이동 중 → walk'); eq(p.frame, 2, 'walk 10fps 0.25초 = 2프레임'); eq(p.flip, false, '오른쪽 = 반전 없음');
    eq(actorPose('mon', 'mon_puffcap', { moving: true }, 0.45, meta).frame, 0, 'walk 루프(0.45초 → 4 % 4 = 0)');
    p = actorPose('mon', 'mon_puffcap', { moving: true, face: -1, atkT: 0.13, atkDir: { x: 1, y: 0 } }, 5, meta);
    eq(p.id, 'mon_puffcap_atk', '공격 중 → atk(걷기보다 우선)'); eq(p.frame, 2, 'atk 16fps 0.13초 = 2프레임'); eq(p.flip, true, '왼쪽 = 반전');
    eq(actorPose('mon', 'mon_puffcap', { atkT: 0.24 }, 0, meta).frame, 3, 'atk 단발 마지막 프레임');
    eq(actorPose('mon', 'mon_puffcap', { moving: false, atkT: 0.3 }, 0, meta).id, 'mon_puffcap', '공격 끝 + 정지 → 기존 2프레임');
    eq(actorPose('mon', 'mon_puffcap', { moving: true, atkT: 0.3 }, 0, meta).id, 'mon_puffcap_walk', '공격 끝 + 이동 → walk');
    eq(actorPose('mon', 'mon_puffcap', { moving: false }, 0, meta).fellBack, false, '몬스터 정지는 폴백 경고 아님');
    // 폴백
    p = actorPose('mon', 'mon_puffcap', { moving: true }, 0, none); eq(p.id, 'mon_puffcap', '시트 없음 → 기존 id'); eq(p.fellBack, true, '폴백 표시'); eq(p.want, 'mon_puffcap_walk', '원하던 시트 id');
    p = actorPose('mon', 'mon_puffcap', { atkT: 0.05, atkDir: { x: 1, y: 0 } }, 0, none); eq(p.id, 'mon_puffcap', '공격 시트 없음 → 기존 id'); assert(p.lx > 0, '시트 없어도 돌진은 코드로');
    eq(sheetFor('pet_pip', 'idle', meta).id, 'pet_pip_idle', 'sheetFor 있음'); eq(sheetFor('pet_x', 'idle', meta).id, 'pet_x', 'sheetFor 없음 → 기존');
    // 피해 타이밍
    eq(hitSec(M.mon_puffcap_atk, ACTOR_ANIM.monHitFrame), 0.125, '몬스터 피해 = atk 중간 프레임(0.125초)');
    assert(near(hitSec(M.boss_ember_atk, ACTOR_ANIM.bossHitFrame), 3 / 14), '보스 피해 = 4번째 프레임(3/14초)');
    eq(frameIndex(hitSec(M.boss_ember_atk, 3), 14, 6, false), 3, '보스 피해 시점의 프레임 = 내려찍기 프레임');
    eq(hitSec(undefined, 2), 0, '시트 없음 → 즉시(기존)'); eq(hitSec({ frames: 2, fps: 8 }, 5), 1 / 8, '타격 프레임은 마지막 프레임까지');
    // 사인 점프·그림자
    eq(hopY(0, 0.4, 8), -0, '점프: 시작 = 착지'); assert(near(hopY(0.2, 0.4, 8), -8), '점프: 주기 절반 = 꼭대기'); assert(near(hopY(0.4, 0.4, 8), 0), '점프: 주기 끝 = 착지');
    { let ok = true; for (let t = 0; t <= 1; t += 0.01) { const y = hopY(t, 0.4, 8); if (y > 1e-9 || y < -8 - 1e-9) ok = false; } assert(ok, '점프 범위 -8~0'); }
    p = actorPose('mon', 'mon_puffcap', { moving: true }, 0.2, meta); assert(near(p.y, -MON_MOTION.mon_puffcap.hop), 'puffcap 걷기 꼭대기 y'); assert(near(p.shadow, 1 - ACTOR_ANIM.hopShadow), '꼭대기 그림자 축소');
    p = actorPose('mon', 'mon_puffcap', { moving: true }, 0.4, meta); assert(near(p.y, 0) && near(p.shadow, 1), '착지 = 그림자 원래 크기');
    eq(actorPose('mon', 'mon_cindertot', { moving: true }, 0.2, () => ({ frames: 4, fps: 10 })).y, 0, '점프 없는 몬스터는 y 0');
    // 호버
    assert(near(hoverY(0.3, 3), 3) && near(hoverY(0.9, 3), -3), '호버 ±3px'); assert(near(actorPose('mon', 'mon_ashwing', { moving: true }, 0.3, () => ({ frames: 4, fps: 10 })).y, 3 * SPR), 'ashwing 상시 호버');
    // 돌진 곡선
    eq(lungeK(0, 0.25), 0, '돌진 시작 0'); assert(near(lungeK(0.125, 0.25), 1), '돌진 중간 최대'); eq(lungeK(0.25, 0.25), 0, '돌진 끝 복귀'); assert(lungeK(0.05, 0.25) < lungeK(0.1, 0.25), '돌진 증가');
    p = actorPose('mon', 'mon_puffcap', { atkT: 0.125, atkDir: { x: 0.6, y: 0.8 } }, 0, meta); assert(near(p.lx, 0.6 * 20 * SPR) && near(p.ly, 0.8 * 20 * SPR), '돌진 = 대상 방향 × lunge');
    p = actorPose('boss', 'boss_ember', { atkT: 3 / 14, atkDir: { x: -1, y: 0 } }, 0, meta); eq(p.id, 'boss_ember_atk', '보스 공격 시트'); assert(p.lx <= -8 * SPR && p.lx >= -14 * SPR, '보스 돌진 8~14px × SPR');
    eq(actorPose('boss', 'boss_ember', { moving: true }, 0.5, meta).id, 'boss_ember_walk', '보스 이동 → walk'); eq(actorPose('boss', 'boss_ember', { moving: true }, 0.5, meta).frame, 0, '보스 walk 8fps 0.5초 = 4 % 4');
    { let ok = true; for (const [id, v] of Object.entries(MON_MOTION)) { const m = motionOf(id, id === 'boss'); const k = SPR + 1e-9; if (m.hop && (m.hop < 6 * SPR || m.hop > 10 * k)) ok = false; if (m.hover > 3 * k) ok = false; if (id === 'boss' ? (m.lunge < 8 * SPR || m.lunge > 14 * k) : (m.lunge < 18 * SPR || m.lunge > 28 * k)) ok = false; } assert(ok, 'MON_MOTION 범위(hop 6~10, hover ≤3, lunge 몬스터 18~28·보스 8~14, 모두 ×SPR)'); }
    eq(motionOf('boss_ember', true).lunge, MON_MOTION.boss.lunge, '보스 기본 돌진'); eq(motionOf('mon_twiglet').lunge, MON_MOTION.default.lunge, '없는 id = default');
    // 펫
    eq(actorPose('pet', 'pet_pip', { moving: true, face: -1 }, 0, meta).id, 'pet_pip_walk', '펫 이동 → walk'); eq(actorPose('pet', 'pet_pip', { moving: true, face: -1 }, 0, meta).flip, true, '펫 왼쪽 반전');
    eq(actorPose('pet', 'pet_pip', { moving: false }, 0.5, meta).id, 'pet_pip_idle', '펫 정지 → idle'); eq(actorPose('pet', 'pet_pip', { moving: false }, 0.5, meta).frame, 3, 'idle 6fps 0.5초 = 3');
    p = actorPose('pet', 'pet_pip', { moving: true, cheerT: 0.1 }, 0, meta); eq(p.id, 'pet_pip_cheer', '응원 우선'); eq(p.frame, 1, 'cheer 12fps 0.1초 = 1');
    eq(actorPose('pet', 'pet_pip', { moving: false, cheerT: 0.34 }, 0, meta).id, 'pet_pip_idle', '응원 끝 → idle');
    p = actorPose('pet', 'pet_bolt', { moving: true }, 0, meta); eq(p.id, 'pet_bolt', '펫 시트 없음 → pet_<이름>'); eq(p.fellBack, true, '펫 폴백 경고');
    { const s = newState(), w = newWorld(); s.petEquipped = 'pip'; w.pet.x = w.hero.x - 200; updatePet(s, w, 0.016); assert(w.pet.moving && w.pet.face === 1, 'updatePet: 멀면 걷기·오른쪽');
      for (let i = 0; i < 300; i++) updatePet(s, w, 0.016); assert(!w.pet.moving, 'updatePet: 도착하면 대기'); w.pet.cheerT = 0; updatePet(s, w, 0.1); assert(near(w.pet.cheerT, 0.1), 'cheerT 진행'); }
    { const s = newState(), w = newWorld(); w.noAutoSkill = true; s.skills.gale_rain = { level: 1, cards: 0 }; w.hero.atkTimer = 99; w.monsters.push({ x: w.hero.x + 100, y: w.hero.y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false });
      assert(castSkill(s, w, 'gale_rain', () => 0) && w.pet.cheerT === 0, '스킬 시전 → 펫 응원'); }
    { const s = newState(), w = newWorld(); s.stage.inBoss = true; w.pet.cheerT = undefined; killEnemy(s, w, { x: 0, y: 0, boss: true, size: 90 }); eq(w.pet.cheerT, 0, '보스 처치 → 펫 응원'); }
    // 전투 연결(시트 숨김 → 기존 즉시 피해 폴백): 공격 시작 시 atkT·방향·얼굴
    { const s = newState(), w = newWorld(); w.noAutoSkill = true; w.hero.atkTimer = 99; const hp0 = w.hero.hp; const m = { x: w.hero.x - 20, y: w.hero.y, hp: 10, maxHp: 10, atk: 5, eva: 0, id: 'mon_puffcap', atkTimer: 0, flash: 0, boss: false }; w.monsters.push(m);
      updateCombat(s, w, 0.016, () => 0.99); eq(m.atkT, 0, '몬스터 공격 시작 atkT=0'); eq(m.face, 1, '몬스터는 Rine 쪽(오른쪽)'); assert(m.atkDir && m.atkDir.x > 0.9, '돌진 방향 = Rine'); eq(w.hero.hp, hp0 - 5, '시트 없음 → 즉시 피해(기존)'); eq(m.atkTimer, MON.atkGap, '공격 간격 그대로');
      m.x = w.hero.x - 200; updateCombat(s, w, 0.016, () => 0.99); assert(m.moving, '멀면 걷기'); }
    { const s = newState(), w = newWorld(); w.noAutoSkill = true; w.hero.atkTimer = 99; s.stage.inBoss = true; w.boss = { x: w.hero.x + 30, y: w.hero.y, hp: 1e9, maxHp: 1e9, atk: 10, eva: 0, size: 128, id: 'boss_ember', patTimer: 0.001, pat: 0, flash: 0, boss: true };
      updateCombat(s, w, 0.016, () => 0.99); eq(w.boss.atkT, 0, '보스 패턴 → 공격 시트 시작'); eq(w.telegraphs.length, 1, '시트 없음 → 예고 원 즉시(기존)'); eq(w.boss.face, -1, '보스는 Rine 쪽(왼쪽)'); }
  }
  // ---- 9단계: 무기 레이어 합성(layers.js)·아바타(avatars.js·summon.js·save.js) ----
  { const T = [], st = DMG_TEXT.size + 2; pushText(T, 100, 200, '99', '#fff'); const g = pushText(T, 102, 200, '+5 골드', '#fc0'), sn = pushText(T, 100, 200 - st, '+1 강화석', '#999');
    eq(g.y, 200 - st, '글자 쌓기: 같은 자리 피해 숫자 위로 한 줄'); eq(sn.y, 200 - 2 * st, '글자 쌓기: 다음 줄은 그 위'); eq(pushText(T, 100 + TEXT_STACK.dx + 1, 200, 'x', '#fff').y, 200, '글자 쌓기: 가로로 멀면 그대로');
    T.forEach((o) => { o.t = 1; }); eq(pushText(T, 100, 200, 'y', '#fff').y, 200, '글자 쌓기: 오래된 글자는 무시'); }
  { const a0 = { hand_l: [24, 20], hand_r: [12, 23], rot_l: 5, rot_r: 160, bow_f: 0 }, w = fixAnchor(a0, 'walk', { walk: { hand_r: [-1, 0], rot_r: 45 } });
    eq(w.rot_r, 205, '앵커 보정: 단검 걷기 회전 +45'); eq(w.hand_r.join(), '11,23', '앵커 보정: 손 1px 뒤'); eq(a0.rot_r, 160, '앵커 보정: 원본 앵커는 그대로(복사)'); assert(fixAnchor(a0, 'cast') === a0, '보정 없는 상태 = 원본');
    assert(Object.values(ANCHOR_FIX).every((f) => Math.abs(f.rot_r || 0) <= 90), '보정 회전은 ±90도 이내'); }
  {
    const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
    // 장착 아이템 → 외형 6단계 [1,2,3,4,5,6,6][등급] (E2)
    { const s = newState(); eq(weaponTier(s, 'bow'), 1, '시작 활 D → 1단계'); eq(WEAPON_GRADE.join(), '1,2,3,4,5,6,6', '등급 → 무기 레이어 g 표');
      [['D', 1], ['C', 2], ['B', 3], ['A', 4], ['S', 5], ['SS', 6], ['SSS', 6]].forEach(([g, t]) => { const k = `bow_${g}_1`; s.items[k] = { count: 1, level: 1, opts: [] }; s.equipped.weapon = k; eq(weaponTier(s, 'bow'), t, `활 ${g} → ${t}단계`); });
      eq(weaponTier(s, 'dagger'), 1, '활 장착 중 단검 단계 = 1');
      s.items.dagger_S_2 = { count: 1, level: 1, opts: [] }; s.equipped.weapon = 'dagger_S_2'; eq(weaponTier(s, 'dagger'), 5, '단검 S → 5단계'); eq(weaponTier(s, 'bow'), 1, '단검 장착 중 활 단계 = 1');
      s.equipped.weapon = 'bow_A_9'; eq(weaponTier(s, 'bow'), 1, '없는 아이템 장착 키 → 1단계'); s.equipped.weapon = null; eq(weaponTier(s, 'bow'), 1, '무기 칸 비면(맨손) 1단계');
      eq(weaponLayerId('bow', 3), 'weapon_bow_g3', '활 레이어 id(6단계)'); eq(weaponLayerId('dagger', 6), 'weapon_dagger_g6', '단검 레이어 id(6단계)');
      eq([1, 2, 3, 4, 5, 6].map((t) => legacyLayerId('bow', t)).join(), 'weapon_bow_t1,weapon_bow_t1,weapon_bow_t2,weapon_bow_t2,weapon_bow_t3,weapon_bow_t4', '폴백: g1·g2→t1, g3·g4→t2, g5→t3, g6→t4');
      eq(pickWeaponLayer('bow', 4, () => true), 'weapon_bow_g4', '레이어 선택: g 있으면 g'); eq(pickWeaponLayer('dagger', 4, (id) => id.includes('_t')), 'weapon_dagger_t2', '레이어 선택: g 없으면 옛 t'); eq(pickWeaponLayer('bow', 1, () => false), null, '레이어 선택: 둘 다 없으면 null'); }
    // 그리는 순서(README: 화살통 → 활(bow_f=0) → 몸 → 활(bow_f>0) → 단검)
    { const a = { hand_l: [86, 72], hand_r: [46, 80], back: [44, 57], rot_l: 5, rot_r: 160, bow_f: 0 }, ord = (p) => p.map((L) => (L.body ? 'body' : L.id)).join();
      eq(ord(layerPlan(a, 'bow', 'weapon_bow_g2')), 'weapon_quiver,weapon_bow_g2,body', '활 평상: 화살통 → 활 → 몸');
      eq(ord(layerPlan({ ...a, bow_f: 1 }, 'bow', 'weapon_bow_g2')), 'weapon_quiver,body,weapon_bow_g2', '활 당김: 화살통 → 몸 → 활');
      eq(ord(layerPlan(a, 'dagger', 'weapon_dagger_g4')), 'body,weapon_dagger_g4', '단검: 몸 → 단검, 화살통 없음');
      const bow = layerPlan({ ...a, bow_f: 2 }, 'bow', 'weapon_bow_g1', { weapon_bow_g1: [40, 50] }).find((L) => L.id === 'weapon_bow_g1');
      assert(bow.frame === 2 && bow.at === a.hand_l && bow.rot === 5 && bow.grip.join() === '40,50', '활: 프레임 = bow_f, 위치 = hand_l, 회전 = rot_l, grip = weapons.json');
      const dg = layerPlan(a, 'dagger', 'weapon_dagger_g1')[1]; assert(dg.at === a.hand_r && dg.rot === 160 && dg.grip.join() === '8,8' && dg.frame === 0, '단검: hand_r·rot_r·기본 grip 셀 중앙(도트 16셀)');
      const q = layerPlan(a, 'bow', 'weapon_bow_g1')[0]; assert(q.at === a.back && q.rot === 0 && q.grip.join() === '8,8', '화살통: back, 회전 없음');
      eq(layerPlan(a, 'bow', 'weapon_bow_g1')[1].grip.join(), '12,12', '활 기본 grip = 24 셀 중앙(도트)');
      eq(arrowCell(a, [48, 48], [2, 48]), a.hand_l, '화살 위치: 평상 프레임(bow_f=0) = 활 쥠'); eq(arrowCell({ ...a, bow_f: 2 }, [48, 48], null), a.hand_l, '화살 위치: nock 없음 = 활 쥠');
      { const p = arrowCell({ ...a, bow_f: 2, rot_l: 0 }, [48, 48], [2, 48]); assert(near(p[0], 86 - 23) && near(p[1], 72), '화살 위치: 당김 = grip~nock_drawn 가운데(회전 0)'); } }
    // 위치·회전: grip이 앵커에 오고, grip 중심 시계방향 회전
    { const at = [86, 72], grip = [48, 48]; const p = (pt, r) => layerPoint(at, r, grip, pt);
      assert(near(p(grip, 37)[0], 86) && near(p(grip, 37)[1], 72), 'grip → 앵커(회전 무관)');
      assert(near(p([48, 0], 0)[0], 86) && near(p([48, 0], 0)[1], 24), '회전 0: 위쪽 점은 위');
      assert(near(p([48, 0], 90)[0], 134) && near(p([48, 0], 90)[1], 72), '회전 +90: 12시 → 3시(시계방향)');
      assert(near(p([48, 0], -90)[0], 38), '회전 -90: 12시 → 9시'); }
    // 좌우 반전: 셀 가로 중심 기준 통째, 필드 좌표는 영웅 x 기준 대칭
    { eq(flipCellX(SHEET.cell / 2), SHEET.cell / 2, '반전 중심 x=셀/2'); eq(flipCellX(86, 128), 42, '반전 86 → 42(128셀)'); eq(flipCellX(flipCellX(17)), 17, '반전 두 번 = 원래');
      const r = cellToWorld(98, 53, 300, 200, 1), l = cellToWorld(98, 53, 300, 200, -1);
      assert(near(r.x - 300, 300 - l.x) && near(r.y, l.y), '왼쪽을 보면 무기 위치가 영웅 x 기준 대칭');
      assert(near(r.x, 300 + (98 - SHEET.cell / 2) * SIZE.hero / SHEET.cell), '셀 → 필드 x(SIZE.hero/cell배)'); assert(near(cellToWorld(SHEET.cell / 2, SHEET.cell, 300, 200).y, 200 + SIZE.hero * (1 - SHEET.footY / SHEET.cell)), '셀 바닥 = drawSprite 바닥(footOf), 그리기 규칙과 같음'); }
    eq(frameIndex(-0.01, 20, 5, false), 0, '음수 시간(첫 프레임) → 0프레임(앵커 인덱스 -1 방지)'); eq(frameIndex(-0.01, 8, 4, true), 0, '루프도 음수 시간 → 0');
    // 캐시 키: 아바타·상태·프레임·실제 레이어 id(6단계 g + 폴백 t)·반전이 모두 구별된다
    { const keys = new Set(), ids = ['bow', 'dagger'].flatMap((w) => [1, 2, 3, 4, 5, 6].flatMap((t) => [weaponLayerId(w, t), legacyLayerId(w, t)])), uniq = new Set(ids);
      for (const av of AVATAR_IDS) for (const st of Object.values(BODY_STATE)) for (const fr of [0, 1]) for (const id of uniq) for (const fl of [false, true]) keys.add(layerKey(av, st, fr, id, fl));
      eq(uniq.size, 2 * (6 + 4), '레이어 id: 6단계 12개 + 옛 8개'); eq(keys.size, AVATAR_IDS.length * Object.keys(BODY_STATE).length * 2 * uniq.size * 2, '캐시 키 조합마다 다름(g·t 충돌 없음)');
      assert(layerKey('rina', 'idle', 0, 'weapon_bow_g1', false) !== layerKey('rina', 'idle', 0, 'weapon_bow_t1', false), 'g1과 폴백 t1은 다른 키'); assert(layerKey('rina', 'idle', 0, 'weapon_bow_g1', false) !== layerKey('rina', 'idle', 0, 'weapon_bow_g1', true), '반전 여부가 키에 들어감'); }
    // 시트 선택·폴백
    { const all = () => true, A = { sol: { states: { atk_bow: [{}], idle: [{}] } } };
      let s = heroSheet('sol', 'bow', 'bow', 3, all, A); assert(s.layered && s.id === 'sol_body_atk_bow' && s.st === 'atk_bow' && s.tier === 3 && s.layer === 'weapon_bow_g3' && !s.legacy, '레이어: 아바타 몸 시트 + 6단계 무기');
      s = heroSheet('sol', 'bow', 'bow', 4, (id) => !id.includes('_g'), A); assert(s.layered && s.layer === 'weapon_bow_t2' && s.legacy, 'g 레이어 없음 → 옛 t 레이어 폴백(경고 대상)');
      eq(bodySheetId('noir', 'dagger'), 'noir_body_atk_dagger', '단검 공격 → atk_dagger'); eq(bodySheetId('rina', 'cast'), 'rina_body_cast', '시전 → cast'); eq(bodySheetId('rina', 'hurt'), 'rina_body_hurt', '피격 → hurt');
      s = heroSheet('sol', 'bow', 'bow', 3, (id) => !id.startsWith('weapon_bow'), A); assert(!s.layered && s.id === 'rina_atk_bow', '무기 레이어(g·t) 없음 → 기존 통짜 시트');
      s = heroSheet('sol', 'bow', 'idle', 1, (id) => id !== 'sol_body_idle', A); assert(!s.layered && s.id === 'rina_idle_anim', '몸 시트 없음 → 기존 통짜 시트');
      s = heroSheet('noir', 'dagger', 'idle', 1, all, A); assert(!s.layered && s.id === 'rina_dagger_idle', '앵커 없음 → 기존 단검 시트'); }
    // 아바타: 기본 상태·보유 효과 합산·선택
    { const s = newState(); eq(JSON.stringify(s.avatars), JSON.stringify(newAvatars()), '새 게임: 리네만 보유·선택'); eq(s.avatars.selected, 'rina', '선택 = 리네');
      const st0 = heroStats(s, newWorld()); assert(Object.values(avatarStats(s.avatars)).every((v) => v === 0) && Object.keys(avatarStats(s.avatars)).join() === Object.keys(AVATAR.cap).join(), '리네 = 보너스 없음(상한 표의 키 전부 0)');
      s.avatars.owned.sol = { level: 3, shards: 0 }; s.avatars.owned.noir = { level: 2, shards: 0 };
      const a = avatarStats(s.avatars); assert(near(a.aspd, 0.03) && near(a.crit, 0.01) && near(a.critDmg, 2), '보유 효과: 볕결 Lv3 공속 3%, 달그늘 Lv2 치명 1%·치피 2');
      const st1 = heroStats(s, newWorld()); assert(near(st1.aspd - st0.aspd, 0.03) && near(st1.crit - st0.crit, 0.01) && near(st1.critDmg - st0.critDmg, 2) && st1.atk === st0.atk && st1.maxHp === st0.maxHp, 'heroStats에 보유 효과 합산(공격력·체력 그대로)');
      eq(s.avatars.selected, 'rina', '선택하지 않아도 보유 효과 적용');
      assert(selectAvatar(s, 'sol') && s.avatars.selected === 'sol', '보유 아바타 선택'); const st2 = heroStats(s, newWorld()); assert(near(st2.aspd, st1.aspd) && near(st2.crit, st1.crit), '선택은 능력치를 바꾸지 않음');
      const u = newState(); assert(!selectAvatar(u, 'noir') && u.avatars.selected === 'rina', '미보유 아바타는 선택 불가');
      eq(avatarEffectText('sol', 3), '공격 속도 +3%', '효과 문구 볕결'); eq(avatarEffectText('noir', 2), '치명률 +1% · 치명 피해 +2%', '효과 문구 달그늘'); eq(avatarEffectText('rina', 5), '보유 효과 없음', '효과 문구 리네');
      for (const id of AVATAR_IDS) assert(/[가-힣]/.test(KO.avatars[id] || ''), `한글 이름: 아바타 ${id}`); }
    // 조각·레벨업
    { const av = newAvatars(); let r = grantAvatar(av, 'sol'); assert(r.isNew && av.owned.sol.level === 1 && av.owned.sol.shards === 0, '첫 획득 = 보유 Lv1');
      r = grantAvatar(av, 'sol'); assert(!r.isNew && r.shards === 1, '중복 = 조각 +1'); eq(av.owned.sol.level, 1 + (AVATAR.shardsNeed.B[0] === 1 ? 1 : 0), '조각이 필요 수만큼 모이면 레벨업');
      for (let i = 0; i < 500; i++) grantAvatar(av, 'sol'); eq(av.owned.sol.level, AVATAR.maxLevel, '레벨 상한 10'); eq(shardsNeed(AVATAR.maxLevel, 'sol'), Infinity, '최대 레벨은 필요 조각 없음');
      const b = newAvatars(); b.owned.noir = { level: 1, shards: 0 }; let total = 0; for (let L = 1; L < AVATAR.maxLevel; L++) total += shardsNeed(L, 'noir');
      for (let i = 0; i < total - 1; i++) grantAvatar(b, 'noir'); eq(b.owned.noir.level, AVATAR.maxLevel - 1, '조각 합계 - 1 → Lv9'); grantAvatar(b, 'noir'); eq(b.owned.noir.level, AVATAR.maxLevel, '조각 합계 → Lv10');
      eq(avatarPool('B').join(), 'sol,brin', 'B 풀 = 볕결·은털'); eq(avatarPool('S').join(), 'noir,verra', 'S 풀 = 달그늘·단풍관'); assert(!avatarPool('D').includes('rina'), '리네는 소환 풀 제외'); }
    // 아바타 소환: 확률·가격·결과·미션·소환 레벨
    { const T = summonTable('avatar', 1); assert([0.573, 0.3, 0.11, 0.015, 0.002].every((p, i) => near(T.probs[i], p)) && T.grades.join() === 'C,B,A,S,SS', '아바타 Lv1: C 57.3·B 30·A 11·S 1.5·SS 0.2(12/05 2차 하향)');
      let up = true; for (let L = 2; L <= 5; L++) if (!(summonTable('avatar', L).probs[3] > summonTable('avatar', L - 1).probs[3])) up = false; assert(up, '소환 레벨이 오르면 S 비율 증가');
      eq(summonCost(1, 'avatar'), 40, '아바타 1회 40젬'); eq(summonCost(10, 'avatar'), 400, '아바타 10회 400젬'); eq(summonCost(1, 'equip'), 30, '다른 종류 가격 그대로');
      const s = newState(); s.cur.gems = 1000; const day = s.missions.prog.summon || 0;
      let r = summon(s, 'avatar', 1, () => 0); assert(r[0].grade === 'C' && r[0].id === 'fenn' && r[0].isNew && r[0].name === '들바람' && r[0].portrait === 'fenn_portrait', 'rng 0 → C 들바람 신규');
      eq(s.cur.gems, 960, '40젬 차감'); assert(s.avatars.owned.fenn && s.avatars.selected === 'rina', '획득해도 선택은 그대로');
      r = summon(s, 'avatar', 1, () => 0); assert(!r[0].isNew && /^조각 \+1/.test(r[0].tag), '중복 → "조각 +1"');
      r = summon(s, 'avatar', 1, () => 0.99); assert(r[0].grade === 'S' && r[0].id === 'verra' && r[0].isNew, 'rng 0.99 → S 풀 뒤쪽 = 단풍관(12/05 S 2종)');
      eq(s.summon.avatar.xp, 3, '아바타 소환 XP +1씩'); eq((s.missions.prog.summon || 0) - day, 3, '소환 미션에 반영');
      r = summon(s, 'avatar', 10, () => 0.5); eq(r.length, 10, '10회 결과 10개'); eq(s.cur.gems, 960 - 80 - 400, '10회 400젬'); eq((s.missions.prog.summon || 0) - day, 13, '10회도 미션 +10');
      s.cur.gems = 399; eq(summon(s, 'avatar', 10), null, '젬 부족 → null'); eq(s.cur.gems, 399, '실패 시 변화 없음');
      assert(summonFxOf('B') === SUMMON_FX.grades.B && summonFxOf('S').pillar, '아바타 연출 = 등급별 SUMMON_FX(S 강화)'); }
    // 저장: 직렬화 왕복·옛 저장 호환·검증
    { const s = newState(); s.avatars.owned.noir = { level: 4, shards: 2 }; s.avatars.selected = 'noir';
      const back = deserialize(serialize(s)); assert(JSON.stringify(back.avatars) === JSON.stringify(s.avatars), '아바타 직렬화 왕복'); eq(back.summon.avatar.level, 1, '아바타 소환 레벨 저장');
      const old = JSON.parse(serialize(newState())); delete old.avatars; delete old.summon.avatar;
      const o = deserialize(JSON.stringify(old)); assert(o && JSON.stringify(o.avatars) === JSON.stringify(newAvatars()) && o.summon.avatar.level === 1, '옛 저장(필드 없음) → 리네만 보유·선택, 아바타 소환 Lv1');
      const bad = sanitizeAvatars({ owned: { sol: { level: 99, shards: -5 }, ghost: { level: 1 }, noir: 'x' }, selected: 'ghost' });
      assert(bad.owned.sol.level === AVATAR.maxLevel && bad.owned.sol.shards === 0, '레벨·조각 범위 보정'); assert(!bad.owned.ghost && !bad.owned.noir, '모르는 id·깨진 항목 버림');
      assert(bad.owned.rina && bad.selected === 'rina', '리네 항상 보유, 모르는 선택 → 리네');
      eq(sanitizeAvatars({ owned: {}, selected: 'sol' }).selected, 'rina', '미보유 선택 → 리네'); eq(JSON.stringify(sanitizeAvatars('x')), JSON.stringify(newAvatars()), '모양 이상 → 기본값');
      eq(deserialize(JSON.stringify({ ...JSON.parse(serialize(newState())), avatars: [1] })).avatars.selected, 'rina', '배열 avatars → 기본값(세이브는 유지)'); }
    // ---- E3: 아바타 6종(표 완전성·보유 효과·조각 곡선·소환 확률·저장·탭 순서) ----
    // 파일 읽기(동기): Node = fs, 브라우저 = 동기 XHR. 못 읽으면 null.
    const readJson = (path) => { try {
      if (typeof document === 'undefined') return JSON.parse(globalThis.process.getBuiltinModule('fs').readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
      const x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 ? JSON.parse(x.responseText) : null; } catch { return null; } };
    eq(AVATAR_IDS.join(), 'rina,fenn,sol,brin,kite,ivo,noir,verra,aurel', '아바타 9종(12/05 은털·붉은깃·단풍관 추가), 탭 목록은 등급 순(D→SS)');
    eq(AVATAR_IDS.map((id) => AVATAR.list[id].grade).join(), 'D,C,B,B,A,A,S,S,SS', '9종 등급: B·A·S 각 2종');
    { const man = new Set(applyPixelMap(readJson('assets/manifest.json') || [], readJson('design/export/pixel/MANIFEST-MAP.json')).map((m) => m.id)); assert(man.size > 0, 'manifest(+도트 대응표 새 id) 읽기');
      for (const id of AVATAR_IDS) {
        const d = AVATAR.list[id], miss = [];
        if (!/[가-힣]/.test(KO.avatars[id] || '')) miss.push('이름'); if (!GRADES.includes(d.grade)) miss.push('등급');
        if (!(man.has(id + '_portrait') || id === 'rina')) miss.push('초상화');                 // 리네는 몸 대기 프레임 자르기(ui.js portraitHtml)
        const an = readJson(AVATAR.anchors(id)); if (!an?.states) miss.push('앵커');
        for (const st of ['idle', 'walk', 'atk_bow', 'atk_dagger', 'cast', 'hurt']) { if (!man.has(`${id}_body_${st}`)) miss.push('몸 ' + st); if (an?.states && !an.states[st]?.length) miss.push('앵커 ' + st); }
        if (!d.base && !(AVATAR.shardsNeed[d.grade]?.length === AVATAR.maxLevel - 1)) miss.push('조각 표');
        assert(!miss.length, `6종 표 완전성 ${id}: 이름·등급·초상화·앵커·몸 시트 6 ${miss.length ? '(없음: ' + miss.join(',') + ')' : ''}`);
      }
      const all = (x) => man.has(x); for (const id of AVATAR_IDS) { const A = { [id]: readJson(AVATAR.anchors(id)) };
        for (const [n, st] of [['idle', 'idle'], ['walk', 'walk'], ['bow', 'atk_bow'], ['dagger', 'atk_dagger'], ['cast', 'cast'], ['hurt', 'hurt']]) { const w = n === 'dagger' ? 'dagger' : 'bow', h = heroSheet(id, w, n, 6, all, A); assert(h.layered && h.id === `${id}_body_${st}` && h.layer === `weapon_${w}_g6`, `레이어 합성 대상: ${id} ${n}`); } } }
    // 보유 효과: 등급별 효과·합산·상한
    { const all = newAvatars(); for (const id of AVATAR_IDS) all.owned[id] = { level: AVATAR.maxLevel, shards: 0 };
      const a = avatarStats(all); for (const k in AVATAR.cap) assert(a[k] <= AVATAR.cap[k] + 1e-12, `보유 효과 상한 ${k}`);
      assert(near(a.move, 0.1) && near(a.aspd, 0.16) && near(a.bossDmg, 0.06) && near(a.dodge, 0.02) && near(a.crit, 0.07) && near(a.critDmg, 20) && near(a.atkPct, 0.23) && near(a.skillDmg, 0.1) && near(a.hpPct, 0.1), '9종 Lv10 합계 = 상한 표(이동10·공속16·보스6·회피2·치명7·치피20·공격23·스킬10·HP10%)');
      { let sum = Object.fromEntries(Object.keys(AVATAR.cap).map((k) => [k, 0])); for (const id of AVATAR_IDS) for (const k in AVATAR.list[id].per) { assert(k in AVATAR.cap, `아바타 ${id} 효과 키 ${k}: 상한 표에 있음`); sum[k] += AVATAR.list[id].per[k] * AVATAR.maxLevel; }
        for (const k in sum) assert(near(sum[k], AVATAR.cap[k]), `상한 ${k} = 9종 최대 레벨 합`); }
      { const one = (id, L) => { const o = newAvatars(); o.owned[id] = { level: L, shards: 0 }; return avatarStats(o); };
        assert(near(one('brin', 5).hpPct, 0.05) && near(one('ivo', 10).aspd, 0.06) && near(one('ivo', 10).crit, 0.02) && near(one('verra', 3).atkPct, 0.024) && near(one('verra', 3).critDmg, 3), '새 3종 보유 효과 합산(은털 HP·붉은깃 공속+치명·단풍관 공격+치피)');
        const s2 = newState(), h0 = heroStats(s2, newWorld()).maxHp; s2.avatars.owned.brin = { level: 10, shards: 0 }; assert(near(heroStats(s2, newWorld()).maxHp / h0, 1.1, 1e-9), '은털 Lv10 → 최대 HP ×1.1');
        eq(avatarEffectText('ivo', 10), '공격 속도 +6% · 치명률 +2%', '효과 문구 붉은깃'); eq(avatarEffectText('brin', 1), '최대 HP +1%', '효과 문구 은털'); }
      const over = newAvatars(); over.owned.aurel = { level: 50, shards: 0 }; assert(near(avatarStats(over).atkPct, AVATAR.cap.atkPct), '레벨이 범위를 넘어도 상한으로 자름');
      const s = newState(), st0 = heroStats(s, newWorld()); s.avatars = all; const st1 = heroStats(s, newWorld());
      assert(near(st1.atk / st0.atk, 1.23, 0.01) && st1.atk > st0.atk && near(st1.speed / st0.speed, 1.1) && near(st1.dodge, 0.02) && near(st1.bossDmg, 0.06) && near(st1.skillDmg, 0.1), 'heroStats: 공격력 +23%(장비 옵션 %와 합산이라 근사)·이동 속도 곱, 회피·보스·스킬 피해 전달');
      assert(st0.dodge === 0 && st0.bossDmg === 0 && st0.skillDmg === 0 && st0.speed === HERO.speed, '리네만: 새 스탯 0, 속도 기본');
      eq(avatarEffectText('fenn', 2), '이동 속도 +2%', '효과 문구 들바람'); eq(avatarEffectText('kite', 5), '보스 피해 +3% · 회피 +1%', '효과 문구 하늘매'); eq(avatarEffectText('aurel', 10), '공격력 +15% · 스킬 피해 +10%', '효과 문구 금빛별');
      const lv1 = (id) => Object.values(AVATAR.list[id].per).reduce((x, y) => x + y, 0); assert(lv1('aurel') > lv1('kite') && lv1('kite') > lv1('fenn') - 0.003, '등급이 높을수록 레벨당 수치 큼(비율 합 기준, 치피는 별도 단위)'); }
    // 조각·레벨업 곡선(등급별)
    { const sum = (g) => AVATAR.shardsNeed[g].reduce((x, y) => x + y, 0); const gs = ['C', 'B', 'A', 'S', 'SS'];
      for (let i = 1; i < gs.length; i++) assert(sum(gs[i]) > sum(gs[i - 1]), `조각 합계 ${gs[i - 1]} < ${gs[i]}`);
      for (const g of gs) assert(AVATAR.shardsNeed[g].every((v, i, a) => v >= 1 && (i === 0 || v >= a[i - 1])), `조각 표 ${g}: 1 이상·비감소`);
      eq(shardsNeed(1, 'aurel'), AVATAR.shardsNeed.SS[0], '금빛별 = SS 표'); eq(shardsNeed(1, 'rina'), Infinity, '리네(D) = 조각 없음');
      const b = newAvatars(); grantAvatar(b, 'aurel'); for (let i = 0; i < sum('SS') - 1; i++) grantAvatar(b, 'aurel'); eq(b.owned.aurel.level, AVATAR.maxLevel - 1, 'SS 조각 합계 - 1 → Lv9'); grantAvatar(b, 'aurel'); eq(b.owned.aurel.level, AVATAR.maxLevel, 'SS 조각 합계 → Lv10');
      eq(gs.map((g) => avatarPool(g).join('+')).join(), 'fenn,sol+brin,kite+ivo,noir+verra,aurel', '소환 풀: B·A·S 각 2종(새 3종 포함), C·SS 1종'); eq(avatarPool('D').length, 0, '리네(D)는 풀 제외'); }
    // 아바타 소환 확률: 각 행 합 100, 표시 합 100.0, 레벨별 이동, SS 강제·최대 연출
    { const t = SUMMON.types.avatar;
      for (let L = 1; L <= MAX_SUMMON_LV; L++) { const w = t.weights[L - 1]; assert(near(w.reduce((x, y) => x + y, 0), 100, 1e-9), `아바타 확률 Lv${L} 합 100`);
        eq((summonTable('avatar', L).probs.reduce((x, y) => x + y, 0) * 100).toFixed(1), '100.0', `아바타 확률 Lv${L} 표시 합 100.0`); }
      eq(t.weights[4].join(), '45.2,32,18,4,0.8', '아바타 Lv5: C 45.2·B 32·A 18·S 4·SS 0.8(12/05 2차 하향)');
      let mv = true; for (let L = 2; L <= 5; L++) { const a = summonTable('avatar', L).probs, b = summonTable('avatar', L - 1).probs; if (!(a[0] < b[0] && a[2] > b[2] && a[3] > b[3] && a[4] > b[4])) mv = false; } assert(mv, '소환 레벨 ↑ → C ↓, A·S·SS ↑');
      const s = newState(); s.cur.gems = 40; const r = summon(s, 'avatar', 1, () => 0.9999);
      assert(r[0].grade === 'SS' && r[0].id === 'aurel' && r[0].name === '금빛별' && r[0].isNew && r[0].fx === 'SSS', 'rng 주입 SS → 금빛별 신규, 연출 칸 SSS');
      eq(revealPlan([r[0].fx || r[0].grade]).tier, SUMMON_FX.grades.SSS, '금빛별 연출 = 최대 강도'); eq(gradeSummary(r.map((x) => x.grade)), 'SS 1', '카드·요약 글자는 SS 그대로');
      s.cur.gems = 40; eq(summon(s, 'avatar', 1, () => 0)[0].fx, undefined, 'SS 외 등급은 연출 칸 = 원래 등급'); }
    // 아바타 소환: 등급 확률은 그대로, 같은 등급 안 균등 → 종류별 확률 합 1, 새 3종 = 등급 확률 / 2
    { for (let L = 1; L <= MAX_SUMMON_LV; L++) { const { grades, probs } = summonTable('avatar', L); let tot = 0; const per = {};
        grades.forEach((g, i) => { const pool = avatarPool(g); for (const id of pool) { per[id] = probs[i] / pool.length; tot += per[id]; } });
        assert(near(tot, 1, 1e-12), `아바타 종류별 확률 합 1 (Lv${L})`); assert(['brin', 'ivo', 'verra'].every((id) => per[id] > 0), `새 3종 소환 풀 포함 (Lv${L})`); }
      const cnt = {}, s = newState(); s.cur.gems = 40 * 50 * 40; const rnd = (() => { let a = 7; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })(); for (let k = 0; k < 40; k++) for (const r of summon(s, 'avatar', 50, rnd)) cnt[r.id] = (cnt[r.id] || 0) + 1;
      assert(cnt.brin > 0 && cnt.ivo > 0 && cnt.sol > 0 && cnt.kite > 0, '2000회 소환: 은털·붉은깃(새)과 볕결·하늘매(기존) 모두 나옴');
      const { grades, probs } = summonTable('avatar', 1); eq(poolLines('avatar', grades, probs)[1], 'B 볕결·은털 각 15.0%', '소환 화면 종류별 줄: B 볕결·은털 각 15%'); eq(poolLines('equip', grades, probs).length, 0, '장비는 종류별 줄 없음'); }
    // 저장 왕복(9종)·옛 저장(3종·6종) 호환·범위 검증
    { const s = newState(); for (const id of AVATAR_IDS) s.avatars.owned[id] = { level: 3, shards: 1 }; s.avatars.selected = 'aurel';
      assert(JSON.stringify(deserialize(serialize(s)).avatars) === JSON.stringify(s.avatars), '9종 저장 왕복(선택 금빛별)');
      { const s9 = newState(); grantAvatar(s9.avatars, 'verra'); grantAvatar(s9.avatars, 'verra'); s9.avatars.selected = 'verra'; const r9 = deserialize(serialize(s9)).avatars; assert(r9.selected === 'verra' && r9.owned.verra.shards === 1, '새 아바타 단풍관 선택·조각 저장 왕복');
        const o6 = JSON.parse(serialize(newState())); o6.avatars = { owned: { rina: { level: 1, shards: 0 }, aurel: { level: 7, shards: 2 } }, selected: 'aurel' }; const r6 = deserialize(JSON.stringify(o6)).avatars;
        assert(r6.owned.aurel.level === 7 && r6.selected === 'aurel' && !r6.owned.brin && !r6.owned.ivo && !r6.owned.verra, '옛 6종 저장 → 그대로, 새 3종 미보유(마이그레이션 = 기본값 없음)'); }
      const old = JSON.parse(serialize(newState())); old.avatars = { owned: { rina: { level: 1, shards: 0 }, sol: { level: 4, shards: 1 }, noir: { level: 2, shards: 0 } }, selected: 'noir' };
      const o = deserialize(JSON.stringify(old)).avatars; assert(o.owned.sol.level === 4 && o.owned.noir.level === 2 && o.selected === 'noir' && !o.owned.fenn && !o.owned.kite && !o.owned.aurel, '옛 저장(3종) 그대로, 새 3종은 미보유');
      const bad = sanitizeAvatars({ owned: { kite: { level: 0, shards: 2.7 }, aurel: { level: 'x' }, zzz: { level: 3 } }, selected: 'zzz' });
      assert(bad.owned.kite.level === 1 && bad.owned.kite.shards === 2 && bad.owned.aurel.level === 1 && !bad.owned.zzz && bad.selected === 'rina', '새 id 범위 보정·모르는 id 버림'); }
  }
  // ---- D(10~14): 무기 1칸 구조·무기 종류 파생·마이그레이션·무기 강화 비용·강화 이펙트 ----
  {
    // 슬롯 구조
    { const s = newState(); eq(SLOTS.length, 5, '장비 칸 5개'); eq(Object.keys(s.equipped).join(), SLOTS.join(), '시작 equipped = 5칸(무기·갑옷·신발·반지·목걸이)');
      eq(slotOf('bow'), 'weapon', '활 → 무기 칸'); eq(slotOf('dagger'), 'weapon', '단검 → 무기 칸'); eq(slotOf('ring'), 'ring', '반지 → 반지 칸');
      eq(s.equipped.weapon, 'bow_D_1', '시작 무기 = 활 D★1'); assert(s.items.dagger_D_1 && s.items.dagger_D_1.count === 1, '시작 단검은 보유 목록에'); eq(s.weapon, 'bow', '시작 = 활 모드'); }
    // 무기 장착 교체·종류 파생
    { const s = newState(), w = newWorld(); equip(s, 'dagger_D_1');
      eq(s.equipped.weapon, 'dagger_D_1', '단검 장착 → 무기 칸 교체'); eq(weaponKind(s), 'dagger', '무기 종류 파생 = 단검'); eq(s.weapon, 'dagger', 'state.weapon 즉시 갱신'); eq(s.items.bow_D_1.count, 1, '빠진 활은 보유 목록에 그대로');
      eq(s.equipped.armor, null, '무기 교체는 다른 칸에 영향 없음'); eq(Object.keys(s.equipped).length, 5, '교체 후에도 5칸');
      s.equipped.weapon = null; eq(weaponKind(s), 'bow', '무기 칸 비면 맨손 = 활 모드'); s.equipped.weapon = 'dagger_SS_4'; eq(weaponKind(s), 'bow', '없는 아이템 키 → 활 모드'); eq(weaponItem(s), null, '없는 아이템 → weaponItem null');
      s.skills.fern_flurry = { level: 1, cards: 0 }; equipItem(s, w, 'dagger_D_1'); w.monsters.push({ x: w.hero.x + 20, y: w.hero.y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0 });
      eq(castSkill(s, w, 'briar_volley'), false, '단검 장착: 활 스킬 버튼 비활성'); eq(castSkill(s, w, 'fern_flurry'), true, '단검 장착: 단검 스킬 발동');
      equipItem(s, w, 'bow_D_1'); assert(w.cooldowns.fern_flurry > 0, '활로 바꿔도 단검 스킬 쿨타임 유지(종류별)'); eq(castSkill(s, w, 'briar_volley'), true, '활로 교체 즉시 활 스킬 발동');
      const cd = w.cooldowns.fern_flurry; updateCombat(s, w, 0.5, () => 0.99); assert(w.cooldowns.fern_flurry < cd, '장착 안 한 무기 스킬 쿨타임도 줄어듦');
      eq(SKILL_SLOTS[s.weapon][0], 'briar_volley', '스킬 버튼 4칸 = 장착 무기 종류 슬롯'); }
    // 마이그레이션(옛 6칸 → 5칸)
    { const old = (eq6, weapon, extra = {}) => { const o = JSON.parse(serialize(newState())); o.equipped = eq6; o.weapon = weapon; Object.assign(o.items, extra); return deserialize(JSON.stringify(o)); };
      const cnt = (st) => Object.values(st.items).reduce((a, it) => a + it.count, 0);
      const both = { bow: 'bow_D_1', dagger: 'dagger_D_1', armor: null, boots: null, ring: null, necklace: null };
      let d = old(both, 'dagger'); assert(d && d.equipped.weapon === 'dagger_D_1' && d.weapon === 'dagger', '양손 장착 + weapon=dagger → 단검을 무기 칸에');
      assert(!('bow' in d.equipped) && !('dagger' in d.equipped) && Object.keys(d.equipped).join() === SLOTS.join(), '마이그레이션 후 5칸만'); eq(d.items.bow_D_1.count, 1, '반대 종류(활)는 보유 목록에 남음(손실 없음)');
      d = old(both, 'bow'); assert(d.equipped.weapon === 'bow_D_1' && d.weapon === 'bow' && d.items.dagger_D_1.count === 1, '양손 장착 + weapon=bow → 활, 단검 보유 유지');
      d = old({ ...both, dagger: null }, 'dagger'); assert(d.equipped.weapon === 'bow_D_1' && d.weapon === 'bow', '활만 장착(weapon=dagger) → 활 장착·활 모드');
      d = old({ ...both, bow: null, dagger: 'dagger_D_1' }, 'bow'); assert(d.equipped.weapon === 'dagger_D_1' && d.weapon === 'dagger', '단검만 장착 → 단검 장착·단검 모드');
      const o2 = JSON.parse(serialize(newState())); o2.items = { dagger_C_2: { count: 2, level: 3, opts: [] } }; o2.equipped = { bow: null, dagger: null, armor: null }; o2.weapon = 'dagger'; const e0 = deserialize(JSON.stringify(o2));
      assert(e0.equipped.weapon === 'bow_D_1' && e0.items.bow_D_1.count === 1 && e0.items.dagger_C_2.count === 2, '비어 있음 → 기본 활 D★1 지급·장착, 기존 보유 유지');
      d = old({ ...both, bow: null, dagger: null }, 'bow'); assert(d.equipped.weapon === 'bow_D_1' && d.items.bow_D_1.count === 1, '비어 있음 + 활 보유 → 그 활 장착(추가 지급 없음)');
      const big = { bow_A_3: { count: 2, level: 30, opts: [] }, dagger_S_1: { count: 1, level: 7, opts: [] }, armor_B_1: { count: 1, level: 2, opts: [] } };
      const src = JSON.parse(serialize(newState())); Object.assign(src.items, big); src.equipped = { bow: 'bow_A_3', dagger: 'dagger_S_1', armor: 'armor_B_1', boots: null, ring: null, necklace: null }; src.weapon = 'dagger';
      const before = Object.values(src.items).reduce((a, it) => a + it.count, 0); d = deserialize(JSON.stringify(src));
      eq(cnt(d), before, '마이그레이션 전후 아이템 총개수 같음'); assert(d.equipped.weapon === 'dagger_S_1' && d.items.dagger_S_1.level === 7 && d.items.bow_A_3.level === 30 && d.equipped.armor === 'armor_B_1', '강화 레벨·방어구 장착 유지');
      // 손상
      assert(deserialize(JSON.stringify({ ...JSON.parse(serialize(newState())), equipped: 'x' })).equipped.weapon === 'bow_D_1', 'equipped 문자열 → 기본값 복구(세이브 유지)');
      assert(deserialize(JSON.stringify({ ...JSON.parse(serialize(newState())), equipped: [1, 2] })).equipped.weapon === 'bow_D_1', 'equipped 배열 → 기본값 복구');
      d = old({ bow: 'ring_D_1', dagger: 42, armor: 'bow_D_1' }, 99, { ring_D_1: { count: 1, level: 1, opts: [] } }); assert(d.equipped.weapon === 'bow_D_1' && d.equipped.armor === null && d.weapon === 'bow', '잘못된 종류 키·숫자·weapon 값 → 기본값');
      const n = JSON.parse(serialize(newState())); n.equipped.weapon = 'armor_D_1'; n.items.armor_D_1 = { count: 1, level: 1, opts: [] }; eq(deserialize(JSON.stringify(n)).equipped.weapon, 'bow_D_1', '무기 칸에 방어구 키 → 거부');
      const nd = JSON.parse(serialize(newState())); nd.equipped.weapon = 'dagger_D_1'; nd.weapon = 'bow'; const nd2 = deserialize(JSON.stringify(nd)); eq(nd2.weapon, 'dagger', '새 형식: state.weapon은 장착 무기에서 다시 계산');
      eq(JSON.stringify(deserialize(serialize(nd2))), JSON.stringify(nd2), '새 형식 저장 왕복');
      const mi = {}; eq(migrateEquipped(undefined, mi, 'dagger').weapon, 'bow_D_1', 'migrateEquipped(없음) → 기본 활'); assert(mi.bow_D_1, 'migrateEquipped가 기본 활 지급'); }
    // 무기 강화 비용 배수(최대 레벨·곡선 유지)
    { eq(enhanceCost(0, 1, 'bow').stones, Math.ceil(1 * ENHANCE_WEAPON_MULT.stones), '무기 강화석 = ceil(k×L×배수)'); eq(enhanceCost(0, 1, 'bow').gold, Math.ceil(ENHANCE_GOLD_K * ENHANCE_WEAPON_MULT.gold), '무기 골드 배수');
      eq(enhanceCost(3, 10, 'dagger').stones, Math.ceil(8 * 10 * ENHANCE_WEAPON_MULT.stones), '단검도 무기 배수'); eq(enhanceCost(3, 10, 'armor').stones, 80, '방어구는 배수 없음'); eq(enhanceCost(3, 10).stones, 80, 'part 생략 = 기본 곡선');
      assert(ENHANCE_WEAPON_MULT.stones >= 2 && ENHANCE_WEAPON_MULT.stones <= 3, '무기 강화석 배수 2~3배');
      const s = newState(), c = enhanceCost(0, 1, 'bow'); s.cur.stones = c.stones - 1; s.cur.gold = 1e9; eq(enhanceBlock(s, 'bow_D_1'), '강화석 부족', '무기: 배수 비용보다 1 적으면 강화석 부족');
      s.cur.stones = c.stones; s.cur.gold = c.gold; assert(enhance(s, 'bow_D_1') && s.cur.stones === 0 && s.cur.gold === 0, '무기 강화: 배수 비용만큼 정확히 차감'); eq(maxItemLevel(0), 20, '무기 최대 레벨 그대로'); }
    // 강화 이펙트 단계·품질·상한
    { const hi = { level: 'high' }, lo = { level: 'low' };
      for (const L of [1, 2, 3, 4]) eq(weaponFx(L, 0, hi), null, `+${L} 효과 없음`);
      let f = weaponFx(5, 2, hi); assert(f.stage === 1 && f.sparkle > 0 && f.glow === 0 && f.ember > 0 && f.ember < weaponFx(15, 2, hi).ember && !f.trail && f.layers.length === 0, '+5 반짝임 + 불꽃 소량(층 없음)');
      f = weaponFx(10, 2, hi); assert(f.stage === 2 && f.glow > 0 && f.color === GRADE_COLOR[2], '+10 등급 색 외곽 발광');
      f = weaponFx(15, 2, hi); assert(f.stage === 3 && f.glow > weaponFx(10, 2, hi).glow && f.ember > 0, '+15 발광 + 불꽃/잎');
      f = weaponFx(20, 2, hi); assert(f.stage === 4 && f.aura > 0 && f.trail, '+20 오라 + 잔상');
      const f25 = weaponFx(25, 2, hi); assert(f25.extra === 1 && f25.color === GRADE_COLOR[3] && f25.sparkle > f.sparkle && f25.glow > f.glow, '+25 색·밀도 상승');
      eq(weaponFx(500, 6, hi).extra, WEAPON_ENHANCE_FX.maxExtra, '추가 단계 상한'); eq(weaponFx(500, 6, hi).color, GRADE_COLOR[6], '색은 SSS에서 멈춤');
      const l = weaponFx(20, 2, lo); assert(l.sparkle === 0 && l.ember === 0 && !l.trail && l.maxParts === 0 && l.glow > 0, '품질 low: 입자·잔상 끔, 발광 유지');
      eq(weaponFxStage(4), 0, '미리보기 단계 +4 = 0'); eq(weaponFxStage(5), 1, '미리보기 +5 = 1'); eq(weaponFxStage(12), 2, '미리보기 +12 = 2'); eq(weaponFxStage(40), 6, '미리보기 +40 = 6');
      // 12/05 백로그 3: 단계 층(누적) +10 룬 → +15 기둥 → +20 폭풍 → +25 충격파 → +30 후광
      eq(weaponFx(10, 0, hi).layers.join(), 'rune', '+10 룬 링'); eq(weaponFx(15, 0, hi).layers.join(), 'rune,pillar', '+15 + 기둥'); eq(weaponFx(20, 0, hi).layers.join(), 'rune,pillar,storm', '+20 + 폭풍');
      eq(weaponFx(25, 0, hi).layers.join(), 'rune,pillar,storm,shock', '+25 + 충격파'); eq(weaponFx(34, 0, hi).layers.join(), 'rune,pillar,storm,shock,halo', '+30 + 후광');
      eq(castTier(1, 0), 1, '시전 1단계(Lv1 B)'); eq(castTier(12, 0), 2, '시전 2단계(Lv12 B)'); eq(castTier(1, 2), 2, '시전 2단계(Lv1 S)'); eq(castTier(30, 0), 3, '시전 3단계(Lv30 B)'); eq(castTier(10, 4), 3, '시전 3단계(Lv10 SSS)');
      { const s = newState(), w = newWorld(), all = () => true, ids = (st) => auraLayers(st, w, all).map((L) => L.id + (L.back ? '/b' : '/f')).join();
        s.items.bow_S_1 = { count: 1, level: 9, opts: [] }; equip(s, 'bow_S_1'); eq(ids(s), '', '+9 무기·세트 없음 → 오라 층 없음');
        s.items.bow_S_1.level = 10; eq(ids(s), 'fx_wfx_rune_bow/b', '+10 활 룬 링(뒤)');
        s.items.bow_S_1.level = 30; eq(ids(s), 'fx_wfx_rune_bow/b,fx_wfx_pillar_bow/b,fx_wfx_aura_bow/b,fx_wfx_halo_bow/f', '+30 활: 링·기둥·폭풍·후광(충격파는 주기 단발)');
        s.items.dagger_S_1 = { count: 1, level: 15, opts: [] }; equip(s, 'dagger_S_1'); eq(ids(s), 'fx_wfx_rune_dagger/b,fx_wfx_pillar_dagger/b', '+15 단검: 단검 전용 시트');
        for (const k of ['armor_S_1', 'boots_S_1']) { s.items[k] = { count: 1, level: 1, opts: [] }; equip(s, k); }
        eq(bestSet(s)?.n, 3, '세트 3부위'); assert(ids(s).startsWith('fx_set_ring_4/b'), '세트 2부위↑ → 발밑 세트 링(세트 색 = 등급 S)');
        for (const k of ['ring_S_1', 'necklace_S_1']) { s.items[k] = { count: 1, level: 1, opts: [] }; equip(s, k); }
        assert(ids(s).includes('fx_set_aura_4'), '세트 5부위 → 세트 오라'); eq(auraLayers(s, w, (id) => id !== 'fx_set_aura_4').some((L) => L.id === 'fx_set_aura_4'), false, '시트 없는 층은 건너뜀');
        const q1 = FX_QUALITY.level; FX_QUALITY.level = 'high';
        try {
          const w5 = newWorld(); stepWeaponFx(s, w5, 0.02); eq(w5.flash, null, '불러온 직후 5부위는 개방 연출 없음');
          for (let i = 0; i < 300; i++) stepWeaponFx(s, w5, 0.05);
          const nSet = w5.wfx.dots.filter((d) => d.tag === 'set').length; assert(nSet > 0 && nSet <= SET_FX.maxParts, `세트 입자 상한 ${SET_FX.maxParts} (지금 ${nSet})`);
          unequipSlot(s, 'necklace'); stepWeaponFx(s, w5, 0.02); equip(s, 'necklace_S_1'); stepWeaponFx(s, w5, 0.02); assert(w5.flash && w5.flash.a < 1, '5부위 완성 순간 → 약한 흰 번쩍임(개방 연출)');
          assert(w5.wfx.dots.length <= UPGRADE_FX.maxDots, '도트 입자 상한');
          const w6 = newWorld(); upgradeFx(w6, 'up', 100, 100); assert(w6.flash && w6.shake && w6.wfx.dots.length > 0, '강화 성공 연출: 번쩍임·흔들림·불티');
          const w7 = newWorld(); upgradeFx(w7, 'fail', 100, 100); assert(!w7.flash && !w7.shake && w7.wfx.dots.length === 0, '강화 실패 연출: 연기만(번쩍임·흔들림 없음)');
          const w8 = newWorld(); levelFx(w8, 'skill'); eq(w8.wfx.dots.length, UPGRADE_FX.lvDots, '스킬 레벨업: 도트 입자');
          const w9 = newWorld(); castTierFx(w9, 1, 0, 0); eq(w9.wfx.dots.length, 0, '시전 1단계: 추가 연출 없음'); castTierFx(w9, 3, 0, 0); eq(w9.wfx.dots.length, CAST_TIER.dots[2], '시전 3단계: 도트 입자 dots[2]');
          const w10 = newWorld(); w10.wfx.pendingLv = 'avatar'; w10.summonFx = {}; stepWeaponFx(newState(), w10, 0.02); eq(w10.wfx.pendingLv, 'avatar', '소환 연출 중엔 아바타 레벨업 연출 대기'); w10.summonFx = null; stepWeaponFx(newState(), w10, 0.02); assert(!w10.wfx.pendingLv && w10.wfx.dots.length > 0, '소환 연출이 끝나면 아바타 레벨업 연출');
        } finally { FX_QUALITY.level = q1; }
      }
      const q0 = FX_QUALITY.level; FX_QUALITY.level = 'high';
      try {
        const s = newState(), w = newWorld(); s.items.bow_S_1 = { count: 1, level: 50, opts: [] }; equip(s, 'bow_S_1'); let maxN = 0;
        for (let i = 0; i < 200; i++) { stepWeaponFx(s, w, 0.05); maxN = Math.max(maxN, w.wfx.parts.length); }
        assert(maxN > 0 && maxN <= WEAPON_ENHANCE_FX.maxParts, `강화 입자 동시 상한 ${WEAPON_ENHANCE_FX.maxParts} (최대 ${maxN})`);
        w.hero.anim.name = 'bow'; for (let i = 0; i < 20; i++) stepWeaponFx(s, w, 0.02); assert(w.wfx.trail.length > 1 && w.wfx.trail.length <= WEAPON_ENHANCE_FX.trailLen, '+20 이상 공격 중 잔상 점 기록(상한)');
        w.hero.anim.name = 'idle'; for (let i = 0; i < 20; i++) stepWeaponFx(s, w, 0.02); eq(w.wfx.trail.length, 0, '공격이 끝나면 잔상 사라짐');
        FX_QUALITY.level = 'low'; w.hero.anim.name = 'bow'; stepWeaponFx(s, w, 0.05); assert(w.wfx.parts.length === 0 && w.wfx.trail.length === 0, '품질 low: 강화 입자·잔상 0');
        FX_QUALITY.level = 'high'; s.items.bow_S_1.level = 4; stepWeaponFx(s, w, 0.05); eq(w.wfx.parts.length, 0, '+4 이하: 입자 없음');
        const s2 = newState(), w2 = newWorld(); s2.cur.stones = 1e6; s2.cur.gold = 1e9; assert(enhanceItem(s2, w2, 'bow_D_1') && w2.wfx.flash > 0, '장착 무기 강화 성공 → 번쩍임');
        const w3 = newWorld(); s2.items.armor_D_1 = { count: 1, level: 1, opts: [] }; assert(enhanceItem(s2, w3, 'armor_D_1') && w3.wfx.flash === 0, '방어구 강화는 무기 번쩍임 없음');
        s2.items.bow_D_1.level = 20; assert(!enhanceItem(s2, w3, 'bow_D_1') && w3.wfx.flash === 0, '강화 실패(최대 레벨) → 번쩍임 없음');
      } finally { FX_QUALITY.level = q0; }
    }
    if (typeof document !== 'undefined') { eq(document.getElementById('swap'), null, 'HUD에 무기 스왑 버튼 없음'); }
  }

  // ---- E1: 스킬 버튼 쿨 표시·쿨 표 분산·골드 곡선·스테이지 선택/반복 사냥·자동 진행·XP 퍼센트·저장 ----
  { // 쿨 스윕·표시 규칙
    eq(cdView(0, 5).on, false, '쿨 없음 → 스윕 없음'); eq(cdView(0, 5).text, '', '쿨 없음 → 숫자 없음'); eq(cdView(5, 5).deg, 0, '막 시전 = 스윕 0도(전부 어두움)'); eq(cdView(5, 5).text, '5', '남은 5초');
    eq(cdView(2.5, 5).deg, 180, '절반 지남 = 180도'); eq(cdView(2.5, 5).text, '3', '1초 이상은 올림 정수'); eq(cdView(0.42, 5).text, '0.5', '1초 미만은 소수 1자리'); eq(cdView(9, 5).deg, 0, '쿨 > 최대(쿨 표 변경 직후)는 0도로 자름');
    let mono = true; for (let t = 5; t > 0; t -= 0.25) if (cdView(t - 0.25, 5).on && cdView(t - 0.25, 5).deg < cdView(t, 5).deg) mono = false; assert(mono, '스윕 각도는 시간이 갈수록 커짐(시계 방향)');
    assert(CD_MAX_ALPHA <= 0.35, '스윕 어두운 막 알파 ≤ 0.35');
    eq(cdEdge(0, 5), 'cast', '쿨 시작 = 시전 번쩍임'); eq(cdEdge(2, 1.9), '', '쿨 진행 중 = 없음'); eq(cdEdge(0.1, 0), 'ready', '쿨 끝 = 준비 펄스'); eq(cdEdge(0, 0), '', '계속 준비 = 없음'); eq(cdEdge(undefined, 0), '', '처음 = 없음'); }
  { // 쿨 표: 3~13초, 같은 쿨 3개 이상 없음, 무기별 위력/쿨 비례(초당 배수 ±15%), 버프 가동률 40~55%
    const act = Object.keys(SKILLS).filter((id) => SKILLS[id].kind !== 'passive'), cnt = {};
    for (const id of act) { const c = SKILLS[id].cd; assert(c >= 3 && c <= 13, `쿨 ${id} ${c}초 ∈ 3~13`); cnt[c] = (cnt[c] || 0) + 1; }
    assert(Object.values(cnt).every((n) => n < 3), '같은 쿨 3개 이상 겹치지 않음'); assert(Object.keys(cnt).length >= 6, '쿨 값 6종 이상으로 분산');
    for (const wpn of ['bow', 'dagger']) {
      const dmg = SKILL_SLOTS[wpn].filter((id) => SKILLS[id].kind !== 'buff'), rate = dmg.map((id) => skillPower(id) / SKILLS[id].cd), avg = rate.reduce((a, b) => a + b, 0) / rate.length;
      assert(rate.every((r) => Math.abs(r / avg - 1) <= 0.15), `${wpn}: 위력/쿨 단순 비례(±15%)`);
      assert(new Set(SKILL_SLOTS[wpn].map((id) => SKILLS[id].cd)).size === 4, `${wpn}: 버튼 4칸 쿨이 서로 다름(몰림 방지)`);
      for (const id of SKILL_SLOTS[wpn]) if (SKILLS[id].kind === 'buff') { const u = SKILLS[id].dur / SKILLS[id].cd; assert(u >= 0.4 && u <= 0.55, `${id} 가동률 40~55%`); } }
    eq(skillPower('briar_volley'), 4.5, 'skillPower multi = hits×mult'); eq(skillPower('gale_rain'), 8, 'skillPower rain = ticks×mult'); eq(skillPower('hawkeye'), 0, 'skillPower 버프 0'); }
  { // 골드 곡선
    let up = true; for (let s = 2; s <= 150; s++) if (killGold(s) <= killGold(s - 1)) up = false; assert(up, '골드: 1~150 단조 증가');
    assert(killGold(1) >= 3 && killGold(1) <= 5, `골드: 스테이지 1 = ${killGold(1)} (3~5)`); assert(killGold(10) >= 40 && killGold(10) <= 80, `골드: 스테이지 10 = ${killGold(10)} (40~80)`); assert(killGold(50) >= 2000, `골드: 스테이지 50 = ${killGold(50)} (수천)`);
    eq(killReward(10).gold, killGold(10), 'killReward 골드 = killGold'); eq(killGold(1), GOLD_ANCHORS[0][1], '앵커 1');
    for (const s of [10, 30, 50, 100]) { const k = killReward(s).gold, big = bossReward(s).gold, mini = bossReward(s - 1).gold; assert(big >= 15 * k && big <= 30 * k, `대보스 ${s} 골드 = 일반 ×15~30`); assert(mini > killReward(s - 1).gold && mini < big, `소형 ${s - 1}: 일반 < 소형 < 대보스`); }
    for (const [s, g, L] of [[1, 0, 2], [10, 0, 15], [20, 2, 15], [30, 3, 20], [50, 4, 25], [75, 5, 30], [100, 6, 50]]) { const n = 20 * killGold(s) / enhanceCost(g, L, 'bow').gold; assert(n >= 1 && n <= 4, `골드: 스테이지 ${s} 20처치 = 무기 강화 ${n.toFixed(1)}회분(1~4)`); }
    eq(calcOffline(3600e3, 50, 0.2).gold, 720 * killGold(50), '오프라인: 새 곡선(현재 스테이지)');
    assert(MISSIONS.find((m) => m.id === 'gold').need <= 100 * killGold(10), '미션 골드 N: 스테이지 10 처치 100마리 안에 달성 가능');
    { const s = newState(), w = newWorld(); s.stage.current = s.stage.best = 60; killEnemy(s, w, { x: 400, y: 300, boss: false }); const g = w.texts.find((t) => t.txt.endsWith(KO.ui.gold));
      assert(/^\+\d+(\.\d+)?K 골드$/.test(g.txt), `부유 텍스트 약어: ${g.txt}`); assert(w.drops.some((d) => d.kind === 'stone'), '강화석은 필드 드랍'); assert(!w.texts.some((t) => t.txt.endsWith(KO.ui.stone)), '강화석 글자는 처치 때가 아니라 획득 때');
      updateDrops(s, w, DROPS.pickup.delay + DROPS.pickup.fly); const st = w.texts.find((t) => t.txt.endsWith(KO.ui.stone)); assert(st && Math.abs(st.x - w.hero.x) < 1, '획득 글자는 Rine 위'); eq(w.drops.length, 0, '날아온 드랍은 모두 획득'); } }
  { // 스테이지 선택·반복 사냥
    const mk = (cur, best, auto = true) => { const s = newState(), w = newWorld(); s.stage.current = cur; s.stage.best = best; s.autoBoss = auto; return { s, w }; };
    { const { s } = mk(10, 10); eq(canSelectStage(s, 0), false, '선택: 0 잠김'); eq(canSelectStage(s, 1), true, '선택: 1 가능'); eq(canSelectStage(s, 10), true, '선택: 최고 가능'); eq(canSelectStage(s, 11), false, '선택: 최고 초과 잠김'); eq(canSelectStage(s, 2.5), false, '선택: 정수만'); }
    { const { s, w } = mk(10, 10); s.stage.kills = 7; eq(selectStage(s, w, 3), true, '선택: 3으로 이동'); assert(s.stage.current === 3 && s.stage.best === 10 && s.stage.kills === 0, '선택: 현재 3·최고 유지·처치 0');
      assert(isFarm(s) && huntMode(s) === 'farm', '지난 스테이지 = 반복 사냥'); eq(selectStage(s, w, 3), false, '같은 스테이지 재선택 무효'); eq(selectStage(s, w, 11), false, '잠긴 스테이지 무효');
      const kv = killBarView(s); assert(kv.inf && kv.text === KO.ui.repeat && kv.fill === 1, '처치 바: ∞ + 반복 사냥');
      const g0 = s.cur.gold; let kills = 0;
      for (let i = 0; i < 400 && kills < 30; i++) { w.spawnTimer = 0; updateStage(s, w, 0.1); if (w.monsters[0]) { killEnemy(s, w, w.monsters[0]); kills++; } }
      eq(kills, 30, '반복 사냥: 몬스터가 끝없이 나옴(30마리)'); eq(s.stage.kills, 0, '반복 사냥: 처치 수 안 셈'); assert(!s.stage.inBoss && !w.boss && !w.intro, '반복 사냥: 보스 미등장'); eq(s.stage.current, 3, '반복 사냥: 스테이지 고정');
      eq(s.cur.gold - g0, 30 * killGold(3), '반복 사냥 골드 = 그 스테이지 곡선');
      s.stage.kills = KILLS_PER_STAGE; eq(canChallengeBoss(s), false, '반복 사냥: 도전 불가'); eq(challengeVisible({ ...s, autoBoss: false }), false, '반복 사냥: [보스 도전] 숨김'); eq(killOutcome(s), 'none', '반복 사냥: 보스 진입 없음'); updateStage(s, w, 0.1); assert(!s.stage.inBoss, '반복 사냥: 자동 진행 켜져도 보스 없음');
      s.stage.kills = 0; onHeroDeath(s, w); reviveHero(s, w); assert(!s.stage.inBoss && s.stage.current === 3, '반복 사냥: 사망·부활 후에도 같은 스테이지, 보스 없음');
      eq(calcOffline(3600e3, s.stage.current, 0.2).gold, 720 * killGold(3), '오프라인: 반복 사냥 스테이지 기준');
      eq(goBest(s, w), true, '자동 후퇴 종료 → 최고 스테이지'); assert(!isFarm(s) && huntMode(s) === 'progress', '최고 스테이지 + 자동 진행 켜짐 = 진행'); const kv2 = killBarView(s); assert(!kv2.inf && kv2.text === '처치 0/20', '처치 바: 처치 n/20'); }
    { const { s, w } = mk(4, 4, true); s.stage.kills = KILLS_PER_STAGE - 1; killEnemy(s, w, { x: 0, y: 0, boss: false }); assert(s.stage.inBoss, '자동 진행 켜짐: 20처치 → 보스'); s.stage.current = 4; }
    { const { s, w } = mk(4, 4, false); eq(huntMode(s), 'repeat', '자동 진행 꺼짐 = 현재 스테이지 반복 사냥'); let v = killBarView(s); assert(v.inf && v.text.includes(KO.ui.repeat) && v.text.includes('0/20'), '꺼짐: ∞ + 처치 수');
      s.stage.kills = KILLS_PER_STAGE - 1; killEnemy(s, w, { x: 0, y: 0, boss: false }); assert(!s.stage.inBoss && challengeVisible(s), '꺼짐: 20처치 → 보스 없이 [보스 도전] 표시'); v = killBarView(s); assert(v.text.includes(KO.ui.bossReady), '꺼짐: 보스 도전 가능 문구');
      w.spawnTimer = 0; updateStage(s, w, 0.1); assert(w.monsters.length > 0 && !s.stage.inBoss, '꺼짐: 계속 사냥'); eq(challengeBoss(s, w), true, '꺼짐: 버튼으로만 보스'); }
    { const { s, w } = mk(7, 7); s.stage.inBoss = true; updateStage(s, w, 0.1); for (let i = 0; i < 10; i++) updateStage(s, w, 0.1); assert(w.boss, '보스전 중');
      eq(selectStage(s, w, 2), true, '보스전 중 선택 → 이동'); assert(!s.stage.inBoss && !w.boss && !s.stage.bossRetry, '보스전 취소'); }
    { const o = { ...newState(), autoBoss: false, stage: { current: 3, best: 10, kills: 5, bossRetry: false, inBoss: false } }, b = deserialize(serialize(o));
      assert(b.stage.current === 3 && b.stage.best === 10 && b.autoBoss === false && isFarm(b), '저장 → 복구: 선택 스테이지·최고·자동 진행 유지(반복 사냥 계속)');
      const c = deserialize(JSON.stringify({ ...newState(), stage: { current: 12.7, best: 10, kills: 99 } })); assert(c.stage.current === 12 && c.stage.best === 12 && c.stage.kills === KILLS_PER_STAGE, '손상 저장: 정수화·best ≥ current·처치 상한'); }
    assert(STAGE_TAB !== MISSION_TAB && STAGE_TAB >= TABS.length, '스테이지 패널 인덱스 = 탭 밖');
    // F1: 선택 가능 판정(클리어 + 진행 중만) · [보스 도전] 버튼 · ?dev 쿼리
    { const { s } = mk(5, 25); eq(stageCell(s, 24), 'clear', '칸: best 미만 = 클리어'); eq(stageCell(s, 25), 'top', '칸: best = 진행 중'); eq(stageCell(s, 26), 'lock', '칸: best 이후 잠금');
      eq(stageCell(s, 0), 'lock', '칸: 0 잠금'); eq(stageCell(s, 1.5), 'lock', '칸: 정수만'); eq(canSelectStage(s, 26), false, '선택: 클리어 안 한 스테이지 불가');
      eq(chapterClears(s, 1), 20, '챕터 1 클리어 20/20'); eq(chapterClears(s, 21), 4, '챕터 2 클리어 4/20'); eq(chapterClears(s, 41), 0, '챕터 3 클리어 0'); }
    { const { s, w } = mk(3, 10, false); let v = challengeView(s); eq(v.show, false, '지난 스테이지(반복 사냥): [스테이지 도전] 버튼 없음(12/06 제거)'); eq(stageChallenge(s, w), null, 'B 키: 지난 스테이지에서는 아무 일 없음'); assert(s.stage.current === 3, 'B 키: 스테이지 이동 없음');
      eq(selectStage(s, w, 10), true, '선택 패널 최고 칸으로는 여전히 이동'); assert(s.stage.current === 10 && s.stage.kills === 0 && !s.stage.inBoss && s.autoBoss === false, '이동: 최고 스테이지 0/20, 자동 진행 꺼짐 유지');
      v = challengeView(s); assert(v.show && v.act === null && !v.blink && v.label === '보스 도전' && v.sub === '처치 0/20', '최고 + 꺼짐 + 20 미만: 회색 처치 n/20');
      eq(stageChallenge(s, w), null, '20 미만: 눌러도 무효'); s.stage.kills = KILLS_PER_STAGE; v = challengeView(s); assert(v.act === 'boss' && v.blink && v.sub === KO.ui.bossReady, '20/20: [보스 도전] 점멸');
      eq(stageChallenge(s, w), 'boss', '20/20: 보스 진입'); assert(s.stage.inBoss, '보스전 시작'); eq(challengeView(s).show, false, '보스전 중 숨김'); }
    { const { s, w } = mk(3, 10, true); eq(challengeView(s).show, false, '지난 스테이지 + 자동 켜짐: 버튼 숨김'); selectStage(s, w, 10); assert(s.stage.current === 10 && s.autoBoss && huntMode(s) === 'progress', '이동: 자동 진행 켜짐 유지 = 진행 모드');
      eq(challengeView(s).show, false, '최고 + 자동 켜짐: 버튼 숨김'); eq(goBest(s, w), false, '이미 최고 스테이지: 이동 없음'); }
    { const s = newState(); assert(s.stage.current === 1 && s.stage.best === 1, '새 게임: 항상 스테이지 1부터'); }
    { const { s, w } = mk(10, 10); s.stage.inBoss = true; eq(goBest(s, w), true, '패널 최고 칸(보스전 중) → 0/20부터 다시'); assert(!s.stage.inBoss && s.stage.kills === 0, '보스전 취소·0/20'); }
    eq(devBest(''), 1, '?dev 기본 best 1'); eq(devBest('?dev&reset'), 1, '?dev&reset best 1'); eq(devBest('?dev&best=80'), 80, '?dev&best=80'); eq(devBest('?dev&best=abc'), 1, 'best 잘못된 값 → 1'); eq(devBest('?best=0'), 1, 'best 0 → 1'); eq(devBest('?best=12.9'), 12, 'best 소수 → 내림');
    { const a = newState(); devGrant(a, devBest('?dev&reset')); assert(a.stage.best === 1 && a.stage.current === 1 && !isFarm(a) && huntMode(a) === 'progress' && a.cur.gold >= 100000, '?dev&reset: 지급 + 스테이지 1 진행 모드');
      const b = newState(); devGrant(b, devBest('?dev&reset&best=80')); assert(b.stage.best === 80 && b.stage.current === 1 && isFarm(b), '?dev&best=80: 최고 80·스테이지 1 반복 사냥'); } }
  { // XP 퍼센트
    eq(pctText(0, 75), '0.0%', 'XP 0%'); eq(pctText(37.5, 75), '50.0%', 'XP 50.0%'); eq(pctText(74.99, 75), '99.9%', 'XP 내림(가득 차기 전 100% 아님)'); eq(pctText(75, 75), '100.0%', 'XP 100%');
    eq(pctText(5, 0), '0.0%', 'need 0 → 0%'); eq(pctText(NaN, 10), '0.0%', 'NaN → 0%'); eq(pctText(1, 3, 0), '33%', '소환 XP 정수 %'); eq(pctText(200, 100), '100.0%', '넘침은 100%'); }
  { // ---- E2: 소환 카테고리·50회·결과 카드 ----
    // 카테고리 선택 상태 전이·Esc 뒤로
    eq(TABS[SUMMON_TAB], '소환', '소환 탭 인덱스'); eq(summonPick('pet'), 'pet', '카테고리 카드 → 펫 소환 화면'); eq(summonPick('nope'), null, '모르는 종류 → 카테고리 선택');
    eq(JSON.stringify(escStep(SUMMON_TAB, 'equip')), JSON.stringify({ tab: SUMMON_TAB, sum: null }), 'Esc: 소환 화면 → 카테고리 선택(탭 유지)');
    eq(JSON.stringify(escStep(SUMMON_TAB, null)), JSON.stringify({ tab: -1, sum: null }), 'Esc: 카테고리 선택 → 닫기'); eq(escStep(0, null).tab, -1, 'Esc: 다른 탭은 바로 닫기');
    for (const t in SUMMON.types) assert(Array.isArray(SUMMON.types[t].icon) && /[가-힣]/.test(SUMMON.types[t].desc || ''), `카테고리 카드 대표 그림·한글 설명: ${t}`);
    eq(SUMMON.types.equip.icon.join(), 'items6_bow,4', '장비 카드 대표 = items6_bow S칸');
    // 1/10/50회 비용(1:10:50)·횟수만큼 반복·XP·미션
    eq(SUMMON.counts.join(), '1,10,50', '소환 버튼 1·10·50회');
    for (const [t, c] of [['equip', 30], ['skill', 30], ['pet', 30], ['avatar', 40]]) eq([1, 10, 50].map((n) => summonCost(n, t)).join(), [c, c * 10, c * 50].join(), `${t} 비용 1:10:50`);
    { const s = newState(); s.cur.gems = 1500; const day = s.missions.prog.summon || 0, r = summon(s, 'equip', 50, () => 0.2);
      eq(r && r.length, 50, '50회 결과 50개'); eq(s.cur.gems, 0, '50회 1500젬 차감'); eq(s.summon.equip.xp, 50 - SUMMON.xpNeed[0], '50회 XP +50(50 도달 → 레벨업 후 이월 0)'); eq(s.summon.equip.level, 2, '50회 중 소환 레벨업');
      eq((s.missions.prog.summon || 0) - day, 50, '50회 → 미션 소환 +50'); eq(summon(s, 'equip', 50), null, '젬 부족 → 50회 불가'); eq(summon({ ...s, cur: { gems: 1e6 } }, 'equip', 7), null, '허용 횟수 외(7회) 불가'); }
    { const s = newState(); s.cur.gems = 2000; s.summon.avatar.xp = SUMMON.xpNeed[0] - 5; const r = summon(s, 'avatar', 50, () => 0.5); eq(r.length, 50, '아바타 50회'); eq(s.cur.gems, 0, '아바타 50회 2000젬'); eq(s.summon.avatar.level, 2, '50회 중간 레벨업'); eq(s.summon.avatar.xp, 45, '레벨업 후 남은 45회 XP'); }
    // 50회 등급 요약
    eq(gradeSummary(['C', 'S', 'D', 'SS', 'C', 'A', 'S', 'D', 'C']), 'SS 1 · S 2 · A 1 · C 3 · D 2', '등급 요약: 높은 등급부터, 0개 등급 생략'); eq(gradeSummary(['b', 'sss', 'B']), 'SSS 1 · B 2', '등급 요약: 소문자 합산');
    { const g50 = Array.from({ length: 50 }, (_, i) => (i === 37 ? 'SS' : i % 7 === 0 ? 'A' : 'D')), f = newSummonFx(g50.map((g) => ({ grade: g, name: 'x' })));
      eq(f.summary, gradeSummary(g50), '50회 연출 상태에 요약'); eq(newSummonFx([{ grade: 'D' }]).summary, '', '1회는 요약 없음');
      const p = f.plan; eq(p.top, 37, '50회: 최고 등급(SS) 강조'); eq(p.order[49], 37, '50회: 강조 카드 마지막 공개');
      eq(perCardOf(50), SUMMON_FX.perCardMany, '50회 카드 간격 = perCardMany'); eq(perCardOf(10), SUMMON_FX.perCard, '10회 간격 그대로');
      assert(Math.abs(p.burstAt - (SUMMON_FX.gather + 49 * SUMMON_FX.perCardMany)) < 1e-9 && p.total < 6, `50회 총 시간 ${p.total.toFixed(2)}초(6초 미만)`);
      const R = cardRects(50); eq(new Set(R.map((r) => r.y)).size, 5, '50장: 5행'); eq(new Set(R.map((r) => r.x)).size, 10, '50장: 10열');
      assert(R.every((r) => r.x >= 0 && r.x + r.w <= W && r.y >= SUMMON_FX.summary.y + SUMMON_FX.summary.size && r.y + r.h <= H - 14), '50장: 화면 안·요약 띠 아래·안내 문구 위');
      assert(R.every((a, i) => R.every((b, j) => i === j || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)), '50장: 겹침 없음');
      skipSummonFx(f); assert(f.flipped.every(Boolean) && summonFxInput(f) === 'close', '50회 건너뛰기 → 전부 공개, 다음 입력 = 닫기'); }
    // 1회 카드: Rine를 가리지 않음
    { const hb = heroBox(480, 337), r = cardRects(1, hb)[0], ov = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      assert(!ov(r, hb), '1회 카드: 시작 위치 Rine와 겹치지 않음'); eq(r.x, W / 2 - SUMMON_FX.card1.w / 2, '1회 카드: 겹치지 않으면 가운데');
      for (const [x, y] of [[480, 230], [300, 240], [700, 250], [134, 230], [826, 230]]) { const b = heroBox(x, y), c = cardRects(1, b)[0]; assert(!ov(c, b) && c.x >= 0 && c.x + c.w <= W, `1회 카드: Rine (${x},${y}) 피함·화면 안`); } }
    // 카드 그림 후보
    eq(JSON.stringify(cardPics({ type: 'equip', id: 'boots_A_2' })), JSON.stringify([['setgear_boots', 3], ['items6_boots', 3], ['items_boots', 1]]), '장비 카드: 세트 아이콘(금테 물빛 칸 3) → items6 A칸 → 옛 시트 폴백');
    eq(cardPics({ type: 'equip', id: 'bow_SSS_1' })[0].join(), 'setgear_bow,6', '장비 SSS 카드 = 세트 칸 6(깨어난 세계수)'); eq(cardPics({ type: 'equip', id: 'bow_SSS_1' })[1].join(), 'items6_bow,5', '세트 아이콘 없으면 items6 SS 칸');
    eq(cardPics({ type: 'equip', id: 'dagger_S_1' })[0].join(), 'items6_dagger,4', '단검 카드 = items6_dagger(세트 그림 없음)');
    { const mm = readJson2('design/export/pixel/MANIFEST-MAP.json'), parts = ['bow', 'armor', 'boots', 'ring', 'necklace'];
      for (const p of parts) { const m = mm?._new_ids?.['setgear_' + p]; assert(m && m.frames === SETS.length && m.frameW === 24, `세트 아이콘 시트 setgear_${p}: 칸 수 = SETS ${SETS.length}`); }
      for (let g = 0; g < SETS.length; g++) for (const p of parts) eq((setGearCell(p, g) || []).join(), `setgear_${p},${g}`, `세트 아이콘 칸 = SETS 인덱스: ${p} ${g}`);
      eq(setGearCell('dagger', 3), null, '단검 → null(items6_dagger 폴백)'); eq(setGearCell('bow', 7), null, '없는 세트 → null'); } eq(cardPics({ type: 'skill', id: 'gale_rain' })[0].join(), 'skill_gale_rain,0', '스킬 카드 = skill_*');
    eq(cardPics({ type: 'pet', id: 'pip' })[0].join(), 'pet_pip_idle,0', '펫 카드 = 대기 시트 0프레임'); eq(cardPics({ type: 'avatar', id: 'sol', portrait: 'sol_portrait' })[0].join(), 'sol_portrait,0', '아바타 카드 = 초상화');
    { const s = newState(); s.cur.gems = 1e4; for (const t in SUMMON.types) for (const r of summon(s, t, 10, () => 0.4)) assert(r.type === t && cardPics(r).length > 0 || (t === 'skill' && SKILLS[r.id].kind === 'passive'), `소환 결과 → 카드 그림 후보 ${t}`); }
    // 이름 줄바꿈(말줄임 없음)
    { const m = (s) => s.length * 10, L = wrapText('금지느러미 은정강 장화 ★1', 80, m);
      eq(L.join('|'), '금지느러미|은정강 장화|★1', '줄바꿈: 단어 단위'); eq(L.join(' '), '금지느러미 은정강 장화 ★1', '줄바꿈: 글자 손실 없음(★1 유지)');
      eq(wrapText('가나다라마바사', 30, m).join('|'), '가나다|라마바|사', '줄바꿈: 긴 단어는 글자 단위'); eq(wrapText('', 50, m).length, 0, '빈 이름 → 0줄'); } }
  { // ---- 10A: 신규 스킬 19개·새 효과 종류·장착 슬롯·합성·패시브·소환 확률·성능 상한 ----
    const NEW = ['fork_shot', 'homing_arrow', 'dew_burst', 'vine_net', 'star_fall', 'echo_draw', 'grove_wisp', 'dew_slash', 'venom_leaf', 'boomerang_scythe', 'moon_cut', 'gale_step', 'mist_twin', 'storm_eye', 'hawk_breath', 'moss_step', 'weak_sight', 'thin_out', 'steady_breath'];
    const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
    const mob = (x, y, hp = 1e9, o = {}) => ({ x, y, hp, maxHp: hp, atk: 0, eva: 0, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false, spd: 1e-9, ...o });
    const arena = (weapon, ids) => { const s = newState(), w = newWorld(); w.noAutoSkill = true; s.weapon = weapon; s.equipped.weapon = weapon === 'dagger' ? 'dagger_D_1' : 'bow_D_1';
      for (const id of ids) s.skills[id] = { level: 1, cards: 0 }; s.skillSlots = { [weapon]: [...ids, null, null, null, null].slice(0, 4) }; w.hero.atkTimer = 1e9; return { s, w }; };
    const run = (s, w, sec, dt = 0.02, rng = () => 0) => { for (let t = 0; t < sec - 1e-9; t += dt) updateCombat(s, w, dt, rng); };
    const hitDmg = (s, w, wm, k) => calcDamage(heroStats(s, w).atk, wm, k, true, heroStats(s, w).critDmg);   // rng 0 = 명중·치명
    // 표
    eq(NEW.filter((id) => SKILLS[id]).length, 19, '10A: 신규 스킬 19개'); eq(NEW.filter((id) => SKILLS[id].weapon === 'bow').length, 7, '10A: 활 7'); eq(NEW.filter((id) => SKILLS[id].weapon === 'dagger').length, 7, '10A: 단검 7');
    eq(NEW.filter((id) => SKILLS[id].kind === 'passive').length, 5, '10A: 패시브 5'); assert(NEW.every((id) => /[가-힣]/.test(skillName(id)) && skillName(id) !== id), '10A: 이름 전부 한글(i18n)');
    assert(NEW.every((id) => /[가-힣]/.test(skillDesc(SKILLS[id], 1, 1))), '10A: 효과 설명 한글'); eq(skillDesc(SKILLS.hawk_breath, 1, 10), '치명 피해 +5.0%p', '패시브 설명 %p'); eq(skillDesc(SKILLS.steady_breath, 1, 10), '스킬 쿨타임 감소 -2.0%', '쿨 감소 설명');
    eq(['homing', 'impact', 'zone', 'dot', 'boomerang', 'summon'].filter((k) => Object.values(SKILLS).some((s) => s.kind === k)).length, 6, '새 효과 종류 6개');
    { const act = Object.keys(SKILLS).filter((id) => SKILLS[id].kind !== 'passive');
      assert(act.every((id) => SKILLS[id].cd >= 3 && SKILLS[id].cd <= 12 && WEAPON_PARTS.includes(SKILLS[id].weapon)), '쿨 3~12초·무기 종류 지정(전 액티브)');
      for (const wp of WEAPON_PARTS) {
        const dmg = act.filter((id) => SKILLS[id].weapon === wp && SKILLS[id].kind !== 'buff'), r = dmg.map((id) => skillPower(id) / SKILLS[id].cd), avg = r.reduce((a, b) => a + b, 0) / r.length;
        assert(dmg.length === (wp === 'greatsword' ? 4 : 9) && r.every((x) => Math.abs(x / avg - 1) <= 0.15) && avg > 1 && avg < 1.2, `${wp}: 신규 포함 위력÷쿨 일정(평균 ${avg.toFixed(3)} ±15%)`);
        for (const id of act.filter((x) => SKILLS[x].weapon === wp && SKILLS[x].kind === 'buff')) { const u = SKILLS[id].dur / SKILLS[id].cd; assert(u >= 0.4 && u <= 0.55, `${id} 가동률 40~55%`); } }
      assert(near(skillPower('vine_net'), 5.4) && near(skillPower('venom_leaf'), 5) && near(skillPower('boomerang_scythe'), 6.6) && near(skillPower('grove_wisp'), 11.5) && near(skillPower('mist_twin'), 10) && near(skillPower('star_fall'), 13.2), 'skillPower 새 종류 계산');
      eq(near((SKILLS.vine_net.radius * 2) / (192 / 2 * FX_SCALE.fx_skill_vine_net), 1, 0.05), true, '덩굴 그물 시트 크기 = 반경 60'); eq(near((SKILLS.storm_eye.radius * 2) / (192 / 2 * FX_SCALE.fx_skill_storm_eye), 1, 0.05), true, '폭풍 소용돌이 시트 크기 = 반경 70');
      assert(Object.keys(SKILL_FX.variant).every((id) => SKILLS[id]), '색 변형 표 = 스킬 id'); }
    // ① 유도
    eq(steerAngle(0, Math.PI / 2, 0.1), 0.1, '유도: 한 번에 최대 회전만'); eq(steerAngle(1, 1.05, 0.5), 1.05, '유도: 가까우면 정확히'); assert(near(steerAngle(3, -3, 1), 3 + (2 * Math.PI - 6)), '유도: 짧은 쪽으로 돈다(±π 넘김)'); assert(homingTurn(5, 1) > homingTurn(5, 0), '유도: 시간이 갈수록 더 세게');
    { const { s, w } = arena('bow', ['homing_arrow']), m = mob(w.hero.x + 160, w.hero.y - 60); w.monsters.push(m); eq(castSkill(s, w, 'homing_arrow', () => 0), true, '길잡이 화살 발동');
      run(s, w, 0.26); const ps = w.projectiles.filter((p) => p.fx === 'fx_skill_homing_arrow'); eq(ps.length, 3, '유도탄 3발(꼬리 시트를 투사체에)'); eq(new Set(ps.map((p) => p.ang.toFixed(1))).size, 3, '유도탄: 벌어져 나가 각자 휨');
      run(s, w, 2); eq((1e9 - m.hp) / hitDmg(s, w, WEAPONS.bow.mult, 1.6), 3, '유도탄 3발 모두 명중(발당 1.6배)'); eq(w.projectiles.length, 0, '유도탄 소멸'); }
    { const { s, w } = arena('bow', ['homing_arrow']), m = mob(w.hero.x + 150, w.hero.y); w.monsters.push(m); castSkill(s, w, 'homing_arrow', () => 0);
      for (let i = 0; i < 150; i++) { m.y = w.hero.y - 90 + i * 1.2; updateCombat(s, w, 0.02, () => 0); } eq((1e9 - m.hp) / hitDmg(s, w, WEAPONS.bow.mult, 1.6), 3, '유도탄: 움직이는 대상도 따라가 명중'); }
    { const { s, w } = arena('bow', ['homing_arrow']), a = mob(w.hero.x + 150, w.hero.y), b = mob(w.hero.x + 170, w.hero.y + 60); w.monsters.push(a, b); castSkill(s, w, 'homing_arrow', () => 0); run(s, w, 0.3);
      a.hp = 0; w.monsters = [b]; run(s, w, 2); assert(b.hp < 1e9, '유도탄: 대상이 죽으면 다른 적으로'); }
    // ② 착탄 폭발
    eq(inBlast([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 51, y: 0 }], 0, 0, 50).length, 2, '폭발 범위: 반경 경계 포함');
    { const { s, w } = arena('bow', ['dew_burst']), a = mob(w.hero.x + 150, w.hero.y), b = mob(a.x + 40, a.y), c = mob(a.x + 90, a.y); w.monsters.push(a, b, c); castSkill(s, w, 'dew_burst', () => 0); run(s, w, 1);
      assert(a.hp < 1e9 && b.hp < 1e9, '이슬 폭죽: 반경 50 안 2마리 피해'); eq(c.hp, 1e9, '이슬 폭죽: 반경 밖 피해 없음'); eq(1e9 - a.hp, hitDmg(s, w, WEAPONS.bow.mult, 3), '이슬 폭죽: 3배'); }
    // ③ 장판·감속·견인
    eq(zoneTicks(3, 0.5), 6, '장판 틱 6회(3초/0.5초)');
    { const zs = [{ x: 0, y: 0, r: 60, slow: 0.5 }]; eq(zoneSlow(zs, { x: 10, y: 0 }), 0.5, '감속 안'); eq(zoneSlow(zs, { x: 70, y: 0 }), 0, '감속 밖'); eq(zoneSlow(zs, { x: 0, y: 0, boss: true }), 0, '보스 감속 면역'); eq(zoneSlow([{ ...zs[0], dead: true }], { x: 0, y: 0 }), 0, '끝난 장판 무시'); }
    { const z = [{ x: 0, y: 0, r: 70, pull: 90, pullR: 1.6 }]; assert(near(zonePull(z, { x: 100, y: 0 }, 0.1).x, 91), '견인: 초당 90px'); eq(zonePull(z, { x: 2, y: 0 }, 1).x, 0, '견인: 중심을 넘지 않음');
      eq(zonePull(z, { x: 200, y: 0 }, 0.1).x, 200, '견인: 반경×1.6 밖은 그대로'); eq(zonePull(z, { x: 100, y: 0, boss: true }, 0.1).x, 100, '견인: 보스 면역'); }
    { const { s, w } = arena('bow', ['vine_net']), a = mob(w.hero.x + 150, w.hero.y), far = mob(w.hero.x + 150, w.hero.y + 100); w.monsters.push(a, far); castSkill(s, w, 'vine_net', () => 0);
      eq(w.zones.length, 1, '덩굴 그물: 장판 생성'); assert(w.zones[0].x === a.x && w.zones[0].r === 60 && w.zones[0].life === 3, '덩굴 그물: 대상 위치 반경 60·3초'); run(s, w, 3.2);
      eq((1e9 - a.hp) / hitDmg(s, w, WEAPONS.bow.mult, 1.2 * 0.5), 6, '덩굴 그물: 6틱(초당 1.2배)'); eq(far.hp, 1e9, '덩굴 그물: 밖은 피해 없음'); eq(w.zones.length, 0, '덩굴 그물: 3초 뒤 사라짐'); }
    { const st0 = MON.stun; MON.stun = 0; const { s, w } = arena('bow', ['vine_net']), a = mob(w.hero.x + 160, w.hero.y, 1e9, { spd: 1 }); w.monsters.push(a); castSkill(s, w, 'vine_net', () => 0); const x0 = a.x; run(s, w, 0.5); MON.stun = st0;   // 피격 경직은 끄고 감속만
      assert(near(x0 - a.x, 0.5 * MON.speed * 0.5, 1), `덩굴 그물: 이동 속도 -50% (${(x0 - a.x).toFixed(1)}px/0.5초)`); }
    { const { s, w } = arena('dagger', ['storm_eye']), a = mob(w.hero.x + 30, w.hero.y), b = mob(a.x + 90, a.y); w.monsters.push(a, b); castSkill(s, w, 'storm_eye', () => 0); const c = { x: w.zones[0].x, y: w.zones[0].y }; run(s, w, 0.5);
      assert(Math.hypot(b.x - c.x, b.y - c.y) < 50, '폭풍 소용돌이: 반경 밖 적을 끌어당김'); run(s, w, 3); eq((1e9 - a.hp) / hitDmg(s, w, WEAPONS.dagger.mult, 3 * 0.5), 6, '폭풍 소용돌이: 6틱(초당 3배)'); }
    // ④ 중독
    assert(near(dotPerTick(3.8, 5, 0.5), 0.38), '중독 1틱 배수');
    for (const dt of [0.05, 0.3, 0.7]) { let n = 0; const d = { left: 5, tick: 0.5, tickT: 0.5 }; for (let t = 0; t < 6; t += dt) n += stepDot(d, dt); eq(n, 10, `중독 틱 총 10회(dt ${dt})`); }
    { const { s, w } = arena('dagger', ['venom_leaf']), m = mob(w.hero.x + 30, w.hero.y); w.monsters.push(m); castSkill(s, w, 'venom_leaf', () => 0); const hit = 1e9 - m.hp;
      eq(hit, hitDmg(s, w, WEAPONS.dagger.mult, 1.2), '독잎 찌르기: 즉시 1.2배'); assert(m.dot && m.dot.left === 5, '독잎 찌르기: 중독 5초'); const tick = m.dot.dmg; eq(tick, calcDamage(heroStats(s, w).atk, 0.7, 0.38, false, 0), '중독 1틱 = 총 3.8배/10');
      run(s, w, 2.5); w.cooldowns = {}; castSkill(s, w, 'venom_leaf', () => 0); eq(m.dot.left, 5, '다시 걸면 갱신(중첩 없음)'); const h2 = 1e9 - m.hp; run(s, w, 5.2);
      eq((1e9 - m.hp - h2) / tick, 10, '갱신 후 5초간 10틱'); eq(m.dot, null, '중독 끝'); }
    // ⑤ 왕복
    { eq(boomerangPoint(0, 10, 20, 1, 0, 150).x, 10, '왕복: 시작 = 원점'); eq(boomerangPoint(0.5, 10, 20, 1, 0, 150).x, 160, '왕복: 반환점 = 사거리'); assert(near(boomerangPoint(1, 10, 20, 1, 0, 150).x, 10), '왕복: 끝 = 원점');
      eq(boomerangPass(0.3), 0, '가는 길'); eq(boomerangPass(0.7), 1, '오는 길'); }
    { const { s, w } = arena('dagger', ['boomerang_scythe']), m = mob(w.hero.x + 30, w.hero.y), far = mob(w.hero.x + 220, w.hero.y), mid = mob(w.hero.x + 110, w.hero.y); w.monsters.push(m, far, mid); castSkill(s, w, 'boomerang_scythe', () => 0);
      assert(w.projectiles.some((p) => p.kind === 'boom' && p.fx === 'fx_skill_boomerang_scythe'), '회전 낫: 왕복 투사체(낫 시트)'); run(s, w, 1.2);
      eq((1e9 - m.hp) / hitDmg(s, w, WEAPONS.dagger.mult, 3.3), 2, '회전 낫: 2회 타격'); eq((1e9 - mid.hp) / hitDmg(s, w, WEAPONS.dagger.mult, 3.3), 2, '회전 낫: 경로 위 적도 2회'); eq(far.hp, 1e9, '회전 낫: 사거리 밖 0회'); eq(w.projectiles.length, 0, '회전 낫 돌아와 소멸'); }
    // ⑥ 소환체·분신
    eq(summonShots(7, 0.3), 23, '정령 7초 23발'); eq(summonShots(4, 0.4), 10, '분신 4초 10회');
    { const { s, w } = arena('bow', ['grove_wisp']), m = mob(w.hero.x + 150, w.hero.y); w.monsters.push(m); castSkill(s, w, 'grove_wisp', () => 0); eq(w.summons.length, 1, '숲지기 정령 1체');
      const seen = new Set(); for (let t = 0; t < 7.2; t += 0.02) { updateCombat(s, w, 0.02, () => 0); for (const p of w.projectiles) if (p.look === 'wisp') seen.add(p); }
      eq(seen.size, 23, '정령: 7초 동안 23발 자동 사격'); eq(w.summons.length, 0, '정령: 수명 끝 소멸'); run(s, w, 0.5); eq((1e9 - m.hp) / hitDmg(s, w, WEAPONS.bow.mult, 0.5), 23, '정령: 발당 평타 0.5배'); }
    { const { s, w } = arena('dagger', ['mist_twin']), m = mob(w.hero.x + 30, w.hero.y); w.monsters.push(m); castSkill(s, w, 'mist_twin', () => 0);
      eq(w.summons.filter((x) => x.twin).length, 2, '안개 분신 2체'); assert(w.summons[0].side !== w.summons[1].side, '분신: 양옆'); run(s, w, 4.1); const n = (1e9 - m.hp) / hitDmg(s, w, WEAPONS.dagger.mult, 0.5);
      assert(n >= 16 && n <= 20, `분신: 4초간 각 평타 0.5배로 근접 공격(${n}회, 최대 20)`); eq(w.summons.length, 0, '분신: 4초 뒤 소멸'); }
    { const { s, w } = arena('dagger', ['mist_twin']); w.monsters.push(mob(w.hero.x + 30, w.hero.y)); castSkill(s, w, 'mist_twin', () => 0); w.cooldowns = {}; castSkill(s, w, 'mist_twin', () => 0);
      eq(w.summons.length, SKILL_LIMITS.summons, '소환체 상한 3(오래된 것부터 제거)'); equipItem(s, w, 'bow_D_1'); eq(w.summons.length, 0, '무기 종류가 바뀌면 소환체 사라짐'); }
    // 성능 상한
    { const L = [1, 2, 3]; eq(pushCapped(L, 4, 3).join(), '1', '상한: 오래된 것부터 뺌'); eq(L.join(), '2,3,4', '상한: 새 것 유지');
      const P = [{ team: 'enemy' }, { team: 'hero', n: 1 }, { team: 'hero', n: 2 }]; pushCapped(P, { team: 'hero', n: 3 }, 2, (q) => q.team === 'hero'); eq(P.map((q) => q.n || q.team).join(), 'enemy,2,3', '상한: 조건에 맞는 것만 셈(적 탄환 유지)'); }
    { const { s, w } = arena('bow', ['vine_net']); w.monsters.push(mob(w.hero.x + 150, w.hero.y)); for (let i = 0; i < 6; i++) { w.cooldowns = {}; castSkill(s, w, 'vine_net', () => 0); }
      eq(w.zones.length, SKILL_LIMITS.zones, '장판 상한 4'); }
    { const { s, w } = arena('bow', ['fork_shot']); w.monsters.push(mob(w.hero.x + 170, w.hero.y)); for (let i = 0; i < 12; i++) { w.cooldowns = {}; castSkill(s, w, 'fork_shot', () => 0); }
      assert(w.projectiles.filter((p) => p.team === 'hero').length <= SKILL_LIMITS.projectiles, '영웅 투사체 상한 40'); }
    // 기존 kind 변형: 갈래살·별똥 낙하·이슬 베기·달그림자 처형·질풍 걸음·메아리 시위
    { const { s, w } = arena('bow', ['fork_shot']), m = mob(w.hero.x + 150, w.hero.y); w.monsters.push(m); castSkill(s, w, 'fork_shot', () => 0); const ps = w.projectiles.filter((p) => p.turn);
      eq(ps.length, 5, '갈래살: 동시에 5발'); const a = ps.map((p) => p.ang); assert(near(Math.max(...a) - Math.min(...a), 40 * Math.PI / 180), '갈래살: 부채꼴 40도'); run(s, w, 1.5); eq((1e9 - m.hp) / hitDmg(s, w, WEAPONS.bow.mult, 0.9), 5, '갈래살: 단일 대상 5발 0.9배'); }
    { const { s, w } = arena('bow', ['star_fall']), m = mob(w.hero.x + 150, w.hero.y); w.monsters.push(m); castSkill(s, w, 'star_fall', () => 0); run(s, w, 1.6); eq((1e9 - m.hp) / hitDmg(s, w, WEAPONS.bow.mult, 2.2), 6, '별똥 낙하: 6지점 × 2.2배'); }
    { eq(inArc({ x: 0, y: 0 }, [{ x: 30, y: 0 }, { x: -30, y: 0 }, { x: 20, y: 30 }, { x: 10, y: 40 }], 1, 0, 64, 120).length, 2, '전방 부채꼴 120도: 앞·50도 안만');
      const { s, w } = arena('dagger', ['dew_slash']), f = mob(w.hero.x + 30, w.hero.y), b = mob(w.hero.x - 34, w.hero.y); w.monsters.push(f, b); castSkill(s, w, 'dew_slash', () => 0);
      eq(1e9 - f.hp, hitDmg(s, w, WEAPONS.dagger.mult, 5.5), '이슬 베기: 앞 1회'); eq(b.hp, 1e9, '이슬 베기: 뒤는 안 맞음'); }
    { eq(execMult(SKILLS.moon_cut, { hp: 30, maxHp: 100 }), 2, '처형: 30% 이하 2배'); eq(execMult(SKILLS.moon_cut, { hp: 31, maxHp: 100 }), 1, '처형: 31%는 1배');
      const { s, w } = arena('dagger', ['moon_cut']), a = mob(w.hero.x + 30, w.hero.y), low = mob(w.hero.x + 200, w.hero.y); low.hp = 2e8; w.monsters.push(a, low); castSkill(s, w, 'moon_cut', () => 0);
      eq(2e8 - low.hp, hitDmg(s, w, WEAPONS.dagger.mult, 12), '달그림자 처형: HP 비율 낮은 적에게 6배×2'); eq(a.hp, 1e9, '처형: 다른 적은 그대로'); assert(Math.hypot(w.hero.x - low.x, w.hero.y - low.y) < 30, '처형: 대상 옆으로 이동'); }
    { const { s, w } = arena('dagger', ['gale_step']); w.monsters.push(mob(w.hero.x + 30, w.hero.y)); const b0 = heroStats(s, w); castSkill(s, w, 'gale_step', () => 0); const b1 = heroStats(s, w);
      assert(near(b1.speed / b0.speed, 1.5) && near(b1.dodge - b0.dodge, 0.4), '질풍 걸음: 이동 +50%·회피 +40%'); assert(buffView(w.buffs).some((v) => v.stat === 'move'), '질풍 걸음: 버프 표시');
      s.skills.gale_step.level = 50; w.cooldowns = {}; castSkill(s, w, 'gale_step', () => 0); eq(heroStats(s, w).dodge, STAT_CAP.dodge, '회피 상한'); run(s, w, 5.1); eq(heroStats(s, w).dodge, b0.dodge, '5초 뒤 버프 끝'); }
    { const { s, w } = arena('bow', ['echo_draw']); const m = mob(w.hero.x + 150, w.hero.y); w.monsters.push(m); castSkill(s, w, 'echo_draw', () => 0); eq(heroStats(s, w).echo, 1, '메아리 시위: echo 스탯');
      w.hero.atkTimer = 0; const seen = new Set(); for (let t = 0; t < 0.5; t += 0.02) { updateCombat(s, w, 0.02, () => 0); for (const p of w.projectiles) seen.add(p); } eq(seen.size, 2, '메아리 시위: 평타 2연발');
      const s2 = arena('bow', []); s2.w.monsters.push(mob(s2.w.hero.x + 150, s2.w.hero.y)); s2.w.hero.atkTimer = 0; const seen2 = new Set(); for (let t = 0; t < 0.5; t += 0.02) { updateCombat(s2.s, s2.w, 0.02, () => 0); for (const p of s2.w.projectiles) seen2.add(p); } eq(seen2.size, 1, '버프 없으면 1발'); }
    // 패시브 합산·전투 연결
    { const s = newState(), w = newWorld(), b = heroStats(s, w); for (const id of ['hawk_breath', 'moss_step', 'weak_sight', 'thin_out', 'steady_breath']) s.skills[id] = { level: 10, cards: 0 }; const a = heroStats(s, w);
      assert(near(a.critDmg - b.critDmg, 5) && near(a.dodge - b.dodge, 0.03) && near(a.bossDmg - b.bossDmg, 0.04) && near(a.monDmg, 0.04) && near(a.cdr, 0.02), '패시브 5종 합산(레벨 10)');
      assert(near(skillCd(s, 'briar_volley'), 4 * 0.98), '숨돌림: 쿨 -2%'); s.skills.steady_breath.level = 500; eq(skillCd(s, 'briar_volley'), 4 * (1 - STAT_CAP.cdr), '숨돌림 상한 20%');
      w.monsters.push(mob(w.hero.x + 150, w.hero.y)); w.noAutoSkill = true; castSkill(s, w, 'briar_volley', () => 0); assert(near(w.cooldowns.briar_volley, 3.2), '시전 쿨 = 감소 반영'); }
    { const dmgTo = (pas, boss) => { const { s, w } = arena('dagger', ['dew_slash']); if (pas) s.skills[pas] = { level: 100, cards: 0 }; const m = mob(w.hero.x + 30, w.hero.y, 1e9, { boss }); if (boss) w.boss = m; else w.monsters.push(m); castSkill(s, w, 'dew_slash', () => 0); return 1e9 - m.hp; };
      assert(near(dmgTo('thin_out', false) / dmgTo(null, false), 1.4, 0.01), '솎아내기: 일반 몬스터 피해 +40%(Lv100)'); assert(near(dmgTo('thin_out', true) / dmgTo(null, true), 1, 0.01), '솎아내기: 보스엔 없음');
      assert(near(dmgTo('weak_sight', true) / dmgTo(null, true), 1.4, 0.01), '약점 간파: 보스 피해 +40%(Lv100)'); assert(near(dmgTo('weak_sight', false) / dmgTo(null, false), 1, 0.01), '약점 간파: 일반엔 없음'); }
    // ⑦ 장착 슬롯
    { const s = newState(); eq(Object.keys(s.skills).length, 3, '새 게임: 시작 스킬 = 무기당 1개(활·단검·대검)'); eq(Object.keys(s.pets).join(), 'pip', '새 게임: 시작 펫 1마리'); eq(slotsOf(s, 'greatsword').filter(Boolean).join(), 'heavy_cleave', '대검 시작 스킬 = 묵직한 베기');
      let k = 0; const r = () => ((k = (k * 1664525 + 1013904223) >>> 0) / 4294967296); s.cur.gems = 1e6; s.weapon = 'bow'; const before = slotsOf(s, 'bow').join(); let got = null;
      for (let i = 0; i < 400 && !got; i++) { const o = summon(s, 'skill', 1, r)[0]; if (o.isNew && SKILLS[o.id].weapon === 'bow' && SKILLS[o.id].kind !== 'passive') got = o.id; }
      assert(got, '소환으로 새 활 스킬 획득'); eq(slotsOf(s, 'bow')[0], 'briar_volley', '새 스킬이 와도 기존 1번 칸 유지'); assert(slotsOf(s, 'bow').indexOf(got) > 0, '새 활 스킬이 빈 칸에 자동 배치'); assert(before !== slotsOf(s, 'bow').join() && s.skillSlots.bow.includes(got), '배치 저장'); }
    { const s = newState(), w = newWorld(); eq(slotsOf(s, 'bow').join(), 'briar_volley,,,,', '자동 배치: 보유한 활 스킬만 + 빈 칸(5칸)'); eq(slotsOf(s, 'dagger')[0], 'fern_flurry', '자동 배치: 단검');
      for (const id of ['grove_wisp', 'thorn_pierce', 'fork_shot', 'hawkeye', 'homing_arrow', 'fern_flurry']) s.skills[id] = { level: 1, cards: 0 };
      eq(slotsOf(s, 'bow').join(), 'grove_wisp,hawkeye,thorn_pierce,briar_volley,fork_shot', '자동 배치: 등급 높은 순 앞에서 5개(12/05 QA)'); eq(s.skillSlots, undefined, '자동 배치는 저장 안 함');
      eq(equipSkillBlock(s, 'bow', 'fern_flurry'), '무기 불일치', '단검 스킬은 활 슬롯 불가'); eq(equipSkillBlock(s, 'bow', 'gale_rain'), '미보유', '미보유 불가'); eq(equipSkillBlock(s, 'bow', 'homing_arrow'), '슬롯 가득', '5칸 가득'); eq(equipSkillBlock(s, 'bow', 'keen_fletching'), '무기 불일치', '패시브 슬롯 불가');
      eq(unequipSkill(s, 'bow', 'fork_shot'), true, '해제'); eq(slotsOf(s, 'bow').join(), 'grove_wisp,hawkeye,thorn_pierce,briar_volley,', '해제 → 빈 칸'); eq(equipSkill(s, 'bow', 'homing_arrow'), true, '장착');
      eq(slotsOf(s, 'bow')[4], 'homing_arrow', '첫 빈 칸에 장착'); eq(equipSkill(s, 'bow', 'homing_arrow'), false, '중복 장착 불가'); eq(slotsOf(s, 'dagger')[0], 'fern_flurry', '활 배치가 단검에 영향 없음');
      w.noAutoSkill = true; w.monsters.push(mob(w.hero.x + 150, w.hero.y)); eq(castSkill(s, w, 'fork_shot', () => 0), false, '해제한 스킬은 발동 안 됨'); eq(castSkill(s, w, 'grove_wisp', () => 0), true, '장착한 스킬은 발동');
      const r = deserialize(serialize(s)); eq(slotsOf(r, 'bow').join(), slotsOf(s, 'bow').join(), '저장·불러오기: 활 배치 유지'); eq(r.skillSlots.dagger, undefined, '저장: 단검은 자동 배치 그대로');
      equip(s, 'dagger_D_1'); eq(slotsOf(s, s.weapon)[0], 'fern_flurry', '무기를 바꾸면 그 무기 종류 배치 적용');
      const w2 = newWorld(); w2.monsters.push(mob(w2.hero.x + 20, w2.hero.y)); w2.hero.atkTimer = 1e9; updateCombat(s, w2, 0.02, () => 0); assert(w2.cooldowns.fern_flurry > 0, '자동 발동 = 슬롯 순서(오토 토글 없음, 항상 자동)'); }
    { const o = JSON.parse(serialize(newState())); delete o.skillSlots; const r = deserialize(JSON.stringify(o)); eq(r.skillSlots, undefined, '옛 저장(슬롯 없음) → 자동 배치'); eq(slotsOf(r, 'bow')[0], 'briar_volley', '옛 저장: 기존처럼 가시덤불 연사 1번');
      o.skillSlots = { bow: ['fern_flurry', 'x<y', 'briar_volley', 'briar_volley', 'thorn_pierce'], dagger: 'no' }; const g = deserialize(JSON.stringify(o)); eq(g.skillSlots.bow.join(), ',,briar_volley,,thorn_pierce', '손상 슬롯: 다른 무기·모르는 id·중복 → 빈 칸, 5칸');
      o.skillSlots = { bow: ['briar_volley', null, null, 'thorn_pierce'] }; const g4 = deserialize(JSON.stringify(o)); eq(g4.skillSlots.bow.length, 5, '옛 저장 4칸 → 5칸'); eq(g4.skillSlots.bow[4], null, '새 5번째 칸은 해금 조건 없이 빈 칸'); eq(g4.skillSlots.bow[3], 'thorn_pierce', '기존 4칸 배치 유지');
      { const a = JSON.parse(serialize(newState())); a.autoSkill = false; assert(!('autoSkill' in deserialize(JSON.stringify(a))), '옛 저장 autoSkill 필드 정리(스킬은 항상 자동)'); } eq(g.skillSlots.dagger, undefined, '손상 슬롯: 배열 아니면 자동');
      o.skillSlots = 5; eq(deserialize(JSON.stringify(o)).skillSlots, undefined, '손상 슬롯: 객체 아니면 자동'); eq(sanitizeSlots(null), undefined, 'sanitizeSlots null'); eq(autoSlots(newState(), 'dagger').length, 5, '자동 배치 5칸'); }
    // ⑧ 합성
    { const s = newState(); eq(Object.keys(SYNTH).sort().join(), 'forest_judgment,grove_wisp,mist_twin', '합성 대상 = 숲의 심판(대검)·숲지기 정령·안개 분신');
      for (const id in SYNTH) { eq(SYNTH[id].map((x) => x[1]).join(), '3,5,5', `${id}: 3/5/5장`); assert(SYNTH[id].every(([m]) => SKILLS[m].weapon === SKILLS[id].weapon && SKILL_GRADES_OK(m)), `${id}: 같은 무기군 하위 스킬`); }
      eq(synthBlock(s, 'grove_wisp'), '재료 부족', '재료 없음'); eq(synthBlock(s, 'briar_volley'), '합성 불가', '합성 대상 아님');
      s.skills.fork_shot = { level: 1, cards: 3 }; s.skills.homing_arrow = { level: 1, cards: 5 }; s.skills.vine_net = { level: 1, cards: 4 }; eq(synthSkill(s, 'grove_wisp'), false, '1장 모자라면 불가');
      s.skills.vine_net.cards = 6; eq(synthSkill(s, 'grove_wisp'), true, '합성 성공'); eq([s.skills.fork_shot.cards, s.skills.homing_arrow.cards, s.skills.vine_net.cards].join(), '0,0,1', '재료 3/5/5 소모');
      assert(s.skills.grove_wisp && s.skills.grove_wisp.level === 1, '합성: 미보유면 해금'); Object.assign(s.skills.fork_shot, { cards: 3 }); s.skills.homing_arrow.cards = 5; s.skills.vine_net.cards = 5; synthSkill(s, 'grove_wisp'); eq(s.skills.grove_wisp.cards, 1, '합성: 보유면 카드 +1'); }
    // 소환 풀·확률 합계 100
    for (let lv = 1; lv <= MAX_SUMMON_LV; lv++) { const P = skillPickProbs(lv), { grades, probs } = summonTable('skill', lv); assert(near(Object.values(P).reduce((a, b) => a + b, 0), 1, 1e-9), `스킬 소환 Lv${lv}: 스킬별 확률 합 100%`);
      assert(grades.every((g, i) => near(skillPool(g).reduce((a, p) => a + P[p.id], 0), probs[i], 1e-12)), `스킬 소환 Lv${lv}: 등급 확률 유지`); }
    { const P = skillPickProbs(MAX_SUMMON_LV); assert(NEW.every((id) => id in P), '신규 19개 모두 소환 풀에'); assert(P.grove_wisp > 0 && near(P.mist_twin, P.wildheart / 2), 'sss 합성 스킬은 같은 종류 안에서 소환 확률 절반(낮게)');
      { const sum = (c) => Object.keys(P).filter((id) => SKILLS[id].grade === 'b' && (c === 'passive' ? SKILLS[id].kind === 'passive' : SKILLS[id].weapon === c && SKILLS[id].kind !== 'passive')).reduce((a, id) => a + P[id], 0); assert(near(sum('bow'), sum('dagger')) && near(sum('dagger'), sum('passive')), '12/05: b등급 스킬 소환은 활·단검·패시브 종류별 균등'); }
      const s = newState(); s.cur.gems = 1e5; s.summon.skill.level = MAX_SUMMON_LV; const got = new Set(); let k = 0; const rng = () => ((k = (k * 9301 + 49297) % 233280) / 233280); for (let i = 0; i < 10; i++) for (const r of summon(s, 'skill', 50, rng)) got.add(r.id);
      assert(NEW.filter((id) => got.has(id)).length >= 15, `소환으로 신규 스킬 획득(${NEW.filter((id) => got.has(id)).length}/19)`); assert(NEW.filter((id) => SKILLS[id].kind !== 'passive').every((id) => cardPics({ type: 'skill', id })[0][0] === 'skill_' + id), '소환 카드: 신규 액티브 아이콘'); }
    // 시트 인스턴스: 수명·따라가기·커짐·글로우 키
    { const L = [], o = { x: 5, y: 50 }, m = () => ({ fps: 10, frames: 4, loop: true }); spawnSheet(L, 'fx_skill_vine_net', 0, 0, { follow: o, alive: (x) => x.ok !== false, dy: -10, life: 1, grow: { from: 0.3, dur: 0.2 } });
      eq(sheetScale(L[0]), 0.3, '장판: 0.3배로 시작'); stepSheets(L, 0.1, m); assert(near(sheetScale(L[0]), 0.65), '장판: 0.1초 0.65배'); eq(L[0].y, 40, 'follow + dy'); stepSheets(L, 0.2, m); eq(sheetScale(L[0]), 1, '장판: 0.2초 뒤 1배');
      stepSheets(L, 0.8, m); eq(L.length, 0, '수명(life) 끝나면 제거'); spawnSheet(L, 'x', 0, 0, { follow: o, alive: (x) => x.ok !== false }); o.ok = false; stepSheets(L, 0.01, m); eq(L.length, 0, '전용 alive false → 제거');
      const ps = fxPasses([{ id: 'fx_explode', gid: 'dew_burst' }, { id: 'fx_skill_shadestep', gid: 'moon_cut' }], { level: 'high' }); assert(ps[0].neon && ps[0].color === SKILL_FX.glow.dew_burst.color && ps[1].color === SKILL_FX.glow.moon_cut.color, '색 변형 시트: 원래 스킬 글로우'); }
    eq(weaponSkills('bow').length, 11, '활 액티브 11개(기존 4 + 신규 7)'); eq(weaponSkills('dagger').length, 11, '단검 액티브 11개');
    function SKILL_GRADES_OK(m) { return ['b', 'a', 's', 'ss'].includes(SKILLS[m].grade); }
  }
  // ---- 장비 탭 인벤토리·스킬 탭 슬롯 UI·소환 천장 표시(ui.js·overlay.js 순수 함수) ----
  { const s = newState(); ['bow_S_2', 'dagger_A_1', 'armor_B_1', 'boots_D_3', 'ring_SS_1', 'necklace_C_1'].forEach((k) => addItem(s, k)); s.items.armor_B_1.level = 9;
    eq(invKeys(s, 'all').length, 8, '인벤토리 전체 = 보유 장비 키 수(기본 활·단검 포함)'); eq(invKeys(s, 'all')[0], 'ring_SS_1', '등급순: 높은 등급 먼저');
    eq(invKeys(s, 'weapon').join(), 'bow_S_2,dagger_A_1,bow_D_1,dagger_D_1', '무기 탭 = 활·단검, 등급순'); eq(invKeys(s, 'armor').join(), 'armor_B_1', '갑옷 탭 = 갑옷만'); eq(invKeys(s, 'boots').join(), 'boots_D_3', '신발 탭 = 신발만');
    eq(invKeys(s, 'acc').join(), 'ring_SS_1,necklace_C_1', '장신구 탭 = 반지·목걸이'); eq(invKeys(s, 'all', 'level')[0], 'armor_B_1', '강화순: 레벨 높은 것 먼저');
    eq(invKeys(s, 'all', 'new', (k) => k === 'boots_D_3')[0], 'boots_D_3', '신규순: 신규 먼저'); eq(invKeys(s, 'nope').length, 8, '모르는 탭 = 전체');
    eq(Object.keys(INV_CATS).join(), 'all,weapon,armor,boots,acc', '카테고리 탭 5개(칸별)'); eq(catOf('boots'), 'boots', '신발 → 신발 탭');
    { const t = newState(); addItem(t, 'ring_B_1'); equip(t, 'ring_B_1'); eq(JSON.stringify(eqSlotPick(t, 'ring')), '{"cat":"acc","key":"ring_B_1"}', '장착 칸(반지) → 악세 탭 + 그 아이템 선택'); eq(eqSlotPick(t, 'weapon').cat, 'weapon', '무기 칸 → 무기 탭'); eq(eqSlotPick(t, 'weapon').key, 'bow_D_1', '무기 칸 → 장착 무기 선택');
      eq(JSON.stringify(eqSlotPick(t, 'boots')), '{"cat":"boots","key":null}', '빈 칸 → 그 탭, 선택 없음'); equip(t, 'dagger_D_1'); eq(eqSlotPick(t, 'weapon').key, 'dagger_D_1', '단검 장착 → 무기 칸 = 단검');
      eq(pickAfterMerge(['a', 'b', 'c'], ['a', 'b', 'c', 'x'], 'b'), 'b', '합성 후 같은 키 남음 → 선택 유지'); eq(pickAfterMerge(['a', 'b', 'c'], ['a', 'c', 'x'], 'b'), 'c', '소진 → 다음 칸'); eq(pickAfterMerge(['a', 'b'], ['a', 'x'], 'b'), 'a', '마지막 소진 → 앞 칸'); eq(pickAfterMerge(['b'], [], 'b'), null, '전부 소진 → 없음');
      addItem(t, 'armor_D_1', 8); const b0 = invKeys(t, 'all'); merge(t, 'armor_D_1'); eq(pickAfterMerge(b0, invKeys(t, 'all'), 'armor_D_1'), 'armor_D_1', '실제 합성: 8개 → 1회 후 4개 남아 선택 유지'); eq(canMerge(t, 'armor_D_1'), true, '연속 합성 가능'); merge(t, 'armor_D_1'); eq(canMerge(t, 'armor_D_1'), false, '수량 부족 → 합성 불가(버튼 비활성)'); } eq(catOf('dagger'), 'weapon', '단검 → 무기 탭'); eq(catOf('ring'), 'acc', '반지 → 장신구 탭');
    const all = new Set(Object.values(INV_CATS).filter(Boolean).flat()); assert(Object.keys(PARTS).every((p) => all.has(p)), '모든 부위가 어떤 탭엔 속함');
    s.items.x_Q_1 = { count: 1, level: 1, opts: [] }; eq(invKeys(s, 'all').length, 8, '깨진 키는 격자에서 제외'); delete s.items.x_Q_1;
    equip(s, 'armor_B_1'); eq(unequipBlock(s, 'weapon'), '무기는 교체만', '무기 칸은 해제 불가'); eq(unequipSlot(s, 'weapon'), false, '무기 해제 거부'); eq(s.equipped.weapon, 'bow_D_1', '무기 그대로');
    eq(unequipSlot(s, 'armor'), true, '갑옷 해제'); eq(s.equipped.armor, null, '해제 → 빈 칸'); eq(unequipSlot(s, 'armor'), false, '빈 칸 해제 거부'); eq(unequipSlot(s, 'hat'), false, '모르는 칸 거부');
    const r = deserialize(serialize(s)); eq(r.equipped.armor, null, '해제 후 저장 왕복'); }
  { const s = newState(); ['briar_volley', 'fern_flurry', 'thorn_pierce'].forEach((id) => { s.skills[id] = s.skills[id] || { level: 1, cards: 0 }; });
    const sl = () => slotsOf(s, 'bow').join(); s.skillSlots = { bow: ['briar_volley', null, null, null] };
    eq(placeSkill(s, 'bow', 3, 'thorn_pierce'), true, '빈 칸 4에 장착'); eq(slotsOf(s, 'bow')[3], 'thorn_pierce', '슬롯 4 = 꿰뚫기');
    const before = slotsOf(s, 'bow'), i0 = before.indexOf('briar_volley'); eq(placeSkill(s, 'bow', 3, 'briar_volley'), true, '다른 칸 스킬을 놓으면 맞바꿈'); eq(slotsOf(s, 'bow')[3], 'briar_volley', '맞바꿈: 새 칸'); eq(slotsOf(s, 'bow')[i0], 'thorn_pierce', '맞바꿈: 옛 칸에 밀려난 스킬');
    eq(placeSkill(s, 'bow', 0, 'fern_flurry'), false, '다른 무기 스킬 거부'); eq(placeSkill(s, 'bow', 0, 'wildheart'), false, '미보유 거부'); eq(placeSkill(s, 'bow', 9, 'briar_volley'), false, '없는 칸 거부'); eq(placeSkill(s, 'bow', 3, 'briar_volley'), false, '같은 칸 거부');
    const x = sl(); eq(swapSkillSlots(s, 'bow', 0, 3), true, '슬롯끼리 자리 바꾸기'); eq(slotsOf(s, 'bow')[0], x.split(',')[3], '자리 바꾸기 결과'); eq(slotsOf(s, 'bow')[3], x.split(',')[0] || null, '자리 바꾸기: 반대쪽'); eq(swapSkillSlots(s, 'bow', 1, 1), false, '같은 슬롯 거부'); eq(swapSkillSlots(s, 'bow', 0, 5), false, '범위 밖 거부'); eq(swapSkillSlots(s, 'bow', 0, 4), true, '5번째 칸과 바꾸기');
    s.skillSlots.dagger = [null, null, null, null]; eq(placeSkill(s, 'dagger', 0, 'fern_flurry'), true, '지금 무기 아닌 단검 슬롯도 미리 배치'); eq(s.weapon, 'bow', '배치해도 무기 그대로'); eq(slotsOf(s, 'dagger')[0], 'fern_flurry', '단검 슬롯 1');
    const r = deserialize(serialize(s)); eq(slotsOf(r, 'bow').join(), sl(), '스킬 슬롯 배치 저장 왕복'); eq(slotsOf(r, 'dagger')[0], 'fern_flurry', '단검 배치 저장 왕복');
    eq(SK_TABS.join(), 'bow,dagger,greatsword,passive', '스킬 탭 = 활·단검·대검·패시브'); eq(skillGridIds(s, 'bow').length, weaponSkills('bow').length, '활 격자 = 활 액티브 전부'); eq(skillGridIds(s, 'passive').length, PASSIVES.length, '패시브 격자');
    eq(skillGridIds(s, 'bow', '', true).join(), weaponSkills('bow').filter((id) => s.skills[id]).join(), '보유만 필터'); assert(skillGridIds(s, 'dagger', 'ss').every((id) => SKILLS[id].grade === 'ss') && skillGridIds(s, 'dagger', 'ss').length > 0, '등급 필터');
    eq(skillGridIds(s, 'bow', 'sss', true).length, 0, '조건에 맞는 스킬 없음 = 빈 격자'); }
  { const s = newState(); eq(pityLines(s, 'equip').join('|'), `S 이상 보장까지 ${SUMMON.types.equip.pity.S}회|SS 이상 보장까지 ${SUMMON.types.equip.pity.SS}회`, '천장 문구: 새 게임'); s.summonPity = { equip: { S: SUMMON.types.equip.pity.S - 1, SS: 10 } };
    eq(pityLines(s, 'equip')[0], '다음 소환 S 이상 보장', '천장 문구: 다음 소환 보장'); eq(pityLines(s, 'equip')[1], `SS 이상 보장까지 ${SUMMON.types.equip.pity.SS - 10}회`, '천장 문구: 남은 횟수'); eq(pityLines(s, 'pet').join(), `A 이상 보장까지 ${SUMMON.types.pet.pity.a}회`, '펫 천장 문구(대문자)'); eq(pityShort(s, 'equip'), `천장 S 다음 · SS ${SUMMON.types.equip.pity.SS - 10}회`, '카드용 천장 한 줄'); eq(pityShort(newState(), 'pet'), `천장 A ${SUMMON.types.pet.pity.a}회`, '카드용 천장 한 줄(펫)');
    for (const type in SUMMON.types) assert(pityLines(newState(), type).length === Object.keys(SUMMON.types[type].pity || {}).length, `천장 문구 수 = 규칙 수: ${type}`);
    const fx = newSummonFx([{ type: 'equip', grade: 'D', name: 'a' }, { type: 'equip', grade: 'S', name: 'b', pity: true }], () => 0.5);
    eq(pityBadges(fx).length, 0, '천장 표시: 뒤집기 전엔 없음'); skipSummonFx(fx); const pb = pityBadges(fx); eq(pb.length, 1, '천장 표시: pity 결과 카드 1장만'); eq(pb[0].i, 1, '천장 표시: 두 번째 카드');
    assert(pb[0].x >= fx.rects[1].x && pb[0].x + pb[0].w <= fx.rects[1].x + fx.rects[1].w && pb[0].y + pb[0].h <= fx.rects[1].y + fx.rects[1].h, '천장 표시는 카드 안'); eq(pityBadges(null).length, 0, '연출 없음 = 표시 없음'); }
  // ---- 12/05 패시브 아이콘(사용자 피드백 4): 아이콘이 없으면 종류별 도트 도형 ----
  for (const id of PASSIVES) { assert(/<svg[^>]*class="psv"/.test(passiveSvg(id, 32)) && /<rect/.test(passiveSvg(id, 32)), `패시브 도형 아이콘: ${id}`); assert(/<svg/.test(skillIcon(id, 40)) && /--c:/.test(skillIcon(id, 40)), `패시브 상세 아이콘(등급 테두리 + 도형): ${id}`); }
  for (const k in PASSIVE_SHAPES) assert(PASSIVE_SHAPES[k].length === 8 && PASSIVE_SHAPES[k].every((r) => r.length === 8), `도형 8x8: ${k}`);
  eq(passiveSvg('briar_volley'), '', '액티브 스킬은 패시브 도형 없음');
  // ---- 12/05 카이팅·명중(사용자 피드백 2·3) ----
  { const lp = leadPoint(0, 0, { x: 200, y: 20, vx: 0, vy: 100 }, 400); assert(lp.y > 0 && Math.abs(lp.x - 200) < 1e-9, '선도 조준: 아래로 움직이는 대상 → 예측 지점이 아래');
    eq(JSON.stringify(leadPoint(0, 0, { x: 100, y: 20 }, 400)), '{"x":100,"y":0}', '선도 조준: 정지 대상 = 조준점 그대로');
    assert(hitRadius({ id: 'mon_puffcap' }) >= HIT.radius + 8 && hitRadius({ boss: true, size: 128 }) > hitRadius({ id: 'mon_puffcap' }), '판정 반경: 몸 크기 비례(보스가 더 큼)');
    const mk = (eva) => { const s = newState(), w = newWorld(); w.noAutoSkill = true; w.hero.atkTimer = 99; return { s, w, m: { x: w.hero.x + 150, y: w.hero.y, hp: 1e9, maxHp: 1e9, atk: 0, eva, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false } }; };
    { const { s, w, m } = mk(1e9); w.monsters.push(m); w.hero.atkTimer = 0; for (let i = 0; i < 40; i++) updateCombat(s, w, 0.02, () => 0.5);
      assert(m.hp < 1e9 && !w.texts.some((t) => t.txt === KO.ui.miss), '회피가 아주 높아도 빗나감 대신 스침 피해(빗나감 글자 없음)'); }
    { let hit = 0, n = 0; for (let k = 0; k < 8; k++) { const { s, w, m } = mk(0); m.y = w.hero.y - 120; m.x = w.hero.x + 60; w.monsters.push(m); w.hero.atkTimer = 0; s.hero.level = 1; let lost0 = 0;
        for (let i = 0; i < 60; i++) { m.x += (k % 2 ? 1 : -1) * 72 * 0.02; m.vx = (k % 2 ? 1 : -1) * 72; m.vy = 0; updateCombat(s, w, 0.02, () => 0.5); }   // 옆으로 72px/s 움직이는 대상(가장 빠른 몬스터 수준)
        hit += w.stats.arrowHit; n += w.stats.arrowHit + w.stats.arrowLost; lost0 += w.stats.arrowLost; }
      assert(n > 0 && hit / n >= 0.95, `움직이는 대상에게 화살 명중 ≥95% (${hit}/${n})`); }
    { const { s, w, m } = mk(0); const m2 = { ...m, y: m.y + 40 }; w.monsters.push(m, m2); w.hero.atkTimer = 0; updateCombat(s, w, 0.02, () => 0.5); for (let i = 0; i < 10; i++) updateCombat(s, w, 0.02, () => 0.5);
      const p = w.projectiles.find((q) => q.aim); if (p) { m.hp = 0; w.monsters = [m2]; for (let i = 0; i < 40 && !p.dead; i++) updateCombat(s, w, 0.02, () => 0.5); } assert(p && m2.hp < 1e9 && w.stats.arrowLost === 0, '대상이 죽으면 화살이 근처 다른 적으로(소실 없음)'); }
    { const { s, w, m } = mk(0); m.x = w.hero.x + 100; w.monsters.push(m); w.hero.atkTimer = 99; m.stun = MON.stun; const x0 = m.x; updateCombat(s, w, MON.stun / 2, () => 0.5); eq(m.x, x0, '피격 경직 중엔 이동 안 함');
      updateCombat(s, w, MON.stun, () => 0.5); assert(m.x < x0, '경직이 끝나면 다시 접근'); }
    { const s = newState(), w = newWorld(); w.noAutoSkill = true; const cx = w.hero.x, cy = w.hero.y; w.monsters.push({ x: cx, y: cy - 60, hp: 1e9, maxHp: 1e9, atk: 0, eva: 1, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false }); let movedWhileShooting = false;
      for (let i = 0; i < 20; i++) { const px = w.hero.x, py = w.hero.y; updateCombat(s, w, 0.05, () => 0.99); if (w.hero.anim.name === 'bow' && Math.hypot(w.hero.x - px, w.hero.y - py) > 0.5) movedWhileShooting = true; }
      assert(movedWhileShooting, '활: 후퇴 중엔 쏘는 동작 중에도 물러남(물러나며 쏨)');
      const s2 = newState(), w2 = newWorld(); equip(s2, 'dagger_D_1'); w2.noAutoSkill = true; w2.monsters.push({ x: w2.hero.x + 20, y: w2.hero.y, hp: 1e9, maxHp: 1e9, atk: 0, eva: 1, id: 'mon_puffcap', atkTimer: 99, flash: 0, boss: false }); for (let i = 0; i < 20; i++) updateCombat(s2, w2, 0.05, () => 0.99);
      assert(Math.hypot(w2.hero.x - w2.monsters[0].x, w2.hero.y - w2.monsters[0].y) <= WEAPONS.dagger.range + 1, '단검은 근접 유지(후퇴 안 함)'); }
    assert(KITE_DIST + KITE_HYST < WEAPONS.bow.range && MON.speed * Math.max(...BLOCK_COMP.map((c) => c.spd)) * Math.max(...Object.values(SPAWN.spd)) < HERO.speed * KITE_SPEED * 0.75, '카이팅: 후퇴 띠는 사거리 안, 가장 빠른 몬스터 < 후퇴 속도의 75%'); }
  { // 12/05 백로그 4: 튜토리얼 단계 진행(순수)·저장 왕복·옛 저장 완료 처리·보급·말풍선 자리·랜딩 종류
    const c0 = { ev: null, kills: 0, inBoss: false, best: 1, best0: 1 };
    let t = newTutorial(); eq(TUT_N, 7, '튜토리얼 7단계'); assert(tutActive(t) && t.step === 0, '새 튜토리얼 = 1단계 진행 중'); eq(tutLabel(t), '튜토리얼 1/7', '진행 표시 n/N');
    eq(tutAdvance(t, { ...c0, kills: TUT_KILLS - 1 }).advanced, false, '1단계: 처치 부족이면 그대로');
    const seq = [{ kills: TUT_KILLS }, { ev: 'cast' }, { ev: 'equip' }, { ev: 'enhance' }, { ev: 'summon' }, { inBoss: true }, { ev: 'tab:mission' }];
    seq.forEach((c, i) => { eq(tutAdvance(t, { ...c0, ev: 'tab:장비' }).advanced, false, `${i + 1}단계: 엉뚱한 사건은 진행 없음`); const r = tutAdvance(t, { ...c0, ...c }); assert(r.advanced && r.t.step === i + 1, `${i + 1}단계 조건 → 다음`); t = r.t; });
    assert(t.done && !tutActive(t), '7단계 끝 = 완료'); eq(tutAdvance(t, { ...c0, kills: 99 }).advanced, false, '완료 후 진행 없음');
    eq(tutAdvance({ ...newTutorial(), step: 3 }, { ...c0, ev: 'merge' }).t.step, 4, '4단계: 합성도 인정');
    eq(tutAdvance({ ...newTutorial(), step: 5 }, { ...c0, best: 2, best0: 1 }).t.step, 6, '6단계: 최고 스테이지 상승도 인정');
    eq(tutNext(newTutorial()).step, 1, '[다음] = 한 단계'); assert(tutNext({ ...newTutorial(), step: 6 }).done, '마지막 [다음] = 완료'); assert(tutSkip(newTutorial()).done, '[건너뛰기] = 완료');
    { const r = tutRestart({ step: 7, done: true, gift: { summon: 1 } }); assert(r.step === 0 && !r.done && r.gift.summon === 1, '다시 보기 = 1단계, 보급 기록 유지'); }
    // 저장 왕복·옛 저장
    { const s = newState(); s.tutorial = { step: 4, done: false, gift: { gear: 1, forge: 1 } }; const b = deserialize(serialize(s)).tutorial; assert(b.step === 4 && !b.done && b.gift.gear === 1 && b.gift.forge === 1, '저장 왕복: 튜토리얼 단계·보급 기록 유지'); }
    { const s = newState(); delete s.tutorial; const b = deserialize(serialize(s)).tutorial; assert(b.done && b.step === TUT_N, '옛 저장(tutorial 없음) = 완료 처리'); }
    { const s = newState(); s.tutorial = { step: 'x', done: 'yes', gift: { hack: 1, gear: 1 } }; const b = deserialize(serialize(s)).tutorial; assert(b.step === 0 && !b.done && !b.gift.hack && b.gift.gear, '깨진 튜토리얼 값 정리'); }
    eq(sanitizeTutorial({ step: 99 }).done, true, '범위 밖 단계 = 완료'); eq(landingMode('new', newState()), 'prologue', '저장 없음 = 프롤로그');
    { const s = newState(); eq(landingMode('ok', s), 'prologue', '저장 있지만 튜토리얼 미완료 = 프롤로그'); s.tutorial.done = true; eq(landingMode('ok', s), 'continue', '튜토리얼 끝낸 저장 = 이어하기'); }
    eq(typedCount('가나다라', 0), 0, '타이핑 0ms'); eq(typedCount('가나다라', TYPE_MS * 2), 2, '타이핑 2글자'); eq(typedCount('가나다라', 1e9), 4, '타이핑 끝'); assert(PROLOGUE.length >= 2 && PROLOGUE.length <= 3, '프롤로그 2~3컷');
    // 보급: 처음 = 정량, 다시 보기 = 부족분만(반복 악용 방지)
    { const s = newState(), tt = newTutorial(), g0 = s.cur.gems, need = Math.max(...Object.keys(SUMMON.types).map((ty) => summonCost(1, ty)));
      const a = tutGift(tt, s, 'summon'); eq(a.gems, need, '소환 보급 = 1회분 젬'); eq(s.cur.gems, g0 + need, '젬 지급');
      eq(tutGift(tt, s, 'summon').gems, 0, '두 번째(젬 충분) = 보급 없음'); s.cur.gems = 5; eq(tutGift(tt, s, 'summon').gems, need - 5, '다시 보기·젬 부족 = 부족분만');
      const d = tutGift(tt, s, 'gear'); eq(d.drop, TUT_GIFT.gear, '첫 장비 보급 = 갑옷 드랍'); s.items[TUT_GIFT.gear] = { count: 1, level: 1, opts: [] }; eq(gearKey(s), TUT_GIFT.gear, '하이라이트 = 튜토리얼 갑옷'); eq(tutGift(tt, s, 'gear').drop, null, '다시 보기·낄 장비 있음 = 드랍 없음');
      s.equipped.armor = TUT_GIFT.gear; eq(forgeKey(s), TUT_GIFT.gear, '강화 대상 = 장착 갑옷'); const st0 = s.cur.stones, f = tutGift(newTutorial(), s, 'forge'), c = enhanceCost(0, 1, 'armor'); assert(f.stones === c.stones && s.cur.stones === st0 + c.stones && f.gold === c.gold, '강화 보급 = 1회 비용'); assert(!enhanceBlock(s, TUT_GIFT.gear), '보급 후 강화 가능'); }
    // 하이라이트 대상(순수)
    { const s = newState(); s.items.armor_D_1 = { count: 1, level: 1, opts: [] }; const tt = { ...newTutorial(), step: 2 };
      eq(tutTargets(tt, s, { tab: -1 })[0], '#tabs [data-tab="0"]', '3단계: 장비 탭 먼저'); eq(tutTargets(tt, s, { tab: 0, invKey: null })[0], '#sheet .icell[data-key="armor_D_1"]', '3단계: 탭 열림 → 갑옷 칸'); eq(tutTargets(tt, s, { tab: 0, invKey: 'armor_D_1' })[0], '#sheet .idetail [data-act="equip"]', '3단계: 칸 선택 → [장착]');
      const ts = { ...newTutorial(), step: 4 }; eq(tutTargets(ts, s, { tab: 3, sum: null })[0], '#sheet [data-act="sumcat"][data-type="skill"]', '5단계: 소환 카테고리'); eq(tutTargets(ts, s, { tab: 3, sum: 'equip' })[0], '#sheet [data-act="summon"][data-n="1"]', '5단계: 1회 소환');
      eq(tutTargets({ ...newTutorial(), step: 5 }, s, { challenge: true })[0], '#challenge', '6단계: 도전 버튼 활성이면 그것'); eq(tutTargets({ ...newTutorial(), done: true, step: 7 }, s, {}).length, 0, '완료면 대상 없음'); }
    // 말풍선 자리: 대상과 안 겹치고 화면 안
    { const ov = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      for (const tg of [{ x: 318, y: 464, w: 320, h: 68 }, { x: 896, y: 96, w: 56, h: 48 }, { x: 8, y: 56, w: 56, h: 48 }, { x: 600, y: 200, w: 60, h: 60 }, { x: 140, y: 482, w: 124, h: 46 }]) {
        const p = placeBubble(tg, 280, 130); assert(p.side !== 'none' && !ov({ x: p.x, y: p.y, w: 280, h: 130 }, tg) && p.x >= 0 && p.y >= 0 && p.x + 280 <= 960 && p.y + 130 <= 540, `말풍선 자리 ${JSON.stringify(tg)} → ${p.side}`); }
      eq(placeBubble(null, 280, 130).side, 'none', '대상 없음 = 위 가운데'); eq(placeBubble({ x: 896, y: 96, w: 56, h: 48 }, 280, 130).side, 'left', '오른쪽 탭 = 왼쪽에 말풍선'); }
    if (typeof document !== 'undefined') { // DOM: 랜딩 버튼·하이라이트 위치(대상 요소 위)
      const app = document.getElementById('app'), L = buildLanding('prologue'); L.style.visibility = 'hidden'; app.appendChild(L);
      L.querySelector('.ltitle').hidden = false; const bs = L.querySelector('#lstart'), sk = L.querySelector('#lskip');
      assert(bs && /게임 시작하기/.test(bs.textContent) && bs.offsetHeight >= 60 && bs.offsetWidth >= 300, '랜딩: 큰 [게임 시작하기] 버튼'); assert(sk && !sk.hidden && /건너뛰기/.test(sk.textContent), '랜딩: [건너뛰기]');
      assert(L.querySelector('.llogo img, .llogo canvas'), '랜딩: 로고'); L.remove();
      const C = buildLanding('continue'); assert(/이어하기/.test(C.querySelector('#lstart').textContent) && C.querySelector('#lskip').hidden, '저장 있음: [이어하기], 건너뛰기 없음');
      if (document.getElementById('tut')) {
        const box = document.getElementById('tut'), was = box.hidden; box.hidden = false;
        for (const id of ['skills', 'missionbtn', 'kills']) { const el = document.getElementById(id); placeTutorial(el); const h = logicalRect(box.querySelector('.thl')), r = logicalRect(el), b = logicalRect(box.querySelector('.tbub'));
          assert(h.x <= r.x + 0.5 && h.y <= r.y + 0.5 && h.x + h.w >= r.x + r.w - 0.5 && h.y + h.h >= r.y + r.h - 0.5 && h.w - r.w < 12, `하이라이트가 #${id} 위(감쌈)`);
          assert(!(b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y), `말풍선이 #${id}를 가리지 않음`); }
        box.hidden = was; }
    }
  }
  // ---- 12/05 QA(활·단검 보고서) 수정 ----
  { // 사망 처리: 기록·연속 사망·자동 후퇴·배너 문구
    const s = newState(), w = newWorld(); s.stage.best = 15; s.stage.current = 15; s.stage.kills = 13; s.autoBoss = true;
    w.hero.lastHit = { id: 'mon_slime', kind: 'mon' }; onHeroDeath(s, w);
    eq(w.death.stage, 15, '사망 기록: 스테이지'); eq(w.death.kills, 13, '사망 기록: 잃은 처치 수'); eq(w.death.streak, 1, '사망 기록: 연속 1'); eq(s.stage.kills, 0, '사망 → 처치 0');
    const v = deathView(w.death, s); assert(/스테이지 15/.test(v.title), '배너 제목에 스테이지'); assert(v.lines.some((l) => /13\/20 → 0\/20/.test(l)), '배너: 처치 초기화 규칙 설명'); eq(v.back, 14, '배너: 이전 스테이지 버튼 = 14');
    eq(deathCause({ name: '이끼등 골렘', kind: 'slam' }), '이끼등 골렘의 내려찍기', '원인: 보스 내려찍기'); eq(deathCause(null), '알 수 없는 공격', '원인 없음');
    eq(shouldRetreat(s, DEATH.streak - 1), false, `연속 ${DEATH.streak - 1}회는 후퇴 안 함`); eq(shouldRetreat(s, DEATH.streak), true, `연속 ${DEATH.streak}회 → 자동 후퇴`); eq(retreatStage(s), 14, '후퇴 = 최고 - 1');
    s.autoRetreat = false; eq(shouldRetreat(s, 9), false, '설정 끔 → 후퇴 안 함'); s.autoRetreat = true; s.autoBoss = false; eq(shouldRetreat(s, 9), false, '자동 진행 끔 → 후퇴 안 함'); s.autoBoss = true;
    for (let i = 1; i < DEATH.streak; i++) { reviveHero(s, w); onHeroDeath(s, w); }
    eq(w.death.streak, DEATH.streak, '같은 스테이지 연속 사망 누적'); reviveHero(s, w);
    eq(s.stage.current, 14, `연속 ${DEATH.streak}회 → 14 반복 사냥으로 자동 후퇴`); eq(w.death.retreat, 14, '배너: 후퇴 스테이지'); assert(w.retreat && w.retreat.t === DEATH.farmSec, '후퇴 타이머');
    assert(deathView(w.death, s).lines.some((l) => /자동 후퇴/.test(l)), '배너: 자동 후퇴 안내'); eq(deathView(w.death, s).back, 0, '후퇴했으면 이전 스테이지 버튼 없음');
    w.retreat.t = 0.01; updateStage(s, w, 0.05); eq(s.stage.current, 15, '후퇴 시간이 끝나면 최고 스테이지로 재도전');
    eq(STONE_K.k >= 0.6, true, '강화석 계수 상향(0.2 → 0.3 → 0.6)'); }
  { // 무기 드랍 쏠림 보정·스킬 소환 균등은 위(소환) 테스트 + 여기
    const s = newState(); s.items = { bow_D_1: { count: 6, level: 1, opts: [] }, dagger_D_1: { count: 1, level: 1, opts: [] } };
    assert(bowChance(s) < 0.3, '활 6 : 단검 1 → 활 드랍 확률 낮춤(반대쪽 보정)'); eq(bowChance({ items: {} }), 0.5, '무기 없음 = 반반');
    eq(fixWeaponPart('bow', 0, () => 0.5), 'dagger', '무기 부위 = 보정 확률로 활/단검'); eq(fixWeaponPart('armor', 0, () => 0.5), 'armor', '무기 아닌 부위는 그대로'); }
  { // 활 카이팅 방향: 위험 없으면 0, 가장자리 쪽으로는 안 감
    const z = HZ_QA; eq(kiteDir({ x: 480, y: 330 }, [{ x: 800, y: 330 }], z).x, 0, '위험 없으면 이동 0');
    const d = kiteDir({ x: z.x0 + 10, y: 330 }, [{ x: z.x0 + 40, y: 330 }], z); assert(d.x > -0.5, '왼쪽 벽 앞에서 벽 쪽으로 안 감'); assert(Math.hypot(d.x, d.y) > 0.9, '카이팅 방향 = 단위벡터'); }
  { // 패널 열림: 전투 영역 왼쪽으로, 오른쪽 스폰 없음
    const w = newWorld(); w.panelOpen = true; for (let i = 0; i < 60; i++) stepZone(w, 0.05); eq(zoneOf(w).x1, PANEL_ZONE.x1, '패널 열림 → 활동 반경 오른쪽 끝 = 패널 왼쪽');
    w.panelOpen = false; for (let i = 0; i < 60; i++) stepZone(w, 0.05); eq(zoneOf(w).x1, HZ_QA.x1, '패널 닫힘 → 원래 반경');
    const sw = spawnWeights(5, null, true); eq(sw[3] + sw[5] + sw[7], 0, '패널 열림: 오른쪽 스폰 가중치 0');
    let okAll = true; for (let i = 0; i < 200; i++) { const p = spawnPoint(Math.random, 5, null, [], null, true); if (p.x > PANEL_ZONE.spawnX + 0.01) okAll = false; } assert(okAll, '패널 열림: 스폰 x ≤ 패널 왼쪽'); }
  { // 단검 받는 피해 감소
    assert(DAGGER_GUARD.dmgMul < 1 && DAGGER_GUARD.slamPad > 0, '단검: 받는 피해 감소·내려찍기 여유');
    const s = newState(), w = newWorld(); s.weapon = 'dagger'; w.hero.hp = w.hero.maxHp = 1000; damageHero(s, w, 100); eq(Math.round(1000 - w.hero.hp), Math.round(100 * DAGGER_GUARD.dmgMul), '단검 피격 ×dmgMul'); }
  { // 표시 규칙
    { const pr = summonTable('equip', 1).probs, P = probPcts(pr), sum = P.reduce((a, b) => a + +b, 0); assert(Math.abs(sum - pr.reduce((a, b) => a + b, 0) * 100) < 1e-6, `확률 표시 합 = 실제 합 100% (${sum})`); }
    { const P = probPcts([0.602, 0.28, 0.09, 0.024, 0.003, 0.00075 / 0.00075 * 0.001]); assert(Math.abs(P.reduce((a, b) => a + +b, 0) - 100) < 1e-6, '반올림 차이는 가장 큰 칸에서 보정'); }
    eq(awayText(3), '3분', '1시간 미만 = 분만'); eq(awayText(65), '1시간 5분', '시간+분'); eq(awayText(120), '2시간', '딱 맞는 시간');
    const s = newState(); s.missions.claimed = { [MISSIONS[0].id]: 1 }; eq(missionOrder(s).at(-1).id, MISSIONS[0].id, '받은 미션은 맨 아래');
    s.items.bow_C_1 = { count: 1, level: 1, opts: [] }; const c = compareEquipped(s, 'bow_C_1'); assert(c && c.d > 0 && c.pct > 0, '장착 대비: C 활 > 장착 D 활'); eq(compareEquipped(s, s.equipped.weapon), null, '장착 중 아이템은 비교 없음');
    eq(hurtA(0, 1), 0, '체력 가득·피격 없음 = 비네트 없음'); assert(hurtA(0.45, 1) > 0.2, '피격 직후 비네트'); assert(hurtA(0, 0.1) > 0.1, '저체력 비네트'); }
  { // 튜토리얼: 최소 표시 시간·말풍선이 Rine/보스를 피함
    const i6 = TUT_STEPS.findIndex((x) => x.id === 'stage'), t = { step: i6, done: false, gift: {} };
    eq(tutAdvance(t, { inBoss: true, age: 1 }).advanced, false, '6/7: 보스가 이미 나와도 최소 표시 시간 전엔 안 넘어감'); eq(tutAdvance(t, { inBoss: true, age: 5 }).advanced, true, '6/7: 최소 시간 뒤 넘어감');
    assert(/자동으로 넘어갑니다/.test(TUT_STEPS[0].text) && TUT_STEPS[0].wait, '1/7: 자동 진행 문구 + [다음] 숨김'); assert(TUT_STEPS.every((x) => !/무료 젬|\[스테이지 도전\]으로 직접/.test(x.text)), '튜토리얼 문구: 무료 젬·[스테이지 도전] 표현 정리');
    const boss = { x: 300, y: 100, w: 200, h: 200 }, p = placeBubble({ x: 380, y: 460, w: 80, h: 40 }, 280, 120, 960, 540, 14, 6, [boss]);
    assert(!(p.x < boss.x + boss.w && p.x + 280 > boss.x && p.y < boss.y + boss.h && p.y + 120 > boss.y), '말풍선이 보스 사각형과 안 겹침'); }
  if (typeof document !== 'undefined') { // 브라우저 전용: HUD 요소·스타일
    assert(/%$/.test(document.getElementById('xptxt')?.textContent || ''), 'HUD XP 텍스트 xx.x%'); assert(document.getElementById('stagesel') && document.getElementById('challenge') && !document.getElementById('gobest') && document.getElementById('killinf'), 'HUD 스테이지 선택·스테이지 도전·∞ 요소([최고 스테이지로] 삭제)');
    const sk = document.querySelector('.skill i'), cdw = document.querySelector('.skill .cdw');
    if (sk && cdw) { const cs = getComputedStyle(sk); eq(cs.fontSize, '12px', '쿨 숫자 12px'); assert(cs.right !== 'auto' && cs.bottom !== 'auto', '쿨 숫자는 모서리(오른쪽 아래)'); assert(/0\.35\)/.test(getComputedStyle(cdw).backgroundImage), '스윕 알파 0.35'); }
    assert(/자동 진행/.test(document.getElementById('autoboss')?.textContent || ''), '토글 이름 = 자동 진행');
    { // 12/05 HUD 리디자인: 처치 위젯(아이콘·바·보스 표시), XP %는 바 안, 재화 칩 3개, 오토 스킬 버튼 없음. 요소가 HUD_RECTS 밖으로 나가지 않음(바깥선 1px 포함, 화면 → 논리 배율)
      const k = document.getElementById('kills'); assert(k && k.querySelector('.kico') && k.querySelector('.kbar #killfill') && k.querySelector('.kboss'), '처치 위젯: 아이콘·진행 바·보스 표시');
      assert(document.querySelector('#xp #xptxt'), 'XP % 글자는 바 안'); eq(document.querySelectorAll('#top .chip').length, 3, '재화 칩 3개'); assert(!document.getElementById('auto'), '오토 스킬 버튼 없음'); eq(document.querySelectorAll('#skills .skill').length, 5, '스킬 바 5칸'); assert(/%$/.test(document.getElementById('killfill').style.width), '처치 바 채움 폭 설정');
      const ui = document.getElementById('ui').getBoundingClientRect(), sc = ui.width / 960, inR = (el, [x0, x1, y0, y1]) => { const r = el.getBoundingClientRect(), L = (r.left - ui.left) / sc - 1, R = (r.right - ui.left) / sc + 1, T = (r.top - ui.top) / sc - 1, B = (r.bottom - ui.top) / sc + 1; return L >= x0 - 0.5 && R <= x1 + 0.5 && T >= y0 - 0.5 && B <= y1 + 0.5; };
      assert(inR(k, HUD_RECTS.bossctl), '처치 위젯 ⊂ 보스 조작 영역'); assert([...document.querySelectorAll('#skills .skill')].every((e) => inR(e, HUD_RECTS.skills)), '스킬 5칸 ⊂ 스킬 바 영역'); assert(inR(document.getElementById('autoboss'), HUD_RECTS.bossctl), '자동 진행 버튼 ⊂ 보스 조작 영역'); assert(inR(document.querySelector('#top .r'), HUD_RECTS.top), '재화 칩 ⊂ 상단 바'); }
    // 장비·스킬 탭 아이템창 DOM(패널이 닫혀 있을 때만 열어 보고 다시 닫는다)
    const tb = (i) => document.querySelector(`#tabs [data-tab="${i}"]`), sh = document.getElementById('sheet'), body = document.getElementById('sheetbody');
    if (tb(0) && sh && sh.hidden) {
      tb(0).click(); const q = (x) => body.querySelectorAll(x), noX = () => body.scrollWidth <= body.clientWidth + 1;
      assert(sh.classList.contains('inv'), '장비 탭 = 갈색 아이템창(.inv)'); eq(q('.invtabs [data-act=invcat]').length, 5, '장비 탭 카테고리 5개'); assert([...q('.invtabs button')].every((b) => b.getBoundingClientRect().right <= body.getBoundingClientRect().right + 1), '카테고리 탭 가로폭이 패널 안'); eq(q('.invtabs .on').length, 1, '선택 탭 1개 강조'); eq(q('.eqrow .eqc').length, 5, '장착 5칸 고정 표시');
      const g = body.querySelector('.igrid'), c0 = q('.igrid .icell')[0]; assert(g && c0, '장비 칸 격자'); if (g) eq(getComputedStyle(g).gridTemplateColumns.split(' ').length, 6, '장비 격자 6열(패널 확대 12/04)');
      if (c0) assert(Math.abs(c0.offsetWidth - c0.offsetHeight) <= 1, '장비 칸 정사각'); assert(noX(), '장비 탭 가로 넘침 없음'); assert(document.getElementById('sheetcur').textContent.trim().length > 0, '장비 탭 우측 상단 재화');
      assert(getComputedStyle(body.querySelector('.invtop')).position === 'sticky', '상단(탭·장착 칸) 고정');
      q('.eqrow .eqc')[0].click(); assert(/무기/.test(body.querySelector('.invtabs .on')?.textContent || '') && body.querySelector('.igrid .icell.on'), '장착 칸(무기) 클릭 → 무기 탭 전환 + 그 아이템 선택'); body.querySelector('.invtabs [data-cat=all]').click();
      { const f = q('.igrid .icell')[0]; if (f && !f.classList.contains('on')) f.click(); } assert(body.querySelector('.idetail .btns [data-act=enhance]') && body.querySelector('.idetail .btns [data-act=merge]'), '칸 선택 → 상세(강화·합성 버튼)');
      body.querySelector('.invsort, .invtabs .sort')?.click(); assert(/강화순/.test(body.querySelector('.invtabs .sort').textContent), '정렬 토글: 등급순 → 강화순');
      tb(1).click(); eq(q('.skslots .skc').length, 5, '스킬 탭 슬롯 5칸'); assert(q('.igrid .icell').length > 0, '스킬 아이콘 격자'); assert(!q('.skrow').length, '긴 세로 목록(.skrow) 없음'); assert(noX(), '스킬 탭 가로 넘침 없음');
      eq(document.getElementById('sheetcur').textContent, '', '스킬 탭은 재화 없음'); q('.skslots .skc')[0].click(); assert(q('.skslots .skc')[0].classList.contains('pick'), '슬롯 선택 표시');
      tb(1).click(); assert(sh.hidden, '같은 탭 다시 = 닫기');
      // 12/05 C: 모든 탭(장비·스킬·펫·소환(카테고리·안)·아바타)에서 패널은 고정 크기·화면 안·HUD와 안 겹침, 본문 가로 넘침 0, 버튼 글자 넘침 0
      const ui = document.getElementById('ui').getBoundingClientRect(), sc = ui.width / 960, lg = (r) => [(r.left - ui.left) / sc, (r.right - ui.left) / sc, (r.top - ui.top) / sc, (r.bottom - ui.top) / sc];
      const over = (a, b) => a[0] < b[1] - 0.5 && a[1] > b[0] + 0.5 && a[2] < b[3] - 0.5 && a[3] > b[2] + 0.5;
      const checkPanel = (name) => { const r = lg(sh.getBoundingClientRect()); assert(Math.abs(r[0] - PANEL.x0) < 1 && Math.abs(r[1] - PANEL.x1) < 1 && Math.abs(r[3] - PANEL.y1) < 1, `${name}: 패널 고정 크기(PANEL)`);
        assert(r[0] >= 0 && r[1] <= 960 && r[2] >= 0 && r[3] <= 540, `${name}: 패널 화면 안`); assert(!['top', 'tabs', 'skills', 'bossctl', 'buffs'].some((k) => over(r, HUD_RECTS[k])), `${name}: 패널이 HUD와 안 겹침`);
        assert(body.scrollWidth <= body.clientWidth + 1, `${name}: 본문 가로 넘침 0 (${body.scrollWidth}/${body.clientWidth})`);
        const bad = [...body.querySelectorAll('button')].filter((b) => b.offsetParent && b.scrollWidth > b.clientWidth + 1 && getComputedStyle(b).overflow !== 'visible'); assert(!bad.length, `${name}: 버튼 글자 넘침 0 (${bad.map((b) => b.textContent.trim()).join(', ')})`); };
      for (const [i, name, sub] of [[0, '장비'], [1, '스킬'], [2, '펫'], [3, '소환'], [3, '소환 안', '[data-act="sumcat"]'], [4, '아바타']]) {
        if (!tb(i)) continue; tb(i).click(); if (sub) body.querySelector(sub)?.click(); checkPanel(name); if (!sh.hidden) document.getElementById('sheetclose').click(); }
      assert(sh.hidden, '점검 후 패널 닫힘'); }
    else assert(true, '탭 패널이 열려 있어 DOM 점검 건너뜀'); }
  // ---- 2차 QA 수정(12/05) ----
  { const v = fitView(390, 844, 1), l = fitView(844, 390, 1);
    assert(v.rot && !l.rot, '세로 화면만 회전'); assert(v.k > 0.7, '세로 390x844: 배율 0.7 이상(전엔 0.41)'); assert(Math.abs(l.k - 390 / 540) < 1e-9, '가로 844x390 배율 그대로');
    assert(H * v.k <= 390 + 1e-9 && W * v.k <= 844 + 1e-9, '회전 뒤 화면 안');
    for (const [x, y] of [[0, 0], [960, 540], [123, 456]]) { const p = toScreen(v, x, y), q = toLogical(v, p.x, p.y); assert(Math.abs(q.x - x) < 1e-9 && Math.abs(q.y - y) < 1e-9, '회전 좌표 왕복'); }
    eq(toScreen(v, 0, 0).y, v.top, '회전: 논리 왼쪽 위 = 화면 위쪽 가장자리(논리 x가 화면 아래로)'); }
  { // 룬 해금 하향: S20대(스킬 Lv2~3)에서 열림, 잠겨도 보유 룬 칩은 보임(ui.js runeHtml 조건 없음)
    assert(Object.values(RUNE_UNLOCK).every((v) => v <= 3), '룬 해금 레벨 3 이하'); assert(RUNE_UNLOCK.sss === 1 && RUNE_UNLOCK.b >= RUNE_UNLOCK.a && RUNE_UNLOCK.a >= RUNE_UNLOCK.s && RUNE_UNLOCK.s >= RUNE_UNLOCK.ss && RUNE_UNLOCK.ss >= RUNE_UNLOCK.sss, '등급이 높을수록 같거나 빨리');
    // 스킬 소환: 지금 무기 우선(그 무기 종류 가중 ×2), 합은 여전히 1
    for (const wp of ['bow', 'dagger']) { const P = skillPickProbs(1, wp), P0 = skillPickProbs(1); assert(near2(Object.values(P).reduce((a, b) => a + b, 0), 1, 1e-9), `무기 우선 확률 합 1 (${wp})`);
      const sum = (Q, f) => Object.entries(Q).filter(([id]) => f(skillCat(id))).reduce((a, [, v]) => a + v, 0); assert(sum(P, (c) => c === wp) > sum(P0, (c) => c === wp), `${wp} 우선: 그 무기 스킬 확률이 올라감`); assert(sum(P, (c) => c !== wp && c !== 'passive') > 0, '다른 무기 스킬도 계속 나옴'); }
    { const pool = skillPool('b'), w0 = skillPickWeights(pool), w1 = skillPickWeights(pool, 'bow'), i = pool.findIndex((p) => skillCat(p.id) === 'bow'); assert(w1[i] > w0[i], '풀 가중: 우선 무기가 큼'); }
    // 사망 배너: 처치 0이면 "0/20 → 0/20" 줄 없음
    { const s = newState(); const d = { stage: 3, boss: false, kills: 0, streak: 1, retreat: 0, by: null }; assert(!deathView(d, s).lines.some((l) => /→ 0\//.test(l)), '처치 0: 초기화 줄 숨김'); assert(deathView({ ...d, kills: 5 }, s).lines.some((l) => /5\/20 → 0\/20/.test(l)), '처치 5: 초기화 줄 표시'); }
    assert(modalOpen() === false, 'DOM 없는 환경: 팝업 없음(전투 진행)'); }
  // ---- 대검(greatsword, 12/05 신규 무기) ----
  { const W = GD.WEAPONS, G = W.greatsword, GS5 = ['heavy_cleave', 'earth_rend', 'whirlwind_blade', 'iron_stance', 'forest_judgment'], mm = readJson2('design/export/pixel/MANIFEST-MAP.json');
    // 표
    assert(G && G.range > W.dagger.range && G.range < W.bow.range, '대검 사거리: 단검 < 대검 < 활'); assert(G.gap >= 0.8 && G.gap <= 1, '대검 느린 공격(gap 0.8~1.0)'); assert(G.mult > W.dagger.mult && G.mult > W.bow.mult, '대검 평타 한 방이 큼(mult)');
    assert(GD.WEAPON_PARTS.includes('greatsword') && GD.PARTS.greatsword?.stat === 'atk', '무기 부위·부위 표에 대검'); eq(GD.WEAPON_PARTS.length, 3, '무기 종류 3');
    assert(GD.GREATSWORD.speedMul < 1 && GD.GREATSWORD.dmgMul < 1 && GD.GREATSWORD.dmgMul > GD.DAGGER_GUARD.dmgMul - 0.25 && GD.GREATSWORD.fps === 8, '대검: 이동 느림·받는 피해 보정·공격 8fps');
    // 스킬: 액티브 5(b a s ss sss) + 패시브 2
    eq(GS5.map((id) => GD.SKILLS[id].grade).join(), 'b,a,s,ss,sss', '대검 액티브 5종 등급 b/a/s/ss/sss'); assert(GS5.every((id) => GD.SKILLS[id].weapon === 'greatsword' && GD.SKILLS[id].cd >= 3 && GD.SKILLS[id].cd <= 12), '대검 액티브: 무기 greatsword·쿨 3~12');
    eq(GK.weaponSkills('greatsword').length, 5, '대검 액티브 5개'); assert(['titan_grip', 'bark_skin'].every((id) => GD.SKILLS[id].kind === 'passive' && GD.PASSIVES.includes(id)), '대검 패시브 2종');
    assert(GS5.concat(['titan_grip', 'bark_skin']).every((id) => /[가-힣]/.test(GI.skillName(id)) && GI.skillName(id) !== id && /[가-힣]/.test(GI.skillDesc(GD.SKILLS[id], 1, 1))), '대검 스킬 이름·설명 한글');
    assert(GD.SKILLS.forest_judgment.grade === 'sss' && GD.SYNTH.forest_judgment.length === 3 && GD.SYNTH.forest_judgment.every(([m]) => GD.SKILLS[m].weapon === 'greatsword'), '숲의 심판 = 대검 하위 3종 합성');
    { const s = newState(); for (const [m, n] of GD.SYNTH.forest_judgment) s.skills[m] = { level: 1, cards: n }; eq(GK.synthBlock(s, 'forest_judgment'), '', '합성 재료 충족'); assert(GK.synthSkill(s, 'forest_judgment') && s.skills.forest_judgment.level === 1 && s.skills.heavy_cleave.cards === 0, '합성 → 숲의 심판 해금·재료 소모'); }
    // 슬롯: 5칸·자동 배치(등급 높은 순)·다른 무기 스킬 불가
    { const s = newState(); for (const id of GS5) s.skills[id] = { level: 1, cards: 0 }; eq(GK.slotsOf(s, 'greatsword').join(), 'forest_judgment,iron_stance,whirlwind_blade,earth_rend,heavy_cleave', '대검 자동 배치 5칸(등급 높은 순)');
      assert(GK.canSlot('greatsword', 'heavy_cleave') && !GK.canSlot('greatsword', 'fern_flurry') && !GK.canSlot('dagger', 'heavy_cleave'), '대검 스킬은 대검 슬롯에만'); assert(GK.sanitizeSlots({ greatsword: ['heavy_cleave', 'heavy_cleave', 'fern_flurry'] }).greatsword.join() === 'heavy_cleave,,,,', '대검 슬롯 저장 검증(중복·다른 무기 제거)');
      for (const id of GS5) assert(GK.runeSlotOpen({ skills: { [id]: { level: 3 } } }, id), `${id} 룬 슬롯 Lv3에 열림`); assert(GK.runeFits(GD.SKILLS.heavy_cleave, 'power') && GK.runeFits(GD.SKILLS.earth_rend, 'extra') && GK.runeFits(GD.SKILLS.iron_stance, 'haste') && !GK.runeFits(GD.SKILLS.iron_stance, 'pierce'), '대검 스킬 룬 연동(룬 종류별 적합)'); }
    // 패시브·버프 합산
    { const s = newState(); s.skills.titan_grip = { level: 10, cards: 0 }; s.skills.bark_skin = { level: 10, cards: 0 }; const p = GK.passiveStats(s); assert(near2(p.atkPct, 0.04) && near2(p.guard, 0.03), '거인의 손아귀 +0.4%/Lv · 껍질 피부 -0.3%/Lv'); const w = newWorld(); assert(heroStats(s, w).atk > heroStats(newState(), newWorld()).atk, '패시브 공격력이 영웅 공격력에 반영');
      s.skills.bark_skin.level = 9999; eq(GK.passiveStats(s).guard, GD.STAT_CAP.guard, '받는 피해 감소 상한'); }
    // 장착·전투 방식
    { const s = newState(), w = newWorld(); s.items.greatsword_D_1 = { count: 1, level: 1, opts: [] }; assert(equipItem(s, w, 'greatsword_D_1') && s.weapon === 'greatsword' && s.equipped.weapon === 'greatsword_D_1', '무기 칸에 대검 장착 → 대검 모드'); eq(slotOf('greatsword'), 'weapon', '대검 = 무기 칸');
      const bow = newState(); assert(heroStats(s, newWorld()).speed < heroStats(bow, newWorld()).speed, '대검 모드 이동 속도 느림'); eq(weaponKind(s), 'greatsword', 'weaponKind');
      // 받는 피해: 대검 < 활, 철벽 자세 버프로 더 줄어듦
      const hp = (st) => { const ww = newWorld(); ww.hero.hp = ww.hero.maxHp = 1000; GC.damageHero(st, ww, 100); return 1000 - ww.hero.hp; }; const orig = Math.random; Math.random = () => 0.99;
      const bowDmg = hp(bow), gsDmg = hp(s); assert(gsDmg < bowDmg && near2(gsDmg, 100 * GD.GREATSWORD.dmgMul, 1e-6), '대검 받는 피해 = ×dmgMul');
      { const ww = newWorld(); ww.hero.hp = ww.hero.maxHp = 1000; ww.buffs.push({ id: 'iron_stance', stat: 'guard', val: 0.35, t: 5, dur: 5 }); GC.damageHero(s, ww, 100); assert(near2(1000 - ww.hero.hp, 100 * GD.GREATSWORD.dmgMul * 0.65, 1e-6), '철벽 자세: 받는 피해 -35% 추가'); }
      Math.random = orig; }
    // 기본 공격: 사거리 안 적을 느리게(0.5초 휘두르기, 절반에 타격) 친다
    { const s = newState(), w = newWorld(); s.items.greatsword_D_1 = { count: 1, level: 1, opts: [] }; equipItem(s, w, 'greatsword_D_1'); s.hero.level = 5; w.noAutoSkill = true; updateStage(s, w, 0.1);
      const m = w.monsters[0]; m.hp = m.maxHp = 1e9; m.x = w.hero.x + 40; m.y = w.hero.y; w.hero.atkTimer = 0; const rng = () => 0; updateCombat(s, w, 0.05, rng);
      eq(w.hero.anim.name, 'greatsword', '대검 공격 동작 시작'); eq(m.hp, 1e9, '시작 직후엔 아직 안 맞음'); for (let t = 0; t < 0.3; t += 0.05) updateCombat(s, w, 0.05, rng); assert(m.hp < 1e9, '동작 절반(0.25초) 뒤 타격');
      const t0 = w.hero.atkTimer; assert(t0 > 0.3 && t0 <= GD.WEAPONS.greatsword.gap, '공격 간격 ≈ gap(0.9)'); }
    // 스킬 시전: 묵직한 베기·대지 가르기·회오리 칼날은 피해, 철벽 자세는 버프, 숲의 심판은 낙뢰 뒤 큰 피해
    for (const id of ['heavy_cleave', 'earth_rend', 'whirlwind_blade', 'forest_judgment']) { const s = newState(), w = newWorld(); s.items.greatsword_D_1 = { count: 1, level: 1, opts: [] }; equipItem(s, w, 'greatsword_D_1'); s.skills[id] = { level: 1, cards: 0 }; s.hero.level = 20; w.noAutoSkill = true; updateStage(s, w, 0.1);
      const m = w.monsters[0]; m.hp = m.maxHp = 1e9; m.x = w.hero.x + 30; m.y = w.hero.y; m.atkTimer = 99; assert(GC.castSkill(s, w, id, () => 0), `${id} 시전`); for (let t = 0; t < 1.6; t += 0.05) { m.x = w.hero.x + 30; m.y = w.hero.y; updateCombat(s, w, 0.05, () => 0); } assert(m.hp < 1e9, `${id} 피해`); assert(w.cooldowns[id] > 0, `${id} 쿨타임 시작`); }
    { const s = newState(), w = newWorld(); s.items.greatsword_D_1 = { count: 1, level: 1, opts: [] }; equipItem(s, w, 'greatsword_D_1'); s.skills.iron_stance = { level: 1, cards: 0 }; updateStage(s, w, 0.1); w.noAutoSkill = true; assert(GC.castSkill(s, w, 'iron_stance', () => 0), '철벽 자세 시전'); for (let t = 0; t < 0.3; t += 0.05) updateCombat(s, w, 0.05, () => 0);
      assert(w.buffs.some((b) => b.id === 'iron_stance' && b.stat === 'guard'), '철벽 자세 방어 버프'); assert(heroStats(s, w).guard > 0.3, '버프 → guard 능력치'); }
    // 레이어·앵커: 9종 전부, 대검은 ANCHOR_FIX 없음
    { const has = (id) => id.startsWith('weapon_greatsword_g') || /_body_/.test(id), anc = {}; for (const av of AVATAR_IDS) { const a = readJson2(`design/export/pixel/${av}_anchors_greatsword.json`); anc[av] = a; assert(a?.states?.atk_dagger?.length === 4 && a.states.idle && a.states.walk && a.states.cast && a.states.hurt, `${av} 대검 앵커 상태 6종·공격 4프레임`);
        eq(a.states.atk_dagger.map((f) => f.rot_r).join(), '-55,10,135,150', `${av} 대검 공격 rot_r [-55,10,135,150]`); }
      const sh = GL.heroSheet('rina', 'greatsword', 'greatsword', 6, has, anc); assert(sh.layered && sh.id === 'rina_body_atk_greatsword' && sh.layer === 'weapon_greatsword_g6' && sh.weapon === 'greatsword', '대검 공격 시트 = 몸 atk 시트(재생용 id) + 대검 레이어'); eq(sh.st, 'atk_greatsword', '몸 상태');
      assert(!GL.heroSheet('rina', 'greatsword', 'greatsword', 6, has, {}).layered, '앵커 없음 → 통짜 폴백'); assert(GL.heroSheet('rina', 'dagger', 'dagger', 1, (id) => /_body_atk_dagger|weapon_dagger_g1/.test(id), { rina: readJson2('design/export/pixel/rina_anchors.json') }).id === 'rina_body_atk_dagger', '단검은 그대로');
      const a0 = anc.rina.states.walk[0]; eq(GL.finalAnchor('greatsword', a0, 'walk').rot_r, a0.rot_r, '대검 걷기: ANCHOR_FIX(+45도) 적용 안 함'); eq(GL.finalAnchor('dagger', a0, 'walk').rot_r, a0.rot_r + 45, '단검 걷기: ANCHOR_FIX 그대로'); eq(GL.finalAnchor('greatsword', a0, 'walk').hand_r.join(), a0.hand_r.join(), '대검 걷기: 손 위치도 그대로');
      const L = GL.layerPlan(a0, 'greatsword', 'weapon_greatsword_g1', { weapon_greatsword_g1: [16, 25] }); eq(L.length, 2, '대검 레이어 순서: 몸 + 무기'); assert(L[1].at === a0.hand_r && L[1].rot === a0.rot_r && L[1].grip[1] === 25, '대검 = 오른손(hand_r, rot_r), grip (16,25)'); assert(L[0].body, '몸이 먼저');
      const wt = readJson2('design/export/pixel/weapons-greatsword.json'); for (let g = 1; g <= 6; g++) { const e = wt[`weapon_greatsword_g${g}`]; assert(e && e.grip.join() === '16,25' && e.cell.join() === '32,32', `weapon_greatsword_g${g} grip [16,25]·cell 32`); } }
    // 에셋: MANIFEST-MAP 병합(레이어 6·아이콘·스킬 아이콘 7·이펙트 8), 대검 공격 시트 파생(8fps)
    { const N = mm?._new_ids || {}; for (let g = 1; g <= 6; g++) assert(N[`weapon_greatsword_g${g}`]?.frameW === 32, `MANIFEST-MAP weapon_greatsword_g${g}`); assert(N.items6_greatsword?.frames === 6 && N.items6_greatsword.frameW === 24, 'items6_greatsword 6칸');
      for (const id of GS5.concat(['titan_grip', 'bark_skin'])) assert(N['skill_' + id]?.frameW === 24, `스킬 아이콘 skill_${id}`); for (const id of ['fx_gs_swing', 'fx_skill_heavy_cleave', 'fx_skill_earth_rend', 'fx_skill_whirlwind_blade', 'fx_skill_iron_stance', 'fx_skill_forest_judgment', 'fx_gs_shock', 'fx_gs_aura']) assert(N[id]?.px === 1 && N[id].pivot && N[id].frames > 1, `이펙트 시트 ${id}`);
      const list = GA.applyPixelMap([{ id: 'rina_body_atk_dagger', file: 'a.png', frameW: 32, frameH: 32, frames: 5, fps: 20 }], { map: { rina_body_atk_dagger: { new: { file: 'p.png', frameW: 32, frameH: 32, frames: 4 } } } }), g2 = list.find((e) => e.id === 'rina_body_atk_greatsword'), d2 = list.find((e) => e.id === 'rina_body_atk_dagger');
      assert(g2 && g2.file === 'p.png' && g2.frames === 4 && g2.fps === 8 && g2.loop === false && d2.fps === 16, '대검 공격 시트: 단검 몸 시트 재사용, 8fps(단검은 그대로 16)'); eq(GA.applyPixelMap(list, { map: {} }).length, list.length, '대검 시트 중복 추가 없음'); }
    // 장비: 이름·아이콘·세트 아이콘 폴백
    eq(GI.itemNameKo('greatsword', 0), '투박한 쇠 대검', '대검 D 이름'); eq(GI.KO.items.greatsword.length, 6, '대검 이름 6단계'); eq(GI.KO.parts.greatsword, '대검', '부위 이름'); eq(GI.itemNameKo('greatsword', 6), GI.itemNameKo('greatsword', 5), 'SSS = SS 이름');
    eq(GIt.setGearCell('greatsword', 3).join(), 'setgear_greatsword,3', '대검 세트 아이콘 = setgear_greatsword 칸'); assert(GD.PARTS.greatsword && mm._new_ids.items6_greatsword && mm._new_ids.setgear_greatsword.frames === 7, '대검 세트·폴백 시트 존재');
    // 드랍·소환 무기 종류 보정
    { const mix = GR.weaponMix({ items: { bow_D_1: { count: 5 }, dagger_D_1: { count: 5 } } }); assert(mix[2] > mix[0] && mix[2] > mix[1], '대검이 없으면 대검이 더 잘 나옴'); eq(GR.weaponMix(null).join(), '1,1,1', '무기 없음 = 균등'); eq(GR.fixWeaponPart('bow', [0, 0, 1], () => 0.5), 'greatsword', '무기 부위 → 보정 확률로 대검'); eq(GR.fixWeaponPart('armor', [0, 0, 1], () => 0.5), 'armor', '무기 아닌 부위 그대로');
      const cnt = { bow: 0, dagger: 0, greatsword: 0 }; let seed = 7; const r = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; const s = newState(); s.cur.gems = 1e9; for (let i = 0; i < 40; i++) for (const x of summon(s, 'equip', 50, r)) { const p = x.id.split('_')[0]; if (p in cnt) cnt[p]++; }
      assert(cnt.greatsword > 100 && cnt.bow > 100 && cnt.dagger > 100, `장비 소환 무기 3종 모두 나옴(${JSON.stringify(cnt)})`); const k = Object.values(cnt); assert(Math.max(...k) / Math.min(...k) < 1.5, '무기 3종이 비슷하게(보유 수 반대 보정)');
      const out = []; for (let i = 0; i < 4000; i++) for (const d of rollDrops(30, 'normal', r, 10, GR.weaponMix(s))) if (d.kind === 'equip') out.push(d.key.split('_')[0]); assert(out.includes('greatsword'), '필드 드랍에 대검'); }
    { const P = skillPickProbs(1), gsP = Object.entries(P).filter(([id]) => GD.SKILLS[id].weapon === 'greatsword').reduce((a, [, v]) => a + v, 0); assert(gsP > 0.1, `스킬 소환에 대검 스킬(${(gsP * 100).toFixed(1)}%)`); assert(near2(Object.values(P).reduce((a, b) => a + b, 0), 1, 1e-9), '스킬 소환 확률 합 1(대검 포함)');
      const Pg = skillPickProbs(1, 'greatsword'); assert(Object.entries(Pg).filter(([id]) => GD.SKILLS[id].weapon === 'greatsword').reduce((a, [, v]) => a + v, 0) > gsP, '대검 장착 시 대검 스킬 우선(×2)'); }
    // 저장·불러오기: 대검 장비·슬롯 보존, 옛 저장(대검 없음) 호환
    { const s = newState(); s.items.greatsword_C_2 = { count: 2, level: 7, opts: [] }; s.equipped.weapon = 'greatsword_C_2'; s.weapon = 'greatsword'; s.skills.earth_rend = { level: 3, cards: 1 }; s.skillSlots = { greatsword: ['earth_rend', null, null, null, null] };
      const t = deserialize(serialize(s)); eq(t.equipped.weapon, 'greatsword_C_2', '저장: 대검 장착 유지'); eq(t.weapon, 'greatsword', '저장: 전투 방식 대검'); eq(t.items.greatsword_C_2.level, 7, '저장: 대검 레벨'); eq(t.skillSlots.greatsword[0], 'earth_rend', '저장: 대검 스킬 슬롯');
      const old = JSON.parse(serialize(newState())); delete old.skills.heavy_cleave; old.v = 1; const o = deserialize(JSON.stringify(old)); assert(o && o.weapon === 'bow' && !o.items.greatsword_D_1 && !o.skills.heavy_cleave, '옛 저장(대검 없음): 그대로 불러옴'); assert(GK.slotsOf(o, 'greatsword').every((x) => x === null), '옛 저장: 대검 슬롯 비어 있음(자동 배치 = 없음)');
      const bad = JSON.parse(serialize(s)); bad.items['greatsword_X_1'] = { count: 1, level: 1, opts: [] }; bad.skillSlots.greatsword = ['fern_flurry', 'earth_rend']; const b = deserialize(JSON.stringify(bad)); assert(!b.items.greatsword_X_1 && b.skillSlots.greatsword.join() === ',earth_rend,,,'.replace(/^,/, '') || b.skillSlots.greatsword[1] === 'earth_rend', '저장 검증: 잘못된 대검 키·슬롯 정리'); }
    // 무기 강화 이펙트: 대검도 +10~+30 층이 나온다(전용 시트 fx_wfx_*_greatsword)
    { const s = newState(); s.items.greatsword_D_1 = { count: 1, level: 30, opts: [] }; s.equipped.weapon = 'greatsword_D_1'; s.weapon = 'greatsword'; const has = (id) => /^fx_wfx_.*_greatsword$/.test(id), L = GE.auraLayers(s, newWorld(), has);
      eq(L.map((x) => x.id.replace('fx_wfx_', '').replace('_greatsword', '')).sort().join(), 'aura,halo,pillar,rune', '대검 +30: 룬·기둥·폭풍·후광 층'); assert(L.every((x) => x.id.endsWith('_greatsword') && x.filter === undefined), '대검 강화 층 = 대검 전용 시트, 색 필터 없음'); for (const id of ['rune', 'pillar', 'aura', 'shock', 'halo']) assert(mm._new_ids['fx_wfx_' + id + '_greatsword']?.px === 1, '대검 강화 시트 등록: ' + id); assert(GE.wfxTint('dagger') === undefined && GE.wfxTint('bow') === undefined, '활·단검은 색 필터 없음');
      eq(GE.wfxSheetWeapon('greatsword'), 'greatsword', '대검 → 대검 시트'); assert(GD.WEAPON_ENHANCE_FX.emberColors.greatsword, '대검 불꽃 색'); }
    // 합성·강화 비용: 무기 배수 적용
    assert(GD.WEAPON_PARTS.every((p) => GIt.enhanceCost(2, 5, p).stones === GIt.enhanceCost(2, 5, 'bow').stones), '대검 강화 비용 = 무기 배수(활·단검과 같음)'); eq(GIt.mergeTarget('greatsword_D_4'), 'greatsword_C_1', '대검 합성 대상');
    // 대검 anim 이름
    { const a = newAnim(); requestAnim(a, 'greatsword'); eq(a.name, 'greatsword', '대검 공격 동작 요청'); requestAnim(a, 'bow'); eq(a.name, 'greatsword', '단발 중엔 다른 공격이 끊지 못함'); stepAnim(a, 0.45, false, () => undefined); eq(a.name, 'greatsword', '시트 없음: 0.45초엔 아직(0.5초)'); stepAnim(a, 0.1, false, () => undefined); eq(a.name, 'idle', '0.5초 뒤 대기로'); eq(rinaSheet('greatsword', 'greatsword', () => false).id, 'rina_atk_dagger', '통짜 폴백: 단검 시트'); } }
  // ---- 2차 QA 잔여(12/05): 골드→강화석 교환 · 카이팅 평균 거리 · 대검 방어 ----
  { const X = { ...EXI };
    const s = newState(); s.stage.best = 22; const i0 = X.exchangeInfo(s, 1e12);
    assert(i0.price >= 2 * (killReward(22).gold / killReward(22).stones) - 1 && i0.price > killReward(22).gold / killReward(22).stones, `교환 가격 > 처치 드랍 비율(${i0.price})`); eq(i0.cap, GD.EXCHANGE.capKills * killReward(22).stones, '일일 한도 = 처치 N회분 강화석');
    eq(X.exchangeStones(s, 10, 1e12), null, '골드 0이면 교환 불가'); s.cur.gold = i0.price * 15 + 3; const r = X.exchangeStones(s, 10, 1e12);
    eq(r.stones, 10, '10개 교환'); eq(s.cur.stones, 10, '강화석 +10'); eq(s.cur.gold, i0.price * 5 + 3, '골드 차감'); eq(X.exchangeInfo(s, 1e12).used, 10, '오늘 사용량 기록');
    eq(X.exchangeStones(s, 'max', 1e12).stones, 5, '최대 = 가진 골드로 살 수 있는 만큼'); eq(s.cur.gold, 3, '남은 골드 3');
    s.cur.gold = 1e12; const left = X.exchangeInfo(s, 1e12).left; eq(X.exchangeStones(s, 'max', 1e12).stones, left, '한도까지만 교환'); eq(X.exchangeStones(s, 1, 1e12), null, '한도 소진 후 교환 불가'); eq(X.exchangeInfo(s, 1e12).afford, 0, '한도 소진 afford 0');
    eq(X.exchangeStones(s, 0.5, 1e12), null, '0개·소수 불가'); const next = X.exchangeInfo(s, 1e12 + 86400000 * 2); eq(next.used, 0, '날짜가 바뀌면 한도 초기화'); assert(X.exchangeStones(s, 1, 1e12 + 86400000 * 2), '다음 날 교환 가능');
    const t = deserialize(serialize(s)); eq(t.exchange.n, s.exchange.n, '저장: 교환 사용량 유지'); eq(t.exchange.day, s.exchange.day, '저장: 교환 날짜 유지');
    const old = JSON.parse(serialize(newState())); delete old.exchange; eq(deserialize(JSON.stringify(old)).exchange.n, 0, '옛 저장(교환 없음) = 빈 값'); const bad = JSON.parse(serialize(s)); bad.exchange = { day: 'x', n: -5 }; eq(deserialize(JSON.stringify(bad)).exchange.n, 0, '깨진 교환 값 정리');
    assert(X.exchangePrice(1) >= GD.EXCHANGE.minPrice && X.exchangePrice(100) > X.exchangePrice(50), '가격은 최소 이상, 스테이지 따라 증가'); }
  // 카이팅: 한쪽 적만 보고 도망치지 않고 모든 적 평균 거리도 본다(적 1명 반대편 vs 무리 쪽)
  { const z = HZ_QA, p = { x: 400, y: 330 }, E = [{ x: 380, y: 330 }, { x: 330, y: 300 }, { x: 330, y: 360 }];   // 가까운 적 1명 왼쪽, 무리는 왼쪽 위·아래
    const d = kiteDir(p, E, z); assert(d.x > 0.3, `무리가 있는 왼쪽 반대(오른쪽)로 도망(dx ${d.x.toFixed(2)})`); assert(GD.KITE_AVG > 0, 'KITE_AVG 설정'); }
  // 대검 방어 보정 상수(sim --bigboss S80 승률 근거)
  assert(GD.GREATSWORD.dmgMul < 0.55 && GD.GREATSWORD.dmgMul > 0.2, '대검 받는 피해 보정 범위');
  // 모바일: index.html에 viewport 메타(없으면 폰이 980px 가상 폭으로 그려 세로 회전 배치가 안 켜짐)·터치 팬 허용, 교환 버튼 터치 크기
  { const fs = typeof process !== 'undefined' && process.getBuiltinModule ? process.getBuiltinModule('fs') : null;
    if (fs) { const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'); assert(/<meta name="viewport" content="width=device-width/.test(html), 'viewport 메타'); assert(!/touch-action:\s*none/.test(html), '터치 스크롤을 막지 않음(touch-action:none 없음)'); assert(/#sheet \.xchg button\{height:30px/.test(html), '교환 버튼 높이 30px'); } }
    { const v = fitView(390, 844, 3); assert(v.rot && v.k > 0.7, `세로 폰 회전 배치(k ${v.k.toFixed(2)})`); const p = toScreen(v, 480, 270), q = toLogical(v, p.x, p.y); assert(Math.abs(q.x - 480) < 1e-6 && Math.abs(q.y - 270) < 1e-6, '세로 회전 터치 좌표 ↔ 논리 좌표 왕복'); }
  // ---- 보물 던전(12/05): 입장권·층 진행·보상·저장 호환·기둥 연결·상태 분리 ----
  { const V0 = GD.VAULT, NOW = Date.UTC(2026, 11, 5, 12), DAY = 86400000, mk = () => { const s = newState(), w = newWorld(); s.stage.best = s.stage.current = 20; s.lastSeen = NOW; return { s, w }; };
    // 입장권: 첫 접속 = 오늘 3장, 입장하면 1장 소모, 같은 날 안 채워짐, 다음 날 3장으로 초기화(남은 장·보너스 모두)
    { const { s, w } = mk(); eq(VT.vaultToday(s, NOW).tickets, V0.daily, '입장권 오늘 기본 3장'); assert(VT.enterVault(s, w, NOW), '입장 성공'); eq(s.vault.tickets, 2, '입장권 1장 소모'); eq(VT.vaultToday(s, NOW + 3600000).tickets, 2, '같은 날 다시 안 채워짐'); assert(VT.enterBlock(s, w, NOW) === '이미 던전 중입니다', '던전 중 재입장 불가');
      VT.endVault(s, w, 'cancel'); s.vault.tickets = 0; assert(VT.enterBlock(s, w, NOW), '입장권 0이면 입장 불가'); eq(VT.vaultToday(s, NOW + DAY).tickets, V0.daily, '다음 날 3장으로 초기화(자정 리셋)');
      s.vault.tickets = 4; s.vault.bonus = 1; VT.vaultToday(s, NOW + 2 * DAY); eq(s.vault.tickets, V0.daily, '남은 장이 있어도 초기화(이월 없음)'); eq(s.vault.bonus, 0, '보너스 초기화');
      const s2 = newState(); s2.lastSeen = NOW + 3 * DAY; VT.vaultToday(s2, NOW); const d = s2.vault.day; VT.vaultToday(s2, NOW); eq(s2.vault.day, d, '시계를 되돌려도(lastSeen) 날짜가 되돌아가지 않음'); }
    // 필드 드랍: 하루 보너스·보유 상한
    { const { s } = mk(); let got = 0; for (let i = 0; i < 20; i++) if (VT.rollTicket(s, 'boss', () => 0, NOW)) got++; eq(got, V0.bonusMax, '필드 드랍 하루 최대 2장'); eq(s.vault.tickets, V0.daily + V0.bonusMax, '보유 5장'); assert(s.vault.tickets <= V0.cap, '보유 상한');
      assert(!VT.rollTicket(s, 'boss', () => 0, NOW), '상한이면 더 안 나옴'); const t = mk(); t.s.vault = { ...GD, day: '' }; t.s.vault = undefined; assert(VT.vaultToday(t.s, NOW).tickets === 3, 'vault 필드 없어도 복구');
      const z = mk().s; let n = 0; for (let i = 0; i < 5000; i++) if (VT.rollTicket(z, 'normal', () => 0.5, NOW)) n++; eq(n, 0, '확률 밖이면 안 나옴'); assert(V0.ticketDrop.boss > V0.ticketDrop.mini && V0.ticketDrop.mini > V0.ticketDrop.elite && V0.ticketDrop.elite > V0.ticketDrop.normal, '입장권 드랍률은 보스가 가장 높음'); }
    // 층 구성: 스케일은 최고 스테이지 기준, 층이 오를수록 강함, 보스는 서로 다름(기존 풀), 5층 = 대보스
    { const ids = new Set(), hp = [], atk = []; const { s, w } = mk(); VT.enterVault(s, w, NOW); const pool = new Set([...GD.BOSSES.map((b) => b.id), ...GD.BOSS_ALT.map((b) => b.id)]);
      for (let f = 1; f <= V0.floors; f++) { const b = VT.vaultBoss(s.stage.best, f, w.vault.bossIds[f - 1], 0, 0); ids.add(b.id); hp.push(b.maxHp); atk.push(b.atk); assert(pool.has(b.id), `층${f} 보스는 기존 풀`); eq(b.size, f === V0.floors ? GD.SIZE.boss : GD.MINI_BOSS.size, `층${f} 크기`); }
      eq(ids.size, V0.floors, '5층 보스 모두 다름'); assert(hp.every((v, i) => i === 0 || v > hp[i - 1]), '층이 오를수록 HP 증가'); assert(atk.every((v, i) => i === 0 || v >= atk[i - 1]), '층이 오를수록 공격 비감소');
      const hi = VT.vaultBoss(80, 3, 'boss_mossback', 0, 0), lo = VT.vaultBoss(20, 3, 'boss_mossback', 0, 0); assert(hi.maxHp > lo.maxHp * 100, '최고 스테이지가 높을수록 보스 HP 증가'); eq(VT.vaultStage(1, 1), 1, '기준 스테이지 최소 1'); eq(VT.vaultStage(20, 5), 21, '5층 = 최고+1'); }
    // 5층 전부 클리어: 스테이지·처치 수 불변, 층 보상 즉시 지급, 상자, 결과
    { const { s, w } = mk(); s.stage.kills = 7; const st0 = JSON.stringify(s.stage), g0 = s.cur.gold, ld = [], run = () => { for (let i = 0; i < 400 && w.vault && !w.boss; i++) updateStage(s, w, 0.1); };
      VT.enterVault(s, w, NOW); assert(w.vault && !w.boss, '입장 직후 보스 없음(준비)'); eq(w.monsters.length, 0, '던전엔 일반 몬스터 없음'); for (let i = 0; i < 20; i++) updateStage(s, w, 0.1); eq(w.monsters.length, 0, '던전 중 일반 스폰 없음'); eq(JSON.stringify(s.stage), st0, '던전 중 스테이지 진행 불변');
      let cols = new Set();
      for (let f = 1; f <= V0.floors; f++) { run(); assert(w.boss && w.vault.floor === f, `${f}층 보스 등장`); cols.add(w.vault.layout.cols + 'x' + w.vault.layout.rows); const gold0 = s.cur.gold, nStone = s.cur.stones; w.boss.hp = 0; killEnemy(s, w, w.boss); ld.push(s.cur.gold - gold0); assert(s.cur.gold > gold0 && s.cur.stones > nStone, `${f}층 클리어 즉시 골드·강화석 지급`);
        eq(JSON.stringify(s.stage), st0, `${f}층 처치 후에도 스테이지 불변(처치 수 포함)`); if (f < V0.floors) { for (let i = 0; i < 40; i++) updateStage(s, w, 0.1); } }
      assert(ld.every((v, i) => i === 0 || v > ld[i - 1]), '층 보상 골드는 층이 오를수록 증가'); assert(!w.vault && w.vaultResult && w.vaultResult.why === 'clear' && w.vaultResult.cleared === 5, '5층 클리어 → 결과 clear'); assert(s.cur.gold - g0 >= ld.reduce((a, b) => a + b, 0), '골드 총합 반영');
      assert(w.vaultResult.got.runes >= V0.chest.runes + V0.runeK.reduce((a, b) => a + b, 0), '룬 조각 = 층 + 상자'); eq(s.vault.best, 5, '최고 기록 5층'); eq(w.hero.dead, false, '결과 후 영웅 정상'); assert(w.hero.hp > 0, '결과 후 HP 회복'); assert(cols.size >= 2, '층마다 방 크기가 달라짐'); }
    // 실패 3종: 사망 / 시간 초과 / 포기 = 지금까지 층 보상만, 스테이지 사망 처리·후퇴 없음
    { for (const how of ['dead', 'time', 'cancel']) { const { s, w } = mk(); VT.enterVault(s, w, NOW); const run = () => { for (let i = 0; i < 400 && !w.boss; i++) updateStage(s, w, 0.1); };
        run(); w.boss.hp = 0; killEnemy(s, w, w.boss); for (let i = 0; i < 40; i++) updateStage(s, w, 0.1); run(); const gold1 = s.cur.gold, st0 = JSON.stringify(s.stage);   // 1층만 클리어, 2층 도중
        if (how === 'dead') { w.hero.maxHp = w.hero.hp = 10; damageHero(s, w, 1e9); } else if (how === 'time') { w.vault.t = 0.05; updateStage(s, w, 0.1); } else { assert(!VT.quitVault(s, w), '포기 첫 누름 = 확인 대기'); assert(w.vault, '확인 대기 중엔 계속'); assert(VT.quitVault(s, w), '두 번째 누름 = 포기'); }
        assert(!w.vault && w.vaultResult.why === how && w.vaultResult.cleared === 1, `${how}: 던전 종료, 1층 클리어 기록`); eq(s.cur.gold, gold1, `${how}: 추가 지급 없음(1층 보상은 이미 지급)`); eq(JSON.stringify(s.stage), st0, `${how}: 스테이지 불변`); eq(w.hero.dead, false, `${how}: 영웅 일어섬`); assert(!w.death, `${how}: 스테이지 사망 배너 없음`); eq(w.boss, null, `${how}: 보스 정리`); } }
    // ---- 3차 QA(12/05): 최소 입장 스테이지·화력 맞춤·권장 공격력·ambient 가드·무기 종류 필터 ----
    { const { s, w } = mk(); s.stage.best = s.stage.current = V0.minStage - 1; assert(/입장/.test(VT.enterBlock(s, w, NOW) || ''), '최고 스테이지 미달 → 입장 불가(초반 폭주 방지)'); assert(!VT.enterVault(s, w, NOW) && !w.vault, '미달이면 입장 안 됨'); eq(s.vault?.tickets ?? V0.daily, V0.daily, '미달 입장 시도로 입장권이 줄지 않음');
      s.stage.best = V0.minStage; assert(!VT.enterBlock(s, w, NOW), '최소 스테이지 도달 → 입장 가능'); }
    { const { s, w } = mk(); s.stage.best = 30; const f1 = VT.vaultFit(s, w, 1), f5 = VT.vaultFit(s, w, 5); assert(f1.hpMul >= V0.fit.loMul && f1.hpMul <= V0.fit.hiMul, '맞춤 배율 범위'); eq(f1.rewardMul, Math.min(1, f1.hpMul), '보상 배율 = min(1, 체력 배율)');
      const weak = newState(); weak.stage.best = 30; weak.hero.level = 2; const ww = newWorld(); const fw = VT.vaultFit(weak, ww, 1); eq(fw.hpMul, V0.fit.loMul, 'Lv2 영웅이 S30 던전: 보스 체력 최소 배율로 물러짐'); assert(fw.rewardMul <= V0.fit.loMul + 1e-9, '약한 영웅은 보상도 같이 줄어 경제 보호');
      const strong = newState(); strong.stage.best = 12; strong.hero.level = 80; const fs2 = VT.vaultFit(strong, newWorld(), 1); eq(fs2.hpMul, V0.fit.hiMul, '강한 영웅: 체력 최대 배율'); eq(fs2.rewardMul, 1, '강해도 보상은 늘지 않음');
      const b0 = VT.vaultBoss(30, 1, 'boss_mossback', 0, 0), b1 = VT.vaultBoss(30, 1, 'boss_mossback', 0, 0, { hpMul: 0.5, rewardMul: 0.5 }); assert(Math.abs(b1.maxHp - b0.maxHp * 0.5) < 1e-6, '맞춤 배율이 보스 체력에 반영'); eq(b1.rewardMul, 0.5, '보스에 보상 배율 저장');
      const r1 = VT.floorReward(s, 3, () => 0.99, 1), r2 = VT.floorReward(s, 3, () => 0.99, 0.5); assert(r2.gold <= r1.gold * 0.5 + 1 && r2.stones <= Math.ceil(r1.stones * 0.5) + 1, '보상 배율이 골드·강화석에 반영');
      const a = VT.vaultAdvice(s, w); assert(a.need > 0 && Number.isFinite(a.have), '권장 공격력 계산'); const a2 = VT.vaultAdvice(strong, newWorld()); assert(a2.ok, '강한 영웅은 권장 충족'); eq(VT.vaultAdvice(weak, ww).ok, false, 'Lv2는 권장 미달'); }
    { const s = newState(); s.items.greatsword_D_1 = { count: 1, level: 1, opts: [] }; eq(invKeys(s, 'weapon', 'grade', () => false, 'greatsword').join(), 'greatsword_D_1', '무기 탭 종류 필터: 대검만'); assert(invKeys(s, 'weapon', 'grade', () => false, '').length >= 3, '필터 없음 = 전부'); eq(invKeys(s, 'armor', 'grade', () => false, 'greatsword').length, invKeys(s, 'armor').length, '필터는 무기 탭에서만');
      eq(invGroups('all', invKeys(s, 'all'), 'greatsword')[0][0], 'greatsword', '장착 중인 무기 종류 묶음이 맨 위'); eq(invGroups('all', invKeys(s, 'all'))[0][0], 'bow', 'first 없으면 기본 순서'); }
    { for (const ch of [-1, NaN, undefined, 7, 2.5]) assert(Array.isArray(ambientSpecs(ch)), 'ambientSpecs 비정상 챕터 방어: ' + ch); for (const v of [0, -3, NaN, undefined]) { const c = chapterOf(v); assert(c >= 0 && c <= 4, 'chapterOf 방어: ' + v); } }
    // 던전 중 영웅 이동 제한: zoneOf가 방 활동 반경
    { const { s, w } = mk(); VT.enterVault(s, w, NOW); const z = w.vault.layout.zone; assert(z.x0 < z.x1 && z.y0 < z.y1, '방 활동 반경'); assert(w.hero.x >= z.x0 && w.hero.x <= z.x1 && w.hero.y >= z.y0 && w.hero.y <= z.y1, '영웅 시작 위치 방 안'); }
    // 저장 호환: 옛 저장(vault 없음)·깨진 값·왕복, 진행 중인 판은 저장되지 않음
    { const old = JSON.parse(serialize(newState())); delete old.vault; const o = deserialize(JSON.stringify(old)); eq(o.vault.tickets, V0.daily, '옛 저장(vault 없음) = 3장'); eq(o.vault.best, 0, '옛 저장 기록 0');
      const bad = JSON.parse(serialize(newState())); bad.vault = { day: 5, tickets: -3, bonus: 99, runs: 'x', best: 99 }; const b = deserialize(JSON.stringify(bad)).vault; assert(b.tickets >= 0 && b.tickets <= V0.cap && b.bonus <= V0.bonusMax && b.best <= 5 && b.runs === 0 && b.day === '', '깨진 vault 값 정리');
      const { s, w } = mk(); VT.enterVault(s, w, NOW); const t = deserialize(serialize(s)); eq(t.vault.tickets, s.vault.tickets, '저장: 입장권 유지'); eq(t.vault.runs, 1, '저장: 입장 수 유지'); assert(!('floor' in t.vault) && !JSON.stringify(s).includes('"layout"'), '진행 중인 판(world.vault)은 저장 안 함'); eq(deserialize(JSON.stringify({ ...JSON.parse(serialize(s)), vault: null })).vault.tickets, 3, 'vault null 복구'); }
    // 기둥 배치: 시드·층마다 달라지고 항상 연결(갇힌 칸 없음), 시작 지점·간격 규칙, 막으면 연결 검사가 거부
    { let fine = 0, minPillars = 99, sizes = new Set(), diff = 0; for (let seed = 1; seed <= 150; seed++) for (let f = 1; f <= 5; f++) { const L = VT.vaultLayout(seed * 977, f); fine += VT.layoutConnected(L) ? 1 : 0; minPillars = Math.min(minPillars, L.pillars.length); sizes.add(L.cols + 'x' + L.rows);
        for (const p of L.pillars) { assert(Math.abs(p.cx - L.heroCell.cx) > 2 || Math.abs(p.cy - L.heroCell.cy) > 2, '기둥이 시작 지점을 막지 않음'); } if (seed < 6) { const M = VT.vaultLayout(seed * 977, f); assert(JSON.stringify(M.pillars) === JSON.stringify(L.pillars) && M.cols === L.cols, '같은 시드 = 같은 방'); } if (f > 1 && JSON.stringify(L.pillars) !== JSON.stringify(VT.vaultLayout(seed * 977, f - 1).pillars)) diff++; }
      eq(fine, 750, '기둥 750방 모두 연결'); assert(minPillars >= 1, '기둥이 있음'); assert(sizes.size >= 8, `방 크기 다양(${sizes.size}종)`); assert(diff > 500, '층마다 기둥 배치가 달라짐');
      const L = VT.vaultLayout(12345, 3), wall = { ...L, pillars: Array.from({ length: L.rows }, (_, cy) => ({ cx: Math.floor(L.cols / 2), cy })) }; assert(!VT.layoutConnected(wall), '세로로 꽉 막으면 연결 검사가 거부'); const diag = { ...L, cols: 4, rows: 4, heroCell: { cx: 0, cy: 0 }, pillars: [{ cx: 1, cy: 0 }, { cx: 0, cy: 1 }] }; assert(!VT.layoutConnected(diag), '구석 가두기 거부');
      const p = L.pillars[0], o = { x: p.px + 1, y: p.py }; VT.pushOut(o, L); assert(Math.hypot(o.x - p.px, o.y - p.py) >= 16.9, '기둥 안의 영웅은 밖으로 밀림'); const far = { x: -50, y: 9999 }; VT.pushOut(far, L); assert(far.x >= L.zone.x0 && far.y <= L.zone.y1, '활동 반경 밖은 안으로'); }
    // 보상 크기: 필드보다 크지만 하루 3판이 필드 1시간(처치 30/분) 몫의 1/2 안팎(인플레이션 방지, sim-vault.mjs 근거)
    { const { s } = mk(); s.stage.best = 50; let g = 0, st = 0; const N = 40; for (let i = 0; i < N; i++) for (let f = 1; f <= 5; f++) { const r = VT.floorReward(s, f); g += r.gold; st += r.stones; } g /= N; st /= N; const kr = killReward(50);
      assert(g > kr.gold * 150 && g < kr.gold * 500, `1판 골드 = 처치 ${(g / kr.gold).toFixed(0)}회분(150~500)`); assert(3 * g < kr.gold * 30 * 60 * 0.8, '하루 3판 골드 < 필드 1시간의 80%'); assert(st > kr.stones * 150 && 3 * st < kr.stones * 30 * 60 * 0.8, '강화석 범위');
      const rw = VT.chestReward(s); assert(rw.runes === V0.chest.runes, '상자 룬 조각'); let eqs = 0; for (let i = 0; i < 200; i++) eqs += VT.floorReward(s, 5).equips.length; assert(eqs / 200 > 0.3 && eqs / 200 < 4, '5층 장비 기대 개수 적당'); } }
  const msg = `${total - fails.length}/${total} 통과` + (fails.length ? '\n실패:\n- ' + fails.join('\n- ') : '');
  console.log(msg);
  if (show && typeof document !== 'undefined') { const d = document.createElement('div'); d.id = 'testbox'; d.textContent = msg; document.body.appendChild(d); }
  return { pass: total - fails.length, total, fails };
}

// Node에서 직접 실행: node src/tests.js
if (typeof process !== 'undefined' && (process.argv[1] || '').replace(/\\/g, '/').endsWith('src/tests.js')) process.exitCode = runTests().fails.length ? 1 : 0;
