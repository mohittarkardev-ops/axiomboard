"use client";

import React from "react";
import { BoundingBox } from "@/engine/geometry";

export type ResizeHandleKind =
  | "nw"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w"
  | "rotate"
  | "orbit3d";

interface SelectionHandlesProps {
  bounds: BoundingBox;
  rotation: number;
  zoom: number;
  showRotate?: boolean;
  showOrbit3D?: boolean;
  handleMode?: "all" | "corner" | "horizontal";
  onStartHandle: (e: React.PointerEvent, handle: ResizeHandleKind) => void;
}

export const SelectionHandles: React.FC<SelectionHandlesProps> = ({
  bounds,
  rotation,
  zoom,
  showRotate = true,
  showOrbit3D = false,
  handleMode = "all",
  onStartHandle,
}) => {
  const handleSize = 9 / zoom;
  const half = handleSize / 2;
  const hitSize = 24 / zoom;
  const hitHalf = hitSize / 2;
  const hitRadius = 15 / zoom;
  const strokeW = 1.5 / zoom;
  const rotOffset = 26 / zoom;

  const allHandles: { kind: ResizeHandleKind; x: number; y: number; cursor: string }[] = [
    { kind: "nw", x: bounds.x, y: bounds.y, cursor: "nwse-resize" },
    { kind: "n", x: bounds.x + bounds.width / 2, y: bounds.y, cursor: "ns-resize" },
    { kind: "ne", x: bounds.x + bounds.width, y: bounds.y, cursor: "nesw-resize" },
    { kind: "e", x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2, cursor: "ew-resize" },
    { kind: "se", x: bounds.x + bounds.width, y: bounds.y + bounds.height, cursor: "nwse-resize" },
    { kind: "s", x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height, cursor: "ns-resize" },
    { kind: "sw", x: bounds.x, y: bounds.y + bounds.height, cursor: "nesw-resize" },
    { kind: "w", x: bounds.x, y: bounds.y + bounds.height / 2, cursor: "ew-resize" },
  ];

  const handles =
    handleMode === "corner"
      ? allHandles.filter(
          (h) => h.kind === "nw" || h.kind === "ne" || h.kind === "se" || h.kind === "sw"
        )
      : handleMode === "horizontal"
        ? allHandles.filter((h) => h.kind === "w" || h.kind === "e")
        : allHandles;

  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;

  return (
    <g
      transform={
        rotation
          ? `rotate(${(rotation * 180) / Math.PI} ${cx} ${cy})`
          : undefined
      }
    >
      <rect
        x={bounds.x}
        y={bounds.y}
        width={bounds.width}
        height={bounds.height}
        fill="none"
        stroke="#2563eb"
        strokeWidth={strokeW}
        strokeDasharray={`${4 / zoom} ${3 / zoom}`}
        pointerEvents="none"
      />

      {showRotate && (
        <>
          <line
            x1={cx}
            y1={bounds.y}
            x2={cx}
            y2={bounds.y - rotOffset}
            stroke="#2563eb"
            strokeWidth={strokeW}
          />
          <g
            style={{ cursor: "grab", pointerEvents: "auto", touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              onStartHandle(e, "rotate");
            }}
          >
            <circle
              cx={cx}
              cy={bounds.y - rotOffset}
              r={hitRadius}
              fill="transparent"
            />
            <circle
              cx={cx}
              cy={bounds.y - rotOffset}
              r={handleSize * 0.65}
              fill="#ffffff"
              stroke="#2563eb"
              strokeWidth={strokeW}
              pointerEvents="none"
            />
          </g>
        </>
      )}

      {showOrbit3D && (
        <>
          <line
            x1={cx}
            y1={bounds.y + bounds.height}
            x2={cx}
            y2={bounds.y + bounds.height + rotOffset}
            stroke="#7c3aed"
            strokeWidth={strokeW}
          />
          <g
            style={{ cursor: "grab", pointerEvents: "auto", touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              onStartHandle(e, "orbit3d");
            }}
          >
            <circle
              cx={cx}
              cy={bounds.y + bounds.height + rotOffset}
              r={hitRadius}
              fill="transparent"
            />
            <circle
              cx={cx}
              cy={bounds.y + bounds.height + rotOffset}
              r={handleSize * 0.85}
              fill="#7c3aed"
              stroke="#ffffff"
              strokeWidth={strokeW}
              pointerEvents="none"
            />
            <ellipse
              cx={cx}
              cy={bounds.y + bounds.height + rotOffset}
              rx={handleSize * 0.52}
              ry={handleSize * 0.24}
              fill="none"
              stroke="#ffffff"
              strokeWidth={1.1 / zoom}
              pointerEvents="none"
            />
          </g>
        </>
      )}

      {handles.map((h) => (
        <g
          key={h.kind}
          style={{ cursor: h.cursor, pointerEvents: "auto", touchAction: "none" }}
          onPointerDown={(e) => {
            e.preventDefault();
            onStartHandle(e, h.kind);
          }}
        >
          <rect
            x={h.x - hitHalf}
            y={h.y - hitHalf}
            width={hitSize}
            height={hitSize}
            fill="transparent"
          />
          <rect
            x={h.x - half}
            y={h.y - half}
            width={handleSize}
            height={handleSize}
            rx={1.5 / zoom}
            fill="#ffffff"
            stroke="#2563eb"
            strokeWidth={strokeW}
            pointerEvents="none"
          />
        </g>
      ))}
    </g>
  );
};
