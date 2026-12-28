"use client";

import { useSyncExternalStore } from "react";

export type DesktopNavigation = "rail" | "top";
const KEY = "mpg-desktop-navigation";
const CHANGE = "mpg:desktop-navigation";
let sessionMode: DesktopNavigation = "rail";

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE, callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener(CHANGE, callback); window.removeEventListener("storage", callback); };
}
function snapshot(): DesktopNavigation {
  try { return window.localStorage.getItem(KEY) === "top" ? "top" : "rail"; }
  catch { return sessionMode; }
}
const serverSnapshot = (): DesktopNavigation => "rail";
export function useDesktopNavigation() {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
/** Préférence locale à ce navigateur, même commande depuis le shell et Réglages. */
export function setDesktopNavigation(value: DesktopNavigation) {
  sessionMode = value;
  try { window.localStorage.setItem(KEY, value); } catch { /* Stockage privé : ce choix reste valable durant la session. */ }
  window.dispatchEvent(new Event(CHANGE));
}
