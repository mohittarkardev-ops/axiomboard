import type * as PdfJsType from "pdfjs-dist";
import { generateId, randomSeed } from "./geometry";
import { BoardPage, ImageElement } from "./types";

export interface PdfPagePreview {
  pageNumber: number;
  width: number;
  height: number;
  thumbnailUrl: string;
}

let cachedPdfJs: typeof PdfJsType | null = null;

async function getPdfJs(): Promise<typeof PdfJsType> {
  if (typeof window === "undefined") {
    throw new Error("PDF import is only available in the browser.");
  }
  if (!cachedPdfJs) {
    const mod = (await import(
      // @ts-expect-error Browser-loaded static ESM module served from public/pdfjs
      /* webpackIgnore: true */ "/pdfjs/pdf.min.mjs"
    )) as typeof PdfJsType;
    mod.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
    cachedPdfJs = mod;
  }
  return cachedPdfJs;
}

export async function inspectPdfFile(file: File): Promise<{
  numPages: number;
  previews: PdfPagePreview[];
}> {
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buffer }).promise;
  const previews: PdfPagePreview[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 0.35 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext("2d");
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
    }
    previews.push({
      pageNumber: i,
      width: vp.width / 0.35,
      height: vp.height / 0.35,
      thumbnailUrl: canvas.toDataURL("image/png"),
    });
  }

  return { numPages: doc.numPages, previews };
}

/**
 * Import each selected PDF page as its own dedicated BoardPage (PowerPoint-style slide)
 * with a crisp 2x PDF page background and full blank canvas around it.
 */
export async function importPdfPagesAsSlides(
  file: File,
  pageNumbers: number[],
  viewportWidth = 1280,
  viewportHeight = 800
): Promise<BoardPage[]> {
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buffer }).promise;

  const createdPages: BoardPage[] = [];
  const now = Date.now();
  const baseName = file.name.replace(/\.pdf$/i, "");

  for (const pageNum of pageNumbers) {
    if (pageNum < 1 || pageNum > doc.numPages) continue;

    const page = await doc.getPage(pageNum);
    const renderScale = 2.0;
    const vp = page.getViewport({ scale: renderScale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const dataUrl = canvas.toDataURL("image/png");

    // Normalize width on each slide's canvas cleanly
    const targetWidth = 760;
    const targetHeight = Math.round((vp.height / vp.width) * targetWidth);

    const imgEl: ImageElement = {
      id: generateId(),
      type: "image",
      x: 0,
      y: 0,
      width: targetWidth,
      height: targetHeight,
      rotation: 0,
      strokeColor: "#0f172a",
      fillColor: "transparent",
      strokeWidth: 1,
      opacity: 1,
      renderStyle: "precision",
      locked: false,
      seed: randomSeed(),
      createdAt: now,
      updatedAt: now,
      src: dataUrl,
      naturalWidth: canvas.width,
      naturalHeight: canvas.height,
      isPdfPage: true,
      pdfPageNumber: pageNum,
    };

    const fitZoom = Math.min(
      1.1,
      Math.max(
        0.45,
        Math.min(
          (viewportWidth - 280) / targetWidth,
          (viewportHeight - 160) / targetHeight
        )
      )
    );
    const vpX = Math.round(viewportWidth / 2 - (targetWidth * fitZoom) / 2);
    const vpY = Math.round(viewportHeight / 2 - (targetHeight * fitZoom) / 2);

    createdPages.push({
      id: generateId(),
      title: `${baseName} · p.${pageNum}`,
      elements: [imgEl],
      viewport: { x: vpX, y: vpY, zoom: fitZoom },
      thumbnailUrl: dataUrl,
    });
  }

  return createdPages;
}
