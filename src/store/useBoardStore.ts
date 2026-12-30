import { create } from "zustand";
import { ensureContrastColor } from "@/engine/contrast";
import { renderRegionToDataUrl } from "@/engine/exporter";
import { getCachedImage } from "@/engine/renderer/canvasRenderer";
import {
  generateId,
  getRotatedBoundingBox,
  randomSeed,
  zoomViewportAtPoint,
} from "@/engine/geometry";
import {
  createHistory,
  HistoryManager,
  pushHistory,
  redoHistory,
  undoHistory,
} from "@/engine/history";
import {
  BoardDocument,
  BoardElement,
  BoardPage,
  BoardSettings,
  CompassState,
  Point,
  ProtractorState,
  resolveThemePalette,
  RulerState,
  ScreenShadeState,
  SpotlightState,
  ToolOptions,
  ToolType,
  Viewport,
} from "@/engine/types";
import { createBoardDocument, normalizeBoardDocument } from "./useLibraryStore";

interface BoardStoreState {
  doc: BoardDocument;
  history: HistoryManager;
  pageHistories: Record<string, HistoryManager>;
  activeTool: ToolType;
  toolOptions: ToolOptions;
  selectedIds: string[];
  editingElementId: string | null;

  // PowerPoint-style Slide Sidebar & Property Inspector Collapse State
  slidesSidebarOpen: boolean;
  inspectorOpen: boolean;

  // Virtual Geometry Instruments
  ruler: RulerState;
  protractor: ProtractorState;
  compass: CompassState;

  // Teaching & Presentation overlays
  spotlight: SpotlightState;
  screenShade: ScreenShadeState;
  presentMode: boolean;
  prePresentViewport: Viewport | null;
  currentSlideIndex: number;
  scratchpadOpen: boolean;

  // Actions
  setDocument: (doc: BoardDocument) => void;
  setTitle: (title: string) => void;
  setViewport: (viewport: Viewport) => void;
  panBy: (dx: number, dy: number) => void;
  zoomAt: (screenPoint: Point, nextZoom: number) => void;
  animateViewportTo: (target: Viewport, durationMs?: number) => void;

  updateSettings: (patch: Partial<BoardSettings>) => void;
  setActiveTool: (tool: ToolType) => void;
  updateToolOptions: (patch: Partial<ToolOptions>) => void;

  setSelectedIds: (ids: string[]) => void;
  setEditingElementId: (id: string | null) => void;

  addElement: (el: BoardElement, recordHistory?: boolean) => void;
  addElements: (els: BoardElement[], recordHistory?: boolean) => void;
  updateElement: (
    id: string,
    updater: (el: BoardElement) => BoardElement,
    recordHistory?: boolean
  ) => void;
  commitElementsSnapshot: (previousElements: BoardElement[]) => void;
  setElementsDirect: (elements: BoardElement[]) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;

  undo: () => void;
  redo: () => void;

  // Multi-Page Slide Operations
  setSlidesSidebarOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
  switchToPage: (pageId: string) => void;
  addBlankPage: (title?: string) => BoardPage;
  appendPages: (newPages: BoardPage[], switchToFirst?: boolean) => void;
  duplicatePage: (pageId: string) => void;
  deletePage: (pageId: string) => void;
  movePage: (pageId: string, direction: -1 | 1) => void;
  renamePage: (pageId: string, title: string) => void;
  refreshActivePageThumbnail: () => void;

  // Instruments & Overlays
  updateRuler: (patch: Partial<RulerState>) => void;
  updateProtractor: (patch: Partial<ProtractorState>) => void;
  updateCompass: (patch: Partial<CompassState>) => void;
  updateSpotlight: (patch: Partial<SpotlightState>) => void;
  updateScreenShade: (patch: Partial<ScreenShadeState>) => void;
  setScratchpadOpen: (open: boolean) => void;

