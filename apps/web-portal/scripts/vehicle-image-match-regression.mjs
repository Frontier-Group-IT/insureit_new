import assert from "node:assert/strict";
import { resolveVehicleImage } from "../lib/vehicle-image-match.ts";
import { getStaticVehicleBrandLogo } from "../lib/vehicle-brand-logo.ts";
const base = {manufacturerId:"make-a",model:"Ertiga",active:true,path:"general.webp"};
const variant = {...base,variant:"ZXI",path:"variant.webp"};
const year = {...base,year:2024,path:"year.webp"};
const exact = {...variant,year:2024,path:"exact.webp"};
const rows = [base,variant,year,exact,{...exact,active:false,path:"inactive.webp"}];
assert.equal(resolveVehicleImage({manufacturerId:"make-a",model:" ERTIGA ",variant:"zxi",year:2024},rows),"exact.webp");
assert.equal(resolveVehicleImage({manufacturerId:"make-a",model:"Ertiga",variant:"zxi",year:2023},rows),"variant.webp");
assert.equal(resolveVehicleImage({manufacturerId:"make-a",model:"Ertiga",year:2024},rows),"year.webp");
assert.equal(resolveVehicleImage({manufacturerId:"make-a",model:"Ertiga"},rows),"general.webp");
assert.equal(resolveVehicleImage({manufacturerId:"make-b",model:"Ertiga"},rows),null);
assert.equal(resolveVehicleImage({manufacturerId:"make-a",model:"Ertig"},rows),null);
assert.equal(resolveVehicleImage({manufacturerId:"make-a",model:"Ertiga"},[base,{...base,path:"duplicate.webp"}]),null);
assert.equal(resolveVehicleImage({manufacturerId:"make-a",model:"Ertiga"},[{...base,active:false}]),null);
assert.equal(getStaticVehicleBrandLogo("Audi"),"/assets/vehicle-brands/audi.svg");
assert.equal(getStaticVehicleBrandLogo("Skoda Auto Volkswagen India"),null,"Do not choose a sibling brand logo from legal company name");
console.log("Vehicle image matching regression passed.");

import {readFileSync} from "node:fs";
const source=(path)=>readFileSync(new URL(path,import.meta.url),"utf8");
assert.equal(resolveVehicleImage({manufacturerId:"make-a",model:"Ertiga ZXI"},rows),null);
assert.equal(resolveVehicleImage({manufacturerId:"make-a",model:"Ertiga",year:2024},[variant]),null);
const customer=source("../app/api/customer/vehicle-image/route.ts");
assert.ok(customer.includes('.select("make,model,year,vehicle_type")'),"Use vehicle type from authorized vehicle record");
assert.ok(customer.includes("const {admin,resolve}=await loadVehicleImageCatalog()"));
assert.ok(customer.includes("const identity=resolve(vehicle)"),"Share category-aware catalog resolver");
assert.ok(customer.includes("if(!identity)return missing()"),"Ambiguous identities must fail closed");
assert.ok(customer.includes("const {manufacturerId:id,family}=identity"));
assert.ok(customer.includes('.eq("manufacturer_id",id)') && customer.includes('.eq("is_active",true)'));
assert.ok(customer.includes(")),family.make)"),"Use verified family brand for matching");
assert.ok(!customer.includes("manufacturerId(family?.make??vehicle.make)"),"Do not bypass shared resolution");
assert.ok(customer.includes("resolveCustomerWebScope(accountId)")&&customer.includes('.eq("customer_id",accountId).eq("id",vehicleId)'));
assert.ok(customer.indexOf("resolveCustomerWebScope(accountId)")<customer.indexOf("await loadVehicleImageCatalog()"));
assert.ok(customer.includes('getAuthenticatedProfile(token)') && customer.includes('auth.profile.role!=="customer"'));
assert.ok(customer.includes('supabase.rpc("get_accessible_customer_contexts")') && customer.includes('row.customer_id===accountId'));
assert.ok(customer.indexOf('contexts.data.some')<customer.indexOf('await loadVehicleImageCatalog()'));
const upload=source("../app/api/master-data/vehicle-images/route.ts");
assert.equal((upload.match(/requireCapability\("manage_master_data","edit"\)/g)||[]).length,2);
assert.ok(upload.includes('.eq("version",existing.data.version)')&&upload.includes('.eq("version",body.version)'));
assert.ok(upload.includes("Images apply to all years")&&upload.includes("limitInputPixels:1080000"));
console.log("Vehicle image source access and lifecycle contracts passed.");

