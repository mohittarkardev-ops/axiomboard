import * as THREE from "three";
import { ensureContrastColor } from "@/engine/contrast";
import { Model3DElement } from "@/engine/types";
import { renderSolid3D as renderFallback2D } from "./solid3dEngine";

interface CachedRender {
  key: string;
  canvas: HTMLCanvasElement;
  labels: Array<{ x: number; y: number; text: string; color: string }>;
  helperLines: Array<{
    ax: number;
    ay: number;
    bx: number;
    by: number;
    color: string;
    dashed: boolean;
  }>;
  sectorArc?: {
    cx: number;
    cy: number;
    radius: number;
    startAngle: number;
    endAngle: number;
    label: string;
    color: string;
  };
}

interface CachedGeometry {
  shapeKey: string;
  fullKey: string;
  root: THREE.Group;
  solidMeshes: THREE.Mesh[];
  helpers: Helper3DSpec[];
  sectorArcSpec?: SectorArc3DSpec;
  minY: number;
  maxRadius: number;
}

let sharedRenderer: THREE.WebGLRenderer | null = null;
let webglUnavailable = false;
let shadowTexture: THREE.CanvasTexture | null = null;
let studioEnvTexture: THREE.Texture | null = null;
const renderCache = new Map<string, CachedRender>();
const geometryCache = new Map<string, CachedGeometry>();

/**
 * Evict cached 3D geometries and offscreen canvases for deleted elements or closed boards.
 */
export function pruneThreeCaches(activeIds: Set<string>): void {
  for (const [id, geom] of geometryCache.entries()) {
    if (!activeIds.has(id)) {
      disposeGroup(geom.root);
      geometryCache.delete(id);
    }
  }
  for (const id of renderCache.keys()) {
    if (!activeIds.has(id)) {
      renderCache.delete(id);
    }
  }
}

function getSharedRenderer(): THREE.WebGLRenderer | null {
  if (webglUnavailable || typeof document === "undefined") return null;
  if (sharedRenderer) return sharedRenderer;
  try {
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.localClippingEnabled = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    sharedRenderer = renderer;
    return renderer;
  } catch {
    webglUnavailable = true;
    return null;
  }
}

/**
 * Synthesize and cache a softbox studio reflection environment so curved and
 * beveled 3D math solids match the frosted 3D studio icon aesthetic.
 */
function getStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (studioEnvTexture) return studioEnvTexture;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, 128);
  skyGrad.addColorStop(0, "#ffffff");
  skyGrad.addColorStop(0.38, "#f0fdf4");
  skyGrad.addColorStop(0.54, "#e2e8f0");
  skyGrad.addColorStop(1, "#94a3b8");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 256, 128);

  // Soft overhead rectangular key softbox
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.beginPath();
  ctx.roundRect(42, 12, 86, 36, 12);
  ctx.fill();

  // Cool emerald-cyan rim bounce patch
  const rimGrad = ctx.createRadialGradient(204, 48, 2, 204, 48, 42);
  rimGrad.addColorStop(0, "rgba(209, 250, 229, 0.95)");
  rimGrad.addColorStop(1, "rgba(209, 250, 229, 0)");
  ctx.fillStyle = rimGrad;
  ctx.fillRect(156, 6, 96, 84);

  const eqTex = new THREE.CanvasTexture(c);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRt = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();

  studioEnvTexture = envRt.texture;
  return studioEnvTexture;
}

function getShadowTexture(): THREE.CanvasTexture {
  if (shadowTexture) return shadowTexture;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 52);
  grad.addColorStop(0, "rgba(15, 23, 42, 0.16)");
  grad.addColorStop(0.45, "rgba(15, 23, 42, 0.06)");
  grad.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  shadowTexture = new THREE.CanvasTexture(c);
  return shadowTexture;
}

function createPolygonGeometry(pts: THREE.Vector3[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  for (let i = 1; i < pts.length - 1; i++) {
    positions.push(
      pts[0].x,
      pts[0].y,
      pts[0].z,
      pts[i].x,
      pts[i].y,
      pts[i].z,
      pts[i + 1].x,
      pts[i + 1].y,
      pts[i + 1].z
    );
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function rotatePointAroundAxis(
  p: THREE.Vector3,
  origin: THREE.Vector3,
  axisUnit: THREE.Vector3,
  angle: number
): THREE.Vector3 {
  if (Math.abs(angle) < 1e-6) return p.clone();
  return p.clone().sub(origin).applyAxisAngle(axisUnit, angle).add(origin);
}

function rotateOutward(
  p: THREE.Vector3,
  hingeA: THREE.Vector3,
  hingeB: THREE.Vector3,
  baseCenter: THREE.Vector3,
  angle: number
): THREE.Vector3 {
  if (Math.abs(angle) < 1e-6) return p.clone();
  const axis = hingeB.clone().sub(hingeA).normalize();
  const hingeMid = hingeA.clone().add(hingeB).multiplyScalar(0.5);
  const outward = hingeMid.sub(baseCenter);
  const tangent = axis.clone().cross(p.clone().sub(hingeA));
  const sign = tangent.dot(outward) >= 0 ? 1 : -1;
  return rotatePointAroundAxis(p, hingeA, axis, sign * angle);
}

function disposeGroup(group: THREE.Object3D): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      obj.geometry.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
    }
  });
}

interface Helper3DSpec {
  a: THREE.Vector3;
  b: THREE.Vector3;
  color: string;
  dashed: boolean;
  label: string;
  labelT?: number;
}

interface SectorArc3DSpec {
  apex: THREE.Vector3;
  rightDir: THREE.Vector3;
  leftDir: THREE.Vector3;
  angleDeg: number;
  color: string;
}

