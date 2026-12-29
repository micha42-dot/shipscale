import {ships} from './data/catalog.js';
import {D,WORLD,num,mercator,munich,gps,distance,distanceLabel,offset,project,coordinates,clamp,pinch} from './geo.js';
import {model,blueprint,extent,shipView} from './model.js';
import {cartography,buildingAt} from './map.js';
import {paint,referencePoints,lineText} from './overlays.js';
import {initLibrary,initSearch,help,details,share} from './dialogs.js';
import {initial,readView} from './view.js';

const $=q=>document.querySelector(q);
const all=q=>[...document.querySelectorAll(q)];
const scene=$('#scene'),canvas=$('#ship');
const compact=matchMedia('(max-width:850px), (max-width:1000px) and (max-height:565px)');
const shortScreen=matchMedia('(max-width:1000px) and (max-height:565px) and (orientation:landscape)');
const home={...initial,ship:ships[0],anchor:munich,address:'Marienplatz, Munich'};
const s={...home,center:munich,scale:1,mode:'map',measure:[],building:null,focus:null,location:null};
let data,sprite,scheduled=false,autoFit=true,refreshTimer,geoWatch=null;
let width,height,cx,cy,availW,availH;
const icons=()=>lucide.createIcons({attrs:{'aria-hidden':'true'}});
function toast(text,ms=3200) {
  clearTimeout(refreshTimer);$('#toast').textContent=text;$('#toast').hidden=false;
  refreshTimer=setTimeout(()=>$('#toast').hidden=true,ms);
}
const drawMap=cartography($('#ground'),redraw);
let mapKey='';
function redraw() {
  mapKey='';
  request();
}
function request(){
  if(!scheduled){scheduled=true;requestAnimationFrame(render)}
}
function layout(){
  width=scene.clientWidth;height=scene.clientHeight;
  const mobile=compact.matches, dock=mobile&&!shortScreen.matches;
  const panel=$('#left').getBoundingClientRect();
  const left=dock?12:panel.right+(mobile?6:18),right=mobile?(height<620?82:54):91;
  const contextHeight=$('#context').offsetHeight;
  const bottom=dock?scene.getBoundingClientRect().bottom-panel.top+24+(contextHeight?contextHeight+10:0):mobile?78:108;
  if(dock){
    $('#stage').style.setProperty('--summary-height',panel.height+'px');
    $('#stage').style.setProperty('--tool-height',(contextHeight?contextHeight+10:0)+'px');
  }
  const top=mobile?16:15;
  availW=Math.max(150,width-left-right);availH=Math.max(130,height-bottom-top);
  cx=left+availW/2;cy=top+availH/2;
}
function projection(){return project(s,width,height,cx,cy)}
function updateFit(){
  const {length:L,width:W,height:H}=s.ship;
  const rot=(s.heading-s.bearing)*D,cos=Math.abs(Math.cos(rot)),sin=Math.abs(Math.sin(rot));
  const pad=compact.matches?48:85;
  const bw=W*cos+L*sin,bh=(W*sin+L*cos)*Math.cos(s.pitch*D);
  const hh=s.projection==='ground'?0:H*Math.sin(s.pitch*D);
  s.scale=Math.min((availW-pad)/bw,(availH-pad*.85)/(bh+hh*.76));
  s.center=[...s.anchor];
  // Keep the entire height in frame, while leaving room for the ground footprint.
  const shift=hh*s.scale*.42;
  s.center=projection().world(cx,cy-shift);
}
function fit(){autoFit=true;updateFit();request()}
function render(){
  scheduled=false;
  const mobile=compact.matches;
  const p=projection();
  const key=[p.w,p.h,p.a,p.b,p.c,p.d,s.center,s.layer].join('/');
  if(key!==mapKey){drawMap(p,s.layer);mapKey=key}
  const view=shipView(p,s);
  const {angle,pitch,ground}=view;
  const length=mobile?(pointers.size>=2?440:820):1550;
  if(!sprite||angle!==sprite.angle||pitch!==sprite.pitch||ground!==sprite.ground||length!==sprite.length) {
    const {w,h}=extent(data,angle,pitch);
    const k=length/Math.max(w,h);
    const image=blueprint(canvas,data,angle,pitch,Math.max(20,Math.round(w*k)+10),Math.max(20,Math.round(h*k)+10),{ground});
    sprite={...image,angle,pitch,ground,length};
    canvas.classList.toggle('footprint',ground);
    canvas.style.width=canvas.width+'px';canvas.style.height=canvas.height+'px';
  }
  canvas.style.transform='matrix('+view.matrix(sprite).join(',')+')';
  paint(p,s,mobile,view);
  if(s.refs){
    referencePoints(s).forEach(({point},i)=>{
      const marker=$('#markers').children[i];
      const [x,y]=p.xy(point);
      marker.style.left=x+'px';marker.style.top=y+'px';
      marker.classList.toggle('selected',s.focus===i);
    });
  }
}
function resize(){
  layout();
  if(autoFit)updateFit();
  profile();redraw();
}
// A wrapped name or an expanded sheet changes the unobscured area on phones.
if(typeof ResizeObserver!=='undefined') {
  const dockObserver=new ResizeObserver(()=>{
    if(!compact.matches)return;
    layout();
    if(autoFit)updateFit();
    request();
  });
  dockObserver.observe($('#left'));
  dockObserver.observe($('#context'));
}
function profile(){
  if(!$('#profile').offsetWidth)return;
  blueprint($('#profile canvas'),data,270,82,$('#profile').offsetWidth*2,$('#profile').clientHeight*2,{mini:true});
}
function range(id,output,value,unit='°'){
  const input=$(id);
  input.value=Math.round(value);
  input.style.setProperty('--progress',value/Number(input.max)*100+'%');
  $(output).textContent=Math.round(value)+unit;
}
function updateTransparency(){
  range('#transparency','#transparencyValue',s.transparency,'%');
  canvas.style.opacity=(100-s.transparency)/100;
  const name=s.projection==='ground'?'Footprint':'3D';
  $('#currentProjection').textContent=s.transparency===100?'Hidden':name;
}
function controls(){
  range('#heading','#deg',s.heading);
  range('#pitch','#pitchDeg',s.pitch);
  updateTransparency();
  $('#dims').checked=s.dims;$('#refs').checked=s.refs;
  $('#markers').hidden=!s.refs;
  $('#compass svg').style.transform='rotate('+(-s.bearing)+'deg)';
  for(const [el,active] of [[$('#flat'),s.pitch===0],[$('#tilt'),s.pitch>0&&s.projection==='spatial'],
    ...all('[data-projection]').map(b=>[b,b.dataset.projection===s.projection]),
    ...all('[data-layer]').map(b=>[b,b.dataset.layer===s.layer]),
    ...all('[data-mode]').map(b=>[b,b.dataset.mode===s.mode])]){
    el.classList.toggle('active',active);el.setAttribute('aria-pressed',active);
  }
  scene.className=s.mode;
  request();
}
function select(ship){
  s.ship=ship;
  data=model(ship);
  sprite=null;
  $('#name').textContent=ship.name;$('#franchise').textContent=ship.franchise;
  $('#shipIndex').textContent=(ships.indexOf(ship)+1)+' / '+ships.length;
  $('#variant').textContent=ship.variant;
  $('#dimensions').innerHTML=['length','width','height'].map((key,i)=>{
    const text=lineText(ship,key).replace('≈ ','≈').replace(/ (k?m)$/,' <span>$1</span>');
    const long=text.replace(/<[^>]*>/g,'').length>=8;
    return '<div title="'+(ship.estimated.includes(key)?'Estimate':'Source dimension')+'"><small data-short="'+['L','W','H'][i]+'">'+['Length','Width','Height'][i]+'</small><b '+(long?'class="long"':'')+'>'+text+'</b></div>';
  }).join('');
  s.focus=null;
  s.measure=[];
  profile();context();fit();
}
function cycle(step){select(ships[(ships.indexOf(s.ship)+step+ships.length)%ships.length])}

