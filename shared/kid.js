/* KidLab 공용 코어 - 프로필/별/미션/TTS/효과음/퀴즈 엔진
   런처(index.html)와 모든 앱(apps/*)이 같은 파일을 사용합니다. (같은 origin의 localStorage 공유) */
(function (global) {
  'use strict';

  /* ---------- 나가면 멈춘다 ----------
     화면을 나간 뒤에도 앞 화면이 걸어 둔 일(다음 문제, 노래, 말)이 남아 메뉴에서 소리가 나거나 메뉴를 덮는 일을 막는다.
     앱 코드가 건 setTimeout은 모두 적어 두었다가 뒤로 단추에서 지운다. 이 파일이 쓰는 것은 원래 것 그대로다. */
  var setTimeout = global.setTimeout.bind(global), jobs = [];
  global.setTimeout = function () { var id = setTimeout.apply(null, arguments); jobs.push(id); if (jobs.length > 600) jobs.splice(0, 300); return id; };
  function dropJobs() { jobs.forEach(function (id) { clearTimeout(id); }); jobs = []; }

  var META_KEY = 'kidlab.meta';

  /* ---------- 유틸 ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }
  function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dateSeed(d) { var k = todayKey(d).replace(/-/g, ''); return parseInt(k, 10); }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function sample(arr, n, exclude) { var pool = arr.filter(function (x) { return !exclude || exclude.indexOf(x) < 0; }); return shuffle(pool).slice(0, n); }
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      /* null·undefined·false 값은 속성을 달지 않는다 (disabled="null"도 꺼진 단추가 되기 때문) */
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === 'class') e.className = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), attrs[k]);
      else if (k === 'style') e.style.cssText = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (children) (Array.isArray(children) ? children : [children]).forEach(function (c) { if (c == null) return; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- 저장소 ---------- */
  function loadJSON(key, def) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? def : v; } catch (e) { return def; } }
  function saveJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { } }

  var DEFAULT_SETTINGS = { tts: true, sfx: true, mute: false, rate: 0.9, limitMin: 0, breakMin: 20, vibrate: true };
  function meta() {
    var m = loadJSON(META_KEY, null);
    if (!m || !m.profiles) m = { profiles: [], current: null, settings: {} };
    if (!m.settings) m.settings = {};
    for (var k in DEFAULT_SETTINGS) if (typeof m.settings[k] === 'undefined') m.settings[k] = DEFAULT_SETTINGS[k];
    return m;
  }
  function setSetting(key, val) { var m = meta(); m.settings[key] = val; saveMeta(m); notify('settings', { key: key, val: val }); return val; }
  /* 상단바 한 번으로 소리 전부 끄기 */
  function muted() { return meta().settings.mute === true; }
  function toggleMute() { var v = !muted(); setSetting('mute', v); if (v && window.speechSynthesis) { try { speechSynthesis.cancel(); } catch (e) { } } return v; }
  function saveMeta(m) { saveJSON(META_KEY, m); }

  function defaultData() { return { stars: 0, totalStars: 0, progress: {}, days: {}, stickers: [], drawings: [], diary: {}, stories: [], wrong: {}, stamps: 0, created: todayKey() }; }
  function pkey(id) { return 'kidlab.p.' + id; }
  function loadData(id) { var d = loadJSON(pkey(id), null); if (!d) d = defaultData(); return d; }
  function saveData(id, d) { saveJSON(pkey(id), d); }

  function currentProfile() {
    var m = meta();
    if (!m.current) return null;
    for (var i = 0; i < m.profiles.length; i++) if (m.profiles[i].id === m.current) return m.profiles[i];
    return null;
  }
  function requireProfile() {
    var p = currentProfile();
    if (p) return p;
    var m = meta();
    var np = { id: 'p' + Date.now(), name: '친구', avatar: '🐣', created: todayKey() };
    m.profiles.push(np); m.current = np.id; saveMeta(m);
    return np;
  }
  /* 읽기-수정-저장 (여러 창이 동시에 열려도 안전) */
  function mutate(fn) {
    var p = requireProfile();
    var d = loadData(p.id);
    var r = fn(d, p);
    saveData(p.id, d);
    notify('update');
    return r;
  }
  function data() { var p = requireProfile(); return loadData(p.id); }

  function dayRec(d, key) { key = key || todayKey(); if (!d.days[key]) d.days[key] = { events: {}, missions: [], stars: 0, apps: {} }; var r = d.days[key]; if (!r.sec) r.sec = 0; if (!r.acts) r.acts = 0; if (!r.stamps) r.stamps = 0; return r; }

  /* ---------- 부모 창 통신 ---------- */
  function notify(action, payload) {
    try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'kidlab', action: action, payload: payload || null }, '*'); } catch (e) { }
    try { window.dispatchEvent(new CustomEvent('kidlab:' + action, { detail: payload })); } catch (e) { }
  }

  /* ---------- 별 / 이벤트 / 진도 ---------- */
  var COVER = { icon: '', title: '' };
  var APP_ID = (document.body && document.body.getAttribute('data-app')) || (location.pathname.match(/apps\/([^\/]+)/) || [])[1] || 'os';

  function addStar(n, appId) {
    n = n || 1; appId = appId || APP_ID;
    mutate(function (d) {
      d.stars += n; d.totalStars += n;
      var day = dayRec(d); day.stars += n;
      day.apps[appId] = (day.apps[appId] || 0) + 1;
    });
    floatStar(n);
    notify('star', { n: n });
  }
  function spendStars(n) { return mutate(function (d) { if (d.stars < n) return false; d.stars -= n; return true; }); }
  function event(appId, key, n) {
    if (typeof key === 'undefined') { key = appId; appId = APP_ID; }
    n = n == null ? 1 : n;
    if (key === 'win' || key === 'save') setTimeout(function () { stampToast(addActivity()); }, 300);
    mutate(function (d) {
      var day = dayRec(d);
      day.events[appId] = day.events[appId] || {};
      day.events[appId][key] = (day.events[appId][key] || 0) + n;
      day.apps[appId] = (day.apps[appId] || 0) + 1;
    });
    checkMissions();
  }
  function progress(appId) { appId = appId || APP_ID; var d = data(); return d.progress[appId] || {}; }
  function setProgress(appId, patch) {
    if (typeof patch === 'undefined') { patch = appId; appId = APP_ID; }
    mutate(function (d) { d.progress[appId] = Object.assign(d.progress[appId] || {}, patch); });
  }
  function getLevel(mode) { var p = progress(); return (p.levels && p.levels[mode]) || 1; }
  function setLevel(mode, lv) { var p = progress(); var levels = p.levels || {}; levels[mode] = lv; setProgress({ levels: levels }); }

  /* ---------- 오답 노트 ----------
     틀린 문제를 앱·모드별로 모아 두었다가 다음 판 앞쪽에 다시 낸다.
     소리로 내는 문제(q.after가 있는 문제)는 화면만으로 다시 낼 수 없어 저장하지 않는다. */
  var WRONG_MAX = 12;
  function wrongKey(mode) { return APP_ID + ':' + (mode || '-'); }
  function plainQ(q) {
    if (!q || q.after || q.play) return null;
    return {
      key: qkey(q), prompt: q.prompt, say: q.say || null, sayLang: q.sayLang || null,
      sub: q.sub || null, ask: q.ask || null, read: q.read == null ? null : q.read, cols: q.cols || null, big: !!q.big, explain: q.explain || null, explainSay: q.explainSay || null,
      choices: (q.choices || []).map(function (c) { return { html: String(c.html), correct: !!c.correct, say: c.say || null, sayLang: c.sayLang || null, cls: c.cls || null }; })
    };
  }
  function addWrong(mode, q) {
    var pq = plainQ(q); if (!pq) return;
    mutate(function (d) {
      if (!d.wrong) d.wrong = {};
      var k = wrongKey(mode); var list = d.wrong[k] || [];
      list = list.filter(function (x) { return x.key !== pq.key; });
      list.push({ key: pq.key, q: pq, ts: Date.now() });
      if (list.length > WRONG_MAX) list = list.slice(list.length - WRONG_MAX);
      d.wrong[k] = list;
    });
  }
  function takeWrongs(mode, n) {
    var d = data(); var list = (d.wrong && d.wrong[wrongKey(mode)]) || [];
    return list.slice(0, n).map(function (x) { var q = Object.assign({}, x.q); q.review = true; return q; });
  }
  function clearWrong(mode, key) {
    mutate(function (d) {
      if (!d.wrong) return;
      var k = wrongKey(mode); var list = d.wrong[k] || [];
      d.wrong[k] = list.filter(function (x) { return x.key !== key; });
    });
  }
  function wrongCount(mode) { var d = data(); return ((d.wrong && d.wrong[wrongKey(mode)]) || []).length; }

  /* ---------- 도장판 ----------
     활동 3개를 하면 도장 1개. 도장 10개면 보너스 별 5개. 5세가 체감하는 짧은 목표. */
  var STAMP_PER = 3, STAMP_GOAL = 10;
  function addActivity() {
    return mutate(function (d) {
      var day = dayRec(d);
      day.acts = (day.acts || 0) + 1;
      var earned = 0;
      while (day.acts >= (day.stamps + 1) * STAMP_PER) { day.stamps++; d.stamps = (d.stamps || 0) + 1; earned++; }
      if (earned) { d.stars += 2 * earned; d.totalStars += 2 * earned; day.stars += 2 * earned; }
      return { earned: earned, acts: day.acts, stamps: day.stamps };
    });
  }
  function stampToast(r) {
    if (r && r.earned) { toast('🏅 도장 ' + r.stamps + '개! (+' + (2 * r.earned) + '⭐)'); sfx.star(); notify('update'); }
  }
  function stampState() {
    var d = data(); var day = d.days[todayKey()] || {};
    var acts = day.acts || 0, st = day.stamps || 0;
    return { acts: acts, today: st, total: d.stamps || 0, per: STAMP_PER, goal: STAMP_GOAL, next: (st + 1) * STAMP_PER - acts };
  }

  /* ---------- 사용 시간 ---------- */
  function addUsage(sec) { mutate(function (d) { dayRec(d).sec += sec; }); }
  function usageToday() { var d = data(); var day = d.days[todayKey()]; return day ? Math.round((day.sec || 0) / 60) : 0; }

  function markVisit(appId) {
    appId = appId || APP_ID;
    mutate(function (d) { var day = dayRec(d); day.apps[appId] = (day.apps[appId] || 0) + 1; d.lastApp = appId; });
  }

  /* ---------- 출석 / 통계 ---------- */
  function streak(d) {
    d = d || data();
    var n = 0; var dt = new Date();
    if (!d.days[todayKey(dt)]) dt.setDate(dt.getDate() - 1);
    while (d.days[todayKey(dt)]) { n++; dt.setDate(dt.getDate() - 1); }
    return n;
  }

  /* ---------- 오늘의 미션 ---------- */
  var MISSION_POOL = [
    { app: 'hangul', key: 'correct', n: 5, svg: 'icons/app-hangul.svg', label: '한글 놀이에서 5문제 맞히기', icon: '' },
    { app: 'english', key: 'correct', n: 5, label: '영어 놀이에서 5문제 맞히기', icon: '🔤' },
    { app: 'math', key: 'correct', n: 6, label: '수학 놀이에서 6문제 맞히기', icon: '🔢' },
    { app: 'shapes', key: 'correct', n: 5, label: '모양·색깔 5문제 맞히기', icon: '🔷' },
    { app: 'clock', key: 'correct', n: 4, label: '시계 놀이 4문제 맞히기', icon: '⏰' },
    { app: 'science', key: 'correct', n: 5, label: '과학 탐험 5문제 맞히기', icon: '🔬' },
    { app: 'daily', key: 'correct', n: 4, label: '생활 습관 4문제 맞히기', icon: '', svg: 'icons/app-daily.svg' },
    { app: 'feelings', key: 'correct', n: 4, label: '마음 알기 4문제 맞히기', icon: '😊' },
    { app: 'safety', key: 'correct', n: 4, label: '안전 지킴이 4문제 맞히기', icon: '🚦' },
    { app: 'memory', key: 'win', n: 1, label: '기억 카드 한 판 완성하기', icon: '🃏' },
    { app: 'draw', key: 'save', n: 1, label: '그림 1장 그려서 저장하기', icon: '🎨' },
    { app: 'music', key: 'win', n: 1, label: '리듬 따라하기 성공하기', icon: '🎹' },
    { app: 'story', key: 'save', n: 1, label: '이야기 1편 만들기', icon: '📖' },
    { app: 'diary', key: 'save', n: 1, label: '오늘의 일기 쓰기', icon: '📔' },
    { app: 'maze', key: 'win', n: 1, label: '미로 탈출 성공하기', icon: '🧭' },
    { app: 'coding', key: 'win', n: 1, label: '로봇 코딩 1단계 성공하기', icon: '🤖' },
    { app: 'shop', key: 'correct', n: 3, label: '가게 놀이에서 3번 계산하기', icon: '🛒' },
    { app: 'calc', key: 'correct', n: 4, label: '숫자 읽기 4문제 맞히기', icon: '🧮' },
    { app: 'blocks', key: 'correct', n: 5, label: '숫자 블록 5문제 맞히기', icon: '🧱' },
    { app: 'hangul', key: 'trace', n: 3, label: '한글 3글자 따라 쓰기', icon: '✏️' },
    { app: 'english', key: 'trace', n: 3, label: '영어 3글자 따라 쓰기', icon: '✏️' },
    { app: 'math', key: 'trace', n: 3, label: '숫자 3개 따라 쓰기', icon: '✏️' },
    { app: 'books', key: 'read', n: 1, label: '읽기 책 한 권 읽기', icon: '📚' },
    { app: 'batchim', key: 'correct', n: 5, svg: 'icons/app-batchim.svg', label: '받침 놀이 5문제 맞히기', icon: '' },
    { app: 'sentence', key: 'correct', n: 5, label: '문장 5개 읽고 맞히기', icon: '📝' },
    { app: 'listen', key: 'heard', n: 1, label: '이야기 한 편 듣고 맞히기', icon: '👂' },
    { app: 'sounds', key: 'correct', n: 5, label: '소리 놀이 5문제 맞히기', icon: '👏' },
    { app: 'vocab', key: 'correct', n: 5, label: '낱말 뜻 5문제 맞히기', icon: '💡' },
    { app: 'wordmake', key: 'correct', n: 4, label: '낱말 4개 만들기', icon: '🧩' },
    { app: 'sequence', key: 'correct', n: 3, label: '이야기 순서 3번 맞추기', icon: '🎬' },
    { app: 'hanja', key: 'correct', n: 5, svg: 'icons/app-hanja.svg', label: '한자 5문제 맞히기', icon: '' },
    { app: 'arcade', key: 'win', n: 1, label: '오락실에서 한 판 이기기', icon: '🕹️' },
    { app: 'passage', key: 'correct', n: 3, label: '읽기 지문 3문제 맞히기', icon: '📰' },
    { app: 'korean', key: 'correct', n: 5, label: '우리말 5문제 맞히기', icon: '💬' },
    { app: 'classic', key: 'read', n: 1, label: '고전 한 문장 읽기', icon: '📜' },
    { app: 'phonics', key: 'correct', n: 5, label: '파닉스 5문제 맞히기', icon: '🔡' },
    { app: 'esent', key: 'correct', n: 5, label: '영어 문장 5개 맞히기', icon: '💬' },
    { app: 'ebooks', key: 'read', n: 1, label: '영어 그림책 한 권 읽기', icon: '📗' },
    { app: 'space', key: 'correct', n: 4, label: '쌓기나무 4문제 맞히기', icon: '🧊' },
    { app: 'wordmath', key: 'correct', n: 4, label: '이야기 수학 4문제 맞히기', icon: '📖' },
    { app: 'earth', key: 'correct', n: 5, label: '지구 지킴이 5문제 맞히기', icon: '♻️' },
    { app: 'world', key: 'correct', n: 5, label: '세계 여행 5문제 맞히기', icon: '🌍' },
    { app: 'money', key: 'correct', n: 5, label: '내 저금통 5문제 맞히기', icon: '🐷' },
    { app: 'media', key: 'correct', n: 4, label: '진짜일까? 4문제 맞히기', icon: '🔍' },
    { app: 'aiteach', key: 'win', n: 1, label: '로보 한 번 가르치기', icon: '🧠' },
    { app: 'typing', key: 'win', n: 1, label: '자판 연습 한 판 하기', icon: '⌨️' }
  ];
  var DAILY_FIXED = { app: 'diary', key: 'save', n: 1, label: '오늘의 일기 쓰기', icon: '📔' };
  function missions(d) {
    d = d || data();
    var rnd = mulberry32(dateSeed());
    var pool = MISSION_POOL.filter(function (m) { return m.app !== 'diary'; });
    var chosen = [];
    while (chosen.length < 3) { var m = pool[Math.floor(rnd() * pool.length)]; if (chosen.indexOf(m) < 0) chosen.push(m); }
    chosen.push(DAILY_FIXED);
    var day = d.days[todayKey()] || { events: {}, missions: [] };
    return chosen.map(function (m, i) {
      var cur = (day.events[m.app] && day.events[m.app][m.key]) || 0;
      return { id: 'm' + i, app: m.app, label: m.label, icon: m.icon, svg: m.svg, n: m.n, cur: Math.min(cur, m.n), done: cur >= m.n, rewarded: (day.missions || []).indexOf('m' + i) >= 0 };
    });
  }
  function checkMissions() {
    var d = data(); var ms = missions(d); var newly = [];
    ms.forEach(function (m) { if (m.done && !m.rewarded) newly.push(m); });
    if (!newly.length) return;
    mutate(function (dd) { var day = dayRec(dd); newly.forEach(function (m) { day.missions.push(m.id); dd.stars += 3; dd.totalStars += 3; day.stars += 3; }); });
    newly.forEach(function (m) { toast('🎯 미션 완료! ' + m.label + ' (+3⭐)'); });
    notify('mission', newly);
  }

  /* ---------- 스티커 ---------- */
  var STICKERS = ['🦁', '🐯', '🐼', '🐨', '🦊', '🐰', '🐻', '🐸', '🐵', '🦄', '🐬', '🐢', '🦋', '🐝', '🐙', '🦖', '🦕', '🐳', '🦩', '🦜', '🍓', '🍉', '🍩', '🍦', '🎈', '🎁', '🚀', '🛸', '🚂', '🚁', '⛵', '🏰', '🌈', '⭐', '🌙', '☀️', '🌸', '🍀', '🎸', '🥁', '⚽', '🏀', '🎯', '🧸', '🪁', '🎠', '🎡', '🎢', '🧁', '🍭'];
  var STICKER_COST = 5;

  /* ---------- 효과음 (WebAudio) ---------- */
  var actx = null;
  function ctx() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (actx && actx.state === 'suspended') actx.resume(); return actx; }
  function tone(freq, dur, type, when, gain) {
    var st = meta().settings;
    var c = ctx(); if (!c || st.sfx === false || st.mute) return;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    var t = c.currentTime + (when || 0);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  /* 소리를 꺼 두어도 맞고 틀림을 알 수 있게 폰을 짧게 울린다 */
  function buzz(pattern) {
    try { if (meta().settings.vibrate !== false && navigator.vibrate) navigator.vibrate(pattern); } catch (e) { }
  }
  var sfx = {
    click: function () { tone(600, 0.08, 'triangle'); },
    correct: function () { tone(660, 0.12, 'sine'); tone(880, 0.12, 'sine', 0.12); tone(1320, 0.2, 'sine', 0.24); buzz(40); },
    wrong: function () { tone(220, 0.25, 'sawtooth', 0, 0.12); tone(180, 0.3, 'sawtooth', 0.15, 0.12); buzz([60, 70, 60]); },
    win: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, 0.18, 'triangle', i * 0.13); }); buzz([50, 60, 50, 60, 120]); },
    star: function () { tone(1200, 0.1, 'sine'); tone(1600, 0.15, 'sine', 0.08); },
    pop: function () { tone(400, 0.06, 'square', 0, 0.08); },
    note: function (freq, dur) { tone(freq, dur || 0.4, 'triangle', 0, 0.3); },
    drum: function () { var c = ctx(); if (!c) return; var b = c.createBuffer(1, c.sampleRate * 0.15, c.sampleRate); var d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); var s = c.createBufferSource(); s.buffer = b; var g = c.createGain(); g.gain.value = 0.4; s.connect(g); g.connect(c.destination); s.start(); },
    unlock: function () { ctx(); }
  };
  document.addEventListener('pointerdown', function () { ctx(); }, { once: true });

  /* ---------- 화면 꺼짐 방지 (Screen Wake Lock) ----------
     따라 쓰기·책 읽기·칠교 도중 화면이 어두워지거나 꺼지지 않게, 아이가 화면을 만지는 동안만 켜 둔다.
     3분 동안 손대지 않으면 풀어 기기가 원래대로 꺼지게 한다. 사용 시간 제한·눈 쉬기 알림은 그대로다.
     잠금은 바깥 화면(키즈랩) 하나가 맡고, 앱 창(iframe)은 바깥에 신호만 보낸다. */
  var wakeLock = null, wakeTimer = null, wakeLast = 0, AWAKE_MS = 180000;
  function wakeRelease() { if (wakeTimer) { clearTimeout(wakeTimer); wakeTimer = null; } if (wakeLock) { try { wakeLock.release(); } catch (e) { } wakeLock = null; } }
  function awakePing() {
    try { if (window.top !== window && window.top.KidLab && window.top.KidLab.awakePing) return window.top.KidLab.awakePing(); } catch (e) { }
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    wakeLast = Date.now();
    if (!wakeLock) {
      navigator.wakeLock.request('screen').then(function (l) { wakeLock = l; l.addEventListener('release', function () { if (wakeLock === l) wakeLock = null; }); }).catch(function () { });
    }
    if (wakeTimer) clearTimeout(wakeTimer);
    wakeTimer = setTimeout(wakeRelease, AWAKE_MS);
  }
  var awakeThrottle = 0;
  function onActivity() { var t = Date.now(); if (t - awakeThrottle < 5000) return; awakeThrottle = t; awakePing(); }
  document.addEventListener('pointerdown', onActivity, { passive: true });
  document.addEventListener('keydown', onActivity);
  document.addEventListener('visibilitychange', function () {
    if (window.top !== window) return;
    /* 다른 앱에 갔다 오면 잠금이 풀린다. 최근에 쓰고 있었으면 다시 건다 */
    if (document.visibilityState === 'visible' && Date.now() - wakeLast < AWAKE_MS) { awakeThrottle = 0; awakePing(); }
  });

  /* ---------- 기록 보존 요청 (Storage API) ----------
     기록은 이 기기의 브라우저 저장소에만 있다. 저장 공간이 모자라거나(크롬), 7일 동안 안 쓰면(아이폰·아이패드 사파리, 홈 화면에 설치한 앱은 예외)
     브라우저가 지울 수 있다. "지우지 말 것"을 요청해 둔다. 파이어폭스는 허락 창을 띄우므로 보호자 설정의 단추로만 요청한다. */
  function storageStatus() {
    if (!navigator.storage || !navigator.storage.persisted) return Promise.resolve('unsupported');
    return navigator.storage.persisted().then(function (p) { return p ? 'persisted' : 'not'; }).catch(function () { return 'unsupported'; });
  }
  function requestPersist() {
    if (!navigator.storage || !navigator.storage.persist) return Promise.resolve(false);
    return navigator.storage.persist().catch(function () { return false; });
  }
  if (window.top === window && !/Firefox\//.test(navigator.userAgent)) {
    storageStatus().then(function (st) { if (st === 'not') requestPersist(); });
  }

  /* ---------- 화면 크기 ----------
     아이들이 두 손가락으로 확대하면 화면이 반쯤 밀린 채 남아 엉망이 되곤 했다.
     손으로 확대·축소는 막고, 크기는 보호자 설정의 단추로만 바꾼다.
     크기는 화면 설정(viewport)의 폭을 기기 폭 ÷ 배율로 정해서 바꾼다 → 브라우저 확대와 달리 레이아웃이 그 폭에 맞춰 다시 짜인다.
     PC 브라우저는 이 설정을 무시하므로(Ctrl +/− 를 쓴다) 손가락 기기에서만 쓴다. */
  var TOUCH_DEV = (navigator.maxTouchPoints || 0) > 0 && !(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  var UI_SCALES = [0.85, 1, 1.15, 1.3];
  function uiScale() { var v = parseFloat(meta().settings.uiScale); return UI_SCALES.indexOf(v) >= 0 ? v : 1; }
  function applyUiScale() {
    if (window.top !== window) return;                       /* 앱 창(iframe)은 바깥 화면을 따른다 */
    var mv = document.querySelector('meta[name="viewport"]'); if (!mv) return;
    var sc = TOUCH_DEV ? uiScale() : 1, c;
    if (sc === 1) c = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
    else {
      var land = window.matchMedia && matchMedia('(orientation: landscape)').matches;
      var dev = land ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
      /* 앱들은 폭 320까지 맞춰 두었다. 작은 폰에서 크게 하면 그보다 좁아지지 않게 배율을 줄인다 */
      if (sc > 1 && dev / sc < 320) sc = Math.max(1, dev / 320);
      sc = Math.round(sc * 1000) / 1000;
      c = sc === 1 ? 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
        : 'width=' + Math.round(dev / sc) + ', initial-scale=' + sc + ', minimum-scale=' + sc + ', maximum-scale=' + sc + ', user-scalable=no, viewport-fit=cover';
    }
    if (mv.getAttribute('content') !== c) mv.setAttribute('content', c);
  }
  if (TOUCH_DEV) {
    /* iPad·iPhone 사파리는 user-scalable=no 를 무시하므로 두 손가락 동작을 직접 막는다 (앱 창 안에서도) */
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) { document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false }); });
    document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
    if (window.top === window) {
      applyUiScale();
      try { matchMedia('(orientation: portrait)').addEventListener('change', applyUiScale); } catch (e) { }
    }
  }

  /* ---------- 음성 (Web Speech API) ---------- */
  var voices = [];
  function loadVoices() { try { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; } catch (e) { voices = []; } }
  if (window.speechSynthesis) { loadVoices(); try { speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) { speechSynthesis.onvoiceschanged = loadVoices; } }
  var IOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  /* iPad·iPhone에는 장난감 목소리(Grandma, Rocko 등)와 아직 내려받지 않은 목소리가 섞여 있다.
     그 나라 말의 기본 목소리 → 기기 안 목소리 순으로 고르고, 장난감 목소리는 뺀다. 못 고르면 lang만 정해 기기에 맡긴다. */
  var NOVELTY = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Junior|Kathy|Fred|Ralph)\b/i;
  function pickVoice(lang) {
    var pre = lang.toLowerCase().slice(0, 2);
    var v = voices.filter(function (x) { return x.lang && x.lang.replace('_', '-').toLowerCase().indexOf(pre) === 0 && !NOVELTY.test(x.name || ''); });
    if (!v.length) return null;
    var exact = v.filter(function (x) { return x.lang.replace('_', '-').toLowerCase() === lang.toLowerCase(); });
    if (exact.length) v = exact;
    return v.filter(function (x) { return x.default; })[0] || v.filter(function (x) { return x.localService; })[0] || v[0];
  }
  /* iPad·iPhone은 터치 안에서 한 번 말해야 그 뒤의 음성(문제 읽기처럼 잠깐 뒤에 나오는 것)을 허락한다.
     첫 터치 때 소리 없는 짧은 음성을 한 번 내서 풀어 둔다. 앱 창(iframe)마다 따로 풀어야 한다. */
  var ttsUnlocked = false;
  function unlockTTS() {
    if (ttsUnlocked || !window.speechSynthesis) return;
    ttsUnlocked = true;
    try { var z = new SpeechSynthesisUtterance(' '); z.volume = 0; z.lang = 'ko-KR'; speechSynthesis.speak(z); } catch (e) { }
  }
  if (IOS) ['touchend', 'click'].forEach(function (t) { document.addEventListener(t, unlockTTS, { capture: true, passive: true }); });
  /* 안드로이드 Chrome은 cancel() 바로 뒤의 speak()를 자주 버리고(계산기처럼 키마다 말할 때 무음),
     가끔 음성 엔진이 멈춘(paused) 채로 남는다. 말하는 중일 때만 끊고 잠깐 뒤에 말하며, 늘 resume()을 먼저 부른다.
     iPad·iPhone은 지연하면 터치 밖이 되어 막힐 수 있으므로 끊고 바로 말한다.
     빠르게 여러 번 부르면 마지막 것만 말한다. */
  var EMOJI_RE = null;
  try { EMOJI_RE = new RegExp('[\\p{Extended_Pictographic}\\u{1F1E6}-\\u{1F1FF}\\u{1F3FB}-\\u{1F3FF}\\uFE0F\\u200D\\u20E3]', 'gu'); } catch (e) { EMOJI_RE = null; }
  function stripEmoji(t) {
    t = String(t);
    if (EMOJI_RE) t = t.replace(EMOJI_RE, '');
    return t.replace(/\s{2,}/g, ' ').trim();
  }
  var speakSeq = 0, lastUtter = null;
  /* 메뉴를 누르면 이름을 말한다. 곧바로 이어지는 안내가 그 이름을 자르지 않게, 이름이 끝나면 말한다.
     안내에 이름이 그대로 들어 있으면("몇 개일까?" → "몇 개일까요?") 두 번 듣지 않게 바로 바꿔 말한다. */
  var labelUtter = null, labelAt = 0, labelText = '';
  function bare(t) { return String(t).replace(/[^가-힣0-9A-Za-z]|요(?![가-힣])/g, ''); }
  function speakLabel(name, more) {
    var t = String(name).replace(/\s*\([\d\s\/~]*\)/g, '').replace(/([가-힣]+)↔/g, function (m, w) { return w + josa(w, '과/와') + ' '; });
    if (!speak(t + (more ? (/[?!.]$/.test(t) ? ' ' : '. ') + more : ''))) return;
    labelUtter = lastUtter; labelAt = Date.now(); labelText = bare(name);
  }
  function speak(text, opts) {
    opts = opts || {};
    var st = meta().settings;
    if (!window.speechSynthesis || st.tts === false || st.mute || !text) return false;
    /* 이모지는 읽지 않는다. 안드로이드 등은 "😊"를 "웃는 얼굴"처럼 이름으로 읽어 문장이 어색해진다 */
    text = stripEmoji(text);
    if (!text) return false;
    try {
      var u = new SpeechSynthesisUtterance(text);
      var lang = opts.lang || 'ko-KR';
      /* 부모가 고른 말 속도를 기준으로 삼는다 (기본 0.9) */
      var base = st.rate || 0.9;
      u.lang = lang; u.rate = (opts.rate ? opts.rate / 0.9 : 1) * base; u.pitch = opts.pitch || 1.1;
      if (!voices.length) loadVoices();
      var v = pickVoice(lang);
      if (v) u.voice = v;
      var my = ++speakSeq;
      var go = function () {
        if (my !== speakSeq) return;
        /* 다 말한 뒤에 할 일. 끝났다는 신호가 안 오는 기기도 있어 넉넉히 기다렸다가 넘어간다 */
        if (opts.then) {
          var over = false, fin = function () { if (over) return; over = true; if (my === speakSeq) opts.then(); };
          u.onend = fin; setTimeout(fin, 1500 + text.length * 260 / u.rate);
        }
        try { speechSynthesis.resume(); } catch (e) { }
        lastUtter = u; /* 말하는 도중 가비지 수거로 끊기지 않게 잡아 둔다 */
        speechSynthesis.speak(u);
        ttsUnlocked = true;
      };
      if (labelUtter && Date.now() - labelAt < 500 && (speechSynthesis.speaking || speechSynthesis.pending) && bare(text).indexOf(labelText) < 0) {
        labelUtter.onend = go; labelUtter = null; setTimeout(function () { if (lastUtter !== u) go(); }, 2600);
      } else if (speechSynthesis.speaking || speechSynthesis.pending) {
        speechSynthesis.cancel();
        if (IOS) go(); else setTimeout(go, 80);
      } else go();
      return true;
    } catch (e) { return false; }
  }
  /* 읽기를 멈춘다. 곧 말하려고 기다리던 것도 함께 취소한다 */
  function stopSpeak() { speakSeq++; try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { } }
  function speakEn(text) { return speak(text, { lang: 'en-US', rate: 0.85 }); }

  /* ---------- 숫자를 한국말로 읽기 ----------
     12345 → "만 이천삼백사십오", 3.14 → "삼 점 일사", -5 → "마이너스 오" */
  var KO_D = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  var KO_U = ['', '십', '백', '천'];
  var KO_G = ['', '만', '억', '조', '경'];
  function koGroup4(x) {
    var out = '';
    for (var i = 3; i >= 0; i--) {
      var d = Math.floor(x / Math.pow(10, i)) % 10;
      if (!d) continue;
      out += (d === 1 && i > 0 ? '' : KO_D[d]) + KO_U[i];
    }
    return out;
  }
  function koInt(n) {
    n = Math.trunc(Math.abs(n));
    if (n === 0) return '영';
    var parts = [], g = 0;
    while (n > 0 && g < KO_G.length) {
      var x = n % 10000; n = Math.floor(n / 10000);
      if (x) parts.unshift((g === 1 && x === 1 ? '' : koGroup4(x)) + KO_G[g]);
      g++;
    }
    return parts.join(' ');
  }
  /* 소수점 아래는 한 자리씩 읽는다 */
  function numToKo(v) {
    if (v === '' || v == null) return '영';
    var str = String(v);
    if (str === 'Infinity' || str === '-Infinity' || str === 'NaN') return '셀 수 없는 수';
    var neg = str.charAt(0) === '-';
    if (neg) str = str.slice(1);
    str = str.replace(/,/g, '');
    var dot = str.indexOf('.');
    var ip = dot < 0 ? str : str.slice(0, dot);
    var fp = dot < 0 ? '' : str.slice(dot + 1);
    var out = koInt(parseFloat(ip) || 0);
    if (fp) {
      out += ' 점';
      for (var i = 0; i < fp.length; i++) out += ' ' + (fp.charAt(i) === '0' ? '영' : KO_D[+fp.charAt(i)]);
    }
    return (neg ? '마이너스 ' : '') + out;
  }
  /* 받침에 따라 조사를 고른다. josa(5, '을/를') → '를' (오를) */
  function josa(word, pair) {
    var parts = String(pair).split('/');
    var w = String(word);
    if (/[0-9]$/.test(w) || /^-?[0-9.,]+$/.test(w)) w = numToKo(w);   /* 숫자면 읽는 소리로 판단 */
    var ch = w.replace(/\s+$/, '').slice(-1);
    var code = ch.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) return parts[0];
    /* '으로/로'는 ㄹ 받침 뒤에도 '로' (일로, 칠로, 연필로) */
    if (parts[0] === '으로' && code % 28 === 8) return parts[1];
    return (code % 28) ? parts[0] : parts[1];   /* 받침 있으면 앞, 없으면 뒤 */
  }

  /* 1000000 → "1,000,000" */
  function comma(v) {
    var str = String(v); var neg = str.charAt(0) === '-'; if (neg) str = str.slice(1);
    var dot = str.indexOf('.');
    var ip = dot < 0 ? str : str.slice(0, dot);
    var fp = dot < 0 ? '' : str.slice(dot);
    return (neg ? '-' : '') + ip.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + fp;
  }

  /* ---------- UI 도우미 ---------- */
  function toast(msg, ms) {
    var t = el('div', { class: 'kl-toast', html: msg });
    document.body.appendChild(t);
    /* 글로만 뜨는 안내는 글을 모르는 아이가 놓친다. 앱 안에서 다른 말이 없으면 읽어 준다 */
    var at = speakSeq;
    if (APP_ID !== 'os' && /[가-힣]/.test(t.textContent)) setTimeout(function () { if (at === speakSeq) speak(t.textContent); }, 60);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 400); }, ms || 2200);
  }
  /* 5세 아이는 빨간색만으로는 틀린 줄 모른다.
     화면 가운데에 큰 ✗ 를 띄우고, 소리와 말로도 알려 준다. */
  var nopeAt = 0;
  function nope(msg, say) {
    var b = el('div', { class: 'kl-nope' }, [
      el('div', { class: 'mark', text: '✗' }),
      el('div', { class: 'txt', text: msg || '아니에요' })
    ]);
    document.body.appendChild(b);
    requestAnimationFrame(function () { b.classList.add('show'); });
    setTimeout(function () { b.classList.remove('show'); setTimeout(function () { b.remove(); }, 300); }, 850);
    sfx.wrong();
    var now = Date.now();
    if (say !== false && now - nopeAt > 1200) { nopeAt = now; speak(typeof say === 'string' ? say : '아니에요'); }
  }
  function yep(msg, say) {
    var b = el('div', { class: 'kl-nope good' }, [
      el('div', { class: 'mark', text: '○' }),
      el('div', { class: 'txt', text: msg || '맞았어요!' })
    ]);
    document.body.appendChild(b);
    requestAnimationFrame(function () { b.classList.add('show'); });
    setTimeout(function () { b.classList.remove('show'); setTimeout(function () { b.remove(); }, 300); }, 750);
    if (say) speak(typeof say === 'string' ? say : '맞았어요');
  }
  function floatStar(n) {
    var s = el('div', { class: 'kl-floatstar', text: '+' + n + ' ⭐' });
    document.body.appendChild(s);
    setTimeout(function () { s.remove(); }, 1300);
    sfx.star();
    var hs = document.querySelector('.kl-header .kl-stars');
    if (hs) { hs.textContent = '⭐ ' + data().stars; hs.classList.remove('bump'); void hs.offsetWidth; hs.classList.add('bump'); }
  }
  function confetti(n) {
    n = n || 80;
    var wrap = el('div', { class: 'kl-confetti' });
    var colors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c'];
    for (var i = 0; i < n; i++) {
      var p = el('i');
      p.style.left = Math.random() * 100 + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * 0.8) + 's';
      p.style.animationDuration = (1.6 + Math.random() * 1.2) + 's';
      p.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      wrap.appendChild(p);
    }
    document.body.appendChild(wrap);
    setTimeout(function () { wrap.remove(); }, 3200);
  }
  function header(opts) {
    opts = opts || {};
    var d = data(); var p = requireProfile();
    /* 런처 창 안에서 좁은 화면이면 창 제목과 겹치므로 제목을 감춘 얇은 머리말로 */
    var embedded = false;
    try { embedded = window.parent && window.parent !== window; } catch (e) { }
    /* 키즈랩 창 안에서는 창 제목줄이 이미 이름을 보여 주므로 머리말을 숨긴다 (태블릿에서 두 줄을 차지했다) */
    var compact = embedded;
    if (embedded) document.documentElement.classList.add('in-win');
    COVER.icon = opts.icon || ''; COVER.title = opts.title || document.title;
    var h = el('div', { class: 'kl-header' + (compact ? ' compact' : '') }, [
      el('div', { class: 'kl-title', html: '<span class="kl-icon">' + (opts.icon || '') + '</span> ' + esc(opts.title || document.title) }),
      el('div', { class: 'kl-right' }, [
        el('button', { class: 'kl-mini', title: '소리 듣기', text: '🔊', onclick: function () { if (opts.say) speak(opts.say); else speak(opts.title || document.title); } }),
        el('span', { class: 'kl-stars', text: '⭐ ' + d.stars }),
        el('span', { class: 'kl-avatar', text: p.avatar })
      ])
    ]);
    document.body.insertBefore(h, document.body.firstChild);
    return h;
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') notify('close'); });
  /* 문제 글 안에 넣은 [data-say] 단추는 눌러도 답이 되지 않고 소리만 낸다.
     함수 없이 글로만 된 문제라 오답 노트에 그대로 저장할 수 있다. */
  /* ---------- 터치 보완 ----------
     아이가 누를 때 손가락이 조금 미끄러지면 브라우저가 누름(click)을 취소해 몇 번 눌러야 되는 일이 있다.
     단추를 짧게(0.8초 안) 눌렀고 손가락이 12px 안에서만 움직였고 화면이 전혀 스크롤되지 않았는데
     click이 오지 않았으면, 대신 한 번 눌러 준다.
     스크롤하려고 끈 경우(화면이나 안쪽 칸이 1px이라도 움직임)에는 절대 누르지 않는다.
     진짜 click이 늦게 오면 그것은 버려 두 번 눌리지 않게 한다.
     그리기 판(canvas)·칠교 조각(svg)처럼 끌어서 쓰는 곳은 건드리지 않는다. */
  (function () {
    var TAP = 'button, .kl-choice, .kl-menu-item, [role="button"]';
    var SLOP = 12, HOLD = 800;
    var cur = null, recent = null, watching = null;
    function near(a, b) { return Math.abs(a[0] - b[0]) <= SLOP && Math.abs(a[1] - b[1]) <= SLOP; }
    /* 누른 단추를 감싼 모든 칸과 문서의 스크롤 위치를 적어 둔다 */
    function snap(t) {
      var out = [], n = t;
      while (n && n.nodeType === 1) { out.push([n, n.scrollTop, n.scrollLeft]); n = n.parentElement; }
      var se = document.scrollingElement || document.documentElement;
      out.push([se, se.scrollTop, se.scrollLeft]);
      out.push([null, window.scrollX, window.scrollY]);
      return out;
    }
    function scrolled(list) {
      return list.some(function (r) {
        if (!r[0]) return Math.abs(window.scrollX - r[1]) > 0.5 || Math.abs(window.scrollY - r[2]) > 0.5;
        return Math.abs(r[0].scrollTop - r[1]) > 0.5 || Math.abs(r[0].scrollLeft - r[2]) > 0.5;
      });
    }
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || !e.isPrimary) { cur = null; return; }
      var t = e.target && e.target.closest ? e.target.closest(TAP) : null;
      if (!t || t.disabled || t.closest('canvas, svg.tan-svg, .sheet')) { cur = null; return; }
      cur = { el: t, id: e.pointerId, start: [e.clientX, e.clientY], last: [e.clientX, e.clientY], t: Date.now(), clicked: false, sc: snap(t), moved: false };
    }, { capture: true, passive: true });
    document.addEventListener('pointermove', function (e) {
      if (!cur || e.pointerId !== cur.id) return;
      cur.last = [e.clientX, e.clientY];
      if (!near(cur.start, cur.last)) cur.moved = true;
    }, { capture: true, passive: true });
    document.addEventListener('scroll', function () { if (cur) cur.moved = true; if (watching) watching.moved = true; }, { capture: true, passive: true });
    function end(e) {
      if (!cur || e.pointerId !== cur.id) return;
      var c = cur; cur = null;
      if (e.type === 'pointerup') c.last = [e.clientX, e.clientY];
      if (c.moved || Date.now() - c.t > HOLD || !near(c.start, c.last) || scrolled(c.sc)) return;
      watching = c;
      /* 진짜 click은 보통 손을 뗀 직후 온다. 조금 기다렸다가, 그동안 스크롤도 없고 click도 없을 때만 대신 누른다 */
      setTimeout(function () {
        if (watching === c) watching = null;
        if (c.clicked || c.moved || scrolled(c.sc) || !document.contains(c.el) || c.el.disabled) return;
        recent = { el: c.el, until: Date.now() + 700 };
        c.el.click();
      }, 320);
    }
    document.addEventListener('pointerup', end, { capture: true, passive: true });
    document.addEventListener('pointercancel', end, { capture: true, passive: true });
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest(TAP) : null;
      if (watching && t && (t === watching.el || watching.el.contains(t))) watching.clicked = true;
      if (cur && t && (t === cur.el || cur.el.contains(t))) cur.clicked = true;
      /* 대신 눌러 준 뒤에 늦게 온 진짜 click은 버린다 */
      if (recent && e.isTrusted && t === recent.el && Date.now() < recent.until) { e.stopImmediatePropagation(); e.preventDefault(); recent = null; }
    }, true);
  })();

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-say]') : null;
    if (!t) return;
    e.stopPropagation(); e.preventDefault();
    sfx.click();
    speak(t.getAttribute('data-say'), { lang: t.getAttribute('data-lang') || 'ko-KR' });
  }, true);

  /* ---------- 퀴즈 엔진 ---------- */
  /* runQuiz({ el, total, mode, make(i, level)->{prompt, say, sayLang, choices:[{html,correct,say,sayLang}], cols, big}, onFinish(score,total) }) */
  /* 문제와 보기를 합쳐 같은 문제인지 가린다.
     소리나 그림 크기처럼 화면 글자만으로 구분되지 않는 문제는 앱이 q.key로 알려준다. */
  function qkey(q) {
    if (q.key) return 'k:' + q.key;
    var ch = (q.choices || []).map(function (c) { return String(c.html); }).sort().join('~');
    return String(q.prompt || '') + '|' + String(q.say || '') + '|' + ch;
  }
  /* 보기 안에 똑같은 것이 섞였는지 ('다른 것 찾기'처럼 일부러 같게 낸 문제는 제외) */
  function hasDupChoice(q) {
    if (q.allowDupChoices) return false;
    var seen = {}, ch = q.choices || [];
    for (var i = 0; i < ch.length; i++) { var h = String(ch[i].html); if (seen[h]) return true; seen[h] = 1; }
    return false;
  }
  /* 한 라운드에 낼 문제를 미리 뽑는다. 같은 문제가 또 나오면 다시 뽑고,
     낼 수 있는 문제가 라운드 길이보다 적으면 몇 번 시도한 뒤 그대로 낸다. */
  function buildRound(cfg, total, level) {
    var used = {}, out = [], prev = '';
    for (var i = 0; i < total; i++) {
      var q = cfg.make(i, level), best = null, spare = null, ok = false;
      for (var t = 0; t < 40; t++) {
        if (!hasDupChoice(q)) {
          if (!used[qkey(q)]) { ok = true; break; }
          /* 낼 수 있는 문제가 라운드보다 적을 때라도 바로 앞 문제와 겹치지는 않게 */
          if (qkey(q) !== prev) best = q; else spare = spare || q;
        }
        q = cfg.make(i, level);
      }
      if (!ok) q = best || spare || q;
      prev = qkey(q);
      used[prev] = 1;
      out.push(q);
    }
    return out;
  }

  /* ---------- 무엇을 하라는 문제인지 ----------
     카드에는 "🧸 인형"만 있고 질문은 소리로만 나오거나, 거꾸로 소리로는 "가" 한 글자만 나오면 아이는 할 일을 모른다.
     q.ask에 할 일을 적는다. 없으면 말(say)이나 카드 글에서 찾아, 화면과 소리 양쪽에 꼭 나오게 한다. */
  var ASKS = /(까요|나요|은|는|것|을|를|면|개|요)\s*\?|얼마|골라|찾아|눌러|어느|무엇|무슨|몇|누구|어떤|어떻|어디/;
  function plain(html) { return el('div', { html: String(html || '').replace(/<(div|small|br|p)\b/g, ' <$1') }).textContent.replace(/\s+/g, ' ').trim(); }
  function askOf(q) {
    var card = plain(q.prompt) + ' ' + plain(q.sub), ko = !q.sayLang || q.sayLang === 'ko-KR', say = ko ? String(q.say || '') : '';
    var last = (say.match(/[^.!?]+[.!?]*/g) || []).pop() || '', said = ASKS.test(say);
    last = last.trim();
    /* "🐘 코끼리" 밑에 "코끼리는 어디에 살까요?" 대신 "어디에 살까요?" */
    var word = card.replace(/[^가-힣 ]/g, '').trim();
    if (word && last.indexOf(word) === 0) last = last.slice(word.length).replace(/^(은|는|이|가)?\s+/, '');
    return {
      /* 카드에 질문이 없으면 보여 줄 줄 */
      show: q.ask ? (card.indexOf(q.ask) < 0 ? q.ask : '') : !ASKS.test(card) && ASKS.test(last) && (/까요/.test(last) || !/[=＝]/.test(card)) ? last : '',
      /* 소리에 질문이 없으면 먼저 말할 줄 */
      tell: said ? '' : q.ask || (ASKS.test(plain(q.sub)) ? plain(q.sub) : !/</.test(q.prompt) && ASKS.test(q.prompt) ? q.prompt : '')
    };
  }

  function runQuiz(cfg) {
    var lastTell = '';
    var root = typeof cfg.el === 'string' ? document.querySelector(cfg.el) : cfg.el;
    var total = cfg.total || 8, idx = 0, score = 0, tries = 0, locked = false;
    var level = cfg.level || (cfg.mode ? getLevel(cfg.mode) : 1);
    var questions = buildRound(cfg, total, level);
    /* 지난번에 틀린 문제를 앞쪽 두 자리에 다시 낸다 */
    if (cfg.review !== false) {
      var again = takeWrongs(cfg.mode, Math.min(2, Math.max(0, total - 1)));
      again.forEach(function (rq, i) { rq.__wkey = rq.key; delete rq.key; questions[i] = rq; });
    }
    root.innerHTML = '';
    var dots = el('div', { class: 'kl-dots' });
    for (var i = 0; i < total; i++) dots.appendChild(el('i'));
    var stage = el('div', { class: 'kl-stage quiz' });
    var lvTag = el('div', { class: 'kl-level', text: cfg.mode ? ('단계 ' + level) : '' });
    root.appendChild(el('div', { class: 'kl-quiztop' }, [dots, lvTag]));
    root.appendChild(stage);
    function next() {
      if (idx >= total) return finish();
      if (!stage.isConnected) return;
      var q = questions[idx]; tries = 0; locked = false;
      stage.innerHTML = '';
      dots.children[idx].className = 'now';
      /* 놀이판 위에 흰 문제 카드(ask)와 보기 말들 */
      var ask = el('div', { class: 'kl-ask' }); stage.appendChild(ask);
      if (q.review) ask.appendChild(el('div', { class: 'kl-again', text: '🔁 지난번에 어려웠던 문제예요' }));
      var promptEl = el('div', { class: 'kl-prompt' + (q.big ? ' big' : ''), html: q.prompt });
      if (q.say || q.play) { promptEl.classList.add('speakable'); promptEl.addEventListener('click', function () { ask1(q); }); }
      ask.appendChild(promptEl);
      var todo = askOf(q);
      if (q.sub) ask.appendChild(el('div', { class: 'kl-sub', html: q.sub }));
      if (todo.show) ask.appendChild(el('div', { class: 'kl-sub todo', text: todo.show }));
      var fb = el('div', { class: 'kl-feedback' });
      ask.appendChild(fb);
      var grid = el('div', { class: 'kl-choices cols' + (q.cols || Math.min(q.choices.length, 4)) });
      q.choices.forEach(function (c) {
        var b = el('button', { class: 'kl-choice' + (c.cls ? ' ' + c.cls : ''), html: c.html });
        b.addEventListener('click', function () {
          if (locked) return;
          if (c.say) speak(c.say, { lang: c.sayLang || q.sayLang || 'ko-KR' });
          else if (c.correct) stopSpeak();   /* 보기를 읽어 주던 중이면 멈춘다 */
          if (c.correct) {
            locked = true; sfx.correct(); b.classList.add('right');
            b.classList.add('right-mark');
            fb.className = 'kl-feedback good'; fb.textContent = tries === 0 ? '⭕ 맞았어요!' : '⭕ 이제 맞았어요!';
            if (q.__wkey) { if (tries === 0) clearWrong(cfg.mode, q.__wkey); }
            else if (tries > 0) addWrong(cfg.mode, q);
            dots.children[idx].className = tries === 0 ? 'ok' : 'ok2';
            if (tries === 0) score++;
            addStar(1); event(APP_ID, "correct");
            if (q.onCorrect) q.onCorrect();
            /* 설명이 있는 문제는 짧게 짚어 주고, 아이가 "다음"을 눌러야 넘어간다 */
            if (q.explain) { showExplain(q); return; }
            /* 까닭을 보여 주는 문제는 q.hold 만큼 더 머문다 */
            setTimeout(function () { idx++; next(); }, q.hold || 900);
          } else {
            tries++;
            b.classList.add('wrong', 'wrong-mark');
            nope('아니에요', tries === 1 ? '아니에요. 다시 한번 골라 볼까요?' : '아니에요');
            fb.className = 'kl-feedback bad';
            fb.textContent = '❌ 아니에요. 다시 골라 보세요' + (tries >= 2 ? ' (노란 칸을 보세요)' : '');
            if (q.onWrong) q.onWrong(c);
            if (tries === 1 && !q.__wkey) addWrong(cfg.mode, q);
            /* 두 번 틀리면 정답 칸을 살짝 알려 준다 */
            if (tries >= 2) {
              var kids = grid.children;
              for (var gi = 0; gi < kids.length; gi++) {
                if (q.choices[gi] && q.choices[gi].correct) kids[gi].classList.add('hintme');
              }
            }
            setTimeout(function () { b.classList.add('dim'); b.classList.remove('wrong'); }, 500);
          }
        });
        grid.appendChild(b);
      });
      stage.appendChild(grid);
      /* 할 일 → 문제 → 보기 차례로 들려준다. 같은 할 일은 한 판에 한 번만 */
      setTimeout(function () {
        if (questions[idx] !== q || locked || !stage.isConnected) return;
        var auto = function () { if (questions[idx] === q && !locked && (q.play || cfg.autoSay !== false)) ask1(q); };
        if (todo.tell && todo.tell !== lastTell) { lastTell = todo.tell; if (!speak(todo.tell, { then: auto })) auto(); } else auto();
      }, 250);
      if (q.after) q.after(stage);
    }
    function ask1(q) {
      if (q.play) q.play();
      if (q.say) speak(q.say, { lang: q.sayLang || 'ko-KR', then: (q.read == null ? cfg.read : q.read) ? function () { readChoices(q, 0); } : null });
    }
    /* 글만 있는 보기는 글을 못 읽는 아이가 고를 수 없다. 하나씩 짚어 가며 읽어 준다 (누르면 바로 멈춘다) */
    function readChoices(q, i) {
      var c = q.choices[i], b = stage.querySelectorAll('.kl-choice')[i];
      if (!c || !b || questions[idx] !== q || locked || !stage.isConnected) return;
      var t = c.say && !c.sayLang ? c.say : stripEmoji(plain(c.html));
      if (!/[가-힣]/.test(t)) return;
      b.classList.add('reading'); setTimeout(function () { b.classList.remove('reading'); }, 1200);
      speak(t, { then: function () { readChoices(q, i + 1); } });
    }
    function showExplain(q) {
      var card = el('div', { class: 'kl-explain' }, [el('div', { class: 'kl-explain-body', html: q.explain })]);
      var go = el('button', { class: 'kl-btn primary kl-explain-next', text: idx + 1 < total ? '다음 ▶' : '결과 보기 ▶' });
      go.addEventListener('click', function () { if (go.disabled) return; go.disabled = true; sfx.click(); idx++; next(); });
      card.appendChild(go);
      stage.appendChild(card);
      try { card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { }
      setTimeout(function () { if (card.isConnected) speak(q.explainSay || card.querySelector('.kl-explain-body').textContent); }, 700);
    }
    function finish() {
      stampToast(addActivity());
      /* 판이 끝날 때 점수를 앱에 알려 준다 (기록용) */
      if (cfg.onDone) { try { cfg.onDone(score, total); } catch (e) { } }
      stage.innerHTML = '';
      var pct = score / total;
      var up = false, here = stage.isConnected;
      if (cfg.mode && pct >= 0.75 && level < (cfg.maxLevel || 5)) { setLevel(cfg.mode, level + 1); up = true; }
      var msg = pct === 1 ? '완벽해요! 🌟' : pct >= 0.75 ? '아주 잘했어요! 👏' : pct >= 0.5 ? '잘했어요! 😊' : '다시 해볼까요? 💪';
      var res = el('div', { class: 'kl-result' }, [
        el('div', { class: 'kl-result-emoji', text: pct === 1 ? '🏆' : pct >= 0.75 ? '🎉' : pct >= 0.5 ? '😄' : '🙂' }),
        el('div', { class: 'kl-result-title', text: msg }),
        el('div', { class: 'kl-result-score', html: '⭐ ' + score + ' / ' + total + (up ? '<div class="kl-levelup">🎊 단계 ' + (level + 1) + josa(level + 1, '으로/로') + ' 올라갔어요!</div>' : '') }),
        el('div', { class: 'kl-row' }, [
          el('button', { class: 'kl-btn primary', text: '🔁 한 번 더', onclick: function () { sfx.click(); runQuiz(cfg); } }),
          el('button', { class: 'kl-btn', text: '🏠 처음으로', onclick: function () { sfx.click(); if (cfg.onFinish) cfg.onFinish(score, total); } })
        ])
      ]);
      stage.appendChild(res);
      if (pct >= 0.75) { if (here) { sfx.win(); confetti(); } if (up) event(APP_ID, 'levelup'); }
      if (here) speak(msg);
      event(APP_ID, 'round');
    }
    next();
  }

  /* ---------- 과목마다 자기 색 ----------
     앱 안쪽은 과목 색의 방이다. 색은 app.css의 body[data-g=…]에 있고, 묶음은 shared/apps.js의 KIDLAB_GROUPS와 같다(테스트 I25가 견준다). */
  var ROOM = {
    kor: 'hangul batchim wordmake sounds sentence books listen passage sequence vocab korean hanja classic',
    math: 'math shapes clock calc blocks space wordmath memory think maze arcade',
    eng: 'english phonics esent ebooks',
    life: 'science earth world money daily feelings safety shop diary timer',
    make: 'draw music story coding aidraw aiteach media typing'
  };
  for (var room in ROOM) if ((' ' + ROOM[room] + ' ').indexOf(' ' + APP_ID + ' ') >= 0) document.body.setAttribute('data-g', room);

  /* 앱 표지: 진한 색 책 표지에 흰 액자와 흰 제목. cover()는 이 앱의 이름, cover({ icon, title, sub })는 정한 글 */
  function cover(o) {
    o = o || {};
    return el('div', { class: 'kl-cover' }, [
      el('div', { class: 'pic', html: o.icon || COVER.icon }),
      el('div', { class: 'tx' }, [el('div', { class: 't', text: o.title || COVER.title }), el('div', { class: 's', text: o.sub || '무엇을 할까요?' })])
    ]);
  }
  /* 아직 아무것도 없을 때: 빈 화면 대신 무엇을 하면 되는지 */
  function empty(icon, text) { return el('div', { class: 'kl-empty' }, [el('div', { class: 'e', text: icon }), el('div', { text: text })]); }

  /* ---------- 화면에 다 보이게 ----------
     앱 안에서 스크롤되는 것은 페이지가 아니라 main이다.
     ① 새 화면은 처음부터 보인다. 뒤로 단추로 목록에 돌아오면 보던 자리로 간다.
     ② 답 단추가 화면 밖으로 밀리면 조금씩 줄여 가며 맞춘다. 넓고 낮은 화면(태블릿·PC 창)에서는 문제와 보기를 옆으로 나란히 놓는다. */
  var MAIN = document.querySelector('main'), spots = {}, lastSig = '', wentBack = false;
  function toTop() { if (MAIN) MAIN.scrollTop = 0; scrollTo(0, 0); }
  function sig() { return [].map.call(MAIN.children, function (c) { return c.className; }).join('|') + '#' + ((MAIN.querySelector('.kl-prompt, .shelf-name, .kl-cover .t') || {}).textContent || '').replace(/\d/g, ''); }
  function fits() { return MAIN.scrollHeight <= MAIN.clientHeight + 4; }
  function fitScreen() {
    if (!MAIN) return;
    var quiz = MAIN.querySelector('.kl-stage.quiz'), i;
    if (quiz) {
      if (quiz.querySelector('.kl-explain')) return;   /* 풀이가 붙으면 그쪽으로 옮겨 가 보여 주므로 그대로 둔다 */
      var steps = MAIN.clientWidth >= 740 ? ['', 't1', 'side', 'side t1', 'side t1 t2', 'side t1 t2 t3', 'side t1 t2 t3 t4'] : ['', 't1', 't1 t2', 't1 t2 t3', 't1 t2 t3 t4'];
      for (i = 0; i < steps.length; i++) { quiz.className = 'kl-stage quiz ' + steps[i]; if (fits()) return; }
      return;
    }
    var box = MAIN.querySelector('.kl-stage, .bank, .drums, .ear'); if (!box) return;
    for (i = 100; i >= 60; i -= 5) { box.style.zoom = i === 100 ? '' : i / 100; if (fits()) return; }
  }
  if (MAIN) {
    var firstEl = MAIN.firstElementChild, waiting = 0;
    MAIN.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.kl-back')) wentBack = true; }, true);
    MAIN.addEventListener('scroll', function () { if (lastSig) spots[lastSig] = MAIN.scrollTop; }, { passive: true });
    new MutationObserver(function () {
      if (MAIN.firstElementChild !== firstEl) { firstEl = MAIN.firstElementChild; lastSig = sig(); MAIN.scrollTop = wentBack ? spots[lastSig] || 0 : 0; }
      wentBack = false;
      if (!waiting) waiting = requestAnimationFrame(function () { waiting = 0; fitScreen(); });
    }).observe(MAIN, { childList: true, subtree: true });
    window.addEventListener('resize', fitScreen);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitScreen);
  }

  /* ---------- 메뉴 도우미 ---------- */
  /* 놀이 이름을 적어 둔다. 부모 화면의 "앱별 단계"에서 이름으로 보여 주기 위해서다 */
  function modeNames() { try { return JSON.parse(localStorage.getItem('kidlab.names')) || {}; } catch (e) { return {}; } }
  function keepNames(items) {
    var all = modeNames(), mine = all[APP_ID] || {}, fresh = false;
    items.forEach(function (it) { var n = String(it.label).replace(/\s*\([\d\s\/~]*\)/, ''); if (it.mode && mine[it.mode] !== n) { mine[it.mode] = n; fresh = true; } });
    if (fresh) { all[APP_ID] = mine; try { localStorage.setItem('kidlab.names', JSON.stringify(all)); } catch (e) { } }
  }
  function menu(root, items, opts) {
    root = typeof root === 'string' ? document.querySelector(root) : root;
    /* 하위 메뉴가 먼저 놓은 뒤로 단추와 제목은 남긴다. 다른 것이 있으면 지난 화면이므로 모두 지운다 */
    if ([].some.call(root.children, function (c) { return !/kl-back|kl-prompt/.test(c.className); })) root.innerHTML = '';
    keepNames(items);
    var grid = el('div', { class: 'kl-menu tiles' + (items.length < 4 ? ' few' : ''), style: '--n:' + items.length });
    items.forEach(function (it) {
      var lv = it.mode ? getLevel(it.mode) : 0;
      var b = el('button', { class: 'kl-menu-item', style: it.color ? '--c:' + it.color : '' }, [
        el('div', { class: 'kl-menu-icon disc', text: it.icon }),
        /* 끝에 붙은 괄호는 작은 둘째 줄로 (낱말 카드 / 그림↔낱말) */
        el('div', { class: 'kl-menu-label', html: esc(it.label).replace(/ \(([^()]*[^()\d][^()]*)\)$/, ' <small>$1</small>') }),
        lv ? el('div', { class: 'kl-menu-level', text: '단계 ' + lv }) : null
      ]);
      /* say: 들어가서 무엇을 하면 되는지. 글을 모르는 아이는 이 말을 듣고 시작한다 */
      b.addEventListener('click', function () { sfx.click(); speakLabel(it.label, it.say); toTop(); it.run(); });
      grid.appendChild(b);
    });
    root.appendChild(grid);
    /* 뒤로 갈 곳이 없는 첫 메뉴에만 표지를 단다 (뒤로 단추를 나중에 다는 앱도 있어 한 박자 뒤에 본다) */
    Promise.resolve().then(function () { var page = root.closest('main') || root; if (grid.parentNode === root && !page.querySelector('.kl-back, .kl-cover')) root.insertBefore(cover(), root.firstChild); });
    return grid;
  }
  function backButton(fn) { var b = el('button', { class: 'kl-back', text: '◀ 뒤로', onclick: function () { sfx.click(); stopSpeak(); dropJobs(); fn(); } }); return b; }
  /* 두 번 틀리면 눌러야 할 것을 반짝여 준다 (퀴즈가 아닌 놀이용) */
  function hint(e) { if (e) e.classList.add('hintme'); }

  global.KidLab = {
    meta: meta, saveMeta: saveMeta, data: data, mutate: mutate, loadData: loadData, saveData: saveData,
    currentProfile: currentProfile, requireProfile: requireProfile,
    todayKey: todayKey, dayRec: dayRec, streak: streak,
    addStar: addStar, spendStars: spendStars, event: event, progress: progress, setProgress: setProgress, getLevel: getLevel, setLevel: setLevel, markVisit: markVisit,
    missions: missions, checkMissions: checkMissions, MISSION_POOL: MISSION_POOL,
    setSetting: setSetting, muted: muted, toggleMute: toggleMute, buzz: buzz,
    addWrong: addWrong, takeWrongs: takeWrongs, clearWrong: clearWrong, wrongCount: wrongCount,
    addActivity: addActivity, stampState: stampState, addUsage: addUsage, usageToday: usageToday,
    STICKERS: STICKERS, STICKER_COST: STICKER_COST,
    sfx: sfx, speak: speak, speakEn: speakEn, stopSpeak: stopSpeak, awakePing: awakePing, storageStatus: storageStatus, requestPersist: requestPersist, applyUiScale: applyUiScale, uiScale: uiScale, isTouchDevice: function () { return TOUCH_DEV; },
    toast: toast, nope: nope, yep: yep, confetti: confetti, header: header, runQuiz: runQuiz, buildRound: buildRound, qkey: qkey, menu: menu, modeNames: modeNames, hint: hint, cover: cover, empty: empty, backButton: backButton,
    numToKo: numToKo, comma: comma, josa: josa,
    el: el, esc: esc, randInt: randInt, pick: pick, shuffle: shuffle, sample: sample, notify: notify, APP_ID: APP_ID
  };
  /* ---------- 하루 사용 시간 제한 ----------
     부모님 설정의 '하루 사용 시간'을 넘으면 잠근다. 바탕화면(첫 화면)뿐 아니라
     앱 주소로 바로 연 경우에도 여기서 시간을 세고 잠근다 (바탕화면 창 안에서는 바탕화면이 센다).
     · 부모님 해제(곱셈)는 기기에 저장해 10분 동안 어느 창에서나 풀린다.
     · 개발 모드: 주소 끝에 ?dev 를 붙여 열면 그 탭을 닫을 때까지 제한이 걸리지 않는다. */
  var DEV_KEY = 'kidlab-dev';
  try { if (/[?&]dev(=|&|$)/.test(location.search)) sessionStorage.setItem(DEV_KEY, '1'); } catch (e) { }
  function devMode() { try { return sessionStorage.getItem(DEV_KEY) === '1' || (window.top !== window && window.top.sessionStorage.getItem(DEV_KEY) === '1'); } catch (e) { return false; } }
  function grantExtra(min) { var m = meta(); m.bypassUntil = Date.now() + min * 60000; saveMeta(m); }
  function limitBypassed() { return devMode() || (meta().bypassUntil || 0) > Date.now(); }
  function limitReached() { var lim = meta().settings.limitMin; return !!lim && !limitBypassed() && usageToday() >= lim; }
  /* 남은 시간 안내: 5분·3분·1분 전에 한 번씩 (하루에 한 번, 기기에 기록해 새로 열어도 되풀이하지 않는다) */
  var WARN_AT = [5, 3, 1];
  function limitWarn() {
    var lim = meta().settings.limitMin; if (!lim || limitBypassed()) return;
    var left = lim - usageToday(), m = meta(), day = todayKey();
    if (!m.limitWarned || m.limitWarned.day !== day) m.limitWarned = { day: day, at: [] };
    for (var i = 0; i < WARN_AT.length; i++) {
      var w = WARN_AT[i];
      if (left <= w && left > 0 && m.limitWarned.at.indexOf(w) < 0) {
        /* 늦게 열어 여러 개가 한꺼번에 걸리면 가장 가까운 것 하나만 말한다 */
        WARN_AT.forEach(function (x) { if (x >= w && m.limitWarned.at.indexOf(x) < 0) m.limitWarned.at.push(x); });
        saveMeta(m);
        var msg = w + '분 남았어요. ' + (w === 1 ? '이제 마무리해요' : '하던 것을 마무리해요');
        toast('⏰ ' + msg, 5000); speak(msg);
        return;
      }
    }
  }
  global.KidLab.limitWarn = limitWarn;
  global.KidLab.devMode = devMode; global.KidLab.grantExtra = grantExtra; global.KidLab.limitBypassed = limitBypassed; global.KidLab.limitReached = limitReached;

  var inLauncher = false; try { inLauncher = window.top !== window && !!window.top.document.getElementById('panels'); } catch (e) { }
  /* ---------- 알람 ----------
     타이머 앱에서 맞춘 알람을 기기에 저장해 두고, 키즈랩이 열려 있으면 어느 화면에서든 울린다.
     바탕화면 창 안의 앱은 바탕화면이 대신 확인한다. 브라우저를 닫거나 화면이 꺼지면 울리지 못한다. */
  var ALARM_KEY = 'kidlab-alarms';
  function alarmList() { var a = loadJSON(ALARM_KEY, []); return Array.isArray(a) ? a : []; }
  function alarmSave(a) { saveJSON(ALARM_KEY, a); notify('alarms', a); }
  function alarmAdd(at, label, icon) { var a = alarmList(); var it = { id: 'a' + Date.now() + randInt(10, 99), at: at, label: label || '알람', icon: icon || '⏰' }; a.push(it); a.sort(function (x, y) { return x.at - y.at; }); alarmSave(a); return it; }
  function alarmRemove(id) { alarmSave(alarmList().filter(function (x) { return x.id !== id; })); }
  global.KidLab.alarms = { list: alarmList, add: alarmAdd, remove: alarmRemove };
  if (APP_ID === 'os' || !inLauncher) {
    var ringing = null;
    var ring = function (al) {
      var loop = 0, wrap = el('div', { id: 'alarmRing', style: 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px' });
      var stop = function () { if (!ringing) return; clearInterval(ringing.t); ringing = null; wrap.remove(); try { speechSynthesis.cancel(); } catch (e) { } };
      wrap.appendChild(el('div', { class: 'kl-card kl-center', style: 'max-width:420px;width:100%' }, [
        el('div', { style: 'font-size:84px;line-height:1.1', text: al.icon || '⏰' }),
        el('div', { style: 'font-size:30px;font-weight:900;margin:6px 0', text: al.label }),
        el('div', { style: 'font-size:18px;color:#666;margin-bottom:12px', text: '알람이 울려요!' }),
        el('button', { class: 'kl-btn red big', text: '🔕 끄기', onclick: stop })
      ]));
      document.body.appendChild(wrap);
      var beep = function () { if (loop++ > 45) return stop(); [880, 1175, 880, 1175].forEach(function (f, i) { setTimeout(function () { sfx.note(f, 0.18); }, i * 220); }); buzz([200, 100, 200]); if (loop % 5 === 1) speak(al.label + '. 알람이 울려요'); };
      ringing = { t: setInterval(beep, 1600) }; beep();
    };
    setInterval(function () {
      if (ringing) return;
      var now = Date.now(), a = alarmList(), due = a.filter(function (x) { return x.at <= now; });
      if (!due.length) return;
      alarmSave(a.filter(function (x) { return x.at > now; }));
      var last = due[due.length - 1];
      /* 10분 넘게 지난 알람(키즈랩을 닫아 둔 사이)은 울리지 않고 알려만 준다 */
      if (now - last.at > 600000) { toast('⏰ 놓친 알람: ' + last.label, 6000); return; }
      ring(last);
    }, 1000);
  }

  if (APP_ID !== 'os' && !inLauncher) {
    var lockShown = false;
    var appLock = function () {
      if (lockShown || !limitReached()) return;
      lockShown = true; try { speechSynthesis.cancel(); } catch (e) { }
      var a = randInt(3, 9), b = randInt(3, 9);
      var wrap = el('div', { id: 'limitLock', style: 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px' });
      var input = el('input', { type: 'text', inputmode: 'numeric', placeholder: '답', style: 'font-size:24px;width:120px;text-align:center;padding:8px;border-radius:12px;border:2px solid #ccc' });
      var panel = el('div', { class: 'kl-card kl-center', style: 'max-width:420px;width:100%' }, [
        el('div', { style: 'font-size:28px;font-weight:900;margin-bottom:8px', text: '⏰ 오늘은 여기까지!' }),
        el('p', { text: '오늘 ' + usageToday() + '분 놀았어요. 내일 또 만나요! 👋' }),
        el('p', { text: '부모님이 더 하게 해 주려면: ' + a + ' × ' + b + ' = ?' }), input,
        el('div', { class: 'kl-row', style: 'margin-top:10px' }, el('button', { class: 'kl-btn primary', text: '더 하기', onclick: function () {
          if (parseInt(input.value, 10) === a * b) { grantExtra(10); wrap.remove(); lockShown = false; toast('10분 더 할 수 있어요'); }
          else { sfx.wrong(); input.value = ''; }
        } }))
      ]);
      wrap.appendChild(panel); document.body.appendChild(wrap);
      speak('오늘은 여기까지예요. 내일 또 만나요');
    };
    setInterval(function () { if (document.hidden) return; addUsage(20); limitWarn(); appLock(); }, 20000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) appLock(); });
    appLock();
  }
  if (APP_ID !== 'os') { try { markVisit(APP_ID); } catch (e) { } }
})(window);
