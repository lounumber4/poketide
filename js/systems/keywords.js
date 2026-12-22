// Form traits are one stat group. Replace the whole group on ascension.
G.Keywords = (() => {
  const traits = {}
  function trait(names, stats, summary) {
    for (const name of names.split(' ')) traits[name] = {stats, summary}
  }
  trait('Vigilance', {armorPct:.10, contactLess:.08}, '+10% armor, 8% less contact damage')
  trait('Ward', {reduce:.10, ward:.35}, '10% less damage, longer protection after a hit')
  trait('Flying', {dodge:.06, spd:.05, flight:1}, '+6% dodge, +5% speed, cross walls and water')
  trait('Frost', {slow:.15}, '15% chance to chill on hit')
  trait('Deathtouch', {poison:.15, execute:.03}, '15% poison, 3% chance to execute lesser foes')
  trait('Lifelink', {lifesteal:.04}, 'Recover 4% of spell damage')
  trait('Decay', {poison:.18, decay:.10}, '18% poison, +10% damage to poisoned foes')
  trait('Haste', {atkSpd:.10, spd:.08}, '+10% cast speed, +8% speed')
  trait('Burn', {burn:.15, burnPower:.15}, '15% chance to ignite, +15% burn damage')
  trait('Trample', {dmg:.12, area:.10, knock:.10}, '+12% damage, +10% area and knockback')
  trait('Regeneration', {regen:1.2, heal:.10}, '+1.2 HP per second, +10% healing')
  trait('Charge Leap Pursuit', {spd:.08, critDmg:.08}, '+8% speed and critical damage')
  trait('Radiance Healing', {heal:.12, hpPct:.08}, '+12% healing, +8% max HP')
  trait('Reach Pierce Precision', {crit:.08, range:.10, area:.10}, '+8% critical chance, +10% range and area')
  trait('Rally', {xp:.12, pickup:.08}, '+12% XP, +8% pickup range')
  trait('Command', {cdr:.08, luck:10}, '8% shorter cooldowns, +10 luck')
  trait('Control', {area:.12, slow:.08}, '+12% area, 8% chance to chill')
  trait('Illusion', {dodge:.08, dur:.10}, '+8% dodge, +10% duration')
  trait('Surge', {atkSpd:.12, crit:.04}, '+12% cast speed, +4% critical chance')
  trait('Summon', {dur:.15, gold:.12}, '+15% duration, +12% gold')
  function bonuses(c) {
    const group = {}
    for (const name of c.keywords) G.Stats.add(group, traits[name].stats)
    return group
  }
  return {traits, bonuses}
})()