function setMode(mode){
  s.mode=mode;s.focus=null;
  if(mode==='height'&&(s.projection==='ground'||s.pitch===0)){
    s.projection='spatial';
    if(s.pitch===0)s.pitch=initial.pitch;
    if(autoFit)updateFit();
  }
  if(mode==='height'&&!s.building) {
    s.building={point:offset(s.anchor,s.heading,-s.ship.width*.42,-s.ship.length*.35),value:15,manual:true};
  }
  if(mode==='move'||mode==='measure'||mode==='height')s.refs=false;
  if(compact.matches)openSettings(false);
  context();controls();
}
const closeBtn='<button class="icon" aria-label="Close" data-action="close"><i data-lucide="x"></i></button>';
function context(){
  let html='';
  if(s.refs&&s.focus!==null){
    const target=referencePoints(s)[s.focus];
    const [lon,lat]=gps(target.point);
    const current=s.location?distanceLabel(Math.round(distance(s.location.point,target.point)))+' away · GPS ±'+Math.round(s.location.accuracy)+' m':'Enable location to see the distance';
    html='<div class="row"><strong>'+target.name+'</strong><small>'+coordinates(target.point)+'</small>'+closeBtn+'</div>'+
      '<div class="row"><small>'+current+'</small></div><div class="row"><button data-action="track">'+(geoWatch===null?'Track location':'Stop GPS')+'</button><a href="https://www.google.com/maps/dir/?api=1&travelmode=walking&destination='+lat+','+lon+'" rel="noopener noreferrer" target="_blank">Walking directions ↗</a></div>';
  } else if(s.mode==='move'){
    html='<div class="row"><span>Drag the ship or tap to place its center.</span>'+closeBtn+'</div><div class="row"><small>'+coordinates(s.anchor)+'</small><button data-action="fit">Recenter</button></div>';
  } else if(s.mode==='measure') {
    const count=s.measure.length;
    html='<div class="row">'+(count===2?'<strong class="number">'+distanceLabel(Math.round(distance(...s.measure)*100)/100)+'</strong><small>Straight line</small><button data-action="clear">Measure again</button>':'<span>'+(count?'Select an end point on the map':'Select a starting point on the map')+'</span>')+closeBtn+'</div>';
  } else if(s.mode==='height'){
    const {value,pending,manual,footprint}=s.building;
    const label=pending?'Looking up building…':!manual?'Height estimated from OpenStreetMap':footprint?'Custom height':'Tap a building or enter its height';
    html='<div class="row"><strong>Building height</strong><label><input id="buildingHeight" aria-label="Building height in meters" type="number" step="any" min=".1" max="10000" value="'+value+'"> m</label>'+closeBtn+'</div>'+
      '<div class="row"><small>'+label+'</small></div><div class="row"><span>Ship height '+lineText(s.ship,'height')+'</span><b id="times">'+num(s.ship.height/value)+' ×</b></div>';
  } else if(s.refs){
    html='<div class="row"><span>Select a reference point for walking directions.</span>'+closeBtn+'</div>';
  } else if(geoWatch!==null){
    html='<div class="row"><span>GPS active</span><button data-action="track">Stop GPS</button></div>';
  }
  $('#context').hidden=!html;
  $('#context').innerHTML=html;
  if(html)lucide.createIcons({root:$('#context')});
}
$('#context').onclick=e=>{
  const action=e.target.closest('button')?.dataset.action;
  if(!action)return;
  if(action==='close'){
    if(s.focus!==null){s.focus=null}
    else if(s.refs){s.refs=false}
    else setMode('map');
  } else if(action==='clear')s.measure=[];
  else if(action==='fit')fit();
  else if(action==='track')track();
  controls();context();
};
$('#context').oninput=e=>{
  if(e.target.id!=='buildingHeight')return;
  const n=e.target.valueAsNumber;
  if(!Number.isFinite(n)||n<.1||n>10000)return;
  s.building={...s.building,value:n,pending:false,manual:true};
  $('#times').textContent=num(s.ship.height/n)+' ×';
  $('#context small').textContent='Custom height';request();
};
$('#context').onchange=e=>{if(e.target.id==='buildingHeight')e.target.value=s.building.value};
async function setBuilding(point){
  const item=s.building={point,value:s.building?.value||15,pending:true,manual:true};
  context();request();
  let b;
  try { b=await buildingAt(point) } catch { /* the manual height remains available */ }
  if(s.building!==item)return;
  item.pending=false;
  if(b?.footprint)item.footprint=b.footprint;
  if(b?.value>0){item.value=b.value;item.manual=false}
  else toast('No building height found. Enter the height manually.');
  if(s.mode==='height'){context();request()}
}
function relocate(point,name){
  s.address=name;s.anchor=point;
  s.building=null;s.measure=[];
  $('#address').value=name;
  setMode('map');fit();
}
function getPosition(pos){
  const {longitude,latitude,accuracy}=pos.coords;
  return {point:mercator(longitude,latitude),accuracy};
}
function gpsError(err){
  if(geoWatch!==null){navigator.geolocation.clearWatch(geoWatch);geoWatch=null}
  context();
  toast(err.code===1?'Location access denied. Enable it in your browser settings.':'Location unavailable. Search for a place or pan the map.',5200);
}
function track(){
  if(geoWatch!==null){
    navigator.geolocation.clearWatch(geoWatch);geoWatch=null;s.location=null;
    request();context();return;
  }
  if(!navigator.geolocation){toast('Location requires HTTPS or localhost.');return}
  geoWatch=navigator.geolocation.watchPosition(pos=>{
    s.location=getPosition(pos);context();request();
  },gpsError,{enableHighAccuracy:true,timeout:18000});
}
$('#locate').onclick=()=>{
  if(!navigator.geolocation){toast('Location requires HTTPS or localhost.');return}
  toast('Finding your location…');
  navigator.geolocation.getCurrentPosition(pos=>{
    s.location=getPosition(pos);relocate(s.location.point,'My location');
    toast('GPS accuracy ±'+Math.round(pos.coords.accuracy)+' m');
  },gpsError,{enableHighAccuracy:true,timeout:16000});
};
referencePoints(s).forEach(({name},i)=>{
  const button=document.createElement('button');
  button.textContent=name;button.onclick=()=>{s.focus=i;context();request()};
  $('#markers').append(button);
});

