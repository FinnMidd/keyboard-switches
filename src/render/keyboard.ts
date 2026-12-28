import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import type { Layout } from '../data/layout';
import { createKeycapGeometry } from './keycap';
import { createLegendTexture } from './legends';
import { mm } from './units';

const CAP_REST = mm(6.6);

export interface Keyboard {
  group: Group;
  caps: Map<string, Mesh>;
}

export function createKeyboard(layout: Layout, anisotropy: number): Keyboard {
  const group = new Group();
  const originX = -layout.width / 2;
  const originZ = -layout.height / 2;

  const capMaterial = new MeshStandardMaterial({
    map: createLegendTexture(layout, anisotropy),
    vertexColors: true,
    roughness: 0.62,
    side: DoubleSide,
  });
  const caps = new Map<string, Mesh>();
  for (const key of layout.keys) {
    const cap = new Mesh(createKeycapGeometry(key, layout), capMaterial);
    cap.position.set(originX + key.x + key.width / 2, CAP_REST, originZ + key.y + 0.5);
    cap.name = key.code;
    cap.castShadow = cap.receiveShadow = true;
    caps.set(key.code, cap);
    group.add(cap);
  }
  return { group, caps };
}
