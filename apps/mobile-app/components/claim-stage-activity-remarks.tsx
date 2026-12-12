import React,{useState} from 'react';
import {View,Text,Pressable} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
export function sharedStageRemark(rows: {details?:Record<string,unknown>|null}[],stage:string){return rows.find(row=>(row.details?.milestone_key===stage||(row.details?.milestone_key==='shared_stage_remark'&&row.details?.remark_stage===stage))&&typeof row.details?.customer_visible_remarks==='string')?.details?.customer_visible_remarks;}
export function ClaimStageActivityRemarks({stage,remarks}:{stage:string;status?:string|null;remarks?:unknown}) {
  const [open,setOpen]=useState(false);
  const value=typeof remarks==='string'?remarks.trim():'';
  if(stage==='spot_intimation'||!value)return null;
  return <View style={{marginVertical:8,borderWidth:1,borderColor:'#DDE4EE',borderRadius:12,padding:8,backgroundColor:'white'}}><Pressable accessibilityRole="button" accessibilityState={{expanded:open}} accessibilityLabel={open?'Collapse remarks':'Expand remarks'} onPress={()=>setOpen(v=>!v)} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:10}}><Text style={{fontSize:12,fontWeight:'600',color:'#17365D'}}>Remarks</Text><MaterialCommunityIcons name={open?'chevron-up':'chevron-down'} size={20} color="#17365D"/></Pressable>{open?<Text style={{padding:10,color:'#17365D',fontSize:12}}>{value}</Text>:null}</View>;
}
