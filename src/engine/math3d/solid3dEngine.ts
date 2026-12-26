import { generateId, randomSeed } from "@/engine/geometry";
import { Model3DElement, Solid3DKind } from "@/engine/types";

export function createModel3DElement(
  solidKind: Solid3DKind,
  centerX: number,
  centerY: number,
  strokeColor = "#2563eb"
): Model3DElement {
  const now = Date.now();
  const width = 280;
  const height = 280;
  return {
    id: generateId(),
    type: "model3d",
    solidKind,
    x: centerX - width / 2,
    y: centerY - height / 2,
    width,
    height,
    rotation: 0,
    strokeColor,
    fillColor: "transparent",
    strokeWidth: 2,
    opacity: 1,
    renderStyle: "precision",
    locked: false,
    seed: randomSeed(),
    createdAt: now,
    updatedAt: now,
    yaw: Math.PI / 5,
    pitch: 0.42,
    unfold: 0,
    dimA: 3,
    dimB: 3.5,
    dimC: 2.5,
    showEdges: true,
    showHiddenEdges: true,
    showMeasurements: true,
    showRightTriangle: true,
    surfaceMode: "solid",
    showFormula: false,
    showCrossSection: false,
    slicePosition: 0,
    sliceAngle: 0.25,
    faceOpacity: 0.68,
    autoRotate: false,
  };
}

export interface SolidMetrics {
  title: string;
  volume: number;
  surfaceArea: number;
  lateralArea?: number;
  baseArea?: number;
  slantHeight?: number;
  sectorAngleDeg?: number;
  volumeTex: string;
  surfaceAreaTex: string;
  lateralTex?: string;
  supportsUnfold: boolean;
  supportsCrossSection: boolean;
  supportsRightTriangle?: boolean;
  dimLabels: { a: string; b: string; c: string };
}

export const SOLID_CATALOG: {
  kind: Solid3DKind;
  label: string;
  category: "Polyhedra" | "Curved Solids";
}[] = [
  { kind: "cube", label: "Cube", category: "Polyhedra" },
  { kind: "cuboid", label: "Rectangular Prism", category: "Polyhedra" },
  { kind: "square-pyramid", label: "Square Pyramid", category: "Polyhedra" },
  { kind: "triangular-prism", label: "Triangular Prism", category: "Polyhedra" },
  { kind: "tetrahedron", label: "Tetrahedron", category: "Polyhedra" },
  { kind: "octahedron", label: "Octahedron", category: "Polyhedra" },
  { kind: "cylinder", label: "Cylinder", category: "Curved Solids" },
  { kind: "cone", label: "Cone", category: "Curved Solids" },
  { kind: "sphere", label: "Sphere", category: "Curved Solids" },
  { kind: "hemisphere", label: "Hemisphere", category: "Curved Solids" },
];

