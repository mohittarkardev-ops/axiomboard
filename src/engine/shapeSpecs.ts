import { BoundingBox } from "./geometry";
import { BoardElement, Point, ShapeElement, ShapeKind } from "./types";

export type ShapeHandleMode = "all" | "corner" | "horizontal";

/**
 * Intrinsic width / height aspect ratio lock for geometrically constrained 2D shapes.
 * Returns null if width and height may vary independently.
 */
export function getShapeAspectLock(kind: ShapeKind): number | null {
  switch (kind) {
    case "circle":
    case "square":
    case "sphere":
    case "cube":
      return 1;
    case "equilateral-triangle":
      // width = a, height = (sqrt(3) / 2) * a
      return 2 / Math.sqrt(3);
    case "hexagon":
      // Pointy-top regular hexagon: width = sqrt(3) * s, height = 2 * s
      return Math.sqrt(3) / 2;
    default:
      return null;
  }
}

export function normalizeShapeAspect(el: ShapeElement): ShapeElement {
  const aspect = getShapeAspectLock(el.shapeKind);
  if (aspect === null) return el;
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const nextW = Math.min(Math.abs(el.width), Math.abs(el.height) * aspect);
  const nextH = nextW / aspect;
  return {
    ...el,
    width: nextW,
    height: nextH,
    x: cx - nextW / 2,
    y: cy - nextH / 2,
  };
}

export function getElementHandleMode(el: BoardElement): ShapeHandleMode {
  if (el.type === "model3d") return "corner";
  if (el.type === "shape") {
    if (el.shapeKind === "number-line") return "horizontal";
    if (getShapeAspectLock(el.shapeKind) !== null) return "corner";
  }
  return "all";
}

/**
 * Constrain drag-creation bounds for a 2D shape so mathematically locked shapes
 * (circle, square, equilateral triangle, regular hexagon, cube/sphere wireframes)
 * maintain exact geometric proportions even while drawing.
 */
export function constrainShapeDragBox(
  kind: ShapeKind,
  start: Point,
  current: Point,
  shiftKey: boolean
): { x: number; y: number; width: number; height: number } {
  const dx = current.x - start.x;
  const dy = current.y - start.y;
  const aspect = getShapeAspectLock(kind);

  let w = Math.abs(dx);
  let h = Math.abs(dy);

  if (aspect !== null) {
    w = Math.max(w, h * aspect);
    h = w / aspect;
  } else if (shiftKey) {
    const side = Math.max(w, h);
    w = side;
    h = side;
  }

  w = Math.max(8, w);
  h = aspect !== null ? Math.max(8, w / aspect) : Math.max(kind === "number-line" ? 56 : 8, h);

  const sx = dx < 0 ? -1 : 1;
  const sy = dy < 0 ? -1 : 1;
  const endX = start.x + sx * w;
  const endY = start.y + sy * h;

  return {
    x: Math.min(start.x, endX),
    y: Math.min(start.y, endY),
    width: w,
    height: h,
  };
}

/**
 * Resize an element's bounding box while preserving `targetAspect = width / height`,
 * anchored cleanly at the corner opposite the dragged handle.
 */
export function resizeBoxWithAspect(
  origBounds: BoundingBox,
  handle: string,
  rawWorld: Point,
  targetAspect: number,
  minSize = 16
): { left: number; top: number; width: number; height: number } {
  let rawW = origBounds.width;
  let rawH = origBounds.height;

  if (handle.includes("w")) rawW = origBounds.maxX - rawWorld.x;
  else if (handle.includes("e")) rawW = rawWorld.x - origBounds.minX;

  if (handle.includes("n")) rawH = origBounds.maxY - rawWorld.y;
  else if (handle.includes("s")) rawH = rawWorld.y - origBounds.minY;

  rawW = Math.max(minSize, rawW);
  rawH = Math.max(minSize, rawH);

  let nextW: number;
  let nextH: number;
  if (handle === "n" || handle === "s") {
    nextH = rawH;
    nextW = nextH * targetAspect;
  } else if (handle === "e" || handle === "w") {
    nextW = rawW;
    nextH = nextW / targetAspect;
  } else {
    nextW = Math.max(rawW, rawH * targetAspect);
    nextH = nextW / targetAspect;
  }

  const left = handle.includes("w") ? origBounds.maxX - nextW : origBounds.minX;
  const top = handle.includes("n") ? origBounds.maxY - nextH : origBounds.minY;

  return { left, top, width: nextW, height: nextH };
}