import {vehicleFamily,familyKey,modelSearch,resolveFamilyArtwork} from "../lib/vehicle-image-family.ts";
for(const model of ["ERTIGA VXI","Ertiga ZXI PLUS","ERTICA CNG"])assert.equal(vehicleFamily(model)?.model,"ertiga");
assert.equal(vehicleFamily("BOLERO PICK UP FB")?.model,"bolero pickup");
assert.equal(vehicleFamily("BOLERO NEO N10")?.model,"bolero neo");
assert.equal(vehicleFamily("BOLERO SLX")?.model,"bolero");
assert.equal(vehicleFamily("SWIFT DZIRE VDI")?.model,"swift dzire");
assert.equal(vehicleFamily("ACCESS 125 DISC ALOYWHL L2 BS6")?.model,"access 125");
assert.equal(vehicleFamily("UNKNOWN CAR"),null);
assert.ok(modelSearch("Mahindra Bolero Pickup","mahendra pickup"));
assert.ok(modelSearch("Maruti Suzuki Ertiga","ertica"));
const oldImage={model:"access 125 disc",active:true,path:"old.webp"};
assert.equal(resolveFamilyArtwork("access 125 drum",[oldImage]),"old.webp");
assert.equal(resolveFamilyArtwork("access 125 drum",[oldImage,{...oldImage,path:"other.webp"}]),null);
assert.equal(resolveFamilyArtwork("access 125 drum",[oldImage,{...oldImage,model:"access 125",path:"base.webp"}]),"base.webp");
const picker=source("../app/master-data/vehicle-images/model-picker.tsx");
for(const token of ["createPortal","document.body","rect.bottom+4","zIndex:10000","backgroundColor:\"#fff\"","self-center","rotate-180","panel.current?.contains","pointerdown","ArrowDown","Escape","modelSearch","setQuery","aria-autocomplete"])assert.ok(picker.includes(token),token);
console.log("Base-model and searchable picker regressions passed.");

import {buildVehicleImageRegister} from "../lib/vehicle-image-register.ts";
const model=(name)=>({manufacturerId:"a",make:"Make",model:name,type:"",count:1,years:[]});
const mapping={id:"1",manufacturer_id:"a",model_key:"ertiga vxi",variant_key:null,model_year:null,version:"v",is_active:true};
const register=buildVehicleImageRegister([model("swift"),model("ertiga")],[mapping],{a:"Make"},vehicleFamily,familyKey);
assert.equal(register.length,2);
assert.equal(register[0].model,"ertiga");
assert.equal(register[0].preview.id,"1");
assert.equal(register[1].status,"pending");
assert.equal(buildVehicleImageRegister([model("ertiga")],[mapping,{...mapping,id:"2",model_key:"ertiga zxi"}],{},vehicleFamily,familyKey)[0].status,"review");

const sharedGroupModels=[
 {...model("Q7 (2015 - ) 45 TDI PREMIUM PLUS"),make:"Audi"},
 {...model("POLO"),make:"Volkswagen"},
 {...model("SLAVIA"),make:"Skoda"},
];
const sharedGroupImages=[
 {...mapping,id:"audi-q7",model_key:"q7 (2015 - ) 45 tdi premium plus"},
 {...mapping,id:"vw-polo",model_key:"polo"},
];
const sharedGroup=buildVehicleImageRegister(sharedGroupModels,sharedGroupImages,{a:"Skoda Auto Volkswagen India"},vehicleFamily,familyKey);
assert.equal(sharedGroup.length,3,"One legal manufacturer must not merge Audi, Volkswagen, and Skoda models");
assert.equal(sharedGroup.find(r=>r.make==="Audi")?.preview?.id,"audi-q7");
assert.equal(sharedGroup.find(r=>r.make==="Volkswagen")?.preview?.id,"vw-polo");
assert.equal(sharedGroup.find(r=>r.make==="Skoda")?.status,"pending");
assert(sharedGroup.every(r=>r.make!=="Skoda Auto Volkswagen India"),"Observed consumer brands must appear in master rows");
const overlapping=buildVehicleImageRegister([
 {...model("MODEL X"),make:"Brand One"},
 {...model("MODEL X"),make:"Brand Two"},
],[{...mapping,id:"shared-image",model_key:"MODEL X"}],{a:"Parent Ltd"},vehicleFamily,familyKey);
assert.equal(overlapping.filter(r=>r.preview).length,0,"Ambiguous cross-brand image must never be assigned to either brand");
assert(overlapping.some(r=>r.status==="review"),"Ambiguous image must be held for review");

