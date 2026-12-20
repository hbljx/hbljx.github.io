import * as THREE from 'three';
import { BoxBatch } from '@engine/world/blocks.js';
import { makeSeat } from './seats.js';
import { HOUSE, LOFT_STAIR_DOOR, ROOF_ROOM, ROOF_GLASS, ROOF_PARKING } from './layout.js';
import { HOUSE_COLORS as colors } from './house-palette.js';

export function buildThirdFloor({ grid, layer }) {
  const B = new BoxBatch(layer), ceiling = new BoxBatch(layer), stairs = new BoxBatch(layer);
  const wood = { tex: 'maple' }, floor = { tex: 'greige_floor', tint: colors.parchment }, dark = { tex: 'black_metal' },
    trim = { tex: 'paint', tint: colors.trim }, sill = { tex: 'paint', tint: colors.facade },
    glass = { tex: 'glass', glass: true }, cushion = { tex: 'paint', tint: colors.heather }, china = { tex: 'paint', tint: colors.ivory };
  const barriers = [], slabs = [], stairPoints = [], hit = new THREE.Vector3();
  const glassVertices=[];
  let planeObstacle=()=>false;
  const lowerY = LOFT_STAIR_DOOR.y, roofY = HOUSE.height + 1;
  const midY = (lowerY + roofY) / 2, treadsPerFlight = 14;
  const rise = (midY - lowerY) / treadsPerFlight, run = 6 / treadsPerFlight;
  // Wait on the approach, clear of the opening leaf on the lower landing.
  const foot = { x: -17.25, y: lowerY, z: -5.25 }, exit = { x: -19.4, y: roofY, z: -5.25 };
  const room = ROOF_ROOM;
  const onDeck=(x,z,pad=0)=>x>=HOUSE.x0-pad&&x<=HOUSE.x1+pad&&z>=HOUSE.z0-pad&&z<=HOUSE.z1+pad;
  const inGlass=(x,z,pad=0)=>ROOF_GLASS.some(r=>x>=r.x0-pad&&x<=r.x1+pad&&z>=r.z0-pad&&z<=r.z1+pad);
  const insideRoom = (x, z) => x > room.x0 && x < room.x1 && z > room.z0 && z < room.z1;
  // The same nested rectangles describe the eaves, landing heights and picking.
  const soffit = 14.7;
  const roofTiers = [[-.55,14.96],[.35,15.26],[1.20,15.56],[2.05,15.86],[2.90,16.16]]
    .map(([inset,y]) => ({x0:room.x0+inset,x1:room.x1-inset,z0:room.z0+inset,z1:room.z1-inset,y}));
  const withinTier = (tier,x,z,pad) => x>=tier.x0-pad && x<=tier.x1+pad && z>=tier.z0-pad && z<=tier.z1+pad;
  function roofAt(x,z,pad=0) {
    for(let i=roofTiers.length-1;i>=0;i--) if(withinTier(roofTiers[i],x,z,pad)) return roofTiers[i];
    return null;
  }
  const obstacle = (x, z, w, d) => barriers.push({ x0: x-w/2, x1: x+w/2, z0: z-d/2, z1: z+d/2 });
  // The floor grid, visible glazing and walking surface share the same bounds.
  for(let x=HOUSE.x0;x<HOUSE.x1;x++)for(let z=HOUSE.z0;z<HOUSE.z1;z++)grid.set(x,10,z,inGlass(x+.5,z+.5)?null:'roof','roof');
  function pane(batch,hole,top){
    const [a,b,c,d]=hole,inset=.045,paneY=top-.008;
    glassVertices.push(a+inset,paneY,c+inset,a+inset,paneY,d-inset,b-inset,paneY,d-inset,a+inset,paneY,c+inset,b-inset,paneY,d-inset,b-inset,paneY,c+inset);
    for(const x of [a,b])batch.box(x,top-.043,(c+d)/2,.085,.055,d-c,dark);
    for(const z of [c,d])batch.box((a+b)/2,top-.043,z,b-a-.085,.055,.085,dark);
  }
  const xs=[...new Set([HOUSE.x0,HOUSE.x1,...ROOF_GLASS.flatMap(r=>[r.x0,r.x1])])].sort((a,b)=>a-b);
  const zs=[...new Set([HOUSE.z0,HOUSE.z1,...ROOF_GLASS.flatMap(r=>[r.z0,r.z1])])].sort((a,b)=>a-b);
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
    const x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2;
    // Start at the slab top. Extending the finish down into the slab also
    // draws a second strip along every exposed edge of the skylight openings.
    if(!inGlass(x,z))B.box(x,roofY,z,xs[i+1]-xs[i],.06,zs[j+1]-zs[j],floor);
  }
  for(const r of ROOF_GLASS)pane(B,[r.x0,r.x1,r.z0,r.z1],11.06);
  // Square pilasters support the stepped eave. Fit every window between its
  // posts; even the corner panes have a single owner as the camera circles.
  const copper = {tex:'paint',tint:colors.copper}, lamp = {tex:'glow',emissive:.55};
  const postWidth = .42, pilasters = new Set();
  function arcade(x, z, stops, alongX) {
    for (const at of stops) {
      const px = alongX ? at : x, pz = alongX ? z : at, key = px + ',' + pz;
      if (pilasters.has(key)) continue;
      pilasters.add(key);
      B.box(px,11,pz,postWidth,.46,postWidth,sill);
      B.box(px,11.46,pz,postWidth,2.35,postWidth,wood);
      B.box(px,13.81,pz,postWidth,.29,postWidth,copper);
      B.box(px,14.10,pz,postWidth,.60,postWidth,trim);
      obstacle(px,pz,postWidth,postWidth);
    }
    for (let i = 1; i < stops.length; i++) {
      const mid = (stops[i] + stops[i-1]) / 2, span = stops[i] - stops[i-1] - postWidth;
      const px = alongX ? mid : x, pz = alongX ? z : mid;
      const band = (y,h,depth,look) => B.box(px,y,pz,alongX?span:depth,h,alongX?depth:span,look);
      band(11,.42,.28,sill);
      band(11.42,.13,.34,copper);
      band(11.55,2.38,.08,glass);
      band(13.93,.26,.26,wood);
      band(14.19,.24,.34,trim);
      band(14.43,.27,.42,trim);
      obstacle(px,pz,alongX?span:.34,alongX?.34:span);
    }
  }
  const sidePosts = [room.z0,-8,-1,room.z1];
  for (const x of [room.x0,room.x1]) arcade(x,0,sidePosts,false);
  arcade(0,room.z0,[room.x0,-19,-14,-9,room.x1],true);
  // Jambs end at the original two-metre opening, clear of both animated leaves.
  const jambL = -12-postWidth/2, jambR = -10+postWidth/2;
  arcade(0,room.z1,[room.x0,-18,jambL],true);
  arcade(0,room.z1,[jambR,room.x1],true);
  B.box(-11,14.19,room.z1,2,.24,.34,copper);
  B.box(-11,14.43,room.z1,2,.27,.42,trim);
  B.box(-11,14.07,room.z1,1.30,.12,.23,lamp);
  const roomDoorBarrier = { x0: -12, x1: -10, z0: 5.78, z1: 5.94 };
  function setRoomDoorBarrier(blocked) {
    const index = barriers.indexOf(roomDoorBarrier);
    if (blocked && index < 0) barriers.push(roomDoorBarrier);
    else if (!blocked && index >= 0) barriers.splice(index, 1);
  }
  const stairDoor = LOFT_STAIR_DOOR;
  const stairDoorBounds = { x0: stairDoor.x - .06, x1: stairDoor.x + .06, z0: stairDoor.z0, z1: stairDoor.z1 };
  let stairDoorBlocked = false;
  const doors = [
    { id: 'loft-stair', automatic: true, x: stairDoor.x, z: stairDoor.z0, y: stairDoor.y + .02, interactY: stairDoor.y,
      width: stairDoor.z1 - stairDoor.z0 - .035, height: 2.88, closedYaw: -Math.PI / 2, openYaw: 0,
      surface: 'glass', color: 0x83aeb4, level: 1, bounds: stairDoorBounds,
      onBlockingChange: blocked => { stairDoorBlocked = blocked; } },
    // Hinges are measured from the bottom. Keep both leaves entirely above
    // the finished floor, including when looking up from the storey below.
    { id: 'roof-room-left', controlGroup: 'roof-room', x: -12, z: 5.86, y: roofY + .07, interactY: roofY, width: 1, height: 3.1,
      closedYaw: 0, openYaw: Math.PI / 2, color: 0x76583f, level: 1, bounds: { x0: -12, x1: -11, z0: 5.74, z1: 5.98 },
      onBlockingChange: blocked => setRoomDoorBarrier(blocked) },
    { id: 'roof-room-right', controlGroup: 'roof-room', x: -10, z: 5.86, y: roofY + .07, interactY: roofY, width: 1, height: 3.1,
      closedYaw: Math.PI, openYaw: Math.PI / 2, color: 0x76583f, level: 1, bounds: { x0: -11, x1: -10, z0: 5.74, z1: 5.98 },
      onBlockingChange: blocked => setRoomDoorBarrier(blocked) },
  ];
  const skylight = {x0:room.x0+3.50,x1:room.x1-3.50,z0:room.z0+3.50,z1:room.z1-3.50};
  const roofing = [trim,{tex:'paint',tint:0x578a7e},trim,{tex:'paint',tint:0x578a7e},copper];
  for (const [i,tier] of roofTiers.entries()) {
    const hole = roofTiers[i+1] || skylight;
    for (const [l,r,n,s] of [[tier.x0,hole.x0,tier.z0,tier.z1],[hole.x1,tier.x1,tier.z0,tier.z1],
      [hole.x0,hole.x1,tier.z0,hole.z0],[hole.x0,hole.x1,hole.z1,tier.z1]]) {
      ceiling.box((l+r)/2,soffit,(n+s)/2,r-l,tier.y-soffit,s-n,roofing[i],{tag:'walkable'});
    }
  }
  pane(ceiling,[skylight.x0,skylight.x1,skylight.z0,skylight.z1],roofTiers.at(-1).y);
  for (const x of [room.x0+.4,room.x1-.4]) ceiling.box(x,14.52,(room.z0+room.z1)/2,.20,.18,room.z1-room.z0-.4,wood);
  // Tea table, tray, kettle, cups and four armchairs.
  B.box(-11, 11.77, -1.5, 3.5, .16, 1.7, wood); obstacle(-11, -1.5, 3.5, 1.7);
  for (const x of [-12.35, -9.65]) for (const z of [-2.05, -.95]) B.box(x, 11, z, .14, .77, .14, dark);
  B.box(-11, 11.93, -1.5, 1.5, .07, .85, dark);
  const seatData = [[-11,.45,Math.PI],[-11,-3.45,0],[-13.7,-1.5,Math.PI/2],[-8.3,-1.5,-Math.PI/2]];
  const seats = seatData.map(([x,z,yaw],i)=>{
    B.at(x,11,z,yaw,()=>{
      for(const dx of [-.36,.36])for(const dz of [-.34,.34])B.box(dx,0,dz,.09,.55,.09,wood);
      B.box(0,.5,0,.9,.13,.86,cushion); B.box(0,.63,-.38,.9,.77,.12,wood);
      for(const dx of [-.43,.43])B.box(dx,.75,0,.1,.12,.86,wood);
    });
    obstacle(x,z,.95,.95);
    return makeSeat(`tea-${i}`, '三楼茶室 · 茶椅', x,11,z,11.63,yaw,[x+Math.cos(yaw)*1.05,z-Math.sin(yaw)*1.05],1.2);
  });
  // Four separate berths stay at the eastern edge, clear of the skylights.
  const apronX=ROOF_PARKING.x,apronZ=(HOUSE.z0+HOUSE.z1)/2,apronDepth=HOUSE.z1-HOUSE.z0-2;
  B.box(apronX,11.065,apronZ,9,.015,apronDepth,{tex:'paint',tint:0x576267});
  for(const x of [apronX-4.4,apronX+4.4])B.box(x,11.085,apronZ,.10,.01,apronDepth,china);
  for(const z of ROOF_PARKING.zs){
    for(const x of [apronX-4,apronX+4])B.box(x,11.09,z,.10,.01,8.8,china);
    for(const dz of [-4.4,4.4])B.box(apronX,11.09,z+dz,8,.01,.10,china);
    B.box(apronX,11.09,z,.12,.01,1.5,china);
  }
  // A two-flight outside stair links the existing second-floor landing to level three.
  for(let y=stairDoor.y;y<stairDoor.y+3;y++)for(let z=stairDoor.z0;z<stairDoor.z1;z++)grid.set(HOUSE.x0-1,y,z,null,'wallW');
  // Keep the exposed sill as permanent floor, including when the west wall is
  // cut away. The landing must stop at its outer edge, not overlap its top.
  for(let z=stairDoor.z0;z<stairDoor.z1;z++)grid.set(HOUSE.x0-1,stairDoor.y-1,z,'loft');
  for(let z=stairDoor.z0;z<stairDoor.z1;z++)grid.set(HOUSE.x0-1,roofY,z,null,'roof');
  const stairShift=HOUSE.x0+20;
  function slab(x0,x1,z0,z1,y,drawEnd=x1) {
    x0+=stairShift;x1+=stairShift;drawEnd+=stairShift;
    stairs.box((x0+drawEnd)/2,y-.14,(z0+z1)/2,drawEnd-x0,.14,z1-z0,floor,{tag:'walkable'});
    slabs.push({x0,x1,z0,z1,y,box:new THREE.Box3(new THREE.Vector3(x0,y-.14,z0),new THREE.Vector3(x1,y,z1))});
  }
  // Draw edge to edge with the sill/roof; collision support still extends into
  // the building so crossing the doorway remains continuous.
  slab(-28,-19.2,-6,-4,lowerY,-21); slab(-28,-22.5,-14,-12,midY); slab(-24.5,-19.2,-6,-4,roofY,-21);
  stairPoints.push(foot,{x:-27,y:lowerY,z:-5.25});
  for(let i=0;i<treadsPerFlight;i++){
    const z=-6-(i+.5)*run,y=lowerY+(i+1)*rise;
    slab(-28,-26,z-run/2,z+run/2,y);stairPoints.push({x:-27,y,z});
  }
  stairPoints.push({x:-27,y:midY,z:-13},{x:-23.5,y:midY,z:-13});
  for(let i=0;i<treadsPerFlight;i++){
    const z=-12+(i+.5)*run,y=midY+(i+1)*rise;
    slab(-24.5,-22.5,z-run/2,z+run/2,y);stairPoints.push({x:-23.5,y,z});
  }
  stairPoints.push({x:-23.5,y:roofY,z:-5.25},exit);
  const posts=new Set();
  function guard(x0,y0,z0,x1,y1,z1,steps=Math.ceil(Math.hypot(x1-x0,z1-z0)/1.1)){
    x0+=stairShift;x1+=stairShift;
    const dx=x1-x0,dy=y1-y0,dz=z1-z0,horizontal=Math.hypot(dx,dz);
    for(const lift of [.5,1])stairs.box((x0+x1)/2,(y0+y1)/2+lift-.0375,(z0+z1)/2,.075,.075,Math.hypot(horizontal,dy),dark,{rx:-Math.atan2(dy,horizontal),ry:Math.atan2(dx,dz),order:'YXZ'});
    for(let i=0;i<=steps;i++){
      const t=i/steps,x=x0+dx*t,y=y0+dy*t,z=z0+dz*t,key=[x,y,z].map(n=>n.toFixed(3)).join(',');
      if(posts.has(key))continue;posts.add(key);stairs.box(x,y,z,.075,1.04,.075,dark);
    }
  }
  // Continuous rails around all exposed landing edges; only the doorways and
  // the two stair mouths stay open. Sloped rails join the same corner posts.
  guard(-27.96,lowerY,-4.04,-20.06,lowerY,-4.04);guard(-27.96,lowerY,-4.04,-27.96,lowerY,-6);
  guard(-26.04,lowerY,-6,-20.06,lowerY,-6);
  for(const x of [-27.96,-26.04])guard(x,lowerY,-6,x,midY,-12,treadsPerFlight);
  guard(-27.96,midY,-12,-27.96,midY,-13.96);guard(-27.96,midY,-13.96,-22.54,midY,-13.96);
  guard(-22.54,midY,-13.96,-22.54,midY,-12);guard(-26.04,midY,-12,-24.46,midY,-12);
  for(const x of [-24.46,-22.54])guard(x,midY,-12,x,roofY,-6,treadsPerFlight);
  guard(-24.46,roofY,-6,-24.46,roofY,-4.04);guard(-24.46,roofY,-4.04,-20.94,roofY,-4.04);
  guard(-22.54,roofY,-6,-20.94,roofY,-6);
  for(const p of stairPoints)p.x+=stairShift;
  const pointAt=(x,y,z)=>({x,y,z,route:'third-stair',index:nearestIndex(x,y,z)});
  function nearestIndex(x,y,z){let best=0,d=Infinity;stairPoints.forEach((p,i)=>{const q=(p.x-x)**2+(p.z-z)**2+4*(p.y-y)**2;if(q<d){best=i;d=q;}});return best;}
  function obstructed(x,z,y){
    if (stairDoorBlocked && Math.abs(y - stairDoor.y) < .85 &&
        x >= stairDoorBounds.x0 && x <= stairDoorBounds.x1 && z >= stairDoorBounds.z0 && z <= stairDoorBounds.z1) return true;
    return planeObstacle(x,z,y) || y>=10.75&&y<14.7&&barriers.some(o=>x>o.x0-.04&&x<o.x1+.04&&z>o.z0-.04&&z<o.z1+.04);
  }
  const valid=(x,z)=>x>=HOUSE.x0+.5&&x<=HOUSE.x1-.5&&z>=HOUSE.z0+.5&&z<=HOUSE.z1-.5&&[-.35,0,.35].every(dx=>[-.35,0,.35].every(dz=>!obstructed(x+dx,z+dz,11)));
  function roofRoute(ax,az,bx,bz){
    const nx=(HOUSE.x1-HOUSE.x0-1)*2+1,nz=(HOUSE.z1-HOUSE.z0-1)*2+1;
    const pos=k=>({x:HOUSE.x0+.5+(k%nx)/2,y:11,z:HOUSE.z0+.5+Math.floor(k/nx)/2});
    function nearest(x,z){let best=-1,d=Infinity;for(let k=0;k<nx*nz;k++){const p=pos(k),q=(p.x-x)**2+(p.z-z)**2;if(q<d&&valid(p.x,p.z)){best=k;d=q;}}return best;}
    const start=nearest(ax,az),end=nearest(bx,bz),parents=new Int32Array(nx*nz).fill(-2),queue=[start];parents[start]=-1;
    for(let i=0;i<queue.length&&parents[end]===-2;i++){
      const k=queue[i];for(const n of [k-1,k+1,k-nx,k+nx]){
        if(n<0||n>=nx*nz||Math.abs(n%nx-k%nx)>1||parents[n]!==-2)continue;
        const p=pos(n);if(valid(p.x,p.z)){parents[n]=k;queue.push(n);}
      }
    }
    if(parents[end]===-2)return [];
    const path=[];for(let k=end;k!==-1;k=parents[k])path.unshift(pos(k));
    // Keep corners; remove only redundant collinear waypoints.
    const out=path.filter((p,i)=>!i||i===path.length-1||((p.x-path[i-1].x)!==(path[i+1].x-p.x))||((p.z-path[i-1].z)!==(path[i+1].z-p.z)));
    if(valid(bx,bz))out.push({x:bx,y:11,z:bz});return out;
  }
  function route(ax,ay,az,bx,by,bz){
    const onRoof=(x,y,z)=>y>=10.8&&onDeck(x,z);
    const onStair=(x,y,z)=>slabs.some(s=>Math.abs(y-s.y)<.35&&x>=s.x0&&x<=s.x1&&z>=s.z0&&z<=s.z1);
    const fromRoof=onRoof(ax,ay,az),toRoof=onRoof(bx,by,bz),toStair=onStair(bx,by,bz);
    if(fromRoof&&toRoof)return roofRoute(ax,az,bx,bz);
    const a=fromRoof?stairPoints.length-1:onStair(ax,ay,az)?nearestIndex(ax,ay,az):0;
    const b=toRoof?stairPoints.length-1:toStair?nearestIndex(bx,by,bz):0;
    const path=stairPoints.slice(Math.min(a,b),Math.max(a,b)+1);if(a>b)path.reverse();
    const tagged=path.map(p=>pointAt(p.x,p.y,p.z));
    if(fromRoof)tagged.unshift(...roofRoute(ax,az,exit.x,exit.z));
    if(toRoof)tagged.push(...roofRoute(exit.x,exit.z,bx,bz));
    else if(toStair)tagged.push(pointAt(bx,by,bz));
    return tagged;
  }
  const source={
    foot,exit,room,seats,route,roofRoute,insideRoom,doors,setPlaneObstacle(fn){planeObstacle=fn;},
    flightHeight(x,z){return roofAt(x,z)?.y ?? (onDeck(x,z,1)?12:0);},
    levels(x,z,out){
      // A separate site keeps rooftop clicks from routing through the tea room.
      const tier=roofAt(x,z); if(tier)out.push({y:tier.y,site:'tea-roof'});
      if(onDeck(x,z))out.push({y:11,site:'roof'});
      for(const s of slabs)if(x>=s.x0&&x<=s.x1&&z>=s.z0&&z<=s.z1)out.push({y:s.y,site:'third-stairs',tread:true,route:'third-stair',index:nearestIndex(x,s.y,z)});
    },
    obstructed,
    collides(x,y,z){
      const tier=roofAt(x,z,.3);
      const roofBase=tier && withinTier(skylight,x,z,-.3) ? tier.y-.06 : soffit;
      if (y < roofY && y > lowerY - 2 && x < HOUSE.x0 && slabs.some(s =>
        x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && y < s.y - .002 && y + 1.88 > s.y - .14)) return true;
      return obstructed(x,z,y)||!!tier&&y<tier.y-.02&&y+1.88>roofBase||inGlass(x,z,.46)&&y<10.98&&y+1.88>10.98;
    },
    pick(ray){
      let best=null;
      // Only the upper face is a destination; looking up inside the room must
      // not turn a ceiling click into a flight onto the roof.
      if(ray.direction.y<0){
        for (let i=roofTiers.length-1;i>=0;i--) {
          const tier=roofTiers[i],t=(tier.y-ray.origin.y)/ray.direction.y;
          if (t<0) continue;
          ray.at(t,hit);
          if (roofAt(hit.x,hit.z)===tier) {best={t,point:hit.clone(),site:'tea-roof'};break;}
        }
        const lower=(11-ray.origin.y)/ray.direction.y;
        if(lower>=0&&(!best||lower<best.t)){ray.at(lower,hit);if(inGlass(hit.x,hit.z))best={t:lower,point:hit.clone(),site:'roof'};}
      }
      for(const s of slabs){if(ray.intersectBox(s.box,hit)){const t=hit.distanceTo(ray.origin);if(!best||t<best.t)best={t,point:new THREE.Vector3(hit.x,s.y,hit.z),site:'third-stairs'};}}
      return best;
    },
  };
  const paneGeometry=new THREE.BufferGeometry();
  paneGeometry.setAttribute('position',new THREE.Float32BufferAttribute(glassVertices,3));paneGeometry.computeVertexNormals();
  const paneMaterial=new THREE.MeshLambertMaterial({color:0xa8d2df,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide});
  paneMaterial.forceSinglePass=true;
  const skylights=new THREE.Mesh(paneGeometry,paneMaterial);skylights.name='roof-skylights';skylights.userData.group='roof';skylights.renderOrder=4;
  return {source,skylights,batches:{thirdFloor:B,thirdRoomRoof:ceiling,thirdStairs:stairs}};
}
