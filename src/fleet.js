// Thirty files, including Indian-market-inspired, generic city and luxury cars.
// They are original designs or stand-ins, not licensed replicas of named makes.
export const VEHICLES=[
 'ind-aro_k10','ind-saffron_120','ind-vega_120','ind-breeze_150','ind-terra_150d',
 'ind-exec_sedan','ind-sport_sedan','ind-grand_tourer','ind-limo','ind-muscle','ind-supercar','ind-classic_coupe',
 'mint-blue-hatchback-car','mint-blue-pickup-truck','mint-classic-indian-sedan-car','mint-compact-suv','mint-green-off-road-4x4','mint-modern-muscle-car','mint-realistic-modern-car','mint-red-sports-car','mint-silver-city-car','mint-supercar',
 'car-sedan2-lo','car-hatch-lo','car-van-lo','car-police','concept-car',
 'street_coupe_dengo','street_minivan_pudim','rally_suv_caatinga'
];
const BASES=['civ_f1','civ_f2','civ_m1','civ_m2','civ_m3','cop_f','cop_m',
 'vinish-business-man','vinish-business-woman','vinish-casual-man','vinish-casual-woman','vinish-construction-worker','vinish-doctor','vinish-runner-woman','vinish-soldier'];
// Thirty appearances from fifteen animated base models. The second set uses
// tinted clothing and different stature, not thirty independently sculpted meshes.
export const PEOPLE=Array.from({length:30},(_,i)=>({id:i,model:BASES[i%BASES.length],tint:i<15?'#ffffff':['#c4ad94','#8ba7c1','#b8c8a8','#bda4bb','#c7a892'][i%5],height:i<15?1.75:[1.60,1.67,1.72,1.80,1.86][i%5]}));
export function variantFor(x,z,index,count){const a=Math.floor(x/500),b=Math.floor(z/500);return ((a*31+b*17+index*7)%count+count)%count}
