import * as THREE from 'https://esm.sh/three@0.180.0';
import { createNature } from './nature.js';
import { Soundscape } from './soundscape.js';

const $ = (id) => document.getElementById(id);
const TOTAL = 8;
const COLORS = [0x9f80f6, 0x68d5bf, 0xffc575, 0xf296ba, 0x76c5f0, 0xb5a0f4, 0x80cfac, 0xffb798];
const keys = new Set();
const joy = { x: 0, y: 0, pointer: null };
const state = { mode: 'lobby', difficulty: 'easy', score: 0, lives: 3, stage: 0, streak: 0, elapsed: 0, correct: 0, wrong: 0, questions: [], muted: false };
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch {
  $('loading').innerHTML = '<strong>Browser belum bisa menampilkan 3D.</strong><span>Aktifkan akselerasi grafis di pengaturan browser lalu muat ulang.</span>';
  throw new Error('WebGL tidak tersedia');
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.setClearColor(0xc3d9df);
$('world').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc3d9df, 65, 295);
const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 450);
scene.add(new THREE.HemisphereLight(0xc6e5ff, 0x54633b, 1.35));
const sunlight = new THREE.DirectionalLight(0xffdeb1, 2.8);
sunlight.position.set(24, 46, 18);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
Object.assign(sunlight.shadow.camera, { left: -43, right: 43, top: 40, bottom: -40, near: 1, far: 125 });
sunlight.shadow.bias = -0.0008;
sunlight.shadow.normalBias = 0.035;
sunlight.target.position.set(0, 0, -10);
scene.add(sunlight, sunlight.target);
const nature = createNature(scene, renderer);
const soundscape = new Soundscape();
const visualTime = { value: 0 };
const cube = new THREE.BoxGeometry(1, 1, 1);
const materialCache = new Map();
function material(color, extra = '') {
  const key = `${color}:${extra}`;
  if (!materialCache.has(key)) materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: extra === 'gold' ? 0.23 : 0.7, metalness: extra === 'gold' ? 0.72 : 0 }));
  return materialCache.get(key);
}
function box(parent, x, y, z, w, h, d, color, shadow = true) {
  const mesh = new THREE.Mesh(cube, material(color));
  mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
function label(text, { width = 512, height = 192, bg = '#ffffff', fg = '#68527e', font = 90, worldWidth = 5, worldHeight = 1.9 } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (bg) { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(0, 0, width, height, 24); ctx.fill(); }
  ctx.fillStyle = fg; ctx.font = `800 ${font}px Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2 + 4, width - 35);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(worldWidth, worldHeight), new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  mesh.userData.texture = texture; return mesh;
}
const surfaces = [];
const islands = [];
const coins = [];
const particles = [];
const scenery = new THREE.Group(); scene.add(scenery);
let seed = 37;
function random() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
function tree(parent, x, z, color, size = 1) {
  nature.tree(parent, x, z, color, size);
}
function flower(parent, x, z, color) {
  nature.flower(parent, x, z, color);
}
function island(z, color, width = 25, depth = 24) {
  const g = new THREE.Group(); g.position.z = z; scenery.add(g);
  nature.terrain(g, width, depth, color);
  surfaces.push({ x: 0, z, w: width, d: depth });
  return g;
}
function bridge(z1, z2, color) {
  const center = (z1 + z2) / 2, depth = Math.abs(z2 - z1) + 0.4;
  nature.bridge(scenery, z1, z2);
  surfaces.push({ x: 0, z: center, w: 5.4, d: depth });
}
function gate(parent, x, color) {
  const g = new THREE.Group(); g.position.set(x, 0, -2); parent.add(g);
  box(g, -2, 2.1, 0, 0.45, 4.4, 0.7, color);
  box(g, 2, 2.1, 0, 0.45, 4.4, 0.7, color);
  box(g, 0, 4.25, 0, 4.5, 0.5, 0.85, color);
  box(g, 0, 0.13, 0, 4.2, 0.15, 1.25, color);
  const glow = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7, roughness: 0.35, metalness: 0.45 });
  for (const side of [-1, 1]) {
    const line = new THREE.Mesh(cube, glow); line.position.set(side * 1.77, 2.1, 0.39); line.scale.set(0.07, 3.9, 0.045); g.add(line);
    box(g, side * 2, 0.35, 0, 0.72, 0.48, 1, 0x706e67).material = nature.mats.stone;
    box(g, side * 2, 3.9, 0, 0.58, 0.14, 0.85, 0xd4ad62).material = nature.mats.gold;
  }
  const portalMat = new THREE.ShaderMaterial({
    uniforms: { uTime: visualTime, tint: { value: new THREE.Color(color) }, uOpacity: { value: 0.15 } },
    transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;uniform float uTime;uniform float uOpacity;uniform vec3 tint;
      void main(){vec2 p=vUv-.5;float edge=pow(abs(p.x)*2.,7.)+pow(abs(p.y)*2.,9.);float wave=sin(vUv.y*35.-uTime*2.8+sin(vUv.x*19.+uTime)*1.5)*.5+.5;
      float ring=pow(sin(length(p)*29.-uTime*2.)*.5+.5,10.);gl_FragColor=vec4(tint+vec3(.16)*wave,(edge*.7+wave*.19+ring*.14+.13)*uOpacity*2.6);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.8), portalMat);
  panel.position.y = 2.1; g.add(panel);
  const answer = label('?', { worldWidth: 2.9, worldHeight: 1.6, font: 110 });
  answer.position.set(0, 4.5, 0.5); g.add(answer);
  return { group: g, panel, answer, x, color, open: false };
}
const startIsland = island(15, 0xb4a0eb, 28, 28);
tree(startIsland, -10, -7, 0xb49aeb, 1.15);
tree(startIsland, 10, -6, 0x95d7c4, 0.85);
tree(startIsland, -10, 8, 0xd7a6df, 0.8);
nature.pond(startIsland, 28, 28);
nature.flag(startIsland, -11.8, -10, 0xa284e5);
nature.guide(startIsland, -4.5, 0, 'Selamat datang!', 0xdcac59);
for (const x of [-8, 8]) for (let z = -8; z <= 6; z += 4) flower(startIsland, x, z, x < 0 ? 0xf5c1d6 : 0xffd396);
const startText = label('LET’S GO!', { worldWidth: 5.8, worldHeight: 1.4, fg: '#f0e9d2', bg: null, font: 68 });
startText.rotation.x = -Math.PI / 2; startText.position.set(0, 0.11, 20); scenery.add(startText);
const welcome = label('✦  SKY ISLANDS  ✦', { width: 1024, font: 73, worldWidth: 10, worldHeight: 1.8, fg: '#ffffff', bg: '#a082d9' });
welcome.position.set(0, 6.3, 5); scenery.add(welcome);
box(scenery, -5.3, 3, 4.8, 0.3, 6, 0.3, 0xb39ad4);
box(scenery, 5.3, 3, 4.8, 0.3, 6, 0.3, 0xb39ad4);
bridge(1, -6, 0xb59ae8);
for (let i = 0; i < TOTAL; i++) {
  const z = -18 - i * 32;
  const group = island(z, COLORS[i]);
  nature.flag(group, -11.5, 8.5, COLORS[i]);
  if (i % 3 === 0) nature.pond(group, 25, 24);
  if (i === 0 || i === 3 || i === 6) nature.guide(group, -10.3, 4.5, ['Kamu pasti bisa!', '', '', 'Terus semangat!', '', '', 'Sedikit lagi!'][i], i === 3 ? 0x679cab : 0xdfa251);
  tree(group, -10, -7, COLORS[i], 0.8 + random() * 0.25);
  tree(group, 10, 7, i % 2 ? 0xc5a2e6 : 0x9bdcc5, 0.8);
  for (let j = 0; j < 6; j++) flower(group, (j % 2 ? 1 : -1) * (9 + random() * 1.7), random() * 17 - 8, j % 2 ? 0xffd894 : 0xf8a9c9);
  // A low wall guides the player into one of the three answer portals.
  for (const x of [-11.4, -3.5, 3.5, 11.4]) box(group, x, 0.45, -2, Math.abs(x) > 10 ? 2.1 : 2.5, 0.9, 0.7, COLORS[i]).material = nature.mats.stone;
  const gates = [-7, 0, 7].map((x, j) => gate(group, x, [0xa184ed, 0x67cdbb, 0xf1b978][j]));
  const sign = label(`PULAU ${String(i + 1).padStart(2, '0')}`, { fg: '#fff4ce', bg: null, font: 64, worldWidth: 5, worldHeight: 1.2 });
  sign.rotation.x = -Math.PI / 2; sign.position.set(0, 0.12, 7); group.add(sign);
  islands.push({ group, z, gates, solved: false });
  bridge(z - 12, z - 20, COLORS[i]);
  for (const offset of [8, 10.4]) {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), material(0xffce63, 'gold'));
    mesh.position.set(0, 1.4, z - offset); mesh.castShadow = true; scenery.add(mesh);
    coins.push({ mesh, base: 1.4, taken: false });
  }
}
const finishZ = -18 - TOTAL * 32;
const finishIsland = island(finishZ, 0xffd989);
tree(finishIsland, -9, 3, 0xc3a0eb); tree(finishIsland, 9, 3, 0x99ddc3);
box(finishIsland, 0, 0.45, 0, 6.8, 0.9, 5.6, 0xb59ae4);
box(finishIsland, 0, 1.05, 0, 5, 0.35, 4.2, 0xd9bdf8);
const trophy = new THREE.Group(); trophy.position.set(0, 1.3, finishZ); scenery.add(trophy);
box(trophy, 0, 0.2, 0, 2.6, 0.4, 2.2, 0xf3b943);
box(trophy, 0, 1, 0, 0.6, 1.3, 0.6, 0xfbc95b);
box(trophy, 0, 2, 0, 2.8, 1.6, 1.9, 0xffd56d);
box(trophy, 0, 3, 0, 3.5, 0.6, 2.3, 0xffdc85);
for (const x of [-2, 2]) { box(trophy, x, 2.3, 0, 0.45, 1.7, 0.5, 0xfbc95b); box(trophy, x * 0.85, 1.5, 0, 0.9, 0.4, 0.5, 0xfbc95b); }
const finishSign = label('KAMU JUARANYA!', { font: 60, worldWidth: 8, worldHeight: 1.6, fg: '#9f6e32', bg: '#fff5d8' });
finishSign.position.set(0, 7, finishZ - 2); scenery.add(finishSign);

for (let i = 0; i < 14; i++) {
  const group = new THREE.Group();
  const side = i % 2 ? 1 : -1;
  group.position.set(side * (30 + random() * 24), -4 - random() * 9, 20 - i * 23);
  const size = 3 + random() * 4;
  const top = box(group, 0, -0.35, 0, size, 0.7, size, COLORS[i % 8]); top.material = [nature.mats.dirt, nature.mats.dirt, nature.mats.grass, nature.mats.dirt, nature.mats.dirt, nature.mats.dirt];
  const base = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.66, size * 0.17, size * 0.8, 4), nature.mats.rock); base.rotation.y = Math.PI / 4; base.position.y = -size * 0.4 - 0.6; group.add(base);
  tree(group, 0, 0, COLORS[(i + 1) % 8], 0.6); scene.add(group);
}

const player = new THREE.Group(); scene.add(player);
const bodyMat = material('#8354ff');
function bodyBox(x, y, z, w, h, d, mat) {
  const mesh = new THREE.Mesh(cube, mat); mesh.position.set(x, y, z); mesh.scale.set(w, h, d); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
const skin = material(0xffdcad), pants = material(0x555078), shoe = material(0xfffaff);
const torso = bodyBox(0, 1.56, 0, 1.12, 1.1, 0.65, bodyMat); player.add(torso);
const head = bodyBox(0, 2.5, 0, 0.9, 0.88, 0.85, skin); player.add(head);
const eyes = [];
// The avatar faces local +Z; the camera sees its face in the lobby.
for (const x of [-0.19, 0.19]) {
  const eye = bodyBox(x, 2.55, 0.434, 0.09, 0.12, 0.025, material(0x55495c)); player.add(eye); eyes.push(eye);
}
box(player, 0, 1.63, -.48, .82, .9, .35, 0x936b44);
for (const side of [-1, 1]) box(player, side * .36, 1.68, .34, .09, .93, .04, 0xcab17b);
player.add(bodyBox(0, 2.3, 0.44, 0.24, 0.055, 0.025, material(0xa96767)));
box(player, 0, 2.97, 0, 1, 0.17, 0.94, 0x66517e);
box(player, 0, 2.93, 0.38, 1.08, 0.12, 0.48, 0x66517e);
const shirtMark = label('+', { width: 128, height: 128, bg: null, fg: '#ffffff', font: 118, worldWidth: 0.42, worldHeight: 0.42 });
shirtMark.position.set(0, 1.62, 0.331); player.add(shirtMark);
const arms = [], legs = [];
for (const side of [-1, 1]) {
  const arm = new THREE.Group(); arm.position.set(side * 0.79, 1.98, 0);
  arm.add(bodyBox(0, -0.27, 0, 0.42, 0.58, 0.58, bodyMat));
  arm.add(bodyBox(0, -0.72, 0, 0.42, 0.37, 0.56, skin)); player.add(arm); arms.push(arm);
  const leg = new THREE.Group(); leg.position.set(side * 0.29, 1.05, 0);
  leg.add(bodyBox(0, -0.4, 0, 0.47, 0.78, 0.58, pants));
  leg.add(bodyBox(0, -0.91, 0.06, 0.5, 0.25, 0.72, shoe)); player.add(leg); legs.push(leg);
}
const playerPos = new THREE.Vector3(0, 0, 17);
let verticalVelocity = 0, grounded = true, cameraYaw = 0, cameraPitch = 0.43, walk = 0, jumpBuffer = 0;
let wrongCooldown = 0, toastTimeout, drag = null, lastTime = 0;
let moving = false, visualBob = 0, landingSquash = 0;
let modalAction = () => {}, secondaryAction = () => {}, best = 0;
try { best = Number(localStorage.getItem('mathblock-best')) || 0; } catch {}
if (best) $('best-label').textContent = `Rekor terbaikmu: ${best.toLocaleString('id-ID')} poin. Bisa lebih tinggi?`;

function sound(notes, duration = 0.13, type = 'sine') {
  soundscape.notes(notes, duration, type);
}
function toast(text, kind = '') {
  clearTimeout(toastTimeout); $('toast').textContent = text; $('toast').className = `visible ${kind}`;
  toastTimeout = setTimeout(() => $('toast').className = '', 2700);
}
const randint = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
function makeQuestion(level, index) {
  let a, b, c, answer, text;
  if (level === 'easy') {
    a = randint(3 + index, 14 + index * 3); b = randint(2, 12 + index);
    if (index % 3 === 1) { if (b > a) [a, b] = [b, a]; answer = a - b; text = `${a} − ${b}`; }
    else { answer = a + b; text = `${a} + ${b}`; }
  } else if (level === 'normal') {
    const op = index % 4; a = randint(3, 12); b = randint(2, 10);
    if (op === 0) { answer = a * b; text = `${a} × ${b}`; }
    if (op === 1) { answer = a; text = `${a * b} ÷ ${b}`; }
    if (op === 2) { a *= 3; answer = a + b; text = `${a} + ${b}`; }
    if (op === 3) { a += b + 10; answer = a - b; text = `${a} − ${b}`; }
  } else {
    a = randint(3, 12); b = randint(2, 9); c = randint(3, 20);
    if (index % 3 === 0) { answer = a * b + c; text = `${a} × ${b} + ${c}`; }
    else if (index % 3 === 1) { answer = a + c; text = `${a * b} ÷ ${b} + ${c}`; }
    else { answer = (a + b) * c; text = `(${a} + ${b}) × ${c}`; }
  }
  const options = new Set([answer]);
  while (options.size < 3) { const n = Math.max(0, answer + randint(-Math.max(5, Math.round(answer * 0.25)), Math.max(6, Math.round(answer * 0.25)))); options.add(n); }
  const shuffled = [...options];
  for (let i = shuffled.length - 1; i > 0; i--) { const j = randint(0, i); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
  return { text, answer, options: shuffled };
}
function updateGateLabels() {
  islands.forEach((isle, i) => {
    isle.solved = false;
    isle.gates.forEach((gate, j) => {
      gate.open = false; gate.panel.material.opacity = 0.15;
      gate.group.remove(gate.answer); gate.answer.userData.texture.dispose(); gate.answer.material.dispose(); gate.answer.geometry.dispose();
      gate.answer = label(String(state.questions[i].options[j]), { worldWidth: 2.9, worldHeight: 1.6, font: 110 });
      gate.answer.position.set(0, 4.5, 0.5); gate.group.add(gate.answer);
    });
  });
}
function formatTime(seconds) { return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
function updateHUD() {
  $('score').textContent = state.score.toLocaleString('id-ID');
  $('timer').textContent = formatTime(state.elapsed);
  $('hearts').textContent = '♥ '.repeat(state.lives).trim() + ' ♡'.repeat(3 - state.lives);
  $('hearts').setAttribute('aria-label', `${state.lives} nyawa`);
  $('island-label').textContent = state.stage < TOTAL ? `PULAU ${String(state.stage + 1).padStart(2, '0')} / 08` : 'GARIS FINIS';
  $('question').textContent = state.stage < TOTAL ? `${state.questions[state.stage].text} = ?` : 'Raih pialamu!';
  $('question-hint').textContent = state.stage < TOTAL ? (state.difficulty === 'hard' ? 'Ingat urutan operasi. Pilih gerbang jawabanmu!' : 'Masuki gerbang dengan jawaban yang benar.') : 'Ikuti jembatan terakhir menuju piala emas.';
  $('streak').textContent = state.streak > 1 ? `🔥 ${state.streak} BERUNTUN` : 'KAMU PASTI BISA!';
  $('progress').style.width = `${state.stage / TOTAL * 100}%`;
  $('journey-dots').innerHTML = Array.from({ length: TOTAL }, (_, i) => `<i class="${i < state.stage ? 'done' : i === state.stage ? 'active' : ''}"></i>`).join('');
}
function checkpoint() {
  playerPos.set(0, 0.1, state.stage === 0 ? 15 : islands[Math.min(state.stage - 1, TOTAL - 1)].z - 7);
  verticalVelocity = 0; grounded = true; cameraYaw = 0;
  visualBob = 0; landingSquash = 0; moving = false;
}
function startGame() {
  Object.assign(state, { mode: 'playing', score: 0, lives: 3, stage: 0, streak: 0, elapsed: 0, correct: 0, wrong: 0 });
  state.questions = Array.from({ length: TOTAL }, (_, i) => makeQuestion(state.difficulty, i));
  updateGateLabels(); keys.clear(); resetJoystick(); checkpoint(); cameraPitch = 0.43; wrongCooldown = 0; jumpBuffer = 0;
  for (const coin of coins) { coin.taken = false; coin.mesh.visible = true; }
  player.scale.setScalar(1); $('lobby').classList.add('hidden'); $('footer').classList.add('hidden');
  $('hud').classList.remove('hidden'); $('modal').classList.add('hidden'); document.body.classList.add('playing');
  updateHUD(); sound([392, 523, 659]); toast('✦ Ayo! Ikuti jembatan menuju pulau pertama.');
}
function goHome() {
  state.mode = 'lobby'; keys.clear(); resetJoystick(); $('modal').classList.add('hidden'); $('hud').classList.add('hidden');
  $('lobby').classList.remove('hidden'); $('footer').classList.remove('hidden'); document.body.classList.remove('playing');
  $('toast').className = ''; clearTimeout(toastTimeout);
  if (best) $('best-label').textContent = `Rekor terbaikmu: ${best.toLocaleString('id-ID')} poin. Bisa lebih tinggi?`;
}
function showModal({ symbol = '✦', eyebrow = 'TARIK NAPAS SEBENTAR', title, text, primary, secondary = 'Kembali ke beranda', action, back = goHome, results = '' }) {
  keys.clear(); resetJoystick(); $('modal-symbol').textContent = symbol; $('modal-eyebrow').textContent = eyebrow;
  $('modal-title').textContent = title; $('modal-text').innerHTML = text; $('modal-primary').innerHTML = `${primary} <span>→</span>`;
  $('modal-secondary').textContent = secondary; $('result-stats').innerHTML = results;
  modalAction = action; secondaryAction = back; $('modal').classList.remove('hidden');
}
function resume() { $('modal').classList.add('hidden'); state.mode = 'playing'; keys.clear(); }
function pause() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused'; showModal({ symbol: 'Ⅱ', title: 'Istirahat dulu?', text: 'Pulau-pulaunya tetap di sini. Lanjutkan saat kamu siap!', primary: 'Lanjut bermain', action: resume });
}
function help() {
  if (state.mode === 'over' || state.mode === 'won') return;
  const wasPlaying = state.mode === 'playing' || state.mode === 'paused'; if (wasPlaying) state.mode = 'paused';
  showModal({ symbol: '💡', eyebrow: 'CARA BERMAIN', title: 'Siap jadi jagoan?', text: '<b>W A S D / tombol panah</b> untuk bergerak (di HP: geser joystick kiri).<br><b>Spasi</b> untuk melompat. Seret layar untuk kamera.<br>Di setiap pulau, hitung soal lalu masuki gerbang jawabannya. Ambil kristal untuk bonus!<br><br>Jawaban salah atau jatuh mengurangi satu nyawa. Ada 8 pulau dan satu piala menantimu.', primary: wasPlaying ? 'Kembali bermain' : 'Mengerti, ayo!', secondary: 'Tutup', action: wasPlaying ? resume : () => $('modal').classList.add('hidden'), back: wasPlaying ? resume : () => $('modal').classList.add('hidden') });
}
function burst(pos, color = 0xb697ff, amount = 24) {
  for (let i = 0; i < amount; i++) {
    const mesh = new THREE.Mesh(cube, material(i % 3 === 0 ? 0xffd86c : color)); mesh.scale.setScalar(0.13 + Math.random() * 0.15);
    mesh.position.copy(pos); mesh.position.y += 1.3; scene.add(mesh);
    particles.push({ mesh, life: 1.4, velocity: new THREE.Vector3((Math.random() - 0.5) * 7, 3 + Math.random() * 6, (Math.random() - 0.5) * 7) });
  }
}
function loseLife(message) {
  if (wrongCooldown > 0 || state.mode !== 'playing') return;
  state.lives--; state.streak = 0; wrongCooldown = 1.6; sound([220, 165], 0.18, 'triangle');
  updateHUD();
  if (state.lives <= 0) {
    state.mode = 'over';
    showModal({ symbol: '🌱', eyebrow: 'SETIAP PERCOBAAN BIKIN MAKIN JAGO', title: 'Coba sekali lagi!', text: `Kamu berhasil melewati <b>${state.stage} pulau</b> dan mengumpulkan <b>${state.score} poin</b>. Ayo mulai petualangan baru!`, primary: 'Coba lagi', action: startGame });
  } else { checkpoint(); toast(message, 'bad'); }
}
function chooseGate(isle, gateIndex) {
  if (wrongCooldown > 0 || isle.solved) return;
  const q = state.questions[state.stage];
  if (q.options[gateIndex] === q.answer) {
    isle.solved = true; isle.gates[gateIndex].open = true;
    state.correct++; state.streak++;
    const earned = 100 + Math.min(state.streak - 1, 7) * 20; state.score += earned; state.stage++;
    burst(playerPos, 0x76ddba); sound([523, 659, 784], 0.11);
    toast(`✦ Benar! ${q.text} = ${q.answer}  ·  +${earned} poin`, 'good'); updateHUD();
  } else {
    state.wrong++; loseLife(`Belum tepat! ${q.text} = ${q.answer}. Coba gerbang lain!`);
  }
}
function win() {
  state.mode = 'won'; const bonus = state.lives * 75; state.score += bonus;
  if (state.score > best) { best = state.score; try { localStorage.setItem('mathblock-best', String(best)); } catch {} }
  updateHUD(); burst(playerPos, 0xfa8bbb, 70); sound([523, 659, 784, 1047, 784, 1047], 0.16);
  const accuracy = Math.round(state.correct / Math.max(1, state.correct + state.wrong) * 100);
  showModal({ symbol: '🏆', eyebrow: 'DELAPAN PULAU. SATU JUARA.', title: 'Otakmu luar biasa!', text: `Semua pulau berhasil kamu taklukkan!<br>Bonus sisa nyawa: <b>+${bonus} poin</b>.`, primary: 'Petualangan baru', action: startGame,
    results: `<div class="results"><div><strong>${state.score}</strong><small>TOTAL POIN</small></div><div><strong>${formatTime(state.elapsed)}</strong><small>WAKTU</small></div><div><strong>${accuracy}%</strong><small>AKURASI</small></div></div>` });
}

function hasFloor(x, z) { return surfaces.some(s => Math.abs(x - s.x) < s.w / 2 + 0.22 && Math.abs(z - s.z) < s.d / 2 + 0.22); }
function physics(dt, time) {
  state.elapsed += dt; $('timer').textContent = formatTime(state.elapsed); wrongCooldown = Math.max(0, wrongCooldown - dt);
  const inputX = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) + joy.x;
  const inputZ = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')) - joy.y;
  const strength = Math.min(1, Math.hypot(inputX, inputZ));
  const move = new THREE.Vector3();
  if (strength > 0.001) move.set(inputX, 0, inputZ).normalize().multiplyScalar(strength).applyAxisAngle(THREE.Object3D.DEFAULT_UP, cameraYaw);
  moving = strength > 0.01;
  const speed = keys.has('ShiftLeft') ? 12 : 9;
  const previous = playerPos.clone();
  playerPos.addScaledVector(move, speed * dt);
  // Unanswered checkpoints stay closed even when jumping or approaching from the side.
  if (state.stage < TOTAL) {
    const isle = islands[state.stage], plane = isle.z + 0.25;
    if (playerPos.z < plane && previous.z >= plane - 0.25) {
      const selected = isle.gates.findIndex(g => Math.abs(playerPos.x - g.x) < 1.75);
      playerPos.z = plane;
      if (selected >= 0 && Math.abs(playerPos.x) < 11 && playerPos.y < 3.4) chooseGate(isle, selected);
    } else if (playerPos.z < plane && !isle.solved) playerPos.z = plane;
  }
  if (state.mode !== 'playing') return;
  if ((keys.has('Space') || jumpBuffer > 0) && grounded) { verticalVelocity = 10; grounded = false; keys.delete('Space'); jumpBuffer = 0; sound([310], 0.09, 'triangle'); }
  jumpBuffer = Math.max(0, jumpBuffer - dt);
  verticalVelocity -= 25 * dt;
  playerPos.y += verticalVelocity * dt;
  const floor = hasFloor(playerPos.x, playerPos.z);
  if (floor && playerPos.y <= 0 && previous.y >= -0.35 && verticalVelocity <= 0) {
    if (!grounded && verticalVelocity < -4) { landingSquash = .13; soundscape.footstep(false, true); }
    playerPos.y = 0; verticalVelocity = 0; grounded = true;
  }
  else if (!floor) grounded = false;
  if (playerPos.y < -19) loseLife('Ups, jatuh! Kamu kembali ke checkpoint.');
  if (move.lengthSq() > 0) {
    const targetAngle = Math.atan2(move.x, move.z);
    player.rotation.y += Math.atan2(Math.sin(targetAngle - player.rotation.y), Math.cos(targetAngle - player.rotation.y)) * Math.min(dt * 16, 1);
    walk += dt * 12;
  } else walk += dt * 3;
  const swing = move.lengthSq() > 0 && grounded ? Math.sin(walk) * 0.65 : Math.sin(time * 2) * 0.035;
  arms[0].rotation.x = swing; arms[1].rotation.x = -swing; legs[0].rotation.x = -swing; legs[1].rotation.x = swing;
  arms[0].rotation.z = grounded ? .04 : -.5; arms[1].rotation.z = grounded ? -.04 : .5;
  if (!grounded) { legs[0].rotation.x = -.25; legs[1].rotation.x = .3; }
  visualBob = moving && grounded ? Math.abs(Math.sin(walk)) * .075 : Math.sin(time * 2) * .014;
  landingSquash = Math.max(0, landingSquash - dt * .8);
  player.scale.set(1 + landingSquash * .45, 1 - landingSquash, 1 + landingSquash * .45);
  for (const coin of coins) {
    if (!coin.taken && coin.mesh.position.distanceTo(new THREE.Vector3(playerPos.x, playerPos.y + 1.2, playerPos.z)) < 1.35) {
      coin.taken = true; coin.mesh.visible = false; state.score += 15; $('score').textContent = state.score.toLocaleString('id-ID'); sound([880, 1174], 0.065);
    }
  }
  if (state.stage === TOTAL && playerPos.z < finishZ + 7 && Math.abs(playerPos.x) < 10 && playerPos.y > -1) win();
}

const targetCamera = new THREE.Vector3(), lookTarget = new THREE.Vector3();
function updateCamera(dt, time) {
  if (state.mode === 'lobby') {
    const mobile = innerWidth < 801;
    player.visible = true;
    sunlight.position.set(-34, 24, -53); sunlight.target.position.set(0, 0, 0);
    player.position.set(6, Math.sin(time * 2) * .025, 13); player.rotation.y = 0.4; player.scale.setScalar(1.65);
    arms[0].rotation.z = .04;
    arms[0].rotation.x = Math.sin(time * 2) * 0.09; arms[1].rotation.z = -0.12 + Math.sin(time * 2) * 0.06;
    legs.forEach(l => l.rotation.x = 0);
    targetCamera.set(mobile ? 39 : 41, mobile ? 43 : 33, mobile ? 54 : 53);
    lookTarget.set(mobile ? 1 : -14, mobile ? -5 : -1, mobile ? -17 : -19);
    camera.position.lerp(targetCamera, Math.min(1, dt * 5)); camera.lookAt(lookTarget);
  } else {
    player.position.copy(playerPos);
    player.position.y += visualBob;
    if (wrongCooldown > 0) player.visible = Math.sin(time * 22) > -0.4; else player.visible = true;
    const mobile = innerWidth < 801, distance = mobile ? 22 : 17, pitch = cameraPitch + (mobile ? 0.19 : 0);
    targetCamera.set(playerPos.x + Math.sin(cameraYaw) * distance, playerPos.y + 3 + Math.sin(pitch) * distance, playerPos.z + Math.cos(cameraYaw) * distance);
    camera.position.lerp(targetCamera, 1 - Math.exp(-dt * 7));
    lookTarget.set(playerPos.x, playerPos.y + 1.2, playerPos.z - (mobile ? 5 : 3)); camera.lookAt(lookTarget);
    sunlight.position.set(playerPos.x - 34, 24, playerPos.z - 65); sunlight.target.position.set(playerPos.x, 0, playerPos.z - 12);
  }
}
camera.position.set(41, 33, 53);
function frame(ms) {
  requestAnimationFrame(frame);
  const time = ms / 1000, dt = Math.min((ms - (lastTime || ms)) / 1000, 0.045); lastTime = ms;
  if (state.mode === 'playing') physics(dt, time);
  updateCamera(dt, time);
  visualTime.value = time;
  nature.update(dt, time, camera, player.position);
  const waterDistance = Math.min(...nature.waterfalls.map(p => p.distanceTo(player.position)));
  const wood = surfaces.some(s => s.w === 5.4 && Math.abs(playerPos.z - s.z) < s.d / 2);
  soundscape.update(dt, time, { mode: state.mode, moving, grounded, wood, waterDistance });
  for (const eye of eyes) eye.scale.y = time % 4.7 < .13 ? .018 : .12;
  for (const coin of coins) { coin.mesh.rotation.y = time * 1.9; coin.mesh.position.y = coin.base + Math.sin(time * 2.8 + coin.mesh.position.z) * 0.18; }
  for (const isle of islands) for (const gate of isle.gates) {
    gate.group.visible = !(state.mode !== 'lobby' && isle.solved && playerPos.z < isle.z - 4);
    if (gate.open) gate.panel.material.opacity = Math.max(0, gate.panel.material.opacity - dt * 0.8);
    gate.panel.material.uniforms.uOpacity.value = gate.panel.material.opacity;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt; p.velocity.y -= 12 * dt; p.mesh.position.addScaledVector(p.velocity, dt); p.mesh.rotation.x += dt * 3; p.mesh.rotation.z += dt * 4;
    p.mesh.scale.multiplyScalar(Math.max(0.9, 1 - dt * 0.6));
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

$('play-btn').addEventListener('click', startGame);
$('pause-btn').addEventListener('click', pause);
$('help-btn').addEventListener('click', help);
$('modal-primary').addEventListener('click', () => modalAction());
$('modal-secondary').addEventListener('click', () => secondaryAction());
$('respawn-btn').addEventListener('click', () => { if (state.mode === 'playing') { checkpoint(); toast('↻ Kembali ke checkpoint.'); } });
$('sound-btn').addEventListener('click', () => {
  state.muted = !state.muted; $('sound-btn').textContent = state.muted ? '♪̸' : '♫';
  soundscape.setMuted(state.muted);
  $('sound-btn').setAttribute('aria-label', state.muted ? 'Aktifkan suara' : 'Nonaktifkan suara');
  $('sound-btn').setAttribute('aria-pressed', String(state.muted));
  if (!state.muted) sound([659, 784]);
});
document.querySelectorAll('#difficulty button').forEach(button => button.addEventListener('click', () => {
  state.difficulty = button.dataset.level; document.querySelectorAll('#difficulty button').forEach(b => b.classList.toggle('selected', b === button)); sound([440], 0.06);
}));
document.querySelectorAll('#colors button').forEach(button => button.addEventListener('click', () => {
  bodyMat.color.set(button.dataset.color); document.querySelectorAll('#colors button').forEach(b => b.classList.toggle('selected', b === button)); sound([540], 0.06);
}));
window.addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape') { if (state.mode === 'playing') pause(); else if (state.mode === 'paused') resume(); return; }
  if (state.mode === 'playing') { keys.add(e.code); if (e.code === 'Space') jumpBuffer = 0.2; }
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); resetJoystick(); if (state.mode === 'playing') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state.mode === 'playing') pause(); });
renderer.domElement.addEventListener('pointerdown', e => {
  if (state.mode !== 'playing') return;
  drag = { x: e.clientX, y: e.clientY }; renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag || state.mode !== 'playing') return;
  cameraYaw -= (e.clientX - drag.x) * 0.005; cameraPitch = THREE.MathUtils.clamp(cameraPitch + (e.clientY - drag.y) * 0.004, 0.16, 0.95);
  drag = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointerup', () => drag = null);
renderer.domElement.addEventListener('pointercancel', () => drag = null);
const joystickEl = $('joystick'), joyKnob = $('joystick-knob');
let joyMax = 34;
function setJoystick(clientX, clientY) {
  const rect = joystickEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  let dx = clientX - cx, dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > joyMax) { dx = dx / dist * joyMax; dy = dy / dist * joyMax; }
  const dead = joyMax * 0.16;
  if (dist < dead) { joy.x = 0; joy.y = 0; }
  else {
    const scaled = Math.min(1, (dist - dead) / (joyMax - dead));
    joy.x = dx / joyMax * scaled; joy.y = -dy / joyMax * scaled;
  }
  joyKnob.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
}
function resetJoystick() {
  joy.x = 0; joy.y = 0; joy.pointer = null;
  joyKnob.style.transform = 'translate(0px,0px)';
}
joystickEl.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (state.mode !== 'playing') return;
  const rect = joystickEl.getBoundingClientRect();
  joyMax = rect.width * 0.34; joy.pointer = e.pointerId;
  joystickEl.setPointerCapture(e.pointerId); setJoystick(e.clientX, e.clientY);
});
joystickEl.addEventListener('pointermove', e => { if (e.pointerId === joy.pointer) setJoystick(e.clientX, e.clientY); });
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) joystickEl.addEventListener(event, e => { if (e.pointerId === joy.pointer) resetJoystick(); });
joystickEl.addEventListener('contextmenu', e => e.preventDefault());
$('jump-btn').addEventListener('pointerdown', e => { e.preventDefault(); if (state.mode === 'playing') { keys.add('Space'); jumpBuffer = 0.2; } });
for (const event of ['pointerup', 'pointercancel']) $('jump-btn').addEventListener(event, () => keys.delete('Space'));
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); pause(); toast('Grafis terhenti. Muat ulang halaman untuk melanjutkan.', 'bad'); });

// A query-gated inspection surface is used by the local browser smoke test.
if (new URLSearchParams(location.search).has('test')) {
  window.__mathblock = {
    snapshot: () => ({ ...state, position: playerPos.toArray(), grounded, renderedFrames: renderer.info.render.frame, drawCalls: renderer.info.render.calls, nature: nature.stats(), audioMuted: soundscape.muted }),
    teleport: (x, y, z) => { playerPos.set(x, y, z); verticalVelocity = 0; grounded = y === 0; wrongCooldown = 0; },
    question: makeQuestion,
  };
}
state.questions = Array.from({ length: TOTAL }, (_, i) => makeQuestion('easy', i));
updateGateLabels();
document.fonts.ready.then(() => $('loading').classList.add('hidden'));
setTimeout(() => $('loading').classList.add('hidden'), 4500);
