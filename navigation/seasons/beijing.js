import * as THREE from 'three';
import { model } from '../rain-shop/model.js';
import { houses } from './beijing-house.js';

const navy = 0x243051, brick = 0x586b8d, stone = 0x879bb6, snow = 0xdcefff;
const red = 0xce2625, gold = 0xf8ae42, bark = 0x48313a, copper = 0x9f4930;
const tau = 2*Math.PI;

// Warm pools of light fall into the colder blue shadow around the walls.
function courtyard({box,rod,ball,panel,shadow,random}) {
  box(0,-.078,0,12,.078,12,0x9eb6d9);
  for(const s of [-1,1]) {
    box(s*5.816,0,-.719,.21,1.33,9.937,brick);
    box(s*5.816,1.331,-.719,.326,.095,9.962,navy);
    box(s*5.816,1.426,-.719,.302,.104,9.962,snow);
    for(let j=0;j<8;j++) {
      box(s*5.817,.16*j,-.719,.222,.018,9.932,navy);
      for(let i=0;i<19;i++)box(s*5.924,.16*j,-5.511+.498*i+.249*(j%2),.014,.16,.015,0x39496a);
    }
    shadow(s*3.37,0,.782,2.4,6,.47);
  }
  box(0,0,-5.688,11.65,1.36,.18,brick);
  for(let i=0;i<8;i++) {
    box(0,.17*i,-5.688,11.651,.018,.194,navy);
    for(let j=0;j<22;j++)box(-5.47+.498*j+.249*(i%2),.17*i,-5.782,.016,.17,.014,0x39496a);
  }
  for(const x of [-5.744,-2.87,0,2.87,5.744]){
    box(x,0,-5.696,.255,1.397,.288,0x39496a);
    box(x,1.361,-5.696,.352,.077,.391,navy);
    ball(x,1.474,-5.696,.236,.127,.222,snow,1);
  }
  box(0,1.36,-5.688,11.79,.16,.24,snow);
  for(const [x,w,h] of [[-1.97,7.74,1.064],[5.236,1.26,1.29]]) {
    box(x,0,4.11,w,h,.28,brick,0,true);
    for(let row=0;row<7;row++){
      const y=h*(row+1)/8;
      box(x,y,4.11,w,.018,.291,0x364564);
      for(let j=.17+row%2*.232;j<w;j+=.486)box(x+j-w*.5,y,4.25,.016,h/8,.014,0x3d4d6c);
    }
    box(x,h,4.11,w,.109,.402,navy);
    box(x,h+.113,4.11,w,.105,.409,snow);
    for(let j=.16;j<w;j+=.234)rod([x-w*.5+j,h+.082,3.887],[x-w*.5+j,h+.082,4.356],.076,brick,6);
    for(let j=0;j<=w;j+=1.874) {
      const u=x+j-w*.5;
      box(u,0,4.109,.23,h+.216,.383,navy);
      box(u,h+.216,4.109,.289,.053,.424,stone);
      ball(u,h+.274,4.12,.176,.087,.238,snow);
    }
  }
  // Recessed relief in the front wall and a cobalt hutong nameplate.
  box(.1,.124,4.259,1.377,.845,.082,navy,0,true);
  box(.1,.208,4.31,1.23,.683,.048,stone);
  panel(.1,.543,4.34,.647,.647,0,120,120,c=>{
    c.fillStyle='#294363'; c.strokeStyle=c.fillStyle; c.lineWidth=6;
    c.beginPath();c.arc(60,60,54,0,tau);c.stroke();
    c.font='bold 84px KaiTi, serif'; c.fillText('春',18,89);
  });
  panel(5.253,.866,4.27,.942,.442,0,204,96,(c,w,h)=>{
    c.fillStyle='#126895'; c.fillRect(0,0,w,h);
    c.strokeStyle=c.fillStyle='#eff6ff'; c.lineWidth=5; c.strokeRect(4,4,w-8,h-8);
    c.font='bold 44px sans-serif'; c.textAlign='center'; c.fillText('瑞雪胡同',w/2,55);
    c.font='bold 17px sans-serif'; c.fillText('RUIXUE HUTONG',w/2,80);
  });
  shadow(-.06,0,1.04,1.94,7.12,.47);
  shadow(-.22,0,-1.566,9.48,2.3,.58);
  shadow(-.51,0,4.13,11.7,1.814,.57);
  for(let i=0;i<9;i++) for(let j=-1;j<=1;j++){
    const color = [0x7e92af,0x8291ac,0x9ba7bd][(i+j+3)%3];
    box(j*.443,.001,-1.406+.554*i,.427,.034,.534,color);
  }
  for(let i=0;i<6;i++)for(let j=0;j<2;j++)box(.891+i*.537,.001,2.531+j*.483,.519,.036,.463,stone);
  for(let j=0;j<3;j++)box(3.339,.001,3.49+j*.655,1.257,.032,.632,stone);
  for(let i=0;i<19;i++)for(let j=0;j<2;j++)box(-5.658+i*.628,.002,4.966+j*.545,.608,.025,.526,0x96add2);
  // Footprints meander in from the hutong. Low icy rims catch the lamplight.
  for(let i=0;i<17;i++) {
    const t=i/16, side=i%2?1:-1;
    const x=-4.23+7.59*t, z=5.26+side*.112+.148*Math.sin(3.52*t)-.462*t**11;
    const a=.148*side-.917*t**9;
    for(const [du,r] of [[-.103,.057],[.055,.097]]) {
      const u=x+du*Math.cos(a), v=z+du*Math.sin(a);
      ball(u,.03,v,r*1.17,.009,.085,snow);
      ball(u,.039,v+.014,r,.009,.061,i<5?0x8299bb:0x7085ab);
    }
  }
  for(let j=0;j<54;j++){
    const s=j%2?1:-1;
    const pos=j<21?[s*(.757+random()*.11),random()*3.13-1.42]:
      j<35?[random()*5.6-2.8,-1.6]:[random()*6.93-5.195,4.499];
    ball(pos[0],.019,pos[1],.171+random()*.179,.046+random()*.107,.187+random()*.171,snow);
  }
  for(let i=0;i<11;i++) {
    const x=-5.433+i*1.087;
    ball(x,.017,5.789,.527,.106,.175,snow,1);
  }
}

