import {createServer} from "node:http";
import {createHash} from "node:crypto";
const PORT=5678,PATH="/webhook/insureit-agent-a-http-canary-v1";
const TAG="insureit_http_canary_v1";
const SECRET=process.env.LOCAL_CANARY_SECRET;
if(!SECRET||SECRET.length<32)throw Error("local_test_secret_missing");
createServer(async(req,res)=>{
 const send=(code,v)=>{res.writeHead(code,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(v));};
 if(req.url!==PATH||req.method!=="POST")return send(404,{error:"not_found"});
 if(req.headers["x-insureit-policy-intake-secret"]!==SECRET)return send(401,{error:"not_authorized"});
 let chunks=[],size=0;for await(const data of req){size+=data.length;if(size>512)return send(413,{error:"too_large"});chunks.push(data);}
 const bytes=Buffer.concat(chunks);let v;try{v=JSON.parse(bytes.toString("utf8"));}catch{return send(400,{error:"bad_json"});}
 if(Object.keys(v).sort().join(",")!=="kind,request_id,test_only,value"
   ||v.kind!==TAG||v.test_only!==true||v.value!=="synthetic-echo"
   ||!/^[0-9a-f-]{36}$/.test(v.request_id))
 return send(422,{error:"synthetic_echo_only"});
 // Emulates a LAST-NODE echo response; contains NO n8n workflow, DB or policy calls.
 const latency=Number(req.headers["x-canary-test-delay-ms"]??"0");
 if(!Number.isInteger(latency)||latency<0||latency>1800)return send(422,{error:"invalid_test_delay"});
 if(latency)await new Promise(ok=>setTimeout(ok,latency));
 return send(200,{kind:TAG,request_id:v.request_id,test_only:true,
  payload_sha256:createHash("sha256").update(bytes).digest("hex"),completed:true});
}).listen(PORT,"0.0.0.0");
