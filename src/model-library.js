import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),cache=new Map();
function fetchModel(folder,name){const key=`${folder}/${name}`;if(!cache.has(key))cache.set(key,loader.loadAsync(`${import.meta.env.BASE_URL}models/${key}.glb`).catch(error=>{cache.delete(key);throw error}));return cache.get(key)}
export async function createVehicleModel(name){
 const gltf=await fetchModel('traffic',name),model=gltf.scene.clone(true);model.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(model),s=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());
 if(!s.x||!s.z)throw new Error('Invalid vehicle bounds');const factor=4.2/Math.max(s.x,s.z);model.scale.setScalar(factor);model.position.set(-center.x*factor,-b.min.y*factor,-center.z*factor);
 if(s.x>s.z){const wrapper=new THREE.Group();wrapper.add(model);model.rotation.y=Math.PI/2;return wrapper}return model;
}
export async function createPersonModel(variant){
 const gltf=await fetchModel('people',variant.model),model=cloneSkeleton(gltf.scene);model.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(model),s=b.getSize(new THREE.Vector3());if(!s.y)throw new Error('Invalid person bounds');const factor=(variant.height||1.75)/s.y;model.scale.setScalar(factor);model.position.set(-(b.min.x+b.max.x)*.5*factor,-b.min.y*factor,-(b.min.z+b.max.z)*.5*factor);
 const owned=[];model.traverse(o=>{if(o.isMesh){o.castShadow=false;const mats=Array.isArray(o.material)?o.material:[o.material];o.material=mats.map(m=>{if(!/^(Top|Suit|Shirt|Tee|Denim|Knit|Scrubs|Coat|Cargo|Camo|Olive_Drab)(_|$)/i.test(m.name))return m;const n=m.clone();n.color.multiply(new THREE.Color(variant.tint));owned.push(n);return n});if(o.material.length===1)o.material=o.material[0]}});
 const mixer=new THREE.AnimationMixer(model),walk=gltf.animations.find(c=>/^walk$/i.test(c.name)),idle=gltf.animations.find(c=>/^idle$/i.test(c.name));
 const actions={walk:walk?mixer.clipAction(walk):null,idle:idle?mixer.clipAction(idle):null};let active=null;
 return {model,mixer,setWalking(moving){const desired=moving?actions.walk:actions.idle;if(desired!==active){if(active)active.fadeOut(.16);if(desired)desired.reset().fadeIn(.16).play();active=desired}},dispose(){mixer.stopAllAction();owned.forEach(m=>m.dispose())}};
}
