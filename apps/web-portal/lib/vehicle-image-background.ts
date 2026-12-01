import sharp from "sharp";

// Conservative, edge-connected neutral-white studio matte removal.
// A colored/photographic background, existing transparency, or uncertain edge is left untouched.
export async function removeWhiteVehicleBackground(input:Buffer):Promise<{data:Buffer;changed:boolean;reason:string}> {
 const image=sharp(input,{limitInputPixels:1080000,failOn:"error"});
 const raw=await image.ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width,height,channels}=raw.info;
 if(channels!==4||width<24||height<24)return {data:input,changed:false,reason:"Unsupported image dimensions"};
 const pixels=raw.data,n=width*height;
 let transparent=0;
 for(let i=3;i<pixels.length;i+=4)if(pixels[i]<245)transparent++;
 if(transparent>n*.005)return {data:input,changed:false,reason:"Already has transparency"};
 // Detect only neutral bright studio matte connected to the image border.
 // Do not erase interior pale car panels, highlights, or photographic backgrounds.
 const neutral=(p:number)=>{const i=p*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];return Math.min(r,g,b)>=222&&Math.max(r,g,b)-Math.min(r,g,b)<=17;};
 const corners=[0,width-1,(height-1)*width,width*height-1];
 if(!corners.every(neutral))return {data:input,changed:false,reason:"Corners are not uniform neutral studio background"};
 const mean=corners.reduce((sum,p)=>{const i=p*4;return sum+(pixels[i]+pixels[i+1]+pixels[i+2])/3;},0)/4;
 const white=(p:number)=>{if(!neutral(p))return false;const i=p*4;return Math.abs((pixels[i]+pixels[i+1]+pixels[i+2])/3-mean)<=28;};
 let edges=0,whiteEdges=0;
 for(let x=0;x<width;x++){edges+=2;if(white(x))whiteEdges++;if(white((height-1)*width+x))whiteEdges++;}
 for(let y=1;y<height-1;y++){edges+=2;if(white(y*width))whiteEdges++;if(white(y*width+width-1))whiteEdges++;}
 if(whiteEdges/edges<.90)return {data:input,changed:false,reason:"Background is not a continuous neutral studio matte"};
 const visited=new Uint8Array(n),queue=new Int32Array(n);let end=0,start=0;
 const push=(p:number)=>{if(!visited[p]&&white(p)){visited[p]=1;queue[end++]=p;}};
 for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
 for(let y=1;y<height-1;y++){push(y*width);push(y*width+width-1);}
 while(start<end){
  const p=queue[start++],x=p%width,y=(p/width)|0;
  if(x>0)push(p-1);if(x+1<width)push(p+1);if(y>0)push(p-width);if(y+1<height)push(p+width);
 }
 // Reject images where little foreground survives, or the whiteness is only a thin frame.
 if(end<n*.10||end>n*.78)return {data:input,changed:false,reason:"Foreground boundary is uncertain"};
 let left=width,top=height,right=-1,bottom=-1;
 for(let p=0;p<n;p++)if(!visited[p]){const x=p%width,y=(p/width)|0;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 if(right-left<width*.12||bottom-top<height*.12||left<2||top<2||right>=width-2||bottom>=height-2)
  return {data:input,changed:false,reason:"Vehicle touches image border"};
 for(let p=0;p<n;p++)if(visited[p])pixels[p*4+3]=0;
 const data=await sharp(pixels,{raw:{width,height,channels:4}}).webp({quality:82,effort:4}).toBuffer();
 return {data,changed:true,reason:"White background removed"};
}
