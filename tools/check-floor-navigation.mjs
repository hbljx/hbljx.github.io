import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:1280,height:800}});
  await page.addInitScript(()=>localStorage.setItem('li-home-guide-seen','1'));
  await page.goto((process.argv[2] || 'http://127.0.0.1:5585/')+'?view=3d&debug');
  await page.waitForFunction(()=>window.__home,null,{timeout:120000});
  const result = await page.evaluate(async()=>{
    const h=__home,p=h.player,empty={x:0,z:0}, tick=(input,n=60)=>{for(let i=0;i<n;i++)p.update(1/60,input,0);};
    const b=h.world.basement.room;
    if (!p.restore(-10,b.y,0,0)) throw Error('Cannot stand on basement floor');
    p.toggleFly();tick(empty);
    const takeoff=p.y;tick({...empty,up:true},30);const rise=p.y;
    tick({...empty,up:true},180);const ceiling=p.y;
    tick({...empty,down:true},180);const landing={y:p.y,mode:p.mode};
    // Only the player and doors tick here. Keep frozen pets and residents off the path.
    const family=h.extras.household;
    const positions=[...[family.woman,...family.parents.actors].map(a=>a.pos),...h.pets.map(a=>a.position)];
    const savedX=positions.map(pos=>pos.x);
    let room,entrance;
    try {
      positions.forEach((pos,i)=>{pos.x=1e4+i*2;});
      p.restore(.5,0,10,0);const walk=h.navigate(.5,12,0);tick(empty,150);
      room={walk,z:p.pos.z,mode:p.mode};
      p.restore(.5,0,15,0);const doors=h.world.animated.doors;
      if(doors.states.find(d=>d.id==='front-left').open)doors.interact(p,h.nav);
      doors.update(.6,h.nav,[]);
      p.restore(.5,0,11,0);
      // Beyond the front leaves, with clearance from the outer airlock at z=19.43.
      const porchZ=18.25;
      const closed=doors.states.filter(d=>d.id.startsWith('front-')).every(d=>d.blocking);
      const doorway=h.navigate(.5,porchZ,0);
      for(let i=0;i<400;i++){doors.update(1/60,h.nav,[p]);p.update(1/60,empty,0);}
      entrance={closed,accepted:doorway,z:p.pos.z,goal:porchZ,mode:p.mode};
    } finally {
      positions.forEach((pos,i)=>{pos.x=savedX[i];});
    }
    // Hidden upper glass must not intercept a ground pick.
    const THREE=await import('three');
    const ray=new THREE.Ray(new THREE.Vector3(0,25,0),new THREE.Vector3(0,-1,0));
    const picked=h.world.ground.pick(ray,hit=>!['roof','tea-roof'].includes(hit.site));
    return {floor:b.y,slab:b.ceiling,takeoff,rise,ceiling,landing,room,entrance,picked:picked?.site};
  });
  console.log(result);
  assert.equal(result.floor,-16);
  assert.equal(result.takeoff,result.floor);
  assert.ok(result.rise>result.floor&&result.rise<result.ceiling);
  // Cross the old floor freely and stop just below the slab with headroom.
  assert.ok(result.ceiling>result.slab-2.3&&result.ceiling<result.slab-1.7);
  assert.equal(result.landing.mode,'ground');assert.equal(result.landing.y,result.floor);
  assert.ok(result.room.walk&&result.room.z>11.5&&result.room.mode==='ground');
  assert.ok(result.entrance.closed&&result.entrance.accepted&&result.entrance.mode==='ground');
  assert.ok(Math.abs(result.entrance.z-result.entrance.goal)<.2);
  await page.evaluate(()=>{
    __home.player.restore(.5,0,10,0);__home.rig.skipIntro();
    // skipIntro starts the last part of the camera swoop. Finish it before
    // aiming: a click during the intro is intentionally consumed by the rig.
    __home.rig.update(2,__home.player);
    if (__home.rig.introActive) throw Error('Camera intro did not finish');
    __home.rig.showcase([.5,2,9],[.5,0,12]);
    __home.rig.update(1,__home.player);
    __home.stage.camera.updateMatrixWorld();
  });
  const target=await page.evaluate(async()=>{
    const THREE=await import('three');
    const point=new THREE.Vector3(.5,.01,12).project(__home.stage.camera);
    return {x:(point.x+1)*innerWidth/2,y:(1-point.y)*innerHeight/2};
  });
  await page.mouse.click(target.x,target.y);
  const clicked=await page.evaluate(()=>({mode:__home.player.mode,path:__home.player.path,open:document.querySelector('#panel')?.open}));
  console.log({clicked});
  assert.equal(clicked.mode,'ground');assert.ok(clicked.path?.length);assert.ok(!clicked.open);
  console.log('PASS basement takeoff, ceiling, landing; room and closed-door walking; filtered floor picking');
} finally {await browser.close();}
