import { BoardElement } from "./types";

export interface HistoryManager {
  past: BoardElement[][];
  future: BoardElement[][];
  maxSteps: number;
}

export function createHistory(maxSteps = 80): HistoryManager {
  return {
    past: [],
    future: [],
    maxSteps,
  };
}

export function pushHistory(
  history: HistoryManager,
  snapshot: BoardElement[]
): HistoryManager {
  const past = [...history.past, snapshot];
  if (past.length > history.maxSteps) {
    past.shift();
  }
  return {
    ...history,
    past,
    future: [],
  };
}

export function undoHistory(
  history: HistoryManager,
  current: BoardElement[]
): { history: HistoryManager; elements: BoardElement[] } | null {
  if (history.past.length === 0) return null;
  const previous = history.past[history.past.length - 1];
  const past = history.past.slice(0, -1);
  return {
    history: {
      ...history,
      past,
      future: [current, ...history.future].slice(0, history.maxSteps),
    },
    elements: previous,
  };
}

export function redoHistory(
  history: HistoryManager,
  current: BoardElement[]
): { history: HistoryManager; elements: BoardElement[] } | null {
  if (history.future.length === 0) return null;
  const next = history.future[0];
  const future = history.future.slice(1);
  return {
    history: {
      ...history,
      past: [...history.past, current].slice(-history.maxSteps),
      future,
    },
    elements: next,
  };
}
