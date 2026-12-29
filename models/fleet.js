// Static, schematic ship models. Coordinates are local construction units,
// +Y up, -Z forward. The map scales each axis to the catalogue dimensions.
// Batch all triangles, and group the fine drawing by stroke intensity.
export function fleet(THREE, ship) {
  const shape = ship.shape || ship.id;
  const id = ship.id;
  const { PI, cos, sin, abs } = Math;
  const TAU = 2 * PI;
  const mesh = [], strokes = new Map();
  const sequence = (n, fn) => Array.from({length: n}, (_, i) => fn(i));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  let transform = p => p;
  let reflected = false;

  function local(x, y, z, callback, rx = 0, ry = 0, rz = 0, mirror = false) {
    const parent = transform, previous = reflected;
    const c1 = cos(rx), s1 = sin(rx), c2 = cos(ry), s2 = sin(ry), c3 = cos(rz), s3 = sin(rz);
    reflected = previous !== mirror;
    transform = ([a, b, c]) => {
      const d = b*c1 - c*s1, e = b*s1 + c*c1;
      const f = a*c2 + e*s2, g = e*c2 - a*s2;
      return parent([x + (mirror ? -1 : 1) * (f*c3 - d*s3), y + d*c3 + f*s3, z + g]);
    };
    callback();
    reflected = previous;
    transform = parent;
  }

  function pair(fn) {
    fn(1);
    local(0, 0, 0, () => fn(-1), 0, 0, 0, true);
  }

  function tri(a, b, c) {
    if (reflected) mesh.push(...transform(a), ...transform(c), ...transform(b));
    else mesh.push(...transform(a), ...transform(b), ...transform(c));
  }
  function quad(a, b, c, d) { tri(a, b, c); tri(a, c, d); }

  function path(points, intensity = .5, close = false) {
    if (!intensity || points.length < 2) return;
    if (!strokes.has(intensity)) strokes.set(intensity, []);
    const buffer = strokes.get(intensity);
    let last = transform(points[0]);
    for (let i = 1; i < points.length + (close ? 1 : 0); i++) {
      const p = transform(points[i % points.length]);
      buffer.push(...last, ...p);
      last = p;
    }
  }

  function circle(x, y, z, rx, rz, intensity = .5, from = 0, to = TAU, n = 48) {
    path(sequence(n + 1, i => {
      const a = from + (to - from) * i / n;
      return [x + rx * cos(a), y, z + rz * sin(a)];
    }), intensity);
  }

  const bevel = [[1,.58],[.72,1],[-.72,1],[-1,.58],[-1,-.58],[-.72,-1],[.72,-1],[1,-.58]];
  const square = [[1,1],[-1,1],[-1,-1],[1,-1]];

  // Section tuples: station on Z, half-beam, half-height, centre Y, centre X.
  function loft(sections, cross = bevel, seams = .5, ribs = 0, capFront = true) {
    const profile = typeof cross === 'number'
      ? sequence(cross, i => [cos(TAU*i/cross), sin(TAU*i/cross)]) : cross;
    const rings = sections.map(([z, w, h = w, y = 0, x = 0]) =>
      profile.map(([a, b]) => [x+a*w, y+b*h, z]));
    const n = profile.length;
    rings.forEach((row, i) => {
      if (i) {
        const before = rings[i-1];
        for (let j = 0; j < n; j++) {
          const k = (j+1) % n;
          quad(before[j], before[k], row[k], row[j]);
        }
      }
      path(row, seams, true);
    });
    for (let i = 1; i < n-1; i++) {
      const end = rings[rings.length-1];
      if(capFront) tri(rings[0][0], rings[0][i+1], rings[0][i]);
      tri(end[0], end[i], end[i+1]);
    }
    if (ribs) for (let j = 0; j < n; j += ribs) path(rings.map(row => row[j]), .3);
  }

  function block(x, y, z, width, height, length) {
    loft([[z-length/2,width/2,height/2,y,x],[z+length/2,width/2,height/2,y,x]], square, 0);
  }

  function pod(x, y, z, width, height, length, cross = bevel) {
    const w = width/2, h = height/2, l = length/2;
    loft([[z-l,w*.66,h*.56,y,x],[z-l*.69,w,h,y,x],[z+l*.7,w,h,y,x],
          [z+l,w*.84,h*.72,y,x]], cross, .5, cross === bevel ? 1 : 4);
  }

  function ball(x, y, z, a, b = a, c = a, n = 24, rows = 12) {
    loft(sequence(rows+1, i => {
      const angle = (i / rows - .5) * PI;
      return [z + c*sin(angle), a*cos(angle), b*cos(angle), y, x];
    }), n, .3, 3);
  }

  function tube(x, y, z, r, length, rear = r, n = 16) {
    loft([[z-length/2,r,r,y,x],[z+length/2,rear,rear,y,x]], n, .5);
  }

  function disc(x, y, z, radius, height, top = radius, n = 32) {
    local(x,y,z,() => tube(0,0,0,radius,height,top,n), -PI/2);
  }

  // Polygon on the XZ plane, extruded along Y.
  function plate(y, height, vertices, scale = 1) {
    const v = vertices.map(([x,z]) => new THREE.Vector2(x,z));
    if (THREE.ShapeUtils.isClockWise(v)) v.reverse();
    const cx = v.reduce((s,p)=>s+p.x,0)/v.length;
    const cz = v.reduce((s,p)=>s+p.y,0)/v.length;
    const a = v.map(p => [p.x, y - height/2, p.y]);
    const b = v.map(p => [cx + scale*(p.x-cx), y + height/2, cz + scale*(p.y-cz)]);
    for (const [i,j,k] of THREE.ShapeUtils.triangulateShape(v, [])) {
      tri(a[i],a[j],a[k]);
      tri(b[k],b[j],b[i]);
    }
    v.forEach((p,i) => {
      const j = (i+1)%v.length;
      quad(a[i], b[i], b[j], a[j]);
    });
  }

  function engine(x,y,z,r) {
    local(x,y,z, () => {
      loft([[-1.85*r,.72*r],[-1.38*r,r],[-1.1*r,r],[-.84*r,.81*r],[-.17*r,r],[0,r]], 20, .5, 2);
      [1,.88,.65,.41].forEach(k => path(sequence(24,i =>
        [r*k*cos(TAU*i/24), r*k*sin(TAU*i/24), .015]), .8, true));
    });
  }

  function gun(x,y,z,r,length) {
    tube(x,y,z,r,length,r*.86,12);
    tube(x,y,z-length*.46,r*1.65,length*.09,r*1.4,12);
    tube(x,y,z+length*.32,r*1.6,length*.25,r*1.8,12);
  }

  // Interpolated graticule on a quadrilateral hull panel.
  function panels(a,b,c,d,rows,cols,intensity = .3) {
    for(let i=1;i<rows;i++) path([mix(a,d,i/rows),mix(b,c,i/rows)],intensity);
    for(let i=1;i<cols;i++) path([mix(a,b,i/cols),mix(d,c,i/cols)],intensity);
  }

  function tower(x,y,z,w,h,l) {
    const a = w/2, b = l/2;
    plate(y + h/2,h,[[x-a,z-b],[x+a,z-b],[x+a,z+b],[x-a,z+b]],.8);
    block(x,y+h,z,w*1.15,h*.12,l*1.13);
  }

  function destroyer() {
    const superShip = id === 'executor' || shape === 'executor';
    const resurgent = id === 'resurgent' || shape === 'resurgent';
    const victory = id === 'victory' || shape === 'victory';
    const w = superShip ? 17 : resurgent ? 27.5 : 30;
    const h = superShip ? 4 : 7;
    const ribs=resurgent ? [[-55,.7,.42],[-41,5,1.08],[-23,10.6,2.1],[-5,16.3,3.2],
      [7,20.8,4],[12,19.5,4.4],[36,w,5.9],[45,w-2,6.3]] : null;
    const hullTop = (x,z) => {
      if(!resurgent) return .3 + (h-.3)*(z+55)/100 - (h-1.4)*x/w;
      // Seat the dorsal panels and turrets on the reshaped armour.
      const i=ribs.findIndex(([station])=>station>=z);
      const a=ribs[i-1], b=ribs[i];
      const [,beam,t]=mix(a,b,(z-a[0])/(b[0]-a[0]));
      return .7+t*(1-.82*Math.max(0,(x/beam-.2)/.8));
    };
    // Port and starboard upper/lower armour, with the inset equatorial trench.
    const tip = [0,0,-55];
    if(resurgent) {
      // The Finalizer's upper and lower hulls project beyond the recessed
      // forward hangar. Leave the slot open all the way through in profile.
      const shell=[[1,0],[1,.18],[.2,1],[-.2,1],[-1,.18],[-1,0]];
      for(const s of [-1,1]) {
        const cross=s>0?shell:shell.map(([x,y])=>[x,-y]).reverse();
        loft(ribs.map(([z,b,t])=>[z,b,t,s*.7]),cross,.8,1);
        pair(()=>{
          for(let i=1;i<ribs.length;i++) {
            const [z0,b0,t0]=ribs[i-1],[z,b,t]=ribs[i];
            panels([b0*.2,s*(.7+t0),z0],[b0,s*(.7+.18*t0),z0],
              [b,s*(.7+.18*t),z],[b*.2,s*(.7+t),z],Math.ceil((z-z0)/4),6);
          }
        });
      }
      loft([[-26,8.5,1],[-10,13,1.2],[11,18,1.4],[36,25,1.5],[45,24,1.5]],bevel,.8,1);
      pair(()=>{
        for(let i=0;i<5;i++) block(1+i*1.6,0,-26,.28,1.5,.75);
      });
    } else pair(() => {
      for (const s of [1,-1]) {
        const a = [0,s*.3,-55], b = [w,s*1.4,45], c = [0,s*h,45];
        const d = [w*.96,0,45];
        if(s===1) { tri(a,c,b); quad(a,b,d,tip); tri(c,d,b); tri(a,tip,c); }
        else { tri(a,b,c); quad(a,tip,d,b); tri(c,b,d); tri(a,c,tip); }
        tri(c, d, [0,0,45]);
        for(let i=1;i<19;i++) {
          const k = i/19;
          path([mix(a,c,k),mix(a,b,k)], i%4===0 ? .8 : .3);
          if(i%4===0) path([mix(a,c,k+.009),mix(a,b,k+.009)],.5);
        }
        for(let i=1;i<9;i++) {
          const p = mix(c,b,i/9);
          path([mix(a,p,.14+(i%3)*.06),p],.3);
        }
        path([a,b,c,a],.8);
        path([mix(a,b,.055),mix(a,b,.97)],.8);
      }
      for(let i=2;i<39;i++) {
        const k=i/39;
        const x=w*k,z=-55+100*k,t=.3+k*1.1;
        path([[x,-t,z],[x,t,z]],.5);
        if(i%4===0) block(x,0,z,1.3,1.6,2.1);
      }
      if(victory) {
        plate(0,3,[[w*.37,-12],[w*.67,1],[w*.68,9],[w*.52,9],[w*.54,13],
          [w*.76,13],[w*1.14,43],[w*.74,40]]);
      }
    });
    const deck = (y,z,b,l,thickness) => {
      const corners=[[-b*.32,z-l/2],[b*.32,z-l/2],[b*.9,z+l*.18],[b,z+l/2],
        [-b,z+l/2],[-b*.9,z+l*.18]];
      plate(y,thickness,corners,.94);
      const centre=z+.06*l;
      path(corners.map(([x,v])=>[x*.97,y,(v-centre)*.97+centre]),.8,true);
      path(corners.map(([x,v])=>[x*.88,y+thickness*.51,(v-z)*.88+z]),.5,true);
      pair(()=>{
        for(let i=0;i<14;i++) {
          const t=i/14;
          const x=b*(.32+.58*t)*.97;
          const z0=centre+(-.56+t*.68)*l*.97;
          path([[x,y-.35,z0],[x,y+.35,z0]],.5);
          if(i%3===0) block(x,y,z0,1.2,.7,1.1);
        }
      });
    };
    if(superShip) {
      // Central city of low structures on the dorsal spine.
      pair(() => {
        for(let i=0;i<17;i++) {
          const z = i*3.58-18;
          for(let j=0;j<4;j++) {
            const x = (z+35)*.039*(j+.5);
            const base = hullTop(x,z)-.35;
            const height = 1.1+((i*7+j*3)%11)*.19;
            block(x,base+height/2,z,1.5+i*.063,height,3.8);
          }
        }
        for(let i=0;i<5;i++) engine(1.7+2.55*i,0,47.1-(i%2)*.4,1.25);
      });
      tower(0,3.3,33,2,2.1,3);
      pod(0,5.5,33,4,1.4,2);
      engine(0,-1.3,48,1.8);
    } else {
      // Linear arrays of access panels, hatches and raised spine casing.
      local(0,3,-15,()=>{
        plate(0,1.1,[[-.56,-24],[.56,-24],[3,18],[-3,18]],.93);
        for(let i=0;i<10;i++) {
          const z=i*3.8-19, x=.7+i*.22;
          path([[-x,.57,z],[x,.57,z]],.5);
          if(i%2===0) block(0,.64,z,1.3,.32,1.6);
        }
      },-.065);
      pair(()=>{
        for(let i=0;i<13;i++) {
          const z=4+i*3;
          const x=(z+55)*w*(.0055+(i%4)*.0011);
          const y=hullTop(x,z);
          block(x,y,z,1+i%3,.64,1.7);
        }
      });
      deck(5.5,20,16,43,3);
      deck(7.5,25,14.4,34,2.2);
      deck(9.4,29,12,25,2.1);
      pair(() => {
        for(let i=0;i<4;i++) {
          const x=14.1+i*1.09,z=16+i*6;
          const base=hullTop(x,z)-.45;
          disc(x,(base+4.9)/2,z,2.1,4.9-base,1.9,12);
          disc(x,6,z,1.95,2.7,1.55,12);
          gun(x-.48,7.3,z-1.6,.24,4.2);
          gun(x+.48,7.3,z-1.6,.24,4.2);
        }
        for(let i=0;i<5;i++) block(4+i*1.65,10.5,37,1.24,1,5);
        if(victory) {
          // Two large drives flank the Victory's central auxiliary pair.
          engine(10,0,53,6.6);
        } else {
          if(id==='star-destroyer') tube(14,0,45,5.7,3.8,5.55);
          engine(14,0,52,5.25);
          for(const y of [-3.3,3.3]) {
            tube(7,y,45.6,2.2,2.9,1.95);
            engine(7,y,50,2.05);
          }
        }
      });
      if(victory) {
        for(const y of [-3,3]) engine(0,y,49,2.8);
      } else {
        if(id==='star-destroyer') tube(0,0,45.5,6,4,5.9);
        engine(0,0,53,5.58);
      }
      if(resurgent) {
        tower(0,10,33,8,1.8,11);
        pod(0,12,33,15,2.5,6);
        disc(0,-4.5,25,6,1.5,7);
        ball(0,-4.8,25,5.8,2,5.8);
      } else {
        const bridgeY=victory?18:16.5;
        tower(0,10,33,8,bridgeY-11,11);
        local(0,bridgeY,33,()=>{
          pod(0,0,0,21,3.5,6);
          pair(() => {
            ball(7,2.8,.6,1.7,1.7,1.7,16,8);
            for(let i=0;i<7;i++) path([[.5+i,.4,-3],[.88+i,.4,-3]],.8);
          });
          if(victory) {
            block(0,4.2,0,1.2,6,1.2);
            block(0,5.2,-2,1.1,1,7);
          } else if(id==='isd2') {
            block(0,2.2,0,1.5,2,1.1);
            block(0,3.05,0,8.5,1,1.2);
          } else {
            block(0,2.7,0,1.5,3,1.1);
            block(0,4,0,4,.65,1);
          }
        });
      }
      if(!resurgent) {
        disc(0,-6,25,6,2,7);
        ball(0,-6.5,25,5.8,3.2,5.8);
      }
    }
  }

  function republicCruiser() {
    const venator=shape==='venator';
    const wedge=[[1,.25],[.24,1],[-.24,1],[-1,.25],[-1,-.25],[-.24,-1],[.24,-1],[1,-.25]];
    // The carrier has open side bays between its forward and aft wedges.
    const hull=venator
      ? [[-55,.65,.6],[-44,4.2,1.4],[2,19,4.5],[3,12.5,4.5],[10,12.5,5],
        [11,17,5],[39,26,6.8],[40,20,6.8],[44,17,6.8]]
      : [[-55,.9,.55],[-44,4,1.45],[8,21,5.6],[42,33.5,8.5],[43,19,8.5]];
    loft(hull,wedge,.8,1);
    pair(()=>{
      for(let j=1;j<hull.length;j++) {
        const [z0,w0,h0]=hull[j-1], [z,w,h]=hull[j];
        if(z-z0<4) continue;
        panels([.24*w0,h0,z0],[w0,h0/4,z0],[w,h/4,z],[.24*w,h,z],Math.ceil((z-z0)/5),6);
        panels([w0,h0/4,z0],[w0,-h0/4,z0],[w,-h/4,z],[w,h/4,z],2,Math.ceil((z-z0)/2));
      }
    });
    if(venator) {
      // Recessed hangar doors between raised shoulders leading to the twin bridges.
      loft([[-47,1.3,.28,1.05],[-25,3,.32,2.58],[17,3.5,.4,5.33]],square,.8,1);
      path([[0,1.35,-47],[0,2.93,-25],[0,5.77,17]],.8);
      pod(0,6.6,27,15,4.5,26);
      pair(()=>{
        loft([[-46,.5,.5,1.1,1.75],[-25,1.55,.9,2.7,4.48],
          [12,2.8,1.45,5.25,6.15],[32,3.4,2.1,5.4,6.8]],bevel,.8,1);
        for(let i=0;i<4;i++) {
          const z=15+i*5.2,x=10+i*1.1;
          disc(x,4.45,z,1.8,3.1,1.5);
          gun(x-.5,6,z-1.6,.24,4.5);
          gun(x+.5,6,z-1.6,.24,4.5);
        }
        tower(4.5,8,28,4.7,8.6,8);
        pod(4.5,17.1,27.5,7.2,2.8,7.6);
        // Four primary engines, two outboard boosters and two small upper nozzles.
        for(const x of [3.85,11.5]) {
          tube(x,0,44,3.7,7,3.3);
          engine(x,0,53,3.6);
        }
        tube(17.5,0,42,2.6,7,2.2);
        engine(17.5,0,48,2.3);
        engine(7.7,3.8,46,1.45);
      });
    } else {
      // Low command platform and a swept center fin between the main drives.
      loft([[-37,1,.6,1.8],[6,4,1.7,5.4],[25,6,2.3,7.2],[45,3,2,7]],bevel,.8,1);
      pod(0,9.3,18,12,3,10);
      local(0,6,0,()=>plate(0,3,[[0,24],[12.2,48],[12.2,54],[-5,48],[-5,28]],.96),0,0,PI/2);
      pair(()=>{
        for(let i=0;i<5;i++) pod(6.5+i*1.35,5,9+i*5,3,3,4);
        tube(8.7,0,42,6.4,10,5.9);
        engine(8.7,0,53,6.2);
        engine(18,0,47,3);
      });
    }
  }

  function falcon() {
    // Radial armour panels around the central turret.
    const r = 40, center = 10;
    local(0,0,center,() => {
      local(0,0,0,() => loft([[-8,10],[-7.6,16],[-6.3,26],[-3,40],
        [-2.4,40],[-2,38],[2,38],[2.4,40],[3,40],[6.3,26],[7.6,16],[8,10]],64,.8,4),-PI/2);
      for(let i=0;i<48;i++) {
        const a=TAU*i/48, b=a+TAU/48;
        path([[16*cos(a),7.6,16*sin(a)],[26*cos(a),6.3,26*sin(a)],[r*cos(a),3,r*sin(a)]],i%4?.3:.8);
        const t=28+(i*7%11);
        circle(0,6.3-(t-26)*.23,0,t,t,.5,a,b,4);
        if(i%3===0) circle(0,7.1,0,20,20,.5,a,b,4);
      }
      for(const y of [-1.4,0,1.4]) circle(0,y,0,38.2,38.2,.8,.42,PI-.42);
      pair(() => {
        for(let i=0;i<3;i++) {
          const a=.87+i*.265;
          const x=25*cos(a), z=25*sin(a);
          disc(x,6.5,z,3.85,.58,3.6,20);
          for(let k=1;k<4;k++) circle(x,6.83,z,k*.92,k*.92,.8,0,TAU,20);
        }
        local(32,0,0,()=> {
          pod(0,0,-1,15,12,19);
          tube(0,0,8.1,6.3,3.8,6.3,24);
          tube(0,0,10.1,4.6,.9);
        },0,PI/2);
        // The forked bow narrows towards the freight clamps.
        plate(0,8,[[5,-74],[17,-74],[35,-15],[5,-10]],.96);
        plate(4,1.6,[[7,-72],[16,-72],[24,-39],[7,-35]],.95);
        // Rose-pattern service wells and armour panels on the mandibles.
        disc(16,5,-45,4,.5);
        for(let k=0;k<8;k++) {
          const a=k*PI/4;
          path([[16+cos(a),5.3,-45+sin(a)],[16+3*cos(a),5.3,-45+3*sin(a)]],.5);
        }
        for(let k=0;k<3;k++) {
          const z=-69+5*k;
          path([[9,4.85,z],[12,4.85,z],[13,4.85,z+1],[16,4.85,z+1]],.5);
        }
        block(12,4.9,-64,3,.6,6);
        block(13,4.4,-29,6,1,11);
        for(let k=0;k<5;k++) block(22+k*.45,4.25,-33+k*2,4.5,.9,1.05);
        circle(16,5.3,-45,3,3,.8);
        for(let i=0;i<5;i++) path([[8,4.85,-69+i*7],[16+i*1.65,4.85,-69+i*7]],.5);
      });
      block(0,0,-31,10.6,8,30);
      pod(0,5,-21,14,6,30);
      // Opposed quad turrets share the same central gun well.
      for(const roll of [0,PI]) local(0,0,0,()=>{
        disc(0,8.25,0,9.6,1.3,7.5);
        disc(0,9.45,0,5.1,1.4,4);
        block(0,10.1,-1,3.8,1.9,3.6);
        pair(()=>{
          gun(1.12,9.7,-5,.35,11);
          gun(1.12,10.7,-5,.35,11);
        });
      },0,0,roll);
      local(30,3,-19,()=>pod(0,0,0,12,13,28,16),0,-.8);
      local(36,3,-34,()=> {
        loft([[-12,3.7],[-7,6],[-4,6.4],[9,6.4],[13,5.1]],20,.8,2);
        tube(0,0,-12.1,3.3,.3);
      });
      disc(-22,8,-10,2,6);
      local(-22,10.55,-11,() => {
        loft([[-1,7.5],[.25,6],[1.35,4],[1.95,1]],32,.8,4,false);
        tube(0,0,-.8,.56,6);
      },.84,.2);
    });
  }

  function deathStar() {
    const second = id === 'death-star-2' || id === 'deathstar2';
    const n=96, rows=56;
    // Depression in the station hull under the concave superlaser dish.
    const tilt=.54, yaw=.07;
    const axis=[-cos(tilt)*sin(yaw),sin(tilt),-cos(tilt)*cos(yaw)];
    const point=(lat,lon,r=50)=>{
      const p=[r*cos(lat)*sin(lon),r*sin(lat),-r*cos(lat)*cos(lon)];
      const depth=Math.max(0,p[0]*axis[0]+p[1]*axis[1]+p[2]*axis[2]-46);
      return p.map((c,i)=>c-axis[i]*depth*2.7);
    };
    const ring = j => sequence(n,i=>point((j/rows-.5)*PI,i/n*TAU));
    let before=ring(0);
    for(let j=1;j<=rows;j++) {
      const now=ring(j);
      for(let i=0;i<n;i++) {
        const k=(i+1)%n;
        const a=before[i], b=before[k], c=now[k], d=now[i];
        const unfinished=second && a[0]<-16 && a[1]<22;
        const damaged=unfinished && a[0]-a[1]*.135 < -20 - (j*7+i*19)%18;
        if(!damaged || (i+j*7)%17===0) {
          quad(a,d,c,b);
          // Exposed plates of the unfinished station sit on radial ribs
          // that reach the inner sphere, even across gaps in the skin.
          if(unfinished) {
            const inner = p => p.map(v=>v*.72);
            quad(a,inner(a),inner(b),b);
            quad(a,d,inner(d),inner(a));
          }
        }
        if(!damaged || j%4===0) path([a,b],j%7===0?.8:.3);
        if(i%6===0 || (i+j*7)%13===0 || damaged) path([a,d],damaged?.5:.3);
        if(damaged && (i+j)%3===0) {
          const p = a.map(v=>v*.8);
          path([a,p,b.map(v=>v*.8)],.5);
        }
      }
      before=now;
    }
    if(second) ball(0,0,0,37,37,37,36,22);
    for(const y of [-1.6,-.6,.6,1.6]) circle(0,y,0,50,50,.8,0,TAU,96);
    local(0,0,0,()=>{
      // Recess the rim into the station surface all around the dish.
      loft([[-44.5,19.8],[-46.9,19.8],[-46.4,18.9],[-45.7,17.4],[-44.1,14.4],[-42.8,11.3],
        [-42,8.5],[-41.5,6],[-41.3,3]],48,.8,3,false);
      for(let i=0;i<3;i++) tube(0,0,-43.1+i*.7,1.1+i,1.7,1.1+i,24);
      for(let i=0;i<8;i++) {
        const a=TAU*i/8;
        tube(13*cos(a),13*sin(a),-43.9,1.35,1.5,1.5,12);
      }
    },tilt,yaw);
  }

  function canopy(x,y,z,w,h,l) {
    local(x,y,z,()=> {
      const a = w/2, b = l/2;
      loft([[-b,a*.63,.15],[-b*.24,a,h*.75],[b*.48,a,h],[b,a*.94,h*.5]],
        [[1,0],[.64,1],[-.64,1],[-1,0],[0,-.26]],.8,1);
    });
  }

  function starfury() {
    // Compact cockpit between swept X-foils, with opposed thrusters on
    // the wing tips. In particular there is no long central fuselage.
    loft([[-17,5,5],[-11,10,9],[0,11,10],[11,10,8],[16,8,7]],bevel,.8,1);
    canopy(0,5,-8,15,7,21);
    pair(()=>{
      gun(6,-6,-13,1.3,14);
      for(const s of [-1,1]) {
        local(0,s*2,0,()=>{
          const foil=[[6,-10],[24,-6],[43,-8],[44,5],[22,9],[6,14]];
          plate(0,3.8,foil,.98);
          panels([7,2,-9],[41,2,-7],[41,2,5],[7,2,13],3,6);
          local(41,0,0,()=>{
            loft([[-13,4.2],[-9,5.7],[0,5.7],[6,4.8],[13,4.4]],16,.8,4);
            local(0,0,-18,()=>engine(0,0,0,4.25),0,PI);
            gun(0,0,-19,1,13);
            tube(0,0,14,3.7,7);
            engine(0,0,23,4.8);
            local(0,0,13,()=>plate(0,1.6,[[-2,-8],[8,-1],[7,9],[-3,5]]),0,0,s*.49);
          });
        },0,0,s*.32);
      }
    });
  }

  function xWing() {
    const t70=id==='xwing-t70';
    loft([[-54,3,2],[-50,4,3],[-45,3.8,3],[-9,6.4,4],[12,8,7],
      [34,8,6],[39,7,5]],[[1,0],[.58,1],[-.58,1],[-1,0],[-.58,-1],[.58,-1]],.8,1);
    canopy(0,4,1,11,5.6,26);
    disc(0,7,20,2.8,2.8);
    ball(0,8.5,20,2.7,2.3,2.7,16,8);
    for(let i=0;i<5;i++) {
      const z=25+i*2;
      block(0,7-(z-12)/22,z,8,.35,1);
    }
    pair(() => {
      for(const s of [-1,1]) {
        local(0,s*1.6,0,()=> {
          if(t70) {
            // The T-70 folds its offset foils together along their long edges.
            const foil=s>0 ? [[4,4],[44,11],[44,18],[4,18]] : [[4,18],[44,18],[44,27],[4,34]];
            plate(0,1.6,foil,.98);
            panels(...foil.map(([x,z])=>[x,.85,z]),2,6);
            // Each pair of half-round intakes forms a single circle when closed.
            const intake=sequence(17,i=>[cos(i*PI/16),s*sin(i*PI/16)]);
            local(15,0,0,()=>{
              loft([[-1,6.6,6.6],[.4,7.3,7.3],[2,7.3,7.3],[18,7,7],
                [24,5.3,6],[28,4,5]],intake,.8,4);
              loft([[-1.25,5,5],[-.7,5.3,5.3]],intake,.8);
              tube(0,s*2.7,30,3.5,13,3);
              engine(0,s*2.7,41,3.3);
            });
          } else {
            plate(0,1.75,[[4,7],[43,15],[44,26],[4,32]],.98);
            panels([5,1,8],[43,1,15],[44,1,26],[5,1,31],3,7);
            local(13,0,0,()=> {
              loft([[2,5.4],[4,5.8],[5.6,5.6],[18,5.5],[21,4.6],[26,4.6],
                [28,3.2],[36,3.2],[38,3.52]],20,.8,4);
              block(0,0,2,9,.6,1);
              tube(0,0,2,2,1.5);
              engine(0,0,43,3.54);
            });
          }
          gun(44,0,-3,.72,54);
          tube(44,0,21,1.9,19,1.4);
          tube(44,0,-22,2.15,1);
        },0,0,s*(t70 ? .32 : .33));
      }
    });
  }

  function yWing() {
    // Flight configuration with the dorsal turret above the cockpit.
    pod(0,0,-32,19,15,30);
    canopy(0,6,-34,13,6,16);
    block(0,0,-10,10,8,21);
    pod(0,0,9,15,13,38);
    disc(0,7.5,-23,6,3,5);
    ball(0,10.5,-23,5,5,5);
    disc(0,6,-11,3,4);
    block(0,0,4,60,4,14);
    pair(()=>{
      gun(2.4,-1,-50,.65,13);
      gun(1.5,12,-30,.55,13);
      for(let j=0;j<3;j++) tube(2+j*1.5,6.5,6+j*2,.52,24-j*2);
      local(27,0,0,()=>{
        ball(0,0,-19,7.5,7.5,6);
        // The Republic BTL-B retains its long engine fairings.
        loft([[-19,7.5],[-11,7.5],[12,7.5],[15,7.1],[34,7.1],[43,6.6]],24,.5,6);
        tube(0,0,41,7.4,4,7.8,24);
        engine(0,0,51,6.5);
      });
    });
  }

  function aWing() {
    // Narrow centre slot between the RZ-1's wedge-shaped nose panels.
    plate(0,7,[[-10,-42],[-1.4,-42],[-1.4,-23],[1.4,-23],[1.4,-42],[10,-42],
      [24,7],[23,28],[-23,28],[-24,7]],.92);
    pod(0,3,1,24,9,46);
    canopy(0,6,-5,17,7,31);
    pair(()=>{
      pod(19,0,16,16,16,39,20);
      engine(19,0,43,8);
      local(19,0,19,()=>plate(0,1.8,[[-13.8,-1],[-13.8,18],[13.8,18],[13.8,-1],[6,-14],[-6,-14]]),0,0,PI/2);
      gun(25,0,0,1.45,35);
      path([[4,3.55,-39],[5,3.55,-22],[14,3.55,-14],[17,3.55,-2]],.8);
    });
  }

  function bWing() {
    // Build the tall main foil across X, then roll it into its upright position.
    // The four engines and rotating cockpit are much shallower than the span.
    local(0,0,0,()=> {
      plate(0,2.8,[[-44,-4],[-34,-7],[11,-5],[51,0],[52,5],[-44,4]]);
      ball(-41,0,-1,8,7.6,7.5);
      tube(-41,0,-6,5.6,3,4,12);
      pod(-9,0,0,19,15,13);
      pod(48,0,0,8,6,11);
      for(const s of [-1,1]) {
        tube(-9+s*4.8,0,-6,2.7,2.4);
        tube(-9,s*4.8,-6,2.7,2.4);
        engine(-9+s*4.8,0,9,3.2);
        engine(-9,s*4.8,9,3.2);
        local(-9,0,0,()=> {
          plate(0,1.65,[[0,-5],[s*20,-3],[s*21,4],[0,6]]);
          gun(s*20,0,-2,1.2,12);
        },0,0,PI/2);
        gun(49+s*2,0,-2,1,13);
      }
    },0,0,-PI/2);
  }

  function tie() {
    const advanced=id==='tie-advanced', bomber=shape==='tiebomber' && !advanced, interceptor=shape==='interceptor';
    local(bomber?11:0,0,0,()=>{
      ball(0,0,0,12,12,12);
      tube(0,0,-10.65,7,2,8,8);
      tube(0,0,-12,4,.9,4,8);
      for(let i=0;i<8;i++) path([[0,0,-12.5],[7*cos(i*PI/4),7*sin(i*PI/4),-12.5]],.8);
      disc(0,11,0,5,2);
      pair(()=>gun(3,-7,-10,.9,5));
    });
    if(bomber) {
      tube(-11,0,0,11,31);
      tube(-11,0,-16,7,3,9);
      tube(11,0,6,11,17);
    } else if(advanced) {
      // The x1 has a broad rear drive housing swept back from the wing roots.
      loft([[-6,10,4],[0,21,6],[8,22,6],[19,17,5],[24,12,4]],bevel,.8,1);
      pair(()=>{
        pod(19,0,3,10,10,18);
        engine(7,0,26,2);
        for(let i=0;i<5;i++) path([[3,5.95-i*.2,9+i*2],[12,5.95-i*.2,9+i*2]],.7);
      });
    }
    const beam=bomber?34:interceptor?24.7:advanced?28.2:id==='tie-fo'?27.8:21.35;
    local(0,0,0,()=>tube(0,0,0,4.5,beam*2),0,PI/2);
    pair(()=> {
      local(beam,0,0,()=>{
        if(interceptor || bomber || advanced) {
          const depth=interceptor?20:bomber?31:28;
          const span=interceptor?15.25:bomber?15.7:14.5;
          const end=interceptor?-42:-depth-2;
          block(0,0,1,16,1.5,depth*2);
          for(const s of [-1,1]) {
            // Both the upper and lower solar arrays fold in towards the cockpit.
            local(8*s,0,0,()=>{
              const x=s*span;
              plate(0,1.4,[[0,1-depth],[x,end],[x,depth-7],[x*.67,depth+1],[0,depth+1]]);
              panels([0,.8,1-depth],[x,.8,end],[x,.8,depth-7],[0,.8,depth+1],6,8);
              if(interceptor) gun(x,0,end+3.5,1,10);
            },0,0,-s*.61);
          }
        } else {
          const h=id==='tie-fo'?39.1:38.55;
          const v=[[h,-21],[h,21],[0,32],[-h,21],[-h,-21],[0,-32]];
          plate(0,2,v);
          for(const side of [-1,1]) {
            for(const [x,z] of v) path([[0,side*1.2,0],[x,side*1.2,z]],.8);
            for(let j=1;j<10;j++) path(v.map(([x,z])=>[x*j/10,side*1.1,z*j/10]),j===9?.8:.3,true);
          }
        }
        disc(0,0,0,7,5,6,8);
      },0,0,-PI/2);
    });
  }

  function tantive() {
    local(0,0,-43,()=>{
      loft([[-13,3.7],[-12,6.5],[-10,7],[-7,6.7],[-4,7.8],
        [4,7.8],[7,6.7],[10,7],[12,6.5],[13,3.7]],20,.8,3);
    },0,PI/2);
    tube(0,0,-11,4.5,60,5);
    pod(0,0,-15,14,10,24);
    pod(0,0,13,18,15,31);
    for(const s of [-1,1]) {
      disc(0,6*s,-12,3,2.5);
      gun(0,7*s,-16,.6,8);
    }
    block(0,9,7,2,6,3);
    pod(0,12,7,13,2,3);
    pair(()=>{
      for(let i=0;i<4;i++) local(8.5,-2,4.6+i*5,()=>tube(0,0,0,2.13,6),0,PI/2);
      block(7,3,11,9,3,10);
      tower(9,4,11,3,4,3);
    });
    block(0,0,25,32,14,7);
    for(let i=-1;i<=1;i++) {
      const count = i===0 ? 3 : 4;
      for(let j=0;j<count;j++) {
        const x=9.6*(j-(count-1)/2);
        tube(x,i*8,33,3.8,18,4,16);
        engine(x,i*8,48,4);
      }
    }
  }

  function nebulon() {
    loft([[-52,2,6,-5],[-47,6,10,-4],[-44,8,12,-4],[-29,7,10,-3],
      [-23,3,5],[-17,2,2],[20,2,2],[24,5,6],[42,8,8]],bevel,.8,1);
    local(0,-12,-35,()=>loft([[-11,6,8],[1,8,10],[13,5,6],[23,3,4]],bevel,.5,1),PI/2);
    pod(0,-34,-37,7,8,12);
    for(let i=0;i<6;i++) {
      tower(0,5,-45+i*3,3+i%3,4+i%5,2.6);
      tube(0,0,-16+i*7,2.4,2.5);
    }
    pair(()=>{
      for(let i=0;i<5;i++) pod(8-i*.8,-8-i*4,-38+i%2*4,8-i*.6,4,11);
      pod(5,1,35,7,14,20);
      for(let i=-1;i<=1;i++) engine(4.5,i*6,49,2.9);
    });
    tube(0,0,42,3.8,5,3);
    engine(0,0,49,3);
    tower(0,7,37,8,10,7);
    disc(0,16,36,6,1);
  }

  function monCal() {
    const mc75=id==='profundity', winged=id==='liberty';
    if(mc75) {
      loft([[-50,2,1],[-47,5,3],[-37,8,5],[-13,10,7],[7,11.8,8],
        [25,11,7],[38,10,5],[43,8,4]],24,.5,2);
      // The MC75's ventral command spar accounts for most of its height.
      local(0,-9,-17,()=>loft([[-5,4,8],[6,3,7],[20,1.6,4],[22,.8,4]],bevel,.5,1),PI/2);
      pod(0,-29,-17,5,5,12);
    } else {
      loft([[-50,2,1],[-47,6,3],[-37,9,5],[-13,12,6],[7,winged?15:15.7,winged?6.6:8.25],
        [25,14,6],[38,10,5],[43,8,4]],24,.5,2);
    }
    pair(()=>{
      if(winged) {
        plate(0,4,[[5,-21],[28,26],[24,33],[8,27]],.78);
        ball(18,0,18,5,3,12);
      }
      if(mc75) {
        ball(7,-1,-28,4,4,16);
        pod(8,4,5,6,9,29);
      }
      for(let i=0;i<9;i++) {
        // The blisters at z=15 would be buried inside the MC75 hull.
        if(mc75 && i===6) continue;
        const a=i*1.8,z=-39+9*i;
        const w=(i<4?7+i*1.7:14-i*.4)*(mc75?.77:1);
        ball(w*abs(cos(a)),w*(winged?.41:.5)*sin(a),z,w*.3,2.4,4.5+i%4,14,7);
      }
      ball(mc75?8:9,3,29,mc75?3:4,4,11);
      engine(8,0,46,3);
      engine(3.8,3.5,46,2.3);
      engine(3.8,-3.5,46,2.3);
    });
    ball(0,mc75?6:winged?3.1:4,6,mc75?5:6,mc75?5:3.8,17);
    engine(0,0,48,3.4);
  }

  function slave() {
    // In landing position the long gun boom lies flat. The drive face is
    // underneath the flared skirt and the canopy looks up out of the hull.
    loft([[-12,10,2,-6],[-4,20,4,-6],[7,26,5,-5.5],[19,29,5.5,-5],
      [29,27.5,5,-5.5],[38,22,4.5,-6],[44,13,3.8,-6],[46,6,3,-6]],bevel,.8,1);
    loft([[-29,4.2,3,-3],[-23,6.6,4.5,-2.5],[-12,8,6,-1],
      [-1,11,9,1],[9,16,10,1],[20,18,8.5,0],[32,13,5,-1],[40,6,3,-2]],20,.5,2);
    loft([[-16,4,2,4],[-11,6.4,4.5,6.5],[-5,7.1,6.5,8.5],
      [3,7,7.5,9],[10,6,6,8],[15,4,4,6]],20,.8,5);
    pair(()=>{
      gun(5.3,-2,-27,1.05,15);
      pod(16,1.5,17,12,12,30,16);
      local(19,2,6,()=>tube(0,0,0,5.2,13),0,PI/2);
      plate(2,2.4,[[21,-1],[36,-4],[39,2],[37,9],[21,13]]);
      local(37,2,3,()=>{
        plate(0,2,[[-10,-5],[2,-10],[10,-5],[8,7],[-6,10],[-11,6]]);
        disc(0,1,2,3.6,2,3.2);
      },0,0,-PI/2);
      local(9,0,8,()=>engine(0,0,12.8,4.8),PI/2);
    });
    pod(0,-10,28,34,4,7);
    block(0,-12,28,30,1,3);
  }

  function lambda() {
    pod(0,0,6,24,17,34);
    loft([[-39,4,2,-5],[-33,8,4,-3],[-27,8,6],[-8,7,7]],bevel,.8,1);
    local(0,5,0,()=> {
      plate(0,3.5,[[0,-14],[44,11],[46,27],[0,24]],.95);
      panels([0,2,-12],[44,2,11],[46,2,27],[0,2,24],4,7);
    },0,0,PI/2);
    pair(()=>{
      local(11,0,0,()=>{
        plate(0,3,[[0,-10],[46,13],[47,24],[0,14]]);
        panels([0,1.6,-10],[46,1.6,13],[47,1.6,24],[0,1.6,14],4,8);
        gun(47,0,11,1,16);
      },0,0,-.46);
      tube(12,0,2,4,29);
      gun(12,0,-16,1.15,14);
      block(5,0,23,7,3,3);
    });
  }

  function razorCrest() {
    loft([[-35,6,6,-2],[-30,10,10],[-16,11,12],[12,10,11],[28,8,8,-1],
      [35,7,5,-4]],bevel,.5,1);
    canopy(0,8,-20,17,8,24);
    block(0,4,4,38,4,23);
    pair(()=>{
      pod(11,-1,-12,5,9,20);
      gun(11,-2,-29,1.5,23);
      local(18,8,7,()=>{
        loft([[-23,8],[-21,9],[-9,9],[8,7.5],[11,8],[16,8],[19,6],[22,6]],24,.8,3);
        tube(0,0,-23,6,2);
        tube(0,0,-24,2.8,2);
        engine(0,0,29,6);
      });
      local(8,3,22,()=>plate(0,1.8,[[0,-13],[10,10],[11,16],[0,13]]),0,0,1.17);
      for(let i=0;i<6;i++) path([[8,11,-11+i*5],[10.8,5,-11+i*5]],.5);
    });
  }

  function n1() {
    loft([[-38,1],[-26,6,5],[-15,8,8.5],[0,7,7],[14,3,3],[24,1.5],[52,.3]],20,.5,2);
    ball(0,8.2,-6,5,6,11);
    disc(0,6,6,2.5,2);
    ball(0,7,6,2.45,2.4,2.45,16,8);
    pair(()=>{
      plate(0,2.3,[[0,-36],[24,-29],[25,-20],[18,-16],[6,2],[0,7]],.95);
      local(24.5,0,-20,()=>{
        loft([[-19,4],[-15,6],[-3,6.4],[8,5],[18,2.8],[29,.6],[44,.2]],20,.5,2);
        tube(0,0,-20,3,2);
        gun(0,0,-24,.72,8);
      });
    });
  }

  // Swept ring with optional opening facing -Z.
  function ringHull(radius, beam, height, opening, n, section=bevel) {
    const rows=sequence(n+1,i=>{
      const a=opening*.5+(TAU-opening)*i/n;
      return section.map(([x,y])=>[(radius+x*beam)*sin(a),y*height,-(radius+x*beam)*cos(a)]);
    });
    rows.forEach((row,i)=>{
      if(i) row.forEach((p,j)=>{
        const k=(j+1)%row.length;
        quad(rows[i-1][j],rows[i-1][k],row[k],p);
      });
      path(row,i%4?.3:.8,true);
    });
    for(let i=0;i<section.length;i++) path(rows.map(row=>row[i]),.5);
    if(opening) for(let j=1;j<section.length-1;j++){
      tri(rows[0][0],rows[0][j+1],rows[0][j]);
      tri(rows[n][0],rows[n][j],rows[n][j+1]);
    }
  }

  function lucrehulk() {
    ringHull(36,12,9,.76,74);
    // The detachable 696 m core sits inside a 3,009 m wide ring.
    coreShip(96*696/3009/68.8, true);
    block(0,0,20,16,10,24);
    pod(0,10,35,20,5,16);
    tower(0,12,35,7,6.4,7);
    pair(()=>{
      local(13.5,0,-33,()=>pod(0,0,0,20,14,14),0,.42);
      for(let j=0;j<9;j++) {
        const a=.55+j*.28;
        local(36*sin(a),9,-36*cos(a),()=>pod(0,0,0,5,2+j%3,9),0,-a);
      }
      tube(9,0,49,6.4,12,5.5);
      engine(9,0,62.5,5.5);
    });
  }

  function invisibleHand() {
    // The Providence-class hangar passes from port to starboard. Keep the
    // original rounded hull above and below it, with a deck on each lip.
    const fore=[-12,6.6,7.5], aft=[11,7.3,7.2];
    loft([[-72,3,6],[-67,6,9],[-53,8,9],[-32,6,8],fore],20,.5,2);
    loft([aft,[45,10,8],[59,8,5]],20,.5,2);
    for(const s of [-1,1]) {
      const arc=sequence(9,i=>(i+1)*PI/10);
      loft([fore,aft],arc.map(a=>[s*cos(a),s*sin(a)]),.8,2);
      plate(s*2.7,1.5,[[-7.6,-12],[7.6,-12],[10.8,11],[-10.8,11]]);
    }
    pair(()=>{
      ball(6,0,-49,3,6,14);
      plate(0,4,[[5,-31],[7.6,-12],[4,-12]]);
      plate(0,4,[[4,11],[10.8,11],[12.6,24],[10,56],[4,49]]);
      block(6.6,0,-12.5,2,7,1);
      block(9.7,0,11.5,2.2,7,1);
      pod(9,0,37,7.2,10,41,16);
      engine(8.6,0,64,4);
      engine(4,-4,63,3);
    });
    tower(0,6,46,6,20.5,10);
    pod(0,26.5,47,5,6,13);
    tower(0,7,-31,4,7,5);
    pod(0,-10,6,8,9,42,12);
    engine(0,0,66,4.2);
  }

  function serenity() {
    // Metres, measured with the landing gear down. The tapered cargo bay
    // leaves clearance for the pivoting engines and the two shuttles.
    loft([[-23,4,3,-3],[-18,8,6,-2],[-7,10,8,-1],[5,10,8],
      [13,8,7,1],[19,7,6,2]],16,.5,2);
    loft([[11,6,6,1],[16,9,8,2],[21,11,9,2],[26,11.5,9.5,2],
      [31,11,9,2],[36,8.5,7,2],[39,5,5,2]],28,.8,2);
    for(let i=0;i<14;i++) {
      const a=i/14*TAU;
      // Follow the elliptical drive casing along each rib.
      const rib=[[15,8.5,7.6],[21,11,9],[26,11.5,9.5],[31,11,9],[37,7.4,6.6]];
      loft(rib.map(([z,w,h])=>[z,.83,.76,2+h*sin(a),w*cos(a)]),bevel,.5);
    }
    engine(0,2,41,4.7);
    loft([[-41,2.6,2,6],[-38,4,3.2,6.8],[-33,4.3,3.6,6.7],
      [-29,3.1,2.8,5],[-25,3,2.8,3],[-19,4,3.3,1.8],[-11,6,4,2],[0,6,4,3]],bevel,.8,1);
    canopy(0,8,-35.5,7.5,2.8,10);
    pod(0,-4,-17,10,9,14);
    block(0,-5,-24,7,6,.7);
    for(let i=0;i<7;i++) path([[-3.4,-7.5+i*.8,-24.4],[3.4,-7.5+i*.8,-24.4]],.5);
    [5.1,5.4,5.7,6.1,7.1,8.3].forEach((y,i)=>pod(0,y,-19-i*2.15,8-i*.33,1.8,1.1));
    pod(0,7,2,8,4,18);
    pair(()=>{
      local(7,2,0,()=>{
        plate(0,3,[[0,-8],[8,-3],[14,-5],[14,5],[8,6],[0,11]],.93);
        panels([1,1.52,-6],[13,1.52,-4],[13,1.52,5],[1,1.52,10],3,4);
      },0,0,.2);
      local(17,4,0,()=>tube(0,0,0,3.6,7),0,PI/2);
      local(20,5,0,()=>{
        loft([[-13,4.8],[-12,5.6],[-9,6],[-6,5.8],[-4,5.3],[2,5.3],
          [6,4.6],[8,4.4],[10,3.6]],24,.8,3);
        tube(0,0,-13,4.3,1);
        tube(0,0,-13.6,2.8,.65);
        for(let i=0;i<12;i++)
          path([[0,0,-14],[4.3*cos(i*PI/6),4.3*sin(i*PI/6),-13.6]],.8);
        engine(0,0,14,3.8);
        block(0,5,-1,2,1.2,10);
      },.055);
      pod(8,6,-4,4.6,4,14,12);
      canopy(8,7,-7,3.6,1.6,6);
      for(const z of [-14,6]) {
        const leg=z<0?5:7;
        local(leg,-8,z,()=>pod(0,0,0,2.6,7.3,5),0,0,.38);
        pod(leg+1.3,-11,z,3.3,1.5,7);
      }
    });
  }

  function galactica() {
    const pegasus=id==='pegasus';
    if(pegasus) {
      // The Mercury class has a broad armoured spine and paired, inverted decks.
      loft([[-73,8,4],[-68,14,7],[-54,16,8],[-42,15,8],[-26,11,7],
        [15,11,7],[32,14,8],[48,13,7],[59,10,5]],bevel,.8,1);
      pod(0,7,-51,22,5,34);
      pod(0,7,0,15,4,71);
      pod(0,7,42,21,5,27);
      pod(0,-7,-45,19,5,40);
      for(let i=0;i<8;i++) pod(0,0,-29+i*8.5,24,15,8);
    } else {
      loft([[-73,5,3],[-69,12,5],[-61,16,7],[-48,15,8],[-37,10,7],
        [-28,8,6],[26,8,6],[37,11,7],[48,11,6],[59,9,5]],bevel,.8,1);
      pod(0,6,-51,16,6,30);
      pod(0,6,-2,12,5,64);
      pod(0,6,44,17,5,24);
      for(let i=0;i<26;i++) {
        const z=-34+i*2.7;
        pod(0,0,z,18+abs(z)*.12,13,1.15);
      }
    }
    pair(()=>{
      if(pegasus) {
        for(const z of [-24,1,26]) pod(15,0,z,18,8,13);
        for(const s of [-1,1]) {
          local(23,3.4*s,0,()=>{
            loft([[-43,3.4,2.1],[-38,5.7,3.5],[-28,5.7,3.6],
              [30,5.7,3.6],[40,5,3.4],[44,3.8,2.4]],bevel,.8,1);
            block(0,0,-43,5.7,2.7,1);
            block(0,0,44,6,2.8,1);
            pod(0,3.1*s,1,8,2,70);
          });
        }
      } else {
        for(let i=0;i<8;i++) {
          const z=-65+i*3;
          pod(10+i%2,3,z,7,5,1.4);
        }
        for(const z of [-25,0,25]) pod(15,0,z,18,5,7);
        local(20.6,0,-2,()=>{
          loft([[-42,3,2],[-38,5,3],[-30,5,3.4],[31,5,3.4],[39,4,2.8],[42,2,2]],bevel,.8,1);
          block(0,3,-1,6,1.6,68);
          for(let i=0;i<28;i++) path([[-4.8,2,-33+i*2.4],[4.8,2,-33+i*2.4]],.5);
          block(0,0,-42,5,2,1.4);
          block(0,0,42,4,1.6,1.4);
        });
      }
      const outer=pegasus?12:10;
      pod(outer,0,pegasus?46:49,pegasus?12:10,11,pegasus?28:21);
      for(const y of [-3,3]) engine(outer,y,63,2.95);
      if(pegasus) for(const y of [-3,3]) engine(4,y,64,3.1);
      else engine(3.7,0,64,3.5);
      for(let i=0;i<8;i++) disc(5,8,7*i-26,1.12,1.4,1,8);
    });
  }

  function zephyr() {
    // Long axial passenger hull through the rotating habitat.
    loft([[-51,1.5],[-47,3],[-38,3.8],[-27,3.8],[-20,2],[-9,2],[8,3],[31,2],
      [36,4],[45,3]],16,.8,2);
    tube(0,0,-12,4,8);
    local(0,0,-12,()=>ringHull(14,2.4,1.8,0,48),PI/2);
    for(let i=0;i<12;i++) {
      local(0,0,-12,()=>{
        block(0,8,0,1.3,14,1.5);
        path([[-1,3,-4],[0,13,0],[1,3,4]],.5);
        pod(0,14.5,0,4,4,5);
      },0,0,i*TAU/12);
    }
    for(let i=0;i<7;i++) tube(0,0,3+i*4,3.3,1.1);
    pair(()=>{
      pod(3.6,0,38,5,4,15,12);
      engine(3.5,0,49,2.3);
      pod(2,2,-32,4,3,14);
    });
  }

  function olympic() {
    loft([[-49,2,1.5],[-46,4,2.4],[-32,5,3.3],[-14,5,3.3],[24,4.5,3.3],
      [35,4,3.5],[42,3,2.5]],16,.5,2);
    pod(0,2.5,-20,8,3,46,16);
    pod(0,2.5,14,7,3,25,16);
    pair(()=>{
      for(let i=0;i<32;i++) path([[4.8,1,-33+i*2],[4.8,1,-32+i*2]],.8);
      local(4,1,28,()=>plate(0,1.2,[[0,-11],[4,8],[4.5,16],[0,11]]),0,0,1.09);
      pod(5,-1,25,5,5,34,16);
      engine(5,-1,46,2.5);
      engine(2,1.5,45,2);
    });
    canopy(0,2.2,-39,7,2,11);
  }

  function gemenon() {
    pod(0,1,-3,25,16,76);
    pod(0,5,-36,23,19,23);
    block(0,8,-47,15,4,3);
    block(0,8,2,18,8,56);
    tower(0,11,22,12,8,12);
    pod(0,20,20,14,5,15);
    pair(()=>{
      for(let i=0;i<5;i++){
        block(8,-5,-24+i*12,13,20,10);
        block(14,-4,-24+i*12,2,14,8);
      }
      pod(8,3,31,14,19,22);
      engine(8,4,49,6.8);
      engine(8,-6,46,4);
      tube(7,12,3,1.5,42);
    });
  }

  function coreShip(k=1, mounted=false) {
    ball(0,0,0,34.4*k,34.4*k,34.4*k,48,28);
    disc(0,0,0,34.4*k,3*k,34.4*k,48);
    disc(0,30*k,0,16*k,6*k,13*k);
    disc(0,33*k,0,11*k,3*k,9*k);
    tower(0,34*k,0,8*k,12*k,8*k);
    local(0,0,0,()=>tower(0,33*k,0,7*k,9.9*k,7*k),0,0,PI);
    for(let i=0;i<8;i++){
      local(0,0,0,()=>{
        pod(0,11*k,-31*k,5*k,13*k,5*k);
        pod(0,-18*k,-27*k,4*k,17*k,5*k);
        if(!mounted) {
          block(0,-32,-26,2,20,2);
          pod(0,-42,-26,8,3,9);
        }
        if(i%2===0) tower(0,24*k,-19*k,4*k,10*k,5*k);
      },0,i*TAU/8);
    }
  }

  function ebonHawk() {
    local(0,0,8,()=>{
      local(0,0,0,()=>loft([[-6,10],[-4,26],[-2,32],[2,32],[4,22],[6,12]],48,.8,3),-PI/2);
      disc(0,6,0,8,2,7);
      disc(0,7.5,0,5,1.5,4);
      for(let j=0;j<20;j++) {
        const a=TAU*j/20;
        path([[12*cos(a),6,12*sin(a)],[32*cos(a),2,32*sin(a)]],.5);
      }
      pair(()=>{
        plate(0,9,[[6,-34],[20,-42],[35,-15],[36,8],[22,22],[9,13]],.92);
        pod(24,3,-11,11,9,35);
        pod(24,1,16,13,11,30);
        block(16,0,28,16,8,13);
        block(16,0,35,13,5,1.2);
        for(let i=0;i<5;i++) path([[10+3*i,-2,36],[10+3*i,2,36]],.8);
        gun(26,0,-31,1,16);
      });
    });
    pod(-12,2,-24,14,11,33,12);
    canopy(-12,4,-34,11,4,13);
    pod(5,3,-18,14,9,29);
    block(0,0,42,19,8,9);
  }

  function rocinante() {
    // Corvette with a single drive bell and six retractable PDCs.
    const cross=[[1,.5],[.5,1],[-.5,1],[-1,.5],[-1,-.5],[-.5,-1],[.5,-1],[1,-.5]];
    loft([[-50,5,5],[-46,8,7],[-40,8,8],[-32,10,9],[-18,11,10],
      [-2,11,10],[12,12,11],[24,12,11],[28,10,10],[34,10,10]],cross,.8,1);
    for(let i=0;i<8;i++) {
      local(0,0,0,()=>{
        pod(0,9,-14,7,4,28);
        pod(0,11,14,8,4,21);
        if(i%2===0) {
          disc(0,11,-22,2.4,2);
          gun(0,12.4,-23.8,.66,5);
        }
        if(i%4===0) {
          disc(0,12,19,2.1,1.8);
          gun(0,12.85,17.2,.51,5);
        }
        for(let j=0;j<7;j++) path([[-3,13,7+j*2],[3,13,7+j*2]],.5);
      },0,0,PI*i/4);
    }
    tube(0,0,35,8.7,7);
    engine(0,0,51,9);
  }

  function donnager() {
    // Broad, armoured battleship, with lateral railguns and four drives.
    loft([[-50,6,6],[-46,10,9],[-35,11,10],[-29,13,11.8],
      [-15,13,11.8],[-11,12,11],[13,12,11],[17,13,12],[32,13,12],
      [36,11,10]],bevel,.8,1);
    pair(()=>{
      pod(7,0,-34,9,16,29);
      for(const side of [-1,1]) {
        local(6.6,side*7.1,0,()=>{
          pod(0,0,24,13.2,14.2,28);
          tube(0,0,37,5.9,6);
          engine(0,0,50,6.1);
        });
        pod(6,side*10,-22,9,5,32);
        pod(5,side*10,3,7,4,19);
        for(let j=0;j<6;j++) {
          const z=-32+j*11;
          local(9,side*10.8,z,()=>{
            disc(0,0,0,1.15,1.3);
            gun(0,1,-1,.3,2.8);
          },0,0,side>0?-.65:-PI+.65);
        }
      }
      pod(12,0,-15,6,9,22);
      local(14,0,-17,()=>disc(0,0,0,4.2,3.8),0,0,-PI/2);
      for(const y of [-.9,.9]) block(14,y,-28,2.1,1.3,25);
      block(14,0,-40,2.4,3.4,1.4);
      pod(12,0,5,3.2,13,19);
      for(let i=0;i<5;i++) block(13.2,0,-2+i*3.4,1.4,11,2.6);
    });
  }

  function viper() {
    if(id==='viper-vii') {
      // Flattened intakes blend into the shoulders of the later airframe.
      loft([[-51,1.2,1.3,-1],[-40,3.7,2.8,-1],[-23,5.4,4],
        [-6,7.5,5],[11,10,6.6],[30,8,6.4]],bevel,.8,1);
      canopy(0,3.8,-9,11.5,6.2,29);
      loft([[5,4,3.7,8],[16,6.3,5.5,8],[33,5.5,5.5,8]],bevel,.8,1);
      engine(0,8,42,5.6);
      local(0,10,17,()=>plate(0,2,[[0,-10],[10,10],[11.5,21],[0,16]],.9),0,0,PI/2);
      pair(()=>{
        loft([[-9,3.1,2.9,1,8],[-2,5.7,4.4,0,9],[13,6.7,5.9,-1,9],
          [26,6.4,6.1,-1,8.5],[35,5.8,5.8,-1,8]],bevel,.8,1);
        engine(8,-1,43,5.8);
        local(10,-1,9,()=>{
          plate(0,2.1,[[0,-13],[9,0],[17,14],[17,24],[0,19]],.94);
          gun(15.3,0,8,1,27);
        },0,0,-.24);
      });
      return;
    }
    loft([[-51,2,2],[-46,4,4],[-30,5,5],[-7,6,6],[12,8,7],[32,8,6]],12,.8,2);
    canopy(0,5,-4,12,7,26);
    local(0,8,20,()=>{
      tube(0,0,0,6,26,6.6);
      engine(0,0,42-20,6);
      local(0,4,0,()=>plate(0,2.4,[[0,-11],[9,10],[10,22],[0,16]]),0,0,PI/2);
    });
    pair(()=>{
      tube(8,0,18,6.4,31,7);
      engine(8,0,43,6.4);
      local(10,0,11,()=>{
        plate(0,2.4,[[0,-11],[16,12],[18,22],[0,18]],.93);
        panels([0,1.3,-10],[16,1.3,12],[18,1.3,22],[0,1.3,18],3,6);
        gun(15,0,6,1,25);
      },0,0,-.43);
      for(let i=0;i<5;i++) tube(8,0,9+4*i,6.95,1.2);
    });
  }

  function raider() {
    ball(0,0,3,14,8,22);
    pod(0,4,-10,18,11,33,16);
    ball(0,6,-25,7,1.4,2);
    pair(()=>{
      loft([[-63,.35,.4,0,22],[-54,3,1.8,0,25],[-35,5,3.8,1,26],
        [-18,8,6,0,25],[1,13,7,0,20],[15,14,7,0,17],[29,9,5,0,11],
        [34,4,3,0,9]],16,.5,2);
      gun(17,-2,-16,1.7,24);
      engine(10,0,40,5);
    });
  }

  function basestar() {
    disc(0,0,0,9,14);
    for(let i=0;i<6;i++) {
      const s=i%2===0?1:-1;
      local(0,s*7,0,()=>{
        const axial=i===0||i===3;
        loft([[axial?-85:-54,.5,.5],[axial?-68:-45,3,1.5],[axial?-28:-19,7,3],[-9,9,3.6],[-4,9,4],[4,6,4]],
          bevel,.8,1);
        for(let j=0;j<7;j++) block(0,s*2.7,-9-j*(axial?7:4.5),13-j*1.5,1.8,2.2);
      },s*.03,TAU*i/6);
    }
    disc(0,10,0,9,4,5);
    disc(0,-10,0,5,4,9);
  }

  function raptor() {
    loft([[-31,6.5,2.6,-2],[-26,10,5,-1],[-17,12.5,7.5],
      [10,12.5,7.5],[24,10.5,6],[29,7,4]],bevel,.8,1);
    canopy(0,2.4,-17,22,7.6,25);
    pod(0,8,8,12,4,22);
    pair(()=>{
      plate(0,3,[[10,-13],[21,-4],[22,11],[10,18]],.9);
      pod(13,-1,3,8,9,42);
      engine(13,-1,30,4.5);
      local(10,2,17,()=>plate(0,2,[[0,-9],[10,6],[10,19],[0,14]]),0,0,1.25);
      pod(8,-8,0,4,5,48);
      gun(19,0,-1,1.2,21);
    });
  }

  function colonialOne() {
    loft([[-49,2,2],[-46,4,4],[-39,5.5,5.5],[-27,5.5,5.5],[-13,5,5],[9,5,5],
      [34,5.5,5.5],[42,4.5,4.5],[47,4,4]],24,.5,3);
    pod(0,4,-29,8,5,31,16);
    canopy(0,4,-41,7,3,10);
    pair(()=>{
      plate(-1,1.5,[[3,-12],[9,4],[9,13],[4,10]],.9);
      tube(7,-2,11,1.7,26,2);
      engine(7,-2,27,2);
      local(3.5,3,30,()=>plate(0,1.3,[[0,-14],[16,8],[18,17],[0,12]]),0,0,1.33);
      for(let i=0;i<25;i++) path([[5.15,1,-29+i*2.4],[5.15,1,-28+i*2.4]],.8);
    });
    engine(0,0,52,4.5);
  }

  function nostromo() {
    // Tug with a low central spine between two taller engine housings.
    // The bridge projects ahead of the side pods, below the dorsal trunk.
    pod(0,0,1,25,15,68);
    loft([[-42,4,2,-3],[-38,7,5,-2],[-29,10,7,0],[-13,11,8,1],
      [4,10,7,1]],bevel,.8,1);
    pod(0,-4,-34,11,7,18);
    block(0,-4,-43,7,2,1);
    tower(0,7,-9,10,4,15);
    tower(0,11,-8,6,3,8);
    disc(0,14,-8,2,2);
    pair(()=>{
      plate(1,8,[[4,-34],[17,-27],[27,-5],[26,22],[10,33]],.83);
      pod(18,0,5,16,19,64);
      pod(23,-1,13,10,16,47);
      pod(14,-4,-22,9,13,31);
      tower(18,7,1,10,6,25);
      tower(9,7,18,8,4,14);
      for(let j=0;j<4;j++) tube(4.5+2.6*j,8,1,.95,30-j*1.5);
      for(let j=0;j<5;j++) block(26,0,1+j*5,5,9,3);
      pod(6,-2,32,12,12,16);
      engine(19,0,44,7.7);
      engine(6,-2,41,5);
      gun(14,0,-38,.53,12);
      gun(16,-1,-34,.34,12);
      gun(20,0,-29,.4,14);
      disc(14,12,-2,.42,6);
    });
  }

  function sulaco() {
    // Narrow transport with the sensor array well ahead of the armoured
    // bow, a ventral drop bay, and four GF-240 engines in two banks.
    loft([[-35,3,4],[-31,4,6],[-18,4,6],[-10,5,7],[20,5,7],[36,5,6]],bevel,.5,1);
    pod(0,6,5,8,5,39);
    pod(0,-6,-12,7,5.5,23);
    pod(0,-9,-9,5,4,14);
    tower(0,8,14,7,2.4,14);
    tower(0,10,17,4,2,5);
    tower(0,5,-25,6,2.2,10);
    for(let j=-2;j<=2;j++) {
      const z=-50+abs(j)*2;
      for(const x of [-1.4,1.4]) {
        const tip=z+(x>0?1:0);
        tube(x,j*1.53,(tip-33)/2,.17,-33-tip,.31,8);
        tube(x,j*1.53,tip+.6,.3,1.2,.3,8);
      }
      disc(j,11.4,14+2*j,.16,3+abs(j),.13,8);
    }
    pair(()=>{
      pod(4.8,0,12,3.8,10,49);
      pod(4.5,1,-24,3.8,10,15);
      for(let j=0;j<7;j++) block(5.2,0,-11+j*5,2.8,9,3.6);
      for(const y of [-3.6,3.6]) {
        pod(3.4,y,32,6.8,7.2,20);
        tube(3.4,y,40,3.15,10);
        engine(3.4,y,50,3.25);
      }
    });
  }

  function prometheusAlien() {
    loft([[-40,5,4],[-31,9,9],[-16,11,11],[5,11,11],[24,9,9],[36,7,5]],16,.5,2);
    pod(0,6,-19,15,10,30);
    canopy(0,9,-28,13,4,10);
    pod(0,8,11,11,9,36);
    pair(()=>{
      for(const z of [-20,20]) {
        plate(0,6,[[6,z-10],[17,z-8],[18,z+7],[6,z+12]],.85);
        local(18,0,z,()=>{
          loft([[-15,5],[-11,7],[-5,7],[5,6.6],[12,5]],20,.8,2);
          tube(0,0,-14,3.8,3);
          engine(0,0,20,5.5);
        });
      }
      pod(10,0,0,5,8,51);
      engine(5,0,42,4.7);
    });
  }

  function daedalus() {
    // The long forward hull sits between two parallel outboard hangars.
    loft([[-50,5,2],[-46,7,3.5],[-30,8,4],[-8,8,4],[0,11,5],
      [27,11,5],[38,8,4]],bevel,.8,1);
    pod(0,3,-24,12,5,37);
    pod(0,4,10,19,7,44);
    plate(0,4,[[-8,-10],[8,-10],[22,3],[24,32],[-24,32],[-22,3]],.92);
    tower(0,7,17,9,3,15);
    tower(0,10,18,5,2.8,8);
    pair(()=>{
      pod(19,0,9,12,9,55);
      block(19,4,10,9,2,41);
      block(19,0,-18.5,8,4,1);
      block(19,0,-19.05,6.7,2.7,.3);
      panels([15,5.1,-10],[23,5.1,-10],[23,5.1,30],[15,5.1,30],10,2);
      pod(7,0,31,9,10,29);
      for(let j=0;j<4;j++) tower(6.5,3,-37+j*8,2.8,2.5,5);
      engine(7,0,50,4.35);
      engine(19,0,40,3.45);
    });
  }

  function hatak() {
    // Metres. The 2020 concept drawing gives all three base edges as 450 m.
    // The aft edge of the circular ring sets the overall length.
    const radius=450/Math.sqrt(3);
    const corners=sequence(3,i=>[radius*sin(TAU*i/3),-radius*cos(TAU*i/3)]);
    const top=[0,290,0];
    for(let i=0;i<3;i++) {
      const v=corners[i],u=corners[(i+1)%3];
      const a=[v[0],-40,v[1]], b=[u[0],-40,u[1]];
      tri(top,b,a);
      for(let j=1;j<=12;j++) path([mix(top,a,j/12),mix(top,b,j/12)],.5);
      local(0,-20,0,()=>{
        const reach=i===0?550:950/Math.sqrt(3);
        plate(0,80,[[0,-reach],[180,-300],[175,-155],[0,-80],[-175,-155],[-180,-300]],.88);
        plate(35,45,[[0,-reach+40],[110,-260],[-110,-260]],.84);
        pod(0,-50,-215,170,80,300);
      },0,TAU*i/3);
    }
    tri(...corners.map(([x,z])=>[x,-40,z]));
    ringHull(376,74,45,0,60);
    disc(0,-50,0,145,80,195);
  }

  function jumper() {
    // Metres, pods retracted. The later model has a longer passenger cabin.
    const half=ship.length/2, w=ship.width/2, h=ship.height/2;
    const front=-half+1.9, rear=half-1.6;
    loft([[-half+.06,.57*w,.55*h],[-half+.4,.79*w,.84*h],
      [front,.93*w,h],[rear,.93*w,h],[half-.35,.85*w,.92*h],
      [half,.69*w,.78*h]],24,.8,3);
    // Recessed front viewport and the flat, full-height rear hatch.
    loft([[-half,.59*w,.36*h,.13*h],[-half+.38,.8*w,.49*h,.12*h],
      [-half+.74,.79*w,.48*h,.12*h]],bevel,.8,1);
    pod(0,0,half-.1,1.52,1.87,.2);
    pair(()=>{
      const x=w-.27;
      pod(x,0,0,.54,1.15,half*1.35,16);
      engine(x,0,rear+.38,.27);
      for(let i=0;i<4;i++) pod(x,0,front+(rear-front)*i/3,.54,1.39,.3);
    });
  }

  function normandy() {
    const sr2=id==='normandy-2';
    loft([[-55,1.3,1],[-45,3,2.4],[-25,4,3.2],[-8,6,5],[4,6,5],[22,4,3.6],[39,2,1.5]],16,.5,2);
    pod(0,sr2?3:3.65,-3,8,5.8,42,16);
    canopy(0,sr2?4.2:5,-19,6,2.1,12);
    pair(()=>{
      const tip=sr2?22:22.3;
      plate(0,2.8,[[2,-31],[11,-14],[tip-1,11],[tip,23],[9,10],[3,14]],.92);
      plate(2,2,sr2
        ? [[4,8],[14,19],[18,43],[14,39],[7,24]]
        : [[4,8],[11,16],[15,34],[12,31],[7,24]],.87);
      for(let i=0;i<2;i++) {
        const x=i===0?10:tip-4,z=6+i*(sr2?7:9);
        local(x,i ? .55 : -.7,z,()=>{
          const r=i===0?2.45:3;
          loft([[-18,.8],[-12,.73*r],[1,r],[13,r],[20.5,.8*r]],16,.8,2);
          engine(0,0,24,r*.88);
          path([[0,r*.85,-7],[0,r,1],[0,r,13],[0,r*.94,15]],.8);
        });
      }
      if(sr2) pod(5,2,7,4,7,44,12);
      for(let i=0;i<5;i++) path([[5+i*2,1.42,-19+i*4],[8+i*2,1.42,5+i*2]],.5);
    });
  }

  function unsc() {
    if(shape==='forward') {
      // The forward MAC rails project well beyond the pressure hull.
      const charon=id==='forward', h=charon?10:8.5;
      loft([[-30,4,4],[-22,6,6],[-9,7,h-1],[16,8,h-1],[39,6,6]],bevel,.8,1);
      for(const s of [-1,1]) {
        loft([[-55,3.8,h*.26,s*h*.68],[-50,4.7,h*.31,s*h*.69],
          [-30,4.7,h*.31,s*h*.69],[-23,5.6,h*.35,s*h*.65],[-9,5.6,4,s*h*.5]],bevel,.8,1);
        block(0,s*h*.45,-37,3,1.7,30);
      }
      pod(0,h-1,16,10,7,charon?31:22);
      tower(0,h,15,6,charon?7.4:5.7,12);
      pod(0,charon?17.4:14.2,14,10,2.7,9);
      pair(()=>{
        for(let i=0;i<5;i++) pod(6,0,-23+i*5,4,13,4.4);
        pod(9.5,0,charon?9:14,10,9,charon?41:30);
        pod(12,0,26,8.4,charon?14:11,charon?34:29);
        pod(6.6,0,29,9,14,25);
        for(const y of [-3.6,3.6]) engine(6.6,y,47,3.55);
        engine(12.5,0,charon?46:44,3.5);
      });
      return;
    }
    if(shape==='infinity') {
      // Long recessed midline between the stepped upper and lower armour belts.
      loft([[-59,4.2,5],[-54,5.4,6],[-30,6,7],[21,6,7],[47,5.7,6.6],
        [52,4.8,5.8]],bevel,.8,1);
      loft([[-55,4,1.5,5],[-43,6.2,3,6.5],[21,7,3.5,7],
        [37,6.8,3.4,6.5],[48,5,2.2,5]],bevel,.8,1);
      loft([[-47,4,1.7,-5],[-39,5.5,3,-6],[13,6.5,3.6,-7],
        [34,6.2,3,-6],[45,5.5,2,-5]],bevel,.8,1);
      pair(()=>{
        for(const y of [-3,3]) {
          for(let i=0;i<7;i++) {
            const x=5.1+Math.min(i,3)*.5;
            pod(x,y,-39+i*12,3.8,5.4,11.8);
          }
          engine(3.9,y,57,3);
          tube(2.4,y,-58,1.4,3);
        }
        pod(5.5,0,43,5.4,13,15);
      });
      return;
    }
    if(shape==='spirit') {
      // The Phoenix-class carrier has long side hangars flanking a narrow bow.
      loft([[-53,4.8,5.5],[-45,6.5,7],[-27,7,8],[-14,10,8],[18,10,8],
        [40,8,7]],bevel,.8,1);
      pod(0,7,-30,10,6,38);
      pod(0,-7,-12,14,8,47);
      pod(0,8,15,13,5,42);
      tower(0,9,22,6,6,11);
      pod(0,15,21,11,3,10);
      pair(()=>{
        pod(11,0,10,10,13,62);
        pod(13.5,5.5,9,7.2,6,48);
        pod(13.5,-5.5,9,7.2,6,48);
        for(let i=0;i<7;i++) block(16,0,-11+i*6,1.2,5,4.6);
        for(let i=0;i<5;i++) pod(7,0,-40+i*5,3.5,11,4.2);
        engine(12,0,45,4.5);
        for(const y of [-4,4]) engine(4.5,y,47,4);
      });
      return;
    }
    const halcyon=id==='pillar'||id==='dawn-under-heaven';
    const marathon=id==='marathon';
    const beam=halcyon?9:8, flank=halcyon?9:marathon?7.3:8.4;
    loft([[-49,5,5],[-41,beam-1,7],[-27,beam-1,7],[-8,beam,8],
      [17,beam,8],[33,beam-1,7],[42,beam-2,6]],bevel,.8,1);
    if(halcyon) {
      block(0,8,-27,11,7,27);
      pod(0,-7,-19,10,9,30);
      pod(0,0,-47,8,7,6);
    } else {
      for(const s of [-1,1]) {
        pod(0,s*6,-37,10,7,26);
        pod(0,s*7,-15,13,8,28);
      }
      if(!marathon) pod(0,8,12,13,6,35);
    }
    const towerHeight=halcyon?13:marathon?11:10;
    tower(0,7,16,8,towerHeight,13);
    pod(0,7+towerHeight,16,8,3,13);
    pair(()=>{
      pod(flank,0,21,halcyon?11:9,14,36);
      pod(flank,0,-13,marathon?8:6,13,25);
      for(let i=0;i<10;i++) {
        block(beam,3,-32+i*6,5,8,3.2);
        block(beam,-5,-32+i*6,5,4,3.2);
      }
      for(const y of [-4,4]) engine(5,y,47,4);
    });
  }

  function covenant() {
    const carrier=shape==='solace';
    const corvette=id==='ardent-prayer', armoured=id==='maugen';
    if(carrier) {
      // The CSO and CAS share a planform, but the CAS has a deeper hull.
      const cas=id==='shadow-of-intent';
      loft([[-55,2,1],[-52,6,2.4],[-44,9,3.2],[-29,10,3.5],[-14,7,2.8],
        [-2,10,3.5],[14,15,4.8],[29,14,4.3],[39,10,3.3],[47,4,2]],24,.5,3);
      ball(0,3,18,10,cas?4.1:3.3,22);
      ball(0,-2.8,6,5,cas?4.3:3.5,25,20,10);
      pair(()=>{
        loft([[-48,1.4,1,1,6],[-44,4.5,2.7,1,9],[-36,6.6,4.5,1,11],
          [-25,5.5,4,1,11],[-13,2.7,2.5,0,9],[-6,1.5,1,0,7]],20,.5,3);
        loft([[-12,1.6,1,0,7],[-2,4.5,2,0,12],[12,6,3.7,0,14.2],
          [24,5.5,3.8,-1,14.3],[36,4,2.8,-1,13],[44,1,1,-1,10]],16,.5,2);
        engine(7,0,45,2.6);
      });
      return;
    }
    const h=corvette?7:armoured?6:5;
    const bow=corvette?8:armoured?12.5:10;
    loft([[-55,1.3,1,-1],[-52,bow*.7,2.5,-1],[-44,bow,h*.85,-1],
      [-35,bow,h,-1],[-24,bow*.75,h*.8],[-15,6,h*.68],[-3,9,h*.8],
      [10,13,h,1],[22,14,h,1],[33,11,h],[41,7,h*.6],[47,3,1]],24,.5,3);
    ball(0,h-1,16,corvette?8:10,corvette?4:3,22);
    ball(0,2,-37,bow*.74,3.5,13);
    pair(()=>{
      const flank=corvette?15.3:armoured?19.5:18.7;
      loft([[corvette?-37:-21,1.5,1,0,6],[-12,3,2,1,10],[2,5,3.5,1,flank-2],
        [13,6,4,0,flank],[24,5.5,3.8,-1,flank],[35,4,3,-1,flank-2],
        [44,1,1,-2,11]],16,.5,2);
      ball(8,-3,22,5,corvette?5.8:armoured?4.3:3.2,18,16,8);
      if(armoured) ball(13,2,16,6.8,4,19,16,8);
      engine(7,0,44,2.7);
    });
  }

  function discoveryOne() {
    // Keep the command module spherical after fitting the full ship.
    ball(0,0,-43,5.9,6,6,36,20);
    pod(0,1,-48,7.3,1.2,2);
    for(let i=-1;i<=1;i++) tube(i*2.55,-2,-48,1.08,1.8);
    tube(0,0,2,.65,81);
    for(let i=0;i<32;i++) {
      const z=-30+i*2.1;
      block(0,0,z,2.4,2.4,1.82);
      path([[-1.2,1.24,z],[1.2,1.24,z]],.5);
    }
    disc(0,2,-23,.45,4);
    disc(0,4,-23,1,1.5,2.5);
    pod(0,0,41,7,7,14);
    for(let i=-1;i<=1;i++) engine(i*2.8,0,50,1.38);
  }

  function endurance() {
    ringHull(39,3,3,0,48);
    for(let i=0;i<12;i++) {
      local(0,0,0,()=>{
        pod(0,0,-39,18,11,15);
        block(0,5,-39,13,2.5,10);
        panels([-6.5,6.3,-44],[6.5,6.3,-44],[6.5,6.3,-34],[-6.5,6.3,-34],4,6);
        for(let j=-1;j<=1;j++) block(j*5,0,-46,3.8,8,3);
        if(i%3===0) {
          tube(0,0,-18,2,31,2,12);
          for(let j=0;j<6;j++) tube(0,0,-9-j*3.5,2.5,1.1);
        }
      },0,TAU*i/12);
    }
    disc(0,0,0,8,13);
    disc(0,7,0,6,3);
    plate(9,4,[[-3,-15],[3,-15],[8,9],[-8,9]],.72);
    pod(0,-8,0,11,5,21);
  }

  function ranger() {
    loft([[-42,8,3],[-37,11,5],[-25,12,7],[-8,13,9.5,-.5],
      [20,15,8],[32,14,5]],bevel,.8,1);
    pair(()=>{
      plate(0,5,[[9,-32],[17,-17],[23,27],[21,33],[12,33]],.9);
      panels([10,2.52,-27],[16,2.52,-14],[22,2.52,26],[15,2.52,28],7,4);
      pod(17,2,22,9,9,26);
      block(17,1,35,7,3,2);
    });
    canopy(0,5,-26,18,4,17);
    block(0,8,4,16,2,23);
    disc(0,9,4,6,1.8);
  }

  function redDwarf() {
    loft([[-51,4,4],[-45,10,7],[-33,12,8],[-12,10,6],[4,12,7],[26,13,8],[40,9,6]],bevel,.5,1);
    pod(0,7,-30,17,5,23);
    tower(0,7,21,14,3,20);
    tower(0,10,24,8,2,12);
    for(let i=0;i<12;i++) block(0,6,-20+i*3,17,4,1.5);
    pair(()=>{
      pod(10,1,14,12,12,41);
      engine(8.5,0,47,7.5);
      for(let i=0;i<6;i++) pod(10,-5,-37+i*6,7,8,5);
      disc(5,11,22,.48,4);
    });
    ball(7,-6,-18,9,7,12,12,8);
    ball(10,-7,-11,7,6,9,10,7);
    ball(5,-8,-21,7,5,8,11,7);
  }

  function cityDestroyer() {
    local(0,0,0,()=>{
      loft([[-3.4,5],[-3,14],[-1.9,27],[-1.1,38],[-.65,47],[0,50],
        [.7,49],[1,43],[1.5,32],[2.2,15],[2.4,4]],96,.8,2);
    },-PI/2);
    for(let i=0;i<24;i++) {
      const a=i/24*TAU;
      local(0,0,0,()=>{
        pod(0,1.7,-24,3,1,19);
        for(let j=0;j<3;j++) {
          const r=35+j*4;
          circle(0,1.42-.19*j,0,r,r,.5,0,.18,6);
        }
        path([[0,-3,13],[0,-1.9,27],[0,-1.1,38],[0,-.65,47]],.8);
      },0,a);
    }
    disc(0,-3.3,0,5,1,9);
    disc(0,-3.9,0,3,.6);
  }

  function ventureStar() {
    tube(0,0,.5,.4,93);
    for(let i=0;i<16;i++) {
      const z=-32+i*4;
      for(let k=0;k<3;k++) {
        local(0,0,0,()=>{
          path([[0,1,z],[.87,-.5,z+4],[0,1,z+4],[0,1,z]],.8);
          path([[0,1,z],[.87,-.5,z]],.8);
        },0,0,k*TAU/3);
      }
    }
    disc(0,0,24,3,.9);
    tube(0,0,31,.85,15);
    tube(0,0,43,5.5,1.2);
    tube(0,0,45,5.9,.8);
    tube(0,0,47,6.4,.7);
    pair(()=>{
      block(3,0,-37,6,.86,2);
      local(6,0,-30,()=>{
        tube(0,0,0,1,26);
        engine(0,0,15,1.6);
      },0,.14);
      block(2.3,0,-15,3,.4,34);
      for(const z of [-31,1]) block(.6,0,z,1.2,.35,.65);
      panels([.8,.21,-32],[3.8,.21,-32],[3.8,.21,2],[.8,.21,2],20,3);
      block(3,0,20,8,1,2);
      pod(7,0,20,3,3,8,12);
      for(let i=0;i<4;i++) pod(1.6,0,27+3*i,2,3,2.8);
    });
  }

  function babylon() {
    // The rotating habitat is circular. The raised spine and lateral
    // panels, rather than the drum alone, set the station's envelope.
    loft([[-47,3],[-43,3.8],[-36,3.8],[-31,6],[-25,7.65],[1,7.65],[19,6],
      [26,3.8],[31,4.6],[38,4.6],[42,3.2]],32,.8,4);
    tube(0,0,-47,1.8,2);
    for(let i=0;i<10;i++) tube(0,0,-25+i*2.8,8,1.1,8,32);
    for(let i=0;i<6;i++) tube(0,0,25+i*3,4.95,1.2);
    block(0,9,-1,3.2,2.1,69);
    pod(0,9.3,-32,5.3,5.4,16);
    for(const z of [-35,30]) block(0,6,z,3.1,6,2.2);
    pair(()=>{
      for(let i=0;i<4;i++) {
        const z=4+i*8;
        local(6,5.2,z,()=>{
          block(0,0,0,9,.48,6);
          panels([-4.5,.25,-3],[4.5,.25,-3],[4.5,.25,3],[-4.5,.25,3],3,6);
        },0,0,.53);
      }
      tube(3.9,1.4,34,1.5,31);
      gun(2.4,1.4,-42,.22,16);
    });
  }

  function whiteStar() {
    loft([[-49,1],[-38,6,4],[-8,9,7],[18,11,7],[32,9,6],[44,1,1]],20,.5,2);
    ball(0,5,5,6,5,18);
    pair(()=>{
      loft([[-31,1,1,1,5],[-12,6,4,1,10],[7,9,4,0,15],
        [21,8,4,0,19],[38,5,2,-2,25],[46,.5,.5,-4,29]],16,.5,2);
      loft([[-12,1,1,1,8],[14,4,3,4,11],[27,3,2,7,14],[42,.5,.5,10,18]],12,.5,2);
      engine(8,0,38,3.6);
    });
  }

  function omega() {
    pod(0,0,-33,15,14,26);
    tube(0,0,1,4,61);
    pod(0,0,31,16,14,26);
    // Keep clearance at both ends of the rotating midsection.
    local(0,0,0,()=>{
      for(const s of [-1,1]) {
        block(0,s*6,0,8,10,30);
        pod(0,s*10.4,0,11,5.6,34);
        for(let j=0;j<6;j++) block(0,s*7,-14+j*5.5,10,5,3.6);
      }
    },0,0,.32);
    pair(()=>{
      gun(4,3.5,-43,.7,15);
      gun(4,-3.5,-43,.8,16);
      pod(7.5,0,-30,5,8,19);
      pod(6,0,33,6,12,15);
      for(const s of [-1,1]) engine(4.3,s*4.3,49,4.05);
    });
  }

  function lexx() {
    loft([[-45,6,6],[-40,9,8],[-33,9,8],[-21,4,4],[-13,3,3],[2,6,6],
      [19,5,5],[34,3,4],[49,.8,1]],20,.8,2);
    pair(()=>{
        ball(10,1,-36,9.4,9.4,11,20,10);
      local(5,1,0,()=>ball(0,0,0,4,2,25,16,10),0,.14);
      gun(5,-4,-45,.36,16);
      for(let i=0;i<6;i++) {
        local(3.2,0,7+i*4,()=>pod(0,0,0,2,3,9),0,.32);
      }
    });
  }

  function heartOfGold() {
    // The novel's low swept hull, with a raised aft deck and rounded prow.
    loft([[-49,1.5,1.5,-1],[-46,6,3,-2],[-38,10,5,-2.5],[-25,12.5,6,-3],
      [-9,13.8,7,-2.5],[9,13.5,8,-1.5],[24,12,9,0],[35,11,8,.5],[41,9,6,0]],32,.5,4);
    ball(0,4,14,9,7,23,32,14);
    disc(0,11,14,5,3,3);
    pair(()=>{
      loft([[-34,.6,.5,-2,10],[-17,1.5,1,-1,12],[5,1.7,1.1,1,12],
        [24,1.6,1.5,2,11],[36,.6,.5,2,10]],12,.5);
      engine(5.5,0,47,5.2);
    });
  }

  function swordfish() {
    // Shorten the gun boom to leave room for the spherical escape pod.
    tube(0,0,-21,1.65,33,2.4);
    gun(0,0,-30,.94,31);
    ball(0,5,-4,9);
    pod(0,0,7,19,14,35);
    pair(()=>{
      plate(1,2.4,[[6,-6],[43,-17],[46,-11],[13,13]],.92);
      tube(37,1,-12,1.2,17);
      pod(10,0,15,7,9,31);
      local(7,0,23,()=>plate(0,1.3,[[0,-11],[13,7],[13,15],[0,13]]),0,0,1.1);
      path([[6,2.3,1],[42,2.3,-14]],.8);
    });
    local(0,1,31,()=>ringHull(12,2.6,3.5,0,32),PI/2);
    engine(0,1,37,8);
  }

  function andromeda() {
    loft([[-52,1],[-35,4,4],[-9,7,5],[9,9,6],[24,8,6],[39,4,3],[48,1]],20,.5,2);
    pair(()=>{
      for(const s of [-1,1]) {
        loft([[-29,1,1,2*s,4],[-18,2,2,6*s,11],[3,4,3,9.5*s,18],
          [18,4,3,9*s,22],[34,2,2,4*s,15],[42,.5,.5,2*s,5]],16,.5,2);
      }
      loft([[-17,2,1,0,4],[1,5,3,0,21],[19,5,3,0,32.5],[38,3,2,0,28],[46,.5,.5,0,21]],16,.5,2);
      engine(5,0,41,2.5);
    });
  }

  function planetExpress() {
    loft([[-51,1],[-40,7,6],[-25,12,11],[-10,15,13],[9,15,13],
      [24,13,12],[32,10,10],[37,8,8]],32,.8,3);
    ball(0,10,-13,8,7,13);
    ball(0,13,2,3.4,3.4,5);
    disc(0,19,1,.48,7);
    ball(0,23,1,1.5);
    local(0,8,18,()=>plate(0,2.8,[[0,-16],[11,7],[12,28],[0,13]]),0,0,PI/2);
    pair(()=>{
      plate(-2,3,[[9,-9],[24,19],[25,36],[10,20]],.9);
      for(let j=0;j<4;j++) ball(14.4,1,-9+j*7,1.2,1.9,1.9,12,6);
    });
    engine(0,0,49,10);
  }

  function yamato() {
    loft([[-49,2,4,3],[-43,5,6,1],[-27,8,7],[-2,9,7],[26,8,6],[42,6,5]],12,.5,1);
    tube(0,3,-48,2.6,4);
    plate(6,2,[[0,-48],[7,-31],[9,-1],[7,33],[-7,33],[-9,-1],[-7,-31]]);
    tower(0,7,4,9,6,19);
    tower(0,13,3,6,7,8);
    pod(0,20,3,9,4,6);
    disc(0,22.5,3,.5,4.5);
    tower(0,7,18,5,9,6);
    disc(0,7,-17,4,3);
    for(const z of [-29,-17,27]) {
      const y=z===-17?10:8;
      disc(0,y,z,4,4,3.7);
      local(0,y+1,z,()=>{
        for(let i=-1;i<=1;i++) gun(i*1.6,0,-4,.56,10);
      },.13,z>0?PI:0);
    }
    pair(()=>{
      plate(0,1.3,[[7,-3],[9.5,12],[9.25,17],[7,11]]);
      engine(6,0,40,2.4);
      for(let i=0;i<4;i++) disc(6,7,-8+i*6,1.4,2.5);
    });
    engine(0,0,52,6.7);
  }

  function birdOfPrey() {
    // The wings are in the shallow cruise position. The head takes up
    // roughly a quarter of the length and the shoulders begin at 40%.
    loft([[-38,5.5,3.8,0],[-27,5,3.4],[-15,5,3.5],[-8,6,4],
      [-3,10,5],[9,14,7,1],[25,14,7,1],[41,11,5],[48,7,3]],bevel,.8,1);
    loft([[-50,3,1,-1],[-47,7,3],[-42,9,5],[-34,10,5.5],
      [-28,8,4.5],[-22,5,3]],16,.5,2);
    pod(0,4,-35,11,4.2,16);
    tube(0,0,-47,1.8,5);
    for(let i=0;i<5;i++) pod(0,3,-15+i*3,11+i*.5,2,1.6);
    pod(0,5,12,16,7,33);
    tower(0,8,13,9,1.4,11);
    pair(()=>{
      plate(-1,2.4,[[2,-50],[9,-42],[11,-31],[5,-29]],.8);
      pod(12,1,21,10,12,37);
      for(let j=0;j<9;j++) pod(11,5,10+2.3*j,12,9,1.65);
      local(14,0,9,()=>{
        plate(0,3.5,[[0,-7],[7,-9],[28,-15],[29,-3],[17,17],[2,34]],.94);
        for(let i=0;i<8;i++) {
          const x=3+i*3.1, a=-6-i*.78, b=30-i*4;
          path([[x,1.8,a],[x,1.8,b],[x+2,1.8,b-3],[x+2,1.8,a-1]],.5,true);
        }
        pod(26,0,-8,5,5,15);
        gun(26,0,-20,.8,18);
        plate(1,3,[[0,-7],[8,-9],[12,18],[6,26],[0,30]],.96);
      },0,0,-.24);
      local(10,4,36,()=>plate(0,2,[[0,-7],[7,-5],[8,6],[0,4]]),0,0,.7);
      engine(5,0,50,3);
    });
  }

  function ktinga() {
    // Long, narrow boom. The tips of the downturned wings carry short
    // engines that occupy the last third of the ship in side elevation.
    ball(0,4,-43,7.7,5.4,6.8);
    disc(0,7.5,-43,8.5,2.5,8.3);
    disc(0,10,-45,3.2,3,2.6);
    pod(0,11,-42,2.4,5.8,2.6);
    tube(0,3,-48,2,4);
    loft([[-42,4,2,5],[-32,3,1.55,5],[-6,3.6,2,5],[0,6,2.6,5],
      [3,9,4,5],[21,13,3,4],[33,11,2,3]],bevel,.8,1);
    plate(4,5,[[-6,-1],[6,-1],[22,23],[21,35],[-21,35],[-22,23]],.79);
    pod(0,7,22,12,6,17);
    tower(0,9,24,7,2,12);
    pair(()=>{
      pod(10,5,19,6,5,22);
      local(17,4,26,()=>{
        plate(0,2.6,[[0,-10],[17,-3],[17,7],[0,13]],.95);
        panels([0,1.31,-10],[17,1.31,-3],[17,1.31,7],[0,1.31,13],3,6);
      },0,0,-.78);
      local(29,-9.6,16,()=>{
        loft([[0,1.8,2.2],[2,3.5,3.4],[5,3.5,3.6],[27,3.5,3.6],[29,3,3]],bevel,.8,1);
        engine(0,0,34,3.65);
        for(let j=0;j<5;j++) block(3.35,0,8+j*4,.45,2,3.1);
      });
    });
  }

  function klingon() {
    const heavy=shape==='neghvar';
    // The Vor'cha has a slim detachable command module, while the
    // Negh'Var has a deeper bow and a raised, overhanging aft deck.
    if(heavy) {
      loft([[-50,6,1],[-47,9,1.7],[-42,11,2],[-39,12,4,1],[-33,12,4.5,1],
        [-27,8,3.6],[-20,8,3.4],[-7,10,3],[8,14,3],[30,12,2.5]],bevel,.8,1);
      pod(0,-2.5,-39,13,5,17);
      tower(0,4,-36,7,2,6);
      pod(0,3,21,16,4,30);
      pod(0,6.8,28,12,5,19);
      plate(7,1.6,[[-5,24],[5,24],[8,47],[6,50],[-6,50],[-8,47]],.9);
      pod(0,-1,33,10,4,13);
    } else {
      loft([[-50,2,1,2],[-46,6,1.3,2],[-39,10,2.5,2],[-34,10,2.8,2],
        [-27,4,1.8,2],[-24,4,1.5,2],[-22,7,2.5,2],[-3,9,2.8,1],
        [15,14,3,1.4],[28,14,3,2],[32,9,2,2]],bevel,.8,1);
      pod(0,4.5,-37,6,2,7);
      tower(0,4,-22,7,3,6);
      pod(0,4,14,14,4,28);
      tower(0,5,21,13,3,16);
      tower(0,8,21,9,2.7,14);
    }
    const spread=heavy?30.5:32, drop=heavy?3:9;
    plate(1,4,[[0,-14],[17,4],[27,19],[27,29],[12,32],[-12,32],[-27,29],[-27,19],[-17,4]],.86);
    pair(()=>{
      pod(11,2,16,11,7,31);
      pod(6,3,-5,5,4,25);
      for(let j=0;j<5;j++) pod(11,5,7+4*j,9,2,3.6);
      const reach=spread-20, width=Math.hypot(reach,drop);
      local(20,1,21,()=>{
        plate(0,3.5,[[0,-10],[width,-5],[width,6],[0,10]],.93);
        panels([0,1.8,-10],[width,1.8,-5],[width,1.8,6],[0,1.8,10],4,6);
      },0,0,-Math.atan2(drop,reach));
      local(spread,1-drop,heavy?-11:5,()=>{
        loft([[0,1.3,1],[4,3.4,2],[9,3.6,3],[25,3.6,3.2],[35,3.1,3],[39,2.5,2]],bevel,.8,1);
        if(heavy) pod(0,0,41,5,4,19);
        else tube(0,0,39.5,2.4,3);
        engine(0,0,heavy?52:45,2.85);
        for(let j=0;j<5;j++) block(3.55,0,11+3*j,.55,2,2.3);
      });
      if(heavy) {
        pod(18,-3,19,7,8,23);
        pod(18,-7,17,9,6.5,26);
        gun(18,-7,5,1.3,14);
      }
    });
  }

  function warbird() {
    // The D'deridex has two open spaces in profile, separated by the
    // short side nacelles. The bow curves down into a pointed beak.
    loft([[-50,1,1,-12],[-48,5,4,-8],[-44,9,7,-4],[-39,12,9,0],
      [-33,13,9,2],[-29,11,8,3],[-25,8,5,6],[-20,6,2,9]],20,.8,2);
    loft([[-46,3,1,-7],[-42,8,3],[-36,11,3,7],[-30,10,3,9],
      [-23,8,2,10],[-14,5,1.5,10]],16,.5,2);
    pair(()=>{
      for(const s of [-1,1]) {
        const h=s>0?10:5;
        loft([[-37,3,1.6,h*s,6],[-28,8,1.5,h*s,10],[-14,9,1.6,h*s,14],
          [-6,12,3,10*s,17],[5,11,4,9.5*s,21],[14,9,3.8,9*s,22],
          [26,8,2,8*s,18],[37,6,1.8,6*s,11],[46,4,1.7,4*s,5]],16,.5,2);
        loft([[-30,4,1.3,h*s,4],[-10,7,1.5,h*s,6],[-4,9,2,10.5*s,7],
          [7,10,2,11*s,8],[22,9,2,9*s,8],[42,6,1.5,5*s,5]],12,.5,2);
        loft([[-11,1,1,4*s,31],[-5,4,3,6*s,30],[8,6,3,7*s,27],
          [17,5,2.5,6*s,25],[24,3,1,6*s,22]],12,.5,2);
      }
      local(33,0,0,()=>{
        loft([[-18,2,2.6],[-13,3,3.4],[2,4,4],[12,4,4],[16,2,2.5]],16,.8,2);
        for(let i=-1;i<=1;i++) path([[3,i,-13],[4,i,3],[4,i,12]],.8);
      });
      loft([[34,2,3,0,4],[36,5,5,0,5],[42,6,5,0,4],[47,5,3,0,3],
        [50,3,1,0,2]],16,.5,2);
      for(let j=0;j<7;j++) path([[1,12,-5+j*4],[13,13,-3+j*4],[19,12,j*4]],.5);
    });
  }

  function borg() {
    // Deterministic service trenches, blocks and conduits on a six-sided grid.
    let state=17;
    const rand=()=>((state=(state*16807)%2147483647)/2147483647);
    if(shape==='borgsphere') {
      ball(0,0,0,49,49,49,64,32);
      for(let i=0;i<20;i++) {
        const t=PI*((i+.5)/20-.5), y=49.3*sin(t), r=49.3*cos(t);
        circle(0,y,0,r,r,.5,0,TAU,64);
        for(let j=0;j<14;j++) {
          const a=j*TAU/14;
          circle(0,y,0,r+.5,r+.5,.8,a,a+rand()*.44,6);
          local(0,0,0,()=>block(0,0,-49.1,rand()*3+1,rand()*5+2,1.2),t,a);
        }
      }
      return;
    }
    block(0,0,0,97,97,97);
    for(let i=0;i<6;i++) local(0,0,0,()=>{
      const y=48.6;
      panels([-48,y,-48],[48,y,-48],[48,y,48],[-48,y,48],24,24);
      for(let u=-44;u<=44;u+=8) {
        for(let v=-44;v<=44;v+=8) {
          const h=rand()*1.8+.2;
          const w=2+rand()*5.4, l=3+rand()*4.6;
          if(rand()>.26) block(u,48.45+h/2,v,w,h,l);
          const z=v-3+rand()*6;
          path([[u-4,50,z],[u,50,z],[u,50,v+3],[u+4,50,v+3]],rand()>.77?.8:.5);
          path([[u-3,49,v-3],[u-3,49,v],[u+3,49,v]],.3);
        }
      }
    },i<4?i*PI/2:0,0,i===4?PI/2:i===5?-PI/2:0);
  }

  const models = {
    destroyer, victory:destroyer, resurgent:destroyer, executor:destroyer,
    venator:republicCruiser, acclamator:republicCruiser, falcon, deathstar:deathStar,
    xwing:xWing, ywing:yWing, awing:aWing, bwing:bWing, tie, interceptor:tie,
    tiebomber:tie, tantive, nebulon, moncal:monCal, slave1:slave, lambda,
    razorcrest:razorCrest, n1, lucrehulk, 'invisible-hand':invisibleHand,
    serenity, galactica, pegasus:galactica, rocinante, donnager,
    viper, raider, basestar, raptor, 'colonial-one':colonialOne,
    nostromo, sulaco, 'prometheus-alien':prometheusAlien, daedalus, hatak,
    puddlejumper:jumper, normandy, pillar:unsc, infinity:unsc, forward:unsc, spirit:unsc,
    solace:covenant, truth:covenant, 'discovery-one':discoveryOne, endurance, ranger,
    'red-dwarf':redDwarf, ufo:cityDestroyer, 'venture-star':ventureStar, babylon5:babylon,
    'white-star':whiteStar, 'star-fury':starfury, omega, lexx,
    'heart-of-gold':heartOfGold, swordfish, andromeda, 'planet-express':planetExpress, yamato,
    birdprey:birdOfPrey, ktinga, vorcha:klingon, neghvar:klingon, warbird,
    borgcube:borg, borgsphere:borg, zephyr, olympic, gemenon,
    'core-ship':coreShip, 'ebon-hawk':ebonHawk,
  };
  if(!Object.hasOwn(models,shape)) throw new Error(`Unknown ship shape: ${shape}`);
  models[shape]();

  function geometry(values) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(values,3));
    return geo;
  }
  const group = new THREE.Group();
  const hull = geometry(mesh);
  hull.computeVertexNormals();
  hull.computeBoundingBox();
  const min=hull.boundingBox.min.toArray(), max=hull.boundingBox.max.toArray();
  group.add(new THREE.Mesh(hull, new THREE.MeshBasicMaterial()));
  for(const [intensity,values] of strokes) {
    // The true solid extent must set the scale, even where an etched stroke
    // has been offset slightly above its panel to remain legible.
    for(let i=0;i<values.length;i++) {
      values[i]=Math.max(min[i%3],Math.min(max[i%3],values[i]));
    }
    const line = new THREE.LineSegments(geometry(values),new THREE.LineBasicMaterial());
    line.userData.intensity = intensity;
    group.add(line);
  }
  return group;
}
