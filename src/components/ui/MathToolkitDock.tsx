"use client";

import React from "react";
import { Calculator, Eye, PanelBottomClose } from "lucide-react";
import { screenToWorld } from "@/engine/geometry";
import { resolveThemePalette } from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";
import {
  CompassInstrumentIcon,
  ProtractorInstrumentIcon,
  RulerInstrumentIcon,
} from "./TactileIcons";

export const MathToolkitDock: React.FC = () => {
  const settings = useBoardStore((s) => s.doc.settings);
  const ruler = useBoardStore((s) => s.ruler);
  const protractor = useBoardStore((s) => s.protractor);
  const compass = useBoardStore((s) => s.compass);
  const spotlight = useBoardStore((s) => s.spotlight);
  const screenShade = useBoardStore((s) => s.screenShade);
  const scratchpadOpen = useBoardStore((s) => s.scratchpadOpen);
  const presentMode = useBoardStore((s) => s.presentMode);
  const updateRuler = useBoardStore((s) => s.updateRuler);
  const updateProtractor = useBoardStore((s) => s.updateProtractor);
  const updateCompass = useBoardStore((s) => s.updateCompass);
  const updateSpotlight = useBoardStore((s) => s.updateSpotlight);
  const updateScreenShade = useBoardStore((s) => s.updateScreenShade);
  const setScratchpadOpen = useBoardStore((s) => s.setScratchpadOpen);

  if (presentMode) return null;

  const isDark = resolveThemePalette(settings).isDark;
  const surfaceCls = isDark
    ? "bg-slate-900/94 border-slate-700/80 text-slate-100 shadow-[0_8px_28px_-4px_rgba(0,0,0,0.45)]"
    : "bg-white/96 border-slate-200/85 text-slate-800 shadow-[0_8px_28px_-6px_rgba(15,23,42,0.1),inset_0_1px_0_rgba(255,255,255,0.85)]";

  const centerWorld = () =>
    screenToWorld(
      { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      useBoardStore.getState().doc.viewport
    );

  const btnCls = (active: boolean) =>
    `w-7 h-7 sm:w-8 sm:h-8 xl:w-9 xl:h-9 rounded-xl transition-all duration-150 flex items-center justify-center touch-manipulation ${
      active
        ? "bg-[#0F5C3A] text-white -translate-y-0.5 shadow-[0_6px_14px_-3px_rgba(15,92,58,0.45)]"
        : isDark
          ? "hover:bg-slate-800 hover:-translate-y-0.5 text-slate-300"
          : "hover:bg-slate-100 hover:-translate-y-0.5 text-slate-600"
    }`;

  return (
    <div
      className={`pointer-events-auto relative flex items-center gap-0.5 xl:gap-1 px-1 sm:px-1.5 xl:px-2 py-1 sm:py-1.5 rounded-2xl border backdrop-blur-md max-w-[calc(100vw-16px)] shrink-0 ${surfaceCls}`}
    >
      <button
        type="button"
        title="Virtual Ruler (Snap Pen/Line to edge)"
        onClick={() => {
          const c = centerWorld();
          updateRuler({
            visible: !ruler.visible,
            x: c.x,
            y: c.y + 115,
          });
        }}
        className={btnCls(ruler.visible)}
      >
        <RulerInstrumentIcon active={ruler.visible} className="w-5 h-5" />
      </button>

      <button
        type="button"
        title="Virtual Protractor (Measure & stamp angles)"
        onClick={() => {
          const c = centerWorld();
          updateProtractor({
            visible: !protractor.visible,
            x: c.x - 165,
            y: c.y - 35,
          });
        }}
        className={btnCls(protractor.visible)}
      >
        <ProtractorInstrumentIcon active={protractor.visible} className="w-5 h-5" />
      </button>

      <button
        type="button"
        title="Virtual Compass (Draw exact circles)"
        onClick={() => {
          const c = centerWorld();
          updateCompass({
            visible: !compass.visible,
            x: c.x + 175,
            y: c.y - 35,
          });
        }}
        className={btnCls(compass.visible)}
      >
        <CompassInstrumentIcon active={compass.visible} className="w-5 h-5" />
      </button>

      <div
        className={`w-px h-5 mx-0.5 ${
          isDark ? "bg-slate-700" : "bg-slate-200"
        }`}
      />

      <button
        type="button"
        title="Focus Spotlight"
        onClick={() =>
          updateSpotlight({
            active: !spotlight.active,
            x: window.innerWidth / 2,
            y: window.innerHeight / 2,
          })
        }
        className={btnCls(spotlight.active)}
      >
        <Eye className="w-4 h-4" />
      </button>

      <button
        type="button"
        title="Step-by-Step Reveal Shade"
        onClick={() => updateScreenShade({ active: !screenShade.active })}
        className={btnCls(screenShade.active)}
      >
        <PanelBottomClose className="w-4 h-4" />
      </button>

      <button
        type="button"
        title="Symbolic & Numeric Math Scratchpad"
        onClick={() => setScratchpadOpen(!scratchpadOpen)}
        className={btnCls(scratchpadOpen)}
      >
        <Calculator className="w-4 h-4" />
      </button>
    </div>
  );
};
