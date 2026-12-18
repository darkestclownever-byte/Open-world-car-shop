import * as THREE from 'three';
import {createPerson} from './pedestrians.js';
import {PEOPLE} from './fleet.js';
import {stepWalking} from './walking.js';
import {moveWithCollisions} from './physics.js';
import {terrainHeight} from './world-data.js';
import {addPartsDisplay} from './parts-display.js';
import {initialLift,requestLift,stepLift,liftReady,liftDown} from './lift.js';
import {partVisual} from './part-visual.js';
import {PART_BY_ID} from './parts.js';
import {transferVehicle,restoreVehicle,exteriorPosition} from './vehicle-transfer.js';
import {componentForWork,detachComponent,restoreComponent,syncVehicleComponents} from './vehicle-components.js';

export const PROPERTY_SITES=[
 {id:'garage2',x:-205,z:-195,kind:'garage',name:'दूसरा गैरेज'},
 {id:'garage3',x:205,z:-195,kind:'garage',name:'हाईवे गैरेज'},
 {id:'home1',x:-205,z:195,kind:'home',name:'छोटा घर'},
 {id:'home2',x:205,z:195,kind:'home',name:'फैमिली होम'},
 {id:'home3',x:0,z:220,kind:'home',name:'लग्ज़री विला'},
];
const material=(color)=>new THREE.MeshStandardMaterial({color,roughness:.85});
function box(parent,w,h,d,color,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);parent.add(m);return m}
function cylinder(parent,r,h,color,x,y,z){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,16),material(color));m.position.set(x,y,z);parent.add(m);return m}
function tire(parent,x,y,z){const m=new THREE.Mesh(new THREE.TorusGeometry(.52,.18,10,24),material('#222725'));m.rotation.x=Math.PI/2;m.position.set(x,y,z);parent.add(m)}
export function createPropertyWorld(scene,obstacles){
 for(const p of PROPERTY_SITES){const ground=terrainHeight(p.x,p.z),g=new THREE.Group();g.position.set(p.x,ground,p.z);scene.add(g);const garage=p.kind==='garage',w=garage?15:12;
  box(g,w,.12,20,'#6d716b',0,.06,2);box(g,w,5,10,garage?'#a9aea8':'#c6b5a0',0,2.5,0);box(g,w+.6,.45,10.6,'#505351',0,5.15,0);
  box(g,garage?7:2.3,3.4,.12,garage?'#3f4b4c':'#594537',0,1.7,5.06);box(g,w,.08,7,'#727873',0,.08,9);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle='#254537';ctx.fillRect(0,0,512,128);ctx.fillStyle='#fff0b1';ctx.font='bold 45px sans-serif';ctx.textAlign='center';ctx.fillText(p.name,256,82);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas)}));sprite.position.set(0,7,4);sprite.scale.set(15,3.75,1);g.add(sprite);
  obstacles.push({x:p.x,z:p.z,w:w,d:10});
 }
}
// An accessible, deliberately simple room per property type (not a detailed house simulator).
export function createInterior(){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#a8b5b0');scene.add(new THREE.HemisphereLight(0xffffff,0x61635a,2));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(2,10,5);scene.add(light);
 const camera=new THREE.PerspectiveCamera(54,innerWidth/innerHeight,.1,100);let objects=[],person=createPerson(scene,PEOPLE[2]),heading=0,lift=initialLift(),platform=null,liftCar=null,tool=null,toolTime=0,solids=[],working=false,servicePart=null,serviceRoom=null,installedProps=null,transfer=null,serviceComponent=null,serviceId=null,serviceOrigin=null;
 function build(kind,level,id=''){hideServicePart();releaseLiftCar();if(tool)person.group.remove(tool);for(const o of objects)scene.remove(o);objects=[];lift=initialLift();platform=null;liftCar=null;tool=null;toolTime=0;solids=[];working=false;servicePart=null;installedProps=null;const room=new THREE.Group();serviceRoom=room;scene.add(room);objects.push(room);
  box(room,18,.2,18,'#858782',0,-.1,0);box(room,18,5,.3,'#d5d0bf',0,2.5,-9);box(room,.3,5,18,'#c1beb0',-9,2.5,0);box(room,.3,5,18,'#c1beb0',9,2.5,0);box(room,18,5,.3,'#d5d0bf',0,2.5,9);
  box(room,2,3,.1,'#65574a',0,1.5,8.8);
  if(kind==='garage'){
   addPartsDisplay(room);
   for(const [x,z] of [[0,2.6],[-4,-3.4]]){const ring=new THREE.Mesh(new THREE.RingGeometry(.65,.73,32),new THREE.MeshBasicMaterial({color:'#8dd6a3',side:THREE.DoubleSide,transparent:true,opacity:.7}));ring.rotation.x=-Math.PI/2;ring.position.set(x,.035,z);room.add(ring)}
   // Lighting, safety marks and equipment make each service station legible.
   for(const x of [-5,0,5]){const lamp=box(room,2,.08,.35,'#dce8da',x,4.8,-2);lamp.material.emissive=new THREE.Color('#778b7c');box(room,.09,.03,13,'#d9b848',x===0?3.8:x, .02,0)}
   box(room,3.8,1.9,.14,'#596563',-4,2.5,-8.72);
   for(let i=0;i<6;i++){box(room,.1,.7+(i%3)*.12,.1,'#b7c2bf',-5.4+i*.55,2.5,-8.58);box(room,.25,.1,.12,'#c1c9c3',-5.4+i*.55,2.9+(i%3)*.06,-8.55)}
   for(let i=0;i<4;i++)box(room,1.55,.08,.05,'#d0c4ae',6,.35+i*.25,1.53);
   for(let i=0;i<4;i++)tire(room,7,.2+i*.34,-6.8);
   cylinder(room,.48,.9,'#42646c',7,.45,3.9);cylinder(room,.51,.06,'#719598',7,.92,3.9);
   cylinder(room,.22,.7,'#b53325',-8,.55,5);cylinder(room,.08,.18,'#a8a9a2',-8,.98,5);
   box(room,1.4,.85,.7,'#b9412c',5.8,.43,4.6);for(let i=0;i<3;i++)box(room,1.1,.04,.03,'#d9d2bb',5.8,.25+i*.2,4.97);
   solids.push({x:7,z:-6.8,w:1.4,d:1.4},{x:7,z:3.9,w:1.1,d:1.1},{x:5.8,z:4.6,w:1.4,d:.8});
   box(room,5,.25,2,'#4f5c59',-4,1,-6);box(room,.25,1,1.7,'#4f5c59',-6,0.5,-6);box(room,.25,1,1.7,'#4f5c59',-2,0.5,-6);
   box(room,1.2,1.8,2,'#8a3c2b',6,.9,-5);box(room,1,1.1,2,'#333d3c',6,.55,-2);
   // Two-post lift, movable arms and an animated shared service tool.
   for(const x of [-2.7,2.7]){box(room,.38,3.8,.45,'#d29f36',x,1.9,-1);box(room,.7,.12,.9,'#424948',x,.06,-1)}
   box(room,5.5,.22,.3,'#bd922e',0,3.75,-1);
   platform=new THREE.Group();platform.position.set(0,0,-1);room.add(platform);installedProps=new THREE.Group();platform.add(installedProps);
   for(const x of [-1.05,1.05])box(platform,.55,.16,4.4,'#c1a04c',x,.12,0);
   for(const z of [-1.5,1.5])box(platform,5.4,.15,.25,'#b28d31',0,.15,z);
   tool=new THREE.Group();tool.position.set(.58,1.15,.35);person.group.add(tool);box(tool,.08,.75,.08,'#b7c0bc',0,0,0);box(tool,.28,.12,.12,'#cbd2ce',0,.4,0);tool.visible=false;solids.push({x:-4,z:-6,w:5,d:2},{x:6,z:-5,w:1.2,d:2},{x:6,z:-2,w:1,d:2},{x:-2.7,z:-1,w:.5,d:.6},{x:2.7,z:-1,w:.5,d:.6});
   // Cabinets, compressor and level-dependent equipment.
   box(room,1.8,1.3,1,'#a73d2c',6,.65,1);box(room,1,.95,1,'#384a4c',6,.48,3);
   if(level>1){box(room,2,2,.65,'#48635b',-7,1,0);box(room,.5,2.3,.5,'#daaf47',7,1.15,5)}
   if(level>2){box(room,3,2,.5,'#596965',-6,1,-8.5);box(room,1,1.5,1,'#577287',7,.75,5)}
  }else{
   // Bedroom, lounge, kitchen and dining area, kept walkable between furnishings.
   box(room,5,.6,3,'#685e52',-5,.5,-5);box(room,5,.25,3,'#ded8ca',-5,.9,-5);
   for(const x of [-6,-4])box(room,1.4,.2,.65,'#f0e9db',x,1.1,-6);
   box(room,3,.65,1.5,'#817465',5,.5,-5);box(room,3,1.2,.25,'#6f6257',5,1,-5.65);
   box(room,2,.15,1,'#7c634c',4,.8,-2.5);for(const x of [3.2,4.8])for(const z of [-2.8,-2.2])box(room,.12,.8,.12,'#7c634c',x,.4,z);
   box(room,5,1.2,1,'#d3c6af',-5,.6,2);box(room,5,.14,1,'#82756b',-5,1.24,2);box(room,1.2,2.2,1.2,'#c2c7bf',-7.2,1.1,4);
   box(room,2.8,1.8,.18,'#333d3d',5,1.8,-8.75);box(room,3.5,.1,2.5,'#a68a6e',4,.04,-3.8);
   box(room,1.4,2.3,1,'#8a715b',-7.7,1.15,-2);box(room,.7,1,.7,'#a88758',7,.5,5);
   for(const x of [-5,5]){box(room,2.5,1.6,.1,'#718b8f',x,3.1,-8.78);box(room,.08,1.6,.12,'#e7e0d2',x,3.1,-8.7)}
   if(id==='home2'||id==='home3'){box(room,1.8,2.4,.8,'#776752',7,1.2,2);box(room,1.7,.8,1.3,'#768883',-2,.45,4);solids.push({x:7,z:2,w:1.8,d:.8},{x:-2,z:4,w:1.7,d:1.3})}
   if(id==='home3'){box(room,2.3,1,.8,'#738773',7,.5,-.5);for(let j=0;j<3;j++)cylinder(room,.15,.8,'#537358',6.3+j*.7,1.2,-.5);solids.push({x:7,z:-.5,w:2.3,d:.8})}
   solids.push({x:-5,z:-5,w:5,d:3},{x:5,z:-5,w:3,d:1.5},{x:4,z:-2.5,w:2,d:1},{x:-5,z:2,w:5,d:1},{x:-7.2,z:4,w:1.2,d:1.2},{x:-7.7,z:-2,w:1.4,d:1});
  }
  person.group.position.set(0,0,kind==='garage'?1.9:6);person.group.rotation.y=Math.PI;heading=Math.PI;person.setMoving(false);camera.position.set(0,4,11);
 }
 function update(keys,dt){lift=stepLift(lift,dt);if(platform)platform.position.y=lift.height;if(tool){toolTime+=dt;tool.visible=working;tool.rotation.z=Math.sin(toolTime*12)*.55}const p=person.group.position,next=stepWalking({x:p.x,z:p.z,heading},working?{}:keys,dt);heading=next.heading;const movement=moveWithCollisions(p,next,solids,.36);p.x=Math.max(-8.3,Math.min(8.3,movement.x));p.z=Math.max(-8.3,Math.min(8.3,movement.z));person.group.rotation.y=heading;person.setMoving(!movement.hit&&Math.abs(next.velocity)>.1);person.update(dt);if(tool&&working){const hand=person.handPosition();if(hand)tool.position.copy(person.group.worldToLocal(hand))}const target=new THREE.Vector3(p.x-Math.sin(heading)*5,p.y+3.5,p.z-Math.cos(heading)*5);camera.position.lerp(target,.12);camera.lookAt(p.x,p.y+1.2,p.z)}
 function releaseLiftCar(){if(transfer){restoreVehicle(transfer);transfer=null}liftCar=null;lift.hasVehicle=false}
 function setLiftCar(source){if(!platform||!liftDown(lift))return false;releaseLiftCar();lift.hasVehicle=Boolean(source);if(source){transfer=transferVehicle(source,platform);liftCar=source}return true}
 function externalPosition(vehicle){return exteriorPosition(transfer,vehicle)}
 function toggleLift(){const result=requestLift(lift,lift.target===0);if(result.ok)lift=result.lift;return result}
 function guideTo(x,z){const p=person.group.position,a=Math.atan2(x-p.x,z-p.z)-heading,dirs=['↑','↗','→','↘','↓','↙','←','↖'];return dirs[(Math.round(a/(Math.PI/4))%8+8)%8]}function benchGuide(){const p=person.group.position;return p.x>-3.7&&p.z>-2.5?guideTo(-4.4,1.8):guideTo(-4,-6)}function benchDistance(){return Math.hypot(person.group.position.x+4,person.group.position.z+6)}function liftDistance(){return Math.hypot(person.group.position.x,person.group.position.z+1)}function nearBench(){return benchDistance()<3.1}
 function showInstalled(installed){if(liftCar)syncVehicleComponents(liftCar,installed)}
 function showServicePart(id){hideServicePart();serviceId=id||'engine'}
 function beginRemoval(){if(!liftCar||serviceComponent)return;const system=PART_BY_ID[serviceId]?.system||'engine',component=componentForWork(liftCar,system,serviceId);serviceComponent=detachComponent(component,serviceRoom);servicePart=component.node;serviceOrigin=servicePart.position.clone()}
 function pickupReplacement(){if(!serviceComponent)return;if(servicePart===serviceComponent.node)servicePart.removeFromParent();else if(servicePart)servicePart.removeFromParent();servicePart=partVisual(serviceId,.65);serviceRoom.add(servicePart)}
 function hideServicePart(){if(servicePart&&servicePart!==serviceComponent?.node)servicePart.removeFromParent();if(serviceComponent)restoreComponent(serviceComponent);serviceComponent=null;servicePart=null;serviceId=null;serviceOrigin=null}
 function updateServiceVisual(job){if(!servicePart||!job)return;const car=serviceOrigin||new THREE.Vector3(0,lift.height+1.1,.35),bench=new THREE.Vector3(-4,1.45,-5.2),p=person.group.position,hand=person.handPosition()||new THREE.Vector3(p.x+.45,1.12,p.z+.25);let from,to;if(job.step==='remove'){from=car;to=hand}else if(job.step==='bench'){from=hand;to=bench}else {from=hand;to=car}if(job.running)servicePart.position.copy(from).lerp(to,job.elapsed);else servicePart.position.copy(job.step==='remove'?car:hand)}
 function animateTool(){toolTime=0}function setWorking(value){working=value;person.setWorking(value);if(!value&&tool)tool.visible=false}function nearLift(){return liftDistance()<3}
 function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
 return {scene,camera,build,update,resize,setLiftCar,releaseLiftCar,externalPosition,toggleLift,animateTool,setWorking,nearLift,nearBench,liftDistance,benchDistance,guideTo,benchGuide,showInstalled,showServicePart,beginRemoval,pickupReplacement,hideServicePart,updateServiceVisual,ready:()=>liftReady(lift),down:()=>liftDown(lift),liftState:()=>({...lift})};
}
