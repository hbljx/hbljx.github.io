import * as THREE from 'three';
import { model } from '../rain-shop/model.js';
import { castleGround } from './castle-ground.js';

const tau = Math.PI*2, east = Math.PI/2;
const bone = 0xf5cfaa, stone = 0xc99486, shade = 0x674565;
const roof = 0x2e365b, slate = 0x211e40, copper = 0xae603f, gilding = 0xffb84b;
const umber = 0x573143, fire = 0xffbd43;
const ground = 1.17;

// A leaded lancet, framed by an ogee arch. The same pattern wraps the
// towers and the recessed dormers of the great hall.
function lancet(c,w,h) {
  c.scale(w/64,h/114);
  function arch(x,y,width,height,fill){
    c.fillStyle=fill;
    c.beginPath(); c.moveTo(x,y+height); c.lineTo(x,y+width*.72);
    c.quadraticCurveTo(x,y+width*.33,x+width/2,y);
    c.quadraticCurveTo(x+width,y+width*.33,x+width,y+width*.72);
    c.lineTo(x+width,y+height); c.fill();
  }
  arch(0,0,64,114,'#995349');
  arch(2,3,60,111,'#ffdc98');
  arch(7,9,50,105,'#432747');
  arch(11,16,42,93,'#f36b2e');
  arch(14,23,36,82,'#ffdf63');
  for(const x of [15,34]){
    arch(x,46,15,58,'#fff7ad');
    c.fillStyle='#ed7550';
    for(const y of [55,77,95]){
      c.beginPath();c.moveTo(x,y);c.lineTo(x+7,y-7);c.lineTo(x+15,y);c.lineTo(x+7,y+7);c.fill();
    }
  }
  c.fillStyle='#73354b';
  c.fillRect(30,38,4,70);c.fillRect(11,65,42,4);
  c.beginPath(); c.arc(32,38,12,0,tau); c.fill();
  c.fillStyle='#fff7b1';c.beginPath(); c.arc(32,38,8,0,tau); c.fill();
  c.fillStyle='#ec7831';c.fillRect(29,35,6,6);
}

// The arched fanlight stays in the masonry as the oak leaves turn below it.
function fanlight(c,w,h) {
  c.translate(w/2,h);
  c.scale(w/200,h/100);
  c.beginPath();c.arc(0,0,100,Math.PI,tau);c.clip();
  c.fillStyle='#381f38';c.fillRect(-100,-100,200,100);
  for(let i=0;i<9;i++){
    const a=Math.PI+i*Math.PI/9;
    c.beginPath();c.moveTo(0,0);c.arc(0,0,82,a+.036,a+.315);
    c.fillStyle=i%2?'#bb562d':'#eb9441';c.fill();
  }
  for(const r of [91,57,35]){
    c.beginPath();c.arc(0,0,r,Math.PI,tau);
    c.lineWidth=4;c.strokeStyle='#ffcc68';c.stroke();
  }
  c.beginPath();c.arc(0,0,27,Math.PI,tau);
  c.fillStyle='#ffeb94';c.fill();
}

