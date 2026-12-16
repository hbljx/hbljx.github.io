import * as THREE from 'three';
import { model } from '../rain-shop/model.js';

// Count visible seconds, including when a cached courtyard restarts.
export function snowDepth({time,reduced}) {
  return reduced ? 1 : THREE.MathUtils.clamp((time-3)/12,0,1);
}

// One batch per moving parent. Roof tiles and paving stay visible when bare.
// Caps grow from a fixed height, mounds from a point, and sloping banks
// settle vertically onto the matching roof profile.
export function snowLayer(parent,depth) {
  const layer=model(parent), spans=[];
  const mark=(start,offset=0,anchor=null)=>{
    spans.push({end:layer.vertexCount,start,offset,anchor});
  };
  return {
    paving(...args) {
      layer.box(...args);
      mark(-2);
    },
    face(points,paint,bank=false) {
      layer.face(points,paint);
      if(bank) mark(.22,-.14);
      else mark(-1,-.059);
    },
    box(x,y,z,...args) {
      layer.box(x,y,z,...args);
      mark(.12,0,[null,y,null]);
    },
    cone(x,y,z,...args) {
      layer.cone(x,y,z,...args);
      mark(.18,0,[null,y,null]);
    },
    icicle(x,y,z,base,top,h,...args) {
      layer.cone(x,y,z,base,top,h,...args);
      mark(.69,0,[x,y+h,z]);
    },
    rod(a,b,r,...args) {
      layer.rod(a,b,r,...args);
      mark(.1,-r);
    },
    ball(x,y,z,rx,ry,rz,paint,detail=0,start=layer.random()*.36) {
      layer.ball(x,y,z,rx,ry,rz,paint,detail);
      mark(start,0,[x,y-ry*.43,z]);
    },
    finish() {
      const mesh=layer.finish();
      const {position}=mesh.geometry.attributes;
      const growth=new THREE.BufferAttribute(new Float32Array(position.count*4),4);
      let i=0;
      for(const {end,start,offset,anchor} of spans) {
        for(;i<end;i++){
          if(!anchor) growth.setXYZW(i,0,offset,0,start);
          else growth.setXYZW(i,anchor[0]===null?0:anchor[0]-position.getX(i),
            anchor[1]-position.getY(i),anchor[2]===null?0:anchor[2]-position.getZ(i),start);
        }
      }
      mesh.geometry.setAttribute('growth',growth);
      mesh.material.onBeforeCompile=shader=>accumulation(shader,depth);
      mesh.material.customProgramCacheKey=()=> 'beijing-snow';
    },
  };
}

function accumulation(shader,depth) {
  shader.uniforms.depthOfSnow=depth;
  const common=`
    uniform float depthOfSnow;
    varying vec3 snowPos;
    varying float snowStart;
  `;
  shader.vertexShader=common+'attribute vec4 growth;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    snowPos=position;
    snowStart=growth.w;
    float height=smoothstep(max(0.,snowStart),1.,depthOfSnow);
    transformed+=growth.xyz*(1.-height);
  `);
  shader.fragmentShader=common+`
    float grain(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float drift(vec2 p){
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),
                 mix(grain(i+vec2(0,1)),grain(i+vec2(1,1)),f.x),f.y);
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    // Sample the undeformed surface so patches stay put during an orbit or gust.
    if(depthOfSnow<1.){
      if(snowStart>=depthOfSnow) discard;
      vec2 p=snowPos.xz+snowPos.y*vec2(.08,-.07);
      vec2 tilted=mat2(.8,.6,-.6,.8)*p;
      float edge=.59*drift(tilted*1.58)+.28*drift(p*4.9)+.13*drift(tilted*12.);
      float arrival=clamp(1.31*edge-.21,0.,.83);
      if(snowStart<0.){
        bool roof=snowStart> -1.5;
        vec3 bare=roof ? diffuseColor.rgb*vec3(.14,.16,.21)
                       : diffuseColor.rgb*vec3(.31,.27,.25);
        float cover=smoothstep(arrival,arrival+.17,depthOfSnow);
        diffuseColor.rgb=mix(bare,diffuseColor.rgb,cover);
      }else if(depthOfSnow<=arrival*.81){
        discard;
      }
    }
  `);
}
