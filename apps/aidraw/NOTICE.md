# AI 그림 맞히기가 쓰는 것

- **모델** `model/quickdraw-100-int8-feat.onnx` — easydetect quickdraw-100 (ed-s-224-cls, 8비트). Apache-2.0 (`model/LICENSE`). **바꾼 것:** 가르치기에 쓰려고 마지막 층에 들어가는 특징 1024개를 출력(`feat`)으로 하나 더 내보내게 했다. 가중치와 확률(`probs`)은 원본과 같다.
- **학습 데이터** — The Quick, Draw! Dataset, Google, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). <https://github.com/googlecreativelab/quickdraw-dataset>
  J. Jongejan, H. Rowley, T. Kawashima, J. Kim, N. Fox-Gieg. The Quick, Draw! A.I. Experiment, 2016.
- **그림 다듬기 방식** (28칸으로 줄였다 늘리기)과 가르치기의 특징 쓰는 법, **종이 그림 읽기** (`camera.js`, easydraw의 `js/camera.js`를 고쳐 씀) — easydraw, circulus (THE MAKER), Apache-2.0.
- **실행기** `ort/` — ONNX Runtime Web 1.30.0, Microsoft, MIT (`ort/LICENSE`).

이 앱은 Google과 관련이 없다.
