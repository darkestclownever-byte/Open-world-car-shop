// Relative movement uses the same touch/keyboard controls as driving.
export function stepWalking(state,keys,dt){
 const heading=state.heading+((keys.right?1:0)-(keys.left?1:0))*2.1*dt;
 const velocity=keys.gas?3.2:keys.brake?-1.7:0;
 return {heading,x:state.x+Math.sin(heading)*velocity*dt,z:state.z+Math.cos(heading)*velocity*dt,velocity};
}
export function canEnterCar(person,car){return Math.hypot(person.x-car.x,person.z-car.z)<4.5}
export function exitCandidates(car,heading){const r={x:Math.cos(heading),z:-Math.sin(heading)},f={x:Math.sin(heading),z:Math.cos(heading)};return [1,-1].map(s=>({x:car.x+r.x*s*3.0,z:car.z+r.z*s*3.0})).concat([{x:car.x-f.x*3.5,z:car.z-f.z*3.5}])}
