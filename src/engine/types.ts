export type BoardTheme = "paper" | "cream" | "chalkboard" | "midnight";
export type GridStyle = "none" | "dots" | "grid" | "isometric" | "lined";
export type RenderStyle = "precision" | "sketch";
export type StrokeDash = "solid" | "dashed" | "dotted";

export type ShapeKind =
  | "rectangle"
  | "square"
  | "circle"
  | "ellipse"
  | "diamond"
  | "triangle"
  | "right-triangle"
  | "isosceles-triangle"
  | "equilateral-triangle"
  | "parallelogram"
  | "trapezoid"
  | "hexagon"
  | "axes-2d"
  | "number-line"
  | "cube"
  | "cylinder"
  | "cone"
  | "sphere";

export type Solid3DKind =
  | "cube"
  | "cuboid"
  | "square-pyramid"
  | "triangular-prism"
  | "tetrahedron"
  | "octahedron"
  | "cylinder"
  | "cone"
  | "sphere"
  | "hemisphere";

export type ToolType =
  | "select"
  | "pan"
  | "pen"
  | "highlighter"
  | "eraser"
  | "fill"
  | "line"
  | "arrow"
  | "shape"
  | "model3d"
  | "text"
  | "laser";

export interface Point {
  x: number;
  y: number;
}

export interface StrokePoint extends Point {
  pressure?: number;
}

export interface Viewport {
  /** World coordinate offset mapped to screen (0,0) */
  x: number;
  y: number;
  /** Scale factor (1 = 100%, range 0.1 to 8.0) */
  zoom: number;
}

export interface BaseElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Rotation in radians around element center */
  rotation: number;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
  renderStyle: RenderStyle;
  locked: boolean;
  groupId?: string;
  lockAspect?: boolean;
  seed: number;
  createdAt: number;
  updatedAt: number;
}

export interface StrokeElement extends BaseElement {
  type: "stroke";
  /** Points relative to (x, y) */
  points: StrokePoint[];
  isHighlighter: boolean;
}

export interface ShapeElement extends BaseElement {
  type: "shape";
  shapeKind: ShapeKind;
  strokeDash: StrokeDash;
  label?: string;
  /** Show geometric annotations (90° right-angle box, center radius, tick marks) */
  showAnnotations: boolean;
}

export interface LineElement extends BaseElement {
  type: "line";
  /** Endpoints relative to (x, y), typically [start, end] */
  points: [Point, Point];
  /** Optional quadratic control point relative to (x, y) */
  curveControl?: Point;
  startMarker: "none" | "arrow" | "dot";
  endMarker: "none" | "arrow" | "dot";
  strokeDash: StrokeDash;
  label?: string;
  showLength?: boolean;
}

export interface TextElement extends BaseElement {
  type: "text";
  text: string;
  fontSize: number;
  fontFamily: "sans" | "hand" | "mono" | "serif";
  textAlign: "left" | "center" | "right";
}

export interface LatexElement extends BaseElement {
  type: "latex";
  expression: string;
  fontSize: number;
  displayMode: boolean;
}

export interface ImageElement extends BaseElement {
  type: "image";
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  isPdfPage?: boolean;
  pdfPageNumber?: number;
  /** Rasterized contiguous flood-fill region created by the Fill Bucket tool */
  isFillRegion?: boolean;
}

export interface Model3DElement extends BaseElement {
  type: "model3d";
  solidKind: Solid3DKind;
  yaw: number;
  pitch: number;
  /** 0 = 3D solid, 1 = 2D unfolded net */
  unfold: number;
  /** Primary dimension (width / diameter / side) in math units */
  dimA: number;
  /** Height in math units */
  dimB: number;
  /** Depth in math units */
  dimC: number;
  showEdges: boolean;
  showHiddenEdges: boolean;
  showMeasurements: boolean;
  showRightTriangle?: boolean;
  surfaceMode?: "solid" | "xray" | "wireframe";
  userScale?: number;
  showFormula: boolean;
  showCrossSection: boolean;
  slicePosition: number;
  sliceAngle: number;
  faceOpacity: number;
  autoRotate: boolean;
}

export type BoardElement =
  | StrokeElement
  | ShapeElement
  | LineElement
  | TextElement
  | LatexElement
  | ImageElement
  | Model3DElement;

export interface BoardSettings {
  theme: BoardTheme;
  customBackgroundColor?: string;
  gridStyle: GridStyle;
  lastActiveGridStyle?: Exclude<GridStyle, "none">;
  gridSize: number;
  snapToGrid: boolean;
  defaultRenderStyle: RenderStyle;
}

export interface BoardPage {
  id: string;
  title: string;
  elements: BoardElement[];
  viewport: Viewport;
  thumbnailUrl?: string;
}

export interface BoardDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  viewport: Viewport;
  settings: BoardSettings;
  elements: BoardElement[];
  pages: BoardPage[];
  activePageId: string;
}

export interface ToolOptions {
  strokeColor: string;
  fillColor: string;
  bucketColor: string;
  strokeWidth: number;
  opacity: number;
  renderStyle: RenderStyle;
  strokeDash: StrokeDash;
  shapeKind: ShapeKind;
  solidKind: Solid3DKind;
  showAnnotations: boolean;
  fontSize: number;
  fontFamily: "sans" | "hand" | "mono" | "serif";
}

export interface RulerState {
  visible: boolean;
  /** World center X/Y */
  x: number;
  y: number;
  /** Angle in radians */
  angle: number;
  /** World length in px (100px = 1 unit/cm) */
  length: number;
  snapEnabled: boolean;
}

