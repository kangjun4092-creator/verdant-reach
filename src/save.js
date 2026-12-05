// save.js — localStorage 저장·불러오기, 버전 검사, 깨진 데이터 복구, 자동 저장 연결. (SPEC 7장)
// 한계: lastSeen(줄어들지 않는 시각)으로 시계 되돌리기 반복 보상을 막지만, 로컬 저장이라 완전 방지는 불가능하다(시계를 앞으로 돌려 한 번 받는 것·localStorage 직접 수정은 막을 수 없음).
//       저장은 localStorage 1칸(약 5MB 한도, 용량 초과·사생활 모드 쓰기 실패는 조용히 무시하고 콘솔 경고). 마이그레이션은 "빠진 필드를 기본값으로 채우기" 1단계뿐.
//       장비 칸 마이그레이션(CONTEXT D-12, migrateEquipped): 옛 6칸(equipped.bow·dagger) → 5칸(equipped.weapon). state.weapon 쪽 무기를 무기 칸에, 반대 종류는 보유 목록에만 남는다(아이템 손실 없음).
//       다른 탭이 같은 키에 쓰면 마지막 저장이 이긴다. DevTools에서 savedAt을 직접 고쳐도 새로고침 때 pagehide 저장이 덮어쓴다 → ?dev의 game.devBackdate(시간) 사용.
// ✏️ 수정 포인트: 키·버전·저장 주기는 data.js SAVE.
import { SAVE, GRADES, PARTS, OPT_TYPES, OPT_TIERS, MAX_ITEM_LV, SKILLS, SKILL_MAX, PETS, PET_MAX, LEGACY_ADVENTURE_REWARD, ELEMENTS, SUMMON, SLOTS, WEAPON_PARTS, KILLS_PER_STAGE } from './data.js';
import { newState } from './state.js';
import { slotOf, syncWeapon, tierOf } from './items.js';
import { sanitizeMissions } from './missions.js';
import { sanitizeExchange } from './exchange.js';
import { sanitizeAvatars } from './avatars.js';
import { sanitizeSlots, sanitizeRunes } from './skills.js';
import { sanitizeTutorial } from './tutorial.js';
import { sanitizeVault } from './vault.js';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => typeof v === 'number' && Number.isFinite(v);
let blocked = false;                                                       // true면 저장을 건너뜀(오프라인 팝업 대기·초기화 직전)
export const blockSaves = (b) => { blocked = b; };
export const savesBlocked = () => blocked;                                 // 테스트 격리용(?test가 잠시 풀었다 되돌린다)

// 줄어들지 않는 "지금": 시계를 되돌려도 lastSeen보다 작아지지 않는다(오프라인 경과 판정).
export const trustedNow = (state, now = Date.now()) => Math.max(now, state.lastSeen || 0);

export const serialize = (state) => JSON.stringify(state);

// 한 단계 더 안쪽까지 기본값으로 채우는 필드(고정 모양 객체). items·skills·pets·equipped는 사용자 데이터라 통째로 저장값을 쓴다.
const FILL = ['hero', 'stage', 'cur', 'mats', 'summon'];

// 사용자 데이터(아이템·스킬·펫·소환·killRate)를 검증해 알 수 없는 항목은 버리고 범위를 맞춘다. 세이브 전체를 버리지 않는다.
const ITEM_KEY = new RegExp(`^(${Object.keys(PARTS).join('|')})_(${GRADES.join('|')})_[1-4]$`);
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(num(v) ? v : lo)));
// 옵션 정리(순수): 알 수 없는 종류·NaN은 버리고, 굴림 단계(tier)가 없거나(옛 저장) 이상하면 값에서 다시 계산한다. 값 자체는 보존(옛 장비 옵션 유지).
export const cleanOpts = (arr, g) => (Array.isArray(arr) ? arr : []).filter((o) => isObj(o) && OPT_TYPES[o.type] && num(o.val))
  .map((o) => ({ type: o.type, val: o.val, tier: Number.isInteger(o.tier) && o.tier >= 0 && o.tier < OPT_TIERS.length ? o.tier : tierOf(o.type, o.val, g) }));
