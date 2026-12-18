import {CHUNK_SIZE,roadCross,WORLD_HALF} from './world-data.js';
const LENGTH=CHUNK_SIZE*4;
const clampRow=n=>Math.max(-14,Math.min(13,n));
export function trafficRouteFor(x,z,index){
 const bx=Math.floor(x/CHUNK_SIZE),bz=Math.floor(z/CHUNK_SIZE);
 const offsets=[[-1,0],[0,-1],[0,0],[-1,-1],[-1,0],[0,-1],[0,0],[-1,-1]];
 const [dx,dz]=offsets[index%offsets.length];return {cx:clampRow(bx+dx),cz:clampRow(bz+dz),reverse:index>=4};
}
function smooth(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
export function routePosition(route,distance){
 let d=((distance%LENGTH)+LENGTH)%LENGTH;if(route.reverse)d=(LENGTH-d)%LENGTH;
 const segment=Math.min(3,Math.floor(d/CHUNK_SIZE)),u=d-segment*CHUNK_SIZE,baseX=route.cx*CHUNK_SIZE,baseZ=route.cz*CHUNK_SIZE;
 const side=2.4*smooth(Math.min(u,CHUNK_SIZE-u)/14);let x,z;
 if(segment===0){x=baseX+u;z=roadCross(x,route.cz,'x')+side}
 else if(segment===1){z=baseZ+u;x=roadCross(z,route.cx+1,'z')-side}
 else if(segment===2){x=baseX+CHUNK_SIZE-u;z=roadCross(x,route.cz+1,'x')-side}
 else{z=baseZ+CHUNK_SIZE-u;x=roadCross(z,route.cx,'z')+side}
 return {x:Math.max(-WORLD_HALF+5,Math.min(WORLD_HALF-5,x)),z:Math.max(-WORLD_HALF+5,Math.min(WORLD_HALF-5,z))};
}
export function routePose(route,distance){const p=routePosition(route,distance),ahead=routePosition(route,distance+.4);return {...p,heading:Math.atan2(ahead.x-p.x,ahead.z-p.z)}}
