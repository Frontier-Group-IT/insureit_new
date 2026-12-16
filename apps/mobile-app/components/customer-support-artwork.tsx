import Svg, { Defs, LinearGradient, Stop, Path, Rect, Circle, Ellipse, G } from 'react-native-svg';

export type SupportArtworkKind = 'headset' | 'phone' | 'mail' | 'message' | 'faq' | 'claim' | 'policy' | 'upload' | 'endorsement' | 'search' | 'plus' | 'ticket' | 'roadside' | 'home' | 'vehicle' | 'profile' | 'accounts' | 'back' | 'bell';

// Local, scalable dimensional illustrations. No remote assets or font glyphs.
export function SupportArtwork({ kind, size = 36 }: { kind: SupportArtworkKind; size?: number }) {
  const green = ['phone', 'message', 'policy'].includes(kind);
  const violet = ['faq', 'endorsement'].includes(kind);
  const dark = green ? '#086B50' : violet ? '#50348D' : '#164983';
  const light = green ? '#8BF2BD' : violet ? '#CFB9FF' : '#B3E2FF';
  const middle = green ? '#26BA88' : violet ? '#9670DC' : '#4197DF';
  const document = ['policy', 'endorsement', 'ticket'].includes(kind);
  return <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
    <Defs>
      <LinearGradient id="face" x1="0" y1="0" x2="1" y2="1"><Stop stopColor={light}/><Stop offset=".42" stopColor={middle}/><Stop offset="1" stopColor={dark}/></LinearGradient>
      <LinearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><Stop stopColor="#FFFFFF"/><Stop offset="1" stopColor="#A9CDEA"/></LinearGradient>
    </Defs>
    <Ellipse cx={32} cy={56} rx={23} ry={5} fill={dark} opacity={.19}/>
    {kind === 'phone' ? <G transform="rotate(-12 32 32)">
      <Path d="M16 9 Q9 8 8 17 Q9 42 35 54 Q46 59 52 48 L54 42 L42 34 Q38 32 34 39 Q23 34 22 23 L29 18 L23 7Z" fill={dark} transform="translate(2 3)"/>
      <Path d="M16 9 Q9 8 8 17 Q9 42 35 54 Q46 59 52 48 L54 42 L42 34 Q38 32 34 39 Q23 34 22 23 L29 18 L23 7Z" fill="url(#face)"/>
      <Path d="M13 15 Q12 35 33 48 M16 11 L22 9 M43 40 L49 44" stroke="#FFFFFF" opacity={.7} strokeWidth={2.4} strokeLinecap="round" fill="none"/>
    </G> : kind === 'mail' ? <G>
      <Rect x={7} y={15} width={52} height={37} rx={8} fill={dark}/><Rect x={5} y={11} width={52} height={37} rx={8} fill="url(#face)"/>
      <Path d="M8 16 L31 34 L54 16 M8 44 L23 29 M54 44 L39 29" fill="none" stroke="#E8F7FF" strokeWidth={2.8} strokeLinejoin="round"/>
      <Path d="M13 14 H48" stroke="#FFFFFF" strokeWidth={2} opacity={.65} strokeLinecap="round"/>
    </G> : kind === 'message' ? <G>
      <Path d="M20 24 H51 Q58 24 58 31 V45 Q58 51 51 51 H44 L34 58 V51 H20Z" fill={dark}/>
      <Path d="M12 9 H45 Q53 9 53 17 V35 Q53 43 45 43 H24 L12 52 V43 Q5 42 5 35 V17 Q5 9 12 9Z" fill="url(#face)" stroke={dark} strokeWidth={1}/>
      <Path d="M15 19 H42 M15 27 H36 M15 35 H29" stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round"/>
    </G> : kind === 'headset' ? <G>
      <Path d="M12 32 V25 A20 20 0 0 1 52 25 V34" stroke={dark} strokeWidth={9} fill="none" strokeLinecap="round"/>
      <Path d="M12 29 V24 A20 20 0 0 1 52 24 V31" stroke="url(#face)" strokeWidth={6} fill="none" strokeLinecap="round"/>
      <Rect x={7} y={27} width={13} height={23} rx={5} fill={dark}/><Rect x={5} y={25} width={12} height={22} rx={5} fill="url(#face)"/>
      <Rect x={45} y={27} width={13} height={23} rx={5} fill={dark}/><Rect x={43} y={25} width={12} height={22} rx={5} fill="url(#face)"/>
      <Path d="M50 46 Q48 55 34 55" stroke={dark} strokeWidth={4} fill="none" strokeLinecap="round"/><Rect x={28} y={51} width={12} height={7} rx={3} fill="url(#face)"/>
      <Path d="M23 43 L33 40 L43 43 L42 51 Q40 57 33 60 Q26 57 24 51Z" fill="url(#paper)" stroke={dark} strokeWidth={1.5}/><Path d="M28 49 L32 53 L38 46" fill="none" stroke={dark} strokeWidth={2.5} strokeLinecap="round"/>
    </G> : kind === 'claim' ? <G>
      <Path d="M9 13 L34 5 L59 13 L56 37 Q52 50 34 59 Q16 50 12 37Z" fill={dark}/>
      <Path d="M6 10 L31 3 L56 10 L53 34 Q49 48 31 56 Q13 48 9 34Z" fill="url(#face)" stroke={dark} strokeWidth={1.5}/>
      <Path d="M13 15 L31 9 L49 15" fill="none" stroke="#FFFFFF" strokeWidth={2} opacity={.7}/>
      <Path d="M20 30 L28 38 L43 22" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"/>
    </G> : document ? <G>
      <Rect x={13} y={7} width={40} height={49} rx={6} fill={dark}/><Path d="M10 4 H38 L50 16 V49 Q50 54 45 54 H15 Q10 54 10 49Z" fill="url(#paper)" stroke={middle} strokeWidth={1.4}/>
      <Path d="M38 4 V16 H50" fill={light} stroke={middle} strokeWidth={1.3}/>
      <Path d="M18 21 H40 M18 29 H38 M18 37 H32" stroke={middle} strokeWidth={3} strokeLinecap="round"/>
      {kind === 'endorsement' ? <G transform="rotate(37 43 40)"><Rect x={38} y={23} width={10} height={29} rx={3} fill={dark}/><Rect x={38} y={21} width={8} height={27} rx={3} fill="url(#face)"/><Path d="M38 48 L42 57 L46 48Z" fill="#EAC69D"/></G> : <G><Circle cx={44} cy={44} r={13} fill={dark}/><Circle cx={42} cy={42} r={12} fill="url(#face)"/><Path d="M36 42 L40 46 L48 37" stroke="#FFFFFF" strokeWidth={3.5} fill="none" strokeLinecap="round"/></G>}
    </G> : kind === 'upload' ? <G>
      <Path d="M15 48 A12 12 0 0 1 12 24 Q15 9 30 9 Q45 9 49 24 A12 12 0 0 1 49 48Z" fill={dark} transform="translate(2 4)"/>
      <Path d="M15 48 A12 12 0 0 1 12 24 Q15 9 30 9 Q45 9 49 24 A12 12 0 0 1 49 48Z" fill="url(#face)"/>
      <Path d="M20 20 Q27 13 35 17" stroke="#FFFFFF" opacity={.7} strokeWidth={3} fill="none" strokeLinecap="round"/>
      <Path d="M32 50 V26 M21 36 L32 25 L43 36" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"/>
    </G> : kind === 'search' ? <G>
      <Path d="M39 40 L54 55" stroke={dark} strokeWidth={10} strokeLinecap="round"/><Path d="M38 38 L52 52" stroke="url(#face)" strokeWidth={7} strokeLinecap="round"/>
      <Circle cx={26} cy={26} r={19} fill="url(#paper)" stroke={dark} strokeWidth={6}/><Circle cx={25} cy={24} r={18} fill="#D9F1FF" stroke="url(#face)" strokeWidth={5}/><Path d="M15 23 Q16 15 24 14" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" fill="none"/>
    </G> : kind === 'home' ? <G><Path d="M10 28 L33 8 L56 28 V54 H10Z" fill={dark}/><Path d="M8 25 L30 5 L53 25 L48 30 V51 H13 V30Z" fill="url(#face)"/><Rect x={25} y={34} width={12} height={17} rx={2} fill="url(#paper)"/><Path d="M8 25 L30 5 L53 25" stroke="#E7F6FF" strokeWidth={3} fill="none" strokeLinecap="round"/></G>
    : kind === 'vehicle' || kind === 'roadside' ? <G><Rect x={5} y={17} width={35} height={30} rx={5} fill={dark}/><Rect x={3} y={13} width={35} height={30} rx={5} fill="url(#face)"/><Path d="M38 24 H48 L58 35 V46 H38Z" fill="url(#face)" stroke={dark} strokeWidth={2}/><Path d="M42 27 H47 L53 35 H42Z" fill="#D8F3FF"/>{[15,47].map(x=><G key={x}><Circle cx={x} cy={46} r={8} fill="#183652"/><Circle cx={x} cy={46} r={3.5} fill="#C7DDF1"/></G>)}</G>
    : kind === 'profile' || kind === 'accounts' ? <G>{kind === 'accounts' ? <><Circle cx={45} cy={19} r={10} fill={dark}/><Path d="M35 32 Q56 29 59 47 H35Z" fill={dark}/></> : null}<Circle cx={29} cy={18} r={13} fill={dark}/><Circle cx={27} cy={16} r={12} fill="url(#face)"/><Path d="M7 51 Q7 31 29 31 Q51 31 51 51Z" fill={dark}/><Path d="M5 48 Q5 28 27 28 Q49 28 49 48Z" fill="url(#face)"/></G>
    : kind === 'bell' ? <G><Path d="M9 43 Q15 37 15 24 A17 17 0 0 1 49 24 Q49 37 55 43Z" fill={dark}/><Path d="M7 40 Q13 34 13 22 A17 17 0 0 1 47 22 Q47 34 53 40Z" fill="url(#face)"/><Rect x={8} y={40} width={45} height={6} rx={3} fill="url(#paper)"/><Circle cx={31} cy={51} r={6} fill={middle}/></G>
    : <G><Circle cx={34} cy={34} r={25} fill={dark}/><Circle cx={31} cy={30} r={25} fill="url(#face)"/><Path d="M13 21 Q20 9 33 10" stroke="#FFFFFF" opacity={.7} fill="none" strokeWidth={3} strokeLinecap="round"/>
      {kind === 'plus' ? <Path d="M31 18 V42 M19 30 H43" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round"/> : kind === 'back' ? <Path d="M36 17 L23 30 L36 43" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"/> : <><Path d="M22 21 Q22 13 31 13 Q42 13 42 23 Q42 28 35 32 Q31 35 31 38" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" fill="none"/><Circle cx={31} cy={45} r={3} fill="#FFFFFF"/></>}
    </G>}
  </Svg>;
}