  // Presentation (Page-based slides)
  enterPresentMode: (viewportWidth: number, viewportHeight: number) => void;
  exitPresentMode: () => void;
  goToSlide: (
    slideNumber: number,
    viewportWidth: number,
    viewportHeight: number
  ) => void;
}

let activeAnimationId: number | null = null;
const initialDoc = createBoardDocument("Untitled Math Lesson", "blank");

function syncActivePageInDoc(
  doc: BoardDocument,
  elements = doc.elements,
  viewport = doc.viewport,
  thumbnailUrl?: string
): BoardDocument {
  return {
    ...doc,
    elements,
    viewport,
    pages: doc.pages.map((p) =>
      p.id === doc.activePageId
        ? {
            ...p,
            elements,
            viewport,
            ...(thumbnailUrl !== undefined ? { thumbnailUrl } : {}),
          }
        : p
    ),
  };
}

function captureThumbnailForPage(
  doc: BoardDocument,
  page: BoardPage
): string | undefined {
  if (typeof document === "undefined") return page.thumbnailUrl;
  try {
    // Wait until any embedded PDF/image assets are decoded so thumbnails never blank out
    for (const el of page.elements) {
      if (el.type === "image" && !getCachedImage(el.src)) {
        return page.thumbnailUrl;
      }
    }
    let minX = 0;
    let minY = 0;
    let maxX = 960;
    let maxY = 540;
    if (page.elements.length > 0) {
      minX = Infinity;
      minY = Infinity;
      maxX = -Infinity;
      maxY = -Infinity;
      for (const el of page.elements) {
        const b = getRotatedBoundingBox(el);
        minX = Math.min(minX, b.minX);
        minY = Math.min(minY, b.minY);
        maxX = Math.max(maxX, b.maxX);
        maxY = Math.max(maxY, b.maxY);
      }
    }
    const pad = 20;
    const w = Math.max(240, maxX - minX + pad * 2);
    const h = Math.max(180, maxY - minY + pad * 2);
    const scale = Math.min(2, Math.max(0.75, 1200 / Math.max(w, h)));
    const pageDoc: BoardDocument = {
      ...doc,
      elements: page.elements,
      viewport: page.viewport,
    };
    return renderRegionToDataUrl(
      pageDoc,
      { x: minX - pad, y: minY - pad, width: w, height: h },
      scale,
      "image/webp",
      0.95
    );
  } catch {
    return page.thumbnailUrl;
  }
}

