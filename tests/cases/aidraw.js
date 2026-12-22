/* I23 AI 그림 맞히기: 누르기 전에는 받지 않음 → 받기 → 다섯 그림을 그려 맞히게 함 → 단계 오름 → 다시 열면 받지 않음 → 마음대로 그리기 · 되돌리기 · 지우기 · 받기 실패 뒤 다시 하기 → 내 그림 가르치기(3가지 3장씩, 맞히기, 틀리면 고쳐 주기, 기억, 지우기, 옛 모델만 바뀐 때의 안내) */
const { chromium, devices } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const OUT = process.argv[2];
const star = [0, 1, 2, 3, 4, 5].map(i => { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; return [.5 + .4 * Math.cos(a), .53 + .4 * Math.sin(a)]; });
const ring = (x, y, r) => Array.from({ length: 25 }, (_, i) => [x + r * Math.cos(i * Math.PI / 12), y + r * Math.sin(i * Math.PI / 12)]);
const PIC = { 96: [[[.5, .15], [.88, .85], [.12, .85], [.5, .15]]], 86: [[[.18, .18], [.82, .18], [.82, .82], [.18, .82], [.18, .18]]], 87: [star],
  89: [ring(.5, .5, .2)].concat(Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return [[.5 + .27 * Math.cos(a), .5 + .27 * Math.sin(a)], [.5 + .42 * Math.cos(a), .5 + .42 * Math.sin(a)]]; })),
  55: [[[.32, .08], [.32, .92]], [[.68, .08], [.68, .92]]].concat([.22, .38, .54, .7, .84].map(y => [[.32, y], [.68, y]])) };
