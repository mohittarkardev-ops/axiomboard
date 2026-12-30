"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BoardElement,
  LatexElement,
  resolveThemePalette,
  TextElement,
} from "@/engine/types";
import {
  BoundingBox,
  getElementBounds,
  getSelectionBounds,
} from "@/engine/geometry";
import { getElementHandleMode } from "@/engine/shapeSpecs";
import { getTextFontString, wrapTextLines } from "@/engine/renderer/canvasRenderer";
import { useBoardStore } from "@/store/useBoardStore";
import { LatexElementView } from "@/components/math/LatexElementView";
import { ResizeHandleKind, SelectionHandles } from "./SelectionHandles";

interface InteractiveLayerProps {
  marqueeBox: BoundingBox | null;
  onStartHandle: (e: React.PointerEvent, handle: ResizeHandleKind) => void;
  onSelectElementPointerDown: (e: React.PointerEvent, el: BoardElement) => void;
}

export const InteractiveLayer: React.FC<InteractiveLayerProps> = ({
  marqueeBox,
  onStartHandle,
  onSelectElementPointerDown,
}) => {
  const {
    doc,
    activeTool,
    selectedIds,
    editingElementId,
    setEditingElementId,
    setSelectedIds,
    updateElement,
    setElementsDirect,
    commitElementsSnapshot,
  } = useBoardStore();

  const { viewport, elements, settings } = doc;
  const isDarkTheme = resolveThemePalette(settings).isDark;

  const selectedElements = elements.filter((el) => selectedIds.includes(el.id));
  const selectionBounds = getSelectionBounds(selectedElements);
  const singleSelected =
    selectedElements.length === 1 ? selectedElements[0] : null;
  const hasAspectLock = selectedElements.some((el) => Boolean(el.lockAspect));

  const editingTextEl =
    editingElementId &&
    (elements.find(
      (el) => el.id === editingElementId && el.type === "text"
    ) as TextElement | undefined);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-10">
      {/* World-transformed DOM container for interactive LaTeX, Graph, & Text editors */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          transformOrigin: "0 0",
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
        }}
      >
        {elements.map((el) => {
          if (el.type === "latex") {
            const latexEl = el as LatexElement;
            return (
              <LatexElementView
                key={latexEl.id}
                element={latexEl}
                zoom={viewport.zoom}
                isSelected={selectedIds.includes(latexEl.id)}
                isEditing={editingElementId === latexEl.id}
                isDarkTheme={isDarkTheme}
                onSelect={(e) => onSelectElementPointerDown(e, latexEl)}
                onStartEdit={() => setEditingElementId(latexEl.id)}
                onCommitEdit={(nextExpr) => {
                  const prev = doc.elements;
                  updateElement(latexEl.id, (curr) => ({
                    ...curr,
                    ...(curr.type === "latex"
                      ? { expression: nextExpr, updatedAt: Date.now() }
                      : {}),
                  }));
                  commitElementsSnapshot(prev);
                  setEditingElementId(null);
                }}
              />
            );
          }

          return null;
        })}

        {/* Inline Textarea Editor for active TextElement */}
        {editingTextEl && (
          <InlineTextEditor
            key={editingTextEl.id}
            element={editingTextEl}
            isDarkTheme={isDarkTheme}
            onCommit={(nextText, width, height) => {
              const trimmed = nextText.trim();
              if (!trimmed) {
                setElementsDirect(
                  doc.elements.filter((el) => el.id !== editingTextEl.id)
                );
                setSelectedIds([]);
                setEditingElementId(null);
                return;
              }
              const prev = doc.elements;
              updateElement(editingTextEl.id, (curr) =>
                curr.type === "text"
                  ? {
                      ...curr,
                      text: nextText,
                      width: Math.max(80, width),
                      height: Math.max(36, height),
                      updatedAt: Date.now(),
                    }
                  : curr
              );
              commitElementsSnapshot(prev);
              setEditingElementId(null);
            }}
          />
        )}
      </div>

      {/* SVG Selection Handles & Marquee Layer (world-transformed) */}
      <svg
        className="pointer-events-none fixed inset-0 w-full h-full"
        style={{ touchAction: "none" }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <g
          transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}
        >
          {activeTool === "select" && selectionBounds && !editingElementId && (
            <SelectionHandles
              bounds={
                singleSelected ? getElementBounds(singleSelected) : selectionBounds
              }
              rotation={singleSelected ? singleSelected.rotation : 0}
              zoom={viewport.zoom}
              showRotate={true}
              showOrbit3D={singleSelected?.type === "model3d"}
              handleMode={
                hasAspectLock
                  ? "corner"
                  : singleSelected
                    ? getElementHandleMode(singleSelected)
                    : "all"
              }
              onStartHandle={onStartHandle}
            />
          )}

          {marqueeBox && (
            <rect
              x={marqueeBox.x}
              y={marqueeBox.y}
              width={marqueeBox.width}
              height={marqueeBox.height}
              fill="rgba(37, 99, 235, 0.08)"
              stroke="#2563eb"
              strokeWidth={1.25 / viewport.zoom}
              strokeDasharray={`${4 / viewport.zoom} ${3 / viewport.zoom}`}
            />
          )}
        </g>
      </svg>
    </div>
  );
};

