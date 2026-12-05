// ui.js — DOM HUD(상단 바·보스 게이지·하단 스킬 바·오토·왼쪽 미션 버튼·오른쪽 탭 메뉴), 장비·스킬·펫·소환·아바타 탭과 일일 미션 패널(우측), 모달(오프라인 보상), 키보드 단축키, 큰 수 표시, 등급 프레임 아이콘. (SPEC 1·9·13장)
// 단축키: 1~5 스킬(수동 발동, 스킬은 항상 자동 발동 — 오토 토글·A 키 없음), B 보스 도전(자동 진행 OFF일 때), G 자동 진행, S 스테이지 선택, E/K/P/U/V 장비/스킬/펫/소환/아바타 탭, M 미션, Esc 한 단계 뒤로(모달 확인 → 소환 화면 → 카테고리 선택 → 패널 닫기).
// 소환 연출 중엔 클릭·Esc·스페이스·Enter = 공개 중이면 건너뛰기, 공개가 끝났으면 카드 닫기(summonfx.js summonFxInput). 그 외 입력은 잠김(전투는 계속). 결과 목록 팝업은 없다(E2). 버튼 라벨에 <kbd>로 표시, 호버 툴팁은 title 속성.
// 소환 탭(E2): 먼저 카테고리 카드 4장(장비·스킬 카드·펫·아바타: 대표 그림·이름·한 줄 설명·보유 젬) → 카드를 누르면 그 소환 화면([뒤로]·확률 %·합계·소환 레벨 XP %·1/10/50회). 상태 = sumSel(null = 카테고리 선택).
// ✏️ 수정 포인트: KEYS(단축키 표), TABS(탭 이름·순서). 화면 문구·이름은 i18n.js. 가정: e.code(물리 키)로 판정해 한글 입력 상태에서도 동작. Ctrl·Alt·Meta 조합과 입력창 포커스 중엔 무시.
// 한계: 온라인 기능(길드·이벤트·랭킹·우편)은 13장에 따라 없앴다. 아바타 탭은 보유·미보유 목록·선택(avatars.js), HUD 레벨 옆에 선택 아바타 초상화. 시트는 HTML 문자열을 통째로 다시 그리되 내용이 같으면 건드리지 않는다.
// 가정: 아이콘이 없으면(시트 로드 실패) 등급 프레임 안에 글자(부위·이름 앞 2자)로 대신 표시.
// 장비 탭(CONTEXT D-10·13·14, 다음 작업 1): 갈색 아이템창 — 카테고리 탭·정렬·장착 5칸 고정 + 6열 칸 격자 + 고정 상세. 무기(활·단검)를 [장착]하면 무기 칸 교체 → 전투 방식·스킬 버튼·외형 즉시 변경.
// 스킬 탭(다음 작업 2): 무기별 5칸 슬롯(크게) + 아이콘 격자 + 고정 상세. 슬롯 → 스킬 = 장착/교체, 슬롯 → 슬롯 = 자리 바꾸기(드래그 없음). 소환 카드·화면에 천장까지 남은 횟수(summon.js pityOf).
// 무기 아이콘(칸·상세)은 강화 이펙트 단계(feel.js weaponFxStage) 미리보기 테두리 발광·반짝임(index.html .wfx), 강화 비용은 무기 배수 반영·부족분 표시.
import { SKILL_GRADES, SKILLS, SYNTH, GRADES, GRADE_COLOR, PARTS, SLOTS, WEAPON_PARTS, ENHANCE_WEAPON_MULT, WEAPON_ENHANCE_FX, MERGE_COUNT, ENHANCE_RATE, SETS, SET_TIERS, OPT_TIERS, OPT_MAX, RUNES, RUNE_CRAFT, RUNE_SWAP, PASSIVES, PETS, ELEMENTS, SUMMON, MISSIONS } from './data.js';
import { xpNeed, heroStats } from './hero.js';
import { morphHtml } from './morph.js';
import { chapterOf, challengeView, stageChallenge, stageCell, chapterClears, isBoss, isFarm, killBarView, selectStage } from './stage.js';
import { KILLS_PER_STAGE, PANEL, DEATH, VAULT } from './data.js';
import { vaultToday, enterBlock, enterVault, quitVault, vaultStage, rewardLines, vaultAdvice } from './vault.js';   // 보물 던전(12/05)
import { killReward } from './stage.js';
import { castSkill, skillMult, equipItem, enhanceItem } from './combat.js';
import { levelFx, upgradeFx } from './effects.js';
import { parseKey, itemStat, enhanceCost, enhanceBlock, maxItemLevel, canMerge, mergeTarget, merge, slotOf, enhanceRate, failCostOf, mergeRate, setOf, setCounts, setGearCell, rerollCost, rerollBlock, rerollOptions, pickReroll } from './items.js';
import { skillCardsNeed, skillMaxLevel, levelUpBlock, levelUpSkill, skillUpRate, slotsOf, equipSkill, unequipSkill, equipSkillBlock, weaponSkills, synthBlock, synthSkill, skillCd, canSlot, SLOT_N, runeSlotOpen, runeUnlockLv, runeOf, runeFree, runeFits, equipRune, equipRuneBlock, unequipRune, craftRune, swapRune } from './skills.js';
import { petCardsNeed, petMatNeed, petMaxLevel, levelUpBlock as petUpBlock, levelUpPet, equipBlock, equipPet } from './pets.js';
import { summon, summonTable, summonCost, summonBlock, MAX_SUMMON_LV, skillPickProbs, pityOf } from './summon.js';
import { startSummonFx, skipSummonFx, endSummonFx, summonFxInput, gradeSummary } from './summonfx.js';
import { exchangeInfo, exchangeStones } from './exchange.js';
import { saveGame } from './save.js';
import { logicalRect } from './render.js';
import { buffView, weaponFx, weaponFxStage } from './feel.js';
import { iconHtml, hasAsset, animMeta, sheetIconHtml } from './assets.js';
import { KO, itemTier, itemCell, itemNameKo, skillName, petName, chapterName, matName, avatarName, formatNum, pctText, skillDesc, monName } from './i18n.js';
import { AVATAR_IDS, avatarPool, shardsNeed, avatarStats, avatarEffectText, selectAvatar, statText as avStatText } from './avatars.js';
import { AVATAR } from './data.js';
import { checkMissionDay, missionProgress, canClaimMission, anyMissionReady, claimMission, claimAllMissions } from './missions.js';

export { formatNum, pctText } from './i18n.js';                 // 큰 수 약어·XP 퍼센트(i18n.js, 부유 텍스트와 공용)

const $ = (id) => document.getElementById(id);
export const TABS = ['장비', '스킬', '펫', '소환', '아바타'];                  // 오른쪽 탭 메뉴(위→아래). 온라인 탭(길드) 없음
export const TAB_KEYS = ['E', 'K', 'P', 'U', 'V'];                           // 탭 단축키 라벨
export const MISSION_TAB = TABS.length;                                       // 미션 패널: 탭 메뉴 밖(왼쪽 [미션] 버튼·M)이지만 같은 우측 패널을 쓴다
export const VAULT_TAB = TABS.length + 2;                                     // 보물 던전 패널: 왼쪽 [던전] 버튼(미션 아래)
export const STAGE_TAB = TABS.length + 1;                                     // 스테이지 선택 패널: 상단 바 [선택] 버튼·S, 같은 우측 패널
export const SUMMON_TAB = TABS.indexOf('소환'), EQUIP_TAB = TABS.indexOf('장비'), SKILL_TAB = TABS.indexOf('스킬');
// 소환 탭 화면 전이(순수). sum = null(카테고리 선택) | 소환 종류. 모르는 종류는 카테고리 선택으로.
export const summonPick = (type) => (SUMMON.types[type] ? type : null);
// Esc 한 단계 뒤로(순수): 소환 화면 → 카테고리 선택(탭 유지) → 패널 닫기(tab -1). 다른 탭은 바로 닫기.
export const escStep = (tab, sum) => (tab === SUMMON_TAB && sum ? { tab, sum: null } : { tab: -1, sum: null });
const SKILL_KEYS = ['1', '2', '3', '4', '5'];                               // 슬롯 수 = skills.js SLOT_N
const abbr = (name) => name.split(' ').map((w) => w[0]).join('').slice(0, 2);
let openTab = -1, toastTimer = 0, lastHtml = '', sumSel = null;          // sumSel: 소환 탭에서 고른 종류(null = 카테고리 선택 화면)
const sel = { pet: null };                                                // 펫 탭에서 고른 펫. 장비·스킬 탭 선택은 inv·skv(아래)
const SAVE_ACTS = new Set(['equip', 'enhance', 'merge', 'skillup', 'petequip', 'petup', 'summon', 'mclaim', 'mclaimall', 'avsel', 'skeq', 'skuneq', 'synth', 'unequip', 'skslot', 'skpick', 'invpick', 'reroll', 'rrpick', 'runeon', 'runeoff', 'runecraft', 'runeswap', 'xchg']);   // 이 동작 직후엔 바로 저장(SPEC 7장)
const els = { skills: [] };
const onOff = (b) => (b ? KO.ui.on : KO.ui.off);

// UI 사건 알림(튜토리얼 tutui.js가 구독): 시트 동작 이름('equip'·'enhance'·'summon' …), 'cast'(스킬 칸 누름), 'tab:<탭 이름|mission|stage>'(패널 열림). 구독 1개면 충분해 배열 하나.
const uiHooks = [];
export const onUiEvent = (fn) => { uiHooks.push(fn); };
const emitUi = (ev) => { for (const f of uiHooks) f(ev); };
// 지금 패널 상태(튜토리얼 하이라이트 대상 고르기용, 읽기 전용): tab = 열린 탭 번호(-1 닫힘), sum = 소환 종류(null = 카테고리), invKey = 장비 탭 선택 키
export const uiView = () => ({ tab: openTab, sum: sumSel, invKey: inv.key });

export function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.style.opacity = 1;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.style.opacity = 0; }, 1500);
}

const kbd = (k) => (k ? `<kbd>${k}</kbd>` : '');
// 탭 열기/닫기: 같은 탭을 다시 고르면 닫힘, -1이면 닫기
function setTab(state, world, i) {
  if (i >= 0 && world.vault) { toast(`${VAULT.name} 중에는 메뉴를 열 수 없어요 ([포기]로 나가기)`); return; }   // 던전 중: 패널 없음(전투 구역이 방 전체)
  openTab = i < 0 || openTab === i ? -1 : i; sumSel = null;               // 탭을 새로 열면 소환은 카테고리 선택부터
  skv.tab = null; skv.slot = -1;                                          // 스킬 탭은 지금 무기 탭부터, 슬롯 선택 없음
  $('sheet').hidden = openTab < 0; lastHtml = ''; inv.key = null;           // 다시 열면 상세 닫힘(12/05 QA: 지난 상세가 열린 채라 새 장비가 안 보임)
  world.panelOpen = openTab >= 0; $('app').classList.toggle('panel', openTab >= 0);   // 12/05 QA: 패널이 열리면 전투를 왼쪽으로(combat.js stepZone) + 토스트를 패널 밖으로
  if (openTab >= 0) { $('sheettitle').textContent = openTab === MISSION_TAB ? '오늘의 미션' : openTab === STAGE_TAB ? KO.ui.stageSelect : openTab === VAULT_TAB ? VAULT.name : TABS[openTab]; scroller().scrollTop = 0; }
  renderSheet(state, world);
  [...$('tabs').children].forEach((b, j) => b.classList.toggle('on', j === openTab));
  $('missionbtn').classList.toggle('on', openTab === MISSION_TAB); $('vaultbtn').classList.toggle('on', openTab === VAULT_TAB); $('stagesel').classList.toggle('on', openTab === STAGE_TAB);
  if (openTab >= 0) emitUi('tab:' + (openTab === MISSION_TAB ? 'mission' : openTab === STAGE_TAB ? 'stage' : TABS[openTab]));
}

