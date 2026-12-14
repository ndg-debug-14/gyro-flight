// Shop: wallet, upgrades, skins, trails, worlds. Everything is saved in localStorage.
import { WORLDS } from './worlds.js';

export const UPGRADES = {
  engine: { name: 'Engine', desc: '+7% top speed per level', prices: [80, 110, 140, 170] },
  magnet: { name: 'Coin Magnet', desc: 'Grab coins from further away', prices: [90, 130, 170] },
  armor:  { name: 'Armor', desc: 'Survive 1 extra mine or tower hit per run', prices: [150, 250] },
  clock:  { name: 'Extra Time', desc: '+10 s in Coin Rush per level', prices: [80, 120, 160] },
  cargo:  { name: 'Cargo Hold', desc: 'Carry 1 more order in Sky Courier per level', prices: [120, 200] },
};
export const SKINS = {
  classic: { name: 'Classic Red', price: 0, body: 0xeeeeee, wing: 0xcc2222 },
  sky:     { name: 'Sky Blue', price: 120, body: 0xffffff, wing: 0x2a7fff },
  police:  { name: 'Police', price: 150, body: 0x1a2a6c, wing: 0xffffff },
  jungle:  { name: 'Jungle Camo', price: 150, body: 0x556b2f, wing: 0x3b4a1f },
  stealth: { name: 'Stealth', price: 200, body: 0x262626, wing: 0x111111 },
  neon:    { name: 'Neon', price: 220, lvl: 5, body: 0xff33cc, wing: 0x33ffee, glow: true },
  ghost:   { name: 'Ghost', price: 260, lvl: 7, body: 0xffffff, wing: 0xddeeff, ghost: true },
  gold:    { name: 'Gold', price: 300, lvl: 10, body: 0xffd700, wing: 0xffaa00, glow: true },
};
export const TRAILS = {
  none:    { name: 'No Trail', price: 0 },
  smoke:   { name: 'White Smoke', price: 100, color: 0xffffff },
  fire:    { name: 'Fire', price: 180, color: 0xff6a00 },
  rainbow: { name: 'Rainbow', price: 250, lvl: 6, rainbow: true },
};

const KEY = 'gyroflight.shop';
export const save = Object.assign(
  { coins: 0, xp: 0, missions: 0, found: [], up: {}, owned: ['skin:classic', 'trail:none', 'world:valley', 'world:city'], skin: 'classic', trail: 'none', world: 'valley' },
  JSON.parse(localStorage.getItem(KEY) || '{}'));
if (!save.owned.includes('world:city')) save.owned.push('world:city');
save.xp = save.xp || 0; save.missions = save.missions || 0; save.found = save.found || [];
const persist = () => localStorage.setItem(KEY, JSON.stringify(save));

export const level = id => save.up[id] || 0;
const listeners = [];
export function onWallet(fn) { listeners.push(fn); fn(save.coins); }
export function addCoins(n) { save.coins = Math.max(0, save.coins + n); persist(); listeners.forEach(f => f(save.coins)); if (n > 0) addXP(n); }

// Player level from XP: level L needs 60 * L more XP to reach L + 1.
export function xpInfo(xp = save.xp) {
  let L = 1, need = 60;
  while (xp >= need) { xp -= need; L++; need = 60 * L; }
  return { level: L, into: xp, need };
}
export const playerLevel = () => xpInfo().level;
let onLevelUp = () => {};
export function setLevelUpHandler(fn) { onLevelUp = fn; }
export function addXP(n) {
  const before = playerLevel();
  save.xp += n; persist();
  const after = playerLevel();
  if (after > before) { save.coins += 25 * after; persist(); listeners.forEach(f => f(save.coins)); onLevelUp(after, 25 * after); }
}
export const isFound = key => save.found.includes(key);
// returns true the first time something is discovered
export function markFound(key) { if (isFound(key)) return false; save.found.push(key); persist(); return true; }
// returns true the first time a mission is completed
export function missionDone(i) {
  if (i < save.missions) return false;
  save.missions = i + 1; persist(); return true;
}

const CATS = {
  upgrades: { label: 'Upgrades' },
  skins: { label: 'Plane Skins', items: SKINS, kind: 'skin' },
  trails: { label: 'Trails', items: TRAILS, kind: 'trail' },
  worlds: { label: 'Worlds', items: WORLDS, kind: 'world' },
};
let tab = 'upgrades';

