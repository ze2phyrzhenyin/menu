"use client";

import { useEffect } from "react";

export function usePolling(callback: () => void | Promise<void>, intervalMs = 8000) {
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      if (cancelled) return;
      await callback();
    };
    const timer = window.setInterval(tick, intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [callback, intervalMs]);
}

export function realtimeBoundary() {
  return "MVP uses polling; SSE or WebSocket can replace this later.";
}
