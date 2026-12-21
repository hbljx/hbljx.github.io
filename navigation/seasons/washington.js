import * as THREE from 'three';
import { model } from '../rain-shop/model.js';
import { house, terrace, balcony, cornice } from './washington-house.js';
import { fountain } from './washington-fountain.js';

const poolZ=3.12, cream=0xfff3d7, bronze=0x314e54;
const gatePost=5; // Fence opening aligned with the side porticos.
const blossom=[0xa44c75,0xde7e9f,0xffb7c7,0xffe9e3];
const spring=[0x2a7767,0x579b59,0x92c657,0xd6ed86];
const flowers=[0xff5676,0xffac3f,0xfdf3da,0xf68ab2,0xb18bf7];

// One moving patch of sunlight across the grass, the stair and the walls.
// Project the cherry crowns towards the house along the morning sun.
const sunshine=`
  uniform float clock, gust;
  vec3 sunlight(vec3 point){
    vec2 p=point.xz+point.y*vec2(.74,-.82);
    vec2 sky=p/3.-vec2(clock*.076,clock*.023);
    float shade=sin(2.8*sky.x+sin(2.5*sky.y))+sin(2.3*sky.y+.9*cos(2.*sky.x));
    float sun=smoothstep(-1.85,-.54,shade);
    vec3 color=mix(vec3(.78,.86,.98),vec3(1.,.985,.94),sun);
    if(point.y>=2.66)return color;
    p.x-=.085*sin(clock*1.32+p.y)+gust*.31;
    float tree=min(length(p-vec2(-2.8,-1.04))/1.54,length(p-vec2(6.13,-1.04))/1.44);
    tree=min(tree,length(p-vec2(-3.68,2.72))/1.19);
    float breeze=clock*1.39+gust*2.5;
    float leaves=sin(p.x*9.+sin(p.y*8.+breeze))+sin(p.y*12.+cos(breeze+p.x*17.));
    float dapple=(1.-smoothstep(.71,1.14,tree+.14*leaves))*(1.-smoothstep(1.45,2.66,point.y));
    return color*mix(vec3(1.),vec3(.69,.76,.91),dapple);
  }
`;

