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
  for(const [x,y,z,h,w,paint=0xfff4dc,opacity=.35,chimney=false] of vents) {
    for(let i=0;i<15;i++) {
      sprite(x,y,z,chimney?6:1,w,h,chimney?.244:.22+.13*random(),paint,opacity);
      if(chimney) appearance[appearance.length-2]=i/15;
    }
  }
  if(season==='beijing') {
    // Fine powder keeps falling behind the eaves. Broader, slower flakes
    // close to the courtyard catch the street light as they pass the gate.
    for(const [count,back,front,min,spread,speed] of [
      [280,-5.86,-1.75,.04,.049,.18],
      [345,-1.75,3.7,.052,.072,.145],
      [108,3.7,5.86,.09,.103,.11],
    ]){
      for(let i=0;i<count;i++){
        const x=random()*11.78-5.89, z=back+random()*(front-back);
        sprite(x,0,z,0,min+spread*random(),7.8,speed*(.79+.59*random()),0xf8fcff,.72+.28*random());
      }
    }
  } else if(season==='castle') {
    // Pools of light around the bridge, red maples and shaded stream.
    for(const [x,y,z,r] of [[-.4,1.46,3.83,1.49],[-3.86,.64,3.05,1.52],[3.71,.52,2.84,1.52],[4.59,.42,.24,.76]]){
      for(let i=0;i<16;i++){
        sprite(x+(random()-.5)*2*r,y+random()*1.32,z+(random()-.5)*2.24,
          2,.36+random()*.29,0,1.45+random()*1.97,i%3?0xffdb55:0xfff6a5,1);
      }
    }
    for(const [x,y,z] of [[-3.95,1.06,2.13],[3.92,.6,1.24],[-3.43,1.56,-1.1],[1.71,.73,3.88]]){
      for(let i=0;i<6;i++) sprite(x,y+random()*.54,z+random()-.5,5,2.2+random()*1.43,0,
        .047+.036*random(),0xe3d1ff,.22);
    }
  } else if(season==='washington') {
    for(let i=0;i<82;i++){
      sprite(random()*10.7-5.35,.31+random()*5.48,random()*7.96-2.83,
        2,.106+random()*.138,0,1.19+random()*1.84,0xffe29a,.89);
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
  const uniforms={time:{value:0}, wind:{value:0}, warmth:{value:0}, width:{value:1}, snow:{value:1}};
  const material=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 motion, tint;
      attribute vec2 seed;
      uniform float time, wind, warmth, width, snow;
      varying vec4 color;
      varying float kind;
      void main(){
        vec3 p=position;
        float t=fract(time*motion.w+seed.x);
        kind=motion.x;
        float size=motion.y;
        color=tint;
        if(kind<.5){
          color.a*=max(snow,smoothstep(.55,2.8,time));
          // Snow that reaches a window or a doorway has already hit the roof.
          p.y=motion.z*(1.-t);
          float eddy=time*(1.4+seed.x)+seed.y*29.;
          p.x+=.31*sin(eddy)+.22*t+wind*(.36+1.7*t+.31*sin(2.*eddy));
          p.z+=.23*cos(time*.97+seed.x*25.)+.32*wind*sin(eddy);
          float stopY=p.z<-1.9?4.0:0.;
          if(p.z>=-1.9 && p.x<-3.3 && p.z<3.44)stopY=2.97;
          if(p.z>=-1.9 && p.x>3.3 && p.z<1.95)stopY=2.47;
          color.a*=smoothstep(stopY,stopY+.15,p.y)*(1.-smoothstep(5.45,7.78,p.y));
          color.a*=1.-smoothstep(5.62,6.13,max(abs(p.x),abs(p.z)));
          float light=max(0.,1.-length(p.xz-vec2(-4.55,4.78))*.51);
          light=max(light,1.-length(p.xz-vec2(3.3,4.66))*.37);
          color.rgb=mix(color.rgb,vec3(1.,.78,.5),light*(1.-smoothstep(1.5,3.5,p.y)));
          size*=.94+.13*sin(eddy*1.53)+.32*wind;
        }else if(kind<1.5){
          p.y+=t*motion.z;
          p.x+=motion.y*(.13*sin(seed.y*6.+time*1.8)+t*(.27+wind*1.1))*t;
          p.z+=motion.y*.25*sin(seed.y*17.+time*.93)*t;
          color.a*=sin(t*3.14159)*(1.-t);
          size*=.22+1.12*t;
        }else if(kind<2.5){
          p.x+=sin(time*.81+seed.y*9.)*.43+wind*.22;
          p.y+=sin(time*.97+seed.x*21.)*.32;
          p.z+=cos(time*.72+seed.y*16.)*.31;
          color.a*=.08+.92*pow(.5+.5*sin(time*motion.w+seed.y*22.),2.);
        }else if(kind<3.5){
          // Only a few crystals catch the light at any one time.
          color.a=pow(max(0.,cos(time*motion.w+seed.x*27.)),42.)*smoothstep(.28,.85,snow);
          size*=.5+.5*color.a;
        }else if(kind<4.5){
          color.a=warmth*(.95+.05*sin(seed.y*11.+time*2.3));
        }else if(kind<5.5){
          // Let each bank of valley fog drift past, fading at both ends.
          p.x+=(t-.5)*3.7+wind*.37;
          p.y+=.12*sin(time*.72+seed.y*24.);
          color.a*=sin(t*3.14159);
        }else{
          // Each column traces a shared curving plume with a wispy tip.
          p.y+=t*motion.z;
          p.x+=t*(.72+1.13*wind+.39*sin(time*1.42-6.*t))+.08*cos(seed.y*13.);
          p.z+=.26*t*sin(time*.84-4.4*t);
          size*=.22+1.1*t;
          color.a*=sin(3.14159*t)*(1.-t);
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
        float intensity;
        vec3 rgb=color.rgb;
        if(kind<.5){
          intensity=1.-smoothstep(.16,1.,d);
          rgb*=mix(vec3(1.),vec3(.57,.68,.93),smoothstep(.27,.93,d));
        }else if(kind<1.5){
          intensity=pow(max(0.,1.-d),2.);
        }else if(kind<2.5){
          rgb=mix(rgb,vec3(1.,1.,.86),exp(-65.*d));
          intensity=.56*exp(-5.*d)+1.1*exp(-56.*d);
        }else if(kind<3.5){
          intensity=.51*exp(-4.*d)+.84*exp(-38.*d);
          intensity+=exp(-65.*abs(p.x*p.y))*max(0.,1.-d);
        }else if(kind>4.5 && kind<5.5){
          vec2 q=vec2(p.x,p.y*3.8+.24*sin(p.x*6.));
          intensity=pow(max(0.,1.-dot(q,q)),2.);
        }else{
          intensity=pow(max(0.,1.-d),3.);
        }
        gl_FragColor=vec4(rgb,color.a*intensity);
      }`,
  });
  const dots=new THREE.Points(geometry,material);
  dots.frustumCulled=false;
  dots.renderOrder=9;
  scene.add(dots);
  return (phase,renderer)=>{
    uniforms.time.value=phase.time;
    uniforms.snow.value=phase.snow??1;
    uniforms.wind.value=phase.wind;
    const t=phase.time;
    uniforms.warmth.value=season==='castle'
      ? .065+.31*phase.focus+.03*Math.sin(4.7*t)*Math.cos(2.1*t)
      : .07+.04*Math.sin(t*1.6)+.36*phase.signal+.09*phase.focus;
    uniforms.width.value=renderer.domElement.width;
  };
}

// Each ring inherits the exact flight time, phase and radius of a landing
// petal. A handful of visible impacts reads better than a solid sheet of foam.
function petalRipples(scene, impacts, gust) {
  const ring=new THREE.RingGeometry(.83,1,20);
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.index=ring.index;
  geometry.setAttribute('position',ring.attributes.position);
  geometry.setAttribute('impact',new THREE.InstancedBufferAttribute(new Float32Array(impacts),3));
  geometry.instanceCount=impacts.length/3;
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms:{gust},transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec3 impact;
      uniform float gust;
      varying float opacity;
      varying vec2 p;
      void main(){
        float u=clamp((gust-impact.z)/.159,0.,1.);
        p=impact.xy+position.xy*(.037+.38*sqrt(u));
        opacity=.94*smoothstep(0.,.1,u)*(1.-u);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,.303,p.y+3.12,1.);
      }`,
    fragmentShader:`
      varying float opacity;
      varying vec2 p;
      void main(){
        if(length(p)>1.26) discard;
        gl_FragColor=vec4(1.,.92,.95,opacity);
      }`,
  }));
  mesh.frustumCulled=false;
  mesh.renderOrder=6;
  scene.add(mesh);
  return mesh;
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
  // pigment.w selects a path: canopy, typing, local gust, sky, wind front.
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
  const impacts=[];
  for(let i=0;i<count;i++) {
    const angle=random()*tau, scatter=random();
    const delay=random(), flight=(spring?.32:.47)+.26*random();
    if(spring) {
      const [x,y,z]=canopy[i%canopy.length];
      const radius=.48+scatter*.65;
      origin.push(x+random()-.5,y+random()-.37,z+random()-.5,radius);
      if(i%3===0) impacts.push(radius*Math.cos(angle+flight),radius*Math.sin(angle+flight),delay*.21+flight);
      color.setHex(i%3 ? 0xffadc8 : 0xffe7ea);
    } else {
      const z=2.13+random()*3.59;
      origin.push(-.42+1.21*(random()-.5),z<4.86?1.205:1.231-Math.floor((z-4.85)/.163)*.113,z,scatter);
      color.setHex([0xffbd27,0xf1491f,0xf68011][i%3]);
    }
    color.convertLinearToSRGB();
    colors.push(color.r,color.g,color.b,2);
    params.push(delay,angle,flight,(maple?.122:.103)*(.72+.55*random()));
  }
  // Distribute the fall through three bands of the diorama. Stagger the
  // initial heights so the sky is already alive on the very first frame.
  if(spring || maple){
    const palette=maple?[0xff5724,0xffc231,0xf73c21,0xff8123,0xffdc63]:
      [0xffb1ce,0xff7aa8,0xffdbe5,0xff9fc0,0xff5b93];
    const height=maple?9.48:8.42;
    for(const [n,back,front,size] of [[98,-5.72,-1.6,.069],[116,-1.6,3.74,.104],[32,3.74,5.72,.165]]){
      for(let i=0;i<n;i++){
        const z=back+(front-back)*random();
        origin.push(11.7*random()-6.05,height+.26*z-.68*random(),z,.47+.53*random());
        params.push((i+random())/n,random()*tau,.111+.072*random(),size*(.76+.51*random())*(spring?1.24:1));
        color.setHex(palette[i%palette.length]).convertLinearToSRGB();
        colors.push(color.r,color.g,color.b,3);
      }
    }
    // A gust carries a separate wave from the left tree line across the facade.
    for(let i=0;i<(spring?118:54);i++){
      origin.push(-5.9+random()*3.61,1.65+random()*(spring?3.93:5.64),.66+random()*4.14,random());
      params.push(random(),random()*tau,.48+.31*random(),.074+random()*.093);
      color.setHex(palette[i%palette.length]).convertLinearToSRGB();
      colors.push(color.r,color.g,color.b,4);
    }
  }
  for(const [name,values] of [['origin',origin],['params',params],['pigment',colors]])
    geometry.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(values),4));
  geometry.instanceCount=origin.length/4;
  const uniforms={time:{value:0}, wind:{value:0}, activity:{value:0}, gust:{value:1}};
  const ripples=impacts.length && petalRipples(scene,impacts,uniforms.gust);
  const material=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute vec4 origin, params, pigment;
      uniform float time, wind, activity, gust;
      varying vec4 tint;
      mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        float t=fract(time*params.z+params.x);
        vec3 p=origin.xyz;
        vec3 v=position*params.w;
        if(pigment.w>2.5){
          // Each leaf sways in its own eddy. Keep a broad face visible
          // between rolls, with a brighter edge when it turns in the light.
          float spin=params.y+time*(1.24+origin.w)+wind*1.7;
          float sway=time*(.86+origin.w*.51)+params.y;
          float billow=sin(sway)*origin.w;
          if(pigment.w>3.5){
            float u=clamp((gust-.18*params.x)/params.z,0.,1.);
            float arc=sin(3.14159*u);
            p.x+=u*(8.2+2.1*origin.w);
            p.y+=arc*(.79+.74*sin(spin))-1.44*u*u;
            p.z+=arc*cos(spin);
            tint.a=smoothstep(0.,.17,u)*(1.-smoothstep(.63,1.,u));
          }else{
            p.x+=.84*billow+t*1.05+wind*(.75+.58*billow);
            p.z+=.51*cos(sway)*origin.w+wind*.43*sin(spin);
            p.y=origin.y*(1.-t)+.16*cos(2.*sway)+wind*(.59+.41*billow);
            tint.a=(.75+.25*origin.w)*smoothstep(0.,.14,t)*(1.-smoothstep(.91,1.,t));
          }
          v.xy=rot(spin+.52*billow)*v.xy;
          v.xz=rot(.44+.82*cos(spin*1.41))*v.xz;
          v.yz=rot(.77*sin(spin*1.21)+.36*wind)*v.yz;
          tint.rgb=pigment.rgb*(.96+.106*sin(spin)+.095*position.y);
        }else{
          float angle=params.y+time*.62+2.6*wind;
          tint=vec4(pigment.rgb*(.91+.17*sin(angle)),mix(1.,activity,pigment.w));
          if(pigment.w<1.5){
            p.y*=1.-t;
            p.xz+=vec2(cos(angle),sin(angle))*(.38+params.x*.88)*origin.w;
            p.x+=t*(.53+1.6*wind)+.23*sin(params.y+time*2.);
            p.y+=wind*.57*t+.08*sin(angle*3.);
            v.xy=rot(angle+time)*v.xy;
            v.xz=rot(params.y+time*2.3)*v.xz;
            v.yz=rot(t*12.+params.x)*v.yz;
            tint.a*=smoothstep(0.,.12,t)*(1.-smoothstep(.83,1.,t));
          }else{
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
            float radius=(.42+1.03*origin.w)*lift;
            p=origin.xyz+vec3(radius*cos(turn),lift*(.79+2.06*origin.w),radius*sin(turn)-.58*lift);
            tint.a=1.;
            `}
            v.xy=rot(turn)*v.xy;
            v.yz=rot(1.57+lift*(params.y+u*8.))*v.yz;
          }
        }
        tint.a*=1.-smoothstep(5.54,6.14,max(abs(p.x),abs(p.z)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+v,1.);
        if(pigment.w>2.5) tint.a*=1.-smoothstep(.84,.98,gl_Position.y/gl_Position.w);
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
    if(ripples) ripples.visible=phase.gust>.31 && phase.gust<.96;
    uniforms.activity.value=Math.min(1,phase.wind+phase.signal*1.72);
  };
}
