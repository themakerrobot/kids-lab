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
  await b.close(); console.log('생김새 문제 ' + (bad.length ? bad.length + '\n' + bad.join('\n') : '없음'));
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