// Renders the shop into `el`. onEquip(kind, id) is called when something is equipped.
export function renderShop(el, onEquip) {
  const tabs = Object.entries(CATS).map(([k, c]) =>
    `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${c.label}</button>`).join('');
  let cards = '';
  if (tab === 'upgrades') {
    cards = Object.entries(UPGRADES).map(([id, u]) => {
      const lv = level(id), max = u.prices.length, price = u.prices[lv];
      const pips = '&#9632;'.repeat(lv) + '&#9633;'.repeat(max - lv);
      const btn = lv >= max ? '<button disabled>MAX</button>'
        : `<button data-buy="up:${id}" ${save.coins < price ? 'disabled' : ''}>Buy ${price} &#9679;</button>`;
      return `<div class="card"><b>${u.name}</b><span>${u.desc}</span><i>Level ${pips}</i>${btn}</div>`;
    }).join('');
  } else {
    const { items, kind } = CATS[tab];
    cards = Object.entries(items).map(([id, it]) => {
      const owned = save.owned.includes(`${kind}:${id}`), on = save[kind] === id, locked = !owned && (it.lvl || 0) > playerLevel();
      const sw = kind === 'skin' ? `<em style="background:linear-gradient(90deg,#${it.body.toString(16).padStart(6, '0')} 50%,#${it.wing.toString(16).padStart(6, '0')} 50%)"></em>`
        : kind === 'world' ? `<em style="background:#${it.sky.toString(16).padStart(6, '0')}"></em>`
        : it.rainbow ? '<em style="background:linear-gradient(90deg,red,orange,yellow,lime,cyan,blue,violet)"></em>'
        : it.color !== undefined ? `<em style="background:#${it.color.toString(16).padStart(6, '0')}"></em>` : '<em></em>';
      const btn = on ? '<button disabled>Equipped</button>'
        : owned ? `<button data-equip="${kind}:${id}">Equip</button>`
        : locked ? `<button disabled>&#128274; Level ${it.lvl}</button>`
        : locked ? `<button disabled>&#128274; Level ${it.lvl}</button>`
        : `<button data-buy="${kind}:${id}" ${save.coins < it.price ? 'disabled' : ''}>Buy ${it.price} &#9679;</button>`;
      return `<div class="card ${on ? 'equipped' : ''}">${sw}<b>${it.name}</b>${btn}</div>`;
    }).join('');
  }
  el.innerHTML = `<div class="tabs">${tabs}</div><div class="cards">${cards}</div>`;
  el.onclick = e => {
    const t = e.target.closest('button'); if (!t || t.disabled) return;
    if (t.dataset.tab) tab = t.dataset.tab;
    if (t.dataset.buy) {
      const [kind, id] = t.dataset.buy.split(':');
      if (kind === 'up') {
        const price = UPGRADES[id].prices[level(id)];
        if (price === undefined || save.coins < price) return;
        save.up[id] = level(id) + 1; addCoins(-price);
      } else {
        const it = CATS[kind + 's'].items[id];
        if (save.coins < it.price || (it.lvl || 0) > playerLevel()) return;
        save.owned.push(`${kind}:${id}`); addCoins(-it.price);
        save[kind] = id; persist(); onEquip(kind, id);
      }
    }
    if (t.dataset.equip) {
      const [kind, id] = t.dataset.equip.split(':');
      save[kind] = id; persist(); onEquip(kind, id);
    }
    renderShop(el, onEquip);
  };
}

// ---------- daily challenges and login streak ----------
const TASKS = [
  { id: 'coin', text: 'Collect {n} coins while flying', n: [25, 40, 60], reward: [40, 60, 90] },
  { id: 'deliver', text: 'Make {n} deliveries (Delivery or Sky Courier)', n: [3, 5, 8], reward: [50, 80, 120] },
  { id: 'land', text: 'Land on helipads or the runway {n} times', n: [2, 3, 5], reward: [40, 60, 90] },
  { id: 'ring', text: 'Fly through {n} rings', n: [15, 25, 40], reward: [40, 60, 90] },
  { id: 'explore', text: 'Discover {n} places or secret stars', n: [1, 2, 3], reward: [50, 80, 110] },
  { id: 'endless', text: 'Score {n} in one Endless Run', n: [150, 250, 400], reward: [50, 80, 120], best: true },
  { id: 'vip', text: 'Deliver {n} VIP orders in Sky Courier', n: [1, 2, 3], reward: [60, 100, 140] },
];
const STREAK = [20, 30, 45, 60, 80, 100, 150];
const dayKey = d => d.toDateString();
let onDaily = () => {};
export function setDailyHandler(fn) { onDaily = fn; }
// call once at start; returns { streak, bonus } on the first visit of a new day
export function startDay() {
  const today = dayKey(new Date());
  if (save.daily && save.daily.date === today) return null;
  const yesterday = dayKey(new Date(Date.now() - 864e5));
  save.streak = save.lastDay === yesterday ? (save.streak || 0) + 1 : 1;
  save.lastDay = today;
  const pool = [...TASKS].sort(() => Math.random() - 0.5).slice(0, 3);
  save.daily = { date: today, tasks: pool.map(t => { const d = Math.floor(Math.random() * 3); return { id: t.id, goal: t.n[d], reward: t.reward[d], prog: 0, done: false }; }) };
  const bonus = STREAK[Math.min(save.streak, 7) - 1];
  save.coins += bonus; persist(); listeners.forEach(f => f(save.coins));
  return { streak: save.streak, bonus };
}
export function dailyTasks() {
  return (save.daily ? save.daily.tasks : []).map(t => ({ ...t, text: TASKS.find(x => x.id === t.id).text.replace('{n}', t.goal) }));
}
// report progress: track('coin'), track('endless', score) ...
export function track(id, n = 1) {
  if (!save.daily) return;
  for (const t of save.daily.tasks) {
    if (t.id !== id || t.done) continue;
    t.prog = TASKS.find(x => x.id === id).best ? Math.max(t.prog, n) : t.prog + n;
    if (t.prog >= t.goal) { t.prog = t.goal; t.done = true; addCoins(t.reward); onDaily(t); }
    persist();
  }
}