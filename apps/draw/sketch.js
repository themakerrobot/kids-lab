/* 그림 따라 그리고 색칠하기 - 그림 그리기 앱에서 쓴다
   1) 그리기: 두 가지 방식
      - 따라 그리기(기본): 빨간 시작점부터 회색 선을 따라가면 손가락이 지나간 만큼 선이 채워진다 (글씨 따라 쓰기와 같은 방식)
      - 혼자 그리기: 흐린 밑그림 위에 자유롭게 그린 뒤 "다 그렸어요"
   2) 색칠: 칸을 누르면 그 칸이 색으로 채워진다(채우기). 선이 벌어져 넘치면 되돌리고 붓으로 칠한다.
   그림 좌표는 100×100 칸 기준. 모든 그림은 이 앱을 위해 새로 그렸다. */
(function (global) {
  'use strict';
  var K, el, main, onHome;

  function arc(cx, cy, rx, ry, d0, d1, steps) {
    steps = steps || 24; var out = [];
    for (var i = 0; i <= steps; i++) { var t = (d0 + (d1 - d0) * i / steps) * Math.PI / 180; out.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); }
    return out;
  }
  /* 동그라미: 맨 위에서 시작해 시계 반대 방향(아이들이 흔히 그리는 방향)으로 한 바퀴 */
  function ring(cx, cy, rx, ry, steps) { return arc(cx, cy, rx, ry, -90, -450, steps || 28); }
  function heart() {
    var out = [];
    for (var i = 0; i <= 40; i++) {
      var t = i / 40 * Math.PI * 2;
      var x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      out.push([50 - x * 2.4, 48 - y * 2.4]);   /* 위 오목한 곳에서 시작해 왼쪽으로 돈다 */
    }
    return out;
  }
  function star() {
    var out = [];
    for (var i = 0; i <= 10; i++) { var r = i % 2 ? 17 : 40, t = (-90 + i * 36) * Math.PI / 180; out.push([50 + r * Math.cos(t), 54 + r * Math.sin(t)]); }
    return out;
  }
  function rays() {
    var out = [];
    for (var i = 0; i < 8; i++) { var t = (-90 + i * 45) * Math.PI / 180; out.push([[50 + 27 * Math.cos(t), 50 + 27 * Math.sin(t)], [50 + 41 * Math.cos(t), 50 + 41 * Math.sin(t)]]); }
    return out;
  }

  /* 닫힌 모양 도우미 (모두 100칸 기준) */
  function poly(pts) { return pts.concat([pts[0]]); }
  function rect(x, y, w, h) { return poly([[x, y], [x, y + h], [x + w, y + h], [x + w, y]]); }   /* 왼쪽 위에서 시작해 아래로 */
  function dot(x, y) { return [[x, y], [x + 0.8, y + 0.8]]; }                                     /* 눈·씨처럼 콕 찍는 점 */
  /* 두 원으로 만드는 초승달 모양: 원1에서 원2를 뺀 부분의 테두리 */
  function lune(x1, y1, r1, x2, y2, r2) {
    var dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy), a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    var px = x1 + a * dx / d, py = y1 + a * dy / d, ia = [px - h * dy / d, py + h * dx / d], ib = [px + h * dy / d, py - h * dx / d];
    function ang(cx, cy, q) { return Math.atan2(q[1] - cy, q[0] - cx) * 180 / Math.PI; }
    function pick(cx, cy, r, from, to, wantInside) {
      /* 두 방향 중, 가운데 점이 원하는 쪽(상대 원 안/밖)에 있는 방향으로 돈다 */
      var t0 = ang(cx, cy, from), t1 = ang(cx, cy, to), t1b = t1 > t0 ? t1 - 360 : t1 + 360;
      var mid = (t0 + t1) / 2 * Math.PI / 180, mx = cx + r * Math.cos(mid), my = cy + r * Math.sin(mid);
      var other = cx === x1 && cy === y1 ? [x2, y2, r2] : [x1, y1, r1];
      var inside = Math.hypot(mx - other[0], my - other[1]) < other[2];
      return arc(cx, cy, r, r, t0, inside === wantInside ? t1 : t1b, 28);
    }
    var outer = pick(x1, y1, r1, ia, ib, false), inner = pick(x2, y2, r2, ib, ia, true);
    return outer.concat(inner.slice(1));
  }
  /* 잎 모양: a에서 b까지, 폭 w로 부푼 렌즈 */
  function leaf(ax, ay, bx, by, w) {
    var L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L, top = [], bot = [];
    for (var i = 0; i <= 12; i++) { var t = i / 12, s = Math.sin(Math.PI * t) * w, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; top.push([x + nx * s, y + ny * s]); bot.push([x - nx * s, y - ny * s]); }
    return top.concat(bot.reverse().slice(1));
  }
  function wave(x, y0, y1, amp) { var out = []; for (var i = 0; i <= 12; i++) { var t = i / 12; out.push([x + Math.sin(t * Math.PI * 2) * amp, y0 + (y1 - y0) * t]); } return out; }
  function spiral(cx, cy, r) { var out = []; for (var i = 0; i <= 30; i++) { var t = i / 30, a = t * Math.PI * 3.2; out.push([cx + Math.cos(a) * r * t, cy + Math.sin(a) * r * t]); } return out; }

  /* 그림 목록. 모두 이 앱을 위해 새로 그렸다. 색칠할 칸은 닫힌 선으로 만든다.
     화면에는 획 수로 쉬움·보통·어려움을 나눠 보여 준다. id는 진도 기록에 쓰이므로 바꾸지 않는다 */
  var PICS = [
    { id: 'heart', e: '❤️', n: '하트', s: [heart()] },
    { id: 'ball', e: '⚽', n: '공', s: [ring(50, 50, 34, 34), [[16, 50], [84, 50]]] },
    { id: 'star', e: '⭐', n: '별', s: [star()] },
    { id: 'sun', e: '☀️', n: '해', s: [ring(50, 50, 20, 20)].concat(rays()) },
    { id: 'apple', e: '🍎', n: '사과', s: [ring(50, 60, 30, 28), [[50, 32], [53, 16]], [[53, 24], [62, 15], [72, 18], [64, 27], [53, 24]]] },
    { id: 'icecream', e: '🍦', n: '아이스크림', s: [[[32, 50], [68, 50], [50, 92], [32, 50]], arc(50, 50, 18, 24, 180, 360, 18)] },
    { id: 'house', e: '🏠', n: '집', s: [[[20, 50], [50, 20], [80, 50], [20, 50]], [[26, 50], [26, 88], [74, 88], [74, 50]], [[43, 88], [43, 68], [57, 68], [57, 88]]] },
    { id: 'tree', e: '🌳', n: '나무', s: [ring(50, 38, 28, 25), [[44, 62], [44, 90], [56, 90], [56, 62]]] },
    { id: 'fish', e: '🐟', n: '물고기', s: [ring(44, 50, 28, 18), [[72, 50], [90, 35], [90, 65], [72, 50]], [[32, 45], [33, 46]]] },
    { id: 'flower', e: '🌼', n: '꽃', s: [ring(50, 36, 8, 8, 20), ring(50, 19, 9, 9, 20), ring(67, 36, 9, 9, 20), ring(50, 53, 9, 9, 20), ring(33, 36, 9, 9, 20), [[50, 62], [50, 92]], [[50, 80], [62, 70], [70, 72], [60, 82], [50, 80]]] },
    { id: 'boat', e: '⛵', n: '배', s: [[[14, 68], [86, 68], [72, 86], [28, 86], [14, 68]], [[50, 68], [50, 14]], [[50, 18], [78, 62], [50, 62]]] },
    { id: 'car', e: '🚗', n: '자동차', s: [[[12, 70], [12, 54], [28, 54], [36, 38], [66, 38], [76, 54], [88, 54], [88, 70], [12, 70]], [[38, 54], [42, 43], [62, 43], [68, 54]], ring(30, 72, 9, 9, 20), ring(70, 72, 9, 9, 20)] },
    { id: 'cat', e: '🐱', n: '고양이', s: [ring(50, 58, 30, 26), [[26, 42], [27, 14], [44, 33]], [[56, 33], [73, 14], [74, 42]], [[39, 54], [40, 55]], [[61, 54], [62, 55]], [[46, 64], [54, 64], [50, 69], [46, 64]]] },
    /* ---- 여기부터 추가한 그림 ---- */
    { id: 'moon', e: '🌙', n: '달', s: [lune(50, 50, 34, 64, 40, 28)] },
    { id: 'donut', e: '🍩', n: '도넛', s: [ring(50, 50, 34, 34), ring(50, 50, 12, 12, 18)] },
    { id: 'tshirt', e: '👕', n: '티셔츠', s: [poly([[36, 20], [44, 26], [56, 26], [64, 20], [86, 32], [78, 46], [70, 42], [70, 84], [30, 84], [30, 42], [22, 46], [14, 32]])] },
    { id: 'banana', e: '🍌', n: '바나나', s: [lune(50, 30, 42, 50, 18, 40)] },
    { id: 'book', e: '📖', n: '책', s: [poly([[50, 30], [50, 80], [14, 74], [14, 24]]), poly([[50, 30], [86, 24], [86, 74], [50, 80]])] },
    { id: 'hat', e: '🎩', n: '모자', s: [rect(32, 28, 36, 44), ring(50, 74, 36, 8)] },
    { id: 'tent', e: '⛺', n: '텐트', s: [poly([[50, 16], [88, 84], [12, 84]]), poly([[50, 16], [62, 84], [38, 84]])] },
    { id: 'cup', e: '☕', n: '컵', s: [poly([[26, 32], [30, 82], [66, 82], [70, 32]]), arc(68, 55, 13, 13, -80, 80, 12)] },
    { id: 'sock', e: '🧦', n: '양말', s: [poly([[38, 14], [60, 14], [60, 60], [78, 68], [80, 82], [66, 88], [40, 76], [38, 70]]), [[38, 26], [60, 26]]] },
    { id: 'leaf', e: '🍃', n: '잎', s: [leaf(20, 72, 80, 28, 16), [[20, 72], [80, 28]], [[20, 72], [12, 82]]] },
    { id: 'candy', e: '🍬', n: '사탕', s: [ring(50, 50, 16, 16, 20), poly([[35, 44], [16, 32], [16, 68], [35, 56]]), poly([[65, 44], [84, 32], [84, 68], [65, 56]])] },
    { id: 'pencil', e: '✏️', n: '연필', s: [rect(24, 42, 48, 16), poly([[72, 42], [90, 50], [72, 58]]), rect(12, 42, 12, 16)] },
    { id: 'carrot', e: '🥕', n: '당근', s: [poly([[36, 30], [64, 30], [50, 90]]), poly([[50, 30], [40, 12], [50, 20], [60, 12]]), [[42, 46], [50, 46]], [[50, 60], [56, 60]]] },
    { id: 'cloud', e: '☁️', n: '구름', s: [ring(36, 56, 16, 14, 22), ring(56, 46, 20, 18), ring(73, 58, 13, 11, 20)] },
    { id: 'mountain', e: '⛰️', n: '산', s: [poly([[8, 84], [38, 30], [68, 84]]), poly([[44, 84], [66, 44], [92, 84]]), ring(80, 22, 8, 8, 18)] },
    { id: 'key', e: '🔑', n: '열쇠', s: [ring(28, 50, 14, 14), ring(28, 50, 5, 5, 14), poly([[42, 46], [86, 46], [86, 54], [78, 54], [78, 62], [70, 62], [70, 54], [42, 54]])] },
    { id: 'balloon', e: '🎈', n: '풍선', s: [ring(50, 38, 22, 26), poly([[50, 64], [45, 71], [55, 71]]), [[50, 71], [46, 78], [54, 85], [50, 92]]] },
    { id: 'watermelon', e: '🍉', n: '수박', s: [arc(50, 40, 38, 40, 0, 180, 24), [[12, 40], [88, 40]], arc(50, 40, 30, 32, 0, 180, 20), dot(38, 52), dot(50, 58), dot(62, 52)] },
    { id: 'rainbow', e: '🌈', n: '무지개', s: [arc(50, 72, 40, 40, 180, 360, 26), arc(50, 72, 30, 30, 180, 360, 22), arc(50, 72, 20, 20, 180, 360, 18), [[10, 72], [90, 72]]] },
    { id: 'umbrella', e: '☂️', n: '우산', s: [arc(50, 52, 36, 30, 180, 360, 24), [[14, 52], [86, 52]], [[50, 52], [50, 82]], arc(44, 82, 6, 6, 0, 180, 10)] },
    { id: 'cake', e: '🎂', n: '케이크', s: [rect(20, 56, 60, 30), rect(28, 38, 44, 18), rect(47, 22, 6, 16), ring(50, 16, 3.5, 5, 14)] },
    { id: 'gift', e: '🎁', n: '선물', s: [rect(22, 44, 56, 40), rect(18, 34, 64, 10), [[50, 34], [50, 84]], ring(42, 27, 8, 6, 16), ring(58, 27, 8, 6, 16)] },
    { id: 'burger', e: '🍔', n: '햄버거', s: [arc(50, 40, 34, 20, 180, 360, 20), [[16, 40], [84, 40]], rect(14, 44, 72, 10), rect(18, 58, 64, 14)] },
    { id: 'mushroom', e: '🍄', n: '버섯', s: [arc(50, 50, 36, 30, 180, 360, 24), [[14, 50], [86, 50]], rect(40, 50, 20, 34), ring(38, 36, 5, 5, 12), ring(60, 32, 6, 6, 12)] },
    { id: 'glasses', e: '👓', n: '안경', s: [ring(30, 50, 15, 13), ring(70, 50, 15, 13), arc(50, 50, 5, 4, 180, 360, 8), [[15, 50], [8, 44]], [[85, 50], [92, 44]]] },
    { id: 'clock', e: '⏰', n: '시계', s: [ring(50, 54, 32, 32), ring(28, 24, 8, 8, 16), ring(72, 24, 8, 8, 16), [[50, 54], [50, 34]], [[50, 54], [64, 62]]] },
    { id: 'pizza', e: '🍕', n: '피자', s: [poly([[20, 24], [80, 24], [50, 88]]), [[24, 32], [76, 32]], ring(42, 44, 5, 5, 12), ring(58, 46, 5, 5, 12), ring(50, 62, 5, 5, 12)] },
    { id: 'tulip', e: '🌷', n: '튤립', s: [poly([[32, 30], [41, 40], [50, 28], [59, 40], [68, 30], [66, 52], [50, 62], [34, 52]]), [[50, 62], [50, 92]], leaf(50, 86, 70, 62, 6)] },
    { id: 'cactus', e: '🌵', n: '선인장', s: [rect(42, 24, 16, 58), poly([[42, 54], [30, 54], [30, 38], [36, 38], [36, 48], [42, 48]]), poly([[58, 46], [70, 46], [70, 32], [64, 32], [64, 40], [58, 40]]), poly([[34, 82], [66, 82], [62, 94], [38, 94]])] },
    { id: 'traffic', e: '🚦', n: '신호등', s: [rect(34, 10, 32, 70), ring(50, 24, 9, 9, 18), ring(50, 45, 9, 9, 18), ring(50, 66, 9, 9, 18), [[50, 80], [50, 94]]] },
    { id: 'cookie', e: '🍪', n: '쿠키', s: [ring(50, 50, 34, 34), ring(38, 38, 4, 4, 10), ring(60, 36, 4, 4, 10), ring(50, 52, 4, 4, 10), ring(36, 62, 4, 4, 10), ring(64, 60, 4, 4, 10)] },
    { id: 'snowman', e: '⛄', n: '눈사람', s: [ring(50, 66, 22, 20), ring(50, 32, 15, 14), rect(41, 8, 18, 12), dot(45, 30), dot(55, 30), dot(50, 58), dot(50, 70)] },
    { id: 'grapes', e: '🍇', n: '포도', s: [ring(41, 38, 9, 9, 18), ring(59, 38, 9, 9, 18), ring(32, 54, 9, 9, 18), ring(50, 54, 9, 9, 18), ring(68, 54, 9, 9, 18), ring(50, 70, 9, 9, 18), [[50, 29], [52, 18]]] },
    { id: 'strawberry', e: '🍓', n: '딸기', s: [poly([[22, 36], [78, 36], [74, 56], [64, 74], [50, 90], [36, 74], [26, 56]]), poly([[34, 36], [40, 24], [50, 32], [60, 24], [66, 36]]), dot(40, 50), dot(60, 50), dot(50, 62), dot(42, 72), dot(58, 72)] },
    { id: 'chick', e: '🐥', n: '병아리', s: [ring(50, 64, 26, 24), ring(50, 32, 16, 15), poly([[46, 34], [54, 34], [50, 40]]), dot(44, 28), dot(56, 28)] },
    { id: 'turtle', e: '🐢', n: '거북이', s: [arc(50, 58, 30, 24, 180, 360, 22), [[20, 58], [80, 58]], ring(88, 54, 8, 7, 16), ring(32, 64, 7, 5, 14), ring(68, 64, 7, 5, 14), poly([[20, 56], [10, 60], [20, 62]])] },
    { id: 'snail', e: '🐌', n: '달팽이', s: [poly([[12, 74], [92, 74], [92, 68], [80, 66], [30, 66], [22, 52], [12, 56]]), ring(56, 46, 24, 22), spiral(56, 46, 18), [[18, 54], [12, 40]], [[22, 52], [24, 38]]] },
    { id: 'octopus', e: '🐙', n: '문어', s: [ring(50, 38, 26, 24), wave(32, 56, 88, 4), wave(44, 61, 92, 4), wave(56, 61, 92, 4), wave(68, 56, 88, 4), dot(42, 36), dot(58, 36)] },
    { id: 'bear', e: '🐻', n: '곰', s: [ring(50, 54, 30, 28), ring(26, 30, 9, 9, 18), ring(74, 30, 9, 9, 18), ring(50, 64, 12, 9, 18), poly([[46, 58], [54, 58], [50, 62]]), dot(40, 46), dot(60, 46)] },
    { id: 'rabbit', e: '🐰', n: '토끼', s: [ring(50, 62, 24, 22), ring(40, 26, 7, 18, 20), ring(60, 26, 7, 18, 20), dot(42, 58), dot(58, 58), poly([[47, 66], [53, 66], [50, 70]])] },
    { id: 'pig', e: '🐷', n: '돼지', s: [ring(50, 54, 30, 26), poly([[30, 36], [26, 18], [40, 31]]), poly([[70, 36], [74, 18], [60, 31]]), ring(50, 62, 11, 8, 18), dot(46, 62), dot(54, 62), dot(40, 46), dot(60, 46)] },
    { id: 'penguin', e: '🐧', n: '펭귄', s: [ring(50, 54, 26, 36), ring(50, 62, 16, 24), poly([[45, 40], [55, 40], [50, 46]]), dot(43, 34), dot(57, 34), ring(40, 90, 7, 4, 14), ring(60, 90, 7, 4, 14)] },
    { id: 'bird', e: '🐦', n: '새', s: [ring(46, 58, 26, 18), ring(70, 38, 12, 12, 20), poly([[81, 36], [92, 40], [81, 43]]), poly([[34, 54], [52, 52], [44, 66]]), poly([[20, 56], [8, 48], [10, 64]]), dot(72, 36)] },
    { id: 'butterfly', e: '🦋', n: '나비', s: [ring(50, 50, 4, 22, 16), ring(34, 38, 14, 12), ring(66, 38, 14, 12), ring(37, 62, 11, 10, 20), ring(63, 62, 11, 10, 20), [[48, 30], [42, 18]], [[52, 30], [58, 18]]] },
    { id: 'ladybug', e: '🐞', n: '무당벌레', s: [ring(50, 56, 28, 26), arc(50, 32, 12, 10, 180, 360, 14), [[50, 30], [50, 82]], ring(38, 52, 4, 4, 10), ring(62, 52, 4, 4, 10), ring(40, 68, 4, 4, 10), ring(60, 68, 4, 4, 10)] },
    { id: 'airplane', e: '✈️', n: '비행기', s: [ring(50, 50, 40, 8), poly([[42, 46], [56, 46], [46, 18], [38, 18]]), poly([[42, 54], [56, 54], [46, 82], [38, 82]]), poly([[14, 48], [8, 34], [18, 34], [24, 46]])] },
    { id: 'rocket', e: '🚀', n: '로켓', s: [poly([[50, 10], [64, 30], [64, 70], [36, 70], [36, 30]]), ring(50, 40, 7, 7, 16), poly([[36, 52], [24, 74], [36, 70]]), poly([[64, 52], [76, 74], [64, 70]]), poly([[42, 70], [50, 88], [58, 70]])] },
    { id: 'train', e: '🚂', n: '기차', s: [rect(14, 46, 48, 26), rect(62, 32, 24, 40), rect(22, 30, 10, 16), rect(67, 38, 14, 12), ring(28, 78, 8, 8, 16), ring(50, 78, 8, 8, 16), ring(74, 78, 8, 8, 16)] },
    { id: 'castle', e: '🏰', n: '성', s: [poly([[20, 40], [20, 88], [80, 88], [80, 40], [72, 40], [72, 32], [64, 32], [64, 40], [56, 40], [56, 32], [44, 32], [44, 40], [36, 40], [36, 32], [28, 32], [28, 40]]), arc(50, 88, 10, 14, 180, 360, 14), [[50, 32], [50, 14]], poly([[50, 14], [62, 18], [50, 22]])] }
  ];
  /* 쉬운 것부터: 획 수 → 전체 길이 순 */
  function picLen(p) { return p.s.reduce(function (a, st) { var L = 0; for (var i = 1; i < st.length; i++) L += Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]); return a + L; }, 0); }
  var ORDER = PICS.map(function (_, i) { return i; }).sort(function (a, b) { return PICS[a].s.length - PICS[b].s.length || picLen(PICS[a]) - picLen(PICS[b]); });
  var LEVELS = [[1, 2, '🌱 쉬움 (1~2획)'], [3, 4, '🌿 보통 (3~4획)'], [5, 99, '🌳 어려움 (5획 이상)']];

  var MODE_KEY = 'kidlab-sketch-mode';
  var mode = 'guide';
  try { if (localStorage.getItem(MODE_KEY) === 'free') mode = 'free'; } catch (e) { /* 저장 불가 */ }
  function setMode(m) { mode = m; try { localStorage.setItem(MODE_KEY, m); } catch (e) { /* 무시 */ } }

  function doneMap() { var p = K.progress('draw'); return (p.sketch && p.sketch.done) || {}; }
  function markDone(id) {
    K.mutate(function (d) {
      var pr = d.progress.draw || (d.progress.draw = {});
      var sk = pr.sketch || (pr.sketch = {});
      var dn = sk.done || (sk.done = {});
      dn[id] = (dn[id] || 0) + 1;
    });
  }

  function resample(st, step) {
    var out = [[st[0][0], st[0][1]]], acc = 0;
    for (var i = 1; i < st.length; i++) {
      var ax = st[i - 1][0], ay = st[i - 1][1], bx = st[i][0], by = st[i][1];
      var L = Math.hypot(bx - ax, by - ay), t = 0;
      if (!L) continue;
      while (acc + (L - t) >= step) { t += step - acc; acc = 0; out.push([ax + (bx - ax) * t / L, ay + (by - ay) * t / L]); }
      acc += L - t;
    }
    var last = st[st.length - 1], lp = out[out.length - 1];
    if (lp[0] !== last[0] || lp[1] !== last[1]) out.push([last[0], last[1]]);
    return out;
  }
  function len(st) { var L = 0; for (var i = 1; i < st.length; i++) L += Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]); return L; }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  /* ---------- 그림 고르기 ---------- */
  function list() {
    document.body.classList.remove('fixed');
    main.innerHTML = '';
    main.appendChild(K.backButton(onHome));
    main.appendChild(el('div', { class: 'kl-prompt', text: '무엇을 그리고 색칠할까요?' }));
    var d = doneMap();
    main.appendChild(el('div', { class: 'kl-hint', text: '다 그린 그림 ' + PICS.filter(function (p) { return d[p.id]; }).length + ' / ' + PICS.length }));
    LEVELS.forEach(function (lv) {
      var ids = ORDER.filter(function (i) { var n = PICS[i].s.length; return n >= lv[0] && n <= lv[1]; });
      if (!ids.length) return;
      main.appendChild(el('div', { class: 'sk-lv', text: lv[2] }));
      var g = el('div', { class: 'tmpl' });
      ids.forEach(function (i) {
        var p = PICS[i], b = el('button', { html: p.e + '<small>' + p.n + (d[p.id] ? ' ✔' : '') + '</small>' });
        b.addEventListener('click', function () { K.sfx.click(); open(i); });
        g.appendChild(b);
      });
      main.appendChild(g);
    });
    main.appendChild(el('div', { class: 'kl-hint', text: '빨간 점에서 시작해 회색 선을 따라 그린 다음, 칸을 눌러 색칠해요' }));
  }

  /* ---------- 그리기 → 색칠하기 ---------- */
  function open(idx) {
    var pic = PICS[idx], strokes = pic.s, guided = mode === 'guide';
    document.body.classList.add('fixed');
    main.innerHTML = '';
    main.appendChild(K.backButton(list));
    var pad = el('div', { class: 'pad' });
    var title = el('div', { class: 'cur', text: pic.e + ' ' + pic.n + (guided ? ' 따라 그리기' : ' 혼자 그리기') });
    var sheet = el('div', { class: 'sheet' });
    var R = 480;   /* 캔버스 안쪽 해상도 (화면 크기와 상관없이 같다) */
    var paint = el('canvas', { class: 'paint' });   /* 색칠 층 */
    var guide = el('canvas', { class: 'guide' });   /* 회색 밑그림 + 시작점 */
    var ink = el('canvas', { class: 'ink' });       /* 그린 선 */
    [paint, guide, ink].forEach(function (c) { c.width = R; c.height = R; sheet.appendChild(c); });
    var verdict = el('div', { class: 'verdict' });
    var tools = el('div', { class: 'bar', style: 'width:100%;max-width:460px' });
    var bar = el('div', { class: 'bar' });
    pad.appendChild(title); pad.appendChild(sheet); pad.appendChild(verdict); pad.appendChild(tools); pad.appendChild(bar);
    main.appendChild(pad);

    var pc = paint.getContext('2d'), gc = guide.getContext('2d'), ic = ink.getContext('2d');
    pc.fillStyle = '#fff'; pc.fillRect(0, 0, R, R);
    var S = function (v) { return v / 100 * R; };
    var GUIDE_W = 0.10, LINE_W = 0.045, OUT_W = 0.03;
    function path(ctx, st) { ctx.beginPath(); ctx.moveTo(S(st[0][0]), S(st[0][1])); for (var i = 1; i < st.length; i++) ctx.lineTo(S(st[i][0]), S(st[i][1])); }
    function startDot(ctx, st, i, scale) {
      var x = S(st[0][0]), y = S(st[0][1]);
      ctx.fillStyle = '#ff595e'; ctx.beginPath(); ctx.arc(x, y, R * 0.036 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.round(R * 0.042) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + 1);
    }
    function drawGuide(alpha) {
      gc.clearRect(0, 0, R, R);
      if (!alpha) return;
      gc.globalAlpha = alpha;
      gc.strokeStyle = '#d9d9d9'; gc.lineWidth = R * GUIDE_W; gc.lineCap = 'round'; gc.lineJoin = 'round';
      strokes.forEach(function (st) { path(gc, st); gc.stroke(); });
      gc.globalAlpha = 1;
    }

    /* 화면에 맞추기: 큰 정사각형에서 시작해 단추까지 화면에 들어올 때까지 줄인다 */
    var size = 320;
    function setSize(v) { size = v; sheet.style.width = v + 'px'; sheet.style.height = v + 'px'; [paint, guide, ink].forEach(function (c) { c.style.width = v + 'px'; c.style.height = v + 'px'; }); }
    function layout() {
      if (!document.body.contains(sheet)) { window.removeEventListener('resize', layout); return; }
      setSize(Math.min(window.innerWidth - 20, 460));
      var guard = 0, Wd = document.documentElement.clientWidth;
      var tooBig = function () {
        return bar.getBoundingClientRect().bottom > window.innerHeight - 4 || sheet.getBoundingClientRect().bottom > window.innerHeight - 4 ||
          pad.scrollWidth > pad.clientWidth + 1 || [title, verdict, tools, bar, sheet].some(function (e) { return e.getBoundingClientRect().right > Wd - 2; });
      };
      while (tooBig() && size > 140 && guard++ < 90) setSize(size - 6);
    }
    function pos(e) { var r = ink.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100]; }
    function eventsOf(e) { var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || []; return evs.length ? evs : [e]; }

    var phase = 'draw';   /* draw → color */

    /* ===== 따라 그리기 ===== */
    var tS = strokes.map(function (st) { return resample(st, 1); });
    var sLen = strokes.map(len);
    var si = 0, prog = 0, active = false, lastPt = null, offSince = 0;
    var START_TOL = 13, TOL = 14, LOOK = 14;
    function tip() { return tS[si][prog]; }
    function strokeDone(q) { var T = tS[si], n = T.length - 1; if (n - prog <= 4) return true; return (prog >= 0.5 * n || n <= 26) && dist(q, T[n]) <= TOL * 0.8; }
    var pulse = 0, raf = 0;
    function drawGuided() {
      ic.clearRect(0, 0, R, R);
      ic.strokeStyle = '#1982c4'; ic.lineWidth = R * LINE_W; ic.lineCap = 'round'; ic.lineJoin = 'round';
      for (var k = 0; k < strokes.length; k++) {
        if (k < si) { path(ic, tS[k]); ic.stroke(); }
        else if (k === si && prog > 0) { path(ic, tS[k].slice(0, prog + 1)); ic.stroke(); }
      }
      if (si >= strokes.length) return;
      if (prog === 0) startDot(ic, strokes[si], si, 1 + 0.2 * pulse);
      else { var p = tip(); ic.strokeStyle = 'rgba(255,89,94,.9)'; ic.lineWidth = Math.max(3, R * 0.01); ic.beginPath(); ic.arc(S(p[0]), S(p[1]), R * (0.04 + 0.01 * pulse), 0, Math.PI * 2); ic.stroke(); }
      var st = tS[si], a = st[Math.min(prog, st.length - 1)], b = st[Math.min(prog + 6, st.length - 1)];
      if (dist(a, b) > 2) {
        var ang = Math.atan2(b[1] - a[1], b[0] - a[0]), r = R * 0.065, x = S(a[0]) + Math.cos(ang) * r, y = S(a[1]) + Math.sin(ang) * r, h = R * 0.026;
        ic.fillStyle = 'rgba(255,89,94,.85)'; ic.beginPath();
        ic.moveTo(x + Math.cos(ang) * h, y + Math.sin(ang) * h); ic.lineTo(x + Math.cos(ang + 2.4) * h, y + Math.sin(ang + 2.4) * h); ic.lineTo(x + Math.cos(ang - 2.4) * h, y + Math.sin(ang - 2.4) * h);
        ic.closePath(); ic.fill();
      }
    }
    function tick(t) {
      if (!document.body.contains(sheet)) { raf = 0; return; }
      pulse = (Math.sin(t / 220) + 1) / 2;
      if (phase === 'draw' && guided && !playing && si < strokes.length) drawGuided();
      raf = requestAnimationFrame(tick);
    }
    function stepTo(q) {
      var st = tS[si], best = -1, bestD = 1e9, end = Math.min(st.length - 1, prog + LOOK);
      for (var j = prog; j <= end; j++) { var d = dist(q, st[j]); if (d < bestD) { bestD = d; best = j; } }
      if (bestD <= TOL) {
        if (offSince) { offSince = 0; if (verdict.textContent.indexOf('회색 길') === 0) verdict.textContent = ''; }
        if (best > prog) { prog = best; if (prog % 8 === 0) K.sfx.note(480 + prog * 3, 0.05); }
        if (strokeDone(q)) completeStroke();
      } else if (!offSince) offSince = Date.now();
      else if (Date.now() - offSince > 500) { verdict.textContent = '회색 길을 따라가요 🐾'; offSince = Date.now() + 1e6; }
    }
    function completeStroke() {
      prog = tS[si].length - 1; active = false;
      si++; prog = 0;
      if (si < strokes.length) { K.sfx.pop(); verdict.textContent = (si + 1) + '번 빨간 점에서 시작해요'; drawGuided(); }
      else { drawGuided(); drawDone(); }
    }
    function advance(a, b) {
      var n = Math.max(1, Math.ceil(dist(a, b) / 1.5));
      for (var k = 1; k <= n && active; k++) stepTo([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    function guidedDown(e) {
      if (si >= strokes.length) return;
      var p = pos(e);
      if (dist(p, tip()) <= START_TOL) {
        active = true; lastPt = p; offSince = 0; verdict.textContent = '';
        if (sLen[si] < 6) { completeStroke(); return; }
        stepTo(p);
      } else {
        active = false;
        verdict.textContent = prog === 0 ? (si + 1) + '번 빨간 점을 먼저 눌러요 👆' : '멈춘 곳(빨간 고리)에서 이어서 그려요';
      }
    }
    function guidedMove(e) {
      var evs = eventsOf(e);
      for (var k = 0; k < evs.length; k++) {
        var p = pos(evs[k]);
        if (!active && si < strokes.length && lastPt && dist(p, tip()) <= START_TOL * 0.7) {
          active = true; offSince = 0; verdict.textContent = '';
          if (sLen[si] < 6) { completeStroke(); lastPt = p; continue; }
        }
        if (active) advance(lastPt || p, p);
        lastPt = p;
      }
    }

    /* ===== 혼자 그리기 ===== */
    var drawn = [], cur = null;
    function drawFree() {
      ic.clearRect(0, 0, R, R);
      ic.strokeStyle = '#2b2b2b'; ic.fillStyle = '#2b2b2b'; ic.lineWidth = R * LINE_W; ic.lineCap = 'round'; ic.lineJoin = 'round';
      drawn.forEach(function (st) {
        if (st.length < 2) { ic.beginPath(); ic.arc(S(st[0][0]), S(st[0][1]), R * LINE_W / 2, 0, Math.PI * 2); ic.fill(); return; }
        path(ic, st); ic.stroke();
      });
    }

    /* ===== 시범 ===== */
    var playing = false, demoTimer = null, demoNext = null;
    function stopDemo() {
      if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
      if (demoNext) { clearTimeout(demoNext); demoNext = null; }
      if (playing) { playing = false; if (guided) drawGuided(); else drawFree(); }
    }
    function demo() {
      if (playing || phase !== 'draw') return;
      playing = true; ic.clearRect(0, 0, R, R);
      if (guided) { si = 0; prog = 0; active = false; }
      var k = 0;
      verdict.textContent = '그리는 순서를 잘 봐요 👀';
      (function one() {
        if (!playing) return;
        if (k >= strokes.length) { demoNext = setTimeout(function () { stopDemo(); verdict.textContent = guided ? '빨간 점에서 시작해 따라 그려요 ✏️' : '이제 혼자 그려 봐요 🖍'; }, 350); return; }
        var st = tS[k], i = 1, stepN = Math.max(1, Math.round(st.length / 16));
        ic.strokeStyle = '#ffb703'; ic.lineWidth = R * LINE_W; ic.lineCap = 'round'; ic.lineJoin = 'round';
        demoTimer = setInterval(function () {
          if (!playing) { clearInterval(demoTimer); demoTimer = null; return; }
          if (i >= st.length) { clearInterval(demoTimer); demoTimer = null; k++; demoNext = setTimeout(one, 200); return; }
          var j = Math.min(st.length - 1, i + stepN);
          ic.beginPath(); ic.moveTo(S(st[i - 1][0]), S(st[i - 1][1]));
          for (var m = i; m <= j; m++) ic.lineTo(S(st[m][0]), S(st[m][1]));
          ic.stroke(); i = j + 1;
        }, 22);
      })();
    }

    /* ===== 그리기 끝 → 색칠 ===== */
    function drawDone() {
      if (phase !== 'draw') return;
      if (!guided && !drawn.some(function (st) { return st.length > 1; })) { verdict.textContent = '먼저 그림을 그려 보세요 ✏️'; K.sfx.wrong(); return; }
      stopDemo();
      markDone(pic.id); K.addStar(1); K.event('trace'); K.sfx.correct();
      K.speak(pic.n + K.josa(pic.n, '을/를') + ' 다 그렸어요. 이제 칸을 눌러서 색칠해요');
      startColor();
    }

    /* 색칠: 선 층(ink)을 벽으로 보고, 누른 곳과 이어진 칸을 칠한다 */
    var COLORS = ['#e63946', '#ff8c42', '#ffca3a', '#8ac926', '#4caf50', '#8fd3f4', '#1982c4', '#8e44ad', '#ff8fa3', '#8d5524', '#9e9e9e', '#ffffff'];
    var color = COLORS[0], tool = 'fill', history = [], fills = 0;
    function startColor() {
      phase = 'color';
      drawGuide(0);
      /* 선을 다시 그린다: 따라 그리기는 반듯한 밑그림 선으로, 혼자 그리기는 아이가 그린 선 그대로 */
      ic.clearRect(0, 0, R, R);
      ic.strokeStyle = '#2b2b2b'; ic.fillStyle = '#2b2b2b'; ic.lineCap = 'round'; ic.lineJoin = 'round';
      if (guided) { ic.lineWidth = R * OUT_W; strokes.forEach(function (st) { if (len(st) < 6) { ic.beginPath(); ic.arc(S(st[0][0]), S(st[0][1]), R * 0.025, 0, Math.PI * 2); ic.fill(); } else { path(ic, st); ic.stroke(); } }); }
      else drawFree();
      title.textContent = pic.e + ' ' + pic.n + ' 색칠하기';
      verdict.textContent = '색을 고르고 칸을 눌러요 🎨';
      tools.innerHTML = ''; bar.innerHTML = '';
      var pal = el('div', { class: 'sk-pal' });
      COLORS.forEach(function (c) {
        var b = el('button', { style: 'background:' + c, class: c === color ? 'sel' : '', title: '색' });
        b.addEventListener('click', function () { color = c; pal.querySelectorAll('button').forEach(function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); K.sfx.pop(); });
        pal.appendChild(b);
      });
      tools.appendChild(pal);
      var tb = {};
      [['fill', '💧 채우기'], ['brush', '🖌️ 붓']].forEach(function (t) {
        var b = el('button', { class: 'kl-btn' + (t[0] === tool ? ' sel-tool' : ''), text: t[1] });
        b.addEventListener('click', function () { tool = t[0]; for (var k in tb) tb[k].classList.toggle('sel-tool', k === tool); K.sfx.pop(); verdict.textContent = tool === 'fill' ? '칸을 누르면 그 칸이 칠해져요' : '손가락으로 문질러 칠해요'; });
        tb[t[0]] = b; bar.appendChild(b);
      });
      bar.appendChild(el('button', { class: 'kl-btn', text: '↩ 되돌리기', onclick: function () { var h = history.pop(); if (h) pc.putImageData(h, 0, 0); K.sfx.pop(); } }));
      bar.appendChild(el('button', { class: 'kl-btn green', text: '💾 저장', onclick: save }));
      bar.appendChild(el('button', { class: 'kl-btn', text: '🔁 다시', onclick: function () { K.sfx.click(); open(idx); } }));
      layout();
    }
    function snap() { history.push(pc.getImageData(0, 0, R, R)); if (history.length > 15) history.shift(); }
    function hexRGB(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function fillAt(p) {
      var x0 = Math.floor(S(p[0])), y0 = Math.floor(S(p[1]));
      if (x0 < 0 || y0 < 0 || x0 >= R || y0 >= R) return;
      var wall = ic.getImageData(0, 0, R, R).data;
      if (wall[(y0 * R + x0) * 4 + 3] >= 128) { verdict.textContent = '선 말고 칸 안쪽을 눌러요'; return; }
      snap();
      var img = pc.getImageData(0, 0, R, R), px = img.data, rgb = hexRGB(color);
      var seen = new Uint8Array(R * R), stack = [y0 * R + x0], n = 0;
      seen[y0 * R + x0] = 1;
      while (stack.length) {
        var i = stack.pop(), x = i % R, y = (i - x) / R;
        px[i * 4] = rgb[0]; px[i * 4 + 1] = rgb[1]; px[i * 4 + 2] = rgb[2]; px[i * 4 + 3] = 255; n++;
        var nb = [x > 0 ? i - 1 : -1, x < R - 1 ? i + 1 : -1, y > 0 ? i - R : -1, y < R - 1 ? i + R : -1];
        for (var k = 0; k < 4; k++) { var j = nb[k]; if (j < 0 || seen[j]) continue; seen[j] = 1; if (wall[j * 4 + 3] < 128) stack.push(j); else { px[j * 4] = rgb[0]; px[j * 4 + 1] = rgb[1]; px[j * 4 + 2] = rgb[2]; px[j * 4 + 3] = 255; } }
      }
      pc.putImageData(img, 0, 0);
      fills++; K.sfx.pop();
      verdict.textContent = n > R * R * 0.6 ? '바깥이 칠해졌어요. 마음에 안 들면 ↩ 되돌리기' : '';
    }
    var brushing = false, bLast = null;
    function brushTo(p) {
      pc.strokeStyle = color; pc.fillStyle = color; pc.lineWidth = R * 0.07; pc.lineCap = 'round'; pc.lineJoin = 'round';
      if (!bLast) { pc.beginPath(); pc.arc(S(p[0]), S(p[1]), R * 0.035, 0, Math.PI * 2); pc.fill(); }
      else { pc.beginPath(); pc.moveTo(S(bLast[0]), S(bLast[1])); pc.lineTo(S(p[0]), S(p[1])); pc.stroke(); }
      bLast = p;
    }
    function save() {
      if (!fills) { K.toast('칸을 눌러 색칠해 볼까요? 🎨'); return; }
      var out = document.createElement('canvas'); out.width = 320; out.height = 240;
      var o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, 320, 240);
      o.drawImage(paint, 40, 0, 240, 240); o.drawImage(ink, 40, 0, 240, 240);
      var url = out.toDataURL('image/jpeg', 0.75);
      K.mutate(function (d) { d.drawings.push({ t: Date.now(), title: pic.n + ' 색칠', img: url }); if (d.drawings.length > 40) d.drawings.shift(); });
      K.addStar(2); K.event('save'); K.sfx.win(); K.confetti(); K.speak('멋지게 색칠했어요! 갤러리에 저장했어요');
      fills = 0;
    }

    /* ===== 입력 ===== */
    var down = false;
    ink.addEventListener('pointerdown', function (e) {
      stopDemo(); down = true; try { ink.setPointerCapture(e.pointerId); } catch (er) { }
      var p = pos(e);
      if (phase === 'color') {
        if (tool === 'fill') fillAt(p); else { snap(); brushing = true; bLast = null; brushTo(p); fills++; }
        return;
      }
      if (guided) { guidedDown(e); return; }
      cur = [p]; drawn.push(cur); drawFree(); verdict.textContent = '';
    });
    ink.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (phase === 'color') { if (brushing) eventsOf(e).forEach(function (ev) { brushTo(pos(ev)); }); return; }
      if (guided) { guidedMove(e); return; }
      eventsOf(e).forEach(function (ev) { cur.push(pos(ev)); });
      drawFree();
    });
    function up() {
      down = false; brushing = false; bLast = null;
      if (phase === 'draw' && guided) { active = false; lastPt = null; if (si < strokes.length && prog > 0) verdict.textContent = '멈춘 곳에서 이어서 그려요'; }
    }
    ink.addEventListener('pointerup', up);
    ink.addEventListener('pointercancel', up);

    /* ===== 그리기 단추 ===== */
    drawGuide(guided ? 1 : 0.55);
    verdict.textContent = guided ? '빨간 점에서 시작해 따라 그려요 ✏️' : '흐린 그림을 보고 혼자 그려 봐요 🖍';
    bar.appendChild(el('button', { class: 'speak-btn', text: '👀 보여줘', onclick: function () { K.sfx.click(); demo(); } }));
    bar.appendChild(el('button', { class: 'kl-btn', text: '🧽 지우기', onclick: function () {
      stopDemo(); if (guided) { si = 0; prog = 0; active = false; lastPt = null; drawGuided(); } else { drawn = []; drawFree(); }
      verdict.textContent = '처음부터 다시 그려요'; K.sfx.pop();
    } }));
    if (!guided) bar.appendChild(el('button', { class: 'kl-btn green', text: '✔ 다 그렸어요', onclick: drawDone }));
    bar.appendChild(el('button', { class: 'kl-btn', text: guided ? '🖍 혼자 그리기' : '✏️ 따라 그리기', onclick: function () { K.sfx.click(); stopDemo(); setMode(guided ? 'free' : 'guide'); open(idx); } }));
    bar.appendChild(el('button', { class: 'kl-btn', text: '🎨 바로 색칠', title: '그리기를 건너뛰고 밑그림에 색칠해요', onclick: function () {
      K.sfx.click(); stopDemo(); guided = true; si = strokes.length; startColor();
    } }));

    layout();
    window.addEventListener('resize', layout);
    raf = requestAnimationFrame(tick);
    K.speak(pic.n + ' 그리기. ' + (guided ? '빨간 점에서 시작해 선을 따라가요' : '흐린 그림을 보고 그려 봐요'));
    setTimeout(function () { if (document.body.contains(sheet) && phase === 'draw' && !down && si === 0 && prog === 0 && !drawn.length) demo(); }, 900);

    /* 검사용 */
    global.__sketchState = function () { return { pic: pic.id, mode: guided ? 'guide' : 'free', phase: phase, stroke: si, strokes: strokes.length, fills: fills }; };
  }

  global.KidSketch = {
    start: function (mainEl, backFn) { K = window.KidLab; el = K.el; main = mainEl; onHome = backFn; list(); },
    pics: PICS
  };
})(window);
