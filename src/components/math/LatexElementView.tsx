"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import katex from "katex";
import { Check, Sparkles } from "lucide-react";
import { LatexElement } from "@/engine/types";

const MATH_SNIPPETS = [
  { label: "a/b", tex: "\\frac{a}{b}" },
  { label: "x²", tex: "^{2}" },
  { label: "√x", tex: "\\sqrt{x}" },
  { label: "∫", tex: "\\int_{a}^{b} f(x)\\,dx" },
  { label: "∑", tex: "\\sum_{i=1}^{n}" },
  { label: "lim", tex: "\\lim_{x \\to 0}" },
  { label: "d/dx", tex: "\\frac{d}{dx}" },
  { label: "π", tex: "\\pi" },
  { label: "θ", tex: "\\theta" },
  { label: "α", tex: "\\alpha" },
  { label: "Δ", tex: "\\Delta" },
  { label: "∞", tex: "\\infty" },
  { label: "±", tex: "\\pm" },
  { label: "≤", tex: "\\le" },
  { label: "≥", tex: "\\ge" },
  { label: "≠", tex: "\\neq" },
  { label: "[M]", tex: "\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}" },
];

interface LatexElementViewProps {
  element: LatexElement;
  zoom: number;
  isSelected: boolean;
  isEditing: boolean;
  isDarkTheme: boolean;
  onSelect: (e: React.PointerEvent) => void;
  onStartEdit: () => void;
  onCommitEdit: (expression: string) => void;
}

export const LatexElementView: React.FC<LatexElementViewProps> = ({
  element,
  zoom,
  isSelected,
  isEditing,
  isDarkTheme,
  onSelect,
  onStartEdit,
  onCommitEdit,
}) => {
  const [draft, setDraft] = useState(element.expression);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(element.expression);
  }, [element.expression, isEditing]);

  useEffect(() => {
    if (isEditing) {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 10);
    }
  }, [isEditing]);

  const renderedHtml = useMemo(() => {
    const expr = isEditing ? draft : element.expression;
    try {
      return katex.renderToString(expr || "\\text{Empty}", {
        displayMode: element.displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return `<span style="color:#ef4444">${expr}</span>`;
    }
  }, [draft, element.expression, element.displayMode, isEditing]);

  const insertSnippet = (tex: string) => {
    const el = inputRef.current;
    if (!el) {
      setDraft((d) => d + tex);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + tex + draft.slice(end);
    setDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + tex.length, start + tex.length);
    });
  };

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: element.width,
        height: element.height,
        transform: `translate(${element.x}px, ${element.y}px) rotate(${element.rotation}rad)`,
        transformOrigin: "center center",
        opacity: element.opacity,
        pointerEvents: "auto",
        touchAction: "none",
      }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (!isEditing) {
          onSelect(e);
        } else {
          e.stopPropagation();
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onStartEdit();
      }}
      className={`group rounded-lg transition-shadow ${
        isSelected && !isEditing
          ? "ring-2 ring-blue-500/80 shadow-sm"
          : "hover:ring-1 hover:ring-blue-400/50"
      }`}
    >
      <div
        className="katex-board-block w-full h-full flex items-center justify-center px-3 py-2 rounded-lg overflow-hidden"
        style={{
          color: element.strokeColor,
          backgroundColor:
            element.fillColor && element.fillColor !== "transparent"
              ? element.fillColor
              : "transparent",
          fontSize: `${element.fontSize}px`,
          border:
            element.fillColor && element.fillColor !== "transparent"
              ? `1px solid ${isDarkTheme ? "rgba(148,163,184,0.22)" : "rgba(148,163,184,0.3)"}`
              : "none",
        }}
        dangerouslySetInnerHTML={{ __html: renderedHtml }}
      />

      {isEditing && (
        <div
          className="absolute left-0 top-full mt-2 z-50 w-[min(380px,calc(100vw-32px))] rounded-xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-2xl p-3 text-slate-800"
          style={{
            transform: `scale(${1 / Math.max(0.45, Math.min(2.2, zoom))})`,
            transformOrigin: "top left",
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              LaTeX Equation Editor
            </span>
            <button
              type="button"
              onClick={() => onCommitEdit(draft)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              Done
            </button>
          </div>

          <textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                onCommitEdit(draft);
              } else if (e.key === "Escape") {
                e.preventDefault();
                onCommitEdit(element.expression);
              }
            }}
            rows={2}
            placeholder="e.g. \int_0^\pi \sin(x)\,dx = 2"
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-mono-code text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          <div className="mt-2 flex flex-wrap gap-1">
            {MATH_SNIPPETS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => insertSnippet(s.tex)}
                className="px-2 py-0.5 text-[11px] font-medium rounded-md border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-colors"
              >
                {s.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-slate-400">
            Ctrl+Enter to save · Esc to cancel · Double-click equation anytime
          </p>
        </div>
      )}
    </div>
  );
};
