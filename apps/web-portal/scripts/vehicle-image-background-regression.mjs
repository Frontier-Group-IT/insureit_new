import assert from "node:assert/strict";
import fs from "node:fs";
import sharp from "sharp";
import {removeWhiteVehicleBackground} from "../lib/vehicle-image-background.ts";

const W=160,H=100;
const studio=async (shade,box=true,alpha=false)=>{
 const p=Buffer.alloc(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=(y*W+x)*4,car=box&&x>=35&&x<125&&y>=30&&y<70;
  p[i]=p[i+1]=p[i+2]=car?45:shade;
  p[i+3]=alpha&&!car?0:255;
 }
 return sharp(p,{raw:{width:W,height:H,channels:4}}).webp({lossless:true}).toBuffer();
};
for(const shade of [255,238,225]){
 const result=await removeWhiteVehicleBackground(await studio(shade));
 assert.equal(result.changed,true,"Neutral studio background "+shade+" should be removed");
 const out=await sharp(result.data).ensureAlpha().raw().toBuffer();
 assert.equal(out[(0*W+0)*4+3],0,"Outer background transparent");
 assert.equal(out[(50*W+80)*4+3],255,"Vehicle-like foreground preserved");
}
const already=await removeWhiteVehicleBackground(await studio(255,true,true));
assert.equal(already.changed,false);
assert.match(already.reason,/transparency/);
const photo=await sharp({create:{width:W,height:H,channels:3,background:{r:120,g:180,b:220}}}).webp().toBuffer();
const skipped=await removeWhiteVehicleBackground(photo);
assert.equal(skipped.changed,false);
assert.match(skipped.reason,/neutral studio/);
const root=new URL("../",import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),"utf8");
const api=read("app/api/master-data/vehicle-images/background-cleanup/route.ts");
const ui=read("app/master-data/vehicle-images/register.tsx");
assert(api.includes('requireCapability("manage_master_data","edit")'));
assert(api.includes('body.mode==="preview"'));
assert(api.indexOf('body.mode==="preview"')<api.indexOf('storage.from("vehicle-images").upload('),"Preview never uploads");
assert(api.includes('.eq("version",body.version)')&&api.includes('.eq("is_active",true)'),"Apply uses optimistic version checks");
assert(ui.includes("Preview cleanup")&&ui.includes("Apply cleaned image")&&ui.includes("Original vehicle image"));
assert(ui.includes("cleanupReasons")&&ui.includes("Why images were skipped"));
assert(ui.includes("Original image preserved."));
console.log("Background cleanup neutral-matte safety and preview contract regression passed");
