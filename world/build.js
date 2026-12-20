// Build the Homecraft show-home example. The engine calls build() once at boot,
// then setup() once the player exists.
import { buildIsland } from '@engine/world/terrain.js';
import { BoxBatch } from '@engine/world/blocks.js';
import { defineHouseBlocks, surfaceAt, buildPool, buildShell } from './house.js';
import { furnish } from './furnish.js';
import { buildSeaBridge, travelLandscape } from './sea-bridge.js';
import { buildOuter } from './outer.js';
import { buildMountain } from './mountain.js';
import { buildHouseElevator, excavateElevator } from './roof-access.js';
import { createElevatorRide } from './elevator-ride.js';
import { createStainless } from './stainless.js';
import { atlasPlanes } from './atlas-planes.js';
import { ISLAND, COURT, RIM } from './layout.js';
import { createActivities } from './activities.js';
import { buildThirdFloor } from './third-floor.js';
import { createOceanLife } from './ocean-life.js';
import { createAircraftFleet } from './aircraft-fleet.js';
import { buildCarrier } from './carrier.js';
import { buildSubmarine } from './submarine.js';
import { buildOffshore } from './offshore.js';
import { createHousehold } from './household.js';
import { flattenGlazing, flattenBatchGlazing } from './glazing.js';
import { buildSeaTransit } from './sea-transit.js';
import { buildBasement, excavateBasement } from './basement.js';
import { createBasementObservation } from './basement-observation.js';
import { createTeaCouple } from './tea-couple.js';
import { buildSubmergedHome } from './submerged-home.js';
import { buildSubmergedTransit } from './submerged-transit.js';
import { createSceneryCollision } from './scenery-collision.js';

