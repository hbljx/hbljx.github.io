import * as THREE from 'three';
import { model } from './model.js';
import { buildInterior } from './interior.js';

const EAST = Math.PI/2;
const trim = 0x343553, steel = 0x8d9cbf, cream = 0xfff0c1;
const mint = 0x28ead0, coral = 0xff5460;

// The original moon-and-mountain emblem also appears on the roadside pole.
export function emblem(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/100,size/100);
  ctx.fillStyle='#0c5864';
  ctx.beginPath(); ctx.arc(0,0,49,0,Math.PI*2); ctx.fill(); ctx.clip();
  ctx.fillStyle='#ffcf57';
  ctx.beginPath(); ctx.arc(2,-6,31,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#faffef';
  ctx.beginPath(); ctx.moveTo(-60,30); ctx.lineTo(-34,6); ctx.lineTo(-24,14);
  ctx.lineTo(-5,-6); ctx.lineTo(42,31); ctx.lineTo(60,45); ctx.lineTo(-55,50); ctx.fill();
  ctx.fillStyle='#1cd2b7';
  ctx.beginPath(); ctx.moveTo(-64,14); ctx.lineTo(-18,26); ctx.lineTo(27,13);
  ctx.lineTo(51,20); ctx.lineTo(51,51); ctx.lineTo(-61,51); ctx.fill();
  ctx.restore();
}

function fascia(ctx,w,h) {
  ctx.fillStyle='#fffbe0'; ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#13dabc'; ctx.fillRect(0,0,w,16);
  ctx.fillStyle='#ff4352'; ctx.fillRect(0,h-17,w,12);
  ctx.fillStyle='#ffb739'; ctx.fillRect(0,h-5,w,5);
  const mid = w*.5;
  emblem(ctx,mid-190,64,89);
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.font='1000 75px "Yu Gothic", "Microsoft YaHei", sans-serif';
  ctx.fillStyle='#084253'; ctx.strokeStyle=ctx.fillStyle; ctx.lineWidth=2;
  ctx.strokeText('月見マート',mid+52,67); ctx.fillText('月見マート',mid+52,67);
  ctx.fillStyle='#f64b51'; ctx.font='italic 900 53px Arial';
  ctx.fillText('24',w-70,60);
  ctx.font='bold 15px Arial'; ctx.fillText('HOURS',w-67,92);
}

function serviceLane({box,rod,panel,glow}) {
  // Corrugated back wall, delivery door, recessed shutter and conduit.
  for (let i=0;i<30;i++) box(-4.79+i*.24,.22,-4.558,.027,2.87,.022,0x3d4f71);
  for (let i=0;i<22;i++) box(-4.91,.22,-4.42+i*.25,.025,2.85,.025,0x45537a);
  box(.86,.15,-4.61,1.35,2.36,.14,trim,0,true);
  box(.86,.19,-4.7,1.18,2.24,.06,0x6d7d98);
  box(1.29,1.14,-4.75,.09,.28,.08,0xb1bdcd);
  box(.86,1.62,-4.75,.77,.38,.04,0xfed992);
  box(.86,2.65,-4.78,.94,.085,.38,0xfff6b3);
  glow(.86,2.57,-4.99,2.8,0xffbd68,.42);
  box(-4.951,.16,-1.35,.1,2.34,2.25,trim,0,true);
  for(let i=0;i<20;i++) box(-5.02,.18+i*.112,-1.35,.09,.102,2.1,0x687c98);
  for(const x of [-2.33,-2.18,-1.97]){
    rod([x,.14,-4.66],[x,3.17,-4.66],.045,steel);
    box(x,1.31,-4.72,.13,.52,.19,0x394963,0,true);
  }
  for(const z of [-3.78,-3.45]) {
    rod([-5,.16,z],[-5,3.1,z],.048,steel);
    box(-5.05,1.65,z,.22,.64,.3,0x384463,0,true);
  }
  panel(.86,1.29,-4.736,.79,.19,Math.PI,160,40,(ctx,w,h)=>{
    ctx.fillStyle='#11344f'; ctx.fillRect(0,0,w,h);
    ctx.font='bold 28px sans-serif'; ctx.fillStyle='#edf4c8';ctx.fillText('関係者入口',9,30);
  });
}

