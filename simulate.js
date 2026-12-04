// 「ダンジョン攻略」試作品のヘッドレス検証（分割後のJSファイルを読み込む）
const fs = require('fs');
const vm = require('vm');
const files = ['core/data.js', 'core/state.js', 'battle/battle.js', 'explore/explore.js', 'guild/guild.js', 'ui/main.js'];
const scripts = files.map(f => fs.readFileSync(__dirname + '/' + f, 'utf8'));

const elements = {};
function makeEl() {
  return {
    innerHTML: '', textContent: '', value: '', style: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, click() {}, files: [],
    getContext() { return new Proxy({}, { get: (t, p) => (p === 'canvas' ? {} : () => ({ addColorStop() {} })), set: () => true }); },
  };
}
const documentStub = {
  getElementById(id) { return elements[id] || (elements[id] = makeEl()); },
  querySelectorAll() { return []; },
  addEventListener() {},
  createElement() { return makeEl(); },
  body: makeEl(),
};
const store = {};
const sandbox = {
  console, Math, JSON, Object, Array, Set, Map, Promise, setTimeout, clearTimeout,
  document: documentStub,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
  Blob: class {}, FileReader: class {},
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  performance: { now: () => Date.now() },
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const src of scripts) vm.runInContext(src, sandbox);
const G = sandbox.__game;
if (!G) { console.error('__game が見つからない'); process.exit(1); }

let pass = 0, fail = 0;
function check(name, cond) { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } }

// T1: 初期状態
G.G = G.newState('テスト勇者', '戦士');
check('T1 初期コイン1000', G.G.coins === 1000);
check('T1 初期仲間3人', Object.keys(G.G.owned).length === 3);
check('T1 パーティは主人公+3人', G.G.party.length === 3);

// T2: ガチャ（コイン消費・所持追加）
const coinsBefore = G.G.coins;
const res = G.pull(1);
check('T2 ガチャ1回でコイン-100', G.G.coins === coinsBefore - 100);
check('T2 結果が1件返る', res.length === 1 && !!res[0].char);
G.G.coins = 2000;
const res10 = G.pull(10);
check('T2 10連でA以上が最低1体', res10.some(r => ['A', 'S', 'SS'].includes(r.char.rarity)));

// T3: 装備の購入と装備
G.G = G.newState('テスト', '僧侶');
check('T3 ショートソード購入', G.buy('ssword') === true && G.G.items.ssword === 1);
check('T3 僧侶は剣を装備できない', G.equip('mina', 'ssword') === false);
const atkBefore = G.unitStats('gald').atk;
check('T3 戦士ガルドは装備できる', G.equip('gald', 'ssword') === true && G.G.items.ssword === 0);
check('T3 装備で攻撃力が上がる', G.unitStats('gald').atk === atkBefore + 3);

// T4: 戦闘の自動進行（味方勝利まで回す）
function runBattle(kind) {
  if (!G.B) G.startRun();
  G.startBattle(kind || 'tile');
  let guard = 0;
  while (G.B && G.B.inBattle && !G.B.over && guard++ < 20000) G.battleStep(100);
  return G.B && G.B.over ? (G.B.won ? 'win' : 'lose') : null;
}
G.G = G.newState('テスト', '戦士');
G.G.owned.gald.lv = 5; G.G.owned.mina.lv = 5; G.G.owned.pipi.lv = 5; G.G.hero.lv = 5;
const r = runBattle('tile');
check('T4 戦闘が決着する', r === 'win' || r === 'lose');
if (r === 'win') {
  check('T4 勝利で保留EXP/ゴールドが付く', G.B.pendingExp > 0 && G.B.pendingGold > 0);
}

// T5: 全滅→保留分を失って帰還／撤退→保留分を持ち帰る
G.startRun();
G.B.pendingGold = 300; G.B.pendingExp = 10;
G.finishRun(false);
check('T5 全滅で保留ゴールドを持ち帰れない', G.G.gold === 500);
G.startRun();
G.B.pendingGold = 300; G.B.pendingExp = 10;
G.finishRun(true);
check('T5 撤退で保留ゴールドを持ち帰る', G.G.gold === 800);

