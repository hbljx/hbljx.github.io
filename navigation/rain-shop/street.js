import * as THREE from 'three';
import { emblem } from './store.js';

const ink=0x20203e, iron=0x526888, silver=0xa3c3d1, gold=0xffb334;

function powerLines({box,rod}) {
  const poles=[[-5.54,1.2,6.24],[-5.52,-5.27,6.51],[3.23,-5.3,6.42]];
  for (const [x,z,h] of poles) {
    rod([x,.14,z],[x,h,z],.107,iron,12);
    rod([x,.14,z],[x,1.37,z],.125,ink,12);
    for(let i=0;i<4;i++) rod([x,.62+i*.19,z],[x,.7+i*.19,z],.13,gold,12);
    for(const y of [2.61,3.85,4.81,5.63,h-.32])
      rod([x,y,z],[x,y+.069,z],.129,ink,12);
    box(x,h-.37,z,.85,.073,.12,ink);
    box(x,h-.78,z,.12,.075,1.04,ink);
    for(const k of [-1,1]){
      for(const [dx,dz,dy] of [[.34*k,0,.31],[0,.41*k,.7]]){
        rod([x+dx,h-dy,z+dz],[x+dx,h-dy+.14,z+dz],.046,silver,6);
        rod([x+dx,h-dy+.05,z+dz],[x+dx,h-dy+.084,z+dz],.066,iron,6);
      }
      rod([x,h-.63,z],[x+.32*k,h-.32,z],.021,ink,6);
    }
    rod([x+.207,h-1.59,z],[x+.207,h-.89,z],.156,0x8c99ab,10);
    for (const y of [h-1.6,h-.95]) rod([x+.207,y,z],[x+.207,y+.06,z],.18,ink,10);
    box(x,h-1.68,z,.72,.07,.23,ink);
  }
  // Sagging spans terminate at the insulators; nothing extends off the plinth.
  for (let j=0;j<2;j++) {
    const [x,z,h]=poles[j], [x2,z2,h2]=poles[j+1];
    for (const [offset,drop,sag,r] of [[-.34,.17,.42,.021],[.34,.17,.59,.021],[0,.91,.48,.032],[0,1.12,.57,.015]]) {
      const point=t=>[x+(x2-x)*t+(j?0:offset),h+(h2-h)*t-drop-(j?.39:0)-sag*4*t*(1-t),z+(z2-z)*t+(j?offset:0)];
      for(let i=0;i<16;i++) rod(point(i/16),point((i+1)/16),r,drop===.91?0x293259:0x141530,5);
    }
  }
}

function streetLamp({box,rod,glow,shadow},x,z,warm) {
  const y=warm?4.76:4.17, dx=warm?0:1, dz=warm?1:0;
  shadow(x,.14,z,.86,.86);
  rod([x,.14,z],[x,y,z],.072,ink,10);
  rod([x,.14,z],[x,.47,z],.128,iron,10);
  for(const h of [.46,1.03,y-.63,y-.04])
    rod([x,h,z],[x,h+.053,z],.093,silver);
  rod([x,y-.67,z],[x+.73*dx,y,z+.73*dz],.034,iron);
  rod([x,y,z],[x+1.05*dx,y,z+1.05*dz],.059,iron);
  x+=1.04*dx;
  z+=1.04*dz;
  box(x,y-.13,z,.71,.16,.35,ink,dz*Math.PI/2,true);
  box(x,y-.188,z,.6,.075,.267,warm?0xffedb1:0xcafaff,dz*Math.PI/2);
  const tint=warm?0xffb43f:0x57dbff;
  glow(x,y-.21,z,3.2,tint,.62);
  glow(x,y-.2,z,1.13,0xfffbe3,.93);
}

function storefrontSign({box,rod,panel,glow,shadow}) {
  const x=-5.25,z=2.91;
  shadow(x,.14,z,.96,.64);
  rod([x,.14,z],[x,4.24,z],.093,iron);
  box(x,.14,z,.42,.26,.39,ink,0,true);
  box(x,3.24,z,1.25,1.59,.34,ink,0,true);
  for(const face of [0,Math.PI]){
    panel(x,4.04,z+.181*Math.cos(face),1.17,1.51,face,222,286,(c,w,h)=>{
      c.fillStyle='#fffcdf'; c.fillRect(0,0,w,h);
      emblem(c,w/2,93,163);
      c.fillStyle='#f14256'; c.fillRect(0,184,w,9);
      c.fillStyle='#029788'; c.fillRect(0,193,w,93);
      c.fillStyle='white'; c.textAlign='center'; c.font='italic 1000 74px Arial';
      c.fillText('24H',w/2,266);
    });
  }
  for(const y of [3.31,4.71]) box(x,y,z,1.27,.067,.35,0x66fbea);
  glow(x,4.03,z+.23,3.37,0x82ffe7,.29);
  box(x,2.38,z,.78,.68,.22,iron,0,true);
  panel(x,2.72,z+.117,.71,.61,0,128,112,(c,w,h)=>{
    c.fillStyle='#156db3'; c.fillRect(0,0,w,h);
    c.font='900 99px Arial'; c.fillStyle='#eefaff'; c.fillText('P',30,93);
  });
}

