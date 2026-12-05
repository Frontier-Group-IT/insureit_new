import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { supabase } from '@/lib/supabase';
import { usePartnerSession } from '@/providers/partner-session-provider';
import { usePartnerBiometricLock } from '@/providers/partner-biometric-lock-provider';

type Sentiment='negative'|'positive';
const options=[{value:'negative',label:'Needs improvement',icon:'emoticon-sad-outline',color:'#BC7739',bg:'#FFF3E5'},{value:'positive',label:'Love it!',icon:'heart-outline',color:'#198A69',bg:'#E7F6EF'}] as const;
export function PartnerFeedback(){
  const session=usePartnerSession();
  const lock=usePartnerBiometricLock();
  const focused=useIsFocused();
  const id=session.context?.identity.auth_user_id;
  const key=id?'insureit.partner.feedback.reminder.'+id:null;
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [notice,setNotice]=useState('');
  const pending=useRef(false);
  useEffect(()=>{setOpen(false);setMessage('');setNotice('');},[id]);
  useEffect(()=>{
    if(!key||!focused||session.status!=='ready'||!lock.ready||lock.locked)return;
    let active=true;
    void AsyncStorage.getItem(key).then(async due=>{
      if(active&&due&&Number(due)<=Date.now()){
        await AsyncStorage.removeItem(key);
        if(active){setMessage('');setOpen(true);}
      }
    }).catch(()=>undefined);
    return()=>{active=false;};
  },[key,focused,session.status,lock.ready,lock.locked]);
  async function submit(sentiment:Sentiment){
    if(pending.current||!id||!key||session.status!=='ready'||lock.locked)return;
    pending.current=true;setBusy(true);setMessage('');
    try{
      const {data,error:authError}=await supabase.auth.getUser();
      if(authError||data.user?.id!==id)throw new Error('Session unavailable');
      const {error}=await supabase.from('partner_app_feedback').insert({auth_user_id:id,sentiment,app_version:'0.2.0'});
      if(error)throw error;
      await AsyncStorage.removeItem(key).catch(()=>undefined);
      setOpen(false);setNotice('Thank you for your feedback.');
    }catch{setMessage('Feedback could not be submitted. Please try again.');}
    finally{pending.current=false;setBusy(false);}
  }
  async function remind(){
    if(pending.current||!key)return;
    pending.current=true;setBusy(true);setMessage('');
    try{await AsyncStorage.setItem(key,String(Date.now()+7*86400000));setOpen(false);}
    catch{setMessage('Could not save the reminder. Please try again.');}
    finally{pending.current=false;setBusy(false);}
  }
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Feedback" disabled={!id||session.status!=='ready'||!lock.ready||lock.locked} onPress={()=>{setMessage('');setNotice('');setOpen(true);}} style={styles.row}>
      <View style={styles.rowIcon}><MaterialCommunityIcons name="message-text-outline" size={23} color="#071D49"/></View>
      <View style={styles.rowCopy}><Text style={styles.rowTitle}>Feedback</Text><Text style={styles.rowSubtitle}>Tell us about your experience</Text></View>
      <Ionicons name="chevron-forward" size={21} color="#9BACBE"/>
    </Pressable>
    {notice?<Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>:null}
    <Modal visible={open&&focused&&lock.ready&&!lock.locked&&session.status==='ready'} transparent animationType="fade" onRequestClose={()=>{if(!busy)setOpen(false);}}>
      <View style={styles.backdrop}><View accessibilityViewIsModal style={styles.card}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close feedback" disabled={busy} onPress={()=>setOpen(false)} style={styles.close}><Ionicons name="close" size={27} color="#283B50"/></Pressable>
        <View style={styles.heroIcon}><MaterialCommunityIcons name="message-text-outline" size={32} color="#1A5596"/></View>
        <Text style={styles.title}>How was your experience?</Text>
        <Text style={styles.subtitle}>Your feedback helps us improve INSUREIT.</Text>
        <View style={styles.choices}>{options.map(option=><Pressable key={option.value} accessibilityRole="button" accessibilityLabel={option.label} disabled={busy} onPress={()=>void submit(option.value)} style={({pressed})=>[styles.choice,(busy||pressed)&&styles.dim]}>
          <View style={[styles.choiceIcon,{backgroundColor:option.bg}]}><MaterialCommunityIcons name={option.icon} size={30} color={option.color}/></View><Text style={styles.choiceLabel}>{option.label}</Text>
        </Pressable>)}</View>
        {busy?<Text accessibilityLiveRegion="polite" style={styles.subtitle}>Please wait…</Text>:null}
        {message?<Text accessibilityLiveRegion="polite" style={styles.error}>{message}</Text>:null}
        <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void remind()} style={styles.reminder}><Ionicons name="notifications-outline" size={23} color="#64748B"/><Text style={styles.reminderText}>Remind me after 7 days</Text></Pressable>
      </View></View>
    </Modal>
  </>;
}
const styles=StyleSheet.create({
  row:{minHeight:58,flexDirection:'row',alignItems:'center',gap:11,paddingHorizontal:14,paddingVertical:7},
  rowIcon:{width:40,height:40,borderRadius:12,backgroundColor:'#EEE8FF',alignItems:'center',justifyContent:'center'},
  rowCopy:{flex:1,minWidth:0},rowTitle:{fontSize:14,fontWeight:'800',color:'#141C3F'},rowSubtitle:{fontSize:12,color:'#525A81',marginTop:2},
  notice:{fontSize:12,color:'#198A69',padding:12},
  backdrop:{flex:1,backgroundColor:'rgba(0,0,0,0.45)',padding:12,alignItems:'center',justifyContent:'center'},
  card:{width:'100%',maxWidth:440,backgroundColor:'#FFFFFF',borderRadius:26,paddingHorizontal:16,paddingVertical:22,alignItems:'center',gap:10},
  close:{position:'absolute',top:15,right:15,width:36,height:36,alignItems:'center',justifyContent:'center',zIndex:1},
  heroIcon:{width:60,height:60,borderRadius:30,backgroundColor:'#E7F0FC',alignItems:'center',justifyContent:'center',marginBottom:3},
  title:{fontSize:19,fontWeight:'800',color:'#071D49',textAlign:'center'},
  subtitle:{fontSize:13,color:'#64748B',textAlign:'center'},
  choices:{flexDirection:'row',gap:10,width:'100%',marginTop:9},
  choice:{flex:1,minWidth:0,minHeight:116,borderWidth:1,borderColor:'#DCE3EA',borderRadius:18,backgroundColor:'#F8FAFC',alignItems:'center',justifyContent:'center',gap:10,padding:8},
  choiceIcon:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center'},
  choiceLabel:{fontSize:13,fontWeight:'800',color:'#102B50',textAlign:'center'},
  reminder:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,minHeight:44,marginTop:7},reminderText:{fontSize:13,fontWeight:'700',color:'#64748B'},dim:{opacity:.6},error:{color:'#B32636',fontSize:12,textAlign:'center'},
});
