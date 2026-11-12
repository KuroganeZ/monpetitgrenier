// Sondage de date, côté organisateur : qui peut venir à chaque date, la
// mieux placée en évidence, et le bouton pour la fixer.

import type { Rsvp } from "@prisma/client";
import { bestDateOptionId } from "@/lib/date-poll";
import { formatNightDate } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import type { DatePollOption } from "@/server/date-poll";
import {
  FixDateButton,
  type FixDateAction,
} from "@/components/night/fix-date-button";

type Props = {
  nightId: string;
  options: DatePollOption[];
  participants: { id: string; name: string }[];
  fixAction: FixDateAction;
};

const ANSWER_LABELS: Array<{ value: Rsvp; label: string }> = [
  { value: "YES", label: "Oui" },
  { value: "MAYBE", label: "Si besoin" },
  { value: "NO", label: "Non" },
];

export function DatePollRecap({
  nightId,
  options,
  participants,
  fixAction,
}: Props) {
  const nameOf = new Map(participants.map((p) => [p.id, p.name]));
  const bestId = bestDateOptionId(
    options.map((o) => ({ id: o.id, answers: o.votes.map((v) => v.answer) })),
  );
  const replied = new Set(
    options.flatMap((o) => o.votes.map((v) => v.participantId)),
  );
  const silent = participants.filter((p) => !replied.has(p.id));

  return (
    <div className="space-y-3">
      <ul className="flex flex-col gap-3">
        {options.map((option) => {
          const isBest = option.id === bestId;
          const dateLabel = formatNightDate(option.date);
          return (
            <li
              key={option.id}
              className={cn(
                "space-y-3 rounded-xl border bg-card p-4 shadow-xs",
                isBest && "border-2 border-mustard-500",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{dateLabel}</p>
                {isBest ? (
                  <span className="rounded-sm bg-mustard-100 px-1.5 py-0.5 text-xs font-semibold text-mustard-900 dark:bg-mustard-300/15 dark:text-mustard-200">
                    En tête
                  </span>
                ) : null}
              </div>

              {option.votes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Pas encore de réponse pour cette date.
                </p>
              ) : (
                <dl className="space-y-1 text-sm">
                  {ANSWER_LABELS.map(({ value, label }) => {
                    const names = option.votes
                      .filter((v) => v.answer === value)
                      .map((v) => nameOf.get(v.participantId))
                      .filter(Boolean);
                    return names.length > 0 ? (
                      <div key={value} className="flex gap-1.5">
                        <dt className="shrink-0 font-medium">{label} :</dt>
                        <dd className="min-w-0 text-muted-foreground">
                          {names.join(", ")}
                        </dd>
                      </div>
                    ) : null;
                  })}
                </dl>
              )}

              <FixDateButton
                nightId={nightId}
                optionId={option.id}
                dateLabel={dateLabel}
                variant={isBest ? "default" : "outline"}
                action={fixAction}
              />
            </li>
          );
        })}
      </ul>

      {silent.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          Pas encore répondu : {silent.map((p) => p.name).join(", ")}
        </p>
      ) : null}
    </div>
  );
}
