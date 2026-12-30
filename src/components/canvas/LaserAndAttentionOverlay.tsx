"use client";

import React, { useEffect, useRef } from "react";
import { GripHorizontal, X } from "lucide-react";
import { useBoardStore } from "@/store/useBoardStore";

export interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

interface LaserAndAttentionOverlayProps {
  laserPointsRef: React.MutableRefObject<LaserPoint[]>;
}

export const LaserAndAttentionOverlay: React.FC<LaserAndAttentionOverlayProps> = ({
  laserPointsRef,
}) => {
  const activeTool = useBoardStore((s) => s.activeTool);
  const spotlight = useBoardStore((s) => s.spotlight);
  const screenShade = useBoardStore((s) => s.screenShade);
  const updateSpotlight = useBoardStore((s) => s.updateSpotlight);
  const updateScreenShade = useBoardStore((s) => s.updateScreenShade);
  const laserCanvasRef = useRef<HTMLCanvasElement>(null);
  const draggingSpotRef = useRef<{ dx: number; dy: number } | null>(null);
  const draggingShadeRef = useRef(false);

  // Keep laser canvas buffer synchronized across window/orientation resizes
  useEffect(() => {
    const syncLaserSize = () => {
      const canvas = laserCanvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width || window.innerWidth);
      const h = Math.max(1, rect.height || window.innerHeight);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };
    syncLaserSize();
    window.addEventListener("resize", syncLaserSize);
    window.visualViewport?.addEventListener("resize", syncLaserSize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && laserCanvasRef.current) {
      ro = new ResizeObserver(syncLaserSize);
      ro.observe(laserCanvasRef.current);
    }
    return () => {
      window.removeEventListener("resize", syncLaserSize);
      window.visualViewport?.removeEventListener("resize", syncLaserSize);
      ro?.disconnect();
    };
  }, []);

  // On-demand laser trail loop: runs only while laser tool is active or trails are fading
  useEffect(() => {
    if (activeTool !== "laser" && laserPointsRef.current.length === 0) {
      const canvas = laserCanvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    let rafId = 0;
    let active = true;
    const draw = () => {
      if (!active) return;
      const canvas = laserCanvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(1, rect.width || window.innerWidth);
        const h = Math.max(1, rect.height || window.innerHeight);
        const targetW = Math.round(w * dpr);
        const targetH = Math.round(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
          ctx.clearRect(0, 0, w, h);

          const now = performance.now();
          const pts = laserPointsRef.current.filter((p) => now - p.t < 750);
          laserPointsRef.current = pts;

          if (pts.length > 1) {
            for (let i = 1; i < pts.length; i++) {
              const p0 = pts[i - 1];
              const p1 = pts[i];
              const age = (now - p1.t) / 750;
              const alpha = Math.max(0, 1 - age);
              ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
              ctx.lineWidth = Math.max(1.5, 6 * alpha);
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.stroke();
            }
          }
          if (pts.length > 0) {
            const head = pts[pts.length - 1];
            const alpha = Math.max(0, 1 - (now - head.t) / 750);
            ctx.fillStyle = `rgba(239, 68, 68, ${alpha})`;
            ctx.shadowColor = "#ef4444";
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(head.x, head.y, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
      }

      if (activeTool === "laser" || laserPointsRef.current.length > 0) {
        rafId = requestAnimationFrame(draw);
      } else {
        rafId = 0;
      }
    };
    rafId = requestAnimationFrame(draw);
    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [activeTool, laserPointsRef]);

  return (
    <>
      {/* Fading Laser Pointer Canvas */}
      <canvas
        ref={laserCanvasRef}
        className="pointer-events-none fixed inset-0 z-30 w-full h-full"
      />

      {/* SPOTLIGHT MASK */}
      {spotlight.active && (
        <div
          className="fixed inset-0 z-25 touch-none"
          style={{ pointerEvents: "auto", touchAction: "none" }}
          onPointerMove={(e) => {
            if (draggingSpotRef.current) {
              updateSpotlight({
                x: e.clientX - draggingSpotRef.current.dx,
                y: e.clientY - draggingSpotRef.current.dy,
              });
            }
          }}
          onPointerUp={() => {
            draggingSpotRef.current = null;
          }}
          onPointerCancel={() => {
            draggingSpotRef.current = null;
          }}
          onWheel={(e) => {
            const delta = e.deltaY < 0 ? 18 : -18;
            if (spotlight.shape === "circle") {
              updateSpotlight({
                radius: Math.max(60, Math.min(420, spotlight.radius + delta)),
              });
            } else {
              updateSpotlight({
                width: Math.max(140, Math.min(820, spotlight.width + delta * 1.4)),
                height: Math.max(90, Math.min(620, spotlight.height + delta)),
              });
            }
          }}
        >
          <svg className="w-full h-full block">
            <defs>
              <mask id="axiom-spotlight-mask">
                <rect width="100%" height="100%" fill="white" />
                {spotlight.shape === "circle" ? (
                  <circle
                    cx={spotlight.x}
                    cy={spotlight.y}
                    r={spotlight.radius}
                    fill="black"
                  />
                ) : (
                  <rect
                    x={spotlight.x - spotlight.width / 2}
                    y={spotlight.y - spotlight.height / 2}
                    width={spotlight.width}
                    height={spotlight.height}
                    rx={14}
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill={`rgba(2, 6, 23, ${spotlight.dimOpacity})`}
              mask="url(#axiom-spotlight-mask)"
            />
          </svg>

          {/* Draggable spotlight ring */}
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
              draggingSpotRef.current = {
                dx: e.clientX - spotlight.x,
                dy: e.clientY - spotlight.y,
              };
            }}
            onPointerUp={(e) => {
              draggingSpotRef.current = null;
              try {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              } catch {
                // Ignore
              }
            }}
            style={
              spotlight.shape === "circle"
                ? {
                    left: spotlight.x - spotlight.radius,
                    top: spotlight.y - spotlight.radius,
                    width: spotlight.radius * 2,
                    height: spotlight.radius * 2,
                    borderRadius: "9999px",
                    touchAction: "none",
                  }
                : {
                    left: spotlight.x - spotlight.width / 2,
                    top: spotlight.y - spotlight.height / 2,
                    width: spotlight.width,
                    height: spotlight.height,
                    borderRadius: "14px",
                    touchAction: "none",
                  }
            }
            className="absolute border-2 border-amber-400/95 shadow-[0_0_28px_rgba(251,191,36,0.42),inset_0_0_16px_rgba(255,255,255,0.16)] cursor-move touch-none"
          />

          {/* Spotlight controls bar */}
          <div className="fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 max-w-[calc(100vw-20px)] flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-full studio-glass-dark text-white text-xs shadow-xl border border-slate-700/80 whitespace-nowrap">
            <span className="text-amber-400 font-bold">Spotlight</span>
            <span className="hidden sm:inline opacity-70">Drag · Scroll to resize</span>
            <button
              type="button"
              onClick={() =>
                updateSpotlight({
                  shape: spotlight.shape === "circle" ? "rect" : "circle",
                })
              }
              className="px-2.5 py-0.5 rounded-full bg-slate-800/90 hover:bg-slate-700 border border-slate-600/60 text-[11px] font-medium"
            >
              {spotlight.shape === "circle" ? "Circle" : "Rectangle"}
            </button>
            <button
              type="button"
              onClick={() => updateSpotlight({ active: false })}
              aria-label="Close Spotlight"
              className="p-1 rounded-full hover:bg-red-500/20 text-red-400"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* SCREEN SHADE / STEP-BY-STEP CURTAIN */}
      {screenShade.active && (
        <div
          className="fixed inset-x-0 bottom-0 z-25 bg-slate-950/92 backdrop-blur-md border-t-4 border-emerald-500 shadow-2xl flex flex-col items-center"
          style={{ height: `${screenShade.coverage}%` }}
          onPointerMove={(e) => {
            if (!draggingShadeRef.current) return;
            const pct = Math.max(
              8,
              Math.min(92, ((window.innerHeight - e.clientY) / window.innerHeight) * 100)
            );
            updateScreenShade({ coverage: pct });
          }}
          onPointerUp={() => {
            draggingShadeRef.current = false;
          }}
        >
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
              draggingShadeRef.current = true;
            }}
            onPointerUp={(e) => {
              draggingShadeRef.current = false;
              try {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              } catch {
                // Ignore
              }
            }}
            onPointerCancel={() => {
              draggingShadeRef.current = false;
            }}
            style={{ touchAction: "none" }}
            className="-mt-4 px-3.5 sm:px-4 py-1.5 rounded-full studio-accent-pill text-xs font-semibold shadow-lg flex items-center gap-2 cursor-ns-resize touch-none border border-white/25"
          >
            <GripHorizontal className="w-4 h-4 shrink-0" />
            <span className="truncate">Reveal Curtain ({Math.round(screenShade.coverage)}%)</span>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => updateScreenShade({ active: false })}
              aria-label="Close Reveal Curtain"
              className="ml-0.5 p-0.5 rounded-full hover:bg-black/20"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 px-4 text-center flex items-center justify-center text-slate-400 text-xs select-none">
            Drag handle down to reveal solution steps progressively
          </div>
        </div>
      )}
    </>
  );
};
