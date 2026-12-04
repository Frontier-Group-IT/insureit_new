import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY='insureit.customer.pattern.v1';
const options={keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
type RecordValue={pattern:string;failures:number;retryAt:number};
export async function getPatternRecord():Promise<RecordValue|null>{
  if(Platform.OS==='web')return null;
  const value=await SecureStore.getItemAsync(KEY,options);
  if(!value)return null;
  const record=JSON.parse(value) as RecordValue;
  if(!validPattern(record.pattern)||!Number.isInteger(record.failures)||record.failures<0||!Number.isFinite(record.retryAt))throw new Error('Pattern storage unavailable');
  return record;
}
export function validPattern(value:string){return /^[0-8]{4,9}$/.test(value)&&new Set(value).size===value.length;}
export async function savePattern(pattern:string){
  if(!validPattern(pattern)||Platform.OS==='web'||!(await SecureStore.isAvailableAsync()))throw new Error('Pattern unavailable');
  await SecureStore.setItemAsync(KEY,JSON.stringify({pattern,failures:0,retryAt:0}),options);
}
export async function clearPattern(){await SecureStore.deleteItemAsync(KEY,options);}
export async function verifyPattern(pattern:string):Promise<{ok:boolean;message:string}>{
  const record=await getPatternRecord();
  if(!record)return {ok:false,message:'Pattern unavailable. Use device authentication.'};
  if(record.retryAt>Date.now())return {ok:false,message:'Too many attempts. Try again in '+Math.ceil((record.retryAt-Date.now())/1000)+' seconds.'};
  if(record.pattern===pattern){
    await SecureStore.setItemAsync(KEY,JSON.stringify({...record,failures:0,retryAt:0}),options);
    return {ok:true,message:''};
  }
  const failures=record.failures+1;
  const retryAt=failures>=5?Date.now()+Math.min(300000,30000*Math.pow(2,Math.min(4,failures-5))):0;
  await SecureStore.setItemAsync(KEY,JSON.stringify({...record,failures,retryAt}),options);
  return {ok:false,message:retryAt?'Too many attempts. Try again later.':'Incorrect pattern. Try again.'};
}