function gatehouse(p,fx,center) {
  const {box,rod,ball,panel}=p;
  const y=1.202, z=1.54, h=1.237, lintel=y+h+.005;
  // The tower behind the arch ends at z=.59. Leave the whole sweep of
  // both doors clear, with a firelit gallery recessed beyond the hinges.
  box(center,lintel,.86,2.29,3.35-lintel,1.36,stone);
  box(center,ground,.409,1.38,lintel-ground,.458,0xf69742);
  box(center,ground,1.21,1.4,.017,1.202,0xffd28b);
  box(center,1.187,1.126,.78,.008,.954,0xb42736);
  panel(center-.09,1.727,.646,.56,.993,0,64,114,lancet);
  for(const s of [-1,1]){
    box(center+s*.915,ground,.86,.46,lintel-ground,1.36,stone);
    box(center+s*.337,1.195,1.126,.023,.004,.954,gilding);
    const x=center+s*.494;
    box(x,ground,.673,.162,1.266,.058,0xffd87a);
    rod([x,1.483,.752],[x,1.799,.752],.029,copper);
    ball(x,1.85,.752,.059,.124,.059,0xfffac3);
    p.glow(x,1.85,.757,.62,fire,.75);
  }
  panel(center,lintel+.325,z+.016,1.3,.65,0,200,100,fanlight);
  box(center,lintel,z+.06,1.329,.041,.119,umber);
  fx.doors({
    x:center,y,z,width:1.3,height:h,paint:0xffbe54,
    surfaces:[[1.81,1.195],[3.18,1.185]],
    build(leaf,side,half) {
      const mid=-side*half*.5;
      leaf.box(mid,0,0,half-.004,h,.048,0x301b2b);
      for(let i=0;i<5;i++){
        const x=-side*half*(i+.5)/5;
        leaf.box(x,.023,.026,half/5-.011,h-.046,.012,i%2?0x783729:0x5f2727);
      }
      for(const level of [.11,.35,1.042]){
        leaf.box(mid,level,.034,half-.021,.076,.02,0x241933);
        for(let j=0;j<4;j++)
          leaf.ball(-side*(.076+j*.161),level+.038,.045,.023,.023,.013,gilding);
      }
      const u=-side*(half-.159);
      leaf.rod([u,.712,.032],[u,.712,.062],.084,0x281833,8);
      leaf.ball(u,.712,.068,.041,.041,.032,gilding);
      const ring=a=>[u+.083*Math.cos(a),.634+.088*Math.sin(a),.082];
      for(let j=0;j<12;j++)leaf.rod(ring(j*tau/12),ring((j+1)*tau/12),.018,0xffcf6c,5);
    },
  });
}

function dormer(p,x,y,z,w,h,angle=0) {
  const {windowPanel,box}=p;
  const u=Math.sin(angle),v=Math.cos(angle);
  windowPanel(x,y+h/2,z,w,h,angle,48,86,lancet);
  box(x,y-.042,z,w*1.14,.048,.15,bone,angle);
  box(x+.022*u,y-.074,z+.022*v,w,.042,.092,shade,angle);
}

// Hip roof with deep cornices, individual slate courses and copper corner seams.
function pinnacle(p,x,y,z,r,height,sides,flags,fx) {
  const {cone,rod,ball}=p;
  cone(x,y-.11,z,r*.96,r,.11,slate,sides);
  cone(x,y-.035,z,r*1.009,r,.036,copper,sides);
  cone(x,y,z,r,r*.75,height*.15,roof,sides);
  cone(x,y+height*.15,z,r*.75,.034,height*.85,roof,sides);
  for(let i=1;i<7;i++){
    const radius=(.75*r*(7-i)+.034*(i-1))/6;
    cone(x,y+height*(.15+.85*(i-1)/6),z,radius+.025,radius,.048,i===1?copper:slate,sides);
  }
  for(let i=0;i<sides;i++){
    const a=tau*i/sides;
    const pt=(k,t)=>[x+Math.sin(a)*k*r,y+height*t,z+Math.cos(a)*k*r];
    rod(pt(.76,.15),pt(0,1.03),sides===4?.024:.013,i%2?0x6b6988:copper,5);
    rod(pt(.76,.15),pt(1,0),.015,slate,4);
  }
  cone(x,y+height-.14,z,.095,.052,.16,gilding,8);
  const finial=y+height;
  rod([x,finial,z],[x,finial+(flags ? .66 : .25),z],.023,umber,6);
  ball(x,finial+.06,z,.081,.087,.081,gilding);
  if(flags){
    ball(x,finial+.67,z,.052,.052,.052,gilding);
    fx.flag(x,finial+.63,z,.84,.39,flags);
  }
}