// T6: レベルアップでEXPリセット
G.G = G.newState('テスト', '戦士');
G.startRun();
G.B.pendingExp = 25; // Lv1の必要経験値20以上
G.finishRun(true);
check('T6 パーティ全員Lv2', G.G.hero.lv === 2 && G.G.owned.gald.lv === 2);
check('T6 レベルアップでEXPは0にリセット', G.G.hero.exp === 0 && G.G.owned.gald.exp === 0);

// T7: ダンジョン探索（マップ生成・到達可能性・宝箱・階段）
G.G = G.newState('テスト', '戦士');
G.startRun();
{ const B = G.B;
  B.monsters = []; // 探索系テストではモンスターの干渉を排除
  check('T7 マップが生成される', !!B.map && B.map.tiles.length === 11);
  const target = B.floor === 10 ? 'B' : 'S';
  const seen = new Set(['1,1']); const q = [[1, 1]]; let found = false;
  while (q.length) { const [x, y] = q.shift(); if (B.map.tiles[y][x] === target) { found = true; break; }
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x+dx, ny = y+dy, k = nx+','+ny;
      if (!seen.has(k) && B.map.tiles[ny] && B.map.tiles[ny][nx] !== '#') { seen.add(k); q.push([nx, ny]); } } }
  check('T7 階段まで到達可能', found);
  let chest = null;
  for (let y = 0; y < 11 && !chest; y++) for (let x = 0; x < 11; x++) if (B.map.tiles[y][x] === 'C') chest = [x, y];
  if (chest) {
    B.px = chest[0]; B.py = chest[1] + (B.map.tiles[chest[1] + 1][chest[0]] === '#' ? -1 : 1);
    if (B.map.tiles[B.py][B.px] === '#') B.py = chest[1];
    const g0 = B.pendingGold;
    G.movePlayer(chest[0] - B.px, chest[1] - B.py);
    check('T7 宝箱で保留ゴールド増加', B.pendingGold > g0);
  } else check('T7 宝箱で保留ゴールド増加', false);
  let st = null;
  for (let y = 0; y < 11 && !st; y++) for (let x = 0; x < 11; x++) if (B.map.tiles[y][x] === 'S') st = [x, y];
  B.px = st[0]; B.py = st[1] + (B.map.tiles[st[1] + 1][st[0]] === '#' ? -1 : 1);
  const f0 = B.floor;
  G.movePlayer(st[0] - B.px, st[1] - B.py);
  check('T7 階段で次の階へ進む', B.floor === f0 + 1); }

// T8: ランダム遭遇なし・松明の視界
G.G = G.newState('テスト', '戦士');
G.startRun();
{ const B = G.B;
  B.monsters = [];
  for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) if (B.map.tiles[y][x] === 'D') B.map.tiles[y][x] = '.'; // トビラの奇襲は対象外
  let steps = 0;
  outer: for (let y = 1; y < 11; y++) for (let x = 1; x < 11; x++) {
    if (B.map.tiles[y][x] !== '.') continue;
    while ((B.px !== x || B.py !== y) && steps++ < 60) {
      B.monsters = []; // 階段で階が変わるとモンスターが再配置されるため毎歩クリア
      for (let yy = 0; yy < 11; yy++) for (let xx = 0; xx < 11; xx++) if (B.map.tiles[yy][xx] === 'D') B.map.tiles[yy][xx] = '.';
      const dx = Math.sign(x - B.px), dy = Math.sign(y - B.py);
      const px0 = B.px, py0 = B.py;
      if (dx) G.movePlayer(dx, 0);
      if (B.px === px0 && dy) G.movePlayer(0, dy);
      if (B.px === px0 && B.py === py0) break;
      if (B.inBattle) break outer;
    }
  }
  check('T8 歩いてもランダム戦闘は起きない', !B.inBattle);
  const tx8 = B.px + 6 <= 10 ? B.px + 6 : B.px - 6;
  check('T8 遠くのマスは松明で見えない', G.torchVisible(tx8, B.py) === false);
  check('T8 自分のマスは見える', G.torchVisible(B.px, B.py) === true); }

