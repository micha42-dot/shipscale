// Original orthographic approximations. The outer bounds are fitted to each catalogue
// record by the map renderer. Local axes are +X starboard, +Y up, -Z forward.
export function enterprise(THREE, ship = {}) {
  const shape = ship.shape || 'galaxy';
  const group = new THREE.Group();
  const triangles = [];
  const strokes = [[], [], [], []];
  const tau = Math.PI * 2;
  const { sin, cos, abs, sign, PI } = Math;
  const sides = [-1, 1];
  const mix = (a, b, t) => a + (b - a) * t;
  const pow = (n, p) => sign(n) * Math.pow(abs(n), p);
  const segment = (a, b, k = 1) => strokes[k].push(...a, ...b);
  function stroke(path, k = 1) {
    for (let i = 1; i < path.length; i++) segment(path[i - 1], path[i], k);
  }
  function arc(fn, k, from = 0, to = tau, n = 64) {
    let a = fn(from);
    for (let i = 1; i <= n; i++) {
      const b = fn(mix(from, to, i / n));
      segment(a, b, k);
      a = b;
    }
  }

  // Hulls are lofted between successive cross sections, with independent
  // drafting lines to keep the panel seams separate from the triangle grid.
  function loft(rows, point, n = 32, close = true, reverse = false) {
    const rings = rows.map(r => Array.from({length: n}, (_, i) => point(r, tau * i / n)));
    const face = reverse
      ? (a,b,c) => triangles.push(...c, ...b, ...a)
      : (a,b,c) => triangles.push(...a, ...b, ...c);
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1], b = rings[j];
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        face(a[i], b[i], b[next]);
        face(a[i], b[next], a[next]);
      }
    }
    if (close) {
      const a = rings[0], b = rings[rings.length - 1];
      for (let i = 1; i < n - 1; i++) {
        face(a[0], a[i], a[i + 1]);
        face(b[0], b[i + 1], b[i]);
      }
    }
  }

  // Circular or elliptical decks, given as [height, half-beam, half-length, centreZ].
  function decks(rows, x = 0, p = 1, n = 48, ink = 1) {
    const point = ([y,w,d,z], a) => [x + w * pow(sin(a), p), y, z - d * pow(cos(a), p)];
    loft(rows, point, n);
    if (ink >= 0) rows.forEach(r => arc(a => point(r, a), ink, 0, tau, n));
    return point;
  }

  // Longitudinal stations [z, y, half-beam, half-height, optional centreX].
  function hull(rows, x = 0, p = 1, seams = 8, ink = 1) {
    const point = ([z,y,w,h,cx = x], a) => [cx + w * pow(sin(a), p), y + h * pow(cos(a), p), z];
    loft(rows, point);
    for (let j = 0; j < seams; j++) {
      stroke(rows.map(r => point(r, j * tau / seams)), j % (seams / 4) ? 0 : ink);
    }
    if (ink >= 0) rows.forEach((r, i) => {
      if (i === 0 || i === rows.length - 1 || i % 2 === 0) arc(a => point(r, a), ink, 0, tau, 32);
    });
    return point;
  }

  // Mirrored lateral pylons, rows = [x, y, z, half-height, half-chord].
  function wings(rows, p = .58, n = 24) {
    for (const s of sides) {
      const point = ([x,y,z,h,d], a) => [s * x, y + h * pow(cos(a),p), z - d * pow(sin(a),p)];
      loft(rows, point, n, true, s < 0);
      for (let j = 0; j < 12; j++) {
        stroke(rows.map(r => point(r, j * tau / 12)), j % 3 === 0 ? 2 : 0);
      }
      for (const row of rows.slice(1,-1)) arc(a => point(row,a), 0, 0, tau, n);
    }
  }

  function bridge(x,y,z,r) {
    decks([[y,r,r*1.4,z+3],[y+r*.22,.91*r,1.27*r,z+2],
      [y+r*.3,r*.72,r*.91,z],[y+r*.39,r*.42,r*.58,z],
      [y+r*.55,r*.33,r*.46,z],[y+r*.62,r*.16,r*.25,z]], x, 1, 36, 2);
    for (const s of sides) {
      stroke([[x+s*r*.47,y+r*.25,z-r*.64],[x+s*r*.6,y+r*.33,z],
        [x+s*r*.49,y+r*.27,z+r*.72]],3);
    }
  }

  // Split, concave concentric rings on the forward navigational deflector.
  function deflector(z,y,w,h) {
    const rings = [1,.93,.84,.72,.58,.44,.3,.22,.07];
    rings.forEach((r,i) => {
      arc(a => [w*r*sin(a), y+h*r*cos(a), z + 2.2*(1-r*r)], i % 3 === 0 ? 3 : 1);
    });
    for (let i=0; i<24; i++) {
      const a = i*tau/24;
      segment([w*sin(a), y+h*cos(a), z], [.44*w*sin(a), y+.44*h*cos(a), z+1.8],1);
    }
  }

  // Galaxy saucer. Distances in this section are metres along the ship's
  // longitudinal axis, measured from the tip of the bow.
  function galaxyDisc() {
    const z0 = 181, rx = 236.5, rz = 181;
    const profile = [
      [-11,.043],[-10,.105],[-7,.163],[-3,.23],[2,.304],[6,.39],[9.6,.50],
      [12.4,.63],[14,.73],[15,.86],[15.4,.948],[16.4,.989],[18,.999],
      [20,1],[23,1],[25.2,.998],[26.5,.987],[27.5,.941],
      [29.6,.873],[31.7,.818],[34.7,.75],[38,.691],[41.4,.634],
      [44.8,.57],[48.5,.486],[51.8,.39],[54.1,.28],[55.2,.18],[55.8,.07]
    ];
    const point = ([y,r],a) => [rx*r*sin(a), y, z0 - rz*r*cos(a)];
    loft(profile, point, 112);
    profile.forEach((row,i) => {
      if ([1,3,7,10,12,15,16,19,22,25,27].includes(i)) {
        arc(a => point(row,a), [12,15].includes(i) ? 3 : i < 10 ? 0 : 1, 0, tau, 112);
      }
    });
    function deck(r, a, rise = .32) {
      for (let i=14; i<profile.length; i++) {
        const [y0,r0] = profile[i-1];
        const [y1,r1] = profile[i];
        if (r1 <= r && r1 !== r0) return point([mix(y0,y1,(r-r0)/(r1-r0))+rise,r],a);
      }
      return point([55.9+rise,r],a);
    }
    // Radial bulkheads, staggered shell plates, and perimeter windows.
    for (let i=0; i<64; i++) {
      const a = i*tau/64;
      const start = i%4 === 0 ? 27 : i%2 === 0 ? 24 : 20;
      const top = profile.slice(15,start+1).map(([y,r])=>point([y+.2,r],a));
      stroke(top, i%8 === 0 ? 1 : 0);
      if (i%2 === 0) stroke(profile.slice(i%8===0 ? 1 : 6,13).map(row=>point(row,a)),0);
      if (i%4 === 0) stroke(profile.slice(12,16).map(row=>point(row,a)),1);
      const r = [.917,.564,.67,.842,.55,.457,.87,.61][i%8];
      arc(b=>deck(r,b), 0, a, a+tau/64, 3);
    }
    for (const [r,count] of [[.955,156],[.864,132],[.641,86],[.53,64],[.374,48]]) {
      for (let i=0;i<count;i++) {
        if (i%5 === 0 || (i%12 === 3 && r<.9)) continue;
        const a = (i+.35)*tau/count;
        segment(deck(r,a), deck(r,a+tau/count*.36), i%7===1 ? 3 : 1);
      }
    }
    for (let i=0;i<212;i++) {
      if (i%7===0) continue;
      const a = i*tau/212;
      segment(point([21.8,1.001],a),point([21.8,1.001],a+.012), i%3 ? 2 : 3);
    }
    // Upper and lower phaser arrays stop at the shuttle bay and neck.
    for (const r of [.743,.75,.759]) arc(a=>deck(r,a,1.25),r===.75 ? 1 : 3,-2.84,2.84,116);
    for (const r of [.607,.622]) arc(a=>point([11.4,r],a),1,-2.39,2.39,96);
    for (const r of [.127,.135,.277,.285,.941,.99]) {
      arc(a=>deck(r,a),r>.88?2:1, -3.1,3.1,112);
    }
    // Clusters of lifeboat hatches in paired arcs.
    for (let i=0;i<48;i++) {
      if (i%4===0 || abs(i-24)<4) continue;
      const a=i*tau/48;
      for (const d of [-.017,.017]) {
        const b=a+d, r=i%2===0?.81:.70;
        stroke([deck(r,b),deck(r+.021,b),deck(r+.021,b+.019),
          deck(r,b+.019),deck(r,b)], 1);
      }
    }
    for (const s of sides) {
      // Port and starboard saucer impulse assemblies.
      const engine = [[292,31,9,2,118*s],[300,30,17,5,118*s],
        [311,28,21,6,118*s],[326,24,16,5.3,118*s],[330,23,14,4,118*s]];
      hull(engine,0,.7,4,1);
      for (let i=-3;i<=3;i++) {
        const x=118*s+i*3.1;
        segment([x,20.5,330.1],[x,25.5,330.1],3);
      }
    }
    // Main shuttlebay, dorsal spine and bridge module.
    const spine = [
      [152,54,10,1],[164,54.8,23,3.6],[181,55.2,32,4.7],
      [209,54.2,42,5.2],[235,52.4,48,5.6],[257,50,48,6.1],
      [273,48,43,6.9],[285,45.1,37,8.1],[288,44.7,34,7]
    ];
    const top = hull(spine,0,.73,12,1);
    for (const s of sides) {
      for (const a of [.36,.44,.91]) stroke(spine.slice(2).map(row=>top(row,s*a)),2);
    }
    for (const y of [41,43.6,46.2,48.8]) segment([-24,y,288.4],[24,y,288.4],2);
    bridge(0,58,181,14.4);
    // Ventral sensor array.
    decks([[-17,5,5,181],[-15,12,10,181],[-12,19,16,181],[-9,23,20,181]],0,1,32,2);
  }

  function galaxyHull() {
    // Galaxy-class side elevation. Lift the shallow saucer and its seams
    // together, leaving room for the curved neck forward of the warp units.
    for (const coords of [triangles,...strokes]) {
      for (let i=1;i<coords.length;i+=3) coords[i]=coords[i]*.74+29;
    }
    const neck = [
      [-39,40,72,410],[-22,50,80,402],[-7,57,79,397],[6,64,76,391],
      [18,69,74,382],[30,75,77,362],[40,78,83,331],[50,61,73,292]
    ];
    const point = decks(neck,0,.82,48,0);
    for (let i=0; i<24;i++) stroke(neck.map(r=>point(r,tau*i/24)), i%4===0?2:0);
    hull([[347,42,20,3],[365,42,33,7],[375,42,31,6],[378,42,28,5]],0,.5,4,2);
    for (let i=-7;i<=7;i++) segment([i*3.4,38.5,378.2],[i*3.4,45.5,378.2],3);

    const main = [
      [330,-35,31,15],[336,-34,44,21],[347,-34,54,26],
      [366,-33,63,31],[388,-32,67,34.5],[412,-32,67,34],
      [441,-32,61,31.5],[468,-32.4,55,28.5],[496,-33,47,24],
      [523,-34,38,19],[555,-35.3,30,14.2],[580,-36,25,11],
      [600,-36,18,8],[609,-36,9,5.2],[612,-36,3,3]
    ];
    const station = hull(main,0,.94,16,1);
    deflector(327,-35,31,15.2);
    for (const s of sides) {
      for (const a of [1.32,1.42,1.62,1.93]) {
        stroke(main.slice(1,13).map(r=>station(r,a*s)), a===1.62 ? 2 : 1);
      }
      for (let i=2;i<10;i++) {
        for (let j=0;j<4;j++) {
          const line = t => station(main[i].map((v,k)=>mix(v,main[i+1][k],t)),s*1.52);
          segment(line((j+.2)/4),line((j+.67)/4),2);
        }
      }
    }
    // The aft edge of each pylon sweeps out of the tapered engineering hull.
    wings([[20,-33,522,13,51],[44,-32,530,10,44],
      [65,-30,538,8,35],[85,-27,546,6.2,28],[104,-23,553,5.5,25],
      [119,-18,559,6.4,25],[132,-10,565,8,27],[144,-2,569,9,29]],.68);
  }

  function galaxyNacelles(x = 150, y = 5, z = 392, k = 1) {
    for (const s of sides) {
      const points = [
        [0,0,4,3],[2,0,12,7],[7,0,18,11],[15,0,22.4,13.4],
        [24,0,23,14.5],[28,0,24,15.8],[34,0,24.5,16.3],
        [46,0,24.5,16.4],[76,0,24,16],[119,0,23,15.4],
        [165,0,21.5,14.6],[201,-.1,20.4,13.8],[220,-.3,19.7,13.2],
        [235,-.5,18.3,12.4],[243,-.5,14,10],[248,-.5,9,7],[249,-.5,3.6,3]
      ].map(([d,dy,w,h])=>[z+d*k,y+dy,w,h]);
      const at = hull(points,s*x,.8,8,1);
      const stripe = (a,m,n,ink) => stroke(points.slice(m,n).map(r=>at(r,a)),ink);
      for (const side of sides) {
        for (const a of [.24,.49,1.19,1.54,1.81,2.49]) {
          stripe(side*a,a===.24 ? 6 : 4,16,a>1 && a<2 ? 3 : 1);
        }
        stripe(side*.96,0,5,3);
        stripe(side*1.46,0,5,3);
      }
      for (let i=0;i<24;i++) {
        const t=i/24, row=[z+(43+t*181)*k, y, 24.7-5*t, 16.4-3*t];
        for (const side of sides) arc(a=>at(row,side*a), i%4===0?2:1, 1.18,1.81,4);
        if (i%2===0) arc(a=>at(row,a),0,-.52,.52,6);
      }
      for (const i of [3,5,6,13]) arc(a=>at(points[i],a),2,0,tau,40);
      // Raised dorsal fairings and rear vents.
      for (let i=0;i<6;i++) {
        const d=186+i*5;
        segment([s*x-6,y+14.2-i*.12,z+d*k],[s*x+6,y+14.2-i*.12,z+d*k],2);
      }
    }
  }

  // Smaller Starfleet classes reuse the same drafting conventions and have
  // their own planforms, longitudinal sections, nacelle and pylon placements.
  function disc(r,d,h,y=0,taper=0,z=d) {
    // The Intrepid and Sovereign bows have a shallow underside over the
    // deflector, without the protruding sensor dome of the earlier saucers.
    const integrated=shape==='voyager'||shape==='sovereign';
    const rows=[[-1,.09],[-.81,.22],[-.52,.46],[-.29,.83],[-.26,.98],
      [-.17,1],[.12,1],[.23,.99],[.33,.79],[.63,.43],[.87,.32],[.98,.17]];
    if(integrated) for(const row of rows) {
      if(row[0]<-.29) row[0]=-.29+(row[0]+.29)*.30;
    }
    const surface=([a,b],angle) => [
      r*b*sin(angle)*(1-taper*cos(angle)*b),y+a*h,z-d*b*cos(angle)
    ];
    loft(rows,surface,80);
    for(const i of [1,3,5,6,8,9,10,11]) {
      arc(a=>surface(rows[i],a),i===6?3:1,0,tau,80);
    }
    for(let i=0;i<32;i++) {
      const t=i*tau/32;
      stroke(rows.slice(i%4?5:1,i%2?10:12).map(row=>surface(row,t)),i%4?0:1);
    }
    for(let i=0;i<104;i++) if(i%5!==0) {
      segment(surface([0,1.001],i*tau/104),surface([0,1.001],(i+.42)*tau/104),2);
    }
    for(const b of [.57,.59,.74,.91]) {
      const a=b>.79 ? .33-(b-.79)*.5 : .63-(b-.43)*.83;
      arc(t=>surface([a+.015,b],t),b===.59?3:1,-2.76,2.76,64);
    }
    if(integrated) return;
    bridge(0,y+h*.94,z,r*.098);
    decks([[y-1.28*h,r*.027,d*.027,z],[y-1.13*h,r*.084,d*.084,z],
      [y-h,r*.103,d*.103,z]],0,1,32,1);
  }

  function engines(x,y,z,l,w,h,style='box') {
    const round=style==='round', blade=style==='blade';
    const sections=round
      ? [[0,.1],[.005,.38],[.016,.65],[.032,.85],[.05,.94],[.061,.96],
        [.063,1],[.087,1],[.09,.94],[.26,.94],[.78,.86],[.91,.84],
        [.92,.91],[.95,.91],[.963,.78],[.964,.56],[.978,.55],[.993,.36],[1,.12]]
      : [[0,.34],[.023,.76],[.042,.91],[.09,1],[.13,1],[.24,.97],
        [.46,.91],[.76,.85],[.89,.77],[.96,blade?.55:.71],[1,blade?.13:.55]];
    for(const s of sides) {
      const rows=sections.map(([t,r]) => [z+l*t,y+(blade ? t*t*h*.48 : 0),w*r,h*r]);
      const at=hull(rows,s*x,round?1:.59,8,1);
      for(const d of sides) {
        for(const a of [.43,1.16,1.74]) stroke(rows.slice(4).map(row=>at(row,d*a)),a>.9?3:1);
      }
      for(const i of round?[6,7,12,15]:[3,4,rows.length-2]) arc(a=>at(rows[i],a),2,0,tau,32);
      for(let j=0;j<12;j++) {
        const f=j/12,k=round?8:5;
        const row=rows[k].map((v,i)=>mix(v,rows[k+1][i],f));
        arc(a=>at(row,a),j%3===0?2:0,-.8,.8,10);
      }
    }
  }

  function refitNacelles() {
    // The refit has a squared leading face with a raised forward housing,
    // long side grilles and a raked cut at the stern.
    const rows=[[153,31,6.8,6],[155,31,8.5,8],[163,32,9,10],[173,32,9,11],
      [182,32,8.7,10],[195,31,8.5,9],[218,31,8.5,9],[276,31,7.8,8.5],
      [291,31,7.8,8.5],[295,31,8,8.5],[301,31,7.8,8]];
    for (const s of sides) {
      const point=([z,y,w,h],a)=>[s*46+w*pow(sin(a),.48),y+h*pow(cos(a),.48),
        z+(z===301?4*pow(cos(a),.48):0)];
      loft(rows,point);
      for(const i of [0,1,3,5,8,9,10]) arc(a=>point(rows[i],a),2,0,tau,32);
      for(const side of sides) {
        for(const a of [.58,1.37,1.55,1.76,2.1]) stroke(rows.slice(2).map(row=>point(row,side*a)),2);
      }
    }
  }

  // The 2009 Enterprise has flared collectors, a raised spine and a narrow
  // stepped afterbody on each nacelle. Stations are in meters from the bow.
  function kelvinNacelle(x) {
    const axis=46;
    const rows=[
      // Domed collector, recessed fan and rolled intake lip.
      [347,1],[347.5,4],[349,7],[351,9],[355,15],[356,21],[354,23],
      [348,24.5],[345,25],[343,26.5],[343,28],[344,29],[347,30.5],
      [353,32.5],[364,34.5],[378,36],[390,36],[397,35.6],
      // The short collar necks down behind the cowl.
      [401,34.7],[402,32.2],[411,32],[414,33.5],[423,33.5],
      [448,32],[475,29.3],[513,26],[556,24.5],[609,23.5],[646,22.7],
      [655,22.2],[660,20.5],[662,18.3],[670,18.2],[672,19.5],
      [688,19.1],[700,17.5],[709,14.4],[712,12],[712,9.5],
      [719,9.3],[723,7.7],[725,5.5]
    ];
    // The top edge of the cowl extends slightly forward over the collector.
    const at=([z,r],a)=>[x+r*sin(a),axis+r*cos(a),z-r*cos(a)*.18*Math.max(0,(390-z)/47)];
    loft(rows,at,48);
    for(const i of [3,6,9,12,15,18,19,21,24,27,30,31,33,36,38,40]) {
      arc(a=>at(rows[i],a),i===9||i===18||i===33?3:1,0,tau,48);
    }
    for(let i=0;i<24;i++) {
      const a=i*tau/24;
      stroke([at(rows[3],a),at(rows[4],a+.13),at(rows[5],a+.19),at(rows[6],a+.2)],2);
    }
    for(const side of sides) {
      for(const a of [.56,1.22,1.36,1.79,1.91,2.7]) {
        stroke(rows.slice(13,38).map(row=>at(row,side*a)),a>1&&a<2?2:0);
      }
      for(let i=0;i<12;i++) {
        const row=[558+i*7,24.55-i*.13];
        arc(a=>at(row,side*a),1,1.36,1.79,5);
      }
    }
    // Dorsal fairings hug the tapered housing. Leave a gap for the vents.
    hull([[375,79,6,1],[396,77,13,5],[420,77,14,7],[447,76,13,6],
      [478,73,11,4],[513,70,6,2]],x,.72,4,1);
    hull([[533,68,6,2],[567,67,9,5],[615,67,10,5],[655,66,9,5],
      [680,64,7,5],[699,61,4,2]],x,.68,4,1);
    for(let i=0;i<7;i++) {
      segment([x-9,83-i*.35,425+i*5],[x+9,83-i*.35,425+i*5],2);
    }
  }

  function kelvin() {
    disc(152,152,21);
    // Twin impulse vents and the fairing at the trailing edge of the saucer.
    hull([[236,5,17,3],[253,5,24,5],[284,3,33,7],
      [300,2,34,7],[308,1,29,5]],0,.54,8);
    for(const s of sides) {
      hull([[290,2,13,3],[304,2,14,5],[310,2,12,4]],s*16,.5,4,2);
      for(let i=0;i<6;i++) segment([s*(8+3*i),-1,310],[s*(8+3*i),5,310],3);
    }
    // Narrow swept neck and a fuller engineering hull set aft of the bridge.
    decks([[-60,20,45,349],[-40,18,43,338],[-32,15,44,325],
      [-21,13,47,303],[-15,14,50,279],[-9,16,52,257],[0,20,52,238]],0,.51,48,1);
    // Loft the concave deflector and hull as a single skin so a flat bow
    // cap cannot obscure the dish. Its lip sits forward of the reflector.
    const dish=[[287,2],[286,8],[284,14],[280,20],[276,25],[275,28],
      [276,31],[279,33]].map(([z,r])=>[z,-63,r,r]);
    const body=[...dish,
      [285,-63,36,36],[296,-63,41,40],[310,-63,44,43],
      [333,-63,45,43],[352,-62,43,41],[378,-60,38,37],
      [406,-58,32,31],[434,-56,27,25],[467,-54,23,21],[498,-52,20,18],
      [514,-51,18,16],[526,-49,14,12],[531,-46,10,8]
    ];
    const at=hull(body,0,1,0);
    for (const row of dish) arc(a=>at(row,a),2,0,tau,32);
    for(let i=0;i<24;i++) {
      const a=i*tau/24;
      stroke(dish.slice(1,5).map(row=>at(row,a)),1);
      if(i%2===0) stroke(body.slice(dish.length).map(row=>at(row,a)),0);
    }
    hull([[274,-63,2,2],[277,-63,5,5],[288,-63,6,6]],0,1,4,2);
    hull([[428,-39,8,4],[476,-40,15,10],[505,-40,16,11],
      [523,-42,14,10],[533,-43,12,8]],0,.66,6);
    for(let i=0;i<5;i++) segment([-9,-47+2*i,533],[9,-47+2*i,533],2);
    // Curving supports emerge from the shoulders of the secondary hull
    // and sweep back into the bases of the nacelles.
    wings([[20,-49,391,13,51],[30,-43,399,11,46],[40,-33,411,9,41],
      [49,-21,426,8,37],[59,-6,444,8,33],[67,7,460,9,32],
      [73,18,475,10,33],[78,29,485,12,36]],.62);
    for(const s of sides) kelvinNacelle(80*s);
  }

  function classic() {
    const excelsior=shape==='excelsior', refit=ship.id==='enterprise-a';
    const snw=ship.id==='enterprise-snw';
    if(ship.id==='enterprise-kelvin') return kelvin();
    if(ship.id==='enterprise-c') {
      disc(169,169,23,32);
      decks([[-20,35,69,317],[7,32,67,292],[32,40,67,249]],0,.73);
      hull([[258,-24,31,18],[276,-27,46,33],[309,-27,53,41.1],
        [353,-26,54,41],[384,-19,47,37],[416,-9,34,22],[458,-6,26,13],
        [516,-5,18,8],[524,-5,14,5]],0,.91,12);
      deflector(255,-24,31,18);
      wings([[17,-5,423,10,35],[70,0,430,8,27],[96,10,438,7,23],[118,20,444,8,22]]);
      engines(118,26,330,234,19,20);
      return;
    }
    if(excelsior) {
      disc(92.5,92.5,16,24);
      hull([[127,-8,20,9],[143,-13,32,15],[174,-18,43,21],
        [199,-18,51,26],[223,-18,52,26],[247,-11,48,19],[271,-5,41,12],
        [298,0,34,6],[368,0,24,6],[393,2,18,4]],0,.8,12);
      deflector(125,-8,20,9);
      decks([[-4,27,64,191],[8,22,55,185],[23,19,51,163]],0,.52);
      wings([[16,3,280,8,40],[53,12,281,7,34],[67,22,282,6,28],
        [76,33,283,6,24],[80.5,41,284,7,23]]);
      engines(80.5,46,214,253,12,10);
      hull([[148,28,21,3],[176,27,26,6],[216,24,17,5]],0,.57,4);
      if(ship.id==='enterprise-b') {
        for(const s of sides) {
          hull([[120,-10,5,4],[139,-12,8,7],[166,-15,11,11],[209,-15,10,9],
            [252,-12,5,5]],s*36,.47,8);
          hull([[132,27,5,1],[144,28,12,5],[163,27,10,4]],s*47,.55,8);
        }
      }
    } else {
      // Use circular saucers and move the pylons to meet each variant's
      // nacelles instead of flattening the round engine cross-sections.
      const radius=refit?70.5:snw?70.27:63.55;
      disc(radius,radius,11,18);
      const stern=refit ? 224 : snw ? 214 : 205;
      const front=refit ? 118 : snw ? 110 : 99;
      hull([[front,-11,14,13],[front+10,-11,17,17],[front+23,-11,18,18],
        [front+41,-11,17.5,17],[stern-32,-9,12,12],[stern-12,-8,9,9],
        [stern,-7,8,7],[stern+3,-7,4,5]],0,.98,12);
      if(refit||snw) {
        hull([[front-2,-11,2,2],[front-2.6,-11,6,6],[front-3.5,-11,9,9],
          [front-4.2,-11,11,11],[front-4,-11,12,12],[front-2.5,-11,13,13],
          [front+1,-11,14.2,13.2]],0,1,0,1);
        deflector(front-4.3,-11,11,11);
      } else {
        // The original ship carries a separate parabolic dish and antenna.
        hull([[94,-11,1,1],[93,-11,5,5],[90,-11,9,9],[89,-11,10,10],
          [90,-11,10,10],[94,-11,7,7],[96,-11,3,3],[100,-11,3,3]],0,1,8,1);
        hull([[84,-11,.7,.7],[95,-11,.85,.85]],0,1,4,2);
      }
      decks([[-5,7.5,20,134],[1,5,20,127],[10,4.7,18,109],[17,7,18,99]],0,.48);
      hull([[109,17,11,2],[125,17,15,4],[131,17,13,3]],0,.58,4,2);
      const sweep=refit ? 57 : snw ? 33 : 0;
      const engineY=refit?32:snw?30.73:34.1;
      const pylons=[[8,-8,158,5,13],[23,5,158+sweep*.33,3.8,12],
        [34,17,158+sweep*.68,3.3,11],[46,engineY-6,158+sweep,4,11]];
      if(snw) {
        // The Strange New Worlds pylons have an open slot between their spars.
        for(const d of sides) wings(pylons.map(([x,y,z,h,c],i)=>
          [x,y,z+d*c*.53,h,i===0||i===3?c*.62:c*.32]));
      } else wings(pylons);
      if(refit) refitNacelles();
      else engines(46,engineY,snw?146:133,snw?160:156,9.5,9.5,'round');
    }
  }

  function smallCruiser() {
    if(shape==='nx') {
      disc(67,67,10);
      for(const s of sides) {
        hull([[70,4,5,1.4],[99,3,13,7],[137,3,14,8],[163,3,6,5]],s*33,.78,8);
      }
      wings([[0,4,134,5,11],[31,4,133,7,17],[50,8,148,4,10],[60.5,12,154,4,11]]);
      hull([[111,6,6,4],[142,5,9,8],[153,4,5,3]],0,.7,6);
      engines(60.5,12.7,107,118,7.5,7.5,'round');
      deflector(-1,0,9,2.7);
    } else if(ship.id==='centaur') {
      disc(99,99,14,9);
      hull([[144,-7,11,6],[161,-8,25,12],[190,-9,24,10],[217,-8,16,6]],0,.62,8);
      wings([[15,-6,176,7,23],[53,-10,182,6,21],
        [84,-13,189,4,16],[104,-19,194,5,15]]);
      engines(104,-19,130,252,11,11);
    } else if(shape==='miranda'||shape==='soyuz') {
      const soyuz=shape==='soyuz', radius=soyuz?63:58.5;
      disc(radius,radius,10,3);
      hull([[60,3,52,5],[109,2,55,8],[126,2,54,9],[143,2,49,7]],0,.35,8);
      for(const s of sides) {
        hull([[73,7,5,3],[118,8,9,5],[144,7,8,5]],s*35,.43,4);
      }
      if(soyuz) {
        wings([[47,2,106,5,16],[57,-4,109,4,13],[61,-14,116,3,12],[64,-23,121,4,12]]);
        hull([[121,2,34,8],[148,2,31,9],[186,2,29,9],[217,2,24,7]],0,.48,8);
        wings([[43,2,142,5,16],[57,2,146,3,12],[69,2,151,3,10]]);
        decks([[-16,4,11,204],[2,5,15,200],[21,4,11,204]],0,.55);
        for(const [x,y,z] of [[0,21,179],[0,-16,179],[69,2,129],[-69,2,129]]) {
          hull([[z,y,2,2],[z+17,y,3,3],[z+18,y,6,6],
            [z+33,y,6,6],[z+39,y,4,4]],x,.62,6);
        }
        engines(64,-26,83,160,9,10);
      } else {
        wings([[47,2,106,5,16],[54,-3,109,4,13],[56,-10,116,3,12],[58.5,-17,121,4,12]]);
        wings([[0,19,132,2,7],[41,19,132,2,7],[48,16,132,2,8],[54,8,121,3,10],[55,0,115,3,10]]);
        hull([[110,19,5,3],[119,19,8,5],[143,19,8,5],[149,19,6,4]],0,.5,6,2);
        engines(58.5,-20,84,160,9,10);
      }
    } else if(shape==='oberth') {
      disc(29,29,4.2,8.65);
      hull([[1,-8,2,1],[9,-8,7,4],[29,-9,10,7],[46,-9,10,7],
        [78,-9,8,5],[109,-8,5,3],[119,-7,1,1]],0,1,8);
      hull([[28,8,8,3],[42,8,14,4],[70,8,11,3],[81,8,5,2]],0,.64,8);
      wings([[5,-8,45,4,7],[18,-4,43,2,8],[25,2,42,2,14],[30.3,9,40,3,18]]);
      wings([[9,9,44,3,18],[22,9,46,2,15],[30.3,9,52,2,13]]);
      engines(30.3,12.35,18,63,4,4);
    } else {
      // Akira's twin booms carry the raised weapons platform.
      disc(114,114,19,-9);
      hull([[77,-25,20,7],[97,-29,36,13],[131,-29,44,17],[191,-23,33,12],[219,-17,11,5]],0,.8,8);
      for(const s of sides) {
        hull([[80,-2,6,3],[118,0,20,14],[178,4,21,15],[246,12,13,10],
          [301,16,11,8],[340,21,9,9]],s*54,.6,8);
      }
      wings([[0,31,335,9,48],[27,31,335,7,37],[56,29,335,6,21]]);
      wings([[54,15,306,8,30],[77,11,324,7,27],[99,0,342,6,24],
        [122,-14,360,6,23],[143,-29,379,7,28]]);
      engines(143,-30,217,247.43,15.335,17.5);
    }
  }

  function streamlined() {
    if(shape==='sovereign') {
      disc(117.75,159,21,13,.20);
      hull([[214,-12,26,10],[230,-12,37,17],[266,-13,50,21],
        [301,-12,56,26],[336,-10,57,27],[373,-7,54,22],[421,-4,45,16],
        [466,-2,31,11],[492,-2,16,7],[503,-2,6,4]],0,.8,12);
      deflector(212,-12,26,10);
      hull([[145,29,11,4],[163,30,23,10],[201,28,28,11],[252,24,38,12],
        [300,19,40,11],[355,13,31,10],[404,7,24,8]],0,.64,10);
      bridge(0,39,164,9);
      wings([[30,-1,367,14,63],[55,3,399,11,56],[72,12,427,9,43],
        [91,23,451,8,31],[105,32,472,10,34]]);
      engines(105,31.75,352,328,15,15,'blade');
    } else if(ship.id==='equinox') {
      // Nova-class auxiliary deflector in a recess between two bow tips.
      for(const s of sides) {
        hull([[0,4,1.3,1,6*s],[4,4,3.3,1.9,6.8*s],[11,4,5.1,2.7,7.8*s],
          [16,4,7.6,3.3,7.6*s],[23,4,9,4,9*s]],0,.68,8);
      }
      hull([[12,4,5,2.5],[21,4,17,4],[49,5,27,7],[67,5,31,8],[87,5,27,7],
        [107,5,16,4]],0,.73,12);
      deflector(11,4,3,1.9);
      bridge(0,12,66,4);
      hull([[44,-3,8,4],[51,-5,12,7],[68,-5,17,10],[89,-4,16,9],
        [109,-1,12,6],[132,1,8,4],[139,1,4,2]],0,.72,8);
      deflector(43,-3,8,4);
      wings([[8,0,105,5,16],[17,5,111,3,13],[26,13,117,3,10]]);
      engines(26,13.8,85,80,5,4.5,'blade');
    } else if(shape==='voyager') {
      // With the pylons lowered, the short warp units sit beside the
      // shuttlebay. The saucer blends into a continuous dorsal spine.
      disc(63.75,96,18,8,.31);
      hull([[139,-6,15,9],[149,-9,25,14],[165,-9,33,20],[181,-9,39,21],
        [206,-8,39,21],[233,-6,36,19],[259,-3,29,16],[278,0,15,9]],0,.78,12);
      deflector(138,-6,15,9);
      hull([[77,23,8,3],[91,25,13,7],[101,25,15,7],[112,24,17,7],
        [147,18,24,11],[185,13,28,13],[219,9,24,11],[258,6,17,8],
        [278,4,13,5]],0,.61,10);
      bridge(0,31.7,99,7);
      wings([[19,-4,238,8,34],[36,-7,246,6,31],[46,-10,252,4,28],[58,-10,259,5,26]]);
      for(const s of sides) {
        hull([[232,-10,3,2],[236,-10,7,4.5],[244,-10,8.5,6],[256,-10,8.5,6],
          [265,-10,8,5.7],[316,-10,7,5.5],[324,-10,6,4.4],[329,-10,5,2],
          [341,-10,3,1.8],[343,-10,2,1]],s*58,.61,12);
      }
    } else {
      // Prometheus, with a sharply tapering bow and four warp nacelles.
      hull([[0,16,5,2],[13,16,10,5],[109,16,45,11],[174,16,74,16],
        [207,16,79,16],[239,16,64,14],[258,16,31,9]],0,.68,16);
      hull([[119,-2,16,6],[150,-5,27,10],[221,-3,45,20],[274,-2,45,17],
        [317,0,29,13],[351,0,13,7]],0,.8,10);
      bridge(0,31,176,10);
      for(const y of [-16,25.5]) {
        wings([[22,2,266,10,40],[43,y*.3,282,7,31],[60,y*.67,302,5,22],
          [73,y*.95,315,6,22]]);
        engines(73,y,248,173,10,11,'blade');
      }
    }
  }

  function nebula() {
    // Scale the shared Galaxy saucer as a unit, including its impulse engines
    // and seams. The shorter hull below it has its own stations and pylons.
    galaxyDisc();
    const scale=318.11/473;
    for (const coords of [triangles,...strokes]) {
      for (let i=0;i<coords.length;i++) coords[i]*=scale;
    }
    hull([[151,-18,24,11],[166,-16,32,14],[190,-13,43,19],
      [225,-10,50,21],[272,-8,49,20],[320,-6,41,18],
      [367,-4,31,16],[414,-3,20,9]],0,.85,12);
    deflector(149,-18,24,11);
    wings([[27,-8,277,12,34],[58,-17,285,9,32],[88,-25,296,8,29],
      [115,-31,308,9,30]]);
    galaxyNacelles(118,-31,166,.96);
    // On the Phoenix the aft edge of the sensor pod, not the engines,
    // defines the stern. Keep its narrow pylon clear of the saucer.
    decks([[-4,24,37,377],[17,13,22,378],[47,16,21,385],[52,24,27,388]],0,.62);
    const pod=364.23;
    decks([[46,54,43,pod],[48,78,69,pod],[50,87,78,pod],
      [53,87,78,pod],[56,75,67,pod],[59,54,51,pod],[61,30,29,pod]],0,1,56);
    for(let i=0;i<80;i++) {
      const a=i*tau/80;
      segment([87*sin(a),50,pod-78*cos(a)],[87*sin(a),53,pod-78*cos(a)],2);
    }
  }

  function escort() {
    // The Defiant's bow module drops below the shallow central hull.
    // Short, bulky engine housings flank the midsection.
    hull([[0,-6,8,2],[5,-6,15,5],[10,-5,18,7],[25,-4,20,8],[31,-3,19,6],
      [46,0,23,7],[63,0,29,9],[89,0,36,11],[121,0,32,10],[148,0,22,8],
      [166,0,15,5],[170.68,0,11,3]],0,.57,12);
    hull([[24,-1,13,5],[42,0,32,8],[61,0,43,10],[88,0,49,11],
      [123,0,48,9],[151,0,37,8],[159,0,28,5]],0,.68,12);
    bridge(0,10.6,81,8);
    for(const s of sides) {
      hull([[33,0,4,4,30*s],[42,0,10,8,37*s],[59,0,13,12,44*s],
        [74,0,16,14.54,49*s],[95,0,17.055,14.54,50*s],[122,0,16,14,49*s],
        [134,0,13,10,47*s],[145,0,7,5,43*s]],0,.52,12);
      hull([[64,-3,3,2],[79,-4,8,6],[131,-4,8,6],[153,-4,6,5]],s*29,.51,6,2);
      for (let j=0;j<4;j++) {
        const x=s*(40+j*4);
        segment([x,10,67],[x+s*4,9,109],j===2?3:1);
      }
    }
  }

  function discovery() {
    // Crossfield plan view: the outer ring spans 30% of the length and
    // the long, low nacelles begin just over two fifths of the way aft.
    const centre=112.5;
    disc(26,26,12,40,0,centre);
    for(const [inner,outer] of [[31,61],[73,centre]]) {
      const row=[[inner,38],[inner,44],[inner+4,45],[outer-4,43],
        [outer,41],[outer,34],[outer-3,33],[inner+4,35],[inner,38]];
      const pt=([r,y],a)=>[r*sin(a),y,centre-r*cos(a)];
      loft(row,pt,80,false,true);
      for(const i of [1,2,3,4,5,7]) arc(a=>pt(row[i],a),i===4?3:1,0,tau,80);
      for(let j=0;j<40;j++) stroke(row.slice(1,6).map(r=>pt(r,j*tau/40)),0);
    }
    wings([[22,40,centre,4,5],[49,40,centre,3,4],[78,40,centre,3,4]]);
    hull([[centre,40,9,5],[174,39,10,7],[214,35,12,8],[257,21,13,8],
      [316,9,12,8],[387,2,9,6]],0,.5,6);
    hull([[183,17,10,8],[200,14,16,12],[231,10,20,17],[274,3,22,22],
      [314,-7,24,30],[359,-10,24,26],[390,-11,19,15],[405,-11,9,9]],0,.66,12);
    wings([[12,-9,303,18,98],[39,-10,315,14,87],[69,-9,359,11,77],
      [105,-7,409,8,68],[126,-6,433,7,57],[140,-5,446,6,51]]);
    engines(140,-5,312,438.5,12.5,9,'blade');
  }

  function orville() {
    // Three arched drive loops behind a broad lenticular forward hull.
    disc(85,66,21,0,0,66);
    hull([[24,-6,26,7],[86,-5,49,20],[128,-3,34,16],
      [165,-2,21,10],[193,0,11,6]],0,.89,10);
    for(const [high,zMax] of [[40,277],[1,323],[-38,275]]) {
      const points=[[14,0,100,10,29],[43,high*.35,140,9,23],
        [64,high*.65,179,8,18],[75,high*.93,zMax-59,7,17],
        [68,high,zMax-32,6,15],[48,high,zMax-14,6,13],
        [23,high*.95,zMax-4,6,12],[0,high*.92,zMax,6,12]];
      for(const s of sides) {
        const pt=([x,y,z,h,w],a)=>{
          const j=points.findIndex(p=>p[0]===x);
          const q=points[Math.max(0,j-1)],r=points[Math.min(points.length-1,j+1)];
          const theta=j===points.length-1 ? PI : Math.atan2(r[2]-q[2],r[0]-q[0]);
          return [s*(x+w*sin(a)*sin(theta)),y+h*cos(a),z-w*sin(a)*cos(theta)];
        };
        loft(points,pt,24,true,s<0);
        for(let i=0;i<10;i++) stroke(points.map(row=>pt(row,tau*i/10)),i%2?1:2);
        for(const row of points) arc(a=>pt(row,a),0,0,tau,24);
      }
    }
  }

  function sphericalCruiser() {
    // Keep spherical bows spherical by allowing for the bridge above the globe.
    const early=shape==='daedalus-trek', r=early?16.5:37;
    const y=(early?24:67)-r*(.99+.18*.62);
    const globe=Array.from({length:25},(_,i)=>{
      const a=PI*(i/24-.5);
      return [y+r*sin(a), r*cos(a), r*cos(a), r];
    });
    const surface=decks(globe,0,1,48,0);
    for(let i=0;i<24;i++) stroke(globe.map(row=>surface(row,tau*i/24)), i%4===0 ? 1:0);
    for(const i of [7,11,13,16]) arc(a=>surface(globe[i],a),2);
    for(let i=0;i<60;i++) {
      if(i%6===0) continue;
      const theta=tau*i/60;
      for(const row of [9,12,15]) {
        segment(surface(globe[row],theta),surface(globe[row],theta+.043),3);
      }
    }
    bridge(0,y+r*.99,r,r*.18);
    if(early) {
      // The Daedalus connects the sphere to the aft cylinder with a
      // horizontal tube. The two hulls do not overlap in plan view.
      hull([[26,0,3.8,3.8],[34,0,3,3],[60,0,3,3],[68,0,4,4]],0,1,8);
      hull([[56,-7,4,4],[58,-7,6,6],[62,-7,6,6],[66,-7,9,9],
        [109,-7,9,9],[111,-7,7.5,7.5]],0,1,10);
      wings([[4,-3,85,3,6],[12,4,85,1.8,5],[20,10,85,2,4]]);
      engines(20,11,44,77,4,4,'round');
    } else {
      hull([[75,9,13,16],[82,3,22,28],[92,2,27,31],[116,7,26,24],
        [135,9,22,15],[154,11,21,12],[215,12,18,10],[239,17,9,4]],0,.85,12);
      decks([[8,21,34,90],[20,19,29,79],[33,15,18,68]],0,.71);
      wings([[9,17,116,8,23],[19,30,118,6,17],[29,43,122,5,13],[38,54,126,5,12]]);
      engines(38,57,79,126,8.5,8);
    }
  }

  function runabout() {
    // Danube: wide command module and aft cabin between two low warp units.
    hull([[0,-1,1.4,.22],[.9,-1,2.1,.69],[2.3,-.89,2.6,1.07],
      [4.1,-.65,3,1.55],[6.9,-.47,3.3,1.86],[10,0,3,2.05],
      [14,0,2.8,2.07],[20,-.27,2.9,1.87],[22,-.9,2.7,1.52],
      [23.1,-1.7,2.3,1.26]],0,.48,8);
    deflector(-.12,-1,1.33,.22);
    wings([[2,1.18,14,1,5],[3.6,.6,14.5,.92,4.7],
      [5,-.7,15,.63,3.7],[6,-2.1,16,.62,3.3]]);
    engines(6,-2.56,9.5,13.5,1,.64);
    hull([[10,1.95,.9,.29],[12,2.25,1.3,.41],[15,2.35,1.3,.45],
      [17,1.98,1,.34]],0,.43,4);
    for(const s of sides) {
      stroke([[s*.19,.92,4.1],[s*.23,1.4,6.9],[s*2.08,1.35,6.9],[s*1.67,.88,4.1],
        [s*.19,.92,4.1]],3);
      for(let j=0;j<6;j++) {
        const z=16+j*.79;
        segment([s*2.91,.73,z],[s*2.91,.73,z+.39],2);
      }
    }
  }

  function norway() {
    // A flat keel rises into the aft shoulders. The nacelles run below
    // the raised mounting arms, level with the middle of the wedge.
    hull([[0,-23,8,1],[12,-20,21,4],[80,-10,68,14],[155,-5,103,19],
      [188,-4,112,19],[205,-2,97,15],[214,5,54,9]],0,.68,16);
    hull([[86,4,12,4],[120,11,24,7],[146,14,26,8],[185,16,23,9],
      [206,16,18,8],[235,18,9,5]],0,.66,10);
    bridge(0,21.66,148,11);
    deflector(27,-16,12,5);
    for(const s of sides) {
      hull([[151,6,13,5,s*67],[182,12,24,12,s*75],
        [235,16,19,8,s*87],[291,17,14,8,s*97],[354,17,11,7,s*99]],0,.55,8);
    }
    wings([[80,17,284,5,51],[97,10,301,4,34],[99,-4,317,5,36]]);
    engines(99,-5,209,155.77,13.805,7);
  }

  function singleEngine() {
    disc(115.8,115.8,20,29.2);
    decks([[-45,11,37,271],[-32,15,43,261],[12,20,49,190],
      [29,30,51,149]],0,.65);
    hull([[178,-46,6,5],[182,-46,13,10],[202,-46,21,16],[223,-46,24,18],
      [251,-46,23,17],[368,-46,19,14],[422,-46,16,12],
      [443,-46,12,10],[453,-46,5,5]],0,.76,12);
    hull([[185,32,11,3],[207,31,19,6],[228,30,17,5]],0,.54,4);
  }

  switch(shape) {
    case 'nebula': nebula(); break;
    case 'constitution':
    case 'excelsior': classic(); break;
    case 'nx':
    case 'miranda':
    case 'soyuz':
    case 'oberth':
    case 'akira': smallCruiser(); break;
    case 'olympic-trek':
    case 'daedalus-trek': sphericalCruiser(); break;
    case 'danube': runabout(); break;
    case 'norway': norway(); break;
    case 'freedom': singleEngine(); break;
    case 'sovereign':
    case 'voyager':
    case 'prometheus': streamlined(); break;
    case 'defiant': escort(); break;
    case 'discovery': discovery(); break;
    case 'orville': orville(); break;
    default:
      galaxyDisc();
      galaxyHull();
      galaxyNacelles();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(triangles,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const min=geometry.boundingBox.min.toArray(), max=geometry.boundingBox.max.toArray();
  group.add(new THREE.Mesh(geometry));
  for (let i=0;i<strokes.length;i++) {
    if (!strokes[i].length) continue;
    // Keep raised panel lines inside the hull bounds used for scaling.
    const values=strokes[i];
    for(let j=0;j<values.length;j++) {
      values[j]=Math.max(min[j%3],Math.min(max[j%3],values[j]));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(values,3));
    const lines = new THREE.LineSegments(g);
    lines.userData.intensity = [.3,.49,.75,1][i];
    group.add(lines);
  }
  return group;
}
