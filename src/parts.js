// Stock-level generic parts. Scitizia components are CC0, shared by the fleet;
// engine, steering, wheel, glass and buckets are simplified original props.
const external=[
 ['air_filter','एयर फ़िल्टर'],['all_wheel_drive_conversion','AWD कन्वर्ज़न'],['anti_roll_bars','एंटी-रोल बार'],['auxiliary_lights','अतिरिक्त लाइट'],['brake_bias','ब्रेक बैलेंस'],['brake_discs_calipers','ब्रेक डिस्क और कैलिपर'],['brake_pads','ब्रेक पैड'],['camshaft','कैमशाफ्ट'],['clutch','क्लच'],['differential','डिफरेंशियल'],['driveshafts_cv_joints','ड्राइवशाफ्ट / CV जॉइंट'],['engine_control_unit','इंजन ECU'],['exhaust_header','एग्जॉस्ट हेडर'],['exhaust_system','साइलेंसर'],['flywheel','फ्लाईव्हील'],['front_bumper','फ्रंट बम्पर'],['gearbox','गियरबॉक्स'],['handbrake','हैंडब्रेक'],['intercooler','इंटरकूलर'],['mud_flaps','मड फ्लैप'],['oil_pan','ऑयल पैन'],['radiator','रेडिएटर'],['rear_wing','रियर विंग'],['roll_cage','रोल केज'],['seam_welded_shell','बॉडी शेल'],['shock_absorbers','शॉकर'],['skid_plate','स्किड प्लेट'],['springs','सस्पेंशन स्प्रिंग'],['supercharger','सुपरचार्जर'],['turbocharger','टर्बोचार्जर'],['weight_reduction_kit','वज़न कम करने की किट']
].map(([id,name])=>({id,name,price:700,model:`${id}_stock.glb`}));
const built=[['engine','इंजन',3000],['steering','स्टीयरिंग व्हील',700],['tyre','टायर और पहिया',900],['window','कार का शीशा',800],['paint','पेंट बाल्टी',400],['foam','फोम बाल्टी',250],['polish','पॉलिश बाल्टी',300],['battery','बैटरी',1000]]
 .map(([id,name,price])=>({id,name,price,model:null}));
export const PART_CATALOG=[...built,...external];
export const PART_BY_ID=Object.fromEntries(PART_CATALOG.map(p=>[p.id,p]));

// Universal workshop system: all models use the same seven simulated systems.
export const SYSTEMS={engine:'इंजन',steering:'स्टीयरिंग',tyre:'टायर / ब्रेक',window:'शीशे',shock_absorbers:'सस्पेंशन',body:'बॉडी / फ़िनिश',battery:'बैटरी'};
const groups={
 engine:['engine','air_filter','camshaft','clutch','differential','driveshafts_cv_joints','engine_control_unit','exhaust_header','exhaust_system','flywheel','gearbox','intercooler','oil_pan','radiator','supercharger','turbocharger','all_wheel_drive_conversion'],
 steering:['steering'],tyre:['tyre','brake_bias','brake_discs_calipers','brake_pads','handbrake'],window:['window'],
 shock_absorbers:['shock_absorbers','anti_roll_bars','springs'],
 body:['paint','foam','polish','auxiliary_lights','front_bumper','mud_flaps','rear_wing','roll_cage','seam_welded_shell','skid_plate','weight_reduction_kit'],battery:['battery']
};
const primary=new Set(['engine','steering','tyre','window','shock_absorbers','paint','battery']);
for(const [system,ids] of Object.entries(groups))for(const id of ids){PART_BY_ID[id].system=system;PART_BY_ID[id].restore=primary.has(id)?100:['foam','polish'].includes(id)?15:30}
export function makeSystems(condition=100){return Object.fromEntries(Object.keys(SYSTEMS).map(k=>[k,condition]))}
export function conditionFor(systems){const values=Object.keys(SYSTEMS).map(k=>systems[k]);return Math.round(values.reduce((sum,n)=>sum+n,0)/values.length)}
export function systemsFor(vehicle){return vehicle.systems||makeSystems(vehicle.condition)}
export function drivingMultipliers(systems){return {engine:.45+.55*Math.min(systems.engine,systems.battery)/100,steering:.55+.45*systems.steering/100,brakes:.55+.45*Math.min(systems.tyre,systems.shock_absorbers)/100}}
