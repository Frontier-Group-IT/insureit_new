"use client";
import { useRef, useState, type ReactEventHandler } from "react";
import { vehicleArtworkBounds } from "@/lib/vehicle-artwork-bounds";

type Bounds = ReturnType<typeof vehicleArtworkBounds>;
const boundsCache = new Map<string, Bounds>();
function rememberBounds(key:string,bounds:Bounds){
 if(boundsCache.size>=256)boundsCache.delete(boundsCache.keys().next().value!);
 boundsCache.set(key,bounds);
}
type Props={src:string;alt:string;className?:string;onError?:ReactEventHandler<HTMLImageElement>};

// Keep the original image available if a source cannot be safely analyzed (including CORS).
export function FittedVehicleArtwork(props:Props){return <Artwork key={props.src} {...props}/>;}
function Artwork({src,alt,className,onError}:Props){
 const output=useRef<HTMLCanvasElement>(null);
 const [ready,setReady]=useState(false);
 function fit(image:HTMLImageElement){
  const canvas=output.current;
  if(!canvas||!image.naturalWidth||!image.naturalHeight)return;
  try{
   const scale=Math.min(1,512/Math.max(image.naturalWidth,image.naturalHeight));
   const sample=document.createElement("canvas");
   sample.width=Math.max(1,Math.round(image.naturalWidth*scale));
   sample.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const key=JSON.stringify([src,image.naturalWidth,image.naturalHeight]);
   // Only cache immutable/versioned artwork URLs; account/vehicle endpoints may change in place.
   const cacheable=/[?&]v=/.test(src)||/\/vehicle-images\//.test(src);
   let bounds=cacheable?boundsCache.get(key):undefined;
   if(bounds===undefined){
    const context=sample.getContext("2d",{willReadFrequently:true});
    if(!context)return;
    context.drawImage(image,0,0,sample.width,sample.height);
    bounds=vehicleArtworkBounds(context.getImageData(0,0,sample.width,sample.height).data,sample.width,sample.height);
    if(cacheable)rememberBounds(key,bounds);
   }
   if(!bounds)return;
   const sx=image.naturalWidth/sample.width,sy=image.naturalHeight/sample.height;
   const left=Math.floor(bounds.left*sx),top=Math.floor(bounds.top*sy);
   const right=Math.min(image.naturalWidth,Math.ceil((bounds.left+bounds.width)*sx));
   const bottom=Math.min(image.naturalHeight,Math.ceil((bounds.top+bounds.height)*sy));
   const width=right-left,height=bottom-top;
   const cap=Math.min(1,1200/Math.max(width,height));
   canvas.width=Math.max(1,Math.round(width*cap));canvas.height=Math.max(1,Math.round(height*cap));
   const target=canvas.getContext("2d");if(!target)return;
   target.drawImage(image,left,top,width,height,0,0,canvas.width,canvas.height);
   if(output.current===canvas)setReady(true);
  }catch{ /* Preserve original image on decoding or canvas security failure. */ }
 }
 return <><img src={src} alt={ready?"":alt} aria-hidden={ready||undefined} className={className} style={{maxWidth:"100%",maxHeight:"100%",minWidth:0,minHeight:0,objectFit:"contain",...(ready?{display:"none"}:{})}} loading="lazy" decoding="async" onError={onError} onLoad={event=>{
  const image=event.currentTarget;
  if(new URL(image.currentSrc,window.location.href).origin===window.location.origin){fit(image);return;}
  const analysis=new Image();analysis.crossOrigin="anonymous";analysis.onload=()=>fit(analysis);analysis.src=image.currentSrc;
 }}/><canvas ref={output} role="img" aria-label={alt} aria-hidden={!ready} className={className} style={{maxWidth:"100%",maxHeight:"100%",minWidth:0,minHeight:0,objectFit:"contain",...(!ready?{display:"none"}:{})}}/></>;
}
