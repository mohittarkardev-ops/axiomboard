"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  LogOut,
  MousePointer,
  Pen,
  Sparkles,
} from "lucide-react";
import { useBoardStore } from "@/store/useBoardStore";

export const PresenterHUD: React.FC = () => {
  const {
    doc,
    presentMode,
    currentSlideIndex,
    activeTool,
    setActiveTool,
    exitPresentMode,
    goToSlide,
  } = useBoardStore();

  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!presentMode) {
      setElapsedSec(0);
      return;
    }
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [presentMode]);

  useEffect(() => {
    if (!presentMode) return;
    const onKey = (e: KeyboardEvent) => {
      const total = doc.pages.length;
      if (total === 0) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        goToSlide(
          Math.min(total, currentSlideIndex + 1),
          window.innerWidth,
          window.innerHeight
        );
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goToSlide(
          Math.max(1, currentSlideIndex - 1),
          window.innerWidth,
          window.innerHeight
        );
      } else if (e.key === "Escape") {
        exitPresentMode();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presentMode, currentSlideIndex, doc.pages.length, goToSlide, exitPresentMode]);

  if (!presentMode) return null;

  const total = doc.pages.length;
  const currentPage = doc.pages[currentSlideIndex - 1] ?? doc.pages[0];

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const secs = String(elapsedSec % 60).padStart(2, "0");

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-900/95 backdrop-blur-md text-white shadow-2xl border border-slate-700">
      <button
        type="button"
        disabled={currentSlideIndex <= 1}
        onClick={() =>
          goToSlide(
            Math.max(1, currentSlideIndex - 1),
            window.innerWidth,
            window.innerHeight
          )
        }
        className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-35"
        title="Previous Slide (←)"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <div className="px-2 text-xs font-medium min-w-[150px] text-center">
        <span className="text-emerald-400 font-semibold">
          {currentSlideIndex} / {total}
        </span>{" "}
        <span className="text-slate-300 truncate max-w-[120px] inline-block align-bottom">
          · {currentPage?.title}
        </span>
      </div>

      <button
        type="button"
        disabled={currentSlideIndex >= total}
        onClick={() =>
          goToSlide(
            Math.min(total, currentSlideIndex + 1),
            window.innerWidth,
            window.innerHeight
          )
        }
        className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-35"
        title="Next Slide (→)"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      <div className="h-5 w-px bg-slate-700 mx-1" />

      <button
        type="button"
        onClick={() => setActiveTool("laser")}
        className={`px-2 py-1 rounded-lg text-xs inline-flex items-center gap-1 ${
          activeTool === "laser"
            ? "bg-red-500/25 text-red-300 border border-red-500/50"
            : "hover:bg-slate-800 text-slate-300"
        }`}
      >
        <Sparkles className="w-3.5 h-3.5" /> Laser
      </button>
      <button
        type="button"
        onClick={() => setActiveTool("pen")}
        className={`px-2 py-1 rounded-lg text-xs inline-flex items-center gap-1 ${
          activeTool === "pen"
            ? "bg-[#0F5C3A] text-white border border-emerald-500/50"
            : "hover:bg-slate-800 text-slate-300"
        }`}
      >
        <Pen className="w-3.5 h-3.5" /> Annotate
      </button>
      <button
        type="button"
        onClick={() => setActiveTool("select")}
        className={`px-2 py-1 rounded-lg text-xs inline-flex items-center gap-1 ${
          activeTool === "select"
            ? "bg-slate-700 text-white"
            : "hover:bg-slate-800 text-slate-300"
        }`}
      >
        <MousePointer className="w-3.5 h-3.5" /> Select
      </button>

      <div className="h-5 w-px bg-slate-700 mx-1" />

      <span className="text-xs font-mono-code text-slate-400 inline-flex items-center gap-1 px-1">
        <Clock className="w-3.5 h-3.5" />
        {mins}:{secs}
      </span>

      <button
        type="button"
        onClick={exitPresentMode}
        className="ml-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium inline-flex items-center gap-1"
      >
        <LogOut className="w-3.5 h-3.5" /> Exit
      </button>
    </div>
  );
};
