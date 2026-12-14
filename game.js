import * as THREE from 'three';
import { connectBoard, autoConnect, isConnected, reopen, sendToBoard, hasSerial } from './serial.js';
import { createModes, MODES, MISSIONS } from './modes.js';
import { createCity, cityFlat } from './city.js';
import { buildLandmarks } from './landmarks.js';
import { createEngine, createRadar, createQuality } from './extras.js';
import { WORLDS } from './worlds.js';
import { track } from './shop.js';
import { save, addCoins, addXP, playerLevel, xpInfo, missionDone, markFound, isFound, setLevelUpHandler, startDay, dailyTasks, setDailyHandler, level, onWallet, renderShop, SKINS, TRAILS } from './shop.js';

// ---------- tuning ----------
const DEADZONE = 4;         // deg
const MIN_SPEED = 25, MAX_SPEED = 120;

// ---------- renderer / scene ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0xffffff, 400, 2200);
const camera = new THREE.PerspectiveCamera(70, 1, 0.5, 4000);
const hemi = new THREE.HemisphereLight(0xffffff, 0x556644, 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(300, 600, 200);
scene.add(sun);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- terrain (infinite, re-centred under the plane; shape depends on the world) ----------
let W = WORLDS.valley;
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) +
         (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
}
function heightAt(x, z) {
  let h = 0, a = 1, f = W.freq;
  for (let i = 0; i < 5; i++) { h += vnoise(x * f, z * f) * a; a *= 0.5; f *= 2; }
  h = Math.pow(h / 1.94, W.power);
  if (W.terrace) {                       // flat-topped mesas with steep cliffs
    const t = h * W.terrace, k = Math.floor(t), r = t - k;
    h = (k + Math.pow(Math.min(1, r * 1.6), 4)) / W.terrace;
  }
  h = h * W.amp + W.offset;   // negative = below sea level
  if (W.city) { const f = cityFlat(x, z); h = 1 * f + Math.max(h, 8) * (1 - f); }
  return h;
}
const SEA = 0;

const SEG = 140, SIZE = 5600, CELL = SIZE / SEG;
const tGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
tGeo.rotateX(-Math.PI / 2);
tGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tGeo.attributes.position.count * 3), 3));
const terrain = new THREE.Mesh(tGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
scene.add(terrain);

const base = tGeo.attributes.position.array.slice();
let tcx = NaN, tcz = NaN, treeCX = 0, treeCZ = 0, treeWorld = null;
const col = new THREE.Color();
function colorFor(h) {
  for (const [max, c] of W.colors) if (h < max) return col.set(c);
  return col;
}
function updateTerrain(px, pz) {
  const cx = Math.round(px / CELL) * CELL, cz = Math.round(pz / CELL) * CELL;
  if (cx === tcx && cz === tcz) return;
  tcx = cx; tcz = cz;
  const pos = tGeo.attributes.position, c = tGeo.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3] + cx, z = base[i * 3 + 2] + cz;
    const h = heightAt(x, z);
    pos.setXYZ(i, base[i * 3], Math.max(h, SEA), base[i * 3 + 2]);
    if (h <= SEA) col.set(W.water); else colorFor(h);
    c.setXYZ(i, col.r, col.g, col.b);
  }
  terrain.position.set(cx, 0, cz);
  pos.needsUpdate = c.needsUpdate = true;
  tGeo.computeVertexNormals();
  if (Math.abs(cx - treeCX) > 600 || Math.abs(cz - treeCZ) > 600 || treeWorld !== W) { treeCX = cx; treeCZ = cz; treeWorld = W; rebuildTrees(cx, cz); }
}
function applyWorld(id) {
  if (!WORLDS[id]) id = 'valley';
  W = WORLDS[id]; worldId = id;
  scene.background.set(W.sky);
  scene.fog.color.set(W.sky); scene.fog.near = W.fog[0]; scene.fog.far = W.fog[1];
  sun.color.set(W.sun); sun.intensity = W.sunI;
  hemi.color.set(W.hemi[0]); hemi.groundColor.set(W.hemi[1]); hemi.intensity = W.hemi[2];
  tcx = NaN;   // force terrain rebuild
  if (W.city && !city) city = createCity(scene);
  if (city) city.visible = !!W.city;
  if (landmarks) scene.remove(landmarks.group);
  landmarks = buildLandmarks(id, heightAt, SEA); scene.add(landmarks.group);
  landmarks.secrets.forEach(s => { if (isFound(id + ':secret:' + s.name)) s.mesh.visible = false; });
  cloudMat.color.set(W.cloud ?? 0xffffff);
  treeMats.forEach((m, i) => m.color.set(i ? (W.trees?.color ?? 0x3f7f35) : 0x6b4a2b));
}
let city = null, landmarks = null, worldId = 'valley';
const getCity = () => (W.city ? city : null);
// ground height including buildings (used to keep rings and coins out of buildings)
const groundAt = (x, z, r = 10) => Math.max(heightAt(x, z), SEA, getCity() ? getCity().topAt(x, z, r) : 0);

