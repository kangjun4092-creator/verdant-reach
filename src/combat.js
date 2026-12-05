// combat.js — 자동 이동·타게팅·기본 공격·명중/치명·피해, 스킬, 무기 교체(장착 무기 종류 = 전투 방식, 스왑 버튼 없음), 무기 강화 이펙트 진행, 몬스터·보스 행동, Rine 사망. (SPEC 5장)
// 한계: 시전 시트(rina_cast_*)가 manifest에 있으면 스킬은 시전 동작 후 CAST.hit초 뒤에 피해·이펙트가 나온다(없으면 즉시, 경고 1회). 피격 넉백·화면 흔들림은 feel.js 규칙. 스킬은 현재 무기 종류의 장착 슬롯(skills.js slotsOf)에 있는 것만 발동(castSkill 검사). thorn_pierce 관통 판정은 화면 끝까지지만 그림은 시트 크기(96px)만 그린다. Rine는 HERO_ZONE(필드 중앙~하단) 안에서만 움직인다(활: 위험 거리 안이면 물러나며 쏨, 단검: 달려가 베고 사이사이 스텝 — moveHero, 순수 계산은 move.js). 보스 내려찍기 예고 원은 단검 모드만 피한다(활은 거리 유지로 닿지 않음). 기본 공격은 공격 시트 길이의 절반 시점(프레임 중간)에 명중 판정·투사체가 나간다(스킬 타격은 그대로 즉시/기존 타이머). 필드 고정(카메라 없음), 개체끼리 밀어내기 없음, 보스는 Rine 쪽으로 stopDist(단검 모드는 stopDistMelee)까지 걸어 들어온 뒤 제자리에서 패턴만 쓴다(근접 공격 없음). 몬스터·보스 공격은 공격 시트(<id>_atk)가 있으면 ACTOR_ANIM의 타격 프레임에 피해·예고 원·탄환이 나온다(없으면 즉시, startAtk).
// 10A 새 효과 종류(kind): homing 유도탄, impact 착탄 폭발, zone 지속 장판(감속·견인), dot 중독, boomerang 왕복 투사체, summon 소환체(정령)·분신. 기존 kind 변형: multi+fan(부채꼴), rain+points(무작위 지점 낙하), spin+arc(전방 부채꼴), blink+pick:'low'+exec(처형), buff+stats(여러 스탯)·echo(평타 2연발).
//   장판 world.zones·소환체 world.summons·영웅 투사체는 SKILL_LIMITS 상한(넘으면 오래된 것부터 제거). 순수 계산은 skills.js(steerAngle·inBlast·inArc·zoneSlow·zonePull·stepDot·boomerangPoint·summonShots·pushCapped).
//   스킬 슬롯 = 장착 무기 종류의 5칸 배치(skills.js slotsOf). 쿨타임 = 표 쿨 × (1 - 숨돌림 쿨 감소). 피해 계수: 스킬 ×(1+skillDmg), 보스 ×(1+bossDmg), 보스 아닌 몬스터(정예 포함) ×(1+monDmg).
// 가정: 소환체·분신은 무기 종류가 바뀌면 사라진다(분신은 단검 몸+무기 레이어 복제라서). 보스는 감속·견인 면역. 중독은 명중·치명 판정 없이 고정 피해(걸 때 계산), 다시 걸면 갱신(중첩 없음).
// 가정: 유도 화살 대상이 죽으면 가장 가까운 적으로 다시 향하고(명중 결과는 쏠 때 굴린 값), 3초 안에 못 맞히면 사라진다.
import { KITE_SPEED, HIT, DAGGER_GUARD, GREATSWORD, STAT_CAP } from './data.js';
import { W, HERO_ZONE, HERO, MON, BOSS, WEAPONS, SKILLS, RAGE_FX_GAP, FX_SHEET, SPR, DASH_SPEED, STRAFE, RETREAT, IDLE_RETURN, CAST, SHAKE, SIZE, SKILL_FX, WEAPON_ENHANCE_FX, SKILL_LIMITS, SKILL_GRADES } from './data.js';
import { runeOf, runeSkill } from './skills.js';
import { slotsOf, skillCd, pushCapped, steerAngle, homingTurn, inBlast, inArc, zoneSlow, zonePull, dotPerTick, stepDot, boomerangPoint, boomerangPass, execMult, summonShots } from './skills.js';
import { monSize } from './actors.js';
import { animMeta, hasAsset, warnOnce } from './assets.js';
import { ACTOR_ANIM, BOSS_ALT, FIELD, RUNES } from './data.js';
import { hitSec } from './actors.js';
import { requestAnim, stepAnim, animSec, newAnim, animBusy } from './anim.js';
import { heroSheetOf, bowMuzzle, weaponPoint } from './layers.js';
import { dist, unit, footOf, clampTo, inDanger, fleeDir, kiteDir, approachStep, arcStep, wallSlide } from './move.js';
import { PANEL_ZONE, PANEL } from './data.js';
import { pushText, playFx, updateParticles, stepSheets, rageSheetId, slashRot, stepWeaponFx, upgradeFx, castTierFx } from './effects.js';
import { equip, enhance } from './items.js';
import { heroStats, syncHeroHp } from './hero.js';
import { killEnemy, onHeroDeath, reviveHero, chapterOf } from './stage.js';
import { vaultPush } from './vault.js';
import { startKnock, stepKnock, startShake, stepShake, castSheetId, skillShake, hurtShake, trailOn, castTier } from './feel.js';
import { stepAmbient } from './mapgen.js';
import { bumpMission } from './missions.js';
import { KO } from './i18n.js';
import { updateDrops } from './drops.js';

// 명중률 = clamp(acc/(acc+eva), 0.3, 0.95)
export const hitChance = (acc, eva) => Math.min(0.95, Math.max(0.3, acc / (acc + eva)));
// 피해 = 공격력 × 무기 배수 × 스킬 배수 × (치명이면 치명 피해/100), 정수 반올림(최소 1)
export const calcDamage = (atk, wMult, sMult, crit, critDmg) => Math.max(1, Math.round(atk * wMult * sMult * (crit ? critDmg / 100 : 1)));
export const skillMult = (L) => 1 + 0.1 * (L - 1);                       // 스킬 레벨 배율 (SPEC 4-5)
// 스킬 위력 = 단일 대상 배수 합(multi = hits×mult, rain = ticks×mult, 그 외 mult). 버프·패시브는 0(가동률 = 지속/쿨로 따로 본다). 쿨 표 점검(tests·sim)용.
// 한계: 범위(관통·비·회전)의 여러 대상 이득은 세지 않는다.
// 10A: zone = dur×dps×(1+util 제어 가치), dot = 즉시 + 중독 총합, boomerang = 2회, summon = 수 × 사격 횟수 × 배수, rain 변형 = points×mult.
export const skillPower = (id) => {
  const s = SKILLS[id]; if (!s || s.kind === 'buff' || s.kind === 'passive') return 0;
  if (s.kind === 'zone') return s.dur * s.dps * (1 + (s.util || 0));
  if (s.kind === 'dot') return s.mult + s.dot;
  if (s.kind === 'boomerang') return 2 * s.mult;
  if (s.kind === 'summon') return s.count * summonShots(s.dur, s.gap) * s.mult;
  return (s.hits || s.ticks || s.points || 1) * s.mult;
};

// 지금 아바타·무기의 시트 메타(애니 이름 → manifest 항목). 레이어(몸 시트)면 몸 시트 메타, 없으면 기존 통짜 시트(layers.js heroSheetOf가 경고 1회).
export function heroMeta(state, name) {
  return animMeta(heroSheetOf(state, name).id);
}
const enemies = (w) => (w.boss ? [w.boss] : w.monsters);
const STAT_FAR = 60;                                                      // 측정: 이 거리보다 먼 적에게 쏜 평타 = 원거리 사격(world.stats.farShots)
// 측정: 영웅 화살(폭발·왕복 제외) 결과 — 명중/빗나감(명중 굴림)/소실(대상이 사라져 닿지 못함)
const arrowStat = (world, p, what) => { if (!p.boom && p.kind !== 'boom' && world.stats) world.stats[what]++; };
// 활동 반경(12/05 QA 패널 가림): 오른쪽 탭 패널이 열려 있으면(world.panelOpen, ui.js setTab) 오른쪽 끝 x1을 PANEL_ZONE.x1까지 줄여 Rine·적이 패널 밖(왼쪽)에서 싸운다.
//   x1은 PANEL_ZONE.slide px/s로 미끄러지듯 바뀐다(순간 이동 없음). 닫으면 다시 넓어짐. world.zoneX1 = 지금 값(없으면 원래 HERO_ZONE).
export const zoneOf = (world) => (world?.vault ? world.vault.layout.zone : world && world.zoneX1 != null && world.zoneX1 < HERO_ZONE.x1 ? { ...HERO_ZONE, x1: world.zoneX1 } : HERO_ZONE);
export function stepZone(world, dt) {
  const want = world.panelOpen ? PANEL_ZONE.x1 : HERO_ZONE.x1, cur = world.zoneX1 ?? HERO_ZONE.x1;
  world.zoneX1 = cur < want ? Math.min(want, cur + PANEL_ZONE.slide * dt) : Math.max(want, cur - PANEL_ZONE.slide * dt);
}
export const clampField = (o, world = null) => clampTo(o, zoneOf(world));   // Rine 전용(활동 반경)
const nearest = (w, from) => enemies(w).reduce((b, m) => (!b || dist(from, m) < dist(from, b) ? m : b), null);
const pop = (w, x, y, txt, color) => pushText(w.texts, x, y, txt, color);   // 겹치면 위로 쌓기(effects.js pushText)

