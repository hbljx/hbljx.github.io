import * as THREE from 'three';
import { createOceanModel } from './ocean-models.js';
import { SHALLOW_REEFS } from './coral-models.js';
import { buildDeepSea, createSeabed, seabedAt } from './deep-sea.js';
import { createWhaleWaterEffects } from './whale-water.js';
import { CARRIER_HOME, HOUSE, ISLAND, MOUNTAIN_SITE, SEA_BRIDGE, SEA_LEVEL, SUBMARINE_HOME } from './layout.js';
import { BASEMENT } from './basement.js';
import { PATROL_LENGTH, samplePatrol } from './submarine-path.js';

// Bring the smaller foreground habitats in close around the places visitors enter the sea.
const COASTAL_HABITATS = [
  [-57,-48], [-23,-58], [11,-57], [47,-52], [68,-26], [-62,-10],
  [-60,30], [-33,53], [3,56], [48,42], [61,68], [-48,77],
  [-77,116], [-39,127], [63,119], [171,46], [183,102],
  [-54,170], [83,179], [-37,216], [87,237], [-28,264], [28,285], [74,274],
];

// Join the stepped rock gardens to the north reef. Reuse its draw and swim
// shader while leaving the shared reef geometry at other windows untouched.
function extendNorthReef(reef, bedAt) {
  const geometry = new THREE.BufferGeometry();
  const data = { position: [], normal: [], color: [], swimWeight: [], swimAxis: [] };
  const cube = new THREE.BoxGeometry(), color = new THREE.Color();
  const { position: p, normal: n } = cube.attributes;
  const origin = reef.position, scale = reef.scale;
  function box(x,y,z,w,h,d,tint,drift=0,grounded=false) {
    color.setHex(tint);
    for (const i of cube.index.array) {
      // This material draws both sides. Omit bottoms fully covered by the
      // supporting ledge, otherwise the two surfaces occupy the same plane.
      if (grounded && n.getY(i) < 0) continue;
      data.position.push((x+p.getX(i)*w-origin.x)/scale.x,
        (y+(p.getY(i)+.5)*h-origin.y)/scale.y, (z+p.getZ(i)*d-origin.z)/scale.z);
      data.normal.push(n.getX(i),n.getY(i),n.getZ(i));
      data.color.push(color.r,color.g,color.b);
      data.swimWeight.push(drift);
      data.swimAxis.push(.13,.025,0);
    }
  }
  const west = BASEMENT.x0, north = BASEMENT.z0;
  const patches = [
    [west-7,north+5,3.2,0xff8077], [west-13,north-9,5.4,0xb18add],
    [west+5,north-6,2.6,0xfbb95a], [west+14,north-11,4.2,0xf483ac],
    [west+39,north-9,3.1,0xb28eee],
  ];
  for (const [i,[x,z,rise,coral]] of patches.entries()) {
    const top = bedAt(x,z)+rise, side = i%2 ? -1 : 1;
    box(x,top-rise-.5,z,8,rise-1,5,0x597c80);
    box(x+.5*side,top-1.5,z-.3,6,1,3.8,0x709798,0,true);
    box(x,top-.5,z,4,.5,3,0x98aba0,0,true);
    // Upright seaweed, branching staghorn coral and a smaller fan on the ledge.
    for (let k=0;k<4;k++) {
      const bx=x+side*(k*.5-.4), height=1.7+(k*3+i)%5*.55;
      box(bx,top,z-.8,.24,height,.25,0x26997e,0,true);
      box(bx+.08,top+height-.025,z-.8,.3,.725,.24,0x70c882);
      box(bx,top+height*.52,z-.57,.18,.68,.22,0x52bb7e);
    }
    for (const [cx,cy,cz,s] of [[x-.7*side,top,z+.6,1],[x+2.9*side,top-.5,z+.55,.58]]) {
      box(cx,cy,cz,.35*s,1.85*s,.36*s,coral,0,true);
      for (const a of [-1,1]) {
        const y=cy+(.8+.26*a)*s;
        box(cx+.49*s*a,y,cz,.67*s,.26*s,.27*s,coral);
        box(cx+.7*s*a,y+.26*s,cz,.23*s,.72*s,.23*s,coral,0,true);
      }
    }
    // Layer schools above the foreground reefs, inside the sheltered cove.
    if (i===1 || i===4) continue;
    for (let k=0;k<7;k++) {
      const fx=x+(k-3)*1.03, fy=top+5.3+(k*3%5)*.34, fz=z+(k%3)*.65;
      const tint=i===2 ? 0x86dcea : 0xffbc56;
      box(fx,fy,fz,.66,.28,.19,tint,1);
      box(fx-.4*side,fy-.05,fz,.16,.38,.1,tint,1);
      box(fx+.19*side,fy+.145,fz,.072,.069,.202,0x28324b,1);
    }
  }
  cube.dispose();
  for (const [name, extra] of Object.entries(data)) {
    const base = reef.geometry.attributes[name], array = new Float32Array(base.array.length+extra.length);
    array.set(base.array); array.set(extra,base.array.length);
    geometry.setAttribute(name,new THREE.BufferAttribute(array,base.itemSize));
  }
  reef.geometry = geometry;
}

