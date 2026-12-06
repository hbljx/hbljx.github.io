// Where everything is. One block = one metre; x runs east, z runs south
// (towards the pool and the default camera), y is up. The ground is y = 0.
import { TRANSIT_STOPS,TUNNEL_HOME,TUNNEL_HOME_RELEASE } from './transit-layout.js';
export { TRANSIT_BOUNDS } from './transit-layout.js';

// The south shore ends at the pool; its last sea-facing cell is submerged.
export const ISLAND = { x0: -36, x1: 38, z0: -42, z1: 31 };

// 56 x 44 m = 2,464 m², twice the original 44 x 28 m footprint.
// The walls occupy the ring of cells just outside the interior.
export const SEA_BRIDGE={x:24,z0:26,z1:170,width:10};
// Shared opening and road width for the carrier's boarding ramp.
export const CARRIER_ACCESS={z:(SEA_BRIDGE.z0+SEA_BRIDGE.z1)/2,width:8};
// West branch directly opposite the carrier harbor at the bridge midpoint.
export const SUBMARINE_ACCESS={z:CARRIER_ACCESS.z,width:CARRIER_ACCESS.width};
// Keep the vessels equally spaced; the western berth begins beyond the shelf.
export const CARRIER_HOME={x:SEA_BRIDGE.x+79,z:CARRIER_ACCESS.z};
export const SUBMARINE_HOME={x:SEA_BRIDGE.x-79,z:SUBMARINE_ACCESS.z};
export const SUBMARINE_SCALE=0.5;
// The complete mountain faces the bridge's far landing.
export const MOUNTAIN_SITE={x:SEA_BRIDGE.x,z:SEA_BRIDGE.z1+46,r:46,h:27};

export const HOUSE = { x0: -26, x1: 30, z0: -28, z1: 16, height: 10 };
// A single ocean level around the house, just below the rooftop apron.
export const SEA_LEVEL = HOUSE.height + .72;

// Trim only the jersey bay at the right end of the studio's display wall.
// The two certificates and the cabinet to their left keep their positions.
export const STUDIO_WALL_END = 8.3;

// Half court with the hoop on the west wall, seen side-on from the pool.
export const COURT = { x0: -19, x1: -7, z0: -2.5, z1: 10.5 };
// The rim and ball are scaled up with the blocky bodies, as the players' heads are.
export const RIM = { x: -19.28, y: 3.05, z: (COURT.z0 + COURT.z1) / 2, r: 0.31 };
// A Vertec at the east edge of the gym, past the treadmill, against the south
// wall: its pole, and the vanes reaching north (yaw π/2) over open floor, so
// there is a clear run-up to jump from.
export const VERTEC = { x: -5.6, z: 15.05, yaw: Math.PI / 2 };
// The pull-up station sits north of the open aisle into the basement.
export const GYM_PULLUP = { x: -18.25, z: 12.05 };

// The dry observation room sits below the island slab.
export const BASEMENT = { x0: -25, x1: 29, z0: -27, z1: 16, y: -16, ceiling: -2 };
export const BASEMENT_SWIM_EXIT = { x0: 17.9, x1: 21.1, z: BASEMENT.z1, top: BASEMENT.y + 2.9 };
// A full-floor master suite, reached by a broad stair along its east edge.
export const LOFT = { x0: -26, x1: -3, z0: -16, z1: -4, y: 6 };
export const LOFT_STAIR_DOOR = { x: LOFT.x0 + .02, y: LOFT.y, z0: -6, z1: -4 };
// Furniture, sleeping poses and bedding share the same bed origin.
export const BED = { x: -12, y: LOFT.y, z: -13.61 };
// A broad straight stair beside the court, rising north into the mezzanine.
// Quarter-metre risers fit the existing eight-metre run.
export const STAIRS = { x0: -6.8, x1: -3, z0: -4, z1: 4, steps: Math.ceil(LOFT.y / .25) };
// Walkable glazing fills the centre and the free roof areas around the tea room.
export const ROOF_GLASS = [
  { x0: -2, x1: 20, z0: -27, z1: 15 },
  { x0: -25, x1: -3, z0: -27, z1: -16 },
  { x0: -25, x1: -3, z0: 7, z1: 15 },
];
export const ROOF_ROOM = { x0: -24, x1: -4, z0: -15, z1: 6 };
export const ROOF_PARKING = { x: 25, zs: [-21, -11, -1, 9] };
// The glass elevator reuses the east corner's opening through the roof rim.
export const HOUSE_ELEVATOR = { x0: HOUSE.x1+1, x1: HOUSE.x1+3.9, z0: 13, z1: 16, top: HOUSE.height+1 };
export const LOFT_ELEVATOR_DOOR = { z0: -7.7, z1: -4.9 };
// The room behind the bookshelves: interior x ∈ [-20, -17), z ∈ [-12, -9);
// its east wall (x = -17) holds a two-block door at z = -10.
export const SECRET = { x0: -20, x1: -17, z0: -12, z1: -9, door: -10 };