export function initUI(state, world) {
  $('side').innerHTML = `<button class="round" id="missionbtn" title="일일 미션 (M)">미션${kbd('M')}<i class="badge" hidden>!</i></button>`;
  $('missionbtn').onclick = () => setTab(state, world, MISSION_TAB);
  $('side').insertAdjacentHTML('beforeend', `<button class="round" id="vaultbtn" title="${VAULT.name}: 보스만 연속 ${VAULT.floors}층 (하루 입장권 ${VAULT.daily}장)">${iconHtml('ui_vault_enter', 24) || ''}<span>던전</span><i class="badge tk"></i></button>`);
  $('vaultbtn').onclick = () => setTab(state, world, VAULT_TAB);
  $('vquit').onclick = () => { if (quitVault(state, world)) saveGame(state); refreshUI(state, world); };
  seenState = state;                                                     // 장비 '신규' 표시 = state.seenItems(저장됨)
  if (!$('avport')) $('lv').insertAdjacentHTML('beforebegin', '<span id="avport"></span>');   // HUD 아바타 초상화 자리
  $('tabs').innerHTML = TABS.map((n, i) => `<button data-tab="${i}" title="${n} (${TAB_KEYS[i]})">${n}${kbd(TAB_KEYS[i])}</button>`).join('');
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) setTab(state, world, +b.dataset.tab); };
  Object.assign($('sheet').style, { left: PANEL.x0 + 'px', top: PANEL.y0 + 'px', width: PANEL.x1 - PANEL.x0 + 'px', height: PANEL.y1 - PANEL.y0 + 'px' });
  $('sheetclose').onclick = () => setTab(state, world, -1);
  $('sheet').onclick = (e) => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const { act, part, key, id, el, type, n } = b.dataset;
    if (act === 'vaultgo') { const why = enterBlock(state, world); if (why) { toast(why); return; } setTab(state, world, -1); enterVault(state, world); saveGame(state); refreshUI(state, world); return; }   // 입장권 1장 소모 + 던전 시작(vault.js)
    if (act === 'stagego') { goStage(state, world, +n); return; }                 // 스테이지 선택 → 이동 후 패널 닫기(저장 포함)
    if (act === 'rtab') { e.preventDefault(); rtOpen = !rtOpen; }
    else if (act === 'dmore') { e.preventDefault(); detOpen = !detOpen; }
    else if (act === 'invcat') { inv.cat = INV_CATS[b.dataset.cat] !== undefined ? b.dataset.cat : 'all'; detOpen = false; }
    else if (act === 'invwp') { inv.wp = WEAPON_PARTS.includes(part) ? part : ''; detOpen = false; }
    else if (act === 'invsort') inv.sort = INV_SORTS[(INV_SORTS.indexOf(inv.sort) + 1) % INV_SORTS.length];
    else if (act === 'invpick') { if (inv.key !== key) detOpen = false; inv.key = inv.key === key ? null : key; markSeen(state, key); }   // 같은 칸 다시 = 상세 닫기
    else if (act === 'eqslot') { const p = eqSlotPick(state, part); inv.cat = p.cat; if (p.key) { inv.key = p.key; markSeen(state, p.key); inv.scroll = true; } }   // 장착 칸 → 그 칸 탭 + 아이템 선택·스크롤
    else if (act === 'unequip') { if (unequipSlot(state, part)) toast(`${KO.parts[part]} ${KO.inv.unequip}`); }
    else if (act === 'equip') { if (equipItem(state, world, key)) toast(`무기 교체: ${KO.parts[state.weapon]} — 전투 방식·스킬 변경`); }
    else if (act === 'xchg') { const r = exchangeStones(state, n === 'max' ? 'max' : +n); toast(r ? `강화석 +${formatNum(r.stones)} (골드 -${formatNum(r.gold)})` : '교환할 수 없음 (골드 부족 또는 오늘 한도)'); }   // 골드→강화석(exchange.js)
    else if (act === 'reroll') { if (rerollOptions(state, key)) toast('옵션 재설정: 새 옵션을 확인하고 적용/유지를 고르세요'); }   // 비용 지불 → 후보(it.pend, 저장됨)
    else if (act === 'rrpick') { if (pickReroll(state, key, type === 'take')) toast(type === 'take' ? '새 옵션 적용' : '현재 옵션 유지'); }
    else if (act === 'enhance') { const r = enhanceItem(state, world, key); if (r) toast(r === 'up' ? `강화 성공! Lv.${state.items[key].level}` : KO.ui.enhFail); }   // 장착 무기면 필드 무기에 번쩍임
    else if (act === 'merge') {                                           // 합성 후에도 같은 키 선택 유지(연속 합성), 결과는 알림만. 소진되면 가까운 칸
      const before = invKeys(state, inv.cat, inv.sort, isNewItem), to = merge(state, key);
      if (to) { inv.key = pickAfterMerge(before, invKeys(state, inv.cat, inv.sort, isNewItem), key); inv.scroll = inv.key !== key; toast('합성 → ' + itemName(to)); }
      else if (to === '') toast(KO.ui.mergeFail(Math.ceil(MERGE_COUNT * ENHANCE_RATE.failCost)));
    }
    else if (act === 'skillup') { const r = levelUpSkill(state, id); if (r === 'up') levelFx(world, 'skill'); else if (r) upgradeFx(world, r, world.hero.x, world.hero.y - 14); if (r) toast(r === 'up' ? `${skillName(id)} Lv.${state.skills[id].level}` : KO.ui.skFail); }
    else if (act === 'sktab') { skv.tab = SK_TABS.includes(type) ? type : null; skv.slot = -1; skv.id = null; }
    else if (act === 'skgrade') { const G = ['', ...SKILL_GRADES]; skv.grade = G[(G.indexOf(skv.grade) + 1) % G.length]; }
    else if (act === 'skown') skv.own = !skv.own;
    else if (act === 'skslot') {                                          // 슬롯 선택 / 두 번째 슬롯 = 자리 바꾸기 / 같은 슬롯 = 취소
      const i = +n, wp = skWeapon(state);
      if (skv.slot === i) skv.slot = -1;
      else if (skv.slot >= 0) { if (swapSkillSlots(state, wp, skv.slot, i)) toast(KO.sk.swapped(skv.slot + 1, i + 1)); skv.slot = -1; }
      else { skv.slot = i; skv.id = slotsOf(state, wp)[i] || skv.id; }
    }
    else if (act === 'skpick') {                                          // 슬롯이 골라져 있으면 그 칸에 장착(교체), 아니면 상세 보기(같은 칸 다시 = 닫기)
      if (skv.slot >= 0 && placeSkill(state, skWeapon(state), skv.slot, id)) { toast(KO.sk.placed(skillName(id), skv.slot + 1)); skv.slot = -1; skv.id = id; }
      else skv.id = skv.id === id && skv.slot < 0 ? null : id;
    }
    else if (act === 'skeq') { const wp = skWeapon(state); if (skv.slot >= 0 ? placeSkill(state, wp, skv.slot, id) : equipSkill(state, wp, id)) skv.slot = -1; }   // 고른 슬롯(없으면 첫 빈 슬롯)에
    else if (act === 'skuneq') unequipSkill(state, skWeapon(state), id);
    else if (act === 'runeon') { if (equipRune(state, id, type)) toast(`${skillName(id)}: ${RUNES[type].name} 룬 장착`); }
    else if (act === 'runeoff') { if (unequipRune(state, id)) toast('룬 해제'); }
    else if (act === 'runecraft') { const r = craftRune(state); if (r) toast(`룬 합성: ${RUNES[r].name} 룬 획득`); }
    else if (act === 'runeswap') { if (swapRune(state, type, el)) toast(`룬 교환: ${RUNES[el].name} 룬 획득`); }
    else if (act === 'synth') { if (synthSkill(state, id)) toast(KO.sk.synthDone(skillName(id))); }
    else if (act === 'petpick') sel.pet = id;
    else if (act === 'petequip') { if (!equipPet(state, id)) toast(equipBlock(state, id)); }
    else if (act === 'petup') levelUpPet(state, id);
    else if (act === 'sumcat') sumSel = summonPick(type);                 // 카테고리 카드 → 그 소환 화면
    else if (act === 'sumback') sumSel = null;                            // [뒤로] → 카테고리 선택
    else if (act === 'summon') {                                          // 결과를 먼저 정하고(확률·재화 그대로) 카드 연출. 연출·카드 표시 중엔 입력 잠금(#sfxcatch가 받음), 닫으면 풀림. 목록 팝업 없음
      if (world.summonFx) return;
      const res = summon(state, type, +n);
      if (res?.some((x) => x.levelUp)) world.wfx.pendingLv = 'avatar';   // 아바타 레벨업: 소환 연출이 닫힌 뒤 필드에서 레벨업 연출(effects.js stepWeaponFx)
      if (res) {
        emitUi('summon');
        $('sfxcatch').hidden = false; $('app').classList.add('sfx'); startSummonFx(world, res, () => { $('sfxcatch').hidden = true; $('app').classList.remove('sfx'); });   // 연출 중 패널·스킬 바 숨김(뒤로 비침·안내 문구 겹침 방지)
        if (!world.summonFx) toast(`${SUMMON.types[type].name} ${res.length}회: ${gradeSummary(res.map((r) => r.grade))}`);   // 연출 끔(SUMMON_FX.enabled=false)이면 토스트 요약만
      }
    }
    else if (act === 'avsel') { if (selectAvatar(state, id)) toast(`아바타 선택: ${avatarName(id)}`); }   // 즉시 필드 영웅 외형이 바뀐다(render.js가 매 프레임 selected를 읽음)
    else if (act === 'mclaim') { const r = claimMission(state, id); if (r) toast('미션 보상: ' + rewardText(r)); }
    else if (act === 'mclaimall') { const r = claimAllMissions(state); if (r.count) toast(`미션 ${r.count}개 보상: ${rewardText(r)}`); }
    if (SAVE_ACTS.has(act)) saveGame(state);
    renderSheet(state, world); refreshUI(state, world);
    if (inv.scroll) { inv.scroll = false; scrollToPick(); }
    if (act !== 'summon') emitUi(act);                                      // 소환은 결과가 있을 때만 위에서 알림
  };
  // 스킬 버튼 5개: 하단 가운데 가로 일렬(위치는 index.html #skills), 왼쪽 위에 단축키 1~5. 스킬은 항상 자동 발동, 누르면 즉시 수동 발동
  // 쿨타임 표시(E1): 아이콘 위 어두운 시계 방향 스윕(.cdw, 알파 ≤ 0.35) + 오른쪽 아래 작은 남은 초(<i>), 준비 완료 = 테두리 발광(.ready) + 짧은 펄스, 시전 순간 번쩍임(.castfx). 스킬 이름은 호버 툴팁(title).
  $('skills').innerHTML = SKILL_KEYS.map((k, i) => `<button class="skill" data-slot="${i}">${kbd(k)}<b></b><span class="cdw"></span><i></i></button>`).join('');
  els.skills = [...$('skills').children];
  const cast = (slot) => {
    const id = slotsOf(state, state.weapon)[slot];                        // 장착 무기 종류의 슬롯 배치(10A)
    if (!id) toast(KO.sk.emptyCast); else castSkill(state, world, id);
    refreshUI(state, world); emitUi('cast');                               // 쿨 중이어도 '눌렀다'는 사건(튜토리얼 2단계가 막히지 않게)
  };
  $('skills').onclick = (e) => { const b = e.target.closest('.skill'); if (b) cast(+b.dataset.slot); };
  // 재화·버튼 아이콘(한 번만 넣음). 없으면 CSS 임시 네모/글자로 폴백
  [['gold', 'icon_gold', KO.ui.gold], ['gem', 'icon_gem', KO.ui.gem], ['stone', 'icon_stone', KO.ui.stone]].forEach(([k, id, name]) => { $(k).previousElementSibling.innerHTML = iconHtml(id, 16); $(k).parentElement.title = name; });
  // 가정: 스킬 id 'x' ↔ 아이콘 'skill_x' (액티브 22개 모두 1:1). 패시브는 아이콘 없음 → 글자 카드
  els.skills.forEach((el) => el.querySelector('kbd').insertAdjacentHTML('afterend', iconHtml('skill_briar_volley', 40)));   // refreshUI가 슬롯 배치대로 src 교체(빈 슬롯은 숨김)
  const act = {
    stagesel: () => setTab(state, world, STAGE_TAB),
    autoboss: () => { if (world.vault) return; state.autoBoss = !state.autoBoss; saveGame(state); refreshUI(state, world); },
    challenge: () => { if (world.vault) return; if (stageChallenge(state, world)) refreshUI(state, world); },   // [보스 도전] 버튼(자동 진행 OFF 전용, stage.js challengeView)
  };
  for (const k in act) $(k).onclick = act[k];
  const skipFx = () => { const f = world.summonFx; if (!f) return; if (summonFxInput(f) === 'skip') skipSummonFx(f); else endSummonFx(world); };   // 공개 중 = 건너뛰기(전부 공개), 공개 끝 = 카드 닫기
  $('sfxcatch').onclick = skipFx;
  // 키보드 단축키(e.code). 모달이 열려 있으면 Esc(=확인)만 받는다.
  const KEYS = { KeyB: act.challenge, KeyG: act.autoboss, KeyS: act.stagesel, KeyM: () => setTab(state, world, MISSION_TAB),
    Escape: () => { if (openTab < 0) return; const n = escStep(openTab, sumSel); if (n.tab < 0) setTab(state, world, -1); else { sumSel = n.sum; renderSheet(state, world); } } };
  TAB_KEYS.forEach((k, i) => { KEYS['Key' + k] = () => setTab(state, world, i); });
  SKILL_KEYS.forEach((k, i) => { KEYS['Digit' + k] = KEYS['Numpad' + k] = () => cast(i); });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (world.summonFx) { e.preventDefault(); if (!e.repeat && (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter')) skipFx(); return; }   // 연출 중: 건너뛰기만
    if (!$('modal').hidden) { if (e.code === 'Escape' || e.code === 'Enter') { e.preventDefault(); $('mok')?.click(); } return; }
    const f = KEYS[e.code]; if (!f) return;
    e.preventDefault(); if (!e.repeat || e.code.startsWith('Digit') || e.code.startsWith('Numpad')) f();   // 길게 누름 반복은 스킬만
  });
  $('deathban').onclick = (e) => {
    const b = e.target.closest('[data-d]'); if (!b || !world.death) return;
    const k = b.dataset.d; world.death.closed = true;
    if (k === 'eq' && openTab !== EQUIP_TAB) setTab(state, world, EQUIP_TAB); else if (k === 'sk' && openTab !== SKILL_TAB) setTab(state, world, SKILL_TAB); else if (k === 'back') goStage(state, world, state.stage.best - 1);
    refreshUI(state, world);
  };
  const tick = () => { updateSkillButtons(state, world); updateHp(world); requestAnimationFrame(tick); };   // 스윕은 매 프레임(refreshUI는 초당 4회라 끊겨 보임)
  requestAnimationFrame(tick);
}

