const $ = id => document.getElementById(id);
let curScreen = '';
function show(id) { curScreen = id; for (const s of document.querySelectorAll('.screen')) s.classList.remove('on'); $(id).classList.add('on'); renderStatus(); if (window.scrollTo) window.scrollTo(0, 0); }
let exploreTimer = null;
function exploreTick() {
  exploreTimer = setTimeout(exploreTick, 900); // 約0.9秒ごとにモンスターが自律行動
  if (!B || !B.map || B.inBattle || curScreen !== 'scr-explore') return;
  moveMonsters();
  if (!B.inBattle) renderExplore();
}
function renderStatus() {
  if (!G) { $('status').textContent = ''; return; }
  $('status').innerHTML = `<span>👤 ${G.hero.name}（${G.hero.job} Lv${G.hero.lv}）</span><span>💰 ${G.gold}G</span><span>🪙 ${G.coins}コイン</span><span>仲間 ${Object.keys(G.owned).length}人</span>`;
}
let rafId = null;
function renderBattle() {
  $('floorTitle').textContent = `🕳️ 始まりの洞窟 ${B.floor}階（あと${Math.max(0, 10 - B.floor)}階でボス）`;
  $('enemies').innerHTML = B.enemies.map((e, i) => `<div class="card enemy" data-enemy="${i}"><div class="face" style="position:relative;width:76px;height:76px;margin:0 auto;font-size:44px;line-height:76px"><span>${e.face}</span><img src="image/enemy/${e.eid}.png" alt="" onerror="this.remove()" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:8px"></div>${e.name}<div class="bar hp"><div style="width:${e.hp / e.maxhp * 100}%"></div></div><div class="bar gg"><div style="width:${e.gauge}%"></div></div></div>`).join('');
  for (const el of document.querySelectorAll('[data-enemy]')) el.addEventListener('click', () => { if (heroAct(B.enemies[+el.dataset.enemy], false)) renderBattle(); });
  $('allies').innerHTML = B.units.map(u => `<div class="card ally ${u.hp <= 0 ? 'dead' : ''}"><img src="image/tachie/${u.key}.png" alt="" style="height:56px;vertical-align:middle;border-radius:6px;margin-right:6px" onerror="this.style.display='none'"><span class="face">${CLASSES[u.job].face}</span> ${u.name}（${u.job}/${u.row === 'front' ? '前衛' : '後衛'}）<div class="bar hp"><div style="width:${u.hp / u.maxhp * 100}%"></div></div><div class="small">HP ${Math.ceil(u.hp)}/${u.maxhp} MP ${Math.floor(u.mp)}</div><div class="bar gg"><div style="width:${u.gauge}%"></div></div></div>`).join('');
  $('log').innerHTML = B.log.slice(-30).join('<br>');
  $('log').scrollTop = 99999;
  $('heroHint').textContent = B.heroReady ? '主人公の番！敵をタップで攻撃' : '';
  $('btnSkill').disabled = !B.heroReady;
}
function battleLoop(ts) {
  if (!B || !B.inBattle) return;
  battleStep(1 / 30);
  renderBattle();
  if (B.over) { onBattleEnd(); return; }
  rafId = setTimeout(() => battleLoop(), 33);
}
function onBattleEnd() {
  for (const u of B.units) B.hpMap[u.key] = Math.max(0, u.hp);
  B.inBattle = false;
  if (!B.won) { const r = finishRun(false); showResult('💀 ゲームオーバー（全滅）', r); return; }
  if (B.battleKind === 'boss') { const r = finishRun(true); showResult('🏆 ダンジョン制覇！', r); return; }
  if (B.midBoss) { B.midBoss = false; B.midBossDone = true; }
  B.exploreMsg = '戦闘に勝利！探索を続ける';
  show('scr-explore'); renderExplore();
}
function showResult(title, r) {
  B = null;
  $('resultTitle').textContent = title;
  $('resultBody').innerHTML = `<p>経験値 +${r.exp}（パーティ全員）／ゴールド +${r.gold}G</p><p>${r.logs.join('<br>')}</p>`;
  show('scr-result'); renderStatus();
}

