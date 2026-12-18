import { WORLD_HALF } from './world-data.js';
// Top-down arcade collision, not a 3D rigid-body/suspension simulation.
// Sweeping in short steps prevents driving through narrow obstacles at speed.
export function moveWithCollisions(from, to, obstacles, radius=1.25) {
  const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.5));
  let x=from.x,z=from.z, hit=false,blocker=null;
  for(let i=1;i<=steps;i++){
    const px=from.x+(to.x-from.x)*i/steps,pz=from.z+(to.z-from.z)*i/steps;
    const obstacle=obstacles.find(o=>intersects(px,pz,radius,o));if(Math.abs(px)>WORLD_HALF-radius || Math.abs(pz)>WORLD_HALF-radius || obstacle){hit=true;blocker=obstacle||null;break;}
    x=px;z=pz;
  }
  return {x,z,hit,blocker};
}
function intersects(x,z,r,o){
  if(o.type==='circle')return Math.hypot(x-o.x,z-o.z)<r+o.radius;
  const nearestX=Math.max(o.x-o.w/2,Math.min(x,o.x+o.w/2));
  const nearestZ=Math.max(o.z-o.d/2,Math.min(z,o.z+o.d/2));
  return (x-nearestX)**2+(z-nearestZ)**2<r*r;
}
