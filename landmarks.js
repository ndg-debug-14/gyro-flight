// Monuments, cool sites and hidden secret stars for each world.
// Each site can be "discovered" by flying close; secret stars are hidden in tricky spots.
import * as THREE from 'three';

const M = c => new THREE.MeshLambertMaterial({ color: c });
const GLOW = (c, e = 0.6) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e });

function starGeo() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 2 : 5, a = i / 10 * Math.PI * 2 + Math.PI / 2;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false }).translate(0, 0, -0.6);
}
const STAR = starGeo(), STAR_MAT = GLOW(0xffd84a, 0.9);

export function buildLandmarks(worldId, heightAt, SEA) {
  const group = new THREE.Group();
  const sites = [], secrets = [], colliders = [], spinners = [];
  const H = (x, z) => Math.max(heightAt(x, z), SEA);
  const baseAt = (x, z, r) => Math.min(H(x, z), H(x + r, z), H(x - r, z), H(x, z + r), H(x, z - r)) - 1;
  // pick the best spot in a square area by a score function
  function find(cx, cz, rad, score) {
    let best = null, bs = -Infinity;
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
      const x = cx + i * rad / 6, z = cz + j * rad / 6, s = score(H(x, z), x, z);
      if (s > bs) { bs = s; best = { x, z }; }
    }
    return best;
  }
  const highest = (cx, cz, rad) => find(cx, cz, rad, h => h);
  const flattest = (cx, cz, rad, minH = 3) => find(cx, cz, rad, (h, x, z) => (h < minH ? -1e9 : -Math.abs(H(x + 20, z) - h) - Math.abs(H(x, z + 20) - h) - h * 0.02));

  function mesh(geo, mat, x, y, z, parent = group) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  function box(w, h, d, mat, x, y, z, solid = true, parent) {
    const m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, parent);
    if (solid) colliders.push({ t: 'box', minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y, maxY: y + h });
    return m;
  }
  function cyl(rt, rb, h, mat, x, y, z, solid = true, seg = 12) {
    const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y + h / 2, z);
    if (solid) colliders.push({ t: 'cone', x, z, y0: y, h, rb, rt });
    return m;
  }
  function beam(a, b, t, mat) {   // thin box between two points (decorative)
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const m = mesh(new THREE.BoxGeometry(t, len, t), mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return m;
  }
  const site = (name, x, y, z, r = 200) => sites.push({ name, x, y, z, r: r + 80 });
  const secret = (name, x, y, z) => {
    y = Math.max(y, H(x, z) + 6);                   // never inside the ground
    const m = mesh(STAR, STAR_MAT, x, y, z);
    secrets.push({ name, mesh: m, base: y });
  };

  // ---------- reusable monuments ----------
  function castle(x, z, mat, roofMat, name, scale = 1) {
    const b = baseAt(x, z, 50 * scale), s = scale, wl = 80 * s, wh = 18 * s, t = 5 * s;
    box(wl, wh, t, mat, x, b, z - wl / 2); box(wl, wh, t, mat, x, b, z + wl / 2);
    box(t, wh, wl, mat, x - wl / 2, b, z); box(t, wh, wl, mat, x + wl / 2, b, z);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      cyl(7 * s, 7 * s, 30 * s, mat, x + dx * wl / 2, b, z + dz * wl / 2);
      mesh(new THREE.ConeGeometry(9 * s, 14 * s, 12), roofMat, x + dx * wl / 2, b + 37 * s, z + dz * wl / 2);
    }
    box(26 * s, 44 * s, 26 * s, mat, x, b, z);
    mesh(new THREE.ConeGeometry(20 * s, 18 * s, 4).rotateY(Math.PI / 4), roofMat, x, b + 53 * s, z);
    site(name, x, b + 30, z);
    return b;
  }
  function arch(x, z, w, h, mat, alongX, name) {   // fly-through arch
    const b = baseAt(x, z, w), pw = 12, depth = 18;
    for (const sgn of [-1, 1]) {
      if (alongX) box(depth, h, pw, mat, x, b, z + sgn * (w / 2 + pw / 2));
      else box(pw, h, depth, mat, x + sgn * (w / 2 + pw / 2), b, z);
    }
    if (alongX) box(depth, 16, w + 2 * pw, mat, x, b + h, z); else box(w + 2 * pw, 16, depth, mat, x, b + h, z);
    if (name) site(name, x, b + h / 2, z);
    return b;
  }
  function windmill(x, z) {
    const b = baseAt(x, z, 6);
    cyl(3, 6, 26, M(0xf2efe6), x, b, z);
    box(6, 5, 8, M(0x7a4a2a), x, b + 25, z, false);
    const rotor = new THREE.Group(); rotor.position.set(x, b + 28, z + 4.5); group.add(rotor);
    for (let i = 0; i < 4; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 20, 0.4), M(0xdddddd)); bl.position.y = 10; const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; arm.add(bl); rotor.add(arm); }
    spinners.push({ obj: rotor, axis: 'z', speed: 1.2 });
  }
  function pyramid(x, z, r, h) {
    const b = baseAt(x, z, r * 0.7);
    mesh(new THREE.ConeGeometry(r, h, 4).rotateY(Math.PI / 4), M(0xd9b77a), x, b + h / 2, z);
    colliders.push({ t: 'cone', x, z, y0: b, h, rb: r * 0.75, rt: 0 });
    return b + h;
  }
  function stoneCircle(x, z) {
    const b = baseAt(x, z, 30), stone = M(0x8d8a84);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, sx = x + Math.cos(a) * 30, sz = z + Math.sin(a) * 30;
      const st = mesh(new THREE.BoxGeometry(5, 14, 3), stone, sx, b + 7, sz); st.rotation.y = -a;
      if (i % 2 === 0) { const l = mesh(new THREE.BoxGeometry(17, 3, 3), stone, x + Math.cos(a + 0.26) * 30, b + 15.5, z + Math.sin(a + 0.26) * 30); l.rotation.y = -a - Math.PI / 2; }
    }
    site('Stone Circle', x, b + 10, z, 150);
    return b;
  }
  function latticeTower(x, z, name) {   // Eiffel-style iron tower
    const b = baseAt(x, z, 35), iron = M(0x6b5a45);
    const P = (px, py, pz) => new THREE.Vector3(x + px, b + py, z + pz);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      beam(P(dx * 34, 0, dz * 34), P(dx * 12, 70, dz * 12), 4, iron);
      beam(P(dx * 12, 70, dz * 12), P(dx * 4, 150, dz * 4), 3, iron);
      beam(P(dx * 4, 150, dz * 4), P(0, 215, 0), 2, iron);
      colliders.push({ t: 'cone', x: x + dx * 23, z: z + dz * 23, y0: b, h: 70, rb: 4, rt: 4 });
    }
    box(40, 3, 40, iron, x, b + 30, z, false); box(26, 3, 26, iron, x, b + 70, z, false); box(12, 3, 12, iron, x, b + 150, z, false);
    colliders.push({ t: 'cone', x, z, y0: b + 70, h: 150, rb: 13, rt: 2 });
    cyl(0.6, 1.2, 25, iron, x, b + 215, z, false);
    site(name, x, b + 100, z, 250);
    return b;
  }
  function ferrisWheel(x, z) {
    const b = baseAt(x, z, 30), steel = M(0xe8e8e8);
    beam(new THREE.Vector3(x - 22, b, z - 6), new THREE.Vector3(x, b + 46, z - 6), 2, steel);
    beam(new THREE.Vector3(x + 22, b, z - 6), new THREE.Vector3(x, b + 46, z - 6), 2, steel);
    const wheel = new THREE.Group(); wheel.position.set(x, b + 46, z); group.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(40, 1, 6, 40), steel));
    const cols = [0xe74c3c, 0x3498db, 0xf1c40f, 0x2ecc71];
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 40, 0.6), steel);
      sp.position.set(Math.cos(a) * 20, Math.sin(a) * 20, 0); sp.rotation.z = a - Math.PI / 2; wheel.add(sp);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), M(cols[i % 4])); cab.position.set(Math.cos(a) * 40, Math.sin(a) * 40 - 2, 0); wheel.add(cab);
    }
    spinners.push({ obj: wheel, axis: 'z', speed: 0.15 });
    colliders.push({ t: 'cone', x, z, y0: b, h: 90, rb: 6, rt: 6 });
    site('Fun Fair Ferris Wheel', x, b + 46, z, 180);
  }
  function stadium(x, z) {
    const b = baseAt(x, z, 70);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(78, 66, 24, 40, 1, true), new THREE.MeshLambertMaterial({ color: 0xd0d4da, side: THREE.DoubleSide }));
    wall.position.set(x, b + 12, z); group.add(wall);
    mesh(new THREE.CircleGeometry(66, 40).rotateX(-Math.PI / 2), M(0x3f9a3a), x, b + 1.2, z);
    box(50, 0.3, 2, M(0xffffff), x, b + 1.3, z, false);
    colliders.push({ t: 'ring', x, z, r0: 64, r1: 80, y0: b, h: 24 });
    site('Metro Stadium', x, b + 12, z, 200);
    return b;
  }
  function lighthouse(x, z) {
    const b = baseAt(x, z, 8);
    for (let i = 0; i < 5; i++) cyl(6 - i * 0.5, 6.5 - i * 0.5, 10, M(i % 2 ? 0xffffff : 0xd03030), x, b + i * 10, z, i === 0);
    colliders.push({ t: 'cone', x, z, y0: b, h: 58, rb: 7, rt: 5 });
    cyl(4, 4, 6, GLOW(0xfff2a0, 0.8), x, b + 50, z, false);
    mesh(new THREE.ConeGeometry(5, 4, 12), M(0x333333), x, b + 58, z);
    const beamG = new THREE.Group(); beamG.position.set(x, b + 53, z); group.add(beamG);
    const lb = new THREE.Mesh(new THREE.ConeGeometry(10, 120, 16, 1, true).rotateZ(Math.PI / 2).translate(60, 0, 0),
      new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    beamG.add(lb); spinners.push({ obj: beamG, axis: 'y', speed: 0.8 });
    site('Old Lighthouse', x, b + 30, z, 180);
    return b + 60;
  }
  function moaiRow(x, z) {
    const b = baseAt(x, z, 40), rock = M(0x6f6a62);
    for (let i = -2; i <= 2; i++) {
      box(8, 20, 7, rock, x + i * 16, b, z);
      box(9, 4, 8, rock, x + i * 16, b + 20, z, false);
      box(2, 6, 3, rock, x + i * 16, b + 10, z + 4.5, false);
    }
    site('Stone Heads', x, b + 12, z, 160);
    return b;
  }
  function shipwreck(x, z) {
    const b = H(x, z) - 1, wood = M(0x6b4a2b);
    const hull = box(14, 8, 46, wood, x, b, z, false); hull.rotation.z = 0.35;
    cyl(0.8, 1, 30, wood, x - 2, b + 4, z - 4, false).rotation.z = 0.5;
    site('Shipwreck', x, b + 8, z, 140);
    return b;
  }
  function volcano(x, z) {
    const b = baseAt(x, z, 250);
    mesh(new THREE.CylinderGeometry(70, 340, 360, 28, 1), M(0x2c2426), x, b + 180, z);
    mesh(new THREE.CircleGeometry(62, 24).rotateX(-Math.PI / 2), GLOW(0xff5a10, 1), x, b + 360.5, z);
    colliders.push({ t: 'cone', x, z, y0: b, h: 360, rb: 330, rt: 66 });
    const smoke = new THREE.Group(); smoke.position.set(x, b + 380, z); group.add(smoke);
    for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(18 + i * 6, 0), new THREE.MeshLambertMaterial({ color: 0x555055, transparent: true, opacity: 0.5 })); p.position.set(Math.sin(i) * 10, i * 22, Math.cos(i) * 10); smoke.add(p); }
    spinners.push({ obj: smoke, axis: 'y', speed: 0.2 });
    site('Fire Mountain', x, b + 300, z, 450);
    return b + 360;
  }
  function observatory(x, z) {
    const b = baseAt(x, z, 20);
    cyl(18, 18, 14, M(0xe8e8e8), x, b, z);
    const dome = mesh(new THREE.SphereGeometry(18, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0xf8f8f8), x, b + 14, z);
    colliders.push({ t: 'cone', x, z, y0: b + 14, h: 18, rb: 18, rt: 2 });
    box(4, 18, 1, M(0x333333), x, b + 16, z + 17.5, false).rotation.x = -0.6;
    site('Mountain Observatory', x, b + 20, z, 160);
    return dome;
  }
  function oasis(x, z) {
    const b = H(x, z);
    mesh(new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2), M(0x2a9fc0), x, b + 0.6, z);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2, px = x + Math.cos(a) * 50, pz = z + Math.sin(a) * 50, pb = H(px, pz);
      const tr = cyl(0.8, 1.2, 18, M(0x8a6a3a), px, pb, pz, false); tr.rotation.z = 0.15;
      for (let k = 0; k < 5; k++) { const f = mesh(new THREE.BoxGeometry(12, 0.4, 2.5), M(0x3f8f3a), px, pb + 18, pz); f.rotation.y = k * 1.25; f.rotation.z = -0.3; }
    }
    site('Desert Oasis', x, b + 10, z, 160);
    return b;
  }

  // ---------- per-world layout ----------
  if (worldId === 'valley') {
    const c = highest(900, -900, 350); const cb = castle(c.x, c.z, M(0xb8ad98), M(0x9c3a2a), 'Hilltop Castle');
    secret('Castle courtyard', c.x + 22, cb + 6, c.z + 22);
    const w = flattest(-700, 500, 300); for (let i = 0; i < 4; i++) windmill(w.x + i * 45, w.z + (i % 2) * 30);
    site('Windmill Farm', w.x + 60, H(w.x, w.z) + 20, w.z, 200);
    const s = flattest(-1200, -600, 300); const sb = stoneCircle(s.x, s.z);
    secret('Inside the stone circle', s.x, sb + 7, s.z);
    const a = flattest(400, 1100, 300); const ab = arch(a.x, a.z, 26, 46, M(0xd8d0c0), false, 'Victory Arch');
    secret('Under the arch', a.x, ab + 20, a.z);
    const peak = highest(-200, -1500, 700); secret('Top of the mountain', peak.x, H(peak.x, peak.z) + 8, peak.z);
  } else if (worldId === 'city') {
    const tb = latticeTower(0, 1450, 'Metro Iron Tower');
    secret('Between the tower legs', 0, tb + 18, 1450);
    const ab = arch(1170, -300, 26, 44, M(0xe0d8c8), true, 'Grand Arch');
    secret('Under the Grand Arch', 1170, ab + 16, -300);
    ferrisWheel(1190, -470);
    const sb = stadium(0, -1300);
    secret('Inside the stadium', 0, sb + 10, -1300);
  } else if (worldId === 'desert') {
    const p = flattest(900, 900, 300, 2);
    const top = pyramid(p.x, p.z, 110, 120); pyramid(p.x + 170, p.z + 60, 70, 80); pyramid(p.x - 120, p.z + 150, 55, 62);
    site('Great Pyramids', p.x, top - 50, p.z, 300);
    secret('Tip of the Great Pyramid', p.x, top + 6, p.z);
    const a = flattest(-800, -700, 300, 2); const ab = arch(a.x, a.z, 30, 55, M(0xb5653a), false, 'Rock Arch');
    secret('Inside the Rock Arch', a.x, ab + 22, a.z);
    const o = find(-300, 1200, 350, (h, x, z) => (h < 3 ? -1e9 : -h)); const ob = oasis(o.x, o.z);
    secret('Over the oasis water', o.x, ob + 5, o.z);
  } else if (worldId === 'snow') {
    const c = highest(-900, 800, 400); const cb = castle(c.x, c.z, new THREE.MeshLambertMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.85 }), M(0x8fd0ff), 'Ice Castle', 1.2);
    secret('Ice Castle courtyard', c.x + 26, cb + 7, c.z + 26);
    const o = highest(900, -700, 400); observatory(o.x, o.z);
    const peak = highest(0, -1600, 800); secret('Highest peak', peak.x, H(peak.x, peak.z) + 8, peak.z);
    site('Summit', peak.x, H(peak.x, peak.z), peak.z, 200);
  } else if (worldId === 'islands') {
    const l = find(700, 500, 500, (h, x, z) => (h > 4 && h < 40 ? -Math.hypot(x - 700, z - 500) * 0.1 - h : -1e9));
    const lt = lighthouse(l.x, l.z);
    secret('Top of the lighthouse', l.x, lt + 8, l.z);
    const b = find(-600, -500, 500, (h, x, z) => (h > 0.5 && h < 4 ? 0 : -1e9)); shipwreck(b.x, b.z);
    secret('Next to the shipwreck', b.x + 18, H(b.x, b.z) + 5, b.z);
    const m = find(-800, 900, 500, (h) => (h > 10 && h < 60 ? 0 : -1e9)); const mb = moaiRow(m.x, m.z);
    secret('Between the stone heads', m.x + 8, mb + 6, m.z + 12);
  } else if (worldId === 'lava') {
    const v = { x: 0, z: -1700 }; const top = volcano(v.x, v.z);
    secret('Above the crater', v.x, top + 14, v.z);
    const c = highest(1100, 600, 400); const cb = castle(c.x, c.z, M(0x2a2228), GLOW(0xaa2010, 0.5), 'Dark Fortress', 1.1);
    secret('Fortress courtyard', c.x + 24, cb + 7, c.z + 24);
  }

  const tmp = new THREE.Vector3();
  function hit(p) {
    for (const c of colliders) {
      if (c.t === 'box') { if (p.x > c.minX - 2 && p.x < c.maxX + 2 && p.z > c.minZ - 2 && p.z < c.maxZ + 2 && p.y > c.minY && p.y < c.maxY + 1) return true; }
      else {
        const t = (p.y - c.y0) / c.h; if (t < 0 || t > 1) continue;
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (c.t === 'cone') { if (d < c.rb + (c.rt - c.rb) * t + 2) return true; }
        else if (d > c.r0 - 2 && d < c.r1 + 2) return true;      // ring wall
      }
    }
    return false;
  }
  function update(dt, t) {
    for (const s of spinners) s.obj.rotation[s.axis] += s.speed * dt;
    for (const s of secrets) if (s.mesh.visible) { s.mesh.rotation.y += dt * 2; s.mesh.position.y = s.base + Math.sin(t * 2) * 0.8; }
  }
  return { group, sites, secrets, hit, update, tmp };
}
