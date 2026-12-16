import * as THREE from 'three';
import { model } from '../rain-shop/model.js';

const black=0x141932, blue=0x21538a, teal=0x3da6b6, white=0xfffae8;
const {lerp,smoothstep}=THREE.MathUtils;
const tau=2*Math.PI;

function joint(parent,x,y,z,build) {
  const group=new THREE.Group();
  group.position.set(x,y,z);
  parent.add(group);
  if(build){
    const parts=model(group);
    build(parts);
    parts.finish();
  }
  return group;
}

// Local +Z is the bill. Rotate each wing at the shoulder, folding the long
// primaries back along the body on approach to a ridge.
function wing(body,side) {
  return joint(body,side*.112,.072,.085,({face})=>{
    const p=(x,y,z)=>[side*x,y,z];
    const wrist=p(.382,.064,.027), elbow=p(.29,.032,-.268);
    face([p(0,0,0),wrist,elbow,p(0,0,-.295)],white);
    face([p(0,0,0),p(.212,.079,-.065),wrist],black);
    face([p(.038,.017,-.201),elbow,p(.36,0,-.354),p(.063,0,-.354)],blue);
    for(let i=0;i<5;i++){
      const tip=p(.81-i*.086,.018-i*.014,-.177-i*.07);
      face([wrist,tip,p(.759-i*.09,.009-i*.014,-.268-i*.066),elbow],
        [teal,blue,black,blue,black][i]);
    }
  });
}

function magpie(scene) {
  const root=joint(scene,0,0,0);
  const feet=joint(root,0,0,0,({rod})=>{
    for(const s of [-1,1]){
      const ankle=[s*.058,.019,.014];
      rod(ankle,[s*.059,.207,-.061],.019,black,5);
      rod(ankle,[s*.068,.011,.105],.015,black,5);
      rod(ankle,[s*.07,.009,-.054],.013,black,5);
    }
  });
  const body=joint(root,0,.28,0,({ball})=>{
    ball(0,.02,-.027,.177,.157,.304,black,1);
    ball(0,-.035,.021,.17,.141,.24,white,1);
    ball(0,.063,.154,.151,.146,.145,black,1);
    for(const s of [-1,1])ball(s*.137,.054,-.028,.052,.088,.156,white,1);
  });
  const head=joint(body,0,.194,.184,({ball,face})=>{
    ball(0,0,0,.154,.157,.168,0x273756,2);
    ball(0,.094,-.021,.122,.071,.126,0x395476,1);
    for(const s of [-1,1]){
      ball(s*.133,.016,.067,.025,.041,.039,0x90b6cd,1);
      ball(s*.147,.017,.068,.02,.032,.032,0x060b1c,1);
      ball(s*.164,.03,.079,.009,.012,.011,white);
      const tip=[0,-.031,.313], edge=[s*.067,-.025,.129];
      face([tip,edge,[0,.026,.134]],0x7695ac);
      face([tip,edge,[0,-.071,.132]],black);
    }
  });
  const tail=joint(body,0,.013,-.203,({face})=>{
    for(const s of [-1,1]){
      face([[0,0,0],[s*.072,0,.037],[s*.133,0,-.549],[0,0,-.66]],black);
      face([[0,.03,0],[s*.052,.019,0],[s*.066,.014,-.602],[0,.009,-.683]],s<0?blue:teal);
    }
  });
  return {root,feet,body,head,tail,wings:[wing(body,-1),wing(body,1)]};
}

// Each flight bends away from the chimneys and the locust crown. Turn on
// the snow between the arrival tangent and the next departure tangent.
function flight(a,b,wait,duration,bendX,bendZ,lift) {
  const dx=b[0]-a[0], dz=b[2]-a[2];
  const heading=q=>Math.atan2(dx+4*(1-2*q)*bendX,dz+4*(1-2*q)*bendZ);
  return {a,b,wait,duration,bendX,bendZ,lift,heading};
}

export function rooftopMagpie(scene,[north,east,west]) {
  const {root,feet,body,head,tail,wings}=magpie(scene);
  const contact=joint(scene,0,0,0,p=>p.shadow(0,0,0,.65,.22,.76));
  const flights=[
    flight(north,east,1.37,1.73,.74,-.28,1.53),
    flight(east,west,1.43,2.16,0,-1.22,2.25),
    flight(west,north,1.6,1.71,-.51,-.14,1.67),
  ];
  const period=flights.reduce((sum,f)=>sum+f.wait+f.duration,0);
  return ({time,reduced,snow})=>{
    let age=reduced?0:time%period, i=0;
    while(i<flights.length-1 && age>=flights[i].wait+flights[i].duration){
      age-=flights[i].wait+flights[i].duration;
      i++;
    }
    const {a,b,wait,duration,bendX,bendZ,lift,heading}=flights[i];
    const rest=Math.min(1,age/wait), t=Math.max(0,(age-wait)/duration);
    const q=t*t*(3-2*t), arc=4*q*(1-q);
    const turn=smoothstep(rest,.31,.67);
    const incoming=flights[(i+flights.length-1)%flights.length].heading(1);
    const delta=heading(0)-incoming;
    root.rotation.y=heading(q)-(1-turn)*Math.atan2(Math.sin(delta),Math.cos(delta));
    const hop=.096*Math.sin(turn*Math.PI);
    const spread=smoothstep(t,0,.125)*(1-smoothstep(t,.87,1));
    const beat=Math.sin(tau*t*(i===1?8:6));
    // Rest on the bare ridge first, then follow its rising snow cap.
    const drop=.119*(1-smoothstep(snow,.1,1));
    root.position.set(lerp(a[0],b[0],q)+bendX*arc,
      lerp(a[1],b[1],q)-drop+lift*4*t*(1-t)+hop-.035*beat*spread,
      lerp(a[2],b[2],q)+bendZ*arc);
    const ridge=t<.5?a:b;
    contact.position.fromArray(ridge);
    contact.position.y-=drop;
    contact.rotation.y=ridge===north?0:Math.PI/2;
    contact.visible=spread<1;
    contact.scale.setScalar(1-spread);
    // A quick crouch, climbing wingbeats, a short glide and a braking flare.
    const dip=Math.sin(Math.PI*smoothstep(rest,.76,1));
    const flap=.21+beat*(.91-.69*Math.sin(Math.PI*t)**6);
    body.position.y=.28-.055*dip;
    body.rotation.x=.19*dip+spread*(.09+.55*t-.78*smoothstep(t,.76,.96));
    body.rotation.z=.19*Math.sin(tau*t)*spread;
    head.position.set(0,.194-.043*spread,.184+.055*spread);
    head.rotation.y=.61*Math.sin(tau*rest);
    head.rotation.x=.27*Math.sin(2*tau*rest)-.29*spread;
    tail.rotation.x=.13+.14*Math.sin(tau*rest)-.33*spread;
    feet.scale.y=1-.33*dip-.85*spread;
    feet.position.y=.197*spread;
    for(let j=0;j<wings.length;j++){
      const wing=wings[j], side=j===0?-1:1;
      wing.position.x=side*(.158-.046*spread);
      wing.rotation.set(-1.63*(1-spread),side*1.51*(1-spread),side*lerp(.114,flap,spread),'YXZ');
      wing.scale.set(.61+.39*spread,1,.39+.61*spread);
    }
  };
}
