// Game modes and missions.
import * as THREE from 'three';
import { createBusiness } from './business.js';
import { createOgre } from './ogre.js';
import { track } from './shop.js';

const ringGeo = new THREE.TorusGeometry(15, 1.2, 8, 32);
const coinGeo = new THREE.CylinderGeometry(3, 3, 0.6, 16).rotateX(Math.PI / 2);
const clockGeo = new THREE.OctahedronGeometry(3.5);
const mineGeo = new THREE.IcosahedronGeometry(5, 0);
const pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
const goldMat = new THREE.MeshLambertMaterial({ color: 0xffcc22, emissive: 0x664400 });
const clockMat = new THREE.MeshLambertMaterial({ color: 0x33ddff, emissive: 0x115566 });
const mineMat = new THREE.MeshLambertMaterial({ color: 0x992222, emissive: 0x330000, flatShading: true });
const moverMat = new THREE.MeshLambertMaterial({ color: 0xff5500, emissive: 0x552200, flatShading: true });
const pillarMat = new THREE.MeshLambertMaterial({ color: 0x8a7f6a });
const bonusMat = new THREE.MeshLambertMaterial({ color: 0xff44ff, emissive: 0x551155 });

const rand = (a, b) => a + Math.random() * (b - a);
const DEG = 180 / Math.PI;

