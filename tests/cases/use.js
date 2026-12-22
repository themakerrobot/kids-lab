/* I26 사용성: 앱의 모든 메뉴 화면을 휴대폰·태블릿·PC 크기(첫 화면의 창 안 크기)에서 열어
   ① 새 화면이 처음부터 보이는지 ② 주된 단추가 화면 안에 있는지 ③ 들어가면 할 일을 말해 주는지
   ④ 단추마다 실제로 눌러 반응(화면 변화·말·소리)이 있는지 ⑤ 뒤로가 되는지 */
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'), fs = require('fs'), path = require('path');
const U = 'http://127.0.0.1:8765/apps/', ONLY = process.argv[2] ? process.argv[2].split(',') : null, APPS = ONLY || fs.readdirSync(path.join(__dirname, '../../apps'));
const SIZE = { 휴대폰: { width: 412, height: 697 }, 태블릿: { width: 1138, height: 556 }, PC: { width: 1366, height: 610 } };
/* 안내가 필요 없는 화면: 아이가 스스로 소리를 내거나 읽는 연습이라 일부러 말하지 않는다 */
/* 문제 카드에 있어야 할 '무엇을 하라'는 말 */
const ASKS = /(까요|나요|은|는|것|을|를|면|개|요|나|말|\d)\s*\?|[=＝]\s*\?|얼마|골라|찾아|눌러|어느|무엇|무슨|몇|누구|어떤|어떻|어디|주세요|물어봐요/;
/* 일부러 반응하지 않는 때: 화면이 늘 움직여 잴 수 없음 / 지울 숫자가 없음 / 로봇이 순서를 보여 주는 중 */
const SKIP = { 'arcade 1 ◀': 1, 'calc 1 ←': 1, 'calc 2 ←': 1, 'memory 10 🐸': 1, 'memory 10 🐥': 1, 'memory 10 🐟': 1, 'memory 10 🍓': 1 };
(async () => {
  const b = await chromium.launch(), bad = [], q = []; let screens = 0, taps = 0;
  for (const s in SIZE) for (const a of APPS) q.push([s, a]);
  await Promise.all([0, 1, 2, 3].map(async () => {
    for (let job; job = q.shift();) {
      const [s, a] = job, c = await b.newContext({ viewport: SIZE[s], hasTouch: s !== 'PC', isMobile: s !== 'PC', locale: 'ko-KR' });
      await c.addInitScript(() => { window.__say = []; window.__mut = 0; window.__snd = 0; if (window.speechSynthesis) speechSynthesis.speak = u => { __say.push(u.text); setTimeout(() => u.onend && u.onend(), 5); }; const A = window.AudioContext; if (A) { const h = A.prototype.createBufferSource; A.prototype.createBufferSource = function () { __snd++; return h.apply(this, arguments); }; const f = A.prototype.createOscillator; A.prototype.createOscillator = function () { __snd++; return f.apply(this, arguments); }; } addEventListener('DOMContentLoaded', () => new MutationObserver(m => { __mut += m.length; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })); });
      const p = await c.newPage(); p.on('pageerror', e => bad.push(s + ' ' + a + ' 오류 ' + e.message)); p.on('dialog', d => d.dismiss().catch(() => {}));
      const go = async () => { await p.goto(U + a + '/index.html'); await p.waitForTimeout(90); }; await go(); const n = await p.locator('.kl-menu-item').count();
      const open = async i => { await go(); if (n) { await p.evaluate(() => { __say.length = 0; }); await p.locator('.kl-menu-item').nth(i).click(); } };
      for (let i = 0; i < Math.max(1, n); i++) {
        await open(i); await p.waitForTimeout(s === '휴대폰' ? 700 : 250); screens++; const id = a + ' ' + (i + 1), t = s + ' ' + id;
        const r = await p.evaluate(() => { const m = document.querySelector('main'), vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, H = innerHeight;
          const main = [...document.querySelectorAll('main .kl-btn.primary, main .kl-btn.green, main .go, main .kl-choice, main .acts button, main .seq-pool button, main .rd-tile, main .tile')].filter(vis);
          return { top: m.scrollTop + scrollY, below: main.filter(e => e.getBoundingClientRect().bottom > H + 6).map(e => e.innerText.trim().slice(0, 12)), title: (document.querySelector('.kl-menu-label') || {}).innerText, say: __say.slice(), ask: (document.querySelector('.kl-stage.quiz .kl-ask') || {}).innerText, back: document.querySelectorAll('.kl-back').length }; });
        if (r.top > 2) bad.push(t + ' 화면이 중간부터 보임 ' + Math.round(r.top)); if (r.below.length) bad.push(t + ' 단추가 화면 밖 ' + r.below.join('/'));
        if (s !== '휴대폰') continue;
        if (n && !(r.say.length > 1 || /[.?!] ./.test(r.say[0] || ''))) bad.push(t + ' 할 일을 말하지 않음');
        if (r.ask != null) { if (!ASKS.test(r.ask)) bad.push(t + ' 카드에 질문이 없음: ' + r.ask.replace(/\s+/g, ' ').slice(0, 40)); if (!ASKS.test(r.say.slice(n ? 1 : 0).join(' '))) bad.push(t + ' 소리에 질문이 없음: ' + r.say.join(' / ').slice(0, 60)); }
        /* ④ 보이는 단추를 하나씩 눌러 본다. 화면이 바뀌면 다시 연다 */
        const list = 'main button:not(.kl-back):not(:disabled), main .board .card, main .chk, main .cell'; const k = Math.min(9, await p.locator(list).count());
        for (let j = 0; j < k; j++) {
          if (j) { await open(i); await p.waitForTimeout(130); } const e = p.locator(list).nth(j); if (!await e.isVisible().catch(() => false)) continue;
          const name = (await e.innerText().catch(() => '')).trim().replace(/\s+/g, ' ').slice(0, 14) || await e.getAttribute('class');
          const m0 = await p.evaluate(() => new Promise(r => { const a = __mut; setTimeout(() => { r([__mut - a, __say.length, __snd]); __mut = 0; }, 120); }));
          await e.click({ timeout: 2500 }).catch(() => bad.push(t + ' [' + name + '] 가려져서 안 눌림')); await p.waitForTimeout(120); taps++;
          const m1 = await p.evaluate(() => [__mut, __say.length, __snd]); if (m1[0] <= m0[0] && !SKIP[id + ' ' + name] && m1[1] === m0[1] && m1[2] === m0[2]) bad.push(t + ' [' + name + '] 눌러도 반응 없음');
        }
        /* ⑤ 뒤로 */
        if (n) { await open(i); await p.waitForTimeout(100); const bk = p.locator('.kl-back'); if (await bk.count() !== 1) bad.push(t + ' 뒤로 단추 ' + await bk.count()); else { await bk.click(); await p.waitForTimeout(80); if (await p.locator('.kl-menu-item').count() !== n) bad.push(t + ' 뒤로 갔는데 메뉴가 아님'); } }
      }
      await c.close();
    }
  }));
  await b.close(); bad.sort(); console.log('사용성 화면 ' + screens + ' · 누른 단추 ' + taps + ' · 문제 ' + bad.length + (bad.length ? '\n' + bad.join('\n') : ''));
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