export function getSolidMetrics(
  kind: Solid3DKind,
  a: number,
  b: number,
  c: number
): SolidMetrics {
  const pi = Math.PI;
  switch (kind) {
    case "cube":
      return {
        title: "Cube",
        volume: a ** 3,
        surfaceArea: 6 * a * a,
        volumeTex: `V = a^3 = ${(a ** 3).toFixed(2)}`,
        surfaceAreaTex: `SA = 6a^2 = ${(6 * a * a).toFixed(2)}`,
        supportsUnfold: true,
        supportsCrossSection: true,
        dimLabels: { a: "Side a", b: "—", c: "—" },
      };
    case "cuboid":
      return {
        title: "Cuboid",
        volume: a * b * c,
        surfaceArea: 2 * (a * b + b * c + a * c),
        volumeTex: `V = w\\cdot h\\cdot d = ${(a * b * c).toFixed(2)}`,
        surfaceAreaTex: `SA = 2(wh+hd+wd) = ${(2 * (a * b + b * c + a * c)).toFixed(2)}`,
        supportsUnfold: true,
        supportsCrossSection: true,
        dimLabels: { a: "Width w", b: "Height h", c: "Depth d" },
      };
    case "square-pyramid": {
      const l = Math.hypot(b, a / 2);
      const baseArea = a * a;
      const lsa = 2 * a * l;
      const sa = baseArea + lsa;
      const v = (a * a * b) / 3;
      return {
        title: "Square Pyramid",
        volume: v,
        surfaceArea: sa,
        lateralArea: lsa,
        baseArea,
        slantHeight: l,
        volumeTex: `V = \\tfrac{1}{3}a^2 h = ${v.toFixed(2)}`,
        surfaceAreaTex: `SA = a^2 + 2al = ${sa.toFixed(2)}`,
        lateralTex: `LSA = 2al = ${lsa.toFixed(2)}`,
        supportsUnfold: true,
        supportsCrossSection: true,
        supportsRightTriangle: true,
        dimLabels: { a: "Base a", b: "Height h", c: "—" },
      };
    }
    case "triangular-prism": {
      const baseArea = 0.5 * a * b;
      const leg = Math.hypot(a / 2, b);
      const sa = 2 * baseArea + (a + 2 * leg) * c;
      const v = baseArea * c;
      return {
        title: "Triangular Prism",
        volume: v,
        surfaceArea: sa,
        volumeTex: `V = \\tfrac{1}{2}bh\\cdot d = ${v.toFixed(2)}`,
        surfaceAreaTex: `SA = bh + P\\cdot d = ${sa.toFixed(2)}`,
        supportsUnfold: true,
        supportsCrossSection: true,
        dimLabels: { a: "Base b", b: "Tri H", c: "Length d" },
      };
    }
    case "tetrahedron": {
      const v = (a ** 3) / (6 * Math.SQRT2);
      const sa = Math.sqrt(3) * a * a;
      return {
        title: "Regular Tetrahedron",
        volume: v,
        surfaceArea: sa,
        volumeTex: `V = \\tfrac{a^3}{6\\sqrt{2}} = ${v.toFixed(2)}`,
        surfaceAreaTex: `SA = \\sqrt{3}a^2 = ${sa.toFixed(2)}`,
        supportsUnfold: true,
        supportsCrossSection: false,
        dimLabels: { a: "Edge a", b: "—", c: "—" },
      };
    }
    case "octahedron": {
      const v = (Math.SQRT2 / 3) * a ** 3;
      const sa = 2 * Math.sqrt(3) * a * a;
      return {
        title: "Regular Octahedron",
        volume: v,
        surfaceArea: sa,
        volumeTex: `V = \\tfrac{\\sqrt{2}}{3}a^3 = ${v.toFixed(2)}`,
        surfaceAreaTex: `SA = 2\\sqrt{3}a^2 = ${sa.toFixed(2)}`,
        supportsUnfold: true,
        supportsCrossSection: false,
        dimLabels: { a: "Edge a", b: "—", c: "—" },
      };
    }
    case "cylinder": {
      const r = a / 2;
      const baseArea = pi * r * r;
      const csa = 2 * pi * r * b;
      const v = baseArea * b;
      const sa = csa + 2 * baseArea;
      return {
        title: "Cylinder",
        volume: v,
        surfaceArea: sa,
        lateralArea: csa,
        baseArea,
        volumeTex: `V = \\pi r^2 h = ${v.toFixed(2)}`,
        surfaceAreaTex: `TSA = 2\\pi r(r+h) = ${sa.toFixed(2)}`,
        lateralTex: `CSA = 2\\pi r h = ${csa.toFixed(2)}`,
        supportsUnfold: true,
        supportsCrossSection: true,
        dimLabels: { a: "Radius r", b: "Height h", c: "—" },
      };
    }
    case "cone": {
      const r = a / 2;
      const l = Math.hypot(r, b);
      const baseArea = pi * r * r;
      const csa = pi * r * l;
      const v = (baseArea * b) / 3;
      const sa = csa + baseArea;
      const sectorAngleDeg = l > 0 ? (360 * r) / l : 0;
      return {
        title: "Cone",
        volume: v,
        surfaceArea: sa,
        lateralArea: csa,
        baseArea,
        slantHeight: l,
        sectorAngleDeg,
        volumeTex: `V = \\tfrac{1}{3}\\pi r^2 h = ${v.toFixed(2)}`,
        surfaceAreaTex: `TSA = \\pi r(r+l) = ${sa.toFixed(2)}`,
        lateralTex: `CSA = \\pi r l = ${csa.toFixed(2)}`,
        supportsUnfold: true,
        supportsCrossSection: true,
        supportsRightTriangle: true,
        dimLabels: { a: "Radius r", b: "Height h", c: "—" },
      };
    }
    case "sphere": {
      const r = a / 2;
      const v = (4 / 3) * pi * r ** 3;
      const sa = 4 * pi * r * r;
      return {
        title: "Sphere",
        volume: v,
        surfaceArea: sa,
        volumeTex: `V = \\tfrac{4}{3}\\pi r^3 = ${v.toFixed(2)}`,
        surfaceAreaTex: `SA = 4\\pi r^2 = ${sa.toFixed(2)}`,
        supportsUnfold: false,
        supportsCrossSection: true,
        dimLabels: { a: "Radius r", b: "—", c: "—" },
      };
    }
    case "hemisphere": {
      const r = a / 2;
      const csa = 2 * pi * r * r;
      const v = (2 / 3) * pi * r ** 3;
      const sa = 3 * pi * r * r;
      return {
        title: "Hemisphere",
        volume: v,
        surfaceArea: sa,
        lateralArea: csa,
        baseArea: pi * r * r,
        volumeTex: `V = \\tfrac{2}{3}\\pi r^3 = ${v.toFixed(2)}`,
        surfaceAreaTex: `TSA = 3\\pi r^2 = ${sa.toFixed(2)}`,
        lateralTex: `CSA = 2\\pi r^2 = ${csa.toFixed(2)}`,
        supportsUnfold: false,
        supportsCrossSection: true,
        dimLabels: { a: "Radius r", b: "—", c: "—" },
      };
    }
  }
}

/**
 * Minimal fallback badge when WebGL is unavailable in the host environment.
 */
export function renderSolid3D(
  ctx: CanvasRenderingContext2D,
  el: Model3DElement,
  width: number,
  height: number,
  isDarkTheme: boolean,
  _boardBackgroundHex?: string
): void {
  void _boardBackgroundHex;
  const metrics = getSolidMetrics(el.solidKind, el.dimA, el.dimB, el.dimC);
  ctx.save();
  ctx.strokeStyle = isDarkTheme ? "#94a3b8" : "#475569";
  ctx.fillStyle = isDarkTheme
    ? "rgba(30, 41, 59, 0.45)"
    : "rgba(241, 245, 249, 0.7)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.roundRect(12, 12, Math.max(40, width - 24), Math.max(40, height - 24), 14);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = isDarkTheme ? "#e2e8f0" : "#0f172a";
  ctx.font = "600 13px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`3D ${metrics.title} (WebGL unavailable)`, width / 2, height / 2);
  ctx.restore();
}
