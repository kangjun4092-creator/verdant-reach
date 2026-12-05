// state.js — 저장 대상 state와 저장 안 하는 world를 새로 만든다. (SPEC 2장)
// 한계: 저장·불러오기는 save.js. devGrant는 URL ?dev 이면서 새 게임일 때만 main.js가 부른다(저장을 불러온 뒤 또 지급하지 않는다).
import { HERO_ZONE, HERO, SKILLS } from './data.js';
import { newAnim } from './anim.js';
import { newAmbient } from './mapgen.js';
import { rollOptions, parseKey } from './items.js';
import { newMissions } from './missions.js';
import { newAvatars } from './avatars.js';
import { newTutorial } from './tutorial.js';
import { newRunes } from './skills.js';
import { newExchange } from './exchange.js';
import { newVault } from './vault.js';

export function newState() {
  return {
    v: 1, savedAt: 0, lastSeen: 0,   // lastSeen = 줄어들지 않는 마지막 시각(오프라인 경과 기준)
    hero: { level: 1, xp: 0 },
    stage: { current: 1, best: 1, kills: 0, bossRetry: false, inBoss: false },
    cur: { gold: 0, gems: 300, stones: 0 },          // ✏️ 수정 포인트: 시작 젬
    mats: { fire: 0, water: 0, grass: 0 },           // 펫 레벨업 속성 재료
    weapon: 'bow',                                   // 전투 방식 = 장착 무기 아이템 종류(items.js syncWeapon이 equipped.weapon에서 다시 계산). 저장 호환용으로 필드 유지
    autoBoss: true,                                  // 가정: 기본 ON(기존 동작 유지). 보스 직전 10처치 시 자동 도전
    autoRetreat: true,                               // 12/05: 같은 스테이지 연속 사망(data.js DEATH.streak) 시 한 단계 아래 반복 사냥으로 자동 후퇴(설정에서 끔)
    showDmg: true,                                   // 12/05 설정: 피해 숫자 표시(끄면 획득 글자만)
    items: { bow_D_1: { count: 1, level: 1, opts: [] }, dagger_D_1: { count: 1, level: 1, opts: [] } },   // 가정: 시작 단검은 보유 목록에(무기 칸 교체로 단검 모드 체험)
    seenItems: ['bow_D_1', 'dagger_D_1'],             // 장비 '신규' 표시: 칸을 눌러 본(또는 시작부터 있던) 장비 키 목록. 여기 없는 보유 키 = 신규(ui.js). 저장됨
    equipped: { weapon: 'bow_D_1', armor: null, boots: null, ring: null, necklace: null },   // 5칸(data.js SLOTS). 무기 칸 = 활 또는 단검 아이템 하나
    skills: { briar_volley: { level: 1, cards: 0 }, fern_flurry: { level: 1, cards: 0 }, heavy_cleave: { level: 1, cards: 0 } }, // 보유한 것만(무기 종류마다 시작 스킬 1개, 대검 = 묵직한 베기 12/05)
    // skillSlots: { bow: [id|null ×5], dagger: [...] } — 없으면(새 게임·옛 저장) 자동 배치(skills.js slotsOf). 스킬 탭에서 장착·해제하면 그 무기 배치가 생긴다.
    pets: { pip: { level: 1, count: 0 } }, petEquipped: 'pip',   // count = 레벨업에 쓰는 중복 장수
    summon: { equip: { level: 1, xp: 0 }, skill: { level: 1, xp: 0 }, pet: { level: 1, xp: 0 }, avatar: { level: 1, xp: 0 } },
    killRate: 0.2,
    avatars: newAvatars(),                                       // 아바타 { owned {id: {level, shards}}, selected } (avatars.js). 옛 저장은 리네만 보유·선택
    missions: newMissions(),                                     // 일일 미션 { day 'YYYY-MM-DD', prog {id: n}, claimed {id: true} } (missions.js). day ''이면 첫 판정 때 오늘로 시작
    exchange: newExchange(),                                     // 골드→강화석 교환 오늘 사용량 { day, n } (exchange.js)
    vault: newVault(),                                           // 보물 던전 입장권·기록 { day, tickets, bonus, runs, best } (vault.js, 12/05). 옛 저장 = 빈 값 → 첫 접속에 오늘 3장
    runes: newRunes(),                                           // 스킬 룬 { shards 조각, owned {종류: 개수}, eq {스킬 id: 종류} } (skills.js, 12/05 백로그 6). 옛 저장 = 빈 값
    tutorial: newTutorial(),                                     // 튜토리얼 진행 { step, done, gift } (tutorial.js). 옛 저장은 완료로(save.js)
  };
}