// 선택 칸(.igrid .icell.on)을 본문 가운데로. #app이 transform: scale이라 화면 좌표 차를 배율로 나눈다(scrollIntoView는 overflow:hidden인 #app까지 밀 수 있어 쓰지 않음).
// 패널 본문의 스크롤 칸: 장비·스킬 탭 = .invscroll(상세는 그 밖 바닥 고정), 그 외 = #sheetbody
const scroller = () => $('sheetbody').querySelector('.invscroll') || $('sheetbody');
function scrollToPick() {
  const body = scroller(), c = body.querySelector('.igrid .icell.on'); if (!c) return;
  const b = logicalRect(body), r = logicalRect(c);                          // 논리 px(세로 화면 회전 보정)
  body.scrollTop += r.y - b.y - (b.h - r.h) / 2;
}

// 스테이지 이동 + 패널 닫기 + 저장 + 안내. 지난 스테이지면 반복 사냥, 최고 스테이지면 처치 0/20부터 도전.
// 가정: 최고 스테이지 칸 = 최고 스테이지로 복귀(처치 0/20부터). 이미 그 스테이지에서 진행 중이면(이동 없음) 패널만 닫는다.
function goStage(state, world, n) {
  if (!selectStage(state, world, n)) { if (n === state.stage.current && openTab === STAGE_TAB) setTab(state, world, -1); return false; }
  afterMove(state, world); return true;
}
function afterMove(state, world) {
  if (openTab === STAGE_TAB) setTab(state, world, -1);
  const n = state.stage.current;
  saveGame(state); toast(`${KO.ui.stage(n)} — ${isFarm(state) ? KO.ui.repeat + ' (보스 없음)' : KO.ui.kills(0, KILLS_PER_STAGE)}`);
  refreshUI(state, world);
}

// ---- 사망 배너(12/05 QA 1: 알림 없이 쓰러지고 처치 수가 0이 되어 왜 막히는지 모름) ----
// world.death(stage.js onHeroDeath) → 원인·처치 초기화 규칙·연속 사망/자동 후퇴 안내 + 바로가기([장비 강화]·[스킬]·[이전 스테이지로]). DEATH.bannerSec 동안, ✕로 닫기.
const HIT_KO = { slam: '내려찍기', rune: '룬 장판', bullet: '탄환', charge: '돌진', ice: '얼음 장판' };
export const deathCause = (by) => (!by ? '알 수 없는 공격' : by.kind === 'mon' ? `${monName(by.id)}의 공격` : `${by.name || KO.ui.boss}의 ${HIT_KO[by.kind] || '공격'}`);
const secText = (s) => `${Math.floor(s / 60) ? Math.floor(s / 60) + '분' : ''}${s % 60 ? ` ${s % 60}초` : ''}`.trim();
// 배너 내용(순수): d = world.death → { title, lines(HTML 줄), back(이전 스테이지 버튼 대상 | 0) }
export function deathView(d, state) {
  const st = state.stage, K = KILLS_PER_STAGE, lines = [`원인: <b>${esc(deathCause(d.by))}</b>`];
  lines.push(d.boss ? `보스전 실패 — 처치 수는 0/${K}부터 다시 셉니다. 자동 진행이 켜져 있으면 부활 뒤 보스에 바로 재도전해요.` : d.kills > 0 ? `쓰러지면 처치 수가 초기화됩니다 (${d.kills}/${K} → 0/${K}).` : '');   // 12/05 QA2: 처치 0이면 '0/20 → 0/20' 줄을 숨김
  if (d.retreat) lines.push(`<b>연속 ${d.streak}회 사망 → ${KO.ui.stage(d.retreat)} 반복 사냥으로 자동 후퇴.</b> ${secText(DEATH.farmSec)} 뒤 다시 도전합니다.`);
  else if (d.streak >= 2) lines.push(`같은 스테이지 연속 사망 <b>${d.streak}/${DEATH.streak}</b>${state.autoRetreat !== false && state.autoBoss ? ` — ${DEATH.streak}회면 이전 스테이지로 자동 후퇴` : ''}`);
  if (!d.retreat) lines.push('장비 강화·스킬 레벨업으로 강해지거나, 이전 스테이지에서 재료를 모으세요.');   // 후퇴 안내가 있으면 생략(배너 높이 줄이기)
  const back = !d.retreat && st.current === st.best && st.best > 1 ? st.best - 1 : 0;
  return { title: `쓰러졌습니다 — ${KO.ui.stage(d.stage)}${d.boss ? ' 보스전' : ''}`, lines: lines.filter(Boolean), back };
}
function updateDeathBanner(state, world) {
  const d = world.death, el = $('deathban'), on = !!d && !d.closed && world.t - d.t < DEATH.bannerSec;
  el.hidden = !on; if (!on) return;
  const v = deathView(d, state), sig = v.title + v.lines.join() + v.back;
  if (el.dataset.sig === sig) return; el.dataset.sig = sig;
  el.innerHTML = `<h4>${esc(v.title)}</h4>${v.lines.map((l) => `<p>${l}</p>`).join('')}<div class="db"><button data-d="eq" class="go" title="장비 탭 (E)">장비 강화 ${kbd('E')}</button><button data-d="sk" title="스킬 탭 (K)">스킬 ${kbd('K')}</button>`
    + `${v.back ? `<button data-d="back" title="${KO.ui.stage(v.back)} 반복 사냥(보스 없음)">이전 스테이지로</button>` : ''}<button data-d="x" class="x" title="닫기">✕</button></div>`;
}
// HUD HP 바(12/05 QA 2): 매 프레임, 값이 바뀔 때만. 35% 미만 = 빨강 강조
function updateHp(world) {
  const h = world.hero; if (!h || !h.maxHp) return;
  const hp = Math.max(0, Math.ceil(h.hp)), sig = hp + '/' + h.maxHp; if (els.hpSig === sig) return; els.hpSig = sig;
  const r = hp / h.maxHp; $('hpfill').style.width = r * 100 + '%'; $('hptxt').textContent = `${formatNum(hp)} · ${Math.round(r * 100)}%`;
  $('hp').classList.toggle('low', r < 0.35); $('hp').title = `체력 ${formatNum(hp)}/${formatNum(h.maxHp)}`;
}

// ---- 스킬 버튼 쿨타임 표시 규칙(순수, tests.js) ----
// cdView: 남은 쿨 cd·전체 max → { on 쿨 중, deg 지난 시간 각도(0~360, 12시부터 시계 방향으로 밝아짐), text 모서리 작은 숫자(1초 이상 올림 정수, 1초 미만 소수 1자리) }
export function cdView(cd, max) {
  if (!(cd > 0) || !(max > 0)) return { on: false, deg: 360, text: '' };
  const left = Math.min(cd, max);
  return { on: true, deg: Math.round((1 - left / max) * 360), text: left >= 1 ? String(Math.ceil(left)) : (Math.ceil(left * 10) / 10).toFixed(1) };
}
// 직전 쿨 prev → 지금 cd 변화: 'cast'(쿨이 새로 시작/늘어남 = 방금 시전) | 'ready'(쿨이 끝남) | ''
export const cdEdge = (prev, cd) => (cd > (prev || 0) + 1e-6 ? 'cast' : (prev || 0) > 0 && !(cd > 0) ? 'ready' : '');
export const CD_MAX_ALPHA = 0.35;                                          // ✏️ 수정 포인트: 스윕 어두운 막 최대 알파(index.html .cdw와 같은 값)
const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };   // CSS 애니메이션 다시 재생
function updateSkillButtons(state, world) {
  slotsOf(state, state.weapon).forEach((id, i) => {
    const el = els.skills[i]; if (!el) return;
    const own = !!id && !!state.skills[id], cd = (id && world.cooldowns[id]) || 0, v = cdView(cd, id ? skillCd(state, id) : 0), prev = el._cd && el._cd.id === id ? el._cd.cd : cd;
    const edge = cdEdge(prev, cd); el._cd = { id, cd };
    el.style.setProperty('--a', v.deg + 'deg'); el.querySelector('i').textContent = v.text;
    el.classList.toggle('cd', v.on); el.classList.toggle('ready', own && !v.on);
    if (own && edge === 'cast') replay(el, 'castfx'); else if (own && edge === 'ready') replay(el, 'pulse');
  });
}

