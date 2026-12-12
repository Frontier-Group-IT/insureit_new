import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Path, Ellipse, Circle, G } from 'react-native-svg';

type Kind = 'policies' | 'vehicles' | 'claims';
const copy = {
  policies: { title: 'No policies yet', body: 'Add your current policy once and we will keep the vehicle cover visible here.' },
  vehicles: { title: 'No vehicles yet', body: 'Vehicle records will appear here.' },
  claims: { title: 'No claims yet', body: 'Reported claims will appear here.' },
};

function Car({ x=0,y=0,scale=1 }: {x?:number;y?:number;scale?:number}) {
  return <G transform={`translate(${x} ${y}) scale(${scale})`}>
    <Rect x="9" y="39" width="15" height="18" rx="5" fill="#164E9D"/>
    <Rect x="76" y="39" width="15" height="18" rx="5" fill="#164E9D"/>
    <Path d="M12 25 L23 7 Q26 2 34 2 H66 Q74 2 77 9 L88 25 Q97 29 97 40 V48 Q97 53 90 53 H10 Q3 53 3 48 V38 Q3 29 12 25Z" fill="url(#paper)" stroke="#9DC8FA" strokeWidth="2"/>
    <Path d="M23 24 L31 10 H69 L77 24Z" fill="url(#blue)"/>
    <Circle cx="20" cy="37" r="6" fill="#267BDC"/><Circle cx="80" cy="37" r="6" fill="#267BDC"/>
    <Rect x="38" y="37" width="24" height="6" rx="3" fill="#438DDC"/>
  </G>;
}

