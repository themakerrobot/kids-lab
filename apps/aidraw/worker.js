/* 그림을 알아맞히는 일꾼. 100가지 확률(p)과, 가르치기에 쓰는 특징 1024개(f)를 돌려준다. 그리는 동안 화면이 멈칫하지 않게 화면과 따로 돈다 */
importScripts('ort/ort.wasm.min.js');
var session = null, N = 224;
self.onmessage = function (e) {
  var m = e.data;
  if (m.type === 'load') {
    ort.env.wasm.wasmPaths = new URL('ort/', self.location.href).href;
    ort.env.wasm.wasmBinary = m.wasm; ort.env.wasm.numThreads = 1;
    ort.InferenceSession.create(new Uint8Array(m.model), { executionProviders: ['wasm'] }).then(function (s) {
      session = s; self.postMessage({ type: 'ready' });
    }).catch(function (err) { self.postMessage({ type: 'error', msg: String(err && err.message || err) }); });
  } else if (m.type === 'run') {
    var f = {}; f[session.inputNames[0]] = new ort.Tensor('float32', m.x, [1, 3, N, N]);
    session.run(f).then(function (o) { self.postMessage({ type: 'probs', id: m.id, p: Array.prototype.slice.call(o.probs.data), f: Float32Array.from(o.feat.data) }); })
      .catch(function (err) { self.postMessage({ type: 'fail', id: m.id, msg: String(err && err.message || err) }); });
  }
};
