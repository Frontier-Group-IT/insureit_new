// Explicit family aliases only. Unknown descriptions remain exact, never fuzzy matched for artwork.
export const families = [
 {make:"Maruti Suzuki",model:"ertiga",aliases:["ertiga","ertica"]},
 {make:"Mahindra",model:"bolero pickup",aliases:["bolero pickup","bolero pick up","bolero pik up","bolero pikup","bolero camper","bolero maxi truck","bolero maxitruck","bolero maxx pickup","bolero maxx pik up","bolero maxx pick up","bol maxx pup","bolero maxx pup"]},
 {make:"Mahindra",model:"bolero neo",aliases:["bolero neo"]},
 {make:"Mahindra",model:"bolero",aliases:["bolero"]},
 {make:"Suzuki Motorcycle India",model:"access 125",aliases:["access 125","access125"]},
 {make:"Maruti Suzuki",model:"swift dzire",aliases:["swift dzire","dzire"]},
 {make:"Maruti Suzuki",model:"swift",aliases:["swift"]},
 {make:"Maruti Suzuki",model:"baleno",aliases:["baleno"]},
 {make:"Hyundai",model:"creta",aliases:["creta"]},
 {make:"Hyundai",model:"i20",aliases:["i20"]},
 {make:"Honda",model:"activa 125",aliases:["activa 125"]},
 {make:"Honda",model:"activa",aliases:["activa"]},
] as const;
const additionalFamilies = [
 {"make":"Mahindra","model":"scorpio classic","aliases":["scorpio classic"]},
 {"make":"Mahindra","model":"scorpio n","aliases":["scorpio n","s corpio n"]},
 {"make":"Mahindra","model":"scorpio","aliases":["scorpio","m scorpio"]},
 {"make":"Mahindra","model":"thar roxx","aliases":["thar roxx","t har roxx"]},
 {"make":"Mahindra","model":"thar","aliases":["thar"]},
 {"make":"Mahindra","model":"xuv700","aliases":["xuv700","xuv 700","x uv 700"]},
 {"make":"Mahindra","model":"xuv500","aliases":["xuv500","xuv 500"]},
 {"make":"Mahindra","model":"marazzo","aliases":["marazzo"]},
 {"make":"Mahindra","model":"xylo","aliases":["xylo"]},
 {"make":"Mahindra","model":"maxx","aliases":["maxx"]},
 {"make":"Toyota","model":"innova crysta","aliases":["innova crysta"]},
 {"make":"Toyota","model":"innova hycross","aliases":["innova hycross"]},
 {"make":"Toyota","model":"innova","aliases":["innova"]},
 {"make":"Toyota","model":"fortuner","aliases":["fortuner"]},
 {"make":"Toyota","model":"etios liva","aliases":["etios liva"]},
 {"make":"Toyota","model":"etios","aliases":["etios"]},
 {"make":"Toyota","model":"glanza","aliases":["glanza"]},
 {"make":"Toyota","model":"corolla altis","aliases":["corolla altis"]},
 {"make":"Tata","model":"ace pro","aliases":["ace pro"]},
 {"make":"Tata","model":"ace ev","aliases":["ace ev"]},
 {"make":"Tata","model":"ace gold","aliases":["ace gold"]},
 {"make":"Tata","model":"ace","aliases":["ace"]},
 {"make":"Tata","model":"intra ev","aliases":["intra ev"]},
 {"make":"Tata","model":"intra v10","aliases":["intra v10"]},
 {"make":"Tata","model":"intra v20","aliases":["intra v20"]},
 {"make":"Tata","model":"intra v30","aliases":["intra v30"]},
 {"make":"Tata","model":"intra v50","aliases":["intra v50","intra v 50"]},
 {"make":"Tata","model":"intra v70","aliases":["intra v70"]},
 {"make":"Tata","model":"magic express","aliases":["magic express"]},
 {"make":"Tata","model":"magic mantra","aliases":["magic mantra"]},
 {"make":"Tata","model":"magic","aliases":["magic"]},
 {"make":"Tata","model":"yodha","aliases":["yodha"]},
 {"make":"Tata","model":"winger","aliases":["winger"]},
 {"make":"Tata","model":"tiago","aliases":["tiago","tiagoxm"]},
 {"make":"Tata","model":"tigor","aliases":["tigor"]},
 {"make":"Tata","model":"harrier","aliases":["harrier"]},
 {"make":"Tata","model":"nexon ev","aliases":["nexon ev"]},
 {"make":"Hyundai","model":"grand i10 nios","aliases":["grand i10 nios"]},
 {"make":"Hyundai","model":"grand i10","aliases":["grand i10"]},
 {"make":"Hyundai","model":"i10","aliases":["i10"]},
 {"make":"Hyundai","model":"elite i20","aliases":["elite i20"]},
 {"make":"Hyundai","model":"exter","aliases":["exter"]},
 {"make":"Hyundai","model":"eon","aliases":["eon"]},
 {"make":"Hyundai","model":"xcent","aliases":["xcent"]},
 {"make":"Hyundai","model":"alcazar","aliases":["alcazar"]},
 {"make":"Honda","model":"sp125","aliases":["sp125","sp 125"]},
 {"make":"Honda","model":"dio","aliases":["dio"]},
 {"make":"Honda","model":"civic","aliases":["civic"]},
 {"make":"Honda","model":"brv","aliases":["brv","br v"]},
 {"make":"Honda","model":"wrv","aliases":["wrv","wr v"]},
 {"make":"Honda","model":"dream yuga","aliases":["dream yuga","drea m yuga"]},
 {"make":"Honda","model":"cd 110 dream","aliases":["cd 110 dream"]},
 {"make":"Hero","model":"destini 125","aliases":["destini 125"]},
 {"make":"Hero","model":"destini prime","aliases":["destini prime"]},
 {"make":"Hero","model":"destini 110","aliases":["destini 110"]},
 {"make":"Hero","model":"glamour","aliases":["glamour"]},
 {"make":"Hero","model":"passion plus","aliases":["passion plus"]},
 // Hero Splendor uses one intentionally shared family image across the approved models.
 {"make":"Hero","model":"splendor","aliases":["splendor","slpendor","splendor plus","spelndor plus","splendor pro","splendor ismart","super splendor"]},
 {"make":"Hero","model":"xpulse 200","aliases":["xpulse 200"]},
 {"make":"Hero","model":"xtreme 160r","aliases":["xtreme 160r"]},
 {"make":"Bajaj","model":"chetak","aliases":["chetak","cheteak","c2501","c25 01","c3001","c30 01","c3501","c35 01","c3502","c35 02","c3503","c35 03"]},
 {"make":"Bajaj","model":"platina","aliases":["platina"]},
 {"make":"Bajaj","model":"discover 125","aliases":["discover 125"]},
 {"make":"Bajaj","model":"ct 110","aliases":["ct 110"]},
 {"make":"Bajaj","model":"pulsar n160","aliases":["pulsar n160"]},
 {"make":"Bajaj","model":"pulsar 150","aliases":["pulsar 150","pulsa r 150"]},
 {"make":"Bajaj","model":"pulsar 180","aliases":["pulsar 180"]},
 {"make":"TVS","model":"jupiter","aliases":["jupiter","jupi ter"]},
 {"make":"TVS","model":"ntorq","aliases":["ntorq"]},
 {"make":"TVS","model":"sport","aliases":["sport"]},
 {"make":"TVS","model":"wego","aliases":["wego"]},
 {"make":"TVS","model":"raider","aliases":["raider","rai der"]},
 {"make":"TVS","model":"apache rtr 160","aliases":["apache rtr 160"]},
 {"make":"TVS","model":"scooty pep","aliases":["scooty pep","scooty pept"]},
 {"make":"Royal Enfield","model":"classic 350","aliases":["classic 350","classic350","classic std 350","cla ssic classic 350"]},
 {"make":"Royal Enfield","model":"bullet 350","aliases":["bullet 350"]},
 {"make":"Royal Enfield","model":"hunter 350","aliases":["hunter 350"]},
 {"make":"Royal Enfield","model":"guerrilla 450","aliases":["guerrilla 450"]},
 {"make":"Volkswagen","model":"ameo","aliases":["ameo"]},
 {"make":"Volkswagen","model":"vento","aliases":["vento"]},
 {"make":"Kia","model":"carnival","aliases":["carnival","cernival"]},
 {"make":"Kia","model":"sorento","aliases":["sorento"]},
 {"make":"MG","model":"astor","aliases":["astor","as tor","zs astor"]},
 {"make":"MG","model":"hector","aliases":["hector"]},
 {"make":"Ford","model":"ecosport","aliases":["ecosport"]},
 {"make":"Ford","model":"endeavour","aliases":["endeavour"]},
 {"make":"Ford","model":"figo aspire","aliases":["figo aspire"]},
 {"make":"Ford","model":"freestyle","aliases":["freestyle"]},
 {"make":"Euler Motors","model":"turbo ev 1000","aliases":["turbo ev 1000","urbo ev 1000"],"exactOnly":true},
 {"make":"Euler Motors","model":"storm ev","aliases":["storm ev","stormev"]},
 {"make":"Euler Motors","model":"hiload ev","aliases":["hiload ev","neo hiload ev"]},
 {"make":"JCB","model":"433","aliases":["433","433 5","433 5 433b5"]},
 {"make":"JCB","model":"455","aliases":["455","455 5n"]},
 {"make":"JCB","model":"3dx plus","aliases":["3dx plus","3 dx plus","3dx pls","backhoe loader 3dx plus","cb 3dx plus"]},
 {"make":"JCB","model":"3dx","aliases":["3dx","3 dx","backhoe loader 3dx eco"]},
 {"make":"Maruti Suzuki","model":"800","aliases":["800"]},
 {"make":"Maruti Suzuki","model":"celerio x","aliases":["celerio x"]},
 {"make":"Maruti Suzuki","model":"stingray","aliases":["stingray"]},
 {
  "make": "Maruti Suzuki",
  "model": "alto k10",
  "aliases": [
   "alto k10",
   "alto k 10",
   "alto and k10",
   "alto k10"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "alto 800",
  "aliases": [
   "alto 800",
   "alto800"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "alto",
  "aliases": [
   "alto"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "wagon r",
  "aliases": [
   "wagon r",
   "wagonr",
   "waganar",
   "new wagon r"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "celerio",
  "aliases": [
   "celerio"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "eeco",
  "aliases": [
   "eeco"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "fronx",
  "aliases": [
   "fronx"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "ignis",
  "aliases": [
   "ignis"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "s presso",
  "aliases": [
   "s presso",
   "spresso"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "xl6",
  "aliases": [
   "xl6"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "grand vitara",
  "aliases": [
   "grand vitara",
   "g vitara",
   "new grand vitara"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "brezza",
  "aliases": [
   "brezza",
   "vitara brezza",
   "new brezza"
  ]
 },
 {
  "make": "Maruti Suzuki",
  "model": "super carry",
  "aliases": [
   "super carry"
  ]
 },
 {
  "make": "Honda",
  "model": "shine",
  "aliases": [
   "shine", "cb shine"
  ]
 },
 {
  "make": "Honda",
  "model": "amaze",
  "aliases": [
   "amaze"
  ]
 },
 {
  "make": "Honda",
  "model": "elevate",
  "aliases": [
   "elevate"
  ]
 },
 {
  "make": "Honda",
  "model": "city",
  "aliases": [
   "city", "new city"
  ]
 },
 {
  "make": "Honda",
  "model": "jazz",
  "aliases": [
   "jazz"
  ]
 },
 {
  "make": "Hero",
  "model": "pleasure plus",
  "aliases": [
   "pleasure plus",
   "pleasure"
  ]
 },
 {
  "make": "Hero",
  "model": "hf deluxe",
  "aliases": [
   "hf deluxe",
   "hf delux"
  ]
 },
 {
  "make": "Hero",
  "model": "xtreme 125r",
  "aliases": [
   "xtreme 125r"
  ]
 },
 {
  "make": "Kia",
  "model": "seltos",
  "aliases": [
   "seltos"
  ]
 },
 {
  "make": "Kia",
  "model": "sonet",
  "aliases": [
   "sonet"
  ]
 },
 {
  "make": "Kia",
  "model": "carens",
  "aliases": [
   "carens"
  ]
 },
 {
  "make": "Hyundai",
  "model": "santro",
  "aliases": [
   "santro"
  ]
 },
 {
  "make": "Hyundai",
  "model": "aura",
  "aliases": [
   "aura"
  ]
 },
 {
  "make": "Hyundai",
  "model": "venue",
  "aliases": [
   "venue"
  ]
 },
 {
  "make": "Hyundai",
  "model": "verna",
  "aliases": [
   "verna"
  ]
 },
 {
  "make": "Volkswagen",
  "model": "taigun",
  "aliases": [
   "taigun",
   "taigu n"
  ]
 },
 {
  "make": "Volkswagen",
  "model": "virtus",
  "aliases": [
   "virtus"
  ]
 },
 {
  "make": "Volkswagen",
  "model": "polo",
  "aliases": [
   "polo"
  ]
 },
 {
  "make": "Volkswagen",
  "model": "tiguan",
  "aliases": [
   "tiguan",
   "tigua n"
  ]
 },
 {
  "make": "Tata",
  "model": "nexon",
  "aliases": [
   "nexon"
  ]
 },
 {
  "make": "Tata",
  "model": "punch",
  "aliases": [
   "punch"
  ]
 },
 {
  "make": "Tata",
  "model": "altroz",
  "aliases": [
   "altroz"
  ]
 },
 {
  "make": "Tata",
  "model": "safari",
  "aliases": [
   "safari"
  ]
 },
 {
  "make": "Tata",
  "model": "nano",
  "aliases": [
   "nano"
  ]
 },
 {
  "make": "Renault",
  "model": "kwid",
  "aliases": [
   "kwid"
  ]
 },
 {
  "make": "Renault",
  "model": "triber",
  "aliases": [
   "triber"
  ]
 },
 {
  "make": "Renault",
  "model": "kiger",
  "aliases": [
   "kiger"
  ]
 },
 {
  "make": "Skoda",
  "model": "kushaq",
  "aliases": [
   "kushaq"
  ]
 },
 {
  "make": "Skoda",
  "model": "kylaq",
  "aliases": [
   "kylaq"
  ]
 },
 {
  "make": "Skoda",
  "model": "slavia",
  "aliases": [
   "slavia"
  ]
 },
 {
  "make": "Skoda",
  "model": "rapid",
  "aliases": [
   "rapid"
  ]
 },
 {
  "make": "Mahindra",
  "model": "xuv300",
  "aliases": [
   "xuv300"
  ]
 }
] as const;

// Additional manufacturer-scoped, observed model identities. Model codes and
// body styles stay distinct: e.g. INTRA V10 != V30; 5532T != 5532TT;
// Euler cargo PV != FB != DV. Generic roots match exactly, never an unknown trim.
const verifiedObservedModels = [
 {make:"Tata",model:"intra",aliases:["intra"],exactOnly:true},
 {make:"BharatBenz",model:"5532tt",aliases:["5532tt","5532 tt"]},
 {make:"BharatBenz",model:"5532t",aliases:["5532t","5532 t"]},
 {make:"BharatBenz",model:"5532 trailer",aliases:["5532 trailer"]},
 {make:"BharatBenz",model:"5532",aliases:["5532"],exactOnly:true},
 {make:"BharatBenz",model:"5528tt",aliases:["5528tt","5528 tt"]},
 {make:"BharatBenz",model:"5528t",aliases:["5528t","5528 t"]},
 {make:"BharatBenz",model:"2828c",aliases:["2828c","2828 c"]},
 {make:"BharatBenz",model:"2826c",aliases:["2826c","2826 c"]},
 {make:"BharatBenz",model:"1617r",aliases:["1617r","1617 r"]},
 {make:"Euler Motors",model:"turbo ev 1000 range maxx pv",aliases:["turbo ev 1000 range maxx pv","turbo ev 1000 maxx pv"]},
 {make:"Euler Motors",model:"turbo ev 1000 range maxx dv",aliases:["turbo ev 1000 range maxx dv","turbo ev 1000 maxx dv"]},
 {make:"Euler Motors",model:"turbo ev 1000 range maxx fb",aliases:["turbo ev 1000 range maxx fb","turbo ev 1000 maxx fb"]},
 {make:"Euler Motors",model:"turbo ev 1000 city fb",aliases:["turbo ev 1000 city fb"]},
 {make:"Euler Motors",model:"turbo ev 1000",aliases:["turbo ev 1000","turbo ev 1000 null"],exactOnly:true},
 {make:"Euler Motors",model:"storm ev",aliases:["storm ev"]},
 {make:"Euler Motors",model:"hiload ev",aliases:["hiload ev"]},
 {make:"Tata",model:"signa 5532 s",aliases:["signa 5532 s"]},
 {make:"Tata",model:"signa 4832 tk",aliases:["signa 4832 tk"]},
 {make:"Tata",model:"yodha",aliases:["yodha"]},
 {make:"Ashok Leyland",model:"na5525n",aliases:["na5525n"]},
 {make:"Ashok Leyland",model:"ue5525",aliases:["ue5525"]},
] as const;
export function familyKey(value:string|null|undefined){return (value??"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();}
export function vehicleFamily(model:string|null|undefined,make?:string|null){
 const maker=familyKey(make);
 const normalizedMake=maker==="maruti"||maker==="maruti suzuki india limited"?"maruti suzuki":
  maker==="suzuki"?"suzuki motorcycle india":
  maker==="honda cars india"||maker==="honda motorcycle scooter india"?"honda":
  maker==="tata motors"||maker==="tata motors limited"||maker==="tata motors passenger vehicles"?"tata":
  maker==="hero motocorp"?"hero":
  maker==="daimler india commercial vehicles"||maker==="daimler india commercial vehicles private limited"||maker==="bharat benz"?"bharatbenz":
  maker==="euler"||maker==="euler motors private limited"?"euler motors":
  maker==="jcb india"?"jcb":
  /^bajaj(?: auto)?(?: limited| ltd)?$/.test(maker)?"bajaj":
  /^mahindra(?: and mahindra| mahindra)?(?: limited| ltd)?$/.test(maker)?"mahindra":maker;
 let key=familyKey(model);
 // Normalize only known manufacturer prefixes (even repeated prefixes).
 // Do not change the saved vehicle's raw make/model or infer its manufacturer.
 if(normalizedMake==="maruti suzuki"||!maker) key=key.replace(/^(?:maruti(?: suzuki)?\s+)+/,"").replace(/^lmv (?=swift )/,"");
 if(normalizedMake==="mahindra"||!maker) key=key.replace(/^(?:mahindra(?: and mahindra| mahindra)?(?: limited| ltd)?\s+)+/,"");
 if(normalizedMake==="tata"||!maker) key=key.replace(/^(?:tata(?: motors?| motors passenger vehicles)?\s+)+/,"");
 if(normalizedMake==="bharatbenz"||!maker) key=key.replace(/^(?:(?:daimler india commercial vehicles(?: private limited| pvt ltd)?|bharat ?benz)\s+)+/,"");
 if(normalizedMake==="euler motors"||!maker) key=key.replace(/^(?:euler(?: motors?)?\s+)+/,"");
 if(normalizedMake==="jcb"||!maker) key=key.replace(/^(?:jcb(?: india)?\s+)+/,"");
 if(normalizedMake && key.startsWith(normalizedMake+" ")) key=key.slice(normalizedMake.length+1);
 const scoped=additionalFamilies.filter(f=>!maker || familyKey(f.make)===normalizedMake);
 const old=families.filter(f=>!maker || familyKey(f.make)===normalizedMake);
 const verified=verifiedObservedModels.filter(f=>!maker || familyKey(f.make)===normalizedMake);
 const candidates=[...old,...scoped,...verified];
 const matches=candidates.flatMap(f=>f.aliases.filter(a=>
   key===a || (!("exactOnly" in f && f.exactOnly) && key.startsWith(a+" "))
 ).map(a=>({family:f,length:a.length}))).sort((a,b)=>b.length-a.length);
 return matches[0]?.family??null;
}
export function modelSearch(label:string,query:string){
 const q=familyKey(query).replace(/\bmahendra\b/g,"mahindra").replace(/\bertica\b/g,"ertiga");
 // Search an aggregated Splendor family row with any of its displayed model names.
 if(familyKey(label)==="hero splendor"&&vehicleFamily(q,"Hero")?.model==="splendor")return true;
 // Let a user search a grouped Chetak row using its observed standalone model code.
 if(/^bajaj(?: auto)? chetak$/.test(familyKey(label))&&vehicleFamily(q,"Bajaj")?.model==="chetak")return true;
 return q.split(" ").every(token=>familyKey(label).includes(token));
}
export function resolveFamilyArtwork(model:string, rows:readonly {model:string;active:boolean;path:string;variant?:string|null;year?:number|null}[],make?:string|null){
 const f=vehicleFamily(model,make);if(!f)return null;
 const eligible=rows.filter(r=>r.active&&!r.variant&&r.year==null&&vehicleFamily(r.model,f.make)?.model===f.model);
 const canonical=eligible.filter(r=>familyKey(r.model)===f.model);
 // Chetak codes can have distinct bodywork. An exact model image overrides the
 // shared Chetak artwork, but a single variant image must never become a family-wide fallback.
 if(f.make==="Bajaj"&&f.model==="chetak"){
  const specific=eligible.filter(r=>familyKey(r.model)===familyKey(model));
  if(familyKey(model)!==f.model&&specific.length===1)return specific[0].path;
  return canonical.length===1?canonical[0].path:null;
 }
 const choices=canonical.length?canonical:eligible;
 return choices.length===1?choices[0].path:null;
}
