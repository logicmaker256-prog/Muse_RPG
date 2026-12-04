let B = null;      // 戦闘中の一時状態
function floorEnemies(floor) {
  const scale = 1 + (floor - 1) * 0.28;
  const mk = (base, n) => { const e = { ...base, eid: base.id, maxhp: Math.round(base.hp * scale), hp: Math.round(base.hp * scale), atk: Math.round(base.atk * scale), def: Math.round(base.def * scale), gauge: 0, id: Math.random().toString(36).slice(2, 8) }; return e; };
  if (floor === 5) return [mk(ENEMIES[5])];
  if (floor === 10) return [mk(ENEMIES[7]), mk(ENEMIES[0])];
  const pool = ENEMIES.slice(0, Math.min(5, 2 + Math.ceil(floor / 2)));
  const n = 2 + Math.floor(Math.random() * 2) + (floor >= 7 ? 1 : 0);
  const list = [];
  for (let i = 0; i < n; i++) list.push(mk(pool[Math.floor(Math.random() * pool.length)]));
  if (floor >= 7) list.push(mk(ENEMIES[6]));
  return list;
}
function startRun() {
  const members = ['hero', ...G.party];
  B = { floor: 1, pendingExp: 0, pendingGold: 0, log: [], over: false, won: false, heroReady: false, time: 0, hpMap: {}, retreated: false, bossTile: false, dir: 1, mapMode: '3d' };
  for (const key of members) B.hpMap[key] = unitStats(key).hp;
  genMap();
}
function startBattle(kind) {
  B.inBattle = true; B.battleKind = kind; B.over = false; B.won = false; B.heroReady = false; B.log = [];
  const members = ['hero', ...G.party];
  B.units = members.map(key => {
    const st = unitStats(key);
    return { key, name: key === 'hero' ? G.hero.name : charDef(key).name, job: key === 'hero' ? G.hero.job : charDef(key).job,
      rarity: key === 'hero' ? null : charDef(key).rarity, personality: key === 'hero' ? null : charDef(key).personality,
      lv: key === 'hero' ? G.hero.lv : G.owned[key].lv,
      maxhp: st.hp, hp: Math.max(0, Math.min(st.hp, B.hpMap[key])), mp: 20 + ((key === 'hero' ? G.hero.lv : G.owned[key].lv) - 1) * (['僧侶', '魔法使い', 'エルフ'].includes(key === 'hero' ? G.hero.job : charDef(key).job) ? 4 : 2), maxmp: 20 + ((key === 'hero' ? G.hero.lv : G.owned[key].lv) - 1) * (['僧侶', '魔法使い', 'エルフ'].includes(key === 'hero' ? G.hero.job : charDef(key).job) ? 4 : 2), atk: st.atk, def: st.def, mag: st.mag, interval: st.interval, range: st.range,
      gauge: 0, row: G.rows[key] || ((key === 'hero' ? G.hero.job : charDef(key).job) === '戦士' || (key !== 'hero' && charDef(key).job === '盗賊') ? 'front' : 'back'), cover: null, deadLogged: B.hpMap[key] <= 0 };
  });
  if (kind === 'boss') B.enemies = floorEnemies(10);
  else if (B.floor === 5 && kind === 'tile' && !B.midBossDone) { B.enemies = floorEnemies(5); B.midBoss = true; }
  else B.enemies = floorEnemies(B.floor);
  blog(`―― ${B.floor}階 ―― ${B.enemies.map(e => e.name).join('、')} が現れた！`);
  show('scr-battle'); renderBattle();
  if (rafId) clearTimeout(rafId);
  rafId = setTimeout(() => battleLoop(), 33);
}
function spellMul(u) { return 1 + ((u.lv || 1) - 1) * 0.15; } // 呪文の威力倍率（レベルで上昇）
function blog(t) { B.log.push(t); if (B.log.length > 60) B.log.shift(); }
function aliveEnemies() { return B.enemies.filter(e => e.hp > 0); }
function aliveAllies() { return B.units.filter(u => u.hp > 0); }
function damage(target, amount, isEnemy) {
  const dmg = Math.max(1, Math.round(amount * (0.9 + Math.random() * 0.2)));
  target.hp = Math.max(0, target.hp - dmg);
  return dmg;
}
function isEnemyUnit(u) { return !!u.isEnemy; }
function physicalDamage(src, dst, rowOfSrc) {
  let base = src.atk - dst.def * 0.6;
  if (!isEnemyUnit(src) && src.range === 'melee' && rowOfSrc === 'back') base *= 0.6;
  return damage(dst, base, false);
}
/* --- 自律判断：知覚→判断→実行 --- */
function decide(u) {
  const foes = aliveEnemies(), allies = aliveAllies();
  const lowestAlly = allies.slice().sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
  const lowestFoe = foes.slice().sort((a, b) => a.hp - b.hp)[0];
  const strongestFoe = foes.slice().sort((a, b) => b.atk - a.atk)[0];
  if (u.job === '僧侶') {
    if (lowestAlly && lowestAlly.hp / lowestAlly.maxhp < 0.7 && u.mp >= 4) return { type: 'heal', target: lowestAlly, reason: `${lowestAlly.name}のHPがピンチ→回復` };
    const undead = foes.find(e => e.undead);
    if (undead) return { type: 'attack', target: undead, holy: true, reason: 'アンデッドを発見→聖なる攻撃' };
    return { type: 'attack', target: lowestFoe, reason: '回復は不要→攻撃' };
  }
  if (u.job === '魔法使い') {
    if (foes.length >= 3 && u.mp >= 8) return { type: 'aoe', reason: `敵が${foes.length}体固まっている→範囲魔法` };
    if (u.mp >= 5 && (u.rarity === 'C' ? Math.random() < 0.3 : true)) return { type: 'spell', target: strongestFoe, reason: '一番強い敵→単体魔法' };
    return { type: 'attack', target: lowestFoe, reason: 'MP温存→通常攻撃' };
  }
  if (u.job === '戦士') {
    if (lowestAlly && lowestAlly !== u && lowestAlly.hp / lowestAlly.maxhp < 0.3 && (u.rarity === 'A' || u.rarity === 'S' || u.rarity === 'SS')) return { type: 'cover', target: lowestAlly, reason: `${lowestAlly.name}が危ない→かばう` };
    return { type: 'attack', target: u.personality === '猪突' ? strongestFoe : lowestFoe, reason: u.personality === '猪突' ? '一番強い敵に突撃' : '倒しやすい敵から処理' };
  }
  if (u.job === '盗賊') {
    if (Math.random() < 0.15) return { type: 'steal', target: lowestFoe, reason: '敵の懐が甘い→盗む' };
    return { type: 'attack', target: lowestFoe, reason: 'HPの低い敵を狙う' };
  }
  if (lowestAlly && lowestAlly.hp / lowestAlly.maxhp < 0.5 && u.mp >= 5 && Math.random() < 0.5) return { type: 'heal', target: lowestAlly, small: true, reason: `${lowestAlly.name}を支援→小回復` };
  return { type: 'attack', target: lowestFoe, reason: '弓で安全圏から攻撃' };
}
function allyAct(u) {
  const d = decide(u);
  if (d.type === 'heal') { u.mp -= d.small ? 5 : 4; const amt = Math.round((u.mag * (d.small ? 1.0 : 1.8)) * spellMul(u) * (0.9 + Math.random() * 0.2)); d.target.hp = Math.min(d.target.maxhp, d.target.hp + amt); blog(`💚 ${u.name}：「${d.small ? '癒しの風' : 'ヒール'}！」 ${d.target.name}を${amt}回復（${d.reason}）`); }
  else if (d.type === 'aoe') { u.mp -= 8; blog(`🔥 ${u.name}：「メテオ！」 （${d.reason}）`); for (const e of aliveEnemies()) { const dmg = damage(e, u.mag * 1.1 * spellMul(u) - e.def * 0.4); blog(`　${e.name}に${dmg}`); } }
  else if (d.type === 'spell') { u.mp -= 5; const dmg = damage(d.target, u.mag * 1.7 * spellMul(u) - d.target.def * 0.4); blog(`✨ ${u.name}：「ファイアボール！」 ${d.target.name}に${dmg}（${d.reason}）`); }
  else if (d.type === 'cover') { u.cover = d.target.key; blog(`🛡️ ${u.name}：${d.reason}`); }
  else if (d.type === 'steal') { const g = 10 + Math.floor(Math.random() * 20); B.pendingGold += g; const dmg = physicalDamage(u, d.target, u.row); blog(`💰 ${u.name}：${d.reason}。${g}G盗んで${dmg}ダメージ`); }
  else { const dmg = physicalDamage(u, d.target, u.row); blog(`${d.holy ? '🌟' : '⚔️'} ${u.name}：${d.reason}。${d.target.name}に${d.holy ? Math.round(dmg * 1.5) : dmg}ダメージ`); if (d.holy) d.target.hp = Math.max(0, d.target.hp - Math.round(dmg * 0.5)); }
  checkDeaths();
}
function heroAct(targetEnemy, useSkill) {
  const u = B.units[0];
  if (!B || B.over || u.hp <= 0 || !B.heroReady) return false;
  if (useSkill) {
    if (u.mp < 6) { blog('MPが足りない！'); return false; }
    u.mp -= 6;
    if (u.job === '僧侶' || u.job === 'エルフ') { const amt = Math.round(u.mag * 1.2 * spellMul(u)); for (const a of aliveAllies()) a.hp = Math.min(a.maxhp, a.hp + amt); blog(`💚 ${u.name}：「${u.job === '僧侶' ? 'エリアヒール' : '精霊の加護'}！」 全体を${amt}回復`); }
    else if (u.job === '魔法使い') { blog(`🔥 ${u.name}：「メテオ！」`); for (const e of aliveEnemies()) { const dmg = damage(e, u.mag * 1.3 * spellMul(u) - e.def * 0.4); blog(`　${e.name}に${dmg}`); } }
    else { const t = targetEnemy && targetEnemy.hp > 0 ? targetEnemy : aliveEnemies()[0]; if (t) { const dmg = damage(t, u.atk * 1.8 - t.def * 0.6); blog(`💥 ${u.name}のスキル強撃：${t.name}に${dmg}`); } }
  } else {
    const t = targetEnemy && targetEnemy.hp > 0 ? targetEnemy : aliveEnemies()[0];
    if (!t) return false;
    const dmg = physicalDamage(u, t, u.row);
    blog(`⚔️ ${u.name}の攻撃：${t.name}に${dmg}ダメージ`);
  }
  u.gauge = 0; B.heroReady = false;
  checkDeaths();
  return true;
}
function enemyAct(e) {
  const allies = aliveAllies(); if (!allies.length) return;
  const front = allies.filter(a => a.row === 'front');
  const pool = front.length && Math.random() < 0.72 ? front : allies;
  let t = pool[Math.floor(Math.random() * pool.length)];
  const coverer = B.units.find(a => a.hp > 0 && a.cover === t.key);
  if (coverer && coverer !== t) { blog(`🛡️ ${coverer.name}が${t.name}をかばった！`); t = coverer; }
  const dmg = damage(t, e.atk - t.def * 0.6);
  blog(`👾 ${e.name}の攻撃：${t.name}に${dmg}ダメージ`);
  checkDeaths();
}
function checkDeaths() {
  for (const e of B.enemies) if (e.hp <= 0 && !e.counted) { e.counted = true; B.pendingExp += e.exp; B.pendingGold += e.gold; blog(`🎉 ${e.name}を倒した！（経験値${e.exp}／${e.gold}G）`); }
  for (const u of B.units) if (u.hp <= 0 && !u.deadLogged) { u.deadLogged = true; blog(`💀 ${u.name}が倒れた…`); }
  if (aliveEnemies().length === 0 && !B.over) { B.over = true; B.won = true; }
  if (aliveAllies().length === 0 && !B.over) { B.over = true; B.won = false; }
}
function battleStep(dt) {
  if (!B || B.over) return;
  B.time += dt;
  for (const u of B.units) {
    if (u.hp <= 0) continue;
    u.mp = Math.min(u.maxmp, u.mp + dt * 0.7);
    if (u.key === 'hero') { if (!B.heroReady) { u.gauge += dt / u.interval * 100; if (u.gauge >= 100) { u.gauge = 100; B.heroReady = true; } } continue; }
    u.gauge += dt / u.interval * 100;
    if (u.gauge >= 100) { u.gauge = 0; u.cover = null; allyAct(u); if (B.over) return; }
  }
  for (const e of B.enemies) {
    if (e.hp <= 0) continue;
    e.isEnemy = true;
    e.gauge += dt / e.interval * 100;
    if (e.gauge >= 100) { e.gauge = 0; enemyAct(e); if (B.over) return; }
  }
}
function finishRun(win) {
  const logs = [];
  if (win || B.retreated) {
    const members = ['hero', ...G.party];
    for (const key of members) gainExp(key, B.pendingExp, logs);
    G.gold += B.pendingGold;
    G.coins += Math.floor(B.pendingGold / 10);
    if (B.floor >= 10 && win) G.deepest = 10;
    saveLocal();
    return { ok: true, exp: B.pendingExp, gold: B.pendingGold, logs };
  }
  return { ok: false, exp: 0, gold: 0, logs: ['全滅…この冒険の報酬は失われた'] };
}

/* ===== 画面 ===== */
