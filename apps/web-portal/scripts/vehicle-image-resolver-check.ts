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
const bmwResolver=buildVehicleImageResolver(
 [{id:"bmw",name:"BMW India Private Limited",display_name:"BMW India"}],[],
 [{manufacturer_id:"bmw",brand_name:"BMW"},{manufacturer_id:"bmw",brand_name:"MINI"}]);
assert.equal(bmwResolver.resolve({make:"MINI",model:"Cooper"})?.make,"MINI");
assert.equal(bmwResolver.resolve({make:"BMW",model:"X5"})?.make,"BMW");
const jlrResolver=buildVehicleImageResolver(
 [{id:"jlr",name:"Jaguar Land Rover India Limited",display_name:"Jaguar Land Rover India"}],[],
 ["Jaguar","Land Rover","Range Rover"].map(brand_name=>({manufacturer_id:"jlr",brand_name})));
assert.equal(jlrResolver.resolve({make:"Land Rover",model:"Defender"})?.make,"Land Rover");
assert.equal(jlrResolver.resolve({make:"Range Rover",model:"Evoque"})?.make,"Range Rover");
const stellantis=buildVehicleImageResolver(
 [{id:"stellantis",name:"Stellantis India Private Limited",display_name:"Stellantis India"}],[],
 ["Jeep","Citroen"].map(brand_name=>({manufacturer_id:"stellantis",brand_name})));
assert.equal(stellantis.resolve({make:"Jeep",model:"Compass"})?.make,"Jeep");
assert.equal(stellantis.resolve({make:"Citroen",model:"C3"})?.make,"Citroen");
const maruti=buildVehicleImageResolver(
 [{id:"maruti",name:"Maruti Suzuki India Limited",display_name:"Maruti Suzuki"}],[],
 [{manufacturer_id:"maruti",brand_name:"Maruti"},{manufacturer_id:"maruti",brand_name:"Maruti Suzuki"}]);
assert.equal(maruti.resolve({make:"Maruti",model:"ERTIGA"})?.make,"Maruti Suzuki");
assert.equal(maruti.resolve({make:"Maruti Suzuki",model:"ERTIGA"})?.make,"Maruti Suzuki");

console.log("Shared vehicle image resolver checks passed");
