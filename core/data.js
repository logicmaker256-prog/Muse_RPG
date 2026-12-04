
'use strict';
/* ===== データ ===== */
const CLASSES = {
  '戦士':     { face: '🗡️', hp: 62, atk: 14, def: 8, mag: 2,  interval: 2.6, range: 'melee' },
  '僧侶':     { face: '⛪', hp: 46, atk: 9,  def: 5, mag: 13, interval: 2.8, range: 'melee' },
  '魔法使い': { face: '🔮', hp: 38, atk: 5,  def: 3, mag: 16, interval: 3.6, range: 'ranged' },
  '盗賊':     { face: '🗡️', hp: 44, atk: 12, def: 5, mag: 4,  interval: 2.0, range: 'melee' },
  'エルフ':   { face: '🏹', hp: 48, atk: 11, def: 5, mag: 10, interval: 2.5, range: 'ranged' },
};
const ROSTER = [
  { id: 'gald',  name: 'ガルド',     job: '戦士',     rarity: 'C',  personality: '猪突' },
  { id: 'sera',  name: 'セラ',       job: '戦士',     rarity: 'A',  personality: '冷静' },
  { id: 'roi',   name: 'ロイ',       job: '戦士',     rarity: 'SS', personality: '守護' },
  { id: 'mina',  name: 'ミナ',       job: '僧侶',     rarity: 'C',  personality: '心配性' },
  { id: 'yuri',  name: 'ユーリ',     job: '僧侶',     rarity: 'B',  personality: '穏やか' },
  { id: 'angela',name: 'アンジェラ', job: '僧侶',     rarity: 'S',  personality: '献身' },
  { id: 'pipi',  name: 'ピピ',       job: '魔法使い', rarity: 'C',  personality: '衝動的' },
  { id: 'noa',   name: 'ノア',       job: '魔法使い', rarity: 'A',  personality: '計算高い' },
  { id: 'vivi',  name: 'ヴィヴィアン', job: '魔法使い', rarity: 'SS', personality: '天才' },
  { id: 'shin',  name: 'シン',       job: '盗賊',     rarity: 'C',  personality: '臆病' },
  { id: 'kage',  name: 'カゲ',       job: '盗賊',     rarity: 'B',  personality: '効率主義' },
  { id: 'lapis', name: 'ラピス',     job: '盗賊',     rarity: 'S',  personality: '自由人' },
  { id: 'leaf',  name: 'リーフ',     job: 'エルフ',   rarity: 'C',  personality: 'のんびり' },
  { id: 'silvia',name: 'シルヴィア', job: 'エルフ',   rarity: 'A',  personality: '観察眼' },
  { id: 'tita',  name: 'ティターニア', job: 'エルフ', rarity: 'SS', personality: '高貴' },
];
const RATES = [ ['C', 55], ['B', 28], ['A', 11], ['S', 4], ['SS', 2] ];
const ENEMIES = [
  { id: 'slime', name: 'スライム',   face: '🟢', hp: 26, atk: 7,  def: 1, interval: 3.0, exp: 8,  gold: 12 },
  { id: 'goblin', name: 'ゴブリン',   face: '👺', hp: 34, atk: 9,  def: 2, interval: 2.8, exp: 11, gold: 18 },
  { id: 'kobold', name: 'コボルト',   face: '🐺', hp: 40, atk: 10, def: 3, interval: 2.6, exp: 13, gold: 20 },
  { id: 'orc', name: 'オーク',     face: '👹', hp: 58, atk: 12, def: 4, interval: 3.0, exp: 17, gold: 28 },
  { id: 'skeleton', name: 'スケルトン', face: '💀', hp: 50, atk: 13, def: 3, interval: 2.7, exp: 19, gold: 26, undead: true },
  { id: 'golem', name: 'ゴーレム',   face: '🗿', hp: 110, atk: 14, def: 9, interval: 3.6, exp: 34, gold: 60, boss: 'mid' },
  { id: 'chimera', name: 'キマイラ',   face: '🦁', hp: 96, atk: 16, def: 6, interval: 2.9, exp: 30, gold: 55 },
  { id: 'dragon', name: 'ドラゴン',   face: '🐉', hp: 220, atk: 19, def: 8, interval: 3.2, exp: 90, gold: 200, boss: 'last' },
];
const ITEMS = [
  { id: 'ssword', name: 'ショートソード', slot: 'weapon', jobs: ['戦士','盗賊','エルフ'], atk: 3, price: 120 },
  { id: 'lsword', name: 'ロングソード', slot: 'weapon', jobs: ['戦士'], atk: 6, price: 320 },
  { id: 'mace',   name: 'メイス', slot: 'weapon', jobs: ['戦士','僧侶'], atk: 4, price: 180 },
  { id: 'staff',  name: 'スタッフ', slot: 'weapon', jobs: ['僧侶','魔法使い','エルフ'], mag: 5, price: 220 },
  { id: 'sbow',   name: 'ショートボウ', slot: 'weapon', jobs: ['盗賊','エルフ'], atk: 4, price: 200 },
  { id: 'lbow',   name: 'ロングボウ', slot: 'weapon', jobs: ['エルフ'], atk: 7, price: 380 },
  { id: 'leather', name: 'レザーメイル', slot: 'clothes', jobs: ['戦士','僧侶','魔法使い','盗賊','エルフ'], def: 2, price: 100 },
  { id: 'robe',   name: 'ローブ', slot: 'clothes', jobs: ['僧侶','魔法使い','エルフ'], def: 1, mag: 3, price: 160 },
  { id: 'chain',  name: 'チェインメイル', slot: 'clothes', jobs: ['戦士','僧侶','エルフ'], def: 5, price: 300 },
  { id: 'plate',  name: 'プレイトメイル', slot: 'clothes', jobs: ['戦士'], def: 8, price: 520 },
  { id: 'rshield', name: 'ラウンドシールド', slot: 'shield', jobs: ['戦士','僧侶'], def: 2, price: 110 },
  { id: 'lshield', name: 'ラージシールド', slot: 'shield', jobs: ['戦士'], def: 4, price: 260 },
];
const expNeed = lv => lv * 20;

/* ===== 状態 ===== */
function charDef(id) { return ROSTER.find(r => r.id === id); }
