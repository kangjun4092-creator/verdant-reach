// i18n.js — 화면에 보이는 한글 이름·문구 표(한 곳). 코드의 영문 id(저장 키·에셋 id)는 그대로 두고, 화면에 낼 때만 여기서 바꾼다. (SPEC 13장 3항, ROADMAP 7단계)
// ✏️ 수정 포인트: 아래 KO 표의 문자열 전부. 이름을 바꿔도 저장 호환에는 영향 없다(저장은 영문 id만 쓴다).
// 가정: 장비 이름은 design/export/items6-README.md의 6등급 한글 표(D C B A S SS, C·A 신규). 등급 → 칸 = ITEM_CELL([0,1,2,3,4,5,5]) — SS·SSS만 같은 이름이고 등급 글자로 구분.
// 가정: 새로 지은 이름(스킬·펫·몬스터·보스·챕터·재료)은 영문 원래 뜻을 살렸고 상용 게임 고유명사를 피했다(검색 대조는 미실시 = 미확인). 캐릭터 Rine은 "리네"(12/05 이름 충돌 대응: 리나 → 리네, docs/NAMES-CHECK.md). 영문 표시명 교체(id 유지): Cinderpaw→Sootfoot, Hawkeye Focus→Falcon Sight, star_fall→Shooting Stars, Moss→Mossy, Wildheart Frenzy→Feral Rush.
// 한계: 숫자·등급 글자(D~SSS)·K/M/B 약어·단축키 글자·"Lv."는 그대로 둔다.
import { ITEM_TIER, ITEM_CELL, STAT_CAP } from './data.js';

