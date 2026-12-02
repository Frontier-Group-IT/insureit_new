/** Synthetic text-only Magma private-car policy fixture. Never use real identifiers here. */
export function mockMagmaPrivateCar({kia=false,wrongFuel=false}={}){
 const maker=kia?'KIA INDIA PRIVATE LIMITED':'RENAULT';
 const model=kia?'KIA INDIA PRIVATE LIMITED SELTOS G1.5 IMT HTK PLUS':'TRIBER RXE MT';
 const spec=kia?'1497.00 5 0':'999 7 0';
 const year=kia?'11/2021':'2022';
 const reg=kia?'UP14EX4176':'HR30Z0885';
 const tax=kia?'IGST @ 18% 2,791.26':'CGST @ 9% 651.87\nSGST @ 9% 651.87';
 const premium=kia
  ?'Basic - OD 6,030.99\nKey Replacement 499.00\nLoss Of Personal Belongings 250.00\nBasic Roadside Assistance 51.00\nDepreciation Re-imbursement 3,850.00\nConsumables 910.00\nSub Total 11,590.99\nTotal Own Damage Premium(A) 11,591.00'
  :'Basic - OD 2,680.40\nBasic Roadside Assistance 51.00\nDepreciation Re-imbursement 2,100.00\nConsumables 756.00\nSub Total 5,587.40\nLess:\nNo claim bonus 35% 938.14\nSub-Total Deductions 938.14\nTotal Own Damage Premium(A) 4,649.00';
 const tp=kia?'3,416.00':'2,094.00',cpa='450.00',liability=kia?'3,916.00':'2,594.00',net=kia?'15,507.00':'7,243.00',gross=kia?'18,298.00':'8,547.00';
 const fuel=wrongFuel?' DIESEL':'';
 return [
  'Magma General Insurance Limited',
  'PRIVATE CAR PACKAGE POLICY',
  'Policy No P0123456789/4101/654321',
  'Name of Insured MR SAMPLE CUSTOMER',
  'Period of Insurance 27/11/2026 TO 26/11/2027',
  'Vehicle Make/Model '+maker+' / '+model,
  'RTO '+(kia?'GHAZIABAD, UTTAR PRADESH':'PALWAL'),
  'Vehicle Registration No. '+reg,
  'Engine No. E123456789',
  'Chassis No. CHASSIS123456789',
  'INSURED MOTOR VEHICLE DETAILS AND PREMIUM COMPUTATION',
  'Engine No. Chassis No. Make / Model / Type of Body',
  year+' E123456789 CHASSIS123456789',
  maker+' '+model,
  spec,
  'IDV (INSURED\'S DECLARED VALUE)',
  'Bi-Fuel kit(LPG/CNG) Other accessories Total Value',
  (kia?'700000':'420000')+' 0 0 0 / 0 0 '+(kia?'700000':'420000'),
  'OWN DAMAGE(A)',
  premium,
  'LIABILITY(B)',
  'Basic - TP '+tp,
  'PA Owner Driver -SI Rs.1500000 '+cpa,
  'LL to Paid Driver IMT 28 50.00',
  'Total Liability Premium(B) '+liability,
  'Total Package Premium(A+B) '+net,
  tax,
  'TOTAL '+gross,
  'Date of Issue : 20/11/2026',
  fuel
 ].join('\n');
}
