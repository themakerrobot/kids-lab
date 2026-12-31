/* 로봇 코딩의 3D 무대. 외부 라이브러리 없이 캔버스에 상자 면을 원근으로 그린다.
   카메라는 남쪽 위에서 내려다보고 좌우로 돌지 않는다. 그래야 화살표 블록의 방향과 화면의 방향이 늘 같다.
   지도 글자: R 로봇  G 배터리  * 별  K 열쇠  D 문  T 나무  O 바위  # 상자  ~ 물  F 불  . 풀밭 */
window.RobotStage = function (map) {
  'use strict';
  var H = map.length, W = map[0].length, cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.className = 'stage3d'; cv.setAttribute('role', 'img');
  var PITCH = 52 * Math.PI / 180, CP = Math.cos(PITCH), SP = Math.sin(PITCH), D = 7 + Math.max(W, H * 1.4);
  var VW = 1, VH = 1, SC = 1, OX = 0, OY = 0, now = 0, L = norm([-0.38, 0.82, 0.42]);
  var start = [0, 0]; map.forEach(function (r, y) { r.forEach(function (c, x) { if (c === 'R') start = [x, y]; }); });
  var bot, items, doors, puffs, job, wet, lastT = 0, trail = [];

  /* ---------- 계산 ---------- */
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function wx(x) { return x - (W - 1) / 2; }
  function wz(y) { return y - (H - 1) / 2; }
  function raw(p) { var v = p[1] * SP + p[2] * CP, s = D / (D - v); return [p[0] * s, -(p[1] * CP - p[2] * SP) * s, v, s]; }
  function P(p) { var r = raw(p); return [OX + r[0] * SC, OY + r[1] * SC, r[2], r[3] * SC]; }
  function mix(c, k) { return 'rgb(' + c.map(function (v) { return Math.round(Math.max(0, Math.min(255, v * k))); }).join(',') + ')'; }
  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return function (p) { return [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s]; }; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2; }

  /* ---------- 그리기 도구 ---------- */
  function poly(pts, fill, line) {
    g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath();
    g.fillStyle = fill; g.fill(); g.strokeStyle = line || fill; g.lineWidth = line ? Math.max(1, SC * 0.018) : 0.8; g.lineJoin = 'round'; g.stroke();
  }
  function quad(a, b, c, d, fill, line) { poly([P(a), P(b), P(c), P(d)], fill, line); }
  /* 물체 하나 = 면 모음. 안에서 뒤쪽 면부터 그린다 */
  function Solid() { this.f = []; }
  Solid.prototype.face = function (pts, col, o) {
    var q = pts.map(P), area = 0; for (var i = 0; i < q.length; i++) { var a = q[i], b = q[(i + 1) % q.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area >= 0) return;
    var u = [0, 1, 2].map(function (k) { return pts[1][k] - pts[0][k]; }), w = [0, 1, 2].map(function (k) { return pts[2][k] - pts[0][k]; });
    var n = norm([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
    var lit = o && o.glow ? 1 : 0.62 + 0.42 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
    this.f.push({ q: q, d: q.reduce(function (s, p) { return s + p[2]; }, 0) / q.length + (o && o.near || 0), c: mix(col, lit), l: o && o.line ? mix(col, lit * 0.72) : null });
  };
  /* 밑면 가운데 (x, y, z), 크기 (w, h, d). top: 윗면을 좁힌다. T: 옮기기·돌리기 */
  Solid.prototype.box = function (x, y, z, w, h, d, col, o) {
    o = o || {}; var k = o.top == null ? 1 : o.top, T = o.T || function (p) { return p; }, a = w / 2, b = d / 2, s = this;
    var v = [[-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b], [-a * k, h, b * k], [a * k, h, b * k], [a * k, h, -b * k], [-a * k, h, -b * k]].map(function (p) { return T([p[0] + x, p[1] + y, p[2] + z]); });
    [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]].forEach(function (f) { s.face(f.map(function (i) { return v[i]; }), col, o); });
  };
  /* 둥근 기둥 (n각기둥) */
  Solid.prototype.tube = function (x, y, z, r, h, n, col, o) {
    o = o || {}; var T = o.T || function (p) { return p; }, lo = [], hi = [], k = o.top == null ? 1 : o.top;
    for (var i = 0; i < n; i++) { var a = -i / n * Math.PI * 2; lo.push(T([x + Math.cos(a) * r, y, z + Math.sin(a) * r])); hi.push(T([x + Math.cos(a) * r * k, y + h, z + Math.sin(a) * r * k])); }
    for (i = 0; i < n; i++) { var j = (i + 1) % n; this.face([lo[i], lo[j], hi[j], hi[i]], col, o); }
    this.face(hi, col, o);
  };
  Solid.prototype.draw = function () { this.f.sort(function (a, b) { return a.d - b.d; }).forEach(function (f) { poly(f.q, f.c, f.l); }); };
  function shadow(x, z, r, a) { var p = P([x, 0.005, z]); g.fillStyle = 'rgba(20,40,30,' + (a == null ? 0.24 : a) + ')'; g.beginPath(); g.ellipse(p[0], p[1], r * p[3], r * p[3] * SP, 0, 0, 7); g.fill(); }
  function glow(p, r, col) { var q = P(p), R = r * q[3], h = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); h.addColorStop(0, col); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.beginPath(); g.arc(q[0], q[1], R, 0, 7); g.fill(); }
  /* 세워 놓고 빙글 도는 납작한 물건 (별·열쇠). path(그리는 함수)를 두께만큼 겹쳐 그린다 */
  function spin(p, r, a, path, col, dark) {
    var q = P(p), s = r * q[3], c = Math.cos(a), t = Math.sin(a) * 0.16 * s;
    for (var i = 0; i <= 6; i++) { g.save(); g.translate(q[0] + t * (i / 6 - 0.5) * 2, q[1]); g.scale((Math.abs(c) < 0.08 ? 0.08 : c) * s, s); path(); g.fillStyle = i === 6 ? col : dark; g.fill('evenodd'); g.restore(); }
  }
  function starPath() { g.beginPath(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 0.5 : 1; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
  function keyPath() { g.beginPath(); g.arc(0, -0.5, 0.46, 0, 7); g.moveTo(0.2, -0.5); g.arc(0, -0.5, 0.2, 0, 7); g.rect(-0.12, -0.1, 0.24, 1.1); g.rect(0.1, 0.42, 0.34, 0.2); g.rect(0.1, 0.76, 0.26, 0.2); }

  /* ---------- 땅 ---------- */
  function ground() {
    var x0 = -W / 2, x1 = W / 2, z0 = -H / 2, z1 = H / 2;
    var p = P([0, -0.62, z1 + 0.1]); g.fillStyle = 'rgba(42,47,61,.13)'; g.beginPath(); g.ellipse(p[0], p[1], W * 0.52 * p[3], 0.34 * p[3], 0, 0, 7); g.fill();
    quad([x0, -0.16, z1], [x1, -0.16, z1], [x1 - 0.1, -0.44, z1], [x0 + 0.1, -0.44, z1], '#a87546');
    quad([x0, 0, z1], [x1, 0, z1], [x1, -0.18, z1], [x0, -0.18, z1], '#5fa83c');
    map.forEach(function (row, y) {
      row.forEach(function (c, x) {
        var a = wx(x) - 0.5, b = a + 1, n = wz(y) - 0.5, s = n + 1, odd = (x + y) % 2;
        if (c === '~') {
          quad([a, 0, n], [b, 0, n], [b, 0, s], [a, 0, s], '#3f9ed8');
          if (!y || map[y - 1][x] !== '~') quad([a, 0, n], [b, 0, n], [b, 0, n + 0.16], [a, 0, n + 0.16], '#8a6238');
          g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = Math.max(1.2, SC * 0.03); g.lineCap = 'round';
          for (var i = 0; i < 2; i++) { var t = now / 900 + x * 2 + y + i * 2.4, cx = wx(x) + Math.sin(t) * 0.16 + (i ? 0.12 : -0.14), cz = wz(y) + (i ? 0.26 : -0.06), q = [-0.17, -0.06, 0.06, 0.17].map(function (d, k) { return P([cx + d, 0, cz + (k % 2 ? 0.035 : -0.035)]); }); g.beginPath(); g.moveTo(q[0][0], q[0][1]); g.bezierCurveTo(q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1]); g.stroke(); }
          return;
        }
        quad([a, 0, n], [b, 0, n], [b, 0, s], [a, 0, s], c === 'F' ? '#8f7a5e' : odd ? '#6fbf3f' : '#c3ee8c');
        if (c === '.' && (x * 7 + y * 5) % 4 === 0) flower(wx(x) + ((x * 3 + y) % 3 - 1) * 0.27, wz(y) - 0.3, ['#ffffff', '#ffd54a', '#ff9ec4'][(x + y * 2) % 3]);
      });
    });
    /* 칸을 셀 수 있게 경계선을 또렷하게 */
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = Math.max(2, SC * 0.045); g.lineCap = 'butt';
    function rule(a, b) { a = P(a); b = P(b); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    for (var i = 1; i < W; i++) rule([x0 + i, 0, z0], [x0 + i, 0, z1]);
    for (i = 1; i < H; i++) rule([x0, 0, z0 + i], [x1, 0, z0 + i]);
  }
  function flower(x, z, col) { var p = P([x, 0.03, z]), r = 0.045 * p[3]; g.fillStyle = col; for (var i = 0; i < 5; i++) { g.beginPath(); g.arc(p[0] + Math.cos(i * 1.257) * r, p[1] + Math.sin(i * 1.257) * r * 0.8, r * 0.72, 0, 7); g.fill(); } g.fillStyle = '#f2a93b'; g.beginPath(); g.arc(p[0], p[1], r * 0.6, 0, 7); g.fill(); }

  /* ---------- 사물 ---------- */
  var THING = {
    T: function (x, z) { shadow(x, z, 0.44); var s = new Solid(), T = function (p) { var k = Math.sin(now / 1100 + x * 3) * 0.02 * p[1]; return [p[0] + k + x, p[1], p[2] + z]; }; s.tube(0, 0, 0, 0.1, 0.3, 8, hex('#9a6a3c'), { T: T }); s.draw(); [[0.44, 0.26, 0.42], [0.35, 0.56, 0.38], [0.24, 0.84, 0.36]].forEach(function (l, i) { s = new Solid(); s.tube(0, l[1], 0, l[0], l[2], 9, hex(['#3f9b48', '#4db257', '#64c76a'][i]), { T: T, top: 0.12 }); s.draw(); }); },
    O: function (x, z, i) { shadow(x, z, 0.44); var s = new Solid(), r = rotY(0.4 + i), T = function (p) { p = r(p); return [p[0] + x, p[1], p[2] + z]; }; s.tube(0, 0, 0, 0.42, 0.5, 7, hex('#a9b0ba'), { T: T, top: 0.62 }); s.draw(); s = new Solid(); s.tube(0.24, 0, 0.26, 0.18, 0.2, 6, hex('#bcc3cc'), { T: T, top: 0.6 }); s.draw(); },
    '#': function (x, z) { shadow(x, z, 0.5); var s = new Solid(); s.box(x, 0, z, 0.8, 0.72, 0.8, hex('#d89a55'), { line: 1 }); s.draw(); g.strokeStyle = 'rgba(120,72,28,.75)'; g.lineWidth = Math.max(1.5, SC * 0.05); [[[-0.33, 0.07], [0.33, 0.65]], [[0.33, 0.07], [-0.33, 0.65]]].forEach(function (l) { var a = P([x + l[0][0], l[0][1], z + 0.41]), b = P([x + l[1][0], l[1][1], z + 0.41]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }); },
    F: function (x, z, i) {
      glow([x, 0.25, z], 0.9 + Math.sin(now / 130 + i) * 0.06, 'rgba(255,150,40,.5)');
      [0.7, -0.7].forEach(function (a) { var s = new Solid(), r = rotY(a); s.box(0, 0, 0, 0.7, 0.12, 0.14, hex('#7c4f2b'), { T: function (p) { p = r(p); return [p[0] + x, p[1], p[2] + z]; } }); s.draw(); });
      var p = P([x, 0.08, z]), u = p[3];
      [[0.3, 0.86, '#f4511e'], [0.21, 0.6, '#ff9800'], [0.11, 0.34, '#ffeb6b']].forEach(function (f, k) { var w = f[0] * u, h = f[1] * u * (1 + Math.sin(now / (95 + k * 22) + i * 2) * 0.11), t = Math.sin(now / 160 + k + i) * 0.07 * u; g.fillStyle = f[2]; g.beginPath(); g.moveTo(p[0] - w, p[1]); g.bezierCurveTo(p[0] - w * 1.2, p[1] - h * 0.5, p[0] - w * 0.1 + t, p[1] - h * 0.55, p[0] + t, p[1] - h); g.bezierCurveTo(p[0] + w * 0.3 + t, p[1] - h * 0.55, p[0] + w * 1.2, p[1] - h * 0.5, p[0] + w, p[1]); g.quadraticCurveTo(p[0], p[1] + w * 0.6, p[0] - w, p[1]); g.fill(); });
    },
    G: function (x, z) { var y = 0.14 + Math.sin(now / 420) * 0.05, r = rotY(now / 1100); shadow(x, z, 0.3, 0.2); glow([x, 0.45, z], 0.8, 'rgba(150,255,120,.55)'); var T = function (p) { p = r(p); return [p[0] + x, p[1] + y, p[2] + z]; }; [[0, 0.16, 0.25, '#3a4150'], [0.16, 0.34, 0.25, '#7ed321'], [0.5, 0.12, 0.25, '#f4f7fa'], [0.62, 0.09, 0.1, '#f2b33d']].forEach(function (b) { var s = new Solid(); s.tube(0, b[0], 0, b[2], b[1], 12, hex(b[3]), { T: T }); s.draw(); }); var q = P([x, y + 0.33, z + 0.26]), u = q[3] * 0.17; g.fillStyle = '#fff'; g.beginPath(); [[0.15, -1], [-0.6, 0.15], [-0.05, 0.15], [-0.15, 1], [0.6, -0.2], [0.05, -0.2]].forEach(function (k) { g.lineTo(q[0] + k[0] * u, q[1] + k[1] * u); }); g.closePath(); g.fill(); }
  };
  function door(x, z, o) { shadow(x, z, 0.5, 0.18); var s = new Solid(), h = 0.86 * (1 - o); [-0.42, 0.42].forEach(function (d) { s.box(x + d, 0, z, 0.14, 1, 0.2, hex('#8d6bc9'), { line: 1 }); }); s.box(x, 1, z, 1, 0.13, 0.24, hex('#a586dd'), { line: 1 }); if (h > 0.03) s.box(x, 0, z, 0.7, h, 0.1, hex('#f0a63c'), { line: 1 }); s.draw(); if (h > 0.5) { var p = P([x, h * 0.55, z + 0.06]), r = 0.09 * p[3]; g.fillStyle = '#5a3410'; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); g.fillRect(p[0] - r * 0.4, p[1], r * 0.8, r * 2); } }

  /* ---------- 로봇: 걸으면 다리와 팔이 번갈아 나간다 ---------- */
  function drawBot() {
    var b = bot, R = rotY(b.yaw), sw = b.swing, up = b.y + (sw ? Math.abs(Math.sin(b.phase)) * 0.06 : Math.sin(now / 520) * 0.012);
    if (b.sink < 0.2) shadow(b.x, b.z, 0.34 * (1 - Math.min(0.5, b.y * 0.5)));
    var put = function (p) { var t = b.tilt, y = p[1] - 0, z = p[2]; if (t) { var c = Math.cos(t), s = Math.sin(t); p = [p[0], y * c - z * s, z * c + y * s]; } p = R(p); return [p[0] + b.x, p[1] + up - b.sink, p[2] + b.z]; };
    var hinge = function (py, a) { var c = Math.cos(a), s = Math.sin(a); return function (p) { var y = p[1] - py, z = p[2]; return put([p[0], py + y * c - z * s, z * c + y * s]); }; };
    var a = Math.sin(b.phase) * 0.75 * sw, white = hex('#f7f9fc'), gold = hex('#ffc93c'), dark = hex('#39414f'), arm = b.cheer ? 2.7 + Math.sin(now / 90) * 0.25 : 0;
    if (b.sink > 0.1) { g.save(); var c0 = P([b.x, 0, b.z]); g.beginPath(); g.rect(0, 0, VW, c0[1] + 0.12 * c0[3]); g.clip(); }
    var parts = [];
    [-1, 1].forEach(function (k) { var s = new Solid(), T = hinge(0.27, a * k); s.box(k * 0.13, 0.07, 0, 0.13, 0.22, 0.15, hex('#aeb7c4'), { T: T }); s.box(k * 0.13, 0, 0.03, 0.18, 0.09, 0.28, gold, { T: T, near: 0.01 }); parts.push([s, put([k * 0.13, 0.14, 0])]); });
    var body = new Solid(); body.box(0, 0.27, 0, 0.48, 0.34, 0.32, white, { T: put }); body.box(0, 0.27, 0, 0.5, 0.09, 0.34, gold, { T: put, near: 0.02 }); body.box(0, 0.36, -0.2, 0.3, 0.2, 0.08, hex('#5ad1ff'), { T: put, near: -0.05 }); body.box(0, 0.41, 0.165, 0.2, 0.13, 0.02, b.cheer ? hex('#ff7aa8') : hex('#5ad1ff'), { T: put, glow: 1, near: 0.12 }); parts.push([body, put([0, 0.45, 0])]);
    [-1, 1].forEach(function (k) { var s = new Solid(), T = hinge(0.56, -a * k - arm); s.box(k * 0.3, 0.28, 0, 0.1, 0.3, 0.13, hex('#dfe5ed'), { T: T }); s.box(k * 0.3, 0.22, 0, 0.13, 0.1, 0.16, gold, { T: T, near: 0.02 }); parts.push([s, put([k * 0.33, 0.45, 0])]); });
    parts.sort(function (p, q) { return P(p[1])[2] - P(q[1])[2]; }).forEach(function (p) { p[0].draw(); });
    var h = new Solid(), nod = function (p) { return put([p[0], p[1] + Math.sin(now / 520 - 0.6) * 0.012, p[2]]); };
    h.box(0, 0.62, 0, 0.2, 0.05, 0.2, dark, { T: nod, near: -0.2 });
    [-1, 1].forEach(function (k) { h.box(k * 0.32, 0.76, 0, 0.07, 0.17, 0.17, gold, { T: nod }); });
    h.box(0, 0.66, 0, 0.6, 0.42, 0.44, white, { T: nod });
    h.box(0, 0.7, 0.215, 0.48, 0.3, 0.02, dark, { T: nod, near: 0.14 });
    h.box(0, 1.08, 0, 0.035, 0.1, 0.035, hex('#aeb7c4'), { T: nod, near: 0.02 });
    h.box(0, 1.17, 0, 0.1, 0.1, 0.1, hex(b.sad ? '#ff595e' : '#ffc93c'), { T: nod, glow: 1, near: 0.03 });
    h.draw();
    if (Math.cos(b.yaw) > 0.25) {   /* 앞을 볼 때만 눈과 입 */
      var blink = now % 3400 < 130 ? 0.12 : 1;
      [-1, 1].forEach(function (k) { var p = P(nod([k * 0.12, 0.88, 0.235])), r = 0.052 * p[3]; g.fillStyle = '#7ee8ff'; g.beginPath(); g.ellipse(p[0], p[1], r * Math.max(0.3, Math.cos(b.yaw)), r * 1.35 * blink, 0, 0, 7); g.fill(); });
      var m = P(nod([0, b.sad ? 0.745 : 0.785, 0.235])), r = 0.07 * m[3]; g.strokeStyle = '#7ee8ff'; g.lineWidth = Math.max(1.4, 0.028 * m[3]); g.lineCap = 'round'; g.beginPath(); if (b.sad) g.arc(m[0], m[1] + r, r, Math.PI * 1.2, Math.PI * 1.8); else g.arc(m[0], m[1] - r * 0.4, r, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    }
    if (b.sink > 0.1) g.restore();
  }

  /* ---------- 한 장면 ---------- */
  /* 손가락으로 그린 길. 칸과 칸 사이에 가는 쪽으로 발자국 두 개를, 가는 방향의 오른쪽에 찍어 되돌아오는 길과 겹치지 않게 한다 */
  function foot(x, z, dx, dz) {
    [[0.145, '#ffffff'], [0.112, '#4a2fa8']].forEach(function (f) {
      [[0.05, 1], [-0.13, 0.74]].forEach(function (q) { var pts = [], cx = x + dx * q[0], cz = z + dz * q[0]; for (var i = 0; i < 12; i++) { var a = i / 6 * Math.PI, u = Math.cos(a) * f[0] * q[1] * 1.15, v = Math.sin(a) * f[0] * q[1] * 0.85; pts.push(P([cx + dx * u - dz * v, 0.01, cz + dz * u + dx * v])); } poly(pts, f[1]); });
    });
  }
  function steps() {
    for (var i = 1; i < trail.length; i++) {
      var a = trail[i - 1], b = trail[i], dx = b[0] - a[0], dz = b[1] - a[1], x = wx(a[0]) - dz * 0.2, z = wz(a[1]) + dx * 0.2;
      foot(x + dx * 0.34 + dz * 0.09, z + dz * 0.34 - dx * 0.09, dx, dz); foot(x + dx * 0.7 - dz * 0.09, z + dz * 0.7 + dx * 0.09, dx, dz);
    }
    if (trail.length > 1) { var e = trail[trail.length - 1], q = P([wx(e[0]), 0.01, wz(e[1])]), k = 0.36 + Math.sin(now / 260) * 0.03; g.strokeStyle = '#4a2fa8'; g.lineWidth = Math.max(2.5, SC * 0.06); g.beginPath(); g.ellipse(q[0], q[1], k * q[3], k * q[3] * SP, 0, 0, 7); g.stroke(); }
  }

  function paint() {
    g.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0); g.clearRect(0, 0, VW, VH); ground(); steps();
    var list = []; map.forEach(function (row, y) { row.forEach(function (c, x) { if (THING[c]) list.push([wz(y), Math.abs(wx(x)), function () { if (c !== 'G' || !bot.won) THING[c](wx(x), wz(y), x + y); }]); if (c === 'D') list.push([wz(y), Math.abs(wx(x)), function () { door(wx(x), wz(y), doors[x + ',' + y] || 0); }]); }); });
    items.forEach(function (it) { if (it.fly >= 1) return; list.push([wz(it.y), Math.abs(wx(it.x)), function () { var y = 0.42 + Math.sin(now / 380 + it.x) * 0.05 + it.fly * 1.3; g.globalAlpha = 1 - it.fly; if (!it.fly) shadow(wx(it.x), wz(it.y), 0.2, 0.2); spin([wx(it.x), y, wz(it.y)], it.k === '*' ? 0.3 : 0.26, now / 700 + it.x + it.fly * 8, it.k === '*' ? starPath : keyPath, it.k === '*' ? '#ffd23f' : '#ffbe2e', it.k === '*' ? '#d99a0b' : '#b97a06'); g.globalAlpha = 1; }]); });
    list.push([bot.z + 0.05, Math.abs(bot.x), drawBot]);
    list.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; }).forEach(function (o) { o[2](); });
    puffs = puffs.filter(function (p) { return p.t < 1; }); puffs.forEach(function (p) { p.t += 0.03; var q = P([p.x + p.vx * p.t, p.y + p.vy * p.t - 1.6 * p.t * p.t, p.z + p.vz * p.t]); g.globalAlpha = 1 - p.t; g.fillStyle = p.c; g.beginPath(); g.arc(q[0], q[1], p.r * q[3], 0, 7); g.fill(); g.globalAlpha = 1; });
  }
  function burst(x, y, z, cols, n, v) { for (var i = 0; i < n; i++) { var a = i / n * 6.28; puffs.push({ x: x, y: y, z: z, vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.6, vy: 0.9 + (i % 3) * 0.35, t: 0, r: 0.05 + (i % 3) * 0.02, c: cols[i % cols.length] }); } }
  function fit() {
    var w = cv.clientWidth, h = cv.clientHeight, k = Math.min(window.devicePixelRatio || 1, 2); if (!w || !h) return;
    if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    VW = w; VH = h; var a = box(), s = Math.min((w - 2) / (a[1] - a[0]), (h - 2) / (a[3] - a[2])); SC = s; OX = w / 2; OY = (h - (a[3] - a[2]) * s) / 2 - a[2] * s;
  }
  function box() { var p = [[-W / 2, 0, H / 2], [W / 2, 0, H / 2], [0, -0.56, H / 2], [-W / 2, 0, -H / 2], [0, 1.45, -H / 2 + 0.5], [W / 2, 1.1, H / 2 - 0.4]].map(raw), e = Math.max(p[1][0], p[5][0]); return [-e - 0.03, e + 0.03, Math.min(p[3][1], p[4][1]), p[2][1]]; }

  /* ---------- 움직임 ---------- */
  /* 옆으로 걸을 때는 얼굴이 보이게 살짝 이쪽으로 튼다 */
  function turnTo(dx, dy) { var t = Math.atan2(dx, dy || Math.abs(dx) * 0.55), d = t - bot.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return [bot.yaw, d]; }
  function run(ms, each, done) { job = { t: 0, ms: ms, each: each, done: done }; }
  function loop(t) {
    if (!cv.isConnected) return;   /* 화면을 나가면 저절로 멈춘다 */
    var dt = Math.min(50, t - (lastT || t)); lastT = t; now = t; fit();
    if (job) { var j = job; j.t += dt; var k = Math.min(1, j.t / j.ms); j.each(k); if (k >= 1 && job === j) { job = null; if (j.done) j.done(); } }
    paint(); requestAnimationFrame(loop);
  }
  function still() { bot.swing = 0; bot.tilt = 0; }
  var api = {
    /* 폭 w로 그릴 때 땅 뒷줄 왼쪽 모서리가 가장자리에서 얼마나 들어와 있는지 (뒤로 단추와 겹치는지 볼 때) */
    inset: function (w, h) { var a = box(), k = Math.min(w / (a[1] - a[0]), h / (a[3] - a[2])); return w / 2 + raw([-W / 2, 0, -H / 2])[0] * k; },
    trail: function (t) { if (t) trail = t; return trail; },
    /* 화면의 점이 어느 칸인지. mid: 칸 가운데쯤이라 확실한가 */
    cell: function (px, py) {
      var X = (px - OX) / SC, Y = (py - OY) / SC, z = Y * D / (SP * D + Y * CP), x = X * (D - z * CP) / D, fx = x + W / 2, fz = z + H / 2, cx = Math.floor(fx), cy = Math.floor(fz);
      if (cx < 0 || cy < 0 || cx >= W || cy >= H) return null;
      return { x: cx, y: cy, mid: Math.abs(fx - cx - 0.5) < 0.38 && Math.abs(fz - cy - 0.5) < 0.38 };
    },
    onBot: function (px, py) { var a = P([bot.x, 0.55, bot.z]); return Math.abs(px - a[0]) < 0.45 * a[3] && Math.abs(py - a[1]) < 0.62 * a[3]; },
    el: cv, ratio: function () { var a = box(); return (a[1] - a[0]) / (a[3] - a[2]); },
    reset: function () { job = null; puffs = puffs || []; doors = {}; items = []; map.forEach(function (r, y) { r.forEach(function (c, x) { if (c === '*' || c === 'K') items.push({ x: x, y: y, k: c, fly: 0 }); }); }); bot = { x: wx(start[0]), z: wz(start[1]), y: 0, yaw: 0, phase: 0, swing: 0, tilt: 0, sink: 0, cheer: 0, sad: 0, won: 0 }; },
    /* 한 칸 걷기: 먼저 몸을 돌리고 두 걸음 걷는다 */
    walk: function (dx, dy, done) { var x = bot.x, z = bot.z, y = turnTo(dx, dy), T = Math.abs(y[1]) > 0.1 ? 0.3 : 0; run(T ? 760 : 540, function (k) { bot.yaw = y[0] + y[1] * ease(Math.min(1, T ? k / T : 1)); var m = Math.max(0, (k - T) / (1 - T)); bot.swing = m > 0 && m < 1 ? 1 : 0; bot.phase = m * Math.PI * 2; bot.x = x + dx * m; bot.z = z + dy * m; }, function () { still(); done(); }); },
    /* 막힌 곳: 부딪혀서 뒤로 비틀 */
    bump: function (dx, dy, done) { var x = bot.x, z = bot.z, y = turnTo(dx, dy); run(900, function (k) { bot.yaw = y[0] + y[1] * ease(Math.min(1, k / 0.25)); var m = Math.max(0, (k - 0.25) / 0.75), f = m < 0.35 ? m / 0.35 : Math.max(0, 1 - (m - 0.35) / 0.3); bot.x = x + dx * 0.26 * f; bot.z = z + dy * 0.26 * f; bot.swing = m > 0 && m < 0.35 ? 1 : 0; bot.phase = m * 9; bot.tilt = m > 0.35 ? -Math.sin((m - 0.35) / 0.65 * Math.PI) * 0.32 : 0; if (m > 0.35 && !bot.sad) { bot.sad = 1; burst(bot.x + dx * 0.4, 0.8, bot.z + dy * 0.3, ['#ffd23f', '#fff'], 8, 0.7); } }, function () { still(); done(); }); },
    /* 물에 빠짐 */
    splash: function (done) { burst(bot.x, 0.1, bot.z, ['#bfe9ff', '#fff', '#58b8ea'], 16, 0.9); bot.sad = 1; var y = turnTo(0, 1); run(1100, function (k) { bot.yaw = y[0] + y[1] * Math.min(1, k * 2); bot.sink = 0.62 * Math.min(1, k * 3) + Math.sin(k * 14) * 0.05; }, done); },
    /* 뜨거워서 폴짝 뛰어 물러남 */
    burn: function (dx, dy, done) { var x = bot.x, z = bot.z; bot.sad = 1; burst(x, 0.5, z, ['#ff9800', '#777', '#ffd23f'], 14, 0.8); run(1000, function (k) { var m = Math.min(1, k * 1.5); bot.x = x - dx * m; bot.z = z - dy * m; bot.y = Math.sin(m * Math.PI) * 0.9; bot.tilt = Math.sin(m * Math.PI) * -0.3; bot.phase = k * 30; bot.swing = m < 1 ? 1 : 0; }, function () { still(); bot.y = 0; done(); }); },
    take: function (x, y) { items.forEach(function (it) { if (it.x === x && it.y === y && !it.fly) { it.fly = 0.01; burst(wx(x), 0.6, wz(y), ['#ffe58a', '#fff'], 8, 0.6); (function up() { it.fly = Math.min(1, it.fly + 0.05); if (it.fly < 1) requestAnimationFrame(up); })(); } }); },
    open: function (x, y, dx, dy, done) { var t = turnTo(dx, dy); run(600, function (k) { bot.yaw = t[0] + t[1] * Math.min(1, k * 2); doors[x + ',' + y] = ease(k); }, done); },
    win: function (done) { bot.won = 1; bot.cheer = 1; var y = turnTo(0, 1); burst(bot.x, 1, bot.z, ['#ffd23f', '#ff7aa8', '#5ad1ff', '#8ac926'], 22, 1.2); run(1700, function (k) { bot.yaw = y[0] + y[1] * Math.min(1, k * 3) + (k > 0.33 ? (k - 0.33) / 0.67 * Math.PI * 2 : 0); bot.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.42; }, function () { bot.y = 0; bot.yaw = 0; if (done) done(); }); },
    face: function () { var y = turnTo(0, 1); run(300, function (k) { bot.yaw = y[0] + y[1] * k; }); }
  };
  api.reset(); requestAnimationFrame(loop);
  return api;
};
