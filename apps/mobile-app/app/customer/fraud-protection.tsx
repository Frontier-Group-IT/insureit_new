import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Path, Ellipse, Circle, G, Text as SvgText } from 'react-native-svg';
import { Screen } from '@/components/ui';
import { palette, roleTheme } from '@/lib/theme';

const tips: {icon:keyof typeof MaterialCommunityIcons.glyphMap;title:string;body:string}[]=[
  {icon:'file-document-check-outline',title:'Verify your policy',body:'Check the insurer name, policy number, insured vehicle and coverage dates. Confirm authenticity through the insurer’s official channels.'},
  {icon:'lock-outline',title:'Keep your credentials private',body:'Never share OTPs, passwords, app unlock patterns or payment PINs, even with someone claiming to be from INSUREIT.'},
  {icon:'credit-card-outline',title:'Check payment requests',body:'Confirm payment instructions through official support before paying. Be cautious of personal accounts, unexpected QR codes and urgent payment demands.'},
  {icon:'phone-alert-outline',title:'Be careful with calls and links',body:'Do not install remote-access apps or open unknown links sent by callers. Contact the insurer or INSUREIT through a known official channel.'},
  {icon:'shield-check-outline',title:'Respond to suspected fraud',body:'If money has been transferred fraudulently, contact your bank immediately. Preserve evidence safely and report the incident through official channels.'},
];

const tipColors = ['#E2EEFD','#FFF0DF','#E5F5EC','#F0E9FC','#E5F0FB'];

function Shield({x=0,y=0,scale=1,green=false}: {x?:number;y?:number;scale?:number;green?:boolean}){
  return <G transform={`translate(${x} ${y}) scale(${scale})`}>
    <Path d="M4 11 L37 2 L70 11 L68 42 Q64 65 37 79 Q10 65 6 42Z" fill={green?'#A6E8AC':'#C5E5FF'} stroke={green?'#75C88A':'#8CBFF0'} strokeWidth={2}/>
    <Path d="M10 15 L37 8 L64 15 L62 42 Q57 61 37 72 Q17 61 12 42Z" fill={green?'url(#green)':'url(#blue)'} stroke={green?'#32965A':'#2461B1'} strokeWidth={1.6}/>
    <Path d="M14 17 L37 11 L59 17 L58 22 L37 16 L15 23Z" fill="#FFFFFF" opacity={.25}/>
    <Path d="M23 38 L33 49 L52 28" fill="none" stroke="#EAFBFF" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round"/>
  </G>;
}

function ArtworkDefs(){
  return <Defs>
    <LinearGradient id="blue" x1="0" y1="0" x2="1" y2="1"><Stop stopColor="#79C6FF"/><Stop offset=".45" stopColor="#2878D4"/><Stop offset="1" stopColor="#123D83"/></LinearGradient>
    <LinearGradient id="green" x1="0" y1="0" x2="1" y2="1"><Stop stopColor="#9BE8A2"/><Stop offset=".5" stopColor="#42B86E"/><Stop offset="1" stopColor="#187D42"/></LinearGradient>
    <LinearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><Stop stopColor="#FFE9A0"/><Stop offset=".45" stopColor="#F5B52E"/><Stop offset="1" stopColor="#D67B13"/></LinearGradient>
    <LinearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><Stop stopColor="#FFFFFF"/><Stop offset="1" stopColor="#C4DDF5"/></LinearGradient>
    <LinearGradient id="base" x1="0" y1="0" x2="0" y2="1"><Stop stopColor="#E8F5FF"/><Stop offset="1" stopColor="#86B3E4"/></LinearGradient>
  </Defs>;
}

function Lock({x=0,y=0,scale=1,gold=false}: {x?:number;y?:number;scale?:number;gold?:boolean}){
  return <G transform={`translate(${x} ${y}) scale(${scale})`}>
    <Path d="M16 35 V20 A19 19 0 0 1 54 20 V35" fill="none" stroke={gold?'#DB8B1C':'#8ABBE4'} strokeWidth={12}/>
    <Path d="M16 33 V20 A19 19 0 0 1 54 20 V33" fill="none" stroke={gold?'#FFD76D':'#F3FAFF'} strokeWidth={7}/>
    <Rect x={5} y={31} width={60} height={49} rx={10} fill={gold?'#B87320':'#6699CD'}/>
    <Rect x={3} y={29} width={58} height={47} rx={10} fill={gold?'url(#gold)':'url(#paper)'}/>
    <Circle cx={32} cy={47} r={6} fill={gold?'#A55F16':'#2862A1'}/><Rect x={29} y={48} width={6} height={13} rx={2} fill={gold?'#A55F16':'#2862A1'}/>
  </G>;
}

