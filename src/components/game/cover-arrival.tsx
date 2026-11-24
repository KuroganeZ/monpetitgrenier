// L'arrivée de la boîte en tête de fiche : elle « se pose » sur la table
// (animate-cover-in)… sauf si elle arrive en volant depuis la ludothèque
// (CoverFlight) : le vol est déjà son arrivée, on ne la rejoue pas.

"use client";

import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { forgetCoverFlight, useArrivedByFlight } from "./cover-flight-client";

export function CoverArrival({
  gameId,
  className,
  children,
}: {
  gameId: string;
  className?: string;
  children: React.ReactNode;
}) {
  const flown = useArrivedByFlight(gameId);
  useEffect(() => forgetCoverFlight(), []);
  return <div className={cn(!flown && "animate-cover-in", className)}>{children}</div>;
}
