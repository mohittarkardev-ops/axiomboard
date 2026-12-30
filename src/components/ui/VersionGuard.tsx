"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";

const CLIENT_BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID || "";
const STORAGE_BUILD_KEY = "axiomboard-build-id";
const SESSION_RELOAD_KEY = "axiomboard-reloaded-for-build";

async function clearStaleCachesAndWorkers(): Promise<void> {
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // Ignore unsupported or restricted SW environments
  }
  try {
    if ("caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // Ignore cache storage access errors
  }
}

async function performCacheBustReload(targetBuildId: string): Promise<void> {
  try {
    if (sessionStorage.getItem(SESSION_RELOAD_KEY) === targetBuildId) {
      return;
    }
    sessionStorage.setItem(SESSION_RELOAD_KEY, targetBuildId);
  } catch {
    // Proceed even if sessionStorage is unavailable
  }

  await clearStaleCachesAndWorkers();

  const url = new URL(window.location.href);
  url.searchParams.set("_v", targetBuildId);
  window.location.replace(url.toString());
}

export const VersionGuard: React.FC = () => {
  const [updateAvailableId, setUpdateAvailableId] = useState<string | null>(
    null
  );
  const [dismissed, setDismissed] = useState(false);
  const bootTimeRef = useRef<number>(Date.now());
  const checkingRef = useRef(false);

  const checkLiveVersion = useCallback(
    async (forceImmediateReloadOnBoot = false) => {
      if (process.env.NODE_ENV !== "production") return;
      if (checkingRef.current || !CLIENT_BUILD_ID) return;
      checkingRef.current = true;
      try {
        const res = await fetch(`/api/version?t=${Date.now()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: string };
        const serverId = data?.buildId;
        if (!serverId || serverId === CLIENT_BUILD_ID) return;

        const isEarlyBoot = Date.now() - bootTimeRef.current < 6000;
        if (forceImmediateReloadOnBoot || isEarlyBoot) {
          await performCacheBustReload(serverId);
          return;
        }
        setUpdateAvailableId(serverId);
      } catch {
        // Ignore transient offline failures
      } finally {
        checkingRef.current = false;
      }
    },
    []
  );

  useEffect(() => {
    // Clean up cache-buster query param from URL bar while keeping clean path
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("_v")) {
        url.searchParams.delete("_v");
        const clean =
          url.pathname +
          (url.searchParams.toString() ? `?${url.searchParams.toString()}` : "") +
          url.hash;
        window.history.replaceState({}, "", clean);
      }
    } catch {
      // Ignore URL cleanup errors
    }

    // Flush browser Cache Storage if running a newer build than last recorded
    try {
      const prevId = localStorage.getItem(STORAGE_BUILD_KEY);
      if (CLIENT_BUILD_ID && prevId !== CLIENT_BUILD_ID) {
        localStorage.setItem(STORAGE_BUILD_KEY, CLIENT_BUILD_ID);
        void clearStaleCachesAndWorkers();
      }
    } catch {
      // Ignore storage access errors
    }

    void checkLiveVersion(true);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkLiveVersion(false);
      }
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        void checkLiveVersion(true);
      }
    };
    const onOnline = () => {
      void checkLiveVersion(false);
    };
    const onChunkError = (msg: string) => {
      if (
        msg.includes("ChunkLoadError") ||
        msg.includes("Loading chunk") ||
        msg.includes("Failed to fetch dynamically imported module")
      ) {
        void performCacheBustReload(`recover-${Date.now()}`);
      }
    };
    const onWindowError = (e: ErrorEvent) => {
      onChunkError(e.message || "");
    };
    const onUnhandledRejection = (e: PromiseRejectionEvent) => {
      const reason =
        e.reason instanceof Error ? e.reason.message : String(e.reason ?? "");
      onChunkError(reason);
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("online", onOnline);
    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);

    const interval = window.setInterval(() => {
      void checkLiveVersion(false);
    }, 5 * 60 * 1000);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      window.clearInterval(interval);
    };
  }, [checkLiveVersion]);

  if (!updateAvailableId || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-14 left-1/2 -translate-x-1/2 z-[150] flex items-center gap-2 px-3 py-1.5 rounded-full studio-glass-light border border-emerald-500/40 shadow-xl text-xs font-semibold text-slate-800 whitespace-nowrap max-w-[calc(100vw-20px)]"
    >
      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
      <span className="truncate">New update available</span>
      <button
        type="button"
        onClick={() => void performCacheBustReload(updateAvailableId)}
        className="px-2.5 py-0.5 rounded-full studio-accent-pill text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
      >
        <RefreshCw className="w-3 h-3" />
        <span>Refresh</span>
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss update notification"
        className="p-0.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
