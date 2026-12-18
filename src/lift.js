export const LIFT_HEIGHT=1.5;
export function initialLift(){return {height:0,target:0,hasVehicle:false}}
export function requestLift(lift,up){if(!lift.hasVehicle)return {ok:false,message:'पहले भरे हुए बे की कार चुनें'};return {ok:true,lift:{...lift,target:up?LIFT_HEIGHT:0}}}
export function stepLift(lift,dt){const delta=Math.max(0,dt)*.85;return {...lift,height:lift.height<lift.target?Math.min(lift.target,lift.height+delta):Math.max(lift.target,lift.height-delta)}}
export function liftReady(lift){return lift.hasVehicle&&lift.target===LIFT_HEIGHT&&lift.height>=LIFT_HEIGHT-.01}
export function liftDown(lift){return lift.target===0&&lift.height<=.01}
