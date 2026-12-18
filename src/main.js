import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './style.css';
import { createMissionState, serviceCustomer } from './mission.js';
import { stepDriving } from './driving.js';
import { moveWithCollisions } from './physics.js';
import { createStreamedWorld } from './streamed-world.js';
import { createGameAudio } from './audio.js';
import { ROUTE, advanceRoute, loadProgress, saveProgress, directionArrow } from './routes.js';
import { createTraffic, VEHICLE_RADIUS } from './traffic.js';
import { MINIMAP_SPAN, minimapPoint, minimapMarker } from './minimap.js';
import { createPerson, createPedestrians } from './pedestrians.js';
import { PEOPLE } from './fleet.js';
import { stepWalking, canEnterCar, exitCandidates } from './walking.js';
import {initialBusiness,transact,capacity,LISTINGS,PROPERTIES,collisionEffect,ensureVehicle,vehicleState,applyImpact,sameWorkshop} from './business.js';
import {createVehicleModel} from './model-library.js';
import {PROPERTY_SITES,createPropertyWorld,createInterior} from './property-world.js';
import {PART_CATALOG,PART_BY_ID,SYSTEMS,systemsFor,drivingMultipliers} from './parts.js';
import {PARKING_SITES,isSiteOwned,getBays,parkVehicle,findParked,releaseVehicle} from './parking.js';
import {createParkingMarkers} from './parking-markers.js';
import {syncVehicleComponents} from './vehicle-components.js';
import {beginJob,startStep,advanceJob,jobDone,STEP_DURATION} from './service-job.js';
import { PLACES, WORLD_HALF, currentArea, terrainHeight, nearLandmark, RIVER_X, RIVER_WIDTH, CHUNK_SIZE, LANDMARKS, roadCross, travelSpawn } from './world-data.js';
const staticObstacles=[];
const audio=createGameAudio();let lastImpact=0;
const mobileQuality=window.matchMedia('(pointer: coarse)').matches || innerWidth<=600;
const scene=new THREE.Scene();scene.background=new THREE.Color('#b6c1bd');scene.fog=new THREE.Fog('#b6c1bd',100,260);const camera=new THREE.PerspectiveCamera(54,innerWidth/innerHeight,.1,450);const renderer=new THREE.WebGLRenderer({antialias:!mobileQuality,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,mobileQuality?1:1.5));renderer.shadowMap.enabled=!mobileQuality;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=0.96;document.querySelector('#game').appendChild(renderer.domElement);scene.add(new THREE.HemisphereLight(0xe5f4ff,0x64704a,2));const sun=new THREE.DirectionalLight(0xffedc5,3);sun.position.set(-35,70,35);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:150});sun.shadow.bias=-.00025;scene.add(sun);scene.add(sun.target);
// Reuse loaded geometry/materials for all instances, keeping a simple fallback until load succeeds.
const assetLoader=new GLTFLoader(), assetCache=new Map(), distantAssets=[];
const realisticModels={casa_simples:'building1',casa_media:'building2',casa_madeira_sul:'building1',loja_simples:'building2',oficina:'building1',posto_combustivel:'building2',araucaria:'tree1',ipe_amarelo:'tree2',poste_luz:'streetlamp'};
function loadAsset(name){
  if(!assetCache.has(name)){const real=realisticModels[name];assetCache.set(name,assetLoader.loadAsync(`${import.meta.env.BASE_URL}models/${real?'realistic/'+real:'city/'+name}.glb`));}
  return assetCache.get(name);
}
function placeAsset(name,x,z,width,depth,height,fallback=[]){
  loadAsset(name).then(gltf=>{
    const model=gltf.scene.clone(true);model.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    if(!size.x||!size.y||!size.z) throw new Error(`Empty model: ${name}`);
    const fitted=new THREE.Group();fitted.position.set(x,name==='grama'?-.12:0,z);fitted.scale.set(width/size.x,height/size.y,depth/size.z);
    model.position.set(-center.x,-bounds.min.y,-center.z);fitted.add(model);
    model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
    scene.add(fitted);distantAssets.push(fitted);fallback.forEach(o=>o.visible=false);
  }).catch(error=>console.warn(`Could not load ${name}; retaining fallback.`,error));
}
// Local, repeatable surface textures; fallback colors remain while loading.
const textures=new THREE.TextureLoader();
function repeatingTexture(file,repeatX,repeatY,color=false){
  const texture=textures.load(`${import.meta.env.BASE_URL}textures/${file}`);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(repeatX,repeatY);
  if(color)texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);return texture;
}
const mat=(c,r=.9)=>new THREE.MeshStandardMaterial({color:c,roughness:r}),grass=mat('#78925d'),road=mat('#4b4b48'),line=mat('#e5d69f'),water=mat('#4d9caa',.22),trunk=mat('#63432d'),leaf=mat('#52774c'),wall=['#eee0bd','#d5c9a6','#e7d8bd','#cbbf9e'].map(mat),roof=['#a8573e','#5a6465','#bd8653','#6e7658'].map(mat);const ground=new THREE.Mesh(new THREE.PlaneGeometry(330,330),grass);ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;grass.map=repeatingTexture('grass.jpg',40,40,true);grass.color.set('#b5b9a9');grass.needsUpdate=true;scene.add(ground);
for(let i=0;i<13;i++){let hill=new THREE.Mesh(new THREE.ConeGeometry(25+Math.sin(i)*8,42+Math.cos(i*.8)*13,7),mat(i%2?'#70885b':'#82966a'));hill.position.set(-105+i*17,13,-95+Math.sin(i*.7)*28);if(nearLandmark(hill.position.x,hill.position.z,60))continue;hill.scale.z=1.25;scene.add(hill);placeAsset('morro',hill.position.x,hill.position.z,50,62,48,[hill])}const river=new THREE.Mesh(new THREE.PlaneGeometry(17,330),water);river.rotation.x=-Math.PI/2;river.position.set(48,.02,0);scene.add(river);placeAsset('agua',48,0,17,330,.03,[river]);
function box(w,h,d,m,x,y,z){let o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o}function rd(x,z,w,d){
  const surface=road.clone();surface.color.set('#c8c8c8');
  surface.map=repeatingTexture('asphalt.jpg',Math.max(1,w/8),Math.max(1,d/8),true);
  surface.normalMap=repeatingTexture('asphalt-normal.jpg',Math.max(1,w/8),Math.max(1,d/8));surface.normalScale.set(.3,.3);
  box(w,.12,d,surface,x,.015,z);
  if(d>w){for(let p=z-d/2+3;p<z+d/2;p+=8)box(.17,.03,3,line,x,.09,p)}
  else for(let p=x-w/2+3;p<x+w/2;p+=8)box(3,.03,.17,line,p,.09,z);
}rd(0,0,330,9);rd(0,-18,8,42);rd(-44,0,8,250);rd(44,0,8,270);rd(0,-58,180,8);rd(0,59,180,8);rd(82,0,7,180);rd(0,-105,150,7);rd(-80,27,8,95);
function house(x,z,s=1,i=0){if(nearLandmark(x,z,33))return;let w=(5+Math.random()*4)*s,d=(5+Math.random()*4)*s,h=(4+Math.random()*4)*s;staticObstacles.push({x,z,w,d});const before=scene.children.length;box(w,h,d,wall[i%4],x,h/2,z);let r=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.76,2.4*s,4),roof[i%4]);r.position.set(x,h+s,z);r.rotation.y=Math.PI/4;scene.add(r);if((Math.round(Math.abs(x)+Math.abs(z))%5)===0)placeAsset(['casa_simples','casa_media','casa_madeira_sul','loja_simples'][Math.abs(i)%4],x,z,w,d,h+2.4*s,scene.children.slice(before))}
function tree(x,z,s=1){if(nearLandmark(x,z,30))return;staticObstacles.push({type:'circle',x,z,radius:.35*s});const before=scene.children.length;let t=new THREE.Mesh(new THREE.CylinderGeometry(.22*s,.34*s,2.2*s,5),trunk);t.position.set(x,1.1*s,z);scene.add(t);let c=new THREE.Mesh(new THREE.ConeGeometry(1.45*s,3.5*s,6),leaf);c.position.set(x,3.3*s,z);scene.add(c);placeAsset(s>.9?'araucaria':'ipe_amarelo',x,z,3*s,3*s,5*s,scene.children.slice(before))}for(let z=-42;z<=42;z+=15)for(let x=-34;x<=34;x+=16)if(Math.abs(x)>=11&&Math.abs(z)>=12)house(x+(Math.random()-.5)*3,z+(Math.random()-.5)*3,.8+Math.random()*.38,(Math.abs(x+z)%4)|0);for(const [cx,cz,n]of [[-82,-52,9],[91,-65,10],[-80,80,8]]){for(let i=0;i<n;i++){let a=i*2.4,r=10+Math.floor(i/5)*8;house(cx+Math.cos(a)*r,cz+Math.sin(a)*r,.8,i)}for(let i=0;i<12;i++)tree(cx-24+Math.random()*48,cz-24+Math.random()*48,.7)}placeAsset('oficina',14,-2,13,8,8);staticObstacles.push({x:14,z:-2,w:13,d:8});placeAsset('posto_combustivel',-25,15,10,9,6);staticObstacles.push({x:-25,z:15,w:10,d:9});placeAsset('carro',5,-7,2,4,1.7);staticObstacles.push({x:5,z:-7,w:2,d:4});for(let x of [-36,-12,12,36]){placeAsset('poste_luz',x,6,1,1,5);placeAsset('placa_pare',x,-6,.8,.8,2.4)}
for(let i=0;i<80;i++){let x=-150+Math.random()*300,z=-150+Math.random()*300;if(Math.abs(x)<48||Math.abs(z)<18||(x>34&&x<61)||nearLandmark(x,z,30))continue;let r=.5+Math.random()*1.3,o=new THREE.Mesh(new THREE.DodecahedronGeometry(r),mat('#888573'));o.position.set(x,r*.4,z);o.scale.y=.6;scene.add(o);staticObstacles.push({type:'circle',x,z,radius:r*.6});placeAsset('pedras',x,z,r*2,r*2,r,[o])}
const streamedWorld=createStreamedWorld(scene,grass,renderer);streamedWorld.update(0,-18);
createPropertyWorld(scene,staticObstacles);const interior=createInterior();let insideProperty=null;
const traffic=createTraffic(scene);
const pedestrians=createPedestrians(scene);const playerPerson=createPerson(scene,PEOPLE[2]);playerPerson.group.visible=false;let onFoot=false,footHeading=0;
const car=new THREE.Group();scene.add(car);const paint=new THREE.MeshStandardMaterial({color:'#cf6048',metalness:.26,roughness:.34});let body=new THREE.Mesh(new THREE.BoxGeometry(2.05,.68,4.1),paint);body.position.y=.8;body.castShadow=true;car.add(body);let cab=new THREE.Mesh(new THREE.BoxGeometry(1.55,.72,1.8),mat('#b7d3d4',.3));cab.position.set(0,1.46,-.15);car.add(cab);let hood=new THREE.Mesh(new THREE.BoxGeometry(1.86,.2,1.1),paint);hood.position.set(0,1.16,1.28);car.add(hood);for(let x of [-1,1])for(let z of [-1.35,1.35]){let w=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.27,12),mat('#222724'));w.rotation.z=Math.PI/2;w.position.set(x,.43,z);car.add(w)}car.position.set(0,0,-18);let visualRevision=0;const parkedCars=[];const parkedObstacles=()=>parkedCars.map(p=>{const v=insideProperty?interior.externalPosition(p):p.position;return {type:'circle',x:v.x,z:v.z,radius:VEHICLE_RADIUS}});const placeholder=car.children.slice();new GLTFLoader().load(`${import.meta.env.BASE_URL}models/realistic/concept_car.glb`,gltf=>{if(visualRevision!==0)return;const model=gltf.scene;model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());const factor=4.1/Math.max(size.x,size.z);model.scale.setScalar(factor);model.position.set(-center.x*factor,-bounds.min.y*factor,-center.z*factor);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});placeholder.forEach(o=>o.visible=false);car.add(model);syncVehicleComponents(car,vehicleState(business,'personal').installed)},undefined,error=>console.warn('3D car model unavailable; using built-in fallback.',error));const marker=new THREE.Mesh(new THREE.TorusGeometry(2.6,.18,8,32),mat('#f1d16c'));marker.rotation.x=Math.PI/2;marker.position.set(0,.5,-8);scene.add(marker);
// The customer uses the same animated MakeHuman character system as walkers.
const customerPerson=createPerson(scene,PEOPLE[1]);const customer=customerPerson.group;customer.position.set(4,0,-9);customer.rotation.y=Math.PI;customerPerson.setMoving(false);
const keys={left:false,right:false,gas:false,brake:false};
function clearControls(){Object.keys(keys).forEach(k=>keys[k]=false);document.querySelectorAll('.control').forEach(b=>b.classList.remove('pressed'))}
document.querySelectorAll('[data-key]').forEach(b=>{
  const k=b.dataset.key;
  b.addEventListener('pointerdown',e=>{e.preventDefault();audio.start();b.setPointerCapture(e.pointerId);keys[k]=true;b.classList.add('pressed')});
  for(const ev of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(ev,()=>{keys[k]=false;b.classList.remove('pressed')});
});
const keyMap={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'gas',w:'gas',' ':'gas',ArrowDown:'brake',s:'brake'};
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='e'&&!e.repeat){toggleVehicle();return}const k=keyMap[e.key.length===1?e.key.toLowerCase():e.key];if(k){e.preventDefault();keys[k]=true}});
addEventListener('keyup',e=>{const k=keyMap[e.key.length===1?e.key.toLowerCase():e.key];if(k){e.preventDefault();keys[k]=false}});
addEventListener('blur',clearControls);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearControls()});
let speed=0,heading=0,started=false,mission=createMissionState(),routeIndex=0,business=initialBusiness(),impactShake=0;
// Storage can be unavailable in private browsing or restricted WebViews.
let storage;try{storage=window.localStorage}catch{storage=null}
if(storage){const saved=loadProgress(storage);mission={money:saved.money,customerServed:saved.customerServed};routeIndex=saved.routeIndex;business=saved.business||initialBusiness();}
car.userData.vehicleId='personal';ensureVehicle(business,'personal');const parkingMarkers=createParkingMarkers(scene);parkingMarkers.refresh(business);const savedPersonalBay=findParked(business,'personal');if(savedPersonalBay){const p=savedPersonalBay.pose;car.position.set(p.x,terrainHeight(p.x,p.z),p.z);car.rotation.y=p.heading;heading=p.heading}
function saveGame(){if(storage)saveProgress(storage,{...mission,routeIndex,business})}
function currentParkingKey(){return car.userData.stockId!=null?`stock-${car.userData.stockId}`:car.userData.vehicleId==='personal'?'personal':null}
function groupForParkingKey(key){return [car,...parkedCars].find(g=>key==='personal'?g.userData.vehicleId==='personal':key===`stock-${g.userData.stockId}`)||null}
function currentVehicle(){return business.inventory.find(v=>v.id===car.userData.stockId)||vehicleState(business,car.userData.vehicleId||'personal')}
function currentHealth(){return currentVehicle().condition}
function updateHealth(){document.querySelector('#car-health').textContent=currentHealth()}
function syncStockPosition(){const c=business.inventory.find(v=>v.id===car.userData.stockId);if(c){const p=insideProperty?interior.externalPosition(car):car.position;const bay=insideProperty&&findParked(business,`stock-${c.id}`);c.location={x:p.x,z:p.z,heading:bay?.pose.heading??car.rotation.y}}}
function spawnStock(c){
 const p=c.location||{x:0,z:-18,heading:0},group=new THREE.Group();group.userData.stockId=c.id;group.position.set(p.x,terrainHeight(p.x,p.z),p.z);group.rotation.y=p.heading;
 const fallback=new THREE.Mesh(new THREE.BoxGeometry(1.9,1,4),new THREE.MeshStandardMaterial({color:0x756c61,roughness:.8}));fallback.position.y=.75;group.add(fallback);scene.add(group);parkedCars.push(group);
 createVehicleModel(LISTINGS[c.type].model).then(model=>{if(!parkedCars.includes(group))return;fallback.visible=false;group.add(model);syncVehicleComponents(group,business.inventory.find(v=>v.id===c.id)?.installed)}).catch(e=>console.warn('Stock car model unavailable',e));
}
function freeStockSpot(){const p=activePosition(),obstacles=[...staticObstacles,...streamedWorld.obstacles(),...traffic.obstacles(),...parkedObstacles(),{type:'circle',x:interior.externalPosition(car).x,z:interior.externalPosition(car).z,radius:VEHICLE_RADIUS}];
 for(let radius=8;radius<=45;radius+=4)for(let i=0;i<16;i++){const angle=i*Math.PI/8,x=p.x+Math.sin(angle)*radius,z=p.z+Math.cos(angle)*radius;if(!moveWithCollisions({x,z},{x,z},obstacles,VEHICLE_RADIUS).hit)return {x,z,heading:0}}return null;
}
for(const stock of business.inventory){if(!stock.location)stock.location=freeStockSpot()||{x:0,z:-28,heading:0};spawnStock(stock)}
// Restored stock must not spawn on top of the starter car.
if(parkedCars.some(p=>Math.hypot(p.position.x-car.position.x,p.position.z-car.position.z)<VEHICLE_RADIUS*2)){const spot=freeStockSpot();if(spot)car.position.set(spot.x,terrainHeight(spot.x,spot.z),spot.z)}

