/**
 * Placeholder artwork for the home page film, drawn live on a canvas so it
 * costs no downloads. The camera walks between the two pillars of the porch,
 * over the mosaic pavement and through a doorway into a lodge room, ending in
 * front of the altar facing the East. The finished film will be frames
 * rendered from the lodge room scan; it replaces this module, not the page.
 */

export type Projected = { x: number; y: number; scale: number };

/** World units are metres. The floor is y = 0; the camera looks down +z. */
const EYE = 1.6;
const NEAR = 0.25;
const FAR = 46;

export const CAMERA_START = 0;
export const CAMERA_END = 24.5;
const DOOR_Z = 16;
const PILLAR_Z = 9.5;
const ALTAR_Z = 31;
const EAST_Z = 42;

/** Smooth start and stop, so the walk eases in and settles at the altar. */
export const ease = (t: number) => t * t * (3 - 2 * t);

export function cameraZ(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return CAMERA_START + (CAMERA_END - CAMERA_START) * ease(p);
}

/** Perspective projection of a world point for a camera at z = camZ. */
export function project(
  x: number,
  y: number,
  z: number,
  camZ: number,
  width: number,
  height: number,
): Projected | undefined {
  const depth = z - camZ;
  if (depth < NEAR) return undefined;
  const focal = Math.max(width, height * 0.75) * 0.62;
  const scale = focal / depth;
  return { x: width / 2 + x * scale, y: height * 0.5 + (EYE - y) * scale, scale };
}