function setHeading(angle){
  s.heading=(angle+360)%360;
  if(autoFit)updateFit();
  controls();
  if(s.focus!==null)context();
}
function setProjection(value,{reframe=false}={}){
  if(compact.matches)openSettings(false);
  s.projection=value;
  if(reframe&&s.transparency===100)s.transparency=initial.transparency;
  if(value==='spatial'&&(reframe||s.pitch===0))s.pitch=initial.pitch;
  if(value==='ground'&&s.mode==='height')setMode('map');
  if(reframe||autoFit)fit();
  controls();
}
function setPitch(value,bearing=s.bearing){
  s.pitch=value;
  s.bearing=(bearing+360)%360;
  if(value===0&&s.mode==='height')setMode('map');
  if(autoFit)updateFit();
  controls();
}
function rotate(angle){
  setPitch(s.pitch,angle);
}
function maxScale(){return Math.max(110,availW/Math.max(s.ship.length,s.ship.width)*3)}
function zoom(factor,x=cx,y=cy){
  const q=projection().world(x,y);
  s.scale=clamp(s.scale*factor,.0003,maxScale());
  const r=projection().world(x,y);
  s.center=[s.center[0]+q[0]-r[0],s.center[1]+q[1]-r[1]];
  autoFit=false;request();
}
function pan(dx,dy){
  s.center=projection().world(cx-dx,cy-dy);
  s.center[1]=clamp(s.center[1],-WORLD/2+1000,WORLD/2-1000);
  autoFit=false;request();
}
function openSettings(open){
  $('#toggleSetup').setAttribute('aria-expanded',open);
  $('#settings').hidden=!open;
}
$('#toggleSetup').onclick=()=>openSettings($('#settings').hidden);
all('[data-projection]').forEach(b=>b.onclick=()=>setProjection(b.dataset.projection));
$('#heading').oninput=e=>setHeading(+e.target.value);
$('#transparency').oninput=e=>{
  s.transparency=+e.target.value;
  updateTransparency();
};
$('#dims').onchange=e=>{s.dims=e.target.checked;request()};
$('#refs').onchange=e=>{
  s.refs=e.target.checked;
  setMode('map');
};
$('#next').onclick=()=>cycle(1);
$('#prev').onclick=()=>cycle(-1);
$('#details').onclick=()=>details(s.ship,data);
$('#help').onclick=()=>help();
$('#credits').onclick=()=>help(true);
$('#share').onclick=()=>share(s,toast);
$('#zoomIn').onclick=()=>zoom(1.38);
$('#zoomOut').onclick=()=>zoom(1/1.38);
$('#flat').onclick=()=>setPitch(0);
$('#tilt').onclick=()=>setProjection('spatial',{reframe:true});
$('#pitch').oninput=e=>setPitch(+e.target.value);
$('#frame').onclick=fit;
function openLayers(open) {
  $('#layersMenu').hidden=!open;
  $('#layers').setAttribute('aria-expanded',open);
}
$('#layers').onclick=()=>openLayers($('#layersMenu').hidden);
all('[data-layer]').forEach(b=>b.onclick=()=>{s.layer=b.dataset.layer;controls();openLayers(false)});
all('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
$('#reset').onclick=()=>{
  Object.assign(s,initial,{measure:[],building:null,focus:null});
  setMode('map');fit();toast('View reset');
};
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#layersMenu,#layers'))openLayers(false);
  if(compact.matches&&!e.target.closest('#setup,#scene'))openSettings(false);
});
const compass=$('#compass');
let turn;
compass.onpointerdown=e=>{
  compass.setPointerCapture(e.pointerId);
  turn={x:e.clientX,bearing:s.bearing};
};
compass.onpointermove=e=>{if(turn&&Math.abs(e.clientX-turn.x)>3)rotate(turn.bearing+e.clientX-turn.x)};
compass.onpointerup=e=>{if(turn&&Math.abs(e.clientX-turn.x)<4)rotate(0);turn=null};
compass.onpointercancel=()=>turn=null;
compass.onclick=e=>{if(e.detail===0)rotate(0)};