const panel=document.querySelector('#shop-panel'),shopBtn=document.querySelector('#shop-button'),serviceBtn=document.querySelector('#service-customer');
const vehicleButton=document.querySelector('#vehicle-toggle');
function activePosition(){return insideProperty?.kind==='garage'?insideProperty:onFoot?playerPerson.group.position:car.position}
function toggleVehicle(){
 if(!started||insideProperty||panel.classList.contains('open')||!mapPanel.hidden||!businessPanel.hidden||!parkingPanel.hidden)return;
 if(onFoot){const p=playerPerson.group.position,ownDistance=Math.hypot(p.x-car.position.x,p.z-car.position.z),parked=parkedCars.map(group=>({group,d:Math.hypot(p.x-group.position.x,p.z-group.position.z)})).sort((a,b)=>a.d-b.d)[0],npcDistance=traffic.nearestDistance(p);let target=null;
 if(parked&&parked.d<4.5&&parked.d<ownDistance&&parked.d<=npcDistance){target=parked.group;parkedCars.splice(parkedCars.indexOf(target),1);scene.remove(target)}else if(npcDistance<4.5&&npcDistance<ownDistance)target=traffic.takeNearest(p);
 if(target){syncStockPosition();const previous=car.clone(true);scene.add(previous);parkedCars.push(previous);visualRevision++;car.clear();for(const child of [...target.children])car.add(child);car.userData.stockId=target.userData.stockId;car.userData.vehicleId=target.userData.vehicleId;if(car.userData.stockId==null&&!car.userData.vehicleId){business.nextVehicleId??=1;car.userData.vehicleId=`borrowed-${business.nextVehicleId++}`;ensureVehicle(business,car.userData.vehicleId)}car.position.copy(target.position);car.rotation.copy(target.rotation);heading=car.rotation.y;syncStockPosition();updateHealth();saveGame();}
 else if(!canEnterCar(p,car.position)){document.querySelector('#toast').textContent='किसी कार के पास जाएँ';document.querySelector('#toast').classList.add('show');setTimeout(()=>document.querySelector('#toast').classList.remove('show'),2500);return}
 onFoot=false;playerPerson.group.visible=false;playerPerson.setMoving(false);vehicleButton.textContent='🚶 उतरें';}
 else{if(Math.abs(speed)>1){document.querySelector('#toast').textContent='पहले कार रोकें';document.querySelector('#toast').classList.add('show');setTimeout(()=>document.querySelector('#toast').classList.remove('show'),2500);return}
 const obstacles=[...staticObstacles,...streamedWorld.obstacles(),...traffic.obstacles(),...parkedObstacles()];const spawn=exitCandidates(car.position,heading).find(p=>!moveWithCollisions(p,p,obstacles,.4).hit);if(!spawn){document.querySelector('#toast').textContent='उतरने के लिए जगह नहीं है';document.querySelector('#toast').classList.add('show');setTimeout(()=>document.querySelector('#toast').classList.remove('show'),2500);return}onFoot=true;footHeading=heading;playerPerson.group.position.set(spawn.x,terrainHeight(spawn.x,spawn.z),spawn.z);playerPerson.group.rotation.y=footHeading;playerPerson.group.visible=true;vehicleButton.textContent='🚘 बैठें';}
 syncStockPosition();saveGame();speed=0;clearControls();document.querySelector('.gas small').textContent=onFoot?'चलें':'GAS';document.querySelector('.brake').textContent=onFoot?'पीछे':'BRAKE';
}
vehicleButton.onclick=toggleVehicle;
function closeShop(){audio.start();panel.classList.remove('open');started=true;clearControls();document.querySelector('#toast').textContent='GAS दबाकर आगे बढ़ें • ◀ ▶ से मोड़ें';document.querySelector('#toast').classList.add('show');setTimeout(()=>document.querySelector('#toast').classList.remove('show'),3500)}
document.querySelector('#start-game').onclick=closeShop;document.querySelector('#close-shop').onclick=closeShop;
document.querySelector('#reset-game').onclick=()=>{if(!confirm('सारी सर्विस और डिलीवरी प्रगति हटाकर फिर शुरू करें?'))return;try{storage?.removeItem('open-roads-progress-v1')}catch{}location.reload()};
document.querySelector('#sound-toggle').onclick=()=>{audio.start();const muted=audio.toggle();document.querySelector('#sound-toggle').textContent=muted?'🔇':'🔊';document.querySelector('#sound-toggle').setAttribute('aria-label',muted?'आवाज़ चालू करें':'आवाज़ बंद करें')};
shopBtn.onclick=()=>{const p=activePosition();if(Math.hypot(p.x,p.z+8)>=9)return;clearControls();speed=0;panel.classList.add('open')};
const waypoint=new THREE.Group();
const beam=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,6,8),new THREE.MeshBasicMaterial({color:0xffd96a,transparent:true,opacity:.7}));beam.position.y=3;waypoint.add(beam);
const ring=new THREE.Mesh(new THREE.TorusGeometry(3,.2,8,32),new THREE.MeshBasicMaterial({color:0xffd96a}));ring.rotation.x=Math.PI/2;ring.position.y=.25;waypoint.add(ring);scene.add(waypoint);
function refreshMission(){
 document.querySelector('#money').textContent=mission.money.toLocaleString('en-IN');
 if(!mission.customerServed){waypoint.visible=false;return}
 serviceBtn.textContent='सर्विस पूरी ✓';serviceBtn.disabled=true;customer.visible=false;document.querySelector('#shop-message').textContent='ग्राहक की सर्विस पूरी है। डिलीवरी और टेस्ट ड्राइव करके और कमाएँ।';
 const target=ROUTE[routeIndex];waypoint.visible=Boolean(target);
 if(target){waypoint.position.set(target.x,terrainHeight(target.x,target.z),target.z);document.querySelector('#mission-title').textContent=target.name;document.querySelector('#mission-sub').textContent=`पीले मार्कर तक चलें • ₹${target.reward}`;}
 else{document.querySelector('#mission-title').textContent='सभी डिलीवरी पूरी!';document.querySelector('#mission-sub').textContent='देश में घूमते रहें';}
}
refreshMission();
serviceBtn.onclick=()=>{audio.start();audio.success();mission=serviceCustomer(mission);saveGame();refreshMission()};
const mapPanel=document.querySelector('#world-map'),worldCanvas=document.querySelector('#world-canvas');
const businessPanel=document.querySelector('#business-panel'),businessNearby=document.querySelector('#business-nearby');
// District sites reuse existing landmark plots; their panels are prototype counters.
const businessSites=[{id:'auction',name:'नीलामी',x:-95,z:-95},{id:'junk',name:'जंक यार्ड',x:95,z:-95},{id:'market',name:'कार मार्केट',x:-95,z:95}];
for(const site of businessSites){
 const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=128;const ctx=signCanvas.getContext('2d');ctx.fillStyle='#203b2c';ctx.fillRect(0,0,512,128);ctx.fillStyle='#f7dc85';ctx.font='bold 46px sans-serif';ctx.textAlign='center';ctx.fillText(site.name,256,82);const tex=new THREE.CanvasTexture(signCanvas),sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:true}));sprite.position.set(site.x,terrainHeight(site.x,site.z)+11,site.z);sprite.scale.set(18,4.5,1);scene.add(sprite);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(22,.15,8,80),new THREE.MeshBasicMaterial({color:0xe3b557,transparent:true,opacity:.75}));ring.rotation.x=Math.PI/2;ring.position.set(site.x,terrainHeight(site.x,site.z)+.16,site.z);scene.add(ring);
}
// The shop counter/laptop is a visible world prop; ordering uses its office panel.
const laptop=new THREE.Group(),laptopBase=new THREE.Mesh(new THREE.BoxGeometry(1,.08,.7),mat('#242c2a')),laptopScreen=new THREE.Mesh(new THREE.BoxGeometry(1,.7,.06),mat('#485f63'));laptopBase.position.y=1.05;laptopScreen.position.set(0,1.4,-.32);laptop.add(laptopBase,laptopScreen);laptop.position.set(9,0,-12);scene.add(laptop);
let businessTab='garage',businessOrigin='office',selectedBay=0,serviceJob=null;
const tabs={garage:'गैरेज / पार्किंग',laptop:'💻 पार्ट्स',auction:'नीलामी',junk:'जंक यार्ड',market:'कार मार्केट',property:'घर / गैरेज'};
function openBusiness(tab='garage',origin='office'){businessTab=tab;businessOrigin=origin;businessPanel.hidden=false;panel.classList.remove('open');started=true;speed=0;clearControls();document.querySelector('#business-message').textContent='';renderBusiness()}
function renderBusiness(){
 document.querySelector('#business-title').textContent=tabs[businessTab];document.querySelector('#business-summary').textContent=`₹${mission.money.toLocaleString('en-IN')} • लेवल ${business.garageLevel} • स्टॉक पार्किंग ${business.inventory.length}/${capacity(business)} • पार्ट्स ${business.parts}`;
 const tabsNode=document.querySelector('#business-tabs');tabsNode.replaceChildren();
 for(const [id,label] of Object.entries(tabs)){const b=document.createElement('button');b.textContent=label;b.className=id===businessTab?'active':'';b.onclick=()=>{businessTab=id;document.querySelector('#business-message').textContent='';renderBusiness()};tabsNode.append(b)}
 const items=document.querySelector('#business-items');items.replaceChildren();
 function runAction(action){syncStockPosition();
 if(insideProperty?.kind!=='garage'&&['install','repair','repairPlayer'].includes(action.type)){document.querySelector('#business-message').textContent='सर्विस के लिए कार अपने गैरेज के बे में पार्क करके वर्कशॉप में जाएँ';return}
 if(insideProperty?.kind==='garage'&&['install','repair','repairPlayer'].includes(action.type)){const key=action.id!=null?`stock-${action.id}`:action.vehicleId==='personal'?'personal':null;if(!interior.ready()||!interior.nearLift()||!key||key!==selectedWorkshopKey()){document.querySelector('#business-message').textContent='पहले सही बे की कार लिफ्ट पर ऊपर करें';return}}
 if(insideProperty?.kind==='garage'&&action.type==='sell'){document.querySelector('#business-message').textContent='कार बेचने के लिए पहले लिफ्ट नीचे करके बाहर शॉप खोलें';return}if(action.type==='sell'&&action.id===car.userData.stockId&&(!onFoot||!parkedCars.length)){document.querySelector('#business-message').textContent='बेचने के लिए कार पार्क करके बाहर निकलें';return}const sellingCurrent=action.type==='sell'&&action.id===car.userData.stockId;const request=action.type==='buy'?{...action,location:freeStockSpot()}:{...action,workshop:{x:activePosition().x,z:activePosition().z}};const result=transact(business,mission.money,request);document.querySelector('#business-message').textContent=result.message;if(result.ok&&insideProperty?.kind==='garage'&&['install','repair','repairPlayer'].includes(action.type)){serviceJob=beginJob(request,selectedWorkshopKey());businessPanel.hidden=true;clearControls();interior.showServicePart(action.part||'engine');document.querySelector('#cancel-service').hidden=false;document.querySelector('#service-step').hidden=false;workshopStatus.textContent='कार के पास जाएँ और पुराना पार्ट निकालें';return}if(result.ok){business=result.state;mission.money=result.money;if(action.type==='buy')spawnStock(business.inventory.at(-1));if(action.type==='sell'){if(sellingCurrent){const replacement=parkedCars.shift();scene.remove(replacement);visualRevision++;car.clear();for(const child of [...replacement.children])car.add(child);car.userData.stockId=replacement.userData.stockId;car.userData.vehicleId=replacement.userData.vehicleId;car.position.copy(replacement.position);car.rotation.copy(replacement.rotation);heading=car.rotation.y}else{const index=parkedCars.findIndex(p=>p.userData.stockId===action.id);if(index>=0){scene.remove(parkedCars[index]);parkedCars.splice(index,1)}}}document.querySelector('#money').textContent=mission.money.toLocaleString('en-IN');updateHealth();if(insideProperty?.kind==='garage'&&['install','repair','repairPlayer'].includes(action.type))interior.animateTool();parkingMarkers.refresh(business);audio.success();saveGame();renderBusiness()}}
 function row(title,detail,button,action){const item=document.createElement('div');item.className='business-item';const text=document.createElement('div');text.textContent=title;const small=document.createElement('small');small.textContent=detail;text.append(small);item.append(text);if(action){const b=document.createElement('button');b.textContent=button;b.onclick=()=>runAction(action);item.append(b)}items.append(item)}
 function serviceCard(vehicle,name,target,position){
  const key=target.id!=null?`stock-${target.id}`:target.vehicleId==='personal'?'personal':null,selected=insideProperty?.kind==='garage'&&key&&key===selectedWorkshopKey(),available=selected&&sameWorkshop(business,position,activePosition()),systems=systemsFor(vehicle),description=Object.entries(SYSTEMS).map(([id,label])=>`${label} ${systems[id]}%`).join(' • ');
  row(`${name} • हालत ${vehicle.condition}%`,available?description:insideProperty?.kind==='garage'?'लिफ्ट पर इसके पार्किंग बे को चुनें':'कार अपने गैरेज के बे में पार्क करके वर्कशॉप में जाएँ');
  if(!available)return;
  const installed=Object.keys(vehicle.installed||{}).map(id=>PART_BY_ID[id].name);if(installed.length)row('लगे हुए पार्ट्स',installed.join(', '));
  const item=document.createElement('div');item.className='business-item fitting';const label=document.createElement('label');label.textContent=`${name}: पार्ट चुनें`;
  const select=document.createElement('select');select.setAttribute('aria-label',`${name} के लिए पार्ट चुनें`);
  for(const [system,systemName] of Object.entries(SYSTEMS)){const group=document.createElement('optgroup');group.label=systemName;for(const part of PART_CATALOG.filter(p=>p.system===system)){const option=document.createElement('option');option.value=part.id;option.textContent=`${part.name} • स्टॉक ${business.supplies?.[part.id]||0}`;group.append(option)}select.append(group)}
  label.append(select);item.append(label);const button=document.createElement('button');button.textContent='पार्ट लगाएँ';button.onclick=()=>runAction({type:'install',...target,location:position,part:select.value});item.append(button);items.append(item);
  row('पूरी मरम्मत','एक सामान्य रिपेयर किट • सभी सिस्टम 100%', 'किट लगाएँ',{type:target.id!=null?'repair':'repairPlayer',...target,location:position});
 }
 const remote=['auction','junk','market'].includes(businessTab)&&businessOrigin!==businessTab;
 if(remote){const site=businessSites.find(s=>s.id===businessTab);row(`📍 ${site.name} जाएँ`,`Green Valley में ${Math.round(Math.hypot(activePosition().x-site.x,activePosition().z-site.z))} m दूर। साइट के पास पहुँचकर बटन दबाएँ।`);return}
 if(businessTab==='garage'){
  row('वर्कशॉप स्तर '+business.garageLevel,'अगला लेवल अतिरिक्त स्टॉक पार्किंग खोलता है।',`₹${business.garageLevel*3500}`,business.garageLevel<3?{type:'upgrade'}:null);
  for(const group of [car,...parkedCars]){if(group.userData.stockId!=null)continue;const vehicleId=group.userData.vehicleId;if(!vehicleId)continue;const vehicle=vehicleState(business,vehicleId);const name=vehicleId==='personal'?'आपकी कार':`उधार कार ${vehicleId.split('-')[1]}`;const pos=interior.externalPosition(group);serviceCard(vehicle,name,{vehicleId},{x:pos.x,z:pos.z});}
  if(!business.inventory.length)row('स्टॉक पार्किंग खाली है','जंक यार्ड, नीलामी या कार मार्केट से कार खरीदें।');
  for(const c of business.inventory){const listing=LISTINGS[c.type],pos=c.location||{x:0,z:-8};serviceCard(c,`${listing.name} #${c.id}`,{id:c.id},pos);row(`बेचें: ${listing.name}`,`₹${Math.round(listing.value*(.3+.7*c.condition/100)/50)*50} • कार पार्क करके बाहर निकलें`,'बेचें',{type:'sell',id:c.id})}
 }else if(businessTab==='laptop'){
  row('🔧 सामान्य रिपेयर किट','एक किट सभी सिस्टम की मरम्मत करती है','₹500',{type:'part'});
  row('पार्ट्स और सामग्री','ऑर्डर के बाद गैरेज में कार चुनकर पार्ट लगाएँ। एक पार्ट एक कार पर खर्च होगा।');
  for(const p of PART_CATALOG)row(p.name,`स्टॉक: ${business.supplies?.[p.id]||0} • ${SYSTEMS[p.system]} ${p.restore===100?'पूरा ठीक':`+${p.restore}%`}${p.model?' • 3D मॉडल':' • सरल प्रॉप'}`,`₹${p.price}`,{type:'supply',id:p.id});
 }
 else if(businessTab==='junk')row('Junk Hatchback','हालत 30% • मरम्मत के बाद ज्यादा कीमत','₹2,500',{type:'buy',source:'junk'});
 else if(businessTab==='market')row('Market Sedan','हालत 85% • कार यहीं मिलेगी, गैरेज चलाकर ले जाएँ','₹5,500',{type:'buy',source:'market'});
 else if(businessTab==='auction'){row('Auction Coupe','प्रतिद्वंद्वी की बोली ₹6,500 • हारने पर पैसा नहीं कटेगा','₹5,000 बोली',{type:'buy',source:'auction',bid:5000});row('Auction Coupe','प्रतिद्वंद्वी से ऊपर बोली लगाएँ','₹7,000 बोली',{type:'buy',source:'auction',bid:7000})}
 else if(businessTab==='property')for(const [id,p] of Object.entries(PROPERTIES))row(p.name,business.properties.includes(id)?'खरीद लिया • बैंगनी मिनीमैप निशान पर पैदल जाएँ':'इमारत खरीदें और उसके दरवाज़े पर पैदल जाएँ',`₹${p.price.toLocaleString('en-IN')}`,business.properties.includes(id)?null:{type:'property',id});
}
document.querySelector('#open-business').onclick=()=>openBusiness();document.querySelector('#close-business').onclick=()=>{businessPanel.hidden=true;clearControls()};
businessNearby.onclick=()=>{const site=businessSites.find(s=>Math.hypot(activePosition().x-s.x,activePosition().z-s.z)<42);if(site)openBusiness(site.id,site.id)};
updateHealth();
const propertyButton=document.querySelector('#property-nearby'),exitInterior=document.querySelector('#exit-interior'),interiorOffice=document.querySelector('#interior-office');
const parkingPanel=document.querySelector('#parking-panel'),parkingButton=document.querySelector('#parking-nearby'),parkingMessage=document.querySelector('#parking-message'),workshopControls=document.querySelector('#workshop-controls'),baySelect=document.querySelector('#workshop-bay'),workshopStatus=document.querySelector('#workshop-status');
let parkingSite=null,parkingTarget=null;
function selectedWorkshopKey(){return insideProperty?.kind==='garage'?getBays(business,insideProperty.id)[selectedBay]?.vehicle:null}
function labelVehicle(key){if(key==='personal')return 'आपकी कार';const v=business.inventory.find(c=>`stock-${c.id}`===key);return v?`${LISTINGS[v.type].name} #${v.id}`:'खाली'}
function workshopVehicle(key){return key==='personal'?vehicleState(business,'personal'):business.inventory.find(c=>`stock-${c.id}`===key)}
function updateWorkshopBay(){const key=selectedWorkshopKey();interior.setLiftCar(key?groupForParkingKey(key):null);interior.showInstalled(key?workshopVehicle(key)?.installed:null);workshopStatus.textContent=key?`${labelVehicle(key)} चुनी गई • सर्विस के लिए लिफ्ट ऊपर करें`:'यह बे खाली है';}
function enterProperty(p){insideProperty=p;selectedBay=0;interior.build(p.kind,business.garageLevel,p.id);clearControls();exitInterior.hidden=false;interiorOffice.hidden=p.kind!=='garage';workshopControls.hidden=p.kind!=='garage';propertyButton.hidden=true;parkingButton.hidden=true;businessNearby.hidden=true;shopBtn.style.display='none';if(p.kind==='garage'){baySelect.replaceChildren();for(const bay of getBays(business,p.id)){const option=document.createElement('option');option.value=bay.index;option.textContent=`बे ${bay.index+1} • ${labelVehicle(bay.vehicle)}`;baySelect.append(option)}updateWorkshopBay()}}
propertyButton.onclick=()=>{const p=[PARKING_SITES[0],...PROPERTY_SITES].find(s=>Math.hypot(activePosition().x-s.x,activePosition().z-(s.z+(s.id==='garage1'?0:5)))<(s.id==='garage1'?20:12));if(!p||!onFoot)return;if(p.id!=='garage1'&&!business.properties.includes(p.id)){openBusiness('property','office');document.querySelector('#business-message').textContent='अंदर जाने से पहले इसे खरीदें';return}enterProperty(p)};
document.querySelector('#open-workshop').onclick=()=>{if(Math.hypot(activePosition().x,activePosition().z+8)>35){document.querySelector('#shop-message').textContent='वर्कशॉप में जाने के लिए पहले Green Valley गैरेज लौटें';return}panel.classList.remove('open');started=true;if(!onFoot)toggleVehicle();if(onFoot)enterProperty(PARKING_SITES[0]);else panel.classList.add('open')};
exitInterior.onclick=()=>{if(serviceJob){workshopStatus.textContent='पहले काम पूरा करें या रद्द करें';return}if(insideProperty?.kind==='garage'&&!interior.down()){workshopStatus.textContent='बाहर जाने से पहले लिफ्ट पूरी नीचे करें';return}interior.releaseLiftCar();insideProperty=null;clearControls();exitInterior.hidden=true;interiorOffice.hidden=true;workshopControls.hidden=true};interiorOffice.onclick=()=>{if(serviceJob){workshopStatus.textContent='काम चालू है';return}openBusiness('garage','office')};
baySelect.onchange=()=>{if(serviceJob||!interior.down()){baySelect.value=selectedBay;workshopStatus.textContent='बे बदलने से पहले लिफ्ट नीचे करें';return}selectedBay=Number(baySelect.value);updateWorkshopBay()};
document.querySelector('#lift-toggle').onclick=()=>{if(serviceJob){workshopStatus.textContent='काम चालू है';return}const result=interior.toggleLift();if(!result.ok)workshopStatus.textContent=result.message};
document.querySelector('#workshop-diagnose').onclick=()=>{const key=selectedWorkshopKey();if(!key){workshopStatus.textContent='पहले भरा हुआ बे चुनें';return}const v=key==='personal'?vehicleState(business,'personal'):business.inventory.find(c=>`stock-${c.id}`===key);workshopStatus.textContent=Object.entries(SYSTEMS).map(([id,name])=>`${name} ${systemsFor(v)[id]}%`).join(' • ')};
document.querySelector('#workshop-tools').onclick=()=>{if(serviceJob){workshopStatus.textContent='काम चालू है';return}if(!interior.nearLift()){workshopStatus.textContent='पहले पैदल कार के पास जाएँ';return}if(!interior.ready()){workshopStatus.textContent='टूल्स के लिए भरी लिफ्ट पूरी ऊपर करें';return}openBusiness('garage','office')};
const serviceStep=document.querySelector('#service-step');
document.querySelector('#cancel-service').onclick=()=>{if(!serviceJob)return;serviceJob=null;interior.setWorking(false);interior.hideServicePart();document.querySelector('#cancel-service').hidden=true;serviceStep.hidden=true;workshopStatus.textContent='काम रद्द हुआ • पार्ट या किट खर्च नहीं हुई'};
serviceStep.onclick=()=>{if(!serviceJob||serviceJob.running)return;const near=serviceJob.step==='bench'?interior.nearBench():interior.nearLift();if(!near){workshopStatus.textContent=serviceJob.step==='bench'?'बाईं ओर वर्कबेंच के पास जाएँ':'कार के पास जाएँ';return}if(serviceJob.step==='remove')interior.beginRemoval();serviceJob=startStep(serviceJob,serviceJob.step);interior.setWorking(true);clearControls()};
function tickService(dt){if(!serviceJob)return;const before=serviceJob.step;serviceJob=advanceJob(serviceJob,dt);interior.updateServiceVisual(serviceJob);const next=serviceJob.step;if(before==='bench'&&next==='fit')interior.pickupReplacement();if(next!==before||(!serviceJob.running&&jobDone(serviceJob)))interior.setWorking(false);const near=next==='bench'?interior.nearBench():interior.nearLift(),distance=next==='bench'?interior.benchDistance():interior.liftDistance();serviceStep.disabled=serviceJob.running||!near;serviceStep.textContent=({remove:'🔧 पुराना पार्ट निकालें',bench:'📦 नया पार्ट उठाएँ',fit:'🔩 पार्ट लगाएँ'})[next]||'काम पूरा';const label=serviceJob.running?'🔧 काम जारी…':next==='remove'?'कार के पास पुराना पार्ट निकालें':next==='bench'?`वर्कबेंच ${interior.benchGuide()} • ${distance.toFixed(1)}m`:next==='fit'?`कार ${interior.guideTo(0,-1)} • ${distance.toFixed(1)}m`:'';if(label&&workshopStatus.textContent!==label)workshopStatus.textContent=label;if(!jobDone(serviceJob))return;const job=serviceJob;serviceJob=null;interior.hideServicePart();document.querySelector('#cancel-service').hidden=true;serviceStep.hidden=true;if(!interior.ready()||job.key!==selectedWorkshopKey()){workshopStatus.textContent='कार बदल गई; कोई पार्ट खर्च नहीं हुआ';return}const result=transact(business,mission.money,job.request);if(result.ok){business=result.state;mission.money=result.money;interior.showInstalled(workshopVehicle(job.key)?.installed);updateHealth();saveGame();audio.success()}workshopStatus.textContent=result.message}
function renderParking(){const list=document.querySelector('#parking-bays');list.replaceChildren();document.querySelector('#parking-title').textContent=parkingSite.name;for(const bay of getBays(business,parkingSite.id)){const row=document.createElement('div');row.className='business-item';const info=document.createElement('span'),distance=Math.hypot(parkingTarget.group.position.x-bay.location.x,parkingTarget.group.position.z-bay.location.z);info.textContent=`बे ${bay.index+1} • ${labelVehicle(bay.vehicle)} • ${distance.toFixed(1)}m`;row.append(info);const button=document.createElement('button');button.textContent=bay.vehicle&&bay.vehicle!==parkingTarget.key?'भरा है':'पार्क दर्ज करें';button.disabled=!!bay.vehicle&&bay.vehicle!==parkingTarget.key;button.onclick=()=>{const group=parkingTarget.group;const result=parkVehicle(business,{siteId:parkingSite.id,index:bay.index,key:parkingTarget.key,position:{x:group.position.x,z:group.position.z,heading:group.rotation.y}});if(!result.ok){parkingMessage.textContent=result.message;return}business=result.state;parkingMarkers.refresh(business);saveGame();parkingMessage.textContent=result.message;renderParking()};row.append(button);list.append(row)}}
parkingButton.onclick=()=>{if(!onFoot&&Math.abs(speed)>1){document.querySelector('#toast').textContent='पहले कार रोकें';document.querySelector('#toast').classList.add('show');setTimeout(()=>document.querySelector('#toast').classList.remove('show'),2500);return}const pos=activePosition();parkingSite=PARKING_SITES.filter(s=>isSiteOwned(business,s.id)&&Math.hypot(pos.x-s.x,pos.z-s.z)<35).sort((a,b)=>Math.hypot(pos.x-a.x,pos.z-a.z)-Math.hypot(pos.x-b.x,pos.z-b.z))[0];const candidates=(onFoot?[car,...parkedCars]:[car]).map(group=>({group,key:group.userData.stockId!=null?`stock-${group.userData.stockId}`:group.userData.vehicleId==='personal'?'personal':null,d:group.position.distanceTo(pos)})).filter(c=>c.key&&c.d<8).sort((a,b)=>a.d-b.d);parkingTarget=candidates[0];if(!parkingSite||!parkingTarget)return;parkingMessage.textContent=`चुनी कार: ${labelVehicle(parkingTarget.key)} • कार लाइन के बीच रोकें`;clearControls();parkingPanel.hidden=false;renderParking()};
document.querySelector('#close-parking').onclick=()=>{parkingPanel.hidden=true;clearControls()};