function buildThreeSolid(
  el: Model3DElement,
  primaryHex: string,
  accentHex: string,
  edgeHex: string,
  clipPlane: THREE.Plane | null
): {
  root: THREE.Group;
  solidMeshes: THREE.Mesh[];
  helpers: Helper3DSpec[];
  sectorArcSpec?: SectorArc3DSpec;
  minY: number;
  maxRadius: number;
} {
  const root = new THREE.Group();
  const solidMeshes: THREE.Mesh[] = [];
  const helpers: Helper3DSpec[] = [];
  let sectorArcSpec: SectorArc3DSpec | undefined;
  const u = Math.max(0, Math.min(1, el.unfold));

  // Scale math dimensions cleanly into world units
  const s = 0.55;
  const w = el.dimA * s;
  const h = (el.solidKind === "cube" ? el.dimA : el.dimB) * s;
  const d =
    (el.solidKind === "cube"
      ? el.dimA
      : el.solidKind === "cuboid" || el.solidKind === "triangular-prism"
        ? el.dimC
        : el.dimA) * s;

  const surfaceMode =
    el.surfaceMode ?? (el.showHiddenEdges ? "xray" : "solid");
  const isWireframe = surfaceMode === "wireframe";
  const isXray = surfaceMode === "xray" || isWireframe;

  const baseOpacity = isWireframe
    ? 0
    : surfaceMode === "xray"
      ? Math.max(0.32, Math.min(0.62, el.faceOpacity * 0.78))
      : 0.94;

  const makeMat = (hex: string) => {
    const col = new THREE.Color(hex);
    if (surfaceMode === "solid") {
      const hsl = { h: 0, s: 0, l: 0 };
      col.getHSL(hsl);
      // Lift overly deep studio tones subtly so faces keep sculptural luminosity
      if (hsl.l < 0.38) {
        col.setHSL(hsl.h, Math.min(1, hsl.s * 0.96), 0.38 + (hsl.l - 0.1) * 0.35);
      }
    }
    return new THREE.MeshPhysicalMaterial({
      color: col,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.95,
      sheen: 0.38,
      sheenRoughness: 0.36,
      sheenColor: new THREE.Color(0xe0f2fe),
      transparent: baseOpacity < 0.99,
      opacity: baseOpacity,
      side: THREE.DoubleSide,
      depthWrite: !isXray,
      clippingPlanes: clipPlane ? [clipPlane] : [],
      clipShadows: true,
    });
  };

  const primaryMat = makeMat(primaryHex);
  const accentMat = makeMat(accentHex);

  const frontEdgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(edgeHex),
    transparent: true,
    opacity: isWireframe ? 0.96 : surfaceMode === "solid" ? 0.36 : 0.76,
    clippingPlanes: clipPlane ? [clipPlane] : [],
  });

  const backEdgeMat = new THREE.LineDashedMaterial({
    color: new THREE.Color(edgeHex),
    transparent: true,
    opacity: isWireframe ? 0.45 : 0.34,
    dashSize: 0.1,
    gapSize: 0.08,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    clippingPlanes: clipPlane ? [clipPlane] : [],
  });

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    creaseThreshold = 18
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    if (!isWireframe) {
      root.add(mesh);
    }
    solidMeshes.push(mesh);

    if (el.showEdges || isWireframe) {
      const edgesGeo = new THREE.EdgesGeometry(geo, creaseThreshold);
      const frontLines = new THREE.LineSegments(edgesGeo, frontEdgeMat);
      root.add(frontLines);

      if (isXray) {
        const backLines = new THREE.LineSegments(edgesGeo.clone(), backEdgeMat);
        backLines.computeLineDistances();
        root.add(backLines);
      }
    }
  };

  /** Draw internal shaded r-h-l right triangle + 90-degree perpendicular square marker */
  const addRightTriangleHelper = (
    baseC: THREE.Vector3,
    rimPt: THREE.Vector3,
    apex: THREE.Vector3
  ) => {
    const triGeo = createPolygonGeometry([baseC, rimPt, apex]);
    const triMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    root.add(new THREE.Mesh(triGeo, triMat));

    const dirR = rimPt.clone().sub(baseC).normalize();
    const dirH = apex.clone().sub(baseC).normalize();
    const boxSize = Math.min(0.24, baseC.distanceTo(rimPt) * 0.28, baseC.distanceTo(apex) * 0.22);
    const p1 = baseC.clone().addScaledVector(dirR, boxSize);
    const p2 = p1.clone().addScaledVector(dirH, boxSize);
    const p3 = baseC.clone().addScaledVector(dirH, boxSize);
    const sqGeo = new THREE.BufferGeometry().setFromPoints([p1, p2, p2, p3]);
    root.add(
      new THREE.LineSegments(
        sqGeo,
        new THREE.LineBasicMaterial({ color: 0xf59e0b })
      )
    );
  };

  let minY = -h / 2;
  let maxRadius = Math.max(w, h, d);

  if (el.solidKind === "cube" || el.solidKind === "cuboid") {
    const hw = w / 2;
    const hh = h / 2;
    const hd = d / 2;
    const botY = -hh;
    const topY = hh;
    minY = botY;
    maxRadius = Math.hypot(hw, hh, hd);

    if (u < 0.001) {
      addMesh(new THREE.BoxGeometry(w, h, d), primaryMat, 15);
    } else {
      const b0 = new THREE.Vector3(-hw, botY, hd);
      const b1 = new THREE.Vector3(hw, botY, hd);
      const b2 = new THREE.Vector3(hw, botY, -hd);
      const b3 = new THREE.Vector3(-hw, botY, -hd);
      const fold90 = (Math.PI / 2) * u;

      addMesh(createPolygonGeometry([b0, b3, b2, b1]), primaryMat, 15);

      addMesh(
        createPolygonGeometry(
          [
            b0,
            b1,
            new THREE.Vector3(hw, topY, hd),
            new THREE.Vector3(-hw, topY, hd),
          ].map((v) =>
            rotatePointAroundAxis(v, b0, new THREE.Vector3(1, 0, 0), fold90)
          )
        ),
        primaryMat,
        15
      );

      addMesh(
        createPolygonGeometry(
          [
            b1,
            b2,
            new THREE.Vector3(hw, topY, -hd),
            new THREE.Vector3(hw, topY, hd),
          ].map((v) =>
            rotatePointAroundAxis(v, b1, new THREE.Vector3(0, 0, -1), fold90)
          )
        ),
        primaryMat,
        15
      );

      addMesh(
        createPolygonGeometry(
          [
            b3,
            b0,
            new THREE.Vector3(-hw, topY, hd),
            new THREE.Vector3(-hw, topY, -hd),
          ].map((v) =>
            rotatePointAroundAxis(v, b3, new THREE.Vector3(0, 0, 1), fold90)
          )
        ),
        primaryMat,
        15
      );

      const backAxis = new THREE.Vector3(-1, 0, 0);
      addMesh(
        createPolygonGeometry(
          [
            b2,
            b3,
            new THREE.Vector3(-hw, topY, -hd),
            new THREE.Vector3(hw, topY, -hd),
          ].map((v) => rotatePointAroundAxis(v, b2, backAxis, fold90))
        ),
        primaryMat,
        15
      );

      const topHinge = new THREE.Vector3(hw, topY, -hd);
      addMesh(
        createPolygonGeometry(
          [
            new THREE.Vector3(hw, topY, -hd),
            new THREE.Vector3(-hw, topY, -hd),
            new THREE.Vector3(-hw, topY, hd),
            new THREE.Vector3(hw, topY, hd),
          ]
            .map((v) => rotatePointAroundAxis(v, topHinge, backAxis, fold90))
            .map((v) => rotatePointAroundAxis(v, b2, backAxis, fold90))
        ),
        accentMat,
        15
      );
    }

    if (el.showMeasurements && u < 0.05) {
      const diag = Math.hypot(
        el.dimA,
        el.solidKind === "cube" ? el.dimA : el.dimB,
        el.solidKind === "cube" ? el.dimA : el.dimC
      );
      helpers.push({
        a: new THREE.Vector3(-hw, botY, hd),
        b: new THREE.Vector3(hw, topY, -hd),
        color: "#ef4444",
        dashed: true,
        label: `d=${diag.toFixed(1)}`,
        labelT: 0.42,
      });
      helpers.push({
        a: new THREE.Vector3(0, botY, 0),
        b: new THREE.Vector3(0, topY, 0),
        color: "#f59e0b",
        dashed: true,
        label: `h=${(el.solidKind === "cube" ? el.dimA : el.dimB).toFixed(1)}`,
        labelT: 0.65,
      });
    } else if (el.showMeasurements && u > 0.85) {
      helpers.push({
        a: new THREE.Vector3(-hw, botY, hd),
        b: new THREE.Vector3(hw, botY, hd),
        color: "#f59e0b",
        dashed: false,
        label: `w=${el.dimA.toFixed(1)}`,
      });
    }
  } else if (el.solidKind === "square-pyramid") {
    const ha = w / 2;
    const botY = -h * 0.36;
    minY = botY;
    maxRadius = Math.hypot(ha, h);
    const apex = new THREE.Vector3(0, botY + h, 0);
    const b0 = new THREE.Vector3(-ha, botY, ha);
    const b1 = new THREE.Vector3(ha, botY, ha);
    const b2 = new THREE.Vector3(ha, botY, -ha);
    const b3 = new THREE.Vector3(-ha, botY, -ha);
    const baseC = new THREE.Vector3(0, botY, 0);

    addMesh(createPolygonGeometry([b0, b3, b2, b1]), accentMat, 15);

    const slantAngleFromFlat = Math.atan2(h, ha);
    const openAngle = (Math.PI - slantAngleFromFlat) * u;
    [
      [b0, b1],
      [b1, b2],
      [b2, b3],
      [b3, b0],
    ].forEach(([pa, pb]) => {
      const tip = rotateOutward(apex, pa, pb, baseC, openAngle);
      addMesh(createPolygonGeometry([pa, pb, tip]), primaryMat, 15);
    });

    if (el.showMeasurements && u < 0.05) {
      const midFront = new THREE.Vector3(0, botY, ha);
      if (el.showRightTriangle !== false) {
        addRightTriangleHelper(baseC, midFront, apex);
      }
      helpers.push({
        a: baseC,
        b: apex,
        color: "#ef4444",
        dashed: true,
        label: `h=${el.dimB.toFixed(1)}`,
        labelT: 0.62,
      });
      helpers.push({
        a: midFront,
        b: apex,
        color: "#f59e0b",
        dashed: false,
        label: `l=${Math.hypot(el.dimB, el.dimA / 2).toFixed(1)}`,
        labelT: 0.4,
      });
    }
  } else if (el.solidKind === "triangular-prism") {
    const hw = w / 2;
    const hd = d / 2;
    const botY = -h * 0.4;
    const topY = botY + h;
    minY = botY;
    maxRadius = Math.hypot(hw, h, hd);

    const bFL = new THREE.Vector3(-hw, botY, hd);
    const bFR = new THREE.Vector3(hw, botY, hd);
    const bBR = new THREE.Vector3(hw, botY, -hd);
    const bBL = new THREE.Vector3(-hw, botY, -hd);
    const tF = new THREE.Vector3(0, topY, hd);
    const tB = new THREE.Vector3(0, topY, -hd);

    addMesh(createPolygonGeometry([bFL, bBL, bBR, bFR]), primaryMat, 15);

    const fold90 = (Math.PI / 2) * u;
    addMesh(
      createPolygonGeometry(
        [bFL, bFR, tF].map((v) =>
          rotatePointAroundAxis(v, bFL, new THREE.Vector3(1, 0, 0), fold90)
        )
      ),
      accentMat,
      15
    );
    addMesh(
      createPolygonGeometry(
        [bBR, bBL, tB].map((v) =>
          rotatePointAroundAxis(v, bBR, new THREE.Vector3(-1, 0, 0), fold90)
        )
      ),
      accentMat,
      15
    );

    const slopeAngle = Math.atan2(h, hw);
    const openSide = (Math.PI - slopeAngle) * u;
    addMesh(
      createPolygonGeometry(
        [bBL, bFL, tF, tB].map((v) =>
          rotatePointAroundAxis(v, bBL, new THREE.Vector3(0, 0, 1), openSide)
        )
      ),
      primaryMat,
      15
    );
    addMesh(
      createPolygonGeometry(
        [bFR, bBR, tB, tF].map((v) =>
          rotatePointAroundAxis(v, bFR, new THREE.Vector3(0, 0, -1), openSide)
        )
      ),
      primaryMat,
      15
    );

    if (el.showMeasurements && u < 0.05) {
      helpers.push({
        a: new THREE.Vector3(0, botY, hd),
        b: tF,
        color: "#ef4444",
        dashed: true,
        label: `h=${el.dimB.toFixed(1)}`,
      });
    }
  } else if (el.solidKind === "tetrahedron") {
    const r = w / Math.sqrt(3);
    const tetH = w * Math.sqrt(2 / 3);
    const botY = -tetH * 0.35;
    minY = botY;
    maxRadius = Math.max(r, tetH);
    const apex = new THREE.Vector3(0, botY + tetH, 0);
    const baseC = new THREE.Vector3(0, botY, 0);
    const pts = [0, 1, 2].map((i) => {
      const ang = (i * 2 * Math.PI) / 3 + Math.PI / 6;
      return new THREE.Vector3(r * Math.cos(ang), botY, r * Math.sin(ang));
    });
    addMesh(createPolygonGeometry([pts[0], pts[2], pts[1]]), accentMat, 15);
    const open = (Math.PI - Math.acos(1 / 3)) * u;
    for (let i = 0; i < 3; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 3];
      const tip = rotateOutward(apex, a, b, baseC, open);
      addMesh(createPolygonGeometry([a, b, tip]), primaryMat, 15);
    }
    if (el.showMeasurements) {
      helpers.push({
        a: pts[0],
        b: pts[1],
        color: "#f59e0b",
        dashed: false,
        label: `a=${el.dimA.toFixed(1)}`,
      });
    }
  } else if (el.solidKind === "octahedron") {
    // Circumradius of a regular octahedron of edge w is w / sqrt(2)
    const r = w / Math.SQRT2;
    minY = -r;
    maxRadius = r * 1.4;
    const top = new THREE.Vector3(0, r, 0);
    const bot = new THREE.Vector3(0, -r, 0);
    const eq = [
      new THREE.Vector3(r, 0, 0),
      new THREE.Vector3(0, 0, r),
      new THREE.Vector3(-r, 0, 0),
      new THREE.Vector3(0, 0, -r),
    ];
    const chain: {
      tri: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      hinge?: [THREE.Vector3, THREE.Vector3];
      isTop: boolean;
    }[] = [
      { tri: [eq[0], eq[1], top], isTop: true },
      { tri: [eq[1], eq[0], bot], hinge: [eq[0], eq[1]], isTop: false },
      { tri: [eq[1], bot, eq[2]], hinge: [eq[1], bot], isTop: false },
      { tri: [eq[2], eq[1], top], hinge: [eq[1], eq[2]], isTop: true },
      { tri: [eq[2], top, eq[3]], hinge: [eq[2], top], isTop: true },
      { tri: [eq[3], eq[2], bot], hinge: [eq[2], eq[3]], isTop: false },
      { tri: [eq[3], bot, eq[0]], hinge: [eq[3], bot], isTop: false },
      { tri: [eq[0], eq[3], top], hinge: [eq[3], eq[0]], isTop: true },
    ];
    const openAngle = Math.acos(1 / 3) * u;
    const origin = new THREE.Vector3(0, 0, 0);
    const applied: { a: THREE.Vector3; axis: THREE.Vector3; angle: number }[] = [];

    for (const item of chain) {
      if (item.hinge && openAngle > 1e-5) {
        const [ha, hb] = item.hinge;
        const axis = hb.clone().sub(ha).normalize();
        const hingeMid = ha.clone().add(hb).multiplyScalar(0.5);
        const outward = hingeMid.sub(origin);
        const tangent = axis.clone().cross(item.tri[2].clone().sub(ha));
        const sign = tangent.dot(outward) >= 0 ? 1 : -1;
        applied.unshift({ a: ha, axis, angle: sign * openAngle });
      }
      let verts = item.tri.map((v) => v.clone());
      for (const step of applied) {
        verts = verts.map((v) =>
          rotatePointAroundAxis(v, step.a, step.axis, step.angle)
        );
      }
      addMesh(
        createPolygonGeometry(verts),
        item.isTop ? primaryMat : accentMat,
        15
      );
    }
    if (el.showMeasurements && u < 0.05) {
      helpers.push({
        a: eq[0],
        b: eq[1],
        color: "#f59e0b",
        dashed: false,
        label: `a=${el.dimA.toFixed(1)}`,
      });
    }
  } else if (el.solidKind === "cylinder") {
    const r = w / 2;
    const hh = h / 2;
    const botY = -hh;
    const topY = hh;
    minY = botY;
    maxRadius = Math.hypot(r, hh);

    if (u < 0.001) {
      addMesh(new THREE.CylinderGeometry(r, r, h, 56, 1, false), primaryMat, 22);
    } else {
      const segs = 56;
      const flatWidth = Math.PI * 2 * r;
      const k = 1 - u * 0.995;
      const R = r / k;

      const cylPt = (t: number, y: number) => {
        const ang = ((t - 0.5) * flatWidth) / R;
        return new THREE.Vector3(R * Math.sin(ang), y, r - R * (1 - Math.cos(ang)));
      };

      const positions: number[] = [];
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const b0 = cylPt(t0, botY);
        const b1 = cylPt(t1, botY);
        const u0 = cylPt(t0, topY);
        const u1 = cylPt(t1, topY);
        positions.push(
          b0.x, b0.y, b0.z, b1.x, b1.y, b1.z, u1.x, u1.y, u1.z,
          b0.x, b0.y, b0.z, u1.x, u1.y, u1.z, u0.x, u0.y, u0.z
        );
      }
      const wallGeo = new THREE.BufferGeometry();
      wallGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      wallGeo.computeVertexNormals();
      addMesh(wallGeo, primaryMat, 30);

      const hingeTop = new THREE.Vector3(0, topY, r);
      const hingeBot = new THREE.Vector3(0, botY, r);
      const lidAngle = (Math.PI / 2) * u;
      const topPts: THREE.Vector3[] = [];
      const botPts: THREE.Vector3[] = [];
      for (let i = 0; i < segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        topPts.push(
          rotatePointAroundAxis(
            new THREE.Vector3(r * Math.sin(ang), topY, r * Math.cos(ang)),
            hingeTop,
            new THREE.Vector3(1, 0, 0),
            lidAngle
          )
        );
        botPts.push(
          rotatePointAroundAxis(
            new THREE.Vector3(r * Math.sin(ang), botY, r * Math.cos(ang)),
            hingeBot,
            new THREE.Vector3(-1, 0, 0),
            lidAngle
          )
        );
      }
      addMesh(createPolygonGeometry(topPts), accentMat, 20);
      addMesh(createPolygonGeometry([...botPts].reverse()), accentMat, 20);
    }

    if (el.showMeasurements && u < 0.05) {
      helpers.push({
        a: new THREE.Vector3(0, botY, 0),
        b: new THREE.Vector3(0, topY, 0),
        color: "#ef4444",
        dashed: true,
        label: `h=${el.dimB.toFixed(1)}`,
        labelT: 0.55,
      });
      helpers.push({
        a: new THREE.Vector3(0, topY, 0),
        b: new THREE.Vector3(r, topY, 0),
        color: "#f59e0b",
        dashed: false,
        label: `r=${(el.dimA / 2).toFixed(1)}`,
      });
    } else if (el.showMeasurements && u > 0.85) {
      const halfW = Math.PI * r;
      helpers.push({
        a: new THREE.Vector3(-halfW, botY, r),
        b: new THREE.Vector3(halfW, botY, r),
        color: "#f59e0b",
        dashed: false,
        label: `2πr=${(Math.PI * el.dimA).toFixed(1)}`,
      });
      helpers.push({
        a: new THREE.Vector3(halfW, botY, r),
        b: new THREE.Vector3(halfW, topY, r),
        color: "#ef4444",
        dashed: false,
        label: `h=${el.dimB.toFixed(1)}`,
      });
      helpers.push({
        a: new THREE.Vector3(0, topY + r, r),
        b: new THREE.Vector3(r, topY + r, r),
        color: accentHex,
        dashed: false,
        label: `r=${(el.dimA / 2).toFixed(1)}`,
      });
    }
  } else if (el.solidKind === "cone") {
    const r = w / 2;
    const slant = Math.hypot(r, h);
    const botY = -h * 0.4;
    const apex3D = new THREE.Vector3(0, botY + h, 0);
    minY = botY;
    maxRadius = Math.max(r, h);

    if (u < 0.001) {
      const coneGeo = new THREE.ConeGeometry(r, h, 64, 1, false);
      coneGeo.translate(0, botY + h / 2, 0);
      addMesh(coneGeo, primaryMat, 22);

      if (el.showMeasurements) {
        const baseC = new THREE.Vector3(0, botY, 0);
        const rimPt = new THREE.Vector3(r, botY, 0);
        if (el.showRightTriangle !== false) {
          addRightTriangleHelper(baseC, rimPt, apex3D);
        }
        helpers.push({
          a: baseC,
          b: apex3D,
          color: "#ef4444",
          dashed: true,
          label: `h=${el.dimB.toFixed(1)}`,
          labelT: 0.65,
        });
        helpers.push({
          a: baseC,
          b: rimPt,
          color: "#f59e0b",
          dashed: false,
          label: `r=${(el.dimA / 2).toFixed(1)}`,
          labelT: 0.5,
        });
        helpers.push({
          a: rimPt,
          b: apex3D,
          color: accentHex,
          dashed: false,
          label: `l=${(slant / s).toFixed(1)}`,
          labelT: 0.36,
        });
      }
    } else {
      // Exact isometric bending unroll: preserves slant length l and arc length 2*pi*r
      const segs = 64;
      const thetaFlat = (2 * Math.PI * r) / slant;
      const beta = 2 * Math.PI * (1 - u) + thetaFlat * u;
      const rimR = (2 * Math.PI * r) / beta;
      const curH = Math.sqrt(Math.max(0, slant * slant - rimR * rimR));

      // Center vertical offset smoothly shifts so unfolded (sector + base circle) sits centered
      const netCenterOffset = -((slant - 2 * r) * 0.28) * u;
      const originY = botY * (1 - u) + netCenterOffset * u;
      const pivot = new THREE.Vector3(0, originY, r * (1 - u));
      const tiltAngle = (Math.PI / 2) * u;
      const xAxis = new THREE.Vector3(1, 0, 0);

      const toUnrolled = (ptLocal: THREE.Vector3, tilt: number) =>
        rotatePointAroundAxis(ptLocal.clone().add(pivot), pivot, xAxis, tilt);

      // Apex in local unroll frame: (0, curH, -rimR)
      const apexLocal = new THREE.Vector3(0, curH, -rimR);
      const apexWorld = toUnrolled(apexLocal, tiltAngle);

      const positions: number[] = [];
      const rimPointsWorld: THREE.Vector3[] = [];
      for (let i = 0; i <= segs; i++) {
        const phi = ((i / segs) - 0.5) * beta;
        const rimLocal = new THREE.Vector3(
          rimR * Math.sin(phi),
          0,
          rimR * Math.cos(phi) - rimR
        );
        rimPointsWorld.push(toUnrolled(rimLocal, tiltAngle));
      }

      for (let i = 0; i < segs; i++) {
        const p0 = rimPointsWorld[i];
        const p1 = rimPointsWorld[i + 1];
        positions.push(
          p0.x, p0.y, p0.z,
          p1.x, p1.y, p1.z,
          apexWorld.x, apexWorld.y, apexWorld.z
        );
      }

      const lateralGeo = new THREE.BufferGeometry();
      lateralGeo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3)
      );
      lateralGeo.computeVertexNormals();
      addMesh(lateralGeo, primaryMat, 45);

      // Circular base disk hinges downward around pivot by -90deg * u
      const diskPts: THREE.Vector3[] = [];
      for (let i = 0; i < segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const ptLocal = new THREE.Vector3(
          r * Math.sin(ang),
          0,
          r * Math.cos(ang) - r
        );
        diskPts.push(toUnrolled(ptLocal, -tiltAngle));
      }
      addMesh(createPolygonGeometry([...diskPts].reverse()), accentMat, 25);

      maxRadius = Math.max(maxRadius, (slant + 2 * r) * 0.55);

      if (el.showMeasurements && u > 0.85) {
        const rightRim = rimPointsWorld[rimPointsWorld.length - 1];
        const leftRim = rimPointsWorld[0];
        const midRim = rimPointsWorld[Math.floor(segs / 2)];
        const baseCenterWorld = toUnrolled(
          new THREE.Vector3(0, 0, -r),
          -tiltAngle
        );
        const baseRightWorld = toUnrolled(
          new THREE.Vector3(r, 0, -r),
          -tiltAngle
        );

        helpers.push({
          a: apexWorld,
          b: rightRim,
          color: "#f59e0b",
          dashed: false,
          label: `l=${(slant / s).toFixed(1)}`,
          labelT: 0.52,
        });
        helpers.push({
          a: baseCenterWorld,
          b: baseRightWorld,
          color: "#f59e0b",
          dashed: false,
          label: `r=${(el.dimA / 2).toFixed(1)}`,
        });
        helpers.push({
          a: leftRim,
          b: rightRim,
          color: "#ef4444",
          dashed: true,
          label: `Arc = ${(Math.PI * el.dimA).toFixed(1)}`,
          labelT: 0.5,
        });

        sectorArcSpec = {
          apex: apexWorld,
          rightDir: rightRim.clone().sub(apexWorld).normalize(),
          leftDir: leftRim.clone().sub(apexWorld).normalize(),
          angleDeg: (thetaFlat * 180) / Math.PI,
          color: ensureContrastColor("#2563eb", "#ffffff", 3),
        };
        // Suppress unused midRim warning by ensuring clean arc anchor
        void midRim;
      }
    }
  } else if (el.solidKind === "sphere") {
    const r = w / 2;
    minY = -r;
    maxRadius = r;
    addMesh(new THREE.SphereGeometry(r, 48, 36), primaryMat, 45);

    if (el.showMeasurements) {
      helpers.push({
        a: new THREE.Vector3(0, 0, 0),
        b: new THREE.Vector3(r, 0, 0),
        color: "#f59e0b",
        dashed: false,
        label: `r=${(el.dimA / 2).toFixed(1)}`,
      });
    }
  } else if (el.solidKind === "hemisphere") {
    const r = w / 2;
    const yOff = -r * 0.35;
    minY = yOff;
    maxRadius = r;
    const domeGeo = new THREE.SphereGeometry(
      r,
      48,
      24,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2
    );
    domeGeo.translate(0, yOff, 0);
    addMesh(domeGeo, primaryMat, 30);

    const capGeo = new THREE.CircleGeometry(r, 48);
    capGeo.rotateX(Math.PI / 2);
    capGeo.translate(0, yOff, 0);
    addMesh(capGeo, accentMat, 20);

    if (el.showMeasurements) {
      helpers.push({
        a: new THREE.Vector3(0, yOff, 0),
        b: new THREE.Vector3(r, yOff, 0),
        color: "#f59e0b",
        dashed: false,
        label: `r=${(el.dimA / 2).toFixed(1)}`,
      });
      helpers.push({
        a: new THREE.Vector3(0, yOff, 0),
        b: new THREE.Vector3(0, yOff + r, 0),
        color: "#ef4444",
        dashed: true,
        label: `r`,
      });
    }
  }

  return { root, solidMeshes, helpers, sectorArcSpec, minY, maxRadius };
}