function lawn(scene,p,weather) {
  p.box(0,-.055,0,12,.052,12,0x66994c);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=768;
  const c=canvas.getContext('2d');
  c.scale(64,64);c.translate(6,6);
  const green=c.createLinearGradient(0,-6,0,6);
  green.addColorStop(0,'#347361');green.addColorStop(.6,'#7cba55');green.addColorStop(1,'#bada6a');
  c.fillStyle=green;c.fillRect(-6,-6,12,12);
  c.fillStyle='rgba(32,108,72,.085)';
  for(let x=-6;x<6;x+=1.52)c.fillRect(x,-6,.76,12);
  // Continuous curved walks, one outlined border and a gravel inset.
  for(const [edge,color] of [[.13,'#7d895f'],[.08,'#fff4d5'],[0,'#e9cf9f']]){
    c.strokeStyle=color;
    c.lineWidth=.44+edge;c.beginPath();
    c.arc(0,poolZ,1.864,0,Math.PI*2);c.stroke();
    for(const side of [-1,1]){
      c.beginPath();c.moveTo(0,poolZ+1.87);
      c.bezierCurveTo(side*2.87,5.25,side*4.97,3.72,side*3.41,1.30);
      c.bezierCurveTo(side*2.94,.43,side*2.68,.04,side*2.56,-.61);
      c.stroke();
      c.beginPath();c.moveTo(side*1.38,1.82);
      c.lineTo(side*3.18,1.18);c.stroke();
      c.beginPath();c.moveTo(side*5.27,-1.83);c.lineTo(side*5.27,-2.66);
      c.bezierCurveTo(side*5.27,-4.85,side*3.62,-5.63,0,-5.61);
      c.stroke();
      c.beginPath();c.moveTo(side*5.27,-2.49);c.lineTo(side*6.12,-2.49);c.stroke();
    }
    c.beginPath();c.moveTo(0,poolZ+1.87);c.lineTo(0,6.12);
    c.moveTo(0,poolZ-1.87);c.lineTo(0,.30);
    c.stroke();
  }
  // Bake joints in the curved limestone walk and the long, low shadows
  // from the fixed garden furniture directly into the grass texture.
  c.strokeStyle='#977e5c83';
  c.lineWidth=.018;
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18;
    c.beginPath();
    c.moveTo(1.65*Math.cos(a),poolZ+1.65*Math.sin(a));
    c.lineTo(2.08*Math.cos(a),poolZ+2.08*Math.sin(a));
    c.stroke();
  }
  const shadow=(x,z,r,d=r)=>{
    c.moveTo(x+r,z);
    c.ellipse(x,z,r,d,0,0,Math.PI*2);
  };
  c.beginPath();
  shadow(.22,poolZ-.25,1.48);
  for(const side of [-1,1]){
    for(const [x,z] of [[3.494,1.077],[2.636,4.617]]){
      const u=x*side;
      c.moveTo(u-.048,z);
      c.lineTo(u+.69,z-.783);
      c.lineTo(u+.784,z-.783);
      c.lineTo(u+.048,z);
      c.closePath();
      shadow(u+.704,z-.779,.13,.14);
    }
    shadow(side*4.2+.22,2.18,.32,.62);
    shadow(side*1.23+.46,.61,.31);
    for(let j=0;j<19;j++)if(j!==gatePost)shadow(side*5.79+.2,-5.86+j*.624,.089,.143);
    for(let j=0;j<16;j++){
      const a=j*Math.PI/35+.1;
      shadow(side*Math.sin(a)*2.41+.19,poolZ+Math.cos(a)*2.39-.22,.24);
    }
  }
  c.fillStyle='#23395855';c.fill();
  c.fillStyle='rgba(33,77,81,.22)';
  c.beginPath();c.moveTo(-4.25,-.59);c.lineTo(4.3,-.59);c.lineTo(5.29,-2.32);
  c.lineTo(5.29,-5.27);c.lineTo(-3.18,-5.27);c.closePath();c.fill();
  for(let i=0;i<4600;i++){
    const x=p.random()*12-6,z=p.random()*12-6;
    c.fillStyle=i%2?'#ffffbb40':'#364b2f35';
    c.fillRect(x,z,.025+p.random()*.038,.024);
  }
  const turf=new THREE.CanvasTexture(canvas);
  turf.anisotropy=4;
  const grass=new THREE.Mesh(new THREE.PlaneGeometry(12,12),new THREE.ShaderMaterial({
    uniforms:{turf:{value:turf},...weather},
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D turf;
      ${sunshine}
      void main(){
        vec2 p=(coord-.5)*vec2(12.,-12.);
        vec3 albedo=texture2D(turf,coord).rgb;
        float blades=sin(coord.x*869.+3.*sin(coord.y*598.));
        float wave=sin(p.x*3.7+.81*sin(p.y*4.)-clock*3.1+.21*blades);
        float grass=smoothstep(.0,.19,albedo.g-albedo.r);
        albedo+=vec3(1.,.97,.54)*grass*(.054+.106*gust)*smoothstep(.14,1.,wave)*(.71+.29*blades);
        gl_FragColor=vec4(albedo*sunlight(vec3(p.x,0.,p.y)),1.);
      }
    `,
  }));
  grass.rotation.x=-Math.PI/2;
  scene.add(grass);
}

// A single, transparent sheet per sash, batched into one draw call.
// Reflected silhouettes move with the orbit while the rooms remain visible.
function glazing(scene,weather,panes) {
  const positions=[],uv=[],normals=[],index=[];
  for(const [x,z,yaw,y,w,h] of panes){
    const sn=Math.sin(yaw),cs=Math.cos(yaw),i=positions.length/3;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const offset=(u-.5)*w;
      positions.push(x+offset*cs+.06*sn,y+v*h,z-offset*sn+.06*cs);
      uv.push(u,v);
      normals.push(sn,0,cs);
    }
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  const glass=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:weather,
    vertexShader:`
      varying vec3 q, ray;
      varying vec2 sash;
      void main(){
        q=position;sash=uv;
        ray=reflect(-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z),normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
    fragmentShader:`
      uniform float clock,gust;
      varying vec3 q, ray;
      varying vec2 sash;
      void main(){
        vec2 p=(q+ray*1.77).xy;
        float rim=sin(9.*p.x+sin(14.*p.y+clock))+sin(p.y*17.+cos(10.*p.x));
        float canopy=length(vec2(abs(p.x)-4.67-gust*.16,p.y-2.18));
        float bloom=1.-smoothstep(1.24,1.41,canopy+.13*rim);
        vec3 tint=mix(vec3(.29,.66,.87),vec3(1.,.62,.77),bloom);
        float gleam=smoothstep(.94,.997,sin((sash.y-.61*sash.x+ray.x*.68)*5.1+.83*q.x));
        gl_FragColor=vec4(mix(tint,vec3(.91,1.,1.),gleam),.08+.12*sash.y+.18*bloom+.18*gleam);
      }`,
  });
  scene.add(new THREE.Mesh(geometry,glass));
}

function bench(p,x,z,angle){
  const put=(u,y,v,w,h,d,c)=>p.box(x+Math.cos(angle)*u+Math.sin(angle)*v,y,z+Math.cos(angle)*v-Math.sin(angle)*u,w,h,d,c,angle);
  p.shadow(x+.05,0,z,.65,1.31,.54);
  for(const d of [-.42,.42]){
    put(d,0,-.135,.045,.53,.055,bronze);
    put(d,0,.132,.05,.355,.04,bronze);
    put(d,.346,0,.05,.04,.348,bronze);
  }
  for(let i=0;i<3;i++) {
    put(0,.207,-.103+i*.113,1.09,.042,.093,cream);
    put(0,.313+i*.082,-.146,1.09,.059,.046,cream);
  }
}

function lamp(p,x,z) {
  p.cone(x,.005,z,.127,.073,.147,bronze);
  p.cone(x,.136,z,.042,.028,.66,bronze);
  p.cone(x,.787,z,.095,.132,.059,bronze,6);
  p.cone(x,.846,z,.084,.109,.213,0xffed9c,6);
  p.cone(x,1.054,z,.156,.025,.127,bronze,6);
  p.ball(x,1.197,z,.033,.053,.033,0xfabd43);
  p.shadow(x,0,z,.435,.435,.44);
}

function bunch(p,x,y,z,size,index) {
  const r=size;
  p.ball(x,y+r*.48,z,r*1.51,r*.79,r*1.23,0x37865a);
  for(let i=0;i<5;i++){
    const a=2.4*i;
    p.ball(x+r*Math.cos(a),y+r*(1.12+.42*p.random()),z+r*.79*Math.sin(a),
      .52*r,.65*r,.52*r,flowers[(index+i%2)%5]);
  }
}

function gardens(p,fx) {
  for(const side of [-1,1]) {
    const x=side*4.67, z=side===1?.61:1.07;
    fx.tree(x,0,z,side===1?2.98:3.59,1.286,blossom);
    fx.petals(x,2.81,z,1.31,0xffaccb,44);
    fx.tree(side*4.91,0,4.06,2.21,.928,blossom);
    fx.petals(side*4.91,1.83,4.06,.98,0xffd2d9,21);
    fx.tree(side*4.85,0,-4.77,3.83,1.085,spring);
    bench(p,side*4.199,2.476,-side*Math.PI*.46);
    lamp(p,side*3.494,1.077);
    lamp(p,side*2.636,4.617);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/35+.1;
      const bx=side*Math.sin(a)*2.41, bz=poolZ+Math.cos(a)*2.39;
      p.ball(bx,.127,bz,.211,.15,.218,0x357a53);
      bunch(p,bx,.199,bz,.107,Math.floor(i/4));
    }
    for(let i=0;i<10;i++){
      const a=i*Math.PI/32+.251;
      bunch(p,side*Math.sin(a)*2.41,.015,poolZ-Math.cos(a)*2.31,.149,1+Math.floor(i/3));
    }
    for(let j=0;j<10;j++) {
      const bx=side*(3.23+j*.264);
      p.ball(bx,.174,-.344,.284,.265,.31,j%2?0x62aa4f:0x388452,1);
      bunch(p,bx,.025,-.06,.12,j%3);
      if(j<6)bunch(p,bx,.013,5.192,.151,(j%3)+2);
    }
    for(const px of [1.23,3.39]){
      const cx=side*px,cz=px<2?1.11:.414;
      p.cone(cx,.025,cz,.137,.19,.226,cream);
      p.cone(cx,.239,cz,.217,.214,.078,0xe1cfaf);
      p.cone(cx,.304,cz,.033,.026,.222,bronze,6);
      p.ball(cx,.657,cz,.247,.268,.247,0x357e62,1);
      p.ball(cx-.044,.724,cz,.207,.191,.207,0x75bb53);
    }
    // Border planting and a low garden fence leave the sight line open.
    for(let i=0;i<19;i++){
      if(i===gatePost)continue;
      const fz=-5.64+i*.624;
      const fx=side*5.79;
      p.box(fx,0,fz,.107,.345,.107,cream);
      p.ball(fx,.349,fz,.076,.061,.076,cream);
      if(i<18 && i!==gatePost-1)for(const y of [.105,.266])p.box(fx,y,fz+.312,.033,.035,.631,bronze);
      if(i%2===0)bunch(p,fx-side*.245,.016,fz,.117,i%5);
    }
  }
  // A stone bird bath and little clumps of flowers along the back walk.
  p.cone(-3.774,.02,3.699,.134,.072,.369,cream);
  p.cone(-3.774,.388,3.699,.085,.282,.148,cream,18);
  p.cone(-3.774,.536,3.699,.255,.256,.016,0x56c6d9,18);
  for(let i=-16;i<=16;i++)if(Math.abs(i)>5)bunch(p,i*.251,.02,-4.433,.135,Math.abs(i)%5);
  for(let i=0;i<211;i++){
    const side=p.random()>.5?1:-1, x=side*(3.31+p.random()*2.49),z=p.random()*5.64;
    p.ball(x,.008,z,.035,.012,.021,i%3?0xffdbdf:0xf885ad);
  }
  fx.butterflies(0,.89,3.69,2.64,5);
  // At rest the birds sit on low boughs. Each visits a different spot
  // on the fountain coping, then follows an arc back to its branch.
  fx.birds(2,({time},i)=>{
    const side=i?1:-1, t=(time+10*i)%23;
    const out=THREE.MathUtils.smoothstep(t,3,6), back=THREE.MathUtils.smoothstep(t,10,13);
    const u=out-back, air=Math.sin(Math.PI*u);
    return [side*(4.46-3.18*u),1.66-1.31*u+.99*air,4.15-1.42*u+.63*air,
      side*(t<8?2.0:-1.14),Math.min(1,air*3)];
  });
  for(let i=0;i<24;i++) {
    const a=i*2.4;
    fx.sparkle(Math.cos(a)*1.03,.369,poolZ+Math.sin(a)*1.03,.318);
  }
  for(const side of [-1,1]) for(let i=2;i<=5;i++) {
    fx.sparkle(.766*side*i+.09,i%2?terrace+.97:balcony+.59,-.546,.221);
  }
  // Watering can, handle, spout and a trowel beside the left bench.
  p.cone(-4.28,.01,3.313,.131,.123,.191,0x297974);
  p.rod([-4.24,.071,3.313],[-4.03,.219,3.313],.026,0x437c78);
  const handle=a=>[-4.28+.082*Math.cos(a),.193+.088*Math.sin(a),3.313];
  for(let i=0;i<8;i++)p.rod(handle(i*Math.PI/8),handle((i+1)*Math.PI/8),.014,bronze,6);
  p.rod([-4.512,.045,3.129],[-4.613,.037,3.39],.025,0x9a4e23);
  p.ball(-4.63,.037,3.452,.06,.016,.095,0xb7c9d5);
}

