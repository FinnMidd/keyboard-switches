import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type IUniform,
  type Material,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Layout } from '../data/layout';
import { createKeycapGeometry } from './keycap';
import { createLegendTexture } from './legends';
import { mm } from './units';

const TYPING_ANGLE = (6 * Math.PI) / 180;
const BEZEL = mm(8);
const WELL_CLEARANCE = mm(0.8);
/** Heights above the plate, which sits at y = 0. */
const BEZEL_TOP = mm(3);
const CASE_FRONT_DEPTH = mm(9);
const CAP_REST = mm(6.6);
const HOUSING_HEIGHT = mm(5.4);
const STEM_REST = HOUSING_HEIGHT + mm(2.4);

export interface Keyboard {
  group: Group;
  /** One mesh per key, named by its code. Never drawn, only used to find the key under a pointer. */
  capTargets: Mesh[];
  /** Depth is in millimetres below the resting position. */
  setKeyDepth(code: string, depth: number): void;
  setSwitchColors(stem: string, housing: string): void;
}

function roundedRect<T extends Path>(path: T, halfW: number, halfD: number, r: number): T {
  path.moveTo(-halfW + r, -halfD);
  path.lineTo(halfW - r, -halfD);
  path.absarc(halfW - r, -halfD + r, r, -Math.PI / 2, 0, false);
  path.lineTo(halfW, halfD - r);
  path.absarc(halfW - r, halfD - r, r, 0, Math.PI / 2, false);
  path.lineTo(-halfW + r, halfD);
  path.absarc(-halfW + r, halfD - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-halfW, -halfD + r);
  path.absarc(-halfW + r, -halfD + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

function createCaseGeometry(layout: Layout): ExtrudeGeometry {
  const bevel = mm(1.2);
  const wellW = layout.width / 2 + WELL_CLEARANCE;
  const wellD = layout.height / 2 + WELL_CLEARANCE;
  const shape = roundedRect(new Shape(), wellW + BEZEL - bevel, wellD + BEZEL - bevel, mm(6));
  shape.holes.push(roundedRect(new Path(), wellW + bevel, wellD + bevel, mm(1.5)));
  const depth = BEZEL_TOP + CASE_FRONT_DEPTH - bevel * 2;
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 5,
    curveSegments: 12,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -CASE_FRONT_DEPTH + bevel, 0);

  // Stretch the underside into a wedge so the tilted case still sits flat on the desk.
  const position = geometry.getAttribute('position');
  const front = wellD + BEZEL;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < -CASE_FRONT_DEPTH / 2) {
      position.setY(i, position.getY(i) - (front - position.getZ(i)) * Math.tan(TYPING_ANGLE));
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function tagWithKey(geometry: BufferGeometry, index: number): void {
  const { count } = geometry.getAttribute('position');
  geometry.setAttribute('keyIndex', new BufferAttribute(new Float32Array(count).fill(index), 1));
}

/**
 * Moves keys in the vertex shader. Rewriting a matrix buffer for every moving key made
 * integrated GPUs miss frames; a short list of depths costs almost nothing.
 */
function sinkWithKeys(material: Material, depths: IUniform<Float32Array>): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.keyDepths = depths;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float keyIndex;
        uniform float keyDepths[${depths.value.length}];`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y -= keyDepths[int(keyIndex + 0.5)];`,
      );
  };
}

