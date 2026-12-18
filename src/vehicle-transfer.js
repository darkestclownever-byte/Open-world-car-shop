// Move the *same* vehicle object into the workshop, preserving its exterior pose.
export function transferVehicle(vehicle,platform){
 if(!vehicle?.parent||!platform)throw new Error('Vehicle and platform are required');
 const snapshot={vehicle,parent:vehicle.parent,position:vehicle.position.clone(),quaternion:vehicle.quaternion.clone(),scale:vehicle.scale.clone(),visible:vehicle.visible};
 platform.add(vehicle);vehicle.position.set(0,.2,0);vehicle.quaternion.identity();vehicle.scale.copy(snapshot.scale);vehicle.visible=true;return snapshot;
}
export function restoreVehicle(snapshot){
 if(!snapshot)return;const {vehicle,parent,position,quaternion,scale,visible}=snapshot;parent.add(vehicle);vehicle.position.copy(position);vehicle.quaternion.copy(quaternion);vehicle.scale.copy(scale);vehicle.visible=visible;vehicle.updateMatrixWorld(true);
}
export function exteriorPosition(snapshot,vehicle){return snapshot?.vehicle===vehicle?snapshot.position:vehicle.position}
