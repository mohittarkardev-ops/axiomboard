"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Grid3X3,
  Magnet,
  Minus,
  Palette,
  Plus,
  Redo2,
  Undo2,
} from "lucide-react";
import {
  BOARD_THEMES,
  BoardTheme,
  CUSTOM_BG_SWATCHES,
  GridStyle,
  resolveThemePalette,
} from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";

export const BottomControls: React.FC = () => {
  const settings = useBoardStore((s) => s.doc.settings);
  const zoom = useBoardStore((s) => s.doc.viewport.zoom);
  const canUndo = useBoardStore((s) => s.history.past.length > 0);
  const canRedo = useBoardStore((s) => s.history.future.length > 0);
  const presentMode = useBoardStore((s) => s.presentMode);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);
  const zoomAt = useBoardStore((s) => s.zoomAt);
  const setViewport = useBoardStore((s) => s.setViewport);
  const updateSettings = useBoardStore((s) => s.updateSettings);

  const [gridOpen, setGridOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!gridOpen && !themeOpen) return;
    const onDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setGridOpen(false);
        setThemeOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setGridOpen(false);
        setThemeOpen(false);
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [gridOpen, themeOpen]);

  if (presentMode) return null;

  const palette = resolveThemePalette(settings);
  const isDark = palette.isDark;
  const surfaceCls = isDark
    ? "bg-slate-900/94 border-slate-700/80 text-slate-100 shadow-[0_8px_28px_-4px_rgba(0,0,0,0.45)]"
    : "bg-white/96 border-slate-200/85 text-slate-800 shadow-[0_6px_24px_-4px_rgba(15,23,42,0.08)]";

  const zoomPct = Math.round(zoom * 100);
  const gridEnabled = settings.gridStyle !== "none";

  const toggleGridOnOff = () => {
    if (gridEnabled) {
      updateSettings({ gridStyle: "none" });
    } else {
      updateSettings({
        gridStyle: settings.lastActiveGridStyle ?? "grid",
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className={`pointer-events-auto relative flex items-center gap-0.5 px-1 sm:px-1.5 py-1 sm:py-1.5 rounded-2xl border backdrop-blur-md text-xs max-w-[calc(100vw-16px)] shrink-0 ${surfaceCls}`}
    >
      {/* Undo / Redo */}
      <button
        type="button"
        disabled={!canUndo}
        onClick={undo}
        title="Undo (Ctrl+Z)"
        className="p-1.5 rounded-xl hover:bg-slate-500/15 disabled:opacity-35"
      >
        <Undo2 className="w-4 h-4" />
      </button>
      <button
        type="button"
        disabled={!canRedo}
        onClick={redo}
        title="Redo (Ctrl+Y)"
        className="p-1.5 rounded-xl hover:bg-slate-500/15 disabled:opacity-35"
      >
        <Redo2 className="w-4 h-4" />
      </button>

      <div className={`w-px h-5 mx-0.5 ${isDark ? "bg-slate-700" : "bg-slate-200"}`} />

      {/* Zoom */}
      <button
        type="button"
        onClick={() =>
          zoomAt(
            { x: window.innerWidth / 2, y: window.innerHeight / 2 },
            zoom * 0.85
          )
        }
        title="Zoom Out"
        className="p-1.5 rounded-xl hover:bg-slate-500/15"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() =>
          setViewport({ ...useBoardStore.getState().doc.viewport, zoom: 1 })
        }
        title="Reset Zoom to 100%"
        className="px-1 py-1 rounded-lg font-mono-code font-semibold hover:bg-slate-500/15 min-w-[38px] text-center"
      >
        {zoomPct}%
      </button>
      <button
        type="button"
        onClick={() =>
          zoomAt(
            { x: window.innerWidth / 2, y: window.innerHeight / 2 },
            zoom * 1.18
          )
        }
        title="Zoom In"
        className="p-1.5 rounded-xl hover:bg-slate-500/15"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>

      <div className={`w-px h-5 mx-0.5 ${isDark ? "bg-slate-700" : "bg-slate-200"}`} />

      {/* Quick 1-click Math Grid Toggle + Style Picker */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={toggleGridOnOff}
          title={gridEnabled ? "Turn Math Grid OFF" : "Turn Math Grid ON"}
          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-l-xl font-medium transition-colors ${
            gridEnabled
              ? "bg-[#0F5C3A] text-white"
              : "hover:bg-slate-500/15"
          }`}
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          <span className="hidden 2xl:inline">
            {gridEnabled ? "Grid ON" : "Grid"}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setGridOpen((v) => !v);
            setThemeOpen(false);
          }}
          title="Grid Style & Snap Options"
          className={`px-1 py-1.5 rounded-r-xl transition-colors ${
            gridEnabled
              ? "bg-[#0B472C] text-white hover:bg-[#093A24]"
              : "hover:bg-slate-500/15"
          }`}
        >
          <ChevronDown className="w-3 h-3" />
        </button>

        {gridOpen && (
          <div
            className={`absolute left-0 bottom-full mb-2 w-48 max-w-[calc(100vw-24px)] rounded-2xl border p-2 shadow-2xl backdrop-blur-md space-y-1 ${surfaceCls}`}
          >
            <div className="text-[10px] font-semibold uppercase opacity-60 px-1.5">
              Grid Style
            </div>
            {(
              [
                { id: "none", label: "Off (Clean Board)" },
                { id: "grid", label: "Math Graph Grid" },
                { id: "dots", label: "Dot Matrix" },
                { id: "isometric", label: "Isometric 3D" },
                { id: "lined", label: "Notebook Lined" },
              ] as { id: GridStyle; label: string }[]
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  updateSettings({ gridStyle: g.id });
                  setGridOpen(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg font-medium ${
                  settings.gridStyle === g.id
                    ? "bg-blue-600 text-white"
                    : "hover:bg-slate-500/15"
                }`}
              >
                {g.label}
              </button>
            ))}

            <div className={`my-1 h-px ${isDark ? "bg-slate-700" : "bg-slate-200"}`} />
            <button
              type="button"
              onClick={() =>
                updateSettings({ snapToGrid: !settings.snapToGrid })
              }
              className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between font-medium ${
                settings.snapToGrid
                  ? "bg-emerald-500/20 text-emerald-600"
                  : "hover:bg-slate-500/15"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Magnet className="w-3.5 h-3.5" /> Snap to Grid
              </span>
              <span>{settings.snapToGrid ? "ON" : "OFF"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Board Surface & Custom Background Color Picker */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setThemeOpen((v) => !v);
            setGridOpen(false);
          }}
          title="Background Color & Board Surface"
          className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-xl hover:bg-slate-500/15"
        >
          <span
            className="w-3.5 h-3.5 rounded-full border border-slate-400/70"
            style={{ backgroundColor: palette.background }}
          />
          <Palette className="w-3.5 h-3.5" />
        </button>

        {themeOpen && (
          <div
            className={`absolute left-0 bottom-full mb-2 w-56 max-w-[calc(100vw-24px)] rounded-2xl border p-2.5 shadow-2xl backdrop-blur-md space-y-2.5 ${surfaceCls}`}
          >
            <div>
              <div className="text-[10px] font-semibold uppercase opacity-60 px-1 mb-1">
                Preset Surfaces
              </div>
              <div className="space-y-0.5">
                {(Object.keys(BOARD_THEMES) as BoardTheme[]).map((key) => {
                  const t = BOARD_THEMES[key];
                  const active =
                    !settings.customBackgroundColor &&
                    settings.theme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        updateSettings({
                          theme: key,
                          customBackgroundColor: undefined,
                        });
                        setThemeOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 font-medium ${
                        active
                          ? "bg-blue-600 text-white"
                          : "hover:bg-slate-500/15"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-slate-400/50"
                        style={{ backgroundColor: t.background }}
                      />
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`h-px ${isDark ? "bg-slate-700" : "bg-slate-200"}`} />

            <div>
              <div className="text-[10px] font-semibold uppercase opacity-60 px-1 mb-1.5">
                Custom Background Color
              </div>
              <div className="flex flex-wrap gap-1.5 px-1">
                {CUSTOM_BG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      updateSettings({ customBackgroundColor: hex })
                    }
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-full border transition-transform ${
                      settings.customBackgroundColor?.toLowerCase() === hex
                        ? "scale-115 ring-2 ring-blue-500 ring-offset-1"
                        : "border-slate-400/60 hover:scale-105"
                    }`}
                  />
                ))}
                <label
                  title="Pick any custom background color"
                  className="w-5 h-5 rounded-full border border-slate-400/70 cursor-pointer overflow-hidden flex items-center justify-center bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)]"
                >
                  <input
                    type="color"
                    value={palette.background}
                    onChange={(e) =>
                      updateSettings({ customBackgroundColor: e.target.value })
                    }
                    className="opacity-0 w-full h-full cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