// ---- 등급 프레임 아이콘(코드로 그림): 테두리 색 = GRADE_COLOR[g], 안쪽 광택(CSS 그라데이션), SS 이상 발광, SSS 깜빡임. 아이콘이 없으면 글자 ----
export const gradeIndex = (letter) => Math.max(0, GRADES.indexOf(String(letter).toUpperCase()));   // 스킬·펫 소문자 등급도 장비 등급표로
export const gradeFrame = (g, inner, px, fb = '') => `<span class="gf${g >= 5 ? ' glow' : ''}${g >= 6 ? ' blink' : ''}" style="--c:${GRADE_COLOR[g] || GRADE_COLOR[0]};width:${px}px;height:${px}px">${inner || `<b>${esc(fb)}</b>`}</span>`;
// 장비 아이콘: 6단계 items6_<부위>(등급 칸 [0,1,2,3,4,5,5]) → 없으면 옛 items_<부위>(4단계 칸) → 없으면 글자. 장비 탭 칸·목록·상세·합성 결과가 모두 이 함수를 쓴다.
// 12/05: 세트 전용 아이콘(setgear_<부위>, 칸 = 세트 = 등급)을 먼저 쓴다. 단검·시트 없음 → items6 → items_ 순 폴백(gearPic).
const gearPic = (part, g, px) => { const sg = setGearCell(part, g); return (sg && sheetIconHtml(sg[0], sg[1], px)) || sheetIconHtml('items6_' + part, itemCell(g), px) || sheetIconHtml('items_' + part, itemTier(g), px); };
export const itemIcon = (key, px = 32) => { const { part, g } = parseKey(key); return gradeFrame(g, gearPic(part, g, px), px, KO.parts[part]); };
// 패시브 임시 아이콘(디자인팀 skill_<패시브 id>가 없을 때): 능력치 종류별 8x8 도트 도형을 SVG로 그린다(X = 색, o = 어두운 외곽). 아이콘이 생기면(applyPixelMap _new_ids) 자동으로 그 그림.
// ✏️ 수정 포인트: 도형·색. 가정: crit 과녁, hpPct 하트, critDmg 폭발, dodge 깃털, bossDmg 눈, monDmg 칼, cdr 모래시계.
export const PASSIVE_SHAPES = {
  crit:    ['..oooo..', '.oXXXXo.', 'oXo..oXo', 'oX.XX.Xo', 'oX.XX.Xo', 'oXo..oXo', '.oXXXXo.', '..oooo..'],
  hpPct:   ['.oo..oo.', 'oXXooXXo', 'oXXXXXXo', 'oXXXXXXo', '.oXXXXo.', '..oXXo..', '...oo...', '........'],
  critDmg: ['...oo...', 'o.oXXo.o', '.oXXXXo.', 'oXXXXXXo', 'oXXXXXXo', '.oXXXXo.', 'o.oXXo.o', '...oo...'],
  dodge:   ['.....oo.', '....oXXo', '...oXXo.', '..oXXo..', '.oXXo...', '.oXo....', 'oXo.....', 'oo......'],
  bossDmg: ['........', '..oooo..', '.oXXXXo.', 'oXXooXXo', 'oXXooXXo', '.oXXXXo.', '..oooo..', '........'],
  monDmg:  ['......oo', '.....oXo', '....oXo.', 'o..oXo..', 'oooXo...', '.oXo....', 'oXooo...', 'oo......'],
  cdr:     ['oooooooo', '.oXXXXo.', '..oXXo..', '...oo...', '...oo...', '..oXXo..', '.oXXXXo.', 'oooooooo'],
  atkPct:  ['...oo...', '..oXXo..', '.oXXXXo.', 'oXXXXXXo', '..oXXo..', '..oXXo..', '..oXXo..', '..oooo..'],   // 대검 패시브 거인의 손아귀(12/05): 위로 솟는 화살표 = 공격력
  guard:   ['oooooooo', 'oXXooXXo', 'oXXXXXXo', 'oXXXXXXo', '.oXXXXo.', '.oXXXXo.', '..oXXo..', '...oo...'],   // 껍질 피부: 방패 = 받는 피해 감소
};
export const PASSIVE_COLOR = { crit: '#FFCD4B', hpPct: '#E43B44', critDmg: '#FF8A3D', dodge: '#7FE3FF', bossDmg: '#C08AFF', monDmg: '#9BE22D', cdr: '#4FA7D8', atkPct: '#FF7A3D', guard: '#B8C8E0' };
export function passiveSvg(id, px = 32) {
  const sk = SKILLS[id], rows = PASSIVE_SHAPES[sk?.stat]; if (!rows) return '';
  const c = PASSIVE_COLOR[sk.stat] || '#F2F5FA'; let r = '';
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${ch === 'X' ? c : '#1A1C2C'}"/>`; }));
  return `<svg class="psv" width="${px}" height="${px}" viewBox="-1 -1 10 10" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
}
// 스킬 그림(아이콘 → 패시브 도형 → '' = 호출자가 글자)
const skillArt = (id, px) => (hasAsset('skill_' + id) ? iconHtml('skill_' + id, px) : SKILLS[id]?.kind === 'passive' ? passiveSvg(id, px) : '');
export const skillIcon = (id, px = 32) => gradeFrame(gradeIndex(SKILLS[id].grade), skillArt(id, px), px, abbr(skillName(id)));
export const petIcon = (id, px = 32) => gradeFrame(gradeIndex(PETS[id].grade), sheetIconHtml('pet_' + id, 0, px), px, petName(id).slice(0, 2));

// ---- 탭 시트 ----
const itemName = (key) => { const { part, g, star } = parseKey(key); return `[${GRADES[g]}] ${itemNameKo(part, g)} ★${star}`; };
const short = (key) => `${GRADES[parseKey(key).g]}★${parseKey(key).star}`;
// 무기 강화 이펙트 미리보기: 무기 아이템이고 단계 ≥1이면 아이콘을 .wfx(테두리 발광·반짝임, 단계별 CSS)로 감싼다. flash = 강화 성공 직후 번쩍임
const wfxIcon = (state, k, html, flash = false) => {
  const { part, g } = parseKey(k), it = state.items[k], st = it && WEAPON_PARTS.includes(part) ? weaponFxStage(it.level) : 0;
  return st || flash ? `<span class="wfx s${st}${flash ? ' wflash' : ''}" style="--w:${st ? weaponFx(it.level, g, { level: 'high' }).color : '#FFFFFF'}">${html}</span>` : html;
};
const FX_NAMES = ['없음', '반짝임', '외곽 발광', '발광 + 불꽃·잎', '오라 + 공격 잔상'];
function fxText(L) {
  const st = weaponFxStage(L), steps = WEAPON_ENHANCE_FX.steps.map((s) => s.lv), top = steps[steps.length - 1], end = top + 5 * WEAPON_ENHANCE_FX.maxExtra;
  const next = steps.find((v) => v > L) ?? (L < end ? top + 5 * (Math.floor((L - top) / 5) + 1) : null);
  return `강화 이펙트: ${FX_NAMES[Math.min(st, 4)]}${L >= top + 5 ? ` (+${Math.min(WEAPON_ENHANCE_FX.maxExtra, Math.floor((L - top) / 5))}단 강화)` : ''}${next ? ` · 다음 +${next}` : ''}`;
}
// ---- 강화 확률 표시(12/05, data.js ENHANCE_RATE) ----
// 확률표(순수): [[이 레벨 미만, 확률], ...] → [{ from, to(포함, 마지막은 null), pct }]. 화면 '확률표' 접이식·테스트가 쓴다.
export const rateRows = (table) => table.map(([hi, p], i) => ({ from: i ? table[i - 1][0] : 1, to: Number.isFinite(hi) ? hi - 1 : null, pct: Math.round(p * 100) }));
let rtOpen = false;                                                       // 확률표 펼침(다시 그려도 유지: 재화가 바뀌면 상세가 새로 그려진다)
const rateTableHtml = (table, L) => `<details class="rtab"${rtOpen ? ' open' : ''}><summary data-act="rtab">${KO.ui.rateTable}</summary><div class="probs">${rateRows(table).map((r) => `<span class="${L >= r.from && (r.to === null || L <= r.to) ? 'on' : ''}">Lv${r.from}${r.to === null ? '+' : r.from === r.to ? '' : '~' + r.to} ${r.pct}%</span>`).join('')}</div></details>`;
const rateLine = (p, fail) => `성공 <b class="${p < 1 ? 'warnc' : ''}">${Math.round(p * 100)}%</b>${p < 1 ? ` · 실패: 레벨 유지, ${fail} 소모` : ''}`;
// ---- 장비 세트 표시(12/05, data.js SETS) ----
// 보너스 글자(순수): { atkPct: 0.03 } → '공격 +3%', critDmg는 %p, cdr은 '-'
export const setBonusText = (b) => Object.keys(b).map((k) => `${KO.setStat[k] ?? k} ${k === 'cdr' ? '-' : '+'}${+(k === 'critDmg' ? b[k] : b[k] * 100).toFixed(1)}${k === 'critDmg' ? '%p' : '%'}`).join(' · ');
// 세트 n부위 착용 시 단계 목록(순수): [{ t, on, text }]
export const setTiers = (i, n) => SET_TIERS.map((t) => ({ t, on: n >= t, text: setBonusText(SETS[i].bonus[t]) }));
const setIcon = (i, px) => sheetIconHtml('setgear_armor', i, px) || sheetIconHtml('items6_armor', itemCell(i), px) || '';   // 세트 줄·상세: 세트 갑옷 아이콘(없으면 그 등급 items6 갑옷)
const setTierHtml = (i, n) => setTiers(i, n).map((x) => `<span class="${x.on ? 'on' : ''}">${x.t}: ${x.text}</span>`).join('');
// 장착 칸 아래 세트 줄: 장착 중인 세트마다 [아이콘 이름 n/5 ●●●], 부위 많은 순. 마우스를 올리면 단계 보너스
function setRowHtml(state) {
  const n = setCounts(state), ids = Object.keys(n).map(Number).sort((a, b) => n[b] - n[a] || b - a);
  return `<div class="setrow">${ids.map((i) => `<span class="setc${n[i] >= SET_TIERS[0] ? ' live' : ''}${n[i] >= 5 ? ' full' : ''}" style="--c:${GRADE_COLOR[i]}" title="${esc(SETS[i].name)} 세트 ${n[i]}/5&#10;${setTiers(i, n[i]).map((x) => `${x.on ? '✔' : '·'} ${x.t}부위: ${x.text}`).join('&#10;')}">${setIcon(i, 14)}<b>${esc(SETS[i].name)}</b> ${n[i]}/5 ${SET_TIERS.map((t) => `<i class="${n[i] >= t ? 'on' : ''}">${t}</i>`).join('')}</span>`).join('')}</div>`;
}
const statText = (part, v) => `${PARTS[part].stat === 'atk' ? KO.ui.atk : KO.ui.hp} +${formatNum(v)}`;
// 옵션 한 줄(순수): '공격 +3.2%' / 스킬 쿨 '-0.6%' / 치명 피해 '%p'. 굴림 단계(하/중/상/최상)는 optHtml이 색으로
export const optText = (o) => `${KO.optStat[o.type] ?? o.type} ${o.type === 'cdr' ? '-' : '+'}${o.val.toFixed(1)}${o.type === 'critDmg' ? '%p' : '%'}`;
const OPT_TIER_COLOR = ['#C9B497', '#7FE3FF', '#FFCD4B', '#FF7A3D'];   // 하 · 중 · 상 · 최상
const optHtml = (o) => `<span class="opt" style="--t:${OPT_TIER_COLOR[o.tier ?? 0]}"><i>${OPT_TIERS[o.tier ?? 0].name}</i>${esc(optText(o))}</span>`;
const optListHtml = (opts) => (opts.length ? opts.map(optHtml).join('') : '<span class="opt none">없음</span>');
const rewardText = (r) => [r.gems && `${KO.ui.gem} ${formatNum(r.gems)}`, r.stones && `${KO.ui.stone} ${formatNum(r.stones)}`, r.gold && `${KO.ui.gold} ${formatNum(r.gold)}`].filter(Boolean).join(' · ');
// 저장 데이터가 HTML 속성·본문에 들어갈 때 쓰는 이스케이프(방어용: deserialize가 이미 키 형식을 거른다)
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const btn = (act, label, ok, why, data) => `<button class="act${ok ? '' : ' off'}" data-act="${act}" ${data} ${ok ? '' : 'disabled'}>${label}${ok ? '' : `<small>${why}</small>`}</button>`;

// ---- 장비 탭: 아이템창 방식 인벤토리(CONTEXT 다음 작업 1·추가 지시) ----
// 구조(위 → 아래): 고정 머리(.invtop, sticky) = 카테고리 탭(전체·무기·방어구·장신구, 선택 = 주황) + 정렬 토글(등급순→강화순→신규순) + 장착 5칸 + 능력치 한 줄
//   → 6열 정사각 칸 격자(.igrid: 아이콘 가운데, 왼쪽 위 등급★, 오른쪽 위 '장착'/'N', 아래 Lv·수량, 테두리 = 등급색) → 고정 바닥 상세(.idetail, sticky: 이름·등급·능력치·옵션·강화/합성 정보·[장착|해제]/[강화]/[합성]).
// 가정: '신규' = state.seenItems(저장)에 없는 보유 장비 키. 칸을 한 번 누르면 신규 표시가 사라지고 저장된다(옛 저장은 지금 보유 전부를 본 것으로). 무기 칸은 비울 수 없어 [해제] 대신 교체만.
// 탭 = 장착 칸별(전체·무기·갑옷·신발·반지·목걸이 = 악세). 장착 칸을 누르면 그 칸의 탭으로 전환(eqSlotPick).
export const INV_CATS = { all: null, weapon: WEAPON_PARTS, armor: ['armor'], boots: ['boots'], acc: ['ring', 'necklace'] };   // ✏️ 수정 포인트: 탭 묶음(이름은 i18n.js KO.inv.cats)
export const INV_SORTS = ['grade', 'level', 'new'];
export const catOf = (part) => Object.keys(INV_CATS).find((c) => INV_CATS[c]?.includes(part)) || 'all';
// 보유 장비 키 목록(순수): cat 묶음만, sort 기준 → 같으면 등급·성급·레벨·키 순
export function invKeys(state, cat = 'all', sort = 'grade', isNew = () => false, wp = '') {   // wp = 무기 종류 필터(3차 QA: 대검이 활·단검 아래라 찾기 어려움, 무기 탭 칩)
  const P = INV_CATS[cat], it = state.items, lv = (a, b) => it[b].level - it[a].level;
  const gr = (a, b) => { const A = parseKey(a), B = parseKey(b); return B.g - A.g || B.star - A.star; };
  const first = { grade: gr, level: lv, new: (a, b) => isNew(b) - isNew(a) }[sort] || gr;
  return Object.keys(it).filter((k) => { const { part, g } = parseKey(k); return PARTS[part] && GRADES[g] && (!P || P.includes(part)) && (!wp || cat !== 'weapon' || part === wp); })
    .sort((a, b) => first(a, b) || gr(a, b) || lv(a, b) || a.localeCompare(b));
}
// 장착 해제(무기 칸은 교체만). '' = 가능
// 장착 칸 누름(순수): 그 칸의 카테고리 탭 + 장착 아이템 선택(빈 칸이면 선택 없음). 반환 { cat, key }
export function eqSlotPick(state, slot) {
  const k = state.equipped?.[slot], key = k && state.items[k] ? k : null;
  return { cat: catOf(key ? parseKey(key).part : slot === 'weapon' ? WEAPON_PARTS[0] : slot), key };
}
// 합성 뒤 선택(순수): 같은 키가 남아 있으면 그대로(연속 합성), 소진됐으면 합성 전 목록의 같은 자리에 가장 가까운 남은 항목(없으면 null).
export function pickAfterMerge(before, after, key) {
  if (after.includes(key)) return key;
  const i = before.indexOf(key), left = new Set(after);
  for (let d = 1; d < before.length; d++) for (const j of [i + d, i - d]) if (before[j] && left.has(before[j])) return before[j];
  return after[Math.min(Math.max(0, i), after.length - 1)] ?? null;
}
export const unequipBlock = (state, slot) => (slot === 'weapon' ? KO.inv.weaponOnlySwap : !SLOTS.includes(slot) || !state.equipped[slot] ? '비어 있음' : '');
export function unequipSlot(state, slot) { if (unequipBlock(state, slot)) return false; state.equipped[slot] = null; return true; }
const inv = { cat: 'all', sort: 'grade', key: null, scroll: false, wp: '' };   // scroll = 다음 렌더 뒤 선택 칸으로 스크롤                     // 장비 탭 선택 상태
// 신규 표시(저장): state.seenItems에 없는 보유 키 = 신규. 칸을 누르거나 합성 결과로 고르면 목록에 넣는다(save.js migrateSeen이 정리).
let seenState = null;
export const isSeen = (state, k) => !Array.isArray(state.seenItems) || state.seenItems.includes(k);
export function markSeen(state, k) { if (!Array.isArray(state.seenItems)) state.seenItems = []; if (!state.seenItems.includes(k)) state.seenItems.push(k); }
const isNewItem = (k) => !!seenState && !isSeen(seenState, k);
// 칸 안 그림(등급 프레임 없이 — 칸 테두리가 등급색): items6_ → items_ → 부위 글자
const itemPic = (key, px) => { const { part, g } = parseKey(key); return gearPic(part, g, px) || `<b class="ab">${esc(KO.parts[part] || part)}</b>`; };
const isEquipped = (state, k) => state.equipped[slotOf(parseKey(k).part)] === k;

function invCell(state, k) {
  const it = state.items[k], { g, star } = parseKey(k), on = isEquipped(state, k), nw = !on && isNewItem(k);
  return `<button data-act="invpick" data-key="${esc(k)}" class="icell${inv.key === k ? ' on' : ''}${on ? ' eq' : ''}" style="--c:${GRADE_COLOR[g]}" title="${esc(itemName(k))} Lv.${it.level} · 보유 ${it.count}">`
    + `<i class="gl">${GRADES[g]}<small>★${star}</small></i>${on ? `<em class="eqb">${KO.inv.equipped}</em>` : nw ? `<em class="nb">${KO.inv.isNew}</em>` : (compareEquipped(state, k)?.d > 0 ? '<em class="nb up" title="장착한 것보다 능력치가 높음">▲</em>' : '')}`
    + `${wfxIcon(state, k, itemPic(k, 36))}<span>Lv${it.level}${it.count > 1 ? ` ×${it.count}` : ''}</span></button>`;
}
function itemDetail(state, world, k) {
  const it = state.items[k], { part, g, star } = parseKey(k), slot = slotOf(part), max = maxItemLevel(g), c = enhanceCost(g, it.level, part), isW = slot === 'weapon', on = state.equipped[slot] === k, to = mergeTarget(k);
  let why = enhanceBlock(state, k);
  if (why === '강화석 부족') why += ` (${formatNum(c.stones - state.cur.stones)})`; else if (why === '골드 부족') why += ` (${formatNum(c.gold - state.cur.gold)})`;
  const uw = unequipBlock(state, slot), cmp = compareEquipped(state, k);
  let h = `<div class="idetail" style="--c:${GRADE_COLOR[g]}"><div class="dhead">${wfxIcon(state, k, itemIcon(k, 40), isW && on && world.wfx.flash > 0)}<div class="dtxt">`
    + `<b><span style="color:${GRADE_COLOR[g]}">[${GRADES[g]}]</span> ${esc(itemNameKo(part, g))} ★${star}</b> <small class="inl">Lv.${it.level}/${max} · ${KO.parts[part]} · 보유 ${it.count}${on ? ' · 장착중' : ''}</small>`
    + `<div>${statText(part, itemStat(part, g, star, it.level))}${it.level < max ? ` <small class="inl">(강화 시 ${formatNum(itemStat(part, g, star, it.level + 1))})</small>` : ' (최대)'}`
    + `${cmp && cmp.d !== 0 ? ` <span class="cmp ${cmp.d >= 0 ? 'up' : 'dn'}" title="지금 장착한 ${esc(itemName(cmp.vs))} 대비">장착 대비 ${cmp.d >= 0 ? '▲ +' : '▼ -'}${formatNum(Math.abs(cmp.d))}${cmp.pct != null ? ` (${cmp.d >= 0 ? '+' : '-'}${Math.abs(cmp.pct)}%)` : ''}</span>` : ''}</div>`
    + `<details class="more"${detOpen || it.pend ? ' open' : ''}><summary data-act="dmore">${detOpen ? '접기 ▴' : '자세히 ▾ (옵션·비용·세트·확률)'}</summary><div class="sub opts"><b>옵션</b>${optListHtml(it.opts)}</div>`;
  if (it.pend) h += `<div class="sub reroll"><b>새 옵션</b>${optListHtml(it.pend)}<div class="btns">${btn('rrpick', '새 옵션 적용', true, '', `data-key="${esc(k)}" data-type="take"`)}${btn('rrpick', '현재 유지', true, '', `data-key="${esc(k)}" data-type="keep"`)}</div></div>`;
  if (it.level < max) h += `<div class="sub">강화 비용 ${KO.ui.stone} ${formatNum(c.stones)} + ${KO.ui.gold} ${formatNum(c.gold)}${isW ? ` (무기 ×${ENHANCE_WEAPON_MULT.stones})` : ''}</div>`;
  { const si = setOf(k), sn = setCounts(state)[si] || 0; h += `<div class="sub setd" style="--c:${GRADE_COLOR[si]}" title="${esc(SETS[si].name)} 세트 ${sn}/5&#10;${setTiers(si, sn).map((x) => `${x.on ? '✔' : '·'} ${x.t}부위: ${x.text}`).join('&#10;')}">${setIcon(si, 12)}<b>${esc(SETS[si].name)} 세트 ${sn}/5</b>${setTierHtml(si, sn)}</div>`; }
  if (it.level < max) h += `<div class="sub rate">${rateLine(enhanceRate(it.level), `${KO.ui.stone} ${formatNum(failCostOf(c).stones)} + ${KO.ui.gold} ${formatNum(failCostOf(c).gold)}`)} ${rateTableHtml(ENHANCE_RATE.item, it.level)}</div>`;
  if (isW) h += `<div class="sub">${fxText(it.level)}</div>`;
  h += `</details></div></div><div class="btns">${on ? btn('unequip', KO.inv.unequip, !uw, uw, `data-part="${esc(slot)}"`) : btn('equip', isW && state.equipped.weapon ? '장착(교체)' : '장착', true, '', `data-key="${esc(k)}"`)}`
    + btn('enhance', '강화 +1', !why, why, `data-key="${esc(k)}"`)
    + btn('merge', `합성${to ? ' → ' + short(to) : ''}${to && mergeRate(k) < 1 ? ` ${Math.round(mergeRate(k) * 100)}%` : ''}`, canMerge(state, k), to ? `${it.count}/${MERGE_COUNT}개` : '최대 등급', `data-key="${esc(k)}"`)
    + (() => { const rc = rerollCost(g), rw = rerollBlock(state, k); return btn('reroll', '옵션 재설정', !rw, rw, `data-key="${esc(k)}" title="강화석 ${formatNum(rc.stones)} + 골드 ${formatNum(rc.gold)}: 종류·값·단계를 새로 굴린 뒤 적용/유지 선택 (칸 ${Math.min(OPT_MAX[g], Math.max(1, it.opts.length))}개)"`); })() + '</div></div>';
  return h;
}
// 장착 대비(순수, 12/05 QA 9): 같은 칸에 다른 장비를 끼고 있으면 { vs(장착 키), d(능력치 차), pct(차 %, 장착값 0이면 null) }, 아니면 null. 무기는 활↔단검도 같은 칸(공격력끼리)
export function compareEquipped(state, k) {
  const { part, g, star } = parseKey(k), slot = slotOf(part), vs = state.equipped?.[slot];
  if (!vs || vs === k || !state.items[vs] || !state.items[k]) return null;
  const o = parseKey(vs), a = itemStat(part, g, star, state.items[k].level), b = itemStat(o.part, o.g, o.star, state.items[vs].level);
  return { vs, d: a - b, pct: b > 0 ? Math.round(((a - b) / b) * 100) : null };
}
let detOpen = false;                                                      // 장비 상세 '자세히' 펼침(기본 접힘: 목록이 더 보이게, 12/05 QA 10)
// 격자 묶음(순수): 전체·악세 탭은 부위별 소제목(무기 → 갑옷 → 신발 → 반지 → 목걸이, 묶음 안은 정렬 순서 유지), 그 외 탭은 묶음 없이 [[null, keys]].
const PART_ORDER = ['bow', 'dagger', 'greatsword', 'armor', 'boots', 'ring', 'necklace'];
export function invGroups(cat, keys, first = '') {   // first = 지금 장착한 무기 종류(있으면 맨 위 묶음, 3차 QA)
  if (cat !== 'all' && cat !== 'acc') return [[null, keys]];
  const order = first && PART_ORDER.includes(first) ? [first, ...PART_ORDER.filter((p) => p !== first)] : PART_ORDER;
  return order.map((p) => [p, keys.filter((k) => k.split('_')[0] === p)]).filter(([, ks]) => ks.length);
}
// 골드→강화석 교환 줄(12/05 QA2 잔여 1): 가격·오늘 남은 한도 + [×10][×100][최대]. 한도·골드가 모자라면 해당 버튼 비활성.
function xchgHtml(state) {
  const i = exchangeInfo(state), b = (n, label, k) => `<button data-act="xchg" data-n="${n}" ${i.afford >= k && k >= 1 ? '' : 'disabled'} title="${formatNum(k)}개 = ${KO.ui.gold} ${formatNum(k * i.price)}">${label}</button>`;
  return `<div class="xchg" title="${KO.ui.gold}를 ${KO.ui.stone}로 바꿉니다. 하루 한도가 있어요(매일 초기화)."><span>${iconHtml('icon_stone', 12) || '◆'} 교환 ${iconHtml('icon_gold', 12) || '●'}${formatNum(i.price)}/개 · 오늘 ${formatNum(i.left)}/${formatNum(i.cap)}</span>${b(10, '×10', 10)}${b(100, '×100', 100)}${b('max', i.afford > 0 ? `최대 ${formatNum(i.afford)}` : '최대', i.afford)}</div>`;
}
function equipHtml(state, world) {
  const items = state.items, st = heroStats(state, world), I = KO.inv;
  if (inv.key && !items[inv.key]) inv.key = null;
  let h = `<div class="invscroll"><div class="invtop"><div class="invtabs">${Object.keys(INV_CATS).map((c) => `<button data-act="invcat" data-cat="${c}" class="${inv.cat === c ? 'on' : ''}">${I.cats[c]}</button>`).join('')}`
    + `<button data-act="invsort" class="sort" title="정렬 바꾸기: 등급순 → 강화순 → 신규순">⇅ ${I.sorts[inv.sort]}</button></div></div><div class="invinfo"><div class="eqrow">`;   // 12/06: 고정 머리 = 카테고리 탭만(장착 칸·세트·능력치·교환은 목록과 함께 스크롤 → 목록 공간 확보)
  const grpOf = (slot) => (slot === 'weapon' ? 'weapon' : slot === 'ring' || slot === 'necklace' ? 'acc' : 'gear');   // 장착 칸 묶음: 무기 | 방어구(갑옷·신발) | 악세(반지·목걸이)
  let grp = '';
  for (const slot of SLOTS) {
    if (grpOf(slot) !== grp) { if (grp) h += '</div>'; grp = grpOf(slot); h += `<div class="eqg ${grp}"><b class="eqgl">${I.groups[grp]}</b>`; }
    const k = items[state.equipped[slot]] ? state.equipped[slot] : null;
    h += k ? `<button data-act="eqslot" data-part="${slot}" class="eqc${inv.key === k ? ' on' : ''}" style="--c:${GRADE_COLOR[parseKey(k).g]}" title="${KO.parts[slot]}: ${esc(itemName(k))} Lv.${items[k].level}">${wfxIcon(state, k, itemPic(k, 26))}<span><small>${slot === 'weapon' ? KO.parts[parseKey(k).part] : KO.parts[slot]}</small><i>${GRADES[parseKey(k).g]}${parseKey(k).star > 1 ? `★${parseKey(k).star}` : ""} Lv${items[k].level}</i></span></button>`
      : `<button data-act="eqslot" data-part="${slot}" class="eqc none" title="${KO.parts[slot]} 비어 있음 — 눌러서 그 종류 보기"><span class="ph"></span><span><small>${KO.parts[slot]}</small><i>-</i></span></button>`;
  }
  h += '</div></div></div>'; const infoTail = `${setRowHtml(state)}<div class="invstat">${KO.ui.atk} ${formatNum(st.atk)} · ${KO.ui.hp} ${formatNum(st.maxHp)} · 치명 ${(st.crit * 100).toFixed(1)}% · 전투 ${KO.parts[state.weapon]}</div>${xchgHtml(state)}`;   // 12/06: 세트·능력치·교환 줄은 목록 아래로
  const keys = invKeys(state, inv.cat, inv.sort, isNewItem, inv.wp);
  if (inv.key && !keys.includes(inv.key)) { inv.key = null; detOpen = false; }   // 12/05 QA2 N2: 탭을 바꾸면 이전 탭 아이템의 상세가 남지 않게
  if (inv.cat === 'weapon') h += `<div class="wpchips">${['', ...WEAPON_PARTS].map((p) => `<button data-act="invwp" data-part="${p}" class="${inv.wp === p ? 'on' : ''}">${p ? KO.parts[p] : '전체'}</button>`).join('')}</div>`;
  h += keys.length ? `<div class="igrid">${invGroups(inv.cat, keys, state.weapon).map(([part, ks]) => (part ? `<div class="igh">${KO.parts[part]}<small>${ks.length}</small></div>` : '') + ks.map((k) => invCell(state, k)).join('')).join('')}</div>` : `<div class="empty">${I.empty}</div>`;
  h += `<div class="invinfo tail">${infoTail}</div>`;
  return h + '</div>' + (inv.key ? itemDetail(state, world, inv.key) : `<div class="idetail hint">${I.pickOne}</div>`);   // 상세는 스크롤 영역 밖 바닥에 고정 높이(12/06: 목록을 가리지 않음)
}

const effectText = (id, L) => skillDesc(SKILLS[id], skillMult(L), L);   // 문구는 i18n.js skillDesc
const cdText = (state, id) => { const c = skillCd(state, id); return KO.sk.cd(+c.toFixed(1)); };   // 쿨 감소 반영, 소수 1자리

// ---- 스킬 탭(CONTEXT 다음 작업 2): 위 = 무기별 5칸 슬롯(크게), 가운데 = 보유 스킬 아이콘 격자, 아래 = 선택 스킬 상세(고정) ----
// 조작(드래그 없음): 슬롯 누름(주황 점멸 = 선택) → 격자의 스킬 누름 = 그 칸에 장착(이미 다른 칸이면 두 칸 맞바꿈). 슬롯 → 다른 슬롯 = 자리 바꾸기. 같은 슬롯 다시 = 선택 취소. 해제는 상세의 [해제].
// 탭: 활·단검(그 무기의 슬롯·스킬, 지금 무기가 아니어도 미리 배치 가능) · 패시브(보유만으로 적용, 슬롯은 지금 무기). 필터: 등급(전체→B→…→SSS), 보유만.
export const SK_TABS = ['bow', 'dagger', 'greatsword', 'passive'];
export const skillGridIds = (state, tab, grade = '', ownOnly = false) => (tab === 'passive' ? [...PASSIVES] : weaponSkills(tab)).filter((id) => (!grade || SKILLS[id].grade === grade) && (!ownOnly || state.skills[id]));
const saveSlots = (state, weapon, s) => { state.skillSlots = { ...(state.skillSlots || {}), [weapon]: s }; return true; };
// 슬롯 i에 스킬 놓기(순수). 다른 칸에 있던 스킬이면 두 칸을 맞바꾼다. 무기 불일치·미보유·같은 칸이면 false.
export function placeSkill(state, weapon, i, id) {
  if (!canSlot(weapon, id) || !state.skills[id] || !(i >= 0 && i < SLOT_N)) return false;
  const s = slotsOf(state, weapon), j = s.indexOf(id); if (j === i) return false;
  if (j >= 0) s[j] = s[i]; s[i] = id; return saveSlots(state, weapon, s);
}
export function swapSkillSlots(state, weapon, i, j) {
  if (i === j || !(i >= 0 && i < SLOT_N && j >= 0 && j < SLOT_N)) return false;
  const s = slotsOf(state, weapon); [s[i], s[j]] = [s[j], s[i]]; return saveSlots(state, weapon, s);
}
const skv = { tab: null, slot: -1, id: null, grade: '', own: false };    // 스킬 탭 선택 상태(tab null = 지금 무기)
const skWeapon = (state) => (skv.tab && skv.tab !== 'passive' ? skv.tab : state.weapon);
const skillPic = (id, px) => skillArt(id, px) || `<b class="ab">${esc(abbr(skillName(id)))}</b>`;
function skCell(state, id, slots) {
  const own = state.skills[id], si = slots.indexOf(id), up = own && !levelUpBlock(state, id);
  return `<button data-act="skpick" data-id="${esc(id)}" class="icell${skv.id === id ? ' on' : ''}${own ? '' : ' lock'}${si >= 0 ? ' eq' : ''}" style="--c:${GRADE_COLOR[gradeIndex(SKILLS[id].grade)]}" title="${esc(skillName(id))}${own ? ` Lv.${own.level}` : ' (미보유)'}">`
    + `<i class="gl">${SKILLS[id].grade.toUpperCase()}</i>${si >= 0 ? `<em class="eqb sl" title="스킬 슬롯 ${si + 1}번에 장착됨">슬롯${si + 1}</em>` : up ? '<em class="nb up">▲</em>' : ''}${skillPic(id, 36)}<span>${own ? `Lv${own.level}` : KO.ui.lock}</span></button>`;
}
// 스킬 룬 줄(12/05 백로그 6): 슬롯 상태(잠김 = 해금 레벨 / 장착 룬 + [해제]) + 보유 룬 칩(누르면 장착·교체, 효과 없으면 흐림) + 조각 n/10 [룬 합성] + 교환(같은 룬 3개 → 고른 룬)
const RUNE_DESC = { power: '배수 ×1.2', extra: '타수·투사체 +1', area: '범위 ×1.25', pierce: '옆 적 1명에게 60%', crit: '치명률 +15%p', haste: '쿨 ×0.85', venom: '피해 80% 중독 2초', frost: '이동 -40% 2초' };
const runeChip = (r, n, extra = '') => `<i class="rch" style="--rc:${RUNES[r].color}">◆</i>${RUNES[r].name}${n != null ? ` ×${n}` : ''}${extra}`;
function runeHtml(state, id) {
  const rs = state.runes || { shards: 0, owned: {}, eq: {} }, open = runeSlotOpen(state, id), cur = runeOf(state, id), sk = SKILLS[id];
  let h = `<div class="sub runes"><b>룬</b>`;
  if (!open) h += `<span class="rlock">🔒 Lv.${runeUnlockLv(id)} 해금${state.skills[id] ? ` (지금 Lv.${state.skills[id].level})` : ''}</span>`;
  else h += cur ? `<span class="rcur" title="${esc(RUNE_DESC[cur])}">${runeChip(cur)} <small>${RUNE_DESC[cur]}</small></span><button class="rbtn" data-act="runeoff" data-id="${esc(id)}">해제</button>` : '<span class="rnone">빈 칸</span>';
  const kinds = Object.keys(RUNES).filter((r) => (rs.owned[r] || 0) > 0);
  if (kinds.length) h += `<span class="rlist">${kinds.map((r) => { const why = equipRuneBlock(state, id, r), free = runeFree(state, r);
    return `<button class="rbtn${why ? ' off' : ''}" data-act="runeon" data-id="${esc(id)}" data-type="${r}" ${why ? 'disabled' : ''} title="${esc(RUNES[r].name)}: ${RUNE_DESC[r]}${why ? ' — ' + why : ' — 눌러서 장착'}">${runeChip(r, free)}</button>`; }).join('')}</span>`;
  h += `<span class="rshard">${KO.ui.runeShard} ${rs.shards}/${RUNE_CRAFT}<button class="rbtn" data-act="runecraft" ${rs.shards >= RUNE_CRAFT ? '' : 'disabled'} title="조각 ${RUNE_CRAFT}개 → 무작위 룬 1개">룬 합성</button>`;
  const sw = Object.keys(RUNES).find((r) => runeFree(state, r) >= RUNE_SWAP);
  if (sw && open) { const want = Object.keys(RUNES).find((r) => r !== sw && runeFits(sk, r)); if (want) h += `<button class="rbtn" data-act="runeswap" data-type="${sw}" data-el="${want}" title="장착 안 한 ${RUNES[sw].name} ${RUNE_SWAP}개 → ${RUNES[want].name} 1개 (이 스킬에 맞는 룬)">${RUNES[sw].name} ${RUNE_SWAP}→${RUNES[want].name}</button>`; }
  return h + '</span></div>';
}
function skillDetail(state, id, wp, slots) {
  const S = KO.sk, sk = SKILLS[id], own = state.skills[id], max = skillMaxLevel(sk.grade), passive = sk.kind === 'passive', col = GRADE_COLOR[gradeIndex(sk.grade)];
  let h = `<div class="idetail" style="--c:${col}"><div class="dhead">${skillIcon(id, 40)}<div class="dtxt"><b style="color:${col}">${esc(skillName(id))}</b> <small class="inl">${sk.grade.toUpperCase()} · ${passive ? '패시브' : KO.parts[sk.weapon]}${sk.cd ? ' · ' + cdText(state, id) : ''}</small>`
    + `<div class="sub">${own ? `Lv.${own.level}/${max} · ${S.cards} ${own.cards}/${own.level < max ? skillCardsNeed(own.level) : '-'}` : S.locked}</div>${own && own.level < max ? `<div class="sub rate">${rateLine(skillUpRate(own.level), `${S.cards} ${Math.ceil(skillCardsNeed(own.level) * ENHANCE_RATE.failCost)}장`)} ${rateTableHtml(ENHANCE_RATE.skill, own.level)}</div>` : ''}<div class="sub">${effectText(id, own ? own.level : 1)}${own ? '' : ' (Lv.1)'}</div>`;
  if (SYNTH[id]) h += `<div class="sub synth">${S.synthGo}: ${SYNTH[id].map(([m, n]) => { const c = state.skills[m]?.cards || 0; return `<span class="${c >= n ? 'ok' : 'no'}">${skillName(m)} ${Math.min(c, n)}/${n}</span>`; }).join(' · ')}</div>`;
  if (!passive) h += runeHtml(state, id);
  h += '</div></div><div class="btns">';
  if (!passive) {
    const si = slots.indexOf(id);
    if (si >= 0) h += btn('skuneq', `${S.unequip} (${S.slotN(si + 1)})`, true, '', `data-id="${esc(id)}"`);
    else { const ew = skv.slot >= 0 ? (!own ? '미보유' : !canSlot(wp, id) ? '무기 불일치' : '') : equipSkillBlock(state, wp, id); h += btn('skeq', skv.slot >= 0 ? `${S.slotN(skv.slot + 1)}에 ${S.equip}` : S.equip, !ew, ew, `data-id="${esc(id)}"`); }
  }
  const lw = levelUpBlock(state, id); h += btn('skillup', S.levelUp, !lw, lw, `data-id="${esc(id)}"`);
  if (SYNTH[id]) { const sw = synthBlock(state, id); h += btn('synth', S.synthGo, !sw, sw, `data-id="${esc(id)}"`); }
  return h + '</div></div>';
}
function skillHtml(state) {
  const S = KO.sk, tab = skv.tab || state.weapon, wp = skWeapon(state), wn = KO.parts[wp], slots = slotsOf(state, wp), cur = wp === state.weapon;
  if (skv.id && !SKILLS[skv.id]) skv.id = null;
  let h = `<div class="invscroll"><div class="invtop"><div class="invtabs">${SK_TABS.map((t) => `<button data-act="sktab" data-type="${t}" class="${tab === t ? 'on' : ''}"${t === state.weapon ? ` title="${S.nowWeapon}"` : ''}>${S.tabs[t]}${t === state.weapon ? '<small class="inl">●</small>' : ''}</button>`).join('')}`
    + `<button data-act="skgrade" class="sort" title="등급 필터">${S.gradeF(skv.grade.toUpperCase())}</button><button data-act="skown" class="sort${skv.own ? ' on' : ''}" title="보유한 스킬만">${skv.own ? '✔ ' : ''}${S.ownOnly}</button></div>`
    + `<div class="sklabel">${S.slots(wn)} · ${skv.slot >= 0 ? `<span class="pk">${S.slotPicked(skv.slot + 1)}</span>` : tab === 'passive' ? S.passiveSlot : cur ? S.nowWeapon : S.otherWeapon(wn)}</div><div class="skslots">`;
  slots.forEach((id, i) => {
    h += `<button data-act="skslot" data-n="${i}" class="skc${skv.slot === i ? ' pick' : ''}${id ? '' : ' none'}${id && skv.id === id ? ' on' : ''}"${id ? ` style="--c:${GRADE_COLOR[gradeIndex(SKILLS[id].grade)]}"` : ''} title="${id ? esc(skillName(id)) : S.empty} — 눌러서 슬롯 선택">`
      + `${kbd(cur ? SKILL_KEYS[i] : String(i + 1))}${id ? skillPic(id, 32) : '<span class="ph"></span>'}<b>${id ? esc(skillName(id)) : S.empty}</b><small>${id ? `Lv.${state.skills[id].level} · ${cdText(state, id)}` : S.slotN(i + 1)}</small></button>`;
  });
  h += '</div></div>';
  const ids = skillGridIds(state, tab, skv.grade, skv.own);
  h += ids.length ? `<div class="igrid">${ids.map((id) => skCell(state, id, slots)).join('')}</div>` : `<div class="empty">${S.noSkill}</div>`;
  return h + '</div>' + (skv.id ? skillDetail(state, skv.id, wp, slots) : `<div class="idetail hint">${S.pickOne}<br>${S.pickHint}</div>`);
}

// ---- 펫 탭 (SPEC 4-6, 9장) ----
const gradeLabel = (g) => String(g).toUpperCase();
const buffText = (id, L) => { const d = PETS[id], v = d.val * L; return `${d.label} +${d.stat === 'critDmg' ? v : +(v * 100).toFixed(1)}%`; };

function petHtml(state) {
  const owned = Object.keys(state.pets).filter((id) => PETS[id]).sort((a, b) => 'dcba'.indexOf(PETS[b].grade) - 'dcba'.indexOf(PETS[a].grade) || a.localeCompare(b));
  if (!state.pets[sel.pet]) sel.pet = owned[0] || null;
  let h = `<div class="stats">${Object.keys(ELEMENTS).map((e) => `${matName(e)} ${formatNum(state.mats[e])}`).join(' · ')}</div><div class="sub" style="margin:-4px 0 6px">펫은 1마리만 장착됩니다. 레벨업 = 중복 펫 + 같은 속성 재료 둘 다 필요</div>`;
  for (const id of owned) {
    const d = PETS[id], own = state.pets[id], max = petMaxLevel(d.grade), why = petUpBlock(state, id), eqWhy = equipBlock(state, id), on = state.petEquipped === id;
    h += `<div class="skrow${sel.pet === id ? ' pick' : ''}">${petIcon(id, 32)}<button class="skinfo petinfo" data-act="petpick" data-id="${esc(id)}"><b>${petName(id)}</b> <small>${d.animal} · ${ELEMENTS[d.el].name} · ${gradeLabel(d.grade)}${on ? ' · 장착중' : ''}</small>`
      + `<span class="sub">Lv.${own.level}/${max} · ${buffText(id, own.level)}</span>`
      + `<span class="sub">${own.level < max ? `레벨업 필요: <b class="${own.count >= petCardsNeed(d.grade, own.level) ? 'ok' : 'no'}">중복 ${own.count}/${petCardsNeed(d.grade, own.level)}</b> + <b class="${state.mats[d.el] >= petMatNeed(own.level) ? 'ok' : 'no'}">${matName(d.el)} ${state.mats[d.el]}/${petMatNeed(own.level)}</b>` : '최대 레벨'}</span></button>`
      + `<div class="col">${btn('petequip', on ? '장착중' : '장착', !on && !eqWhy, on ? '' : eqWhy, `data-id="${esc(id)}"`)}${btn('petup', '레벨업', !why, why, `data-id="${esc(id)}"`)}</div></div>`;
  }
  h += `<div class="sub">${KO.ui.matHint}</div>`;
  return h;
}

// ---- 소환 탭 (SPEC 4-7, 9장, E2): 카테고리 선택(큰 카드 4장) → 소환 화면(확률 %·합계·소환 레벨 XP %·1/10/50회, [뒤로]) ----
// 가정: 카테고리 카드 대표 그림은 data.js SUMMON.types[종류].icon(장비 = items6_bow S칸, 스킬 = skill_wildheart, 펫 = 수달 대기 0프레임, 아바타 = 달그늘 초상화). 시트가 없으면 이름 앞 2자.
// 천장까지 남은 횟수 문구(순수, tests.js): 규칙 등급마다 "S 이상 보장까지 n회"(n = 이번 뽑기 포함, 1 = 다음 소환 보장). data.js 순서 = 낮은 등급부터
export function pityLines(state, type) { const rules = SUMMON.types[type]?.pity || {}, c = pityOf(state, type); return Object.keys(rules).map((g) => KO.ui.pityLeft(String(g).toUpperCase(), rules[g] - c[g])); }
// 카테고리 카드용 한 줄: "천장 S 3회 · SS 150회"(1회 남으면 '다음')
export function pityShort(state, type) { const rules = SUMMON.types[type]?.pity || {}, c = pityOf(state, type), g = Object.keys(rules); return g.length ? `${KO.ui.pity} ` + g.map((x) => `${String(x).toUpperCase()} ${rules[x] - c[x] <= 1 ? '다음' : `${rules[x] - c[x]}회`}`).join(' · ') : ''; }
function summonCatHtml(state) {
  let h = `<div class="stats">${KO.ui.gem} ${formatNum(state.cur.gems)} 보유 · 소환할 종류를 고르세요</div><div class="sumcats">`;
  for (const type in SUMMON.types) {
    const t = SUMMON.types[type], [ic, f] = t.icon || [];
    h += `<button class="sumcat" data-act="sumcat" data-type="${esc(type)}" title="${t.name} 소환 열기"><span class="catpic">${(ic && sheetIconHtml(ic, f, 48)) || `<b>${esc(t.name.slice(0, 2))}</b>`}</span>`
      + `<b>${t.name} 소환</b><small>${t.desc || ''}</small><em>${KO.ui.gem} ${formatNum(state.cur.gems)} · 1회 ${summonCost(1, type)}</em>${pityShort(state, type) ? `<i class="pity" title="${pityLines(state, type).join(' · ')}">${pityShort(state, type)}</i>` : ''}</button>`;
  }
  return h + '</div>';
}
// 확률 % 글자(순수): 1% 미만은 소수 셋째 자리까지(0.075% → '0.075', 0.3% → '0.3'), 그 외 첫째 자리. 12/05 2차 하향으로 0.05~0.75% 칸이 생겨 0.1 단위로는 0.1%로 뭉개져서.
export const probPct = (p) => { const v = p * 100; return v > 0 && v < 1 ? String(+v.toFixed(3)) : v.toFixed(1); };
// 표시용 확률 목록(순수, 12/05 QA 18): probPct로 반올림한 뒤 합이 100이 되게 가장 큰 칸에 차이를 더한다(60.2+…+0.075 = 99.975 → 가장 큰 칸 60.225). 확률 자체는 그대로
export function probPcts(probs) {
  const out = probs.map(probPct), sum = out.reduce((a, b) => a + +b, 0), tot = probs.reduce((a, b) => a + b, 0) * 100, d = +(tot - sum).toFixed(4);
  if (Math.abs(d) > 1e-9) { const i = probs.indexOf(Math.max(...probs)); out[i] = String(+(+out[i] + d).toFixed(4)); }
  return out;
}
// 종류별 풀(순수, 12/05 아바타·펫 추가): 등급마다 '등급 이름·이름 각 p%'(등급 안 균등). 아바타·펫만, 그 외 종류는 [].
export const poolLines = (type, grades, probs) => (type !== 'avatar' && type !== 'pet' ? [] : grades.map((g, i) => {
  const ids = type === 'avatar' ? avatarPool(g) : Object.keys(PETS).filter((k) => PETS[k].grade === g), nm = type === 'avatar' ? avatarName : petName;
  return ids.length ? `${gradeLabel(g)} ${ids.map(nm).join('·')}${ids.length > 1 ? ' 각' : ''} ${probPct(probs[i] / ids.length)}%` : ''; }).filter(Boolean));
function summonHtml(state) {
  const type = sumSel; if (!SUMMON.types[type]) return summonCatHtml(state);
  const t = SUMMON.types[type], lv = state.summon[type], max = lv.level >= MAX_SUMMON_LV, need = max ? 1 : SUMMON.xpNeed[lv.level - 1];
  const { grades, probs } = summonTable(type, lv.level), pcts = probPcts(probs);
  let h = `<div class="sumhead"><button class="act" data-act="sumback" title="카테고리 선택으로 (Esc)">← 뒤로</button><b>${t.name} 소환</b><span>${KO.ui.gem} ${formatNum(state.cur.gems)}</span></div>`;
  h += `<div class="detail sumcard"><div><b>소환 Lv.${lv.level}</b> <small style="display:inline">${max ? '(최대)' : `경험치 ${pctText(lv.xp, need, 1)}`}</small></div>`
    + `<div class="bar"><div style="width:${max ? 100 : (lv.xp / need) * 100}%"></div></div>`
    + `<div class="probs">${grades.map((g, i) => `<span class="${probs[i] ? '' : 'z'}">${gradeLabel(g)} ${pcts[i]}%</span>`).join('')}</div>`
    + `<div class="sub pityl">${KO.ui.pity}: ${pityLines(state, type).join(' · ') || '없음'}</div>`
    + `<div class="sub">확률 합계 ${+pcts.reduce((a, b) => a + +b, 0).toFixed(3)}% · 한 번 뽑을 때마다 소환 경험치 +1</div>`
    + (poolLines(type, grades, probs).length ? `<div class="sub">종류별(등급 안 균등): ${poolLines(type, grades, probs).join(' · ')}</div>` : '') + `<div class="btns">`;
  for (const c of SUMMON.counts) { const why = summonBlock(state, c, type); h += btn('summon', `${c}회<small style="display:inline;margin-left:4px">${KO.ui.gem} ${formatNum(summonCost(c, type))}</small>`, !why, why, `data-type="${esc(type)}" data-n="${c}"`); }
  h += '</div></div>';
  if (type === 'skill') {                                                 // 10A: 스킬별 확률(등급 % × 등급 안 가중치, 합 100%). 접어 둠
    const P = skillPickProbs(lv.level, state.weapon), ids = Object.keys(P).filter((id) => P[id] > 0).sort((a, b) => P[b] - P[a] || a.localeCompare(b));
    h += `<details class="detail skprobs"><summary>${KO.sk.probs}</summary><div class="probs">${ids.map((id) => `<span>${gradeLabel(SKILLS[id].grade)} ${skillName(id)} ${(P[id] * 100).toFixed(2)}%</span>`).join('')}</div>`
      + `<div class="sub">합계 ${(Object.values(P).reduce((a, b) => a + b, 0) * 100).toFixed(1)}% · 확률 0%인 등급의 스킬은 숨김 · 지금 쓰는 무기(${KO.parts[state.weapon]}) 스킬이 2배 잘 나옴</div></details>`;
  }
  return h;
}

// ---- 아바타 탭 (SPEC 13장 6항, 9단계): 보유·미보유 목록, 초상화·이름·등급·레벨/조각·보유 효과, [선택]. 보유 효과는 보유한 전부 합산(선택은 외형만) ----
// 초상화: <id>_portrait(64x64)가 있으면 그것, 없으면(리네) 몸 대기 0프레임의 상반신을 잘라 확대. 둘 다 없으면 ''(호출자가 글자).
export function portraitHtml(id, px) {
  if (hasAsset(id + '_portrait')) return sheetIconHtml(id + '_portrait', 0, px);
  const m = animMeta(id + '_body_idle'); if (!m) return '';
  const c = m.frameW, k = px / (c / 2);                                    // 폴백(초상화 없음): 셀 가운데 위 절반(x c/4~3c/4, y 22/128 c~) — 128셀이든 도트 32셀이든 같은 비율
  return `<span class="sic" style="width:${px}px;height:${px}px;background:url('${m.file}') ${(-c / 4) * k}px ${((-22 * c) / 128) * k}px/${m.frameW * m.frames * k}px ${m.frameH * k}px no-repeat"></span>`;
}
export const avatarIcon = (id, px = 32) => gradeFrame(gradeIndex(AVATAR.list[id]?.grade || 'D'), portraitHtml(id, px), px, avatarName(id).slice(0, 2));
function avatarHtml(state) {
  const av = state.avatars, tot = avatarStats(av), n = Object.keys(av.owned).length;
  const sum = Object.keys(tot).filter((k) => tot[k]).map((k) => avStatText(k, tot[k])).join(' · ') || '없음';
  let h = `<div class="stats">보유 아바타 ${n}/${AVATAR_IDS.length} · 보유 효과 합계: ${sum}</div>`;
  for (const id of AVATAR_IDS) {
    const d = AVATAR.list[id], own = av.owned[id], on = av.selected === id, need = own ? shardsNeed(own.level, id) : 0, col = GRADE_COLOR[gradeIndex(d.grade)];
    h += `<div class="skrow avrow${on ? ' pick' : ''}${own ? '' : ' lock nope'}">${avatarIcon(id, 64)}<div class="skinfo"><b style="color:${own ? col : '#A9B4C8'}">${avatarName(id)}</b> <small style="display:inline;color:${col}">${gradeLabel(d.grade)}급${d.base ? ' · 기본 아바타' : ''}${on ? ' · ✔ 선택됨' : ''}</small>`;
    if (own) h += `<div class="sub">${need === Infinity && own.level < AVATAR.maxLevel ? `Lv.${own.level} · 레벨업 없음` : `Lv.${own.level}/${AVATAR.maxLevel} · ${need === Infinity ? '최대 레벨' : `조각 ${own.shards}/${need}`}`}</div><div class="sub one" title="보유 효과: ${avatarEffectText(id, own.level)}">${/^보유/.test(avatarEffectText(id, own.level)) ? '' : '효과 '}${avatarEffectText(id, own.level)}</div></div>`
      + btn('avsel', on ? '선택됨' : '선택', !on, '', `data-id="${esc(id)}"`) + '</div>';
    else h += `<div class="sub">미보유 — 소환으로 획득</div><div class="sub one" title="보유 시 효과(Lv.1)">효과 ${avatarEffectText(id, 1)}</div></div><span class="act off tag">미보유</span></div>`;
  }
  return h;
}

// ---- 일일 미션 패널 (missions.js) ----
// 미션 표시 순서(순수, 12/05 QA 15): 받을 수 있음 → 진행 중 → 받음(맨 아래). 같은 묶음 안은 표 순서
export const missionOrder = (state) => MISSIONS.map((d, i) => ({ d, i, k: state.missions.claimed[d.id] ? 2 : canClaimMission(state, d.id) ? 0 : 1 })).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.d);
export const missionText = (d) => KO.missions[d.id].replace('{n}', formatNum(d.need));
// ---- 보물 던전 패널(12/05): 입장권·규칙·층별 기준 스테이지와 예상 보상·[입장] ----
const fmtSec = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function vaultHtml(state, world) {
  const v = vaultToday(state), why = enterBlock(state, world), best = state.stage.best;
  let h = `<div class="stats">${iconHtml('ui_vault_key', 16) || ''} 입장권 <b>${v.tickets}</b>장 · 매일 자정 ${VAULT.daily}장으로 초기화 · 필드 보스·정예 처치로 최대 ${VAULT.bonusMax}장 추가(보유 최대 ${VAULT.cap}장, 오늘 ${v.bonus}/${VAULT.bonusMax})</div>`;
  h += `<div class="btns">${btn('vaultgo', `입장 (입장권 1장)`, !why, why || '', '')}</div>`;   // 입장 버튼은 맨 위(스크롤 없이 눌림)
  if (best < VAULT.minStage) h += `<div class="sub warn">🔒 최고 스테이지 <b>${VAULT.minStage}</b> 이상부터 입장할 수 있어요 (지금 ${best}). 필드에서 먼저 성장하세요.</div>`;
  else { const a = vaultAdvice(state, world); h += `<div class="sub ${a.ok ? '' : 'warn'}">권장 공격력 <b>${formatNum(a.need)}</b> 이상 (지금 <b>${formatNum(a.have)}</b>) — ${a.ok ? '충분해요' : '부족하면 보스가 물러지는 대신 보상도 줄어요'}</div>`; }
  h += `<div class="sub" style="margin:4px 0 8px">보스만 연속 ${VAULT.floors}층. 층마다 제한 시간이 있고, 쓰러지거나 시간이 다 되거나 포기하면 <b>지금까지 클리어한 층 보상만</b> 받아요(층 보상은 클리어 즉시 지급). 던전 중에는 스테이지 진행·오프라인 보상에 영향이 없어요. 최고 기록 ${v.best}층.</div>`;
  for (let f = 1; f <= VAULT.floors; f++) {
    const e = vaultStage(best, f), r = killReward(e), big = f === VAULT.floors;
    h += `<div class="skrow${v.best >= f ? ' lock' : ''}"><div class="skinfo"><b>${f}층 ${big ? '· 대보스' : '· 소형 보스'}</b> <small>기준 스테이지 ${e} · ${VAULT.sec[f - 1]}초</small><div class="sub">골드 약 ${formatNum(r.gold * VAULT.goldK[f - 1])} · 강화석 약 ${formatNum(r.stones * VAULT.stoneK[f - 1])}${VAULT.runeK[f - 1] ? ` · 룬 조각 ${VAULT.runeK[f - 1]}` : ''} + 장비·재료 확률${big ? ' + 클리어 상자' : ''}</div></div></div>`;
  }
  return h;
}

// 던전 결과 창(vault.js world.vaultResult): 클리어/쓰러짐/시간 초과/포기 + 받은 보상 요약
const VAULT_TITLE = { clear: `${VAULT.name} 클리어!`, dead: '쓰러졌습니다', time: '시간 초과', cancel: '던전 포기' };
function showVaultResult(state, r) {
  const lines = rewardLines(r.got, formatNum, matName), gs = r.got.equips.map((k) => parseKey(k).g), topKey = gs.length ? r.got.equips.reduce((a, k) => (parseKey(k).g > parseKey(a).g ? k : a)) : '';
  showModal(VAULT_TITLE[r.why] || VAULT.name, `<div class="sub">${r.cleared}/${r.floors}층 클리어${r.cleared ? ' — 층 보상 지급 완료' : ' — 받은 보상이 없어요'}</div>`
    + (lines.length ? `<div class="reslist">${lines.map((x) => `<div>${esc(x)}</div>`).join('')}${topKey ? `<div>최고 장비 ${itemPic(topKey, 22)} ${esc(itemName(topKey))}</div>` : ''}</div>` : ''), '확인');
}

function missionHtml(state) {
  let h = `<div class="stats">${state.missions.day} · 매일 자정(기기 날짜)에 초기화</div>`;
  for (const d of missionOrder(state)) {
    const p = missionProgress(state, d.id), done = !!state.missions.claimed[d.id], ok = canClaimMission(state, d.id);
    h += `<div class="skrow${done ? ' lock' : ''}"><div class="skinfo"><b>${missionText(d)}</b> <small>보상 ${rewardText(d.reward)}</small>`
      + `<div class="bar"><div style="width:${(p / d.need) * 100}%"></div></div><div class="sub">${formatNum(p)}/${formatNum(d.need)}</div></div>`
      + `${btn('mclaim', done ? '받음' : '받기', ok, done ? '완료' : '진행 중', `data-id="${esc(d.id)}"`)}</div>`;
  }
  return h + `<div class="btns">${btn('mclaimall', '모두 받기', anyMissionReady(state), '받을 보상 없음', '')}</div>`;
}

// ---- 스테이지 선택 패널(E1·F1): 챕터(20스테이지)별 격자. 선택 가능 = 클리어(best 미만, 반복 사냥) + 진행 중(best = 진행 중 최고 스테이지). 그 이후 = 흐린 잠금 칸(번호 없음, 비활성) ----
// 가정: best 이후 칸은 숨기지 않고 흐린 빈 잠금 칸으로 둔다(격자 정렬 유지, 구현이 더 단순). best가 속한 챕터까지만 보인다.
function stageHtml(state) {
  const st = state.stage, groups = Math.ceil(st.best / 20);
  let h = `<div class="stats">현재 ${KO.ui.stage(st.current)} · 최고 ${KO.ui.stage(st.best)}${isFarm(state) ? ` · ${KO.ui.repeat} 중` : ''}</div>`
    + `<div class="sub">지난 스테이지 = 보스 없이 ${KO.ui.repeat}(골드·경험치는 그 스테이지 기준). 보스와 다음 스테이지는 최고 스테이지에서만.</div>`;
  for (let g = 0; g < groups; g++) {
    const a = g * 20 + 1, c = chapterOf(a);
    h += `<div class="chhead"><b>${KO.ui.chapter(c + 1, chapterName(c))}</b> <small>${a}~${a + 19} · 클리어 ${chapterClears(state, a)}/20</small></div><div class="sgrid">`;
    for (let n = a; n < a + 20; n++) {
      const cell = stageCell(state, n);
      if (cell === 'lock') { h += `<button class="sc lock" title="${KO.ui.lock}" disabled></button>`; continue; }   // 클리어 전 스테이지: 번호도 안 보이는 흐린 칸
      const top = cell === 'top', cls = `sc${n === st.current ? ' cur' : ''}${top ? ' top' : ''}${isBoss(n) ? ' bn' : ''}`;
      const tip = `${KO.ui.stage(n)}${top ? ` (${KO.ui.inProgress})` : ' (클리어 · 반복 사냥)'}${n === st.current ? ' · 현재' : ''}`;
      h += `<button class="${cls}" data-act="stagego" data-n="${n}" title="${tip}">${n}${top ? `<small>${KO.ui.inProgress}</small>` : n === st.current ? '<small>현재</small>' : ''}</button>`;
    }
    h += '</div>';
  }
  return h;
}

// ---- 모달: 오프라인 보상(소환 결과 목록 팝업은 E2에서 삭제 — 결과는 summonfx 카드로만) ----
export function showModal(title, bodyHtml, label, onOk) {
  const m = $('modal'); m.hidden = false;
  m.innerHTML = `<div class="box"><h3>${title}</h3>${bodyHtml}<button class="act" id="mok">${label}</button></div>`;
  $('mok').onclick = () => { m.hidden = true; m.innerHTML = ''; if (onOk) onOk(); };
}
// 자리 비운 시간 글자(순수, 12/05 QA 17): 1시간 미만 '3분', 딱 맞으면 '2시간', 그 외 '1시간 5분'
export const awayText = (m) => (m < 60 ? `${m}분` : m % 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m / 60}시간`);
export function showOffline(r, done) {
  const m = Math.floor(r.sec / 60), cap = r.sec >= 8 * 3600 ? ' (최대 8시간까지 인정)' : '';
  showModal('오프라인 보상', `<div class="sub">${awayText(m)} 동안 자리를 비웠어요${cap}</div><div class="reslist"><div>처치 ${formatNum(r.kills)}마리 (현재 스테이지 기준)</div><div>${KO.ui.gold} +${formatNum(r.gold)}</div><div>${KO.ui.stone} +${formatNum(r.stones)}</div><div>경험치 +${formatNum(r.xp)}</div>${r.equips ? `<div>장비 드랍 ${formatNum(r.equips)}개 (등급은 받을 때 결정)</div>` : ''}${r.mats ? `<div>속성 재료 +${formatNum(r.mats)}</div>` : ''}${r.runes ? `<div>${KO.ui.runeShard} +${formatNum(r.runes)}</div>` : ''}</div>`, '받기', done);
}