const registerSource=source("../app/master-data/vehicle-images/register.tsx");
for(const token of ["modelSearch","aria-autocomplete","uploadVehicleImage","method:\"PATCH\"","NORMAL_PAGE_SIZE=25","pageNumbers","aria-current","Vehicle Image Register","Action"])assert.ok(registerSource.includes(token),token);
console.log("Full vehicle image register regressions passed.");

assert.ok(registerSource.includes("const pageSize=useFullscreenPageSize(NORMAL_PAGE_SIZE)"));
assert.ok(registerSource.includes("Math.ceil(filtered.length/pageSize)"));
assert.ok(registerSource.includes("filtered.slice((current-1)*pageSize,current*pageSize)"));
assert.ok(registerSource.includes("Math.min(current*pageSize,filtered.length)"));
assert.ok(!registerSource.includes("setSize"));
assert.ok(registerSource.includes("localeCompare"));

const registerPage=source("../app/master-data/vehicle-images/page.tsx");
assert.ok(!registerPage.includes("VehicleImageUpload"));
assert.ok(registerPage.includes("unmatched={catalog.unmatched}"));
assert.equal((registerPage.match(/<Card>/g)||[]).length,1);
const compactHeader=registerSource.slice(registerSource.indexOf('data-testid="vehicle-image-register-header"'),registerSource.indexOf("{message&&"));
assert.ok(compactHeader.indexOf("Vehicle Image Register")<compactHeader.indexOf("Search make or model"));
assert.ok(compactHeader.indexOf("Search make or model")<compactHeader.indexOf('aria-label="Image status filters"'));
assert.ok(compactHeader.includes("{counts[f]})</button>)}</div></div>"));
assert.ok(compactHeader.includes("Unmatched vehicle records: {unmatched}"));
console.log("Compact vehicle image register header contracts passed.");

for(const [description,expected] of [["ALTO LXI","alto"],["ALTO 800(2012 - 2019) LXI","alto 800"],["MARUTI/ALTO 800/LXI-Hatch Back","alto 800"],["Maruti Suzuki,Alto & K10 Vxi","alto k10"],["MARUTI / ALTO K10 / L XI","alto k10"],["WAGON R VXI","wagon r"],["LMV SWIFT VXI","swift"]]) assert.equal(vehicleFamily(description,"Maruti Suzuki")?.model,expected);
assert.equal(vehicleFamily("ALTO LXI","Honda"),null);
assert.equal(resolveFamilyArtwork("ALTO LXI",[{model:"alto",active:true,path:"alto.webp"}],"Maruti Suzuki"),"alto.webp");
assert.equal(resolveFamilyArtwork("ALTO K10 LXI",[{model:"alto",active:true,path:"alto.webp"}],"Maruti Suzuki"),null);
assert.equal(resolveFamilyArtwork("ALTO 800 LXI",[{model:"alto",active:true,path:"alto.webp"}],"Maruti Suzuki"),null);
const altoMapping={...mapping,model_key:"alto"};
const altoRows=buildVehicleImageRegister([model("alto"),model("alto 800"),model("alto k10")],[altoMapping],{a:"Make"},vehicleFamily,familyKey);
assert.equal(altoRows.find(r=>r.model==="alto").status,"uploaded");
assert.equal(altoRows.find(r=>r.model==="alto 800").status,"pending");
assert.equal(altoRows.find(r=>r.model==="alto k10").status,"pending");

import {vehicleArtworkBounds} from "../lib/vehicle-artwork-bounds.ts";
const pixels=(w,h,box,transparent=false)=>{const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,inside=box&&x>=box[0]&&x<box[2]&&y>=box[1]&&y<box[3];data[i]=data[i+1]=data[i+2]=inside?40:255;data[i+3]=inside||!transparent?255:0;}return data;};
for(const [w,h,box,transparent] of [[200,200,[40,70,160,130],false],[200,200,[75,30,125,170],true],[320,160,[40,40,280,120],false]]){const b=vehicleArtworkBounds(pixels(w,h,box,transparent),w,h);assert.ok(b);assert.ok(b.left<=box[0]&&b.top<=box[1]&&b.left+b.width>=box[2]&&b.top+b.height>=box[3]);assert.ok(b.width*b.height<w*h);}
assert.equal(vehicleArtworkBounds(pixels(100,100,null),100,100),null);
assert.equal(vehicleArtworkBounds(pixels(100,100,[0,0,100,100]),100,100),null);
assert.ok(source("../app/customer/(protected)/home/page.tsx").includes("<FittedVehicleArtwork src={artwork[vehicle.id] ??"));
assert.ok(registerSource.includes("<FittedVehicleArtwork"),"Master preview uses shared display-only fitting");
assert.ok(source("../components/customer-portal/fitted-vehicle-artwork.tsx").includes('loading={eager?"eager":"lazy"} decoding="async"'),"Shared preview retains lazy asynchronous decoding");

