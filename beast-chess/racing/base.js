/* =========================================================
   🏁 트랙 + 자동차 물리 (화면과 분리되어 있어서 따로 시험할 수 있어요)
   좌표: y가 위쪽. 차의 앞 = (sin yaw, cos yaw), 차의 왼쪽 = (cos yaw, -sin yaw)
   ========================================================= */
const G9 = 9.81;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

