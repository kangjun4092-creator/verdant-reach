// hero.js — 영웅 레벨·경험치와 최종 능력치 합산. (SPEC 4-2)
// 아바타 보유 효과(E3): atkPct는 공격 %에, hpPct(12/05 은털)는 최대 HP %에, move는 걷기 속도(speed)에 곱하고, dodge(피격 회피)·bossDmg(보스 피해)·skillDmg(스킬 피해)는 그대로 넘겨 combat.js가 쓴다.
// 한계: 레벨 + 장착 장비(옵션 포함) + 패시브 + 장착 펫 + 아바타 보유 효과(보유한 전부, avatars.js) + 버프를 합산한다.
import { HERO, STAT_CAP, GREATSWORD } from './data.js';
import { equipStats } from './items.js';
import { passiveStats, totalCdr } from './skills.js';
import { petBuff } from './pets.js';
import { bumpMission } from './missions.js';
import { avatarStats } from './avatars.js';

// L → L+1 필요 XP (SPEC 4-2 표)
export function xpNeed(L) {
  if (L === 1) return 75;
  if (L <= 7) return 90;
  if (L <= 38) return 100 + 10 * (L - 8);
  if (L <= 49) return 400 + 50 * (L - 38);
  if (L === 50) return 1010;
  if (L <= 99) return 1010 + 20 * (L - 50);
  if (L === 100) return 2324;
  let v = 2324;                                      // 101~: 직전 × 1.02 반올림
  for (let i = 101; i <= L; i++) v = Math.round(v * 1.02);
  return v;
}

// XP를 더하고 레벨업 처리(여러 레벨 가능, 남은 XP 이월). 레벨업마다 젬 +50. 오른 레벨 수를 돌려준다.
export function addXp(state, n) {
  const h = state.hero;
  let up = 0;
  h.xp += n;
  while (h.xp >= xpNeed(h.level)) { h.xp -= xpNeed(h.level); h.level++; up++; state.cur.gems += HERO.gemPerLevel; }
  bumpMission(state, 'levelup', up);                                     // 오프라인 보상 레벨업도 센다
  return up;
}

// 최종 능력치 = (기본 + 장비) × (1 + %합). 버프(world.buffs): atk 공격 %, aspd 공격 속도 %, move 이동 %, dodge 회피, echo 평타 추가 타격 배수(메아리 시위). 버프 하나가 여러 스탯이면 b.stats {키: 값}.
// 10A 패시브: critDmg(%p)·dodge·bossDmg·monDmg(보스 아닌 몬스터 피해)·cdr(쿨 감소, skills.js skillCd). 회피 합계는 STAT_CAP.dodge로 자른다.
export function heroStats(state, world) {
  const L = state.hero.level, eq = equipStats(state), ps = passiveStats(state), pb = petBuff(state), av = avatarStats(state.avatars);
  const b = { atk: 0, aspd: 0, move: 0, dodge: 0, echo: 0, guard: 0 };
  for (const x of world.buffs) { const st = x.stats || { [x.stat]: x.val }; for (const k in st) if (k in b) b[k] += st[k]; }
  return {
    atk: (HERO.atk * Math.pow(HERO.atkG, L - 1) + eq.atk) * (1 + eq.atkPct + pb.atkPct + av.atkPct + ps.atkPct + b.atk),
    maxHp: (HERO.hp * Math.pow(HERO.hpG, L - 1) + eq.hp) * (1 + eq.hpPct + ps.hpPct + pb.hpPct + av.hpPct),
    acc: HERO.accBase + HERO.accPerLv * L,
    crit: HERO.crit + eq.crit + ps.crit + pb.crit + av.crit, critDmg: HERO.critDmg + eq.critDmg + pb.critDmg + av.critDmg + ps.critDmg, speed: HERO.speed * (1 + av.move + b.move) * (state.weapon === 'greatsword' ? GREATSWORD.speedMul : 1), aspd: av.aspd + b.aspd,
    dodge: Math.min(STAT_CAP.dodge, av.dodge + ps.dodge + b.dodge), bossDmg: av.bossDmg + ps.bossDmg, monDmg: ps.monDmg, skillDmg: av.skillDmg, cdr: totalCdr(state), echo: b.echo, guard: Math.min(STAT_CAP.guard, ps.guard + b.guard),
  };
}

// 영웅 현재 HP를 최대 HP에 맞춘다: 처음(maxHp 0)은 가득, 최대 HP가 바뀌면 비율 유지(장비·펫·레벨업으로 늘면 현재 HP도 같이 늘어난다).
export function syncHeroHp(state, world) {
  const h = world.hero, mh = heroStats(state, world).maxHp;
  if (!h.maxHp) h.hp = mh;
  else if (h.maxHp !== mh && !h.dead) h.hp = Math.min(mh, h.hp * (mh / h.maxHp));
  h.maxHp = mh;
}
