import * as THREE from 'three';
import { model } from '../rain-shop/model.js';

// The door starts closed. After two visible seconds it opens, pauses in
// the hall, then closes for just over five seconds before the next cycle.
function swing(time) {
  const t=time%9;
  return THREE.MathUtils.smoothstep(t,2,3.12)*(1-THREE.MathUtils.smoothstep(t,4.72,5.88));
}

// Light through the gap reaches the stone underfoot. Use separate strips
// on each tread so the glow stays on the steps even viewed from the side.
function threshold(scene,{x,y,z,width,height,paint,surfaces}) {
  const points=[],coords=[],faces=[];
  function strip(y0,z0,y1,z1,v0,v1) {
    const i=points.length/3, r=width*.57;
    points.push(-r,y0,z0, r,y0,z0, r,y1,z1, -r,y1,z1);
    coords.push(-1,v0,1,v0,1,v1,-1,v1);
    faces.push(i,i+1,i+2,i,i+2,i+3);
  }
  strip(height,.055,0,.055,-1,0);
  const reach=surfaces[surfaces.length-1][0]-z;
  let near=0;
  for(const [end,level] of surfaces) {
    const far=end-z, h=level-y+.009;
    strip(h,near,h,far,near/reach,far/reach);
    near=far;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
  geometry.setIndex(faces);
  const opening={value:0};
  const material=new THREE.ShaderMaterial({
    uniforms:{opening,light:{value:new THREE.Color(paint).convertLinearToSRGB()}},
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 positionInLight;
      void main(){
        positionInLight=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 light;
      uniform float opening;
      varying vec2 positionInLight;
      void main(){
        vec2 p=positionInLight;
        float v=max(0.,p.y);
        float edge=opening*(.81+.22*v);
        float mask=1.-smoothstep(edge-.17,edge+.12,abs(p.x));
        float falloff=p.y<0. ? .22*(1.-smoothstep(.23,1.,-p.y))
                            : .68*(1.-smoothstep(0.,1.,v));
        gl_FragColor=vec4(light,opening*mask*falloff);
      }`,
  });
  const glow=new THREE.Mesh(geometry,material);
  glow.position.set(x,y,z);
  glow.renderOrder=3;
  scene.add(glow);
  return amount=>{
    glow.visible=amount>0;
    opening.value=amount;
  };
}

export function entrance(scene,door) {
  const {x,y,z,width,build}=door;
  const half=width/2;
  const hinges=[-1,1].map(side=>{
    const hinge=new THREE.Group();
    hinge.position.set(x+side*half,y,z);
    const leaf=model(hinge);
    build(leaf,side,half);
    leaf.finish();
    scene.add(hinge);
    return hinge;
  });
  const illuminate=threshold(scene,door);
  return ({time,reduced})=>{
    const angle=reduced?0:swing(time)*THREE.MathUtils.degToRad(89);
    // Front is +Z. Opposite hinges send both free edges into -Z.
    hinges[0].rotation.y=angle;
    hinges[1].rotation.y=-angle;
    illuminate(1-Math.cos(angle));
  };
}
