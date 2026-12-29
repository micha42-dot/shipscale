import {D, num, distanceLabel, distance, offset, meters} from './geo.js';
import {sizeCanvas,landmarks} from './map.js';
const hot='#ffc47d',white='#f6f9ff',accent='#d2fb63';
function line(ctx,pts,color,width=1,dash=[]) {
  ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width;
  for(const [x,y] of pts)ctx.lineTo(x,y);
  ctx.stroke();ctx.setLineDash([]);
}
function dot(ctx,[x,y],size,color,stroke) {
  ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke()}
}
function tag(ctx,pt,text,color=white,small=false) {
  const size=small?12:14;
  ctx.font='600 '+size+'px Inter, sans-serif';
  const w=Math.ceil(ctx.measureText(text).width)+19,h=size+12;
  const x=Math.round(pt[0]),y=Math.round(pt[1]);
  ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,6);
  ctx.fillStyle='#16191ef5';ctx.fill();
  ctx.lineWidth=1;ctx.strokeStyle=color+'59';ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,x,y+.5);
}
export function lineText(ship,key) {
  return (ship.estimated.includes(key)?'≈ ':'')+distanceLabel(ship[key]);
}
export function referencePoints(s) {
  const {length:L,width:W}=s.ship;
  return [['Bow',0,-L/2],['Stern',0,L/2],['Port',-W/2,0],['Starboard',W/2,0]]
    .map(([name,x,z])=>({name,point:offset(s.anchor,s.heading,x,z)}));
}
function dimensions(ctx,p,s,small) {
  const {length:L,width:W,height:H}=s.ship;
  const a=(s.heading-s.bearing)*D;
  const nearX=Math.sin(a)>=0?1:-1;
  const nearZ=Math.cos(a)>=0?1:-1;
  const dx=nearX*(W/2+Math.min(32/p.scale,L*.075)),dz=nearZ*(L/2+Math.min(30/p.scale,L*.065));
  const lA=p.local(dx,-L/2),lB=p.local(dx,L/2);
  const wA=p.local(-W/2,dz),wB=p.local(W/2,dz);
  const hA=p.local(dx,-nearZ*L/2),hB=p.local(dx,-nearZ*L/2,H);
  const dim=(start,end,key,frac=.5)=>{
    const x=end[0]-start[0],y=end[1]-start[1],len=Math.hypot(x,y);
    if(len<18)return;
    const tx=5*y/len,ty=-5*x/len;
    line(ctx,[start,end],accent,1.25);
    for(const [u,v] of [start,end]){
      line(ctx,[[u+tx,v+ty],[u-tx,v-ty]],accent,1.5);
      dot(ctx,[u,v],2,accent);
    }
    const label=[start[0]+x*frac,start[1]+y*frac];
    if(key==='height'){
      const direction=Math.sign(dx*Math.cos(a)+nearZ*L/2*Math.sin(a));
      // Allow for the controls at the right edge, even on a narrow tablet.
      label[0]+=direction*(small||label[0]>p.w-145?-18:27);
    }
    tag(ctx,label,lineText(s.ship,key),accent,small);
  };
  ctx.save();
  ctx.shadowColor='#000a';ctx.shadowBlur=3;
  for(const sign of [-1,1]) {
    const z=sign*L/2,x=sign*W/2;
    line(ctx,[p.local(0,z),p.local(dx,z)],'#fffef6bb',1,[4,5]);
    line(ctx,[p.local(x,0),p.local(x,dz)],'#fffef6bb',1,[4,5]);
    dot(ctx,p.local(x,0),3,'#181c21',accent);dot(ctx,p.local(0,z),3,'#181c21',accent);
  }
  if(s.projection!=='ground'&&p.lift>.05) {
    line(ctx,[p.local(0,-nearZ*L/2,H),hB],'#fffef6bb',1,[4,5]);
    dim(hA,hB,'height');
  }
  dim(lA,lB,'length',s.refs?.5+nearZ*.25:.5);
  dim(wA,wB,'width',s.refs?.5+nearX*.25:.5);
  ctx.restore();
}