function computeMeshesWorldBox(
  solidMeshes: THREE.Mesh[],
  orbitPivot: THREE.Group
): { center: THREE.Vector3; size: THREE.Vector3 } {
  orbitPivot.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const mesh of solidMeshes) {
    mesh.updateMatrixWorld(true);
    mesh.geometry.computeBoundingBox();
    if (mesh.geometry.boundingBox) {
      const meshBox = mesh.geometry.boundingBox
        .clone()
        .applyMatrix4(mesh.matrixWorld);
      box.union(meshBox);
    }
  }
  if (box.isEmpty()) {
    return {
      center: new THREE.Vector3(0, 0, 0),
      size: new THREE.Vector3(1.5, 1.5, 1.5),
    };
  }
  return {
    center: box.getCenter(new THREE.Vector3()),
    size: box.getSize(new THREE.Vector3()),
  };
}

function getSolidShapeKey(el: Model3DElement): string {
  const surfaceMode =
    el.surfaceMode ?? (el.showHiddenEdges ? "xray" : "solid");
  return [
    el.solidKind,
    el.unfold.toFixed(3),
    el.dimA.toFixed(2),
    el.dimB.toFixed(2),
    el.dimC.toFixed(2),
    surfaceMode,
    el.showEdges ? 1 : 0,
    el.showHiddenEdges ? 1 : 0,
    el.showMeasurements ? 1 : 0,
    el.showRightTriangle !== false ? 1 : 0,
    el.faceOpacity.toFixed(2),
  ].join("|");
}

