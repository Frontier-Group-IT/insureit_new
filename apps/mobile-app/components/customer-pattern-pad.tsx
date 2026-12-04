import { useRef, useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

const SIZE=264;
const points=Array.from({length:9},(_,i)=>({x:44+(i%3)*88,y:44+Math.floor(i/3)*88}));
export function CustomerPatternPad({onComplete,disabled=false}:{onComplete:(pattern:string)=>void;disabled?:boolean}) {
  const sequence=useRef<number[]>([]);
  const [drawn,setDrawn]=useState<number[]>([]);
  function add(x:number,y:number) {
    const index=points.findIndex(p=>Math.hypot(p.x-x,p.y-y)<=28);
    if(index<0||sequence.current.includes(index))return;
    const previous=sequence.current[sequence.current.length-1];
    if(previous!==undefined){
      const mx=(previous%3+index%3)/2,my=(Math.floor(previous/3)+Math.floor(index/3))/2;
      if(Number.isInteger(mx)&&Number.isInteger(my)){
        const mid=my*3+mx;
        if(mid!==previous&&mid!==index&&!sequence.current.includes(mid))sequence.current.push(mid);
      }
    }
    sequence.current.push(index);setDrawn([...sequence.current]);
  }
  function clear(){sequence.current=[];setDrawn([]);}
  return <View style={styles.wrap}><View accessible accessibilityLabel="Draw unlock pattern on nine dots" style={styles.pad}
    onStartShouldSetResponder={()=>!disabled} onMoveShouldSetResponder={()=>!disabled}
    onResponderGrant={event=>{clear();add(event.nativeEvent.locationX,event.nativeEvent.locationY);}}
    onResponderMove={event=>add(event.nativeEvent.locationX,event.nativeEvent.locationY)}
    onResponderRelease={()=>{const pattern=sequence.current.join('');clear();if(pattern.length)onComplete(pattern);}}
    onResponderTerminate={clear} onResponderTerminationRequest={()=>false}>
    <View pointerEvents="none"><Svg width={SIZE} height={SIZE}>
      <Polyline points={drawn.map(i=>points[i].x+','+points[i].y).join(' ')} fill="none" stroke="#315DAB" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round"/>
      {points.map((p,i)=><Circle key={i} cx={p.x} cy={p.y} r={drawn.includes(i)?9:6} fill={drawn.includes(i)?'#315DAB':'#8295AD'}/>)}
    </Svg></View>
  </View><Text style={styles.hint}>Connect at least four dots without lifting your finger.</Text></View>;
}
const styles=StyleSheet.create({wrap:{alignItems:'center'},pad:{width:SIZE,height:SIZE},hint:{color:'#64748B',fontSize:12,textAlign:'center'}});
