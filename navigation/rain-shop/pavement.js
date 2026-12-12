import * as THREE from 'three';
import { model } from './model.js';

// One painted ground plan shared between the raised pavement and the L-shaped road.
function groundPlan() {
  const plan=document.createElement('canvas');
  plan.width=plan.height=1024;
  const c=plan.getContext('2d');
  c.scale(1024/12,1024/12);
  c.translate(6,6);
  const rect=(x,z,w,h,color)=>{c.fillStyle=color;c.fillRect(x,z,w,h);};
  const wash=(x,z,w,h,rgb)=>{
    c.save(); c.translate(x,z); c.scale(w,h);
    const gradient=c.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,rgb); gradient.addColorStop(1,'transparent');
    rect(-1,-1,2,2,gradient); c.restore();
  };
  rect(-6,-6,12,12,'#212742');
  rect(-6,-6,9.6,9.6,'#515b78');
  for(let i=0;i<=16;i++) {
    const a=-6+i*.6;
    rect(-6,a,9.6,.022,'#2d3b58');rect(a,-6,.022,9.6,'#283753');
    rect(a+.022,-6,.01,9.6,'#79809d');
  }
  // Parking bay and the two short zebra crossings around the corner.
  const paint='#a6c3dc';
  for(let i=0;i<2;i++){
    c.save();
    if(i) c.transform(0,1,1,0,0,0);
    rect(-6,4.02,5.79,.075,'#d4d4d1');
    for(let j=0;j<5;j++) rect(.35,4+j*.426,2.19,.243,paint);
    rect(-.24,4,.09,2,paint);
    rect(-6,5.87,5.78,.064,'#f5ba58');
    c.restore();
  }
  for (const x of [-5.54,-2.01]) rect(x,4.02,.067,1.88,paint);
  c.fillStyle=paint; c.textAlign='center'; c.font='bold .85px Arial';
  c.fillText('P',-3.77,5.29);
  c.lineWidth=.042;c.strokeStyle=paint;c.strokeRect(-4.23,4.5,.94,.98);
  for(const [x,z] of [[4.94,-3.95],[-4.84,2.65],[2.95,-3.93]]) {
    c.strokeStyle='#121831';c.lineWidth=.054;
    for(let i=0;i<3;i++){
      c.beginPath();c.arc(x,z,.293-i*.086,0,2*Math.PI);c.stroke();
    }
    rect(x-.24,z-.025,.48,.05,'#252b48');
  }
  wash(-1.29,1.62,5.21,3.67,'#ffb568');
  wash(2.26,-.59,2.07,3.52,'#ff9454');
  wash(2.60,1.41,1.45,2.03,'#ffc499');
  wash(-4.31,2.24,1.74,2.68,'#fa5565');
  wash(-5.27,2.98,1.87,2.38,'#23b6b5');
  wash(4.62,-2.75,2.56,4.41,'#387ab9');
  wash(4.72,-5.32,1.57,2.12,'#a1507d');
  wash(-5.46,-1.83,1.75,2.76,'#cf9060');
  wash(.89,-4.93,1.67,1.87,'#ce804b');
  wash(-.28,4.63,2.86,1.89,'#923b63');
  wash(-3.1,4.9,1.28,1.71,'#ae2d4d');
  wash(4.97,.68,1.53,3.39,'#275f9b');
  const map=new THREE.CanvasTexture(plan);
  map.anisotropy=2;
  return map;
}

function noiseTexture() {
  const size=256;
  const bytes=new Uint8Array(size*size*4);
  let seed=22;
  for(let i=0;i<bytes.length;i++) {
    seed=Math.imul(1664525,seed)+1013904223|0;
    bytes[i]=seed>>>24;
  }
  const noise=new THREE.DataTexture(bytes,size,size);
  noise.magFilter=THREE.LinearFilter;
  noise.minFilter=THREE.LinearMipmapLinearFilter;
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.generateMipmaps=noise.needsUpdate=true;
  return noise;
}

