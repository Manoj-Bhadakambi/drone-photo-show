(() => {
"use strict";
const C = window.CONFIG;
const cv = document.getElementById("stage");
const ctx = cv.getContext("2d");
const overlay = document.getElementById("overlay");
const statusEl = document.getElementById("status");
const startBtn = document.getElementById("startBtn");
const nameInput = document.getElementById("nameInput");
const capEl = document.getElementById("caption");
nameInput.value = C.name || "";
document.getElementById("cap1").textContent = C.caption1;
document.getElementById("cap2").textContent = C.caption2;

let W, H, DPR, S, bg;
const D = 1000;           // camera distance
const N = C.particleCount;

// ---------- particle data ----------
const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
const sphereT = new Float32Array(N * 3);
const photoT = new Float32Array(N * 3);
const scatterT = new Float32Array(N * 3);
const swarmT = new Float32Array(N * 3);
const rnd = new Float32Array(N);
const sizeNow = new Float32Array(N), sizePhoto = new Float32Array(N);
const SIZE_SPHERE = 2.1;
const bucketSwarm = new Uint8Array(N), bucketSphere = new Uint8Array(N), bucketPhoto = new Uint8Array(N);
const SWARM_COLORS = ["#ffd9c9", "#ffb3d1", "#fff2b0", "#c9d8ff", "#ffffff", "#ffc48a"];
const SPHERE_COLORS = [], PHOTO_COLORS = [];
for (let i = 0; i < 8; i++) {
  const t = i / 7;
  SPHERE_COLORS.push(`rgb(${255},${Math.round(190 + 40 * t)},${Math.round(150 + 40 * (1 - t))})`);
}
const PC = C.photoColor;
for (let i = 0; i < 16; i++) {
  const t = 0.35 + 0.65 * (i / 15);
  PHOTO_COLORS.push(`rgb(${Math.round(PC[0] * t)},${Math.round(PC[1] * t)},${Math.round(PC[2] * t)})`);
}
PHOTO_COLORS.push("rgb(255,230,150)"); // bucket 16 = name text
let photoReady = false, photoBuckets = null, swarmBuckets, sphereBuckets;
let photoImage = null, builtName = C.name || "";

function initParticles() {
  const R = 235, ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    rnd[i] = Math.random();
    // sphere (Fibonacci)
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i;
    sphereT[i*3] = Math.cos(th) * r * R; sphereT[i*3+1] = y * R; sphereT[i*3+2] = Math.sin(th) * r * R;
    bucketSphere[i] = Math.min(7, Math.floor((y * 0.5 + 0.5) * 8));
    bucketSwarm[i] = (Math.random() * SWARM_COLORS.length) | 0;
    sizeNow[i] = SIZE_SPHERE;
    // start as a clump
    px[i] = (Math.random() - .5) * 60; py[i] = (Math.random() - .5) * 60; pz[i] = (Math.random() - .5) * 60;
    newSwarmTarget(i, 1);
  }
  swarmBuckets = group(bucketSwarm, SWARM_COLORS.length);
  sphereBuckets = group(bucketSphere, 8);
}
function newSwarmTarget(i, k) {
  const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), r = Math.cbrt(Math.random());
  swarmT[i*3]   = Math.sin(b) * Math.cos(a) * 330 * r * 1.2;
  swarmT[i*3+1] = Math.cos(b) * 200 * r;
  swarmT[i*3+2] = Math.sin(b) * Math.sin(a) * 260 * r;
}
function newScatterTargets() {
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), r = 380 + Math.random() * 380;
    scatterT[i*3] = Math.sin(b) * Math.cos(a) * r;
    scatterT[i*3+1] = Math.cos(b) * r * .8;
    scatterT[i*3+2] = Math.sin(b) * Math.sin(a) * r * .6;
  }
}
function group(bucketArr, nb) {
  const lists = Array.from({ length: nb }, () => []);
  for (let i = 0; i < N; i++) lists[bucketArr[i]].push(i);
  return lists.map(l => Int32Array.from(l));
}

