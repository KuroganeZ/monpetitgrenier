// Logique pure des prêts, testée dans loans.test.ts.

const DAY_MS = 86_400_000;

/** Au-delà, un prêt « traîne » : sa durée passe en ocre. */
export const LOAN_OVERDUE_DAYS = 30;

/**
 * Depuis combien de jours un jeu est prêté, et s'il traîne.
 * Jours entiers écoulés : prêté aujourd'hui = 0.
 */
export function loanAge(
  lentAt: Date,
  now: Date = new Date(),
): { days: number; overdue: boolean } {
  const days = Math.max(
    0,
    Math.floor((now.getTime() - lentAt.getTime()) / DAY_MS),
  );
  return { days, overdue: days > LOAN_OVERDUE_DAYS };
}

/** « depuis aujourd'hui », « depuis 1 j », « depuis 47 j ». */
export function formatLoanAge(days: number): string {
  return days === 0 ? "depuis aujourd'hui" : `depuis ${days} j`;
}
