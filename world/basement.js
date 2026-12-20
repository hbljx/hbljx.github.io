import * as THREE from 'three';
import { BODY_HEIGHT, BODY_RADIUS, overlapsRect } from '@engine/world/actor-collision.js';
import { BASEMENT, BASEMENT_SWIM_EXIT, HOUSE_ELEVATOR, ISLAND } from './layout.js';
import { addBasementDivePrep } from './basement-dive-prep.js';
import { addBasementObservation } from './basement-observation.js';
import { addBasementWhale } from './basement-whale.js';

export { BASEMENT };
const stair = { x0: -25, x1: -21, topZ: 12, run: .25, flightSteps: 48, landing: 2 };
const flightRun = stair.run * stair.flightSteps;
const riser = -BASEMENT.y / (2 * stair.flightSteps);
const middleZ = stair.topZ - flightRun, lowerZ = middleZ - stair.landing;
const endZ = lowerZ - flightRun;
// Keep the opening long enough to give the avatar headroom under the slab.
const hole = { x0: stair.x0, x1: stair.x1, z0: 5, z1: stair.topZ };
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
  const stairX = (stair.x0 + stair.x1) / 2;
  const foot = { x: stairX, y: 0, z: stair.topZ + 1.5 };
  const exit = { x: stairX, y: r.y, z: endZ - 1.25 };
  const points = [foot], treads = [], barriers = [], hit = new THREE.Vector3();
  // Finish the exposed underside of the shore slab, following its actual
  // outline rather than leaving isolated dirt faces suspended above the sea.
  const slabs=[], runs=new Map();
  for(let z=ISLAND.z0;z<ISLAND.z1;z++) {
    let start=null;
    for(let x=ISLAND.x0;x<=ISLAND.x1;x++) {
      // Leave deeper columns (pool walls) to the voxel mesh. A finish inside
      // those walls would also cover their exposed vertical faces.
      const solid=x<ISLAND.x1&&grid.type(x,-2,z)&&!grid.type(x,-3,z)&&!inside(r,x+.5,z+.5);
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
  // Voxel terrain omits submerged bottom faces. Finish the ceiling around
  // the opening using the same bounds as the excavation.
  for (const [x0, x1, z0, z1] of [
    [r.x0, hole.x0, r.z0, r.z1], [hole.x0, hole.x1, r.z0, hole.z0],
    [hole.x0, hole.x1, hole.z1, r.z1], [hole.x1, r.x1, r.z0, r.z1],
  ]) {
    if (x1 > x0 && z1 > z0) {
      B.box((x0 + x1) / 2, r.ceiling - .12, (z0 + z1) / 2, x1 - x0, .12, z1 - z0, { tex: 'plaster', tint: 0xc9d8d5 });
    }
  }
  const openingDepth = hole.z1 - hole.z0, openingCenterZ = (hole.z0 + hole.z1) / 2;
  for (const x of [hole.x0 + .0225, hole.x1 - .0225]) {
    B.box(x, r.ceiling - .08, openingCenterZ, .04, -r.ceiling + .08, openingDepth - .06, stone);
    B.box(x, -.10, openingCenterZ, .075, .075, openingDepth - .06, wood);
  }
  B.box(stairX, r.ceiling - .08, hole.z0 + .0225, hole.x1 - hole.x0 - .08, -r.ceiling + .08, .04, stone);
  B.box(stairX, -.10, hole.z0 + .06, hole.x1 - hole.x0 - .16, .075, .08, wood);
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
    const length=Math.hypot(bx-ax,bz-az), n=Math.ceil(length/6), span=length/n;
    const dx=(bx-ax)/length, dz=(bz-az)/length;
    // Stop at the inside faces of the terminal posts and the soffit. The
    // entrance beams and hatch trim overlap the backs of these posts.
    const upper = r.ceiling - .12, lower = bottom + .22;
    const x0=ax+dx*.12, z0=az+dz*.12, x1=bx-dx*.12, z1=bz-dz*.12;
    vertices.push(x0,lower,z0, x1,lower,z1, x1,upper,z1, x0,lower,z0, x1,upper,z1, x0,upper,z0);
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
  // The south jamb is the corner post. There is only 8 cm between the
  // opening and the corner, too little for another 24 cm post and a beam.
  wall(r.x1,elevatorEntrance.z0,r.x1,r.z1,elevatorEntrance.top);
  const swimExit = BASEMENT_SWIM_EXIT;
  wall(r.x1,r.z1,swimExit.x1,r.z1);
  wall(swimExit.x1,r.z1,swimExit.x0,r.z1,swimExit.top);
  wall(swimExit.x0,r.z1,r.x0,r.z1);
  wall(r.x0,r.z1,r.x0,r.z0);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  const material=new THREE.MeshPhongMaterial({color:0xb9e6e5,shininess:90,specular:0xbde8e4,transparent:true,opacity:.13,depthWrite:false,side:THREE.DoubleSide});
  material.forceSinglePass=true;
  const glazing=new THREE.Mesh(geometry,material);glazing.name='basement-four-glass-walls';glazing.renderOrder=3;planes.push(glazing);
  const stairStone=new THREE.MeshPhongMaterial({color:0x839b99,shininess:12,specular:0x283b3b});
  // Two flights share the same heading. A level landing breaks the descent
  // halfway and the basement opens straight ahead at the bottom.
  function tread(z0, z1, y, landing = false) {
    const width = stair.x1 - stair.x0;
    if (y > r.y + .001) B.box(stairX, y - .045, (z0 + z1) / 2, width - .12, .045, z1 - z0 - .006, wood, { tag: 'walkable' });
    if (landing) B.box(stairX, y - .30, (z0 + z1) / 2, width - .04, .255, z1 - z0 - .008, stone, { tag: 'walkable' });
    treads.push({
      y, box: new THREE.Box3(
        new THREE.Vector3(stair.x0, y - .12, z0),
        new THREE.Vector3(stair.x1, y, z1),
      ),
    });
    points.push({ x: stairX, y, z: (z0 + z1) / 2 });
  }
  function flight(startZ, startY) {
    const end = startZ - flightRun, bottom = startY - stair.flightSteps * riser;
    const shape = new THREE.Shape();
    // Set the nosing insets on the outline before triangulating. Clamping
    // vertices after extrusion folded the first side triangles over each other.
    const first = -startZ + .018, last = -end - .008;
    shape.moveTo(first, startY - .045);
    for (let i = 0; i < stair.flightSteps; i++) {
      const z = startZ - i * stair.run, nextZ = z - stair.run, y = startY - (i + 1) * riser;
      shape.lineTo(Math.max(first, -z), y - .045);
      shape.lineTo(Math.min(last, -nextZ), y - .045);
      tread(nextZ, z, y);
      if (i % 3 === 0) B.box(stairX, y + .006, z - .024, stair.x1 - stair.x0 - .55, .013, .015, glow, { tag: 'walkable' });
    }
    shape.lineTo(last, bottom - .32);
    shape.lineTo(first, startY - .32);
    shape.closePath();
    const solid = new THREE.ExtrudeGeometry(shape, { depth: stair.x1 - stair.x0 - .04, bevelEnabled: false });
    const body = new THREE.Mesh(solid, stairStone);
    body.rotation.y = Math.PI / 2;
    body.position.x = stair.x0 + .02;
    body.name = 'basement-solid-stair-flight';
    body.castShadow = true;
    body.receiveShadow = true;
    planes.push(body);
  }
  const middleY = -stair.flightSteps * riser;
  flight(stair.topZ, 0);
  tread(lowerZ, middleZ, middleY, true);
  flight(lowerZ, middleY);
  points.push(exit);
  const treadAt = z => {
    if (z > stair.topZ || z < endZ) return null;
    if (z > middleZ) return treads[Math.floor((stair.topZ - z) / stair.run)];
    if (z >= lowerZ) return treads[stair.flightSteps];
    return treads[stair.flightSteps + 1 + Math.min(stair.flightSteps - 1, Math.floor((lowerZ - z) / stair.run))];
  };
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
  function rim(x0, z0, x1, z1) {
    rail(x0, 0, z0, x1, 0, z1);
    const edge = { x0: Math.min(x0, x1) - .07, x1: Math.max(x0, x1) + .07,
      z0: Math.min(z0, z1) - .07, z1: Math.max(z0, z1) + .07 };
    obstacles.push({ ...edge, level: 0 });
    barriers.push({ ...edge, y0: 0, y1: 1.05 });
  }
  for (const x of [hole.x0, hole.x1]) rim(x, hole.z0, x, hole.z1);
  rim(hole.x0, hole.z0, hole.x1, hole.z0);
  const handrails = [stair.x0 + .16, stair.x1 - .16];
  for (const x of handrails) {
    rail(x, 0, stair.topZ, x, middleY, middleZ);
    rail(x, middleY, middleZ, x, middleY, lowerZ);
    rail(x, middleY, lowerZ, x, r.y, endZ);
  }
  // Long, low benches leave window sightlines and the floor under the whale open.
  for(const [x,z,w,d] of [[-18,-23,9,.7],[20,-23,9,.7],[25,7,.7,8],[-12,12,8,.7]]) {
    B.box(x,r.y+.35,z,w,.12,d,wood);
    for(const side of [-1,1])B.box(x+(w>d?side*(w/2-.5):0),r.y,z+(d>w?side*(d/2-.5):0),.22,.35,.22,metal);
    barriers.push({x0:x-w/2-.1,x1:x+w/2+.1,z0:z-d/2-.1,z1:z+d/2+.1,y0:r.y,y1:r.y+.55});
  }
  for(const [x,z] of [[-20,-20],[23,-20],[-20,10],[23,10],[2,-6]])
    lighting.push({id:'basement-lamp',position:[x,r.y+6,z],power:1.2,radius:16,direction:[0,-1,0]});
  addBasementWhale(B, r);
  addBasementObservation(B, r, barriers, lighting);
  addBasementDivePrep(B, r, swimExit, barriers);
  const onRun = x => x >= stair.x0 && x <= stair.x1;
  function levels(x, z, out) {
    if (inside(r, x, z)) out.push({ y: r.y, site: 'basement' });
    const step = onRun(x) && treadAt(z);
    if (step) out.push({ y: step.y, site: 'basement-stairs', tread: true, route: 'basement-stair' });
  }
  function obstructed(x,z,y,radius=0) {
    const head = y + BODY_HEIGHT;
    if(inside(r,x,z,-radius)&&!inside(hole,x,z,radius)&&y<-2&&head>-2.12)return true;
    const inElevatorEntrance = x > r.x1 - .14 - radius && z > elevatorEntrance.z0 + radius && z < elevatorEntrance.z1 - radius &&
      y >= r.y - .1 && head <= elevatorEntrance.top;
    const inSwimEntrance = z > r.z1 - .14 - radius && x > swimExit.x0 + radius && x < swimExit.x1 - radius &&
      y >= r.y - .1 && head <= swimExit.top;
    if(y<-1.9&&y>r.y-.4&&inside(r,x,z,-.3-radius)&&!inside(r,x,z,.13+radius)&&!inElevatorEntrance&&!inSwimEntrance)return true;
    const step = onRun(x) && treadAt(z);
    if (step && y < step.y - .02 && head > step.y - .32) return true;
    if (step && y < step.y + 1.05 && head > step.y - .12 &&
        handrails.some(edge => Math.abs(x - edge) < .07 + radius)) return true;
    return barriers.some(b=>y<b.y1 && head>b.y0 && (radius
      ? overlapsRect(x,z,b.x0,b.x1,b.z0,b.z1,radius)
      : x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1));
  }
  const onStairs = (x, z, y) => {
    const step = onRun(x) && treadAt(z);
    return step && y > r.y + .05 && Math.abs(step.y - y) < .7;
  };
  function floorRoute(ax,az,bx,bz) {
    const valid = (x, z) => inside(r, x, z, .4) &&
      [[0, 0], [.32, 0], [-.32, 0], [0, .32], [0, -.32]].every(([dx, dz]) => !obstructed(x + dx, z + dz, r.y));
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
    if (from === points.length - 1) result.unshift(...floorRoute(ax, az, exit.x, exit.z));
    if (to === points.length - 1) result.push(...floorRoute(exit.x, exit.z, bx, bz));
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
    collides(x,y,z){return obstructed(x,z,y,BODY_RADIUS)||inside(r,x,z,-BODY_RADIUS)&&y<r.y&&y+BODY_HEIGHT>r.y-.3;},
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
      const mask = 'if(vOceanXZ.x>' + hole.x0.toFixed(1) + '&&vOceanXZ.x<' + hole.x1.toFixed(1) +
        '&&vOceanXZ.y>' + hole.z0.toFixed(1) + '&&vOceanXZ.y<' + hole.z1.toFixed(1) + ')discard;';
      m.onBeforeCompile = function(shader, renderer) {
        compile.call(this, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n' + mask);
      };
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