function turret(p,fx,x,z,r,top,h,flag) {
  const {cone,box,lamp,random}=p;
  const sides=16;
  cone(x,ground-.17,z,r,r,top-ground+.16,stone,sides);
  cone(x,ground-.12,z,r*1.17,r+.018,.57,shade,sides);
  for(const [y,ratio,height,paint] of [[ground+.39,1.08,.08,bone],[top-1.27,1.04,.064,shade],
    [top-1.20,1.09,.092,bone],[top-.34,1.11,.18,shade],[top-.16,1.14,.097,bone]])
    cone(x,y,z,r*ratio,r*ratio,height,paint,sides);
  for(let i=0;i<16;i++){
    const a=tau*i/16, s=Math.sin(a),c=Math.cos(a);
    box(x+r*s,top-.51,z+r*c,.13,.24,.145,bone,a);
    if((i%2)===0) {
      const win=(y,w,h)=>dormer(p,x+(r+.012)*s,y,z+(r+.012)*c,w,h,a);
      win(top-1.095,Math.min(.36,r*.58),.64);
      if(top>3.52) win(top-2.02,Math.min(.29,r*.5),.57);
      if(i%4===0) {
        lamp(x+(r+.1)*s,top-.83,z+(r+.1)*c,1.36,fire,.32);
      }
    }
    for(let k=0;k<3;k++){
      const y=ground+.38+random()*(top-ground-.93);
      const t=a+tau/32;
      const rr=r*.983;
      box(x+rr*Math.sin(t),y,z+rr*Math.cos(t),r*.29,.061,.018,k===1?0xc88266:0xefa979,t);
    }
  }
  pinnacle(p,x,top,z,r*1.32,h,12,flag,fx);
}

function saddle(p,x,y,z,w,d,h) {
  const {box,slab,rod,face}=p;
  const run=d*.5+.14, slope=Math.atan2(h,run),len=Math.hypot(run,h);
  box(x,y-.14,z,w+.25,.15,d+.25,shade,0,true);
  for(const s of [-1,1]){
    const a=x+s*w*.5;
    face([[a,y,z-run],[a,y,z+run],[a,y+h,z]],stone);
    slab(x,y+h*.5,z+s*run*.5,w+.35,.104,len,roof,s*slope);
    for(let n=0;n<=6;n++){
      const t=n/7;
      slab(x,y+h*t+.045,z+s*(run*(1-t)+.038),w+.36,.035,.062,n?slate:copper,s*slope);
      // Fairly close tones keep these staggered slate courses in shadow.
      const tile=(w+.28)/Math.ceil(w/.35);
      const point=(u,f)=>[u,y+h*f+.056/Math.cos(slope),z+s*run*(1-f)];
      for(let u=x-w*.5-.12+(n%2)*tile*.5;u+tile<x+w*.5+.16;u+=tile) {
        const tone=Math.sin(11*u+1.19*n);
        if(tone<-.36) continue;
        const v=u+tile-.012;
        face([point(u,t+.007),point(v,t+.007),point(v,t+.127),point(u,t+.127)],
          tone>.54?0x364366:0x30375e);
      }
    }
    for(const q of [-1,1]){
      const xx=x+q*(w*.5+.16);
      rod([xx,y+.018,z+s*run],[xx,y+h+.054,z],.054,copper,6);
    }
  }
  rod([x-w*.5-.24,y+h+.057,z],[x+w*.5+.24,y+h+.057,z],.086,copper,8);
}

function clockDial(c,w,h) {
  c.translate(w*.5,h*.5);
  c.scale(w/256,h/256);
  function ring(r,color){
    c.fillStyle=color; c.beginPath(); c.arc(0,0,r,0,tau);c.fill();
  }
  ring(127,'#3e2644'); ring(119,'#ffb440'); ring(111,'#602739');
  ring(105,'#fff4b4');ring(73,'#e47940');ring(70,'#ffcf68');
  c.textAlign='center'; c.textBaseline='middle';
  c.font='bold 25px Georgia,serif';
  for(const hour of ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']){
    c.fillStyle='#3e1c3a';c.fillText(hour,0,-88);
    c.fillStyle='#ffeaaa'; c.beginPath(); c.moveTo(0,-68); c.lineTo(11,0);
    c.lineTo(-11,0);c.fill(); c.rotate(tau/12);
  }
}

