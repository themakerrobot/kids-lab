/* 따라 쓰기 엔진 - 한글·영어·숫자·받침·한자 앱이 함께 쓴다
   두 가지 방식:
   - 따라 쓰기(기본): 회색 글자 위를 손가락으로 따라가면, 손이 닿은 만큼 그 획이 채워진다.
     정해진 시작점에서 정해진 방향으로만 나아가므로 획 순서·방향이 저절로 익는다. 점수 없음.
   - 혼자 써 보기: 자유롭게 쓴 뒤 "다 썼어요"를 누르면 통과/다시 해 보기만 알려 준다. 점수 숫자 없음. */
(function (global) {
  'use strict';
  var K, el, G;
  var main, onHome, SETS_ALL;

  var SET_DEF = {
    digits: { id: 'digits', icon: '7', label: '숫자 따라 쓰기', color: '#fff3c4' },
    cons:   { id: 'cons',   icon: 'ㄱ', label: '자음 따라 쓰기', color: '#ffe9ee' },
    vow:    { id: 'vow',    icon: 'ㅏ', label: '모음 따라 쓰기', color: '#e9f3ff' },
    syl:    { id: 'syl',    icon: '가', label: '글자 따라 쓰기', color: '#e3f7cf' },
    upper:  { id: 'upper',  icon: 'A', label: '대문자 따라 쓰기', color: '#d0f4de' },
    lower:  { id: 'lower',  icon: 'a', label: '소문자 따라 쓰기', color: '#ece6f5' },
    bat:    { id: 'bat',    icon: '강', label: '받침 글자 따라 쓰기', color: '#ffe4d6' },
    hanja:  { id: 'hanja',  icon: '山', label: '한자 따라 쓰기', color: '#fde2c8' }
  };
  var NAME = {
    'ㄱ': '기역', 'ㄴ': '니은', 'ㄷ': '디귿', 'ㄹ': '리을', 'ㅁ': '미음', 'ㅂ': '비읍', 'ㅅ': '시옷',
    'ㅇ': '이응', 'ㅈ': '지읒', 'ㅊ': '치읓', 'ㅋ': '키읔', 'ㅌ': '티읕', 'ㅍ': '피읖', 'ㅎ': '히읗',
    'ㅏ': '아', 'ㅑ': '야', 'ㅓ': '어', 'ㅕ': '여', 'ㅗ': '오', 'ㅛ': '요', 'ㅜ': '우', 'ㅠ': '유', 'ㅡ': '으', 'ㅣ': '이'
  };
  function sayOf(set, ch) {
    if (set === 'digits') return { text: K.numToKo(ch), lang: 'ko-KR' };
    if (set === 'upper' || set === 'lower') return { text: ch, lang: 'en-US' };
    if (set === 'hanja') return { text: (G.hanjaSay && G.hanjaSay[ch]) || ch, lang: 'ko-KR' };
    return { text: NAME[ch] || ch, lang: 'ko-KR' };
  }

  /* 글자 이름은 그 글자의 말(영어 글자는 영어 목소리)로, 칭찬은 한국어 목소리로 따로 읽는다.
     "A. 잘했어요"를 한 번에 영어 목소리로 읽으면 한국어가 외국인 발음이 된다. */
  var told = '';
  var PRAISE_GAP = 750;   /* 글자 이름 뒤 칭찬까지 (ms) */
  var NEXT_DELAY = 2100;  /* 다 쓴 뒤 다음 글자로 넘어가기까지 (ms). 칭찬이 끝날 시간을 둔다 */
  function praise(say, msg) {
    if (say.lang.indexOf('ko') === 0) { K.speak(say.text + '. ' + msg, { lang: say.lang }); return; }
    K.speak(say.text, { lang: say.lang });
    setTimeout(function () { K.speak(msg, { lang: 'ko-KR' }); }, PRAISE_GAP);
  }

  /* 쓰기 방식: 'guide'(따라 쓰기) / 'free'(혼자 써 보기). 기기에 기억해 두되, 저장이 막혀도 동작한다 */
  var MODE_KEY = 'kidlab-trace-mode';
  var mode = 'guide';
  try { if (localStorage.getItem(MODE_KEY) === 'free') mode = 'free'; } catch (e) { /* 저장 불가 환경 */ }
  function setMode(m) { mode = m; try { localStorage.setItem(MODE_KEY, m); } catch (e) { /* 무시 */ } }

  /* 어느 앱에서 열든 따라 쓰기 진도는 한곳에 모아 둔다 */
  function doneList(set) {
    var d = K.data();
    var pr = d.progress.trace || {};
    return (pr.done && pr.done[set]) || [];
  }
  function markDone(set, ch) {
    K.mutate(function (d) {
      var pr = d.progress.trace || (d.progress.trace = {});
      var done = pr.done || (pr.done = {});
      var arr = done[set] || (done[set] = []);
      if (arr.indexOf(ch) < 0) arr.push(ch);
    });
  }

  function home() {
    document.body.classList.remove('fixed');
    if (SETS_ALL.length === 1) { picker(SET_DEF[SETS_ALL[0]], true); return; }
    main.innerHTML = '';
    main.appendChild(K.backButton(onHome));
    var items = SETS_ALL.map(function (id) {
      var s = SET_DEF[id], done = doneList(id).length, all = G.order[id].length;
      return { icon: s.icon, label: s.label + ' (' + done + '/' + all + ')', color: s.color, run: function () { picker(s); } };
    });
    K.menu(main, items);
    main.appendChild(el('div', { class: 'kl-hint', text: '빨간 점에서 시작해 회색 글자를 따라가면 한 획씩 써져요' }));
  }

  function picker(set, top) {
    document.body.classList.remove('fixed');
    main.innerHTML = ''; main.appendChild(K.backButton(top ? onHome : home));
    main.appendChild(el('div', { class: 'kl-prompt', text: set.label, style: 'font-size:24px;margin-bottom:10px' }));
    var done = doneList(set.id);
    var grid = el('div', { class: 'pick' });
    G.order[set.id].forEach(function (ch, i) {
      var b = el('button', { class: done.indexOf(ch) >= 0 ? 'done' : '' }, [
        el('div', { class: 'ch', text: ch }),
        done.indexOf(ch) >= 0 ? el('span', { class: 'ok', text: '✔' }) : null
      ]);
      b.addEventListener('click', function () { K.sfx.click(); trace(set, i); });
      grid.appendChild(b);
    });
    main.appendChild(grid);
  }

  /* ---------- 선 계산 도우미 (글자 100칸 기준) ---------- */
  /* 선을 step 간격으로 점을 다시 찍는다. 짧은 구간이 이어져도 남은 길이를 다음 구간으로 넘겨 이어서 잰다 */
  function resample(st, step) {
    var out = [[st[0][0], st[0][1]]], acc = 0;
    for (var i = 1; i < st.length; i++) {
      var ax = st[i - 1][0], ay = st[i - 1][1], bx = st[i][0], by = st[i][1];
      var L = Math.hypot(bx - ax, by - ay), t = 0;
      if (!L) continue;
      while (acc + (L - t) >= step) { t += step - acc; acc = 0; out.push([ax + (bx - ax) * t / L, ay + (by - ay) * t / L]); }
      acc += L - t;
    }
    var last = st[st.length - 1];
    var lp = out[out.length - 1];
    if (lp[0] !== last[0] || lp[1] !== last[1]) out.push([last[0], last[1]]);
    return out;
  }
  function pathLen(ss) {
    var L = 0;
    ss.forEach(function (st) { for (var i = 1; i < st.length; i++) L += Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]); });
    return L;
  }
  function near(pt, pts, tol) {
    var t2 = tol * tol;
    for (var i = 0; i < pts.length; i++) { var dx = pt[0] - pts[i][0], dy = pt[1] - pts[i][1]; if (dx * dx + dy * dy <= t2) return true; }
    return false;
  }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  /* ---------- 쓰기 화면 ---------- */
  function trace(set, idx) {
    document.body.classList.add('fixed');
    main.innerHTML = '';
    var list = G.order[set.id];
    var ch = list[idx];
    var strokes = G[set.id][ch];
    var guided = mode === 'guide';
    var back = K.backButton(function () { picker(set, SETS_ALL.length === 1); });
    main.appendChild(back);

    var pad = el('div', { class: 'pad' });
    var title = el('div', { class: 'cur' });
    var sheet = el('div', { class: 'sheet' });
    var guide = el('canvas', { class: 'guide' });       /* 회색 본보기 + 획 번호 */
    var ink = el('canvas', { class: 'ink' });           /* 채워지는 획 / 아이가 그리는 층 */
    sheet.appendChild(guide); sheet.appendChild(ink);
    var verdict = el('div', { class: 'verdict', text: guided ? '빨간 점에서 시작해 따라가요 ✏️' : '회색 글자를 보고 혼자 써 봐요 🖍' });
    var bar = el('div', { class: 'bar' });
    pad.appendChild(title); pad.appendChild(sheet); pad.appendChild(verdict); pad.appendChild(bar);
    main.appendChild(pad);

    /* 화면에 맞는 크기 정하기: 가장 큰 정사각형에서 시작해, 조작부까지 화면에 다 들어올 때까지 줄인다 */
    var size = 320;
    function setSize(v) {
      size = v;
      sheet.style.width = v + 'px'; sheet.style.height = v + 'px';
      [guide, ink].forEach(function (c) { c.width = v; c.height = v; c.style.width = v + 'px'; c.style.height = v + 'px'; });
    }
    function layout() {
      if (!document.body.contains(sheet)) { window.removeEventListener('resize', layout); return; }
      var maxW = Math.min(window.innerWidth - 20, 460);
      setSize(maxW);
      var guard = 0;
      var W = document.documentElement.clientWidth;
      var tooBig = function () {
        return bar.getBoundingClientRect().bottom > window.innerHeight - 4 ||
               sheet.getBoundingClientRect().bottom > window.innerHeight - 4 ||
               pad.scrollWidth > pad.clientWidth + 1 ||
               [title, verdict, bar, sheet].some(function (e) { return e.getBoundingClientRect().right > W - 2; });
      };
      while (tooBig() && size > 110 && guard++ < 90) setSize(size - 6);
      drawGuide(); redrawInk();
    }
    var S = function (v) { return v / 100 * size; };
    var gc = guide.getContext('2d'), ic = ink.getContext('2d');
    var GUIDE_W = 0.15, INK_W = 0.11;   /* 글자 크기 대비 선 굵기 */
    var FILL = '#1982c4';

    function pathStroke(ctx, st) {
      ctx.beginPath();
      ctx.moveTo(S(st[0][0]), S(st[0][1]));
      for (var i = 1; i < st.length; i++) ctx.lineTo(S(st[i][0]), S(st[i][1]));
    }
    function drawGuide() {
      gc.clearRect(0, 0, size, size);
      gc.fillStyle = '#fff'; gc.fillRect(0, 0, size, size);
      /* 안내선 */
      gc.strokeStyle = '#f0f0f0'; gc.lineWidth = 2;
      gc.beginPath(); gc.moveTo(size / 2, 0); gc.lineTo(size / 2, size); gc.moveTo(0, size / 2); gc.lineTo(size, size / 2); gc.stroke();
      /* 회색 본보기 */
      gc.strokeStyle = '#e2e2e2'; gc.lineWidth = size * GUIDE_W; gc.lineCap = 'round'; gc.lineJoin = 'round';
      strokes.forEach(function (st) { pathStroke(gc, st); gc.stroke(); });
      /* 혼자 써 보기에서만 모든 획 번호를 미리 보여 준다. 따라 쓰기는 지금 쓸 획의 시작점만 잉크 층에 그린다 */
      if (!guided) strokes.forEach(function (st, i) { startDot(gc, st, i, 1); });
    }
    function startDot(ctx, st, i, scale) {
      var x = S(st[0][0]), y = S(st[0][1]);
      ctx.fillStyle = '#ff595e'; ctx.beginPath(); ctx.arc(x, y, size * 0.045 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.round(size * 0.055) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + 1);
    }

    function pos(e) {
      var r = ink.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100];
    }
    function eventsOf(e) {
      var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
      return evs.length ? evs : [e];
    }
    function redrawInk() { if (playing) return; if (guided) drawGuided(); else drawFree(); }

    /* ================= 따라 쓰기 ================= */
    var tS = strokes.map(function (st) { return resample(st, 1); });   /* 1칸 간격 점 */
    var sLen = strokes.map(function (st) { return pathLen([st]); });
    var si = 0;            /* 지금 쓰는 획 */
    var prog = 0;          /* 지금 획에서 채운 점 번호 */
    var active = false;    /* 손가락이 지금 획을 따라가는 중인지 */
    var lastPt = null;
    var finished = false;
    var offSince = 0;      /* 길에서 벗어난 때 */
    var START_TOL = 15;    /* 시작점(또는 멈춘 곳)을 짚었다고 보는 거리 */
    var TOL = 16;          /* 길 위에 있다고 보는 거리: 회색 글자 굵기의 절반 + 손가락 굵기 여유 */
    var LOOK = 14;         /* 한 번에 앞으로 나아갈 수 있는 최대 길이 (건너뛰기·거꾸로 막기) */

    function tip() { return tS[si][prog]; }
    /* 획 끝: 거의 다 채웠거나, 절반 넘게 온 뒤 손가락이 끝점 가까이 왔으면 끝난 것으로 본다.
       아이는 끝을 덜 긋거나 옆으로 비켜 긋기 쉬워서, 끝점 몇 칸 앞에서 멈추면 영영 안 끝나던 것을 막는다.
       짧은 획은 끝점 근처에만 오면 된다. 동그라미(시작=끝)는 절반 조건 때문에 시작하자마자 끝나지 않는다 */
    function strokeDone(k, q) {
      var T = tS[k], n = T.length - 1;
      if (n - prog <= 4) return true;
      return (prog >= 0.5 * n || n <= 26) && dist(q, T[n]) <= TOL * 0.8;
    }

    function drawGuided() {
      ic.clearRect(0, 0, size, size);
      ic.strokeStyle = FILL; ic.lineWidth = size * INK_W; ic.lineCap = 'round'; ic.lineJoin = 'round';
      for (var k = 0; k < strokes.length; k++) {
        if (k < si || finished) { pathStroke(ic, tS[k]); ic.stroke(); continue; }
        if (k === si && prog > 0) { pathStroke(ic, tS[k].slice(0, prog + 1)); ic.stroke(); }
      }
      if (finished) return;
      /* 지금 쓸 획: 시작점(번호)과, 채운 끝에 깜빡이는 고리, 나아갈 방향 화살표 */
      var st = tS[si];
      if (prog === 0) startDot(ic, strokes[si], si, 1 + 0.18 * pulse);
      else {
        var p = tip();
        ic.strokeStyle = 'rgba(255,89,94,.9)'; ic.lineWidth = Math.max(3, size * 0.012);
        ic.beginPath(); ic.arc(S(p[0]), S(p[1]), size * (0.05 + 0.012 * pulse), 0, Math.PI * 2); ic.stroke();
      }
      var a = st[Math.min(prog, st.length - 1)], b = st[Math.min(prog + 6, st.length - 1)];
      if (dist(a, b) > 2) arrow(a, b);
    }
    function arrow(a, b) {
      var ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      var r = size * 0.075, x = S(a[0]) + Math.cos(ang) * r, y = S(a[1]) + Math.sin(ang) * r, h = size * 0.032;
      ic.fillStyle = 'rgba(255,89,94,.85)';
      ic.beginPath();
      ic.moveTo(x + Math.cos(ang) * h, y + Math.sin(ang) * h);
      ic.lineTo(x + Math.cos(ang + 2.4) * h, y + Math.sin(ang + 2.4) * h);
      ic.lineTo(x + Math.cos(ang - 2.4) * h, y + Math.sin(ang - 2.4) * h);
      ic.closePath(); ic.fill();
    }
    /* 시작점이 숨 쉬듯 커졌다 작아진다 */
    var pulse = 0, raf = 0;
    function tick(t) {
      if (!document.body.contains(sheet)) { raf = 0; return; }
      pulse = (Math.sin(t / 220) + 1) / 2;
      if (guided && !finished && !playing) drawGuided();
      raf = requestAnimationFrame(tick);
    }

    /* 손가락이 a→b로 움직였을 때 그 사이를 촘촘히 훑어 획을 채운다 (빨리 그어도 놓치지 않게) */
    function advance(a, b) {
      var n = Math.max(1, Math.ceil(dist(a, b) / 1.5));
      for (var k = 1; k <= n && active; k++) {
        var q = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
        stepTo(q);
      }
    }
    function stepTo(q) {
      var st = tS[si], best = -1, bestD = 1e9;
      var end = Math.min(st.length - 1, prog + LOOK);
      for (var j = prog; j <= end; j++) { var d = dist(q, st[j]); if (d < bestD) { bestD = d; best = j; } }
      if (bestD <= TOL) {
        if (offSince) { offSince = 0; if (verdict.textContent.indexOf('회색 길') === 0) verdict.textContent = ''; }
        if (best > prog) { prog = best; if (prog % 8 === 0) K.sfx.note(480 + prog * 4, 0.05); }
        if (strokeDone(si, q)) completeStroke();
      } else if (!offSince) offSince = Date.now();
      else if (Date.now() - offSince > 500) { verdict.textContent = '회색 길을 따라가요 🐾'; offSince = Date.now() + 1e6; }
    }
    function completeStroke() {
      prog = tS[si].length - 1; active = false;
      if (si + 1 < strokes.length) {
        si++; prog = 0;
        K.sfx.pop();
        verdict.textContent = (si + 1) + '번 빨간 점에서 시작해요';
      } else finishChar();
      drawGuided();
    }
    function finishChar() {
      finished = true;
      var say = sayOf(set.id, ch);
      verdict.textContent = '🌟 다 썼어요! 참 잘했어요';
      K.addStar(1); K.event('trace'); K.sfx.win(); K.confetti(); markDone(set.id, ch);
      praise(say, '잘했어요');
      setTimeout(function () { if (document.body.contains(sheet)) nextChar(); }, NEXT_DELAY);
    }
    function guidedDown(e) {
      if (finished) return;
      var p = pos(e);
      var target = tip();
      if (dist(p, target) <= START_TOL) {
        active = true; lastPt = p; offSince = 0;
        verdict.textContent = '';
        /* 점처럼 아주 짧은 획은 짚기만 해도 끝난다 */
        if (sLen[si] < 6) { completeStroke(); return; }
        stepTo(p);
      } else {
        active = false;
        verdict.textContent = prog === 0 ? (si + 1) + '번 빨간 점을 먼저 눌러요 👆' : '멈춘 곳(빨간 고리)에서 이어서 써요';
      }
    }
    function guidedMove(e) {
      var evs = eventsOf(e);
      for (var k = 0; k < evs.length; k++) {
        var p = pos(evs[k]);
        /* 획 하나를 끝낸 뒤 손을 떼지 않고 다음 시작점으로 가도 이어서 쓸 수 있다 */
        if (!active && !finished && lastPt && dist(p, tip()) <= START_TOL * 0.7) {
          active = true; offSince = 0; verdict.textContent = '';
          if (sLen[si] < 6) { completeStroke(); lastPt = p; continue; }
        }
        if (active) advance(lastPt || p, p);
        lastPt = p;
      }
    }

    /* ================= 혼자 써 보기 ================= */
    var drawn = [], cur = null;
    function drawFree() {
      ic.clearRect(0, 0, size, size);
      ic.strokeStyle = FILL; ic.lineWidth = size * INK_W; ic.lineCap = 'round'; ic.lineJoin = 'round';
      drawn.forEach(function (st) {
        if (st.length < 2) { ic.beginPath(); ic.arc(S(st[0][0]), S(st[0][1]), size * INK_W / 2, 0, Math.PI * 2); ic.fillStyle = FILL; ic.fill(); return; }
        pathStroke(ic, st); ic.stroke();
      });
    }

    /* 채점: 글자 선을 점으로 바꾼 뒤
       (1) 아이가 그린 점이 선 가까이 있는지 (2) 선을 빠짐없이 지나갔는지 (3) 지나치게 많이 그리지 않았는지 를 본다.
       결과는 통과/다시 해 보기로만 알려 준다 (점수 숫자는 보이지 않는다) */
    var TOL_ON = 14;      /* 밖으로 나갔는지 보는 거리 */
    var TOL_COVER = 16;   /* 선을 지나갔는지 보는 거리 */
    function spillOf(u, t) {
      var b = function (a) { var r = [1e9, 1e9, -1e9, -1e9]; a.forEach(function (p) { r[0] = Math.min(r[0], p[0]); r[1] = Math.min(r[1], p[1]); r[2] = Math.max(r[2], p[0]); r[3] = Math.max(r[3], p[1]); }); return r; };
      var ub = b(u), gb = b(t);
      return Math.max(gb[0] - ub[0], gb[1] - ub[1], ub[2] - gb[2], ub[3] - gb[3]);
    }
    var missed = [];
    function score() {
      if (!drawn.length) return null;
      var uAll = [];
      drawn.forEach(function (st) { uAll = uAll.concat(resample(st, 2)); });
      if (uAll.length < 2) return null;
      var tS2 = strokes.map(function (st) { return resample(st, 2); });
      var tAll = [];
      tS2.forEach(function (st) { tAll = tAll.concat(st); });

      var on = 0;
      uAll.forEach(function (pt) { if (near(pt, tAll, TOL_ON)) on++; });

      var covered = 0, total = 0, minStroke = 1;
      missed = [];
      tS2.forEach(function (st) {
        var c = 0;
        st.forEach(function (pt) { if (near(pt, uAll, TOL_COVER)) c++; else missed.push(pt); });
        covered += c; total += st.length;
        minStroke = Math.min(minStroke, c / st.length);
      });
      /* 획을 순서대로 썼는지 (어기면 못 쓴 것은 아니고, 칭찬 문구만 달라진다) */
      var uS = drawn.map(function (st) { return resample(st, 2); });
      var seq = [], inOrder = true;
      tS2.forEach(function (st) {
        var best = -1, bestC = 0;
        uS.forEach(function (us, ui) {
          var c = 0;
          st.forEach(function (pt) { if (near(pt, us, TOL_COVER)) c++; });
          c = c / st.length;
          if (c > bestC) { bestC = c; best = ui; }
        });
        seq.push(bestC >= 0.6 ? best : -1);
      });
      for (var i = 1; i < seq.length; i++) {
        if (seq[i] < 0 || seq[i - 1] < 0) continue;
        if (seq[i] < seq[i - 1]) inOrder = false;
      }
      return {
        on: on / uAll.length,
        covered: covered / total,
        minStroke: minStroke,
        inOrder: inOrder,
        ratio: pathLen(drawn) / Math.max(1, pathLen(strokes)),
        spill: spillOf(uAll, tAll)
      };
    }
    function showMissed() {
      if (!missed.length) return;
      ic.fillStyle = 'rgba(255,89,94,.85)';
      missed.forEach(function (pt) { ic.beginPath(); ic.arc(S(pt[0]), S(pt[1]), size * 0.018, 0, Math.PI * 2); ic.fill(); });
      setTimeout(redrawInk, 2200);
    }
    function check() {
      var s = score();
      if (!s) { verdict.textContent = '먼저 글자를 써 보세요 ✏️'; K.sfx.wrong(); return; }
      var say = sayOf(set.id, ch);
      /* 넉넉하게: 획마다 40%, 전체 60%만 지나가면 통과. 막는 것은 칸 칠하기·지그재그·점 하나·칸을 가로지르는 낙서뿐.
         기준값은 글자 151개에 아이 글씨 흉내 6가지와 낙서를 넣어 골랐다(tests/cases/e2e-rough.js, e2e-bad.js). */
      var ok = s.minStroke >= 0.4 && s.covered >= 0.6 && s.on >= 0.7 && s.ratio <= 2.8 && s.spill <= 18;
      var great = s.minStroke >= 0.8 && s.covered >= 0.88 && s.on >= 0.85 && s.ratio <= 2.2 && s.spill <= 10 && s.inOrder;
      if (great) {
        verdict.textContent = '🌟 아주 잘 썼어요!';
        K.addStar(2); K.event('trace'); K.sfx.win(); K.confetti(); markDone(set.id, ch);
        praise(say, '아주 잘 썼어요');
        setTimeout(function () { if (document.body.contains(sheet)) nextChar(); }, NEXT_DELAY);
      } else if (ok) {
        verdict.textContent = s.inOrder ? '👍 잘했어요!' : '👍 잘했어요! 다음엔 번호 순서대로 써 봐요';
        K.addStar(1); K.event('trace'); K.sfx.correct(); markDone(set.id, ch);
        praise(say, '잘했어요');
        setTimeout(function () { if (document.body.contains(sheet)) nextChar(); }, NEXT_DELAY);
      } else if (s.spill > 18) {
        verdict.textContent = '칸 밖으로 크게 그렸어요. 회색 글자만 써 봐요';
        K.sfx.wrong(); K.speak('회색 글자만 써 봐요');
      } else if (s.minStroke < 0.4 && s.on >= 0.5 && s.covered >= 0.45) {
        verdict.textContent = '조금 옆으로 치우쳤어요. 빨간 점을 지나가 봐요';
        K.sfx.wrong(); K.speak('조금 옆으로 치우쳤어요. 빨간 점을 지나가 봐요'); showMissed();
      } else if (s.minStroke < 0.4) {
        verdict.textContent = '빨간 점을 지나가야 해요. 번호 순서대로!';
        K.sfx.wrong(); K.speak('빠뜨린 곳이 있어요. 빨간 점을 지나가 봐요'); showMissed();
      } else if (s.ratio > 2.8) {
        verdict.textContent = '너무 많이 그렸어요. 회색 글자만 써 봐요';
        K.sfx.wrong(); K.speak('너무 많이 그렸어요. 회색 글자만 써 봐요');
      } else if (s.on < 0.7) {
        verdict.textContent = '회색 글자 안쪽으로 써 봐요';
        K.sfx.wrong(); K.speak('회색 글자 안쪽으로 써 봐요');
      } else {
        verdict.textContent = '끝까지 다 써 볼까요?';
        K.sfx.wrong(); K.speak('끝까지 다 써 볼까요?'); showMissed();
      }
    }

    /* ---------- 입력 ---------- */
    var down = false;
    ink.addEventListener('pointerdown', function (e) {
      stopDemo(true);                 /* 시범 보이는 중이면 멈춘다 */
      down = true; ink.setPointerCapture(e.pointerId);
      if (guided) { guidedDown(e); return; }
      cur = [pos(e)]; drawn.push(cur); drawFree(); verdict.textContent = '';
    });
    /* 화면을 한 번 그리는 사이에 들어온 터치 점(120Hz 기기 등)까지 모두 받는다 */
    ink.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (guided) { guidedMove(e); return; }
      var evs = eventsOf(e);
      for (var k = 0; k < evs.length; k++) cur.push(pos(evs[k]));
      drawFree();
    });
    function up() {
      down = false;
      if (guided) {
        active = false; lastPt = null;
        if (!finished && prog > 0) verdict.textContent = '멈춘 곳에서 이어서 써요';
      }
    }
    ink.addEventListener('pointerup', up);
    ink.addEventListener('pointercancel', up);

    function nextChar() { stopDemo(true); if (idx + 1 < list.length) trace(set, idx + 1); else picker(set, SETS_ALL.length === 1); }

    /* ---------- 시범 보이기 ---------- */
    var playing = false, demoTimer = null, demoNext = null;
    function stopDemo(silent) {
      if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
      if (demoNext) { clearTimeout(demoNext); demoNext = null; }
      if (playing) {
        playing = false;
        if (!silent) verdict.textContent = guided ? '빨간 점에서 시작해 따라가요 ✏️' : '이제 혼자 써 봐요 🖍';
        redrawInk();
      }
    }
    function demo() {
      if (playing || finished) return;
      playing = true;
      if (guided) { si = 0; prog = 0; active = false; } else drawn = [];
      ic.clearRect(0, 0, size, size);
      var k = 0;
      function one() {
        if (!playing) return;
        if (k >= strokes.length) {
          demoNext = setTimeout(function () { stopDemo(false); }, 350);
          return;
        }
        var st = tS[k], i = 1, stepN = Math.max(1, Math.round(st.length / 18));
        ic.strokeStyle = '#ffb703'; ic.lineWidth = size * INK_W; ic.lineCap = 'round'; ic.lineJoin = 'round';
        demoTimer = setInterval(function () {
          if (!playing) { clearInterval(demoTimer); demoTimer = null; return; }
          if (i >= st.length) { clearInterval(demoTimer); demoTimer = null; k++; demoNext = setTimeout(one, 280); return; }
          var j = Math.min(st.length - 1, i + stepN);
          ic.beginPath(); ic.moveTo(S(st[i - 1][0]), S(st[i - 1][1]));
          for (var m = i; m <= j; m++) ic.lineTo(S(st[m][0]), S(st[m][1]));
          ic.stroke();
          K.sfx.note(520 + i * 3, 0.05);
          i = j + 1;
        }, 24);
      }
      verdict.textContent = '획 순서를 잘 봐요 👀';
      one();
    }

    function clearAll() {
      stopDemo(true);
      if (guided) { si = 0; prog = 0; active = false; lastPt = null; verdict.textContent = '처음부터 다시 써 봐요'; }
      else { drawn = []; verdict.textContent = '다시 써 봐요'; }
      redrawInk(); K.sfx.pop();
    }

    title.textContent = ch + ' · ' + sayOf(set.id, ch).text + '  (' + (idx + 1) + '/' + list.length + ')';
    bar.appendChild(el('button', { class: 'kl-btn', text: '◀', title: '앞 글자', onclick: function () { if (idx > 0) { stopDemo(true); trace(set, idx - 1); } } }));
    bar.appendChild(el('button', { class: 'speak-btn', text: '🔊 듣기', onclick: function () { var s = sayOf(set.id, ch); K.speak(s.text, { lang: s.lang }); } }));
    bar.appendChild(el('button', { class: 'kl-btn blue', text: '👀 보여줘', onclick: function () { K.sfx.click(); K.speak('순서를 잘 봐요'); demo(); } }));
    bar.appendChild(el('button', { class: 'kl-btn', text: '🧽 지우기', onclick: clearAll }));
    if (!guided) bar.appendChild(el('button', { class: 'kl-btn green', text: '✔ 다 썼어요', onclick: check }));
    bar.appendChild(el('button', { class: 'kl-btn mode', text: guided ? '🖍 혼자 써 보기' : '✏️ 따라 쓰기',
      onclick: function () { K.sfx.click(); stopDemo(true); setMode(guided ? 'free' : 'guide'); trace(set, idx); } }));
    bar.appendChild(el('button', { class: 'kl-btn', text: '▶', title: '다음 글자', onclick: nextChar }));

    layout();
    window.addEventListener('resize', layout);
    if (!raf) raf = requestAnimationFrame(tick);
    var s0 = sayOf(set.id, ch), how = guided ? '빨간 점에서 시작해 따라 써요' : '혼자서 써 봐요. 다 쓰면 초록 단추를 눌러요';
    /* 할 일은 처음 한 번, 그리고 방식이 바뀔 때만 말한다 */
    K.speak(s0.text, { lang: s0.lang, then: told === how ? null : function () { told = how; K.speak(how); } });
    setTimeout(function () { if (document.body.contains(sheet) && !down && si === 0 && prog === 0 && !drawn.length) demo(); }, 700);

    /* 검사용: 지금 상태 */
    global.__traceState = function () { return { mode: mode, stroke: si, prog: prog, strokes: strokes.length, finished: finished }; };
  }

  /* 공용 API: KidTrace.start(main, ['cons','vow','syl'], 돌아갈곳) */
  global.KidTrace = {
    start: function (mainEl, setIds, backFn) {
      K = window.KidLab; el = K.el; G = window.GLYPHS;
      main = mainEl; SETS_ALL = setIds; onHome = backFn;
      home();
    },
    setLabel: function (id) { return SET_DEF[id] ? SET_DEF[id].label : id; },
    count: function (id) { return { done: doneList(id).length, all: window.GLYPHS.order[id].length }; }
  };
})(window);