function hutong({rod,box,ball,cone,glow,shadow,random}) {
  // Roadside lamp with an enamel shade and a frosted bulb.
  const x=-5.228,z=4.76;
  cone(x,.033,z,.172,.078,3.081,navy);
  for(const y of [.181,.45,2.672,2.849])cone(x,y,z,.153,.158,.062,stone);
  rod([x,2.71,z],[x+.389,3.167,z],.036,navy);
  rod([x,3.071,z],[x+.689,3.176,z],.053,navy);
  cone(x+.677,3.01,z,.346,.101,.147,navy,16);
  cone(x+.677,3.062,z,.337,.083,.149,snow,16);
  ball(x+.677,2.91,z,.149,.171,.151,0xfff1a2,1);
  glow(x+.677,2.856,z+.026,2.588,0xffb041,.85);
  glow(x+.655,.096,z+.082,2.747,0xff9a40,.258);
  shadow(x,.028,z,.666,.631);
  // An old timber utility pole and sagging wires over the hutong.
  for(const [u,h] of [[-5.68,3.73],[5.69,3.5]]) {
    cone(u,0,4.49,.088,.064,h,bark,8);
    box(u,h-.21,4.49,.1,.086,.85,navy);
    for(const v of [4.17,4.81]) {
      cone(u,h-.126,v,.058,.038,.107,stone,8);
      cone(u,h-.019,v,.059,.057,.049,snow,8);
    }
  }
  for(const v of [4.17,4.81]) {
    const wire=t=>[-5.68+11.37*t,3.738-.23*t-4*t*(1-t)*(v<4.5?.36:.54),v];
    for(let i=0;i<24;i++)rod(wire(i/24),wire((i+1)/24),.011,navy,4);
  }
  // Bicycle, chain stay, saddle, spokes and wire basket.
  const at=(u,y)=>[u-2.241,y,4.489];
  const strut=(a,b,r=.026,color=navy)=>rod(at(...a),at(...b),r,color,6);
  for(const s of [-1,1]) {
    const circle=t=>[s*.539+.324*Math.cos(t),.365+.324*Math.sin(t)];
    for(let j=0;j<22;j++){
      strut(circle(tau*j/22),circle(tau*(j+1)/22),.032);
      if(j%2)strut([s*.539,.365],circle(tau*j/22),.008,stone);
    }
  }
  const hub=[-.104,.356], seat=[-.226,.779], rear=[-.539,.365], fork=[.403,.784];
  for(const [a,b] of [[hub,seat],[hub,rear],[rear,seat],[hub,fork],[seat,fork],[fork,[.539,.365]]])strut(a,b,.028,0x204668);
  strut(fork,[.347,1.064]); strut([.347,1.064],[.163,1.016]);
  ball(...at(-.242,.809),.179,.061,.093,bark);
  box(-1.599,.759,4.495,.29,.199,.261,0x9a7855,0,true);
  box(-1.599,.955,4.495,.304,.048,.267,snow);
  shadow(-2.24,0,4.483,2.25,.642);
  // Split logs and bundled bamboo broom.
  for(let i=0;i<9;i++){
    const u=-4.12+(i%3)*.166,y=.126+Math.floor(i/3)*.168;
    rod([u,y,4.265],[u,y,4.674],.09,bark);
    rod([u,y,4.669],[u,y,4.69],.078,0xbc8051);
  }
  ball(-3.944,.545,4.413,.321,.118,.265,snow,1);
  rod([-1.074,.364,4.519],[-.851,1.535,4.242],.031,copper);
  for(let j=0;j<9;j++)rod([-1.29+random()*.347,.037,4.557],[-1.05,.458,4.519],.021,0xc58f55,5);
}

