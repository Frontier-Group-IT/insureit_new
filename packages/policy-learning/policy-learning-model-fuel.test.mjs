import {strict as assert} from "node:assert";
import {proposeModelFuelFamily,resolveModelFuelEvidence as resolve} from "./policy-learning-model-fuel.mjs";

const proposal=proposeModelFuelFamily({
  make:"Fictional Motors",model:"Sample 1200 X",capacityCc:1197,
  fuel:"PETROL",yearFrom:2018,yearTo:2022
});
assert.equal(proposal.status,"candidate");
const vehicle={make:proposal.make,model:proposal.model,capacityCc:1197,manufactureYear:2020};
assert.equal(resolve(vehicle,[proposal]).reason,"uncertified_model_family");

const certified={...proposal,status:"approved",version:1,
  approval:{independentManufacturerEvidence:true,regressionCases:["valid_model","wrong_fuel"]}};
assert.equal(resolve(vehicle,[certified]).fuel,"PETROL");
assert.equal(resolve({...vehicle,printedFuel:"DIESEL"},[certified]).reason,"printed_fuel_conflicts_with_model_family");
assert.equal(resolve({...vehicle,model:"Sample 1200 Y"},[certified]).reason,"uncertified_model_family");
assert.equal(resolve({...vehicle,capacityCc:1497},[certified]).reason,"uncertified_model_family");
assert.equal(resolve({...vehicle,manufactureYear:2017},[certified]).reason,"uncertified_model_family");
assert.equal(resolve({...vehicle,manufactureYear:2023},[certified]).reason,"uncertified_model_family");
assert.equal(resolve({...vehicle,manufactureYear:undefined},[certified]).reason,"invalid_model_evidence");
assert.equal(resolve(vehicle,[certified,{...certified,version:2,fuel:"CNG"}]).reason,"conflicting_certified_model_fuels");
assert.equal(resolve({make:"Maruti",model:"Baleno Sigma 1.2",capacityCc:1197,manufactureYear:2018},[certified]).status,"review");
assert.throws(()=>proposeModelFuelFamily({make:"Fictional",model:"Sample",capacityCc:0,fuel:"PETROL",yearFrom:2018,yearTo:2020}));
assert.throws(()=>proposeModelFuelFamily({make:"Fictional",model:"Sample",capacityCc:1197,fuel:"PETROL",yearFrom:2024,yearTo:2020}));
console.log("insurer independent certified model/fuel evidence tests: PASS");