function getOrBuildCachedGeometry(
  el: Model3DElement,
  primaryHex: string,
  accentHex: string,
  edgeHex: string
): CachedGeometry {
  const shapeKey = getSolidShapeKey(el);
  const fullKey = `${shapeKey}|${primaryHex}|${accentHex}|${edgeHex}`;
  const existing = geometryCache.get(el.id);
  if (existing && existing.fullKey === fullKey) {
    return existing;
  }
  if (existing) {
    disposeGroup(existing.root);
  }

  const { root, solidMeshes, helpers, sectorArcSpec, minY, maxRadius } =
    buildThreeSolid(el, primaryHex, accentHex, edgeHex, null);

  const u = Math.max(0, Math.min(1, el.unfold));
  const surfaceMode =
    el.surfaceMode ?? (el.showHiddenEdges ? "xray" : "solid");

  // Soft floor grounding shadow when solid (hidden in wireframe & unfolded net)
  if (u < 0.25 && surfaceMode !== "wireframe") {
    const shadowSize = maxRadius * 2.2;
    const shadowGeo = new THREE.PlaneGeometry(shadowSize, shadowSize);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: getShadowTexture(),
      transparent: true,
      opacity: 0.7 * (1 - u * 4),
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = minY - 0.16;
    root.add(shadowMesh);
  }

  const entry: CachedGeometry = {
    shapeKey,
    fullKey,
    root,
    solidMeshes,
    helpers,
    sectorArcSpec,
    minY,
    maxRadius,
  };
  geometryCache.set(el.id, entry);
  return entry;
}

