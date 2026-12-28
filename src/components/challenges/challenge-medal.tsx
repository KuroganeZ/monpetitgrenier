// Repère permanent d'un défi accompli ; la célébration éventuelle est
// gérée une seule fois par ChallengeBar, sans confettis à chaque visite.
import { CircleCheck } from "lucide-react";

export function ChallengeMedal() {
  return <CircleCheck className="size-6 shrink-0 text-teal" aria-hidden />;
}
