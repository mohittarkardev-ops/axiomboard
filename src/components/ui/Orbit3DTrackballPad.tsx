"use client";

import React, { useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

interface Orbit3DTrackballPadProps {
  yaw: number;
  pitch: number;
  isDark?: boolean;
  variant?: "orb" | "pad";
  onOrbitStart: () => void;
  onOrbitChange: (nextYaw: number, nextPitch: number) => void;
  onOrbitEnd: (moved: boolean) => void;
  onSnapAngle?: (yaw: number, pitch: number) => void;
  onResetIso?: () => void;
}

const MIN_PITCH = -Math.PI / 2 + 0.05;
const MAX_PITCH = Math.PI / 2 - 0.05;

function clampPitch(p: number): number {
  return Math.max(MIN_PITCH, Math.min(MAX_PITCH, p));
}

function normalizeDeg(rad: number): number {
  const deg = Math.round((rad * 180) / Math.PI) % 360;
  return deg > 180 ? deg - 360 : deg < -180 ? deg + 360 : deg;
}

/** Match Three.js Euler order "XYZ" (Rx(pitch) * Ry(yaw)) exactly. */
function projectUnitPoint(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  radius: number
): { sx: number; sy: number; depth: number } {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const x1 = x * cy + z * sy;
  const y1 = y;
  const z1 = -x * sy + z * cy;

  const x2 = x1;
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;

  return {
    sx: 50 + x2 * radius,
    sy: 50 - y2 * radius,
    depth: z2,
  };
}

interface RingSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  front: boolean;
  color: string;
}

function buildProjectedRing(
  axis: "x" | "y" | "z",
  yaw: number,
  pitch: number,
  radius: number,
  color: string,
  steps = 36
): RingSegment[] {
  const segs: RingSegment[] = [];
  let prev: { sx: number; sy: number; depth: number } | null = null;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const pt =
      axis === "y"
        ? projectUnitPoint(c, 0, s, yaw, pitch, radius)
        : axis === "x"
          ? projectUnitPoint(0, c, s, yaw, pitch, radius)
          : projectUnitPoint(c, s, 0, yaw, pitch, radius);
    if (prev) {
      segs.push({
        x1: prev.sx,
        y1: prev.sy,
        x2: pt.sx,
        y2: pt.sy,
        front: (prev.depth + pt.depth) * 0.5 >= 0,
        color,
      });
    }
    prev = pt;
  }
  return segs;
}

interface AxisPole {
  id: string;
  label: string;
  sx: number;
  sy: number;
  depth: number;
  color: string;
  positive: boolean;
  snapYaw?: number;
  snapPitch?: number;
}

/**
 * 3D Crystal Gimbal Trackball Controller.
 * Projects true 3D meridian rings and X/Y/Z axis poles synced in 1:1 lockstep with Three.js
 * so left-standing smart-board teachers can smoothly spin any active 3D shape.
 */
