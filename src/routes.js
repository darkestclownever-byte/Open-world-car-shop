import { PLACES } from './world-data.js';
import {validBusiness} from './business.js';
// Checkpoints are on clear road centres, not inside settlement buildings.
const destination=(name,reward)=>{const place=PLACES.find(p=>p.name===name);return {name:`${name} delivery`,x:place.x,z:place.z,reward}};
export const ROUTE=[
  {name:'Green Valley test drive',x:0,z:120,reward:150},
  destination('Hillview',600),
  destination('Pine Ridge',1000),
  destination('Riverbend',1000),
  destination('Eastbank',1500),
  destination('Sunset Town',1500),
];
export function advanceRoute(index,x,z){
 const target=ROUTE[index];
 if(!target||Math.hypot(x-target.x,z-target.z)>18)return {index,reward:0};
 return {index:index+1,reward:target.reward};
}
const KEY='open-roads-progress-v1';
export function loadProgress(storage){
 const fallback={customerServed:false,money:12500,routeIndex:0};
 try{const data=JSON.parse(storage.getItem(KEY));if(!data||typeof data.customerServed!=='boolean'||!Number.isSafeInteger(data.money)||data.money<0||data.money>10000000||!Number.isInteger(data.routeIndex)||data.routeIndex<0||data.routeIndex>ROUTE.length||(!data.customerServed&&data.routeIndex!==0))return fallback;return {customerServed:data.customerServed,money:data.money,routeIndex:data.routeIndex,...(validBusiness(data.business)?{business:data.business}:{})}}catch{return fallback}
}
export function saveProgress(storage,data){try{storage.setItem(KEY,JSON.stringify(data));return true}catch{return false}}

export function directionArrow(from,heading,target){
 const angle=Math.atan2(target.x-from.x,target.z-from.z)-heading;
 const directions=['↑','↗','→','↘','↓','↙','←','↖'];
 return directions[((Math.round(angle/(Math.PI/4))%8)+8)%8];
}
