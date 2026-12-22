/* 종이 그림 읽기: 카메라에 비친 종이에서 선만 뽑아 흰 바탕 검은 선으로 만든다.
   easydraw(circulus, THE MAKER)의 js/camera.js를 고쳐 쓴 것이다. Apache-2.0 (model/LICENSE, NOTICE.md).
   바꾼 것: 계속 읽지 않고 한 장을 찍어 그림판으로 옮기게, 그림이 있는 칸을 함께 돌려주게 했다.
   모두 기기 안에서 하고, 사진은 저장하지 않는다. */
(function (global) {
  'use strict';
  const WORK = 256;        // 네모 안을 이 크기로 읽는다
  const RADIUS = 12;       // 둘레 평균을 내는 넓이
  const DARK = 0.80;       // 둘레 평균보다 이만큼 어두워야 선
  const STEP = 16;         // 밝기 차이가 적어도 이만큼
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

    // 1. 밝기와, 둘레 평균을 빨리 구하기 위한 누적합
    const grey = new Float32Array(n);
    for (let p = 0, q = 0; p < n; p++, q += 4) grey[p] = 0.299 * px[q] + 0.587 * px[q + 1] + 0.114 * px[q + 2];
    const I = new Float64Array((N + 1) * (N + 1));
    for (let y = 0; y < N; y++) {
      let row = 0;
      for (let x = 0; x < N; x++) { row += grey[y * N + x]; I[(y + 1) * (N + 1) + x + 1] = I[y * (N + 1) + x + 1] + row; }
    }

    // 2. 선: 둘레 종이보다 어두운 곳 (그늘은 선이 되지 않는다)
    const ink = new Uint8Array(n);
    for (let y = 0; y < N; y++) {
      const y0 = Math.max(0, y - RADIUS), y1 = Math.min(N, y + RADIUS + 1);
      for (let x = 0; x < N; x++) {
        const x0 = Math.max(0, x - RADIUS), x1 = Math.min(N, x + RADIUS + 1);
        const sum = I[y1 * (N + 1) + x1] - I[y0 * (N + 1) + x1] - I[y1 * (N + 1) + x0] + I[y0 * (N + 1) + x0];
        const mean = sum / ((y1 - y0) * (x1 - x0)), g = grey[y * N + x];
        if (g < mean * DARK && mean - g > STEP) ink[y * N + x] = 1;
      }
    }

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

  global.PaperCam = { read: read, GUIDE: GUIDE };
})(window);
