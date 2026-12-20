// Exercise the production controllers, with fixed time steps and no rendering
// between steps. Pass a local server URL or use the one written by serve.py.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { worldPage } from './world-page.mjs';

const address = process.argv[2] || readFileSync(new URL('./.serve-url', import.meta.url), 'utf8').trim();
const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({channel:'msedge', args})
  .catch(() => chromium.launch({channel:'chrome', args})).catch(() => chromium.launch({args}));
try {
  const page = await browser.newPage({viewport:{width:960,height:640}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('li-home-guide-seen','1'));
  await page.goto(worldPage(address));
  await page.waitForFunction(() => window.__home || window.__homeStartupError, null, {timeout:120000});
  const results = await page.evaluate(async () => {
    if (window.__homeStartupError) throw Error(window.__homeStartupError);
    const { floorAt, STATIONS } = await import('@world/layout.js');
    const {player:p, world:w, extras, rig, nav, pets} = window.__home;
    const {doors, musicPerformer} = w.animated, {household, airlock} = extras;
    const failures = [];
    let checks = 0;
    const check = (name, ok) => {
      checks++;
      if (!ok) failures.push({name, x:p.pos.x, y:p.y, z:p.pos.z, mode:p.mode, next:p.path?.[0]});
    };
    rig.skipIntro(); rig.update(10,p);
    household.routine.pause();
    // Isolate scenery tests from the randomly chosen activities of the family.
    const others = [household.woman,...household.parents.actors].map(a=>a.pos).concat(pets.map(a=>a.position));
    others.forEach((position,i)=>{position.x=1000+i*2;});
    function tick(input, count, dt=1/30) {
      for (let i=0; i<count; i++) p.update(dt,{x:0,z:0,...input},0);
    }
    function reset(x,y,z,fly=true){
      p.restore(.5,0,5.8,0);
      p.anchor(x,y,z,0);
      if (fly) p.startFlying();
    }
    // Check both that the character advances and that the obstacle stops it.
    // A large single frame should not skip glass, a column or a narrow prop.
    for (const dt of [1/60,.05,.45]) {
      for (const [name,x,y,z,dx,dz,min,max] of [
        ['sofa',1.5,0,-3,1,0,.4,.56], ['column',-5,1,11,1,0,1.1,1.4],
        ['loft window',-5,6,-8.5,1,0,1.1,1.49], ['basement glass',-23,-16,-3,-1,0,1.2,1.45],
        ['bridge glazing',24,6,90,1,0,4.1,4.48], ['tunnel wall',40,0,-6.5,0,-1,4.6,4.9],
        ['piano',22,.1,7,1,0,1,1.21], ['parked car',15.5,0,-4.2,0,-1,.5,.75],
        ['tea chair',-16,11,-1.5,1,0,1.1,1.46], ['sailboat',-42,11,7,0,-1,.85,1.26],
      ]) {
        reset(x,y,z);
        tick({x:dx,z:dz,run:true},Math.ceil(1/dt),dt);
        const distance=(p.pos.x-x)*dx+(p.pos.z-z)*dz;
        check(name+' at dt='+dt, distance>=min && distance<=max);
      }
    }
    reset(5,0,-24,false);tick({z:-1,run:true},35);
    check('cinema screen',p.pos.z<-25 && p.pos.z>=-25.6);
    for (const [name,x,y,z,tx,ty,tz] of [
      ['wall',-22,0,1,-15,0,1],['sofa',1.5,0,-3,7,0,-3],
      ['roof',0,0,1,0,11,1],['basement',-18,-16,0,-31,-16,0],
    ]) {
      reset(x,y,z,false);
      const anchor={x:tx,y:ty,z:tz};
      p.zipTo({...anchor,anchor});tick({},14,.1);
      const distance=Math.hypot(p.pos.x-x,p.y-y,p.pos.z-z);
      check('web stops at '+name,p.flying && distance>.25 && distance<Math.hypot(tx-x,ty-y,tz-z)-1);
    }
    for(const height of [1,2]){
      p.restore(-24,0,1,0);
      p.zipTo({x:-21.7,y:0,z:1,anchor:{x:-21,y:height,z:1},normal:[-1,0,0]});
      tick({},32,.05);
      check('web lands outside wall at '+height,p.mode==='ground'&&Math.abs(p.pos.x+21.7)<.01&&Math.abs(p.y)<.01);
    }
    reset(.5,0,14,false);
    doors.update(1,nav,[p]);
    p.anchor(.5,0,16.3,0);
    doors.interact(p,nav);doors.update(1,nav,[p]);
    check('door holds on an occupied threshold',!doors.collides(.5,0,16.3));
    p.anchor(.5,0,15.2,0);doors.update(1,nav,[p]);
    check('door closes once clear',doors.collides(.5,0,16.3));
    doors.interact(p,nav);doors.update(1,nav,[p]);
    check('open door clears passage but retains leaf',!doors.collides(.5,0,16.3)&&doors.collides(-2,0,17.6));
    // Exercise the night-time configuration regardless of the local clock.
    p.restore(-5,5.5,-3.2,0);doors.update(1,nav,[p]);
    if(!doors.collides(-5,6,-3.88)){doors.interact(p,nav);doors.update(1,nav,[p]);}
    p.restore(.5,0,5.8,0);doors.update(1,nav,[p]);
    check('closed landing door blocks bodies',doors.collides(-5,6,-3.88));
    const planned=p.goTo(-5,-5);
    check('route plans across floors without opening door',planned&&doors.collides(-5,6,-3.88));
    finish('landing door opens on approach',-5,6,-5);
    for (let i=0;i<24;i++) {
      const z=4-(i+.5)/3, floor=floorAt(-5,z);
      p.restore(-5,floor,z,0);p.jump();tick({},8);
      const jumped=p.y>floor+.5;
      tick({},35);
      check('stair '+(i+1),jumped&&p.mode==='ground'&&Math.abs(p.y-floor)<.01);
      // Start one short frame from the riser. The first horizontal step
      // must wait for lift-off, then forward movement should resume.
      const edge=4-(i+1)/3+.02;
      p.restore(-5,floorAt(-5,edge),edge,0);p.jump();
      let clear=true;
      for(let j=0;j<6;j++){
        tick({z:-1,run:true},1,.05);
        clear&&=p.y+.001>=floorAt(p.pos.x,p.pos.z);
      }
      tick({},45);
      check('running jump on stair '+(i+1),clear&&p.pos.z<edge-.03&&p.mode==='ground'&&
        Math.abs(p.y-floorAt(p.pos.x,p.pos.z))<.01);
    }
    function finish(name,x,y,z){
      for(let i=0;i<2700&&p.travelling;i++){doors.update(1/30,nav,[p]);tick({},1);}
      check(name,!p.travelling&&p.mode==='ground'&&Math.hypot(p.pos.x-x,p.y-y,p.pos.z-z)<.16);
    }
    for(const station of STATIONS.filter(s=>['library','bath','works','writing','about','court','lab','coffee'].includes(s.id))){
      p.restore(.5,0,5.8,0);p.goTo(...station.at);
      finish(station.id,station.at[0],station.floor??0,station.at[1]);
    }
    for(const site of [w.thirdFloor,w.basement]){
      for(const [a,b] of [[site.foot,site.exit],[site.exit,site.foot]]){
        p.restore(a.x,a.y,a.z,0);p.follow(site.route(a.x,a.y,a.z,b.x,b.y,b.z));
        finish('stair link to '+b.y,b.x,b.y,b.z);
      }
    }
    for (const [name,from,to] of [
      ['gallery',[29.1,6,14.5],[-4,6,-6.3]], ['bridge',[24,0,26],[24,0,168]],
      ['home metro',[.5,0,5.8],[-28,0,28.5]], ['bus shelter',[-28,0,28.5],[28.05,0,29]],
      ['concourse',[36.5,0,154],[11.5,0,154]],
      ['metro platform',[11.5,0,154],[-30,0,170]],
    ]){
      p.restore(...from,0);window.__home.navigate(to[0],to[2],to[1]);finish(name,...to);
    }
    p.restore(36,0,-6.5,0);p.follow(w.seaTunnel.route(36,-6.5,60,158));finish('whole tunnel',60,0,158);
    for(const lock of w.habitat.locks){
      p.restore(lock.x,lock.floor,lock.dryZ,0);
      for(const mode of ['swim','ground']){
        const opened=airlock.open();
        for(let i=0;i<600&&airlock.locked;i++) airlock.update(1/30);
        check(lock.name+' '+mode,opened&&!airlock.locked&&p.mode===mode&&
          Math.abs(p.pos.z-(mode==='swim'?lock.wetZ:lock.dryZ))<.05);
      }
    }
    const wet=p.swimAt(34,6,90,0);
    tick({x:-1,run:true},55,.1);
    check('swimmer stays outside the bridge',wet&&p.oceanSwimming&&p.pos.x>29.5&&p.pos.x<30.5);
    const {foot,exit}=w.offshore.ladder;
    const atLadder=p.swimAt(foot.x,foot.y,foot.z,0);tick({up:true},95);
    check('offshore ladder',atLadder&&p.mode==='ground'&&Math.abs(p.y-exit.y)<.05);
    reset(24,0,29);
    tick({x:1,run:true},10,.2);
    check('parked bus blocks a pedestrian',p.pos.x<24.3&&p.pos.x>24);
    reset(26,1,34,false);
    const bus=w.transit.services.bus, transit=extras.activities.transit;
    const before=bus.s;bus.dwell=0;bus.speed=6;
    for(let i=0;i<30;i++)transit.update(.05);
    const held=bus.s;
    reset(.5,0,5.8,false);
    for(let i=0;i<60;i++)transit.update(.05);
    check('bus yields and resumes',held>=before&&held-before<1.6&&bus.s>held+2);
    musicPerformer.update(60);
    reset(27.8,0,8,false);
    const artist=musicPerformer.group.position;
    let gap=Infinity;
    for(let i=0;i<120;i++){musicPerformer.update(.1);gap=Math.min(gap,Math.hypot(artist.x-27.8,artist.z-8));}
    check('performer waits for visitor',gap>=.86&&gap<1.2&&artist.z<8);
    reset(.5,0,5.8,false);
    for(let i=0;i<65;i++)musicPerformer.update(.1);
    check('performer resumes',Math.abs(artist.z-11.45)<.02);

    // Locked activities bypass the walking controller. Inspect the rendered
    // limbs, including the extremes of typing, sipping and pedalling.
    const {Box3,Vector3,Matrix4}=await import('three');
    const {avatar}=window.__home, actions=extras.activities;
    const arms=[avatar.armL,avatar.armR], legs=[avatar.legL,avatar.legR];
    const bounds=limb=>new Box3().setFromObject(limb.children[0]);
    const unit=new Box3(new Vector3(-.5,-.5,-.5),new Vector3(.5,.5,.5));
    function instanceBounds(mesh,i){
      const matrix=new Matrix4();
      mesh.getMatrixAt(i,matrix);
      return unit.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld));
    }
    const crank=avatar.root.parent.getObjectByName('gym-bike-crank');
    function clearsBike(){
      const rider=avatar.root.getObjectByName('cycling-legs');
      if(!rider?.visible||legs.some(leg=>leg.visible))return false;
      crank.updateMatrixWorld(true);
      const obstacles=[
        new Box3(new Vector3(-11.89,.9,12.565),new Vector3(-11.51,.98,12.655)),
        new Box3(new Vector3(-11.805,.9,12.405),new Vector3(-11.595,.98,12.565)),
        new Box3(new Vector3(-11.77,.22,11.625),new Vector3(-11.63,.77,12.175)),
        ...Array.from({length:5},(_,i)=>instanceBounds(crank,i).expandByScalar(-.001)),
      ];
      for(let i=0;i<6;i++){
        const part=instanceBounds(rider,i);
        if(obstacles.some(b=>b.intersectsBox(part)))return false;
        if(i%3===2){
          const pedal=instanceBounds(crank,i===2?3:4);
          if(Math.abs(part.min.y-pedal.max.y)>.001||!pedal.intersectsBox(part.clone().expandByScalar(.001)))return false;
        }
      }
      return arms.every(arm=>bounds(arm).min.y>=1.22);
    }
    for(const id of ['cinema','library','gym-bench','reading','tv','gaming','seat-studio-side',
      'seat-reading','tea','seat-tea-2','seat-island-1','seat-island-2','seat-terrace-west',
      'seat-terrace-east','gym-bike','seat-exercise-bike']){
      const spot=actions.spots.find(s=>s.id===id), [x,z]=spot.at;
      const started=p.restore(x,spot.floor,z,0)&&actions.start(id);
      let clear=started;
      if(started&&id==='tea'){actions.keyDown({key:' '});actions.keyUp({key:' '});}
      for(let i=0;i<48&&clear;i++){
        actions.update(.05);
        avatar.root.updateMatrixWorld(true);
        if(id==='gym-bike'||id==='seat-exercise-bike'){
          clear=clearsBike();
          continue;
        }
        clear=legs.every(leg=>Math.abs(bounds(leg).min.y-spot.seatHeight)<.002);
        if(id==='tea'||id.startsWith('seat-tea'))clear&&=arms.every(arm=>bounds(arm).min.y>=11.87);
        if(id==='gaming'||id.startsWith('seat-studio'))clear&&=arms.every(arm=>bounds(arm).min.y>=1.051);
        if(id==='seat-reading')clear&&=arms.every(arm=>bounds(arm).min.y>=6.76);
        if(id.startsWith('seat-island'))clear&&=legs.every(leg=>bounds(leg).min.z>=9.175);
        if(id.startsWith('seat-terrace'))clear&&=[...arms,...legs].every(limb=>{
          const b=bounds(limb);return b.max.x<=-14.1||b.min.x>=-11.9;
        });
      }
      check(id+' pose',clear);
      if(started)actions.stop(true);
    }
    check('dismount restores walking legs',legs.every(leg=>leg.visible)&&!avatar.root.getObjectByName('cycling-legs')?.visible);

    // Sample both actors throughout boarding on both sides of the route.
    // A straight line to either seat would pass through a side window.
    const woman=household.woman;
    for(const service of Object.values(w.transit.services))for(const stop of service.stops){
      service.index=service.stops.indexOf(stop);
      service.s=stop.s;service.dwell=7;service.speed=0;
      w.transit.place(service);
      const [x,z]=stop.at;
      const metro=stop.service==='metro', mountain=stop.end==='mountain';
      p.restore(x,stop.floor,z,0);
      woman.restore(x+(metro?1.15:mountain?(stop.returning ? .5 : -.5):0),
        stop.floor,z+(metro?0:mountain?1.15:-1.15),0);
      transit.start(stop);
      household.update(1/60);
      const car=service.cars[metro?1:0], local=car.root.position.clone();
      let clear=true, separation=Infinity;
      const crossed=new Set();
      for(let i=0;i<240&&transit.session.phase!=='riding';i++){
        transit.update(1/60);household.update(1/60);
        separation=Math.min(separation,Math.hypot(p.pos.x-woman.pos.x,p.pos.z-woman.pos.z));
        for(const actor of [p,woman]){
          car.root.worldToLocal(local.set(actor.pos.x,actor.y,actor.pos.z));
          if(Math.abs(Math.abs(local.x)-car.width/2)<.09){
            crossed.add(actor);
            clear &&= Math.abs(local.z+.85)<.16;
          }
        }
      }
      check(stop.id+' door and seats',clear&&crossed.size===2&&transit.session.phase==='riding'&&separation>=.92);
      if(failures.at(-1)?.name.startsWith(stop.id))Object.assign(failures.at(-1),{
        clear,crossed:crossed.size,separation,phase:transit.session.phase,companion:[woman.pos.x,woman.y,woman.pos.z],
      });
      transit.stop();household.update(1/60);household.routine.pause();
    }
    return {checks,failures};
  });
  console.log(results);
  assert.deepEqual(errors,[]);
  assert.deepEqual(results.failures,[]);
  console.log('PASS '+results.checks+' collision and traversal checks');
} finally { await browser.close(); }
