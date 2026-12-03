import assert from "node:assert/strict";
import {buildVehicleImageResolver} from "../lib/vehicle-image-resolver";
const names=[["hc","Honda Cars India"],["hm","Honda Motorcycle & Scooter India"],["tc","Tata Motors"],["tp","Tata Motors Passenger Vehicles"],["ba","Bajaj"],["su","Suzuki Motorcycle India"]].map(([id,name])=>({id,name,display_name:name}));
const brands=[["hc","Honda"],["hm","Honda"],["tc","Tata"],["tp","Tata"]].map(([manufacturer_id,brand_name])=>({manufacturer_id,brand_name}));
const resolver=buildVehicleImageResolver(names,[],brands);
const check=(make:string,model:string,vehicle_type:string,id:string,canonical:string)=>{
 const actual=resolver.resolve({make,model,vehicle_type});
 assert.equal(actual?.manufacturerId,id);
 assert.equal(actual?.model,canonical);
};
check("Honda","CB SHINE","TWP","hm","shine");
check("Honda","SHINE","TWP","hm","shine");
check("Honda","CITY VX","PCP","hc","city");
check("Tata","NEXON","PCP","tp","nexon");
check("TATA","ACE EV","GCV","tc","ace ev");
check("Tata Motors","MAGIC EXPRESS","PCV","tc","magic express");
check("Bajaj","ACCESS 125","TWP","ba","access 125");
assert.equal(resolver.resolve({make:"Honda",model:"SHINE"}),null);
assert.equal(resolver.resolve({make:"Tata",model:""}),null);
const groupResolver=buildVehicleImageResolver(
 [{id:"savw",name:"Skoda Auto Volkswagen India Private Limited",display_name:"Skoda Auto Volkswagen India"}],
 [],
 ["Audi","Skoda","Volkswagen","Porsche"].map(brand_name=>({manufacturer_id:"savw",brand_name}))
);
for(const [make,model] of [["Audi","Q7 (2015 - ) 45 TDI PREMIUM PLUS"],["Skoda","SLAVIA"],["Volkswagen","POLO"]]){
 const identity=groupResolver.resolve({make,model,vehicle_type:"PCP"});
 assert.equal(identity?.manufacturerId,"savw");
 assert.equal(identity?.make,make,"Customer-facing brand must not be replaced with parent company");
}
assert.equal(groupResolver.resolve({make:"Skoda Auto Volkswagen India",model:"Q7",vehicle_type:"PCP"})?.make,"Skoda Auto Volkswagen India","Ambiguous legal manufacturer must not automatically become Audi");
console.log("Shared vehicle image resolver checks passed");
