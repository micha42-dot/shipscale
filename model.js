import * as THREE from './vendor/three.module.min.js';
import {fleet} from './models/fleet.js';
import {enterprise} from './models/enterprise.js';
import {D,clamp} from './geo.js';
const federation = new Set('galaxy nebula constitution excelsior sovereign nx voyager nova california defiant discovery miranda prometheus akira oberth orville olympic-trek danube soyuz norway freedom daedalus-trek'.split(' '));

// Split geometry from rendering so the projection also works without WebGL.
export function model(ship, simple=false) {
  const group=(federation.has(ship.shape)?enterprise:fleet)(THREE,ship);
  group.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(group,true);
  const span=box.getSize(new THREE.Vector3()), center=box.getCenter(new THREE.Vector3());
  const scale=new THREE.Vector3(ship.width/span.x,ship.height/span.y,ship.length/span.z);
  const surfaces=[],lines=[];
  const point=new THREE.Vector3();
  group.traverse(o=>{
    if(!o.geometry) return;
    function positions(g) {
      const buf=g.attributes.position;
      const coords=new Float32Array(buf.count*3);
      for(let i=0;i<buf.count;i++) {
        point.fromBufferAttribute(buf,i).applyMatrix4(o.matrixWorld).sub(center).multiply(scale).toArray(coords,i*3);
      }
      return coords;
    }
    const coords=positions(o.geometry);
    if(o.isMesh) {
      surfaces.push({coords,index:o.geometry.index?.array});
      if(!simple) {
        const edge=new THREE.EdgesGeometry(o.geometry,18);
        lines.push({coords:positions(edge),value:.8});
        edge.dispose();
      }
    } else if(o.isLine) {
      lines.push({coords,value:o.userData.intensity??.7,strip:!o.isLineSegments});
    }
    o.geometry.dispose();
    o.material?.dispose();
  });
  return {surfaces,lines,ship,axisScale:scale.toArray()};
}

