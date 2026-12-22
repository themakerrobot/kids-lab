/* 부모 화면과 프로필: 만들기 → 따로 쌓이는 기록 → 바꾸기 → 백업 → 지우기 → 되살리기, 설정, 스티커, 코스 */
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'), fs = require('fs'), os = require('os'), path = require('path');
const BASE = 'http://127.0.0.1:8765/';
(async () => {
  const b = await chromium.launch(), bad = []; let n = 0; const ok = (c, t) => { n++; if (!c) bad.push(t); };
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR', acceptDownloads: true });
  const p = await c.newPage(); p.on('pageerror', e => bad.push('오류 ' + e.message)); const said = []; p.on('dialog', d => { said.push(d.message()); d.accept(); });
  await p.addInitScript(() => { window.__say = []; speechSynthesis.speak = u => __say.push(u.text); });
  const wait = ms => p.waitForTimeout(ms), ov = () => p.locator('.overlay').last();
  const gate = async () => { await p.locator('#parentBtn').evaluate(e => e.click()); const t = await ov().innerText(), m = t.match(/(\d+) × (\d+)/); await ov().locator('input').fill('1'); await ov().getByText('확인', { exact: true }).click(); ok(/부모님 확인/.test(await ov().innerText()), '틀린 답인데 열림'); await ov().locator('input').fill(String(m[1] * m[2])); await ov().getByText('확인', { exact: true }).click(); await wait(150); };
  const make = async name => { await ov().locator('input').fill(name); await ov().getByText('시작하기 🚀').click(); await wait(200); };
  await p.goto(BASE); await wait(400);
  if (!await ov().count()) await p.locator('#profileBtn').evaluate(e => e.click());
  if (await p.getByText('새 친구').count()) await p.getByText('새 친구').last().click();
  await make('하나'); const cur = () => p.evaluate(() => KidLab.currentProfile().name), stars = () => p.evaluate(() => KidLab.data().stars);
  ok(await cur() === '하나', '프로필 만들기'); await p.evaluate(() => KidLab.addStar(30, 'math'));
  await p.locator('#profileBtn').evaluate(e => e.click()); await p.getByText('새 친구').last().click(); await make('두리');
  ok(await cur() === '두리' && await stars() === 0, '둘째 기록이 0에서 시작 ' + await stars());
  await p.locator('#profileBtn').evaluate(e => e.click()); await p.locator('.profile-card').filter({ hasText: '하나' }).click(); await wait(150);
  ok(await cur() === '하나' && await stars() >= 30, '바꾸면 제 기록으로 ' + await stars());
  /* 앱에서 단계가 오르면 부모 화면에 놀이 이름으로 보인다 */
  await p.evaluate(() => { const f = document.createElement('iframe'); f.id = 'tt'; f.src = 'apps/feelings/index.html'; document.body.appendChild(f); }); await wait(900);
  await p.evaluate(() => { const w = document.getElementById('tt'); w.contentWindow.KidLab.setLevel('face', 3); w.remove(); });
  await gate(); const t = await ov().innerText(); ok(/표정 읽기 3단계/.test(t) && !/\bface\b/.test(t), '단계 이름 ' + (t.match(/마음 알기[^\n]*\n[^\n]*/) || [''])[0]); ok(/하나/.test(t), '제목에 이름');
  /* 설정 */
  const row = s => ov().locator('.toggle').filter({ hasText: s });
  await row('음성 읽어주기').locator('button').click(); ok(await p.evaluate(() => KidLab.meta().settings.tts === false && KidLab.speak('가') === false), '말 끄기'); await row('음성 읽어주기').locator('button').click(); ok(await p.evaluate(() => KidLab.speak('가') === true), '말 다시 켜기');
  await row('말하는 속도').locator('select').selectOption('0.7'); ok(await p.evaluate(() => KidLab.meta().settings.rate === 0.7 && KidLab.meta().settings.tts !== false), '말 속도');
  await row('효과음').locator('button').click(); ok(await p.evaluate(() => KidLab.meta().settings.sfx === false && KidLab.meta().settings.rate === 0.7), '설정끼리 지우지 않음'); await row('효과음').locator('button').click();
  /* 백업 → 지우기 → 되살리기 */
  const [dl] = await Promise.all([p.waitForEvent('download'), row('내보내기').locator('button').click()]); const f = path.join(os.tmpdir(), 'kidlab-test-backup.json'); await dl.saveAs(f); const j = JSON.parse(fs.readFileSync(f, 'utf8')); ok(j.profile.name === '하나' && j.data.stars >= 30, '백업 파일');
  await Promise.all([p.waitForNavigation(), row('이 친구 데이터 모두 지우기').locator('button').click()]); await wait(500); const names = () => p.evaluate(() => KidLab.meta().profiles.map(x => x.name).join()); ok(!/하나/.test(await names()) && /두리/.test(await names()), '지우면 그 친구만 사라짐 ' + await names() + ' / ' + await cur());
  await gate(); const bf = path.join(os.tmpdir(), 'kidlab-test-bad.json'); fs.writeFileSync(bf, '{"a":1}'); await ov().locator('input[type=file]').setInputFiles(bf); await wait(300); ok(/백업이 아니에요/.test(said.join()), '엉뚱한 파일 거절');
  await Promise.all([p.waitForNavigation(), ov().locator('input[type=file]').setInputFiles(f)]); await wait(500); ok(await cur() === '하나' && await stars() >= 30 && /두리/.test(await names()), '되살리기 ' + await names() + ' ' + await stars()); fs.unlinkSync(f); fs.unlinkSync(bf);
  /* 스티커 */
  const s0 = await stars(); await p.locator('#stickerBtn').evaluate(e => e.click()); await wait(150); const btn = ov().locator('button:not(.close)').first(); await btn.click(); await wait(2200); ok(await p.evaluate(() => KidLab.data().stickers.length) === 1 && await stars() < s0, '스티커 뽑기 ' + s0 + '→' + await stars()); await ov().locator('.close').click();
  /* 미션·코스 */
  await p.locator('#missionBtn').evaluate(e => e.click()); await wait(120); ok(await ov().locator('.go').count() > 0, '미션 바로 가기'); await ov().locator('.go').first().click(); await wait(500); ok(await p.locator('.win iframe, iframe').count() > 0, '미션에서 앱이 열림'); await p.keyboard.press('Escape');
  await p.locator('#courseBtn').evaluate(e => e.click()); await wait(150); await ov().locator('.go').first().click(); await wait(300); ok(await p.evaluate(() => !!KidLab.data().course), '코스 시작');
  /* 소리 끄기 */
  await p.reload(); await wait(400); await p.locator('#muteBtn').evaluate(e => e.click()); ok(await p.evaluate(() => KidLab.muted() && !KidLab.speak('가')), '소리 끄기'); await p.locator('#muteBtn').evaluate(e => e.click()); ok(await p.evaluate(() => !KidLab.muted()), '소리 켜기');
  /* 모두 지우기: 다른 앱 기록은 그대로 */
  await p.evaluate(() => localStorage.setItem('other.app', '1')); await gate(); await Promise.all([p.waitForNavigation(), row('기록 전체 삭제').locator('button').click()]); await wait(400); ok(await p.evaluate(() => !/하나|두리/.test(KidLab.meta().profiles.map(x => x.name).join()) && localStorage.getItem('other.app') === '1'), '모두 지우기 ' + await names());
  await b.close(); console.log('부모 화면 ' + n + '가지 · 문제 ' + bad.length + (bad.length ? '\n' + bad.join('\n') : ''));
})().catch(e => { console.error('FATAL', e.message.slice(0, 400)); process.exit(1); });
