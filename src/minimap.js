// North-up view, 400 metres across: 200 metres either side of the player.
export const MINIMAP_SPAN=400;
export function minimapPoint(point,center,size=160){const scale=size/MINIMAP_SPAN;return {x:size/2+(point.x-center.x)*scale,y:size/2+(point.z-center.z)*scale}}
export function minimapMarker(point,center,size=160,padding=8){
 const p=minimapPoint(point,center,size),dx=p.x-size/2,dy=p.y-size/2,limit=size/2-padding,scale=Math.min(1,limit/Math.max(Math.abs(dx),Math.abs(dy)));
 return {x:size/2+dx*scale,y:size/2+dy*scale,offscreen:scale<1};
}