// The same orthographic transform as the ground imagery, plus a depth coordinate.
export function transform(heading,pitch) {
  const c=Math.cos(heading*D),s=Math.sin(heading*D),a=Math.cos(pitch*D),b=Math.sin(pitch*D);
  return (x,y,z)=>[x*c-z*s,(z*c+x*s)*a-y*b,(z*c+x*s)*b+y*a];
}
export function extent(data,heading,pitch) {
  const rot=transform(heading,pitch);
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(const {coords:v} of data.surfaces) for(let j=0;j<v.length;j+=3) {
    const [x,y]=rot(v[j],v[j+1],v[j+2]);
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  return {l,r,t,b,w:r-l,h:b-t};
}

// A footprint is the unrotated top view mapped onto the same two ground
// axes as the reference points. Its depth buffer is only used for linework.
export function shipView(p,{ship,heading,bearing,pitch,projection}) {
  const ground=projection==='ground';
  const [x,y]=p.local(0,0,ground?0:ship.height/2);
  const [rightX,rightY]=ground?p.local(1,0):[x+p.scale,y];
  const [aftX,aftY]=ground?p.local(0,1):[x,y+p.scale];
  return {
    x,y,ground,angle:ground?0:heading-bearing,pitch:ground?0:pitch,
    matrix({ox,oy,units}) {
      const a=(rightX-x)*units,b=(rightY-y)*units;
      const c=(aftX-x)*units,d=(aftY-y)*units;
      return [a,b,c,d,x-a*ox-c*oy,y-b*ox-d*oy];
    }
  };
}

// Rasterise the nearest surface. Hidden edges remain visible as faint x-ray lines.
// The result is cached on its own canvas, so moving a ship never re-rasterises it.
export function blueprint(canvas,data,heading,pitch,w,h,{mini=false,ground=false}={}) {
  const {l,r,t,b,w:width,h:height}=extent(data,heading,pitch);
  const fit=Math.min((w-10)/width,(h-10)/height);
  const ox=w/2-(l+r)*fit/2,oy=h/2-(t+b)*fit/2;
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  const rot=transform(heading,pitch);
  const pixels=ctx.createImageData(w,h),rgba=pixels.data;
  const depth=new Float32Array(w*h).fill(-Infinity);
  const pt=(v,j)=>{
    const [x,y,z]=rot(v[j],v[j+1],v[j+2]);
    return [ox+fit*x,oy+fit*y,z*fit];
  };
  function triangle([x0,y0,z0],[x1,y1,z1],[x2,y2,z2]) {
    const ax=x1-x0,ay=y1-y0,az=z1-z0,bx=x2-x0,by=y2-y0,bz=z2-z0;
    const det=ax*by-ay*bx;
    if(Math.abs(det)<.001) return;
    const loX=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),hiX=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)));
    const loY=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),hiY=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)));
    const nx=ay*bz-az*by, ny=az*bx-ax*bz;
    const light=Math.abs(det*.52-nx*.29-ny*.8)/Math.hypot(det,nx,ny);
    const red=ground?160:81+161*light;
    const green=ground?200:96+151*light;
    const blue=ground?55:114+138*light;
    for(let y=loY;y<=hiY;y++) {
      for(let x=loX;x<=hiX;x++) {
        const u=((x-x0)*by-(y-y0)*bx)/det;
        if(u<-.00001||u>1.00001) continue;
        const v=((y-y0)*ax-(x-x0)*ay)/det;
        if(v<-.00001||u+v>1.00001) continue;
        const z=z0+az*u+bz*v, i=y*w+x;
        if(z<=depth[i])continue;
        depth[i]=z;
        const f=i*4;
        rgba[f]=red;rgba[f+1]=green;rgba[f+2]=blue;rgba[f+3]=ground?157:255;
      }
    }
  }
  for(const {coords:v,index} of data.surfaces) {
    const len=index?index.length:v.length/3;
    for(let j=0;j<len;j+=3) triangle(pt(v,(index?index[j]:j)*3),pt(v,(index?index[j+1]:j+1)*3),pt(v,(index?index[j+2]:j+2)*3));
  }
  const span=Math.max(w,h);
  const thick=mini?1:Math.max(1,Math.round(span/(ground?440:820)));
  const tolerance=clamp(span/200,1.8,12);
  for(let i=w*thick;i<depth.length-w*thick;i++) {
    if(!Number.isFinite(depth[i])) continue;
    const delta=depth[i]-Math.min(depth[i-thick],depth[i+thick],depth[i-w*thick],depth[i+w*thick]);
    if(delta>tolerance*3) {
      const f=i*4;
      if(ground){
        rgba[f]=230;rgba[f+1]=255;rgba[f+2]=137;rgba[f+3]=delta===Infinity?255:174;
      } else {
        rgba[f]=49;rgba[f+1]=62;rgba[f+2]=78;rgba[f+3]=255;
      }
    }
  }
  ctx.putImageData(pixels,0,0);
  ctx.lineCap='round';
  ctx.lineJoin='round';
  const strokes=Array.from({length:7},()=>new Path2D());
  for(const {coords:v,value,strip} of data.lines) {
    for(let j=0;j<v.length-3;j+=strip?3:6) {
      const [x,y,z]=pt(v,j),[x1,y1,z1]=pt(v,j+3);
      const n=Math.ceil(Math.hypot(x1-x,y1-y)/14)||1;
      for(let k=0;k<n;k++) {
        const a=k/n,b=(k+1)/n,mid=(a+b)/2;
        const i=Math.round(y+(y1-y)*mid)*w+Math.round(x+(x1-x)*mid);
        const hidden=z+(z1-z)*mid<depth[i]-tolerance;
        const path=strokes[hidden?0:clamp(Math.round(value*6),1,6)];
        path.moveTo(x+(x1-x)*a,y+(y1-y)*a);path.lineTo(x+(x1-x)*b,y+(y1-y)*b);
      }
    }
  }
  strokes.forEach((path,i)=>{
    const f=i/6;
    ctx.lineWidth=mini?1.12:clamp(span/1000,.86,2.4)*(.57+f*.9);
    ctx.strokeStyle=ground?'#f3ffd5':'#253341';
    ctx.globalAlpha=i===0?.055:.13+f*(ground?.72:.56);
    ctx.stroke(path);
  });
  ctx.globalAlpha=1;
  return {ox,oy,units:1/fit};
}
