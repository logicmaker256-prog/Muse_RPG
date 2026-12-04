function genMap() {
  const W = 11, H = 11;
  const tiles = Array.from({ length: H }, () => Array(W).fill('#'));
  // 小さな部屋（2×2〜3×3）を先に置き、通路でつなぐ方式。部屋が通路と融合して巨大化しない
  const rooms = [];
  { const sizes = [[2, 2], [2, 3], [3, 2], [3, 3], [2, 2], [2, 3]];
    let tries = 0;
    while (rooms.length < 3 && tries++ < 200) {
      const [rw, rh] = sizes[Math.floor(Math.random() * sizes.length)];
      const x0 = 1 + Math.floor(Math.random() * (W - 1 - rw));
      const y0 = 1 + Math.floor(Math.random() * (H - 1 - rh));
      const r = { x0, y0, x1: x0 + rw - 1, y1: y0 + rh - 1 };
      if (rooms.some(o => !(r.x1 + 1 < o.x0 || o.x1 + 1 < r.x0 || r.y1 + 1 < o.y0 || o.y1 + 1 < r.y0))) continue;
      for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) tiles[y][x] = '.';
      rooms.push(r);
    }
  }
  // 通路：スタート地点→各部屋の中心をL字に掘ってつなぐ（＋両端の部屋を結ぶループ通路1本）
  const center = r => [Math.floor((r.x0 + r.x1) / 2), Math.floor((r.y0 + r.y1) / 2)];
  const carvePath = (x0, y0, x1, y1) => {
    let x = x0, y = y0;
    const step = (a, b) => a < b ? 1 : -1;
    while (x !== x1) { tiles[y][x] = '.'; x += step(x, x1); }
    while (y !== y1) { tiles[y][x] = '.'; y += step(y, y1); }
    tiles[y][x] = '.';
  };
  tiles[1][1] = '.';
  const nodes = [[1, 1], ...rooms.map(center)];
  for (let i = 1; i < nodes.length; i++) carvePath(nodes[i - 1][0], nodes[i - 1][1], nodes[i][0], nodes[i][1]);
  if (rooms.length >= 2) { const a = center(rooms[0]), b = center(rooms[rooms.length - 1]); carvePath(a[0], a[1], b[0], b[1]); }
  // トビラ：部屋の入口（部屋のタイルのうち外の通路に接しているもの）に設置（1部屋最大2枚）
  for (const r of rooms) {
    const doors = [];
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
      const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return tiles[ny] && tiles[ny][nx] === '.' && (nx < r.x0 || nx > r.x1 || ny < r.y0 || ny > r.y1);
      });
      if (out) doors.push([x, y]);
    }
    doors.sort(() => Math.random() - 0.5);
    for (const [x, y] of doors.slice(0, 2)) tiles[y][x] = 'D';
  }
  B.rooms = rooms;
  const floors = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tiles[y][x] === '.') floors.push([x, y]);
  let thr = 12;
  let far = floors.filter(([x, y]) => Math.abs(x - 1) + Math.abs(y - 1) >= thr);
  while (far.length < 8 && thr > 0) { thr -= 2; far = floors.filter(([x, y]) => Math.abs(x - 1) + Math.abs(y - 1) >= thr); }
  const pick = arr => arr.splice(Math.floor(Math.random() * arr.length), 1)[0];
  const cand = (far.length ? far.slice() : floors.slice()).filter(([x, y]) => !(x === 1 && y === 1));
  const [sx, sy] = pick(cand);
  tiles[sy][sx] = B.floor === 10 ? 'B' : 'S'; // 10階は階段の代わりにボス部屋
  const nChest = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < nChest && cand.length; i++) { const [x, y] = pick(cand); tiles[y][x] = 'C'; }
  const nMon = 3 + Math.floor(Math.random() * 2);
  for (let i = 0; i < nMon && cand.length; i++) { const [x, y] = pick(cand); tiles[y][x] = 'M'; }
  for (let i = 0; i < 2 && cand.length; i++) { const [x, y] = pick(cand); tiles[y][x] = 'T'; }
  B.map = { w: W, h: H, tiles };
  // モンスターはタイルではなく実体として持つ（動くため）
  B.monsters = [];
  const pool = ENEMIES.slice(0, Math.min(5, 2 + Math.ceil(B.floor / 2)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tiles[y][x] === 'M') {
    tiles[y][x] = '.';
    const sp = pool[Math.floor(Math.random() * pool.length)];
    let temper = sp.name === 'コボルト' ? 'flee' : 'approach';
    if (Math.random() < 0.2) temper = temper === 'flee' ? 'approach' : 'flee';
    B.monsters.push({ x, y, id: sp.id, face: sp.face, name: sp.name, temper });
  }
  for (const r of (B.rooms || [])) {
    const inner = [];
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (tiles[y][x] === '.') inner.push([x, y]);
    if (!inner.length) continue;
    const [mx, my] = inner[Math.floor(Math.random() * inner.length)];
    if (!B.monsters.some(m => m.x === mx && m.y === my)) {
      const sp = pool[Math.floor(Math.random() * pool.length)];
      B.monsters.push({ x: mx, y: my, id: sp.id, face: sp.face, name: sp.name, temper: 'approach' });
    }
  }
  B.px = 1; B.py = 1;
  B.explored = new Set(['1,1']);
  revealAround();
}
const ENEMY_IMGS = {};
if (typeof Image !== 'undefined') for (const e of ENEMIES) { const im = new Image(); im.src = `image/enemy/${e.id}.png`; ENEMY_IMGS[e.id] = im; }
function enemyImgReady(id) { const im = ENEMY_IMGS[id]; return !!(im && im.complete && im.naturalWidth > 0); }
function tileAt(x, y) { return B.map.tiles[y] && B.map.tiles[y][x]; }
function fwdVec() { return [[0, -1], [1, 0], [0, 1], [-1, 0]][B.dir || 0]; }
function rightVec() { return [[1, 0], [0, 1], [-1, 0], [0, -1]][B.dir || 0]; }
function viewTile(f, s) { const F = fwdVec(), R = rightVec(); const x = B.px + F[0] * f + R[0] * s, y = B.py + F[1] * f + R[1] * s; return { x, y, t: tileAt(x, y) }; }
function turnPlayer(d) { if (!B || B.inBattle) return; B.dir = ((B.dir || 0) + d + 4) % 4; renderExplore(); }
function moveForward(back) { const F = fwdVec(); movePlayer(F[0] * (back ? -1 : 1), F[1] * (back ? -1 : 1)); }
function renderView3D() {
  const cv = $('mapCanvas'); if (!cv || !cv.getContext) return;
  const ctx = cv.getContext('2d'); const W = 352, H = 352;
  const cg = ctx.createLinearGradient(0, 0, 0, H / 2); cg.addColorStop(0, '#0b0f1c'); cg.addColorStop(1, '#232c42');
  ctx.fillStyle = cg; ctx.fillRect(0, 0, W, H / 2);
  const fg = ctx.createLinearGradient(0, H / 2, 0, H); fg.addColorStop(0, '#3a3128'); fg.addColorStop(1, '#191410');
  ctx.fillStyle = fg; ctx.fillRect(0, H / 2, W, H / 2);
  const b = [0, 96, 144, 168, 178];
  const solid = t => t === '#' || t === 'D' || !t;
  const shade = k => ['#4d5878', '#414d6b', '#35405a', '#2a3348'][Math.min(3, Math.max(0, k))];
  const drawFront = (plane, t) => { const i = b[plane];
    if (t === 'D') { ctx.fillStyle = '#6b4a2b'; ctx.fillRect(i, i, W - 2 * i, H - 2 * i); ctx.strokeStyle = '#3d2a16'; ctx.lineWidth = 6; ctx.strokeRect(i + 8, i + 8, W - 2 * i - 16, H - 2 * i - 16); ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(W - i - 26, H / 2, 5, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = shade(plane - 1); ctx.fillRect(i, i, W - 2 * i, H - 2 * i); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.strokeRect(i, i, W - 2 * i, H - 2 * i); } };
  const drawSide = (k, side, t) => { const i0 = b[k], i1 = b[k + 1]; ctx.fillStyle = t === 'D' ? '#5d3f24' : shade(k); ctx.beginPath();
    if (side < 0) { ctx.moveTo(i0, i0); ctx.lineTo(i1, i1); ctx.lineTo(i1, H - i1); ctx.lineTo(i0, H - i0); }
    else { ctx.moveTo(W - i0, i0); ctx.lineTo(W - i1, i1); ctx.lineTo(W - i1, H - i1); ctx.lineTo(W - i0, H - i0); }
    ctx.closePath(); ctx.fill(); };
  for (let k = 3; k >= 0; k--) {
    const front = viewTile(k + 1, 0);
    if (solid(front.t)) drawFront(k + 1, front.t);
    const L = viewTile(k, -1), R = viewTile(k, 1);
    if (solid(L.t)) drawSide(k, -1, L.t);
    if (solid(R.t)) drawSide(k, 1, R.t);
  }
  ctx.strokeStyle = 'rgba(0,0,0,.4)';
  for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(b[k], H - b[k]); ctx.lineTo(W - b[k], H - b[k]); ctx.stroke(); }
  const cxOf = (s, f) => W / 2 + s * (W / 2 - b[f]) * 0.62;
  const blocked = (f, s) => { for (let k2 = 0; k2 < f; k2++) if (solid(viewTile(k2, s).t)) return true; return false; };
  const sizes = [58, 48, 34, 24];
  for (let f = 3; f >= 0; f--) for (const s of [-1, 0, 1]) {
    if (f === 0 && s === 0) continue;
    const c = viewTile(f, s); if (solid(c.t) || blocked(f, s)) continue;
    let emoji = null;
    const mon = (B.monsters || []).find(m => m.x === c.x && m.y === c.y);
    if (mon && enemyImgReady(mon.id)) { const sz = [170, 128, 88, 58][f]; ctx.drawImage(ENEMY_IMGS[mon.id], cxOf(s, f) - sz / 2, H - b[f] - sz, sz, sz); continue; }
    if (mon) emoji = mon.face;
    else if (c.t === 'C') emoji = '🎁';
    else if (c.t === 'S') emoji = '🔽';
    else if (c.t === 'B') emoji = '👹';
    else if (c.t === 'T' && hasScout() && f <= 2) emoji = '⚠️';
    if (!emoji) continue;
    const cx = cxOf(s, f);
    ctx.font = sizes[f] + 'px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(emoji, cx, H - b[f] - 6);
    ctx.textAlign = 'left';
  }
}
function renderExplore() {
  if (!B || !B.map) return;
  const btn = $('btnMapToggle');
  if (btn) btn.textContent = B.mapMode === 'map' ? '🧭 3D表示に戻る' : '🗺️ オートマップ表示';
  if (B.mapMode === 'map') { renderMap2D(); return; }
  $('exploreTitle').textContent = `🕳️ 始まりの洞窟 ${B.floor}階を探索中（方角：${['北', '東', '南', '西'][B.dir || 0]}）`;
  renderView3D();
  const hpText = ['hero', ...G.party].map(k => `${k === 'hero' ? G.hero.name : charDef(k).name}:${Math.max(0, Math.ceil(B.hpMap[k]))}`).join(' ');
  $('exploreInfo').textContent = `${B.exploreMsg || ''}　HP ${hpText}　獲得中：経験値${B.pendingExp}／${B.pendingGold}G　【操作】▲前進／◀▶向き／▼後退`;
}
function hasScout() { return ['hero', ...G.party].some(k => (k === 'hero' ? G.hero.job : charDef(k).job) === '盗賊' || (k === 'hero' ? G.hero.job : charDef(k).job) === 'エルフ'); }
function movePlayer(dx, dy) {
  if (!B || B.inBattle) return;
  const nx = B.px + dx, ny = B.py + dy;
  const t = tileAt(nx, ny);
  if (!t || t === '#') return;
  if (t === 'D') {
    B.map.tiles[ny][nx] = '.';
    revealAround();
    if (Math.random() < 0.4) {
      B.exploreMsg = '🚪 トビラを開けた途端、モンスターが襲ってきた！';
      startBattle('tile');
    } else {
      B.exploreMsg = '🚪 トビラを開けた…（静かだ）';
    }
    renderExplore();
    return;
  }
  B.px = nx; B.py = ny;
  if (B.explored) B.explored.add(nx + ',' + ny);
  revealAround();
  const floorBefore = B.floor;
  stepOn(t);
  if (B.inBattle || B.floor !== floorBefore) { renderExplore(); return; }
  const hit = (B.monsters || []).find(m => m.x === B.px && m.y === B.py);
  if (hit) {
    B.monsters = B.monsters.filter(m => m !== hit);
    B.exploreMsg = `👾 ${hit.name}にぶつかった！`;
    startBattle('tile');
    renderExplore();
    return;
  }
  renderExplore();
}
function monsterSeesParty(m) {
  const dx = B.px - m.x, dy = B.py - m.y;
  return dx * dx + dy * dy <= 16 && losClearFrom(m.x, m.y, B.px, B.py); // 視認範囲は約4マス＋視線
}
function moveMonsters() {
  if (!B.monsters) return;
  for (const m of B.monsters.slice()) {
    if (B.inBattle) return;
    if (!monsterSeesParty(m)) continue; // 視認できなければ動かない
    const cur = Math.abs(B.px - m.x) + Math.abs(B.py - m.y);
    if (m.temper === 'approach' && cur === 1) {
      B.monsters = B.monsters.filter(x => x !== m);
      B.exploreMsg = `👾 ${m.name}が襲ってきた！`;
      startBattle('tile');
      return;
    }
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: m.x + dx, y: m.y + dy }))
      .filter(p => B.map.tiles[p.y] && B.map.tiles[p.y][p.x] === '.' && !B.monsters.some(o => o !== m && o.x === p.x && o.y === p.y) && !(p.x === B.px && p.y === B.py));
    if (!opts.length) continue;
    const dist = p => Math.abs(B.px - p.x) + Math.abs(B.py - p.y);
    if (m.temper === 'approach') {
      const best = opts.sort((a, b) => dist(a) - dist(b))[0];
      if (dist(best) < cur) { m.x = best.x; m.y = best.y; }
    } else {
      const best = opts.sort((a, b) => dist(b) - dist(a))[0];
      if (dist(best) > cur) { m.x = best.x; m.y = best.y; } // 逃げ場がなければ止まる
    }
  }
}
function stepOn(t) {
  if (t === 'C') {
    B.map.tiles[B.py][B.px] = '.';
    const g = 30 + Math.floor(Math.random() * 40) + B.floor * 5;
    B.pendingGold += g;
    B.exploreMsg = `🎁 宝箱！ ${g}Gを手に入れた（帰還時に持ち帰る）`;
  } else if (t === 'T') {
    B.map.tiles[B.py][B.px] = '.';
    const keys = Object.keys(B.hpMap).filter(k => B.hpMap[k] > 0);
    const victim = keys[Math.floor(Math.random() * keys.length)];
    const dmg = 8 + B.floor * 2;
    B.hpMap[victim] = Math.max(1, B.hpMap[victim] - dmg);
    B.exploreMsg = `⚠️ 罠だ！ ${victim === 'hero' ? G.hero.name : charDef(victim).name}が${dmg}のダメージ`;
  } else if (t === 'S') {
    B.floor++;
    genMap();
    B.exploreMsg = `🔽 階段を降りて${B.floor}階へ`;
  } else if (t === 'B') {
    B.exploreMsg = '🐉 ボスが現れた！';
    startBattle('boss');
  } else {
    B.exploreMsg = '';
  }
  renderExplore();
}
function isMapped(x, y) { return hasScout() && B.explored && B.explored.has(x + ',' + y); }
function revealAround() {
  if (!B || !B.map || !B.explored) return;
  for (let y = 0; y < B.map.h; y++) for (let x = 0; x < B.map.w; x++) if (torchVisible(x, y)) B.explored.add(x + ',' + y);
}
function losClearFrom(x0, y0, x, y) {
  // 2点間の直線が壁に遮られていないか（対象の壁そのものは見える）
  const steps = 24;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sx = Math.round(x0 + (x - x0) * t), sy = Math.round(y0 + (y - y0) * t);
    if (sx === x && sy === y) continue;
    if (B.map.tiles[sy] && (B.map.tiles[sy][sx] === '#' || B.map.tiles[sy][sx] === 'D')) return false;
  }
  return true;
}
function losClear(x, y) { return losClearFrom(B.px, B.py, x, y); }
function torchVisible(x, y) {
  const dx = x - B.px, dy = y - B.py;
  if (dx * dx + dy * dy > 10) return false; // 松明の届く範囲（半径約3マス）
  if (dx === 0 && dy === 0) return true;
  return losClear(x, y); // 光は壁を通らない
}
function renderMap2D() {
  if (!B || !B.map) return;
  $('exploreTitle').textContent = `🕳️ 始まりの洞窟 ${B.floor}階を探索中`;
  const cv = $('mapCanvas'); if (!cv || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  const TS = 32, scout = hasScout();
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 352, 352);
  const drawTile = (x, y, mode) => {
    const t = B.map.tiles[y][x], px = x * TS, py = y * TS;
    const dx = x - B.px, dy = y - B.py, d2 = dx * dx + dy * dy;
    if (t === 'D') {
      ctx.fillStyle = mode === 'mapped' ? '#4a3category520' : '#6b4a2b'; ctx.fillStyle = mode === 'mapped' ? '#4a3520' : '#6b4a2b';
      ctx.fillRect(px + 5, py + 2, TS - 10, TS - 4);
      ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(px + TS - 10, py + TS / 2, 2.4, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (mode === 'mapped') {
      // マッピング済み：青灰色＋枠線で未踏（真っ黒）と明確に区別する
      if (t === '#') { ctx.fillStyle = '#1d2637'; ctx.fillRect(px, py, TS, TS); }
      else {
        ctx.fillStyle = '#31435f'; ctx.fillRect(px, py, TS, TS);
        if (t === 'S') { ctx.fillStyle = '#9fb2cc'; ctx.fillRect(px + 5, py + 20, 22, 5); ctx.fillRect(px + 8, py + 14, 16, 5); ctx.fillRect(px + 11, py + 8, 10, 5); }
        else if (t === 'C') { ctx.fillStyle = '#6b4d26'; ctx.fillRect(px + 5, py + 12, 22, 13); ctx.fillStyle = '#c9a44d'; ctx.fillRect(px + 14, py + 8, 4, 17); }
        else { ctx.fillStyle = '#7d97c4'; ctx.beginPath(); ctx.arc(px + 16, py + 16, 2.2, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.strokeStyle = '#7d97c4'; ctx.lineWidth = 1.6; ctx.strokeRect(px + 1, py + 1, TS - 2, TS - 2);
      return;
    }
    const dim = d2 >= 7 ? 0.55 : 1; // 外周は少し暗く
    if (t === '#') {
      ctx.fillStyle = `rgb(${52 * dim},${56 * dim},${72 * dim})`; ctx.fillRect(px, py, TS, TS);
      ctx.fillStyle = `rgb(${78 * dim},${84 * dim},${104 * dim})`; ctx.fillRect(px + 2, py + 2, TS - 4, 10);
      ctx.fillStyle = `rgb(${30 * dim},${32 * dim},${44 * dim})`; ctx.fillRect(px, py + TS - 5, TS, 5);
    } else {
      ctx.fillStyle = ((x + y) % 2 === 0) ? `rgb(${96 * dim},${88 * dim},${76 * dim})` : `rgb(${86 * dim},${79 * dim},${68 * dim})`;
      ctx.fillRect(px, py, TS, TS);
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.strokeRect(px + .5, py + .5, TS - 1, TS - 1);
      if (t === 'S') {
        ctx.fillStyle = '#cfd6e4'; ctx.fillRect(px + 5, py + 20, 22, 5); ctx.fillRect(px + 8, py + 14, 16, 5); ctx.fillRect(px + 11, py + 8, 10, 5);
      } else if (t === 'B') {
        ctx.font = '24px sans-serif'; ctx.fillText('🐉', px + 4, py + 25);
      } else if (t === 'C') {
        ctx.fillStyle = '#8a5a2b'; ctx.fillRect(px + 5, py + 12, 22, 13);
        ctx.fillStyle = '#a5713a'; ctx.fillRect(px + 5, py + 8, 22, 6);
        ctx.fillStyle = '#ffd76a'; ctx.fillRect(px + 14, py + 8, 4, 17);
      } else if (t === 'M') {
        ctx.fillStyle = '#7a3aa0'; ctx.beginPath(); ctx.arc(px + 16, py + 17, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px + 12, py + 15, 3, 0, Math.PI * 2); ctx.arc(px + 20, py + 15, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e33'; ctx.beginPath(); ctx.arc(px + 12, py + 15, 1.4, 0, Math.PI * 2); ctx.arc(px + 20, py + 15, 1.4, 0, Math.PI * 2); ctx.fill();
      } else if (t === 'T' && scout && Math.abs(x - B.px) + Math.abs(y - B.py) <= 2) {
        ctx.font = '17px sans-serif'; ctx.fillText('⚠️', px + 7, py + 23);
      }
    }
  };
  // 1パス目：松明の範囲
  for (let y = 0; y < B.map.h; y++) for (let x = 0; x < B.map.w; x++) if (torchVisible(x, y)) drawTile(x, y, 'torch');
  // 松明の光のグラデーション
  const gx = (B.px + .5) * TS, gy = (B.py + .5) * TS;
  const grad = ctx.createRadialGradient(gx, gy, TS * 1.2, gx, gy, TS * 3.4);
  grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 352, 352);
  // 2パス目：マッピング済み（光に暗くされないよう後から描く）
  if (scout) for (let y = 0; y < B.map.h; y++) for (let x = 0; x < B.map.w; x++) if (!torchVisible(x, y) && isMapped(x, y)) drawTile(x, y, 'mapped');
  // モンスター（松明の範囲で見えている時だけ）
  for (const m of (B.monsters || [])) {
    if (!torchVisible(m.x, m.y)) continue;
    if (enemyImgReady(m.id)) ctx.drawImage(ENEMY_IMGS[m.id], m.x * TS + 2, m.y * TS + 2, TS - 4, TS - 4);
    else { ctx.font = '22px sans-serif'; ctx.fillText(m.face, m.x * TS + 5, m.y * TS + 24); }
    if (m.temper === 'flee') { ctx.font = '11px sans-serif'; ctx.fillText('💨', m.x * TS + 18, m.y * TS + 10); }
  }
  // パーティ（仮グラフィック：金の丸＋顔）
  ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(gx, gy, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a4d12'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = '15px sans-serif'; ctx.fillText(CLASSES[G.hero.job].face, gx - 8, gy + 5);
  ctx.font = '11px sans-serif'; ctx.fillText(['⬆', '➡', '⬇', '⬅'][B.dir || 0], gx + 8, gy - 6);
  const hpText = ['hero', ...G.party].map(k => `${k === 'hero' ? G.hero.name : charDef(k).name}:${Math.max(0, Math.ceil(B.hpMap[k]))}`).join(' ');
  $('exploreInfo').textContent = `${B.exploreMsg || ''}　HP ${hpText}　獲得中：経験値${B.pendingExp}／${B.pendingGold}G（撤退か制覇で持ち帰り）`;
}
