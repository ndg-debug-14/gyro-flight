// "Sky Courier": a delivery business. Customers order things, you pick them up at the
// store (fly through the pickup ring) and lower them to the customer on a rope.
import * as THREE from 'three';
import { track } from './shop.js';

export const STORES = {
  amazon:  { name: 'Amazon Warehouse', color: '#ff9900', text: '#232f3e' },
  burger:  { name: 'Burger King', color: '#d62300', text: '#ffc72c' },
  electro: { name: 'ElectroWorld', color: '#1e5bd8', text: '#ffffff' },
  home:    { name: 'HomeStore', color: '#2e9a4a', text: '#ffffff' },
  pizza:   { name: "Mario's Pizza", color: '#c0392b', text: '#ffffff' },
  flowers: { name: 'Bloom Flowers', color: '#e84393', text: '#ffffff' },
  pets:    { name: 'PetWorld', color: '#8e44ad', text: '#ffe066' },
  toys:    { name: 'ToyLand', color: '#f39c12', text: '#1b1b1b' },
};
// heavy items must be lowered from lower and slower; food must be quick
const ITEMS = [
  { name: 'Amazon package', icon: '&#128230;', store: 'amazon', pay: 12, time: 100, size: [3, 2.4, 3], color: 0xc89a5b },
  { name: 'Books', icon: '&#128218;', store: 'amazon', pay: 10, time: 100, size: [2.5, 1.5, 2], color: 0xc89a5b },
  { name: 'New sneakers', icon: '&#128095;', store: 'amazon', pay: 14, time: 100, size: [3, 1.6, 2], color: 0xc89a5b },
  { name: 'Whopper meal', icon: '&#127828;', store: 'burger', pay: 11, time: 65, hot: true, size: [2, 2.6, 1.4], color: 0xd62300 },
  { name: 'Family bucket of fries', icon: '&#127839;', store: 'burger', pay: 13, time: 65, hot: true, size: [2.2, 2.6, 2.2], color: 0xffc72c },
  { name: 'Milkshakes', icon: '&#129380;', store: 'burger', pay: 9, time: 60, hot: true, size: [1.6, 2.6, 1.6], color: 0xf5f5f5 },
  { name: 'Big screen TV', icon: '&#128250;', store: 'electro', pay: 28, time: 120, size: [6, 3.6, 0.8], color: 0x111111 },
  { name: 'Gaming laptop', icon: '&#128187;', store: 'electro', pay: 22, time: 110, size: [2.6, 0.6, 1.8], color: 0x333344 },
  { name: 'Game console', icon: '&#127918;', store: 'electro', pay: 20, time: 110, size: [2.4, 1, 2], color: 0xeeeeee },
  { name: 'Fridge', icon: '&#129482;', store: 'home', pay: 38, time: 140, heavy: true, size: [3, 6, 3], color: 0xe8eef2 },
  { name: 'Sofa', icon: '&#128715;', store: 'home', pay: 34, time: 140, heavy: true, size: [6, 2.4, 2.6], color: 0x6a4a8a },
  { name: 'Washing machine', icon: '&#129530;', store: 'home', pay: 32, time: 140, heavy: true, size: [3, 3.4, 3], color: 0xffffff },
  { name: 'Bed', icon: '&#128719;', store: 'home', pay: 36, time: 140, heavy: true, size: [5, 1.6, 6], color: 0x8fb3d9 },
  { name: 'Smartphone', icon: '&#128241;', store: 'electro', pay: 18, time: 100, size: [1.2, 0.4, 2], color: 0x222222 },
  { name: 'Headphones', icon: '&#127911;', store: 'electro', pay: 14, time: 100, size: [1.6, 1.6, 1], color: 0xd0d0d0 },
  { name: 'Robot vacuum', icon: '&#129302;', store: 'electro', pay: 19, time: 110, size: [2.2, 0.8, 2.2], color: 0x444444 },
  { name: 'Toaster', icon: '&#127838;', store: 'home', pay: 12, time: 110, size: [1.6, 1.4, 1.2], color: 0xbbbbbb },
  { name: 'Pepperoni pizza', icon: '&#127829;', store: 'pizza', pay: 12, time: 65, hot: true, size: [3, 0.6, 3], color: 0xe0b070 },
  { name: 'Party pizza stack', icon: '&#127829;', store: 'pizza', pay: 20, time: 70, hot: true, size: [3, 2.4, 3], color: 0xe0b070 },
  { name: 'Garlic bread', icon: '&#129366;', store: 'pizza', pay: 8, time: 60, hot: true, size: [2.4, 0.8, 1], color: 0xd9a55a },
  { name: 'Wedding bouquet', icon: '&#128144;', store: 'flowers', pay: 18, time: 90, size: [1.4, 2.6, 1.4], color: 0xff7ab8 },
  { name: 'Dozen red roses', icon: '&#127801;', store: 'flowers', pay: 15, time: 90, size: [1.2, 2.4, 1.2], color: 0xd0103a },
  { name: 'Potted palm tree', icon: '&#127796;', store: 'flowers', pay: 22, time: 120, heavy: true, size: [2.4, 5, 2.4], color: 0x3f8f3a },
  { name: 'Dog food (giant bag)', icon: '&#129460;', store: 'pets', pay: 14, time: 110, size: [2.4, 3, 1.4], color: 0xb5651d },
  { name: 'Cat tree', icon: '&#128049;', store: 'pets', pay: 20, time: 120, size: [2, 5, 2], color: 0xcfa77a },
  { name: 'Fish tank', icon: '&#128032;', store: 'pets', pay: 26, time: 120, heavy: true, size: [4, 2.6, 2], color: 0x66c2ff },
  { name: 'Teddy bear', icon: '&#129528;', store: 'toys', pay: 12, time: 100, size: [2, 2.6, 1.6], color: 0xb07a4a },
  { name: 'LEGO mega set', icon: '&#129513;', store: 'toys', pay: 22, time: 110, size: [3, 1.6, 2.4], color: 0xe3000b },
  { name: 'Trampoline', icon: '&#129336;', store: 'toys', pay: 30, time: 130, heavy: true, size: [6, 1.4, 6], color: 0x2255aa },
  { name: 'Skateboard', icon: '&#128761;', store: 'toys', pay: 15, time: 100, size: [3, 0.6, 1], color: 0x111111 },
];
const THANKS = ['Thanks! &#128516;', 'Wow, that was fast!', 'Best courier ever!', 'You are a hero!', 'Perfect landing... I mean drop!', 'Five stars from me!', 'Amazing, thank you!'];
const HUNGRY = ['Finally, I am starving!', 'Still hot, yum!', 'Dinner is saved!', 'Smells amazing!'];
const STREETS = ['Oak Street', 'Maple Avenue', 'Elm Road', 'Pine Lane', 'Cedar Drive', 'River Road', 'Hill Street', 'Park Avenue', 'Sunset Blvd', 'Lake View', 'Main Street', 'Station Road'];
const NAMES = ['Emma', 'Liam', 'Sofia', 'Noah', 'Mia', 'Lucas', 'Lea', 'Ben', 'Anna', 'Max', 'Julia', 'Tom', 'Sara', 'Leo'];
const SHIFT = 480;   // seconds (8 minute shift)