// Shallow life can be culled per animal or reef. Abyss scenery draws only underwater,
// without extra lights, shadow passes or frame-by-frame geometry uploads.
export function createOceanLife(deepBatch,tunnelPath=null){
  const creatures=[],swimmers=[],time={value:0};
  const seaOpacity={value:.9},waterLevel={value:SEA_LEVEL},viewDirection=new THREE.Vector3();
  const surfaceLift=()=>waterLevel.value+1.08;
  const whaleWater=createWhaleWaterEffects(time),effectsGroup=whaleWater.group;
  const tunnelGroup=new THREE.Group();tunnelGroup.name='tunnel-ocean-gardens';tunnelGroup.visible=false;
  const deepGroup=new THREE.Group();deepGroup.name='deep-sea-scenery';deepGroup.visible=false;
  const { terrain, bedAt } = createSeabed();
  const seabedLife = new THREE.Group();
  seabedLife.name = 'seabed-wildlife';
  seabedLife.visible = false;
  terrain.add(seabedLife);
  function highestBed(x,z,rx,rz){
    let height=-Infinity;
    const nx=Math.max(2,Math.ceil(rx)),nz=Math.max(2,Math.ceil(rz));
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      height=Math.max(height,bedAt(x+rx*(2*i/nx-1),z+rz*(2*j/nz-1)));
    }
    return height;
  }
  buildDeepSea(deepBatch);
  const deepMaterial=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  deepMaterial.onBeforeCompile=shader=>{shader.uniforms.uOceanTime=time;
    shader.vertexShader='attribute float swimWeight; attribute vec3 swimAxis; uniform float uOceanTime;'+String.fromCharCode(10)+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+String.fromCharCode(10)+'transformed+=swimAxis*swimWeight*sin(uOceanTime*3.+position.z*2.);');
  };
  const reefs=[[-49,16],[-49,-9],[-17,41],[17,42]];
  const cache=new Map();
  let whaleCount=0,nextAnimalId=0;
  function animal(kind,x,y,z,rx,rz,speed,phase=0,{group=null,geometry=null,scale=1,range=0,bedClearance=null,trackBed=false}={}){
    if(!geometry&&!cache.has(kind))cache.set(kind,createOceanModel(kind));
    geometry??=cache.get(kind);
    const followsSea=!group&&y>=-4&&y<0&&['whale','dolphin','shark','fish-school'].includes(kind);
    const parent=group??(y<-30?deepGroup:null);
    let minY=-Infinity,bedRadius=0;
    if(bedClearance!==null){
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      const {min,max}=geometry.boundingBox;
      bedRadius=Math.hypot(Math.max(-min.x,max.x),Math.max(-min.z,max.z))*scale+.18;
      // Swimmers clear the whole orbit. Bottom dwellers track the bed under their feet.
      const ground=trackBed?highestBed(x,z,bedRadius,bedRadius):highestBed(x,z,rx+bedRadius,rz+bedRadius);
      minY=ground+bedClearance;
      if(minY>waterLevel.value-1.5)return null;
      y=Math.max(y,minY);
    }
    const mesh=new THREE.Mesh(geometry,deepMaterial);
    mesh.name=`ocean-${kind}-${nextAnimalId++}`;
    mesh.userData={kind,x,y,z,rx,rz,speed,phase,followsSea,range,bedClearance,trackBed,bedRadius,minY};
    mesh.position.set(x,y+(followsSea?surfaceLift():0),z);
    mesh.scale.setScalar(scale);
    if(range)mesh.matrixAutoUpdate=false;
    mesh.updateMatrix();
    if(kind==='whale'){
      const phase=(whaleCount++%4)*2.25;mesh.userData.whalePhase=phase;
      whaleWater.attach(mesh,phase);
    }
    if(parent)parent.add(mesh);else creatures.push(mesh);
    if(kind!=='reef'||range)swimmers.push(mesh);
    return mesh;
  }
  for(const [x,z] of reefs)animal('reef',x,seabedAt(x,z)-.45,z,0,0,0);
  for (const reefIndex of SHALLOW_REEFS.keys()) {
    const geometry = createOceanModel('shore-corals', { groundAt: seabedAt, reefIndex });
    const corals = new THREE.Mesh(geometry, deepMaterial);
    corals.name = 'ocean-shore-corals';
    corals.userData.kind = 'reef';
    creatures.push(corals);
  }
  const basementGroup=new THREE.Group();basementGroup.name='basement-ocean-gardens';basementGroup.visible=false;
  const basementSchool=createOceanModel('fish-school',{fishCount:8});
  const localSchool=createOceanModel('fish-school',{fishCount:5});
  // The observatory opens onto the same sea as the island. Each window has
  // a reef garden and a small school; paths remain outside the glass envelope.
  const gardens = [
    [BASEMENT.x0-7, -9, 3.7], [BASEMENT.x1+7, -10, 4.5],
    [2, BASEMENT.z0-7, 3.7], [26, BASEMENT.z1+8.2, 4.1],
  ];
  for (const [i,[x,z,rise]] of gardens.entries()) {
    const reef=animal('reef',x,bedAt(x,z)-.23,z,0,0,0,0,{group:basementGroup});
    reef.scale.set(1.25,2.1,1.25);
    if (i===2) extendNorthReef(reef,bedAt);
    animal('fish-school',x,BASEMENT.y+rise,z,i<2?1.1:6,i<2?6:1.1,.19,i*1.4,
      {group:basementGroup,geometry:basementSchool,scale:.6});
  }
  animal('turtle',BASEMENT.x0-7,BASEMENT.y+2.3,5,1.2,3,.09,1,{group:basementGroup});
  animal('turtle',17,BASEMENT.y+5.5,BASEMENT.z0-7,3,1,.07,2,{group:basementGroup});
  // Schooling fish pass the submerged windows without crossing the walls.
  for(const [x,y,z,rx,rz,phase] of [
    [-13,2.7,HOUSE.z1+7,4,1.7,0],
    [HOUSE.x0-8,5.2,-19,1,4,1.1],
    [HOUSE.x1+10,3.8,-18,1.2,4,2.3],
  ]){
    const school=animal('fish-school',x,y,z,rx,rz,.24,phase);
    school.geometry=basementSchool;school.scale.setScalar(.68);
  }
  // Keep nearshore whales close to the waterline so their backs and breaches
  // read clearly from the house and beach.
  animal('whale',-24,-1.8,64,16,8,.055);animal('whale',-75,-2,12,8,18,.045,2);
  animal('whale',52,-1.8,90,14,9,.04,1);animal('whale',-89,-2.1,74,12,8,.05,2.8);
  animal('shark',-65,-3.4,-5,9,15,.12);animal('shark',26,-3,61,11,8,.1,2);
  animal('shark',-52,-3.2,82,11,7,.075,1.5);animal('shark',72,-3.4,24,10,7,.085,2.6);
  for(let i=0;i<3;i++)animal('dolphin',4,-1.8,48,12,5,.18,i*.7);
  for(const [i,x]of [-45,-12,23].entries())animal('fish-school',x,-2.6,i===0?17:39,3,2,.22,i);
  // Spread schools along the nearshore reef line and across the open-water
  // foreground, where they stay visible from the house and beach viewpoints.
  for(const [i,[x,z,rx,rz]]of [[-67,48,4.5,3],[-49,75,5,3],[-20,88,4.5,3],[4,57,4,2.5],[47,69,5,3],[70,90,4.5,3],[91,48,5,3]].entries()){
    const school=animal('fish-school',x,-2.6,z,rx,rz,.16,i*.72+.5);
    school.scale.setScalar(1.12);
  }
  const bottomDweller={bedClearance:.35,trackBed:true};
  animal('crab',-51,bedAt(-51,16)+.35,16,.45,.35,.12,0,bottomDweller);
  animal('crab',19.3,bedAt(19.3,40.3)+.35,40.3,.4,.3,.08,1,bottomDweller);
  animal('shrimp',-49,bedAt(-49,-9)+.5,-9,1,.7,.25,0,bottomDweller);
  animal('shrimp',-17,bedAt(-17,41)+.5,41,1,.8,.2,2,bottomDweller);
  animal('octopus',-47.2,bedAt(-47.2,17.6)+.35,17.6,.25,.3,.1,0,bottomDweller);
  animal('octopus',14.8,bedAt(14.8,43.4)+.35,43.4,.3,.25,.08,2,bottomDweller);
  animal('turtle',-40,-2.5,38,4,3,.08);

  // Both windows get a continuous sequence of schools from shore to shore.
  if(tunnelPath){
    const p={};
    const margin=Math.min(19,tunnelPath.length/4),span=tunnelPath.length-2*margin;
    const intervals=Math.max(1,Math.ceil(span/27));
    for(let i=0;i<=intervals;i++){
      tunnelPath.sample(margin+span*i/intervals,p);
      for(const side of [-1,1]){
        const offset=side*14;
        const x=p.x+Math.cos(p.heading)*offset,z=p.z-Math.sin(p.heading)*offset;
        const ground=bedAt(x,z),y=Math.max(p.y+1.7,ground+3.3);
        animal('fish-school',x,y,z,2.3,1.8,.16,i+side,
          {group:tunnelGroup,geometry:localSchool,scale:1.22,range:62,bedClearance:2.1});
        if(side===(i%2?-1:1)){
          const reef=animal('reef',x,ground-.35,z,0,0,0,0,{group:tunnelGroup,range:62});
          reef.scale.y=2.2;
          reef.updateMatrix();
        }
        if(i%4===2&&side===(i%8===2?-1:1)){
          animal('turtle',x,y+1.6,z,2.5,2,.08,i,{group:tunnelGroup,range:62,bedClearance:1.5});
        }
      }
    }
    tunnelPath.sample(150,p);
    animal('dolphin',p.x+15,p.y+4,p.z+4,3,4,.13,1,{group:tunnelGroup});
  }

  const routeProjection={};
  function clearWater(x,z){
    const nearIsland=x>ISLAND.x0-14&&x<ISLAND.x1+14&&z>ISLAND.z0-14&&z<ISLAND.z1+14;
    const nearMountain=Math.hypot(x-MOUNTAIN_SITE.x,z-MOUNTAIN_SITE.z)<MOUNTAIN_SITE.r+15;
    const nearBridge=Math.abs(x-SEA_BRIDGE.x)<14&&z>SEA_BRIDGE.z0-10&&z<SEA_BRIDGE.z1+10;
    const nearBerths=Math.abs(z-CARRIER_HOME.z)<14&&x>SUBMARINE_HOME.x-17&&x<CARRIER_HOME.x+17;
    return !nearIsland&&!nearMountain&&!nearBridge&&!nearBerths
      &&(!tunnelPath||tunnelPath.project(x,z,routeProjection).distance>16);
  }
  function habitatSchool(x,z,phase,coastal){
    const ground=bedAt(x,z),deep=ground<-80;
    const scale=deep?2.5:coastal?1.18:1.55;
    const clearance=deep?11:2;
    const y=Math.min(SEA_LEVEL-3,ground+(deep?16:4+phase%3));
    if(y<ground+clearance)return;
    animal('fish-school',x,y,z,coastal?3:5,coastal?2:4,.14,phase,
      {group:seabedLife,geometry:localSchool,scale,range:deep?112:84,bedClearance:clearance});
  }
  for(const [i,[x,z]] of COASTAL_HABITATS.entries()){
    if(!clearWater(x,z))continue;
    habitatSchool(x,z,i,true);
    const kind=['crab','shrimp','octopus','turtle'][i%4];
    const clearance=kind==='turtle'?2.8:.35;
    animal(kind,x+3,bedAt(x+3,z+2)+clearance,z+2,1.4,1,.12,i,
      {group:seabedLife,range:55,bedClearance:clearance,trackBed:kind!=='turtle'});
  }

  // Seed the complete modelled seabed in staggered patches. Keep their positions
  // stable across visits, with more room around the hand-placed shore habitats.
  terrain.geometry.computeBoundingBox();
  const {min,max}=terrain.geometry.boundingBox;
  const columns=Math.ceil((max.x-min.x)/76),rows=Math.ceil((max.z-min.z)/76);
  for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
    const i=row*columns+column;
    const x=min.x+(column+.5+(i*7%13-6)*.018)*(max.x-min.x)/columns;
    const z=min.z+(row+.5+(i*11%17-8)*.014)*(max.z-min.z)/rows;
    if(clearWater(x,z)&&!COASTAL_HABITATS.some(([cx,cz])=>Math.hypot(x-cx,z-cz)<28))habitatSchool(x,z,i*.71,false);
  }

  // Place mid-water encounters off the hull's route as well as above the seabed.
  const patrolPoint={};
  const patrolStops=Math.ceil(PATROL_LENGTH/82);
  // The submarine's follow camera sits farther back, especially in portrait.
  const patrolRange=340;
  for(let i=0;i<patrolStops;i++){
    samplePatrol(PATROL_LENGTH*(i+.5)/patrolStops,patrolPoint);
    const offset=i%2?-38:37;
    const x=patrolPoint.x+Math.cos(patrolPoint.yaw)*offset,z=patrolPoint.z-Math.sin(patrolPoint.yaw)*offset;
    const y=patrolPoint.y+7+(i%4)*4;
    animal('fish-school',x,y,z,7,6,.11,i,{group:seabedLife,geometry:localSchool,scale:3.3,range:patrolRange,bedClearance:12});
  }
  samplePatrol(0,patrolPoint);
  animal('fish-school',patrolPoint.x-38,patrolPoint.y-16,patrolPoint.z-26,6,5,.12,1,
    {group:seabedLife,geometry:localSchool,scale:4.1,range:patrolRange,bedClearance:9});
  animal('shark',patrolPoint.x-66,patrolPoint.y-22,patrolPoint.z+26,10,7,.075,2,
    {group:seabedLife,scale:1.65,range:patrolRange,bedClearance:8});
  for(const [i,[x,y,z]] of [[-227,-38,378],[-263,-104,389],[-245,-179,434],[-714,-294,526],[-484,-307,410]].entries()){
    animal('fish-school',x,y,z,7,5,.11,i,{group:seabedLife,geometry:localSchool,scale:2.8,range:patrolRange,bedClearance:10});
  }

  animal('whale',-390,-285,320,26,18,.045);
  animal('shark',-445,-305,545,20,16,.07,1);
  for(const [i,x] of [-370,-540,-595].entries()){
    animal('fish-school',x,-345+i%2*12,290+i*100,18,12,.1,i,{scale:3});
  }
  // One GPU-animated draw for drifting plankton, with static buffers.
  const motes=[],moteColors=[],moteTint=new THREE.Color();
  for(let i=0;i<240;i++){
    motes.push(-320-(i*97%370),-412+(i*31%120),210+(i*137%365));
    moteTint.setHex(i%3?0x83eddd:0x9cbcff);moteColors.push(moteTint.r,moteTint.g,moteTint.b);
  }
  const moteGeometry=new THREE.BufferGeometry();
  moteGeometry.setAttribute('position',new THREE.Float32BufferAttribute(motes,3));
  moteGeometry.setAttribute('color',new THREE.Float32BufferAttribute(moteColors,3));
  const moteMaterial=new THREE.PointsMaterial({size:1.4,vertexColors:true,transparent:true,opacity:.6,depthWrite:false});
  moteMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uOceanTime=time;
    shader.vertexShader='uniform float uOceanTime;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y=-412.+mod(position.y+412.+uOceanTime*1.4,120.); transformed.x+=sin(uOceanTime*.3+position.z)*2.;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=1.-smoothstep(.15,.5,length(gl_PointCoord-vec2(.5)));\n#include <opaque_fragment>');
  };
  deepGroup.add(new THREE.Points(moteGeometry,moteMaterial));
  const tunnelView={};
  function update(dt,carrier,camera){
    if(camera){
      basementGroup.visible=camera.position.y<-.5&&Math.abs(camera.position.x)<70&&Math.abs(camera.position.z)<65;
      const height=camera.position.y-waterLevel.value;
      terrain.visible=height<0||height>6;
      seabedLife.visible=height<0;
      camera.getWorldDirection(viewDirection);
      const lookingDown=THREE.MathUtils.smoothstep(Math.max(0,-viewDirection.y),.04,.7);
      const aerial=THREE.MathUtils.smoothstep(height,2,14);
      seaOpacity.value=height < 0 ? .9 : .9 - .58 * aerial * (.7 + .3 * lookingDown);
    }
    // Follow the actual tunnel path so the glass scenery is also visible near
    // both portals, instead of relying on a rectangular world-space cutoff.
    if (camera && tunnelPath && camera.position.y < waterLevel.value) {
      tunnelPath.near(camera.position.x,camera.position.z,tunnelView);
      tunnelGroup.visible = tunnelView.distance < 6;
    } else tunnelGroup.visible = false;
    time.value+=Math.min(dt,.1);
    for(const mesh of swimmers){
      const a=mesh.userData,parent=mesh.parent;
      if((parent===seabedLife||parent===tunnelGroup||parent===basementGroup)&&!parent.visible)continue;
      if(a.range&&camera){
        const dx=camera.position.x-a.x,dy=camera.position.y-a.y,dz=camera.position.z-a.z;
        mesh.visible=Math.abs(dy)<180&&dx*dx+dy*dy+dz*dz<a.range*a.range;
        if(!mesh.visible)continue;
      }
      if(a.kind==='reef')continue;
      const t=time.value*a.speed+a.phase;
      let x=a.x+Math.cos(t)*a.rx,z=a.z+Math.sin(t)*a.rz,y=a.y+(a.followsSea?surfaceLift():0);
      const floor=a.trackBed?highestBed(x,z,a.bedRadius,a.bedRadius)+a.bedClearance:a.minY;
      if(a.trackBed)y=floor;
      if(a.kind==='dolphin')y+=Math.pow(Math.max(0,Math.sin(time.value*.65+a.phase)),8)*2.3;
      else if(a.kind==='whale')y+=Math.sin(time.value*.22+a.phase)*.55;
      // Dive below the hull if the visitor sails over a swimming animal.
      let blocked=false;
      if(carrier){const p=carrier.toLocal(x,z);if(Math.abs(p.x)<12&&Math.abs(p.z)<39){y=Math.min(y,carrier.mesh.position.y-6);blocked=true;}}
      if(a.bedClearance!==null)y=Math.min(waterLevel.value-1.5,Math.max(y,floor));
      if(a.kind==='whale'){
        a.whaleBlocked=blocked;
        const action=(time.value+a.whalePhase)%9;
        const jumping=!blocked&&action>=4.5&&action<7.05,progress=(action-4.5)/2.55;
        if(jumping){y+=Math.sin(progress*Math.PI)*5.2;mesh.rotation.x=-Math.sin(progress*Math.PI)*.48;}
        else mesh.rotation.x=0;
      }
      mesh.position.set(x,y,z);mesh.rotation.y=Math.atan2(-Math.sin(t)*a.rx,Math.cos(t)*a.rz);
      if(!mesh.matrixAutoUpdate)mesh.updateMatrix();
      mesh.updateMatrixWorld(true);
    }
    whaleWater.update(camera);
  }
  function configureSea(coast){
    waterLevel.value=coast.sea.position.y;
    whaleWater.setWaterHeight(waterLevel.value);
    // The surface keeps its blue tint at low altitude, then lets the seabed
    // and reefs show through during flight. Grazing views stay more reflective.
    const material=coast.sea.material;material.transparent=true;material.opacity=1;material.depthWrite=false;
    material.side=THREE.DoubleSide;material.forceSinglePass=true;
    material.onBeforeCompile=shader=>{
      shader.uniforms.uSeaOpacity=seaOpacity;
      shader.uniforms.uSeaLevel=waterLevel;
      shader.uniforms.uSeaTime=time;
      shader.vertexShader='varying vec2 vOceanXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOceanXZ=(modelMatrix*vec4(position,1.)).xz;');
      // Keep world coordinates for the tunnel entrance water mask.
      shader.fragmentShader='uniform float uSeaOpacity;\nuniform float uSeaLevel;\nuniform float uSeaTime;\nvarying vec2 vOceanXZ;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 fromSurface=cameraPosition-vec3(vOceanXZ.x,uSeaLevel,vOceanXZ.y);
        float surfaceDistance=max(.01,length(fromSurface));
        float grazing=pow(1.-abs(fromSurface.y)/surfaceDistance,2.);
        float wave=sin(dot(vOceanXZ,vec2(.27,.43))+uSeaTime*1.1);
        float crossing=sin(dot(vOceanXZ,vec2(-.41,.19))-uSeaTime*.8);
        float ripples=smoothstep(.55,.99,.5+.25*wave+.25*crossing);
        float nearWater=1.-smoothstep(80.,220.,surfaceDistance);
        diffuseColor.rgb*=.88+.23*ripples*nearWater+.15*grazing;
        diffuseColor.a*=uSeaOpacity;
        #include <opaque_fragment>
      `);
    };
    material.needsUpdate=true;
  }
  update(0);return{creatures,basementGroup,deepGroup,tunnelGroup,effectsGroup,terrain,bedAt,time,update,configureSea,species:[...cache.keys()].filter(kind=>kind!=='reef')};
}
