// The worktop's own material: its picture on top, and what shows where it is cut.
import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import type { Look } from "@/lib/looks";

const NOISE = /* glsl */ `
  float wtHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float wtNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wtHash(i), wtHash(i + vec2(1, 0)), f.x), mix(wtHash(i + vec2(0, 1)), wtHash(i + vec2(1, 1)), f.x), f.y);
  }`;

/** End grain: the growth rings of each stave, in that stave's own colour. */
const END_GRAIN = /* glsl */ `
  float wtEnd = vCut.x > 0.5 ? smoothstep(0.45, 0.85, vCut.y) : 0.0;
  if (wtEnd > 0.0) {
    float m = mod((1.0 - vMapUv.y) * wtDeep, wtDeep);
    float a = 0.0, b = wtDeep, id = 0.0;
    for (int i = 0; i < WT_ROWS; i++) if (wtRows[i] <= m) { a = wtRows[i]; id = float(i); b = i + 1 < WT_ROWS ? wtRows[i + 1] : wtDeep; }
    vec2 q = vec2(m - (a + b) * 0.5, vCut.z);
    float h1 = wtHash(vec2(id, 3.1)), h2 = wtHash(vec2(id, 7.7)), h3 = wtHash(vec2(id, 1.3));
    vec2 heart = vec2((h1 - 0.5) * 170.0, h3 > 0.45 ? -(25.0 + h2 * 120.0) : 65.0 + h2 * 120.0);
    float r = length(q - heart) + (wtNoise(q * 0.09 + id) - 0.5) * 9.0;
    float gap = 2.6 + h2 * 3.0;
    float seen = clamp(1.4 - fwidth(r) / gap * 2.2, 0.0, 1.0);
    float ring = mix(0.5, smoothstep(0.1, 0.75, fract(r / gap)) * (1.0 - smoothstep(0.9, 1.0, fract(r / gap))), seen);
    float fine = clamp(1.0 - fwidth(q.x) * 1.6, 0.0, 1.0);
    float pores = (wtNoise(q * 3.1) - 0.5) * 0.12 * fine;
    vec3 own = texture2D(map, vMapUv, 6.0).rgb;
    own = mix(own, own * own / max(max(own.r, max(own.g, own.b)), 0.02), 0.35);
    vec3 cutEnd = own * (mix(0.70, 0.82, ring) + pores + (h1 - 0.5) * 0.08);
    float line = min(m - a, b - m);
    cutEnd *= mix(0.72, 1.0, smoothstep(0.0, 0.5 + fwidth(m), line));
    diffuseColor.rgb = mix(diffuseColor.rgb, cutEnd, wtEnd);
  }`;

/**
 * The room's light makes a surface look lighter than its picture, and its sheen greys the dark ones. Measured on
 * screen from above: screen = 1.3 x picture + 0.022. This takes most of that back, so what you see matches the
 * photo. White worktops are left bright, as they are in the shop's photos.
 */
const BALANCE = /* glsl */ `
  {
    float pale = smoothstep(0.42, 0.72, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
    float light = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.0001);
    // Work on brightness only, so dark browns stay brown. The sun is a little warm, so pale tops are cooled to match.
    float want = max(light - 0.014 * (1.0 - pale), light * 0.45) * mix(0.8, 0.97, pale);
    diffuseColor.rgb *= want / light * mix(vec3(1.0), vec3(0.985, 1.0, 1.03), pale);
  }`;

const CORE = /* glsl */ `
  if (vCut.x > 0.5) {
    vec2 q = vec2(vMapUv.x * 4000.0 + vMapUv.y * 1300.0, vCut.z);
    diffuseColor.rgb = wtCore * (0.98 + 0.04 * wtNoise(q * 2.0));
  }`;

const CHIPBOARD = /* glsl */ `
  if (vCut.x > 1.5) {
    vec2 q = vec2(vMapUv.x * 4000.0 + vMapUv.y * 1300.0, vCut.z);
    float chips = wtNoise(q * vec2(0.35, 0.9)) * 0.6 + wtNoise(q * vec2(0.9, 2.2) + 9.0) * 0.4;
    diffuseColor.rgb = mix(vec3(0.34, 0.21, 0.10), vec3(0.72, 0.53, 0.32), chips);
  }`;

/** One plain colour, as a picture, so every worktop goes through the same material. */
export function plainPicture(color: string): Texture {
  const c = new Color(color).convertLinearToSRGB();
  const px = [c.r, c.g, c.b].map((v) => Math.round(v * 255));
  const t = new DataTexture(new Uint8Array([...px, 255, ...px, 255, ...px, 255, ...px, 255]), 2, 2);
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Whether a worktop is dark overall, from its picture. */
export function isDark(map: Texture): boolean {
  let px: ArrayLike<number>;
  if (map instanceof DataTexture) px = map.image.data as Uint8Array;
  else {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const g = c.getContext("2d");
    if (!g) return false;
    g.drawImage(map.image as CanvasImageSource, 0, 0, 16, 16);
    px = g.getImageData(0, 0, 16, 16).data;
  }
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
  return sum / (px.length / 4) < 100;
}

export function surfaceMaterial(look: Look, map: Texture, sharpness: number): MeshStandardMaterial {
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = sharpness;
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  const m = new MeshStandardMaterial({ map, roughness: look.rough, metalness: 0, ...(look.bump ? { bumpMap: map, bumpScale: look.bump } : {}) });
  const cut = look.edge === "end-grain" ? END_GRAIN : look.edge === "core" ? CORE : look.edge === "chipboard" ? CHIPBOARD : "";
  const rows = look.rows ?? [0];
  m.customProgramCacheKey = () => `worktop-${look.edge}-${rows.length}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.wtDeep = { value: look.tile[1] };
    s.uniforms.wtRows = { value: rows };
    s.uniforms.wtCore = { value: new Color(look.core ?? "#ffffff") };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 cut;\nvarying vec3 vCut;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCut = cut;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n#define WT_ROWS ${rows.length}\nvarying vec3 vCut;\nuniform float wtDeep;\nuniform float wtRows[WT_ROWS];\nuniform vec3 wtCore;\n${NOISE}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n${cut}\n${BALANCE}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif (vCut.x > 0.5) roughnessFactor = max(roughnessFactor, 0.62);");
  };
  return m;
}
