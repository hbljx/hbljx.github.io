import * as THREE from 'three';

// One small colour pass on orbit. Keep the actual architecture and tree silhouettes,
// omitting the undersides of the base, tiny trim, decals and moving particles.
function reflectedShapes(scene, height) {
  scene.updateMatrixWorld(true);
  const a=new THREE.Vector3(), b=a.clone(), c=a.clone(), ab=a.clone(), ac=a.clone();
  const position=[], colour=[];
  scene.traverse(mesh=>{
    if (!mesh.isMesh || !mesh.material.isMeshBasicMaterial || !mesh.material.vertexColors) return;
    const {index,attributes}=mesh.geometry;
    const {position:points,color}=attributes;
    if (!index || !color || points.count<100) return;
    function add(v,i) {
      position.push(v.x,2*height-Math.max(height,v.y),v.z);
      colour.push(color.getX(i),color.getY(i),color.getZ(i));
    }
    for(let i=0; i<index.count; i+=3) {
      const ia=index.getX(i), ib=index.getX(i+1), ic=index.getX(i+2);
      a.fromBufferAttribute(points,ia).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(points,ib).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(points,ic).applyMatrix4(mesh.matrixWorld);
      if (Math.max(a.y,b.y,c.y)<height+.04) continue;
      // Squared double-area. Retain large silhouette facets, skip details
      // smaller than the distortion introduced by a ripple.
      if (ab.subVectors(b,a).cross(ac.subVectors(c,a)).lengthSq()<.0025) continue;
      add(a,ia); add(b,ib); add(c,ic);
    }
  });
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
  return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
}

export function waterReflection(scene,surface,name,canvas) {
  const spring=name==='washington';
  const extent=spring?1.55:8.6, size=spring?192:384;
  const mirror=new THREE.WebGLRenderTarget(size,size);
  const view=new THREE.OrthographicCamera(-extent,extent,extent,-extent,.1,65);
  const matrix=new THREE.Matrix4();
  const shapes=reflectedShapes(scene,surface.position.y);
  const material=surface.material;
  material.uniforms.reflection={value:mirror.texture};
  material.uniforms.mirrorView={value:matrix};
  material.fragmentShader=`
    uniform sampler2D reflection;
    uniform mat4 mirrorView;
    vec3 waterLight(vec3 base,vec2 p,float t){
      vec4 v=mirrorView*vec4(p.x,-p.y,0.,1.);
      vec2 wav=vec2(sin(43.*p.y+3.*sin(p.x*8.+t)-t*3.1),
                    cos(p.y*76.+2.*sin(p.x*11.-t*1.3)+t*4.));
      vec4 ink=texture2D(reflection,.5+.5*v.xy+wav*${spring?'.012':'.005'});
      vec3 image=sqrt(max(ink.rgb,vec3(0.)));
      return mix(base,image*vec3(.88,.94,1.)+.13*base,ink.a*${spring?'.43':'.48'});
    }
  `+material.fragmentShader;

  // Both cameras are orthographic. The water footprint stays fixed when
  // zooming and panning, so only the direction matters for the mirror.
  let ready=false;
  canvas.addEventListener('webglcontextrestored',()=>{ ready=false; });
  return (renderer,camera)=>{
    if (ready && view.quaternion.equals(camera.quaternion)) return;
    view.quaternion.copy(camera.quaternion);
    view.position.set(0,0,29).applyQuaternion(view.quaternion).add(surface.position);
    view.updateMatrixWorld();
    matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse).multiply(surface.matrixWorld);
    const previous=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(mirror);
      renderer.render(shapes,view);
    } finally {
      renderer.setRenderTarget(previous);
    }
    ready=true;
  };
}
