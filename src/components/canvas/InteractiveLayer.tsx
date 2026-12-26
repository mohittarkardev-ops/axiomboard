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
    selectedIds,
    editingElementId,
    setEditingElementId,
    updateElement,
    commitElementsSnapshot,
  } = useBoardStore();

  const { viewport, elements, settings } = doc;
  const isDarkTheme = resolveThemePalette(settings).isDark;

  const selectedElements = elements.filter((el) => selectedIds.includes(el.id));
  const selectionBounds = getSelectionBounds(selectedElements);
  const singleSelected =
    selectedElements.length === 1 ? selectedElements[0] : null;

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
            element={editingTextEl}
            onCommit={(nextText, width, height) => {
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
          {selectionBounds && !editingElementId && (
            <SelectionHandles
              bounds={
                singleSelected ? getElementBounds(singleSelected) : selectionBounds
              }
              rotation={singleSelected ? singleSelected.rotation : 0}
              zoom={viewport.zoom}
              showRotate={Boolean(singleSelected)}
              showOrbit3D={singleSelected?.type === "model3d"}
              handleMode={
                singleSelected ? getElementHandleMode(singleSelected) : "all"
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

const InlineTextEditor: React.FC<{
  element: TextElement;
  onCommit: (text: string, width: number, height: number) => void;
}> = ({ element, onCommit }) => {
  const [value, setValue] = useState(element.text);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setTimeout(() => {
      ref.current?.focus();
      ref.current?.select();
    }, 10);
  }, []);

  const commit = () => {
    const el = ref.current;
    const w = el ? Math.max(120, el.scrollWidth + 16) : element.width;
    const h = el ? Math.max(40, el.scrollHeight + 8) : element.height;
    onCommit(value, w, h);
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
        minWidth: Math.max(140, element.width),
        minHeight: Math.max(42, element.height),
        fontSize: `${element.fontSize}px`,
        lineHeight: 1.32,
        color: element.strokeColor,
        textAlign: element.textAlign,
        transform: `rotate(${element.rotation}rad)`,
        pointerEvents: "auto",
      }}
      className={`bg-transparent border border-blue-500/70 rounded px-1 outline-none resize-none overflow-hidden ${fontFamilyClass}`}
    />
  );
};
