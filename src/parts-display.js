import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const loader=new GLTFLoader(),cache=new Map();
function asset(name){if(!cache.has(name))cache.set(name,loader.loadAsync(`${import.meta.env.BASE_URL}models/parts/${name}.glb`));return cache.get(name)}
function mesh(parent,geo,color,x,y,z){const o=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.65,metalness:.2}));o.position.set(x,y,z);parent.add(o);return o}
// Small illustrative props; these are not vehicle-specific engineered assemblies.
export function addPartsDisplay(room){
 const shelf=new THREE.Group();shelf.position.set(0,0,-8.2);room.add(shelf);
 mesh(shelf,new THREE.BoxGeometry(13,.15,1),'#4c5651',0,.8,0);mesh(shelf,new THREE.BoxGeometry(13,.15,1),'#4c5651',0,1.9,0);
 // A stylised engine, steering wheel, windscreen, and three different buckets.
 mesh(shelf,new THREE.BoxGeometry(1.1,.65,.55),'#6b7271',-5.5,1.2,0);for(let i=0;i<4;i++)mesh(shelf,new THREE.CylinderGeometry(.09,.09,.25,8),'#303738',-5.9+i*.25,1.6,0);
 const steering=mesh(shelf,new THREE.TorusGeometry(.34,.04,8,24),'#272d2c',-4,1.28,0);steering.rotation.y=.2;
 mesh(shelf,new THREE.BoxGeometry(.55,.6,.38),'#313735',2.3,1.15,0);
 const glass=mesh(shelf,new THREE.BoxGeometry(.9,.6,.04),'#83b1ba',-2.6,1.24,0);glass.material.transparent=true;glass.material.opacity=.65;
 for(const [i,color] of ['#c48156','#d7e0dc','#e2c874'].entries()){const bucket=mesh(shelf,new THREE.CylinderGeometry(.22,.16,.4,12),color,3.6+i*.85,1.08,0);bucket.userData.label=['paint','foam','polish'][i]}
 const pieces=['shock_absorbers_stock','brake_discs_calipers_stock','gearbox_stock','turbocharger_stock','air_filter_stock','wheel-kenney'];
 pieces.forEach((name,i)=>asset(name).then(g=>{if(!shelf.parent)return;const obj=g.scene.clone(true);obj.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(obj),size=bounds.getSize(new THREE.Vector3()),c=bounds.getCenter(new THREE.Vector3()),max=Math.max(size.x,size.y,size.z);if(!max)return;const k=.65/max;obj.scale.setScalar(k);obj.position.set(-4+i*1.6-c.x*k,2.05-bounds.min.y*k,-c.z*k);shelf.add(obj)}).catch(e=>console.warn('Workshop part unavailable',name,e)));
}
