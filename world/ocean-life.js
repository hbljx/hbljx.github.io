import * as THREE from 'three';
import { createOceanModel } from './ocean-models.js';
import { SHALLOW_REEFS } from './coral-models.js';
import { buildDeepSea, createSeabed, seabedAt } from './deep-sea.js';
import { createWhaleWaterEffects } from './whale-water.js';
import { HOUSE, SEA_LEVEL } from './layout.js';
import { BASEMENT } from './basement.js';

// Join the stepped rock gardens to the north reef. Reuse its draw and swim
// shader while leaving the shared reef geometry at other windows untouched.
function extendNorthReef(reef, bedAt) {
  const geometry = new THREE.BufferGeometry();
  const data = { position: [], normal: [], color: [], swimWeight: [], swimAxis: [] };
  const cube = new THREE.BoxGeometry(), color = new THREE.Color();
  const { position: p, normal: n } = cube.attributes;
  const origin = reef.position, scale = reef.scale;
  function box(x,y,z,w,h,d,tint,drift=0) {
    color.setHex(tint);
    for (const i of cube.index.array) {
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
    box(x+.5*side,top-1.5,z-.3,6,1,3.8,0x709798);
    box(x,top-.5,z,4,.5,3,0x98aba0);
    // Upright seaweed, branching staghorn coral and a smaller fan on the ledge.
    for (let k=0;k<4;k++) {
      const bx=x+side*(k*.5-.4), height=1.7+(k*3+i)%5*.55;
      box(bx,top,z-.8,.24,height,.25,0x26997e);
      box(bx+.08,top+height,z-.8,.3,.7,.24,0x70c882);
      box(bx,top+height*.52,z-.57,.18,.68,.22,0x52bb7e);
    }
    for (const [cx,cy,cz,s] of [[x-.7*side,top,z+.6,1],[x+2.9*side,top-.5,z+.55,.58]]) {
      box(cx,cy,cz,.35*s,1.85*s,.36*s,coral);
      for (const a of [-1,1]) {
        const y=cy+(.8+.26*a)*s;
        box(cx+.49*s*a,y,cz,.67*s,.26*s,.27*s,coral);
        box(cx+.7*s*a,y+.26*s,cz,.25*s,.72*s,.27*s,coral);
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
  const creatures=[],tunnelCreatures=[],time={value:0};
  const seaOpacity={value:.9},waterLevel={value:SEA_LEVEL},viewDirection=new THREE.Vector3();
  const surfaceLift=()=>waterLevel.value+1.08;
  const whaleWater=createWhaleWaterEffects(time),effectsGroup=whaleWater.group;
  const tunnelGroup=new THREE.Group();tunnelGroup.name='tunnel-ocean-gardens';tunnelGroup.visible=false;let inTunnelGarden=false;
  const deepGroup=new THREE.Group(),deepCreatures=[];deepGroup.name='deep-sea-scenery';deepGroup.visible=false;
  const { terrain, bedAt } = createSeabed();
  buildDeepSea(deepBatch);
  const deepMaterial=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  deepMaterial.onBeforeCompile=shader=>{shader.uniforms.uOceanTime=time;
    shader.vertexShader='attribute float swimWeight; attribute vec3 swimAxis; uniform float uOceanTime;'+String.fromCharCode(10)+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+String.fromCharCode(10)+'transformed+=swimAxis*swimWeight*sin(uOceanTime*3.+position.z*2.);');
  };
  const reefs=[[-49,16],[-49,-9],[-17,41],[17,42]];
  const cache=new Map();let tunnelSchool;
  let whaleCount=0;
  function animal(kind,x,y,z,rx,rz,speed,phase=0){
    if(!cache.has(kind))cache.set(kind,createOceanModel(kind));
    const geometry=inTunnelGarden&&kind==='fish-school'?(tunnelSchool ||=createOceanModel(kind,{fishCount:8})):cache.get(kind);
    const mesh=new THREE.Mesh(geometry,deepMaterial);mesh.name=`ocean-${kind}-${creatures.length}`;
    const followsSea=!inTunnelGarden&&y>=-4&&y<0&&['whale','dolphin','shark','fish-school'].includes(kind);
    mesh.userData={kind,x,y,z,rx,rz,speed,phase,followsSea};
    mesh.position.set(x,y+(followsSea?surfaceLift():0),z);mesh.updateMatrixWorld(true);
    if(kind==='whale'){
      const phase=(whaleCount++%4)*2.25;mesh.userData.whalePhase=phase;
      whaleWater.attach(mesh,phase);
    }
    if(inTunnelGarden){tunnelCreatures.push(mesh);tunnelGroup.add(mesh);}else if(y<-30){deepCreatures.push(mesh);deepGroup.add(mesh);}else creatures.push(mesh);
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
  const basementStart=creatures.length,basementSchool=createOceanModel('fish-school',{fishCount:8});
  // The observatory opens onto the same sea as the island. Each window has
  // a reef garden and a small school; paths remain outside the glass envelope.
  const gardens = [
    [BASEMENT.x0-7, -9, 3.7], [BASEMENT.x1+7, -10, 4.5],
    [2, BASEMENT.z0-7, 3.7], [26, BASEMENT.z1+8.2, 4.1],
  ];
  for (const [i,[x,z,rise]] of gardens.entries()) {
    const reef=animal('reef',x,bedAt(x,z)-.23,z,0,0,0);
    reef.scale.set(1.25,2.1,1.25);
    if (i===2) extendNorthReef(reef,bedAt);
    const school=animal('fish-school',x,BASEMENT.y+rise,z,i<2?1.1:6,i<2?6:1.1,.19,i*1.4);
    school.geometry=basementSchool;school.scale.setScalar(.6);
  }
  animal('turtle',BASEMENT.x0-7,BASEMENT.y+2.3,5,1.2,3,.09,1);
  animal('turtle',17,BASEMENT.y+5.5,BASEMENT.z0-7,3,1,.07,2);
  const basementCreatures=creatures.splice(basementStart);basementGroup.add(...basementCreatures);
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
  animal('crab',-51,seabedAt(-51,16)+.2,16,.45,.35,.12);animal('crab',19.3,seabedAt(19.3,40.3)+.2,40.3,.4,.3,.08,1);
  animal('shrimp',-49,seabedAt(-49,-9)+.5,-9,1,.7,.25);animal('shrimp',-17,seabedAt(-17,41)+.5,41,1,.8,.2,2);
  animal('octopus',-47.2,seabedAt(-47.2,17.6)+.25,17.6,.25,.3,.1);animal('octopus',14.8,seabedAt(14.8,43.4)+.25,43.4,.3,.25,.08,2);
  animal('turtle',-40,-2.5,38,4,3,.08);
  // Gardens stay outside the glazed tube and draw only near the underwater camera.
  if(tunnelPath){
    inTunnelGarden=true;
    for(const [i,s]of [65,110,155,200,235].entries()){
      const p=tunnelPath.sample(s,{}),side=i%2?-1:1,offset=side*12;
      const x=p.x+Math.cos(p.heading)*offset,z=p.z-Math.sin(p.heading)*offset;
      const reef=animal('reef',x,seabedAt(x,z)-.65,z,0,0,0);
      reef.scale.set(1,2.2,1);
      if(i%2===0)animal('fish-school',x,p.y+2.4,z,2,1.5,.16,i);
      if(i===1)animal('turtle',x,p.y+3.4,z,2,2,.08);
    }
    const p=tunnelPath.sample(150,{});animal('dolphin',p.x+15,p.y+4,p.z+4,3,4,.13,1);
  }
  inTunnelGarden=false;
  animal('whale',-390,-285,320,26,18,.045);
  animal('shark',-445,-305,545,20,16,.07,1);
  for(const [i,x] of [-370,-540,-595].entries()){
    animal('fish-school',x,-345+i%2*12,290+i*100,18,12,.1,i);
    deepCreatures.at(-1).scale.setScalar(3);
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
  const allCreatures=[...creatures,...deepCreatures,...tunnelCreatures,...basementCreatures];
  const tunnelView={};
  function update(dt,carrier,camera){
    if(camera){
      basementGroup.visible=camera.position.y<-.5&&Math.abs(camera.position.x)<70&&Math.abs(camera.position.z)<65;
      const height=camera.position.y-waterLevel.value;
      terrain.visible=height<0||height>6;
      camera.getWorldDirection(viewDirection);
      const lookingDown=THREE.MathUtils.smoothstep(Math.max(0,-viewDirection.y),.04,.7);
      const aerial=THREE.MathUtils.smoothstep(height,2,14);
      seaOpacity.value=height < 0 ? .9 : .9 - .58 * aerial * (.7 + .3 * lookingDown);
    }
    // Follow the actual tunnel path so the glass scenery is also visible near
    // both portals, instead of relying on a rectangular world-space cutoff.
    if (camera && tunnelPath && camera.position.y < -.5) {
      tunnelPath.near(camera.position.x,camera.position.z,tunnelView);
      tunnelGroup.visible = tunnelView.distance < 6;
    } else tunnelGroup.visible = false;
    time.value+=Math.min(dt,.1);
    for(const mesh of allCreatures){const a=mesh.userData;if(a.kind==='reef'||mesh.parent===basementGroup&&!basementGroup.visible)continue;const t=time.value*a.speed+a.phase;
      let x=a.x+Math.cos(t)*a.rx,z=a.z+Math.sin(t)*a.rz,y=a.y+(a.followsSea?surfaceLift():0);
      if(a.kind==='dolphin')y+=Math.pow(Math.max(0,Math.sin(time.value*.65+a.phase)),8)*2.3;
      else if(a.kind==='whale')y+=Math.sin(time.value*.22+a.phase)*.55;
      // Dive below the hull if the visitor sails over a swimming animal.
      let blocked=false;
      if(carrier){const p=carrier.toLocal(x,z);if(Math.abs(p.x)<12&&Math.abs(p.z)<39){y=Math.min(y,carrier.mesh.position.y-6);blocked=true;}}
      if(a.kind==='whale'){
        a.whaleBlocked=blocked;
        const action=(time.value+a.whalePhase)%9;
        const jumping=!blocked&&action>=4.5&&action<7.05,progress=(action-4.5)/2.55;
        if(jumping){y+=Math.sin(progress*Math.PI)*5.2;mesh.rotation.x=-Math.sin(progress*Math.PI)*.48;}
        else mesh.rotation.x=0;
      }
      mesh.position.set(x,y,z);mesh.rotation.y=Math.atan2(-Math.sin(t)*a.rx,Math.cos(t)*a.rz);mesh.updateMatrixWorld(true);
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