export function createKeyboard(layout: Layout, anisotropy: number): Keyboard {
  const board = new Group();
  const originX = -layout.width / 2;
  const originZ = -layout.height / 2;

  const caseMesh = new Mesh(
    createCaseGeometry(layout),
    new MeshStandardMaterial({ color: '#eceef0', roughness: 0.55, metalness: 0.05 }),
  );
  const plate = new Mesh(
    new BoxGeometry(layout.width + mm(5), mm(1.5), layout.height + mm(5)),
    new MeshStandardMaterial({ color: '#aeb6bf', roughness: 0.5, metalness: 0.5 }),
  );
  plate.position.y = -mm(0.75);

  const housingMaterial = new MeshStandardMaterial({ roughness: 0.35 });
  const stemMaterial = new MeshStandardMaterial({ roughness: 0.4 });
  const count = layout.keys.length;
  const bases = new InstancedMesh(
    new RoundedBoxGeometry(mm(15.6), mm(2.4), mm(15.6), 1, mm(0.5)),
    housingMaterial,
    count,
  );
  const tops = new InstancedMesh(
    // Four radial segments make a tapered square; the radius is measured to its corner.
    new CylinderGeometry(mm(11) / Math.SQRT2, mm(14.6) / Math.SQRT2, HOUSING_HEIGHT, 4)
      .rotateY(Math.PI / 4)
      .toNonIndexed(),
    housingMaterial,
    count,
  );
  tops.geometry.computeVertexNormals();
  const stems = new InstancedMesh(new BoxGeometry(mm(7), mm(4.4), mm(5.5)), stemMaterial, count);

  const capMaterial = new MeshStandardMaterial({
    map: createLegendTexture(layout, anisotropy),
    vertexColors: true,
    roughness: 0.62,
    side: DoubleSide,
  });
  const depths = { value: new Float32Array(count) };
  const indices = new Map(layout.keys.map((key, i) => [key.code, i]));
  const capGeometries: BufferGeometry[] = [];
  const capTargets: Mesh[] = [];
  const matrix = new Matrix4();
  layout.keys.forEach((key, i) => {
    const x = originX + key.x + key.width / 2;
    const z = originZ + key.y + 0.5;
    bases.setMatrixAt(i, matrix.makeTranslation(x, mm(1), z));
    tops.setMatrixAt(i, matrix.makeTranslation(x, HOUSING_HEIGHT / 2 + mm(1), z));
    stems.setMatrixAt(i, matrix.makeTranslation(x, STEM_REST, z));

    const geometry = createKeycapGeometry(key, layout).translate(x, CAP_REST, z);
    tagWithKey(geometry, i);
    capGeometries.push(geometry);
    const target = new Mesh(geometry);
    target.name = key.code;
    capTargets.push(target);
  });
  stems.geometry.setAttribute(
    'keyIndex',
    new InstancedBufferAttribute(Float32Array.from(layout.keys, (_, i) => i), 1),
  );

  const caps = new Mesh(mergeGeometries(capGeometries), capMaterial);
  const capShadowMaterial = new MeshDepthMaterial({ side: DoubleSide });
  caps.customDepthMaterial = capShadowMaterial;
  for (const material of [capMaterial, capShadowMaterial, stemMaterial]) sinkWithKeys(material, depths);
  // Drawn first so everything hidden beneath the caps is skipped cheaply.
  caps.renderOrder = -1;

  board.add(caseMesh, plate, bases, tops, stems, caps);
  board.traverse((object) => {
    object.castShadow = object.receiveShadow = true;
  });
  // These sit in the caps' shade, so their own shadows are never seen.
  plate.castShadow = bases.castShadow = tops.castShadow = stems.castShadow = false;

  // Lift the tilted board so its underside rests exactly on the desk at y = 0.
  const front = layout.height / 2 + WELL_CLEARANCE + BEZEL;
  board.rotation.x = TYPING_ANGLE;
  board.position.y = CASE_FRONT_DEPTH * Math.cos(TYPING_ANGLE) + front * Math.sin(TYPING_ANGLE);

  board.updateMatrixWorld();
  for (const target of capTargets) target.matrixWorld.copy(board.matrixWorld);
  return {
    group: board,
    capTargets,
    setKeyDepth(code, depth) {
      const index = indices.get(code);
      if (index !== undefined) depths.value[index] = mm(depth);
    },
    setSwitchColors(stem, housing) {
      stemMaterial.color.set(stem);
      housingMaterial.color.set(housing);
    },
  };
}