function garden(p,fx) {
  const {rod,ball,box,shadow,random,cone,glow}=p;
  const x=-1.447,z=.382;
  // Stone table, snow capped stools, a hot teapot and tea cups.
  shadow(x,0,z,2.509,2.431,.49);
  cone(x,.01,z,.308,.189,.535,brick);
  cone(x,.53,z,.581,.59,.11,stone,20);
  cone(x,.641,z,.589,.547,.045,snow,20);
  for(let i=0;i<3;i++){
    const u=x+.915*Math.cos(2.07*i+.744),v=z+.915*Math.sin(2.07*i+.744);
    shadow(u,0,v,.855,.884);
    cone(u,0,v,.209,.176,.322,brick);
    cone(u,.315,v,.242,.242,.086,stone);
    ball(u,.415,v,.255,.086,.267,snow,1);
  }
  box(x,.682,z,.729,.037,.428,copper);
  ball(x-.073,.841,z,.19,.134,.154,0x296677,1);
  cone(x-.073,.937,z,.118,.061,.062,gold,10);
  rod([x+.056,.822,z],[x+.24,.931,z],.04,0x246676);
  for(let i=0;i<10;i++){
    const grip=t=>[x-.206-.174*Math.sin(t),.866+.113*Math.cos(t),z];
    rod(grip(i*Math.PI/10),grip((i+1)*Math.PI/10),.027,0x215465,5);
  }
  fx.smoke(x+.226,.948,z,1.027,.394,0xfff4dc,.78);
  fx.smoke(x+.26,.824,z+.13,.733,.247,0xfff4dc,.55);
  for(const dz of [-.139,.13])cone(x+.262,.723,z+dz,.036,.055,.101,0xffedcb,8);
  // Bamboo bird cage, hung from the veranda rather than planted on the snow.
  const hook=-2.91, front=-1.497;
  rod([hook,2.969,front],[hook,2.969,-1.967],.025,bark);
  rod([hook,2.969,front],[hook,2.105,front],.016,gold);
  for(const h of [1.59,1.98])cone(hook,h,front,.207,.207,.042,copper,16);
  for(let i=0;i<12;i++){
    const a=tau*i/12, u=hook+.19*Math.cos(a), v=front+.19*Math.sin(a);
    rod([u,1.625,v],[u,2.013,v],.009,gold,4);
    rod([u,2.013,v],[hook,2.119,front],.011,gold,4);
  }
  // Water crock and a glowing coal stove at the corner of the verandah.
  cone(-2.643,0,-1.044,.247,.364,.578,0x325171);
  cone(-2.643,.578,-1.044,.376,.376,.062,snow);
  cone(-2.643,.638,-1.044,.306,.302,.019,0x93c9ee);
  shadow(-2.616,0,-1.065,1.431,1.304);
  cone(1.503,0,-.964,.226,.236,.41,copper,10);
  cone(1.503,.393,-.964,.26,.279,.075,navy);
  cone(1.503,.466,-.964,.213,.196,.037,0xff8f29);
  glow(1.503,.544,-.964,1.501,0xff6b19,.546);
  for(let j=0;j<7;j++)ball(1.393+random()*.203,.518,-1.061+random()*.211,.049,.045,.064,0xffbe41);
  fx.smoke(1.503,.528,-.967,1.008,.444,0xffe8cf,.25);
}

