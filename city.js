// Metro City: downtown skyscrapers, offices, suburbs, parks, people, cars, airport and heliports.
import * as THREE from 'three';

export const B = 120, ROAD = 26, N = 9, EXT = N * B, GROUND = 1;
export const AIRPORT = { x0: 1250, x1: 2550, z0: -340, z1: 340, rwX0: 1350, rwX1: 2450, rwW: 46 };

function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 1 inside the flat city / airport area, fading to 0 in the hills around it
export function cityFlat(x, z) {
  const dCity = Math.max(Math.abs(x) - EXT - 80, Math.abs(z) - EXT - 80, 0);
  const dAir = Math.max(AIRPORT.x0 - 80 - x, x - AIRPORT.x1 - 80, Math.abs(z) - AIRPORT.z1 - 80, 0);
  return 1 - smooth(0, 500, Math.min(dCity, dAir));
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function windowTex(cols, rows, bg, win, lit) {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const cw = w / cols, rh = h / rows, R = rng(cols * 31 + rows);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      g.fillStyle = R() < 0.18 ? lit : win;
      g.fillRect(i * cw + cw * 0.18, j * rh + rh * 0.2, cw * 0.64, rh * 0.6);
    }
  });
}

export function createCity(scene) {
  const R = rng(20240);
  const group = new THREE.Group();
  scene.add(group);
  const buildings = [], grid = new Map(), pads = [];
  const towers = [], offices = [], houses = [], trees = [], slabs = [], walkers = [], ponds = [];

  function addBuilding(list, x, z, w, d, h, color, extra) {
    const b = { x, z, w, d, h, color, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: GROUND + h, ...extra };
    list.push(b); buildings.push(b);
    const key = Math.floor(x / B) + ',' + Math.floor(z / B);
    (grid.get(key) || grid.set(key, []).get(key)).push(b);
    return b;
  }
  const pick = arr => arr[Math.floor(R() * arr.length)];
  const GLASS = [0x7d9bbd, 0x9fb6cc, 0x5a7896, 0xb7c3cf, 0x6f8c8a, 0xc9c2b0];
  const OFFICE = [0xd6c7a8, 0xb9ada0, 0xe2dccd, 0xa98f7a, 0xc4b59a, 0x9fa6ad];
  const WALL = [0xf2e8d5, 0xe8d3b3, 0xd5dde0, 0xf7f3ea, 0xe6c9a8, 0xcfd9c2];
  const ROOF = [0x8b3a2b, 0x5a4a42, 0x9c5b3b, 0x4a5560];
  const SHIRT = [0xd94040, 0x3070d0, 0x30a050, 0xe0c030, 0x9040c0, 0xf08030, 0xffffff, 0x303030];
  let parkCount = 0;

  // ---------- blocks ----------
  const inner = B - ROAD;
  // blocks at the edge of downtown that get a heliport tower (lower buildings around them)
  const HELI = [[3, 0], [-4, 1], [0, 3], [1, -4], [-3, -4]];
  for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
    const cx = (i + 0.5) * B, cz = (j + 0.5) * B, r = Math.max(Math.abs(cx), Math.abs(cz));
    const heli = HELI.some(([a, b]) => a === i && b === j);
    const park = !heli && ((r > 200 && R() < 0.1) || (i === 2 && j === -1));
    if (park) {
      parkCount++;
      slabs.push({ x: cx, z: cz, w: inner, d: inner, color: 0x4f9a3f });
      for (let k = 0; k < 20; k++) trees.push({ x: cx + (R() - 0.5) * inner * 0.9, z: cz + (R() - 0.5) * inner * 0.9, s: 0.8 + R() * 0.6 });
      for (let k = 0; k < 12; k++) {
        const a = R() * Math.PI * 2;
        walkers.push({ x: cx + (R() - 0.5) * inner * 0.6, z: cz + (R() - 0.5) * inner * 0.6, dx: Math.cos(a), dz: Math.sin(a), len: 8 + R() * 18, spd: 0.3 + R() * 0.4, ph: R() * 6, c: pick(SHIRT) });
      }
      if (R() < 0.5) ponds.push({ x: cx + (R() - 0.5) * 30, z: cz + (R() - 0.5) * 30, r: 10 + R() * 8 });
      if (parkCount === 1) pads.push({ type: 'pad', x: cx, z: cz, y: GROUND + 0.8, r: 22, name: 'Park Heliport' });
      continue;
    }
    if (HELI.some(([a, b]) => a === i && b === j)) {  // wide heliport tower with a big rooftop pad
      slabs.push({ x: cx, z: cz, w: inner, d: inner, color: 0x9d9d98 });
      const t = addBuilding(towers, cx, cz, 74, 74, 95 + R() * 50, pick(GLASS));
      t.pad = true;
      pads.push({ type: 'pad', x: cx, z: cz, y: t.top + 0.4, r: 26, name: `Tower ${pads.filter(p => p.roof).length + 1} Roof`, roof: t });
      continue;
    }
    if (r < 430) {                                   // downtown towers
      slabs.push({ x: cx, z: cz, w: inner, d: inner, color: 0x9d9d98 });
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        if (R() < 0.12) continue;
        const lx = cx + (a - 0.5) * inner / 2, lz = cz + (b - 0.5) * inner / 2;
        const w = 26 + R() * 14, d = 26 + R() * 14;
        const h = 45 + (60 + R() * 230) * (1 - r / 650);
        addBuilding(towers, lx, lz, w, d, h, pick(GLASS));
      }
    } else if (r < 740) {                            // offices and apartments
      slabs.push({ x: cx, z: cz, w: inner, d: inner, color: 0xa7a59d });
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const lx = cx + (a - 0.5) * inner / 2, lz = cz + (b - 0.5) * inner / 2;
        addBuilding(offices, lx, lz, 26 + R() * 14, 26 + R() * 14, 18 + R() * 55, pick(OFFICE));
      }
    } else {                                         // suburbs: houses with roofs and gardens
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
        const lx = cx + (a - 1) * inner / 3, lz = cz + (b - 1) * inner / 3;
        if (R() < 0.8) {
          const w = 12 + R() * 7, d = 11 + R() * 6, h = 6 + R() * 4;
          addBuilding(houses, lx, lz, w, d, h, pick(WALL), { roof: pick(ROOF), rot: R() < 0.5 });
          if (R() < 0.5) trees.push({ x: lx + 10, z: lz + 10, s: 0.6 + R() * 0.4 });
        } else trees.push({ x: lx, z: lz, s: 0.8 + R() * 0.5 });
      }
      if (R() < 0.5) walkers.push({ x: cx + inner / 2 + 4, z: cz, dx: 0, dz: 1, len: 40, spd: 0.15 + R() * 0.2, ph: R() * 6, c: pick(SHIRT) });
    }
  }
  // sidewalk walkers downtown
  for (let k = 0; k < 90; k++) {
    const i = Math.floor(R() * 2 * N) - N, j = Math.floor(R() * 2 * N) - N;
    const alongX = R() < 0.5, off = (ROAD / 2 - 2) * (R() < 0.5 ? -1 : 1);
    const x = alongX ? (i + 0.5) * B : i * B + off, z = alongX ? j * B + off : (j + 0.5) * B;
    if (Math.max(Math.abs(x), Math.abs(z)) > 760) continue;
    walkers.push({ x, z, dx: alongX ? 1 : 0, dz: alongX ? 0 : 1, len: 35, spd: 0.12 + R() * 0.15, ph: R() * 6, c: pick(SHIRT) });
  }

  pads.push({ type: 'pad', x: 2235, z: -200, y: GROUND + 0.8, r: 20, name: 'Airport Heliport' });
  const runway = { type: 'runway', x0: AIRPORT.rwX0, x1: AIRPORT.rwX1, z0: -AIRPORT.rwW / 2, z1: AIRPORT.rwW / 2, y: GROUND + 0.6, name: 'Airport Runway', x: (AIRPORT.rwX0 + AIRPORT.rwX1) / 2, z: 0 };
  pads.push(runway);

  // airport buildings
  addBuilding(offices, 1900, -250, 320, 46, 22, 0xc8d4dc);                 // terminal
  addBuilding(offices, 1640, -215, 10, 10, 48, 0xdddddd, { tower: true }); // control tower
  addBuilding(offices, 2350, -250, 90, 60, 26, 0xa0a8b0);                  // hangar
  addBuilding(offices, 2450, -250, 70, 60, 26, 0x98a0a8);

  // ---------- meshes ----------
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  function instanced(geo, mat, list, place) {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    m.count = list.length;
    list.forEach((it, i) => { place(it, dummy); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, col.set(it.color ?? it.c ?? 0xffffff)); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    group.add(m); return m;
  }
  const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const plainMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const glassWall = new THREE.MeshLambertMaterial({ map: windowTex(6, 28, '#d8dde2', '#3c4c5c', '#fff2c0') });
  const officeWall = new THREE.MeshLambertMaterial({ map: windowTex(5, 12, '#e8e4dc', '#4a5058', '#ffe9a8') });
  const houseWall = new THREE.MeshLambertMaterial({ map: windowTex(3, 2, '#ffffff', '#6d8aa0', '#6d8aa0') });
  const roofTop = new THREE.MeshLambertMaterial({ color: 0x8a8a8a });
  const place = (b, o) => { o.position.set(b.x, GROUND, b.z); o.scale.set(b.w, b.h, b.d); o.rotation.set(0, 0, 0); };
  const tM = instanced(boxGeo, [glassWall, glassWall, roofTop, roofTop, glassWall, glassWall], towers, place);
  const oM = instanced(boxGeo, [officeWall, officeWall, roofTop, roofTop, officeWall, officeWall], offices, place);
  const hM = instanced(boxGeo, [houseWall, houseWall, plainMat, plainMat, houseWall, houseWall], houses, place);
  const roofGeo = new THREE.ConeGeometry(0.75, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0);
  const rM = instanced(roofGeo, plainMat, houses.map(h => ({ ...h, color: h.roof })), (b, o) => { o.position.set(b.x, GROUND + b.h, b.z); o.scale.set(b.w * 1.05, 5, b.d * 1.05); o.rotation.set(0, b.rot ? Math.PI / 2 : 0, 0); });
  // remember each building's instance so the ogre can flatten it and we can rebuild it
  const link = (list, mesh) => list.forEach((b, i) => { b.mesh = mesh; b.idx = i; b.orig = new THREE.Matrix4(); mesh.getMatrixAt(i, b.orig); b.top0 = b.top; });
  link(towers, tM); link(offices, oM); link(houses, hM);
  houses.forEach((b, i) => { b.roofMesh = rM; b.roofOrig = new THREE.Matrix4(); rM.getMatrixAt(i, b.roofOrig); });
  instanced(boxGeo, plainMat, slabs, (s, o) => { o.position.set(s.x, GROUND - 0.2, s.z); o.scale.set(s.w, 0.6, s.d); o.rotation.set(0, 0, 0); });
  // trees: trunk + crown
  instanced(new THREE.CylinderGeometry(0.4, 0.5, 1, 6).translate(0, 0.5, 0), plainMat, trees.map(t => ({ ...t, color: 0x6b4a2b })), (t, o) => { o.position.set(t.x, GROUND, t.z); o.scale.set(t.s, 4 * t.s, t.s); });
  instanced(new THREE.IcosahedronGeometry(1, 0), plainMat, trees.map(t => ({ ...t, color: 0x3f7f35 })), (t, o) => { o.position.set(t.x, GROUND + 6 * t.s, t.z); o.scale.set(3.6 * t.s, 4.2 * t.s, 3.6 * t.s); });
  // ponds
  const pondMat = new THREE.MeshLambertMaterial({ color: 0x3a7fc0 });
  ponds.forEach(p => { const m = new THREE.Mesh(new THREE.CircleGeometry(p.r, 20).rotateX(-Math.PI / 2), pondMat); m.position.set(p.x, GROUND + 0.6, p.z); group.add(m); });

  // roads with dashed centre lines
  const roadTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#3b3b3e'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e8e0'; g.fillRect(0, h / 2 - 2, w / 2, 4); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3); });
  roadTex.wrapS = THREE.RepeatWrapping; roadTex.repeat.set((2 * EXT + ROAD) / 24, 1);
  const roadMat = new THREE.MeshLambertMaterial({ map: roadTex });
  const roadGeo = new THREE.PlaneGeometry(2 * EXT + ROAD, ROAD).rotateX(-Math.PI / 2);
  for (let k = -N; k <= N; k++) {
    const a = new THREE.Mesh(roadGeo, roadMat); a.position.set(0, GROUND + 0.5, k * B); group.add(a);
    const b = new THREE.Mesh(roadGeo, roadMat); b.rotation.y = Math.PI / 2; b.position.set(k * B, GROUND + 0.53, 0); group.add(b);
  }
  // highway to the airport
  const hw = new THREE.Mesh(new THREE.PlaneGeometry(AIRPORT.x0 - EXT + 100, ROAD).rotateX(-Math.PI / 2), roadMat);
  hw.position.set((EXT + AIRPORT.x0) / 2, GROUND + 0.5, -300); group.add(hw);

  // airport: apron, runway with markings, taxiway, parked planes
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(AIRPORT.x1 - AIRPORT.x0, 220).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8c8c88 }));
  apron.position.set((AIRPORT.x0 + AIRPORT.x1) / 2, GROUND + 0.45, -170); group.add(apron);
  const rwTex = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#2f2f33'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(0, 3, w, 3); g.fillRect(0, h - 6, w, 3);
    for (let x = 0; x < w; x += 64) g.fillRect(x, h / 2 - 2, 36, 4);
  });
  rwTex.wrapS = THREE.RepeatWrapping; rwTex.repeat.set((AIRPORT.rwX1 - AIRPORT.rwX0) / 120, 1);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(AIRPORT.rwX1 - AIRPORT.rwX0, AIRPORT.rwW).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: rwTex }));
  rw.position.set(runway.x, GROUND + 0.6, 0); group.add(rw);
  const white = new THREE.MeshLambertMaterial({ color: 0xffffff });
  for (const end of [AIRPORT.rwX0 + 12, AIRPORT.rwX1 - 12]) for (let s = -4; s <= 4; s++) {
    if (s === 0) continue;
    const st = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.4).rotateX(-Math.PI / 2), white);
    st.position.set(end, GROUND + 0.66, s * 4.6); group.add(st);
  }
  const taxi = new THREE.Mesh(new THREE.PlaneGeometry(AIRPORT.rwX1 - AIRPORT.rwX0, 18).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4a4a4e }));
  taxi.position.set(runway.x, GROUND + 0.55, -70); group.add(taxi);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(9, 7, 8, 8), new THREE.MeshLambertMaterial({ color: 0x335566 }));
  cab.position.set(1640, GROUND + 52, -215); group.add(cab);
  const jetMat = new THREE.MeshLambertMaterial({ color: 0xf4f4f4 }), tailMat = new THREE.MeshLambertMaterial({ color: 0x2255aa });
  [1760, 1880, 2000, 2120].forEach(x => {
    const g = new THREE.Group();
    const f = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.2, 34, 12), jetMat); f.rotation.z = Math.PI / 2; g.add(f);
    const wg = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 34), jetMat); g.add(wg);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(5, 8, 0.5), tailMat); tl.position.set(15, 4.5, 0); g.add(tl);
    g.rotation.y = Math.PI / 2; g.position.set(x, GROUND + 3.2, -200); group.add(g);
  });

  // helipads with an H, and a light beam for mission targets
  const hTex = canvasTex(128, 128, (g, w) => {
    g.fillStyle = '#33363a'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#ffd030'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 8, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffffff'; g.font = 'bold 80px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', w / 2, w / 2 + 4);
  });
  const padTop = new THREE.MeshLambertMaterial({ map: hTex }), padSide = new THREE.MeshLambertMaterial({ color: 0x555555 });
  pads.filter(p => p.type === 'pad').forEach(p => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 0.5, 28), [padSide, padTop, padSide]);
    m.position.set(p.x, p.y - 0.2, p.z); group.add(m);
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 400, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x33ff66, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  beam.visible = false; group.add(beam);

  // people (animated)
  const personGeo = new THREE.CapsuleGeometry(0.5, 1.3, 2, 6).translate(0, 1.15, 0);
  const people = instanced(personGeo, plainMat, walkers, (w, o) => { o.position.set(w.x, GROUND, w.z); o.scale.set(1.2, 1.2, 1.2); });
  // cars (animated)
  const CARC = [0xc0392b, 0x2e86c1, 0xf1c40f, 0xecf0f1, 0x27ae60, 0x34495e, 0xe67e22, 0x111111];
  const cars = [];
  for (let k = 0; k < 170; k++) {
    const line = (Math.floor(R() * (2 * N - 1)) - N + 1) * B, dir = R() < 0.5 ? 1 : -1;
    cars.push({ axis: R() < 0.5 ? 'x' : 'z', line: line + dir * 5, dir, pos: (R() * 2 - 1) * EXT, spd: 9 + R() * 9, color: pick(CARC) });
  }
  const carGeo = new THREE.BoxGeometry(4.6, 1.6, 2.2).translate(0, 0.8, 0);
  const carMesh = instanced(carGeo, plainMat, cars, () => {});

  function update(dt, t) {
    if (!group.visible) return;
    walkers.forEach((w, i) => {
      const s = Math.sin(t * w.spd + w.ph) * w.len;
      dummy.position.set(w.x + w.dx * s, GROUND, w.z + w.dz * s);
      dummy.rotation.set(0, Math.atan2(w.dx, w.dz) + (Math.cos(t * w.spd + w.ph) < 0 ? Math.PI : 0), 0);
      dummy.scale.set(1.2, 1.2 + Math.abs(Math.sin(t * 6 + i)) * 0.05, 1.2);
      if (w.dead) dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix(); people.setMatrixAt(i, dummy.matrix);
    });
    people.instanceMatrix.needsUpdate = true;
    cars.forEach((c, i) => {
      c.pos += c.dir * c.spd * dt;
      if (c.pos > EXT) c.pos = -EXT; else if (c.pos < -EXT) c.pos = EXT;
      if (c.axis === 'x') { dummy.position.set(c.pos, GROUND, c.line); dummy.rotation.set(0, c.dir > 0 ? 0 : Math.PI, 0); }
      else { dummy.position.set(c.line, GROUND, c.pos); dummy.rotation.set(0, c.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0); }
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); carMesh.setMatrixAt(i, dummy.matrix);
    });
    carMesh.instanceMatrix.needsUpdate = true;
    if (beam.visible) beam.material.opacity = 0.2 + Math.sin(t * 4) * 0.08;
  }

  function nearby(x, z, fn) {
    const bi = Math.floor(x / B), bj = Math.floor(z / B);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = grid.get((bi + a) + ',' + (bj + b)); if (l) for (const bd of l) fn(bd);
    }
  }
  // returns the building the point is inside (with a small margin), or null
  function hitBuilding(p, rad) {
    let hit = null;
    nearby(p.x, p.z, b => {
      if (!hit && p.y < b.top && p.x > b.minX - rad && p.x < b.maxX + rad && p.z > b.minZ - rad && p.z < b.maxZ + rad) hit = b;
    });
    return hit;
  }
  // highest roof within `rad` of (x, z), used to keep rings and coins out of buildings
  function topAt(x, z, rad) {
    let top = 0;
    nearby(x, z, b => { if (x > b.minX - rad && x < b.maxX + rad && z > b.minZ - rad && z < b.maxZ + rad) top = Math.max(top, b.top); });
    return top;
  }
  // landing surface under the plane (within a few metres above it)
  function padUnder(p) {
    for (const pad of pads) {
      if (p.y < pad.y - 8 || p.y > pad.y + 3) continue;   // generous: fast descents still count
      if (pad.type === 'runway') { if (p.x > pad.x0 && p.x < pad.x1 && p.z > pad.z0 - 4 && p.z < pad.z1 + 4) return pad; }
      else if ((p.x - pad.x) ** 2 + (p.z - pad.z) ** 2 < (pad.r + 1) ** 2) return pad;
    }
    return null;
  }
  function onPad(pad, p) {
    if (pad.type === 'runway') return p.x > pad.x0 - 30 && p.x < pad.x1 + 30 && p.z > pad.z0 - 6 && p.z < pad.z1 + 6;
    return (p.x - pad.x) ** 2 + (p.z - pad.z) ** 2 < (pad.r + 1.5) ** 2;
  }
  function highlight(pad) {
    if (!pad) { beam.visible = false; return; }
    beam.visible = true; beam.position.set(pad.x, pad.y + 200, pad.z);
  }

  // ---- ogre damage ----
  const flat = [];
  function stomp(x, z, r) {
    let nb = 0, np = 0;
    nearby(x, z, b => {
      if (b.flat || b.pad || !b.mesh) return;
      if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) {
        b.flat = true; flat.push(b); b.top = GROUND + 1.5; nb++;
        dummy.position.set(b.x, GROUND, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(b.w * 1.1, 1.5, b.d * 1.1); dummy.updateMatrix();
        b.mesh.setMatrixAt(b.idx, dummy.matrix); b.mesh.instanceMatrix.needsUpdate = true;
        if (b.roofMesh) { dummy.scale.set(0.001, 0.001, 0.001); dummy.updateMatrix(); b.roofMesh.setMatrixAt(b.idx, dummy.matrix); b.roofMesh.instanceMatrix.needsUpdate = true; }
      }
    });
    for (const w of walkers) if (!w.dead && Math.abs(w.x - x) < r + w.len && Math.abs(w.z - z) < r + w.len) { w.dead = true; np++; }
    return { nb, np };
  }
  function restore() {
    for (const b of flat) {
      b.flat = false; b.top = b.top0; b.mesh.setMatrixAt(b.idx, b.orig); b.mesh.instanceMatrix.needsUpdate = true;
      if (b.roofMesh) { b.roofMesh.setMatrixAt(b.idx, b.roofOrig); b.roofMesh.instanceMatrix.needsUpdate = true; }
    }
    flat.length = 0; walkers.forEach(w => (w.dead = false));
  }

  return { group, pads, runway, buildings, update, stomp, restore, hitBuilding, topAt, padUnder, onPad, highlight,
    set visible(v) { group.visible = v; if (!v) beam.visible = false; } };
}
