# AI 그림 맞히기가 쓰는 것

- **모델** `model/quickdraw-100-int8.onnx` — easydetect quickdraw-100 (ed-s-224-cls, 8비트). Apache-2.0 (`model/LICENSE`). 파일은 고치지 않았다.
- **학습 데이터** — The Quick, Draw! Dataset, Google, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). <https://github.com/googlecreativelab/quickdraw-dataset>
  J. Jongejan, H. Rowley, T. Kawashima, J. Kim, N. Fox-Gieg. The Quick, Draw! A.I. Experiment, 2016.
- **그림 다듬기 방식** (28칸으로 줄였다 늘리기) — easydraw, circulus (THE MAKER), Apache-2.0.
- **실행기** `ort/` — ONNX Runtime Web 1.30.0, Microsoft, MIT (`ort/LICENSE`).

이 앱은 Google과 관련이 없다.
