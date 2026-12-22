/* 말하는 차례: 메뉴 이름 → 할 일 → 문제 → 보기. 실제 기기처럼 말하는 데 시간이 걸리는 가짜 목소리로 본다 */
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const U = 'http://127.0.0.1:8765/apps/';
(async () => {
  const b = await chromium.launch(), bad = []; let n = 0;
  const ok = (c, t) => { n++; if (!c) bad.push(t); };
  const open = async (app, i) => {
    const c = await b.newContext({ viewport: { width: 412, height: 697 }, locale: 'ko-KR' });
    await c.addInitScript(() => {
      window.__log = []; let q = [], cur = null, tm; const S = speechSynthesis;
      const step = () => { if (cur || !q.length) return; cur = q.shift(); __log.push('>' + cur.text); tm = setTimeout(() => { const u = cur; cur = null; __log.push('<' + u.text); u.onend && u.onend({}); step(); }, 320); };
      S.speak = u => { q.push(u); step(); };
      S.cancel = () => { clearTimeout(tm); const u = cur; cur = null; q = []; if (u) { __log.push('x' + u.text); setTimeout(() => u.onend && u.onend({}), 0); } };
      Object.defineProperty(S, 'speaking', { get: () => !!cur }); Object.defineProperty(S, 'pending', { get: () => q.length > 0 });
      window.__notes = 0; const A = window.AudioContext, wrap = k => { const f = A.prototype[k]; A.prototype[k] = function () { __notes++; return f.apply(this, arguments); }; }; wrap('createOscillator'); wrap('createBufferSource');
    });
    const p = await c.newPage(); p.on('pageerror', e => bad.push(app + ' 오류 ' + e.message));
    await p.goto(U + app + '/index.html'); await p.waitForTimeout(150); await p.evaluate(() => { __log.length = 0; });
    await p.locator('.kl-menu-item').nth(i - 1).click(); return p;
  };
  const log = p => p.evaluate(() => __log.slice());
  const said = l => l.filter(x => x[0] === '<').map(x => x.slice(1));
  await Promise.all([
    (async () => { const p = await open('english', 2); await p.waitForTimeout(1700); const s = said(await log(p)); ok(s[0] === '알파벳 듣고 찾기' && s[1] === '어떤 글자일까요?' && /^[A-Z]$/.test(s[2]), '영어 차례 ' + s);
      await p.evaluate(() => { __log.length = 0; }); await p.locator('.kl-prompt').click(); await p.waitForTimeout(500); const r = said(await log(p)); ok(r.length === 1 && r[0] === s[2], '다시 듣기는 글자만 ' + r); })(),
    (async () => { const p = await open('feelings', 2); await p.waitForTimeout(2600); const s = said(await log(p)), ch = await p.locator('.kl-choice').allInnerTexts(); ok(s[1] === '어떤 기분일까요?' && s.slice(2).join() === ch.join(), '보기 읽기 ' + s); ok(await p.locator('.reading').count() < 2, '짚는 칸은 하나'); })(),
    (async () => { const p = await open('feelings', 4); await p.waitForTimeout(1050); await p.locator('.kl-back').click(); await p.waitForTimeout(100); const a = (await log(p)).length; await p.waitForTimeout(900); ok((await log(p)).length === a, '나가면 그만 읽음'); })(),
    (async () => { const p = await open('safety', 2); await p.waitForTimeout(1150); const c0 = p.locator('.kl-choice').first(), t = (await c0.innerText()).replace(/[^가-힣 ]/g, '').trim(); await p.evaluate(() => { __log.length = 0; }); await c0.click(); await p.waitForTimeout(450); const l = (await log(p)).filter(x => x[0] === '>'); ok(l.length < 3 && !l.some(x => x !== '>' + t && !/아니에요/.test(x) && !/요\?$/.test(x)), '누르면 읽기를 멈춤 ' + l); })(),
    (async () => { const p = await open('music', 4); await p.waitForTimeout(500); const a = await p.evaluate(() => __notes); await p.waitForTimeout(1500); const s = said(await log(p)), z = await p.evaluate(() => __notes); ok(/두 소리를 듣고/.test(s[1]) && z > a, '안내 뒤에 소리 ' + s + ' ' + a + '→' + z); })(),
    (async () => { const p = await open('math', 2); await p.waitForTimeout(900); const s = said(await log(p)); ok(s.join() === '몇 개일까요?', '같은 말 두 번 안 함 ' + s); })(),
    (async () => { const p = await open('science', 1); await p.waitForTimeout(1500); const s = said(await log(p)); ok(s.length === 2, '소리 문제는 답을 읽지 않음 ' + s); })(),
    (async () => { const p = await open('clock', 2); await p.waitForTimeout(700); const t = () => p.locator('.digital').innerText(); const a = await t(), k = p.locator('.hand button'); await k.nth(1).click(); const b1 = await t(); await k.nth(0).click(); await k.nth(3).click(); const c1 = await t(); await k.nth(2).click(); await k.nth(2).click(); const d = await t(); ok(a === '3시' && b1 === '4시' && /3시 5분/.test(c1) && /55분/.test(d), '바늘 ' + [a, b1, c1, d]); })()
  ]);
  await b.close(); console.log('말하는 차례 ' + n + '가지 · 문제 ' + bad.length + (bad.length ? '\n' + bad.join('\n') : ''));
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
