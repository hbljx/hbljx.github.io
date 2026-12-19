import * as THREE from 'three';
import { separateFaces } from '../../engine/world/separate-faces.js';

// Bake the flat cel colours, ink edges and all the tiny labels once. Even full
// shelves only cost one solid mesh, one line batch and one sheet of decals.
export function model(parent) {
  const positions = [], colors = [], indices = [], edges = [], panels = [];
  const halos = [], contacts = [], solids = [];
  const cube = new THREE.BoxGeometry();
  const outlineCube = new THREE.EdgesGeometry(cube);
  const cylinders = new Map(), ellipsoids = new Map();
  const up = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), color = new THREE.Color();
  const rotation = new THREE.Quaternion();
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const transform = new THREE.Matrix4(), normals = new THREE.Matrix3();

  function append(geometry, paint, outline = false) {
    if (geometry === cube || geometry.type === 'CylinderGeometry') {
      const cylinder = geometry !== cube;
      const matrix = transform.clone();
      // Use the cap diameter as the footprint of a unit cylinder.
      if (cylinder) matrix.scale(point.set(2, 1, 2));
      solids.push({ matrix, cylinder, geometry, start: positions.length, edge: outline ? edges.length : -1 });
    }
    const offset = positions.length / 3;
    const { position, normal: n } = geometry.attributes;
    color.setHex(paint);
    normals.getNormalMatrix(transform);
    for (let i = 0; i < position.count; ++i) {
      point.fromBufferAttribute(position, i).applyMatrix4(transform);
      normal.fromBufferAttribute(n, i).applyMatrix3(normals).normalize();
      // Key from above the shop window, violet fill on the alley side.
      const facing = normal.y * .9 + normal.z * .55 - normal.x * .16;
      const light = facing > .72 ? 1.16 : facing > .26 ? 1 : facing > -.35 ? .69 : .5;
      positions.push(point.x, point.y, point.z);
      colors.push(color.r * light, color.g * light, color.b * light + (1 - Math.min(light, 1)) * .055);
    }
    if (geometry.index) {
      for (const i of geometry.index.array) indices.push(offset + i);
    } else {
      for (let i = 0; i < position.count; i++) indices.push(offset + i);
    }
  }

  function slab(x, y, z, w, h, d, paint, rx = 0, ry = 0, rz = 0) {
    transform.makeRotationFromEuler(angles.set(rx, ry, rz, 'YXZ'))
      .scale(point.set(w, h, d)).setPosition(x, y, z);
    append(cube, paint);
  }

  function ball(x, y, z, rx, ry, rz, paint, detail = 0) {
    // A slight tilt keeps vertical facets of stacked rocks and foliage
    // from occupying the same plane when their widths match.
    if (!ellipsoids.has(detail)) ellipsoids.set(detail, new THREE.IcosahedronGeometry(1, detail));
    const tilt = .06 * Math.sin(x * 31 + y * 17 + z * 13);
    transform.makeRotationFromEuler(angles.set(tilt, .037 - tilt, 0, 'YXZ'))
      .scale(point.set(rx, ry, rz)).setPosition(x, y, z);
    append(ellipsoids.get(detail), paint);
  }

  function cone(x, y, z, base, top, height, paint, sides = 12, yaw = 0) {
    const scale = Math.max(base, top);
    if (!scale) return;
    const key = [base / scale, top / scale, sides].join('/');
    if (!cylinders.has(key)) {
      cylinders.set(key, new THREE.CylinderGeometry(top / scale, base / scale, 1, sides));
    }
    transform.makeRotationY(yaw).scale(point.set(scale, height, scale)).setPosition(x, y + height / 2, z);
    append(cylinders.get(key), paint);
  }

  // Thin surfaces such as roof tiles can be viewed from either side.
  function face(vertices, paint) {
    const first = positions.length / 3;
    color.setHex(paint);
    for (const [x,y,z] of vertices) {
      positions.push(x,y,z);
      colors.push(color.r, color.g, color.b);
    }
    for (let i = first + 1; i < first + vertices.length - 1; i++) {
      indices.push(first, i, i+1, first, i+1, i);
    }
  }

  function box(x, y, z, w, h, d, paint, yaw = 0, outline = false) {
    transform.makeRotationY(yaw).scale(point.set(w, h, d)).setPosition(x, y + h / 2, z);
    append(cube, paint, outline);
    if (outline) {
      const lines = outlineCube.attributes.position;
      for (let i = 0; i < lines.count; ++i) {
        point.fromBufferAttribute(lines, i).applyMatrix4(transform);
        edges.push(point.x, point.y, point.z);
      }
    }
  }

  function rod(a, b, radius, paint, sides = 8) {
    if (!cylinders.has(sides)) cylinders.set(sides, new THREE.CylinderGeometry(1, 1, 1, sides, 1, false, .083));
    direction.fromArray(b).sub(point.fromArray(a));
    const length = direction.length();
    point.addScaledVector(direction, .5);
    rotation.setFromUnitVectors(up, direction.normalize());
    transform.compose(point, rotation, direction.set(radius, length, radius));
    append(cylinders.get(sides), paint);
  }

  // Continuous tube in the YZ plane, measured from +Z towards +Y.
  // Adjacent slices share a ring of vertices instead of overlapping caps.
  function arc(x, y, z, radius, tube, start, sweep, segments, paint, sides = 6) {
    const shape = new THREE.TorusGeometry(radius, tube, sides, segments, sweep);
    transform.makeRotationFromEuler(angles.set(0, -Math.PI / 2, start, 'YXZ')).setPosition(x, y, z);
    append(shape, paint);
    if (sweep < Math.PI * 2) {
      for (const end of [0, segments]) {
        const ring = [];
        for (let i = 0; i < sides; i++) {
          const index = i * (segments + 1) + end;
          ring.push(point.fromBufferAttribute(shape.attributes.position, index).applyMatrix4(transform).toArray());
        }
        face(ring, paint);
      }
    }
    shape.dispose();
  }

  function panel(x, y, z, width, height, yaw, w, h, paint) {
    panels.push({ x, y, z, width, height, yaw, w, h, paint });
  }

  function finish() {
    // The orthographic viewer also sees the backs of frames, shelves and
    // walls. Fit the outlines to the same solids without changing vertex IDs.
    function bake(attribute, matrix, out, start) {
      for (let i = 0; i < attribute.count; i++) {
        point.fromBufferAttribute(attribute, i).applyMatrix4(matrix).toArray(out, start + i * 3);
      }
    }
    for (const [part, matrix] of separateFaces(solids, .00023)) {
      if (part.cylinder) matrix.scale(point.set(.5, 1, .5));
      bake(part.geometry.attributes.position, matrix, positions, part.start);
      if (part.edge !== -1) bake(outlineCube.attributes.position, matrix, edges, part.edge);
    }
    let solid;
    if (positions.length) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.setIndex(indices);
      solid = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      }));
      parent.add(solid);
    }
    if (edges.length) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));
      parent.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
        color: 0x101431, transparent: true, opacity: .77, depthWrite: false,
      })));
    }
    if (panels.length) parent.add(decals(panels));
    if (halos.length) parent.add(softSpots(halos, true));
    if (contacts.length) parent.add(softSpots(contacts, false));
    cube.dispose();
    outlineCube.dispose();
    for (const shape of cylinders.values()) shape.dispose();
    for (const shape of ellipsoids.values()) shape.dispose();
    return solid;
  }

  let seed = 53813;
  return { box, rod, arc, panel, finish, slab, ball, cone, face,
    get vertexCount() { return positions.length / 3; },
    random: () => (seed = seed * 16807 % 2147483647) / 2147483647,
    glow: (x,y,z,d,paint,alpha) => halos.push([x,y,z,d,d,paint,alpha]),
    shadow: (x,y,z,w,d,alpha = .55) => contacts.push([x,y+.009,z,w,d,0x080e27,alpha]),
  };
}