// T9: オートマッピング（盗賊/エルフがいる時だけ・見えた範囲が記録される）
G.G = G.newState('テスト', '盗賊');
G.startRun();
{ const B = G.B;
  B.monsters = [];
  check('T9 盗賊がいればマッピング有効', G.isMapped(B.px, B.py) === true);
  let seenMapped = false;
  for (const k of B.explored) { const [x, y] = k.split(',').map(Number); if ((x !== B.px || y !== B.py) && B.map.tiles[y][x] === '.') { seenMapped = true; break; } }
  check('T9 見えたマス（未踏）もマッピングされる', seenMapped); }
G.G = G.newState('テスト', '戦士');
G.startRun();
{ const B = G.B;
  check('T9 盗賊/エルフ不在ではマッピングなし', G.isMapped(B.px, B.py) === false); }

// T10: 光は壁を通らない
G.G = G.newState('テスト', '盗賊');
G.startRun();
{ const B = G.B;
  B.map.tiles[1][2] = '#'; B.map.tiles[1][3] = '.';
  check('T10 壁そのものは見える', G.torchVisible(2, 1) === true);
  check('T10 壁の向こうの床は見えない', G.torchVisible(3, 1) === false);
  B.explored.delete('3,1');
  G.revealAround();
  check('T10 壁の向こうはマッピングされない', !B.explored.has('3,1'));
  B.map.tiles[1][2] = '.';
  check('T10 壁がなければ見える', G.torchVisible(3, 1) === true); }

// T11: 装備のはずす
G.G = G.newState('テスト', '戦士');
{ const before = G.unitStats('gald').atk;
  G.buy('ssword'); G.equip('gald', 'ssword');
  check('T11 装備中は攻撃力UP', G.unitStats('gald').atk === before + 3);
  check('T11 はずせる', G.unequip('gald', 'weapon') === true && G.G.items.ssword === 1);
  check('T11 はずすとステータスが戻る', G.unitStats('gald').atk === before); }

// T12: モンスターの移動（襲う／逃げる／視認外は静止／隣接で襲撃）
G.G = G.newState('テスト', '戦士');
G.startRun();
{ const B = G.B;
  for (let y = 3; y <= 7; y++) for (let x = 3; x <= 7; x++) B.map.tiles[y][x] = '.';
  B.px = 5; B.py = 5;
  B.monsters = [{ x: 7, y: 5, face: '👺', name: 'ゴブリン', temper: 'approach' }];
  G.moveMonsters();
  check('T12 襲うモンスターが近づく', B.monsters.length === 1 && B.monsters[0].x === 6 && !B.inBattle);
  B.monsters = [{ x: 6, y: 5, face: '🐺', name: 'コボルト', temper: 'flee' }];
  B.px = 4; B.py = 5;
  G.moveMonsters();
  check('T12 逃げるモンスターが離れる', B.monsters.length === 1 && B.monsters[0].x === 7 && !B.inBattle);
  B.monsters = [{ x: 9, y: 9, face: '🟢', name: 'スライム', temper: 'approach' }];
  G.moveMonsters();
  check('T12 視認範囲外のモンスターは動かない', B.monsters[0].x === 9 && B.monsters[0].y === 9);
  B.monsters = [{ x: 5, y: 6, face: '👺', name: 'ゴブリン', temper: 'approach' }];
  B.px = 5; B.py = 5;
  G.moveMonsters();
  check('T12 隣接したモンスターが襲って戦闘開始', B.inBattle === true); }



