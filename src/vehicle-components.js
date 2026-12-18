import {PART_BY_ID} from './parts.js';
import {partVisual} from './part-visual.js';

// Exported vehicle assets vary: only take independently named meshes/groups.
// The generic replacement remains identical across vehicles.
const patterns={engine:[/^engine$/i],steering:[/^InteriorSteeringWheel01$/i,/^steering[_ ]?wheel$/i],tyre:[/^wheel_LF$/i,/^WheelFrontL$/i,/^Wheel_FR$/i],window:[/^BodyDoorLWindow$/i,/^Front side door glass$/i],shock_absorbers:[/^shock[_ -]?absorber/i],battery:[/^battery$/i],body:[/^front[_ -]?bumper$/i]};
const offsets={engine:[0,1.3,1.25],steering:[-.48,1.35,-.1],tyre:[1.08,.58,1.3],window:[0,1.55,.25],shock_absorbers:[1.1,.85,-1],body:[0,1.5,-1.35],battery:[-.55,1.3,1.25]};
export function installedSystems(installed){const systems={};for(const id of Object.keys(installed||{})){const p=PART_BY_ID[id];if(p)systems[p.system]=id}return systems}
export function findNativeComponent(vehicle,system){let found=null;for(const pattern of patterns[system]||[]){vehicle.traverse(o=>{if(!found&&o!==vehicle&&!o.userData.serviceSystem&&pattern.test(o.name))found=o});if(found)return found}return null}
export function findReplacement(vehicle,system){return vehicle.children.find(o=>o.userData.serviceSystem===system)||null}
export function syncVehicleComponents(vehicle,installed){
 const systems=installedSystems(installed);for(const [system,id] of Object.entries(systems)){
  const native=findNativeComponent(vehicle,system);if(native){native.visible=false;native.userData.serviceHidden=true}
  const old=findReplacement(vehicle,system);if(old?.userData.servicePartId===id)continue;if(old)vehicle.remove(old);
  const piece=partVisual(id,.65);piece.name=`shared-${system}`;piece.userData.serviceSystem=system;piece.userData.servicePartId=id;piece.position.set(...offsets[system]);vehicle.add(piece);
 }
}
export function componentForWork(vehicle,system,id){
 const existing=findReplacement(vehicle,system)||findNativeComponent(vehicle,system);if(existing&&existing.visible)return {node:existing,temporary:false};
 const node=partVisual(id,.65);node.position.set(...(offsets[system]||offsets.engine));vehicle.add(node);return {node,temporary:true};
}
export function detachComponent(component,room){const node=component.node;node.updateWorldMatrix(true,true);room.updateWorldMatrix(true,false);const snapshot={...component,parent:node.parent,position:node.position.clone(),quaternion:node.quaternion.clone(),scale:node.scale.clone(),visible:node.visible};room.attach(node);return snapshot}
export function restoreComponent(snapshot){if(!snapshot)return;const {node,parent,position,quaternion,scale,visible,temporary}=snapshot;if(temporary){node.removeFromParent();return}parent.add(node);node.position.copy(position);node.quaternion.copy(quaternion);node.scale.copy(scale);node.visible=visible;node.updateMatrixWorld(true)}
