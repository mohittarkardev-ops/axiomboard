import { openDB, IDBPDatabase } from "idb";
import { create } from "zustand";
import { generateId, randomSeed } from "@/engine/geometry";
import { createModel3DElement } from "@/engine/math3d/solid3dEngine";
import { syncModel3DBounds } from "@/engine/math3d/threeRenderer";
import { normalizeShapeAspect } from "@/engine/shapeSpecs";
import { BoardDocument, BoardPage, BoardSettings } from "@/engine/types";

const DB_NAME = "axiomboard-db";
const ASSETS_DB_NAME = "axiomboard-assets";
const STORE_BOARDS = "boards";
const STORE_ASSETS = "assets";
const ASSET_PREFIX = "idb-asset://";
const ACTIVE_BOARD_KEY = "axiomboard-active-id";
const persistedAssets = new Set<string>();

export interface BoardMeta {
  id: string;
  title: string;
  updatedAt: number;
  elementCount: number;
  pageCount: number;
  theme: BoardSettings["theme"];
}

export type StarterTemplate = "blank" | "geometry" | "solid3d";

/**
 * Normalize legacy single-canvas documents into multi-page documents seamlessly,
 * filtering out retired legacy graph/frame elements safely.
 */
export function normalizeBoardDocument(raw: BoardDocument): BoardDocument {
  const syncPageElements = (els: BoardPage["elements"]) =>
    els
      .filter((el) => {
        const t = (el as { type: string }).type;
        return t !== "graph" && t !== "frame";
      })
      .map((el) => {
        if (el.type === "model3d") return syncModel3DBounds(el);
        if (el.type === "shape") return normalizeShapeAspect(el);
        return el;
      });

  if (Array.isArray(raw.pages) && raw.pages.length > 0) {
    const pages = raw.pages.map((p) => ({
      ...p,
      elements: syncPageElements(p.elements ?? []),
    }));
    const active = pages.find((p) => p.id === raw.activePageId) ?? pages[0];
    return {
      ...raw,
      pages,
      activePageId: active.id,
      elements: active.elements,
      viewport: active.viewport ?? raw.viewport ?? { x: 120, y: 80, zoom: 1 },
    };
  }
  const pageId = generateId();
  const elements = syncPageElements(raw.elements ?? []);
  const page: BoardPage = {
    id: pageId,
    title: "Slide 1",
    elements,
    viewport: raw.viewport ?? { x: 120, y: 80, zoom: 1 },
  };
  return {
    ...raw,
    elements,
    pages: [page],
    activePageId: pageId,
  };
}