export interface ProtractorState {
  visible: boolean;
  x: number;
  y: number;
  angle: number;
  radius: number;
}

export interface CompassState {
  visible: boolean;
  /** Pivot center in world coordinates */
  x: number;
  y: number;
  radius: number;
  angle: number;
}

export interface SpotlightState {
  active: boolean;
  /** Screen coordinates */
  x: number;
  y: number;
  radius: number;
  shape: "circle" | "rect";
  width: number;
  height: number;
  dimOpacity: number;
}

export interface ScreenShadeState {
  active: boolean;
  /** Percentage of viewport covered (0..100) */
  coverage: number;
  edge: "top" | "bottom" | "left" | "right";
}

export interface ThemePalette {
  name: string;
  background: string;
  gridMinor: string;
  gridMajor: string;
  defaultStroke: string;
  uiSurface: string;
  uiBorder: string;
  uiText: string;
  isDark: boolean;
}

export const BOARD_THEMES: Record<BoardTheme, ThemePalette> = {
  paper: {
    name: "Paper White",
    background: "#f8fafc",
    gridMinor: "rgba(148, 163, 184, 0.22)",
    gridMajor: "rgba(100, 116, 139, 0.36)",
    defaultStroke: "#0f172a",
    uiSurface: "rgba(255, 255, 255, 0.92)",
    uiBorder: "rgba(226, 232, 240, 0.95)",
    uiText: "#0f172a",
    isDark: false,
  },
  cream: {
    name: "Warm Cream",
    background: "#fdfbf4",
    gridMinor: "rgba(180, 160, 120, 0.2)",
    gridMajor: "rgba(140, 120, 85, 0.35)",
    defaultStroke: "#1e293b",
    uiSurface: "rgba(255, 253, 247, 0.94)",
    uiBorder: "rgba(229, 221, 204, 0.95)",
    uiText: "#1e293b",
    isDark: false,
  },
  chalkboard: {
    name: "Chalkboard",
    background: "#163026",
    gridMinor: "rgba(167, 243, 208, 0.1)",
    gridMajor: "rgba(167, 243, 208, 0.22)",
    defaultStroke: "#f8fafc",
    uiSurface: "rgba(17, 38, 30, 0.92)",
    uiBorder: "rgba(52, 94, 77, 0.75)",
    uiText: "#f1f5f9",
    isDark: true,
  },
  midnight: {
    name: "Midnight Dark",
    background: "#0f172a",
    gridMinor: "rgba(148, 163, 184, 0.12)",
    gridMajor: "rgba(148, 163, 184, 0.24)",
    defaultStroke: "#f1f5f9",
    uiSurface: "rgba(15, 23, 42, 0.92)",
    uiBorder: "rgba(51, 65, 85, 0.85)",
    uiText: "#f8fafc",
    isDark: true,
  },
};

export const STROKE_PALETTE = [
  "#0f172a", // Slate Ink
  "#f8fafc", // Chalk White
  "#2563eb", // Cobalt Blue
  "#dc2626", // Crimson Red
  "#059669", // Emerald Green
  "#d97706", // Amber Gold
  "#7c3aed", // Violet
  "#0891b2", // Cyan
  "#db2777", // Magenta
];

import {
  getContrastRatio,
  getRelativeLuminance,
  parseColor,
} from "./contrast";

export function isHexColorDark(hex: string): boolean {
  const rgb = parseColor(hex);
  if (!rgb) return false;
  return getRelativeLuminance(rgb) < 0.32;
}

export function resolveThemePalette(settings: BoardSettings): ThemePalette {
  const base = BOARD_THEMES[settings.theme];
  const bg = settings.customBackgroundColor || base.background;
  const dark = isHexColorDark(bg);

  if (!settings.customBackgroundColor) {
    return base;
  }

  const lightContrast = getContrastRatio("#f8fafc", bg);
  const darkContrast = getContrastRatio("#0f172a", bg);
  const defaultStroke = lightContrast >= darkContrast ? "#f8fafc" : "#0f172a";

  return {
    name: "Custom",
    background: bg,
    gridMinor: dark ? "rgba(241, 245, 249, 0.14)" : "rgba(15, 23, 42, 0.12)",
    gridMajor: dark ? "rgba(241, 245, 249, 0.28)" : "rgba(15, 23, 42, 0.24)",
    defaultStroke,
    uiSurface: dark ? "rgba(15, 23, 42, 0.94)" : "rgba(255, 255, 255, 0.96)",
    uiBorder: dark ? "rgba(51, 65, 85, 0.85)" : "rgba(226, 232, 240, 0.95)",
    uiText: dark ? "#f8fafc" : "#0f172a",
    isDark: dark,
  };
}

export const CUSTOM_BG_SWATCHES = [
  "#ffffff",
  "#f8fafc",
  "#fdfbf4",
  "#fef9c3",
  "#ecfdf5",
  "#eff6ff",
  "#163026",
  "#1e293b",
  "#0f172a",
  "#09090b",
];

export const FILL_PALETTE = [
  "transparent",
  "rgba(37, 99, 235, 0.14)",
  "rgba(220, 38, 38, 0.14)",
  "rgba(5, 150, 105, 0.14)",
  "rgba(217, 119, 6, 0.16)",
  "rgba(124, 58, 237, 0.14)",
  "rgba(250, 204, 21, 0.25)",
  "rgba(15, 23, 42, 0.08)",
];

export const BUCKET_PALETTE = [
  "transparent",
  "#ef4444",
  "#f97316",
  "#facc15",
  "#22c55e",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#0f172a",
  "#ffffff",
];
