"use client";

import React, { useEffect } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FilePlus2,
  Layers,
  Trash2,
  X,
} from "lucide-react";
import { resolveThemePalette } from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";

export const SlideSidebar: React.FC = () => {
  const {
    doc,
    slidesSidebarOpen,
    presentMode,
    setSlidesSidebarOpen,
    switchToPage,
    addBlankPage,
    duplicatePage,
    deletePage,
    movePage,
    refreshActivePageThumbnail,
  } = useBoardStore();

  const hasAutoRotate3D = doc.elements.some(
    (el) => el.type === "model3d" && el.autoRotate
  );

  useEffect(() => {
    if (!slidesSidebarOpen || hasAutoRotate3D) return;
    let idleId: number | null = null;
    const t = setTimeout(() => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(() => refreshActivePageThumbnail(), {
          timeout: 600,
        });
      } else {
        refreshActivePageThumbnail();
      }
    }, 450);
    return () => {
      clearTimeout(t);
      if (idleId !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [
    slidesSidebarOpen,
    hasAutoRotate3D,
    doc.elements,
    doc.settings,
    refreshActivePageThumbnail,
  ]);

  if (!slidesSidebarOpen || presentMode) return null;

  const palette = resolveThemePalette(doc.settings);
  const isDark = palette.isDark;
  const surfaceCls = isDark
    ? "bg-slate-900/95 border-slate-700/80 text-slate-100 shadow-[0_8px_28px_-4px_rgba(0,0,0,0.5)]"
    : "bg-white/96 border-slate-200/85 text-slate-800 shadow-[0_8px_28px_-6px_rgba(15,23,42,0.1)]";

  return (
    <aside
      aria-label="Slide Preview Sidebar"
      className={`fixed left-2 sm:left-3 top-14 sm:top-16 bottom-44 sm:bottom-24 lg:bottom-18 z-20 w-56 sm:w-64 rounded-2xl border backdrop-blur-md flex flex-col overflow-hidden ${surfaceCls}`}
    >
        {/* Header */}
        <div
          className={`px-3 py-2.5 border-b flex items-center justify-between ${
            isDark ? "border-slate-800" : "border-slate-200/80"
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
            <Layers className="w-3.5 h-3.5 text-[#0F5C3A]" />
            <span>Slides ({doc.pages.length})</span>
          </div>
          <button
            type="button"
            onClick={() => setSlidesSidebarOpen(false)}
            title="Hide Slides Panel"
            className="p-1 rounded-lg hover:bg-slate-500/15 text-slate-400"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable High-Clarity Thumbnail Previews */}
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {doc.pages.map((page, idx) => {
            const active = page.id === doc.activePageId;
            return (
              <div
                key={page.id}
                onClick={() => switchToPage(page.id)}
                className={`group relative rounded-xl border p-1 cursor-pointer transition-all ${
                  active
                    ? "border-[#0F5C3A] ring-2 ring-[#0F5C3A]/30 bg-[#E6F4ED]/35"
                    : isDark
                      ? "border-slate-700/80 hover:border-slate-500 bg-slate-800/40"
                      : "border-slate-200/90 hover:border-slate-300 bg-slate-50/70"
                }`}
              >
                {/* Crisp Direct Slide Preview Window */}
                <div
                  className="relative w-full aspect-[4/3] rounded-lg overflow-hidden border border-slate-300/40 flex items-center justify-center"
                  style={{ backgroundColor: palette.background }}
                >
                  {page.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={page.thumbnailUrl}
                      alt={page.title}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-[10px] opacity-45 font-medium">
                      {page.elements.length === 0
                        ? "Blank Canvas"
                        : `${page.elements.length} item(s)`}
                    </span>
                  )}

                  {/* Slide Number Badge */}
                  <span
                    className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold shadow-xs ${
                      active
                        ? "bg-[#0F5C3A] text-white"
                        : "bg-slate-900/75 text-white"
                    }`}
                  >
                    {idx + 1}
                  </span>
                </div>

                {/* Slide Title + Always-Visible Stylus Actions Footer */}
                <div className="mt-1 px-0.5 flex items-center justify-between gap-1">
                  <div className="min-w-0 flex items-center gap-1">
                    <span className="text-[10px] font-medium truncate opacity-85">
                      {page.title}
                    </span>
                    <span className="text-[9px] opacity-50 shrink-0">
                      ({page.elements.length})
                    </span>
                  </div>
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-0.5 shrink-0"
                  >
                    {idx > 0 && (
                      <button
                        type="button"
                        title="Move Up"
                        aria-label="Move Slide Up"
                        onClick={() => movePage(page.id, -1)}
                        className={`p-1 rounded-md transition-colors ${
                          isDark
                            ? "text-slate-400 hover:bg-slate-700 hover:text-white"
                            : "text-slate-500 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                    )}
                    {idx < doc.pages.length - 1 && (
                      <button
                        type="button"
                        title="Move Down"
                        aria-label="Move Slide Down"
                        onClick={() => movePage(page.id, 1)}
                        className={`p-1 rounded-md transition-colors ${
                          isDark
                            ? "text-slate-400 hover:bg-slate-700 hover:text-white"
                            : "text-slate-500 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Duplicate Slide"
                      aria-label="Duplicate Slide"
                      onClick={() => duplicatePage(page.id)}
                      className={`p-1 rounded-md transition-colors ${
                        isDark
                          ? "text-slate-400 hover:bg-slate-700 hover:text-white"
                          : "text-slate-500 hover:bg-slate-200/80 hover:text-slate-900"
                      }`}
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    {doc.pages.length > 1 && (
                      <button
                        type="button"
                        title="Delete Slide"
                        aria-label="Delete Slide"
                        onClick={() => deletePage(page.id)}
                        className="p-1 rounded-md text-red-500/80 hover:bg-red-500/15 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

      {/* Add Blank Slide Footer */}
      <div
        className={`p-2 border-t ${
          isDark ? "border-slate-800" : "border-slate-200/80"
        }`}
      >
        <button
          type="button"
          onClick={() => addBlankPage()}
          className="w-full py-1.5 px-2.5 rounded-xl bg-[#0F5C3A] hover:bg-[#0B472C] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          New Slide
        </button>
      </div>
    </aside>
  );
};
