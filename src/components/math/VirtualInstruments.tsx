"use client";

import React, { useEffect, useRef, useState } from "react";
import { Compass, Magnet, PenLine, RotateCcw, RotateCw, X } from "lucide-react";
import {
  generateId,
  randomSeed,
  snapAngle,
  worldToScreen,
} from "@/engine/geometry";
import { LineElement, resolveThemePalette, ShapeElement } from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";

export const VirtualInstruments: React.FC = () => {
  const {
    doc,
    ruler,
    protractor,
    compass,
    toolOptions,
    updateRuler,
    updateProtractor,
    updateCompass,
    addElement,
    addElements,
    setSelectedIds,
  } = useBoardStore();

  const { viewport, settings } = doc;
  const isDark = resolveThemePalette(settings).isDark;
  const zoom = Math.max(0.15, viewport.zoom);
  const [protractorRayDeg, setProtractorRayDeg] = useState(45);

  const dragModeRef = useRef<{
    pointerId: number;
    instrument: "ruler" | "protractor" | "compass";
    mode: "move" | "rotate" | "radius" | "ray";
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origAngle: number;
    origRadius: number;
  } | null>(null);

  const windowMoveRef = useRef<(e: PointerEvent) => void>(() => {});
  const windowEndRef = useRef<(e: PointerEvent) => void>(() => {});

  const detachWindowListeners = () => {
    window.removeEventListener("pointermove", windowMoveRef.current);
    window.removeEventListener("pointerup", windowEndRef.current);
    window.removeEventListener("pointercancel", windowEndRef.current);
  };

  useEffect(() => {
    return () => {
      window.removeEventListener("pointermove", windowMoveRef.current);
      window.removeEventListener("pointerup", windowEndRef.current);
      window.removeEventListener("pointercancel", windowEndRef.current);
    };
  }, []);

  const handlePointerMove = (e: PointerEvent | React.PointerEvent) => {
    const d = dragModeRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    e.stopPropagation();

    const liveState = useBoardStore.getState();
    const liveViewport = liveState.doc.viewport;
    const liveZoom = Math.max(0.15, liveViewport.zoom);
    const dxWorld = (e.clientX - d.startClientX) / liveZoom;
    const dyWorld = (e.clientY - d.startClientY) / liveZoom;

    if (d.mode === "move") {
      if (d.instrument === "ruler") {
        updateRuler({ x: d.origX + dxWorld, y: d.origY + dyWorld });
      } else if (d.instrument === "protractor") {
        updateProtractor({ x: d.origX + dxWorld, y: d.origY + dyWorld });
      } else {
        updateCompass({ x: d.origX + dxWorld, y: d.origY + dyWorld });
      }
      return;
    }

    const centerScreen = worldToScreen({ x: d.origX, y: d.origY }, liveViewport);
    const angleFromCenter = Math.atan2(
      e.clientY - centerScreen.y,
      e.clientX - centerScreen.x
    );

    if (d.mode === "rotate") {
      const snapped = e.shiftKey
        ? snapAngle(angleFromCenter, 15)
        : angleFromCenter;
      if (d.instrument === "ruler") updateRuler({ angle: snapped });
      if (d.instrument === "protractor") updateProtractor({ angle: snapped });
    } else if (d.mode === "radius" && d.instrument === "compass") {
      const distScreen = Math.hypot(
        e.clientX - centerScreen.x,
        e.clientY - centerScreen.y
      );
      const nextRadius = Math.max(24, Math.min(520, distScreen / liveZoom));
      updateCompass({ radius: nextRadius, angle: angleFromCenter });
    } else if (d.mode === "ray" && d.instrument === "protractor") {
      const rel = angleFromCenter - liveState.protractor.angle;
      let deg = Math.round((-rel * 180) / Math.PI);
      while (deg < 0) deg += 360;
      deg = Math.max(0, Math.min(180, deg > 180 ? 360 - deg : deg));
      setProtractorRayDeg(deg);
    }
  };

  const endDrag = (e: PointerEvent | React.PointerEvent) => {
    const d = dragModeRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    dragModeRef.current = null;
    detachWindowListeners();
    if ("currentTarget" in e && e.currentTarget) {
      const target = e.currentTarget as HTMLElement;
      try {
        if (target.hasPointerCapture?.(e.pointerId)) {
          target.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }
  };

  const startDrag = (
    e: React.PointerEvent,
    instrument: "ruler" | "protractor" | "compass",
    mode: "move" | "rotate" | "radius" | "ray"
  ) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture failures
    }
    const state =
      instrument === "ruler"
        ? { x: ruler.x, y: ruler.y, angle: ruler.angle, radius: 0 }
        : instrument === "protractor"
          ? {
              x: protractor.x,
              y: protractor.y,
              angle: protractor.angle,
              radius: protractor.radius,
            }
          : {
              x: compass.x,
              y: compass.y,
              angle: compass.angle,
              radius: compass.radius,
            };

    dragModeRef.current = {
      pointerId: e.pointerId,
      instrument,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: state.x,
      origY: state.y,
      origAngle: state.angle,
      origRadius: state.radius,
    };

    detachWindowListeners();
    windowMoveRef.current = (ev: PointerEvent) => handlePointerMove(ev);
    windowEndRef.current = (ev: PointerEvent) => endDrag(ev);
    window.addEventListener("pointermove", windowMoveRef.current);
    window.addEventListener("pointerup", windowEndRef.current);
    window.addEventListener("pointercancel", windowEndRef.current);
  };

  const stampCompassCircle = () => {
    const now = Date.now();
    const r = compass.radius;
    const circle: ShapeElement = {
      id: generateId(),
      type: "shape",
      shapeKind: "circle",
      x: compass.x - r,
      y: compass.y - r,
      width: r * 2,
      height: r * 2,
      rotation: 0,
      strokeColor: toolOptions.strokeColor,
      fillColor: "transparent",
      strokeWidth: toolOptions.strokeWidth,
      strokeDash: toolOptions.strokeDash,
      opacity: toolOptions.opacity,
      renderStyle: "precision",
      locked: false,
      seed: randomSeed(),
      createdAt: now,
      updatedAt: now,
      showAnnotations: toolOptions.showAnnotations,
    };
    addElement(circle, true);
    setSelectedIds([circle.id]);
  };

  const stampRulerLine = () => {
    const now = Date.now();
    const half = ruler.length / 2;
    const topOffset = -28; // matches rulerHeight/2 = 56/2 used in snapPointToRuler
    const cos = Math.cos(ruler.angle);
    const sin = Math.sin(ruler.angle);
    const sx = ruler.x + -half * cos - topOffset * sin;
    const sy = ruler.y + -half * sin + topOffset * cos;
    const ex = ruler.x + half * cos - topOffset * sin;
    const ey = ruler.y + half * sin + topOffset * cos;
    const minX = Math.min(sx, ex);
    const minY = Math.min(sy, ey);

    const line: LineElement = {
      id: generateId(),
      type: "line",
      x: minX,
      y: minY,
      width: Math.max(4, Math.abs(ex - sx)),
      height: Math.max(4, Math.abs(ey - sy)),
      rotation: 0,
      strokeColor: toolOptions.strokeColor,
      fillColor: "transparent",
      strokeWidth: toolOptions.strokeWidth,
      strokeDash: toolOptions.strokeDash,
      opacity: toolOptions.opacity,
      renderStyle: "precision",
      locked: false,
      seed: randomSeed(),
      createdAt: now,
      updatedAt: now,
      points: [
        { x: sx - minX, y: sy - minY },
        { x: ex - minX, y: ey - minY },
      ],
      startMarker: "none",
      endMarker: "none",
      label: `${(ruler.length / 100).toFixed(1)} u`,
    };
    addElement(line, true);
    setSelectedIds([line.id]);
  };

  const stampProtractorAngle = () => {
    const now = Date.now();
    const angleGroupId = generateId();
    const len = protractor.radius * 1.15;
    const baseAngle = protractor.angle;
    const rayAngle = protractor.angle - (protractorRayDeg * Math.PI) / 180;

    const makeRay = (a: number, label?: string): LineElement => {
      const ex = protractor.x + Math.cos(a) * len;
      const ey = protractor.y + Math.sin(a) * len;
      const minX = Math.min(protractor.x, ex);
      const minY = Math.min(protractor.y, ey);
      return {
        id: generateId(),
        type: "line",
        x: minX,
        y: minY,
        width: Math.max(4, Math.abs(ex - protractor.x)),
        height: Math.max(4, Math.abs(ey - protractor.y)),
        rotation: 0,
        strokeColor: toolOptions.strokeColor,
        fillColor: "transparent",
        strokeWidth: toolOptions.strokeWidth,
        opacity: toolOptions.opacity,
        renderStyle: "precision",
        locked: false,
        groupId: angleGroupId,
        lockAspect: true,
        seed: randomSeed(),
        createdAt: now,
        updatedAt: now,
        points: [
          { x: protractor.x - minX, y: protractor.y - minY },
          { x: ex - minX, y: ey - minY },
        ],
        strokeDash: toolOptions.strokeDash,
        startMarker: "none",
        endMarker: "arrow",
        label,
      };
    };

    const ray1 = makeRay(baseAngle);
    const ray2 = makeRay(rayAngle, `${protractorRayDeg}°`);
    addElements([ray1, ray2], true);
    setSelectedIds([ray1.id, ray2.id]);
  };

  const rulerScreen = worldToScreen({ x: ruler.x, y: ruler.y }, viewport);
  const protractorScreen = worldToScreen(
    { x: protractor.x, y: protractor.y },
    viewport
  );
  const compassScreen = worldToScreen(
    { x: compass.x, y: compass.y },
    viewport
  );

  // Exact world-to-screen proportional dimensions (respects zoom 1:1!)
  const rulerWorldW = ruler.length;
  const rulerWorldH = 56;
  const rulerPxW = rulerWorldW * zoom;
  const rulerPxH = rulerWorldH * zoom;
  const totalSubTicks = Math.round(rulerWorldW / 20);
  const rulerHudDist = rulerPxH / 2 + 28;
  const flipRulerHudAbove =
    typeof window !== "undefined" && rulerScreen.y > window.innerHeight - 190;
  const hudSide = flipRulerHudAbove ? -Math.PI / 2 : Math.PI / 2;
  const rulerHudCos = Math.cos(ruler.angle + hudSide);
  const rulerHudSin = Math.sin(ruler.angle + hudSide);
  const rawRulerHudY = rulerScreen.y + rulerHudDist * rulerHudSin;
  const safeRulerHudY =
    typeof window !== "undefined"
      ? Math.max(72, Math.min(window.innerHeight - 142, rawRulerHudY))
      : rawRulerHudY;

  const protractorR = protractor.radius * zoom;
  const safeProtractorHudY =
    typeof window !== "undefined"
      ? Math.max(72, Math.min(window.innerHeight - 142, protractorScreen.y + 34))
      : protractorScreen.y + 34;
  const compassR = compass.radius * zoom;
  const tipX = Math.cos(compass.angle) * compassR;
  const tipY = Math.sin(compass.angle) * compassR;

  const hudPillCls = isDark
    ? "studio-glass-dark border text-slate-100"
    : "studio-glass-light border text-slate-900";

  return (
    <div
      className="fixed inset-0 pointer-events-none z-20 overflow-hidden"
      style={{ touchAction: "none" }}
    >
      {/* ===================== VIRTUAL 3D FROSTED RULER ===================== */}
      {ruler.visible && (
        <>
          <div
            onPointerDown={(e) => startDrag(e, "ruler", "move")}
            style={{
              left: rulerScreen.x,
              top: rulerScreen.y,
              width: rulerPxW,
              height: rulerPxH,
              transform: `translate(-50%, -50%) rotate(${ruler.angle}rad)`,
              transformOrigin: "center center",
              touchAction: "none",
              background: isDark
                ? "linear-gradient(180deg, rgba(120, 53, 15, 0.72) 0%, rgba(146, 64, 14, 0.56) 52%, rgba(69, 26, 3, 0.74) 100%)"
                : "linear-gradient(180deg, rgba(254, 243, 199, 0.86) 0%, rgba(253, 230, 138, 0.72) 56%, rgba(252, 211, 77, 0.66) 100%)",
              backdropFilter: "blur(10px) saturate(150%)",
              boxShadow: isDark
                ? "0 12px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(253,224,71,0.3)"
                : "0 12px 28px rgba(15,23,42,0.16), inset 0 1px 0 rgba(255,255,255,0.88), inset 0 -1px 0 rgba(180,83,9,0.22)",
            }}
            className={`pointer-events-auto absolute cursor-move select-none rounded-xl border touch-none ${
              isDark ? "border-amber-400/50" : "border-amber-500/70"
            }`}
          >
            {/* Glowing straight-edge magnetic guide rail */}
            {ruler.snapEnabled && (
              <div className="absolute inset-x-1 top-0 h-[2px] rounded-full bg-gradient-to-r from-emerald-400/20 via-emerald-400 to-emerald-400/20 pointer-events-none" />
            )}

            {/* Vector etched ticks scaled strictly 1:1 with canvas zoom */}
            <svg
              viewBox={`0 0 ${rulerWorldW} ${rulerWorldH}`}
              preserveAspectRatio="none"
              className="w-full h-full pointer-events-none overflow-visible"
            >
              {Array.from({ length: totalSubTicks + 1 }).map((_, idx) => {
                const x = idx * 20;
                const isMajor = idx % 5 === 0;
                const isHalf = !isMajor && idx % 2 === 1;
                const tickH = isMajor ? 16 : isHalf ? 7 : 10;
                const strokeColor = isDark
                  ? "rgba(254, 243, 199, 0.85)"
                  : "rgba(120, 53, 15, 0.88)";
                return (
                  <g key={idx}>
                    <line
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={tickH}
                      stroke={strokeColor}
                      strokeWidth={isMajor ? 1.8 : 1}
                    />
                    <line
                      x1={x}
                      y1={rulerWorldH}
                      x2={x}
                      y2={rulerWorldH - tickH * 0.72}
                      stroke={strokeColor}
                      strokeWidth={isMajor ? 1.5 : 0.8}
                      opacity={0.55}
                    />
                    {isMajor && (
                      <text
                        x={Math.min(rulerWorldW - 14, Math.max(8, x + 3))}
                        y={28}
                        fontSize={11}
                        fontWeight={700}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                        fill={strokeColor}
                      >
                        {idx / 5}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Right-end ergonomic 3D Rotate Handle (unscaled hit target!) */}
            <button
              type="button"
              title="Drag to rotate ruler (Shift = 15° snap)"
              onPointerDown={(e) => startDrag(e, "ruler", "rotate")}
              style={{
                touchAction: "none",
                transform: `translate(50%, -50%) scale(${Math.max(0.75, Math.min(1.15, 1 / Math.sqrt(zoom)))})`,
              }}
              className="absolute right-0 top-1/2 w-8 h-8 rounded-full studio-accent-pill shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing touch-none border border-white/80"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Floating zoom-independent 3D Studio HUD Pill for Ruler */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: rulerScreen.x + rulerHudDist * rulerHudCos,
              top: safeRulerHudY,
              transform: "translate(-50%, -50%)",
              touchAction: "none",
            }}
            className={`pointer-events-auto fixed flex items-center gap-1 px-2 py-1 rounded-full shadow-lg text-[11px] font-semibold whitespace-nowrap ${hudPillCls}`}
          >
            <span className="px-1.5 font-mono text-[10px] opacity-80">
              {Math.round((ruler.angle * 180) / Math.PI)}° ·{" "}
              {(ruler.length / 100).toFixed(1)}u
            </span>
            <button
              type="button"
              onClick={() => updateRuler({ snapEnabled: !ruler.snapEnabled })}
              title="Toggle edge magnetic snap for Pen"
              className={`px-2 py-1 rounded-full flex items-center gap-1 text-[10px] font-bold transition-colors ${
                ruler.snapEnabled
                  ? "studio-accent-pill"
                  : isDark
                    ? "bg-slate-800 text-slate-300"
                    : "bg-slate-100 text-slate-600"
              }`}
            >
              <Magnet className="w-3 h-3" />
              <span>Snap</span>
            </button>
            <button
              type="button"
              onClick={stampRulerLine}
              title="Trace line along ruler edge"
              className="px-2 py-1 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold flex items-center gap-1 shadow-sm"
            >
              <PenLine className="w-3 h-3" />
              <span>Draw</span>
            </button>
            <button
              type="button"
              onClick={() => updateRuler({ angle: 0 })}
              title="Reset to 0°"
              className={`p-1 rounded-full ${
                isDark ? "hover:bg-slate-700" : "hover:bg-slate-200/70"
              }`}
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => updateRuler({ visible: false })}
              title="Hide Ruler"
              className="p-1 rounded-full text-red-500 hover:bg-red-500/15"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}

      {/* ===================== VIRTUAL 3D FROSTED PROTRACTOR ===================== */}
      {protractor.visible && (
        <>
          <div
            onPointerDown={(e) => startDrag(e, "protractor", "move")}
            style={{
              left: protractorScreen.x,
              top: protractorScreen.y,
              width: protractorR * 2,
              height: protractorR * 2,
              transform: `translate(-50%, -50%) rotate(${protractor.angle}rad)`,
              transformOrigin: "center center",
              touchAction: "none",
            }}
            className="pointer-events-auto fixed cursor-move select-none touch-none"
          >
            <svg
              width={protractorR * 2}
              height={protractorR * 2}
              viewBox="0 0 300 300"
              className="overflow-visible drop-shadow-[0_12px_26px_rgba(15,23,42,0.18)]"
            >
              <defs>
                <radialGradient id="axiom-protractor-glass" cx="50%" cy="70%" r="72%">
                  <stop
                    offset="0%"
                    stopColor={isDark ? "rgba(56, 189, 248, 0.22)" : "rgba(255, 255, 255, 0.84)"}
                  />
                  <stop
                    offset="65%"
                    stopColor={isDark ? "rgba(30, 64, 175, 0.34)" : "rgba(219, 234, 254, 0.72)"}
                  />
                  <stop
                    offset="100%"
                    stopColor={isDark ? "rgba(30, 58, 138, 0.56)" : "rgba(147, 197, 253, 0.82)"}
                  />
                </radialGradient>
              </defs>

              {/* Translucent beveled acrylic semicircle body */}
              <path
                d="M 10,150 A 140,140 0 0,1 290,150 L 10,150 Z"
                fill="url(#axiom-protractor-glass)"
                stroke={isDark ? "#38bdf8" : "#2563eb"}
                strokeWidth="2.5"
              />
              {/* Inner specular arc rim */}
              <path
                d="M 38,150 A 112,112 0 0,1 262,150"
                fill="none"
                stroke={isDark ? "rgba(186,230,253,0.42)" : "rgba(255,255,255,0.75)"}
                strokeWidth="2"
              />
              {/* Crosshair origin */}
              <circle cx="150" cy="150" r="4.5" fill={isDark ? "#38bdf8" : "#1d4ed8"} />
              <line
                x1="138"
                y1="150"
                x2="162"
                y2="150"
                stroke={isDark ? "#bae6fd" : "#1d4ed8"}
                strokeWidth="1.5"
              />
              <line
                x1="150"
                y1="138"
                x2="150"
                y2="150"
                stroke={isDark ? "#bae6fd" : "#1d4ed8"}
                strokeWidth="1.5"
              />

              {/* Degree ticks 0..180 */}
              {Array.from({ length: 37 }).map((_, idx) => {
                const deg = idx * 5;
                const rad = (-deg * Math.PI) / 180;
                const isMajor = deg % 30 === 0;
                const isTen = deg % 10 === 0;
                const outerR = 140;
                const innerR = isMajor ? 117 : isTen ? 125 : 132;
                const x1 = 150 + Math.cos(rad) * outerR;
                const y1 = 150 + Math.sin(rad) * outerR;
                const x2 = 150 + Math.cos(rad) * innerR;
                const y2 = 150 + Math.sin(rad) * innerR;
                const tx = 150 + Math.cos(rad) * 102;
                const ty = 150 + Math.sin(rad) * 102;
                const strokeColor = isDark ? "#e0f2fe" : "#1e3a8a";
                return (
                  <g key={deg}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={strokeColor}
                      strokeWidth={isMajor ? 1.8 : 0.9}
                    />
                    {isMajor && (
                      <text
                        x={tx}
                        y={ty + 3}
                        fontSize="10.5"
                        fontWeight="700"
                        textAnchor="middle"
                        fill={strokeColor}
                      >
                        {deg}°
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Interactive Ray Arm */}
              {(() => {
                const rayRad = (-protractorRayDeg * Math.PI) / 180;
                const rx = 150 + Math.cos(rayRad) * 145;
                const ry = 150 + Math.sin(rayRad) * 145;
                return (
                  <g>
                    <line
                      x1="150"
                      y1="150"
                      x2={rx}
                      y2={ry}
                      stroke="#10b981"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={rx}
                      cy={ry}
                      r="10"
                      fill="#10b981"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      className="cursor-grab pointer-events-auto"
                      style={{ pointerEvents: "auto", touchAction: "none" }}
                      onPointerDown={(e) => startDrag(e, "protractor", "ray")}
                    />
                  </g>
                );
              })()}
            </svg>

            {/* Baseline Rotation Jewel */}
            <button
              type="button"
              title="Rotate protractor baseline"
              onPointerDown={(e) => startDrag(e, "protractor", "rotate")}
              style={{ touchAction: "none" }}
              className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg flex items-center justify-center border-2 border-white cursor-grab touch-none"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Floating zoom-independent 3D Studio HUD Pill */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: protractorScreen.x,
              top: safeProtractorHudY,
              transform: "translate(-50%, 0)",
              touchAction: "none",
            }}
            className={`pointer-events-auto fixed flex items-center gap-1.5 px-2.5 py-1 rounded-full shadow-lg text-[11px] font-semibold whitespace-nowrap ${hudPillCls}`}
          >
            <span className="font-mono font-bold text-emerald-500 px-1">
              {protractorRayDeg}°
            </span>
            <button
              type="button"
              onClick={stampProtractorAngle}
              title="Stamp angle rays onto board"
              className="px-2.5 py-1 rounded-full studio-accent-pill text-[10px] font-bold flex items-center gap-1"
            >
              <PenLine className="w-3 h-3" />
              <span>Stamp Angle</span>
            </button>
            <button
              type="button"
              onClick={() => updateProtractor({ angle: 0 })}
              title="Reset baseline to 0°"
              className={`p-1 rounded-full ${
                isDark ? "hover:bg-slate-700" : "hover:bg-slate-200/70"
              }`}
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => updateProtractor({ visible: false })}
              title="Close Protractor"
              className="p-1 rounded-full text-red-500 hover:bg-red-500/15"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}

      {/* ===================== VIRTUAL 3D COMPASS ===================== */}
      {compass.visible && (
        <>
          <div
            style={{
              left: compassScreen.x,
              top: compassScreen.y,
              touchAction: "none",
            }}
            className="pointer-events-auto fixed touch-none"
          >
            {/* Dashed Radius Guide Circle (true canvas ratio!) */}
            <div
              style={{
                width: compassR * 2,
                height: compassR * 2,
                transform: "translate(-50%, -50%)",
              }}
              className="absolute left-0 top-0 rounded-full border-2 border-dashed border-violet-500/55 pointer-events-none"
            />

            {/* Mechanical Compass Legs SVG */}
            {(() => {
              const midX = tipX / 2;
              const hingeY = -Math.max(48, compassR * 0.58);
              const legStroke = isDark ? "#c4b5fd" : "#4c1d95";
              const metalLeg = isDark ? "#94a3b8" : "#475569";
              return (
                <svg
                  className="absolute left-0 top-0 overflow-visible pointer-events-none"
                  width="4"
                  height="4"
                >
                  {/* Steel needle leg */}
                  <line
                    x1={0}
                    y1={0}
                    x2={midX}
                    y2={hingeY}
                    stroke={metalLeg}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  {/* Graphite arm leg */}
                  <line
                    x1={tipX}
                    y1={tipY}
                    x2={midX}
                    y2={hingeY}
                    stroke={legStroke}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  {/* Top hinge rivet */}
                  <circle
                    cx={midX}
                    cy={hingeY}
                    r="6.5"
                    fill="#7c3aed"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                </svg>
              );
            })()}

            {/* Center Needle Point (Drag to move) */}
            <button
              type="button"
              onPointerDown={(e) => startDrag(e, "compass", "move")}
              title="Drag center needle point to position compass"
              style={{ touchAction: "none" }}
              className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900 text-white border-2 border-white shadow-lg flex items-center justify-center cursor-move touch-none"
            >
              <Compass className="w-4 h-4" />
            </button>

            {/* Rotating Lead Pencil Tip (Drag to resize radius & orbit) */}
            <button
              type="button"
              onPointerDown={(e) => startDrag(e, "compass", "radius")}
              title="Drag tip to adjust compass radius"
              style={{
                left: tipX,
                top: tipY,
                touchAction: "none",
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-purple-700 text-white border-2 border-white shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
            >
              <PenLine className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Floating zoom-independent 3D Studio HUD Pill for Compass */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: compassScreen.x,
              top: Math.max(66, compassScreen.y - Math.max(62, compassR * 0.58) - 28),
              transform: "translate(-50%, -100%)",
              touchAction: "none",
            }}
            className={`pointer-events-auto fixed flex items-center gap-1.5 px-2.5 py-1 rounded-full shadow-lg text-[11px] font-semibold whitespace-nowrap ${hudPillCls}`}
          >
            <span className="font-mono text-[10px] font-bold text-violet-500 px-1">
              r = {(compass.radius / 100).toFixed(2)}u
            </span>
            <button
              type="button"
              onClick={stampCompassCircle}
              title="Draw precision circle at compass radius"
              className="px-2.5 py-1 rounded-full bg-gradient-to-r from-violet-600 to-purple-600 hover:brightness-110 text-white text-[10px] font-bold shadow-sm"
            >
              Draw Circle
            </button>
            <button
              type="button"
              onClick={() => updateCompass({ visible: false })}
              title="Close Compass"
              className="p-1 rounded-full text-red-500 hover:bg-red-500/15"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