for(const make of ["Mahindra","MAHINDRA & MAHINDRA LIMITED"]) { assert.equal(vehicleFamily("BOL MAXX PUP CITY 3000 LX D",make)?.model,"bolero pickup"); assert.equal(resolveFamilyArtwork("BOL MAXX PUP CITY 3000 LX D",[{model:"bolero pickup",active:true,path:"pickup.webp"},{model:"maxx",active:true,path:"maxx.webp"}],make),"pickup.webp"); }

for(const [description,expected] of [["SCORPIO & CLASSIC S","scorpio classic"],["SCORPIO CLASSIC / S MT 7STR","scorpio classic"],["Mahindra & Mahindra,Scorpio & Classic S11","scorpio classic"],["SCORPIO N/Z8 D MT","scorpio n"],["MAHINDRA & MAHINDRA/S CORPIO N/Z6 DIESEL MT 2WD 7 STR","scorpio n"],["SCORPIO S5 BSVI","scorpio"]]) for(const make of ["Mahindra","MAHINDRA & MAHINDRA LIMITED"]) assert.equal(vehicleFamily(description,make)?.model,expected);
assert.equal(vehicleFamily("SCORPIO CLASSIC S","Honda"),null);
assert.equal(resolveFamilyArtwork("SCORPIO CLASSIC S11",[{model:"scorpio classic s",active:true,path:"classic.webp"},{model:"scorpio n",active:true,path:"n.webp"}],"Mahindra"),"classic.webp");
assert.equal(resolveFamilyArtwork("SCORPIO CLASSIC S11",[{model:"scorpio n",active:true,path:"n.webp"}],"Mahindra"),null);
for(const [make,description,expected] of [["Toyota","INNOVA CRYSTA GX PLUS","innova crysta"],["Tata","Tata Motors / ACE GOLD PETROL S CLB BSVI","ace gold"],["Hyundai","GRAND I10 NIOS SPORTZ","grand i10 nios"],["Bajaj","CHETAK / C3502","chetak"],["TVS","JUPITER ZX","jupiter"],["Royal Enfield","CLASSIC STD 350 EFI","classic 350"]]) assert.equal(vehicleFamily(description,make)?.model,expected);

// Verify actual register cardinality, not merely the image lookup alias.
const scorpioVariants=["Scorpio & Classic S","Scorpio Classic S MT 7STR","Scorpio Classic S11","Scorpio N","Scorpio N/Z8 D MT","Scorpio N Z6"];
const scorpioModels=scorpioVariants.map(name=>({...model(name),make:"Mahindra"}));
const scorpioMappings=[{...mapping,model_key:"scorpio classic s11"},{...mapping,id:"2",model_key:"scorpio n z6"}];
const scorpioRegister=buildVehicleImageRegister(scorpioModels,scorpioMappings,{a:"Mahindra"},vehicleFamily,familyKey);
assert.deepEqual(scorpioRegister.map(r=>[r.model,r.count,r.status]),[["scorpio classic",3,"uploaded"],["scorpio n",3,"uploaded"]]);
assert.equal(scorpioRegister[0].mappings.length,1);
assert.equal(scorpioRegister[1].mappings.length,1);
const conflictScorpio=buildVehicleImageRegister(scorpioModels,[...scorpioMappings,{...mapping,id:"3",model_key:"scorpio classic s"}],{a:"Mahindra"},vehicleFamily,familyKey);
assert.equal(conflictScorpio.length,2);assert.equal(conflictScorpio[0].status,"review");assert.equal(conflictScorpio[0].mappings.length,2);
const legacyScorpio=buildVehicleImageRegister([],scorpioMappings,{a:"Mahindra"},vehicleFamily,familyKey);
assert.deepEqual(legacyScorpio.map(r=>r.model),["scorpio classic","scorpio n"]);
assert.equal(legacyScorpio.every(r=>r.uploadable),true,"Known historical model identities support reupload");
assert.equal(vehicleFamily("Mahindra & Mahindra,Scorpio & Classic S11")?.model,"scorpio classic");