export function createBoardDocument(
  title = "Untitled Math Lesson",
  template: StarterTemplate = "blank"
): BoardDocument {
  const now = Date.now();
  const id = generateId();
  const pageId = generateId();

  const baseDoc: BoardDocument = {
    id,
    title,
    createdAt: now,
    updatedAt: now,
    viewport: { x: 120, y: 80, zoom: 1 },
    settings: {
      theme: "paper",
      gridStyle: "none",
      lastActiveGridStyle: "grid",
      gridSize: 40,
      snapToGrid: false,
      defaultRenderStyle: "precision",
    },
    elements: [],
    pages: [
      {
        id: pageId,
        title: "Slide 1",
        elements: [],
        viewport: { x: 120, y: 80, zoom: 1 },
      },
    ],
    activePageId: pageId,
  };

  if (template === "geometry") {
    baseDoc.title =
      title === "Untitled Math Lesson" ? "Pythagorean Theorem Proof" : title;
    baseDoc.elements = [
      {
        id: generateId(),
        type: "text",
        x: 44,
        y: 36,
        width: 480,
        height: 44,
        rotation: 0,
        strokeColor: "#0f172a",
        fillColor: "transparent",
        strokeWidth: 2,
        opacity: 1,
        renderStyle: "precision",
        locked: false,
        seed: randomSeed(),
        createdAt: now,
        updatedAt: now,
        text: "Right Triangle & Pythagorean Identity",
        fontSize: 26,
        fontFamily: "sans",
        textAlign: "left",
      },
      {
        id: generateId(),
        type: "shape",
        shapeKind: "right-triangle",
        x: 80,
        y: 130,
        width: 340,
        height: 260,
        rotation: 0,
        strokeColor: "#2563eb",
        fillColor: "rgba(37, 99, 235, 0.14)",
        strokeWidth: 3,
        opacity: 1,
        renderStyle: "precision",
        locked: false,
        seed: randomSeed(),
        createdAt: now,
        updatedAt: now,
        strokeDash: "solid",
        showAnnotations: true,
      },
      {
        id: generateId(),
        type: "latex",
        x: 490,
        y: 150,
        width: 360,
        height: 110,
        rotation: 0,
        strokeColor: "#0f172a",
        fillColor: "rgba(5, 150, 105, 0.08)",
        strokeWidth: 2,
        opacity: 1,
        renderStyle: "precision",
        locked: false,
        seed: randomSeed(),
        createdAt: now,
        updatedAt: now,
        expression: "a^2 + b^2 = c^2",
        fontSize: 30,
        displayMode: true,
      },
    ];
  } else if (template === "solid3d") {
    baseDoc.title =
      title === "Untitled Math Lesson"
        ? "3D Solids, Nets & Conic Sections"
        : title;
    const cone = syncModel3DBounds(
      createModel3DElement("cone", 660, 290, "#0F5C3A")
    );
    const pyramid = syncModel3DBounds(
      createModel3DElement("square-pyramid", 280, 290, "#2563eb")
    );
    baseDoc.elements = [
      {
        id: generateId(),
        type: "text",
        x: 40,
        y: 26,
        width: 640,
        height: 44,
        rotation: 0,
        strokeColor: "#0f172a",
        fillColor: "transparent",
        strokeWidth: 2,
        opacity: 1,
        renderStyle: "precision",
        locked: false,
        seed: randomSeed(),
        createdAt: now,
        updatedAt: now,
        text: "3D Geometry: Cone, Net Sectors & Cross-Sections",
        fontSize: 25,
        fontFamily: "sans",
        textAlign: "left",
      },
      pyramid,
      cone,
    ];
  }

  baseDoc.pages[0].elements = baseDoc.elements;
  baseDoc.pages[0].title = baseDoc.title;
  return baseDoc;
}

let dbPromise: Promise<IDBPDatabase | null> | null = null;
let assetsDbPromise: Promise<IDBPDatabase | null> | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise<T>((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms);
    }),
  ]);
}

async function openStoreDb(
  name: string,
  requiredStore: string,
  onReset: () => void
): Promise<IDBPDatabase | null> {
  try {
    let blocked = false;
    let db = await withTimeout(
      openDB(name, undefined, {
        upgrade(uDb) {
          if (!uDb.objectStoreNames.contains(requiredStore)) {
            uDb.createObjectStore(requiredStore, { keyPath: "id" });
          }
        },
        blocked() {
          blocked = true;
        },
        blocking(_cur, _blk, event) {
          (event.target as IDBDatabase | null)?.close();
          onReset();
        },
      }),
      1500,
      null
    );
    if (!db || blocked) {
      onReset();
      return null;
    }
    if (!db.objectStoreNames.contains(requiredStore)) {
      const nextVer = db.version + 1;
      db.close();
      db = await withTimeout(
        openDB(name, nextVer, {
          upgrade(uDb) {
            if (!uDb.objectStoreNames.contains(requiredStore)) {
              uDb.createObjectStore(requiredStore, { keyPath: "id" });
            }
          },
          blocked() {
            blocked = true;
          },
          blocking(_cur, _blk, event) {
            (event.target as IDBDatabase | null)?.close();
            onReset();
          },
        }),
        1500,
        null
      );
      if (!db || blocked) {
        onReset();
        return null;
      }
    }
    return db;
  } catch {
    onReset();
    return null;
  }
}

