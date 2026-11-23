// Recharge la page demandée, pour quand le réseau revient.

"use client";

import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RetryButton() {
  return (
    <Button variant="outline" onClick={() => window.location.reload()}>
      <RotateCw />
      Réessayer
    </Button>
  );
}