// ---------- clouds (all worlds) ----------
const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, flatShading: true });
const CLOUDS = 45, cloudMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cloudMat, CLOUDS * 4);
const clouds = [];
for (let i = 0; i < CLOUDS; i++) clouds.push({ x: (Math.random() - 0.5) * 4000, z: (Math.random() - 0.5) * 4000, y: 520 + Math.random() * 260, s: 30 + Math.random() * 40, parts: [0, 1, 2, 3].map(() => [(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 0.6]) });
cloudMesh.frustumCulled = false; scene.add(cloudMesh);
const cd = new THREE.Object3D();
function updateClouds(px, pz, dt) {
  let k = 0;
  for (const c of clouds) {
    c.x += dt * 4;                                       // slow wind
    if (c.x - px > 2000) c.x -= 4000; if (c.x - px < -2000) c.x += 4000;
    if (c.z - pz > 2000) c.z -= 4000; if (c.z - pz < -2000) c.z += 4000;
    for (const [ox, oy, oz, s] of c.parts) {
      cd.position.set(c.x + ox * c.s, c.y + oy * c.s, c.z + oz * c.s); cd.scale.set(c.s * s, c.s * s * 0.45, c.s * s * 0.8);
      cd.updateMatrix(); cloudMesh.setMatrixAt(k++, cd.matrix);
    }
  }
  cloudMesh.instanceMatrix.needsUpdate = true;
}

// ---------- trees on natural terrain (rebuilt when the terrain recentres) ----------
let treeLimit = 4000;
const MAXT = 4000, treeMats = [new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), new THREE.MeshLambertMaterial({ color: 0x3f7f35, flatShading: true })];
const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.7, 1, 5).translate(0, 0.5, 0), treeMats[0], MAXT);
const crownMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), treeMats[1], MAXT);
scene.add(trunkMesh, crownMesh);
function rebuildTrees(cx, cz) {
  let n = 0;
  const T = W.trees;
  // forests: a slow noise decides where trees grow densely and where there are open fields
  if (T) for (let gx = -45; gx <= 45 && n < treeLimit; gx++) for (let gz = -45; gz <= 45 && n < treeLimit; gz++) {
    const x = Math.round(cx / 34) * 34 + gx * 34, z = Math.round(cz / 34) * 34 + gz * 34;
    const forest = vnoise(x * 0.0022 + 40, z * 0.0022 - 70);
    const dens = forest > 0.58 ? 0.85 : forest > 0.45 ? T.density * 0.5 : 0.04;
    if (hash(x * 0.13, z * 0.17) > dens) continue;
    const jx = x + (hash(x, z) - 0.5) * 30, jz = z + (hash(z, x) - 0.5) * 30, h = heightAt(jx, jz);
    if (h < T.min || h > T.max) continue;
    if (W.city && cityFlat(jx, jz) > 0.02) continue;
    const s = 0.8 + hash(jx, jz) * 0.8;
    cd.position.set(jx, h - 0.5, jz); cd.scale.set(s, 5 * s, s); cd.updateMatrix(); trunkMesh.setMatrixAt(n, cd.matrix);
    cd.position.set(jx, h + 3 * s, jz); cd.scale.set(4 * s, 11 * s, 4 * s); cd.updateMatrix(); crownMesh.setMatrixAt(n, cd.matrix);
    n++;
  }
  trunkMesh.count = crownMesh.count = n;
  trunkMesh.instanceMatrix.needsUpdate = crownMesh.instanceMatrix.needsUpdate = true;
}

// ---------- plane ----------
const plane = new THREE.Group();
const bodyMat = new THREE.MeshLambertMaterial({ color: 0xeeeeee });
const wingMat = new THREE.MeshLambertMaterial({ color: 0xcc2222 });
const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 7, 10), bodyMat);
fus.rotation.x = Math.PI / 2;           // nose toward -Z
plane.add(fus);
const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 0.2, 1.8), wingMat);
wing.position.z = -0.3; plane.add(wing);
const tail = new THREE.Mesh(new THREE.BoxGeometry(4, 0.15, 1), wingMat);
tail.position.z = 3; plane.add(tail);
const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.6, 1.2), wingMat);
fin.position.set(0, 0.8, 3); plane.add(fin);
const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshLambertMaterial({ color: 0x223344 }));
cockpit.position.set(0, 0.55, -1.2); cockpit.scale.set(1, 0.8, 1.8); plane.add(cockpit);
scene.add(plane);

function applySkin(id) {
  const s = SKINS[id] || SKINS.classic;
  for (const [m, c] of [[bodyMat, s.body], [wingMat, s.wing]]) {
    m.color.set(c);
    m.emissive.set(s.glow ? c : 0x000000).multiplyScalar(s.glow ? 0.35 : 0);
    m.transparent = !!s.ghost; m.opacity = s.ghost ? 0.45 : 1; m.needsUpdate = true;
  }
}