function HeroArtwork(){
  return <Svg width="100%" height="100%" viewBox="0 0 180 156">
    <ArtworkDefs/>
    <Ellipse cx={92} cy={137} rx={83} ry={15} fill="#659BD1" opacity={.18}/>
    <Path d="M10 126 Q85 143 174 121 L174 135 Q90 158 10 140Z" fill="url(#base)"/>
    <Ellipse cx={92} cy={125} rx={82} ry={15} fill="#DCEFFF"/>
    <Path d="M26 67 Q3 28 75 20 Q157 -6 172 20 Q191 51 136 81" stroke="#FFFFFF" strokeWidth={2} opacity={.65} fill="none"/>
    <Shield x={48} y={6} scale={1.28}/>
    <Lock x={78} y={33} scale={.67}/>
    <G transform="translate(120 68) rotate(8)">
      <Rect x={2} y={3} width={46} height={59} rx={5} fill="#8AB0D7"/>
      <Rect width={46} height={59} rx={5} fill="url(#paper)"/>
      <SvgText x={23} y={12} fontSize={6.8} fontWeight="bold" fill="#2C5C91" textAnchor="middle">INSURANCE</SvgText>
      <Path d="M8 19 H38 M8 23 H35 M8 27 H29" stroke="#93B4D3" strokeWidth={2}/>
      <Circle cx={23} cy={43} r={11} fill="url(#green)"/><Path d="M17 43 L22 48 L30 38" stroke="white" strokeWidth={3} fill="none" strokeLinecap="round"/>
    </G>
    <G transform="translate(13 91)">
      <Ellipse cx={48} cy={36} rx={46} ry={7} fill="#6487A8" opacity={.3}/>
      <Path d="M4 19 L17 7 Q23 2 44 2 L65 5 L78 15 L89 19 L94 30 L89 36 L5 36 L1 29Z" fill="url(#paper)" stroke="#91ACC5" strokeWidth={1.2}/>
      <Path d="M20 8 L42 6 L43 16 L11 16Z M47 6 L62 8 L72 16 L47 16Z" fill="#54799B"/>
      <Path d="M44 18 V30 M77 19 L87 21 M4 23 H13" stroke="#9AB4CC" strokeWidth={1.4}/>
      <Path d="M2 29 H93 L89 35 H5Z" fill="#7C98B2"/>
      <Circle cx={19} cy={34} r={9} fill="#304356"/><Circle cx={19} cy={34} r={4.5} fill="#BBCBDA"/>
      <Circle cx={73} cy={34} r={9} fill="#304356"/><Circle cx={73} cy={34} r={4.5} fill="#BBCBDA"/>
    </G>
  </Svg>;
}

function TipArtwork({index}:{index:number}){
  return <Svg width="100%" height="100%" viewBox="0 0 100 100">
    <ArtworkDefs/>
    <Ellipse cx={50} cy={81} rx={38} ry={9} fill={['#7CA8D7','#E5B06A','#80BD9D','#AA92CF','#89ADD4'][index]} opacity={.22}/>
    {index===0 ? <>
      <G transform="translate(16 13) rotate(6 24 30)"><Rect x={3} y={4} width={46} height={60} rx={7} fill="#9DBDDF"/><Rect width={46} height={60} rx={7} fill="url(#paper)"/><Path d="M8 15 H37 M8 26 H33 M8 37 H37 M8 48 H26" stroke="#7DA5CB" strokeWidth={4} strokeLinecap="round"/></G>
      <Shield x={42} y={34} scale={.65}/>
    </> : index===1 ? <>
      <Lock x={18} y={10} scale={.9} gold/>
      <Rect x={31} y={65} width={57} height={21} rx={10} fill="#C8B49B"/><Rect x={29} y={62} width={57} height={21} rx={10} fill="url(#paper)"/>
      <SvgText x={57} y={78} textAnchor="middle" fontSize={16} fontWeight="bold" fill="#485568">****</SvgText>
    </> : index===2 ? <>
      <G transform="translate(10 21) rotate(-9 38 25)"><Rect x={2} y={4} width={74} height={48} rx={8} fill="#194A82"/><Rect width={74} height={48} rx={8} fill="url(#blue)"/><Rect y={10} width={74} height={10} fill="#173B72"/><Rect x={9} y={27} width={17} height={9} rx={2} fill="#BBD9EE"/><Path d="M10 41 H36" stroke="#D4E7F8" strokeWidth={2}/></G>
      <Shield x={48} y={39} scale={.62} green/>
    </> : index===3 ? <>
      <G transform="translate(19 6) rotate(-8 25 42)"><Rect x={3} y={3} width={49} height={78} rx={10} fill="#8171AA"/><Rect width={49} height={78} rx={10} fill="url(#blue)"/><Rect x={5} y={8} width={39} height={59} rx={5} fill="url(#paper)"/><Path d="M14 23 Q19 43 35 46 L39 38 L30 32 L25 36 Q21 33 20 28 L24 23 L19 16Z" fill="#3679BF"/><Circle cx={24} cy={72} r={2.5} fill="#CEE8FF"/></G>
      <Circle cx={73} cy={60} r={17} fill="#E6A349" stroke="#FFF3D6" strokeWidth={3}/><Path d="M73 49 V62 M73 67 V70" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round"/>
    </> : <>
      <Shield x={14} y={5} scale={1}/>
      <Circle cx={72} cy={72} r={19} fill="url(#green)" stroke="#DDF7E6" strokeWidth={3}/><Path d="M62 72 L69 79 L82 65" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    </>}
  </Svg>;
}

