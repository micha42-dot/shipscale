import {munich, WORLD, TILE, mercator,clamp} from './geo.js';
import {VectorTile,classifyRings} from './vendor/vector-tile.js';
import Pbf from './vendor/pbf.js';

const localBounds=[munich[0]-2400,munich[1]-2400,munich[0]+2400,munich[1]+2400];
const tileLimit=240;

// Each loaded tile triggers a redraw. Keep the entire view in the cache so
// large, rotated views cannot repeatedly evict and reload their own tiles.
function tileRange(bounds,z) {
  const [left,top,right,bottom]=bounds;
  const n=2**z,span=WORLD/n;
  const i0=Math.floor((left+WORLD/2)/span),i1=Math.ceil((right+WORLD/2)/span);
  const j0=Math.max(0,Math.floor((top+WORLD/2)/span)),j1=Math.min(n,Math.ceil((bottom+WORLD/2)/span));
  if(z>2&&Math.min(n,i1-i0)*(j1-j0)>tileLimit)return tileRange(bounds,z-1);
  return {z,span,i0,i1,j0,j1};
}

export const landmarks=[
  ['Munich Cathedral',11.57355,48.13858],['Viktualienmarkt',11.57606,48.13505],
  ['Max-Joseph-Platz',11.57888,48.13988],['Karlsplatz',11.56585,48.13905],
  ['Sendlinger Tor',11.56686,48.13353],['Isartor',11.58284,48.13495],
  ['Odeonsplatz',11.57746,48.14272],['Court Garden',11.58002,48.14399],
  ['Asam Church',11.56956,48.13508],['Rindermarkt',11.57418,48.13576],
  ['Hofbräuhaus',11.57999,48.13759],['Marienplatz',11.57549,48.1371],
  ['Bavarian State Opera',11.57982,48.13965],['St. Michael’s Church',11.57006,48.13855],
  ['Deutsches Museum',11.58347,48.1298],['Maximilianeum',11.59444,48.13617],
  ['Gärtnerplatz',11.57632,48.13176],['Königsplatz',11.56533,48.14598],
  ['English Garden',11.58862,48.15087],['Munich Central Station',11.558,48.1402]
].map(([label,x,y])=>[label,mercator(x,y)]);
export function sizeCanvas(canvas,w,h) {
  const dpr=Math.min(devicePixelRatio,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)) {
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return ctx;
}
export function cartography(canvas,refresh) {
  const city=new Image();
  city.onload=refresh;
  city.src='assets/munich.jpg';
  const cache=new Map();
  function tile(layer,x,y,z) {
    const n=2**z,col=(x%n+n)%n;
    const key=[layer,col,y,z].join('/');
    if(!cache.has(key)) {
      const img=new Image();
      img.onload=refresh;
      img.onerror=()=>{
        if(layer==='aerial' && z>15 && !img.dataset.retried) {
          img.dataset.retried='1';
          img.src='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+(z-2)+'/'+(y>>2)+'/'+(col>>2);
        } else {img.failed=true;refresh()}
      };
      img.src=layer==='aerial'?
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+z+'/'+y+'/'+col:
        'https://basemaps.cartocdn.com/dark_all/'+z+'/'+col+'/'+y+'@2x.png';
      cache.set(key,img);
    }
    const result=cache.get(key);
    cache.delete(key);cache.set(key,result);
    if(cache.size>tileLimit)cache.delete(cache.keys().next().value);
    return result;
  }
  return function draw(p,layer) {
    const {w,h,k,bounds:[left,top,right,bottom]}=p;
    const ctx=sizeCanvas(canvas,w,h);
    ctx.clearRect(0,0,w,h);
    ctx.save();
    const [ox,oy]=p.xy([left,top]);
    ctx.transform(p.a,p.b,p.c,p.d,ox,oy);
    const aerial=layer==='aerial';
    const zoom=clamp(Math.round(Math.log2(k*WORLD/256)+(aerial?.24:-.37)),2,aerial?19:20);
    const {z,span,i0,i1,j0,j1}=tileRange(p.bounds,zoom);
    const [l,t,r,b]=localBounds;
    const local=aerial && zoom>=15 && right>l && left<r && top<b && bottom>t;
    let shown=0,failed=0,waiting=0;
    for(let i=i0;i<i1;i++){
      for(let j=j0;j<j1;j++) {
        const x=i*span-WORLD/2,y=j*span-WORLD/2;
        if(local&&x>=l&&x+span<=r&&y>=t&&y+span<=b)continue;
        if(local&&left>=l&&top>=t&&right<=r&&bottom<=b)continue;
        const img=tile(layer,i,j,z);
        if(!img.naturalWidth) {
          if(img.failed)failed++;else waiting++;
          continue;
        }
        const sz=span+.7/k;
        if(img.dataset.retried)ctx.drawImage(img,(i&3)*64,(j&3)*64,64,64,x-left,y-top,sz,sz);
        else ctx.drawImage(img,x-left,y-top,sz,sz);
        shown++;
      }
    }
    if(local&&city.naturalWidth) {ctx.drawImage(city,l-left,t-top,4800,4800);shown++}
    ctx.restore();
    canvas.className=layer;
    const warning=document.querySelector('#mapWarning');
    warning.hidden=shown>0||waiting>0||!failed;
    const credit=document.querySelector('#credits');
    const text=(!aerial?'© OpenStreetMap · CARTO':local?'© Bayerische Vermessungsverwaltung · CC BY 4.0'+(shown>1?' · Esri':''):'Esri · Maxar · Earthstar Geographics');
    if(credit.textContent!==text)credit.textContent=text;
  };
}

