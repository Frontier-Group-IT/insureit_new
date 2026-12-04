"use client";

import { useSyncExternalStore } from "react";

export const FULLSCREEN_PAGE_INCREMENT = 5;

function subscribe(listener: () => void) {
  document.addEventListener("fullscreenchange", listener);
  return () => document.removeEventListener("fullscreenchange", listener);
}

function getSnapshot() {
  return document.fullscreenElement === document.documentElement;
}

function getServerSnapshot() {
  return false;
}

/** Only the portal's document fullscreen counts; embedded previews do not. */
export function useFullscreenPageSize(normalPageSize: number): number {
  const fullscreen = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return normalPageSize + (fullscreen ? FULLSCREEN_PAGE_INCREMENT : 0);
}