function tree(scene,parts,fx,x,z,plum) {
  const {shadow,random}=parts;
  const pivot=new THREE.Group(), branches=new THREE.Group();
  branches.position.set(-x,0,-z);
  pivot.position.set(x,0,z);
  pivot.add(branches);
  scene.add(pivot);
  const {rod,ball,finish}=model(branches);
  const size = plum?.757:1;
  const point=(u,y,v)=>[x+u*size,y*size,z+v*size];
  const limb=(a,b,r)=>{
    rod(point(...a),point(...b),r*size,bark,7);
    if(Math.abs(a[0]-b[0])+Math.abs(a[2]-b[2])>.29) {
      const top = ([u,y,v])=>point(u,y+r*.936,v);
      rod(top(a),top(b),r*.605*size,snow,6);
    }
  };
  const first=[-.13,1.17,.074], fork=[.035,1.855,-.094];
  limb([0,0,0],first,.186); limb(first,fork,.134);
  shadow(x,0,z,1.836,1.532);
  ball(x,.095,z,.46,.22,.343,snow,1);
  const ends=[];
  for(let i=0;i<6;i++) {
    const angle=i*2.4, dx=Math.cos(angle), dz=Math.sin(angle)*.761;
    const joint=[dx*.588,2.329+random()*.547,dz*.687];
    const split=[dx*.796,2.8+random()*.454,dz*.977];
    limb(i%2?fork:first,joint,.085); limb(joint,split,.071);
    for(const s of [-1,1]) {
      const u=dx*(1.06+random()*.607)-s*dz*.388;
      const v=dz*1.49+dx*s*.337;
      const y=3.199+random()*.949;
      const tip=[u,y,v];
      limb(split,tip,.043);
      ends.push(point(...tip));
      ball(...point((split[0]+u)*.5,(split[1]+y)*.5+.051,(split[2]+v)*.5),.223,.073,.161,snow);
      for(let j=0;j<3;j++){
        const bud=[u+.392*(j-1),y+.186+random()*.594,v+.492*(random()-.5)];
        limb(tip,bud,.023);
        if(plum) {
          for(let k=0;k<6;k++) {
            const t=random(), c=[0xe22744,0xff7280,0xf84353,0xd32446][k%4];
            const a=u+(bud[0]-u)*t+random()*.222-.11;
            const b=y+(bud[1]-y)*t+random()*.237-.11;
            const d=v+(bud[2]-v)*t+random()*.162-.08;
            const r=.059+random()*.051;
            ball(...point(a,b,d),r,r*.89,r,c);
            if(k%3===0)ball(...point(a,b,d+.091),.035,.032,.025,gold);
          }
        } else {
          ball(...point(...bud),.129,.057,.107,snow);
        }
      }
    }
  }
  if(plum){
    fx.petals(x,2.818,z,1.176,0xff4358,35);
    for(let i=0;i<36;i++)ball(x+(random()-.5)*1.95,.029,z+(random()-.5)*1.739,.049,.021,.042,0xe73550);
  }
  finish();
  return { ends, pivot, sway({time,wind}) {
    const flutter=Math.sin(6.7*time+x)*.019;
    pivot.rotation.z=wind*(flutter-(plum?.078:.051))+.009*Math.sin(1.9*time+x);
    pivot.rotation.x=.011*wind*Math.cos(7.1*time);
  }};
}

