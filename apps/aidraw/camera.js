/* 종이 그림 읽기: 카메라에 비친 종이에서 선만 뽑아 흰 바탕 검은 선으로 만든다.
   easydraw(circulus, THE MAKER)의 js/camera.js를 고쳐 쓴 것이다. Apache-2.0 (model/LICENSE, NOTICE.md).
   바꾼 것: 계속 읽지 않고 한 장을 찍어 그림판으로 옮기게, 그림이 있는 칸을 함께 돌려주게, 공책 줄을 빼게 했다.
   모두 기기 안에서 하고, 사진은 저장하지 않는다. */
(function (global) {
  'use strict';
  const WORK = 256;        // 네모 안을 이 크기로 읽는다
  const RADIUS = 12;       // 둘레 평균을 내는 넓이
  const STRONG = 0.14;     // 둘레보다 이만큼(비율) 어두우면 선
  const WEAK = 0.08;       // 선에 이어져 있으면 이만큼 흐려도 선
  const FAINT = 0.05;      // 공책 줄을 찾을 때는 이만큼 흐린 것도 본다
  const SPECK = 0.0012;    // 이보다 작은 점은 잡티
  const LEAST = 0.0025;    // 선이 이보다 적으면 빈 종이
  const STROKE = 0.06;     // 그림 크기에 견준 선 굵기
  const GUIDE = 0.8;       // 화면 짧은 쪽에서 안내 네모가 차지하는 몫
  const work = Object.assign(document.createElement('canvas'), { width: WORK, height: WORK });

  /* src(비디오나 캔버스, 크기 w×h)의 가운데 네모를 읽어 out에 그린다. 그림이 있으면 out에서의 자리 [x0, y0, x1, y1], 없으면 null */
  function read(src, w, h, out) {
    const o = out.getContext('2d'), gx = work.getContext('2d', { willReadFrequently: true });
    o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height);
    if (!w || !h) return null;
    const side = Math.min(w, h) * GUIDE;
    gx.drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, WORK, WORK);
    const px = gx.getImageData(0, 0, WORK, WORK).data, N = WORK, n = N * N;

    // 1. 선 찾기: 먼저 밝기로 본다
    let look = scan(px, N, 0.299, 0.587, 0.114);

    // 2. 공책 줄이 보이면 줄이 가장 안 보이는 색(빨강·초록·파랑)으로 다시 본다. 연필은 어느 색으로 봐도 진하기가 같다
    let across = findLines(look.faint, N, false), down = findLines(look.faint, N, true), rule = ruleDepth(look.depth, across, down, N);
    if (rule > 0) {
      for (const c of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
        const other = scan(px, N, c[0], c[1], c[2]), r = ruleDepth(other.depth, across, down, N);
        if (r < rule * 0.8) { rule = r; look = other; }
      }
    }
    const ink = pickInk(look, N, rule, across, down);

    // 3. 잡티와, 네모 가장자리에 닿은 것(손가락·종이 끝)은 버린다
    const label = new Int32Array(n), stack = new Int32Array(n);
    let total = 0, next = 0;
    const keep = new Uint8Array(n);
    for (let s = 0; s < n; s++) {
      if (!ink[s] || label[s]) continue;
      next++; let top = 0, size = 0, edge = false; stack[top++] = s; label[s] = next;
      const members = [];
      while (top) {
        const p = stack[--top]; members.push(p); size++;
        const x = p % N, y = (p / N) | 0;
        if (x === 0 || y === 0 || x === N - 1 || y === N - 1) edge = true;
        if (x > 0 && ink[p - 1] && !label[p - 1]) { label[p - 1] = next; stack[top++] = p - 1; }
        if (x < N - 1 && ink[p + 1] && !label[p + 1]) { label[p + 1] = next; stack[top++] = p + 1; }
        if (y > 0 && ink[p - N] && !label[p - N]) { label[p - N] = next; stack[top++] = p - N; }
        if (y < N - 1 && ink[p + N] && !label[p + N]) { label[p + N] = next; stack[top++] = p + N; }
      }
      if (edge || size < SPECK * n) continue;
      for (const p of members) keep[p] = 1;
      total += size;
    }
    if (total < LEAST * n) return null;

    // 4. 가는 연필 선을 그림판 선만큼 굵게 한다
    let x0 = N, y0 = N, x1 = -1, y1 = -1, outline = 0;
    for (let p = 0; p < n; p++) {
      if (!keep[p]) continue;
      const x = p % N, y = (p / N) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (!keep[p - 1] || !keep[p + 1] || !keep[p - N] || !keep[p + N]) outline++;
    }
    const width = 2 * total / Math.max(outline, 1);
    const want = STROKE * Math.max(x1 - x0, y1 - y0);
    const r = Math.max(0, Math.min(10, Math.round((want - width) / 2)));
    const mask = r ? grow(keep, N, r) : keep;

    const img = gx.createImageData(N, N), d = img.data;
    for (let p = 0, q = 0; p < n; p++, q += 4) { const c = mask[p] ? 0 : 255; d[q] = d[q + 1] = d[q + 2] = c; d[q + 3] = 255; }
    gx.putImageData(img, 0, 0);
    o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(work, 0, 0, out.width, out.height);
    const k = out.width / N;
    return [Math.max(0, x0 - r - 1) * k, Math.max(0, y0 - r - 1) * k, Math.min(N, x1 + r + 2) * k, Math.min(N, y1 + r + 2) * k];
  }

  /* 선을 r칸만큼 둥글게 굵힌다: 네모로 굵힌 것과 마름모로 굵힌 것이 겹치는 곳 */
  function grow(mask, N, r) {
    const a = boxMax(mask, N, r);
    const b = diamond(mask, N, Math.round(r * 1.41));
    const out = new Uint8Array(N * N);
    for (let p = 0; p < out.length; p++) out[p] = a[p] & b[p];
    return out;
  }

  function boxMax(mask, N, r) {
    const h = new Uint8Array(N * N), out = new Uint8Array(N * N), dist = new Int32Array(N);
    for (let y = 0; y < N; y++) {         
      let last = -1e9;
      for (let x = 0; x < N; x++) { if (mask[y * N + x]) last = x; dist[x] = x - last; }
      last = 1e9;
      for (let x = N - 1; x >= 0; x--) { if (mask[y * N + x]) last = x; if (Math.min(dist[x], last - x) <= r) h[y * N + x] = 1; }
    }
    for (let x = 0; x < N; x++) {         
      let last = -1e9;
      for (let y = 0; y < N; y++) { if (h[y * N + x]) last = y; dist[y] = y - last; }
      last = 1e9;
      for (let y = N - 1; y >= 0; y--) { if (h[y * N + x]) last = y; if (Math.min(dist[y], last - y) <= r) out[y * N + x] = 1; }
    }
    return out;
  }

  /* 가로·세로 걸음 수로 r칸까지 굵힌다 */
  function diamond(mask, N, r) {
    const BIG = 1 << 20, d = new Int32Array(N * N);
    for (let p = 0; p < d.length; p++) d[p] = mask[p] ? 0 : BIG;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const p = y * N + x;
      if (x > 0 && d[p - 1] + 1 < d[p]) d[p] = d[p - 1] + 1;
      if (y > 0 && d[p - N] + 1 < d[p]) d[p] = d[p - N] + 1;
    }
    for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
      const p = y * N + x;
      if (x < N - 1 && d[p + 1] + 1 < d[p]) d[p] = d[p + 1] + 1;
      if (y < N - 1 && d[p + N] + 1 < d[p]) d[p] = d[p + N] + 1;
    }
    const out = new Uint8Array(N * N);
    for (let p = 0; p < out.length; p++) out[p] = d[p] <= r ? 1 : 0;
    return out;
  }

  /* 한 색으로 보고 둘레 종이보다 얼마나 어두운지(depth) 잰다. 그늘은 둘레도 함께 어두워 선이 되지 않는다.
     연필 결이 끊겨 보이지 않게 먼저 이웃 칸과 살짝 섞는다 */
  function scan(px, N, r, g, b) {
    const n = N * N, raw = new Float32Array(n), grey = new Float32Array(n), depth = new Float32Array(n), faint = new Uint8Array(n);
    for (let p = 0, q = 0; p < n; p++, q += 4) raw[p] = r * px[q] + g * px[q + 1] + b * px[q + 2];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const p = y * N + x, l = x ? p - 1 : p, m = x < N - 1 ? p + 1 : p, u = y ? N : 0, d = y < N - 1 ? N : 0;
      grey[p] = (4 * raw[p] + 2 * (raw[l] + raw[m] + raw[p - u] + raw[p + d]) + raw[l - u] + raw[m - u] + raw[l + d] + raw[m + d]) / 16;
    }
    const I = new Float64Array((N + 1) * (N + 1));   // 둘레 평균을 빨리 구하기 위한 누적합
    for (let y = 0; y < N; y++) { let row = 0; for (let x = 0; x < N; x++) { row += grey[y * N + x]; I[(y + 1) * (N + 1) + x + 1] = I[y * (N + 1) + x + 1] + row; } }
    for (let y = 0; y < N; y++) {
      const y0 = Math.max(0, y - RADIUS), y1 = Math.min(N, y + RADIUS + 1);
      for (let x = 0; x < N; x++) {
        const x0 = Math.max(0, x - RADIUS), x1 = Math.min(N, x + RADIUS + 1), p = y * N + x;
        const mean = (I[y1 * (N + 1) + x1] - I[y0 * (N + 1) + x1] - I[y1 * (N + 1) + x0] + I[y0 * (N + 1) + x0]) / ((y1 - y0) * (x1 - x0));
        depth[p] = mean > 24 ? (mean - grey[p]) / mean : 0; if (depth[p] > FAINT) faint[p] = 1;
      }
    }
    return { depth, faint };
  }

  /* 공책 줄이 얼마나 진한지: 줄 위 진하기의 가운데 값. 그림과 겹친 곳에 속지 않는다. 줄이 없으면 0 */
  function ruleDepth(depth, across, down, N) {
    const a = [];
    for (const [lines, v2] of [[across, false], [down, true]]) for (const l of lines) l.forEach((v, u) => {
      let best = 0; for (let k = Math.round(v) - 1; k <= Math.round(v) + 1; k++) if (k >= 0 && k < N) best = Math.max(best, depth[v2 ? u * N + k : k * N + u]);
      a.push(best);
    });
    return a.length ? Math.max(0.001, part(a, 0.5)) : 0;
  }
  const part = (a, f) => a.length ? a.sort((x, y) => x - y)[Math.floor((a.length - 1) * f)] : 0;

  /* 그림 선 고르기: 진한 곳(strong)을 찾고, 거기 이어진 조금 흐린 곳(weak)까지 선으로 본다.
     공책 줄이 있으면 그 줄보다 진한 것만 본다. 그림이 줄만큼 흐리면 줄 자리의 가는 토막만 지운다 */
  function pickInk(look, N, rule, across, down) {
    const n = N * N, depth = look.depth, ink = new Uint8Array(n);
    /* 모눈이 만나는 점은 줄보다 조금 더 진하다. 줄이 흐려도 그만큼은 여유를 둔다 */
    let strong = Math.max(STRONG, rule * 1.3 + (rule ? 0.05 : 0)), weak = Math.max(WEAK, rule * 1.2), cut = false;
    if (rule > WEAK * 0.7) {
      const near = new Uint8Array(n), mine = [];
      for (const [lines, v2] of [[across, false], [down, true]]) for (const l of lines) l.forEach((v, u) => { for (let k = Math.round(v) - 3; k <= Math.round(v) + 3; k++) if (k >= 0 && k < N) near[v2 ? u * N + k : k * N + u] = 1; });
      for (let p = 0; p < n; p++) if (!near[p] && depth[p] > STRONG) mine.push(depth[p]);
      const pen = mine.length > 40 ? part(mine, 0.6) : 0;
      if (pen > rule * 1.25) { strong = Math.max(STRONG, rule + (pen - rule) * 0.45); weak = Math.max(WEAK, rule + (pen - rule) * 0.2); }
      else { strong = Math.max(STRONG, rule * 0.8); weak = WEAK; cut = true; }
    }
    const stack = new Int32Array(n); let top = 0;
    for (let p = 0; p < n; p++) if (depth[p] > strong) { ink[p] = 1; stack[top++] = p; }
    while (top) {
      const p = stack[--top], x = p % N, y = (p / N) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, q = Y * N + X; if (X < 0 || Y < 0 || X >= N || Y >= N || ink[q] || depth[q] <= weak) continue;
        ink[q] = 1; stack[top++] = q;
      }
    }
    if (cut) { wipe(ink, across, N, false); wipe(ink, down, N, true); }
    return ink;
  }
  function wipe(ink, lines, N, down) {
    const at = down ? (u, v) => u * N + v : (u, v) => v * N + u, src = ink.slice();
    for (const l of lines) l.forEach((v, u) => {
      let c = -1; for (const k of [0, -1, 1]) { const q = Math.round(v) + k; if (c < 0 && q >= 0 && q < N && src[at(u, q)]) c = q; } if (c < 0) return;
      let a = c, b = c; while (a > 0 && src[at(u, a - 1)]) a--; while (b < N - 1 && src[at(u, b + 1)]) b++;
      if (b - a + 1 <= 3) for (let k = a; k <= b; k++) ink[at(u, k)] = 0;
    });
  }
  /* 공책 줄 찾기: 한쪽 끝에서 반대쪽 끝까지 이어지는 가는 선만 줄로 본다. 그림의 선은 끝에서 끝까지 가지 않는다.
     한 칸씩 따라가므로 조금 기울거나 휜 종이도 된다. down이 참이면 세로줄. 줄마다 [칸 번호] = 자리 */
  function findLines(faint, N, down) {
    const at = down ? (u, v) => u * N + v : (u, v) => v * N + u, THIN = 5, lines = [];
    /* u칸에서 v 가까이 있는 가는 토막 [처음, 끝]. 두꺼우면 'thick', 없으면 null */
    function run(mask, u, v, near) {
      let c = -1;
      for (let d = 0; d <= near && c < 0; d++) { if (v - d >= 0 && v - d < N && mask[at(u, v - d)]) c = v - d; else if (v + d >= 0 && v + d < N && mask[at(u, v + d)]) c = v + d; }
      if (c < 0) return null;
      let a = c, b = c; while (a > 0 && mask[at(u, a - 1)] && c - a <= THIN) a--; while (b < N - 1 && mask[at(u, b + 1)] && b - c <= THIN) b++;
      return b - a + 1 > THIN ? 'thick' : [a, b];
    }
    function follow(u0, v0, dir, s0) {
      const path = []; let v = v0, s = s0, gap = 0, hit = 0, over = 0, u = u0;
      for (u = u0 + dir; u >= 0 && u < N; u += dir) {
        const p = v + s; if (p < 0 || p > N - 1) return { path, hit, over, s, end: true };
        const q = run(faint, u, Math.round(p), 2);
        if (q === 'thick') { v = p; over++; gap = 0; }
        else if (q) { const c = (q[0] + q[1]) / 2, k = path.length < 14 ? 0.25 : 0.06; s = Math.max(-0.4, Math.min(0.4, s + k * (c - p))); v = p + 0.5 * (c - p); hit++; gap = 0; }
        else { v = p; if (++gap > 26) return { path, hit, over, s, end: false }; }
        path.push([u, v]);
      }
      return { path, hit, over, s, end: true };
    }
    for (const f of [0.5, 0.25, 0.75, 0.1, 0.9]) {
      const u0 = Math.round(f * (N - 1));
      for (let v = 0; v < N; v++) {
        if (!faint[at(u0, v)]) continue;
        const q = run(faint, u0, v, 0); if (q === 'thick') { while (v < N && faint[at(u0, v)]) v++; continue; }
        v = q[1]; const c = (q[0] + q[1]) / 2;
        if (lines.some(l => l[u0] !== undefined && Math.abs(l[u0] - c) < 2.5)) continue;
        const a = follow(u0, c, 1, 0), b = follow(u0, c, -1, a.path.length > 20 ? -a.s : 0), span = a.path.length + b.path.length, hit = a.hit + b.hit, over = a.over + b.over;
        if (!a.end || !b.end || span < N * 0.5 || over > span * 0.6 || hit < 0.62 * (span - over)) continue;
        const l = []; l[u0] = c; for (const [u, w] of a.path) l[u] = w; for (const [u, w] of b.path) l[u] = w; lines.push(l);
      }
    }
    return lines;
  }

  global.PaperCam = { read: read, GUIDE: GUIDE };
})(window);