function measureTextBlock(
  text: string,
  fontSize: number,
  fontFamily: TextElement["fontFamily"],
  boxWidth: number
): { width: number; height: number } {
  const padX = 8;
  const padY = 6;
  const lineHeight = fontSize * 1.32;
  if (typeof document === "undefined") {
    const lines = (text || " ").split("\n");
    return {
      width: Math.max(boxWidth, 120),
      height: Math.max(fontSize + padY * 2, lines.length * lineHeight + padY * 2),
    };
  }
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  if (!ctx) {
    return { width: Math.max(boxWidth, 120), height: Math.max(40, lineHeight + padY * 2) };
  }
  ctx.font = getTextFontString(fontSize, fontFamily);
  const maxNatural = Math.max(
    boxWidth,
    ...text.split("\n").map((line) => ctx.measureText(line).width + padX * 2 + 12)
  );
  const targetWidth = Math.min(Math.max(120, maxNatural), Math.max(boxWidth, 680));
  const wrapped = wrapTextLines(ctx, text || " ", targetWidth - padX * 2);
  return {
    width: Math.ceil(targetWidth),
    height: Math.ceil(Math.max(fontSize * 1.4 + padY * 2, wrapped.length * lineHeight + padY * 2)),
  };
}

const InlineTextEditor: React.FC<{
  element: TextElement;
  isDarkTheme: boolean;
  onCommit: (text: string, width: number, height: number) => void;
}> = ({ element, isDarkTheme, onCommit }) => {
  const [value, setValue] = useState(element.text);
  const ref = useRef<HTMLTextAreaElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange(len, len);
  }, [element.id]);

  const dims = measureTextBlock(
    value,
    element.fontSize,
    element.fontFamily,
    element.width
  );

  const commit = () => {
    const finalDims = measureTextBlock(
      valueRef.current,
      element.fontSize,
      element.fontFamily,
      element.width
    );
    onCommit(valueRef.current, finalDims.width, finalDims.height);
  };

  const fontFamilyClass =
    element.fontFamily === "hand"
      ? "font-hand"
      : element.fontFamily === "mono"
        ? "font-mono-code"
        : element.fontFamily === "serif"
          ? "font-serif"
          : "font-sans";

  return (
    <textarea
      ref={ref}
      value={value}
      placeholder="Type notes..."
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) {
          e.preventDefault();
          commit();
        }
      }}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        left: element.x,
        top: element.y,
        width: dims.width,
        height: dims.height,
        padding: "6px 8px",
        fontSize: `${element.fontSize}px`,
        lineHeight: 1.32,
        color: element.strokeColor,
        backgroundColor:
          element.fillColor && element.fillColor !== "transparent"
            ? element.fillColor
            : isDarkTheme
              ? "rgba(15, 23, 42, 0.35)"
              : "rgba(255, 255, 255, 0.72)",
        textAlign: element.textAlign,
        transform: `rotate(${element.rotation}rad)`,
        pointerEvents: "auto",
      }}
      className={`rounded-lg border-2 border-[#0F5C3A]/80 shadow-md outline-none resize-none overflow-hidden placeholder:opacity-45 ${fontFamilyClass}`}
    />
  );
};