function getDb() {
  if (!dbPromise && typeof window !== "undefined") {
    dbPromise = openStoreDb(DB_NAME, STORE_BOARDS, () => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function getAssetsDb() {
  if (!assetsDbPromise && typeof window !== "undefined") {
    assetsDbPromise = openStoreDb(ASSETS_DB_NAME, STORE_ASSETS, () => {
      assetsDbPromise = null;
    });
  }
  return assetsDbPromise;
}

async function dehydrateAssetsForStorage(
  db: IDBPDatabase,
  doc: BoardDocument
): Promise<BoardDocument> {
  const replaceList = async (els: BoardPage["elements"]) => {
    let changed = false;
    const out = await Promise.all(
      els.map(async (el) => {
        if (
          el.type === "image" &&
          el.src.startsWith("data:") &&
          el.src.length > 8192
        ) {
          const assetId = el.id;
          if (!persistedAssets.has(assetId)) {
            await db.put(STORE_ASSETS, { id: assetId, data: el.src });
            persistedAssets.add(assetId);
          }
          changed = true;
          return { ...el, src: `${ASSET_PREFIX}${assetId}` };
        }
        return el;
      })
    );
    return changed ? out : els;
  };

  const pages = await Promise.all(
    doc.pages.map(async (p) => ({
      ...p,
      elements: await replaceList(p.elements),
    }))
  );
  const active = pages.find((p) => p.id === doc.activePageId);
  return {
    ...doc,
    pages,
    elements: active ? active.elements : await replaceList(doc.elements),
  };
}

async function hydrateAssetsFromStorage(
  db: IDBPDatabase,
  doc: BoardDocument
): Promise<BoardDocument> {
  const cache = new Map<string, string>();
  const restoreList = async (els: BoardPage["elements"]) => {
    let changed = false;
    const out = await Promise.all(
      els.map(async (el) => {
        if (el.type === "image" && el.src.startsWith(ASSET_PREFIX)) {
          const assetId = el.src.slice(ASSET_PREFIX.length);
          let data = cache.get(assetId);
          if (!data) {
            const rec = (await db.get(STORE_ASSETS, assetId)) as
              | { id: string; data: string }
              | undefined;
            if (rec?.data) {
              data = rec.data;
              cache.set(assetId, data);
              persistedAssets.add(assetId);
            }
          }
          if (data) {
            changed = true;
            return { ...el, src: data };
          }
        }
        return el;
      })
    );
    return changed ? out : els;
  };

  const pages = await Promise.all(
    doc.pages.map(async (p) => ({
      ...p,
      elements: await restoreList(p.elements),
    }))
  );
  const active = pages.find((p) => p.id === doc.activePageId);
  return {
    ...doc,
    pages,
    elements: active ? active.elements : await restoreList(doc.elements),
  };
}

function toMeta(d: BoardDocument): BoardMeta {
  const pages = Array.isArray(d.pages) && d.pages.length > 0 ? d.pages : null;
  return {
    id: d.id,
    title: d.title,
    updatedAt: d.updatedAt,
    elementCount: pages
      ? pages.reduce((sum, p) => sum + p.elements.length, 0)
      : d.elements.length,
    pageCount: pages ? pages.length : 1,
    theme: d.settings.theme,
  };
}

interface LibraryStoreState {
  boards: BoardMeta[];
  activeBoardId: string | null;
  ready: boolean;
  initLibrary: () => Promise<BoardDocument>;
  saveBoard: (doc: BoardDocument) => Promise<void>;
  loadBoard: (id: string) => Promise<BoardDocument | null>;
  createBoard: (title?: string, template?: StarterTemplate) => Promise<BoardDocument>;
  deleteBoard: (id: string) => Promise<BoardDocument | null>;
  importBoardDocument: (doc: BoardDocument) => Promise<BoardDocument>;
}

export const useLibraryStore = create<LibraryStoreState>((set, get) => ({
  boards: [],
  activeBoardId: null,
  ready: false,

  initLibrary: async () => {
    try {
      const db = await getDb();
      if (!db) {
        const fallback = createBoardDocument(
          "3D Solids, Nets & Conic Sections",
          "solid3d"
        );
        set({ ready: true, activeBoardId: fallback.id });
        return fallback;
      }

      const allDocs = await withTimeout(
        db.getAll(STORE_BOARDS) as Promise<BoardDocument[]>,
        1500,
        null
      );
      if (!allDocs) {
        const fallback = createBoardDocument(
          "3D Solids, Nets & Conic Sections",
          "solid3d"
        );
        set({ ready: true, activeBoardId: fallback.id });
        return fallback;
      }
      if (allDocs.length === 0) {
        const starter = createBoardDocument(
          "3D Solids, Nets & Conic Sections",
          "solid3d"
        );
        await db.put(STORE_BOARDS, starter);
        localStorage.setItem(ACTIVE_BOARD_KEY, starter.id);
        set({
          boards: [toMeta(starter)],
          activeBoardId: starter.id,
          ready: true,
        });
        return starter;
      }

      const sorted = [...allDocs].sort((a, b) => b.updatedAt - a.updatedAt);
      const savedActive = localStorage.getItem(ACTIVE_BOARD_KEY);
      const rawActive = sorted.find((d) => d.id === savedActive) ?? sorted[0];
      const assetsDb = await getAssetsDb();
      const hydrated = assetsDb
        ? await hydrateAssetsFromStorage(assetsDb, normalizeBoardDocument(rawActive))
        : normalizeBoardDocument(rawActive);
      const activeDoc = normalizeBoardDocument(hydrated);

      set({
        boards: sorted.map(toMeta),
        activeBoardId: activeDoc.id,
        ready: true,
      });
      return activeDoc;
    } catch {
      const fallback = createBoardDocument(
        "3D Solids, Nets & Conic Sections",
        "solid3d"
      );
      set({ ready: true, activeBoardId: fallback.id });
      return fallback;
    }
  },

  saveBoard: async (doc: BoardDocument) => {
    const db = await getDb();
    if (!db) return;
    const assetsDb = await getAssetsDb();
    const storedDoc = assetsDb
      ? await dehydrateAssetsForStorage(assetsDb, doc)
      : doc;
    await db.put(STORE_BOARDS, storedDoc);
    localStorage.setItem(ACTIVE_BOARD_KEY, doc.id);

    set((state) => {
      const meta = toMeta(doc);
      const others = state.boards.filter((b) => b.id !== doc.id);
      return {
        boards: [meta, ...others].sort((a, b) => b.updatedAt - a.updatedAt),
        activeBoardId: doc.id,
      };
    });
  },

  loadBoard: async (id: string) => {
    const db = await getDb();
    if (!db) return null;
    const raw = (await db.get(STORE_BOARDS, id)) as BoardDocument | undefined;
    if (!raw) return null;
    const assetsDb = await getAssetsDb();
    const hydrated = assetsDb
      ? await hydrateAssetsFromStorage(assetsDb, normalizeBoardDocument(raw))
      : normalizeBoardDocument(raw);
    const doc = normalizeBoardDocument(hydrated);
    localStorage.setItem(ACTIVE_BOARD_KEY, doc.id);
    set({ activeBoardId: doc.id });
    return doc;
  },

  createBoard: async (title?: string, template: StarterTemplate = "blank") => {
    const doc = createBoardDocument(title, template);
    await get().saveBoard(doc);
    return doc;
  },

  deleteBoard: async (id: string) => {
    const db = await getDb();
    if (!db) return null;
    await db.delete(STORE_BOARDS, id);
    const remaining = get().boards.filter((b) => b.id !== id);
    set({ boards: remaining });

    if (remaining.length === 0) {
      return get().createBoard("Untitled Math Lesson", "blank");
    }
    if (get().activeBoardId === id) {
      return get().loadBoard(remaining[0].id);
    }
    return null;
  },

  importBoardDocument: async (raw: BoardDocument) => {
    const doc: BoardDocument = normalizeBoardDocument({
      ...raw,
      id: generateId(),
      updatedAt: Date.now(),
    });
    await get().saveBoard(doc);
    return doc;
  },
}));
