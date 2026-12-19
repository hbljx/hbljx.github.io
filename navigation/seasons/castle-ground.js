import * as THREE from 'three';

const tau=Math.PI*2;
const light=0xfaba70, stone=0xb57454, shadow=0x62465b, iron=0x2a223d;
const gold=[0x75273b,0xb8452e,0xe97c2f,0xffc262];
const ruby=[0x4d1639,0x892035,0xd13227,0xff763d];
const ochre=[0x702437,0xa53a26,0xde6124,0xff9f39];
const rock=[0x3f3755,0x55425c,0x705062,0x855754,0x3b3149];

function creek(scene,p,fx) {
  const time={value:0};
  // Animated broken ribbons of reflected sky and gold on the shaded creek.
  const ground=new THREE.PlaneGeometry(12,12);
  const stream=new THREE.Mesh(ground,new THREE.ShaderMaterial({
    uniforms:{time},
    vertexShader:`
      varying vec2 pos;
      void main(){
        pos=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 pos;
      uniform float time;
      void main(){
        vec2 p=pos;
        float drift=p.x-p.y+time*.81;
        float flow=sin(drift*7.+sin(p.y*19.-time*2.)*1.5+sin(4.*p.y-time));
        float rings=length((p-vec2(4.43,-.73))*vec2(.94,1.));
        float wav=sin(p.y*49.+sin(drift*5.)+flow+time*1.94);
        vec3 col=mix(vec3(.09,.13,.28),vec3(.24,.45,.52),.44+.23*flow+.099*wav);
        float spark=smoothstep(.85,.96,wav)*smoothstep(-.13,.89,flow);
        float sun=smoothstep(0.,1.,1.-abs(p.x-.52*p.y+.3+.31*flow)*.55);
        col=mix(col,vec3(.94,.41,.24),sun*.45);
        col+=mix(vec3(.5,.56,.81),vec3(1.,.68,.21),sun)*spark*.63;
        col+=vec3(.28,.43,.46)*(1.-smoothstep(.36,1.81,rings))*smoothstep(.55,1.,sin(rings*16.-time*6.8));
        col*=.5+.5*smoothstep(.3,1.65,abs(p.x+.54));
        gl_FragColor=vec4(waterLight(col,p,time),1.);
      }`,
  }));
  stream.rotation.x=-Math.PI/2;
  stream.position.y=.02;
  scene.add(stream);
  fx.reflect(stream);

  // A strip follows the upper pool, over the lip, then down an accelerating drop.
  const positions=[],uv=[],indices=[];
  const path=[[-2.5,1.91],[-1.57,1.91],[-1.45,1.887],[-1.32,1.82],[-1.17,1.644],[-1.03,1.32],[-.895,.81],[-.77,.034]];
  for(let n=0;n<path.length;n++){
    const [z,y]=path[n];
    for(const side of [-1,1]){
      positions.push(4.43+side*.55,y,z);
      uv.push((side+1)/2,(z+2.5)+(1.91-y)*.47);
    }
    const i=n*2;
    if(n) indices.push(i-2,i-1,i,i,i-1,i+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const fall=new THREE.Mesh(geo,new THREE.ShaderMaterial({
    uniforms:{time}, side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float time;
      void main(){
        // Long broken white ribbons accelerate over the lip into the pool.
        float fall=sqrt(v.y+.32)*2.46-time*1.91;
        float x=v.x+.013*sin(fall*9.+v.x*16.);
        float lane=sin(x*51.+.81*sin(x*82.));
        float pulse=sin(fall*7.3+2.7*sin(x*13.));
        float foam=smoothstep(.26,.73,pulse+.38*lane);
        float crest=1.-smoothstep(.02,.12,abs(v.y-1.+.03*lane));
        float edge=1.-smoothstep(.41,.5,abs(v.x-.5));
        vec3 color=mix(vec3(.10,.21,.38),vec3(.33,.65,.77),.51+.25*lane+.23*pulse);
        vec3 shine=mix(vec3(.6,.77,.84),vec3(1.,.72,.47),smoothstep(.61,1.,v.x));
        color=mix(color,shine,max(crest,max(1.-edge,foam*(.47+.37*lane))));
        gl_FragColor=vec4(color,1.);
      }`,
  }));
  scene.add(fall);
  for(let n=0;n<45;n++){
    const x=4.43+(p.random()-.5)*1.45, z=-.70+(p.random()-.5)*.51;
    const r=.05+.126*p.random();
    p.ball(x,.025,z,r,.04+.11*p.random(),r,n%2?0xadcadd:0x608eb8);
  }
  // Small ballistic drops at the foot of the falls, in one draw.
  const splash=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshBasicMaterial({color:0xb5d5e7}),54);
  splash.frustumCulled=false;
  scene.add(splash);
  fx.smoke(4.45,.08,-.58,.92,1.67,0xb4c6eb,.36);
  fx.smoke(-3.56,.21,3.31,.783,2.29,0xffbc89,.17);
  fx.smoke(-4.383,1.256,-1.117,.841,2.74,0xeac6e6,.16);
  fx.smoke(3.88,.12,1.18,.75,1.99,0xffecca,.15);
  const drift=maples(scene);
  const matrix=new THREE.Matrix4();
  return phase=>{
    time.value=phase.time;
    for(let i=0;i<splash.count;i++) {
      const t=(phase.time*(1.32+.17*(i%4))+i*.382)%1;
      const r=.062*(1-t);
      matrix.makeScale(r,r*1.46,r).setPosition(4.43+.556*Math.sin(i*3.84)+.22*t*Math.sin(i),
        .053+(1.49+(i%6)*.236)*t*(1-t),-.704+t*(.59+.32*Math.cos(i*7.14)));
      splash.setMatrixAt(i,matrix);
    }
    splash.instanceMatrix.needsUpdate=true;
    drift(phase);
  };
}

// One current enters at the waterfall, then bends west under the bridge.
// Leaves shaken loose from the near maple join it at their splash point.
function maples(scene) {
  const outline=new THREE.Shape();
  outline.moveTo(0,-1.27);
  for(const [x,y] of [[.12,-.53],[.77,-.58],[.58,-.31],[1,.16],
    [.53,.11],[.66,.67],[.27,.48],[0,1.23],[-.27,.48],[-.66,.67],[-.53,.11],
    [-1,.16],[-.58,-.31],[-.77,-.58],[-.12,-.53]]) outline.lineTo(x,y);
  const count=19, shaken=7;
  const leaves=new THREE.InstancedMesh(new THREE.ShapeGeometry(outline),
    new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),count+shaken);
  const rings=new THREE.InstancedMesh(new THREE.RingGeometry(.9,1,20),
    new THREE.MeshBasicMaterial({color:0xffd596,transparent:true,opacity:.56,depthWrite:false}),shaken);
  const matrix=new THREE.Matrix4(), spin=new THREE.Matrix4(), color=new THREE.Color();
  const flat=new THREE.Matrix4().makeRotationX(-Math.PI/2), scale=new THREE.Vector3();
  const palette=[0xffb12b,0xee4c1e,0xe83820,0xffda5b,0xf47a19];
  for(let i=0;i<leaves.count;i++) leaves.setColorAt(i,color.setHex(palette[i%5]));
  leaves.frustumCulled=rings.frustumCulled=false;
  scene.add(leaves,rings);
  let start=-Infinity, previous=1;
  return ({time,gust,reduced})=>{
    if(reduced) start=-Infinity;
    else if(gust<previous && time-start>11.5) start=time-5*gust;
    previous=gust;
    for(let i=0;i<leaves.count;i++){
      const seed=i*2.4;
      let x,z, y=.043+.007*Math.sin(time*3+seed), pitch=0;
      let size=.106+.021*Math.sin(3.91*i);
      if(i<count) {
        const s=(i*5.13+time*(.68+i%3*.048))%14.12;
        x=4.49+.42*Math.sin(seed)-Math.max(0,s-3.03);
        z=-.36+Math.min(s,3.73)+.49*Math.sin(seed)+.094*Math.cos(x*3+time);
        size*=THREE.MathUtils.smoothstep(s,0,.7);
      } else {
        const n=i-count, age=Math.min(12,time-start-.11-n*.117), impact=age-1.21;
        const u=THREE.MathUtils.clamp(age/1.21,0,1), fall=1-u, roll=Math.sin(Math.PI*u);
        const hitX=4.61+.62*Math.cos(seed), hitZ=3.25+.55*Math.sin(seed);
        const r=impact>0 && impact<.73?.31*Math.sin(impact*Math.PI/.73):0;
        matrix.copy(flat).scale(scale.set(r,r,1)).setPosition(hitX,.035,hitZ);
        rings.setMatrixAt(n,matrix);
        x=hitX+(4.72-hitX)*fall+.41*roll*Math.sin(10*u+seed)-Math.max(0,impact)*1.16;
        z=hitZ+(4.86-hitZ)*fall+.15*Math.sin(impact*2+seed)*Math.min(1,Math.abs(impact));
        y+=(2.56+.43*Math.sin(seed))*(1-u*u)+.45*roll;
        pitch=roll*(1.24*Math.cos(seed+u*7)+.47);
        size*=1.36*THREE.MathUtils.smoothstep(u,0,.21);
      }
      size*=THREE.MathUtils.smoothstep(x,-5.91,-5.43);
      matrix.makeRotationX(pitch-Math.PI/2).multiply(spin.makeRotationZ(seed+time*.67+pitch));
      matrix.scale(scale.set(size,size,1)).setPosition(x,y,z);
      leaves.setMatrixAt(i,matrix);
    }
    rings.visible=time-start<3.1;
    leaves.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=true;
  };
}

function lantern({box,rod,cone,glow},x,y,z,k=1,lamp=glow){
  const post=y+.877*k;
  rod([x,y,z],[x,post,z],.037*k,iron);
  cone(x,y,z,.095*k,.067*k,.161*k,iron,6);
  cone(x,post,z,.091*k,.139*k,.273*k,0xffe389,6);
  cone(x,post+.266*k,z,.193*k,.033*k,.147*k,iron,6);
  for(const q of [-1,1]) for(const s of [-1,1])
    rod([x+s*.062*k,post,z+q*.062*k],[x+s*.091*k,post+.273*k,z+q*.091*k],.014*k,iron,4);
  box(x,post-.031*k,z,.206*k,.037*k,.199*k,iron);
  lamp(x,post+.132*k,z,1.54*k,0xff9e26,.87);
}

function bridge(p,lamp) {
  const {box,slab,face}=p;
  const cx=-.42, z=3.35;
  box(cx,1.018,z,1.652,.15,3.092,stone);
  for(let i=0;i<14;i++) for(let j=-1;j<=1;j++)
    box(cx+j*.42,1.167,1.93+i*.218,.413,.018,.213,[0xe8a56d,0xeab974,0xc88358][(i+j+1)%3]);
  for(const side of [-1,1]){
    const x=cx+.781*side;
    for(let i=0;i<14;i++){
      const a=Math.PI*i/14, b=Math.PI*(i+1)/14;
      const za=z+1.32*Math.cos(a),zb=z+1.32*Math.cos(b);
      const ya=.036+.814*Math.sin(a),yb=.036+.814*Math.sin(b);
      face([[x,ya,za],[x,yb,zb],[x,1.141,zb],[x,1.141,za]],shadow);
      face([[x,ya,za],[x,yb,zb],[cx,yb,zb],[cx,ya,za]],0x493349);
      slab(x+.037*side,(ya+yb)/2+.091,(za+zb)/2,.146,.192,Math.hypot(za-zb,yb-ya)+.014,
        i%2?light:stone,-Math.atan((ya-yb)/(za-zb)));
      box(x,1.155,1.954+i*.215,.119,.21,.207,stone);
    }
    for(const dz of [1.35,-1.35]){
      box(x,-.018,z+dz,.295,1.48,.317,shadow);
      box(x,1.452,z+dz,.341,.077,.359,light);
      lantern(p,x,1.53,z+dz,.66,lamp);
    }
    box(x,1.368,z,.16,.065,3.05,light);
  }
  // Wide staircase connects the raised bridge deck and the lower forecourt.
  for(let i=0;i<7;i++){
    const y=.441+(.731-i*.113),d=4.934+i*.163;
    box(cx,.39,d,1.59,y-.39,.174,shadow);
    box(cx,y,d,1.61,.045,.177,stone);
  }
}

function carriage(p,x,z) {
  const {box,rod,ball,shadow:contact}=p;
  contact(x,.439,z,2.52,1.28,.78);
  box(x,.782,z,1.51,.091,.684,iron);
  box(x-.213,.864,z,.965,.46,.671,0x931f34,0,true);
  box(x-.213,1.276,z,1.07,.097,.779,iron);
  box(x-.213,1.369,z,.881,.079,.657,0x6b1931);
  for(const side of [-1,1]){
    const j=z+.35*side;
    box(x-.211,.998,j,.788,.238,.035,0xffa237);
    box(x-.213,.861,j,.057,.426,.046,iron);
    for(const sidepost of [-.363,.363]){
      const u=x-.211+sidepost;
      box(u,.97,j,.059,.292,.047,0x71213a);
      box(u,.96,j,.077,.027,.052,light);
      p.slab(u-Math.sign(sidepost)*.054,1.152,j+.023*side,.156,.029,.017,0x98283a,0,0,-.94*Math.sign(sidepost));
    }
    box(x-.211,1.228,j,.796,.029,.059,light);
    ball(x-.14,.936,j+.018*side,.027,.027,.028,0xffcb5c);
    box(x-.203,.88,j,.874,.048,.05,light);
    for(const dx of [-.543,.515]){
      const cx=x+dx,h=dx<0?.313:.243,cy=.442+h;
      const point=i=>[cx+h*Math.cos(tau*i/12),cy+h*Math.sin(tau*i/12),z+.398*side];
      for(let i=0;i<12;i++){
        rod(point(i),point(i+1),.033,iron,6);
        rod([cx,cy,z+.398*side],point(i),.014,stone,4);
      }
      ball(cx,cy,z+.421*side,.079,.079,.057,light);
    }
  }
  box(x+.421,.864,z,.284,.119,.6,0xa6572d);
  box(x+.661,.85,z,.066,.24,.621,iron);
  for(const s of [-1,1]){
    const u=x+.31,v=z+.293*s;
    p.cone(u,.987,v,.055,.085,.133,0xffca60,6);
    p.cone(u,1.12,v,.103,.026,.069,iron,6);
    p.glow(u,1.052,v,.72,0xff8d27,.51);
  }
  for(const s of [-1,1]) rod([x+.59,.84,z+s*.245],[x+1.395,.599,z+s*.214],.032,0x79432b);
}

function landscape(p,fx){
  const {box,ball,cone,rod,random}=p;
  // Stream runs east to west below a terraced outcrop.
  // Stack the creek bed between the pedestal rim and the banks. Their
  // exposed vertical faces meet at the edge without overlapping strips.
  const rimTop=-.05, bedTop=.007;
  box(0,rimTop,0,12,bedTop-rimTop,12,0x21545c);
  for(const [x,z,w,d,h] of [[-1.26,-1.875,9.48,8.25,1.17],[4.737,-3.815,2.526,4.37,1.02],
    [5.812,.807,.376,4.925,.29],[0,5.195,12,1.61,.431]]){
    box(x,bedTop,z,w,h-.054-bedTop,d,shadow);
    box(x,h-.054,z,w,.055,d,0x885030);
  }
  box(4.43,.53,-2.178,1.35,1.337,1.341,0x68495a);
  for(let j=0;j<3;j++) for(let i=0;i<28;i++){
    const x=-5.5+i*.338;
    if(Math.abs(x+.4)<.77)continue;
    ball(x,.14+j*.341,2.152,.321+random()*.229,.254+random()*.29,.246+random()*.18,rock[i%5]);
    if(j===2) ball(x,1.068,2.133,.282,.139,.295,i%2?0x5f683d:0x825334);
  }
  for(let i=0;i<35;i++){
    const x=-5.7+i*.334;
    ball(x,.11,4.42,.309,.206+random()*.22,.31,rock[(i+3)%5]);
  }
  for(let i=0;i<17;i++) for(let j=0;j<3;j++){
    const z=-2.71+i*.307;
    ball(3.451,.23+.282*j,z,.296,.256+random()*.264,.29,rock[(i+j)%5]);
    if(j===0) ball(5.776,.122,z,.215,.13+.283*random(),.38,rock[(i+j)%5]);
  }
  for(const x of [3.685,5.317]){
    for(let i=0;i<6;i++){
      const y=.22+i*.301, d=.42+random()*.425;
      ball(x,y,-1.58,.256+random()*.14,.506,d,rock[i%5]);
      // Damp lichen grows along the fractured lip, overhanging the rock.
      const z=-1.58+d*.77;
      ball(x,y+.29,z,.26,.11,.147,i%2?0x506054:0x7b7840);
      for(let j=-1;j<=1;j++){
        const h=.17+.107*Math.cos(i*7+j*5);
        ball(x+j*.122,y+.31-h,z+.059,.078,h,.087,j?0x344943:0x65703c);
      }
    }
  }
  for(let i=0;i<13;i++){
    ball(3.895+(i%4)*.46,1.81+random()*.48,-2.762,.451,.376+random()*.48,.42,rock[i%5]);
  }
  for(let i=0;i<5;i++){
    box(-.42,1.172,1.628+i*.117,1.429,.013,.112,stone);
  }
  // Maple groves frame the portal and leave the clock and bridge visible.
  for(const [x,y,z,h,r,palette] of [
    [-4.83,1.17,.94,3.03,1.08,ruby],[-5.09,1.17,-1.37,2.68,.91,gold],
    [-4.57,1.17,-3.91,3.48,1.18,ochre],[-1.88,1.17,-5.04,2.72,.93,ruby],
    [3.71,1.04,-4.47,3.72,1.31,gold],[4.88,1.02,-3.57,2.88,.97,ruby],
    [2.69,1.17,1.578,2.09,.646,ochre],[-4.685,.44,5.005,2.12,.813,gold],
    [4.685,.44,4.995,2.764,.947,ruby],[3.21,.44,5.179,1.67,.613,ochre],
  ]){
    fx.tree(x,y,z,h,r,palette);
    fx.petals(x,y+h*.77,z,r*.915,palette[2],17);
  }
  for(const [x,z,height] of [[-5.35,-5.22,2.82],[5.38,-5.143,3.35],[-4.12,-1.16,1.86],
    [1.99,-4.815,3.34],[-.12,-4.949,2.48],[-3.53,-4.924,1.94],[-3.515,1.59,1.45]]){
    rod([x,1.02,z],[x,1.3+height*.51,z],.09,0x4f2d2c);
    for(let j=0;j<4;j++)
      cone(x,1.144+height*(.147+j*.151),z,.58-j*.074,.017,height*.441,[0x122437,0x193647,0x25444b,0x466450][j],9);
  }
  for(let i=0;i<360;i++){
    const south=i%2;
    const y=south ? .449 : 1.185,x=(random()-.5)*(south?11.72:9.1)-(south?0:1.24),z=south?4.61+random()*1.285:1.53+random()*.532;
    if(Math.abs(x+.42)<.813)continue;
    p.slab(x,y,z,.039+random()*.085,.016,.058,[0xffb310,0xf26415,0xce2f18,0x922541][i%4],0,random()*tau);
  }
  for(const [x,y,z] of [[1.17,.44,5.46],[1.65,.44,5.36],[-5.51,.44,5.385],[-4.31,1.17,1.39],[1.74,1.17,1.734]]){
    for(let j=0;j<3;j++){
      const u=x+random()*.32,v=z+random()*.343,r=.076+random()*.093;
      ball(u,y+r,v,r*1.19,r,r*1.16,j===2?0xffac21:0xf46a10,1);
      rod([u,y+r*1.86,v],[u-.03,y+r*2.3,v],.021,0x57371c,5);
    }
  }
  for(const [x,y,z] of [[-3.16,.44,5.06],[-3.72,.44,5.37],[-2.29,1.17,1.66],[1,1.17,1.74]]){
    cone(x,y,z,.19,.198,.445,0x854122,10);
    for(const h of [.056,.357])cone(x,y+h,z,.205,.205,.05,iron,10);
    cone(x,y+.44,z,.184,.184,.022,stone,10);
  }
  // A fingerpost, luggage, toadstools and a seat along the walk.
  rod([-1.389,.442,5.62],[-1.389,1.63,5.62],.041,iron,7);
  for(const side of [-1,1]) {
    const y=1.362+side*.107,x=-1.389+.077*side;
    box(x,y,5.62,.476,.137,.061,stone);
    p.face([[x+.236*side,y-.02,5.62],[x+.362*side,y+.067,5.62],[x+.236*side,y+.154,5.62]],light);
    for(let i=0;i<3;i++)box(x-.107+.092*i,y+.046,5.662,.064,.033,.025,shadow);
    box(-2.699+side*.39,1.183,-4.475,.084,.61,.084,iron);
    box(-2.699+side*.39,1.183,-4.21,.084,.289,.084,iron);
    for(const z of [4.73,5.73])for(let i=0;i<6;i++){
      const u=side*(3.62+random()*1.92),v=z+random()*.157;
      cone(u,.425,v,.034,.019,.098,light,5);
      cone(u,.513,v,.084,.025,.082,i%2?0xde3920:0xffb741,7);
    }
  }
  for(let i=0;i<3;i++){
    box(-2.699,1.467,-4.408+.117*i,1.029,.043,.11,stone);
    box(-2.699,1.556+.112*i,-4.449,1.029,.092,.057,stone);
  }
  for(const x of [-2.956,-2.565]){
    box(x,.446,5.571,.364,.334,.36,0x98532d,0,true);
    for(const a of [-.76,.76])p.slab(x,.611,5.762,.414,.041,.031,light,0,0,a);
  }
  // A small carved fountain feeds the terrace, with fallen leaves caught
  // on the bank and irregular facets along the exposed rock strata.
  const x=-5.359,z=-2.73;
  cone(x,1.17,z,.437,.407,.137,shadow,16);
  cone(x,1.307,z,.447,.455,.089,light,16);
  cone(x,1.397,z,.396,.397,.009,0x70b4af,16);
  cone(x,1.402,z,.126,.047,.317,stone);
  cone(x,1.714,z,.083,.259,.092,light,14);
  ball(x,1.852,z,.078,.136,.078,0x8bc9d5,1);
  for(let i=0;i<50;i++){
    const u=-5.72+random()*11.44, v=-5.613+random()*.624;
    const h=u>3.48?1.023:1.172;
    ball(u,h,v,.086+random()*.153,.067+random()*.196,.172,i%2?0x865233:0x787032);
    if(i%4===0)ball(u,h+.12,v,.184,.14,.142,rock[i%5]);
  }
  for(let i=0;i<33;i++) {
    const z=-5.825+i*.122;
    ball(5.89,.728,z,.111,.25+random()*.155,.152,rock[i%5]);
    if(i%2===0)ball(5.731,1.04,z,.132,.082+random()*.145,.113,0x82592a);
  }
  carriage(p,1.956,4.913);
  lantern(p,-2.04,.44,5.271,1.261);
  lantern(p,4.114,.44,5.529,1.24);
  lantern(p,-3.87,1.17,-3.821,1.22);
}

export function castleGround(scene,parts,fx,lamp){
  landscape(parts,fx);
  bridge(parts,lamp);
  return creek(scene,parts,fx);
}