/* 모델이 모르는 그림 셋. k로 모양을 조금씩 바꾼다 */
const HEART = k => [Array.from({ length: 40 }, (_, i) => { const a = i / 39 * 2 * Math.PI; return [.5 + (.022 + k * .001) * 16 * Math.sin(a) ** 3, .47 - (.024 - k * .001) * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; })];
const FLAG = k => [[[.25 + k * .01, .1], [.25, .92]], [[.25, .12], [.78 + k * .02, .16 + k * .01], [.76, .46 + k * .02], [.25, .48]]];
const RING = k => [ring(.5, .62, .24 + k * .01), [[.42, .36], [.36 - k * .01, .22], [.5, .1 + k * .01], [.64, .22], [.58, .36]]];
(async () => {
  const b = await chromium.launch(), bad = [];
  await Promise.all([['Pixel 7', devices['Pixel 7']], ['iPad', devices['iPad (gen 7) landscape']]].map(async ([name, d]) => {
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
    /* 가르치기 */
    await p.goto('http://127.0.0.1:8765/apps/aidraw/index.html'); await p.click('text=내 그림 가르치기'); await p.waitForSelector('text=새로 가르치기', { timeout: 20000 }); if (await p.locator('text=맞혀 봐!').count()) bad.push(name + ' 안 배웠는데 맞혀 봐');
    const teachOne = async (nm, f) => { await p.click('text=새로 가르치기'); if (nm === '내 반지') { await p.fill('.tc-own input', nm); await p.click('.tc-own button'); } else await p.locator('.tc-ideas button', { hasText: nm }).click(); await p.waitForSelector('.ai-pad canvas');
      for (let k = 0; k < 3; k++) { if (!await p.locator('.ai-ctl .go').isDisabled()) bad.push(name + ' 빈 판인데 가르치기 켜짐'); await draw(f(k)); if (nm === '하트' && k === 1 && OUT) await p.screenshot({ path: OUT + '/teach-' + name.replace(' ', '') + '.png' }); await p.click('.ai-ctl .go'); await p.waitForFunction(k => document.querySelectorAll('.tc-pics.mid img').length === k + 1, k, { timeout: 6000 }).catch(() => bad.push(name + ' ' + nm + ' 안 배움')); } await p.click('text=그만'); };
    await teachOne('하트', HEART); await teachOne('깃발', FLAG); await teachOne('내 반지', RING); if (OUT) await p.screenshot({ path: OUT + '/taught-' + name.replace(' ', '') + '.png' });
    await p.reload(); await p.click('text=내 그림 가르치기'); await p.waitForSelector('text=맞혀 봐!', { timeout: 20000 }).catch(() => bad.push(name + ' 기억 못 함')); if (await p.locator('.tc-card').count() !== 3) bad.push(name + ' 배운 것 ' + await p.locator('.tc-card').count());
    await p.click('text=맞혀 봐!'); const first = () => p.locator('.ai-bars div').first().innerText();
    for (const [nm, f] of [['반지', RING], ['하트', HEART], ['깃발', FLAG]]) { await draw(f(4)); await p.waitForFunction(() => !document.querySelector('.ai-ctl .go').disabled, null, { timeout: 6000 }); await p.waitForTimeout(900); if (!(await first()).includes(nm)) bad.push(name + ' 가르친 ' + nm + ' 못 맞힘: ' + (await p.locator('.ai-bars').innerText()).replace(/\n/g, ' ')); if (nm === '하트' && OUT) await p.screenshot({ path: OUT + '/tquiz-' + name.replace(' ', '') + '.png' }); await p.click('.ai-ctl .go'); await p.waitForFunction(() => document.querySelector('.ai-ctl .go').disabled && /배운 것 가운데/.test(document.querySelector('.ai-say').textContent), null, { timeout: 6000 }); }
    await draw(HEART(5)); await p.waitForFunction(() => !document.querySelector('.ai-ctl .go').disabled); await p.waitForTimeout(900); await p.click('text=아니야'); if (await p.locator('.tc-pick button').count() !== 3) bad.push(name + ' 고치기 단추'); if (OUT) await p.screenshot({ path: OUT + '/fix-' + name.replace(' ', '') + '.png' }); await p.locator('.tc-pick button', { hasText: '깃발' }).click(); await p.waitForFunction(() => KidLab.progress().taught.find(c => c.n === '깃발').ex.length === 4, null, { timeout: 6000 }).catch(() => bad.push(name + ' 고쳐 준 그림 안 배움'));
    await p.locator('.kl-back').click(); await p.locator('.tc-del').first().click(); if (await p.locator('.tc-card').count() !== 3) bad.push(name + ' 한 번에 지워짐'); await p.locator('.tc-del').first().click(); if (await p.locator('.tc-card').count() !== 2) bad.push(name + ' 안 지워짐');
    const kb = await p.evaluate(() => Math.round(JSON.stringify(KidLab.progress().taught[0].ex[0]).length / 1024 * 10) / 10); if (kb > 5) bad.push(name + ' 그림 한 장 기록 ' + kb + 'KB');
    /* 예전 모델만 있던 기기: 모델만 새로 받는다고 알린다 */
    await p.evaluate(async () => { const c = await caches.open('kidlab-ai-v1'); await c.put('model/quickdraw-100-int8.onnx', new Response('x')); await c.delete('model/quickdraw-100-int8-feat.onnx'); }); await p.reload(); big = 0; await p.click('text=내 그림 가르치기'); await p.waitForSelector('text=약 2MB', { timeout: 6000 }).catch(() => bad.push(name + ' 모델만 받기 안내 없음')); await p.click('text=AI 데려오기'); await p.waitForSelector('.tc-card', { timeout: 20000 }); if (big !== 1 || await p.evaluate(async () => !!(await (await caches.open('kidlab-ai-v1')).match('model/quickdraw-100-int8.onnx')))) bad.push(name + ' 옛 모델 정리 ' + big);
    if (errs.length) bad.push(name + ' ' + errs[0]); console.log(name, '받은 파일', got, '그림판', fit.pad, '한 장', kb + 'KB'); await ctx.close();
  }));
  console.log('AI 그림 문제 ' + (bad.length ? bad.length + '\n' + bad.join('\n') : '없음')); await b.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