export const KO = {
  parts: { weapon: '무기', bow: '활', dagger: '단검', greatsword: '대검', armor: '갑옷', boots: '신발', ring: '반지', necklace: '목걸이' },
  items: {                                                          // 슬롯 → 외형 칸 0~5 이름 = D C B A S SS(SSS도 SS 이름), items6-README 표
    bow: ['새순 활', '청동띠 참나무 활', '은엽 활', '금테 은활', '황금 가지 활', '세계수 활'],
    dagger: ['가시 단검', '청동날밑 사냥칼', '은송곳니 단검', '금잎 은단도', '황금 덩굴 단검', '새벽잎 단검'],
    greatsword: ['투박한 쇠 대검', '청동띠 통나무 대검', '은잎 장대검', '금테 은날 대검', '황금 뿌리 대검', '세계수 뿌리 대검'],   // 12/05 대검(신규 이름)
    armor: ['덧댄 가죽 조끼', '청동징 가죽갑', '은비늘 흉갑', '금테 은판갑', '금잎 흉갑', '세계수 껍질 갑주'],
    boots: ['풀발 장화', '청동고리 순찰화', '은코 장화', '금지느러미 은정강 장화', '금깃 장화', '바람결 장화'],
    ring: ['덩굴 반지', '청동테 잎눈 반지', '은이슬 반지', '금잎 물빛 반지', '금꽃잎 반지', '별씨앗 반지'],
    necklace: ['도토리 부적', '청동 새싹패', '은잎 펜던트', '금테 물빛 로켓', '해꽃 메달', '세계수 눈물'],
  },
  skills: {
    briar_volley: '가시덤불 연사', thorn_pierce: '가시 관통', gale_rain: '돌풍의 비', hawkeye: '매의 눈',
    fern_flurry: '고사리 난무', shadestep: '그늘 걸음', bramble_whirl: '가시덩굴 회오리', wildheart: '야성의 심장',
    keen_fletching: '날선 깃살', mossweave: '이끼 엮은 가죽',
    // 10A(docs/BENCHMARK-CONTENT.md 4절 ① 표의 한글 이름)
    fork_shot: '갈래살', homing_arrow: '길잡이 화살', dew_burst: '이슬 폭죽', vine_net: '덩굴 그물', star_fall: '별똥 낙하', echo_draw: '메아리 시위', grove_wisp: '숲지기 정령',
    dew_slash: '이슬 베기', venom_leaf: '독잎 찌르기', boomerang_scythe: '회전 낫', moon_cut: '달그림자 처형', gale_step: '질풍 걸음', mist_twin: '안개 분신', storm_eye: '폭풍 소용돌이',
    hawk_breath: '매의 숨결', moss_step: '이끼 발걸음', weak_sight: '약점 간파', thin_out: '솎아내기', steady_breath: '숨돌림',
    // 대검(12/05, 디자인팀 제안 이름 그대로)
    heavy_cleave: '묵직한 베기', earth_rend: '대지 가르기', whirlwind_blade: '회오리 칼날', iron_stance: '철벽 자세', forest_judgment: '숲의 심판', titan_grip: '거인의 손아귀', bark_skin: '껍질 피부',
  },
  // 스킬 탭·슬롯·합성 문구(10A)
  sk: {
    slots: (wp) => `${wp} 스킬 슬롯`, slotHint: '장착한 무기 종류의 스킬만 슬롯에 넣을 수 있어요 · 버튼 1~4 = 슬롯 순서 · 패시브는 보유만으로 항상 적용',
    empty: '비어 있음', equip: '장착', unequip: '해제', equipped: '장착중', levelUp: '레벨업', list: (wp, n, m) => `${wp} 스킬 (보유 ${n}/${m})`,
    passives: '패시브 (보유 시 항상 적용)', synth: '합성 (sss 카드 만들기)', synthGo: '합성', synthHint: '같은 무기군 하위 스킬 카드 3종을 모아 sss 카드 1장을 만듭니다 (여분 카드 소모)',
    locked: '미보유 — 소환이나 합성으로 얻음', slotN: (i) => `슬롯 ${i}`, emptyCast: '빈 슬롯 — 스킬 탭(K)에서 장착', synthDone: (n) => `합성 성공: ${n} 카드 +1`, cd: (s) => `쿨 ${s}초`,
    probs: '스킬별 확률 (현재 소환 레벨)', cards: '카드', unlock: '해금',
    tabs: { bow: '활', dagger: '단검', greatsword: '대검', passive: '패시브' }, gradeF: (g) => `등급: ${g || '전체'}`, ownOnly: '보유만', all: '전체',
    pickHint: '슬롯 → 스킬 = 장착·교체 · 슬롯 → 슬롯 = 자리 바꾸기', slotPicked: (i) => `슬롯 ${i} 선택됨 — 아래 스킬을 누르면 장착`,
    otherWeapon: (wp) => `${wp} 장착 시 사용`, nowWeapon: '지금 무기', placed: (n, i) => `${n} → 슬롯 ${i}`, swapped: (a, b) => `슬롯 ${a} ↔ 슬롯 ${b}`,
    noSkill: '이 조건의 스킬 없음', pickOne: '스킬을 눌러 상세 보기', passiveSlot: '패시브는 보유만으로 항상 적용',
  },
  optStat: { atkPct: '공격', hpPct: 'HP', crit: '치명률', critDmg: '치명 피해', cdr: '스킬 쿨', drop: '드랍·골드' },   // 장비 옵션 6종(12/05 백로그 6)
  setStat: { atkPct: '공격', hpPct: 'HP', crit: '치명률', critDmg: '치명 피해', cdr: '스킬 쿨', drop: '장비 드랍' },   // 장비 세트 보너스 이름(12/05). cdr은 '-' 표시
  inv: {                                                            // 장비 탭(아이템창 방식 인벤토리)
    cats: { all: '전체', weapon: '무기', armor: '갑옷', boots: '신발', acc: '악세' }, groups: { weapon: '무기', gear: '방어구', acc: '악세' }, sorts: { grade: '등급순', level: '강화순', new: '신규순' },
    equipped: '장착', isNew: 'N', empty: '보유한 장비 없음', pickOne: '칸을 눌러 상세 보기 · 다시 누르면 닫기', unequip: '해제', weaponOnlySwap: '무기는 교체만',
  },
  pets: {
    pip: '불씨꼬리', bolt: '물방울 도마', moss: '이끼거북', cinderpaw: '잿불발',
    puddlepup: '첨벙이', thistlehog: '엉겅퀴 고슴', flarefinch: '불꽃 방울새', tidewhisker: '물결 수염',
    clovelamb: '클로버양', coalcub: '숯곰이', bobbleseal: '동글물범', mossfawn: '이끼사슴',   // 12/05 추가(CONTENT-ADD.md 4절)
  },
  mons: {                                                           // 키 = 몬스터 에셋 id에서 'mon_'을 뺀 것
    puffcap: '솜갓버섯', burrbit: '까끌토끼', cindertot: '불씨동이', ashwing: '잿날개', twiglet: '잔가지',
    barkbeetle: '껍질딱정이', glubby: '꾸르륵이', reedsnap: '갈대집게', murkshroom: '어스름버섯', duskmoth: '땅거미나방',
    budsnail: '꽃봉달팽이', slagmole: '쇳물두더지', pinecurl: '솔방울굴리', lilytoad: '연잎두꺼비', glintcrab: '수정집게', runepebble: '룬조약돌',   // 12/05 추가(CONTENT-ADD.md 2절)
  },
  bosses: { boss_mossback: '이끼등 골렘', boss_ember: '잿불 비룡', boss_treant: '빈속 나무거인', boss_serpent: '물유리 대뱀', boss_gloomcap: '어둠갓 왕',
    boss_runemane: '룬갈기 수호수', boss_rimetusk: '서리엄니' },   // 12/05 대보스 변형(data.js BOSS_ALT)
  chapters: ['새싹 들판', '잿불 골짜기', '고목 숲', '밀물 늪', '어스름 동굴'],
  mats: { fire: '불씨 조각', water: '물결 진주', grass: '잎사귀 인장' },
  avatars: { rina: '리네', fenn: '들바람', sol: '볕결', kite: '하늘매', noir: '달그늘', aurel: '금빛별', brin: '은털', ivo: '붉은깃', verra: '단풍관' },
  avatarStat: { move: '이동 속도', aspd: '공격 속도', bossDmg: '보스 피해', dodge: '회피', crit: '치명률', critDmg: '치명 피해', atkPct: '공격력', skillDmg: '스킬 피해', hpPct: '최대 HP' },
  ui: {
    stage: (n) => `스테이지 ${n}`, chapter: (n, name) => `${n}장 · ${name}`, ancient: '태고의 ', second: ' II',
    gold: '골드', gem: '젬', stone: '강화석', runeShard: '룬 조각', matHint: '속성 재료·장비는 몬스터 처치 시 드랍(정예·보스일수록 많음)', levelUp: '레벨 업!', miss: '빗나감', lock: '잠김', on: '켜짐', off: '꺼짐',
    boss: '보스', atk: '공격력', hp: '체력', isNew: '신규',
    enhFail: '강화 실패 — 레벨 유지, 재료 일부만 소모', skFail: '레벨업 실패 — 레벨 유지, 카드 일부만 소모', mergeFail: (n) => `합성 실패 — ${n}개만 소모(결과 없음)`, rateTable: '확률표',
    repeat: '반복 사냥', autoProgress: '자동 진행', stageSelect: '스테이지 선택', bossChallenge: '보스 도전', inProgress: '진행 중',kills: (k, n) => `처치 ${k}/${n}`, bossReady: '보스 도전 가능',
    block: (n, mon) => `구간 ${n} · ${mon} 서식지`, elite: '정예 ', exec: '처형!',
    pity: '천장', pityLeft: (g, n) => (n <= 1 ? `다음 소환 ${g} 이상 보장` : `${g} 이상 보장까지 ${n}회`),
  },
  missions: {                                                       // id → 문구({n} = 목표 수)
    kill: '몬스터 {n}마리 처치', stage: '스테이지 {n}회 클리어', boss: '보스 {n}회 처치', summon: '소환 {n}회', enhance: '장비 강화 {n}회',
    skillup: '스킬 레벨업 {n}회', loot: '장비 {n}개 줍기', levelup: '영웅 레벨업 {n}회', crit: '치명타 {n}회', gold: '골드 {n} 획득',
  },
};

