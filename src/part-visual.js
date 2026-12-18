import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {PART_BY_ID} from './parts.js';
const loader=new GLTFLoader(),cache=new Map();
function material(color){return new THREE.MeshStandardMaterial({color,roughness:.55,metalness:.35})}
// The same generic component models are used for every vehicle, not brand-specific parts.
export function partVisual(id,size=.65){
 const root=new THREE.Group(),fallback=new THREE.Group();root.add(fallback);const color=id==='paint'?'#bc7252':id==='foam'?'#d6e2de':id==='polish'?'#d9b451':'#677a79';
 let mesh;
 if(id==='tyre'){mesh=new THREE.Mesh(new THREE.TorusGeometry(.38,.16,10,24),material('#252a2a'));mesh.rotation.y=Math.PI/2;fallback.add(mesh);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.18,16),material('#a7aeab'));hub.rotation.z=Math.PI/2;fallback.add(hub)}
 else if(id==='steering'){mesh=new THREE.Mesh(new THREE.TorusGeometry(.28,.045,8,24),material('#292f2e'));fallback.add(mesh)}
 else if(['paint','foam','polish'].includes(id)){mesh=new THREE.Mesh(new THREE.CylinderGeometry(.22,.16,.45,16),material(color));fallback.add(mesh)}
 else if(id==='window'){mesh=new THREE.Mesh(new THREE.BoxGeometry(.65,.42,.05),material('#89b1bb'));mesh.material.transparent=true;mesh.material.opacity=.72;fallback.add(mesh)}
 else {mesh=new THREE.Mesh(new THREE.BoxGeometry(.55,.38,.38),material(color));fallback.add(mesh);const cap=new THREE.Mesh(new THREE.BoxGeometry(.4,.1,.25),material('#343d3c'));cap.position.y=.23;fallback.add(cap)}
 const file=PART_BY_ID[id]?.model;if(file){if(!cache.has(file))cache.set(file,loader.loadAsync(`${import.meta.env.BASE_URL}models/parts/${file}`).catch(()=>null));cache.get(file).then(gltf=>{if(!gltf||!root.parent)return;const model=gltf.scene.clone(true);model.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(model),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),max=Math.max(s.x,s.y,s.z);if(!max)return;const scale=size/max;model.scale.setScalar(scale);model.position.set(-c.x*scale,-c.y*scale,-c.z*scale);fallback.visible=false;root.add(model)})}
 return root;
}
