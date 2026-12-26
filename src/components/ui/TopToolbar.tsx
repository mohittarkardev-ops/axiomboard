"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileText,
  FolderOpen,
  Layers,
  Play,
  Plus,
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
  FillBucketToolIcon,
  HighlighterToolIcon,
  LaserToolIcon,
  LineToolIcon,
  PanToolIcon,
  PenToolIcon,
  SelectToolIcon,
  ShapesToolIcon,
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
    switchToPage,
    addBlankPage,
  } = useBoardStore();

  const [shapesMenuOpen, setShapesMenuOpen] = useState(false);
  const [models3dMenuOpen, setModels3dMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const shapesRef = useRef<HTMLDivElement>(null);
  const models3dRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shapesMenuOpen && !models3dMenuOpen && !exportMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (shapesRef.current && !shapesRef.current.contains(e.target as Node)) {
        setShapesMenuOpen(false);
      }
      if (
        models3dRef.current &&
        !models3dRef.current.contains(e.target as Node)
      ) {
        setModels3dMenuOpen(false);
      }
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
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
    ? "bg-slate-900/94 border-slate-700/80 text-slate-100 shadow-[0_10px_32px_-6px_rgba(0,0,0,0.55)]"
    : "bg-white/96 border-slate-200/90 text-slate-800 shadow-[0_10px_30px_-6px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.85)]";

  const dockBtnCls = (active: boolean, accent = "emerald") =>
    `group relative w-7 h-7 sm:w-8 sm:h-8 xl:w-9 xl:h-9 rounded-xl transition-all duration-150 flex items-center justify-center touch-manipulation ${
      active
        ? accent === "red"
          ? "bg-red-500/15 text-red-600 ring-1 ring-red-500/40 -translate-y-0.5 shadow-sm"
          : "bg-[#0F5C3A] text-white -translate-y-0.5 shadow-[0_6px_14px_-3px_rgba(15,92,58,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]"
        : isDark
          ? "hover:bg-slate-800 hover:-translate-y-0.5 text-slate-300"
          : "hover:bg-slate-100/90 hover:-translate-y-0.5 text-slate-700"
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
          className={`pointer-events-auto flex items-center gap-0.5 sm:gap-1 px-1 sm:px-1.5 py-1 rounded-2xl border backdrop-blur-md min-w-0 ${surfaceCls}`}
        >
          <button
            type="button"
            onClick={onOpenBoards}
            title="Saved Boards & Templates"
            className="p-1.5 rounded-xl bg-[#0F5C3A] hover:bg-[#0B472C] text-white transition-colors shadow-xs shrink-0"
          >
            <FolderOpen className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={doc.title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Board title"
            className={`hidden min-[440px]:block w-16 sm:w-28 md:w-36 bg-transparent text-xs font-semibold outline-none px-1.5 py-1 rounded-lg border border-transparent focus:border-[#0F5C3A]/40 ${
              isDark ? "text-slate-100" : "text-slate-800"
            }`}
          />
          <div className="flex items-center gap-0.5">
            {pageCount > 1 && (
              <button
                type="button"
                disabled={activePageIdx <= 0}
                onClick={() => switchToPage(doc.pages[activePageIdx - 1].id)}
                title="Previous Slide"
                className={`p-1 rounded-lg disabled:opacity-30 transition-colors ${
                  isDark
                    ? "hover:bg-slate-800 text-slate-300"
                    : "hover:bg-slate-100 text-slate-600"
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSlidesSidebarOpen(!slidesSidebarOpen)}
              title="Toggle Slides Sidebar"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-colors ${
                slidesSidebarOpen
                  ? "bg-[#0F5C3A] text-white"
                  : isDark
                    ? "bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 hover:bg-emerald-900"
                    : "bg-[#E6F4ED] text-[#0F5C3A] hover:bg-emerald-200/70"
              }`}
            >
              <Layers className="w-3 h-3" />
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
                    : "hover:bg-slate-100 text-slate-600"
                }`}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div
          className={`pointer-events-auto relative flex items-center gap-0.5 sm:gap-1 px-1 sm:px-1.5 py-1 rounded-2xl border backdrop-blur-md shrink-0 ${surfaceCls}`}
        >
          <button
            type="button"
            onClick={onOpenPdfImport}
            title="Import PDF Worksheet or Slides"
            className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
              isDark
                ? "hover:bg-slate-800 text-slate-200"
                : "hover:bg-slate-100 text-slate-700"
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden md:inline">PDF</span>
          </button>

          <button
            type="button"
            onClick={() => addBlankPage()}
            title="Add New Blank Slide"
            className={`inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
              isDark
                ? "hover:bg-slate-800 text-slate-200"
                : "hover:bg-slate-100 text-slate-700"
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-600" />
            <Plus className="w-3 h-3" />
          </button>

          <button
            type="button"
            disabled={pageCount === 0}
            onClick={() =>
              enterPresentMode(window.innerWidth, window.innerHeight)
            }
            title={`Present ${pageCount} Slide(s)`}
            className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-[#0F5C3A] hover:bg-[#0B472C] disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap transition-colors shadow-sm"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span className="hidden sm:inline">{pageCount}</span>
          </button>

          <div className="relative" ref={exportRef}>
            <button
              type="button"
              disabled={exporting}
              onClick={() => setExportMenuOpen((o) => !o)}
              title="Export Lesson"
              className={`p-1.5 rounded-xl transition-colors disabled:opacity-50 ${
                isDark ? "hover:bg-slate-800" : "hover:bg-slate-100"
              }`}
            >
              <Download className="w-4 h-4" />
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
        aria-label="Primary Drawing Dock"
        className={`pointer-events-auto relative flex flex-wrap justify-center items-center gap-0.5 xl:gap-1 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-2xl border backdrop-blur-md max-w-[calc(100vw-16px)] shrink-0 ${surfaceCls}`}
      >
        {primaryTools.map((t) => (
          <button
            key={t.id}
            type="button"
            title={`${t.label}${t.shortcut ? ` (${t.shortcut})` : ""}`}
            onClick={() => setActiveTool(t.id)}
            className={dockBtnCls(activeTool === t.id, t.accent)}
          >
            {t.renderIcon(activeTool === t.id)}
          </button>
        ))}

        {/* Shapes & 2D Geometry Dropdown (opens upward) */}
        <div className="relative" ref={shapesRef}>
          <button
            type="button"
            title="Shapes & Math Geometry"
            onClick={() => {
              setActiveTool("shape");
              setShapesMenuOpen((o) => !o);
              setModels3dMenuOpen(false);
            }}
            className={`${dockBtnCls(activeTool === "shape")} w-11 gap-0.5`}
          >
            <ShapesToolIcon active={activeTool === "shape"} />
            <ChevronUp className="w-3 h-3 opacity-65" />
          </button>

          {shapesMenuOpen && (
            <div
              className={`absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-72 max-w-[calc(100vw-24px)] max-h-[60dvh] overflow-y-auto rounded-2xl border p-3 shadow-2xl backdrop-blur-md z-50 ${surfaceCls}`}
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
            </div>
          )}
        </div>

        <div
          className={`w-px h-6 mx-0.5 ${
            isDark ? "bg-slate-700" : "bg-slate-200"
          }`}
        />

        <button
          type="button"
          title="Text Note (T)"
          onClick={() => setActiveTool("text")}
          className={dockBtnCls(activeTool === "text")}
        >
          <TextToolIcon active={activeTool === "text"} />
        </button>

        {/* Interactive 3D Models Dropdown (opens upward) */}
        <div className="relative" ref={models3dRef}>
          <button
            type="button"
            title="Interactive 3D Models (Orbit, Unfold 2D Net)"
            onClick={() => {
              setModels3dMenuOpen((o) => !o);
              setShapesMenuOpen(false);
            }}
            className={`${dockBtnCls(
              activeTool === "model3d" || models3dMenuOpen
            )} w-11 gap-0.5`}
          >
            <Cube3DToolIcon
              active={activeTool === "model3d" || models3dMenuOpen}
            />
            <ChevronUp className="w-3 h-3 opacity-65" />
          </button>

          {models3dMenuOpen && (
            <div
              className={`absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-72 max-w-[calc(100vw-24px)] max-h-[60dvh] overflow-y-auto rounded-2xl border p-3 shadow-2xl backdrop-blur-md z-50 ${surfaceCls}`}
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
            </div>
          )}
        </div>

        <div
          className={`w-px h-6 mx-0.5 ${
            isDark ? "bg-slate-700" : "bg-slate-200"
          }`}
        />

        <button
          type="button"
          title="Laser Pointer (Z)"
          onClick={() => setActiveTool("laser")}
          className={dockBtnCls(activeTool === "laser", "red")}
        >
          <LaserToolIcon active={activeTool === "laser"} />
        </button>
      </nav>
      )}
    </>
  );
};