// The main east-facing garage opening is now ten metres wide so a full-size
// vehicle can turn through it without clipping the frame.
export const GARAGE = { x0: 11, x1: 30, z0: -28, z1: 3, door: { z0: -11.5, z1: -1.5 }, glassDoor: { z0: -3, z1: -1 } };
// The water stands just below the deck; the floor (`bed`) is deep enough to dive to.
export const POOL = { x0: -13, x1: 3, z0: 24, z1: 30, water: -0.22, bed: -3 };
// The pool ladder on the house side: its rails straddle x0..x1 and its rungs
// reach into the water to z.
export const POOL_LADDER = { x0: 0.35, x1: 1.1, z: POOL.z0 + 0.3 };
// Lamps low in the pool's house-side wall (x of each, at y below the surface).
export const POOL_LAMPS = { xs: [-10, -6, -2], y: -1.21 };
export const TERRACE = { x0: -27, x1: 31, z0: 17, z1: 21 };
export const DRIVEWAY = { x0: 31, x1: 38, z0: -10, z1: -3 };
export const ENTRANCE = { x0: -2, x1: 3 };
// The mailbox on the terrace, clear of the right front door's open leaf; its
// door faces the beach (yaw 0 = towards +z).
const WELCOME = { x: 5.0, z: 19.3, yaw: 0 };
export const MAILBOX = null;
// The portal to other worlds, on the lawn between the mailbox and the pool. It
// faces the house (yaw π; 0 would face the sea), so from the terrace you walk
// up to its face with the sea behind it, and visitors step out towards the house.
export const PORTAL = { x: 8.5, z: 25.5, yaw: Math.PI };
// A two-block door in the garage's north wall, out to the back and the mountain.
export const BACKDOOR = { x0: 13, x1: 15 };

export const SPAWN = { x: 0.5, z: 5.8, heading: Math.PI };

// Each station is something in the house you can walk up to. `at` is where the
// player stands, `look` the point they turn to face; `name` is Chinese, `en` English.
export const STATIONS = [
  ...TRANSIT_STOPS.filter(s=>!s.returning).map(s=>({id:s.id,name:s.name,en:s.en,at:s.at,look:s.track,floor:s.floor,icon:s.service==='metro'?'works':'lab',page:false,transit:true})),
  {id:'sea-tunnel',name:'海底隧道入口',en:'Undersea tunnel',at:[TUNNEL_HOME_RELEASE.x,TUNNEL_HOME_RELEASE.z],look:[TUNNEL_HOME.x+8,TUNNEL_HOME.z],page:false,icon:'lab'},
  { id:'submarine',name:'核潜艇港',en:'Submarine harbor',icon:'dive',at:[SUBMARINE_HOME.x,SUBMARINE_HOME.z-10*SUBMARINE_SCALE],look:[SUBMARINE_HOME.x,SUBMARINE_HOME.z+16*SUBMARINE_SCALE],floor:SEA_LEVEL+1.08+4.4*SUBMARINE_SCALE,page:false },
  { id:'library',name:'双人图书馆',en:'Library',icon:'writing',at:[-21.5,-19.25],look:[-20,-22],page:false },
  { id:'bath',name:'浴室',en:'Bathroom',icon:'pool',at:[-8,-17.4],look:[-8,-23],page:false },
  { id: 'works', name: 'AI 工作台', en: 'AI studio', at: [1.2, -8.3], look: [2.3, -10.95] },
  { id: 'writing', name: '灵感书房', en: 'Library', at: [-7.3, -6.7], look: [-8.8, -5.65], floor: LOFT.y },
  // From the south end of the lounge rug: sofa, TV and fireplace stay in view.
  // Standing between the sofa and the table put the sofa back across the frame.
  { id: 'about', name: '日常客厅', en: 'Living room', at: [1.0, -0.3], look: [1.0, -6] },
  { id: 'court', name: '行情观测站', en: 'Market station', at: [-12, RIM.z], look: [RIM.x, RIM.z] },
  { id: 'lab', name: '工具车库', en: 'Workshop', at: [15.5, -4.5], look: [15.5, -6.5] },
  { id: 'coffee', name: '音乐咖啡吧', en: 'Music cafe', at: [8, 13.3], look: [8, 14.8] },
  { id: 'pool', name: '社区花园', en: 'Community garden', at: [-5, 22.6], look: [-5, 27] },
  // The mountain entrance now sits at the far end of the sea bridge.
  { id: 'mountain', name: '后山', en: 'Mountain', at: [SEA_BRIDGE.x, SEA_BRIDGE.z1-1], look: [MOUNTAIN_SITE.x, MOUNTAIN_SITE.z], page: false,
    show: [[100, 65, 125], [24, 14, 209]], showPortrait: [[115, 95, 88], [24, 14, 205]] },
  // On the terrace; the phone's mail card opens it too.
  { id: 'mailbox', name: '小屋指南', en: 'Guide', icon: 'mail', at: [WELCOME.x, WELCOME.z + 1.2], look: [WELCOME.x, WELCOME.z] },
  // In front of the portal: walk in, click it, or press F here, to visit other worlds.
  { id: 'portal', name: '传送门', en: 'Portal', icon: 'portal', at: [PORTAL.x + Math.sin(PORTAL.yaw) * 2.4, PORTAL.z + Math.cos(PORTAL.yaw) * 2.4], look: [PORTAL.x, PORTAL.z] },
];