// ---------- photo -> points ----------
function buildPhoto(img) {
  const PH = 560, MAXW = 620;
  // 1) text points
  const tc = document.createElement("canvas"); tc.width = 1000; tc.height = 160;
  const tx = tc.getContext("2d");
  tx.fillStyle = "#fff"; tx.textBaseline = "middle"; tx.textAlign = "center";
  tx.font = "800 120px 'Segoe UI', Arial, sans-serif";
  if ("letterSpacing" in tx) tx.letterSpacing = "14px";
  const label = (C.name || "").toUpperCase();
  tx.fillText(label, 500, 82);
  const m = tx.measureText(label).width;
  const td = tx.getImageData(0, 0, 1000, 160).data;
  let textPts = [];
  let step = 3;
  for (let y = 0; y < 160; y += step) for (let x = 0; x < 1000; x += step) if (td[(y * 1000 + x) * 4 + 3] > 140) textPts.push([x - 500, y - 80]);
  const maxText = Math.floor(N * 0.12);
  while (textPts.length > maxText) textPts = textPts.filter((_, i) => i % 2 === 0);
  const tScale = Math.min(0.42, 380 / Math.max(m, 1));

  // 2) photo points (reduce columns until it fits the particle budget)
  const budget = N - textPts.length;
  let cols = C.photoColumns, pts = [];
  const aspect = img.naturalHeight / img.naturalWidth;
  for (let attempt = 0; attempt < 25; attempt++) {
    pts = samplePhoto(img, Math.round(cols), aspect, PH, MAXW);
    if (pts.length <= budget) break;
    cols *= 0.94;
  }
  // 3) assign
  let k = 0;
  for (; k < pts.length; k++) {
    const p = pts[k];
    photoT[k*3] = p.x; photoT[k*3+1] = p.y; photoT[k*3+2] = (Math.random() - .5) * 8;
    sizePhoto[k] = p.s; bucketPhoto[k] = p.b;
  }
  const textY = PH / 2 + 62;
  for (let j = 0; j < textPts.length; j++, k++) {
    photoT[k*3] = textPts[j][0] * tScale; photoT[k*3+1] = textY + textPts[j][1] * tScale; photoT[k*3+2] = 0;
    sizePhoto[k] = 1.5; bucketPhoto[k] = 16;
  }
  for (; k < N; k++) { // spare drones -> faint starfield
    photoT[k*3] = (Math.random() - .5) * 1600; photoT[k*3+1] = (Math.random() - .5) * 1100; photoT[k*3+2] = 200 + Math.random() * 800;
    sizePhoto[k] = 0.9; bucketPhoto[k] = 0;
  }
  photoBuckets = group(bucketPhoto, 17);
  photoReady = true;
  builtName = C.name || "";
}

function samplePhoto(img, cols, aspect, PH, MAXW) {
  const rows = Math.max(8, Math.round(cols * aspect * 1.1547)); // hex rows are tighter
  const oc = document.createElement("canvas"); oc.width = cols; oc.height = rows;
  const ox = oc.getContext("2d", { willReadFrequently: true });
  ox.drawImage(img, 0, 0, cols, rows);
  const data = ox.getImageData(0, 0, cols, rows).data; // throws if canvas is tainted
  const lum = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) lum[i] = (0.299 * data[i*4] + 0.587 * data[i*4+1] + 0.114 * data[i*4+2]) / 255;
  // border brightness decides mode
  let border = 0, bn = 0;
  for (let x = 0; x < cols; x++) { border += lum[x] + lum[(rows-1)*cols + x]; bn += 2; }
  for (let y = 0; y < rows; y++) { border += lum[y*cols] + lum[y*cols + cols-1]; bn += 2; }
  let mode = C.photoMode;
  if (mode === "auto") mode = (border / bn > 0.55) ? "dark" : "bright";
  // percentile stretch
  const sorted = Float32Array.from(lum).sort();
  const lo = sorted[Math.floor(sorted.length * 0.04)], hi = sorted[Math.floor(sorted.length * 0.97)];
  const cell = Math.min(PH / rows * 1.1547, MAXW / cols);
  const rowStep = cell * 0.866;
  const totalH = rowStep * rows, totalW = cell * cols;
  const out = [];
  for (let y = 0; y < rows; y++) {
    const shift = (y & 1) ? 0.5 : 0;
    for (let x = 0; x < cols; x++) {
      let l = (lum[y * cols + x] - lo) / Math.max(hi - lo, 0.01);
      l = Math.min(1, Math.max(0, (l - 0.5) * C.contrast + 0.5));
      if (mode === "dark") l = 1 - l;
      if (l < C.threshold) continue;
      out.push({
        x: (x + shift) * cell - totalW / 2,
        y: y * rowStep - totalH / 2 - (PH - totalH) * 0,
        s: cell * (0.28 + 0.22 * l),
        b: Math.min(15, Math.floor(l * 16))
      });
    }
  }
  return out;
}

