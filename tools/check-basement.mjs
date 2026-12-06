import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:1280,height:800}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('li-home-guide-seen','1'));
  await page.goto((process.argv[2] || 'http://127.0.0.1:5585/')+'?view=3d');
  await page.waitForFunction(()=>window.__home || window.__homeStartupError,null,{timeout:90000});

  const layout = await page.evaluate(async()=>{
    if (window.__homeStartupError) throw Error(window.__homeStartupError);
    const THREE = await import('three');
    const {world,nav,rig} = __home;
    rig.skipIntro();
    const b = world.basement;
    const stairs = b.points.slice(1);
    const risers = stairs.map((p,i)=>b.points[i].y-p.y).filter(d=>Math.abs(d)>.001);
    const landings = stairs.filter((p,i)=>p.y===b.points[i].y && p.y<0 && p.y>b.room.y);
    const pick = b.pick(new THREE.Ray(new THREE.Vector3(0,b.room.y+1,0),new THREE.Vector3(0,-1,0)));
    return {
      floor:b.room.y, ceiling:b.room.ceiling, entry:nav.canStand(b.foot.x,b.foot.z),
      // The camera must stop at the south window.
      windowDistance:b.viewBlock(new THREE.Vector3(-23,-6.75,15),new THREE.Vector3(0,0,1),8),
      stops:world.elevator.stops.map(s=>[s.y,s.landing.y]), pickedY:pick?.point.y,
      blocked:stairs.filter(p=>!world.ground.canStand(p.x,p.z,p.y)),
      landings:[...new Set(landings.map(p=>p.y))], steps:risers.length,
      straight:stairs.every((p,i)=>p.x===b.foot.x && p.z<b.points[i].z),
      clearApproach:[13.4, 14.1, 15.2].every(z =>
        Array.from({length:22},(_,i)=>b.foot.x+i*.25).every(x=>nav.canStand(x,z))),
      uneven:risers.some(d=>Math.abs(d-1/6)>.001)
    };
  });
  console.log(layout);
  assert.equal(layout.floor,-16);
  assert.equal(layout.ceiling,-2);
  assert.equal(layout.pickedY,layout.floor);
  assert.equal(layout.windowDistance,1);
  assert.deepEqual(layout.stops,[[-16,-16],[0,0],[6,6],[11,11]]);
  assert.ok(layout.entry);
  assert.deepEqual(layout.blocked,[]);
  assert.deepEqual(layout.landings,[-8]);
  assert.ok(layout.straight && layout.clearApproach);
  assert.equal(layout.steps,96);
  assert.equal(layout.uneven,false);

  async function walk(down) {
    const result = await page.evaluate(down=>{
      const {player,navigate,world} = __home;
      const b = world.basement;
      if (down && !player.restore(-17.75,0,13.5,0)) throw Error('Cannot stand in the gym aisle');
      const goal = down ? {x:-18,y:b.room.y,z:9} : b.foot;
      const accepted = navigate(goal.x,goal.z,goal.y);
      let jump = 0, wet = false;
      for (let i=0; i<2000; i++) {
        const previous = player.y;
        player.update(1/60,{x:0,z:0},0);
        jump = Math.max(jump,Math.abs(player.y-previous));
        wet ||= player.swimming;
      }
      return {accepted,jump,wet,y:player.y,island:player.island,
        error:Math.hypot(player.pos.x-goal.x,player.pos.z-goal.z),remaining:player.path?.slice(0,3)};
    },down);
    console.log(down?'down':'up',result);
    assert.ok(result.accepted && !result.wet && result.jump<.6 && result.error<.15);
    assert.ok(Math.abs(result.y-(down?layout.floor:0))<.01);
    assert.equal(result.island,down?'basement':null);
  }

  mkdirSync('tools/.check',{recursive:true});
  async function capture(name,eye,aim) {
    await page.evaluate(({eye,aim})=>{
      const {rig,player,world,stage} = __home;
      // Orbit a tall window from below without snapping to a top-down angle.
      rig.showcase(eye,aim,{interactive:true});
      rig.update(1,player);
      rig.orbit(4,0);
      rig.update(1,player);
      if (Math.abs(stage.camera.position.y-eye[1])>.01) throw Error('Horizontal orbit changed elevation');
      rig.showcase(eye,aim);
      rig.update(1,player);
      world.oceanLife.update(0,null,stage.camera);
      stage.renderer.render(stage.scene,stage.camera);
    },{eye,aim});
    await page.waitForTimeout(1200);
    await page.screenshot({path:'tools/.check/basement-'+name+'.png'});
  }
  const y = layout.floor;
  const manual = await page.evaluate(() => {
    const {player,world} = __home, b = world.basement;
    const tick = (x, z, n) => { for (let i=0;i<n;i++) player.update(1/60,{x,z},0); };
    const snapshot = () => ({x:player.pos.x,y:player.y,z:player.pos.z,site:player.island});
    if (!player.restore(-17.75,0,b.foot.z,0)) throw Error('Cannot stand in the gym aisle');
    tick(-1,0,90);
    const entry = snapshot();
    tick(0,-1,500);
    const down = snapshot();
    tick(0,1,500);
    return {entry,down,up:snapshot()};
  });
  console.log({manual});
  assert.ok(Math.abs(manual.entry.x+23)<.35);
  assert.ok(Math.abs(manual.down.y-y)<.01);
  assert.equal(manual.down.site,'basement');
  assert.ok(Math.abs(manual.up.y)<.01);
  assert.equal(manual.up.site,null);
  await walk(true);
  await capture('west',[-17,y+2.5,-9],[-33,y+5,-9]);
  await walk(false);
  await capture('entry',[-17,6,19],[-23,-1,9]);
  await page.evaluate(()=>{
    const {player,world} = __home, r = world.basement.room;
    for (const [x,z,dx,dz] of [[-24,0,-1,0],[28,0,1,0],[0,-26,0,-1],[0,15,0,1]]) {
      if (!player.restore(x,r.y,z,0)) throw Error('Cannot stand near glass');
      for (let i=0;i<150;i++) player.update(1/60,{x:dx,z:dz},0);
      if (player.pos.x<=r.x0 || player.pos.x>=r.x1 || player.pos.z<=r.z0 || player.pos.z>=r.z1 || player.swimming)
        throw Error('Glass wall leaked');
    }
    player.restore(-18,r.y,9,0);
  });
  await page.setViewportSize({width:390,height:844});
  await capture('phone',[-21,y+2,-9],[-33,y+5,-9]);
  assert.deepEqual(errors,[]);
  console.log('PASS basement heights, clear gym approach, straight staircase, manual and guided walking, dry glazing');
} finally {await browser.close();}
