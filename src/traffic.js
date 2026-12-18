import * as THREE from 'three';
import {VEHICLES,variantFor} from './fleet.js';
import {trafficRouteFor,routePose,routePosition} from './traffic-routes.js';
import {createVehicleModel} from './model-library.js';
import {terrainHeight} from './world-data.js';
import {moveWithCollisions} from './physics.js';

// Conservative circumscribed vehicle collider (4.2 m long). Dynamic cars stop
// rather than ghosting through another car. This is arcade collision, not rigid body physics.
export const VEHICLE_RADIUS=2.25;
export function vehicleObstacle(p){return {type:'circle',x:p.x,z:p.z,radius:VEHICLE_RADIUS}}
export function advanceTrafficDistance(route,distance,step,obstacles){
 // Sampling the route rather than the chord also protects turning cars and large dt.
 const count=Math.max(1,Math.ceil(Math.abs(step)/.3));let current=distance,old=routePosition(route,current);
 for(let i=0;i<count;i++){const candidate=distance+step*(i+1)/count,next=routePosition(route,candidate);
  if(moveWithCollisions(old,next,obstacles,VEHICLE_RADIUS).hit)break;current=candidate;old=next;
 }return current;
}
export function createTraffic(scene){
 const geo=new THREE.BoxGeometry(1,1,1),glass=new THREE.MeshStandardMaterial({color:0x526c73,roughness:.35});
 const cars=Array.from({length:8},(_,i)=>{const group=new THREE.Group(),fallback=new THREE.Group(),paint=new THREE.MeshStandardMaterial({color:[0xa3a2a0,0x543a36,0x364d55,0x8d826a,0x494e46,0x727b7d,0x4e5d6d,0x85857b][i],metalness:.2,roughness:.5});const body=new THREE.Mesh(geo,paint);body.scale.set(1.9,.65,4);body.position.y=.75;fallback.add(body);const roof=new THREE.Mesh(geo,glass);roof.scale.set(1.5,.6,1.85);roof.position.y=1.34;fallback.add(roof);group.add(fallback);scene.add(group);return {group,fallback,index:i,route:null,distance:0,speed:9+i*.7,model:null,modelIndex:-1,generation:0,disabledAt:null,offset:{x:0,z:0},velocity:{x:0,z:0},damage:0}});
 let lastPlayer=null;
 function place(c){const p=routePose(c.route,c.distance);c.group.position.set(p.x,terrainHeight(p.x,p.z)+.075,p.z);c.group.rotation.y=p.heading}
 function assign(c,player,avoid){
  c.route=trafficRouteFor(player.x,player.z,c.index);let best=Infinity,bestD=0;
  for(let d=0;d<2000;d+=10){const p=routePosition(c.route,d),r=Math.hypot(p.x-player.x,p.z-player.z);if(r<45||avoid.some(o=>Math.hypot(p.x-o.x,p.z-o.z)<VEHICLE_RADIUS+o.radius+2))continue;if(r<best){best=r;bestD=d}}
  c.distance=bestD;c.offset={x:0,z:0};c.velocity={x:0,z:0};c.damage=0;place(c);const type=variantFor(c.route.cx*500,c.route.cz*500,c.index,VEHICLES.length);
  if(c.modelIndex===type)return;c.modelIndex=type;const generation=++c.generation;if(c.model){c.group.remove(c.model);c.model=null}c.fallback.visible=true;
  if(typeof document==='undefined')return;
  createVehicleModel(VEHICLES[type]).then(model=>{if(generation!==c.generation)return;c.model=model;c.group.add(model);c.fallback.visible=false}).catch(error=>console.warn('NPC vehicle unavailable, using fallback',error));
 }
 // playerCar is passed even when the player is on foot; walker is separate.
 function update(player,dt,playerCar=player,walker=null,parked=[],world=[]){
  const reset=lastPlayer&&Math.hypot(player.x-lastPlayer.x,player.z-lastPlayer.z)>100;
  if(reset)for(const c of cars)if(!c.disabledAt)c.route=null;
  const safe=[vehicleObstacle(playerCar),...parked];if(walker)safe.push({type:'circle',x:walker.x,z:walker.z,radius:.4});
  for(const c of cars){if(c.disabledAt){if(Math.hypot(player.x-c.disabledAt.x,player.z-c.disabledAt.z)<150)continue;c.disabledAt=null}if(!c.route||Math.hypot((c.route.cx+.5)*500-player.x,(c.route.cz+.5)*500-player.z)>1200){
    const others=cars.filter(o=>o!==c&&o.route).map(o=>vehicleObstacle(o.group.position));assign(c,player,[...safe,...others]);
  }}
  for(const c of cars){
   if(!c.route)continue;
   const obstacles=[...safe,...cars.filter(o=>o!==c&&o.route).map(o=>vehicleObstacle(o.group.position))];
   // The NPC is displaced by the hit and gradually regains its route. Sweep the
   // displacement against nearby world and cars, so recoil cannot tunnel.
   if(Math.hypot(c.offset.x,c.offset.z)<.12&&Math.hypot(c.velocity.x,c.velocity.z)<.12){c.offset.x=0;c.offset.z=0;c.velocity.x=0;c.velocity.z=0;c.distance=advanceTrafficDistance(c.route,c.distance,c.speed*Math.max(0,dt),obstacles);place(c)}
   else {const base=routePose(c.route,c.distance),old={x:c.group.position.x,z:c.group.position.z};c.velocity.x*=Math.exp(-3*dt);c.velocity.z*=Math.exp(-3*dt);const wanted={x:base.x+(c.offset.x+c.velocity.x*dt)*Math.exp(-.6*dt),z:base.z+(c.offset.z+c.velocity.z*dt)*Math.exp(-.6*dt)};const movement=moveWithCollisions(old,wanted,[...obstacles,...world],VEHICLE_RADIUS);c.offset.x=movement.x-base.x;c.offset.z=movement.z-base.z;if(movement.hit){c.velocity.x=0;c.velocity.z=0}c.group.position.set(movement.x,terrainHeight(movement.x,movement.z)+.075,movement.z);c.group.rotation.y=base.heading+Math.min(.35,Math.hypot(c.offset.x,c.offset.z)*.08)}
   c.group.visible=Math.hypot(c.group.position.x-player.x,c.group.position.z-player.z)<270;
  }
  lastPlayer={x:player.x,z:player.z};
 }
 function impact(id,from,speed){const c=cars[id];if(!c?.route)return false;const dx=c.group.position.x-from.x,dz=c.group.position.z-from.z,len=Math.hypot(dx,dz)||1,magnitude=Math.min(12,Math.abs(speed)*.65);c.velocity.x=dx/len*magnitude;c.velocity.z=dz/len*magnitude;c.damage=Math.min(100,c.damage+Math.round(Math.abs(speed)));return true}
 function takeNearest(p,range=4.5){const candidates=cars.filter(c=>c.route&&c.group.visible&&Math.hypot(c.group.position.x-p.x,c.group.position.z-p.z)<range).sort((a,b)=>a.group.position.distanceToSquared(p)-b.group.position.distanceToSquared(p));const c=candidates[0];if(!c)return null;const clone=c.group.clone(true);c.disabledAt={x:c.group.position.x,z:c.group.position.z};c.route=null;c.group.visible=false;return clone}
 return {update,impact,takeNearest,nearestDistance(p){return Math.min(Infinity,...cars.filter(c=>c.route&&c.group.visible).map(c=>Math.hypot(c.group.position.x-p.x,c.group.position.z-p.z)))},obstacles(){return cars.filter(c=>c.route&&c.group.visible).map(c=>({...vehicleObstacle(c.group.position),trafficId:c.index}))},debugRoutes(){return cars.map(c=>c.route)}};
}
