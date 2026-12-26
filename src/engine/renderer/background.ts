import { BoardSettings, resolveThemePalette, Viewport } from "../types";

export function renderBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  settings: BoardSettings
): void {
  const palette = resolveThemePalette(settings);

  // Fill base background
  ctx.save();
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, width, height);

  if (settings.gridStyle === "none") {
    ctx.restore();
    return;
  }

  // Adaptive step so grid never becomes too dense when zoomed out
  let step = settings.gridSize || 40;
  while (step * viewport.zoom < 14) {
    step *= 2;
  }

  const worldLeft = -viewport.x / viewport.zoom;
  const worldTop = -viewport.y / viewport.zoom;
  const worldRight = (width - viewport.x) / viewport.zoom;
  const worldBottom = (height - viewport.y) / viewport.zoom;

  const startX = Math.floor(worldLeft / step) * step;
  const startY = Math.floor(worldTop / step) * step;

  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.zoom, viewport.zoom);

  if (settings.gridStyle === "dots") {
    const dotRadius = Math.max(1, 1.4 / viewport.zoom);
    ctx.fillStyle = palette.gridMajor;
    for (let x = startX; x <= worldRight; x += step) {
      for (let y = startY; y <= worldBottom; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (settings.gridStyle === "grid") {
    const majorEvery = 5;
    // Minor lines
    ctx.strokeStyle = palette.gridMinor;
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.beginPath();
    for (let x = startX; x <= worldRight; x += step) {
      const idx = Math.round(x / step);
      if (idx % majorEvery === 0) continue;
      ctx.moveTo(x, worldTop);
      ctx.lineTo(x, worldBottom);
    }
    for (let y = startY; y <= worldBottom; y += step) {
      const idx = Math.round(y / step);
      if (idx % majorEvery === 0) continue;
      ctx.moveTo(worldLeft, y);
      ctx.lineTo(worldRight, y);
    }
    ctx.stroke();

    // Major lines
    ctx.strokeStyle = palette.gridMajor;
    ctx.lineWidth = 1.25 / viewport.zoom;
    ctx.beginPath();
    for (let x = startX; x <= worldRight; x += step) {
      const idx = Math.round(x / step);
      if (idx % majorEvery !== 0) continue;
      ctx.moveTo(x, worldTop);
      ctx.lineTo(x, worldBottom);
    }
    for (let y = startY; y <= worldBottom; y += step) {
      const idx = Math.round(y / step);
      if (idx % majorEvery !== 0) continue;
      ctx.moveTo(worldLeft, y);
      ctx.lineTo(worldRight, y);
    }
    ctx.stroke();
  } else if (settings.gridStyle === "lined") {
    ctx.strokeStyle = palette.gridMinor;
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.beginPath();
    for (let y = startY; y <= worldBottom; y += step) {
      ctx.moveTo(worldLeft, y);
      ctx.lineTo(worldRight, y);
    }
    ctx.stroke();
  } else if (settings.gridStyle === "isometric") {
    const isoStep = step * 1.25;
    const tan30 = Math.tan(Math.PI / 6); // 1/sqrt(3)
    const spanY = worldBottom - worldTop;
    const extraX = spanY / tan30;

    ctx.strokeStyle = palette.gridMinor;
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.beginPath();

    // Vertical lines
    const vStart = Math.floor(worldLeft / isoStep) * isoStep;
    for (let x = vStart; x <= worldRight; x += isoStep) {
      ctx.moveTo(x, worldTop);
      ctx.lineTo(x, worldBottom);
    }

    // +30 deg and -30 deg diagonals
    const rowH = isoStep / Math.sqrt(3);
    const dStartY = Math.floor((worldTop - extraX * tan30) / (rowH * 2)) * (rowH * 2);
    const dEndY = worldBottom + extraX * tan30;
    const diagSpan = worldRight - worldLeft;

    for (let y = dStartY; y <= dEndY; y += rowH * 2) {
      ctx.moveTo(worldLeft, y);
      ctx.lineTo(worldRight, y + diagSpan * tan30);

      ctx.moveTo(worldLeft, y);
      ctx.lineTo(worldRight, y - diagSpan * tan30);
    }
    ctx.stroke();
  }

  ctx.restore();
}
