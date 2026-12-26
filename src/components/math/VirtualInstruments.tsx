"use client";

import React, { useEffect, useRef, useState } from "react";
import { Compass, Magnet, PenLine, RotateCw, X } from "lucide-react";
import { generateId, randomSeed, snapAngle, worldToScreen } from "@/engine/geometry";
import { LineElement, ShapeElement } from "@/engine/types";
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
  } = useBoardStore();

  const { viewport } = doc;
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
          ? { x: protractor.x, y: protractor.y, angle: protractor.angle, radius: protractor.radius }
          : { x: compass.x, y: compass.y, angle: compass.angle, radius: compass.radius };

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

  const handlePointerMove = (e: PointerEvent | React.PointerEvent) => {
    const d = dragModeRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    e.stopPropagation();
    const dxWorld = (e.clientX - d.startClientX) / viewport.zoom;
    const dyWorld = (e.clientY - d.startClientY) / viewport.zoom;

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

    const centerScreen = worldToScreen(
      { x: d.origX, y: d.origY },
      viewport
    );
    const angleFromCenter = Math.atan2(
      e.clientY - centerScreen.y,
      e.clientX - centerScreen.x
    );

    if (d.mode === "rotate") {
      const snapped = e.shiftKey ? snapAngle(angleFromCenter, 15) : angleFromCenter;
      if (d.instrument === "ruler") updateRuler({ angle: snapped });
      if (d.instrument === "protractor") updateProtractor({ angle: snapped });
    } else if (d.mode === "radius" && d.instrument === "compass") {
      const distScreen = Math.hypot(
        e.clientX - centerScreen.x,
        e.clientY - centerScreen.y
      );
      const nextRadius = Math.max(30, Math.min(480, distScreen / viewport.zoom));
      updateCompass({ radius: nextRadius, angle: angleFromCenter });
    } else if (d.mode === "ray" && d.instrument === "protractor") {
      const rel = angleFromCenter - protractor.angle;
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

  const stampCompassCircle = () => {
    const now = Date.now();
    const r = compass.radius;
    const el: ShapeElement = {
      id: generateId(),
      type: "shape",
      shapeKind: "ellipse",
      x: compass.x - r,
      y: compass.y - r,
      width: r * 2,
      height: r * 2,
      rotation: 0,
      strokeColor: toolOptions.strokeColor,
      fillColor: "transparent",
      strokeWidth: toolOptions.strokeWidth,
      opacity: 1,
      renderStyle: "precision",
      locked: false,
      seed: randomSeed(),
      createdAt: now,
      updatedAt: now,
      strokeDash: "solid",
      showAnnotations: true,
    };
    addElement(el, true);
  };

  const stampRulerLine = () => {
    const now = Date.now();
    const half = ruler.length / 2;
    const topEdge = -28;
    const cos = Math.cos(ruler.angle);
    const sin = Math.sin(ruler.angle);
    const startX = ruler.x + -half * cos - topEdge * sin;
    const startY = ruler.y + -half * sin + topEdge * cos;
    const endX = ruler.x + half * cos - topEdge * sin;
    const endY = ruler.y + half * sin + topEdge * cos;

    const minX = Math.min(startX, endX);
    const minY = Math.min(startY, endY);
    const line: LineElement = {
      id: generateId(),
      type: "line",
      x: minX,
      y: minY,
      width: Math.max(4, Math.abs(endX - startX)),
      height: Math.max(4, Math.abs(endY - startY)),
      rotation: 0,
      strokeColor: toolOptions.strokeColor,
      fillColor: "transparent",
      strokeWidth: toolOptions.strokeWidth,
      opacity: 1,
      renderStyle: "precision",
      locked: false,
      seed: randomSeed(),
      createdAt: now,
      updatedAt: now,
      points: [
        { x: startX - minX, y: startY - minY },
        { x: endX - minX, y: endY - minY },
      ],
      startMarker: "none",
      endMarker: "none",
      strokeDash: "solid",
      showLength: true,
    };
    addElement(line, true);
  };

  const stampProtractorAngle = () => {
    const now = Date.now();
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
        opacity: 1,
        renderStyle: "precision",
        locked: false,
        seed: randomSeed(),
        createdAt: now,
        updatedAt: now,
        points: [
          { x: protractor.x - minX, y: protractor.y - minY },
          { x: ex - minX, y: ey - minY },
        ],
        startMarker: "dot",
        endMarker: "arrow",
        strokeDash: "solid",
        label,
      };
    };

    addElements([makeRay(baseAngle), makeRay(rayAngle, `${protractorRayDeg}°`)], true);
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-20"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* VIRTUAL RULER */}
      {ruler.visible &&
        (() => {
          const pos = worldToScreen({ x: ruler.x, y: ruler.y }, viewport);
          const deg = Math.round(((ruler.angle * 180) / Math.PI) % 360);
          const pxLen = Math.max(220, ruler.length * viewport.zoom);
          const pxH = Math.max(46, 56 * viewport.zoom);
          const unitStep = 100 * viewport.zoom; // 1 unit = 100 world px
          const totalUnits = Math.floor(ruler.length / 100);

          return (
            <div
              style={{
                position: "absolute",
                left: pos.x,
                top: pos.y,
                width: pxLen,
                height: pxH,
                transform: `translate(-50%, -50%) rotate(${ruler.angle}rad)`,
                pointerEvents: "auto",
                touchAction: "none",
              }}
              onPointerDown={(e) => startDrag(e, "ruler", "move")}
              className="rounded-md border border-amber-500/70 bg-amber-100/75 backdrop-blur-[2px] shadow-lg cursor-grab active:cursor-grabbing select-none text-slate-800 touch-none"
            >
              {/* Tick marks along top edge */}
              <svg width={pxLen} height={pxH} className="w-full h-full block">
                {Array.from({ length: totalUnits * 10 + 1 }).map((_, idx) => {
                  const x = (idx / 10) * unitStep;
                  if (x > pxLen - 2) return null;
                  const isMajor = idx % 10 === 0;
                  const isMid = idx % 5 === 0 && !isMajor;
                  const tickH = isMajor ? 16 : isMid ? 11 : 6;
                  return (
                    <g key={idx}>
                      <line
                        x1={x}
                        y1={0}
                        x2={x}
                        y2={tickH}
                        stroke="#475569"
                        strokeWidth={isMajor ? 1.5 : 1}
                      />
                      {isMajor && (
                        <text
                          x={x + 3}
                          y={26}
                          fontSize="10"
                          fontWeight="600"
                          fill="#334155"
                        >
                          {idx / 10}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Center controls */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute inset-x-0 bottom-1 flex items-center justify-center gap-1.5 text-[10px]"
              >
                <span className="px-1.5 py-0.5 rounded bg-white/80 font-mono-code font-semibold">
                  {deg}°
                </span>
                <button
                  type="button"
                  title="Snap Pen/Line to Ruler Edge"
                  onClick={() => updateRuler({ snapEnabled: !ruler.snapEnabled })}
                  className={`px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 font-medium ${
                    ruler.snapEnabled
                      ? "bg-blue-600 text-white"
                      : "bg-white/80 text-slate-600"
                  }`}
                >
                  <Magnet className="w-3 h-3" /> Snap
                </button>
                <button
                  type="button"
                  title="Stamp Straight Line Along Ruler"
                  onClick={stampRulerLine}
                  className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-0.5 font-medium"
                >
                  <PenLine className="w-3 h-3" /> Draw
                </button>
                <button
                  type="button"
                  onClick={() => updateRuler({ visible: false })}
                  className="p-0.5 rounded bg-white/80 hover:bg-red-100 text-slate-700"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {/* Rotate Handle */}
              <div
                title="Drag to rotate ruler (Shift snaps 15°)"
                onPointerDown={(e) => startDrag(e, "ruler", "rotate")}
                style={{ touchAction: "none" }}
                className="absolute -right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-amber-500 text-white shadow flex items-center justify-center cursor-pointer hover:bg-amber-600 touch-none"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </div>
            </div>
          );
        })()}

      {/* VIRTUAL PROTRACTOR */}
      {protractor.visible &&
        (() => {
          const pos = worldToScreen(
            { x: protractor.x, y: protractor.y },
            viewport
          );
          const r = protractor.radius * viewport.zoom;
          const rayRad = (-protractorRayDeg * Math.PI) / 180;
          const rayX = r + Math.cos(rayRad) * r;
          const rayY = r + Math.sin(rayRad) * r;

          return (
            <div
              style={{
                position: "absolute",
                left: pos.x,
                top: pos.y,
                width: r * 2,
                height: r + 28,
                transform: `translate(-${r}px, -${r}px) rotate(${protractor.angle}rad)`,
                transformOrigin: `${r}px ${r}px`,
                pointerEvents: "auto",
                touchAction: "none",
              }}
              onPointerDown={(e) => startDrag(e, "protractor", "move")}
              className="cursor-grab active:cursor-grabbing select-none touch-none"
            >
              <svg width={r * 2} height={r + 28} className="overflow-visible">
                {/* Semicircle translucent body */}
                <path
                  d={`M 0,${r} A ${r},${r} 0 0,1 ${r * 2},${r} Z`}
                  fill="rgba(219, 234, 254, 0.72)"
                  stroke="rgba(37, 99, 235, 0.85)"
                  strokeWidth={1.75}
                />
                {/* Angle degree ticks */}
                {Array.from({ length: 37 }).map((_, i) => {
                  const deg = i * 5;
                  const rad = (-deg * Math.PI) / 180;
                  const major = deg % 15 === 0;
                  const inner = r - (major ? 14 : 8);
                  const x1 = r + Math.cos(rad) * inner;
                  const y1 = r + Math.sin(rad) * inner;
                  const x2 = r + Math.cos(rad) * r;
                  const y2 = r + Math.sin(rad) * r;
                  return (
                    <g key={deg}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#1e40af"
                        strokeWidth={major ? 1.4 : 0.8}
                      />
                      {deg % 30 === 0 && (
                        <text
                          x={r + Math.cos(rad) * (r - 24)}
                          y={r + Math.sin(rad) * (r - 24) + 3}
                          fontSize="9"
                          fontWeight="600"
                          textAnchor="middle"
                          fill="#1e3a8a"
                        >
                          {deg}°
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Interactive measurement ray */}
                <line
                  x1={r}
                  y1={r}
                  x2={rayX}
                  y2={rayY}
                  stroke="#dc2626"
                  strokeWidth={2}
                />
                <circle
                  cx={rayX}
                  cy={rayY}
                  r={10}
                  fill="#dc2626"
                  stroke="#fff"
                  strokeWidth={1.5}
                  style={{ touchAction: "none" }}
                  className="cursor-pointer touch-none"
                  onPointerDown={(e) => startDrag(e, "protractor", "ray")}
                />
                {/* Vertex pivot */}
                <circle cx={r} cy={r} r={4.5} fill="#1d4ed8" />
              </svg>

              {/* Controls strip */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute bottom-0 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/95 border border-blue-200 shadow text-[11px] text-slate-800 whitespace-nowrap"
              >
                <span className="font-mono-code font-bold text-red-600">
                  {protractorRayDeg}°
                </span>
                <button
                  type="button"
                  onClick={stampProtractorAngle}
                  className="px-1.5 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-medium"
                >
                  Stamp Angle
                </button>
                <button
                  type="button"
                  title="Drag to rotate baseline"
                  onPointerDown={(e) => startDrag(e, "protractor", "rotate")}
                  className="p-0.5 rounded bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => updateProtractor({ visible: false })}
                  className="p-0.5 rounded hover:bg-red-100"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })()}

      {/* VIRTUAL COMPASS */}
      {compass.visible &&
        (() => {
          const pos = worldToScreen({ x: compass.x, y: compass.y }, viewport);
          const r = compass.radius * viewport.zoom;
          const tipX = Math.cos(compass.angle) * r;
          const tipY = Math.sin(compass.angle) * r;

          return (
            <div
                style={{
                  position: "absolute",
                  left: pos.x,
                  top: pos.y,
                  pointerEvents: "auto",
                  touchAction: "none",
                }}
                className="select-none touch-none"
            >
              {/* Preview dashed circle */}
              <svg
                width={r * 2 + 20}
                height={r * 2 + 20}
                style={{
                  position: "absolute",
                  left: -(r + 10),
                  top: -(r + 10),
                  pointerEvents: "none",
                }}
              >
                <circle
                  cx={r + 10}
                  cy={r + 10}
                  r={r}
                  fill="none"
                  stroke="rgba(124, 58, 237, 0.45)"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
                <line
                  x1={r + 10}
                  y1={r + 10}
                  x2={r + 10 + tipX}
                  y2={r + 10 + tipY}
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                />
              </svg>

              {/* Pivot handle */}
              <div
                title="Drag compass pivot"
                onPointerDown={(e) => startDrag(e, "compass", "move")}
                style={{ touchAction: "none" }}
                className="w-7 h-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600 text-white shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing ring-2 ring-white touch-none"
              >
                <Compass className="w-4 h-4" />
              </div>

              {/* Radius pencil handle */}
              <div
                title="Drag to set compass radius"
                style={{
                  position: "absolute",
                  left: tipX,
                  top: tipY,
                  touchAction: "none",
                }}
                onPointerDown={(e) => startDrag(e, "compass", "radius")}
                className="w-7 h-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500 border-2 border-white shadow cursor-ew-resize touch-none"
              />

              {/* Floating action pill */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute top-5 left-0 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 border border-violet-200 shadow-lg text-[11px] text-slate-800 whitespace-nowrap"
              >
                <span className="font-mono-code font-semibold text-violet-700">
                  r = {(compass.radius / 100).toFixed(2)} u
                </span>
                <button
                  type="button"
                  onClick={stampCompassCircle}
                  className="px-2 py-0.5 rounded bg-violet-600 hover:bg-violet-700 text-white font-medium"
                >
                  Draw Circle
                </button>
                <button
                  type="button"
                  onClick={() => updateCompass({ visible: false })}
                  className="p-0.5 rounded hover:bg-red-100"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
