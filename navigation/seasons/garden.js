import * as THREE from 'three';
import { model } from '../rain-shop/model.js';

const TAU = Math.PI * 2;

// Crowns are built around a fork in the trunk. The whole crown moves from
// that pivot while the trunk, the cast shadow and the roots stay planted.
export function plantTree(scene, parts, x, y, z, height, radius, palette) {
  const { random, rod, cone, shadow } = parts;
  const [deep, shade, sun, tip] = palette;
  const bark = 0x654039;
  const trunk = Math.min(.13, height*.041);
  cone(x,y,z,trunk*1.53,trunk*.68,height*.42,bark,8);
  shadow(x+.23*radius,y,z+.17*radius,3*radius,2.15*radius,.41);
  shadow(x,y,z,1.36*radius,radius,.45);
  const crown = new THREE.Group();
  crown.position.set(x,y+height*.285,z);
  scene.add(crown);
  const leaves = model(crown);
  for (let i=0;i<7;i++) {
    const angle=i*2.4, dx=Math.cos(angle), dz=Math.sin(angle);
    rod([x,y+height*.126,z],[x+dx*trunk*2.4,y+.015,z+dz*trunk*2.4],trunk*.46,bark,5);
    const fork=[dx*radius*.28,height*(.125+random()*.15),dz*radius*.28];
    const branch=[dx*radius*.71,height*(.26+random()*.12),dz*radius*.71];
    leaves.rod([0,0,0],fork,trunk*.61,bark,6);
    leaves.rod(fork,branch,trunk*.36,bark,5);
    leaves.rod(fork,[branch[0]*.75,branch[1]+height*.15,branch[2]*.72],trunk*.31,bark,5);
  }

  // Offset clusters and light-catching sprigs break the silhouette into
  // irregular lobes, with a darker underside and pale new growth on top.
  for (let i=0;i<17;i++) {
    const angle = i*2.4 + random()*.27;
    const spread = i<9 ? .67 : i<15 ? .4 : .13;
    const tier = i<9 ? .31 : i<15 ? .455 : .558;
    const cx=radius*spread*Math.cos(angle), cz=radius*spread*Math.sin(angle);
    const cy=height*(tier+.059*random());
    const r=radius*(.36+.16*random()), h=height*(.114+.041*random());
    leaves.ball(cx,cy,cz,r,h,r*.93,i<9?deep:shade,1);
    leaves.ball(cx-r*.12,cy+.35*h,cz+.08*r,.93*r,.87*h,.93*r,i<9?shade:sun,1);
    for(let n=0;n<10;n++){
      const a=TAU*n/10+random()*.6, elevation=random()*1.88-.52;
      const reach=.69+.32*random(), lng=reach*Math.cos(elevation);
      const px=cx+r*lng*Math.cos(a), py=cy+h*(.18+Math.sin(elevation)), pz=cz+r*lng*Math.sin(a);
      const lit=Math.sin(elevation)-.47*Math.cos(a)+.29*Math.sin(a)+.19*random();
      const paint=lit>.98?tip:lit>.32?sun:lit>-.29?shade:deep;
      const size=.14+random()*.22;
      leaves.ball(px,py,pz,r*size,h*size,r*size,paint);
      if(n%2===0) {
        // Split the edge into sprays of small leaves. Two folded planes use
        // fewer triangles than another sphere and catch different colours.
        const q=[px,py,pz];
        for (const side of [-1,1]) {
          const u=a+side*.47, dx=r*Math.cos(u), dz=r*Math.sin(u);
          const l=.32+.15*Math.sin(a*5.);
          const k=[px+dx*l,py+h*(.11+.25*side),pz+dz*l];
          const mid=[px+dx*l*.55,py+h*.16,pz+dz*l*.55];
          leaves.face([q,[mid[0]+dz*.127,mid[1],mid[2]-dx*.127],k,
            [mid[0]-dz*.127,mid[1]-.05*h,mid[2]+dx*.127]],lit>.7?tip:lit>-.17?sun:shade);
        }
      }
    }
  }
  leaves.finish();
  const offset=random()*TAU;
  return phase=>{
    const sway=phase.time*1.48+offset;
    crown.rotation.z=(.016+.033*phase.wind)*Math.sin(sway)-.088*phase.wind;
    crown.rotation.x=(.012+.026*phase.wind)*Math.sin(phase.time*1.79+offset);
  };
}

function flagTexture(type) {
  const cloth=document.createElement('canvas');
  const w=cloth.width=384, h=cloth.height=208, c=cloth.getContext('2d');
  if(type==='usa') {
    c.fillStyle='#fffdf4'; c.fillRect(0,0,w,h);
    c.fillStyle='#cb2338';
    for(let y=0;y<h;y+=32) c.fillRect(0,y,w,16);
    c.fillStyle='#1d3369'; c.fillRect(0,0,154,112);
    c.fillStyle='#ffffff';
    for(let row=0;row<9;row++) for(let i=0;i<6-row%2;i++){
      const x=13+(i+(row%2)*.5)*25.6, y=11+row*11.2;
      c.beginPath();
      for(let j=0;j<10;j++) {
        const a=j*Math.PI/5, r=j%2?2.1:5.1;
        c.lineTo(x+r*Math.sin(a), y-r*Math.cos(a));
      }
      c.fill();
    }
  } else {
    c.fillStyle=type==='blue'?'#29396f':'#b3283a';
    c.beginPath(); c.moveTo(0,0); c.lineTo(w,0); c.lineTo(w*.78,h*.5); c.lineTo(w,h); c.lineTo(0,h);
    c.fill(); c.clip();
    c.fillStyle='#ffcd52'; c.fillRect(0,9,w,10); c.fillRect(0,h-19,w,10);
    c.translate(142,h*.5);
    c.beginPath();
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4, r=j%2?24:69;
      c.lineTo(r*Math.sin(a),r*Math.cos(a));
    }
    c.fill();
    for(const x of [-85,85]){ c.beginPath();c.arc(x,0,11,0,TAU);c.fill(); }
  }
  const texture=new THREE.CanvasTexture(cloth);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