function clockTower(scene,p,fx) {
  const {box,panel,ball,rod,lamp,random}=p;
  const x=-1.33,z=-.34,w=1.86,edge=z+w*.5;
  box(x,ground,z,w,6.25-ground,w,0xf2b175);
  for(let i=0;i<4;i++){
    const a=i*east,s=Math.sin(a),c=Math.cos(a);
    const front=(u,y,out=0)=>[x+(w*.5+out)*s+u*c,y,z+(w*.5+out)*c-u*s];
    for(const u of [-.8,.8]) {
      box(...front(u,3.7,.032),.145,2.54,.135,bone,a);
      for(let j=0;j<6;j++) box(...front(u,4.2+j*.33,.092),.18,.11,.068,stone,a);
    }
    for(const u of [-.39,0,.39]) dormer(p,...front(u,3.81,.035),.28,.67,a);
    fx.light(...front(0,4.17,.082),1.74,0xffb43a);
    for(let j=0;j<19;j++)
      box(...front((random()-.5)*1.36,3.74+random()*2.25,.008),.18,.075,.025,stone,a);
    if(i===0) {
      panel(...front(0,5.39,.061),1.44,1.44,a,256,256,clockDial);
      lamp(...front(0,5.39,.115),3.38,fire,.54);
    } else{
      for(const u of [-.32,.32]) dormer(p,...front(u,4.87,.032),.53,1.03,a);
    }
  }
  for(const [y,h,d,col] of [[3.65,.12,.19,bone],[4.54,.12,.14,bone],[4.66,.054,.19,shade],
    [6.09,.14,.18,bone],[6.23,.085,.27,shade]]) box(x,y,z,w+d,h,w+d,col);
  for(const s of [-1,1]) for(const t of [-1,1]){
    const u=x+s*.88,v=z+t*.88;
    box(u,5.9,v,.25,.63,.25,bone);
    p.cone(u,6.53,v,.205,.018,.56,slate,6);
    ball(u,7.12,v,.05,.05,.05,gilding);
  }
  // Four-sided steeple, rotated a half facet to face the clock.
  for(const s of [-1,1]) for(const t of [-1,1]){
    const a=[x+s*1.07,6.32,z+t*1.07];
    if(t===1) p.face([a,[x+s*1.07,6.32,z-t*1.07],[x,8.17,z]],s===1?slate:roof);
    if(s===1) p.face([a,[x-s*1.07,6.32,z+t*1.07],[x,8.17,z]],t===1?roof:slate);
    rod(a,[x,8.19,z],.028,copper,5);
  }
  for(let n=0;n<6;n++){
    const k=1-n/6;
    box(x,8.16-1.84*k,z,2.15*k,.05,2.15*k,n===0?copper:slate);
  }
  ball(x,8.16,z,.105,.105,.105,gilding);
  rod([x,8.15,z],[x,8.91,z],.026,gilding,6);
  fx.flag(x,8.87,z,1.11,.48,'red');

  // The escapement is visible through two dark apertures in the clock face.
  const gears=[[-.111,-.132,.114,12],[.087,-.16,.079,8]].map(([u,v,r,n])=>{
    const wheel=new THREE.Group(), teeth=model(wheel);
    const pt=a=>[r*Math.sin(a),r*Math.cos(a),0];
    const cx=x+u,cy=5.39+v;
    rod([cx,cy,edge+.063],[cx,cy,edge+.067],r*1.23,umber,20);
    for(let i=0;i<n;i++) {
      const a=i*tau/n;
      teeth.rod(pt(a),pt(a+tau/n),.011,gilding,5);
      teeth.slab(...pt(a),.021,.04,.011,copper,0,0,-a);
      if(i%2===0)teeth.rod([0,0,0],pt(a),.009,gilding,4);
    }
    teeth.ball(0,0,0,.023,.023,.011,gilding);
    teeth.finish();
    wheel.position.set(cx,cy,edge+.077);
    scene.add(wheel);
    return wheel;
  });
  const hands=[.394,.518].map(length=>{
    const shape=new THREE.Shape();
    shape.moveTo(-.033,-.08);shape.lineTo(-.034,length*.62);shape.lineTo(-.069,length*.72);
    shape.lineTo(0,length);shape.lineTo(.069,length*.72);shape.lineTo(.034,length*.62);
    shape.lineTo(.033,-.08);
    const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:0x301a36}));
    mesh.position.set(x,5.39,edge+.094+length*.015);
    const inlay=new THREE.Mesh(mesh.geometry,new THREE.MeshBasicMaterial({color:0xffba21}));
    inlay.scale.set(.39,.91,1);
    inlay.position.z=.002;
    mesh.add(inlay);
    scene.add(mesh);
    return mesh;
  });
  ball(x,5.39,edge+.116,.048,.048,.042,gilding,1);
  return time=>{
    gears[0].rotation.z=time*.39;
    gears[1].rotation.z=-time*.585+Math.PI/8;
    const minutes=58+time*.96;
    hands[0].rotation.z=-(4+minutes/60)*tau/12;
    hands[1].rotation.z=-minutes*tau/60;
  };
}