// ---------- wingtip trails ----------
const TRAIL_N = 70;
const trails = [-5.4, 5.4].map(x => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 3), 3));
  const line = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true }));
  line.frustumCulled = false; line.visible = false; scene.add(line);
  return { line, x, tip: new THREE.Vector3() };
});
let trailDef = TRAILS.none, trailHue = 0, trailReset = true;
function applyTrail(id) { trailDef = TRAILS[id] || TRAILS.none; trailReset = true; trails.forEach(t => (t.line.visible = !!trailDef.price)); }
function updateTrails(dt) {
  if (!trailDef.price) return;
  trailHue = (trailHue + dt * 0.5) % 1;
  for (const t of trails) {
    t.tip.set(t.x, 0, 0.3).applyMatrix4(plane.matrixWorld);
    const p = t.line.geometry.attributes.position, c = t.line.geometry.attributes.color;
    if (trailReset) for (let i = 0; i < TRAIL_N; i++) p.setXYZ(i, t.tip.x, t.tip.y, t.tip.z);
    p.array.copyWithin(3, 0, (TRAIL_N - 1) * 3); c.array.copyWithin(3, 0, (TRAIL_N - 1) * 3);
    p.setXYZ(0, t.tip.x, t.tip.y, t.tip.z);
    if (trailDef.rainbow) col.setHSL(trailHue, 1, 0.55); else col.set(trailDef.color);
    c.setXYZ(0, col.r, col.g, col.b);
    p.needsUpdate = c.needsUpdate = true;
  }
  trailReset = false;
}
applyWorld(save.world); applySkin(save.skin); applyTrail(save.trail);

// ---------- state ----------
const state = { speed: 60, throttle: 0.4, crashed: false, paused: true, speedBonus: 0, snapCam: true, landed: null };
function resetPlane() {
  plane.position.set(0, Math.max(380, groundAt(0, 0, 60) + 150), 0);
  plane.quaternion.identity();
  state.speed = 60; state.throttle = 0.4; state.crashed = false; state.speedBonus = 0; state.snapCam = true; trailReset = true;
  state.landed = null;
  state.att = { pitch: 0, yaw: 0, bank: 0 };
  document.getElementById('msg').textContent = '';
}
// put the plane somewhere; with `pad` it starts parked on that runway / helipad
function placePlane(x, y, z, yaw, pad) {
  plane.position.set(x, y, z);
  state.att = { pitch: 0, yaw, bank: 0 };
  plane.quaternion.setFromEuler(new THREE.Euler(0, yaw, 0, 'YXZ'));
  state.snapCam = true; trailReset = true;
  if (pad) { state.landed = { pad, y: pad.y }; plane.position.y = pad.y + 1.2; state.speed = 0; state.throttle = 0; }
}
let curWorld = save.world;
resetPlane();
const modes = createModes({ scene, camera, plane, state, groundAt, resetPlane, placePlane, addCoins, addXP, level, getCity, missionDone });
setLevelUpHandler((lv, bonus) => { flashBig(`LEVEL UP! You are level ${lv}<br><small>+${bonus} coins</small>`); });
function flashBig(html) {
  const el = document.getElementById('toast'); el.innerHTML = html; el.style.display = 'block';
  clearTimeout(flashBig.t); flashBig.t = setTimeout(() => (el.style.display = 'none'), 2500);
}

// ---------- menu (Play / Levels / Shop) ----------
const menuEl = document.getElementById('menu');
const playEl = document.getElementById('play'), shopEl = document.getElementById('shop'), lvlEl = document.getElementById('levels');
let menuTab = 'play';
onWallet(c => document.querySelectorAll('.wallet').forEach(el => (el.textContent = c)));

