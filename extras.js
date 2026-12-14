// Engine sound, mini-map radar and automatic graphics quality.

// ---------- engine sound (starts after the first click or key press) ----------
export function createEngine() {
  let ctx = null, osc, osc2, filt, gain;
  function start() {
    if (ctx) return;
    try {
      ctx = new AudioContext();
      osc = ctx.createOscillator(); osc.type = 'sawtooth';
      osc2 = ctx.createOscillator(); osc2.type = 'square';
      filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 400;
      gain = ctx.createGain(); gain.gain.value = 0;
      osc.connect(filt); osc2.connect(filt); filt.connect(gain).connect(ctx.destination);
      osc.start(); osc2.start();
    } catch { ctx = null; }
  }
  addEventListener('pointerdown', start, { once: true });
  addEventListener('keydown', start, { once: true });
  // speed 0..150, on = engine running, muted = no sound at all
  function update(speed, throttle, on, muted) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const f = 45 + speed * 0.9 + throttle * 25;
    osc.frequency.setTargetAtTime(f, t, 0.1);
    osc2.frequency.setTargetAtTime(f * 0.5, t, 0.1);
    filt.frequency.setTargetAtTime(250 + throttle * 900 + speed * 4, t, 0.1);
    gain.gain.setTargetAtTime(on && !muted ? 0.025 + throttle * 0.03 : 0, t, 0.08);
  }
  return { update };
}

// ---------- mini-map radar: plane in the middle, nose pointing up ----------
export function createRadar(canvas) {
  const g = canvas.getContext('2d'), S = canvas.width, R = S / 2, RANGE = 1400;
  function draw(px, pz, yaw, points) {
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.fillStyle = 'rgba(0,24,12,.85)'; g.fill();
    g.strokeStyle = 'rgba(120,255,150,.6)'; g.lineWidth = 2; g.stroke(); g.clip();
    g.strokeStyle = 'rgba(120,255,150,.2)'; g.lineWidth = 1;
    for (const r of [R / 3, (2 * R) / 3]) { g.beginPath(); g.arc(R, R, r, 0, Math.PI * 2); g.stroke(); }
    const c = Math.cos(yaw), s = Math.sin(yaw), k = (R - 6) / RANGE;
    for (const p of points) {
      // world offset -> rotate so the plane's heading points up
      const dx = p.x - px, dz = p.z - pz;
      let x = (dx * c - dz * s) * k, y = (dx * s + dz * c) * k;
      const d = Math.hypot(x, y), edge = R - 8;
      if (d > edge) { if (!p.keep) continue; x *= edge / d; y *= edge / d; }   // important targets stick to the edge
      g.fillStyle = p.c; g.beginPath();
      if (p.shape === 'sq') g.rect(R + x - p.s, R + y - p.s, p.s * 2, p.s * 2); else g.arc(R + x, R + y, p.s, 0, Math.PI * 2);
      g.fill();
      if (p.label) { g.fillStyle = '#fff'; g.font = 'bold 11px Consolas'; g.textAlign = 'center'; g.fillText(p.label, R + x, R + y - p.s - 3); }
    }
    g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(R, R - 8); g.lineTo(R - 6, R + 6); g.lineTo(R + 6, R + 6); g.closePath(); g.fill();
  }
  return { draw };
}

// ---------- automatic quality: lowers detail if the frame rate stays low ----------
export function createQuality(renderer, onStep) {
  let acc = 0, frames = 0, level = 0, cooldown = 4;
  function frame(dt) {
    if ((cooldown -= dt) > 0) return;
    acc += dt; frames++;
    if (acc < 3) return;
    const fps = frames / acc; acc = 0; frames = 0;
    if (fps < 38 && level < 3) { level++; cooldown = 5; onStep(level); }
  }
  return { frame, get level() { return level; } };
}
