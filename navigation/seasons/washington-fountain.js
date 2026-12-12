import * as THREE from 'three';

const tau = Math.PI*2;
const gray=0x929eaa, marble=0xfbf3de, stone=0xd7d3bf;

// Shared profile for the moving jets, the glints on their crests and the
// little drops thrown up where the water strikes the pool.
function jets(scene,z,clock,power) {
  const positions=[], uv=[], indices=[], colors=[];
  for(let j=0;j<12;j++){
    const a=j*tau/12;
    const x=Math.sin(a), d=Math.cos(a);
    const height=j%2===0?1.22:.74;
    const r=j%2===0?.98:1.077;
    const offset=positions.length/3;
    for(let i=0;i<=18;i++){
      const t=i/18;
      for(let side=0;side<5;side++){
        const b=tau*side/5;
        const w=.038*(1-.36*t);
        const radius=.105+(r-.105)*t;
        positions.push(x*radius+w*d*Math.cos(b), .893-.598*t+w*Math.sin(b), d*radius-w*x*Math.cos(b));
        uv.push(t,j);
        colors.push(height,.5+.5*Math.sin(b));
        if(i===0) continue;
        const k=offset+(i-1)*5+side, next=offset+(i-1)*5+(side+1)%5;
        indices.push(k,next,k+5,k+5,next,next+5);
      }
    }
  }
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shape.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  shape.setAttribute('heightLight',new THREE.Float32BufferAttribute(colors,2));
  shape.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
    uniforms:{clock,power},
    vertexShader:`
      attribute vec2 heightLight;
      uniform float clock,power;
      varying float light;
      varying vec2 coord;
      void main(){
        float t=uv.x;
        vec3 p=position;
        p.y+=4.*t*(1.-t)*heightLight.x*(power+.085*sin(clock*2.64+uv.y));
        coord=uv;light=heightLight.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      varying float light;
      varying vec2 coord;
      void main(){
        float shimmer=smoothstep(.22,.92,sin(36.*coord.x-14.*clock+coord.y));
        vec3 water=mix(vec3(.13,.68,.91),vec3(.91,1.,1.),light*.76+shimmer*.32);
        gl_FragColor=vec4(water,.83+.16*shimmer);
      }`,
  });
  const water=new THREE.Mesh(shape,material);
  water.position.z=z;
  scene.add(water);

  const drops=[];
  for(let i=0;i<156;i++){
    const a=tau*(i%12)/12, angle=2.39*i;
    const r=i%2===0?.98:1.077;
    drops.push(r*Math.sin(a),r*Math.cos(a),i*.623, Math.sin(angle),Math.cos(angle),.08+(i%9)*.026);
  }
  const spray=new THREE.BufferGeometry();
  const buffer=new THREE.InterleavedBuffer(new Float32Array(drops),6);
  spray.setAttribute('position',new THREE.InterleavedBufferAttribute(buffer,3,0));
  spray.setAttribute('spray',new THREE.InterleavedBufferAttribute(buffer,3,3));
  const mist=new THREE.Points(spray,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock,power},
    vertexShader:`
      attribute vec3 spray;
      uniform float clock,power;
      varying float light;
      void main(){
        float f=fract(clock*2.42+position.z);
        vec2 xz=position.xy+spray.xy*f*.19;
        vec3 p=vec3(xz.x,.295+f*(1.-f)*4.*spray.z*power,xz.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=2.3+10.*projectionMatrix[0][0];
        light=(1.-f*f)*.94;
      }`,
    fragmentShader:`
      varying float light;
      void main(){gl_FragColor=vec4(.94,1.,1.,light*(1.-smoothstep(.26,.50,length(gl_PointCoord-.5))));}`,
  }));
  mist.position.z=z;
  mist.frustumCulled=false;
  scene.add(mist);
}

export function fountain(scene,p,z) {
  const {cone,shadow}=p;
  shadow(.08,.02,z,3.58,3.51,.48);
  for(const [y,r1,r2,h,c] of [[.006,1.478,1.438,.073,gray],[.079,1.412,1.367,.122,stone],
    [.20,1.404,1.413,.078,marble],[.278,1.284,1.284,.013,gray],
    [.285,.28,.235,.121,marble],[.406,.177,.103,.245,stone],
    [.633,.142,.416,.131,marble],[.761,.414,.414,.054,stone],
    [.816,.347,.347,.025,0x6bdee8],[.838,.108,.072,.12,gray]]) cone(0,y,z,r1,r2,h,c,40);
  const clock={value:0},power={value:1};
  const surface=new THREE.Mesh(new THREE.CircleGeometry(1.273,60),new THREE.ShaderMaterial({
    uniforms:{clock},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec2 p;
      void main(){
        float radius=length(p);
        float a=atan(p.x,p.y)*1.91;
        float jet=fract(a+.5)-.5;
        float r=.98+.097*mod(floor(a+.5),2.);
        float d=length(vec2(.52*jet,radius-r));
        float ripples=sin(d*56.-clock*9.);
        float rays=sin(p.y*36.+clock*1.4+sin(p.x*23.+clock))*.04;
        vec3 color=mix(vec3(.13,.56,.68),vec3(.43,.91,.92),radius*.76+rays);
        // Broken reflections of the jets beneath the spreading splash rings.
        float reflection=1.-smoothstep(.01,.119,abs(jet+rays*2.4));
        color+=vec3(.27,.22,.13)*reflection*smoothstep(.24,.79,radius);
        color+=.32*smoothstep(.53,.91,ripples)*(1.-smoothstep(.02,.38,d));
        color+=.17*smoothstep(.8,.97,sin(39.*radius-4.*clock+7.*rays));
        color-=.21*smoothstep(1.14,1.29,radius);
        gl_FragColor=vec4(color,1.);
      }`,
  }));
  surface.position.set(0,.295,z);
  surface.rotation.x=-Math.PI/2;
  scene.add(surface);
  jets(scene,z,clock,power);
  return phase=>{
    clock.value=phase.time;
    power.value=1+phase.focus*.27+phase.signal*.22+phase.switchPulse*.1+phase.wind*.16;
  };
}
