import * as THREE from 'three';
import { actorsInVehicle, hitsVehicle, setVehicleBounds } from '@engine/world/actor-collision.js';
import { METRO_POINTS,TUNNEL_POINTS,TRANSIT_STOPS,TUNNEL_HOME,TUNNEL_HOME_RELEASE } from './transit-layout.js';
import { createTransitPath } from './transit-path.js';
import { createTransitVehicle,transitSign } from './transit-models.js';
import { createTunnelGlazing,maskTunnelWater,tunnelCeiling } from './tunnel-glazing.js';
import { SEA_BRIDGE,bridgeHeight,onBridge } from './sea-bridge.js';
import { buildTransitStations } from './transit-stations.js';
import { chooseVehicleColor } from './vehicle-colors.js';

export function buildSeaTransit({B,planes,layer,materials,scene}){
  const metroPath=createTransitPath(METRO_POINTS),tunnelPath=createTransitPath(TUNNEL_POINTS);
  const tunnelLabel=tunnelPath.sample(tunnelPath.length/2,{}),metroLabel=metroPath.sample(metroPath.length/2,{});
  // Keep level portals flush with the existing shore/court, without the
  // Catmull-Rom height overshoot that would claim the adjoining bridge floor.
  for(const p of tunnelPath.samples)p.y=Math.min(0,p.y);
  const concrete={tex:'concrete',tint:0xa2b2b5},dark={tex:'paint',tint:0x384b59},rail={tex:'steel',tint:0xb9cdd2};
  const teal={tex:'paint',tint:0x277b89},gold={tex:'paint',tint:0xe6c671},lamp={tex:'paint',tint:0xc1eeed,emissive:.7};
  const p={},q={};
  const metroStopDistances=TRANSIT_STOPS.filter(s=>s.service==='metro').map(s=>metroPath.project(...s.track,{}).s);
  const ribbonPositions=[],ribbonColors=[],ribbonColor=new THREE.Color();
  function face(a,b,c,d,look){
    ribbonColor.setHex(look.tint??0xffffff);
    for(const v of [a,b,c,a,c,d]){ribbonPositions.push(...v);ribbonColors.push(ribbonColor.r,ribbonColor.g,ribbonColor.b);}
  }
  function segment(a,b,offset,width,height,lift,look){
    const point=(p,side,up)=>[p.x+Math.cos(p.heading)*(offset+side*width/2),p.y+lift+up,p.z-Math.sin(p.heading)*(offset+side*width/2)];
    const al=point(a,-1,height/2),ar=point(a,1,height/2),bl=point(b,-1,height/2),br=point(b,1,height/2);
    face(al,bl,br,ar,look);
    // Continuous ribbons share boundaries; no hidden end caps or underside
    // faces. Thin lane/rail markings only need their visible upper surface.
    if(height>.2){face(point(a,-1,-height/2),point(b,-1,-height/2),bl,al,look);face(ar,br,point(b,1,-height/2),point(a,1,-height/2),look);}
  }
  const silver={tex:'paint',tint:0xdce7e3},ballast={tint:0x657b80};
  const clearOfPlatforms=(a,b=a)=>metroStopDistances.every(stop=>b<stop-15||a>stop+15);
  // Short, shared-boundary ribbons follow curves without angular gaps.
  // The darker track bed, silver rails and teal fascia form separate layers.
  for(let s=0;s<metroPath.length;s+=3){
    const end=Math.min(s+3,metroPath.length);
    metroPath.sample(s,p);metroPath.sample(end,q);
    segment(p,q,0,4.2,.36,-.22,concrete);
    segment(p,q,0,3.05,.025,-.025,ballast);
    for(const side of [-1,1]){
      segment(p,q,side*.75,.13,.15,.08,rail);
      segment(p,q,side*2.11,.10,.24,-.24,teal);
      // Leave the platform edge clear, including the small bend at each stop.
      segment(p,q,side*1.79,.26,.06,-.005,silver);
      if(clearOfPlatforms(s,end)){
        for(const h of [.46,1.03])segment(p,q,side*1.98,.075,.065,h,silver);
        segment(p,q,side*1.98,.035,.025,.89,lamp);
      }
    }
  }
  // Sleeper tops use the road mesh instead of hundreds of extra box draws.
  for(let s=.45;s<metroPath.length-.28;s+=.9){
    metroPath.sample(s-.13,p);metroPath.sample(s+.13,q);segment(p,q,0,2.6,.03,.005,dark);
  }
  for(let s=0;s<metroPath.length;s+=6){
    metroPath.sample(s,p);
    if(clearOfPlatforms(s))B.at(p.x,p.y,p.z,p.heading,()=>{
      for(const side of [-1,1])B.box(side*1.98,0,0,.085,1.08,.085,silver);
    });
    if(s%24===0&&s>28&&s<metroPath.length-35){
      B.box(p.x,-4,p.z,1.1,p.y+3.35,1.1,concrete);
      B.at(p.x,p.y,p.z,p.heading,()=>{
        B.box(0,-.7,0,4.3,.3,.95,teal);
        B.box(0,-.4,0,3.4,.08,.8,silver);
      });
    }
  }
  // A single continuous tube mesh encloses the roadway, with transparent
  // ocean-facing roof panels and regular steel ribs. The road stays dry.
  const {shell,cross}=createTunnelGlazing(tunnelPath);scene.add(shell);
  for(let s=0;s<tunnelPath.length;s+=6){
    tunnelPath.sample(s,p);tunnelPath.sample(Math.min(s+6,tunnelPath.length),q);
    segment(p,q,0,11.4,.45,-.25,dark);
    for(const side of [-1,1]){segment(p,q,side*5.45,.28,.7,.3,concrete);segment(p,q,side*4.3,.12,.04,.025,lamp);}
    if(s%12<6)segment(p,q,0,.14,.025,.025,gold);
    if(s%18<6){
      B.at(p.x,p.y,p.z,p.heading,()=>{
        B.box(0,5.65,0,2,.05,.35,lamp);
      });
      // Join each rib into a continuous strip. Adjacent segments share their
      // edges instead of drawing the hidden end caps of 24 overlapping boxes.
      const ring=cross.map(([x,y])=>{
        const r=Math.hypot(x,y-.4),point=(side,depth)=>{
          const u=x*(1+side*.055/r),v=.4+(y-.4)*(1+side*.055/r);
          return [p.x+Math.cos(p.heading)*u+Math.sin(p.heading)*depth,p.y+v,p.z-Math.sin(p.heading)*u+Math.cos(p.heading)*depth];
        };
        return [point(-1,-.08),point(1,-.08),point(1,.08),point(-1,.08)];
      });
      for(let j=1;j<ring.length;j++)for(let k=0;k<4;k++)face(ring[j-1][k],ring[j][k],ring[j][(k+1)%4],ring[j-1][(k+1)%4],teal);
      for(const end of [ring[0],ring.at(-1)])face(...end,teal);
    }
  }
  // Match the court-facing link to the adjoining blue pavement, through the bend.
  // Stop at the pool deck's west edge (x = -14); extending to -13 leaves a
  // one-metre coplanar overlap that flickers against the pool coping.
  // Keep the home slab just inside the voxel shoreline at z=31. The far
  // platform, footpath and bend meet edge to edge across their full width.
  const platformRects=[
    {x0:-42,x1:-14,z0:26,z1:30.97},
    {x0:-44,x1:-15,z0:168,z1:173},
    {x0:-15,x1:10,z0:168,z1:172},
    {x0:6,x1:20,z0:159,z1:168},
    {x0:6,x1:20,z0:155,z1:159,look:{tex:'paint',tint:0x3c4b58}},
  ];
  // A single apron reaches the arrival court's z=150 edge across its full
  // length, including the one-metre strip beside the tunnel mouth. These
  // same bounds supply the walking and driving floor.
  const approachRects=[{x0:30,x1:66,z0:150,z1:170},{x0:8,x1:17,z0:150,z1:160}];
  // The bridge owns the arrival court's y=0 surface. Subtract it and earlier
  // approach slabs before drawing: coplanar blue pavement fights the snowy
  // bridge on both sides. Keep the full rectangles below for navigation.
  const court={x0:SEA_BRIDGE.x-9,x1:SEA_BRIDGE.x+9,z0:150,z1:SEA_BRIDGE.z1};
  const paved=[court];
  for(const rect of approachRects){
    let pieces=[rect];
    for(const cut of paved)pieces=pieces.flatMap(r=>{
      const x0=Math.max(r.x0,cut.x0),x1=Math.min(r.x1,cut.x1),z0=Math.max(r.z0,cut.z0),z1=Math.min(r.z1,cut.z1);
      if(x0>=x1||z0>=z1)return [r];
      return [
        {x0:r.x0,x1:x0,z0:r.z0,z1:r.z1},{x0:x1,x1:r.x1,z0:r.z0,z1:r.z1},
        {x0,x1,z0:r.z0,z1:z0},{x0,x1,z0:z1,z1:r.z1},
      ].filter(p=>p.x0<p.x1&&p.z0<p.z1);
    });
    // The two-sided ribbon material would also draw a second wall inside
    // each joint at x=15 and x=33. Only the exposed edges need a fascia.
    for(const {x0,x1,z0,z1} of pieces){
      face([x0,0,z0],[x0,0,z1],[x1,0,z1],[x1,0,z0],dark);
      if(x0!==court.x1)face([x0,-.3,z0],[x0,-.3,z1],[x0,0,z1],[x0,0,z0],dark);
      if(x1!==court.x0)face([x1,0,z0],[x1,0,z1],[x1,-.3,z1],[x1,-.3,z0],dark);
    }
    paved.push(rect);
  }
  for(const [s,text]of [[11,'海底隧道 · 通往山脚'],[tunnelPath.length-17,'海底隧道 · 通往家园']]){
    tunnelPath.sample(s,p);B.at(p.x,p.y,p.z,p.heading,()=>{
      for(const x of [-5.8,5.8])B.box(x,0,0,.65,6.1,.8,concrete);
      B.box(0,6.1,0,12.2,.65,.8,teal);
    });transitSign(B,planes,p.x,p.y+6.4,p.z,text,0x246577,p.heading,8,.43);
  }
  for(const r of platformRects)B.box((r.x0+r.x1)/2,-.25,(r.z0+r.z1)/2,r.x1-r.x0,.28,r.z1-r.z0,r.look??concrete,{tag:'walkable'});
  const paint=(x,y,z,w,d,look)=>segment({x,y,z:z-d/2,heading:0},{x,y,z:z+d/2,heading:0},0,w,0,0,look);
  const stationGlass=buildTransitStations(B,planes,paint,shell.material);
  // Station panes and the tunnel use the same clear glass pass, retaining
  // the existing draw-call budget. Keep the station-only geometry for picks.
  const tubeGeometry=shell.geometry,glassGeometry=new THREE.BufferGeometry();
  for(const key of ['position','normal']){
    const tube=tubeGeometry.attributes[key].array,station=stationGlass.geometry.attributes[key].array,data=new Float32Array(tube.length+station.length);
    data.set(tube);data.set(station,tube.length);glassGeometry.setAttribute(key,new THREE.BufferAttribute(data,3));
  }
  const glassIndices=Array.from(tubeGeometry.index.array),offset=tubeGeometry.attributes.position.count;
  for(let i=0;i<stationGlass.geometry.attributes.position.count;i++)glassIndices.push(offset+i);
  glassGeometry.setIndex(glassIndices);glassGeometry.computeBoundingSphere();shell.geometry=glassGeometry;tubeGeometry.dispose();
  const ribbonGeometry=new THREE.BufferGeometry();ribbonGeometry.setAttribute('position',new THREE.Float32BufferAttribute(ribbonPositions,3));ribbonGeometry.setAttribute('color',new THREE.Float32BufferAttribute(ribbonColors,3));ribbonGeometry.computeVertexNormals();
  const ribbons=new THREE.Mesh(ribbonGeometry,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));ribbons.name='sea-transit-road-and-rail';ribbons.receiveShadow=true;scene.add(ribbons);
  const inRect=(r,x,z,margin=0)=>x>=r.x0+margin&&x<=r.x1-margin&&z>=r.z0+margin&&z<=r.z1-margin;
  const platform={id:'metro-platform',foot:{x:20,y:0,z:157},docked:()=>true,
    blocksBody(x,y,z){
      for (const car of vehicles) if (hitsVehicle(car.bounds,x,y,z)) return true;
      return false;
    },
    contains:(x,z)=>platformRects.some((r,i)=>i>0&&inRect(r,x,z)),
    levels(x,z,out){if(this.contains(x,z))out.push({y:0,site:'metro-platform'});},
    route(x,y,z,tx,ty,tz){
      if(z>=168&&tz>=168)return [{x:tx,y:0,z:tz}];
      const nodes=[{x:20,y:0,z:157},{x:8,y:0,z:157},{x:8,y:0,z:170},{x:tz>163?tx:x,y:0,z:170}];
      const points=[],from=z>163?3:x<10?1:0,to=tz>163?3:tx<10?1:0;
      for(let i=from;i!==to;i+=Math.sign(to-from))points.push(nodes[i]);
      points.push(nodes[to],{x:tx,y:0,z:tz});return points;
    },
    pick(ray){const hit=new THREE.Vector3();if(!ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),hit)||!this.contains(hit.x,hit.z))return null;return{t:hit.distanceTo(ray.origin),point:hit,site:'metro-platform'};},
  };
  const inApproach=(x,z,margin=0)=>approachRects.some(r=>inRect(r,x,z,margin));
  // The ends of the shelters are glazed. Enter along the open boarding
  // side, leaving the seats and the bus's swept path clear.
  function toConcourse(x,z){
    const side = z < 156.5 && Math.abs(x-36.5)<.5 ? -1 : z < 156.5 && Math.abs(x-11.5)<.5 ? 1 : 0;
    if (!side) return [{x,y:0,z:158}];
    const aisle = side < 0 ? 36 : 12;
    return [{x,y:0,z:154},{x:aisle,y:0,z:154},{x:aisle,y:0,z:158}];
  }
  const approach={id:'transit-concourse',foot:{x:24,y:0,z:158},docked:()=>true,contains:inApproach,
    levels(x,z,out){if(inApproach(x,z))out.push({y:0,site:'transit-concourse'});},
    driveHeight:(x,z,margin=0)=>inApproach(x,z,margin)?0:null,
    route(x,y,z,tx,ty,tz){return [...toConcourse(x,z),...toConcourse(tx,tz).reverse(),{x:tx,y:0,z:tz}];},
    pick(ray){const hit=new THREE.Vector3();if(!ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),hit)||!inApproach(hit.x,hit.z))return null;return {t:hit.distanceTo(ray.origin),point:hit,site:'transit-concourse'};},
  };
  const tunnel={id:'sea-tunnel',path:tunnelPath,shell,foot:TUNNEL_HOME,homeRelease:TUNNEL_HOME_RELEASE,exit:{x:60,y:0,z:158},release:{x:31,y:0,z:158},
    contains(x,z,margin=0){return tunnelPath.near(x,z).distance<=5.25-margin;},
    driveHeight(x,z,margin=0){if(onBridge(x,z))return null;const p=tunnelPath.near(x,z);return p.distance<=5.25-margin?p.y:null;},
    slope(x,z,heading){const p=tunnelPath.project(x,z);return p.slope*Math.cos(heading-p.heading);},
    levels(x,z,out){if(onBridge(x,z))return;const p=tunnelPath.near(x,z);if(p.distance<=5.25)out.push({y:p.y,site:'sea-tunnel'});},
    dryContains(x,y,z){const p=tunnelPath.near(x,z);return p.distance<=5.25&&y>=p.y-.15&&y<p.y+tunnelCeiling(p.side);},
    obstructed(x,z,y){if(onBridge(x,z))return false;const p=tunnelPath.near(x,z);return p.distance>5.1&&p.distance<5.8&&Math.abs(y-p.y)<5.7;},
    collides(x,y,z){
      if(onBridge(x,z))return false;
      const p=tunnelPath.near(x,z), side=Math.abs(p.side);
      if(p.distance>6.1)return false;
      const ceiling=p.y+tunnelCeiling(side+.46), outer=p.y+tunnelCeiling(Math.max(0,side-.46));
      return side>4.85 && y<outer && y+1.88>p.y || y<p.y-.002 && y+1.88>p.y-.5 ||
        y+1.88>ceiling-.1 && y<outer+.15;
    },
    route:(x,z,tx,tz)=>tunnelPath.route(x,z,tx,tz),
  };
  const busPoints=[];
  for(const z of [29,30,62,86,118,145])busPoints.push([26,bridgeHeight(z),z]);
  busPoints.push([26.6,0,150],[31,0,151],[34,0,154],[32,0,157],[29,0,159],[24,0,160],[19,0,159],[16,0,157],[14,0,154],[17,0,151],[21.4,0,150]);
  for(const z of [145,118,86,62,30,29])busPoints.push([22,bridgeHeight(z),z]);
  busPoints.push([22,0,28],[22,0,25.8],[22,0,24.8],[23,0,23.1],[25,0,23.1],[26,0,24.8],[26,0,25.8],[26,0,28]);
  const busPath=createTransitPath(busPoints,{closed:true});
  // The bridge has piecewise-linear ramps; curved horizontal interpolation
  // must not lift the bus above or push it below that exact driving surface.
  for(const p of busPath.samples)p.y=bridgeHeight(p.z);
  const metroColor=chooseVehicleColor('metro'),busColor=chooseVehicleColor('bus');
  const metroCars=Array.from({length:3},(_,index)=>createTransitVehicle(layer,materials,{index,color:metroColor}));
  const bus=createTransitVehicle(layer,materials,{bus:true,color:busColor});
  const vehicles = [...metroCars,bus];
  for(const car of vehicles){car.bounds={};scene.add(car.root);}
  const services={metro:{id:'metro',path:metroPath,cars:metroCars,speed:0,maxSpeed:13,accel:2.5,direction:1,dwell:8,stops:[],s:0,index:0,next:1},
    bus:{id:'bus',path:busPath,cars:[bus],speed:0,maxSpeed:6,accel:1.8,direction:1,dwell:7,stops:[],s:0,index:0,next:1}};
  const headlights={};
  for(const service of Object.values(services)){
    const light=new THREE.SpotLight(0xffedc2,24,30,Math.PI/5,.6,1.25),target=new THREE.Object3D();
    light.name=`${service.id}-headlight`;light.castShadow=false;light.target=target;
    scene.add(light,target);headlights[service.id]={light,target,origin:new THREE.Vector3(),forward:new THREE.Vector3()};
  }
  for(const service of Object.values(services)){
    service.stops=TRANSIT_STOPS.filter(s=>s.service===service.id).map(stop=>({...stop,s:service.path.project(...stop.track,{}).s})).sort((a,b)=>a.s-b.s);
    service.s=service.stops[0].s;
  }
  const front={},rear={};
  function vehicleAt(service,i,distance,box){
    const car=service.cars[i];
    service.path.sample(distance+(i-1)*8.15*(service.id==='metro'?1:0),p);
    if(service.id==='bus'){
      // Follow the curve with both ends. Rotating a long bus about a
      // point tangent swings its corners through the waiting passengers.
      const reach=car.length/2+.05;
      service.path.sample(distance+reach,front);
      service.path.sample(distance-reach,rear);
      p.x=(front.x+rear.x)/2;p.z=(front.z+rear.z)/2;
      p.heading=Math.atan2(front.x-rear.x,front.z-rear.z);
      p.y=bridgeHeight(p.z);
    }
    return setVehicleBounds(box,p.x,p.y,p.z,p.heading,car.width+.18,car.length+.16,2.67,p.slope);
  }
  const proposed = {};
  function clearTrack(service,nav,step,riders){
    const steps=Math.ceil(step/.25);
    for(let n=1;n<=steps;n++)for(let i=0;i<service.cars.length;i++){
      vehicleAt(service,i,service.s+service.direction*step*n/steps,proposed);
      if(actorsInVehicle(nav,proposed,riders))return false;
    }
    return true;
  }
  function place(service){
    for(let i=0;i<service.cars.length;i++){
      const car=service.cars[i];vehicleAt(service,i,service.s,car.bounds);
      car.root.position.set(p.x,p.y,p.z);car.root.rotation.set(-Math.atan(p.slope),p.heading,0,'YXZ');car.root.updateMatrixWorld(true);
    }
    const lead=service.id==='metro'?service.cars[service.direction>0?2:0]:service.cars[0];
    const facing=service.id==='metro'?(service.direction>0?1:-1):1;
    const {light,target,origin,forward}=headlights[service.id];
    origin.set(0,1.02,facing*(lead.length/2+.12));lead.root.localToWorld(origin);
    forward.set(0,-.035,facing).transformDirection(lead.root.matrixWorld);
    light.position.copy(origin);target.position.copy(origin).addScaledVector(forward,24);light.target.updateMatrixWorld();
  }
  Object.values(services).forEach(place);
  return {services,tunnel,platform,approach,place,clearTrack,stationGlass,stops:TRANSIT_STOPS,
    maskWater(coast){tunnel.waterMask=maskTunnelWater(coast,tunnelPath);},
    installView(stage,player){
      const scene=stage.scene,before=scene.onBeforeRender,after=scene.onAfterRender,interior=new THREE.Color(0x46504f),fogColor=new THREE.Color();
      let changed=false,background,sky,near,far,hemi;
      scene.onBeforeRender=function(renderer,current,camera){
        before?.call(this,renderer,current,camera);
        if(camera!==stage.camera||player.swimming||player.y>=-2||camera.position.y>=-1||!tunnel.contains(player.pos.x,player.pos.z))return;
        changed=true;background=scene.background;sky=stage.sky.visible;near=scene.fog.near;far=scene.fog.far;hemi=stage.hemi.intensity;fogColor.copy(scene.fog.color);
        scene.background=interior;stage.sky.visible=false;scene.fog.color.copy(interior);scene.fog.near=35;scene.fog.far=180;
      };
      scene.onAfterRender=function(renderer,current,camera){
        if(changed&&camera===stage.camera){scene.background=background;stage.sky.visible=sky;scene.fog.near=near;scene.fog.far=far;scene.fog.color.copy(fogColor);stage.hemi.intensity=hemi;changed=false;}
        after?.call(this,renderer,current,camera);
      };
    },
    drawMap(context,P,scale,dpr=1,labels=false){
      context.save();context.lineJoin=context.lineCap='round';
      for(const [path,color,dashed]of [[tunnelPath,'#f2bd72',true],[metroPath,'#147b8b',false]]){
        context.beginPath();path.samples.forEach((p,i)=>{const xy=P(p.x,p.z);if(i)context.lineTo(...xy);else context.moveTo(...xy);});
        context.strokeStyle='#244b60';context.lineWidth=Math.max(4*dpr,7*scale);context.stroke();
        context.strokeStyle=color;context.lineWidth=Math.max(2*dpr,3.4*scale);context.setLineDash(dashed?[5*dpr,4*dpr]:[]);context.stroke();context.setLineDash([]);
      }
      if(!labels)for(const stop of TRANSIT_STOPS){
        const [x,y]=P(...stop.at);context.fillStyle=stop.service==='metro'?'#168e9d':'#f3dc89';context.strokeStyle='#193c4e';context.lineWidth=1.5*dpr;context.beginPath();context.arc(x,y,3.4*dpr,0,Math.PI*2);context.fill();context.stroke();
      }
      for(const service of Object.values(services))for(const car of service.cars){const [x,y]=P(car.root.position.x,car.root.position.z);context.fillStyle=service.id==='metro'?'#f8faf1':'#e4ae52';context.fillRect(x-3*dpr,y-2*dpr,6*dpr,4*dpr);}
      if(labels){
        context.font=`600 ${11*dpr}px system-ui`;context.textAlign='center';context.textBaseline='middle';
        for(const [x,z,text]of [[tunnelLabel.x,tunnelLabel.z,'海底隧道'],[metroLabel.x,metroLabel.z,'海上地铁']]){
          const [px,py]=P(x,z),width=context.measureText(text).width+10*dpr;context.fillStyle='#173849e8';context.fillRect(px-width/2,py-9*dpr,width,18*dpr);context.fillStyle='#fff';context.fillText(text,px,py);
        }
        const stopLabel=(x,z,text,symbol)=>{
          const [px,py]=P(x,z),iconWidth=17*dpr,gap=4*dpr,pad=5*dpr,height=20*dpr;
          const textWidth=context.measureText(text).width,width=pad*2+iconWidth+gap+textWidth,left=px-width/2;
          context.fillStyle='#173849e8';context.fillRect(left,py-height/2,width,height);
          context.textAlign='left';context.font=`${15*dpr}px system-ui`;context.fillStyle='#ffe6a1';context.fillText(symbol,left+pad,py);
          context.font=`600 ${11*dpr}px system-ui`;context.fillStyle='#fff';context.fillText(text,left+pad+iconWidth+gap,py);
          context.textAlign='center';
        };
        stopLabel(-28,23,'家园地铁站','🚇');
        stopLabel(-30,181,'山脚地铁站','🚇');
        stopLabel(24,29,'家园公交站','🚌');
        stopLabel(24,86,'海桥公交站','🚌');
        stopLabel(24,154,'山脚公交站','🚌');
      }context.restore();
    },
  };
}