let actx = null;
export function beep(freq, dur = 0.12, type = 'square', vol = 0.06) {
  if (window.__muted) return;
  try {
    actx = actx || new AudioContext();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch { /* audio not available */ }
}

export const MODES = {
  free:     { title: 'Free Flight', desc: 'Fly anywhere, collect coins, land on helipads' },
  race:     { title: 'Ring Race', desc: 'Fly through 12 rings as fast as you can' },
  coins:    { title: 'Coin Rush', desc: 'Grab coins before time runs out, blue gems add time' },
  endless:  { title: 'Endless Run', desc: 'Dodge towers and mines, it slowly gets faster' },
  landing:  { title: 'Landing Challenge', desc: 'Land on the airport runway as smoothly as you can', city: true },
  delivery: { title: 'Delivery', desc: 'Fly packages between heliports. Land slowly on the H', city: true },
  tour:     { title: 'City Tour', desc: 'Ring race through the streets between skyscrapers', city: true },
  ogre:     { title: 'Ogre Attack', desc: 'Cross the red wall and a giant ogre chases you. Crash onto his head to win!', city: true },
  business: { title: 'Sky Courier', desc: 'Run a delivery business: customers order, you pick up and drop it off', city: true },
};

// Levels: each one unlocks the next.
export const MISSIONS = [
  { name: 'First Flight', world: 'valley', mode: 'race', opts: { rings: 6 }, goal: 'Fly through 6 rings', reward: 30, check: r => r.finished },
  { name: 'Coin Collector', world: 'valley', mode: 'coins', goal: 'Collect 15 coins', reward: 30, check: r => r.coins >= 15 },
  { name: 'Touchdown', world: 'city', mode: 'landing', goal: 'Land on the runway', reward: 40, check: r => r.landed },
  { name: 'Desert Dash', world: 'desert', mode: 'race', opts: { rings: 10 }, goal: 'Finish 10 rings in the canyon', reward: 50, check: r => r.finished },
  { name: 'Express Courier', world: 'city', mode: 'delivery', goal: 'Make 2 deliveries', reward: 60, check: r => r.deliveries >= 2 },
  { name: 'Survivor', world: 'valley', mode: 'endless', goal: 'Score 250 in Endless Run', reward: 60, check: r => r.score >= 250 },
  { name: 'Snow Gold', world: 'snow', mode: 'coins', goal: 'Collect 25 coins in the mountains', reward: 70, check: r => r.coins >= 25 },
  { name: 'Downtown Ace', world: 'city', mode: 'tour', goal: 'Finish the City Tour', reward: 80, check: r => r.finished },
  { name: 'Island Hopper', world: 'islands', mode: 'endless', goal: 'Score 400 over the islands', reward: 90, check: r => r.score >= 400 },
  { name: 'Sky Courier', world: 'city', mode: 'business', goal: 'Earn 60 coins in one Sky Courier shift', reward: 100, check: r => r.earned >= 60 },
  { name: 'Lava Legend', world: 'lava', mode: 'race', opts: { rings: 14 }, goal: 'Finish 14 rings over the lava', reward: 120, check: r => r.finished },
];

export function createModes(ctx) {
  const { scene, camera, plane, state, groundAt, resetPlane, placePlane, addCoins, addXP, level, getCity, missionDone } = ctx;
  const group = new THREE.Group();
  scene.add(group);
  const hud = document.getElementById('modehud');
  const msg = document.getElementById('msg');
  const marker = document.getElementById('marker');
  const best = JSON.parse(localStorage.getItem('gyroflight.best') || '{}');
  const saveBest = () => localStorage.setItem('gyroflight.best', JSON.stringify(best));

  let mode = 'free', objs = [], m = {}, over = false, opts = {};
  const fwd = new THREE.Vector3(), side = new THREE.Vector3(), tmp = new THREE.Vector3(), target = new THREE.Vector3();

  function add(type, geo, mat, pos, extra = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    group.add(mesh);
    const o = { type, mesh, base: pos.clone(), ...extra };
    objs.push(o);
    return o;
  }
  function remove(o) { group.remove(o.mesh); o.dead = true; }
  function clear() { objs.forEach(o => group.remove(o.mesh)); objs = []; }

  function addPillar(x, z, top, r) {
    const g = groundAt(x, z, r), h = Math.max(20, top - g);
    const o = add('pillar', pillarGeo, pillarMat, new THREE.Vector3(x, g + h / 2, z), { r, top: g + h });
    o.mesh.scale.set(r, h, r);
  }
  function addMine(pos, moving) {
    add('mine', mineGeo, moving ? moverMat : mineMat, pos,
      moving ? { amp: rand(12, 28), spd: rand(0.8, 1.8), ph: rand(0, 6), axis: Math.random() < 0.5 ? 'x' : 'y' } : {});
  }
  function addRing(pos, dir) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
    const o = add('ring', ringGeo, mat, pos);
    o.mesh.lookAt(pos.x + dir.x, pos.y + dir.y, pos.z + dir.z);
    m.rings.push(o);
  }
  function horizFwd() {
    fwd.set(0, 0, -1).applyQuaternion(plane.quaternion); fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    fwd.normalize(); side.set(-fwd.z, 0, fwd.x);
  }
  function scatterCoins(lines) {
    for (let l = 0; l < lines; l++) {        // lines of 5 coins
      const a = rand(0, Math.PI * 2), r = rand(200, 1300), dir = rand(0, Math.PI * 2);
      const cx = Math.sin(a) * r, cz = -Math.cos(a) * r;
      const y = groundAt(cx, cz, 40) + rand(30, 120);
      for (let k = 0; k < 5; k++) {
        const x = cx + Math.sin(dir) * k * 22, z = cz - Math.cos(dir) * k * 22;
        add('coin', coinGeo, goldMat, new THREE.Vector3(x, Math.max(y, groundAt(x, z, 10) + 15), z));
      }
    }
  }
  const pads = () => (getCity() ? getCity().pads.filter(p => p.type === 'pad') : []);
  function newTarget() {
    const list = pads().filter(p => p !== m.target);
    m.target = list[Math.floor(Math.random() * list.length)];
    getCity().highlight(m.target);
  }

  // ---------- setup per mode ----------
  const setup = {
    free() {
      m = { coins: 0, landedPads: new Set() };
      if (getCity()) { const rw = getCity().runway; placePlane(rw.x0 + 60, rw.y, 0, -Math.PI / 2, rw); }
      scatterCoins(12);
    },
    test() { m = {}; },

    race() {
      m = { idx: 0, t: 0, rings: [], total: opts.rings || 12 };
      let x = 0, z = 0, y = plane.position.y, hd = 0;
      for (let i = 0; i < m.total; i++) {
        hd += rand(-0.45, 0.45);
        const dir = new THREE.Vector3(Math.sin(hd), 0, -Math.cos(hd));
        x += dir.x * 240; z += dir.z * 240;
        const g = groundAt(x, z, 30);
        y = Math.min(Math.max(y + rand(-45, 45), g + 60), g + 220);
        addRing(new THREE.Vector3(x, y, z), dir);
      }
      colorRings();
    },

    tour() {
      m = { idx: 0, t: 0, rings: [], total: 10 };
      const B = 120, lim = 7;
      let i = 8, j = 0, di = -1, dj = 0;
      placePlane(i * B + 220, 70, 0, Math.PI / 2);
      for (let k = 0; k < m.total; k++) {
        if (k > 0 && Math.random() < 0.4) { [di, dj] = Math.random() < 0.5 ? [dj, -di] : [-dj, di]; }
        if (Math.abs(i + di * 2) > lim || Math.abs(j + dj * 2) > lim) { [di, dj] = [-dj, di]; if (Math.abs(i + di * 2) > lim || Math.abs(j + dj * 2) > lim) { di = -di; dj = -dj; } }
        i += di * 2; j += dj * 2;
        addRing(new THREE.Vector3(i * B, rand(45, 85), j * B), new THREE.Vector3(di, 0, dj));
      }
      colorRings();
    },

    coins() {
      m = { t: 75 + 10 * level('clock'), coins: 0 };
      scatterCoins(10);
      for (let i = 0; i < 6; i++) {
        const a = rand(0, Math.PI * 2), r = rand(300, 1300), x = Math.sin(a) * r, z = -Math.cos(a) * r;
        add('clock', clockGeo, clockMat, new THREE.Vector3(x, groundAt(x, z, 10) + rand(40, 130), z));
      }
      for (let i = 0; i < 22; i++) {
        const a = rand(0, Math.PI * 2), r = rand(200, 1400), x = Math.sin(a) * r, z = -Math.cos(a) * r;
        addMine(new THREE.Vector3(x, groundAt(x, z, 10) + rand(30, 150), z), i % 4 === 0);
      }
    },

    endless() {
      m = { dist: 0, next: 0, t: 0, coins: 0, rings: 0, score: 0 };
      state.speedBonus = 0;
      horizFwd();
      for (let d = 380; d <= 750; d += 150) spawnCluster(d, 0);
    },

    landing() {
      m = { t: 0 };
      const x = 3300, y = Math.max(140, groundAt(x, 0, 0) + 90);
      placePlane(x, y, 0, Math.PI / 2);
      state.throttle = 0.2;
      getCity().highlight(getCity().runway);
    },

    ogre() {
      const g = new THREE.Group(); group.add(g);
      placePlane(1900, 150, 0, Math.PI / 2);
      // terrain height only (a huge negative radius makes the building check never match)
      m = { t: 0, ogre: createOgre({ parent: g, city: getCity(), plane, terrainAt: (x, z) => groundAt(x, z, -1e9), addCoins, beep, flashMsg }) };
    },

    business() {
      const g = new THREE.Group(); group.add(g);
      placePlane(1900, 150, 0, Math.PI / 2);
      m = { biz: createBusiness({ group: g, city: getCity(), plane, state, addCoins, addXP, level, beep, flashMsg, showMarker, hud, finish }) };
    },

    delivery() {
      m = { t: 200, deliveries: 0 };
      const start = pads().find(p => p.name === 'Airport Heliport');
      placePlane(start.x, start.y, start.z, Math.PI / 2, start);
      m.target = start; newTarget();
    },
  };

  function colorRings() {
    m.rings.forEach((o, i) => {
      const mat = o.mesh.material;
      if (i < m.idx) { o.mesh.visible = false; return; }
      mat.color.set(i === m.idx ? 0x33ff55 : i === m.idx + 1 ? 0xffee33 : 0xffffff);
      mat.opacity = i === m.idx ? 0.95 : i === m.idx + 1 ? 0.6 : 0.3;
    });
  }

  function spawnCluster(ahead, lvl) {
    const p = plane.position;
    const bx = p.x + fwd.x * ahead, bz = p.z + fwd.z * ahead;
    const n = 1 + Math.floor(Math.random() * (1.5 + 2.5 * lvl));
    for (let i = 0; i < n; i++) {
      const s = rand(-90, 90), f = rand(-40, 40);
      const x = bx + side.x * s + fwd.x * f, z = bz + side.z * s + fwd.z * f;
      const g = groundAt(x, z, 10), r = Math.random();
      if (r < 0.4) addPillar(x, z, Math.max(p.y, g + 40) + rand(30, 110), rand(6, 10));
      else addMine(new THREE.Vector3(x, Math.max(p.y + rand(-35, 35), g + 20), z), r > 0.85 - 0.25 * lvl);
    }
    const c = Math.random();
    if (c < 0.65) {
      const s = rand(-70, 70), y = p.y + rand(-20, 20);
      for (let k = 0; k < 4; k++) {
        const x = bx + side.x * s + fwd.x * (60 + k * 18), z = bz + side.z * s + fwd.z * (60 + k * 18);
        add('coin', coinGeo, goldMat, new THREE.Vector3(x, Math.max(y, groundAt(x, z, 5) + 15), z));
      }
    } else if (c < 0.9) {
      const x = bx + fwd.x * 90 + side.x * rand(-50, 50), z = bz + fwd.z * 90 + side.z * rand(-50, 50);
      const o = add('bonus', ringGeo, bonusMat, new THREE.Vector3(x, Math.max(p.y + rand(-15, 15), groundAt(x, z, 15) + 25), z));
      o.mesh.lookAt(o.mesh.position.x + fwd.x, o.mesh.position.y, o.mesh.position.z + fwd.z);
    }
  }

  // ---------- public ----------
  function start(name, o = {}) {
    if (m.biz) m.biz.stop();
    if (m.ogre) m.ogre.stop();
    if (getCity()) getCity().restore();
    mode = name; opts = o; over = false; clear(); resetPlane(); state.speedBonus = 0;
    msg.textContent = ''; marker.style.display = 'none';
    if (getCity()) getCity().highlight(null);
    m = {}; setup[mode](); m.armor = level('armor');
  }

  // stats: { finished, coins, score, landed, deliveries }
  function finish(text, stats = {}, key, value, lowerIsBetter) {
    over = true; state.crashed = true;
    let rec = '';
    if (opts.mission !== undefined) {
      const ms = MISSIONS[opts.mission];
      if (ms.check(stats)) {
        const first = missionDone(opts.mission);
        if (first) addCoins(ms.reward);
        addXP(30);
        rec = `<br><small style="color:#3f5">LEVEL ${opts.mission + 1} COMPLETE!${first ? ` +${ms.reward} coins` : ''}</small>`;
        beep(880, 0.5, 'triangle', 0.1);
      } else rec = `<br><small style="color:#f88">Level failed: ${ms.goal}</small>`;
    } else if (key) {
      const old = best[key];
      if (old === undefined || (lowerIsBetter ? value < old : value > old)) { best[key] = value; saveBest(); rec = '<br><small>NEW BEST!</small>'; beep(880, 0.4, 'triangle', 0.1); }
      else rec = `<br><small>Best: ${old}</small>`;
    }
    msg.innerHTML = text + rec + '<br><small>R = retry &middot; Esc = menu</small>';
    document.getElementById('orders').style.display = 'none';
    marker.style.display = 'none';
    if (getCity()) getCity().highlight(null);
  }

  function onCrash() {
    beep(90, 0.5, 'sawtooth', 0.12);
    if (over) return;
    if (mode === 'endless') track('endless', m.score);
    if (mode === 'endless') finish(`CRASHED<br>Score ${m.score}`, { score: m.score }, 'endless', m.score);
    else if (mode === 'coins') finish(`CRASHED<br>${m.coins} coins`, { coins: m.coins }, 'coins', m.coins);
    else if (mode === 'business') finish(`CRASHED<br>Earned ${m.biz.earned} coins`, { earned: m.biz.earned }, 'business', m.biz.earned);
    else if (mode === 'delivery') finish(`CRASHED<br>${m.deliveries} deliveries`, { deliveries: m.deliveries }, 'delivery', m.deliveries);
    else if (mode === 'ogre') finish('SQUASHED!<br><small>The ogre wins this time</small>', {}, null);
    else finish('CRASHED', {});
  }

  // called by the flight code when the plane touches down gently on a runway or helipad
  function onLand(pad, q) {
    if (over) return;
    track('land');
    beep(520, 0.2, 'triangle', 0.1);
    if (mode === 'landing' && pad.type === 'runway') {
      const score = Math.max(10, Math.round(100 - Math.max(0, q.speed - 30) * 1.5 - Math.abs(q.pitch) * 1.5 - Math.abs(q.bank) * 2 - Math.abs(q.offset) * 1.2));
      addCoins(Math.round(score / 4)); addXP(10);
      finish(`LANDED!<br>Landing score ${score}/100`, { landed: true, score }, 'landing', score);
    } else if (mode === 'delivery' && pad === m.target) {
      m.deliveries++; m.t += 60; track('deliver'); addCoins(15); addXP(10);
      flashMsg('Delivered! +15 coins +60 s'); newTarget();
    } else if (m.landedPads && !m.landedPads.has(pad)) {
      m.landedPads.add(pad); addCoins(5); flashMsg(`Landed on ${pad.name}! +5`);
    }
  }

  function showMarker(pos, label) {
    const dist = plane.position.distanceTo(pos);          // measure before projecting
    tmp.copy(pos).project(camera);
    let x = tmp.x, y = tmp.y;
    if (tmp.z > 1) { x = -x; y = -y; }
    const onScreen = tmp.z <= 1 && Math.abs(x) < 0.95 && Math.abs(y) < 0.95;
    if (!onScreen) { const k = 0.92 / Math.max(Math.abs(x), Math.abs(y), 1e-3); x *= k; y *= k; }
    marker.style.display = 'block';
    marker.style.left = ((x + 1) / 2 * innerWidth) + 'px';
    marker.style.top = ((1 - y) / 2 * innerHeight) + 'px';
    marker.innerHTML = (label ? label + ' ' : '') + Math.round(dist) + ' m';   // labels are our own text (may contain emoji codes)
  }
  function nearestCoin() {
    let near = null, nd = Infinity;
    for (const o of objs) if (o.type === 'coin') { const d = plane.position.distanceToSquared(o.mesh.position); if (d < nd) { nd = d; near = o; } }
    return near;
  }
  function ringProgress(dt, title, key) {
    m.t += dt;
    const ring = m.rings[m.idx];
    if (plane.position.distanceTo(ring.mesh.position) < 16) {
      beep(700 + m.idx * 40, 0.15, 'triangle', 0.1); addCoins(3); track('ring');
      m.idx++;
      if (m.idx >= m.rings.length) { addCoins(20); addXP(20); return finish(`FINISHED!<br>${m.t.toFixed(1)} s`, { finished: true }, opts.rings ? null : key, +m.t.toFixed(1), true); }
      colorRings();
    }
    hud.innerHTML = `${title} &nbsp; Ring ${m.idx + 1}/${m.rings.length} &nbsp; ${m.t.toFixed(1)} s`;
    showMarker(m.rings[m.idx].mesh.position);
  }

  function update(dt, time) {
    if (m.ogre && (over || state.crashed)) m.ogre.update(dt, time, true);   // keep animating
    if (over || state.crashed) return;
    const p = plane.position;
    const grab = 11 + 4 * level('magnet');

    for (const o of objs) {
      if (o.dead) continue;
      if (o.type === 'coin' || o.type === 'clock') o.mesh.rotation.y += dt * 3;
      if (o.type === 'mine') {
        o.mesh.rotation.x += dt; o.mesh.rotation.y += dt * 0.7;
        if (o.amp) o.mesh.position[o.axis] = o.base[o.axis] + Math.sin(time * o.spd + o.ph) * o.amp;
      }
      const d = p.distanceTo(o.mesh.position);
      if (o.type === 'coin' && d < grab) {
        remove(o); m.coins = (m.coins || 0) + 1; addCoins(2); track('coin'); beep(1200 + (m.coins % 5) * 120, 0.08);
      } else if (o.type === 'clock' && d < 11) {
        remove(o); m.t += 8; beep(660, 0.25, 'triangle', 0.1); flashMsg('+8 s');
      } else if (o.type === 'bonus' && d < 15) {
        remove(o); m.rings++; addCoins(5); track('ring'); beep(990, 0.25, 'triangle', 0.1); flashMsg('+100  +5 coins');
      } else if (o.type === 'mine' && d < 7) {
        if (m.armor > 0) { remove(o); m.armor--; beep(300, 0.3, 'square', 0.1); flashMsg('ARMOR SAVED YOU!'); }
        else if (mode === 'coins') { remove(o); m.t = Math.max(0, m.t - 5); beep(120, 0.35, 'sawtooth', 0.12); flashMsg('BOOM! -5 s'); }
        else { state.crashed = true; onCrash(); return; }
      } else if (o.type === 'pillar') {
        const dx = p.x - o.mesh.position.x, dz = p.z - o.mesh.position.z;
        if (dx * dx + dz * dz < (o.r + 2) ** 2 && p.y < o.top + 1) {
          if (m.armor > 0) { remove(o); m.armor--; beep(300, 0.3, 'square', 0.1); flashMsg('ARMOR SAVED YOU!'); }
          else { state.crashed = true; onCrash(); return; }
        }
      }
    }
    if (objs.some(o => o.dead)) objs = objs.filter(o => !o.dead);

    if (mode === 'test') hud.innerHTML = 'TEST FLIGHT &nbsp; <small>no crashing &middot; Esc = menu</small>';
    else if (mode === 'race') ringProgress(dt, 'RING RACE', 'race');
    else if (mode === 'tour') ringProgress(dt, 'CITY TOUR', 'tour');
    else if (mode === 'coins') {
      m.t -= dt;
      if (m.t <= 0) return finish(`TIME UP!<br>${m.coins} coins`, { coins: m.coins }, 'coins', m.coins);
      hud.innerHTML = `COIN RUSH &nbsp; Coins ${m.coins} &nbsp; Time ${Math.ceil(m.t)} s`;
      const c = nearestCoin(); if (c) showMarker(c.mesh.position); else marker.style.display = 'none';
    } else if (mode === 'free') {
      hud.innerHTML = `FREE FLIGHT &nbsp; Coins ${m.coins}` + (state.landed ? ' &nbsp; <small>tilt back or W to take off</small>' : '');
      const c = nearestCoin(); if (c) showMarker(c.mesh.position); else { marker.style.display = 'none'; scatterCoins(12); }
    } else if (mode === 'endless') {
      m.t += dt;
      m.dist += state.speed * dt;
      state.speedBonus = Math.min(40, m.t * 0.3);
      const lvl = Math.min(1, m.t / 180);
      horizFwd();
      while (m.dist > m.next) { spawnCluster(750, lvl); m.next += 150 - 60 * lvl; }
      for (const o of objs) if (o.mesh.position.distanceTo(p) > 1100) remove(o);
      m.score = Math.floor(m.dist / 10) + m.coins * 25 + m.rings * 100;
      hud.innerHTML = `ENDLESS RUN &nbsp; Score ${m.score} &nbsp; Coins ${m.coins}`;
    } else if (mode === 'landing') {
      m.t += dt;
      const rw = getCity().runway;
      target.set(rw.x1 - 80, rw.y, 0);
      hud.innerHTML = `LANDING &nbsp; <small>slow down (S), keep the nose level, touch down on the runway</small>`;
      showMarker(target, 'RUNWAY');
      if (m.t > 120) finish('Out of time', {});
    } else if (mode === 'ogre') {
      m.t += dt;
      const ev = m.ogre.update(dt, time);
      if (ev === 'crash') { state.crashed = true; onCrash(); return; }
      if (ev === 'defeat') { addCoins(150); addXP(50); return finish(`OGRE DEFEATED!<br><small>+150 coins &middot; city damage -${m.ogre.lost} coins</small>`, { defeated: true }, 'ogre', +m.t.toFixed(1), true); }
      hud.innerHTML = m.ogre.active
        ? `OGRE ATTACK &nbsp; <span style="color:#9f4">The ogre is chasing you!</span> &nbsp; City damage -${m.ogre.lost} &#9679;<br><small>Dive onto his HEAD from above to beat him. Don't hit his body!</small>`
        : `OGRE ATTACK &nbsp; <small>Fly past the red boundary wall... if you dare</small>`;
      if (m.ogre.active) showMarker(m.ogre.head, 'OGRE'); else marker.style.display = 'none';
    } else if (mode === 'business') {
      m.biz.update(dt);
    } else if (mode === 'delivery') {
      m.t -= dt;
      if (m.t <= 0) return finish(`TIME UP!<br>${m.deliveries} deliveries`, { deliveries: m.deliveries }, 'delivery', m.deliveries);
      hud.innerHTML = `DELIVERY &nbsp; Delivered ${m.deliveries} &nbsp; Time ${Math.ceil(m.t)} s<br><small>Fly to ${m.target.name} and land on the H</small>`;
      showMarker(target.set(m.target.x, m.target.y, m.target.z), 'H');
    }
    if (m.armor > 0) hud.innerHTML += ` &nbsp; &#128737; x${m.armor}`;
  }

  let flashT = 0;
  function flashMsg(t) {
    msg.textContent = t; clearTimeout(flashT);
    flashT = setTimeout(() => { if (!over) msg.textContent = ''; }, 1200);
  }

  // dots for the mini-map radar
  function radar() {
    const pts = [];
    if (m.rings) m.rings.forEach((r, i) => { if (i >= m.idx && i < m.idx + 3) pts.push({ x: r.mesh.position.x, z: r.mesh.position.z, c: i === m.idx ? '#33ff55' : '#ffee33', s: i === m.idx ? 5 : 3.5, keep: i === m.idx }); });
    for (const o of objs) {
      if (o.type === 'coin') pts.push({ x: o.mesh.position.x, z: o.mesh.position.z, c: '#ffcc22', s: 1.8 });
      else if (o.type === 'clock') pts.push({ x: o.mesh.position.x, z: o.mesh.position.z, c: '#33ddff', s: 2.5 });
      else if (o.type === 'mine' || o.type === 'pillar') pts.push({ x: o.mesh.position.x, z: o.mesh.position.z, c: '#ff4444', s: 1.8 });
    }
    if (m.target && mode === 'delivery') pts.push({ x: m.target.x, z: m.target.z, c: '#33ff66', s: 5, keep: true, label: 'H' });
    if (mode === 'landing' && getCity()) pts.push({ x: getCity().runway.x1 - 80, z: 0, c: '#33ff66', s: 5, keep: true });
    if (m.biz) pts.push(...m.biz.radar());
    if (m.ogre && m.ogre.active) pts.push({ x: m.ogre.head.x, z: m.ogre.head.z, c: '#8fff3f', s: 7, keep: true, label: 'OGRE' });
    return pts;
  }

  return { start, update, onCrash, onLand, radar, restart: () => start(mode, opts), best,
    get mode() { return mode; }, get opts() { return opts; }, get data() { return m; }, get objs() { return objs; } };
}