// 명중·치명을 지금 굴려 결과 객체로 만든다. (투사체는 도착 시 applyResult)
// 깨끗한 명중(hitChance)에 실패하면 '스침'(피해 × HIT.graze, 치명 없음) — 진짜 빗나감은 HIT.miss 확률만(기본 0).
function roll(st, target, wMult, sMult, rng) {
  if (rng() >= hitChance(st.acc, target.eva)) {
    if (HIT.miss > 0 && rng() < HIT.miss) return { miss: true };
    return { dmg: Math.max(1, Math.round(calcDamage(st.atk, wMult, sMult, false, st.critDmg) * HIT.graze)), crit: false, graze: true };
  }
  const crit = rng() < st.crit;
  return { dmg: calcDamage(st.atk, wMult, sMult, crit, st.critDmg), crit };
}
// 평타 화살 선도 조준(순수): 발사점 (mx, my), 속도 speed로 대상 조준점(t.x, t.y-20, 속도 t.vx·vy)에 닿는 예측 지점. 2번 반복 근사.
export function leadPoint(mx, my, t, speed) {
  const px = t.x, py = t.y - 20, vx = t.vx || 0, vy = t.vy || 0;
  let k = Math.hypot(px - mx, py - my) / speed;
  for (let i = 0; i < 2; i++) k = Math.hypot(px + vx * k - mx, py + vy * k - my) / speed;
  return { x: px + vx * k, y: py + vy * k };
}
// 대상 몸 판정 반경(그림 높이 × HIT.body) + HIT.radius
export const hitRadius = (t) => HIT.radius + (t.boss ? t.size || SIZE.boss : monSize(t)) * HIT.body;

function applyResult(state, world, target, res) {
  if (target.hp <= 0) return;
  if (res.miss) { pop(world, target.x, target.y - 44 * SPR, KO.ui.miss, '#A9B4C8'); return; }
  if (res.graze) { target.hp -= res.dmg; target.flash = 0.06; pop(world, target.x, target.y - 44 * SPR, String(res.dmg), '#A9B4C8'); if (target.hp <= 0) killEnemy(state, world, target); return; }   // 스침: 회색 숫자, 넉백·경직 없음
  target.hp -= res.dmg; target.flash = 0.1; if (!target.boss) target.stun = MON.stun;   // 피격 경직(이동만 멈춤)
  if (res.crit) bumpMission(state, 'crit');
  startKnock(target, world.hero, res.skill);                              // 피격 넉백(스킬은 더 크게)
  playFx(world, res.crit ? 'crit' : 'hit', target.x, target.y - 24 * SPR);   // 치명타는 fx_crit(fx_hit 대신)
  pop(world, target.x, target.y - 44 * SPR, String(res.dmg), res.crit ? '#FFCD4B' : '#F2F5FA');
  if (res.rune) runeHit(state, world, target, res);
  if (target.hp <= 0) killEnemy(state, world, target);
}
// 스킬 룬 타격 효과(data.js RUNES): 관통 = 둘레 다른 적 1명에게 피해 × chain(룬 없이 = 연쇄 없음), 도트 = 피해 × dot를 dur초에 나눠 중독(큰 쪽 유지), 감속 = 일반 몬스터 slowT.
function runeHit(state, world, t, res) {
  const r = res.rune, X = RUNES[r];
  if (r === 'pierce') { const o = enemies(world).filter((m) => m !== t && m.hp > 0 && Math.hypot(m.x - t.x, m.y - t.y) <= X.r).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
    if (o) { world.fx.push({ type: 'pxline', x1: t.x, y1: t.y - 20 * SPR, x2: o.x, y2: o.y - 20 * SPR, t: 0, life: 0.18, color: X.color }); applyResult(state, world, o, { dmg: Math.max(1, Math.round(res.dmg * X.chain)), crit: false, skill: true }); } }
  else if (r === 'venom' && t.hp > 0) { const dmg = Math.max(1, Math.round(res.dmg * X.dot * X.tick / X.dur)); if (!(t.dot && t.dot.left > 0 && t.dot.dmg >= dmg)) t.dot = { left: X.dur, tick: X.tick, tickT: X.tick, dmg }; }
  else if (r === 'frost' && t.hp > 0 && !t.boss) t.slowT = X.dur;
}

// 치명 룬: 이 스킬 타격만 치명률 + RUNES.crit.crit(순수, st 복사)
const runeSt = (st, rune) => (rune === 'crit' ? { ...st, crit: st.crit + RUNES.crit.crit } : st);
// 대상별 피해 계수: 스킬 ×(1+skillDmg), 보스 ×(1+bossDmg) / 보스 아닌 몬스터 ×(1+monDmg)
const tmod = (world, st, t, skill) => (skill ? 1 + (st.skillDmg || 0) : 1) * (t === world.boss || t.boss ? 1 + (st.bossDmg || 0) : 1 + (st.monDmg || 0));
// 가정(줌 아웃): 투사체 조준점(대상 y-20)·명중 판정·보스 탄 판정(Rine y-20, 14px)·그늘 걸음 도착점은 전투 판정이라 예전 px 그대로(밸런스 유지). 그림·글자·이펙트 위치만 × SPR.
const muzzle = (state, h) => bowMuzzle(state, h) || { x: h.x, y: h.y - 28 };   // 레이어면 활 쥠 지점, 아니면 기존 위치
// 영웅 투사체 넣기(상한 SKILL_LIMITS.projectiles, 넘으면 오래된 영웅 투사체부터 제거)
const addProj = (world, p) => { for (const old of pushCapped(world.projectiles, p, SKILL_LIMITS.projectiles, (q) => q.team === 'hero')) old.dead = true; };