export const useBoardStore = create<BoardStoreState>((set, get) => ({
  doc: initialDoc,
  history: createHistory(80),
  pageHistories: {},
  activeTool: "select",
  toolOptions: {
    strokeColor: "#0f172a",
    fillColor: "transparent",
    bucketColor: "#3b82f6",
    strokeWidth: 2.5,
    opacity: 1,
    renderStyle: "precision",
    strokeDash: "solid",
    shapeKind: "rectangle",
    solidKind: "cube",
    showAnnotations: true,
    fontSize: 22,
    fontFamily: "sans",
  },
  selectedIds: [],
  editingElementId: null,
  slidesSidebarOpen: false,
  inspectorOpen: false,

  ruler: {
    visible: false,
    x: 340,
    y: 260,
    angle: 0,
    length: 500,
    snapEnabled: true,
  },
  protractor: {
    visible: false,
    x: 420,
    y: 340,
    angle: 0,
    radius: 150,
  },
  compass: {
    visible: false,
    x: 480,
    y: 280,
    radius: 140,
    angle: -Math.PI / 6,
  },

  spotlight: {
    active: false,
    x: 520,
    y: 340,
    radius: 140,
    shape: "circle",
    width: 360,
    height: 220,
    dimOpacity: 0.72,
  },
  screenShade: {
    active: false,
    coverage: 45,
    edge: "bottom",
  },
  presentMode: false,
  prePresentViewport: null,
  currentSlideIndex: 1,
  scratchpadOpen: false,

  setDocument: (rawDoc) => {
    const doc = normalizeBoardDocument(rawDoc);
    const palette = resolveThemePalette(doc.settings);
    set((state) => ({
      doc,
      history: createHistory(80),
      pageHistories: {},
      selectedIds: [],
      editingElementId: null,
      presentMode: false,
      slidesSidebarOpen: false,
      inspectorOpen: false,
      toolOptions: {
        ...state.toolOptions,
        strokeColor: palette.defaultStroke,
      },
    }));
  },

  setTitle: (title) =>
    set((state) => ({
      doc: { ...state.doc, title, updatedAt: Date.now() },
    })),

  setViewport: (viewport) =>
    set((state) => ({
      doc: syncActivePageInDoc(state.doc, state.doc.elements, viewport),
    })),

  panBy: (dx, dy) =>
    set((state) => {
      const nextVp = {
        ...state.doc.viewport,
        x: state.doc.viewport.x + dx,
        y: state.doc.viewport.y + dy,
      };
      return {
        doc: syncActivePageInDoc(state.doc, state.doc.elements, nextVp),
      };
    }),

  zoomAt: (screenPoint, nextZoom) =>
    set((state) => {
      const nextVp = zoomViewportAtPoint(
        state.doc.viewport,
        screenPoint,
        nextZoom
      );
      return {
        doc: syncActivePageInDoc(state.doc, state.doc.elements, nextVp),
      };
    }),

  animateViewportTo: (target, durationMs = 420) => {
    if (typeof window === "undefined") return;
    if (activeAnimationId !== null) {
      cancelAnimationFrame(activeAnimationId);
      activeAnimationId = null;
    }
    const start = { ...get().doc.viewport };
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const ease = 1 - Math.pow(1 - t, 3);
      const next: Viewport = {
        x: start.x + (target.x - start.x) * ease,
        y: start.y + (target.y - start.y) * ease,
        zoom: start.zoom + (target.zoom - start.zoom) * ease,
      };
      get().setViewport(next);
      if (t < 1) {
        activeAnimationId = requestAnimationFrame(step);
      } else {
        activeAnimationId = null;
      }
    };
    activeAnimationId = requestAnimationFrame(step);
  },

  updateSettings: (patch) =>
    set((state) => {
      const prevSettings = state.doc.settings;
      const nextSettings: BoardSettings = { ...prevSettings, ...patch };
      if (patch.theme && patch.customBackgroundColor === undefined) {
        delete nextSettings.customBackgroundColor;
      }
      if (patch.gridStyle && patch.gridStyle !== "none") {
        nextSettings.lastActiveGridStyle = patch.gridStyle;
      }

      const prevPalette = resolveThemePalette(prevSettings);
      const nextPalette = resolveThemePalette(nextSettings);
      let nextStroke = state.toolOptions.strokeColor;
      let nextPages = state.doc.pages;

      const adaptElements = (els: BoardElement[]) =>
        els.map((el) => {
          let updated = el;
          if (el.strokeColor === prevPalette.defaultStroke) {
            updated = { ...updated, strokeColor: nextPalette.defaultStroke };
          } else if (el.strokeColor && el.strokeColor !== "transparent") {
            updated = {
              ...updated,
              strokeColor: ensureContrastColor(
                el.strokeColor,
                nextPalette.background,
                4.5
              ),
            };
          }
          return updated;
        });

      let nextElements = state.doc.elements;
      if (
        patch.theme !== undefined ||
        patch.customBackgroundColor !== undefined
      ) {
        nextStroke =
          nextStroke === prevPalette.defaultStroke
            ? nextPalette.defaultStroke
            : ensureContrastColor(nextStroke, nextPalette.background, 4.5);

        nextElements = adaptElements(state.doc.elements);
        nextPages = state.doc.pages.map((p) => ({
          ...p,
          elements:
            p.id === state.doc.activePageId
              ? nextElements
              : adaptElements(p.elements),
        }));
      }

      return {
        doc: {
          ...state.doc,
          updatedAt: Date.now(),
          settings: nextSettings,
          elements: nextElements,
          pages: nextPages,
        },
        toolOptions: {
          ...state.toolOptions,
          strokeColor: nextStroke,
          renderStyle:
            patch.defaultRenderStyle ?? state.toolOptions.renderStyle,
        },
      };
    }),

  setActiveTool: (tool) =>
    set((state) => {
      const hasToolHelper =
        tool === "pen" ||
        tool === "highlighter" ||
        tool === "fill" ||
        tool === "line" ||
        tool === "arrow" ||
        tool === "shape" ||
        tool === "text" ||
        tool === "model3d";
      return {
        activeTool: tool,
        editingElementId: null,
        inspectorOpen: hasToolHelper ? true : state.selectedIds.length > 0,
      };
    }),

  updateToolOptions: (patch) =>
    set((state) => ({
      toolOptions: { ...state.toolOptions, ...patch },
    })),

  setSelectedIds: (ids) =>
    set((state) => ({
      selectedIds: ids,
      inspectorOpen:
        ids.length > 0
          ? true
          : state.activeTool !== "select" &&
              state.activeTool !== "pan" &&
              state.activeTool !== "eraser" &&
              state.activeTool !== "laser"
            ? state.inspectorOpen
            : false,
    })),
  setEditingElementId: (id) => set({ editingElementId: id }),

  addElement: (el, recordHistory = true) =>
    set((state) => {
      const nextElements = [...state.doc.elements, el];
      return {
        history: recordHistory
          ? pushHistory(state.history, state.doc.elements)
          : state.history,
        doc: syncActivePageInDoc(
          { ...state.doc, updatedAt: Date.now() },
          nextElements
        ),
      };
    }),

  addElements: (els, recordHistory = true) =>
    set((state) => {
      const nextElements = [...state.doc.elements, ...els];
      return {
        history: recordHistory
          ? pushHistory(state.history, state.doc.elements)
          : state.history,
        doc: syncActivePageInDoc(
          { ...state.doc, updatedAt: Date.now() },
          nextElements
        ),
      };
    }),

  updateElement: (id, updater, recordHistory = false) =>
    set((state) => {
      const nextElements = state.doc.elements.map((el) =>
        el.id === id ? updater(el) : el
      );
      return {
        history: recordHistory
          ? pushHistory(state.history, state.doc.elements)
          : state.history,
        doc: syncActivePageInDoc(
          { ...state.doc, updatedAt: Date.now() },
          nextElements
        ),
      };
    }),

  commitElementsSnapshot: (previousElements) =>
    set((state) => ({
      history: pushHistory(state.history, previousElements),
      doc: syncActivePageInDoc(
        { ...state.doc, updatedAt: Date.now() },
        state.doc.elements
      ),
    })),

  setElementsDirect: (elements) =>
    set((state) => ({
      doc: syncActivePageInDoc(state.doc, elements),
    })),

  deleteSelected: () =>
    set((state) => {
      if (state.selectedIds.length === 0) return state;
      const selSet = new Set(state.selectedIds);
      const next = state.doc.elements.filter((el) => !selSet.has(el.id));
      return {
        history: pushHistory(state.history, state.doc.elements),
        selectedIds: [],
        editingElementId: null,
        doc: syncActivePageInDoc({ ...state.doc, updatedAt: Date.now() }, next),
      };
    }),

  duplicateSelected: () =>
    set((state) => {
      if (state.selectedIds.length === 0) return state;
      const selSet = new Set(state.selectedIds);
      const now = Date.now();
      const clones: BoardElement[] = [];
      for (const el of state.doc.elements) {
        if (!selSet.has(el.id)) continue;
        clones.push({
          ...structuredClone(el),
          id: generateId(),
          x: el.x + 28,
          y: el.y + 28,
          seed: randomSeed(),
          createdAt: now,
          updatedAt: now,
        });
      }
      const next = [...state.doc.elements, ...clones];
      return {
        history: pushHistory(state.history, state.doc.elements),
        selectedIds: clones.map((c) => c.id),
        doc: syncActivePageInDoc({ ...state.doc, updatedAt: now }, next),
      };
    }),

  bringToFront: (id) =>
    set((state) => {
      const target = state.doc.elements.find((e) => e.id === id);
      if (!target) return state;
      const next = [...state.doc.elements.filter((e) => e.id !== id), target];
      return {
        history: pushHistory(state.history, state.doc.elements),
        doc: syncActivePageInDoc({ ...state.doc, updatedAt: Date.now() }, next),
      };
    }),

  sendToBack: (id) =>
    set((state) => {
      const target = state.doc.elements.find((e) => e.id === id);
      if (!target) return state;
      const next = [target, ...state.doc.elements.filter((e) => e.id !== id)];
      return {
        history: pushHistory(state.history, state.doc.elements),
        doc: syncActivePageInDoc({ ...state.doc, updatedAt: Date.now() }, next),
      };
    }),

  undo: () =>
    set((state) => {
      const res = undoHistory(state.history, state.doc.elements);
      if (!res) return state;
      return {
        history: res.history,
        selectedIds: [],
        editingElementId: null,
        doc: syncActivePageInDoc(
          { ...state.doc, updatedAt: Date.now() },
          res.elements
        ),
      };
    }),

  redo: () =>
    set((state) => {
      const res = redoHistory(state.history, state.doc.elements);
      if (!res) return state;
      return {
        history: res.history,
        selectedIds: [],
        editingElementId: null,
        doc: syncActivePageInDoc(
          { ...state.doc, updatedAt: Date.now() },
          res.elements
        ),
      };
    }),

  // --- Multi-Page Slide Operations ---
  setSlidesSidebarOpen: (open) => set({ slidesSidebarOpen: open }),
  setInspectorOpen: (open) => set({ inspectorOpen: open }),

  refreshActivePageThumbnail: () =>
    set((state) => {
      const currentPage = state.doc.pages.find(
        (p) => p.id === state.doc.activePageId
      );
      if (!currentPage) return state;
      const thumb = captureThumbnailForPage(state.doc, {
        ...currentPage,
        elements: state.doc.elements,
      });
      if (!thumb) return state;
      return {
        doc: syncActivePageInDoc(
          state.doc,
          state.doc.elements,
          state.doc.viewport,
          thumb
        ),
      };
    }),

  switchToPage: (pageId) =>
    set((state) => {
      if (pageId === state.doc.activePageId) return state;
      const target = state.doc.pages.find((p) => p.id === pageId);
      if (!target) return state;

      const curPage = state.doc.pages.find(
        (p) => p.id === state.doc.activePageId
      );
      const curThumb = curPage
        ? captureThumbnailForPage(state.doc, {
            ...curPage,
            elements: state.doc.elements,
          })
        : undefined;

      const syncedDoc = syncActivePageInDoc(
        state.doc,
        state.doc.elements,
        state.doc.viewport,
        curThumb
      );

      const nextHistories = {
        ...state.pageHistories,
        [state.doc.activePageId]: state.history,
      };
      const targetHistory = nextHistories[pageId] ?? createHistory(80);
      const targetIndex = syncedDoc.pages.findIndex((p) => p.id === pageId) + 1;

      return {
        doc: {
          ...syncedDoc,
          activePageId: target.id,
          elements: target.elements,
          viewport: target.viewport,
        },
        history: targetHistory,
        pageHistories: nextHistories,
        selectedIds: [],
        editingElementId: null,
        currentSlideIndex: targetIndex,
      };
    }),

  addBlankPage: (title) => {
    const state = get();
    const pageNum = state.doc.pages.length + 1;
    const newPage: BoardPage = {
      id: generateId(),
      title: title || `Slide ${pageNum}`,
      elements: [],
      viewport: { x: 120, y: 80, zoom: 1 },
    };

    const curPage = state.doc.pages.find((p) => p.id === state.doc.activePageId);
    const curThumb = curPage
      ? captureThumbnailForPage(state.doc, {
          ...curPage,
          elements: state.doc.elements,
        })
      : undefined;
    const syncedDoc = syncActivePageInDoc(
      state.doc,
      state.doc.elements,
      state.doc.viewport,
      curThumb
    );

    const activeIdx = syncedDoc.pages.findIndex(
      (p) => p.id === state.doc.activePageId
    );
    const insertIdx = activeIdx === -1 ? syncedDoc.pages.length : activeIdx + 1;
    const nextPages = [
      ...syncedDoc.pages.slice(0, insertIdx),
      newPage,
      ...syncedDoc.pages.slice(insertIdx),
    ];

    set({
      doc: {
        ...syncedDoc,
        updatedAt: Date.now(),
        pages: nextPages,
        activePageId: newPage.id,
        elements: [],
        viewport: newPage.viewport,
      },
      pageHistories: {
        ...state.pageHistories,
        [state.doc.activePageId]: state.history,
      },
      history: createHistory(80),
      selectedIds: [],
      editingElementId: null,
      slidesSidebarOpen: state.slidesSidebarOpen,
      currentSlideIndex: insertIdx + 1,
    });
    return newPage;
  },

  appendPages: (newPages, switchToFirst = true) => {
    if (newPages.length === 0) return;
    const state = get();
    const curPage = state.doc.pages.find((p) => p.id === state.doc.activePageId);
    const curThumb = curPage
      ? captureThumbnailForPage(state.doc, {
          ...curPage,
          elements: state.doc.elements,
        })
      : undefined;
    const syncedDoc = syncActivePageInDoc(
      state.doc,
      state.doc.elements,
      state.doc.viewport,
      curThumb
    );

    const allPages = [...syncedDoc.pages, ...newPages];
    const target = switchToFirst ? newPages[0] : curPage ?? allPages[0];
    const targetIdx = allPages.findIndex((p) => p.id === target.id) + 1;

    set({
      doc: {
        ...syncedDoc,
        updatedAt: Date.now(),
        pages: allPages,
        activePageId: target.id,
        elements: target.elements,
        viewport: target.viewport,
      },
      pageHistories: {
        ...state.pageHistories,
        [state.doc.activePageId]: state.history,
      },
      history: switchToFirst ? createHistory(80) : state.history,
      selectedIds: [],
      editingElementId: null,
      slidesSidebarOpen: false,
      currentSlideIndex: targetIdx,
    });
  },

  duplicatePage: (pageId) =>
    set((state) => {
      const idx = state.doc.pages.findIndex((p) => p.id === pageId);
      if (idx === -1) return state;
      const synced = syncActivePageInDoc(state.doc);
      const src = synced.pages[idx];
      const now = Date.now();
      const clone: BoardPage = {
        id: generateId(),
        title: `${src.title} (Copy)`,
        elements: src.elements.map((el) => ({
          ...structuredClone(el),
          id: generateId(),
          createdAt: now,
          updatedAt: now,
        })),
        viewport: { ...src.viewport },
        thumbnailUrl: src.thumbnailUrl,
      };
      const nextPages = [
        ...synced.pages.slice(0, idx + 1),
        clone,
        ...synced.pages.slice(idx + 1),
      ];
      return {
        doc: {
          ...synced,
          updatedAt: now,
          pages: nextPages,
          activePageId: clone.id,
          elements: clone.elements,
          viewport: clone.viewport,
        },
        history: createHistory(80),
        selectedIds: [],
        editingElementId: null,
      };
    }),

  deletePage: (pageId) =>
    set((state) => {
      if (state.doc.pages.length <= 1) return state;
      const idx = state.doc.pages.findIndex((p) => p.id === pageId);
      if (idx === -1) return state;
      const remaining = state.doc.pages.filter((p) => p.id !== pageId);
      const nextActive =
        pageId === state.doc.activePageId
          ? remaining[Math.max(0, idx - 1)]
          : remaining.find((p) => p.id === state.doc.activePageId) ??
            remaining[0];
      return {
        doc: {
          ...state.doc,
          updatedAt: Date.now(),
          pages: remaining,
          activePageId: nextActive.id,
          elements: nextActive.elements,
          viewport: nextActive.viewport,
        },
        history: state.pageHistories[nextActive.id] ?? createHistory(80),
        selectedIds: [],
        editingElementId: null,
      };
    }),

  movePage: (pageId, direction) =>
    set((state) => {
      const idx = state.doc.pages.findIndex((p) => p.id === pageId);
      const targetIdx = idx + direction;
      if (idx === -1 || targetIdx < 0 || targetIdx >= state.doc.pages.length) {
        return state;
      }
      const nextPages = [...state.doc.pages];
      const [item] = nextPages.splice(idx, 1);
      nextPages.splice(targetIdx, 0, item);
      return {
        doc: {
          ...state.doc,
          updatedAt: Date.now(),
          pages: nextPages,
        },
      };
    }),

  renamePage: (pageId, title) =>
    set((state) => ({
      doc: {
        ...state.doc,
        updatedAt: Date.now(),
        pages: state.doc.pages.map((p) =>
          p.id === pageId ? { ...p, title } : p
        ),
      },
    })),

  updateRuler: (patch) =>
    set((state) => ({ ruler: { ...state.ruler, ...patch } })),
  updateProtractor: (patch) =>
    set((state) => ({ protractor: { ...state.protractor, ...patch } })),
  updateCompass: (patch) =>
    set((state) => ({ compass: { ...state.compass, ...patch } })),
  updateSpotlight: (patch) =>
    set((state) => ({ spotlight: { ...state.spotlight, ...patch } })),
  updateScreenShade: (patch) =>
    set((state) => ({ screenShade: { ...state.screenShade, ...patch } })),
  setScratchpadOpen: (open) => set({ scratchpadOpen: open }),

  enterPresentMode: (vw, vh) => {
    const state = get();
    const savedViewport = { ...state.doc.viewport };
    const idx = Math.max(
      1,
      state.doc.pages.findIndex((p) => p.id === state.doc.activePageId) + 1
    );
    set({
      presentMode: true,
      prePresentViewport: savedViewport,
      selectedIds: [],
      activeTool: "laser",
      currentSlideIndex: idx,
    });
    get().goToSlide(idx, vw, vh);
  },

  exitPresentMode: () => {
    const restore = get().prePresentViewport;
    set({ presentMode: false, prePresentViewport: null, activeTool: "select" });
    if (restore) {
      get().animateViewportTo(restore, 320);
    }
  },

  goToSlide: (slideNumber, vw, vh) => {
    const state = get();
    const pages = state.doc.pages;
    if (pages.length === 0) return;
    const clampedIdx = Math.max(0, Math.min(pages.length - 1, slideNumber - 1));
    const targetPage = pages[clampedIdx];
    if (targetPage.id !== state.doc.activePageId) {
      state.switchToPage(targetPage.id);
    }
    set({ currentSlideIndex: clampedIdx + 1 });

    // Auto-fit page content to viewport cleanly
    if (targetPage.elements.length > 0) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const el of targetPage.elements) {
        const b = getRotatedBoundingBox(el);
        minX = Math.min(minX, b.minX);
        minY = Math.min(minY, b.minY);
        maxX = Math.max(maxX, b.maxX);
        maxY = Math.max(maxY, b.maxY);
      }
      const pad = 64;
      const w = Math.max(200, maxX - minX);
      const h = Math.max(200, maxY - minY);
      const zoom = Math.min(
        2.5,
        Math.max(0.25, Math.min((vw - pad * 2) / w, (vh - pad * 2) / h))
      );
      const x = vw / 2 - (minX + w / 2) * zoom;
      const y = vh / 2 - (minY + h / 2) * zoom;
      get().animateViewportTo({ x, y, zoom }, 360);
    }
  },
}));
