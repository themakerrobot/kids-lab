/* I23 AI 그림 맞히기: 누르기 전에는 받지 않음 → 받기 → 다섯 그림을 그려 맞히게 함 → 단계 오름 → 다시 열면 받지 않음 → 마음대로 그리기 · 되돌리기 · 지우기 · 받기 실패 뒤 다시 하기 */
const { chromium, devices } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const OUT = process.argv[2];
const star = [0, 1, 2, 3, 4, 5].map(i => { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; return [.5 + .4 * Math.cos(a), .53 + .4 * Math.sin(a)]; });
const ring = (x, y, r) => Array.from({ length: 25 }, (_, i) => [x + r * Math.cos(i * Math.PI / 12), y + r * Math.sin(i * Math.PI / 12)]);
const PIC = { 96: [[[.5, .15], [.88, .85], [.12, .85], [.5, .15]]], 86: [[[.18, .18], [.82, .18], [.82, .82], [.18, .82], [.18, .18]]], 87: [star],
  89: [ring(.5, .5, .2)].concat(Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return [[.5 + .27 * Math.cos(a), .5 + .27 * Math.sin(a)], [.5 + .42 * Math.cos(a), .5 + .42 * Math.sin(a)]]; })),
  55: [[[.32, .08], [.32, .92]], [[.68, .08], [.68, .92]]].concat([.22, .38, .54, .7, .84].map(y => [[.32, y], [.68, y]])) };
(async () => {
  const b = await chromium.launch(), bad = [];
  for (const [name, d] of [['Pixel 7', devices['Pixel 7']], ['iPad', devices['iPad (gen 7) landscape']]]) {
    const ctx = await b.newContext({ ...d, locale: 'ko-KR', serviceWorkers: 'block' }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    let big = 0; p.on('request', r => { if (/\.(wasm|onnx)$/.test(r.url())) big++; });
    const open = async label => { await p.goto('http://127.0.0.1:8765/apps/aidraw/index.html'); await p.evaluate(() => { KidLab.sample = () => [96, 86, 87, 89, 55]; }); await p.locator('.kl-menu-item', { hasText: label }).click(); };
    const draw = async st => { const q = await p.locator('.ai-pad canvas').boundingBox(); for (const s of st) { await p.mouse.move(q.x + s[0][0] * q.width, q.y + s[0][1] * q.height); await p.mouse.down(); for (const v of s.slice(1)) await p.mouse.move(q.x + v[0] * q.width, q.y + v[1] * q.height, { steps: 5 }); await p.mouse.up(); } };
    await open('이걸 그려'); await p.waitForSelector('text=AI 데려오기'); await p.waitForTimeout(300); if (big) bad.push(name + ' 누르기 전에 받음');
    if (name === 'iPad') { await p.route('**/*.onnx', r => r.abort()); await p.click('text=AI 데려오기'); await p.waitForSelector('text=깨우지 못했어요', { timeout: 20000 }); await p.unroute('**/*.onnx'); await p.click('text=다시 하기'); } else await p.click('text=AI 데려오기');
    await p.waitForSelector('.ai-pad canvas', { timeout: 30000 }); const got = big;
    const fit = await p.evaluate(() => { const c = document.querySelector('.ai-pad canvas').getBoundingClientRect(), k = [...document.querySelectorAll('.ai button')].map(x => x.getBoundingClientRect().bottom); return { pad: Math.round(c.width), in: c.bottom <= innerHeight && Math.max(...k) <= innerHeight + 1 && c.right <= innerWidth }; });
    if (!fit.in) bad.push(name + ' 화면 밖');
    for (let r = 0; r < 5; r++) {
      await p.waitForFunction(r => window.__ai.round === r, r, { timeout: 8000 }); const t = await p.evaluate(() => __ai.target);
      await draw(PIC[t]); const ok = await p.waitForFunction(h => window.__ai.hit > h, r, { timeout: 8000 }).then(() => 1, () => 0);
      if (r === 3 && OUT) await p.screenshot({ path: OUT + '/aidraw-' + name.replace(' ', '') + '.png' });
      if (!ok) { bad.push(name + ' 못 맞힘 ' + t + ': ' + await p.locator('.ai-bars').innerText()); break; }
    }
    await p.waitForSelector('.kl-result', { timeout: 8000 }).catch(() => bad.push(name + ' 결과 없음')); if (!await p.locator('.kl-levelup').count()) bad.push(name + ' 단계 안 오름');
    big = 0; await open('마음대로'); await p.waitForSelector('.ai-pad canvas', { timeout: 20000 }); if (big) bad.push(name + ' 다시 받음');
    await draw(PIC[87]); await p.waitForFunction(() => /별/.test(document.querySelector('.ai-bars').textContent), null, { timeout: 8000 }).catch(() => bad.push(name + ' 마음대로 별 못 봄'));
    await draw([[[.1, .1], [.2, .1]]]); await p.click('text=되돌리기'); const one = await p.locator('.ai-ctl button').first().isDisabled(); await p.click('text=지우기'); const none = await p.locator('.ai-ctl button').first().isDisabled(); if (one || !none) bad.push(name + ' 되돌리기·지우기');
    if (errs.length) bad.push(name + ' ' + errs[0]); console.log(name, '받은 파일', got, '그림판', fit.pad); await ctx.close();
  }
  console.log('AI 그림 문제 ' + (bad.length ? bad.length + '\n' + bad.join('\n') : '없음')); await b.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