export function build({ grid, layer, materials, stage }) {
  // Flat glass panes need one two-sided pass rather than separate front/back
  // passes. This retains both faces while reducing overhead in the overview.
  materials.voxelGlass.forceSinglePass = true;
  materials.boxGlass.forceSinglePass = true;
  // The kitchen's brushed steel is a real metal, with its own room reflection.
  materials.boxMetal = createStainless(stage);
  defineHouseBlocks(grid);
  buildIsland(grid, ISLAND, { surfaceAt });
  excavateBasement(grid);
  buildPool(grid);
  buildShell(grid);
  // The enclosed road keeps its original driveable terrain and collision.
  for (const [x0, z0, x1, z1] of [[31, -10, 38, 30], [19, 22, 31, 26]]) {
    grid.fill(x0,-2,z0,x1,-1,z1,'dirt');
    grid.fill(x0,-1,z0,x1,0,z1,'grass');
  }
  excavateElevator(grid);
  const third = buildThirdFloor({ grid, layer });
  const furn = furnish({ layer, additionalDoors: third.source.doors });
  const basement = buildBasement({ grid, B: furn.batches.static, planes: furn.planes, obstacles: furn.obstacles, lighting: furn.lighting });
  for (const door of furn.animated.doors.roots) stage.scene.add(door);
  furn.planes.push(third.skylights);
  const mergeBatch = (into, from) => {
    for (const kind of Object.keys(into.items)) into.items[kind].push(...from.items[kind]);
  };
  // Facade furniture already stays visible during cutaways. Batch those frames
  // and panes together with the other permanent furniture and outside stair.
  for (const name of ['wallN', 'wallS', 'wallE', 'wallW']) {
    mergeBatch(furn.batches.static, furn.batches[name]); delete furn.batches[name];
  }
  mergeBatch(furn.batches.static, third.batches.thirdStairs);
  // The third-floor shell shares the existing roof's cutaway visibility.
  mergeBatch(furn.batches.roof, third.batches.thirdFloor);
  mergeBatch(furn.batches.roof, third.batches.thirdRoomRoof);
  // The pier, mountain and glass lift landings extend the block grid.
  const outer = buildOuter(layer, materials, furn.batches.static), mountain = buildMountain(layer, materials), elevator = buildHouseElevator(layer, materials);
  const seaBridge=buildSeaBridge(furn.batches.static,furn.obstacles,furn.lighting);
  const transit=buildSeaTransit({B:furn.batches.static,planes:furn.planes,layer,materials,scene:stage.scene});
  // Break up the exposed east-coast corner beyond the garage approach with a
  // low, submerged shelf and a few uneven rocks. Keep the driveable strip clear.
  const shore = furn.batches.static;
  const habitat = buildSubmergedHome(shore, furn.obstacles);
  const roadCover = buildSubmergedTransit(shore, furn.obstacles);
  stage.scene.add(habitat.group, roadCover.group);
  const shoreRock = { tex: 'stone', tint: 0x82948e };
  shore.box(35.1, -2.15, 30.85, 5.4, .45, 2.8, { ...shoreRock, tint: 0x718781 }, { shadow: false });
  shore.box(33.7, -1.6, 30.45, 1.8, 1.05, 1.45, shoreRock, { ry: .22, shadow: false });
  shore.box(35.25, -1.45, 31.05, 1.35, .85, 1.1, { ...shoreRock, tint: 0x718781 }, { ry: -.31, shadow: false });
  shore.box(36.55, -1.72, 30.62, 1.65, 1.2, 1.3, shoreRock, { ry: .18, shadow: false });
  const scenery = createSceneryCollision(furn.batches, transit.stationGlass, furn.animated);
  const carrier = buildCarrier(layer, furn.batches.static);
  const submarine = buildSubmarine(furn.batches.static, furn.planes);
  stage.scene.add(submarine.crew.group, submarine.gangway, submarine.pressureRamp, carrier.pressureRamp);
  const offshore = buildOffshore();
  stage.scene.add(offshore.group);
  const deepBatch=new BoxBatch(layer),oceanLife=createOceanLife(deepBatch,transit.tunnel.path);
  for(const mesh of deepBatch.build(materials)){mesh.castShadow=false;oceanLife.deepGroup.add(mesh);}
  stage.scene.add(...oceanLife.creatures, oceanLife.basementGroup, oceanLife.deepGroup, oceanLife.tunnelGroup, oceanLife.effectsGroup, oceanLife.terrain);
  const aircraftFleet=createAircraftFleet(carrier,[furn.animated.roadster,submarine.mesh],stage);furn.animated.airplane=aircraftFleet.planes[0];furn.planes.push(...aircraftFleet.draws);
  const planeObstacle=aircraftFleet.obstructed;
  third.source.setPlaneObstacle(planeObstacle); mountain.setPlaneObstacle(planeObstacle);carrier.setPlaneObstacle(planeObstacle);
  stage.scene.add(outer.group, mountain.group, elevator.group, carrier.mesh, carrier.boardingLink);
  for(const batch of Object.values(furn.batches))flattenBatchGlazing(batch);
  for(const group of [outer.group,mountain.group,elevator.group])group.traverse(mesh=>flattenGlazing(mesh,materials.boxGlass));
  return {
    batches: furn.batches, planes: atlasPlanes(furn.planes), obstacles: furn.obstacles, lights: furn.lights, bakes: furn.lighting,
    hotspots: furn.hotspots, animated: furn.animated, surfaces: furn.surfaces,
    sites: [scenery, basement, outer, mountain, furn.stairs, third.source, carrier, submarine, offshore, furn.partitions, seaBridge,transit.platform,transit.approach,transit.tunnel,habitat,roadCover], sitesAfter: [elevator],
    named: {
      basement, habitat, seaSwimming: { bedAt: oceanLife.bedAt }, seaBridge, transit, seaTunnel:transit.tunnel, drawTransitMap:transit.drawMap,
      travelLandscape(actor, world, nav, x, z, y, resume) {
        return elevator.navigate(actor, world, nav, x, z, y)
          ?? offshore.navigate(actor, world, x, z, y)
          ?? travelLandscape(actor, world, nav, x, z, y, resume);
      },
      outer, mountain, elevator, carrier, submarine, offshore, aircraftFleet, oceanLife, thirdFloor: third.source, drawMap,
    },
  };
}