function useWorld(id) { if (curWorld !== id) { curWorld = id; applyWorld(id); } }
function onEquip(kind) {
  if (kind === 'skin') applySkin(save.skin);
  if (kind === 'trail') applyTrail(save.trail);
  if (kind === 'world') { useWorld(save.world); resetPlane(); }
}
function renderMenu() {
  const xi = xpInfo();
  document.getElementById('lvlbox').innerHTML = `LV ${xi.level} <span class="xpbar"><span style="width:${xi.into / xi.need * 100}%"></span></span>`;
  document.querySelectorAll('.mtab').forEach(b => b.classList.toggle('on', b.dataset.m === menuTab));
  playEl.style.display = menuTab === 'play' ? 'block' : 'none';
  shopEl.style.display = menuTab === 'shop' ? 'block' : 'none';
  lvlEl.style.display = menuTab === 'levels' ? 'block' : 'none';
  if (menuTab === 'shop') return renderShop(shopEl, onEquip);
  if (menuTab === 'levels') {
    lvlEl.innerHTML = '<div class="cards">' + MISSIONS.map((ms, i) => {
      const done = i < save.missions, open = i <= save.missions;
      return `<div class="card ${done ? 'equipped' : ''}"><b>${i + 1}. ${ms.name}</b><span>${ms.goal}</span><i>${WORLDS[ms.world].name} &middot; ${ms.reward} &#9679;</i>` +
        (open ? `<button data-mission="${i}">${done ? 'Play again' : 'PLAY'}</button>` : '<button disabled>&#128274; Locked</button>') + '</div>';
    }).join('') + '</div>';
    return;
  }
  const b = modes.best, fmt = (k, s) => (b[k] !== undefined ? `Best: ${b[k]}${s}` : '');
  const bestText = { free: '', race: fmt('race', ' s'), coins: fmt('coins', ' coins'), endless: fmt('endless', ''), landing: fmt('landing', '/100'), delivery: fmt('delivery', ' deliveries'), tour: fmt('tour', ' s'), business: fmt('business', ' coins'), ogre: fmt('ogre', ' s') };
  const worlds = Object.entries(WORLDS).map(([id, w]) => {
    const owned = save.owned.includes('world:' + id);
    return `<button class="world ${save.world === id ? 'on' : ''}" ${owned ? `data-world="${id}"` : 'disabled'}
      style="--sky:#${w.sky.toString(16).padStart(6, '0')}">${w.name}${owned ? '' : `<small>&#128274; ${w.lvl ? 'Lv ' + w.lvl + ' &middot; ' : ''}${w.price} &#9679; in Shop</small>`}</button>`;
  }).join('');
  const sf = landmarks.sites.filter(s => isFound(worldId + ':site:' + s.name)).length, kf = landmarks.secrets.filter(s => isFound(worldId + ':secret:' + s.name)).length;
  const daily = `<div class="daily"><b>DAILY CHALLENGES</b> &nbsp; <span>&#128293; ${save.streak || 1} day streak</span>` + dailyTasks().map(t => `<div class="task ${t.done ? 'done' : ''}"><span>${t.done ? '&#10004; ' : ''}${t.text}</span><span class="tbar"><span style="width:${t.prog / t.goal * 100}%"></span></span><span>${t.done ? 'Done' : t.prog + '/' + t.goal} &middot; ${t.reward} &#9679;</span></div>`).join('') + '</div>';
  const explore = `<div class="explore">${WORLDS[worldId].name}: &#128205; ${sf}/${landmarks.sites.length} places discovered &nbsp; &#11088; ${kf}/${landmarks.secrets.length} secret stars found</div>`;
  playEl.innerHTML = `<div class="worlds">${worlds}</div>${explore}${daily}<div id="modes">` + Object.entries(MODES).map(([k, v]) =>
    `<button class="mode" data-mode="${k}"><b>${v.title}</b><span>${v.desc}</span><i>${v.city ? '&#127961; Metro City ' : ''}${bestText[k]}</i></button>`).join('') + '</div>';
}
function openMenu() { renderMenu(); menuEl.style.display = 'flex'; state.paused = true; }
function playMode(name, opts = {}, world) {
  useWorld(world || (MODES[name] && MODES[name].city ? 'city' : save.world));
  menuEl.style.display = 'none'; state.paused = false; modes.start(name, opts);
}
menuEl.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.m) { menuTab = t.dataset.m; renderMenu(); }
  else if (t.dataset.world) { save.world = t.dataset.world; localStorage.setItem('gyroflight.shop', JSON.stringify(save)); onEquip('world'); renderMenu(); }
  else if (t.dataset.mode) playMode(t.dataset.mode);
  else if (t.dataset.mission !== undefined) { const ms = MISSIONS[+t.dataset.mission]; playMode(ms.mode, { ...(ms.opts || {}), mission: +t.dataset.mission }, ms.world); }
  else if (t.id === 'testbtn') playMode('test');
});
setDailyHandler(t => flashBig(`&#127942; DAILY CHALLENGE DONE!<br><small>+${t.reward} coins</small>`));
const today = startDay();
openMenu();
if (today) setTimeout(() => flashBig(`&#128293; Day ${today.streak} streak!<br><small>Daily bonus +${today.bonus} coins &middot; come back tomorrow for more</small>`), 600);

// ---------- input ----------
const keys = new Set();
const input = { pitch: 0, roll: 0, yaw: 0 };   // each -1..1
let board = null, boardMode = false, lastSampleT = 0;
const statusEl = document.getElementById('status');
const msgEl = document.getElementById('msg');

// Board mapping, learned by the calibration wizard and saved in localStorage.
// axis: which value from the board ('pitch' or 'roll') drives the game control; sign: +1 or -1.
const SAVE_KEY = 'gyroflight.v2';
const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
const cfg = Object.assign({
  pitchAxis: 'pitch', pitchSign: 1, rollAxis: 'roll', rollSign: 1,
  zero: { pitch: 0, roll: 0 }, sens: 0.6, calibrated: false,
}, saved || {});
const saveCfg = () => localStorage.setItem(SAVE_KEY, JSON.stringify(cfg));