/* ===== 起動とボタン ===== */
function boot() {
  const saved = loadLocal();
  if (saved) { G = saved; show('scr-guild'); renderGuild(); }
  else show('scr-start');
}
document.addEventListener('DOMContentLoaded', () => {
  boot();
  $('btnCreate').addEventListener('click', () => { G = newState($('heroName').value || 'ユウト', $('heroJob').value); G.rows.hero = G.hero.job === '戦士' || G.hero.job === '盗賊' ? 'front' : 'back'; saveLocal(); show('scr-guild'); renderGuild(); });
  const doImport = () => $('fileImport').click();
  $('btnImport0').addEventListener('click', doImport); $('btnImport').addEventListener('click', doImport);
  $('fileImport').addEventListener('change', ev => { const f = ev.target.files[0]; if (!f) return; f.text().then(t => { try { importJSON(t); show('scr-guild'); renderGuild(); alert('読み込みました'); } catch (e) { alert('読み込めませんでした'); } }); });
  $('btnExport').addEventListener('click', () => { const blob = new Blob([exportJSON()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'dungeon-save.json'; a.click(); });
  $('btnGoGacha').addEventListener('click', () => { show('scr-gacha'); renderGacha(null); });
  $('btnBackGacha').addEventListener('click', () => { show('scr-guild'); renderGuild(); });
  const doPull = n => {
    const r = pull(n);
    renderStatus(); renderGacha(null);
    if (!r) { $('gachaResult').innerHTML = '<p>コインが足りません。ダンジョンで稼ごう。</p>'; return; }
    playGachaFx(r, () => renderGacha(r));
  };
  $('btnPull1').addEventListener('click', () => doPull(1));
  $('btnPull10').addEventListener('click', () => doPull(10));
  $('btnGoParty').addEventListener('click', () => { show('scr-party'); renderParty(); });
  $('btnBackParty').addEventListener('click', () => { show('scr-guild'); renderGuild(); });
  $('btnGoShop').addEventListener('click', () => { show('scr-shop'); renderShop(); });
  $('btnDebugCoins').addEventListener('click', () => { debugAddCoins(); renderGuild(); });
  $('btnDebugReset').addEventListener('click', (e) => debugReset(e.target));
  $('btnGoEquip').addEventListener('click', () => { show('scr-equip'); renderPartyView(); });
  $('btnBackEquip').addEventListener('click', () => { show('scr-guild'); renderGuild(); });
  $('btnShopToEquip').addEventListener('click', () => { show('scr-equip'); renderPartyView(); });
  $('btnPartyToEquip').addEventListener('click', () => { show('scr-equip'); renderPartyView(); });
  $('btnBackChar').addEventListener('click', () => { show('scr-equip'); renderPartyView(); });
  $('btnBackShop').addEventListener('click', () => { show('scr-guild'); renderGuild(); });
  $('btnGoDungeon').addEventListener('click', () => { startRun(); show('scr-explore'); renderExplore(); });
  for (const el of document.querySelectorAll('[data-move]')) el.addEventListener('click', () => { const [dx, dy] = el.dataset.move.split(',').map(Number);
    if (B && B.mapMode !== 'map') { if (dy === -1) moveForward(false); else if (dy === 1) moveForward(true); else if (dx === -1) turnPlayer(-1); else if (dx === 1) turnPlayer(1); }
    else movePlayer(dx, dy); });
  $('btnMapToggle').addEventListener('click', () => { if (!B) return; B.mapMode = B.mapMode === 'map' ? '3d' : 'map'; renderExplore(); });
  $('btnExploreRetreat').addEventListener('click', () => { if (!B) return; B.retreated = true; const r = finishRun(false); showResult('🏃 撤退して帰還', r); });
  $('mapCanvas').addEventListener('click', ev => {
    if (!B || !B.map) return;
    const r = $('mapCanvas').getBoundingClientRect();
    if (B.mapMode !== 'map') { const fx = (ev.clientX - r.left) / r.width; if (fx < 1 / 3) turnPlayer(-1); else if (fx > 2 / 3) turnPlayer(1); else moveForward(false); return; }
    const x = Math.floor((ev.clientX - r.left) / (r.width / 11)), y = Math.floor((ev.clientY - r.top) / (r.height / 11));
    if (Math.abs(x - B.px) + Math.abs(y - B.py) === 1) movePlayer(x - B.px, y - B.py);
  });
  $('btnSkill').addEventListener('click', () => { if (heroAct(null, true)) renderBattle(); });
  if (!exploreTimer) exploreTimer = setTimeout(exploreTick, 900);
  $('btnRetreat').addEventListener('click', () => { if (!B) return; if (rafId) clearTimeout(rafId); B.retreated = true; B.over = true; const r = finishRun(false); showResult('🏃 撤退して帰還', r); });
  $('btnResultOk').addEventListener('click', () => { show('scr-guild'); renderGuild(); });
});
window.__game = { newState, pull, buy, equip, startRun, startBattle, movePlayer, genMap, onBattleEnd, torchVisible, isMapped, revealAround, unequip, playGachaFx, turnPlayer, moveForward, moveMonsters, battleStep, heroAct, finishRun, unitStats, gainExp, expNeed, exportJSON, importJSON, get G() { return G; }, set G(v) { G = v; }, get B() { return B; }, ROSTER, ITEMS, ENEMIES };

