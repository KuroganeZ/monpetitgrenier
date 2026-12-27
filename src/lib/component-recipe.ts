/** Fail closed: the owner catalogue only works on a deliberately opted-in
 * instance whose declared database is the dedicated E2E one. It writes no data. */
export function canShowComponentRecipe(env: Readonly<Record<string, string | undefined>>): boolean {
  return env.MPG_COMPONENT_RECIPE === "1"
    && Boolean(env.E2E_DATABASE_URL)
    && env.DATABASE_URL === env.E2E_DATABASE_URL;
}