function roof({box,rod,shadow,glow}) {
  box(-1.26,3.09,-1.45,7.78,.83,6.61,0x47597a,0,true);
  box(-1.26,3.92,-1.45,7.87,.05,6.7,0x374666,0,true);
  for(const z of [-4.74,1.84]) {
    box(-1.26,3.97,z,7.87,.13,.12,trim);
    box(-1.26,4.10,z,7.91,.044,.15,steel,0,true);
  }
  for(const x of [-5.13,2.61]) {
    box(x,3.97,-1.45,.12,.13,6.53,trim);
    box(x,4.1,-1.45,.16,.044,6.47,steel,0,true);
  }
  // Folded metal seams, service hatch, duct and two capped exhaust stacks.
  for(let i=0;i<15;i++) {
    box(-4.9+i*.518,3.97,-1.44,.028,.025,6.4,0x202d4e);
    box(-4.91+i*.518,3.995,-1.44,.012,.006,6.4,0x8899bf);
  }
  shadow(.62,4.005,-2.61,4.34,3.88,.79);
  shadow(-2.74,4.005,-3.25,3.89,2.07,.79);
  glow(2.43,4.13,-2.38,4.7,0x358fff,.33);
  glow(-4.72,4.21,-2,3.5,0xff9152,.23);
  box(.71,3.97,-2.75,1.89,.19,2.16,trim,0,true);
  box(.71,4.16,-2.75,1.95,.06,2.22,0x7990a9,0,true);
  for (let i=0;i<7;i++) box(.71,4.22,-3.46+i*.23,1.52,.038,.093,0x40506e);
  box(-.38,3.97,-3.34,.46,.26,.48,0x7b8caf,0,true);
  box(-.74,3.97,-2.59,.43,.26,1.97,0x7b8caf,0,true);
  for(const z of [-3.39,-2.57,-1.81]) box(-.74,3.97,z,.45,.28,.06,trim);
  for(const x of [-4.15,-3.56]){
    rod([x,3.97,.74],[x,4.36,.74],.16,steel,12);
    rod([x,4.33,.74],[x,4.47,.74],.19,trim,12);
    rod([x,4.47,.74],[x,4.54,.74],.235,0x9dabbd,12);
    shadow(x,3.99,.74,1.03,.8);
  }
  box(-1.26,3.01,-1.45,7.91,.115,6.71,trim,0,true);
  box(-1.26,2.98,-1.45,7.76,.035,6.57,cream);
  for(const x of [-4.54,-3.03,-1.2,.56,1.97]){
    box(x,2.955,1.6,.82,.04,.19,0xfffbe8);
    glow(x,2.89,1.72,2.8,0xff942a,.46);
  }
  for(const z of [-2.4,-1,.54]){
    box(2.49,2.955,z,.14,.04,.78,0xfffbe8);
    glow(2.58,2.88,z,1.87,0xffbc6b,.38);
  }
}

