import * as THREE from 'three';
import { BASEMENT, HOUSE_ELEVATOR, ISLAND } from './layout.js';

export { BASEMENT };
const hole = { x0: -24, x1: -20, z0: 6, z1: 14 };
const inside = (r, x, z, pad = 0) => x > r.x0 + pad && x < r.x1 - pad && z > r.z0 + pad && z < r.z1 - pad;
const elevatorEntrance = { z0: HOUSE_ELEVATOR.z0 + .08, z1: HOUSE_ELEVATOR.z1 - .08, top: BASEMENT.y + 2.8 };

// Retain the island's upper slab. The space beneath it is open ocean, so
// earth cannot obscure any of the four observation windows.
export function excavateBasement(grid) {
  grid.fill(ISLAND.x0, -20, ISLAND.z0, ISLAND.x1, -2, ISLAND.z1, null);
  grid.fill(hole.x0, -2, hole.z0, hole.x1, 0, hole.z1, null);
}

export function buildBasement({ grid, B, planes, obstacles, lighting }) {
  const r = BASEMENT, wood = { tex: 'maple' }, metal = { tex: 'black_metal', tint: 0x36545a },
    stone = { tex: 'travertine', tint: 0xd6ded8 }, glow = { tex: 'paint', tint: 0xbdebe1, emissive: .75 };
  const foot = { x: -23, y: 0, z: 15 }, exit = { x: -21, y: r.y, z: 15 };
  const points = [foot], treads = [], barriers = [], hit = new THREE.Vector3();
  // Finish the exposed underside of the shore slab, following its actual
  // outline rather than leaving isolated dirt faces suspended above the sea.
  const slabs=[], runs=new Map();
  for(let z=ISLAND.z0;z<ISLAND.z1;z++) {
    let start=null;
    for(let x=ISLAND.x0;x<=ISLAND.x1;x++) {
      const solid=x<ISLAND.x1&&grid.type(x,-2,z)&&!inside(r,x+.5,z+.5);
      if(solid&&start===null)start=x;
      if(!solid&&start!==null){
        const key=start+','+x;
        let slab=runs.get(key);
        if(!slab||slab.z1!==z){
          slab={x0:start,x1:x,z0:z,z1:z};runs.set(key,slab);slabs.push(slab);
        }
        slab.z1=z+1;start=null;
      }
    }
  }
  for(const {x0,x1,z0,z1} of slabs) B.box((x0+x1)/2,-2.06,(z0+z1)/2,x1-x0,.06,z1-z0,stone);
  B.box(2, r.y-.3, -5.5, 54, .3, 43, stone);
  // Voxel terrain deliberately omits submerged bottom faces. Supply a real
  // ceiling here, with an opening matching the complete stairwell.
  for(const [x0,x1,z0,z1] of [[-25,-24,-27,16],[-24,-20,-27,6],[-24,-20,14,16],[-20,29,-27,16]])
    B.box((x0+x1)/2,-2.12,(z0+z1)/2,x1-x0,.12,z1-z0,{tex:'plaster',tint:0xc9d8d5});
  // Facing sits inside the opening, clear of the voxel wall plane.
  // The former outer faces were exactly coplanar with the soil/floor faces.
  for(const x of [-23.9775,-20.0225])B.box(x,-2.08,10,.04,2.08,7.94,stone);
  B.box(-22,-2.08,6.0225,3.92,2.08,.04,stone);
  for(const x of [-23.94,-20.06])B.box(x,-.10,10,.08,.075,7.94,wood);
  B.box(-22,-.10,6.06,3.80,.075,.08,wood);
  // Thin warm timber inlay and recessed perimeter lights frame the sea view.
  for (const x of [r.x0 + .45, r.x1 - .45]) {
    B.box(x, r.y+.006, -5.5, .18, .012, 41.9, wood);
    B.box(x, -2.13, -5.5, .08, .06, 42, glow);
  }
  for (const z of [r.z0 + .45, r.z1 - .45]) {
    B.box(2, r.y+.006, z, 53.28, .012, .18, wood);
    B.box(2, -2.13, z, 53, .06, .08, glow);
  }
  const vertices = [], mullions = new Set();
  function wall(ax, az, bx, bz, bottom = r.y) {
    vertices.push(ax,bottom+.15,az, bx,bottom+.15,bz, bx,-2.1,bz, ax,bottom+.15,az, bx,-2.1,bz, ax,-2.1,az);
    const length=Math.hypot(bx-ax,bz-az), n=Math.ceil(length/6), span=length/n;
    const dx=(bx-ax)/length, dz=(bz-az)/length;
    for(let i=0;i<=n;i++) {
      const x=ax+dx*i*span, z=az+dz*i*span;
      // Beams fit between the posts. Each corner and lift jamb is built once.
      if(i<n)for(const y of [bottom,-2.34])
        B.box(x+dx*span/2,y,z+dz*span/2,dx?span-.24:.18,.22,dz?span-.24:.18,wood);
      const key=x.toFixed(3)+','+z.toFixed(3);
      if(mullions.has(key))continue;
      mullions.add(key);
      B.box(x,r.y,z,.24,-2.12-r.y,.24,metal);
      if(i===0||i===n)continue;
      // Stepped capitals and block lanterns preserve an uninterrupted view at eye height.
      for(const [drop,width] of [[.60,.54],[.90,.38]])
        B.box(x,-2.12-drop,z,width,drop === .60 ? .59 : .30,width,wood);
      if(i%2===0)continue;
      const lx=x-dz*.32,lz=z+dx*.32;
      B.box(lx,r.y+4.2,lz,.43,.12,.43,metal);
      B.box(lx,r.y+4.32,lz,.34,.48,.34,{tex:'paint',tint:0xffcb77,emissive:.82});
      B.box(lx,r.y+4.8,lz,.43,.12,.43,metal);
    }
  }
  wall(r.x0,r.z0,r.x1,r.z0);
  wall(r.x1,r.z0,r.x1,elevatorEntrance.z0);
  wall(r.x1,elevatorEntrance.z0,r.x1,elevatorEntrance.z1,elevatorEntrance.top);
  wall(r.x1,elevatorEntrance.z1,r.x1,r.z1);
  wall(r.x1,r.z1,r.x0,r.z1); wall(r.x0,r.z1,r.x0,r.z0);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  const material=new THREE.MeshPhongMaterial({color:0xb9e6e5,shininess:90,specular:0xbde8e4,transparent:true,opacity:.13,depthWrite:false,side:THREE.DoubleSide});
  material.forceSinglePass=true;
  const glazing=new THREE.Mesh(geometry,material);glazing.name='basement-four-glass-walls';glazing.renderOrder=3;planes.push(glazing);
  const stairStone=new THREE.MeshPhongMaterial({color:0x839b99,shininess:12,specular:0x283b3b});
  // Each flight is a closed, stepped prism with one continuous sloping soffit.
  // Timber caps stop short of the stone cheeks; no face is layered on a wall.
  function flight(x0,x1,startZ,endZ,startY) {
    const shape=new THREE.Shape(),direction=Math.sign(endZ-startZ);
    shape.moveTo(-startZ,startY-.045);
    for(let i=0;i<24;i++) {
      const za=startZ+direction*i*.25,zb=za+direction*.25,y=startY-(i+1)/6;
      shape.lineTo(-za,y-.045);shape.lineTo(-zb,y-.045);
    }
    shape.lineTo(-endZ,startY-4.32);shape.lineTo(-startZ,startY-.32);shape.closePath();
    const solid=new THREE.ExtrudeGeometry(shape,{depth:x1-x0-.04,steps:1,bevelEnabled:false});
    // End caps also need clearance from the original floor's vertical edge.
    const positions=solid.attributes.position;
    for(let i=0;i<positions.count;i++)positions.setX(i,THREE.MathUtils.clamp(positions.getX(i),-Math.max(startZ,endZ)+.008,-Math.min(startZ,endZ)-.008));
    solid.computeVertexNormals();
    const body=new THREE.Mesh(solid,stairStone);
    body.rotation.y=Math.PI/2;body.position.x=x0+.02;
    body.name='basement-solid-stair-flight';body.castShadow=true;body.receiveShadow=true;planes.push(body);
  }
  function tread(x0,x1,z0,z1,y,landing=false) {
    // The last step joins the basement floor: the floor owns that face.
    if(y>r.y+.001)B.box((x0+x1)/2,y-.045,(z0+z1)/2,x1-x0-.12,.045,z1-z0-.006,wood);
    if(landing)B.box((x0+x1)/2,y-.30,(z0+z1)/2,x1-x0-.04,.255,z1-z0-.008,stone);
    treads.push({x0,x1,z0,z1,y,box:new THREE.Box3(new THREE.Vector3(x0,y-.12,z0),new THREE.Vector3(x1,y,z1))});
  }
  // Stack pairs of switchbacks. Keep the original 1/6 m rise and 1/4 m run.
  const flights = -r.y / 4;
  for (let k = 0; k < flights; k++) {
    const x = k % 2 ? -21 : -23, start = k % 2 ? 8 : 14, end = 22 - start;
    const top = -4 * k, dir = Math.sign(end - start);
    flight(x-1,x+1,start,end,top);
    for (let i=0;i<24;i++) {
      const z=start+dir*(i+.5)*.25, y=top-(i+1)/6;
      tread(x-1,x+1,z-.125,z+.125,y);
      points.push({x,y,z});
      if(i%3===0)B.box(x,y+.035,z-dir*.129,1.38,.025,.012,glow);
    }
    if (k+1 < flights) {
      const y=top-4, z=end+dir;
      tread(-24,-20,z-1,z+1,y,true);
      points.push({x,y,z},{x:k%2?-23:-21,y,z});
    }
  }
  points.push(exit);
  // Proper newel feet, slender balusters and warm timber handrails.
  const postKeys=new Set();
  function post(x,y,z) {
    const key=[x,y,z].map(n=>n.toFixed(3)).join(',');if(postKeys.has(key))return;postKeys.add(key);
    B.box(x,y,z,.11,.055,.11,metal);
    B.box(x,y+.055,z,.045,.94,.045,metal);
    B.box(x,y+.93,z,.085,.08,.085,wood);
  }
  function rail(x0,y0,z0,x1,y1,z1) {
    const dx=x1-x0,dz=z1-z0,dy=y1-y0,length=Math.hypot(dx,dy,dz),run=Math.hypot(dx,dz);
    const rotation={rx:-Math.atan2(dy,run),ry:Math.atan2(dx,dz),order:'YXZ'};
    B.box((x0+x1)/2,(y0+y1)/2+.985,(z0+z1)/2,.09,.065,length,wood,rotation);
    B.box((x0+x1)/2,(y0+y1)/2+.45,(z0+z1)/2,.035,.035,length,metal,rotation);
    const n=Math.ceil(run/.75);for(let i=0;i<=n;i++)post(x0+dx*i/n,y0+dy*i/n,z0+dz*i/n);
  }
  for(const x of [-24,-20]) {
    rail(x,0,6,x,0,14);
    obstacles.push({x0:x-.12,x1:x+.12,z0:6,z1:14,level:0});
  }
  rail(-24,0,6,-20,0,6);
  obstacles.push({x0:-24,x1:-20,z0:5.9,z1:6.1,level:0});
  // Offset the two central rails: the old flights duplicated the turn's posts.
  for (let k=0;k<flights;k++) {
    const y=-4*(k+1), end=k%2?14:8, back=k%2?15.80:6.12;
    for(const x of k%2?[-21.90,-20.10]:[-23.90,-22.10])
      rail(x,y+4,22-end,x,y,end);
    if(k+1===flights)continue;
    for(const x of [-23.90,-20.10])rail(x,y,end,x,y,back);
    rail(-23.90,y,back,-20.10,y,back);
    for(const x of [-24,-20])barriers.push({x0:x-.08,x1:x+.08,z0:Math.min(end,back),z1:Math.max(end,back),y0:y,y1:y+1.05});
    barriers.push({x0:-24,x1:-20,z0:back-.05,z1:back+.05,y0:y,y1:y+1.05});
  }
  // Piers end beneath each landing and resume above its timber cap.
  for (let k=1;k<flights;k++) {
    const top=-4*k-.30, bottom=Math.max(r.y,-4*k-8), z=k%2?6.26:15.68;
    for(const x of [-23.78,-20.22]) {
      B.box(x,bottom,z,.18,top-bottom,.18,metal);
      barriers.push({x0:x-.09,x1:x+.09,z0:z-.09,z1:z+.09,y0:bottom,y1:top});
    }
  }
  barriers.push({x0:-24.1,x1:-23.94,z0:6,z1:14,y0:r.y+2,y1:1.05},
    {x0:-20.06,x1:-19.9,z0:6,z1:14,y0:r.y+2,y1:1.05},
    {x0:-24,x1:-20,z0:5.9,z1:6.08,y0:r.y+4,y1:1.05},
    {x0:-22.08,x1:-21.92,z0:8,z1:14,y0:r.y,y1:1});
  // Long, low benches leave all window sightlines and the central floor open.
  for(const [x,z,w,d] of [[-18,-23,9,.7],[20,-23,9,.7],[25,7,.7,8],[-12,12,8,.7]]) {
    B.box(x,r.y+.35,z,w,.12,d,wood);
    for(const side of [-1,1])B.box(x+(w>d?side*(w/2-.5):0),r.y,z+(d>w?side*(d/2-.5):0),.22,.35,.22,metal);
    barriers.push({x0:x-w/2-.1,x1:x+w/2+.1,z0:z-d/2-.1,z1:z+d/2+.1,y0:r.y,y1:r.y+.55});
  }
  for(const [x,z] of [[-20,-20],[23,-20],[-20,10],[23,10],[2,-6]])
    lighting.push({id:'basement-lamp',position:[x,r.y+6,z],power:1.2,radius:16,direction:[0,-1,0]});
  function levels(x,z,out) {
    if(inside(r,x,z))out.push({y:r.y,site:'basement'});
    for(const s of treads)if(x>=s.x0&&x<=s.x1&&z>=s.z0&&z<=s.z1)out.push({y:s.y,site:'basement-stairs',tread:true,route:'basement-stair'});
  }
  function obstructed(x,z,y) {
    if(inside(r,x,z)&&!inside(hole,x,z)&&y<-2&&y+1.8>-2.12)return true;
    const inElevatorEntrance = x > r.x1 - .14 && z > elevatorEntrance.z0 && z < elevatorEntrance.z1 &&
      y >= r.y - .1 && y + 1.8 <= elevatorEntrance.top;
    if(y<-1.9&&y>r.y-.4&&inside(r,x,z,-.3)&&!inside(r,x,z,.13)&&!inElevatorEntrance)return true;
    return barriers.some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&y<b.y1&&y+1.8>b.y0);
  }
  const onStairs=(x,z,y)=>x>hole.x0-.05&&x<hole.x1+.05&&z>hole.z0-.05&&z<r.z1&&y>r.y+.05;
  function floorRoute(ax,az,bx,bz) {
    const valid=(x,z)=>inside(r,x,z,.4)&&!inside(hole,x,z,-.35)&&
      [[0,0],[.32,0],[-.32,0],[0,.32],[0,-.32]].every(([dx,dz])=>!obstructed(x+dx,z+dz,r.y));
    const clear=(x,z,tx,tz)=>{const n=Math.ceil(Math.hypot(tx-x,tz-z)*4);for(let i=0;i<=n;i++)if(!valid(x+(tx-x)*i/(n||1),z+(tz-z)*i/(n||1)))return false;return true;};
    if(clear(ax,az,bx,bz))return [{x:bx,y:r.y,z:bz}];
    const nx=54,nz=43,pos=k=>({x:-24.5+k%nx,y:r.y,z:-26.5+Math.floor(k/nx)});
    const nearest=(x,z)=>{let best=-1,d=Infinity;for(let k=0;k<nx*nz;k++){const p=pos(k),q=(p.x-x)**2+(p.z-z)**2;if(q<d&&valid(p.x,p.z)&&clear(x,z,p.x,p.z)){best=k;d=q;}}return best;};
    const start=nearest(ax,az),end=nearest(bx,bz);if(start<0||end<0)return [];
    const parents=new Int32Array(nx*nz).fill(-2),queue=[start];parents[start]=-1;
    for(let i=0;i<queue.length&&parents[end]===-2;i++)for(const n of [queue[i]-1,queue[i]+1,queue[i]-nx,queue[i]+nx]) {
      const k=queue[i];if(n<0||n>=nx*nz||Math.abs(n%nx-k%nx)>1||parents[n]!==-2)continue;
      const p=pos(n),a=pos(k);if(valid(p.x,p.z)&&clear(a.x,a.z,p.x,p.z)){parents[n]=k;queue.push(n);}
    }
    if(parents[end]===-2)return [];
    const path=[];for(let k=end;k!==-1;k=parents[k])path.unshift(pos(k));
    path.push({x:bx,y:r.y,z:bz});
    const out=[];let x=ax,z=az,index=0;
    while(index<path.length){let j=path.length-1;while(j>index&&!clear(x,z,path[j].x,path[j].z))j--;out.push(path[j]);x=path[j].x;z=path[j].z;index=j+1;}
    return out;
  }
  function route(ax,ay,az,bx,by,bz) {
    const nearest=(x,y,z)=>{let best=0,d=Infinity;points.forEach((p,i)=>{const q=(p.x-x)**2+(p.z-z)**2+4*(p.y-y)**2;if(q<d){best=i;d=q;}});return best;};
    const from=ay>-.05?0:onStairs(ax,az,ay)?nearest(ax,ay,az):points.length-1;
    const to=by>-.05?0:onStairs(bx,bz,by)?nearest(bx,by,bz):points.length-1;
    if(from===points.length-1&&to===from)return floorRoute(ax,az,bx,bz);
    const path=from===to?[]:points.slice(Math.min(from,to),Math.max(from,to)+1);
    if(from>to)path.reverse();
    const result=path.map(p=>({...p,route:'basement-stair'}));
    // Clear the lower stair mouth before crossing the room. A diagonal from
    // the landing would otherwise step back onto the neighbouring flight.
    const approach={x:-18.8,y:r.y,z:15};
    if(from===points.length-1&&to!==from)result.unshift(...floorRoute(ax,az,approach.x,approach.z));
    if(to===points.length-1&&from!==to)result.push(approach);
    if(to===points.length-1)result.push(...floorRoute(approach.x,approach.z,bx,bz));
    else if(by<-.05)result.push({x:bx,y:by,z:bz});
    return result;
  }
  // The stair shells and ceiling are meshes below the voxel grid. Give the
  // orbit camera the full depth of each soffit, without changing click targets.
  const viewRay = new THREE.Ray();
  const steps = treads.map(s => {
    const box = s.box.clone();
    box.min.y = s.y - .32;
    return box;
  });
  const stairBounds = new THREE.Box3();
  for (const box of steps) stairBounds.union(box);
  const roomBounds = new THREE.Box3(
    new THREE.Vector3(r.x0, r.y, r.z0), new THREE.Vector3(r.x1, r.ceiling - .12, r.z1));
  function viewBlock(origin, dir, far) {
    if (origin.y >= 0 || origin.y < r.y || !inside(r,origin.x,origin.z)) return Infinity;
    viewRay.set(origin,dir);
    let distance = Infinity;
    // Crossing a window would also switch the camera into the ocean filter.
    // Only the stair opening leads out of the room through the ceiling.
    if (roomBounds.containsPoint(origin) && viewRay.intersectBox(roomBounds,hit) &&
        !(hit.y > roomBounds.max.y - .001 && inside(hole,hit.x,hit.z,.06)))
      distance = hit.distanceTo(origin);
    if (stairBounds.distanceToPoint(origin) <= far && viewRay.intersectsBox(stairBounds)) {
      for (const box of steps)
        if (viewRay.intersectBox(box,hit)) distance = Math.min(distance,hit.distanceTo(origin));
    }
    return distance;
  }
  return {foot,exit,glazing,points,room:r,route,levels,obstructed,viewBlock,
    dryContains(x,y,z){return inside(r,x,z)&&y>=r.y-.4&&y<2;},
    collides(x,y,z){return obstructed(x,z,y)||inside(r,x,z)&&y<r.y&&y+1.8>r.y-.3;},
    pick(ray){
      if(ray.direction.y>=0)return null;
      let best=null;
      const t=(r.y-ray.origin.y)/ray.direction.y;
      if(t>=0){ray.at(t,hit);if(inside(r,hit.x,hit.z))best={t,point:hit.clone(),site:'basement'};}
      for(const s of treads)if(ray.intersectBox(s.box,hit)){const t=hit.distanceTo(ray.origin);if(!best||t<best.t)best={t,point:new THREE.Vector3(hit.x,s.y,hit.z),site:'basement-stairs'};}
      return best;
    },
    installView(stage,player,coast){
      // Reuse the sea shader's world coordinates and preserve the tunnel mask.
      const m=coast.sea.material,compile=m.onBeforeCompile,key=m.customProgramCacheKey();
      m.onBeforeCompile=function(shader,renderer){compile.call(this,shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(vOceanXZ.x>-24.&&vOceanXZ.x<-20.&&vOceanXZ.y>6.&&vOceanXZ.y<14.)discard;');};
      m.customProgramCacheKey=()=>key+'-basement';m.needsUpdate=true;
      const scene=stage.scene,before=scene.onBeforeRender,after=scene.onAfterRender,water=new THREE.Color(0x285d6a),fog=new THREE.Color();
      const state={},bounce=new THREE.Color(0xa3c5cc),groundColor=new THREE.Color();let saved=null;
      scene.onBeforeRender=function(renderer,current,camera){before?.call(this,renderer,current,camera);
        if(camera!==stage.camera||!inside(r,player.pos.x,player.pos.z)||player.y> -2||camera.position.y> -1)return;
        saved=state;saved.background=scene.background;saved.near=scene.fog.near;saved.far=scene.fog.far;saved.sky=stage.sky.visible;saved.hemi=stage.hemi.intensity;fog.copy(scene.fog.color);
        scene.background=water;scene.fog.color.copy(water);scene.fog.near=22;scene.fog.far=100;stage.sky.visible=false;const depth=THREE.MathUtils.smoothstep(-camera.position.y,1,5);
        groundColor.copy(stage.hemi.groundColor);
        stage.hemi.groundColor.lerp(bounce,.8*depth);
        stage.hemi.intensity=THREE.MathUtils.lerp(saved.hemi,Math.max(saved.hemi,1.55),depth);
      };
      scene.onAfterRender=function(renderer,current,camera){if(saved&&camera===stage.camera){scene.background=saved.background;scene.fog.color.copy(fog);scene.fog.near=saved.near;scene.fog.far=saved.far;stage.sky.visible=saved.sky;stage.hemi.intensity=saved.hemi;stage.hemi.groundColor.copy(groundColor);saved=null;}after?.call(this,renderer,current,camera);};
    },
  };
}
