import { NextRequest, NextResponse } from "next/server";
import { getCustomerWebSession } from "@/lib/customer-web";
import { loadCustomerWebVehicles, loadCustomerWebPolicies } from "@/lib/customer-web-data";
import { loadCustomerClaims } from "@/lib/customer-web-phase2-data";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"private, no-store"};
export async function GET(request:NextRequest){
  const session=await getCustomerWebSession();
  const requested=request.nextUrl.searchParams.get("account");
  const account=requested ? session.accounts.find(a=>a.id===requested) : session.accounts.find(a=>a.id===session.primary_customer_id) ?? session.accounts[0];
  if(!account)return NextResponse.json({error:"Account unavailable"},{status:403,headers});
  const q=(request.nextUrl.searchParams.get("q")||"").trim().toLowerCase();
  if(q.length<3||q.length>100)return NextResponse.json({results:[]},{headers});
  try{
    const [vehicles,policies,claims]=await Promise.all([loadCustomerWebVehicles(account.id),loadCustomerWebPolicies(account.id),loadCustomerClaims(account.id)]);
    const match=(...values:(string|null|undefined)[])=>values.some(v=>v?.toLowerCase().includes(q));
    const link=(path:string,source?:string)=>path+"?"+new URLSearchParams({account:account.id,...(source?{source}:{})});
    const results=[
      ...vehicles.filter(v=>match(v.vehicle_no,v.make,v.model)).slice(0,6).map(v=>({label:v.vehicle_no||"Unregistered vehicle",detail:[v.make,v.model].filter(Boolean).join(" ")||"Vehicle",href:link("/customer/vehicles/"+encodeURIComponent(v.id))})),
      ...policies.filter(p=>match(p.policy_no,p.vehicle_no,p.insurer_name)).slice(0,6).map(p=>({label:p.policy_no||"Policy",detail:p.insurer_name||"Insurance policy",href:link("/customer/policies/"+encodeURIComponent(p.id),p.source)})),
      ...claims.filter(c=>match(c.claim_no,c.vehicle_no,c.policy_no)).slice(0,6).map(c=>({label:c.claim_no||"Claim",detail:c.current_status,href:link("/customer/claims/"+encodeURIComponent(c.id))})),
    ];
    return NextResponse.json({results},{headers});
  }catch{return NextResponse.json({error:"Search unavailable"},{status:503,headers});}
}
