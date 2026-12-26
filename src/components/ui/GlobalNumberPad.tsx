"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Delete, Minus, Plus, RotateCcw, X } from "lucide-react";
import { resolveThemePalette } from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";
import { useNumberPadStore } from "@/store/useNumberPadStore";

/**
 * Global on-screen stylus number pad helper.
 * Opens beside any tapped NumericStepperInput so teachers on smart boards can
 * enter exact integers/decimals or pick quick presets without a physical keyboard.
 */
export const GlobalNumberPad: React.FC = () => {
  const session = useNumberPadStore((s) => s.session);
  const closeNumberPad = useNumberPadStore((s) => s.closeNumberPad);
  const settings = useBoardStore((s) => s.doc.settings);
  const isDark = resolveThemePalette(settings).isDark;

  if (!session) return null;

  return (
    <NumberPadDialog
      key={session.id}
      session={session}
      isDark={isDark}
      onClose={closeNumberPad}
    />
  );
};

const NumberPadDialog: React.FC<{
  session: NonNullable<ReturnType<typeof useNumberPadStore.getState>["session"]>;
  isDark: boolean;
  onClose: () => void;
}> = ({ session, isDark, onClose }) => {
  const [buffer, setBuffer] = useState(() =>
    session.value.toFixed(session.precision)
  );
  const [untouched, setUntouched] = useState(true);

  const clampAndRound = useCallback(
    (raw: number) => {
      const clamped = Math.min(session.max, Math.max(session.min, raw));
      const factor = Math.pow(10, session.precision);
      return Math.round(clamped * factor) / factor;
    },
    [session.max, session.min, session.precision]
  );

  const applyAndClose = useCallback(
    (rawNum?: number) => {
      const parsed = rawNum ?? parseFloat(buffer);
      if (!Number.isNaN(parsed)) {
        const next = clampAndRound(parsed);
        session.onApply(next);
        session.onCommit?.(next);
      }
      onClose();
    },
    [buffer, clampAndRound, onClose, session]
  );

  const applyLiveValue = useCallback(
    (rawNum: number) => {
      const next = clampAndRound(rawNum);
      session.onApply(next);
      session.onCommit?.(next);
      setBuffer(next.toFixed(session.precision));
      setUntouched(true);
    },
    [clampAndRound, session]
  );

  const handleDigit = useCallback(
    (ch: string) => {
      if (ch === ".") {
        if (session.precision === 0) return;
        if (untouched) {
          setBuffer("0.");
          setUntouched(false);
          return;
        }
        if (!buffer.includes(".")) {
          setBuffer((b) => (b === "" ? "0." : `${b}.`));
        }
        return;
      }
      if (untouched) {
        setBuffer(ch);
        setUntouched(false);
        return;
      }
      setBuffer((b) => {
        if (b === "0" && ch !== ".") return ch;
        if (b.length >= 7) return b;
        return `${b}${ch}`;
      });
    },
    [buffer, session.precision, untouched]
  );

  const handleBackspace = useCallback(() => {
    if (untouched) {
      setBuffer("");
      setUntouched(false);
      return;
    }
    setBuffer((b) => b.slice(0, -1));
  }, [untouched]);

  const handleClear = useCallback(() => {
    setBuffer("");
    setUntouched(false);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Enter") {
        e.preventDefault();
        applyAndClose();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (/^[0-9.]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [applyAndClose, handleBackspace, handleDigit, onClose]);

  const quickPresets = useMemo(() => {
    const span = session.max - session.min;
    if (span <= 0) return [];
    const candidates =
      session.max <= 10
        ? [1, 2, 3, 4, 5, 6]
        : session.max <= 50
          ? [5, 10, 15, 20, 30]
          : [
              session.min,
              Math.round((session.min + span * 0.33) / session.step) *
                session.step,
              Math.round((session.min + span * 0.66) / session.step) *
                session.step,
              session.max,
            ];
    const inRange = Array.from(
      new Set(
        candidates
          .filter((v) => v >= session.min && v <= session.max)
          .map((v) => clampAndRound(v))
      )
    );
    return inRange.slice(0, 4);
  }, [clampAndRound, session.max, session.min, session.step]);

  const pos = useMemo(() => {
    const padW = 248;
    const padH = 344;
    if (typeof window === "undefined") return { left: 260, top: 96 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const a = session.anchorRect;
    if (!a) {
      return {
        left: Math.round((vw - padW) / 2),
        top: Math.round((vh - padH) / 2),
      };
    }
    const rightSpace = vw - a.right - 16;
    const left =
      rightSpace >= padW
        ? a.right + 12
        : Math.max(12, Math.min(vw - padW - 12, a.left));
    const top = Math.max(12, Math.min(vh - padH - 12, a.top - 24));
    return { left, top };
  }, [session.anchorRect]);

  const currentNumeric = parseFloat(buffer);
  const isOutOfRange =
    !Number.isNaN(currentNumeric) &&
    (currentNumeric < session.min || currentNumeric > session.max);

  const surfaceCls = isDark
    ? "bg-slate-900/98 border-slate-700 text-slate-100 shadow-[0_18px_48px_-8px_rgba(0,0,0,0.65)]"
    : "bg-white/98 border-slate-200/95 text-slate-800 shadow-[0_18px_48px_-8px_rgba(15,23,42,0.22)]";

  const keyCls = isDark
    ? "bg-slate-800 hover:bg-slate-700 active:scale-95 border-slate-700 text-slate-100"
    : "bg-slate-50 hover:bg-[#E6F4ED] active:scale-95 border-slate-200/90 text-slate-800";

  return (
    <div
      className="fixed inset-0 z-50"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          applyAndClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-label={`${session.label} number pad`}
        style={{ left: pos.left, top: pos.top }}
        onPointerDown={(e) => e.stopPropagation()}
        className={`fixed w-[248px] rounded-2xl border backdrop-blur-md p-3 space-y-2.5 select-none ${surfaceCls}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {session.symbol && (
              <span className="w-5 h-5 rounded-md bg-[#E6F4ED] text-[#0F5C3A] text-[11px] font-bold font-serif italic flex items-center justify-center shrink-0">
                {session.symbol}
              </span>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">{session.label}</div>
              <div className="text-[10px] opacity-55">
                Range {session.min}–{session.max}
                {session.unit ? ` ${session.unit}` : ""}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel number entry"
            className={`p-1.5 rounded-xl transition-colors ${
              isDark
                ? "hover:bg-slate-800 text-slate-400"
                : "hover:bg-slate-100 text-slate-500"
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Display Bar with Nudge & Clear */}
        <div
          className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-1.5 ${
            isDark
              ? "border-slate-700 bg-slate-950/70"
              : "border-slate-200 bg-slate-50"
          }`}
        >
          <button
            type="button"
            aria-label={`Step down ${session.step}`}
            onClick={() =>
              applyLiveValue(
                (Number.isNaN(currentNumeric) ? session.value : currentNumeric) -
                  session.step
              )
            }
            className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${keyCls}`}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <div className="flex-1 min-w-0 text-center">
            <div className="font-mono-code text-lg font-bold tracking-tight truncate">
              {buffer || <span className="opacity-30">0</span>}
              {session.unit ? (
                <span className="text-xs opacity-55 ml-1">{session.unit}</span>
              ) : null}
            </div>
            {isOutOfRange && (
              <div className="text-[9px] text-amber-500 font-medium leading-none mt-0.5">
                Clamps to {session.min}–{session.max}
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label={`Step up ${session.step}`}
            onClick={() =>
              applyLiveValue(
                (Number.isNaN(currentNumeric) ? session.value : currentNumeric) +
                  session.step
              )
            }
            className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${keyCls}`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quick Classroom Presets */}
        {quickPresets.length > 0 && (
          <div className="grid grid-cols-4 gap-1">
            {quickPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyLiveValue(preset)}
                className={`py-1.5 rounded-lg border text-[11px] font-mono-code font-semibold transition-all ${
                  !Number.isNaN(currentNumeric) &&
                  Math.abs(currentNumeric - preset) < 0.001
                    ? "bg-[#0F5C3A] border-[#0F5C3A] text-white"
                    : keyCls
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        )}

        {/* Stylus 3x4 Keypad */}
        <div className="grid grid-cols-3 gap-1.5">
          {["7", "8", "9", "4", "5", "6", "1", "2", "3"].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className={`h-10 rounded-xl border text-base font-mono-code font-bold transition-all ${keyCls}`}
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            disabled={session.precision === 0}
            onClick={() => handleDigit(".")}
            className={`h-10 rounded-xl border text-base font-mono-code font-bold transition-all disabled:opacity-30 ${keyCls}`}
          >
            .
          </button>
          <button
            type="button"
            onClick={() => handleDigit("0")}
            className={`h-10 rounded-xl border text-base font-mono-code font-bold transition-all ${keyCls}`}
          >
            0
          </button>
          <button
            type="button"
            aria-label="Backspace"
            onClick={handleBackspace}
            className={`h-10 rounded-xl border flex items-center justify-center transition-all ${keyCls}`}
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>

        {/* Clear + Apply Actions */}
        <div className="grid grid-cols-3 gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={handleClear}
            className={`h-9 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all ${keyCls}`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
          <button
            type="button"
            onClick={() => applyAndClose()}
            className="col-span-2 h-9 rounded-xl bg-[#0F5C3A] hover:bg-[#0B472C] active:scale-[0.98] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all"
          >
            <Check className="w-4 h-4" />
            Apply
          </button>
        </div>
      </div>
    </div>
  );
};