export function buildScene(scene,parts,fx){
  const weather={clock:{value:0},gust:{value:0}};
  lawn(scene,parts,weather);
  const mansion=new THREE.Group(), walls=model(mansion), panes=[];
  house({...walls,glass:(...pane)=>panes.push(pane)},fx);
  walls.finish();
  glazing(scene,weather,panes);
  for(const mesh of mansion.children) {
    if(!mesh.material.vertexColors)continue;
    mesh.material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,weather);
      shader.vertexShader='varying vec3 wall;\n'+shader.vertexShader.replace('#include <color_vertex>', `
        #include <color_vertex>
        wall=position;
      `);
      shader.fragmentShader=sunshine+'varying vec3 wall;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec3 light=sunlight(wall);
        float radius=length(wall.xz+vec2(0.,.59));
        float porch=(1.-smoothstep(1.25,1.58,radius))*(1.-step(${cornice},wall.y));
        float side=smoothstep(4.17,4.27,wall.x);
        float shadow=max(porch,side*.86);
        // Projecting cornice and the two horizontal stone courses.
        float eaves=step(-.27,wall.y-${cornice})*(1.-step(-.08,wall.y-${cornice}));
        eaves+=step(-.06,wall.y-${balcony})*(1.-step(.025,wall.y-${balcony}));
        eaves+=step(-.304,wall.y-${terrace})*(1.-step(-.194,wall.y-${terrace}));
        float behind=1.-smoothstep(-4.17,-4.09,wall.z);
        shadow=max(max(shadow,eaves*.69),behind*.76);
        light*=mix(vec3(1.),vec3(.64,.73,.89),shadow);
        diffuseColor.rgb*=light*light;
      `);
    };
  }
  scene.add(mansion);
  gardens(parts,fx);
  const spray=fountain(scene,parts,poolZ,fx);
  return phase=>{
    weather.clock.value=phase.time;
    weather.gust.value=phase.wind;
    spray(phase);
  };
}
