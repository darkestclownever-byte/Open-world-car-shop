// Heading zero points down the +Z road; positive heading turns right (+X).
export function stepDriving(state, keys, dt, handling={engine:1,steering:1,brakes:1}) {
  let { speed, heading, x, z } = state;
  if (keys.gas) speed = Math.min(speed + 17 * handling.engine * dt, 25 * (.65+.35*handling.engine));
  else if (keys.brake) speed = Math.max(speed - 30 * handling.brakes * dt, -5);
  else speed *= Math.pow(.987, dt * 60);
  if (Math.abs(speed) > .3) {
    heading += ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * dt * (.85 + Math.abs(speed) * .035) * Math.sign(speed) * handling.steering;
    x += Math.sin(heading) * speed * dt;
    z += Math.cos(heading) * speed * dt;
  }
  return { speed, heading, x, z };
}
