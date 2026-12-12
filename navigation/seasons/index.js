import { createDiorama } from '../diorama.js';
import { model } from '../rain-shop/model.js';
import { atmosphere, fallingLeaves } from './air.js';
import { plantTree, flyingFlag, flock } from './garden.js';
import { waterReflection } from './water.js';
import { entrance } from './doors.js';

const seasons = {
  beijing: {
    view: { yaw: .31, pitch: .493, centre: 2.38, spanHeight: 6.18 },
    trim: [0x1d2946, 0x94b8da, 0x3b4e70, 0x708bb6], interval: [15, 25],
  },
  washington: {
    view: { yaw: .35, pitch: .405, centre: 1.9, spanHeight: 6.9 },
    trim: [0x203944, 0xe4cf91, 0x516f61, 0x92b95a], interval: [10, 16],
  },
  castle: {
    view: { yaw: .46, pitch: .328, centre: 3.04, spanHeight: 9.35 },
    trim: [0x31243d, 0xf6bd62, 0x634051, 0xac6b51], interval: [12, 18],
  },
};

// Same 12-unit footprint and stepped profile as the shop's pavement.
function pedestal({ box }, [foot, trim, stone, rim]) {
  box(0, -.76, 0, 11.75, .13, 11.75, foot);
  box(0, -.63, 0, 11.94, .08, 11.94, trim);
  box(0, -.55, 0, 12, .44, 12, stone);
  box(0, -.11, 0, 12, .06, 12, rim);
  for (const side of [-6, 6]) for (let i = -5; i <= 5; i++) {
    box(side, -.545, i, .012, .43, .019, foot);
    box(i, -.545, side, .019, .43, .012, foot);
  }
}

// Use the visible scene clock, so pausing a tab also suspends the current gust.
// The short search impulse can reinforce a breeze without resetting its path.
function weather([min, max]) {
  const delay = () => min + Math.random() * (max - min);
  // Show one breeze while the search page is still in view, then let it settle.
  const first = 1.6 + Math.random() * .6;
  let next = first, since = -Infinity, lastLaunch = null, lastFocus = 0, active = 0;
  return phase => {
    const { time, launch, focus, signal, switchPulse, reduced } = phase;
    if (reduced) {
      since = -Infinity;
      next = null;
      lastLaunch = null;
      return { ...phase, gust: 0, wind: 0 };
    }
    if (next === null) next = time + first;
    if (focus > lastFocus || signal || switchPulse || launch !== null) active = time;
    lastFocus = focus;
    const submitted = launch !== null && (lastLaunch === null || launch < lastLaunch);
    lastLaunch = launch;
    if (time >= next || (submitted && time - since > 5)) {
      since = time;
      next = time + delay();
    }
    const gust = Math.min(1, (time - since) / 5);
    const breeze = gust < 1 ? Math.sin(Math.PI * Math.sqrt(gust)) ** 2 : 0;
    const wind = Math.max(breeze, launch === null ? 0 : Math.sin(Math.PI * Math.sqrt(launch)));
    const idle = Math.min(1, Math.max(0, (time - active - 10) / 2));
    return { ...phase, focus: focus * (1 - idle), gust, wind };
  };
}

export function createSeason(canvas, gl, start, name, buildScene) {
  const { view, trim, interval } = seasons[name];
  const variant = createDiorama(canvas, gl, start, scene => {
    const parts = model(scene), vents = [], sources = [], lights = [], animations = [];
    const advance = weather(interval);
    let water, door;
    pedestal(parts, trim);
    const update = buildScene(scene, parts, {
      reflect: surface => { water = surface; },
      doors: config => { door = config; },
      smoke: (...args) => vents.push(args),
      sparkle: (x,y,z,size) => lights.push([x,y,z,3,size,0xffffff]),
      light: (x,y,z,size,color) => lights.push([x,y,z,4,size,color]),
      petals: (...args) => sources.push(args),
      tree: (...args) => animations.push(plantTree(scene, parts, ...args)),
      flag: (...args) => animations.push(flyingFlag(scene, ...args)),
      butterflies: (x,y,z,radius,count) => animations.push(flock(scene, parts, count, {x,y,z,radius})),
      birds: (count, route) => animations.push(flock(scene, parts, count, {route})),
    });
    parts.finish();
    const reflect = water && waterReflection(scene, water, name, canvas);
    // Moving door leaves don't belong in the cached static reflection.
    if (door) animations.push(entrance(scene, door));
    const air = atmosphere(scene, parts, name, vents, lights);
    const leaves = fallingLeaves(scene, parts, name, sources);
    return (phase, renderer, camera) => {
      const local = advance(phase);
      update(local);
      for (const animate of animations) animate(local);
      air?.(local, renderer);
      leaves?.(local);
      reflect?.(renderer, camera);
    };
  }, view);
  // The search UI caps its easing step at 90 ms. Use actual visible seconds
  // so a slow frame cannot stretch the weather cycle.
  let previous = null, elapsed = 0;
  return {
    ...variant,
    release() {
      previous = null;
      variant.release();
    },
    render(phase) {
      const now = phase.reduced ? null : performance.now();
      if (now !== null && previous !== null) elapsed += (now - previous) / 1000;
      previous = now;
      variant.render({ ...phase, time: phase.reduced ? 0 : elapsed });
    },
  };
}
