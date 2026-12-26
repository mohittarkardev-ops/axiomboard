"use client";

import React, { useMemo, useRef } from "react";
import katex from "katex";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  Minus,
  MoveHorizontal,
  MoveRight,
  Pause,
  PenTool,
  Pencil,
  Play,
  RotateCcw,
  Ruler,
  Sigma,
  SlidersHorizontal,
  Square,
  TriangleRight,
  Trash2,
  Unlock,
} from "lucide-react";
import { getAdaptiveStrokePalette } from "@/engine/contrast";
import { generateId, randomSeed } from "@/engine/geometry";
import { getSolidMetrics, SOLID_CATALOG } from "@/engine/math3d/solid3dEngine";
import { syncModel3DBounds } from "@/engine/math3d/threeRenderer";
import { getShapeInspectorSpec } from "@/engine/shapeSpecs";
import {
  BoardElement,
  FILL_PALETTE,
  ImageElement,
  LatexElement,
  Model3DElement,
  RenderStyle,
  resolveThemePalette,
  ShapeElement,
  Solid3DKind,
  StrokeDash,
  TextElement,
} from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";
import { NumericStepperInput } from "./NumericStepperInput";
import { Orbit3DTrackballPad } from "./Orbit3DTrackballPad";

export const PropertyInspector: React.FC = () => {
  const {
    doc,
    activeTool,
    toolOptions,
    selectedIds,
    presentMode,
    slidesSidebarOpen,
    inspectorOpen,
    setInspectorOpen,
    setEditingElementId,
    updateToolOptions,
    setElementsDirect,
    commitElementsSnapshot,
    addElement,
    duplicateSelected,
    deleteSelected,
    bringToFront,
    sendToBack,
  } = useBoardStore();

  const orbitSnapshotRef = useRef<BoardElement[] | null>(null);

  const selectedElements = doc.elements.filter((el) =>
    selectedIds.includes(el.id)
  );
  const firstSelected = selectedElements[0];

  const selectedModel3D: Model3DElement | null =
    firstSelected && firstSelected.type === "model3d" ? firstSelected : null;

  const selectedShape2D: ShapeElement | null =
    firstSelected && firstSelected.type === "shape" ? firstSelected : null;

  const shape2DSpec = useMemo(
    () => (selectedShape2D ? getShapeInspectorSpec(selectedShape2D) : null),
    [selectedShape2D]
  );

  const model3dMetrics = useMemo(() => {
    if (!selectedModel3D) return null;
    return getSolidMetrics(
      selectedModel3D.solidKind,
      selectedModel3D.dimA,
      selectedModel3D.dimB,
      selectedModel3D.dimC
    );
  }, [selectedModel3D]);

  const model3dFormulaHtml = useMemo(() => {
    if (!model3dMetrics) return "";
    try {
      const lines = [model3dMetrics.volumeTex];
      if (model3dMetrics.lateralTex) lines.push(model3dMetrics.lateralTex);
      lines.push(model3dMetrics.surfaceAreaTex);
      return katex.renderToString(lines.join(" \\\\ "), {
        displayMode: false,
        throwOnError: false,
      });
    } catch {
      return "";
    }
  }, [model3dMetrics]);

  const palette = resolveThemePalette(doc.settings);
  const isDark = palette.isDark;
  const adaptiveInkPalette = useMemo(
    () => getAdaptiveStrokePalette(palette.background, 4.5),
    [palette.background]
  );

  if (presentMode) return null;

  const showForTool =
    activeTool === "pen" ||
    activeTool === "highlighter" ||
    activeTool === "fill" ||
    activeTool === "line" ||
    activeTool === "arrow" ||
    activeTool === "shape" ||
    activeTool === "model3d" ||
    activeTool === "text";

  if (!showForTool && selectedIds.length === 0) return null;

  const activeStroke = firstSelected?.strokeColor ?? toolOptions.strokeColor;
  const activeFill = firstSelected?.fillColor ?? toolOptions.fillColor;
  const activeWidth = firstSelected?.strokeWidth ?? toolOptions.strokeWidth;
  const activeRenderStyle: RenderStyle =
    firstSelected?.renderStyle ?? toolOptions.renderStyle;
  const activeDash: StrokeDash =
    firstSelected &&
    (firstSelected.type === "shape" || firstSelected.type === "line")
      ? firstSelected.strokeDash
      : toolOptions.strokeDash;
  const activeAnnotations =
    firstSelected && firstSelected.type === "shape"
      ? firstSelected.showAnnotations
      : toolOptions.showAnnotations;

  const isTextOrLatex =
    activeTool === "text" ||
    selectedElements.some((el) => el.type === "text" || el.type === "latex");

  const isLineSelected = selectedElements.some((el) => el.type === "line");
  const isModel3DMode = Boolean(selectedModel3D) || activeTool === "model3d";

  const hasSelection = selectedElements.length > 0;
  const isImageOnly =
    hasSelection && selectedElements.every((el) => el.type === "image");
  const isStrokeOnly =
    (hasSelection && selectedElements.every((el) => el.type === "stroke")) ||
    (!hasSelection &&
      (activeTool === "pen" || activeTool === "highlighter"));
  const isTextOnly =
    (hasSelection &&
      selectedElements.every(
        (el) => el.type === "text" || el.type === "latex"
      )) ||
    (!hasSelection && activeTool === "text");
  const isLineOnly =
    (hasSelection && selectedElements.every((el) => el.type === "line")) ||
    (!hasSelection && (activeTool === "line" || activeTool === "arrow"));
  const isShapeOrFill =
    (!hasSelection && (activeTool === "shape" || activeTool === "fill")) ||
    selectedElements.some((el) => el.type === "shape");

  const firstImageEl: ImageElement | null =
    firstSelected && firstSelected.type === "image" ? firstSelected : null;

  const showStrokePalette = !isImageOnly;
  const showFillPalette =
    !isModel3DMode &&
    !isImageOnly &&
    !isStrokeOnly &&
    !isTextOnly &&
    !isLineOnly &&
    (isShapeOrFill || activeTool === "fill");
  const showStrokeWidth = !isModel3DMode && !isImageOnly && !isTextOnly;
  const showLineDash =
    !isModel3DMode && (isShapeOrFill || isLineOnly || isLineSelected);
  const showGeometryStyle =
    !isModel3DMode && (isShapeOrFill || isLineOnly || isLineSelected);
  const showMeasurementsToggle = !isModel3DMode && isShapeOrFill;

  const activeFontSize =
    firstSelected &&
    (firstSelected.type === "text" || firstSelected.type === "latex")
      ? firstSelected.fontSize
      : toolOptions.fontSize;

  const activeFontFamily: TextElement["fontFamily"] =
    firstSelected && firstSelected.type === "text"
      ? firstSelected.fontFamily
      : toolOptions.fontFamily;

  const activeShowLength =
    firstSelected && firstSelected.type === "line"
      ? Boolean(firstSelected.showLength)
      : false;

  const activeEndMarker =
    firstSelected && firstSelected.type === "line"
      ? firstSelected.endMarker
      : "none";

  const activeStartMarker =
    firstSelected && firstSelected.type === "line"
      ? firstSelected.startMarker
      : "none";

  const applyToSelected = (
    updater: (el: BoardElement) => BoardElement,
    recordHistory = true
  ) => {
    if (selectedIds.length === 0) return;
    const prev = doc.elements;
    const setIds = new Set(selectedIds);
    setElementsDirect(
      doc.elements.map((el) => {
        if (!setIds.has(el.id)) return el;
        const next = updater(el);
        return next.type === "model3d" ? syncModel3DBounds(next) : next;
      })
    );
    if (recordHistory) {
      commitElementsSnapshot(prev);
    }
  };

  const stampFormulaOntoBoard = () => {
    if (!selectedModel3D || !model3dMetrics) return;
    const now = Date.now();
    const w = 400;
    const h = model3dMetrics.lateralTex ? 116 : 92;
    const lines = [model3dMetrics.volumeTex];
    if (model3dMetrics.lateralTex) lines.push(model3dMetrics.lateralTex);
    lines.push(model3dMetrics.surfaceAreaTex);

    const latexEl: LatexElement = {
      id: generateId(),
      type: "latex",
      x: selectedModel3D.x + selectedModel3D.width / 2 - w / 2,
      y: selectedModel3D.y + selectedModel3D.height + 10,
      width: w,
      height: h,
      rotation: 0,
      strokeColor: palette.defaultStroke,
      fillColor: "transparent",
      strokeWidth: 2,
      opacity: 1,
      renderStyle: "precision",
      locked: false,
      seed: randomSeed(),
      createdAt: now,
      updatedAt: now,
      expression: lines.join(" \\\\ "),
      fontSize: 18,
      displayMode: true,
    };
    addElement(latexEl, true);
  };

  const surfaceCls = isDark
    ? "bg-slate-900/94 border-slate-700/80 text-slate-100 shadow-[0_8px_28px_-4px_rgba(0,0,0,0.45)]"
    : "bg-white/96 border-slate-200/85 text-slate-800 shadow-[0_8px_28px_-6px_rgba(15,23,42,0.08)]";

  const isRadialSolid =
    selectedModel3D &&
    (selectedModel3D.solidKind === "cone" ||
      selectedModel3D.solidKind === "cylinder" ||
      selectedModel3D.solidKind === "sphere" ||
      selectedModel3D.solidKind === "hemisphere");

  const solidDimSymbolA = isRadialSolid
    ? "r"
    : selectedModel3D?.solidKind === "cuboid"
      ? "w"
      : selectedModel3D?.solidKind === "triangular-prism"
        ? "b"
        : "a";

  const activeSurfaceMode =
    selectedModel3D?.surfaceMode ??
    (selectedModel3D?.showHiddenEdges ? "xray" : "solid");

  const inspectorBadge = selectedModel3D
    ? model3dMetrics?.title ?? "3D Solid"
    : selectedShape2D
      ? shape2DSpec?.title ?? "Shape"
      : isImageOnly && firstImageEl
        ? firstImageEl.isPdfPage
          ? `PDF ${firstImageEl.pdfPageNumber ? `p.${firstImageEl.pdfPageNumber}` : ""}`
          : "Image"
        : isLineSelected
          ? "Line"
          : isTextOnly
            ? "Text"
            : activeTool === "pen"
              ? "Pen"
              : activeTool === "highlighter"
                ? "Highlight"
                : activeTool === "fill"
                  ? "Fill"
                  : activeTool === "model3d"
                    ? "3D Solid"
                    : "Style";

  const firstEditableTextOrLatex =
    selectedElements.length === 1 &&
    (selectedElements[0].type === "text" || selectedElements[0].type === "latex")
      ? selectedElements[0]
      : null;

  const handleOrbitStart = () => {
    orbitSnapshotRef.current = useBoardStore.getState().doc.elements;
  };

  const handleOrbitChange = (nextYaw: number, nextPitch: number) => {
    applyToSelected(
      (el) =>
        el.type === "model3d"
          ? { ...el, yaw: nextYaw, pitch: nextPitch, autoRotate: false }
          : el,
      false
    );
  };

  const handleOrbitEnd = (moved: boolean) => {
    if (moved && orbitSnapshotRef.current) {
      commitElementsSnapshot(orbitSnapshotRef.current);
    }
    orbitSnapshotRef.current = null;
  };

  if (!inspectorOpen) {
    const leftCls = slidesSidebarOpen
      ? "hidden sm:flex sm:left-[276px]"
      : "flex left-2 sm:left-3";
    return (
      <>
        <div
          className={`fixed top-14 sm:top-16 z-20 items-center gap-1 p-1 rounded-2xl border backdrop-blur-md transition-all ${leftCls} ${surfaceCls}`}
        >
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            title="Open Properties & Options"
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
              isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0F5C3A]" />
            {!isImageOnly && (
              <span
                className="w-2.5 h-2.5 rounded-full border border-slate-300/60 shrink-0"
                style={{ backgroundColor: activeStroke }}
              />
            )}
            <span className="max-w-[92px] truncate">{inspectorBadge}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
          {firstEditableTextOrLatex && (
            <button
              type="button"
              title={
                firstEditableTextOrLatex.type === "latex"
                  ? "Edit Formula"
                  : "Edit Text"
              }
              onClick={() => setEditingElementId(firstEditableTextOrLatex.id)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#E6F4ED] text-[#0F5C3A] hover:bg-emerald-200/80 text-[11px] font-semibold transition-colors"
            >
              <Pencil className="w-3 h-3" />
              <span>Edit</span>
            </button>
          )}
          {selectedIds.length > 0 && (
            <button
              type="button"
              title="Delete Selected (Del)"
              onClick={deleteSelected}
              className="p-1.5 rounded-xl text-red-500 hover:bg-red-500/15 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Floating Left-Edge 3D Crystal Trackball Orb when a 3D Solid is selected */}
        {selectedModel3D && (
          <div
            className={`fixed top-[104px] sm:top-[108px] z-20 transition-all ${
              slidesSidebarOpen ? "hidden sm:block sm:left-[276px]" : "left-2 sm:left-3"
            }`}
          >
            <Orbit3DTrackballPad
              variant="orb"
              yaw={selectedModel3D.yaw}
              pitch={selectedModel3D.pitch}
              isDark={isDark}
              onOrbitStart={handleOrbitStart}
              onOrbitChange={handleOrbitChange}
              onOrbitEnd={handleOrbitEnd}
            />
          </div>
        )}
      </>
    );
  }

  return (
    <aside
      className={`fixed top-14 sm:top-16 z-20 w-56 max-w-[calc(100vw-24px)] max-h-[calc(100dvh-236px)] sm:max-h-[calc(100dvh-185px)] lg:max-h-[calc(100dvh-145px)] overflow-y-auto rounded-2xl border backdrop-blur-md p-2.5 space-y-2.5 text-xs transition-all ${
        slidesSidebarOpen ? "hidden sm:block sm:left-[276px]" : "left-2 sm:left-3"
      } ${surfaceCls}`}
    >
      <div
        className={`flex items-center justify-between pb-1.5 border-b ${
          isDark ? "border-slate-700/80" : "border-slate-200/80"
        }`}
      >
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F5C3A] truncate">
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{inspectorBadge}</span>
        </span>
        <button
          type="button"
          onClick={() => setInspectorOpen(false)}
          title="Collapse Properties"
          className={`p-1 rounded-lg transition-colors ${
            isDark
              ? "hover:bg-slate-800 text-slate-400"
              : "hover:bg-slate-100 text-slate-500"
          }`}
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* One-Tap Edit for Selected Text / Formula (Stylus Friendly) */}
      {firstEditableTextOrLatex && (
        <button
          type="button"
          onClick={() => setEditingElementId(firstEditableTextOrLatex.id)}
          className="w-full py-1.5 px-2.5 rounded-xl bg-[#E6F4ED] hover:bg-emerald-200/80 text-[#0F5C3A] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>
            {firstEditableTextOrLatex.type === "latex"
              ? "Edit Formula"
              : "Edit Text"}
          </span>
        </button>
      )}

      {/* Contrast-Verified Stroke / Model Color */}
      {showStrokePalette && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {isModel3DMode
                ? "Color"
                : isTextOnly
                  ? "Ink"
                  : "Stroke"}
            </span>
            <span
              title="WCAG AA Contrast Verified"
              className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-[#E6F4ED] text-[#0F5C3A]"
            >
              AA
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {adaptiveInkPalette.map((item) => (
              <button
                key={item.hex}
                type="button"
                title={`${item.name} (${item.ratio}:1 contrast)`}
                onClick={() => {
                  updateToolOptions({ strokeColor: item.hex });
                  applyToSelected((el) => ({ ...el, strokeColor: item.hex }));
                }}
                style={{ backgroundColor: item.hex }}
                className={`w-5 h-5 rounded-full border transition-transform ${
                  activeStroke.toLowerCase() === item.hex.toLowerCase()
                    ? "scale-115 ring-2 ring-[#0F5C3A] ring-offset-1"
                    : "border-slate-300/60 hover:scale-105"
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {/* CONTEXTUAL 3D SHAPE CONTROLS */}
      {isModel3DMode ? (
        <div className="space-y-2.5">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
              <Box className="w-3 h-3 text-[#0F5C3A]" />
              3D Solid Type
            </div>
            <select
              value={selectedModel3D?.solidKind ?? toolOptions.solidKind}
              onChange={(e) => {
                const kind = e.target.value as Solid3DKind;
                updateToolOptions({ solidKind: kind });
                applyToSelected((el) =>
                  el.type === "model3d"
                    ? { ...el, solidKind: kind, unfold: 0 }
                    : el
                );
              }}
              className={`w-full px-2 py-1.5 rounded-xl border text-xs font-medium outline-none ${
                isDark
                  ? "border-slate-700 bg-slate-800 text-slate-100"
                  : "border-slate-200 bg-slate-50 text-slate-800"
              }`}
            >
              {SOLID_CATALOG.map((s) => (
                <option key={s.kind} value={s.kind}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {selectedModel3D && model3dMetrics && (
            <>
              {/* Left-Side 3D Crystal Gimbal Sphere */}
              <Orbit3DTrackballPad
                variant="pad"
                yaw={selectedModel3D.yaw}
                pitch={selectedModel3D.pitch}
                isDark={isDark}
                onOrbitStart={handleOrbitStart}
                onOrbitChange={handleOrbitChange}
                onOrbitEnd={handleOrbitEnd}
                onSnapAngle={(nextYaw, nextPitch) =>
                  applyToSelected((el) =>
                    el.type === "model3d"
                      ? {
                          ...el,
                          yaw: nextYaw,
                          pitch: nextPitch,
                          autoRotate: false,
                        }
                      : el
                  )
                }
                onResetIso={() =>
                  applyToSelected((el) =>
                    el.type === "model3d"
                      ? {
                          ...el,
                          yaw: Math.PI / 5,
                          pitch: 0.42,
                          autoRotate: false,
                        }
                      : el
                  )
                }
              />

              {/* Surface Style Tiles with Stylus Micro-Labels */}
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    {
                      mode: "solid" as const,
                      label: "Solid",
                      title: "Solid Surface",
                      icon: <Box className="w-3.5 h-3.5" />,
                    },
                    {
                      mode: "xray" as const,
                      label: "X-Ray",
                      title: "X-Ray (Hidden Edges)",
                      icon: <Eye className="w-3.5 h-3.5" />,
                    },
                    {
                      mode: "wireframe" as const,
                      label: "Wire",
                      title: "Wireframe",
                      icon: (
                        <svg
                          viewBox="0 0 16 16"
                          className="w-3.5 h-3.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeDasharray="2 1.5"
                        >
                          <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
                          <path d="M2.5 8h11M8 2.5v11" />
                        </svg>
                      ),
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.mode}
                    type="button"
                    title={item.title}
                    onClick={() =>
                      applyToSelected((el) =>
                        el.type === "model3d"
                          ? {
                              ...el,
                              surfaceMode: item.mode,
                              showHiddenEdges: item.mode !== "solid",
                            }
                          : el
                      )
                    }
                    className={`py-1 px-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                      activeSurfaceMode === item.mode
                        ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                        : isDark
                          ? "border-slate-700 hover:bg-slate-800"
                          : "border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {item.icon}
                    <span className="text-[9px] leading-none font-medium">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* 3D Camera Presets with Micro-Labels */}
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  title="Isometric View"
                  onClick={() =>
                    applyToSelected((el) =>
                      el.type === "model3d"
                        ? {
                            ...el,
                            yaw: Math.PI / 5,
                            pitch: 0.42,
                            autoRotate: false,
                          }
                        : el
                    )
                  }
                  className={`py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                    isDark
                      ? "border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span className="text-[9px] leading-none font-medium">Iso</span>
                </button>
                <button
                  type="button"
                  title="Front View"
                  onClick={() =>
                    applyToSelected((el) =>
                      el.type === "model3d"
                        ? { ...el, yaw: 0, pitch: 0, autoRotate: false }
                        : el
                    )
                  }
                  className={`py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                    isDark
                      ? "border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Square className="w-3.5 h-3.5" />
                  <span className="text-[9px] leading-none font-medium">Front</span>
                </button>
                <button
                  type="button"
                  title="Top View"
                  onClick={() =>
                    applyToSelected((el) =>
                      el.type === "model3d"
                        ? {
                            ...el,
                            yaw: 0,
                            pitch: Math.PI / 2 - 0.05,
                            autoRotate: false,
                          }
                        : el
                    )
                  }
                  className={`py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                    isDark
                      ? "border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span className="text-[9px] leading-none font-medium">Top</span>
                </button>
                <button
                  type="button"
                  title={selectedModel3D.autoRotate ? "Pause Spin" : "Spin 3D Model"}
                  onClick={() =>
                    applyToSelected(
                      (el) =>
                        el.type === "model3d"
                          ? { ...el, autoRotate: !el.autoRotate }
                          : el,
                      false
                    )
                  }
                  className={`py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                    selectedModel3D.autoRotate
                      ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                      : isDark
                        ? "border-slate-700 hover:bg-slate-800"
                        : "border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {selectedModel3D.autoRotate ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span className="text-[9px] leading-none font-medium">
                    {selectedModel3D.autoRotate ? "Stop" : "Spin"}
                  </span>
                </button>
              </div>

              {/* 3D Measurement & Detail Toggles with Clear Labels */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Toggle 3D Measurements"
                  onClick={() =>
                    applyToSelected((el) =>
                      el.type === "model3d"
                        ? { ...el, showMeasurements: !el.showMeasurements }
                        : el
                    )
                  }
                  className={`flex-1 py-1 px-1.5 rounded-lg border inline-flex items-center justify-center gap-1 ${
                    selectedModel3D.showMeasurements
                      ? "bg-amber-500/18 border-amber-500/50 text-amber-600"
                      : isDark
                        ? "border-slate-700 hover:bg-slate-800"
                        : "border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Ruler className="w-3 h-3 shrink-0" />
                  <span className="text-[10px] font-medium">Measures</span>
                </button>
                {model3dMetrics.supportsRightTriangle && (
                  <button
                    type="button"
                    title="Show internal r-h-l right triangle"
                    onClick={() =>
                      applyToSelected((el) =>
                        el.type === "model3d"
                          ? {
                              ...el,
                              showRightTriangle:
                                el.showRightTriangle === false,
                            }
                          : el
                      )
                    }
                    className={`flex-1 py-1 px-1.5 rounded-lg border inline-flex items-center justify-center gap-1 ${
                      selectedModel3D.showRightTriangle !== false
                        ? "bg-[#E6F4ED] border-[#0F5C3A]/40 text-[#0F5C3A]"
                        : isDark
                          ? "border-slate-700 hover:bg-slate-800"
                          : "border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <TriangleRight className="w-3 h-3 shrink-0" />
                    <span className="text-[10px] font-medium">r-h-l</span>
                  </button>
                )}
              </div>

              {/* 2D Net Unfold Slider + Quick Fold/Unfold Snap */}
              {model3dMetrics.supportsUnfold && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0F5C3A]">
                      Unfold 2D Net ({Math.round(selectedModel3D.unfold * 100)}%)
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          applyToSelected((el) =>
                            el.type === "model3d" ? { ...el, unfold: 0 } : el
                          )
                        }
                        className="px-1.5 py-0.5 rounded bg-slate-200/70 hover:bg-slate-300/70 text-[10px] font-medium text-slate-700"
                      >
                        3D
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyToSelected((el) =>
                            el.type === "model3d" ? { ...el, unfold: 1 } : el
                          )
                        }
                        className="px-1.5 py-0.5 rounded bg-[#E6F4ED] hover:bg-emerald-200 text-[10px] font-semibold text-[#0F5C3A]"
                      >
                        Net
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={selectedModel3D.unfold}
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      applyToSelected(
                        (el) =>
                          el.type === "model3d"
                            ? { ...el, unfold: parseFloat(e.target.value) }
                            : el,
                        false
                      )
                    }
                    style={{ touchAction: "none" }}
                    className="w-full accent-[#0F5C3A] cursor-pointer touch-none"
                  />
                </div>
              )}

              {/* Precision Numeric Dimension Steppers */}
              <div className="space-y-1.5">
                <NumericStepperInput
                  label={model3dMetrics.dimLabels.a}
                  symbol={solidDimSymbolA}
                  value={isRadialSolid ? selectedModel3D.dimA / 2 : selectedModel3D.dimA}
                  min={isRadialSolid ? 0.5 : 1}
                  max={isRadialSolid ? 4 : 7}
                  step={0.25}
                  precision={2}
                  isDark={isDark}
                  onChange={(val) =>
                    applyToSelected(
                      (el) =>
                        el.type === "model3d"
                          ? { ...el, dimA: isRadialSolid ? val * 2 : val }
                          : el,
                      false
                    )
                  }
                />

                {model3dMetrics.dimLabels.b !== "—" && (
                  <NumericStepperInput
                    label={model3dMetrics.dimLabels.b}
                    symbol="h"
                    value={selectedModel3D.dimB}
                    min={0.5}
                    max={7}
                    step={0.25}
                    precision={2}
                    isDark={isDark}
                    onChange={(val) =>
                      applyToSelected(
                        (el) =>
                          el.type === "model3d" ? { ...el, dimB: val } : el,
                        false
                      )
                    }
                  />
                )}

                {model3dMetrics.dimLabels.c !== "—" && (
                  <NumericStepperInput
                    label={model3dMetrics.dimLabels.c}
                    symbol="d"
                    value={selectedModel3D.dimC}
                    min={0.5}
                    max={7}
                    step={0.25}
                    precision={2}
                    isDark={isDark}
                    onChange={(val) =>
                      applyToSelected(
                        (el) =>
                          el.type === "model3d" ? { ...el, dimC: val } : el,
                        false
                      )
                    }
                  />
                )}
              </div>

              {/* Cone Derived Stats (Slant Height l & Sector Angle θ) */}
              {model3dMetrics.slantHeight !== undefined && (
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div
                    className={`px-2 py-1 rounded-lg border ${
                      isDark
                        ? "border-slate-700 bg-slate-800/60"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <div className="text-[9px] uppercase text-slate-400">
                      Slant l
                    </div>
                    <div className="font-mono-code font-bold">
                      {model3dMetrics.slantHeight.toFixed(2)} u
                    </div>
                  </div>
                  {model3dMetrics.sectorAngleDeg !== undefined && (
                    <div
                      className={`px-2 py-1 rounded-lg border ${
                        isDark
                          ? "border-slate-700 bg-slate-800/60"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div className="text-[9px] uppercase text-slate-400">
                        Sector θ
                      </div>
                      <div className="font-mono-code font-bold text-[#0F5C3A]">
                        {model3dMetrics.sectorAngleDeg.toFixed(1)}°
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live Formula Preview + 1-click Stamp to Canvas */}
              <div
                className={`p-2 rounded-xl border space-y-1.5 ${
                  isDark
                    ? "border-slate-700/80 bg-slate-800/70"
                    : "border-slate-200 bg-slate-50"
                }`}
              >
                <div
                  className="text-[11px] overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: model3dFormulaHtml }}
                />
                <button
                  type="button"
                  onClick={stampFormulaOntoBoard}
                  title="Stamp Formula on Board"
                  className="w-full py-1.5 rounded-xl bg-[#0F5C3A] hover:bg-[#0B472C] text-white font-semibold inline-flex items-center justify-center gap-1 text-[11px]"
                >
                  <Sigma className="w-3 h-3" /> Stamp Formula
                </button>
              </div>
            </>
          )}
        </div>
      ) : isImageOnly && firstImageEl ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F5C3A]">
              {firstImageEl.isPdfPage ? (
                <FileText className="w-3.5 h-3.5" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5" />
              )}
              {firstImageEl.isPdfPage
                ? `PDF Page${firstImageEl.pdfPageNumber ? ` ${firstImageEl.pdfPageNumber}` : ""}`
                : "Image Object"}
            </span>
            <span className="text-[10px] font-mono-code opacity-60">
              {Math.round(firstImageEl.width)}×{Math.round(firstImageEl.height)}
            </span>
          </div>

          {/* Image / PDF Page Opacity */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium opacity-80">Opacity</span>
              <span className="font-mono-code font-semibold text-[#0F5C3A]">
                {Math.round(firstImageEl.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.15}
              max={1}
              step={0.05}
              value={firstImageEl.opacity}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => {
                const nextOpacity = parseFloat(e.target.value);
                applyToSelected(
                  (el) => ({ ...el, opacity: nextOpacity }),
                  false
                );
              }}
              style={{ touchAction: "none" }}
              className="w-full accent-[#0F5C3A] cursor-pointer touch-none"
            />
          </div>

          {/* Lock / Pin Background & Aspect Reset (Icon-compact) */}
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              title={firstImageEl.locked ? "Unlock Object" : "Lock Object Position"}
              onClick={() =>
                applyToSelected((el) => ({ ...el, locked: !el.locked }))
              }
              className={`py-1.5 px-2 rounded-xl border inline-flex items-center justify-center gap-1 font-medium ${
                firstImageEl.locked
                  ? "bg-amber-500/18 border-amber-500/50 text-amber-600"
                  : isDark
                    ? "border-slate-700 hover:bg-slate-800"
                    : "border-slate-200 hover:bg-slate-100"
              }`}
            >
              {firstImageEl.locked ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Unlock className="w-3.5 h-3.5" />
              )}
              <span className="text-[11px]">
                {firstImageEl.locked ? "Locked" : "Lock"}
              </span>
            </button>

            <button
              type="button"
              title="Restore natural image aspect ratio"
              onClick={() =>
                applyToSelected((el) => {
                  if (el.type !== "image" || !el.naturalWidth || !el.naturalHeight) {
                    return el;
                  }
                  const nextH = Math.round(
                    (el.naturalHeight / el.naturalWidth) * el.width
                  );
                  return { ...el, height: nextH };
                })
              }
              className={`py-1.5 px-2 rounded-xl border inline-flex items-center justify-center gap-1 font-medium ${
                isDark
                  ? "border-slate-700 hover:bg-slate-800"
                  : "border-slate-200 hover:bg-slate-100"
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="text-[11px]">Ratio</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Fill Color / Bucket Color */}
          {showFillPalette && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {activeTool === "fill" ? "Bucket Fill Color" : "Fill"}
                </span>
                {activeTool === "fill" && (
                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-[#E6F4ED] text-[#0F5C3A]">
                    Click shape to fill
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {FILL_PALETTE.map((color) => {
                  const current =
                    activeTool === "fill" ? toolOptions.bucketColor : activeFill;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => {
                        if (activeTool === "fill") {
                          updateToolOptions({ bucketColor: color });
                        } else {
                          updateToolOptions({ fillColor: color });
                          applyToSelected((el) => ({ ...el, fillColor: color }));
                        }
                      }}
                      style={{
                        backgroundColor:
                          color === "transparent" ? undefined : color,
                      }}
                      className={`w-5 h-5 rounded-md border transition-transform ${
                        color === "transparent"
                          ? "bg-[linear-gradient(45deg,#cbd5e1_25%,transparent_25%,transparent_75%,#cbd5e1_75%)] bg-[length:6px_6px]"
                          : ""
                      } ${
                        current === color
                          ? "ring-2 ring-[#0F5C3A] ring-offset-1"
                          : "border-slate-300/70"
                      }`}
                    />
                  );
                })}
                <label
                  title="Pick any custom fill color"
                  className="w-5 h-5 rounded-md border border-slate-300/80 cursor-pointer overflow-hidden flex items-center justify-center bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)]"
                >
                  <input
                    type="color"
                    value={
                      toolOptions.bucketColor.startsWith("#")
                        ? toolOptions.bucketColor
                        : "#3b82f6"
                    }
                    onChange={(e) => {
                      const hex = e.target.value;
                      updateToolOptions({ bucketColor: hex, fillColor: hex });
                      applyToSelected((el) => ({ ...el, fillColor: hex }));
                    }}
                    className="opacity-0 w-full h-full cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}

          {/* 2D Shape Geometry-Specific Numeric Dimensions (NumericStepperInput) */}
          {selectedShape2D && shape2DSpec && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {shape2DSpec.title}
              </div>
              {shape2DSpec.fields.map((field) => (
                <NumericStepperInput
                  key={`${selectedShape2D.shapeKind}-${field.id}`}
                  label={field.label}
                  symbol={field.symbol}
                  value={field.getValue(selectedShape2D)}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  precision={field.precision}
                  unit={field.unit}
                  isDark={isDark}
                  onChange={(val) =>
                    applyToSelected(
                      (el) =>
                        el.type === "shape" ? field.applyValue(el, val) : el,
                      false
                    )
                  }
                />
              ))}
              {shape2DSpec.formulaSummary && (
                <div
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-mono-code font-semibold text-center ${
                    isDark
                      ? "border-slate-700/80 bg-slate-800/60 text-emerald-300"
                      : "border-slate-200 bg-slate-50 text-[#0F5C3A]"
                  }`}
                >
                  {shape2DSpec.formulaSummary}
                </div>
              )}
            </div>
          )}

          {/* Font Size & Family when Text/LaTeX is active */}
          {isTextOrLatex && (
            <div className="space-y-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Text / Math Size
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[14, 18, 22, 28, 36].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        updateToolOptions({ fontSize: sz });
                        applyToSelected((el) =>
                          el.type === "text" || el.type === "latex"
                            ? { ...el, fontSize: sz }
                            : el
                        );
                      }}
                      className={`py-1 rounded-lg font-medium border text-[11px] ${
                        Math.round(activeFontSize) === sz
                          ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                          : isDark
                            ? "border-slate-700 hover:bg-slate-800"
                            : "border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {(activeTool === "text" ||
                selectedElements.some((el) => el.type === "text")) && (
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Font Family
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: "sans", label: "Sans" },
                        { id: "hand", label: "Hand" },
                        { id: "mono", label: "Mono" },
                        { id: "serif", label: "Serif" },
                      ] as { id: TextElement["fontFamily"]; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          updateToolOptions({ fontFamily: f.id });
                          applyToSelected((el) =>
                            el.type === "text" ? { ...el, fontFamily: f.id } : el
                          );
                        }}
                        className={`py-1 rounded-lg font-medium border text-[11px] ${
                          activeFontFamily === f.id
                            ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                            : isDark
                              ? "border-slate-700 hover:bg-slate-800"
                              : "border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Stroke Width */}
          {showStrokeWidth && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Stroke Width
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[1.5, 2.5, 4, 6.5].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      updateToolOptions({ strokeWidth: w });
                      applyToSelected((el) => ({ ...el, strokeWidth: w }));
                    }}
                    className={`py-1.5 rounded-lg flex items-center justify-center border ${
                      activeWidth === w
                        ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                        : isDark
                          ? "border-slate-700 hover:bg-slate-800"
                          : "border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className="rounded-full bg-current"
                      style={{ width: 16, height: Math.max(1.5, w * 0.8) }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Line Dash (Icon previews + Micro-Labels) */}
          {showLineDash && (
            <div className="grid grid-cols-3 gap-1">
              {(["solid", "dashed", "dotted"] as StrokeDash[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  title={`${d.charAt(0).toUpperCase() + d.slice(1)} Line`}
                  onClick={() => {
                    updateToolOptions({ strokeDash: d });
                    applyToSelected((el) =>
                      el.type === "shape" || el.type === "line"
                        ? { ...el, strokeDash: d }
                        : el
                    );
                  }}
                  className={`py-1 rounded-lg flex flex-col items-center justify-center gap-0.5 border ${
                    activeDash === d
                      ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                      : isDark
                        ? "border-slate-700 hover:bg-slate-800"
                        : "border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <svg viewBox="0 0 28 6" className="w-7 h-1.5" fill="none">
                    <line
                      x1="1"
                      y1="3"
                      x2="27"
                      y2="3"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeDasharray={
                        d === "dashed"
                          ? "5 3"
                          : d === "dotted"
                            ? "1.5 3.5"
                            : undefined
                      }
                    />
                  </svg>
                  <span className="text-[9px] leading-none font-medium capitalize">
                    {d === "dashed" ? "Dash" : d === "dotted" ? "Dot" : "Solid"}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Line / Vector Specific Controls with Micro-Labels */}
          {isLineSelected && (
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                title="Line Segment"
                onClick={() =>
                  applyToSelected((el) =>
                    el.type === "line"
                      ? { ...el, startMarker: "none", endMarker: "none" }
                      : el
                  )
                }
                className={`py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                  activeStartMarker === "none" && activeEndMarker === "none"
                    ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                    : isDark
                      ? "border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 hover:bg-slate-100"
                }`}
              >
                <Minus className="w-3.5 h-3.5" />
                <span className="text-[9px] leading-none font-medium">Seg</span>
              </button>
              <button
                type="button"
                title="Ray / Single Arrow"
                onClick={() =>
                  applyToSelected((el) =>
                    el.type === "line"
                      ? { ...el, startMarker: "none", endMarker: "arrow" }
                      : el
                  )
                }
                className={`py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                  activeStartMarker === "none" && activeEndMarker === "arrow"
                    ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                    : isDark
                      ? "border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 hover:bg-slate-100"
                }`}
              >
                <MoveRight className="w-3.5 h-3.5" />
                <span className="text-[9px] leading-none font-medium">Ray</span>
              </button>
              <button
                type="button"
                title="Double Arrow Line"
                onClick={() =>
                  applyToSelected((el) =>
                    el.type === "line"
                      ? { ...el, startMarker: "arrow", endMarker: "arrow" }
                      : el
                  )
                }
                className={`py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                  activeStartMarker === "arrow" &&
                  activeEndMarker === "arrow"
                    ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                    : isDark
                      ? "border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 hover:bg-slate-100"
                }`}
              >
                <MoveHorizontal className="w-3.5 h-3.5" />
                <span className="text-[9px] leading-none font-medium">Both</span>
              </button>
              <button
                type="button"
                title="Toggle Length Label"
                onClick={() =>
                  applyToSelected((el) =>
                    el.type === "line"
                      ? { ...el, showLength: !el.showLength }
                      : el
                  )
                }
                className={`py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                  activeShowLength
                    ? "bg-amber-500/18 border-amber-500/50 text-amber-600"
                    : isDark
                      ? "border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 hover:bg-slate-100"
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span className="text-[9px] leading-none font-medium">Len</span>
              </button>
            </div>
          )}

          {/* Compact Icon Tiles with Micro-Labels: Precision vs Sketch + 2D Measurements */}
          {(showGeometryStyle || showMeasurementsToggle) && (
            <div className="flex items-center gap-1">
              {showGeometryStyle && (
                <>
                  <button
                    type="button"
                    title="Precision Geometry"
                    onClick={() => {
                      updateToolOptions({ renderStyle: "precision" });
                      applyToSelected((el) => ({
                        ...el,
                        renderStyle: "precision",
                      }));
                    }}
                    className={`flex-1 py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                      activeRenderStyle === "precision"
                        ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                        : isDark
                          ? "border-slate-700 hover:bg-slate-800"
                          : "border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span className="text-[9px] leading-none font-medium">Precise</span>
                  </button>
                  <button
                    type="button"
                    title="Hand-Drawn Sketch"
                    onClick={() => {
                      updateToolOptions({ renderStyle: "sketch" });
                      applyToSelected((el) => ({
                        ...el,
                        renderStyle: "sketch",
                      }));
                    }}
                    className={`flex-1 py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                      activeRenderStyle === "sketch"
                        ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                        : isDark
                          ? "border-slate-700 hover:bg-slate-800"
                          : "border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span className="text-[9px] leading-none font-medium">Sketch</span>
                  </button>
                </>
              )}
              {showMeasurementsToggle && (
                <button
                  type="button"
                  title="Toggle Shape Measurements"
                  onClick={() => {
                    const next = !activeAnnotations;
                    updateToolOptions({ showAnnotations: next });
                    applyToSelected((el) =>
                      el.type === "shape" ? { ...el, showAnnotations: next } : el
                    );
                  }}
                  className={`flex-1 py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 ${
                    activeAnnotations
                      ? "bg-amber-500/18 border-amber-500/50 text-amber-600"
                      : isDark
                        ? "border-slate-700 hover:bg-slate-800"
                        : "border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span className="text-[9px] leading-none font-medium">Measure</span>
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* Selected Element Actions */}
      {selectedIds.length > 0 && (
        <div
          className={`pt-2 border-t flex items-center justify-between gap-1 ${
            isDark ? "border-slate-700" : "border-slate-200"
          }`}
        >
          <button
            type="button"
            title="Duplicate (Ctrl+D)"
            onClick={duplicateSelected}
            className={`flex-1 py-1.5 rounded-lg flex items-center justify-center ${
              isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
            }`}
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          {selectedIds.length === 1 && (
            <>
              <button
                type="button"
                title="Bring to Front"
                onClick={() => bringToFront(selectedIds[0])}
                className={`flex-1 py-1.5 rounded-lg flex items-center justify-center ${
                  isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
                }`}
              >
                <ArrowUpToLine className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Send to Back"
                onClick={() => sendToBack(selectedIds[0])}
                className={`flex-1 py-1.5 rounded-lg flex items-center justify-center ${
                  isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
                }`}
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            title="Delete (Del)"
            onClick={deleteSelected}
            className="flex-1 py-1.5 rounded-lg flex items-center justify-center text-red-500 hover:bg-red-500/15"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </aside>
  );
};