// Reference-style delete confirmation: no deletion before explicit confirmation.
assert.ok(!registerSource.includes("window.confirm("));
for(const token of ['role="alertdialog"','deleteDialog.current?.showModal()','onClick={()=>requestDelete(row)}','onClick={cancelDelete}','onClick={confirmDelete}','bg-[#4130AE]','bg-[#F7F4EB]','Vehicle and policy records will remain unchanged.'])assert.ok(registerSource.includes(token),token);
assert.ok(registerSource.includes("cancelDelete();void remove(row)"));
assert.ok(registerSource.includes("if(!editable||!deleteTarget||locked.current||disabled)return;"));
assert.ok(registerSource.includes("for(const mapping of row.mappings)"));
assert.ok(registerSource.includes('JSON.stringify({id:mapping.id,version:mapping.version})'));

// Chetak model-code families share a canonical image, with safe per-model overrides.
for(const make of ["Bajaj","Bajaj Auto","Bajaj Auto Limited"]){
 for(const modelName of ["CHETAK 3503","C3503","CHETAK / C3503","C35 03","CHETAK 3502","C3502","C2501","CHETAK / C3001","C3001"]){
  assert.equal(vehicleFamily(modelName,make)?.model,"chetak",modelName+" should be Chetak under "+make);
 }
}
assert.equal(vehicleFamily("C3503","Hero"),null);
assert.equal(vehicleFamily("C35030","Bajaj"),null);
assert.equal(vehicleFamily("PLATINA 110","Bajaj")?.model,"platina");
const chetakImage=[{model:"chetak",active:true,path:"family.webp"},{model:"c3503",active:true,path:"3503.webp"}];
assert.equal(resolveFamilyArtwork("C3503",chetakImage,"Bajaj"),"3503.webp");
assert.equal(resolveFamilyArtwork("CHETAK 3502",chetakImage,"Bajaj"),"family.webp");
assert.equal(resolveFamilyArtwork("C3502",[{model:"c3503",active:true,path:"3503.webp"}],"Bajaj"),null);
assert.equal(resolveFamilyArtwork("C3503",[{model:"c3503",active:true,path:"3503.webp"}],"Bajaj"),"3503.webp");
assert.equal(resolveFamilyArtwork("C3503",[{model:"chetak",active:true,path:"first.webp"},{model:"chetak",active:true,path:"second.webp"}],"Bajaj"),null);
const cModels=["CHETAK 3503","C3503","CHETAK / C3503","C3502","C2501"].map(name=>({...model(name),make:"Bajaj",model:name,count:2}));
const canonicalChetakMapping={...mapping,id:"chetak",model_key:"chetak"};
const groupedChetak=buildVehicleImageRegister(cModels,[canonicalChetakMapping],{a:"Bajaj Auto"},vehicleFamily,familyKey);
assert.equal(groupedChetak.length,1);
assert.equal(groupedChetak[0].model,"chetak");
assert.equal(groupedChetak[0].count,10);
assert.equal(groupedChetak[0].status,"uploaded");
const variantOnlyChetak=buildVehicleImageRegister(cModels,[{...mapping,id:"variant",model_key:"c3503"}],{a:"Bajaj Auto"},vehicleFamily,familyKey);
assert.equal(variantOnlyChetak.length,1);
assert.equal(variantOnlyChetak[0].status,"review");
assert.equal(variantOnlyChetak[0].preview,null);
const customerHome=source("../lib/customer-home-vehicle-artwork.ts");
assert.ok(customerHome.includes("sourceModel:v.model")&&customerHome.includes("resolveFamilyArtwork(v.sourceModel??v.model,familyMappings,v.family?.make)"));
console.log("Bajaj Chetak one-family artwork and specific-override regressions passed.");

assert.ok(modelSearch("Bajaj Chetak","C3503"));
assert.ok(modelSearch("Bajaj Auto Chetak","C35 02"));
assert.ok(!modelSearch("Hero Splendor","C3503"));
assert.ok(registerSource.includes("Vehicle Count ↓")&&registerSource.includes('row.count.toLocaleString("en-IN")'));
assert.ok(registerSource.includes("b.count-a.count"),"Most common observed model families must be shown first");

