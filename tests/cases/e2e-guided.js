const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
/* I20 따라 쓰기(획 채우기) 방식: 실제 앱에서 손가락처럼 그어 본다.
   - 바른 순서·방향으로 조금 삐뚤게 따라가면 151자 모두 저절로 끝나야 한다 (완료 버튼 없음)
   - 방향을 거꾸로 긋기, 칸을 가로지르는 낙서, 엉뚱한 곳에서 시작하기는 끝나면 안 된다 */
const ALL = [
  ['hangul', 0, 'cons'], ['hangul', 1, 'vow'], ['hangul', 2, 'syl'],
  ['english', 0, 'upper'], ['english', 1, 'lower'],
  ['math', -1, 'digits'], ['batchim', -1, 'bat'], ['hanja', -1, 'hanja']
];
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/* 획을 손가락 터치처럼 촘촘한 점으로 바꾼다 (글자 100 기준 dens 간격) */
function dense(st, dens) {
  const pts = [];
  for (let i = 1; i < st.length; i++) {
    const a = st[i - 1], b = st[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / dens));
    for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  pts.push(st[st.length - 1]);
  return pts;
}
const GOOD = S => { const ang = rnd() * 6.28, dx = Math.cos(ang) * 5, dy = Math.sin(ang) * 5;
  return S.map(st => dense(st, 2.5).map(p => [p[0] + dx + (rnd() * 2 - 1) * 2.5, p[1] + dy + (rnd() * 2 - 1) * 2.5])); };
const BAD = {
  '방향 거꾸로': S => S.map(st => dense(st, 2.5).reverse()),
  '가로지르는 낙서': () => [dense([[5, 5], [95, 95]], 2.5), dense([[95, 5], [5, 95]], 2.5), dense([[5, 50], [95, 50]], 2.5)],
  '엉뚱한 곳에서 시작': S => S.map(st => dense(st, 2.5).map(p => [100 - p[0], p[1] < 50 ? p[1] + 45 : p[1] - 45]))
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], locale: 'ko-KR' });
  await ctx.addInitScript(() => { try { localStorage.removeItem('kidlab-trace-mode'); } catch (e) {} });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  async function openSet(app, subIdx) {
    await p.goto('http://127.0.0.1:8765/apps/' + app + '/index.html');
    await p.waitForSelector('.kl-menu-item');
    const n0 = await p.$$eval('.kl-menu-item', e => e.map(x => x.textContent));
    await p.locator('.kl-menu-item').nth(n0.findIndex(t => t.indexOf('따라 쓰기') >= 0 || t.indexOf('글자 쓰기') >= 0)).tap();
    await p.waitForTimeout(300);
    if (subIdx >= 0) { await p.locator('.kl-menu-item').nth(subIdx).tap(); await p.waitForTimeout(300); }
    await p.waitForSelector('.pick button');
  }
  async function info(setId) {
    return p.evaluate((sid) => {
      const ch = document.querySelector('.cur').textContent.trim().split(' ')[0];
      const s = document.querySelector('.sheet').getBoundingClientRect();
      return { ch, box: { x: s.left, y: s.top, w: s.width, h: s.height }, strokes: window.GLYPHS[sid][ch] };
    }, setId);
  }
  async function draw(box, drawn) {
    for (const st of drawn) {
      const at = q => [box.x + box.w * q[0] / 100, box.y + box.h * q[1] / 100];
      let q = at(st[0]); await p.mouse.move(q[0], q[1]); await p.mouse.down();
      for (let k = 1; k < st.length; k++) { q = at(st[k]); await p.mouse.move(q[0], q[1]); }
      await p.mouse.up();
    }
  }
  const state = () => p.evaluate(() => window.__traceState && window.__traceState());

  /* 1) 바르게 따라 쓰기: 151자 전부 */
  let total = 0, pass = 0; const fails = []; let noDone = 0;
  for (const [app, subIdx, setId] of ALL) {
    await openSet(app, subIdx);
    const count = await p.$$eval('.pick button', e => e.length);
    await p.locator('.pick button').first().tap();
    await p.waitForSelector('.sheet canvas.ink');
    for (let i = 0; i < count; i++) {
      await p.waitForTimeout(250);
      await p.locator('.bar button:has-text("지우기")').tap({ timeout: 5000 }).catch(() => {});
      if (await p.locator('.bar button:has-text("다 썼어요")').count()) noDone++;
      const inf = await info(setId);
      await draw(inf.box, GOOD(inf.strokes));
      const s = await state();
      total++;
      if (s && s.finished) { pass++; await p.waitForSelector('.cur:not(:has-text("' + inf.ch + ' "))', { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(300); }
      else { fails.push(setId + ' ' + inf.ch + ' 획 ' + (s && s.stroke + 1) + '/' + (s && s.strokes) + ' 점 ' + (s && s.prog)); await p.locator('.bar button:has-text("▶")').tap({ timeout: 5000 }).catch(() => {}); }
    }
  }
  console.log('바르게 따라 쓴 글자:', total, '· 끝남:', pass, '(' + (pass / total * 100).toFixed(0) + '%)');
  if (fails.length) { console.log('끝나지 않은 글자 ' + fails.length + '자:'); fails.slice(0, 20).forEach(f => console.log('  ' + f)); }
  console.log('완료 버튼이 보인 화면:', noDone);

  /* 2) 끝나면 안 되는 입력: 글자마다 새로 연다 */
  const tally = {}; for (const k of Object.keys(BAD)) tally[k] = [0, 0];
  for (const [app, subIdx, setId] of [['hangul', 0, 'cons'], ['english', 0, 'upper'], ['math', -1, 'digits'], ['hanja', -1, 'hanja']]) {
    await openSet(app, subIdx);
    const n = Math.min(6, await p.$$eval('.pick button', e => e.length));
    for (let i = 0; i < n; i++) {
      for (const [name, fn] of Object.entries(BAD)) {
        await p.locator('.pick button').nth(i).click({ force: true });
        await p.waitForSelector('.sheet canvas.ink'); await p.waitForTimeout(200);
        await p.locator('.bar button:has-text("지우기")').tap({ timeout: 4000 }).catch(() => {});
        const inf = await info(setId);
        await draw(inf.box, fn(inf.strokes));
        const s = await state();
        tally[name][1]++; if (s && s.finished) { tally[name][0]++; await p.waitForTimeout(1900); }
        await p.locator('.kl-back').first().click({ force: true, timeout: 4000 }).catch(() => {});
        await p.waitForSelector('.pick button');
      }
    }
  }
  console.log('끝나면 안 되는 입력이 끝난 비율 (낮을수록 좋음)');
  for (const [k, v] of Object.entries(tally)) console.log('  ' + k.padEnd(12), (v[0] / Math.max(1, v[1]) * 100).toFixed(0) + '% (' + v[0] + '/' + v[1] + ')');
  console.log('오류:', errs.length ? errs.slice(0, 3).join(' | ') : '없음');
  await b.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