function Shield({car=false}: {car?:boolean}) {
  return <G transform="translate(157 92)">
    <Path d="M0 13 L51 0 L102 13 L99 57 Q95 91 51 111 Q7 91 3 57Z" fill="#B8DAFC" stroke="#FFFFFF" strokeWidth="3"/>
    <Path d="M7 20 L51 8 L95 20 L92 57 Q87 86 51 102 Q15 86 10 57Z" fill="url(#blue)"/>
    <Path d="M11 23 L51 12 L90 23 L89 28 L51 18 L12 30Z" fill="#FFFFFF" opacity=".23"/>
    {car ? <Car x={19} y={32} scale={.65}/> : <Path d="M28 53 L44 69 L75 36" stroke="white" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round"/>}
  </G>;
}

function EmptyArtwork({kind}: {kind:Kind}) {
  return <Svg width="100%" height="100%" viewBox="0 0 320 240" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Defs>
      <LinearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFFFFF"/><Stop offset="1" stopColor="#B7D9FC"/></LinearGradient>
      <LinearGradient id="blue" x1="0" y1="0" x2=".8" y2="1"><Stop offset="0" stopColor="#64B8FF"/><Stop offset=".45" stopColor="#167BEB"/><Stop offset="1" stopColor="#0645A6"/></LinearGradient>
      <LinearGradient id="leaf" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#DAECFF"/><Stop offset="1" stopColor="#78B6F5"/></LinearGradient>
    </Defs>
    <Ellipse cx="160" cy="211" rx="124" ry="12" fill="#94C6F4" opacity=".25"/>
    <Ellipse cx="160" cy="210" rx="98" ry="7" fill="#5FA7EB" opacity=".23"/>
    <Path d="M105 204 Q23 202 24 119 Q91 129 105 204 M107 203 Q48 155 61 79 Q118 116 107 203 M217 205 Q298 204 301 126 Q244 123 217 205 M220 204 Q267 153 259 80 Q207 109 220 204" fill="url(#leaf)"/>
    <Path d="M105 204 L47 145 M107 203 L76 113 M217 205 L281 148 M220 204 L251 115" fill="none" stroke="#F1F8FF" strokeWidth="2" opacity=".75"/>
    <Path d="M77 44 L65 32 M99 33 L95 16 M69 63 L52 64" fill="none" stroke="#3997F2" strokeWidth="6" strokeLinecap="round"/>
    {kind === 'vehicles' ? <>
      <Rect x="93" y="47" width="139" height="143" rx="17" fill="#8BBBF0"/>
      <Rect x="87" y="40" width="139" height="143" rx="17" fill="url(#paper)" stroke="#FFFFFF" strokeWidth="2"/>
      <Rect x="103" y="55" width="105" height="14" rx="7" fill="#A1C8F2"/>
      <Rect x="103" y="78" width="70" height="7" rx="3.5" fill="#B2D3F7"/>
      <Car x={65} y={105} scale={1.8}/>
      <Circle cx="246" cy="186" r="25" fill="url(#blue)" stroke="white" strokeWidth="3"/>
      <Path d="M246 174 V198 M234 186 H258" stroke="white" strokeWidth="5" strokeLinecap="round"/>
    </> : <>
      {kind === 'claims' ? <>
        <Rect x="88" y="37" width="145" height="171" rx="19" fill="url(#blue)"/>
        <Rect x="96" y="46" width="129" height="151" rx="11" fill="url(#paper)" stroke="#E5F3FF" strokeWidth="2"/>
        <Rect x="126" y="25" width="70" height="33" rx="13" fill="url(#blue)"/>
        <Circle cx="161" cy="35" r="5" fill="#DCEEFF"/>
        {[77,108,139].map(y=><G key={y}><Rect x="109" y={y} width="16" height="16" rx="4" fill="#5AA5F2"/><Path d={`M112 ${y+8} l4 4 l6 -8`} fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round"/><Rect x="135" y={y+3} width="66" height="6" rx="3" fill="#82B8EE"/></G>)}
        <Car x={48} y={164} scale={.8}/>
      </> : <>
        <Path d="M91 32 Q91 22 103 22 H190 L226 58 V192 Q226 204 214 204 H103 Q91 204 91 192Z" fill="#8EBEF1" transform="translate(5 5)"/>
        <Path d="M91 32 Q91 22 103 22 H190 L226 58 V192 Q226 204 214 204 H103 Q91 204 91 192Z" fill="url(#paper)" stroke="white" strokeWidth="2"/>
        <Path d="M190 22 V49 Q190 58 201 58 H226Z" fill="#71A9ED"/>
        {[70,92,114,136,158,180].map(y=><Rect key={y} x="105" y={y} width="86" height="8" rx="4" fill="#A1C9F3"/>)}
      </>}
      <Shield car={kind === 'policies'}/>
      {kind === 'policies' ? <><Circle cx="254" cy="192" r="24" fill="url(#blue)" stroke="white" strokeWidth="3"/><Path d="M254 180 V204 M242 192 H266" stroke="white" strokeWidth="5" strokeLinecap="round"/></> : null}
    </>}
  </Svg>;
}

export function CustomerRegisterEmptyState({kind,onStartClaim}: {kind:Kind;onStartClaim?:()=>void}) {
  return <View style={styles.section}>
    <View pointerEvents="none" style={styles.waveTop}/>
    <View pointerEvents="none" style={styles.waveBottom}/>
    <View style={styles.artwork}><EmptyArtwork kind={kind}/></View>
    <Text accessibilityRole="header" style={styles.title}>{copy[kind].title}</Text>
    <Text style={styles.body}>{copy[kind].body}</Text>
    {kind === 'claims' && onStartClaim ? <Pressable accessibilityRole="button" onPress={onStartClaim} style={({pressed})=>[styles.button,pressed&&{opacity:.85}]}><MaterialCommunityIcons name="plus" size={20} color="#FFFFFF"/><Text style={styles.buttonText}>Start Claim</Text></Pressable> : null}
  </View>;
}
const styles = StyleSheet.create({
  section: { flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 250, paddingHorizontal: 24, paddingVertical: 20, overflow: 'hidden', backgroundColor: '#EEF7FF' },
  waveTop: { position: 'absolute', width: '145%', height: '55%', borderRadius: 300, top: '-35%', left: '-25%', backgroundColor: '#E0EFFD' },
  waveBottom: { position: 'absolute', width: '155%', height: '48%', borderRadius: 300, bottom: '-35%', right: '-35%', backgroundColor: '#DEEEFD' },
  artwork: { width: '90%', maxWidth: 310, aspectRatio: 4/3, flexShrink: 1, minHeight: 110, maxHeight: 220, marginBottom: 12 },
  title: { fontSize: 23, fontWeight: '800', color: '#09204A', textAlign: 'center' },
  body: { marginTop: 8, fontSize: 14, lineHeight: 21, color: '#53647C', textAlign: 'center', maxWidth: 320 },
  button: { marginTop: 20, minHeight: 46, minWidth: 170, borderRadius: 14, backgroundColor: '#09204A', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 10 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});