export function flyingFlag(scene,x,y,z,w,h,type){
  const geometry=new THREE.PlaneGeometry(w,h,22,5);
  geometry.translate(w*.5,-h*.5,0);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    map:flagTexture(type), side:THREE.DoubleSide, vertexColors:true, alphaTest:.4,
  }));
  mesh.position.set(x,y,z);
  scene.add(mesh);
  const {position,uv}=geometry.attributes;
  const tint=new THREE.BufferAttribute(new Float32Array(3*position.count),3);
  geometry.setAttribute('color',tint);
  return ({time,wind,switchPulse})=>{
    const force=.72+.73*wind+.42*switchPulse;
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i), v=uv.getY(i);
      const ripple=u*9-time*4.8+v*.56;
      const fold=Math.sin(ripple)+.34*Math.sin(u*14.6-time*7);
      const value=.85+.21*Math.cos(ripple);
      tint.setXYZ(i,value,value,value);
      position.setXYZ(i, u*w*(.95+.016*fold),
        (v-1)*h+u*(.129*fold*force-.17/force)*h,
        w*u*force*(.117*fold+.12*Math.sin(time*1.86)));
    }
    position.needsUpdate=tint.needsUpdate=true;
  };
}

// Birds and butterflies follow closed paths. The wing vertices flap around
// the spine, and the heading follows the tangent instead of facing the camera.
export function flock(scene, parts, count, {route, x=0, y=0, z=0, radius=0}) {
  const isBird=Boolean(route);
  const geo=new THREE.BufferGeometry(), vertices=[], colors=[], indices=[];
  const flyers=[];
  const color=new THREE.Color();
  for(let i=0;i<count;i++){
    const base=vertices.length/3;
    const paint=isBird?0x273048:[0xff7a16,0xffde3a,0xff3188,0x259aff][i%4];
    for(let wing=0;wing<2;wing++){
      for(let k=0;k<5;k++){
        vertices.push(x,y,z);
        color.setHex(isBird && k===1 ? 0xffdfa2 : k===2||k===3 ? paint : 0x342e47);
        colors.push(color.r,color.g,color.b);
      }
      const a=base+wing*5;
      indices.push(a,a+1,a+2, a,a+2,a+3, a,a+3,a+4);
    }
    flyers.push({offset:TAU*i/count, speed:.73+.47*parts.random(), r:radius*(.66+.34*parts.random())});
  }
  const points=new THREE.Float32BufferAttribute(vertices,3);
  geo.setAttribute('position',points);
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.frustumCulled=false;
  scene.add(mesh);
  const wing=isBird?[[0,0],[.3,.24],[1,-.47],[.48,-.21],[0,-.63]]:
                    [[0,.28],[.74,.79],[1,.24],[.67,-.66],[0,-.32]];
  return phase=>{
    const {time,wind,switchPulse}=phase;
    for(let i=0;i<count;i++){
      const {offset,speed,r}=flyers[i], a=time*speed+offset;
      let direction=a, air=1;
      let cx=x+r*Math.cos(a),cz=z+r*.75*Math.sin(a);
      let cy=y+.18*Math.sin(3*a)+.46*wind+.39*switchPulse;
      if(route) {
        [cx,cy,cz,direction,air]=route(phase,i);
      } else {
        // Hover and briefly fold the wings over the beds between short flights.
        air=THREE.MathUtils.smoothstep(Math.max(switchPulse,wind,.58+.9*Math.cos(a*.77)),0,1);
        const side=i%2?-1:1, bloom=.1+(3+i%3*4)*Math.PI/35;
        cx=THREE.MathUtils.lerp(side*2.41*Math.sin(bloom),cx,air);
        cy=THREE.MathUtils.lerp(.411,cy,air)+.34*switchPulse;
        cz=THREE.MathUtils.lerp(3.12+2.39*Math.cos(bloom),cz,air);
      }
      const flap=Math.sin((isBird?12:21)*time+offset)*air, size=isBird?.236:.206;
      for(let j=0;j<10;j++){
        const [reach,side]=wing[j%5];
        const dx=reach*(j<5?-1:1)*(.93-.26*flap*flap)*(.32+.68*air);
        points.setXYZ(i*10+j,cx+size*(Math.cos(direction)*dx-Math.sin(direction)*side),
          cy+size*reach*((isBird?.21:.46)+.78*flap),cz+size*(Math.sin(direction)*dx+Math.cos(direction)*side));
      }
    }
    points.needsUpdate=true;
  };
}