const inside = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;

export const inPool = (x, z) => inside(POOL, x, z);
export const inHouse = (x, z) => inside(HOUSE, x, z);
export const onLoft = (x, z) => inside(LOFT, x, z);
export const onStairs = (x, z) => inside(STAIRS, x, z);

// Floor height under (x, z): ground, the mezzanine, or the stair between them.
export function floorAt(x, z) {
  if (onLoft(x, z)) return LOFT.y;
  if (onStairs(x, z)) {
    const tread = Math.ceil((STAIRS.z1 - z) * STAIRS.steps / (STAIRS.z1 - STAIRS.z0));
    return tread * LOFT.y / STAIRS.steps;
  }
  return 0;
}

// The coastal woodland's trees, [x, z]: layered behind and beside the house,
// leaving an open beach and sea view in front.
export const FOREST = [
  // The rear trees beside the garage sit back far enough to clear the wall.
  [-30,-20],[-23,-18],[-16,-21],[-9,-18],[-2,-21],[9,-20],[12,-21],[19,-18],[26,-21],[32,-17],
  [-31,-12],[-26,-7],[-32,-8],[-26,7],[-31,14],[-26,20],[-31,27],[-25,31],
  [-29,-23],[35,14],[33,13],[28,20],[33,26],[27,31],
  // Three trees stand aside, clearing the way from the back door to the mountain path.
  // The tree behind the master suite stands back too, clear of its north glass.
  [-33,-4],[-34,20],[-13,-17],[22,-21],[-22,-23],[-18,-17],
];

// Baked lamp light covers the house and bridge at the original texel density.
export const LIGHT_VOLUME = { min: [-28, BASEMENT.y - .5, -30], extent: [66, 16 - BASEMENT.y, 202], size: [66, Math.ceil((16 - BASEMENT.y) / .75), 202] };
// The weather's shelter map covers the island, the mountain and the pier.
export const SHELTER = { x0: -64, z0: -52, w: 144, d: 324 };
// Flying out of the house goes through the front doors.
export const DOORWAY = [{ x: 0.5, y: 1, z: 15 }, { x: 0.5, y: 1.2, z: 18 }];
export const EXIT = { x: 0.5, z: 18.6 };
// The opening shot starts high over the whole island (a portrait screen stands
// further back so the house and the mountain still fit) and looks at `look`.
// Keep the opening camera on the spawn axis, facing straight north.
export const INTRO = { pos: [SPAWN.x, 47, 92], portrait: [SPAWN.x, 76, 149], look: [SPAWN.x, 0, -6] };

// The cat roams the solid terrace between the tea room and central skylight.
// The dog roams the dry ground-floor rooms.
const CAT_DECK = { x0: ROOF_ROOM.x1 + .5, x1: ROOF_GLASS[0].x0 - .5, z0: -13, z1: 5 };
export const PETS = {
  cat: {
    floor: HOUSE.height + 1.06,
    anchors: [[-3, -3], [-3, 2], [-3, -6], [-3, -9], [-3, -12]],
    home: [-3, 2],
    within: (x, z) => inside(CAT_DECK, x, z),
  },
  dog: {
    anchors: [[.5, 13.5], [5.8, 5.2], [-5.6, 12.2], [2.8, 14.4], [3.6, 6.5]],
    within: inHouse,
  },
};
