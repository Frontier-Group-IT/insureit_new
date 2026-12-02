import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const css=readFileSync("app/customer/(protected)/customer-theme.css","utf8");
const scope='.customer-compact[data-customer-theme="dark"]';
const added=css.slice(css.indexOf("/* Semantic compatibility for customer detail screens"));
assert.ok(added.startsWith("/* Semantic compatibility"));
const tokens=Object.fromEntries([...css.matchAll(/(--customer-dark-[a-z-]+):\s*(#[\da-f]{6})\b/gi)].map(m=>[m[1],m[2]]));
const luminance=hex=>{const v=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return v[0]*0.2126+v[1]*0.7152+v[2]*0.0722;};
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
for(const fg of ["text","muted","link","accent"])for(const bg of ["surface","inset","tint"])assert.ok(contrast(tokens["--customer-dark-"+fg],tokens["--customer-dark-"+bg])>=4.5,fg+" / "+bg);
for(const status of ["success","warning","danger"])assert.ok(contrast(tokens["--customer-dark-"+status],tokens["--customer-dark-"+status+"-bg"])>=4.5,status);
for(const [fg,bg] of [["#09183f","#ffffff"],["#526783","#ffffff"],["#1c244a","#f4f1ff"],["#7540d9","#f4f1ff"],["#505777","#f4f1ff"],["#572d00","#ffaf36"]])assert.ok(contrast(fg,bg)>=4.5,fg+" / "+bg);
for(const [color,token] of [["17365F","text"],["244264","text"],["5C7190","muted"],["1D355A","text"],["72839D","muted"],["1B3150","text"],["445670","muted"],["18345C","text"],["536781","muted"],["174A87","link"],["0A2145","text"]]){
 const rules=[...added.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
 assert.ok(rules.some(([,selector,body])=>selector.includes(scope)&&selector.includes('text-[#'+color+']')&&body.includes('color:var(--customer-dark-'+token+')')),color);
}
for(const selector of ["select option","::placeholder","::file-selector-button","customer-claim-motion-active a","customer-claim-motion-completed","customer-motion-home-hero h1","customer-echallan-hero h1","main table th"])assert.ok(added.includes(selector),selector);
for(const [,selector] of added.matchAll(/([^{}]+)\{([^{}]+)\}/g))assert.ok(selector.includes(scope),"Every new rule must be customer-dark scoped");
console.log("Customer dark theme palette contrast and scoped selector regressions passed.");