// The east wing is open behind the tracery so the books, gallery and
// fireplace separate in depth when the diorama turns.
function library(scene,p) {
  const {box,cone,rod,slab,ball,glow,face}=p;
  const x=1.77,z=-.16;
  box(x,ground,z,2.34,.48,2.35,shade);
  box(x,1.63,z,2.48,.12,2.49,bone,0,true);
  box(x,1.76,z,1.9,.018,1.94,0xb72c35);
  box(.648,1.74,z,.11,1.94,2.32,umber);
  box(x,1.74,-1.28,2.34,1.94,.11,0xbd5d38);
  box(x,3.66,z,2.41,.16,2.42,bone);
  saddle(p,x,3.90,z,2.46,2.49,1.14);
  for(const y of [1.83,2.16,2.49,2.82,3.15]){
    box(1.55,y,-1.11,1.59,.046,.24,umber);
    for(let i=0;i<17;i++){
      box(.82+.09*i,y+.048,-1.127,.077,.181+(i*23%9)*.01,.18,
        [0xa12331,0x27475a,0xc7632c,0xf3b557,0x515250][(i+Math.floor(y*5))%5]);
      box(.82+.09*i,y+.10,-1.028,.074,.023,.023,0xffd875);
    }
  }
  for(const u of [.76,1.55,2.33]) box(u,1.75,-1.108,.053,1.81,.254,umber);
  box(.82,1.76,.015,.23,1.09,.96,0xd4864f);
  box(.98,1.79,.015,.13,.71,.71,0x53213a);
  box(.81,2.82,.015,.49,.074,1.13,bone);
  box(.78,2.89,.015,.19,.74,.69,0xa84a31);
  const flames=new THREE.Group();
  flames.position.set(1.067,1.81,0);
  const orange=new THREE.MeshBasicMaterial({color:0xff6421}),yellow=new THREE.MeshBasicMaterial({color:0xffed76});
  for(let i=0;i<5;i++){
    const tongue=new THREE.Mesh(new THREE.ConeGeometry(.113,.43,6,1,true),i%2?orange:yellow);
    tongue.position.set(.09*(i%2),.224,(i-2)*.116);
    flames.add(tongue);
  }
  scene.add(flames);
  glow(1.28,2.18,.015,2.47,0xff6827,.82);
  cone(1.79,1.78,.16,.15,.079,.39,umber);
  cone(1.79,2.17,.16,.42,.42,.055,0xe28d45);
  // Spiral staircase and central hanging chandelier.
  for(let n=0;n<14;n++){
    const a=n*.38;
    box(2.515+Math.sin(a)*.178,1.78+n*.12,-.79+Math.cos(a)*.178,.154,.071,.366,0x814335,a);
  }
  rod([2.515,1.76,-.79],[2.515,3.59,-.79],.042,gilding);
  rod([1.77,2.92,.13],[1.77,3.68,.13],.02,gilding);
  for(let i=0;i<6;i++){
    const u=1.77+.28*Math.sin(i*tau/6),v=.13+.28*Math.cos(i*tau/6);
    rod([1.77,2.92,.13],[u,2.98,v],.021,gilding,5);
    ball(u,3.05,v,.052,.098,.052,0xfff4a2);
  }
  glow(1.77,3.05,.13,2.26,fire,.43);

  for(const a of [0,east]){
    const co=Math.cos(a),si=Math.sin(a);
    const pt=(u,y,d=0)=>[x+co*u+si*(1.16+d),y,z-si*u+co*(1.16+d)];
    for(let i=-1;i<=1;i++){
      const center=i*.735;
      for(const side of [-1,1]){
        const u=center+side*.3675;
        box(...pt(u,1.76),.098,1.54,.13,bone,a);
        box(...pt(u,3.06),.171,.105,.181,stone,a);
        const peak=pt(center,3.575),knee=pt(center+side*.249,3.41),foot=pt(u,3.162);
        // Fan from the outside corner so the diagonal stays inside the arch.
        const corner=pt(u,3.69,.003);
        face([corner,foot,knee,peak,pt(center,3.69,.003)],stone);
        rod(foot,knee,.053,bone,5);rod(knee,peak,.053,bone,5);
      }
      box(...pt(center,1.76),.03,1.81,.043,umber,a);
      box(...pt(center,2.86),.711,.041,.052,umber,a);
      p.lamp(...pt(center,2.54,.074),1.81,fire,.39);
    }
    for(let i=-8;i<=8;i++) box(...pt(i*.139,1.74,.112),.052,.354,.06,bone,a);
    box(...pt(0,2.075,.112),2.4,.079,.095,stone,a);
  }
  return phase=>{
    for(let i=0;i<5;i++){
      const k=.72+.22*Math.sin(phase.time*(7+i)+i)+.18*phase.focus;
      const tongue=flames.children[i];
      tongue.position.y=.215*k;
      tongue.scale.y=k;
      tongue.rotation.z=.16*Math.cos(phase.time*5+i);
    }
    yellow.color.setRGB(1,.71+.18*Math.sin(phase.time*7),.19);
  };
}