// Approved Hero Splendor common-artwork family (same upload for the five register rows).
for(const name of ["SPLENDOR","SPLENDOR ISMART","SPLENDOR PLUS","SPLENDOR PRO","SUPER SPLENDOR","SPLENDOR PLUS SPL+ I3S DRSC FI","SUPER SPLENDOR & STANDARD","SPLENDOR+ (SELFDRUM-CAST","spelndor plus"]){
 assert.equal(vehicleFamily(name,"Hero")?.model,"splendor",name);
}
assert.equal(vehicleFamily("SUPER SPLENDOR","Honda"),null);
assert.equal(vehicleFamily("HF DELUXE","Hero")?.model,"hf deluxe");
assert.ok(modelSearch("Hero SPLENDOR","Super Splendor"));
assert.ok(modelSearch("Hero SPLENDOR","Splendor Plus"));
const heroModel=(name,count)=>({manufacturerId:"hero-id",make:"Hero",model:name,type:"TWP",count,years:[]});
const heroData=[heroModel("SPLENDOR",1),heroModel("SPLENDOR ISMART",1),heroModel("SPLENDOR PLUS",123),heroModel("SPLENDOR PRO",1),heroModel("SUPER SPLENDOR",4)];
const heroBase={id:"hero-pic",manufacturer_id:"hero-id",model_key:"splendor",variant_key:null,model_year:null,version:"v",is_active:true};
const shared=buildVehicleImageRegister(heroData,[heroBase],{"hero-id":"Hero"},vehicleFamily,familyKey);
assert.equal(shared.length,1,"Splendor family should have one upload row");
assert.equal(shared[0].count,130,"Counts from all five names should aggregate");
assert.equal(shared[0].status,"uploaded");
for(const name of ["SPLENDOR","SPLENDOR ISMART","SPLENDOR PLUS","SPLENDOR PRO","SUPER SPLENDOR"]){
 assert.equal(resolveFamilyArtwork(name,[{model:"splendor",active:true,path:"hero-splendor.webp"}],"Hero"),"hero-splendor.webp");
}
assert.equal(resolveFamilyArtwork("SPLENDOR PLUS",[{model:"splendor",active:true,path:"a.webp"},{model:"splendor",active:true,path:"b.webp"}],"Hero"),null,"Ambiguous shared images must fail closed");
console.log("Hero Splendor family consolidation and shared image tests passed.");

const uploadRoute=source("../app/api/master-data/vehicle-images/route.ts");
assert.ok(!uploadRoute.includes("removeWhiteVehicleBackground"),"Uploaded backgrounds must remain unchanged");
assert.ok(uploadRoute.includes("data=output.data")&&uploadRoute.includes("upsert:false"),"Preserve optimized artwork and immutable storage");
for(const token of ["Clean uploaded white backgrounds","Preview cleanup","Stop after current image","Apply cleaned image"])assert.ok(!registerSource.includes(token),token+" must be removed");

