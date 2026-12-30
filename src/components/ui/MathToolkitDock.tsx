"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { screenToWorld } from "@/engine/geometry";
import { resolveThemePalette } from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";
import {
  Calculator3DIcon,
  CompassInstrumentIcon,
  ProtractorInstrumentIcon,
  RevealShade3DIcon,
  RulerInstrumentIcon,
  Spotlight3DIcon,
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

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);

  if (presentMode) return null;

  const isDark = resolveThemePalette(settings).isDark;
  const surfaceCls = isDark
    ? "studio-glass-dark border"
    : "studio-glass-light border";

  const centerWorld = () =>
    screenToWorld(
      { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      useBoardStore.getState().doc.viewport
    );

  const anyActive =
    ruler.visible ||
    protractor.visible ||
    compass.visible ||
    spotlight.active ||
    screenShade.active ||
    scratchpadOpen;

  const btnCls = (active: boolean) =>
    `group relative w-9 h-9 xl:w-10 xl:h-10 rounded-xl transition-all duration-150 flex items-center justify-center touch-manipulation active:scale-95 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500/75 ${
      active
        ? isDark
          ? "bg-gradient-to-b from-emerald-800/80 to-emerald-950/95 border-[1.5px] border-emerald-400/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_3px_10px_-2px_rgba(16,185,129,0.36)]"
          : "bg-gradient-to-b from-emerald-50 to-emerald-100/95 border-[1.5px] border-emerald-600/75 shadow-[inset_0_1px_0_#ffffff,0_3px_10px_-2px_rgba(16,185,129,0.22)]"
        : isDark
          ? "border border-transparent hover:bg-slate-800/85 text-slate-300"
          : "border border-transparent hover:bg-slate-100/90 text-slate-600"
    }`;

  const renderButtons = (closeOnPick = false) => (
    <>
      <button
        type="button"
        title="Virtual Ruler (Snap Pen/Line to edge)"
        onClick={() => {
          const c = centerWorld();
          updateRuler({
            visible: !ruler.visible,
            x: c.x,
            y: c.y + 65,
          });
          if (closeOnPick) setMobileMenuOpen(false);
        }}
        className={btnCls(ruler.visible)}
      >
        <RulerInstrumentIcon active={ruler.visible} className="w-6 h-6" />
      </button>

      <button
        type="button"
        title="Virtual Protractor (Measure & stamp angles)"
        onClick={() => {
          const c = centerWorld();
          updateProtractor({
            visible: !protractor.visible,
            x: c.x - (window.innerWidth < 640 ? 0 : 165),
            y: c.y - 35,
          });
          if (closeOnPick) setMobileMenuOpen(false);
        }}
        className={btnCls(protractor.visible)}
      >
        <ProtractorInstrumentIcon active={protractor.visible} className="w-6 h-6" />
      </button>

      <button
        type="button"
        title="Virtual Compass (Draw exact circles)"
        onClick={() => {
          const c = centerWorld();
          updateCompass({
            visible: !compass.visible,
            x: c.x + (window.innerWidth < 640 ? 0 : 175),
            y: c.y - 35,
          });
          if (closeOnPick) setMobileMenuOpen(false);
        }}
        className={btnCls(compass.visible)}
      >
        <CompassInstrumentIcon active={compass.visible} className="w-6 h-6" />
      </button>

      <div
        className={`hidden sm:block w-px h-5 mx-0.5 ${
          isDark ? "bg-slate-700" : "bg-slate-200"
        }`}
      />

      <button
        type="button"
        title="Focus Spotlight"
        onClick={() => {
          updateSpotlight({
            active: !spotlight.active,
            x: window.innerWidth / 2,
            y: window.innerHeight / 2,
          });
          if (closeOnPick) setMobileMenuOpen(false);
        }}
        className={btnCls(spotlight.active)}
      >
        <Spotlight3DIcon active={spotlight.active} className="w-6 h-6" />
      </button>

      <button
        type="button"
        title="Step-by-Step Reveal Shade"
        onClick={() => {
          updateScreenShade({ active: !screenShade.active });
          if (closeOnPick) setMobileMenuOpen(false);
        }}
        className={btnCls(screenShade.active)}
      >
        <RevealShade3DIcon active={screenShade.active} className="w-6 h-6" />
      </button>

      <button
        type="button"
        title="Symbolic & Numeric Math Scratchpad"
        onClick={() => {
          setScratchpadOpen(!scratchpadOpen);
          if (closeOnPick) setMobileMenuOpen(false);
        }}
        className={btnCls(scratchpadOpen)}
      >
        <Calculator3DIcon active={scratchpadOpen} className="w-6 h-6" />
      </button>
    </>
  );

  return (
    <div ref={dockRef} aria-label="Math Toolkit Dock" className="pointer-events-auto relative">
      {/* Compact Trigger on narrow phones (< 640px) so top bar never overlaps BottomControls */}
      <div className="sm:hidden relative">
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-expanded={mobileMenuOpen}
          title="Math Instruments & Presenter Tools"
          className={`flex items-center gap-1 px-2 py-1.5 rounded-2xl border backdrop-blur-xl text-xs font-semibold ${surfaceCls} ${
            anyActive
              ? isDark
                ? "ring-1 ring-emerald-400/70"
                : "ring-1 ring-[#0F5C3A]/60"
              : ""
          }`}
        >
          <RulerInstrumentIcon active={anyActive} className="w-5 h-5" />
          <ChevronDown className="w-3.5 h-3.5 opacity-70" />
        </button>
        {mobileMenuOpen && (
          <div
            className={`absolute right-0 top-full mt-2 p-2 rounded-2xl border shadow-2xl grid grid-cols-3 gap-1.5 z-50 ${surfaceCls}`}
          >
            {renderButtons(true)}
          </div>
        )}
      </div>

      {/* Inline Full Strip on Tablet & Desktop (>= 640px) */}
      <div
        className={`hidden sm:flex items-center gap-1 xl:gap-1.5 px-2 py-1 xl:py-1.5 rounded-2xl xl:rounded-[20px] border backdrop-blur-xl shrink-0 ${surfaceCls}`}
      >
        {renderButtons(false)}
      </div>
    </div>
  );
};