function renderSheet(state, world) {
  const el = $('sheetbody'); if (openTab < 0) return;
  if (openTab === SUMMON_TAB) $('sheettitle').textContent = SUMMON.types[sumSel] ? `소환 · ${SUMMON.types[sumSel].name}` : TABS[SUMMON_TAB];   // 지금 카테고리 이름
  const invTab = openTab === EQUIP_TAB || openTab === SKILL_TAB; $('sheet').classList.toggle('inv', invTab);   // 장비·스킬 탭 = 갈색 아이템창 스타일
  { const ce = $('sheetcur'), v = openTab === EQUIP_TAB ? `<span title="${KO.ui.stone}">${iconHtml('icon_stone', 14) || '◆'}${formatNum(state.cur.stones)}</span><span title="${KO.ui.gold}">${iconHtml('icon_gold', 14) || '●'}${formatNum(state.cur.gold)}</span>` : '';
    if (ce && ce.dataset.v !== v) { ce.dataset.v = v; ce.innerHTML = v; } }   // 우측 상단 재화(머리에 두어 본문을 다시 그리지 않음 → 클릭이 끊기지 않는다)
  const html = [equipHtml, skillHtml, petHtml, summonHtml, avatarHtml, missionHtml, stageHtml, vaultHtml][openTab](state, world);
  if (html === lastHtml) return;                                          // 같으면 건드리지 않음(눌림·스크롤 유지)
  const sc = scroller(), top = sc.scrollTop; if (lastHtml) morphHtml(el, html); else el.innerHTML = html; scroller().scrollTop = top; lastHtml = html;   // 3차 QA: 통째로 다시 만들지 않고 바뀐 곳만 제자리 갱신(전투 중에도 클릭·[장착]이 끊기지 않음, morph.js)
}