// Production-observed models: use model + variant grouping, never whole-make grouping.
const observedModelCases=[
 ["Tata","INTRA", "intra"],
 ["Tata Motors","Tata Motors TATA INTRA","intra"],
 ["Tata","INTRA V30 NON AC BS6","intra v30"],
 ["Tata","TATA INTRA V30 TRUCK","intra v30"],
 ["Tata","INTRA V10","intra v10"],
 ["Tata","INTRA V50","intra v50"],
 ["Tata","INTRA EV","intra ev"],
 ["BharatBenz","5532T - 4X2 BSVI","5532t"],
 ["Daimler India Commercial Vehicles","BHARATBENZ 5532TT 4X2 BSVI-14","5532tt"],
 ["Daimler India Commercial Vehicles","DAIMLER INDIA COMMERCIAL VEHICLES PVT LTD BHARATBENZ 5532TT 4X2 BSVI","5532tt"],
 ["Bharat Benz","5532 TRAILER","5532 trailer"],
 ["Euler Motors","TURBO EV 1000 - RANGE MAXX_PV null","turbo ev 1000 range maxx pv"],
 ["Euler Motors","TURBO EV 1000 RANGE MAXX_DV null","turbo ev 1000 range maxx dv"],
 ["Euler Motors","TURBO EV 1000 - RANGE MAXX_FB null","turbo ev 1000 range maxx fb"],
 ["Euler Motors","TURBO EV 1000 null","turbo ev 1000"],
 ["JCB","JCB 3DX PLUS 2WD BACKHOE LOADER","3dx plus"],
 ["Maruti","SWIFT VXI","swift"],
 ["Suzuki","ACCESS 125 DISC ALOYWHL L2 BS6","access 125"],
 ["Honda Cars India","AMAZE 1.2 VX CVT","amaze"],
 ["Hero MotoCorp","HF DELUXE SELF CAST WHEEL","hf deluxe"],
 ["Ashok Leyland","NA5525N/34 TT CC","na5525n"]
];
for(const [make,desc,expected] of observedModelCases){
 assert.equal(vehicleFamily(desc,make)?.model,expected,make+" / "+desc);
}
for(const [make,desc] of [
 ["Tata","INTRA V90"],["BharatBenz","5532TX"],["Euler Motors","TURBO EV 1000 RANGE MAXX UNKNOWN"],
 ["Honda","SWIFT VXI"],["Ammann","ACCESS 125 DISC"],["Tata","5532 TRAILER"]
]) assert.equal(vehicleFamily(desc,make),null,"Do not guess unknown/cross-manufacturer model: "+make+" / "+desc);
const observed=(make,modelName,count=1)=>({manufacturerId:"verified-maker-id",make,model:modelName,type:"GCV",count,years:[]});
const intraRows=buildVehicleImageRegister([
 observed("Tata","TATA INTRA V30 TRUCK",5),observed("Tata","INTRA V30 NON AC BS6",3),
 observed("Tata","INTRA V10",3),observed("Tata","INTRA",3),
 observed("Tata","Tata Motors TATA INTRA",2),observed("Tata","INTRA EV",2)
],[],{},vehicleFamily,familyKey);
assert.deepEqual(intraRows.map(r=>[r.model,r.count]).sort((a,b)=>a[0].localeCompare(b[0])),[
 ["intra",5],["intra ev",2],["intra v10",3],["intra v30",8]
]);
const commercial=buildVehicleImageRegister([
 observed("Daimler India Commercial Vehicles","BHARATBENZ 5532TT 4X2 BSVI",5),
 observed("Daimler India Commercial Vehicles","BHARATBENZ 5532TT 4X2 BSVI-14",42),
 observed("Daimler India Commercial Vehicles","BHARATBENZ 5532T 4X2 BSVI",16)
],[],{},vehicleFamily,familyKey);
assert.deepEqual(commercial.map(r=>[r.model,r.count]),[["5532t",16],["5532tt",47]]);
const euler=buildVehicleImageRegister([
 observed("Euler Motors","TURBO EV 1000 RANGE MAXX_PV null",43),
 observed("Euler Motors","TURBO EV 1000 RANGE MAXX_DV null",11),
 observed("Euler Motors","TURBO EV 1000 RANGE MAXX_FB null",17),
 observed("Euler Motors","TURBO EV 1000 null",12)
],[],{},vehicleFamily,familyKey);
assert.deepEqual(euler.map(r=>[r.model,r.count]).sort((a,b)=>a[0].localeCompare(b[0])),[
 ["turbo ev 1000",12],["turbo ev 1000 range maxx dv",11],
 ["turbo ev 1000 range maxx fb",17],["turbo ev 1000 range maxx pv",43]
]);
console.log("Verified model-only grouping and cross-manufacturer/variant isolation passed.");

// A user-selected canonical mapping resolves competing legacy images without removing them.
for(const [model,legacy] of [["civic",["civic / 1.8 sm t","civic 1.8 zx cvt (i-vtec)"]],["dream yuga",["honda/drea m yuga/selfdrumalloy","honda/dream yuga/cb 110 me"]]]){
 const models=[observed("Honda",model,2)];
 const mappings=legacy.map((model_key,i)=>({id:"legacy-"+i,manufacturer_id:"verified-maker-id",model_key,variant_key:null,model_year:null,version:"v",is_active:true}));
 const build=(images)=>buildVehicleImageRegister(models,images,{"verified-maker-id":"Honda"},vehicleFamily,familyKey)[0];
 assert.equal(build(mappings).status,"review");
 assert.match(build(mappings).reviewReason,/Multiple competing/);
 const canonical={...mappings[0],id:"default",model_key:model};
 const resolved=build([...mappings,canonical]);
 assert.equal(resolved.status,"uploaded");assert.equal(resolved.preview.id,"default");assert.equal(resolved.mappings.length,3);
}
assert.ok(!registerSource.includes("Set as default image")&&!registerSource.includes("Resolve image"));
assert.ok(registerSource.includes("row.reviewReason"),"Ambiguous mappings remain visible for diagnostic review");

 // Image-only deletion preserves observed and historical model identities.
