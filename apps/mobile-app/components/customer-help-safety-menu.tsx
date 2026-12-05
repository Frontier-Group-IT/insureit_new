import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { palette, roleTheme } from '@/lib/theme';

export function CustomerHelpSafetyMenu() {
  const router = useRouter();
  const [expanded, setExpanded] = useState(true);
  const items: {icon: keyof typeof MaterialCommunityIcons.glyphMap; title:string; onPress:()=>void}[] = [
    {icon:'headset',title:'Customer Support',onPress:()=>router.push('/customer/support')},
    {icon:'help-circle-outline',title:'Help & FAQs',onPress:()=>router.push('/customer/help-faqs')},
    {icon:'message-alert-outline',title:'Report a Problem',onPress:()=>router.push({pathname:'/customer/raise-support-ticket',params:{category:'other',reportMode:'app'}})},
    {icon:'shield-alert-outline',title:'Fraud Protection Centre',onPress:()=>router.push('/customer/fraud-protection' as never)},
  ];
  return <View style={styles.card}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(value=>!value)} style={styles.heading}>
      <View style={styles.icon}><MaterialCommunityIcons name="headset" size={20} color={roleTheme.customer.accent}/></View>
      <Text style={styles.title}>Help & Support</Text>
      <MaterialCommunityIcons name={expanded?'chevron-up':'chevron-down'} size={21} color={palette.slate}/>
    </Pressable>
    {expanded?items.map(item=><Pressable key={item.title} accessibilityRole="button" onPress={item.onPress} style={({pressed})=>[styles.row,pressed&&styles.pressed]}>
      <View style={styles.icon}><MaterialCommunityIcons name={item.icon} size={20} color={roleTheme.customer.accent}/></View>
      <Text style={styles.label}>{item.title}</Text><MaterialCommunityIcons name="chevron-right" size={19} color="#9BACBE"/>
    </Pressable>):null}
  </View>;
}
const styles=StyleSheet.create({
  card:{backgroundColor:'#FFFFFF',borderRadius:17,borderWidth:1,borderColor:'#DCE8F4',marginTop:10,overflow:'hidden'},
  heading:{minHeight:50,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:9},
  icon:{width:34,height:34,borderRadius:10,backgroundColor:'#F1F5FC',alignItems:'center',justifyContent:'center'},
  title:{flex:1,color:palette.navy,fontSize:14,fontWeight:'700'},
  row:{minHeight:52,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:10,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#E8EEF5'},
  label:{flex:1,color:palette.navy,fontSize:13,fontWeight:'600'},pressed:{opacity:0.75},
});