export const itemCell = (g) => ITEM_CELL[g] ?? 0;                                   // 등급 인덱스 → items6_* 칸(6단계 외형)
export const itemTier = (g) => ITEM_TIER[g] ?? 0;                                   // 옛 4단계 items_* 칸(새 시트가 없을 때 폴백)
export const itemNameKo = (part, g) => KO.items[part]?.[itemCell(g)] ?? part;
export const skillName = (id) => KO.skills[id] ?? id;
export const petName = (id) => KO.pets[id] ?? id;
export const monName = (assetId) => KO.mons[String(assetId).replace(/^mon_/, '')] ?? assetId;
export const monLabel = (assetId, elite = false) => (elite ? KO.ui.elite : '') + monName(assetId);   // 머리 위 이름표(엘리트 = "정예 " 접두)
export const bossName = (id) => KO.bosses[id] ?? id;
export const chapterName = (i) => KO.chapters[i] ?? '';
export const matName = (el) => KO.mats[el] ?? el;
export const avatarName = (id) => KO.avatars[id] ?? id;
// 스킬 효과 설명(스킬 탭). sk = data.js SKILLS 항목, m = 레벨 배율(skillMult), L = 레벨(패시브는 레벨 × 값).
export function skillDesc(sk, m, L) {
  const pct = (v) => Math.round(v * 100) + '%';
  switch (sk.kind) {
    case 'multi': return sk.fan ? `부채꼴 ${sk.hits}발(휘어 감), 각 공격 ${pct(sk.mult * m)}` : `${sk.hits}연타, 각 공격 ${pct(sk.mult * m)}`;
    case 'pierce': return `관통, 공격 ${pct(sk.mult * m)}`;
    case 'rain': return sk.points === 1 ? `대상 발밑 반경 ${sk.radius} 강타(${sk.hitDelay}초 뒤), 공격 ${pct(sk.mult * m)}` : sk.points ? `무작위 ${sk.points}지점 낙하, 지점마다 공격 ${pct(sk.mult * m)}` : `${sk.dur}초간 ${sk.ticks}회, 각 공격 ${pct(sk.mult * m)}`;
    case 'buff': return sk.stat === 'guard' ? `${sk.dur}초간 받는 피해 -${pct(Math.min(STAT_CAP.guard, sk.val * m))}` : sk.stat === 'echo' ? `${sk.dur}초간 평타 2연발(추가 타격 ${pct(sk.val * m)})` : sk.stats ? `${sk.dur}초간 이동 속도 +${pct(sk.stats.move * m)} · 회피 +${pct(sk.stats.dodge * m)}` : `${sk.dur}초간 ${sk.stat === 'atk' ? '공격' : '공격 속도'} +${pct(sk.val * m)}`;
    case 'blink': return sk.exec ? `HP 가장 낮은 적에게 이동 후 공격 ${pct(sk.mult * m)}, HP ${pct(sk.exec.hp)} 이하면 ${sk.exec.mult}배` : `순간이동 후 공격 ${pct(sk.mult * m)}`;
    case 'spin': return sk.arc ? `전방 부채꼴 베기 공격 ${pct(sk.mult * m)}` : `주변 회전 베기 공격 ${pct(sk.mult * m)}`;
    case 'homing': return `유도 화살 ${sk.hits}발, 각 공격 ${pct(sk.mult * m)}`;
    case 'impact': return `착탄 시 반경 ${sk.radius} 폭발, 공격 ${pct(sk.mult * m)}`;
    case 'zone': return `${sk.dur}초 장판(반경 ${sk.radius}), 초당 공격 ${pct(sk.dps * m)}${sk.slow ? `, 이동 속도 -${pct(sk.slow)}` : ''}${sk.pull ? ', 적 끌어당김' : ''}`;
    case 'dot': return `공격 ${pct(sk.mult * m)} + ${sk.dur}초간 중독 총 ${pct(sk.dot * m)}`;
    case 'boomerang': return `낫이 나갔다 돌아오며 2회 타격, 각 공격 ${pct(sk.mult * m)}`;
    case 'summon': return sk.twin ? `분신 ${sk.count}체 ${sk.dur}초, 각 평타 ${pct(sk.mult * m)}` : `정령 ${sk.dur}초 자동 사격, 평타 ${pct(sk.mult * m)}`;
    default: return `${sk.desc} ${sk.stat === 'cdr' ? '-' : '+'}${sk.pt ? (sk.val * L).toFixed(1) + '%p' : (sk.val * L * 100).toFixed(1) + '%'}`;   // 패시브: 레벨 × 값
  }
}