let endpoint;
const vectorCache=new Map();
async function vector(x,y) {
  const id=x+'-'+y;
  if(!vectorCache.has(id)) vectorCache.set(id,(async()=>{
    let url='assets/'+id+'.pbf';
    if(!(x>=8718&&x<=8719&&y>=5685&&y<=5686)) {
      if(!endpoint)endpoint=await fetch('https://tiles.openfreemap.org/planet').then(r=>r.json()).then(data=>data.tiles[0]);
      url=endpoint.replace('{z}','14').replace('{x}',(x+16384)%16384).replace('{y}',y);
    }
    const result=await fetch(url);
    if(!result.ok)throw Error('No building data');
    return new VectorTile(new Pbf(new Uint8Array(await result.arrayBuffer()))).layers.building;
  })());
  if(vectorCache.size>12)vectorCache.delete(vectorCache.keys().next().value);
  return vectorCache.get(id);
}
function inside(x,y,ring) {
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i],b=ring[j];
    if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }
  return hit;
}
export async function buildingAt([x,y]) {
  const fx=(x+WORLD/2)/TILE,fy=(y+WORLD/2)/TILE,tx=Math.floor(fx),ty=Math.floor(fy);
  const layer=await vector(tx,ty);
  if(!layer)return;
  const u=(fx-tx)*layer.extent,v=(fy-ty)*layer.extent;
  let found;
  for(let i=0;i<layer.length;i++) {
    const feature=layer.feature(i),[l,t,r,b]=feature.bbox();
    if(l>u||r<u||t>v||b<v)continue;
    const value=Number(feature.properties.render_height)||0;
    if(found&&value<=found.value)continue;
    // A single tile feature can group hundreds of disjoint buildings.
    const rings=classifyRings(feature.loadGeometry()).find(([outer,...holes])=>
      outer&&inside(u,v,outer)&&!holes.some(hole=>inside(u,v,hole)));
    if(!rings)continue;
    const footprint=rings.map(ring=>ring.map(pt=>[(tx+pt.x/layer.extent)*TILE-WORLD/2,(ty+pt.y/layer.extent)*TILE-WORLD/2]));
    found={value,footprint};
  }
  return found;
}
