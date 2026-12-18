// One scene unit is one metre: the bounded map is 15 km by 15 km.
export const WORLD_HALF=7500, CHUNK_SIZE=500;
export const RIVER_X=2350, RIVER_WIDTH=60;
export const PLACES=[
  {name:'Green Valley',type:'city',x:0,z:0}, {name:'Pine Ridge',type:'town',x:-5500,z:-4500},
  {name:'Riverbend',type:'city',x:-500,z:-5500}, {name:'Northfields',type:'village',x:4500,z:-5000},
  {name:'Hillview',type:'village',x:-5500,z:500}, {name:'Eastbank',type:'city',x:5000,z:-500},
  {name:'South Village',type:'village',x:-4500,z:5500}, {name:'Lakeside',type:'town',x:500,z:4500},
  {name:'Sunset Town',type:'town',x:5500,z:5000},
];
const DISTRICTS={
 city:[['Central Market','market'],['Workshop District','garage'],['Health Centre','clinic'],['Residential Park','park']],
 town:[['Bus Station','station'],['Local Market','market'],['Community School','school'],['Town Park','park']],
 village:[['Village Square','square'],['Farm Lane','farm'],['Temple Road','temple'],['Orchard','orchard']],
};
export const LANDMARKS=PLACES.flatMap(p=>DISTRICTS[p.type].map(([label,kind],i)=>({name:`${p.name} · ${label}`,place:p.name,label,kind,x:p.x+(i%2?95:-95),z:p.z+(i<2?-95:95)})));
// Testing travel lands on the eastbound lane, outside the delivery reward radius.
export function travelSpawn(place){return {x:place.x+35,z:place.z,heading:Math.PI/2}};
export function nearLandmark(x,z,r=27){return LANDMARKS.some(p=>Math.hypot(p.x-x,p.z-z)<r)}
export function chunkAt(v){return Math.floor((v+CHUNK_SIZE/2)/CHUNK_SIZE)}
export function inWorld(x,z){return Math.abs(x)<=WORLD_HALF&&Math.abs(z)<=WORLD_HALF}
export function nearbyChunks(x,z,radius=1){const result=[],cx=chunkAt(x),cz=chunkAt(z);for(let a=cx-radius;a<=cx+radius;a++)for(let b=cz-radius;b<=cz+radius;b++)if(Math.abs(a*CHUNK_SIZE)<WORLD_HALF+CHUNK_SIZE/2&&Math.abs(b*CHUNK_SIZE)<WORLD_HALF+CHUNK_SIZE/2)result.push([a,b]);return result}
export function closestPlace(x,z){return PLACES.reduce((a,b)=>Math.hypot(x-b.x,z-b.z)<Math.hypot(x-a.x,z-a.z)?b:a,PLACES[0])}
export function currentArea(x,z){const p=closestPlace(x,z),d=Math.hypot(x-p.x,z-p.z);if(d<180){const local=LANDMARKS.filter(l=>l.name.startsWith(p.name+' · ')).reduce((a,b)=>Math.hypot(x-b.x,z-b.z)<Math.hypot(x-a.x,z-a.z)?b:a);return Math.hypot(x-local.x,z-local.z)<65?local.name:p.name}return d<1200?`${p.name} countryside`:'Open countryside'}
export function biomeAt(x,z){if(x<-1800&&z<1800)return 'highlands';if(Math.abs(x-RIVER_X)<650)return 'riverside';if(z>2300)return 'farmland';return 'woodland'}
export function chunkFeatures(cx,cz){
 if(cx===0&&cz===0)return [];
 let seed=(Math.imul(cx,73856093)^Math.imul(cz,19349663)^0x49ac093)>>>0;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const result=[],place=PLACES.find(p=>p.x===cx*CHUNK_SIZE&&p.z===cz*CHUNK_SIZE);
 if(place){
   // Irregular neighbourhood footprints and offsets, still keeping local streets clear.
   const radius=place.type==='city'?150:place.type==='town'?125:95;
   const stretch=.70+rand()*.45,phase=rand()*Math.PI*2;
   for(let baseX=-140;baseX<=140;baseX+=20)for(let baseZ=-140;baseZ<=140;baseZ+=20){
     const x=baseX+(rand()-.5)*6,z=baseZ+(rand()-.5)*6;
     const angle=Math.atan2(z,x),limit=radius*(.88+.12*Math.sin(angle*3+phase));
     if(Math.hypot(x/stretch,z)>limit||Math.abs(x)<18||Math.abs(z)<18||Math.abs(Math.abs(x)-60)<14||Math.abs(Math.abs(z)-60)<14||nearLandmark(cx*CHUNK_SIZE+x,cz*CHUNK_SIZE+z,30))continue;
     const width=place.type==='city'?9+rand()*3:8+rand()*3;
     result.push({x:cx*CHUNK_SIZE+x,z:cz*CHUNK_SIZE+z,kind:'building',size:width,height:place.type==='city'?10+rand()*21:5+rand()*8});
   }
 }
 const biome=biomeAt(cx*CHUNK_SIZE,cz*CHUNK_SIZE), count=biome==='woodland'?110:biome==='highlands'?95:biome==='farmland'?60:75;
 for(let i=0;i<count;i++){
   const x=cx*CHUNK_SIZE+(rand()-.5)*470,z=cz*CHUNK_SIZE+(rand()-.5)*470;
   if(nearLandmark(x,z,27)||distanceToRoad(x,z)<20||Math.abs(x-RIVER_X)<RIVER_WIDTH/2+8||place&&Math.abs(x-place.x)<140&&Math.abs(z-place.z)<140)continue;
   const n=rand(), kind=n<.12?'rock':n<.16?'building':biome==='highlands'?'fir':n<.5?'fir':'oak';
   const size=kind==='building'?8+rand()*5:kind==='rock'?(biome==='highlands'&&n<.025?14+rand()*10:2+rand()*4):3+rand()*3;
   if(kind==='rock'&&distanceToRoad(x,z)<size+10)continue;
   result.push({x,z,kind,size,height:kind==='building'?6+rand()*6:kind==='rock'?size*.7:8+rand()*10,rotation:rand()*Math.PI*2});
 }
 return result;
}

