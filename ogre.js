// Ogre Attack: leave the city boundary and a goofy giant green ogre appears and chases you.
// Crash onto his HEAD from above to beat him. If he walks into the city he flattens houses
// and people, and every bit of damage costs you coins.
import * as THREE from 'three';

export const BOUNDS = { x: 600, z: 0, r: 2300 };
const LINES = ['BLEHHHH!', 'Come back here, little birdie!', 'I just wanna play catch!', 'OI! Get off my land!', 'Who wants a big green hug?', 'Stomp stomp stomp!', 'My swamp, my rules!'];

export function createOgre({ parent, city, plane, terrainAt, addCoins, beep, flashMsg }) {
  const group = new THREE.Group(); parent.add(group);
  const M = c => new THREE.MeshLambertMaterial({ color: c });

  // red boundary wall
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(BOUNDS.r, BOUNDS.r, 700, 72, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }));
  wall.position.set(BOUNDS.x, 250, BOUNDS.z); group.add(wall);

  // ---------- the ogre (about 120 m tall, faces +z) ----------
  const ogre = new THREE.Group(); ogre.visible = false; group.add(ogre);
  const skin = M(0x8fc23f), vest = M(0x5a3d22), shirt = M(0xe9e1c6), pants = M(0x7a5c3a), dark = M(0x1d1d1d), white = M(0xffffff);
  const add = (geo, mat, x, y, z, p) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
  const legs = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.set(s * 10, 42, 0); ogre.add(g);
    add(new THREE.CylinderGeometry(7, 8, 40, 10), pants, 0, -20, 0, g);
    add(new THREE.BoxGeometry(14, 6, 20), vest, 0, -40, 4, g);           // boots
    return g;
  });
  const body = new THREE.Group(); body.position.y = 42; ogre.add(body);
  add(new THREE.SphereGeometry(25, 18, 14), shirt, 0, 22, 0, body).scale.set(1.05, 1.15, 0.9);   // round belly
  add(new THREE.CylinderGeometry(26, 26, 36, 20, 1, true, 0.7, Math.PI * 2 - 1.4), vest, 0, 26, 0, body);
  add(new THREE.CylinderGeometry(26.5, 26.5, 5, 20), M(0x3a2a18), 0, 6, 0, body);            // belt
  const arms = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.set(s * 28, 42, 0); body.add(g);
    add(new THREE.CylinderGeometry(5, 6, 34, 8), skin, 0, -15, 0, g).rotation.z = s * 0.25;
    add(new THREE.SphereGeometry(7, 10, 8), skin, s * 4, -33, 0, g);   // big hands
    return g;
  });
  const headG = new THREE.Group(); headG.position.y = 64; body.add(headG);
  add(new THREE.SphereGeometry(15, 18, 14), skin, 0, 0, 0, headG).scale.set(1.1, 1, 1);
  for (const s of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(s * 15, 6, 0); ear.rotation.z = -s * 1.1; headG.add(ear);
    add(new THREE.CylinderGeometry(1.4, 1.8, 9, 8), skin, 0, 4, 0, ear);
    add(new THREE.CylinderGeometry(3.2, 1.4, 3, 10), skin, 0, 9.5, 0, ear);   // trumpet ear tips
    add(new THREE.SphereGeometry(3.2, 10, 8), white, s * 5.5, 4, 12.5, headG);  // eyes
    add(new THREE.SphereGeometry(1.6, 8, 6), dark, s * 5.5, 4, 15.3, headG);
    add(new THREE.BoxGeometry(7, 1.5, 2), dark, s * 5.5, 9, 13.5, headG).rotation.z = s * 0.35;   // eyebrows
  }
  add(new THREE.SphereGeometry(3.4, 10, 8), M(0x7aab33), 0, 0, 15.5, headG);          // nose
  const smile = add(new THREE.TorusGeometry(7, 1.2, 6, 16, Math.PI), dark, 0, -4, 13.6, headG);
  smile.rotation.z = Math.PI;
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(2, 2.4, 1), white, s * 2.4, -6.2, 14.6, headG);   // goofy teeth

  // ---------- state ----------
  let active = false, defeated = false, fallT = 0, ph = 0, lost = 0, talkT = 4, dmgMsgT = 0;
  const pos = new THREE.Vector3(), head = new THREE.Vector3(), side = new THREE.Vector3();
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const isOut = () => Math.hypot(plane.position.x - BOUNDS.x, plane.position.z - BOUNDS.z) > BOUNDS.r;
  function roar(text) { flashMsg(`OGRE: "${text}"`); beep(70 + Math.random() * 30, 0.5, 'sawtooth', 0.12); beep(55, 0.6, 'square', 0.08); }

  function spawn() {
    const p = plane.position, dx = p.x - BOUNDS.x, dz = p.z - BOUNDS.z, d = Math.hypot(dx, dz) || 1;
    pos.set(p.x + dx / d * 650, 0, p.z + dz / d * 650);      // he comes from further outside
    pos.y = terrainAt(pos.x, pos.z);
    active = true; ogre.visible = true;
    roar('WHO DARES LEAVE THE CITY?!');
  }

  // passive = game already over: only animate, no chasing damage or collisions
  function update(dt, t, passive) {
    if (!active) { if (!passive && isOut()) spawn(); return null; }
    if (defeated) {                                            // topple over backwards
      fallT = Math.min(1, fallT + dt * 0.7);
      ogre.rotation.x = -fallT * Math.PI / 2; ogre.position.y = pos.y - fallT * 10;
      return null;
    }
    const p = plane.position;
    const dx = p.x - pos.x, dz = p.z - pos.z, dist = Math.hypot(dx, dz);
    const speed = passive ? 0 : dist > 900 ? 75 : 44;
    if (dist > 15) { pos.x += dx / dist * speed * dt; pos.z += dz / dist * speed * dt; }
    pos.y = terrainAt(pos.x, pos.z);
    ph += dt * (speed > 0 ? speed / 9 : 0);
    const yaw = Math.atan2(dx, dz);
    ogre.position.copy(pos); ogre.rotation.set(0, yaw, 0);
    legs[0].rotation.x = Math.sin(ph) * 0.5; legs[1].rotation.x = -Math.sin(ph) * 0.5;
    arms[0].rotation.x = -Math.sin(ph) * 0.6; arms[1].rotation.x = Math.sin(ph) * 0.6;
    body.position.y = 42 + Math.abs(Math.sin(ph)) * 3;
    headG.rotation.z = Math.sin(t * 3) * 0.18;                 // goofy head wobble
    ogre.updateMatrixWorld(true);
    headG.getWorldPosition(head);
    if (passive) return null;

    if ((talkT -= dt) <= 0) { talkT = 7 + Math.random() * 5; roar(pick(LINES)); }

    // stomping the city
    if (city) {
      side.set(Math.cos(yaw), 0, -Math.sin(yaw));
      let nb = 0, np = 0;
      for (const s of [-1, 1]) { const r = city.stomp(pos.x + side.x * s * 10, pos.z + side.z * s * 10, 14); nb += r.nb; np += r.np; }
      const cost = nb * 5 + np * 2;
      if (cost) {
        lost += cost; addCoins(-cost); beep(60, 0.3, 'sawtooth', 0.1);
        if ((dmgMsgT -= 1) <= 0) { dmgMsgT = 3; flashMsg(`The ogre is smashing the city! ${nb ? nb + ' house' + (nb > 1 ? 's' : '') : ''}${nb && np ? ' and ' : ''}${np ? np + ' people' : ''} -${cost} coins`); }
      }
    }

    // collisions: head from above = win, body = crash
    if (p.distanceTo(head) < 18 && p.y > head.y - 6) {
      defeated = true; beep(200, 0.2, 'square', 0.1); beep(90, 0.9, 'sawtooth', 0.12);
      flashMsg('OGRE: "OWWWWW MY HEAD!"');
      return 'defeat';
    }
    const hx = p.x - pos.x, hz = p.z - pos.z;
    if (hx * hx + hz * hz < 26 * 26 && p.y < head.y - 6 && p.y > pos.y) return 'crash';
    return null;
  }

  function stop() { group.parent && group.parent.remove(group); }
  return { update, stop, isOut, head, pos,
    get active() { return active && !defeated; }, get lost() { return lost; } };
}