const pointers=new Map();
let gesture;
const pixel=e=>[e.clientX,e.clientY-scene.getBoundingClientRect().top];
scene.oncontextmenu=e=>e.preventDefault();
scene.onpointerdown=e=>{
  if(e.target.closest('button'))return;
  scene.setPointerCapture(e.pointerId);
  const pos=pixel(e);
  pointers.set(e.pointerId,pos);
  gesture={pos,start:pos,rotate:e.button===2||e.shiftKey,drag:false};
  if(pointers.size>1)gesture.drag=gesture.multi=true;
};
scene.onpointermove=e=>{
  if(!pointers.has(e.pointerId)||!gesture)return;
  const prev=pointers.get(e.pointerId),pos=pixel(e);
  pointers.set(e.pointerId,pos);
  const dx=pos[0]-prev[0],dy=pos[1]-prev[1];
  if(Math.hypot(pos[0]-gesture.start[0],pos[1]-gesture.start[1])>3)gesture.drag=true;
  if(!gesture.drag)return;
  if(pointers.size===2) {
    const other=[...pointers.values()].find(v=>v!==pos);
    const change=pinch(s,projection(),prev,pos,other,maxScale());
    if(!change)return;
    autoFit=false;
    Object.assign(s,change);
    $('#compass svg').style.transform='rotate('+(-s.bearing)+'deg)';
    request();
  } else if(gesture.multi){
    if(pointers.size===1)pan(dx,dy);
  } else if(gesture.rotate){
    setPitch(clamp(s.pitch-dy*.27,0,72),s.bearing-dx*.35);
  } else if(s.mode==='move'){
    const pr=projection();
    const [u,v]=pr.xy(s.anchor);
    s.anchor=pr.world(u+dx,v+dy);
    autoFit=false;
    context();request();
  } else pan(dx,dy);
};
scene.onpointerup=e=>{
  if(!pointers.delete(e.pointerId)||!gesture)return;
  if(gesture.multi)request();
  if(!gesture.drag&&!gesture.rotate){
    const point=projection().world(...pixel(e));
    if(s.mode==='move'){s.anchor=point;autoFit=false;context();request()}
    if(s.mode==='measure'){
      if(s.measure.length===2)s.measure=[];
      s.measure.push(point);context();request();
    }
    if(s.mode==='height')setBuilding(point);
  }
  if(!pointers.size)gesture=null;
};
scene.onpointercancel=e=>{pointers.delete(e.pointerId);if(!pointers.size)gesture=null;request()};
scene.addEventListener('wheel',e=>{
  e.preventDefault();
  zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?20:1),-300,300)*.0019),...pixel(e));
},{passive:false});
scene.ondblclick=e=>{if(s.mode==='map'&&!e.target.closest('button'))zoom(1.7,...pixel(e))};
window.addEventListener('keydown',e=>{
  if($('dialog[open]')||e.target.closest('input,select,#location'))return;
  const move={ArrowRight:[-60,0],ArrowLeft:[60,0],ArrowUp:[0,60],ArrowDown:[0,-60]};
  if(move[e.key]){pan(...move[e.key]);e.preventDefault()}
  if(e.key==='+'||e.key==='=')zoom(1.3);
  if(e.key==='-')zoom(1/1.3);
  if(e.key==='Escape'){openLayers(false);setMode('map')}
});
function restore(){
  const view=readView(location.hash)||home;
  Object.assign(s,view,{mode:'map',building:null});
  $('#address').value=s.address;
  select(s.ship);controls();
}
layout();
initLibrary(select);initSearch(s,relocate);
openSettings(!compact.matches);
compact.onchange=()=>{openSettings(!compact.matches);autoFit=true;resize()};
window.addEventListener('resize',resize);
window.addEventListener('hashchange',restore);
document.fonts.ready.then(request);
icons();restore();