// Each lantern reuses the same painted globe, brass collars and silk fringe.
function lanterns(scene) {
  const template = new THREE.Group();
  const {cone,rod,ball,glow,finish} = model(template);
  rod([0,0,0],[0,-.799,0],.053,gold);
  ball(0,-1.292,0,1.01,.962,1.01,0xfc2819,2);
  for(const y of [-.566,-2.116]){
    cone(0,y,0,.484,.484,.152,gold);
    cone(0,y+.038,0,.49,.49,.075,red);
  }
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    const p=t=>[Math.cos(t)*Math.cos(a)*1.012,-1.29+.94*Math.sin(t),Math.cos(t)*Math.sin(a)*1.012];
    for(let j=0;j<4;j++)rod(p(j*.522-1.044),p(j*.522-.522),.025,0xff8039,4);
  }
  // Halo diameters are in world units, independent of the scaled globe.
  glow(0,-1.276,.42,2.06,0xff4e11,.53);
  glow(0,-1.276,1.016,.713,0xffac29,.45);
  finish();
  const fringe = new THREE.Group(), silk = model(fringe);
  silk.cone(0,-.273,0,.099,.068,.297,gold,7);
  silk.cone(0,-.998,0,.146,.082,.781,red,8);
  silk.cone(0,-.374,0,.112,.112,.102,gold,8);
  silk.finish();
  const lights=[], pools=[];
  return {
    hang(x,y,z,size) {
      const globe=template.clone(), tassel=fringe.clone();
      globe.scale.setScalar(size);
      globe.position.set(x,y,z);
      tassel.position.y=-2.094;
      globe.add(tassel); scene.add(globe);
      lights.push({globe,tassel});
      pools.push(new THREE.Vector3(x,y,z));
    },
    pools,
    update({time,wind,focus,signal,switchPulse}) {
      for(let i=0;i<lights.length;i++){
        const {globe,tassel}=lights[i];
        const sway=Math.sin(time*2.74-i*.554);
        globe.rotation.z=.179*sway+wind*(.321+.167*sway);
        globe.rotation.x=.069*Math.cos(time*2.6+i);
        tassel.rotation.z=Math.sin(time*2.74-i*.554-.73)*.233+wind*.303+switchPulse*.314;
        // Offset on the pavement follows the projected swing of the lantern.
        const pool=pools[i].copy(globe.position);
        pool.x+=globe.scale.x*2.89*Math.sin(globe.rotation.z);
        pool.z+=.262-globe.scale.x*2.89*Math.sin(globe.rotation.x);
      }
      template.children[0].material.color.setScalar(.953+.085*Math.sin(time*2.347)+focus*.23+signal*.195);
    },
  };
}

function falling(scene,tree,icicles) {
  // Snow breaks into a flurry at the swinging branch tip. A slower set
  // of droplets swells on the icicles and splashes on the stones below.
  const debris=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshBasicMaterial({color:0xe2f4ff}),tree.ends.length*6+icicles.length*5);
  debris.frustumCulled=false;
  scene.add(debris);
  const transform=new THREE.Matrix4(), tip=new THREE.Vector3();
  function flake(x,y,z,r,h=r) {
    transform.makeScale(r,h,r);
    transform.setPosition(x,y,z);
    debris.setMatrixAt(debris.count++,transform);
  }
  return ({time,gust})=>{
    debris.count=0;
    for(let i=0;i<tree.ends.length;i++){
      const age=(gust-.052-((i*.363)%1)*.404)/.294;
      if(age<=0 || age>=1)continue;
      tip.fromArray(tree.ends[i]).sub(tree.pivot.position)
        .applyQuaternion(tree.pivot.quaternion).add(tree.pivot.position);
      for(let j=0;j<6;j++){
        const t=age*(1+j*.082);
        if(t>=1)continue;
        const spread=1.817*i+j*2.51;
        const r=(j?.046:.106)*Math.min(1,t*18,(1-t)*3.3);
        flake(tip.x+t*(.74+.62*Math.sin(spread)),tip.y*(1-t*t),
          tip.z+t*.66*Math.cos(spread),r);
      }
    }
    for(let i=0;i<icicles.length;i++){
      const [x,y,z]=icicles[i];
      const age=(time*(.182+.029*(i%3))+i*.367)%1;
      const t=Math.max(0,(age-.814)/.116);
      if(t<1){
        const r=.038*Math.min(age*1.24,1);
        flake(x,y-(y-.061)*t*t,z,r,r*(1.34+1.47*t));
      } else {
        const u=(age-.93)/.07;
        for(let j=0;j<5;j++){
          const a=j*tau/5;
          flake(x+.224*u*Math.cos(a),.061+.483*u*(1-u),
            z+.224*u*Math.sin(a),.039*(1-u));
        }
      }
    }
    debris.instanceMatrix.needsUpdate=true;
  };
}

