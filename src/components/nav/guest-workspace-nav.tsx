"use client";

import { useEffect } from "react";

export function GuestWorkspaceGuard({ base }: { base: string }) {
  useEffect(() => {
    // Navigation documentaire : réautoriser même après un préchargement RSC.
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const a = event.target.closest("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || !(url.pathname === base || url.pathname.startsWith(`${base}/`))) return;
      if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
      event.preventDefault();
      window.location.assign(url.href);
    };
    const pageshow = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    const pop = () => window.location.reload();
    document.addEventListener("click", click, true);
    window.addEventListener("pageshow", pageshow);
    window.addEventListener("popstate", pop);
    return () => { document.removeEventListener("click", click, true); window.removeEventListener("pageshow", pageshow); window.removeEventListener("popstate", pop); };
  }, [base]);
  return null;
}
