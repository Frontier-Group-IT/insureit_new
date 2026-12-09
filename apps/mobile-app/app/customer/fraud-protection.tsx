import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/ui';
import { palette, roleTheme } from '@/lib/theme';

const tips: {icon:keyof typeof MaterialCommunityIcons.glyphMap;title:string;body:string}[]=[
  {icon:'file-document-check-outline',title:'Verify your policy',body:'Check the insurer name, policy number, insured vehicle and coverage dates. Confirm authenticity through the insurer’s official channels.'},
  {icon:'lock-outline',title:'Keep your credentials private',body:'Never share OTPs, passwords, app unlock patterns or payment PINs, even with someone claiming to be from INSUREIT.'},
  {icon:'credit-card-outline',title:'Check payment requests',body:'Confirm payment instructions through official support before paying. Be cautious of personal accounts, unexpected QR codes and urgent payment demands.'},
  {icon:'phone-alert-outline',title:'Be careful with calls and links',body:'Do not install remote-access apps or open unknown links sent by callers. Contact the insurer or INSUREIT through a known official channel.'},
  {icon:'shield-check-outline',title:'Respond to suspected fraud',body:'If money has been transferred fraudulently, contact your bank immediately. Preserve evidence safely and report the incident through official channels.'},
];

export default function FraudProtectionScreen(){
  const router=useRouter();
  // The Customer Screen wrapper keeps this entire route in its scroll body, including the hero.
  return <Screen title="Fraud Protection Centre" showTitleHeader={false}>
    <View style={styles.hero}>
      <MaterialCommunityIcons name="shield-check-outline" size={36} color="#FFFFFF"/>
      <Text style={styles.heroTitle}>Stay protected</Text>
      <Text style={styles.heroBody}>Recognise suspicious insurance offers, payment requests and account activity.</Text>
    </View>
    <Text style={styles.heading}>Insurance safety tips</Text>
    {tips.map(tip=><View key={tip.title} style={styles.card}>
      <View style={styles.icon}><MaterialCommunityIcons name={tip.icon} size={23} color={roleTheme.customer.accent}/></View>
      <View style={styles.copy}><Text style={styles.title}>{tip.title}</Text><Text style={styles.body}>{tip.body}</Text></View>
    </View>)}
    <Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/customer/raise-support-ticket',params:{category:'other',reportMode:'fraud'}})} style={styles.primary}>
      <MaterialCommunityIcons name="alert-circle-outline" size={20} color="#FFFFFF"/><Text style={styles.primaryText}>Report suspicious activity</Text>
    </Pressable>
    <Pressable accessibilityRole="button" onPress={()=>router.push('/customer/support')} style={styles.secondary}><Text style={styles.title}>Contact INSUREIT Support</Text><MaterialCommunityIcons name="chevron-right" size={20} color={palette.navy}/></Pressable>
    <Pressable accessibilityRole="button" onPress={()=>router.push('/customer/legal/fraud-detection-policy' as never)} style={styles.secondary}><Text style={styles.title}>Read our Fraud Detection Policy</Text><MaterialCommunityIcons name="chevron-right" size={20} color={palette.navy}/></Pressable>
    <Text style={styles.note}>This centre provides safety guidance. It does not automatically verify policies, monitor transactions or block fraudulent activity. A support report is not an emergency or police report.</Text>
  </Screen>;
}
const styles=StyleSheet.create({
  hero:{backgroundColor:palette.navy,borderRadius:18,padding:18,gap:8,marginBottom:14},
  heroTitle:{fontSize:21,fontWeight:'800',color:'#FFFFFF'},heroBody:{fontSize:13,lineHeight:19,color:'#DCE8FA'},
  heading:{color:palette.navy,fontSize:15,fontWeight:'800',marginBottom:8},
  card:{flexDirection:'row',gap:10,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#DCE8F4',borderRadius:15,padding:12,marginBottom:8},
  icon:{width:40,height:40,borderRadius:12,backgroundColor:'#EDF4FC',alignItems:'center',justifyContent:'center'},
  copy:{flex:1,minWidth:0},title:{color:palette.navy,fontSize:14,fontWeight:'700'},body:{color:palette.slate,fontSize:12,lineHeight:18,marginTop:4},
  primary:{backgroundColor:roleTheme.customer.accent,minHeight:48,borderRadius:13,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,padding:10,marginTop:6},
  primaryText:{color:'#FFFFFF',fontWeight:'700',fontSize:14},secondary:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,padding:12,backgroundColor:'#FFFFFF',borderRadius:13,marginTop:8},
  note:{color:palette.slate,fontSize:11,lineHeight:17,padding:8,marginBottom:8},
});
