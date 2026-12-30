"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Palette, X } from "lucide-react";

interface HsvColor {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return (
      "#" +
      cleaned
        .split("")
        .map((c) => c + c)
        .join("")
        .toLowerCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return "#" + cleaned.toLowerCase();
  }
  return null;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex) ?? "#3b82f6";
  const intVal = parseInt(norm.slice(1), 16);
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  };
}

function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = 60 * (((gn - bn) / d) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / d + 2);
    } else {
      h = 60 * ((rn - gn) / d + 4);
    }
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (h < 60) {
    rn = c;
    gn = x;
  } else if (h < 120) {
    rn = x;
    gn = c;
  } else if (h < 180) {
    gn = c;
    bn = x;
  } else if (h < 240) {
    gn = x;
    bn = c;
  } else if (h < 300) {
    rn = x;
    bn = c;
  } else {
    rn = c;
    bn = x;
  }

  const toHex = (n: number) =>
    Math.round(clamp((n + m) * 255, 0, 255))
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(rn)}${toHex(gn)}${toHex(bn)}`;
}

const DEFAULT_STUDIO_PRESETS = [
  "#0f172a",
  "#ffffff",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
];

interface CustomColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  title?: string;
  label?: string;
  presets?: string[];
  isDark?: boolean;
  triggerClassName?: string;
  preferredPlacement?: "top" | "bottom";
  onKeepFocus?: (e: React.MouseEvent | React.PointerEvent) => void;
}

export const CustomColorPicker: React.FC<CustomColorPickerProps> = ({
  value,
  onChange,
  title = "Pick Custom Color",
  label = "Studio Color",
  presets = DEFAULT_STUDIO_PRESETS,
  isDark = false,
  triggerClassName = "w-6 h-6 rounded-lg",
  preferredPlacement = "top",
  onKeepFocus,
}) => {
  const safeValue = normalizeHex(value) ?? "#3b82f6";
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState<HsvColor>(() => {
    const { r, g, b } = hexToRgb(safeValue);
    return rgbToHsv(r, g, b);
  });
  const [hexDraft, setHexDraft] = useState(safeValue);
  const [hexValid, setHexValid] = useState(true);
  const [popoverPos, setPopoverPos] = useState<{ left: number; top: number }>({
    left: 16,
    top: 16,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const svPadRef = useRef<HTMLDivElement>(null);
  const hueBarRef = useRef<HTMLDivElement>(null);
  const svDragRef = useRef(false);
  const hueDragRef = useRef(false);

  // Sync external color edits only when not actively dragging sliders
  useEffect(() => {
    if (svDragRef.current || hueDragRef.current) return;
    const norm = normalizeHex(value);
    if (!norm) return;
    setHexDraft(norm);
    setHexValid(true);
    const { r, g, b } = hexToRgb(norm);
    const parsed = rgbToHsv(r, g, b);
    setHsv((prev) => ({
      // Keep existing hue if external value is pure gray/white/black
      h: parsed.s < 0.02 || parsed.v < 0.02 ? prev.h : parsed.h,
      s: parsed.s,
      v: parsed.v,
    }));
  }, [value]);

  const updatePopoverPosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;
    const rect = btn.getBoundingClientRect();
    const popW = Math.min(272, window.innerWidth - 20);
    const popH = popoverRef.current?.offsetHeight || 310;

    let left = rect.left + rect.width / 2 - popW / 2;
    left = clamp(left, 10, Math.max(10, window.innerWidth - popW - 10));

    let top =
      preferredPlacement === "top" ? rect.top - popH - 10 : rect.bottom + 10;
    if (top < 10) {
      top = Math.min(window.innerHeight - popH - 10, rect.bottom + 10);
    }
    if (top + popH > window.innerHeight - 10) {
      top = Math.max(10, rect.top - popH - 10);
    }
    setPopoverPos({ left, top });
  }, [preferredPlacement]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePopoverPosition();
    const raf = requestAnimationFrame(updatePopoverPosition);
    window.addEventListener("resize", updatePopoverPosition);
    window.addEventListener("scroll", updatePopoverPosition, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updatePopoverPosition);
      window.removeEventListener("scroll", updatePopoverPosition, true);
    };
  }, [open, updatePopoverPosition]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const commitHsv = useCallback(
    (next: HsvColor) => {
      setHsv(next);
      const hex = hsvToHex(next.h, next.s, next.v);
      setHexDraft(hex);
      setHexValid(true);
      onChange(hex);
    },
    [onChange]
  );

  const handleSvPointer = useCallback(
    (clientX: number, clientY: number) => {
      const pad = svPadRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const s = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const v = clamp(1 - (clientY - rect.top) / Math.max(1, rect.height), 0, 1);
      commitHsv({ h: hsv.h, s, v });
    },
    [commitHsv, hsv.h]
  );

  const handleHuePointer = useCallback(
    (clientX: number) => {
      const bar = hueBarRef.current;
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      const h = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1) * 359.9;
      commitHsv({ h, s: hsv.s, v: hsv.v });
    },
    [commitHsv, hsv.s, hsv.v]
  );

  const currentHex = hsvToHex(hsv.h, hsv.s, hsv.v);
  const pureHueCss = `hsl(${Math.round(hsv.h)}, 100%, 50%)`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        title={title}
        aria-label={title}
        aria-expanded={open}
        onMouseDown={onKeepFocus}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`relative border shadow-sm cursor-pointer overflow-hidden flex items-center justify-center transition-transform active:scale-95 ${
          isDark ? "border-slate-500/80" : "border-slate-300/90"
        } ${
          open ? "ring-2 ring-[#10B981] ring-offset-1 scale-105" : "hover:scale-105"
        } ${triggerClassName}`}
        style={{
          background:
            "conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)",
        }}
      >
        <span
          className="w-2.5 h-2.5 rounded-full border border-white/90 shadow-sm pointer-events-none"
          style={{ backgroundColor: safeValue }}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[120]" onPointerDown={() => setOpen(false)}>
            <div
              ref={popoverRef}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{
                left: popoverPos.left,
                top: popoverPos.top,
                width: "min(272px, calc(100vw - 20px))",
                touchAction: "none",
              }}
              className={`fixed rounded-2xl p-3 border shadow-2xl select-none ${
                isDark
                  ? "studio-glass-dark border-slate-700/80 text-slate-100"
                  : "studio-glass-light border-slate-200/90 text-slate-900"
              }`}
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-5 h-5 rounded-lg border border-black/15 shadow-inner shrink-0"
                    style={{ backgroundColor: currentHex }}
                  />
                  <span className="text-[11px] font-bold tracking-tight truncate flex items-center gap-1">
                    <Palette className="w-3.5 h-3.5 text-[#10B981]" />
                    {label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Color Picker"
                  className={`p-1 rounded-lg transition-colors ${
                    isDark
                      ? "hover:bg-slate-800 text-slate-400"
                      : "hover:bg-slate-200/70 text-slate-500"
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 2D Saturation & Value Pad */}
              <div
                ref={svPadRef}
                role="slider"
                aria-label="Color Saturation and Brightness"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(hsv.s * 100)}
                aria-valuetext={currentHex}
                tabIndex={0}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  svDragRef.current = true;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  handleSvPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!svDragRef.current) return;
                  handleSvPointer(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  svDragRef.current = false;
                  try {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  } catch {
                    // ignore
                  }
                }}
                onPointerCancel={() => {
                  svDragRef.current = false;
                }}
                style={{
                  backgroundColor: pureHueCss,
                  touchAction: "none",
                }}
                className="relative w-full h-36 rounded-xl overflow-hidden cursor-crosshair border border-black/10 shadow-inner mb-2.5"
              >
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "linear-gradient(to right, #ffffff, rgba(255,255,255,0))",
                  }}
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "linear-gradient(to bottom, rgba(0,0,0,0), #000000)",
                  }}
                />
                {/* Loupe thumb */}
                <div
                  className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_5px_rgba(0,0,0,0.65)] ring-1 ring-black/30 pointer-events-none"
                  style={{
                    left: `${hsv.s * 100}%`,
                    top: `${(1 - hsv.v) * 100}%`,
                    backgroundColor: currentHex,
                  }}
                />
              </div>

              {/* Hue Rainbow Track */}
              <div
                ref={hueBarRef}
                role="slider"
                aria-label="Color Hue"
                aria-valuemin={0}
                aria-valuemax={360}
                aria-valuenow={Math.round(hsv.h)}
                tabIndex={0}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  hueDragRef.current = true;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  handleHuePointer(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (!hueDragRef.current) return;
                  handleHuePointer(e.clientX);
                }}
                onPointerUp={(e) => {
                  hueDragRef.current = false;
                  try {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  } catch {
                    // ignore
                  }
                }}
                onPointerCancel={() => {
                  hueDragRef.current = false;
                }}
                style={{
                  background:
                    "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)",
                  touchAction: "none",
                }}
                className="relative w-full h-5 rounded-full cursor-ew-resize border border-black/10 shadow-inner mb-3"
              >
                <div
                  className="absolute top-1/2 w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md ring-1 ring-black/30 pointer-events-none"
                  style={{
                    left: `${(hsv.h / 360) * 100}%`,
                    backgroundColor: pureHueCss,
                  }}
                />
              </div>

              {/* Quick Studio Swatches */}
              <div className="grid grid-cols-5 gap-1.5 mb-2.5">
                {presets.slice(0, 10).map((preset) => {
                  const norm = normalizeHex(preset) ?? preset;
                  const active = norm === currentHex;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        const valid = normalizeHex(preset);
                        if (!valid) return;
                        const { r, g, b } = hexToRgb(valid);
                        const parsed = rgbToHsv(r, g, b);
                        commitHsv(parsed);
                      }}
                      style={{ backgroundColor: norm }}
                      title={norm}
                      className={`h-6 rounded-lg border transition-transform active:scale-95 ${
                        active
                          ? "ring-2 ring-[#10B981] ring-offset-1 scale-105"
                          : "border-slate-400/50 hover:scale-105"
                      }`}
                    />
                  );
                })}
              </div>

              {/* Hex input & Apply */}
              <div className="flex items-center gap-1.5">
                <div
                  className={`flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-mono ${
                    !hexValid
                      ? "border-red-500 bg-red-500/10"
                      : isDark
                        ? "bg-slate-900 border-slate-700 text-slate-100"
                        : "bg-white border-slate-200 text-slate-800"
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: currentHex }}
                  />
                  <input
                    type="text"
                    value={hexDraft}
                    maxLength={7}
                    aria-label="Hex Color Value"
                    onChange={(e) => {
                      const raw = e.target.value;
                      setHexDraft(raw);
                      const valid = normalizeHex(raw);
                      setHexValid(valid !== null);
                      if (valid) {
                        const { r, g, b } = hexToRgb(valid);
                        setHsv(rgbToHsv(r, g, b));
                        onChange(valid);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setOpen(false);
                    }}
                    className="w-full bg-transparent outline-none uppercase text-[11px] font-semibold"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold studio-accent-pill flex items-center gap-1 shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Done</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
