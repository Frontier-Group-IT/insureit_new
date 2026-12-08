import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { palette, roleTheme } from '@/lib/theme';
import { customerProfileRowTypography } from '@/lib/customer-profile-typography';

export function CustomerHelpSafetyMenu({ showCustomerSupport = true, profileTypography = false, embedded = false }: { showCustomerSupport?: boolean; profileTypography?: boolean; embedded?: boolean } = {}) {
  const router = useRouter();
  const items: {icon: keyof typeof MaterialCommunityIcons.glyphMap; title:string; onPress:()=>void}[] = [
    {icon:'headset',title:'Customer Support',onPress:()=>router.push('/customer/support')},
    {icon:'help-circle-outline',title:'Help & FAQs',onPress:()=>router.push('/customer/help-faqs')},
    {icon:'message-alert-outline',title:'Report a Problem',onPress:()=>router.push({pathname:'/customer/raise-support-ticket',params:{category:'other',reportMode:'app'}})},
    {icon:'shield-alert-outline',title:'Fraud Protection Centre',onPress:()=>router.push('/customer/fraud-protection' as never)},
  ];
  const visibleItems = showCustomerSupport ? items : items.filter(item => item.title !== 'Customer Support');
  return <View style={embedded ? styles.embeddedCard : styles.card}>
    {visibleItems.map((item,index)=><Pressable key={item.title} accessibilityRole="button" onPress={item.onPress} style={({pressed})=>[styles.row,embedded&&styles.compactRow,index<visibleItems.length-1&&(embedded?styles.compactDivider:styles.divider),pressed&&styles.pressed]}>
      <View style={embedded?styles.compactIcon:styles.icon}><MaterialCommunityIcons name={item.icon} size={embedded?19:23} color={roleTheme.customer.accent}/></View>
      <Text style={[styles.label, profileTypography && customerProfileRowTypography]}>{item.title}</Text><MaterialCommunityIcons name="chevron-right" size={embedded?19:22} color="#9BACBE"/>
    </Pressable>)}
  </View>;
}
const styles=StyleSheet.create({
  embeddedCard:{backgroundColor:'transparent'},
  compactRow:{minHeight:48,gap:9,paddingHorizontal:12,paddingVertical:7},
  compactIcon:{width:27,alignItems:'center'},
  compactDivider:{borderBottomWidth:1,borderBottomColor:'#EEF2F6'},
  card:{overflow:'hidden',borderRadius:15,borderWidth:1,borderColor:'#E0E6EE',backgroundColor:'#FFFFFF'},
  icon:{width:40,height:40,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'#F1EDFF'},
  row:{minHeight:58,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:14,paddingVertical:7},
  divider:{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E8EDF3'},
  label:{flex:1,minWidth:0,color:palette.ink,fontSize:14,fontWeight:Platform.OS==='ios'?'500':'900'},
  pressed:{opacity:0.82},
});
