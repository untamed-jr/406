/**
 * The 3D tour's placeholder lodge room, built from plain shapes so it costs
 * nothing but three.js itself. The scan of the real lodge room will replace
 * buildRoom; the camera, controls and page stay as they are.
 *
 * This module is only ever loaded by a dynamic import, after the visitor
 * asks for the tour, so three.js never weighs on any other page.
 */
import {
  BackSide,
  BoxGeometry,
  CylinderGeometry,
  Color,
  DataTexture,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  NearestFilter,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import { cameraPosition, KEYS, move, START, TARGET, type View } from './tour-view';

const NIGHT = new Color('#110c07');
const STONE = '#3b3024';
const GOLD = '#c9a25b';
const CANDLE = '#ffd9a0';

/** A two-by-two checker texture: the mosaic pavement, one tile per texel. */
function checker(tilesAcross: number, tilesDown: number) {
  const light = [214, 204, 186, 255];
  const dark = [22, 19, 16, 255];
  const texture = new DataTexture(
    new Uint8Array([...light, ...dark, ...dark, ...light]),
    2,
    2,
    RGBAFormat,
  );
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = NearestFilter;
  texture.repeat.set(tilesAcross / 2, tilesDown / 2);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const stone = (color: string, roughness = 0.9) => new MeshStandardMaterial({ color, roughness });

/** Room size in metres: 12 wide, 20 long (West to East), 6 high. */
function buildRoom() {
  const room = new Group();
  const width = 12;
  const length = 20;
  const height = 6;

  const floor = new Mesh(new PlaneGeometry(width, length), stone('#2a2219'));
  floor.rotation.x = -Math.PI / 2;
  room.add(floor);

  const pavement = new Mesh(
    new PlaneGeometry(6, 12),
    new MeshStandardMaterial({ map: checker(6, 12), roughness: 0.6 }),
  );
  pavement.rotation.x = -Math.PI / 2;
  pavement.position.y = 0.005;
  room.add(pavement);

  // Walls and ceiling: the inside of a box.
  const shell = new Mesh(new BoxGeometry(width, height, length), stone(STONE));
  shell.material.side = BackSide;
  shell.position.y = height / 2;
  room.add(shell);

  // The altar at the centre of the room.
  const altar = new Mesh(new BoxGeometry(1, 1, 1), stone('#5a4630', 0.7));
  altar.position.set(TARGET.x, 0.5, TARGET.z);
  room.add(altar);

  // A raised platform in the East.
  const dais = new Mesh(new BoxGeometry(5, 0.45, 2.5), stone('#4a3b2a'));
  dais.position.set(0, 0.225, length / 2 - 1.25);
  room.add(dais);

  // Two pillars by the West door.
  for (const x of [-1.8, 1.8]) {
    const pillar = new Mesh(new CylinderGeometry(0.32, 0.36, 4.2, 24), stone('#6b5841', 0.6));
    pillar.position.set(x, 2.1, -length / 2 + 1.5);
    const capital = new Mesh(new CylinderGeometry(0.45, 0.35, 0.4, 24), stone(GOLD, 0.5));
    capital.position.set(x, 4.4, -length / 2 + 1.5);
    room.add(pillar, capital);
  }

  room.add(new HemisphereLight('#c9d6ff', '#1c150e', 0.9));
  // A soft light from the West door, so faces turned toward the visitor are not black.
  const west = new PointLight('#e7c98d', 10, 22, 1.4);
  west.position.set(0, 2.4, -length / 2 + 2);
  room.add(west);
  const east = new PointLight(CANDLE, 40, 24, 1.6);
  east.position.set(0, 3.5, length / 2 - 2);
  const centre = new PointLight(CANDLE, 18, 10, 1.8);
  centre.position.set(0, 2.6, 0);
  room.add(east, centre);
  return room;
}

export type Tour = {
  /** Moves the view by the given amounts, as the buttons and keys do. */
  nudge(change: Partial<View>): void;
  reset(): void;
};

/** Starts the tour in a canvas. Throws when the browser cannot draw WebGL. */
export function startTour(canvas: HTMLCanvasElement): Tour {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new Scene();
  scene.background = NIGHT;
  scene.add(buildRoom());
  const camera = new PerspectiveCamera(60, 1, 0.1, 60);

  let view = START;
  let frame = 0;
  const render = () => {
    frame = 0;
    const { x, y, z } = cameraPosition(view);
    camera.position.set(x, y, z);
    camera.lookAt(TARGET.x, TARGET.y, TARGET.z);
    renderer.render(scene, camera);
    canvas.dataset.view = `${view.yaw.toFixed(2)} ${view.pitch.toFixed(2)} ${view.distance.toFixed(2)}`;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };
  const nudge = (change: Partial<View>) => {
    view = move(view, change);
    schedule();
  };

  new ResizeObserver(() => {
    const { width, height } = canvas.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    schedule();
  }).observe(canvas);

  // Drag to look around. The view only changes while a pointer is held.
  let last: { x: number; y: number } | undefined;
  canvas.addEventListener('pointerdown', (event) => {
    last = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!last) return;
    const scale = 4 / Math.max(1, canvas.clientWidth);
    nudge({ yaw: (event.clientX - last.x) * scale, pitch: (event.clientY - last.y) * scale });
    last = { x: event.clientX, y: event.clientY };
  });
  const release = () => (last = undefined);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  canvas.addEventListener('keydown', (event) => {
    const change = KEYS[event.key];
    if (!change) return;
    event.preventDefault();
    nudge(change);
  });

  schedule();
  return {
    nudge,
    reset: () => {
      view = START;
      schedule();
    },
  };
}