export function pavement(scene) {
  const foundation=new THREE.Group();
  scene.add(foundation);
  const parts=model(foundation);
  const layer=(y,h,w,paint)=>parts.box(0,y,0,w,h,w,paint,0,true);
  layer(-.76,.13,11.75,0x101631);
  layer(-.63,.08,11.94,0x3c547b);
  layer(-.55,.44,12,0x202947);
  layer(-.11,.103,12,0x425474);
  parts.box(-1.2,-.012,-1.2,9.59,.146,9.59,0x536786);
  for(let i=0;i<12;i++){
    for(const side of [-1,1]){
      parts.box(-5.5+i,-.52,6*side,.022,.394,.012,0x101529);
      parts.box(6*side,-.52,-5.5+i,.012,.394,.022,0x101529);
    }
  }
  parts.finish();

  // Cache a single low-resolution mirrored view. Only camera or signal changes cost
  // a reflection pass; wind and rain perturb its lookup in the pavement shader.
  const target=new THREE.WebGLRenderTarget(512,512);
  const below=new THREE.OrthographicCamera(-10,10,10,-10,.1,70);
  const matrix=new THREE.Matrix4();
  const material=new THREE.ShaderMaterial({
    uniforms:{
      ground:{value:groundPlan()},ripples:{value:noiseTexture()},mirror:{value:target.texture},
      mirrorView:{value:matrix},time:{value:0},
    },
    vertexShader:`
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      uniform sampler2D ground, ripples, mirror;
      uniform mat4 mirrorView;
      uniform float time;
      void main(){
        vec2 uv = p.xz * vec2(1.,-1.)/12. + .5;
        vec3 base = texture2D(ground,uv).rgb;
        vec2 grain = texture2D(ripples,uv*2.5).xy-.5;
        vec2 cell = texture2D(ripples,uv*vec2(.038,.113)).xy;
        float water = smoothstep(.35,.5,cell.x+.27*cell.y+.085*grain.y);
        vec2 wave = texture2D(ripples,uv*vec2(.15,1.2)+vec2(0.,time*.022)).rg-.5;
        vec2 offset = grain*.007+wave*.022+(cell-.5)*.028;
        vec2 q = (mirrorView*vec4(p,1.)).xy*.5+.5 + offset*mix(1.7,.41,water);
        vec3 light = texture2D(mirror,q).rgb*.55
                   + texture2D(mirror,q+vec2(.005,.012)).rgb*.25
                   + texture2D(mirror,q-vec2(.004,.009)).rgb*.2;
        light = pow(light,vec3(.46));
        vec3 wet = mix(base,vec3(.074,.105,.23),.09+.12*water);
        float stripe = smoothstep(.54,.77,base.b);
        float strength = p.y>.05?.32:mix(.53,.26,stripe);
        vec3 hue=mix(vec3(1.35,.76,.41),vec3(.36,1.,1.55),smoothstep(2.,4.,p.x));
        hue=mix(vec3(1.55,.34,.62),hue,smoothstep(-4.,-1.,p.x));
        light*=mix(vec3(1.),hue,.48);
        wet = mix(wet,light,strength*mix(.26,.88,water))
             + light*water*.11 + grain.x*.045 + wave.y*.042;
        wet += vec3(.018,.041,.091)*water + stripe*.105;
        gl_FragColor = vec4(wet,1.);
      }`,
  });
  const plane=new THREE.PlaneGeometry(1,1);
  for(const [x,z,y,w,d] of [[-1.2,-1.2,.14,9.6,9.6],[4.8,0,0,2.4,12],[-1.2,4.8,0,9.6,2.4]]) {
    const mesh=new THREE.Mesh(plane,material);
    mesh.position.set(x,y,z);
    mesh.rotation.x=-Math.PI/2;
    mesh.scale.set(w,d,1);
    foundation.add(mesh);
  }
  return (renderer,camera,time,changed)=>{
    material.uniforms.time.value=time;
    if (!changed) return;
    const p=camera.position;
    below.position.set(p.x,-.86*p.y-5.77,p.z);
    below.lookAt(0,0,0);
    below.updateMatrixWorld();
    matrix.multiplyMatrices(below.projectionMatrix,below.matrixWorldInverse);
    foundation.visible=false;
    renderer.setRenderTarget(target);
    renderer.render(scene,below);
    renderer.setRenderTarget(null);
    foundation.visible=true;
  };
}
