import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

type Kind = 'policies' | 'vehicles' | 'claims';
const copy = {
  policies: { title: 'No policies yet', body: 'Add your current policy once and we will keep the vehicle cover visible here.' },
  vehicles: { title: 'No vehicles yet', body: 'Vehicle records will appear here.' },
  claims: { title: 'No claims yet', body: 'Reported claims will appear here.' },
};

const artwork = {
  policies: require('../assets/register-empty-policies.png'),
  vehicles: require('../assets/register-empty-vehicles.png'),
  claims: require('../assets/register-empty-claims.png'),
};

export function CustomerRegisterEmptyState({kind,onStartClaim}: {kind:Kind;onStartClaim?:()=>void}) {
  return <View style={styles.section}>
    <View pointerEvents="none" style={styles.waveTop}/>
    <View pointerEvents="none" style={styles.waveBottom}/>
    <View style={styles.artwork}><Image source={artwork[kind]} style={{width:'100%',height:'100%'}} resizeMode="contain" accessible={false}/></View>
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