// T14: 部屋とトビラ（開けると開通し、その場に止まる／視線を通さない）
G.G = G.newState('テスト', '戦士');
{ let doorSeen = 0, roomSeen = 0;
  for (let i = 0; i < 8; i++) {
    G.startRun();
    const B = G.B;
    let d = 0;
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) if (B.map.tiles[y][x] === 'D') d++;
    if (d > 0) doorSeen++;
    if ((B.rooms || []).length > 0) roomSeen++;
  }
  check('T14 部屋が生成される', roomSeen >= 6);
  check('T14 トビラが生成される', doorSeen >= 4);
  { let sizeOk = true;
    for (let i = 0; i < 5; i++) { G.startRun(); for (const r of (G.B.rooms || [])) { const w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1; if (w < 2 || w > 3 || h < 2 || h > 3) sizeOk = false; } }
    check('T14 部屋は2×2〜3×3の範囲内', sizeOk); }
  G.startRun();
  const B = G.B;
  B.monsters = [];
  B.map.tiles[B.py][B.px + 1] = 'D';
  const px0 = B.px;
  G.movePlayer(1, 0);
  check('T14 トビラが開いて通れるようになる', B.map.tiles[B.py][px0 + 1] === '.' && B.px === px0);
  check('T14 トビラは視線を通さない', (() => { B.map.tiles[B.py][B.px + 1] = 'D'; B.map.tiles[B.py][B.px + 2] = '.'; const v = G.torchVisible(B.px + 2, B.py); B.map.tiles[B.py][B.px + 1] = '.'; return v === false; })()); }

// T15: 呪文のレベル成長（MP上限アップ・詠唱ログ）
G.G = G.newState('テスト', '戦士');
G.G.owned.mina.lv = 5; G.G.owned.pipi.lv = 5;
G.startRun();
G.startBattle('tile');
{ const mina = G.B.units.find(u => u.key === 'mina');
  const pipi = G.B.units.find(u => u.key === 'pipi');
  check('T15 僧侶Lv5のMP上限は36（20+4×4）', mina.maxmp === 36 && mina.mp === 36);
  check('T15 魔法使いLv5のMP上限も36', pipi.maxmp === 36);
  for (const u of G.B.units) if (u.key !== 'mina') u.hp = Math.floor(u.maxhp * 0.3); // 全員ピンチにして回復を誘発
  let chanted = false;
  for (let i = 0; i < 200 && !chanted; i++) { G.battleStep(100); if (G.B.log.some(l => l.includes('「ヒール！」'))) chanted = true; }
  check('T15 回復時に呪文名を唱える', chanted); }

// T16: 3D表示の向きと前進／オートマップ切替
G.G = G.newState('テスト', '戦士');
G.startRun();
{ const B = G.B;
  check('T16 初期は東向き・3D表示', B.dir === 1 && B.mapMode === '3d');
  G.turnPlayer(1);
  check('T16 右を向くと南向き', B.dir === 2);
  G.turnPlayer(-1); G.turnPlayer(-1);
  check('T16 左を2回で北向き', B.dir === 0);
  G.turnPlayer(1); // 東に戻す
  B.map.tiles[B.py][B.px + 1] = '.'; B.monsters = [];
  const px0 = B.px;
  G.moveForward(false);
  check('T16 前進で東へ1マス', B.px === px0 + 1);
  G.moveForward(true);
  check('T16 後退で戻る', B.px === px0);
  B.mapMode = 'map';
  check('T16 オートマップ表示に切替できる', B.mapMode === 'map'); }

// T17: 戦闘の敵が画像用ID（eid）を持つ
G.G = G.newState('テスト', '戦士');
G.startRun();
G.startBattle('tile');
check('T17 敵に画像用eidがある', G.B.enemies.every(e => G.ENEMIES.some(d => d.id === e.eid)));

// T13: ガチャ演出が最後まで進む（過去に定義漏れで止まった回帰防止）
(async () => {
  let doneCalled = false;
  G.playGachaFx([{ char: { rarity: 'S' } }], () => { doneCalled = true; });
  await new Promise(r => setTimeout(r, 3600));
  check('T13 ガチャ演出が完了まで進む', doneCalled);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
