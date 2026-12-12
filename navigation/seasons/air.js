import * as THREE from 'three';

const tau=Math.PI*2;

// One draw for the soft particles. Size is specified in world units so that
// smoke, drifting snow and fireflies retain their scale during an orbit.
export function atmosphere(scene, parts, season, vents, lights) {
  const {random}=parts;
  const positions=[], motion=[], appearance=[], tint=[];
  const rgb=new THREE.Color();
  function sprite(x,y,z,kind,w,h,speed,color,opacity) {
    positions.push(x,y,z);
    motion.push(kind,w,h,speed);
    appearance.push(random(),random());
    rgb.setHex(color).convertLinearToSRGB();
    tint.push(rgb.r,rgb.g,rgb.b,opacity);
  }
  for(const [x,y,z,h,w,paint=0xfff4dc,opacity=.35] of vents) {
    for(let i=0;i<15;i++) sprite(x,y,z,1,w,h,.22+.13*random(),paint,opacity);
  }
  if(season==='beijing') {
    for(let i=0;i<580;i++){
      const x=random()*11.88-5.94, z=random()*11.88-5.94;
      sprite(x,0,z,0,.024+.064*random(),7.8,.096+.135*random(),0xf5fcff,.6+.4*random());
    }
  } else if(season==='castle') {
    for(let i=0;i<38;i++){
      const x=random()*11-5.5, z=random()*3+2.36;
      sprite(x,random()*1.75+.55,z,2,.21+random()*.15,0,1.5+random()*1.7,0xffe889,.86);
    }
  }
  for(const [x,y,z,kind,size,color] of lights) {
    sprite(x,y,z,kind,size,0,.81+random()*.81,color,1);
  }
  if(!positions.length) return;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('motion',new THREE.Float32BufferAttribute(motion,4));
  geometry.setAttribute('seed',new THREE.Float32BufferAttribute(appearance,2));
  geometry.setAttribute('tint',new THREE.Float32BufferAttribute(tint,4));
  const uniforms={time:{value:0}, wind:{value:0}, warmth:{value:0}, width:{value:1}};
  const material=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 motion, tint;
      attribute vec2 seed;
      uniform float time, wind, warmth, width;
      varying vec4 color;
      varying float kind;
      void main(){
        vec3 p=position;
        float t=fract(time*motion.w+seed.x);
        kind=motion.x;
        float size=motion.y;
        color=tint;
        if(kind<.5){
          // Snow that reaches a window or a doorway has already hit the roof.
          float stopY=p.z<-1.9?3.3:abs(p.x)>3.3 && p.z<2.7?2.2:0.;
          p.y=motion.z*(1.-t);
          p.x+=.26*sin(time*1.6+seed.y*29.)+wind*t*1.54;
          p.z+=.19*cos(time*.97+seed.x*25.);
          color.a*=smoothstep(stopY,stopY+.15,p.y)*(1.-smoothstep(5.45,7.78,p.y));
          color.a*=1.-smoothstep(5.62,6.13,max(abs(p.x),abs(p.z)));
          size*=1.+wind*.36;
        }else if(kind<1.5){
          p.y+=t*motion.z;
          p.x+=motion.y*(.13*sin(seed.y*6.+time*1.8)+t*(.27+wind*1.1))*t;
          p.z+=motion.y*.25*sin(seed.y*17.+time*.93)*t;
          color.a*=sin(t*3.14159)*(1.-t);
          size*=.22+1.12*t;
        }else if(kind<2.5){
          p.x+=sin(time*.81+seed.y*9.)*.28;
          p.y+=sin(time*.67+seed.x*21.)*.23;
          color.a*=pow(.5+.5*sin(time*motion.w+seed.y*22.),3.);
        }else if(kind<3.5){
          // Only a few crystals catch the light at any one time.
          color.a=pow(max(0.,cos(time*motion.w+seed.x*27.)),42.);
          size*=.5+.5*color.a;
        }else{
          color.a=warmth*(.95+.05*sin(seed.y*11.+time*2.3));
        }
        gl_PointSize=max(1.,size*width*projectionMatrix[0][0]*.5);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 color;
      varying float kind;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        float d=dot(p,p);
        float intensity=kind<.5 ? 1.-smoothstep(.17,1.,d):
          kind<1.5 ? pow(max(0.,1.-d),2.):.51*exp(-4.*d)+.84*exp(-38.*d);
        if(kind>3.5) intensity=pow(max(0.,1.-d),3.);
        else if(kind>2.5) intensity+=exp(-65.*abs(p.x*p.y))*max(0.,1.-d);
        gl_FragColor=vec4(color.rgb,color.a*intensity);
      }`,
  });
  const dots=new THREE.Points(geometry,material);
  dots.frustumCulled=false;
  dots.renderOrder=9;
  scene.add(dots);
  return (phase,renderer)=>{
    uniforms.time.value=phase.time;
    uniforms.wind.value=phase.wind;
    const t=phase.time;
    uniforms.warmth.value=season==='castle'
      ? .065+.31*phase.focus+.03*Math.sin(4.7*t)*Math.cos(2.1*t)
      : .07+.04*Math.sin(t*1.6)+.36*phase.signal+.09*phase.focus;
    uniforms.width.value=renderer.domElement.width;
  };
}

// A pink petal has a notched tip, a maple leaf has deep cuts between lobes.
// The same instanced geometry covers the slow fall and gust-driven swirl.
export function fallingLeaves(scene,parts,season,sources) {
  if(!sources.length)return;
  const maple=season==='castle';
  const outline=maple?
    [[0,-1.2],[.09,-.62],[.77,-.62],[.57,-.36],[1,.16],[.49,.12],[.6,.72],[.24,.53],[0,1.14],
     [-.24,.53],[-.6,.72],[-.49,.12],[-1,.16],[-.57,-.36],[-.77,-.62],[-.092,-.62]]:
    [[0,-1],[.53,-.21],[.55,.54],[.26,.92],[0,.65],[-.28,.93],[-.56,.58],[-.5,-.19]];
  const point=[0,0,.25], index=[];
  for(let i=0;i<outline.length;i++){
    const [x,y]=outline[i];
    point.push(x,y,.23*x*x);
    index.push(0,i+1,1+(i+1)%outline.length);
  }
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(point,3));
  geometry.setIndex(index);
  const origin=[],params=[],colors=[];
  const {random}=parts;
  const color=new THREE.Color();
  for (const [x,y,z,r,paint,count=30] of sources){
    for(let i=0;i<count;i++){
      origin.push(x,y,z,r);
      params.push(random(),random()*tau,.114+random()*.132,(maple?.079:.061)*(.75+.65*random()));
      color.setHex(paint).convertLinearToSRGB();
      colors.push(color.r,color.g,color.b,i%3===0?1:0);
    }
  }
  // A second set follows the five-second gust from an actual branch or
  // paving stone. The last vertices settle flat, using the same leaf mesh.
  const spring=season==='washington';
  const canopy=spring?sources.filter(([,y])=>y>2):[];
  const count=maple?39:canopy.length?64:0;
  for(let i=0;i<count;i++) {
    const angle=random()*tau, scatter=random();
    if(spring) {
      const [x,y,z]=canopy[i%canopy.length];
      origin.push(x+random()-.5,y+random()-.37,z+random()-.5,.5+scatter*.65);
      color.setHex(i%3 ? 0xffadc8 : 0xffe7ea);
    } else {
      const z=2.13+random()*3.59;
      origin.push(-.42+1.21*(random()-.5),z<4.86?1.205:1.231-Math.floor((z-4.85)/.163)*.113,z,scatter);
      color.setHex([0xffbd27,0xf1491f,0xf68011][i%3]);
    }
    color.convertLinearToSRGB();
    colors.push(color.r,color.g,color.b,2);
    params.push(random(),angle,.47+.26*random(),(maple?.083:.061)*(.72+.55*random()));
  }
  for(const [name,values] of [['origin',origin],['params',params],['pigment',colors]])
    geometry.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(values),4));
  geometry.instanceCount=origin.length/4;
  const uniforms={time:{value:0}, wind:{value:0}, activity:{value:0}, gust:{value:1}};
  const material=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute vec4 origin, params, pigment;
      uniform float time, wind, activity, gust;
      varying vec4 tint;
      mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        float t=fract(time*params.z+params.x);
        float angle=params.y+time*.62+2.6*wind;
        vec3 p=origin.xyz;
        p.y*=1.-t;
        p.xz+=vec2(cos(angle),sin(angle))*(.38+params.x*.88)*origin.w;
        p.x+=t*(.53+1.6*wind)+.23*sin(params.y+time*2.);
        p.y+=wind*.57*t+.08*sin(angle*3.);
        vec3 v=position*params.w;
        v.xy=rot(angle+time)*v.xy;
        v.xz=rot(params.y+time*2.3)*v.xz;
        v.yz=rot(t*12.+params.x)*v.yz;
        tint=vec4(pigment.rgb*(.91+.17*sin(angle)),mix(1.,activity,pigment.w));
        tint.a*=smoothstep(0.,.12,t)*(1.-smoothstep(.83,1.,t));
        if(pigment.w>1.5){
          float age=gust-params.x*.21;
          float u=clamp(age/params.z,0.,1.);
          float turn=params.y+u*12.;
          float lift=sin(3.14159*u);
          ${spring?`
          vec2 pool=vec2(0.,3.12)+origin.w*vec2(cos(params.y+age),sin(params.y+age));
          p.xz=mix(origin.xz,pool,u)+lift*vec2(.34*sin(turn),.61*cos(turn));
          p.y=mix(origin.y,.313,u*u)+lift*(.36+.32*sin(turn));
          tint.a=smoothstep(0.,.065,age)*(1.-smoothstep(.89,1.,gust));
          `:`
          float radius=(.38+.76*origin.w)*lift;
          p=origin.xyz+vec3(radius*cos(turn),lift*(.63+1.49*origin.w),radius*sin(turn)-.58*lift);
          tint.a=1.;
          `}
          v=position*params.w;
          v.xy=rot(turn)*v.xy;
          v.yz=rot(1.57+lift*(params.y+u*8.))*v.yz;
        }
        tint.a*=1.-smoothstep(5.54,6.14,max(abs(p.x),abs(p.z)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+v,1.);
      }`,
    fragmentShader:'varying vec4 tint; void main(){gl_FragColor=tint;}',
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=7;
  scene.add(mesh);
  return phase=>{
    uniforms.time.value=phase.time;
    uniforms.wind.value=phase.wind;
    uniforms.gust.value=phase.gust;
    uniforms.activity.value=Math.min(1,phase.wind+phase.signal*1.72);
  };
}