function greatHall(p,fx) {
  const {box,rod,cone,ball,lamp,random}=p;
  const x=-.46,z=-2.28;
  box(x,ground,z,5.68,3.02,2.22,stone);
  saddle(p,x,4.29,z,5.86,2.32,1.37);
  for(const y of [1.37,2.74,4.03]) box(x,y,z,5.76,.107,2.35,bone);
  for(const s of [-1,1]){
    const a=s===1?0:Math.PI;
    for(let i=0;i<8;i++){
      const u=x-2.39+i*.68;
      for(const y of [1.73,2.98]) dormer(p,u,y,z+1.123*s,.41,.82,a);
      if(i%2) {
        box(u,4.46,z+s*.91,.51,.47,.48,stone,a);
        cone(u,4.93,z+s*.91,.406,0,.43,slate,4,Math.PI/4);
        dormer(p,u,4.54,z+1.163*s,.27,.32,a);
      }
    }
    const side=x+s*2.86;
    for(let i=-1;i<=1;i++) for(const y of [1.73,3.03])
      dormer(p,side,y,z+.56*i,.36,.78,east*s);
    for(let i=0;i<65;i++)
      box(x-2.71+5.42*random(),1.32+random()*2.66,z+1.115*s,.181,.092,.022,i%2?0xd68468:0xf5ba84);
    const chimneyX=x+s*1.73;
    box(chimneyX,4.82,z,.37,1.36,.42,shade,0,true);
    for(const y of [5.76,6.03,6.17])box(chimneyX,y,z,.44,.075,.51,bone);
    fx.smoke(chimneyX,6.28,z,2.02,.93,0xffe0cf,.44,true);
  }

  // West gallery and twin gatehouse bastions.
  box(-2.43,ground,-.2,1.87,2.27,2.37,stone);
  for(let i=-1;i<=1;i++){
    dormer(p,-2.43+i*.54,1.89,1.003,.382,.95,0);
    dormer(p,-3.39,1.89,-.2+i*.54,.392,.95,-east);
  }
  saddle(p,-2.43,3.54,-.2,1.99,2.46,.92);
  const center=-.42;
  gatehouse(p,fx,center);
  for(let i=0;i<13;i++){
    const a=(i+.5)*Math.PI/13;
    p.slab(center+.73*Math.cos(a),2.444+.73*Math.sin(a),1.574,.191,.152,.19,i===6?gilding:bone,0,0,a);
  }
  for(const s of [-1,1]){
    const u=center+.733*s;
    for(let i=0;i<7;i++) box(u,ground+.182*i,1.572,.16,.173,.18,i%2?bone:0xffc579);
    turret(p,fx,center+s*1.03,1.333,.341,3.6,1.24);
    rod([u,2.11,1.61],[u,2.53,1.79],.034,slate);
    ball(u,2.49,1.79,.097,.152,.097,0xffdf76,1);
    lamp(u,2.49,1.84,1.83,fire,1.04);
  }
  box(center,3.252,1.01,2.44,.131,1.37,bone);
  for(let i=-3;i<=3;i++)box(center+i*.285,3.38,1.59,.166,.222,.23,stone);
  // Cascading red ivy on the west wing.
  for(let i=0;i<7;i++){
    const height=1.2+random()*1.46;
    for(let j=0;j<height*8;j++){
      const u=-3.13+i*.163+Math.sin(j*.64)*.064;
      ball(u,ground+j*.122,1.026,.108,.124,.058,[0x842444,0xb92728,0xdc4320,0xf86721][j%4]);
    }
  }
}

