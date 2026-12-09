/**
 * Real-time 3D render of Star Belt 001, styled as a studio product photo.
 * Vanilla three.js, imperative API, renders on demand only.
 * Units: 1 = 1 mm. Strap coordinates: x along the strap (R = 0, where the
 * leather leaves the buckle clip), y up (strap centreline y = 0), z toward camera.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { PAGE_BG, type BeltView, type Colorway, type Side } from "@/lib/colorways";

/* ---------- size M geometry (tech pack) ---------- */
const W = 35;
const HALF = W / 2;
const LAYER = { a: 1.0, core: 1.5, b: 1.0 };
const THICK = LAYER.a + LAYER.core + LAYER.b;
const HOLES = [0, 1, 2, 3, 4, 5].map((i) => 850 + (i - 2.5) * 25.5);
const HOLE_R = 2;
const TIP = HOLES[5] + 160;
/** 5 star cutouts, as in the renders. */
const STARS = [0, 1, 2, 3, 4].map((i) => 130 + i * 135);
const STAR_W = 25.5;
const BUCKLE_X = 8; // star centroid
const POST_X = 24;
const KEEPER_X = 65;
const ENGAGED = HOLES[2]; // tail fastened on hole 3 counted from the buckle

/* ---------- shapes ---------- */
function starVerts(w: number, rot = false): [number, number][] {
  // centred on the star's centroid (centre of the inner pentagon), not its bounding box
  const D = Math.PI / 180;
  const R = w / (2 * Math.cos(18 * D));
  const r = R * 0.382;
  const out: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = (90 - i * 36 + (rot ? 180 : 0)) * D;
    const rr = i % 2 ? r : R;
    out.push([rr * Math.cos(a), rr * Math.sin(a)]);
  }
  return out;
}

function roundedPath(path: THREE.Path, verts: [number, number][], ro: number, ri: number, cx = 0, cy = 0) {
  const n = verts.length;
  for (let i = 0; i < n; i++) {
    const p = verts[i];
    const prev = verts[(i - 1 + n) % n];
    const next = verts[(i + 1) % n];
    const rad = i % 2 ? ri : ro;
    const v1 = [prev[0] - p[0], prev[1] - p[1]];
    const v2 = [next[0] - p[0], next[1] - p[1]];
    const l1 = Math.hypot(v1[0], v1[1]);
    const l2 = Math.hypot(v2[0], v2[1]);
    const t = Math.min(rad, l1 * 0.45, l2 * 0.45);
    const a = [p[0] + (v1[0] / l1) * t + cx, p[1] + (v1[1] / l1) * t + cy];
    const b = [p[0] + (v2[0] / l2) * t + cx, p[1] + (v2[1] / l2) * t + cy];
    if (i === 0) path.moveTo(a[0], a[1]);
    else path.lineTo(a[0], a[1]);
    path.quadraticCurveTo(p[0] + cx, p[1] + cy, b[0], b[1]);
  }
  path.closePath();
}

type SegmentSpec = {
  /** strap position (mm from R) at the segment's left and right ends */
  p0: number;
  p1: number;
  /** scene x of strap position p: x = p + shift */
  shift: number;
  tip: boolean;
  /** skip stars left of this scene x (closed view: they would show beside the tail's tip) */
  starsFrom?: number;
};