export default function FraudProtectionScreen(){
  const router=useRouter();
  // The Customer Screen wrapper keeps this entire route in its scroll body, including the hero.
  return <Screen title="Fraud Protection Centre" showTitleHeader={false}>
    <View style={styles.hero}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width="100%" height="100%"><Defs><LinearGradient id="hero" x1="0" y1="0" x2="1" y2="1"><Stop stopColor="#F0F7FF"/><Stop offset="1" stopColor="#B8D5F5"/></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#hero)"/></Svg></View>
      <View style={styles.heroCopy}>
        <MaterialCommunityIcons name="shield-check-outline" size={25} color="#226DCA"/>
        <Text style={styles.heroTitle}>Stay Protected</Text>
        <Text style={styles.heroBody}>Recognise suspicious insurance offers, payment requests and account activity.</Text>
        <View style={styles.heroAccent}/>
      </View>
      <View accessible={false} pointerEvents="none" style={styles.heroArtwork}><HeroArtwork/></View>
    </View>
    <Text style={styles.heading}>Insurance safety tips</Text>
    {tips.map((tip,index)=><View key={tip.title} style={[styles.card,{backgroundColor:tipColors[index]}]}>
      <View accessible={false} style={styles.artwork}><TipArtwork index={index}/></View><View style={styles.cardDivider}/>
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
  hero:{backgroundColor:'#E2EEFD',borderRadius:22,padding:13,minHeight:166,flexDirection:'row',alignItems:'center',overflow:'hidden',marginBottom:12},
  heroCopy:{flex:1,minWidth:0,zIndex:1,gap:5},heroArtwork:{width:'47%',aspectRatio:180/156,alignSelf:'center'},
  heroTitle:{fontSize:22,fontWeight:'900',color:'#091F48'},heroBody:{fontSize:12,lineHeight:16,color:'#334155'},
  heroAccent:{width:32,height:3,borderRadius:2,backgroundColor:'#389BE0',marginTop:5},
  heading:{color:palette.navy,fontSize:17,fontWeight:'800',marginBottom:10},
  card:{flexDirection:'row',alignItems:'center',gap:10,borderRadius:17,padding:10,marginBottom:9,minHeight:104},
  artwork:{width:'27%',aspectRatio:1,maxWidth:100},cardDivider:{width:1,alignSelf:'stretch',backgroundColor:'#173B711A',marginVertical:6},
  copy:{flex:1,minWidth:0},title:{color:palette.navy,fontSize:14,fontWeight:'800'},body:{color:'#334155',fontSize:12,lineHeight:16,marginTop:4},
  primary:{backgroundColor:roleTheme.customer.accent,minHeight:48,borderRadius:13,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,padding:10,marginTop:6},
  primaryText:{color:'#FFFFFF',fontWeight:'700',fontSize:14},secondary:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,padding:12,backgroundColor:'#FFFFFF',borderRadius:13,marginTop:8},
  note:{color:palette.slate,fontSize:11,lineHeight:17,padding:8,marginBottom:8},
});
