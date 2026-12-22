/* I25 생김새 규칙: 첫 화면의 큰 카드, 작업줄, 퀴즈 보기 자리, 메뉴 마지막 칸 */
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'), U = 'http://127.0.0.1:8765/';
(async () => {
  const b = await chromium.launch(), bad = [];
  await Promise.all([[320, 640], [412, 839], [810, 1080], [1138, 712], [740, 360]].map(async ([w, h]) => {
    const t = w + 'x' + h + ' ', c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage(); p.on('pageerror', e => bad.push(t + e.message));
    await p.goto(U); await p.fill('input[type=text]', '하늘'); await p.click('.kl-btn.primary'); await p.evaluate(() => document.fonts.ready);
    const home = await p.evaluate(() => { const r = [...document.querySelectorAll('.quick-card')].map(e => e.getBoundingClientRect()); return { hero: document.querySelectorAll('.quick-card.hero .go').length, n: r.length, fit: r.every(q => q.left >= 0 && q.right <= innerWidth && q.bottom <= innerHeight), cut: [...document.querySelectorAll('.quick-card .nm')].some(e => e.scrollWidth > e.clientWidth + 1), bar: document.getElementById('taskbar').offsetHeight, jua: document.fonts.check('20px Jua') }; });
    if (home.hero !== 1 || home.n !== 4 || !home.fit || home.cut || home.bar || !home.jua) bad.push(t + '첫 화면 ' + JSON.stringify(home));
    await p.locator('.app-icon').first().click(); await p.waitForSelector('.win iframe'); await p.waitForTimeout(200);
    if (!await p.evaluate(() => { const a = document.getElementById('taskbar').getBoundingClientRect(), q = document.querySelector('.win').getBoundingClientRect(); return a.height > 30 && Math.abs(a.bottom - innerHeight) <= 1 && q.bottom <= a.top + 1; })) bad.push(t + '앱을 열었는데 작업줄이 없거나 겹침');
    await p.locator('.win .close').click(); if (await p.evaluate(() => document.getElementById('taskbar').offsetHeight)) bad.push(t + '닫은 뒤 작업줄이 남음');
    await p.goto(U + 'apps/math/index.html'); await p.locator('.kl-menu-item', { hasText: '몇 개일까' }).click(); await p.waitForSelector('.kl-choice');
    const at = () => p.$$eval('.kl-choice', e => e.map(x => [x.offsetLeft, x.offsetTop, Math.round(x.offsetWidth), Math.round(x.offsetHeight)]));
    const a = await at(), cols = new Set(a.map(x => x[0])).size; if (a.length === 4 && cols === 3) bad.push(t + '보기가 3+1로 깨짐');
    if (h >= 640 && await p.evaluate(() => [...document.querySelectorAll('.kl-choice')].some(e => e.getBoundingClientRect().bottom > innerHeight))) bad.push(t + '보기가 화면 아래로 넘침');
    if (h >= 640) { const n = String(await p.$eval('.kl-prompt', e => [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(e.textContent.replace(/\s/g, ''))].length)); await p.locator('.kl-choice').filter({ hasNotText: new RegExp('^' + n + '$') }).first().click(); await p.waitForTimeout(700); if (!await p.locator('.kl-feedback.bad').count()) bad.push(t + '틀림 알림 없음'); if (JSON.stringify(await at()) !== JSON.stringify(a)) bad.push(t + '틀린 뒤 보기가 움직임'); }
    if (w <= 460) { await p.goto(U + 'apps/hangul/index.html'); if (!await p.evaluate(() => { const g = document.querySelector('.kl-menu'), e = [...g.children]; return e.length % 2 === 0 || e.pop().offsetWidth > g.clientWidth * .8; })) bad.push(t + '메뉴 마지막 칸'); }
    await c.close();
  }));
  /* PC에서 꽉 찬 창: 위아래 막대와 틈이 없고, 작업줄이 창보다 위에 있어 그림자가 지지 않음 */
  { const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await p.goto(U); await p.fill('input[type=text]', '하늘'); await p.click('.kl-btn.primary'); await p.locator('.app-icon').first().click(); await p.waitForTimeout(300);
    const g = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), z = s => +getComputedStyle(document.querySelector(s)).zIndex; return [r('.win').top - r('#topbar').bottom, r('#taskbar').top - r('.win').bottom, r('.win').left, innerWidth - r('.win').right, z('#taskbar') - z('.win')]; });
    if (g.slice(0, 4).some(x => Math.abs(x) > 1) || g[4] <= 0) bad.push('PC 꽉 찬 창 ' + g); await p.close(); }
  /* 앱 46개: 과목 색이 apps.js의 묶음과 같은지, 첫 메뉴에 표지가 있고 하위 메뉴에는 뒤로 단추가 꼭 하나인지 */
  const p0 = await b.newPage(); await p0.goto(U); const room = await p0.evaluate(() => KIDLAB_APPS.map(a => { const g = KIDLAB_GROUPS.find(g => g.cats.includes(a.cat)); return [a.id, g.key, g.bg]; })); await p0.close();
  await Promise.all([0, 1, 2, 3].map(async () => { const p = await b.newPage({ viewport: { width: 412, height: 839 } });
    for (let r; r = room.shift();) { const go = async () => { await p.goto(U + 'apps/' + r[0] + '/index.html'); await p.waitForTimeout(80); }; await go();
      if (await p.evaluate(() => document.body.dataset.g + getComputedStyle(document.body).getPropertyValue('--g-tint').trim()) !== r[1] + r[2]) bad.push(r[0] + ' 과목 색');
      const n = await p.locator('.kl-menu.tiles .kl-menu-item').count(); if (n && await p.locator('.kl-cover').count() !== 1) bad.push(r[0] + ' 표지');
      for (let i = 0; i < n; i++) { if (i) await go(); await p.locator('.kl-menu-item').nth(i).click(); await p.waitForTimeout(80); const k = await p.locator('.kl-back:visible').count(), y = await p.evaluate(() => scrollY); if (k !== 1) bad.push(r[0] + ' ' + (i + 1) + '번째 화면 뒤로 단추 ' + k + '개'); if (y) bad.push(r[0] + ' ' + (i + 1) + '번째 화면이 중간부터 보임'); }
    } await p.close(); }));
  /* 가이드: 묶음 색이 앱 안쪽과 같은지, 옆으로 넘치지 않는지, 차례가 지금 읽는 곳을 가리키는지 */
  for (const w of [320, 412, 1138]) { const p = await b.newPage({ viewport: { width: w, height: 800 } }); p.on('pageerror', e => bad.push('가이드 ' + e.message)); await p.goto(U + 'guide.html');
    const deep = await p.evaluate(() => [...document.querySelectorAll('.room')].map(e => [e.dataset.g, getComputedStyle(e).getPropertyValue('--deep').trim()])); if (deep.length !== 5) bad.push('가이드 묶음 ' + deep.length);
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push('가이드 ' + w + ' 옆으로 넘침');
    await p.click('nav a[href="#parent"]'); await p.waitForFunction(() => (document.querySelector('nav a[aria-current]') || {}).hash === '#parent', null, { timeout: 5000 }).catch(() => bad.push('가이드 ' + w + ' 차례 표시'));
    if (w === 412) { await p.goto(U + 'apps/hangul/index.html'); for (const [g, c] of deep) if (await p.evaluate(g => { document.body.dataset.g = g; return getComputedStyle(document.body).getPropertyValue('--g-deep').trim(); }, g) !== c) bad.push('가이드 색 ' + g); }
    await p.close(); }
  await b.close(); console.log('생김새 문제 ' + (bad.length ? bad.length + '\n' + bad.join('\n') : '없음'));
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
