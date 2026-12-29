import {ships} from './data/catalog.js';
import {mercator} from './geo.js';
import {viewHash} from './view.js';
import {model,blueprint} from './model.js';
import {lineText} from './overlays.js';

const $=q=>document.querySelector(q);
const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const asText=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const previews=new Map();
let work=0;
function thumbnails() {
  const turn=++work;
  const list=$('#ships');
  const bounds=list.getBoundingClientRect();
  const queue=[...list.querySelectorAll('canvas:not([data-loaded])')].filter(c=>{
    const rect=c.getBoundingClientRect();return rect.bottom>=bounds.top-110&&rect.top<=bounds.bottom+110;
  });
  const next=()=>{
    if(turn!==work||!queue.length||!$('#library').open)return;
    const c=queue.shift(),id=c.dataset.ship;
    const ship=ships.find(b=>b.id===id);
    c.width=360;c.height=192;
    const ctx=c.getContext('2d');
    if(!previews.has(id)){
      const rendered=document.createElement('canvas');
      blueprint(rendered,model(ship,true),247,57,360,192,{mini:true});
      previews.set(id,rendered);
    }
    ctx.drawImage(previews.get(id),0,0);
    c.dataset.loaded='1';
    requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
}
export function initLibrary(choose) {
  const library=$('#library'),list=$('#ships'),query=$('#query'),group=$('#group'),sort=$('#sort');
  const franchises=[...new Set(ships.map(s=>s.franchise))].sort((a,b)=>a.localeCompare(b,'en'));
  for(const name of franchises)group.add(new Option(name,name));
  const filter=()=>{
    const str=normal(query.value);
    const filtered=ships.filter(s=>(!group.value||s.franchise===group.value)&&normal(s.name+s.variant+s.franchise+s.id).includes(str));
    if(sort.value==='name')filtered.sort((a,b)=>a.name.localeCompare(b.name,'en'));
    if(sort.value==='small'||sort.value==='large')filtered.sort((a,b)=>(a.length-b.length)*(sort.value==='small'?1:-1));
    $('#count').textContent=filtered.length+' / '+ships.length;
    list.innerHTML=filtered.map(s=>'<button data-ship="'+s.id+'" class="'+(s.name===$('#name').textContent?'active':'')+'">'+
      '<div class="row"><small>'+s.franchise+'</small><b>'+lineText(s,'length')+'</b></div><canvas data-ship="'+s.id+'"></canvas><strong>'+s.name+'</strong><small>'+s.variant+'</small></button>').join('')||'<p>No ships found. Try a different name or clear the franchise filter.</p>';
    list.scrollTop=0;thumbnails();
  };
  list.onscroll=thumbnails;
  list.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    library.close();
    choose(ships.find(s=>s.id===b.dataset.ship));
  };
  query.oninput=group.onchange=sort.onchange=filter;
  $('#choose').setAttribute('aria-label',$('#choose').textContent?.trim()||'Choose ship');
  $('#choose').onclick=()=>{
    group.value=query.value='';sort.value='default';
    library.showModal();filter();
    if(innerWidth>850)query.focus();
  };
  for(const d of document.querySelectorAll('dialog')){
    d.querySelector('.close').onclick=()=>d.close();
    d.onclick=e=>{
      if(e.target!==d)return;
      const r=d.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
    };
  }
}

