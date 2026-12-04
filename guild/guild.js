let currentChar = null;
function renderPartyView() {
  const keys = ['hero', ...Object.keys(G.owned)];
  $('equipList2').innerHTML = keys.map(k => {
    const job = k === 'hero' ? G.hero.job : charDef(k).job;
    const name = k === 'hero' ? G.hero.name + '（主人公）' : charDef(k).name;
    const lv = k === 'hero' ? G.hero.lv : G.owned[k].lv;
    const rar = k === 'hero' ? '' : `<span class="r${charDef(k).rarity}">【${charDef(k).rarity}】</span> `;
    const eq = G.equipped[k] || {};
    const eqText = ['weapon', 'clothes', 'shield'].map(sl => eq[sl] ? ITEMS.find(i => i.id === eq[sl]).name : 'なし').join('／');
    const inP = k === 'hero' || G.party.includes(k);
    return `<div class="card" data-open="${k}" style="cursor:pointer"><span style="font-size:26px">${CLASSES[job].face}</span> ${rar}<b>${name}</b>（${job} Lv${lv}）${inP ? '' : ' <span class="small">控え</span>'}<br><span class="small">装備：${eqText}</span><br><span class="small">タップで専用ページへ →</span></div>`;
  }).join('');
  for (const el of document.querySelectorAll('[data-open]')) el.addEventListener('click', () => { currentChar = el.dataset.open; show('scr-char'); renderCharPage(); });
}
const WEAPON_EMOJI = { ssword: '🗡️', lsword: '⚔️', mace: '🔨', staff: '🪄', sbow: '🏹', lbow: '🏹' };
const CLOTH_COLOR = { leather: '#8a5a2b', robe: '#5b3a8a', chain: '#8b93a5', plate: '#c7cede' };
function drawTachie(k) {
  const cv = $('tachie'); if (!cv || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  const job = k === 'hero' ? G.hero.job : charDef(k).job;
  const eq = G.equipped[k] || {};
  const clothItem = eq.clothes ? ITEMS.find(i => i.id === eq.clothes) : null;
  const clothColor = clothItem ? CLOTH_COLOR[clothItem.id] || '#7a6a55' : '#7a6a55';
  const hairColors = ['#6b4226', '#2b2b3a', '#b5533c', '#d9a441', '#5b7a99'];
  const hair = hairColors[(k.charCodeAt(0) + k.length) % hairColors.length];
  ctx.clearRect(0, 0, 300, 380);
  const g = ctx.createLinearGradient(0, 0, 0, 380); g.addColorStop(0, '#2a3350'); g.addColorStop(1, '#171c2c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 300, 380);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(150, 348, 62, 12, 0, 0, Math.PI * 2); ctx.fill();
  // 脚
  ctx.fillStyle = '#3a3f52'; ctx.fillRect(128, 268, 17, 74); ctx.fillRect(155, 268, 17, 74);
  ctx.fillStyle = '#22242e'; ctx.fillRect(124, 340, 24, 9); ctx.fillRect(152, 340, 24, 9);
  // 体（服で形と色が変わる）
  ctx.fillStyle = clothColor;
  if (clothItem && clothItem.id === 'robe') { ctx.beginPath(); ctx.moveTo(150, 128); ctx.lineTo(112, 282); ctx.lineTo(188, 282); ctx.closePath(); ctx.fill(); }
  else { ctx.fillRect(114, 128, 72, 150); ctx.fillRect(106, 128, 88, 26); }
  if (clothItem && (clothItem.id === 'chain' || clothItem.id === 'plate')) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(116, 160 + i * 28); ctx.lineTo(184, 160 + i * 28); ctx.stroke(); } }
  ctx.fillStyle = '#4a3520'; ctx.fillRect(112, 208, 76, 9); // ベルト
  // 腕
  ctx.fillStyle = clothColor; ctx.fillRect(94, 134, 16, 74); ctx.fillRect(190, 134, 16, 74);
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(102, 216, 8, 0, Math.PI * 2); ctx.arc(198, 216, 8, 0, Math.PI * 2); ctx.fill();
  // 頭と髪
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(150, 92, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(150, 80, 31, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(119, 62, 8, 44); ctx.fillRect(173, 62, 8, 44);
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(140, 94, 2.6, 0, Math.PI * 2); ctx.arc(160, 94, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a56a4a'; ctx.beginPath(); ctx.arc(150, 102, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // 職業アイコン（頭の横）
  ctx.font = '26px sans-serif'; ctx.fillText(CLASSES[job].face, 108, 44);
  // 武器（右手）
  if (eq.weapon) { ctx.font = '46px sans-serif'; ctx.fillText(WEAPON_EMOJI[eq.weapon] || '🗡️', 196, 232); }
  // 盾（左手）
  if (eq.shield) { ctx.font = eq.shield === 'lshield' ? '52px sans-serif' : '40px sans-serif'; ctx.fillText('🛡️', 52, 232); }
}
function renderCharPage() {
  const k = currentChar; if (!k) return;
  const job = k === 'hero' ? G.hero.job : charDef(k).job;
  const name = k === 'hero' ? G.hero.name + '（主人公）' : charDef(k).name;
  const lv = k === 'hero' ? G.hero.lv : G.owned[k].lv;
  const rar = k === 'hero' ? '' : `【${charDef(k).rarity}】`;
  const pers = k === 'hero' ? '' : `／性格：${charDef(k).personality}`;
  $('charTitle').textContent = `${rar}${name}`;
  const st = unitStats(k);
  $('charStats').innerHTML = `${job} Lv${lv}${pers}<br>HP ${st.hp}　攻撃 ${st.atk}　防御 ${st.def}　魔力 ${st.mag}`;
  // image/tachie/<キャラID>.png があれば実画像を、無ければ仮描画を使う
  const img = $('tachieImg'), cv = $('tachie');
  img.onload = () => { img.style.display = ''; cv.style.display = 'none'; };
  img.onerror = () => { img.style.display = 'none'; cv.style.display = ''; drawTachie(k); };
  img.src = 'image/tachie/' + k + '.png';
  const eq = G.equipped[k] || {};
  const slotName = { weapon: '武器', clothes: '服', shield: '盾' };
  $('charEquip').innerHTML = ['weapon', 'clothes', 'shield'].map(slot => {
    const cur = eq[slot] ? ITEMS.find(i => i.id === eq[slot]) : null;
    const candidates = ITEMS.filter(it => it.slot === slot && it.jobs.includes(job) && (G.items[it.id] > 0));
    return `<div class="card">${slotName[slot]}：<b>${cur ? cur.name : '（なし）'}</b><br>
      ${cur ? `<button data-uneq2="${slot}">はずす</button>` : ''}
      ${candidates.map(it => `<button data-eq3="${it.id}">${it.name}に変える</button>`).join('')}</div>`;
  }).join('');
  for (const el of document.querySelectorAll('[data-eq3]')) el.addEventListener('click', () => { equip(k, el.dataset.eq3); renderCharPage(); });
  for (const el of document.querySelectorAll('[data-uneq2]')) el.addEventListener('click', () => { unequip(k, el.dataset.uneq2); renderCharPage(); });
}

/* ===== 戦闘（リアルタイム） ===== */
let resetArmed = false, resetTimer = null;
function debugAddCoins() { G.coins += 1000; saveLocal(); renderStatus(); }
function debugReset(btn) {
  if (!resetArmed) {
    resetArmed = true;
    btn.textContent = '⚠️ 本当にリセットする？（もう一度押すと実行）';
    resetTimer = setTimeout(() => { resetArmed = false; btn.textContent = '🔄 ゲームをリセット（最初から）'; }, 3500);
    return;
  }
  clearTimeout(resetTimer); resetArmed = false;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  if (typeof location !== 'undefined' && location.reload) location.reload();
}
function renderGuild() { $('guildInfo').innerHTML = `<p class="small">所持キャラ：${Object.keys(G.owned).map(id => { const d = charDef(id); return `<span class="r${d.rarity}">${d.name}（${d.job}/${d.rarity}）</span>`; }).join('、')}</p>`; }
function renderGacha(results) {
  $('coinInfo').textContent = `所持コイン：${G.coins}`;
  if (results) $('gachaResult').innerHTML = results.map(r => `<div class="card"><img src="image/tachie/${r.char.id}.png" alt="" style="height:64px;vertical-align:middle;border-radius:6px;margin-right:8px" onerror="this.style.display='none'"><span class="r${r.char.rarity}">【${r.char.rarity}】${r.char.name}</span>（${r.char.job}／性格：${r.char.personality}）${r.isNew ? ' ✨NEW!' : ' 重複→限界突破！'}</div>`).join('');
}
function renderParty() {
  const members = ['hero', ...G.party];
  const rowOf = k => G.rows[k] || ((k === 'hero' ? G.hero.job : charDef(k).job) === '戦士' || (k !== 'hero' && charDef(k).job === '盗賊') ? 'front' : 'back');
  const chip = k => {
    const name = k === 'hero' ? G.hero.name + '（主人公）' : charDef(k).name;
    const job = k === 'hero' ? G.hero.job : charDef(k).job;
    const rar = k === 'hero' ? '' : `<span class="r${charDef(k).rarity}">${charDef(k).rarity}</span> `;
    return `<span style="display:inline-block;background:#31405f;border-radius:8px;padding:6px 8px;margin:3px">${CLASSES[job].face} ${rar}${name}<br><button data-moverow="${k}">${rowOf(k) === 'front' ? '後衛へ' : '前衛へ'}</button></span>`;
  };
  const front = members.filter(k => rowOf(k) === 'front'), back = members.filter(k => rowOf(k) === 'back');
  let html = `<div class="card"><b>現在の陣形（最大5人）</b>
  <div style="margin-top:6px">🛡️ <b>前衛</b>（敵に狙われやすい）<br>${front.length ? front.map(chip).join('') : '（なし）'}</div>
  <div style="margin-top:6px">🏹 <b>後衛</b>（狙われにくい／近接攻撃は弱くなる）<br>${back.length ? back.map(chip).join('') : '（なし）'}</div></div>`;
  html += Object.keys(G.owned).map(id => {
    const d = charDef(id), o = G.owned[id], inP = G.party.includes(id);
    return `<div class="card ${inP ? 'sel' : ''}" data-char="${id}"><span class="r${d.rarity}">【${d.rarity}】${d.name}</span>（${d.job} Lv${o.lv}${o.bt ? ' 突破' + o.bt : ''}／${d.personality}）<br><b>${inP ? `編成中・${rowOf(id) === 'front' ? '前衛' : '後衛'}` : '控え'}</b> <span class="small">タップで${inP ? '外す' : '編成する'}</span></div>`;
  }).join('');
  $('partyList').innerHTML = html;
  for (const el of document.querySelectorAll('[data-char]')) el.addEventListener('click', ev => {
    if (ev.target.dataset && ev.target.dataset.moverow) return;
    const id = el.dataset.char;
    if (G.party.includes(id)) G.party = G.party.filter(x => x !== id);
    else if (G.party.length < 4) G.party.push(id);
    saveLocal(); renderParty();
  });
  for (const el of document.querySelectorAll('[data-moverow]')) el.addEventListener('click', () => { const k = el.dataset.moverow; G.rows[k] = rowOf(k) === 'front' ? 'back' : 'front'; saveLocal(); renderParty(); });
}
function renderShop() {
  $('goldInfo').textContent = `所持ゴールド：${G.gold}G`;
  $('shopList').innerHTML = ITEMS.map(it => `<div class="card shop-item"><div class="info">${it.name}（${it.slot === 'weapon' ? '武器' : it.slot === 'clothes' ? '服' : '盾'}／${it.atk ? '攻撃+' + it.atk : ''}${it.def ? '防御+' + it.def : ''}${it.mag ? '魔力+' + it.mag : ''}）<br>${it.price}G　所持${G.items[it.id] || 0}<br><span class="small">装備できる職業：${it.jobs.join('・')}</span></div><button data-buy="${it.id}">買う</button></div>`).join('');
  for (const el of document.querySelectorAll('[data-buy]')) el.addEventListener('click', () => { buy(el.dataset.buy); renderShop(); });
}
const RARITY_ORDER = ['C', 'B', 'A', 'S', 'SS'];
const RARITY_FX = { C: ['#e8e8e8', '💊'], B: ['#6db3ff', '💊'], A: ['#c07dff', '🔮'], S: ['#ffd94d', '🌟'], SS: ['#ff9a3d', '👑'] };
let fxTimer = null;
function playGachaFx(results, done) {
  const best = results.reduce((a, r) => RARITY_ORDER.indexOf(r.char.rarity) > RARITY_ORDER.indexOf(a) ? r.char.rarity : a, 'C');
  const [color, emoji] = RARITY_FX[best];
  const fx = $('gachaFx'), cap = $('gachaCapsule'), glow = $('gachaGlow');
  const tach = $('gachaTachie');
  tach.style.display = 'none'; tach.classList.remove('pop');
  cap.style.display = ''; cap.textContent = emoji; cap.classList.remove('burst');
  glow.textContent = 'ガチャ…！'; glow.style.color = color;
  fx.classList.add('on');
  const finish = () => {
    if (fxTimer) { clearTimeout(fxTimer); fxTimer = null; }
    fx.classList.remove('on'); fx.onclick = null; done();
  };
  fx.onclick = finish;
  fxTimer = setTimeout(() => {
    cap.classList.add('burst');
    glow.textContent = `最高レア度：${best}！`;
    fxTimer = setTimeout(() => {
      const top = results.find(r => r.char.rarity === best);
      if (top) {
        cap.style.display = 'none';
        tach.onerror = () => { tach.style.display = 'none'; cap.style.display = ''; };
        tach.onload = () => { tach.classList.add('pop'); };
        tach.src = 'image/tachie/' + top.char.id + '.png';
        tach.style.display = '';
        glow.innerHTML = `<span class="r${best}">【${best}】${top.char.name}</span>（${top.char.job}）${top.isNew ? ' ✨NEW!' : ' 重複→限界突破！'}`;
      }
      fxTimer = setTimeout(finish, 1100);
    }, 650);
  }, 1100);
}
