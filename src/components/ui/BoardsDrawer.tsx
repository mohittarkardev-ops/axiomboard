"use client";

import React from "react";
import {
  Box,
  FilePlus2,
  ShieldCheck,
  Trash2,
  Triangle,
  Upload,
  X,
} from "lucide-react";
import { BOARD_THEMES, BoardDocument } from "@/engine/types";
import { useBoardStore } from "@/store/useBoardStore";
import { StarterTemplate, useLibraryStore } from "@/store/useLibraryStore";

interface BoardsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const BoardsDrawer: React.FC<BoardsDrawerProps> = ({ open, onClose }) => {
  const {
    boards,
    activeBoardId,
    createBoard,
    loadBoard,
    deleteBoard,
    importBoardDocument,
  } = useLibraryStore();
  const { setDocument } = useBoardStore();

  if (!open) return null;

  const handleNew = async (template: StarterTemplate, title: string) => {
    const doc = await createBoard(title, template);
    setDocument(doc);
    onClose();
  };

  const handleOpen = async (id: string) => {
    const doc = await loadBoard(id);
    if (doc) {
      setDocument(doc);
      onClose();
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const nextDoc = await deleteBoard(id);
    if (nextDoc) {
      setDocument(nextDoc);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as BoardDocument;
      if (parsed && Array.isArray(parsed.elements)) {
        const imported = await importBoardDocument(parsed);
        setDocument(imported);
        onClose();
      }
    } catch {
      // Ignore invalid JSON
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="flex-1 bg-slate-950/35 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="order-first w-80 max-w-[90vw] bg-[#F8FAFB] border-r border-slate-200/90 shadow-2xl flex flex-col h-full text-slate-900">
        {/* AutoCloud-style Brand Header */}
        <div className="px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-bold text-base tracking-tight">
            <span className="w-8 h-8 rounded-xl bg-[#0F5C3A] text-white flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span>AxiomBoard</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-200/70 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* TEMPLATES */}
        <div className="px-4 pb-3 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 px-1 mb-1">
            Templates
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => handleNew("blank", "Untitled Math Lesson")}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-200/80 bg-white hover:border-[#0F5C3A]/40 hover:bg-[#E6F4ED]/40 text-xs font-medium text-slate-700 transition-colors shadow-2xs"
            >
              <FilePlus2 className="w-4 h-4 text-[#0F5C3A]" />
              Blank Infinite Canvas
            </button>
            <button
              type="button"
              onClick={() =>
                handleNew("geometry", "Pythagorean Theorem Proof")
              }
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-200/80 bg-white hover:border-[#0F5C3A]/40 hover:bg-[#E6F4ED]/40 text-xs font-medium text-slate-700 transition-colors shadow-2xs"
            >
              <Triangle className="w-4 h-4 text-[#0F5C3A]" />
              Starter: Geometry Proof
            </button>
            <button
              type="button"
              onClick={() =>
                handleNew("solid3d", "3D Solids, Nets & Conic Sections")
              }
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-200/80 bg-white hover:border-[#0F5C3A]/40 hover:bg-[#E6F4ED]/40 text-xs font-medium text-slate-700 transition-colors shadow-2xs"
            >
              <Box className="w-4 h-4 text-[#0F5C3A]" />
              Starter: 3D Solids & Nets
            </button>
          </div>

          <label className="mt-1.5 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-slate-300 hover:border-[#0F5C3A] bg-white/60 text-xs font-medium text-slate-600 cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5 text-[#0F5C3A]" />
            Open .axiomboard.json
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportJson}
            />
          </label>
        </div>

        {/* SAVED BOARDS */}
        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 px-1 mb-1">
            Workspace ({boards.length})
          </div>
          {boards.map((b) => {
            const active = b.id === activeBoardId;
            const themeBg = BOARD_THEMES[b.theme]?.background ?? "#f8fafc";
            return (
              <div
                key={b.id}
                onClick={() => handleOpen(b.id)}
                className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl border cursor-pointer transition-all ${
                  active
                    ? "border-slate-200/90 bg-white shadow-sm text-[#0F5C3A]"
                    : "border-transparent hover:bg-white/75 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-4 h-4 rounded-md border border-slate-300 shrink-0"
                    style={{ backgroundColor: themeBg }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {b.title}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {b.elementCount} items ·{" "}
                      {new Date(b.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  title="Delete Board"
                  aria-label={`Delete ${b.title}`}
                  onClick={(e) => handleDelete(e, b.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* AutoCloud-style Dark Emerald Engine Card */}
        <div className="p-4">
          <div className="rounded-2xl bg-[#0C4A2E] text-white p-3.5 shadow-lg">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Math Engine
            </div>
            <div className="mt-1 text-sm font-semibold">Local-First Studio</div>
            <div className="text-[11px] text-emerald-200/80">
              IndexedDB · KaTeX · 3D Nets
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
