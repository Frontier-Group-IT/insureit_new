// Detect only near-white or transparent outer margins; preserve uncertain/complex images.
export function vehicleArtworkBounds(data: Uint8ClampedArray, width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 8 || height < 8 || data.length !== width * height * 4) return null;
  // Transparent artwork can contain white vehicles: never treat opaque white as empty in that case.
  const transparent = [[0,0],[width-1,0],[0,height-1],[width-1,height-1]].every(([x,y]) => data[(y*width+x)*4+3] <= 12);
  const blank = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return data[i + 3] <= 12 || (!transparent && data[i] >= 245 && data[i+1] >= 245 && data[i+2] >= 245);
  };
  // Do not infer boundaries on photos or colored backgrounds.
  if (!blank(0,0) || !blank(width-1,0) || !blank(0,height-1) || !blank(width-1,height-1)) return null;
  let left=width, right=-1, top=height, bottom=-1;
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    if (!blank(x,y)) { left=Math.min(left,x); right=Math.max(right,x); top=Math.min(top,y); bottom=Math.max(bottom,y); }
  }
  if(right<left || bottom<top || right-left+1<width*.08 || bottom-top+1<height*.08) return null;
  // Leave a protective margin around the detected artwork, including soft shadows.
  const pad=Math.ceil(Math.max(right-left+1,bottom-top+1)*.07)+2;
  left=Math.max(0,left-pad); top=Math.max(0,top-pad);
  right=Math.min(width-1,right+pad); bottom=Math.min(height-1,bottom+pad);
  if ((right-left+1)*(bottom-top+1)>=width*height*.92) return null;
  return {left,top,width:right-left+1,height:bottom-top+1};
}
