export const D = Math.PI/180, WORLD = 40075016.68557849, TILE = WORLD / 16384;
export const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
export const munich = [1288578, -6129694];
export const num = n => n.toLocaleString('en-US',{maximumFractionDigits:2});
export const distanceLabel = m => m >= 10000 ? num(Math.round(m/10)/100)+' km' : num(m)+' m';

// EPSG:3857 with positive screen Y going south. Ground units are metres.
export function mercator(lon,lat) {
  return [lon*WORLD/360,-Math.asinh(Math.tan(clamp(lat,-85.05,85.05)*D))*WORLD/(2*Math.PI)];
}
export function gps([x,y]) {
  return [((x*360/WORLD+540)%360+360)%360-180,Math.atan(Math.sinh(-y*2*Math.PI/WORLD))/D];
}
export function meters([x,y]) {return 1/Math.cosh(y*2*Math.PI/WORLD)}
export function distance(a,b) {
  const [lon,lat] = gps(a), [lon2,lat2] = gps(b);
  return WORLD/Math.PI*Math.asin(Math.min(1,Math.sqrt(Math.sin((lat2-lat)*D/2)**2+
    Math.cos(lat*D)*Math.cos(lat2*D)*Math.sin((lon2-lon)*D/2)**2)));
}
export function offset(anchor,heading,x,z) {
  const c=Math.cos(heading*D)/meters(anchor), s=Math.sin(heading*D)/meters(anchor);
  return [anchor[0]+x*c-z*s,anchor[1]+x*s+z*c];
}
export function project(state,w,h,cx,cy) {
  const {center,anchor,pitch,bearing,scale,heading}=state;
  const sin=Math.sin(bearing*D), cos=Math.cos(bearing*D);
  const tilt=Math.cos(pitch*D), lift=Math.sin(pitch*D);
  const k=scale*meters(anchor);
  const a=k*cos,b=-k*sin*tilt,c=k*sin,d=k*cos*tilt;
  function xy([x,y],alt=0) {
    const dx=x-center[0],dy=y-center[1];
    return [cx+dx*a+dy*c, cy+dx*b+dy*d-alt*scale*lift];
  }
  function world(x,y) {
    const dx=(x-cx)/k,dy=(y-cy)/k/tilt;
    return [center[0]+cos*dx-sin*dy,center[1]+sin*dx+cos*dy];
  }
  const corners=[world(0,0),world(w,0),world(w,h),world(0,h)];
  const xs=corners.map(v=>v[0]),ys=corners.map(v=>v[1]);
  const bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  const local=(x,z,y=0)=>xy(offset(anchor,heading,x,z),y);
  return {a,b,c,d,k,w,h,scale,cx,cy,xy,world,local,bounds,tilt,lift};
}
export function coordinates(point) {
  const [lon,lat]=gps(point);
  return Math.abs(lat).toFixed(5)+'° '+(lat<0?'S':'N')+'   '+Math.abs(lon).toFixed(5)+'° '+(lon<0?'W':'E');
}

// One pointer moves per event. Undo the vertical compression of the map
// before measuring the angle and distance between both fingers.
export function pinch(state,p,from,to,other,maxScale) {
  const vec=pt=>[pt[0]-other[0],(pt[1]-other[1])/p.tilt];
  const [x0,y0]=vec(from),[x1,y1]=vec(to);
  const d0=Math.hypot(x0,y0),d1=Math.hypot(x1,y1);
  if(d0<8||d1<8)return;
  const scale=clamp(state.scale*d1/d0,.0003,maxScale);
  const delta=Math.atan2(y1,x1)-Math.atan2(y0,x0);
  const bearing=(state.bearing-delta/D+720)%360;
  const next=project({...state,scale,bearing},p.w,p.h,p.cx,p.cy);
  const before=p.world(...other),after=next.world(...other);
  const center=state.center.map((v,i)=>v+before[i]-after[i]);
  return {scale,bearing,center};
}