// The half court on the radar, painted as it is on the floor.
function drawMap(ctx, X, Z, PPM) {
  ctx.fillStyle = '#2b2e31';
  ctx.fillRect(X(COURT.x0 - 1), Z(COURT.z0 - 1), (COURT.x1 - COURT.x0 + 2) * PPM, (COURT.z1 - COURT.z0 + 2) * PPM);
  ctx.fillStyle = '#d9ae76';
  ctx.fillRect(X(COURT.x0), Z(COURT.z0), (COURT.x1 - COURT.x0) * PPM, (COURT.z1 - COURT.z0) * PPM);
  ctx.fillStyle = '#b92d28';
  ctx.fillRect(X(COURT.x0), Z(RIM.z - 2.45), 5.8 * PPM, 4.9 * PPM);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const courtSide = Math.min((COURT.z1 - COURT.z0) / 2 - 0.9, 6.7);
  ctx.arc(X(RIM.x), Z(RIM.z), 6.75 * PPM, -Math.asin(courtSide / 6.75), Math.asin(courtSide / 6.75));
  ctx.stroke();
  ctx.strokeRect(X(COURT.x0), Z(COURT.z0), (COURT.x1 - COURT.x0) * PPM, (COURT.z1 - COURT.z0) * PPM);
}

// The sailboat and keyboard/touch activities share one update loop.
export function setup(app) {
  const { stage, world } = app;
  // Arrive slightly to one side of the family so the desks and chart stay in view.
  const portrait = stage.camera.aspect < .8;
  app.rig.set(portrait ? .12 : .28, portrait ? .38 : .16, portrait ? 8.5 : 8);
  world.oceanLife.configureSea(world.coast);
  world.transit.maskWater(world.coast);
  world.elevator.maskWater(world.coast);
  world.habitat.maskWater(world.coast);
  world.carrier.maskWater(world.coast);
  world.submarine.maskWater(world.coast);
  world.carrier.crew.connectActors(app.nav);
  world.submarine.crew.connectActors(app.nav);
  world.animated.musicPerformer?.connectActors(app.nav);
  const activities = createActivities(app);
  world.basement.installView(stage, app.player, world.coast);
  const teaCouple = createTeaCouple(world.groups.roof, app.nav);
  const household = createHousehold(app,activities);
  const available = () => !activities.active && !household.sleeping && !household.bathing && !household.walking;
  const elevatorRide = createElevatorRide(app, world.elevator, available);
  const airlock = world.habitat.createAccess(app, available);
  const observation = createBasementObservation(app, () => available() && !airlock.locked && !elevatorRide.locked);
  world.elevator.ride = elevatorRide;
  world.animated.dinoRunner.start();
  const doorActors = [app.player, household.woman, ...household.parents.actors];
  return {
    activities,household,airlock,
    get locked() { return airlock.locked || elevatorRide.locked || observation.active || activities.active || household.sleeping || household.bathing; },
    get running() { return activities.running; },
    keyDown: e => {
      const key = e.key.toLowerCase();
      if(household.sleeping||household.walking){household.wakeMale();if(['e','escape'].includes(key))return true;}
      if (airlock.keyDown(e)) return true;
      if (elevatorRide.keyDown(e)) return true;
      if (observation.keyDown(e)) return true;
      if (key === 'e' && !activities.active && world.animated.doors.interact(app.player, app.nav)) return true;
      return activities.keyDown(e);
    },
    keyUp: e => activities.keyUp(e),
    stop: (force = true) => {
      if (airlock.locked || elevatorRide.locked) return false;
      if (observation.close()) return true;
      elevatorRide.close();
      household.wakeMale(); return activities.stop(force);
    },
    pause: () => activities.pause(),
    update(dt) {
      world.outer.update(dt, stage.camera);
      airlock.update(dt);
      elevatorRide.update(dt);
      activities.update(dt);
      teaCouple.update(dt);
      household.update(dt);
      world.animated.musicPerformer?.update(dt);
      world.animated.doors.update(dt, app.nav, doorActors);
      world.carrier.updateCabin(app.player,stage.camera);
      world.carrier.update(dt,stage.camera);
      const cutaway = world.hidden.has('roof');
      world.oceanLife.update(dt,world.carrier,stage.camera);
      observation.update(dt);
      world.aircraftFleet.update(cutaway);
      world.offshore.rotor.rotation.z -= dt * 0.42;
      const dx = app.player.pos.x - world.offshore.x, dz = app.player.pos.z - world.offshore.z;
      const distance = Math.hypot(dx, dz);
      app.sound.wind(distance < 36 ? 1 - distance / 36 : 0);
      world.setHidden('thirdRoomRoof', cutaway);
    },
  };
}