export function refreshUI(state, world) {
  checkMissionDay(state);                                                 // 날짜가 바뀌었으면 미션 초기화(시계 되돌림은 무시)
  $('missionbtn').querySelector('.badge').hidden = !anyMissionReady(state);
  const s = state.stage.current, V = world.vault;
  $('stage').textContent = V ? VAULT.name : KO.ui.stage(s); $('chapter').textContent = V ? `${V.floor}/${VAULT.floors}층` : chapterName(chapterOf(s));
  { const tk = $('vaultbtn').querySelector('.tk'), n = vaultToday(state).tickets; tk.textContent = n; tk.hidden = !n || !!V; }   // 입장권 수 배지(0장이거나 던전 중이면 숨김)
  { const hud = !!V; $('kills').style.display = $('autoboss').style.display = hud ? 'none' : ''; $('vhud').hidden = $('vquit').hidden = !hud;
    if (hud) { $('vfloor').textContent = `${V.floor}/${VAULT.floors}층`; $('vtime').textContent = V.phase === 'fight' ? fmtSec(Math.max(0, V.t)) : V.phase === 'clear' ? '클리어!' : '준비'; $('vfill').style.width = (V.phase === 'fight' ? V.t / V.limit * 100 : 100) + '%'; $('vhud').classList.toggle('low', V.phase === 'fight' && V.t < 10);
      $('vquit').textContent = V.quit > 0 ? '정말 포기?' : '포기'; } }
  if (world.vaultResult && $('modal').hidden) { const r = world.vaultResult; world.vaultResult = null; showVaultResult(state, r); saveGame(state); }
  const farm = isFarm(state); $('farmbadge').hidden = !farm;                // 반복 사냥 배지(지난 스테이지)
  const need = xpNeed(state.hero.level);
  { const ap = $('avport'), id = state.avatars.selected; if (ap && ap.dataset.id !== id) { ap.dataset.id = id; ap.innerHTML = portraitHtml(id, 22); ap.title = avatarName(id); } }   // HUD 레벨 옆 초상화(선택이 바뀔 때만)
  $('lv').textContent = `Lv.${state.hero.level}`; $('xpfill').style.width = (state.hero.xp / need) * 100 + '%'; $('xptxt').textContent = pctText(state.hero.xp, need, 1);
  $('gold').textContent = formatNum(state.cur.gold); $('gem').textContent = formatNum(state.cur.gems); $('stone').textContent = formatNum(state.cur.stones);
  { const kv = killBarView(state);                                          // 처치 진행 표시(보스전 = 보스, 반복 사냥 = ∞ 아이콘 + 문구, stage.js killBarView)
    const kc = $('kills').classList; kc.toggle('boss', kv.mode === 'boss'); kc.toggle('inf', kv.inf); kc.toggle('farm', kv.mode === 'farm'); kc.toggle('ready', kv.mode !== 'boss' && kv.mode !== 'farm' && kv.fill >= 1); $('killfill').style.width = kv.fill * 100 + '%';   // 해골 보스 표시: 준비 = 금색, 보스전 = 빨강, 반복 사냥 = 숨김 $('killfill').style.width = kv.fill * 100 + '%';
    $('killtxt').textContent = kv.text;
    { const cv = challengeView(state), ch = $('challenge'), sig = `${cv.label}|${cv.sub}`;   // [보스 도전] 버튼(stage.js challengeView). 절대 배치라 나타나도 다른 버튼이 밀리지 않는다
      ch.hidden = !cv.show || !!V; ch.disabled = !cv.act; ch.classList.toggle('blink', cv.blink); 
      if (ch.dataset.sig !== sig) { ch.dataset.sig = sig; ch.innerHTML = `<b>${cv.label}</b><small>${cv.sub}</small>${kbd('B')}`; } }
    // 자동 진행 토글(옛 [보스 자동], 저장 필드 autoBoss 그대로): 켜짐 = 20처치 후 보스 자동 도전·위로 진행, 꺼짐 = 현재 스테이지 반복 사냥. 지난 스테이지에선 토글과 무관하게 반복 사냥이라 라벨도 '반복 사냥'.
    const ab = $('autoboss'), lbl = farm ? KO.ui.repeat : `${onOff(state.autoBoss)}`;
    if (ab.dataset.lbl !== lbl) { ab.dataset.lbl = lbl; ab.innerHTML = `${kbd('G')}<b>${KO.ui.autoProgress}</b><span>${lbl}</span>`; }
    ab.classList.toggle('on', state.autoBoss && !farm); ab.classList.toggle('farm', farm); }
  const b = world.boss;
  $('boss').hidden = !b;
  if (b) {
    $('bossname').textContent = b.name; $('bossfill').style.width = Math.max(0, (b.hp / b.maxHp) * 100) + '%';
    $('boss').classList.toggle('rage', b.hp / b.maxHp < 0.3);              // 30% 미만이면 노랑 테두리 점멸(CSS)
  }
  { const bv = buffView(world.buffs), box = $('buffs'), sig = bv.map((b) => b.id).join();   // 버프 아이콘 + 남은 시간(마지막 1초는 CSS 깜빡임). 목록이 바뀔 때만 다시 만든다
    if (els.buffSig !== sig) { els.buffSig = sig; box.innerHTML = bv.map((b) => `<div class="bf" style="border-color:rgb(${b.color})" title="${SKILLS[b.id] ? skillName(b.id) : ''}">${iconHtml('skill_' + b.id, 22) || '<b>' + abbr(SKILLS[b.id] ? skillName(b.id) : b.stat) + '</b>'}<span></span></div>`).join(''); }
    bv.forEach((b, i) => { const el = box.children[i]; el.querySelector('span').textContent = Math.ceil(b.left); el.classList.toggle('end', b.blink); }); }
  slotsOf(state, state.weapon).forEach((id, i) => {                       // 장착 무기 종류의 슬롯 배치(빈 칸 = 아이콘 숨김 + '비어 있음' 툴팁)
    const el = els.skills[i], own = !!id && !!state.skills[id];
    const ic = el.querySelector('img'), has = !!id && hasAsset('skill_' + id);
    if (ic) { ic.style.visibility = has ? '' : 'hidden'; if (has && ic.getAttribute('src') !== animMeta('skill_' + id).file) ic.src = animMeta('skill_' + id).file; }   // 무기·슬롯을 바꾸면 아이콘도 교체
    el.querySelector('b').textContent = !id ? '' : own ? (has ? '' : abbr(skillName(id))) : KO.ui.lock;
    el.classList.toggle('locked', !own); el.classList.toggle('empty', !id);
    el.title = id ? `${skillName(id)} (${SKILL_KEYS[i]}) · ${cdText(state, id)}` : `${KO.sk.empty} (${SKILL_KEYS[i]}) — ${KO.sk.emptyCast}`;   // 호버 툴팁: 한글 스킬 이름
  });
  updateSkillButtons(state, world); updateDeathBanner(state, world);
  renderSheet(state, world);
}
