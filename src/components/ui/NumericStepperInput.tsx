"use client";

import React, { useRef } from "react";
import { Calculator, Minus, Plus } from "lucide-react";
import { useNumberPadStore } from "@/store/useNumberPadStore";

interface NumericStepperInputProps {
  label: string;
  symbol?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  precision?: number;
  isDark?: boolean;
  accentColor?: string;
  onChange: (next: number) => void;
  onCommit?: (finalValue: number) => void;
}

export const NumericStepperInput: React.FC<NumericStepperInputProps> = ({
  label,
  symbol,
  value,
  min = 0.5,
  max = 50,
  step = 0.5,
  unit = "u",
  precision = 1,
  isDark = false,
  accentColor = "#0F5C3A",
  onChange,
  onCommit,
}) => {
  const pillRef = useRef<HTMLButtonElement>(null);
  const openNumberPad = useNumberPadStore((s) => s.openNumberPad);
  const activeSessionId = useNumberPadStore((s) => s.session?.id);
  const padSessionId = `${label}:${symbol ?? ""}`;
  const isPadOpen = activeSessionId === padSessionId;

  const clampAndRound = (raw: number) => {
    const clamped = Math.min(max, Math.max(min, raw));
    const factor = Math.pow(10, precision);
    return Math.round(clamped * factor) / factor;
  };

  const nudge = (delta: number) => {
    const next = clampAndRound(value + delta);
    onChange(next);
    onCommit?.(next);
  };

  const openStylusPad = () => {
    const rect = pillRef.current?.getBoundingClientRect();
    openNumberPad({
      id: padSessionId,
      label,
      symbol,
      unit,
      value,
      min,
      max,
      step,
      precision,
      accentColor,
      anchorRect: rect
        ? {
            top: rect.top,
            left: rect.left,
            right: rect.right,
            bottom: rect.bottom,
          }
        : undefined,
      onApply: onChange,
      onCommit,
    });
  };

  const pct = Math.min(
    100,
    Math.max(0, ((value - min) / Math.max(0.001, max - min)) * 100)
  );

  return (
    <div
      className={`rounded-xl border px-2 py-1.5 transition-colors ${
        isDark
          ? "border-slate-700/80 bg-slate-800/70 text-slate-100"
          : "border-slate-200/90 bg-slate-50/80 text-slate-800"
      }`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {symbol && (
            <span
              className={`w-5 h-5 rounded-md text-[11px] font-bold font-serif italic flex items-center justify-center shrink-0 ${
                isDark
                  ? "bg-emerald-950/90 text-emerald-300 border border-emerald-800/60"
                  : "bg-[#E6F4ED] text-[#0F5C3A]"
              }`}
            >
              {symbol}
            </span>
          )}
          <span className="text-[11px] font-medium truncate opacity-85">
            {label}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={value <= min}
            onClick={() => nudge(-step)}
            title={`Decrease ${label}`}
            className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors disabled:opacity-30 ${
              isDark ? "hover:bg-slate-700" : "hover:bg-slate-200/80"
            }`}
          >
            <Minus className="w-3 h-3" />
          </button>

          <button
            ref={pillRef}
            type="button"
            onClick={openStylusPad}
            title={`Open number pad for ${label}`}
            aria-label={`Edit ${label} value (${value.toFixed(precision)} ${unit})`}
            className={`min-w-[52px] px-1.5 py-0.5 rounded-md text-xs font-mono-code font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
              isPadOpen
                ? "bg-[#0F5C3A] text-white ring-2 ring-[#0F5C3A]/35"
                : isDark
                  ? "bg-slate-900/80 hover:bg-slate-700 text-emerald-300"
                  : "bg-white hover:bg-[#E6F4ED] text-slate-900 border border-slate-200/80"
            }`}
          >
            <span>
              {value.toFixed(precision)}
              {unit ? (
                <span className="text-[9px] opacity-60 ml-0.5">{unit}</span>
              ) : null}
            </span>
            <Calculator className="w-2.5 h-2.5 opacity-55 shrink-0" />
          </button>

          <button
            type="button"
            disabled={value >= max}
            onClick={() => nudge(step)}
            title={`Increase ${label}`}
            className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors disabled:opacity-30 ${
              isDark ? "hover:bg-slate-700" : "hover:bg-slate-200/80"
            }`}
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Tactile range scrubber bar */}
      <div className="mt-1.5 relative flex items-center">
        <div
          className={`w-full h-1.5 rounded-full overflow-hidden ${
            isDark ? "bg-slate-700" : "bg-slate-200"
          }`}
        >
          <div
            className="h-full rounded-full transition-all duration-75"
            style={{ width: `${pct}%`, backgroundColor: accentColor }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          onPointerUp={() => onCommit?.(value)}
          onPointerCancel={() => onCommit?.(value)}
          onMouseUp={() => onCommit?.(value)}
          onTouchEnd={() => onCommit?.(value)}
          aria-label={label}
          style={{ touchAction: "none" }}
          className="absolute inset-0 w-full h-5 opacity-0 cursor-pointer touch-none"
        />
      </div>
    </div>
  );
};