function signTex(store) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = store.color; g.fillRect(0, 0, 256, 64);
  g.fillStyle = store.text; g.font = 'bold 30px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(store.name, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createBusiness({ group, city, plane, state, addCoins, addXP, level, beep, flashMsg, showMarker, hud, finish }) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const panel = document.getElementById('orders');
  const capacity = 3 + level('cargo');

  // ---- stores: signs on real buildings ----
  const offices = city.buildings.filter(b => b.h > 18 && b.h < 80 && !b.tower && Math.max(Math.abs(b.x), Math.abs(b.z)) < 1000 && b.w < 50);
  const hangar = city.buildings.find(b => b.x === 2350);
  const storeAt = { amazon: hangar };
  for (const k of Object.keys(STORES).filter(k => k !== 'amazon')) {
    let b; do { b = pick(offices); } while (Object.values(storeAt).includes(b));
    storeAt[k] = b;
  }
  const beamGeo = new THREE.CylinderGeometry(5, 5, 260, 12, 1, true);
  const ringGeo = new THREE.TorusGeometry(20, 1.4, 8, 32);
  for (const [k, b] of Object.entries(storeAt)) {
    const s = STORES[k];
    const sign = new THREE.Mesh(new THREE.BoxGeometry(Math.min(b.w, 40), 9, 1), [0, 0, 0, 0, 1, 1].map(i => i ? new THREE.MeshBasicMaterial({ map: signTex(s) }) : new THREE.MeshLambertMaterial({ color: 0x333333 })));
    sign.position.set(b.x, b.top + 6, b.z); group.add(sign);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: s.color }));
    ring.position.set(b.x, b.top + 32, b.z); ring.rotation.x = Math.PI / 2; group.add(ring);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(b.x, b.top + 130, b.z); group.add(beam);
    storeAt[k] = { b, ring, beam, pos: new THREE.Vector3(b.x, b.top + 32, b.z) };
  }

  // ---- customers: houses, offices and towers anywhere in the city ----
  const homes = city.buildings.filter(b => Math.max(Math.abs(b.x), Math.abs(b.z)) < 1080 && Math.max(Math.abs(b.x), Math.abs(b.z)) > 460 && b.h < 80 && !Object.values(storeAt).some(s => s.b === b) && !b.pad);
  let orders = [], earned = 0, ratings = [], t = 0, nextOrder = 30, id = 0, combo = 0, bestCombo = 0, delivered = 0;
  const custBeamMat = new THREE.MeshBasicMaterial({ color: 0x33ff66, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const vipBeamMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  // confetti burst when a package arrives (one burst at a time, 80 particles)
  const CONF = 80, confGeo = new THREE.BufferGeometry(), confPos = new Float32Array(CONF * 3), confCol = new Float32Array(CONF * 3), confVel = [];
  confGeo.setAttribute('position', new THREE.BufferAttribute(confPos, 3)); confGeo.setAttribute('color', new THREE.BufferAttribute(confCol, 3));
  const confetti = new THREE.Points(confGeo, new THREE.PointsMaterial({ size: 1.6, vertexColors: true })); confetti.visible = false; confetti.frustumCulled = false; group.add(confetti);
  let confT = 0;
  function burst(at) {
    const c = new THREE.Color();
    for (let i = 0; i < CONF; i++) {
      confPos.set([at.x, at.y + 3, at.z], i * 3);
      confVel[i] = new THREE.Vector3((Math.random() - 0.5) * 30, 10 + Math.random() * 25, (Math.random() - 0.5) * 30);
      c.setHSL(Math.random(), 1, 0.6); confCol.set([c.r, c.g, c.b], i * 3);
    }
    confGeo.attributes.color.needsUpdate = true; confetti.visible = true; confT = 2.2;
  }

  function newOrder() {
    const it = pick(ITEMS), b = pick(homes);
    const vip = Math.random() < 0.15;                         // VIP orders pay double
    const time = it.time + 30 + Math.random() * 15;             // extra 30-45 s for every order
    const o = { id: ++id, it, b, vip, status: 'waiting', left: time, time, who: pick(NAMES),
      addr: `${1 + Math.floor(Math.random() * 98)} ${pick(STREETS)}`, target: new THREE.Vector3(b.x, b.top, b.z) };
    o.beam = new THREE.Mesh(beamGeo, vip ? vipBeamMat : custBeamMat); o.beam.position.set(b.x, b.top + 130, b.z); o.beam.visible = false; group.add(o.beam);
    orders.push(o);
    beep(990, 0.12, 'triangle', 0.08); flashMsg(vip ? `&#11088; VIP order: ${it.name} for ${o.who}! Pays double` : `New order: ${it.name} for ${o.who}!`);
  }
  newOrder();                                   // one order to start, the next arrives after ~30 s

  // ---- package being lowered on a rope ----
  const ropeGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const rope = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0x222222 })); rope.frustumCulled = false; rope.visible = false; group.add(rope);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff })); crate.visible = false; group.add(crate);
  let lowering = null, lowerT = 0;
  const falling = [];   // packages floating down on parachutes
  const chuteGeo = new THREE.SphereGeometry(4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);

  function rate(o) {
    const frac = o.left / o.time;
    return frac > 0.5 ? 5 : frac > 0.25 ? 4 : 3;
  }
  function deliver(o) {
    const stars = rate(o), tip = stars === 5 ? Math.round(o.it.pay * 0.5) : stars === 4 ? Math.round(o.it.pay * 0.2) : 0;
    track('deliver'); if (o.vip) track('vip');
    combo = stars >= 4 ? combo + 1 : 0; bestCombo = Math.max(bestCombo, combo); delivered++;
    const mult = combo >= 5 ? 2 : combo >= 3 ? 1.5 : combo >= 2 ? 1.2 : 1;
    const pay = Math.round((o.it.pay + tip) * (o.vip ? 2 : 1) * mult);
    earned += pay; ratings.push(stars); addCoins(pay); addXP(5);
    beep(880, 0.3, 'triangle', 0.1); beep(1320, 0.25, 'triangle', 0.06);
    burst(o.target);
    const quote = pick(o.it.hot ? HUNGRY : THANKS);
    flashMsg(`${o.who}: "${quote}" ${'&#11088;'.repeat(stars)} +${pay}${o.vip ? ' VIP' : ''}${mult > 1 ? ` COMBO x${mult}` : ''}`);
    o.status = 'done'; group.remove(o.beam);
    // the package floats down on a parachute
    const pk = crate.clone(); pk.material = new THREE.MeshLambertMaterial({ color: o.it.color }); pk.scale.set(...o.it.size); pk.visible = true;
    pk.position.copy(crate.position); group.add(pk);
    const ch = new THREE.Mesh(chuteGeo, new THREE.MeshLambertMaterial({ color: 0xff4444, side: THREE.DoubleSide })); ch.position.y = 5 / o.it.size[1]; pk.add(ch);
    ch.scale.set(1 / o.it.size[0], 1 / o.it.size[1], 1 / o.it.size[2]);
    falling.push({ pk, target: o.target.clone(), life: 6 });
  }

  function rating() { return ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '5.0'; }

  function update(dt) {
    t += dt;
    const p = plane.position;
    if ((nextOrder -= dt) <= 0) { nextOrder = 35 + Math.random() * 15; if (orders.length < 4) newOrder(); }

    // timers and cancelled orders
    for (const o of orders) if (o.status !== 'done') {
      o.left -= dt;
      if (o.left <= 0) { o.status = 'done'; group.remove(o.beam); ratings.push(1); combo = 0; beep(150, 0.4, 'sawtooth', 0.1); flashMsg(`${o.who} cancelled the ${o.it.name} order (too late) &#9733;`); }
    }
    orders = orders.filter(o => o.status !== 'done');

    // pickup: fly through a store ring
    const loaded = orders.filter(o => o.status === 'loaded').length;
    for (const [k, s] of Object.entries(storeAt)) {
      const waiting = orders.filter(o => o.status === 'waiting' && o.it.store === k);
      s.beam.visible = s.ring.visible = waiting.length > 0;
      s.ring.rotation.z += dt;
      if (waiting.length && p.distanceTo(s.pos) < 24) {
        let n = 0;
        for (const o of waiting) if (loaded + n < capacity) { o.status = 'loaded'; o.beam.visible = true; n++; }
        if (n) { beep(700, 0.2, 'triangle', 0.1); flashMsg(`Picked up ${n} order${n > 1 ? 's' : ''} at ${STORES[k].name}`); }
        else flashMsg(`Cargo hold full! (${capacity} items)`);
      }
    }

    // lowering to a customer
    const near = orders.find(o => o.status === 'loaded' && Math.hypot(p.x - o.target.x, p.z - o.target.z) < 45);
    if (near) {
      const above = p.y - near.target.y, maxAlt = near.it.heavy ? 60 : 95;
      const ok = above > 4 && above < maxAlt && (!near.it.heavy || state.speed < 55);
      if (ok) {
        if (lowering !== near) { lowering = near; lowerT = 0; crate.material.color.set(near.it.color); crate.scale.set(...near.it.size); }
        lowerT += dt / (near.it.heavy ? 1.6 : 1.0);
        if (lowerT >= 1) { deliver(near); lowering = null; }
      } else {
        lowering = null;
        flashMsg(above >= maxAlt ? `Fly lower to drop the ${near.it.name}!` : near.it.heavy ? 'Slow down for heavy items (S)!' : 'Too low!');
      }
    } else lowering = null;
    rope.visible = crate.visible = !!lowering;
    if (lowering) {
      const drop = Math.min(lowerT, 1) * Math.min(25, p.y - lowering.target.y - 2);
      crate.position.set(p.x, p.y - 2 - drop, p.z);
      ropeGeo.attributes.position.setXYZ(0, p.x, p.y - 1, p.z); ropeGeo.attributes.position.setXYZ(1, crate.position.x, crate.position.y + lowering.it.size[1] / 2, crate.position.z);
      ropeGeo.attributes.position.needsUpdate = true;
    }
    if (confT > 0) {
      confT -= dt;
      for (let i = 0; i < CONF; i++) { confVel[i].y -= 25 * dt; confPos[i * 3] += confVel[i].x * dt; confPos[i * 3 + 1] += confVel[i].y * dt; confPos[i * 3 + 2] += confVel[i].z * dt; }
      confGeo.attributes.position.needsUpdate = true; if (confT <= 0) confetti.visible = false;
    }
    for (const f of falling) {
      f.life -= dt;
      f.pk.position.lerp(f.target, Math.min(1, dt * 0.9));
      if (f.life <= 0) { group.remove(f.pk); f.gone = true; }
    }
    for (let i = falling.length - 1; i >= 0; i--) if (falling[i].gone) falling.splice(i, 1);

    // HUD, order list and marker
    const left = SHIFT - t;
    hud.innerHTML = `SKY COURIER &nbsp; Earned ${earned} &#9679; &nbsp; Rating ${rating()} &#11088; &nbsp; Shift ${Math.ceil(left)} s${combo >= 2 ? ` &nbsp; <span style="color:#ff0">COMBO ${combo}</span>` : ''}` +
      `<br><small>Cargo ${orders.filter(o => o.status === 'loaded').length}/${capacity} &middot; ring = pick up &middot; fly low over green light = drop</small>`;
    panel.style.display = 'block';
    panel.innerHTML = '<b>ORDERS</b>' + orders.map(o => {
      const hot = o.it.hot ? ' &#128293;' : '', heavy = o.it.heavy ? ' <i>heavy</i>' : '';
      const step = o.status === 'waiting' ? `pick up at <span style="color:${STORES[o.it.store].color}">${STORES[o.it.store].name}</span>` : `<span style="color:#3f5">deliver to ${o.addr}</span>`;
      return `<div class="order ${o.left < 20 ? 'late' : ''} ${o.vip ? 'vip' : ''}">${o.vip ? '&#11088; VIP ' : ''}${o.it.icon} ${o.it.name}${hot}${heavy}<br><small>${o.who} &middot; ${step} &middot; ${Math.ceil(o.left)} s</small></div>`;
    }).join('') || '<div class="order">Waiting for orders...</div>';
    // marker: nearest loaded customer, otherwise the store with the most urgent waiting order
    const loadedList = orders.filter(o => o.status === 'loaded');
    if (loadedList.length) {
      const o = loadedList.reduce((a, b) => (a.target.distanceTo(p) < b.target.distanceTo(p) ? a : b));
      showMarker(o.target, o.it.icon + ' ' + o.who);
    } else {
      const w = orders.filter(o => o.status === 'waiting').sort((a, b) => a.left - b.left)[0];
      if (w) showMarker(storeAt[w.it.store].pos, STORES[w.it.store].name);
    }

    if (left <= 0) {
      panel.style.display = 'none';
      finish(`SHIFT OVER!<br>Earned ${earned} coins &middot; Rating ${rating()} &#11088;<br><small>${delivered} deliveries &middot; best combo ${bestCombo}</small>`, { earned }, 'business', earned);
    }
  }
  function radar() {
    const pts = [];
    for (const o of orders) {
      if (o.status === 'loaded') pts.push({ x: o.target.x, z: o.target.z, c: o.vip ? '#ffd700' : '#33ff66', s: 5, keep: true });
      else { const s = storeAt[o.it.store]; pts.push({ x: s.pos.x, z: s.pos.z, c: STORES[o.it.store].color, s: 5, keep: true, shape: 'sq' }); }
    }
    return pts;
  }
  function stop() { panel.style.display = 'none'; group.parent && group.parent.remove(group); }
  return { update, stop, radar, get earned() { return earned; }, get orders() { return orders; }, stores: storeAt };
}
