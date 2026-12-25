import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];
const page = await browser.newPage();
page.on('pageerror', error => errors.push(error.message));
page.on('console', msg => { if (msg.type() === 'error' && !msg.text().includes('fonts.googleapis')) errors.push(msg.text()); });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const snapshot = () => page.evaluate(() => window.__mathblock.snapshot());
const teleport = (x, y, z) => page.evaluate((x, y, z) => window.__mathblock.teleport(x, y, z), x, y, z);
async function walkThrough(x, z, targetStage) {
  await teleport(x, 0, z + 0.6);
  await page.keyboard.down('KeyW');
  try { await page.waitForFunction(stage => window.__mathblock.snapshot().stage === stage, { timeout: 15000 }, targetStage); }
  finally { await page.keyboard.up('KeyW'); }
}
try {
  await mkdir(new URL('./screenshots/', import.meta.url), { recursive: true });
  await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:4173/?test=1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__mathblock && document.getElementById('loading').classList.contains('hidden'));
  await sleep(1800);
  const initial = await snapshot();
  assert.ok(initial.renderedFrames > 2, 'The 3D scene renders');
  assert.ok(initial.nature.birds > 0 && initial.nature.butterflies > 0, 'Birds and butterflies are present');
  assert.ok(initial.nature.waterfalls > 0 && initial.nature.ponds > 0, 'Waterfalls and ponds are present');
  assert.ok(initial.nature.treesAndFlowers > 20 && initial.nature.flags > 0, 'Moving foliage and flags are present');
  assert.ok(initial.drawCalls > 180, 'Detailed 3D environment is drawn');
  console.log('PASS: Natural terrain, lighting, waterfalls, foliage, and wildlife render.');
  await page.screenshot({ path: new URL('./screenshots/01-beranda.png', import.meta.url).pathname.replace(/^\/(\w:)/, '$1') });
  const questions = await page.evaluate(() => ['easy', 'normal', 'hard'].flatMap(level => Array.from({ length: 100 }, (_, i) => ({ level, ...window.__mathblock.question(level, i % 8) }))));
  for (const q of questions) {
    const expression = q.text.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
    assert.match(expression, /^[0-9+*\/()\s-]+$/);
    assert.equal(Function(`return (${expression})`)(), q.answer, 'Question arithmetic is correct');
    assert.equal(new Set(q.options).size, 3, 'Three unique options');
    assert.ok(q.options.includes(q.answer), 'Correct answer is present');
  }
  console.log('PASS: 300 generated questions across three difficulty levels.');
  await page.click('[data-color="#24b8c7"]');
  await page.click('[data-level="normal"]');
  await page.click('#sound-btn');
  assert.equal((await snapshot()).audioMuted, true, 'Mute switch controls soundscape');
  await page.click('#sound-btn');
  await page.click('#play-btn');
  assert.equal((await snapshot()).difficulty, 'normal');
  const before = (await snapshot()).position[2];
  await page.keyboard.down('KeyW');
  try { await page.waitForFunction(z => window.__mathblock.snapshot().position[2] < z - 1, { timeout: 10000 }, before); }
  finally { await page.keyboard.up('KeyW'); }
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__mathblock.snapshot().position[1] > 0.2);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__mathblock.snapshot().position[2] < -8, { timeout: 20000 });
  await page.keyboard.up('KeyW');
  assert.equal((await snapshot()).lives, 3, 'First bridge can be crossed with normal movement');
  console.log('PASS: Start, difficulty selection, keyboard movement and jumping.');
  await page.click('#pause-btn');
  const pausedTime = (await snapshot()).elapsed; await sleep(400);
  assert.equal((await snapshot()).elapsed, pausedTime, 'Time freezes when paused');
  await page.click('#modal-primary');
  assert.equal((await snapshot()).mode, 'playing');
  let s = await snapshot();
  const wrongIndex = s.questions[0].options.findIndex(n => n !== s.questions[0].answer);
  await teleport([-7, 0, 7][wrongIndex], 0, -17.15);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__mathblock.snapshot().lives === 2, { timeout: 15000 });
  await page.keyboard.up('KeyW');
  assert.equal((await snapshot()).stage, 0, 'Wrong gate does not advance stage');
  console.log('PASS: Pause/resume and wrong-answer life/checkpoint behavior.');
  s = await snapshot();
  const correctIndex = s.questions[0].options.indexOf(s.questions[0].answer);
  await walkThrough([-7, 0, 7][correctIndex], -17.75, 1);
  assert.ok((await snapshot()).score >= 100);
  await teleport(0, 0, -43);
  await sleep(1000);
  await page.screenshot({ path: new URL('./screenshots/02-permainan.png', import.meta.url).pathname.replace(/^\/(\w:)/, '$1') });
  for (let i = 1; i < 8; i++) {
    s = await snapshot(); const index = s.questions[i].options.indexOf(s.questions[i].answer);
    await walkThrough([-7, 0, 7][index], -18 - i * 32 + 0.25, i + 1);
  }
  assert.equal((await snapshot()).stage, 8);
  await teleport(0, 0, -270);
  await page.waitForFunction(() => window.__mathblock.snapshot().mode === 'won');
  await sleep(500);
  await page.screenshot({ path: new URL('./screenshots/03-menang.png', import.meta.url).pathname.replace(/^\/(\w:)/, '$1') });
  assert.ok(await page.evaluate(() => Number(localStorage.getItem('mathblock-best')) > 0));
  console.log('PASS: All eight correct gates, victory, score and saved best.');
  await page.click('#modal-primary');
  assert.equal((await snapshot()).lives, 3, 'Restart restores lives');
  await teleport(40, -18.9, 15);
  await page.waitForFunction(() => window.__mathblock.snapshot().lives === 2, { timeout: 10000 });
  for (let targetLives = 1; targetLives >= 0; targetLives--) {
    await teleport(40, -18.9, 15);
    await page.waitForFunction(n => window.__mathblock.snapshot().lives === n, { timeout: 10000 }, targetLives);
  }
  assert.equal((await snapshot()).mode, 'over');
  console.log('PASS: Falling, respawn, game over and restart.');
  await page.click('#modal-secondary');
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await sleep(700);
  await page.screenshot({ path: new URL('./screenshots/04-ponsel.png', import.meta.url).pathname.replace(/^\/(\w:)/, '$1') });
  await page.click('#play-btn');
  assert.equal(await page.$eval('#touch-controls', el => getComputedStyle(el).display), 'flex');
  const touchBefore = (await snapshot()).position[2];
  const joystick = await page.$('#joystick');
  const joyBounds = await joystick.boundingBox();
  const joyX = joyBounds.x + joyBounds.width / 2, joyY = joyBounds.y + joyBounds.height / 2;
  await page.touchscreen.touchStart(joyX, joyY);
  await page.touchscreen.touchMove(joyX, joyY - 44);
  await sleep(700);
  await page.screenshot({ path: new URL('./screenshots/05-main-ponsel.png', import.meta.url).pathname.replace(/^\/(\w:)/, '$1') });
  assert.ok((await snapshot()).position[2] < touchBefore - 1, 'Analog joystick moves avatar');
  const knobAt = () => page.$eval('#joystick-knob', el => el.style.transform);
  const fullPush = await knobAt();
  await page.touchscreen.touchMove(joyX, joyY - 20);
  await sleep(120);
  const halfPush = await knobAt();
  assert.notEqual(halfPush, fullPush, 'Joystick reads partial tilt, not just on/off');
  assert.match(halfPush, /-20(\.0)?px/, `Knob follows finger offset (${halfPush})`);
  await page.touchscreen.touchEnd();
  await sleep(250);
  assert.match(await knobAt(), /^translate\(0px, ?0px\)$/, 'Knob returns to center on release');
  await sleep(600);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'No mobile horizontal overflow');
  console.log('PASS: Mobile layout and on-screen controls.');
  assert.deepEqual(errors, [], 'No browser runtime errors');
  console.log('ALL CHECKS PASSED. Screenshots saved in screenshots/.');
} finally {
  await browser.close();
}