function decals(panels) {
  const atlas = document.createElement('canvas');
  atlas.width = Math.max(1024, ...panels.map(p => p.w + 8));
  if (panels.reduce((n,p) => n + p.w * p.h, 0) > 750000) atlas.width = 2048;
  let u = 4, v = 4, bottom = 0;
  for (const p of panels.sort((a,b) => b.h - a.h)) {
    if (u + p.w + 4 > atlas.width) { u = 4; v = bottom; }
    p.u = u; p.v = v;
    u += p.w + 8;
    bottom = Math.max(bottom, v + p.h + 8);
  }
  atlas.height = bottom;
  const ctx = atlas.getContext('2d');
  const pos = [], uv = [], indices = [];
  for (const p of panels) {
    const { x, y, z, width, height, yaw, u, v, w, h } = p;
    ctx.save();
    ctx.translate(u, v);
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); ctx.beginPath();
    p.paint(ctx, w, h);
    ctx.restore();
    const offset = pos.length / 3;
    for (const [s,t] of [[0,1],[1,1],[1,0],[0,0]]) {
      const dx = (s - .5) * width;
      pos.push(x + dx*Math.cos(yaw), y + (.5-t)*height, z - dx*Math.sin(yaw));
      uv.push((u + 1 + (w-2)*s)/atlas.width, 1 - (v + 1 + (h-2)*t)/atlas.height);
    }
    indices.push(offset, offset+1, offset+2, offset, offset+2, offset+3);
  }
  const map = new THREE.CanvasTexture(atlas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({map, alphaTest:.35}));
}

// Batched camera-facing lamp bloom and ground-facing contact shadows.
function softSpots(spots, glow) {
  const pos = [], offsets = [], colors = [], uv = [], indices = [];
  for (const [x,y,z,w,h,paint,alpha] of spots) {
    const c = new THREE.Color(paint).convertLinearToSRGB();
    const offset = pos.length/3;
    for (const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      pos.push(x,y,z);
      offsets.push(s*w/2,t*h/2);
      colors.push(c.r,c.g,c.b,alpha);
      uv.push(s,t);
    }
    indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('shift',new THREE.Float32BufferAttribute(offsets,2));
  geometry.setAttribute('tint',new THREE.Float32BufferAttribute(colors,4));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
    blending:glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader:`
      attribute vec2 shift;
      attribute vec4 tint;
      varying vec4 vColor;
      varying vec2 coord;
      void main(){
        vColor = tint;
        coord = uv;
        vec4 p = modelViewMatrix * vec4(position,1.);
        ${glow ? 'p.xy += shift; p.z += .045;' : 'p += modelViewMatrix * vec4(shift.x,0.,shift.y,0.);'}
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader:`
      varying vec4 vColor;
      varying vec2 coord;
      void main(){
        float f = max(0., 1. - dot(coord,coord));
        gl_FragColor = vec4(vColor.rgb, vColor.a * f*f ${glow ? '* f*f' : ''});
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = glow ? 5 : 1;
  return mesh;
}
