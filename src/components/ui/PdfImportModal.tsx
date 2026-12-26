"use client";

import React, { useEffect, useState } from "react";
import {
  CheckSquare,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import {
  importPdfPagesAsSlides,
  inspectPdfFile,
  PdfPagePreview,
} from "@/engine/pdfImporter";
import { useBoardStore } from "@/store/useBoardStore";

interface PdfImportModalProps {
  open: boolean;
  initialFile: File | null;
  onClose: () => void;
}

export const PdfImportModal: React.FC<PdfImportModalProps> = ({
  open,
  initialFile,
  onClose,
}) => {
  const { appendPages } = useBoardStore();
  const [file, setFile] = useState<File | null>(null);
  const [previews, setPreviews] = useState<PdfPagePreview[]>([]);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFile = async (targetFile: File) => {
    setFile(targetFile);
    setLoading(true);
    setError(null);
    setPreviews([]);
    try {
      const info = await inspectPdfFile(targetFile);
      setPreviews(info.previews);
      setSelectedPages(new Set(info.previews.map((p) => p.pageNumber)));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not read PDF file."
      );
      setPreviews([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && initialFile) {
      loadFile(initialFile);
    }
    if (!open) {
      setFile(null);
      setPreviews([]);
      setSelectedPages(new Set());
      setError(null);
    }
  }, [open, initialFile]);

  if (!open) return null;

  const togglePage = (num: number) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(num)) next.delete(num);
      else next.add(num);
      return next;
    });
  };

  const handleImport = async () => {
    if (!file || selectedPages.size === 0) return;
    setImporting(true);
    setError(null);
    try {
      const pages = Array.from(selectedPages).sort((a, b) => a - b);
      const slidePages = await importPdfPagesAsSlides(
        file,
        pages,
        window.innerWidth,
        window.innerHeight
      );
      appendPages(slidePages, true);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to render PDF pages."
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const dropped = e.dataTransfer.files?.[0];
        if (
          dropped &&
          (dropped.type === "application/pdf" ||
            dropped.name.toLowerCase().endsWith(".pdf"))
        ) {
          loadFile(dropped);
        }
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[88dvh] text-slate-900">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <FileText className="w-4 h-4 text-amber-500" />
            Import PDF as Individual Slide Pages
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {!file && (
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#0F5C3A] rounded-2xl p-10 cursor-pointer transition-colors bg-slate-50/70">
              <Upload className="w-8 h-8 text-[#0F5C3A] mb-2" />
              <span className="text-sm font-semibold text-slate-700">
                Choose or drop a PDF file to import as slides
              </span>
              <span className="text-xs text-slate-500 mt-1">
                Each PDF page opens on its own clean slide canvas in the Slides sidebar
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) loadFile(f);
                  e.currentTarget.value = "";
                }}
              />
            </label>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500 text-sm gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#0F5C3A]" />
              Rendering PDF page previews locally...
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-3">
              <span>{error}</span>
              <label className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-red-300 text-red-700 hover:bg-red-100 font-medium cursor-pointer">
                <RefreshCw className="w-3 h-3" />
                Choose Another PDF
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) loadFile(f);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
            </div>
          )}

          {previews.length > 0 && !loading && (
            <>
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-slate-600 truncate">
                  {file?.name} · {previews.length} page(s)
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <label className="text-slate-600 hover:text-[#0F5C3A] cursor-pointer font-medium">
                    Change PDF
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) loadFile(f);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPages(new Set(previews.map((p) => p.pageNumber)))
                    }
                    className="text-[#0F5C3A] hover:underline font-medium"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPages(new Set())}
                    className="text-slate-500 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {previews.map((p) => {
                  const checked = selectedPages.has(p.pageNumber);
                  return (
                    <button
                      key={p.pageNumber}
                      type="button"
                      onClick={() => togglePage(p.pageNumber)}
                      className={`group relative rounded-xl border p-1.5 text-left transition-all ${
                        checked
                          ? "border-[#0F5C3A] ring-2 ring-[#0F5C3A]/25 bg-[#E6F4ED]/40"
                          : "border-slate-200 hover:border-slate-300 opacity-70"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.thumbnailUrl}
                        alt={`Page ${p.pageNumber}`}
                        className="w-full h-32 object-contain bg-white rounded-lg"
                      />
                      <div className="mt-1 flex items-center justify-between text-[11px] font-medium px-1">
                        <span>Page {p.pageNumber}</span>
                        {checked && (
                          <CheckSquare className="w-3.5 h-3.5 text-[#0F5C3A]" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#E6F4ED]/60 text-[#0F5C3A] text-xs font-medium">
                <Layers className="w-4 h-4 shrink-0" />
                Each selected page will be created as its own dedicated blank-canvas slide in the Slides sidebar.
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing || selectedPages.size === 0}
            onClick={handleImport}
            className="px-4 py-1.5 rounded-xl bg-[#0F5C3A] hover:bg-[#0B472C] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            {importing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Import {selectedPages.size > 0 ? `(${selectedPages.size})` : ""} Slides
          </button>
        </div>
      </div>
    </div>
  );
};
