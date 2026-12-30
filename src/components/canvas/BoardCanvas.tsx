"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BoardDocument,
  BoardElement,
  ImageElement,
  LineElement,
  Point,
  ShapeElement,
  StrokeElement,
  StrokePoint,
  TextElement,
} from "@/engine/types";
import { hitTestFillPixel, performFloodFill } from "@/engine/floodFill";
import { createModel3DElement } from "@/engine/math3d/solid3dEngine";
import { syncModel3DBounds } from "@/engine/math3d/threeRenderer";
import {
  BoundingBox,
  boxesIntersect,
  generateId,
  getElementBounds,
  getElementCenter,
  getRotatedBoundingBox,
  getSelectionBounds,
  hitTestElement,
  normalizeStrokeBounds,
  randomSeed,
  rotatePoint,
  screenToWorld,
  snapAngle,
  snapPointToRuler,
  snapValue,
} from "@/engine/geometry";
import { renderPreviewElement, renderScene } from "@/engine/renderer/canvasRenderer";
import {
  constrainShapeDragBox,
  getShapeAspectLock,
  resizeBoxWithAspect,
} from "@/engine/shapeSpecs";
import { useBoardStore } from "@/store/useBoardStore";
import { VirtualInstruments } from "@/components/math/VirtualInstruments";
import { InteractiveLayer } from "./InteractiveLayer";
import {
  LaserAndAttentionOverlay,
  LaserPoint,
} from "./LaserAndAttentionOverlay";
import { ResizeHandleKind } from "./SelectionHandles";

function hitTestBoardElement(
  el: BoardElement,
  worldPoint: Point,
  zoom: number
): boolean {
  if (el.type === "image" && el.isFillRegion) {
    return hitTestFillPixel(el, worldPoint);
  }
  return hitTestElement(el, worldPoint, zoom);
}

function safeSetPointerCapture(
  el: Element | null | undefined,
  pointerId: number
): void {
  try {
    el?.setPointerCapture(pointerId);
  } catch {
    // Ignore capture errors for synthetic or ended pointers
  }
}

function safeReleasePointerCapture(
  el: Element | null | undefined,
  pointerId: number
): void {
  try {
    if (el?.hasPointerCapture(pointerId)) {
      el.releasePointerCapture(pointerId);
    }
  } catch {
    // Ignore release errors for synthetic or ended pointers
  }
}

interface BoardCanvasProps {
  onPdfFileDrop?: (file: File) => void;
}

/**
 * Uniformly scale an element around `anchorWorld` + optional translation `shiftWorld`,
 * preserving aspect locks, vector stroke/line geometry, font sizes, and 3D model scale.
 */
function scaleElementAroundAnchor(
  orig: BoardElement,
  scale: number,
  anchorWorld: Point,
  shiftWorld: Point = { x: 0, y: 0 }
): BoardElement {
  const clampedScale = Math.max(0.15, Math.min(6, scale));
  if (orig.type === "model3d") {
    const origScale = orig.userScale ?? 1;
    const nextUserScale = Math.max(0.35, Math.min(3.5, origScale * clampedScale));
    const sized = syncModel3DBounds({ ...orig, userScale: nextUserScale });
    const origCx = orig.x + orig.width / 2;
    const origCy = orig.y + orig.height / 2;
    const nextCx =
      anchorWorld.x + (origCx - anchorWorld.x) * clampedScale + shiftWorld.x;
    const nextCy =
      anchorWorld.y + (origCy - anchorWorld.y) * clampedScale + shiftWorld.y;
    return {
      ...sized,
      x: nextCx - sized.width / 2,
      y: nextCy - sized.height / 2,
    };
  }

  const nextW = Math.max(12, orig.width * clampedScale);
  const nextH = Math.max(12, orig.height * clampedScale);
  const actualScaleX = nextW / Math.max(1, orig.width);
  const actualScaleY = nextH / Math.max(1, orig.height);
  const nextX =
    anchorWorld.x + (orig.x - anchorWorld.x) * actualScaleX + shiftWorld.x;
  const nextY =
    anchorWorld.y + (orig.y - anchorWorld.y) * actualScaleY + shiftWorld.y;

  if (orig.type === "stroke") {
    return {
      ...orig,
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
      points: orig.points.map((p) => ({
        ...p,
        x: p.x * actualScaleX,
        y: p.y * actualScaleY,
      })),
    };
  }
  if (orig.type === "line") {
    const lx = orig.lockAspect ? clampedScale : actualScaleX;
    const ly = orig.lockAspect ? clampedScale : actualScaleY;
    return {
      ...orig,
      x: orig.lockAspect
        ? anchorWorld.x + (orig.x - anchorWorld.x) * clampedScale + shiftWorld.x
        : nextX,
      y: orig.lockAspect
        ? anchorWorld.y + (orig.y - anchorWorld.y) * clampedScale + shiftWorld.y
        : nextY,
      width: orig.lockAspect ? Math.max(4, orig.width * clampedScale) : nextW,
      height: orig.lockAspect ? Math.max(4, orig.height * clampedScale) : nextH,
      points: [
        { x: orig.points[0].x * lx, y: orig.points[0].y * ly },
        { x: orig.points[1].x * lx, y: orig.points[1].y * ly },
      ],
      ...(orig.curveControl
        ? {
            curveControl: {
              x: orig.curveControl.x * lx,
              y: orig.curveControl.y * ly,
            },
          }
        : {}),
    };
  }
  if (orig.type === "text" || orig.type === "latex") {
    return {
      ...orig,
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
      fontSize: Math.max(
        10,
        Math.min(120, Math.round(orig.fontSize * actualScaleY))
      ),
    };
  }
  return {
    ...orig,
    x: nextX,
    y: nextY,
    width: nextW,
    height: nextH,
  };
}

type InteractionMode =
  | { kind: "none" }
  | { kind: "pan"; startClientX: number; startClientY: number; origVx: number; origVy: number }
  | { kind: "laser"; startClientX: number; startClientY: number }
  | { kind: "pinch-zoom"; startDist: number; startMidWorld: Point; origZoom: number }
  | {
      kind: "pinch-resize";
      startDist: number;
      startMidWorld: Point;
      snapshotBefore: BoardElement[];
      origSelected: Map<string, BoardElement>;
    }
  | {
      kind: "draw-stroke";
      points: StrokePoint[];
      isHighlighter: boolean;
      strokeWidth: number;
    }
  | { kind: "draw-line"; start: Point; current: Point; isArrow: boolean }
  | { kind: "draw-shape"; start: Point; current: Point; shiftKey: boolean }
  | {
      kind: "draw-text";
      start: Point;
      current: Point;
      startClientX: number;
      startClientY: number;
      existingTextId?: string;
    }
  | { kind: "marquee"; start: Point; current: Point }
  | {
      kind: "erase";
      snapshotBefore: BoardElement[];
      erasedIds: Set<string>;
      startClientX: number;
      startClientY: number;
    }
  | {
      kind: "move";
      startWorld: Point;
      snapshotBefore: BoardElement[];
      initialPositions: Map<string, { x: number; y: number }>;
    }
  | {
      kind: "transform";
      handle: ResizeHandleKind;
      origEls: Map<string, BoardElement>;
      origBounds: BoundingBox;
      snapshotBefore: BoardElement[];
      startWorld: Point;
      startClientX: number;
      startClientY: number;
    };

