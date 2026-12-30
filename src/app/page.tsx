"use client";

import React, { useEffect, useState } from "react";
import { BoardCanvas } from "@/components/canvas/BoardCanvas";
import { ScratchpadCalculator } from "@/components/math/ScratchpadCalculator";
import { PresenterHUD } from "@/components/presentation/PresenterHUD";
import { SlideSidebar } from "@/components/presentation/SlideSidebar";
import { BoardsDrawer } from "@/components/ui/BoardsDrawer";
import { BottomControls } from "@/components/ui/BottomControls";
import { GlobalNumberPad } from "@/components/ui/GlobalNumberPad";
import { MathToolkitDock } from "@/components/ui/MathToolkitDock";
import { PdfImportModal } from "@/components/ui/PdfImportModal";
import { PropertyInspector } from "@/components/ui/PropertyInspector";
import { TopToolbar } from "@/components/ui/TopToolbar";
import { pruneThreeCaches } from "@/engine/math3d/threeRenderer";
import { useBoardStore } from "@/store/useBoardStore";
import { useLibraryStore } from "@/store/useLibraryStore";

export default function HomePage() {
  const setDocument = useBoardStore((s) => s.setDocument);
  const ready = useLibraryStore((s) => s.ready);
  const initLibrary = useLibraryStore((s) => s.initLibrary);
  const saveBoard = useLibraryStore((s) => s.saveBoard);

  const [boardsOpen, setBoardsOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [droppedPdf, setDroppedPdf] = useState<File | null>(null);

  // Hydrate initial local-first board from IndexedDB
  useEffect(() => {
    let mounted = true;
    initLibrary()
      .then((initialDoc) => {
        if (mounted && initialDoc) {
          setDocument(initialDoc);
        }
      })
      .catch(() => {
        if (mounted) {
          useLibraryStore.setState({ ready: true });
        }
      });
    return () => {
      mounted = false;
    };
  }, [initLibrary, setDocument]);

  // Store-level debounced auto-save + cache pruning without re-rendering HomePage
  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastContentDoc = useBoardStore.getState().doc;

    const unsubscribe = useBoardStore.subscribe((state, prevState) => {
      if (state.doc === prevState.doc) return;
      const d = state.doc;
      const contentChanged =
        d.id !== lastContentDoc.id ||
        d.title !== lastContentDoc.title ||
        d.settings !== lastContentDoc.settings ||
        d.elements !== lastContentDoc.elements ||
        d.pages !== lastContentDoc.pages ||
        d.activePageId !== lastContentDoc.activePageId;

      if (d.id !== lastContentDoc.id || d.elements !== lastContentDoc.elements) {
        const activeModelIds = new Set<string>();
        for (const p of d.pages) {
          for (const el of p.elements) {
            if (el.type === "model3d") activeModelIds.add(el.id);
          }
        }
        pruneThreeCaches(activeModelIds);
      }

      if (timer) clearTimeout(timer);
      const delay = contentChanged ? 450 : 1800;
      timer = setTimeout(() => {
        lastContentDoc = d;
        saveBoard(d);
      }, delay);
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [ready, saveBoard]);

  return (
    <main className="fixed inset-0 w-screen h-dvh overflow-hidden bg-slate-50">
      {!ready ? (
        <div className="w-full h-full flex items-center justify-center text-xs font-medium text-slate-500">
          Loading AxiomBoard...
        </div>
      ) : (
        <>
          <BoardCanvas
            onPdfFileDrop={(file) => {
              setDroppedPdf(file);
              setPdfModalOpen(true);
            }}
          />

          <TopToolbar
            renderTopHeaderOnly
            onOpenBoards={() => setBoardsOpen(true)}
            onOpenPdfImport={() => {
              setDroppedPdf(null);
              setPdfModalOpen(true);
            }}
          />

          <SlideSidebar />

          <div className="pointer-events-none fixed bottom-2 sm:bottom-3 inset-x-2 sm:inset-x-3 z-30 flex items-end justify-center xl:justify-between xl:gap-2">
            <div className="fixed top-[60px] sm:top-[68px] left-2 sm:left-3 z-25 xl:static xl:order-1 xl:shrink-0 pointer-events-none">
              <BottomControls />
            </div>
            <div className="max-w-full min-w-0 flex-1 xl:order-2 flex flex-col items-center gap-1.5 sm:gap-2 pointer-events-none">
              <PropertyInspector />
              <TopToolbar
                renderBottomDockOnly
                onOpenBoards={() => setBoardsOpen(true)}
                onOpenPdfImport={() => {
                  setDroppedPdf(null);
                  setPdfModalOpen(true);
                }}
              />
            </div>
            <div className="fixed top-[60px] sm:top-[68px] right-2 sm:right-3 z-25 xl:static xl:order-3 xl:shrink-0 pointer-events-none">
              <MathToolkitDock />
            </div>
          </div>

          <ScratchpadCalculator />
          <GlobalNumberPad />
          <PresenterHUD />

          <BoardsDrawer
            open={boardsOpen}
            onClose={() => setBoardsOpen(false)}
          />

          <PdfImportModal
            open={pdfModalOpen}
            initialFile={droppedPdf}
            onClose={() => {
              setPdfModalOpen(false);
              setDroppedPdf(null);
            }}
          />
        </>
      )}
    </main>
  );
}
