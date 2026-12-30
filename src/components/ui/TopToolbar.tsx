"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from "lucide-react";
import {
  exportBoardAsJson,
  exportBoardAsPdf,
  exportBoardAsPng,
  exportBoardAsSvg,
} from "@/engine/exporter";
import { screenToWorld } from "@/engine/geometry";
import { createModel3DElement, SOLID_CATALOG } from "@/engine/math3d/solid3dEngine";
import { syncModel3DBounds } from "@/engine/math3d/threeRenderer";
import {
  resolveThemePalette,
  ShapeKind,
  Solid3DKind,
  ToolType,
} from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";
import {
  ArrowToolIcon,
  Cube3DToolIcon,
  EraserToolIcon,
  Export3DIcon,
  FillBucketToolIcon,
  Folder3DIcon,
  HighlighterToolIcon,
  LaserToolIcon,
  LineToolIcon,
  NewSlide3DIcon,
  PanToolIcon,
  Pdf3DIcon,
  PenToolIcon,
  Play3DIcon,
  SelectToolIcon,
  ShapesToolIcon,
  Slides3DIcon,
  TextToolIcon,
} from "./TactileIcons";

const SHAPE_GROUPS: {
  label: string;
  items: { kind: ShapeKind; name: string }[];
}[] = [
  {
    label: "Basic",
    items: [
      { kind: "circle", name: "Circle" },
      { kind: "ellipse", name: "Ellipse" },
      { kind: "square", name: "Square" },
      { kind: "rectangle", name: "Rectangle" },
      { kind: "diamond", name: "Rhombus / Diamond" },
      { kind: "parallelogram", name: "Parallelogram" },
      { kind: "trapezoid", name: "Trapezoid" },
      { kind: "hexagon", name: "Regular Hexagon" },
    ],
  },
  {
    label: "Triangles & Proofs",
    items: [
      { kind: "right-triangle", name: "Right Triangle (90°)" },
      { kind: "isosceles-triangle", name: "Isosceles Triangle" },
      { kind: "equilateral-triangle", name: "Equilateral Triangle" },
      { kind: "triangle", name: "Triangle" },
    ],
  },
  {
    label: "Coordinate & Number",
    items: [
      { kind: "axes-2d", name: "2D Axes (X/Y)" },
      { kind: "number-line", name: "Number Line" },
    ],
  },
  {
    label: "2D Wireframes",
    items: [
      { kind: "cube", name: "Cube Wireframe" },
      { kind: "cylinder", name: "Cylinder Wireframe" },
      { kind: "cone", name: "Cone Wireframe" },
      { kind: "sphere", name: "Sphere Wireframe" },
    ],
  },
];