// 스킬 타격의 무기 배수: 무기에 skillMult가 있으면 그것(대검 = 평타 한 방이 큰 만큼 스킬까지 같이 커지지 않게), 없으면 무기 평타 배수. 평타는 늘 WEAPONS[무기].mult.
const wMult = (state, skill) => { const w = WEAPONS[state.weapon]; return skill && w.skillMult != null ? w.skillMult : w.mult; };
// 영웅의 타격 1회: 활이면 투사체, 단검이면 즉시(단검 모드에서는 화살을 만들지 않는다).
// 아바타 보유 효과(E3)·패시브(10A): tmod.
// skill = true(스킬) | 룬 종류 문자열(스킬 + 룬 타격 효과, 12/05) | false(평타)
function strike(state, world, st, target, sMult, asProjectile, rng, skill = false) {
  const res = roll(st, target, wMult(state, !!skill), sMult * tmod(world, st, target, !!skill), rng); res.skill = !!skill; if (typeof skill === 'string') res.rune = skill;
  if (asProjectile && state.weapon === 'bow') { const mz = muzzle(state, world.hero), sp = WEAPONS.bow.proj, a = leadPoint(mz.x, mz.y, target, sp); addProj(world, { team: 'hero', x: mz.x, y: mz.y, target, res, speed: sp, aim: true, ang: Math.atan2(a.y - mz.y, a.x - mz.x), t: 0, life: HIT.life }); }   // 선도 조준 화살
  else applyResult(state, world, target, res);
}
// 휘는 투사체(갈래살·길잡이 화살·이슬 폭죽·정령 사격). res = 쏠 때 굴린 명중·치명(boom이면 null, 착탄 때 대상마다 굴림). look: 'arrow' | 'fx'(fx 시트 루프, 진행 방향 회전) | 'wisp'
function shoot(world, from, target, res, o) {
  addProj(world, { team: 'hero', x: from.x, y: from.y, target, res, speed: o.speed, ang: o.ang ?? Math.atan2(target.y - 20 - from.y, target.x - from.x), turn: o.turn, look: o.look || 'arrow', fx: o.fx, t: 0, life: 3, boom: o.boom, rng: o.rng });
}
// 착탄 폭발(이슬 폭죽): 대상 발 위치 반경 안 적 전부(대상마다 명중·치명 굴림) + fx_explode(치명은 applyResult가 fx_crit)
function explode(state, world, p) {
  const x = p.target.x, y = p.target.y, st = heroStats(state, world);
  for (const m of inBlast([...enemies(world)], x, y, p.boom.r)) strike(state, world, runeSt(st, p.boom.tag), m, p.boom.mult, false, p.rng || Math.random, p.boom.tag || true);
  playFx(world, 'dew_burst', x, y - 20 * SPR, { gid: 'dew_burst' });   // fx_skill_dew_burst(pixelfx, 반경 50에 맞춰 구움). 시트가 없으면 스킬 파티클
}
// 왕복 낫: Rine(지금 위치)에서 나갔다 돌아온다. 적마다 가는 길 1회·오는 길 1회.
function stepBoom(state, world, st, p) {
  const h = world.hero, k = p.t / p.dur, q = boomerangPoint(k, h.x, h.y - 26 * SPR, p.ux, p.uy, p.dist), pass = boomerangPass(k);
  p.x = q.x; p.y = q.y; p.ang = p.t * 14;                                  // 그림은 계속 회전
  for (const m of [...enemies(world)]) if (m.hp > 0 && !p.hits[pass].has(m) && Math.hypot(m.x - p.x, m.y - 20 - p.y) <= p.r) { p.hits[pass].add(m); strike(state, world, runeSt(st, p.tag), m, p.mult, false, p.rng || Math.random, p.tag || true); }
  if (p.t >= p.dur) p.dead = true;
}
// 중독 틱(고정 피해, 초록 숫자). 끝나면 m.dot = null
function tickDot(state, world, m, dt) {
  if (!m.dot) return;
  const n = stepDot(m.dot, dt);
  for (let i = 0; i < n && m.hp > 0; i++) { m.hp -= m.dot.dmg; pop(world, m.x, m.y - 44 * SPR, String(m.dot.dmg), '#7CFF4F'); if (m.hp <= 0) killEnemy(state, world, m); }
  if (m.dot && m.dot.left <= 0) m.dot = null;
}
// 장판: 0초부터 tick 간격으로 반경 안 적에게 피해, 수명이 끝나면 제거(시트는 alive로 같이 사라짐)
function updateZones(state, world, st, dt, rng) {
  for (const z of world.zones) {
    while (z.next <= z.t + 1e-9 && z.next < z.life - 1e-9) { z.next += z.tick; for (const m of inBlast([...enemies(world)], z.x, z.y, z.r)) strike(state, world, runeSt(st, z.tag), m, z.mult, false, rng, z.tag || true); }
    z.t += dt; if (z.t >= z.life) z.dead = true;
  }
  world.zones = world.zones.filter((z) => !z.dead);
}
// 소환·소멸 이펙트: 분신 = 안개 연기(그늘 걸음 시트 회색 변형), 정령 = fx_skill_grove_wisp
function summonPuff(world, s) {
  if (s.twin) { const v = SKILL_FX.variant.mist_twin; playFx(world, s.id, s.x, s.y - 26 * SPR, { id: v.id, filter: v.filter, gid: s.id }); }
  else playFx(world, s.id, s.x, animMeta('fx_skill_grove_wisp')?.px ? s.y : s.y - SKILL_FX.wispHover, { gid: s.id });   // pixelfx 꽃 피움 시트는 기준점이 줄기 밑동 → 바닥(발)에서 피어남
}
// 소환체: 정령은 Rine 옆에 떠서 gap마다 가장 가까운 적에게 유도 사격(평타 × mult), 분신은 적에게 달려가 근접 베기(단검 평타 × mult). 수명이 끝나면 연기와 함께 사라짐.
function updateSummons(state, world, st, dt, rng) {
  const h = world.hero, R = WEAPONS.dagger.range;
  for (const s of world.summons) {
    s.t += dt; s.atkA = Math.max(0, s.atkA - dt); s.atkT -= dt;
    if (s.t >= s.life) { s.dead = true; summonPuff(world, s); continue; }
    const t = nearest(world, s);
    if (t && Math.abs(t.x - s.x) > 2) s.face = t.x < s.x ? -1 : 1;
    if (s.twin) {
      s.moving = false;
      const gx = t ? t.x + s.side * 14 * SPR : h.x + s.side * 34 * SPR, gy = t ? t.y + 2 * SPR : h.y + 4 * SPR, d = Math.hypot(gx - s.x, gy - s.y);
      if (d > 4) { /* 목표 = 대상 옆(side쪽 14px) 또는 적이 없으면 Rine 옆 */ const k = Math.min(DASH_SPEED * dt, d); s.x += ((gx - s.x) / d) * k; s.y += ((gy - s.y) / d) * k; s.moving = true; if (!t) s.face = gx < s.x ? -1 : 1; }
      if (t && s.atkT <= 0 && dist(s, t) <= R) { s.atkT = s.gap; requestAnim(s.anim, 'dagger'); strike(state, world, runeSt(st, s.tag), t, s.mult, false, rng, s.tag || true); }
      else if (s.atkT < 0) s.atkT = 0;
      stepAnim(s.anim, dt, s.moving, (n) => heroMeta(state, n));
    } else {
      const k = Math.min(1, dt * 4); s.x += (h.x + s.side * 30 * SPR - s.x) * k; s.y += (h.y - 4 * SPR - s.y) * k;   // Rine 옆에 따라붙음
      if (s.atkT <= 0) {
        if (!t) s.atkT = 0;
        else { s.atkT += s.gap; const r = roll(runeSt(st, s.tag), t, WEAPONS.bow.mult, s.mult * tmod(world, st, t, true), rng); r.skill = true; if (s.tag) r.rune = s.tag; shoot(world, { x: s.x, y: s.y - SKILL_FX.wispHover }, t, r, { speed: 420, turn: 12, look: 'wisp' }); s.atkA = animSec(animMeta('grove_wisp_atk')); }
      }
    }
  }
  world.summons = world.summons.filter((s) => !s.dead);
}

// 단검 기본 공격 베기 이펙트(단검 모드 전용): Rine 가슴~적 사이 중간, 적 방향으로 회전(왼쪽은 반전). 스킬은 자기 이펙트가 있어 여기서 내지 않는다.
function slashFx(world, target) {
  const h = world.hero, cx = h.x, cy = h.y - 28 * SPR, tx = target.x, ty = target.y - 24 * SPR, d = Math.hypot(tx - cx, ty - cy) || 1, ux = (tx - cx) / d, uy = (ty - cy) / d, k = Math.min(d / 2, 24 * SPR);
  playFx(world, 'slash', cx + ux * k, cy + uy * k, slashRot(ux, uy));
}

// 대검 기본 공격 휘두르기(fx_gs_swing, 기준점 = 자루 쪽 아래): Rine 가슴에서 적 방향으로 회전(왼쪽은 반전). 타격 순간(시트 절반)에 낸다. 시트가 없으면 단검 베기 시트로 대신.
function swingFx(world, target) {
  const h = world.hero, cx = h.x, cy = h.y - 24 * SPR, d = Math.hypot(target.x - cx, target.y - 24 * SPR - cy) || 1, ux = (target.x - cx) / d, uy = (target.y - 24 * SPR - cy) / d;
  if (animMeta('fx_gs_swing')) playFx(world, 'gs_swing', cx, cy, { id: 'fx_gs_swing', ...slashRot(ux, uy) }); else slashFx(world, target);
}

// 장비 장착. 무기 종류가 바뀌면 전투 방식·스킬 버튼 5칸·외형이 즉시 바뀐다(교체 대기 없음, 새 무기 시트를 0프레임부터). 종류가 바뀌었으면 true.
// 가정: 스킬 쿨타임은 스킬 id별(world.cooldowns)이라 활·단검 스킬 쿨타임은 무기 종류별로 따로 유지되고, 장착하지 않은 무기 스킬 쿨타임도 계속 줄어든다.
export function equipItem(state, world, key) {
  const before = state.weapon; equip(state, key);
  if (state.weapon === before) return false;
  world.hero.anim = newAnim(); world.wfx.trail.length = 0; world.summons.length = 0;   // 소환체·분신은 무기 종류가 바뀌면 사라짐(가정)
  return true;
}

// 강화 1회(items.js enhance) + 결과 연출(effects.js upgradeFx: 성공 스파크·번쩍임·흔들림 / 실패 연기), 장착 무기 성공이면 필드 무기 흰 번쩍임(world.wfx.flash). 12/05 성공 확률 도입.
// → enhance 결과('up' | 'fail' | ''). 성공한 장착 무기만 번쩍임.
export function enhanceItem(state, world, key, rng = Math.random) {
  const r = enhance(state, key, rng);
  const wpn = state.equipped.weapon === key, p = wpn ? weaponPoint(state, world.hero) : { x: world.hero.x, y: world.hero.y - 14 };
  if (r === 'up' && wpn) world.wfx.flash = WEAPON_ENHANCE_FX.flashSec;
  if (r) upgradeFx(world, r, p.x, p.y);                                   // 12/05: 성공 = 대장간 스파크 + 약한 흰 번쩍임 + 흔들림 + 불티, 실패 = 작은 연기(장비 종류 무관)
  return r;
}

