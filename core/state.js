let G = null;      // セーブ対象の全体状態
function newState(heroName, heroJob) {
  return {
    hero: { name: heroName, job: heroJob, lv: 1, exp: 0 },
    gold: 500, coins: 1000,
    owned: { gald: { lv: 1, exp: 0, bt: 0 }, mina: { lv: 1, exp: 0, bt: 0 }, pipi: { lv: 1, exp: 0, bt: 0 } },
    party: ['gald', 'mina', 'pipi'],
    rows: {},           // charId or 'hero' -> 'front'|'back'
    items: {},          // itemId -> count
    equipped: {},       // charKey -> {weapon, clothes, shield}
    deepest: 0,
  };
}
function unitStats(key) {
  // key: 'hero' or roster id -> 実効ステータス（レベル・限界突破・装備込み）
  let job, lv, bt = 0;
  if (key === 'hero') { job = G.hero.job; lv = G.hero.lv; }
  else { const d = charDef(key); job = d.job; lv = G.owned[key].lv; bt = G.owned[key].bt; }
  const c = CLASSES[job];
  const grow = 1 + (lv - 1) * 0.12 + bt * 0.05;
  const st = { hp: Math.round(c.hp * grow), atk: Math.round(c.atk * grow), def: Math.round(c.def * grow), mag: Math.round(c.mag * grow), interval: c.interval, range: c.range };
  const eq = G.equipped[key] || {};
  for (const slot of ['weapon', 'clothes', 'shield']) {
    const it = ITEMS.find(i => i.id === eq[slot]);
    if (it) { st.atk += it.atk || 0; st.def += it.def || 0; st.mag += it.mag || 0; }
  }
  return st;
}
function gainExp(key, amount, logs) {
  const u = key === 'hero' ? G.hero : G.owned[key];
  u.exp += amount;
  while (u.exp >= expNeed(u.lv)) { u.lv++; u.exp = 0; if (logs) logs.push(`⬆️ ${key === 'hero' ? G.hero.name : charDef(key).name} はレベル${u.lv}になった！（経験値リセット）`); }
}

/* ===== セーブ（JSON／localStorage） ===== */
const SAVE_KEY = 'dungeonKouryakuSave';
function saveLocal() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) {} }
function loadLocal() { try { const r = localStorage.getItem(SAVE_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
function exportJSON() { return JSON.stringify(G, null, 2); }
function importJSON(text) { const obj = JSON.parse(text); if (!obj || !obj.hero || !obj.owned) throw new Error('bad save'); G = obj; saveLocal(); }

/* ===== ガチャ ===== */
function rollRarity(forceMin) {
  let r = Math.random() * 100, acc = 0, picked = 'C';
  for (const [rar, p] of RATES) { acc += p; if (r < acc) { picked = rar; break; } }
  const order = ['C', 'B', 'A', 'S', 'SS'];
  if (forceMin && order.indexOf(picked) < order.indexOf(forceMin)) picked = forceMin;
  return picked;
}
function pullOne(forceMin) {
  const rar = rollRarity(forceMin);
  const pool = ROSTER.filter(c => c.rarity === rar);
  const c = pool[Math.floor(Math.random() * pool.length)];
  let isNew = false;
  if (!G.owned[c.id]) { G.owned[c.id] = { lv: 1, exp: 0, bt: 0 }; isNew = true; }
  else G.owned[c.id].bt = Math.min(5, G.owned[c.id].bt + 1);
  return { char: c, isNew };
}
function pull(n) {
  const cost = n === 10 ? 1000 : 100;
  if (G.coins < cost) return null;
  G.coins -= cost;
  const results = [];
  for (let i = 0; i < n; i++) results.push(pullOne(n === 10 && i === n - 1 ? 'A' : null));
  saveLocal();
  return results;
}

/* ===== 商店 ===== */
function buy(itemId) {
  const it = ITEMS.find(i => i.id === itemId);
  if (!it || G.gold < it.price) return false;
  G.gold -= it.price; G.items[itemId] = (G.items[itemId] || 0) + 1; saveLocal(); return true;
}
function equip(charKey, itemId) {
  const it = ITEMS.find(i => i.id === itemId);
  if (!it || !(G.items[itemId] > 0)) return false;
  const job = charKey === 'hero' ? G.hero.job : charDef(charKey).job;
  if (!it.jobs.includes(job)) return false;
  G.equipped[charKey] = G.equipped[charKey] || {};
  const prev = G.equipped[charKey][it.slot];
  if (prev) G.items[prev] = (G.items[prev] || 0) + 1;
  G.items[itemId]--;
  G.equipped[charKey][it.slot] = itemId;
  saveLocal(); return true;
}


'use strict';
function unequip(charKey, slot) {
  const eq = G.equipped[charKey];
  if (!eq || !eq[slot]) return false;
  G.items[eq[slot]] = (G.items[eq[slot]] || 0) + 1;
  delete eq[slot];
  saveLocal(); return true;
}