export interface ShapeInspectorField {
  id: string;
  label: string;
  symbol: string;
  min: number;
  max: number;
  step: number;
  precision: number;
  unit?: string;
  getValue: (el: ShapeElement) => number;
  applyValue: (el: ShapeElement, value: number) => ShapeElement;
}

export interface ShapeInspectorSpec {
  title: string;
  fields: ShapeInspectorField[];
  formulaSummary?: string;
}

function resizeCentered(
  el: ShapeElement,
  nextW: number,
  nextH: number
): ShapeElement {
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

/**
 * Single-source-of-truth geometric dimensions & formulas shown in PropertyInspector
 * for every 2D shape kind (100 world px = 1.00 u).
 */
export function getShapeInspectorSpec(el: ShapeElement): ShapeInspectorSpec {
  const wU = Math.abs(el.width) / 100;
  const hU = Math.abs(el.height) / 100;

  switch (el.shapeKind) {
    case "circle": {
      const rU = Math.min(wU, hU) / 2;
      const d = 2 * rU;
      const c = 2 * Math.PI * rU;
      const area = Math.PI * rU * rU;
      return {
        title: "Circle Properties",
        fields: [
          {
            id: "radius",
            label: "Radius r",
            symbol: "r",
            min: 0.1,
            max: 6,
            step: 0.1,
            precision: 2,
            getValue: (s) => Math.min(Math.abs(s.width), Math.abs(s.height)) / 200,
            applyValue: (s, r) => resizeCentered(s, r * 200, r * 200),
          },
        ],
        formulaSummary: `d = ${d.toFixed(2)} u  ·  C = ${c.toFixed(2)}  ·  A = ${area.toFixed(2)}`,
      };
    }

    case "square": {
      const a = Math.min(wU, hU);
      return {
        title: "Square Properties",
        fields: [
          {
            id: "side",
            label: "Side a",
            symbol: "a",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 2,
            getValue: (s) => Math.min(Math.abs(s.width), Math.abs(s.height)) / 100,
            applyValue: (s, val) => resizeCentered(s, val * 100, val * 100),
          },
        ],
        formulaSummary: `P = ${(4 * a).toFixed(2)} u  ·  A = ${(a * a).toFixed(2)}`,
      };
    }

    case "equilateral-triangle": {
      const a = wU;
      const triH = (a * Math.sqrt(3)) / 2;
      const area = (Math.sqrt(3) / 4) * a * a;
      return {
        title: "Equilateral Triangle",
        fields: [
          {
            id: "side",
            label: "Side a",
            symbol: "a",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 2,
            getValue: (s) => Math.abs(s.width) / 100,
            applyValue: (s, side) =>
              resizeCentered(s, side * 100, (side * 100 * Math.sqrt(3)) / 2),
          },
        ],
        formulaSummary: `h = ${triH.toFixed(2)} u  ·  A = ${area.toFixed(2)}`,
      };
    }

    case "hexagon": {
      const side = hU / 2;
      const area = ((3 * Math.sqrt(3)) / 2) * side * side;
      return {
        title: "Regular Hexagon",
        fields: [
          {
            id: "side",
            label: "Side s",
            symbol: "s",
            min: 0.2,
            max: 6,
            step: 0.1,
            precision: 2,
            getValue: (s) => Math.abs(s.height) / 200,
            applyValue: (s, sideVal) =>
              resizeCentered(s, Math.sqrt(3) * sideVal * 100, 2 * sideVal * 100),
          },
        ],
        formulaSummary: `P = ${(6 * side).toFixed(2)} u  ·  A = ${area.toFixed(2)}`,
      };
    }

    case "ellipse": {
      const a = wU / 2;
      const b = hU / 2;
      return {
        title: "Ellipse Semi-Axes",
        fields: [
          {
            id: "rx",
            label: "Semi-Axis a",
            symbol: "a",
            min: 0.1,
            max: 6,
            step: 0.1,
            precision: 2,
            getValue: (s) => Math.abs(s.width) / 200,
            applyValue: (s, rx) => resizeCentered(s, rx * 200, s.height),
          },
          {
            id: "ry",
            label: "Semi-Axis b",
            symbol: "b",
            min: 0.1,
            max: 6,
            step: 0.1,
            precision: 2,
            getValue: (s) => Math.abs(s.height) / 200,
            applyValue: (s, ry) => resizeCentered(s, s.width, ry * 200),
          },
        ],
        formulaSummary: `A = πab = ${(Math.PI * a * b).toFixed(2)}`,
      };
    }

    case "diamond":
      return {
        title: "Rhombus Diagonals",
        fields: [
          {
            id: "d1",
            label: "Diagonal d₁",
            symbol: "d₁",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.width) / 100,
            applyValue: (s, d1) => resizeCentered(s, d1 * 100, s.height),
          },
          {
            id: "d2",
            label: "Diagonal d₂",
            symbol: "d₂",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.height) / 100,
            applyValue: (s, d2) => resizeCentered(s, s.width, d2 * 100),
          },
        ],
        formulaSummary: `A = ½·d₁·d₂ = ${(0.5 * wU * hU).toFixed(2)}`,
      };

    case "right-triangle": {
      const cU = Math.hypot(wU, hU);
      return {
        title: "Right Triangle",
        fields: [
          {
            id: "b",
            label: "Base b",
            symbol: "b",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.width) / 100,
            applyValue: (s, val) => ({ ...s, width: val * 100 }),
          },
          {
            id: "a",
            label: "Height a",
            symbol: "a",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.height) / 100,
            applyValue: (s, val) => ({ ...s, height: val * 100 }),
          },
        ],
        formulaSummary: `c = ${cU.toFixed(2)} u  ·  A = ${(0.5 * wU * hU).toFixed(2)}`,
      };
    }

    case "isosceles-triangle":
    case "triangle":
      return {
        title:
          el.shapeKind === "isosceles-triangle"
            ? "Isosceles Triangle"
            : "Triangle Dimensions",
        fields: [
          {
            id: "base",
            label: "Base b",
            symbol: "b",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.width) / 100,
            applyValue: (s, b) => ({ ...s, width: b * 100 }),
          },
          {
            id: "height",
            label: "Height h",
            symbol: "h",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.height) / 100,
            applyValue: (s, h) => ({ ...s, height: h * 100 }),
          },
        ],
        formulaSummary: `A = ½bh = ${(0.5 * wU * hU).toFixed(2)}`,
      };

    case "parallelogram": {
      const baseU = wU * 0.78;
      return {
        title: "Parallelogram",
        fields: [
          {
            id: "base",
            label: "Base b",
            symbol: "b",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => (Math.abs(s.width) * 0.78) / 100,
            applyValue: (s, b) => ({ ...s, width: (b / 0.78) * 100 }),
          },
          {
            id: "height",
            label: "Height h",
            symbol: "h",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.height) / 100,
            applyValue: (s, h) => ({ ...s, height: h * 100 }),
          },
        ],
        formulaSummary: `A = b·h = ${(baseU * hU).toFixed(2)}`,
      };
    }

    case "trapezoid": {
      const topU = wU * 0.6;
      return {
        title: "Trapezoid",
        fields: [
          {
            id: "base",
            label: "Base b₁",
            symbol: "b",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.width) / 100,
            applyValue: (s, b) => ({ ...s, width: b * 100 }),
          },
          {
            id: "height",
            label: "Height h",
            symbol: "h",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.height) / 100,
            applyValue: (s, h) => ({ ...s, height: h * 100 }),
          },
        ],
        formulaSummary: `b₂ = ${topU.toFixed(1)} u  ·  A = ${(0.5 * (wU + topU) * hU).toFixed(2)}`,
      };
    }

    case "number-line":
      return {
        title: "Number Line",
        fields: [
          {
            id: "length",
            label: "Length L",
            symbol: "L",
            min: 1,
            max: 16,
            step: 0.2,
            precision: 1,
            getValue: (s) => Math.abs(s.width) / 100,
            applyValue: (s, len) => resizeCentered(s, len * 100, s.height),
          },
        ],
      };

    case "cube": {
      // Cube front square side a = totalBox / 1.36 (oblique extrusion = 0.36 * a)
      const a = Math.min(wU, hU) / 1.36;
      return {
        title: "Cube (2D Sketch)",
        fields: [
          {
            id: "side",
            label: "Side a",
            symbol: "a",
            min: 0.3,
            max: 10,
            step: 0.1,
            precision: 1,
            getValue: (s) =>
              Math.min(Math.abs(s.width), Math.abs(s.height)) / (1.36 * 100),
            applyValue: (s, side) =>
              resizeCentered(s, side * 1.36 * 100, side * 1.36 * 100),
          },
        ],
        formulaSummary: `V = a³ = ${(a ** 3).toFixed(2)}  ·  SA = 6a² = ${(6 * a * a).toFixed(2)}`,
      };
    }

    case "sphere":
      return {
        title: "Sphere (2D Sketch)",
        fields: [
          {
            id: "radius",
            label: "Radius r",
            symbol: "r",
            min: 0.2,
            max: 6,
            step: 0.1,
            precision: 2,
            getValue: (s) => Math.min(Math.abs(s.width), Math.abs(s.height)) / 200,
            applyValue: (s, r) => resizeCentered(s, r * 200, r * 200),
          },
        ],
        formulaSummary: `V = ⁴⁄₃πr³ = ${((4 / 3) * Math.PI * (wU / 2) ** 3).toFixed(2)}`,
      };

    case "cylinder":
    case "cone":
      return {
        title:
          el.shapeKind === "cylinder"
            ? "Cylinder (2D Sketch)"
            : "Cone (2D Sketch)",
        fields: [
          {
            id: "radius",
            label: "Radius r",
            symbol: "r",
            min: 0.2,
            max: 6,
            step: 0.1,
            precision: 2,
            getValue: (s) => Math.abs(s.width) / 200,
            applyValue: (s, r) => resizeCentered(s, r * 200, s.height),
          },
          {
            id: "height",
            label: "Height h",
            symbol: "h",
            min: 0.3,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.height) / 100,
            applyValue: (s, h) => ({ ...s, height: h * 100 }),
          },
        ],
      };

    case "axes-2d":
      return {
        title: "Coordinate Axes",
        fields: [
          {
            id: "w",
            label: "Width w",
            symbol: "w",
            min: 0.5,
            max: 14,
            step: 0.2,
            precision: 1,
            getValue: (s) => Math.abs(s.width) / 100,
            applyValue: (s, w) => resizeCentered(s, w * 100, s.height),
          },
          {
            id: "h",
            label: "Height h",
            symbol: "h",
            min: 0.5,
            max: 14,
            step: 0.2,
            precision: 1,
            getValue: (s) => Math.abs(s.height) / 100,
            applyValue: (s, h) => resizeCentered(s, s.width, h * 100),
          },
        ],
      };

    case "rectangle":
    default:
      return {
        title: "Rectangle",
        fields: [
          {
            id: "w",
            label: "Width w",
            symbol: "w",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.width) / 100,
            applyValue: (s, w) => ({ ...s, width: w * 100 }),
          },
          {
            id: "h",
            label: "Height h",
            symbol: "h",
            min: 0.2,
            max: 12,
            step: 0.1,
            precision: 1,
            getValue: (s) => Math.abs(s.height) / 100,
            applyValue: (s, h) => ({ ...s, height: h * 100 }),
          },
        ],
        formulaSummary: `P = ${(2 * (wU + hU)).toFixed(1)} u  ·  A = ${(wU * hU).toFixed(2)}`,
      };
  }
}
