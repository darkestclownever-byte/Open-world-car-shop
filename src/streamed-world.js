import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { createLandmark } from './landmarks.js';
import { CHUNK_SIZE, RIVER_X, RIVER_WIDTH, PLACES, LANDMARKS, nearbyChunks, chunkFeatures, biomeAt, terrainHeight, roadCross, riverBridgeSegments } from './world-data.js';

// Nine nearby chunks only. Shared materials and instanced trees/rocks keep draw calls bounded.
export function createStreamedWorld(scene,groundMaterial,renderer){
 const chunks=new Map(), plane=new THREE.PlaneGeometry(1,1),box=new THREE.BoxGeometry(1,1,1),cone=new THREE.ConeGeometry(1,1,7),trunk=new THREE.CylinderGeometry(.35,.5,1,6);
 const treeMat=new THREE.MeshStandardMaterial({color:0x53694b,roughness:1}),trunkMat=new THREE.MeshStandardMaterial({color:0x514739,roughness:1});
 // A small reusable facade texture gives procedural blocks readable windows.
 const facadeCanvas=document.createElement('canvas');facadeCanvas.width=facadeCanvas.height=256;const fc=facadeCanvas.getContext('2d');fc.fillStyle='#a29e92';fc.fillRect(0,0,256,256);
 for(let y=20;y<245;y+=42)for(let x=16;x<245;x+=48){fc.fillStyle='#4d6268';fc.fillRect(x,y,30,26);fc.fillStyle='#9aa9a4';fc.fillRect(x+2,y+2,12,10);fc.fillRect(x+16,y+2,12,10);fc.fillRect(x+2,y+14,12,10);fc.fillRect(x+16,y+14,12,10)}
 const facadeTexture=new THREE.CanvasTexture(facadeCanvas);facadeTexture.colorSpace=THREE.SRGBColorSpace;const facade=new THREE.MeshStandardMaterial({map:facadeTexture,roughness:.95}),roofMaterial=new THREE.MeshStandardMaterial({color:0x77766d,roughness:1});
 const buildingMaterials=[facade,facade,roofMaterial,roofMaterial,facade,facade];
 const road=new THREE.MeshStandardMaterial({color:0x444849,roughness:1}),marking=new THREE.MeshBasicMaterial({color:0xd3cba7}),pavement=new THREE.MeshStandardMaterial({color:0x9b9c92,roughness:1}),villageRoof=new THREE.MeshStandardMaterial({color:0x76584e,roughness:1}),water=new THREE.MeshStandardMaterial({color:0x476f78,roughness:.35,metalness:.15}),field=new THREE.MeshStandardMaterial({color:0x8a8152,roughness:1});
 const asphalt=new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}textures/asphalt.jpg`);asphalt.colorSpace=THREE.SRGBColorSpace;asphalt.wrapS=asphalt.wrapT=THREE.RepeatWrapping;road.map=asphalt;road.color.set('#c3c3c3');road.side=THREE.DoubleSide;road.needsUpdate=true;
 const models={};let currentX=0,currentZ=0,lastDetailX=Infinity,lastDetailZ=Infinity;
 const loader=new GLTFLoader().setKTX2Loader(new KTX2Loader().setTranscoderPath(`${import.meta.env.BASE_URL}basis/`).detectSupport(renderer));
 function loadModel(kind,file){return loader.loadAsync(`${import.meta.env.BASE_URL}models/${file}`).then(gltf=>{
   const root=gltf.scene;root.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   if(!size.y)throw new Error('Empty landscape model');
   const normalize=new THREE.Matrix4().makeScale(1/size.y,1/size.y,1/size.y).multiply(new THREE.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z));
   const parts=[];root.traverse(o=>{if(o.isMesh)parts.push({geometry:o.geometry,material:o.material,matrix:normalize.clone().multiply(o.matrixWorld)});});models[kind]=parts;
 }).catch(e=>console.warn(`Landscape model ${kind} unavailable; using fallback`,e));}
 Promise.all([loadModel('fir','realistic/tree1.glb'),loadModel('oak','realistic/tree2.glb'),loadModel('rock','landscape/boulder_01.glb')]).then(()=>{for(const c of chunks.values())disposeChunk(c);chunks.clear();update(currentX,currentZ)});
 function addPlane(group,mat,x,z,w,d,y){const m=new THREE.Mesh(plane,mat);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.scale.set(w,d,1);m.receiveShadow=true;group.add(m)}
 function addInstances(group,features,cx,cz){
   for(const kind of ['fir','oak','rock']){
     const list=features.filter(f=>f.kind===kind);if(!list.length)continue;
     if(models[kind]?.length){for(const part of models[kind]){
       const mesh=new THREE.InstancedMesh(part.geometry,part.material,list.length);mesh.castShadow=false;mesh.receiveShadow=true;
       list.forEach((f,i)=>{const h=kind==='rock'?f.height:f.height;const place=new THREE.Matrix4().compose(new THREE.Vector3(f.x-cx*CHUNK_SIZE,terrainHeight(f.x,f.z),f.z-cz*CHUNK_SIZE),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),f.rotation||0),new THREE.Vector3(h,h,h));mesh.setMatrixAt(i,place.multiply(part.matrix))});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
     }}else for(const f of list){const x=f.x-cx*CHUNK_SIZE,z=f.z-cz*CHUNK_SIZE;if(kind!=='rock'){const stem=new THREE.Mesh(trunk,trunkMat);stem.position.set(x,terrainHeight(f.x,f.z)+f.height*.2,z);stem.scale.y=f.height*.4;group.add(stem)}const m=new THREE.Mesh(cone,treeMat);m.position.set(x,terrainHeight(f.x,f.z)+f.height*.5,z);m.scale.set(f.size,f.height, f.size);group.add(m)}
   }
 }
 // Road ribbon is sampled in world coordinates to meet exactly at chunk edges.
 function addCurvedRoad(group,cx,cz,axis){
   const row=axis==='x'?cz:cx,origin=axis==='x'?cx*CHUNK_SIZE:cz*CHUNK_SIZE;
   const vertices=[],uv=[],indices=[],segments=50;
   for(let i=0;i<=segments;i++){
     const a=origin-CHUNK_SIZE/2+i*CHUNK_SIZE/segments,c=roadCross(a,row,axis),slope=(roadCross(a+.5,row,axis)-roadCross(a-.5,row,axis));
     const norm=1/Math.hypot(1,slope);
     for(const side of [-1,1]){const delta=side*6*norm;const wx=axis==='x'?a-slope*delta:c+delta,wz=axis==='x'?c+delta:a-slope*delta;vertices.push(wx-cx*CHUNK_SIZE,axis==='x'?.056:.054,wz-cz*CHUNK_SIZE);uv.push(a/8,side===-1?0:1.5)}
     if(i<segments){const k=i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2)}
   }
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();const mesh=new THREE.Mesh(geometry,road);mesh.receiveShadow=true;mesh.userData.ownedGeometry=true;group.add(mesh);
 }
 function create(cx,cz){
  const group=new THREE.Group();group.position.set(cx*CHUNK_SIZE,0,cz*CHUNK_SIZE);scene.add(group);
  // Sample a continuous world-space height function at shared chunk edges.
  const terrain=new THREE.PlaneGeometry(CHUNK_SIZE,CHUNK_SIZE,50,50);terrain.rotateX(-Math.PI/2);
  const vertices=terrain.attributes.position;
  for(let i=0;i<vertices.count;i++){const x=vertices.getX(i)+cx*CHUNK_SIZE,z=vertices.getZ(i)+cz*CHUNK_SIZE;vertices.setY(i,terrainHeight(x,z)-.14)}
  vertices.needsUpdate=true;terrain.computeVertexNormals();const terrainMesh=new THREE.Mesh(terrain,groundMaterial);terrainMesh.receiveShadow=true;terrainMesh.userData.ownedGeometry=true;group.add(terrainMesh);
  const biome=biomeAt(cx*CHUNK_SIZE,cz*CHUNK_SIZE);
  if(biome==='farmland'&&!(cx===0&&cz===0))for(let i=0;i<4;i++){const x=(i%2?1:-1)*125,z=(i<2?-1:1)*125;addPlane(group,field,x,z,110,100,-.12)}
  const riverLocal=RIVER_X-cx*CHUNK_SIZE, hasRiver=Math.abs(riverLocal)<CHUNK_SIZE/2;
  if(hasRiver)addPlane(group,water,riverLocal,0,RIVER_WIDTH,CHUNK_SIZE,-.04);
  addCurvedRoad(group,cx,cz,'x');addCurvedRoad(group,cx,cz,'z');
  const place=PLACES.find(p=>p.x===cx*CHUNK_SIZE&&p.z===cz*CHUNK_SIZE);
  if(place&&!(cx===0&&cz===0)){for(const n of [-60,60]){addPlane(group,road,n,0,8,260,.055);addPlane(group,road,0,n,260,8,.055);for(const side of [-1,1]){addPlane(group,pavement,n+side*6,0,2,260,.06);addPlane(group,pavement,0,n+side*6,260,2,.06)}}}
  if(cx!==0||cz!==0){
    const dashes=new THREE.InstancedMesh(plane,marking,50),o=new THREE.Object3D();let count=0;
    for(let p=-240;p<250;p+=20)for(const axis of ['x','z']){
      const row=axis==='x'?cz:cx,along=(axis==='x'?cx:cz)*CHUNK_SIZE+p,cross=roadCross(along,row,axis),slope=roadCross(along+.5,row,axis)-roadCross(along-.5,row,axis);
      o.position.set(axis==='x'?p:cross-cx*CHUNK_SIZE,.072,axis==='x'?cross-cz*CHUNK_SIZE:p);o.rotation.set(-Math.PI/2,0,axis==='x'?Math.atan(slope):-Math.atan(slope));o.scale.set(axis==='x'?5:.22,axis==='x'?.22:5,1);o.updateMatrix();dashes.setMatrixAt(count++,o.matrix);
    }dashes.count=count;dashes.instanceMatrix.needsUpdate=true;dashes.computeBoundingSphere();group.add(dashes);
  }
  if(place)for(const landmark of LANDMARKS.filter(l=>l.name.startsWith(place.name+' · '))){
    const label=document.createElement('canvas');label.width=512;label.height=96;const g=label.getContext('2d');g.fillStyle='#17251edb';g.fillRect(0,0,512,96);g.fillStyle='#f3e8bf';g.textAlign='center';g.font='bold 29px sans-serif';g.fillText(landmark.name.split(' · ')[1],256,59,490);
    const texture=new THREE.CanvasTexture(label);texture.colorSpace=THREE.SRGBColorSpace;const material=new THREE.SpriteMaterial({map:texture,transparent:true});const sprite=new THREE.Sprite(material);sprite.position.set(landmark.x-cx*CHUNK_SIZE,13,landmark.z-cz*CHUNK_SIZE);sprite.scale.set(28,5.25,1);sprite.userData.ownedLabel=true;group.add(sprite);
  }
  const features=chunkFeatures(cx,cz),obstacles=[];
  if(place)for(const landmark of LANDMARKS.filter(l=>l.place===place.name))obstacles.push(...createLandmark(group,landmark,cx*CHUNK_SIZE,cz*CHUNK_SIZE));
  if(hasRiver)obstacles.push(...riverBridgeSegments(cz));
  const buildings=features.filter(f=>f.kind==='building');
  if(buildings.length){const mesh=new THREE.InstancedMesh(box,buildingMaterials,buildings.length);const dummy=new THREE.Object3D();buildings.forEach((f,i)=>{dummy.position.set(f.x-cx*CHUNK_SIZE,terrainHeight(f.x,f.z)+f.height/2,f.z-cz*CHUNK_SIZE);dummy.scale.set(f.size,f.height,f.size);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);obstacles.push({x:f.x,z:f.z,w:f.size,d:f.size})});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh)}
  // Small settlements receive pitched roofs; the cities keep flatter, taller blocks.
  if(place&&place.type!=='city'&&buildings.length){
    const roofs=new THREE.InstancedMesh(cone,villageRoof,buildings.length),o=new THREE.Object3D();
    buildings.forEach((f,i)=>{o.position.set(f.x-cx*CHUNK_SIZE,terrainHeight(f.x,f.z)+f.height+1.3,f.z-cz*CHUNK_SIZE);o.rotation.set(0,Math.PI/4,0);o.scale.set(f.size*.72,2.6,f.size*.72);o.updateMatrix();roofs.setMatrixAt(i,o.matrix)});roofs.instanceMatrix.needsUpdate=true;roofs.computeBoundingSphere();group.add(roofs);
  }
  for(const f of features)if(f.kind!=='building')obstacles.push({type:'circle',x:f.x,z:f.z,radius:f.kind==='rock'?f.size*.45:.6});
  const details=new THREE.Group();group.add(details);
  const chunk={group,obstacles,features,details,cx,cz};updateDetails(chunk,currentX,currentZ);return chunk;
 }
 function updateDetails(c,x,z){
  c.details.traverse(o=>{if(o.isInstancedMesh)o.dispose()});c.details.clear();
  // Draw nearby foliage only; collision data stays loaded for the full chunk.
  const visible=c.features.filter(f=>f.kind!=='building'&&(f.x-x)**2+(f.z-z)**2<165**2);
  addInstances(c.details,visible,c.cx,c.cz);
 }
 function disposeChunk(c){scene.remove(c.group);c.group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.ownedGeometry)o.geometry.dispose();if(o.userData.ownedLabel){o.material.map.dispose();o.material.dispose()}})}
 function update(x,z){currentX=x;currentZ=z;const needed=new Set();for(const [cx,cz]of nearbyChunks(x,z)){const id=`${cx},${cz}`;needed.add(id);if(!chunks.has(id))chunks.set(id,create(cx,cz))}for(const [id,c]of chunks)if(!needed.has(id)){disposeChunk(c);chunks.delete(id)}if(Math.hypot(x-lastDetailX,z-lastDetailZ)>25){lastDetailX=x;lastDetailZ=z;for(const c of chunks.values())updateDetails(c,x,z)}}
 return {update,obstacles(){return [...chunks.values()].flatMap(c=>c.obstacles)}};
}