const historical={...mapping,id:"historical",model_key:"retained historical model"};
const live={...mapping,id:"live",model_key:"swift"};
const buildRetained=(images)=>buildVehicleImageRegister([model("swift")],images,{a:"Make"},vehicleFamily,familyKey);
const beforeDelete=buildRetained([historical,live]);
const afterDelete=buildRetained([{...historical,is_active:false},{...live,is_active:false}]);
assert.deepEqual(afterDelete.map(r=>[r.key,r.count]),beforeDelete.map(r=>[r.key,r.count]),"Image deletion cannot remove a model or change observed counts");
assert.equal(afterDelete.length,2);
assert.ok(afterDelete.every(r=>r.status==="pending"&&r.preview===null&&r.mappings.length===0&&r.uploadable));
const reuploaded=buildRetained([{...historical,is_active:false},{...live,is_active:false},{...historical,id:"new-image"}]);
assert.equal(reuploaded.length,2);
assert.equal(reuploaded.find(r=>r.model===historical.model_key).preview.id,"new-image");
assert.equal(reuploaded.find(r=>r.model===historical.model_key).mappings.length,1);
const unknown=buildVehicleImageRegister([],[{...historical,is_active:false}],{},vehicleFamily,familyKey);
assert.equal(unknown.length,1);assert.equal(unknown[0].uploadable,false);
assert.ok(!registerPage.includes('.eq("is_active",true)'),"Register loads historical identities");
assert.ok(uploadRoute.includes("buildVehicleImageRegister")&&uploadRoute.includes("r.uploadable"),"Upload validates against the same retained catalogue");
assert.ok(uploadRoute.includes('.select("storage_path").eq("id",id).eq("is_active",true)'),"Inactive image GET must fail");
const patch=uploadRoute.slice(uploadRoute.indexOf("export async function PATCH"));
assert.ok(patch.includes('.from("vehicle_image_master").update({is_active:false'));
assert.ok(!patch.includes('.from("vehicles")')&&!patch.includes('.from("policies")')&&!patch.includes('.delete('),"Delete only deactivates artwork");
assert.ok(registerSource.includes('{row.mappings.length>0&&<button type="button" title="Delete image"'));
console.log("Historical model recovery, image-only deletion and reupload regressions passed.");

// Native detail hero: opt-in fitting retains account checks and original asset fallback.
const nativeDetail=source("../../mobile-app/app/customer/vehicle-detail.tsx");
const nativeArtwork=source("../../mobile-app/components/customer-vehicle-artwork.tsx");
const nativeShell=source("../../mobile-app/components/ui.tsx");
assert.ok(nativeDetail.indexOf("<View style={styles.heroTop}>")<nativeDetail.indexOf("<View style={[styles.vehicleImageShell"));
assert.ok(nativeDetail.includes("fitHero style={styles.vehicleImage}"));
assert.ok(nativeDetail.includes("marginHorizontal: -14")&&nativeDetail.includes("borderRadius: 0"));
assert.ok(nativeDetail.includes("width: '100%', height: '100%'"));
assert.ok(nativeShell.includes("connectedVehicleHero ? 58"));
assert.ok(nativeArtwork.includes("&fit=hero")&&nativeArtwork.includes('resizeMode="contain"'));
assert.ok(customer.includes('params.get("fit")==="hero"')&&customer.includes("vehicleArtworkBounds")&&customer.includes("output: ArrayBuffer=original"));

// Customer artwork failures recover through the existing account-scoped API, never a public bucket.
const recoverableArtwork=source("../components/customer-portal/fitted-vehicle-artwork.tsx");
assert.ok(recoverableArtwork.includes("const limit=retryable?2:0")&&recoverableArtwork.includes("clearTimeout(timer.current)"));
assert.ok(recoverableArtwork.includes("props.fallback")&&recoverableArtwork.includes("props.recoverySrc!"));
for(const file of ["../app/customer/(protected)/home/page.tsx","../app/customer/(protected)/vehicles/customer-vehicles-register.tsx","../app/customer/(protected)/vehicles/[id]/page.tsx"]){const pageSource=source(file);assert.ok(pageSource.includes("recoverySrc={")&&pageSource.includes("/api/customer/vehicle-image?account=")&&pageSource.includes("fallback={"),file+" must recover and render fallback");}