// Continuous elevation, sampled in world space so neighbouring chunks meet.
// Main roads, settlement centres, the shop and the river stay level.
function smooth01(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
// Each road is a continuous S-curve that meets at the same shared junctions.
// Curves taper near settlement centres so junctions and local streets remain connected.
export function roadOffset(along,row,axis){
 const cross=row*CHUNK_SIZE;
 let factor=1;for(const p of PLACES){const pc=axis==='x'?p.z:p.x,pa=axis==='x'?p.x:p.z;if(pc===cross)factor=Math.min(factor,smooth01((Math.abs(along-pa)-190)/130));}
 return 38*Math.sin(2*Math.PI*along/CHUNK_SIZE)*(.85+.15*Math.cos(along/1600+row*.7+(axis==='x'?0:2)))*factor;
}
export function roadCross(along,row,axis){return row*CHUNK_SIZE+roadOffset(along,row,axis)}
export function riverBridgeSegments(row){
 const center=roadCross(RIVER_X,row,'x'),min=row*CHUNK_SIZE-CHUNK_SIZE/2,max=row*CHUNK_SIZE+CHUNK_SIZE/2;
 return [[min,center-22],[center+22,max]].filter(([a,b])=>b>a).map(([a,b])=>({x:RIVER_X,z:(a+b)/2,w:RIVER_WIDTH,d:b-a}));
}
export function distanceToRoad(x,z){
 let d=Infinity;const ix=Math.round(x/CHUNK_SIZE),iz=Math.round(z/CHUNK_SIZE);
 for(let i=-1;i<=1;i++){d=Math.min(d,Math.abs(z-roadCross(x,iz+i,'x')),Math.abs(x-roadCross(z,ix+i,'z')))}return d;
}
export function terrainHeight(x,z){
 const shop=smooth01((Math.hypot(x,z)-300)/200);
 const roads=smooth01((distanceToRoad(x,z)-15)/70);
 const river=smooth01((Math.abs(x-RIVER_X)-RIVER_WIDTH/2-15)/90);
 let settlement=1;
 for(const p of PLACES)settlement=Math.min(settlement,smooth01((Math.hypot(x-p.x,z-p.z)-180)/100));
 const hills=smooth01((-x-900)/1800)*smooth01((2600-z)/2500);
 const rolling=(1+Math.sin(x/510)*Math.cos(z/620))*.5;
 const detail=(1+Math.sin(x/170+z/210))*.5;
 return shop*roads*river*settlement*hills*(16+35*rolling+6*detail);
}
