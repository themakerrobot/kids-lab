const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
/* I21 그림 따라 그리고 색칠하기: 실제 앱에서 손가락처럼 그어 본다.
   - 따라 그리기: 그림마다 바른 순서로 조금 삐뚤게 따라가면 색칠 단계로 넘어가야 한다
   - 색칠: 첫 번째 닫힌 선 안쪽을 누르면 그 자리가 고른 색으로 칠해져야 한다
   - 혼자 그리기: 그린 뒤 "다 그렸어요"를 누르면 색칠 단계로 넘어가야 한다 */
let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function dense(st, d) {
  const pts = [];
  for (let i = 1; i < st.length; i++) { const a = st[i - 1], b = st[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / d)); for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  pts.push(st[st.length - 1]); return pts;
}
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], locale: 'ko-KR' });
  await ctx.addInitScript(() => { try { localStorage.removeItem('kidlab-sketch-mode'); } catch (e) {} });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const URL = 'http://127.0.0.1:8765/apps/draw/index.html';
  async function openPic(i) {
    await p.goto(URL); await p.waitForSelector('.kl-menu-item');
    const names = await p.$$eval('.kl-menu-item', e => e.map(x => x.textContent));
    await p.locator('.kl-menu-item').nth(names.findIndex(t => t.includes('따라 그리고 색칠하기'))).click();
    await p.waitForSelector('.tmpl button');
    /* 목록은 쉬운 것부터 다시 정렬되므로 순서가 아니라 이름으로 찾는다 ('달'과 '달팽이'처럼 겹치지 않게 정확히) */
    const name = await p.evaluate((i) => window.KidSketch.pics[i].n, i);
    await p.locator('.tmpl button').filter({ has: p.locator('small', { hasText: new RegExp('^' + name + '( ✔)?$') }) }).first().click();
    await p.waitForSelector('.sheet canvas.ink'); await p.waitForTimeout(250);
    await p.locator('.bar button:has-text("지우기")').click();
  }
  async function info(i) {
    return p.evaluate((i) => { const s = document.querySelector('.sheet').getBoundingClientRect(); return { box: { x: s.left, y: s.top, w: s.width, h: s.height }, S: window.KidSketch.pics[i].s, n: window.KidSketch.pics[i].n }; }, i);
  }
  async function draw(box, strokes) {
    for (const st of strokes) {
      const at = q => [box.x + box.w * q[0] / 100, box.y + box.h * q[1] / 100];
      let q = at(st[0]); await p.mouse.move(q[0], q[1]); await p.mouse.down();
      for (let k = 1; k < st.length; k++) { q = at(st[k]); await p.mouse.move(q[0], q[1]); }
      await p.mouse.up();
    }
  }
  /* 첫 번째 닫힌 획의 안쪽 점: 점들의 평균과 시작점 사이 (가운데를 가로지르는 선을 피한다) */
  function inside(st) { let x = 0, y = 0; st.forEach(q => { x += q[0]; y += q[1]; }); x /= st.length; y /= st.length; return [x * 0.6 + st[0][0] * 0.4, y * 0.6 + st[0][1] * 0.4]; }
  const state = () => p.evaluate(() => window.__sketchState && window.__sketchState());
  const pixelAt = (q) => p.evaluate((q) => { const c = document.querySelector('.sheet canvas.paint'); const d = c.getContext('2d').getImageData(Math.floor(q[0] / 100 * c.width), Math.floor(q[1] / 100 * c.height), 1, 1).data; return [d[0], d[1], d[2]]; }, q);

  const n = await p.goto(URL).then(() => p.evaluate(() => window.KidSketch.pics.length));
  let drawOk = 0, fillOk = 0; const fails = [];
  for (let i = 0; i < n; i++) {
    await openPic(i);
    const inf = await info(i);
    const ang = rnd() * 6.28, dx = Math.cos(ang) * 4, dy = Math.sin(ang) * 4;
    await draw(inf.box, inf.S.map(st => dense(st, 2.5).map(q => [q[0] + dx + (rnd() * 2 - 1) * 2, q[1] + dy + (rnd() * 2 - 1) * 2])));
    const s = await state();
    if (s && s.phase === 'color') drawOk++; else { fails.push(inf.n + ' 그리기 안 끝남 (획 ' + (s && s.stroke + 1) + '/' + (s && s.strokes) + ')'); continue; }
    /* 닫힌 칸 찾기: 그림 안쪽 점을 차례로 눌러 보고, 바깥(모서리)까지 칠해지면 되돌리고 다음 점을 누른다 */
    const sbox = (await info(i)).box;   /* 색칠 단계로 넘어가며 색 단추가 생겨 판 크기가 바뀐다 */
    const cands = [inside(inf.S[0])];
    for (let yy = 20; yy <= 80; yy += 6) for (let xx = 20; xx <= 80; xx += 6) cands.push([xx, yy]);
    let ok = false, tried = 0, last = '';
    for (const q of cands) {
      const isWall = await p.evaluate((q) => { const c = document.querySelector('.sheet canvas.ink'); return c.getContext('2d').getImageData(Math.floor(q[0] / 100 * c.width), Math.floor(q[1] / 100 * c.height), 1, 1).data[3] >= 128; }, q);
      if (isWall) continue;
      if (++tried > 25) break;
      const before = await pixelAt(q);
      await p.mouse.click(sbox.x + sbox.w * q[0] / 100, sbox.y + sbox.h * q[1] / 100); await p.waitForTimeout(80);
      const after = await pixelAt(q), corner = await pixelAt([1, 1]);
      last = before + ' → ' + after + ' (바깥 ' + corner + ')';
      if (corner.join() !== '255,255,255') { await p.locator('.bar button:has-text("되돌리기")').click(); await p.waitForTimeout(60); continue; }
      ok = after.join() === '230,57,70' && before.join() === '255,255,255';
      break;
    }
    if (ok) fillOk++; else fails.push(inf.n + ' 색칠 안 됨 ' + last);
  }
  console.log('따라 그리기 끝남:', drawOk + '/' + n, '· 색칠 됨:', fillOk + '/' + n);
  if (fails.length) fails.forEach(f => console.log('  ' + f));

  /* 혼자 그리기 */
  await openPic(0);
  await p.locator('.bar button:has-text("혼자 그리기")').click(); await p.waitForTimeout(300);
  await p.locator('.bar button:has-text("지우기")').click();
  const inf = await info(0);
  await draw(inf.box, inf.S.map(st => dense(st, 2.5)));
  await p.locator('.bar button:has-text("다 그렸어요")').click(); await p.waitForTimeout(200);
  const fs = await state();
  console.log('혼자 그리기 → 색칠:', fs && fs.phase === 'color' && fs.mode === 'free' ? '됨' : '안 됨 ' + JSON.stringify(fs));
  await p.screenshot({ path: process.env.SHOT || '/tmp/sketch-free.png' });
  console.log('오류:', errs.length ? errs.slice(0, 3).join(' | ') : '없음');
  await b.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