// ---------- fireworks ----------
const sparks = [];
function burst(x, y, ring) {
  const hue = Math.random() * 360, n = ring ? 46 : 70 + (Math.random() * 40 | 0);
  const sp = (ring ? 150 : 90 + Math.random() * 130) * (Math.min(W, H) / 800);
  for (let i = 0; i < n; i++) {
    const a = ring ? (i / n) * Math.PI * 2 : Math.random() * Math.PI * 2;
    const v = ring ? sp : sp * Math.sqrt(Math.random());
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (ring ? 0.35 : 1),
      life: 0, max: 1.1 + Math.random() * 0.9, h: (hue + Math.random() * 40) % 360 });
  }
}
function updateSparks(dt) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life += dt; if (s.life > s.max) { sparks.splice(i, 1); continue; }
    s.vx *= 0.985; s.vy = s.vy * 0.985 + 55 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
  }
}
function drawSparks() {
  for (const s of sparks) {
    const a = 1 - s.life / s.max;
    ctx.fillStyle = `hsla(${s.h},100%,${60 + 25 * a}%,${a})`;
    ctx.fillRect(s.x - 1.2, s.y - 1.2, 2.4, 2.4);
  }
}

// ---------- audio ----------
let audio = null;
function setAudio(src) {
  if (audio) { audio.pause(); }
  audio = new Audio(src); audio.loop = false; audio.preload = "auto";
}

// ---------- background ----------
function buildBg() {
  bg = document.createElement("canvas"); bg.width = W; bg.height = H;
  const b = bg.getContext("2d");
  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#02020a"); g.addColorStop(0.7, "#0a0618"); g.addColorStop(1, "#2a1238");
  b.fillStyle = g; b.fillRect(0, 0, W, H);
  b.fillStyle = "#05030c";
  let x = 0;
  while (x < W) { // skyline
    const w = 14 + Math.random() * 40, h = 20 + Math.random() * H * 0.1;
    b.fillRect(x, H - h, w, h); x += w + Math.random() * 4;
  }
}
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + "px"; cv.style.height = H + "px";
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.min(H / 900, W / 720);
  buildBg();
}
window.addEventListener("resize", resize);