interface TopToolbarProps {
  onOpenBoards: () => void;
  onOpenPdfImport: () => void;
  renderBottomDockOnly?: boolean;
  renderTopHeaderOnly?: boolean;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  onOpenBoards,
  onOpenPdfImport,
  renderBottomDockOnly = false,
  renderTopHeaderOnly = false,
}) => {
  const {
    doc,
    activeTool,
    toolOptions,
    presentMode,
    setActiveTool,
    updateToolOptions,
    setTitle,
    addElement,
    setSelectedIds,
    enterPresentMode,
    slidesSidebarOpen,
    setSlidesSidebarOpen,
    inspectorOpen,
    setInspectorOpen,
    switchToPage,
    addBlankPage,
  } = useBoardStore();

  const [shapesMenuOpen, setShapesMenuOpen] = useState(false);
  const [models3dMenuOpen, setModels3dMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [menuPos, setMenuPos] = useState<{ left: number; bottom: number }>({
    left: 16,
    bottom: 84,
  });
  const shapesRef = useRef<HTMLDivElement>(null);
  const models3dRef = useRef<HTMLDivElement>(null);
  const shapesPopRef = useRef<HTMLDivElement>(null);
  const models3dPopRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const anchor = shapesMenuOpen
      ? shapesRef.current
      : models3dMenuOpen
        ? models3dRef.current
        : null;
    if (!anchor || typeof window === "undefined") return;
    const sync = () => {
      const r = anchor.getBoundingClientRect();
      const popW = Math.min(288, window.innerWidth - 20);
      const left = Math.max(
        10,
        Math.min(window.innerWidth - popW - 10, r.left + r.width / 2 - popW / 2)
      );
      const bottom = Math.max(12, window.innerHeight - r.top + 12);
      setMenuPos({ left, bottom });
    };
    sync();
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", sync, true);
    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", sync, true);
    };
  }, [shapesMenuOpen, models3dMenuOpen]);

  useEffect(() => {
    if (!shapesMenuOpen && !models3dMenuOpen && !exportMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        shapesRef.current &&
        !shapesRef.current.contains(target) &&
        (!shapesPopRef.current || !shapesPopRef.current.contains(target))
      ) {
        setShapesMenuOpen(false);
      }
      if (
        models3dRef.current &&
        !models3dRef.current.contains(target) &&
        (!models3dPopRef.current || !models3dPopRef.current.contains(target))
      ) {
        setModels3dMenuOpen(false);
      }
      if (exportRef.current && !exportRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShapesMenuOpen(false);
        setModels3dMenuOpen(false);
        setExportMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [shapesMenuOpen, models3dMenuOpen, exportMenuOpen]);

  if (presentMode) return null;

  const isDark = resolveThemePalette(doc.settings).isDark;
  const pageCount = doc.pages.length;
  const activePageIdx = Math.max(
    0,
    doc.pages.findIndex((p) => p.id === doc.activePageId)
  );

  const insert3DModelAtCenter = (kind: Solid3DKind) => {
    const center = screenToWorld(
      { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      doc.viewport
    );
    const modelEl = syncModel3DBounds(
      createModel3DElement(kind, center.x, center.y, toolOptions.strokeColor)
    );
    addElement(modelEl, true);
    setSelectedIds([modelEl.id]);
    updateToolOptions({ solidKind: kind });
    setActiveTool("select");
    setModels3dMenuOpen(false);
  };

  const surfaceCls = isDark
    ? "studio-glass-dark border"
    : "studio-glass-light border";
  const wellCls = isDark ? "studio-well-dark" : "studio-well-light";

  const hasToolHelper = (tool: ToolType) =>
    tool === "pen" ||
    tool === "highlighter" ||
    tool === "fill" ||
    tool === "line" ||
    tool === "arrow" ||
    tool === "shape" ||
    tool === "text" ||
    tool === "model3d";

  const handleDockToolClick = (tool: ToolType) => {
    setShapesMenuOpen(false);
    setModels3dMenuOpen(false);
    if (activeTool === tool && hasToolHelper(tool)) {
      setInspectorOpen(!inspectorOpen);
      return;
    }
    setActiveTool(tool);
  };

  const dockBtnCls = (active: boolean, accent = "emerald") =>
    `group relative w-9 h-9 xl:w-10 xl:h-10 rounded-xl transition-all duration-150 flex items-center justify-center touch-manipulation active:scale-95 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500/75 ${
      active
        ? accent === "red"
          ? isDark
            ? "bg-gradient-to-b from-red-900/75 to-red-950/90 border-[1.5px] border-red-400/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_3px_10px_-2px_rgba(239,68,68,0.4)]"
            : "bg-gradient-to-b from-red-50 to-rose-100/95 border-[1.5px] border-red-500/80 shadow-[inset_0_1px_0_#ffffff,0_3px_10px_-2px_rgba(239,68,68,0.24)]"
          : isDark
            ? "bg-gradient-to-b from-emerald-800/80 to-emerald-950/95 border-[1.5px] border-emerald-400/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_3px_10px_-2px_rgba(16,185,129,0.36)]"
            : "bg-gradient-to-b from-emerald-50 to-emerald-100/95 border-[1.5px] border-emerald-600/75 shadow-[inset_0_1px_0_#ffffff,0_3px_10px_-2px_rgba(16,185,129,0.22)]"
        : isDark
          ? "border border-transparent hover:bg-slate-800/85 text-slate-300"
          : "border border-transparent hover:bg-slate-100/90 text-slate-700"
    }`;

  const primaryTools: {
    id: ToolType;
    label: string;
    shortcut: string;
    renderIcon: (active: boolean) => React.ReactNode;
    accent?: string;
  }[] = [
    {
      id: "select",
      label: "Select",
      shortcut: "V",
      renderIcon: (a) => <SelectToolIcon active={a} />,
    },
    {
      id: "pan",
      label: "Pan",
      shortcut: "H",
      renderIcon: (a) => <PanToolIcon active={a} />,
    },
    {
      id: "pen",
      label: "Pen",
      shortcut: "P",
      renderIcon: (a) => (
        <PenToolIcon active={a} color={toolOptions.strokeColor} />
      ),
    },
    {
      id: "highlighter",
      label: "Highlighter",
      shortcut: "",
      renderIcon: (a) => (
        <HighlighterToolIcon active={a} color="#eab308" />
      ),
    },
    {
      id: "eraser",
      label: "Eraser",
      shortcut: "E",
      renderIcon: (a) => <EraserToolIcon active={a} />,
    },
    {
      id: "fill",
      label: "Fill Bucket",
      shortcut: "B",
      renderIcon: (a) => (
        <FillBucketToolIcon active={a} color={toolOptions.bucketColor} />
      ),
    },
    {
      id: "line",
      label: "Line",
      shortcut: "L",
      renderIcon: (a) => <LineToolIcon active={a} />,
    },
    {
      id: "arrow",
      label: "Arrow",
      shortcut: "A",
      renderIcon: (a) => <ArrowToolIcon active={a} />,
    },
  ];

  return (
    <>
      {!renderBottomDockOnly && (
      <header className="pointer-events-none fixed top-2 sm:top-3 inset-x-2 sm:inset-x-3 z-30 flex items-center justify-between gap-1.5">
        <div
          className={`pointer-events-auto flex items-center gap-1 px-1.5 py-1 rounded-2xl border backdrop-blur-xl min-w-0 ${surfaceCls}`}
        >
          <button
            type="button"
            onClick={onOpenBoards}
            title="Saved Boards & Templates"
            className={`group p-1 rounded-xl transition-all hover:scale-105 active:scale-95 shrink-0 ${
              isDark
                ? "bg-emerald-950/90 ring-1 ring-emerald-700/60 hover:bg-emerald-900"
                : "bg-gradient-to-b from-emerald-50 to-emerald-100/90 ring-1 ring-[#0F5C3A]/25 hover:ring-[#0F5C3A]/50 shadow-xs"
            }`}
          >
            <Folder3DIcon className="w-6 h-6" />
          </button>
          <input
            type="text"
            value={doc.title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Board title"
            className={`hidden min-[440px]:block w-16 sm:w-28 md:w-40 bg-transparent text-xs font-semibold outline-none px-1.5 py-1 rounded-lg border border-transparent focus:border-[#0F5C3A]/40 ${
              isDark ? "text-slate-100" : "text-slate-800"
            }`}
          />
          <div className={`flex items-center gap-0.5 p-0.5 rounded-xl ${wellCls}`}>
            {pageCount > 1 && (
              <button
                type="button"
                disabled={activePageIdx <= 0}
                onClick={() => switchToPage(doc.pages[activePageIdx - 1].id)}
                title="Previous Slide"
                className={`p-1 rounded-lg disabled:opacity-30 transition-colors ${
                  isDark
                    ? "hover:bg-slate-800 text-slate-300"
                    : "hover:bg-white text-slate-600"
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSlidesSidebarOpen(!slidesSidebarOpen)}
              title="Toggle Slides Sidebar"
              className={`group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all ${
                slidesSidebarOpen
                  ? "bg-[#0F5C3A] text-white shadow-sm"
                  : isDark
                    ? "text-emerald-300 hover:bg-emerald-950/70"
                    : "text-[#0F5C3A] hover:bg-white"
              }`}
            >
              <Slides3DIcon className="w-4 h-4" />
              <span>
                {pageCount > 1 ? `${activePageIdx + 1}/${pageCount}` : `Slides (${pageCount})`}
              </span>
            </button>
            {pageCount > 1 && (
              <button
                type="button"
                disabled={activePageIdx >= pageCount - 1}
                onClick={() => switchToPage(doc.pages[activePageIdx + 1].id)}
                title="Next Slide"
                className={`p-1 rounded-lg disabled:opacity-30 transition-colors ${
                  isDark
                    ? "hover:bg-slate-800 text-slate-300"
                    : "hover:bg-white text-slate-600"
                }`}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div
          className={`pointer-events-auto relative flex items-center gap-1 px-1.5 py-1 rounded-2xl border backdrop-blur-xl shrink-0 ${surfaceCls}`}
        >
          <button
            type="button"
            onClick={onOpenPdfImport}
            title="Import PDF Worksheet or Slides"
            className={`group inline-flex items-center gap-1.5 px-2 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all active:scale-95 ${
              isDark
                ? "hover:bg-slate-800 text-slate-200"
                : "hover:bg-slate-100/90 text-slate-700"
            }`}
          >
            <Pdf3DIcon className="w-5 h-5" />
            <span className="hidden md:inline">PDF</span>
          </button>

          <button
            type="button"
            onClick={() => addBlankPage()}
            title="Add New Blank Slide"
            className={`group inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all active:scale-95 ${
              isDark
                ? "hover:bg-slate-800 text-slate-200"
                : "hover:bg-slate-100/90 text-slate-700"
            }`}
          >
            <NewSlide3DIcon className="w-5 h-5" />
            <span className="hidden lg:inline">Slide</span>
          </button>

          <button
            type="button"
            disabled={pageCount === 0}
            onClick={() =>
              enterPresentMode(window.innerWidth, window.innerHeight)
            }
            title={`Present ${pageCount} Slide(s)`}
            className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gradient-to-b from-[#137249] to-[#0B472C] hover:from-[#168253] hover:to-[#0F5C3A] disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap transition-all shadow-[0_6px_14px_-3px_rgba(15,92,58,0.45),inset_0_1px_0_rgba(255,255,255,0.22)] active:scale-95"
          >
            <Play3DIcon className="w-4 h-4" />
            <span className="hidden sm:inline">{pageCount}</span>
          </button>

          <div className="relative" ref={exportRef}>
            <button
              type="button"
              disabled={exporting}
              onClick={() => setExportMenuOpen((o) => !o)}
              title="Export Lesson"
              className={`group p-1 rounded-xl transition-all active:scale-95 disabled:opacity-50 ${
                isDark ? "hover:bg-slate-800" : "hover:bg-slate-100/90"
              }`}
            >
              <Export3DIcon className="w-5 h-5" />
            </button>

            {exportMenuOpen && (
              <div
                className={`absolute right-0 top-full mt-2 w-52 rounded-2xl border p-1.5 shadow-2xl backdrop-blur-md z-50 text-xs ${surfaceCls}`}
              >
                <button
                  type="button"
                  onClick={async () => {
                    setExportMenuOpen(false);
                    setExporting(true);
                    try {
                      await exportBoardAsPdf(doc);
                    } finally {
                      setExporting(false);
                    }
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl font-medium ${
                    isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
                  }`}
                >
                  Export Annotated PDF
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setExportMenuOpen(false);
                    setExporting(true);
                    try {
                      await exportBoardAsPng(doc);
                    } finally {
                      setExporting(false);
                    }
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl font-medium ${
                    isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
                  }`}
                >
                  Export High-DPI PNG
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setExportMenuOpen(false);
                    setExporting(true);
                    try {
                      await exportBoardAsSvg(doc);
                    } finally {
                      setExporting(false);
                    }
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl font-medium ${
                    isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
                  }`}
                >
                  Export Vector SVG
                </button>
                <div
                  className={`my-1 h-px ${
                    isDark ? "bg-slate-700" : "bg-slate-200"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    exportBoardAsJson(doc);
                    setExportMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl font-medium ${
                    isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
                  }`}
                >
                  Save Project (.axiomboard.json)
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      )}

      {!renderTopHeaderOnly && (
      <nav
        aria-label="Primary Board Toolbar"
        className={`pointer-events-auto relative flex flex-nowrap justify-start min-[560px]:justify-center items-center overflow-x-auto sm:overflow-visible no-scrollbar gap-1 xl:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-[20px] border backdrop-blur-xl max-w-full ${surfaceCls}`}
      >
        {primaryTools.map((t) => {
          const isActive = activeTool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              title={`${t.label}${t.shortcut ? ` (${t.shortcut})` : ""}`}
              onClick={() => handleDockToolClick(t.id)}
              className={dockBtnCls(isActive, t.accent)}
            >
              {t.renderIcon(isActive)}
              {isActive && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-[3px] w-3 h-[2.5px] rounded-full ${
                    t.accent === "red"
                      ? "bg-red-500"
                      : isDark
                        ? "bg-emerald-400"
                        : "bg-emerald-600"
                  }`}
                />
              )}
            </button>
          );
        })}

        {/* Shapes & 2D Geometry Dropdown (opens upward) */}
        <div className="relative shrink-0" ref={shapesRef}>
          <button
            type="button"
            title="Shapes & Math Geometry"
            onClick={() => {
              setActiveTool("shape");
              setShapesMenuOpen((o) => !o);
              setModels3dMenuOpen(false);
            }}
            className={`${dockBtnCls(activeTool === "shape")} w-11 sm:w-12 gap-0.5`}
          >
            <ShapesToolIcon active={activeTool === "shape"} />
            <ChevronUp className="w-3 h-3 opacity-65" />
            {activeTool === "shape" && (
              <span
                aria-hidden="true"
                className={`absolute bottom-[3px] w-3.5 h-[2.5px] rounded-full ${
                  isDark ? "bg-emerald-400" : "bg-emerald-600"
                }`}
              />
            )}
          </button>

          {shapesMenuOpen &&
            typeof document !== "undefined" &&
            createPortal(
              <div
                ref={shapesPopRef}
                style={{
                  left: menuPos.left,
                  bottom: menuPos.bottom,
                  width: "min(288px, calc(100vw - 20px))",
                }}
                className={`fixed max-h-[58dvh] overflow-y-auto rounded-2xl border p-3 shadow-2xl backdrop-blur-md z-[100] ${surfaceCls}`}
              >
                <div className="space-y-2.5">
                  {SHAPE_GROUPS.map((group) => (
                    <div key={group.label}>
                      <div className="text-[10px] font-semibold uppercase tracking-wider opacity-55 mb-1">
                        {group.label}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {group.items.map((item) => {
                          const selected =
                            activeTool === "shape" &&
                            toolOptions.shapeKind === item.kind;
                          return (
                            <button
                              key={item.kind}
                              type="button"
                              onClick={() => {
                                updateToolOptions({ shapeKind: item.kind });
                                setActiveTool("shape");
                                setShapesMenuOpen(false);
                              }}
                              className={`text-left px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                selected
                                  ? "bg-[#0F5C3A] text-white"
                                  : isDark
                                    ? "hover:bg-slate-800 text-slate-200"
                                    : "hover:bg-slate-100 text-slate-700"
                              }`}
                            >
                              {item.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>,
              document.body
            )}
        </div>

        <div
          className={`w-px h-6 mx-0.5 shrink-0 ${
            isDark ? "bg-slate-700" : "bg-slate-200"
          }`}
        />

        <button
          type="button"
          title="Text Note (T)"
          onClick={() => handleDockToolClick("text")}
          className={dockBtnCls(activeTool === "text")}
        >
          <TextToolIcon active={activeTool === "text"} />
          {activeTool === "text" && (
            <span
              aria-hidden="true"
              className={`absolute bottom-[3px] w-3 h-[2.5px] rounded-full ${
                isDark ? "bg-emerald-400" : "bg-emerald-600"
              }`}
            />
          )}
        </button>

        {/* Interactive 3D Models Dropdown (opens upward) */}
        <div className="relative shrink-0" ref={models3dRef}>
          <button
            type="button"
            title="Interactive 3D Models (Orbit, Unfold 2D Net)"
            onClick={() => {
              setModels3dMenuOpen((o) => !o);
              setShapesMenuOpen(false);
            }}
            className={`${dockBtnCls(
              activeTool === "model3d" || models3dMenuOpen
            )} w-11 sm:w-12 gap-0.5`}
          >
            <Cube3DToolIcon
              active={activeTool === "model3d" || models3dMenuOpen}
            />
            <ChevronUp className="w-3 h-3 opacity-65" />
            {(activeTool === "model3d" || models3dMenuOpen) && (
              <span
                aria-hidden="true"
                className={`absolute bottom-[3px] w-3.5 h-[2.5px] rounded-full ${
                  isDark ? "bg-emerald-400" : "bg-emerald-600"
                }`}
              />
            )}
          </button>

          {models3dMenuOpen &&
            typeof document !== "undefined" &&
            createPortal(
              <div
                ref={models3dPopRef}
                style={{
                  left: menuPos.left,
                  bottom: menuPos.bottom,
                  width: "min(288px, calc(100vw - 20px))",
                }}
                className={`fixed max-h-[58dvh] overflow-y-auto rounded-2xl border p-3 shadow-2xl backdrop-blur-md z-[100] ${surfaceCls}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-[#0F5C3A]">
                    3D Math Models (Three.js)
                  </span>
                  <span className="text-[10px] opacity-60">Orbit · 2D Net · Measures</span>
                </div>
                {(["Polyhedra", "Curved Solids"] as const).map((cat) => (
                  <div key={cat} className="mb-2 last:mb-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-55 mb-1">
                      {cat}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {SOLID_CATALOG.filter((s) => s.category === cat).map((s) => (
                        <button
                          key={s.kind}
                          type="button"
                          onClick={() => insert3DModelAtCenter(s.kind)}
                          className={`text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            isDark
                              ? "hover:bg-slate-800 text-slate-200"
                              : "hover:bg-[#E6F4ED] hover:text-[#0F5C3A] text-slate-700"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>,
              document.body
            )}
        </div>

        <div
          className={`w-px h-6 mx-0.5 shrink-0 ${
            isDark ? "bg-slate-700" : "bg-slate-200"
          }`}
        />

        <button
          type="button"
          title="Laser Pointer (Z)"
          onClick={() => handleDockToolClick("laser")}
          className={dockBtnCls(activeTool === "laser", "red")}
        >
          <LaserToolIcon active={activeTool === "laser"} />
          {activeTool === "laser" && (
            <span
              aria-hidden="true"
              className="absolute bottom-[3px] w-3 h-[2.5px] rounded-full bg-red-500"
            />
          )}
        </button>
      </nav>
      )}
    </>
  );
};