// 현재 무기 종류의 장착 슬롯(5칸, skills.js slotsOf)에 있는 스킬만 발동 가능(다른 무기·미장착·패시브는 조용히 무시). 자동/수동(슬롯 클릭·1~5 키) 공통으로 castSkill이 검사한다.
export const skillInSlot = (state, id) => slotsOf(state, state.weapon).includes(id);
// 스킬 발동 요청. 성공하면 쿨타임 시작. 보유·쿨타임·대상(버프 제외)·시전 중 아님 검사 포함. 오토/수동 공통.
// 시전 시트(has)가 있으면 시전 동작을 틀고 CAST.hit초 뒤에 applySkill(피해·이펙트)을 적용한다. 없으면 기존처럼 즉시.
export function castSkill(state, world, id, rng = Math.random, has = hasAsset) {
  const sk = SKILLS[id], own = state.skills[id], h = world.hero;
  if (!sk || !own || !skillInSlot(state, id) || (world.cooldowns[id] || 0) > 0 || h.dead || h.anim.name === 'cast') return false;
  if (!nearest(world, h) && sk.kind !== 'buff') return false;
  world.cooldowns[id] = skillCd(state, id);                               // 숨돌림 쿨 감소 반영
  world.pet.cheerT = 0;                                                   // 펫 응원 시트(pets.js·actors.js)
  if (!castSheetId(state.weapon, has)) {                                  // 폴백: 시전 시트 없음 → 지연 없이 즉시(기존 동작)
    warnOnce('cast:' + state.weapon, '시전 시트(rina_cast_*) 없음 → 지연 없이 즉시 발동');
    applySkill(state, world, id, rng); h.lunge = 0.12; requestAnim(h.anim, state.weapon); return true;
  }
  h.lunge = 0.12; requestAnim(h.anim, 'cast');
  world.timers.push({ t: CAST.hit, fn: () => { if (!h.dead) applySkill(state, world, id, rng); } });
  return true;
}

