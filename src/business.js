import {PART_BY_ID,SYSTEMS,makeSystems,conditionFor,systemsFor} from './parts.js';
import {validParking,releaseVehicle} from './parking.js';
// Prototype dealership economy. All purchases and sales are atomic.
export const LISTINGS={junk:{name:'Junk Hatchback',price:2500,value:6500,condition:30,model:'car-hatch-lo'},market:{name:'Market Sedan',price:5500,value:7200,condition:85,model:'car-sedan2-lo'},auction:{name:'Auction Coupe',price:6500,value:8500,condition:75,model:'street_coupe_dengo'}};
export const PROPERTIES={garage2:{name:'दूसरा गैरेज',price:7500},garage3:{name:'हाईवे गैरेज',price:18000},home1:{name:'छोटा घर • 1 पार्किंग',price:4500},home2:{name:'फैमिली होम • 2 पार्किंग',price:14000},home3:{name:'लग्ज़री विला • 4 पार्किंग',price:35000}};
export const GARAGE_CENTER={x:0,z:-8},GARAGE_RADIUS=33;
export function isAtGarage(car){return !car.location||Math.hypot(car.location.x-GARAGE_CENTER.x,car.location.z-GARAGE_CENTER.z)<=GARAGE_RADIUS}
export function validLocation(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isFinite(p.heading)&&Math.abs(p.x)<7490&&Math.abs(p.z)<7490}
export function initialBusiness(){return {inventory:[],parts:0,garageLevel:1,properties:[],nextId:1,damage:0}}
const validSystems=c=>!c.systems||(Object.keys(c.systems).length===Object.keys(SYSTEMS).length&&Object.keys(SYSTEMS).every(k=>Number.isInteger(c.systems[k])&&c.systems[k]>=0&&c.systems[k]<=100)&&conditionFor(c.systems)===c.condition);
const validInstalled=c=>!c.installed||(typeof c.installed==='object'&&!Array.isArray(c.installed)&&Object.entries(c.installed).every(([k,v])=>Object.hasOwn(PART_BY_ID,k)&&v===true));
const validVehicle=c=>c&&Number.isInteger(c.condition)&&c.condition>=0&&c.condition<=100&&validSystems(c)&&validInstalled(c);
export function vehicleState(s,id='personal'){return s.vehicles?.[id]||{condition:id==='personal'?100-s.damage:100}}
export function ensureVehicle(s,id='personal'){s.vehicles??={};return s.vehicles[id]??=(id==='personal'?{condition:100-s.damage}:{condition:100})}
const garageCenters=s=>[{x:0,z:-8},...(s.properties.includes('garage2')?[{x:-205,z:-195}]:[]),...(s.properties.includes('garage3')?[{x:205,z:-195}]:[])];
export function carInGarage(s,position){return !!position&&garageCenters(s).some(p=>Math.hypot(p.x-position.x,p.z-position.z)<=GARAGE_RADIUS)}
export function sameWorkshop(s,car,person){return !!car&&!!person&&garageCenters(s).some(p=>Math.hypot(p.x-car.x,p.z-car.z)<=GARAGE_RADIUS&&Math.hypot(p.x-person.x,p.z-person.z)<=GARAGE_RADIUS)}
export function applyImpact(s,target,amount){const v=target.stockId!=null?s.inventory.find(c=>c.id===target.stockId):ensureVehicle(s,target.vehicleId);if(!v)return false;v.systems={...systemsFor(v)};for(const [key,mult] of Object.entries({engine:1,steering:.6,tyre:.5,window:1.4,shock_absorbers:.7,body:1.2,battery:.4}))v.systems[key]=Math.max(0,v.systems[key]-Math.max(1,Math.round(amount*mult)));v.condition=conditionFor(v.systems);if(target.vehicleId==='personal')s.damage=100-v.condition;return true}
export function validBusiness(s){return s&&Array.isArray(s.inventory)&&s.inventory.length<=50&&s.inventory.every(c=>c&&Number.isSafeInteger(c.id)&&c.id>0&&Object.hasOwn(LISTINGS,c.type)&&Number.isInteger(c.condition)&&c.condition>=0&&c.condition<=100&&validSystems(c)&&validInstalled(c)&&(!c.location||validLocation(c.location)))&&new Set(s.inventory.map(c=>c.id)).size===s.inventory.length&&Number.isInteger(s.parts)&&s.parts>=0&&s.parts<=999&&Number.isInteger(s.garageLevel)&&s.garageLevel>=1&&s.garageLevel<=3&&Array.isArray(s.properties)&&s.properties.every(p=>Object.hasOwn(PROPERTIES,p))&&new Set(s.properties).size===s.properties.length&&Number.isSafeInteger(s.nextId)&&s.nextId>s.inventory.reduce((m,c)=>Math.max(m,c.id),0)&&(!s.supplies||(typeof s.supplies==='object'&&!Array.isArray(s.supplies)&&Object.entries(s.supplies).every(([k,v])=>Object.hasOwn(PART_BY_ID,k)&&Number.isInteger(v)&&v>=0&&v<=999)))&&(!s.vehicles||(typeof s.vehicles==='object'&&!Array.isArray(s.vehicles)&&Object.keys(s.vehicles).length<=1000&&Object.entries(s.vehicles).every(([id,c])=>/^(personal|borrowed-[1-9][0-9]*)$/.test(id)&&validVehicle(c))))&&(!s.nextVehicleId||(Number.isSafeInteger(s.nextVehicleId)&&s.nextVehicleId>=1))&&validParking(s)&&Number.isInteger(s.damage)&&s.damage>=0&&s.damage<=100}
export function capacity(s){return 2+(s.garageLevel-1)*2+s.properties.filter(p=>p.startsWith('garage')).length*2}
export function transact(state,money,action){
 if(!validBusiness(state)||!Number.isSafeInteger(money)||money<0)return {ok:false,message:'अमान्य स्थिति'};
 const next=structuredClone(state);let amount=money,message='';
 const pay=n=>{if(amount<n)return false;amount-=n;return true};
 if(action.type==='buy'){
  const offer=LISTINGS[action.source];if(!offer)return {ok:false,message:'कार उपलब्ध नहीं'};
  if(!validLocation(action.location))return {ok:false,message:'साइट पर सुरक्षित पार्किंग नहीं मिली'};
  if(next.inventory.length>=capacity(next))return {ok:false,message:'पार्किंग भरी है • गैरेज अपग्रेड करें'};
  if(action.source==='auction'&&action.bid!==7000)return {ok:false,message:'₹7,000 की बोली प्रतिद्वंद्वी से ज़्यादा है'};
  const price=action.source==='auction'?action.bid:offer.price;if(!pay(price))return {ok:false,message:'पर्याप्त पैसे नहीं हैं'};
  next.inventory.push({id:next.nextId++,type:action.source,condition:offer.condition,location:{...action.location}});message=`${offer.name} साइट पर खड़ी है; इसे गैरेज लाएँ`;
 }else if(action.type==='position'){const car=next.inventory.find(c=>c.id===action.id);if(!car||!validLocation(action.location))return {ok:false,message:'कार नहीं मिली'};car.location={...action.location};message='कार की जगह सेव हुई';
 }else if(action.type==='supply'){const part=PART_BY_ID[action.id];if(!part)return {ok:false,message:'पार्ट उपलब्ध नहीं'};next.supplies??={};if((next.supplies[action.id]||0)>=999)return {ok:false,message:'इस पार्ट का स्टॉक भरा है'};if(!pay(part.price))return {ok:false,message:'पर्याप्त पैसे नहीं हैं'};next.supplies[action.id]=(next.supplies[action.id]||0)+1;message=`${part.name} स्टॉक में रखा`;
 }else if(action.type==='install'){
  const part=PART_BY_ID[action.part];if(!part||!part.system)return {ok:false,message:'पार्ट उपलब्ध नहीं'};
  const isStock=action.id!=null,vehicle=isStock?next.inventory.find(c=>c.id===action.id):next.vehicles?.[action.vehicleId];
  if(!vehicle)return {ok:false,message:'कार नहीं मिली'};
  const position=isStock?vehicle.location:action.location;if(!sameWorkshop(next,position,action.workshop))return {ok:false,message:'कार अपनी गैरेज पार्किंग में लाएँ'};
  if(!(next.supplies?.[action.part]>0))return {ok:false,message:'यह पार्ट स्टॉक में नहीं है • लैपटॉप से ऑर्डर करें'};
  next.supplies[action.part]--;vehicle.systems={...systemsFor(vehicle)};vehicle.systems[part.system]=Math.min(100,vehicle.systems[part.system]+part.restore);vehicle.condition=conditionFor(vehicle.systems);vehicle.installed??={};vehicle.installed[action.part]=true;
  if(!isStock&&action.vehicleId==='personal')next.damage=100-vehicle.condition;message=`${part.name} लगाया • ${SYSTEMS[part.system]} ${vehicle.systems[part.system]}%`;
 }else if(action.type==='part'){
  if(!pay(500))return {ok:false,message:'पार्ट के लिए ₹500 चाहिए'};next.parts++;message='पार्ट मिल गया • गैरेज में लगाएँ';
 }else if(action.type==='repair'){
  const car=next.inventory.find(c=>c.id===action.id);if(!car)return {ok:false,message:'कार नहीं मिली'};if(!sameWorkshop(next,car.location||GARAGE_CENTER,action.workshop))return {ok:false,message:'कार पहले गैरेज पार्किंग में लाएँ'};if(car.condition===100)return {ok:false,message:'कार पहले से ठीक है'};if(!next.parts)return {ok:false,message:'पहले लैपटॉप से पार्ट ऑर्डर करें'};next.parts--;car.condition=100;car.systems=makeSystems(100);message='कार ठीक हो गई';
 }else if(action.type==='sell'){
  const index=next.inventory.findIndex(c=>c.id===action.id);if(index<0)return {ok:false,message:'कार नहीं मिली'};const c=next.inventory[index];if(c.location&&!carInGarage(next,c.location))return {ok:false,message:'कार पहले गैरेज पार्किंग में लाएँ'};const value=Math.round(LISTINGS[c.type].value*(.3+.7*c.condition/100)/50)*50;releaseVehicle(next,`stock-${c.id}`);next.inventory.splice(index,1);amount+=value;message=`कार ₹${value} में बिकी`;
 }else if(action.type==='property'){
  const prop=PROPERTIES[action.id];if(!prop||next.properties.includes(action.id))return {ok:false,message:'संपत्ति उपलब्ध नहीं'};if(!pay(prop.price))return {ok:false,message:'पर्याप्त पैसे नहीं हैं'};next.properties.push(action.id);message=`${prop.name} खरीदा`;
 }else if(action.type==='upgrade'){
  if(next.garageLevel>=3)return {ok:false,message:'अधिकतम स्तर'};const price=next.garageLevel*3500;if(!pay(price))return {ok:false,message:'अपग्रेड के लिए पर्याप्त पैसे नहीं हैं'};next.garageLevel++;message=`गैरेज लेवल ${next.garageLevel} खुला`;
 }else if(action.type==='repairPlayer'){
  const v=next.vehicles?.[action.vehicleId||'personal'];if(!v)return {ok:false,message:'कार नहीं मिली'};if(!sameWorkshop(next,action.location,action.workshop))return {ok:false,message:'कार अपनी गैरेज पार्किंग में लाएँ'};if(v.condition===100)return {ok:false,message:'आपकी कार ठीक है'};if(!next.parts)return {ok:false,message:'पहले लैपटॉप से रिपेयर किट ऑर्डर करें'};next.parts--;v.condition=100;v.systems=makeSystems(100);if((action.vehicleId||'personal')==='personal')next.damage=0;message='कार ठीक हो गई';
 }else return {ok:false,message:'अमान्य काम'};
 return {ok:true,state:next,money:amount,message};
}
export function collisionEffect(speed){const impact=Math.abs(speed);return {damage:impact<2?0:Math.min(25,Math.max(1,Math.round(impact*.7))),rebound:impact<2?0:-Math.sign(speed)*Math.min(impact*.22,4),shake:Math.min(.7,impact*.045)}}
