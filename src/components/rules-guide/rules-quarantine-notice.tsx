import {ShieldCheck} from "lucide-react";
export function RulesQuarantineNotice(){
 return <div className="rounded-xl border border-border bg-card p-5 text-sm" role="status">
  <div className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4" aria-hidden/> Consultation protégée</div>
  <p className="mt-2 text-muted-foreground">Les règles sont conservées, mais leur consultation est temporairement protégée pour éviter les révélations.</p>
 </div>;
}