// 스킬 효과 적용(대상은 이 시점의 가장 가까운 적). 대상이 사라졌으면 쿨타임을 돌려준다.
const byDist = (w, from) => [...enemies(w)].sort((a, b) => dist(from, a) - dist(from, b));
const lowest = (w) => enemies(w).reduce((b, m) => (!b || m.hp / m.maxHp < b.hp / b.maxHp ? m : b), null);   // HP 비율 가장 낮은 적(달그림자 처형)
const headY = (t) => (t === null ? 0 : t.boss ? t.size || SIZE.boss : monSize(t));   // 발에서 머리 위까지 높이(그림 높이)
function applySkill(state, world, id, rng) {
  const rune = runeOf(state, id), sk = runeSkill(SKILLS[id], rune), tag = rune || true, own = state.skills[id], h = world.hero, st = runeSt(heroStats(state, world), rune), sm = skillMult(own.level);   // 룬(12/05): 표 수치(runeSkill) + 타격 효과(tag → applyResult) + 치명 룬(st)
  const target = sk.pick === 'low' ? lowest(world) : nearest(world, h);
  if (!target && sk.kind !== 'buff') { world.cooldowns[id] = 0; return; }
  const later = (t, fn) => world.timers.push({ t, fn });
  const tc = target ? { x: target.x, y: target.y - 24 * SPR } : null, hc = { x: h.x, y: h.y - 26 * SPR };   // 이펙트 위치: 적 중심 / Rine 중심
  let at = id === 'bramble_whirl' || id === 'whirlwind_blade' || id === 'heavy_cleave' ? hc : (tc || hc), ring = null; const fxo = { rng };   // at = 시전 지점 시트 위치(null = 없음), ring = 네온 링 위치
  const rollT = (t, k) => { const r = roll(st, t, wMult(state, true), k * tmod(world, st, t, true), rng); r.skill = true; if (rune) r.rune = rune; return r; };
  if (sk.kind === 'multi' && sk.fan) {                                    // 갈래살: 부채꼴로 동시에, 가까운 적들을 나눠 맡아 휘어 감
    const list = byDist(world, h), mz = muzzle(state, h), base = Math.atan2(target.y - 20 - mz.y, target.x - mz.x), step = (sk.fan * Math.PI / 180) / Math.max(1, sk.hits - 1);
    for (let i = 0; i < sk.hits; i++) { const t = list[i % list.length]; shoot(world, mz, t, rollT(t, sk.mult * sm), { speed: sk.speed, turn: sk.turn, ang: base + (i - (sk.hits - 1) / 2) * step }); }
  } else if (sk.kind === 'homing') {                                      // 길잡이 화살: gap 간격, 양옆으로 벌어져 나가 대상을 따라감(꼬리 시트가 진행 방향으로)
    const list = byDist(world, h);
    for (let i = 0; i < sk.hits; i++) later(i * sk.gap, () => {
      const t0 = list[i % list.length], t = t0.hp > 0 ? t0 : nearest(world, h); if (!t || h.dead) return;
      const mz = muzzle(state, h), base = Math.atan2(t.y - 20 - mz.y, t.x - mz.x);
      shoot(world, mz, t, rollT(t, sk.mult * sm), { speed: sk.speed, turn: sk.turn, ang: base + (i - (sk.hits - 1) / 2) * (sk.spread * Math.PI / 180), look: 'fx', fx: 'fx_skill_homing_arrow' });
    });
    at = null;
  } else if (sk.kind === 'impact') {                                      // 이슬 폭죽: 화살이 닿으면 explode
    shoot(world, muzzle(state, h), target, null, { speed: sk.speed, turn: 14, boom: { r: sk.radius, mult: sk.mult * sm, tag: rune }, rng });
    at = null;
  } else if (sk.kind === 'zone') {                                        // 덩굴 그물·폭풍 소용돌이: 대상 발 위치에 장판(루프 시트가 장판을 따라 살고 죽음)
    const z = { id, x: target.x, y: target.y, r: sk.radius, t: 0, life: sk.dur, tick: sk.tick, next: 0, mult: sk.dps * sk.tick * sm, slow: sk.slow || 0, pull: sk.pull || 0, pullR: sk.pullR || 1, dead: false, tag: rune };
    for (const old of pushCapped(world.zones, z, SKILL_LIMITS.zones)) old.dead = true;
    playFx(world, id, z.x, z.y, { follow: z, alive: (o) => !o.dead, life: sk.dur, grow: sk.grow ? { from: 0.3, dur: sk.grow } : null, gid: id });
    at = null; ring = { x: z.x, y: z.y };
  } else if (sk.kind === 'rain' && sk.points) {                           // 별똥 낙하: 지점마다 (그때 대상 위치 + 미리 굴린 흔들림)에 바닥형 시트, hitDelay 뒤 반경 피해
    const list = byDist(world, h);
    for (let i = 0; i < sk.points; i++) {
      const t0 = list[i % list.length], jx = (rng() - 0.5) * 2 * sk.jitter, jy = (rng() - 0.5) * sk.jitter;
      later((i * sk.dur) / sk.points, () => {
        const t = t0.hp > 0 ? t0 : nearest(world, h); if (!t) return;
        const px = t.x + jx, py = t.y + jy; playFx(world, id, px, py, { gid: id });
        if (id === 'forest_judgment' || id === 'earth_rend') later(sk.hitDelay, () => playFx(world, 'gs_shock', px, py, { id: 'fx_gs_shock', gid: 'gs_shock' }));   // 대검 마무리 지면 충격파 링(fx_gs_shock)
        later(sk.hitDelay, () => { for (const m of inBlast([...enemies(world)], px, py, sk.radius)) strike(state, world, runeSt(heroStats(state, world), rune), m, sk.mult * sm, false, rng, tag); });
      });
    }
    at = null; ring = { x: target.x, y: target.y };
  } else if (sk.kind === 'multi') {
    for (let i = 0; i < sk.hits; i++) later(i * sk.gap, () => { if (target.hp > 0) strike(state, world, st, target, sk.mult * sm, !!sk.proj, rng, tag); });
  } else if (sk.kind === 'pierce') {                                      // 대상 방향 직선상 전부
    const dx = target.x - h.x, dy = target.y - h.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    at = { x: h.x + ux * 48 * SPR, y: h.y - 28 * SPR + uy * 48 * SPR }; fxo.ang = Math.atan2(uy, ux);   // Rine 앞(96px 셀의 절반)에서 대상 방향으로 회전
    if (!hasAsset('fx_skill_thorn_pierce')) world.fx.push({ type: 'line', x1: h.x, y1: h.y - 28 * SPR, x2: h.x + ux * W, y2: h.y - 28 * SPR + uy * W, t: 0, life: 0.25, color: '#B6FF3B' });
    for (const m of [...enemies(world)]) {
      const px = m.x - h.x, py = m.y - h.y, along = px * ux + py * uy, off = Math.abs(px * uy - py * ux);
      if (along > 0 && off <= sk.width) strike(state, world, st, m, sk.mult * sm, false, rng, tag);
    }
  } else if (sk.kind === 'rain') {                                        // 대상 위치에 범위 틱 피해
    const cx = target.x, cy = target.y; at = { x: cx, y: cy };               // 바닥형: 대상 발 위치
    world.fx.push({ type: 'ring', x: cx, y: cy, r: sk.radius, t: 0, life: sk.dur, color: '#8DE07A' });
    for (let i = 0; i < sk.ticks; i++) later((i * sk.dur) / sk.ticks, () => {
      for (const m of [...enemies(world)]) if (Math.hypot(m.x - cx, m.y - cy) <= sk.radius) strike(state, world, st, m, sk.mult * sm, false, rng, tag);
    });
  } else if (sk.kind === 'buff') {                                        // stats = 여러 스탯(질풍 걸음 이동·회피), 레벨 배율은 모두 곱한다
    const stats = sk.stats ? Object.fromEntries(Object.entries(sk.stats).map(([k, v]) => [k, v * sm])) : undefined;
    world.buffs = world.buffs.filter((b) => b.id !== id); world.buffs.push({ id, stat: sk.stat, val: (sk.val || 0) * sm, stats, t: sk.dur, dur: sk.dur });   // 같은 버프를 다시 쓰면 갱신(중첩 없음)
    at = id === 'wildheart' || id === 'gale_step' ? footOf(h) : hc;       // 바닥형(wildheart 시트)은 발, hawkeye 시트는 Rine 중심
    if (id === 'iron_stance') {                                           // 철벽 자세: 방어막(fx_skill_iron_stance) + 강철 조각 오라(fx_gs_aura) 루프를 지속 시간 동안 영웅 발에 붙여 둔다(다시 쓰면 교체)
      world.sheets = world.sheets.filter((f) => f.gid !== id && f.gid !== 'gs_aura');
      const keep = { follow: h, alive: (o) => !o.dead, dy: 0, life: sk.dur };
      playFx(world, id, h.x, h.y, { ...keep, gid: id }); playFx(world, 'gs_aura', h.x, h.y, { ...keep, id: 'fx_gs_aura', gid: 'gs_aura' });
    }
  } else if (sk.kind === 'blink') {                                       // 그늘 걸음: 가장 먼 적 / 달그림자 처형(pick low): HP 비율 가장 낮은 적 옆으로 이동 후 타격
    const far = sk.pick === 'low' ? target : enemies(world).reduce((b, m) => (!b || dist(h, m) > dist(h, b) ? m : b), null);
    const x0 = h.x, y0 = h.y; h.x = far.x - 20; h.y = far.y + 4; clampField(h, world);
    at = hc; fxo.flip = h.x < x0;                                         // 이동 방향(왼쪽이면 반전), 도착 지점에 재생
    if (trailOn()) world.trail = { x0, y0, x1: h.x, y1: h.y, face: h.face, t: 0, life: SKILL_FX.trailFx.life };   // 이동 잔상(품질 low·끄기면 없음)
    const ex = execMult(sk, far); if (ex > 1) pop(world, far.x, far.y - 64 * SPR, KO.ui.exec, '#9AB8FF');
    strike(state, world, st, far, sk.mult * sm * ex, false, rng, tag);
  } else if (sk.kind === 'spin' && sk.arc) {                              // 이슬 베기: 대상 쪽 전방 부채꼴 1회. 시트는 Rine 앞, 오른쪽 기준(왼쪽은 반전)
    const u = unit(target.x - h.x, target.y - h.y), ux = u.x || h.face, uy = u.y;
    for (const m of inArc(h, [...enemies(world)], ux, uy, sk.radius, sk.arc)) strike(state, world, st, m, sk.mult * sm, false, rng, tag);
    at = { x: h.x + ux * 30 * SPR, y: h.y - 26 * SPR + uy * 30 * SPR }; Object.assign(fxo, slashRot(ux, uy));
    if (id === 'heavy_cleave') at = hc;                                   // 묵직한 베기 시트의 기준점 = 휘두르는 쪽 아래(Rine 가슴), 호가 적 쪽으로 퍼짐
  } else if (sk.kind === 'dot') {                                         // 독잎 찌르기: 즉시 타격 + 중독(고정 피해, 다시 걸면 갱신). 머리 위에 독 표시 루프(중독이 끝나면 사라짐)
    strike(state, world, st, target, sk.mult * sm, false, rng, tag);
    if (target.hp > 0) {
      const fresh = !(target.dot && target.dot.left > 0);
      target.dot = { left: sk.dur, tick: sk.tick, tickT: sk.tick, dmg: calcDamage(st.atk, wMult(state, true), dotPerTick(sk.dot * sm, sk.dur, sk.tick) * tmod(world, st, target, true), false, 0) };
      if (fresh) playFx(world, id, target.x, target.y, { follow: target, alive: (o) => o.hp > 0 && !!o.dot && o.dot.left > 0, dy: animMeta('fx_skill_venom_leaf')?.px ? 0 : -headY(target) - 8 * SPR, gid: id });   // pixelfx 독 웅덩이 = 발밑, 예전 시트 = 머리 위
    }
    at = null;
  } else if (sk.kind === 'boomerang') {                                   // 회전 낫: 대상 방향으로 range까지 갔다 돌아옴(시트 루프가 낫 위치에서 회전)
    const u = unit(target.x - h.x, target.y - h.y);
    addProj(world, { team: 'hero', kind: 'boom', x: h.x, y: h.y - 26 * SPR, ux: u.x || h.face, uy: u.y, dist: sk.range, dur: sk.dur, r: sk.radius, mult: sk.mult * sm, t: 0, hits: [new Set(), new Set()], look: 'fx', fx: 'fx_skill_boomerang_scythe', rng, tag: rune });
    at = null;
  } else if (sk.kind === 'summon') {                                      // 숲지기 정령 1체(Rine 옆) / 안개 분신 2체(양옆), 상한 SKILL_LIMITS.summons
    for (let i = 0; i < sk.count; i++) {
      const side = sk.count > 1 ? (i ? 1 : -1) : -h.face;
      const s = { id, twin: !!sk.twin, x: h.x + side * (sk.twin ? 34 : 30) * SPR, y: h.y + (sk.twin ? 4 : -4) * SPR, side, face: h.face, t: 0, life: sk.dur, gap: sk.gap, atkT: sk.gap, mult: sk.mult * sm, atkA: 0, moving: false, anim: newAnim(), tag: rune };
      for (const old of pushCapped(world.summons, s, SKILL_LIMITS.summons)) old.dead = true;
      summonPuff(world, s);
    }
    at = sk.twin ? hc : null;
  } else if (sk.kind === 'spin') {
    if (!hasAsset('fx_skill_bramble_whirl')) world.fx.push({ type: 'ring', x: h.x, y: h.y, r: sk.radius, t: 0, life: 0.3, color: '#94B0C2' });
    for (const m of [...enemies(world)]) if (dist(h, m) <= sk.radius) strike(state, world, st, m, sk.mult * sm, false, rng, tag);
  }
  const shk = skillShake(id); if (shk) startShake(world, shk.amp, shk.dur);   // 스킬별 흔들림 표(큰 스킬일수록 세게)
  const glow = SKILL_FX.glow[id];
  if (glow && SKILL_FX.flash) world.edge = { color: glow.color, t: 0, dur: SKILL_FX.edge.dur };   // 시전 순간 화면 가장자리 색 플래시
  if (glow && SKILL_FX.neon && SKILL_FX.neonIds.includes(id)) {           // 큰 스킬: 네온 링(퍼짐) / 관통은 네온 잔상 선
    const N = SKILL_FX.neonFx;
    if (sk.kind === 'pierce') world.fx.push({ type: 'line', x1: h.x, y1: h.y - 28 * SPR, x2: at.x + Math.cos(fxo.ang) * 220, y2: at.y + Math.sin(fxo.ang) * 220, t: 0, life: N.life * 0.6, color: glow.color, neon: true });
    else { const c = ring || (sk.kind === 'spin' ? { x: h.x, y: h.y } : { x: at.x, y: at.y }); world.fx.push({ type: 'ring', x: c.x, y: c.y, r: sk.radius * 0.4, grow: sk.radius * N.grow, t: 0, life: N.life, color: glow.color, neon: true }); }
  }
  if (sk.kind === 'blink') at = { x: h.x, y: h.y - 26 * SPR };
  const v = SKILL_FX.variant[id];                                         // 색 변형(기존 시트 재사용) / null = 시전 지점 시트 없음
  if (at && v !== null) playFx(world, id, at.x, at.y, v ? { ...fxo, id: v.id, filter: v.filter, scale: v.scale, gid: id } : fxo);
  const tier = castTier(own.level, SKILL_GRADES.indexOf(sk.grade)), tp = at && sk.kind !== 'pierce' ? at : h;   // 시전 단계(레벨·등급): 2·3단계는 바닥 충격파 + 도트 입자(관통은 영웅 발밑)
  castTierFx(world, tier, tp.x, tp.y, glow?.color);
  return true;
}