function sanitize(s, base) {
  const items = {};
  for (const k of Object.keys(s.items)) {
    const it = s.items[k]; if (!ITEM_KEY.test(k) || !isObj(it)) continue;      // 형식 이상 키는 버림(주입 문자열 차단)
    const g = GRADES.indexOf(k.split('_')[1]);
    items[k] = { count: int(it.count, 0, 1e9), level: int(it.level, 1, MAX_ITEM_LV[g]), opts: cleanOpts(it.opts, g) };
    if (Array.isArray(it.pend)) items[k].pend = cleanOpts(it.pend, g);        // 옵션 재설정 후보(선택 대기, 12/05 백로그 6)
  }
  s.items = items;
  s.equipped = migrateEquipped(s.equipped, items, s.weapon);
  s.seenItems = migrateSeen(s.seenItems, items);                            // 장비 '신규' 표시(옛 저장 = 전부 본 것으로)
  const skills = {};
  for (const id of Object.keys(s.skills)) if (SKILLS[id] && isObj(s.skills[id])) skills[id] = { level: int(s.skills[id].level, 1, SKILL_MAX[SKILLS[id].grade] || 1), cards: int(s.skills[id].cards, 0, 1e9) };
  s.skills = skills;
  s.skillSlots = sanitizeSlots(s.skillSlots);                              // 10A 무기별 스킬 슬롯: 없거나 깨졌으면 undefined(자동 배치), 모르는·다른 무기·중복 id는 빈 칸
  if (s.skillSlots === undefined) delete s.skillSlots;
  s.runes = sanitizeRunes(s.runes);                                        // 스킬 룬(12/05): 없거나(옛 저장) 깨졌으면 빈 값, 모르는 종류·스킬·넘치는 장착은 버림
  const pets = {};
  for (const id of Object.keys(s.pets)) if (PETS[id] && isObj(s.pets[id])) pets[id] = { level: int(s.pets[id].level, 1, PET_MAX[PETS[id].grade]), count: int(s.pets[id].count, 0, 1e9) };
  s.pets = pets;
  if (!pets[s.petEquipped]) s.petEquipped = null;
  // 12/05 펫 모험 삭제: 옛 저장에 진행 중·완료 모험이 있으면 시간과 무관하게 그 난이도 보상(재료·젬)을 지급하고 필드를 지운다(손실 없음, 1회).
  if (isObj(s.adventures)) for (const el of Object.keys(ELEMENTS)) {
    const a = s.adventures[el], r = isObj(a) && LEGACY_ADVENTURE_REWARD[a.diff];
    if (r) { s.mats[el] = (num(s.mats[el]) ? s.mats[el] : 0) + r.mat; s.cur.gems = (num(s.cur.gems) ? s.cur.gems : 0) + r.gem; }
  }
  delete s.adventures;
  for (const t of Object.keys(base.summon)) { const v = s.summon[t]; s.summon[t] = { level: int(v.level, 1, SUMMON.xpNeed.length + 1), xp: int(v.xp, 0, 1e9) }; }
  s.killRate = num(s.killRate) ? Math.min(1, Math.max(0.05, s.killRate)) : base.killRate;
  s.lastSeen = num(s.lastSeen) && s.lastSeen >= 0 ? s.lastSeen : s.savedAt;
  delete s.autoSkill;                                                     // 12/05: 오토 스킬 토글 삭제(스킬은 항상 자동) → 옛 저장 필드는 버림. 스킬 슬롯 4칸 → 5칸은 sanitizeSlots가 빈 칸으로 늘림
  s.autoBoss = typeof s.autoBoss === 'boolean' ? s.autoBoss : true;   // 가정: boolean 아니거나 없으면 기본 ON
  s.autoRetreat = typeof s.autoRetreat === 'boolean' ? s.autoRetreat : true;   // 12/05 연속 사망 자동 후퇴(설정). 옛 저장 = 켬
  s.showDmg = typeof s.showDmg === 'boolean' ? s.showDmg : true;            // 12/05 설정: 피해 숫자 표시
  s.stage.bossRetry = s.stage.bossRetry === true; s.stage.inBoss = s.stage.inBoss === true;
  // 스테이지 선택(E1): current(지금 사냥 중인 스테이지, 반복 사냥이면 best 미만)·best는 그대로 저장·복구. 정수로 맞추고 best ≥ current(옛·손상 저장에서 current > best면 best를 올림), 처치 수 0~20.
  s.stage.current = Math.floor(s.stage.current); s.stage.best = Math.max(1, Math.floor(s.stage.best), s.stage.current); s.stage.kills = int(s.stage.kills, 0, KILLS_PER_STAGE);
  s.avatars = sanitizeAvatars(s.avatars);                                  // 없거나(옛 저장) 깨졌으면 리네만 보유·선택, 모르는 id는 버림
  s.vault = sanitizeVault(s.vault);                                          // 보물 던전 입장권(없거나 깨지면 새 값 = 오늘 3장)
  s.exchange = sanitizeExchange(s.exchange);                                // 골드→강화석 교환 일일 사용량(없거나 깨지면 빈 값)
  s.missions = sanitizeMissions(s.missions);                                // 없거나(옛 저장) 깨졌으면 빈 미션, 모르는 id·잘못된 값은 버림
}

