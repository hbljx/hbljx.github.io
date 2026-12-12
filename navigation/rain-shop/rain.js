import * as THREE from 'three';

// Streaks end at the roof, kerb or asphalt. Eave drops and their splash rings
// share a phase, so the ring starts at impact even when frame rate is low.
export function rain(scene) {
  const lines=[], params=[], rings=[], phases=[];
  const random=Math.random;
  function drop(x,z,y,h,speed,length,phase,brightness){
    for (const end of [0,1]){
      lines.push(x,y,z);
      params.push(h,speed,phase,length);
      lines.push(end,brightness,0);
    }
  }
  function ring(x,z,y,speed,phase,radius) {
    for(let i=0;i<16;i++) for(const n of [i,i+1]){
      const a=n*Math.PI/8;
      rings.push(x,y+.018,z,Math.cos(a)*radius,0,Math.sin(a)*radius);
      phases.push(speed,phase,0,0);
    }
  }
  for(let i=0;i<670;i++){
    const x=random()*11.88-5.94,z=random()*11.88-5.94;
    const roof=x>-5.2 && x<2.7 && z>-4.8 && z<1.92;
    const y=roof?4:x>3.6||z>3.6?0:.15;
    const h=7.6-y,speed=(5.5+random()*3.3)/h,phase=random();
    drop(x,z,y,h,speed,.19+random()*.42,phase,.25+random()*.46);
    if(i%4===0) ring(x,z,y,speed*.5,phase*.5,.095+random()*.21);
  }
  for(let i=0;i<25;i++){
    const x=i<16?-5.04+i*.488:2.676;
    const z=i<16?1.93:-4.5+(i-16)*.74;
    const speed=.46+random()*.53,phase=random();
    drop(x,z,.15,2.84,speed,.113,phase,.87);
    ring(x,z,.15,speed,phase,.225);
  }
  const time={value:0};
  function draw(data,values,splash){
    const shape=new THREE.BufferGeometry();
    const interleaved=new THREE.InterleavedBuffer(new Float32Array(data),6);
    shape.setAttribute('position',new THREE.InterleavedBufferAttribute(interleaved,3,0));
    shape.setAttribute('detail',new THREE.InterleavedBufferAttribute(interleaved,3,3));
    shape.setAttribute('timing',new THREE.Float32BufferAttribute(values,4));
    const material=new THREE.ShaderMaterial({
      uniforms:{time},transparent:true,depthWrite:false,
      vertexShader:`
        attribute vec3 detail;
        attribute vec4 timing;
        uniform float time;
        varying float opacity;
        void main(){
          vec3 p = position;
          ${splash?`
            float t=fract(time*timing.x+timing.y);
            p+=detail*(.12+sqrt(t)*.88);
            opacity=.55*pow(1.-t,2.);
          `:`
            float t=fract(time*timing.y+timing.z);
            bool drip=timing.x<3.;
            float h=timing.x*(1.-(drip?t*t:t))+detail.x*timing.w;
            p.y+=h;
            if(!drip) p.x+=.13*h;
            opacity=detail.y*(1.-.8*detail.x)*(1.-smoothstep(4.6,7.3,p.y));
          `}
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying float opacity;
        void main(){gl_FragColor=vec4(.76,.92,1.,opacity);}
      `,
    });
    const mesh=new THREE.LineSegments(shape,material);
    mesh.frustumCulled=false;
    mesh.renderOrder=6;
    scene.add(mesh);
    return mesh;
  }
  const falling=draw(lines,params,false);
  const splashes=draw(rings,phases,true);
  return (value,visible)=>{
    time.value=value;
    falling.visible=splashes.visible=visible;
  };
}
