import * as THREE from 'three';
import {PARKING_SITES,bayLocation,bayCount,isSiteOwned,getBays} from './parking.js';
import {terrainHeight} from './world-data.js';
export function createParkingMarkers(scene){
 const markers=[];
 for(const site of PARKING_SITES){const maximum=site.id==='garage1'?6:site.id==='home1'?1:site.id==='home3'?4:2;
  for(let i=0;i<maximum;i++){const p=bayLocation(site,i),g=new THREE.Group(),mat=new THREE.MeshBasicMaterial({color:0xe8d8a4,transparent:true,opacity:.65,depthWrite:false}),geo=new THREE.BoxGeometry(.12,.04,5.4);
   for(const x of [-2.55,2.55]){const line=new THREE.Mesh(geo,mat);line.position.x=x;g.add(line)}const back=new THREE.Mesh(new THREE.BoxGeometry(5.1,.04,.12),mat);back.position.z=-2.7;g.add(back);g.position.set(p.x,terrainHeight(p.x,p.z)+.15,p.z);scene.add(g);markers.push({g,mat,site,index:i});
  }
 }
 return {refresh(state){for(const m of markers){m.g.visible=isSiteOwned(state,m.site.id)&&m.index<bayCount(state,m.site.id);if(m.g.visible){const occupied=getBays(state,m.site.id)[m.index]?.vehicle;m.mat.color.set(occupied?'#f1b45c':'#ecf0c6')}}}};
}