function autoSkill(state, world, rng) {
  const t = nearest(world, world.hero);
  if (!t || dist(world.hero, t) > WEAPONS[state.weapon].range) return;      // 사거리 안에 적이 있을 때만
  for (const id of slotsOf(state, state.weapon)) if (id && castSkill(state, world, id, rng)) return; // 슬롯(버튼) 순서대로 1개
}

// 가정: 아바타 회피(dodge, 하늘매)는 몬스터·보스의 모든 피격(탄환·내려찍기 포함)에 Math.random으로 굴린다(빗나감 글자 표시).
// by = 사망 원인 표시용 { name, kind('mon'|'boss'|'slam'|'bullet'|'charge'|'rune'|'ice') } → world.hero.lastHit(사망 배너가 읽음). 단검 모드는 받는 피해 × DAGGER_GUARD.dmgMul(12/05).
export function damageHero(state, world, dmg, by = null) {
  const h = world.hero;
  if (h.dead) return;
  const hs = heroStats(state, world), dodge = hs.dodge;
  if (dodge > 0 && Math.random() < dodge) { pop(world, h.x, h.y - 70 * SPR, KO.ui.miss, '#A9B4C8'); return; }
  if (state.weapon === 'dagger') dmg *= DAGGER_GUARD.dmgMul; else if (state.weapon === 'greatsword') dmg *= GREATSWORD.dmgMul;
  if (hs.guard > 0) dmg *= 1 - Math.min(STAT_CAP.guard, hs.guard);                     // 대검 철벽 자세·껍질 피부(12/05)
  if (by) h.lastHit = by;
  h.hp -= dmg; h.flash = 0.1; h.hurtT = 0.45; requestAnim(h.anim, 'hurt'); hurtShake(world);   // 피격 짧은 흔들림(SHAKE.hurt.on), hurtT = 붉은 가장자리(render.js drawHurt)
  pop(world, h.x, h.y - 70 * SPR, String(Math.round(dmg)), '#E43B44');
  if (h.hp <= 0) onHeroDeath(state, world);
}

function updateBoss(state, world, b, dt) {
  const h = world.hero, rage = b.hp / b.maxHp < BOSS.rageHp;
  if (rage && !b.rage && b.size >= SIZE.boss) startShake(world, SHAKE.bigBoss);   // 대보스 분노 진입
  b.rage = rage;
  if (rage && (b.rageFx = (b.rageFx || 0) - dt) <= 0) { b.rageFx = RAGE_FX_GAP; if (!world.sheets.some((f) => f.follow === b)) { const id = rageSheetId(b.id, animMeta); if (id === FX_SHEET.rage) warnOnce('rage:' + b.id, '보스별 분노 시트 없음 → fx_rage'); playFx(world, 'rage', b.x, b.y, { follow: b, id }); } }   // 시트는 보스를 따라가는 루프 1개, 없으면 파티클을 주기적으로
  const bd = dist(b, h), x0 = b.x, y0 = b.y;
  const stop = state.weapon !== 'bow' ? BOSS.stopDistMelee : BOSS.stopDist;                   // 단검·대검은 닿을 거리까지 다가옴
  const alt = b.pattern ? BOSS_ALT.find((x) => x.id === b.id) : null;   // 대보스 변형(data.js BOSS_ALT) 패턴 값
  if (b.charge) { stepCharge(state, world, b, alt, dt); b.moving = true; faceTo(b, h); if (b.atkT != null) b.atkT += dt; return; }   // 돌진 중엔 다른 행동 없음
  if (!h.dead && bd > stop) { const k = Math.min(BOSS.enterSpeed * dt, bd - stop); b.x += ((h.x - b.x) / bd) * k; b.y += ((h.y - b.y) / bd) * k; }   // 진입: stopDist까지 접근
  if (world.panelOpen) b.x = Math.min(b.x, PANEL.x0 - (b.size || SIZE.boss) / 2);   // 패널이 열려 있으면 보스도 패널 왼쪽에(12/05)
  b.moving = Math.hypot(b.x - x0, b.y - y0) > 0.01; faceTo(b, h);          // 걷기 시트·좌우 반전(actors.js)
  if (b.atkT != null) b.atkT += dt;
  b.patTimer -= dt;
  if (b.patTimer > 0) return;
  b.patTimer = BOSS.interval * (rage ? BOSS.rageInterval : 1);
  const dmgMul = rage ? BOSS.rageDmg : 1, slam = b.pat++ % 2 === 0;
  if (slam && dist(b, h) > BOSS.slamR) return;                            // A 내려찍기: Rine가 60px 안일 때만(밖이면 이번 패턴은 쉼, 시트도 없음)
  const fire = () => {
    if (slam) world.telegraphs.push({ x: h.x, y: h.y, r: BOSS.slamR, t: BOSS.slamWarn, dmg: b.atk * BOSS.slamMult * dmgMul, by: { name: b.name, kind: 'slam' } });   // 예고 원 → slamWarn초 뒤 폭발(기존)
    else if (alt?.pattern === 'charge' && dist(b, h) > BOSS.slamR) { const u = unit(h.x - b.x, h.y - b.y); b.charge = { vx: u.x * alt.chargeSpeed, vy: u.y * alt.chargeSpeed, t: alt.chargeSec, hit: false, dmg: b.atk * alt.hitMult * dmgMul }; }   // B' 서리엄니: 돌진 → 얼음 장판(붙어 있으면(slamR 안) 기존 탄환)
    else if (alt?.pattern === 'runes') world.telegraphs.push({ rune: true, x: h.x, y: h.y, r: alt.runeR, t: alt.runeWarn, dur: alt.runeWarn, dmg: b.atk * alt.runeMult * dmgMul, by: { name: b.name, kind: 'rune' } });   // B' 룬갈기: 원거리 룬 각인(예고 원)
    else { const dx = h.x - b.x, dy = h.y - b.y, len = Math.hypot(dx, dy) || 1;   // B 탄환
      world.projectiles.push({ team: 'enemy', x: b.x, y: b.y, vx: (dx / len) * BOSS.bulletSpeed, vy: (dy / len) * BOSS.bulletSpeed, dmg: b.atk * BOSS.bulletMult * dmgMul, life: 4, by: { name: b.name, kind: 'bullet' } }); }
  };
  startAtk(world, b, h, b.id + '_atk', ACTOR_ANIM.bossHitFrame, () => { if (world.boss === b && b.hp > 0) fire(); }, fire);
}

// 서리엄니 돌진(data.js BOSS_ALT charge): 정한 방향으로 chargeSec초 직진(필드 안), Rine에 닿으면 1번 피해, 끝나면 멈춘 자리에 얼음 장판(telegraphs의 ice 항목 — 단검 회피 로직이 같이 피한다).
function stepCharge(state, world, b, alt, dt) {
  const c = b.charge, h = world.hero;
  b.x = Math.max(FIELD.x0, Math.min(FIELD.x1, b.x + c.vx * dt)); b.y = Math.max(FIELD.y0 + 40, Math.min(FIELD.y1, b.y + c.vy * dt));
  if (!c.hit && !h.dead && dist(b, h) <= BOSS.stopDistMelee) { c.hit = true; c.t = 0; damageHero(state, world, c.dmg, { name: b.name, kind: 'charge' }); }   // 닿으면 피해 1번 + 그 자리에서 멈춤
  if ((c.t -= dt) > 0) return;
  b.charge = null;
  const ice = alt?.ice; if (ice) world.telegraphs.push({ ice: true, x: b.x, y: b.y, r: ice.r, t: ice.dur, dur: ice.dur, tick: ice.tick, tickT: ice.tick, slow: ice.slow, dmg: b.atk * ice.dps * ice.tick, by: { name: b.name, kind: 'ice' } });
}

// 몬스터·보스가 대상 쪽을 본다(시트는 오른쪽 기준, 2px 안은 유지)
function faceTo(o, h) { if (Math.abs(h.x - o.x) > 2) o.face = h.x < o.x ? -1 : 1; }
// 공격 시트 시작: 시트가 있으면 내려찍는/중간 프레임(hitSec)에 hit, 없으면 기존처럼 즉시 now + 경고 1회.
// 가정(기존 규칙 확인): Rine 기본 공격의 지연 타격은 사거리를 다시 보지 않고 "공격자·대상이 살아 있나"만 본다 → 몬스터·보스도 같게(시작 뒤 Rine가 사거리 밖으로 나가도 피해 유효). 보스 내려찍기는 기존대로 예고 원 안에 있어야 맞는다.
function startAtk(world, o, h, sheetId, hitFrame, hit, now) {
  o.atkT = 0; o.atkDir = unit(h.x - o.x, h.y - o.y);
  const m = animMeta(sheetId);
  if (!m) { warnOnce(sheetId, '공격 시트 없음 → 기존 2프레임, 피해 즉시'); now(); return; }
  world.timers.push({ t: hitSec(m, hitFrame), fn: hit });
}

