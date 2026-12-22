/* 엘리베이터 타기 - 생활 습관 앱의 한 메뉴. 네 가지로 탄다.
   목적지 찾아가기: 부르기부터 내리기까지 순서와 안전을 배운다 (mission)
   손님 태우기 · 계산 손님(몇 층 더) · 자유롭게 타기: 내가 운전한다 (ride)

   목적지 찾아가기: 부르기(▲▼) → 타기 → 층 버튼 → 닫힘 → 올라가고 내려가기 → 내리기.
   단계가 오르면 층이 늘고, 지하층·안전 상황(문 끼임, 멈춤, 불)이 나온다. */
(function (global) {
  'use strict';
  var K = global.KidLab, el = K.el;

  var DEST = [
    ['🏠', '우리 집'], ['👵', '할머니 댁'], ['🦷', '치과'], ['🏥', '소아과'], ['📚', '도서관'],
    ['🏊', '수영장'], ['🎨', '미술 학원'], ['🐶', '친구네 집'], ['🎹', '피아노 학원'], ['🧸', '장난감 가게']
  ];
  var CSS = '' +
    '.ev { display: flex; flex-direction: column; gap: 8px; flex: 1 1 0; min-height: 0; }' +
    '.ev-top { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; }' +
    '.ev-mission { flex: 1; background: #fff3c4; border-radius: 18px; padding: 8px 12px; font-weight: 900; font-size: 20px; text-align: center; }' +
    '.ev-body { flex: 1 1 0; min-height: 0; display: flex; gap: 12px; }' +
    '.ev-shaft { width: 96px; flex: 0 0 auto; background: #e9edf3; border-radius: 16px; overflow-x: hidden; overflow-y: auto; scrollbar-width: none; }' +
    '.ev-shaft::-webkit-scrollbar { display: none; }' +
    '.ev-in { position: relative; min-height: 100%; display: flex; flex-direction: column-reverse; }' +
    '.ev-floor { flex: 1 1 0; border-top: 2px solid #d5dbe4; display: flex; align-items: center; padding-left: 6px; font-size: 13px; font-weight: 900; color: #6b6b6b; }' +
    '.ev-floor.target { background: #fff3c4; color: #7a5300; }' +
    '.ev-car { position: absolute; left: 34px; right: 6px; background: #8fa3bf; border-radius: 8px; display: flex; align-items: center; justify-content: center;' +
    '  transition: bottom .65s ease-in-out; box-shadow: inset 0 0 0 3px #5b6f8c; overflow: hidden; }' +
    '.ev-car .door { position: absolute; top: 0; bottom: 0; width: 50%; background: #c7d2e0; transition: transform .45s; }' +
    '.ev-car .door.l { left: 0; border-right: 1px solid #8fa3bf; } .ev-car .door.r { right: 0; border-left: 1px solid #8fa3bf; }' +
    '.ev-car.open .door.l { transform: translateX(-100%); } .ev-car.open .door.r { transform: translateX(100%); }' +
    '.ev-car .kid { font-size: 22px; }' +
    '.ev-side { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 10px; overflow: auto; }' +
    '.ev-led { background: #1f2430; color: #ff9d3a; font-family: monospace; font-weight: 900; font-size: 44px; text-align: center; border-radius: 14px; padding: 4px 0; letter-spacing: 4px; flex: 0 0 auto; }' +
    '.ev-led small { font-size: 18px; color: #ffcf99; letter-spacing: 0; margin-left: 6px; }' +
    '.ev-msg { text-align: center; font-weight: 800; font-size: 20px; min-height: 28px; }' +
    '.ev-call { display: flex; gap: 14px; justify-content: center; }' +
    '.ev-call button { width: 96px; height: 96px; border-radius: 50%; font-size: 44px; background: #fff; box-shadow: 0 5px 0 rgba(0,0,0,.12); }' +
    '.ev-call button.lit { background: #ffe08a; box-shadow: 0 0 0 5px #ffca3a; }' +
    '.ev-panel { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }' +
    '.ev-panel button { min-height: 54px; border-radius: 50%; aspect-ratio: 1; max-height: 74px; margin: 0 auto; width: 100%; max-width: 74px;' +
    '  background: #f3f5f8; box-shadow: inset 0 -3px 0 rgba(0,0,0,.15); font-size: 22px; font-weight: 900; color: #333; }' +
    '.ev-panel button.lit { background: #ffe08a; box-shadow: 0 0 0 4px #ffca3a; }' +
    /* 층 버튼이 많아도 버튼 칸 안에서만 밀리고, 열림·닫힘은 늘 보인다 */
    '.ev-led, .ev-msg, .ev-riders { flex: 0 0 auto; }' +
    '.ev-keys { flex: 0 1 auto; min-height: 96px; overflow-y: auto; padding: 5px; }' +
    '.ev-ctl { flex: 0 0 auto; display: flex; gap: 8px; justify-content: center; }' +
    '.ev-ctl button { flex: 1; max-width: 120px; min-height: 56px; border-radius: 16px; background: #fff; font-size: 20px; font-weight: 900; box-shadow: 0 4px 0 rgba(0,0,0,.1); }' +
    '.ev-ctl .bell { background: #ffd9d9; }' +
    '.ev-go { align-self: center; }' +
    '.ev-legend { background: #e9f3ff; border-radius: 14px; padding: 8px 12px; font-weight: 800; font-size: 16px; line-height: 1.5; color: #1d4f7a; }' +
    '.ev-cnt { flex: 0 0 auto; min-height: 44px; border-radius: 14px; background: #fff; padding: 6px 10px; font-size: 15px; font-weight: 800; box-shadow: 0 3px 0 rgba(0,0,0,.1); white-space: nowrap; } .ev-cnt em { font-style: normal; }' +
    '.ev-cnt[aria-pressed="true"] { background: #d9f2c4; }' +
    '.ev-shaft.wide { width: 210px; } .ev-shaft.wide .ev-car { right: auto; left: 34px; width: 92px; gap: 1px; } .ev-shaft.wide .ev-car .kid { font-size: 1em; }' +
    '.ev-shaft.wide .ev-floor.here { color: #1d4f7a; background: #dbe9f8; }' +
    '.ev-wait { margin-left: auto; padding-right: 8px; line-height: 1; white-space: nowrap; font-size: var(--ev-who, 20px); } .ev-shaft.wide .ev-car { font-size: var(--ev-who, 20px); }' +
    '.ev-riders { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; min-height: 40px; }' +
    '.ev-riders span { background: #fff; border-radius: 14px; padding: 5px 12px; font-size: 18px; font-weight: 900; line-height: 1.5; }' +
    '.ev-panel button.hint { box-shadow: 0 0 0 4px #ff9d3a; } .ev-panel button.here { color: #1d4f7a; background: #dbe9f8; }' +
    '.ev-panel.many { grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); }' +
    /* 안에서 보기: 유리창 너머로 층 그림 띠가 지나가고, 문이 열리면 그 층이 보인다 */
    '.ev-cab { display: none; position: relative; border-radius: 18px; overflow: hidden; background: #d9c7a8; padding: 0 12px 0; box-shadow: inset 0 0 0 5px #b89f76; }' +
    '.ev-body.in .ev-cab { display: flex; flex-direction: column; flex: 0 0 46%; } .ev-body.in .ev-shaft { display: none; } .ev-body.in .ev-side > .ev-led { display: none; }' +
    '.ev-cab-led { align-self: center; z-index: 2; margin-top: 8px; min-width: 96px; padding: 1px 14px; border-radius: 10px; background: #1f2430; color: #ff9d3a; font-family: monospace; font-weight: 900; font-size: 30px; text-align: center; }' +
    '.ev-win { position: relative; flex: 1 1 0; min-height: 0; margin: 6px 6% 0; overflow: hidden; border-radius: 10px 10px 0 0; box-shadow: 0 0 0 5px #8a7550; }' +
    '.ev-strip { position: absolute; left: 0; right: 0; top: 0; height: 100%; transition: transform .75s linear; }' +
    '.ev-sc { position: relative; height: 100%; box-sizing: border-box; border-bottom: 10px solid #7c6f5c; display: flex; align-items: flex-end; justify-content: space-evenly; font-size: calc(var(--cab, 200px) * .17); line-height: 1; }' +
    '.ev-sc b { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); background: rgba(255,255,255,.88); color: #333; border-radius: 10px; padding: 3px 12px; font-size: 16px; line-height: 1.3; white-space: nowrap; }' +
    '.ev-sc span { margin-bottom: calc(var(--cab, 200px) * .22); } .ev-sc .dr { width: 17%; max-width: 74px; height: 62%; max-height: 190px; background: #a9744f; border-radius: 6px 6px 0 0; box-shadow: inset 0 0 0 3px #855637; color: #fff; font-size: 12px; font-weight: 900; text-align: center; padding-top: 6px; }' +
    '.ev-gd { position: absolute; top: 0; bottom: 0; width: 50%; box-sizing: border-box; border: solid #aebccb; border-width: 16px 12px 30px; background: rgba(214,232,250,.28); transition: transform .5s; }' +
    '.ev-gd.l { left: 0; border-right-width: 9px; } .ev-gd.r { right: 0; border-left-width: 9px; } .ev-cab.open .ev-gd.l { transform: translateX(-92%); } .ev-cab.open .ev-gd.r { transform: translateX(92%); }' +
    '.ev-people { position: absolute; left: 0; right: 0; bottom: 4px; display: flex; justify-content: center; gap: 8px; font-size: calc(var(--cab, 200px) * .24); line-height: 1; pointer-events: none; }' +
    '.ev-people span { position: relative; } .ev-people i { position: absolute; left: 50%; bottom: 100%; transform: translateX(-50%); background: #fff; border-radius: 10px; padding: 2px 9px; font-style: normal; font-size: 16px; font-weight: 900; line-height: 1.35; white-space: nowrap; box-shadow: 0 2px 0 rgba(0,0,0,.15); }' +
    '@media (max-width: 760px) {' +
    '  .ev-cnt em { display: none; } .ev-cnt { min-width: 44px; font-size: 20px !important; }' +
    '  .ev-panel.many { grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); }' +
    '  .ev-shaft.wide { width: 142px; } .ev-shaft.wide .ev-car { left: 28px; width: 66px; } .ev-wait { padding-right: 4px; } .ev-cnt { font-size: 13px; padding: 6px 8px; } .ev-riders span { font-size: 15px; padding: 4px 8px; }' +
    '  .ev-shaft { width: 74px; } .ev-car { left: 28px; } .ev-floor { font-size: 11px; padding-left: 4px; }' +
    '  .ev-led { font-size: 34px; } .ev-msg { font-size: 17px; } .ev-mission { font-size: 16px; }' +
    '  .ev-call button { width: 80px; height: 80px; font-size: 36px; } .ev-panel { gap: 6px; } .ev-panel button { font-size: 18px; max-width: 60px; }' +
    '  .ev-ctl button { font-size: 16px; min-height: 50px; }' +
    '}' +
    /* 가로로 눕힌 폰: 층 버튼을 여섯 칸으로 펴서 덜 밀게 한다 */
    /* 세로로 긴 폰·태블릿: 위에 안쪽 화면, 아래에 버튼 */
    '@media (max-width: 820px) and (orientation: portrait) { .ev-body.in { flex-direction: column; } .ev-body.in .ev-cab { flex: 0 0 40%; } }' +
    '@media (max-height: 460px) and (min-width: 480px) { .ev-body.in .ev-cab { flex: 0 0 36%; } .ev-cab-led { font-size: 18px; margin-top: 6px; } .ev-gd { border-width: 8px 8px 14px; } .ev-panel, .ev-panel.many { grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); } .ev-panel button { min-height: 44px; max-width: 48px; font-size: 16px; } .ev-led { font-size: 24px; padding: 0; } .ev-side { gap: 6px; } .ev-ctl button { min-height: 44px; } .ev-riders { min-height: 0; }' +
    /* 층 숫자·말·손님을 한 줄에 놓고 나머지를 버튼에 준다 */
    '  .ev-side.keys { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto; grid-template-rows: auto minmax(0, 1fr) auto; align-items: center; gap: 4px 8px; }' +
    '  .ev-side.keys .ev-msg { font-size: 15px; } .ev-side.keys .ev-keys { grid-column: 1 / -1; min-height: 0; height: 100%; } .ev-side.keys .ev-ctl { grid-column: 1 / -1; grid-row: 3; }' +
    '  .ev-body.in .ev-side.keys { grid-template-columns: minmax(0, 1fr) auto; } }';
  var styled = false;
  function addStyle() { if (styled) return; styled = true; document.head.appendChild(el('style', { text: CSS })); }

  /* 조사 고르기: 마지막 한글(또는 숫자)의 받침을 본다. '으로/로'는 ㄹ 받침도 '로' */
  function jo(word, pair) {
    var w = String(word).replace(/[^가-힣0-9]+$/g, ''), c = w.charAt(w.length - 1), jong = 0;
    if (/[가-힣]/.test(c)) jong = (c.charCodeAt(0) - 0xAC00) % 28;
    else if (/[0-9]/.test(c)) jong = { '0': 21, '1': 8, '3': 16, '6': 1, '7': 8, '8': 8 }[c] || 0;
    var p = pair.split('/');
    if (pair === '으로/로') return word + (jong === 0 || jong === 8 ? '로' : '으로');
    return word + (jong ? p[0] : p[1]);
  }
  /* ---------- 건물 만들기 ----------
     탈 때마다 건물이 바뀐다. 층은 아래에서 위 순서의 배열이고, 칸마다 이름표를 단다.
     아파트형: B2 B1 1 2 … / 호텔형: B1 L 2 … RF / 영국형: B1 G 1 2 … / 백화점형: B3 B2 B1 1 … RF */
  var KIND_NAME = { apt: '🏢 아파트', hotel: '🏨 호텔', uk: '🇬🇧 영국식 건물', mall: '🏬 백화점' };
  function floorOf(label) {
    if (label === 'L') return { label: 'L', say: '로비', dest: ['🛎️', '로비'], ground: true };
    if (label === 'G') return { label: 'G', say: '그라운드 층', dest: ['🚪', '1층 입구'], ground: true };
    if (label === 'RF') return { label: 'RF', say: '옥상', dest: ['🌇', '옥상 정원'] };
    if (label.charAt(0) === 'B') { var n = +label.slice(1); return { label: label, say: '지하 ' + K.numToKo(n) + ' 층', dest: ['🚗', '지하 ' + n + '층 주차장'] }; }
    return { label: label, say: K.numToKo(+label) + ' 층', ground: label === '1' };
  }
  function makeBuilding(lv) {
    var kinds = lv <= 1 ? ['apt'] : lv === 2 ? ['apt', 'hotel'] : ['apt', 'hotel', 'uk', 'mall'];
    var kind = K.pick(kinds);
    /* 단계가 오를수록 높은 건물: 8~10층 → 25층 */
    var range = [[8, 10], [11, 14], [15, 18], [18, 21], [21, 25]][Math.min(5, lv) - 1], top = K.randInt(range[0], range[1]);
    var basements = lv <= 1 ? 0 : lv === 2 ? K.randInt(0, 1) : K.randInt(1, kind === 'mall' ? 3 : 2);
    var list = [];
    for (var b = basements; b >= 1; b--) list.push('B' + b);
    if (kind === 'hotel') { list.push('L'); for (var i = 2; i <= top; i++) list.push(String(i)); list.push('RF'); }
    else if (kind === 'uk') { list.push('G'); for (var j = 1; j <= top - 1; j++) list.push(String(j)); }
    else { for (var k = 1; k <= top; k++) list.push(String(k)); if (kind === 'mall' || (lv >= 2 && Math.random() < 0.4)) list.push('RF'); }
    return { kind: kind, floors: list.map(floorOf) };
  }

  function legendOf(floors) {
    var special = floors.filter(function (f) { return /^(L|G|RF|B\d)$/.test(f.label); }).map(function (f) { return f.label; });
    var legend = [];
    if (special.indexOf('L') >= 0) legend.push('L = 로비 (1층)');
    if (special.indexOf('G') >= 0) legend.push('G = 그라운드 (땅 높이, 그 위가 1층)');
    if (special.indexOf('RF') >= 0) legend.push('RF = 옥상');
    if (special.some(function (x) { return x.charAt(0) === 'B'; })) legend.push('B = 지하 (B1은 지하 1층)');
    return legend;
  }

  /* ---------- 층 세는 소리: 지나가는 층을 "이, 삼, 사…" 하고 세어 준다. 아이마다 켜고 끈 것을 기억한다 ---------- */
  function countOn() { return K.progress().elevCount !== false; }
  function sayCount(f) { if (countOn()) K.speak(f.label.charAt(0) === 'B' ? '지하 ' + K.numToKo(+f.label.slice(1)) : /^\d+$/.test(f.label) ? K.numToKo(+f.label) : f.say); }
  function countButton() {
    var b = el('button', { class: 'ev-cnt', title: '지나가는 층을 세어 주는 소리' });
    function draw() { var on = countOn(); b.innerHTML = on ? '🔢<em> 층 세기</em>' : '🔕<em> 조용히</em>'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', '층 세는 소리'); }
    b.addEventListener('click', function () { K.setProgress({ elevCount: !countOn() }); draw(); K.sfx.click(); K.speak(countOn() ? '층을 세면서 갈게요' : '조용히 갈게요'); });
    draw(); return b;
  }
  /* 층 그림: 층이 많으면 한 칸을 30px 밑으로 줄이지 않고, 보여 줄 층(엘리베이터·손님)으로 그림을 옮긴다 */
  function makeShaft(n, wide) {
    var inner = el('div', { class: 'ev-in', style: 'height:' + n * 30 + 'px' }), box = el('div', { class: 'ev-shaft' + (wide ? ' wide' : '') }, inner);
    return { box: box, inner: inner, focus: function (i, quick) {
      var y = inner.clientHeight * (1 - (i + 0.5) / n) - box.clientHeight / 2;
      if (quick || !box.scrollTo) box.scrollTop = y; else box.scrollTo({ top: y, behavior: 'smooth' });
    } };
  }
  /* ---------- 안에서 보기 ----------
     층 그림을 위에서 아래로 이어 붙인 띠를 엘리베이터 위치만큼 밀어 준다. 문은 유리라 지나가는 층이 보인다. */
  var WALLS = ['#f6e7d7', '#e8f0fa', '#f7eaf0', '#edf5e6', '#fbf2da', '#eeeaf8'], DECO = ['🌷', '🚲', '📦', '🧸', '🛴', '🐶', '☂️', '⚽', '🐱', '🎈'];
  function sceneOf(f, i) {
    var bg = WALLS[i % WALLS.length], name = floorName(f), in_ = '<span>' + DECO[i * 3 % DECO.length] + '</span>';
    if (f.label.charAt(0) === 'B') { bg = '#b9c0c9'; in_ = '<span>🚗</span><span>🚙</span>'; }
    else if (f.label === 'RF') { bg = '#bfe3ff'; in_ = '<span>🌇</span><span>🌿</span>'; }
    else if (f.ground) { bg = '#dff0cf'; in_ = '<span>🌳</span><span>📮</span>'; }
    else in_ = '<div class="dr">' + f.label + '01호</div>' + in_ + '<div class="dr">' + f.label + '02호</div>';
    return el('div', { class: 'ev-sc', style: 'background:' + bg, html: '<b>' + K.esc(name) + '</b>' + in_ + '<span class="gst"></span>' });
  }
  function makeCabin(floors) {
    var n = floors.length, strip = el('div', { class: 'ev-strip' }), sc = floors.map(sceneOf);
    for (var i = n - 1; i >= 0; i--) strip.appendChild(sc[i]);
    var led = el('div', { class: 'ev-cab-led', 'aria-hidden': 'true' }), people = el('div', { class: 'ev-people' });
    var box = el('div', { class: 'ev-cab' }, [led, el('div', { class: 'ev-win' }, [strip, el('div', { class: 'ev-gd l' }), el('div', { class: 'ev-gd r' })]), people]);
    return {
      box: box,
      at: function (i, arrow) { strip.style.transform = 'translateY(' + -(n - 1 - i) * 100 + '%)'; led.textContent = (arrow || '') + floors[i].label; },
      door: function (open) { box.classList.toggle('open', open); },
      people: function (list) { people.innerHTML = '<span>🧒</span>' + list.map(function (p) { return '<span>' + p[0] + '<i>' + K.esc(p[1]) + '</i></span>'; }).join(''); },
      guest: function (i, html) { sc[i].querySelector('.gst').textContent = html; },
      sign: function (i, d) { sc[i].querySelector('b').textContent = floorName(floors[i]) + ' · ' + d[1]; sc[i].querySelector('.gst').textContent = d[0]; },
      fit: function () { if (box.clientHeight) box.style.setProperty('--cab', Math.min(box.clientHeight, box.clientWidth) + 'px'); }
    };
  }
  /* 안·밖을 바꾸는 단추. 고른 것은 아이마다 기억한다. show(안인지)로 알려 준다 */
  function viewButton(show) {
    var b = el('button', { class: 'ev-cnt ev-view' });
    function on() { return K.progress().elevView === 'in'; }
    function draw() { b.innerHTML = on() ? '🏢<em> 밖에서 보기</em>' : '👀<em> 안에서 보기</em>'; b.title = on() ? '밖에서 보기' : '안에서 보기'; b.setAttribute('aria-label', b.title); }
    b.addEventListener('click', function () { K.setProgress({ elevView: on() ? 'out' : 'in' }); draw(); K.sfx.click(); K.speak(on() ? '엘리베이터 안이에요. 창문으로 층이 지나가요' : '밖에서 봐요'); show(on()); });
    draw(); b.isIn = on; return b;
  }
  /* 한 번에 가는 거리: 층이 높아도 너무 오래 기다리지 않게 12층까지만 */
  var FAR = 12;
  function floorName(f) { return /^\d+$/.test(f.label) ? f.label + '층' : f.label + '(' + f.say + ')'; }

  function mission(main, back) {
    addStyle();
    var lv = K.getLevel('elevator');
    var bld = makeBuilding(lv), floors = bld.floors;
    var groundIdx = floors.findIndex(function (f) { return f.ground; });
    var TRIPS = 3, trip = 0, safeOk = 0, safeAll = 0, mistakes = 0;
    var cur = groundIdx, target = groundIdx, dest = null, phase = 'hall', timer = null;

    document.body.classList.add('fixed');
    main.innerHTML = '';
    var cab = makeCabin(floors), aboard = false, viewBtn = viewButton(view);
    /* 타기 전에는 늘 밖에서 보고, 탄 뒤에만 안쪽 화면을 보여 준다 */
    function view() { body.classList.toggle('in', aboard && viewBtn.isIn()); cab.fit(); if (!body.classList.contains('in')) sh.focus(cur, true); }
    function board(v) { aboard = v; view(); }
    window.addEventListener('resize', function f() { if (!document.body.contains(body)) window.removeEventListener('resize', f); else cab.fit(); });
    var wrap = el('div', { class: 'ev' });
    var mission = el('div', { class: 'ev-mission' });
    wrap.appendChild(el('div', { class: 'ev-top' }, [K.backButton(function () { clearTimeout(timer); document.body.classList.remove('fixed'); back(); }), mission, viewBtn, countButton()]));
    var body = el('div', { class: 'ev-body' });
    var sh = makeShaft(floors.length), shaft = sh.inner;
    var floorEls = floors.map(function (f) { var d = el('div', { class: 'ev-floor', text: f.label }); shaft.appendChild(d); return d; });
    var car = el('div', { class: 'ev-car' }, [el('span', { class: 'kid', text: '🧒' }), el('div', { class: 'door l' }), el('div', { class: 'door r' })]);
    car.style.height = (100 / floors.length) + '%';
    shaft.appendChild(car);
    var side = el('div', { class: 'ev-side' });
    body.appendChild(sh.box); body.appendChild(cab.box); body.appendChild(side); cab.people([]);
    wrap.appendChild(body);
    main.appendChild(wrap);

    function F(i) { return floors[i]; }
    function placeCar() { car.style.bottom = (cur / floors.length * 100) + '%'; sh.focus(cur); cab.at(cur, phase === 'moving' ? (target > cur ? '▲' : target < cur ? '▼' : '') : ''); }
    function led(extra) { return el('div', { class: 'ev-led', 'aria-live': 'polite', html: F(cur).label + (extra ? '<small>' + extra + '</small>' : '') }); }
    function msg(t) { return el('div', { class: 'ev-msg', text: t }); }
    function setDoor(open) { car.classList.toggle('open', open); cab.door(open); }
    function nameOf(i) { return floorName(F(i)); }
    /* 처음 탈 때 이 건물의 특별한 층 이름을 알려 준다 */
    var legend = legendOf(floors);

    function newTrip() {
      if (trip >= TRIPS) return finish();
      /* 단계 3부터는 내려가는 길도 나온다 */
      var choices = []; for (var i = 0; i < floors.length; i++) if (i !== cur && Math.abs(i - cur) <= FAR && (lv >= 3 || i > cur)) choices.push(i);
      if (!choices.length) for (var j = 0; j < floors.length; j++) if (j !== cur && Math.abs(j - cur) <= FAR) choices.push(j);
      target = K.pick(choices);
      dest = F(target).dest || (F(target).label === '1' ? ['🌳', '1층 놀이터'] : K.pick(DEST));
      floorEls.forEach(function (d, k) { d.classList.toggle('target', k === target); });
      cab.sign(target, dest); board(false);
      mission.textContent = '🎯 ' + nameOf(target) + ' ' + dest[1] + ' ' + dest[0] + '  (' + (trip + 1) + '/' + TRIPS + ')';
      setDoor(false); placeCar();
      /* 가야 할 층을 먼저 보여 주고 엘리베이터로 돌아온다 */
      sh.focus(target); setTimeout(function () { if (phase === 'hall' || phase === 'wait') sh.focus(cur); }, 1800);
      /* 단계 4부터 가끔 불이 난다: 엘리베이터 대신 계단 */
      if (lv >= 4 && Math.random() < 0.25 && cur !== groundIdx) { mission.textContent = '🔥 불이 났어요! ' + jo(nameOf(groundIdx), '으로/로') + ' 대피해요  (' + (trip + 1) + '/' + TRIPS + ')'; return fireEvent(); }
      hall();
      K.speak(F(target).say + ', ' + dest[1] + '에 가요. 엘리베이터를 불러요');
    }

    /* ---------- 1. 엘리베이터 부르기 ---------- */
    function hall() {
      phase = 'hall';
      side.innerHTML = '';
      side.appendChild(led('지금 층'));
      if (trip === 0 && legend.length) side.appendChild(el('div', { class: 'ev-legend', html: KIND_NAME[bld.kind] + '<br>' + legend.map(K.esc).join('<br>') }));
      side.appendChild(msg(jo(nameOf(target), '은/는') + ' ' + (target > cur ? '위' : '아래') + '에 있어요. 어느 버튼을 누를까요?'));
      var up = el('button', { text: '▲', title: '올라가기', 'aria-label': '올라가기' }), down = el('button', { text: '▼', title: '내려가기', 'aria-label': '내려가기' });
      function call(isUp, b) {
        if (phase !== 'hall') return;
        if (isUp !== (target > cur)) {
          mistakes++;
          K.nope(isUp ? '위가 아니에요' : '아래가 아니에요', jo(F(target).say, '은/는') + ' ' + (target > cur ? '위에' : '아래에') + ' 있어요');
          return;
        }
        b.classList.add('lit'); K.sfx.click(); phase = 'wait';
        var m = side.querySelectorAll('.ev-msg'); m[m.length - 1].textContent = '엘리베이터가 오고 있어요...';
        timer = setTimeout(function () { setDoor(true); K.sfx.star(); openHall(); }, 900);
      }
      up.addEventListener('click', function () { call(true, up); });
      down.addEventListener('click', function () { call(false, down); });
      var row = el('div', { class: 'ev-call' });
      if (cur < floors.length - 1) row.appendChild(up);
      if (cur > 0) row.appendChild(down);
      side.appendChild(row);
      if (trip === 0 && legend.length) K.speak(legend.join('. ').replace(/[()=]/g, ' '));
    }
    function openHall() {
      phase = 'board';
      side.innerHTML = '';
      side.appendChild(led());
      side.appendChild(msg('띵동! 문이 열렸어요. 내리는 사람이 먼저, 그다음에 타요'));
      side.appendChild(el('button', { class: 'kl-btn primary big ev-go', text: '🚶 타기', onclick: function () { K.sfx.click(); inside(); } }));
      K.speak('문이 열렸어요. 타요');
    }

    /* ---------- 2. 안에서 층 버튼 ---------- */
    function inside() {
      phase = 'inside'; side.classList.add('keys'); board(true);
      var chosen = null;
      side.innerHTML = '';
      side.appendChild(led());
      var m = msg(nameOf(target) + ' 버튼을 찾아 눌러요');
      side.appendChild(m);
      var panel = el('div', { class: 'ev-panel' + (floors.length > 12 ? ' many' : '') });
      for (var i = floors.length - 1; i >= 0; i--) (function (i) {
        var b = el('button', { text: F(i).label, 'aria-label': F(i).say });
        b.addEventListener('click', function () {
          if (phase !== 'inside') return;
          if (i !== target) {
            mistakes++;
            K.nope(jo(nameOf(i), '이/가') + ' 아니에요', jo(F(i).say, '이/가') + ' 아니에요. ' + jo(F(target).say, '을/를') + ' 찾아요');
            return;
          }
          chosen = i; b.classList.add('lit'); K.sfx.click(); K.speak(F(i).say);
          m.textContent = '이제 닫힘 버튼을 눌러요';
        });
        panel.appendChild(b);
      })(i);
      side.appendChild(el('div', { class: 'ev-keys' }, panel));
      var ctl = el('div', { class: 'ev-ctl' }, [
        el('button', { text: '◀│▶ 열림', onclick: function () { K.sfx.click(); setDoor(true); } }),
        el('button', { text: '▶│◀ 닫힘', onclick: function () {
          if (chosen === null) { K.nope('층 버튼 먼저!', '먼저 가고 싶은 층 버튼을 눌러요'); return; }
          K.sfx.click(); closeDoor();
        } }),
        el('button', { class: 'bell', text: '🔔', title: '비상벨', 'aria-label': '비상벨', onclick: function () { K.speak('비상벨은 위험할 때만 눌러요'); K.toast('🔔 비상벨은 갇히거나 위험할 때만 눌러요'); } })
      ]);
      side.appendChild(ctl);
      K.speak(F(target).say + ' 버튼을 찾아 눌러요');
    }
    function closeDoor() {
      side.classList.remove('keys');
      /* 단계 2부터: 문이 닫힐 때 친구가 뛰어온다 */
      if (lv >= 2 && Math.random() < 0.4) {
        return ask('문이 닫히고 있는데 친구가 뛰어와요! 어떻게 할까요?', [
          ['◀│▶', '열림 버튼을 눌러 기다려 줘요', true], ['✋', '문 사이에 손을 넣어요', false], ['🏃', '친구에게 뛰어들라고 해요', false]
        ], '열림 버튼을 누르면 안전하게 기다릴 수 있어요. 문 사이에 손을 넣으면 다쳐요', function () { setDoor(false); timer = setTimeout(move, 600); });
      }
      setDoor(false); timer = setTimeout(move, 600);
    }

    /* ---------- 3. 움직이기 ---------- */
    var ledEl = null;
    function drawMoving() {
      side.innerHTML = '';
      ledEl = led(target > cur ? '▲' : '▼');
      side.appendChild(ledEl);
      side.appendChild(msg(target > cur ? '올라가요...' : '내려가요...'));
      side.appendChild(el('div', { class: 'ev-msg', text: '🙂 손잡이를 잡고 가만히 있어요', style: 'font-size:16px;color:#5e5e5e' }));
    }
    function move() {
      phase = 'moving';
      drawMoving();
      var step = target > cur ? 1 : -1;
      var stopAt = (lv >= 3 && Math.random() < 0.35 && Math.abs(target - cur) >= 2) ? cur + step : -1;
      function tick() {
        cur += step; placeCar();
        ledEl.innerHTML = F(cur).label + '<small>' + (target > cur ? '▲' : target < cur ? '▼' : '') + '</small>';
        K.sfx.pop(); if (cur !== target) sayCount(F(cur));
        if (cur === stopAt) { stopAt = -1; return stuck(tick); }
        if (cur === target) { timer = setTimeout(arrive, 500); return; }
        timer = setTimeout(tick, 750);
      }
      timer = setTimeout(tick, 600);
    }
    function stuck(resume) {
      ask('덜컹! 엘리베이터가 멈췄어요. 어떻게 할까요?', [
        ['🔔', '비상벨을 누르고 기다려요', true], ['👐', '문을 힘으로 열어요', false], ['🦘', '쿵쿵 뛰어요', false]
      ], '비상벨을 누르면 관리실 아저씨가 도와줘요. 가만히 기다리면 돼요', function () {
        K.toast('🔔 관리실: "금방 고쳐 드릴게요!"', 2200);
        drawMoving();
        timer = setTimeout(resume, 1600);
      });
    }

    /* ---------- 4. 도착 ---------- */
    function arrive() {
      phase = 'arrive';
      setDoor(true); K.sfx.correct();
      side.innerHTML = '';
      side.appendChild(led());
      side.appendChild(msg('띵동! ' + jo(nameOf(target), '이에요/예요') + '. ' + dest[0] + ' ' + dest[1]));
      side.appendChild(el('button', { class: 'kl-btn primary big ev-go', text: '🚶 내리기', onclick: function () {
        K.sfx.click(); trip++; K.addStar(1); K.event('correct');
        newTrip();
      } }));
      K.speak(F(target).say + '입니다. ' + dest[1] + '에 왔어요');
    }

    /* ---------- 불이 났을 때 ---------- */
    function fireEvent() {
      side.innerHTML = '';
      side.appendChild(led());
      ask('🔥 불이 났어요! ' + jo(F(groundIdx).say, '으로/로') + ' 대피해야 해요. 어떻게 할까요?', [
        ['🚶', '계단으로 걸어가요', true], ['↕️', '엘리베이터를 타요', false], ['🙈', '방에 숨어요', false]
      ], '불이 나면 엘리베이터는 멈출 수 있어요. 꼭 계단으로 가요', function () {
        K.toast('🚶 계단으로 안전하게 대피했어요', 2200);
        cur = groundIdx; placeCar();
        trip++; K.addStar(1);
        timer = setTimeout(newTrip, 1400);
      });
    }

    /* 안전 질문: 틀리면 이유를 알려 주고 다시 고르게 한다 */
    function ask(q, opts, why, then) {
      safeAll++;
      var first = true;
      side.innerHTML = '';
      side.appendChild(el('div', { class: 'kl-prompt', text: q, style: 'font-size:22px;margin:0' }));
      var g = el('div', { class: 'kl-choices cols1' });
      K.shuffle(opts).forEach(function (o) {
        var b = el('button', { class: 'kl-choice text', html: o[0] + ' ' + K.esc(o[1]) });
        b.addEventListener('click', function () {
          if (o[2]) {
            if (g.dataset.done) return;
            g.dataset.done = '1'; g.style.pointerEvents = 'none';
            if (first) safeOk++;
            b.classList.add('right'); K.sfx.correct(); K.speak(why);
            side.appendChild(el('div', { class: 'kl-feedback good', text: '⭕ ' + why }));
            setTimeout(then, 2400);
          } else {
            first = false; b.classList.add('wrong', 'wrong-mark'); K.nope('위험해요!', '위험해요. ' + why);
          }
        });
        g.appendChild(b);
      });
      side.appendChild(g);
      K.speak(q);
    }

    function finish() {
      document.body.classList.remove('fixed');
      var up = mistakes <= 1 && safeOk === safeAll && lv < 5;
      if (up) K.setLevel('elevator', lv + 1);
      main.innerHTML = ''; main.appendChild(K.backButton(back));
      main.appendChild(el('div', { class: 'kl-result' }, [
        el('div', { class: 'kl-result-emoji', text: '🏢' }),
        el('div', { class: 'kl-result-title', text: KIND_NAME[bld.kind].slice(3) + ' 엘리베이터를 ' + TRIPS + '번 잘 탔어요!' }),
        el('div', { class: 'kl-result-score', html: (safeAll ? '🦺 안전 질문 ' + safeOk + ' / ' + safeAll + '<br>' : '') + '다음엔 다른 건물이 나와요' + (up ? '<div class="kl-levelup">🎊 단계 ' + (lv + 1) + K.josa(lv + 1, '으로/로') + ' 올라갔어요!</div>' : '') }),
        el('div', { class: 'kl-row' }, [
          el('button', { class: 'kl-btn primary', text: '🔁 다른 건물 타기', onclick: function () { mission(main, back); } }),
          el('button', { class: 'kl-btn', text: '🏠 처음으로', onclick: back })
        ])
      ]));
      K.sfx.win(); K.confetti(); K.event('win');
    }

    newTrip();
  }

  /* ================= 내가 운전하기: 손님 태우기 · 계산 손님 · 자유롭게 타기 =================
     누른 층을 모아 두었다가 가던 방향의 가까운 층부터 차례로 선다 (진짜 엘리베이터와 같다). */
  var PEOPLE = ['👵', '👴', '👩', '👨', '👧', '👦', '🐰', '🐻', '🐱', '🐶', '🐼', '🦊', '🐸', '🐯'];
  var COUNT_KO = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
  var GOAL = 5, OPEN_MS = 1800, STEP_MS = 750;
  var RIDE = { guest: { key: 'elevGuest', name: '🙋 손님 태우기' }, calc: { key: 'elevCalc', name: '🧮 계산 손님' }, free: { key: null, name: '🏢 자유롭게 타기' } };

  function rideBuilding(mode, lv) {
    if (mode !== 'calc') return makeBuilding(mode === 'free' ? 3 : lv);
    /* 계산은 층이 숫자로 이어져야 하므로 아파트만. 단계 4부터 지하가 생긴다 */
    var list = lv >= 4 ? ['B2', 'B1'] : [];
    for (var i = 1; i <= [10, 12, 15, 18, 20][lv - 1]; i++) list.push(String(i));
    return { kind: 'apt', floors: list.map(floorOf) };
  }

  function ride(main, back, mode) {
    addStyle();
    var conf = RIDE[mode], lv = conf.key ? Math.min(5, K.getLevel(conf.key)) : 1;
    var bld = rideBuilding(mode, lv), floors = bld.floors, N = floors.length;
    var cur = floors.findIndex(function (f) { return f.ground; }), dir = 0, phase = 'open';
    var req = {}, waiting = [], riders = [], served = 0, spawned = 0, mistakes = 0, rides = 0, over = false;
    var timers = [], doorTimer = null;
    var MAXP = lv >= (mode === 'calc' ? 4 : 3) ? 2 : 1;

    /* 화면을 나가면 남은 예약이 돌지 않게 한 곳에서 관리한다 */
    function later(fn, ms) { var t = setTimeout(function () { if (!over && document.body.contains(wrap)) fn(); }, ms); timers.push(t); return t; }
    function quit() { over = true; timers.forEach(clearTimeout); clearTimeout(doorTimer); document.body.classList.remove('fixed'); }
    function leave() { quit(); K.stopSpeak(); back(); }

    var cab = makeCabin(floors), viewBtn = viewButton(view);
    function view() { body.classList.toggle('in', viewBtn.isIn()); fit(); }
    document.body.classList.add('fixed');
    main.innerHTML = '';
    var wrap = el('div', { class: 'ev' }), title = el('div', { class: 'ev-mission' });
    wrap.appendChild(el('div', { class: 'ev-top' }, [K.backButton(leave), title, viewBtn, countButton()]));
    var sh = makeShaft(N, true), shaft = sh.inner;
    var rows = floors.map(function (f) { var w = el('span', { class: 'ev-wait' }); var d = el('div', { class: 'ev-floor' }, [el('span', { text: f.label }), w]); d.w = w; shaft.appendChild(d); return d; });
    var who = el('span', { class: 'kid', text: '🧒' });
    var car = el('div', { class: 'ev-car open' }, [who, el('div', { class: 'door l' }), el('div', { class: 'door r' })]);
    car.style.height = (100 / N) + '%'; shaft.appendChild(car);
    var led = el('div', { class: 'ev-led', 'aria-live': 'polite' }), msg = el('div', { class: 'ev-msg' }), chips = el('div', { class: 'ev-riders' });
    var panel = el('div', { class: 'ev-panel' + (N > 12 ? ' many' : '') }), keys = [];
    for (var i = N - 1; i >= 0; i--) (function (i) {
      keys[i] = el('button', { text: floors[i].label, 'aria-label': floors[i].say, 'aria-pressed': 'false' });
      keys[i].addEventListener('click', function () { press(i); });
      panel.appendChild(keys[i]);
    })(i);
    var side = el('div', { class: 'ev-side keys' }, [led, msg]);
    if (mode !== 'free') side.appendChild(chips);
    var keyBox = el('div', { class: 'ev-keys' }, panel); side.appendChild(keyBox);
    side.appendChild(el('div', { class: 'ev-ctl' }, [
      el('button', { text: '◀│▶ 열림', 'aria-label': '문 열림', onclick: pressOpen }),
      el('button', { text: '▶│◀ 닫힘', 'aria-label': '문 닫힘', onclick: pressClose })
    ]));
    var legend = legendOf(floors);
    if (legend.length) keyBox.appendChild(el('div', { class: 'ev-legend', style: 'margin-top:10px', html: KIND_NAME[bld.kind] + '<br>' + legend.map(K.esc).join('<br>') }));
    var body = el('div', { class: 'ev-body' }, [sh.box, cab.box, side]); wrap.appendChild(body);
    main.appendChild(wrap);
    function fit() { if (over || !document.body.contains(wrap)) { window.removeEventListener('resize', fit); return; } cab.fit(); if (!shaft.clientHeight) return; shaft.style.setProperty('--ev-who', Math.max(11, Math.min(24, Math.floor(shaft.clientHeight / N * 0.6))) + 'px'); sh.focus(cur, true); }
    window.addEventListener('resize', fit); view();

    function has() { return Object.keys(req).length > 0; }
    function name(i) { return floorName(floors[i]); }
    function tell(text, speech) { msg.textContent = text; K.speak(speech || text); }
    function relText(p) { return Math.abs(p.k) + '층 더 ' + (p.k > 0 ? '올라가' : '내려가') + ' 주세요'; }
    function relSay(p) { return COUNT_KO[Math.abs(p.k)] + ' 층 더 ' + (p.k > 0 ? '올라가' : '내려가') + ' 주세요'; }
    function sign(p) { return (p.k > 0 ? '＋' : '－') + Math.abs(p.k); }
    function draw() {
      led.innerHTML = floors[cur].label + (phase === 'moving' ? '<small>' + (dir > 0 ? '▲' : '▼') + '</small>' : '');
      car.style.bottom = (cur / N * 100) + '%';
      cab.at(cur, phase === 'moving' ? (dir > 0 ? '▲' : '▼') : ''); cab.door(car.classList.contains('open'));
      cab.people(riders.map(function (p) { return [p.icon, mode === 'calc' ? sign(p) : floors[p.to].label]; }));
      who.textContent = '🧒' + riders.map(function (p) { return p.icon; }).join('');
      rows.forEach(function (r, i) {
        var w = waiting.filter(function (p) { return p.from === i; });
        r.classList.toggle('here', i === cur); r.classList.toggle('target', w.length > 0);
        r.w.textContent = w.map(function (p) { return p.icon; }).join('') + (w.length ? '🙋' : ''); cab.guest(i, r.w.textContent);
      });
      keys.forEach(function (b, i) {
        var lit = !!req[i];
        b.classList.toggle('lit', lit); b.setAttribute('aria-pressed', lit ? 'true' : 'false'); b.classList.toggle('here', i === cur && !lit);
        b.classList.toggle('hint', !lit && (waiting.some(function (p) { return p.from === i; }) || riders.some(function (p) { return p.to === i && p.help; })));
      });
      chips.innerHTML = riders.map(function (p) { return '<span>' + p.icon + ' ' + K.esc(mode === 'calc' ? name(p.from) + '에서 ' + sign(p) + '층' : name(p.to) + ' 가요') + '</span>'; }).join('');
      title.textContent = conf.name + (mode === 'free' ? '' : ' ' + served + ' / ' + GOAL);
    }

    /* ---------- 버튼 ---------- */
    function press(i) {
      if (over) return;
      K.sfx.click();
      if (i === cur && phase !== 'moving') { tell('여기가 ' + jo(name(i), '이에요/예요'), '여기가 ' + jo(floors[i].say, '이에요/예요')); return; }
      req[i] = true; K.speak(floors[i].say); draw();
      if (phase === 'open') armDoor(OPEN_MS);
    }
    function pressOpen() {
      K.sfx.click();
      if (phase === 'moving') { tell('움직일 때는 문이 안 열려요'); return; }
      if (phase === 'closing') { clearTimeout(doorTimer); phase = 'open'; car.classList.add('open'); cab.door(true); }
      K.speak('문이 열립니다'); if (has()) armDoor(3000);
    }
    function pressClose() {
      K.sfx.click();
      if (phase !== 'open') return;
      if (!has()) { tell('먼저 가고 싶은 층 버튼을 눌러요'); return; }
      armDoor(0);
    }
    function armDoor(ms) { clearTimeout(doorTimer); doorTimer = later(closeDoor, ms); }
    function closeDoor() {
      if (phase !== 'open' || !has()) return;
      phase = 'closing'; car.classList.remove('open'); cab.door(false); doorTimer = later(depart, 600);
    }

    /* ---------- 움직이기 ---------- */
    function depart() {
      var list = Object.keys(req).map(Number), up = list.some(function (i) { return i > cur; }), down = list.some(function (i) { return i < cur; });
      if (!up && !down) { phase = 'open'; car.classList.add('open'); cab.door(true); return; }
      var d = dir > 0 && up ? 1 : dir < 0 && down ? -1 : up && down ? (near(1) <= near(-1) ? 1 : -1) : up ? 1 : -1;
      if (d !== dir) K.speak(d > 0 ? '올라갑니다' : '내려갑니다');
      dir = d; phase = 'moving'; msg.textContent = dir > 0 ? '올라가요…' : '내려가요…'; draw(); sh.focus(cur); later(step, 500);
    }
    function near(d) { var n = 99; Object.keys(req).forEach(function (i) { if ((i - cur) * d > 0) n = Math.min(n, Math.abs(i - cur)); }); return n; }
    function step() {
      cur += dir; draw(); sh.focus(cur); K.sfx.pop();
      if (req[cur]) { later(arrive, 450); return; }
      sayCount(floors[cur]); later(step, STEP_MS);
    }
    function arrive() {
      delete req[cur]; phase = 'open'; rides++;
      if (!Object.keys(req).some(function (i) { return (i - cur) * dir > 0; })) dir = 0;
      car.classList.add('open'); K.sfx.star(); draw();
      if (mode === 'free') {
        tell('띵동! ' + jo(name(cur), '이에요/예요'), floors[cur].say + '입니다. 문이 열립니다'); K.event('learn');
        if (rides % 5 === 0) K.addStar(1);
      } else exchange();
      if (!over && has()) armDoor(OPEN_MS + 1200);
    }

    /* ---------- 손님 ---------- */
    function exchange() {
      var out = riders.filter(function (p) { return p.to === cur; }), inn = waiting.filter(function (p) { return p.from === cur; });
      riders = riders.filter(function (p) { return p.to !== cur; }).concat(inn);
      waiting = waiting.filter(function (p) { return p.from !== cur; });
      if (out.length) { served += out.length; K.sfx.correct(); out.forEach(function () { K.addStar(1); K.event('correct'); }); }
      if (inn.length) {
        var p = inn[0]; if (mode === 'guest' && lv === 1) p.help = true;
        tell((out.length ? '손님이 내렸어요! ' : '') + p.icon + ' ' + (mode === 'calc' ? '지금 ' + name(cur) + '. ' + relText(p) + '!' : name(p.to) + ' 가 주세요!'),
          mode === 'calc' ? '지금은 ' + jo(floors[cur].say, '이에요/예요') + '. ' + relSay(p) + '. 몇 층일까요?' : floors[p.to].say + ' 가 주세요');
      } else if (out.length) tell(out[0].icon + ' 고마워요! 잘 내렸어요');
      else {
        /* 태우지도 내리지도 않은 층: 다시 생각하게 돕는다. 두 번째부터는 버튼에 테두리를 둘러 준다 */
        mistakes++;
        var r = riders[0], w = waiting[0];
        if (r) {
          r.miss = (r.miss || 0) + 1; if (r.miss >= 2) r.help = true;
          tell('여기는 ' + jo(name(cur), '이에요/예요') + '. ' + (mode === 'calc' ? name(r.from) + '에서 ' + relText(r) + '. ' + steps(r) : r.icon + ' 손님은 ' + name(r.to) + '에 가요'),
            '아직 아니에요. ' + (mode === 'calc' ? floors[r.from].say + '에서 ' + relSay(r) + '. 한 층씩 세어 봐요' : '손님은 ' + floors[r.to].say + '에 가요'));
        } else if (w) tell(name(w.from) + '에서 손님이 기다려요', floors[w.from].say + '에서 손님이 기다려요');
      }
      draw();
      if (served >= GOAL) { phase = 'done'; later(finish, 1500); return; }
      later(spawn, 1500);
    }
    /* 계산을 틀리면 한 층씩 세는 길을 보여 준다: 3 → 4 → ? */
    function steps(p) { var a = [], d = p.k > 0 ? 1 : -1; for (var i = p.from; i !== p.to; i += d) a.push(floors[i].label); return a.join(' → ') + ' → ?'; }
    function spawn() {
      if (mode === 'free' || phase === 'done' || spawned >= GOAL || waiting.length + riders.length >= MAXP) return;
      var from, to, k = 0, max = [3, 3, 5, 7, 9][lv - 1], ok = [];
      for (var f = 0; f < N; f++) {
        if (f === cur || Math.abs(f - cur) > FAR || waiting.some(function (p) { return p.from === f; })) continue;
        for (var t = 0; t < N; t++) if (t !== f && Math.abs(t - f) <= FAR && (mode !== 'calc' || (Math.abs(t - f) <= max && (lv > 1 || t > f)))) ok.push([f, t]);
      }
      var pick = K.pick(ok); from = pick[0]; to = pick[1]; k = to - from;
      var used = waiting.concat(riders).map(function (p) { return p.icon; });
      waiting.push({ from: from, to: to, k: k, icon: K.pick(PEOPLE.filter(function (x) { return used.indexOf(x) < 0; })) });
      spawned++; draw(); if (phase === 'open') sh.focus(from);
      /* 이미 탄 손님이 있으면 그 말을 덮지 않는다 */
      if (!riders.length) tell(name(from) + '에서 손님이 기다려요. ' + floors[from].label + ' 버튼을 눌러요', floors[from].say + '에서 손님이 기다려요');
      else K.sfx.pop();
    }
    function finish() {
      quit();
      var up = mistakes <= 1 && lv < 5;
      if (up) K.setLevel(conf.key, lv + 1);
      main.innerHTML = ''; main.appendChild(K.backButton(back));
      main.appendChild(el('div', { class: 'kl-result' }, [
        el('div', { class: 'kl-result-emoji', text: '🙋' }),
        el('div', { class: 'kl-result-title', text: '손님 ' + GOAL + '명을 모셔다드렸어요!' }),
        el('div', { class: 'kl-result-score', html: (mistakes ? '다른 층에 선 횟수 ' + mistakes + '번' : '한 번도 헤매지 않았어요 👏') + (up ? '<div class="kl-levelup">🎊 단계 ' + (lv + 1) + K.josa(lv + 1, '으로/로') + ' 올라갔어요!</div>' : '') }),
        el('div', { class: 'kl-row' }, [
          el('button', { class: 'kl-btn primary', text: '🔁 한 번 더', onclick: function () { ride(main, back, mode); } }),
          el('button', { class: 'kl-btn', text: '🏠 처음으로', onclick: back })
        ])
      ]));
      K.sfx.win(); K.confetti(); K.event('win');
    }

    draw();
    if (mode === 'free') tell('가고 싶은 층을 눌러요. 여러 개 눌러도 돼요');
    else {
      tell(mode === 'calc' ? '손님이 몇 층 더 가고 싶은지 말해요. 계산해서 눌러요' : '손님을 태워서 가고 싶은 층에 내려 줘요');
      later(spawn, 2600);
    }
    /* 시험용 */
    global.__elev = { floors: floors, state: function () { return { cur: cur, phase: phase, dir: dir, served: served, mistakes: mistakes, waiting: waiting.slice(), riders: riders.slice(), req: Object.keys(req).map(Number) }; } };
  }

  /* ---------- 무엇을 할까 고르기 ---------- */
  function start(main, home) {
    document.body.classList.remove('fixed');
    function menu() { start(main, home); }
    main.innerHTML = ''; main.appendChild(K.backButton(home));
    var box = el('div'); main.appendChild(box);
    K.menu(box, [
      { icon: '🎯', label: '목적지 찾아가기', mode: 'elevator', color: '#e2ece9', run: function () { mission(main, menu); } },
      { icon: '🙋', label: '손님 태우기', mode: 'elevGuest', color: '#fff3c4', run: function () { ride(main, menu, 'guest'); } },
      { icon: '🧮', label: '계산 손님', mode: 'elevCalc', color: '#e4effc', run: function () { ride(main, menu, 'calc'); } },
      { icon: '🏢', label: '자유롭게 타기', color: '#f0e8fc', run: function () { ride(main, menu, 'free'); } }
    ]);
  }

  global.Elevator = { start: start };
})(window);