// ---- calibration wizard: each step captures automatically once the board is held still ----
let calStep = 0, calNeutral = null, calStill = 0, calAvg = null, calHint = '';
const HOLD_TIME = 1.2;   // seconds of holding still to capture a step
const CAL_TEXT = [
  '',
  'STEP 1 of 3: hold the board <b>FLAT</b>, the way you want to fly',
  'STEP 2 of 3: tip the board <b>FORWARD 90&deg;</b> (front pointing at the floor)',
  'STEP 3 of 3: flat again, then tip it <b>RIGHT 90&deg;</b> (standing on its right edge)',
];
function startCalibration() {
  if (!board) return flash('Connect the board first');
  menuEl.style.display = 'none'; state.paused = true;
  calStep = 1; calStill = 0; calAvg = null; calHint = '';
}
function calibrationUpdate(dt) {
  if (!calStep || !board) return;
  const s = { pitch: board.pitch, roll: board.roll };
  // stillness: both angles within 3 degrees of their running average
  if (!calAvg) calAvg = { ...s };
  // watch only the axis being tipped: at 90 degrees the other axis reading becomes noisy
  let axes = ['pitch', 'roll'];
  if (calStep === 2) axes = [Math.abs(s.pitch - calNeutral.pitch) > Math.abs(s.roll - calNeutral.roll) ? 'pitch' : 'roll'];
  if (calStep === 3) axes = [cfg.rollAxis];
  const moved = axes.some(a => Math.abs(s[a] - calAvg[a]) > 3);
  calAvg.pitch += (s.pitch - calAvg.pitch) * 0.2; calAvg.roll += (s.roll - calAvg.roll) * 0.2;
  let ready = !moved, change = 0;
  if (calStep > 1) {
    change = Math.max(Math.abs(s.pitch - calNeutral.pitch), Math.abs(s.roll - calNeutral.roll));
    if (calStep === 3) change = Math.abs(s[cfg.rollAxis] - calNeutral[cfg.rollAxis]);
    ready = ready && change > 50;     // must be tipped well over (aim for 90)
  }
  calStill = ready ? calStill + dt : 0;
  const pct = Math.min(100, calStill / HOLD_TIME * 100);
  const tilt = calStep > 1 ? `<br><small>tipped: ${Math.round(change)}&deg;${change <= 50 ? ' (tip further)' : ''}</small>` : '';
  msgEl.innerHTML = `CALIBRATION<br><small>${CAL_TEXT[calStep]}</small>${tilt}` +
    `<div class="bar"><div style="width:${pct}%"></div></div><small>${ready ? 'hold still...' : 'waiting'}${calHint}</small>`;
  if (calStill < HOLD_TIME) return;

  calStill = 0; calHint = '';
  if (calStep === 1) { calNeutral = s; calStep = 2; beepUI(600); return; }
  if (calStep === 2) {
    const dp = s.pitch - calNeutral.pitch, dr = s.roll - calNeutral.roll;
    cfg.pitchAxis = Math.abs(dp) > Math.abs(dr) ? 'pitch' : 'roll';
    cfg.pitchSign = (cfg.pitchAxis === 'pitch' ? dp : dr) > 0 ? -1 : 1;   // forward = nose down
    cfg.rollAxis = cfg.pitchAxis === 'pitch' ? 'roll' : 'pitch';
    calStep = 3; beepUI(750); return;
  }
  const d = s[cfg.rollAxis] - calNeutral[cfg.rollAxis];
  cfg.rollSign = d > 0 ? 1 : -1;                                          // right = bank right
  cfg.zero = calNeutral; cfg.calibrated = true; saveCfg();
  calStep = 0; msgEl.innerHTML = ''; beepUI(900); flash('Calibrated!'); openMenu();
}
let uiAudio = null;
function beepUI(f) {
  try {
    uiAudio = uiAudio || new AudioContext();
    const o = uiAudio.createOscillator(), g = uiAudio.createGain();
    o.frequency.value = f; g.gain.setValueAtTime(0.08, uiAudio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, uiAudio.currentTime + 0.2);
    o.connect(g).connect(uiAudio.destination); o.start(); o.stop(uiAudio.currentTime + 0.2);
  } catch { /* no audio */ }
}

