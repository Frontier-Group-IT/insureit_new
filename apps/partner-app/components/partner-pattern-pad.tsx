import { useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

const GRID=264;
const points=Array.from({length:9},(_,i)=>({x:44+(i%3)*88,y:44+Math.floor(i/3)*88}));
type Point={x:number;y:number};

export function PartnerPatternPad({onComplete,disabled=false}:{onComplete:(pattern:string)=>void;disabled?:boolean}){
  const {width}=useWindowDimensions();
  const size=Math.min(GRID,Math.max(120,width-100));
  const scale=size/GRID;
  const sequence=useRef<number[]>([]);
  const lastTouch=useRef<Point|null>(null);
  const [drawn,setDrawn]=useState<number[]>([]);
  const [finger,setFinger]=useState<Point|null>(null);
  function add(x:number,y:number){
    const index=points.findIndex(p=>Math.hypot(p.x-x,p.y-y)<=25);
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
  function move(x:number,y:number){
    const next={x:x/scale,y:y/scale};
    const prev=lastTouch.current;
    if(prev){
      const steps=Math.max(1,Math.ceil(Math.hypot(next.x-prev.x,next.y-prev.y)/12));
      for(let n=1;n<=steps;n++)add(prev.x+(next.x-prev.x)*n/steps,prev.y+(next.y-prev.y)*n/steps);
    }else add(next.x,next.y);
    lastTouch.current=next;setFinger(next);
  }
  function clear(){sequence.current=[];lastTouch.current=null;setDrawn([]);setFinger(null);}
  const path=drawn.map(i=>points[i]);
  if(finger&&path.length)path.push(finger);
  return <View style={styles.wrap}>
    <View accessible accessibilityLabel="Draw unlock pattern on nine dots" style={{width:size,height:size}}
      onStartShouldSetResponder={()=>!disabled} onMoveShouldSetResponder={()=>!disabled}
      onResponderGrant={event=>{clear();move(event.nativeEvent.locationX,event.nativeEvent.locationY);}}
      onResponderMove={event=>move(event.nativeEvent.locationX,event.nativeEvent.locationY)}
      onResponderRelease={()=>{const value=sequence.current.join('');clear();if(value.length&&!disabled)onComplete(value);}}
      onResponderTerminate={clear} onResponderTerminationRequest={()=>false}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {path.slice(1).map((b,i)=>{const a=path[i],dx=(b.x-a.x)*scale,dy=(b.y-a.y)*scale,len=Math.hypot(dx,dy);return <View key={i} style={{position:'absolute',left:(a.x+b.x)*scale/2-len/2,top:(a.y+b.y)*scale/2-2,width:len,height:4,borderRadius:2,backgroundColor:'#315DAB',transform:[{rotate:Math.atan2(dy,dx)+'rad'}]}}/>;})}
        {points.map((p,i)=><View key={i} style={{position:'absolute',left:p.x*scale-6,top:p.y*scale-6,width:12,height:12,borderRadius:6,backgroundColor:drawn.includes(i)?'#315DAB':'#8295AD'}}/>)}
      </View>
    </View>
    <Text style={styles.hint}>Connect at least four dots without lifting your finger.</Text>
  </View>;
}
const styles=StyleSheet.create({wrap:{alignItems:'center',width:'100%'},hint:{color:'#64748B',fontSize:12,textAlign:'center'}});