export const Orbit3DTrackballPad: React.FC<Orbit3DTrackballPadProps> = ({
  yaw,
  pitch,
  isDark = false,
  variant = "pad",
  onOrbitStart,
  onOrbitChange,
  onOrbitEnd,
  onSnapAngle,
  onResetIso,
}) => {
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origYaw: number;
    origPitch: number;
    moved: boolean;
  } | null>(null);

  const sensitivity = variant === "orb" ? 0.024 : 0.022;
  const sphereR = variant === "orb" ? 39 : 36;

  const { backSegs, frontSegs, poles, origin } = useMemo(() => {
    const allSegs = [
      ...buildProjectedRing("y", yaw, pitch, sphereR, "#10b981", 32), // Equator (Emerald)
      ...buildProjectedRing("x", yaw, pitch, sphereR, "#38bdf8", 28), // Meridian X (Sky)
      ...buildProjectedRing("z", yaw, pitch, sphereR, "#a78bfa", 28), // Meridian Z (Violet)
    ];

    const poleDefs: {
      id: string;
      label: string;
      vec: [number, number, number];
      color: string;
      positive: boolean;
      snapYaw?: number;
      snapPitch?: number;
    }[] = [
      {
        id: "+x",
        label: "X",
        vec: [1, 0, 0],
        color: "#ef4444",
        positive: true,
        snapYaw: -Math.PI / 2,
        snapPitch: 0,
      },
      {
        id: "-x",
        label: "",
        vec: [-1, 0, 0],
        color: "#ef4444",
        positive: false,
        snapYaw: Math.PI / 2,
        snapPitch: 0,
      },
      {
        id: "+y",
        label: "Y",
        vec: [0, 1, 0],
        color: "#10b981",
        positive: true,
        snapYaw: 0,
        snapPitch: Math.PI / 2 - 0.05,
      },
      {
        id: "-y",
        label: "",
        vec: [0, -1, 0],
        color: "#10b981",
        positive: false,
        snapYaw: 0,
        snapPitch: -Math.PI / 2 + 0.05,
      },
      {
        id: "+z",
        label: "Z",
        vec: [0, 0, 1],
        color: "#8b5cf6",
        positive: true,
        snapYaw: 0,
        snapPitch: 0,
      },
      {
        id: "-z",
        label: "",
        vec: [0, 0, -1],
        color: "#8b5cf6",
        positive: false,
        snapYaw: Math.PI,
        snapPitch: 0,
      },
    ];

    const projectedPoles: AxisPole[] = poleDefs
      .map((p) => {
        const pr = projectUnitPoint(
          p.vec[0],
          p.vec[1],
          p.vec[2],
          yaw,
          pitch,
          sphereR
        );
        return {
          id: p.id,
          label: p.label,
          sx: pr.sx,
          sy: pr.sy,
          depth: pr.depth,
          color: p.color,
          positive: p.positive,
          snapYaw: p.snapYaw,
          snapPitch: p.snapPitch,
        };
      })
      .sort((a, b) => a.depth - b.depth);

    return {
      backSegs: allSegs.filter((s) => !s.front),
      frontSegs: allSegs.filter((s) => s.front),
      poles: projectedPoles,
      origin: { sx: 50, sy: 50 },
    };
  }, [yaw, pitch, sphereR]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture failures
    }
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origYaw: yaw,
      origPitch: pitch,
      moved: false,
    };
    setDragging(true);
    onOrbitStart();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) >= 4) {
      st.moved = true;
    }
    if (!st.moved) return;
    const nextYaw = st.origYaw + dx * sensitivity;
    const nextPitch = clampPitch(st.origPitch + dy * sensitivity);
    onOrbitChange(nextYaw, nextPitch);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    const didMove = st.moved;
    dragRef.current = null;
    setDragging(false);
    onOrbitEnd(didMove);
  };

  const yawDeg = normalizeDeg(yaw);
  const pitchDeg = Math.round((pitch * 180) / Math.PI);

  const renderGimbalSvg = (sizePx: number, interactivePoles: boolean) => (
    <svg
      viewBox="0 0 100 100"
      width={sizePx}
      height={sizePx}
      className="block overflow-visible select-none"
    >
      <defs>
        <radialGradient id={`orb-glass-${variant}`} cx="34%" cy="30%" r="68%">
          <stop
            offset="0%"
            stopColor={isDark ? "#475569" : "#ffffff"}
            stopOpacity={isDark ? "0.45" : "0.95"}
          />
          <stop
            offset="55%"
            stopColor={isDark ? "#1e293b" : "#e2e8f0"}
            stopOpacity={isDark ? "0.6" : "0.55"}
          />
          <stop
            offset="100%"
            stopColor={isDark ? "#020617" : "#94a3b8"}
            stopOpacity={isDark ? "0.85" : "0.38"}
          />
        </radialGradient>
      </defs>

      {/* Outer Crystal Sphere Body */}
      <circle
        cx="50"
        cy="50"
        r={sphereR + 2}
        fill={`url(#orb-glass-${variant})`}
        stroke={dragging ? "#7c3aed" : isDark ? "#334155" : "#cbd5e1"}
        strokeWidth={dragging ? "2" : "1.2"}
      />

      {/* Back Hemisphere Arcs */}
      {backSegs.map((s, idx) => (
        <line
          key={`b-${idx}`}
          x1={s.x1}
          y1={s.y1}
          x2={s.x2}
          y2={s.y2}
          stroke={s.color}
          strokeOpacity="0.22"
          strokeWidth="1"
          strokeLinecap="round"
        />
      ))}

      {/* Back Axis Sticks */}
      {poles
        .filter((p) => p.depth < 0)
        .map((p) => (
          <g key={`stick-b-${p.id}`}>
            <line
              x1={origin.sx}
              y1={origin.sy}
              x2={p.sx}
              y2={p.sy}
              stroke={p.color}
              strokeOpacity={p.positive ? "0.45" : "0.22"}
              strokeWidth={p.positive ? "2" : "1.2"}
              strokeLinecap="round"
            />
            <circle
              cx={p.sx}
              cy={p.sy}
              r={p.positive ? 5.5 : 3.2}
              fill={p.color}
              fillOpacity={p.positive ? 0.55 : 0.3}
            />
          </g>
        ))}

      {/* Front Hemisphere Arcs */}
      {frontSegs.map((s, idx) => (
        <line
          key={`f-${idx}`}
          x1={s.x1}
          y1={s.y1}
          x2={s.x2}
          y2={s.y2}
          stroke={s.color}
          strokeOpacity="0.82"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
      ))}

      {/* Front Axis Sticks & Interactive Poles */}
      {poles
        .filter((p) => p.depth >= 0)
        .map((p) => {
          const canSnap =
            interactivePoles &&
            onSnapAngle &&
            p.snapYaw !== undefined &&
            p.snapPitch !== undefined;
          return (
            <g
              key={`stick-f-${p.id}`}
              style={canSnap ? { cursor: "pointer" } : undefined}
              onPointerDown={(e) => {
                if (!canSnap) return;
                e.stopPropagation();
                onSnapAngle(p.snapYaw!, p.snapPitch!);
              }}
            >
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={p.sx}
                y2={p.sy}
                stroke={p.color}
                strokeOpacity={p.positive ? "0.92" : "0.4"}
                strokeWidth={p.positive ? "2.4" : "1.4"}
                strokeLinecap="round"
              />
              {canSnap && (
                <circle cx={p.sx} cy={p.sy} r={11} fill="transparent" />
              )}
              <circle
                cx={p.sx}
                cy={p.sy}
                r={p.positive ? (variant === "orb" ? 6.8 : 7.4) : 4}
                fill={p.color}
                fillOpacity={p.positive ? 1 : 0.55}
                stroke="#ffffff"
                strokeWidth={p.positive ? "1.2" : "0.8"}
              />
              {p.positive && p.label && (
                <text
                  x={p.sx}
                  y={p.sy + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  fontSize="7.5"
                  fontWeight="800"
                  className="pointer-events-none"
                >
                  {p.label}
                </text>
              )}
            </g>
          );
        })}

      {/* Specular Glass Highlight */}
      <ellipse
        cx="37"
        cy="31"
        rx="13"
        ry="7"
        transform="rotate(-28 37 31)"
        fill="#ffffff"
        fillOpacity={isDark ? "0.14" : "0.52"}
        className="pointer-events-none"
      />
    </svg>
  );

  if (variant === "orb") {
    return (
      <div className="flex items-center gap-1.5">
        <div
          role="application"
          tabIndex={0}
          aria-label={`Drag to rotate 3D solid (Yaw ${yawDeg}°, Pitch ${pitchDeg}°)`}
          title="Swipe crystal sphere to rotate 3D shape from left side"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          style={{ touchAction: "none" }}
          className={`relative w-14 h-14 rounded-full flex items-center justify-center backdrop-blur-md border shadow-lg cursor-grab active:cursor-grabbing transition-transform ${
            dragging ? "scale-105 ring-2 ring-violet-500/50" : "hover:scale-[1.03]"
          } ${
            isDark
              ? "bg-slate-900/90 border-slate-700/90"
              : "bg-white/92 border-slate-200/95"
          }`}
        >
          {renderGimbalSvg(48, false)}
        </div>
        {dragging && (
          <div
            className={`px-2 py-1 rounded-xl border text-[10px] font-mono-code font-semibold tabular-nums shadow-md backdrop-blur-md ${
              isDark
                ? "bg-slate-900/95 border-slate-700 text-violet-300"
                : "bg-white/95 border-slate-200 text-violet-700"
            }`}
          >
            {yawDeg}° · {pitchDeg}°
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border p-2 ${
        isDark
          ? "border-slate-700/80 bg-slate-800/55"
          : "border-slate-200/90 bg-slate-50/85"
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          3D Trackball
        </span>
        <div className="flex items-center gap-1">
          <span className="text-[9.5px] font-mono-code tabular-nums opacity-70">
            {yawDeg}° · {pitchDeg}°
          </span>
          {onResetIso && (
            <button
              type="button"
              onClick={onResetIso}
              title="Reset Isometric Angle"
              aria-label="Reset Isometric Angle"
              className={`p-0.5 rounded-md transition-colors ${
                isDark
                  ? "hover:bg-slate-700 text-slate-300"
                  : "hover:bg-slate-200/80 text-slate-600"
              }`}
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col items-center">
        <div
          role="application"
          tabIndex={0}
          aria-label="3D Trackball Orbit Pad"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          style={{ touchAction: "none" }}
          className="relative flex items-center justify-center cursor-grab active:cursor-grabbing rounded-full"
        >
          {renderGimbalSvg(96, true)}
        </div>
        <span className="mt-1 text-[9px] font-medium opacity-55">
          {dragging ? "Rotating 3D..." : "Swipe sphere · Tap X / Y / Z"}
        </span>
      </div>
    </div>
  );
};