addEventListener('keydown', e => {
  keys.add(e.code);
  if (calStep && e.code === 'Escape') { calStep = 0; msgEl.innerHTML = ''; openMenu(); return; }
  if (e.code === 'KeyC') startCalibration();
  if (e.code === 'KeyZ' && board) { cfg.zero = { pitch: board.pitch, roll: board.roll }; saveCfg(); flash('Level set'); }
  if (e.code === 'Equal' || e.code === 'NumpadAdd') { setSens(cfg.sens + 0.1); }
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') { setSens(cfg.sens - 0.1); }
  if (e.code === 'KeyR' && !state.paused) modes.restart();
  if ((e.code === 'Escape' || e.code === 'KeyM') && !calStep) { if (menuEl.style.display === 'none') openMenu(); }
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('keydown', e => {
  if (e.code === 'KeyV') { camView = (camView + 1) % 3; localStorage.setItem('gyroflight.cam', camView); state.snapCam = true; flashBig(CAM_NAMES[camView]); }
  if (e.code === 'KeyN') { window.__muted = !window.__muted; localStorage.setItem('gyroflight.mute', window.__muted ? 1 : 0); flashBig(window.__muted ? 'Sound off (N)' : 'Sound on (N)'); }
});
window.__muted = localStorage.getItem('gyroflight.mute') === '1';
// forget held keys when the window loses focus, otherwise a key can get 'stuck' down
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => keys.clear());

const sensEl = document.getElementById('sens'), sensVal = document.getElementById('sensval');
function setSens(v) {
  cfg.sens = Math.round(Math.min(1.5, Math.max(0.1, v)) * 100) / 100; saveCfg();
  sensEl.value = cfg.sens; sensVal.textContent = Math.round(cfg.sens * 100) + '%';
}
sensEl.addEventListener('input', () => setSens(+sensEl.value));
setSens(cfg.sens);
// don't let focused buttons/slider steal SPACE or arrow keys
addEventListener('pointerup', e => { if (e.target.matches('button, input')) setTimeout(() => e.target.blur(), 0); });

let flashTimer = 0;
function flash(t) { statusEl.textContent = t; clearTimeout(flashTimer); flashTimer = setTimeout(updateStatus, 1500); }
// warn when the port is open but the board sends nothing
// and try re-opening the port automatically every 5 s while that lasts
let lastReopen = 0;
setInterval(() => {
  const now = performance.now();
  if (!isConnected() || now - lastSampleT < 2000) return;
  statusEl.textContent = 'Board connected but not sending data, reconnecting... (if this stays, unplug and replug the board)';
  if (now - lastReopen > 8000 && now - lastSampleT > 4000) { lastReopen = now; reopen(onSample, onBoardStatus); }
}, 1000);
function updateStatus() {
  statusEl.textContent = boardMode ? `Board connected` : 'Keyboard mode';
}

const connectBtn = document.getElementById('connect');
function onBoardStatus(st) {
  if (st === 'disconnected') { boardMode = false; board = null; }
  connectBtn.textContent = st === 'connected' ? 'Board connected' : 'Connect board';
  updateStatus();
}
connectBtn.onclick = async () => {
  if (!hasSerial) return flash('Web Serial unsupported: use Edge/Chrome');
  if (isConnected()) return flash('Board already connected');
  try { await connectBoard(onSample, onBoardStatus); }
  catch (e) { if (e.name !== 'NotFoundError') flashBig(e.message); }   // NotFoundError = picker closed
};
autoConnect(onSample, onBoardStatus);   // reconnect automatically if the board was used before
function onSample(s) {
  const first = !board;
  const wasQuiet = performance.now() - lastSampleT > 2000;
  board = s; lastSampleT = performance.now(); boardMode = true;
  if (wasQuiet && !calStep) updateStatus();          // clear the 'not sending data' warning
  if (first) { updateStatus(); if (!cfg.calibrated) startCalibration(); }
}
document.getElementById('calibrate').onclick = startCalibration;

// board tilt (deg) -> -1..1. Linear with a small deadzone.
// At 100% sensitivity a 30 degree tilt gives full control; at 50% it takes 60 degrees.
function shape(v) {
  const a = Math.abs(v);
  if (a < DEADZONE) return 0;
  return Math.sign(v) * Math.min(1, (a - DEADZONE) * cfg.sens / 30);
}

function readInput(dt) {
  const kYaw = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
  let tp, tr;
  if (boardMode && board && !calStep && performance.now() - lastSampleT < 500) {
    tp = cfg.pitchSign * shape(board[cfg.pitchAxis] - cfg.zero[cfg.pitchAxis]);
    tr = cfg.rollSign * shape(board[cfg.rollAxis] - cfg.zero[cfg.rollAxis]);
  } else if (calStep) {
    tp = tr = 0;
  } else {
    tp = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
    tr = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  }
  const k = 1 - Math.exp(-dt * 8);             // smoothing
  input.pitch += (tp - input.pitch) * k;
  input.roll += (tr - input.roll) * k;
  input.yaw = kYaw;
}

// ---------- simulation ----------
// The plane copies the controller: board tilt sets the plane's bank and pitch ANGLE.
// Holding the board level makes the plane fly level by itself; banking makes it turn.
const MAX_BANK = 65 * Math.PI / 180, MAX_PITCH = 40 * Math.PI / 180, TURN_RATE = 1.1;
const fwd = new THREE.Vector3(), up = new THREE.Vector3();
const camPos = new THREE.Vector3(), camTarget = new THREE.Vector3(), euler = new THREE.Euler(0, 0, 0, 'YXZ');

function step(dt) {
  if (state.crashed || calStep || state.paused) return;
  readInput(dt);
  // S always wins over W, and lowers the throttle a bit faster than W raises it
  if (keys.has('KeyS')) state.throttle = Math.max(0, state.throttle - 0.6 * dt);
  else if (keys.has('KeyW')) state.throttle = Math.min(1, state.throttle + 0.4 * dt);
  const a = state.att, p = plane.position, c = getCity();
  const test = modes.mode === 'test';

  if (state.landed) return groundRoll(dt, a, p, c, test);

  a.bank += (input.roll * MAX_BANK - a.bank) * Math.min(1, dt * 3);
  a.pitch += (input.pitch * MAX_PITCH - a.pitch) * Math.min(1, dt * 2.5);
  a.yaw -= (Math.sin(a.bank) * TURN_RATE - input.yaw * 0.6) * dt;
  euler.set(a.pitch, a.yaw, -a.bank);
  plane.quaternion.setFromEuler(euler);

  // speed: throttle target, climbing slows, diving speeds up
  fwd.set(0, 0, -1).applyQuaternion(plane.quaternion);
  const target = MIN_SPEED + (MAX_SPEED * (1 + 0.07 * level('engine')) - MIN_SPEED) * state.throttle - fwd.y * 40 + state.speedBonus;
  state.speed += (target - state.speed) * Math.min(1, dt * 0.6);
  p.addScaledVector(fwd, state.speed * dt);

  // touching the ground, a runway or a helipad (checked before buildings so roof pads always count)
  const terrainH = heightAt(p.x, p.z), ground = Math.max(terrainH, SEA);
  const pad = c ? c.padUnder(p) : null;
  if (!pad && c && !test && c.hitBuilding(p, 2)) { state.crashed = true; modes.onCrash(); return; }
  if (!test && landmarks.hit(p)) { state.crashed = true; modes.onCrash(); return; }
  const surf = pad ? pad.y : ground;
  if (p.y < surf + 2) {
    // helipads and runways are forgiving; open ground needs a gentler touchdown
    const gentle = pad ? state.speed < 80 && a.pitch > -0.65 && a.pitch < 0.4 && Math.abs(a.bank) < 0.5
                       : state.speed < 58 && a.pitch > -0.28 && a.pitch < 0.22 && Math.abs(a.bank) < 0.3;
    const water = !pad && terrainH <= SEA;
    if (test && !(gentle && !water)) {
      p.y = surf + 2; a.pitch = Math.max(a.pitch, 0.15);          // test flight: skim, never crash
    } else if (gentle && !water) {
      const q = { speed: state.speed, pitch: a.pitch * 57.3, bank: a.bank * 57.3, offset: pad && pad.type === 'runway' ? p.z - pad.z : 0 };
      state.landed = { pad, y: surf }; p.y = surf + 1.2; state.throttle = 0; state.speed = Math.min(state.speed, 35);
      flashBig(pad ? `Landed on ${pad.name}` : 'Landed');
      if (pad) modes.onLand(pad, q);
    } else if (pad) {                                            // too hard: bounce instead of crashing
      p.y = surf + 6; a.pitch = 0.3; state.speed *= 0.6; state.throttle = Math.min(state.throttle, 0.2);
      flashBig('Too hard! Slow down (S) and come in flatter');
    } else { state.crashed = true; modes.onCrash(); }
  }
  if (p.y > 1500) p.y = 1500;
}

// Rolling on a runway, helipad or flat ground. Tilt back (or W) to speed up and take off.
function groundRoll(dt, a, p, c, test) {
  const L = state.landed;
  if (input.pitch > 0.3 && !keys.has('KeyS')) state.throttle = Math.max(state.throttle, 0.7);
  state.speed += (state.throttle * 75 - state.speed) * Math.min(1, dt * 1.1);
  if (L.pad && L.pad.type === 'pad' && state.throttle < 0.1) state.speed *= Math.exp(-dt * 3);   // helipad brakes
  a.bank += -a.bank * Math.min(1, dt * 5);
  a.pitch += -a.pitch * Math.min(1, dt * 5);
  a.yaw -= (input.roll * 0.8 - input.yaw * 0.6) * dt * Math.min(1, 0.3 + state.speed / 15);
  euler.set(a.pitch, a.yaw, -a.bank);
  plane.quaternion.setFromEuler(euler);
  fwd.set(Math.sin(-a.yaw), 0, -Math.cos(a.yaw));
  p.addScaledVector(fwd, state.speed * dt);

  // what are we rolling on now?
  let surf = null;
  if (L.pad && c && c.onPad(L.pad, p)) surf = L.pad.y;
  else {
    const g = heightAt(p.x, p.z);
    if (g > SEA && Math.abs(g - L.y) < 2.5) { surf = g; L.pad = null; }
  }
  if (surf === null) { state.landed = null; return; }        // rolled off a roof edge: flying again
  L.y = surf; p.y = surf + 1.2;
  if (c && !test && c.hitBuilding(p, 1.5)) { state.crashed = true; modes.onCrash(); return; }
  if (state.speed > 34 && input.pitch > 0.15) {                // lift off
    state.landed = null; p.y += 1.5; a.pitch = 0.15; flashBig('Take-off!');
  }
}

// camera views: 0 = chase, 1 = far chase, 2 = cockpit  (V to switch)
let camView = +(localStorage.getItem('gyroflight.cam') || 0);
const CAM_NAMES = ['Chase camera', 'Far camera', 'Cockpit view'];
function updateCamera(dt) {
  fwd.set(0, 0, -1).applyQuaternion(plane.quaternion);
  up.set(0, 1, 0).applyQuaternion(plane.quaternion);
  plane.visible = camView !== 2;
  if (camView === 2) {                                   // cockpit: sit at the nose, look forward
    camera.position.copy(plane.position).addScaledVector(fwd, 2.5).addScaledVector(up, 1.2);
    camera.up.copy(up);
    camera.lookAt(camera.position.x + fwd.x * 50, camera.position.y + fwd.y * 50, camera.position.z + fwd.z * 50);
    camPos.copy(camera.position); return;
  }
  const back = camView === 1 ? 40 : 18, high = camView === 1 ? 12 : 5;
  camTarget.copy(plane.position).addScaledVector(fwd, -back).addScaledVector(up, high);
  if (state.snapCam) { camPos.copy(camTarget); camera.up.copy(up); state.snapCam = false; }
  camPos.lerp(camTarget, 1 - Math.exp(-dt * 6));
  camera.position.copy(camPos);
  camera.up.lerp(up, 1 - Math.exp(-dt * 3)).normalize();
  camera.lookAt(plane.position.x + fwd.x * 20, plane.position.y + fwd.y * 20, plane.position.z + fwd.z * 20);
}

// flying close to a monument discovers it; touching a secret star collects it
function checkDiscoveries() {
  const p = plane.position;
  for (const s of landmarks.sites) {
    if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 + (p.z - s.z) ** 2 < s.r * s.r && markFound(worldId + ':site:' + s.name)) {
      addCoins(10); track('explore'); flashBig(`Discovered: ${s.name}<br><small>+10 coins</small>`);
    }
  }
  for (const s of landmarks.secrets) {
    if (s.mesh.visible && p.distanceTo(s.mesh.position) < 11) {
      s.mesh.visible = false; markFound(worldId + ':secret:' + s.name);
      addCoins(50); addXP(25); track('explore'); flashBig(`&#11088; SECRET FOUND! &#11088;<br><small>${s.name} +50 coins</small>`);
    }
  }
}

