import * as THREE from 'three';
import {PEOPLE,variantFor} from './fleet.js';
import {createPersonModel} from './model-library.js';
import {trafficRouteFor,routePose} from './traffic-routes.js';
import {terrainHeight} from './world-data.js';
import {moveWithCollisions} from './physics.js';

// Only show the downloaded MakeHuman rig, never a geometric/cartoon stand-in.
export function createPerson(scene,variant){
 const group=new THREE.Group();scene.add(group);let rig=null,moving=false,disposed=false,working=false,workTime=0;
 if(typeof document!=='undefined')createPersonModel(variant).then(result=>{if(disposed){result.dispose();return}rig=result;group.add(rig.model);rig.setWalking(moving)}).catch(e=>console.warn('Realistic person model unavailable',e));
 return {group,setMoving(value){moving=value;rig?.setWalking(value)},setWorking(value){working=value;workTime=0},handPosition(){const hand=rig?.model.getObjectByName('hand_r');if(!hand)return null;hand.updateWorldMatrix(true,false);return hand.getWorldPosition(new THREE.Vector3())},update(dt){if(!rig)return;rig.mixer.update(dt);if(working){workTime+=dt;const upper=rig.model.getObjectByName('upperarm_r'),lower=rig.model.getObjectByName('lowerarm_r');if(upper)upper.rotation.x-=.55+Math.sin(workTime*8)*.18;if(lower)lower.rotation.x+=.65+Math.sin(workTime*8)*.3;rig.model.updateMatrixWorld(true)}},dispose(){disposed=true;rig?.dispose();scene.remove(group)}};
}
function walkerPose(route,distance){const p=routePose(route,distance),step=((distance%500)+500)%500,fade=Math.min(1,Math.min(step,500-step)/18),side=9*fade;return {...p,x:p.x+Math.cos(p.heading)*side,z:p.z-Math.sin(p.heading)*side}}
export function createPedestrians(scene){
 const walkers=Array.from({length:6},(_,i)=>({index:i,route:null,distance:0,person:null,modelIndex:-1,speed:1.1+i*.08}));
 function assign(w,player){
  w.route=trafficRouteFor(player.x,player.z,w.index);let best=Infinity,bestDistance=0;
  for(let d=0;d<2000;d+=25){const p=walkerPose(w.route,d),r=Math.hypot(p.x-player.x,p.z-player.z),score=r<12?1000-r:r;if(score<best){best=score;bestDistance=d}}
  w.distance=bestDistance+w.index*4;const type=variantFor(w.route.cx*500,w.route.cz*500,w.index,PEOPLE.length);
  if(w.person&&w.modelIndex===type)return;w.person?.dispose();w.modelIndex=type;w.person=createPerson(scene,PEOPLE[type]);w.person.setMoving(true);
 }
 function update(player,dt,obstacles=[]){for(const w of walkers){
   if(!w.route||Math.hypot((w.route.cx+.5)*500-player.x,(w.route.cz+.5)*500-player.z)>1200)assign(w,player);
   const old=walkerPose(w.route,w.distance),next=walkerPose(w.route,w.distance+w.speed*dt);
   const move=moveWithCollisions(old,next,obstacles,.35);if(!move.hit)w.distance+=w.speed*dt;else{w.route={...w.route,reverse:!w.route.reverse};w.distance=(2000-w.distance)%2000}
   const p=walkerPose(w.route,w.distance),g=w.person.group;g.position.set(p.x,terrainHeight(p.x,p.z),p.z);g.rotation.y=p.heading;g.visible=Math.hypot(p.x-player.x,p.z-player.z)<100;w.person.update(dt);
 }}
 return {update,obstacles(){return walkers.filter(w=>w.person?.group.visible).map(w=>({type:'circle',x:w.person.group.position.x,z:w.person.group.position.z,radius:.35}))}};
}