// The lamp pools follow the actual snow and step surfaces. The houses are
// baked in world coordinates, so this needs no extra passes or shadow maps.
function winterLight(buildings,pools) {
  const moon={value:0};
  for(const mesh of buildings.children){
    if(!mesh.material.vertexColors)continue;
    mesh.material.onBeforeCompile=shader=>{
      shader.uniforms.lamps={value:pools};
      shader.uniforms.moon=moon;
      shader.vertexShader='varying vec3 winterPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        winterPos=position;
      `);
      shader.fragmentShader=`
        varying vec3 winterPos;
        uniform float moon;
        uniform vec3 lamps[${pools.length}];
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=winterPos;
        if(p.y>2.05 && diffuseColor.b>.33){
          // A broken bank of cloud passes over the snowy tiles.
          float sky=sin(.91*p.x+.82*p.z-moon)+.57*sin(1.37*p.z+.48*p.x+moon*.69);
          float shade=smoothstep(-1.27,.42,sky);
          diffuseColor.rgb*=mix(vec3(.61,.72,.9),vec3(1.),shade);
        }
        if(p.y<1.51){
          float ground=1.-smoothstep(.15,1.51,p.y);
          float lantern=0.;
          for(int i=0;i<${pools.length};i++){
            vec2 delta=p.xz-lamps[i].xz;
            float d=max(0.,1.-dot(delta,delta)*.55);
            lantern+=d*d;
          }
          // Soft pools in the lane, plus a long strip through the open hall.
          vec2 post=p.xz-vec2(-4.57,4.88);
          float glow=max(0.,1.-dot(post,post)*.44);
          float room=(1.-smoothstep(.87,1.21,abs(p.x+.11*p.z)))*
                     (1.-smoothstep(-1.87,.31,p.z))*smoothstep(-3.7,-2.37,p.z);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.63,.67,.83),ground);
          float light=ground*clamp(lantern*.89+glow*glow+room*.83,0.,1.);
          diffuseColor.rgb+=vec3(1.05,.318,.031)*light*(.21+diffuseColor.b);
          diffuseColor.b*=1.-.58*light;
        }
      `);
    };
  }
  return time=>{moon.value=time*.54;};
}

export function buildScene(scene,parts,fx) {
  const lights=lanterns(scene), icicles=[];
  const buildings=new THREE.Group(), homes=model(buildings);
  scene.add(buildings);
  courtyard(homes);
  houses(homes,lights.hang,icicles,fx);
  hutong(homes);
  garden(homes,fx);
  homes.finish();
  const clouds=winterLight(buildings,lights.pools);
  const plum=tree(scene,parts,fx,2.25,1.316,true);
  const locust=tree(scene,parts,fx,-2.379,2.347,false);
  const drift=falling(scene,locust,icicles);
  for(let i=0;i<54;i++) {
    const x=parts.random()*8.96-4.48;
    const t=parts.random();
    if(i%3===0) fx.sparkle(-1.97+x*.83,1.315,4.13,.193);
    else {
      const level=t<.42?1-.53*t/.42:t<.77?.47-.32*(t-.42)/.35:.15*(1-t)/.23;
      fx.sparkle(x,3.199+1.278*level,-3.76+2.044*t,.241);
    }
  }
  return phase=>{
    clouds(phase.time);
    lights.update(phase);
    plum.sway(phase);
    locust.sway(phase);
    drift(phase);
  };
}
