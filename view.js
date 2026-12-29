import {ships} from './data/catalog.js';
import {clamp,coordinates,gps,mercator,munich} from './geo.js';

export const initial={heading:237,pitch:49,bearing:0,layer:'aerial',projection:'spatial',transparency:0,dims:true,refs:false};

export function viewHash(s){
  const [lon,lat]=gps(s.anchor);
  return '#'+new URLSearchParams({
    ship:s.ship.id,lng:lon.toFixed(7),lat:lat.toFixed(7),place:s.address,
    angle:s.heading.toFixed(1),tilt:s.pitch.toFixed(1),bearing:s.bearing.toFixed(1),
    projection:s.projection,transparency:s.transparency,dims:+s.dims,refs:+s.refs,map:s.layer
  });
}

export function readView(hash){
  const h=new URLSearchParams(hash.replace(/^#/,''));
  const ship=ships.find(item=>item.id===h.get('ship'));
  if(!ship)return;
  const bounded=(name,value,min,max)=>{
    const raw=h.get(name);
    return raw?.trim()&&Number.isFinite(+raw)?clamp(+raw,min,max):value;
  };
  const [lon,lat]=gps(munich);
  const anchor=mercator(bounded('lng',lon,-180,180),bounded('lat',lat,-85.05,85.05));
  return {
    ship,anchor,address:h.get('place')?.slice(0,145)||coordinates(anchor),
    heading:bounded('angle',initial.heading,0,359),pitch:bounded('tilt',initial.pitch,0,72),
    bearing:bounded('bearing',initial.bearing,0,360),
    projection:h.get('projection')==='ground'?'ground':initial.projection,
    transparency:Math.round(bounded('transparency',initial.transparency,0,100)),
    dims:h.get('dims')!=='0',refs:h.get('refs')==='1',
    layer:h.get('map')==='streets'?'streets':initial.layer
  };
}
