// Conservative pixel-only audit: opaque images need review/removal; a small
// transparent patch is not proof that the remaining background was removed.
export function classifyVehicleAlpha(pixels: Uint8ClampedArray | Uint8Array,width:number,height:number):"background"|"review"|"transparent" {
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||pixels.length!==width*height*4)throw new Error("Invalid image pixels");
 let clear=0,edgeClear=0,edgeTotal=0,opaque=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const a=pixels[(y*width+x)*4+3];
  if(a<=8)clear++;
  if(a>=250)opaque++;
  if(x===0||y===0||x===width-1||y===height-1){edgeTotal++;if(a<=8)edgeClear++;}
 }
 const ratio=clear/(width*height),edge=edgeClear/edgeTotal;
 if(opaque===width*height)return "background";
 if(ratio<0.01||edge<0.5||opaque===0)return "review";
 return "transparent";
}
