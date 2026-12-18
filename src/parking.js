// Stable exterior bays for the original garage and purchasable properties.
export const PARKING_SITES=[
 {id:'garage1',name:'Green Valley गैरेज',x:0,z:-8,kind:'garage'},
 {id:'garage2',name:'दूसरा गैरेज',x:-205,z:-195,kind:'garage'},
 {id:'garage3',name:'हाईवे गैरेज',x:205,z:-195,kind:'garage'},
 {id:'home1',name:'छोटा घर',x:-205,z:195,kind:'home'},
 {id:'home2',name:'फैमिली होम',x:205,z:195,kind:'home'},
 {id:'home3',name:'लग्ज़री विला',x:0,z:220,kind:'home'}
];
export function isSiteOwned(state,id){return id==='garage1'||state.properties.includes(id)}
export function bayCount(state,id){if(id==='garage1')return state.garageLevel*2;if(id==='garage2'||id==='garage3')return 2;return {home1:1,home2:2,home3:4}[id]||0}
export function bayLocation(site,index){if(site.id==='garage1')return {x:((index%3)-1)*6,z:-26-Math.floor(index/3)*6,heading:0};return {x:site.x+(index%2===0?-3:3),z:site.z+9+Math.floor(index/2)*6,heading:Math.PI}}
export function getBays(state,id){const site=PARKING_SITES.find(s=>s.id===id);if(!site||!isSiteOwned(state,id))return [];return Array.from({length:bayCount(state,id)},(_,i)=>({index:i,location:bayLocation(site,i),vehicle:state.parking?.[id]?.[i]||null}))}
export const PARKING_TOLERANCE=1.6;
export function validParking(state){
 const parking=state.parking;if(parking!==undefined&&(!parking||typeof parking!=='object'||Array.isArray(parking)))return false;
 const seen=new Set();for(const [id,slots] of Object.entries(parking||{})){if(!PARKING_SITES.some(s=>s.id===id)||!isSiteOwned(state,id)||!Array.isArray(slots)||slots.length>bayCount(state,id))return false;for(const key of slots){if(key==null)continue;if(typeof key!=='string'||seen.has(key)||!(key==='personal'||/^stock-[1-9][0-9]*$/.test(key)&&state.inventory.some(c=>`stock-${c.id}`===key)))return false;seen.add(key)}}
 if(state.parkingPositions!==undefined){if(!state.parkingPositions||typeof state.parkingPositions!=='object'||Array.isArray(state.parkingPositions))return false;for(const [key,p] of Object.entries(state.parkingPositions)){const site=PARKING_SITES.find(site=>parking?.[site.id]?.includes(key));if(!site||!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isFinite(p.heading))return false;const index=parking[site.id].indexOf(key),bay=bayLocation(site,index);if(Math.hypot(p.x-bay.x,p.z-bay.z)>PARKING_TOLERANCE)return false}}
 return true
}
export function releaseVehicle(state,key){if(!state.parking)return false;let changed=false;for(const slots of Object.values(state.parking))for(let i=0;i<slots.length;i++)if(slots[i]===key){slots[i]=null;changed=true}if(changed&&state.parkingPositions)delete state.parkingPositions[key];return changed}
export function findParked(state,key){for(const site of PARKING_SITES)for(const bay of getBays(state,site.id))if(bay.vehicle===key)return {...bay,site,pose:state.parkingPositions?.[key]||bay.location};return null}
export function parkVehicle(state,{siteId,index,key,position}){
 const site=PARKING_SITES.find(s=>s.id===siteId);if(!site||!isSiteOwned(state,siteId))return {ok:false,message:'यह जगह आपकी नहीं है'};
 if(!Number.isInteger(index)||index<0||index>=bayCount(state,siteId))return {ok:false,message:'यह बे खुला नहीं है'};
 if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.z))return {ok:false,message:'पहले कार पार्किंग के पास लाएँ'};
 if(!(key==='personal'||/^stock-[1-9][0-9]*$/.test(key)&&state.inventory.some(c=>`stock-${c.id}`===key)))return {ok:false,message:'सिर्फ अपनी या खरीदी स्टॉक कार पार्क करें'};
 const location=bayLocation(site,index);if(Math.hypot(position.x-location.x,position.z-location.z)>PARKING_TOLERANCE)return {ok:false,message:'कार को बे की लाइन के अंदर चलाकर रोकें'};
 if(state.parking?.[siteId]?.[index]&&state.parking[siteId][index]!==key)return {ok:false,message:'यह बे भरा हुआ है'};
 const next=structuredClone(state);releaseVehicle(next,key);next.parking??={};next.parking[siteId]??=[];next.parking[siteId][index]=key;
 const pose={x:position.x,z:position.z,heading:Number.isFinite(position.heading)?position.heading:location.heading};next.parkingPositions??={};next.parkingPositions[key]=pose;if(key.startsWith('stock-'))next.inventory.find(c=>`stock-${c.id}`===key).location={...pose};
 return {ok:true,state:next,location:pose,message:`${site.name} • बे ${index+1} में पार्क किया`};
}