type RGB = readonly [number, number, number];
const FOG: RGB = [17, 12, 7]; // --color-night-stone
const LIGHT: RGB = [231, 201, 141]; // --color-gold-light
const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const css = ([r, g, b]: RGB, alpha = 1) =>
  `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;

/** How much of a surface's own colour survives the haze at a distance. */
const fogged = (base: RGB, depth: number, glow = 0) => {
  const visibility = Math.exp(-depth / 15);
  return mix(mix(FOG, base, visibility), LIGHT, glow * visibility * 0.35);
};

function quad(ctx: CanvasRenderingContext2D, points: Projected[], fill: string) {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function floor(ctx: CanvasRenderingContext2D, camZ: number, w: number, h: number) {
  const tile = 1;
  const first = Math.floor(camZ + NEAR);
  for (let z = Math.min(FAR + camZ, EAST_Z) - tile; z >= first; z -= tile) {
    const z0 = Math.max(z, camZ + NEAR);
    const z1 = z + tile;
    if (z1 <= z0) continue;
    // The pavement runs down the middle; plain stone either side of it.
    for (let x = -8; x < 8; x += tile) {
      const corners = [
        project(x, 0, z0, camZ, w, h),
        project(x + tile, 0, z0, camZ, w, h),
        project(x + tile, 0, z1, camZ, w, h),
        project(x, 0, z1, camZ, w, h),
      ];
      if (corners.some((c) => !c)) continue;
      const pavement = Math.abs(x + 0.5) < 3;
      const light = (Math.round(x) + Math.round(z)) % 2 === 0;
      const base: RGB = pavement ? (light ? [214, 204, 186] : [22, 19, 16]) : [52, 43, 33];
      const glow = Math.max(0, 1 - Math.abs(x + 0.5) / 6) * (z > DOOR_Z ? 0.9 : 0.4);
      quad(ctx, corners as Projected[], css(fogged(base, (z0 + z1) / 2 - camZ, glow)));
    }
  }
}

function pillar(ctx: CanvasRenderingContext2D, x: number, camZ: number, w: number, h: number) {
  const radius = 0.55;
  const height = 8.5;
  const base = project(x, 0, PILLAR_Z, camZ, w, h);
  const top = project(x, height, PILLAR_Z, camZ, w, h);
  if (!base || !top) return;
  const r = radius * base.scale;
  const depth = PILLAR_Z - camZ;
  const shaft = ctx.createLinearGradient(base.x - r, 0, base.x + r, 0);
  const lit = fogged([120, 98, 70], depth, 0.6);
  const dark = fogged([20, 16, 12], depth);
  // Lit from the centre line, where the East light comes from.
  const towardCentre = x < 0 ? 1 : 0;
  shaft.addColorStop(0, css(towardCentre ? dark : lit));
  shaft.addColorStop(0.5, css(mix(dark, lit, 0.6)));
  shaft.addColorStop(1, css(towardCentre ? lit : dark));
  ctx.fillStyle = shaft;
  ctx.fillRect(base.x - r, top.y, r * 2, base.y - top.y);
  // Plinth and capital, slightly wider than the shaft.
  ctx.fillStyle = css(fogged([70, 58, 44], depth, 0.3));
  ctx.fillRect(base.x - r * 1.3, base.y - 0.45 * base.scale, r * 2.6, 0.45 * base.scale);
  ctx.fillRect(top.x - r * 1.35, top.y - 0.7 * top.scale, r * 2.7, 0.7 * top.scale);
}

function doorWall(ctx: CanvasRenderingContext2D, camZ: number, w: number, h: number) {
  const depth = DOOR_Z - camZ;
  if (depth < NEAR) return;
  const stone = css(fogged([44, 36, 27], depth, 0.15));
  const p = (x: number, y: number) => project(x, y, DOOR_Z, camZ, w, h) as Projected;
  const door = 1.5;
  const lintel = 4.6;
  quad(ctx, [p(-40, 0), p(-door, 0), p(-door, 30), p(-40, 30)], stone);
  quad(ctx, [p(door, 0), p(40, 0), p(40, 30), p(door, 30)], stone);
  quad(ctx, [p(-door, lintel), p(door, lintel), p(door, 30), p(-door, 30)], stone);
}

function altar(ctx: CanvasRenderingContext2D, camZ: number, w: number, h: number) {
  const depth = ALTAR_Z - camZ;
  const half = 0.55;
  const height = 1.05;
  const front = [
    project(-half, 0, ALTAR_Z, camZ, w, h),
    project(half, 0, ALTAR_Z, camZ, w, h),
    project(half, height, ALTAR_Z, camZ, w, h),
    project(-half, height, ALTAR_Z, camZ, w, h),
  ];
  const top = [
    project(-half, height, ALTAR_Z, camZ, w, h),
    project(half, height, ALTAR_Z, camZ, w, h),
    project(half, height, ALTAR_Z + 0.8, camZ, w, h),
    project(-half, height, ALTAR_Z + 0.8, camZ, w, h),
  ];
  if ([...front, ...top].some((c) => !c)) return;
  quad(ctx, top as Projected[], css(fogged([150, 120, 80], depth, 1)));
  quad(ctx, front as Projected[], css(fogged([36, 29, 22], depth, 0.2)));
  // A small warm light resting on the altar.
  const centre = project(0, height + 0.12, ALTAR_Z + 0.4, camZ, w, h) as Projected;
  const halo = ctx.createRadialGradient(
    centre.x,
    centre.y,
    0,
    centre.x,
    centre.y,
    1.6 * centre.scale,
  );
  halo.addColorStop(0, css(LIGHT, 0.55));
  halo.addColorStop(1, css(LIGHT, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(
    centre.x - 2 * centre.scale,
    centre.y - 2 * centre.scale,
    4 * centre.scale,
    4 * centre.scale,
  );
}

/** Draws the film at `progress` (0 to 1) into a canvas of `w` by `h` pixels. */
export function drawFilm(ctx: CanvasRenderingContext2D, progress: number, w: number, h: number) {
  const camZ = cameraZ(progress);
  const inside = camZ > DOOR_Z;

  // Sky and walls: near black, warming toward the East.
  ctx.fillStyle = css(FOG);
  ctx.fillRect(0, 0, w, h);
  const horizon = project(0, EYE, FAR + camZ, camZ, w, h)?.y ?? h / 2;
  const glowStrength = inside ? 0.5 : 0.22 + 0.2 * (camZ / DOOR_Z);
  const glow = ctx.createRadialGradient(w / 2, horizon, 0, w / 2, horizon, Math.max(w, h) * 0.75);
  glow.addColorStop(0, css(LIGHT, glowStrength));
  glow.addColorStop(0.35, css(LIGHT, glowStrength * 0.25));
  glow.addColorStop(1, css(LIGHT, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  floor(ctx, camZ, w, h);
  altar(ctx, camZ, w, h);
  doorWall(ctx, camZ, w, h);
  pillar(ctx, -2.3, camZ, w, h);
  pillar(ctx, 2.3, camZ, w, h);

  // Vignette, so the copy over the edges stays readable.
  const vignette = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.3,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.8,
  );
  vignette.addColorStop(0, css(FOG, 0));
  vignette.addColorStop(1, css(FOG, 0.85));
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}