// ---- 숫자 표시(화면 공용: HUD·패널·부유 텍스트 +nG). ui.js가 다시 내보낸다(stage.js 등 DOM 없는 모듈도 쓰려고 여기 둔다) ----
// 큰 수: 1000 미만 정수, 이상은 유효숫자 3자리 + K M B T aa ab ... (SPEC 4-8)
const SUFFIX = ['', 'K', 'M', 'B', 'T'];
export function formatNum(n) {
  if (n === Infinity) return '∞';
  if (!isFinite(n) || n < 0) return '0';
  if (n < 1000) return String(Math.floor(n));
  let k = Math.min(Math.floor(Math.log10(n) / 3), 5 + 26 * 26 - 1);
  let v = n / Math.pow(1000, k);
  if (Number(v.toPrecision(3)) >= 1000) { v /= 1000; k++; }              // 999.9K → 1.00M
  const suf = k < 5 ? SUFFIX[k] : String.fromCharCode(97 + Math.floor((k - 5) / 26)) + String.fromCharCode(97 + ((k - 5) % 26));
  return v.toPrecision(3) + suf;
}
// 경험치 퍼센트 문자열(영웅 XP 바 'xx.x%', 소환 레벨 'xx%' 공용). 내림이라 가득 차기 전에는 100%가 되지 않는다. need ≤ 0·잘못된 값 = 0%.
export function pctText(xp, need, digits = 1) {
  const r = need > 0 && Number.isFinite(xp) ? Math.min(1, Math.max(0, xp / need)) : 0, m = Math.pow(10, digits);
  return (Math.floor(r * 100 * m) / m).toFixed(digits) + '%';
}
