"use client";

import React, { useMemo, useState } from "react";
import { evaluate, derivative } from "mathjs";
import { PlusCircle, X } from "lucide-react";
import { generateId, randomSeed } from "@/engine/geometry";
import { LatexElement, resolveThemePalette } from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";
import { Calculator3DIcon } from "@/components/ui/TactileIcons";

export const ScratchpadCalculator: React.FC = () => {
  const { scratchpadOpen, setScratchpadOpen, doc, addElement, toolOptions } =
    useBoardStore();
  const [input, setInput] = useState("sqrt(3^2 + 4^2)");
  const [mode, setMode] = useState<"eval" | "deriv">("eval");

  const result = useMemo(() => {
    if (!input.trim()) return "";
    try {
      if (mode === "deriv") {
        return derivative(input, "x").toString();
      }
      const val = evaluate(input);
      return typeof val === "object" ? JSON.stringify(val) : String(val);
    } catch (err) {
      return err instanceof Error ? err.message : "Error";
    }
  }, [input, mode]);

  if (!scratchpadOpen) return null;

  const isDark = resolveThemePalette(doc.settings).isDark;

  const insertAsLatex = () => {
    const now = Date.now();
    const { viewport } = doc;
    const cx = (window.innerWidth / 2 - viewport.x) / viewport.zoom - 140;
    const cy = (window.innerHeight / 2 - viewport.y) / viewport.zoom - 40;
    const tex =
      mode === "deriv"
        ? `\\frac{d}{dx}\\left(${input}\\right) = ${result}`
        : `${input} = ${result}`;
    const el: LatexElement = {
      id: generateId(),
      type: "latex",
      x: cx,
      y: cy,
      width: 300,
      height: 80,
      rotation: 0,
      strokeColor: toolOptions.strokeColor,
      fillColor: "transparent",
      strokeWidth: 2,
      opacity: 1,
      renderStyle: "precision",
      locked: false,
      seed: randomSeed(),
      createdAt: now,
      updatedAt: now,
      expression: tex,
      fontSize: 22,
      displayMode: true,
    };
    addElement(el, true);
  };

  return (
    <div
      className={`fixed bottom-32 lg:bottom-20 right-3 z-40 w-[min(330px,calc(100vw-24px))] rounded-3xl border p-4 ${
        isDark ? "studio-glass-dark" : "studio-glass-light"
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-xs font-bold tracking-tight">
          <Calculator3DIcon className="w-6 h-6" />
          Math Scratchpad
        </div>
        <button
          type="button"
          onClick={() => setScratchpadOpen(false)}
          className={`p-1.5 rounded-xl transition-colors ${
            isDark ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-200/70 text-slate-500"
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        className={`flex gap-1 p-1 rounded-xl mb-2.5 ${
          isDark ? "studio-well-dark" : "studio-well-light"
        }`}
      >
        <button
          type="button"
          onClick={() => setMode("eval")}
          className={`flex-1 py-1 rounded-lg text-xs font-semibold transition-all ${
            mode === "eval"
              ? "bg-[#0F5C3A] text-white shadow-xs"
              : isDark
                ? "text-slate-300 hover:bg-slate-800"
                : "text-slate-600 hover:bg-white/80"
          }`}
        >
          Evaluate
        </button>
        <button
          type="button"
          onClick={() => setMode("deriv")}
          className={`flex-1 py-1 rounded-lg text-xs font-semibold transition-all ${
            mode === "deriv"
              ? "bg-[#0F5C3A] text-white shadow-xs"
              : isDark
                ? "text-slate-300 hover:bg-slate-800"
                : "text-slate-600 hover:bg-white/80"
          }`}
        >
          d/dx Symbolic
        </button>
      </div>

      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder={mode === "deriv" ? "x^3 - 3*x + sin(x)" : "sin(pi/4)^2 + cos(pi/4)^2"}
        className={`w-full px-3 py-2 rounded-xl border text-xs font-mono-code focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/40 ${
          isDark
            ? "border-slate-700 bg-slate-900/70 text-slate-100"
            : "border-slate-200 bg-white text-slate-900"
        }`}
      />

      <div
        className={`mt-2.5 p-2.5 rounded-xl flex items-center justify-between gap-2 ${
          isDark ? "studio-well-dark" : "studio-well-light"
        }`}
      >
        <span className="text-xs font-mono-code font-bold truncate">
          = {result}
        </span>
        <button
          type="button"
          onClick={insertAsLatex}
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gradient-to-b from-[#137249] to-[#0B472C] hover:from-[#168253] hover:to-[#0F5C3A] text-white text-[11px] font-semibold shadow-xs"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          To Board
        </button>
      </div>
    </div>
  );
};