// ---------- main loop ----------
let running = false, t0 = 0, last = 0, yaw = 0, phase = "idle", nextFw = 0;
const TL = C.timeline;
function phaseAt(t) {
  if (t >= TL.photo) return "photo";
  if (t >= TL.scatter) return "scatter";
  if (t >= TL.sphere) return "sphere";
  return "swarm";
}
function start() {
  C.name = nameInput.value.trim();
  if (photoImage && C.name !== builtName) {
    try {
      buildPhoto(photoImage);
    } catch (e) {
      statusEl.className = "err";
      statusEl.textContent = "Couldn't update the name. Please try a shorter name.";
      return;
    }
  }
  overlay.classList.add("hide");
  sparks.length = 0;
  for (let i = 0; i < N; i++) { px[i] = (Math.random() - .5) * 60; py[i] = (Math.random() - .5) * 60; pz[i] = (Math.random() - .5) * 60; sizeNow[i] = SIZE_SPHERE; }
  newScatterTargets();
  yaw = 0; phase = "idle"; nextFw = TL.fireworks;
  capEl.classList.toggle("on", !!C.showCaption);
  if (audio) { try { audio.currentTime = 0; audio.play().catch(() => {}); } catch (e) {} }
  t0 = performance.now(); last = t0;
  if (!running) { running = true; requestAnimationFrame(frame); }
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000;
  const ph = phaseAt(t);
  if (ph !== phase) { phase = ph; if (ph === "swarm") for (let i = 0; i < N; i++) newSwarmTarget(i); }

  // swarm targets drift
  if (phase === "swarm" && Math.random() < 0.08) for (let j = 0; j < N * 0.1; j++) newSwarmTarget((Math.random() * N) | 0);

  // rotation
  if (phase === "photo") {
    const target = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
    yaw += (target - yaw) * (1 - Math.exp(-2.4 * dt));
  } else if (phase === "sphere") yaw += dt * 0.9;
  else yaw += dt * 0.3;

  // physics: ease every drone to its target
  let tgt, kBase;
  if (phase === "swarm") { tgt = swarmT; kBase = 2.4; }
  else if (phase === "sphere") { tgt = sphereT; kBase = 2.6; }
  else if (phase === "scatter") { tgt = scatterT; kBase = 1.6; }
  else { tgt = photoT; kBase = 2.3; }
  const wob = phase === "photo" && t > TL.photo + 3 ? 0.35 : 0;
  for (let i = 0; i < N; i++) {
    const k = 1 - Math.exp(-kBase * (0.55 + 0.9 * rnd[i]) * dt);
    let tx = tgt[i*3], ty = tgt[i*3+1], tz = tgt[i*3+2];
    if (phase === "swarm") { tx += Math.sin(t * 3 + i) * 12; ty += Math.cos(t * 2.7 + i * 1.3) * 12; }
    if (wob) { tx += Math.sin(t * 1.5 + i) * wob; ty += Math.cos(t * 1.3 + i * 1.7) * wob; }
    px[i] += (tx - px[i]) * k; py[i] += (ty - py[i]) * k; pz[i] += (tz - pz[i]) * k;
    const ts = (phase === "photo") ? sizePhoto[i] : SIZE_SPHERE;
    sizeNow[i] += (ts - sizeNow[i]) * k;
  }

  // fireworks
  if (C.fireworks && t >= nextFw) {
    const left = Math.random() < 0.5;
    const x = (left ? 0.06 + Math.random() * 0.24 : 0.70 + Math.random() * 0.24) * W;
    const y = (0.12 + Math.random() * 0.45) * H;
    burst(x, y, Math.random() < 0.25);
    nextFw = t + (phase === "photo" ? 0.5 : 0.9) + Math.random() * 0.8;
  }
  updateSparks(dt);

  // draw
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(bg, 0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = W / 2, cyy = H / 2 + (phase === "photo" ? 0 : 0);
  let colors, lists;
  if (phase === "photo") { colors = PHOTO_COLORS; lists = photoBuckets; }
  else if (phase === "sphere") { colors = SPHERE_COLORS; lists = sphereBuckets; }
  else { colors = SWARM_COLORS; lists = swarmBuckets; }
  if (!lists) lists = swarmBuckets, colors = SWARM_COLORS;
  const mix = (phase === "photo" && t < TL.photo + 0.6);
  for (let b = 0; b < lists.length; b++) {
    const list = lists[b]; if (!list.length) continue;
    ctx.fillStyle = colors[b];
    for (let q = 0; q < list.length; q++) {
      const i = list[q];
      const x = px[i], y = py[i], z = pz[i];
      const rx = x * cy + z * sy, rz = -x * sy + z * cy;
      const p = D / (D + rz); if (p <= 0) continue;
      const sx = cx + rx * p * S, sY = cyy + y * p * S;
      const r = Math.max(0.7, sizeNow[i] * p * S * 0.62);
      ctx.fillRect(sx - r, sY - r, r * 2, r * 2);
    }
  }
  drawSparks();
  requestAnimationFrame(frame);
}

// ---------- loading / UI ----------
function loadImage(src) {
  statusEl.className = ""; statusEl.textContent = "Loading photo…"; startBtn.disabled = true;
  const img = new Image();
  img.onload = () => {
    try {
      photoImage = img;
      buildPhoto(img);
      statusEl.textContent = "Photo ready ✔  — press Start";
      startBtn.disabled = false;
    } catch (e) {
      statusEl.className = "err";
      statusEl.textContent = "Browser blocked reading the photo (opened as a file). Run  python run.py  — or use the “Choose photo” button.";
    }
  };
  img.onerror = () => {
    statusEl.className = "err";
    statusEl.textContent = "Photo not found. Put your picture at  assets/photo.jpg  or use “Choose photo”.";
  };
  img.src = src;
}
document.getElementById("photoInput").addEventListener("change", e => {
  const f = e.target.files[0]; if (f) loadImage(URL.createObjectURL(f));
});
document.getElementById("audioInput").addEventListener("change", e => {
  const f = e.target.files[0]; if (f) { setAudio(URL.createObjectURL(f)); statusEl.className = ""; statusEl.textContent = "Music loaded: " + f.name; }
});
nameInput.addEventListener("input", () => {
  C.name = nameInput.value.trim();
  if (photoReady) statusEl.textContent = "Your name will appear when you start the show.";
});
startBtn.addEventListener("click", start);
window.addEventListener("keydown", e => {
  if (e.key === "r" || e.key === "R") { if (photoReady) start(); }
  if (e.key === "f" || e.key === "F") { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
});

resize(); initParticles(); setAudio(C.audio);
if (C.photo) loadImage(C.photo);
else statusEl.textContent = "Choose a photo to start.";
})();
