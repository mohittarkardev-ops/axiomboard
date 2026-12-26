"use client";

import React, { useMemo, useState } from "react";
import { evaluate, derivative } from "mathjs";
import { Calculator, PlusCircle, X } from "lucide-react";
import { generateId, randomSeed } from "@/engine/geometry";
import { LatexElement } from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";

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
    <div className="fixed bottom-28 lg:bottom-16 right-3 z-40 w-[min(320px,calc(100vw-24px))] rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-2xl p-3.5 text-slate-900">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Calculator className="w-4 h-4 text-blue-600" />
          Math Scratchpad
        </div>
        <button
          type="button"
          onClick={() => setScratchpadOpen(false)}
          className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex gap-1 mb-2">
        <button
          type="button"
          onClick={() => setMode("eval")}
          className={`flex-1 py-1 rounded-lg text-xs font-medium transition-colors ${
            mode === "eval"
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Evaluate
        </button>
        <button
          type="button"
          onClick={() => setMode("deriv")}
          className={`flex-1 py-1 rounded-lg text-xs font-medium transition-colors ${
            mode === "deriv"
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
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
        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-mono-code focus:outline-none focus:ring-2 focus:ring-blue-500"
      />

      <div className="mt-2 p-2.5 rounded-lg bg-slate-100 flex items-center justify-between gap-2">
        <span className="text-xs font-mono-code font-semibold text-slate-800 truncate">
          = {result}
        </span>
        <button
          type="button"
          onClick={insertAsLatex}
          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          To Board
        </button>
      </div>
    </div>
  );
};
