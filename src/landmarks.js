import * as THREE from 'three';
// Small, reusable structures make each district identifiable without shipping
// dozens of separate high-poly models. Colliders match the solid footprints.
const cube=new THREE.BoxGeometry(1,1,1),cone=new THREE.ConeGeometry(1,1,8),cylinder=new THREE.CylinderGeometry(1,1,1,12);
const mats={plaza:new THREE.MeshStandardMaterial({color:0x9d9b8d,roughness:1}),wall:new THREE.MeshStandardMaterial({color:0xc1b7a4,roughness:1}),roof:new THREE.MeshStandardMaterial({color:0x765a4c,roughness:1}),glass:new THREE.MeshStandardMaterial({color:0x405b64,roughness:.4}),red:new THREE.MeshStandardMaterial({color:0xa64137}),blue:new THREE.MeshStandardMaterial({color:0x476b83}),green:new THREE.MeshStandardMaterial({color:0x5c7953}),bark:new THREE.MeshStandardMaterial({color:0x605243}),white:new THREE.MeshStandardMaterial({color:0xeee9d8})};
export function createLandmark(parent,site,chunkX,chunkZ){
 const group=new THREE.Group(),obstacles=[];group.position.set(site.x-chunkX,0,site.z-chunkZ);parent.add(group);
 function shape(geometry,material,x,y,z,w,h,d){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.receiveShadow=true;group.add(m)}
 function solid(x,z,w,d){obstacles.push({x:site.x+x,z:site.z+z,w,d})}
 function tree(x,z){shape(cylinder,mats.bark,x,2,z,.38,4,.38);shape(cone,mats.green,x,5.3,z,2.8,4.5,2.8);obstacles.push({type:'circle',x:site.x+x,z:site.z+z,radius:.6})}
 function building(w,d,h,roofColor=mats.roof){shape(cube,mats.wall,0,h/2,0,w,h,d);shape(cube,roofColor,0,h+.25,0,w+.5,.5,d+.5);shape(cube,mats.glass,0,2,-d/2-.03,w*.55,2.4,.08);solid(0,0,w,d)}
 shape(cube,mats.plaza,0,-.04,0,34,.1,34);
 switch(site.kind){
  case 'market':
   for(const x of [-8,0,8]){shape(cube,mats.wall,x,1,0,5,2,4);shape(cube,x===0?mats.blue:mats.red,x,2.35,0,6,.45,5);solid(x,0,5,4)}break;
  case 'garage':building(17,11,6,mats.blue);shape(cube,mats.glass,0,2.3,-5.56,8,4,.1);break;
  case 'clinic':building(16,12,8,mats.white);shape(cube,mats.red,0,6,-6.1,4,1,.15);shape(cube,mats.red,0,6,-6.11,1,4,.15);break;
  case 'school':building(19,12,7,mats.red);shape(cube,mats.white,0,4,-6.1,4,2,.15);break;
  case 'station':building(20,10,5,mats.blue);shape(cube,mats.blue,0,3,-8,17,.4,5);break;
  case 'temple':building(12,12,6,mats.red);shape(cone,mats.roof,0,9,0,9,6,9);break;
  case 'farm':building(15,10,6,mats.roof);shape(cylinder,mats.white,11,3,3,2,6,2);solid(11,3,4,4);break;
  case 'square':shape(cylinder,mats.wall,0,1,0,4,2,4);shape(cylinder,mats.roof,0,4,0,1,6,1);solid(0,0,8,8);break;
  case 'park':case 'orchard':
   for(const x of [-9,9])for(const z of [-9,9])tree(x,z);
   shape(cube,mats.roof,0,.55,0,6,1,1);solid(0,0,6,1);break;
 }
 return obstacles;
}
