/* 컴퓨터 운전사 (플레이어의 '운전 도우미'도 같은 두뇌를 써요) */
function pilot(car, skill, offset){
  const T = Track, u = Math.max(0, car.fwd), look = Math.round((6 + u*.42) / T.step), i = T.at(car.i + look);
  const off = clamp(T.line[i] + (offset || 0), -5.2, 5.2), gx = T.x[i] + T.tz[i]*off - car.x, gz = T.z[i] - T.tx[i]*off - car.z;
  const f = gx*Math.sin(car.yaw) + gz*Math.cos(car.yaw), l = gx*Math.cos(car.yaw) - gz*Math.sin(car.yaw);
  const need = Math.atan2(2*(car.spec.a+car.spec.b)*l, f*f + l*l), maxS = Math.min(.56, (car.spec.a+car.spec.b)*11.5/Math.max(u*u, 1) + .085);
  const steer = clamp((f < 0 ? Math.sign(l)*maxS : need*1.25) / maxS, -1, 1);
  const goal = Math.min(T.v[T.at(car.i + 2 + Math.round(u*.06))], T.v[T.at(car.i + 8)]) * skill * Math.sqrt(car.spec.mu/1.18), e = goal - u;
  return {steer, gas:e > 0 ? clamp(e*.5, .15, 1) : 0, brake:e < -1.2 ? clamp(-e*.16, 0, 1) : 0};
}