function drawWorldMap(){
 const g=worldCanvas.getContext('2d'),size=worldCanvas.width,scale=size/(WORLD_HALF*2);
 const pos=n=>size/2+n*scale;g.fillStyle='#a4b58c';g.fillRect(0,0,size,size);
 // Draw the same sampled curves used by the streamed road meshes.
 g.strokeStyle='#858f7e';g.lineWidth=1;g.beginPath();for(let row=-15;row<=15;row++)for(const axis of ['x','z']){for(let a=-7500;a<=7500;a+=50){const cross=roadCross(a,row,axis),x=pos(axis==='x'?a:cross),y=pos(axis==='x'?cross:a);if(a===-7500)g.moveTo(x,y);else g.lineTo(x,y)}}g.stroke();
 g.fillStyle='#6d9ca3';g.fillRect(pos(RIVER_X)-2,0,4,size);
 g.font='bold 14px system-ui';g.textAlign='center';
 for(const place of PLACES){const x=pos(place.x),z=pos(place.z);g.fillStyle=place.type==='city'?'#745c42':place.type==='town'?'#b4864b':'#d2c199';g.beginPath();g.arc(x,z,place.type==='city'?7:5,0,Math.PI*2);g.fill();g.fillStyle='#27362d';g.fillText(place.name,x,z-12)}
 const target=mission.customerServed?ROUTE[routeIndex]:null;if(target){g.fillStyle='#ffd42f';g.beginPath();g.arc(pos(target.x),pos(target.z),7,0,Math.PI*2);g.fill()}
 g.fillStyle='#c12d26';g.beginPath();g.arc(pos(activePosition().x),pos(activePosition().z),6,0,Math.PI*2);g.fill();
}
function closeWorldMap(){mapPanel.hidden=true;document.querySelector('#open-world-map').focus()}
document.querySelector('#open-world-map').onclick=()=>{clearControls();speed=0;mapPanel.hidden=false;drawWorldMap();document.querySelector('#close-world-map').focus()};
document.querySelector('#close-world-map').onclick=closeWorldMap;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!mapPanel.hidden)closeWorldMap()});
const placeList=document.querySelector('#place-list');
for(const place of PLACES){
 const button=document.createElement('button');button.type='button';const name=document.createElement('b');name.textContent=place.name;const detail=document.createElement('small');detail.textContent=`${place.type.toUpperCase()} • ${LANDMARKS.filter(p=>p.place===place.name).map(p=>p.label).join(', ')}`;button.append(name,detail);
 button.onclick=()=>{if(!confirm(`${place.name} में परीक्षण के लिए सीधे जाएँ?`))return;clearControls();const key=currentParkingKey();if(key&&releaseVehicle(business,key)){parkingMarkers.refresh(business);saveGame()}speed=0;onFoot=false;playerPerson.group.visible=false;playerPerson.setMoving(false);vehicleButton.textContent='🚶 उतरें';document.querySelector('.gas small').textContent='GAS';document.querySelector('.brake').textContent='BRAKE';const spawn=travelSpawn(place);heading=spawn.heading;car.position.set(spawn.x,terrainHeight(spawn.x,spawn.z),spawn.z);car.rotation.set(0,heading,0);streamedWorld.update(car.position.x,car.position.z);camera.position.set(car.position.x-Math.sin(heading)*10,car.position.y+5.5,car.position.z-Math.cos(heading)*10);panel.classList.remove('open');started=true;closeWorldMap();};placeList.append(button);
}
function map(){
 const c=document.querySelector('#minimap'),g=c.getContext('2d'),size=c.width,center=activePosition(),half=MINIMAP_SPAN/2,point=p=>minimapPoint(p,center,size);
 g.fillStyle='#a6b58e';g.fillRect(0,0,size,size);
 const riverLeft=point({x:RIVER_X-RIVER_WIDTH/2,z:center.z}).x,riverRight=point({x:RIVER_X+RIVER_WIDTH/2,z:center.z}).x;
 g.fillStyle='#74a8b4';g.fillRect(riverLeft,0,riverRight-riverLeft,size);
 g.strokeStyle='#68716d';g.lineWidth=Math.max(2,size*9/MINIMAP_SPAN);g.lineCap='round';
 // Draw the same curved roads used in the world, only near the player.
 for(const axis of ['x','z']){const cross=axis==='x'?center.z:center.x,along=axis==='x'?center.x:center.z,row=Math.round(cross/CHUNK_SIZE);
  for(let n=row-2;n<=row+2;n++){g.beginPath();for(let v=along-half-30;v<=along+half+30;v+=10){const r=roadCross(v,n,axis),p=point(axis==='x'?{x:v,z:r}:{x:r,z:v});if(v===along-half-30)g.moveTo(p.x,p.y);else g.lineTo(p.x,p.y)}g.stroke()}
 }
 // Shop-area side streets are local to Green Valley rather than streamed chunks.
 g.strokeStyle='#858d81';g.lineWidth=2;for(const [x1,z1,x2,z2] of [[-165,0,165,0],[0,-39,0,3],[-44,-125,-44,125],[44,-135,44,135],[-90,-58,90,-58],[-90,59,90,59],[82,-90,82,90],[-75,-105,75,-105],[-80,-20,-80,74]]){const a=point({x:x1,z:z1}),b=point({x:x2,z:z2});g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()}
 for(const stock of business.inventory){if(!stock.location)continue;const p=point(stock.location);if(p.x>=4&&p.x<=size-4&&p.y>=4&&p.y<=size-4){g.fillStyle='#fff09c';g.beginPath();g.arc(p.x,p.y,3,0,Math.PI*2);g.fill()}}
 for(const site of PROPERTY_SITES){const p=point(site);if(p.x>=4&&p.x<=size-4&&p.y>=4&&p.y<=size-4){g.fillStyle=business.properties.includes(site.id)?'#8f40a6':'#d3b4de';g.fillRect(p.x-3,p.y-3,6,6)}}
 for(const site of businessSites){const p=point(site);if(p.x>=4&&p.x<=size-4&&p.y>=4&&p.y<=size-4){g.fillStyle='#d87525';g.fillRect(p.x-3,p.y-3,6,6)}}
 const target=mission.customerServed?ROUTE[routeIndex]:null;if(target){const p=minimapMarker(target,center,size);g.fillStyle='#ffe36e';g.beginPath();g.arc(p.x,p.y,p.offscreen?3:4,0,Math.PI*2);g.fill()}
 g.save();g.translate(size/2,size/2);g.rotate(-(onFoot?footHeading:heading));g.fillStyle='#c83129';g.strokeStyle='#fff';g.lineWidth=1.3;g.beginPath();g.moveTo(0,7);g.lineTo(-5,-5);g.lineTo(0,-3);g.lineTo(5,-5);g.closePath();g.fill();g.stroke();g.restore();
 document.querySelector('#place-name').textContent=currentArea(center.x,center.z).toUpperCase()+' · 400 m';
}
let lastSceneryUpdate=-1,lastMapUpdate=-1,lastStockSave=0;const clock=new THREE.Clock();function animate(){
 requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.1);if(insideProperty){if(businessPanel.hidden){interior.update(keys,dt);tickService(dt)}if(insideProperty.kind==='garage'){document.querySelector('#lift-toggle').textContent=interior.liftState().target?'⬇ लिफ्ट नीचे':'⬆ लिफ्ट ऊपर'}audio.update(0,false);renderer.render(interior.scene,interior.camera);return}const playing=started&&!panel.classList.contains('open')&&mapPanel.hidden&&businessPanel.hidden&&parkingPanel.hidden;
 if(playing){
  const position=activePosition();streamedWorld.update(position.x,position.z);const staticColliders=[...staticObstacles,...streamedWorld.obstacles()];traffic.update(position,dt,car.position,onFoot?position:null,parkedObstacles(),staticColliders);pedestrians.update(position,dt,[...staticColliders,...traffic.obstacles(),...parkedObstacles(),{type:'circle',x:car.position.x,z:car.position.z,radius:VEHICLE_RADIUS}]);customerPerson.update(dt);
  if(onFoot){
   const state={x:position.x,z:position.z,heading:footHeading},next=stepWalking(state,keys,dt),solids=[...staticColliders,...traffic.obstacles(),...parkedObstacles(),{type:'circle',x:car.position.x,z:car.position.z,radius:VEHICLE_RADIUS}];
   const movement=moveWithCollisions(state,next,solids,.38);footHeading=next.heading;position.set(movement.x,terrainHeight(movement.x,movement.z),movement.z);playerPerson.group.rotation.y=footHeading;playerPerson.setMoving(!movement.hit&&Math.abs(next.velocity)>.1);playerPerson.update(dt);
  }else{
   const next=stepDriving({speed,heading,x:car.position.x,z:car.position.z},keys,dt,drivingMultipliers(systemsFor(currentVehicle()))),previousSpeed=speed;
   const movement=moveWithCollisions(car.position,next,[...staticColliders,...traffic.obstacles(),...parkedObstacles(),...pedestrians.obstacles()],VEHICLE_RADIUS);
   if(movement.hit&&Math.abs(previousSpeed)>2&&performance.now()-lastImpact>600){const impact=collisionEffect(previousSpeed);if(movement.blocker?.trafficId!==undefined)traffic.impact(movement.blocker.trafficId,car.position,previousSpeed);audio.collision();lastImpact=performance.now();applyImpact(business,car.userData.stockId!=null?{stockId:car.userData.stockId}:{vehicleId:car.userData.vehicleId||'personal'},impact.damage);impactShake=impact.shake;updateHealth();document.querySelector('#impact-flash').classList.add('hit');setTimeout(()=>document.querySelector('#impact-flash').classList.remove('hit'),180);saveGame();speed=impact.rebound}else speed=movement.hit?0:next.speed;heading=next.heading;car.position.set(movement.x,terrainHeight(movement.x,movement.z),movement.z);
   const key=currentParkingKey(),bay=key&&findParked(business,key);if(bay&&Math.hypot(car.position.x-bay.location.x,car.position.z-bay.location.z)>2.5){releaseVehicle(business,key);syncStockPosition();parkingMarkers.refresh(business);saveGame()}
   const slope=(terrainHeight(movement.x+Math.sin(heading)*2,movement.z+Math.cos(heading)*2)-terrainHeight(movement.x-Math.sin(heading)*2,movement.z-Math.cos(heading)*2))/4;
   speed-=slope*7*dt;car.rotation.order='YXZ';car.rotation.x=-Math.atan(slope);car.rotation.y=heading;if(car.userData.stockId&&performance.now()-lastStockSave>1000){syncStockPosition();saveGame();lastStockSave=performance.now()}
   if(mission.customerServed&&ROUTE[routeIndex]){const result=advanceRoute(routeIndex,car.position.x,car.position.z);if(result.reward){routeIndex=result.index;mission={...mission,money:mission.money+result.reward};saveGame();audio.success();refreshMission()}}
  }
  if(mission.customerServed&&ROUTE[routeIndex]){const target=ROUTE[routeIndex],distance=Math.round(Math.hypot(position.x-target.x,position.z-target.z));document.querySelector('#mission-sub').textContent=`${directionArrow(position,onFoot?footHeading:heading,target)} ${distance} m दूर • इनाम ₹${target.reward}${onFoot?' • डिलीवरी कार से करें':''}`}
  document.querySelector('#speed').textContent=Math.round(Math.abs(speed)*3.6);const near=Math.hypot(position.x,position.z+8)<9;shopBtn.style.display=near?'block':'none';document.querySelector('#interaction').style.display=near?'block':'none';const site=businessSites.find(s=>Math.hypot(position.x-s.x,position.z-s.z)<42);businessNearby.hidden=!site;if(site)businessNearby.textContent=`📍 ${site.name} खोलें`;const property=onFoot&&[PARKING_SITES[0],...PROPERTY_SITES].find(s=>Math.hypot(position.x-s.x,position.z-(s.z+(s.id==='garage1'?0:5)))<(s.id==='garage1'?20:12));propertyButton.hidden=!property;parkingButton.hidden=!(PARKING_SITES.some(s=>isSiteOwned(business,s.id)&&Math.hypot(position.x-s.x,position.z-s.z)<35)&&(onFoot?[car,...parkedCars]:[car]).some(g=>(g.userData.vehicleId==='personal'||g.userData.stockId!=null)&&g.position.distanceTo(position)<8));if(property)propertyButton.textContent=(property.id==='garage1'||business.properties.includes(property.id))?`🚪 ${property.name} में जाएँ`:`🏠 ${property.name} खरीदें`;
 }
 const position=activePosition(),direction=onFoot?footHeading:heading;audio.update(onFoot?0:speed,playing&&!onFoot);marker.rotation.z+=dt*.65;marker.position.y=.55+Math.sin(performance.now()*.002)*.2;
 if(Math.floor(performance.now()/500)!==lastSceneryUpdate){lastSceneryUpdate=Math.floor(performance.now()/500);for(const o of distantAssets)o.visible=o.position.distanceToSquared(position)<110*110;}
 sun.position.set(position.x-35,position.y+70,position.z+35);sun.target.position.copy(position);
 const distance=onFoot?5.5:10,height=onFoot?3.2:5.5+Math.min(Math.abs(speed)*.04,1.3),target=new THREE.Vector3(position.x-Math.sin(direction)*distance,position.y+height,position.z-Math.cos(direction)*distance);
 camera.position.lerp(target,.09);if(impactShake>.01){camera.position.x+=(Math.random()-.5)*impactShake;camera.position.y+=(Math.random()-.5)*impactShake;impactShake*=Math.pow(.02,dt)}camera.lookAt(position.x+Math.sin(direction)*2,position.y+1.4,position.z+Math.cos(direction)*2);renderer.render(scene,camera);const mapTick=Math.floor(performance.now()/250);if(mapTick!==lastMapUpdate){lastMapUpdate=mapTick;map()}
}animate();addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();interior.resize();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,mobileQuality?1:1.5))});