function glassMaterial() {
  return new THREE.ShaderMaterial({
    uniforms:{time:{value:0}}, transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        coord=vec2(p.x-p.z,p.y);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float time;
      void main(){
        float x=coord.x*14.;
        float seed=fract(sin(floor(x)*19.7)*3279.);
        float fall=fract(.25*coord.y + seed + time*(.037+.13*seed));
        float trail=1.-smoothstep(.02,.19,abs(fract(x)-.5+.12*sin(17.*coord.y+seed)));
        float drop=trail*(1.-smoothstep(0.,.10,fall))*(.12+.62*step(fall,.011));
        float glare=fract((coord.x-.41*coord.y)*.81);
        float light=.08+.11*step(.86,glare)+.17*step(.98,glare);
        gl_FragColor=vec4(mix(vec3(.53,.89,1.),vec3(1.),drop),light+drop);
      }`,
  });
}

export function buildShop(scene, parts) {
  const {box,panel,glow} = parts;
  box(-1.275,.14,-1.68,7.25,.04,5.76,0xffe0a6);
  // Keep the two directions of the grout grid at different heights at
  // crossings, even beneath the furniture that shares the floor plane.
  for(let i=0;i<13;i++) box(-4.78+i*.58,.18,-1.67,.012,.001,5.65,0xdfb984);
  for(let i=0;i<10;i++) box(-1.27,.18,-4.38+i*.58,7.1,.002,.012,0xdfb984);
  box(-1.275,.14,-4.5,7.25,3,.1,0x576888);
  box(-4.85,.14,-1.66,.1,3,5.68,0x5a6988);
  box(2.30,.14,-3.62,.1,3,1.86,0x526183);
  box(-1.27,.18,-4.447,7.08,2.88,.008,cream);
  box(-4.795,.18,-1.67,.008,2.88,5.56,cream);
  box(2.248,.18,-3.59,.008,2.88,1.79,cream);
  serviceLane(parts);
  buildInterior(parts);
  roof(parts);

  const fasciaGroup = new THREE.Group();
  scene.add(fasciaGroup);
  const signs = model(fasciaGroup);
  signs.panel(-1.26,3.515,1.87,7.8,.81,0,1216,128,fascia);
  signs.panel(2.643,3.515,-1.45,6.61,.81,EAST,1048,128,fascia);
  signs.finish();
  for (const y of [3.13,3.84]) {
    const paint = y>3.8 ? mint : coral;
    box(-1.26,y,-4.766,7.76,.072,.036,paint);
    box(-5.161,y,-1.45,.036,.072,6.61,paint);
  }
  glow(-1.22,3.55,1.98,5.6,0x85ffe5,.13);
  glow(-1.24,1.26,1.57,4.33,0xff8b2e,.19);
  glow(-4.25,.49,2.45,2.62,0xff3065,.28);
  glow(2.73,3.5,-1.4,4.9,0x7fffe4,.14);

  const glass = glassMaterial();
  function pane(parent,x,y,z,w,h,yaw=0){
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h),glass);
    mesh.position.set(x,y,z); mesh.rotation.y=yaw;
    mesh.renderOrder=2;
    parent.add(mesh);
  }
  for(const x of [-4.84,-3.31,-2.05,-.35,1.05,2.31]) {
    box(x,.16,1.16,.091,2.84,.128,trim,0,true);
    box(x,.2,1.23,.028,2.77,.023,steel);
  }
  for(const z of [-2.67,-1.39,-.13]){
    box(2.302,.16,z,.123,2.84,.08,trim,0,true);
    box(2.37,.19,z,.028,2.8,.026,steel);
  }
  for(const [y,height,paint] of [[.16,.18,0x526282],[.34,.056,steel],[2.54,.066,trim],[2.91,.064,trim]]) {
    box(-3.46,y,1.16,2.78,height,.127,paint);
    box(1.01,y,1.16,2.65,height,.127,paint);
    box(2.30,y,-.76,.129,height,3.83,paint);
  }
  pane(scene,-3.46,1.65,1.17,2.76,2.58);
  pane(scene,1.01,1.65,1.17,2.64,2.58);
  pane(scene,2.32,1.65,-.75,3.79,2.58,EAST);
  box(-1.2,2.55,1.21,1.75,.27,.18,trim,0,true);
  box(-1.2,2.58,1.31,1.62,.188,.03,cream);
  panel(-1.2,2.67,1.33,1.41,.173,0,282,36,(ctx,w,h)=>{
    ctx.fillStyle='#0a595c';ctx.font='bold 28px sans-serif';ctx.textAlign='center';
    ctx.fillText('いらっしゃいませ',w/2,29);
  });
  box(-1.2,2.82,1.29,.24,.086,.11,trim);
  box(-1.2,2.84,1.35,.05,.03,.018,mint);
  box(-1.2,.14,1.29,1.78,.04,.23,steel);
  box(-1.2,.141,1.86,1.83,.021,.85,0x183e52,0,true);
  for(let i=0;i<17;i++) box(-2+i*.1,.162,1.86,.044,.007,.76,0x2c5266);
  for(const z of [1.52,2.21]) box(-1.2,.17,z,1.68,.01,.03,mint);
  // Each leaf reaches .4 + .044 / 2 from its centre. Leave a 4 mm seam
  // between the meeting stiles while preserving the open position.
  const closedDistance=.424, openDistance=1.188;
  const doors = [-1,1].map(side=>{
    const door = new THREE.Group();
    scene.add(door);
    const leaf = model(door);
    for(const x of [-.4,.4]) leaf.box(x,.19,0,.044,2.37,.058,trim,0,true);
    for(const [y,h,paint] of [[.18,.113,steel],[.98,.082,mint],[1.07,.033,coral],[2.475,.068,steel]])
      leaf.box(0,y,0,.81,h,.048,paint);
    leaf.panel(0,1.49,.041,.5,.125,0,120,30,(ctx,w,h)=>{
      ctx.fillStyle='#edf9ec';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#175159';ctx.font='bold 23px sans-serif';ctx.textAlign='center';
      ctx.fillText(side<0?'◀ 自動':'自動 ▶',w/2,24);
    });
    leaf.finish();
    pane(door,0,1.4,0,.8,2.27);
    door.position.set(-1.2+side*closedDistance,0,1.29);
    return door;
  });
  const sign = fasciaGroup.children[0].material;
  return ({time,signal,launch})=>{
    glass.uniforms.time.value=time;
    const cycle=(time+8)%13;
    const slide=THREE.MathUtils.smoothstep(cycle,10,10.84)*(1-THREE.MathUtils.smoothstep(cycle,11.72,12.72));
    const distance=THREE.MathUtils.lerp(closedDistance,openDistance,Math.max(slide, launch===null?0:Math.sin(launch*Math.PI)));
    doors[0].position.x=-1.2-distance;
    doors[1].position.x=-1.2+distance;
    sign.color.setScalar(.98+.008*Math.sin(time*.45)+.12*signal);
  };
}
