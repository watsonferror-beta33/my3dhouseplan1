export const EYE = 5.3;

export function groundAt(surfaces, x, z, floor) {
  let ground = 0;
  for (const surface of surfaces) {
    if (x >= surface.x0 && x <= surface.x1 && z >= surface.z0 && z <= surface.z1
      && surface.top <= floor + 1.18 && surface.top > ground) ground = surface.top;
  }
  return ground;
}

export function stepWalk(P, dt, keys, joy, collisions, surfaces, furnitureHidden) {
  const turn = (keys.ArrowLeft || keys.KeyQ || keys.BtnL ? 1 : 0)
    - (keys.ArrowRight || keys.KeyE || keys.BtnR ? 1 : 0);
  if (turn) { P.yaw += turn * 1.9 * dt; P.spin = 0; }
  if (P.spin > 0) {
    const delta = Math.min(P.spin, dt * Math.PI * 2 / 9);
    P.yaw += delta;
    P.spin -= delta;
    P.pitch += (-.05 - P.pitch) * Math.min(1, dt * 3);
  }
  let fx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.x;
  let fy = (keys.KeyW || keys.ArrowUp || keys.BtnF ? 1 : 0)
    - (keys.KeyS || keys.ArrowDown || keys.BtnB ? 1 : 0) + joy.y;
  if (fx || fy) P.spin = 0;
  const length = Math.hypot(fx, fy);
  if (length > 1) { fx /= length; fy /= length; }
  const speed = (keys.ShiftLeft || keys.ShiftRight || Math.hypot(joy.x, joy.y) > .95 ? 13 : 7) * dt;
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  P.x += (-sy * fy + cy * fx) * speed;
  P.z += (-cy * fy - sy * fx) * speed;
  for (let iteration = 0; iteration < 3; iteration++) {
    for (const box of collisions) {
      if (box.fur && furnitureHidden) continue;
      if (box.y1 <= P.f + .6 || box.y0 >= P.f + 5.7) continue;
      const cx = Math.max(box.x0, Math.min(P.x, box.x1));
      const cz = Math.max(box.z0, Math.min(P.z, box.z1));
      const dx = P.x - cx, dz = P.z - cz, distance2 = dx * dx + dz * dz;
      if (distance2 >= .8 * .8) continue;
      if (distance2 > 1e-9) {
        const distance = Math.sqrt(distance2);
        P.x = cx + dx / distance * .8;
        P.z = cz + dz / distance * .8;
      } else {
        const left = P.x - box.x0, right = box.x1 - P.x;
        const top = P.z - box.z0, bottom = box.z1 - P.z;
        const nearest = Math.min(left, right, top, bottom);
        if (nearest === left) P.x = box.x0 - .8;
        else if (nearest === right) P.x = box.x1 + .8;
        else if (nearest === top) P.z = box.z0 - .8;
        else P.z = box.z1 + .8;
      }
    }
  }
  P.x = Math.max(-40, Math.min(80, P.x));
  P.z = Math.max(-14, Math.min(70, P.z));
  const ground = groundAt(surfaces, P.x, P.z, P.f);
  if (ground >= P.f) {
    if (ground > P.f) P.eyeY -= ground - P.f;
    P.f = ground; P.vy = 0;
  } else if (P.f - ground < .75 && P.vy === 0) {
    P.eyeY += P.f - ground; P.f = ground;
  } else {
    P.vy -= 40 * dt; P.f += P.vy * dt;
    if (P.f <= ground) { P.f = ground; P.vy = 0; }
  }
  P.eyeY += (EYE - P.eyeY) * Math.min(1, dt * 12);
}