// ?dev 쿼리 해석(순수, F1): best=N(정수 1 이상)이면 그 최고 스테이지로 시작, 없거나 잘못되면 1(정상 새 게임 = 스테이지 1 진행 모드).
// ✏️ 수정 포인트: ?dev&reset&best=80 = 최고 80·현재 1(스테이지 1 반복 사냥 시험용). 가정: 상한 9999(오타로 거대한 값 방지).
export function devBest(search) {
  const v = new URLSearchParams(search).get('best'), n = Math.floor(Number(v));
  return v != null && Number.isFinite(n) && n >= 1 ? Math.min(n, 9999) : 1;
}
// 개발용 치트(?dev): 강화·합성·스킬 레벨업을 시험할 재화·아이템·카드를 지급한다. best = devBest 값(기본 1 → 시작 상태 그대로, 진행 모드).
export function devGrant(state, best = 1) {
  state.cur.gold += 100000; state.cur.stones += 5000; state.cur.gems += 5000;
  state.mats.fire += 500; state.mats.water += 500; state.mats.grass += 500; state.stage.best = Math.max(state.stage.best, best); // 소환·펫 레벨업 재료. 현재 스테이지는 그대로(best > 1이면 스테이지 1 반복 사냥으로 시작)
  const add = (key, n) => { state.items[key] = state.items[key] || { count: 0, level: 1, opts: rollOptions(parseKey(key).g, Math.random, 'summon') }; state.items[key].count += n; };
  add('bow_D_1', 4); add('greatsword_D_1', 1); add('armor_D_1', 4); add('boots_C_1', 4); add('ring_B_1', 1); add('necklace_A_1', 1);   // 합성(4개)·장착·옵션 시험용
  state.runes.shards += 25; for (const r of ['power', 'extra', 'area', 'pierce']) state.runes.owned[r] = (state.runes.owned[r] || 0) + 1;   // 룬 시험용(12/05)
  for (const id of Object.keys(SKILLS))                                  // 10A 포함 전 스킬 보유 + 카드 20장(레벨업·합성 3/5/5 시험용). 슬롯은 자동 배치(등급 낮은 순 4개)
    { state.skills[id] = state.skills[id] || { level: 1, cards: 0 }; state.skills[id].cards += 20; }
}

export function newWorld() {
  return {
    t: 0,
    hero: { x: (HERO_ZONE.x0 + HERO_ZONE.x1) / 2, y: (HERO_ZONE.y0 + HERO_ZONE.y1) / 2, hp: HERO.hp, maxHp: 0, atkTimer: 0, flash: 0, lunge: 0, dx: 0, dy: 1, face: 1, moving: false, kiting: false, fdir: null, retreatT: 0, retreatCd: 0, strafeT: 0, strafeSide: 1, anim: newAnim(), dead: false, deadTimer: 0 },
    monsters: [], boss: null, projectiles: [], drops: [], texts: [], buffs: [], fx: [], telegraphs: [], timers: [], particles: [], sheets: [], amb: newAmbient(), shake: null, edge: null, trail: null,
    zones: [], summons: [],                            // 10A: 지속 장판(덩굴 그물·폭풍 소용돌이)·소환체(정령·분신). 상한 data.js SKILL_LIMITS
    pet: { x: (HERO_ZONE.x0 + HERO_ZONE.x1) / 2 - 30, y: (HERO_ZONE.y0 + HERO_ZONE.y1) / 2 + 10 },
    intro: null, banner: null, banners: [], flash: null, mapFade: null, summonFx: null,   // 보스 경고·배너·흰 플래시·스테이지 전환 페이드·소환 연출(overlay.js)
    wfx: { parts: [], acc: 0, trail: [], flash: 0, dots: [], shockT: 0, setLast: null, sacc: 0, pendingLv: null },   // 무기 강화 이펙트(effects.js stepWeaponFx): 입자·생성 누적·공격 잔상 점·강화 성공 번쩍임 남은 초 + 도트 입자·충격파 타이머·세트 직전 상태·세트 입자 누적·미룬 레벨업 연출
    cooldowns: {}, spawnTimer: 0, killTimes: [], killStart: null,
    stats: { t: 0, shots: 0, farShots: 0, arrowHit: 0, arrowMiss: 0, arrowLost: 0, monAtk: 0, closeT: 0 },   // 측정용 누적(시뮬·테스트 보고: 사격 거리·화살 명중·근접 피격). 저장 안 함
  };
}
