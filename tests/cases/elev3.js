/* I22 엘리베이터 운전(손님·계산·자유): 단계마다 손님 5명을 끝까지 태우고, 틀린 층·움직일 때 열림·층 세기 끄기·나가기까지 확인한다.
   시계를 앞당겨(page.clock) 기다리는 시간 없이 돌린다. */
const { chromium, devices } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch(), fails = []; let rides = 0, maxFloor = 0;
  async function open(mode, lv) {
    const ctx = await b.newContext({ ...devices['Pixel 7'], locale: 'ko-KR' }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.clock.install(); await p.addInitScript(() => { window.__said = []; if (window.speechSynthesis) speechSynthesis.speak = u => window.__said.push(u.text); });
    await p.goto('http://127.0.0.1:8765/apps/daily/index.html'); await p.waitForSelector('.kl-menu-item');
    await p.evaluate(lv => KidLab.setProgress({ levels: { elevGuest: lv, elevCalc: lv } }), lv);
    await p.locator('.kl-menu-item', { hasText: '엘리베이터' }).click(); await p.locator('.kl-menu-item', { hasText: mode }).click(); await p.waitForSelector('.ev-panel');
    return p;
  }
  const state = p => p.evaluate(() => __elev.state());
  const press = (p, i) => p.evaluate(i => { const k = [...document.querySelectorAll('.ev-panel button')]; k[k.length - 1 - i].click(); }, i);
  const jobs = [];
  for (const mode of ['손님 태우기', '계산 손님']) for (let lv = 1; lv <= 5; lv++) jobs.push(async () => {
    const p = await open(mode, lv), tag = mode + ' ' + lv + '단계'; let done = false, wrongTried = false, moved = false, seen = new Set();
    const labels = await p.$$eval('.ev-panel button', e => e.map(x => x.textContent)); maxFloor = Math.max(maxFloor, ...labels.map(Number).filter(Boolean));
    for (let g = 0; g < 400 && !done; g++) {
      if (await p.locator('.kl-result').count()) { done = true; break; }
      const s = await state(p);
      for (const r of s.riders) { if (r.to - r.from !== r.k) fails.push(tag + ' 층 계산 다름'); if (!seen.has(r.icon + r.from + r.to)) { seen.add(r.icon + r.from + r.to); if (mode[0] === '계') { const t = await p.$eval('.ev-riders', e => e.textContent); if (!t.includes((r.k > 0 ? '＋' : '－') + Math.abs(r.k) + '층')) fails.push(tag + ' 말풍선 ' + t); } } }
      if (s.phase === 'open' && !s.req.length) {
        if (lv === 2 && s.riders.length && !wrongTried) { wrongTried = true; const w = [s.cur + 1, s.cur - 1].find(i => i >= 0 && i < labels.length && i !== s.riders[0].to && !s.waiting.some(x => x.from === i)); if (w != null) await press(p, w); }
        else for (const i of new Set([...s.riders.map(r => r.to), ...s.waiting.map(w => w.from)])) await press(p, i);
      } else if (s.phase === 'moving' && !moved) { moved = true; await p.locator('.ev-ctl button', { hasText: '열림' }).click(); if (!(await p.$eval('.ev-msg', e => e.textContent)).includes('안 열려요') || await p.$eval('.ev-car', e => e.classList.contains('open'))) fails.push(tag + ' 움직이는데 문 열림'); }
      await p.clock.runFor(700);
    }
    if (!done) fails.push(tag + ' 미완'); else {
      const up = await p.locator('.kl-levelup').count(), miss = (await state(p)).mistakes;
      if ((lv < 5 && miss <= 1) !== !!up) fails.push(tag + ' 단계 오름 이상 (실수 ' + miss + ')'); if (lv === 2 && wrongTried && !miss) fails.push(tag + ' 틀린 층이 안 세어짐');
    }
    const said = (await p.evaluate(() => __said)).join(' | '); if (/undefined|NaN|null/.test(said)) fails.push(tag + ' 말 이상');
    if (p.errs.length) fails.push(tag + ' ' + p.errs[0]); rides++; await p.context().close();
  });
  jobs.push(async () => {
    const p = await open('자유롭게', 1); const n = await p.locator('.ev-panel button').count(); const c = (await state(p)).cur;
    /* 두 층을 거꾸로 눌러도 가까운 층부터 선다 */
    await press(p, c + 5); await press(p, c + 2); const stops = []; for (let i = 0; i < 40; i++) { await p.clock.runFor(500); const s = await state(p); if (s.phase === 'open' && s.cur !== c && stops[stops.length - 1] !== s.cur) stops.push(s.cur); }
    if (stops.join() !== [c + 2, c + 5].join()) fails.push('자유 순서 ' + stops.join() + ' / 기대 ' + [c + 2, c + 5]);
    const say = async () => { await p.evaluate(() => { __said = []; }); const s = await state(p); await press(p, s.cur - 4); await p.clock.runFor(9000); return p.evaluate(() => __said.length); };
    const on = await say(); await p.locator('.ev-cnt:not(.ev-view)').click(); await press(p, c + 5); await p.clock.runFor(9000); const off = await say(); if (!(on - off >= 3)) fails.push('층 세기 켬 ' + on + ' 끔 ' + off);
    await press(p, c); await p.locator('.kl-back').click(); await p.clock.runFor(8000); if (await p.locator('.kl-menu-item').count() !== 4) fails.push('나가기 뒤 메뉴 아님');
    if (p.errs.length) fails.push('자유 ' + p.errs[0]); rides++; await p.context().close();
  });
  /* 안에서 보기: 유리창의 층·층 숫자가 엘리베이터와 같고, 문이 함께 열리고 닫히며, 다시 들어가도 기억한다 */
  jobs.push(async () => {
    const p = await open('손님 태우기', 3), look = () => p.evaluate(() => { const b = document.querySelector('.ev-body'), s = __elev.state(), n = __elev.floors.length, st = document.querySelector('.ev-strip'); return { in: b.classList.contains('in'), shaft: document.querySelector('.ev-shaft').offsetWidth, ok: st.style.transform === 'translateY(' + (-(n - 1 - s.cur) * 100) + '%)' && document.querySelector('.ev-cab-led').textContent.replace(/[▲▼]/, '') === __elev.floors[s.cur].label && document.querySelector('.ev-cab').classList.contains('open') === (s.phase === 'open' || s.phase === 'done') && document.querySelectorAll('.ev-people span').length === 1 + s.riders.length, s }; });
    if ((await look()).in) fails.push('처음부터 안'); await p.locator('.ev-view').click(); const v = await look(); if (!v.in || v.shaft) fails.push('안으로 안 바뀜');
    let moving = 0, bubble = 0; for (let i = 0; i < 60; i++) { const v = await look(); if (!v.ok) { fails.push('안쪽 화면 어긋남 ' + JSON.stringify(v.s)); break; } if (v.s.phase === 'moving') moving++; if (v.s.riders.length) { bubble++; } if (v.s.phase === 'open' && !v.s.req.length) for (const i of new Set([...v.s.riders.map(r => r.to), ...v.s.waiting.map(w => w.from)])) await press(p, i); await p.clock.runFor(700); }
    if (!moving || !bubble) fails.push('안에서 움직임·손님 못 봄');
    await p.locator('.kl-back').click(); await p.locator('.kl-menu-item', { hasText: '목적지' }).click(); await p.waitForSelector('.ev-call'); if ((await p.locator('.ev-body.in').count())) fails.push('타기 전인데 안');
    const up = await p.evaluate(() => { const f = [...document.querySelectorAll('.ev-floor')], c = document.querySelector('.ev-side .ev-led').childNodes[0].textContent; return f.findIndex(x => x.classList.contains('target')) > f.findIndex(x => x.textContent === c); });
    await p.locator('.ev-call button', { hasText: up ? '▲' : '▼' }).click(); await p.clock.runFor(1200); await p.locator('.ev-go').click(); if (!(await p.locator('.ev-body.in').count())) fails.push('탔는데 안이 아님');
    if (p.errs.length) fails.push('안에서 ' + p.errs[0]); rides++; await p.context().close();
  });
  let k = 0; await Promise.all([0, 1, 2].map(async () => { while (k < jobs.length) await jobs[k++](); }));
  console.log('운전 ' + rides + '판 · 가장 높은 층 ' + maxFloor + ' · 문제 ' + (fails.length ? fails.length + '\n' + fails.join('\n') : '없음')); await b.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