/** One outline for every layer: stars and holes are cut through the whole strap. */
function stripShape(spec: SegmentSpec, rotStars: boolean): THREE.Shape {
  const x0 = spec.p0 + spec.shift;
  const x1 = spec.p1 + spec.shift;
  const s = new THREE.Shape();
  s.moveTo(x0, -HALF);
  if (spec.tip) {
    s.lineTo(x1 - HALF, -HALF);
    s.absarc(x1 - HALF, 0, HALF, -Math.PI / 2, Math.PI / 2, false);
  } else {
    s.lineTo(x1, -HALF);
    s.lineTo(x1, HALF);
  }
  s.lineTo(x0, HALF);
  s.lineTo(x0, -HALF);
  const inSeg = (p: number, m: number) => p - m > spec.p0 && p + m < spec.p1 - (spec.tip ? HALF : 0);
  for (const p of STARS) {
    if (!inSeg(p, STAR_W / 2 + 1)) continue;
    if (spec.starsFrom !== undefined && p + spec.shift < spec.starsFrom) continue;
    const h = new THREE.Path();
    roundedPath(h, starVerts(STAR_W, rotStars), 0.6, 0.4, p + spec.shift, 0);
    s.holes.push(h);
  }
  for (const p of HOLES) {
    if (!inSeg(p, HOLE_R + 0.5)) continue;
    const h = new THREE.Path();
    h.absarc(p + spec.shift, 0, HOLE_R, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return s;
}

/** Planar caps: tangent along +x, handedness from the cap's facing so normal maps work on both faces. */
function addPlanarTangents(geo: THREE.BufferGeometry) {
  const n = geo.getAttribute("normal");
  const t = new Float32Array(n.count * 4);
  for (let i = 0; i < n.count; i++) {
    t[i * 4] = 1;
    t[i * 4 + 3] = n.getZ(i) < 0 ? -1 : 1;
  }
  geo.setAttribute("tangent", new THREE.BufferAttribute(t, 4));
  return geo;
}

/* ---------- textures ---------- */
function loadTex(loader: THREE.TextureLoader, url: string, repeat: number, color = false) {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One crisp 4-point glint: thin tapered spikes and a tiny core, no halo. */
function glintTexture(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const m = S / 2;
  g.fillStyle = "#fff";
  // horizontal and vertical spike: four points
  for (const rot of [0, Math.PI / 2]) {
    g.save();
    g.translate(m, m);
    g.rotate(rot);
    g.beginPath();
    g.moveTo(-m, 0);
    g.lineTo(0, -3);
    g.lineTo(m, 0);
    g.lineTo(0, 3);
    g.closePath();
    g.fill();
    g.restore();
  }
  const core = g.createRadialGradient(m, m, 0, m, m, 10);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = core;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- easing ---------- */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** FLIP timing: the turn, then a short leather settle. */
const FLIP_TURN = 700;
const FLIP_SETTLE = 120;
export const FLIP_MS = FLIP_TURN + FLIP_SETTLE;

/** Keeper in a pivot on the strap stack's centre line, so it turns with the strap. */
function keeperPivot(keeper: THREE.Mesh, z: number, innerDepth: number) {
  const pivot = new THREE.Group();
  const centre = z - innerDepth / 2; // the keeper's opening spans z - innerDepth .. z
  pivot.position.set(0, 0, centre);
  keeper.position.z = z - centre;
  pivot.add(keeper);
  return pivot;
}
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

type Anim = { start: number; dur: number; step: (k: number) => void; done?: () => void };

export type BeltSceneOptions = {
  canvas: HTMLCanvasElement;
  colorway: Colorway;
  side: Side;
  view: BeltView;
  reducedMotion: boolean;
  /** debug: stretch every animation by this factor (?slow=20) to screenshot single frames */
  slow?: number;
  onFirstFrame?: () => void;
  preserveDrawingBuffer?: boolean;
};

export class BeltScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(15, 1, 10, 20000);
  private anims: Anim[] = [];
  private raf = 0;
  private needs = true;
  private first = true;
  private cw: Colorway;
  private side: Side;
  private view: BeltView;
  private reduced: boolean;
  private onFirstFrame?: () => void;

  private mats: {
    a: THREE.MeshPhysicalMaterial;
    b: THREE.MeshPhysicalMaterial;
    core: THREE.MeshPhysicalMaterial;
    edge: THREE.MeshStandardMaterial;
    hw: THREE.MeshPhysicalMaterial;
    buckle: THREE.MeshPhysicalMaterial;
  };
  private groups: Record<BeltView, { root: THREE.Group; straps: THREE.Group[]; turn: THREE.Group[] }>;
  private flipping = false;
  /** debug (?capture): freeze every animation at this many ms of its own time; null = run */
  debugHold: number | null = null;
  private flashFx: ReturnType<BeltScene["buildFlash"]>;
  private edgeLight: THREE.DirectionalLight;
  private slow: number;

  private key: THREE.SpotLight;
  private flashing = false;
  private disposed = false;
  private texturesReady = false;

  constructor(o: BeltSceneOptions) {
    this.cw = o.colorway;
    this.side = o.side;
    this.view = o.view;
    this.reduced = o.reducedMotion;
    this.slow = o.slow ?? 1;
    this.onFirstFrame = o.onFirstFrame;

    const r = new THREE.WebGLRenderer({
      canvas: o.canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: !!o.preserveDrawingBuffer,
      powerPreference: "high-performance",
    });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.setClearColor(new THREE.Color(PAGE_BG), 1);
    r.toneMapping = THREE.NeutralToneMapping;
    // calibrated so lit leather matches the hex in lib/colorways.ts (measured from screenshots)
    r.toneMappingExposure = 0.62;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = r;

    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;

    // lights: soft key upper left, cool rim from behind, low fill from the right
    const key = new THREE.SpotLight(0xffffff, 4.2, 0, 0.42, 1, 0);
    key.position.set(-260, 420, 520);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 6;
    key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.4;
    this.scene.add(key, key.target);
    this.key = key;
    const rim = new THREE.DirectionalLight(0xcdd8ff, 2.2);
    rim.position.set(80, 420, -380);
    const fill = new THREE.DirectionalLight(0xffffff, 0.35);
    fill.position.set(420, -80, 300);
    this.scene.add(rim, fill);
    // near-black leather only: light from straight above grazes the face but lights the strap's
    // top edge and the lower wall of every cutout, so outlines read against the page
    this.edgeLight = new THREE.DirectionalLight(0xffffff, 0);
    this.edgeLight.position.set(0, 1000, 160);
    this.scene.add(this.edgeLight);

    // materials
    // first frame waits for every texture: an unloaded roughness map samples as 0 (mirror)
    const manager = new THREE.LoadingManager(() => {
      this.texturesReady = true;
      this.invalidate();
    });
    const loader = new THREE.TextureLoader(manager);
    const nrm = loadTex(loader, "/textures/leather-normal.webp", 1 / 20);
    const rough = loadTex(loader, "/textures/leather-rough.webp", 1 / 20);
    const powder = loadTex(loader, "/textures/powder-normal.webp", 1 / 18);

    const leather = () =>
      new THREE.MeshPhysicalMaterial({
        roughness: 1,
        roughnessMap: rough,
        specularIntensity: 0.75,
        normalMap: nrm,
        normalScale: new THREE.Vector2(0.55, 0.55),
      });
    this.mats = {
      a: leather(),
      b: leather(),
      core: leather(),
      // matte painted edge: reads as the dark ring inside each cutout, no specular sliver
      edge: new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }),
      hw: new THREE.MeshPhysicalMaterial({
        roughness: 0.72,
        metalness: 0.25,
        normalMap: powder,
        normalScale: new THREE.Vector2(0.25, 0.25),
      }),
      buckle: new THREE.MeshPhysicalMaterial({
        roughness: 0.72,
        metalness: 0.25,
        normalMap: powder,
        normalScale: new THREE.Vector2(0.25, 0.25),
      }),
    };
    this.mats.core.normalScale.set(0.5, 0.5);

    this.groups = { closed: this.buildClosed(), flat: this.buildFlat() };
    this.scene.add(this.groups.closed.root, this.groups.flat.root);
    this.flashFx = this.buildFlash();

    this.applyColorway();
    this.applyView(false);
    this.applySide(false);
  }

  /* ---------- builders ---------- */
  private static LAYERS: ["b" | "core" | "a", number, number][] = [
    ["b", -THICK / 2, LAYER.b],
    ["core", -THICK / 2 + LAYER.b, LAYER.core],
    ["a", -THICK / 2 + LAYER.b + LAYER.core, LAYER.a],
  ];

  private layerGeo(spec: SegmentSpec, z: number, depth: number) {
    const bevel = { bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.18, bevelSegments: 2, curveSegments: 10 };
    // stars are cut point-up for whichever face is out (see recut)
    const geo = new THREE.ExtrudeGeometry(stripShape(spec, this.side === "b"), { depth: depth - 0.36, ...bevel });
    geo.translate(0, 0, z + 0.18);
    return addPlanarTangents(geo);
  }

  /**
   * Stars read point-up on both faces, as in the renders. A single through-cut flipped
   * over the long axis would land point-down, so the cut is re-oriented for the face
   * that is out, swapped at the edge-on frame where it can't be seen.
   */
  private recut() {
    this.litEdges();
    for (const g of [...this.groups.closed.straps, ...this.groups.flat.straps]) {
      g.children.forEach((m, i) => {
        const mesh = m as THREE.Mesh;
        const [, z, depth] = BeltScene.LAYERS[i];
        mesh.geometry.dispose();
        mesh.geometry = this.layerGeo(g.userData.spec, z, depth);
      });
    }
  }

  private strapMesh(spec: SegmentSpec): THREE.Group {
    const g = new THREE.Group();
    g.userData.spec = spec;
    for (const [name, z, depth] of BeltScene.LAYERS) {
      const geo = this.layerGeo(spec, z, depth);
      const capMat = name === "a" ? this.mats.a : name === "b" ? this.mats.b : this.mats.core;
      const mesh = new THREE.Mesh(geo, [capMat, this.mats.edge]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }

  private keeperMesh(innerDepth: number): THREE.Mesh {
    const wall = 1.4;
    const outer = new THREE.Shape();
    const ih = W + 0.8;
    const rrect = (p: THREE.Path, x: number, y: number, w: number, h: number, rr: number) => {
      p.moveTo(x + rr, y);
      p.lineTo(x + w - rr, y);
      p.quadraticCurveTo(x + w, y, x + w, y + rr);
      p.lineTo(x + w, y + h - rr);
      p.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      p.lineTo(x + rr, y + h);
      p.quadraticCurveTo(x, y + h, x, y + h - rr);
      p.lineTo(x, y + rr);
      p.quadraticCurveTo(x, y, x + rr, y);
    };
    // shape in (z, y) plane, extruded along x
    rrect(outer, -wall, -ih / 2 - wall, innerDepth + 2 * wall, ih + 2 * wall, 2.2);
    const hole = new THREE.Path();
    rrect(hole, 0, -ih / 2, innerDepth, ih, 0.8);
    outer.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(outer, { depth: 8.2, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 3, curveSegments: 6 });
    // rotate: extrude axis -> x, shape x -> -z (a proper rotation keeps faces outward)
    geo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1));
    const m = new THREE.Mesh(geo, this.mats.hw);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  private buckleMesh(): THREE.Group {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    roundedPath(s, starVerts(78), 2.4, 1.6);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 2.6, bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.7, bevelSegments: 5, curveSegments: 10 });
    addPlanarTangents(geo);
    const m = new THREE.Mesh(geo, this.mats.buckle);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    g.userData.front = 2.6 + 0.45;
    return g;
  }

  private buildClosed() {
    const root = new THREE.Group();
    // strap start: from inside the clip (R-40) to off frame on the right
    const tailTip = TIP + POST_X - ENGAGED;
    const start = this.strapMesh({ p0: -40, p1: 760, shift: 0, tip: false, starsFrom: tailTip + STAR_W });
    start.position.set(0, 0, THICK / 2);
    // tail: comes in from the left, fastened on hole 3 at the post, ends in its tip right of the keeper
    const shift = POST_X - ENGAGED;
    const tail = this.strapMesh({ p0: -760 - shift, p1: TIP, shift, tip: true });
    tail.position.set(0, 0, THICK + 0.3 + THICK / 2);
    const keeper = this.keeperMesh(THICK * 2 + 0.6);
    keeper.position.set(KEEPER_X - 4.1, 0, 0);
    const kp = keeperPivot(keeper, THICK * 2 + 0.6 - 0.2, THICK * 2 + 0.6);
    const buckle = this.buckleMesh();
    buckle.position.set(BUCKLE_X, 0, THICK * 2 + 0.3 + 1.2);
    root.add(start, tail, kp, buckle);
    root.userData = { buckle, focus: new THREE.Vector3(BUCKLE_X, 0, 0) };
    return { root, straps: [start, tail], turn: [start, tail, kp] };
  }

  private buildFlat() {
    const root = new THREE.Group();
    // starts under the buckle so its cut end never shows beside the star
    const strap = this.strapMesh({ p0: -4, p1: TIP, shift: 0, tip: true });
    strap.position.set(0, 0, THICK / 2);
    const keeper = this.keeperMesh(THICK + 0.6);
    keeper.position.set(KEEPER_X - 4.1, 0, 0);
    const kp = keeperPivot(keeper, THICK + 0.6 - 0.3, THICK + 0.6);
    const buckle = this.buckleMesh();
    buckle.position.set(BUCKLE_X, 0, THICK + 1.2);
    root.add(strap, kp, buckle);
    root.userData = { buckle, focus: new THREE.Vector3((BUCKLE_X - 42 + TIP) / 2, 0, 0) };
    return { root, straps: [strap], turn: [strap, kp] };
  }

  /**
   * FLASH, built from light only: the buckle's edges and bevels catch light, a band of sheen
   * glides diagonally across the satin face, and crisp 4-point glints pop on two tips.
   */
  private buildFlash() {
    // edges and bevels: brightened inside the buckle material only, so the leather is untouched.
    // Bevels tilt away from the camera, so the term is ~0 on the flat face and strong on the edges.
    const edge = { value: 0 };
    // sheen: a soft diagonal band (buckle space, mm) at position uSweep, strength uSheen, on the face only
    const sheen = { value: 0 };
    const sweepAt = { value: 0 };
    this.mats.buckle.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uEdge: edge, uSheen: sheen, uSweep: sweepAt });
      sh.vertexShader = sh.vertexShader
        .replace("void main() {", "varying vec2 vStarXY;\nvoid main() {")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vStarXY = position.xy;");
      sh.fragmentShader = sh.fragmentShader
        .replace("void main() {", "uniform float uEdge;\nuniform float uSheen;\nuniform float uSweep;\nvarying vec2 vStarXY;\nvoid main() {")
        .replace(
          "#include <emissivemap_fragment>",
          [
            "#include <emissivemap_fragment>",
            "  float rimK = 1.0 - abs(normalize(vNormal).z);",
            "  float band = exp(-pow((dot(vStarXY, vec2(0.8, 0.6)) - uSweep) / 9.0, 2.0));",
            "  totalEmissiveRadiance += vec3(uEdge * rimK + uSheen * band * (1.0 - rimK));",
          ].join("\n"),
        );
    };
    // point light close to the face: a soft specular streak on satin metal, no spotlight disc
    const sweep = new THREE.PointLight(0xffffff, 0, 0, 2);
    this.scene.add(sweep);
    const glint = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glintTexture(), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0, rotation: 0.12 }),
    );
    glint.renderOrder = 10;
    const glint2 = glint.clone();
    glint2.material = glint.material.clone();
    glint2.material.rotation = -0.2;
    this.scene.add(glint, glint2);
    return { edge, sheen, sweepAt, sweep, glint, glint2 };
  }

  /* ---------- state ---------- */
  private applyColorway() {
    const c = this.cw;
    this.mats.a.color.set(c.a.c);
    this.mats.b.color.set(c.b.c);
    // near-black leather vanishes on the page: stronger grain highlights and a soft rim on the edges
    for (const m of [this.mats.a, this.mats.b]) {
      const dark = m.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.15;
      m.normalScale.setScalar((dark ? 1 : 0.55) * (this.view === "flat" ? 2.5 : 1));
      m.specularIntensity = dark ? 1.6 : 0.75;
      // never exactly 0: toggling sheen recompiles the shader and the strap drops out for a few frames
      m.sheen = dark ? 1 : 0.001;
      m.sheenColor.set(0x8a8a8a);
      m.sheenRoughness = 0.4;
    }
    this.mats.core.color.set(c.edge);
    this.mats.edge.color.set(c.edge);
    this.mats.hw.color.set(c.hw);
    this.mats.buckle.color.set(c.hw);
    const light = new THREE.Color(c.hw).getHSL({ h: 0, s: 0, l: 0 }).l > 0.4;
    // satin, not chalky: gives the flash something to reflect
    for (const m of [this.mats.hw, this.mats.buckle]) {
      m.roughness = light ? 0.5 : 0.48;
      m.metalness = light ? 0.2 : 0.55;
    }
    this.litEdges();
    this.invalidate();
  }

  /** Resting edge light on black hardware so the star's outline reads on the page. */
  private get edgeRest() {
    return new THREE.Color(this.cw.hw).getHSL({ h: 0, s: 0, l: 0 }).l > 0.4 ? 0 : 0.3;
  }

  private litEdges() {
    this.flashFx.edge.value = this.edgeRest;
    const face = this.side === "a" ? this.cw.a : this.cw.b;
    const dark = new THREE.Color(face.c).getHSL({ h: 0, s: 0, l: 0 }).l < 0.15;
    this.edgeLight.intensity = dark ? 2.6 : 0;
  }

  /**
   * FLIP: strap, cutouts, holes, tip and keeper turn 180° about the strap's long axis, passing
   * edge-on at the midpoint. Fixed lights do the shading: the outgoing face darkens as it turns
   * away, the painted edge catches a highlight edge-on, the incoming face brightens. The buckle
   * lifts clear and tilts with the turn, then lands back exactly upright.
   */
  private applySide(animate: boolean) {
    const target = this.side === "a" ? 0 : Math.PI;
    const turn = [...this.groups.closed.turn, ...this.groups.flat.turn];
    const buckles = [this.groups.closed.root.userData.buckle, this.groups.flat.root.userData.buckle] as THREE.Group[];
    for (const g of [...turn, ...buckles]) g.userData.z0 ??= g.position.z;
    if (!animate || this.reduced) {
      this.recut();
      turn.forEach((g) => (g.rotation.x = target));
      this.invalidate();
      return;
    }
    const from = turn[0].rotation.x;
    const edge = this.mats.edge;
    edge.emissive.set(0xffffff);
    let cut = false;
    this.flipping = true;
    this.run(
      FLIP_MS,
      (k) => {
        const t = k * FLIP_MS;
        const e = easeInOut(clamp01(t / FLIP_TURN));
        const s = Math.sin(Math.PI * e); // 0 flat, 1 edge-on
        if (!cut && e >= 0.5) {
          cut = true;
          this.recut(); // edge-on: the swap can't be seen
        }
        // leather settle: a 0.6 mm landing dip after the turn, no bounce
        const settle = t > FLIP_TURN ? Math.sin((Math.PI * (t - FLIP_TURN)) / FLIP_SETTLE) : 0;
        for (const g of turn) {
          g.rotation.x = from + (target - from) * e;
          g.position.z = g.userData.z0 - 0.6 * settle;
        }
        // the swinging strap half reaches 17.5 mm toward the camera: lift the buckle clear of it
        for (const b of buckles) {
          b.position.z = b.userData.z0 + 19 * s;
          b.rotation.x = -0.3 * s;
        }
        edge.emissiveIntensity = 0.2 * s ** 8; // edge catches light only near edge-on
      },
      () => {
        for (const b of buckles) {
          b.position.z = b.userData.z0;
          b.rotation.x = 0;
        }
        edge.emissiveIntensity = 0;
        this.flipping = false;
        this.invalidate();
      },
    );
  }

  private frame() {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const aspect = w / h;
    this.camera.aspect = aspect;
    const mobile = w < 560;
    // closed: fixed buckle scale in px per mm, strap runs to the screen edges
    // flat: whole belt fits inside the content column (max 1100 px)
    // flat on phone: buckle end only, strap about 40 px tall (35 mm); the tip and holes run off the right
    const visibleW = this.view === "closed" ? w / (mobile ? 1.75 : 3.6) : mobile ? (w * W) / 40 : (1180 * w) / Math.min(w, 1100);
    const visibleH = Math.max(visibleW / aspect, this.view === "closed" ? 118 : 60);
    const vfov = (this.camera.fov * Math.PI) / 180;
    const dist = visibleH / 2 / Math.tan(vfov / 2);
    const focus = (this.groups[this.view].root.userData.focus as THREE.Vector3).clone();
    if (mobile && this.view === "flat") focus.x = -48 + visibleW / 2;
    const tilt = 5 * (Math.PI / 180);
    this.camera.position.set(focus.x, focus.y + Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    this.camera.lookAt(focus.x, focus.y, 0);
    this.camera.updateProjectionMatrix();
    const far = this.view === "closed" ? 1 : 1.9;
    this.key.target.position.copy(focus);
    // FLAT: aim the key toward the buckle end so light falls off gently toward the tip, like a photo
    if (this.view === "flat") this.key.target.position.x = focus.x - 140;
    this.key.position.set(focus.x - 260 * far, 420 * far, 520 * far);
    this.key.angle = this.view === "closed" ? 0.42 : 0.56;
    this.key.shadow.camera.near = 50;
    this.key.shadow.camera.far = 6000;
    this.key.shadow.camera.updateProjectionMatrix();
    return { w, h };
  }

  private applyView(animate: boolean) {
    this.groups.closed.root.visible = this.view === "closed";
    this.groups.flat.root.visible = this.view === "flat";
    this.applyColorway();
    this.resize();
    if (animate) this.invalidate();
  }

  /* ---------- public API ---------- */
  setColorway(c: Colorway) {
    this.cw = c;
    this.applyColorway();
  }
  setSide(s: Side, animate = true) {
    if (s === this.side) return;
    this.side = s;
    this.applySide(animate);
  }
  setView(v: BeltView) {
    if (v === this.view) return;
    this.view = v;
    this.applyView(true);
  }
  setReducedMotion(r: boolean) {
    this.reduced = r;
  }
  get isAnimating() {
    return this.anims.length > 0;
  }
  /** True while a FLIP is turning: extra FLIP and colorway clicks are ignored. */
  get isFlipping() {
    return this.flipping;
  }

  flash() {
    if (this.reduced || this.flashing) return;
    this.flashing = true;
    const { edge, sheen, sweepAt, sweep, glint, glint2 } = this.flashFx;
    const bg = this.groups[this.view].root.userData.buckle as THREE.Group;
    const b = bg.position;
    const front = b.z + (bg.userData.front as number);
    // champagne metal reflects far more than black: same visible effect on both
    const light = new THREE.Color(this.cw.hw).getHSL({ h: 0, s: 0, l: 0 }).l > 0.4;
    const E = light ? 9 : 30; // edges near white at the peak
    const H = light ? 0.45 : 1.1; // sheen band
    const S = light ? 16000 : 70000; // point light: small lift on the leather around the buckle
    glint.position.set(b.x, b.y + 36.5, front + 1); // top tip
    glint2.position.set(b.x + 34.7, b.y + 11.3, front + 1); // right arm tip
    // fast in (60 ms), slower fade (500 ms)
    const IN = 60;
    const T = IN + 500;
    this.run(
      T,
      (k) => {
        const t = k * T;
        const env = t < IN ? t / IN : (1 - (t - IN) / 500) ** 2;
        edge.value = this.edgeRest + E * env;
        sheen.value = H * env;
        sweepAt.value = -45 + 90 * easeInOut(k); // glides lower-left to upper-right
        sweep.position.set(b.x - 60 + 120 * k, b.y + 25, front + 90);
        sweep.intensity = S * env;
        // short and sharp; the second, smaller glint trails by 25 ms
        const pop = (t0: number) => (t0 < 0 ? 0 : t0 < IN ? t0 / IN : Math.max(0, 1 - (t0 - IN) / 260) ** 2);
        const g1 = pop(t);
        const g2 = pop(t - 25) * 0.8;
        glint.material.opacity = g1;
        glint.scale.setScalar(40 * (0.7 + 0.3 * g1));
        glint2.material.opacity = g2;
        glint2.scale.setScalar(24 * (0.7 + 0.3 * g2));
      },
      () => {
        edge.value = this.edgeRest;
        sheen.value = 0;
        sweep.intensity = 0;
        glint.material.opacity = 0;
        glint2.material.opacity = 0;
        this.flashing = false;
        this.invalidate();
      },
    );
  }

  resize() {
    const canvas = this.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    this.renderer.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false);
    this.frame();
    this.invalidate();
  }

  /** Render one frame now (used for capturing stills). */
  renderNow() {
    this.renderer.render(this.scene, this.camera);
  }

  private run(dur: number, step: (k: number) => void, done?: () => void) {
    this.anims.push({ start: performance.now(), dur: dur * this.slow, step, done });
    this.invalidate();
  }

  invalidate() {
    this.needs = true;
    if (!this.raf && !this.disposed) this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (this.disposed) return;
    const live: Anim[] = [];
    for (const a of this.anims) {
      const el = this.debugHold === null ? now - a.start : Math.min(now - a.start, this.debugHold * this.slow);
      const k = clamp01(el / a.dur);
      a.step(k);
      if (k < 1) live.push(a);
      else a.done?.();
    }
    this.anims = live;
    if (!this.texturesReady) return;
    this.renderer.render(this.scene, this.camera);
    if (this.first) {
      this.first = false;
      this.onFirstFrame?.();
    }
    this.needs = false;
    if (this.anims.length || this.flashing) this.raf = requestAnimationFrame(this.tick);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.renderer.dispose();
  }
}