const statsEl = document.getElementById('stats');
const engine = createEngine();
const radar = createRadar(document.getElementById('radar'));
const quality = createQuality(renderer, lv => {
  if (lv === 1) renderer.setPixelRatio(1);
  if (lv === 2) { treeLimit = 1500; treeWorld = null; }
  if (lv === 3) { renderer.setPixelRatio(0.75); treeLimit = 600; treeWorld = null; cloudMesh.visible = false; }
  resize(); flashBig('Graphics lowered for smoother flying');
});
let radarT = 0;
function drawRadar() {
  const pts = [];
  for (const s of landmarks.sites) pts.push({ x: s.x, z: s.z, c: isFound(worldId + ':site:' + s.name) ? '#b48cff' : '#e0d0ff', s: 3.5, shape: 'sq' });
  if (getCity()) for (const p of getCity().pads) if (p.type === 'pad') pts.push({ x: p.x, z: p.z, c: '#ffffff', s: 2.5 });
  if (getCity()) pts.push({ x: getCity().runway.x, z: 0, c: '#aaaaaa', s: 3, shape: 'sq' });
  pts.push(...modes.radar());
  radar.draw(plane.position.x, plane.position.z, state.att.yaw, pts);
}
let last = performance.now(), statT = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  step(dt);
  calibrationUpdate(dt);
  if (!state.paused && !calStep) modes.update(dt, now / 1000);
  updateTerrain(plane.position.x, plane.position.z);
  updateClouds(plane.position.x, plane.position.z, dt);
  if (getCity()) getCity().update(dt, now / 1000);
  landmarks.update(dt, now / 1000);
  if (!state.paused && !state.crashed) checkDiscoveries();
  updateCamera(dt);
  plane.updateMatrixWorld(); updateTrails(dt);
  renderer.render(scene, camera);
  quality.frame(dt);
  engine.update(state.speed, state.throttle, !state.paused && !state.crashed && !calStep && !(state.landed && state.speed < 1), window.__muted);
  if ((radarT += dt) > 0.1) { radarT = 0; document.getElementById('radar').style.display = state.paused ? 'none' : 'block'; if (!state.paused) drawRadar(); }
  if ((statT += dt) > 0.1) {
    statT = 0;
    const ground = Math.max(heightAt(plane.position.x, plane.position.z), SEA);
    statsEl.innerHTML = `SPD ${state.speed.toFixed(0)} &nbsp; ALT ${(plane.position.y - ground).toFixed(0)} &nbsp; THR ${(state.throttle * 100).toFixed(0)}%`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__game = { state, plane, input, keys, cfg, onSample, modes, playMode, getCity, save, lm: () => landmarks };   // for automated tests