function weatherVane(scene,p) {
  const vane=new THREE.Group(), brass=model(vane);
  const x=-2.73,z=-2.28;
  p.rod([x,5.67,z],[x,6.586,z],.024,copper,7);
  p.ball(x,6.023,z,.093,.106,.093,gilding,1);
  brass.rod([-.4,0,0],[.42,0,0],.021,gilding,6);
  brass.face([[.54,0,0],[.309,.113,0],[.309,-.113,0]],gilding);
  brass.face([[-.184,0,0],[-.46,.135,0],[-.46,-.135,0]],copper);
  brass.ball(0,0,0,.057,.064,.057,gilding,1);
  brass.finish();
  vane.position.set(x,6.329,z);
  scene.add(vane);
  return ({time,wind,switchPulse})=>{
    vane.rotation.y=.39+.31*Math.sin(.69*time)+.14*Math.cos(.32*time)+wind*1.63+switchPulse*.41;
  };
}

// Bake the violet fill and the last low light from the west into the stone.
// Only the masonry is graded, leaving the glass, candles and sky colours intact.
function dusk(walls) {
  const {position,color}=walls.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    const sunset=THREE.MathUtils.smoothstep(y-.51*x+.22*z,2.37,7.8);
    const clock=Math.max(0,1-.5*Math.abs(x+1.33)-.34*Math.abs(y-5.39)-.77*Math.abs(z-.59));
    const entry=Math.max(0,1-.35*Math.abs(x+.42)-.45*Math.abs(y-2.43)-.49*Math.abs(z-1.65));
    const glow=.66*entry+.71*clock;
    color.setXYZ(i,
      color.getX(i)*(.39+.59*sunset+glow)+.018,
      color.getY(i)*(.41+.28*sunset+glow*.82),
      color.getZ(i)*(.68+.05*sunset+glow*.47)+.025);
  }
}