export const BoardCanvas: React.FC<BoardCanvasProps> = ({ onPdfFileDrop }) => {
  const {
    doc,
    activeTool,
    toolOptions,
    selectedIds,
    editingElementId,
    ruler,
    presentMode,
    setActiveTool,
    setSelectedIds,
    setEditingElementId,
    setSlidesSidebarOpen,
    setViewport,
    panBy,
    zoomAt,
    addElement,
    setElementsDirect,
    commitElementsSnapshot,
    deleteSelected,
    duplicateSelected,
    undo,
    redo,
    setDocument,
  } = useBoardStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const interactionRef = useRef<InteractionMode>({ kind: "none" });
  const activePointersRef = useRef<Map<number, Point>>(new Map());
  const activePointerIdRef = useRef<number | null>(null);
  const activePointerTypeRef = useRef<string>("");
  const wheelPinchRef = useRef<{
    timer: ReturnType<typeof setTimeout> | null;
    snapshotBefore: BoardElement[] | null;
  }>({ timer: null, snapshotBefore: null });
  const spaceDownRef = useRef(false);
  const laserPointsRef = useRef<LaserPoint[]>([]);
  const [previewElement, setPreviewElement] = useState<BoardElement | null>(null);
  const [marqueeBox, setMarqueeBox] = useState<BoundingBox | null>(null);
  const marqueeBoxRef = useRef<BoundingBox | null>(null);
  const [renderTick, setRenderTick] = useState(0);

  const windowMoveHandlerRef = useRef<(e: PointerEvent) => void>(() => {});
  const windowUpHandlerRef = useRef<(e: PointerEvent) => void>(() => {});
  const windowCancelHandlerRef = useRef<(e: PointerEvent) => void>(() => {});

  const onWindowPointerMove = useCallback((ev: PointerEvent) => {
    windowMoveHandlerRef.current(ev);
  }, []);
  const onWindowPointerUp = useCallback((ev: PointerEvent) => {
    windowUpHandlerRef.current(ev);
  }, []);
  const onWindowPointerCancel = useCallback((ev: PointerEvent) => {
    windowCancelHandlerRef.current(ev);
  }, []);

  const getCanvasPoint = useCallback(
    (clientX: number, clientY: number): Point => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: clientX, y: clientY };
      const rect = canvas.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    },
    []
  );

  const detachWindowDrag = useCallback(() => {
    window.removeEventListener("pointermove", onWindowPointerMove);
    window.removeEventListener("pointerup", onWindowPointerUp);
    window.removeEventListener("pointercancel", onWindowPointerCancel);
  }, [onWindowPointerMove, onWindowPointerUp, onWindowPointerCancel]);

  useEffect(() => {
    return () => {
      detachWindowDrag();
    };
  }, [detachWindowDrag]);

  const scheduleRedraw = useCallback(() => {
    setRenderTick((t) => t + 1);
  }, []);

  // Main Committed Canvas Render Effect (exact CSS rect + DPR ratio)
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, rect.width || window.innerWidth);
      const height = Math.max(1, rect.height || window.innerHeight);
      const targetW = Math.max(1, Math.round(width * dpr));
      const targetH = Math.max(1, Math.round(height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      renderScene(ctx, {
        width,
        height,
        viewport: doc.viewport,
        doc,
        editingElementId,
        onImageLoad: scheduleRedraw,
      });
    });
    return () => cancelAnimationFrame(rafId);
  }, [doc, editingElementId, renderTick, scheduleRedraw]);

  // Lightweight Active Preview Canvas (matches exact canvas rect + DPR ratio)
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    const baseCanvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = (baseCanvas ?? canvas).getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    const targetW = Math.max(1, Math.round(width * dpr));
    const targetH = Math.max(1, Math.round(height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    renderPreviewElement(ctx, width, height, doc.viewport, previewElement);
  }, [previewElement, doc.viewport, renderTick]);

  // ResizeObserver + window/visualViewport resize listener for responsive redraws
  useEffect(() => {
    const onResize = () => scheduleRedraw();
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && canvasRef.current) {
      ro = new ResizeObserver(() => scheduleRedraw());
      ro.observe(canvasRef.current);
    }
    return () => {
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [scheduleRedraw]);

  // Smooth auto-spin loop when any 3D shape on canvas has autoRotate enabled
  const hasAutoRotate3D = doc.elements.some(
    (el) => el.type === "model3d" && el.autoRotate
  );
  useEffect(() => {
    if (!hasAutoRotate3D) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const current = useBoardStore.getState().doc.elements;
      setElementsDirect(
        current.map((el) =>
          el.type === "model3d" && el.autoRotate
            ? syncModel3DBounds({ ...el, yaw: el.yaw + dt * 0.75 })
            : el
        )
      );
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasAutoRotate3D, setElementsDirect]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (e.code === "Space" && !isInput) {
        e.preventDefault();
        spaceDownRef.current = true;
        return;
      }

      if (isInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedIds(doc.elements.map((el) => el.id));
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
        return;
      }

      if (e.key === "Escape") {
        setSelectedIds([]);
        setEditingElementId(null);
        return;
      }

      if (presentMode) return;

      const key = e.key.toLowerCase();
      if (key === "v") setActiveTool("select");
      else if (key === "h") setActiveTool("pan");
      else if (key === "p") setActiveTool("pen");
      else if (key === "e") setActiveTool("eraser");
      else if (key === "b") setActiveTool("fill");
      else if (key === "l") setActiveTool("line");
      else if (key === "a") setActiveTool("arrow");
      else if (key === "r") {
        useBoardStore.getState().updateToolOptions({ shapeKind: "rectangle" });
        setActiveTool("shape");
      } else if (key === "o") {
        useBoardStore.getState().updateToolOptions({ shapeKind: "circle" });
        setActiveTool("shape");
      } else if (key === "t") setActiveTool("text");
      else if (key === "z") setActiveTool("laser");
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        spaceDownRef.current = false;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [
    doc.elements,
    presentMode,
    undo,
    redo,
    deleteSelected,
    duplicateSelected,
    setActiveTool,
    setSelectedIds,
    setEditingElementId,
    setSlidesSidebarOpen,
  ]);

  const normalizeSamplePressure = (pointerType: string, rawPressure: number) => {
    if (pointerType !== "pen") return 0.5;
    return rawPressure > 0 ? Math.max(0.32, Math.min(0.95, rawPressure)) : 0.5;
  };

  const buildStrokePreview = (
    points: StrokePoint[],
    isHighlighter: boolean,
    strokeWidthOverride?: number
  ): StrokeElement => {
    const liveOpts = useBoardStore.getState().toolOptions;
    const norm = normalizeStrokeBounds(points);
    const now = Date.now();
    return {
      id: "__preview__",
      type: "stroke",
      x: norm.x,
      y: norm.y,
      width: norm.width,
      height: norm.height,
      rotation: 0,
      strokeColor: liveOpts.strokeColor,
      fillColor: "transparent",
      strokeWidth: strokeWidthOverride ?? liveOpts.strokeWidth,
      opacity: liveOpts.opacity,
      renderStyle: liveOpts.renderStyle,
      locked: false,
      seed: 1,
      createdAt: now,
      updatedAt: now,
      points: norm.points,
      isHighlighter,
    };
  };

  const buildLinePreview = (
    start: Point,
    end: Point,
    isArrow: boolean
  ): LineElement => {
    const liveOpts = useBoardStore.getState().toolOptions;
    const minX = Math.min(start.x, end.x);
    const minY = Math.min(start.y, end.y);
    const now = Date.now();
    return {
      id: "__preview__",
      type: "line",
      x: minX,
      y: minY,
      width: Math.max(4, Math.abs(end.x - start.x)),
      height: Math.max(4, Math.abs(end.y - start.y)),
      rotation: 0,
      strokeColor: liveOpts.strokeColor,
      fillColor: "transparent",
      strokeWidth: liveOpts.strokeWidth,
      opacity: liveOpts.opacity,
      renderStyle: liveOpts.renderStyle,
      locked: false,
      seed: 1,
      createdAt: now,
      updatedAt: now,
      points: [
        { x: start.x - minX, y: start.y - minY },
        { x: end.x - minX, y: end.y - minY },
      ],
      startMarker: "none",
      endMarker: isArrow ? "arrow" : "none",
      strokeDash: liveOpts.strokeDash,
      showLength: ruler.visible,
    };
  };

  const buildShapePreview = (
    start: Point,
    current: Point,
    shiftKey = false
  ): ShapeElement => {
    const liveOpts = useBoardStore.getState().toolOptions;
    const { x, y, width, height } = constrainShapeDragBox(
      liveOpts.shapeKind,
      start,
      current,
      shiftKey
    );
    const now = Date.now();
    return {
      id: "__preview__",
      type: "shape",
      shapeKind: liveOpts.shapeKind,
      x,
      y,
      width,
      height,
      rotation: 0,
      strokeColor: liveOpts.strokeColor,
      fillColor: liveOpts.fillColor,
      strokeWidth: liveOpts.strokeWidth,
      opacity: liveOpts.opacity,
      renderStyle: liveOpts.renderStyle,
      locked: false,
      seed: 7,
      createdAt: now,
      updatedAt: now,
      strokeDash: liveOpts.strokeDash,
      showAnnotations: liveOpts.showAnnotations,
    };
  };

  const beginSinglePointerDrag = (
    pointerId: number,
    pointerType: string,
    captureEl?: Element | null
  ) => {
    activePointerIdRef.current = pointerId;
    activePointerTypeRef.current = pointerType;
    safeSetPointerCapture(captureEl, pointerId);
    detachWindowDrag();
    window.addEventListener("pointermove", onWindowPointerMove);
    window.addEventListener("pointerup", onWindowPointerUp);
    window.addEventListener("pointercancel", onWindowPointerCancel);
  };

  const startMoveSelected = (
    e: React.PointerEvent,
    idsToMove: string[],
    worldPt: Point,
    captureTarget?: Element | null
  ) => {
    const initialPositions = new Map<string, { x: number; y: number }>();
    for (const el of doc.elements) {
      if (idsToMove.includes(el.id) && !el.locked) {
        initialPositions.set(el.id, { x: el.x, y: el.y });
      }
    }
    interactionRef.current = {
      kind: "move",
      startWorld: worldPt,
      snapshotBefore: doc.elements,
      initialPositions,
    };
    beginSinglePointerDrag(
      e.pointerId,
      e.pointerType,
      captureTarget ?? e.currentTarget
    );
  };

  const handleSelectDomElementPointerDown = (
    e: React.PointerEvent,
    el: BoardElement
  ) => {
    if (
      activeTool !== "select" &&
      activeTool !== "eraser" &&
      activeTool !== "fill"
    ) {
      return;
    }
    e.stopPropagation();
    e.preventDefault();

    if (activeTool === "eraser") {
      commitElementsSnapshot(doc.elements);
      setElementsDirect(doc.elements.filter((item) => item.id !== el.id));
      return;
    }

    if (activeTool === "fill") {
      if (el.locked) return;
      const prev = doc.elements;
      setElementsDirect(
        doc.elements.map((item) =>
          item.id === el.id
            ? {
                ...item,
                fillColor: toolOptions.bucketColor,
                updatedAt: Date.now(),
              }
            : item
        )
      );
      commitElementsSnapshot(prev);
      setSelectedIds([el.id]);
      return;
    }

    const screenPt = getCanvasPoint(e.clientX, e.clientY);
    const worldPt = screenToWorld(screenPt, doc.viewport);

    let nextSelected = selectedIds;
    const groupIds = el.groupId
      ? doc.elements.filter((item) => item.groupId === el.groupId).map((item) => item.id)
      : [el.id];
    if (e.shiftKey) {
      const anyIn = groupIds.some((id) => selectedIds.includes(id));
      nextSelected = anyIn
        ? selectedIds.filter((id) => !groupIds.includes(id))
        : [...new Set([...selectedIds, ...groupIds])];
    } else if (!selectedIds.includes(el.id)) {
      nextSelected = groupIds;
    }
    setSelectedIds(nextSelected);
    startMoveSelected(e, nextSelected, worldPt, e.currentTarget);
  };

  const handleStartHandle = (e: React.PointerEvent, handle: ResizeHandleKind) => {
    const targets = doc.elements.filter(
      (el) => selectedIds.includes(el.id) && !el.locked
    );
    if (targets.length === 0) return;
    const origBounds =
      targets.length === 1
        ? getElementBounds(targets[0])
        : getSelectionBounds(targets);
    if (!origBounds) return;
    e.stopPropagation();
    e.preventDefault();
    const screenPt = getCanvasPoint(e.clientX, e.clientY);
    const worldPt = screenToWorld(screenPt, doc.viewport);
    interactionRef.current = {
      kind: "transform",
      handle,
      origEls: new Map(targets.map((t) => [t.id, structuredClone(t)])),
      origBounds,
      snapshotBefore: doc.elements,
      startWorld: worldPt,
      startClientX: screenPt.x,
      startClientY: screenPt.y,
    };
    beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setEditingElementId(null);

    // Palm rejection: while an active pen stylus stroke/drag is underway, ignore stray touch contacts
    if (
      activePointerIdRef.current !== null &&
      activePointerTypeRef.current === "pen" &&
      e.pointerType === "touch"
    ) {
      return;
    }

    const screenPt = getCanvasPoint(e.clientX, e.clientY);

    if (e.pointerType === "touch") {
      activePointersRef.current.set(e.pointerId, screenPt);
      safeSetPointerCapture(e.currentTarget, e.pointerId);

      // Two-finger pinch gesture: resize selected objects if pinching on selection, else zoom/pan canvas
      if (activePointersRef.current.size === 2) {
        activePointerIdRef.current = null;
        activePointerTypeRef.current = "";
        detachWindowDrag();
        setPreviewElement(null);
        marqueeBoxRef.current = null;
        setMarqueeBox(null);
        const pts = Array.from(activePointersRef.current.values());
        const startDist = Math.max(
          8,
          Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
        );
        const midScreen = {
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2,
        };
        const startMidWorld = screenToWorld(midScreen, doc.viewport);
        const w0 = screenToWorld(pts[0], doc.viewport);
        const w1 = screenToWorld(pts[1], doc.viewport);

        const selectedUnlocked = doc.elements.filter(
          (el) => selectedIds.includes(el.id) && !el.locked
        );
        const selBounds = getSelectionBounds(selectedUnlocked);
        const pad = 40 / Math.max(0.2, doc.viewport.zoom);
        const pointInSel = (p: Point) =>
          selBounds !== null &&
          p.x >= selBounds.minX - pad &&
          p.x <= selBounds.maxX + pad &&
          p.y >= selBounds.minY - pad &&
          p.y <= selBounds.maxY + pad;

        if (
          selBounds &&
          (pointInSel(startMidWorld) || pointInSel(w0) || pointInSel(w1))
        ) {
          interactionRef.current = {
            kind: "pinch-resize",
            startDist,
            startMidWorld,
            snapshotBefore: doc.elements,
            origSelected: new Map(
              selectedUnlocked.map((el) => [el.id, structuredClone(el)])
            ),
          };
        } else {
          interactionRef.current = {
            kind: "pinch-zoom",
            startDist,
            startMidWorld,
            origZoom: doc.viewport.zoom,
          };
        }
        return;
      }
      if (activePointersRef.current.size > 2) {
        return;
      }
    }

    if (e.button === 1 || spaceDownRef.current || activeTool === "pan") {
      e.preventDefault();
      interactionRef.current = {
        kind: "pan",
        startClientX: screenPt.x,
        startClientY: screenPt.y,
        origVx: doc.viewport.x,
        origVy: doc.viewport.y,
      };
      beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
      return;
    }

    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.pointerType !== "mouse") e.preventDefault();

    const rawWorld = screenToWorld(screenPt, doc.viewport);
    if (useBoardStore.getState().slidesSidebarOpen) {
      const clickedEl = doc.elements.some((el) =>
        hitTestBoardElement(el, rawWorld, doc.viewport.zoom)
      );
      if (!clickedEl) {
        setSlidesSidebarOpen(false);
      }
    }
    const gridSnap = doc.settings.snapToGrid;
    const gridSize = doc.settings.gridSize;

    if (activeTool === "laser") {
      interactionRef.current = {
        kind: "laser",
        startClientX: screenPt.x,
        startClientY: screenPt.y,
      };
      laserPointsRef.current.push({
        x: screenPt.x,
        y: screenPt.y,
        t: performance.now(),
      });
      beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
      return;
    }

    if (activeTool === "pen" || activeTool === "highlighter") {
      const liveViewport = useBoardStore.getState().doc.viewport;
      const startWorld = screenToWorld(screenPt, liveViewport);
      const { point: snapped } = snapPointToRuler(
        startWorld,
        ruler,
        liveViewport.zoom
      );
      const zoomFactor = Math.max(0.1, liveViewport.zoom);
      const worldStrokeWidth = Math.max(
        0.15,
        Math.min(80, useBoardStore.getState().toolOptions.strokeWidth / zoomFactor)
      );
      const pts: StrokePoint[] = [
        {
          x: snapped.x,
          y: snapped.y,
          pressure: normalizeSamplePressure(e.pointerType, e.pressure),
        },
      ];
      interactionRef.current = {
        kind: "draw-stroke",
        points: pts,
        isHighlighter: activeTool === "highlighter",
        strokeWidth: worldStrokeWidth,
      };
      setPreviewElement(
        buildStrokePreview(pts, activeTool === "highlighter", worldStrokeWidth)
      );
      beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
      return;
    }

    if (activeTool === "line" || activeTool === "arrow") {
      const { point: rulerPt, snapped } = snapPointToRuler(
        rawWorld,
        ruler,
        doc.viewport.zoom
      );
      const start = snapped
        ? rulerPt
        : {
            x: snapValue(rawWorld.x, gridSize, gridSnap),
            y: snapValue(rawWorld.y, gridSize, gridSnap),
          };
      interactionRef.current = {
        kind: "draw-line",
        start,
        current: start,
        isArrow: activeTool === "arrow",
      };
      setPreviewElement(buildLinePreview(start, start, activeTool === "arrow"));
      beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
      return;
    }

    if (activeTool === "shape") {
      const start = {
        x: snapValue(rawWorld.x, gridSize, gridSnap),
        y: snapValue(rawWorld.y, gridSize, gridSnap),
      };
      interactionRef.current = {
        kind: "draw-shape",
        start,
        current: start,
        shiftKey: e.shiftKey,
      };
      setPreviewElement(buildShapePreview(start, start, e.shiftKey));
      beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
      return;
    }

    if (activeTool === "text") {
      const hitText = [...doc.elements]
        .reverse()
        .find(
          (el): el is TextElement =>
            el.type === "text" && hitTestElement(el, rawWorld, doc.viewport.zoom)
        );
      interactionRef.current = {
        kind: "draw-text",
        start: rawWorld,
        current: rawWorld,
        startClientX: screenPt.x,
        startClientY: screenPt.y,
        existingTextId: hitText?.id,
      };
      beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
      return;
    }

    if (activeTool === "model3d") {
      const modelEl = syncModel3DBounds(
        createModel3DElement(
          toolOptions.solidKind,
          rawWorld.x,
          rawWorld.y,
          toolOptions.strokeColor
        )
      );
      addElement(modelEl, true);
      setSelectedIds([modelEl.id]);
      setActiveTool("select");
      return;
    }

    if (activeTool === "eraser") {
      const snapshotBefore = doc.elements;
      const hit = [...doc.elements]
        .reverse()
        .find((el) => hitTestBoardElement(el, rawWorld, doc.viewport.zoom));
      const erasedIds = new Set<string>();
      if (hit) {
        erasedIds.add(hit.id);
        setElementsDirect(doc.elements.filter((el) => el.id !== hit.id));
      }
      interactionRef.current = {
        kind: "erase",
        snapshotBefore,
        erasedIds,
        startClientX: screenPt.x,
        startClientY: screenPt.y,
      };
      beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
      return;
    }

    if (activeTool === "fill") {
      const baseCanvas = canvasRef.current;
      const rect = baseCanvas?.getBoundingClientRect();
      const vpW = Math.max(200, rect?.width || window.innerWidth);
      const vpH = Math.max(200, rect?.height || window.innerHeight);
      const fillRes = performFloodFill(
        doc,
        rawWorld,
        toolOptions.bucketColor,
        vpW,
        vpH
      );

      if (fillRes.kind === "create-fill") {
        const prev = doc.elements;
        const replaceSet = new Set(fillRes.replaceIds);
        const filtered = prev.filter((el) => !replaceSet.has(el.id));

        // Insert right after any non-fill images, existing fills, or enclosing pre-filled shapes
        // so outlines, pen ink, lines, and labels render cleanly on top.
        let insertIdx = 0;
        for (let i = 0; i < filtered.length; i++) {
          const item = filtered[i];
          const isPreFilledEnclosingShape =
            item.type === "shape" &&
            item.fillColor !== "transparent" &&
            hitTestElement(item, rawWorld, doc.viewport.zoom);
          if (item.type === "image" || isPreFilledEnclosingShape) {
            insertIdx = i + 1;
          }
        }

        const next = [
          ...filtered.slice(0, insertIdx),
          fillRes.element,
          ...filtered.slice(insertIdx),
        ];
        setElementsDirect(next);
        commitElementsSnapshot(prev);
        setSelectedIds([]);
        return;
      }

      if (fillRes.kind === "set-element-fill") {
        const prev = doc.elements;
        setElementsDirect(
          doc.elements.map((el) =>
            el.id === fillRes.elementId
              ? { ...el, fillColor: fillRes.fillColor, updatedAt: Date.now() }
              : el
          )
        );
        commitElementsSnapshot(prev);
        setSelectedIds([]);
        return;
      }

      if (fillRes.kind === "remove-element") {
        const prev = doc.elements;
        setElementsDirect(doc.elements.filter((el) => el.id !== fillRes.elementId));
        commitElementsSnapshot(prev);
        setSelectedIds([]);
        return;
      }

      if (fillRes.kind === "noop") {
        return;
      }

      // Flood escaped into open canvas: if nothing selectable was clicked, switch back to Select
      const hitAny = doc.elements.some((el) =>
        hitTestBoardElement(el, rawWorld, doc.viewport.zoom)
      );
      if (!hitAny) {
        setSelectedIds([]);
        setActiveTool("select");
      }
      return;
    }

    // SELECT TOOL
    const hit = [...doc.elements]
      .reverse()
      .find((el) => hitTestBoardElement(el, rawWorld, doc.viewport.zoom));

    if (hit) {
      if (
        e.altKey &&
        hit.type === "model3d" &&
        !hit.locked
      ) {
        setSelectedIds([hit.id]);
        interactionRef.current = {
          kind: "transform",
          handle: "orbit3d",
          origEls: new Map([[hit.id, structuredClone(hit)]]),
          origBounds: getElementBounds(hit),
          snapshotBefore: doc.elements,
          startWorld: rawWorld,
          startClientX: screenPt.x,
          startClientY: screenPt.y,
        };
        beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
        return;
      }
      let nextSelected = selectedIds;
      const groupIds = hit.groupId
        ? doc.elements
            .filter((item) => item.groupId === hit.groupId)
            .map((item) => item.id)
        : [hit.id];
      if (e.shiftKey) {
        const anyIn = groupIds.some((id) => selectedIds.includes(id));
        nextSelected = anyIn
          ? selectedIds.filter((id) => !groupIds.includes(id))
          : [...new Set([...selectedIds, ...groupIds])];
      } else if (!selectedIds.includes(hit.id)) {
        nextSelected = groupIds;
      }
      setSelectedIds(nextSelected);
      startMoveSelected(e, nextSelected, rawWorld, e.currentTarget);
    } else {
      setSelectedIds([]);
      interactionRef.current = {
        kind: "marquee",
        start: rawWorld,
        current: rawWorld,
      };
      const emptyBox = {
        x: rawWorld.x,
        y: rawWorld.y,
        width: 0,
        height: 0,
        minX: rawWorld.x,
        minY: rawWorld.y,
        maxX: rawWorld.x,
        maxY: rawWorld.y,
      };
      marqueeBoxRef.current = emptyBox;
      setMarqueeBox(emptyBox);
      beginSinglePointerDrag(e.pointerId, e.pointerType, e.currentTarget);
    }
  };

  const processSinglePointerMove = (e: {
    clientX: number;
    clientY: number;
    pointerId: number;
    pointerType: string;
    pressure: number;
    shiftKey: boolean;
  }) => {
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }

    const screenPt = getCanvasPoint(e.clientX, e.clientY);
    const mode = interactionRef.current;
    if (mode.kind === "none") return;

    if (mode.kind === "laser") {
      laserPointsRef.current.push({
        x: screenPt.x,
        y: screenPt.y,
        t: performance.now(),
      });
      return;
    }

    if (mode.kind === "pan") {
      setViewport({
        ...doc.viewport,
        x: mode.origVx + (screenPt.x - mode.startClientX),
        y: mode.origVy + (screenPt.y - mode.startClientY),
      });
      return;
    }

    const liveViewport = useBoardStore.getState().doc.viewport;
    const rawWorld = screenToWorld(screenPt, liveViewport);

    if (mode.kind === "draw-stroke") {
      const { point: snapped } = snapPointToRuler(
        rawWorld,
        ruler,
        liveViewport.zoom
      );
      const sampleP = normalizeSamplePressure(e.pointerType, e.pressure);
      if (e.shiftKey && mode.points.length >= 1) {
        const first = mode.points[0];
        const nextPts = [
          first,
          { x: snapped.x, y: snapped.y, pressure: sampleP },
        ];
        mode.points = nextPts;
        setPreviewElement(
          buildStrokePreview(nextPts, mode.isHighlighter, mode.strokeWidth)
        );
        return;
      }
      const minSampleDist = 1.5 / Math.max(0.1, liveViewport.zoom);
      const last = mode.points[mode.points.length - 1];
      if (!last || Math.hypot(snapped.x - last.x, snapped.y - last.y) >= minSampleDist) {
        mode.points.push({
          x: snapped.x,
          y: snapped.y,
          pressure: sampleP,
        });
        setPreviewElement(
          buildStrokePreview(mode.points, mode.isHighlighter, mode.strokeWidth)
        );
      }
      return;
    }

    if (mode.kind === "draw-line") {
      const { point: rulerPt, snapped } = snapPointToRuler(
        rawWorld,
        ruler,
        doc.viewport.zoom
      );
      let end = snapped ? rulerPt : rawWorld;
      if (e.shiftKey && !snapped) {
        const dx = end.x - mode.start.x;
        const dy = end.y - mode.start.y;
        const dist = Math.hypot(dx, dy);
        const angle = snapAngle(Math.atan2(dy, dx), 15);
        end = {
          x: mode.start.x + Math.cos(angle) * dist,
          y: mode.start.y + Math.sin(angle) * dist,
        };
      } else if (!snapped && doc.settings.snapToGrid) {
        end = {
          x: snapValue(end.x, doc.settings.gridSize, true),
          y: snapValue(end.y, doc.settings.gridSize, true),
        };
      }
      mode.current = end;
      setPreviewElement(buildLinePreview(mode.start, end, mode.isArrow));
      return;
    }

    if (mode.kind === "draw-shape") {
      const cur = {
        x: snapValue(rawWorld.x, doc.settings.gridSize, doc.settings.snapToGrid),
        y: snapValue(rawWorld.y, doc.settings.gridSize, doc.settings.snapToGrid),
      };
      mode.current = cur;
      mode.shiftKey = e.shiftKey;
      setPreviewElement(buildShapePreview(mode.start, cur, e.shiftKey));
      return;
    }

    if (mode.kind === "draw-text") {
      mode.current = rawWorld;
      const distScreen = Math.hypot(
        screenPt.x - mode.startClientX,
        screenPt.y - mode.startClientY
      );
      if (distScreen > 12) {
        const x = Math.min(mode.start.x, rawWorld.x);
        const y = Math.min(mode.start.y, rawWorld.y);
        const box = {
          x,
          y,
          width: Math.max(120, Math.abs(rawWorld.x - mode.start.x)),
          height: Math.max(40, Math.abs(rawWorld.y - mode.start.y)),
          minX: x,
          minY: y,
          maxX: x + Math.max(120, Math.abs(rawWorld.x - mode.start.x)),
          maxY: y + Math.max(40, Math.abs(rawWorld.y - mode.start.y)),
        };
        marqueeBoxRef.current = box;
        setMarqueeBox(box);
      }
      return;
    }

    if (mode.kind === "erase") {
      const hit = [...doc.elements]
        .reverse()
        .find((el) => hitTestBoardElement(el, rawWorld, doc.viewport.zoom));
      if (hit && !mode.erasedIds.has(hit.id)) {
        mode.erasedIds.add(hit.id);
        setElementsDirect(doc.elements.filter((el) => !mode.erasedIds.has(el.id)));
      }
      return;
    }

    if (mode.kind === "move") {
      const dx = rawWorld.x - mode.startWorld.x;
      const dy = rawWorld.y - mode.startWorld.y;
      const next = doc.elements.map((el) => {
        const init = mode.initialPositions.get(el.id);
        if (!init) return el;
        return {
          ...el,
          x: snapValue(
            init.x + dx,
            doc.settings.gridSize,
            doc.settings.snapToGrid
          ),
          y: snapValue(
            init.y + dy,
            doc.settings.gridSize,
            doc.settings.snapToGrid
          ),
        };
      });
      setElementsDirect(next);
      return;
    }

    if (mode.kind === "marquee") {
      mode.current = rawWorld;
      const x = Math.min(mode.start.x, rawWorld.x);
      const y = Math.min(mode.start.y, rawWorld.y);
      const w = Math.abs(rawWorld.x - mode.start.x);
      const h = Math.abs(rawWorld.y - mode.start.y);
      const box = {
        x,
        y,
        width: w,
        height: h,
        minX: x,
        minY: y,
        maxX: x + w,
        maxY: y + h,
      };
      marqueeBoxRef.current = box;
      setMarqueeBox(box);
      return;
    }

    if (mode.kind === "transform") {
      const { handle, origEls, origBounds } = mode;
      const singleOrig =
        origEls.size === 1 ? Array.from(origEls.values())[0] : null;

      if (handle === "orbit3d" && singleOrig?.type === "model3d") {
        const dx = screenPt.x - mode.startClientX;
        const dy = screenPt.y - mode.startClientY;
        const nextYaw = singleOrig.yaw + dx * 0.014;
        const nextPitch = Math.max(
          -Math.PI / 2 + 0.05,
          Math.min(Math.PI / 2 - 0.05, singleOrig.pitch + dy * 0.014)
        );
        setElementsDirect(
          doc.elements.map((el) =>
            el.id === singleOrig.id && el.type === "model3d"
              ? syncModel3DBounds({
                  ...el,
                  yaw: nextYaw,
                  pitch: nextPitch,
                  autoRotate: false,
                })
              : el
          )
        );
        return;
      }

      if (handle === "rotate") {
        const center = {
          x: (origBounds.minX + origBounds.maxX) / 2,
          y: (origBounds.minY + origBounds.maxY) / 2,
        };
        if (singleOrig) {
          let angle =
            Math.atan2(rawWorld.y - center.y, rawWorld.x - center.x) +
            Math.PI / 2;
          if (e.shiftKey) angle = snapAngle(angle, 15);
          setElementsDirect(
            doc.elements.map((el) =>
              el.id === singleOrig.id ? { ...el, rotation: angle } : el
            )
          );
          return;
        }
        const startA = Math.atan2(
          mode.startWorld.y - center.y,
          mode.startWorld.x - center.x
        );
        const curA = Math.atan2(
          rawWorld.y - center.y,
          rawWorld.x - center.x
        );
        let deltaAngle = curA - startA;
        if (e.shiftKey) deltaAngle = snapAngle(deltaAngle, 15);
        setElementsDirect(
          doc.elements.map((el) => {
            const origEl = origEls.get(el.id);
            if (!origEl) return el;
            const origC = getElementCenter(origEl);
            const nextC = rotatePoint(origC, center, deltaAngle);
            return {
              ...el,
              x: nextC.x - origEl.width / 2,
              y: nextC.y - origEl.height / 2,
              rotation: origEl.rotation + deltaAngle,
            };
          })
        );
        return;
      }

      const hasAspectLock = Array.from(origEls.values()).some((item) =>
        Boolean(item.lockAspect)
      );

      let left = origBounds.minX;
      let top = origBounds.minY;
      let newW = origBounds.width;
      let newH = origBounds.height;

      if (hasAspectLock) {
        const origAspect = Math.max(
          0.05,
          origBounds.width / Math.max(1, origBounds.height)
        );
        const boxed = resizeBoxWithAspect(
          origBounds,
          handle,
          rawWorld,
          origAspect,
          24
        );
        left = boxed.left;
        top = boxed.top;
        newW = boxed.width;
        newH = boxed.height;
      } else {
        const minBoxDim =
          singleOrig && (singleOrig.type === "line" || singleOrig.type === "stroke")
            ? 4
            : 16;

        let right = origBounds.maxX;
        let bottom = origBounds.maxY;

        if (handle.includes("w")) left = Math.min(right - minBoxDim, rawWorld.x);
        if (handle.includes("e")) right = Math.max(left + minBoxDim, rawWorld.x);
        if (handle.includes("n")) top = Math.min(bottom - minBoxDim, rawWorld.y);
        if (handle.includes("s")) bottom = Math.max(top + minBoxDim, rawWorld.y);

        newW = Math.max(minBoxDim, right - left);
        newH = Math.max(minBoxDim, bottom - top);
      }

      // Multi-selection resize (e.g. protractor 2-ray angle or grouped objects)
      if (!singleOrig) {
        const rawSx = newW / Math.max(1, origBounds.width);
        const rawSy = newH / Math.max(1, origBounds.height);
        const sx = hasAspectLock ? rawSx : rawSx;
        const sy = hasAspectLock ? rawSx : rawSy;
        const isCorner =
          handle === "nw" ||
          handle === "ne" ||
          handle === "se" ||
          handle === "sw";
        setElementsDirect(
          doc.elements.map((el) => {
            const origEl = origEls.get(el.id);
            if (!origEl) return el;

            if (origEl.type === "model3d") {
              const origScale = origEl.userScale ?? 1;
              const avgScale = (sx + sy) / 2;
              const nextModel = syncModel3DBounds({
                ...origEl,
                userScale: Math.max(0.35, Math.min(3.5, origScale * avgScale)),
              });
              const origC = getElementCenter(origEl);
              const nextCx = left + (origC.x - origBounds.minX) * sx;
              const nextCy = top + (origC.y - origBounds.minY) * sy;
              return {
                ...nextModel,
                x: nextCx - nextModel.width / 2,
                y: nextCy - nextModel.height / 2,
              };
            }

            const nextX = left + (origEl.x - origBounds.minX) * sx;
            const nextY = top + (origEl.y - origBounds.minY) * sy;
            const minEl =
              origEl.type === "line" || origEl.type === "stroke" ? 2 : 12;
            const nextW = Math.max(minEl, origEl.width * sx);
            const nextH = Math.max(minEl, origEl.height * sy);
            // When lockAspect is true (e.g. protractor angles), keep exact uniform ray vector scaling
            // so thin horizontal/vertical rays never shift angle due to per-axis box clamping.
            const elSx = hasAspectLock ? sx : nextW / Math.max(1, origEl.width);
            const elSy = hasAspectLock ? sy : nextH / Math.max(1, origEl.height);

            if (el.type === "stroke" && origEl.type === "stroke") {
              return {
                ...el,
                x: nextX,
                y: nextY,
                width: nextW,
                height: nextH,
                points: origEl.points.map((p) => ({
                  ...p,
                  x: p.x * elSx,
                  y: p.y * elSy,
                })),
              };
            }
            if (el.type === "line" && origEl.type === "line") {
              return {
                ...el,
                x: nextX,
                y: nextY,
                width: nextW,
                height: nextH,
                points: [
                  { x: origEl.points[0].x * elSx, y: origEl.points[0].y * elSy },
                  { x: origEl.points[1].x * elSx, y: origEl.points[1].y * elSy },
                ],
                ...(origEl.curveControl
                  ? {
                      curveControl: {
                        x: origEl.curveControl.x * elSx,
                        y: origEl.curveControl.y * elSy,
                      },
                    }
                  : {}),
              };
            }
            if (
              (el.type === "text" && origEl.type === "text") ||
              (el.type === "latex" && origEl.type === "latex")
            ) {
              const nextFontSize = isCorner
                ? Math.max(
                    10,
                    Math.min(120, Math.round(origEl.fontSize * ((sx + sy) / 2)))
                  )
                : el.fontSize;
              return {
                ...el,
                x: nextX,
                y: nextY,
                width: nextW,
                height: nextH,
                fontSize: nextFontSize,
              };
            }
            return {
              ...el,
              x: nextX,
              y: nextY,
              width: nextW,
              height: nextH,
            };
          })
        );
        return;
      }

      const elementId = singleOrig.id;
      const origEl = singleOrig;

      setElementsDirect(
        doc.elements.map((el) => {
          if (el.id !== elementId) return el;
          if (el.type === "stroke" && origEl.type === "stroke") {
            const sx = newW / Math.max(1, origBounds.width);
            const sy = newH / Math.max(1, origBounds.height);
            return {
              ...el,
              x: left,
              y: top,
              width: newW,
              height: newH,
              points: origEl.points.map((p) => ({
                ...p,
                x: p.x * sx,
                y: p.y * sy,
              })),
            };
          }
          if (el.type === "line" && origEl.type === "line") {
            const sx = newW / Math.max(1, origBounds.width);
            const sy = newH / Math.max(1, origBounds.height);
            return {
              ...el,
              x: left,
              y: top,
              width: newW,
              height: newH,
              points: [
                { x: origEl.points[0].x * sx, y: origEl.points[0].y * sy },
                { x: origEl.points[1].x * sx, y: origEl.points[1].y * sy },
              ],
              ...(origEl.curveControl
                ? {
                    curveControl: {
                      x: origEl.curveControl.x * sx,
                      y: origEl.curveControl.y * sy,
                    },
                  }
                : {}),
            };
          }
          if (
            (el.type === "text" && origEl.type === "text") ||
            (el.type === "latex" && origEl.type === "latex")
          ) {
            const isCorner =
              handle === "nw" ||
              handle === "ne" ||
              handle === "se" ||
              handle === "sw";
            const nextFontSize = isCorner
              ? Math.max(
                  10,
                  Math.min(
                    120,
                    Math.round(
                      origEl.fontSize * (newH / Math.max(16, origBounds.height))
                    )
                  )
                )
              : el.fontSize;
            return {
              ...el,
              x: left,
              y: top,
              width: newW,
              height: newH,
              fontSize: nextFontSize,
            };
          }
          if (el.type === "shape" && origEl.type === "shape") {
            const lockedAspect = getShapeAspectLock(el.shapeKind);
            if (lockedAspect !== null) {
              const boxed = resizeBoxWithAspect(
                origBounds,
                handle,
                rawWorld,
                lockedAspect
              );
              return {
                ...el,
                x: boxed.left,
                y: boxed.top,
                width: boxed.width,
                height: boxed.height,
              };
            }
            if (el.shapeKind === "number-line") {
              return {
                ...el,
                x: left,
                y: origBounds.minY,
                width: Math.max(60, newW),
                height: origBounds.height,
              };
            }
          }
          if (el.type === "model3d" && origEl.type === "model3d") {
            const origScale = origEl.userScale ?? 1;
            const aspect = origBounds.width / Math.max(20, origBounds.height);
            const boxed = resizeBoxWithAspect(
              origBounds,
              handle,
              rawWorld,
              aspect,
              48
            );
            const scaleMult = Math.max(
              0.35,
              Math.min(3.5, boxed.width / Math.max(20, origBounds.width))
            );
            const nextModel = syncModel3DBounds({
              ...el,
              userScale: origScale * scaleMult,
            });
            return {
              ...nextModel,
              x: handle.includes("w")
                ? origBounds.maxX - nextModel.width
                : origBounds.minX,
              y: handle.includes("n")
                ? origBounds.maxY - nextModel.height
                : origBounds.minY,
            };
          }
          return {
            ...el,
            x: left,
            y: top,
            width: newW,
            height: newH,
          };
        })
      );
    }
  };

  const finalizeSinglePointerDrag = (
    e: {
      clientX: number;
      clientY: number;
      pointerId: number;
      pointerType: string;
    },
    isCancel = false
  ) => {
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }

    const screenPt = getCanvasPoint(e.clientX, e.clientY);
    const mode = interactionRef.current;
    interactionRef.current = { kind: "none" };
    activePointerIdRef.current = null;
    activePointerTypeRef.current = "";
    detachWindowDrag();
    safeReleasePointerCapture(canvasRef.current, e.pointerId);

    if (mode.kind === "pan") {
      if (!isCancel) {
        const moved = Math.hypot(
          screenPt.x - mode.startClientX,
          screenPt.y - mode.startClientY
        );
        if (moved < 6 && !spaceDownRef.current && activeTool === "pan") {
          setSelectedIds([]);
          setActiveTool("select");
          if (useBoardStore.getState().slidesSidebarOpen) {
            setSlidesSidebarOpen(false);
          }
        }
      }
      return;
    }

    if (mode.kind === "laser") {
      if (!isCancel) {
        const moved = Math.hypot(
          screenPt.x - mode.startClientX,
          screenPt.y - mode.startClientY
        );
        if (moved < 6 && !presentMode) {
          const rawWorld = screenToWorld(screenPt, doc.viewport);
          const hit = doc.elements.some((el) =>
            hitTestElement(el, rawWorld, doc.viewport.zoom)
          );
          if (!hit) {
            setSelectedIds([]);
            setActiveTool("select");
          }
        }
      }
      return;
    }

    if (mode.kind === "draw-stroke") {
      if (!isCancel) {
        const liveViewport = useBoardStore.getState().doc.viewport;
        const rawWorld = screenToWorld(screenPt, liveViewport);
        const { point: snapped } = snapPointToRuler(
          rawWorld,
          ruler,
          liveViewport.zoom
        );
        const minEndDist = 0.5 / Math.max(0.1, liveViewport.zoom);
        const last = mode.points[mode.points.length - 1];
        if (!last || Math.hypot(snapped.x - last.x, snapped.y - last.y) >= minEndDist) {
          mode.points.push({
            x: snapped.x,
            y: snapped.y,
            pressure: last?.pressure ?? 0.5,
          });
        }
      }
      setPreviewElement(null);
      if (mode.points.length >= 1) {
        const finalEl: StrokeElement = {
          ...buildStrokePreview([...mode.points], mode.isHighlighter, mode.strokeWidth),
          id: generateId(),
          seed: randomSeed(),
        };
        addElement(finalEl, true);
      }
      return;
    }

    if (mode.kind === "draw-line") {
      setPreviewElement(null);
      const dist = Math.hypot(
        mode.current.x - mode.start.x,
        mode.current.y - mode.start.y
      );
      if (dist >= 6) {
        const finalEl: LineElement = {
          ...buildLinePreview(mode.start, mode.current, mode.isArrow),
          id: generateId(),
          seed: randomSeed(),
        };
        addElement(finalEl, true);
        setSelectedIds([finalEl.id]);
      } else if (!isCancel) {
        setSelectedIds([]);
        setActiveTool("select");
      }
      return;
    }

    if (mode.kind === "draw-shape") {
      setPreviewElement(null);
      const w = Math.abs(mode.current.x - mode.start.x);
      const h = Math.abs(mode.current.y - mode.start.y);
      if (w >= 8 || h >= 8) {
        const finalEl: ShapeElement = {
          ...buildShapePreview(mode.start, mode.current, mode.shiftKey),
          id: generateId(),
          seed: randomSeed(),
        };
        addElement(finalEl, true);
        setSelectedIds([finalEl.id]);
        setActiveTool("select");
      } else if (!isCancel) {
        setSelectedIds([]);
        setActiveTool("select");
      }
      return;
    }

    if (mode.kind === "draw-text") {
      marqueeBoxRef.current = null;
      setMarqueeBox(null);
      if (isCancel) return;
      if (mode.existingTextId) {
        setActiveTool("select");
        setSelectedIds([mode.existingTextId]);
        setEditingElementId(mode.existingTextId);
        return;
      }
      const liveOpts = useBoardStore.getState().toolOptions;
      const movedPx = Math.hypot(
        screenPt.x - mode.startClientX,
        screenPt.y - mode.startClientY
      );
      const boxW =
        movedPx > 14
          ? Math.max(140, Math.abs(mode.current.x - mode.start.x))
          : Math.max(160, liveOpts.fontSize * 7);
      const boxX =
        movedPx > 14 ? Math.min(mode.start.x, mode.current.x) : mode.start.x;
      const boxY =
        movedPx > 14
          ? Math.min(mode.start.y, mode.current.y)
          : mode.start.y - liveOpts.fontSize * 0.7;
      const now = Date.now();
      const textEl: TextElement = {
        id: generateId(),
        type: "text",
        x: boxX,
        y: boxY,
        width: boxW,
        height: Math.max(38, liveOpts.fontSize * 1.6 + 12),
        rotation: 0,
        strokeColor: liveOpts.strokeColor,
        fillColor:
          liveOpts.fillColor !== "transparent" ? liveOpts.fillColor : "transparent",
        strokeWidth: 2,
        opacity: liveOpts.opacity,
        renderStyle: "precision",
        locked: false,
        seed: randomSeed(),
        createdAt: now,
        updatedAt: now,
        text: "",
        fontSize: liveOpts.fontSize,
        fontFamily: liveOpts.fontFamily,
        textAlign: "left",
      };
      addElement(textEl, true);
      setActiveTool("select");
      setSelectedIds([textEl.id]);
      setEditingElementId(textEl.id);
      return;
    }

    if (mode.kind === "erase") {
      if (mode.erasedIds.size > 0) {
        commitElementsSnapshot(mode.snapshotBefore);
      } else if (
        !isCancel &&
        Math.hypot(
          screenPt.x - mode.startClientX,
          screenPt.y - mode.startClientY
        ) < 6
      ) {
        setSelectedIds([]);
        setActiveTool("select");
      }
      return;
    }

    if (mode.kind === "move" || mode.kind === "transform") {
      commitElementsSnapshot(mode.snapshotBefore);
      return;
    }

    if (mode.kind === "marquee") {
      const box = marqueeBoxRef.current;
      marqueeBoxRef.current = null;
      setMarqueeBox(null);
      if (!isCancel && box && box.width > 4 && box.height > 4) {
        const hits = doc.elements
          .filter((el) => boxesIntersect(getRotatedBoundingBox(el), box))
          .map((el) => el.id);
        setSelectedIds(hits);
      }
    }
  };

  windowMoveHandlerRef.current = (ev: PointerEvent) => {
    if (
      interactionRef.current.kind === "draw-stroke" &&
      typeof ev.getCoalescedEvents === "function"
    ) {
      const coalesced = ev.getCoalescedEvents();
      if (coalesced.length > 0) {
        for (const cev of coalesced) {
          processSinglePointerMove(cev);
        }
        return;
      }
    }
    processSinglePointerMove(ev);
  };
  windowUpHandlerRef.current = (ev: PointerEvent) => {
    finalizeSinglePointerDrag(ev, false);
  };
  windowCancelHandlerRef.current = (ev: PointerEvent) => {
    finalizeSinglePointerDrag(ev, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId === activePointerIdRef.current) return;

    if (e.pointerType === "touch" && activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(
        e.pointerId,
        getCanvasPoint(e.clientX, e.clientY)
      );
      const mode = interactionRef.current;
      if (
        activePointersRef.current.size === 2 &&
        (mode.kind === "pinch-zoom" || mode.kind === "pinch-resize")
      ) {
        const pts = Array.from(activePointersRef.current.values());
        const curDist = Math.max(
          8,
          Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
        );
        const curMidScreen = {
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2,
        };
        const scale = curDist / mode.startDist;

        if (mode.kind === "pinch-zoom") {
          const nextZoom = Math.min(8, Math.max(0.1, mode.origZoom * scale));
          setViewport({
            x: curMidScreen.x - mode.startMidWorld.x * nextZoom,
            y: curMidScreen.y - mode.startMidWorld.y * nextZoom,
            zoom: nextZoom,
          });
        } else {
          const curMidWorld = screenToWorld(curMidScreen, doc.viewport);
          const shiftWorld = {
            x: curMidWorld.x - mode.startMidWorld.x,
            y: curMidWorld.y - mode.startMidWorld.y,
          };
          setElementsDirect(
            doc.elements.map((el) => {
              const orig = mode.origSelected.get(el.id);
              return orig
                ? scaleElementAroundAnchor(
                    orig,
                    scale,
                    mode.startMidWorld,
                    shiftWorld
                  )
                : el;
            })
          );
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "touch") {
      activePointersRef.current.delete(e.pointerId);
    }

    if (e.pointerId === activePointerIdRef.current) {
      finalizeSinglePointerDrag(e, false);
      return;
    }

    const mode = interactionRef.current;
    if (
      (mode.kind === "pinch-resize" || mode.kind === "pinch-zoom") &&
      activePointersRef.current.size < 2
    ) {
      interactionRef.current = { kind: "none" };
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
      if (mode.kind === "pinch-resize") {
        commitElementsSnapshot(mode.snapshotBefore);
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rawWorld = screenToWorld(
      getCanvasPoint(e.clientX, e.clientY),
      doc.viewport
    );
    if (useBoardStore.getState().slidesSidebarOpen) {
      const clickedEl = doc.elements.some((el) =>
        hitTestBoardElement(el, rawWorld, doc.viewport.zoom)
      );
      if (!clickedEl) {
        setSlidesSidebarOpen(false);
      }
    }
    const hit = [...doc.elements]
      .reverse()
      .find((el) => hitTestElement(el, rawWorld, doc.viewport.zoom));

    if (hit && hit.type === "text") {
      setSelectedIds([hit.id]);
      setEditingElementId(hit.id);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "touch") {
      activePointersRef.current.delete(e.pointerId);
    }
    if (e.pointerId === activePointerIdRef.current) {
      finalizeSinglePointerDrag(e, true);
      return;
    }
    if (activePointersRef.current.size < 2) {
      const mode = interactionRef.current;
      interactionRef.current = { kind: "none" };
      if (mode.kind === "pinch-resize") {
        commitElementsSnapshot(mode.snapshotBefore);
      }
      setPreviewElement(null);
      marqueeBoxRef.current = null;
      setMarqueeBox(null);
    }
  };

  const handleWheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = Math.min(1.35, Math.max(0.75, Math.exp(-e.deltaY * 0.01)));
      const screenPt = getCanvasPoint(e.clientX, e.clientY);
      const rawWorld = screenToWorld(screenPt, doc.viewport);

      // Trackpad pinch directly over selected object(s) resizes them cleanly around cursor
      if (selectedIds.length > 0) {
        const selectedUnlocked = doc.elements.filter(
          (el) => selectedIds.includes(el.id) && !el.locked
        );
        const selBounds = getSelectionBounds(selectedUnlocked);
        const pad = 20 / Math.max(0.2, doc.viewport.zoom);
        if (
          selBounds &&
          rawWorld.x >= selBounds.minX - pad &&
          rawWorld.x <= selBounds.maxX + pad &&
          rawWorld.y >= selBounds.minY - pad &&
          rawWorld.y <= selBounds.maxY + pad
        ) {
          if (!wheelPinchRef.current.snapshotBefore) {
            wheelPinchRef.current.snapshotBefore = doc.elements;
          }
          if (wheelPinchRef.current.timer) {
            clearTimeout(wheelPinchRef.current.timer);
          }
          const selSet = new Set(selectedUnlocked.map((el) => el.id));
          setElementsDirect(
            doc.elements.map((el) =>
              selSet.has(el.id)
                ? scaleElementAroundAnchor(el, factor, rawWorld)
                : el
            )
          );
          wheelPinchRef.current.timer = setTimeout(() => {
            if (wheelPinchRef.current.snapshotBefore) {
              commitElementsSnapshot(wheelPinchRef.current.snapshotBefore);
              wheelPinchRef.current.snapshotBefore = null;
            }
          }, 220);
          return;
        }
      }

      zoomAt(screenPt, doc.viewport.zoom * factor);
      return;
    }
    if (e.shiftKey) {
      panBy(-e.deltaY, 0);
    } else {
      panBy(-e.deltaX, -e.deltaY);
    }
  };

  const handleWheelRef = useRef(handleWheel);
  handleWheelRef.current = handleWheel;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const listener = (e: WheelEvent) => handleWheelRef.current(e);
    canvas.addEventListener("wheel", listener, { passive: false });
    return () => canvas.removeEventListener("wheel", listener);
  }, []);

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      onPdfFileDrop?.(file);
      return;
    }

    if (file.name.endsWith(".json")) {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as BoardDocument;
        if (parsed && Array.isArray(parsed.elements)) {
          setDocument(parsed);
        }
      } catch {
        // Ignore malformed json
      }
      return;
    }

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        const src = String(reader.result);
        const img = new Image();
        img.onload = () => {
          const dropWorld = screenToWorld(
            getCanvasPoint(e.clientX, e.clientY),
            doc.viewport
          );
          const maxW = 540;
          const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
          const w = Math.round(img.naturalWidth * scale);
          const h = Math.round(img.naturalHeight * scale);
          const now = Date.now();
          const imgEl: ImageElement = {
            id: generateId(),
            type: "image",
            x: dropWorld.x - w / 2,
            y: dropWorld.y - h / 2,
            width: w,
            height: h,
            rotation: 0,
            strokeColor: "#0f172a",
            fillColor: "transparent",
            strokeWidth: 1,
            opacity: 1,
            renderStyle: "precision",
            locked: false,
            seed: randomSeed(),
            createdAt: now,
            updatedAt: now,
            src,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          };
          addElement(imgEl, true);
          setSelectedIds([imgEl.id]);
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    }
  };

  const cursorClass =
    activeTool === "pan"
      ? "cursor-grab active:cursor-grabbing"
      : activeTool === "select"
        ? "cursor-default"
        : activeTool === "text"
          ? "cursor-text"
          : "cursor-crosshair";

  return (
    <div
      className="fixed inset-0 w-full h-dvh overflow-hidden"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onDoubleClick={handleDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
        style={{ touchAction: "none" }}
        className={`block w-full h-full touch-none ${cursorClass}`}
      />

      <canvas
        ref={previewCanvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
      />

      <InteractiveLayer
        marqueeBox={marqueeBox}
        onStartHandle={handleStartHandle}
        onSelectElementPointerDown={handleSelectDomElementPointerDown}
      />

      <VirtualInstruments />

      <LaserAndAttentionOverlay laserPointsRef={laserPointsRef} />
    </div>
  );
};