// Rine 이동(SPEC 5장 2항 확장). 공격·피격 시트 재생 중에는 움직이지 않는다. 걷기 시트는 h.moving으로 고른다(anim.js stepAnim).
// 활: 사거리 밖이면 접근, 위험 거리(KITE_DIST, 보스 KITE_DIST_BOSS) 안이면 위협 반대로 후퇴(벽이면 옆으로 우회)하고 후퇴 중에도 사거리 안이면 공격. 적이 없으면 활동 반경 중앙으로 천천히 복귀.
// 단검: 사거리 밖이면 DASH_SPEED로 돌진, 보스 내려찍기 예고 원 안이면 밖으로 회피, HP가 낮고 적이 가까우면 잠깐 후퇴, 공격 사이엔 타깃 주변을 도는 짧은 스텝.
// 가정: 타깃은 가장 가까운 적(공격·스킬과 같은 대상). 후퇴·회피 중 얼굴은 이동 방향, 스텝·정지 중 얼굴은 타깃 쪽.
function moveHero(state, world, st, dt, target) {
  const h = world.hero, bow = state.weapon === 'bow', range = WEAPONS[state.weapon].range, E = enemies(world), Z = zoneOf(world);
  h.retreatT = Math.max(0, h.retreatT - dt); h.retreatCd = Math.max(0, h.retreatCd - dt); h.strafeT = Math.max(0, h.strafeT - dt);
  if (bow && target) h.kiting = inDanger(h, E, h.kiting);
  const gs = state.weapon === 'greatsword', dashV = gs ? GREATSWORD.dash : DASH_SPEED, slam = world.telegraphs.find((t) => !t.ice && dist(h, t) <= t.r + (bow ? RETREAT.dodgePad : gs ? GREATSWORD.slamPad : DAGGER_GUARD.slamPad));   // 단검은 더 멀리 빠진다(12/05)   // 보스 예고 원(내려찍기·룬). 얼음 장판(감속만)은 피하지 않는다
  if (animBusy(h.anim) && !(bow && (h.kiting || slam) && h.anim.name === 'bow') && !(gs && slam && h.anim.name === 'greatsword')) return;   // 활 후퇴·예고 원 회피 중엔 쏘는 동작 중에도 움직인다(물러나며 쏨). 대검도 휘두르는 0.5초 동안 예고 원이 닿으면 물러난다(느린 동작이 회피를 막지 않게, 12/05)
  let dir = null, speed = st.speed, approach = false, strafe = false;
  if (!target) {
    h.kiting = false;
    const cx = (Z.x0 + Z.x1) / 2, cy = (Z.y0 + Z.y1) / 2;
    if (Math.hypot(cx - h.x, cy - h.y) > 12) { dir = unit(cx - h.x, cy - h.y); speed = IDLE_RETURN; }
  } else {
    const d = dist(h, target), toT = unit(target.x - h.x, target.y - h.y);
    if (bow && slam) { dir = dist(h, slam) > 1 ? unit(h.x - slam.x, h.y - slam.y) : unit(-toT.x, -toT.y); speed = st.speed * KITE_SPEED; h.fdir = null; }   // 12/05: 활도 예고 원 밖으로(서리엄니 돌진 → 내려찍기 연속을 활이 못 피하던 문제, sim --bigboss S50)
    else if (bow) {
      if (h.kiting) { dir = kiteDir(h, E, zoneOf(world), h.fdir); h.fdir = dir; speed = st.speed * KITE_SPEED; } else { h.fdir = null; if (d > range) { dir = toT; approach = true; } }
    } else {
      if (!h.retreatT && h.retreatCd <= 0 && h.hp / (h.maxHp || 1) < RETREAT.hp && d <= RETREAT.near) { h.retreatT = RETREAT.sec; h.retreatCd = RETREAT.cd; }
      if (slam) { dir = wallSlide(h, dist(h, slam) > 1 ? unit(h.x - slam.x, h.y - slam.y) : unit(-toT.x, -toT.y), Z); speed = dashV; }   // 예고 원 밖으로(중심이면 적 반대쪽). 12/05 QA2: 구석에서 벽으로 밀려 못 빠지던 것 → 벽을 따라 미끄러진다(wallSlide)
      else if (h.retreatT > 0) dir = fleeDir(h, E, Z, RETREAT.near);
      else if (d > range) { dir = toT; approach = true; speed = dashV; }
      else strafe = h.strafeT > 0;
    }
  }
  const p0 = { x: h.x, y: h.y };
  const ice = world.telegraphs.find((t) => t.ice && dist(h, t) <= t.r); if (ice) speed *= 1 - ice.slow;   // 얼음 장판 위 감속(서리엄니)
  if (strafe) { const q = arcStep(h, target, h.strafeSide, STRAFE.speed * (ice ? 1 - ice.slow : 1), dt, Z); h.x = q.x; h.y = q.y; h.strafeSide = q.side; }   // 원호(접선) 스텝: 위/아래 포함, 벽이면 반대로
  else if (dir) { const k = approach ? approachStep(dist(h, target), range, speed, dt) : speed * dt; h.x += dir.x * k; h.y += dir.y * k; }
  if (h.x > Z.x1) h.x = Math.max(Z.x1, h.x - PANEL_ZONE.slide * dt);   // 패널이 열려 반경이 줄면 밀려나듯(순간 이동 대신) 왼쪽으로
  clampTo(h, { ...Z, x1: Math.max(Z.x1, h.x) });
  if (dist(h, p0) > 0.01) { h.moving = true; if (!strafe && dir && Math.abs(dir.x) > 0.05) h.face = dir.x < 0 ? -1 : 1; }
}