/**
 * Dynamically compute tight proportional bounding box (width, height) for a 3D solid
 * or unfolded 2D net, reusing cached mesh geometry so orbit/spin has zero rebuild cost.
 */
export function syncModel3DBounds(el: Model3DElement): Model3DElement {
  const shapeKey = getSolidShapeKey(el);
  let cached = geometryCache.get(el.id);
  if (!cached || cached.shapeKey !== shapeKey) {
    cached = getOrBuildCachedGeometry(el, "#3b82f6", "#0F5C3A", "#0f172a");
  }
  const orbitPivot = new THREE.Group();
  orbitPivot.rotation.order = "XYZ";
  orbitPivot.rotation.x = el.pitch;
  orbitPivot.rotation.y = el.yaw;
  orbitPivot.add(cached.root);

  const { size } = computeMeshesWorldBox(cached.solidMeshes, orbitPivot);
  orbitPivot.remove(cached.root);

  const scale = el.userScale ?? 1;
  const pxPerUnit = 128 * scale;
  const pad = 44 * Math.max(0.75, Math.min(1.5, scale));
  const nextW = Math.max(120, Math.round(size.x * pxPerUnit + pad * 2));
  const nextH = Math.max(120, Math.round(size.y * pxPerUnit + pad * 2));
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;

  return {
    ...el,
    width: nextW,
    height: nextH,
    x: cx - nextW / 2,
    y: cy - nextH / 2,
  };
}

function drawScreenUprightPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  isDarkTheme: boolean,
  padX = 5
): void {
  ctx.save();
  ctx.translate(x, y);
  if (typeof ctx.getTransform === "function") {
    const m = ctx.getTransform();
    const rot = Math.atan2(m.b, m.a);
    if (Math.abs(rot) > 0.001) {
      ctx.rotate(-rot);
    }
  }
  ctx.font = "700 11px Inter, sans-serif";
  const tw = ctx.measureText(text).width;
  ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = isDarkTheme
    ? "rgba(15, 23, 42, 0.92)"
    : "rgba(255, 255, 255, 0.95)";
  ctx.beginPath();
  ctx.roundRect(-tw / 2 - padX, -9.5, tw + padX * 2, 19, 7);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = isDarkTheme
    ? "rgba(148, 163, 184, 0.32)"
    : "rgba(15, 23, 42, 0.12)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

export function renderModel3DWithThree(
  ctx: CanvasRenderingContext2D,
  el: Model3DElement,
  isDarkTheme: boolean,
  boardBgHex: string
): void {
  const renderer = getSharedRenderer();
  if (!renderer) {
    ctx.save();
    ctx.translate(el.x, el.y);
    renderFallback2D(ctx, el, el.width, el.height, isDarkTheme, boardBgHex);
    ctx.restore();
    return;
  }

  const dpr = Math.min(
    2,
    typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1
  );
  const pxW = Math.max(64, Math.round(el.width * dpr));
  const pxH = Math.max(64, Math.round(el.height * dpr));

  const surfaceMode =
    el.surfaceMode ?? (el.showHiddenEdges ? "xray" : "solid");

  const cacheKey = [
    el.solidKind,
    el.yaw.toFixed(3),
    el.pitch.toFixed(3),
    el.unfold.toFixed(3),
    el.dimA.toFixed(2),
    el.dimB.toFixed(2),
    el.dimC.toFixed(2),
    el.strokeColor,
    el.fillColor,
    el.showEdges ? 1 : 0,
    el.showHiddenEdges ? 1 : 0,
    el.showMeasurements ? 1 : 0,
    el.showRightTriangle !== false ? 1 : 0,
    surfaceMode,
    el.faceOpacity.toFixed(2),
    isDarkTheme ? 1 : 0,
    boardBgHex,
    pxW,
    pxH,
  ].join("|");

  let cached = renderCache.get(el.id);

  if (!cached || cached.key !== cacheKey) {
    const scene = new THREE.Scene();
    scene.environment = getStudioEnvironment(renderer);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(4.5, 8.5, 6.5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xd1fae5, 0.58);
    fillLight.position.set(-6, 1.5, 5);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.9);
    rimLight.position.set(-4, 5, -6);
    scene.add(rimLight);

    const rawColor =
      el.fillColor && el.fillColor !== "transparent"
        ? el.fillColor
        : el.strokeColor &&
            el.strokeColor !== "#0f172a" &&
            el.strokeColor !== "#f8fafc" &&
            el.strokeColor !== "#1e293b"
          ? el.strokeColor
          : "#3b82f6";

    const primaryHex = rawColor.startsWith("#") ? rawColor : "#2563eb";
    const accentHex = ensureContrastColor("#0F5C3A", boardBgHex, 3.2);
    const edgeHex = ensureContrastColor(
      el.strokeColor.startsWith("#")
        ? el.strokeColor
        : isDarkTheme
          ? "#f8fafc"
          : "#0f172a",
      boardBgHex,
      4.5
    );

    const geom = getOrBuildCachedGeometry(el, primaryHex, accentHex, edgeHex);
    const { root, solidMeshes, helpers, sectorArcSpec } = geom;

    const orbitPivot = new THREE.Group();
    orbitPivot.rotation.order = "XYZ";
    orbitPivot.rotation.x = el.pitch;
    orbitPivot.rotation.y = el.yaw;
    orbitPivot.add(root);
    scene.add(orbitPivot);

    // Exact rotated/unfolded world-space bounds of the solid
    const { center: boxCenter, size: boxSize } = computeMeshesWorldBox(
      solidMeshes,
      orbitPivot
    );

    const aspect = el.width / Math.max(1, el.height);
    const fov = 26;
    const camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 100);
    const halfTan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const margin = 1.24;
    const distY = (boxSize.y * margin * 0.5) / halfTan + boxSize.z * 0.5;
    const distX =
      (boxSize.x * margin * 0.5) / (halfTan * Math.max(0.2, aspect)) +
      boxSize.z * 0.5;
    const dist = Math.max(2.2, distX, distY);
    camera.position.set(boxCenter.x, boxCenter.y, boxCenter.z + dist);
    camera.lookAt(boxCenter.x, boxCenter.y, boxCenter.z);

    renderer.setSize(pxW, pxH, false);
    renderer.clear();
    renderer.render(scene, camera);

    const offscreen = cached?.canvas ?? document.createElement("canvas");
    offscreen.width = pxW;
    offscreen.height = pxH;
    const octx = offscreen.getContext("2d")!;
    octx.clearRect(0, 0, pxW, pxH);
    octx.drawImage(renderer.domElement, 0, 0, pxW, pxH);

    orbitPivot.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const toLocal2D = (v: THREE.Vector3) => {
      const worldV = v.clone().applyMatrix4(orbitPivot.matrixWorld);
      const ndc = worldV.project(camera);
      return {
        x: ((ndc.x + 1) / 2) * el.width,
        y: ((1 - ndc.y) / 2) * el.height,
      };
    };

    const helperLines: CachedRender["helperLines"] = [];
    const labels: CachedRender["labels"] = [];
    for (const hSpec of helpers) {
      const pa = toLocal2D(hSpec.a);
      const pb = toLocal2D(hSpec.b);
      const safeCol = ensureContrastColor(hSpec.color, boardBgHex, 4.5);
      helperLines.push({
        ax: pa.x,
        ay: pa.y,
        bx: pb.x,
        by: pb.y,
        color: safeCol,
        dashed: hSpec.dashed,
      });
      const t = hSpec.labelT ?? 0.5;
      labels.push({
        x: pa.x + (pb.x - pa.x) * t,
        y: pa.y + (pb.y - pa.y) * t,
        text: hSpec.label,
        color: safeCol,
      });
    }

    let sectorArc: CachedRender["sectorArc"];
    if (sectorArcSpec) {
      const pApex = toLocal2D(sectorArcSpec.apex);
      const pR = toLocal2D(
        sectorArcSpec.apex.clone().addScaledVector(sectorArcSpec.rightDir, 0.45)
      );
      const pL = toLocal2D(
        sectorArcSpec.apex.clone().addScaledVector(sectorArcSpec.leftDir, 0.45)
      );
      const aR = Math.atan2(pR.y - pApex.y, pR.x - pApex.x);
      const aL = Math.atan2(pL.y - pApex.y, pL.x - pApex.x);
      sectorArc = {
        cx: pApex.x,
        cy: pApex.y,
        radius: 26,
        startAngle: Math.min(aR, aL),
        endAngle: Math.max(aR, aL),
        label: `θ=${sectorArcSpec.angleDeg.toFixed(1)}°`,
        color: ensureContrastColor("#2563eb", boardBgHex, 4.5),
      };
    }

    orbitPivot.remove(root);
    scene.remove(orbitPivot);
    cached = { key: cacheKey, canvas: offscreen, labels, helperLines, sectorArc };
    renderCache.set(el.id, cached);
  }

  ctx.save();
  const mcx = el.x + el.width / 2;
  const mcy = el.y + el.height / 2;
  if (el.rotation) {
    ctx.translate(mcx, mcy);
    ctx.rotate(el.rotation);
    ctx.translate(-mcx, -mcy);
  }
  ctx.globalAlpha = el.opacity;
  ctx.drawImage(cached.canvas, el.x, el.y, el.width, el.height);

  ctx.translate(el.x, el.y);
  for (const line of cached.helperLines) {
    ctx.save();
    ctx.strokeStyle = line.color;
    ctx.lineWidth = 1.8;
    if (line.dashed) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(line.ax, line.ay);
    ctx.lineTo(line.bx, line.by);
    ctx.stroke();
    ctx.restore();
  }

  if (cached.sectorArc) {
    const arc = cached.sectorArc;
    ctx.save();
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(arc.cx, arc.cy, arc.radius, arc.startAngle, arc.endAngle);
    ctx.stroke();

    const midA = (arc.startAngle + arc.endAngle) / 2;
    const lx = arc.cx + Math.cos(midA) * (arc.radius + 16);
    const ly = arc.cy + Math.sin(midA) * (arc.radius + 16);
    drawScreenUprightPill(ctx, arc.label, lx, ly, arc.color, isDarkTheme, 4);
    ctx.restore();
  }

  for (const lbl of cached.labels) {
    drawScreenUprightPill(
      ctx,
      lbl.text,
      lbl.x,
      lbl.y,
      lbl.color,
      isDarkTheme,
      5
    );
  }

  ctx.restore();
}