// 장비 '신규' 표시 목록 정리(순수): 배열이 아니면(옛 저장) 지금 보유 전부 = 본 것(신규 없음), 배열이면 보유 중인 문자열 키만(중복 제거).
export const migrateSeen = (seen, items) => (Array.isArray(seen) ? [...new Set(seen.filter((k) => typeof k === 'string' && items[k]))] : Object.keys(items));

// 장착 정리 + 옛 6칸 → 5칸(순수, items는 정리된 보유 목록을 제자리에서 고칠 수 있음). 반환 = 새 equipped(5칸).
// 무기 칸 우선순위: ① 새 형식 equipped.weapon(활·단검 키) ② 옛 equipped[weapon](저장된 전투 방식 쪽) ③ 옛 반대 종류 ④ 기본 활 D★1(없으면 1개 지급).
// 가정: 무기 칸이 비면(빈·손상 저장) 기본 활 D★1을 장착한다(보유 중이면 그것, 없으면 1개 지급) — 맨손 상태로 저장되지 않게. 반대 종류 아이템은 items에 그대로 남는다(손실 없음).
export function migrateEquipped(eqIn, items, weapon) {
  const e = isObj(eqIn) ? eqIn : {}, ok = (k, slot) => typeof k === 'string' && !!items[k] && slotOf(k.split('_')[0]) === slot;
  const out = {};
  for (const slot of SLOTS) out[slot] = ok(e[slot], slot) ? e[slot] : null;
  if (!out.weapon) {
    const first = WEAPON_PARTS.includes(weapon) ? weapon : 'bow', order = [first, ...WEAPON_PARTS.filter((p) => p !== first)];
    out.weapon = order.map((p) => e[p]).find((k) => ok(k, 'weapon') ) || null;
  }
  if (!out.weapon) { items.bow_D_1 = items.bow_D_1 || { count: 1, level: 1, opts: [] }; out.weapon = 'bow_D_1'; }
  return out;
}

