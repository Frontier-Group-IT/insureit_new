import {classifyUiicMotorSource} from "./uiic-source-family.mjs";
/** Original-PDF financial evidence only; never books or writes OCR. */
const val=x=>{const n=Number(String(x??"").replace(/,/g,""));return x!=null&&String(x).trim()!==""&&Number.isFinite(n)&&n>=0?n:null};
const get=(s,re)=>{const m=re.exec(s);return m?val(m[1]):null};
const eq=(a,b,t=.51)=>a!=null&&b!=null&&Math.abs(a-b)<=t;
const dt=s=>{if(!s)return null;const [d,m,y]=s.split("/").map(Number);const z=new Date(Date.UTC(y,m-1,d));return y>=2000&&y<=2100&&z.getUTCDate()===d&&z.getUTCMonth()===m-1?y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0"):null};
const dfind=(s,re)=>dt((re.exec(s)||[])[1]);
export function assessUiicMotorFinancialSource(source){
 const family=classifyUiicMotorSource(source).family;
 const t=typeof source==="string"?source.replace(/\u00a0/g," ").replace(/\r/g,""):"";
 if(!["motorcycle_liability","private_car_bundled"].includes(family))
  return {family,ok:false,checks:{supported_product:false},reviewRequired:true,autoFinalizeAllowed:false};
 const issue=dfind(t,/\bDate of Issue:\s*(\d{2}\/\d{2}\/\d{4})/i);
 const receipt=dfind(t,/\bReceipt Date:\s*(\d{2}\/\d{2}\/\d{4})/i);
 const checks={issue_receipt_evidenced:!!issue&&issue===receipt,
   printed_engine_chassis:/\bChassis Number\s+[A-Z0-9]{12,25}\b/i.test(t)&&/\bEngine\s*(?:No\.?|Number)\b/i.test(t)};
 let money,dates={issue,receipt};
 if(family==="motorcycle_liability"){
  const basic=get(t,/\bB\.\s*Basic TP\s+([\d,.]+)/i),tp=get(t,/\bTotal Liability Premium\s+([\d,.]+)/i);
  const od=get(t,/\bGross OD\(A\)\s+([\d,.]+)/i),net=get(t,/\bPremium:\s*([\d,.]+)/i);
  const cgst=get(t,/\bCGST\(9%\):\s*([\d,.]+)/i),sgst=get(t,/\bSGST\(9%\):\s*([\d,.]+)/i);
  const gross=get(t,/\bTotal\(Rounded Off\):\s*([\d,.]+)/i),stamp=get(t,/\bStamp Duty:\s*([\d,.]+)/i);
  const cpaRemoved=/Compulsory Personal Accident\s*\(CPA\)\s*cover is\s+removed/i.test(t);
  Object.assign(checks,{zero_od:od===0,tp_reconciled:basic>0&&eq(tp,basic,.02)&&eq(net,tp,.02),
   taxes_reconciled:cgst!=null&&sgst!=null&&net!=null&&eq(cgst,Math.round(net*.09),.02)&&eq(sgst,Math.round(net*.09),.02),
   gross_reconciled:eq(gross,net+cgst+sgst),stamp_separately_printed:stamp!=null,cpa_disposition_printed:cpaRemoved});
  money={od,basicTp:basic,tp,net,cgst,sgst,gross,stampDuty:stamp,cpaCharge:cpaRemoved?0:null};
 }else{
  const basicOd=get(t,/\bA\.\s*Basic\s*-\s*OD\s+([\d,.]+)/i),additions=get(t,/\bSub Total\s*\(Additions\)\s+([\d,.]+)/i);
  const od=get(t,/\bGross OD\(A\)\s+([\d,.]+)/i),basicTp=get(t,/\bB\.\s*Basic\s*-\s*TP\s+([\d,.]+)/i);
  const tp=get(t,/\bGross TP\(B\)\s+([\d,.]+)/i),cpa=get(t,/\bCompulsory PA for Owner Driver[\s\S]{0,90}?\)\s*([\d,.]+)/i);
  const paid=get(t,/\bLL to Paid Driver IMT 28\s+([\d,.]+)/i);
  const net=get(t,/\bPremium\(A\+B\)\s*([\d,.]+)/i),gst=get(t,/\bIGST\(18%\)\s*([\d,.]+)/i);
  const gross=get(t,/\bTOTAL PAYABLE PREMIUM\s*([\d,.]+)/i),stamp=get(t,/\bStamp Duty\s+([\d,.]+)/i);
  const ods=dfind(t,/\bOwn Damage From\s+[\d:]+\s+Hrs of\s+(\d{2}\/\d{2}\/\d{4})/i);
  const ode=dfind(t,/\bOwn Damage From[\s\S]{0,90}?To Midnight of\s+(\d{2}\/\d{2}\/\d{4})/i);
  const tps=dfind(t,/\bLiability From\s+[\d:]+\s+Hrs of\s+(\d{2}\/\d{2}\/\d{4})/i);
  const tpe=dfind(t,/\bLiability From[\s\S]{0,90}?To Midnight of\s+(\d{2}\/\d{2}\/\d{4})/i);
  Object.assign(checks,{separate_od_tp_intervals:!!ods&&!!ode&&!!tps&&!!tpe&&ods===tps&&ode<tpe,
    od_reconciled:basicOd!=null&&additions!=null&&eq(od,basicOd+additions),
    tp_cpa_driver_reconciled:basicTp>0&&cpa>0&&paid>0&&eq(tp,basicTp+cpa+paid,.02),
    net_reconciled:eq(net,od+tp,.02),gst_reconciled:net!=null&&eq(gst,Math.round(net*.18),.02),
    gross_reconciled:eq(gross,net+gst),stamp_separately_printed:stamp!=null});
  dates={...dates,odStart:ods,odEnd:ode,tpStart:tps,tpEnd:tpe};
  money={basicOd,additions,od,basicTp,cpa,paid,tp,net,gst,gross,stampDuty:stamp};
 }
 return {family,ok:Object.values(checks).every(Boolean),checks,financial:money,dates,reviewRequired:true,autoFinalizeAllowed:false};
}
