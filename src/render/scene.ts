import {
  CanvasTexture,
  Color,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShadowMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Runs before each frame. Return true to keep frames coming. */
export type FrameUpdate = (dt: number) => boolean;

export interface Stage {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  controls: OrbitControls;
  /** Ask for one more frame. Nothing is drawn unless something calls this. */
  invalidate(): void;
  onFrame(update: FrameUpdate): void;
  /** Name of the nearest of these objects under a screen position. */
  pick(clientX: number, clientY: number, objects: Object3D[]): string | undefined;
}

const BACKGROUND = '#dfe2e6';
/** Keeps large high-density windows within reach of integrated graphics. */
const MAX_PIXELS = 2_200_000;
const SLOW_FRAME_MS = 21;
const FRAMES_PER_CHECK = 40;
const MIN_QUALITY = 0.7;
const VIEW_DIRECTION = new Vector3(0, 0.86, 0.72).normalize();

function createContactShadow(width: number, depth: number): Mesh {
  const pad = 1.5;
  const px = 40;
  const canvas = document.createElement('canvas');
  canvas.width = (width + pad * 2) * px;
  canvas.height = (depth + pad * 2) * px;
  const ctx = canvas.getContext('2d')!;
  // Drawn off-canvas so only its blurred shadow lands in the texture.
  ctx.shadowColor = '#000';
  ctx.shadowOffsetX = canvas.width * 2;
  for (const blur of [14, 50]) {
    ctx.shadowBlur = blur;
    ctx.globalAlpha = 0.3;
    ctx.fillRect(pad * px - canvas.width * 2, pad * px, width * px, depth * px);
  }
  const shadow = new Mesh(
    new PlaneGeometry(width + pad * 2, depth + pad * 2).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }),
  );
  shadow.position.y = 0.004;
  return shadow;
}

export function createStage(canvas: HTMLCanvasElement, boardWidth: number, boardDepth: number): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color(BACKGROUND);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.46;
  pmrem.dispose();

  const sun = new DirectionalLight('#fffaf3', 1.7);
  sun.position.set(-9, 12, -5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 6;
  sun.shadow.normalBias = 0.02;
  // Fits the board as the sun sees it, with room for the soft edge.
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -8, near: 1, far: 32 });
  scene.add(sun);

  const desk = new Mesh(
    // Only as big as the shadow can reach, because every pixel of it costs a shadow lookup.
    new PlaneGeometry(boardWidth + 5, boardDepth + 5).rotateX(-Math.PI / 2),
    // Draws only the shadow, so the desk blends into the background with no horizon line.
    new ShadowMaterial({ opacity: 0.13 }),
  );
  desk.receiveShadow = true;
  scene.add(desk, createContactShadow(boardWidth, boardDepth));

  const camera = new PerspectiveCamera(28, 1, 0.5, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.5, 0);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minPolarAngle = 0.1;
  controls.maxPolarAngle = 1.15;
  controls.minAzimuthAngle = -0.9;
  controls.maxAzimuthAngle = 0.9;

  let queued = false;
  let previous = 0;
  let quality = 1;
  const recent: number[] = [];
  /** Lowers the resolution a step if frames are slow for a while, not just once. */
  const checkSpeed = (gap: number) => {
    recent.push(gap);
    if (recent.length < FRAMES_PER_CHECK) return;
    const median = recent.sort((a, b) => a - b)[FRAMES_PER_CHECK / 2]!;
    recent.length = 0;
    if (median < SLOW_FRAME_MS || quality <= MIN_QUALITY) return;
    quality -= 0.15;
    resize();
  };
  const updates: FrameUpdate[] = [];
  const frame = (now: number) => {
    queued = false;
    // After an idle spell there is no previous frame to measure from.
    const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 1 / 60;
    if (previous) checkSpeed(now - previous);
    let active = false;
    for (const update of updates) active = update(dt) || active;
    if (active) invalidate();
    // With damping on, update() fires "change" while the camera is still gliding.
    controls.update();
    renderer.render(scene, camera);
    previous = queued ? now : 0;
  };
  const invalidate = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(frame);
  };
  controls.addEventListener('change', invalidate);

  let fitted = 0;
  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    const affordable = Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight));
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, affordable) * quality);
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();

    const halfFov = Math.tan((camera.fov * Math.PI) / 360);
    const distance =
      Math.max(boardWidth / (2 * halfFov * camera.aspect), boardDepth / (2 * halfFov)) * 1.12 + boardDepth / 3;
    controls.minDistance = distance * 0.35;
    controls.maxDistance = distance * 1.3;
    if (fitted === 0) camera.position.copy(VIEW_DIRECTION);
    else camera.position.sub(controls.target);
    // Keep the user's zoom level relative to the new best fit.
    const zoom = fitted === 0 ? 1 : camera.position.length() / fitted;
    camera.position.setLength(distance * zoom).add(controls.target);
    fitted = distance;
    invalidate();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const pick: Stage['pick'] = (clientX, clientY, objects) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(objects, false)[0]?.object.name;
  };

  return {
    scene,
    camera,
    renderer,
    controls,
    invalidate,
    onFrame: (update) => updates.push(update),
    pick,
  };
}