// 문자열 → state. 파싱 실패·모양 이상·버전이 숫자가 아니거나 미래 버전이면 null(호출자가 새 게임 처리).
export function deserialize(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!isObj(raw) || !num(raw.v) || raw.v > SAVE.version) return null;
  const base = newState(), s = { ...base, ...raw, v: SAVE.version };
  for (const k of FILL) { if (!isObj(raw[k])) { s[k] = base[k]; continue; } s[k] = { ...base[k], ...raw[k] }; }
  if (s.summon) for (const t of Object.keys(base.summon)) if (!isObj(s.summon[t])) s.summon[t] = base.summon[t];
  if (!isObj(s.items) || !isObj(s.skills) || !isObj(s.pets)) return null;    // equipped 모양 이상은 migrateEquipped가 기본값으로 복구
  // 핵심 숫자 검사: 하나라도 이상하면 통째로 손상 처리(반쯤 고친 상태로 돌리지 않는다)
  const nums = [s.hero.level, s.hero.xp, s.stage.current, s.stage.best, s.stage.kills, s.cur.gold, s.cur.gems, s.cur.stones, s.savedAt, ...Object.values(s.mats)];
  if (!nums.every((n) => num(n) && n >= 0) || s.hero.level < 1 || s.stage.current < 1) return null;
  if (!Array.isArray(raw.seenItems)) s.seenItems = null;                    // 옛 저장: 새 게임 기본값이 아니라 migrateSeen이 '보유 전부 = 본 것'으로
  if (!WEAPON_PARTS.includes(s.weapon)) s.weapon = 'bow';                 // 저장 필드 검증(옛 저장 마이그레이션 우선순위에 씀)
  s.tutorial = sanitizeTutorial(raw.tutorial);                              // 튜토리얼 진행: 필드 없는 옛 저장 = 완료 처리(프롤로그·튜토리얼 다시 안 뜸)
  sanitize(s, base);
  syncWeapon(s);                                                           // 전투 방식은 장착 무기 아이템에서 다시 계산
  return s;
}

// 저장(성공 true). savedAt = 지금.
export function saveGame(state, storage = globalThis.localStorage, now = Date.now()) {
  if (blocked) return false;
  // 핵심 숫자가 NaN·무한이면 쓰지 않고 직전 정상 저장을 남긴다(다음 불러오기에서 세이브가 통째로 손상 처리되는 것 방지)
  if (![state.hero.level, state.hero.xp, state.stage.current, state.cur.gold, state.cur.gems, state.cur.stones, state.killRate].every(num)) { console.warn('[save] 비정상 숫자, 저장 건너뜀'); return false; }
  state.lastSeen = Math.max(state.lastSeen || 0, now);                      // 줄어들지 않는 시각(시계 되돌리기 방어)
  state.savedAt = state.lastSeen;
  try { storage.setItem(SAVE.key, serialize(state)); return true; } catch (e) { console.warn('[save] 저장 실패', e); return false; }
}

// 불러오기 → { state, status }. status: 'new'(저장 없음) | 'ok' | 'corrupt'(원문을 corruptKey에 보관하고 새 게임).
export function loadGame(storage = globalThis.localStorage) {
  let text = null;
  try { text = storage.getItem(SAVE.key); } catch { /* 저장소 접근 불가 → 새 게임 */ }
  if (text == null) return { state: newState(), status: 'new' };
  const state = deserialize(text);
  if (state) return { state, status: 'ok' };
  try { storage.setItem(SAVE.corruptKey, text); storage.removeItem(SAVE.key); } catch { /* 보관 실패는 무시 */ }
  return { state: newState(), status: 'corrupt' };
}

// 숨김·종료 때 저장하도록 이벤트 연결(main.js가 1번 부른다).
export function hookSaveEvents(state) {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveGame(state); });
  addEventListener('pagehide', () => saveGame(state));
}

// ---- ?dev 전용 ----
export function devResetSave(storage = globalThis.localStorage) {          // 저장·손상 보관을 지우고 새로고침(이후 저장은 막는다)
  blocked = true; storage.removeItem(SAVE.key); storage.removeItem(SAVE.corruptKey); location.reload();
}
export function devBackdate(state, ms, storage = globalThis.localStorage) { // savedAt을 ms만큼 과거로 저장하고 새로고침
  blocked = false; state.lastSeen = Date.now() - ms; state.savedAt = state.lastSeen; storage.setItem(SAVE.key, serialize(state)); blocked = true; location.reload();
}
