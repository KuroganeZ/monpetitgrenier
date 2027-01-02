"use client";

import { useSyncExternalStore } from "react";

export type DesktopNavigation = "rail" | "top";
const KEY = "mpg-desktop-navigation";
const CHANGE = "mpg:desktop-navigation";
const guestKey = "mpg-guest-desktop-navigation";
let guestMode: DesktopNavigation = "rail";
let sessionMode: DesktopNavigation = "rail";

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE, callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener(CHANGE, callback); window.removeEventListener("storage", callback); };
}
function snapshot(guest = false): DesktopNavigation {
  try { return window.localStorage.getItem(guest ? guestKey : KEY) === "top" ? "top" : "rail"; }
  catch { return guest ? guestMode : sessionMode; }
}
const serverSnapshot = (): DesktopNavigation => "rail";
export function useDesktopNavigation(guest = false) {
  return useSyncExternalStore(subscribe, () => snapshot(guest), serverSnapshot);
}
/** Préférence locale à ce navigateur, même commande depuis le shell et Réglages. */
export function setDesktopNavigation(value: DesktopNavigation, guest = false) {
  if(guest) guestMode=value; else sessionMode = value;
  try { window.localStorage.setItem(guest ? guestKey : KEY, value); } catch { /* Stockage privé : ce choix reste valable durant la session. */ }
  window.dispatchEvent(new Event(CHANGE));
}