// One atlas for all the stained glass. Candlelight moves between rooms in
// the wings and passes up the walls from the bridge when the clock strikes.
function eveningLights(rooms){
  const glass=rooms.children.find(mesh=>mesh.material.map);
  const {position}=glass.geometry.attributes;
  const windowLight=new THREE.BufferAttribute(new Float32Array(position.count),1);
  glass.geometry.setAttribute('candle',windowLight);
  glass.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float candle; varying float lit;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      lit=candle;
    `);
    shader.fragmentShader='varying float lit;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 twilight=vec3(.039,.069,.157)*(.5+diffuseColor.g);
      diffuseColor.rgb=mix(twilight,diffuseColor.rgb,lit);
    `);
  };
  const lights=rooms.children.find(mesh=>mesh.material.transparent);
  const {position:centres,tint}=lights.geometry.attributes;
  const alpha=new Float32Array(centres.count/4);
  for(let i=0;i<centres.count;i+=4) alpha[i/4]=tint.getW(i);
  const {smoothstep}=THREE.MathUtils;
  return ({time,gust,signal})=>{
    // A narrow sweep climbs the gatehouse, then a lingering response passes
    // from room to room. Start and end on the same quiet lighting state.
    for(let i=0;i<position.count;i+=4){
      const x=position.getX(i), y=position.getY(i), phase=.073*(y-1.5)+.03*Math.abs(x);
      const candle=.5+.5*Math.sin(.62*time+1.72*x+2.1*y+i*.37);
      const light=smoothstep(candle,.23,.85);
      const change=smoothstep(gust-phase,0,.105)*(1-smoothstep(gust,.72,.98));
      const value=.045+.955*Math.max(light,change);
      windowLight.array.fill(value,i,i+4);
    }
    windowLight.needsUpdate=true;
    for(let i=0;i<centres.count;i+=4){
      const x=centres.getX(i), y=centres.getY(i), z=centres.getZ(i);
      const clock=y>5;
      const delay=clock?0:.092+.067*(y-2)+.04*Math.abs(x)-.019*z;
      const t=gust-delay;
      const pulse=smoothstep(t,0,.065)*(1-smoothstep(t,.082,.265));
      const base=clock?.31:z>1.72?.59:.27;
      const level=base+.076*Math.sin(time*3.3+x)+pulse*(clock?.56:.78)+signal*.26;
      for(let j=0;j<4;j++) tint.setW(i+j,alpha[i/4]*level);
    }
    tint.needsUpdate=true;
  };
}

export function buildScene(scene,base,fx) {
  const masonry=new THREE.Group(), rooms=new THREE.Group();
  const parts=model(masonry), lights=model(rooms);
  parts.windowPanel=lights.panel;
  parts.lamp=lights.glow;
  const water=castleGround(scene,base,fx,parts.lamp);
  greatHall(parts,fx);
  turret(parts,fx,-3.42,.579,.73,4.04,2.09,'blue');
  turret(parts,fx,-3.31,-3.24,.615,3.86,1.62);
  turret(parts,fx,.68,-3.37,.785,5.08,2.17,'blue');
  turret(parts,fx,2.72,-1.83,.702,4.25,1.99,'red');
  const clock=clockTower(scene,parts,fx);
  const firelight=library(scene,parts);
  const vane=weatherVane(scene,parts);
  parts.finish();
  lights.finish();
  scene.add(masonry,rooms);
  dusk(masonry.children.find(mesh=>mesh.material.vertexColors));
  const illuminate=eveningLights(rooms);
  for(const x of [1.023,1.77,2.51])fx.light(x,2.597,1.124,1.71,0xff9f31);
  // A startled flock makes a single loop above the roofs, returning to
  // the same cornice. Stagger each take-off to avoid uniform movement.
  fx.birds(6,({gust,time},i)=>{
    // Two swifts keep circling above the tree line between gusts.
    if(i>=4){
      const a=time*(i===4?.54:.48)+(i===4?.03:1.14);
      const y=7.1+(i-4)*.48+.58*Math.sin(a*2.);
      return [4.76*Math.cos(a),y,3.92*Math.sin(a),a,.76+.24*Math.cos(a*4.)];
    }
    const u=THREE.MathUtils.clamp((gust-.055-i*.036)/.83,0,1);
    const a=tau*u+1.13+i*.19, fly=Math.min(1,Math.sin(Math.PI*u)*2.7);
    const x=THREE.MathUtils.lerp(-1.86+i*.344,4.16*Math.cos(a),fly);
    const z=THREE.MathUtils.lerp(.71,3.28*Math.sin(a),fly);
    return [x,6.374+fly*(1.06+.35*Math.sin(3*a)+i*.157),z,a,fly];
  });
  return phase=>{
    illuminate(phase);
    vane(phase);
    clock(phase.time);
    water(phase);
    firelight(phase);
  };
}