function signal(scene,{box,rod,panel}) {
  const x=4.65,z=-5.3;
  rod([3.23,4.24,z],[4.74,4.24,z],.049,iron);
  rod([3.23,3.74,z],[4.25,4.24,z],.034,iron);
  box(x,3.86,z,1.56,.69,.32,ink,0,true);
  box(x,3.91,z+.155,1.48,.59,.058,0x536183);
  box(x,3.17,z,1.49,.41,.13,0xebf2e2,0,true);
  panel(x,3.374,z+.078,1.42,.35,0,284,70,(c,w,h)=>{
    c.fillStyle='#203766';c.font='bold 42px sans-serif';c.textAlign='center';
    c.fillText('月見坂 二丁目',w/2,45);
    c.font='bold 16px sans-serif';c.fillText('Tsukimizaka  2',w/2,65);
  });
  const colors=[0x44ffb8,0xffcb38,0xff414f];
  const lamps = colors.map((color,i)=>{
    const px=x+(i-1)*.47;
    rod([px,4.2,z+.18],[px,4.2,z+.28],.205,ink,16);
    box(px,4.41,z+.302,.415,.044,.341,ink);
    const beam=new THREE.Mesh(new THREE.CircleGeometry(.16,20),new THREE.MeshBasicMaterial({color}));
    beam.position.set(px,4.2,z+.295);
    scene.add(beam);
    const spot=new THREE.Mesh(new THREE.PlaneGeometry(1.88,1.88),new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{paint:{value:new THREE.Color(color).convertLinearToSRGB()}},
      vertexShader:'varying vec2 p; void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 paint; varying vec2 p; void main(){gl_FragColor=vec4(paint,.65*exp(-dot(p,p)*22.));}',
    }));
    spot.position.set(px,4.2,z+.305);
    scene.add(spot);
    return {beam,spot,color};
  });
  let active=-1;
  return time=>{
    const t=time%17;
    const next=t<7?2:t<15?0:1;
    if(next===active) return false;
    active=next;
    for(let i=0;i<lamps.length;i++){
      const {beam,spot,color}=lamps[i];
      beam.material.color.setHex(i===next?color:0x233350);
      spot.visible=i===next;
    }
    return true;
  };
}

function curb({box,rod}) {
  for(const side of [0,1]){
    const edge=(x,y,z,w,h,d,color)=>side?box(z,y,x,d,h,w,color):box(x,y,z,w,h,d,color);
    for(let i=0;i<16;i++) edge(-5.7+i*.6,.007,3.51,.583,.15,.179,0x7587a2);
    edge(-1.2,.003,3.71,9.58,.011,.18,0x171f3a);
    edge(-1.2,.016,3.795,9.58,.011,.018,0x7a8da3);
    for(const a of [-4.62,-.32,2.96]){
      edge(a,.018,3.71,.61,.016,.156,ink);
      for(let i=-5;i<=5;i++) edge(a+i*.054,.034,3.71,.016,.013,.146,0x8193aa);
    }
    const p=(a,y)=>side?[3.35,y,a]:[a,y,3.35];
    const start=side?-3.03:-5.72;
    for(const a of [start,start+1.12,start+2.24]){
      rod(p(a,.14),p(a,.9),.043,0xa8bfca);
      rod(p(a,.77),p(a,.85),.05,gold);
    }
    for(const y of [.46,.88]) rod(p(start,y),p(start+2.24,y),.036,0x9fbdcc);
  }
  // Reflective bollards leave a clear route from the crossing to the doors.
  for(const x of [-2.9,-.06,2.93]){
    rod([x,.14,3.19],[x,.8,3.19],.074,0xd6574a,10);
    for(const h of [.56,.71]) rod([x,h,3.19],[x,h+.068,3.19],.077,0xffefce,10);
  }
}

export function buildStreet(scene,parts) {
  powerLines(parts);
  streetLamp(parts,3.28,-2.58,false);
  streetLamp(parts,-5.45,-3.23,true);
  storefrontSign(parts);
  curb(parts);
  return signal(scene,parts);
}