// Accept local landmark names in searches, but always display the English label.
const suggestions=[
  ['Marienplatz, Munich',11.57549,48.1371,'Marienplatz, München'],
  ['Brandenburg Gate, Berlin',13.377704,52.51627,'Brandenburger Tor, Berlin'],
  ['Eiffel Tower, Paris',2.29448,48.85837,'Eiffelturm, Paris'],
  ['Cologne Cathedral, Cologne',6.95828,50.94125,'Kölner Dom, Köln'],
  ['Stephansplatz, Vienna',16.37249,48.20841,'Stephansplatz, Wien'],
  ['Times Square, New York',-73.9853,40.7581],
  ['Paradeplatz, Zurich',8.5397,47.36983],['Rathausmarkt, Hamburg',9.99227,53.55091],
  ['Olympic Stadium, Munich',11.54665,48.17305,'Olympiastadion, München'],
  ['Frankfurt Airport',8.57055,50.03579,'Flughafen, Frankfurt'],
  ['Schlossplatz, Stuttgart',9.1796,48.7785],['Wembley Stadium, London',-.2796,51.55597],
  ['Hauptmarkt, Nuremberg',11.0773,49.4542,'Hauptmarkt, Nürnberg'],['Altmarkt, Dresden',13.73739,51.04918]
];
function localPlaces(query,exact=false) {
  const value=normal(query);
  return suggestions.filter(([name,,,alias])=>[name,alias].some(label=>label&&(
    exact ? normal(label)===value || normal(label.split(',')[0])===value : normal(label).includes(value)
  )));
}
let lastSearch=0;
const searchCache=new Map();
async function geocode(query) {
  if(searchCache.has(query))return searchCache.get(query);
  if(Date.now()-lastSearch<1100)throw Error('Wait a moment and try again.');
  lastSearch=Date.now();
  const encoded=encodeURIComponent(query);
  let rows=[];
  try {
    const res=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=en&q='+encoded,{signal:AbortSignal.timeout(7200)});
    if(!res.ok)throw Error();
    const arr=await res.json();
    rows=arr.map(a=>[a.display_name,Number(a.lon),Number(a.lat)]);
  } catch {
    const res=await fetch('https://photon.komoot.io/api/?lang=en&limit=6&q='+encoded,{signal:AbortSignal.timeout(7500)});
    if(!res.ok)throw Error();
    const obj=await res.json();
    rows=obj.features.map(f=>{
      const a=f.properties;
      return [[a.name,a.street,a.housenumber,a.city,a.country].filter(Boolean).join(', '),...f.geometry.coordinates];
    });
  }
  searchCache.set(query,rows);
  return rows;
}
export function initSearch(state,relocate) {
  const input=$('#address'),menu=$('#results');
  let serial=0;
  const close=()=>{serial++;menu.hidden=true;input.value=state.address;input.blur()};
  function populate(title,rows=[]) {
    menu.hidden=false;
    menu.innerHTML='<small>'+asText(title)+'</small>';
    rows.forEach(([name,lon,lat])=>{
      const btn=document.createElement('button');
      btn.innerHTML='<i data-lucide="map-pin"></i><span>'+asText(name)+'</span>';
      btn.onclick=()=>{close();relocate(mercator(lon,lat),name)};
      menu.append(btn);
    });
    lucide.createIcons({root:menu});
  }
  function local(){
    serial++;
    const value=input.value.trim();
    populate(value?'Press Enter to search worldwide':'Popular places',localPlaces(value).slice(0,6));
  }
  input.onfocus=()=>{input.select();populate('Popular places',suggestions.slice(0,6))};
  input.oninput=local;
  input.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();close()}
    if(e.key==='ArrowDown'){e.preventDefault();menu.querySelector('button')?.focus()}
  };
  menu.onkeydown=e=>{
    if(e.key==='Escape')close();
    if(e.key==='ArrowDown')e.target.nextElementSibling?.focus();
    if(e.key==='ArrowUp')e.target.previousElementSibling?.focus();
  };
  document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!e.target.closest('#location'))close()});
  $('#locate').addEventListener('click',close);
  $('#search').onsubmit=async e=>{
    e.preventDefault();
    const value=input.value.trim();
    if(!value){input.focus();local();return}
    const coords=value.match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/);
    if(coords&&Math.abs(+coords[1])<=85&&Math.abs(+coords[2])<=180) {
      close();relocate(mercator(+coords[2],+coords[1]),value);return;
    }
    const [exact]=localPlaces(value,true);
    if(exact){close();relocate(mercator(exact[1],exact[2]),exact[0]);return}
    const id=++serial;
    populate('Searching for places…');
    try{
      const rows=await geocode(value);
      if(id===serial)populate(rows.length?'Search results · © OpenStreetMap contributors':'No results. Try adding a city or postal code.',rows);
    }catch{
      if(id===serial)populate('Search is unavailable. Try coordinates or a saved place.',localPlaces(value));
    }
  };
}
export function showInfo(title,content){
  const dialog=$('#info');
  dialog.querySelector('h2').textContent=title;
  dialog.querySelector('article').innerHTML=content;
  dialog.showModal();
  dialog.scrollTop=0;
}
const ext=(url,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+asText(url)+'">'+text+' ↗</a>';
// Inspect the same scaled geometry from any angle without moving the map.
function inspectModel(data) {
  const viewer=$('#inspection'), canvas=viewer.querySelector('canvas');
  const angles={perspective:[221,67],front:[180,90],side:[270,90],top:[270,0]};
  let heading,pitch,drag,frame;
  const draw=()=>{
    frame=null;
    // A resize notification may arrive while the dialog is being hidden.
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!canvas.isConnected||!$('#info').open||w<=10||h<=10)return;
    const ratio=drag?1:Math.min(devicePixelRatio||1,2);
    blueprint(canvas,data,heading,pitch,Math.round(w*ratio),Math.round(h*ratio));
  };
  function view(a,p,selected){
    heading=(a+360)%360;
    pitch=Math.max(0,Math.min(p,180));
    for(const b of viewer.querySelectorAll('button')){
      b.setAttribute('aria-pressed',b.dataset.angle===selected);
    }
    if(frame==null)frame=requestAnimationFrame(draw);
  }
  for(const button of viewer.querySelectorAll('button')){
    const name=button.dataset.angle;
    button.onclick=()=>{
      view(...angles[name],name);
      viewer.scrollIntoView({block:'nearest'});
    };
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,a:heading,p:pitch};
  };
  canvas.onpointermove=e=>{
    if(drag&&e.isPrimary)view(drag.a-(e.clientX-drag.x)*.65,drag.p-(e.clientY-drag.y)*.65);
  };
  canvas.onlostpointercapture=()=>{drag=null;draw()};
  canvas.onkeydown=e=>{
    const step={ArrowLeft:[10,0],ArrowRight:[-10,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];
    if(step){e.preventDefault();view(heading+step[0],pitch+step[1])}
  };
  const observer=new ResizeObserver(()=>{if(frame==null)frame=requestAnimationFrame(draw)});
  observer.observe(canvas);
  $('#info').addEventListener('close',()=>{observer.disconnect();cancelAnimationFrame(frame)},{once:true});
  view(...angles.perspective,'perspective');
}
export function details(s,data) {
  const axes=['length','width','height'];
  const sizes=axes.map((key,i)=>'<div class="row"><span>'+['Length','Width','Height'][i]+'</span><b>'+lineText(s,key)+'</b></div>').join('');
  showInfo(s.name,'<p>'+s.franchise+' · '+s.variant+'</p>'+
    '<div id="inspection"><canvas tabindex="0" aria-label="Ship model. Drag or use the arrow keys to rotate."></canvas>'+
    '<small>Drag to rotate</small><div role="group" aria-label="Model view">'+
    '<button data-angle="perspective">3D</button><button data-angle="front">Front</button>'+
    '<button data-angle="side">Side</button><button data-angle="top">Top</button></div></div>'+
    '<h3>Dimensions</h3>'+sizes+
    '<p><small>Each model is a simplified shape scaled to the dimensions above. The ≈ symbol marks an estimate.</small></p>'+
    (s.note?'<p>'+s.note+'</p>':'')+
    (s.estimated.length===3?'<p>All three dimensions are estimates. The link below provides background on the ship.</p>':'')+
    ext(s.source,s.estimated.length===3?'About the ship':'View source'));
  inspectModel(data);
}
export function help(credits=false){
  const sources='<h3>Maps and data</h3><p>Munich aerial imagery (DOP40) © '+ext('https://geodaten.bayern.de/opengeodata/','Bayerische Vermessungsverwaltung')+
    ', '+ext('https://creativecommons.org/licenses/by/4.0/deed.en','CC BY 4.0')+'. ShipScale adjusts the colors and perspective.</p>'+
    '<p>Global imagery from '+ext('https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9','Esri World Imagery')+
    ', Maxar, Earthstar Geographics and the GIS community.</p>'+
    '<p>Maps, place search and building data © '+ext('https://www.openstreetmap.org/copyright','OpenStreetMap contributors')+
    ' (ODbL), '+ext('https://carto.com/attributions','CARTO')+', '+ext('https://openfreemap.org/','OpenFreeMap')+', '+ext('https://openmaptiles.org/','OpenMapTiles')+', Nominatim and Photon.</p>';
  const manual='<h3>Place a ship</h3><p>Search for a place, use your location or enter latitude and longitude, such as 48.1371, 11.5755. Select <strong>Place</strong> and tap where you want the center of the ship. Adjust the heading to turn the bow.</p>'+
    '<h3>See how much ground it covers</h3><p>Choose <strong>Footprint</strong> to project the ship onto the ground. It stays flat as you tilt the map. Select <strong>2D</strong> for an overhead view or <strong>3D</strong> to bring the whole model back into view.</p>'+
    '<h3>See the map through the ship</h3><p>Move the <strong>Transparency</strong> slider from 0% for the normal view to 100% to hide the ship. Dimensions and reference points stay visible when enabled. Select <strong>3D</strong> to reveal a hidden ship.</p>'+
    '<h3>Explore the map</h3><p>Select <strong>Pan</strong> and drag to move the map. Pinch to zoom and turn two fingers to rotate. Adjust the tilt under <strong>Map layers</strong>. With a mouse, scroll to zoom or right-click and drag to rotate and tilt. The frame button fits the entire ship on screen.</p>'+
    '<h3>Measure distances</h3><p>Select <strong>Measure</strong> and tap two points to see the straight-line distance. Turn on <strong>Reference points</strong> and choose a marker for walking directions in Google Maps. GPS accuracy varies. Stay on public paths.</p>'+
    '<h3>Compare height</h3><p>Select <strong>Compare height</strong> to switch to 3D, then tap a building or enter its height. OpenStreetMap heights may use floor counts or default values. The map assumes level ground. For very large ships, the scale is accurate only near the center.</p>'+
    '<h3>'+ships.length+' ships</h3><p>Select the info icon next to a ship’s name for dimensions and sources. The ≈ symbol marks estimates. Some models share simplified hulls with related ship classes.</p>';
  showInfo(credits?'Map credits':'Using ShipScale',credits?sources+manual:manual+sources);
}
export function share(s,toast) {
  const url=location.href.split('#')[0]+viewHash(s);
  const local=['localhost','127.0.0.1'].includes(location.hostname);
  showInfo('Share this view','<p>The link includes the ship’s location, heading, projection and transparency, along with your map settings.</p>'+
    (local?'<p><small>You’re running ShipScale locally. This link only works on devices running the app at the same address.</small></p>':'')+
    '<input aria-label="Link to this view" id="link" readonly><button class="primary" id="copy">Copy link</button>');
  $('#link').value=url;
  $('#link').onclick=e=>e.target.select();
  $('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(url);$('#info').close();toast('Link copied')}
    catch{$('#link').select();$('#copy').textContent='Copy the selected link manually'}
  };
}
