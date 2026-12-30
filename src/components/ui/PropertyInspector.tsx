"use client";

import React, { useMemo, useRef, useState } from "react";
import katex from "katex";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  Minus,
  MoveHorizontal,
  MoveRight,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Ruler,
  Sigma,
  SlidersHorizontal,
  Square,
  TriangleRight,
  Unlock,
} from "lucide-react";
import { getAdaptiveStrokePalette } from "@/engine/contrast";
import { generateId, randomSeed } from "@/engine/geometry";
import { getSolidMetrics, SOLID_CATALOG } from "@/engine/math3d/solid3dEngine";
import { syncModel3DBounds } from "@/engine/math3d/threeRenderer";
import { getShapeInspectorSpec } from "@/engine/shapeSpecs";
import {
  BUCKET_PALETTE,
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
import { CustomColorPicker } from "./CustomColorPicker";
import { NumericStepperInput } from "./NumericStepperInput";
import { Orbit3DTrackballPad } from "./Orbit3DTrackballPad";
import {
  Copy3DIcon,
  Cube3DToolIcon,
  FillBucketToolIcon,
  HighlighterToolIcon,
  PaintKit3DIcon,
  PenToolIcon,
  ShapesToolIcon,
  TextToolIcon,
  Trash3DIcon,
} from "./TactileIcons";

export const PropertyInspector: React.FC = () => {
  const {
    doc,
    activeTool,
    toolOptions,
    selectedIds,
    presentMode,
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
  const [detailsDrawerOpen, setDetailsDrawerOpen] = useState(false);
  const [colorDrawerOpen, setColorDrawerOpen] = useState(false);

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

  const showStrokePalette = !isImageOnly && activeTool !== "fill";
  const showFillPalette =
    !isModel3DMode &&
    !isImageOnly &&
    !isStrokeOnly &&
    !isLineOnly &&
    (isShapeOrFill || activeTool === "fill" || isTextOnly);
  const showStrokeWidth = !isModel3DMode && !isImageOnly && !isTextOnly && activeTool !== "fill";
  const showLineDash =
    !isModel3DMode &&
    activeTool !== "fill" &&
    (isShapeOrFill || isLineOnly || isLineSelected);
  const showGeometryStyle =
    !isModel3DMode &&
    activeTool !== "fill" &&
    (isShapeOrFill || isLineOnly || isLineSelected);
  const showMeasurementsToggle =
    !isModel3DMode && activeTool !== "fill" && isShapeOrFill;

  const activeFontSize =
    firstSelected &&
    (firstSelected.type === "text" || firstSelected.type === "latex")
      ? firstSelected.fontSize
      : toolOptions.fontSize;

  const activeFontFamily: TextElement["fontFamily"] =
    firstSelected && firstSelected.type === "text"
      ? firstSelected.fontFamily
      : toolOptions.fontFamily;

  const activeTextAlign: TextElement["textAlign"] =
    firstSelected && firstSelected.type === "text"
      ? firstSelected.textAlign
      : "left";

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
    const w = 290;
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
    ? "studio-glass-dark border"
    : "studio-glass-light border";
  const wellCls = isDark ? "studio-well-dark" : "studio-well-light";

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
        ? firstImageEl.isFillRegion
          ? "Fill Region"
          : firstImageEl.isPdfPage
            ? `PDF p.${firstImageEl.pdfPageNumber ?? 1}`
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
                  ? "Fill Bucket"
                  : activeTool === "line"
                    ? "Line"
                    : activeTool === "arrow"
                      ? "Arrow"
                      : activeTool === "shape"
                        ? "Shapes"
                        : activeTool === "model3d"
                          ? "3D Models"
                          : "Options";

  const activeBadgeIcon = selectedModel3D ? (
    <Cube3DToolIcon className="w-4 h-4 shrink-0" />
  ) : selectedShape2D || activeTool === "shape" ? (
    <ShapesToolIcon className="w-4 h-4 shrink-0" />
  ) : activeTool === "fill" ? (
    <FillBucketToolIcon className="w-4 h-4 shrink-0" color={toolOptions.bucketColor} />
  ) : activeTool === "highlighter" ? (
    <HighlighterToolIcon className="w-4 h-4 shrink-0" color="#eab308" />
  ) : activeTool === "pen" ? (
    <PenToolIcon className="w-4 h-4 shrink-0" color={toolOptions.strokeColor} />
  ) : isTextOnly || activeTool === "text" ? (
    <TextToolIcon className="w-4 h-4 shrink-0" />
  ) : (
    <PaintKit3DIcon className="w-4 h-4 shrink-0" />
  );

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

  const keepTextFocus = (e: React.MouseEvent | React.PointerEvent) => {
    // Prevent toolbar clicks from prematurely blurring active inline <textarea>
    e.preventDefault();
  };

  const segBtnCls = (active: boolean) =>
    `px-2 py-1 rounded-lg text-[11px] font-semibold transition-all inline-flex items-center gap-1 whitespace-nowrap ${
      active
        ? "bg-[#0F5C3A] text-white shadow-xs"
        : isDark
          ? "hover:bg-slate-800 text-slate-200"
          : "hover:bg-white/90 text-slate-700"
    }`;

  // Floating 3D Crystal Trackball Orb near bottom-left for one-hand teacher control
  const floatingTrackball = selectedModel3D && (
    <div className="fixed bottom-[120px] lg:bottom-16 left-3 z-20 pointer-events-auto">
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
  );

  if (!inspectorOpen) {
    return (
      <>
        {floatingTrackball}
        <div
          className={`pointer-events-auto inline-flex items-center gap-1 px-1.5 py-1 rounded-2xl transition-all ${surfaceCls}`}
        >
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            title="Open Tool Helper Bar"
            className={`group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors ${
              isDark ? "hover:bg-slate-800" : "hover:bg-slate-100/90"
            }`}
          >
            {activeBadgeIcon}
            {!isImageOnly && (
              <span
                className="w-2.5 h-2.5 rounded-full border border-slate-300/70 shrink-0"
                style={{
                  backgroundColor:
                    activeTool === "fill"
                      ? toolOptions.bucketColor
                      : activeStroke,
                }}
              />
            )}
            <span className="max-w-[110px] truncate">{inspectorBadge}</span>
            <ChevronUp className="w-3.5 h-3.5 opacity-65" />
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
              className="group p-1.5 rounded-xl text-red-500 hover:bg-red-500/15 transition-colors"
            >
              <Trash3DIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {floatingTrackball}
      <div className="pointer-events-auto relative flex flex-col items-center max-w-[calc(100vw-16px)]">
        {/* Upward Contextual Detail Popover (2D Dimensions / 3D Gimbal + Metrics + Formulas / Custom Fill Palette) */}
        {(colorDrawerOpen ||
          (detailsDrawerOpen && (selectedShape2D || selectedModel3D))) && (
          <div
            onMouseDown={keepTextFocus}
            className={`mb-2 w-[min(360px,calc(100vw-24px))] max-h-[62dvh] overflow-y-auto rounded-2xl p-3 space-y-2 text-xs ${surfaceCls}`}
          >
            {colorDrawerOpen && showFillPalette && activeTool !== "fill" && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                    Shape / Note Fill
                  </span>
                  <button
                    type="button"
                    onClick={() => setColorDrawerOpen(false)}
                    className="text-[10px] font-semibold opacity-60 hover:opacity-100"
                  >
                    Done
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {FILL_PALETTE.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => {
                        updateToolOptions({ fillColor: color });
                        applyToSelected((el) => ({ ...el, fillColor: color }));
                      }}
                      style={{
                        backgroundColor:
                          color === "transparent" ? undefined : color,
                      }}
                      className={`w-6 h-6 rounded-lg border transition-transform ${
                        color === "transparent"
                          ? "bg-[linear-gradient(45deg,#cbd5e1_25%,transparent_25%,transparent_75%,#cbd5e1_75%)] bg-[length:6px_6px]"
                          : ""
                      } ${
                        activeFill === color
                          ? "ring-2 ring-[#0F5C3A] ring-offset-1 scale-105"
                          : "border-slate-300/70"
                      }`}
                    />
                  ))}
                  <CustomColorPicker
                    value={activeFill.startsWith("#") ? activeFill : "#3b82f6"}
                    onChange={(hex) => {
                      updateToolOptions({ fillColor: hex });
                      applyToSelected((el) => ({ ...el, fillColor: hex }));
                    }}
                    title="Custom Fill Color"
                    label="Shape / Note Fill"
                    presets={FILL_PALETTE.filter((c) => c !== "transparent")}
                    isDark={isDark}
                    onKeepFocus={keepTextFocus}
                    triggerClassName="w-6 h-6 rounded-lg"
                  />
                </div>
              </div>
            )}

            {detailsDrawerOpen && selectedShape2D && shape2DSpec && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F5C3A]">
                    {shape2DSpec.title} Dimensions
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailsDrawerOpen(false)}
                    className="text-[10px] font-semibold opacity-60 hover:opacity-100"
                  >
                    Close
                  </button>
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
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-mono-code font-semibold text-center ${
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

            {detailsDrawerOpen && selectedModel3D && model3dMetrics && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F5C3A]">
                    {model3dMetrics.title} Studio
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailsDrawerOpen(false)}
                    className="text-[10px] font-semibold opacity-60 hover:opacity-100"
                  >
                    Close
                  </button>
                </div>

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

                <div className="space-y-1.5">
                  <NumericStepperInput
                    label={model3dMetrics.dimLabels.a}
                    symbol={solidDimSymbolA}
                    value={
                      isRadialSolid
                        ? selectedModel3D.dimA / 2
                        : selectedModel3D.dimA
                    }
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

                {model3dMetrics.slantHeight !== undefined && (
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div
                      className={`px-2 py-1 rounded-xl border ${
                        isDark
                          ? "border-slate-700 bg-slate-800/60"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div className="text-[9px] uppercase opacity-60">Slant l</div>
                      <div className="font-mono-code font-bold">
                        {model3dMetrics.slantHeight.toFixed(2)} u
                      </div>
                    </div>
                    {model3dMetrics.sectorAngleDeg !== undefined && (
                      <div
                        className={`px-2 py-1 rounded-xl border ${
                          isDark
                            ? "border-slate-700 bg-slate-800/60"
                            : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <div className="text-[9px] uppercase opacity-60">
                          Sector θ
                        </div>
                        <div className="font-mono-code font-bold text-[#0F5C3A]">
                          {model3dMetrics.sectorAngleDeg.toFixed(1)}°
                        </div>
                      </div>
                    )}
                  </div>
                )}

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
                    className="w-full py-1.5 rounded-xl bg-gradient-to-b from-[#137249] to-[#0B472C] hover:from-[#168253] hover:to-[#0F5C3A] text-white font-semibold inline-flex items-center justify-center gap-1 text-[11px] shadow-sm"
                  >
                    <Sigma className="w-3 h-3" /> Stamp Formula on Board
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Primary Horizontal Contextual Studio Bar Right Above Bottom Dock */}
        <aside
          aria-label="Tool Contextual Helper Bar"
          className={`flex flex-nowrap overflow-x-auto no-scrollbar justify-start md:justify-center items-center gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-2xl border text-xs max-w-full [&>*]:shrink-0 ${surfaceCls}`}
        >
          {/* Tool/Selection Identity Pill */}
          <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-xl ${wellCls}`}>
            {activeBadgeIcon}
            <span className="text-[11px] font-bold tracking-tight whitespace-nowrap">
              {inspectorBadge}
            </span>
          </div>

          {/* Contrast-Verified Ink / Stroke Swatches */}
          {showStrokePalette && (
            <div
              onMouseDown={keepTextFocus}
              className={`flex items-center gap-1 px-1.5 py-1 rounded-xl ${wellCls}`}
              title="AA Contrast Ink Palette"
            >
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
                  className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border transition-transform ${
                    activeStroke.toLowerCase() === item.hex.toLowerCase()
                      ? "scale-115 ring-2 ring-[#0F5C3A] ring-offset-1"
                      : "border-slate-300/60 hover:scale-110"
                  }`}
                />
              ))}
            </div>
          )}

          {/* MS Paint Bucket Fill Palette (inline right above Fill Bucket) */}
          {activeTool === "fill" && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className={`flex items-center gap-1 px-1.5 py-1 rounded-xl ${wellCls}`}>
                {BUCKET_PALETTE.map((color) => (
                  <button
                    key={color}
                    type="button"
                    title={color === "transparent" ? "Clear Fill" : color}
                    onClick={() => updateToolOptions({ bucketColor: color })}
                    style={{
                      backgroundColor:
                        color === "transparent" ? undefined : color,
                    }}
                    className={`w-5 h-5 rounded-md border transition-transform ${
                      color === "transparent"
                        ? "bg-[linear-gradient(45deg,#cbd5e1_25%,transparent_25%,transparent_75%,#cbd5e1_75%)] bg-[length:6px_6px]"
                        : ""
                    } ${
                      toolOptions.bucketColor === color
                        ? "scale-110 ring-2 ring-[#0F5C3A] ring-offset-1"
                        : "border-slate-300/70 hover:scale-105"
                    }`}
                  />
                ))}
                <CustomColorPicker
                  value={
                    toolOptions.bucketColor.startsWith("#")
                      ? toolOptions.bucketColor
                      : "#3b82f6"
                  }
                  onChange={(hex) =>
                    updateToolOptions({ bucketColor: hex, fillColor: hex })
                  }
                  title="Pick Custom Paint Color"
                  label="Bucket Paint Color"
                  presets={BUCKET_PALETTE.filter((c) => c !== "transparent")}
                  isDark={isDark}
                  triggerClassName="w-5 h-5 rounded-md"
                />
              </div>
              <span className="hidden sm:inline text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E6F4ED] text-[#0F5C3A]">
                Click enclosed area
              </span>
            </div>
          )}

          {/* Shape/Note Fill Button triggering Fill Popover */}
          {showFillPalette && activeTool !== "fill" && (
            <button
              type="button"
              onMouseDown={keepTextFocus}
              onClick={() => {
                setColorDrawerOpen((v) => !v);
                setDetailsDrawerOpen(false);
              }}
              title="Background / Fill Color"
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-xl border text-[11px] font-semibold transition-colors ${
                colorDrawerOpen
                  ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                  : isDark
                    ? "border-slate-700 hover:bg-slate-800"
                    : "border-slate-200/90 bg-white/70 hover:bg-white"
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded border border-slate-400/60 ${
                  activeFill === "transparent"
                    ? "bg-[linear-gradient(45deg,#cbd5e1_25%,transparent_25%,transparent_75%,#cbd5e1_75%)] bg-[length:6px_6px]"
                    : ""
                }`}
                style={
                  activeFill === "transparent"
                    ? undefined
                    : { backgroundColor: activeFill }
                }
              />
              <span>Fill</span>
            </button>
          )}

          {/* Stroke Width Presets */}
          {showStrokeWidth && (
            <div
              className={`flex items-center gap-0.5 p-0.5 rounded-xl ${wellCls}`}
              title="Stroke Width"
            >
              {[1.5, 2.5, 4, 6.5].map((w) => (
                <button
                  key={w}
                  type="button"
                  title={`Width ${w}`}
                  onClick={() => {
                    updateToolOptions({ strokeWidth: w });
                    applyToSelected((el) => ({ ...el, strokeWidth: w }));
                  }}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                    activeWidth === w
                      ? "bg-[#0F5C3A] text-white shadow-xs"
                      : isDark
                        ? "hover:bg-slate-800 text-slate-300"
                        : "hover:bg-white text-slate-700"
                  }`}
                >
                  <span
                    className="rounded-full bg-current"
                    style={{ width: 14, height: Math.max(1.5, w * 0.85) }}
                  />
                </button>
              ))}
            </div>
          )}

          {/* Line Dash & Precision/Sketch & Measure */}
          {showLineDash && (
            <div className={`flex items-center gap-0.5 p-0.5 rounded-xl ${wellCls}`}>
              {(["solid", "dashed", "dotted"] as StrokeDash[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  title={d}
                  onClick={() => {
                    updateToolOptions({ strokeDash: d });
                    applyToSelected((el) =>
                      el.type === "shape" || el.type === "line"
                        ? { ...el, strokeDash: d }
                        : el
                    );
                  }}
                  className={segBtnCls(activeDash === d)}
                >
                  {d === "solid" ? "Solid" : d === "dashed" ? "Dash" : "Dot"}
                </button>
              ))}
            </div>
          )}

          {showGeometryStyle && (
            <div className={`flex items-center gap-0.5 p-0.5 rounded-xl ${wellCls}`}>
              {(["precision", "sketch"] as RenderStyle[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    updateToolOptions({ renderStyle: st });
                    applyToSelected((el) => ({ ...el, renderStyle: st }));
                  }}
                  className={segBtnCls(activeRenderStyle === st)}
                >
                  {st === "precision" ? "Crisp" : "Sketch"}
                </button>
              ))}
            </div>
          )}

          {showMeasurementsToggle && (
            <button
              type="button"
              onClick={() => {
                const next = !activeAnnotations;
                updateToolOptions({ showAnnotations: next });
                applyToSelected((el) =>
                  el.type === "shape" ? { ...el, showAnnotations: next } : el
                );
              }}
              className={`px-2 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                activeAnnotations
                  ? "bg-amber-500/18 border-amber-500/50 text-amber-600"
                  : isDark
                    ? "border-slate-700 hover:bg-slate-800"
                    : "border-slate-200 hover:bg-white"
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>Measure</span>
            </button>
          )}

          {selectedShape2D && shape2DSpec && (
            <button
              type="button"
              onClick={() => {
                setDetailsDrawerOpen((v) => !v);
                setColorDrawerOpen(false);
              }}
              className={`px-2.5 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                detailsDrawerOpen
                  ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                  : isDark
                    ? "border-slate-700 hover:bg-slate-800"
                    : "border-slate-200 bg-white/75 hover:bg-white"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Dimensions</span>
            </button>
          )}

          {/* Line / Arrow Endpoint & Length */}
          {isLineSelected && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  applyToSelected((el) => {
                    if (el.type !== "line") return el;
                    const cycle: Record<"none" | "arrow" | "dot", "none" | "arrow" | "dot"> = {
                      none: "arrow",
                      arrow: "dot",
                      dot: "none",
                    };
                    return { ...el, endMarker: cycle[el.endMarker] };
                  })
                }
                className={`px-2 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-medium ${
                  isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-200 hover:bg-white"
                }`}
              >
                <MoveRight className="w-3.5 h-3.5" />
                <span>End: {activeEndMarker}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  applyToSelected((el) => {
                    if (el.type !== "line") return el;
                    const cycle: Record<"none" | "arrow" | "dot", "none" | "arrow" | "dot"> = {
                      none: "dot",
                      dot: "arrow",
                      arrow: "none",
                    };
                    return { ...el, startMarker: cycle[el.startMarker] };
                  })
                }
                className={`px-2 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-medium ${
                  isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-200 hover:bg-white"
                }`}
              >
                <MoveHorizontal className="w-3.5 h-3.5" />
                <span>Start: {activeStartMarker}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  applyToSelected((el) =>
                    el.type === "line" ? { ...el, showLength: !el.showLength } : el
                  )
                }
                className={`px-2 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-semibold ${
                  activeShowLength
                    ? "bg-[#E6F4ED] border-[#0F5C3A]/40 text-[#0F5C3A]"
                    : isDark
                      ? "border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 hover:bg-white"
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Length</span>
              </button>
            </div>
          )}

          {/* Contextual Text & LaTeX Formatting Strip (preserves live textarea focus!) */}
          {isTextOrLatex && (
            <div onMouseDown={keepTextFocus} className="flex flex-wrap items-center gap-1.5">
              <div className={`flex items-center gap-0.5 p-0.5 rounded-xl ${wellCls}`}>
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
                    className={segBtnCls(Math.round(activeFontSize) === sz)}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              {(activeTool === "text" ||
                selectedElements.some((el) => el.type === "text")) && (
                <>
                  <div className={`flex items-center gap-0.5 p-0.5 rounded-xl ${wellCls}`}>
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
                        className={segBtnCls(activeFontFamily === f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className={`flex items-center gap-0.5 p-0.5 rounded-xl ${wellCls}`}>
                    {(
                      [
                        { id: "left", icon: <AlignLeft className="w-3.5 h-3.5" /> },
                        { id: "center", icon: <AlignCenter className="w-3.5 h-3.5" /> },
                        { id: "right", icon: <AlignRight className="w-3.5 h-3.5" /> },
                      ] as const
                    ).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        title={`Align ${a.id}`}
                        onClick={() =>
                          applyToSelected((el) =>
                            el.type === "text" ? { ...el, textAlign: a.id } : el
                          )
                        }
                        className={segBtnCls(activeTextAlign === a.id)}
                      >
                        {a.icon}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {firstEditableTextOrLatex && (
                <button
                  type="button"
                  onClick={() => setEditingElementId(firstEditableTextOrLatex.id)}
                  className="px-2 py-1 rounded-xl bg-[#E6F4ED] text-[#0F5C3A] hover:bg-emerald-200/80 text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              )}
            </div>
          )}

          {/* Contextual 3D Models Bar */}
          {isModel3DMode && (
            <div className="flex flex-wrap items-center gap-1.5">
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
                className={`px-2 py-1 rounded-xl border text-[11px] font-semibold outline-none ${
                  isDark
                    ? "border-slate-700 bg-slate-800 text-slate-100"
                    : "border-slate-200 bg-white text-slate-800"
                }`}
              >
                {SOLID_CATALOG.map((s) => (
                  <option key={s.kind} value={s.kind}>
                    {s.label}
                  </option>
                ))}
              </select>

              {selectedModel3D && model3dMetrics && (
                <>
                  <div className={`flex items-center gap-0.5 p-0.5 rounded-xl ${wellCls}`}>
                    {(
                      [
                        { mode: "solid" as const, label: "Solid", icon: <Box className="w-3 h-3" /> },
                        { mode: "xray" as const, label: "X-Ray", icon: <Eye className="w-3 h-3" /> },
                        { mode: "wireframe" as const, label: "Wire", icon: <Square className="w-3 h-3" /> },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.mode}
                        type="button"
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
                        className={segBtnCls(activeSurfaceMode === item.mode)}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className={`flex items-center gap-0.5 p-0.5 rounded-xl ${wellCls}`}>
                    <button
                      type="button"
                      onClick={() =>
                        applyToSelected((el) =>
                          el.type === "model3d"
                            ? { ...el, yaw: Math.PI / 5, pitch: 0.42, autoRotate: false }
                            : el
                        )
                      }
                      className={segBtnCls(false)}
                    >
                      Iso
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyToSelected((el) =>
                          el.type === "model3d"
                            ? { ...el, yaw: 0, pitch: 0, autoRotate: false }
                            : el
                        )
                      }
                      className={segBtnCls(false)}
                    >
                      Front
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyToSelected((el) =>
                          el.type === "model3d"
                            ? { ...el, yaw: 0, pitch: Math.PI / 2 - 0.05, autoRotate: false }
                            : el
                        )
                      }
                      className={segBtnCls(false)}
                    >
                      <Compass className="w-3 h-3" /> Top
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyToSelected(
                          (el) =>
                            el.type === "model3d"
                              ? { ...el, autoRotate: !el.autoRotate }
                              : el,
                          false
                        )
                      }
                      className={segBtnCls(selectedModel3D.autoRotate)}
                    >
                      {selectedModel3D.autoRotate ? (
                        <Pause className="w-3 h-3" />
                      ) : (
                        <Play className="w-3 h-3" />
                      )}
                      <span>{selectedModel3D.autoRotate ? "Stop" : "Spin"}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      applyToSelected((el) =>
                        el.type === "model3d"
                          ? { ...el, showMeasurements: !el.showMeasurements }
                          : el
                      )
                    }
                    className={`px-2 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-semibold ${
                      selectedModel3D.showMeasurements
                        ? "bg-amber-500/18 border-amber-500/50 text-amber-600"
                        : isDark
                          ? "border-slate-700 hover:bg-slate-800"
                          : "border-slate-200 hover:bg-white"
                    }`}
                  >
                    <Ruler className="w-3 h-3" />
                    <span>Measures</span>
                  </button>

                  {model3dMetrics.supportsRightTriangle && (
                    <button
                      type="button"
                      onClick={() =>
                        applyToSelected((el) =>
                          el.type === "model3d"
                            ? { ...el, showRightTriangle: el.showRightTriangle === false }
                            : el
                        )
                      }
                      className={`px-2 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-semibold ${
                        selectedModel3D.showRightTriangle !== false
                          ? "bg-[#E6F4ED] border-[#0F5C3A]/40 text-[#0F5C3A]"
                          : isDark
                            ? "border-slate-700 hover:bg-slate-800"
                            : "border-slate-200 hover:bg-white"
                      }`}
                    >
                      <TriangleRight className="w-3 h-3" />
                      <span>r-h-l</span>
                    </button>
                  )}

                  {model3dMetrics.supportsUnfold && (
                    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-xl ${wellCls}`}>
                      <span className="text-[10px] font-semibold text-[#0F5C3A]">
                        Net {Math.round(selectedModel3D.unfold * 100)}%
                      </span>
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
                        className="w-16 sm:w-20 accent-[#0F5C3A] cursor-pointer touch-none"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setDetailsDrawerOpen((v) => !v);
                      setColorDrawerOpen(false);
                    }}
                    className={`px-2.5 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-semibold ${
                      detailsDrawerOpen
                        ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                        : isDark
                          ? "border-slate-700 hover:bg-slate-800"
                          : "border-slate-200 bg-white/80 hover:bg-white"
                    }`}
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>3D Studio</span>
                  </button>
                </>
              )}
            </div>
          )}

          {/* Contextual Image / PDF Selection Controls */}
          {isImageOnly && firstImageEl && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-mono-code opacity-65 px-1">
                {firstImageEl.isPdfPage ? (
                  <FileText className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <ImageIcon className="w-3.5 h-3.5 text-blue-500" />
                )}
                {Math.round(firstImageEl.width)}×{Math.round(firstImageEl.height)}
              </span>

              <div className={`flex items-center gap-1.5 px-2 py-1 rounded-xl ${wellCls}`}>
                <span className="text-[10px] font-semibold opacity-75">
                  {Math.round(firstImageEl.opacity * 100)}%
                </span>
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
                  className="w-16 accent-[#0F5C3A] cursor-pointer touch-none"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  applyToSelected((el) => ({ ...el, locked: !el.locked }))
                }
                className={`px-2 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-semibold ${
                  firstImageEl.locked
                    ? "bg-amber-500/18 border-amber-500/50 text-amber-600"
                    : isDark
                      ? "border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 hover:bg-white"
                }`}
              >
                {firstImageEl.locked ? (
                  <Lock className="w-3 h-3" />
                ) : (
                  <Unlock className="w-3 h-3" />
                )}
                <span>{firstImageEl.locked ? "Locked" : "Lock"}</span>
              </button>

              {!firstImageEl.isFillRegion && (
                <button
                  type="button"
                  title="Restore natural image aspect ratio"
                  onClick={() =>
                    applyToSelected((el) => {
                      if (el.type !== "image" || !el.naturalWidth || !el.naturalHeight) {
                        return el;
                      }
                      const ratio = el.naturalHeight / el.naturalWidth;
                      return {
                        ...el,
                        height: Math.max(24, Math.round(el.width * ratio)),
                      };
                    })
                  }
                  className={`px-2 py-1 rounded-xl border inline-flex items-center gap-1 text-[11px] font-semibold ${
                    isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-200 hover:bg-white"
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Fit</span>
                </button>
              )}
            </div>
          )}

          {/* Line width spacer removal fallback if none */}
          {activeTool === "line" && !isLineSelected && (
            <span className="hidden" aria-hidden="true">
              <Minus />
            </span>
          )}

          {/* Selected Element Actions (Duplicate, Front, Back, Delete) */}
          {selectedIds.length > 0 && (
            <div className={`flex items-center gap-0.5 pl-1 border-l ${isDark ? "border-slate-700" : "border-slate-200/80"}`}>
              <button
                type="button"
                title="Duplicate (Ctrl+D)"
                onClick={duplicateSelected}
                className={`group p-1.5 rounded-xl transition-colors ${
                  isDark ? "hover:bg-slate-800" : "hover:bg-white"
                }`}
              >
                <Copy3DIcon className="w-4 h-4" />
              </button>
              {selectedIds.length === 1 && (
                <>
                  <button
                    type="button"
                    title="Bring to Front"
                    onClick={() => bringToFront(selectedIds[0])}
                    className={`p-1.5 rounded-xl transition-colors ${
                      isDark ? "hover:bg-slate-800" : "hover:bg-white"
                    }`}
                  >
                    <ArrowUpToLine className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Send to Back"
                    onClick={() => sendToBack(selectedIds[0])}
                    className={`p-1.5 rounded-xl transition-colors ${
                      isDark ? "hover:bg-slate-800" : "hover:bg-white"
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
                className="group p-1.5 rounded-xl text-red-500 hover:bg-red-500/15 transition-colors"
              >
                <Trash3DIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Collapse Helper Bar */}
          <button
            type="button"
            onClick={() => {
              setInspectorOpen(false);
              setDetailsDrawerOpen(false);
              setColorDrawerOpen(false);
            }}
            title="Minimize Helper Bar"
            className={`p-1.5 rounded-xl transition-colors ${
              isDark ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-100 text-slate-500"
            }`}
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </aside>
      </div>
    </>
  );
};