export function updateCombat(state, world, dt, rng = Math.random) {
  world.t += dt; stepZone(world, dt);
  world.stats ||= { t: 0, shots: 0, farShots: 0, arrowHit: 0, arrowMiss: 0, arrowLost: 0, monAtk: 0, closeT: 0 };   // 직접 만든 world(테스트)도 측정 가능하게
  const h = world.hero;
  syncHeroHp(state, world);                                               // 최대 HP가 바뀌면 현재 HP도 비율 유지
  if (h.dead) { h.deadTimer -= dt; if (h.deadTimer <= 0) reviveHero(state, world); }
  for (const id in world.cooldowns) world.cooldowns[id] = Math.max(0, world.cooldowns[id] - dt);
  for (const b of world.buffs) b.t -= dt;
  world.buffs = world.buffs.filter((b) => b.t > 0);
  for (const t of world.timers) t.t -= dt;
  const due = world.timers.filter((t) => t.t <= 0);
  world.timers = world.timers.filter((t) => t.t > 0);
  for (const t of due) t.fn();
  h.flash = Math.max(0, h.flash - dt); h.hurtT = Math.max(0, (h.hurtT || 0) - dt); h.lunge = Math.max(0, h.lunge - dt);
  for (const tx of world.texts) tx.t += dt;
  world.texts = world.texts.filter((t) => t.t < t.life);
  updateParticles(world.particles, dt);
  stepShake(world, dt); stepAmbient(world.amb, chapterOf(state.stage.current), dt);   // 흔들림·분위기 입자(챕터가 바뀌면 입자 교체)
  stepSheets(world.sheets, dt, animMeta, (o) => o.hp > 0 && o.rage && world.boss === o);
  stepWeaponFx(state, world, dt);                                         // 무기 강화 이펙트(입자·잔상·번쩍임). 전투 rng는 쓰지 않는다
  const stepHeroAnim = () => stepAnim(h.anim, dt, h.moving, (n) => heroMeta(state, n));   // 이동을 정한 뒤에 불러야 걷기/대기 시트가 이번 프레임 이동과 맞는다
  h.moving = false;
  if (world.edge && (world.edge.t += dt) >= world.edge.dur) world.edge = null;   // 가장자리 플래시·이동 잔상 수명
  if (world.trail && (world.trail.t += dt) >= world.trail.life) world.trail = null;
  for (const f of world.fx) f.t += dt;
  world.fx = world.fx.filter((f) => f.t < f.life);
  updateDrops(state, world, dt);                                          // 필드 드랍: 떠 있다가 Rine에게 날아와 자동 획득(사망 중에도)
  if (h.dead) { stepHeroAnim(); return; }

  const st = heroStats(state, world), w = WEAPONS[state.weapon];
  const target = nearest(world, h);
  if (target) {
    const d = dist(h, target);
    h.dx = (target.x - h.x) / (d || 1); h.dy = (target.y - h.y) / (d || 1);
    if (Math.abs(h.dx) > 0.05) h.face = h.dx < 0 ? -1 : 1;                // 기본: 타깃을 바라봄(이동 중이면 moveHero가 이동 방향으로 덮어씀)
  }
  h.atkTimer -= dt;
  if (target && h.atkTimer <= 0 && h.anim.name !== 'cast' && dist(h, target) <= w.range) {   // 시전 중엔 기본 공격 정지         // 공격이 먼저: 이동 중이라도 사거리 안이면 즉시 멈추고 공격(이번 프레임 이동 없음)
    h.atkTimer = w.gap / (1 + st.aspd);
    world.stats.shots++; if (dist(h, target) > STAT_FAR) world.stats.farShots++;
    h.lunge = 0.12;
    const wn = state.weapon;                                              // 공격 시트 재생 → 프레임 중간에 실제 타격
    requestAnim(h.anim, wn);
    if (wn === 'dagger') { h.strafeN = (h.strafeN || 0) + 1; if (h.strafeN % STRAFE.flip === 0) h.strafeSide = -h.strafeSide; h.strafeT = animSec(heroMeta(state, wn), wn) + STRAFE.dur; }   // 베기 시트가 끝난 뒤 짧은 원호 스텝(flip번마다 도는 방향을 바꿈)
    const again = () => { if (!h.dead && target.hp > 0 && state.weapon === wn) strike(state, world, st, target, st.echo, wn === 'bow', rng); };   // 메아리 시위: 같은 대상에 echo 배 추가 타격
    world.timers.push({ t: animSec(heroMeta(state, wn), wn) / 2, fn: () => { if (!h.dead && target.hp > 0 && state.weapon === wn) { if (wn === 'dagger') slashFx(world, target); else if (wn === 'greatsword') swingFx(world, target); strike(state, world, st, target, 1, wn === 'bow', rng); if (st.echo > 0) world.timers.push({ t: SKILLS.echo_draw.gap, fn: again }); } } });
  }
  if (!world.noAutoSkill) autoSkill(state, world, rng);                  // 스킬은 항상 자동 발동(12/05 오토 토글 삭제, noAutoSkill = 테스트 전용 끔). 이동보다 먼저(걷던 중 발동하면 이번 프레임은 멈춤)
  moveHero(state, world, st, dt, target);
  stepHeroAnim();
  updateSummons(state, world, st, dt, rng);                               // 정령 사격·분신 근접(10A)
  updateZones(state, world, st, dt, rng);                                 // 장판 틱 피해·수명
  for (const m of [...enemies(world)]) tickDot(state, world, m, dt);      // 중독 틱

  // 몬스터: 다가와서(속도 = MON.speed × 블록 배율 m.spd × 감속) 28px 안에서 1.5초마다 공격. 공격 시트(<id>_atk)가 있으면 중간 프레임에 피해(죽은 몬스터는 안 때림), 없으면 즉시. 견인 장판 안이면 중심 쪽으로 끌려간다.
  world.stats.t += dt; if (world.monsters.some((m) => dist(m, h) <= STAT_FAR * 0.67)) world.stats.closeT += dt;   // 측정: 근접 노출 시간(몬스터가 40px 안)
  for (const m of world.monsters) {
    m.flash = Math.max(0, m.flash - dt); stepKnock(m, dt);
    if (world.zones.length) { const p = zonePull(world.zones, m, dt); m.x = p.x; m.y = p.y; }
    const d = dist(m, h);
    m.stun = Math.max(0, (m.stun || 0) - dt); if (m.slowT > 0) m.slowT -= dt;   // 감속 룬 남은 초
    m.moving = d > MON.range * 0.9 && !(m.stun > 0);                       // 피격 경직 중엔 멈춤
    const mx0 = m.x, my0 = m.y;
    if (m.moving) { const v = MON.speed * (m.spd || 1) * (1 - Math.max(zoneSlow(world.zones, m), m.slowT > 0 ? RUNES.frost.slow : 0)); m.x += ((h.x - m.x) / d) * v * dt; m.y += ((h.y - m.y) / d) * v * dt; }
    if (dt > 0) { m.vx = (m.x - mx0) / dt; m.vy = (m.y - my0) / dt; }       // 화살 선도 조준용 속도   // 블록별 이동 속도 배율(BLOCK_COMP spd), 덩굴 그물 감속
    faceTo(m, h);
    if (m.atkT != null) m.atkT += dt;
    m.atkTimer -= dt;
    if (d <= MON.range && m.atkTimer <= 0) { m.atkTimer = MON.atkGap; world.stats.monAtk++; startAtk(world, m, h, m.id + '_atk', ACTOR_ANIM.monHitFrame, () => { if (m.hp > 0) damageHero(state, world, m.atk, { id: m.id, kind: 'mon' }); }, () => damageHero(state, world, m.atk, { id: m.id, kind: 'mon' })); }
  }
  if (world.boss) { world.boss.flash = Math.max(0, world.boss.flash - dt); stepKnock(world.boss, dt); updateBoss(state, world, world.boss, dt); }

  // 투사체
  for (const p of world.projectiles) {
    if (p.team === 'hero') {
      if (p.dead) continue;                                               // 상한으로 밀려난 것
      p.t = (p.t || 0) + dt;
      if (p.kind === 'boom') { stepBoom(state, world, st, p); continue; }
      if (p.aim) {                                                        // 평타 화살: 선도 조준 + 약한 유도 + 판정 반경, 대상이 죽으면 근처 적으로
        if (p.target.hp <= 0) { const n = nearest(world, p); if (!n || dist(n, p) > HIT.retarget) { p.dead = true; arrowStat(world, p, 'arrowLost'); continue; } p.target = n; }
        const a = leadPoint(p.x, p.y, p.target, p.speed), step = p.speed * dt;
        p.ang = steerAngle(p.ang, Math.atan2(a.y - p.y, a.x - p.x), HIT.turn * dt);
        const ox = p.x, oy = p.y; p.x += Math.cos(p.ang) * step; p.y += Math.sin(p.ang) * step;
        const tx = p.target.x, ty = p.target.y - 20, ex = p.x - ox, ey = p.y - oy, k = Math.max(0, Math.min(1, ((tx - ox) * ex + (ty - oy) * ey) / (step * step || 1)));   // 이번 프레임 이동 선분과 조준점 최단 거리(빠른 화살이 건너뛰지 않게)
        if (Math.hypot(ox + ex * k - tx, oy + ey * k - ty) <= hitRadius(p.target)) { p.dead = true; arrowStat(world, p, p.res.miss ? 'arrowMiss' : 'arrowHit'); if (p.res.graze) world.stats.arrowGraze = (world.stats.arrowGraze || 0) + 1; applyResult(state, world, p.target, p.res); }
        else if (p.t >= p.life) { p.dead = true; arrowStat(world, p, 'arrowLost'); }
        continue;
      }
      if (p.target.hp <= 0) { const n = p.turn ? nearest(world, p) : null; if (!n) { p.dead = true; arrowStat(world, p, 'arrowLost'); continue; } p.target = n; }   // 휘는 화살은 다른 적으로
      const dx = p.target.x - p.x, dy = p.target.y - 20 - p.y, d = Math.hypot(dx, dy), step = p.speed * dt;
      p.ang = p.turn ? steerAngle(p.ang, Math.atan2(dy, dx), homingTurn(p.turn, p.t) * dt) : Math.atan2(dy, dx);
      if (d <= step + (p.turn ? 10 : 4)) { p.dead = true; if (p.boom) explode(state, world, p); else { arrowStat(world, p, p.res.miss ? 'arrowMiss' : 'arrowHit'); applyResult(state, world, p.target, p.res); } }
      else if (p.turn) { p.x += Math.cos(p.ang) * step; p.y += Math.sin(p.ang) * step; if ((p.life -= dt) <= 0) { p.dead = true; arrowStat(world, p, 'arrowLost'); } }
      else { p.x += (dx / d) * step; p.y += (dy / d) * step; }
    } else {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (Math.hypot(p.x - h.x, p.y - (h.y - 20)) <= 14) { p.dead = true; damageHero(state, world, p.dmg, p.by); }
      else if (p.life <= 0) p.dead = true;
    }
  }
  world.projectiles = world.projectiles.filter((p) => !p.dead);

  // 보스 내려찍기 예고 → 폭발
  for (const t of world.telegraphs) {
    t.t -= dt;
    if (t.ice) { if ((t.tickT -= dt) <= 0) { t.tickT += t.tick; if (t.dmg > 0 && Math.hypot(h.x - t.x, h.y - t.y) <= t.r) damageHero(state, world, t.dmg, t.by); } if (t.t <= 0) t.done = true; continue; }   // 얼음 장판: tick마다 안에 있으면 피해, 폭발 없음
    if (t.t <= 0) { t.done = true; if (Math.hypot(h.x - t.x, h.y - t.y) <= t.r) damageHero(state, world, t.dmg, t.by); }
  }
  world.telegraphs = world.telegraphs.filter((t) => !t.done);
  vaultPush(world);                                                       // 보물 던전: 기둥·방 벽 밀어내기(영웅·보스, vault.js)
}
