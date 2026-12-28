import { BufferGeometry, CapsuleGeometry, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { KeyDef, Layout, Profile } from '../data/layout';
import { mm } from './units';

interface ProfileShape {
  height: number;
  /** Radians. Positive leans the top towards the typist. */
  tilt: number;
}

const deg = Math.PI / 180;

const PROFILES: Record<Profile, ProfileShape> = {
  1: { height: mm(9.6), tilt: 8 * deg },
  2: { height: mm(8.2), tilt: 5 * deg },
  3: { height: mm(7.5), tilt: 0 * deg },
  4: { height: mm(7.7), tilt: -5 * deg },
};

const GAP = mm(1.15);
const SIDE_TAPER = mm(2.7);
const FRONT_TAPER = mm(3.1);
const BACK_TAPER = mm(1.1);
const EDGE_RADIUS = mm(0.9);
const DISH_DEPTH = mm(0.75);

const CORNER_STEPS = 6;
const WALL_STEPS = 5;
const EDGE_STEPS = 6;
const TOP_STEPS = 7;

/** Points round a rounded rectangle. Every ring has the same count so rings can be joined up. */
function ring(halfW: number, halfD: number, radius: number, straightSteps: number): [number, number][] {
  const cx = halfW - radius;
  const cz = halfD - radius;
  const corners = [
    [cx, cz, 0],
    [-cx, cz, 1],
    [-cx, -cz, 2],
    [cx, -cz, 3],
  ] as const;
  const points: [number, number][] = [];
  corners.forEach(([x, z, quarter], i) => {
    for (let s = 0; s <= CORNER_STEPS; s++) {
      const a = (quarter + s / CORNER_STEPS) * (Math.PI / 2);
      points.push([x + Math.cos(a) * radius, z + Math.sin(a) * radius]);
    }
    const from = points[points.length - 1]!;
    const next = corners[(i + 1) % 4]!;
    const a = next[2] * (Math.PI / 2);
    const to = [next[0] + Math.cos(a) * radius, next[1] + Math.sin(a) * radius] as const;
    for (let s = 1; s < straightSteps; s++) {
      const t = s / straightSteps;
      points.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
    }
  });
  return points;
}

export function createKeycapGeometry(key: KeyDef, layout: Layout): BufferGeometry {
  const { height, tilt } = PROFILES[key.profile];
  const isSpace = key.code === 'Space';
  const halfW = (key.width - GAP) / 2;
  const halfD = (1 - GAP) / 2;
  const topHalfW = halfW - SIDE_TAPER;
  const topHalfD = halfD - (FRONT_TAPER + BACK_TAPER) / 2;
  const topShift = (BACK_TAPER - FRONT_TAPER) / 2;
  const straightSteps = Math.max(8, Math.round(key.width * 6));

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const surfaceOffset = (x: number, z: number): number => {
    const lean = -(z - topShift) * Math.tan(tilt);
    if (isSpace) return lean - mm(0.9) * Math.min(1, ((z - topShift) / topHalfD) ** 2);
    return lean - DISH_DEPTH * (1 - Math.min(1, (x / topHalfW) ** 2));
  };

  const addRing = (points: [number, number][], y: number, shift: number, shade: number) => {
    const follow = Math.max(0, y / height) ** 2;
    for (const [px, pz] of points) {
      const z = pz + shift;
      positions.push(px, y + surfaceOffset(px, z) * follow, z);
      uvs.push(
        (key.x + key.width / 2 + px) / layout.width,
        1 - (key.y + 0.5 + z) / layout.height,
      );
      colors.push(shade, shade, shade);
    }
  };

  const shoulder = height - EDGE_RADIUS;
  for (let i = 0; i <= WALL_STEPS; i++) {
    const t = i / WALL_STEPS;
    // Slightly bowed walls catch the light better than flat ones.
    const taper = t ** 1.15;
    addRing(
      ring(
        halfW + (topHalfW + EDGE_RADIUS * 0.6 - halfW) * taper,
        halfD + (topHalfD + EDGE_RADIUS * 0.6 - halfD) * taper,
        mm(1.4) + mm(1.1) * t,
        straightSteps,
      ),
      shoulder * t,
      topShift * taper,
      0.68 + 0.32 * Math.min(1, t * 1.5),
    );
  }
  for (let i = 1; i <= EDGE_STEPS; i++) {
    const a = (i / EDGE_STEPS) * (Math.PI / 2);
    const inset = EDGE_RADIUS * (0.6 - (1 - Math.cos(a)));
    addRing(
      ring(topHalfW + inset, topHalfD + inset, mm(2.5), straightSteps),
      shoulder + Math.sin(a) * EDGE_RADIUS,
      topShift,
      1,
    );
  }
  const rim = ring(topHalfW - EDGE_RADIUS * 0.4, topHalfD - EDGE_RADIUS * 0.4, mm(2.5), straightSteps);
  for (let i = 1; i <= TOP_STEPS; i++) {
    const scale = 1 - i / TOP_STEPS;
    addRing(rim.map(([x, z]) => [x * scale, z * scale]), height, topShift, 1);
  }

  const count = rim.length;
  const rings = positions.length / 3 / count;
  for (let r = 0; r < rings - 1; r++) {
    for (let i = 0; i < count; i++) {
      const a = r * count + i;
      const b = r * count + ((i + 1) % count);
      indices.push(a, a + count, b, b, a + count, b + count);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // The centre ring collapses to a point, so its normals can't be averaged from triangles.
  const normals = geometry.getAttribute('normal');
  for (let i = (rings - 1) * count; i < rings * count; i++) {
    normals.setXYZ(i, 0, Math.cos(tilt), Math.sin(tilt));
  }
  if (!key.homing) return geometry;

  const barZ = topShift + topHalfD - mm(2.4);
  const bar = new CapsuleGeometry(mm(0.38), mm(4.6), 6, 12)
    .rotateZ(Math.PI / 2)
    .translate(0, height + surfaceOffset(0, barZ) + mm(0.06), barZ);
  const barVertices = bar.getAttribute('position').count;
  // Every bar vertex samples one blank spot of the cap's own colour, clear of the legend.
  const u = (key.x + key.width / 2) / layout.width;
  const v = 1 - (key.y + 0.5 + barZ) / layout.height;
  bar.setAttribute('uv', new Float32BufferAttribute(Array.from({ length: barVertices }, () => [u, v]).flat(), 2));
  bar.setAttribute('color', new Float32BufferAttribute(new Array(barVertices * 3).fill(1), 3));
  return mergeGeometries([geometry, bar]);
}