function building(ctx,p,s,small) {
  const {point,value,footprint}=s.building;
  const bottom=p.xy(point),top=p.xy(point,value);
  if(footprint)for(const ring of footprint) {
    const base=ring.map(q=>p.xy(q)),roof=ring.map(q=>p.xy(q,value));
    for(let i=1;i<base.length;i++) {
      line(ctx,[base[i-1],base[i],roof[i],roof[i-1],base[i-1]],'#ffa06788',.8);
      ctx.fillStyle='#ff8d4936';ctx.fill();
    }
    line(ctx,roof,hot,1.5);ctx.fillStyle='#ff72393b';ctx.fill();
  }
  if(!footprint){
    const w=small?8:13;
    ctx.fillStyle='#ff7e3c56';ctx.fillRect(top[0]-w,top[1],2*w,bottom[1]-top[1]);
    line(ctx,[[bottom[0]-w,bottom[1]],[top[0]-w,top[1]],[top[0]+w,top[1]],[bottom[0]+w,bottom[1]]],hot);
  }
  line(ctx,[bottom,top],hot,2);
  dot(ctx,bottom,4,hot,white);dot(ctx,top,3,hot,white);
  tag(ctx,[top[0],top[1]-20],num(value)+' m',hot,small);
}

export function paint(p,s,small,view) {
  const back=sizeCanvas(document.getElementById('features'),p.w,p.h);
  back.clearRect(0,0,p.w,p.h);
  if(s.layer==='aerial'&&p.k>.11) {
    const used=[];
    back.textBaseline='middle';back.textAlign='center';
    back.font='500 '+(small?10:12)+'px Inter,sans-serif';
    for(const [name,q] of landmarks) {
      const [x,y]=p.xy(q);
      if(x<(small?50:60)||y<9||x>p.w-60||y>p.h-20||
        (!small&&x<document.getElementById('left').getBoundingClientRect().right+50&&y<document.getElementById('left').getBoundingClientRect().bottom)||
        used.some(([u,v])=>Math.abs(u-x)<140&&Math.abs(v-y)<55))continue;
      if(Math.hypot(x-view.x,(y-view.y)*1.3)<Math.max(s.ship.width,s.ship.length)*p.scale*.47)continue;
      used.push([x,y]);
      back.lineJoin='round';back.strokeStyle='#14201db3';back.lineWidth=3.5;
      back.strokeText(name,x,y);back.fillStyle='#fffef6e6';back.fillText(name,x,y);
    }
  }
  const ctx=sizeCanvas(document.getElementById('guides'),p.w,p.h);
  ctx.clearRect(0,0,p.w,p.h);
  if(s.dims)dimensions(ctx,p,s,small);
  if(s.mode==='move'){
    const [x,y]=p.xy(s.anchor);
    dot(ctx,[x,y],17,'#171c23ed',hot);
    for(const angle of [0,Math.PI/2,Math.PI,1.5*Math.PI]){
      const ax=Math.cos(angle),ay=Math.sin(angle);
      line(ctx,[[x,y],[x+10*ax,y+10*ay]],white,1.6);
      line(ctx,[[x+6*ax-4*ay,y+6*ay+4*ax],[x+10*ax,y+10*ay],[x+6*ax+4*ay,y+6*ay-4*ax]],white,1.6);
    }
  }
  if(s.mode==='measure'&&s.measure.length) {
    const v=s.measure.map(q=>p.xy(q));
    if(v.length===2) {
      line(ctx,v,'#301308d9',4);line(ctx,v,hot,2);
      tag(ctx,[(v[0][0]+v[1][0])/2,(v[0][1]+v[1][1])/2],distanceLabel(Math.round(distance(...s.measure)*100)/100),hot,small);
    }
    for(const q of v)dot(ctx,q,5,hot,white);
  }
  if(s.mode==='height'&&s.building)building(ctx,p,s,small);
  if(s.location) {
    const q=p.xy(s.location.point);
    const acc=s.location.accuracy*p.k/meters(s.location.point);
    ctx.beginPath();ctx.ellipse(...q,acc,acc*p.tilt,0,0,Math.PI*2);
    ctx.fillStyle='#4092ff38';ctx.fill();
    dot(ctx,q,7,'#4297ff',white);
    if(s.focus!==null&&s.refs)line(ctx,[q,p.xy(referencePoints(s)[s.focus].point)],hot,2,[5,6]);
  }
  const desired=(small?65:100)/p.scale;
  const factor=10**Math.floor(Math.log10(desired));
  const m=([5,2,1].find(a=>a*factor<=desired)||1)*factor;
  document.querySelector('#scale div').style.width=m*p.scale+'px';
  document.querySelector('#scale span').textContent=distanceLabel(m);
}
